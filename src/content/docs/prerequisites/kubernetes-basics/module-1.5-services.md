---
revision_pending: false
title: "Module 1.5: Services - Stable Networking"
slug: prerequisites/kubernetes-basics/module-1.5-services
sidebar:
  order: 6
lab:
  id: "prereq-k8s-1.5-services"
  url: "https://killercoda.com/kubedojo/scenario/prereq-k8s-1.5-services"
  duration: "25 min"
  difficulty: "beginner"
  environment: "kubernetes"
---
> **Complexity**: `[MEDIUM]` - Design and diagnose a Service.
>
> **Time to Complete**: 70–100 minutes (planning estimate for reading, quiz and local practice).
>
> **Prerequisites**: Complete [Module 1.4: Deployments](../module-1.4-deployments/), especially Pod template labels and rollouts. For local practice, have Bash, kind, kubectl, and a local Docker Engine with access to pull the lab images.

## What You'll Be Able to Do

- **Design** Services that hide Pod IP churn behind stable cluster DNS names and virtual IPs.
- **Compare** ClusterIP, NodePort and LoadBalancer Services for access scope, security, cost and operational fit.
- **Implement** Service manifests with selectors, `port`, numeric and named `targetPort` values, and protocols.
- **Diagnose** Service failures by inspecting Pod labels, Service selectors, EndpointSlices, DNS and the Service-to-Pod port mapping. Interpret an Endpoints listing when an older runbook uses it.

This lesson focuses on the built-in Service API. Ingress and Gateway API handle higher-level routing.

## Why This Module Matters

**Hypothetical scenario.** A checkout app calls the IP address of one payment Pod. During a rollout the Deployment replaces that Pod. The new payment Pod is ready, but checkout is still calling the old address. With a Service name for payments, checkout can keep the same destination while Kubernetes updates the backends.

## The Problem Services Solve

A Deployment manages replaceable Pods. A replacement has its own network identity. A container restart within the same Pod leaves the Pod's identity in place. A Service with a cluster IP gives clients a virtual IP and a DNS name while its selected Pods can change.

```mermaid
flowchart LR
    Client[Checkout client] -->|lookup| DNS[payments.finance]
    DNS -->|A or AAAA answer| VIP[Service cluster IP]
    Client -->|connect to Service port| VIP
    VIP -->|forward to backend port| P1[Ready payment Pod]
    VIP -->|another connection| P2[Another ready payment Pod]
```

Read the two arrows from the client separately. DNS returns the Service address. When the client connects to that address and port, the Service data plane picks a backend for the connection. In a cluster using kube-proxy, the proxy watches Services and EndpointSlices and programs the nodes, for example with iptables or nftables. A networking implementation can supply equivalent Service handling.

A Service selector matches Pod labels. Kubernetes records the matching backends and their readiness in EndpointSlices. Ordinary Service routing uses ready endpoints. An endpoint can be present in a slice with readiness set to false. An HTTP readiness probe can keep a Pod out of normal traffic while it starts.

**Pause and predict.** A single-stack Service selects the Pods of a Deployment that grows from three Pods to ten. How many Service IP addresses does the client configuration need after the scale-out? Explain what actually changes.

<details>
<summary>Check the scale-out prediction</summary>

The client still needs one Service address, normally obtained by resolving its name. The backend set can grow to ten ready Pods. The Service's cluster IP stays in place during the scale-out.

</details>

## Creating Services

A Service selects Pods by label. The Deployment's Pod template is where the workload assigns those labels to new Pods. `kubectl expose deployment` can derive the selector from a Deployment and create a Service. A manifest makes the selector and port mapping visible during review. A Deployment keeps its own selector fixed. Extra Pod template labels can change across revisions and affect a separate Service selector.

This excerpt from the lab Pod template shows the label and named port the Service needs.

```yaml
metadata:
  labels:
    app: web
spec:
  containers:
  - name: nginx
    # Image and readiness probe appear in the complete manifest below.
    ports:
    - name: http
      containerPort: 80
```

Here is the Service for the lab. Its selector matches the workload's `app: web` label. A client calls TCP port 8080. The value `targetPort: http` refers to the port named `http` in a selected Pod. In the lab that name resolves to port 80. A numeric `targetPort: 80` would also work for those Pods.

```yaml
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  type: ClusterIP
  selector:
    app: web
  ports:
  - port: 8080
    targetPort: http
    protocol: TCP
```

**Lesson advice.** Check the selector against the Pod labels and the target port against the workload's listener before applying the manifest.

