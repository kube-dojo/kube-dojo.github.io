---
title: "Module 1.1: CNI Configuration, IPAM, Multus & Packet-Level Triage"
slug: k8s/ckne/part1-core-service-operations/module-1.1-cni-ipam-multus-and-packet-triage
sidebar:
  order: 21
---

FEASIBILITY TRIAL DRAFT. This page is not the lesson; it holds the lab blocks for the hosted feasibility run only.

## Hands-On Exercise

### Setup

```bash
netlab() {
  command kubectl --kubeconfig "${NETLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$NETLAB_DIR/cache" \
    --context "kind-${NETLAB_CLUSTER:?run the Setup block first}" --namespace net-lab "$@"
}
netlab_helm() {
  HELM_CACHE_HOME="${NETLAB_DIR:?run the Setup block first}/helm/cache" \
    HELM_CONFIG_HOME="$NETLAB_DIR/helm/config" HELM_DATA_HOME="$NETLAB_DIR/helm/data" \
    command helm --kubeconfig "$NETLAB_DIR/kubeconfig" \
    --kube-context "kind-${NETLAB_CLUSTER:?run the Setup block first}" "$@"
}
netlab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
netlab_helm_version=$(helm version --template '{{.Version}}' 2>/dev/null)
if [[ -n ${NETLAB_CREATED:-} || -n ${NETLAB_DIR:-} ]]; then
  echo "This shell already has Setup state for '${NETLAB_CLUSTER:-unknown}'; run the Cleanup block first." >&2; false
elif [[ -z $netlab_minor || $netlab_minor -lt 36 || $netlab_minor -gt 38 ]]; then
  echo "kubectl client minor '${netlab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif [[ ! $netlab_helm_version =~ ^v(3\.(2[2-9]|[3-9][0-9])|4\.[0-9]+)\. ]]; then
  echo "Helm '${netlab_helm_version:-not found}' is not 3.22 or later or 4.x; install a supported Helm first." >&2; false
elif ! NETLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $NETLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset NETLAB_DOCKER_ID; false
else
  NETLAB_DIR=$(mktemp -d /tmp/ckne-netlab.XXXXXXXX) &&
    NETLAB_CLUSTER=ckne-netlab-$(printf %s "${NETLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$NETLAB_DOCKER_ID" > "$NETLAB_DIR/docker-id" &&
    printf 'NETLAB_DIR=%s\nNETLAB_CLUSTER=%s\n%s\n' "$NETLAB_DIR" "$NETLAB_CLUSTER" 'NETLAB_DOCKER_ID=$(<"$NETLAB_DIR/docker-id")' &&
    mkdir "$NETLAB_DIR/files" &&
    cat > "$NETLAB_DIR/files/kind.yaml" <<'EOF' &&
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
networking:
  disableDefaultCNI: true
nodes:
- role: control-plane
- role: worker
EOF
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$NETLAB_CLUSTER" --kubeconfig "$NETLAB_DIR/kubeconfig" \
      --config "$NETLAB_DIR/files/kind.yaml" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    NETLAB_CREATED=true &&
    NETLAB_CP=$NETLAB_CLUSTER-control-plane && NETLAB_WORKER=$NETLAB_CLUSTER-worker &&
    [[ $(KIND_EXPERIMENTAL_PROVIDER=docker kind get nodes --name "$NETLAB_CLUSTER" | LC_ALL=C sort | tr '\n' ' ') == "$NETLAB_CP $NETLAB_WORKER " ]] &&
    command kubectl --kubeconfig "$NETLAB_DIR/kubeconfig" --cache-dir "$NETLAB_DIR/cache" \
      --context "kind-$NETLAB_CLUSTER" create namespace net-lab &&
    netlab version && echo "helm $netlab_helm_version" &&
    netlab get nodes -o wide
fi
```

### Task 1: Install Cilium with Helm

