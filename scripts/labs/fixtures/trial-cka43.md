# Trial run: CKA 4.3 StorageClasses (temporary, do not merge)

Verbatim bash statements extracted from `src/content/docs/k8s/cka/part4-storage/module-4.3-storageclasses.md` at `c6fbb312049c83b09723770762b5fb1cb3dd31f8`.

## Hands-On Exercise

### Setup: Pinned kind 1.37 cluster and AC-04 objects

```bash
TRIAL_DIR=$(mktemp -d /tmp/trial-cka43.XXXXXXXX)
TRIAL_CLUSTER=trial-cka43-$(printf %s "${TRIAL_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$TRIAL_CLUSTER" --kubeconfig "$TRIAL_DIR/kubeconfig" --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5
export KUBECONFIG="$TRIAL_DIR/kubeconfig"
kubectl wait --for=condition=Ready node --all --timeout=180s
kubectl -n local-path-storage rollout status deploy/local-path-provisioner --timeout=120s
cat <<'EOF' | kubectl apply -f -
apiVersion: v1
kind: Namespace
metadata:
  name: other-team
---
apiVersion: v1
kind: ConfigMap
metadata:
  name: other-cfg
  namespace: other-team
data:
  owner: somebody-else
---
apiVersion: v1
kind: Service
metadata:
  name: other-svc
  namespace: other-team
spec:
  selector:
    app: other-app
  ports:
  - port: 80
    targetPort: 80
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: other-app
  namespace: other-team
spec:
  replicas: 1
  selector:
    matchLabels:
      app: other-app
  template:
    metadata:
      labels:
        app: other-app
    spec:
      containers:
      - name: app
        image: busybox:1.37
        command: ["sleep", "3600"]
---
apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata:
  name: other-priority
value: 1000
globalDefault: false
description: "Pre-existing somebody-else PriorityClass"
---
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: other-sc
provisioner: rancher.io/local-path
reclaimPolicy: Retain
volumeBindingMode: WaitForFirstConsumer
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: other-pvc
  namespace: other-team
spec:
  accessModes:
  - ReadWriteOnce
  storageClassName: other-sc
  resources:
    requests:
      storage: 100Mi
EOF
kubectl -n other-team rollout status deploy/other-app --timeout=120s
trial_snapshot() {
  local dest="$1"
  {
    echo "--- NAMESPACE other-team ---"
    kubectl get ns other-team -o json | jq '{name:.metadata.name,uid:.metadata.uid,labels:.metadata.labels,annotations:(.metadata.annotations//{}|del(."kubectl.kubernetes.io/last-applied-configuration"))}'
    echo "--- DEPLOYMENT other-app ---"
    kubectl -n other-team get deploy other-app -o json | jq '{name:.metadata.name,uid:.metadata.uid,replicas:.spec.replicas,ready:.status.readyReplicas}'
    echo "--- SERVICE other-svc ---"
    kubectl -n other-team get svc other-svc -o json | jq '{name:.metadata.name,uid:.metadata.uid,clusterIP:.spec.clusterIP,ports:.spec.ports}'
    echo "--- CONFIGMAP other-cfg ---"
    kubectl -n other-team get cm other-cfg -o json | jq '{name:.metadata.name,uid:.metadata.uid,data:.data}'
    echo "--- PRIORITYCLASS other-priority ---"
    kubectl get priorityclass other-priority -o json | jq '{name:.metadata.name,uid:.metadata.uid,value:.value,globalDefault:.globalDefault}'
    echo "--- STORAGECLASS other-sc ---"
    kubectl get sc other-sc -o json | jq '{name:.metadata.name,uid:.metadata.uid,provisioner:.provisioner,reclaimPolicy:.reclaimPolicy,binding:.volumeBindingMode,annotations:(.metadata.annotations//{}|del(."kubectl.kubernetes.io/last-applied-configuration"))}'
    echo "--- PVC other-pvc ---"
    kubectl -n other-team get pvc other-pvc -o json | jq '{name:.metadata.name,uid:.metadata.uid,sc:.spec.storageClassName,phase:.status.phase,req:.spec.resources.requests.storage}'
    echo "--- ALL STORAGECLASSES ---"
    kubectl get sc -o json | jq -r '.items | sort_by(.metadata.name) | .[] | "\(.metadata.name)\tprov=\(.provisioner)\treclaim=\(.reclaimPolicy)\tbinding=\(.volumeBindingMode)\texpand=\(.allowVolumeExpansion//false)\tdefault=\(.metadata.annotations["storageclass.kubernetes.io/is-default-class"]//"none")"'
  } >"$dest"
  cat "$dest"
}
trial_snapshot "$TRIAL_DIR/pre.txt"
```

