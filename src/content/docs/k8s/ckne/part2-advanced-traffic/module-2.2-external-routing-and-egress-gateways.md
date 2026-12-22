---
title: "Module 2.2: Routing to Expose Networks & Cluster Egress Gateways"
slug: k8s/ckne/part2-advanced-traffic/module-2.2-external-routing-and-egress-gateways
sidebar:
  order: 32
---
Draft: the lesson text follows the lab trial.

## Hands-On Exercise

This exercise follows the module on one disposable two-node kind cluster without kube-proxy: install Cilium with its BGP control plane and egress gateway, peer it with an FRR router, advertise a Service, compare the two external traffic policies, pin a Pod's exit address, then control mesh egress with Istio and close the bypass. Each task states the result that the repository's lab harness checks when it runs every block of this exercise on a hosted Linux runner, with kind v0.33.0, the pinned Kubernetes 1.37.0 node image and the runner's Helm (3.22.1 when this page was written). Record what your cluster shows; when it differs, the difference is the thing to explain. <!-- exam-version-literal: example 1.37 -->

### Setup

You need Docker with a running daemon (every `kind` command selects kind's Docker provider), kind v0.33.0, a `kubectl` client from 1.36 to 1.38 (inside the one-minor skew of the 1.37 node image), Helm 3.22 or a later 3.x release, and network access to the Helm repositories and container registries. The exercise has run only on Linux amd64 with Helm 3.22.1; Helm 4, arm64 and Docker Desktop are untested, and the block refuses Helm 4. Use one Bash session for the whole exercise. Give Docker at least 4 CPUs and 8 GB of memory. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block refuses to run if this shell already records a lab cluster, if the `kubectl` client or Helm is outside the supported range, or if Docker reports no daemon ID. Each refusal prints its reason and leaves the block with a non-zero status. It then makes a private directory with `mktemp -d`, derives the cluster name from that directory's random suffix, writes the Docker daemon ID to a `docker-id` file before creating anything (so Cleanup can refuse to run against a different daemon), and creates a two-node cluster from the `kindest/node:v1.37.0` image pinned by the digest recorded in `docs/pins/kubernetes.yaml`. The kind configuration sets `disableDefaultCNI: true` and `kubeProxyMode: "none"`, so kind installs neither a network plugin nor kube-proxy. The cluster's kubeconfig is written only into the run directory. Finally the block records both nodes' addresses and the name and IPv4 subnet of the Docker network they share, because a router and an external server will join that network.

Two helpers keep every call on this run's cluster. `edgelab` runs `kubectl` with the run's kubeconfig, its `kind-<cluster name>` context, the `net-lab` namespace and a cache directory inside the run directory. `edgelab_helm` runs `helm` with the same kubeconfig and context, and keeps Helm's cache, configuration and data directories inside the run directory too.

```bash
edgelab() {
  command kubectl --kubeconfig "${EDGELAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$EDGELAB_DIR/cache" \
    --context "kind-${EDGELAB_CLUSTER:?run the Setup block first}" --namespace net-lab "$@"
}
edgelab_helm() {
  HELM_CACHE_HOME="${EDGELAB_DIR:?run the Setup block first}/helm/cache" \
    HELM_CONFIG_HOME="$EDGELAB_DIR/helm/config" HELM_DATA_HOME="$EDGELAB_DIR/helm/data" \
    command helm --kubeconfig "$EDGELAB_DIR/kubeconfig" \
    --kube-context "kind-${EDGELAB_CLUSTER:?run the Setup block first}" "$@"
}
edgelab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
edgelab_helm_version=$(helm version --template '{{.Version}}' 2>/dev/null)
if [[ -n ${EDGELAB_CREATED:-} || -n ${EDGELAB_DIR:-} ]]; then
  echo "This shell already has Setup state for '${EDGELAB_CLUSTER:-unknown}'. Follow the Cleanup block if EDGELAB_CREATED is true or the failed-Setup recovery instructions below otherwise." >&2; false
elif [[ -z $edgelab_minor || $edgelab_minor -lt 36 || $edgelab_minor -gt 38 ]]; then
  echo "kubectl client minor '${edgelab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif [[ ! $edgelab_helm_version =~ ^v3\.(2[2-9]|[3-9][0-9])\. ]]; then
  echo "Helm '${edgelab_helm_version:-not found}' is not 3.22 or a later 3.x release; install a supported Helm first." >&2; false
elif ! EDGELAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $EDGELAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset EDGELAB_DOCKER_ID; false
else
  EDGELAB_DIR=$(mktemp -d /tmp/ckne-edgelab.XXXXXXXX) &&
    EDGELAB_CLUSTER=ckne-edgelab-$(printf %s "${EDGELAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$EDGELAB_DOCKER_ID" > "$EDGELAB_DIR/docker-id" &&
    printf 'EDGELAB_DIR=%s\nEDGELAB_CLUSTER=%s\n%s\n' "$EDGELAB_DIR" "$EDGELAB_CLUSTER" 'EDGELAB_DOCKER_ID=$(<"$EDGELAB_DIR/docker-id")' &&
    mkdir "$EDGELAB_DIR/files" &&
    cat > "$EDGELAB_DIR/files/kind.yaml" <<'EOF' &&
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
networking:
  disableDefaultCNI: true
  kubeProxyMode: "none"
nodes:
- role: control-plane
- role: worker
EOF
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$EDGELAB_CLUSTER" --kubeconfig "$EDGELAB_DIR/kubeconfig" \
      --config "$EDGELAB_DIR/files/kind.yaml" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    EDGELAB_CREATED=true &&
    EDGELAB_CP=$EDGELAB_CLUSTER-control-plane && EDGELAB_WORKER=$EDGELAB_CLUSTER-worker &&
    [[ $(KIND_EXPERIMENTAL_PROVIDER=docker kind get nodes --name "$EDGELAB_CLUSTER" | LC_ALL=C sort | tr '\n' ' ') == "$EDGELAB_CP $EDGELAB_WORKER " ]] &&
    command kubectl --kubeconfig "$EDGELAB_DIR/kubeconfig" --cache-dir "$EDGELAB_DIR/cache" \
      --context "kind-$EDGELAB_CLUSTER" create namespace net-lab &&
    edgelab version && echo "helm $edgelab_helm_version" &&
    edgelab get nodes &&
    EDGELAB_CP_IP=$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' "$EDGELAB_CP") &&
    EDGELAB_WORKER_IP=$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' "$EDGELAB_WORKER") &&
    EDGELAB_NET=$(docker inspect -f '{{range $name, $net := .NetworkSettings.Networks}}{{$name}}{{end}}' "$EDGELAB_CP") &&
    EDGELAB_SUBNET=$(docker network inspect -f '{{range .IPAM.Config}}{{.Subnet}}{{"\n"}}{{end}}' "$EDGELAB_NET" | grep -F . | head -n 1) &&
    printf 'control-plane %s\nworker %s\nDocker network %s, IPv4 subnet %s\n' "$EDGELAB_CP_IP" "$EDGELAB_WORKER_IP" "$EDGELAB_NET" "$EDGELAB_SUBNET" &&
    [[ -n $EDGELAB_CP_IP && -n $EDGELAB_WORKER_IP && -n $EDGELAB_SUBNET ]]
fi
```

Continue only when the block printed the `EDGELAB_DIR=...`, `EDGELAB_CLUSTER=...` and `EDGELAB_DOCKER_ID=...` lines, `namespace/net-lab created`, a server version of `v1.37.0`, two nodes, `<cluster name>-control-plane` and `<cluster name>-worker`, both `NotReady`, and the two node addresses with the Docker network's name and subnet. NotReady is expected: there is no network plugin yet. The node check expects exactly those two node names; if it or a later line of the block fails, the cluster is still this run's and the Cleanup block below removes it. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the run directory with `rm -f "$EDGELAB_DIR/files/kind.yaml"; rmdir "$EDGELAB_DIR/files"; kept_id=$(<"$EDGELAB_DIR/docker-id"); rm -f "$EDGELAB_DIR/docker-id" && rmdir "$EDGELAB_DIR" && unset EDGELAB_DIR EDGELAB_CLUSTER EDGELAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$EDGELAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$EDGELAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. **Lesson advice.** Do not assume that a failed `kind create cluster` removed what it started; check for the cluster before you clean up. If `kind get clusters` itself fails, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed and you know that this Setup run created the cluster, run `EDGELAB_CREATED=true` and then the Cleanup block below. If you cannot establish that this run created the cluster, leave it alone. If the listing succeeds and does not show the name, remove the run's directory with `rm -f "$EDGELAB_DIR/kubeconfig" "$EDGELAB_DIR/files/kind.yaml"; rmdir "$EDGELAB_DIR/files"; kept_id=$(<"$EDGELAB_DIR/docker-id"); rm -f "$EDGELAB_DIR/docker-id" && rmdir "$EDGELAB_DIR" && unset EDGELAB_DIR EDGELAB_CLUSTER EDGELAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$EDGELAB_DIR/docker-id"; false; }`.

`edgelab` and `edgelab_helm` refuse to run when `EDGELAB_DIR` or `EDGELAB_CLUSTER` is unset, so a new terminal cannot fall back to another cluster: Bash names the missing variable, prints `run the Setup block first`, and runs nothing. A `-n kube-system` on an `edgelab` command overrides its default namespace but never its kubeconfig or context.

### Task 1: Install Cilium for BGP and Egress

Install Cilium with the values this module needs, then read back what the agent runs with.

```bash
edgelab_helm install cilium cilium --repo https://helm.cilium.io/ --version 1.20.6 \
  --namespace kube-system \
  --set kubeProxyReplacement=true \
  --set k8sServiceHost="${EDGELAB_CP:?run the Setup block first}" --set k8sServicePort=6443 \
  --set ipam.mode=kubernetes \
  --set operator.replicas=1 \
  --set bgpControlPlane.enabled=true \
  --set egressGateway.enabled=true \
  --set bpf.masquerade=true \
  --set socketLB.hostNamespaceOnly=true \
  --set cni.exclusive=false
edgelab -n kube-system rollout status daemonset/cilium --timeout=300s
edgelab -n kube-system rollout status deployment/cilium-operator --timeout=300s
edgelab wait --for=condition=Ready node --all --timeout=300s
edgelab -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg status | grep -E 'KubeProxyReplacement|Masquerading|Routing'
edgelab -n kube-system get configmap cilium-config -o jsonpath='enable-bgp-control-plane={.data.enable-bgp-control-plane}{"\n"}enable-egress-gateway={.data.enable-egress-gateway}{"\n"}bpf-lb-sock-hostns-only={.data.bpf-lb-sock-hostns-only}{"\n"}cni-exclusive={.data.cni-exclusive}{"\n"}'
```

Expected results: `STATUS: deployed`, both rollouts complete, and both nodes `condition met`. The agent reports `KubeProxyReplacement: True`, `Routing: Network: Tunnel [vxlan]` and BPF masquerading. The configuration map shows `enable-bgp-control-plane=true`, `enable-egress-gateway=true`, `bpf-lb-sock-hostns-only=true` and `cni-exclusive=false`.

<details>
<summary>Solution notes for Task 1</summary>

`kubeProxyReplacement` and `bpf.masquerade` are the egress gateway's two prerequisites. `k8sServiceHost` points at the control-plane container because, without kube-proxy, nothing translates the `kubernetes` Service until Cilium runs. The last two values are for Istio in Task 6: socket-level load balancing stays in the host namespace, so that a Pod's connections still reach its sidecar as the application made them, and Cilium leaves other CNI configuration files alone.

</details>

### Task 2: Peer Cilium with an FRR Router

Start the router first. It joins the cluster's Docker network as AS 65000, accepts BGP sessions from any address in that subnet, and gets three Linux capabilities instead of `--privileged`. The FRR image ships with `bgpd` switched off, so the block copies the image's `daemons` file and turns it on.

```bash
EDGELAB_FRR=${EDGELAB_CLUSTER:?run the Setup block first}-frr
EDGELAB_FRR_IMAGE=quay.io/frrouting/frr:10.7.1@sha256:e995beaa50fdc9edb35eadcfefa29b7f062cc06f2b812613789b68fa541554d2
mkdir -p "$EDGELAB_DIR/files/frr"
docker run --rm --entrypoint cat "$EDGELAB_FRR_IMAGE" /etc/frr/daemons | sed 's/^bgpd=no$/bgpd=yes/' > "$EDGELAB_DIR/files/frr/daemons"
grep -x 'bgpd=yes' "$EDGELAB_DIR/files/frr/daemons"
cat > "$EDGELAB_DIR/files/frr/frr.conf" <<EOF
frr defaults traditional
hostname edge-router
log stdout
!
router bgp 65000
 no bgp ebgp-requires-policy
 neighbor CILIUM peer-group
 neighbor CILIUM remote-as 65001
 bgp listen range $EDGELAB_SUBNET peer-group CILIUM
 !
 address-family ipv4 unicast
  maximum-paths 8
 exit-address-family
!
EOF
printf '%s\n' 'service integrated-vtysh-config' > "$EDGELAB_DIR/files/frr/vtysh.conf"
chmod 0644 "$EDGELAB_DIR/files/frr/daemons" "$EDGELAB_DIR/files/frr/frr.conf" "$EDGELAB_DIR/files/frr/vtysh.conf"
docker run -d --name "$EDGELAB_FRR" --label "ckne-edgelab=$EDGELAB_CLUSTER" --network "$EDGELAB_NET" \
  --cap-add NET_ADMIN --cap-add NET_RAW --cap-add SYS_ADMIN \
  -v "$EDGELAB_DIR/files/frr/daemons:/etc/frr/daemons:ro" \
  -v "$EDGELAB_DIR/files/frr/frr.conf:/etc/frr/frr.conf:ro" \
  -v "$EDGELAB_DIR/files/frr/vtysh.conf:/etc/frr/vtysh.conf:ro" \
  "$EDGELAB_FRR_IMAGE"
EDGELAB_FRR_IP=$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' "$EDGELAB_FRR") && echo "router $EDGELAB_FRR_IP"
for edgelab_try in {1..30}; do docker exec "$EDGELAB_FRR" vtysh -c 'show bgp ipv4 unicast summary' >/dev/null 2>&1 && break; sleep 2; done
docker exec "$EDGELAB_FRR" vtysh -c 'show running-config'
```

Expected results: `bgpd=yes`, the router's address, and a running configuration that contains `router bgp 65000`, `no bgp ebgp-requires-policy` and `bgp listen range <subnet> peer-group CILIUM`.

Now the Cilium side. Three objects describe the session and what may be advertised over it: which nodes peer with whom, how they peer, and which prefixes they offer.

```bash
edgelab apply -f - <<EOF
apiVersion: cilium.io/v2
kind: CiliumBGPClusterConfig
metadata:
  name: edge
spec:
  bgpInstances:
  - name: as65001
    localASN: 65001
    peers:
    - name: edge-router
      peerASN: 65000
      peerAddress: ${EDGELAB_FRR_IP:?start the router first}
      peerConfigRef:
        name: edge-router
---
apiVersion: cilium.io/v2
kind: CiliumBGPPeerConfig
metadata:
  name: edge-router
spec:
  families:
  - afi: ipv4
    safi: unicast
    advertisements:
      matchLabels:
        advertise: edge
---
apiVersion: cilium.io/v2
kind: CiliumBGPAdvertisement
metadata:
  name: edge-services
  labels:
    advertise: edge
spec:
  advertisements:
  - advertisementType: Service
    service:
      addresses:
      - LoadBalancerIP
    selector:
      matchLabels:
        expose: bgp
EOF
edgelab_sessions() {
  edgelab get ciliumbgpnodeconfigs -o jsonpath='{range .items[*]}{.metadata.name}{" "}{.status.bgpInstances[0].peers[0].peeringState}{"\n"}{end}'
}
for edgelab_try in {1..60}; do [[ $(edgelab_sessions | grep -c ' established$') == 2 ]] && break; sleep 2; done
edgelab_sessions
docker exec "$EDGELAB_FRR" vtysh -c 'show bgp ipv4 unicast summary'
```

Expected results: three objects created, then `<cluster name>-control-plane established` and `<cluster name>-worker established`. The router's summary lists two dynamic neighbors, marked with `*`, in AS 65001, each with an uptime and `0` in the `State/PfxRcd` column. The sessions are up and no prefix has crossed them.

<details>
<summary>Solution notes for Task 2</summary>

The cluster configuration has no `nodeSelector`, so every node peers. Cilium opens the TCP connection and does not listen for one by default, which is why the router needs a listen range and not two configured neighbors. A number in FRR's last column means that the session is Established and counts the prefixes received; a word such as `Active` or `Connect` there means that it is not.

</details>

### Task 3: Assign an Address, Then Advertise It

Create an address pool, one backend Pod on the worker, and a `LoadBalancer` Service. The Service deliberately lacks the `expose: bgp` label that the advertisement selects.

```bash
edgelab apply -f - <<EOF
apiVersion: cilium.io/v2
kind: CiliumLoadBalancerIPPool
metadata:
  name: edge-pool
spec:
  blocks:
  - start: 10.250.0.10
    stop: 10.250.0.20
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: echo
spec:
  replicas: 1
  selector:
    matchLabels:
      app: echo
  template:
    metadata:
      labels:
        app: echo
    spec:
      nodeSelector:
        kubernetes.io/hostname: ${EDGELAB_WORKER:?run the Setup block first}
      containers:
      - name: echo
        image: registry.k8s.io/e2e-test-images/agnhost:2.61@sha256:101f3357d1ad890c3090e78ea6c6a47dc5137cbe19836796e13d5dcb2b84d2e6
        args: ["netexec", "--http-port=8080"]
        ports:
        - containerPort: 8080
---
apiVersion: v1
kind: Service
metadata:
  name: echo
spec:
  type: LoadBalancer
  externalTrafficPolicy: Cluster
  selector:
    app: echo
  ports:
  - port: 80
    targetPort: 8080
EOF
edgelab rollout status deployment/echo --timeout=180s
for edgelab_try in {1..30}; do EDGELAB_LB=$(edgelab get service echo -o jsonpath='{.status.loadBalancer.ingress[0].ip}'); [[ -n $EDGELAB_LB ]] && break; sleep 2; done
edgelab get service echo
sleep 10
edgelab_sessions
docker exec "${EDGELAB_FRR:?run Task 2 first}" vtysh -c 'show bgp ipv4 unicast'
docker exec "$EDGELAB_FRR" ip route get "$EDGELAB_LB"
```

The Service has an `EXTERNAL-IP`, and both sessions are established. Before you read on, decide why the router has no route, and which object you would change.

Expected results: an `EXTERNAL-IP` from `10.250.0.10` to `10.250.0.20`, two `established` sessions, `No BGP prefixes displayed, 0 exist` from the router, and an `ip route get` answer that uses the Docker network's default gateway: the router has no specific route, so it would send the packet away from the cluster.

The label is the missing link. Add it, and wait until the router's kernel holds a route with both nodes as next hops.

```bash
edgelab label service echo expose=bgp
edgelab_nexthops() {
  docker exec "${EDGELAB_FRR:?run Task 2 first}" ip route show "${EDGELAB_LB:?run Task 3 first}" | grep -o 'via [0-9.]*' | cut -d' ' -f2 | LC_ALL=C sort | tr '\n' ' '
}
edgelab_both=$(printf '%s\n' "$EDGELAB_CP_IP" "$EDGELAB_WORKER_IP" | LC_ALL=C sort | tr '\n' ' ')
for edgelab_try in {1..30}; do [[ $(edgelab_nexthops) == "$edgelab_both" ]] && break; sleep 2; done
echo "next hops for $EDGELAB_LB: $(edgelab_nexthops)"
docker exec "$EDGELAB_FRR" vtysh -c "show bgp ipv4 unicast $EDGELAB_LB/32"
docker exec "$EDGELAB_FRR" ip route show "$EDGELAB_LB"
edgelab_outside() {
  docker run --rm --network "container:${EDGELAB_FRR:?run Task 2 first}" \
    curlimages/curl:8.24.0@sha256:7e4453d5b75226300a567e6b7b865d8c0da503d1550bbf5cd57849d69c8d9d4c \
    -sS --max-time 5 "$@"
}
edgelab_outside "http://$EDGELAB_LB/hostname"; echo
```

Expected results: `service/echo labeled`, then both node addresses as next hops. FRR shows two paths for the `/32`, both with AS path `65001` and marked `multipath`, one of them also `best`, and the kernel route has two `nexthop via` lines. The last command answers with the `echo` Pod's name: a client outside the cluster, using only the route BGP taught the router, reached the Service.

<details>
<summary>Solution notes for Task 3</summary>

Assigning an address and advertising it are separate jobs. LB IPAM filled in `status.loadBalancer` because a pool existed. The advertisement selects Services by label, and it matched nothing. Read the chain in order when a Service has an address that nobody can reach: session state, then the peer configuration's advertisement selector, then the advertisement's Service selector, then the router's own policy.

`edgelab_outside` runs `curl` in the router container's network namespace, so it uses the routes that FRR installed there.

</details>

### Task 4: Compare externalTrafficPolicy Cluster and Local

The `echo` Pod answers `/clientip` with the source address it saw. It runs on the worker only, so a request that enters at the control-plane node has to cross to the worker.

```bash
EDGELAB_NODEPORT=$(edgelab get service echo -o jsonpath='{.spec.ports[0].nodePort}') && echo "NodePort $EDGELAB_NODEPORT; the client is ${EDGELAB_FRR_IP:?run Task 2 first}"
for edgelab_i in 1 2 3 4 5 6; do edgelab_outside "http://${EDGELAB_LB:?run Task 3 first}/clientip"; echo; done | tee "$EDGELAB_DIR/files/cluster-lb.txt"
EDGELAB_SEEN=$(edgelab_outside "http://$EDGELAB_CP_IP:$EDGELAB_NODEPORT/clientip" | cut -d: -f1) && echo "Cluster, through the control-plane NodePort: the Pod saw $EDGELAB_SEEN"
EDGELAB_CP_INTERNAL=$(edgelab get ciliumnode "$EDGELAB_CP" -o jsonpath='{.spec.addresses[?(@.type=="CiliumInternalIP")].ip}') && echo "the control-plane node's CiliumInternalIP is $EDGELAB_CP_INTERNAL"
```

Expected results: through the control-plane NodePort, the Pod saw the control-plane node's `CiliumInternalIP`, not the client. The six requests to the LoadBalancer address can show either answer: the router picks one of the two next hops, and only a request that enters at the control-plane node loses the client address.

Now switch the policy and predict three things: how many next hops the router keeps, which source address the Pod sees, and what the control-plane NodePort does.

```bash
edgelab patch service echo -p '{"spec":{"externalTrafficPolicy":"Local"}}'
for edgelab_try in {1..60}; do [[ $(edgelab_nexthops) == "${EDGELAB_WORKER_IP:?run the Setup block first} " ]] && break; sleep 2; done
echo "next hops for $EDGELAB_LB: $(edgelab_nexthops)"
docker exec "$EDGELAB_FRR" ip route show "$EDGELAB_LB"
for edgelab_i in 1 2 3 4 5 6; do edgelab_outside "http://$EDGELAB_LB/clientip"; echo; done | tee "$EDGELAB_DIR/files/local-lb.txt"
edgelab_rc=0
edgelab_outside "http://$EDGELAB_CP_IP:$EDGELAB_NODEPORT/clientip" || edgelab_rc=$?
echo "Local, through the control-plane NodePort: curl exit $edgelab_rc"
```

Expected results: the worker is the only next hop, all six answers show the router's address (the real client), and the control-plane NodePort fails with `curl exit 7`, because that node has no local endpoint and does not forward.

<details>
<summary>Solution notes for Task 4</summary>

`Local` changed two things at once. Cilium stopped forwarding external traffic between nodes, so nothing rewrote the source. Cilium also withdrew the route from the node without an endpoint, so the router no longer sends traffic there. A plain NodePort client has no such signal: it has to pick a node that runs a backend.

The address seen under `Cluster` is what Cilium in VXLAN tunnel mode shows. Another datapath can show another node-owned address. The portable result is that `Cluster` can lose the client address when a hop crosses nodes, and `Local` keeps it.

</details>

### Task 5: Pin a Pod's Exit Address with Cilium

Start a server outside the cluster, on the same Docker network, that reports the source address of each request. Then call it from a Pod on the worker.

```bash
EDGELAB_EXT=${EDGELAB_CLUSTER:?run the Setup block first}-ext
docker run -d --name "$EDGELAB_EXT" --label "ckne-edgelab=$EDGELAB_CLUSTER" --network "$EDGELAB_NET" \
  registry.k8s.io/e2e-test-images/agnhost:2.61@sha256:101f3357d1ad890c3090e78ea6c6a47dc5137cbe19836796e13d5dcb2b84d2e6 \
  netexec --http-port=8080
EDGELAB_EXT_IP=$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' "$EDGELAB_EXT") && echo "external server $EDGELAB_EXT_IP"
edgelab apply -f - <<EOF
apiVersion: v1
kind: Pod
metadata:
  name: egress-client
  labels:
    app: egress-client
spec:
  nodeSelector:
    kubernetes.io/hostname: $EDGELAB_WORKER
  containers:
  - name: curl
    image: curlimages/curl:8.24.0@sha256:7e4453d5b75226300a567e6b7b865d8c0da503d1550bbf5cd57849d69c8d9d4c
    command: ["sleep", "7200"]
EOF
edgelab wait --for=condition=Ready pod/egress-client --timeout=120s
edgelab_source() { edgelab exec egress-client -- curl -sS --max-time 5 "http://${EDGELAB_EXT_IP:?run Task 5 first}:8080/clientip" | cut -d: -f1; }
for edgelab_try in {1..15}; do EDGELAB_BEFORE=$(edgelab_source); [[ -n $EDGELAB_BEFORE ]] && break; sleep 2; done
echo "without a policy the server saw $EDGELAB_BEFORE (worker $EDGELAB_WORKER_IP, control-plane $EDGELAB_CP_IP)"
```

Expected results: the server saw the worker's address, because Cilium masquerades traffic that leaves the cluster to the address of the node the Pod runs on. Move the Pod and the address changes.

Pin it. The policy below selects the Pod by its label and namespace, matches only the external server's address, and makes the control-plane node the gateway.

```bash
edgelab_policy() {  # usage: edgelab_policy <gateway node's hostname label>
  edgelab apply -f - <<EOF
apiVersion: cilium.io/v2
kind: CiliumEgressGatewayPolicy
metadata:
  name: pin-egress-client
spec:
  selectors:
  - podSelector:
      matchLabels:
        app: egress-client
        io.kubernetes.pod.namespace: net-lab
  destinationCIDRs:
  - ${EDGELAB_EXT_IP:?run Task 5 first}/32
  egressGateway:
    nodeSelector:
      matchLabels:
        kubernetes.io/hostname: $1
EOF
}
edgelab_agent() { edgelab -n kube-system get pods -l k8s-app=cilium --field-selector spec.nodeName="$1" -o jsonpath='{.items[0].metadata.name}'; }
edgelab_policy "${EDGELAB_CP:?run the Setup block first}"
for edgelab_try in {1..30}; do [[ $(edgelab_source) == "$EDGELAB_CP_IP" ]] && break; sleep 2; done
for edgelab_i in 1 2 3 4 5; do edgelab_source; done | tee "$EDGELAB_DIR/files/egress-after.txt"
edgelab get pod egress-client -o wide
for edgelab_node in "$EDGELAB_WORKER" "$EDGELAB_CP"; do
  echo "== $edgelab_node"
  edgelab -n kube-system exec "$(edgelab_agent "$edgelab_node")" -c cilium-agent -- cilium-dbg bpf egress list
done
```

Expected results: five answers with the control-plane node's address, although the Pod still runs on the worker. On each agent, `bpf egress list` has a row with the Pod's address as the source, the server's `/32`, and the control-plane node as the gateway. The `Egress IP` column is `0.0.0.0` on the worker and the control-plane address on the control-plane node, because only the gateway rewrites the source.

Next, break it. Point the policy at a node name that no node has. Predict whether the Pod falls back to the worker's address or loses its connection.

```bash
edgelab_policy no-such-node
for edgelab_try in {1..30}; do [[ -z $(edgelab_source 2>/dev/null) ]] && break; sleep 2; done
EDGELAB_NOGW=$(edgelab_source); echo "gateway selector matches no node: the server saw '${EDGELAB_NOGW}'"
edgelab -n kube-system exec "$(edgelab_agent "$EDGELAB_WORKER")" -c cilium-agent -- cilium-dbg bpf egress list
edgelab_policy "$EDGELAB_CP"
for edgelab_try in {1..30}; do [[ $(edgelab_source 2>/dev/null) == "$EDGELAB_CP_IP" ]] && break; sleep 2; done
echo "gateway restored: the server saw $(edgelab_source)"
```

Expected results: `curl` times out, the server saw `''`, and the worker's egress list shows no usable gateway for the row. Restoring the selector brings the control-plane address back.

<details>
<summary>Solution notes for Task 5</summary>

The policy fails closed. Cilium's documentation says that it drops traffic to the destination CIDRs when no node matches, so a mistyped or removed gateway label is an outage for the selected Pods and not a silent return to node addresses. That is the right failure for an allowlisted destination, and it is why you check `bpf egress list` before you blame the remote firewall.

</details>

### Task 6: Control Mesh Egress with REGISTRY_ONLY

Install Istio's control plane with `REGISTRY_ONLY` and access logs, and an egress gateway from the `gateway` chart. Autoscaling is off so that Task 7 can scale the gateway to zero.

```bash
edgelab_istio=https://blob.istio.io/istio-release/charts
edgelab_helm install istio-base base --repo "$edgelab_istio" --version 1.32.2 --namespace istio-system --create-namespace --wait --timeout 5m
edgelab_helm install istiod istiod --repo "$edgelab_istio" --version 1.32.2 --namespace istio-system \
  --set meshConfig.outboundTrafficPolicy.mode=REGISTRY_ONLY \
  --set meshConfig.accessLogFile=/dev/stdout \
  --set pilot.resources.requests.cpu=100m --set pilot.resources.requests.memory=256Mi \
  --wait --timeout 5m
edgelab_helm install istio-egressgateway gateway --repo "$edgelab_istio" --version 1.32.2 --namespace istio-system \
  --set service.type=ClusterIP --set autoscaling.enabled=false --wait --timeout 5m
edgelab -n istio-system get pods -o wide
edgelab -n istio-system get configmap istio -o jsonpath='{.data.mesh}' | grep -A1 outboundTrafficPolicy
```

Expected results: three `STATUS: deployed` lines, a running `istiod` and `istio-egressgateway` Pod, and `mode: REGISTRY_ONLY` in the mesh configuration.

Start a client in a namespace with sidecar injection. It calls the external server by the name `external.lab`. Nothing resolves that name, so `curl --resolve` supplies the address.

```bash
edgelab create namespace mesh-lab
edgelab label namespace mesh-lab istio-injection=enabled
edgelab -n mesh-lab run client --image=curlimages/curl:8.24.0@sha256:7e4453d5b75226300a567e6b7b865d8c0da503d1550bbf5cd57849d69c8d9d4c \
  --restart=Never --command -- sleep 7200
edgelab -n mesh-lab wait --for=condition=Ready pod/client --timeout=180s
edgelab -n mesh-lab get pod client -o jsonpath='init: {.spec.initContainers[*].name}{"\n"}containers: {.spec.containers[*].name}{"\n"}'
edgelab_mesh() {  # usage: edgelab_mesh <host> <path> [more curl options]
  local host=$1 path=$2; shift 2
  edgelab -n mesh-lab exec client -c client -- curl -s --max-time 10 --resolve "$host:8080:${EDGELAB_EXT_IP:?run Task 5 first}" "$@" "http://$host:8080$path"
  true
}
edgelab_code() { edgelab_mesh "$1" /hostname -o /dev/null -w '%{http_code}'; }
EDGELAB_CODE_NONE=$(edgelab_code external.lab) && echo "external.lab, not registered: HTTP $EDGELAB_CODE_NONE"
sleep 3
edgelab -n mesh-lab logs client -c istio-proxy --tail=3
```

Expected results: `istio-proxy` runs as an init container next to `istio-init`, and the request ends with `command terminated with exit code 56` and `HTTP 000`. The sidecar's access log names `BlackHoleCluster` with the response flag `UH`.

Register the host, and then call a second name that is still unregistered.

```bash
edgelab -n mesh-lab apply -f - <<EOF
apiVersion: networking.istio.io/v1
kind: ServiceEntry
metadata:
  name: external-lab
spec:
  hosts:
  - external.lab
  location: MESH_EXTERNAL
  resolution: STATIC
  ports:
  - number: 8080
    name: http
    protocol: HTTP
  endpoints:
  - address: ${EDGELAB_EXT_IP:?run Task 5 first}
EOF
for edgelab_try in {1..30}; do [[ $(edgelab_code external.lab) == 200 ]] && break; sleep 2; done
EDGELAB_CODE_SE=$(edgelab_code external.lab) && echo "external.lab, with a ServiceEntry: HTTP $EDGELAB_CODE_SE"
EDGELAB_CODE_OTHER=$(edgelab_code other.lab) && echo "other.lab, not registered: HTTP $EDGELAB_CODE_OTHER"
sleep 3
edgelab -n mesh-lab logs client -c istio-proxy --tail=4
```

Expected results: `HTTP 200` for `external.lab`, with `outbound|8080||external.lab` in the log, and `HTTP 502` for `other.lab`, with the route name `block_all`.

<details>
<summary>Solution notes for Task 6</summary>

Both `000` and `502` mean "blocked by `REGISTRY_ONLY`". Before the `ServiceEntry`, the sidecar had no HTTP listener for port 8080, so its catch-all listener sent the raw connection to `BlackHoleCluster`, and `curl` never saw an HTTP response. Once a registered host created an HTTP listener on that port, Envoy could read the request, find no matching host and answer `502` itself. Neither code came from the external server. Read the sidecar's log before you blame the destination.

</details>

### Task 7: Route Through the Istio Egress Gateway

Four objects send the registered host through the gateway: the `ServiceEntry` you already have, a `Gateway` that opens a port on the egress gateway for the host, a `DestinationRule` for the gateway's Service, and a `VirtualService` with one rule for each leg.

```bash
edgelab apply -f - <<EOF
apiVersion: networking.istio.io/v1
kind: Gateway
metadata:
  name: external-egress
  namespace: istio-system
spec:
  selector:
    istio: egressgateway
  servers:
  - port:
      number: 80
      name: http
      protocol: HTTP
    hosts:
    - external.lab
---
apiVersion: networking.istio.io/v1
kind: DestinationRule
metadata:
  name: egressgateway-for-external-lab
  namespace: mesh-lab
spec:
  host: istio-egressgateway.istio-system.svc.cluster.local
  subsets:
  - name: external-lab
---
apiVersion: networking.istio.io/v1
kind: VirtualService
metadata:
  name: external-lab-via-egress
  namespace: mesh-lab
spec:
  hosts:
  - external.lab
  gateways:
  - istio-system/external-egress
  - mesh
  http:
  - match:
    - gateways:
      - mesh
      port: 8080
    route:
    - destination:
        host: istio-egressgateway.istio-system.svc.cluster.local
        subset: external-lab
        port:
          number: 80
  - match:
    - gateways:
      - istio-system/external-egress
      port: 80
    route:
    - destination:
        host: external.lab
        port:
          number: 8080
EOF
for edgelab_try in {1..30}; do
  edgelab_code external.lab >/dev/null; sleep 3
  edgelab -n istio-system logs deployment/istio-egressgateway --tail=20 | grep -q 'outbound|8080||external.lab' && break
done
EDGELAB_CODE_GW=$(edgelab_code external.lab) && echo "external.lab, through the egress gateway: HTTP $EDGELAB_CODE_GW"
EDGELAB_GW_SOURCE=$(edgelab_mesh external.lab /clientip | cut -d: -f1) && echo "the external server saw $EDGELAB_GW_SOURCE (worker $EDGELAB_WORKER_IP)"
sleep 3
edgelab -n mesh-lab logs client -c istio-proxy --tail=2
edgelab -n istio-system logs deployment/istio-egressgateway --tail=2
```

Expected results: `HTTP 200`. The client sidecar's log now names `outbound|80|external-lab|istio-egressgateway.istio-system.svc.cluster.local`, and the gateway's log names `outbound|8080||external.lab`: one request, two legs. The external server saw the worker's address, because the gateway Pod runs on the worker and leaves the cluster like any other Pod there. The gateway gives you a control point, not a fixed address.

Now take the gateway away. With `external.lab` still registered, predict whether the sidecar falls back to a direct connection.

```bash
edgelab -n istio-system scale deployment istio-egressgateway --replicas=0
for edgelab_try in {1..60}; do [[ -z $(edgelab -n istio-system get pods -l istio=egressgateway -o name) ]] && break; sleep 2; done
sleep 5
EDGELAB_CODE_NOGW=$(edgelab_code external.lab) && echo "external.lab, egress gateway scaled to zero: HTTP $EDGELAB_CODE_NOGW"
```

Expected results: `HTTP 503`. The route names the gateway, the gateway has no endpoints, and the sidecar does not invent another path.

Finally, combine the two egress gateways. A Cilium policy that selects the Istio gateway's Pods gives all routed mesh egress one source address.

```bash
edgelab apply -f - <<EOF
apiVersion: cilium.io/v2
kind: CiliumEgressGatewayPolicy
metadata:
  name: pin-mesh-egress
spec:
  selectors:
  - podSelector:
      matchLabels:
        istio: egressgateway
        io.kubernetes.pod.namespace: istio-system
  destinationCIDRs:
  - ${EDGELAB_EXT_IP:?run Task 5 first}/32
  egressGateway:
    nodeSelector:
      matchLabels:
        kubernetes.io/hostname: $EDGELAB_CP
EOF
edgelab -n istio-system scale deployment istio-egressgateway --replicas=1
edgelab -n istio-system rollout status deployment/istio-egressgateway --timeout=180s
for edgelab_try in {1..30}; do EDGELAB_PINNED=$(edgelab_mesh external.lab /clientip | cut -d: -f1); [[ $EDGELAB_PINNED == "$EDGELAB_CP_IP" ]] && break; sleep 2; done
echo "mesh egress with the Cilium policy: the external server saw $EDGELAB_PINNED (control-plane $EDGELAB_CP_IP)"
edgelab -n istio-system get pods -l istio=egressgateway -o wide
```

Expected results: the external server saw the control-plane node's address, while the gateway Pod runs on the worker.

<details>
<summary>Solution notes for Task 7</summary>

The `mesh` leg matches in the client's sidecar and sends the request to the gateway's Service. The `external-egress` leg matches in the gateway and sends it to the registered host. If the second leg is missing, requests reach the gateway and stop there. The Istio gateway decides which hosts and requests may leave, and logs them. The Cilium gateway decides which node and address the packets leave from. A remote firewall that allowlists one address needs the second; an audit of which hosts the mesh calls needs the first.

</details>

### Task 8: Close the Bypass

Start a Pod in the same namespace that opts out of injection, and call the external server's address directly.

```bash
edgelab -n mesh-lab run bypass --image=curlimages/curl:8.24.0@sha256:7e4453d5b75226300a567e6b7b865d8c0da503d1550bbf5cd57849d69c8d9d4c \
  --labels=sidecar.istio.io/inject=false --restart=Never --command -- sleep 7200
edgelab -n mesh-lab wait --for=condition=Ready pod/bypass --timeout=120s
edgelab -n mesh-lab get pod bypass -o jsonpath='bypass containers: {.spec.initContainers[*].name} {.spec.containers[*].name}{"\n"}'
edgelab_direct() {
  edgelab -n mesh-lab exec bypass -- curl -s --max-time 5 "$@" "http://${EDGELAB_EXT_IP:?run Task 5 first}:8080/clientip"
  true
}
EDGELAB_CODE_BYPASS=$(edgelab_direct -o /dev/null -w '%{http_code}') && echo "no sidecar, direct: HTTP $EDGELAB_CODE_BYPASS"
EDGELAB_BYPASS_SOURCE=$(edgelab_direct | cut -d: -f1) && echo "the external server saw $EDGELAB_BYPASS_SOURCE"
```

Expected results: one container, no sidecar, and `HTTP 200` with a node address that is not the pinned one unless the Pod happened to run on the gateway node. `REGISTRY_ONLY`, the egress gateway and its log never saw this request.

Close the path with a NetworkPolicy that lets the namespace reach only `istio-system` and cluster DNS.

```bash
edgelab -n mesh-lab apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: egress-through-mesh-only
spec:
  podSelector: {}
  policyTypes:
  - Egress
  egress:
  - to:
    - namespaceSelector:
        matchLabels:
          kubernetes.io/metadata.name: istio-system
  - to:
    - namespaceSelector:
        matchLabels:
          kubernetes.io/metadata.name: kube-system
      podSelector:
        matchLabels:
          k8s-app: kube-dns
    ports:
    - protocol: UDP
      port: 53
    - protocol: TCP
      port: 53
EOF
for edgelab_try in {1..30}; do [[ $(edgelab_direct -o /dev/null -w '%{http_code}' 2>/dev/null) == 000 ]] && break; sleep 2; done
EDGELAB_CODE_CLOSED=$(edgelab_direct -o /dev/null -w '%{http_code}') && echo "no sidecar, with the NetworkPolicy: HTTP $EDGELAB_CODE_CLOSED"
EDGELAB_CODE_MESH=$(edgelab_code external.lab) && echo "sidecar and egress gateway, with the NetworkPolicy: HTTP $EDGELAB_CODE_MESH"
echo "the external server saw $(edgelab_mesh external.lab /clientip | cut -d: -f1)"
```

Expected results: the direct request now ends with `HTTP 000` and `command terminated with exit code 28` (a timeout), while the `client` Pod still gets `HTTP 200`, from the pinned address.

<details>
<summary>Solution notes for Task 8</summary>

The NetworkPolicy never names the external server. The `client` Pod still works because its packets leave the Pod addressed to the gateway in `istio-system`: the sidecar already rewrote where the request goes. The `bypass` Pod addresses the server itself, and no rule allows that. The policy also protects against a Pod whose injection failed, because it does not depend on the sidecar. It does need a network plugin that enforces NetworkPolicy, and it covers one namespace; the next namespace needs its own.

</details>

Before you clean up, record what ran. The list includes init containers, because the sidecar runs as one.

```bash
edgelab get pods -A -o jsonpath='{range .items[*]}{range .status.initContainerStatuses[*]}{.image}{" "}{.imageID}{"\n"}{end}{range .status.containerStatuses[*]}{.image}{" "}{.imageID}{"\n"}{end}{end}' | sort -u | tee "$EDGELAB_DIR/files/images.txt"
docker inspect -f '{{.Config.Image}}' "$EDGELAB_FRR" "$EDGELAB_EXT"
edgelab_helm list -A
```

Expected results: the Cilium, Istio, agnhost and curl images with their digests, the two container images, and the four Helm releases at the versions in this module's snapshot.

### Prediction and Transfer Cards

Use these cards to practise on cases the tasks did not run. Decide what you would expect, and the next command, before you open each answer.

**Card A.** A Service with `externalTrafficPolicy: Local` has two ready Pods, both on node 1 of a five-node cluster. Every node peers with the router. A colleague reports that "ECMP is broken", because all traffic lands on node 1.

<details>
<summary>Check the diagnosis</summary>

Nothing is broken. With `Local`, Cilium advertises the address only from nodes with a local endpoint, so the router has one next hop. Confirm it with the route on the router and the Pods' nodes from `kubectl get pods -o wide`. To spread the traffic and keep the client address, spread the Pods, for example with topology spread constraints. Switching to `Cluster` brings five next hops back, but costs the client address on cross-node hops.

</details>

**Card B.** You apply Task 5's policy with `egressIP: 172.18.0.200`, an address the remote firewall already allows. No interface on the gateway node has that address.

<details>
<summary>Check what the selected Pods see</summary>

Their connections to the destination fail. The egress IP must be assigned to a device on the gateway node; when it is not, the documentation says that the gateway node drops the matching traffic with the reason `No Egress IP configured`. Add the address to the node's interface, then re-apply the policy, because Cilium does not react by itself to a later change in the node's addresses.

</details>

### Success Criteria

- [ ] Peered both nodes with the router, and read the session state from Kubernetes and from FRR.
- [ ] Explained why a Service with an external address had no route, and fixed it with the object at fault.
- [ ] Predicted and checked next hops, source address and NodePort behaviour under `Cluster` and `Local`.
- [ ] Pinned a Pod's exit address to the gateway node, and showed that the policy fails closed when no node matches.
- [ ] Told a `BlackHoleCluster` reset, a `block_all` 502 and a missing-gateway 503 apart from their evidence.
- [ ] Sent a registered host through the Istio egress gateway, then gave that traffic one source address with a Cilium policy.
- [ ] Showed the bypass of a Pod without a sidecar, and closed it with a NetworkPolicy while mesh egress kept working.

### Cleanup

Remove only what this exercise created: this run's router and external server containers, its kind cluster, which also removes every object inside it, and the run's private directory. The function refuses to run unless this session created the cluster and `EDGELAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `EDGELAB_DIR`. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It removes containers only by the label that carries this run's cluster name, deletes the cluster by name with the Docker provider and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's cache, Helm state, saved files, kubeconfig and directory. It never touches another kind cluster, another container, your usual kubeconfig, or your own Helm or `kubectl` caches.

```bash
edgelab_cleanup() {
  local clusters daemon recorded extra
  [[ ${EDGELAB_CREATED:-} == true && -n ${EDGELAB_CLUSTER:-} && -d ${EDGELAB_DIR:-} && -n ${EDGELAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $EDGELAB_DIR =~ ^/tmp/ckne-edgelab\.[[:alnum:]]{8}$ ||
    $EDGELAB_CLUSTER != "ckne-edgelab-$(printf %s "${EDGELAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$EDGELAB_DIR and $EDGELAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$EDGELAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$EDGELAB_DOCKER_ID" ]]; then
    echo "The daemon record $EDGELAB_DIR/docker-id is missing or differs from EDGELAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run edgelab_cleanup again." >&2; return 1
  fi
  if ! extra=$(docker ps -aq --filter "label=ckne-edgelab=$EDGELAB_CLUSTER"); then
    echo "Cannot list this run's containers; nothing removed." >&2; return 1
  fi
  if [[ -n $extra ]]; then
    docker rm -f $extra >/dev/null || return
    echo "Removed this run's router and external server containers."
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$EDGELAB_CLUSTER" --kubeconfig "$EDGELAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $EDGELAB_DIR until deletion of $EDGELAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$EDGELAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $EDGELAB_CLUSTER; run edgelab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$EDGELAB_DIR/cache" "$EDGELAB_DIR/helm" "$EDGELAB_DIR/files" && rm -f -- "$EDGELAB_DIR/kubeconfig" && if ! extra=$(find "$EDGELAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $EDGELAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$EDGELAB_DIR/docker-id" && rmdir -- "$EDGELAB_DIR" || { printf '%s\n' "$recorded" > "$EDGELAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $EDGELAB_CLUSTER and $EDGELAB_DIR."
  unset EDGELAB_CREATED EDGELAB_CLUSTER EDGELAB_DIR EDGELAB_DOCKER_ID EDGELAB_CP EDGELAB_WORKER EDGELAB_CP_IP EDGELAB_WORKER_IP \
    EDGELAB_NET EDGELAB_SUBNET EDGELAB_FRR EDGELAB_FRR_IMAGE EDGELAB_FRR_IP EDGELAB_LB EDGELAB_NODEPORT EDGELAB_SEEN \
    EDGELAB_CP_INTERNAL EDGELAB_EXT EDGELAB_EXT_IP EDGELAB_BEFORE EDGELAB_NOGW EDGELAB_CODE_NONE EDGELAB_CODE_SE \
    EDGELAB_CODE_OTHER EDGELAB_CODE_GW EDGELAB_GW_SOURCE EDGELAB_CODE_NOGW EDGELAB_PINNED EDGELAB_CODE_BYPASS \
    EDGELAB_BYPASS_SOURCE EDGELAB_CODE_CLOSED EDGELAB_CODE_MESH \
    edgelab_minor edgelab_helm_version edgelab_try edgelab_both edgelab_i edgelab_rc edgelab_node edgelab_istio
  unset -f edgelab edgelab_helm edgelab_sessions edgelab_nexthops edgelab_outside edgelab_source edgelab_policy edgelab_agent \
    edgelab_mesh edgelab_code edgelab_direct
}
if ! edgelab_cleanup; then
  echo "edgelab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected: the containers line, kind's `Deleting cluster "ckne-edgelab-..."`, then the `Removed kind cluster ...` line. There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. If you stopped before Task 2, there are no containers and the first line is missing. If Cleanup reports files left in the directory, move those files out, leave `docker-id` in place, and run the Cleanup block again. If `kind get clusters` fails, the function keeps the run's directory and variables so you can run it again once kind works. If kind reports `failed to update kubeconfig`, remove that file and its lock with `rm -f "$EDGELAB_DIR/kubeconfig" "$EDGELAB_DIR/kubeconfig.lock"` and run the Cleanup block again; the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, paste the `EDGELAB_DIR=...`, `EDGELAB_CLUSTER=...` and `EDGELAB_DOCKER_ID=...` lines Setup printed into a new Bash session, in that order (if you no longer have them, `ls -d /tmp/ckne-edgelab.*` shows run directories, and each cluster name is `ckne-edgelab-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `EDGELAB_DOCKER_ID=$(<"$EDGELAB_DIR/docker-id")`, never from whatever daemon Docker selects now; leave any directory without that record alone). If you reconstructed the values, set `EDGELAB_DIR` and `EDGELAB_CLUSTER` before reading the daemon ID. Confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `EDGELAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and passes the run's own kubeconfig to `kind delete cluster`, so kind updates that file. **Lesson advice.** Do this only for a run directory and cluster you know this exercise created.

---

## Sources

Draft.