| Field | What to compare |
| --- | --- |
| `selector` | Every selector key and value must occur on the Pod. Extra Pod labels are allowed. |
| `port` | Clients use this port on the Service. |
| `targetPort` | The backend needs a listener on this number, or a container port with the specified name and a listener on that port. If omitted, it defaults to the Service port. |
| `protocol` | TCP is the default. The Service API also supports UDP and SCTP. A UDP listener needs UDP traffic and a UDP-capable client. |

**Pause and predict.** Stable and preview Pods both carry `app: web`. Only stable Pods also carry `track: stable`. Which labels should a Service select if preview traffic must stay separate?

<details>
<summary>Check which Pods match</summary>

Use both `app: web` and `track: stable` for that Service. Each required pair must match. A selector with only the first pair would also select the preview Pods.

</details>

## Service Types Trade-off Comparison

Each exposure type gives callers a different way to reach the workload. The table describes Services with a cluster IP. Headless Services and ExternalName are separate discovery cases.

| Type | Client entry point | Operational trade-off |
| --- | --- | --- |
| **ClusterIP** | Service DNS name or cluster IP from inside the cluster | The default type. It adds no node-port or provider load-balancer entry point. Any caller already able to reach it can attempt a connection. |
| **NodePort** | Reachable node address and allocated port | Kubernetes exposes the port on nodes as well as a cluster IP. Reachability depends on node addresses, routing and firewall rules. The default NodePort range is 30000–32767 and can be configured. |
| **LoadBalancer** | Address or hostname provisioned by a load-balancer integration | The integration controls the external path and may create billable infrastructure. A Service can wait for an address if no suitable controller provisions it. Source restrictions and billing depend on the provider. |

**Lesson advice.** For checkout Pods calling payments, choose ClusterIP and configure Kubernetes NetworkPolicy and application authorization when access must be restricted. For a separately managed load balancer that forwards to worker addresses, consider NodePort and restrict which sources can reach the nodes. For a client that needs a provider-managed address, compare LoadBalancer with a shared HTTP entry point.

A LoadBalancer Service allocates node ports by default. Some integrations send traffic directly to Pods and support setting `spec.allocateLoadBalancerNodePorts` to false. Kubernetes publishes the allocated ingress address or hostname in the Service status. A kind cluster needs a load-balancer integration, such as Cloud Provider KIND, to provision that path.

**Pause and predict.** A load-balancer implementation routes directly to Pods and supports disabling node-port allocation. What should the Service spec request to avoid allocating node ports?

<details>
<summary>Check the allocation setting</summary>

Set `spec.allocateLoadBalancerNodePorts` to false when creating that LoadBalancer Service. The load-balancer integration supplies the external path, while the Service keeps its cluster IP.

</details>

## Service Discovery and DNS

For a normal Service, the cluster DNS name has the form `service.namespace.svc.cluster-domain` and resolves to its cluster IP. The cluster domain is configurable. The lab uses kind's default `cluster.local` domain.

| Caller | Name to use for the Service named `payments` in `finance` |
| --- | --- |
| Pod in `finance` with the normal cluster search list | `payments` |
| Pod in another namespace with the normal cluster search list | `payments.finance` |
| Client querying cluster DNS without relying on search suffixes | `payments.finance.svc.cluster.local`, for the lab domain |

A short lookup for `payments` can select a Service in the caller's namespace. A normal Service can continue to resolve while all of its ready backends are gone. A lookup checks the name. An application request tests the client path beyond the lookup.

## Selectors, Endpoints, and Port Mapping

An EndpointSlice for a Service carries the `kubernetes.io/service-name` label. A Service can have more than one slice. Slice port lists give the backend port and protocol, and per-endpoint conditions describe readiness. The older Endpoints API stores ready addresses under `addresses` and unready addresses under `notReadyAddresses` in each subset. If an old runbook shows `kubectl get endpoints web`, the `ENDPOINTS` column summarizes the ready address and port pairs. That API is deprecated. The exercise uses EndpointSlices.

Consider this illustrative checkout trace. A request to `payments.finance:80` should reach a payment Pod listening on port 8080. The Service selects `app: payments` and uses `targetPort: 8080`.

