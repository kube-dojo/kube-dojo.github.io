---
title: "Module 3.3: CKNE Full Mock Exam"
slug: k8s/ckne/part3-security-observability-mock/module-3.3-full-mock-exam
sidebar:
  order: 43
---
> **Complexity**: `[COMPLEX]` - Sixteen networking tasks against the clock
>
> **Time to Complete**: 120 minutes for the exam, plus the setup before it (about five minutes on the repository's hosted Linux runner; allow more on a laptop) and about an hour to review your answers. The review time is an unmeasured estimate.
>
> **Prerequisites**: [Module 0.1](/k8s/ckne/part0-exam-readiness/module-0.1-exam-strategy-and-environment/) for pacing, [Modules 1.1 and 1.2](/k8s/ckne/part1-core-service-operations/), [Modules 2.1 to 2.3](/k8s/ckne/part2-advanced-traffic/), [Module 3.1](/k8s/ckne/part3-security-observability-mock/module-3.1-gateway-tls-encryption-and-pod-authn-authz/), and the observability topics of Module 3.2: Network Observability: Metrics, End-to-End Tracing & Traffic Auditing (not published yet)
>
> **Exam environment**: The CKNE exam environment runs Kubernetes {{exam-version ckne}}. This mock pins the Kubernetes 1.37 kind node image, the exam version recorded in `docs/pins/kubernetes.yaml` on 2026-12-22. <!-- exam-version-literal: example 1.37 -->

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Solve** 16 networking tasks in 120 minutes, across the five CKNE domains, on clusters you did not build.
- **Diagnose** faults in the CNI, Services, DNS, gateways, policies and routing from evidence, without being told which layer is broken.
- **Verify** each result with your own check before you move on.
- **Evaluate** your score by domain, and **plan** what to study next from the parts you missed.

---

## Why This Module Matters

Each earlier module told you its topic before you started. The exam does not. It gives you a symptom or a target state, a cluster you have never seen, and a clock. Knowing how to write an `HTTPRoute` is one skill. Noticing, in minute 70, that the problem in front of you *is* a missing `ReferenceGrant` is another, and only practice under time teaches it.

This page is that practice. Set up the clusters, start a timer, work through the tasks, and let the checker grade what you built. Then read the solutions, above all for the tasks you got right slowly.

---

## What Is Official and What Is Ours

**These are KubeDojo's own practice tasks.** We wrote them from the public curriculum and this track's lessons. They are not exam questions, and nobody who sat the exam supplied or checked them. Do not read anything into which topics appear.

> **Exam snapshot - as of 2026-12, checked 2026-12-22. Recheck the [Important Instructions](https://docs.linuxfoundation.org/tc-docs/certification/important-instructions-ckne) and the [FAQ](https://docs.linuxfoundation.org/tc-docs/certification/frequently-asked-questions-ckne) before exam day.**

| Topic | The Linux Foundation and CNCF say | This mock |
|---|---|---|
| Tasks and time | 15-20 tasks in 2 hours | 16 tasks in 120 minutes |
| Domain weights | 15%, 25%, 20%, 25% and 15% | The same, as points out of 100 |
| Passing score | 67% or above | We use 67 points as the bar |
| Points per task | The pages we checked do not say | Our choice, shown on each task |
| Partial credit | The pages we checked do not say | Ours: each lettered part scores on its own |
| Where you work | A designated host for each task, reached with `ssh` | Two local clusters, `east` and `west` |

A mock score is not a prediction. It tells you which skills held up under time and which did not.

---

## How to Take the Mock

1. **Set up first, then start the clock.** Setup is not part of the 120 minutes. Run its blocks without studying them, because they contain the faults.
2. **Use only the allowed documentation:** `kubernetes.io/docs`, `kubernetes.io/blog`, `docs.cilium.io` and `istio.io/latest/docs`. [Module 0.1](/k8s/ckne/part0-exam-readiness/module-0.1-exam-strategy-and-environment/#the-allowed-resources) lists the rules. CoreDNS's plugins, cert-manager and the Inference Extension are documented on other sites. Tasks 5, 8 and 13 link the page you need, in the way that the exam's Quick Reference box does.
3. **Pace yourself in three passes.** The minutes on each task add up to 112 and leave 8 for a last check. When a task reaches its limit, note where you are and go on. You can take the tasks in any order, with one thing to remember: until Task 1 is solved, no new Pod can start on `west`. Tasks 4, 5 and 10 do not need one.
4. **Leave the hints and solutions closed.** On a first attempt a nudge can teach you more than a score. If you open a hint, count that task as missed.
5. **Check your own work, not with the checker.** The exam gives you no grader. Send the request, read the status, and run `mock_check all` only when time is up.

Two habits prevent expensive mistakes here. Read which cluster a task names before you type, because `east` and `west` are separate commands. And change only what the task asks for: some checks also look at what had to stay the same.

| Task | Domain | Cluster | Minutes | Points |
|---|---|---|---:|---:|
| 1 | Core Infrastructure and CNI | `west` | 6 | 5 |
| 2 | Core Infrastructure and CNI | `east` | 7 | 5 |
| 3 | Core Infrastructure and CNI | `east` | 9 | 5 |
| 4 | Service Networking and DNS | `west` | 7 | 6 |
| 5 | Service Networking and DNS | `west` | 7 | 6 |
| 6 | Service Networking and DNS | `east` | 6 | 6 |
| 7 | Service Networking and DNS | `east` | 7 | 7 |
| 8 | Advanced Traffic Management | `east` | 5 | 6 |
| 9 | Advanced Traffic Management | `east` | 10 | 8 |
| 10 | Advanced Traffic Management | both | 5 | 6 |
| 11 | Network Security and Policy | `east` | 7 | 6 |
| 12 | Network Security and Policy | both | 8 | 7 |
| 13 | Network Security and Policy | `east` | 7 | 6 |
| 14 | Network Security and Policy | `east` | 5 | 6 |
| 15 | Observability | `east` | 7 | 7 |
| 16 | Observability | `east` | 9 | 8 |
| | **Total** | | **112** | **100** |

---

## Did You Know?

- The Linux Foundation says that exams are "scored automatically". A grader like that reads the cluster you leave behind, not the path you took. This mock's checker works the same way.
- The passing score is 67%. Domains 2 and 4 together are 50% of the exam, so nobody passes on those two alone.
- Cilium documents that its egress gateway is not compatible with Cluster Mesh. That is why this mock, which connects two clusters, uses Istio's egress gateway instead.
- Cilium also documents that every cluster in a mesh must have WireGuard enabled if one has. Task 12 depends on it.

---

## Common Mistakes

| Mistake | Why it happens | What to do instead |
|---|---|---|
| Fixing the first fault and moving on | The error changes, so it feels solved | Run the task's own request again. Two layers can be broken at once |
| Working on the wrong cluster | Both answer the same commands | Read the cluster name in the task, then type `east` or `west` |
| Solving a different problem than the one asked | Scaling away a bad Pod is quicker than keeping it out of a Service | Reread what the task tells you to keep |
| Trusting an accepted object | The API server accepts a route that no gateway will serve | Read the object's status conditions, then send a request |
| Editing CoreDNS without a copy | The change looks small | Save the Corefile to a file first |
| Stopping at "blocked" | A denied request looks like a working policy | Test one request that must work and one that must not |
| Spending 20 minutes on one task | Giving up feels like losing the points | Write down the last error and the layer, move on, and come back |

---

## Quiz

<details>
<summary>1. After 40 minutes you have finished four tasks and are stuck on a fifth, which is worth 5 points. You have spent 9 minutes on it and can name the broken layer, but not the fault. What do you do?</summary>

Write down the layer and the last error, and move on. Four tasks in 31 minutes is about 8 minutes each, so you are already near the limit, and other tasks offer the same points for less time. The note is what makes this cheap: in the second pass you start at the layer you found, not at the symptom.

</details>

<details>
<summary>2. A task says: "Requests to <code>orders</code> sometimes fail with 503. Keep all Deployments and their replica counts." One of two Deployments behind the Service always answers 503. A colleague suggests changing the Service's selector so that it matches only the good Deployment. Does that meet the task?</summary>

It stops the errors, but it hides the Deployment for good. If the bad version recovers, it gets no traffic until somebody edits the Service again. A readiness probe fits better: the Pod leaves the Service while it fails and returns by itself when it works. The words "keep all Deployments" suggest that the second one is meant to serve later.

</details>

<details>
<summary>3. Your <code>HTTPRoute</code> was accepted by the API server, and requests still return 404. Which do you read first, the gateway's log or the route's status?</summary>

The status. `Accepted` tells you whether the listener took the route, and `ResolvedRefs` whether its backends can be used. Both name a reason. If `Accepted` is `False`, or the status is empty, no gateway serves the route, and its log has nothing about it. Only when both are `True` is it worth looking at host names and paths in the request itself.

</details>

<details>
<summary>4. You enabled WireGuard with <code>helm upgrade</code>, and the command reported success. The agents still show no encryption. What is missing, and what would you check to prove that it works?</summary>

The agents read their configuration when they start, so restart the DaemonSet and wait for it. Then read each agent's status: it should name WireGuard and count one peer for every other node. A changed Helm value proves only what you asked for. The peers prove that the nodes exchanged keys.

</details>

<details>
<summary>5. You add an egress policy to the Pod <code>api</code>. It allows port 5432 to the Pods labelled <code>app: db</code>. Now <code>api</code> reports <code>could not resolve host: db</code>, and a colleague suspects CoreDNS. From another Pod in the same namespace, the name <code>db</code> resolves. Diagnose the fault: which layer is broken, and what evidence tells you?</summary>

The policy, not CoreDNS. The other Pod shows that the name exists and that CoreDNS answers. What differs is the policy: once a Pod has an egress rule, everything that no rule lists is dropped, and DNS queries are not listed. Look for dropped packets from `api` to port 53 in the flow log to confirm it. Then allow DNS to the cluster's DNS Pods. The first error can name one layer while the cause sits in another, so compare a client that fails with one that works.

</details>

---

## Hands-On Exercise

### Setup

You need an x86-64 Linux machine with its own Docker Engine, kind v0.33.0, a `kubectl` client from 1.36 to 1.38, Helm 3.22 or a later 3.x release, `curl`, `tar`, `jq`, `openssl` and `sha256sum`. Paste the blocks into Bash 5 or later. The kernel must be 5.13 or later, for kube-proxy's nftables mode, and must support WireGuard. The mock has run only on the repository's hosted Linux runner; Docker Desktop, rootless Docker, arm64 and Helm 4 are untested, and Setup refuses them. <!-- exam-version-literal: example 1.36 1.38 -->

**What the full run needs.** On the hosted runner (4 CPUs, 16 GB of memory), the three nodes used 5.7 GB of memory at the end of the exam, and they received about 2.8 GB, mostly container images. We recommend 4 CPUs, 10 GB of free memory and 25 GB of free disk space; those are our estimates with some headroom, and we have not tested the lower limit. If Pods report `too many open files`, raise the inotify limits that [kind's known issues](https://kind.sigs.k8s.io/docs/user/known-issues/#pod-errors-due-to-too-many-open-files) page gives.

Setup creates two kind clusters. `east` has two nodes and most of the tasks. `west` has one node, and it keeps the tasks that change node networking, kube-proxy and CoreDNS away from the rest. Three small containers outside the clusters play a router and two remote servers.

The first block checks your tools and your kernel, and refuses to run, with a printed reason, when something is missing. It then makes a private directory and writes the helpers there:

| Command | What it does |
|---|---|
| `east ...` and `west ...` | `kubectl` against that cluster, with this run's own kubeconfig |
| `mock_node <node> <command>` | Runs a command as root on `east-control-plane`, `east-worker` or `west-control-plane`. It stands in for `ssh` and `sudo` |
| `mock_helm <east or west> ...` | `helm` against that cluster |
| `mock_check <numbers or all>` | Grades tasks. Leave it alone until the time is up |

**In a second terminal**, start Bash and run `source <directory>/mock.sh` with the directory that the first block prints as `MOCK_DIR`. Do it after all Setup blocks have finished, because the later blocks add addresses and the checker. Without that command, `east` and `west` do not exist there, so nothing can reach another cluster by accident.

```bash
mock_missing=$(for mock_tool in docker kind kubectl helm curl tar jq openssl sha256sum; do command -v "$mock_tool" >/dev/null || printf '%s ' "$mock_tool"; done)
mock_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
mock_helm_version=$(helm version --template '{{.Version}}' 2>/dev/null)
mock_kernel=$(uname -r | sed -n 's/^\([0-9]*\)\.\([0-9]*\).*/\1 \2/p')
if [[ ${BASH_VERSINFO[0]:-0} -lt 5 ]]; then
  echo "These blocks need Bash 5 or later; start it with 'bash' and paste them there." >&2; false
elif [[ -n ${MOCK_DIR:-} ]]; then
  echo "This shell already has a mock exam in $MOCK_DIR. Run the Cleanup block first." >&2; false
elif [[ -n $mock_missing ]]; then
  echo "Missing tools: ${mock_missing}- install them first." >&2; false
elif [[ $(uname -sm) != 'Linux x86_64' || $(docker info --format '{{.OperatingSystem}}' 2>/dev/null) == 'Docker Desktop' ||
  $(docker info --format '{{.SecurityOptions}}' 2>/dev/null) == *rootless* ]]; then
  echo "The mock needs an x86-64 Linux machine with its own Docker Engine, not Docker Desktop or rootless Docker." >&2; false
elif (( ${mock_kernel% *}0 * 1000 + ${mock_kernel#* }0 < 50130 )); then
  echo "Linux $(uname -r) is older than 5.13, which kube-proxy's nftables mode needs." >&2; false
elif ! modinfo wireguard >/dev/null 2>&1 && ! /sbin/modinfo wireguard >/dev/null 2>&1 && [[ ! -d /sys/module/wireguard ]]; then
  echo 'The kernel offers no WireGuard module, which Task 12 needs.' >&2; false
elif [[ -z $mock_minor || $mock_minor -lt 36 || $mock_minor -gt 38 ]]; then
  echo "kubectl client minor '${mock_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif [[ ! $mock_helm_version =~ ^v3\.(2[2-9]|[3-9][0-9])\. ]]; then
  echo "Helm '${mock_helm_version:-not found}' is not 3.22 or a later 3.x release; install a supported Helm first." >&2; false
elif ! MOCK_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $MOCK_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; Cleanup needs it to refuse another daemon.' >&2; unset MOCK_DOCKER_ID; false
else
  MOCK_DIR=$(mktemp -d /tmp/ckne-mock.XXXXXXXX) &&
    mkdir "$MOCK_DIR/files" "$MOCK_DIR/out" &&
    printf 'MOCK_DIR=%s\nMOCK_NAME=ckne-mock-%s\nMOCK_DOCKER_ID=%s\n' "$MOCK_DIR" \
      "$(printf %s "${MOCK_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" "$MOCK_DOCKER_ID" > "$MOCK_DIR/env" &&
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
mock_all() (  # runs each argument as one command, all at the same time; prints each output; fails if one failed
  local i=0 rc=0 job; local -a pids=() cmds=("$@")
  for job in "${cmds[@]}"; do ( eval "$job" ) > "$MOCK_DIR/out/job-$BASHPID-$((i)).log" 2>&1 & pids+=("$!"); i=$((i + 1)); done
  for i in "${!pids[@]}"; do
    if wait "${pids[i]}"; then echo "ok: ${cmds[i]}"; else rc=1; echo "FAILED: ${cmds[i]}" >&2; fi
    cat "$MOCK_DIR"/out/job-*-"$i".log; rm -f "$MOCK_DIR"/out/job-*-"$i".log
  done
  return "$rc"
)
EOF
    source "$MOCK_DIR/mock.sh" && cat "$MOCK_DIR/env"
fi
```

Next, the clusters, the outside containers and Cilium. Cilium connects the two clusters with Cluster Mesh.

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
```

Expected results: `ok:` for both Cilium installations, then `ready: east is connected to west` and the same in the other direction.

Then the shared platform on `east`: the Gateway API, Istio, cert-manager, Prometheus and Jaeger.

```bash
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
```

Expected results: four `OK` lines, two `condition met` lines and three `ok:` lines.

**The next three blocks contain the faults and the checker.** Copy them without reading, or you will spoil the exam for yourself.

<details>
<summary>Task fixtures (contains the faults)</summary>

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
kind: Pod
metadata: {name: node-tools}
spec:
  hostNetwork: true
  terminationGracePeriodSeconds: 0
  nodeSelector: {kubernetes.io/hostname: $worker}
  containers:
  - {name: tools, image: "$MOCK_NETSHOOT", command: ["sleep", "infinity"], securityContext: {capabilities: {add: [NET_ADMIN, NET_RAW]}}}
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
    east -n uplink rollout status deployment/collector --timeout=300s && east -n uplink wait --for=condition=Ready pod/node-tools --timeout=300s && east -n edge wait --for=condition=Programmed gateway/public --timeout=300s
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
    { mock_identity balance server; mock_identity audit server; mock_client frontend; mock_client other
      mock_identity db server | sed "s#^  - {name: web, .*#&\n  - {name: admin, image: \"$MOCK_AGNHOST\", args: [\"netexec\", \"--http-port=9090\", \"--udp-port=9091\"]}#"
    } | east -n payments apply -f - &&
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
    for caller in scanner=http://warehouse.depot.svc.cluster.local.:8080/hostname forklift=http://warehouse.depot.svc.cluster.local.:8080/hostname planner=http://warehose.depot.svc.cluster.local.:8080/hostname; do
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
---
apiVersion: cilium.io/v2
kind: CiliumNetworkPolicy
metadata: {name: callers-out}
spec:
  endpointSelector: {matchExpressions: [{key: app, operator: In, values: [scanner, forklift, planner]}]}
  egress:
  - toEndpoints: [{matchLabels: {"k8s:io.kubernetes.pod.namespace": kube-system, "k8s:k8s-app": kube-dns}}]
    toPorts: [{ports: [{port: "53", protocol: ANY}], rules: {dns: [{matchPattern: "*"}]}}]
  - toEndpoints: [{matchLabels: {app: warehouse}}]
    toPorts: [{ports: [{port: "8080", protocol: TCP}]}]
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

</details>

<details>
<summary>Start the fixtures</summary>

```bash
mock_all 'mock_multus && mock_east_core' mock_west_tasks 'mock_router && mock_edges' mock_llm mock_security mock_depot mock_shop
east get pods -A --field-selector status.phase!=Running,status.phase!=Succeeded; west get pods -A --field-selector status.phase!=Running,status.phase!=Succeeded
```

</details>

Expected results: seven `ok:` lines. The last two commands list Pods that are not running. Some Pods are stuck on purpose, so the list is not empty.

<details>
<summary>The checker (contains the answers)</summary>

```bash
cat > "${MOCK_DIR:?run the Setup blocks first}/check.sh" <<'EOF'
# The checker of the CKNE mock exam. It reads both clusters and sends test requests; it changes nothing.
MOCK_PARTS='1a:5 2a:3 2b:2 3a:3 3b:2 4a:3 4b:3 5a:3 5b:3 6a:4 6b:2 7a:3 7b:4 8a:4 8b:2 9a:4 9b:4 10a:3 10b:3 11a:4 11b:2 12a:4 12b:3 13a:6 14a:6 15a:4 15b:3 16a:4 16b:4'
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
mock_kept() {  # usage: mock_kept <cluster> <namespace> <object>...; Kubernetes counts an object's generation up when its spec changes
  local cluster=$1 ns=$2 object; shift 2
  for object in "$@"; do [[ $(mock_field "$cluster" "$ns" "$object" '{.metadata.generation}') == 1 ]] || no "$object was changed or replaced, and the task says to keep it" || return; done
}
part_1a() {
  [[ $(mock_field west intake deployment/label-printer '{.status.readyReplicas}') == 1 ]] || no 'label-printer has no ready Pod' || return
  [[ $(mock_field west intake pods '{.items[*].status.podIP}') == *10.20.* && $(west -n intake get ciliumendpoints -o name 2>/dev/null) ]] || no 'its Pod has no address from Cilium' || return
  mock_kept west intake deployment/label-printer
}
part_2a() {
  local ips
  [[ $(mock_field east camera deployment/recorder '{.status.readyReplicas}') == 3 ]] || no 'fewer than 3 ready recorder Pods' || return
  ips=$(east -n camera get pods -l app=recorder -o json | jq -r '.items[].metadata.annotations["k8s.v1.cni.cncf.io/network-status"] // "[]" | fromjson[] | select(.interface == "net1") | .ips[]' | sort -u)
  [[ $(grep -cE '^192\.168\.77\.([1-4][0-9]|50)$' <<<"$ips") -ge 3 ]] || no 'the Pods do not have three different net1 addresses from 192.168.77.10 to .50'
}
part_2b() {
  local range; range=$(mock_field east default "ciliumnode/$MOCK_NAME-east-worker" '{.spec.ipam.podCIDRs[0]}')
  [[ -n $range && $(mock_field east camera configmap/ipam-report '{.data.east-worker}') == "$range" ]] || no 'ConfigMap ipam-report does not hold the range the worker allocates from'
}
part_3a() {
  [[ $(mock_field east uplink deployment/collector '{.spec.template.spec.hostNetwork}{.spec.template.spec.nodeSelector.kubernetes\.io/hostname}') == "$MOCK_NAME-east-worker" ]] || no 'collector no longer runs on the worker with a Pod address' || return
  [[ $(east -n uplink get endpointslices -l kubernetes.io/service-name=archive -o json | jq -r '[.items[].endpoints[]?.addresses[]] | join(" ")') == "$MOCK_ARCHIVE_IP" ]] || no 'the Service archive points somewhere else than before' || return
  mock_times 3 '200 *' east uplink deploy/collector http://archive.uplink:8080/hostname
}
part_3b() { [[ -n ${MOCK_EAST_WORKER_IP:-} && $(mock_field east uplink configmap/capture '{.data.source}') == "$MOCK_EAST_WORKER_IP" ]] || no 'ConfigMap capture does not hold the source address that leaves the worker'; }
part_4a() {
  local i answers=''
  mock_times 1 '200 invoices-*' west billing caller http://invoices.billing/hostname || return
  for i in {1..10}; do answers+=$(mock_get west billing caller http://invoices.billing/hostname)$'\n'; done
  [[ $(grep . <<<"$answers" | sort -u | wc -l) -eq 1 ]] || no 'ten requests from one client did not all reach the same Pod' || return
  [[ $(mock_field west billing service/invoices '{.spec.sessionAffinity} {.spec.sessionAffinityConfig.clientIP.timeoutSeconds}') == 'ClientIP 600' ]] || no 'the Service does not keep a client on one Pod for 600 seconds' || return
  [[ $(west -n billing get endpointslices -l kubernetes.io/service-name=invoices -o json | jq '[.items[].endpoints[]? | select(.conditions.ready)] | length') == 2 ]] || no 'the Service does not have both Pods as endpoints' || return
  mock_kept west billing deployment/invoices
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
  mock_times 10 '200 checkout-stable-*' east web shopper http://checkout.web:8080/hostname || return
  [[ $(mock_field east web service/checkout '{.spec.selector}') == '{"app":"checkout"}' ]] || no 'the Service selects other Pods than before'
}
part_6b() {
  east -n web get deployment checkout-stable -o json | jq -e '.spec.template.spec as $p | $p.containers[0].lifecycle.preStop as $h
    | ($h.sleep.seconds // ([$h.exec.command[]? | scan("[0-9]+") | tonumber] | max) // 0) as $delay
    | $delay >= 10 and $p.terminationGracePeriodSeconds > $delay' >/dev/null || no 'checkout-stable has no preStop delay of 10 seconds or more inside its grace period' || return
  [[ $(mock_field east web deployment/checkout-stable '{.status.updatedReplicas}{.status.readyReplicas}') == 11 ]] || no 'checkout-stable has not finished rolling out'
}
part_7a() { mock_times 5 '200 site-*' east storefront visitor "http://$(mock_gateway edge public)/hostname" -H 'Host: shop.mock.example' && mock_kept east edge gateway/public; }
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
part_8b() {
  east -n llm get httproute chat -o json | jq -e '.spec.rules[0].timeouts // {} | [.request, .backendRequest] | all(. == null or
    ([scan("([0-9]+)(ms|h|m|s)") | (.[0] | tonumber) * {ms: 0.001, s: 1, m: 60, h: 3600}[.[1]]] | add | . == 0 or . >= 120))' >/dev/null 2>&1 || no 'the route still ends a request before 120 seconds'
}
mock_outside_get() { docker run --rm --network "container:$MOCK_NAME-router" --entrypoint curl "$MOCK_AGNHOST" -s --max-time 4 "$1" 2>/dev/null; }  # a client behind the router
part_9a() {
  local ip hops seen
  ip=$(mock_field east ingest service/telemetry '{.status.loadBalancer.ingress[0].ip}')
  hops=$(docker exec "$MOCK_NAME-router" ip route show "${ip:-none}" 2>/dev/null | grep -o 'via [0-9.]*' | sort | tr '\n' ' ')
  [[ $hops == "via $MOCK_EAST_WORKER_IP " ]] || no "the router's next hops for ${ip:-the Service} are '${hops% }', not the worker alone" || return
  seen=$(mock_outside_get "http://$ip/clientip"); [[ $seen == "$MOCK_ROUTER_IP":* ]] || no "telemetry saw '${seen:-nothing}', not the client's address" || return
  mock_kept east default ciliumbgpclusterconfig/edge ciliumbgppeerconfig/edge-router ciliumbgpadvertisement/edge-services
}
part_9b() { mock_times 3 "200 $MOCK_EAST_CP_IP:*" east outbound courier http://partner.example:8080/clientip --resolve "partner.example:8080:$MOCK_PARTNER_IP"; }
part_10a() { mock_times 5 '200 stock-*' east inventory buyer http://stock.inventory:8080/hostname && mock_kept west inventory deployment/stock; }
part_10b() {
  local c
  for c in east west; do [[ $(mock_field "$c" inventory service/prices '{.metadata.annotations.service\.cilium\.io/global}') == true ]] || no "prices is not shared by $c" || return; done
  [[ $(mock_field east inventory service/prices '{.metadata.annotations.service\.cilium\.io/affinity}') == local ]] || no 'east does not prefer its own prices Pods' || return
  mock_times 12 '200 prices-east-*' east inventory buyer http://prices.inventory:8080/hostname && mock_kept east inventory deployment/prices-east && mock_kept west inventory deployment/prices-west
}
part_11a() {
  mock_times 3 '200 balance*' east payments frontend http://balance.payments:8080/hostname && mock_times 3 '000 *' east payments other http://balance.payments:8080/hostname || return
  [[ $(mock_get east payments frontend 'http://balance.payments:8080/echo?msg=hi') != 200* ]] || no 'frontend can still call a path other than /hostname' || return
  [[ $(mock_get east payments frontend http://balance.payments:8080/hostname -X POST) != 200* ]] || no 'frontend can still use POST'
}
part_11b() {
  local db; db=$(mock_field east payments pod/db '{.status.podIP}'); [[ -n $db ]] || no 'the Pod db has no address' || return
  mock_times 3 '200 db*' east payments balance http://db.payments:8080/hostname && mock_times 2 '000 *' east payments balance http://audit.payments:8080/hostname &&
    mock_times 2 '000 *' east payments balance "http://$db:9090/hostname" && mock_times 2 '000 *' east payments balance http://site.storefront:8080/hostname
}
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
part_12b() {
  mock_times 3 '200 vault*' east vault teller http://vault.vault:8080/hostname && mock_times 3 '000 *' east legacy outsider http://vault.vault:8080/hostname || return
  east get peerauthentications.security.istio.io -A -o json | jq -e '[.items[] | select(.metadata.namespace == "vault" or .metadata.namespace == "istio-system")
    | select((.spec.selector.matchLabels // {app: "vault"}) == {app: "vault"}) | .spec.mtls.mode] | any(. == "STRICT")' >/dev/null 2>&1 || no 'outsider is blocked, but no policy makes the workloads refuse plaintext'
}
part_13a() { mock_times 3 '200 site-*' east portal browser https://portal.mock.example/hostname --cacert /mock-ca/ca.crt --resolve "portal.mock.example:443:$(mock_gateway portal portal)" && mock_kept east portal gateway/portal httproute/portal; }
part_14a() {
  mock_times 5 '200 ledger*' east ledger accounting http://ledger.ledger:8080/hostname && mock_times 5 '403 *' east ledger reporting http://ledger.ledger:8080/hostname &&
    mock_times 3 '403 *' east ledger accounting http://ledger.ledger:8080/hostname -X POST
}
mock_finding() { [[ $(mock_field east "$1" configmap/findings "{.data.$2}") == "$3" ]] || no "ConfigMap findings: $2 is missing or wrong"; }  # usage: mock_finding <namespace> <key> <value>
part_15a() { mock_finding depot blocked-client forklift && mock_kept east depot networkpolicy/warehouse-in ciliumnetworkpolicy/callers-out deployment/warehouse deployment/scanner deployment/forklift deployment/planner; }
part_15b() { mock_finding depot missing-name-client planner && mock_finding depot missing-name warehose.depot.svc.cluster.local; }
mock_jaeger() { east get --raw "/api/v1/namespaces/monitoring/services/jaeger:16686/proxy/api/$1" 2>/dev/null; }
part_16a() {
  local since i; since=$(date -u +%FT%T.%NZ)
  for i in 1 2 3; do [[ $(mock_get east shop tester http://web.shop:8080/) == 200* ]] || no 'web does not answer' || return; done
  mock_wait 25 traces mock_sampled "$since" >/dev/null 2>&1 || no 'Jaeger does not have a trace with all four services for each of three new requests'
}
mock_summaries() {  # usage: mock_summaries <start time>; the traces of web since then, one JSON object with the services each one touched
  mock_jaeger "v3/trace-summaries?query.serviceName=web.shop&query.startTimeMin=$1&query.startTimeMax=$(date -u -d '+1 hour' +%FT%TZ)&query.searchDepth=100"
}
mock_sampled() { mock_summaries "$1" | jq -e '[.summaries[]? | select([.services[].name | split(".")[0]] | unique | contains(["cart", "pricing", "stock", "web"]))] | length >= 3'; }
mock_traced() { mock_jaeger "traces/$1" | jq -e '[.data[0].processes[].serviceName | split(".")[0]] | unique | contains(["cart", "pricing", "stock", "web"])'; }
part_16b() {
  local id; mock_finding shop slow-service pricing || return
  id=$(mock_field east shop configmap/findings '{.data.trace-id}')
  mock_jaeger "traces/${id:-none}" | jq -e '.data[0] as $t | [$t.spans[] | select(($t.processes[.processID].serviceName | startswith("pricing")) and .duration > 500000)] | length > 0' >/dev/null || no 'trace-id does not name a trace that shows the slow service'
}
mock_check() {  # usage: mock_check <task number>... or mock_check all; prints one line per part and the score
  local only=" $* " item part task max got=0 total=0 dir
  dir=$(mktemp -d "$MOCK_DIR/out/check.XXXXXX") || return
  (  # a subshell, so that this waits for its own jobs and not for yours
  for item in $MOCK_PARTS; do
    part=${item%:*} task=${part%[ab]}
    [[ $only == ' all ' || $only == *" $task "* ]] || continue
    ( if "part_$part" > "$dir/$part" 2>/dev/null; then : > "$dir/$part.ok"; fi ) </dev/null &
    (( $(jobs -rp | wc -l) < 8 )) || wait -n
  done
  wait
  )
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

</details>

Expected results: `29 parts, 100 points`. Now grade the untouched clusters once. Every part must report `not done`, which proves that the points you get later come from your work.

```bash
mock_check all
```

Expected results: 29 `not done` lines and `Score: 0 of 100`. If a part already reports `done`, or Setup printed `FAILED`, run Cleanup and Setup again.

**Start your timer now.**

### Task 1: Pods That Never Start

**Cluster:** `west` | **Time:** 6 minutes | **Points:** 5

The Deployment `label-printer` in the namespace `intake` has not started a Pod since the node was moved to a new network plugin. Pods that were already running are fine.

- `label-printer` must have one ready Pod with an address from Cilium.
- New Pods on this node must start in the same way.
- Do not change the Deployment.

<details>
<summary>Hint for Task 1</summary>

Start with the events of the stuck Pod. Which component could not do its job, and which file told the runtime to use it? Then look at that directory on the node, and think about which file is read first.

</details>

**Check it yourself:** after the exam, or when you practise without a clock, `mock_check 1` grades this task alone.

<details>
<summary>Solution for Task 1</summary>

```bash
west -n intake describe pod -l app=label-printer | tail -n 4
mock_node west-control-plane ls /etc/cni/net.d/
mock_node west-control-plane mv /etc/cni/net.d/00-old-bridge.conflist /root/
west -n intake rollout status deployment/label-printer --timeout=180s
```

The Pod's events name a plugin type that Cilium does not provide, `old-bridge`. The runtime uses the first configuration file in name order, and a file left over from the old plugin, `00-old-bridge.conflist`, sorts before `05-cilium.conflist`. Pods that already ran kept their network, because the runtime reads this file only when it creates a Pod's sandbox. Restarting Cilium would not have helped: this installation leaves other plugins' files alone. Moving the file away, and not deleting it, keeps a way back.

</details>

### Task 2: A Second Interface Without Enough Addresses

**Cluster:** `east` | **Time:** 7 minutes | **Points:** 5 (a: 3, b: 2)

The Deployment `recorder` in the namespace `camera` attaches its Pods to the network `storage-net`. All three replicas run on the worker, and one of them does not start.

- **a.** All three `recorder` Pods must be ready, each with its own `net1` address in `192.168.77.0/24`. Use only addresses from `.10` to `.50`. Keep three replicas.
- **b.** Create the ConfigMap `ipam-report` in `camera`. Its key `east-worker` must hold the Pod CIDR from which Cilium allocates addresses on the node `east-worker`.

<details>
<summary>Hint for Task 2</summary>

For part a, read the events of the waiting Pod to the end of the line. For part b, two different objects show a range for each node. Ask which of them Cilium's own address management writes.

</details>

**Check it yourself:** after the exam, or when you practise without a clock, `mock_check 2` grades this task alone.

<details>
<summary>Solution for Task 2</summary>

```bash
east -n camera get events --field-selector reason=FailedCreatePodSandBox --sort-by=.lastTimestamp -o jsonpath='{.items[-1:].message}{"\n"}'
east -n camera patch network-attachment-definition storage-net --type=merge -p '{"spec":{"config":"{\"cniVersion\":\"0.3.1\",\"type\":\"macvlan\",\"master\":\"eth0\",\"mode\":\"bridge\",\"ipam\":{\"type\":\"host-local\",\"ranges\":[[{\"subnet\":\"192.168.77.0/24\",\"rangeStart\":\"192.168.77.10\",\"rangeEnd\":\"192.168.77.50\"}]]}}"}}'
east -n camera rollout status deployment/recorder --timeout=180s
east get ciliumnodes -o custom-columns=NODE:.metadata.name,CILIUM:.spec.ipam.podCIDRs && east get nodes -o custom-columns=NODE:.metadata.name,KUBERNETES:.spec.podCIDR
east -n camera create configmap ipam-report --from-literal=east-worker="$(east get ciliumnode "${MOCK_NAME:?run the Setup blocks first}-east-worker" -o jsonpath='{.spec.ipam.podCIDRs[0]}')"
```

The event says `no IP addresses available in range set`: `rangeStart` and `rangeEnd` allow two addresses for three Pods. The attachment definition is read when a Pod's network is created. The waiting Pod therefore picks up the new range on its next attempt, and the running Pods keep their addresses.

Part b has a trap. `Node.spec.podCIDR` shows a range that Kubernetes assigned, but this Cilium installation has its own address pool and records each node's share in the `CiliumNode` object. The two differ, and only the second one is in use.

</details>

### Task 3: One Node Cannot Reach the Archive

**Cluster:** `east` | **Time:** 9 minutes | **Points:** 5 (a: 3, b: 2)

The Deployment `collector` in the namespace `uplink` runs on the worker. It must download from a server outside the cluster, which the Service `archive` in the same namespace points to. Every attempt fails.

- **a.** From the `collector` Pod, `http://archive.uplink:8080/hostname` must answer with status 200. `collector` must stay on `east-worker` and keep its own Pod address. Do not change the Service or its EndpointSlice.
- **b.** The archive's owner wants to know which address to allow. Capture `collector`'s request on the worker's interface `eth0`, and create the ConfigMap `capture` in `uplink`. Its key `source` must hold the source address that the packets carry there.

The Pod `node-tools` in `uplink` runs in the worker's own network and has `tcpdump`.

<details>
<summary>Hint for Task 3</summary>

Run the request and read the error, fix that layer, and run it again: the second error is a different one. For the second fault, ask both nodes the same question about the archive's address and compare the answers. For part b, start the capture first, limit it to a few packets, and then send the request.

</details>

**Check it yourself:** after the exam, or when you practise without a clock, `mock_check 3` grades this task alone.

<details>
<summary>Solution for Task 3</summary>

```bash
east -n uplink exec deploy/collector -- cat /etc/resolv.conf
east -n uplink patch deployment collector --type=merge -p '{"spec":{"template":{"spec":{"dnsPolicy":"ClusterFirst"}}}}'
east -n uplink rollout status deployment/collector --timeout=180s
mock_archive=$(east -n uplink get endpointslices -l kubernetes.io/service-name=archive -o jsonpath='{.items[0].endpoints[0].addresses[0]}') && echo "archive: $mock_archive"
mock_node east-control-plane ip route get "$mock_archive"
mock_node east-worker ip route get "$mock_archive" || echo "the worker has no usable route"
mock_node east-worker ip route show type blackhole
mock_node east-worker ip route del blackhole "$mock_archive"
east -n uplink exec node-tools -- timeout 30 tcpdump -nn -l -c 2 -i eth0 "tcp port 8080 and dst host $mock_archive" > "${MOCK_DIR:?run the Setup blocks first}/files/capture.txt" 2>&1 &
mock_capture=$!
mock_wait 20 'tcpdump is listening' grep -q 'listening on' "$MOCK_DIR/files/capture.txt"
east -n uplink get pods -l app=collector -o wide && east -n uplink exec deploy/collector -- curl -s --max-time 5 http://archive.uplink:8080/hostname && echo
wait "$mock_capture"; cat "$MOCK_DIR/files/capture.txt"
mock_source=$(sed -n 's/.* IP \([0-9]*\.[0-9]*\.[0-9]*\.[0-9]*\)\.[0-9]* > .*/\1/p' "$MOCK_DIR/files/capture.txt" | head -n 1) && echo "source on the wire: $mock_source"
east -n uplink create configmap capture --from-literal=source="${mock_source:?the capture shows no packet}"
```

Two layers are broken, one behind the other. The first error is about the name: with `dnsPolicy: Default` the Pod uses the node's resolver, which knows nothing about Services. After that fix the error changes to a connection that never opens. The Service's only endpoint is an address outside the cluster, so ask each node how it would get there. The control-plane node has a normal route. The worker answers with an error, because somebody added a `blackhole` route for exactly this address.

`ip route get <address>` is the fastest question to ask a node: it shows the decision, not the whole table.

Part b shows why a capture beats a guess. The Pod has an address of its own, but on `eth0` the packets carry the worker's address, because the node masquerades traffic that leaves the cluster. An allow list with the Pod's address would never match. The filter names the port and the destination, and `-c 2` ends the capture after two packets.

</details>

### Task 4: An Invoice Service and a New Proxy Mode

**Cluster:** `west` | **Time:** 7 minutes | **Points:** 6 (a: 3, b: 3)

- **a.** Clients in the namespace `billing` get no answer from the Service `invoices`. From the Pod `caller`, `http://invoices.billing/hostname` must reach the `invoices` Pods. Both Pods must be endpoints, and one client must stay on the same Pod for 600 seconds. Do not change the Deployment.
- **b.** kube-proxy on this cluster must run in `nftables` mode.

<details>
<summary>Hint for Task 4</summary>

For part a, put three things side by side: what the Service selects, what the Pods are labelled, and where the container listens. For part b, find where kube-proxy keeps its configuration, and ask yourself when it reads it.

</details>

**Check it yourself:** after the exam, or when you practise without a clock, `mock_check 4` grades this task alone.

<details>
<summary>Solution for Task 4</summary>

```bash
west -n billing get service invoices -o jsonpath='{.spec.selector} {.spec.ports}{"\n"}' && west -n billing get pods --show-labels
west -n billing patch service invoices --type=merge -p '{"spec":{"selector":{"app":"invoices"},"ports":[{"name":"http","port":80,"targetPort":8080}],"sessionAffinity":"ClientIP","sessionAffinityConfig":{"clientIP":{"timeoutSeconds":600}}}}'
west -n kube-system get configmap kube-proxy -o yaml | sed 's/^    mode: iptables$/    mode: nftables/' | west -n kube-system replace -f -
west -n kube-system rollout restart daemonset/kube-proxy && west -n kube-system rollout status daemonset/kube-proxy --timeout=180s
mock_wait 60 'kube-proxy answers in nftables mode' eval '[[ $(mock_node west-control-plane curl -s http://127.0.0.1:10249/proxyMode) == nftables ]]'
```

Compare three things: the Service's selector, the Pods' labels and the port the containers listen on. The selector says `invoice`, the Pods say `invoices`, and the target port is 80 while the server listens on 8080. Fixing only the selector gives the Service endpoints and still no answer.

For part b, the ConfigMap edit changes nothing until kube-proxy restarts, because it reads its configuration at start. The mode it reports on port 10249 of the node is the proof. Do not use `caller`'s requests as the proof: on this cluster Cilium translates a Pod's connections to a ClusterIP before kube-proxy's rules see them, as [Module 1.1](/k8s/ckne/part1-core-service-operations/module-1.1-cni-ipam-multus-and-packet-triage/) shows.

</details>

### Task 5: Two Names That CoreDNS Must Learn

**Cluster:** `west` | **Time:** 7 minutes | **Points:** 6 (a: 3, b: 3)

A company DNS server runs behind the Service `corp-dns` in the namespace `corp`. Change the cluster's CoreDNS so that every replica does the following:

- **a.** It sends queries for `corp.internal` to the company DNS server. `wiki.corp.internal` must resolve to `10.99.0.42`, and cluster names must still resolve.
- **b.** It answers `db.legacy.example` with the address of the Service `postgres` in the namespace `data`.

The Pod `caller` in `billing` has `dig`. Quick reference: CoreDNS's [forward](https://coredns.io/plugins/forward/) and [rewrite](https://coredns.io/plugins/rewrite/) plugins.

:::caution
If you have not solved Task 1 yet, do not restart CoreDNS: no new Pod can start on this node. A restart is not needed here.
:::

<details>
<summary>Hint for Task 5</summary>

Both changes belong in CoreDNS's configuration file. One needs a server block of its own, the other a plugin inside the main block. Kubernetes' page on customizing DNS and the two plugin pages have the forms. Give the change time to arrive before you judge it.

</details>

**Check it yourself:** after the exam, or when you practise without a clock, `mock_check 5` grades this task alone.

<details>
<summary>Solution for Task 5</summary>

```bash
west -n kube-system get configmap coredns -o jsonpath='{.data.Corefile}' > "${MOCK_DIR:?run the Setup blocks first}/files/Corefile.orig"
mock_corp=$(west -n corp get service corp-dns -o jsonpath='{.spec.clusterIP}') && echo "company DNS server: $mock_corp"
{ sed 's/^\( *\)kubernetes cluster\.local.*/\1rewrite name exact db.legacy.example postgres.data.svc.cluster.local\n&/' "$MOCK_DIR/files/Corefile.orig"
  printf '%s\n' 'corp.internal:53 {' '    errors' '    cache 30' "    forward . ${mock_corp:?no address for the company DNS server}" '}'; } > "$MOCK_DIR/files/Corefile.new"
diff "$MOCK_DIR/files/Corefile.orig" "$MOCK_DIR/files/Corefile.new" || true
west -n kube-system create configmap coredns --from-file=Corefile="$MOCK_DIR/files/Corefile.new" --dry-run=client -o yaml | west -n kube-system replace -f -
mock_wait 180 'every CoreDNS replica answers both names' eval 'mock_dns wiki.corp.internal 10.99.0.42 && part_5b'
```

A stub domain is its own server block with a `forward` to the Service's address. The old database name needs a `rewrite` inside the main block, before the `kubernetes` plugin answers. Save the original first: a Corefile that does not parse leaves the running replicas on the old version, so a quick query looks fine while the next restart fails.

You do not have to restart CoreDNS. The `reload` plugin notices the change, but it can take a minute or two, because the kubelet has to update the mounted file first. Ask every replica by its own address. The Service would show you only one of them.

</details>

### Task 6: Keep a Bad Version Out of the Service

**Cluster:** `east` | **Time:** 6 minutes | **Points:** 6 (a: 4, b: 2)

In the namespace `web`, the Service `checkout` sends requests to two Deployments. `checkout-next` starts but answers every request with 503, so about half of all requests fail.

- **a.** `http://checkout.web:8080/hostname` must always answer with status 200, tested from the Pod `shopper`. `checkout-next` must keep one replica and its labels, and must return to the Service by itself once it answers correctly. Do not change the Service.
- **b.** When a `checkout-stable` Pod is deleted, it must go on serving for at least 10 seconds before its container is stopped.

<details>
<summary>Hint for Task 6</summary>

For part a, ask what tells a Service that a running Pod cannot serve yet. Then ask what happens to the old Pod if the new one never becomes ready. For part b, look at what Kubernetes can run before it stops a container.

</details>

**Check it yourself:** after the exam, or when you practise without a clock, `mock_check 6` grades this task alone.

<details>
<summary>Solution for Task 6</summary>

```bash
east -n web patch deployment checkout-next --type=json -p '[{"op":"replace","path":"/spec/strategy","value":{"type":"Recreate"}},{"op":"add","path":"/spec/template/spec/containers/0/readinessProbe","value":{"httpGet":{"path":"/hostname","port":8080},"periodSeconds":2}}]'
east -n web patch deployment checkout-stable --type=json -p '[{"op":"replace","path":"/spec/template/spec/terminationGracePeriodSeconds","value":45},{"op":"add","path":"/spec/template/spec/containers/0/lifecycle","value":{"preStop":{"sleep":{"seconds":15}}}}]'
east -n web rollout status deployment/checkout-stable --timeout=180s
mock_wait 180 'only checkout-stable answers' part_6a
east -n web get endpointslices -l kubernetes.io/service-name=checkout -o jsonpath='{range .items[*].endpoints[*]}{.targetRef.name} ready={.conditions.ready}{"\n"}{end}'
```

A readiness probe is what connects "does it work" to "does it get traffic". `/hostname` is a good path to probe because it is what clients call.

The strategy matters here. This Deployment has one replica, and with the default rolling update Kubernetes keeps the old Pod until the new one is ready. The new Pod never becomes ready, so the old Pod, which has no probe, would keep its place and go on failing requests. `Recreate` removes it first.

For part b, the `preStop` sleep holds the container open while the endpoint change spreads. `terminationGracePeriodSeconds` counts the sleep too, so it has to be longer.

</details>

### Task 7: Publish a Shop Through a Shared Gateway

**Cluster:** `east` | **Time:** 7 minutes | **Points:** 7 (a: 3, b: 4)

The Gateway `public` in the namespace `edge` accepts routes only from namespaces that its owner allows. Publish `shop.mock.example` through it:

- **a.** `/` must reach the Service `site` in the namespace `storefront`.
- **b.** `/api` must reach the Service `api` in the namespace `catalog`, with the prefix `/api` removed. `/api/hostname` must arrive as `/hostname`.

Put the route in `storefront`. Do not change the Gateway. The Pod `visitor` in `storefront` can send requests to the Service `public-istio` in `edge`.

<details>
<summary>Hint for Task 7</summary>

Create the route and read its status before you send a request. Two conditions report two different kinds of consent, and each belongs to a different owner.

</details>

**Check it yourself:** after the exam, or when you practise without a clock, `mock_check 7` grades this task alone.

<details>
<summary>Solution for Task 7</summary>

```bash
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
```

Two owners have to agree. The Gateway selects namespaces by the label `edge-access: public`, so `storefront` needs that label before its route is accepted. The Service `api` is in another namespace, so `catalog` needs a `ReferenceGrant` for routes from `storefront`. The route's status reports the two separately, as `Accepted` and `ResolvedRefs`. Without the grant, `/` works and `/api` fails, which is easy to miss if you test only one path.

</details>

### Task 8: Send Chat Requests to the Idle Model Server

**Cluster:** `east` | **Time:** 5 minutes | **Points:** 6 (a: 4, b: 2)

In the namespace `llm`, the route `chat` spreads requests over two model servers, although one of them reports a long queue. An Endpoint Picker and its `InferencePool` named `sim-pool` (API group `inference.networking.k8s.io`) are installed and not used. Quick reference: [InferencePool](https://gateway-api-inference-extension.sigs.k8s.io/api-types/inferencepool/).

- **a.** Requests to `/v1/chat/completions` through the Gateway `inference` must go to the server that the Endpoint Picker chooses. The response header `x-inference-pod` names the server that answered.
- **b.** The route must not end a long answer early. Allow at least 120 seconds for a request, or no limit.

<details>
<summary>Hint for Task 8</summary>

Compare the kind of backend that the route names with the kind you want. When a backend is not a Service, a route needs more than its name. The pool's status shows whether a Gateway uses it.

</details>

**Check it yourself:** after the exam, or when you practise without a clock, `mock_check 8` grades this task alone.

<details>
<summary>Solution for Task 8</summary>

```bash
east -n llm patch httproute chat --type=json -p '[{"op":"replace","path":"/spec/rules/0/backendRefs","value":[{"group":"inference.networking.k8s.io","kind":"InferencePool","name":"sim-pool"}]},{"op":"replace","path":"/spec/rules/0/timeouts/request","value":"0s"}]'
mock_wait 120 'every request reaches the idle server' part_8a
east -n llm get inferencepool sim-pool -o jsonpath='{range .status.parents[*]}{.parentRef.name}:{range .conditions[*]} {.type}={.status}{end}{"\n"}{end}'
```

The route pointed at a plain Service, which cannot see a model server's queue. A backend that is not a Service must name its `group` and `kind`; without them the gateway looks for a Service called `sim-pool`. Once the route uses the pool, the pool's own status lists the Gateway as a parent, which is the quickest proof that the reference works.

`"0s"` turns the request timeout off in the Gateway API. Removing the field works here as well, because Istio sets no request timeout by default. Another gateway may have a default of its own, so the explicit value travels better. On a real system you would then add an idle timeout, so that a stuck stream still ends.

</details>

### Task 9: Control Both Edges of the Cluster

**Cluster:** `east` | **Time:** 10 minutes | **Points:** 8 (a: 4, b: 4)

- **a.** An outside router has a BGP session with both nodes, but it has no route to the Service `telemetry` in the namespace `ingest`. The router must learn the Service's external address **from the worker only**, where the `telemetry` Pod runs, and the Pod must see the real client address. Do not change the BGP objects.
- **b.** The partner server accepts only the address of the node where the Istio egress gateway runs. Requests from the Pod `courier` in the namespace `outbound` to `http://partner.example:8080` must leave through that gateway. The `ServiceEntry`, the Istio `Gateway` named `partner-egress` in `istio-system` and the `DestinationRule` with the subset `partner` exist. Add what is missing.

To look at the router, run `docker exec "$MOCK_NAME-router" vtysh -c 'show bgp ipv4 unicast'`. For part b, `courier` needs `--resolve "partner.example:8080:$MOCK_PARTNER_IP"`, because no DNS server knows the name.

<details>
<summary>Hint for Task 9</summary>

Part a: the session is up, so ask which Services the advertisement selects. Then ask why a node without the Pod would announce the address. Part b: a request through an egress gateway takes two legs, and each leg needs its own rule. Istio's egress gateway page has the pattern.

</details>

**Check it yourself:** after the exam, or when you practise without a clock, `mock_check 9` grades this task alone.

<details>
<summary>Solution for Task 9</summary>

```bash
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
```

Part a: the session is `established`, so look at what is offered over it. The advertisement selects Services with the label `expose: bgp`, and `telemetry` does not have it. The label alone gives the router two next hops. `externalTrafficPolicy: Local` does the rest: only a node with a ready Pod announces the address, and nothing rewrites the client's address on the way.

Part b: the missing object is a `VirtualService` with one rule for each leg. The first applies in the client's sidecar (`mesh`) and sends the request to the gateway. The second applies in the gateway and sends it to the partner. If you leave out the second rule, requests reach the gateway and stop there.

</details>

### Task 10: Use a Service in the Other Cluster

**Clusters:** `east` and `west` | **Time:** 5 minutes | **Points:** 6 (a: 3, b: 3)

Cilium Cluster Mesh connects the two clusters. Both have a namespace `inventory`.

- **a.** The Service `stock` has Pods only in `west`. From the Pod `buyer` in `east`, `http://stock.inventory:8080/hostname` must answer.
- **b.** The Service `prices` has Pods in both clusters. Share it between them, and make clients in `east` use the Pods in `east` as long as one is available.

Do not create or scale any workload.

<details>
<summary>Hint for Task 10</summary>

Cilium decides this with annotations on the Service, and its Cluster Mesh pages list them. Ask for each annotation in which cluster it has an effect.

</details>

**Check it yourself:** after the exam, or when you practise without a clock, `mock_check 10` grades this task alone.

<details>
<summary>Solution for Task 10</summary>

```bash
for mock_c in east west; do mock_kubectl "$mock_c" -n inventory annotate service stock prices service.cilium.io/global=true; done
east -n inventory annotate service prices service.cilium.io/affinity=local
mock_wait 120 'stock answers from west and prices from east' eval 'part_10a && part_10b'
```

Cluster Mesh joins Services that have the same name and namespace, but only when they carry the annotation `service.cilium.io/global: "true"`. A cluster shares its Pods only if its own copy has the annotation, so both sides need it. `service.cilium.io/affinity: local` then prefers local Pods and falls back to the other cluster when none is left. It belongs on the Service in `east`, because that is where the choice is made.

</details>

### Task 11: Close a Payment Service

**Cluster:** `east` | **Time:** 7 minutes | **Points:** 6 (a: 4, b: 2)

In the namespace `payments`, any Pod can call `balance`, and `balance` can call anything. Restrict the Pod labelled `app: balance`:

- **a.** Only Pods labelled `app: frontend` may call it, only on port 8080, and only with `GET /hostname`.
- **b.** It may open connections only to the Pod labelled `app: db` on port 8080, and to the cluster's DNS.

<details>
<summary>Hint for Task 11</summary>

Decide first which kind of policy can read an HTTP method. Then remember what happens to all other traffic in a direction as soon as a policy covers that direction. Which lookup does the Pod need before it can call `db` by name?

</details>

**Check it yourself:** after the exam, or when you practise without a clock, `mock_check 11` grades this task alone.

<details>
<summary>Solution for Task 11</summary>

```bash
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
```

A native `NetworkPolicy` stops at ports. A rule about a method and a path needs a `CiliumNetworkPolicy`. One policy covers both directions: as soon as it has an `egress` section, everything that the section does not list is denied, DNS included. A missing DNS rule is the usual reason why a correct-looking egress policy breaks names.

If you also add a plain allow rule for the same clients and port, the HTTP rule loses its effect, because allow rules add up.

</details>

### Task 12: Encrypt Between Nodes and Between Pods

**Clusters:** `east` and `west` | **Time:** 8 minutes | **Points:** 7 (a: 4, b: 3)

- **a.** Cilium must encrypt Pod traffic between nodes with WireGuard. The clusters are meshed, and Cilium does not support a mesh where only some clusters encrypt, so enable it in both. Keep all other settings of the Helm release `cilium` (chart version 1.20.6, repository `https://helm.cilium.io/`). <!-- exam-version-literal: example 1.20 -->
- **b.** In `east`, the Pod `vault` in the namespace `vault` still accepts unencrypted requests. Workloads in this namespace must accept only mutual TLS. The Pod `teller` must still reach it, and the Pod `outsider` in `legacy`, which has no sidecar, must not.

<details>
<summary>Hint for Task 12</summary>

Part a: a Helm upgrade can keep the values that are already set. After it, ask whether the running agents know about the change. Part b: Istio has one resource that says whether a workload accepts plaintext.

</details>

**Check it yourself:** after the exam, or when you practise without a clock, `mock_check 12` grades this task alone.

<details>
<summary>Solution for Task 12</summary>

```bash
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
```

`--reuse-values` keeps what the release already has. Without it, the upgrade would fall back to the chart's defaults and could take the network down. The agents read the new setting only when they start, so restart them. Each agent should then count two peers: every other node in both clusters.

The two parts protect different paths. WireGuard encrypts between nodes and knows nothing about workloads. Two Pods on one node exchange traffic that never leaves it. `STRICT` mutual TLS works between the Pods' sidecars wherever they run, and it also refuses a client that has no identity.

</details>

### Task 13: Give the Portal a Certificate

**Cluster:** `east` | **Time:** 7 minutes | **Points:** 6

The Gateway `portal` in the namespace `portal` should serve `https://portal.mock.example`, but its listener has no usable certificate. The platform team keeps all certificates in the namespace `certs`.

- The listener must serve a certificate for `portal.mock.example`, issued by the cert-manager `ClusterIssuer` named `mock-ca` (API group `cert-manager.io/v1`).
- Do not change the Gateway or the route.

The Pod `browser` in `portal` has the CA certificate at `/mock-ca/ca.crt`. Quick reference: cert-manager's [Certificate](https://cert-manager.io/docs/usage/certificate/).

<details>
<summary>Hint for Task 13</summary>

Read the listener's status and the reference in its `certificateRefs`. Two things are missing in the namespace it points to: the object itself, and the permission to use it from outside.

</details>

**Check it yourself:** after the exam, or when you practise without a clock, `mock_check 13` grades this task alone.

<details>
<summary>Solution for Task 13</summary>

```bash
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
```

Read the listener: it refers to a Secret named `portal-tls` in the namespace `certs`. Two things are missing. The Secret does not exist, so request it with a `Certificate` in `certs`. And the reference crosses a namespace, so the owner of `certs` has to allow it with a `ReferenceGrant`. The grant names a `Gateway` as the source and a `Secret` as the target. A grant for an `HTTPRoute` would not help here.

</details>

### Task 14: Let Accounting In, and Nobody Else

**Cluster:** `east` | **Time:** 5 minutes | **Points:** 6

In the namespace `ledger`, every request to the Service `ledger` is refused with 403.

- The workload that runs as the ServiceAccount `accounting` may send `GET` requests.
- It may not use other methods, and no other workload may call the service.

Test from the Pods `accounting` and `reporting`.

<details>
<summary>Hint for Task 14</summary>

The answer comes from a policy, so read the one that selects `ledger` word by word, and compare it with the list of ServiceAccounts.

</details>

**Check it yourself:** after the exam, or when you practise without a clock, `mock_check 14` grades this task alone.

<details>
<summary>Solution for Task 14</summary>

```bash
east -n ledger get authorizationpolicy ledger-readers -o jsonpath='{.spec.rules}{"\n"}' && east -n ledger get serviceaccounts
east -n ledger patch authorizationpolicy ledger-readers --type=merge -p '{"spec":{"rules":[{"from":[{"source":{"principals":["cluster.local/ns/ledger/sa/accounting"]}}],"to":[{"operation":{"methods":["GET"]}}]}]}}'
mock_wait 90 'only accounting may read the ledger' part_14a
```

A 403 with the text `RBAC: access denied` comes from the server's sidecar, so the network path works and a policy decided. The policy allows a principal with a spelling mistake, `acounting`. Nothing matches it, and once an `ALLOW` policy selects a workload, everything that matches no rule is refused. The name of a principal is the workload's identity from its certificate: trust domain, namespace and ServiceAccount.

Deleting the policy would also have ended the errors, and it would have opened the service to everybody.

</details>

### Task 15: Who Is Being Refused, and Who Asks for a Wrong Name?

**Cluster:** `east` | **Time:** 7 minutes | **Points:** 7 (a: 4, b: 3)

Three workloads in the namespace `depot` call a warehouse service: `scanner`, `forklift` and `planner`. Two of them never get an answer. Nobody may change the workloads or the policies today. Report what you find in a ConfigMap named `findings` in `depot`:

- **a.** `blocked-client`: the name of the Deployment whose connections a network policy drops.
- **b.** `missing-name-client`: the name of the Deployment that asks DNS for a name that does not exist, and `missing-name`: that full name, without the dot at the end.

Prometheus runs as the Service `prometheus` in `monitoring` (port 9090) and collects Hubble's metrics. Each Cilium agent has the `hubble` command.

<details>
<summary>Hint for Task 15</summary>

Part a: Hubble counts dropped packets with labels for the source. Part b: it also counts DNS answers, with a label for the result. If you prefer single records to counters, use `hubble observe` in the agent on the right node.

</details>

**Check it yourself:** after the exam, or when you practise without a clock, `mock_check 15` grades this task alone.

<details>
<summary>Solution for Task 15</summary>

```bash
mock_prom() { east get --raw "/api/v1/namespaces/monitoring/services/prometheus:9090/proxy/api/v1/query?query=$(jq -rn --arg q "$1" '$q | @uri')" | jq -r '.data.result[] | "\(.value[1]) \(.metric)"'; }
mock_prom 'sort_desc(sum by (source_app, destination_app, reason) (rate(hubble_drop_total{destination_namespace="depot"}[2m])))'
mock_prom 'count by (destination_app, rcode) (rate(hubble_dns_responses_total{destination_namespace="depot"}[2m]) > 0)'
mock_prom 'sum by (destination_app, query, rcode) (rate(hubble_dns_responses_total{destination_namespace="depot", destination_app="planner"}[2m]))'
for mock_pod in $(east -n kube-system get pods -l k8s-app=cilium -o name); do
  east -n kube-system exec "$mock_pod" -c cilium-agent -- hubble observe --namespace depot --verdict DROPPED --last 3
  east -n kube-system exec "$mock_pod" -c cilium-agent -- hubble observe --namespace depot --protocol dns --last 60 | grep -m 2 warehose || true
done
east -n depot create configmap findings --from-literal=blocked-client=forklift --from-literal=missing-name-client=planner --from-literal=missing-name=warehose.depot.svc.cluster.local
```

Start with the metric that already has the answer. `hubble_drop_total`, grouped by source and destination, shows that `forklift` is dropped on its way to `warehouse`, and the label `reason` says that a policy did it. The flow log then confirms one packet, with source, destination and port. For the name, `hubble_dns_responses_total` has a label `rcode`. `scanner` and `forklift` get `No Error`, and `planner` gets only `Non-Existent Domain`. Its query shows why: `warehose`, not `warehouse`. These callers use full names with a dot at the end, so each lookup is one query. With a short name, the resolver tries search domains first, and healthy workloads collect `Non-Existent Domain` answers too. Then look for the workload that never gets a `No Error`.

Hubble has these DNS records only because a policy in `depot` sends the callers' DNS traffic through Cilium's DNS proxy. Without a policy that has DNS rules, the metric is empty, and CoreDNS's own log would be the next place to look.

A Hubble agent sees only the traffic of its own node, so ask each agent, or use Hubble Relay.

</details>

### Task 16: Find the Slow Service

**Cluster:** `east` | **Time:** 9 minutes | **Points:** 8 (a: 4, b: 4)

In the namespace `shop`, `web` calls `cart`, and `cart` calls `stock` and `pricing`. Answers take almost a second. The mesh has a tracing provider named `jaeger`, but no traces arrive.

- **a.** Turn on tracing for the namespace `shop`, so that every request is recorded.
- **b.** Create the ConfigMap `findings` in `shop`. `slow-service` must name the service that spends the time, and `trace-id` must hold the ID of a trace that shows it.

The Pod `tester` can call `http://web.shop:8080/`. Jaeger runs as the Service `jaeger` in `monitoring`, port 16686.

<details>
<summary>Hint for Task 16</summary>

Istio configures tracing per namespace with a `Telemetry` resource. When you read a trace, a long span is only the cause if no span below it explains the time.

</details>

**Check it yourself:** after the exam, or when you practise without a clock, `mock_check 16` grades this task alone.

<details>
<summary>Solution for Task 16</summary>

```bash
east -n shop apply -f - <<'EOF'
apiVersion: telemetry.istio.io/v1
kind: Telemetry
metadata: {name: tracing}
spec: {tracing: [{providers: [{name: jaeger}], randomSamplingPercentage: 100}]}
EOF
for mock_try in {1..40}; do  # the proxies need a moment to learn the new setting
  east -n shop exec tester -- curl -s -o /dev/null http://web.shop:8080/; sleep 3
  [[ $(mock_summaries "$(date -u -d '-2 minutes' +%FT%TZ)" | jq '.summaries | length' 2>/dev/null) -ge 3 ]] && break
done
mock_summaries "$(date -u -d '-2 minutes' +%FT%TZ)" | jq -c '.summaries[-3:][] | {traceId, spanCount, services: [.services[].name]}'
mock_wait 120 'new requests produce complete traces' part_16a
mock_trace=$(printf '%016x%016x' "$((RANDOM * RANDOM + 1))" "$((RANDOM * RANDOM + 1))") && echo "trace: $mock_trace"
east -n shop exec tester -- curl -s -H "traceparent: 00-$mock_trace-00f067aa0ba902b7-01" http://web.shop:8080/; echo
mock_wait 60 'the trace is stored' mock_traced "$mock_trace"
mock_jaeger "traces/$mock_trace" | jq -r '.data[0] as $t | $t.spans | sort_by(.startTime)[] | "\(.duration / 1000 | round) ms  \($t.processes[.processID].serviceName)  \(.operationName)"'
east -n shop create configmap findings --from-literal=slow-service=pricing --from-literal=trace-id="$mock_trace"
```

A `Telemetry` resource in the namespace chooses the provider and the sampling rate. The mesh configuration only defines the provider; it does not use it by itself.

Then send one request with a trace ID that you choose, so that you do not have to search for it. The spans of `web` and `cart` are long as well, because they wait for the calls below them. Look for the longest span that has no long child: `pricing`.

</details>

### Grade Your Exam

**Stop your timer, then run the checker.**

```bash
mock_check all
```

Each line names one part and, if it is not done, what the checker found. Read that before you open the solution: it often tells you which half of the task you missed. The block ends with an error status unless you have all 100 points; that is expected.

| Your score | What to do next |
|---|---|
| 85 or more | Repeat once after a few days, and aim for the same score in 100 minutes |
| 67 to 84 | Above the bar with little room. Study the two domains where you lost most, then repeat |
| 40 to 66 | Work through the modules behind the tasks you missed before you repeat the mock |
| Below 40 | Go back to Parts 1 and 2. Take the tasks one at a time, without a clock |

| Tasks | If you lost points here, study |
|---|---|
| 1, 2, 3 | [Module 1.1](/k8s/ckne/part1-core-service-operations/module-1.1-cni-ipam-multus-and-packet-triage/) |
| 4, 5, 6, 7 | [Module 1.2](/k8s/ckne/part1-core-service-operations/module-1.2-kube-proxy-coredns-endpoints-and-gateway-api/) |
| 8 | [Module 2.1](/k8s/ckne/part2-advanced-traffic/module-2.1-optimizing-llm-traffic/) |
| 9 | [Module 2.2](/k8s/ckne/part2-advanced-traffic/module-2.2-external-routing-and-egress-gateways/) |
| 10 | [Module 2.3](/k8s/ckne/part2-advanced-traffic/module-2.3-cross-cluster-discovery-and-load-balancing/) |
| 11, 12, 13, 14 | [Module 3.1](/k8s/ckne/part3-security-observability-mock/module-3.1-gateway-tls-encryption-and-pod-authn-authz/) |
| 15, 16 | Module 3.2: Network Observability: Metrics, End-to-End Tracing & Traffic Auditing (not published yet). Until then, use the lessons that the [study map](/k8s/ckne/#domain-5-observability-15) lists |

### Success Criteria

- [ ] You set a timer and stopped at 120 minutes.
- [ ] You checked each task yourself before you used `mock_check`.
- [ ] Your score is at least 67 of 100.
- [ ] For every part you missed, you can say which evidence would have shown you the fault.
- [ ] After reading the solutions, you can repeat each missed task without them.

### Reset Between Attempts

The faults are part of Setup, so the way to a clean second attempt is to run Cleanup and then Setup again. Do not try to undo your changes by hand: one forgotten object can solve or break a task. Docker keeps the node image, so that part is not downloaded again; the images inside the clusters are.

### Cleanup

Cleanup removes the two clusters, the three containers and the private directory of this run. It refuses to run if the shell has no mock exam, or if Docker now answers from another daemon than Setup used. It never touches other clusters or your own kubeconfig.

```bash
mock_cleanup() {
  local cluster daemon listed name
  [[ ${MOCK_DIR:-} =~ ^/tmp/ckne-mock\.[[:alnum:]]{8}$ && -f $MOCK_DIR/env &&
    ${MOCK_NAME:-} == "ckne-mock-$(printf %s "${MOCK_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]] || {
    echo 'This shell has no mock exam; nothing removed.' >&2; return 1; }
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $daemon || $daemon != "$MOCK_DOCKER_ID" ]]; then
    echo 'Docker is not answering from the daemon Setup used; nothing removed.' >&2; return 1
  fi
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

Expected results: kind deletes two clusters, then `Removed both clusters, the three containers and /tmp/ckne-mock....`. If you closed the terminal, load the helpers again with `source /tmp/ckne-mock.<suffix>/mock.sh` and run the block; `ls -d /tmp/ckne-mock.*` lists the directories. If Setup failed before it printed `MOCK_NAME`, nothing was created outside that directory.

## Sources

All sources were checked on 2026-12-22. Results come from hosted runs of this mock through the repository's lab harness. The proof, `scripts/labs/proofs/ckne-3.3-mock-exam-checks.json`, runs every block of this page, and for each task it requires the check to fail before the solution and to pass after it.

- [Linux Foundation: Important Instructions: CKNE](https://docs.linuxfoundation.org/tc-docs/certification/important-instructions-ckne) — "The exams consist of 15-20 performance-based tasks."; "Candidates have 2 hours to complete the CKNE exam."; the Kubernetes version of the exam environment.
- [Linux Foundation: Frequently Asked Questions: CKNE](https://docs.linuxfoundation.org/tc-docs/certification/frequently-asked-questions-ckne) — "a score of 67% or above must be earned to pass"; "exams are scored automatically".
- [CNCF CKNE curriculum](https://github.com/cncf/curriculum/blob/main/ckne/README.md) — the five domains, their weights and the 22 competencies.
- [Cilium: Global Services](https://docs.cilium.io/en/stable/network/clustermesh/global-services/) and [Service Affinity](https://docs.cilium.io/en/stable/network/clustermesh/affinity/) — the same name and namespace with `service.cilium.io/global: "true"` in each cluster; `local` affinity uses remote endpoints only when no local backend is available.
- [Cilium: Egress Gateway, v1.20.6](https://github.com/cilium/cilium/blob/v1.20.6/Documentation/network/egress-gateway/egress-gateway.rst) — "Egress gateway is not compatible with the Cluster Mesh feature." <!-- exam-version-literal: example 1.20 -->
- [Cilium: WireGuard, v1.20.6](https://github.com/cilium/cilium/blob/v1.20.6/Documentation/security/network/encryption-wireguard.rst) — all clusters of a mesh must have WireGuard enabled, "mixed mode is currently not supported"; packets to the same node are not encrypted. <!-- exam-version-literal: example 1.20 -->
- [Cilium: BGP Control Plane configuration, v1.20.6](https://github.com/cilium/cilium/blob/v1.20.6/Documentation/network/bgp-control-plane/bgp-control-plane-configuration.rst) — with `externalTrafficPolicy: Local`, the advertisement stops on a node that has no local endpoint. <!-- exam-version-literal: example 1.20 -->
- [Cilium: Layer 7 policies](https://docs.cilium.io/en/stable/security/policy/layer7/) and [Policy introduction](https://docs.cilium.io/en/stable/security/policy/intro/) — HTTP rules have no effect beside a similar layer 4 rule; default deny applies per direction.
- [Cilium Helm values, v1.20.6](https://github.com/cilium/cilium/blob/v1.20.6/install/kubernetes/cilium/values.yaml) — `cni.exclusive` renames other plugins' configuration files unless it is off, as in this lab; `tls.ca`. <!-- exam-version-literal: example 1.20 -->
- [containerd go-cni](https://github.com/containerd/go-cni/blob/main/opts.go) — the runtime sorts the network configuration files by name and uses the first one.
- [Kubernetes: Virtual IPs and Service Proxies](https://kubernetes.io/docs/reference/networking/virtual-ips/) — the nftables mode requires kernel 5.13 or later. kube-proxy source, v1.37.0: [`server.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-proxy/app/server.go) serves `/proxyMode`, on port 10249 by default ([`ports.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/cluster/ports/ports.go)). <!-- exam-version-literal: example 1.37 -->
- [Kubernetes: Customizing DNS Service](https://kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/) — stub domains with the `forward` plugin; "allow two minutes for your changes to take effect". CoreDNS: [reload](https://coredns.io/plugins/reload/) — automatic reload of a changed Corefile; [rewrite](https://coredns.io/plugins/rewrite/) — `rewrite name exact`.
- [Kubernetes: Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) — with `Recreate`, "All existing Pods are killed before new ones are created". [Container lifecycle hooks](https://kubernetes.io/docs/concepts/containers/container-lifecycle-hooks/) — the grace period includes the time of the `preStop` hook.
- Gateway API source, v1.7.1: [`httproute_types.go`](https://github.com/kubernetes-sigs/gateway-api/blob/v1.7.1/apis/v1/httproute_types.go) — a timeout of `"0s"` should disable the timeout; [`referencegrant_types.go`](https://github.com/kubernetes-sigs/gateway-api/blob/v1.7.1/apis/v1/referencegrant_types.go) — cross-namespace references are allowed from the namespace that is referred to. [GEP-1364](https://gateway-api.sigs.k8s.io/geps/gep-1364/) — `ResolvedRefs` `False` with the reason `RefNotPermitted`. <!-- exam-version-literal: example 1.7 -->
- [Istio: VirtualService reference](https://istio.io/latest/docs/reference/config/networking/virtual-service/) — "Timeout for HTTP requests, default is disabled."
- [Istio: Security concepts](https://istio.io/latest/docs/concepts/security/) — `STRICT`: "Workloads only accept mutual TLS traffic."; requests that match no `ALLOW` policy are denied when one exists.
- [Istio: Telemetry reference](https://istio.io/latest/docs/reference/config/telemetry/) — tracing providers and `randomSamplingPercentage`, "if no prior sampling decision has been made". [Egress gateways](https://istio.io/latest/docs/tasks/traffic-management/egress/egress-gateway/) — exit points from the mesh.
- [KubeDojo: CKNE lab feasibility report for Modules 2.1 and 2.2](https://github.com/kube-dojo/kube-dojo.github.io/blob/main/docs/content-upgrade/ckne/lab-feasibility-2.1-2.2.md) — Istio as a tested gateway for an `InferencePool`.
- [`docs/pins/kubernetes.yaml`](https://github.com/kube-dojo/kube-dojo.github.io/blob/main/docs/pins/kubernetes.yaml) — the CKNE exam pin and the kind node image.

## Next Module

This is the last module of the track. Return to the [CKNE hub](/k8s/ckne/) to plan your remaining study time by domain, or to [Module 0.1](/k8s/ckne/part0-exam-readiness/module-0.1-exam-strategy-and-environment/) to rehearse the exam's own environment before you book.
