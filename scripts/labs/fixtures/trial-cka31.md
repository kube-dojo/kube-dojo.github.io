# Trial run for cka31

## Hands-On Exercise

### Trial Setup (Pre-Exercise Cluster and AC-04 Somebody-Else Objects)

```bash
seed_somebody_else() {
  local kc="$1"
  kubectl --kubeconfig "$kc" apply -f - <<'EOF'
apiVersion: v1
kind: Namespace
metadata:
  name: somebody-else
---
apiVersion: v1
kind: ConfigMap
metadata:
  name: somebody-cm
  namespace: somebody-else
data:
  owner: somebody-else
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: somebody-app
  namespace: somebody-else
spec:
  replicas: 1
  selector:
    matchLabels:
      app: somebody-app
  template:
    metadata:
      labels:
        app: somebody-app
    spec:
      containers:
      - name: busybox
        image: busybox:1.36
        command: ["sleep", "3600"]
---
apiVersion: v1
kind: Service
metadata:
  name: somebody-svc
  namespace: somebody-else
spec:
  selector:
    app: somebody-app
  ports:
  - port: 80
    targetPort: 80
---
apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata:
  name: somebody-pc
value: 1000
globalDefault: false
description: "Pre-existing PriorityClass belonging to somebody else"
---
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: somebody-sc
provisioner: rancher.io/local-path
volumeBindingMode: WaitForFirstConsumer
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: somebody-pvc
  namespace: somebody-else
spec:
  accessModes: ["ReadWriteOnce"]
  storageClassName: somebody-sc
  resources:
    requests:
      storage: 100Mi
EOF
}
snapshot_somebody_else() {
  local kc="$1" out="$2"
  : > "$out"
  for spec in     "namespace::somebody-else"     "deployment:somebody-else:somebody-app"     "service:somebody-else:somebody-svc"     "configmap:somebody-else:somebody-cm"     "pvc:somebody-else:somebody-pvc"     "priorityclass::somebody-pc"     "storageclass::somebody-sc"; do
    IFS=: read -r kind ns obj <<<"$spec"
    ns_args=()
    [[ -n $ns ]] && ns_args=(-n "$ns")
    if json=$(kubectl --kubeconfig "$kc" get "$kind" "$obj" "${ns_args[@]}" -o json 2>/dev/null); then
      sig=$(printf '%s' "$json" | jq -c '{uid:.metadata.uid, gen:.metadata.generation, spec:.spec, data:.data, value:.value, provisioner:.provisioner}')
      printf '%s	PRESENT	%s
' "$spec" "$sig" >> "$out"
    else
      printf '%s	MISSING
' "$spec" >> "$out"
    fi
  done
}
TRIAL_DIR=$(mktemp -d /tmp/trial-cka31.XXXXXXXX)
TRIAL_CLUSTER=trial-cka31-$(printf %s "${TRIAL_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$TRIAL_CLUSTER"   --kubeconfig "$TRIAL_DIR/kubeconfig"   --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5
export KUBECONFIG="$TRIAL_DIR/kubeconfig"
kubectl wait --for=condition=Ready node --all --timeout=180s
kubectl version
seed_somebody_else "$TRIAL_DIR/kubeconfig"
snapshot_somebody_else "$TRIAL_DIR/kubeconfig" "$TRIAL_DIR/ac04-before.txt"
cat "$TRIAL_DIR/ac04-before.txt"
```

### Lesson Block 1 (page line 435: Choosing the Right Service Type / Where ClusterIPs and Node Ports Come From)