| Check | Illustrative result | What it establishes |
| --- | --- | --- |
| Look up `payments.finance` from a client Pod. | The answer is `10.96.40.10`. | The client found the intended Service address if it matches the Service listing. |
| `kubectl get service payments -n finance` and `kubectl describe service payments -n finance` | The table shows `ClusterIP`, `10.96.40.10` and `80/TCP`. The description shows selector `app=payments` and target port `8080/TCP`. | The client port, selector and backend port agree with the intended contract. |
| `kubectl get endpointslices -n finance -l kubernetes.io/service-name=payments -o yaml` | A slice lists address `10.244.0.12`, `ready: true` and TCP port 8080. | The API records a ready backend candidate at that address and port. |
| Request `http://payments.finance:80/health` from the client Pod. | The illustrative application replies with HTTP 200. | The client path through the Service and the application listener worked for that request. |

## Diagnose a Service from First Principles

A request through a Service crosses separate links. The client resolves a name to the Service address. The Service selector chooses Pods by label. Selected Pods appear as endpoints, and ordinary Service routing uses the ready ones. The Service maps its port to a backend port, where a process must listen for the expected protocol. Each check below tests one link. **Lesson advice.** Start at the client and stop at the first link whose evidence disagrees with the contract you intended.

**Lesson advice.** For a normal Service with a cluster IP, follow this order. Each "No" branch names what to check next.

```mermaid
flowchart TD
    Start[Request through the Service fails] --> Q1{Name resolves from the client Pod?}
    Q1 -->|No| F1[Check the queried name, namespace and cluster domain]
    Q1 -->|Yes| Q2{Answer matches the intended cluster IP?}
    Q2 -->|No| F2[Name reached another record, often a same-named Service in the caller's namespace: qualify the name]
    Q2 -->|Yes| Q3{EndpointSlices list endpoints?}
    Q3 -->|No| F3[Compare the Service selector with the Pod labels]
    Q3 -->|Yes| Q4{Endpoints ready?}
    Q4 -->|No| F4[Describe the Pod: readiness probe failures and container state]
    Q4 -->|Yes| Q5{Request to an endpoint address and slice port succeeds?}
    Q5 -->|No| F5[Compare targetPort with the process listener, and check NetworkPolicy]
    Q5 -->|Yes| F6[Check the Service port, protocol, NetworkPolicy and Service proxy]
```

1. **Name to address.** For a normal Service, a lookup from a client Pod returns the Service's `CLUSTER-IP`. A failed lookup can come from the queried name, its namespace, the cluster domain, the Pod's DNS search list or cluster DNS itself. A different address shows that the name did not reach the intended Service; a same-named Service in the caller's namespace is one cause. **Lesson advice.** Look up the exact name the application uses, from a client Pod in the caller's namespace.
2. **Service to Pods.** A Service selects a Pod only when every selector key and value occurs in the Pod's labels. When it selects no Pods, its EndpointSlices list no endpoints, while DNS still resolves the Service. **Lesson advice.** Compare the selector in `kubectl describe service` with `kubectl get pods --show-labels`, then fix the selector or the Pod template labels, not DNS.
3. **Pods to ready endpoints.** Each endpoint carries a `ready` condition, and ordinary Service routing uses ready endpoints. For a Pod, that condition follows the Pod's readiness, and the kubelet records failed probes as Pod events. **Lesson advice.** For endpoints with `ready: false`, read `kubectl describe pod` for probe failures and container state.
4. **Service port to listener.** The slice port is the backend port that the Service's `targetPort` resolves to. A request from a client Pod to an endpoint address on that port bypasses the Service. It fails when no process listens on that port, or when a NetworkPolicy blocks the traffic. **Lesson advice.** Make that direct request, then compare `targetPort` and any named container port with the port the process actually binds.
5. **Service port and protocol.** A Service exposes the ports listed in `spec.ports`, each with its own `protocol`. **Lesson advice.** When a Pod answers directly but the Service address does not, request the Service address on the Service port with the backend's protocol. Check `spec.ports`, the `protocol` and any NetworkPolicy before suspecting the Service proxy.

A `containerPort` entry does not decide reachability. A process listening on the default `0.0.0.0` address inside a container is reachable from the network even when the port is not listed. **Lesson advice.** Compare the slice port with the port the application actually binds, not only with the Pod spec.

**Lesson advice.** When the caller is outside the cluster, check the Service type first. A ClusterIP Service adds no node port or provider load balancer. A NodePort path depends on node addresses, routing and firewall rules. A LoadBalancer that shows `<pending>` under `EXTERNAL-IP` is waiting for an integration to provision an address.

### Worked trace: DNS and endpoints look healthy, but requests fail

