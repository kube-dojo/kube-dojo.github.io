# Temporary hosted kind proof for Ceph 4.2, Local Storage 4.3, and DevEx 8.3

This temporary file exists only on the held draft PR to run literal setup, image-load, and cleanup excerpts through `scripts/labs/lab_proof.py` on hosted `kind`, and is removed before final review/merge.

## Hands-On Exercise

### Harness Setup: Sentinel Config, User Files, and Bystander Cluster

```bash
mkdir -p "$HOME/.kube"
printf 'apiVersion: v1\nkind: Config\ncurrent-context: user-sentinel\n' > "$HOME/.kube/config"
sentinel_kube_sha=$(sha256sum "$HOME/.kube/config" | awk '{print $1}')
printf 'FROM scratch\n# user sentinel Dockerfile\n' > Dockerfile
printf '<h1>user sentinel index</h1>\n' > index.html
sentinel_df_sha=$(sha256sum Dockerfile | awk '{print $1}')
sentinel_idx_sha=$(sha256sum index.html | awk '{print $1}')
bystander_dir=$(mktemp -d /tmp/bystander.XXXXXX)
bystander_cluster="bystander-$(printf '%s' "${bystander_dir##*.}" | tr '[:upper:]' '[:lower:]')"
kind create cluster --name "$bystander_cluster" --kubeconfig "$bystander_dir/kubeconfig" --wait 120s
kind get clusters
```

### Ceph 4.2 Setup (Task 1 and Complete Script Reference)

```bash
unset cluster lab_dir daemon_id
export KUBECONFIG=/dev/null
lab_dir=$(mktemp -d /tmp/ceph42.XXXXXX) &&
  export KUBECONFIG="$lab_dir/kubeconfig" &&
  daemon_id=$(docker info --format '{{.ID}}') &&
  [[ -n "$daemon_id" ]] &&
  candidate="ceph42-$(printf '%s' "${lab_dir##*.}" | tr '[:upper:]' '[:lower:]')" &&
  clusters=$(kind get clusters) &&
  ! grep -Fxq "$candidate" <<< "$clusters" &&
  cluster="$candidate" &&
  printf 'Practice cluster: %s (%s)\n' "$cluster" "$KUBECONFIG" &&
  kind create cluster --name "$cluster" --kubeconfig "$KUBECONFIG" --config=- <<EOF &&
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
  - role: control-plane
  - role: worker
  - role: worker
  - role: worker
EOF
  printf 'Ready: %s (%s)\n' "$cluster" "$KUBECONFIG"
```

### Ceph 4.2 Cleanup (Task 6 and Complete Script Reference)

```bash
[[ -n "${lab_dir:-}" && "${cluster:-}" == ceph42-?* && "${KUBECONFIG:-}" == "$lab_dir/kubeconfig" && -n "${daemon_id:-}" ]] &&
  if [[ $(docker info --format '{{.ID}}') != "$daemon_id" ]]; then echo 'Docker daemon changed; stop.' >&2; false; fi &&
  kind delete cluster --name "$cluster" --kubeconfig "$KUBECONFIG"
```

### Local Storage 4.3 Setup

```bash
unset cluster lab_dir daemon_id
export KUBECONFIG=/dev/null
lab_dir=$(mktemp -d /tmp/storage43.XXXXXX) &&
  export KUBECONFIG="$lab_dir/kubeconfig" &&
  daemon_id=$(docker info --format '{{.ID}}') &&
  [[ -n "$daemon_id" ]] &&
  candidate="storage43-$(printf '%s' "${lab_dir##*.}" | tr '[:upper:]' '[:lower:]')" &&
  clusters=$(kind get clusters) &&
  ! grep -Fxq "$candidate" <<< "$clusters" &&
  cluster="$candidate" &&
  printf 'Practice cluster: %s (%s)\n' "$cluster" "$KUBECONFIG" &&
  kind create cluster --name "$cluster" --kubeconfig "$KUBECONFIG" --config=- <<EOF &&
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
  - role: control-plane
  - role: worker
  - role: worker
  - role: worker
EOF
  printf 'Ready: %s (%s)\n' "$cluster" "$KUBECONFIG"
```

