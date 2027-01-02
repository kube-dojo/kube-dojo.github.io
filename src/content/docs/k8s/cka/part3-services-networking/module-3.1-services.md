---
title: "Module 3.1: Services Deep-Dive"
slug: k8s/cka/part3-services-networking/module-3.1-services
sidebar:
  order: 2
revision_pending: false
lab:
  id: cka-3.1-services
  url: https://killercoda.com/kubedojo/scenario/cka-3.1-services
  duration: "40 min"
  difficulty: intermediate
  environment: kubernetes
---

> **Complexity**: `[MEDIUM]` — CKA competency "Use ClusterIP, NodePort, LoadBalancer service types and endpoints" (Services and Networking, 20%)
>
> **Time to Complete**: 50–65 minutes (reading and hands-on exercise, excluding cluster creation).
>
> **Prerequisites**: [Module 2.1 (Pods)](../../part2-workloads-scheduling/module-2.1-pods/), [Module 2.2 (Deployments)](../../part2-workloads-scheduling/module-2.2-deployments/)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Verified against the Kubernetes 1.37 documentation and source on 2027-01-02; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

---

## What You'll Be Able to Do

After completing this module, you will be able to:

- **Design** highly available Service exposure by choosing ClusterIP, NodePort, LoadBalancer, ExternalName, or headless Services for a stated access requirement.
- **Implement** declarative and imperative Service definitions that correctly map `port`, `targetPort`, named ports, protocols, selectors, and multi-port traffic.
- **Diagnose** Service routing failures by tracing the path from DNS name to Service, EndpointSlice, selected Pod, target port, and kube-proxy forwarding rule.
- **Evaluate** traffic behavior for session affinity, `externalTrafficPolicy`, `internalTrafficPolicy`, and the `trafficDistribution` preferences `PreferSameZone` and `PreferSameNode`.
- **Debug** kube-proxy data-plane symptoms by comparing iptables, nftables, and deprecated IPVS evidence without confusing proxy rules with application failures.

## Why This Module Matters

Suppose your team deploys a payment frontend with three replicas, tests it once, and then watches it fail after a routine rollout. Another application had been configured with one Pod IP directly. When the Deployment replaced that Pod, the client kept dialing an address that no longer existed, even though three new Pods were running and healthy.

Pods in Kubernetes are disposable ([Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)). Workload controllers replace Pods on rollouts or failures, the scheduler places each replacement on a node, and Pod networking gives it a fresh IP address ([kube-scheduler](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/), [ReplicaSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/)). Even before a Pod terminates, a failed readiness probe removes it from service.

A **Service** gives clients one stable name and, usually, one stable virtual IP address ([Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)). Kubernetes continuously tracks which matching Pods are ready and updates the backend list automatically. Never configure a client to depend on a Pod IP directly; point it at a Service DNS name instead.

On the CKA exam, you need both command speed and layered diagnosis: exposing a Deployment cleanly, explaining why a Service has zero endpoints, distinguishing `port` from `targetPort`, and tracing why traffic is refused or times out.

> **The Restaurant Analogy**
>
> Think of backend Pods as chefs working shifts in a restaurant. Chefs change shifts and move stations, so diners do not call a chef's personal phone number. Diners call the restaurant's public number, and the host routes each request to an available chef. A Kubernetes Service is that stable front door and routing list.

## Service Identity and the Pod Churn Problem

A Service is an API object, not a running container or process ([Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)). It defines a stable access point (name, virtual IP, and ports) and usually a **label selector** identifying which Pods belong behind it.

Kubernetes maintains the live list of backend Pod IPs and ports in **EndpointSlice** objects ([EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/)). When Pods start, stop, or change readiness, the EndpointSlice controller updates those slices automatically. Clients keep using the same Service name (for example, `web-service.default.svc.cluster.local`) or virtual IP while backends change underneath.

The virtual IP of a normal Service is called a **ClusterIP** ([Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)). It stays the same across normal edits while the Service keeps a ClusterIP, though changing a Service to `type: ExternalName` clears `spec.clusterIP` and switching back can allocate a different address ([Service v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/#ServiceSpec)).

```mermaid
flowchart TD
    Client["Client"] -->|Which IP?| Q{"?"}
    Q -.-> P1["Pod: web-abc123\nIP: 10.244.1.5\nDELETED"]
    Q -.-> P2["Pod: web-def456\nIP: 10.244.2.8\nRUNNING"]
    Q -.-> P3["Pod: web-xyz999\nIP: 10.244.3.2\nNEW"]

    Client2["Client"] -->|Uses stable ClusterIP 10.96.45.123| Svc["Service: web-service\nClusterIP: 10.96.45.123"]
    Svc -->|Load Balances| P4["Pod: web-def456\n10.244.2.8"]
    Svc -->|Load Balances| P5["Pod: web-ghi789\n10.244.1.12"]
    Svc -->|Load Balances| P6["Pod: web-xyz999\n10.244.3.2"]
```

**Pause and predict:** a Service selector matches three running Pods, and one Pod fails its readiness probe. Should a new client request still reach that unready Pod? Decide before opening the explanation.

<details>
<summary>Check your prediction</summary>

No, for a default Service (`spec.publishNotReadyAddresses: false`). A Pod whose readiness probe fails is marked `ready: false` in its EndpointSlice, so normal Service routing stops sending new connections to it even though its labels still match. Only if a Service explicitly sets `spec.publishNotReadyAddresses: true` do EndpointSlices report `ready: true` for unready Pods ([EndpointSlices: Conditions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions)).

</details>

### Anatomy of a Service

| Component | Role |
|---|---|
| **ClusterIP** | Stable internal virtual IP assigned from the cluster's Service IP range |
| **Selector** | Label key-value pairs identifying which Pods in the same namespace receive traffic |
| **Port** (`port`) | Port number that clients connect to on the Service |
| **TargetPort** (`targetPort`) | Port number or named container port where traffic is delivered on each selected Pod |
| **EndpointSlices** | Live backend IPs, ports, node names, and readiness conditions derived from the selector |

The most common early mistake is confusing `port` and `targetPort`. `port` is the front-door port clients dial on the Service; `targetPort` is the port where the application listens inside the Pod. If you omit `targetPort`, Kubernetes defaults it to the same value as `port` ([Service defaults (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go)).

### How Packets Reach a Backend Pod

On every Linux node running **kube-proxy** (unless replaced by an alternative CNI data plane), kube-proxy watches Service and EndpointSlice objects from the API server ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/)). kube-proxy does not sit in the packet path itself. Instead, it programs packet-forwarding rules into the **Linux kernel's netfilter subsystem**; the kernel intercepts traffic addressed to the ClusterIP and rewrites the destination (**DNAT**) to a ready backend Pod IP and `targetPort` ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-mode-iptables)).

Because a ClusterIP is a virtual destination not assigned to any host interface, ICMP `ping` does not reliably test it ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#ip-address-assignment-to-services)). Always test a Service by connecting to its configured protocol and port.

```mermaid
sequenceDiagram
    participant C as Client
    participant K as Node Kernel (netfilter)
    participant KP as kube-proxy (Control Loop)
    participant P as Ready Pod
    KP-->>K: Programs iptables/nftables rules from EndpointSlices
    C->>K: 1. Request to Service VIP (10.96.45.123:80)
    Note over K: 2. Intercepts packet in netfilter
    Note over K: 3. Picks a ready backend and applies DNAT
    K->>P: 4. Forwards to Pod IP on targetPort
```

### Linux kube-proxy Modes

On Linux, kube-proxy supports three proxy modes ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/)):