```bash
docker exec "$NETLAB_WORKER" ls -la /etc/cni/net.d/ /opt/cni/bin/
docker exec "$NETLAB_WORKER" crictl images
netlab get nodes -o custom-columns=NAME:.metadata.name,PODCIDRS:.spec.podCIDRs
date -u +%T
netlab_helm install cilium cilium --repo https://helm.cilium.io/ --version 1.20.6 \
  --namespace kube-system \
  --set ipam.mode=cluster-pool \
  --set 'ipam.operator.clusterPoolIPv4PodCIDRList={10.200.0.0/16}' \
  --set ipam.operator.clusterPoolIPv4MaskSize=27 \
  --set cni.exclusive=false \
  --wait --timeout 10m || { netlab -n kube-system get pods -o wide; netlab get events -A | tail -30; false; }
date -u +%T
netlab -n kube-system rollout status daemonset/cilium --timeout=300s
netlab wait --for=condition=Ready node --all --timeout=300s
date -u +%T
netlab get nodes -o wide
netlab -n kube-system get pods -o wide
netlab get ciliumnodes -o custom-columns=NAME:.metadata.name,CILIUM_PODCIDRS:.spec.ipam.podCIDRs
netlab get nodes -o custom-columns=NAME:.metadata.name,NODE_PODCIDRS:.spec.podCIDRs
docker exec "$NETLAB_WORKER" ls -la /etc/cni/net.d/
docker exec "$NETLAB_WORKER" cat /etc/cni/net.d/05-cilium.conflist
NETLAB_AGENT=$(netlab -n kube-system get pods -l k8s-app=cilium --field-selector spec.nodeName="$NETLAB_WORKER" -o jsonpath='{.items[0].metadata.name}') && echo "worker agent: $NETLAB_AGENT"
netlab -n kube-system exec "$NETLAB_AGENT" -c cilium-agent -- cilium-dbg status
netlab -n kube-system get configmap cilium-config -o jsonpath='{.data.write-cni-conf-when-ready}{"\n"}{.data.cni-exclusive}{"\n"}{.data.routing-mode}{"\n"}{.data.tunnel-protocol}{"\n"}{.data.kube-proxy-replacement}{"\n"}{.data.bpf-lb-sock}{"\n"}'
```

### Task 2: Break and Repair the CNI Configuration

```bash
docker exec "$NETLAB_WORKER" sh -c 'cp /etc/cni/net.d/05-cilium.conflist /root/05-cilium.conflist.good && sed -i "s/\"cilium-cni\"/\"cilium-cnx\"/" /etc/cni/net.d/05-cilium.conflist && cat /etc/cni/net.d/05-cilium.conflist'
netlab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: cni-probe
spec:
  nodeName: $NETLAB_WORKER
  containers:
  - name: pause
    image: registry.k8s.io/pause:3.10.1
EOF
netlab_seen=no; for netlab_try in {1..30}; do netlab_ev=$(netlab get events --field-selector involvedObject.name=cni-probe -o jsonpath='{range .items[*]}{.reason}{": "}{.message}{"\n"}{end}') || true; if grep -q FailedCreatePodSandBox <<<"$netlab_ev"; then netlab_seen=yes; break; fi; sleep 2; done; echo "sandbox failure seen: $netlab_seen"; printf '%s\n' "$netlab_ev"
netlab get pod cni-probe -o wide
netlab get node "$NETLAB_WORKER" -o jsonpath='{.status.conditions[?(@.type=="Ready")].status} {.status.conditions[?(@.type=="Ready")].message}{"\n"}'
sleep 20; echo "after 20s, file on node:"; docker exec "$NETLAB_WORKER" cat /etc/cni/net.d/05-cilium.conflist
netlab -n kube-system delete pod "$NETLAB_AGENT"
netlab -n kube-system rollout status daemonset/cilium --timeout=300s
date -u +%T
docker exec "$NETLAB_WORKER" sh -c 'ls -la /etc/cni/net.d/ && cat /etc/cni/net.d/05-cilium.conflist'
netlab wait --for=condition=Ready pod/cni-probe --timeout=180s || { echo "TRIAL: cni-probe not Ready after 180s"; netlab get events --field-selector involvedObject.name=cni-probe; }
date -u +%T
netlab get pod cni-probe -o wide
netlab delete pod cni-probe --wait=true
```

### Task 3: Exhaust and Diagnose the Node Pod CIDR

