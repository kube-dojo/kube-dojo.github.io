---
revision_pending: false
title: "Module 5.1: Services"
slug: k8s/ckad/part5-networking/module-5.1-services
sidebar:
  order: 1
lab:
  id: ckad-5.1-services
  url: https://killercoda.com/kubedojo/scenario/ckad-5.1-services
  duration: "45-55 min"
  difficulty: intermediate
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - Core networking concept, multiple types to understand
>
> **Time to Complete**: 45-55 minutes
>
> **Prerequisites**: [Module 1.3 (Multi-Container Pods)](/k8s/ckad/part1-design-build/module-1.3-multi-container-pods/), [Module 2.1 (Deployments)](/k8s/ckad/part2-deployment/module-2.1-deployments/), understanding of basic TCP/IP and DNS

---

## Learning Outcomes

After completing this module, you will be able to:

- **Design and create** ClusterIP, NodePort, LoadBalancer, ExternalName, and headless Services for realistic application exposure paths
- **Debug Service connectivity** by inspecting selectors, EndpointSlices (and legacy Endpoints), DNS names, and port mappings
- **Evaluate and compare** Service types for internal calls, node-level exposure, cloud load balancing, and direct Pod discovery
- **Implement multi-port Services and session affinity** without hiding how `port`, `targetPort`, and `nodePort` control traffic flow

## Why This Module Matters

Hypothetical scenario: you ship a three-replica API Deployment for a checkout workflow, and all three Pods are Running and Ready on their container port. Another Deployment calls one of those Pods directly by its Pod IP because that worked in a quick smoke test. After the next rolling update, Kubernetes replaces those Pods with new ones that receive different Pod IPs, so the caller fails even though the application code has no bug.

Pods are replaceable by design ([Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)). A Deployment replaces Pods during a rollout or after a node drain or eviction, and every replacement Pod gets a new Pod IP ([Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)). Meanwhile, a failed [readiness probe](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/) marks a Pod unready and removes it from normal Service traffic while its container keeps running, whereas a liveness or startup probe failure restarts the container inside the same Pod (preserving its Pod IP). Because Pod IPs and readiness change over time, clients need a stable network name and address that tracks whichever Pods are currently ready.

A Kubernetes **Service** provides that stable contract. You declare a name, a set of ports, and usually a **label selector** (a key-value filter matching Pod labels), and Kubernetes continuously updates the list of ready backend addresses behind that name ([Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)).

Services and Networking make up 20% of the CKAD exam, including the objective "Provide and troubleshoot access to applications via services" ([CNCF CKAD Curriculum](https://github.com/cncf/curriculum)). This module targets Kubernetes {{exam-version ckad}}, the current CKAD exam environment. Speed with `kubectl` helps during the exam, but reliable troubleshooting comes from checking one layer at a time: Service object, DNS, selector, ready EndpointSlices, port mapping, and forwarding rules.

## Service Types and Traffic Paths

A Service separates the address a client calls from the Pods that answer the request. On standard Linux clusters, a node agent called **kube-proxy** watches Services and their **EndpointSlices** (objects that store the IP addresses, ports, and readiness conditions of selected Pods) and programs kernel packet-forwarding rules on each node ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/)).

The Service's virtual IP (**VIP**) is not a Pod and not a user-space process listening in your namespace. It is an address translated by kube-proxy (or an equivalent network plugin) directly to a ready backend Pod IP and port ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/)). Replacing backend Pods changes the EndpointSlice addresses without changing the Service VIP, while deleting the Service removes the VIP even when every Pod stays healthy.

Readiness controls traffic routing, not Pod existence. A Pod can match a Service selector and show `Running`, yet receive no normal Service traffic while its readiness probe is failing ([Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)). That is why listing Pods and inspecting EndpointSlices answer two different questions.

