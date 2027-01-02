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
> **Time to Complete**: 45 minutes — an unmeasured planning estimate for the reading and the exercise; lab cluster creation and image pulls are excluded.
>
> **Prerequisites**: [Module 5.5 (Network Troubleshooting)](../module-5.5-networking/), [Module 3.1 (Services)](../../part3-services-networking/module-3.1-services/), [Module 3.2 (Endpoints)](../../part3-services-networking/module-3.2-endpoints/), [Module 3.3 (DNS)](../../part3-services-networking/module-3.3-dns/), [Module 3.4 (Ingress)](../../part3-services-networking/module-3.4-ingress/)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Lesson checked against the Kubernetes 1.37 documentation, release notes, and v1.37.0 source code on 2027-01-02; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Diagnose** Service connectivity failures using the EndpointSlice, selector, port-mapping, and Pod readiness chain.
- **Fix** Services with missing or unusable endpoints by correcting label selectors, checking Pod readiness, and verifying numeric or named port mappings.
- **Debug** NodePort, LoadBalancer, and Ingress access by separating Kubernetes routing behavior from infrastructure exposure failures.
- **Trace** a Service request through DNS, EndpointSlices, `kube-proxy` rules, and backend Pods.

## Why This Module Matters

Hypothetical scenario: a frontend Deployment is healthy, its logs show repeated connection failures to `http://backend-api`, and the backend Pods appear to be running. The application team wants to restart everything, the platform team suspects NetworkPolicy, and the incident channel is filling with guesses. Lesson advice. A disciplined Service troubleshooting path prevents that drift because it tests one concrete question at a time: can the name resolve, does the Service have usable endpoints and ports in its EndpointSlices, does the backend respond directly, and does the failure depend on the client's node or network?

A Kubernetes [Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/) exposes an application running on a set of Pods behind a stable network name and, for most Service types, a stable virtual IP address. Pods can be created, deleted, and replaced with new IP addresses while clients keep talking to the same Service name. That stability hides several moving parts: the Service API object, label selectors, [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/), Pod readiness conditions, [`kube-proxy`](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/) rules on each node, node firewalls, external load balancers, and sometimes an [Ingress](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/) controller. When a Service fails, the symptom is usually short, but the root cause can live at any layer between DNS and the container process.

This module teaches a repeatable troubleshooting loop for clusters running the exam version, Kubernetes {{exam-version cka}}. You will learn how `ClusterIP`, `NodePort`, `LoadBalancer`, `ExternalName`, headless Services, and Ingress work, then use that model to pick the cheapest confirming check first. Lesson advice. The goal is not to memorize every command; the goal is to follow a small diagnostic routine that works under exam time pressure and holds up in production.

Lesson advice. A reception-desk analogy helps keep the exposure layers separate as long as you remember it is a rough model, not a packet diagram. A `ClusterIP` Service is an internal desk that only callers inside the building can reach. A `NodePort` Service opens a numbered window on each node that serves NodePorts (by default every node, on the addresses `nodePortAddresses` selects). A `LoadBalancer` Service asks an external provider to build a public entrance outside the building. An `Ingress` is a lobby directory that reads the requested HTTP host and path, then directs the caller to the matching backend Service. Each outer layer can fail while the inner layer works, so troubleshooting follows the path the packet takes.

## Part 1: Build the Service Mental Model

A common mistake in Service troubleshooting is treating every Service type as if it routes traffic the same way. Kubernetes defines four [Service types](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#publishing-services-service-types) (`ClusterIP`, `NodePort`, `LoadBalancer`, and `ExternalName`) plus headless Services (`clusterIP: None`). `NodePort` includes a `ClusterIP` by default, and `LoadBalancer` allocates a `ClusterIP` and by default a `NodePort` too, unless [`spec.allocateLoadBalancerNodePorts: false`](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#load-balancer-nodeport-allocation) is set for a load balancer that routes directly to Pods. [`ExternalName`](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#externalname) works differently: it returns a DNS `CNAME` record for `spec.externalName` with no proxying, so `kube-proxy` and EndpointSlices are not the checks for an `ExternalName` Service. A [headless Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#headless-services) (`spec.clusterIP: None`) allocates no virtual IP and is not handled by `kube-proxy`; instead, cluster DNS returns the backend Pod IP addresses directly.

```text
┌──────────────────────────────────────────────────────────────┐
│                    SERVICE TYPES                              │
│                                                               │
│   ClusterIP (default)                                         │
│   ┌─────────────────────────────────────────────────────┐    │
│   │ Internal only, virtual IP, no external access       │    │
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
│   │ No virtual IP, no kube-proxy, DNS returns Pod IPs   │    │
│   └─────────────────────────────────────────────────────┘    │
│                                                               │
└──────────────────────────────────────────────────────────────┘
```

A Service object describes desired routing, not proof that packets flow. For a standard selector-based `ClusterIP`, `NodePort`, or `LoadBalancer` Service, the selector must match Pod labels, the [EndpointSlice controller](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/) must publish backend addresses and resolved ports, at least one backend must be usable (`ready: true`, or `serving: true` and `terminating: true` when no ready backend remains), [`kube-proxy`](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/) (or a network plugin replacement) must program node forwarding rules, and the destination container must listen on the resolved target port. If any link in that chain breaks, `kubectl get svc` can still look normal while clients fail.

`kube-proxy` is the per-node network proxy that watches Service and EndpointSlice objects from the API server and programs kernel packet-forwarding rules on each Linux node ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-modes)).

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
│   │ nftables mode: the "kube-proxy" nftables table      │    │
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

**Pause and predict:** If `kube-proxy` crashes on a single node, which client Pods do you expect to lose access to a `ClusterIP` Service, and what comparison would confirm that scope before you edit the Service manifest?

<details>
<summary>Check your prediction</summary>

Clients on that node may lose `ClusterIP` access once Service or endpoint changes occur, but kernel rules already installed on that node can keep forwarding to unchanged backends until they go stale ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-modes)). Because `kube-proxy` programs rules locally on each node, other nodes continue translating Services independently. Confirm the node scope by sending the same request from client Pods on two different nodes before editing the Service manifest.

</details>

Lesson advice. Write down the exact request URL, the client Pod name and node, and the exact error message before changing anything, so each later test compares like with like.

Lesson advice. Troubleshooting is faster when you separate control-plane objects from data-plane behavior. Control-plane objects include the Service manifest, selector, EndpointSlices, Ingress object, and Kubernetes events. Data-plane behavior includes DNS resolution, `kube-proxy` kernel rules, node ports, external load balancer listeners, NetworkPolicy enforcement, and the listening socket inside the backend container. Check the cheaper control-plane objects first, then run targeted data-plane probes to test the hypothesis they point to.

## Part 2: Diagnose ClusterIP from EndpointSlices Backward

`ClusterIP` is the base layer for most Service debugging because `NodePort` and `LoadBalancer` Services share the same selector, EndpointSlice, and backend Pod path ([Debug Services](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/)). If the `ClusterIP` path is broken, testing `NodePort` or `LoadBalancer` adds extra layers without fixing the underlying failure. Start by checking EndpointSlices, because they show whether Kubernetes found matching Pods, what port numbers it resolved, and what readiness conditions each endpoint currently has.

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

### Read EndpointSlices Instead of the Deprecated Endpoints API