**Hypothetical scenario.** Checkout calls `payments.finance:80` and now gets errors. Someone edited the payments Service and removed its `targetPort` line. **Lesson advice.** Follow the links in order and change nothing until the evidence names the broken one.

**Pause and predict.** Before reading the steps, decide which check you would run first and which result would send you to the next link.

| Step | Illustrative evidence | What it rules in or out |
| --- | --- | --- |
| 1. From the checkout Pod, look up `payments.finance`. | The answer is `10.96.40.10`, the cluster IP in the Service listing. | The name, namespace and cluster domain are right. |
| 2. `kubectl describe service payments -n finance` | Selector `app=payments`. Port `80/TCP`. TargetPort `80/TCP`. | The selector looks right. The target port has defaulted to the Service port. |
| 3. `kubectl get endpointslices -n finance -l kubernetes.io/service-name=payments -o yaml` | Address `10.244.0.12`, `ready: true`, port `80`. | The selector matches a ready Pod, so membership and readiness are not the fault. |
| 4. From the checkout Pod, `wget -qO- http://10.244.0.12:80/health` | The request fails. | The Pod is not serving on the slice port. |
| 5. From the checkout Pod, `wget -qO- http://10.244.0.12:8080/health` | The application replies. | The application listens on 8080, so the Service maps to the wrong backend port. |

Steps 4 and 5 bypass the Service and go straight to a Pod on its Pod port. They separate the application listener from the Service's port mapping. **Lesson advice.** Restore `targetPort: 8080`, or name the container port and set `targetPort` to that name. Then confirm the slice port reads 8080 and repeat the request through `payments.finance:80`.

## Did You Know?

A Service backend can appear in more than one EndpointSlice while Kubernetes updates the slices. **Lesson advice.** For a general inventory, combine the slices and account for duplicate endpoint entries.

## Common Mistakes

Each row pairs a mistake with the evidence it leaves. **Lesson advice.** Apply the fix only after that evidence confirms the mistake.

| Mistake | What you observe | Fix |
| --- | --- | --- |
| A client stores a Pod IP. | Requests break after the Deployment replaces that Pod. | Configure the client with the Service DNS name. |
| A selector value differs from the Pod template label. | DNS resolves the Service, and its slices list no endpoints. | Correct the selector or the template label, then confirm ready endpoints. |
| `targetPort` is omitted or stale and no longer matches the listener. | Ready endpoints exist, but requests to the slice port fail. | Point `targetPort` at the real listener, or at a named container port. |
| A bare Service name is used from another namespace. | The lookup fails, or it returns the caller's own same-named Service. | Use `service.namespace`, or the full name with the cluster domain. |
| A UDP backend sits behind a port that omits `protocol`. | The name resolves, but the Service port is TCP. | Set `protocol: UDP` and the correct `targetPort`. |
| ClusterIP is treated as access control. | Any caller that can already reach the Service can attempt a connection. | Use a supported NetworkPolicy and application authorization. |

A rollout can briefly include Pods that listen on different numbers. When both revisions declare the same port name, a Service with a named target can route to each revision's number. Kubernetes can put the different numeric ports in different slices. A numeric target stays fixed throughout the rollout.

## Quiz

<details>
<summary>A client stores a Pod IP and breaks after the Deployment replaces that Pod. What would you change?</summary>

**Lesson advice.** Configure the client with the Service DNS name. A normal Service keeps its own address when the Deployment replaces a Pod. The replacement can have a different Pod IP.

</details>

<details>
<summary>A payment cache should be reachable by the checkout Pods only. Does choosing ClusterIP enforce that caller policy?</summary>

ClusterIP gives the Service a cluster-internal entry point. **Lesson advice.** Use a supported NetworkPolicy and application authorization when access must be limited to particular callers. The Service type controls the entry point, while those controls restrict access through it.

</details>

<details>
<summary>A Service selector requires <code>app: frontend</code> and <code>tier: web</code>. Pods have <code>app: frontend</code> and <code>env: prod</code>. What does a successful DNS lookup tell you?</summary>

DNS can resolve the Service's cluster IP without any ready backends. Here the Pods lack the required `tier` label. The Service selects Pods that match both pairs.

</details>

<details>
<summary>Both <code>default</code> and <code>finance</code> have a Service named <code>payments</code>. A client in <code>default</code> needs the finance one. Which name identifies it?</summary>

Use `payments.finance` with the normal cluster search path, or `payments.finance.svc.cluster.local` in a cluster with that domain. A bare `payments` lookup can select the local Service.

</details>

<details>
<summary>A backend listens on TCP port 3000, but its clients call port 80. Which numbers belong in the Service manifest?</summary>