### Local Storage 4.3 Cleanup

```bash
[[ -n "${lab_dir:-}" && "${cluster:-}" == storage43-?* && "${KUBECONFIG:-}" == "$lab_dir/kubeconfig" && -n "${daemon_id:-}" ]] &&
  if [[ $(docker info --format '{{.ID}}') != "$daemon_id" ]]; then echo 'Docker daemon changed; stop.' >&2; false; fi &&
  kind delete cluster --name "$cluster" --kubeconfig "$KUBECONFIG"
```

### DevEx 8.3 Worked Example Setup

```bash
unset cluster lab_dir daemon_id
export KUBECONFIG=/dev/null
lab_dir=$(mktemp -d /tmp/devex83-ex.XXXXXX) &&
  export KUBECONFIG="$lab_dir/kubeconfig" &&
  daemon_id=$(docker info --format '{{.ID}}') &&
  [[ -n "$daemon_id" ]] &&
  candidate="devex83-ex-$(printf '%s' "${lab_dir##*.}" | tr '[:upper:]' '[:lower:]')" &&
  clusters=$(kind get clusters) &&
  ! grep -Fxq "$candidate" <<< "$clusters" &&
  cluster="$candidate" &&
  printf 'Practice cluster: %s (%s)\n' "$cluster" "$KUBECONFIG" &&
  kind create cluster --name "$cluster" --kubeconfig "$KUBECONFIG" --config - <<EOF &&
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
- role: control-plane
  kubeadmConfigPatches:
  - |
    kind: InitConfiguration
    nodeRegistration:
      kubeletExtraArgs:
        node-labels: "ingress-ready=true"
  extraPortMappings:
  - containerPort: 80
    hostPort: 8080
    protocol: TCP
  - containerPort: 443
    hostPort: 8443
    protocol: TCP
- role: worker
- role: worker
EOF
  printf 'Ready: %s (%s)\n' "$cluster" "$KUBECONFIG"
```

### DevEx 8.3 Worked Example Build and Load

```bash
docker build -t demo-app:v1 -f - . <<EOF
FROM nginx:alpine
RUN echo '<h1>Hello from local Kubernetes</h1>' > /usr/share/nginx/html/index.html
EOF

kind load docker-image demo-app:v1 --name "${cluster:?Run Cluster Creation in this shell first}"
```

### DevEx 8.3 Worked Example Teardown

```bash
[[ -n "${lab_dir:-}" && "${cluster:-}" == devex83-ex-?* && "${KUBECONFIG:-}" == "$lab_dir/kubeconfig" && -n "${daemon_id:-}" ]] &&
  if [[ $(docker info --format '{{.ID}}') != "$daemon_id" ]]; then echo 'Docker daemon changed; stop.' >&2; false; fi &&
  kind delete cluster --name "$cluster" --kubeconfig "$KUBECONFIG"
```

### DevEx 8.3 Hands-On Task 1 Setup

```bash
unset cluster lab_dir daemon_id
export KUBECONFIG=/dev/null
lab_dir=$(mktemp -d /tmp/devex83-lab.XXXXXX) &&
  export KUBECONFIG="$lab_dir/kubeconfig" &&
  daemon_id=$(docker info --format '{{.ID}}') &&
  [[ -n "$daemon_id" ]] &&
  candidate="devex83-lab-$(printf '%s' "${lab_dir##*.}" | tr '[:upper:]' '[:lower:]')" &&
  clusters=$(kind get clusters) &&
  ! grep -Fxq "$candidate" <<< "$clusters" &&
  cluster="$candidate" &&
  printf 'Practice cluster: %s (%s)\n' "$cluster" "$KUBECONFIG" &&
  kind create cluster --name "$cluster" --kubeconfig "$KUBECONFIG" --config - <<EOF &&
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
- role: control-plane
  kubeadmConfigPatches:
  - |
    kind: InitConfiguration
    nodeRegistration:
      kubeletExtraArgs:
        node-labels: "ingress-ready=true"
  extraPortMappings:
  - containerPort: 80
    hostPort: 8080
    protocol: TCP
- role: worker
- role: worker
EOF
  printf 'Ready: %s (%s)\n' "$cluster" "$KUBECONFIG"
```