An empty endpoint list usually means the Service selector does not match any Pod labels, or no matching Pod has an IP address yet ([Debug Services](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/#does-the-service-have-any-endpointslices)). Read endpoints from the `discovery.k8s.io/v1` [EndpointSlice API](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/). The older `v1` [Endpoints API was deprecated in Kubernetes v1.33](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#endpoints): it cannot represent dual-stack Services, lacks metadata needed by features such as `trafficDistribution`, and [truncates Services with more than 1000 endpoints](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#over-capacity-endpoints) with the annotation `endpoints.kubernetes.io/over-capacity: truncated`. On Kubernetes {{exam-version cka}}, `kubectl get endpoints` still answers, but the API server attaches a warning that `kubectl` prints first: `Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice` ([`deprecation.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/deprecation/deprecation.go)). <!-- exam-version-literal: historical 1.33 --> <!-- exam-version-literal: example 1.37 -->

Read the EndpointSlice output carefully because the short table hides endpoint conditions. A selected Pod that has an IP address appears in the EndpointSlice even when it is not Ready. The `kubectl get endpointslices` table prints every address without its conditions, and prints `<unset>` when the list of addresses or ports is empty ([`printers.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go)). A populated `ENDPOINTS` column therefore does not prove that any endpoint is Ready or that the slice has a usable port. Use `kubectl describe endpointslices`, `-o yaml`, or JSONPath to inspect the `PORTS` list and each endpoint's [`ready`, `serving`, and `terminating` conditions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions). <!-- exam-version-literal: example 1.37 -->

Three rules govern how Kubernetes sets and uses those conditions in Kubernetes {{exam-version cka}}:

1. **Normal pods:** `serving` tracks the Pod's `Ready` condition, `terminating` is `true` once the Pod has a deletion timestamp, and `ready` is `serving && !terminating` ([`endpointslice/utils.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/utils.go#L38-L50)). While at least one `ready: true` endpoint exists, `kube-proxy` sends new connections to ready endpoints rather than unready or terminating ones. <!-- exam-version-literal: example 1.37 -->
2. **Terminating fallback:** When no `ready: true` endpoints remain (cluster-wide for `Cluster` policy, or on the local node for `Local` policy), `kube-proxy` falls back to endpoints that are both `serving: true` and `terminating: true` so traffic is not dropped during rolling updates ([EndpointSlices Conditions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions); [`pkg/proxy/topology.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/topology.go#L57-L120)). Seeing `ready: false` alone therefore does not guarantee connection refusal if `serving: true` and `terminating: true`. <!-- exam-version-literal: example 1.37 -->
3. **`publishNotReadyAddresses: true`:** When a Service sets [`spec.publishNotReadyAddresses: true`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/), the EndpointSlice controller sets `ready: true` on selected Pods even while `serving` is `false` or `terminating` is `true` ([`endpointslice/utils.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/utils.go#L41-L44)). <!-- exam-version-literal: example 1.37 -->

The commands below are **read-only syntax** with uppercase placeholders (`SERVICE_NAME`, `NAMESPACE`, `CLIENT_POD`, `POD_IP`, `RESOLVED_PORT`, `SELECTOR`). Replace the placeholders for your cluster or use the isolated `svclab` helper in the [Hands-On Exercise](#hands-on-exercise-service-troubleshooting-scenarios).

```bash
# Read-only syntax: inspect a ClusterIP Service and its EndpointSlices
kubectl -n NAMESPACE get svc SERVICE_NAME
kubectl -n NAMESPACE describe svc SERVICE_NAME

# Read-only syntax: list EndpointSlices (ENDPOINTS or PORTS shows <unset> when empty)
kubectl -n NAMESPACE get endpointslices -l kubernetes.io/service-name=SERVICE_NAME

# Read-only syntax: inspect resolved ports and ready, serving, terminating conditions
kubectl -n NAMESPACE describe endpointslices -l kubernetes.io/service-name=SERVICE_NAME
kubectl -n NAMESPACE get endpointslices -l kubernetes.io/service-name=SERVICE_NAME \
  -o jsonpath='{range .items[*]}ports={.ports[*].port}{"\n"}{range .endpoints[*]}{.addresses[0]}{" ready="}{.conditions.ready}{" serving="}{.conditions.serving}{" terminating="}{.conditions.terminating}{"\n"}{end}{end}'

# Read-only syntax: compare Service selector against Pod labels
kubectl -n NAMESPACE get svc SERVICE_NAME -o jsonpath='{.spec.selector}{"\n"}'
kubectl -n NAMESPACE get pods --show-labels

# Read-only syntax: inspect Pod readiness and container port definitions
kubectl -n NAMESPACE get pods -l SELECTOR -o wide
kubectl -n NAMESPACE get pods -l SELECTOR -o jsonpath='{range .items[*]}{.metadata.name}{" "}{.spec.containers[*].ports}{"\n"}{end}'

# Read-only syntax: probe a backend Pod directly from a client Pod
# Lesson advice. Many container images omit netstat and ss, so a client probe works on more images.
kubectl -n NAMESPACE exec CLIENT_POD -- wget -qO- --timeout=2 http://POD_IP:RESOLVED_PORT
```

A Service selector is a map of exact label key-value pairs ([Service API reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/)). A selector of `app: backend` does not match `app.kubernetes.io/name: backend`, `app: backend-api`, or `tier: backend`. When comparing selectors to Pod labels, check every key as well as every value; a Pod must carry all keys in the selector with matching values.

Be careful when updating a Service selector with `kubectl patch`. By default, `kubectl patch` uses a **strategic merge patch** ([`kubectl patch` options](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_patch/#options)). Merging a map preserves keys you did not mention ([`strategicpatch/patch.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apimachinery/pkg/util/strategicpatch/patch.go#L1360-L1378)). If a Service has `selector: {app: old, tier: api}` and you run a strategic merge patch with `{"spec":{"selector":{"app":"web"}}}`, Kubernetes produces `selector: {app: web, tier: api}`. If the target Pods carry only `app=web`, endpoints stay empty even though the patch succeeded. To replace the entire selector map cleanly, use a JSON patch (`--type=json` with `op: replace` on `/spec/selector`) or set removed keys to `null`. <!-- exam-version-literal: example 1.37 -->

```bash
# Preview syntax (--dry-run=client): replace an entire selector map without leaving old keys behind
kubectl -n NAMESPACE patch svc SERVICE_NAME --type=json \
  -p '[{"op":"replace","path":"/spec/selector","value":{"app":"APP_LABEL"}}]' \
  --dry-run=client -o yaml
```

| Issue | Typical Symptom | Primary Check | Fix |
|-------|-----------------|---------------|-----|
| No endpoints | Connection refused (`kube-proxy` in iptables mode installs a `REJECT` rule when no endpoints exist) | `kubectl -n NAMESPACE get endpointslices -l kubernetes.io/service-name=SERVICE_NAME` shows `<unset>` | Fix selector (replace omitted keys too) or Pod labels |
| Pod not Ready | Endpoint listed with `ready: false` (and `serving: false`); refused when no usable endpoint remains | `kubectl -n NAMESPACE describe endpointslices -l kubernetes.io/service-name=SERVICE_NAME`, `kubectl -n NAMESPACE get pods` | Fix readiness probe or application health |
| Misspelled named `targetPort` | EndpointSlice lists Pod IPs but `PORTS` is `<unset>`; `kube-proxy` programs no backend for that Service port | Compare `svc` `targetPort` name with Pod `spec.containers[].ports[].name` and EndpointSlice `PORTS` | Match `targetPort` to the container port name (or use the numeric port) |
| Wrong numeric `targetPort` | EndpointSlice lists Pod IPs with the wrong numeric port; usually connection refused (timeout if dropped) | Compare EndpointSlice `PORTS` to the port the container listens on; probe `POD_IP` directly | Fix `targetPort` or container listen port |
| App not listening | Direct Pod probe fails on the expected port | Client probe to `POD_IP:RESOLVED_PORT`, Pod logs | Fix application process or listen address (`0.0.0.0` vs `127.0.0.1`) |
| `kube-proxy` down on one node | Existing rules on that node go stale; new Services or endpoint updates fail from that node while other nodes keep working | Compare client Pods on two nodes; check `kube-proxy` Pod and logs on the failing node | Repair or replace the failing node's `kube-proxy` Pod |

### Separate Numeric and Named `targetPort` Mismatches

Service port definitions use two distinct fields ([Port definitions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#field-spec-ports)). `port` is the Service port that clients connect to. `targetPort` is the port on the backend Pod where traffic is forwarded; if omitted, it defaults to the same value as `port`.

A `targetPort` can be either a **number** (such as `8080`) or a **name** (such as `http`) that refers to a `spec.containers[].ports[].name` entry on each selected Pod. Those two forms fail in different ways, and you should check the EndpointSlice `PORTS` column before running a direct Pod probe:

- **Wrong numeric `targetPort`:** The EndpointSlice controller accepts the number without checking whether anything listens there. The EndpointSlice lists the ready Pod IPs and that numeric port (for example `PORTS: 8080`). Traffic reaches the Pod IP on port `8080`, and the Pod refuses the connection if nothing listens there.
- **Misspelled named `targetPort`:** The EndpointSlice controller calls `FindPort` to resolve the port name against each Pod's `spec.containers[].ports` list ([`endpointslice/utils.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/utils.go#L76-L95)). If the name does not exist on the Pod, the controller skips that port, still publishes the Pod address in the EndpointSlice with empty `PORTS` (`<unset>`), and `kube-proxy` has no endpoint-to-port mapping for that Service port ([`reconciler.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/reconciler.go#L169-L210); [`endpointslicecache.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/endpointslicecache.go#L168-L180)). Substituting a port name string into `http://POD_IP:TARGET_PORT` will not test the numeric listener, so check the EndpointSlice `PORTS` and the Pod's container port names first. <!-- exam-version-literal: example 1.37 -->

```yaml
# Manifest example: ClusterIP Service mapping port 80 to container port 8080
apiVersion: v1
kind: Service
metadata:
  name: SERVICE_NAME
spec:
  selector:
    app: APP_LABEL
  ports:
  - name: http        # Service port name (required when a Service has multiple ports)
    port: 80          # Port clients use to connect to the Service
    targetPort: 8080  # Numeric port or container port name on the backend Pod
    protocol: TCP     # TCP (default), UDP, or SCTP
```

```bash
# Read-only syntax: inspect Service port mapping and EndpointSlice resolved ports
kubectl -n NAMESPACE get svc SERVICE_NAME -o jsonpath='{.spec.ports}{"\n"}'
kubectl -n NAMESPACE get endpointslices -l kubernetes.io/service-name=SERVICE_NAME

# Read-only syntax: test the backend Pod IP directly on the resolved numeric port
kubectl -n NAMESPACE exec CLIENT_POD -- wget -qO- --timeout=2 http://POD_IP:RESOLVED_PORT
```

Lesson advice. Direct Pod IP testing proves only whether the container is listening on that IP and port. If EndpointSlices are empty or missing the resolved port, a passing direct Pod IP test does not mean the Service is healthy; clients calling the Service name will still fail until the selector, readiness, or `targetPort` mismatch is fixed.

Remember two additional EndpointSlice details on larger clusters. A Service with many Pods can span multiple EndpointSlice objects (the controller targets 100 endpoints per slice by default), so filter by the label `kubernetes.io/service-name=SERVICE_NAME` rather than guessing one slice name ([EndpointSlices distribution](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#distribution-of-endpointslices)). A [Service without a selector](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#services-without-selectors) does not get automatic slices from the EndpointSlice controller; an operator or custom controller must manage its EndpointSlices directly.

## Part 3: Debug NodePort and Traffic Policies

A [`NodePort` Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#type-nodeport) allocates a port from the cluster's `--service-node-port-range` (default `30000-32767`) and programs each node to proxy traffic arriving on that port to the Service's backends. Lesson advice. Keep two questions separate when debugging a NodePort: first, does the Service work internally through its `ClusterIP` and EndpointSlices; second, can the target client reach the chosen node IP and `nodePort`?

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

### Node Addresses, Traffic Policies, and `trafficDistribution`

In the default [`externalTrafficPolicy: Cluster`](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#external-traffic-policy) mode, any healthy node that is not being deleted can receive NodePort traffic and forward it to a backend Pod on another node. Because that forwarding can cross nodes, `kube-proxy` applies source NAT (SNAT) by default, replacing the client's source IP with a node address ([Using Source IP](https://v1-37.docs.kubernetes.io/docs/tutorials/services/source-ip/#source-ip-for-services-with-type-nodeport)). In `externalTrafficPolicy: Local` mode, a node forwards external traffic only to endpoints on that same node (ready endpoints first, or serving-and-terminating endpoints if all local endpoints are terminating), which preserves the client source IP in most cases; nodes with no local endpoint do not forward external traffic for that Service and in `iptables` mode install a `DROP` rule commented `has no local endpoints` ([`iptables/proxier.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go#L904-L913)). <!-- exam-version-literal: example 1.37 -->

Watch for an important trap when comparing an in-cluster Pod test with an external laptop test. Under `externalTrafficPolicy: Local`, when `kube-proxy` has local traffic detection implemented in `iptables` mode, traffic from a local Pod or from the host node itself to `<NODE_IP>:<NODE_PORT>` is routed through the cluster policy chain and can reach a backend on another node, whereas external traffic from a laptop is dropped on any node without a local endpoint ([`iptables/proxier.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go#L1115-L1151)). Therefore, if a Pod reaches `<NODE_IP>:<NODE_PORT>` while a laptop times out at the same address, check `spec.externalTrafficPolicy` and Pod placement on that node **before** assuming a firewall or security group is dropping packets. <!-- exam-version-literal: example 1.37 -->

Which node IP addresses answer a NodePort also depends on `kube-proxy` configuration ([IP address configuration for NodePort Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#service-nodeport-custom-listen-address)). In `iptables` mode, NodePorts answer on all local node addresses by default. In `nftables` mode, NodePorts answer only on the node's primary IPv4/IPv6 addresses recorded on the Node object (`primary`). The `kube-proxy` flag `--nodeport-addresses` (config field `nodePortAddresses`) overrides this default, so a NodePort answering on one node IP and not another can be intentional configuration rather than a fault.

Three related Service fields shape routing and health checks:

- **[`spec.healthCheckNodePort`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/):** Allocated automatically for `LoadBalancer` Services with `externalTrafficPolicy: Local`. `kube-proxy` serves HTTP `200` on that port when the node has at least one local endpoint and `503` when it has none, so external load balancers skip nodes without local backends ([`service_health.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/healthcheck/service_health.go)). <!-- exam-version-literal: example 1.37 -->
- **[`spec.internalTrafficPolicy`](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#internal-traffic-policy):** Controls in-cluster traffic (`Cluster` default, or `Local`). With `Local`, `kube-proxy` routes `ClusterIP` traffic only to endpoints on the client's own node (ready first, then serving-and-terminating if none is ready) and drops traffic when that node has no local endpoint.
- **[`spec.trafficDistribution`](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#traffic-distribution):** Expresses a routing preference rather than a hard drop. `PreferSameZone` and `PreferSameNode` graduated to GA in Kubernetes 1.35 and fall back to the rest of the cluster when no nearby endpoint exists; the older alias `PreferClose` was deprecated in 1.35 and returns the API warning `spec.trafficDistribution: "PreferClose" is deprecated; use "PreferSameZone"` ([Kubernetes v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md); [`pkg/api/service/warnings.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/api/service/warnings.go#L80-L82)). A `Local` traffic policy takes precedence over `trafficDistribution` for its traffic type ([Interaction with Traffic Policies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#interaction-with-traffic-policies)). <!-- exam-version-literal: historical 1.35 --> <!-- exam-version-literal: example 1.37 -->

### NodePort Allocation Collisions

If creating a Service with a specific `nodePort` fails with a port-allocation error, do not rely on `ss -tlnp` or `netstat -tlnp` on a node to find the owner. In `iptables` and `nftables` modes, `kube-proxy` forwards NodePorts via kernel netfilter rules without opening a listening host socket. The collision happens inside the API server's NodePort allocator across all namespaces, which tracks both `spec.ports[].nodePort` and `spec.healthCheckNodePort` ([`service/storage/alloc.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/service/storage/alloc.go#L481-L545)). For the default `30000-32767` range, Kubernetes reserves `30000-30085` as a static band and `30086-32767` as a dynamic band to reduce manual/automatic collisions ([Reserve NodePort ranges](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#avoid-nodeport-collisions)). <!-- exam-version-literal: example 1.37 -->

```bash
# Read-only syntax: inspect NodePort, traffic policies, and healthCheckNodePort
kubectl -n NAMESPACE get svc SERVICE_NAME \
  -o jsonpath='np={.spec.ports[0].nodePort} ext={.spec.externalTrafficPolicy} int={.spec.internalTrafficPolicy} dist={.spec.trafficDistribution} hc={.spec.healthCheckNodePort}{"\n"}'

# Read-only syntax: list every NodePort and healthCheckNodePort allocated across all namespaces
kubectl get svc -A \
  -o jsonpath='{range .items[*]}{.metadata.namespace}{"/"}{.metadata.name}{" nodePorts="}{.spec.ports[*].nodePort}{" hc="}{.spec.healthCheckNodePort}{"\n"}{end}'

# Read-only syntax: list node IPs and which nodes run backend Pods
kubectl get nodes -o wide
kubectl -n NAMESPACE get pods -l SELECTOR -o wide

# Read-only syntax: test a NodePort from an external client or from a Pod
curl --connect-timeout 2 http://NODE_IP:NODE_PORT
kubectl -n NAMESPACE exec CLIENT_POD -- wget -qO- --timeout=2 http://NODE_IP:NODE_PORT
```

| Issue | Typical Symptom | Primary Check | Fix |
|-------|-----------------|---------------|-----|
| `externalTrafficPolicy: Local` on a node with no local backend | External client times out on that node IP while other nodes (or an in-cluster Pod) succeed | Check `spec.externalTrafficPolicy` and `kubectl -n NAMESPACE get pods -l SELECTOR -o wide` | Target nodes with local endpoints (or a health-checked LB), schedule Pods there, or set `Cluster` |
| Firewall or cloud security group blocking | External client times out even on a node with a local backend (or under `Cluster` policy) | Check cloud security rules, network ACLs, VPN routes, and host firewall rules on the node | Open the required NodePort on the relevant boundary (host firewall or cloud security group) |
| Wrong node IP or `nodePortAddresses` restriction | Timeout or connection refused on one node IP | `kubectl get nodes -o wide` and `kube-proxy` `--nodeport-addresses` / `nodePortAddresses` | Use a routable node IP that `kube-proxy` serves |
| NodePort allocation conflict | Service creation rejected by API server (`provided port is already allocated`) | List `spec.ports[*].nodePort` and `spec.healthCheckNodePort` across all namespaces (`kubectl get svc -A`) | Choose an unallocated port (preferably in the static band) or let Kubernetes allocate one |

**Pause and predict:** If you set `externalTrafficPolicy: Local` on a `NodePort` Service, and node `worker-2` has no backend Pods for that Service, what happens when an external client connects to `worker-2`'s IP on the NodePort?

<details>
<summary>Check your prediction</summary>

The external request to `worker-2` times out because `worker-2` has no local ready (or serving-and-terminating) endpoint and `externalTrafficPolicy: Local` does not forward external traffic to other nodes ([External traffic policy](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#external-traffic-policy)). In `iptables` mode, `kube-proxy` installs a `DROP` rule commented `has no local endpoints` ([`iptables/proxier.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go#L912-L913)). A node that does host a local backend Pod can still answer, so check Pod placement and test across node IPs rather than testing only the first node IP you see. <!-- exam-version-literal: example 1.37 -->

</details>

Lesson advice. Record the client's network location (same-namespace Pod, node shell, VPN laptop, or public internet) alongside the node IP you tested, because an unroutable private node IP from a laptop produces the same timeout as a dropped packet.

## Part 4: Diagnose LoadBalancer Without Blaming the App

A [`LoadBalancer` Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#loadbalancer) relies on an external controller—such as the [cloud controller manager](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/cloud-controller/#service-controller) in a cloud cluster or an on-premises controller such as MetalLB—to provision a load balancer and write its address into `.status.loadBalancer.ingress`. Until a controller populates that status, `kubectl get svc` prints `<pending>` in the `EXTERNAL-IP` column ([`printers.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go)). If no controller is running, no IP pool exists, credentials fail, or cloud quota is exceeded, the Service stays `<pending>` even when every backend Pod and EndpointSlice is healthy. <!-- exam-version-literal: example 1.37 -->

Two Service fields control how load balancer controllers attach to a Service:

- **[`spec.loadBalancerClass`](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#load-balancer-class):** When unset, the cluster's default load balancer implementation handles the Service. When set, the default implementation must ignore the Service, and only a controller watching that class reconciles it; the field cannot be changed after it is set, and an unimplemented class leaves the Service `<pending>` with no error events.
- **[`status.loadBalancer.ingress[].ipMode`](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#load-balancer-ip-mode):** Available when an ingress entry has an `ip`. `VIP` (default) means traffic arrives at the node still addressed to the load balancer IP; `Proxy` means the load balancer delivers traffic already addressed to a node port or Pod, which changes how `kube-proxy` handles local load-balancer traffic.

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
│   • IP address pool configured                               │
│                                                               │
│   Without a controller → EXTERNAL-IP stays <pending>         │
│                                                               │
└──────────────────────────────────────────────────────────────┘
```

Lesson advice. Start LoadBalancer debugging with one split: is `EXTERNAL-IP` assigned or `<pending>`? If it is `<pending>`, inspect Service events, `spec.loadBalancerClass`, annotations, and the load balancer controller logs rather than restarting application Pods. If an external address is assigned but traffic fails, verify `ClusterIP`, verify `NodePort` (when allocated), then inspect the provider's listener ports, target health checks, and firewall rules.

```bash
# Read-only syntax: inspect LoadBalancer status, class, and events
kubectl -n NAMESPACE get svc SERVICE_NAME
kubectl -n NAMESPACE describe svc SERVICE_NAME
kubectl -n NAMESPACE get svc SERVICE_NAME \
  -o jsonpath='class={.spec.loadBalancerClass} status={.status.loadBalancer}{"\n"}'
kubectl -n NAMESPACE get events --field-selector involvedObject.name=SERVICE_NAME

# Read-only syntax: inspect cloud controller manager Pods (cloud clusters only; labels vary)
kubectl -n kube-system get pods | grep cloud-controller
kubectl -n kube-system logs CCM_POD --tail=50

# Read-only syntax: test the assigned external address
curl --connect-timeout 2 http://EXTERNAL_IP:PORT
```

| Issue | Typical Symptom | Primary Check | Fix |
|-------|-----------------|---------------|-----|
| No load balancer controller (for example bare metal or default kind) | `EXTERNAL-IP` stays `<pending>`, no events | Check controller Pods (cloud controller manager, MetalLB, or [Cloud Provider KIND](https://kind.sigs.k8s.io/docs/user/loadbalancer/)) | Install and configure a load balancer controller and address pool |
| Unimplemented `loadBalancerClass` | `EXTERNAL-IP` stays `<pending>`, no events | `spec.loadBalancerClass` | Recreate the Service with a served class or without `loadBalancerClass` |
| Cloud quota, credentials, or invalid annotations | `EXTERNAL-IP` stays `<pending>`, warning events on Service | `kubectl -n NAMESPACE describe svc SERVICE_NAME` and controller logs | Fix permissions, quota, or provider-specific annotations |
| Provider health check failing | External IP assigned, but traffic returns 502/503 or drops | Compare provider health check target (`nodePort` or `healthCheckNodePort`) with Service ports and Pod readiness | Align health check port/path or fix backend readiness |
| Cloud security group or firewall blocking | External IP assigned, internal ClusterIP/NodePort work, external client times out | Provider firewall rules and `spec.loadBalancerSourceRanges` | Allow the client CIDR and Service port |

Watch for two deprecated LoadBalancer-era Service fields in copied manifests:

- **[`spec.loadBalancerIP`](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#loadbalancer)** was deprecated in Kubernetes v1.24 because providers interpreted it inconsistently, and providers that do not support it ignore it silently. <!-- exam-version-literal: historical 1.24 -->
- **[`spec.externalIPs`](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#external-ips)** was deprecated in Kubernetes v1.36; setting it on a non-headless, non-ExternalName Service returns the API warning `spec.externalIPs is deprecated and may no longer be implemented in some clusters` ([Kubernetes v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md); [`pkg/api/service/warnings.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/api/service/warnings.go#L61-L63)). <!-- exam-version-literal: historical 1.36 --> <!-- exam-version-literal: example 1.37 -->

## Part 5: Troubleshoot Ingress as a Controller-Backed Route

An [Ingress](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/) is not a Service type. It is an API object containing HTTP and HTTPS routing rules, and an **Ingress controller** is a running workload that reads those rules and configures a reverse proxy (such as Envoy through Project Contour, Traefik, HAProxy, or a cloud load balancer). Without a running controller matching the Ingress's [`IngressClass`](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/#ingress-class), creating an Ingress object has no effect on traffic and its `ADDRESS` stays empty.

Two current Kubernetes facts matter for Ingress work:

1. **Ingress API status:** The `networking.k8s.io/v1` Ingress API is generally available and **frozen**; it keeps GA stability guarantees with no plans for removal, receives no new features, and the Kubernetes project recommends [Gateway API](../../part3-services-networking/module-3.5-gateway-api/) for new deployments ([Ingress](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/#what-is-ingress)).
2. **Community `ingress-nginx` retirement:** Kubernetes SIG Network and the Security Response Committee announced the retirement of community `ingress-nginx`, with best-effort maintenance ending in March 2026 and no further releases or security fixes afterwards ([Ingress NGINX Retirement](https://kubernetes.io/blog/2025/11/11/ingress-nginx-retirement/)). Do not install `ingress-nginx` in new clusters. The checks below are controller-agnostic and use Project Contour (installed in [Module 3.4](../../part3-services-networking/module-3.4-ingress/)) where a concrete namespace is shown.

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
│   No matching controller → Ingress rules do nothing           │
│                                                               │
└──────────────────────────────────────────────────────────────┘
```

Ingress symptoms differ from raw Service symptoms. A connection timeout usually points to the controller's external exposure or firewall. An empty `ADDRESS` means no controller has reconciled the Ingress, or the controller's own Service has no external address yet. An HTTP `404` can come from the controller's default backend (no host/path rule matched) or from the application itself. An HTTP `503` commonly means the controller matched the rule, but the backend Service is missing or has no usable endpoints. A TLS handshake error points to a missing, malformed, wrong-namespace, or mismatched [TLS Secret](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/#tls).

```bash
# Read-only syntax: list IngressClasses and identify the controller for a class
kubectl get ingressclass
kubectl get ingressclass INGRESS_CLASS -o jsonpath='{.spec.controller}{"\n"}'

# Read-only syntax: check controller Pods (Contour example from Module 3.4)
kubectl -n projectcontour get pods
kubectl -n projectcontour logs -l app.kubernetes.io/component=contour --tail=50
kubectl -n projectcontour logs -l app.kubernetes.io/component=envoy -c envoy --tail=20

# Read-only syntax: inspect the Ingress resource, its class, ADDRESS, rules, and backend Service
kubectl -n NAMESPACE get ingress INGRESS_NAME
kubectl -n NAMESPACE describe ingress INGRESS_NAME
kubectl -n NAMESPACE get svc BACKEND_SERVICE
kubectl -n NAMESPACE get endpointslices -l kubernetes.io/service-name=BACKEND_SERVICE

# Read-only syntax: test HTTP routing by IP with an explicit Host header
curl -v -H "Host: HOSTNAME" http://INGRESS_IP/PATH

# Read-only syntax: test HTTPS with SNI (--resolve sends the hostname in the TLS handshake)
curl -v --resolve HOSTNAME:443:INGRESS_IP https://HOSTNAME/PATH -k
```

Include `-H "Host: HOSTNAME"` when testing HTTP Ingress by IP address, because host-based rules ignore requests whose `Host` header is an IP address. For HTTPS tests, use `curl --resolve HOSTNAME:443:INGRESS_IP` instead of `-H "Host: ..."`: sending `-H` to `https://INGRESS_IP` omits Server Name Indication (SNI) in the TLS handshake, so the controller can present a default certificate even when the Ingress TLS Secret is valid.

Check [`pathType`](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/#path-types) whenever one path works and subpaths return `404`. `Exact` matches only the exact URL path. `Prefix` matches by URL path element split on `/` (so `/api` matches `/api`, `/api/`, and `/api/v1`, but not `/apiv2`). `ImplementationSpecific` defers matching semantics to the IngressClass implementation.

```yaml
# Manifest example: Ingress pathType differences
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

| Issue | Typical Symptom | Primary Check | Fix |
|-------|-----------------|---------------|-----|
| No Ingress controller installed | Empty `ADDRESS`; no routing occurs | `kubectl get ingressclass` and controller Pods | Install a maintained Ingress controller |
| Wrong `ingressClassName` | Rules ignored; empty `ADDRESS` or `404` | Compare `spec.ingressClassName` with `kubectl get ingressclass` | Set `spec.ingressClassName` to a served class |
| Backend Service missing or has no usable endpoints | `503` (or controller upstream error) | `kubectl -n NAMESPACE get svc BACKEND_SERVICE` and its EndpointSlices | Create or fix the backend Service (Part 2) |
| TLS Secret missing or wrong namespace | TLS handshake or certificate error | `kubectl -n NAMESPACE get secret` and `describe ingress` | Create a valid `kubernetes.io/tls` Secret in the Ingress namespace matching the host |
| Missing `Host` header or SNI in test | `404` or wrong TLS certificate | Test with `-H "Host: HOSTNAME"` (HTTP) or `--resolve` (HTTPS) | Test with the configured hostname |
| `pathType` mismatch | `/exact` works, `/exact/sub` returns `404` | Inspect `spec.rules[].http.paths[].pathType` | Use `Prefix` when subpaths should match |

Lesson advice. An Ingress incident often ends back in the `ClusterIP` checklist: once you confirm the controller matched the host and path, debug the backend Service exactly as you would if an in-cluster Pod called it directly.

## Part 6: Check `kube-proxy` When the Pattern Is Node-Scoped or Cluster-Wide

Lesson advice. Do not start with `kube-proxy` when a single Service has empty endpoints. Inspect `kube-proxy` when many unrelated Services fail from one node, when a Service behaves differently depending on which node the client Pod runs on, or when recent Service or EndpointSlice updates do not take effect on a node ([Debug Services: Is kube-proxy working?](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/#is-the-kube-proxy-working)).

```text
┌──────────────────────────────────────────────────────────────┐
│                 KUBE-PROXY MODES (LINUX)                      │
│                                                               │
│   iptables mode (default in 1.37 when no mode is set)        │
│   • NAT and filter rules per Service                         │
│   • Inspect on node: iptables-save | grep 'NS/SVC'           │
│                                                               │
│   nftables mode (GA since 1.33, Linux kernel >= 5.13)        │
│   • One nftables table named kube-proxy                      │
│   • Inspect on node: nft list table ip kube-proxy            │
│                                                               │
│   ipvs mode (deprecated since 1.35)                           │
│   • Kernel IPVS virtual servers + iptables                   │
│   • Inspect on node: ipvsadm -Ln                             │
│                                                               │
│   If kube-proxy stops on a node → that node's rules go stale │
│                                                               │
└──────────────────────────────────────────────────────────────┘
```

The three Linux proxy modes implement the same Service abstraction through different kernel interfaces ([Proxy modes](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-modes)):

- **`iptables` mode:** The default on Linux in Kubernetes 1.37 when no mode is specified. Starting `kube-proxy` in 1.37 without an explicit mode logs `No kube-proxy mode specified: defaulting to 'iptables'` and emits a `KubeProxyDefaultMode` warning event on the Node, noting that the default will switch to `nftables` in Kubernetes 1.40 ([`server_linux.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-proxy/app/server_linux.go#L140-L144); [v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md)). Both `kubeadm` 1.37 and `kind` v0.33.0 write `mode: iptables` explicitly by default, so those clusters do not emit that warning ([kind configuration](https://kind.sigs.k8s.io/docs/user/configuration/#kube-proxy-mode)). <!-- exam-version-literal: historical 1.37 1.40 --> <!-- exam-version-literal: example 1.37 -->
- **`nftables` mode:** GA since Kubernetes 1.33, requires Linux kernel 5.13 or later, and stores rules in the `kube-proxy` nftables table ([nftables proxy mode](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-mode-nftables)). <!-- exam-version-literal: historical 1.33 -->
- **`ipvs` mode:** Deprecated since Kubernetes 1.35, planned to be disabled by default in Kubernetes 1.40, and planned for removal in Kubernetes 1.43 ([IPVS proxy mode](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-mode-ipvs); [`server_linux.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-proxy/app/server_linux.go#L191-L192)). New clusters should not choose `ipvs`. <!-- exam-version-literal: historical 1.35 1.40 1.43 --> <!-- exam-version-literal: example 1.37 -->

Some clusters replace `kube-proxy` completely with a CNI plugin's own Service implementation (for example Cilium kube-proxy replacement). In those clusters, `kube-proxy` Pods are intentionally absent, so use the network plugin's diagnostic commands instead.

```bash
# Read-only syntax: inspect kube-proxy Pods, logs, and kubeadm/kind ConfigMap mode
kubectl -n kube-system get pods -l k8s-app=kube-proxy -o wide
kubectl -n kube-system logs KUBE_PROXY_POD --tail=50
kubectl -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\.conf}' | grep -E '^mode:'

# Read-only node-shell syntax (run on the diagnosed Linux node, not in a random Pod)
sudo iptables-save | grep 'NAMESPACE/SERVICE_NAME'
sudo nft list table ip kube-proxy | grep 'NAMESPACE/SERVICE_NAME'
sudo ipvsadm -Ln
```

| Issue | Typical Symptom | Primary Check | Fix |
|-------|-----------------|---------------|-----|
| `kube-proxy` Pod stopped on one node | Existing rules on that node go stale; new Services/endpoint changes fail from that node | `kubectl -n kube-system get pods -l k8s-app=kube-proxy -o wide` and Pod logs | Inspect failure cause; replace or recover that node's Pod |
| Wrong proxy mode configured | Unexpected NodePort listen addresses or startup failure | `kube-proxy` ConfigMap (`mode:`) and startup log (`Using ... Proxier`) | Fix `kube-proxy` configuration and roll out |
| Stale rules on one node | Service/EndpointSlice updates not reflected in that node's kernel rules | Compare API EndpointSlices with node `iptables-save` or `nft list table ip kube-proxy` | Check API connectivity and logs, then replace that node's `kube-proxy` Pod |
| Linux `conntrack` table full | Intermittent connection drops across unrelated NATed Services on a node | Inspect node kernel logs (`dmesg`) and `nf_conntrack_count` vs `nf_conntrack_max` | Tune host `conntrack` limits or reduce connection churn (host-level change) |

Because `kube-proxy` runs as a DaemonSet in most clusters, deleting a single failing Pod causes the [DaemonSet controller to create a replacement Pod on that same node](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/daemonset/#bare-pods). Match the scope of the recovery to the diagnosis: if one node is affected, replace only the `kube-proxy` Pod on that node; use [`kubectl rollout restart`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_restart/) on the DaemonSet only when a cluster-wide configuration change or cluster-wide failure requires replacing Pods on every node. Replacing a `kube-proxy` Pod can briefly interrupt Service rule updates on that node, so verify afterwards that the replacement Pod is Ready and the expected rules are present. On a real host with `conntrack` exhaustion, adjust `net.netfilter.nf_conntrack_max` or `kube-proxy`'s `conntrack` settings according to the [kube-proxy configuration reference](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kube-proxy-config.v1alpha1/) rather than editing Service objects.

You will practice replacing a single node's `kube-proxy` Pod inside the disposable lab cluster in [Task 6](#task-6-replace-a-single-nodes-kube-proxy-pod) after running [Setup](#setup).

## Patterns & Anti-Patterns

Lesson advice. Follow the packet path from the innermost layer outward, confirming each layer with a concrete command before moving to the next.

| Pattern | When to Use It | Why It Works | Scaling Consideration |
|---------|----------------|--------------|-----------------------|
| EndpointSlice-first diagnosis | A Service name or `ClusterIP` fails | Shows directly whether Pods are selected, what port was resolved, and each endpoint's `ready`/`serving`/`terminating` state | EndpointSlices scale past the 1000-endpoint truncation limit of the deprecated `v1` Endpoints API and support dual-stack Services |
| Inside-out exposure testing | `NodePort`, `LoadBalancer`, or `Ingress` fails | Proves the internal Service path works before debugging external firewalls or controllers | Keep a minimal debug Pod pattern available per namespace where cluster policy allows it |
| Node-aware comparison | Failures vary by client Pod or node IP | Separates node-local `kube-proxy`, `Local` traffic policy, and host firewall issues from application bugs | Use `kubectl get pods -o wide` to check both client Pod and backend Pod node placement |
| Event-guided provider debugging | `LoadBalancer` stays `<pending>` | Service events expose controller errors, missing annotations, and quota limits early | Check `spec.loadBalancerClass` when there are no events at all |

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Restarting Pods before checking EndpointSlices | A selector or `targetPort` bug survives the restart | Inspect Service selector, Pod labels, EndpointSlice `PORTS`, and conditions first |
| Using strategic merge `patch` without checking existing selector keys | Omitted keys stay in `spec.selector`, leaving endpoints empty | Inspect `.spec.selector` first and use `--type=json` `replace` (or set old keys to `null`) |
| Blaming firewalls as soon as a Pod reaches a NodePort but a laptop times out | `externalTrafficPolicy: Local` can let Pod traffic cross nodes while dropping external traffic on a node with no local backend | Check `spec.externalTrafficPolicy` and Pod placement on that node before editing firewall rules |
| Testing Ingress only by IP without `Host` or SNI | Host rules do not match (`404`) and TLS falls back to a default certificate | Send `-H "Host: HOSTNAME"` for HTTP and `--resolve HOSTNAME:443:INGRESS_IP` for HTTPS |
| Running `ss`/`netstat` on a node to debug a NodePort API conflict | `iptables`/`nftables` `kube-proxy` opens no host socket for NodePorts | List `spec.ports[*].nodePort` and `spec.healthCheckNodePort` across all namespaces |
| Restarting the entire `kube-proxy` DaemonSet for a one-node issue | Disturbs healthy nodes unnecessarily | Replace only the failing node's `kube-proxy` Pod after checking its logs |

## Decision Framework

Lesson advice. Use the first verified symptom to enter the ladder, prove each layer with one command, and move outward only after the inner layer passes.

```mermaid
flowchart TD
    A["Client cannot reach Service"] --> B{"EndpointSlices have usable endpoints and resolved PORTS?"}
    B -->|No addresses| C["Fix selector (watch omitted keys), Pod labels, or Pod creation"]
    B -->|PORTS is unset| D["Fix misspelled named targetPort vs container port name"]
    B -->|No ready or serving-terminating| E["Fix Pod readiness probe or application health"]
    B -->|Yes| F{"Direct Pod IP on resolved port works?"}
    F -->|No| G["Fix numeric targetPort or container listener"]
    F -->|Yes| H{"ClusterIP and DNS work from client Pod?"}
    H -->|No| I["Check CoreDNS, NetworkPolicy, internalTrafficPolicy, and client node kube-proxy"]
    H -->|Yes| J{"External exposure type?"}
    J -->|NodePort| K["Check externalTrafficPolicy, local Pods, nodePortAddresses, node IP, firewalls"]
    J -->|LoadBalancer| L["Check EXTERNAL-IP, loadBalancerClass, events, controller, provider health checks"]
    J -->|Ingress| M["Check IngressClass, controller Pods, Host/SNI, pathType, TLS Secret, backend Service"]
```

| Starting Symptom | First Check | If It Passes | If It Fails |
|------------------|-------------|--------------|-------------|
| Service DNS name fails inside cluster | Resolve name from a Pod and verify Service exists in the expected namespace | Test `ClusterIP` and EndpointSlices | Check CoreDNS, namespace, and Service name |
| `ClusterIP` connection refused or times out | `kubectl -n NAMESPACE describe endpointslices -l kubernetes.io/service-name=SERVICE_NAME` (check addresses, `PORTS`, and `ready`/`serving`/`terminating`) | Probe `POD_IP:RESOLVED_PORT` directly | Fix selector, Pod labels, named `targetPort`, or Pod readiness |
| NodePort works from a Pod but times out from a laptop | Check `spec.externalTrafficPolicy` and whether that node runs a local backend Pod | Check node IP reachability, `nodePortAddresses`, host firewall, and cloud security groups | Target a node with a local backend or switch policy to `Cluster` |
| `LoadBalancer` stays `<pending>` | Check Service events, `spec.loadBalancerClass`, and load balancer controller Pods | Validate assigned IP, listener ports, and provider health checks | Fix controller, `loadBalancerClass`, address pool, credentials, or quota |
| Ingress returns `404` | Test with `-H "Host: HOSTNAME"`, check `ingressClassName`, host rule, and `pathType` | Inspect backend Service and controller logs | Fix `ingressClassName`, host rule, or `pathType` |
| Many unrelated Services fail from one node | Compare client Pods on two nodes; check `kube-proxy` Pod, logs, and rules on the failing node | Check CNI plugin, NetworkPolicy, and host `conntrack` | Repair or replace `kube-proxy` on that node |

Lesson advice. Keep the distinction between refusal, timeout, and HTTP errors sharp. A connection refusal usually means an active reject reached the client—such as `kube-proxy` rejecting a Service with no endpoints in `iptables` mode, or a Pod's kernel rejecting a closed `targetPort`. A timeout usually means packets are being dropped—such as `externalTrafficPolicy: Local` dropping traffic on a node with no local backend, a NetworkPolicy drop, a firewall drop, or an unroutable address. An HTTP `404` or `503` means an HTTP proxy or application answered, narrowing the check to Ingress rules, upstream endpoints, or application routing.

## Did You Know?

- **Service IPs are virtual:** A `ClusterIP` is implemented by node packet-forwarding rules (`kube-proxy` or a CNI replacement), not as a normal network interface bound inside a Pod ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/)).
- **Default NodePort range has static and dynamic bands:** The default `--service-node-port-range` is `30000-32767`, split into a static band (`30000-30085`) and a dynamic band (`30086-32767`) to reduce collisions ([Reserve NodePort ranges](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#avoid-nodeport-collisions)).
- **LoadBalancer NodePorts are optional:** By default a `LoadBalancer` Service also allocates a `NodePort`, but `spec.allocateLoadBalancerNodePorts: false` disables that allocation for load balancers that route directly to Pods ([Disabling load balancer NodePort allocation](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#load-balancer-nodeport-allocation)).
- **Several routing fields are deprecated:** `v1` Endpoints (deprecated v1.33), `spec.loadBalancerIP` (deprecated v1.24), `trafficDistribution: PreferClose` (deprecated v1.35), `ipvs` proxy mode (deprecated v1.35), and `spec.externalIPs` (deprecated v1.36) still appear in older manifests and deserve review during troubleshooting. <!-- exam-version-literal: historical 1.24 1.33 1.35 1.36 -->
- **Headless Services bypass `kube-proxy`:** Setting `spec.clusterIP: None` omits virtual IP allocation and lets cluster DNS return backend Pod IPs directly ([Headless Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#headless-services)).

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Assuming `kubectl get endpointslices` proves readiness | The short table prints Pod IP addresses without their `ready`, `serving`, and `terminating` conditions | Run `kubectl -n NAMESPACE describe endpointslices -l kubernetes.io/service-name=SERVICE_NAME` or inspect conditions with JSONPath |
| Treating every `ready: false` endpoint as unreachable | During termination, `kube-proxy` still routes to `serving: true, terminating: true` endpoints if no `ready: true` endpoint remains | Read all three conditions (`ready`, `serving`, `terminating`) and check `publishNotReadyAddresses` |
| Confusing numeric and named `targetPort` failures | Both break traffic even though Pod IPs appear in the EndpointSlice | Check EndpointSlice `PORTS`: `<unset>` points to an unresolved named `targetPort`, while a wrong number points to a numeric mismatch |
| Patching a multi-key selector with strategic merge `patch` | Strategic merge preserves selector keys you omit from the patch | Replace `/spec/selector` with `--type=json` or explicitly set removed keys to `null` |
| Checking `ss`/`netstat` for a NodePort allocation collision | `iptables` and `nftables` `kube-proxy` modes do not bind a host socket for NodePorts | Inspect `spec.ports[*].nodePort` and `spec.healthCheckNodePort` across all namespaces |
| Blaming a firewall before checking `externalTrafficPolicy: Local` | With local traffic detection, an in-cluster Pod can reach a remote backend through `<NODE_IP>:<NODE_PORT>` while a laptop times out on the same node | Check `spec.externalTrafficPolicy` and Pod placement on that node first |
| Testing HTTPS Ingress with `-H "Host: ..."` instead of `--resolve` | `-H` does not send SNI during the TLS handshake, so the controller serves a default certificate | Use `curl --resolve HOSTNAME:443:INGRESS_IP https://HOSTNAME/PATH` |
| Treating a `<pending>` `LoadBalancer` as an application bug | Healthy Pods distract from the missing infrastructure controller or unimplemented `loadBalancerClass` | Read Service events, `spec.loadBalancerClass`, and controller logs first |

## Quiz

<details>
<summary>Question 1: Empty or unready endpoints behind a ClusterIP Service</summary>

Your team deploys a backend API and creates a `ClusterIP` Service named `backend-api`. The Service has a ClusterIP, frontend Pods get `Connection refused`, and `kubectl -n NAMESPACE describe endpointslices -l kubernetes.io/service-name=backend-api` shows either no addresses (`<unset>`) or only addresses with `Ready: false` and `Serving: false` (and `publishNotReadyAddresses` is not enabled).

Compare the Service selector with the Pod labels, and inspect Pod readiness and events. Remember that the short `kubectl get endpointslices` table omits conditions, so read `describe` or `-o yaml` before concluding whether listed addresses are usable (and check whether remaining endpoints are `serving: true, terminating: true`, which `kube-proxy` can still use as a fallback when no ready endpoint exists). Editing `kube-proxy` or firewall rules before fixing empty or unready endpoints addresses the wrong layer.

```bash
# Read-only syntax: inspect selector, Pod labels, and EndpointSlice conditions
kubectl -n NAMESPACE get svc SERVICE_NAME -o jsonpath='{.spec.selector}{"\n"}'
kubectl -n NAMESPACE get pods --show-labels
kubectl -n NAMESPACE describe endpointslices -l kubernetes.io/service-name=SERVICE_NAME
```

</details>

<details>
<summary>Question 2: NodePort works from a Pod but times out from a laptop</summary>

A dashboard is exposed through `NodePort` `30080`. A Pod inside the cluster reaches `http://NODE_IP:30080`, while a developer laptop times out against the same URL.

First check `spec.externalTrafficPolicy` and whether that node hosts a local backend Pod. Under `externalTrafficPolicy: Local` (with local traffic detection enabled in `iptables` mode), `kube-proxy` can route a Pod's request to a backend on another node while dropping external traffic on a node with no local endpoint ([`iptables/proxier.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go#L1115-L1151)). Only after confirming the policy is `Cluster` (or that the node has a local ready Pod) should you treat the timeout as an external route, `nodePortAddresses` setting, host firewall, cloud security group, or VPN boundary issue. Restarting the dashboard Pods does not fix either cause. <!-- exam-version-literal: example 1.37 -->

</details>

<details>
<summary>Question 3: LoadBalancer stuck in pending</summary>

You move a `type: LoadBalancer` Service manifest from a managed cloud cluster to a bare-metal cluster, and `EXTERNAL-IP` stays `<pending>`.

Kubernetes does not provision an external load balancer by itself; it depends on a load balancer controller (such as a cloud controller manager, MetalLB with an address pool, or Cloud Provider KIND) matching the Service's `spec.loadBalancerClass` (or default class when unset). Inspect Service events, `spec.loadBalancerClass`, and the load balancer controller Pods rather than application container logs.

```bash
# Read-only syntax: inspect LoadBalancer class, events, and controller Pods
kubectl -n NAMESPACE get svc SERVICE_NAME -o jsonpath='class={.spec.loadBalancerClass} status={.status.loadBalancer}{"\n"}'
kubectl -n NAMESPACE get events --field-selector involvedObject.name=SERVICE_NAME
kubectl -n kube-system get pods | grep cloud-controller
kubectl -n metallb-system get pods
```

</details>

<details>
<summary>Question 4: Ingress returns 404 despite healthy endpoints</summary>

An Ingress routes `myapp.example.com` to a backend Service whose Pods are Ready and listed in EndpointSlices, but `curl http://INGRESS_IP` returns `404`.

A `404` commonly means the request reached the Ingress controller without matching a host and path rule—most often because testing by IP omitted the `Host` header, `spec.ingressClassName` does not match an installed `IngressClass`, or `pathType` (`Exact` vs `Prefix`) did not match the requested path. Retry with `curl -v -H "Host: HOSTNAME" http://INGRESS_IP/PATH` (or `--resolve` for HTTPS) and inspect `ingressClassName`, `IngressClass` objects, and controller logs.

```bash
# Read-only syntax: inspect Ingress class and controller Pods (Contour example)
kubectl -n NAMESPACE get ingress INGRESS_NAME -o jsonpath='{.spec.ingressClassName}{"\n"}'
kubectl get ingressclass
kubectl -n projectcontour get pods
```

</details>

<details>
<summary>Question 5: Numeric vs named targetPort mismatch</summary>

An NGINX Pod listens on container port `80` with container port name `http`. How do two different Service mistakes appear in EndpointSlices?

1. `port: 80, targetPort: 8080`: The EndpointSlice lists the ready Pod IP and `PORTS: 8080`. Traffic through the Service reaches the Pod on port `8080` and gets `Connection refused`.
2. `port: 80, targetPort: http-web` (misspelled name): The EndpointSlice controller cannot resolve `http-web` on the Pod, so it lists the ready Pod IP with `PORTS: <unset>`, and `kube-proxy` programs no backend mapping for that Service port.

In both cases, Pod IPs are present in the EndpointSlice even though traffic fails. Check EndpointSlice `PORTS`, compare `targetPort` to the container's listening port and port names, fix the Service, and verify with a Service request.

</details>

<details>
<summary>Question 6: Node-scoped ClusterIP failure across unrelated Services</summary>

Two client Pods run the same HTTP request against a `ClusterIP` Service. The Pod on `node-a` succeeds, while the Pod on `node-b` fails, and several unrelated Services show the same failure from `node-b`.

The shared failing dimension is `node-b`, pointing away from a single Service selector and toward `kube-proxy`, CNI, firewall, `internalTrafficPolicy: Local`, or `conntrack` on `node-b`. Inspect the `kube-proxy` Pod on `node-b`, read its logs, confirm the configured proxy mode, and compare `node-b`'s kernel rules (`iptables-save` for `iptables`, `nft list table ip kube-proxy` for `nftables`, `ipvsadm -Ln` for deprecated `ipvs`) with `node-a`. Replace only `node-b`'s `kube-proxy` Pod if `kube-proxy` is at fault; do not edit every affected Service.

```bash
# Read-only syntax: inspect kube-proxy on a diagnosed node
kubectl -n kube-system get pods -l k8s-app=kube-proxy -o wide
kubectl -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\.conf}' | grep -E '^mode:'
kubectl -n kube-system logs KUBE_PROXY_POD --tail=50
# Read-only node-shell syntax on the diagnosed node (iptables mode):
sudo iptables-save | grep 'NAMESPACE/SERVICE_NAME'
```

</details>

<details>
<summary>Question 7: Partial NodePort failures under externalTrafficPolicy Local</summary>

A `NodePort` Service sets `externalTrafficPolicy: Local` to preserve client source IPs. After a rollout, external requests to some node IPs succeed while requests to other node IPs time out, even though EndpointSlices show ready backends.

With `externalTrafficPolicy: Local`, a node forwards external traffic only to endpoints on that same node (ready first, or serving-and-terminating if all local endpoints are terminating). Nodes without a local endpoint drop external traffic for that Service. Check `kubectl -n NAMESPACE get pods -l SELECTOR -o wide` to see which nodes host backends, and either route external traffic only to nodes with local backends (for example via a load balancer checking `healthCheckNodePort`) or change the policy to `Cluster` if broad node reachability matters more than preserving client source IPs.

</details>

## Hands-On Exercise: Service Troubleshooting Scenarios

In this exercise, you create an isolated local [kind](https://kind.sigs.k8s.io/) cluster running Kubernetes 1.37 (`kindest/node:v1.37.0`), deploy an `nginx:1.30` backend (container port `80` named `http`) and a `busybox:1.36` client Pod, and work through six troubleshooting tasks plus eight focused drills. Every command targets only this run's private cluster, kubeconfig, cache, and `service-lab` namespace, so your own clusters and files are never touched. Every block in this exercise is proven end-to-end in the repository's hosted **Lab proofs on kind** workflow against Kubernetes 1.37.0 and kind v0.33.0. <!-- exam-version-literal: example 1.37 -->

### Setup

You need Bash 4 or newer, Docker with a running daemon (every `kind` command selects kind's Docker provider), kind v0.33.0, and a `kubectl` client from 1.36 to 1.38, which is within the [one-minor version skew](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl) of Kubernetes 1.37. Run the entire exercise in **one** Bash session. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

Setup checks every prerequisite before creating any directory or setting cluster variables: no active lab session in this shell, Bash 4+, required CLI tools (`kind`, `docker`, `kubectl`, `mktemp`, `grep`, `sed`, `tr`, `find`, `sort`, `wc`, `awk`), `kubectl` client minor in `36..38`, and a live Docker daemon returning a daemon ID. It writes that daemon ID to `$SVCLAB_DIR/docker-id` before creating the cluster so Cleanup can refuse to run against a different daemon, creates a private directory with `mktemp -d`, derives a unique cluster name from that directory's suffix, and pins `kindest/node:v1.37.0` by the digest published in the [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) (also in `docs/pins/kubernetes.yaml`). It sets `SVCLAB_CREATED=true` as soon as the cluster exists so Cleanup can remove it even if a later step fails, and sets `SVCLAB_READY=true` only after the very last check passes: node Ready, CoreDNS rolled out, `kube-proxy` Ready, namespace `service-lab` and its [`default` ServiceAccount](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-controller) created, `web` Deployment rolled out, and `client` Pod Ready.

The `svclab` and `svclab_cluster` helpers require `SVCLAB_READY=true`, `SVCLAB_DIR`, and `SVCLAB_CLUSTER`, so pasting any task command into a new terminal or after an incomplete Setup fails safely without touching your default kubeconfig. Because the EndpointSlice controller and `kube-proxy` reconcile asynchronously (for example `kube-proxy`'s `minSyncPeriod` defaults to 1 second in [iptables mode](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#minsyncperiod)), `svclab_wait_endpoints`, `svclab_wait_http`, and `svclab_wait_refused` poll within bounded intervals instead of issuing one unretried request.

```bash
_svclab_ctl() {
  command kubectl --kubeconfig "${SVCLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "${SVCLAB_DIR:?run the Setup block first}/cache" \
    --context "kind-${SVCLAB_CLUSTER:?run the Setup block first}" "$@"
}
svclab() {
  [[ ${SVCLAB_READY:-} == true ]] || { echo 'Setup did not finish; run the Setup block until it prints READY.' >&2; return 1; }
  _svclab_ctl --namespace service-lab "$@"
}
svclab_cluster() {
  [[ ${SVCLAB_READY:-} == true ]] || { echo 'Setup did not finish; run the Setup block until it prints READY.' >&2; return 1; }
  _svclab_ctl "$@"
}
svclab_wait_endpoints() {  # usage: svclab_wait_endpoints <service> <ready_count> [expected_port] [max_attempts]
  local svc=$1 want_ready=$2 want_port=${3:-} max=${4:-30}
  local attempt rc=none out count=none ports=none
  svclab get service "$svc" -o name >/dev/null || return 1
  for ((attempt = 1; attempt <= max; attempt++)); do
    rc=0
    out=$(svclab get endpointslices -l "kubernetes.io/service-name=$svc" \
      -o jsonpath='{range .items[*]}slice={.metadata.name}{"\n"}{range .ports[*]}port={.port}{"\n"}{end}{range .endpoints[*]}ready={.conditions.ready}{"\n"}{end}{end}') || rc=$?
    if [[ $rc -eq 0 && -n $out ]]; then
      count=$(grep -cx 'ready=true' <<<"$out") || true
      ports=$(sed -n 's/^port=//p' <<<"$out" | sort -u | tr '\n' ',' | sed 's/,$//')
      if [[ $count -eq $want_ready ]] && { [[ -z $want_port ]] || grep -qx "port=$want_port" <<<"$out"; }; then
        echo "PASS: $svc has $want_ready ready endpoints${want_port:+ on port $want_port}"
        return 0
      fi
    fi
    (( attempt < max )) && sleep 2
  done
  echo "FAIL: $svc did not reach $want_ready ready endpoints${want_port:+ on port $want_port} (last rc=$rc, ready=$count, ports=${ports:-none})" >&2
  return 1
}
svclab_wait_http() {  # usage: svclab_wait_http <url> [max_attempts]
  local url=$1 max=${2:-20} attempt out=""
  for ((attempt = 1; attempt <= max; attempt++)); do
    if out=$(svclab exec client -- wget -qO- --timeout=3 "$url" 2>&1) &&
      [[ $out == *'<title>Welcome to nginx!</title>'* ]]; then
      grep -o '<title>Welcome to nginx!</title>' <<<"$out"
      return 0
    fi
    (( attempt < max )) && sleep 1
  done
  printf 'FAIL: %s did not return nginx page; last output:\n%s\n' "$url" "$out" >&2
  return 1
}
svclab_must_fail() {  # usage: svclab_must_fail '<expected substring>' <command...>
  local out
  if out=$("${@:2}" 2>&1); then
    printf 'UNEXPECTED: command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* ]]; then
    printf 'UNEXPECTED: command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
svclab_wait_refused() {  # usage: svclab_wait_refused <url> [max_attempts]
  local url=$1 max=${2:-20} attempt out=""
  for ((attempt = 1; attempt <= max; attempt++)); do
    if out=$(svclab_must_fail 'Connection refused' svclab exec client -- wget -qO- --timeout=3 "$url" 2>&1); then
      printf '%s\n' "$out"
      return 0
    fi
    (( attempt < max )) && sleep 1
  done
  printf 'FAIL: %s did not return Connection refused; last output:\n%s\n' "$url" "$out" >&2
  return 1
}
svclab_reset_setup() {  # usage: svclab_reset_setup [--keep-cluster]
  local keep=false recorded daemon clusters extra
  [[ ${1:-} == --keep-cluster ]] && keep=true
  if [[ ${SVCLAB_CREATED:-} == true ]]; then
    echo 'This session already created a cluster; run the Cleanup block below instead.' >&2; return 1
  fi
  if [[ ! ${SVCLAB_DIR:-} =~ ^/tmp/cka-svclab\.[[:alnum:]]{8}$ || ! -d ${SVCLAB_DIR:-} ||
    ${SVCLAB_CLUSTER:-} != "cka-svclab-$(printf %s "${SVCLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo 'No failed Setup directory from this shell to clear.' >&2; return 1
  fi
  if ! recorded=$(<"${SVCLAB_DIR:?run the Setup block first}/docker-id") || [[ -z $recorded || $recorded != "${SVCLAB_DOCKER_ID:-}" ]]; then
    echo "The daemon record $SVCLAB_DIR/docker-id is missing or differs from SVCLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if [[ $keep == false ]]; then
    if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
      echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and retry." >&2; return 1
    fi
    if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
      echo "Cannot list kind clusters; kept $SVCLAB_DIR." >&2; return 1
    fi
    if grep -qx -- "$SVCLAB_CLUSTER" <<<"$clusters"; then
      echo "Cluster $SVCLAB_CLUSTER exists. If it existed before Setup, run: svclab_reset_setup --keep-cluster; if Setup created it, set SVCLAB_CREATED=true and run the Cleanup block." >&2; return 1
    fi
  fi
  if ! extra=$(find "${SVCLAB_DIR:?run the Setup block first}" -mindepth 1 -maxdepth 1 ! -name docker-id ! -name kubeconfig ! -name kubeconfig.lock ! -name cache -print -quit) || [[ -n $extra ]]; then
    echo "$SVCLAB_DIR holds unexpected files (${extra:-unreadable}); move them out and retry." >&2; return 1
  fi
  rm -rf -- "${SVCLAB_DIR:?run the Setup block first}/cache" &&
    rm -f -- "${SVCLAB_DIR:?run the Setup block first}/kubeconfig" "${SVCLAB_DIR:?run the Setup block first}/kubeconfig.lock" &&
    rm -f -- "${SVCLAB_DIR:?run the Setup block first}/docker-id" &&
    rmdir -- "${SVCLAB_DIR:?run the Setup block first}" || { printf '%s\n' "$recorded" > "$SVCLAB_DIR/docker-id"; return 1; }
  echo "Cleared failed Setup state ($SVCLAB_DIR); you can re-run Setup."
  unset SVCLAB_DIR SVCLAB_CLUSTER SVCLAB_DOCKER_ID SVCLAB_READY
}
svclab_missing_tool=""
for svclab_tool in kind docker kubectl mktemp grep sed tr find sort wc awk; do
  command -v "$svclab_tool" >/dev/null 2>&1 || { svclab_missing_tool=$svclab_tool; break; }
done
svclab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${SVCLAB_CREATED:-} || -n ${SVCLAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${SVCLAB_CLUSTER:-unknown}'; run the Cleanup block below (or svclab_reset_setup if cluster creation failed) before retrying Setup." >&2; false
elif (( ${BASH_VERSINFO[0]:-0} < 4 )); then
  echo 'This lab needs Bash 4 or newer.' >&2; false
elif [[ -n $svclab_missing_tool ]]; then
  echo "This lab needs '$svclab_missing_tool' in PATH; install it first." >&2; false
elif [[ -z $svclab_minor || $svclab_minor -lt 36 || $svclab_minor -gt 38 ]]; then
  echo "kubectl client minor '${svclab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! docker info >/dev/null 2>&1; then
  echo 'This lab needs a running Docker daemon; start it first.' >&2; false
elif ! SVCLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $SVCLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset SVCLAB_DOCKER_ID; false
else
  SVCLAB_DIR=$(mktemp -d /tmp/cka-svclab.XXXXXXXX) &&
    SVCLAB_CLUSTER=cka-svclab-$(printf %s "${SVCLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$SVCLAB_DOCKER_ID" > "$SVCLAB_DIR/docker-id" &&
    printf 'SVCLAB_DIR=%s\nSVCLAB_CLUSTER=%s\nSVCLAB_DOCKER_ID=%s\n' "$SVCLAB_DIR" "$SVCLAB_CLUSTER" "$SVCLAB_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$SVCLAB_CLUSTER" --kubeconfig "$SVCLAB_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    SVCLAB_CREATED=true &&
    SVCLAB_NODE=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get nodes --name "$SVCLAB_CLUSTER") &&
    [[ $SVCLAB_NODE == "$SVCLAB_CLUSTER-control-plane" ]] &&
    _svclab_ctl wait --for=condition=Ready "node/$SVCLAB_NODE" --timeout=180s &&
    _svclab_ctl -n kube-system rollout status deployment/coredns --timeout=120s &&
    _svclab_ctl -n kube-system wait pod -l k8s-app=kube-proxy --for=condition=Ready --timeout=120s &&
    _svclab_ctl create namespace service-lab &&
    _svclab_ctl -n service-lab wait --for=create serviceaccount/default --timeout=30s --request-timeout=5s &&
    _svclab_ctl version &&
    _svclab_ctl -n service-lab apply -f - <<'EOF' &&
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 2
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
        image: nginx:1.30
        ports:
        - name: http
          containerPort: 80
---
apiVersion: v1
kind: Pod
metadata:
  name: client
spec:
  containers:
  - name: busybox
    image: busybox:1.36
    command: ["sleep", "3600"]
EOF
    _svclab_ctl -n service-lab rollout status deployment/web --timeout=180s &&
    _svclab_ctl -n service-lab wait --for=condition=Ready pod/client --timeout=180s &&
    SVCLAB_NODE_IP=$(_svclab_ctl get node "$SVCLAB_NODE" -o jsonpath='{.status.addresses[?(@.type=="InternalIP")].address}') &&
    [[ -n $SVCLAB_NODE_IP ]] &&
    SVCLAB_READY=true &&
    echo "READY: lab cluster $SVCLAB_CLUSTER ($SVCLAB_NODE_IP) is ready for Task 1."
fi
```

Continue only when Setup printed `SVCLAB_DIR=...`, `SVCLAB_CLUSTER=...`, `SVCLAB_DOCKER_ID=...`, `Server Version: v1.37.0`, `deployment "web" successfully rolled out`, `pod/client condition met`, and the final `READY: lab cluster ... is ready for Task 1.` line.

If Setup fails, recover before retrying:

- **Pre-check failed** (Bash version, missing tool, unsupported `kubectl` minor, or stopped Docker): nothing was created; fix the tool or daemon and run Setup again.
- **`kind create cluster` failed and left no cluster**: run `svclab_reset_setup`, then run Setup again.
- **`kind create cluster` failed because a cluster with that name already exists**: do not delete it; run `svclab_reset_setup --keep-cluster`, then run Setup again for a new random name.
- **Setup created the cluster (`SVCLAB_CREATED=true`) and failed on a later step** (for example node readiness, CoreDNS, ServiceAccount wait, or image pull): tasks remain locked because `SVCLAB_READY` is unset. Run the [Cleanup](#cleanup) block below, fix the cause, and run Setup again. If `kind create cluster` failed after creating nodes but before `SVCLAB_CREATED=true` was set, verify `docker info --format '{{.ID}}'` still matches `$SVCLAB_DOCKER_ID`, confirm `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists `$SVCLAB_CLUSTER`, set `SVCLAB_CREATED=true`, run [Cleanup](#cleanup), and then run Setup again.

### Task 1: Create and Verify a ClusterIP Service

**Goal:** Expose the `web` Deployment in namespace `service-lab` as a `ClusterIP` Service named `web` on port `80` (targeting container port `80` or named port `http`). Confirm that its EndpointSlice lists two ready endpoints on port `80`, confirm `http://web` serves the nginx page from `pod/client`, and inspect the deprecation warning printed by `kubectl get endpoints web`.

Before you check EndpointSlices, predict how many ready endpoints you expect: `deployment/web` runs two ready replicas, so you should see two `10.244.x.y` Pod IPs with `Ready: true` on port `80`.

<details>
<summary>Hint</summary>

Use `svclab expose deployment web --port=80` (or apply a `ClusterIP` Service manifest selecting `app: web`), then check `svclab get endpointslices -l kubernetes.io/service-name=web`, `svclab describe endpointslices -l kubernetes.io/service-name=web`, `svclab_wait_http http://web`, and `svclab get endpoints web`.

</details>

<details>
<summary>Solution</summary>

```bash
svclab expose deployment web --port=80 &&
  svclab get svc web &&
  svclab_wait_endpoints web 2 80 &&
  svclab describe endpointslices -l kubernetes.io/service-name=web | grep -E 'Addresses|Ready' &&
  svclab_wait_http http://web &&
  svclab get endpoints web
```

Expected: `service/web exposed`, `ClusterIP` address in kind's default `10.96.0.0/16` Service range ([kind default config](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/apis/config/v1alpha4/default.go)), two `Ready: true` endpoints on port `80`, `<title>Welcome to nginx!</title>`, and `Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice` above the legacy table.

</details>

Run the check block to verify Task 1:

```bash
(
  set -euo pipefail
  spec=$(svclab get svc web -o jsonpath='{.spec.type}/{.spec.ports[0].port}/{.spec.ports[0].targetPort}')
  [[ $spec == ClusterIP/80/80 || $spec == ClusterIP/80/http ]] || {
    echo "FAIL: expected ClusterIP/80/80 or ClusterIP/80/http, got '${spec:-missing}'" >&2; exit 1
  }
  svclab_wait_endpoints web 2 80 10 >/dev/null
  svclab_wait_http http://web 10 >/dev/null
  echo "PASS: Task 1 verified (svc/web $spec, 2 ready endpoints on port 80, HTTP OK)"
)
```

### Task 2: Diagnose and Repair a Selector Mismatch

First run this **scenario setup** block to break `svc/web`'s selector on purpose and observe the symptom. Notice that the two `web` Pods stay healthy, so restarting the Deployment would not fix anything.

```bash
svclab patch svc web --type=json -p '[{"op":"replace","path":"/spec/selector","value":{"app":"broken"}}]' &&
  svclab_wait_endpoints web 0 &&
  svclab get endpointslices -l kubernetes.io/service-name=web &&
  svclab_wait_refused http://web
```

Expected: `service/web patched`, EndpointSlice `ENDPOINTS` shows `<unset>`, and `wget` fails with `Connection refused` because `kube-proxy` in `iptables` mode rejects traffic to a Service with no endpoints ([`iptables/proxier.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go#L931-L941)). <!-- exam-version-literal: example 1.37 -->

**Goal:** Compare `svc/web`'s selector against the Pod labels in `service-lab`, restore `svc/web`'s selector to `{"app":"web"}` (with no leftover keys), and verify that two ready endpoints and HTTP access return.

<details>
<summary>Hint</summary>

Compare `svclab get svc web -o jsonpath='{.spec.selector}{"\n"}'` with `svclab get pods --show-labels`, then replace `/spec/selector` on `svc/web` using `--type=json`.

</details>

<details>
<summary>Solution</summary>

```bash
svclab get svc web -o jsonpath='{.spec.selector}{"\n"}' &&
  svclab get pods --show-labels &&
  svclab patch svc web --type=json -p '[{"op":"replace","path":"/spec/selector","value":{"app":"web"}}]' &&
  svclab_wait_endpoints web 2 80 &&
  svclab get endpointslices -l kubernetes.io/service-name=web &&
  svclab_wait_http http://web
```

</details>

Run the check block to verify Task 2:

```bash
(
  set -euo pipefail
  sel=$(svclab get svc web -o jsonpath='{.spec.selector}')
  [[ $sel == '{"app":"web"}' ]] || {
    echo "FAIL: expected selector '{\"app\":\"web\"}', got '${sel:-empty}'" >&2; exit 1
  }
  svclab_wait_endpoints web 2 80 10 >/dev/null
  svclab_wait_http http://web 10 >/dev/null
  echo "PASS: Task 2 verified (svc/web selector restored, 2 ready endpoints, HTTP OK)"
)
```

### Task 3: Expose and Verify a NodePort Service

**Goal:** Expose Deployment `web` as a `NodePort` Service named `web-nodeport` on Service port `80` (targeting `80` or `http`) with default traffic policies (`externalTrafficPolicy: Cluster`, `internalTrafficPolicy: Cluster`). Confirm the allocated `nodePort` is inside `30000-32767` and confirm `pod/client` receives the nginx page through `http://NODE_IP:NODE_PORT`.

Remember that an in-cluster Pod test proves the Kubernetes Service and `kube-proxy` NodePort path, not external host firewall or cloud security group reachability.

<details>
<summary>Hint</summary>

Use `svclab expose deployment web --type=NodePort --name=web-nodeport --port=80`, read `.spec.ports[0].nodePort` and `$SVCLAB_NODE_IP`, then test `http://$SVCLAB_NODE_IP:NODE_PORT` with `svclab_wait_http`.

</details>

<details>
<summary>Solution</summary>

```bash
svclab expose deployment web --type=NodePort --name=web-nodeport --port=80 &&
  svclab get svc web-nodeport &&
  svclab_wait_endpoints web-nodeport 2 80 &&
  SVCLAB_NODEPORT=$(svclab get svc web-nodeport -o jsonpath='{.spec.ports[0].nodePort}') &&
  printf 'node %s, nodePort %s\n' "$SVCLAB_NODE_IP" "$SVCLAB_NODEPORT" &&
  svclab_wait_http "http://$SVCLAB_NODE_IP:$SVCLAB_NODEPORT" &&
  svclab get svc web-nodeport -o jsonpath='ext={.spec.externalTrafficPolicy} int={.spec.internalTrafficPolicy}{"\n"}'
```

</details>

Run the check block to verify Task 3:

```bash
(
  set -euo pipefail
  spec=$(svclab get svc web-nodeport -o jsonpath='{.spec.type}/{.spec.ports[0].port}/{.spec.ports[0].targetPort}')
  [[ $spec == NodePort/80/80 || $spec == NodePort/80/http ]] || {
    echo "FAIL: expected NodePort/80/80 or NodePort/80/http, got '${spec:-missing}'" >&2; exit 1
  }
  np=$(svclab get svc web-nodeport -o jsonpath='{.spec.ports[0].nodePort}')
  [[ $np =~ ^[0-9]+$ && $np -ge 30000 && $np -le 32767 ]] || {
    echo "FAIL: nodePort '${np:-empty}' is outside 30000-32767" >&2; exit 1
  }
  pol=$(svclab get svc web-nodeport -o jsonpath='{.spec.externalTrafficPolicy}/{.spec.internalTrafficPolicy}')
  [[ $pol == Cluster/Cluster ]] || {
    echo "FAIL: expected traffic policies Cluster/Cluster, got '${pol:-empty}'" >&2; exit 1
  }
  svclab_wait_endpoints web-nodeport 2 80 10 >/dev/null
  svclab_wait_http "http://${SVCLAB_NODE_IP:?run Setup first}:$np" 10 >/dev/null
  echo "PASS: Task 3 verified (svc/web-nodeport $spec on $SVCLAB_NODE_IP:$np, policies $pol, HTTP OK)"
)
```

### Task 4: Diagnose and Fix a Wrong `targetPort`

First run this **scenario setup** block to create Service `wrong-port` with `port: 80` and `targetPort: 8080`, prove that EndpointSlices ARE populated (on port `8080`) even though Service traffic is refused, and prove with direct Pod probes that nginx listens on `80` and not `8080`.

```bash
svclab apply -f - <<'EOF' &&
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
  svclab_wait_endpoints wrong-port 2 8080 &&
  svclab get endpointslices -l kubernetes.io/service-name=wrong-port &&
  svclab_wait_refused http://wrong-port &&
  SVCLAB_POD_IP=$(svclab get pods -l app=web -o jsonpath='{.items[0].status.podIP}') &&
  svclab_wait_http "http://$SVCLAB_POD_IP:80" &&
  svclab_wait_refused "http://$SVCLAB_POD_IP:8080"
```

Expected: `service/wrong-port created`, EndpointSlice lists both `web` Pod IPs with `PORTS` `8080`, `http://wrong-port` fails with `Connection refused`, direct probe to `POD_IP:80` returns `<title>Welcome to nginx!</title>`, and direct probe to `POD_IP:8080` fails with `Connection refused`. Note the contrast with a misspelled **named** `targetPort` (Part 2): a misspelled name leaves `PORTS` `<unset>`, whereas this numeric mismatch shows `PORTS` `8080`.

**Goal:** Repair `svc/wrong-port` so Service port `80` forwards to container port `80` (numeric `80` or named `http`), verify EndpointSlices update to port `80`, and confirm `http://wrong-port` returns the nginx page.

<details>
<summary>Hint</summary>

Patch `/spec/ports/0/targetPort` on `svc/wrong-port` to `80` (or `"http"`), wait for EndpointSlices to show port `80`, and test `http://wrong-port`.

</details>

<details>
<summary>Solution</summary>

```bash
svclab patch svc wrong-port --type=json -p '[{"op":"replace","path":"/spec/ports/0/targetPort","value":80}]' &&
  svclab_wait_endpoints wrong-port 2 80 &&
  svclab get endpointslices -l kubernetes.io/service-name=wrong-port &&
  svclab_wait_http http://wrong-port
```

</details>

Run the check block to verify Task 4:

```bash
(
  set -euo pipefail
  spec=$(svclab get svc wrong-port -o jsonpath='{.spec.ports[0].port}/{.spec.ports[0].targetPort}')
  [[ $spec == 80/80 || $spec == 80/http ]] || {
    echo "FAIL: expected port/targetPort 80/80 or 80/http, got '${spec:-missing}'" >&2; exit 1
  }
  svclab_wait_endpoints wrong-port 2 80 10 >/dev/null
  svclab_wait_http http://wrong-port 10 >/dev/null
  echo "PASS: Task 4 verified (svc/wrong-port $spec, 2 ready endpoints on port 80, HTTP OK)"
)
```

### Task 5: Diagnose a Pending LoadBalancer and Clean It Up

First run this **scenario setup** block to create a `LoadBalancer` Service named `web-lb`. Because kind has no load balancer controller installed by default ([kind LoadBalancer docs](https://kind.sigs.k8s.io/docs/user/loadbalancer/)), `EXTERNAL-IP` stays `<pending>` while the underlying EndpointSlices and allocated NodePort still work.

```bash
svclab expose deployment web --type=LoadBalancer --name=web-lb --port=80 &&
  svclab get svc web-lb &&
  svclab_wait_endpoints web-lb 2 80 &&
  svclab get svc web-lb -o jsonpath='class={.spec.loadBalancerClass} status={.status.loadBalancer}{"\n"}' &&
  svclab describe svc web-lb | sed -n '/^Events:/,$p' &&
  SVCLAB_LB_NODEPORT=$(svclab get svc web-lb -o jsonpath='{.spec.ports[0].nodePort}') &&
  svclab_wait_http "http://$SVCLAB_NODE_IP:$SVCLAB_LB_NODEPORT"
```

Expected: `EXTERNAL-IP` is `<pending>`, `class=` and `status={}` are empty, `Events: <none>` (no controller claimed it), and `wget` through the allocated NodePort returns `<title>Welcome to nginx!</title>`.

**Goal:** Remove the unneeded `web-lb` Service cleanly while keeping `web`, `web-nodeport`, and `wrong-port` intact. Observe that `kubectl delete` reports the namespace (`service "web-lb" deleted from service-lab namespace`), added in Kubernetes 1.34 ([v1.34 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.34.md); [`delete.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/delete/delete.go)). <!-- exam-version-literal: historical 1.34 --> <!-- exam-version-literal: example 1.37 -->

<details>
<summary>Hint</summary>

Run `svclab delete svc web-lb` and confirm the remaining Services with `svclab get svc`.

</details>

<details>
<summary>Solution</summary>

```bash
svclab delete svc web-lb &&
  svclab get svc
```

</details>

Run the check block to verify Task 5:

```bash
(
  set -euo pipefail
  if svclab get svc web-lb >/dev/null 2>&1; then
    echo "FAIL: svc/web-lb still exists" >&2; exit 1
  fi
  for keep in web web-nodeport wrong-port; do
    svclab get svc "$keep" -o name >/dev/null || {
      echo "FAIL: expected svc/$keep to remain" >&2; exit 1
    }
  done
  echo "PASS: Task 5 verified (svc/web-lb absent; web, web-nodeport, wrong-port intact)"
)
```

### Task 6: Replace a Single Node's `kube-proxy` Pod

The lab cluster has a single node (`$SVCLAB_NODE`), standing in for one diagnosed node in a multi-node cluster.

**Goal:** Record the current `kube-proxy` Pod name on `$SVCLAB_NODE` in `SVCLAB_OLD_PROXY`, check its recent logs for errors, delete only that one Pod so the DaemonSet creates a replacement on the same node, wait until a new `kube-proxy` Pod is Ready on `$SVCLAB_NODE`, and verify that `iptables-save` on `$SVCLAB_NODE` contains the `default/kubernetes:https` Service rules.

<details>
<summary>Hint</summary>

Find the Pod with `svclab_cluster -n kube-system get pods -l k8s-app=kube-proxy --field-selector "spec.nodeName=$SVCLAB_NODE" -o name`, save it in `SVCLAB_OLD_PROXY`, read logs before deleting it, delete only `"$SVCLAB_OLD_PROXY"`, wait for a replacement Pod with a different name to become Ready, and inspect `docker exec "$SVCLAB_NODE" iptables-save`.

</details>

<details>
<summary>Solution</summary>

```bash
SVCLAB_OLD_PROXY=$(svclab_cluster -n kube-system get pods -l k8s-app=kube-proxy \
  --field-selector "spec.nodeName=${SVCLAB_NODE:?run Setup first}" -o name) &&
  [[ $SVCLAB_OLD_PROXY == pod/kube-proxy-?* && $SVCLAB_OLD_PROXY != *$'\n'* ]] &&
  { svclab_proxy_logs=$(svclab_cluster -n kube-system logs "$SVCLAB_OLD_PROXY" --since=5m) &&
    ( grep -i error <<<"$svclab_proxy_logs" || echo 'No error lines in recent kube-proxy logs.' ); } &&
  svclab_cluster -n kube-system delete "${SVCLAB_OLD_PROXY:?run the lookup first}" &&
  {
    svclab_new_proxy=""
    for ((svclab_i = 1; svclab_i <= 45; svclab_i++)); do
      svclab_cand=$(svclab_cluster -n kube-system get pods -l k8s-app=kube-proxy \
        --field-selector "spec.nodeName=${SVCLAB_NODE:?run Setup first}" \
        -o jsonpath='{range .items[*]}{.metadata.name}{" "}{.status.conditions[?(@.type=="Ready")].status}{"\n"}{end}') || true
      svclab_cand=$(awk -v old="${SVCLAB_OLD_PROXY#pod/}" '$1 != old && $2 == "True" { print "pod/" $1 }' <<<"$svclab_cand")
      if [[ $svclab_cand == pod/kube-proxy-?* && $svclab_cand != *$'\n'* ]]; then
        svclab_new_proxy=$svclab_cand
        break
      fi
      sleep 2
    done
    [[ -n $svclab_new_proxy ]]
  } &&
  svclab_cluster -n kube-system get pods -l k8s-app=kube-proxy -o wide &&
  docker exec "${SVCLAB_NODE:?run Setup first}" iptables-save | grep -F 'default/kubernetes:https'
```

</details>

Run the check block to verify Task 6:

```bash
(
  set -euo pipefail
  [[ ${SVCLAB_OLD_PROXY:-} == pod/kube-proxy-?* ]] || {
    echo "FAIL: SVCLAB_OLD_PROXY is not set to the replaced kube-proxy Pod name" >&2; exit 1
  }
  cur=$(svclab_cluster -n kube-system get pods -l k8s-app=kube-proxy \
    --field-selector "spec.nodeName=${SVCLAB_NODE:?run Setup first}" \
    -o jsonpath='{range .items[*]}{.metadata.name}{" "}{.status.conditions[?(@.type=="Ready")].status}{"\n"}{end}')
  ready_pods=$(awk '$2 == "True" { print "pod/" $1 }' <<<"$cur")
  [[ $ready_pods == pod/kube-proxy-?* && $ready_pods != *$'\n'* && $ready_pods != "$SVCLAB_OLD_PROXY" ]] || {
    echo "FAIL: expected one new Ready kube-proxy Pod (not $SVCLAB_OLD_PROXY), got '${ready_pods:-none}'" >&2; exit 1
  }
  docker exec "${SVCLAB_NODE:?run Setup first}" iptables-save | grep -qF 'default/kubernetes:https' || {
    echo "FAIL: default/kubernetes:https rules missing on $SVCLAB_NODE" >&2; exit 1
  }
  echo "PASS: Task 6 verified (replaced $SVCLAB_OLD_PROXY with $ready_pods and confirmed iptables rules)"
)
```

### Practice Drills

Run these eight short drills inside the active lab cluster before Cleanup. Each drill uses `svclab` or `svclab_cluster` so it touches only this run's cluster.

```bash
# Drill 1: View full Service configuration
svclab get svc web -o yaml
```

```bash
# Drill 2: List EndpointSlices and print ready, serving, and terminating conditions
svclab get endpointslices -l kubernetes.io/service-name=web &&
  svclab get endpointslices -l kubernetes.io/service-name=web \
    -o jsonpath='{range .items[*]}ports={.ports[*].port}{"\n"}{range .endpoints[*]}{.addresses[0]}{" ready="}{.conditions.ready}{" serving="}{.conditions.serving}{" terminating="}{.conditions.terminating}{"\n"}{end}{end}'
```

```bash
# Drill 3: Read NodePort and routing policy fields in one command
svclab get svc web-nodeport \
  -o jsonpath='nodePort={.spec.ports[0].nodePort} ext={.spec.externalTrafficPolicy} int={.spec.internalTrafficPolicy} dist={.spec.trafficDistribution}{"\n"}'
```

```bash
# Drill 4: Audit allocated NodePorts and healthCheckNodePorts across all namespaces
svclab_cluster get svc -A \
  -o jsonpath='{range .items[*]}{.metadata.namespace}{"/"}{.metadata.name}{" nodePorts="}{.spec.ports[*].nodePort}{" hc="}{.spec.healthCheckNodePort}{"\n"}{end}'
```

```bash
# Drill 5: Verify HTTP reachability from the client Pod to the Service
svclab_wait_http http://web
```

```bash
# Drill 6: See why strategic merge patch keeps omitted selector keys, then replace the whole selector safely
svclab apply -f - <<'EOF' &&
apiVersion: v1
kind: Service
metadata:
  name: drill-selector
spec:
  selector:
    app: old
    tier: api
  ports:
  - port: 80
    targetPort: 80
EOF
  svclab patch svc drill-selector -p '{"spec":{"selector":{"app":"web"}}}' &&
  svclab get svc drill-selector -o jsonpath='after strategic merge: {.spec.selector}{"\n"}' &&
  svclab_wait_endpoints drill-selector 0 &&
  svclab patch svc drill-selector --type=json -p '[{"op":"replace","path":"/spec/selector","value":{"app":"web"}}]' &&
  svclab get svc drill-selector -o jsonpath='after json replace: {.spec.selector}{"\n"}' &&
  svclab_wait_endpoints drill-selector 2 80 &&
  svclab_wait_http http://drill-selector
```

Expected: after the strategic merge patch, `tier: api` stays in `.spec.selector` and `drill-selector` still has `0` ready endpoints; after `--type=json` `replace`, `.spec.selector` becomes `{"app":"web"}`, two ready endpoints appear, and `http://drill-selector` serves nginx.

```bash
# Drill 7: Inspect kube-proxy Pods, configured mode, and startup log line
svclab_cluster -n kube-system get pods -l k8s-app=kube-proxy -o wide &&
  svclab_cluster -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\.conf}' | grep -E '^mode:' &&
  svclab_cluster -n kube-system logs -l k8s-app=kube-proxy --tail=50
```

```bash
# Drill 8: Create an Ingress without a controller and confirm empty ADDRESS, then remove it
svclab apply -f - <<'EOF' &&
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: drill-ingress
spec:
  rules:
  - host: myapp.example.com
    http:
      paths:
      - path: /api
        pathType: Prefix
        backend:
          service:
            name: web
            port:
              number: 80
EOF
  svclab_cluster get ingressclass &&
  svclab get ingress drill-ingress &&
  svclab describe ingress drill-ingress | grep -E 'Rules:|/api|web:80' &&
  svclab delete ingress drill-ingress
```

Expected: `No resources found` for `ingressclass`, `drill-ingress` shows an empty `ADDRESS` column because no Ingress controller is installed, `describe` shows `/api` pointing to `web:80`, and `delete` removes `drill-ingress`.

### Card A: A kube-proxy crash on one node breaks ClusterIP for every Pod in the cluster.

<details>
<summary>Reveal Card A</summary>

**False.** `kube-proxy` programs Service rules on each node independently ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-modes)). A crash on one node stops rule updates on that node (existing rules can keep forwarding until they go stale), while other nodes keep reconciling. Compare the same request from client Pods on two different nodes instead of assuming a cluster-wide failure.

</details>

### Card B: externalTrafficPolicy Local forwards NodePort traffic to Pods on other nodes.

<details>
<summary>Reveal Card B</summary>

**False.** With `externalTrafficPolicy: Local`, a node sends external traffic only to endpoints on that same node (ready endpoints first, or serving-and-terminating endpoints when no local ready endpoint remains) ([External traffic policy](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#external-traffic-policy)). A node with neither drops external traffic for that Service; however, keep in mind that an in-cluster Pod hitting `<NODE_IP>:<NODE_PORT>` may still be routed across nodes when local traffic detection is enabled.

</details>

### Card C: Empty endpoints mean the targetPort is wrong.

<details>
<summary>Reveal Card C</summary>

**False.** A wrong numeric `targetPort` leaves EndpointSlices populated with that wrong port number (Task 4), and a misspelled named `targetPort` still lists the Pod addresses with `PORTS: <unset>` ([`endpointslice/utils.go` in v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/utils.go#L76-L95)). Empty `ENDPOINTS` (`<unset>`) points to a selector mismatch or no matching Pods with IPs yet. <!-- exam-version-literal: example 1.37 -->

</details>

### Card D: kube-proxy logs are the first check for a selector mismatch.

<details>
<summary>Reveal Card D</summary>

**False.** A selector mismatch appears in the API as a Service with empty EndpointSlices, so compare `spec.selector` against Pod labels first ([Debug Services](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/#does-the-service-have-any-endpointslices)). Inspect `kube-proxy` later when EndpointSlices have usable endpoints and resolved ports, yet traffic fails on specific nodes.

</details>

**Success Criteria**:

- [ ] Created and verified a `ClusterIP` Service by EndpointSlices, HTTP check, and legacy `v1 Endpoints` deprecation warning (Task 1).
- [ ] Diagnosed and repaired a selector mismatch and verified recovery (Task 2).
- [ ] Created and verified a `NodePort` Service, its allocated port range, and its traffic policies (Task 3).
- [ ] Diagnosed and fixed a wrong numeric `targetPort` while EndpointSlices were still populated (Task 4).
- [ ] Diagnosed a `<pending>` `LoadBalancer`, proved its underlying NodePort worked, and deleted it cleanly (Task 5).
- [ ] Replaced one node's `kube-proxy` Pod, waited for its replacement, and confirmed `iptables` Service rules (Task 6).
- [ ] Completed all eight Practice Drills, including replacing a multi-key selector safely with `--type=json`.

### Cleanup

Remove only what Setup created: this run's kind cluster (and every exercise object inside it) plus the run's private directory under `/tmp`. Copying this block into a fresh terminal removes nothing because `SVCLAB_CREATED`, `SVCLAB_CLUSTER`, `SVCLAB_DIR`, and `SVCLAB_DOCKER_ID` are unset. The function also verifies that `SVCLAB_CLUSTER` matches the name derived from `SVCLAB_DIR`, confirms Docker still answers from the daemon ID Setup recorded in `$SVCLAB_DIR/docker-id`, deletes the cluster through the run's own kubeconfig (never touching your default kubeconfig), confirms `kind get clusters` no longer lists the cluster, checks for unexpected files in `$SVCLAB_DIR`, and only then removes the run directory and unsets all lab variables and helpers.

```bash
svclab_cleanup() {
  local clusters daemon recorded extra
  [[ ${SVCLAB_CREATED:-} == true && -n ${SVCLAB_CLUSTER:-} && -d ${SVCLAB_DIR:-} && -n ${SVCLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1
  }
  if [[ ! $SVCLAB_DIR =~ ^/tmp/cka-svclab\.[[:alnum:]]{8}$ ||
    $SVCLAB_CLUSTER != "cka-svclab-$(printf %s "${SVCLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$SVCLAB_DIR and $SVCLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"${SVCLAB_DIR:?run the Setup block first}/docker-id") || [[ -z $recorded || $recorded != "$SVCLAB_DOCKER_ID" ]]; then
    echo "The daemon record $SVCLAB_DIR/docker-id is missing or differs from SVCLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run svclab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster \
    --name "${SVCLAB_CLUSTER:?run the Setup block first}" \
    --kubeconfig "${SVCLAB_DIR:?run the Setup block first}/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $SVCLAB_DIR until deletion of $SVCLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$SVCLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $SVCLAB_CLUSTER; run svclab_cleanup again." >&2; return 1
  fi
  rm -rf -- "${SVCLAB_DIR:?run the Setup block first}/cache" &&
    rm -f -- "${SVCLAB_DIR:?run the Setup block first}/kubeconfig" "${SVCLAB_DIR:?run the Setup block first}/kubeconfig.lock" &&
    if ! extra=$(find "${SVCLAB_DIR:?run the Setup block first}" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
      echo "Cluster is gone, but $SVCLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1
    fi &&
    rm -f -- "${SVCLAB_DIR:?run the Setup block first}/docker-id" &&
    rmdir -- "${SVCLAB_DIR:?run the Setup block first}" || { printf '%s\n' "$recorded" > "$SVCLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $SVCLAB_CLUSTER and $SVCLAB_DIR."
  unset SVCLAB_CREATED SVCLAB_READY SVCLAB_CLUSTER SVCLAB_DIR SVCLAB_DOCKER_ID SVCLAB_NODE SVCLAB_NODE_IP \
    SVCLAB_NODEPORT SVCLAB_LB_NODEPORT SVCLAB_POD_IP SVCLAB_OLD_PROXY svclab_minor svclab_tool \
    svclab_missing_tool svclab_proxy_logs svclab_new_proxy svclab_cand svclab_i
  unset -f svclab svclab_cluster _svclab_ctl svclab_wait_endpoints svclab_wait_http \
    svclab_must_fail svclab_wait_refused svclab_reset_setup
}
if ! svclab_cleanup; then
  echo "svclab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
  false
fi
```

Expected: kind prints `Deleting cluster "cka-svclab-..."`, followed by `Removed kind cluster cka-svclab-... and /tmp/cka-svclab....`. There is no automatic `EXIT` cleanup so interrupting diagnosis never silently removes the lab.

- If `kind delete cluster` reports `failed to update kubeconfig` after a partial kubeconfig write, remove the partial files with `rm -f -- "${SVCLAB_DIR:?run the Setup block first}/kubeconfig" "${SVCLAB_DIR:?run the Setup block first}/kubeconfig.lock"` and run the Cleanup block again.
- If Cleanup reports that Docker is not answering from the recorded daemon, switch your Docker context or `DOCKER_HOST` back to the daemon Setup used and run the Cleanup block again.
- If you lose the Bash session, recover in a new shell with the `SVCLAB_DIR=...`, `SVCLAB_CLUSTER=...`, and `SVCLAB_DOCKER_ID=...` lines Setup printed (or inspect `ls -d /tmp/cka-svclab.*`, derive `SVCLAB_CLUSTER` as `cka-svclab-` plus the directory suffix in lower case, and read the recorded daemon ID from the run's file with `SVCLAB_DOCKER_ID=$(<"$SVCLAB_DIR/docker-id")`, never from whatever daemon Docker currently selects). Confirm `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists `$SVCLAB_CLUSTER`, set `SVCLAB_CREATED=true`, and run the Cleanup block above. Do this only for a directory and cluster you know this exercise created.

## Learner check

> Read-only syntax: `kubectl -n NAMESPACE describe endpointslices -l kubernetes.io/service-name=SERVICE_NAME`

A `ClusterIP` Service resolves by DNS, but client Pods time out when connecting to it. EndpointSlices for that Service show two `ready: true` backends on port `80`, and a direct client-Pod probe to each Pod IP on port `80` succeeds. What layers should you inspect next before changing Pod labels or restarting the Deployment?

---

## Sources

Kubernetes behavior was verified on 2027-01-02 against the Kubernetes 1.37 documentation (`v1-37.docs.kubernetes.io`), the `v1.37.0` source tag, and the 1.34 to 1.37 changelogs; kind behavior against the kind v0.33.0 release notes, docs, and source. <!-- exam-version-literal: historical 1.34 1.37 --> <!-- exam-version-literal: example 1.37 -->

- [Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/) — Service types, `port` vs `targetPort`, NodePort range `30000-32767` and static/dynamic bands, `nodePortAddresses` defaults (`iptables` vs `nftables`), `allocateLoadBalancerNodePorts`, `loadBalancerClass`, `ipMode`, deprecated `loadBalancerIP` (v1.24), deprecated `externalIPs` (v1.36), deprecated `v1` Endpoints (v1.33) and 1000-endpoint truncation (`endpoints.kubernetes.io/over-capacity: truncated`), headless Services, and `ExternalName`. <!-- exam-version-literal: historical 1.24 1.33 1.36 -->
- [Service API reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/) — Service fields and defaults (`selector`, `externalTrafficPolicy`, `internalTrafficPolicy`, `healthCheckNodePort`, `publishNotReadyAddresses`, `trafficDistribution`).
- [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/) — `ready`, `serving`, and `terminating` conditions, terminating-endpoint fallback, slice distribution, and Services without selectors.
- [Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/) — `kube-proxy` modes (`iptables` default in 1.37, `nftables` GA in 1.33, `ipvs` deprecated in 1.35 / disabled by default in 1.40 / removed in 1.43), `minSyncPeriod`, `internalTrafficPolicy`, `externalTrafficPolicy`, `trafficDistribution` (`PreferSameZone`, `PreferSameNode`), and traffic-policy precedence. <!-- exam-version-literal: historical 1.33 1.35 1.37 1.40 1.43 -->
- [Debug Services](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/) — Service troubleshooting ladder from DNS and EndpointSlices to backend Pods and `kube-proxy`.
- [Using Source IP](https://v1-37.docs.kubernetes.io/docs/tutorials/services/source-ip/) — Source NAT on `NodePort` under `Cluster` policy and source IP preservation under `Local` policy.
- [DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/) — Service DNS records, namespaces, and headless Service Pod records.
- [Ingress](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/) and [Ingress API reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/networking/ingress-v1/) — frozen GA Ingress API, Gateway API recommendation, `IngressClass`, host/path rules, `pathType`, and TLS Secrets.
- [Ingress NGINX Retirement](https://kubernetes.io/blog/2025/11/11/ingress-nginx-retirement/) — best-effort maintenance of community `ingress-nginx` ended in March 2026 with no further releases; Project Contour matches [Module 3.4](../../part3-services-networking/module-3.4-ingress/).
- [Cloud Controller Manager](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/cloud-controller/) — service controller provisioning cloud load balancers.
- [Network Policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/) — Pod traffic isolation layer between client and backend Pods.
- [DaemonSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/daemonset/#bare-pods) and [`kubectl rollout restart`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_restart/) — single-Pod replacement vs DaemonSet-wide rollout restart.
- [Managing Service Accounts](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-controller) — `default` ServiceAccount creation and Pod admission requirement.
- [`kubectl patch`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_patch/#options) and [kube-proxy configuration reference](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kube-proxy-config.v1alpha1/) — strategic merge vs JSON patch and `kube-proxy` `conntrack` configuration.
- [Version Skew Policy: kubectl](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl) — supported one-minor skew (1.36 to 1.38 for a 1.37 cluster). <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- Kubernetes `v1.37.0` source files: [`pkg/api/service/warnings.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/api/service/warnings.go), [`apiserver/pkg/endpoints/deprecation/deprecation.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/deprecation/deprecation.go), [`pkg/printers/internalversion/printers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go), [`endpointslice/utils.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/utils.go), [`endpointslice/reconciler.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/reconciler.go), [`pkg/proxy/topology.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/topology.go), [`pkg/proxy/endpointslicecache.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/endpointslicecache.go), [`pkg/proxy/iptables/proxier.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go), [`pkg/proxy/healthcheck/service_health.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/healthcheck/service_health.go), [`cmd/kube-proxy/app/server_linux.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-proxy/app/server_linux.go), [`pkg/registry/core/service/storage/alloc.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/service/storage/alloc.go), [`strategicpatch/patch.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apimachinery/pkg/util/strategicpatch/patch.go), [`kubectl/pkg/cmd/delete/delete.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/delete/delete.go). <!-- exam-version-literal: example 1.37 -->
- Kubernetes changelogs: [v1.34](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.34.md), [v1.35](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md), [v1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md), [v1.37](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md). <!-- exam-version-literal: historical 1.34 1.35 1.36 1.37 -->
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), [kind configuration](https://kind.sigs.k8s.io/docs/user/configuration/#kube-proxy-mode), [kind LoadBalancer](https://kind.sigs.k8s.io/docs/user/loadbalancer/), and [kind v0.33.0 defaults](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/apis/config/v1alpha4/default.go) — `kindest/node:v1.37.0` digest, default subnets (`10.244.0.0/16` Pods, `10.96.0.0/16` Services), and default `iptables` proxy mode. <!-- exam-version-literal: example 1.37 -->

## Next Module

Continue to [Module 5.7: Logging & Monitoring](../module-5.7-logging-monitoring/) to learn how logs and metrics sharpen troubleshooting once the traffic path is understood.