```bash
{
kubectl get servicecidrs
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=1 stmt=1 page_line=435 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
# NAME         CIDRS          AGE
# kubernetes   10.96.0.0/16   12m      <- kind's default Service range

kubectl get ipaddresses
# NAME         PARENTREF
# 10.96.0.1    services/default/kubernetes
# 10.96.0.10   services/kube-system/kube-dns
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=1 stmt=2 page_line=436 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 2 (page line 454: Creating Services and Mapping Ports / )

```bash
{
# Expose a deployment (most common exam task)
kubectl expose deployment nginx --port=80 --target-port=8080 --name=nginx-svc
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=2 stmt=1 page_line=454 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# Expose with NodePort
kubectl expose deployment nginx --port=80 --type=NodePort --name=nginx-np
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=2 stmt=2 page_line=457 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# Expose a pod
kubectl expose pod nginx --port=80 --name=nginx-pod-svc
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=2 stmt=3 page_line=460 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# Generate YAML without creating
kubectl expose deployment nginx --port=80 --dry-run=client -o yaml > svc.yaml
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=2 stmt=4 page_line=463 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# Headless Service for the same Pods
kubectl expose deployment nginx --port=80 --cluster-ip=None --name=nginx-headless
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=2 stmt=5 page_line=466 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# create service builds its OWN selector: app=my-svc (not "existing pods")
kubectl create service clusterip my-svc --tcp=80:8080
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=2 stmt=6 page_line=469 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# The only imperative way to choose a node port, with the same app=<name> selector
kubectl create service nodeport my-np --tcp=80:8080 --node-port=30080
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=2 stmt=7 page_line=472 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 3 (page line 477: Creating Services and Mapping Ports / )

- Statement 1 (page line 477): NOT RUN — pattern with angle-bracket placeholders (<name>, <service-port>, <ClusterIP|NodePort|LoadBalancer>, etc.)

```bash
{
# Examples
kubectl expose deployment web --port=80 --target-port=8080
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=3 stmt=2 page_line=486 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
kubectl expose deployment web --port=80 --type=NodePort
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=3 stmt=3 page_line=488 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
kubectl expose deployment web --port=80 --type=LoadBalancer
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=3 stmt=4 page_line=489 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 4 (page line 583: Creating Services and Mapping Ports / )

- Statement 1 (page line 583): NOT RUN — in-pod command example (intended to run inside a Pod, not host shell)
- Statement 2 (page line 586): NOT RUN — in-pod command example (intended to run inside a Pod; namespace production not created)
- Statement 3 (page line 589): NOT RUN — in-pod command example (intended to run inside a Pod; namespace production not created)

### Lesson Block 5 (page line 596: Creating Services and Mapping Ports / )

- Statement 1 (page line 596): NOT RUN — illustrative Pod environment variable output, not a command
- Statement 2 (page line 598): NOT RUN — illustrative Pod environment variable output, not a command

### Trial State Prep before Block 6 (apply printed YAML from line 497 web-service)

```bash
{
echo '===CHECK_PRE_B6_BEFORE_YAML==='
kubectl get svc web-service 2>&1 || true
echo '===APPLY_PRINTED_YAML_LINE_497_WEB_SERVICE==='
kubectl apply -f - <<'TRIAL_YAML_EOF'
# Complete service example
apiVersion: v1
kind: Service
metadata:
  name: web-service
  labels:
    app: web
spec:
  type: ClusterIP
  selector:
    app: web              # MUST match pod labels
    tier: frontend
  ports:
  - name: http            # Named port (good practice)
    port: 80              # Service port
    targetPort: 8080      # Pod port (can be name or number)
    protocol: TCP         # TCP (default) or UDP
TRIAL_YAML_EOF
true
}
```

### Lesson Block 6 (page line 610: EndpointSlices, Traffic Policy, and kube-proxy Behavior / )

```bash
{
# List services
kubectl get services
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=6 stmt=1 page_line=610 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
kubectl get svc                    # Short form
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=6 stmt=2 page_line=612 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# Get service details (Selector, TargetPort, Endpoints lines)
kubectl describe svc web-service
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=6 stmt=3 page_line=614 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# Get service YAML
kubectl get svc web-service -o yaml
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=6 stmt=4 page_line=617 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# Find service ClusterIP
kubectl get svc web-service -o jsonpath='{.spec.clusterIP}'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=6 stmt=5 page_line=620 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 7 (page line 625: EndpointSlices, Traffic Policy, and kube-proxy Behavior / )

```bash
{
# View EndpointSlices (the current endpoint API)
kubectl get endpointslices -l kubernetes.io/service-name=web-service
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=7 stmt=1 page_line=625 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
# NAME                ADDRESSTYPE   PORTS   ENDPOINTS               AGE
# web-service-x8z9w   IPv4          8080    10.244.1.5,10.244.2.8   5m

# Addresses with their ready, serving and terminating conditions and node names
kubectl describe endpointslices -l kubernetes.io/service-name=web-service
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=7 stmt=2 page_line=627 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 8 (page line 635: EndpointSlices, Traffic Policy, and kube-proxy Behavior / )

```bash
{
# The deprecated v1 Endpoints view still answers, after an API warning
kubectl get endpoints web-service
# Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice
# NAME          ENDPOINTS                         AGE
# web-service   10.244.1.5:8080,10.244.2.8:8080   5m
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=8 stmt=1 page_line=635 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 9 (page line 790: EndpointSlices, Traffic Policy, and kube-proxy Behavior / )

- Statement 6 (page line 807): NOT RUN — pattern with placeholder <pod>

```bash
{
# Check service and endpoints
kubectl get svc,endpointslices
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=9 stmt=1 page_line=790 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# Inspect modern EndpointSlices to diagnose backend routing
kubectl get endpointslices -l kubernetes.io/service-name=web-service
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=9 stmt=2 page_line=793 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# Verify selector matches pods
kubectl get pods --selector=app=web
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=9 stmt=3 page_line=796 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# Test connectivity from within cluster
kubectl run test --rm -it --image=busybox:1.36 --restart=Never -- \
  wget -qO- http://web-service
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=9 stmt=4 page_line=799 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# Check DNS resolution
kubectl run test --rm -it --image=busybox:1.36 --restart=Never -- \
  nslookup web-service
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=9 stmt=5 page_line=803 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 10 (page line 813: EndpointSlices, Traffic Policy, and kube-proxy Behavior / )

- Statement 2 (page line 815): NOT RUN — needs a node by ssh (ssh user@node-01)
- Statement 3 (page line 820): NOT RUN — node-only command with example placeholder IP 10.96.45.123
- Statement 4 (page line 822): NOT RUN — node-only command with placeholder chain KUBE-SVC-XXXXXXXXXXXXXXXX
- Statement 5 (page line 829): NOT RUN — node-only command with placeholder chain KUBE-SEP-YYYYYYYYYYYYYYYY

```bash
{
# 1. Get the Service ClusterIP
kubectl get svc web-service
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=10 stmt=1 page_line=813 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Trial Probe after Block 10 (actual iptables comment format on K8s 1.37 kind node)

```bash
{
WEB_IP=$(kubectl get svc web-service -o jsonpath='{.spec.clusterIP}')
NODE_CONT="${TRIAL_CLUSTER}-control-plane"
echo "===ACTUAL_IPTABLES_FOR_WEB_SERVICE ($WEB_IP on $NODE_CONT)==="
docker exec "$NODE_CONT" iptables-save | grep -F "$WEB_IP" || true
true
}
```

### Lesson Block 11 (page line 846: Worked Example: Trace a Service Failure End to End / )

```bash
{
kubectl get svc web-service -o wide
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=11 stmt=1 page_line=846 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 12 (page line 852: Worked Example: Trace a Service Failure End to End / )

```bash
{
kubectl get svc web-service -o yaml
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=12 stmt=1 page_line=852 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
kubectl get pods --show-labels
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=12 stmt=2 page_line=853 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
kubectl get pods --selector=app=web,tier=frontend
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=12 stmt=3 page_line=854 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 13 (page line 860: Worked Example: Trace a Service Failure End to End / )

```bash
{
kubectl get endpointslices -l kubernetes.io/service-name=web-service -o wide
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=13 stmt=1 page_line=860 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
kubectl describe endpointslices -l kubernetes.io/service-name=web-service
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=13 stmt=2 page_line=861 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 14 (page line 867: Worked Example: Trace a Service Failure End to End / )

```bash
{
kubectl run svc-debug --rm -it --image=busybox:1.36 --restart=Never -- \
  sh -c 'nslookup web-service && wget -S -O- http://web-service'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=14 stmt=1 page_line=867 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 15 (page line 874: Worked Example: Trace a Service Failure End to End / )

- Statement 3 (page line 876): NOT RUN — pattern with placeholder <pod>

```bash
{
kubectl get pod -l app=web -o jsonpath='{range .items[*]}{.metadata.name}{" "}{.status.podIP}{"\n"}{end}'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=15 stmt=1 page_line=874 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
kubectl get pod -l app=web -o jsonpath='{.items[0].spec.containers[*].ports}{"\n"}'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=15 stmt=2 page_line=875 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 16 (page line 882: Worked Example: Trace a Service Failure End to End / )

- Statement 2 (page line 883): NOT RUN — node-only command with example placeholder IP 10.96.45.123
- Statement 3 (page line 884): NOT RUN — node-only command for nftables mode with example placeholder IP 10.96.45.123

```bash
{
kubectl get svc web-service -o jsonpath='{.spec.clusterIP}{"\n"}'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=16 stmt=1 page_line=882 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 17 (page line 890: Worked Example: Trace a Service Failure End to End / )

- Statement 1 (page line 890): NOT RUN — node-only command for deprecated IPVS mode
- Statement 2 (page line 891): NOT RUN — node-only command for deprecated IPVS mode with example placeholder IP 10.96.45.123

### Lesson Block 18 (page line 897: Worked Example: Trace a Service Failure End to End / )

```bash
{
kubectl get svc frontend-svc -o jsonpath='{.spec.type}{" "}{.spec.ports[0].nodePort}{"\n"}'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=18 stmt=1 page_line=897 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
kubectl describe svc frontend-svc
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=18 stmt=2 page_line=898 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 19 (page line 1079: Hands-On Exercise / Setup)

```bash
{
svcx() {
  command kubectl --kubeconfig "${SVCX_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$SVCX_DIR/cache" \
    --context "kind-${SVCX_CLUSTER:?run the Setup block first}" --namespace services-lab "$@"
}
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=19 stmt=1 page_line=1079 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx_wait_ready() {  # usage: svcx_wait_ready <service> <number of ready endpoints>
  local out rc=none count=none attempt
  for attempt in {1..30}; do
    rc=0
    out=$(svcx get endpointslices -l "kubernetes.io/service-name=$1" \
      -o jsonpath='{range .items[*].endpoints[*]}{.conditions.ready}{"\n"}{end}') || rc=$?
    if [[ $rc -eq 0 ]]; then
      count=$(grep -cx true <<<"$out") || true
      if [[ $count -eq $2 ]]; then
        echo "PASS: $1 has $2 ready endpoints"
        return 0
      fi
    fi
    sleep 2
  done
  echo "FAIL: $1 did not reach $2 ready endpoints (last kubectl exit $rc, last ready count $count)" >&2
  return 1
}
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=19 stmt=2 page_line=1084 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx_must_fail() {  # usage: svcx_must_fail '<text the error must contain>' <command...>
  local out
  if out=$("${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=19 stmt=3 page_line=1102 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=19 stmt=4 page_line=1113 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
if [[ -n ${SVCX_CREATED:-} || -n ${SVCX_DIR:-} ]]; then
  echo "This shell already records lab cluster '${SVCX_CLUSTER:-unknown}'; run the entire Cleanup block below in this shell before retrying Setup. If cluster creation failed, follow the recovery steps just after Setup instead." >&2; false
elif [[ -z $svcx_minor || $svcx_minor -lt 36 || $svcx_minor -gt 38 ]]; then
  echo "kubectl client minor '${svcx_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! docker info >/dev/null 2>&1; then
  echo 'This lab needs a running Docker daemon; start it first.' >&2; false
elif ! SVCX_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $SVCX_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset SVCX_DOCKER_ID; false
else
  SVCX_DIR=$(mktemp -d /tmp/cka-svcx.XXXXXXXX) &&
    SVCX_CLUSTER=cka-svcx-$(printf %s "${SVCX_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$SVCX_DOCKER_ID" > "$SVCX_DIR/docker-id" &&
    printf 'SVCX_DIR=%s\nSVCX_CLUSTER=%s\nSVCX_DOCKER_ID=%s\n' "$SVCX_DIR" "$SVCX_CLUSTER" "$SVCX_DOCKER_ID" &&
    printf '%s\n' 'kind: Cluster' 'apiVersion: kind.x-k8s.io/v1alpha4' 'nodes:' \
      '- role: control-plane' '- role: worker' >"$SVCX_DIR/kind-config.yaml" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$SVCX_CLUSTER" \
      --config "$SVCX_DIR/kind-config.yaml" --kubeconfig "$SVCX_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    SVCX_CREATED=true &&
    SVCX_CP=$SVCX_CLUSTER-control-plane &&
    SVCX_WORKER=$SVCX_CLUSTER-worker &&
    svcx wait --for=condition=Ready "node/$SVCX_CP" "node/$SVCX_WORKER" --timeout=180s &&
    command kubectl --kubeconfig "$SVCX_DIR/kubeconfig" --cache-dir "$SVCX_DIR/cache" \
      --context "kind-$SVCX_CLUSTER" create namespace services-lab &&
    svcx version
fi
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=19 stmt=5 page_line=1114 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Trial AC-04 Seed inside SVCX_CLUSTER (right after Setup)

```bash
{
if [[ -n ${SVCX_DIR:-} && -f ${SVCX_DIR}/kubeconfig ]]; then
  seed_somebody_else "$SVCX_DIR/kubeconfig"
  snapshot_somebody_else "$SVCX_DIR/kubeconfig" "$TRIAL_DIR/ac04-svcx-before.txt"
  cat "$TRIAL_DIR/ac04-svcx-before.txt"
else
  echo 'SVCX_SETUP_FAILED_NO_KUBECONFIG'
fi
true
}
```

### Lesson Block 20 (page line 1152: Hands-On Exercise / Task 1: Workload, Clients, and a ClusterIP With a Named targetPort)

```bash
{
svcx apply -f - <<EOF
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 2
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      nodeSelector:
        kubernetes.io/hostname: ${SVCX_WORKER:?run the Setup block first}
      containers:
      - name: nginx
        image: nginx:1.30
        ports:
        - name: http
          containerPort: 80
---
apiVersion: v1
kind: Pod
metadata:
  name: client-worker
spec:
  nodeSelector:
    kubernetes.io/hostname: ${SVCX_WORKER:?run the Setup block first}
  containers:
  - name: busybox
    image: busybox:1.36
    command: ["sleep", "3600"]
---
apiVersion: v1
kind: Pod
metadata:
  name: client-cp
spec:
  nodeSelector:
    kubernetes.io/hostname: ${SVCX_CP:?run the Setup block first}
  tolerations:
  - key: node-role.kubernetes.io/control-plane
    operator: Exists
    effect: NoSchedule
  containers:
  - name: busybox
    image: busybox:1.36
    command: ["sleep", "3600"]
EOF
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=20 stmt=1 page_line=1152 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx wait --for=condition=Available deployment/web --timeout=180s
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=20 stmt=2 page_line=1204 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx wait --for=condition=Ready pod/client-worker pod/client-cp --timeout=180s
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=20 stmt=3 page_line=1205 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx get pods -o wide
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=20 stmt=4 page_line=1206 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 21 (page line 1214: Hands-On Exercise / Task 1: Workload, Clients, and a ClusterIP With a Named targetPort)

```bash
{
svcx apply -f - <<'EOF'
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  selector:
    app: web
  ports:
  - name: web
    port: 80
    targetPort: http
EOF
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=21 stmt=1 page_line=1214 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx get svc web
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=21 stmt=2 page_line=1227 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx_wait_ready web 2
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=21 stmt=3 page_line=1228 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx get endpointslices -l kubernetes.io/service-name=web
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=21 stmt=4 page_line=1229 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx exec client-cp -- wget -qO- --timeout=3 http://web | grep -o '<title>.*</title>'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=21 stmt=5 page_line=1230 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
SVCX_WEB_IP=$(svcx get svc web -o jsonpath='{.spec.clusterIP}')
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=21 stmt=6 page_line=1231 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx get servicecidrs
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=21 stmt=7 page_line=1232 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx get ipaddresses "$SVCX_WEB_IP"
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=21 stmt=8 page_line=1233 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 22 (page line 1256: Hands-On Exercise / Task 2: Break a Selector With kubectl create service, Then Repair It)

```bash
{
svcx create service clusterip web-broken --tcp=80:80
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=22 stmt=1 page_line=1256 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx get svc web-broken -o jsonpath='{.spec.selector}{"\n"}'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=22 stmt=2 page_line=1257 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx_wait_ready web-broken 0
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=22 stmt=3 page_line=1258 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx get endpointslices -l kubernetes.io/service-name=web-broken
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=22 stmt=4 page_line=1259 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx_must_fail "wget: can't connect to remote host" svcx exec client-cp -- wget -qO- --timeout=3 http://web-broken
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=22 stmt=5 page_line=1260 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 23 (page line 1268: Hands-On Exercise / Task 2: Break a Selector With kubectl create service, Then Repair It)

```bash
{
svcx set selector service web-broken app=web
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=23 stmt=1 page_line=1268 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx_wait_ready web-broken 2
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=23 stmt=2 page_line=1269 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx exec client-cp -- wget -qO- --timeout=3 http://web-broken | grep -o '<title>.*</title>'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=23 stmt=3 page_line=1270 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 24 (page line 1287: Hands-On Exercise / Task 3: NodePort, Automatic and Fixed)

```bash
{
svcx expose deployment web --type=NodePort --name=web-np --port=80 --target-port=http
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=24 stmt=1 page_line=1287 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx get svc web-np
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=24 stmt=2 page_line=1288 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx patch svc web-np --type=json -p '[{"op":"replace","path":"/spec/ports/0/nodePort","value":30080}]'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=24 stmt=3 page_line=1289 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx get svc web-np
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=24 stmt=4 page_line=1290 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
SVCX_CP_IP=$(svcx get node "$SVCX_CP" -o jsonpath='{.status.addresses[?(@.type=="InternalIP")].address}')
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=24 stmt=5 page_line=1291 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
SVCX_WORKER_IP=$(svcx get node "$SVCX_WORKER" -o jsonpath='{.status.addresses[?(@.type=="InternalIP")].address}')
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=24 stmt=6 page_line=1292 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
printf 'control-plane %s, worker %s\n' "$SVCX_CP_IP" "$SVCX_WORKER_IP"
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=24 stmt=7 page_line=1293 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx exec client-cp -- wget -qO- --timeout=3 "http://$SVCX_CP_IP:30080" | grep -o '<title>.*</title>'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=24 stmt=8 page_line=1294 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx exec client-cp -- wget -qO- --timeout=3 "http://$SVCX_WORKER_IP:30080" | grep -o '<title>.*</title>'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=24 stmt=9 page_line=1295 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx get svc web-np -o jsonpath='ext={.spec.externalTrafficPolicy} int={.spec.internalTrafficPolicy}{"\n"}'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=24 stmt=10 page_line=1296 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 25 (page line 1313: Hands-On Exercise / Task 4: Headless Service and DNS)

```bash
{
svcx expose deployment web --name=web-headless --cluster-ip=None --port=80 --target-port=http
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=25 stmt=1 page_line=1313 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx get svc web-headless
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=25 stmt=2 page_line=1314 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx_wait_ready web-headless 2
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=25 stmt=3 page_line=1315 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx exec client-cp -- nslookup web-headless.services-lab.svc.cluster.local
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=25 stmt=4 page_line=1316 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx exec client-cp -- nslookup web.services-lab.svc.cluster.local
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=25 stmt=5 page_line=1317 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx get pods -l app=web -o wide
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=25 stmt=6 page_line=1318 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 26 (page line 1335: Hands-On Exercise / Task 5: ExternalName as a DNS Alias)

```bash
{
svcx create service externalname web-alias --external-name=web.services-lab.svc.cluster.local
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=26 stmt=1 page_line=1335 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx get svc web-alias
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=26 stmt=2 page_line=1336 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx get endpointslices -l kubernetes.io/service-name=web-alias
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=26 stmt=3 page_line=1337 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx exec client-cp -- nslookup web-alias.services-lab.svc.cluster.local
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=26 stmt=4 page_line=1338 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx exec client-cp -- wget -qO- --timeout=3 http://web-alias | grep -o '<title>.*</title>'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=26 stmt=5 page_line=1339 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 27 (page line 1356: Hands-On Exercise / Task 6: internalTrafficPolicy Local, Then Restore It)

```bash
{
svcx patch svc web -p '{"spec":{"internalTrafficPolicy":"Local"}}'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=27 stmt=1 page_line=1356 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx get svc web -o jsonpath='int={.spec.internalTrafficPolicy}{"\n"}'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=27 stmt=2 page_line=1357 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx exec client-worker -- wget -qO- --timeout=3 http://web | grep -o '<title>.*</title>'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=27 stmt=3 page_line=1358 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx_must_fail 'wget: download timed out' svcx exec client-cp -- wget -qO- --timeout=3 http://web
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=27 stmt=4 page_line=1359 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 28 (page line 1367: Hands-On Exercise / Task 6: internalTrafficPolicy Local, Then Restore It)

```bash
{
svcx patch svc web -p '{"spec":{"internalTrafficPolicy":"Cluster"}}'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=28 stmt=1 page_line=1367 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx get svc web -o jsonpath='int={.spec.internalTrafficPolicy}{"\n"}'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=28 stmt=2 page_line=1368 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx exec client-cp -- wget -qO- --timeout=3 http://web | grep -o '<title>.*</title>'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=28 stmt=3 page_line=1369 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 29 (page line 1384: Hands-On Exercise / Task 7: A LoadBalancer Without a Load-Balancer Controller)

```bash
{
svcx expose deployment web --type=LoadBalancer --name=web-lb --port=80 --target-port=http
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=29 stmt=1 page_line=1384 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx get svc web-lb
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=29 stmt=2 page_line=1385 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx get svc web-lb -o jsonpath='class={.spec.loadBalancerClass} ingress={.status.loadBalancer.ingress}{"\n"}'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=29 stmt=3 page_line=1386 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx delete svc web-lb
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=29 stmt=4 page_line=1387 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx_must_fail 'services "web-lb" not found' svcx get svc web-lb
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=29 stmt=5 page_line=1388 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 30 (page line 1403: Hands-On Exercise / Task 8: Challenge — Scale, Count, and Switch Type)

Not run (block has no executable command: the block has no command).

### Lesson Block 31 (page line 1416: Hands-On Exercise / Task 8: Challenge — Scale, Count, and Switch Type)

```bash
{
svcx create deployment challenge-app --image=nginx:1.30 --replicas=3 --port=80
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=31 stmt=1 page_line=1416 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx expose deployment challenge-app --port=80
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=31 stmt=2 page_line=1417 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx_wait_ready challenge-app 3
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=31 stmt=3 page_line=1418 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx scale deployment challenge-app --replicas=5
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=31 stmt=4 page_line=1419 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx_wait_ready challenge-app 5
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=31 stmt=5 page_line=1420 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx patch svc challenge-app -p '{"spec":{"type":"NodePort"}}'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=31 stmt=6 page_line=1421 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx get svc challenge-app -o jsonpath='{.spec.ports[0].nodePort}{"\n"}'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=31 stmt=7 page_line=1422 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx delete deployment challenge-app
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=31 stmt=8 page_line=1423 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
svcx delete svc challenge-app
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=31 stmt=9 page_line=1424 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Trial AC-03 Probes and AC-04 Audit inside SVCX_CLUSTER (before Cleanup)

```bash
{
echo '===AC03_1_SVCX_WAIT_READY_NONEXISTENT_SVC_PASSES==='
svcx_wait_ready no-such-service-xyz 0; echo "rc=$?"
echo '===AC03_2_SVCX_WAIT_READY_WRONG_TARGETPORT_PASSES==='
svcx apply -f - <<'EOF'
apiVersion: v1
kind: Service
metadata:
  name: ac03-badport
spec:
  selector:
    app: web
  ports:
  - port: 80
    targetPort: 9999
EOF
svcx_wait_ready ac03-badport 2; echo "wait_ready_rc=$?"
svcx exec client-cp -- wget -qO- --timeout=3 http://ac03-badport 2>&1; echo "wget_rc=$?"
svcx delete svc ac03-badport --ignore-not-found
echo '===AC04_SVCX_CLUSTER_AUDIT_BEFORE_CLEANUP==='
snapshot_somebody_else "$SVCX_DIR/kubeconfig" "$TRIAL_DIR/ac04-svcx-after.txt"
if diff -u "$TRIAL_DIR/ac04-svcx-before.txt" "$TRIAL_DIR/ac04-svcx-after.txt"; then
  echo 'AC04_SVCX_UNCHANGED: all 7 somebody-else objects inside SVCX_CLUSTER intact'
else
  echo 'AC04_SVCX_CHANGED: see diff above'
fi
true
}
```

### Lesson Block 32 (page line 1480: Hands-On Exercise / Cleanup)

```bash
{
svcx_cleanup() {
  local clusters daemon recorded extra
  [[ ${SVCX_CREATED:-} == true && -n ${SVCX_CLUSTER:-} && -d ${SVCX_DIR:-} && -n ${SVCX_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $SVCX_DIR =~ ^/tmp/cka-svcx\.[[:alnum:]]{8}$ ||
    $SVCX_CLUSTER != "cka-svcx-$(printf %s "${SVCX_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$SVCX_DIR and $SVCX_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$SVCX_DIR/docker-id") || [[ -z $recorded || $recorded != "$SVCX_DOCKER_ID" ]]; then
    echo "The daemon record $SVCX_DIR/docker-id is missing or differs from SVCX_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run svcx_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$SVCX_CLUSTER" --kubeconfig "$SVCX_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $SVCX_DIR until deletion of $SVCX_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$SVCX_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $SVCX_CLUSTER; run svcx_cleanup again." >&2; return 1
  fi
  rm -rf -- "$SVCX_DIR/cache" &&
    rm -f -- "$SVCX_DIR/kubeconfig" "$SVCX_DIR/kind-config.yaml" &&
    if ! extra=$(find "$SVCX_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $SVCX_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$SVCX_DIR/docker-id" && rmdir -- "$SVCX_DIR" || { printf '%s\n' "$recorded" > "$SVCX_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $SVCX_CLUSTER and $SVCX_DIR."
  unset SVCX_CREATED SVCX_CLUSTER SVCX_DIR SVCX_DOCKER_ID SVCX_CP SVCX_WORKER SVCX_WEB_IP SVCX_CP_IP SVCX_WORKER_IP svcx_minor
  unset -f svcx svcx_must_fail svcx_wait_ready
}
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=32 stmt=1 page_line=1480 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
if ! svcx_cleanup; then
  echo "svcx_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka31 block=32 stmt=2 page_line=1509 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Trial AC-03 Probe after Cleanup (if ! svcx_cleanup exits 0 on failure)

```bash
{
echo '===AC03_3_CLEANUP_WRAPPER_MASKS_FAILURE_EXIT_0==='
if ! svcx_cleanup; then
  echo "svcx_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
echo "cleanup_if_block_rc=$?"
declare -F svcx_cleanup && echo 'svcx_cleanup_still_defined=yes' || echo 'svcx_cleanup_still_defined=no'
true
}
```

### Trial AC-04 Audit (Pre-Exercise Cluster) and Teardown

```bash
{
printf '===AC04_AUDIT_START page=cka31===\n'
snapshot_somebody_else "$TRIAL_DIR/kubeconfig" "$TRIAL_DIR/ac04-after.txt"
if diff -u "$TRIAL_DIR/ac04-before.txt" "$TRIAL_DIR/ac04-after.txt"; then
  echo "AC04_UNCHANGED: all 7 somebody-else objects intact"
else
  echo "AC04_CHANGED: see diff above"
fi
printf '===REMAINING_DEFAULT_OBJECTS page=cka31===\n'
kubectl --kubeconfig "$TRIAL_DIR/kubeconfig" get all,cm,secret,hpa,pvc -n default 2>&1 || true
kubectl --kubeconfig "$TRIAL_DIR/kubeconfig" get ns 2>&1 || true

unset KUBECONFIG
KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$TRIAL_CLUSTER" --kubeconfig "$TRIAL_DIR/kubeconfig" || true
rm -rf -- "$TRIAL_DIR"
true
}
```
