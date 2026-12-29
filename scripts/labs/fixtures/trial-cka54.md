# Trial run: CKA 5.4 Worker Node Failures (temporary, do not merge)

Verbatim bash statements extracted from `src/content/docs/k8s/cka/part5-troubleshooting/module-5.4-worker-nodes.md` at `c6fbb312049c83b09723770762b5fb1cb3dd31f8`.

## Hands-On Exercise

### Setup: Pre-existing AC-04 cluster (somebody else)

```bash
OTHER_DIR=$(mktemp -d /tmp/trial-cka54-other.XXXXXXXX)
OTHER_CLUSTER=trial-cka54-other-$(printf %s "${OTHER_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$OTHER_CLUSTER" --kubeconfig "$OTHER_DIR/kubeconfig" --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5
export KUBECONFIG="$OTHER_DIR/kubeconfig"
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
trial_snapshot "$OTHER_DIR/pre.txt"
sha256sum "$OTHER_DIR/kubeconfig" >"$OTHER_DIR/kubeconfig.sha256"
KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters | sort >"$OTHER_DIR/clusters.pre"
```

### Theory concrete commands (B01 L84/L90, B10 L402)

```bash
printf '=== [cka54] B01 S01 L84 ===\n'
if {
kubectl get nodes
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B01 S01 L84 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B01 S03 L90 ===\n'
if {
kubectl get nodes -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,REASON:.status.conditions[?(@.type=="Ready")].reason'
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B01 S03 L90 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B10 S02 L402 ===\n'
if {
kubectl top pods -A --sort-by=memory
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B10 S02 L402 EXIT=%s ---\n' "$__trial_rc"
```

### Hands-On B18 (L775): Setup

```bash
printf '=== [cka54] B18 S01 L775 ===\n'
if {
lab() {
  command kubectl --kubeconfig "${LAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$LAB_DIR/cache" \
    --context "kind-${LAB_CLUSTER:?run the Setup block first}" "$@"
}
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B18 S01 L775 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B18 S02 L780 ===\n'
if {
lab_node() {
  docker exec "${LAB_WORKER:?run the Setup block first}" "$@"
}
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B18 S02 L780 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B18 S03 L783 ===\n'
if {
lab_must_fail() {  # usage: lab_must_fail '<text the error must contain>' <command...>
  local out
  if out=$("${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* || ( $1 == no && $out == *[[:space:]]* ) || ( $1 == no && $out != *no ) ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B18 S03 L783 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B18 S04 L794 ===\n'
if {
lab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B18 S04 L794 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B18 S05 L795 ===\n'
if {
if [[ -n ${LAB_CREATED:-} || -n ${LAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${LAB_CLUSTER:-unknown}'; run lab_cleanup first." >&2; false
elif [[ -z $lab_minor || $lab_minor -lt 36 || $lab_minor -gt 38 ]]; then
  echo "kubectl client minor '${lab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! command -v jq >/dev/null || ! docker info >/dev/null 2>&1; then
  echo 'This lab needs jq and a running Docker daemon; install or start them first.' >&2; false
elif ! LAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $LAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset LAB_DOCKER_ID; false
else
  LAB_DIR=$(mktemp -d /tmp/cka-nodes.XXXXXXXX) &&
    LAB_CLUSTER=cka-nodes-$(printf %s "${LAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$LAB_DOCKER_ID" > "$LAB_DIR/docker-id" &&
    printf 'LAB_DIR=%s\nLAB_CLUSTER=%s\nLAB_DOCKER_ID=%s\n' "$LAB_DIR" "$LAB_CLUSTER" "$LAB_DOCKER_ID" &&
    printf '%s\n' 'kind: Cluster' 'apiVersion: kind.x-k8s.io/v1alpha4' 'nodes:' \
      '- role: control-plane' '- role: worker' >"$LAB_DIR/kind.yaml" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$LAB_CLUSTER" \
      --kubeconfig "$LAB_DIR/kubeconfig" --config "$LAB_DIR/kind.yaml" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    LAB_CREATED=true &&
    [[ $(docker inspect --format '{{ index .Config.Labels "io.x-k8s.kind.cluster" }}/{{ index .Config.Labels "io.x-k8s.kind.role" }}' "$LAB_CLUSTER-worker") == "$LAB_CLUSTER/worker" ]] &&
    LAB_WORKER=$LAB_CLUSTER-worker &&
    printf 'LAB_WORKER=%s\n' "$LAB_WORKER" &&
    lab version
fi
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B18 S05 L795 EXIT=%s ---\n' "$__trial_rc"
```