Use `port: 80` and `targetPort: 3000` with TCP. The first is the port clients use at the Service address. The second directs that traffic to the listener.

</details>

<details>
<summary>A team needs a provider-managed external address on a standard port. What would you confirm before choosing LoadBalancer?</summary>

**Lesson advice.** Confirm which integration provisions the address and check the intended network exposure and cost. A LoadBalancer Service requests infrastructure from that integration. It can allocate node ports by default, so check the provider's actual forwarding path.

</details>

<details>
<summary>A UDP client can resolve its Service, but the Service port omitted <code>protocol</code>. Where is the mismatch?</summary>

The Service defaults to TCP. A backend listening only for UDP needs a Service port with `protocol: UDP` and the correct target port. The DNS record can be right while the transport setting is wrong.

</details>

## Hands-On Exercise

**Hypothetical scenario.** Checkout needs a stable address for a web workload. Implement a cluster-internal Service, confirm the client can reach it, and diagnose a selector mistake without replacing the Service. Compare another Service type before exposing anything outside the cluster.

The optional 25-minute browser scenario linked above covers ClusterIP, an in-cluster request and live NodePort creation. The local exercise below includes EndpointSlice diagnosis and recovery.

### Setup

Use one dedicated Bash terminal. Run the blocks in order and keep the terminal open for cleanup. If a command fails unexpectedly, stop and read its error. Use a Docker context with a local Unix socket and leave `DOCKER_HOST` unset.

**Tool and image snapshot, December 2026.** This exercise uses kind v0.33.0, a v1.37 kubectl client and the pinned Kubernetes v1.37.0 kind image. Verify the tool and image pins before reusing this setup. The node, nginx and BusyBox images are specified by tag and digest below.

Setup creates a private kubeconfig and records the Docker daemon and node IDs for cleanup. The `slab` helper passes that kubeconfig, the cluster context and a default lab namespace to its kubectl requests.

<details>
<summary>Create a disposable cluster</summary>

```bash
slab_check_docker() {
  local endpoint
  [[ ! ${DOCKER_HOST+x} ]] || { echo 'Unset DOCKER_HOST before using this lab.' >&2; return 1; }
  endpoint=$(docker context inspect --format '{{.Endpoints.docker.Host}}') || return 1
  [[ $endpoint == unix://* ]] || { echo 'Select a local Unix-socket Docker context.' >&2; return 1; }
}

slab_setup() {
  [[ -z ${SLAB_DIR:-} ]] || { echo 'Use Cleanup before repeating Setup.' >&2; return 1; }
  slab_check_docker || return 1
  SLAB_DOCKER_ID=$(docker info --format '{{.ID}}') && [[ -n $SLAB_DOCKER_ID ]] || return 1
  SLAB_DIR=$(mktemp -d "${TMPDIR:-/tmp}/kb-service.XXXXXXXX") || return 1
  local suffix=${SLAB_DIR##*.} clusters
  SLAB_CLUSTER=kb-service-${suffix,,}
  SLAB_CONFIG=$SLAB_DIR/kubeconfig
  SLAB_NGINX=nginx:1.30.8@sha256:755983e0e0e568e4c86297cc91485d7a6f9fb73e42d8a19cdba3eac9e8b8cfc9
  SLAB_BUSYBOX=busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
  printf 'Lab cluster: %s\nLab workspace: %s\n' "$SLAB_CLUSTER" "$SLAB_DIR"
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$SLAB_CLUSTER" <<<"$clusters"; then
    echo 'Cluster name in use. Stop here.' >&2
    return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$SLAB_CLUSTER" \
    --kubeconfig "$SLAB_CONFIG" --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 || return 1
  SLAB_NODE=$(docker inspect --type container --format '{{.Id}}' "$SLAB_CLUSTER-control-plane") || return 1
  [[ $SLAB_NODE =~ ^[0-9a-f]{64}$ ]]
}

slab() {
  [[ -n ${SLAB_NODE:-} && -s $SLAB_CONFIG ]] || { echo 'Complete Setup first.' >&2; return 1; }
  command kubectl --kubeconfig "$SLAB_CONFIG" --context "kind-$SLAB_CLUSTER" --namespace service-lab "$@"
}

kind version
SLAB_CLIENT=$(kubectl version --client)
grep '^Client Version: v1\.37\.' <<<"$SLAB_CLIENT"
slab_setup
SLAB_VERSION=$(slab version)
grep '^Server Version: v1\.37\.' <<<"$SLAB_VERSION"
slab create namespace service-lab
slab --namespace kube-system rollout status deployment/coredns --timeout=120s
```

