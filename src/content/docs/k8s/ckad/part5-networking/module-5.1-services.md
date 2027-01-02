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

Pods are replaceable by design ([Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)). A Deployment creates new Pods during a rollout, replaces Pods after a node drain or eviction, and tracks each Pod's readiness through probes. A failed [readiness probe](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/) marks the Pod unready and removes it from normal Service traffic while its container keeps running, whereas a liveness or startup probe failure triggers a container restart. Because Pod IPs and readiness change over time, clients need a stable network name and address that tracks whichever Pods are currently ready.

A Kubernetes **Service** provides that stable contract. You declare a name, a set of ports, and usually a **label selector** (a key-value filter that matches Pod labels), and Kubernetes continuously updates the list of ready backend addresses behind that name ([Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)).

Services and Networking make up 20% of the CKAD exam, including the objective "Provide and troubleshoot access to applications via services" ([CNCF CKAD Curriculum](https://github.com/cncf/curriculum)). This module targets Kubernetes {{exam-version ckad}}, the current CKAD exam environment. Lesson advice. Speed with `kubectl` helps during the exam, but reliable troubleshooting comes from checking one networking layer at a time: DNS resolution, Service selector, ready EndpointSlices, port mapping, and forwarding rules.

## Service Types and Traffic Paths

A Service separates the identity a client calls from the Pods that answer the request. The **data plane** (the packet-forwarding layer on each node) recognizes the Service's virtual address and forwards traffic to one of the ready backend Pods. On standard Linux clusters, a node agent called **kube-proxy** watches Services and their **EndpointSlices** (objects that store the IP addresses, ports, and readiness conditions of selected Pods) and programs kernel packet-forwarding rules ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/)).

The Service's virtual IP (**VIP**) is not a Pod and not a user-space process listening in your namespace. It is an address translated by kube-proxy (or an equivalent network plugin) directly to a backend Pod IP and port ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/)). Restarting backend Pods changes the EndpointSlice addresses without changing the Service's VIP, while deleting the Service removes the VIP even when every Pod stays healthy.

Readiness controls traffic routing, not Pod existence. A Pod can match a Service selector and show `Running`, yet receive no normal Service traffic while its readiness probe is failing ([Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)). That is why listing Pods and inspecting EndpointSlices answer two different questions.

The `spec.type` field chooses where the Service can be reached ([Publishing Services (ServiceTypes)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#publishing-services-service-types)):

- **`ClusterIP`** (default): allocates a cluster-internal VIP reachable only from inside the cluster.
- **`NodePort`**: builds on `ClusterIP` and opens a static port on every node's IP address.
- **`LoadBalancer`**: asks an external controller (usually a cloud provider) to provision an external load balancer that routes to the Service.
- **`ExternalName`**: maps the Service name to an external DNS name using a `CNAME` record (a DNS alias pointing to another hostname), with no VIP, no selector, and no proxying.

### ClusterIP

`ClusterIP` is the default type because most Kubernetes calls travel from one Pod to another inside the cluster ([ClusterIP](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#type-clusterip)). Internal callers do not need to know which node runs the destination Pod. The manifest below exposes Service port `80` to clients and forwards packets to container port `8080`.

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

On clusters configured for **dual-stack** networking (both IPv4 and IPv6), a Service's `.spec.ipFamilyPolicy` controls whether it receives one IP family (`SingleStack`, the default), prefers two families (`PreferDualStack`), or requires both (`RequireDualStack`), while `.spec.ipFamilies` orders `.spec.clusterIPs` (with the first family assigned to the single-address `.spec.clusterIP` field) ([IPv4/IPv6 dual-stack](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dual-stack/)). Lesson advice. Configure clients with the Service DNS name rather than a literal IP address so your application stays portable across single-stack and dual-stack clusters.

You can preview an imperative Service manifest with `--dry-run=client -o yaml` before creating anything ([kubectl expose](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_expose/)). `kubectl expose deployment` copies the Deployment's selector automatically, but **only when the Deployment selector contains `matchLabels` and no `matchExpressions`** ([kubectl expose Synopsis](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_expose/#synopsis)). If a Deployment uses `matchExpressions`, `kubectl expose` refuses to convert it and you must write the Service selector explicitly.

```bash
# Preview a ClusterIP Service from a Deployment whose selector uses matchLabels only
kubectl expose deployment DEPLOYMENT_NAME \
  --name=SERVICE_NAME \
  --port=80 \
  --target-port=8080 \
  --dry-run=client -o yaml

# Call a ClusterIP Service from inside a Pod (replace placeholders)
curl http://SERVICE_NAME:80
curl http://SERVICE_NAME.NAMESPACE.svc.cluster.local:80
```

### NodePort

`NodePort` allocates a ClusterIP and opens a static port on every node from the cluster's Service node-port range, which defaults to `30000-32767` and is configured on `kube-apiserver` with `--service-node-port-range` ([NodePort](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#type-nodeport)). Kubernetes splits that range into a static band (`30000-30085` by default) reserved for manually chosen ports and a dynamic band (`30086-32767` by default) used first for automatic assignment ([Avoiding NodePort collisions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#avoid-nodeport-collisions)).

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
    nodePort: 30080        # Static port on every node (30000-32767 by default)
```

Every node listens on the assigned `nodePort` even when no matching Pod runs on that node ([NodePort](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#type-nodeport)). With the default `externalTrafficPolicy: Cluster`, a receiving node can forward traffic across the cluster network (the **CNI**, or Container Network Interface plugin) to a ready Pod on another node, applying source **NAT** (Network Address Translation) so the reply returns through the receiving node ([Using Source IP](https://v1-37.docs.kubernetes.io/docs/tutorials/services/source-ip/)).

Setting `externalTrafficPolicy: Local` preserves the client's original source IP by forwarding external traffic only to endpoints on the receiving node: ready endpoints first, or local terminating endpoints (Pods shutting down that are still serving) when all local endpoints are terminating ([Virtual IPs and Service Proxies: external traffic policy](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#external-traffic-policy), [Traffic to terminating endpoints](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#traffic-to-terminating-endpoints)). If the receiving node has no local endpoints, kube-proxy does not forward traffic and packets sent to that node are dropped, so external clients time out ([Using Source IP](https://v1-37.docs.kubernetes.io/docs/tutorials/services/source-ip/)).

```bash
# Preview a NodePort Service with an explicit nodePort via --overrides
kubectl expose deployment DEPLOYMENT_NAME \
  --name=SERVICE_NAME \
  --type=NodePort \
  --port=80 \
  --target-port=8080 \
  --override-type=json \
  --overrides='[{"op":"add","path":"/spec/ports/0/nodePort","value":30080}]' \
  --dry-run=client -o yaml

# Reach a NodePort from a host or Pod that can route to NODE_IP
curl http://NODE_IP:NODE_PORT
```

### LoadBalancer

`LoadBalancer` asks an external load-balancer controller (such as a cloud controller manager, MetalLB, or Cloud Provider KIND) to provision an external IP or hostname and publish it in `.status.loadBalancer.ingress` ([LoadBalancer](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#loadbalancer)). When no controller is installed, the Service object is still valid and receives a ClusterIP, but `EXTERNAL-IP` stays `<pending>`.

By default, Kubernetes allocates a `nodePort` for a `LoadBalancer` Service (`spec.allocateLoadBalancerNodePorts: true`). Cloud or CNI load balancers that route directly to Pod IPs can disable NodePort allocation by setting `spec.allocateLoadBalancerNodePorts: false` ([Disabling load balancer NodePort allocation](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#load-balancer-nodeport-allocation)). Clusters with more than one load-balancer implementation can select a controller with the immutable `spec.loadBalancerClass` field ([LoadBalancer](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#loadbalancer)).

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

A `LoadBalancer` Service operates at **Layer 4** (TCP, UDP, or SCTP transport ports). When you need **Layer 7** HTTP features such as host routing, URL path routing, or shared TLS termination across many Services, use Ingress (Module 5.2) or Gateway API ([Ingress](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/)).

```bash
# Preview a LoadBalancer Service
kubectl expose deployment DEPLOYMENT_NAME \
  --name=SERVICE_NAME \
  --type=LoadBalancer \
  --port=80 \
  --target-port=8080 \
  --dry-run=client -o yaml

# Inspect the provisioned external address in .status.loadBalancer.ingress
kubectl get svc SERVICE_NAME -n NAMESPACE
```

### ExternalName

`ExternalName` maps a Kubernetes Service name to an external DNS name via `.spec.externalName` ([ExternalName](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#externalname)). Cluster DNS returns a **`CNAME` record** (a DNS alias pointing to another hostname). There is no selector, no ClusterIP, no EndpointSlices, and no kube-proxy forwarding.

Because `ExternalName` works only in DNS, Kubernetes does not health-check the external target, rewrite TLS hostnames, or enforce Service port mapping on it. Kubernetes also accepts IPv4-looking strings in `externalName`, which are treated as literal DNS names rather than IP addresses; if you need to route to a fixed IP address outside the cluster, use a selectorless Service with a manually managed EndpointSlice instead ([Services without selectors](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#services-without-selectors)).

```yaml
apiVersion: v1
kind: Service
metadata:
  name: external-db
spec:
  type: ExternalName
  externalName: database.example.com
```

```bash
# Preview an ExternalName Service
kubectl create service externalname SERVICE_NAME \
  --external-name=EXTERNAL_HOST \
  --dry-run=client -o yaml
```

### Accurate Traffic Path Model

Notice in the diagram below that kube-proxy translates `NodePort` packets directly to a ready Pod IP and `targetPort`; there is no extra hop through the ClusterIP and Service `port` ([iptables proxy mode](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-mode-iptables)). Similarly, a `LoadBalancer` routes either through a NodePort or directly to Pods when `allocateLoadBalancerNodePorts: false` ([Disabling load balancer NodePort allocation](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#load-balancer-nodeport-allocation)).

```text
+-------------------------------------------------------------------+
|               Kubernetes Service Packet Paths                     |
+-------------------------------------------------------------------+
|                                                                   |
|  ClusterIP (in-cluster callers)                                   |
|    Client Pod --> <ClusterIP>:80 (port)                           |
|                     | kube-proxy translates directly              |
|                     +--> <PodIP-1>:8080 (targetPort)              |
|                     +--> <PodIP-2>:8080 (targetPort)              |
|                                                                   |
|  NodePort (in-cluster ClusterIP + node-level port)                |
|    Caller --> <NodeIP>:30080 (nodePort)                           |
|                 | kube-proxy translates directly (no VIP hop)     |
|                 +--> <PodIP-1>:8080 (targetPort)                  |
|                                                                   |
|  LoadBalancer (external LB + optional NodePort)                   |
|    Standard: Caller --> <ExternalIP>:80 --> <NodeIP>:30080        |
|                           --> <PodIP>:8080 (targetPort)           |
|    Direct-to-Pod (allocateLoadBalancerNodePorts: false):          |
|              Caller --> <ExternalIP>:80 --> <PodIP>:8080          |
|                                                                   |
|  ExternalName (DNS CNAME alias only; no kube-proxy forwarding)    |
|    Client Pod --DNS--> CNAME database.example.com --> direct call |
+-------------------------------------------------------------------+
```

> **Pause and predict**: A Deployment runs three Ready Pods labeled `app: web`. You create a ClusterIP Service with selector `app: webapp`. How many ready endpoints will the Service's EndpointSlice have, and what single field on the Service proves why?

<details>
<summary>Check your prediction</summary>

The Service will have **0** ready endpoints. The Service object still receives a valid ClusterIP and DNS name, so `kubectl get svc` looks normal. Inspect `.spec.selector` (`kubectl describe svc SERVICE_NAME`) and compare it with the Pod labels (`kubectl get pods --show-labels`): `app: webapp` does not match `app: web`.

</details>

## Service Discovery, Selectors, and EndpointSlices

Service discovery has two separate parts: **name resolution** (turning a hostname into an IP or alias via DNS) and **backend selection** (matching labels to ready Pods via EndpointSlices). Lesson advice. Separating those two layers prevents you from debugging DNS when the selector is wrong, or editing selectors when DNS cannot resolve the namespace.

### Cluster DNS Names

Cluster DNS (typically **CoreDNS**) creates DNS records for every Service using a fixed hierarchy ([DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/)). The default cluster domain is `cluster.local`, though an administrator can configure another domain.

```text
<service-name>.<namespace>.svc.<cluster-domain>
```

| DNS Name | Scope |
|----------|-------|
| `SERVICE_NAME` | Same namespace as the calling Pod |
| `SERVICE_NAME.NAMESPACE` | Service in `NAMESPACE` (uses the Pod's search path) |
| `SERVICE_NAME.NAMESPACE.svc` | Explicit `svc` subdomain in `NAMESPACE` |
| `SERVICE_NAME.NAMESPACE.svc.cluster.local` | **FQDN** (Fully Qualified Domain Name) on default `cluster.local` clusters |

A Pod's `/etc/resolv.conf` search list puts the Pod's own namespace first ([DNS for Services and Pods: Namespaces of Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#namespaces-of-services)). A Pod in `orders` asking for `payments` searches `orders.svc.cluster.local` first and fails with `NXDOMAIN` (name not found) if `payments` lives in `billing`. Use `payments.billing` or `payments.billing.svc.cluster.local` for cross-namespace calls.

### Environment Variables vs DNS

When a Pod starts with `spec.enableServiceLinks` enabled (the default; [Pod API reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/workload-resources/pod-v1/#PodSpec)), the kubelet injects environment variables such as `MY_SERVICE_SERVICE_HOST` and `MY_SERVICE_SERVICE_PORT` for active same-namespace Services that **already existed** before the Pod was created ([Environment variables](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#environment-variables)). Kubelet skips Services without a ClusterIP (such as headless `clusterIP: None` and `ExternalName` Services), while injecting the `default/kubernetes` Service across namespaces even when `enableServiceLinks` is `false` ([kubelet `getServiceEnvVarMap`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L725-L741), [`envvars.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/envvars/envvars.go#L37-L40)). Services created later do not appear in a running Pod's environment. Lesson advice. Prefer DNS over Service environment variables so you avoid startup ordering bugs.

```bash
# Inspect injected Service variables inside an existing Pod
kubectl exec POD_NAME -n NAMESPACE -- env | grep _SERVICE_HOST
```

### Label Selectors

A Service selector matches Pods whose labels contain **every** key-value pair in `.spec.selector` ([Defining a Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#defining-a-service)). The Service does not store a reference to a Deployment name; it matches Pods solely by labels.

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
- `kubectl create service clusterip SERVICE_NAME --tcp=80:8080` ([kubectl create service clusterip](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_service_clusterip/)) does **not** read any Deployment; it always sets `selector: {app: SERVICE_NAME}` ([kubectl `create_service.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_service.go#L174-L176)). If your Pods carry `app: web` and you create `web-svc` with `kubectl create service`, the selector will not match until you update it.

### EndpointSlices and Deprecated Endpoints

**EndpointSlices** (`discovery.k8s.io/v1`, stable since Kubernetes v1.21) are the current API for tracking Service backends ([EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/)). Each slice groups up to 100 endpoints by default, supports dual-stack address types and traffic distribution hints, and records three per-endpoint conditions ([EndpointSlice Conditions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions)): <!-- exam-version-literal: historical 1.21 -->

- **`ready`**: `true` when the endpoint is serving and not terminating (also `true` when the Service sets `publishNotReadyAddresses: true`).
- **`serving`**: tracks the Pod's `Ready` condition even while the Pod is terminating.
- **`terminating`**: `true` once the Pod has a deletion timestamp and is shutting down gracefully.

The older `core/v1` **Endpoints** API was **deprecated in Kubernetes 1.33** ([Endpoints (deprecated)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#endpoints)). Querying `kubectl get endpoints` in Kubernetes {{exam-version ckad}} still returns data for selector-based Services, but above 1,000 endpoints Kubernetes silently truncates the `Endpoints` object to at most 1,000 endpoints and sets `endpoints.kubernetes.io/over-capacity: truncated` ([Over-capacity endpoints](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#over-capacity-endpoints)), and the API server returns the warning `v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice`. In addition, the control plane's legacy mirroring runs only one way (from user-created `Endpoints` to `EndpointSlices`, itself deprecated since v1.33; [EndpointSlice mirroring](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#endpointslice-mirroring)): manually created `EndpointSlice` objects for a selectorless Service are not mirrored back into `v1 Endpoints`, so `kubectl get endpoints` shows nothing even while traffic flows. <!-- exam-version-literal: historical 1.33 -->

Presence in an EndpointSlice is not the same as readiness: an unready Pod can still appear in a slice with `conditions.ready: false` ([EndpointSlice Conditions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions)). Always check both the addresses and their `ready` condition.

```bash
# Preferred inspection in Kubernetes 1.37: list EndpointSlices for a Service
kubectl get endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME

# Inspect addresses, ports, and ready/serving/terminating conditions
kubectl describe endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME
```

> **Pause and predict**: A Service's selector matches all three Pods of a Deployment, and all three Pods show status `Running`, but every Pod is failing its readiness probe. What will `kubectl get pods` show, and what will the Service's EndpointSlice show for those Pods?

<details>
<summary>Check your prediction</summary>

`kubectl get pods` shows `0/1` in the `READY` column while `STATUS` stays `Running`, because a failed readiness probe does not restart the container. In the EndpointSlice, the Pods have `ready: false` (and `serving: false`), so kube-proxy excludes them from normal Service traffic until their readiness probes succeed.

</details>

## Port Mapping, Multi-Port Services, and Session Affinity

### Port Fields and Named Ports

Three port fields appear in Service specs, and each refers to a different boundary ([Service API reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/)):

- **`port`** (required): the port clients call on the Service VIP (or external LoadBalancer).
- **`targetPort`** (optional): the port number or **container port name** on the backend Pod that receives forwarded traffic; if omitted, it defaults to `port`.
- **`nodePort`** (optional, `NodePort`/`LoadBalancer` only): the port opened on each node (`30000-32767` by default).

Keep **container port names** and **Service port names** distinct:

- A **container port name** lives in a Pod's `spec.containers[].ports[].name`. Both Service `targetPort` and HTTP/TCP container probes (`readinessProbe`, `livenessProbe`, `startupProbe`) resolve named ports against the container's `ports[].name` ([Configure Liveness, Readiness and Startup Probes](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/)). A probe **cannot** resolve a name defined only on a Service.
- A **Service port name** lives in `spec.ports[].name`. When a Service defines **more than one port**, every port entry must have a unique DNS-label name (lowercase letters, digits, and hyphens) ([Multi-port Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#multi-port-services)). Service port names are used by Ingress backends (`backend.service.port.name`) and by DNS **SRV records** (`_<port-name>._<protocol>.<service>.<namespace>.svc.<cluster-domain>`) ([DNS SRV records](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#srv-records)).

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

Lesson advice. Name ports after their protocol or purpose (`http`, `metrics`) rather than their number (`port-8080`) so the name stays accurate if the container port changes later.

### Session Affinity

By default, `spec.sessionAffinity` is `None`, meaning kube-proxy distributes new connections across ready endpoints without stickiness ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/)). Setting `sessionAffinity: ClientIP` routes connections from the same client IP to the same backend Pod for `timeoutSeconds` (default `10800`, or 3 hours; valid range `1` to `86400`, or 1 day) ([Service API reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/)).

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

Session affinity is only a routing preference while the chosen Pod remains ready. If that Pod terminates, fails readiness, or moves during a rollout, traffic moves to another ready backend. Lesson advice. Treat `ClientIP` affinity as a compatibility tool rather than a replacement for external session storage, because many users behind one NAT gateway share one client IP and can overload a single Pod.

### Quick Reference (Previews and Read Commands)

All creation commands below use `--dry-run=client -o yaml` so you can inspect the manifest safely before applying it in a lab cluster.

```bash
# Preview Service manifests from a matchLabels-only Deployment
kubectl expose deployment DEPLOYMENT_NAME --port=80 --target-port=8080 --dry-run=client -o yaml
kubectl expose deployment DEPLOYMENT_NAME --type=NodePort --port=80 --dry-run=client -o yaml
kubectl expose deployment DEPLOYMENT_NAME --type=LoadBalancer --port=80 --dry-run=client -o yaml
kubectl expose deployment DEPLOYMENT_NAME --cluster-ip=None --port=80 --dry-run=client -o yaml

# Inspect Services and EndpointSlices
kubectl get svc -n NAMESPACE
kubectl describe svc SERVICE_NAME -n NAMESPACE
kubectl get endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME

# Test DNS and HTTP from an existing client Pod in the same namespace
kubectl exec CLIENT_POD -n NAMESPACE -- nslookup SERVICE_NAME.NAMESPACE.svc.cluster.local
kubectl exec CLIENT_POD -n NAMESPACE -- wget -qO- --timeout=3 http://SERVICE_NAME:80

# Or run a one-off debug Pod when no client Pod exists (replace placeholders)
kubectl run DEBUG_POD -n NAMESPACE --image=busybox:1.36 --rm -i --restart=Never -- \
  nslookup SERVICE_NAME.NAMESPACE.svc.cluster.local
kubectl run DEBUG_POD -n NAMESPACE --image=busybox:1.36 --rm -i --restart=Never -- \
  wget -qO- --timeout=3 http://SERVICE_NAME:80
```

## Headless Services and StatefulSet Discovery

A **headless Service** sets `spec.clusterIP: None` ([Headless Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#headless-services)). Kubernetes allocates no virtual IP, and kube-proxy performs no load balancing or proxying for it.

When a headless Service has a selector, Kubernetes still creates EndpointSlices for matching Pods, and cluster DNS returns `A`/`AAAA` records directly for the ready Pod IPs instead of a single VIP ([DNS for Headless Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#a-aaaa-records)). Clients receive the list of peer IPs and choose how to connect.

Headless Services are commonly paired with **StatefulSets** (controllers for stateful workloads such as databases that need stable pod names like `db-0`, `db-1`). Two additional settings are required for complete StatefulSet peer discovery:

1. The StatefulSet must set `spec.serviceName` to the name of its governing headless Service so each Pod receives a stable per-Pod DNS record `<pod-name>.<service-name>.<namespace>.svc.<cluster-domain>` ([StatefulSets: Stable Network ID](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/#stable-network-id)).
2. If cluster members must discover peers **before** those peers pass their readiness probes (for example during initial replication or quorum bootstrap), set `publishNotReadyAddresses: true` on the headless Service ([Service API reference: `publishNotReadyAddresses`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/#ServiceSpec)). Without `publishNotReadyAddresses: true`, unready Pods are omitted from DNS and bootstrapping can stall.

```yaml
apiVersion: v1
kind: Service
metadata:
  name: headless-db
spec:
  clusterIP: None               # Headless: no VIP, DNS returns Pod IPs
  publishNotReadyAddresses: true # Publish DNS records even before Pods are Ready
  selector:
    app: db
  ports:
  - name: db
    port: 5432
    targetPort: 5432
```

```bash
# Query a headless Service from an existing client Pod (returns one A record per eligible Pod)
kubectl exec CLIENT_POD -n NAMESPACE -- nslookup SERVICE_NAME.NAMESPACE.svc.cluster.local
```

> **Pause and predict**: Choose the Service configuration for three workloads: (1) a stateless frontend calling a three-replica API, (2) a StatefulSet database whose members must discover each other while bootstrapping, and (3) Pods that need a stable internal DNS name pointing to an external managed database hostname.

<details>
<summary>Check your prediction</summary>

1. **ClusterIP** for the frontend-to-API call: one stable internal VIP with automatic load balancing across ready Pods.
2. **Headless Service (`clusterIP: None`)** with `publishNotReadyAddresses: true`, referenced by the StatefulSet's `spec.serviceName`: gives each member a stable per-Pod DNS name even while starting up.
3. **ExternalName** for the managed database hostname: returns a DNS `CNAME` alias without creating Kubernetes endpoints.

</details>

## Patterns & Anti-Patterns

Lesson advice. Start every Service design by asking who the caller is and choose the narrowest exposure that serves that caller.

| Pattern | When to Use It | Why It Works | Scaling Consideration |
|---------|----------------|--------------|-----------------------|
| ClusterIP for service-to-service traffic | Backends called only by Pods inside the cluster | Keeps exposure internal while DNS and EndpointSlices follow Pods | Add NetworkPolicies to restrict cross-namespace callers |
| NodePort for lab or controlled node-level L4 access | You need a quick node port and control host firewalls | Works without a cloud load-balancer controller | Check firewall rules on every node unless using `externalTrafficPolicy: Local` |
| LoadBalancer for external L4 TCP/UDP access | The platform has a load-balancer controller | Delegates external IP lifecycle to the environment | Use Ingress or Gateway API when many HTTP routes share one edge IP |
| Headless Service for direct peer discovery | StatefulSets or clients that manage per-Pod connections | DNS returns backing Pod IPs directly | Set `spec.serviceName` on StatefulSets and `publishNotReadyAddresses: true` when unready peers must bootstrap |

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Hard-coding Pod IPs in app configuration | Rollouts and restarts replace Pod IPs | Call the Service DNS name |
| Exposing every Service as NodePort | Opens a port on every node and expands firewall surface | Default to ClusterIP; expose only entry-point workloads |
| Assuming `kubectl create service` copies Deployment labels | It always sets `app=<service-name>`, causing empty EndpointSlices when labels differ | Use `kubectl expose deployment` (for `matchLabels`-only selectors) or write YAML and verify EndpointSlices |
| Relying only on `kubectl get endpoints` | Deprecated since 1.33, emits a warning, and misses manual EndpointSlices on selectorless Services <!-- exam-version-literal: historical 1.33 --> | Inspect `kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME` |
| Treating ExternalName as a health-checking proxy | ExternalName returns a DNS `CNAME` only | Use an ingress/egress proxy or gateway when health checks or policy are required |

## Decision Framework

Lesson advice. Choose a Service type from the caller inward, and debug a broken Service in the reverse order: object -> DNS -> selector -> EndpointSlices -> port mapping -> network policy and data plane ([Debug Services](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/)).

| Requirement | Prefer | Avoid | Reason |
|-------------|--------|-------|--------|
| Pods call a replicated backend inside the cluster | `ClusterIP` | `NodePort` by default | Internal VIP and DNS are sufficient |
| Quick lab needs direct node access with no cloud LB | `NodePort` | `LoadBalancer` without a controller | NodePort allocates immediately without waiting on `<pending>` |
| Production TCP/UDP service needs a public IP | `LoadBalancer` | Giving clients raw node IPs | The platform manages the external address lifecycle |
| StatefulSet members must discover every peer | Headless Service + `serviceName` (+ `publishNotReadyAddresses: true` if needed at startup) | Normal `ClusterIP` | Clients need per-Pod DNS records, not one VIP |
| In-cluster Pods need an alias for an external DNS name | `ExternalName` | Fake selector labels | DNS `CNAME` matches the actual requirement |

Lesson advice. When debugging on the CKAD exam, follow one fixed sequence so every command rules out one layer:

1. `kubectl get svc SERVICE_NAME -n NAMESPACE` — confirm the Service exists, its type, VIP, ports, and `EXTERNAL-IP`.
2. `kubectl describe svc SERVICE_NAME -n NAMESPACE` — read `.spec.selector`, `Port`, `TargetPort`, and `NodePort`.
3. `kubectl get endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME` — confirm ready backend addresses exist.
4. `kubectl get pods -n NAMESPACE --show-labels` — compare Pod labels and `READY` counts against the selector.
5. Run DNS (`nslookup`) and HTTP (`wget`/`curl`) checks from an in-cluster Pod before blaming firewalls or load balancers.

## Did You Know?

- **kube-proxy programs kernel packet rules instead of proxying traffic in user space.** In Kubernetes {{exam-version ckad}}, Linux clusters default to `iptables` mode and a future version will change the default to `nftables` ([Proxy modes](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-modes)); `nftables` mode reached stable (GA) in v1.33 ([Feature Gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/)), and `ipvs` mode is deprecated since v1.35 ([IPVS proxy mode](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-mode-ipvs)). <!-- exam-version-literal: historical 1.33 1.35 -->
- **Services are namespaced objects, yet their ClusterIP is reachable across namespaces unless blocked by NetworkPolicy.** Namespaces scope object names and DNS paths (`payments.billing` vs `payments.default`), not raw Pod-to-Service routing ([Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)).
- **The default NodePort range `30000-32767` splits into static (`30000-30085`) and dynamic (`30086-32767`) bands.** Automatic assignment allocates from the dynamic band first so manually picked static ports are less likely to collide ([Avoiding NodePort collisions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#avoid-nodeport-collisions)).
- **`core/v1` Endpoints was deprecated in Kubernetes 1.33.** `discovery.k8s.io/v1` EndpointSlice is the active API and removes the legacy 1,000-endpoint truncation limit ([Endpoints (deprecated)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#endpoints)). <!-- exam-version-literal: historical 1.33 -->

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Selector does not match Pod labels | The Service object is valid, so it gets a VIP, but EndpointSlices have `<unset>` endpoints | Run `kubectl describe svc SERVICE_NAME -n NAMESPACE` and compare with `kubectl get pods -n NAMESPACE --show-labels`, then fix the selector or labels |
| Wrong `targetPort` | Traffic arrives at the Service `port` and is forwarded to a port where the container is not listening | Compare `TargetPort` on the Service with the container's listening port, then update `targetPort` |
| Defining a port name only on the Service and referencing it in a probe | HTTP and TCP probes resolve named ports from `spec.containers[].ports[].name`, never from the Service | Add the matching `name` to the container's `ports` entry in the Pod template |
| Using a Pod IP instead of Service DNS | Works until the next rollout or restart replaces the Pod IP | Configure clients with `SERVICE_NAME` or `SERVICE_NAME.NAMESPACE.svc.cluster.local` |
| Forgetting the namespace in cross-namespace DNS | Short names search only the calling Pod's own namespace first | Use `SERVICE_NAME.NAMESPACE` or `SERVICE_NAME.NAMESPACE.svc.cluster.local` |
| Assuming `NodePort` fails on one node because the Deployment is broken | External firewall rules or `externalTrafficPolicy: Local` on a node with no local endpoint can drop traffic | Check `externalTrafficPolicy`, EndpointSlice node placement, and node firewall rules |
| Leaving ports unnamed on a multi-port Service | The API server rejects multi-port Services without unique DNS-label port names | Add a unique `name` such as `http` or `metrics` to each entry in `spec.ports` |

## Quiz

<details>
<summary>Question 1: A developer creates a Service with <code>port: 80</code> and <code>targetPort: 8080</code>. Clients call port <code>80</code> and get connection refused, while the Ready Pods listen on port <code>80</code>. What is wrong and how do you fix it?</summary>

The Service is forwarding packets to the wrong container port. `port` is the client-facing Service port, whereas `targetPort` is the port on the backend Pod ([Service API reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/)). Update the Service to `targetPort: 80` (or omit `targetPort` so it defaults to `port`), verify the EndpointSlice port, and test from an in-cluster Pod.

</details>

<details>
<summary>Question 2: A Deployment named <code>myapp</code> runs three Ready Pods labeled <code>app: myapp</code>. A developer creates a Service with <code>kubectl create service clusterip myservice --tcp=80:80 --dry-run=client -o yaml</code>, applies it, and sees <code>ENDPOINTS &lt;unset&gt;</code> in <code>kubectl get endpointslices -l kubernetes.io/service-name=myservice</code>. What caused the empty endpoints, and what two commands prove and fix it?</summary>

`kubectl create service clusterip myservice` ([kubectl create service clusterip](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_service_clusterip/)) writes `selector: {app: myservice}`, which does not match the Pods labeled `app: myapp` ([kubectl `create_service.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_service.go#L174-L176)). Compare `kubectl describe svc myservice` with `kubectl get pods --show-labels` to prove the mismatch, then update the Service selector (for example `kubectl set selector service SERVICE_NAME app=APP_LABEL -n NAMESPACE` or patching `.spec.selector`) — or preview recreating the Service from the Deployment with `kubectl expose deployment DEPLOYMENT_NAME --name=SERVICE_NAME --port=80 --dry-run=client -o yaml` if the Deployment selector uses `matchLabels` only. Note that you cannot simply edit a running `apps/v1` Deployment's `.spec.selector` to match the Service because a Deployment's selector is immutable after creation ([Deployments: Selector](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#selector)).

</details>

<details>
<summary>Question 3: A Pod in the <code>orders</code> namespace needs to call a Service named <code>payments</code> in the <code>billing</code> namespace. The client calls <code>http://payments:80</code> and gets a DNS lookup failure. What URL should it use and why?</summary>

Use `http://payments.billing:80` or the full name `http://payments.billing.svc.cluster.local:80` (on a standard `cluster.local` cluster). A short name resolves against the calling Pod's own namespace search path first (`orders.svc.cluster.local`), so it looks for `payments` in `orders` instead of `billing` ([DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#namespaces-of-services)).

</details>

<details>
<summary>Question 4: External users reach a NodePort Service at <code>NODE_1:30080</code> but time out at <code>NODE_2:30080</code>, while both nodes are Ready and the Service has ready endpoints. What should you check before editing the Deployment?</summary>

First inspect `.spec.externalTrafficPolicy` on the Service: with `Local`, `NODE_2` drops packets (causing a client timeout) when `NODE_2` has no local ready or local terminating endpoints ([Using Source IP](https://v1-37.docs.kubernetes.io/docs/tutorials/services/source-ip/), [Traffic to terminating endpoints](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#traffic-to-terminating-endpoints)). If `externalTrafficPolicy` is `Cluster`, inspect firewalls, security groups, and kube-proxy health on `NODE_2`.

</details>

<details>
<summary>Question 5: A StatefulSet database needs every member to discover its peers by stable Pod DNS name, including while new replicas are still starting up. A teammate proposes a normal ClusterIP Service. Why is that insufficient, and what three settings are needed instead?</summary>

A normal ClusterIP Service hides individual Pods behind one virtual IP, which does not give members per-Pod identities. Instead: (1) create a headless Service with `clusterIP: None`, (2) set `spec.serviceName` on the StatefulSet to that headless Service's name so each Pod gets `<pod-name>.<service-name>.<namespace>.svc.cluster.local`, and (3) set `publishNotReadyAddresses: true` on the headless Service so unready Pods still appear in DNS while bootstrapping ([StatefulSets: Stable Network ID](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/#stable-network-id), [Service API reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/#ServiceSpec)).

</details>

<details>
<summary>Question 6: A developer creates a Service with two ports (80 and 9090) and no port names, and the API server rejects it. After adding <code>name: http</code> and <code>name: metrics</code> to the Service, they also set <code>httpGet.port: http</code> on the Pod's readiness probe without naming any container port. What happens?</summary>

Adding unique DNS-label names (`http` and `metrics`) fixes the multi-port Service validation error ([Multi-port Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#multi-port-services)). However, the Pod's readiness probe fails because kubelet resolves named probe ports only against `spec.containers[].ports[].name` on the container, not against Service port names ([Probes](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/)). Add `name: http` on the container port as well.

</details>

<details>
<summary>Question 7: A team enables <code>sessionAffinity: ClientIP</code> because users lose in-memory login state across Pods. What risks should you raise in review, and what stronger design fits Kubernetes?</summary>

`ClientIP` affinity sticks traffic from the same client IP to one Pod for up to `timeoutSeconds` (default `10800`, max `86400`), so many users behind one corporate or carrier NAT address can overload a single Pod, and affinity still breaks whenever that Pod is replaced or fails readiness ([Service API reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/)). Lesson advice. Store session state outside the Pod (for example in a shared cache or database) so any healthy Pod can answer any request.

</details>

## Hands-On Exercise

In this exercise, you create an isolated local **kind** (Kubernetes in Docker) cluster, build and test ClusterIP, NodePort, multi-port, session affinity, headless, ExternalName, and LoadBalancer Services, deliberately break and repair a selector, and finish six timed CKAD drills. Every command runs inside the private cluster and namespace created by Setup, so your existing clusters and kubeconfig are never touched.

This lab uses two pinned container images: `nginx:1.30` (listens on port 80 and serves `<title>Welcome to nginx!</title>`) and `busybox:1.36` (provides `nslookup` and `wget` for DNS and HTTP checks). Expected results match Kubernetes 1.37 (`kindest/node:v1.37.0`) and kind v0.33.0. <!-- exam-version-literal: example 1.37 -->

### Success Criteria

- [ ] Start an isolated kind cluster and verify a 3-replica `web` Deployment and `client` Pod are Ready
- [ ] Expose `web` with a ClusterIP Service using a named `targetPort`, verify 3 ready EndpointSlice endpoints, DNS, and HTTP
- [ ] Create a NodePort Service, verify its port in `30000-32767`, and reach it through the node IP
- [ ] Create a broken Service, prove it has 0 ready endpoints and is refused, then patch the selector and prove recovery
- [ ] Create and verify a multi-port Service with `ClientIP` affinity, a headless Service, an ExternalName alias, and observe a pending LoadBalancer
- [ ] Complete all six practice drills and clean up the lab cluster cleanly

### Setup

You need Docker with a running daemon, kind v0.33.0, and a `kubectl` client from 1.36 to 1.38 (within the one-minor skew of Kubernetes 1.37). Run all blocks in **one** Bash session. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

Setup refuses to run if this shell already records a lab cluster, checks the `kubectl` client minor, `kind`, and the Docker daemon, writes the Docker daemon ID to `$SVCLAB_DIR/docker-id` before creating the cluster so Cleanup can refuse to run against a different daemon, creates a private directory under `/tmp` with `mktemp -d`, derives a unique cluster name from that directory, writes the kubeconfig only inside `$SVCLAB_DIR/kubeconfig`, waits until the node, CoreDNS, and the `ckad-svc-lab` namespace's `default` ServiceAccount are ready, and deploys the `web` backend (3 replicas with container port named `http`) and `client` Pod.

The `svclab` helper always targets this run's kubeconfig, context, cache, and `ckad-svc-lab` namespace, and stops immediately if copied into another terminal where Setup did not run. `svclab_wait_ready` polls EndpointSlices until the expected ready count appears, `svclab_wait_http` retries `wget` until nginx responds, `svclab_must_fail` checks that a command fails with the expected error text, and `svclab_reset_setup` clears a failed Setup directory safely before you retry.

```bash
svclab() {
  command kubectl --kubeconfig "${SVCLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$SVCLAB_DIR/cache" \
    --context "kind-${SVCLAB_CLUSTER:?run the Setup block first}" --namespace ckad-svc-lab "$@"
}
svclab_cluster() {
  command kubectl --kubeconfig "${SVCLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$SVCLAB_DIR/cache" \
    --context "kind-${SVCLAB_CLUSTER:?run the Setup block first}" "$@"
}
svclab_wait_ready() {  # usage: svclab_wait_ready <service> <ready count> [max attempts]
  local out rc=none count=none attempt max=${3:-30}
  svclab get service "$1" -o name >/dev/null || return 1
  for ((attempt = 1; attempt <= max; attempt++)); do
    rc=0
    out=$(svclab get endpointslices -l "kubernetes.io/service-name=$1" \
      -o jsonpath='{range .items[*]}{"slice="}{.metadata.name}{"\n"}{range .endpoints[*]}{.conditions.ready}{"\n"}{end}{end}') || rc=$?
    if [[ $rc -eq 0 && -n $out ]]; then
      count=$(grep -cx true <<<"$out") || true
      if [[ $count -eq $2 ]]; then
        echo "PASS: $1 has $2 ready endpoints"
        return 0
      fi
    fi
    sleep 2
  done
  echo "FAIL: $1 did not reach $2 ready endpoints (last kubectl exit $rc, last ready count $count)" >&2
  return 1
}
svclab_wait_http() {  # usage: svclab_wait_http <url> [max attempts]
  local attempt out max=${2:-10}
  for ((attempt = 1; attempt <= max; attempt++)); do
    if out=$(svclab exec client -- wget -qO- --timeout=3 "$1" 2>&1) &&
      [[ $out == *'<title>Welcome to nginx!</title>'* ]]; then
      grep -o '<title>Welcome to nginx!</title>' <<<"$out"
      return 0
    fi
    sleep 1
  done
  printf 'FAIL: %s did not return nginx page; last output:\n%s\n' "$1" "$out" >&2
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
svclab_reset_setup() {  # usage: svclab_reset_setup [--keep-cluster]
  local clusters daemon recorded extra keep=false
  if [[ ${1:-} == --keep-cluster && $# -eq 1 ]]; then
    keep=true
  elif [[ $# -ne 0 ]]; then
    echo 'Usage: svclab_reset_setup [--keep-cluster]' >&2; return 1
  fi
  if [[ ${SVCLAB_CREATED:-} == true ]]; then
    echo "Cluster '${SVCLAB_CLUSTER:-unknown}' was already created; run the Cleanup block below before retrying Setup." >&2; return 1
  fi
  if [[ ! ${SVCLAB_DIR:-} =~ ^/tmp/ckad-svc\.[[:alnum:]]{8}$ || ! -d $SVCLAB_DIR ||
    ${SVCLAB_CLUSTER:-} != "ckad-svc-$(printf %s "${SVCLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo 'No failed Setup directory recorded in this shell; nothing removed.' >&2; return 1
  fi
  if ! recorded=$(<"$SVCLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "${SVCLAB_DOCKER_ID:-}" ]]; then
    echo "The daemon record $SVCLAB_DIR/docker-id is missing or differs from SVCLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if [[ $keep == false ]]; then
    if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
      echo "Docker is not answering from the daemon Setup used ($recorded); nothing removed." >&2; return 1
    fi
    if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
      echo "Cannot list kind clusters; kept $SVCLAB_DIR." >&2; return 1
    fi
    if grep -qx -- "$SVCLAB_CLUSTER" <<<"$clusters"; then
      echo "Cluster $SVCLAB_CLUSTER exists. If it already existed before Setup, run: svclab_reset_setup --keep-cluster; if Setup created it, set SVCLAB_CREATED=true and run the Cleanup block." >&2; return 1
    fi
  fi
  if ! extra=$(find "$SVCLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id ! -name kubeconfig ! -name cache -print -quit) || [[ -n $extra ]]; then
    echo "$SVCLAB_DIR holds unexpected files (${extra:-unreadable}); move them out and retry." >&2; return 1
  fi
  rm -rf -- "$SVCLAB_DIR/cache" &&
    rm -f -- "$SVCLAB_DIR/kubeconfig" &&
    rm -f -- "$SVCLAB_DIR/docker-id" &&
    rmdir -- "$SVCLAB_DIR" || { printf '%s\n' "$recorded" > "$SVCLAB_DIR/docker-id"; return 1; }
  echo "Cleared failed Setup state ($SVCLAB_DIR); you can re-run Setup."
  unset SVCLAB_DIR SVCLAB_CLUSTER SVCLAB_DOCKER_ID
}
svclab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${SVCLAB_CREATED:-} || -n ${SVCLAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${SVCLAB_CLUSTER:-unknown}'; run the entire Cleanup block below in this shell before retrying Setup. If cluster creation failed, run svclab_reset_setup first." >&2; false
elif [[ -z $svclab_minor || $svclab_minor -lt 36 || $svclab_minor -gt 38 ]]; then
  echo "kubectl client minor '${svclab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! command -v kind >/dev/null 2>&1; then
  echo 'This lab needs kind v0.33.0; install it first.' >&2; false
elif ! docker info >/dev/null 2>&1; then
  echo 'This lab needs a running Docker daemon; start it first.' >&2; false
elif ! SVCLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $SVCLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset SVCLAB_DOCKER_ID; false
else
  SVCLAB_DIR=$(mktemp -d /tmp/ckad-svc.XXXXXXXX) &&
    SVCLAB_CLUSTER=ckad-svc-$(printf %s "${SVCLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$SVCLAB_DOCKER_ID" > "$SVCLAB_DIR/docker-id" &&
    printf 'SVCLAB_DIR=%s\nSVCLAB_CLUSTER=%s\nSVCLAB_DOCKER_ID=%s\n' "$SVCLAB_DIR" "$SVCLAB_CLUSTER" "$SVCLAB_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$SVCLAB_CLUSTER" \
      --kubeconfig "$SVCLAB_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    SVCLAB_CREATED=true &&
    SVCLAB_NODE=$SVCLAB_CLUSTER-control-plane &&
    svclab_cluster wait --for=condition=Ready "node/$SVCLAB_NODE" --timeout=180s &&
    svclab_cluster -n kube-system rollout status deployment/coredns --timeout=120s &&
    svclab_cluster create namespace ckad-svc-lab &&
    svclab wait --for=create serviceaccount/default --timeout=30s &&
    svclab version
fi
```

Continue only when Setup printed `SVCLAB_DIR=...`, `SVCLAB_CLUSTER=...`, `SVCLAB_DOCKER_ID=...`, `node/... condition met`, `deployment "coredns" successfully rolled out`, `namespace/ckad-svc-lab created`, and `Server Version: v1.37.0`.

If Setup fails, recover before trying again:

- **Pre-check failed** (`kubectl` version, missing `kind`, or stopped Docker): nothing was created; fix the tool or daemon and re-run Setup.
- **`kind create cluster` failed and left no cluster**: run `svclab_reset_setup`, then re-run Setup.
- **`kind create cluster` failed because a cluster with that name already exists**: do not delete it; run `svclab_reset_setup --keep-cluster`, then re-run Setup.
- **Setup created `$SVCLAB_CLUSTER` and failed on a later step (or left a partial cluster)**: if `SVCLAB_CREATED` is not yet `true`, confirm `docker info --format '{{.ID}}'` still matches `$SVCLAB_DOCKER_ID` and set `SVCLAB_CREATED=true`; then run the Cleanup block below and re-run Setup.

Now create the three-replica `web` Deployment (with a container port named `http` on port `80`) and the long-lived `client` Pod, and wait until all three replicas and the client are ready:

```bash
svclab apply -f - <<'EOF'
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
svclab rollout status deployment/web --timeout=180s
svclab wait --for=condition=Ready pod/client --timeout=180s
svclab get pods -o wide
```

Expected: `deployment.apps/web created`, `pod/client created`, `deployment "web" successfully rolled out`, `pod/client condition met`, and four `1/1 Running` Pods (three `web-*` Pods and `client`).

### Part 1: ClusterIP Service and DNS

**Goal**: Expose `deployment/web` as a ClusterIP Service named `web` on Service port `80` forwarding to the container's named port `http`, then verify its EndpointSlice, DNS name in `ckad-svc-lab`, and HTTP response.

<details>
<summary>Hint for Part 1</summary>

Use `svclab expose deployment web --port=80 --target-port=http`, wait for 3 ready endpoints with `svclab_wait_ready web 3`, and resolve `web.ckad-svc-lab.svc.cluster.local` from `pod/client`.

</details>

<details>
<summary>Solution for Part 1</summary>

```bash
svclab expose deployment web --port=80 --target-port=http
svclab_wait_ready web 3
svclab get svc web
svclab get endpointslices -l kubernetes.io/service-name=web
svclab exec client -- nslookup web.ckad-svc-lab.svc.cluster.local
svclab_wait_http http://web:80
```

</details>

**Check Part 1** (run this block after your attempt; it exits non-zero if `web` is missing, wrong type, wrong targetPort, missing ready endpoints, or fails DNS/HTTP):

```bash
(
  set -eu
  : "${SVCLAB_DIR:?run the Setup block first}" "${SVCLAB_CLUSTER:?run the Setup block first}"
  spec=$(svclab get svc web -o jsonpath='{.spec.type}/{.spec.ports[0].port}/{.spec.ports[0].targetPort}')
  [[ $spec == "ClusterIP/80/http" ]] || { echo "FAIL: expected ClusterIP/80/http, got $spec" >&2; exit 1; }
  vip=$(svclab get svc web -o jsonpath='{.spec.clusterIP}')
  ready=$(svclab get endpointslices -l kubernetes.io/service-name=web \
    -o jsonpath='{range .items[*].endpoints[*]}{.conditions.ready}{"\n"}{end}' | grep -cx true || true)
  [[ $ready -eq 3 ]] || { echo "FAIL: expected 3 ready endpoints for web, got $ready" >&2; exit 1; }
  dns=$(svclab exec client -- nslookup web.ckad-svc-lab.svc.cluster.local)
  grep -Fx "Address: $vip" <<<"$dns" >/dev/null || { echo "FAIL: DNS did not return $vip" >&2; exit 1; }
  svclab_wait_http http://web:80 5 >/dev/null
  echo "PASS: Part 1 verified (web ClusterIP $vip, 3 ready endpoints, DNS and HTTP)"
)
```

### Part 2: NodePort Service

**Goal**: Create a NodePort Service named `web-np` exposing `deployment/web` on Service port `80` and `targetPort: http`, read the node IP and assigned NodePort (`30000-32767`), and reach nginx through `http://<node-ip>:<nodePort>` from `pod/client`.

<details>
<summary>Hint for Part 2</summary>

Use `svclab expose deployment web --name=web-np --type=NodePort --port=80 --target-port=http`. Read the node IP from `svclab_cluster get node "$SVCLAB_NODE"` and the assigned port from `.spec.ports[0].nodePort`.

</details>

<details>
<summary>Solution for Part 2</summary>

```bash
svclab expose deployment web --name=web-np --type=NodePort --port=80 --target-port=http
svclab_wait_ready web-np 3
SVCLAB_NODE_IP=$(svclab_cluster get node "$SVCLAB_NODE" -o jsonpath='{.status.addresses[?(@.type=="InternalIP")].address}')
SVCLAB_NP=$(svclab get svc web-np -o jsonpath='{.spec.ports[0].nodePort}')
printf 'node=%s nodePort=%s\n' "$SVCLAB_NODE_IP" "$SVCLAB_NP"
svclab_wait_http "http://${SVCLAB_NODE_IP}:${SVCLAB_NP}"
```

</details>

**Check Part 2** (verifies `web-np` is a NodePort Service on port `80` -> `http` with a NodePort in `30000-32767`, 3 ready endpoints, and serves nginx via the node IP):

```bash
(
  set -eu
  : "${SVCLAB_DIR:?run the Setup block first}" "${SVCLAB_CLUSTER:?run the Setup block first}"
  spec=$(svclab get svc web-np -o jsonpath='{.spec.type}/{.spec.ports[0].port}/{.spec.ports[0].targetPort}')
  np=$(svclab get svc web-np -o jsonpath='{.spec.ports[0].nodePort}')
  [[ $spec == "NodePort/80/http" && $np -ge 30000 && $np -le 32767 ]] || {
    echo "FAIL: expected NodePort/80/http with nodePort in 30000-32767, got spec=$spec nodePort=$np" >&2; exit 1
  }
  ready=$(svclab get endpointslices -l kubernetes.io/service-name=web-np \
    -o jsonpath='{range .items[*].endpoints[*]}{.conditions.ready}{"\n"}{end}' | grep -cx true || true)
  [[ $ready -eq 3 ]] || { echo "FAIL: expected 3 ready endpoints for web-np, got $ready" >&2; exit 1; }
  node_ip=$(svclab_cluster get node "$SVCLAB_CLUSTER-control-plane" -o jsonpath='{.status.addresses[?(@.type=="InternalIP")].address}')
  svclab_wait_http "http://${node_ip}:${np}" 5 >/dev/null
  echo "PASS: Part 2 verified (web-np NodePort $np via $node_ip)"
)
```

### Part 3: Debug No Endpoints

**Goal**: Create a Service named `broken-svc` with selector `app: wrong-label`, prove it has 0 ready endpoints and refuses connections immediately, then patch its selector to `app: web` and verify it serves traffic from all 3 Pods.

<details>
<summary>Hint for Part 3</summary>

Apply `broken-svc` with `selector: {app: wrong-label}`, wait for its EndpointSlice with `svclab_wait_ready broken-svc 0`, prove `wget` fails with `Connection refused` via `svclab_must_fail`, then run `svclab patch svc broken-svc -p '{"spec":{"selector":{"app":"web"}}}'`.

</details>

<details>
<summary>Solution for Part 3</summary>

```bash
svclab apply -f - <<'EOF'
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
svclab_wait_ready broken-svc 0
svclab get endpointslices -l kubernetes.io/service-name=broken-svc
svclab_must_fail "Connection refused" svclab exec client -- wget -qO- --timeout=3 http://broken-svc:80
svclab patch svc broken-svc -p '{"spec":{"selector":{"app":"web"}}}'
svclab_wait_ready broken-svc 3
svclab_wait_http http://broken-svc:80
```

</details>

**Check Part 3** (fails if `broken-svc` still has the wrong selector, fewer than 3 ready endpoints, or fails HTTP):

```bash
(
  set -eu
  : "${SVCLAB_DIR:?run the Setup block first}" "${SVCLAB_CLUSTER:?run the Setup block first}"
  sel=$(svclab get svc broken-svc -o jsonpath='{.spec.selector.app}')
  [[ $sel == web ]] || { echo "FAIL: expected selector app=web, got app=${sel:-<empty>}" >&2; exit 1; }
  ready=$(svclab get endpointslices -l kubernetes.io/service-name=broken-svc \
    -o jsonpath='{range .items[*].endpoints[*]}{.conditions.ready}{"\n"}{end}' | grep -cx true || true)
  [[ $ready -eq 3 ]] || { echo "FAIL: expected 3 ready endpoints for broken-svc, got $ready" >&2; exit 1; }
  svclab_wait_http http://broken-svc:80 5 >/dev/null
  echo "PASS: Part 3 verified (broken-svc selector repaired, 3 ready endpoints, HTTP OK)"
)
```

### Part 4: Multi-Port, Session Affinity, Headless, ExternalName, and LoadBalancer

**Goal**: Create four Services targeting `web`:
1. `web-multi`: multi-port (`http` on 80 -> `http`, `metrics` on 9090 -> `9090`) with `sessionAffinity: ClientIP` and `timeoutSeconds: 10800`.
2. `web-headless`: headless Service (`clusterIP: None`) returning all 3 Pod IPs in DNS.
3. `web-alias`: `ExternalName` aliasing `web.ckad-svc-lab.svc.cluster.local` (using an in-cluster target keeps this lab independent of internet DNS).
4. `web-lb`: `LoadBalancer` Service — inspect that `EXTERNAL-IP` stays `<pending>` in kind (no cloud controller), then delete `web-lb`.

<details>
<summary>Hint for Part 4</summary>

Apply `web-multi`, `web-headless`, and `web-alias` with YAML (or `svclab expose --cluster-ip=None` and `svclab create service externalname`), and create then delete `web-lb` with `svclab expose deployment web --name=web-lb --type=LoadBalancer --port=80 --target-port=http`.

</details>

<details>
<summary>Solution for Part 4</summary>

```bash
svclab apply -f - <<'EOF'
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
  - name: metrics
    port: 9090
    targetPort: 9090
---
apiVersion: v1
kind: Service
metadata:
  name: web-headless
spec:
  clusterIP: None
  selector:
    app: web
  ports:
  - name: http
    port: 80
    targetPort: http
---
apiVersion: v1
kind: Service
metadata:
  name: web-alias
spec:
  type: ExternalName
  externalName: web.ckad-svc-lab.svc.cluster.local
EOF
svclab_wait_ready web-multi 3
svclab_wait_ready web-headless 3
svclab exec client -- nslookup web-headless.ckad-svc-lab.svc.cluster.local
svclab exec client -- nslookup web-alias.ckad-svc-lab.svc.cluster.local
svclab_wait_http http://web-alias:80
svclab expose deployment web --name=web-lb --type=LoadBalancer --port=80 --target-port=http
svclab get svc web-lb
svclab delete svc web-lb
svclab_must_fail 'services "web-lb" not found' svclab get svc web-lb
```

</details>

**Check Part 4** (verifies multi-port names/ports/targetPorts, `ClientIP` timeout, 3 ready endpoints on `web-multi`, headless DNS returning all 3 Pod IPs, ExternalName CNAME + HTTP, and `web-lb` absent):

```bash
(
  set -eu
  : "${SVCLAB_DIR:?run the Setup block first}" "${SVCLAB_CLUSTER:?run the Setup block first}"
  aff=$(svclab get svc web-multi -o jsonpath='{.spec.sessionAffinity}/{.spec.sessionAffinityConfig.clientIP.timeoutSeconds}')
  [[ $aff == "ClientIP/10800" ]] || { echo "FAIL: web-multi affinity mismatch: $aff" >&2; exit 1; }
  mports=$(svclab get svc web-multi -o jsonpath='{range .spec.ports[*]}{.name}:{.port}:{.targetPort}{"\n"}{end}' | sort | paste -sd, -)
  [[ $mports == "http:80:http,metrics:9090:9090" ]] || { echo "FAIL: web-multi ports mismatch: $mports" >&2; exit 1; }
  mready=$(svclab get endpointslices -l kubernetes.io/service-name=web-multi \
    -o jsonpath='{range .items[*].endpoints[*]}{.conditions.ready}{"\n"}{end}' | grep -cx true || true)
  [[ $mready -eq 3 ]] || { echo "FAIL: expected 3 ready endpoints for web-multi, got $mready" >&2; exit 1; }
  hl_ip=$(svclab get svc web-headless -o jsonpath='{.spec.clusterIP}')
  [[ $hl_ip == None ]] || { echo "FAIL: expected web-headless clusterIP None, got $hl_ip" >&2; exit 1; }
  pod_ips=$(svclab get pods -l app=web -o jsonpath='{range .items[*]}{.status.podIP}{"\n"}{end}' | sort)
  [[ $(grep -c . <<<"$pod_ips") -eq 3 ]] || { echo "FAIL: expected 3 web Pod IPs" >&2; exit 1; }
  hl_dns=$(svclab exec client -- nslookup web-headless.ckad-svc-lab.svc.cluster.local)
  for ip in $pod_ips; do
    grep -Fx "Address: $ip" <<<"$hl_dns" >/dev/null || { echo "FAIL: headless DNS missing Pod IP $ip" >&2; exit 1; }
  done
  alias_spec=$(svclab get svc web-alias -o jsonpath='{.spec.type}/{.spec.externalName}')
  [[ $alias_spec == "ExternalName/web.ckad-svc-lab.svc.cluster.local" ]] || { echo "FAIL: web-alias mismatch: $alias_spec" >&2; exit 1; }
  alias_dns=$(svclab exec client -- nslookup web-alias.ckad-svc-lab.svc.cluster.local)
  grep -F "canonical name = web.ckad-svc-lab.svc.cluster.local" <<<"$alias_dns" >/dev/null || { echo "FAIL: web-alias DNS missing CNAME" >&2; exit 1; }
  svclab_wait_http http://web-alias:80 5 >/dev/null
  svclab_must_fail 'services "web-lb" not found' svclab get svc web-lb >/dev/null
  echo "PASS: Part 4 verified (multi-port+ClientIP, headless DNS, ExternalName CNAME, web-lb absent)"
)
```

### Practice Drills

Lesson advice. Run these drills after finishing Parts 1–4 in the same Bash session. Each drill runs inside Setup's isolated cluster, has a read-only check that fails if the state is wrong, and cleans up its own objects in a separate step afterward.

### Drill 1: Create ClusterIP Service (Target: 1 minute)

**Goal**: Create Deployment `drill1` (`nginx:1.30`), expose it as ClusterIP Service `drill1` on port `80`, and wait for 1 ready endpoint.

<details>
<summary>Hint for Drill 1</summary>

Use `svclab create deployment drill1 --image=nginx:1.30`, `svclab rollout status deployment/drill1 --timeout=120s`, and `svclab expose deployment drill1 --port=80`.

</details>

<details>
<summary>Solution for Drill 1</summary>

```bash
svclab create deployment drill1 --image=nginx:1.30
svclab rollout status deployment/drill1 --timeout=120s
svclab expose deployment drill1 --port=80
svclab_wait_ready drill1 1
```

</details>

**Check Drill 1**:

```bash
(
  set -eu
  : "${SVCLAB_DIR:?run the Setup block first}" "${SVCLAB_CLUSTER:?run the Setup block first}"
  spec=$(svclab get svc drill1 -o jsonpath='{.spec.type}/{.spec.ports[0].port}')
  [[ $spec == "ClusterIP/80" ]] || { echo "FAIL: expected ClusterIP/80, got $spec" >&2; exit 1; }
  ready=$(svclab get endpointslices -l kubernetes.io/service-name=drill1 \
    -o jsonpath='{range .items[*].endpoints[*]}{.conditions.ready}{"\n"}{end}' | grep -cx true || true)
  [[ $ready -eq 1 ]] || { echo "FAIL: expected 1 ready endpoint for drill1, got $ready" >&2; exit 1; }
  echo "PASS: Drill 1 verified"
)
```

Clean up Drill 1 after the check passes:

```bash
svclab delete deployment/drill1 svc/drill1
```

### Drill 2: Create NodePort Service (Target: 2 minutes)

**Goal**: Create Deployment `drill2` (`nginx:1.30`), expose it as a NodePort Service `drill2` on port `80`, and print the assigned NodePort.

<details>
<summary>Hint for Drill 2</summary>

Use `svclab expose deployment drill2 --type=NodePort --port=80 --target-port=80` after the Deployment rolls out.

</details>

<details>
<summary>Solution for Drill 2</summary>

```bash
svclab create deployment drill2 --image=nginx:1.30
svclab rollout status deployment/drill2 --timeout=120s
svclab expose deployment drill2 --type=NodePort --port=80 --target-port=80
svclab_wait_ready drill2 1
svclab get svc drill2 -o jsonpath='{.spec.ports[0].nodePort}{"\n"}'
```

</details>

**Check Drill 2**:

```bash
(
  set -eu
  : "${SVCLAB_DIR:?run the Setup block first}" "${SVCLAB_CLUSTER:?run the Setup block first}"
  spec=$(svclab get svc drill2 -o jsonpath='{.spec.type}/{.spec.ports[0].port}/{.spec.ports[0].targetPort}')
  np=$(svclab get svc drill2 -o jsonpath='{.spec.ports[0].nodePort}')
  [[ $spec == "NodePort/80/80" && $np -ge 30000 && $np -le 32767 ]] || {
    echo "FAIL: expected NodePort/80/80 with nodePort in 30000-32767, got spec=$spec nodePort=$np" >&2; exit 1
  }
  ready=$(svclab get endpointslices -l kubernetes.io/service-name=drill2 \
    -o jsonpath='{range .items[*].endpoints[*]}{.conditions.ready}{"\n"}{end}' | grep -cx true || true)
  [[ $ready -eq 1 ]] || { echo "FAIL: expected 1 ready endpoint for drill2, got $ready" >&2; exit 1; }
  echo "PASS: Drill 2 verified (NodePort $np)"
)
```

Clean up Drill 2 after the check passes:

```bash
svclab delete deployment/drill2 svc/drill2
```

### Drill 3: Test DNS Resolution (Target: 2 minutes)

**Goal**: Create Deployment `drill3` (`nginx:1.30`), expose it as ClusterIP Service `drill3`, and verify DNS resolution of `drill3.ckad-svc-lab.svc.cluster.local` from `pod/client`.

<details>
<summary>Hint for Drill 3</summary>

Query `drill3.ckad-svc-lab.svc.cluster.local` with `svclab exec client -- nslookup ...` and compare the address with `svclab get svc drill3 -o jsonpath='{.spec.clusterIP}'`.

</details>

<details>
<summary>Solution for Drill 3</summary>

```bash
svclab create deployment drill3 --image=nginx:1.30
svclab rollout status deployment/drill3 --timeout=120s
svclab expose deployment drill3 --port=80
svclab_wait_ready drill3 1
svclab exec client -- nslookup drill3.ckad-svc-lab.svc.cluster.local
```

</details>

**Check Drill 3**:

```bash
(
  set -eu
  : "${SVCLAB_DIR:?run the Setup block first}" "${SVCLAB_CLUSTER:?run the Setup block first}"
  spec=$(svclab get svc drill3 -o jsonpath='{.spec.type}/{.spec.ports[0].port}')
  [[ $spec == "ClusterIP/80" ]] || { echo "FAIL: expected ClusterIP/80, got $spec" >&2; exit 1; }
  ready=$(svclab get endpointslices -l kubernetes.io/service-name=drill3 \
    -o jsonpath='{range .items[*].endpoints[*]}{.conditions.ready}{"\n"}{end}' | grep -cx true || true)
  [[ $ready -eq 1 ]] || { echo "FAIL: expected 1 ready endpoint for drill3, got $ready" >&2; exit 1; }
  vip=$(svclab get svc drill3 -o jsonpath='{.spec.clusterIP}')
  dns=$(svclab exec client -- nslookup drill3.ckad-svc-lab.svc.cluster.local)
  grep -Fx "Address: $vip" <<<"$dns" >/dev/null || { echo "FAIL: DNS did not return $vip" >&2; exit 1; }
  echo "PASS: Drill 3 verified (DNS returned $vip, 1 ready endpoint)"
)
```

Clean up Drill 3 after the check passes:

```bash
svclab delete deployment/drill3 svc/drill3
```

### Drill 4: Multi-Port Service with Named Ports (Target: 2 minutes)

**Goal**: Create a 2-replica `drill4` Deployment (`nginx:1.30`) and a multi-port Service `drill4` exposing named ports `http` (`80 -> 80`) and `metrics` (`9090 -> 9090`), and confirm the EndpointSlice publishes both ports once the Pods are Ready. Notice that nginx listens on port `80` only: EndpointSlices list every port declared on the Service even when no process listens on `9090`.

<details>
<summary>Hint for Drill 4</summary>

Apply both the Service and Deployment, wait for `svclab rollout status deployment/drill4 --timeout=120s` and `svclab_wait_ready drill4 2`, then inspect `svclab get endpointslices -l kubernetes.io/service-name=drill4`.

</details>

<details>
<summary>Solution for Drill 4</summary>

```bash
svclab apply -f - <<'EOF'
apiVersion: v1
kind: Service
metadata:
  name: drill4
spec:
  selector:
    app: drill4
  ports:
  - name: http
    port: 80
    targetPort: 80
  - name: metrics
    port: 9090
    targetPort: 9090
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: drill4
spec:
  replicas: 2
  selector:
    matchLabels:
      app: drill4
  template:
    metadata:
      labels:
        app: drill4
    spec:
      containers:
      - name: nginx
        image: nginx:1.30
EOF
svclab rollout status deployment/drill4 --timeout=120s
svclab_wait_ready drill4 2
svclab get svc drill4
svclab get endpointslices -l kubernetes.io/service-name=drill4
```

</details>

**Check Drill 4**:

```bash
(
  set -eu
  : "${SVCLAB_DIR:?run the Setup block first}" "${SVCLAB_CLUSTER:?run the Setup block first}"
  svc_ports=$(svclab get svc drill4 \
    -o jsonpath='{range .spec.ports[*]}{.name}:{.port}:{.targetPort}{"\n"}{end}' | sort | paste -sd, -)
  [[ $svc_ports == "http:80:80,metrics:9090:9090" ]] || { echo "FAIL: expected Service ports http:80:80,metrics:9090:9090, got $svc_ports" >&2; exit 1; }
  ports=$(svclab get endpointslices -l kubernetes.io/service-name=drill4 \
    -o jsonpath='{range .items[*].ports[*]}{.name}:{.port}{"\n"}{end}' | sort | paste -sd, -)
  [[ $ports == "http:80,metrics:9090" ]] || { echo "FAIL: expected EndpointSlice ports http:80,metrics:9090, got $ports" >&2; exit 1; }
  ready=$(svclab get endpointslices -l kubernetes.io/service-name=drill4 \
    -o jsonpath='{range .items[*].endpoints[*]}{.conditions.ready}{"\n"}{end}' | grep -cx true || true)
  [[ $ready -eq 2 ]] || { echo "FAIL: expected 2 ready endpoints for drill4, got $ready" >&2; exit 1; }
  echo "PASS: Drill 4 verified (Service ports $svc_ports, EndpointSlice ports $ports, 2 ready endpoints)"
)
```

Clean up Drill 4 after the check passes:

```bash
svclab delete deployment/drill4 svc/drill4
```

### Drill 5: Debug Service Connectivity (Target: 3 minutes)

**Goal**: Create Deployment `drill5` (`nginx:1.30`) and a broken Service `drill5` with selector `app: wrong`, prove it has 0 ready endpoints, compare Pod labels and the Service selector, patch the selector to `app: drill5`, and prove ready endpoints and HTTP connectivity.

<details>
<summary>Hint for Drill 5</summary>

Wait for `deployment/drill5` to roll out, wait for `svclab_wait_ready drill5 0`, inspect `svclab get pods -l app=drill5 --show-labels` and `svclab describe svc drill5`, then patch `.spec.selector.app` to `drill5`.

</details>

<details>
<summary>Solution for Drill 5</summary>

```bash
svclab create deployment drill5 --image=nginx:1.30
svclab rollout status deployment/drill5 --timeout=120s
svclab apply -f - <<'EOF'
apiVersion: v1
kind: Service
metadata:
  name: drill5
spec:
  selector:
    app: wrong
  ports:
  - port: 80
    targetPort: 80
EOF
svclab_wait_ready drill5 0
svclab get pods -l app=drill5 --show-labels
svclab describe svc drill5 | grep Selector
svclab patch svc drill5 -p '{"spec":{"selector":{"app":"drill5"}}}'
svclab_wait_ready drill5 1
svclab_wait_http http://drill5:80
```

</details>

**Check Drill 5**:

```bash
(
  set -eu
  : "${SVCLAB_DIR:?run the Setup block first}" "${SVCLAB_CLUSTER:?run the Setup block first}"
  sel=$(svclab get svc drill5 -o jsonpath='{.spec.selector.app}')
  [[ $sel == drill5 ]] || { echo "FAIL: expected selector app=drill5, got app=${sel:-<empty>}" >&2; exit 1; }
  ready=$(svclab get endpointslices -l kubernetes.io/service-name=drill5 \
    -o jsonpath='{range .items[*].endpoints[*]}{.conditions.ready}{"\n"}{end}' | grep -cx true || true)
  [[ $ready -eq 1 ]] || { echo "FAIL: expected 1 ready endpoint for drill5, got $ready" >&2; exit 1; }
  svclab_wait_http http://drill5:80 5 >/dev/null
  echo "PASS: Drill 5 verified (drill5 repaired and serving HTTP)"
)
```

Clean up Drill 5 after the check passes:

```bash
svclab delete deployment/drill5 svc/drill5
```

### Drill 6: Cross-Namespace Service Access (Target: 3 minutes)

**Goal**: Create two fresh namespaces (`<run>-server` and `<run>-client`) inside Setup's isolated kind cluster, expose `drill6-app` in the server namespace, prove that a short name (`http://drill6-app:80`) fails from the client namespace while `http://drill6-app.<server-namespace>:80` succeeds, and delete only the two namespaces created by this run. Verification is built into the self-contained block below.

<details>
<summary>Hint for Drill 6</summary>

Use unique names (`drill6-$RANDOM-$RANDOM-server` and `-client`) inside a fresh `bash -eu` process targeting Setup's cluster so `AlreadyExists` stops before touching any existing namespace, wait for the Deployment rollout and ServiceAccount, verify that the short name fails and `http://drill6-app.<server>:80` succeeds with retries, and delete both namespaces only after the check passes.

</details>

<details>
<summary>Solution and Check for Drill 6</summary>

```bash
SVCLAB_DIR="${SVCLAB_DIR:?run the Setup block first}" \
SVCLAB_CLUSTER="${SVCLAB_CLUSTER:?run the Setup block first}" \
bash -eu <<'DRILL'
lab() {
  kubectl --kubeconfig "$SVCLAB_DIR/kubeconfig" \
    --cache-dir "$SVCLAB_DIR/cache" \
    --context "kind-$SVCLAB_CLUSTER" "$@"
}
run="drill6-$RANDOM-$RANDOM"
server="$run-server"
client="$run-client"

# Both creates must succeed before putting anything in either namespace.
lab create namespace "$server"
lab create namespace "$client"
lab -n "$server" wait --for=create serviceaccount/default --timeout=30s
lab -n "$client" wait --for=create serviceaccount/default --timeout=30s

lab -n "$server" create deployment drill6-app --image=nginx:1.30
lab -n "$server" expose deployment drill6-app --port=80
lab -n "$server" rollout status deployment/drill6-app --timeout=120s

# Prove the short name fails in the client namespace, then retry the cross-namespace URL.
lab -n "$client" run test-xns --image=busybox:1.36 --restart=Never \
  --command -- sh -c '
    out=$(wget -qO- --timeout=3 http://drill6-app:80 2>&1) && { echo "FAIL: short name resolved" >&2; exit 1; }
    case "$out" in *"bad address"*) ;; *) echo "FAIL: unexpected short-name error: $out" >&2; exit 1 ;; esac
    for i in 1 2 3 4 5 6 7 8 9 10; do
      wget -qO- --timeout=3 "$1" && exit 0
      sleep 1
    done
    exit 1
  ' _ "http://drill6-app.${server}:80"
phase=""
for _ in $(seq 1 60); do
  phase=$(lab -n "$client" get pod test-xns -o jsonpath='{.status.phase}' 2>/dev/null || true)
  [[ $phase == Succeeded || $phase == Failed ]] && break
  sleep 2
done
body=$(lab -n "$client" logs test-xns 2>&1 || true)
if [[ $phase != Succeeded ]]; then
  printf 'FAIL: test-xns ended in phase %s; logs:\n%s\n' "${phase:-unknown}" "$body" >&2
  exit 1
fi
grep -q '<title>Welcome to nginx!</title>' <<<"$body" || { echo "FAIL: missing nginx title" >&2; exit 1; }
echo "PASS: Drill 6 verified cross-namespace access to drill6-app.${server}"

lab delete namespace "$client" "$server"
DRILL
```

</details>

Because `bash -eu` runs in its own shell process, it stops on the first failure (including `AlreadyExists`), so neither namespace is deleted unless this run created both of them and both DNS checks passed. Never run the deletion line on its own.

### Cleanup

Remove only what Setup created: this run's kind cluster (which deletes every exercise namespace, Deployment, Pod, and Service) and this run's private `/tmp` directory. `svclab_cleanup` refuses to run unless this shell created the cluster, the cluster name matches the name Setup derived from `SVCLAB_DIR`, and Docker still answers from the daemon ID Setup recorded in `$SVCLAB_DIR/docker-id`.

```bash
svclab_cleanup() {
  local clusters daemon recorded extra
  [[ ${SVCLAB_CREATED:-} == true && -n ${SVCLAB_CLUSTER:-} && -d ${SVCLAB_DIR:-} && -n ${SVCLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $SVCLAB_DIR =~ ^/tmp/ckad-svc\.[[:alnum:]]{8}$ ||
    $SVCLAB_CLUSTER != "ckad-svc-$(printf %s "${SVCLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$SVCLAB_DIR and $SVCLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$SVCLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$SVCLAB_DOCKER_ID" ]]; then
    echo "The daemon record $SVCLAB_DIR/docker-id is missing or differs from SVCLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run svclab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$SVCLAB_CLUSTER" --kubeconfig "$SVCLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $SVCLAB_DIR until deletion of $SVCLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$SVCLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $SVCLAB_CLUSTER; run svclab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$SVCLAB_DIR/cache" &&
    rm -f -- "$SVCLAB_DIR/kubeconfig" &&
    if ! extra=$(find "$SVCLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $SVCLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$SVCLAB_DIR/docker-id" && rmdir -- "$SVCLAB_DIR" || { printf '%s\n' "$recorded" > "$SVCLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $SVCLAB_CLUSTER and $SVCLAB_DIR."
  unset SVCLAB_CREATED SVCLAB_CLUSTER SVCLAB_DIR SVCLAB_DOCKER_ID SVCLAB_NODE SVCLAB_NODE_IP SVCLAB_NP svclab_minor
  unset -f svclab svclab_cluster svclab_must_fail svclab_reset_setup svclab_wait_ready svclab_wait_http
}
svclab_cleanup
```

Expected: kind deletes `ckad-svc-<suffix>`, the last line prints `Removed kind cluster ckad-svc-<suffix> and /tmp/ckad-svc.<suffix>.`, and running `svclab_cleanup` a second time exits non-zero with `This session did not create a lab cluster; nothing removed.`

If you lose the Bash session, recover in a new shell with the `SVCLAB_DIR=...`, `SVCLAB_CLUSTER=...`, and `SVCLAB_DOCKER_ID=...` lines Setup printed (if you no longer have them, `ls -d /tmp/ckad-svc.*` lists run directories, each cluster name is `ckad-svc-` plus the directory's suffix in lower case, and you must read the recorded daemon ID from the run's file with `SVCLAB_DOCKER_ID=$(<"$SVCLAB_DIR/docker-id")`, never from whatever daemon Docker currently selects; leave any directory without `docker-id` alone). Confirm `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists `$SVCLAB_CLUSTER`, set `SVCLAB_CREATED=true`, and run the Cleanup block. Do this only for a run directory and cluster you know this exercise created.

## Sources

- [Kubernetes v1.37: Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/) — Service types (`ClusterIP`, `NodePort`, `LoadBalancer`, `ExternalName` `CNAME` records, headless), NodePort static/dynamic bands, `allocateLoadBalancerNodePorts`, `loadBalancerClass`, multi-port naming, environment variables, selectorless Services, over-capacity endpoint truncation, and `v1 Endpoints` deprecation since 1.33. <!-- exam-version-literal: example 1.37 --> <!-- exam-version-literal: historical 1.33 -->
- [Kubernetes v1.37: Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/) — kube-proxy `iptables`, `nftables`, and deprecated `ipvs` modes, `externalTrafficPolicy` and `internalTrafficPolicy` (including traffic to terminating endpoints), and session affinity. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/) — Service `A`/`AAAA` and `SRV` records, namespace search paths, and headless Service DNS. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/) — EndpointSlice scaling, `ready`, `serving`, and `terminating` conditions, and deprecated one-way EndpointSlice mirroring from `v1 Endpoints`. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Feature Gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/) — `NFTablesProxyMode` Stable (GA) milestone in Kubernetes 1.33. <!-- exam-version-literal: example 1.37 --> <!-- exam-version-literal: historical 1.33 -->
- [Kubernetes v1.37: Debug Services](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/) — Step-by-step Service troubleshooting sequence across DNS, EndpointSlices, `targetPort`, and kube-proxy. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Service API Reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/) and [Pod API Reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/workload-resources/pod-v1/) — Exact field defaults and bounds (`targetPort`, `sessionAffinity`, `timeoutSeconds` 1–86400 default 10800, `publishNotReadyAddresses`, `enableServiceLinks`). <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Using Source IP](https://v1-37.docs.kubernetes.io/docs/tutorials/services/source-ip/) — Source NAT behavior under `Cluster` vs `Local` external traffic policy and packet drops when no local endpoints exist. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: IPv4/IPv6 Dual-Stack](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dual-stack/) — `ipFamilyPolicy` (`SingleStack`, `PreferDualStack`, `RequireDualStack`), `ipFamilies`, and `.spec.clusterIPs` vs `.spec.clusterIP`. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Probes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/) and [Configure Liveness, Readiness and Startup Probes](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/) — Readiness vs liveness failure actions and container-port name resolution for probes. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/) — `apps/v1` Deployment selector immutability. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: StatefulSets](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/) — Stable Network ID and `spec.serviceName` governing headless Service requirement. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: kubectl expose](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_expose/) and [kubectl create service clusterip](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_service_clusterip/) — `matchLabels`-only selector conversion and `kubectl create service clusterip` CLI syntax. <!-- exam-version-literal: example 1.37 -->
- Kubernetes v1.37.0 source: [`pkg/kubelet/kubelet_pods.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L725-L741), [`pkg/kubelet/envvars/envvars.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/envvars/envvars.go#L37-L40), and [`staging/src/k8s.io/kubectl/pkg/cmd/create/create_service.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_service.go#L174-L176) — Service env-var ClusterIP/`enableServiceLinks`/`default/kubernetes` filtering and `kubectl create service` default `app=<name>` selector. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Ingress](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/) — Layer 7 HTTP/HTTPS routing above Layer 4 Services. <!-- exam-version-literal: example 1.37 -->
- [CNCF CKAD Curriculum](https://github.com/cncf/curriculum) — Services and Networking domain (20%): "Provide and troubleshoot access to applications via services".

## Next Module

[Module 5.2: Ingress](../module-5.2-ingress/) introduces HTTP routing and TLS termination, building on the Service contracts you debugged here so one external entry point can route to many internal backends.