### Hands-On B19 (L831): Task 1: Record a Healthy Baseline

```bash
printf '=== [cka54] B19 S01 L831 ===\n'
if {
lab wait --for=condition=Ready node --all --timeout=180s
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B19 S01 L831 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B19 S02 L832 ===\n'
if {
lab get nodes -o wide
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B19 S02 L832 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B19 S03 L833 ===\n'
if {
lab get node "$LAB_WORKER" -o jsonpath='{range .status.conditions[*]}{.type}{"="}{.status}{" ("}{.reason}{")"}{"\n"}{end}'
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B19 S03 L833 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B19 S04 L834 ===\n'
if {
lab get node "$LAB_WORKER" -o jsonpath='{.spec.taints}{"\n"}'
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B19 S04 L834 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B19 S05 L835 ===\n'
if {
lab get lease "$LAB_WORKER" -n kube-node-lease -o jsonpath='{.spec.renewTime}{"\n"}';
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B19 S05 L835 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B19 S06 L835 ===\n'
if {
 date -u +%Y-%m-%dT%H:%M:%SZ
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B19 S06 L835 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B19 S07 L836 ===\n'
if {
lab create deployment web --image=busybox:1.37 --replicas=2 -- sleep 3600
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B19 S07 L836 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B19 S08 L837 ===\n'
if {
lab rollout status deployment/web --timeout=180s
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B19 S08 L837 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B19 S09 L838 ===\n'
if {
lab get pods -l app=web -o wide
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B19 S09 L838 EXIT=%s ---\n' "$__trial_rc"
```

### Hands-On B20 (L852): Task 2: Stop the kubelet and Watch the Heartbeat Expire

```bash
printf '=== [cka54] B20 S01 L852 ===\n'
if {
lab_node systemctl stop kubelet;
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B20 S01 L852 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B20 S02 L852 ===\n'
if {
 date -u +%H:%M:%S
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B20 S02 L852 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B20 S03 L853 ===\n'
if {
lab wait --for=condition=Ready=Unknown node/"$LAB_WORKER" --timeout=180s;
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B20 S03 L853 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B20 S04 L853 ===\n'
if {
 date -u +%H:%M:%S
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B20 S04 L853 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B20 S05 L854 ===\n'
if {
lab get nodes
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B20 S05 L854 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B20 S06 L855 ===\n'
if {
lab get node "$LAB_WORKER" -o jsonpath='{range .status.conditions[*]}{.type}{"="}{.status}{" ("}{.reason}{")"}{"\n"}{end}'
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B20 S06 L855 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B20 S07 L856 ===\n'
if {
lab get node "$LAB_WORKER" -o jsonpath='{range .spec.taints[*]}{.key}{":"}{.effect}{"\n"}{end}'
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B20 S07 L856 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B20 S08 L857 ===\n'
if {
lab get pods -l app=web -o wide
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B20 S08 L857 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B20 S09 L858 ===\n'
if {
lab_must_fail '10250' lab logs deployment/web
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B20 S09 L858 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B20 S10 L859 ===\n'
if {
lab_must_fail inactive lab_node systemctl is-active kubelet
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B20 S10 L859 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B20 S11 L860 ===\n'
if {
lab_node journalctl -u kubelet --no-pager -n 5
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B20 S11 L860 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B20 S12 L861 ===\n'
if {
lab_node crictl ps --label io.kubernetes.pod.namespace=default
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B20 S12 L861 EXIT=%s ---\n' "$__trial_rc"
printf '=== [PROBE] B20 pod Ready condition vs containerStatuses.ready while kubelet stopped ===\n'
lab get pods -l app=web -o jsonpath='{range .items[*]}{.metadata.name} readyCond={.status.conditions[?(@.type=="Ready")].status} containerReady={.status.containerStatuses[0].ready} phase={.status.phase}{"\n"}{end}' || true
```