### Theory blocks B01-B11

```bash
printf '=== [cka43] B01 S01 L216 ===\n'
if {
kubectl get storageclass
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B01 S01 L216 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B01 S02 L217 ===\n'
if {
kubectl get storageclass -o custom-columns='NAME:.metadata.name,PROVISIONER:.provisioner,DEFAULT:.metadata.annotations.storageclass\.kubernetes\.io/is-default-class,VOLUME_BINDING:.volumeBindingMode'
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B01 S02 L217 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B02 S01 L241 ===\n'
if {
kubectl patch storageclass standard -p '{"metadata": {"annotations": {"storageclass.kubernetes.io/is-default-class": "true"}}}'
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B02 S01 L241 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B03 S01 L245 ===\n'
if {
kubectl get storageclass
# NAME                 PROVISIONER             RECLAIMPOLICY   VOLUMEBINDINGMODE
# standard (default)   kubernetes.io/aws-ebs   Delete          WaitForFirstConsumer
# fast-ssd             kubernetes.io/aws-ebs   Delete          Immediate
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B03 S01 L245 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B04 S01 L361 ===\n'
if {
kubectl get persistentvolumeclaim my-claim -o jsonpath='{.spec.volumeName}'
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B04 S01 L361 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B04 S02 L362 ===\n'
if {
kubectl patch persistentvolume pv-001 -p '{"spec":{"persistentVolumeReclaimPolicy":"Retain"}}'
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B04 S02 L362 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B05 S01 L385 ===\n'
if {
# Original PVC with 10Gi
kubectl get persistentvolumeclaim my-claim
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B05 S01 L385 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B05 S02 L387 ===\n'
if {
# NAME       STATUS   VOLUME   CAPACITY   ACCESS MODES   STORAGECLASS
# my-claim   Bound    pv-001   10Gi       RWO            expandable

# Edit to request more space
kubectl patch persistentvolumeclaim my-claim -p '{"spec":{"resources":{"requests":{"storage":"20Gi"}}}}'
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B05 S02 L387 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B05 S03 L393 SKIPPED ===\n'
printf '=== [cka43] B06 S01 L417 ===\n'
if {
kubectl describe persistentvolumeclaim my-claim

# Look for conditions:
# Conditions:
#   Type                      Status
#   ----                      ------
#   FileSystemResizePending   True     # Waiting for filesystem resize
#   Resizing                  True     # Backend resize in progress
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B06 S01 L417 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B07 S01 L483 ===\n'
if {
kubectl describe persistentvolumeclaim dynamic-pvc
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B07 S01 L483 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B08 S01 L489 ===\n'
if {
kubectl get storageclass fast -o yaml
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B08 S01 L489 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B08 S02 L490 ===\n'
if {
kubectl get pods -n kube-system
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B08 S02 L490 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B09 S01 L496 ===\n'
if {
# Example for AWS EBS CSI driver
kubectl logs -n kube-system deploy/ebs-csi-controller -c csi-provisioner
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B09 S01 L496 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B10 S01 L503 ===\n'
if {
kubectl describe pod dynamic-pod
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B10 S01 L503 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B10 S02 L504 ===\n'
if {
kubectl get events --sort-by=.lastTimestamp
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B10 S02 L504 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B11 S01 L510 ===\n'
if {
kubectl get persistentvolumeclaim dynamic-pvc -o jsonpath='{.spec.storageClassName}{"\n"}'
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B11 S01 L510 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B11 S02 L511 ===\n'
if {
kubectl get storageclass
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B11 S02 L511 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B11 S03 L512 ===\n'
if {
kubectl describe storageclass fast
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B11 S03 L512 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B11 S04 L513 ===\n'
if {
kubectl get persistentvolume
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B11 S04 L513 EXIT=%s ---\n' "$__trial_rc"
```

