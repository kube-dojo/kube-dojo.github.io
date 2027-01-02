---
revision_pending: false
title: "Module 5.6: Service Troubleshooting"
slug: k8s/cka/part5-troubleshooting/module-5.6-services
sidebar:
  order: 7
lab:
  id: cka-5.6-services
  url: https://killercoda.com/kubedojo/scenario/cka-5.6-services
  duration: "45 min"
  difficulty: intermediate
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - Critical for application access
>
> **Time to Complete**: 45 minutes (excluding cluster creation and image pulls)
>
> **Prerequisites**: [Module 5.5 (Network Troubleshooting)](../module-5.5-networking/), [Module 3.1 (Services)](../../part3-services-networking/module-3.1-services/), [Module 3.2 (Endpoints)](../../part3-services-networking/module-3.2-endpoints/), [Module 3.3 (DNS)](../../part3-services-networking/module-3.3-dns/), [Module 3.4 (Ingress)](../../part3-services-networking/module-3.4-ingress/)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}.

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Diagnose** Service connectivity failures using the EndpointSlice, selector, port-mapping, and Pod readiness chain.
- **Fix** Services with missing or unusable endpoints by correcting label selectors, checking Pod readiness, and verifying numeric or named port mappings.
- **Debug** NodePort, LoadBalancer, and Ingress access by separating Kubernetes routing behavior from infrastructure exposure failures.
- **Trace** a Service request through DNS, EndpointSlices, `kube-proxy` rules, and backend Pods.

## Why This Module Matters

Picture a common incident: a frontend Deployment is healthy, its logs show repeated connection failures to `http://backend-api`, and the backend Pods are all `Running`. The application team wants to restart everything, the platform team suspects a NetworkPolicy, and the incident channel fills with guesses.

A disciplined troubleshooting path cuts straight through that noise because it tests one concrete question at a time: does the Service name resolve, does the Service have usable endpoints and resolved ports in its EndpointSlices, does a backend Pod answer directly, and does the failure depend on the client's node or network?

A Kubernetes [Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/) gives a changing set of Pods a stable network name and, for most Service types, a stable virtual IP address. Pods can be created, deleted, and replaced with new IPs while clients keep calling the same Service name. That simplicity hides a chain of moving parts: the Service API object, label selectors, [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/), Pod readiness conditions, [`kube-proxy`](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/) rules on every node, node firewalls, external load balancers, and sometimes an [Ingress](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/) controller. When a Service breaks, the error message is short (`Connection refused`, timeout, `404`, or `503`), while the cause can sit at any link between DNS and the container socket.

A reception-desk analogy keeps the exposure layers separate:

- A **`ClusterIP`** Service is an internal desk inside the building with no street entrance.
- A **`NodePort`** Service opens a numbered window on the nodes themselves.
- A **`LoadBalancer`** Service asks an external provider to build a front entrance outside the building and forward callers inside.
- An **`Ingress`** is a lobby directory that reads the HTTP host and path and sends callers to the matching backend Service.

An outer layer can fail while every inner layer works. Follow the packet path from the inside out, proving each layer before moving to the next.

## Part 1: Build the Service Mental Model