</details>

Check the client and server version lines and the namespace creation result. **Lesson advice.** If the Docker check fails, inspect the selected context's endpoint. If setup aborts, ask the Docker endpoint owner to identify the lab resources before attempting manual cleanup.

### Task 1. Create a workload with a named listener

Create three replicas of `web`. Find the Pod label a Service could select and the name and number of the listener. Before the rollout check completes, predict what the HTTP readiness probe needs to observe before a container is ready.

<details>
<summary>Hint for the workload</summary>

The Deployment's selector and Pod template label form one relationship. The Service will use the Pod label in a second relationship. Find the named port and follow the probe to that listener.

</details>

<details>
<summary>Apply the workload and inspect the Pod labels</summary>

```bash
slab apply -f - <<YAML
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 3
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
      - name: nginx
        image: $SLAB_NGINX
        ports:
        - name: http
          containerPort: 80
        readinessProbe:
          httpGet:
            path: /
            port: http
YAML
slab rollout status deployment/web --timeout=120s
slab get pods -l app=web --show-labels
```

</details>

Check for three ready Pods labelled `app=web`. The HTTP probe uses the named port and marks the container ready after a successful probe. **Lesson advice.** If rollout status fails, inspect the Pods and their Events. Look at container state for a waiting image pull, and read probe failures in the Events.

### Task 2. Create the cluster-internal Service and inspect its backend ports

Write a ClusterIP manifest for callers on port 8080. Have it select the three `web` Pods and use their named target. Predict the number of ready addresses and the port you expect in the EndpointSlices.

<details>
<summary>Hint for the two port numbers</summary>

Read the client port from the requirement. Resolve the target from the container port name in the Deployment. Look up the slices by the Service name label.

</details>

<details>
<summary>Apply the Service, wait for membership and inspect it</summary>

```bash
slab_ready_addresses() {
  slab get endpointslices --request-timeout=5s -l kubernetes.io/service-name=web \
    -o go-template='{{range .items}}{{range .endpoints}}{{if .conditions.ready}}{{index .addresses 0}}{{" "}}{{end}}{{end}}{{end}}'
}

slab_wait_ready() {
  local expected=$1 deadline=$((SECONDS + 60)) result=
  local -a addresses
  while (( SECONDS < deadline )); do
    result=$(slab_ready_addresses) || return 1
    read -r -a addresses <<<"$result"
    if (( ${#addresses[@]} == expected )); then
      printf 'Ready backend addresses: %s\n' "$expected"
      return 0
    fi
    sleep 1
  done
  printf 'Expected %s ready addresses. Last result: %s\n' "$expected" "$result" >&2
  return 1
}

slab apply -f - <<'YAML'
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  type: ClusterIP
  selector:
    app: web
  ports:
  - port: 8080
    targetPort: http
    protocol: TCP
YAML
SLAB_IP=$(slab get service web -o jsonpath='{.spec.clusterIP}')
[[ -n $SLAB_IP && $SLAB_IP != None ]]
slab_wait_ready 3
slab get service web
slab get endpointslices -l kubernetes.io/service-name=web -o yaml
```

</details>

Check that the Service table shows ClusterIP and port 8080/TCP. The ready addresses belong to the three Pods, and the slice port is 80. The wait reads all slices until it sees the expected count or reaches its deadline. A slice without endpoints adds zero addresses. **Lesson advice.** On timeout, compare the Service selector, Pod labels and ready conditions before editing the manifest.

### Task 3. Verify name resolution and an HTTP reply

Use a client Pod to resolve the namespace-qualified name and make an HTTP request. Record the address and a clue from the response body. Which of those observations tests the application listener?

<details>
<summary>Hint for the client request</summary>

Use the cluster IP for the DNS comparison. Send the HTTP request to the Service port from Task 2. The target port belongs to the backend path.

</details>

<details>
<summary>Look up the Service and retrieve the page</summary>