### Hands-On B12 (L754): Task 1: Check Existing StorageClasses

```bash
printf '=== [cka43] B12 S01 L754 ===\n'
if {
# See what's available
kubectl get storageclass
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B12 S01 L754 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B12 S02 L757 ===\n'
if {

# Check if there's a default
kubectl get storageclass -o custom-columns='NAME:.metadata.name,PROVISIONER:.provisioner,DEFAULT:.metadata.annotations.storageclass\.kubernetes\.io/is-default-class'
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B12 S02 L757 EXIT=%s ---\n' "$__trial_rc"
```

### Hands-On B13 (L773): Task 2: Create a StorageClass

```bash
printf '=== [cka43] B13 S01 L773 ===\n'
if {
cat <<EOF | kubectl apply -f -
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: fast
provisioner: rancher.io/local-path    # For kind; change for your cluster
reclaimPolicy: Delete
volumeBindingMode: WaitForFirstConsumer
allowVolumeExpansion: true
EOF
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B13 S01 L773 EXIT=%s ---\n' "$__trial_rc"
```

### Hands-On B14 (L799): Task 3: Create a PVC Using the StorageClass

```bash
printf '=== [cka43] B14 S01 L799 ===\n'
if {
cat <<EOF | kubectl apply -f -
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: dynamic-pvc
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 1Gi
  storageClassName: fast
EOF
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B14 S01 L799 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B14 S02 L813 ===\n'
if {

# Check status - should be Pending when waiting for a consumer
kubectl get persistentvolumeclaim dynamic-pvc
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B14 S02 L813 EXIT=%s ---\n' "$__trial_rc"
printf '=== [PROBE] B14 describe dynamic-pvc ===\n'
kubectl describe persistentvolumeclaim dynamic-pvc || true
```

### Hands-On B15 (L829): Task 4: Create a Pod to Trigger Provisioning

```bash
printf '=== [cka43] B15 S01 L829 ===\n'
if {
cat <<EOF | kubectl apply -f -
apiVersion: v1
kind: Pod
metadata:
  name: dynamic-pod
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ['sh', '-c', 'echo "Dynamically provisioned!" > /data/message; sleep 3600']
    volumeMounts:
    - name: storage
      mountPath: /data
  volumes:
  - name: storage
    persistentVolumeClaim:
      claimName: dynamic-pvc
EOF
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B15 S01 L829 EXIT=%s ---\n' "$__trial_rc"
```

### Hands-On B16 (L861): Task 5: Verify Dynamic Provisioning

```bash
printf '=== [cka43] B16 S01 L861 ===\n'
if {
# Wait for pod to trigger provisioning and become ready
kubectl wait --for=condition=Ready pod/dynamic-pod --timeout=60s
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B16 S01 L861 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B16 S02 L864 ===\n'
if {

# PVC should now be Bound
kubectl get persistentvolumeclaim dynamic-pvc
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B16 S02 L864 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B16 S03 L866 ===\n'
if {
# STATUS: Bound

# A PV was automatically created
kubectl get persistentvolume
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B16 S03 L866 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B16 S04 L870 ===\n'
if {
# Should see a dynamically named PV like pvc-xxxxx

# Check the PV details accurately
PV_NAME=$(kubectl get persistentvolumeclaim dynamic-pvc -o jsonpath='{.spec.volumeName}')
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B16 S04 L870 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B16 S05 L874 ===\n'
if {
kubectl get persistentvolume "$PV_NAME" -o jsonpath='{.spec.storageClassName}{"\n"}'
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B16 S05 L874 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B16 S06 L875 ===\n'
if {
# Should show: fast

# Verify pod can read the dynamically provisioned storage
kubectl exec dynamic-pod -- cat /data/message
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B16 S06 L875 EXIT=%s ---\n' "$__trial_rc"
```

### Hands-On B17 (L893): Task 6: Test Default StorageClass