### Hands-On B21 (L869): Task 2: Stop the kubelet and Watch the Heartbeat Expire

```bash
printf '=== [cka54] B21 S01 L869 ===\n'
if {
lab_node systemctl start kubelet
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B21 S01 L869 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B21 S02 L870 ===\n'
if {
lab wait --for=condition=Ready node/"$LAB_WORKER" --timeout=180s
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B21 S02 L870 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B21 S03 L871 ===\n'
if {
lab get node "$LAB_WORKER" -o jsonpath='{.spec.taints}{"\n"}'
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B21 S03 L871 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B21 S04 L872 ===\n'
if {
lab get pods -l app=web -o wide
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B21 S04 L872 EXIT=%s ---\n' "$__trial_rc"
printf '=== [PROBE] B21 pod Ready condition after kubelet restart ===\n'
lab get pods -l app=web -o jsonpath='{range .items[*]}{.metadata.name} readyCond={.status.conditions[?(@.type=="Ready")].status} containerReady={.status.containerStatuses[0].ready} restarts={.status.containerStatuses[0].restartCount}{"\n"}{end}' || true
```

### Hands-On B22 (L887): Task 3: Stop the Container Runtime and Read the Fingerprint

```bash
printf '=== [cka54] B22 S01 L887 ===\n'
if {
lab_node systemctl stop containerd
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B22 S01 L887 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B22 S02 L888 ===\n'
if {
lab_must_fail '/run/containerd/containerd.sock' lab_node crictl info
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B22 S02 L888 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B22 S03 L889 ===\n'
if {
lab wait --for=condition=Ready=False node/"$LAB_WORKER" --timeout=180s
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B22 S03 L889 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B22 S04 L890 ===\n'
if {
lab get node "$LAB_WORKER" -o jsonpath='{range .status.conditions[?(@.type=="Ready")]}{.status}{" "}{.reason}{": "}{.message}{"\n"}{end}'
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B22 S04 L890 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B22 S05 L891 ===\n'
if {
lab get node "$LAB_WORKER" -o jsonpath='{range .spec.taints[*]}{.key}{":"}{.effect}{"\n"}{end}'
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B22 S05 L891 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B22 S06 L892 ===\n'
if {
lab_node systemctl is-active kubelet
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B22 S06 L892 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B22 S07 L893 ===\n'
if {
lab_node journalctl -u kubelet --no-pager --since "3 min ago" | grep -m 3 'sanity check failed'
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B22 S07 L893 EXIT=%s ---\n' "$__trial_rc"
printf '=== [PROBE] B22 kubelet journal sample during containerd stop ===\n'
lab_node journalctl -u kubelet --no-pager --since '3 min ago' | grep -iE 'runtime|sanity|containerd' | tail -n 10 || true
```

### Hands-On B23 (L901): Task 3: Stop the Container Runtime and Read the Fingerprint

```bash
printf '=== [cka54] B23 S01 L901 ===\n'
if {
lab_node systemctl start containerd
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B23 S01 L901 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B23 S02 L902 ===\n'
if {
lab wait --for=condition=Ready node/"$LAB_WORKER" --timeout=180s
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B23 S02 L902 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B23 S03 L903 ===\n'
if {
lab_node crictl ps --label io.kubernetes.pod.namespace=default
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B23 S03 L903 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B23 S04 L904 ===\n'
if {
lab get pods -l app=web -o wide
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B23 S04 L904 EXIT=%s ---\n' "$__trial_rc"
```