```bash
NETLAB_AGENT=$(netlab -n kube-system get pods -l k8s-app=cilium --field-selector spec.nodeName="$NETLAB_WORKER" -o jsonpath='{.items[0].metadata.name}') && echo "worker agent: $NETLAB_AGENT"
netlab -n kube-system exec "$NETLAB_AGENT" -c cilium-agent -- cilium-dbg status | grep -E 'IPAM|Routing|KubeProxyReplacement'
netlab apply -f - <<EOF
apiVersion: apps/v1
kind: Deployment
metadata:
  name: fill
spec:
  replicas: 40
  selector:
    matchLabels:
      app: fill
  template:
    metadata:
      labels:
        app: fill
    spec:
      nodeSelector:
        kubernetes.io/hostname: $NETLAB_WORKER
      terminationGracePeriodSeconds: 0
      containers:
      - name: pause
        image: registry.k8s.io/pause:3.10.1
EOF
sleep 60
netlab get pods -l app=fill --no-headers | awk '{print $3}' | sort | uniq -c
netlab get pods -l app=fill -o jsonpath='{range .items[*]}{.status.podIP}{"\n"}{end}' | grep -c . || true
NETLAB_STUCK=$(netlab get pods -l app=fill --field-selector status.phase=Pending -o jsonpath='{.items[0].metadata.name}') && echo "stuck pod $NETLAB_STUCK"
netlab get events --field-selector involvedObject.name="$NETLAB_STUCK" -o jsonpath='{range .items[*]}{.reason}{": "}{.message}{"\n"}{end}'
netlab describe pod "$NETLAB_STUCK" | sed -n '/^Events:/,$p'
netlab -n kube-system logs "$NETLAB_AGENT" -c cilium-agent --since=2m | grep -i -m5 -E 'ipam|allocat|range is full' || echo "TRIAL: no ipam line in agent log"
netlab -n kube-system exec "$NETLAB_AGENT" -c cilium-agent -- cilium-dbg status | grep -E 'IPAM'
netlab -n kube-system exec "$NETLAB_AGENT" -c cilium-agent -- cilium-dbg status --verbose | sed -n '/^Allocated addresses/,/^[A-Z]/p' | head -8
netlab get ciliumnode "$NETLAB_WORKER" -o jsonpath='{.spec.ipam.podCIDRs}{"\n"}{.status.ipam}{"\n"}'
netlab scale deployment fill --replicas=20
netlab rollout status deployment/fill --timeout=180s
for netlab_try in {1..30}; do [[ $(netlab get pods -l app=fill --no-headers | wc -l) -eq 20 ]] && break; sleep 2; done; netlab get pods -l app=fill --no-headers | awk '{print $3}' | sort | uniq -c
netlab -n kube-system exec "$NETLAB_AGENT" -c cilium-agent -- cilium-dbg status | grep -E 'IPAM'
for netlab_try in {1..15}; do netlab_ipam=$(netlab -n kube-system exec "$NETLAB_AGENT" -c cilium-agent -- cilium-dbg status | grep IPAM); echo "$(date -u +%T) $netlab_ipam"; [[ $netlab_ipam != *" 30/30 "* ]] && break; sleep 2; done
netlab get pods -A -o wide --field-selector spec.nodeName="$NETLAB_WORKER" | grep -v fill
netlab -n kube-system exec "$NETLAB_AGENT" -c cilium-agent -- cilium-dbg status --verbose | sed -n '/^Allocated addresses/,/^[A-Z]/p' | grep -v fill
netlab delete deployment fill --wait=true
```

### Task 4: Attach a Secondary Interface with Multus and Whereabouts