```bash
printf '=== [cka43] B17 S01 L893 ===\n'
if {
# Make our StorageClass the default
kubectl patch storageclass fast -p '{"metadata": {"annotations": {"storageclass.kubernetes.io/is-default-class": "true"}}}'
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B17 S01 L893 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B17 S02 L896 ===\n'
if {

# Create PVC without storageClassName
cat <<EOF | kubectl apply -f -
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: default-pvc
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 500Mi
  # No storageClassName - uses default
EOF
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B17 S02 L896 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B17 S03 L911 ===\n'
if {

# Check it uses the default class
kubectl get persistentvolumeclaim default-pvc -o jsonpath='{.spec.storageClassName}{"\n"}'
# Should show: fast
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B17 S03 L911 EXIT=%s ---\n' "$__trial_rc"
printf '=== [PROBE] B17 storageclasses after making fast default ===\n'
kubectl get storageclass -o custom-columns='NAME:.metadata.name,PROVISIONER:.provisioner,DEFAULT:.metadata.annotations.storageclass\.kubernetes\.io/is-default-class,CREATED:.metadata.creationTimestamp' || true
```

### Hands-On B18 (L974): Cleanup

```bash
printf '=== [cka43] B18 S01 L974 ===\n'
if {
kubectl delete pod dynamic-pod
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B18 S01 L974 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B18 S02 L975 ===\n'
if {
kubectl delete persistentvolumeclaim dynamic-pvc default-pvc
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B18 S02 L975 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B18 S03 L976 ===\n'
if {
kubectl delete storageclass fast
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B18 S03 L976 EXIT=%s ---\n' "$__trial_rc"
printf '=== [PROBE] B18 cluster state after Cleanup ===\n'
kubectl get pod,pvc,pv,sc -A || true
```

### Practice Drills B19, B20, B26

```bash
printf '=== [cka43] B19 S01 L984 ===\n'
if {
# Drill 1: List all StorageClasses and identify the default
kubectl get storageclass
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B19 S01 L984 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka43] B20 S01 L989 ===\n'
if {
# Drill 2: Create StorageClass "slow" with provisioner rancher.io/local-path
cat <<EOF | kubectl apply -f -
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: slow
provisioner: rancher.io/local-path
reclaimPolicy: Retain
EOF
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B20 S01 L989 EXIT=%s ---\n' "$__trial_rc"
printf '=== [PROBE] B20 slow StorageClass effective fields ===\n'
kubectl get storageclass slow -o jsonpath='name={.metadata.name} provisioner={.provisioner} reclaimPolicy={.reclaimPolicy} volumeBindingMode={.volumeBindingMode} allowVolumeExpansion={.allowVolumeExpansion}{"\n"}' || true
printf '=== [cka43] B26 S01 L1026 ===\n'
if {
# Drill 8: Check the volumeBindingMode of StorageClass "standard"
kubectl get storageclass standard -o jsonpath='{.volumeBindingMode}{"\n"}'
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka43] B26 S01 L1026 EXIT=%s ---\n' "$__trial_rc"
```

### AC-04 Audit (pre vs post)

```bash
printf '=== [AC04-AUDIT] cka43 ===\n'
trial_snapshot "$TRIAL_DIR/post.txt"
printf '=== [AC04-DIFF] cka43 ===\n'
diff -u "$TRIAL_DIR/pre.txt" "$TRIAL_DIR/post.txt" || true
printf '=== [AC04-LEFTOVER-DEFAULT] ===\n'
kubectl get all,pvc -n default || true
```

### AC-03 Broken-Object and YAML Probes