### Hands-On B24 (L918): Task 4: Read the Effective kubelet Configuration and Resource Evidence

```bash
printf '=== [cka54] B24 S01 L918 ===\n'
if {
lab_node systemctl cat kubelet
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B24 S01 L918 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B24 S02 L919 ===\n'
if {
lab get --raw "/api/v1/nodes/$LAB_WORKER/proxy/configz" | jq '.kubeletconfig | {containerRuntimeEndpoint, failSwapOn, failCgroupV1, evictionHard, mergeDefaultEvictionSettings, shutdownGracePeriod, shutdownGracePeriodCriticalPods, nodeStatusUpdateFrequency, nodeStatusReportFrequency}'
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B24 S02 L919 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B24 S03 L920 ===\n'
if {
lab_node sh -c 'df -h /var/lib/containerd; df -i /var/lib/containerd; cat /proc/sys/kernel/pid_max; ls /proc | grep -c "^[0-9]"'
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B24 S03 L920 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B24 S04 L921 ===\n'
if {
lab describe node "$LAB_WORKER" | sed -n '/^Allocated resources:/,/^Events:/p'
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B24 S04 L921 EXIT=%s ---\n' "$__trial_rc"
printf '=== [PROBE] B24 verify node file paths named in theory B04/B05 ===\n'
lab_node sh -c 'for f in /var/lib/kubelet/config.yaml /var/lib/kubelet/instance-config.yaml /var/lib/kubelet/kubeadm-flags.env /etc/kubernetes/kubelet.conf /var/lib/kubelet/pki/kubelet-client-current.pem /etc/crictl.yaml; do ls -la "$f" 2>&1 || true; done'
lab_node grep -i cert /etc/kubernetes/kubelet.conf /var/lib/kubelet/config.yaml || true
lab_node openssl x509 -noout -enddate -in /var/lib/kubelet/pki/kubelet-client-current.pem || true
```

### Hands-On B25 (L935): Task 5: Cordon, Drain, and Uncordon Safely

```bash
printf '=== [cka54] B25 S01 L935 ===\n'
if {
lab cordon "$LAB_WORKER"
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B25 S01 L935 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B25 S02 L936 ===\n'
if {
lab get node "$LAB_WORKER"
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B25 S02 L936 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B25 S03 L937 ===\n'
if {
lab run probe --image=busybox:1.37 --restart=Never -- sleep 600
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B25 S03 L937 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B25 S04 L938 ===\n'
if {
lab get pod probe -o wide
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B25 S04 L938 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B25 S05 L939 ===\n'
if {
lab get events --field-selector involvedObject.name=probe,reason=FailedScheduling
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B25 S05 L939 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B25 S06 L940 ===\n'
if {
lab drain "$LAB_WORKER" --ignore-daemonsets --delete-emptydir-data --timeout=180s
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B25 S06 L940 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B25 S07 L941 ===\n'
if {
lab get pods -o wide
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B25 S07 L941 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B25 S08 L942 ===\n'
if {
lab uncordon "$LAB_WORKER"
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B25 S08 L942 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B25 S09 L943 ===\n'
if {
lab wait --for=condition=PodScheduled pod/probe --timeout=120s
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B25 S09 L943 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B25 S10 L944 ===\n'
if {
lab rollout status deployment/web --timeout=180s
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B25 S10 L944 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B25 S11 L945 ===\n'
if {
lab get pods -o wide
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B25 S11 L945 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B25 S12 L946 ===\n'
if {
lab delete pod probe --wait=true
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B25 S12 L946 EXIT=%s ---\n' "$__trial_rc"
printf '=== [PROBE] B25 check node unschedulable after uncordon ===\n'
lab get node "$LAB_WORKER" -o jsonpath='unschedulable={.spec.unschedulable}{"\n"}' || true
```

