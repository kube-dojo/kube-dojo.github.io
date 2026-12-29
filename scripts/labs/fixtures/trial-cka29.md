# Trial run for cka29

## Hands-On Exercise

### Trial Setup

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
TRIAL_DIR=$(mktemp -d /tmp/trial-cka29.XXXXXXXX)
TRIAL_CLUSTER=trial-cka29-$(printf %s "${TRIAL_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$TRIAL_CLUSTER"   --kubeconfig "$TRIAL_DIR/kubeconfig"   --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5
export KUBECONFIG="$TRIAL_DIR/kubeconfig"
kubectl wait --for=condition=Ready node --all --timeout=180s
kubectl version
seed_somebody_else "$TRIAL_DIR/kubeconfig"
snapshot_somebody_else "$TRIAL_DIR/kubeconfig" "$TRIAL_DIR/ac04-before.txt"
cat "$TRIAL_DIR/ac04-before.txt"
```

### Lesson Block 1 (page line 136: Part 3: Creating an HPA Safely / )

```bash
{
# Check whether the resource metrics API is available.
kubectl top nodes
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=1 stmt=1 page_line=136 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# If metrics are not available, install metrics-server.
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=1 stmt=2 page_line=139 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# For local clusters such as kind or some minikube setups, this may be needed.
kubectl patch deployment metrics-server -n kube-system --type=json \
  -p '[{"op":"add","path":"/spec/template/spec/containers/0/args/-","value":"--kubelet-insecure-tls"}]'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=1 stmt=3 page_line=142 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# Wait for metrics-server to become ready and collect its first samples.
kubectl rollout status deployment metrics-server -n kube-system
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=1 stmt=4 page_line=146 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
sleep 15
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=1 stmt=5 page_line=148 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# Verify that resource metrics are now available.
kubectl top nodes
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=1 stmt=6 page_line=150 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
kubectl top pods
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=1 stmt=7 page_line=152 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Trial Recovery Check after Block 1 (metrics-server readiness)

```bash
{
if ! kubectl top nodes >/dev/null 2>&1; then
  echo '===RECOVERY_NEEDED: sleep 15 was not enough for metrics-server==='
  for i in $(seq 1 24); do
    if kubectl top nodes 2>&1; then echo "===METRICS_READY_AFTER_$((i*5))S==="; break; fi
    sleep 5
  done
  kubectl get apiservice v1beta1.metrics.k8s.io 2>&1 || true
  kubectl logs -n kube-system -l k8s-app=metrics-server --tail=15 2>&1 || true
else
  echo '===METRICS_READY_WITHOUT_RECOVERY==='
fi
true
}
```

### Lesson Block 2 (page line 160: Part 3: Creating an HPA Safely / )

```bash
{
# Create a dummy deployment first.
kubectl create deployment web --image=nginx --replicas=2
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=2 stmt=1 page_line=160 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# Add resource requests so CPU utilization has a denominator.
kubectl set resources deployment web \
  --requests=cpu=100m,memory=128Mi \
  --limits=cpu=200m,memory=256Mi
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=2 stmt=2 page_line=163 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# Create HPA: scale between 2 and 10 replicas, target 80 percent CPU.
kubectl autoscale deployment web --min=2 --max=10 --cpu-percent=80
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=2 stmt=3 page_line=168 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# Verify the autoscaler object and initial status.
kubectl get hpa
# NAME   REFERENCE        TARGETS         MINPODS   MAXPODS   REPLICAS   AGE
# web    Deployment/web   <unknown>/80%   2         10        2          30s
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=2 stmt=4 page_line=171 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 3 (page line 222: Part 3: Creating an HPA Safely / )

```bash
{
# Check HPA status.
kubectl get hpa web
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=3 stmt=1 page_line=222 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
kubectl describe hpa web
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=3 stmt=2 page_line=224 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
printf '===TRIAL_WATCH_START page=cka29 block=3 stmt=3 page_line=226 timeout=15s===\n' >&2

# Watch scaling recommendations and replica changes.
timeout -s INT 15s kubectl get hpa -w
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=3 stmt=3 page_line=226 rc=%s pipestatus=%s watch_timeout=15s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# Check events for scaling decisions.
kubectl get events --field-selector reason=SuccessfulRescale
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=3 stmt=4 page_line=229 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 4 (page line 240: Part 4: Load Testing and Interpreting the Result / )

```bash
{
# Deploy a test app with resource requests.
# Clean up previous dummy resources.
kubectl delete hpa web --ignore-not-found
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=4 stmt=1 page_line=240 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
kubectl delete deployment web --ignore-not-found
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=4 stmt=2 page_line=243 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl create deployment web --image=nginx --replicas=1
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=4 stmt=3 page_line=245 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
kubectl set resources deployment web --requests=cpu=100m,memory=128Mi --limits=cpu=200m,memory=256Mi
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=4 stmt=4 page_line=246 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# Expose it so the load generator can reach it.
kubectl expose deployment web --port=80
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=4 stmt=5 page_line=248 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# Verify deployment is ready.
kubectl rollout status deployment web
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=4 stmt=6 page_line=251 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# Create HPA.
kubectl autoscale deployment web --min=1 --max=5 --cpu-percent=50
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=4 stmt=7 page_line=254 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# Generate load.
kubectl run load-generator --image=busybox --restart=Never -- \
  /bin/sh -c "while true; do wget -q -O- http://web; done"
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=4 stmt=8 page_line=257 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 5 (page line 263: Part 4: Load Testing and Interpreting the Result / )

```bash
{
printf '===TRIAL_WATCH_START page=cka29 block=5 stmt=1 page_line=263 timeout=75s===\n' >&2
# Watch HPA respond.
# Press Ctrl-C after observing a few scaling events
timeout -s INT 75s kubectl get hpa web -w
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=5 stmt=1 page_line=263 rc=%s pipestatus=%s watch_timeout=75s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Trial Diagnostic Snapshot after Block 5

```bash
{
echo '===SNAPSHOT_AFTER_B5==='
kubectl get hpa web 2>&1 || true
kubectl describe hpa web 2>&1 || true
kubectl top pods 2>&1 || true
kubectl get pods -o wide 2>&1 || true
true
}
```

### Lesson Block 6 (page line 269: Part 4: Load Testing and Interpreting the Result / )

```bash
{
# Stop load.
kubectl delete pod load-generator
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=6 stmt=1 page_line=269 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 7 (page line 274: Part 4: Load Testing and Interpreting the Result / )

```bash
{
printf '===TRIAL_WATCH_START page=cka29 block=7 stmt=1 page_line=274 timeout=30s===\n' >&2
# Watch HPA scale back down after stabilization.
# Press Ctrl-C after observing a few scaling events
timeout -s INT 30s kubectl get hpa web -w
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=7 stmt=1 page_line=274 rc=%s pipestatus=%s watch_timeout=30s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Trial Diagnostic Snapshot after Block 7

```bash
{
echo '===SNAPSHOT_AFTER_B7==='
kubectl get hpa web 2>&1 || true
kubectl describe hpa web 2>&1 || true
kubectl top pods 2>&1 || true
kubectl get pods -o wide 2>&1 || true
true
}
```

### Lesson Block 8 (page line 538: Hands-On Exercise / Tasks)

```bash
{
# 1. Create deployment with resource requests.
kubectl create deployment challenge-web --image=nginx --replicas=1
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=8 stmt=1 page_line=538 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
kubectl set resources deployment challenge-web \
  --requests=cpu=50m,memory=64Mi --limits=cpu=100m,memory=128Mi
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=8 stmt=2 page_line=540 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# 2. Expose it.
kubectl expose deployment challenge-web --port=80
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=8 stmt=3 page_line=543 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# Verify deployment is ready.
kubectl rollout status deployment challenge-web
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=8 stmt=4 page_line=546 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# 3. Create HPA: 2 to 8 replicas, 50 percent CPU target.
kubectl autoscale deployment challenge-web --min=2 --max=8 --cpu-percent=50
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=8 stmt=5 page_line=549 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# 4. Verify HPA is working.
kubectl get hpa challenge-web
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=8 stmt=6 page_line=552 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

# 5. Generate load.
kubectl run load --image=busybox --restart=Never -- \
  /bin/sh -c "while true; do wget -q -O- http://challenge-web; done"
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=8 stmt=7 page_line=555 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 9 (page line 561: Hands-On Exercise / Tasks)

```bash
{
printf '===TRIAL_WATCH_START page=cka29 block=9 stmt=1 page_line=561 timeout=75s===\n' >&2
# 6. Watch scaling happen.
# Press Ctrl-C after observing a few scaling events
timeout -s INT 75s kubectl get hpa challenge-web -w
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=9 stmt=1 page_line=561 rc=%s pipestatus=%s watch_timeout=75s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Trial Diagnostic Snapshot after Block 9

```bash
{
echo '===SNAPSHOT_AFTER_B9==='
kubectl get hpa challenge-web 2>&1 || true
kubectl describe hpa challenge-web 2>&1 || true
kubectl top pods 2>&1 || true
kubectl get pods -o wide 2>&1 || true
true
}
```

### Lesson Block 10 (page line 567: Hands-On Exercise / Tasks)

```bash
{
# 7. Stop load.
kubectl delete pod load
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=10 stmt=1 page_line=567 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 11 (page line 572: Hands-On Exercise / Tasks)

```bash
{
printf '===TRIAL_WATCH_START page=cka29 block=11 stmt=1 page_line=572 timeout=30s===\n' >&2
# Watch scale-down after stabilization.
# Press Ctrl-C after observing a few scaling events
timeout -s INT 30s kubectl get hpa challenge-web -w
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=11 stmt=1 page_line=572 rc=%s pipestatus=%s watch_timeout=30s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Trial Diagnostic Snapshot after Block 11

```bash
{
echo '===SNAPSHOT_AFTER_B11==='
kubectl get hpa challenge-web 2>&1 || true
kubectl describe hpa challenge-web 2>&1 || true
kubectl top pods 2>&1 || true
kubectl get pods -o wide 2>&1 || true
true
}
```

### Lesson Block 12 (page line 578: Hands-On Exercise / Tasks)

```bash
{
# 8. Cleanup.
kubectl delete deployment challenge-web
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=12 stmt=1 page_line=578 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
kubectl delete svc challenge-web
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=12 stmt=2 page_line=580 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{
kubectl delete hpa challenge-web
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka29 block=12 stmt=3 page_line=581 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Trial AC-03 Broken-Object Probes for cka29

```bash
{
echo '===AC03_1_HPA_NO_CPU_REQUESTS_GET_EXITS_0==='
kubectl create deployment ac03-noreq --image=nginx --replicas=1
kubectl rollout status deployment ac03-noreq --timeout=90s || true
kubectl autoscale deployment ac03-noreq --min=1 --max=3 --cpu-percent=50
sleep 25
kubectl get hpa ac03-noreq; echo "get_hpa_rc=$?"
kubectl describe hpa ac03-noreq | grep -E 'Metrics:|Conditions:|FailedGetResourceMetric|missing request' -A 3 || true
echo '===AC03_2_HPA_MISSING_TARGET_GET_EXITS_0==='
kubectl apply -f - <<'EOF'
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: ac03-ghost
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: does-not-exist
  minReplicas: 1
  maxReplicas: 3
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 50
EOF
sleep 20
kubectl get hpa ac03-ghost; echo "get_ghost_hpa_rc=$?"
kubectl describe hpa ac03-ghost | tail -n 15 || true
kubectl delete hpa ac03-noreq ac03-ghost --ignore-not-found
kubectl delete deployment ac03-noreq --ignore-not-found
true
}
```

### Trial AC-04 Audit and Teardown

```bash
{
printf '===AC04_AUDIT_START page=cka29===\n'
snapshot_somebody_else "$TRIAL_DIR/kubeconfig" "$TRIAL_DIR/ac04-after.txt"
if diff -u "$TRIAL_DIR/ac04-before.txt" "$TRIAL_DIR/ac04-after.txt"; then
  echo "AC04_UNCHANGED: all 7 somebody-else objects intact"
else
  echo "AC04_CHANGED: see diff above"
fi
printf '===REMAINING_DEFAULT_OBJECTS page=cka29===\n'
kubectl --kubeconfig "$TRIAL_DIR/kubeconfig" get all,cm,secret,hpa,pvc -n default 2>&1 || true
kubectl --kubeconfig "$TRIAL_DIR/kubeconfig" get ns 2>&1 || true

unset KUBECONFIG
KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$TRIAL_CLUSTER" --kubeconfig "$TRIAL_DIR/kubeconfig" || true
rm -rf -- "$TRIAL_DIR"
true
}
```