```bash
printf '=== [AC03-PROBE-1] Optional Task 6 skipped -> Cleanup fails on missing default-pvc ===\n'
kubectl create ns probe-cleanup
cat <<'EOF' | kubectl -n probe-cleanup apply -f -
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: dynamic-pvc
spec:
  accessModes: [ReadWriteOnce]
  resources:
    requests:
      storage: 1Gi
  storageClassName: standard
EOF
if kubectl -n probe-cleanup delete persistentvolumeclaim dynamic-pvc default-pvc; then __rc=0; else __rc=$?; fi
echo "PROBE1_RC=$__rc"
kubectl delete ns probe-cleanup --wait=false

printf '=== [AC03-PROBE-2] Broken provisioner PVC -> Task 3/5 checks ===\n'
cat <<'EOF' | kubectl apply -f -
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: broken-sc
provisioner: nonexistent.csi.example.com
volumeBindingMode: Immediate
EOF
kubectl create ns probe-broken
cat <<'EOF' | kubectl -n probe-broken apply -f -
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: dynamic-pvc
spec:
  accessModes: [ReadWriteOnce]
  resources:
    requests:
      storage: 1Gi
  storageClassName: broken-sc
EOF
if kubectl -n probe-broken get persistentvolumeclaim dynamic-pvc; then __rc=0; else __rc=$?; fi
echo "PROBE2_GET_PVC_RC=$__rc"
if PV_NAME=$(kubectl -n probe-broken get persistentvolumeclaim dynamic-pvc -o jsonpath='{.spec.volumeName}'); then __rc=0; else __rc=$?; fi
echo "PROBE2_PVNAME_RC=$__rc PV_NAME=[$PV_NAME]"
if kubectl get persistentvolume "$PV_NAME" -o jsonpath='{.spec.storageClassName}{"\n"}'; then __rc=0; else __rc=$?; fi
echo "PROBE2_GET_PV_EMPTY_RC=$__rc"
kubectl delete ns probe-broken --wait=false
kubectl delete sc broken-sc

printf '=== [AC03-PROBE-3] Applying YAML L254 my-claim as printed -> B04/B05/B06 ===\n'
kubectl create ns probe-myclaim
cat <<'EOF' | kubectl -n probe-myclaim apply -f -
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: my-claim
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 10Gi
  # No storageClassName specified - uses default if one exists
EOF
if kubectl -n probe-myclaim get persistentvolumeclaim my-claim -o jsonpath='{.spec.volumeName}'; then __rc=0; else __rc=$?; fi
echo ""
echo "PROBE3_B04_S1_RC=$__rc"
if kubectl -n probe-myclaim get persistentvolumeclaim my-claim; then __rc=0; else __rc=$?; fi
echo "PROBE3_B05_S1_RC=$__rc"
if kubectl -n probe-myclaim patch persistentvolumeclaim my-claim -p '{"spec":{"resources":{"requests":{"storage":"20Gi"}}}}'; then __rc=0; else __rc=$?; fi
echo "PROBE3_B05_S2_STANDARD_RC=$__rc"
cat <<'EOF' | kubectl apply -f -
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: probe-expand-sc
provisioner: rancher.io/local-path
reclaimPolicy: Delete
volumeBindingMode: WaitForFirstConsumer
allowVolumeExpansion: true
EOF
cat <<'EOF' | kubectl -n probe-myclaim apply -f -
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: expand-claim
spec:
  accessModes: [ReadWriteOnce]
  resources:
    requests:
      storage: 1Gi
  storageClassName: probe-expand-sc
---
apiVersion: v1
kind: Pod
metadata:
  name: expand-pod
spec:
  containers:
  - name: app
    image: busybox:1.37
    command: ["sleep", "3600"]
    volumeMounts:
    - name: data
      mountPath: /data
  volumes:
  - name: data
    persistentVolumeClaim:
      claimName: expand-claim
EOF
kubectl -n probe-myclaim wait --for=condition=Ready pod/expand-pod --timeout=90s || true
if kubectl -n probe-myclaim patch persistentvolumeclaim expand-claim -p '{"spec":{"resources":{"requests":{"storage":"2Gi"}}}}'; then __rc=0; else __rc=$?; fi
echo "PROBE3_EXPAND_PATCH_RC=$__rc"
sleep 5
kubectl -n probe-myclaim describe persistentvolumeclaim expand-claim | tail -n 25 || true
kubectl -n probe-myclaim get pvc expand-claim -o jsonpath='req={.spec.resources.requests.storage} cap={.status.capacity.storage} conds={.status.conditions}{"\n"}' || true
kubectl delete ns probe-myclaim --wait=false
kubectl delete sc probe-expand-sc
true
```

### Cleanup: Tear down trial cluster

```bash
KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$TRIAL_CLUSTER" --kubeconfig "$TRIAL_DIR/kubeconfig"
rm -rf -- "$TRIAL_DIR"
unset KUBECONFIG TRIAL_DIR TRIAL_CLUSTER
```