### Hands-On B26 (L970): Drill 1: Node Status Check

```bash
printf '=== [cka54] B26 S01 L970 ===\n'
if {
# Task: List all nodes with their status
lab get nodes
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B26 S01 L970 EXIT=%s ---\n' "$__trial_rc"
```

### Hands-On B27 (L977): Drill 2: Ready Status and Reason

```bash
printf '=== [cka54] B27 S01 L977 ===\n'
if {
# Task: Show each node's Ready status and reason, which tells False from Unknown
lab get nodes -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,REASON:.status.conditions[?(@.type=="Ready")].reason'
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B27 S01 L977 EXIT=%s ---\n' "$__trial_rc"
```

### Hands-On B28 (L984): Drill 3: kubelet Status

```bash
printf '=== [cka54] B28 S01 L984 ===\n'
if {
# Task: Check if kubelet is running (inside the worker node)
lab_node systemctl status kubelet --no-pager
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B28 S01 L984 EXIT=%s ---\n' "$__trial_rc"
```

### Hands-On B29 (L991): Drill 4: kubelet Logs

```bash
printf '=== [cka54] B29 S01 L991 ===\n'
if {
# Task: View last 20 lines of kubelet logs
lab_node journalctl -u kubelet --no-pager -n 20
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B29 S01 L991 EXIT=%s ---\n' "$__trial_rc"
```

### Hands-On B30 (L998): Drill 5: Container Runtime Status

```bash
printf '=== [cka54] B30 S01 L998 ===\n'
if {
# Task: Check containerd and list containers
lab_node systemctl status containerd --no-pager
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B30 S01 L998 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B30 S02 L1000 ===\n'
if {
lab_node crictl ps
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B30 S02 L1000 EXIT=%s ---\n' "$__trial_rc"
```

### Hands-On B31 (L1006): Drill 6: Node Taints and Allocated Resources

```bash
printf '=== [cka54] B31 S01 L1006 ===\n'
if {
# Task: Show the worker's taints and its allocated requests
lab get node "$LAB_WORKER" -o jsonpath='{.spec.taints}{"\n"}'
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B31 S01 L1006 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B31 S02 L1008 ===\n'
if {
lab describe node "$LAB_WORKER" | sed -n '/^Allocated resources:/,/^Events:/p'
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B31 S02 L1008 EXIT=%s ---\n' "$__trial_rc"
```

### Hands-On B32 (L1014): Drill 7: Drain Preview

```bash
printf '=== [cka54] B32 S01 L1014 ===\n'
if {
# Task: Show what a drain would evict, without changing anything
# (a bare Pod on the node would need --force; Task 5 removed probe for this reason)
lab drain "$LAB_WORKER" --ignore-daemonsets --delete-emptydir-data --dry-run=client
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B32 S01 L1014 EXIT=%s ---\n' "$__trial_rc"
printf '=== [PROBE] B32 check Drill 7 dry-run did not cordon node ===\n'
lab get node "$LAB_WORKER" -o jsonpath='unschedulable={.spec.unschedulable}{"\n"}' || true
```

### Hands-On B33 (L1022): Drill 8: Disk Usage

```bash
printf '=== [cka54] B33 S01 L1022 ===\n'
if {
# Task: Check disk space and inodes for the runtime's storage on the node
lab_node df -h /var/lib/containerd
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B33 S01 L1022 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B33 S02 L1024 ===\n'
if {
lab_node df -i /var/lib/containerd
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B33 S02 L1024 EXIT=%s ---\n' "$__trial_rc"
```

### AC-03 Broken-Object Probes on cka54 lab cluster