```bash
netlab_arch=$(docker exec "$NETLAB_WORKER" uname -m) && echo "node arch $netlab_arch"
case $netlab_arch in
  x86_64) netlab_arch=amd64 netlab_sum=ce8603d6a1bd448efba5bd6dc44f38dce349f821aa57e1bb354b52628ebf1853 ;;
  aarch64) netlab_arch=arm64 netlab_sum=4f25d7f136be368746185fba6557d799cf3e1890f7556d450744ea20d300d68c ;;
  *) echo "unsupported node architecture $netlab_arch" >&2; netlab_sum= ;;
esac
curl -fsSLo "$NETLAB_DIR/files/cni-plugins.tgz" "https://github.com/containernetworking/plugins/releases/download/v1.10.0/cni-plugins-linux-$netlab_arch-v1.10.0.tgz" &&
  echo "${netlab_sum:?no checksum for this architecture}  $NETLAB_DIR/files/cni-plugins.tgz" | sha256sum -c -
docker exec -i "$NETLAB_CP" tar -xzf - -C /opt/cni/bin ./macvlan < "$NETLAB_DIR/files/cni-plugins.tgz" &&
  docker exec -i "$NETLAB_WORKER" tar -xzf - -C /opt/cni/bin ./macvlan < "$NETLAB_DIR/files/cni-plugins.tgz" &&
  docker exec "$NETLAB_WORKER" ls -la /opt/cni/bin/
curl -fsSLo "$NETLAB_DIR/files/multus.yml" https://raw.githubusercontent.com/k8snetworkplumbingwg/multus-cni/v4.3.2/deployments/multus-daemonset.yml &&
  echo "801f63ecb8891a24a48116570b843dfdae6472478cf943f57bb620c2f8399a43  $NETLAB_DIR/files/multus.yml" | sha256sum -c - &&
  sed -i.orig 's#ghcr.io/k8snetworkplumbingwg/multus-cni:snapshot#ghcr.io/k8snetworkplumbingwg/multus-cni:v4.3.2@sha256:82310e48db2eddf8c2329c1199d5693dc54532c773081a319bf19290a4ce6f73#' "$NETLAB_DIR/files/multus.yml" &&
  grep -c 'multus-cni:v4.3.2@sha256' "$NETLAB_DIR/files/multus.yml"
curl -fsSLo "$NETLAB_DIR/files/whereabouts.yaml" https://raw.githubusercontent.com/k8snetworkplumbingwg/whereabouts/v0.9.4/doc/crds/daemonset-install.yaml &&
  echo "5c4e4d528cb29f5b1ce0cda304485c6fc51e8187f2cced7c24df97e332803ab2  $NETLAB_DIR/files/whereabouts.yaml" | sha256sum -c - &&
  sed -i.orig 's#ghcr.io/k8snetworkplumbingwg/whereabouts:latest#ghcr.io/k8snetworkplumbingwg/whereabouts:v0.9.4@sha256:f279fd7dc1124d7819330fb2e07357990b2b4c5d8733aef1b028573c29f05e14#' "$NETLAB_DIR/files/whereabouts.yaml" &&
  grep -c 'whereabouts:v0.9.4@sha256' "$NETLAB_DIR/files/whereabouts.yaml"
date -u +%T
netlab -n kube-system apply -f "$NETLAB_DIR/files/multus.yml"
netlab apply -f https://raw.githubusercontent.com/k8snetworkplumbingwg/whereabouts/v0.9.4/doc/crds/whereabouts.cni.cncf.io_ippools.yaml \
  -f https://raw.githubusercontent.com/k8snetworkplumbingwg/whereabouts/v0.9.4/doc/crds/whereabouts.cni.cncf.io_overlappingrangeipreservations.yaml
netlab -n kube-system apply -f "$NETLAB_DIR/files/whereabouts.yaml"
netlab -n kube-system rollout status daemonset/kube-multus-ds --timeout=300s
netlab -n kube-system rollout status daemonset/whereabouts --timeout=300s
date -u +%T
for netlab_node in "$NETLAB_CP" "$NETLAB_WORKER"; do for netlab_try in {1..60}; do docker exec "$netlab_node" test -s /etc/cni/net.d/00-multus.conflist && break; sleep 2; done; echo "$(date -u +%T) $netlab_node try $netlab_try"; done
docker exec "$NETLAB_CP" sh -c 'ls -la --time-style=full-iso /etc/cni/net.d/; cat /etc/cni/net.d/00-multus.conflist; echo'
docker exec "$NETLAB_WORKER" sh -c 'ls -la --time-style=full-iso /etc/cni/net.d/; ls /etc/cni/net.d/whereabouts.d/ /etc/cni/net.d/multus.d/'
docker exec "$NETLAB_CP" sh -c 'crictl info | grep -o "\"Name\": *\"[^\"]*\"" | sort | uniq -c'
docker exec "$NETLAB_WORKER" sh -c 'crictl info | grep -o "\"Name\": *\"[^\"]*\"" | sort | uniq -c'
docker exec "$NETLAB_WORKER" sh -c 'crictl info | grep -c "\"type\": \"multus\""' || true
netlab -n kube-system get pods -o wide -l app=multus
netlab apply -f - <<'EOF'
apiVersion: k8s.cni.cncf.io/v1
kind: NetworkAttachmentDefinition
metadata:
  name: macvlan-net
spec:
  config: |
    {
      "cniVersion": "0.3.1",
      "type": "macvlan",
      "master": "eth0",
      "mode": "bridge",
      "ipam": {
        "type": "whereabouts",
        "range": "192.168.250.0/24",
        "range_start": "192.168.250.10",
        "range_end": "192.168.250.20"
      }
    }
EOF
netlab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: mnet-a
  annotations:
    k8s.v1.cni.cncf.io/networks: macvlan-net
spec:
  nodeName: $NETLAB_CP
  tolerations:
  - key: node-role.kubernetes.io/control-plane
    operator: Exists
    effect: NoSchedule
  containers:
  - name: shell
    image: nicolaka/netshoot:v0.17
    command: ["sleep", "3600"]
---
apiVersion: v1
kind: Pod
metadata:
  name: mnet-b
  annotations:
    k8s.v1.cni.cncf.io/networks: macvlan-net
spec:
  nodeName: $NETLAB_WORKER
  containers:
  - name: shell
    image: nicolaka/netshoot:v0.17
    command: ["sleep", "3600"]
EOF
netlab wait --for=condition=Ready pod/mnet-a pod/mnet-b --timeout=300s || { netlab describe pod mnet-a mnet-b | grep -A12 '^Events'; netlab -n kube-system get pods -o wide; false; }
date -u +%T
netlab exec mnet-a -- ip -br addr
netlab exec mnet-b -- ip -br addr
netlab get pod mnet-b -o jsonpath='{.metadata.annotations.k8s\.v1\.cni\.cncf\.io/network-status}{"\n"}'
netlab get pod mnet-a -o jsonpath='{.metadata.annotations}{"\n"}'
docker exec "$NETLAB_CP" sh -c 'crictl info | grep -o "\"Name\": *\"[^\"]*\"" | sort | uniq -c'
docker exec "$NETLAB_CP" sh -c 'journalctl -u containerd --no-pager | grep -i -E "cni|multus" | tail -15'
docker exec "$NETLAB_WORKER" sh -c 'journalctl -u containerd --no-pager | grep -i -E "cni|multus" | tail -15'
NETLAB_NET1_A=$(netlab exec mnet-a -- ip -4 -o addr show dev net1 | awk '{print $4}' | cut -d/ -f1) && echo "mnet-a net1 $NETLAB_NET1_A"
netlab exec mnet-b -- ping -c 3 -W 2 -I net1 "$NETLAB_NET1_A" || echo "TRIAL: macvlan ping across nodes failed rc=$?"
netlab -n kube-system get ippools.whereabouts.cni.cncf.io -o yaml | sed -n '/allocations/,/range:/p'
netlab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: mnet-bad
  annotations:
    k8s.v1.cni.cncf.io/networks: macvlan-nett
spec:
  nodeName: $NETLAB_WORKER
  containers:
  - name: pause
    image: registry.k8s.io/pause:3.10.1
EOF
sleep 20
netlab get pod mnet-bad
netlab get events --field-selector involvedObject.name=mnet-bad -o jsonpath='{range .items[*]}{.reason}{": "}{.message}{"\n"}{end}'
netlab delete pod mnet-bad --wait=true
```