```bash
SLAB_DNS=web.service-lab.svc.cluster.local
SLAB_HTTP="http://$SLAB_DNS:8080/"
slab run client --image="$SLAB_BUSYBOX" --restart=Never --command -- sleep 86400
slab wait --for=condition=Ready pod/client --timeout=120s
slab exec client -- nslookup "$SLAB_DNS"
slab_wait_http() {
  local expected=$1 deadline=$((SECONDS + 30)) result
  while (( SECONDS < deadline )); do
    result=$(slab exec client -- sh -c '
      if wget -T 5 -qO- "$1"; then
        printf "\nHTTP check: reachable\n"
      else
        printf "\nHTTP check: request failed\n"
      fi
    ' sh "$SLAB_HTTP") || return 1
    if [[ ${result##*$'\n'} == "HTTP check: $expected" ]]; then
      printf '%s\n' "$result"
      return 0
    fi
    sleep 1
  done
  printf 'HTTP check did not reach the expected state: %s\n' "$expected" >&2
  return 1
}
slab_wait_http reachable
```

</details>

Check that the lookup returns the Service IP and that the request retrieves the nginx welcome page. **Lesson advice.** If the lookup fails, check the queried name, namespace and cluster domain. If the lookup works but the request fails, check the backend conditions and port mapping.

### Task 4. Compare a NodePort without allocating one

A teammate suggests exposing the lab web server on a node. Generate a client-side NodePort example and inspect which fields would need to change before using it. Explain why the live ClusterIP is sufficient for the lab client.

<details>
<summary>Inspect the proposed and live Service definitions</summary>

```bash
slab create service nodeport web-external --tcp=8080:80 --dry-run=client -o yaml
slab get service web -o yaml
```

</details>

The generated Service has type NodePort and selector `app: web-external`. The preview does not send the create request. **Lesson advice.** Compare the preview with the Service you created in Task 2. Check which Pods each selector matches and what entry point NodePort would add.

### Task 5. Diagnose a selector change and verify recovery

Introduce a selector typo by changing the required label value. Predict whether the Service IP or DNS answer changes. Gather evidence to distinguish the backend problem from a name lookup problem before restoring the selector.

<details>
<summary>Hint for separating DNS and membership</summary>

Check the same name from the same client. Compare the selected labels and EndpointSlices independently of the DNS answer.

</details>

<details>
<summary>Introduce the mismatch and read its effects</summary>

```bash
slab patch service web -p '{"spec":{"selector":{"app":"missing-web"}}}'
slab_wait_ready 0
slab get pods -l app=web --show-labels
slab get endpointslices -l kubernetes.io/service-name=web -o yaml
slab exec client -- nslookup "$SLAB_DNS"
slab_wait_http "request failed"
```

</details>

Check that the lookup still returns the Service IP, the slice read finds zero ready backend addresses, and the HTTP check reports a failed request. The Service now asks for `app: missing-web` and the Pods still have `app: web`.

<details>
<summary>Restore the match and retest HTTP</summary>

```bash
slab patch service web -p '{"spec":{"selector":{"app":"web"}}}'
slab_wait_ready 3
slab_wait_http reachable
```

</details>

Check that three ready addresses return and the client retrieves the welcome page again. The recovery check gives Service forwarding time to catch up with the API. Explain why changing DNS would leave the mismatched selector in place.

### Cleanup

Use the same terminal after the lab or an interruption once Setup has recorded the node ID. Cleanup checks the Docker daemon, the live cluster name and node ID before deleting the cluster. It removes the private kubeconfig and empty workspace after confirming cluster absence.

<details>
<summary>Remove the lab cluster and private workspace</summary>

```bash
slab_cleanup() {
  local clusters node
  [[ -n ${SLAB_NODE:-} ]] || { echo 'No recorded lab node ID. Stop here.' >&2; return 1; }
  slab_check_docker || return 1
  if [[ $(docker info --format '{{.ID}}') != "$SLAB_DOCKER_ID" ]]; then
    echo 'Docker daemon changed or could not be read.' >&2
    return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$SLAB_CLUSTER" <<<"$clusters"; then
    node=$(docker inspect --type container --format '{{.Id}}' "$SLAB_CLUSTER-control-plane") || return 1
    [[ $node == "$SLAB_NODE" ]] || { echo 'Lab node ID changed. Stop here.' >&2; return 1; }
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$SLAB_CLUSTER" --kubeconfig "$SLAB_CONFIG" || return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$SLAB_CLUSTER" <<<"$clusters"; then
    echo 'Lab cluster is still present.' >&2
    return 1
  fi
  if [[ -e $SLAB_CONFIG ]]; then
    rm -- "$SLAB_CONFIG" || return 1
  fi
  rmdir -- "$SLAB_DIR" || return 1
  printf 'Removed lab cluster and workspace: %s\n' "$SLAB_CLUSTER"
  unset SLAB_NODE SLAB_DIR SLAB_DOCKER_ID
}

slab_cleanup
```