Before running commands, know what kind of Service you are debugging. Kubernetes defines four [Service types](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#publishing-services-service-types) (`ClusterIP`, `NodePort`, `LoadBalancer`, and `ExternalName`) plus headless Services (`spec.clusterIP: None`):

- **`ClusterIP` (default):** Allocates an internal virtual IP reachable inside the cluster.
- **`NodePort`:** Builds on `ClusterIP` and opens a static port (default range `30000-32767`) on cluster nodes.
- **`LoadBalancer`:** Builds on `ClusterIP` (and allocates a `NodePort` by default unless [`spec.allocateLoadBalancerNodePorts: false`](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#load-balancer-nodeport-allocation) is set) and asks an external controller to provision a load balancer.
- **`ExternalName`:** Returns a DNS `CNAME` record for `spec.externalName` with no proxying, so `kube-proxy` and EndpointSlices are not involved ([ExternalName](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#externalname)).
- **Headless (`spec.clusterIP: None`):** Allocates no virtual IP and bypasses `kube-proxy`; cluster DNS returns eligible endpoint addresses directly—usually ready Pod IPs for a selector-based Service ([Headless Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#headless-services)).

```text
┌──────────────────────────────────────────────────────────────┐
│                    SERVICE TYPES                              │
│                                                               │
│   ClusterIP (default)                                         │
│   ┌─────────────────────────────────────────────────────┐    │
│   │ Virtual IP; internal cluster access only            │    │
│   └─────────────────────────────────────────────────────┘    │
│                            ▲                                  │
│                            │ Builds on                        │
│   NodePort                 │                                  │
│   ┌─────────────────────────────────────────────────────┐    │
│   │ ClusterIP + port on nodes (default 30000-32767)     │    │
│   └─────────────────────────────────────────────────────┘    │
│                            ▲                                  │
│                            │ Builds on (NodePort optional)    │
│   LoadBalancer             │                                  │
│   ┌─────────────────────────────────────────────────────┐    │
│   │ ClusterIP + optional NodePort + external LB         │    │
│   └─────────────────────────────────────────────────────┘    │
│                                                               │
│   ExternalName                                                │
│   ┌─────────────────────────────────────────────────────┐    │
│   │ DNS CNAME record, no proxy, name resolution only    │    │
│   └─────────────────────────────────────────────────────┘    │
│                                                               │
│   Headless (clusterIP: None)                                  │
│   ┌─────────────────────────────────────────────────────┐    │
│   │ No virtual IP, no kube-proxy, DNS returns endpoints │    │
│   └─────────────────────────────────────────────────────┘    │
│                                                               │
└──────────────────────────────────────────────────────────────┘
```

A Service manifest states *desired* routing, not proof that traffic flows. For a standard selector-based `ClusterIP`, `NodePort`, or `LoadBalancer` Service, five links must hold:

1. The Service selector matches the target Pods' labels.
2. The [EndpointSlice controller](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/) publishes backend Pod addresses and resolved ports.
3. At least one backend endpoint is usable (`ready: true`, or `serving: true` and `terminating: true` when no ready endpoint remains).
4. [`kube-proxy`](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/) (or a CNI plugin that replaces it) programs packet-forwarding rules on the node.
5. The backend container actually listens on the resolved target port, and no NetworkPolicy or firewall blocks the packet.

A `ClusterIP` is a virtual IP implemented by kernel forwarding rules on each node—not a real network interface attached to a Pod. `kube-proxy` watches Services and EndpointSlices from the API server and updates those rules locally on each Linux node ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-modes)).

```text
┌──────────────────────────────────────────────────────────────┐
│                    KUBE-PROXY FUNCTION                        │
│                                                               │
│   Service and EndpointSlices Updated                          │
│        │                                                      │
│        ▼                                                      │
│   kube-proxy watches Services and EndpointSlices per node    │
│        │                                                      │
│        ▼                                                      │
│   Programs local kernel rules on that node:                   │
│   ┌─────────────────────────────────────────────────────┐    │
│   │ iptables mode: iptables NAT and filter rules        │    │
│   │ nftables mode: per-family "kube-proxy" tables       │    │
│   │                (ip for IPv4, ip6 for IPv6)          │    │
│   │ ipvs mode:     kernel virtual servers (deprecated)  │    │
│   └─────────────────────────────────────────────────────┘    │
│        │                                                      │
│        ▼                                                      │
│   Traffic to ClusterIP or NodePort → redirected to Pod IPs   │
│                                                               │
│   If kube-proxy stops on a node → that node's rules stop     │
│   updating and go stale; other nodes reconcile independently │
│                                                               │
└──────────────────────────────────────────────────────────────┘
```

**Pause and predict:** If `kube-proxy` crashes on a single node, which client Pods lose access to a `ClusterIP` Service, and what quick comparison confirms that scope before you touch the Service manifest?

<details>
<summary>Check your prediction</summary>

Only clients on that failing node are affected, and even there, already-installed kernel rules keep forwarding to unchanged backends until Service or endpoint updates make them stale ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-modes)). Other nodes reconcile independently. Send the same request from client Pods on two different nodes to confirm whether the fault is node-scoped before editing the Service.

</details>

Always separate **control-plane objects** (Service manifest, selector, EndpointSlices, Ingress rules, events) from **data-plane behavior** (DNS resolution, `kube-proxy` rules, firewalls, NetworkPolicies, listening sockets). Write down the exact URL, client Pod and node, and exact error message first, then read the cheap control-plane objects before running targeted probes.

## Part 2: Diagnose ClusterIP from EndpointSlices Backward

`ClusterIP` is the natural baseline because `NodePort` and `LoadBalancer` share the same selector, EndpointSlice, and backend Pod path ([Debug Services](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/)). One exception: if a Service sets [`internalTrafficPolicy: Local`](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#internal-traffic-policy) while keeping `externalTrafficPolicy: Cluster`, an internal `ClusterIP` test can fail on a node with no local Pod even though external `NodePort` or `LoadBalancer` traffic succeeds. When the two policies differ, test both paths.

```text
┌──────────────────────────────────────────────────────────────┐
│               CLUSTERIP TROUBLESHOOTING                       │
│                                                               │
│   □ Service exists with expected type and ports              │
│   □ EndpointSlices list matching Pod addresses and ports     │
│   □ Endpoints are usable (ready, or serving+terminating)     │
│   □ targetPort (numeric or named) matches container port     │
│   □ Backend container is listening on the resolved port      │
│   □ kube-proxy is healthy on the client's node               │
│   □ No NetworkPolicy is blocking client-to-Pod traffic       │
│                                                               │
└──────────────────────────────────────────────────────────────┘
```

### Read EndpointSlices (`discovery.k8s.io/v1`)

Start with EndpointSlices: they show in one glance whether Kubernetes matched any Pods, which port numbers it resolved, and whether each endpoint is ready to serve traffic ([Does the Service have any EndpointSlices?](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/#does-the-service-have-any-endpointslices)).

Use `EndpointSlices` rather than the legacy `v1` `Endpoints` resource. The `v1` [Endpoints API was deprecated in Kubernetes v1.33](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#endpoints): it cannot represent dual-stack Services, lacks topology metadata used by `trafficDistribution`, and [truncates Services over 1,000 endpoints](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#over-capacity-endpoints) (`endpoints.kubernetes.io/over-capacity: truncated`). On Kubernetes {{exam-version cka}}, `kubectl get endpoints` still works, but the API server returns a warning first: `Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice` ([`deprecation.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/deprecation/deprecation.go)). <!-- exam-version-literal: historical 1.33 --> <!-- exam-version-literal: example 1.37 -->

Do not stop at the short `kubectl get endpointslices` table. That table prints at most three addresses and three ports per slice (`+ N more...`), prints `<unset>` when empty, and hides endpoint conditions ([`printers.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go#L869-L917)). Because a selected non-terminal Pod appears in an EndpointSlice even before it is Ready, a populated `ENDPOINTS` column does **not** prove traffic can reach it. Run `kubectl describe endpointslices` or JSONPath to inspect resolved `PORTS` and the three [endpoint conditions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions): <!-- exam-version-literal: example 1.37 -->

1. **Normal Pods:** `serving` tracks the Pod's `Ready` condition, `terminating` turns `true` once the Pod gets a deletion timestamp, and `ready` is `serving && !terminating` ([`endpointslice/utils.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/utils.go#L38-L50)). While any `ready: true` endpoint exists, `kube-proxy` sends new connections only to ready endpoints. <!-- exam-version-literal: example 1.37 -->
2. **Terminating fallback:** When no `ready: true` endpoints remain (cluster-wide for `Cluster` policy, or locally for `Local` policy), `kube-proxy` falls back to endpoints with `serving: true` and `terminating: true` so rolling updates do not drop connections ([`pkg/proxy/topology.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/topology.go#L57-L120)). Seeing `ready: false` alone therefore does not mean the Service refuses traffic if `serving: true` and `terminating: true`. <!-- exam-version-literal: example 1.37 -->
3. **`publishNotReadyAddresses: true`:** When a Service enables [`spec.publishNotReadyAddresses`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/), the controller marks selected Pods `ready: true` even when `serving` is `false` or `terminating` is `true`.

Because the controller targets 100 endpoints per slice by default, a large Service spans multiple EndpointSlice objects; always filter by `-l kubernetes.io/service-name=<service>` rather than guessing one slice name ([Distribution of EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#distribution-of-endpointslices)). A [Service without a selector](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#services-without-selectors) does not get automatic Pod-selected slices—manage its EndpointSlices directly.

```bash
# Inspect the Service and its EndpointSlices (filter by service-name label)
kubectl -n <namespace> describe svc <service>
kubectl -n <namespace> describe endpointslices -l kubernetes.io/service-name=<service>

# Print resolved ports and ready/serving/terminating conditions cleanly
kubectl -n <namespace> get endpointslices -l kubernetes.io/service-name=<service> \
  -o jsonpath='{range .items[*]}ports={.ports[*].port}{"\n"}{range .endpoints[*]}{.addresses[0]}{" ready="}{.conditions.ready}{" serving="}{.conditions.serving}{" terminating="}{.conditions.terminating}{"\n"}{end}{end}'

# Compare Service selector with Pod labels and readiness
kubectl -n <namespace> get svc <service> -o jsonpath='{.spec.selector}{"\n"}'
kubectl -n <namespace> get pods --show-labels
```

### Selectors and the Strategic Merge Patch Trap

A Service selector requires an exact match on **every** key-value pair in `spec.selector` ([Service API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/)). A selector of `app: backend` does not match `app: backend-api` or `app.kubernetes.io/name: backend`.

Watch out when fixing a selector with `kubectl patch`. By default, `kubectl patch` uses a **strategic merge patch** ([`kubectl patch` options](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_patch/#options)), which merges maps and keeps keys you did not mention ([`strategicpatch/patch.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apimachinery/pkg/util/strategicpatch/patch.go#L1360-L1378)). If a Service has `selector: {app: old, tier: api}` and you run a default patch with `{"spec":{"selector":{"app":"web"}}}`, Kubernetes produces `{app: web, tier: api}`—and if your Pods only carry `app=web`, EndpointSlices stay empty. Use a JSON patch (`--type=json` with `op: replace`) to replace the whole selector cleanly (or explicitly set removed keys to `null`): <!-- exam-version-literal: example 1.37 -->

```bash
kubectl -n <namespace> patch svc <service> --type=json \
  -p '[{"op":"replace","path":"/spec/selector","value":{"app":"web"}}]'
```

### Numeric vs. Named `targetPort` Mismatches

Service ports define `port` (what clients call) and `targetPort` (where traffic goes on the Pod; defaults to `port` if omitted) ([Port definitions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#field-spec-ports)). A `targetPort` can be a number (`8080`) or a name (`http`) matching a port name and `protocol` in `spec.containers[].ports[]` or restartable `spec.initContainers[].ports[]` (native sidecars) on each selected Pod ([`endpointslice/utils.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/utils.go#L76-L95)). The two forms fail differently in EndpointSlices: <!-- exam-version-literal: example 1.37 -->

- **Wrong numeric `targetPort`:** The controller trusts the number without probing the container. The EndpointSlice lists the ready Pod IPs with that wrong port (for example `PORTS: 8080`), and traffic reaches the Pod on `8080` and gets `Connection refused`.
- **Misspelled named `targetPort` (or wrong `protocol`):** The controller cannot resolve the port name against any container or restartable init container on the Pod, so it skips that port while still listing the Pod IP ([`reconciler.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/reconciler.go#L169-L210)). On a single-port Service, `PORTS` shows `<unset>`, and `kube-proxy` programs no backend for that Service port. <!-- exam-version-literal: example 1.37 -->

```yaml
apiVersion: v1
kind: Service
metadata:
  name: SERVICE_NAME
spec:
  selector:
    app: APP_LABEL
  ports:
  - name: http        # Required when a Service defines multiple ports
    port: 80          # Port clients connect to
    targetPort: 8080  # Numeric port or container port name on the backend Pod
    protocol: TCP     # TCP (default), UDP, or SCTP
```

Check EndpointSlice `PORTS` and container ports first, then probe the backend Pod IP directly on the resolved numeric port from a client Pod (for IPv6, wrap the address in brackets like `http://[IPV6]:PORT`):

```bash
kubectl -n <namespace> get svc <service> -o jsonpath='{.spec.ports}{"\n"}'
kubectl -n <namespace> get pods -l <selector> -o jsonpath='{range .items[*]}{.metadata.name}{" "}{.spec.containers[*].ports}{"\n"}{end}'
kubectl -n <namespace> exec <client-pod> -- wget -qO- --timeout=2 http://<pod-ip>:<resolved-port>
```

A direct Pod IP probe isolates the Service VIP from the container, but remember that a [NetworkPolicy](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/) or Pod routing fault can still block a direct probe even when the container listens cleanly.

| Issue | Typical Symptom | Primary Check | Fix |
|-------|-----------------|---------------|-----|
| Selector mismatch | `Connection refused` (`iptables` mode `REJECT` rule when no endpoints exist) | `describe endpointslices` shows `<unset>` addresses | Replace `/spec/selector` (watch omitted keys) or fix Pod labels |
| Pod not Ready | Address listed with `ready: false`, `serving: false` | `describe endpointslices` and `kubectl get pods` | Fix readiness probe or application health |
| Misspelled named `targetPort` (or protocol mismatch) | Pod IP listed, but port omitted (`PORTS: <unset>` on a single-port Service) | Compare Service `targetPort`/`protocol` with container ports and EndpointSlice `PORTS` | Match container port name and `protocol` (or use numeric port) |
| Wrong numeric `targetPort` | EndpointSlice shows the wrong port number; `Connection refused` | Compare EndpointSlice `PORTS` with listening port; probe `<pod-ip>:<port>` directly | Correct `targetPort` or container listen port |
| App not listening on Pod IP | Direct Pod probe fails | Probe `<pod-ip>:<port>`, check Pod logs | Bind app to `0.0.0.0` (not `127.0.0.1`) on the expected port |
| `kube-proxy` down on one node | Rules on that node stop updating; other nodes still work | Compare clients on two nodes; check `kube-proxy` Pod on failing node | Repair or replace that node's `kube-proxy` Pod |

## Part 3: Debug NodePort and Traffic Policies

A [`NodePort` Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#type-nodeport) allocates a port from `--service-node-port-range` (default `30000-32767`, split into a static band `30000-30085` and a dynamic band `30086-32767` to reduce manual/automatic collisions; [Avoid NodePort collisions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#avoid-nodeport-collisions)).

```text
┌──────────────────────────────────────────────────────────────┐
│               NODEPORT TROUBLESHOOTING                        │
│                                                               │
│   All ClusterIP checks, plus:                                │
│                                                               │
│   □ NodePort is allocated (default range 30000-32767)        │
│   □ externalTrafficPolicy matches which nodes hold backends  │
│   □ Testing with the right node IP (and nodePortAddresses)   │
│   □ Node firewall allows the port                            │
│   □ Cloud security group or network ACL allows the port      │
│                                                               │
└──────────────────────────────────────────────────────────────┘
```

### `externalTrafficPolicy`, `internalTrafficPolicy`, and `trafficDistribution`

In the default [`externalTrafficPolicy: Cluster`](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#external-traffic-policy) mode, any healthy node accepts NodePort traffic and forwards it across nodes if needed, applying source NAT (SNAT) so the backend sees a node IP instead of the client IP ([Using Source IP](https://v1-37.docs.kubernetes.io/docs/tutorials/services/source-ip/#source-ip-for-services-with-type-nodeport)).

In **`externalTrafficPolicy: Local`** mode, a node forwards external traffic only to usable endpoints on that same node (preserving the client source IP in most cases). If a node has no local usable endpoint while usable endpoints exist on other nodes, that node **drops** external packets (`iptables` rule comment `has no local endpoints`; [`iptables/proxier.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go#L904-L913)), causing a timeout—whereas if no usable endpoints exist anywhere in the cluster, `kube-proxy` installs a `REJECT` rule (`has no endpoints`). <!-- exam-version-literal: example 1.37 -->

Watch for one subtle trap when comparing an in-cluster test with an external laptop test: under `externalTrafficPolicy: Local` in `iptables` mode with local traffic detection (`detectLocalMode` such as `ClusterCIDR` or `NodeCIDR`, [kube-proxy configuration](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kube-proxy-config.v1alpha1/)), traffic from a Pod or from the node itself to `<NODE_IP>:<NODE_PORT>` still takes the cluster chain and can reach a remote backend, while an external laptop times out on any node without a local Pod ([`iptables/proxier.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go#L1115-L1151)). If a Pod reaches the NodePort and a laptop times out, check `spec.externalTrafficPolicy` and Pod placement on that node *before* blaming firewalls. <!-- exam-version-literal: example 1.37 -->

**Pause and predict:** A `NodePort` Service sets `externalTrafficPolicy: Local`. `worker-1` runs a ready backend Pod, and `worker-2` has none. What happens when an external client connects to `worker-2`'s IP on that NodePort?

<details>
<summary>Check your prediction</summary>

The request times out. Because usable backends exist on `worker-1` while `worker-2` has no local ready (or serving-and-terminating) endpoint, `worker-2` drops the external packet (`has no local endpoints`) instead of forwarding across nodes ([External traffic policy](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#external-traffic-policy)). `worker-1` still answers, so check Pod placement with `kubectl get pods -o wide` and test the node running a backend.

</details>

Four related settings also shape NodePort and cluster traffic:

- **`nodePortAddresses`:** In `iptables` mode, NodePorts answer on all local node addresses by default; in `nftables` mode, they answer only on the node's `primary` IPv4/IPv6 addresses unless overridden via `--nodeport-addresses` / `nodePortAddresses` ([NodePort listen addresses](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#service-nodeport-custom-listen-address)).
- **[`spec.healthCheckNodePort`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/):** Allocated automatically for `LoadBalancer` Services with `externalTrafficPolicy: Local` (not for plain `NodePort` Services). `kube-proxy` returns HTTP `200` when `kube-proxy` is healthy and the node has at least one local **ready** endpoint, and `503` otherwise—even while terminating fallback is still serving traffic ([`service_health.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/healthcheck/service_health.go)). <!-- exam-version-literal: example 1.37 -->
- **[`spec.internalTrafficPolicy`](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#internal-traffic-policy):** `Cluster` (default) or `Local`. With `Local`, `ClusterIP` traffic stays on the client's node and drops if no local endpoint exists while remote endpoints exist.
- **[`spec.trafficDistribution`](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#traffic-distribution):** A routing preference rather than a hard drop. `PreferSameZone` (falls back to cluster-wide) and `PreferSameNode` (falls back to same-zone, then cluster-wide) graduated to GA in Kubernetes 1.35; the older `PreferClose` alias was deprecated in 1.35 in favor of `PreferSameZone` ([v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md); [`warnings.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/api/service/warnings.go#L80-L82)). A `Local` traffic policy always overrides `trafficDistribution` for its traffic type. <!-- exam-version-literal: historical 1.35 --> <!-- exam-version-literal: example 1.37 -->

### NodePort Allocation Collisions

If creating a Service fails with `provided port is already allocated`, do not rely on `ss -tlnp` or `netstat -tlnp` on a node. In `iptables` and `nftables` modes, `kube-proxy` forwards NodePorts with kernel netfilter rules rather than listening host sockets (even with Kubernetes 1.37's opt-in `nftables` localhost proxy, `ss` cannot show API-level NodePort ownership across the cluster; [nftables proxy mode](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-mode-nftables)). The collision lives in the API server's allocator across all namespaces, which tracks both `spec.ports[].nodePort` and `spec.healthCheckNodePort` ([`alloc.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/service/storage/alloc.go#L481-L545)). <!-- exam-version-literal: example 1.37 -->

```bash
# Inspect NodePort, traffic policies, trafficDistribution, and healthCheckNodePort
kubectl -n <namespace> get svc <service> \
  -o jsonpath='np={.spec.ports[0].nodePort} ext={.spec.externalTrafficPolicy} int={.spec.internalTrafficPolicy} dist={.spec.trafficDistribution} hc={.spec.healthCheckNodePort}{"\n"}'

# Audit every allocated NodePort and healthCheckNodePort across all namespaces
kubectl get svc -A \
  -o jsonpath='{range .items[*]}{.metadata.namespace}{"/"}{.metadata.name}{" nodePorts="}{.spec.ports[*].nodePort}{" hc="}{.spec.healthCheckNodePort}{"\n"}{end}'

# Compare node IPs with backend Pod placement, then probe the NodePort
kubectl get nodes -o wide
kubectl -n <namespace> get pods -l <selector> -o wide
curl --connect-timeout 2 http://<node-ip>:<node-port>
```

| Issue | Typical Symptom | Primary Check | Fix |
|-------|-----------------|---------------|-----|
| `externalTrafficPolicy: Local` with no local Pod | External client times out on that node IP while other nodes (or a Pod) succeed | `spec.externalTrafficPolicy` and `kubectl get pods -o wide` | Target nodes with local Pods, schedule Pods there, or use `Cluster` |
| Firewall or security group blocking | External timeout even on a node with a local Pod (or under `Cluster` policy) | Host firewall, cloud security groups, network ACLs, and route to node IP | Open the NodePort on the blocking boundary |
| Wrong node IP or `nodePortAddresses` | Fails on one node IP, works on another | `kubectl get nodes -o wide` and `kube-proxy` `nodePortAddresses` | Use a routable node IP that `kube-proxy` serves |
| NodePort allocation conflict | API rejects Service (`provided port is already allocated`) | List `nodePort` and `healthCheckNodePort` across all namespaces (`kubectl get svc -A`) | Pick a free port (ideally in `30000-30085`) or let Kubernetes assign one |

## Part 4: Diagnose LoadBalancer Without Blaming the App

A [`LoadBalancer` Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#loadbalancer) depends on an external controller—such as a [cloud controller manager](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/cloud-controller/#service-controller) in the cloud, or MetalLB or [Cloud Provider KIND](https://kind.sigs.k8s.io/docs/user/loadbalancer/) on premises—to provision a load balancer and write its address into `.status.loadBalancer.ingress`. Until that happens, `kubectl get svc` shows `<pending>` in `EXTERNAL-IP` (unless deprecated `spec.externalIPs` is set, which fills that column even with no provisioned load balancer; check `.status.loadBalancer.ingress` directly; [`printers.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go#L1412-L1438)). If no controller claims the Service, `EXTERNAL-IP` stays `<pending>` even when every Pod and EndpointSlice is healthy. <!-- exam-version-literal: example 1.37 -->

```text
┌──────────────────────────────────────────────────────────────┐
│             LOADBALANCER REQUIREMENTS                         │
│                                                               │
│   Cloud environment:                                          │
│   • Cloud controller manager running                         │
│   • Valid cloud credentials and permissions                  │
│   • Quota and subnet/annotation config valid                 │
│                                                               │
│   On-premises / local clusters:                               │
│   • Load balancer controller installed (e.g., MetalLB or     │
│     Cloud Provider KIND)                                     │
│   • IP address pool configured (if required)                 │
│                                                               │
│   Without a controller → EXTERNAL-IP stays <pending>         │
│                                                               │
└──────────────────────────────────────────────────────────────┘
```

Start with one split: **is `.status.loadBalancer.ingress` populated?**

- **If `<pending>`:** Inspect Service events, `spec.loadBalancerClass`, annotations, and controller logs instead of restarting application Pods.
- **If an IP or hostname is assigned:** Verify EndpointSlices and `ClusterIP`, verify the allocated `NodePort` (if enabled), then check provider listener ports, target health checks, and firewall rules (`spec.loadBalancerSourceRanges`).

Three LoadBalancer fields deserve attention during troubleshooting:

- **[`spec.loadBalancerClass`](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#load-balancer-class):** When unset, the cluster's default implementation handles the Service. When set, the default controller ignores it and only a matching controller reconciles it; an unimplemented class stays `<pending>` with no provisioning event.
  > **Warning:** `spec.loadBalancerClass` is immutable once set. On a live Service still serving `ClusterIP` traffic, do not delete and recreate it in place without a plan—recreating can change ClusterIP/NodePort assignments and drop active traffic. Create a replacement Service and migrate clients before deleting the original.
- **[`status.loadBalancer.ingress[].ipMode`](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#load-balancer-ip-mode):** `VIP` (default) delivers packets addressed to the load balancer IP; `Proxy` delivers packets already addressed to a node port or Pod, changing how `kube-proxy` handles local load-balancer traffic.
- **[`spec.allocateLoadBalancerNodePorts: false`](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#load-balancer-nodeport-allocation):** Stops allocating new NodePorts for direct-to-Pod load balancers, but on an existing Service it does not release already-allocated `spec.ports[].nodePort` values—clear those fields explicitly only after confirming the load balancer does not rely on them.

Watch for two deprecated fields in older manifests: [`spec.loadBalancerIP`](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#loadbalancer) (deprecated in v1.24; silently ignored by providers that do not support it) and [`spec.externalIPs`](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#external-ips) (deprecated in v1.36 with an API warning; [v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md)). <!-- exam-version-literal: historical 1.24 1.36 -->

```bash
# Inspect LoadBalancer status, class, and Service events
kubectl -n <namespace> describe svc <service>
kubectl -n <namespace> get svc <service> \
  -o jsonpath='class={.spec.loadBalancerClass} status={.status.loadBalancer}{"\n"}'
kubectl -n <namespace> get events --field-selector involvedObject.name=<service>

# Inspect controller Pods (cloud controller manager or MetalLB)
kubectl -n kube-system get pods | grep cloud-controller
kubectl -n metallb-system get pods
```

| Issue | Typical Symptom | Primary Check | Fix |
|-------|-----------------|---------------|-----|
| No load balancer controller (bare metal / default kind) | `<pending>`, no provisioning events | Check controller Pods (CCM, MetalLB, Cloud Provider KIND) | Install a load balancer controller (and IP pool if required) |
| Unimplemented `loadBalancerClass` | `<pending>`, no provisioning events | `spec.loadBalancerClass` | Verify whether a controller handles that class; migrate to a replacement Service if changing class on a live Service |
| Quota, credentials, or invalid annotations | `<pending>`, warning events on Service | `describe svc` and controller logs | Fix IAM/credentials, quota, or provider annotations |
| Provider health check failing | IP assigned, returns `502`/`503` or drops | Compare provider health check target (`nodePort` or `healthCheckNodePort`) with Service and Pod readiness | Align health check target or fix Pod readiness |
| Cloud firewall or `loadBalancerSourceRanges` | IP assigned, internal paths work, external client times out | Cloud security rules and `spec.loadBalancerSourceRanges` | Allow the client CIDR and port |

## Part 5: Troubleshoot Ingress as a Controller-Backed Route

An [Ingress](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/) is not a Service type—it is an API object describing HTTP and HTTPS routing rules. An **Ingress controller** (such as Envoy through Project Contour, Traefik, HAProxy, or a cloud controller) watches Ingress objects and programs a reverse proxy. Creating an Ingress does nothing unless a running controller accepts it, either via `spec.ingressClassName` matching an [`IngressClass`](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/#ingress-class), a controller's configured class name, or classless/default handling (for example, [Project Contour](https://projectcontour.io/docs/main/config/ingress/#ingressclass-and-ingressclass-name) can reconcile classless Ingresses without an `IngressClass` object).

Two current Kubernetes facts matter for Ingress work:

1. **Frozen GA API:** `networking.k8s.io/v1` Ingress is GA and frozen (stable with no removal plans, but no new features). Kubernetes recommends [Gateway API](../../part3-services-networking/module-3.5-gateway-api/) for new deployments ([Ingress](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/)).
2. **Community `ingress-nginx` retired:** Maintenance of community `ingress-nginx` ended in March 2026 with no further releases or security patches ([Ingress NGINX Retirement](https://kubernetes.io/blog/2025/11/11/ingress-nginx-retirement/)). Do not deploy it in new clusters; the examples below use Project Contour (matching [Module 3.4](../../part3-services-networking/module-3.4-ingress/)).

```text
┌──────────────────────────────────────────────────────────────┐
│                  INGRESS FLOW                                 │
│                                                               │
│   External HTTP/HTTPS Request                                 │
│        │                                                      │
│        ▼                                                      │
│   Ingress Controller (Contour, Traefik, HAProxy, etc.)       │
│        │  Reads Ingress and IngressClass objects              │
│        ▼                                                      │
│   Matches host, path, pathType, and TLS Secret                │
│        │                                                      │
│        ▼                                                      │
│   Routes to backend Service → EndpointSlices → Pod           │
│                                                               │
│   No controller accepting the Ingress → rules do nothing     │
│                                                               │
└──────────────────────────────────────────────────────────────┘
```

Read Ingress symptoms by layer:

- **Connection timeout:** Points to the controller's external Service, load balancer, or firewall.
- **Empty `ADDRESS`:** No controller published status for the Ingress—either no controller accepted it, the controller's own Service has no external address yet, or status publishing is not configured on that controller (for example, [Traefik](https://doc.traefik.io/traefik/providers/kubernetes-ingress/#ingressendpointpublishedservice) can serve traffic while status publishing is unset). Check controller logs and probe its frontend before assuming the route is dead.
- **HTTP `404`:** The controller answered, but no host/path rule matched (or the backend app returned `404`).
- **HTTP `503`:** The controller matched the rule, but the backend Service is missing or has no usable endpoints—drop into the Part 2 checklist.
- **TLS handshake error:** Missing, malformed, wrong-namespace, or mismatched [`kubernetes.io/tls` Secret](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/#tls).

When testing by IP address, always send the configured hostname:

- **HTTP:** Pass `-H "Host: HOSTNAME"`, because host-based rules ignore requests addressed to a bare IP.
- **HTTPS:** Use `curl --resolve HOSTNAME:443:INGRESS_IP https://HOSTNAME/PATH` instead of `-H "Host: ..."`. Passing `-H` against `https://INGRESS_IP` omits Server Name Indication (SNI) in the TLS handshake, so the controller serves a default certificate even when the Ingress TLS Secret is valid. Avoid `-k` (`--insecure`) when checking trust because it skips certificate and hostname verification ([curl `--insecure`](https://curl.se/docs/manpage.html#--insecure)); pass `--cacert` for a private CA.

Check [`pathType`](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/#path-types) whenever one path works and subpaths return `404`: `Exact` matches only the literal path; `Prefix` matches by path element split on `/` (`/api` matches `/api`, `/api/`, and `/api/v1`, not `/apiv2`); `ImplementationSpecific` defers to the controller.

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: INGRESS_NAME
spec:
  ingressClassName: INGRESS_CLASS
  rules:
  - host: HOSTNAME
    http:
      paths:
      - path: /api
        pathType: Prefix
        backend:
          service:
            name: BACKEND_SERVICE
            port:
              number: 80
      - path: /exact
        pathType: Exact
        backend:
          service:
            name: BACKEND_SERVICE
            port:
              number: 80
```

```bash
# Inspect IngressClasses, controller Pods (Contour example), Ingress, and backend Service
kubectl get ingressclass
kubectl -n projectcontour get pods
kubectl -n <namespace> describe ingress <ingress>
kubectl -n <namespace> get endpointslices -l kubernetes.io/service-name=<backend-svc>

# Test HTTP with Host header, and HTTPS with SNI via --resolve
curl -v -H "Host: <hostname>" http://<ingress-ip>/<path>
curl -v --resolve <hostname>:443:<ingress-ip> https://<hostname>/<path>
```

| Issue | Typical Symptom | Primary Check | Fix |
|-------|-----------------|---------------|-----|
| No controller accepting the Ingress | Empty `ADDRESS`; no routing | Controller Pods, `kubectl get ingressclass`, controller flags | Install a maintained controller or configure class matching |
| Wrong `ingressClassName` | Rules ignored; empty `ADDRESS` or `404` | Compare `spec.ingressClassName` with `kubectl get ingressclass` | Set `spec.ingressClassName` to a served class |
| Backend Service missing or no usable endpoints | `503` | `get svc` and `describe endpointslices` for backend Service | Fix the backend Service (Part 2) |
| TLS Secret missing or wrong namespace | TLS handshake or cert error | `kubectl -n <ns> get secret` and `describe ingress` | Create a valid `kubernetes.io/tls` Secret in the Ingress namespace |
| Missing `Host` header or SNI in test | `404` or default certificate | Test with `-H "Host: ..."` (HTTP) or `--resolve` (HTTPS) | Send the configured hostname |
| `pathType` mismatch | `/exact` works, `/exact/sub` returns `404` | Inspect `spec.rules[].http.paths[].pathType` | Use `Prefix` when subpaths should match |

## Part 6: Check `kube-proxy` When the Pattern Is Node-Scoped or Cluster-Wide

Do not start with `kube-proxy` when one Service has empty endpoints. Suspect `kube-proxy` when many unrelated Services fail from a single node, when the same Service succeeds from `node-a` and fails from `node-b`, or when fresh EndpointSlice changes never take effect on a node ([Is the kube-proxy working?](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/#is-the-kube-proxy-working)).

```text
┌──────────────────────────────────────────────────────────────┐
│                 KUBE-PROXY MODES (LINUX)                      │
│                                                               │
│   iptables mode (default in 1.37 when no mode is set)        │
│   • NAT and filter rules per Service                         │
│   • Inspect on node: iptables-save | grep 'NS/SVC'           │
│                                                               │
│   nftables mode (GA since 1.33, Linux kernel >= 5.13)        │
│   • Per-family kube-proxy table (ip for IPv4, ip6 for IPv6)  │
│   • Inspect on node: nft list table ip kube-proxy (or ip6)   │
│                                                               │
│   ipvs mode (deprecated since 1.35)                           │
│   • Kernel IPVS virtual servers + iptables                   │
│   • Inspect on node: ipvsadm -Ln                             │
│                                                               │
│   If kube-proxy stops on a node → that node's rules go stale │
│                                                               │
└──────────────────────────────────────────────────────────────┘
```

The three Linux proxy modes program different kernel interfaces ([Proxy modes](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-modes)):

- **`iptables`:** Default on Linux in Kubernetes 1.37 when `mode` is unset (logging a `KubeProxyDefaultMode` Node warning ahead of the planned 1.40 default switch to `nftables`; `kubeadm` 1.37 and `kind` v0.33.0 set `mode: iptables` explicitly so no warning fires; [`server_linux.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-proxy/app/server_linux.go#L140-L144); [kind configuration](https://kind.sigs.k8s.io/docs/user/configuration/#kube-proxy-mode)). <!-- exam-version-literal: historical 1.37 1.40 --> <!-- exam-version-literal: example 1.37 -->
- **`nftables`:** GA since Kubernetes 1.33 ([Feature Gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/)), requires Linux kernel 5.13+, and writes rules into `table ip kube-proxy` (IPv4) and `table ip6 kube-proxy` (IPv6) ([`nftables/proxier.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/nftables/proxier.go)). <!-- exam-version-literal: historical 1.33 --> <!-- exam-version-literal: example 1.37 -->
- **`ipvs`:** Deprecated since Kubernetes 1.35, planned to be disabled by default in 1.40, and planned for removal in 1.43 ([IPVS proxy mode](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-mode-ipvs)). <!-- exam-version-literal: historical 1.35 1.40 1.43 -->

Some clusters replace `kube-proxy` altogether with a CNI plugin (such as Cilium kube-proxy replacement). If `kube-proxy` Pods are intentionally absent, use the CNI plugin's diagnostic tools instead.

On Linux nodes using `iptables` or `nftables`, also remember the kernel **connection-tracking table (`conntrack`)**: it tracks NATed flows so replies return to the right client. When `net.netfilter.nf_conntrack_count` reaches `net.netfilter.nf_conntrack_max`, the kernel drops new connections across unrelated Services on that node and logs `nf_conntrack: table full` in `dmesg`. Adjust host or `kube-proxy` `conntrack` limits ([kube-proxy configuration](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kube-proxy-config.v1alpha1/)) rather than editing Services.

```bash
# Inspect kube-proxy Pods, configured mode, and logs
kubectl -n kube-system get pods -l k8s-app=kube-proxy -o wide
kubectl -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\.conf}' | grep -E '^mode:'
kubectl -n kube-system logs <kube-proxy-pod> --tail=50

# On the diagnosed Linux node, inspect kernel rules for the active mode
sudo iptables-save | grep '<namespace>/<service>'
sudo nft list table ip kube-proxy | grep '<namespace>/<service>'   # ip6 for IPv6
sudo ipvsadm -Ln
```

| Issue | Typical Symptom | Primary Check | Fix |
|-------|-----------------|---------------|-----|
| `kube-proxy` stopped on one node | Existing rules go stale; new Services/updates fail on that node | `get pods -l k8s-app=kube-proxy -o wide` and Pod logs | Fix root cause and replace that node's Pod |
| Wrong proxy mode | Unexpected NodePort listen addresses or startup failure | `kube-proxy` ConfigMap (`mode:`) and startup log | Fix configuration and roll out |
| Stale rules on one node | Node rules disagree with API EndpointSlices | Compare EndpointSlices with `iptables-save` or `nft list table ip kube-proxy` | Check API access/logs, then replace that node's `kube-proxy` Pod |
| `conntrack` table full | Intermittent drops across unrelated NATed Services on one node | `dmesg` (`nf_conntrack: table full`) and `nf_conntrack_count` vs `nf_conntrack_max` | Tune host/`kube-proxy` `conntrack` limits or reduce churn |

Because `kube-proxy` normally runs as a DaemonSet, deleting a single broken Pod causes the [DaemonSet controller to create a replacement on that same node](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/daemonset/#bare-pods). Match recovery scope to the fault: replace only the affected node's Pod rather than running `kubectl rollout restart daemonset/kube-proxy`, which unnecessarily restarts `kube-proxy` on every healthy node. Replacing a Pod briefly pauses rule updates on that node, so confirm the replacement is `Ready` and syncs rules afterwards.

## Decision Framework

Enter the ladder at the first observed symptom and verify each layer before moving outward.

```mermaid
flowchart TD
    A["Client cannot reach Service"] --> B{"EndpointSlices have usable endpoints and resolved PORTS?"}
    B -->|No addresses| C["Fix selector (watch omitted keys), Pod labels, or Pod creation"]
    B -->|Target port missing from PORTS| D["Fix named targetPort or protocol vs container/sidecar ports"]
    B -->|No ready or serving-terminating| E["Fix Pod readiness probe or application health"]
    B -->|Yes| F{"Direct Pod IP on resolved port works?"}
    F -->|No| G["Check NetworkPolicy, Pod routing, numeric targetPort, and container listener"]
    F -->|Yes| H{"ClusterIP and DNS work from client Pod?"}
    H -->|No| I["Check CoreDNS, NetworkPolicy, internalTrafficPolicy, client kube-proxy"]
    H -->|Yes| J{"External exposure type?"}
    J -->|NodePort| K["Check externalTrafficPolicy, local Pods, nodePortAddresses, node IP, firewalls"]
    J -->|LoadBalancer| L["Check .status.loadBalancer.ingress, loadBalancerClass, events, controller, health checks"]
    J -->|Ingress| M["Check controller Pods, IngressClass/classless config, Host/SNI, pathType, TLS Secret, backend Service"]
```

| Starting Symptom | First Check | If It Passes | If It Fails |
|------------------|-------------|--------------|-------------|
| DNS name fails inside cluster | Resolve name from a Pod; confirm Service exists in namespace | Check `ClusterIP` and EndpointSlices | Check CoreDNS, namespace, and Service name |
| `ClusterIP` refused or times out | `describe endpointslices -l kubernetes.io/service-name=<svc>` | Probe `<pod-ip>:<resolved-port>` directly | Fix selector, Pod labels, named `targetPort`, or Pod readiness |
| NodePort works from Pod, times out from laptop | Check `spec.externalTrafficPolicy` and Pod placement on that node | Check node IP routing, `nodePortAddresses`, host firewall, and cloud security groups | Target a node with a local Pod or switch policy to `Cluster` |
| `LoadBalancer` stays `<pending>` | Check `.status.loadBalancer.ingress`, Service events, `loadBalancerClass`, controller Pods | Check assigned IP, listeners, health checks, and firewall | Fix controller, `loadBalancerClass`, IP pool, credentials, or quota |
| Ingress returns `404` | Test with `-H "Host: <host>"`, check `ingressClassName`, host rule, `pathType` | Inspect backend Service and controller logs | Fix `ingressClassName`, host rule, or `pathType` |
| Many unrelated Services fail from one node | Compare clients on two nodes; check `kube-proxy` Pod, logs, and rules on failing node | Check CNI, NetworkPolicy, and `conntrack` | Repair or replace `kube-proxy` on that node |

Keep three error classes sharp:

- **Connection refused:** An active reject reached the client—typically `kube-proxy` rejecting a Service with zero usable endpoints cluster-wide (`iptables` mode), or a Pod's kernel rejecting a closed `targetPort`.
- **Timeout:** Packets are being silently dropped—such as `externalTrafficPolicy: Local` on a node with no local backend while remote backends exist, a NetworkPolicy, a firewall, or an unroutable IP.
- **HTTP `404` or `503`:** An HTTP proxy or app answered—narrowing the problem to Ingress routing rules (`404`), missing/unready backend endpoints (`503`), or application routing.

## Quiz

<details>
<summary>Question 1: Empty or unready endpoints behind a ClusterIP Service</summary>

Frontend Pods get `Connection refused` calling `backend-api`. `kubectl describe endpointslices -l kubernetes.io/service-name=backend-api` shows either `<unset>` addresses or only endpoints with `Ready: false` and `Serving: false` (`publishNotReadyAddresses` is false). Where do you look first?

**Answer:** Compare `spec.selector` on the Service with the backend Pod labels (if addresses are `<unset>`), or inspect Pod readiness probes and container health (if addresses are present with `Ready: false, Serving: false`). Remember that the short `kubectl get endpointslices` table hides conditions and truncates at 3 entries, so always check `describe` or `-o yaml` before concluding endpoints are usable. Do not edit `kube-proxy` or firewalls until EndpointSlices show usable backends.

</details>

<details>
<summary>Question 2: NodePort works from a Pod but times out from a laptop</summary>

A dashboard is exposed on `NodePort` `30080`. An in-cluster Pod reaches `http://<node-ip>:30080`, while a developer laptop times out at the same address. What should you check before editing firewall rules?

**Answer:** Check `spec.externalTrafficPolicy` and whether that node runs a backend Pod. Under `externalTrafficPolicy: Local` with local traffic detection (`detectLocalMode`) in `iptables` mode, a Pod's request can cross nodes while external traffic is dropped on any node without a local endpoint when remote backends exist. Only after confirming the policy is `Cluster` (or that the node hosts a local ready Pod) should you investigate external routes, `nodePortAddresses`, host firewalls, or cloud security groups.

</details>

<details>
<summary>Question 3: LoadBalancer stuck in pending</summary>

You apply a `type: LoadBalancer` manifest on a bare-metal cluster, and `EXTERNAL-IP` stays `<pending>`. What is the most likely cause?

**Answer:** No load balancer controller is running or claiming the Service's `spec.loadBalancerClass` (or an on-premises controller like MetalLB lacks an IP pool). Inspect `.status.loadBalancer.ingress`, Service events, `spec.loadBalancerClass`, and load balancer controller Pods—not application container logs.

</details>

<details>
<summary>Question 4: Ingress returns 404 despite healthy endpoints</summary>

An Ingress routes `myapp.example.com` to a healthy Service with ready endpoints, yet `curl http://<ingress-ip>` returns `404`. Why?

**Answer:** A `404` means the request reached the Ingress controller without matching a host/path rule—most often because testing by IP omitted `-H "Host: myapp.example.com"`, `spec.ingressClassName` does not match the controller's class, or `pathType` (`Exact` vs `Prefix`) rejected the path. Re-test with `-H "Host: myapp.example.com"` (or `--resolve` for HTTPS) and inspect `ingressClassName`, `IngressClass` objects, and controller logs.

</details>

<details>
<summary>Question 5: Numeric vs. named targetPort mismatch</summary>

An NGINX Pod listens on container port `80` named `http` (TCP). How do two single-port Service bugs look different in EndpointSlices: (a) `targetPort: 8080` and (b) `targetPort: http-web`?

**Answer:**
1. **`targetPort: 8080`:** The EndpointSlice lists the ready Pod IP with `PORTS: 8080`; traffic reaches the Pod on `8080` and gets `Connection refused`.
2. **`targetPort: http-web`:** The controller cannot match `http-web` on any container or restartable init container, so it omits that port—leaving `PORTS: <unset>`—and `kube-proxy` programs no backend mapping for that port.

In both cases Pod IPs still appear in the EndpointSlice, so always check `PORTS` alongside `ENDPOINTS`.

</details>

<details>
<summary>Question 6: Node-scoped ClusterIP failure across unrelated Services</summary>

A client Pod on `node-a` reaches several `ClusterIP` Services normally, while a client Pod on `node-b` fails against the same Services. What is the first diagnostic step?

**Answer:** The common denominator is `node-b`, pointing to `kube-proxy`, CNI, `internalTrafficPolicy: Local`, firewall, or `conntrack` on `node-b` rather than individual Service manifests. Inspect `kube-proxy` on `node-b` (Pod status, ConfigMap `mode:`, logs) and compare `node-b`'s kernel rules (`iptables-save` or `nft list table ip kube-proxy`) with `node-a`. If `kube-proxy` on `node-b` is wedged, delete only `node-b`'s `kube-proxy` Pod so the DaemonSet replaces it.

</details>

<details>
<summary>Question 7: Partial NodePort failures under externalTrafficPolicy Local</summary>

A `NodePort` Service sets `externalTrafficPolicy: Local` to preserve client source IPs. After a rollout, external requests succeed on some node IPs and time out on others. Why, and why can't you rely on `healthCheckNodePort` here?

**Answer:** With `externalTrafficPolicy: Local`, nodes without a local usable endpoint drop external traffic when backends exist on other nodes. Check `kubectl get pods -o wide` to see which nodes host backends. Kubernetes allocates `healthCheckNodePort` only for `type: LoadBalancer` Services with `externalTrafficPolicy: Local`—not for plain `type: NodePort` Services—so an external load balancer targeting a plain `NodePort` must health-check the application NodePort directly (or switch to a `LoadBalancer` Service or `externalTrafficPolicy: Cluster`).

</details>

## Hands-On Exercise

In this exercise, you spin up a local [kind](https://kind.sigs.k8s.io/) cluster running Kubernetes 1.37 (`kindest/node:v1.37.0`), deploy an `nginx:1.30` backend and a `busybox:1.36` client Pod in namespace `service-lab`, and work through five troubleshooting tasks plus one challenge. You need Docker, `kind` v0.33.0, and `kubectl` 1.36–1.38 ([Version Skew Policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl)). Run the cluster on a local workstation or throwaway VM; cluster creation takes one to two minutes plus image pull time on the first run. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

### Setup

In another terminal, run the `export` line first.

```bash
kind get clusters            # kubedojo-cka56 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-cka56.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-cka56 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
kubectl create namespace service-lab
kubectl config set-context --current --namespace=service-lab
kubectl wait --for=create serviceaccount/default --timeout=30s
kubectl create deployment web --image=nginx:1.30 --replicas=2 --port=80
kubectl run client --image=busybox:1.36 -- sleep 3600
kubectl rollout status deployment/web --timeout=180s
kubectl wait --for=condition=Ready pod/client --timeout=180s
```

Wait until `deployment "web" successfully rolled out` and `pod/client condition met` appear before starting Task 1.

### Task 1: Expose a ClusterIP Service and Inspect Its EndpointSlices

**Goal:** Expose Deployment `web` as a `ClusterIP` Service named `web` on port `80` (with an allocated ClusterIP, not `clusterIP: None`). Inspect its EndpointSlice conditions, observe the deprecation warning from `kubectl get endpoints web`, and verify `http://web` serves nginx from `client`.

<details>
<summary>Hint</summary>

Use `kubectl expose deployment web --port=80`, then run `kubectl describe endpointslices -l kubernetes.io/service-name=web` and `kubectl get endpoints web`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl expose deployment web --port=80
kubectl describe endpointslices -l kubernetes.io/service-name=web
kubectl get endpoints web
```

</details>

**Check Task 1:**

```bash
kubectl get svc web -o custom-columns='NAME:.metadata.name,TYPE:.spec.type,CLUSTER-IP:.spec.clusterIP,PORT:.spec.ports[0].port,TARGET:.spec.ports[0].targetPort'
kubectl get endpointslices -l kubernetes.io/service-name=web
kubectl exec client -- wget -qO- --timeout=3 http://web | grep -o '<title>.*</title>'
```

Expected: `web` shows `TYPE` `ClusterIP`, a `10.96.x.y` `CLUSTER-IP`, `PORT` `80`, and `TARGET` `80`; EndpointSlice lists two `10.244.0.x` endpoints on port `80`; and `wget` prints `<title>Welcome to nginx!</title>` (retry `wget` once if `kube-proxy` is still syncing).
If `TYPE` is not `ClusterIP`, `CLUSTER-IP` is `None`, `ENDPOINTS` shows `<unset>`, or `wget` fails, Task 1 is not done yet.

### Task 2: Diagnose and Repair a Multi-Key Selector Mismatch

Break `svc/web`'s selector with two wrong keys (`app: old` and `tier: api`) while the two `web` Pods stay healthy:

```bash
kubectl patch svc web --type=json -p '[{"op":"replace","path":"/spec/selector","value":{"app":"old","tier":"api"}}]'
```

Wait a few seconds for EndpointSlices and `kube-proxy` to update, then inspect the empty endpoints and confirm `http://web` fails with `Connection refused`:

```bash
kubectl get endpointslices -l kubernetes.io/service-name=web
kubectl exec client -- wget -qO- --timeout=3 http://web
```

Expected: `ENDPOINTS` prints `<unset>`, and `wget` fails with `Connection refused`.

**Goal:** Compare `svc/web`'s selector against the Pod labels, replace `/spec/selector` so it matches only `app=web` (removing `tier: api`), and verify two ready endpoints and HTTP access return.

<details>
<summary>Hint</summary>

A default strategic merge patch keeps omitted keys like `tier: api` and leaves endpoints empty; use `kubectl patch svc web --type=json` with `op: replace` on `/spec/selector`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl get svc web -o jsonpath='{.spec.selector}{"\n"}'
kubectl get pods --show-labels
kubectl patch svc web --type=json -p '[{"op":"replace","path":"/spec/selector","value":{"app":"web"}}]'
```

</details>

**Check Task 2:**

```bash
kubectl get svc web -o jsonpath='selector={.spec.selector}{"\n"}'
kubectl get endpointslices -l kubernetes.io/service-name=web
kubectl exec client -- wget -qO- --timeout=3 http://web | grep -o '<title>.*</title>'
```

Expected: `selector={"app":"web"}`, two `10.244.0.x` endpoints on port `80`, and `<title>Welcome to nginx!</title>`.
If `selector=` still contains `"old"` or `"tier":"api"`, `ENDPOINTS` is `<unset>`, or `wget` fails, Task 2 is not done yet.

### Task 3: Expose and Verify a NodePort Service

**Goal:** Expose Deployment `web` as a `NodePort` Service named `web-nodeport` on port `80` with default traffic policies (`Cluster`/`Cluster`), inspect all allocated NodePorts across namespaces, and confirm `client` reaches `http://$NODE_IP:$NODE_PORT` on a port in `30000-32767`.

Remember that an in-cluster Pod probe verifies the Kubernetes Service and `kube-proxy` NodePort path, not external host firewalls or cloud security groups.

<details>
<summary>Hint</summary>

Run `kubectl expose deployment web --type=NodePort --name=web-nodeport --port=80`, read the node `InternalIP` and `.spec.ports[0].nodePort`, and probe with `wget` from `client`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl expose deployment web --type=NodePort --name=web-nodeport --port=80
kubectl get svc -A -o custom-columns='NAMESPACE:.metadata.namespace,NAME:.metadata.name,TYPE:.spec.type,NODEPORTS:.spec.ports[*].nodePort'
```

</details>

**Check Task 3:**

```bash
kubectl get svc web-nodeport -o custom-columns='NAME:.metadata.name,TYPE:.spec.type,PORT:.spec.ports[0].port,TARGET:.spec.ports[0].targetPort,NODEPORT:.spec.ports[0].nodePort,EXT:.spec.externalTrafficPolicy,INT:.spec.internalTrafficPolicy'
NODE_IP=$(kubectl get node kubedojo-cka56-control-plane -o jsonpath='{.status.addresses[?(@.type=="InternalIP")].address}')
NODE_PORT=$(kubectl get svc web-nodeport -o jsonpath='{.spec.ports[0].nodePort}') && kubectl exec client -- wget -qO- --timeout=3 "http://$NODE_IP:$NODE_PORT" | grep -o '<title>.*</title>'
```

Expected: `web-nodeport` shows `TYPE` `NodePort`, `PORT` `80`, `TARGET` `80`, `NODEPORT` in `30000-32767`, `EXT` `Cluster`, `INT` `Cluster`, and `wget` prints `<title>Welcome to nginx!</title>`.
If `TYPE` is not `NodePort`, `NODEPORT` is empty or outside `30000-32767`, either traffic policy is not `Cluster`, or `wget` fails, Task 3 is not done yet.

### Task 4: Diagnose and Fix a Wrong Numeric `targetPort`

Create Service `wrong-port` mapping port `80` to `targetPort: 8080`:

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Service
metadata:
  name: wrong-port
spec:
  selector:
    app: web
  ports:
  - port: 80
    targetPort: 8080
EOF
```

Observe that EndpointSlices **are** populated (on port `8080`), yet `http://wrong-port` gets `Connection refused` while a direct Pod probe on port `80` succeeds:

```bash
kubectl get endpointslices -l kubernetes.io/service-name=wrong-port
kubectl exec client -- wget -qO- --timeout=3 http://wrong-port
POD_IP=$(kubectl get pods -l app=web -o jsonpath='{.items[0].status.podIP}')
kubectl exec client -- wget -qO- --timeout=3 "http://$POD_IP:80" | grep -o '<title>.*</title>'
```

Expected: EndpointSlice lists both `web` Pod IPs with `PORTS` `8080`, `http://wrong-port` fails with `Connection refused`, and `http://$POD_IP:80` prints `<title>Welcome to nginx!</title>`.

**Goal:** Patch `svc/wrong-port` so `targetPort` is `80`, confirm EndpointSlices update to port `80`, and verify `http://wrong-port` serves nginx.

<details>
<summary>Hint</summary>

Replace `/spec/ports/0/targetPort` on `svc/wrong-port` with `80` using `kubectl patch --type=json`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl patch svc wrong-port --type=json -p '[{"op":"replace","path":"/spec/ports/0/targetPort","value":80}]'
```

</details>

**Check Task 4:**

```bash
kubectl get svc wrong-port -o custom-columns='NAME:.metadata.name,PORT:.spec.ports[0].port,TARGET:.spec.ports[0].targetPort'
kubectl get endpointslices -l kubernetes.io/service-name=wrong-port
kubectl exec client -- wget -qO- --timeout=3 http://wrong-port | grep -o '<title>.*</title>'
```

Expected: `wrong-port` shows `PORT` `80` and `TARGET` `80`, EndpointSlice shows `PORTS` `80` with two Pod IPs, and `wget` prints `<title>Welcome to nginx!</title>`.
If `TARGET` or EndpointSlice `PORTS` still shows `8080` or `wget` fails, Task 4 is not done yet.

### Task 5: Diagnose a Pending LoadBalancer and Clean It Up

Create a `LoadBalancer` Service named `web-lb`:

```bash
kubectl expose deployment web --type=LoadBalancer --name=web-lb --port=80
```

Because `kind` has no load balancer controller installed by default, `EXTERNAL-IP` stays `<pending>` while the underlying EndpointSlices and allocated NodePort still work:

```bash
kubectl get svc web-lb
kubectl get svc web-lb -o jsonpath='class={.spec.loadBalancerClass} status={.status.loadBalancer}{"\n"}'
kubectl describe svc web-lb | sed -n '/^Events:/,$p'
NODE_IP=$(kubectl get node kubedojo-cka56-control-plane -o jsonpath='{.status.addresses[?(@.type=="InternalIP")].address}')
LB_PORT=$(kubectl get svc web-lb -o jsonpath='{.spec.ports[0].nodePort}') && kubectl exec client -- wget -qO- --timeout=3 "http://$NODE_IP:$LB_PORT" | grep -o '<title>.*</title>'
```

Expected: `EXTERNAL-IP` is `<pending>`, `class= status={}` is empty, `Events:` shows `<none>`, and `wget` through `$LB_PORT` prints `<title>Welcome to nginx!</title>`.

**Goal:** Delete `svc/web-lb` while keeping `web`, `web-nodeport`, and `wrong-port` intact. Notice that `kubectl delete` prints the namespace (`service "web-lb" deleted from service-lab namespace`), added in Kubernetes 1.34 ([v1.34 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.34.md)). <!-- exam-version-literal: historical 1.34 -->

<details>
<summary>Hint</summary>

Run `kubectl delete svc web-lb`, then list the remaining Services.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl delete svc web-lb
```

</details>

**Check Task 5:**

```bash
kubectl get svc web-lb --ignore-not-found -o name
kubectl get svc web web-nodeport wrong-port -o custom-columns='NAME:.metadata.name,TYPE:.spec.type'
```

Expected: the first command prints nothing, and the second lists `web` (`ClusterIP`), `web-nodeport` (`NodePort`), and `wrong-port` (`ClusterIP`).
If `service/web-lb` still appears or any of the three remaining Services is missing, Task 5 is not done yet.

### Challenge: Replace One Node's `kube-proxy` Pod and Prove New Rules

Our single-node `kind` cluster (`kubedojo-cka56-control-plane`) stands in for one diagnosed node in a multi-node cluster.

**Goal:** Check `kube-proxy`'s configured mode (`iptables`) and recent logs, save the current `kube-proxy` Pod name in `OLD_PROXY`, delete only that Pod so the DaemonSet creates a replacement on the same node, wait for the DaemonSet to settle, expose Deployment `web` as a new `ClusterIP` Service named `proxy-check` on port `80`, and prove the replacement programmed live `iptables` rules (`KUBE-SVC-` and `DNAT --to-destination`) and serves `http://proxy-check`.

<details>
<summary>Hint</summary>

Read `mode:` from `configmap/kube-proxy` in `kube-system`, find the Pod with `--field-selector spec.nodeName=kubedojo-cka56-control-plane -o name`, check its logs, delete only `"$OLD_PROXY"`, wait with `kubectl -n kube-system rollout status daemonset/kube-proxy --timeout=120s`, expose `proxy-check`, and inspect `docker exec kubedojo-cka56-control-plane iptables-save`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\.conf}' | grep -E '^mode:'
OLD_PROXY=$(kubectl -n kube-system get pods -l k8s-app=kube-proxy --field-selector spec.nodeName=kubedojo-cka56-control-plane -o name)
kubectl -n kube-system logs "$OLD_PROXY" --tail=50
kubectl -n kube-system delete "$OLD_PROXY"
kubectl -n kube-system rollout status daemonset/kube-proxy --timeout=120s
kubectl expose deployment web --name=proxy-check --port=80
```

</details>

**Check Challenge:**

```bash
echo "old=${OLD_PROXY#pod/}" && kubectl -n kube-system get pods -l k8s-app=kube-proxy --field-selector spec.nodeName=kubedojo-cka56-control-plane -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,NODE:.spec.nodeName'
docker exec kubedojo-cka56-control-plane iptables-save | grep -E 'service-lab/proxy-check.*(KUBE-SVC-|DNAT --to-destination)'
kubectl exec client -- wget -qO- --timeout=3 http://proxy-check | grep -o '<title>.*</title>'
```

Expected: `old=<previous-pod>` followed by a **different** `kube-proxy-...` Pod name with `READY` `True` on `kubedojo-cka56-control-plane` (wait a few seconds and retry if the replacement Pod is still starting); `iptables-save` prints `KUBE-SVC-` and `DNAT --to-destination` lines for `service-lab/proxy-check`; and `wget` prints `<title>Welcome to nginx!</title>`.
If `NAME` still matches `old=`, `READY` is not `True`, `service-lab/proxy-check` has no `KUBE-SVC-`/`DNAT` rules, or `wget` fails, the Challenge is not done yet.

### Cleanup

```bash
kind delete cluster --name kubedojo-cka56
rm -f "$HOME/kubedojo-cka56.yaml"
```

Expected: `Deleting cluster "kubedojo-cka56"` and `$HOME/kubedojo-cka56.yaml` removed.

## Learner Check

A `ClusterIP` Service resolves by DNS, yet client Pods time out connecting to it. Its EndpointSlices show two `ready: true` backends on port `80`, and a direct client-Pod probe to each Pod IP on port `80` succeeds. Which layers do you inspect next before changing Pod labels or restarting the Deployment?

---

## Sources

Kubernetes behavior was verified against the Kubernetes 1.37 documentation (`v1-37.docs.kubernetes.io`), the `v1.37.0` source tag, and the 1.34–1.37 changelogs; kind behavior against kind `v0.33.0`. <!-- exam-version-literal: historical 1.34 1.37 -->

- [Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/) and [Service API reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/) — Service types, `port` vs `targetPort`, NodePort range `30000-32767` and static/dynamic bands, `nodePortAddresses`, `allocateLoadBalancerNodePorts`, `loadBalancerClass`, `ipMode`, deprecated `loadBalancerIP` (v1.24), deprecated `externalIPs` (v1.36), deprecated `v1` Endpoints (v1.33) and 1,000-endpoint truncation, headless Services, and `ExternalName`. <!-- exam-version-literal: historical 1.24 1.33 1.36 -->
- [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/) — `ready`, `serving`, and `terminating` conditions, terminating-endpoint fallback, slice distribution, and Services without selectors.
- [Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/) — `kube-proxy` modes (`iptables` default in 1.37, `nftables` GA in 1.33, `ipvs` deprecated in 1.35 / disabled by default in 1.40 / removed in 1.43), `internalTrafficPolicy`, `externalTrafficPolicy`, and `trafficDistribution` (`PreferSameZone`, `PreferSameNode`). <!-- exam-version-literal: historical 1.33 1.35 1.37 1.40 1.43 -->
- [Debug Services](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/) and [Using Source IP](https://v1-37.docs.kubernetes.io/docs/tutorials/services/source-ip/) — Service troubleshooting ladder, SNAT under `Cluster` policy, and source IP preservation under `Local` policy.
- [Ingress](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/), [Ingress NGINX Retirement](https://kubernetes.io/blog/2025/11/11/ingress-nginx-retirement/), [Project Contour Ingress docs](https://projectcontour.io/docs/main/config/ingress/#ingressclass-and-ingressclass-name), [Traefik Ingress status docs](https://doc.traefik.io/traefik/providers/kubernetes-ingress/#ingressendpointpublishedservice), and [curl `--insecure`](https://curl.se/docs/manpage.html#--insecure) — frozen GA Ingress API, Gateway API recommendation, March 2026 `ingress-nginx` retirement, `IngressClass`, `pathType`, TLS Secrets, and SNI verification.
- [Cloud Controller Manager](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/cloud-controller/), [Network Policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/), [DaemonSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/daemonset/#bare-pods), [`kubectl patch`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_patch/#options), [kube-proxy configuration](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kube-proxy-config.v1alpha1/), [Feature Gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/), and [Version Skew Policy: kubectl](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl).
- Kubernetes `v1.37.0` source: [`deprecation.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/deprecation/deprecation.go), [`printers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go), [`endpointslice/utils.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/utils.go), [`endpointslice/reconciler.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/reconciler.go), [`pkg/proxy/topology.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/topology.go), [`iptables/proxier.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go), [`nftables/proxier.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/nftables/proxier.go), [`service_health.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/healthcheck/service_health.go), [`server_linux.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-proxy/app/server_linux.go), [`alloc.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/service/storage/alloc.go), [`warnings.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/api/service/warnings.go), and [`strategicpatch/patch.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apimachinery/pkg/util/strategicpatch/patch.go).
- Kubernetes changelogs: [v1.34](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.34.md), [v1.35](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md), [v1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md), [v1.37](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md). <!-- exam-version-literal: historical 1.34 1.35 1.36 1.37 -->
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), [kind configuration](https://kind.sigs.k8s.io/docs/user/configuration/#kube-proxy-mode), and [kind LoadBalancer](https://kind.sigs.k8s.io/docs/user/loadbalancer/).

## Next Module

Continue to [Module 5.7: Logging & Monitoring](../module-5.7-logging-monitoring/) to learn how logs and metrics sharpen troubleshooting once the traffic path is understood.