### DevEx 8.3 Hands-On Task 3 Build and Load

```bash
mkdir -p "${lab_dir:?Run Task 1 in this shell first}/app"
echo '<h1>Local K8s Lab</h1><p>Pod: '"$(hostname)"'</p>' > "$lab_dir/app/index.html"
echo 'FROM nginx:alpine' > "$lab_dir/app/Dockerfile"
echo 'COPY index.html /usr/share/nginx/html/index.html' >> "$lab_dir/app/Dockerfile"
docker build -t lab-app:v1 "$lab_dir/app"
kind load docker-image lab-app:v1 --name "${cluster:?Run Task 1 in this shell first}"
```

### DevEx 8.3 Hands-On Task 6 Teardown

```bash
[[ -n "${lab_dir:-}" && "${cluster:-}" == devex83-lab-?* && "${KUBECONFIG:-}" == "$lab_dir/kubeconfig" && -n "${daemon_id:-}" ]] &&
  if [[ $(docker info --format '{{.ID}}') != "$daemon_id" ]]; then echo 'Docker daemon changed; stop.' >&2; false; fi &&
  kind delete cluster --name "$cluster" --kubeconfig "$KUBECONFIG"
```

### Harness Safety Guards and Bystander Teardown

```bash
! ( unset cluster lab_dir daemon_id KUBECONFIG; [[ -n "${lab_dir:-}" && "${cluster:-}" == ceph42-?* && "${KUBECONFIG:-}" == "$lab_dir/kubeconfig" && -n "${daemon_id:-}" ]] && if [[ $(docker info --format '{{.ID}}') != "$daemon_id" ]]; then false; fi && kind delete cluster --name "$cluster" --kubeconfig "$KUBECONFIG" )
! ( unset cluster lab_dir daemon_id; export KUBECONFIG=/dev/null; lab_dir=$(mktemp -d /tmp/bystander-col.XXXXXX); export KUBECONFIG="$lab_dir/kubeconfig"; daemon_id=$(docker info --format '{{.ID}}'); candidate="$bystander_cluster"; clusters=$(kind get clusters) && ! grep -Fxq "$candidate" <<< "$clusters" && cluster="$candidate"; [[ -n "${lab_dir:-}" && "${cluster:-}" == bystander-?* && "${KUBECONFIG:-}" == "$lab_dir/kubeconfig" && -n "${daemon_id:-}" ]] && if [[ $(docker info --format '{{.ID}}') != "$daemon_id" ]]; then false; fi && kind delete cluster --name "$cluster" --kubeconfig "$KUBECONFIG" )
! ( lab_dir="$bystander_dir"; cluster="$bystander_cluster"; KUBECONFIG="$lab_dir/kubeconfig"; daemon_id=wrong-daemon-id; [[ -n "${lab_dir:-}" && "${cluster:-}" == bystander-?* && "${KUBECONFIG:-}" == "$lab_dir/kubeconfig" && -n "${daemon_id:-}" ]] && if [[ $(docker info --format '{{.ID}}') != "$daemon_id" ]]; then false; fi && kind delete cluster --name "$cluster" --kubeconfig "$KUBECONFIG" )
! ( lab_dir=/tmp/devex83-lab.fake; cluster=devex83-lab-fake; KUBECONFIG="$lab_dir/kubeconfig"; [[ -n "${lab_dir:-}" && "${cluster:-}" == devex83-ex-?* && "${KUBECONFIG:-}" == "$lab_dir/kubeconfig" ]] )
[[ -z $(KUBECONFIG=/dev/null kubectl config current-context 2>/dev/null) ]]
kind get clusters | grep -Fxq "$bystander_cluster"
kind delete cluster --name "$bystander_cluster" --kubeconfig "$bystander_dir/kubeconfig"
```