### Task 5: Triage Packets on the Node

```bash
NETLAB_IP_A=$(netlab get pod mnet-a -o jsonpath='{.status.podIP}') && NETLAB_IP_B=$(netlab get pod mnet-b -o jsonpath='{.status.podIP}') && echo "mnet-a $NETLAB_IP_A mnet-b $NETLAB_IP_B"
docker exec "$NETLAB_WORKER" ip netns list
NETLAB_SANDBOX=$(docker exec "$NETLAB_WORKER" crictl pods --name mnet-b --namespace net-lab -q) && echo "sandbox $NETLAB_SANDBOX"
NETLAB_PID=$(docker exec "$NETLAB_WORKER" crictl inspectp -o go-template --template '{{.info.pid}}' "$NETLAB_SANDBOX") && echo "pid $NETLAB_PID"
docker exec "$NETLAB_WORKER" nsenter -t "$NETLAB_PID" -n ip -br addr
docker exec "$NETLAB_WORKER" nsenter -t "$NETLAB_PID" -n ip route
docker exec "$NETLAB_WORKER" ip netns identify "$NETLAB_PID" || echo "TRIAL: ip netns identify failed"
docker exec "$NETLAB_WORKER" ip route get "$NETLAB_IP_A"
docker exec "$NETLAB_WORKER" ip route get "$NETLAB_IP_B"
docker exec "$NETLAB_WORKER" ip -br link
NETLAB_IFLINK=$(netlab exec mnet-b -- cat /sys/class/net/eth0/iflink) && echo "iflink $NETLAB_IFLINK"
NETLAB_VETH=$(docker exec "$NETLAB_WORKER" ip -o link show | awk -F': ' -v i="$NETLAB_IFLINK" '$1 == i {print $2}' | cut -d@ -f1) && echo "host veth $NETLAB_VETH"
docker exec "$NETLAB_WORKER" sh -c 'iptables-save -t nat | grep -E "^:(CILIUM|KUBE)" | head -20; iptables -V; nft list tables'
netlab create deployment web --image=nginx:1.30
netlab expose deployment web --port=80
netlab rollout status deployment/web --timeout=180s
NETLAB_SVC=$(netlab get svc web -o jsonpath='{.spec.clusterIP}') && echo "svc $NETLAB_SVC"
for netlab_try in {1..15}; do netlab_code=$(netlab exec mnet-b -- curl -s -o /dev/null -w '%{http_code}' --max-time 5 "http://$NETLAB_SVC") && [[ $netlab_code == 200 ]] && break; echo "$(date -u +%T) attempt $netlab_try: ${netlab_code:-none}"; sleep 2; done; echo "final code ${netlab_code:-none}"
docker exec "$NETLAB_WORKER" conntrack -L -p tcp -d "$NETLAB_SVC" || echo "TRIAL: conntrack rc=$?"
docker exec "$NETLAB_WORKER" sh -c 'iptables-save -t nat | grep -F "net-lab/web" | head'
netlab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: capture
spec:
  nodeName: $NETLAB_WORKER
  hostNetwork: true
  containers:
  - name: tcpdump
    image: nicolaka/netshoot:v0.17
    command: ["sleep", "3600"]
    securityContext:
      capabilities:
        add: ["NET_ADMIN", "NET_RAW"]
EOF
netlab wait --for=condition=Ready pod/capture --timeout=180s
netlab exec capture -- timeout 30 tcpdump -nn -i eth0 -c 4 udp port 8472 > "$NETLAB_DIR/files/vxlan.txt" 2>&1 &
netlab_cap=$!
sleep 4
netlab exec mnet-b -- ping -c 4 -W 2 "$NETLAB_IP_A" || echo "TRIAL: eth0 ping failed"
netlab_rc=0; wait "$netlab_cap" || netlab_rc=$?; echo "vxlan capture rc=$netlab_rc"; cat "$NETLAB_DIR/files/vxlan.txt"
netlab exec capture -- timeout 30 tcpdump -nn -i "$NETLAB_VETH" -c 2 icmp > "$NETLAB_DIR/files/veth.txt" 2>&1 &
netlab_cap=$!
sleep 4
netlab exec mnet-b -- ping -c 3 -W 2 "$NETLAB_IP_A" || echo "TRIAL: eth0 ping failed"
netlab_rc=0; wait "$netlab_cap" || netlab_rc=$?; echo "veth capture rc=$netlab_rc"; cat "$NETLAB_DIR/files/veth.txt"
netlab exec capture -- timeout 30 tcpdump -nn -e -i eth0 -c 2 icmp and host "$NETLAB_NET1_A" > "$NETLAB_DIR/files/net1.txt" 2>&1 &
netlab_cap=$!
sleep 4
netlab exec mnet-b -- ping -c 3 -W 2 -I net1 "$NETLAB_NET1_A" || echo "TRIAL: net1 ping failed"
netlab_rc=0; wait "$netlab_cap" || netlab_rc=$?; echo "net1 capture rc=$netlab_rc"; cat "$NETLAB_DIR/files/net1.txt"
```

