# Trial run for cka27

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
TRIAL_DIR=$(mktemp -d /tmp/trial-cka27.XXXXXXXX)
TRIAL_CLUSTER=trial-cka27-$(printf %s "${TRIAL_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$TRIAL_CLUSTER"   --kubeconfig "$TRIAL_DIR/kubeconfig"   --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5
export KUBECONFIG="$TRIAL_DIR/kubeconfig"
kubectl wait --for=condition=Ready node --all --timeout=180s
kubectl version
seed_somebody_else "$TRIAL_DIR/kubeconfig"
snapshot_somebody_else "$TRIAL_DIR/kubeconfig" "$TRIAL_DIR/ac04-before.txt"
cat "$TRIAL_DIR/ac04-before.txt"
```

### Lesson Block 1 (page line 85: Core Content / 2. Creating ConfigMaps From Literals, Files, Directories, And Env Files)

```bash
{
kubectl create configmap app-config \
  --from-literal=LOG_LEVEL=info \
  --from-literal=CACHE_TTL_SECONDS=300 \
  --from-literal=FEATURE_CHECKOUT_V2=true
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=1 stmt=1 page_line=85 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 2 (page line 94: Core Content / 2. Creating ConfigMaps From Literals, Files, Directories, And Env Files)

```bash
{
kubectl get configmap app-config -o yaml
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=2 stmt=1 page_line=94 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 3 (page line 111: Core Content / 2. Creating ConfigMaps From Literals, Files, Directories, And Env Files)

```bash
{
cat > config.properties <<'EOF'
database.host=orders-db.default.svc.cluster.local
database.port=5432
cache.enabled=true
EOF
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=3 stmt=1 page_line=111 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl create configmap app-file-config --from-file=config.properties
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=3 stmt=2 page_line=117 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 4 (page line 135: Core Content / 2. Creating ConfigMaps From Literals, Files, Directories, And Env Files)

```bash
{
kubectl create configmap app-file-config-v2 \
  --from-file=application.properties=config.properties
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=4 stmt=1 page_line=135 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 5 (page line 142: Core Content / 2. Creating ConfigMaps From Literals, Files, Directories, And Env Files)

```bash
{
cat > app.env <<'EOF'
LOG_LEVEL=debug
CACHE_TTL_SECONDS=120
FEATURE_CHECKOUT_V2=false
EOF
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=5 stmt=1 page_line=142 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl create configmap app-env-config --from-env-file=app.env
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=5 stmt=2 page_line=148 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 6 (page line 173: Core Content / 2. Creating ConfigMaps From Literals, Files, Directories, And Env Files)

```bash
{
mkdir -p config-dir
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=6 stmt=1 page_line=173 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

cat > config-dir/app.yaml <<'EOF'
server:
  port: 8080
logging:
  level: info
EOF
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=6 stmt=2 page_line=175 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

cat > config-dir/routes.yaml <<'EOF'
routes:
  - path: /health
    upstream: local
EOF
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=6 stmt=3 page_line=182 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl create configmap app-directory-config --from-file=config-dir/
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=6 stmt=4 page_line=188 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 7 (page line 384: Core Content / 4. Creating And Using Secrets Without Confusing Encoding With Security)

```bash
{
kubectl create secret generic db-creds \
  --from-literal=username=orders_user \
  --from-literal=password='example-db-password'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=7 stmt=1 page_line=384 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 8 (page line 392: Core Content / 4. Creating And Using Secrets Without Confusing Encoding With Security)

```bash
{
kubectl get secret db-creds -o jsonpath='{.data.password}' | base64 -d
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=8 stmt=1 page_line=392 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 9 (page line 411: Core Content / 4. Creating And Using Secrets Without Confusing Encoding With Security)

```bash
{
echo -n 'example-db-password' | base64
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=9 stmt=1 page_line=411 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 10 (page line 493: Core Content / 4. Creating And Using Secrets Without Confusing Encoding With Security)

```bash
{
kubectl create secret tls web-tls \
  --cert=tls.crt \
  --key=tls.key
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=10 stmt=1 page_line=493 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 11 (page line 532: Core Content / 5. Update, Immutability, Projection, And Troubleshooting)

```bash
{
kubectl patch configmap app-config \
  --type merge \
  -p '{"data":{"LOG_LEVEL":"debug"}}'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=11 stmt=1 page_line=532 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 12 (page line 634: Core Content / 5. Update, Immutability, Projection, And Troubleshooting)

```bash
{
kubectl get pod broken-app
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=12 stmt=1 page_line=634 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl describe pod broken-app
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=12 stmt=2 page_line=636 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl get events --sort-by=.lastTimestamp
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=12 stmt=3 page_line=638 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Trial State Prep before Block 13 (apply printed YAML from lines 194 and 268)

```bash
{
echo '===CHECK_PRE_B13_BEFORE_YAML==='
kubectl get pod app-config-volume 2>&1 || true
kubectl get cm orders-config 2>&1 || true
echo '===APPLY_PRINTED_YAML_LINES_194_AND_268==='
kubectl apply -f - <<'TRIAL_YAML_EOF'
apiVersion: v1
kind: ConfigMap
metadata:
  name: orders-config
data:
  LOG_LEVEL: "info"
  application.yaml: |
    database:
      host: orders-db.default.svc.cluster.local
      port: 5432
    features:
      checkoutV2: true
---
apiVersion: v1
kind: Pod
metadata:
  name: app-config-volume
spec:
  containers:
  - name: app
    image: nginx:1.27
    volumeMounts:
    - name: app-config-volume
      mountPath: /etc/app
  volumes:
  - name: app-config-volume
    configMap:
      name: orders-config
TRIAL_YAML_EOF
kubectl wait --for=condition=Ready pod/app-config-volume --timeout=90s || true
true
}
```

### Lesson Block 13 (page line 644: Core Content / 5. Update, Immutability, Projection, And Troubleshooting)

```bash
{
kubectl get configmap app-config -o yaml
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=13 stmt=1 page_line=644 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl get pod app-config-volume -o yaml
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=13 stmt=2 page_line=646 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl exec app-config-volume -- ls -la /etc/app
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=13 stmt=3 page_line=648 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl exec app-config-volume -- cat /etc/app/application.yaml
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=13 stmt=4 page_line=650 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Trial Probe after Block 13 (check printed YAML line 300 app-config-items)

```bash
{
echo '===CHECK_PRINTED_YAML_LINE_300_APP_CONFIG_ITEMS==='
kubectl apply -f - <<'TRIAL_YAML_EOF'
apiVersion: v1
kind: Pod
metadata:
  name: app-config-items
spec:
  containers:
  - name: app
    image: nginx:1.27
    volumeMounts:
    - name: app-config-volume
      mountPath: /etc/app
  volumes:
  - name: app-config-volume
    configMap:
      name: orders-config
      items:
      - key: application.yaml
        path: config/application.yaml
      - key: routes.yaml
        path: routes.yaml
TRIAL_YAML_EOF
sleep 12
kubectl get pod app-config-items -o wide 2>&1 || true
kubectl describe pod app-config-items | tail -n 20 2>&1 || true
kubectl delete pod app-config-items --ignore-not-found --wait=false
true
}
```

### Lesson Block 14 (page line 656: Core Content / 5. Update, Immutability, Projection, And Troubleshooting)

```bash
{
kubectl get secret db-creds -o jsonpath='{.data.password}' | base64 -d | cat -e
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=14 stmt=1 page_line=656 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl get secret db-creds -o jsonpath='{.data.password}' | base64 -d | xxd
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=14 stmt=2 page_line=658 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 15 (page line 834: Hands-On Exercise / Step 1: Prepare The Namespace And Non-Sensitive Settings)

```bash
{
kubectl create namespace config-demo
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=15 stmt=1 page_line=834 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl create configmap app-settings -n config-demo \
  --from-literal=LOG_LEVEL=info \
  --from-literal=CACHE_TTL_SECONDS=300 \
  --from-literal=FEATURE_CHECKOUT_V2=true
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=15 stmt=2 page_line=836 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 16 (page line 843: Hands-On Exercise / Step 1: Prepare The Namespace And Non-Sensitive Settings)

```bash
{
cat > /tmp/kubedojo-nginx.conf <<'EOF'
server {
  listen 80;

  location / {
    return 200 'KubeDojo config demo\n';
    add_header Content-Type text/plain;
  }

  location /health {
    return 200 'OK\n';
    add_header Content-Type text/plain;
  }
}
EOF
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=16 stmt=1 page_line=843 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl create configmap nginx-config -n config-demo \
  --from-file=nginx.conf=/tmp/kubedojo-nginx.conf
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=16 stmt=2 page_line=859 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 17 (page line 868: Hands-On Exercise / Step 2: Create Database Credentials As A Secret)

```bash
{
kubectl create secret generic db-creds -n config-demo \
  --from-literal=username=orders_user \
  --from-literal=password='example-lab-password'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=17 stmt=1 page_line=868 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 18 (page line 876: Hands-On Exercise / Step 2: Create Database Credentials As A Secret)

```bash
{
kubectl get secret db-creds -n config-demo -o yaml
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=18 stmt=1 page_line=876 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 19 (page line 884: Hands-On Exercise / Step 3: Deploy The Pod With Env Vars And Mounted Files)

```bash
{
cat > /tmp/kubedojo-webapp.yaml <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: webapp
  namespace: config-demo
  labels:
    app: webapp
spec:
  containers:
  - name: nginx
    image: nginx:1.27
    ports:
    - containerPort: 80
    envFrom:
    - configMapRef:
        name: app-settings
      prefix: APP_
    volumeMounts:
    - name: nginx-config
      mountPath: /etc/nginx/conf.d/default.conf
      subPath: nginx.conf
    - name: db-creds
      mountPath: /etc/db-creds
      readOnly: true
  volumes:
  - name: nginx-config
    configMap:
      name: nginx-config
      items:
      - key: nginx.conf
        path: nginx.conf
  - name: db-creds
    secret:
      secretName: db-creds
      defaultMode: 0400
EOF
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=19 stmt=1 page_line=884 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl apply -f /tmp/kubedojo-webapp.yaml
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=19 stmt=2 page_line=922 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl wait --for=condition=ready pod/webapp -n config-demo --timeout=90s
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=19 stmt=3 page_line=924 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 20 (page line 932: Hands-On Exercise / Step 4: Verify The Runtime View)

```bash
{
kubectl exec webapp -n config-demo -- env | grep '^APP_'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=20 stmt=1 page_line=932 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl exec webapp -n config-demo -- cat /etc/nginx/conf.d/default.conf
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=20 stmt=2 page_line=934 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl exec webapp -n config-demo -- ls -l /etc/db-creds
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=20 stmt=3 page_line=936 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl exec webapp -n config-demo -- sh -c 'curl -s localhost/health'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=20 stmt=4 page_line=938 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 21 (page line 948: Hands-On Exercise / Step 5: Update A ConfigMap And Observe Stale Values)

```bash
{
kubectl patch configmap app-settings -n config-demo \
  --type merge \
  -p '{"data":{"LOG_LEVEL":"debug"}}'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=21 stmt=1 page_line=948 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl exec webapp -n config-demo -- env | grep '^APP_LOG_LEVEL='
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=21 stmt=2 page_line=952 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 22 (page line 958: Hands-On Exercise / Step 5: Update A ConfigMap And Observe Stale Values)

```bash
{
kubectl replace --force -f /tmp/kubedojo-webapp.yaml
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=22 stmt=1 page_line=958 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl wait --for=condition=ready pod/webapp -n config-demo --timeout=90s
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=22 stmt=2 page_line=960 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl exec webapp -n config-demo -- env | grep '^APP_LOG_LEVEL='
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=22 stmt=3 page_line=962 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 23 (page line 970: Hands-On Exercise / Step 6: Diagnose A Missing Key Failure)

```bash
{
cat > /tmp/kubedojo-broken.yaml <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: broken-webapp
  namespace: config-demo
spec:
  containers:
  - name: nginx
    image: nginx:1.27
    env:
    - name: APP_REQUIRED_SETTING
      valueFrom:
        configMapKeyRef:
          name: app-settings
          key: DOES_NOT_EXIST
EOF
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=23 stmt=1 page_line=970 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl apply -f /tmp/kubedojo-broken.yaml
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=23 stmt=2 page_line=988 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl get pod broken-webapp -n config-demo
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=23 stmt=3 page_line=990 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl describe pod broken-webapp -n config-demo
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=23 stmt=4 page_line=992 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Trial Probe after Block 23 (check broken-webapp after 8s delay)

```bash
{
sleep 8
echo '===BROKEN_WEBAPP_AFTER_8S==='
kubectl get pod broken-webapp -n config-demo 2>&1 || true
kubectl describe pod broken-webapp -n config-demo | tail -n 20 2>&1 || true
true
}
```

### Lesson Block 24 (page line 998: Hands-On Exercise / Step 6: Diagnose A Missing Key Failure)

```bash
{
kubectl patch configmap app-settings -n config-demo \
  --type merge \
  -p '{"data":{"DOES_NOT_EXIST":"now-present"}}'
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=24 stmt=1 page_line=998 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl wait --for=condition=ready pod/broken-webapp -n config-demo --timeout=90s
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=24 stmt=2 page_line=1002 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl exec broken-webapp -n config-demo -- env | grep APP_REQUIRED_SETTING
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=24 stmt=3 page_line=1004 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 25 (page line 1012: Hands-On Exercise / Step 7: Validate Secret Bytes When Authentication Looks Wrong)

```bash
{
echo 'bad-password' | base64
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=25 stmt=1 page_line=1012 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

cat > /tmp/kubedojo-bad-secret.yaml <<'EOF'
apiVersion: v1
kind: Secret
metadata:
  name: bad-db-creds
  namespace: config-demo
type: Opaque
data:
  password: YmFkLXBhc3N3b3JkCg==
EOF
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=25 stmt=2 page_line=1014 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl apply -f /tmp/kubedojo-bad-secret.yaml
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=25 stmt=3 page_line=1025 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl get secret bad-db-creds -n config-demo \
  -o jsonpath='{.data.password}' | base64 -d | cat -e
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=25 stmt=4 page_line=1027 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Lesson Block 26 (page line 1034: Hands-On Exercise / Step 7: Validate Secret Bytes When Authentication Looks Wrong)

```bash
{
cat > /tmp/kubedojo-good-secret.yaml <<'EOF'
apiVersion: v1
kind: Secret
metadata:
  name: good-db-creds
  namespace: config-demo
type: Opaque
stringData:
  password: bad-password
EOF
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=26 stmt=1 page_line=1034 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl apply -f /tmp/kubedojo-good-secret.yaml
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=26 stmt=2 page_line=1045 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

kubectl get secret good-db-creds -n config-demo \
  -o jsonpath='{.data.password}' | base64 -d | cat -e
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=26 stmt=3 page_line=1047 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Trial AC-03 Broken-Object Probes for cka27

```bash
{
echo '===AC03_1_CURL_404_EXITS_0==='
kubectl exec webapp -n config-demo -- sh -c 'curl -s localhost/nonexistent'; echo "rc=$?"
kubectl exec webapp -n config-demo -- sh -c 'curl -s -o /dev/null -w "http_code=%{http_code}\n" localhost/nonexistent'
echo '===AC03_2_LS_L_HIDES_BROKEN_MODE_0644==='
kubectl apply -n config-demo -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: ac03-badmode
spec:
  containers:
  - name: nginx
    image: nginx:1.27
    volumeMounts:
    - name: db-creds
      mountPath: /etc/db-creds
      readOnly: true
  volumes:
  - name: db-creds
    secret:
      secretName: db-creds
      defaultMode: 0644
EOF
kubectl wait --for=condition=Ready pod/ac03-badmode -n config-demo --timeout=90s || true
echo '--- webapp (0400) ls -l vs ls -lL ---'
kubectl exec webapp -n config-demo -- ls -l /etc/db-creds
kubectl exec webapp -n config-demo -- ls -lL /etc/db-creds
echo '--- ac03-badmode (0644) ls -l vs ls -lL ---'
kubectl exec ac03-badmode -n config-demo -- ls -l /etc/db-creds
kubectl exec ac03-badmode -n config-demo -- ls -lL /etc/db-creds
echo '===AC03_3_JSONPATH_MISSING_KEY_EXITS_0==='
kubectl create secret generic ac03-nokey -n config-demo --from-literal=other=val
kubectl get secret ac03-nokey -n config-demo -o jsonpath='{.data.password}' | base64 -d
echo "rc=$? pipestatus=(${PIPESTATUS[*]}); decoded_len=$(kubectl get secret ac03-nokey -n config-demo -o jsonpath='{.data.password}' | base64 -d | wc -c)"
kubectl delete pod ac03-badmode -n config-demo --ignore-not-found --wait=false
kubectl delete secret ac03-nokey -n config-demo --ignore-not-found
true
}
```

### Lesson Block 27 (page line 1100: Hands-On Exercise / Cleanup)

```bash
{
kubectl delete namespace config-demo
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=27 stmt=1 page_line=1100 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
{

rm -f /tmp/kubedojo-nginx.conf \
  /tmp/kubedojo-webapp.yaml \
  /tmp/kubedojo-broken.yaml \
  /tmp/kubedojo-bad-secret.yaml \
  /tmp/kubedojo-good-secret.yaml
__tr_rc=$? __tr_ps="${PIPESTATUS[*]}"
printf '===TRIAL_RESULT page=cka27 block=27 stmt=2 page_line=1102 rc=%s pipestatus=%s===\n' "$__tr_rc" "$__tr_ps" >&2
true
}
```

### Trial AC-04 Audit and Teardown

```bash
{
printf '===AC04_AUDIT_START page=cka27===\n'
snapshot_somebody_else "$TRIAL_DIR/kubeconfig" "$TRIAL_DIR/ac04-after.txt"
if diff -u "$TRIAL_DIR/ac04-before.txt" "$TRIAL_DIR/ac04-after.txt"; then
  echo "AC04_UNCHANGED: all 7 somebody-else objects intact"
else
  echo "AC04_CHANGED: see diff above"
fi
printf '===REMAINING_DEFAULT_OBJECTS page=cka27===\n'
kubectl --kubeconfig "$TRIAL_DIR/kubeconfig" get all,cm,secret,hpa,pvc -n default 2>&1 || true
kubectl --kubeconfig "$TRIAL_DIR/kubeconfig" get ns 2>&1 || true
rm -f /tmp/kubedojo-nginx.conf /tmp/kubedojo-webapp.yaml /tmp/kubedojo-broken.yaml /tmp/kubedojo-bad-secret.yaml /tmp/kubedojo-good-secret.yaml || true
unset KUBECONFIG
KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$TRIAL_CLUSTER" --kubeconfig "$TRIAL_DIR/kubeconfig" || true
rm -rf -- "$TRIAL_DIR"
true
}
```