</details>

**Lesson advice.** If the daemon or node check fails, keep the identifiers and inspect the original endpoint. If the cluster is absent and the workspace contains another file, inspect that file before removing it.

### Transfer. Diagnose four Service failures

Practise the comparison and diagnosis outcomes with four cases that build on Tasks 4 and 5 and the diagnosis path above. For each case, write your decision before opening the feedback.

**A failure during rollout.** DNS works and the EndpointSlices contain ready addresses. A catalog API rollout keeps the selector and Service port, but the new Pods listen on 9090. Old Pods still listen on 8080. Both pass their own readiness probes. The Service has numeric `targetPort: 8080`. Predict which requests can fail, what you would compare with the slice ports, and how you would keep both versions reachable in the next rollout.

<details>
<summary>Check the rollout diagnosis</summary>

Requests forwarded to new Pods on port 8080 can fail because the new process listens on 9090. Compare each revision's listener with the endpoint port. **Lesson advice.** In a planned rollout, make both Pod templates declare the same port name and update the Service to use that name before introducing the revision with the new number. Check both versions' slice ports and make a client request during the rollout.

</details>

**An external address is pending.** A LoadBalancer Service on a local kind cluster shows `<pending>` under `EXTERNAL-IP`. Its DNS and in-cluster HTTP checks pass. The cluster has no load-balancer integration. Explain the missing address and choose a Service type for a client that runs inside the cluster.

<details>
<summary>Check the external-address diagnosis</summary>

The Service is working on its cluster-internal path. A separate integration provisions an external address. In this cluster there is none to populate the Service's ingress status. **Lesson advice.** Choose ClusterIP for the internal caller. If an external caller becomes a requirement, check which integration and network path the cluster can provide.

</details>

**Labels match, but nothing is ready.** A Service selects `app: catalog`, and the catalog Pods carry that label. DNS returns the cluster IP. The slices list three endpoints, each with `ready: false`. The Pod Events show readiness probe failures for the path `/healthz`, which the application does not serve. Predict whether the Service sends requests to these Pods, which link in the diagnosis path is broken, and what you would change.

<details>
<summary>Check the readiness diagnosis</summary>

Ordinary Service routing uses ready endpoints, so these Pods receive no ordinary Service traffic. The selector link works, because the endpoints exist. The broken link is readiness. **Lesson advice.** Point the readiness probe at a path the application serves, or add that health endpoint to the application. Then confirm `ready: true` in the slices and repeat a request through the Service.

</details>

**A name that works in one namespace only.** A client Pod in `default` requests `http://catalog:8080/`. The `catalog` Service is in the `shop` namespace, and `default` has no Service with that name. The lookup fails. From a Pod in `shop`, the same request succeeds. Explain the difference and the smallest fix in the client configuration.

<details>
<summary>Check the namespace diagnosis</summary>

The bare name `catalog` is completed with the caller's own namespace first, so the client in `default` does not find the Service in `shop`. The Service and its backends are not at fault, because the same request works from `shop`. **Lesson advice.** Configure the client with `catalog.shop`, or the full name with the cluster domain. Then repeat the lookup and the request from the client Pod.

</details>

### Success criteria

- [ ] Record the stable DNS name and Service port you would put in a client configuration.
- [ ] Explain the extra reachability assumptions and selector change in the NodePort preview.
- [ ] Record the three usable backend addresses and the difference between the Service port and the slice port.
- [ ] Explain the working DNS answer with zero ready backends, and record both the failed HTTP request and the successful response after recovery.
- [ ] Confirm the disposable cluster and private workspace were removed.

## Sources

- [Kubernetes Services](https://kubernetes.io/docs/concepts/services-networking/service/)
- [Kubernetes DNS for Services and Pods](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/)
- [Kubernetes EndpointSlices](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/)
- [Kubernetes virtual IPs and Service proxies](https://kubernetes.io/docs/reference/networking/virtual-ips/)
- [Kubernetes Debug Services](https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/)
- [Service API types at the exercise tag](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/staging/src/k8s.io/api/core/v1/types.go)
- [EndpointSlice API types at the exercise tag](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/staging/src/k8s.io/api/discovery/v1/types.go)
- [kind quick start](https://kind.sigs.k8s.io/docs/user/quick-start/)
- [kind release and node image pins](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)

## Next Module

[Module 1.6: ConfigMaps and Secrets](../module-1.6-configmaps-secrets/) shows how workloads receive configuration separately from their images.