### Cleanup

```bash
netlab_cleanup() {
  local clusters daemon recorded extra
  [[ ${NETLAB_CREATED:-} == true && -n ${NETLAB_CLUSTER:-} && -d ${NETLAB_DIR:-} && -n ${NETLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $NETLAB_DIR =~ ^/tmp/ckne-netlab\.[[:alnum:]]{8}$ ||
    $NETLAB_CLUSTER != "ckne-netlab-$(printf %s "${NETLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$NETLAB_DIR and $NETLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$NETLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$NETLAB_DOCKER_ID" ]]; then
    echo "The daemon record $NETLAB_DIR/docker-id is missing or differs from NETLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run netlab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$NETLAB_CLUSTER" --kubeconfig "$NETLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $NETLAB_DIR until deletion of $NETLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$NETLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $NETLAB_CLUSTER; run netlab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$NETLAB_DIR/cache" "$NETLAB_DIR/helm" "$NETLAB_DIR/files" && rm -f -- "$NETLAB_DIR/kubeconfig" && if ! extra=$(find "$NETLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $NETLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$NETLAB_DIR/docker-id" && rmdir -- "$NETLAB_DIR" || { printf '%s\n' "$recorded" > "$NETLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $NETLAB_CLUSTER and $NETLAB_DIR."
  unset NETLAB_CREATED NETLAB_CLUSTER NETLAB_DIR NETLAB_DOCKER_ID NETLAB_CP NETLAB_WORKER
  unset -f netlab netlab_helm
}
if ! netlab_cleanup; then
  echo "netlab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```