```bash
printf '=== [AC03-PROBE-1] Task 5 FailedScheduling check on nonexistent pod (exits 0 with no events) ===\n'
if lab get events --field-selector involvedObject.name=nonexistent-pod,reason=FailedScheduling; then __rc=0; else __rc=$?; fi
echo "PROBE1_EVENTS_RC=$__rc"

printf '=== [AC03-PROBE-2] Drill 7 with bare pod on worker (verifies comment) ===\n'
lab run probe-bare --image=busybox:1.37 --restart=Never -- sleep 600
lab wait --for=condition=Ready pod/probe-bare --timeout=90s
if lab drain "$LAB_WORKER" --ignore-daemonsets --delete-emptydir-data --dry-run=client; then __rc=0; else __rc=$?; fi
echo "PROBE2_BARE_DRAIN_RC=$__rc"
lab delete pod probe-bare --wait=true
true
```

### Hands-On B34 (L1032): Cleanup

```bash
printf '=== [cka54] B34 S01 L1032 ===\n'
if {
lab_cleanup() {
  local clusters daemon recorded extra
  [[ ${LAB_CREATED:-} == true && -n ${LAB_CLUSTER:-} && -d ${LAB_DIR:-} && -n ${LAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $LAB_DIR =~ ^/tmp/cka-nodes\.[[:alnum:]]{8}$ ||
    $LAB_CLUSTER != "cka-nodes-$(printf %s "${LAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$LAB_DIR and $LAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$LAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$LAB_DOCKER_ID" ]]; then
    echo "The daemon record $LAB_DIR/docker-id is missing or differs from LAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run lab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$LAB_CLUSTER" --kubeconfig "$LAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $LAB_DIR until deletion of $LAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$LAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $LAB_CLUSTER; run lab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$LAB_DIR/cache" && rm -f -- "$LAB_DIR/kubeconfig" "$LAB_DIR/kind.yaml" && if ! extra=$(find "$LAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $LAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$LAB_DIR/docker-id" && rmdir -- "$LAB_DIR" || { printf '%s\n' "$recorded" > "$LAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $LAB_CLUSTER and $LAB_DIR."
  unset LAB_CREATED LAB_CLUSTER LAB_DIR LAB_DOCKER_ID LAB_WORKER lab_minor
  unset -f lab lab_node lab_must_fail
}
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B34 S01 L1032 EXIT=%s ---\n' "$__trial_rc"
printf '=== [cka54] B34 S02 L1059 ===\n'
if {
if ! lab_cleanup; then
  echo "lab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
}; then __trial_rc=0; else __trial_rc=$?; fi
printf -- '--- [cka54] B34 S02 L1059 EXIT=%s ---\n' "$__trial_rc"
printf '=== [AC03-PROBE-3] Calling B34 if ! lab_cleanup wrapper when LAB_CREATED is unset (masks failure -> exit 0) ===\n'
if {
if ! lab_cleanup; then
  echo "lab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
}; then __rc=0; else __rc=$?; fi
echo "PROBE3_MASKED_CLEANUP_RC=$__rc"
```

### AC-04 Audit and Pre-existing Cluster Teardown

```bash
printf '=== [AC04-AUDIT] cka54 pre-existing cluster ===\n'
sha256sum -c "$OTHER_DIR/kubeconfig.sha256" || echo 'KUBECONFIG_CHANGED=true'
KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters | sort >"$OTHER_DIR/clusters.post"
diff -u "$OTHER_DIR/clusters.pre" "$OTHER_DIR/clusters.post" || true
trial_snapshot "$OTHER_DIR/post.txt"
printf '=== [AC04-DIFF] cka54 ===\n'
diff -u "$OTHER_DIR/pre.txt" "$OTHER_DIR/post.txt" || true
KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$OTHER_CLUSTER" --kubeconfig "$OTHER_DIR/kubeconfig"
rm -rf -- "$OTHER_DIR"
unset KUBECONFIG OTHER_DIR OTHER_CLUSTER
```