The `spec.type` field chooses where the Service can be reached ([Publishing Services (ServiceTypes)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#publishing-services-service-types)):

- **`ClusterIP`** (default): allocates a cluster-internal VIP reachable only from inside the cluster.
- **`NodePort`**: builds on `ClusterIP` and opens a static port on each node's eligible IP addresses.
- **`LoadBalancer`**: asks an external controller (such as a cloud provider) to provision an external load balancer that routes to the Service.
- **`ExternalName`**: maps the Service name to an external DNS hostname using a `CNAME` record (a DNS alias), with no VIP and no proxying; any `spec.selector` is ignored.

### ClusterIP

`ClusterIP` is the default type because most Kubernetes calls travel from one Pod to another inside the cluster ([ClusterIP](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#type-clusterip)). Internal callers do not need to know which node runs the destination Pod. The manifest below exposes Service port `80` to clients and forwards traffic to container port `8080`.

```yaml
apiVersion: v1
kind: Service
metadata:
  name: my-service
spec:
  type: ClusterIP          # Default; may be omitted
  selector:
    app: my-app
  ports:
  - port: 80               # Port clients call on the Service
    targetPort: 8080       # Port the container listens on
```

On clusters configured for **dual-stack** networking (both IPv4 and IPv6), `.spec.ipFamilyPolicy` controls whether a Service receives one IP family (`SingleStack`, the default), prefers two (`PreferDualStack`), or requires both (`RequireDualStack`), while `.spec.ipFamilies` orders `.spec.clusterIPs` (with the first family assigned to `.spec.clusterIP`) ([IPv4/IPv6 dual-stack](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dual-stack/)). Configure clients with the Service DNS name rather than a literal IP address so your application works across single-stack and dual-stack clusters.

Preview an imperative Service manifest with `--dry-run=client -o yaml` before creating it ([kubectl expose](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_expose/)). `kubectl expose deployment` copies the Deployment's selector automatically, but **only when the Deployment selector uses `matchLabels` and no `matchExpressions`** ([kubectl expose Synopsis](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_expose/#synopsis)). If a Deployment uses `matchExpressions`, write the Service selector explicitly. From inside a Pod, call `http://SERVICE_NAME:80` (same namespace) or `http://SERVICE_NAME.NAMESPACE.svc.cluster.local:80`.

### NodePort

`NodePort` allocates a ClusterIP and opens a static port on each node from the cluster's Service node-port range, which defaults to `30000-32767` (`--service-node-port-range` on `kube-apiserver`) ([NodePort](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#type-nodeport)). Kubernetes splits that range into a lower static band (`30000-30085` by default) preferred for manually chosen ports and an upper dynamic band (`30086-32767` by default) used first for automatic assignment, spilling into the lower band only if the upper band is exhausted ([Avoiding NodePort collisions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#avoid-nodeport-collisions)).

```yaml
apiVersion: v1
kind: Service
metadata:
  name: my-nodeport
spec:
  type: NodePort
  selector:
    app: my-app
  ports:
  - port: 80               # Internal ClusterIP port
    targetPort: 8080       # Container port
    nodePort: 30080        # Static node port (30000-32767 by default)
```

Each node listens on the assigned `nodePort` across its configured `nodePortAddresses` — all local IP addresses by default in `iptables` mode, or only the node's primary IPv4/IPv6 addresses by default in `nftables` mode — subject to host firewalls and security groups ([NodePort](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#type-nodeport), [Migrating from iptables to nftables](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#migrating-from-iptables-mode-to-nftables)).

The `externalTrafficPolicy` field controls how a receiving node routes external packets ([Using Source IP](https://v1-37.docs.kubernetes.io/docs/tutorials/services/source-ip/)):

- **`Cluster`** (default): any node can forward external traffic across the cluster network to a ready Pod on another node, applying source **NAT** (Network Address Translation) so replies return through the receiving node.
- **`Local`**: preserves the client's original source IP by forwarding external traffic only to a usable backend on the receiving node. If a node has no local backend while other nodes do, kube-proxy drops the external packets so clients hitting that node time out ([External traffic policy](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#external-traffic-policy)).

<details>
<summary>Optional troubleshooting note: Local policy edge cases (terminating endpoints and zero global endpoints)</summary>

Under `externalTrafficPolicy: Local`, if no local endpoint is `ready`, kube-proxy falls back to local terminating endpoints that are still `serving` during graceful shutdown ([Traffic to terminating endpoints](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#traffic-to-terminating-endpoints)). If the Service has no usable endpoints anywhere in the cluster, `iptables` and `nftables` modes reject packets instead of silently dropping them ([kube-proxy `topology.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/topology.go#L96-L123)).

</details>

### LoadBalancer

`LoadBalancer` asks an external load-balancer controller (such as a cloud controller manager, MetalLB, or Cloud Provider KIND) to provision an external IP or hostname and write it to `.status.loadBalancer.ingress` ([LoadBalancer](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#loadbalancer)). When no controller is installed, the Service is still valid and receives a ClusterIP and ready endpoints for in-cluster callers, while `EXTERNAL-IP` stays `<pending>`. If a `LoadBalancer` stays `<pending>` unexpectedly, inspect the load-balancer controller, `spec.loadBalancerClass`, Service events, and provider quotas before touching the Deployment.

By default, Kubernetes also allocates a `nodePort` for a `LoadBalancer` Service (`spec.allocateLoadBalancerNodePorts: true`). When your load-balancer controller routes directly to Pod IPs, setting `spec.allocateLoadBalancerNodePorts: false` stops automatic NodePort allocation for new ports; it does not change the controller's forwarding mode or remove already allocated `spec.ports[].nodePort` entries on an existing Service, which must be cleared explicitly ([Disabling load balancer NodePort allocation](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#load-balancer-nodeport-allocation)). Clusters with multiple load-balancer implementations select one with the immutable `spec.loadBalancerClass` field ([LoadBalancer](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#loadbalancer)).

```yaml
apiVersion: v1
kind: Service
metadata:
  name: my-loadbalancer
spec:
  type: LoadBalancer
  selector:
    app: my-app
  ports:
  - port: 80
    targetPort: 8080
```

A `LoadBalancer` Service operates at **Layer 4** (TCP, UDP, or SCTP ports). Preview one with `kubectl expose deployment DEPLOYMENT_NAME --type=LoadBalancer --port=80 --target-port=8080 --dry-run=client -o yaml`. Check the formatted `EXTERNAL-IP` column with `kubectl get svc SERVICE_NAME -n NAMESPACE` (which combines `.status.loadBalancer.ingress` and any `.spec.externalIPs`), or append `-o yaml` to inspect `.status.loadBalancer.ingress` directly ([`printers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go#L1412-L1442)). When you need **Layer 7** HTTP host routing, path routing, or shared TLS termination across many Services, use Ingress (Module 5.2) or Gateway API ([Ingress](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/)).

### ExternalName

`ExternalName` maps a Kubernetes Service name to an external DNS name via `.spec.externalName` ([ExternalName](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#externalname)). Cluster DNS returns a **`CNAME` record**. There is no ClusterIP, no EndpointSlices, and no kube-proxy forwarding; any `spec.selector` (including the default `app=<name>` added by `kubectl create service externalname`) is ignored.

Because `ExternalName` works only in DNS, Kubernetes does not health-check the external target, rewrite TLS hostnames, or map ports. IPv4-looking strings in `externalName` are treated as literal DNS names, not IP addresses; to route to a fixed external IP, use a selectorless Service with a manually managed EndpointSlice instead ([Services without selectors](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#services-without-selectors)).

```yaml
apiVersion: v1
kind: Service
metadata:
  name: external-db
spec:
  type: ExternalName
  externalName: database.example.com
```

Preview an ExternalName manifest with `kubectl create service externalname SERVICE_NAME --external-name=EXTERNAL_HOST --dry-run=client -o yaml`.

### Accurate Traffic Path Model

Notice in the diagram below that kube-proxy translates `NodePort` packets directly to a ready Pod IP and `targetPort`; there is no extra hop through the ClusterIP and Service `port` ([iptables proxy mode](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-mode-iptables)). A `LoadBalancer` forwards through a NodePort or directly to Pods depending on the load-balancer controller ([LoadBalancer](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#loadbalancer)).

```text
ClusterIP:     Client Pod -> <ClusterIP>:80 -> <PodIP>:8080
NodePort:      Caller -> <NodeIP>:30080 -> <PodIP>:8080 (no VIP hop)
LoadBalancer:  Caller -> <ExternalIP>:80 -> <NodeIP>:30080 -> <PodIP>:8080
               (or -> <PodIP>:8080 if the controller supports direct Pod routing)
ExternalName:  Client Pod --DNS--> CNAME database.example.com (no proxy)
```

> **Pause and predict**: A Deployment runs three Ready Pods labeled `app: web`. You create a ClusterIP Service with selector `app: webapp`. How many ready endpoints will the Service's EndpointSlice have, and what single field on the Service proves why?

<details>
<summary>Check your prediction</summary>

The Service will have **0** ready endpoints. The Service object still receives a valid ClusterIP and DNS name, so `kubectl get svc` looks normal. Inspect `.spec.selector` (`kubectl describe svc SERVICE_NAME`) and compare it with the Pod labels (`kubectl get pods --show-labels`): `app: webapp` does not match `app: web`.

</details>

## Service Discovery, Selectors, and EndpointSlices

Service discovery has two separate parts: **name resolution** (turning a hostname into an IP or alias via DNS) and **backend selection** (matching labels to ready Pods via EndpointSlices). Keeping those layers separate stops you from debugging DNS when the selector is wrong, or editing selectors when DNS cannot resolve a cross-namespace name.

### Cluster DNS Names

Cluster DNS (typically **CoreDNS**) creates DNS records for Services using `<service-name>.<namespace>.svc.<cluster-domain>` ([DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/)). The default cluster domain is `cluster.local`.

| DNS Name | Scope |
|----------|-------|
| `SERVICE_NAME` | Same namespace as the calling Pod |
| `SERVICE_NAME.NAMESPACE` | Service in `NAMESPACE` (uses the Pod's search path) |
| `SERVICE_NAME.NAMESPACE.svc` | Explicit `svc` subdomain in `NAMESPACE` |
| `SERVICE_NAME.NAMESPACE.svc.cluster.local` | **FQDN** (Fully Qualified Domain Name) on default `cluster.local` clusters |

A Pod's `/etc/resolv.conf` search list puts its own namespace first ([Namespaces of Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#namespaces-of-services)). A Pod in `orders` asking for `payments` searches `orders.svc.cluster.local` first and fails with `NXDOMAIN` (name not found) if `payments` lives in `billing`. Use `payments.billing` or `payments.billing.svc.cluster.local` for cross-namespace calls.

### Environment Variables vs DNS

When a container starts in a Pod with `spec.enableServiceLinks` enabled (the default; [Pod API reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/workload-resources/pod-v1/#PodSpec)), kubelet injects environment variables such as `MY_SERVICE_SERVICE_HOST` and `MY_SERVICE_SERVICE_PORT` as a snapshot of same-namespace ClusterIP Services at container start ([Environment variables](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#environment-variables)). That snapshot never updates inside a running container, so always prefer DNS over Service environment variables.

### Label Selectors

A Service selector matches Pods whose labels contain **every** key-value pair in `.spec.selector` ([Defining a Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#defining-a-service)). The Service does not reference a Deployment by name; it matches Pods solely by labels.

```yaml
# Service selector
spec:
  selector:
    app: my-app
    tier: frontend

# Matching Pod metadata (must include ALL selector labels)
metadata:
  labels:
    app: my-app
    tier: frontend
```

Watch the difference between the two imperative commands:

- `kubectl expose deployment DEPLOYMENT_NAME` copies the Deployment's `matchLabels` selector ([kubectl expose](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_expose/)).
- `kubectl create service clusterip SERVICE_NAME --tcp=80:8080` ([kubectl create service clusterip](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_service_clusterip/)) does **not** read any Deployment; it always sets `selector: {app: SERVICE_NAME}` ([`create_service.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_service.go#L172-L195)). If your Pods carry `app: web` and you create `web-svc` with `kubectl create service`, the selector will not match until you update it.

### EndpointSlices and Deprecated Endpoints

**EndpointSlices** (`discovery.k8s.io/v1`, stable since Kubernetes v1.21) are the current API for tracking Service backends ([EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/)). Each slice groups up to 100 endpoints by default, supports dual-stack address types, and records three per-endpoint conditions ([EndpointSlice Conditions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions)): <!-- exam-version-literal: historical 1.21 -->

- **`ready`**: `true` when the endpoint is serving and not terminating (also `true` when the Service sets `publishNotReadyAddresses: true`).
- **`serving`**: tracks the Pod's `Ready` condition even while the Pod is terminating.
- **`terminating`**: `true` once the Pod has a deletion timestamp and is shutting down gracefully.

The older `core/v1` **Endpoints** API was **deprecated in Kubernetes 1.33** ([Endpoints (deprecated)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#endpoints)). Querying `kubectl get endpoints` in Kubernetes {{exam-version ckad}} still returns data for selector-based Services, but above 1,000 endpoints Kubernetes silently truncates the object to 1,000 endpoints (`endpoints.kubernetes.io/over-capacity: truncated`) and prints the warning `v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice`. In addition, manually created `EndpointSlice` objects for selectorless Services are not mirrored back into `v1 Endpoints` ([EndpointSlice mirroring](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#endpointslice-mirroring)). <!-- exam-version-literal: historical 1.33 -->

Be careful how you inspect EndpointSlices:

- The default `kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME` table prints endpoint addresses **without checking `conditions.ready`**, so unready Pods still appear in the `ENDPOINTS` column ([`printers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go#L891-L918)).
- `kubectl describe endpointslices` prints `Ready` (plus `TargetRef` and `NodeName`), but not `serving` or `terminating` ([`describe.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/describe/describe.go#L3127-L3207)).
- Use `kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME -o yaml` to inspect `conditions.ready`, `serving`, and `terminating` alongside every address.

Remember also that a `ready: true` EndpointSlice reflects the Pod's readiness probe — it does **not** prove the container is actually listening on every `targetPort` declared on the Service.

> **Pause and predict**: A Service's selector matches all three Pods of a Deployment, and all three Pods show status `Running`, but every Pod is failing its readiness probe. What will `kubectl get pods` show, and what will `kubectl get endpointslices -o yaml` show for those Pods?

<details>
<summary>Check your prediction</summary>

`kubectl get pods` shows `0/1` in the `READY` column while `STATUS` stays `Running`, because a failed readiness probe does not restart the container. In `kubectl get endpointslices -o yaml`, the Pods appear with `conditions.ready: false` (and `serving: false`), so kube-proxy excludes them from normal Service traffic until their readiness probes succeed. (The default `kubectl get endpointslices` table would still print their IP addresses without showing `ready: false`.)

</details>

## Port Mapping, Multi-Port Services, and Session Affinity

### Port Fields and Named Ports

Three port fields appear in Service specs, and each refers to a different boundary ([Service API reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/)):

- **`port`** (required): the port clients call on the Service VIP (or external LoadBalancer).
- **`targetPort`** (optional): the port number or **container port name** on the backend Pod that receives forwarded traffic; if omitted, it defaults to `port`.
- **`nodePort`** (optional, `NodePort`/`LoadBalancer` only): the static port opened on each node (`30000-32767` by default).

Keep **container port names** and **Service port names** distinct:

- A **container port name** lives in a Pod's `spec.containers[].ports[].name`. Both Service `targetPort` and HTTP/TCP probes (`readinessProbe`, `livenessProbe`, `startupProbe`) resolve named ports against the container's `ports[].name` ([Configure Liveness, Readiness and Startup Probes](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/)). A probe **cannot** resolve a name defined only on a Service.
- A **Service port name** lives in `spec.ports[].name`. When a Service defines **more than one port**, every port entry must have a unique DNS-label name (lowercase letters, digits, and hyphens) ([Multi-port Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#multi-port-services)). Service port names are referenced by Ingress backends (`backend.service.port.name`) and DNS **SRV records** (`_<port-name>._<protocol>.<service>.<namespace>.svc.<cluster-domain>`) ([DNS SRV records](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#srv-records)).

```yaml
apiVersion: v1
kind: Service
metadata:
  name: multi-port
spec:
  selector:
    app: my-app
  ports:
  - name: http             # Service port name (required for multi-port Services)
    port: 80
    targetPort: 8080       # Or a container port name such as "http-app"
  - name: https
    port: 443
    targetPort: 8443
```

Name ports after their protocol or purpose (`http`, `https`) rather than their number (`port-8080`) so the name stays accurate if the container port changes later.

### Session Affinity

By default, `spec.sessionAffinity` is `None`, meaning kube-proxy distributes new connections across ready endpoints without stickiness ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/)). Setting `sessionAffinity: ClientIP` routes connections from the same client IP to the same backend Pod using an inactivity timeout of `timeoutSeconds` (default `10800`, or 3 hours; valid range `1` to `86400`, or 1 day) ([Service API reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/)). In `iptables` mode, subsequent connections from that client IP refresh the `recent` entry's timer, so an active client can remain pinned beyond a single `timeoutSeconds` interval ([`iptables/proxier.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go#L1236-L1242)).

```yaml
apiVersion: v1
kind: Service
metadata:
  name: sticky-service
spec:
  selector:
    app: my-app
  sessionAffinity: ClientIP
  sessionAffinityConfig:
    clientIP:
      timeoutSeconds: 10800  # Default 10800s (3h); max 86400s (24h)
  ports:
  - port: 80
    targetPort: 8080
```

Session affinity is only a routing preference while the chosen Pod remains ready. If that Pod is replaced or fails readiness, traffic moves to another ready backend. Treat `ClientIP` affinity as a compatibility tool rather than a replacement for external session storage, because many users behind one NAT gateway share one client IP and can overload a single Pod.

### Quick Reference

Preview manifests safely with `--dry-run=client -o yaml` (for a fixed `nodePort`, edit the generated YAML or use the `NodePort` manifest above), then inspect Services, EndpointSlice readiness, DNS, and HTTP with ordinary `kubectl` commands:

```bash
# Preview Service manifests from a matchLabels-only Deployment
kubectl expose deployment DEPLOYMENT_NAME --port=80 --target-port=8080 --dry-run=client -o yaml
kubectl expose deployment DEPLOYMENT_NAME --type=NodePort --port=80 --target-port=8080 --dry-run=client -o yaml
kubectl expose deployment DEPLOYMENT_NAME --type=LoadBalancer --port=80 --target-port=8080 --dry-run=client -o yaml
kubectl expose deployment DEPLOYMENT_NAME --cluster-ip=None --port=80 --dry-run=client -o yaml

# Inspect Services, EndpointSlice conditions, DNS, and HTTP
kubectl get svc -n NAMESPACE
kubectl describe svc SERVICE_NAME -n NAMESPACE
kubectl get endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME -o yaml
kubectl exec CLIENT_POD -n NAMESPACE -- nslookup SERVICE_NAME.NAMESPACE.svc.cluster.local
kubectl exec CLIENT_POD -n NAMESPACE -- wget -qO- --timeout=3 http://SERVICE_NAME:80
```

When no client Pod exists yet, you can launch a temporary debug Pod that deletes itself when the command exits (verify `kubectl config current-context` first so you target the intended cluster):

```bash
kubectl run debug-pod -n NAMESPACE --image=busybox:1.36 --rm -i --restart=Never -- \
  nslookup SERVICE_NAME.NAMESPACE.svc.cluster.local
kubectl run debug-pod -n NAMESPACE --image=busybox:1.36 --rm -i --restart=Never -- \
  wget -qO- --timeout=3 http://SERVICE_NAME:80
```

## Headless Services and StatefulSet Discovery

A **headless Service** sets `spec.clusterIP: None` ([Headless Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#headless-services)). Kubernetes allocates no virtual IP, and kube-proxy performs no load balancing or proxying for it.

When a headless Service has a selector, Kubernetes still creates EndpointSlices for matching Pods, and cluster DNS returns `A`/`AAAA` records directly for the ready Pod IPs instead of a single VIP ([DNS for Headless Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#a-aaaa-records)). Clients receive the list of peer IPs and choose how to connect.

Headless Services are commonly paired with **StatefulSets** (controllers for stateful workloads such as databases with stable Pod names like `db-0`, `db-1`). Complete StatefulSet peer discovery during startup involves three settings:

1. Set `spec.serviceName` on the StatefulSet to the governing headless Service name so each Pod receives a stable per-Pod DNS record `<pod-name>.<service-name>.<namespace>.svc.<cluster-domain>` ([StatefulSets: Stable Network ID](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/#stable-network-id)).
2. If members must discover peers **before** those peers pass their readiness probes (for example during quorum bootstrap), set `publishNotReadyAddresses: true` on the headless Service ([Service API reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/#ServiceSpec)).
3. Because a StatefulSet defaults to `podManagementPolicy: OrderedReady` — waiting for `db-0` to become Ready before creating `db-1` — a workload whose first member needs quorum with later peers to pass readiness also needs `podManagementPolicy: Parallel` (or ordered-friendly readiness) ([Pod Management Policies](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/#pod-management-policies)).

```yaml
apiVersion: v1
kind: Service
metadata:
  name: headless-db
spec:
  clusterIP: None                # Headless: no VIP, DNS returns Pod IPs
  publishNotReadyAddresses: true # Publish DNS records even before Pods are Ready
  selector:
    app: db
  ports:
  - name: db
    port: 5432
    targetPort: 5432
```

> **Pause and predict**: Choose the Service configuration for three workloads: (1) a stateless frontend calling a three-replica API, (2) a StatefulSet database whose members must discover each other while bootstrapping, and (3) Pods that need a stable internal DNS name pointing to an external managed database hostname.

<details>
<summary>Check your prediction</summary>

1. **ClusterIP** for the frontend-to-API call: one stable internal VIP with automatic load balancing across ready Pods.
2. **Headless Service (`clusterIP: None`)** with `publishNotReadyAddresses: true`, referenced by the StatefulSet's `spec.serviceName` — plus `podManagementPolicy: Parallel` if the first Pod requires quorum with later peers before becoming Ready.
3. **ExternalName** for the managed database hostname: returns a DNS `CNAME` alias without creating Kubernetes endpoints.

</details>

## Patterns, Anti-Patterns, and Troubleshooting

Start every Service design by asking who the caller is, and choose the narrowest exposure that serves that caller.

| Caller / Requirement | Choose | Why It Works | Scaling & Operational Note |
|----------------------|--------|--------------|----------------------------|
| Pods calling a backend inside the cluster | `ClusterIP` | Internal VIP and DNS follow Pods without exposing nodes | Add NetworkPolicies to restrict cross-namespace callers |
| Lab or controlled node-level L4 access without a cloud LB | `NodePort` | Allocates immediately without waiting on `<pending>` | Check host firewalls on receiving nodes and kube-proxy `nodePortAddresses` |
| External L4 TCP/UDP traffic in a cluster with a LB controller | `LoadBalancer` | Delegates external IP lifecycle to the platform | Use Ingress or Gateway API when many HTTP routes share one edge IP |
| StatefulSet or client managing per-Pod connections | Headless (`clusterIP: None`) | DNS returns backing Pod IPs directly | Set `spec.serviceName`, plus `publishNotReadyAddresses: true` and `podManagementPolicy: Parallel` for quorum bootstrap |
| In-cluster Pods needing an alias for an external hostname | `ExternalName` | DNS `CNAME` maps the Service name to the external host | No health checks, port mapping, or TLS hostname rewriting |

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Hard-coding Pod IPs in app configuration | Rollouts, evictions, and other Pod replacements change Pod IPs | Call the Service DNS name |
| Exposing every Service as NodePort | Opens a port on every node and widens the firewall surface | Default to ClusterIP; expose only entry-point workloads |
| Assuming `kubectl create service` copies Deployment labels | It always sets `app=<service-name>`, causing empty EndpointSlices when labels differ | Use `kubectl expose deployment` (for `matchLabels`-only selectors) or write YAML and verify EndpointSlices |
| Relying only on `kubectl get endpoints` | Deprecated since 1.33, emits a warning, and misses manual EndpointSlices on selectorless Services <!-- exam-version-literal: historical 1.33 --> | Inspect `kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME -o yaml` |
| Treating ExternalName as a health-checking proxy | ExternalName returns a DNS `CNAME` only | Use an ingress/egress proxy or gateway when health checks or policy are required |

### Step-by-Step Troubleshooting Sequence

When debugging a broken Service on the CKAD exam, follow one fixed sequence so each command rules out one layer ([Debug Services](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/)):

1. `kubectl get svc SERVICE_NAME -n NAMESPACE` — confirm the Service exists, its type, VIP, ports, and `EXTERNAL-IP`.
2. `kubectl describe svc SERVICE_NAME -n NAMESPACE` — read `.spec.selector`, `Port`, `TargetPort`, and `NodePort`.
3. `kubectl get endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME -o yaml` — inspect `conditions.ready: true` alongside addresses (the default `get endpointslices` table prints addresses even when `ready: false`).
4. `kubectl get pods -n NAMESPACE --show-labels` — compare Pod labels and `READY` counts against the selector.
5. Run DNS (`nslookup`) and HTTP (`wget`/`curl`) checks from an in-cluster Pod before blaming firewalls or load balancers.

In production reviews, separate object ownership from network isolation. An application team typically owns a namespaced `ClusterIP` Service, yet Pods in other namespaces can still reach it by default unless an enforced `NetworkPolicy` restricts that traffic ([Network Policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#default-policies)). By contrast, `LoadBalancer` Services often involve platform quotas, external DNS, and TLS elsewhere in the stack, and `NodePort` Services widen node-level firewall exposure.

## Did You Know?

- **kube-proxy programs kernel packet rules instead of proxying traffic in user space.** In Kubernetes {{exam-version ckad}}, Linux clusters default to `iptables` mode and a future version will switch the default to `nftables` ([Proxy modes](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-modes)); `nftables` reached GA in v1.33 ([Feature Gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/)), and `ipvs` is deprecated since v1.35 ([IPVS proxy mode](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-mode-ipvs)). <!-- exam-version-literal: historical 1.33 1.35 -->
- **Services are namespaced objects, yet their ClusterIP is reachable across namespaces unless blocked by NetworkPolicy.** Namespaces scope object names and DNS paths (`payments.billing` vs `payments.default`), not Pod-to-Service packet forwarding ([Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)).
- **A ready EndpointSlice proves Pod readiness, not that every Service port is listening.** If a multi-port Service declares a second port where the container does not listen, the EndpointSlice still marks the Pod `ready: true` while connections to that port are refused.
- **Services without selectors can still route traffic through manual EndpointSlices.** Leaving `.spec.selector` empty lets you point a Service VIP at an external IP address via a manually managed `EndpointSlice`, unlike `ExternalName` which only creates a DNS `CNAME` ([Services without selectors](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#services-without-selectors)).

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Selector does not match Pod labels | The Service gets a VIP, but EndpointSlices have no endpoints | Compare `kubectl describe svc SERVICE_NAME` with `kubectl get pods --show-labels`, then fix the selector or Pod labels |
| Wrong `targetPort` | Traffic arrives at the Service `port` and forwards to a port where nothing listens | Compare `TargetPort` on the Service with the container's listening port, then update `targetPort` |
| Defining a port name only on the Service and referencing it in a probe | HTTP and TCP probes resolve named ports from `spec.containers[].ports[].name`, never from the Service | Add the matching `name` to the container's `ports` entry in the Pod template |
| Using a Pod IP instead of Service DNS | Works until a rollout, eviction, or Pod replacement assigns a new Pod IP | Configure clients with `SERVICE_NAME` or `SERVICE_NAME.NAMESPACE.svc.cluster.local` |
| Forgetting the namespace in cross-namespace DNS | Short names search only the calling Pod's own namespace first | Use `SERVICE_NAME.NAMESPACE` or `SERVICE_NAME.NAMESPACE.svc.cluster.local` |
| Assuming `NodePort` fails on one node because the Deployment is broken | `externalTrafficPolicy: Local` on a node with no local endpoint, kube-proxy `nodePortAddresses`/proxy mode (`nftables` defaults to primary node IPs), or host firewalls can block traffic | Check `externalTrafficPolicy`, EndpointSlice node placement, kube-proxy mode and `nodePortAddresses`, and host firewalls on the receiving node |
| Leaving ports unnamed on a multi-port Service | The API server rejects multi-port Services without unique DNS-label port names | Add a unique `name` such as `http` or `http-alt` to each entry in `spec.ports` |

## Quiz

<details>
<summary>Question 1: A developer creates a Service with <code>port: 80</code> and <code>targetPort: 8080</code>. Clients call port <code>80</code> and get connection refused, while the Ready Pods listen on port <code>80</code>. What is wrong and how do you fix it?</summary>

The Service forwards packets to the wrong container port. `port` is the client-facing Service port, whereas `targetPort` is the port on the backend Pod ([Service API reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/)). Update the Service to `targetPort: 80` (or omit `targetPort` so it defaults to `port`), verify the EndpointSlice port, and test from an in-cluster Pod.

</details>

<details>
<summary>Question 2: A Deployment named <code>myapp</code> runs three Ready Pods labeled <code>app: myapp</code>. A developer creates a Service with <code>kubectl create service clusterip myservice --tcp=80:80 --dry-run=client -o yaml</code>, applies it, and sees <code>ENDPOINTS &lt;unset&gt;</code> in <code>kubectl get endpointslices -l kubernetes.io/service-name=myservice</code>. What caused the empty endpoints, and how do you prove and fix it?</summary>

`kubectl create service clusterip myservice` ([kubectl create service clusterip](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_service_clusterip/)) writes `selector: {app: myservice}`, which does not match Pods labeled `app: myapp` ([`create_service.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_service.go#L172-L195)). Compare `kubectl describe svc myservice` with `kubectl get pods --show-labels` to prove the mismatch, then update the single key with `kubectl patch service SERVICE_NAME -n NAMESPACE -p '{"spec":{"selector":{"app":"APP_LABEL"}}}'` (avoid blind `kubectl set selector` on multi-key Services because `set selector` overwrites the entire selector; [kubectl set selector](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_selector/)). You can also preview recreating the Service with `kubectl expose deployment DEPLOYMENT_NAME --name=SERVICE_NAME --port=80 --dry-run=client -o yaml` when the Deployment uses `matchLabels` only. You cannot edit a running `apps/v1` Deployment's `.spec.selector` because Deployment selectors are immutable ([Deployments: Selector](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#selector)).

</details>

<details>
<summary>Question 3: A Pod in the <code>orders</code> namespace needs to call a Service named <code>payments</code> in the <code>billing</code> namespace. The client calls <code>http://payments:80</code> and gets a DNS lookup failure. What URL should it use and why?</summary>

Use `http://payments.billing:80` or `http://payments.billing.svc.cluster.local:80` (on a standard `cluster.local` cluster). A short name resolves against the calling Pod's own namespace search path first (`orders.svc.cluster.local`), so it looks for `payments` in `orders` instead of `billing` ([Namespaces of Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#namespaces-of-services)).

</details>

<details>
<summary>Question 4: External users reach a NodePort Service at <code>NODE_1:30080</code> but time out at <code>NODE_2:30080</code>, while both nodes are Ready and the Service has ready endpoints. What should you check before editing the Deployment?</summary>

First inspect `.spec.externalTrafficPolicy` on the Service: with `Local`, `NODE_2` drops external packets (causing a client timeout) when `NODE_2` has no local usable backend Pod ([Using Source IP](https://v1-37.docs.kubernetes.io/docs/tutorials/services/source-ip/)). Also check kube-proxy mode and `nodePortAddresses` (`nftables` defaults to the node's primary IPv4/IPv6 addresses and does not add host-firewall allow rules; [Migrating from iptables to nftables](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#migrating-from-iptables-mode-to-nftables)), along with host firewalls, security groups, and kube-proxy health on `NODE_2`.

</details>

<details>
<summary>Question 5: A StatefulSet database needs every member to discover its peers by stable Pod DNS name, including during initial quorum bootstrap before Pods are Ready. A teammate proposes a normal ClusterIP Service. Why is that insufficient, and what settings are needed instead?</summary>

A normal ClusterIP Service hides individual Pods behind one virtual IP, which does not give members per-Pod identities. Instead: (1) create a headless Service with `clusterIP: None`, (2) set `spec.serviceName` on the StatefulSet to that headless Service's name so each Pod gets `<pod-name>.<service-name>.<namespace>.svc.cluster.local`, (3) set `publishNotReadyAddresses: true` on the headless Service so unready Pods appear in DNS while bootstrapping, and (4) if the first Pod requires quorum with later peers to become Ready, set `podManagementPolicy: Parallel` on the StatefulSet because default `OrderedReady` will not create `db-1` until `db-0` is Ready ([StatefulSets](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/#stable-network-id), [Service API reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/#ServiceSpec)).

</details>

<details>
<summary>Question 6: A developer creates a Service with two ports (80 and 9090) and no port names, and the API server rejects it. After adding <code>name: http</code> and <code>name: metrics</code> to the Service, they also set <code>httpGet.port: http</code> on the Pod's readiness probe without naming any container port. What happens?</summary>

Adding unique DNS-label names (`http` and `metrics`) fixes the multi-port Service validation error ([Multi-port Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#multi-port-services)). However, the Pod's readiness probe fails because kubelet resolves named probe ports only against `spec.containers[].ports[].name` on the container, not against Service port names ([Probes](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/)). Add `name: http` on the container port as well.

</details>

<details>
<summary>Question 7: A team enables <code>sessionAffinity: ClientIP</code> because users lose in-memory login state across Pods. What risks should you raise in review, and what stronger design fits Kubernetes?</summary>

`ClientIP` affinity sticks traffic from the same client IP to one Pod using an inactivity timeout of `timeoutSeconds` (default `10800`, max `86400`; refreshed on subsequent connections in `iptables` mode; [Service API reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/), [`iptables/proxier.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go#L1236-L1242)). Many users behind one NAT gateway share one client IP and can overload a single Pod, and affinity still breaks whenever that Pod is replaced or fails readiness. Store session state outside the Pod (for example in a shared cache or database) so any healthy Pod can answer any request.

</details>

## Hands-On Exercise

In this exercise, you create a disposable **kind** (Kubernetes in Docker) practice cluster running Kubernetes 1.37 (`kindest/node:v1.37.0` with kind v0.33.0) and practice ClusterIP, NodePort, selector troubleshooting, multi-port session affinity, headless DNS, ExternalName, LoadBalancer, and cross-namespace Service access using plain `kubectl` commands. <!-- exam-version-literal: example 1.37 -->

This lab uses two pinned container images: `nginx:1.30` (listens on port 80 and serves `<title>Welcome to nginx!</title>`) and `busybox:1.36` (provides `nslookup` and `wget`). You need Docker, kind v0.33.0, and a `kubectl` client from 1.36 to 1.38. <!-- exam-version-literal: example 1.36 1.38 -->

### Success Criteria

- [ ] Start the practice kind cluster and verify a 3-replica `web` Deployment and `client` Pod are Ready
- [ ] Expose `web` with a ClusterIP Service using a named `targetPort`, verify ready EndpointSlice conditions, DNS, and HTTP
- [ ] Expose `web` as a NodePort Service and reach it through the node's `InternalIP` and assigned port
- [ ] Diagnose a broken Service selector (0 endpoints and `Connection refused`), then patch it and verify recovery
- [ ] Create a multi-port ClusterIP Service with `ClientIP` session affinity and verify HTTP on both ports
- [ ] Compare headless DNS, `ExternalName` CNAME, and `LoadBalancer` status, then complete the cross-namespace Challenge and clean up

### Setup

> **Warning:** Confirm `kubedojo-ckad51` is not already in `kind get clusters` before creating or deleting it, and keep `KUBECONFIG` pointed at `$HOME/kubedojo-ckad51.yaml` so your `kubectl` commands talk only to this practice cluster and never touch another cluster.

```bash
kind get clusters            # kubedojo-ckad51 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-ckad51.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-ckad51 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

In another terminal, run the export line first.

Create the `ckad-svc-lab` namespace, set it as the default namespace for this context, and deploy the 3-replica `web` Deployment (container port named `http` on port `80`) plus the `client` Pod:

```bash
kubectl create namespace ckad-svc-lab
kubectl config set-context --current --namespace=ckad-svc-lab
kubectl apply -f - <<'EOF'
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
        image: nginx:1.30
        ports:
        - name: http
          containerPort: 80
EOF
kubectl rollout status deployment/web --timeout=2m
kubectl run client --image=busybox:1.36 --restart=Never -- sleep 3600
kubectl wait --for=condition=Ready pod/client --timeout=2m
```

Expected: `kubedojo-ckad51-control-plane` shows `Ready`, `deployment "web" successfully rolled out`, and `pod/client condition met`.

### Task 1: Expose a ClusterIP Service and Verify DNS

**Goal**: Expose `deployment/web` as a ClusterIP Service named `web` on port `80` forwarding to the container's named port `http`, then verify its EndpointSlice readiness conditions, FQDN resolution, and HTTP response.

**Hint**: `kubectl expose deployment` copies `matchLabels` automatically; pass `--port=80 --target-port=http`.

<details>
<summary>Solution</summary>

```bash
kubectl expose deployment web --port=80 --target-port=http
```

</details>

**Check**:

```bash
kubectl describe svc web
kubectl get endpointslices -l kubernetes.io/service-name=web -o yaml
kubectl exec client -- wget -qO- --timeout=3 http://web.ckad-svc-lab.svc.cluster.local:80
```

Expected: `describe svc web` shows `Type: ClusterIP`, an allocated `IP` (not `None`), `Selector: app=web`, `Port: <unset> 80/TCP`, and `TargetPort: http/TCP`; the EndpointSlice YAML lists three `web-*` targets with `ready: true`, `serving: true`, and `terminating: false`; and `wget` prints `<title>Welcome to nginx!</title>`. A wrong result shows `IP: None`, no `ready: true` endpoints, or `wget: can't connect to remote host: Connection refused`.

### Task 2: Expose a NodePort Service and Reach It via the Node IP

**Goal**: Expose `deployment/web` as a NodePort Service named `web-np` (`80 -> http`), inspect the assigned port in `30000-32767` and the node `InternalIP`, and reach nginx through `http://<NodeIP>:<nodePort>` from `client`.

**Hint**: Add `--name=web-np --type=NodePort` to `kubectl expose deployment web`; `kubectl get nodes -o wide` shows the node's `INTERNAL-IP`.

<details>
<summary>Solution</summary>

```bash
kubectl expose deployment web --name=web-np --type=NodePort --port=80 --target-port=http
```

</details>

**Check**:

```bash
kubectl describe svc web-np
NODE_IP=$(kubectl get nodes -o jsonpath='{.items[0].status.addresses[?(@.type=="InternalIP")].address}')
kubectl exec client -- wget -qO- --timeout=3 "http://$NODE_IP:$(kubectl get svc web-np -o jsonpath='{.spec.ports[0].nodePort}')"
```

Expected: `describe svc web-np` shows `Type: NodePort`, `Port: <unset> 80/TCP`, `TargetPort: http/TCP`, and a `NodePort` in `30000-32767`; and `wget` prints `<title>Welcome to nginx!</title>`. A wrong result shows `Type: ClusterIP` (no `NodePort` field) or fails to connect with `Connection refused`.

### Task 3: Debug a Broken Selector and Verify Recovery

**Goal**: Create a Service named `broken-svc` (`80 -> http`) with selector `app: wrong-label`, confirm it has zero endpoints and refuses connections, then patch `.spec.selector.app` to `web` and verify recovery.

**Hint**: Compare `kubectl describe svc broken-svc` with `kubectl get pods --show-labels`, then repair the single selector key with `kubectl patch svc`.

<details>
<summary>Solution (Step 1: create the broken Service)</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Service
metadata:
  name: broken-svc
spec:
  selector:
    app: wrong-label
  ports:
  - port: 80
    targetPort: http
EOF
```

</details>

**Check (before patching)**:

```bash
kubectl get endpointslices -l kubernetes.io/service-name=broken-svc
kubectl exec client -- wget -qO- --timeout=3 http://broken-svc:80
```

Expected: `get endpointslices` shows `<unset>` under `ENDPOINTS`, and `wget` fails with `Connection refused`. A wrong result returns nginx HTML or shows endpoint IPs before you patch the selector.

<details>
<summary>Solution (Step 2: patch the selector)</summary>

```bash
kubectl patch svc broken-svc -p '{"spec":{"selector":{"app":"web"}}}'
```

</details>

**Check (after patching)**:

```bash
kubectl describe svc broken-svc
kubectl get endpointslices -l kubernetes.io/service-name=broken-svc -o yaml
kubectl exec client -- wget -qO- --timeout=3 http://broken-svc:80
```

Expected: `describe svc broken-svc` shows `Selector: app=web`, the EndpointSlice YAML shows three `web-*` targets with `ready: true`, and `wget` prints `<title>Welcome to nginx!</title>`. A wrong result still shows `Selector: app=wrong-label`, no `ready: true` endpoints, or `Connection refused`.

### Task 4: Build a Multi-Port Service with `ClientIP` Session Affinity

**Goal**: Create a ClusterIP Service named `web-multi` selecting `app: web` with `sessionAffinity: ClientIP` (`timeoutSeconds: 10800`) and two named TCP ports — `http` (`80 -> http`) and `http-alt` (`8080 -> http`) — then verify that it has an allocated ClusterIP and serves nginx on both ports.

**Hint**: Every port on a multi-port Service requires a unique `name`; set `sessionAffinity: ClientIP` and `sessionAffinityConfig.clientIP.timeoutSeconds: 10800`. Note that `nginx:1.30` listens only on container port `80` (`http`), so pointing both Service ports to `http` lets you test both ports live.

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Service
metadata:
  name: web-multi
spec:
  selector:
    app: web
  sessionAffinity: ClientIP
  sessionAffinityConfig:
    clientIP:
      timeoutSeconds: 10800
  ports:
  - name: http
    port: 80
    targetPort: http
  - name: http-alt
    port: 8080
    targetPort: http
EOF
```

</details>

**Check**:

```bash
kubectl describe svc web-multi
kubectl exec client -- wget -qO- --timeout=3 http://web-multi:80
kubectl exec client -- wget -qO- --timeout=3 http://web-multi:8080
```

Expected: `describe svc web-multi` shows `Type: ClusterIP`, an allocated `IP` (not `None`), `Session Affinity: ClientIP`, both ports (`http 80/TCP` and `http-alt 8080/TCP` targeting `http/TCP`), and three endpoints; both `wget` commands print `<title>Welcome to nginx!</title>`. A wrong result shows `IP: None`, `Session Affinity: None`, or `Connection refused` on port `8080`.

### Task 5: Compare Headless DNS, `ExternalName` CNAME, and `LoadBalancer`

**Goal**: Create three Services in `ckad-svc-lab` and compare their DNS and status behavior:

1. `web-headless`: headless Service (`clusterIP: None`, `80 -> http`) targeting `deployment/web`.
2. `web-alias`: `ExternalName` Service aliasing `web.ckad-svc-lab.svc.cluster.local`.
3. `web-lb`: `LoadBalancer` Service (`80 -> http`) targeting `deployment/web`.

**Hint**: Use `--cluster-ip=None` for `web-headless`, `kubectl create service externalname` for `web-alias`, and `--type=LoadBalancer` for `web-lb`.

<details>
<summary>Solution</summary>

```bash
kubectl expose deployment web --name=web-headless --cluster-ip=None --port=80 --target-port=http
kubectl create service externalname web-alias --external-name=web.ckad-svc-lab.svc.cluster.local
kubectl expose deployment web --name=web-lb --type=LoadBalancer --port=80 --target-port=http
```

</details>

**Check**:

```bash
kubectl get svc web-headless web-alias web-lb
kubectl exec client -- nslookup web-headless.ckad-svc-lab.svc.cluster.local
kubectl exec client -- nslookup web-alias.ckad-svc-lab.svc.cluster.local
```

Expected: `web-headless` shows `CLUSTER-IP: None` and `nslookup` returns three `Address:` lines (the three `web` Pod IPs directly); `web-alias` shows `TYPE: ExternalName` and `nslookup` prints `canonical name = web.ckad-svc-lab.svc.cluster.local`; `web-lb` shows `TYPE: LoadBalancer` with `EXTERNAL-IP: <pending>` on a plain kind cluster with no load-balancer controller (a populated external address is valid if a controller such as Cloud Provider KIND runs on your host; inspect `.status.loadBalancer.ingress` directly with `kubectl get svc web-lb -o yaml`). A wrong result shows a single VIP for `web-headless` or `NXDOMAIN` / `can't resolve` for `web-alias`.

### Challenge: Cross-Namespace Service Access

**Goal**: Create a second namespace `ckad-svc-client` with a `busybox:1.36` Deployment named `remote-client`, prove that calling the short name `http://web:80` from `ckad-svc-client` fails DNS lookup, and prove that calling `http://web.ckad-svc-lab:80` succeeds.

**Hint**: A Pod's search path checks its own namespace (`ckad-svc-client`) first; qualify the Service name with `.ckad-svc-lab` to reach across namespaces.

<details>
<summary>Solution</summary>

```bash
kubectl create namespace ckad-svc-client
kubectl -n ckad-svc-client create deployment remote-client --image=busybox:1.36 -- sleep 3600
kubectl -n ckad-svc-client rollout status deployment/remote-client --timeout=2m
```

</details>

**Check**:

```bash
kubectl -n ckad-svc-client exec deploy/remote-client -- wget -qO- --timeout=3 http://web:80
kubectl -n ckad-svc-client exec deploy/remote-client -- wget -qO- --timeout=3 http://web.ckad-svc-lab:80
```

Expected: the first command fails with `wget: bad address 'web'`, and the second command prints `<title>Welcome to nginx!</title>`. A wrong result resolves `http://web:80` (meaning you ran inside `ckad-svc-lab` instead of `ckad-svc-client`) or fails the qualified URL with `bad address`.

### Cleanup

Confirm you are deleting the practice cluster `kubedojo-ckad51` before running Cleanup; `kind delete cluster` removes the entire cluster and its workloads:

```bash
kind delete cluster --name kubedojo-ckad51
rm -f "$HOME/kubedojo-ckad51.yaml"
```

## Sources

- [Kubernetes v1.37: Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/) — Service types (`ClusterIP`, `NodePort`, `LoadBalancer`, `ExternalName`, headless), NodePort static/dynamic bands, `allocateLoadBalancerNodePorts`, `loadBalancerClass`, multi-port naming, environment variables, selectorless Services, and `v1 Endpoints` deprecation since 1.33. <!-- exam-version-literal: example 1.37 --> <!-- exam-version-literal: historical 1.33 -->
- [Kubernetes v1.37: Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/) — kube-proxy `iptables`, `nftables`, and deprecated `ipvs` modes, `externalTrafficPolicy`, traffic to terminating endpoints, and session affinity. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/) — Service `A`/`AAAA` and `SRV` records, namespace search paths, and headless Service DNS. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/) — EndpointSlice scaling, `ready`, `serving`, and `terminating` conditions, and one-way mirroring from deprecated `v1 Endpoints`. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Feature Gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/) — `NFTablesProxyMode` Stable (GA) in Kubernetes 1.33. <!-- exam-version-literal: example 1.37 --> <!-- exam-version-literal: historical 1.33 -->
- [Kubernetes v1.37: Debug Services](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/) — Step-by-step Service troubleshooting sequence. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Service API Reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/) and [Pod API Reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/workload-resources/pod-v1/) — Exact field defaults and bounds (`targetPort`, `sessionAffinity`, `timeoutSeconds` 1–86400 default 10800, `publishNotReadyAddresses`, `enableServiceLinks`). <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Using Source IP](https://v1-37.docs.kubernetes.io/docs/tutorials/services/source-ip/) — Source NAT under `Cluster` vs `Local` external traffic policy. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: IPv4/IPv6 Dual-Stack](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dual-stack/) — `ipFamilyPolicy`, `ipFamilies`, and `.spec.clusterIPs` vs `.spec.clusterIP`. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/), [Probes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/), and [Configure Probes](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/) — Pod replacement vs container restarts, readiness vs liveness actions, and container-port name resolution. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/) and [StatefulSets](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/) — Deployment selector immutability, StatefulSet `spec.serviceName`, and `podManagementPolicy`. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Network Policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/) and [Ingress](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/) — Default cross-namespace reachability and Layer 7 HTTP routing above Services. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: kubectl expose](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_expose/), [kubectl create service clusterip](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_service_clusterip/), and [kubectl set selector](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_selector/) — `matchLabels`-only selector conversion, `create service` syntax, and full-selector replacement warning. <!-- exam-version-literal: example 1.37 -->
- Kubernetes v1.37.0 source: [`describe.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/describe/describe.go#L3127-L3207), [`printers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go#L891-L918), [`printers.go` (`getServiceExternalIP`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go#L1412-L1442), [`create_service.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_service.go#L172-L195), [`topology.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/topology.go#L96-L123), and [`iptables/proxier.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go#L1236-L1242) — EndpointSlice `describe`/table formatting, `EXTERNAL-IP` formatting, default `app=<name>` selector, `Local` endpoint fallback, and ClientIP affinity timer refresh. <!-- exam-version-literal: example 1.37 -->
- [CNCF CKAD Curriculum](https://github.com/cncf/curriculum) — Services and Networking domain (20%): "Provide and troubleshoot access to applications via services".

## Next Module

[Module 5.2: Ingress](../module-5.2-ingress/) introduces HTTP routing and TLS termination, building on the Service contracts you practiced here so one external entry point can route to many internal backends.