- **`iptables`**: the default when no mode is configured. kube-proxy writes netfilter iptables rules, and the kernel picks a ready backend at random for each new connection. Starting in Kubernetes 1.37, omitting `mode` logs a warning and emits a `KubeProxyDefaultMode` Node event because the default moves to `nftables` in 1.40; both kubeadm and kind set `mode: iptables` explicitly by default ([kube-proxy Linux startup (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-proxy/app/server_linux.go), [kubeadm kube-proxy defaults (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/componentconfigs/kubeproxy.go), [kind defaults (`v0.33.0`)](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/apis/config/v1alpha4/default.go)). <!-- exam-version-literal: historical 1.37 1.40 -->
- **`nftables`**: generally available since Kubernetes 1.33 ([Feature Gates: `NFTablesProxyMode`](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/)). It uses the Linux nftables API ([Virtual IPs: nftables mode](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-mode-nftables)), creates one `kube-proxy` table **per IP family** (`table ip kube-proxy` for IPv4, `table ip6 kube-proxy` for IPv6), and also picks a ready backend at random ([nftables proxier (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/nftables/proxier.go)). <!-- exam-version-literal: historical 1.33 -->
- **`ipvs`**: uses the kernel IP Virtual Server subsystem and has been deprecated since Kubernetes 1.35 in favor of `nftables` ([Virtual IPs: ipvs mode](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-mode-ipvs)). <!-- exam-version-literal: historical 1.35 -->

## Choosing the Right Service Type

Service `spec.type` controls **who can reach the Service** ([Service: Service types](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#publishing-services-service-types)). Start from the caller: internal Pods use `ClusterIP`, while external callers use `NodePort`, `LoadBalancer`, or an HTTP/L7 routing layer such as [Ingress](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/) or [Gateway API](https://gateway-api.sigs.k8s.io/) in front of Services.

| Type | Reachability | Virtual IP / Proxying | Typical Use Case |
|---|---|---|---|
| **ClusterIP** (default) | Inside the cluster only | ClusterIP + kube-proxy | Pod-to-Pod communication |
| **Headless** (`clusterIP: None`) | Inside the cluster only | None; DNS returns Pod IPs | Peer-aware apps, StatefulSets |
| **NodePort** | External via `<NodeIP>:<NodePort>` and internal via ClusterIP | ClusterIP + static node port + kube-proxy | Labs, bare-metal entry, explicit exam tasks |
| **LoadBalancer** | External via external load balancer + internal via ClusterIP | ClusterIP + optional NodePort + external LB | Production external TCP/UDP or edge entry |
| **ExternalName** | Inside the cluster (DNS alias) | None; DNS returns CNAME | Aliasing an external DNS hostname |

### ClusterIP

`ClusterIP` is the default when you omit `spec.type` ([Service defaults (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go)). It allocates an internal virtual IP reachable only inside the cluster. Keep internal backends as `ClusterIP` rather than reaching for `NodePort` by habit.

```yaml
apiVersion: v1
kind: Service
metadata:
  name: web-service
spec:
  type: ClusterIP           # Default; may be omitted
  selector:
    app: web                # Selects Pods with label app=web
  ports:
  - port: 80                # Service port clients call
    targetPort: 8080        # Container port on selected Pods
```

```mermaid
flowchart LR
    subgraph Cluster["Cluster Environment"]
        Client["Other Pod / Client"] -->|Allowed| CIP["ClusterIP\n10.96.45.123"]
        CIP --> P1["Pod: app=web"]
        CIP --> P2["Pod: app=web"]
    end
    Ext["External Client"] --x|Not routable| CIP
```

### Headless Services

A **headless Service** sets `spec.clusterIP: None` ([Service: Headless Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#headless-services)). Kubernetes allocates no virtual IP and programs no kube-proxy load balancing. Instead, cluster DNS returns `A`/`AAAA` records with individual ready Pod IPs directly — or all matching Pod IPs when `spec.publishNotReadyAddresses: true` is set ([DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#pod-s-hostname-and-subdomain-fields), [EndpointSlices: Conditions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions)).

Headless Services pair with **StatefulSets** and peer-aware databases that choose peers themselves (often setting `publishNotReadyAddresses: true` so peers discover each other during startup). The trade-off is that the client handles backend selection and retries.

### NodePort

A `NodePort` Service allocates a ClusterIP **and** opens the same port on every node from the cluster's node-port range, `30000–32767` by default (`--service-node-port-range`) ([Service: NodePort](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#type-nodeport)). By default, any node accepts traffic on that port — on all local node IPs in `iptables` mode, or only the node's primary IPv4/IPv6 addresses in `nftables` mode (`--nodeport-addresses primary`) unless overridden ([Virtual IPs: nftables mode](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-mode-nftables)) — and forwards it to a ready backend Pod even across nodes.

```yaml
apiVersion: v1
kind: Service
metadata:
  name: web-nodeport
spec:
  type: NodePort
  selector:
    app: web
  ports:
  - port: 80              # ClusterIP port (internal)
    targetPort: 8080      # Pod port
    nodePort: 30080       # External node port (default range 30000-32767)
```

```mermaid
flowchart TD
    Ext["External Client: 192.168.1.10:30080 OR 192.168.1.11:30080"] --> N1
    Ext --> N2

    subgraph Cluster
        N1["Node 1: 192.168.1.10\nListen: :30080"] --> Pod1["Pod: app=web"]
        N2["Node 2: 192.168.1.11\nListen: :30080"] --> Pod1
    end
```

To avoid collisions between automatic and explicit ports, Kubernetes splits the NodePort range into two bands ([Service: Avoid NodePort collisions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#avoid-nodeport-collisions)). Automatic assignment allocates from the upper dynamic band first and falls back to the lower static band only if the upper band is full. For `30000–32767`, the static band is `30000–30085` and the dynamic band is `30086–32767` ([NodePort allocator (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/service/portallocator/allocator.go)).

Avoid hardcoding NodePorts unless a task requires a specific port, because fixed ports are cluster-wide shared resources. Host firewalls or cloud security groups must also allow the NodePort for outside clients to connect.

### LoadBalancer

A `LoadBalancer` Service asks an external controller — a **cloud controller manager** on managed clouds, MetalLB on bare metal, or [Cloud Provider KIND](https://kind.sigs.k8s.io/docs/user/loadbalancer/) on kind — to provision an external load balancer ([Service: LoadBalancer](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#loadbalancer)). When provisioned, the controller writes the external IP or hostname into `.status.loadBalancer.ingress`.

`kubectl get svc` populates the `EXTERNAL-IP` column from `.status.loadBalancer.ingress` together with any deprecated `spec.externalIPs`, and prints `<pending>` when neither is set ([`printers.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go)). Inspect `.status.loadBalancer.ingress` directly to confirm whether a controller provisioned an address. On kind without a load-balancer controller running, `EXTERNAL-IP` stays `<pending>`.

By default, a `LoadBalancer` Service also allocates NodePorts (`spec.allocateLoadBalancerNodePorts: true`). Providers that route directly to Pods can allow `allocateLoadBalancerNodePorts: false`; on an existing Service, changing that flag keeps already-assigned NodePorts until you explicitly remove `nodePort` from each port ([Service: LoadBalancer](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#load-balancer-nodeport-allocation)). Two additional fields matter in production ([Service: LoadBalancer](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#load-balancer-class)):

- **`spec.loadBalancerClass`**: selects a specific load-balancer implementation; the default controller ignores a Service with `loadBalancerClass` set, an unrecognized class leaves `.status.loadBalancer.ingress` empty, and the field is immutable once set.
- **`.status.loadBalancer.ingress[].ipMode`**: defaults to `VIP` (traffic arrives still addressed to the load-balancer IP); `Proxy` means the load balancer rewrites the destination to the node IP and NodePort (or Pod IP and port).

```yaml
apiVersion: v1
kind: Service
metadata:
  name: web-lb
spec:
  type: LoadBalancer
  selector:
    app: web
  ports:
  - port: 80
    targetPort: 8080
```

```mermaid
flowchart TD
    Internet["Internet"] --> CloudLB["Cloud Load Balancer\nExt IP: 34.85.123.45"]
    CloudLB --> NP["NodePort (auto-created by default)"]

    subgraph Cluster["Kubernetes Cluster"]
        NP --> P1["Pod"]
        NP --> P2["Pod"]
        NP --> P3["Pod"]
    end
```

### ExternalName

An `ExternalName` Service allocates no ClusterIP and proxies no packets ([Service: ExternalName](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#externalname)). Cluster DNS returns a **CNAME** record pointing to `spec.externalName`. Any `spec.selector` is ignored by the EndpointSlice controller, so no EndpointSlices are created ([`endpointslice_controller.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/endpointslice/endpointslice_controller.go)).

Because `ExternalName` operates strictly in DNS, it cannot bypass firewalls or fix TLS hostname mismatches. Never put a raw IPv4 address string in `spec.externalName`: DNS treats it as a hostname and fails to resolve it ([Service: ExternalName](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#externalname)). For fixed external IP addresses, use a selectorless Service with manual EndpointSlices (covered below).

```yaml
apiVersion: v1
kind: Service
metadata:
  name: external-db
spec:
  type: ExternalName
  externalName: database.example.com   # DNS returns a CNAME record
```

```mermaid
flowchart LR
    Pod["Pod"] -->|DNS Lookup| DNS["DNS: external-db.default.svc"]
    DNS -.->|Returns CNAME| CNAME["database.example.com"]
    CNAME --> ExtDB["External DB outside K8s"]
```

### Where ClusterIPs Come From

ClusterIPs come from CIDR blocks tracked by `ServiceCIDR` and `IPAddress` objects in `networking.k8s.io/v1` ([Virtual IPs: IP address objects](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#ip-address-objects), [ServiceCIDR v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/networking/service-cidr-v1/)). The API server creates a default `ServiceCIDR` named `kubernetes` from `--service-cluster-ip-range` and records each allocated IP as an `IPAddress` object whose `PARENTREF` names its owning Service. Like NodePorts, automatic ClusterIP allocation prefers the upper dynamic band and falls back to the lower static band only when full ([Service ClusterIP allocation](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/cluster-ip-allocation/)).

When diagnosing a `provided IP is already allocated` error, check both resources:

```bash
kubectl get servicecidrs
# NAME         CIDRS          AGE
# kubernetes   10.96.0.0/16   2m

kubectl get ipaddresses
# NAME         PARENTREF
# 10.96.0.1    services/default/kubernetes
# 10.96.0.10   services/kube-system/kube-dns
```

On a **dual-stack** cluster (IPv4 and IPv6), `spec.ipFamilyPolicy` controls how many IP families a Service receives ([IPv4/IPv6 dual-stack](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dual-stack/)):

- **`SingleStack`**: default for ordinary Services; allocates one ClusterIP, using the cluster's primary IP family by default (or the family explicitly supplied in `spec.ipFamilies` on a dual-stack cluster).
- **`PreferDualStack`**: allocates both IPv4 and IPv6 ClusterIPs on a dual-stack cluster, or falls back to one family on a single-stack cluster.
- **`RequireDualStack`**: fails if the cluster cannot allocate both families. As a special case, a headless Service **without a selector** defaults to `RequireDualStack` and allocates no virtual IP ([`alloc.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/service/storage/alloc.go)).

`spec.ipFamilies` lists the families in order; the first entry sets `spec.clusterIP`, and all allocated virtual IPs appear in `spec.clusterIPs`. A default kind cluster is IPv4-only ([kind defaults (`v0.33.0`)](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/apis/config/v1alpha4/default.go)).

## Creating Services and Mapping Ports

On the CKA exam, generate manifests fast with `--dry-run=client -o yaml`, check the selector and ports, edit fields like `nodePort` if needed, and apply ([kubectl expose](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_expose/)).

```bash
# Expose a Deployment as ClusterIP (copies Deployment matchLabels selector)
kubectl expose deployment DEPLOYMENT_NAME \
  --port=80 --target-port=8080 --name=SERVICE_NAME --dry-run=client -o yaml

# Expose as NodePort, or as a headless Service
kubectl expose deployment DEPLOYMENT_NAME \
  --port=80 --type=NodePort --name=SERVICE_NAME --dry-run=client -o yaml
kubectl expose deployment DEPLOYMENT_NAME \
  --port=80 --cluster-ip=None --name=SERVICE_NAME --dry-run=client -o yaml

# Set a fixed NodePort with expose via --overrides (keeps Deployment selector)
kubectl expose deployment DEPLOYMENT_NAME \
  --port=80 --type=NodePort --name=SERVICE_NAME \
  --overrides='{"spec":{"ports":[{"port":80,"targetPort":8080,"nodePort":30080}]}}' \
  --dry-run=client -o yaml

# kubectl create service writes its OWN selector app=SERVICE_NAME!
kubectl create service clusterip SERVICE_NAME --tcp=80:8080 --dry-run=client -o yaml
kubectl create service nodeport SERVICE_NAME --tcp=80:8080 --node-port=30080 --dry-run=client -o yaml
```

Know the difference between `kubectl expose` and `kubectl create service` ([`expose.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/expose/expose.go), [`create_service.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_service.go)):

- **`kubectl expose`** copies equality labels from the target object (a Deployment's `spec.selector.matchLabels` or a Pod's labels); if a Deployment uses set-based `matchExpressions`, `expose` rejects it until you supply `--selector` or write YAML ([`mapbasedselectorforobject.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/mapbasedselectorforobject.go)). Omitting `--port` copies declared container ports and fails when none exist — except with `--cluster-ip=None`, which allows a portless headless Service. `kubectl expose` has no `--node-port` flag; set a fixed `nodePort` via YAML, `kubectl patch`, or `--overrides`.
- **`kubectl create service`** ignores existing Deployments and Pods and writes `selector: {app: <service name>}`. If your Pods have a different `app` label, the Service has zero endpoints until you fix the selector (for example with `kubectl set selector`).

### Multi-Port Services and Named `targetPort`

When a Service exposes more than one port, every entry in `spec.ports` must have a unique `name` ([Service: Multi-port Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#multi-port-services)):

```yaml
apiVersion: v1
kind: Service
metadata:
  name: multi-port-svc
spec:
  selector:
    app: web
  ports:
  - name: http            # Unique Service port name (required when multiple ports exist)
    port: 80
    targetPort: 8080
    protocol: TCP         # TCP (default), UDP, or SCTP
  - name: https
    port: 443
    targetPort: 8443
  - name: metrics
    port: 9090
    targetPort: 9090
```

The API server enforces two port-naming rules ([apimachinery `validation.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apimachinery/pkg/util/validation/validation.go)):

- **Service port `name`** (`IsDNS1123Label`): 1–63 lowercase letters, digits, or hyphens, starting and ending with a letter or digit.
- **Container port `name` and string `targetPort`** (`IsValidPortName`): 1–15 lowercase letters, digits, or hyphens, at least one letter, no leading or trailing `-`, and no consecutive hyphens (`--`).

Using a named `targetPort` resolves the port name per Pod to each container's `containerPort`, so a rollout can change the container port without editing the Service ([Service: Defining a Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#defining-a-service)):

```yaml
# In the Deployment's Pod template
ports:
- name: http              # Container port name (1-15 chars, no "--")
  containerPort: 8080
---
# In the Service
ports:
- name: web
  port: 80
  targetPort: http        # Resolved per Pod to that Pod's "http" containerPort
```

### Label Selector Matching

A Service selector matches Pods in the **same namespace** carrying **every** key-value pair in `spec.selector` ([Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)). Extra Pod labels are allowed, but any missing or mismatched label excludes the Pod. The API server accepts a Service matching zero Pods; the mismatch appears in EndpointSlices as `<unset>`.

### DNS Discovery and Environment Variables

Cluster DNS (CoreDNS) creates an `A`/`AAAA` or `CNAME` record at `<service>.<namespace>.svc.<cluster-domain>` ([DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#services)). A Pod's default `/etc/resolv.conf` puts `<namespace>.svc.cluster.local` first in its search list with `options ndots:5` ([DNS: Namespaces of Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#namespaces-of-services)):

- Same namespace: `http://SERVICE_NAME`
- Another namespace: `http://SERVICE_NAME.NAMESPACE`
- Absolute FQDN (skips `ndots:5` search suffixes because the name without a trailing dot has only four dots): `http://SERVICE_NAME.NAMESPACE.svc.cluster.local.`

Kubernetes also injects `<NAME>_SERVICE_HOST` and `<NAME>_SERVICE_PORT` environment variables into containers when `spec.enableServiceLinks` is `true` (the default), populated only from same-namespace Services already known to the kubelet when the container starts ([Service: Environment variables](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#environment-variables), [`kubelet_pods.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go)). (`KUBERNETES_SERVICE_HOST` and `KUBERNETES_SERVICE_PORT` for `default/kubernetes` are always injected, even with `enableServiceLinks: false`.) Prefer DNS so Pods do not depend on creation order.

## EndpointSlices, Traffic Policy, and kube-proxy Behavior

### Inspecting Services and EndpointSlices

EndpointSlices are the current, scalable backend API ([EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/)). Controller-managed Pod endpoints normally include three boolean conditions — `ready`, `serving`, and `terminating` — whereas manual endpoints can omit them: omitted `ready` is interpreted as `true`, omitted `serving` defers to `ready`, and omitted `terminating` means `false` ([EndpointSlice v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/discovery/endpoint-slice-v1/)).

In Kubernetes 1.37, `kubectl describe endpointslices` displays `Ready` (along with `Addresses`, `TargetRef`, `NodeName`, and `Zone`) but omits `Serving` and `Terminating`; inspect `-o yaml` whenever you need all three conditions ([`describe.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/describe/describe.go)). <!-- exam-version-literal: historical 1.37 -->

```bash
# Inspect EndpointSlices for a Service
kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME
# Show all endpoint conditions (ready, serving, terminating) and nodeName
kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME -o yaml
```

The legacy `v1 Endpoints` API has been deprecated since Kubernetes 1.33 ([Service: Endpoints (deprecated)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#endpoints)). It is still served (printing a deprecation warning), but it cannot represent dual-stack Services, lacks `trafficDistribution` metadata, and truncates above 1,000 endpoints (`endpoints.kubernetes.io/over-capacity: truncated`). Read EndpointSlices first. <!-- exam-version-literal: historical 1.33 -->

### Selectorless Services and Custom EndpointSlices

To put a stable Kubernetes Service name in front of fixed external IP addresses (such as a legacy database), create a Service **without** `spec.selector` and maintain your own `EndpointSlice` linked via `kubernetes.io/service-name` ([Service: Services without selectors](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#services-without-selectors)):

```yaml
apiVersion: v1
kind: Service
metadata:
  name: external-service
spec:
  ports:
  - name: http
    port: 80
    targetPort: 80
---
apiVersion: discovery.k8s.io/v1
kind: EndpointSlice
metadata:
  name: external-service-1
  labels:
    kubernetes.io/service-name: external-service  # Links this slice to the Service
addressType: IPv4
ports:
- name: http                                      # Must match the Service port name
  protocol: TCP
  port: 80
endpoints:
- addresses: ["192.168.1.100"]
- addresses: ["192.168.1.101"]
```

Manual EndpointSlice addresses must not be loopback (`127.0.0.0/8`), link-local (`169.254.0.0/16`), or ClusterIPs of other Services, and `kubectl port-forward service/external-service ...` fails because the API server cannot proxy to non-Pod endpoints ([Service: Services without selectors](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#services-without-selectors)). You own updating manual slices when external IPs change.

Avoid `spec.externalIPs`, which has been deprecated since Kubernetes 1.36 and returns an API warning; use a `LoadBalancer` controller or Gateway API instead ([Service: External IPs](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#external-ips), [`warnings.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/api/service/warnings.go)). <!-- exam-version-literal: historical 1.36 -->

### Traffic Policies: `externalTrafficPolicy` and `internalTrafficPolicy`

Traffic policy fields decide whether a node may forward traffic to endpoints on other nodes ([Virtual IPs: Traffic policies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#traffic-policies)):

- **`externalTrafficPolicy`** (on `NodePort` and `LoadBalancer` Services) defaults to **`Cluster`**: any node accepts external traffic and may forward it across nodes, applying source NAT (**SNAT**) so the backend Pod sees a node IP ([Using Source IP](https://v1-37.docs.kubernetes.io/docs/tutorials/services/source-ip/)). Setting **`Local`** skips the extra hop and preserves the source IP arriving at the node by forwarding only to local endpoints (ready ones, or serving-and-terminating ones when none is ready). Note that an upstream proxy load balancer still replaces the original client IP before packets reach the node ([Using Source IP: LoadBalancer](https://v1-37.docs.kubernetes.io/docs/tutorials/services/source-ip/#source-ip-for-services-with-type-loadbalancer)). In iptables and nftables modes, a node with no local endpoint drops external traffic while another node still has a usable endpoint.
- **`healthCheckNodePort` (`LoadBalancer` + `Local` only)**: Kubernetes allocates `spec.healthCheckNodePort` only on `LoadBalancer` Services with `externalTrafficPolicy: Local` ([Service v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/#ServiceSpec)). kube-proxy answers HTTP `200` when healthy with a local ready endpoint and `503` otherwise so the external load balancer avoids empty nodes ([`service_health.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/healthcheck/service_health.go)).
- **Local-Pod NodePort exception**: in iptables mode (with a local traffic detector), traffic from a Pod to its own node's NodePort is short-circuited to cluster endpoints, bypassing `externalTrafficPolicy: Local` ([iptables proxier (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go)). Test `externalTrafficPolicy: Local` from an external client.
- **`internalTrafficPolicy`** (on `ClusterIP`, `NodePort`, and `LoadBalancer` Services) defaults to **`Cluster`**. Setting **`Local`** restricts traffic sent to the Service's **ClusterIP** to endpoints on the client's own node: in iptables and nftables modes, a node with no local endpoint drops ClusterIP traffic while another node still has a usable endpoint, whereas in iptables mode a Service with no usable endpoints anywhere rejects traffic ([Virtual IPs: Internal traffic policy](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#internal-traffic-policy), [iptables proxier (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go)).

### Session Affinity

By default, `spec.sessionAffinity` is `None`. Setting `sessionAffinity: ClientIP` routes connections from the same client IP to the same Pod for `timeoutSeconds` (default `10800`, 3 hours; range `1–86400`) ([Virtual IPs: Session affinity](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#session-affinity), [Service defaults (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go)).

```yaml
apiVersion: v1
kind: Service
metadata:
  name: sticky-service
spec:
  selector:
    app: web
  sessionAffinity: ClientIP
  sessionAffinityConfig:
    clientIP:
      timeoutSeconds: 10800      # Default 10800 (3h); allowed 1..86400
  ports:
  - port: 80
```

Session affinity is a routing preference, not durable state: deleting the Pod remaps clients, and users behind one NAT gateway share one IP. Store durable session or auth state in an external datastore.

### Topology Preference: `spec.trafficDistribution`

Unlike `Local` policies, `spec.trafficDistribution` is a **preference with fallback** ([Virtual IPs: Traffic distribution](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#traffic-distribution)):

| Value | Preferred Backends | Fallback When None Available |
|---|---|---|
| `PreferSameNode` | Ready endpoints on the client's node | Same zone, then the whole cluster |
| `PreferSameZone` | Ready endpoints in the client's zone | The whole cluster |
| `PreferClose` (deprecated) | Alias for `PreferSameZone` (emits API warning) | The whole cluster |
| unset | All ready endpoints cluster-wide | Not applicable |

A strict `Local` traffic policy takes precedence over `trafficDistribution` for that traffic direction, and an existing `service.kubernetes.io/topology-mode: Auto` annotation also takes precedence ([Comparison with topology-mode](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#comparison-with-service-kubernetes-io-topology-mode-auto)). Because `trafficDistribution` sends all local traffic to local endpoints whenever any exist, ensure local capacity can handle local load.

```yaml
apiVersion: v1
kind: Service
metadata:
  name: latency-sensitive
spec:
  selector:
    app: cache
  ports:
  - port: 6379
  trafficDistribution: PreferSameNode
```

**Pause and predict:** you set `externalTrafficPolicy: Local` on a NodePort Service and an external client hits a node running no local backend Pod. What should you inspect before blaming DNS?

<details>
<summary>Check your prediction</summary>

DNS may resolve and the NodePort may be open, but in iptables and nftables modes `externalTrafficPolicy: Local` drops external traffic on any node without a local ready (or serving-and-terminating) endpoint while another node has endpoints, causing a timeout ([Virtual IPs: external traffic policy](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#external-traffic-policy)). Inspect Pod placement, EndpointSlice YAML (`ready`, `serving`, `terminating`, and `nodeName`), and `externalTrafficPolicy`.

</details>

### Troubleshooting and kube-proxy Evidence

When a Service fails, eliminate one layer at a time: Service contract and selector, EndpointSlices, DNS and HTTP from the client, backend Pod socket, and node kube-proxy rules last.

```mermaid
flowchart TD
    Start["Service Not Working?"] --> Svc{"kubectl describe svc"}
    Svc -->|Check TYPE, IP, PORT, targetPort| EP{"kubectl get endpointslices"}
    EP -->|No addresses?| Empty["Check selector vs Pod labels,\nnamespace, Pod readiness,\nor manual slices"]
    EP -->|Addresses present?| Present["Check endpoint conditions (-o yaml),\ntargetPort, NetworkPolicy,\nand Pod health"]
    Start --> TST["Test DNS & HTTP from\naffected client Pod"]
```

| Symptom | Likely Cause | Next Check / Fix |
|---|---|---|
| No endpoints, immediate `Connection refused` | Selector mismatch (for example `kubectl create service` writing `app=<name>`), wrong namespace, or unready Pods; iptables installs a `REJECT` rule (`has no endpoints`) | Compare `spec.selector`, `kubectl get pods --show-labels`, namespace, and readiness probes |
| `Connection refused` with ready endpoints | Container is not listening on `targetPort` | Compare `describe svc` `TargetPort` with the container's listening socket |
| Timeout | Hung Pod, NetworkPolicy drop, or `Local` traffic policy on a node with no local endpoint while another node has endpoints | Check Pod logs, NetworkPolicies, and `internalTrafficPolicy`/`externalTrafficPolicy` |
| NodePort unreachable from outside | Host firewall/security group, `nftables` primary-address default (`nodePortAddresses`), or `externalTrafficPolicy: Local` on an empty node | Verify firewall rules, node IP, `nodePortAddresses`, and local endpoints |
| ClusterIP unreachable from outside | ClusterIP is internal-only by design | Use `NodePort`, `LoadBalancer`, Ingress, or Gateway API |
| Cross-namespace short name fails | DNS searches the caller's namespace first | Use `<service>.<namespace>` or `<service>.<namespace>.svc.cluster.local.` |

Read-only checks:

```bash
kubectl get svc,endpointslices
kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME -o yaml
kubectl get pods --selector=LABEL_KEY=LABEL_VALUE --show-labels
kubectl exec POD_NAME -n NAMESPACE -- ss -tln
```

> **Safety warning for active diagnostic commands:** Unlike `get`/`describe`/`exec`, `kubectl run` creates a Pod in the target namespace (never give it labels matched by a live Service selector, or live traffic can route to it) ([kubectl run](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_run/)), and `kubectl debug` permanently adds an ephemeral container to `spec.ephemeralContainers` until the Pod is recreated ([Ephemeral Containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/ephemeral-containers/)). Do not use `kubectl debug --copy-to` on a live backend: the copy runs in a separate network namespace and clones the Pod's volumes, containers, and init containers by default, risking concurrent writes to shared persistent storage ([`debug.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/debug/debug.go), [Persistent Volumes: Access Modes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes)).

```bash
# Disposable test Pod (flags before "--")
kubectl run svc-test -n NAMESPACE --rm -i --image=busybox:1.36 --restart=Never -- \
  wget -qO- --timeout=3 http://SERVICE_NAME

# Attach an ephemeral debug container only when the image lacks ss/netstat
kubectl debug -i POD_NAME -n NAMESPACE --image=busybox:1.36 -- netstat -tln
```

For DNS checks with `nslookup`, append a trailing dot (for example `web.services-lab.svc.cluster.local.`) so the lookup is absolute and avoids search-list surprises.

Inspect kube-proxy rules on a node only after the Service, EndpointSlices, DNS, and Pod socket all look healthy ([iptables proxier (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go)):

```bash
# 1. Check kube-proxy mode (iptables, nftables, or deprecated ipvs)
kubectl -n kube-system get configmap kube-proxy -o yaml

# 2. On the node (for kind: docker exec -it NODE_NAME bash), inspect rules for SERVICE_IP:
sudo iptables-save | grep SERVICE_IP
# Normal Service jumps to KUBE-SVC-* (Cluster) or KUBE-SVL-* (Local), then KUBE-SEP-* (DNAT to Pod IP:targetPort)
# Zero endpoints anywhere -> filter table REJECT ("has no endpoints")
# Local policy, zero local endpoints (others exist) -> filter table DROP ("has no local endpoints")

# nftables mode (IPv4; use ip6 for IPv6):
sudo nft list table ip kube-proxy | grep SERVICE_IP

# Deprecated ipvs mode:
sudo ipvsadm -Ln -t SERVICE_IP:PORT
```

## Worked Example: Trace a Service Failure End to End

Walk the request path in seven fixed steps so each check rules out one layer before touching the next (replace uppercase placeholders with your values):

1. **Check the Service contract** (namespace, type, ClusterIP, selector, `port`, and `targetPort` — note that `kubectl get svc -o wide` omits `targetPort`, so use `describe` or `-o yaml` ([`printers.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go))):

```bash
kubectl describe svc SERVICE_NAME -n NAMESPACE
```

2. **Compare the Service selector with Pod labels** in the same namespace (substitute the selector printed above into `SELECTOR`, for example `app=web`):

```bash
kubectl get svc SERVICE_NAME -n NAMESPACE -o jsonpath='{.spec.selector}{"\n"}'
kubectl get pods -n NAMESPACE --show-labels
kubectl get pods -n NAMESPACE --selector=SELECTOR
```

3. **Inspect EndpointSlices** (`-o yaml` shows `ready`, `serving`, `terminating`, and `nodeName`):

```bash
kubectl get endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME -o yaml
```

4. **Test DNS and HTTP from the affected client Pod** (so NetworkPolicies and `Local` traffic policies match the real caller):

```bash
kubectl exec CLIENT_POD -n NAMESPACE -- nslookup SERVICE_NAME.NAMESPACE.svc.cluster.local.
kubectl exec CLIENT_POD -n NAMESPACE -- wget -qO- --timeout=3 http://SERVICE_NAME
```

5. **Verify the listening socket on the specific failing backend Pod** (`POD_NAME` from the failing EndpointSlice `targetRef.name`, not an arbitrary Pod from a broad label selector). Check declared ports and in-container tools first; use `kubectl debug` only if the image has no socket tool and you follow the safety warning above:

```bash
kubectl get pod POD_NAME -n NAMESPACE -o jsonpath='{.spec.containers[*].ports}{"\n"}'
kubectl exec POD_NAME -n NAMESPACE -- ss -tln
```

6. **Inspect node kube-proxy rules** if every API object and Pod socket is healthy (`iptables-save`, `nft list table ip kube-proxy`, or `ipvsadm -Ln` as shown above).

7. **Check the external entry layer** for `NodePort` and `LoadBalancer` Services (node port, firewall, `.status.loadBalancer.ingress`, and `externalTrafficPolicy`):

```bash
kubectl get svc SERVICE_NAME -n NAMESPACE \
  -o jsonpath='{.spec.type}{" nodePort="}{.spec.ports[0].nodePort}{" extPolicy="}{.spec.externalTrafficPolicy}{" ingress="}{.status.loadBalancer.ingress}{"\n"}'
```

## Decision Framework

Work backward from the caller to pick the simplest Service type and routing option:

```text
Need to expose a workload?
    │
    ├── Only Pods inside the cluster call it?
    │       └── ClusterIP + Service DNS.
    │
    ├── Clients need individual Pod IPs (StatefulSet, peer discovery)?
    │       └── Headless Service (clusterIP: None).
    │
    ├── DNS alias to an external hostname?
    │       └── ExternalName (never a raw IPv4 string).
    │
    ├── Stable Service name in front of fixed external IPs?
    │       └── Selectorless Service + manual EndpointSlices.
    │
    ├── Quick external access or exam-specified node port?
    │       └── NodePort (check node firewalls and nodePortAddresses).
    │
    └── Production external access?
            └── LoadBalancer for TCP/UDP, or Ingress / Gateway API for HTTP routing.
```

Key routing trade-offs:

- **Need locality without dropping traffic?** Use `trafficDistribution: PreferSameNode` or `PreferSameZone` (falls back cluster-wide), not `internalTrafficPolicy: Local` (drops traffic on nodes without a local endpoint while endpoints exist elsewhere).
- **Need source IP preservation on external traffic?** Use `externalTrafficPolicy: Local` with planned Pod placement, load-balancer health checks (`healthCheckNodePort` on `LoadBalancer`), and a pass-through (non-proxying) load balancer.

## Quiz

<details>
<summary>1. A developer has a Service with <code>port: 80</code> and <code>targetPort: 8080</code>, but their app container listens on port 80. Users report connection refused when hitting the Service. What went wrong and how would you fix it?</summary>

The Service accepts connections on port `80` and forwards them to port `8080` on each selected Pod. Because the container listens on port `80`, nothing accepts connections on `8080`, so the Pod refuses connections even though DNS and EndpointSlices are healthy ([Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)). Change `targetPort` to `80` (or the container's named port), or update the application to listen on `8080`.

</details>

<details>
<summary>2. You deploy a microservice and create a Service for it, but <code>kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME</code> shows <code>&lt;unset&gt;</code> while the Pods are <code>1/1 READY</code>. Walk through your debugging process.</summary>

Ready Pods with an empty EndpointSlice usually mean the Service selector does not match the Pods in the same namespace. Compare `kubectl get svc SERVICE_NAME -o jsonpath='{.spec.selector}{"\n"}'` with `kubectl get pods --show-labels`, and verify both live in the same namespace ([Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)). If you created the Service with `kubectl create service`, its selector is `app=<service name>`. Repair the selector with `kubectl set selector` and confirm Pod IPs appear in the EndpointSlice.

</details>

<details>
<summary>3. A frontend was created as a ClusterIP Service, but external users cannot reach it. What is wrong and what are the options?</summary>

`ClusterIP` is internal-only by design ([Service: Service types](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#publishing-services-service-types)). For external access, `NodePort` opens a high port (`30000–32767` by default) on every node; `LoadBalancer` asks a cloud or cluster controller for an external load balancer; and Ingress or Gateway API provides HTTP host and path routing in front of Services without giving every workload its own external load balancer.

</details>

<details>
<summary>4. During a CKA task, you must expose <code>payment-api</code> as a NodePort Service on port 80, target container port 3000, and NodePort 30100. What happens if you omit <code>targetPort</code>?</summary>

If you omit `targetPort`, Kubernetes defaults it to `port` (`80`), forwarding traffic to port `80` instead of `3000`, which causes connection refused ([Service defaults (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go)). Set `port: 80`, `targetPort: 3000`, and `nodePort: 30100` (via YAML, `kubectl expose ... --overrides`, or patching after `expose`).

</details>

<details>
<summary>5. A Pod in namespace <code>frontend</code> can reach <code>api.backend</code>, but <code>api</code> fails. Explain why, and how to write an absolute DNS name that skips search-path expansion.</summary>

A Pod's `/etc/resolv.conf` puts its own namespace first in the search list (`frontend.svc.cluster.local`), so the resolver first tries `api.frontend.svc.cluster.local` and does not infer the `backend` namespace ([DNS: Namespaces of Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#namespaces-of-services)). Writing `api.backend` targets `api.backend.svc.cluster.local`. Because Pod resolvers default to `options ndots:5`, even `api.backend.svc.cluster.local` (4 dots) tries search suffixes first; add a trailing dot (`api.backend.svc.cluster.local.`) for an absolute query.

</details>

<details>
<summary>6. Your team enables <code>externalTrafficPolicy: Local</code> on a NodePort Service, and external clients hitting some node IPs time out. What should you inspect before changing DNS?</summary>

With `externalTrafficPolicy: Local` in iptables and nftables modes, a node forwards external traffic only to its own local endpoints (ready ones, or serving-and-terminating ones when none is ready) and drops traffic on nodes with neither while another node still has a usable endpoint ([Virtual IPs: external traffic policy](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#external-traffic-policy)). Inspect Pod placement, EndpointSlice YAML (`ready`, `serving`, `terminating`, and `nodeName`), and `externalTrafficPolicy`. (Note: `healthCheckNodePort` applies only to `LoadBalancer` Services with `externalTrafficPolicy: Local`, not `NodePort` ([Service v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/#ServiceSpec)).)

</details>

<details>
<summary>7. A cache Service sets <code>trafficDistribution: PreferSameNode</code> on Kubernetes {{exam-version cka}}, yet clients still sometimes reach remote Pods. Is it broken?</summary>

Not necessarily. `PreferSameNode` prefers ready endpoints on the client's node and falls back to the same zone and then cluster-wide when no local ready endpoint exists ([Virtual IPs: Traffic distribution](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#traffic-distribution)). If a ready local Pod *does* exist and traffic still goes remote, check for a `service.kubernetes.io/topology-mode: Auto` annotation, which takes precedence over `trafficDistribution` ([Comparison with topology-mode](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#comparison-with-service-kubernetes-io-topology-mode-auto)). If strict node-local routing is required, use `internalTrafficPolicy: Local` alongside a DaemonSet covering the client nodes (topology spread constraints alone do not guarantee a Pod on every node) ([DaemonSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/daemonset/), [Topology Spread Constraints](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/topology-spread-constraints/#known-limitations)).

</details>

<details>
<summary>8. Every Service, selector, EndpointSlice, DNS lookup, and Pod socket looks healthy, but ClusterIP traffic times out on one node. How do you check kube-proxy evidence across iptables, nftables, and deprecated IPVS modes?</summary>

Confirm kube-proxy's mode first (`kubectl -n kube-system get configmap kube-proxy -o yaml`). In `iptables` mode, search `iptables-save` for the ClusterIP, follow the jump (`KUBE-SVC-*` for `Cluster`, `KUBE-SVL-*` for `Local`) to `KUBE-SEP-*` DNAT rules, and check the `filter` table for `REJECT` (`has no endpoints`) or `DROP` (`has no local endpoints`) ([iptables proxier (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go)). In `nftables` mode, inspect `nft list table ip kube-proxy` (IPv4) or `ip6` (IPv6) ([nftables proxier (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/nftables/proxier.go)). In deprecated `ipvs` mode, inspect `ipvsadm -Ln`.

</details>

## Hands-On Exercise

In this exercise you build every Service type from this module against a small `nginx:1.30` workload (using `busybox:1.36` for `wget` and `nslookup`), break a selector and repair it in place, and watch `internalTrafficPolicy: Local` drop traffic on a node with no local Pod.

### Setup

You need Docker, `kind` v0.33.0, and `kubectl` 1.36–1.38 ([Version Skew Policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl)). <!-- exam-version-literal: example 1.36 1.38 --> Create a two-node practice cluster (`control-plane` and `worker`) with its own kubeconfig so your existing clusters stay untouched. In another terminal, run the export line first.

```bash
kind get clusters            # kubedojo-cka31 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-cka31.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-cka31 \
  --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 \
  --wait 2m --config - <<'EOF'
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
- role: control-plane
- role: worker
EOF
kubectl get nodes
kubectl create namespace services-lab
kubectl config set-context --current --namespace=services-lab
```

Expect `kubedojo-cka31-control-plane` and `kubedojo-cka31-worker` both `Ready` on `v1.37.0`, `namespace/services-lab created`, and the current context switched to `services-lab`. Because this cluster has a worker node, kind keeps the default `NoSchedule` taint on the control-plane node ([kind kubeadm init (`v0.33.0`)](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/create/actions/kubeadminit/init.go)).

### Task 1: Expose a Workload as `ClusterIP` With a Named `targetPort`

**Goal**: Create Deployment `web` (2 replicas of `nginx:1.30`, label `app=web`, container port `80` named `http`), expose it as ClusterIP Service `web` on port `80` targeting named port `http`, and start client Pod `client` (`busybox:1.36`, `sleep 3600`). Because of the control-plane taint, `web` and `client` land on `kubedojo-cka31-worker`.

<details>
<summary>Hint</summary>

Declare `ports: [{name: http, containerPort: 80}]` on the container, then expose it with `kubectl expose deployment web --port=80 --target-port=http`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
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
EOF
kubectl expose deployment web --port=80 --target-port=http
kubectl run client --image=busybox:1.36 -- sleep 3600
kubectl rollout status deployment/web --timeout=2m
kubectl wait --for=condition=Ready pod/client --timeout=2m
```

</details>

**Check**:

```bash
kubectl get deploy,pods -o wide
kubectl describe svc web
kubectl exec client -- wget -qO- --timeout=3 http://web
```

Shows `deployment.apps/web` at `2/2` (`nginx:1.30`) with both `web` Pods and `client` on `kubedojo-cka31-worker`, `Type: ClusterIP` with `TargetPort: http/TCP` and two `:80` endpoints, and `<title>Welcome to nginx!</title>`. A wrong result shows `TargetPort: 80/TCP` instead of `http/TCP`, empty endpoints, or a failed `wget`.

### Task 2: Break a Selector With `kubectl create service`, Then Repair It

**Goal (Part A — Break and Observe)**: Create ClusterIP Service `web-broken` on port `80:80` with `kubectl create service clusterip web-broken --tcp=80:80` and see why requests fail immediately with `Connection refused`. Note its `CLUSTER-IP`.

<details>
<summary>Hint</summary>

`kubectl create service` writes `app=web-broken` as its selector instead of reading `deployment/web`.

</details>

<details>
<summary>Solution (Part A)</summary>

```bash
kubectl create service clusterip web-broken --tcp=80:80
```

</details>

**Check (Part A)**:

```bash
kubectl get svc web-broken -o wide
kubectl get endpointslices -l kubernetes.io/service-name=web-broken
kubectl exec client -- wget -qO- --timeout=3 http://web-broken
```

Shows `SELECTOR` `app=web-broken`, `ENDPOINTS` `<unset>`, and `wget` failing immediately with `Connection refused` (iptables rejects traffic for a Service with no endpoints). A wrong result shows `app=web` or prints the nginx page before you repair the selector.

**Goal (Part B — Repair in Place)**: Update `web-broken`'s selector to `app=web` in place without deleting the Service.

<details>
<summary>Hint</summary>

Use `kubectl set selector service web-broken app=web`.

</details>

<details>
<summary>Solution (Part B)</summary>

```bash
kubectl set selector service web-broken app=web
```

</details>

**Check (Part B)**:

```bash
kubectl get svc web-broken -o wide
kubectl get endpointslices -l kubernetes.io/service-name=web-broken
kubectl exec client -- wget -qO- --timeout=3 http://web-broken
```

Shows `SELECTOR` `app=web`, the same `CLUSTER-IP` as Part A, two Pod IPs on port `80` in `ENDPOINTS`, and `<title>Welcome to nginx!</title>`. A wrong result still shows `<unset>` and `Connection refused`, or a new `CLUSTER-IP` if the Service was recreated.

### Task 3: Expose a `NodePort` — Automatic Band, Then Fixed Port

**Goal (Part A — Automatic NodePort)**: Expose Deployment `web` as `NodePort` Service `web-np` (`port: 80`, `targetPort: http`) without specifying `nodePort`, so Kubernetes allocates from the dynamic band (`30086–32767`).

<details>
<summary>Hint</summary>

Use `kubectl expose deployment web --type=NodePort --name=web-np --port=80 --target-port=http`.

</details>

<details>
<summary>Solution (Part A)</summary>

```bash
kubectl expose deployment web --type=NodePort --name=web-np --port=80 --target-port=http
```

</details>

**Check (Part A)**:

```bash
kubectl describe svc web-np
```

Shows `Type: NodePort`, port `80/TCP` (named or unnamed), `TargetPort: http/TCP`, a `NodePort` in `30086–32767`, and two `:80` endpoints. A wrong result shows `Type: ClusterIP`, `TargetPort: 80/TCP`, or a port in the static band `30000–30085`.

**Goal (Part B — Fixed NodePort in Place)**: Patch `web-np` in place to `nodePort: 30080` (static band) and reach nginx via the control-plane node's IP on port `30080` even though no `web` Pods run there.

<details>
<summary>Hint</summary>

`kubectl expose` has no `--node-port` flag. Patch `/spec/ports/0/nodePort` to `30080` with `kubectl patch svc web-np --type=json`.

</details>

<details>
<summary>Solution (Part B)</summary>

```bash
kubectl patch svc web-np --type=json -p '[{"op":"replace","path":"/spec/ports/0/nodePort","value":30080}]'
```

</details>

**Check (Part B)**: (We test from `client` inside the cluster because Docker Desktop on macOS and Windows does not route kind container IPs to the host.)

```bash
kubectl get svc web-np
kubectl get nodes -o wide
kubectl exec client -- wget -qO- --timeout=3 "http://$(kubectl get node kubedojo-cka31-control-plane -o jsonpath='{.status.addresses[?(@.type=="InternalIP")].address}'):30080"
```

Shows `80:30080/TCP`, two distinct node IPs, and `<title>Welcome to nginx!</title>` through the control-plane IP because `externalTrafficPolicy` defaults to `Cluster`. A wrong result still shows the dynamic port or fails `wget`.

### Task 4: DNS Without a ClusterIP — Headless and `ExternalName`

**Goal (Part A — Headless Service)**: Expose Deployment `web` as headless Service `web-headless` (`clusterIP: None`, `port: 80`, `targetPort: http`) and compare its DNS answer with the `web` Pod IPs.

<details>
<summary>Hint</summary>

Pass `--cluster-ip=None` to `kubectl expose deployment web`.

</details>

<details>
<summary>Solution (Part A)</summary>

```bash
kubectl expose deployment web --name=web-headless --cluster-ip=None --port=80 --target-port=http
```

</details>

**Check (Part A)**: (DNS publishes asynchronously after EndpointSlices update; if `nslookup` returns an incomplete answer immediately, run it again after a second.)

```bash
kubectl get svc web-headless
kubectl get pods -l app=web -o wide
kubectl exec client -- nslookup web-headless.services-lab.svc.cluster.local.
```

Shows `CLUSTER-IP` `None`, and `nslookup` lists **both** `web` Pod IPs from `kubectl get pods -l app=web -o wide` (in either order) instead of a virtual IP. A wrong result shows a `10.96.x.y` IP or misses one of the Pod IPs.

**Goal (Part B — `ExternalName` DNS Alias)**: Create `ExternalName` Service `web-alias` pointing to `web.services-lab.svc.cluster.local` (an in-cluster FQDN so the check works offline) and observe the `CNAME` record with zero EndpointSlices.

<details>
<summary>Hint</summary>

Use `kubectl create service externalname web-alias --external-name=web.services-lab.svc.cluster.local`.

</details>

<details>
<summary>Solution (Part B)</summary>

```bash
kubectl create service externalname web-alias --external-name=web.services-lab.svc.cluster.local
```

</details>

**Check (Part B)**: (Retry `nslookup` after a second if DNS has not caught up yet.)

```bash
kubectl get svc web-alias
kubectl get endpointslices -l kubernetes.io/service-name=web-alias
kubectl exec client -- nslookup web-alias.services-lab.svc.cluster.local.
```

Shows `TYPE` `ExternalName` with `EXTERNAL-IP` `web.services-lab.svc.cluster.local`, `No resources found in services-lab namespace.` for EndpointSlices, and `canonical name = web.services-lab.svc.cluster.local`. A wrong result shows a ClusterIP or lacks the `canonical name` line.

### Task 5: Observe `internalTrafficPolicy: Local`, Then Restore `Cluster`

**Goal (Part A — Enforce `Local`)**: Start client Pod `client-cp` (`busybox:1.36`, `sleep 3600`) on `kubedojo-cka31-control-plane` (where no `web` Pods run), patch Service `web` to `internalTrafficPolicy: Local`, and predict which client succeeds (`client` on the worker vs `client-cp` on the control-plane) and how the other fails.

<details>
<summary>Hint</summary>

Pin `client-cp` with `nodeSelector: {"kubernetes.io/hostname": "kubedojo-cka31-control-plane"}` and a toleration for `node-role.kubernetes.io/control-plane:NoSchedule`, then patch `{"spec":{"internalTrafficPolicy":"Local"}}` on `svc/web`.

</details>

<details>
<summary>Solution (Part A)</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: client-cp
spec:
  nodeSelector:
    kubernetes.io/hostname: kubedojo-cka31-control-plane
  tolerations:
  - key: node-role.kubernetes.io/control-plane
    operator: Exists
    effect: NoSchedule
  containers:
  - name: busybox
    image: busybox:1.36
    command: ["sleep", "3600"]
EOF
kubectl wait --for=condition=Ready pod/client-cp --timeout=2m
kubectl patch svc web -p '{"spec":{"internalTrafficPolicy":"Local"}}'
```

</details>

**Check (Part A)**:

```bash
kubectl get svc web -o jsonpath='{.spec.internalTrafficPolicy}{"\n"}'
kubectl exec client -- wget -qO- --timeout=3 http://web
kubectl exec client-cp -- wget -qO- --timeout=3 http://web
```

Shows `Local`, `client` prints `<title>Welcome to nginx!</title>`, and `client-cp` fails with `wget: download timed out` (not `Connection refused`) because kube-proxy drops ClusterIP traffic on a node with no local endpoint while another node has endpoints. A wrong result prints `Cluster`, succeeds from `client-cp`, or fails with `Connection refused`.

**Goal (Part B — Restore `Cluster`)**: Patch Service `web` back to `internalTrafficPolicy: Cluster`.

<details>
<summary>Hint</summary>

Use `kubectl patch svc web -p '{"spec":{"internalTrafficPolicy":"Cluster"}}'`.

</details>

<details>
<summary>Solution (Part B)</summary>

```bash
kubectl patch svc web -p '{"spec":{"internalTrafficPolicy":"Cluster"}}'
```

</details>

**Check (Part B)**:

```bash
kubectl get svc web -o jsonpath='{.spec.internalTrafficPolicy}{"\n"}'
kubectl exec client-cp -- wget -qO- --timeout=3 http://web
```

Shows `Cluster` and `<title>Welcome to nginx!</title>` from `client-cp`. A wrong result still shows `Local` or times out.

### Challenge: Scale, Switch Type in Place, and Inspect `LoadBalancer`

**Goal (Part A — 3-Replica `ClusterIP`)**: Create Deployment `challenge-app` (`nginx:1.30`, 3 replicas, container port `80`) and expose it as ClusterIP Service `challenge-app` on port `80`. Note its `CLUSTER-IP` and `UID`.

<details>
<summary>Hint</summary>

Use `kubectl create deployment challenge-app --image=nginx:1.30 --replicas=3 --port=80` and `kubectl expose deployment challenge-app --port=80`.

</details>

<details>
<summary>Solution (Part A)</summary>

```bash
kubectl create deployment challenge-app --image=nginx:1.30 --replicas=3 --port=80
kubectl expose deployment challenge-app --port=80
kubectl rollout status deployment/challenge-app --timeout=2m
```

</details>

**Check (Part A)**:

```bash
kubectl get deploy challenge-app -o custom-columns='NAME:.metadata.name,READY:.status.readyReplicas,IMAGE:.spec.template.spec.containers[0].image,PORT:.spec.template.spec.containers[0].ports[0].containerPort'
kubectl get svc challenge-app -o custom-columns='NAME:.metadata.name,TYPE:.spec.type,CLUSTER-IP:.spec.clusterIP,PORT:.spec.ports[0].port,TARGET:.spec.ports[0].targetPort,UID:.metadata.uid'
kubectl get endpointslices -l kubernetes.io/service-name=challenge-app
```

Shows `READY` `3`, `IMAGE` `nginx:1.30`, `PORT` `80`, `TYPE` `ClusterIP` on `80 -> 80`, and three Pod IPs in `ENDPOINTS`. A wrong result shows a different image, missing container port, fewer than three endpoints, or `NodePort` already.

**Goal (Part B — Scale to 5 and Switch to `NodePort` in Place)**: Scale `deployment/challenge-app` to 5 replicas and patch Service `challenge-app` in place to `type: NodePort`, keeping the `CLUSTER-IP` and `UID` from Part A.

<details>
<summary>Hint</summary>

Use `kubectl scale deployment challenge-app --replicas=5` and `kubectl patch svc challenge-app -p '{"spec":{"type":"NodePort"}}'`.

</details>

<details>
<summary>Solution (Part B)</summary>

```bash
kubectl scale deployment challenge-app --replicas=5
kubectl patch svc challenge-app -p '{"spec":{"type":"NodePort"}}'
kubectl rollout status deployment/challenge-app --timeout=2m
```

</details>

**Check (Part B)**:

```bash
kubectl get deploy challenge-app -o custom-columns='NAME:.metadata.name,READY:.status.readyReplicas,IMAGE:.spec.template.spec.containers[0].image,PORT:.spec.template.spec.containers[0].ports[0].containerPort'
kubectl get svc challenge-app -o custom-columns='NAME:.metadata.name,TYPE:.spec.type,CLUSTER-IP:.spec.clusterIP,NODEPORT:.spec.ports[0].nodePort,UID:.metadata.uid'
kubectl get endpointslices -l kubernetes.io/service-name=challenge-app
```

Shows `READY` `5`, `TYPE` `NodePort` with a `NODEPORT` in `30000–32767`, the same `CLUSTER-IP` and `UID` as Part A, and five endpoints (`+ 2 more...` in the table summary). A wrong result still shows `3` replicas or `ClusterIP`, or prints a new `UID` because the Service was recreated.

**Goal (Part C — Switch to `LoadBalancer` Without a Controller)**: Patch `challenge-app` in place to `type: LoadBalancer` to observe the separation between in-cluster routing and external provisioning. This step assumes no external load-balancer controller (such as [Cloud Provider KIND](https://github.com/kubernetes-sigs/cloud-provider-kind/blob/main/README.md)) is running on your host; if one is active, `EXTERNAL-IP` will receive an assigned address instead of `<pending>`.

<details>
<summary>Hint</summary>

Use `kubectl patch svc challenge-app -p '{"spec":{"type":"LoadBalancer"}}'`.

</details>

<details>
<summary>Solution (Part C)</summary>

```bash
kubectl patch svc challenge-app -p '{"spec":{"type":"LoadBalancer"}}'
```

</details>

**Check (Part C)**:

```bash
kubectl get svc challenge-app
kubectl get svc challenge-app -o jsonpath='class={.spec.loadBalancerClass} ingress={.status.loadBalancer.ingress}{"\n"}'
kubectl exec client -- wget -qO- --timeout=3 http://challenge-app
```

Shows `TYPE` `LoadBalancer`, `EXTERNAL-IP` `<pending>` with empty `class=` and `ingress=` (unless a controller such as Cloud Provider KIND is running on your host), and `<title>Welcome to nginx!</title>` over the ClusterIP. A wrong result still shows `NodePort` or fails `wget`.

### Quick Check: Spot the Misconception

Decide whether each statement is true or false before opening the answer.

**1. The Service ClusterIP is one of the selected Pod IPs.**

<details>
<summary>Answer</summary>

False. Compare `.spec.clusterIP` with the addresses in EndpointSlices: the ClusterIP is a virtual IP from `ServiceCIDR`, while EndpointSlice addresses belong to the selected Pods ([Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)).

</details>

**2. Replacing Pods during a rollout changes the Service DNS name.**

<details>
<summary>Answer</summary>

False. The Service DNS name and ClusterIP stay stable while EndpointSlices track the replacement Pod IPs ([DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/)).

</details>

**Success Criteria**:

- [ ] You can create ClusterIP, NodePort, headless, ExternalName, and LoadBalancer Services and explain why each fits its caller.
- [ ] You can map Service `port` to a numbered or named `targetPort` without guessing which socket receives traffic.
- [ ] You can debug a Service with zero endpoints by comparing selectors, labels, namespaces, and readiness.
- [ ] You can explain why a Service with no usable endpoints anywhere is refused while a `Local` policy without a local endpoint (when endpoints exist elsewhere) times out.
- [ ] You can inspect EndpointSlices, ServiceCIDRs, and IPAddresses to isolate discovery, routing, and application faults.

### Cleanup

```bash
kind delete cluster --name kubedojo-cka31
rm -f "$HOME/kubedojo-cka31.yaml"
```

## Sources

Kubernetes behavior was checked on 2027-01-02 against the Kubernetes 1.37 documentation (`v1-37.docs.kubernetes.io`) and the `v1.37.0` source tag; kind behavior against kind `v0.33.0`. Shared facts align with [Module 5.6](../../part5-troubleshooting/module-5.6-services/), [Module 5.5](../../part5-troubleshooting/module-5.5-networking/), and [Module 1.1](../../part1-cluster-architecture/module-1.1-control-plane/). <!-- exam-version-literal: historical 1.37 -->

- [CKA Curriculum v1.37 (CNCF)](https://github.com/cncf/curriculum/blob/b3c8508b9f6cd0bcfa76c2e4b7cc9b6a2f109bec/CKA_Curriculum_v1.37.pdf) — "Use ClusterIP, NodePort, LoadBalancer service types and endpoints" (Services and Networking, 20%). <!-- exam-version-literal: example 1.37 -->
- [Service (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/) — Service types, defaults, `port`/`targetPort`, multi-port rules, selectorless Services, `v1 Endpoints` deprecation since 1.33, NodePort bands, LoadBalancer fields, ExternalName, headless Services, environment variables, and `externalIPs` deprecation since 1.36. <!-- exam-version-literal: historical 1.33 1.36 1.37 -->
- [Virtual IPs and Service Proxies (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/) — virtual IPs, Linux kube-proxy modes (`iptables`, `nftables`, deprecated `ipvs`), `ServiceCIDR`/`IPAddress`, session affinity, `externalTrafficPolicy`, `internalTrafficPolicy`, and `trafficDistribution` (`PreferSameNode`, `PreferSameZone`, deprecated `PreferClose`). <!-- exam-version-literal: example 1.37 -->
- [Service ClusterIP allocation (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/cluster-ip-allocation/) and [IPv4/IPv6 dual-stack (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dual-stack/) — ClusterIP bands, `ipFamilyPolicy`, `ipFamilies`, and `clusterIPs`. <!-- exam-version-literal: example 1.37 -->
- [EndpointSlices (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/) and [EndpointSlice v1 API (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/discovery/endpoint-slice-v1/) — conditions (`ready`, `serving`, `terminating`), optional condition defaults, and slice behavior. <!-- exam-version-literal: example 1.37 -->
- [DNS for Services and Pods (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/) — Service DNS records, headless records, ExternalName CNAMEs, and `ndots:5`. <!-- exam-version-literal: example 1.37 -->
- [Using Source IP (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/tutorials/services/source-ip/) — SNAT under `Cluster`, source IP preservation under `Local`, proxy load-balancer caveats, and `healthCheckNodePort`. <!-- exam-version-literal: example 1.37 -->
- [Feature Gates (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/) — `NFTablesProxyMode` GA since 1.33. <!-- exam-version-literal: historical 1.33 1.37 -->
- [Ephemeral Containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/ephemeral-containers/), [Persistent Volumes: Access Modes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes), [DaemonSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/daemonset/), [ReplicaSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/), [kube-scheduler](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/), and [Topology Spread Constraints](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/topology-spread-constraints/) (Kubernetes v1.37). <!-- exam-version-literal: example 1.37 -->
- [Service v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/), [ServiceCIDR v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/networking/service-cidr-v1/), [kubectl expose](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_expose/), [kubectl run](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_run/), and [Version Skew Policy: kubectl](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl) (Kubernetes v1.37). <!-- exam-version-literal: example 1.37 -->
- [Ingress (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/) and [Gateway API](https://gateway-api.sigs.k8s.io/). <!-- exam-version-literal: example 1.37 -->
- Kubernetes `v1.37.0` source: [Service defaults](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go), [apimachinery validation](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apimachinery/pkg/util/validation/validation.go), [Service warnings](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/api/service/warnings.go), [headless+selectorless policy](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/service/storage/alloc.go), [portallocator](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/service/portallocator/allocator.go), [printers](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go), [kubelet service env vars](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go), [kube-proxy Linux startup](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-proxy/app/server_linux.go), [kubeadm kube-proxy defaults](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/componentconfigs/kubeproxy.go), [service health check](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/healthcheck/service_health.go), [iptables proxier](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go), [nftables proxier](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/nftables/proxier.go), [EndpointSlice controller](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/endpointslice/endpointslice_controller.go), [kubectl expose](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/expose/expose.go), [selector introspection](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/mapbasedselectorforobject.go), [kubectl create service](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_service.go), [kubectl debug](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/debug/debug.go), and [kubectl describe](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/describe/describe.go).
- kind `v0.33.0` and load balancing: [defaults](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/apis/config/v1alpha4/default.go), [kubeadm init](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/create/actions/kubeadminit/init.go), [kind LoadBalancer docs](https://kind.sigs.k8s.io/docs/user/loadbalancer/), and [Cloud Provider KIND](https://github.com/kubernetes-sigs/cloud-provider-kind/blob/main/README.md).

## Next Module

[Module 3.2: Endpoints & EndpointSlices](../module-3.2-endpoints/) — Explore how Kubernetes scales Service backend discovery with EndpointSlices and topology hints.
