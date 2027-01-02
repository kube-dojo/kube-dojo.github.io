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
> **Time to Complete**: 60–75 minutes — an unmeasured planning estimate for the reading and the exercise; lab cluster creation is excluded.
>
> **Prerequisites**: [Module 2.1 (Pods)](../../part2-workloads-scheduling/module-2.1-pods/), [Module 2.2 (Deployments)](../../part2-workloads-scheduling/module-2.2-deployments/)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Lesson checked against the Kubernetes 1.37 documentation, release notes, and source on 2027-01-02; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

---

## What You'll Be Able to Do

After completing this module, you will be able to:

- **Design** highly available Service exposure by choosing ClusterIP, NodePort, LoadBalancer, ExternalName, or headless Services for a stated access requirement.
- **Implement** declarative and imperative Service definitions that correctly map `port`, `targetPort`, named ports, protocols, selectors, and multi-port traffic.
- **Diagnose** Service routing failures by tracing the path from DNS name to Service, EndpointSlice, selected Pod, target port, and kube-proxy forwarding rule.
- **Evaluate** traffic behavior for session affinity, `externalTrafficPolicy`, `internalTrafficPolicy`, and the `trafficDistribution` preferences `PreferSameZone` and `PreferSameNode`.
- **Debug** kube-proxy data-plane symptoms by comparing iptables, nftables, and deprecated IPVS evidence without confusing proxy rules with application failures.

## Why This Module Matters

Hypothetical scenario: your team deploys a payment frontend with three replicas, tests it once, and then watches it fail after a routine rollout. Another application had been configured with one Pod IP directly. When the Deployment replaced that Pod, the client kept dialing an address that no longer existed, even though three new Pods were running and healthy.

Pods in Kubernetes are disposable ([Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)). Workload controllers create replacement Pods, the scheduler binds them to nodes, and Pod networking assigns each new Pod its own IP address when it starts ([kube-scheduler](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/), [ReplicaSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/)). A rollout replaces old Pods with new ones, and a failed readiness probe — a check that tells Kubernetes whether a container is ready to receive traffic — removes a Pod from service even before it terminates.

A **Service** gives clients one stable name and, usually, one stable virtual IP address ([Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)). Kubernetes continuously tracks which matching Pods are ready and updates the backend list automatically. Lesson advice. Never configure a production client to depend on a Pod IP directly; depend on a Service DNS name instead.

Lesson advice. On the CKA exam, you need both command speed and layered diagnosis. You must be able to expose a Deployment cleanly, explain why a Service has zero endpoints, distinguish `port` from `targetPort`, and trace why traffic is refused or times out.

> **The Restaurant Analogy**
>
> Think of backend Pods as chefs working shifts in a restaurant. Chefs change shifts and move stations, so diners do not call a chef's personal phone number. Diners call the restaurant's public number, and the host routes each request to an available chef. A Kubernetes Service is that stable front door and routing list.

## Service Identity and the Pod Churn Problem

A Service is an API object, not a running container or process ([Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)). It defines two things: a stable access point (name, virtual IP, and ports) and usually a **label selector** that tells Kubernetes which Pods belong behind it.

Kubernetes maintains the live list of backend Pod IPs and ports in **EndpointSlice** objects ([EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/)). When Pods start, stop, or change readiness, the EndpointSlice controller updates those objects automatically. Clients keep using the same Service name (for example, `web-service.default.svc.cluster.local`) or virtual IP while the backend list changes underneath.

The virtual IP of a normal Service is called a **ClusterIP** ([Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)). It stays the same through normal updates while the Service keeps its ClusterIP, though updating a Service to `type: ExternalName` wipes `spec.clusterIP` and switching back can assign a different address ([Service v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/#ServiceSpec)).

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

<details>
<summary>View Legacy ASCII Diagram</summary>

```text
┌────────────────────────────────────────────────────────────────┐
│                     The Problem                                │
│                                                                │
│   Client wants to reach "web app"                              │
│                                                                │
│   ┌─────────────────────────────────────────────────────┐      │
│   │  Pod: web-abc123   IP: 10.244.1.5   ← Created       │      │
│   │  Pod: web-def456   IP: 10.244.2.8   ← Running       │      │
│   │  Pod: web-ghi789   IP: 10.244.1.12  ← Created       │      │
│   │  Pod: web-abc123   IP: 10.244.1.5   ← Deleted!      │      │
│   │  Pod: web-xyz999   IP: 10.244.3.2   ← New pod       │      │
│   └─────────────────────────────────────────────────────┘      │
│                                                                │
│   Which IP should the client use? They keep changing!          │
│                                                                │
└────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────┐
│                     The Solution: Services                     │
│                                                                │
│   ┌───────────────────────────────────────────────────────┐    │
│   │            Service: web-service                       │    │
│   │            ClusterIP: 10.96.45.123                    │    │
│   │            (Stable while ClusterIP is kept)           │    │
│   │                                                       │    │
│   │     Selector: app=web                                 │    │
│   │         │                                             │    │
│   │         ├──► Pod: web-def456 (10.244.2.8)             │    │
│   │         ├──► Pod: web-ghi789 (10.244.1.12)            │    │
│   │         └──► Pod: web-xyz999 (10.244.3.2)             │    │
│   └───────────────────────────────────────────────────────┘    │
│                                                                │
│   Client uses 10.96.45.123 or DNS; Kubernetes tracks backends  │
│                                                                │
└────────────────────────────────────────────────────────────────┘
```

</details>

**Pause and predict:** a Service selector matches three running Pods, and one Pod fails its readiness probe. Should a new client request still be routed to that unready Pod? Decide before opening the explanation.

<details>
<summary>Check your prediction</summary>

No, for a default Service (`spec.publishNotReadyAddresses: false`). A Pod whose readiness probe fails is marked unready (`ready: false`) in its EndpointSlice, so normal Service routing does not send new connections to it even though its labels still match the selector. If a Service sets `spec.publishNotReadyAddresses: true`, EndpointSlices report `ready: true` even for unready Pods — inspect that field if an unready Pod stays published ([EndpointSlices: Conditions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions)).

</details>

### Anatomy of a Service

Each main field of a Service answers a distinct question ([Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)):

| Component | Role |
|---|---|
| **ClusterIP** | Stable internal virtual IP address assigned from the cluster's Service IP range |
| **Selector** | Label key-value pairs that identify which Pods in the same namespace receive traffic |
| **Port** (`port`) | Port number that clients connect to on the Service |
| **TargetPort** (`targetPort`) | Port number or named container port where traffic is delivered on each selected Pod |
| **EndpointSlices** | Live backend IP addresses, ports, node names, and readiness conditions derived from the selector |

The most common early mistake is confusing `port` and `targetPort`. `port` is the front-door port clients dial on the Service; `targetPort` is the port where the application listens inside the Pod. If you omit `targetPort`, Kubernetes defaults it to the same value as `port` ([Service defaults (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go)).

### How Packets Reach a Backend Pod

On every Linux node running **kube-proxy** (unless replaced by an alternative CNI data plane), kube-proxy watches Service and EndpointSlice objects from the API server ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/)). In the standard Linux proxy modes, kube-proxy does not sit in the packet path itself. Instead, kube-proxy programs packet-forwarding rules into the **Linux kernel's netfilter subsystem**, and the kernel intercepts traffic addressed to the ClusterIP and translates the destination (DNAT) to a ready backend Pod IP and `targetPort` ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-mode-iptables)).

Unlike Pod IP addresses, Service ClusterIPs are virtual destinations not answered by a single host interface ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#ip-address-assignment-to-services)). Lesson advice. Because kube-proxy programs rules for the Service's configured protocol and port, test a Service by connecting to that protocol and port rather than relying on ICMP ping.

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

<details>
<summary>View Legacy ASCII Diagram</summary>

```text
┌────────────────────────────────────────────────────────────────┐
│                   Service Request Flow                         │
│                                                                │
│   kube-proxy watches Services & EndpointSlices                 │
│   and programs iptables/nftables rules in the node kernel.     │
│                                                                │
│   1. Client sends request to Service VIP (10.96.45.123:80)     │
│                         │                                      │
│                         ▼                                      │
│   2. Node kernel (netfilter) intercepts the packet             │
│                         │                                      │
│                         ▼                                      │
│   3. Kernel applies programmed iptables/nftables rules         │
│      (random backend choice in iptables and nftables modes)    │
│                         │                                      │
│                         ▼                                      │
│   4. Kernel DNATs and forwards to one ready Pod IP:targetPort  │
│                                                                │
└────────────────────────────────────────────────────────────────┘
```

</details>

### Linux kube-proxy Modes

On Linux, kube-proxy supports three proxy modes ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/)):

- **`iptables`**: the default when no mode is configured. kube-proxy writes netfilter iptables rules, and the kernel picks a ready backend at random for each new connection.
- **`nftables`**: generally available since Kubernetes 1.33 ([Feature Gates: `NFTablesProxyMode`](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/)). It uses the newer Linux nftables API ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-mode-nftables)) and creates one `kube-proxy` table **per IP family** (`table ip kube-proxy` for IPv4 and `table ip6 kube-proxy` for IPv6), also selecting a ready backend at random ([nftables proxier (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/nftables/proxier.go)). <!-- exam-version-literal: historical 1.33 -->
- **`ipvs`**: uses the kernel IP Virtual Server subsystem and has been deprecated since Kubernetes 1.35 in favor of `nftables` ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-mode-ipvs)). <!-- exam-version-literal: historical 1.35 -->

Starting in Kubernetes 1.37, kube-proxy logs a warning and emits a `KubeProxyDefaultMode` Node event when started with no explicit mode, because the default will change to `nftables` in 1.40 ([kube-proxy Linux startup, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-proxy/app/server_linux.go)). Both kubeadm and kind write `mode: iptables` explicitly by default, so a default kind cluster runs iptables without that warning ([kubeadm kube-proxy defaults, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/componentconfigs/kubeproxy.go), [kind defaults, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/apis/config/v1alpha4/default.go)). <!-- exam-version-literal: historical 1.37 1.40 -->

> **kube-proxy and Service API snapshot — as of 2027-01, checked against Kubernetes v1.37.0 docs, changelogs (1.33–1.37), and source. Verify against your cluster's release notes before relying on version-specific defaults.** <!-- exam-version-literal: historical 1.33 1.37 -->
>
> - **`iptables` mode**: default on Linux when no mode is set; since 1.37, omitted mode logs a warning and records a `KubeProxyDefaultMode` Node event stating that 1.40 switches the default to `nftables`. <!-- exam-version-literal: historical 1.37 1.40 -->
> - **`nftables` mode**: generally available since 1.33. <!-- exam-version-literal: historical 1.33 -->
> - **`ipvs` mode**: deprecated since 1.35; in 1.37 it sits behind the `KubeProxyIPVS` feature gate (on by default and marked deprecated), planned to be disabled by default in 1.40 and removed in 1.43. <!-- exam-version-literal: historical 1.35 1.37 1.40 1.43 -->
> - **`trafficDistribution`**: `PreferSameZone` and `PreferSameNode` are generally available since 1.35; `PreferClose` is a deprecated alias for `PreferSameZone` and returns an API server warning. <!-- exam-version-literal: historical 1.35 -->
> - **`ServiceCIDR` and `IPAddress`** (`networking.k8s.io/v1`): generally available since 1.33, with `MultiCIDRServiceAllocator` locked on since 1.34 ([`kube_features.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go)). <!-- exam-version-literal: historical 1.33 1.34 -->
> - **`v1 Endpoints` API**: deprecated since 1.33, still served, and not planned for removal; read EndpointSlices instead. <!-- exam-version-literal: historical 1.33 -->
> - **`Service.spec.externalIPs`**: deprecated since 1.36; the API server returns a deprecation warning when set on non-headless, non-ExternalName Services (and an ignored-field warning on headless or ExternalName Services) ([`warnings.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/api/service/warnings.go)). <!-- exam-version-literal: historical 1.36 -->

## Choosing the Right Service Type

Service `spec.type` controls **who can reach the Service** ([Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#publishing-services-service-types)). Start from the caller: internal Pods use `ClusterIP`, while external callers use `NodePort`, `LoadBalancer`, or an HTTP/L7 routing layer such as [Ingress](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/) or [Gateway API](https://gateway-api.sigs.k8s.io/) sitting in front of Services.

| Type | Reachability | Virtual IP / Proxying | Typical Use Case |
|---|---|---|---|
| **ClusterIP** (default) | Inside the cluster only | ClusterIP + kube-proxy | Pod-to-Pod communication |
| **Headless** (`clusterIP: None`) | Inside the cluster only | None; DNS returns Pod IPs | Peer-aware apps, StatefulSets |
| **NodePort** | External via `<NodeIP>:<NodePort>` and internal via ClusterIP | ClusterIP + static node port + kube-proxy | Labs, bare-metal entry, explicit exam tasks |
| **LoadBalancer** | External via cloud/external load balancer + internal via ClusterIP | ClusterIP + optional NodePort + external LB | Production external TCP/UDP or edge entry |
| **ExternalName** | Inside the cluster (DNS alias) | None; DNS returns CNAME | Aliasing an external DNS hostname |

### ClusterIP

`ClusterIP` is the default when you omit `spec.type` ([Service defaults (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go)). It allocates an internal virtual IP reachable from inside the cluster and unreachable directly from outside. Lesson advice. Keep internal backends as `ClusterIP`; adding `NodePort` or `LoadBalancer` when a task only asks for internal access overexposes the workload.

```yaml
# Internal-only access — default type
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

<details>
<summary>View Legacy ASCII Diagram</summary>

```text
┌────────────────────────────────────────────────────────────────┐
│                     ClusterIP Service                          │
│                                                                │
│   Only accessible from within the cluster                      │
│                                                                │
│   ┌────────────────┐        ┌────────────────┐                 │
│   │  Other Pod     │───────►│  ClusterIP     │                 │
│   │  (client)      │        │  10.96.45.123  │                 │
│   └────────────────┘        │                │                 │
│                             │  ┌──────────┐  │                 │
│                             │  │ Pod      │  │                 │
│                             │  │ app=web  │  │                 │
│   ┌────────────────┐        │  └──────────┘  │                 │
│   │  External      │───X───►│                │                 │
│   │  (blocked)     │        │  ┌──────────┐  │                 │
│   └────────────────┘        │  │ Pod      │  │                 │
│                             │  │ app=web  │  │                 │
│                             │  └──────────┘  │                 │
│                             └────────────────┘                 │
│                                                                │
└────────────────────────────────────────────────────────────────┘
```

</details>

### Headless Services

A **headless Service** sets `spec.clusterIP: None` ([Service: Headless Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#headless-services)). Kubernetes allocates no virtual IP and programs no kube-proxy load balancing for it. Instead, cluster DNS normally returns `A`/`AAAA` records containing the individual ready Pod IPs directly — unless `spec.publishNotReadyAddresses: true` is set, in which case EndpointSlices report `ready: true` and DNS publishes unready Pods too ([DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#pod-s-hostname-and-subdomain-fields), [EndpointSlices: Conditions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions)).

Headless Services are used with **StatefulSets** (workloads whose Pods have stable network identities) and peer-aware databases that need to choose specific peers themselves — often with `publishNotReadyAddresses: true` so peers can discover each other during startup (inspect that field if DNS returns an unready peer). The trade-off is that the client application handles backend selection and retries.

### NodePort

A `NodePort` Service allocates a ClusterIP **and** opens the same port on every node from the cluster's node-port range ([Service: NodePort](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#type-nodeport)). The default range is `30000-32767`, configured by the kube-apiserver flag `--service-node-port-range`. By default, any node accepts traffic on that port on its configured NodePort addresses — all local node IPs in `iptables` mode, or only the node's primary IPv4/IPv6 addresses in `nftables` mode (`--nodeport-addresses primary`) unless `nodePortAddresses` is overridden ([Virtual IPs: nftables mode](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-mode-nftables)) — and forwards it to a ready backend Pod, even if that Pod runs on a different node.

```yaml
# Exposes Service on every node's IP at a static port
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

<details>
<summary>View Legacy ASCII Diagram</summary>

```text
┌────────────────────────────────────────────────────────────────┐
│                     NodePort Service                           │
│                                                                │
│   External access via <NodeIP>:<NodePort>                      │
│                                                                │
│   ┌─────────────────────────────────────────────────────────┐  │
│   │                    Cluster                              │  │
│   │                                                         │  │
│   │  Node 1 (192.168.1.10)     Node 2 (192.168.1.11)        │  │
│   │  ┌──────────────────┐      ┌──────────────────┐         │  │
│   │  │ :30080 ──────────┼──────┼─► Pod (app=web)  │         │  │
│   │  └──────────────────┘      └──────────────────┘         │  │
│   │                                                         │  │
│   └─────────────────────────────────────────────────────────┘  │
│                 ▲                          ▲                   │
│                 │                          │                   │
│   External: 192.168.1.10:30080  OR  192.168.1.11:30080         │
│             (Both work when externalTrafficPolicy is Cluster)  │
│                                                                │
└────────────────────────────────────────────────────────────────┘
```

</details>

To reduce collisions between automatic and requested ports, Kubernetes splits the NodePort range into two bands ([Service: NodePort](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#avoid-nodeport-collisions)). Automatic assignment allocates from the upper dynamic band first and uses the lower static band only if the upper band is exhausted. For the default `30000-32767` range, the static band is `30000-30085` and the dynamic band is `30086-32767` ([NodePort allocator (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/service/portallocator/allocator.go)).

Lesson advice. Avoid hardcoding NodePorts unless a task requires a specific port, because fixed ports are cluster-wide shared resources that can conflict with other workloads and firewall rules. Remember also that host firewalls or cloud security groups must permit the NodePort for outside clients to connect, and in `nftables` mode kube-proxy listens on primary node addresses by default unless `nodePortAddresses` includes secondary IPs.

### LoadBalancer

A `LoadBalancer` Service asks an external controller — typically a **cloud controller manager** on managed clouds, or an add-on such as MetalLB on bare metal or [Cloud Provider KIND](https://kind.sigs.k8s.io/docs/user/loadbalancer/) on kind — to provision an external load balancer ([Service: LoadBalancer](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#loadbalancer)). When provisioned, the controller writes the external IP or hostname into `.status.loadBalancer.ingress`.

When `kubectl get svc` formats the `EXTERNAL-IP` column for a `LoadBalancer` Service, it displays addresses from `.status.loadBalancer.ingress` together with any deprecated `spec.externalIPs`, and prints `<pending>` only when neither is present ([`printers.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go)). Inspect `.status.loadBalancer.ingress` directly to confirm whether a load-balancer controller provisioned an address. On a default kind cluster without a load-balancer controller, `EXTERNAL-IP` stays `<pending>`.

A `LoadBalancer` Service also allocates NodePorts by default (`spec.allocateLoadBalancerNodePorts: true`). Providers that route directly to Pods may allow disabling automatic NodePort allocation with `allocateLoadBalancerNodePorts: false`; on an existing Service, changing that flag alone keeps already-assigned NodePorts until you explicitly remove the `nodePort` entry from each Service port ([Service: LoadBalancer](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#load-balancer-nodeport-allocation)). Two additional fields control provisioning and packet delivery ([Service: LoadBalancer](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#load-balancer-class)):

- **`spec.loadBalancerClass`**: selects a specific load-balancer implementation. The default controller ignores a Service with `loadBalancerClass` set, an unrecognized class leaves `.status.loadBalancer.ingress` empty forever, and the field cannot be changed once set.
- **`.status.loadBalancer.ingress[].ipMode`**: defaults to `VIP`, meaning traffic reaches the node still addressed to the load-balancer IP. `Proxy` means the load balancer rewrites the destination to the node IP and NodePort (or Pod IP and port), letting Service implementations adjust local routing.

```yaml
# Requests an external load balancer from the cluster environment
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

<details>
<summary>View Legacy ASCII Diagram</summary>

```text
┌────────────────────────────────────────────────────────────────┐
│                   LoadBalancer Service                         │
│                                                                │
│   External controller creates a load balancer                  │
│                                                                │
│   ┌──────────────────┐                                         │
│   │   Internet       │                                         │
│   └────────┬─────────┘                                         │
│            │                                                   │
│            ▼                                                   │
│   ┌──────────────────┐     External IP: 34.85.123.45           │
│   │   Cloud LB       │                                         │
│   │   (AWS/GCP/Azure)│                                         │
│   └────────┬─────────┘                                         │
│            │                                                   │
│            ▼                                                   │
│   ┌──────────────────────────────────────────────────┐         │
│   │       NodePort (auto-created by default)         │         │
│   │                      │                           │         │
│   │        ┌─────────────┼─────────────┐             │         │
│   │        ▼             ▼             ▼             │         │
│   │    ┌──────┐     ┌──────┐     ┌──────┐            │         │
│   │    │ Pod  │     │ Pod  │     │ Pod  │            │         │
│   │    └──────┘     └──────┘     └──────┘            │         │
│   └──────────────────────────────────────────────────┘         │
│                                                                │
└────────────────────────────────────────────────────────────────┘
```

</details>

### ExternalName

An `ExternalName` Service does not allocate a ClusterIP and does not proxy packets ([Service: ExternalName](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#externalname)). Instead, cluster DNS returns a **CNAME** (canonical name) record pointing to `spec.externalName`. Any `spec.selector` field is ignored by the EndpointSlice controller, so no EndpointSlices are created ([`endpointslice_controller.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/endpointslice/endpointslice_controller.go)).

Because `ExternalName` operates strictly in DNS, it cannot fix network firewalls, TLS hostname mismatches, or authentication errors. Never put a raw IPv4 address string in `spec.externalName`: although the API server accepts digits and dots, DNS treats the value as a hostname rather than an IP address and fails to resolve it ([Service: ExternalName](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#externalname)). When you need a stable Kubernetes Service name in front of fixed external IP addresses, use a selectorless Service with manual EndpointSlices (covered in the EndpointSlices section below).

```yaml
# DNS CNAME alias to an external hostname (no ClusterIP, no proxying)
apiVersion: v1
kind: Service
metadata:
  name: external-db
spec:
  type: ExternalName
  externalName: database.example.com   # DNS returns a CNAME record
  # Selectors are ignored on ExternalName Services
```

```mermaid
flowchart LR
    Pod["Pod"] -->|DNS Lookup| DNS["DNS: external-db.default.svc"]
    DNS -.->|Returns CNAME| CNAME["database.example.com"]
    CNAME --> ExtDB["External DB outside K8s"]
```

<details>
<summary>View Legacy ASCII Diagram</summary>

```text
┌────────────────────────────────────────────────────────────────┐
│                   ExternalName Service                         │
│                                                                │
│   DNS alias — no ClusterIP, no proxying                        │
│                                                                │
│   ┌────────────────┐                                           │
│   │  Pod           │                                           │
│   │                │──► DNS: external-db.default.svc           │
│   │                │          │                                │
│   └────────────────┘          │ Returns CNAME                  │
│                               ▼                                │
│                     database.example.com                       │
│                               │                                │
│                               ▼                                │
│                     ┌──────────────────┐                       │
│                     │  External DB     │                       │
│                     │  (outside K8s)   │                       │
│                     └──────────────────┘                       │
│                                                                │
└────────────────────────────────────────────────────────────────┘
```

</details>

### Where ClusterIPs and Node Ports Come From

Every ClusterIP is allocated from a **CIDR** (Classless Inter-Domain Routing IP block) tracked by `ServiceCIDR` and `IPAddress` objects in the `networking.k8s.io/v1` API ([Virtual IPs and Service Proxies: IP address objects](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#ip-address-objects)). The API server creates a default cluster-scoped `ServiceCIDR` named `kubernetes` from `--service-cluster-ip-range`, and records each allocated ClusterIP as an `IPAddress` object whose `PARENTREF` names its owning Service.

Administrators can add extra `ServiceCIDR` objects without rebuilding the control plane, and operators diagnosing a `provided IP is already allocated` error can locate the owner with one read command ([Virtual IPs and Service Proxies: IP address objects](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#ip-address-objects), [ServiceCIDR v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/networking/service-cidr-v1/)). Run these read-only inspection commands against any cluster you inspect (or on the lab cluster using the `svcx` helper defined in [Setup](#setup)):

```bash
# Preview read-only ClusterIP range and allocations (example output from a kind v1.37.0 cluster)
kubectl get servicecidrs
# NAME         CIDRS          AGE
# kubernetes   10.96.0.0/16   2m

kubectl get ipaddresses
# NAME         PARENTREF
# 10.96.0.1    services/default/kubernetes
# 10.96.0.10   services/kube-system/kube-dns
```

Like NodePorts, ClusterIP ranges use a two-band allocation strategy ([Service ClusterIP allocation](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/cluster-ip-allocation/)). Automatic allocation prefers the upper dynamic band and falls back to the lower static band once the upper band is full ([`ipallocator.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/service/ipallocator/ipallocator.go)). For ranges larger than 16 addresses, the static band offset is `min(max(16, cidrSize / 16), 256)` — so a `/16` range reserves 256 lower addresses as preferred for static requests such as `10.96.0.10` for `kube-dns` — while for CIDRs of 16 addresses or fewer (such as `/28`), the static offset is `0` ([`bitmap.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/service/ipallocator/bitmap.go)).

On a **dual-stack** cluster (supporting both IPv4 and IPv6), `spec.ipFamilyPolicy` controls how many IP families a Service receives ([IPv4/IPv6 dual-stack](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dual-stack/)):

- **`SingleStack`**: default for ordinary Services; allocates one ClusterIP from the cluster's primary IP family.
- **`PreferDualStack`**: allocates both IPv4 and IPv6 ClusterIPs on a dual-stack cluster, or falls back to one family on a single-stack cluster.
- **`RequireDualStack`**: fails if the cluster cannot allocate both families. As a special case, a headless Service **without a selector** defaults to `RequireDualStack` and allocates no virtual IP ([`alloc.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/service/storage/alloc.go)).

`spec.ipFamilies` lists the IP families in order; the first entry determines `spec.clusterIP`, and all allocated virtual IPs appear in `spec.clusterIPs` ([IPv4/IPv6 dual-stack](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dual-stack/)). A default kind cluster is IPv4-only, so its Services have one family ([kind defaults, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/apis/config/v1alpha4/default.go)).

## Creating Services and Mapping Ports

Lesson advice. On the CKA exam, imperative commands create clean YAML quickly; generate manifests with `--dry-run=client -o yaml`, inspect the selector and ports, edit fields like `nodePort` if needed, and then apply. Always write the full `kubectl` command rather than a shell alias so examples work in any shell.

The preview commands below use `--dry-run=client -o yaml` and uppercase placeholders so copying a line cannot mutate an existing cluster ([kubectl expose](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_expose/)):

```bash
# Preview exposing a Deployment as ClusterIP (copies Deployment matchLabels selector)
kubectl expose deployment DEPLOYMENT_NAME \
  --port=80 --target-port=8080 --name=SERVICE_NAME --dry-run=client -o yaml

# Preview exposing as NodePort
kubectl expose deployment DEPLOYMENT_NAME \
  --port=80 --type=NodePort --name=SERVICE_NAME --dry-run=client -o yaml

# Preview exposing a single Pod (copies Pod labels as selector)
kubectl expose pod POD_NAME \
  --port=80 --name=SERVICE_NAME --dry-run=client -o yaml

# Preview a headless Service for the same Deployment
kubectl expose deployment DEPLOYMENT_NAME \
  --port=80 --cluster-ip=None --name=SERVICE_NAME --dry-run=client -o yaml

# Preview choosing a fixed NodePort with expose via --overrides (keeps Deployment selector)
kubectl expose deployment DEPLOYMENT_NAME \
  --port=80 --type=NodePort --name=SERVICE_NAME \
  --overrides='{"spec":{"ports":[{"port":80,"targetPort":8080,"nodePort":30080}]}}' \
  --dry-run=client -o yaml

# Preview kubectl create service (writes its OWN selector app=SERVICE_NAME!)
kubectl create service clusterip SERVICE_NAME --tcp=80:8080 --dry-run=client -o yaml
kubectl create service nodeport SERVICE_NAME --tcp=80:8080 --node-port=30080 --dry-run=client -o yaml
```

Understand the difference between `kubectl expose` and `kubectl create service` ([expose.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/expose/expose.go), [create_service.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_service.go)):

- **`kubectl expose`** copies an equality-based selector from the target object (a Deployment's `spec.selector.matchLabels` or a Pod's labels); if a Deployment uses set-based `matchExpressions`, `kubectl expose` rejects it until you supply matching equality labels with `--selector` or in YAML ([`mapbasedselectorforobject.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/mapbasedselectorforobject.go)). If you omit `--port`, it copies the workload's declared container ports and fails when none are declared — **except** when creating a headless Service with `--cluster-ip=None`, which permits a portless Service. If you omit `--target-port`, it defaults to `--port`. `kubectl expose` has no `--node-port` flag; set a fixed `nodePort` by editing YAML, patching after creation, or passing `--overrides`.
- **`kubectl create service`** does not read any existing Deployment or Pod. It writes the selector `app=<service name>`, which matches Pods carrying that exact label on selector-based Service types (and is ignored on `ExternalName`).

### Declarative Manifests, Protocols, and Port Names

Declarative YAML makes multi-port mappings, protocols, and selectors explicit ([Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#defining-a-service)):

```yaml
# Complete Service manifest
apiVersion: v1
kind: Service
metadata:
  name: web-service
  labels:
    app: web
spec:
  type: ClusterIP
  selector:
    app: web              # Must match Pod labels in the same namespace
    tier: frontend
  ports:
  - name: http            # Named port (required when multiple ports exist)
    port: 80              # Service port
    targetPort: 8080      # Pod port (number or container port name)
    protocol: TCP         # TCP (default), UDP, or SCTP
```

```yaml
# Multi-port Service manifest
apiVersion: v1
kind: Service
metadata:
  name: multi-port-svc
spec:
  selector:
    app: web
  ports:
  - name: http            # Every port must have a unique name
    port: 80
    targetPort: 8080
  - name: https
    port: 443
    targetPort: 8443
  - name: metrics
    port: 9090
    targetPort: 9090
```

The API server enforces two related port-naming rules ([apimachinery `validation.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apimachinery/pkg/util/validation/validation.go)):

- **Service port `name`** (`IsDNS1123Label`): required and unique when a Service has more than one port. It may be 1 to 63 lowercase letters (`a-z`), digits (`0-9`), or hyphens (`-`), and must start and end with a letter or digit.
- **Container port `name` and string `targetPort`** (`IsValidPortName`): must be 1 to 15 lowercase letters, digits, or hyphens, must contain at least one letter (`a-z`), must not start or end with `-`, and must not contain consecutive hyphens (`--`).

Using a named `targetPort` lets each selected Pod resolve the port name to its own `containerPort`, so a rollout can change container ports without changing the Service ([Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#defining-a-service)):

```yaml
# In the Deployment's Pod template
ports:
- name: http              # Container port name (1-15 chars, no "--")
  containerPort: 8080
---
# In the Service
ports:
- name: web               # Service port name
  port: 80
  targetPort: http        # Resolved per Pod to that Pod's "http" containerPort
```

### Label Selector Matching

A Service selector matches Pods in the **same namespace** that contain **every** key-value pair in `spec.selector` ([Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)). Extra labels on a Pod do not prevent a match, but a missing or mismatched label excludes the Pod. The API server accepts a Service whose selector currently matches zero Pods; the mismatch shows up in EndpointSlices (`ENDPOINTS` displays `<unset>`).

```yaml
# Service selector requires both app=web and tier=frontend
spec:
  selector:
    app: web
    tier: frontend

# Pod A (selected — extra labels are allowed):
metadata:
  labels:
    app: web
    tier: frontend
    version: v2

# Pod B (NOT selected — missing tier=frontend):
metadata:
  labels:
    app: web
    version: v2
```

### DNS Discovery and Environment Variables

Cluster DNS (CoreDNS in standard clusters) gives a Service an A/AAAA or CNAME record under `<service>.<namespace>.svc.<cluster-domain>` ([DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#services)). By default, a Pod's `/etc/resolv.conf` has a search path (`<namespace>.svc.cluster.local svc.cluster.local cluster.local`) and `options ndots:5` ([DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#namespaces-of-services)).

Because `SERVICE_NAME.NAMESPACE.svc.cluster.local` contains only **four** dots, a resolver with `ndots:5` still tries search suffixes first unless you append a trailing dot (`SERVICE_NAME.NAMESPACE.svc.cluster.local.`) to make an absolute DNS query ([DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#namespaces-of-services)).

```bash
# Inside a Pod in the same namespace (preview with placeholders)
curl http://SERVICE_NAME

# Inside a Pod in a different namespace
curl http://SERVICE_NAME.NAMESPACE

# Full name with trailing dot (absolute DNS query; skips ndots:5 search suffixes)
curl http://SERVICE_NAME.NAMESPACE.svc.cluster.local.
```

For ordinary Services, Kubernetes also injects environment variables (`<NAME>_SERVICE_HOST` and `<NAME>_SERVICE_PORT`, uppercase with hyphens replaced by underscores) when `spec.enableServiceLinks` is `true` (the default), populated from same-namespace Services already known to the kubelet when it starts the container ([Service: Environment variables](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#environment-variables), [`kubelet_pods.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go)). A container started before a Service exists (or before the kubelet observes it) will not get those variables unless the container restarts, so create Services before dependent workloads or prefer DNS. As a special case, the kubelet always injects variables for the `kubernetes` API Service from the `default` namespace (`KUBERNETES_SERVICE_HOST`, `KUBERNETES_SERVICE_PORT`), even in other namespaces and even when `enableServiceLinks: false` ([`kubelet_pods.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go)).

```text
# Example injected environment variables for Service "web-service"
WEB_SERVICE_SERVICE_HOST=10.96.45.123
WEB_SERVICE_SERVICE_PORT=80
```

Lesson advice. Use DNS rather than Service environment variables for Service-to-Service discovery so Pods do not depend on creation order.

## EndpointSlices, Traffic Policy, and kube-proxy Behavior

### Inspecting Services and EndpointSlices

EndpointSlices are the current, scalable API for Service backends ([EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/)). Each endpoint carries three boolean conditions: `ready`, `serving`, and `terminating`. Note that in Kubernetes 1.37, `kubectl describe endpointslices` prints `Ready` as its only condition (along with endpoint fields such as `Addresses`, `Hostname`, `TargetRef`, `NodeName`, and `Zone`) and omits `Serving` and `Terminating`; to inspect all three conditions, read the slice with `-o yaml` ([describe.go, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/describe/describe.go)). <!-- exam-version-literal: historical 1.37 -->

```bash
# Read-only Service inspection (replace SERVICE_NAME)
kubectl get services
kubectl get svc
kubectl describe svc SERVICE_NAME
kubectl get svc SERVICE_NAME -o yaml
kubectl get svc SERVICE_NAME -o jsonpath='{.spec.clusterIP}{"\n"}'
```

```bash
# Inspect EndpointSlices (replace SERVICE_NAME)
kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME
# Example output:
# NAME                ADDRESSTYPE   PORTS   ENDPOINTS               AGE
# web-service-x8z9w   IPv4          8080    10.244.1.5,10.244.2.8   5m

# Show Ready condition and endpoint metadata (omits Serving and Terminating)
kubectl describe endpointslices -l kubernetes.io/service-name=SERVICE_NAME

# Show all endpoint conditions (ready, serving, terminating) and nodeName
kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME -o yaml
```

The legacy `v1 Endpoints` API has been deprecated since Kubernetes 1.33 ([Service: Endpoints (deprecated)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#endpoints)). It is still served and not planned for removal, but it cannot represent dual-stack Services, lacks `trafficDistribution` metadata, and truncates Services above 1,000 endpoints (`endpoints.kubernetes.io/over-capacity: truncated`). <!-- exam-version-literal: historical 1.33 -->

```bash
# Deprecated v1 Endpoints view (prints an API deprecation warning before the table)
kubectl get endpoints SERVICE_NAME
# Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice
# NAME          ENDPOINTS                         AGE
# web-service   10.244.1.5:8080,10.244.2.8:8080   5m
```

### Selectorless Services and Custom EndpointSlices

To route through a stable Kubernetes Service name to fixed IP addresses outside Kubernetes — such as a legacy database or external appliance — create a Service **without** `spec.selector` and maintain your own `EndpointSlice` linked via the `kubernetes.io/service-name` label ([Service: Services without selectors](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#services-without-selectors)).

```yaml
# Service without a selector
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
# Manually managed EndpointSlice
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

Manual EndpointSlice addresses must not be loopback (`127.0.0.0/8`), link-local (`169.254.0.0/16`), or ClusterIPs of other Services, because kube-proxy does not forward to virtual IPs ([Service: Services without selectors](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#services-without-selectors)). The API server also refuses to proxy to endpoints that are not Pods, so `kubectl port-forward service/external-service ...` fails on a selectorless Service. Because Kubernetes does not manage manual slices, you own updating them when external IPs change.

Similarly, `spec.externalIPs` allows routing traffic already directed to a node on specified IPs, without Kubernetes provisioning those IPs. That field has been deprecated since Kubernetes 1.36 and emits an API warning; use a `LoadBalancer` controller or Gateway API instead ([Service: External IPs](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#external-ips)). <!-- exam-version-literal: historical 1.36 -->

### Traffic Policies: `externalTrafficPolicy` and `internalTrafficPolicy`

Traffic policy fields restrict whether a receiving node may forward traffic to remote nodes ([Virtual IPs and Service Proxies: Traffic policies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#traffic-policies)):

- **`externalTrafficPolicy`** (on `NodePort` and `LoadBalancer` Services) defaults to **`Cluster`**: any node accepts external traffic and may forward it across nodes, applying source NAT (**SNAT**) so the backend Pod sees a node IP instead of the client IP ([Using Source IP](https://v1-37.docs.kubernetes.io/docs/tutorials/services/source-ip/)). Setting **`Local`** avoids the extra hop and preserves the source IP that arrives at the node, because a node forwards external traffic only to its own local endpoints (ready ones, or serving-and-terminating ones when none is ready) without node-level SNAT. If an upstream proxy load balancer terminates the client connection and opens a new one to the node, the backend still sees the load balancer's IP even with `Local` ([Using Source IP](https://v1-37.docs.kubernetes.io/docs/tutorials/services/source-ip/#source-ip-for-services-with-type-loadbalancer)). In iptables and nftables modes, a node with no local endpoint drops that external traffic while another node still has a usable endpoint.
- **Health checks for `LoadBalancer` + `Local`**: Kubernetes allocates `spec.healthCheckNodePort` ([Service v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/#ServiceSpec), [Using Source IP](https://v1-37.docs.kubernetes.io/docs/tutorials/services/source-ip/#source-ip-for-services-with-type-loadbalancer)). kube-proxy answers HTTP `200` on that port when kube-proxy is healthy and the node has a local ready endpoint, and `503` otherwise, telling the external load balancer which nodes to avoid ([`service_health.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/healthcheck/service_health.go)).
- **Local-Pod NodePort exception**: in kube-proxy iptables mode, when kube-proxy has an implemented local traffic detector, traffic originating from a Pod on a node to that node's own NodePort is treated as a special case and short-circuited to cluster endpoints, bypassing `externalTrafficPolicy: Local` ([iptables proxier (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go)). Always test `externalTrafficPolicy: Local` from outside the cluster (or from a node/client that arrives as external traffic).
- **`internalTrafficPolicy`** (on `ClusterIP`, `NodePort`, and `LoadBalancer` Services) defaults to **`Cluster`**. Setting **`Local`** governs traffic sent to the Service's **ClusterIP** (including the ClusterIP of a `NodePort` or `LoadBalancer` Service), restricting it to endpoints on the client's own node (with the same ready-then-serving-and-terminating fallback) and dropping ClusterIP traffic on nodes with neither ([Service v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/#ServiceSpec), [Virtual IPs and Service Proxies: Internal traffic policy](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#internal-traffic-policy)). Traffic from an in-cluster Pod to a NodePort or external address follows the external traffic path instead ([iptables proxier (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go)).

### Session Affinity

By default, `spec.sessionAffinity` is `None`, so each new connection is balanced independently ([Virtual IPs and Service Proxies: Session affinity](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#session-affinity)). Setting `sessionAffinity: ClientIP` routes connections from the same client IP to the same backend Pod for `timeoutSeconds` (default `10800`, i.e., 3 hours; valid range `1` to `86400`, i.e., 1 day) ([Service defaults (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go)).

```yaml
# Route repeat connections from the same client IP to the same Pod
apiVersion: v1
kind: Service
metadata:
  name: sticky-service
spec:
  selector:
    app: web
  sessionAffinity: ClientIP      # None (default) or ClientIP
  sessionAffinityConfig:
    clientIP:
      timeoutSeconds: 10800      # Default 10800 (3h); allowed 1..86400
  ports:
  - port: 80
```

Session affinity is a routing preference, not durable storage. Deleting the selected Pod remaps clients to a remaining endpoint, and many users behind one NAT gateway or proxy share one source IP and land on the same Pod. Lesson advice. Store critical session or authentication state outside the Pod (for example in an external datastore) rather than relying on `ClientIP` affinity for correctness.

| Scenario | Lesson advice: Use Session Affinity? |
|---|---|
| Stateless API | No (keep default `None`) |
| Long-lived WebSocket workload | Yes, if stickiness reduces reconnect overhead |
| Shopping cart or auth session in Pod memory | No for durability; move state to an external store |

### Topology Preference: `spec.trafficDistribution`

Unlike `Local` traffic policies, `spec.trafficDistribution` expresses a **preference with fallback** ([Virtual IPs and Service Proxies: Traffic distribution](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#traffic-distribution)):

| Value | Preferred Backends | Fallback When None Available |
|---|---|---|
| `PreferSameNode` | Ready endpoints on the client's node | Same zone, then the whole cluster |
| `PreferSameZone` | Ready endpoints in the client's zone | The whole cluster |
| `PreferClose` (deprecated) | Alias for `PreferSameZone` (emits API warning) | The whole cluster |
| unset | All ready endpoints cluster-wide | Not applicable |

When a `Local` traffic policy is set (`internalTrafficPolicy: Local` or `externalTrafficPolicy: Local`), that strict policy takes precedence over `trafficDistribution` for that traffic direction ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#traffic-distribution)). An existing `service.kubernetes.io/topology-mode: Auto` annotation also takes precedence over `trafficDistribution` ([Comparison with topology-mode](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#comparison-with-service-kubernetes-io-topology-mode-auto)). Because `trafficDistribution` routes all traffic from a node or zone to local endpoints whenever any exist, sparse local endpoints serving many local clients can become overloaded, so you are responsible for sizing local capacity ([Virtual IPs and Service Proxies: Traffic distribution](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#traffic-distribution)).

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
  trafficDistribution: PreferSameNode  # Prefer local node; fall back to zone, then cluster
```

**Pause and predict:** you set `externalTrafficPolicy: Local` on a NodePort Service and an external client connects to a node that runs no local backend Pod. What should you inspect before blaming DNS? Decide before opening the answer.

<details>
<summary>Check your prediction</summary>

DNS may resolve properly and the NodePort may be open, but in iptables and nftables modes `externalTrafficPolicy: Local` does not forward external traffic to remote nodes. While the Service still has a usable endpoint on another node, kube-proxy drops the packet on a node with no local ready or serving-and-terminating endpoint, so the external client times out instead of getting connection refused ([Virtual IPs and Service Proxies: external traffic policy](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#external-traffic-policy)). Inspect Pod placement, EndpointSlice YAML (`ready`, `serving`, `terminating`, and `nodeName`), and the Service's `externalTrafficPolicy`.

</details>

### Troubleshooting and kube-proxy Evidence

When a Service fails, trace each layer in order instead of guessing. Start with the Service object and EndpointSlices, then test DNS and application sockets, and inspect kube-proxy node rules last.

```mermaid
flowchart TD
    Start["Service Not Working?"] --> Svc{"kubectl get svc"}
    Svc -->|Check TYPE, IP, PORT| EP{"kubectl get endpointslices"}
    EP -->|No addresses?| Empty["Check selector vs Pod labels,\nPod readiness, manual slices,\nor controller state"]
    EP -->|Addresses present?| Present["Check endpoint conditions (-o yaml),\ntargetPort, NetworkPolicy,\nand Pod health"]
    Svc --> DESC{"kubectl describe svc"}
    DESC --> VSEL["Verify selector, port, targetPort"]
    Start --> TST["Test from affected client Pod\n(keep diagnostic Pods out of live Services)"]
```

<details>
<summary>View Legacy ASCII Diagram</summary>

```text
Service Not Working?
    │
    ├── kubectl get svc SERVICE_NAME (check TYPE, CLUSTER-IP, EXTERNAL-IP, PORT)
    │
    ├── kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME -o yaml
    │       │
    │       ├── No addresses? ──► Check selector vs Pod labels, namespace,
    │       │                     Pod readiness, manual slices (if selectorless),
    │       │                     or EndpointSlice controller state
    │       │
    │       └── Addresses present? ──► Check ready/serving/terminating conditions,
    │                                  targetPort vs listening socket,
    │                                  NetworkPolicy, and Pod health
    │
    └── Test from the affected client Pod (or, in a disposable lab or with labels matched by no live Service, active test syntax):
        kubectl run TEST_POD_NAME -n NAMESPACE --rm -i --image=busybox:1.36 --restart=Never -- \
          wget -qO- --timeout=3 http://SERVICE_NAME
```

</details>

| Symptom | Likely Cause | Next Check / Fix |
|---|---|---|
| No endpoints, immediate `Connection refused` | No matching ready Pod; in iptables mode kube-proxy installs a `REJECT` rule (`has no endpoints`) | Compare Service selector, Pod labels, namespace, and readiness probes |
| `Connection refused` with ready endpoints | Container is not listening on `targetPort` | Compare `targetPort` with the container's listening socket |
| Timeout | Pod hung, NetworkPolicy dropping packets, or `Local` traffic policy on a node with no local endpoint | Check Pod logs/health, NetworkPolicies, and `internalTrafficPolicy`/`externalTrafficPolicy` |
| NodePort unreachable from outside | Host firewall or security group blocking port, `nodePortAddresses` filtering secondary node IPs (such as `nftables` primary-address default), or `externalTrafficPolicy: Local` on an empty node | Verify firewall rules, node IP and `nodePortAddresses`, and local endpoints |
| ClusterIP unreachable from outside | ClusterIP is internal-only by design | Use `NodePort`, `LoadBalancer`, Ingress, or Gateway API |

Read-only inspection previews (replace uppercase placeholders with your target values):

```bash
# List Services and EndpointSlices in the current namespace
kubectl get svc,endpointslices

# Inspect EndpointSlice addresses and all conditions (ready, serving, terminating)
kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME -o yaml

# Verify Pods matching the Service selector
kubectl get pods --selector=LABEL_KEY=LABEL_VALUE --show-labels
# Inspect listening sockets using an existing tool inside the container, if the image includes one
kubectl exec POD_NAME -n NAMESPACE -- ss -tln
```

The next two diagnostic commands **modify the cluster** (they are not read-only): `kubectl run` creates and deletes a Pod in the target namespace (and can leave that Pod behind if interrupted before `--rm` completes; never give a diagnostic Pod labels matched by an existing Service selector in a live namespace) ([kubectl run](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_run/)), and `kubectl debug` permanently mutates the target Pod by adding an ephemeral container to `spec.ephemeralContainers` that cannot be removed without recreating the Pod ([kubectl debug](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_debug/), [Ephemeral Containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/ephemeral-containers/)). Do not use `kubectl debug --copy-to` to check listening sockets on a live backend: the copy runs in its own Pod network namespace (so it cannot show the original Pod's sockets) and clones the Pod's volumes, regular containers, and init containers by default, which can write to shared persistent storage alongside the live workload ([`debug.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/debug/debug.go), [Persistent Volumes: Access Modes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes)).

```bash
# Active test syntax: creates and deletes TEST_POD_NAME in NAMESPACE (flags before "--"; non-TTY safe "-i")
kubectl run TEST_POD_NAME -n NAMESPACE --rm -i --image=busybox:1.36 --restart=Never -- \
  wget -qO- --timeout=3 http://SERVICE_NAME

# Disposable lab only (after Setup and Task 1): permanently attaches an ephemeral container to one lab web Pod
WEB_POD=$(svcx get pod -l app=web -o jsonpath='{.items[0].metadata.name}') &&
svcx debug -i "${WEB_POD:?set WEB_POD first}" --image=busybox:1.36 -- netstat -tln
```

In `busybox:1.36`, `nslookup` expands the search list only for names with no dots (`add_query_with_search` skips search domains for any dotted name, independent of `ndots:5`), and when it batches search queries it returns a non-zero exit status if any query gets `NXDOMAIN`, even when another query succeeded ([BusyBox `nslookup.c` search](https://github.com/mirror/busybox/blob/1_36_stable/networking/nslookup.c#L797-L817), [exit status](https://github.com/mirror/busybox/blob/1_36_stable/networking/nslookup.c#L635-L644)). Querying the absolute Service name with a trailing dot avoids BusyBox search expansion and also matches the absolute-name rule for applications using the Pod's `ndots:5` resolver; compare the answer with the Service's ClusterIP. On the private lab cluster created in [Setup](#setup) after [Task 1](#task-1-workload-clients-and-a-clusterip-with-a-named-targetport), using the `svcx` helper defined in Setup:

```bash
svcx exec client-cp -- nslookup web.services-lab.svc.cluster.local.
```

Only after Service, selector, EndpointSlice, DNS, and Pod socket checks look healthy should you inspect kube-proxy rules on a node ([iptables proxier (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go)):

```bash
# Node inspection syntax (replace uppercase placeholders)
# 1. Read the Service ClusterIP
kubectl get svc SERVICE_NAME -o jsonpath='{.spec.clusterIP}{"\n"}'

# 2. Open a shell on the node (on kind: docker exec -it NODE_NAME bash)
ssh USER@NODE_HOST

# 3. Search iptables rules for SERVICE_IP (example IP: 10.96.45.123)
sudo iptables-save | grep SERVICE_IP
# Normal Service jumps to KUBE-SVC-* (Cluster policy) or KUBE-SVL-* (Local policy):
# -A KUBE-SERVICES -d 10.96.45.123/32 -p tcp -m comment --comment "default/web-service cluster IP" -m tcp --dport 80 -j KUBE-SVC-XXXXXXXXXXXXXXXX
# A Service with no endpoints gets a REJECT rule in the filter table:
# ... --comment "default/web-service has no endpoints" ... -j REJECT
# A Local-policy Service with no local endpoints gets a DROP rule in the filter table:
# ... --comment "default/web-service has no local endpoints" ... -j DROP

# 4. Follow the actual jump target (KUBE-SVC-* or KUBE-SVL-*) to see endpoint probabilities
sudo iptables-save | grep CHAIN_HASH

# 5. Inspect a KUBE-SEP-* (Service Endpoint) chain for the DNAT rule to the Pod IP
sudo iptables-save | grep ENDPOINT_HASH
# -A KUBE-SEP-YYYYYYYYYYYYYYYY -p tcp -m comment --comment default/web-service -m tcp -j DNAT --to-destination 10.244.1.5:8080
```

On a cluster running `nftables` mode, inspect the IP-family-specific `kube-proxy` table: `sudo nft list table ip kube-proxy | grep SERVICE_IP` for IPv4 or `sudo nft list table ip6 kube-proxy | grep SERVICE_IP` for IPv6 ([nftables proxier (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/nftables/proxier.go)). On a legacy cluster still running deprecated `ipvs` mode, `sudo ipvsadm -Ln -t SERVICE_IP:PORT` lists the virtual server and real backend servers. To check which mode a kubeadm or kind cluster uses, read `kubectl -n kube-system get configmap kube-proxy -o yaml` or the kube-proxy log line `Using iptables Proxier` ([kube-proxy Linux startup (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-proxy/app/server_linux.go)).

## Worked Example: Trace a Service Failure End to End

Walk the request path in seven fixed steps so each check eliminates one whole layer before you touch the next. The preview commands below use uppercase placeholders (`SERVICE_NAME`, `NAMESPACE`, `POD_NAME`, `SERVICE_IP`). Steps 1–3, 6, and 7 are read-only; step 5's `svcx debug` example runs only in the disposable lab and permanently adds an ephemeral container to that lab Pod.

1. **Check the Service contract** (namespace, type, ClusterIP, port, and `targetPort`):

```bash
kubectl get svc SERVICE_NAME -n NAMESPACE -o wide
```

2. **Compare the Service selector with actual Pod labels** in the same namespace:

```bash
kubectl get svc SERVICE_NAME -n NAMESPACE -o jsonpath='{.spec.selector}{"\n"}'
kubectl get pods -n NAMESPACE --show-labels
kubectl get pods -n NAMESPACE --selector=app=web,tier=frontend
```

3. **Inspect EndpointSlices**, reading `-o yaml` when you need `ready`, `serving`, and `terminating` conditions as well as `nodeName` ([`describe.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/describe/describe.go)):

```bash
kubectl get endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME -o wide
kubectl get endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME -o yaml
```

4. **Test DNS and HTTP separately from the affected client Pod** on a live workload, because a NetworkPolicy can isolate the real client while a generic test Pod succeeds, and `Local` traffic policies depend on the client's node ([Network Policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#the-two-sorts-of-pod-isolation), [DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#pod-s-dns-policy)). Do not copy the affected client's labels onto a diagnostic Pod in a live namespace unless you first confirm no existing Service selector in that namespace matches those labels: if the client also serves traffic behind a Service with a numeric `targetPort`, Kubernetes can mark the running diagnostic container ready and route live requests to it where nothing is listening ([Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#defining-a-service), [Probe results](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#probe-results)). Keep standalone test Pods in a disposable lab (like `client-cp` and `client-worker` below). On the private lab cluster created in [Setup](#setup) after [Task 1](#task-1-workload-clients-and-a-clusterip-with-a-named-targetport), using the `svcx` and `svcx_wait_http` lab helpers defined in Setup, run each line separately:

```bash
svcx exec client-cp -- nslookup web.services-lab.svc.cluster.local.
svcx_wait_http client-cp http://web
```

5. **Verify the listening socket on the specific failing backend Pod** (named from the EndpointSlice `targetRef.name`, rather than indexing `.items[0]` with a broad label selector). First inspect declared container ports (`kubectl get pod`) and, when the container image already includes `ss` or `netstat`, check its sockets directly with `kubectl exec`. Only when a minimal container has no socket tool — and only on a Pod you are authorized to modify — attach an ephemeral container with `kubectl debug`, which permanently appends to `spec.ephemeralContainers` until the Pod is recreated ([Ephemeral Containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/ephemeral-containers/)). Avoid `--copy-to` on live backends: the copy has a separate Pod network namespace and retains the Pod's volumes, containers, and init containers by default, risking writes to shared persistent storage ([`debug.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/debug/debug.go)):

```bash
# Read-only container port spec and in-container socket check (syntax; replace placeholders)
kubectl get pod POD_NAME -n NAMESPACE -o jsonpath='{.spec.containers[*].ports}{"\n"}'
kubectl exec POD_NAME -n NAMESPACE -- ss -tln

# Disposable lab only (after Setup and Task 1): ephemeral container when the image lacks ss/netstat
WEB_POD=$(svcx get pod -l app=web -o jsonpath='{.items[0].metadata.name}') &&
svcx debug -i "${WEB_POD:?set WEB_POD first}" --image=busybox:1.36 -- netstat -tln
```

6. **Inspect the node data plane** if every API object and Pod socket is healthy. Follow the actual jump (`KUBE-SVC-*` for `Cluster` policy, `KUBE-SVL-*` for `Local` policy) and check the `filter` table for `REJECT` (`has no endpoints`) or `DROP` (`has no local endpoints`) ([iptables proxier (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go)):

```bash
kubectl get svc SERVICE_NAME -n NAMESPACE -o jsonpath='{.spec.clusterIP}{"\n"}'
sudo iptables-save | grep SERVICE_IP                      # iptables mode (KUBE-SERVICES, KUBE-SVC-*, KUBE-SVL-*, filter)
sudo nft list table ip kube-proxy | grep SERVICE_IP       # nftables mode (IPv4; use ip6 for IPv6)
```

On a cluster still using the deprecated `ipvs` mode, compare the virtual server table with the EndpointSlice addresses:

```bash
sudo ipvsadm -Ln
sudo ipvsadm -Ln -t SERVICE_IP:PORT
```

7. **Check the external entry layer** for `NodePort` and `LoadBalancer` Services (node port number, host firewall, `.status.loadBalancer.ingress`, and `externalTrafficPolicy`):

```bash
kubectl get svc SERVICE_NAME -n NAMESPACE -o jsonpath='{.spec.type}{" "}{.spec.ports[0].nodePort}{" "}{.spec.externalTrafficPolicy}{"\n"}'
kubectl describe svc SERVICE_NAME -n NAMESPACE
```

Lesson advice. Keep this exact order — Service contract, selector, EndpointSlice, affected-client DNS and HTTP, Pod socket, node data plane, external edge — and after every repair re-run the check from the failing layer to prove the fix worked.

## Patterns & Anti-Patterns

Lesson advice. Design Services from the narrowest exposure outward: keep internal workloads `ClusterIP`, expose multi-service HTTP traffic through Ingress or Gateway API instead of piling up NodePorts, and use headless Services only when clients intentionally own peer discovery.

| Pattern | When to Use | Why It Works | Scaling Consideration |
|---|---|---|---|
| ClusterIP for internal APIs | Backend called only by in-cluster Pods | Keeps exposure private with a stable VIP and DNS name | Pair with readiness probes so EndpointSlices track healthy Pods |
| NodePort for labs or explicit exam tasks | Quick external access without a cloud LB | Opens the same port on every node | Confirm node firewalls and avoid unnecessary fixed ports |
| LoadBalancer for cloud edge entry | Dedicated external TCP/UDP or edge IP | External controller manages provisioning and health checks | Understand cloud cost, `loadBalancerClass`, and `allocateLoadBalancerNodePorts` |
| Headless Service for client-side discovery | Peer-aware apps or StatefulSets | DNS publishes individual Pod IPs (ready by default, or all matching when `publishNotReadyAddresses: true`) | Application must handle balancing, retries, and DNS TTLs |
| EndpointSlice-first debugging | Any Service backend investigation | Shows modern conditions (`ready`, `serving`, `terminating`), node names, and dual-stack data | Legacy `v1 Endpoints` truncates above 1,000 endpoints and omits newer fields |

| Anti-Pattern | What Goes Wrong | Better Alternative |
|---|---|---|
| Hardcoding Pod IPs in client config | Rollouts and reschedules break traffic | Use Service DNS names |
| Making every Service a `NodePort` | Widens attack surface and firewall sprawl | Keep backends `ClusterIP` behind a controlled edge |
| Assuming `port` equals `targetPort` | Traffic hits the Service but misses the container socket | Set `targetPort` to the container's listening port or port name |
| Putting an IPv4 address in `ExternalName` | DNS treats it as a hostname and cannot resolve it | Use a selectorless Service with custom EndpointSlices |
| Treating `ClientIP` affinity as durable state | Pod deletion drops in-memory state | Store session state in an external datastore |
| Debugging kube-proxy before EndpointSlices | Wastes time below an empty backend list | Check Service, selector, EndpointSlice, and readiness first |

## Decision Framework

Lesson advice. Work backward from the caller to pick the simplest Service type that satisfies the requirement.

```text
Need to expose a workload?
    │
    ├── Only Pods inside the cluster call it?
    │       └── Use ClusterIP with Service DNS.
    │
    ├── Client must discover individual Pod IPs?
    │       └── Use a headless Service (clusterIP: None).
    │
    ├── Need a DNS alias to an external hostname?
    │       └── Use ExternalName (never a raw IP string).
    │
    ├── Need a Service in front of fixed external IPs?
    │       └── Use a selectorless Service + manual EndpointSlices.
    │
    ├── Need quick external access or an exam-specified node port?
    │       └── Use NodePort and check node firewalls.
    │
    └── Need cloud-managed external load balancing?
            └── Use LoadBalancer, or Ingress/Gateway API for HTTP routing.
```

| Decision Question | Prefer This | Avoid This | Reasoning |
|---|---|---|---|
| Do clients live inside the cluster? | `ClusterIP` | `NodePort` by habit | Internal-only exposure limits blast radius |
| Do clients want one load-balanced VIP? | Normal `ClusterIP` | Headless Service | Kernel rules balance across ready endpoints automatically |
| Do clients need individual Pod addresses? | Headless Service | Scraping API objects from app code | DNS exposes ready Pod records natively |
| Need source IP arriving at the node on external traffic? | `externalTrafficPolicy: Local` with planned Pod placement, LB health checks, and a pass-through (non-proxying) LB | Assuming every node forwards or that `Local` undoes an upstream proxy LB | `Local` avoids node SNAT but drops traffic on nodes without local endpoints and cannot restore an IP already replaced by a proxy LB |
| Need locality without dropping traffic? | `trafficDistribution: PreferSameNode` or `PreferSameZone` | `internalTrafficPolicy: Local` | `trafficDistribution` falls back cluster-wide; `Local` drops |

## Did You Know?

1. **EndpointSlices graduated to stable in Kubernetes 1.21, and `v1 Endpoints` has been deprecated since 1.33**: read EndpointSlices first because `v1 Endpoints` lacks dual-stack and `trafficDistribution` support and truncates above 1,000 endpoints ([EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/), [Service: Endpoints](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#endpoints)). <!-- exam-version-literal: historical 1.21 1.33 -->
2. **Both NodePorts and ClusterIPs split allocation into lower static and upper dynamic bands**: for the default NodePort range `30000-32767`, automatic assignment starts in `30086-32767` and falls back to `30000-30085` only when full ([Service: NodePort](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#avoid-nodeport-collisions), [Service ClusterIP allocation](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/cluster-ip-allocation/)).
3. **kube-proxy IPVS mode has been deprecated since 1.35**: `iptables` remains the default when unspecified in 1.37 (with a warning naming 1.40 as the switch to `nftables`), while `ipvs` is planned to be disabled by default in 1.40 and removed in 1.43 ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-mode-ipvs), [kube-proxy Linux startup (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-proxy/app/server_linux.go)). <!-- exam-version-literal: historical 1.35 1.37 1.40 1.43 -->
4. **ClusterIPs are virtual destinations not answered by a single host** ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#ip-address-assignment-to-services)): Lesson advice. Test Services with requests to the configured Service protocol and port rather than ICMP ping.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---|---|---|
| Selector mismatch leaves a Service with no endpoints | Deployment labels and Service selectors drift or differ in namespace | Compare `spec.selector`, `kubectl get pods --show-labels`, and EndpointSlices in the same namespace |
| `targetPort` points to the wrong socket | Service `port` is confused with the container's listening port | Set `targetPort` to the container's actual listening port or port name |
| `ClusterIP` used for external access | `ClusterIP` is the default when `spec.type` is omitted | Switch to `NodePort`, `LoadBalancer`, Ingress, or Gateway API as required |
| `NodePort` unreachable from outside | Host firewall, security group, or `nodePortAddresses` (such as `nftables` primary-address default) blocks that IP/port | Verify the NodePort value, primary vs. secondary node IP (`nodePortAddresses`), and firewall rules |
| Cross-namespace call uses a short name | DNS search path checks the caller's namespace first | Use `<service>.<namespace>` or `<service>.<namespace>.svc.cluster.local.` |
| Session affinity treated as durable storage | Stickiness hides in-memory state until a Pod restarts | Move persistent session data to an external store |
| `kubectl describe endpointslices` used to check `serving`/`terminating` | `describe` shows `Ready` (and fields like `Addresses`, `TargetRef`, `NodeName`) but omits `Serving` and `Terminating` in Kubernetes 1.37 <!-- exam-version-literal: historical 1.37 --> | Use `kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME -o yaml` |
| `kubectl create service` used for an existing Deployment | Looks like a shortcut for `expose` | It writes `app=<service name>`; use `kubectl expose` or repair with `kubectl set selector` |
| `internalTrafficPolicy: Local` set for "better latency" | Sounds like a soft preference | It drops ClusterIP traffic on nodes with no local endpoint; use `trafficDistribution: PreferSameNode` for fallback |

## Quiz

<details>
<summary>1. A developer has a Service with <code>port: 80</code> and <code>targetPort: 8080</code>, but their app container listens on port 80. Users report connection refused when hitting the Service. What went wrong and how would you fix it?</summary>

The Service accepts connections on port `80` and forwards them to port `8080` on each selected Pod. Because the container listens on port `80`, nothing accepts connections on `8080`, so the Pod refuses the connection even though DNS and EndpointSlices are healthy ([Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)). Fix the mismatch by changing `targetPort` to `80` (or to the container's named port), or update the application and container configuration so the process actually listens on `8080`.

</details>

<details>
<summary>2. You deploy a new microservice and create a Service for it, but <code>kubectl get endpointslices -l kubernetes.io/service-name=SERVICE_NAME</code> shows <code>&lt;unset&gt;</code> in the <code>ENDPOINTS</code> column. The Pods are running and show <code>1/1 READY</code>. Walk through your debugging process.</summary>

Running, ready Pods with an empty EndpointSlice usually mean the Service selector does not match those Pods in the same namespace. Inspect `kubectl get svc SERVICE_NAME -o jsonpath='{.spec.selector}{"\n"}'` and compare it with `kubectl get pods --show-labels`. Confirm the Service and Pods live in the same namespace, because Services never select Pods across namespaces ([Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)). If the Service was created with `kubectl create service`, its selector is `app=<service name>`. Repair the selector (or labels) and confirm the EndpointSlice now lists the Pod IPs.

</details>

<details>
<summary>3. A frontend was created as a ClusterIP Service, but external users cannot reach it. What is wrong, what are the options, and what trade-offs should you consider?</summary>

`ClusterIP` is internal-only by design ([Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#publishing-services-service-types)). To expose it externally, `NodePort` opens a high port (`30000-32767` by default) on every node and requires firewall access; `LoadBalancer` delegates external IP provisioning to a cloud or cluster load-balancer controller; and Ingress or Gateway API provides HTTP host and path routing in front of Services without giving every workload its own external load balancer.

</details>

<details>
<summary>4. During a CKA task, you need to expose <code>payment-api</code> as a NodePort Service on Service port 80, target container port 3000, and NodePort 30100. What would you create, and what happens if you omit <code>targetPort</code>?</summary>

Create a `NodePort` Service selecting the `payment-api` Pods with `port: 80`, `targetPort: 3000`, and `nodePort: 30100` (via YAML, `kubectl expose ... --overrides`, or patching after `expose`). If you omit `targetPort`, Kubernetes defaults it to `port` (`80`), forwarding traffic to port `80` instead of `3000`, which causes connection refused ([Service defaults (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go)).

</details>

<details>
<summary>5. A Pod in namespace <code>frontend</code> can reach <code>api.backend</code>, but <code>api</code> fails. Explain why, and explain how to write an absolute DNS name that skips search-path expansion.</summary>

A Pod's `/etc/resolv.conf` puts its own namespace first in the search list (`frontend.svc.cluster.local`), so the short name `api` resolves to `api.frontend.svc.cluster.local` ([DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#namespaces-of-services)). Including the target namespace (`api.backend`) resolves to `api.backend.svc.cluster.local`. Because Pod resolvers default to `options ndots:5`, even `api.backend.svc.cluster.local` (4 dots) tries search suffixes first; add a trailing dot (`api.backend.svc.cluster.local.`) for an absolute DNS query on a `cluster.local` cluster.

</details>

<details>
<summary>6. Your team enables <code>externalTrafficPolicy: Local</code> on a NodePort Service, and external clients hitting some node IPs time out. What should you inspect before changing DNS?</summary>

With `externalTrafficPolicy: Local` in iptables and nftables modes, a node forwards external traffic only to its own local endpoints (ready ones, or serving-and-terminating ones when none is ready) and drops traffic on nodes with neither while another node still has a usable endpoint ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#external-traffic-policy)). Inspect Pod placement, EndpointSlice YAML (`ready`, `serving`, `terminating`, and `nodeName`), `externalTrafficPolicy`, and external load-balancer health checks (`healthCheckNodePort`).

</details>

<details>
<summary>7. A latency-sensitive cache Service uses <code>trafficDistribution: PreferSameNode</code> on a Kubernetes {{exam-version cka}} cluster, but clients still sometimes reach remote Pods. Is the Service broken?</summary>

Not necessarily. When `trafficDistribution: PreferSameNode` governs routing, it prefers ready endpoints on the client's own node and falls back to the same zone and then cluster-wide when no local ready endpoint exists, so a client on a node without a ready cache Pod is expected to reach a remote Pod ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#traffic-distribution)). If a ready local Pod *does* exist on the client's node and traffic still goes remote, check whether the Service carries the `service.kubernetes.io/topology-mode: Auto` annotation, which takes precedence over `trafficDistribution` ([Comparison with topology-mode](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#comparison-with-service-kubernetes-io-topology-mode-auto)). If strict node-local routing is required, `internalTrafficPolicy: Local` enforces it, at the cost of dropping ClusterIP traffic on nodes without a local endpoint — so run a DaemonSet covering the client nodes (since topology spread constraints do not guarantee every node has a Pod when replicas are fewer than nodes or Pods are removed) and monitor local readiness ([DaemonSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/daemonset/), [Topology Spread Constraints](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/topology-spread-constraints/#known-limitations)). Keep `PreferSameNode` when remote fallback is required.

</details>

<details>
<summary>8. Every Service, selector, EndpointSlice, DNS lookup, and Pod socket looks correct, but traffic to the ClusterIP still times out on one node. How would you debug kube-proxy evidence across iptables, nftables, and deprecated IPVS modes?</summary>

First confirm the cluster's kube-proxy mode (from the `kube-proxy` ConfigMap or kube-proxy startup logs). In `iptables` mode, search `iptables-save` for the Service ClusterIP, follow the actual jump (`KUBE-SVC-*` for `Cluster` policy or `KUBE-SVL-*` for `Local` policy) to `KUBE-SEP-*` DNAT rules, and inspect the `filter` table for `REJECT` (`has no endpoints`) or `DROP` (`has no local endpoints`) ([iptables proxier (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go)). In `nftables` mode, inspect `nft list table ip kube-proxy` for IPv4 or `nft list table ip6 kube-proxy` for IPv6 ([nftables proxier (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/nftables/proxier.go)). In deprecated `ipvs` mode, inspect `ipvsadm -Ln` for the virtual server and real backend entries.

</details>

## Hands-On Exercise

In this exercise you build every Service type taught in this module against one small nginx workload, break a selector and repair it, and watch `internalTrafficPolicy: Local` drop traffic on a node with no local backend. Every task has a clear goal, a hint, a hidden solution, and a check that fails if your work is incomplete or wrong.

Each expected result is checked on Kubernetes 1.37 and kind v0.33.0. <!-- exam-version-literal: example 1.37 -->

The lab uses two pinned container images: `nginx:1.30` (listens on port `80` and serves `<title>Welcome to nginx!</title>`) and `busybox:1.36` (provides `wget` and `nslookup` with no extra install; `1.36` is BusyBox's version, not a Kubernetes minor).

### Setup

You need a running Docker daemon, `kind` v0.33.0, and a `kubectl` client from 1.36 to 1.38 (within one minor version of the Kubernetes 1.37 server, per the [Version Skew Policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl)). Run the entire exercise in one Bash session. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The Setup block below creates an isolated two-node kind cluster (`control-plane` and `worker`) from the pinned `kindest/node:v1.37.0` digest in `docs/pins/kubernetes.yaml`. It stores its `kubeconfig`, `kubectl` cache, kind config, and Docker daemon ID (`docker-id`) inside a private `mktemp -d` directory under `/tmp`, so your existing kubeconfig and clusters are never modified.

Setup also defines five helpers in your shell:

- **`svcx`**: wraps `kubectl` with `KUBERC=off` (ignoring any local `kuberc` defaults or aliases) pinned to this run's kubeconfig, cache, context, and `services-lab` namespace. It refuses to run unless Setup finished cleanly (`SVCX_READY=true`) and `SVCX_DIR`/`SVCX_CLUSTER` are set, so a command copied into another terminal — or run after a failed Setup — cannot touch another cluster or half-built lab.
- **`svcx_wait_ready <service> <count>`**: verifies the Service exists, waits for at least one EndpointSlice to exist (even when `<count>` is `0`), and counts **distinct** ready endpoint addresses without ignoring command errors ([EndpointSlices: Duplicate endpoints](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#duplicate-endpoints)).
- **`svcx_must_fail '<expected text>' <command...>`**: passes only when `<command>` exits non-zero **and** its output contains `<expected text>`.
- **`svcx_wait_http <client-pod> <url> [timeout|refused <expected-ip>]`**: polls up to 15 times (1 second apart) so kube-proxy has time to sync rules, confirming either the exact nginx title `<title>Welcome to nginx!</title>`, a download timeout (`wget: download timed out`), or an exact IP connection refusal (`wget: can't connect to remote host (<expected-ip>): Connection refused`).
- **`svcx_reset_failed_setup`**: guarded recovery helper that removes only an incomplete Setup directory (`SVCX_CREATED` not `true`, matching `/tmp/cka-svcx.<8 chars>` and `docker-id`) and clears `SVCX_DIR`, `SVCX_CLUSTER`, and `SVCX_DOCKER_ID` so you can retry Setup safely.

```bash
svcx() {
  [[ ${SVCX_READY:-} == true ]] || { echo 'Run the Setup block until it finishes cleanly first.' >&2; return 1; }
  KUBERC=off command kubectl --kubeconfig "${SVCX_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "${SVCX_DIR:?run the Setup block first}/cache" \
    --context "kind-${SVCX_CLUSTER:?run the Setup block first}" --namespace services-lab "$@"
}
svcx_wait_ready() {  # usage: svcx_wait_ready <service> <unique ready addresses>
  local slices out count rc=none attempt
  svcx get service "$1" -o name >/dev/null || return 1
  for attempt in {1..30}; do
    rc=0
    slices=$(svcx get endpointslices -l "kubernetes.io/service-name=$1" -o name) || rc=$?
    if [[ $rc -eq 0 && -n $slices ]]; then
      out=$(svcx get endpointslices -l "kubernetes.io/service-name=$1" \
        -o jsonpath='{range .items[*]}{range .endpoints[*]}{.conditions.ready}{" "}{.addresses[*]}{"\n"}{end}{end}') || rc=$?
      if [[ $rc -eq 0 ]]; then
        count=$(awk '$1 == "true" { for (i = 2; i <= NF; i++) if (!seen[$i]++) n++ } END { print n + 0 }' <<<"$out") || rc=$?
        if [[ $rc -eq 0 && $count =~ ^[0-9]+$ && $count -eq $2 ]]; then
          echo "PASS: $1 has $2 ready endpoints"
          return 0
        fi
      fi
    fi
    sleep 2
  done
  echo "FAIL: $1 did not reach $2 ready endpoints (last exit $rc, last ready count ${count:-none})" >&2
  return 1
}
svcx_must_fail() {  # usage: svcx_must_fail '<text the error must contain>' <command...>
  local out
  if out=$("${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
svcx_wait_http() {  # usage: svcx_wait_http <client> <url> [timeout|refused <ip>]
  local attempt out mode=${3:-ok} expected_ip=${4:-}
  for attempt in {1..15}; do
    if out=$(svcx exec "$1" -- wget -qO- --timeout=3 "$2" 2>&1); then
      if [[ $mode == ok && $out == *'<title>Welcome to nginx!</title>'* ]]; then
        printf '%s\n' '<title>Welcome to nginx!</title>'
        return 0
      fi
    elif [[ $mode == timeout && $out == *'wget: download timed out'* ]]; then
      printf 'Failed as expected: %s\n' "$out"
      return 0
    elif [[ $mode == refused && -n $expected_ip && $out == *"wget: can't connect to remote host ($expected_ip): Connection refused"* ]]; then
      printf 'Failed as expected: %s\n' "$out"
      return 0
    fi
    sleep 1
  done
  printf 'FAIL: %s from %s expected %s, last response:\n%s\n' "$2" "$1" "$mode" "$out" >&2
  return 1
}
svcx_reset_failed_setup() {
  local recorded extra
  if [[ ${SVCX_CREATED:-} == true ]]; then
    echo 'Cluster creation succeeded (SVCX_CREATED=true); run the Cleanup block below instead.' >&2; return 1
  fi
  if [[ ! ${SVCX_DIR:-} =~ ^/tmp/cka-svcx\.[[:alnum:]]{8}$ || ! -d $SVCX_DIR || ! -f $SVCX_DIR/docker-id ]]; then
    echo 'No incomplete Setup directory to reset; nothing removed.' >&2; return 1
  fi
  if ! recorded=$(<"$SVCX_DIR/docker-id") || [[ -z $recorded || $recorded != "${SVCX_DOCKER_ID:-}" ]]; then
    echo "The daemon record $SVCX_DIR/docker-id is missing or differs from SVCX_DOCKER_ID; nothing removed." >&2; return 1
  fi
  rm -f -- "${SVCX_DIR:?run the Setup block first}/kubeconfig" "${SVCX_DIR:?run the Setup block first}/kind-config.yaml" &&
    if ! extra=$(find "${SVCX_DIR:?run the Setup block first}" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
      echo "$SVCX_DIR holds unexpected files (${extra:-unreadable}); move them out and retry." >&2; return 1
    fi &&
    : "${SVCX_DIR:?run the Setup block first}" && rm -f -- "$SVCX_DIR/docker-id" && rmdir -- "${SVCX_DIR:?run the Setup block first}" || { : "${SVCX_DIR:?run the Setup block first}" && printf '%s\n' "$recorded" > "$SVCX_DIR/docker-id"; false; } || return
  unset SVCX_DIR SVCX_CLUSTER SVCX_DOCKER_ID
  echo 'Cleared the incomplete Setup directory; you can retry Setup now.'
}
svcx_minor=$(KUBERC=off command kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${SVCX_CREATED:-} || -n ${SVCX_DIR:-} || -n ${SVCX_READY:-} ]]; then
  echo "This shell already records lab cluster '${SVCX_CLUSTER:-unknown}'; run the entire Cleanup block below in this shell before retrying Setup. If cluster creation failed, follow the recovery steps just after Setup instead." >&2; false
elif [[ -z $svcx_minor || $svcx_minor -lt 36 || $svcx_minor -gt 38 ]]; then
  echo "kubectl client minor '${svcx_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! command -v kind >/dev/null 2>&1; then
  echo 'This lab needs kind v0.33.0; install it first.' >&2; false
elif ! docker info >/dev/null 2>&1; then
  echo 'This lab needs a running Docker daemon; start it first.' >&2; false
elif ! SVCX_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $SVCX_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset SVCX_DOCKER_ID; false
else
  SVCX_DIR=$(mktemp -d /tmp/cka-svcx.XXXXXXXX) &&
    SVCX_CLUSTER=cka-svcx-$(printf %s "${SVCX_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    : "${SVCX_DIR:?run the Setup block first}" && printf '%s\n' "$SVCX_DOCKER_ID" > "$SVCX_DIR/docker-id" &&
    printf 'SVCX_DIR=%s\nSVCX_CLUSTER=%s\nSVCX_DOCKER_ID=%s\n' "$SVCX_DIR" "$SVCX_CLUSTER" "$SVCX_DOCKER_ID" &&
    printf '%s\n' 'kind: Cluster' 'apiVersion: kind.x-k8s.io/v1alpha4' 'nodes:' \
      '- role: control-plane' '- role: worker' >"${SVCX_DIR:?run the Setup block first}/kind-config.yaml" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "${SVCX_CLUSTER:?run the Setup block first}" \
      --config "${SVCX_DIR:?run the Setup block first}/kind-config.yaml" --kubeconfig "${SVCX_DIR:?run the Setup block first}/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    SVCX_CREATED=true &&
    SVCX_CP=$SVCX_CLUSTER-control-plane &&
    SVCX_WORKER=$SVCX_CLUSTER-worker &&
    KUBERC=off command kubectl --kubeconfig "${SVCX_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${SVCX_DIR:?run the Setup block first}/cache" \
      --context "kind-${SVCX_CLUSTER:?run the Setup block first}" wait --for=condition=Ready "node/${SVCX_CP:?run the Setup block first}" "node/${SVCX_WORKER:?run the Setup block first}" --timeout=180s &&
    KUBERC=off command kubectl --kubeconfig "${SVCX_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${SVCX_DIR:?run the Setup block first}/cache" \
      --context "kind-${SVCX_CLUSTER:?run the Setup block first}" -n kube-system wait --for=condition=Available deployment/coredns --timeout=180s &&
    KUBERC=off command kubectl --kubeconfig "${SVCX_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${SVCX_DIR:?run the Setup block first}/cache" \
      --context "kind-${SVCX_CLUSTER:?run the Setup block first}" create namespace services-lab &&
    KUBERC=off command kubectl --kubeconfig "${SVCX_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${SVCX_DIR:?run the Setup block first}/cache" \
      --context "kind-${SVCX_CLUSTER:?run the Setup block first}" version &&
    SVCX_READY=true
fi
```

Continue only when Setup prints `SVCX_DIR=...`, `SVCX_CLUSTER=...`, `SVCX_DOCKER_ID=...`, both `node/... condition met`, `deployment.apps/coredns condition met`, `namespace/services-lab created`, and `Server Version: v1.37.0`. Because this cluster has a worker node, kind keeps the `node-role.kubernetes.io/control-plane:NoSchedule` taint on `$SVCX_CP` ([kind kubeadm init, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/create/actions/kubeadminit/init.go)).

If Setup fails, pick the matching recovery step so a second try of Setup works cleanly:

- **Prerequisite check failed (`kubectl`, `kind`, or Docker)**: Setup did not create a run directory. Fix the missing prerequisite and run Setup again.
- **Setup interrupted between `mktemp -d` and writing `$SVCX_DIR/docker-id`**: `SVCX_DIR` is set without `docker-id`, so Setup's retry guard, `svcx_reset_failed_setup`, and Cleanup all refuse that incomplete state. Start a fresh Bash session and leave the unverified directory alone.
- **`kind create cluster` succeeded (`SVCX_CREATED=true`), then a node wait, CoreDNS wait, or namespace command failed**: `SVCX_READY` stays unset so `svcx` refuses task commands. Run the [Cleanup](#cleanup) block below to remove the cluster and run directory, then retry Setup.
- **`kind create cluster` failed because nodes already exist for `$SVCX_CLUSTER`**: that cluster is not yours. Run `svcx_reset_failed_setup` to clear only this run's directory and shell variables, then retry Setup for a fresh name.
- **`kind create cluster` failed for any other reason**: confirm `docker info --format '{{.ID}}'` still prints `$SVCX_DOCKER_ID`, then inspect `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and check node container timestamps with `docker ps -a --filter "name=^/$SVCX_CLUSTER-" --format '{{.Names}} {{.CreatedAt}}'` ([kind create.go, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/create/create.go)). A matching cluster name alone does not prove ownership because kind can fail before checking names or lowercasing a suffix can match another name; only set `SVCX_CREATED=true` and run the [Cleanup](#cleanup) block after confirming the containers were created during this Setup attempt. If `kind get clusters` succeeds and does not list `$SVCX_CLUSTER`, run `svcx_reset_failed_setup` and retry Setup.

### Task 1: Workload, Clients, and a ClusterIP With a Named `targetPort`

**Goal**: Inside namespace `services-lab` (using `svcx`), create:

1. Deployment `web` running 2 replicas of `nginx:1.30`, labeled `app=web`, with container port `80` named `http`, pinned to `$SVCX_WORKER` via `kubernetes.io/hostname`.
2. Client Pod `client-worker` running `busybox:1.36` (`sleep 3600`), pinned to `$SVCX_WORKER`.
3. Client Pod `client-cp` running `busybox:1.36` (`sleep 3600`), pinned to `$SVCX_CP` with a toleration for `node-role.kubernetes.io/control-plane:NoSchedule`.
4. ClusterIP Service `web` selecting `app=web`, exposing port `80` (named `web`) with `targetPort: http`.

<details>
<summary>Hint</summary>

Pin Pods to a specific node with `spec.nodeSelector: {"kubernetes.io/hostname": ...}`. On `client-cp`, add a toleration with `key: node-role.kubernetes.io/control-plane`, `operator: Exists`, and `effect: NoSchedule`. In the Service manifest, set `targetPort: http` to match the container port name.

</details>

<details>
<summary>Solution</summary>

```bash
svcx apply -f - <<EOF &&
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
      nodeSelector:
        kubernetes.io/hostname: ${SVCX_WORKER:?run the Setup block first}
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
  name: client-worker
spec:
  nodeSelector:
    kubernetes.io/hostname: ${SVCX_WORKER:?run the Setup block first}
  containers:
  - name: busybox
    image: busybox:1.36
    command: ["sleep", "3600"]
---
apiVersion: v1
kind: Pod
metadata:
  name: client-cp
spec:
  nodeSelector:
    kubernetes.io/hostname: ${SVCX_CP:?run the Setup block first}
  tolerations:
  - key: node-role.kubernetes.io/control-plane
    operator: Exists
    effect: NoSchedule
  containers:
  - name: busybox
    image: busybox:1.36
    command: ["sleep", "3600"]
---
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  selector:
    app: web
  ports:
  - name: web
    port: 80
    targetPort: http
EOF
svcx wait --for=condition=Available deployment/web --timeout=180s &&
svcx wait --for=condition=Ready pod/client-worker pod/client-cp --timeout=180s
```

</details>

**Check**: verify `deployment/web` (2 desired and available replicas), placement, ClusterIP, named `targetPort` resolution in EndpointSlices, DNS resolution, HTTP reachability, and the `ServiceCIDR`/`IPAddress` allocation record:

```bash
dep_rep=$(svcx get deployment web -o jsonpath='{.spec.replicas}:{.status.availableReplicas}') &&
[[ $dep_rep == "2:2" ]] &&
svcx get pods -o wide &&
svcx get svc web &&
cw_node=$(svcx get pod client-worker -o jsonpath='{.spec.nodeName}') &&
[[ $cw_node == "$SVCX_WORKER" ]] &&
cp_node=$(svcx get pod client-cp -o jsonpath='{.spec.nodeName}') &&
[[ $cp_node == "$SVCX_CP" ]] &&
web_nodes=$(svcx get pods -l app=web -o jsonpath='{.items[*].spec.nodeName}') &&
[[ -n $web_nodes ]] &&
{ ok=true; n=0; for node in $web_nodes; do (( ++n )); [[ $node == "$SVCX_WORKER" ]] || ok=false; done; (( n == 2 )) && $ok; } &&
web_spec=$(svcx get svc web -o jsonpath='{.spec.type}:{.spec.ports[0].port}:{.spec.ports[0].targetPort}') &&
[[ $web_spec == "ClusterIP:80:http" ]] &&
svcx_wait_ready web 2 &&
svcx get endpointslices -l kubernetes.io/service-name=web &&
SVCX_WEB_IP=$(svcx get svc web -o jsonpath='{.spec.clusterIP}') &&
[[ -n $SVCX_WEB_IP ]] &&
dns_out=$(svcx exec client-cp -- nslookup web.services-lab.svc.cluster.local.) &&
printf '%s\n' "$dns_out" &&
grep -Fx "Address: $SVCX_WEB_IP" <<<"$dns_out" &&
svcx_wait_http client-cp http://web &&
svcx get servicecidrs kubernetes &&
ip_ref=$(svcx get ipaddresses "$SVCX_WEB_IP" -o jsonpath='{.spec.parentRef.resource}/{.spec.parentRef.namespace}/{.spec.parentRef.name}') &&
printf 'IPAddress %s -> %s\n' "$SVCX_WEB_IP" "$ip_ref" &&
[[ $ip_ref == "services/services-lab/web" ]] &&
echo "PASS: Task 1 verified" || { echo "FAIL: Task 1 check failed" >&2; false; }
```

Expected: `web` shows type `ClusterIP` with a `10.96.x.y` address; `PASS: web has 2 ready endpoints`; EndpointSlice `PORTS` shows `80` (resolved from `http`); DNS prints `Address: $SVCX_WEB_IP`; `svcx_wait_http` prints `<title>Welcome to nginx!</title>`; `IPAddress` points to `services/services-lab/web`; and `PASS: Task 1 verified`.

### Task 2: Break a Selector With `kubectl create service`, Then Repair It

**Goal (Part A — Break and Observe)**: Create a ClusterIP Service named `web-broken` on port `80:80` using `svcx create service clusterip web-broken --tcp=80:80` and observe why connections fail immediately with `Connection refused`.

<details>
<summary>Hint</summary>

`kubectl create service clusterip` sets `spec.selector` to `app=<service name>` rather than copying `deployment/web`'s selector.

</details>

<details>
<summary>Solution (Part A)</summary>

```bash
svcx create service clusterip web-broken --tcp=80:80
```

</details>

**Check (Part A)**: confirm the broken selector, zero ready endpoints, `<unset>` in the EndpointSlice table, an exact `Connection refused` from `web-broken`'s ClusterIP, and record `SVCX_BROKEN_UID` for Part B:

```bash
broken_spec=$(svcx get svc web-broken -o jsonpath='{.spec.selector.app}:{.spec.type}:{.spec.ports[0].port}:{.spec.ports[0].targetPort}') &&
[[ $broken_spec == "web-broken:ClusterIP:80:80" ]] &&
svcx_wait_ready web-broken 0 &&
svcx get endpointslices -l kubernetes.io/service-name=web-broken &&
SVCX_BROKEN_IP=$(svcx get svc web-broken -o jsonpath='{.spec.clusterIP}') &&
SVCX_BROKEN_UID=$(svcx get svc web-broken -o jsonpath='{.metadata.uid}') &&
[[ -n $SVCX_BROKEN_IP && -n $SVCX_BROKEN_UID ]] &&
svcx_wait_http client-cp http://web-broken refused "$SVCX_BROKEN_IP" &&
echo "PASS: Task 2A verified" || { echo "FAIL: Task 2A check failed" >&2; false; }
```

Expected: selector is `web-broken`, `PASS: web-broken has 0 ready endpoints`, EndpointSlice shows `ENDPOINTS` `<unset>`, and `wget` fails with `wget: can't connect to remote host ($SVCX_BROKEN_IP): Connection refused` because kube-proxy iptables mode rejects traffic for a Service with zero endpoints.

**Goal (Part B — Repair)**: Update `web-broken`'s selector in place to `app=web` without deleting the Service.

<details>
<summary>Hint</summary>

Use `svcx set selector service web-broken app=web` (or `svcx patch`).

</details>

<details>
<summary>Solution (Part B)</summary>

```bash
svcx set selector service web-broken app=web
```

</details>

**Check (Part B)**: confirm the same `web-broken` Service (`SVCX_BROKEN_UID`) now selects `app=web` on `80:80`, two ready endpoints appear, and `client-cp` receives the nginx welcome page:

```bash
broken_state=$(svcx get svc web-broken -o jsonpath='{.metadata.uid}:{.spec.selector.app}:{.spec.ports[0].port}:{.spec.ports[0].targetPort}') &&
[[ -n ${SVCX_BROKEN_UID:-} && $broken_state == "$SVCX_BROKEN_UID:web:80:80" ]] &&
svcx_wait_ready web-broken 2 &&
svcx_wait_http client-cp http://web-broken &&
echo "PASS: Task 2B verified" || { echo "FAIL: Task 2B check failed" >&2; false; }
```

Expected: `PASS: web-broken has 2 ready endpoints`, `<title>Welcome to nginx!</title>`, and `PASS: Task 2B verified`.

### Task 3: NodePort, Automatic and Fixed

**Goal (Part A — Automatic NodePort)**: Expose Deployment `web` as a `NodePort` Service named `web-np` (`port: 80`, `targetPort: http`) without specifying `nodePort`, so Kubernetes allocates a port from the dynamic band (`30086-32767`).

<details>
<summary>Hint</summary>

Use `svcx expose deployment web --type=NodePort --name=web-np --port=80 --target-port=http`.

</details>

<details>
<summary>Solution (Part A)</summary>

```bash
svcx expose deployment web --type=NodePort --name=web-np --port=80 --target-port=http
```

</details>

**Check (Part A)**: confirm `web-np` is `NodePort` on `port: 80` and `targetPort: http`, has a `nodePort` in the dynamic band (`30086-32767`), has 2 ready endpoints, and record its UID (`SVCX_NP_UID`) for Part B (the live Service stores only the port number, so confirm automatic allocation by omitting `nodePort` in your create command or manifest; this check verifies dynamic-band membership):

```bash
svcx get svc web-np &&
np_spec=$(svcx get svc web-np -o jsonpath='{.spec.type}:{.spec.ports[0].port}:{.spec.ports[0].targetPort}') &&
[[ $np_spec == "NodePort:80:http" ]] &&
dyn_np=$(svcx get svc web-np -o jsonpath='{.spec.ports[0].nodePort}') &&
printf 'dynamic-band NodePort=%s\n' "$dyn_np" &&
[[ $dyn_np =~ ^[0-9]+$ ]] && (( dyn_np >= 30086 && dyn_np <= 32767 )) &&
svcx_wait_ready web-np 2 &&
SVCX_NP_UID=$(svcx get svc web-np -o jsonpath='{.metadata.uid}') &&
[[ -n $SVCX_NP_UID ]] &&
echo "PASS: Task 3A verified" || { echo "FAIL: Task 3A check failed" >&2; false; }
```

Expected: a `nodePort` in the dynamic band `30086-32767` (`dynamic-band NodePort=...`), `PASS: web-np has 2 ready endpoints`, and `PASS: Task 3A verified`.

**Goal (Part B — Fixed NodePort in Place)**: Patch `web-np` in place so its `nodePort` becomes `30080` (in the static band `30000-30085`) without recreating the Service.

<details>
<summary>Hint</summary>

`kubectl expose` has no `--node-port` flag. Patch `/spec/ports/0/nodePort` to `30080` in place with `svcx patch svc web-np --type=json ...`.

</details>

<details>
<summary>Solution (Part B)</summary>

```bash
svcx patch svc web-np --type=json -p '[{"op":"replace","path":"/spec/ports/0/nodePort","value":30080}]'
```

</details>

**Check (Part B)**: confirm the same Service (`SVCX_NP_UID`) is now `NodePort` on `port: 80`, `targetPort: http`, and `nodePort: 30080`, has 2 ready endpoints, answers on **both** node IPs from `client-cp`, and shows default `Cluster` traffic policies:

```bash
svcx get svc web-np &&
np_spec=$(svcx get svc web-np -o jsonpath='{.spec.type}:{.spec.ports[0].port}:{.spec.ports[0].targetPort}:{.spec.ports[0].nodePort}') &&
[[ $np_spec == "NodePort:80:http:30080" ]] &&
np_uid=$(svcx get svc web-np -o jsonpath='{.metadata.uid}') &&
[[ -n ${SVCX_NP_UID:-} && $np_uid == "$SVCX_NP_UID" ]] &&
svcx_wait_ready web-np 2 &&
SVCX_CP_IP=$(svcx get node "$SVCX_CP" -o jsonpath='{.status.addresses[?(@.type=="InternalIP")].address}') &&
SVCX_WORKER_IP=$(svcx get node "$SVCX_WORKER" -o jsonpath='{.status.addresses[?(@.type=="InternalIP")].address}') &&
[[ -n $SVCX_CP_IP && -n $SVCX_WORKER_IP && $SVCX_CP_IP != "$SVCX_WORKER_IP" ]] &&
printf 'control-plane %s, worker %s\n' "$SVCX_CP_IP" "$SVCX_WORKER_IP" &&
svcx_wait_http client-cp "http://$SVCX_CP_IP:30080" &&
svcx_wait_http client-cp "http://$SVCX_WORKER_IP:30080" &&
pol=$(svcx get svc web-np -o jsonpath='ext={.spec.externalTrafficPolicy} int={.spec.internalTrafficPolicy}') &&
printf '%s\n' "$pol" &&
[[ $pol == "ext=Cluster int=Cluster" ]] &&
echo "PASS: Task 3B verified" || { echo "FAIL: Task 3B check failed" >&2; false; }
```

Expected: `80:30080/TCP`, `PASS: web-np has 2 ready endpoints`, both node IPs serve `<title>Welcome to nginx!</title>`, `ext=Cluster int=Cluster`, and `PASS: Task 3B verified`. Lesson advice. Whether you can reach a kind node container IP directly from your host depends on your container-runtime networking (for example, Docker Desktop on macOS or Windows does not route container IPs to the host), which is why this check tests both NodePorts from `client-cp` inside the cluster. Note: `externalTrafficPolicy: Local` drops **external** traffic on a node with no local endpoint, whereas a Pod calling its own node's NodePort (`client-cp` hitting `$SVCX_CP_IP:30080`) is short-circuited to cluster endpoints in iptables mode when kube-proxy has an implemented local traffic detector ([iptables proxier (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go)).

### Task 4: Headless Service and DNS

**Goal**: Expose Deployment `web` as a headless Service named `web-headless` (`clusterIP: None`, `port: 80`, `targetPort: http`).

<details>
<summary>Hint</summary>

Pass `--cluster-ip=None` to `svcx expose deployment web`.

</details>

<details>
<summary>Solution</summary>

```bash
svcx expose deployment web --name=web-headless --cluster-ip=None --port=80 --target-port=http
```

</details>

**Check**: confirm `clusterIP` is `None`, `port: 80`, `targetPort: http`, 2 ready endpoints exist, and DNS for `web-headless.services-lab.svc.cluster.local.` returns **both** `web` Pod IPs directly:

```bash
svcx get svc web-headless &&
hl_spec=$(svcx get svc web-headless -o jsonpath='{.spec.clusterIP}:{.spec.ports[0].port}:{.spec.ports[0].targetPort}') &&
[[ $hl_spec == "None:80:http" ]] &&
svcx_wait_ready web-headless 2 &&
hl_dns=$(svcx exec client-cp -- nslookup web-headless.services-lab.svc.cluster.local.) &&
printf '%s\n' "$hl_dns" &&
pod_ips=$(svcx get pods -l app=web -o jsonpath='{.items[*].status.podIP}') &&
[[ -n $pod_ips ]] &&
{ ok=true; n=0; for ip in $pod_ips; do (( ++n )); grep -Fx "Address: $ip" <<<"$hl_dns" || ok=false; done; (( n == 2 )) && $ok; } &&
echo "PASS: Task 4 verified" || { echo "FAIL: Task 4 check failed" >&2; false; }
```

Expected: `CLUSTER-IP` `None`, `PASS: web-headless has 2 ready endpoints`, both `web` Pod IPs appear as `Address:` records in the headless DNS answer, and `PASS: Task 4 verified`.

### Task 5: ExternalName as a DNS Alias

**Goal**: Create an `ExternalName` Service named `web-alias` pointing to `web.services-lab.svc.cluster.local`. (Pointing to an in-cluster FQDN keeps the task independent of internet access.)

<details>
<summary>Hint</summary>

Use `svcx create service externalname web-alias --external-name=web.services-lab.svc.cluster.local`.

</details>

<details>
<summary>Solution</summary>

```bash
svcx create service externalname web-alias --external-name=web.services-lab.svc.cluster.local
```

</details>

**Check**: confirm type `ExternalName`, target name, zero EndpointSlices (even though `kubectl create service externalname` wrote `app=web-alias` in `spec.selector`, which the EndpointSlice controller ignores), CNAME resolution, and HTTP reachability:

```bash
svcx get svc web-alias &&
alias_spec=$(svcx get svc web-alias -o jsonpath='{.spec.type}:{.spec.externalName}') &&
[[ $alias_spec == "ExternalName:web.services-lab.svc.cluster.local" ]] &&
alias_slices=$(svcx get endpointslices -l kubernetes.io/service-name=web-alias -o name) &&
[[ -z $alias_slices ]] &&
alias_dns=$(svcx exec client-cp -- nslookup web-alias.services-lab.svc.cluster.local.) &&
printf '%s\n' "$alias_dns" &&
grep -Fq "canonical name = web.services-lab.svc.cluster.local" <<<"$alias_dns" &&
svcx_wait_http client-cp http://web-alias &&
echo "PASS: Task 5 verified" || { echo "FAIL: Task 5 check failed" >&2; false; }
```

Expected: `ExternalName` with `EXTERNAL-IP` `web.services-lab.svc.cluster.local`, no EndpointSlices created, `nslookup` prints `canonical name = web.services-lab.svc.cluster.local`, `wget` prints `<title>Welcome to nginx!</title>`, and `PASS: Task 5 verified`.

### Task 6: `internalTrafficPolicy: Local`, Then Restore It

**Goal (Part A — Enforce Local)**: Patch Service `web` so `spec.internalTrafficPolicy` is `Local`. Predict which client (`client-worker` or `client-cp`) still succeeds and how the other fails before running the check.

<details>
<summary>Hint</summary>

Use `svcx patch svc web -p '{"spec":{"internalTrafficPolicy":"Local"}}'`. Both `web` Pods run on `$SVCX_WORKER`; `$SVCX_CP` has none.

</details>

<details>
<summary>Solution (Part A)</summary>

```bash
svcx patch svc web -p '{"spec":{"internalTrafficPolicy":"Local"}}'
```

</details>

**Check (Part A)**: confirm `int=Local`, `client-worker` still reaches nginx, and `client-cp` times out once kube-proxy syncs:

```bash
pol=$(svcx get svc web -o jsonpath='int={.spec.internalTrafficPolicy}') &&
printf '%s\n' "$pol" &&
[[ $pol == "int=Local" ]] &&
svcx_wait_http client-worker http://web &&
svcx_wait_http client-cp http://web timeout &&
echo "PASS: Task 6A verified" || { echo "FAIL: Task 6A check failed" >&2; false; }
```

Expected: `int=Local`, `client-worker` prints `<title>Welcome to nginx!</title>`, `client-cp` reports `wget: download timed out` (not connection refused), and `PASS: Task 6A verified`.

**Goal (Part B — Restore Cluster)**: Patch Service `web` back to `spec.internalTrafficPolicy: Cluster`.

<details>
<summary>Hint</summary>

Use `svcx patch svc web -p '{"spec":{"internalTrafficPolicy":"Cluster"}}'`.

</details>

<details>
<summary>Solution (Part B)</summary>

```bash
svcx patch svc web -p '{"spec":{"internalTrafficPolicy":"Cluster"}}'
```

</details>

**Check (Part B)**: confirm `int=Cluster` and `client-cp` reaches nginx again:

```bash
pol=$(svcx get svc web -o jsonpath='int={.spec.internalTrafficPolicy}') &&
printf '%s\n' "$pol" &&
[[ $pol == "int=Cluster" ]] &&
svcx_wait_http client-cp http://web &&
echo "PASS: Task 6B verified" || { echo "FAIL: Task 6B check failed" >&2; false; }
```

Expected: `int=Cluster`, `<title>Welcome to nginx!</title>`, and `PASS: Task 6B verified`.

### Task 7: A LoadBalancer Without a Load-Balancer Controller

**Goal (Part A — Observe Pending)**: Expose Deployment `web` as a `LoadBalancer` Service named `web-lb` (`port: 80`, `targetPort: http`) and inspect `.status.loadBalancer.ingress`.

<details>
<summary>Hint</summary>

Use `svcx expose deployment web --type=LoadBalancer --name=web-lb --port=80 --target-port=http`.

</details>

<details>
<summary>Solution (Part A)</summary>

```bash
svcx expose deployment web --type=LoadBalancer --name=web-lb --port=80 --target-port=http
```

</details>

**Check (Part A)**: prove the in-cluster backend path first (confirm `web-lb` has type `LoadBalancer`, `port: 80`, `targetPort: http`, selects `app=web` with 2 ready endpoints, and answers HTTP via its ClusterIP), then inspect the separate external entry layer (confirm `EXTERNAL-IP` stays `<pending>` with empty `.spec.loadBalancerClass` and `.status.loadBalancer.ingress` because kind runs no load-balancer controller):

```bash
lb_spec=$(svcx get svc web-lb -o jsonpath='{.spec.type}:{.spec.ports[0].port}:{.spec.ports[0].targetPort}:{.spec.selector.app}') &&
[[ $lb_spec == "LoadBalancer:80:http:web" ]] &&
svcx_wait_ready web-lb 2 &&
svcx_wait_http client-cp http://web-lb &&
lb_row=$(svcx get svc web-lb --no-headers) &&
printf '%s\n' "$lb_row" &&
[[ $lb_row == *LoadBalancer* && $lb_row == *'<pending>'* ]] &&
lb_meta=$(svcx get svc web-lb -o jsonpath='class={.spec.loadBalancerClass} ingress={.status.loadBalancer.ingress}') &&
printf '%s\n' "$lb_meta" &&
[[ $lb_meta == "class= ingress=" ]] &&
echo "PASS: Task 7A verified" || { echo "FAIL: Task 7A check failed" >&2; false; }
```

**Goal (Part B — Delete)**: Delete Service `web-lb`.

<details>
<summary>Hint</summary>

Use `svcx delete svc web-lb`.

</details>

<details>
<summary>Solution (Part B)</summary>

```bash
svcx delete svc web-lb
```

</details>

**Check (Part B)**: confirm `web-lb` is gone:

```bash
svcx_must_fail 'services "web-lb" not found' svcx get svc web-lb &&
echo "PASS: Task 7B verified" || { echo "FAIL: Task 7B check failed" >&2; false; }
```

### Task 8: Challenge — Scale, Count, and Switch Type

**Goal (Part A — Initial 3-Replica ClusterIP)**: Using `svcx`:

1. Create Deployment `challenge-app` (`nginx:1.30`, 3 replicas, container port `80`).
2. Expose it as ClusterIP Service `challenge-app` on port `80` (`targetPort: 80`).

<details>
<summary>Hint</summary>

Use `svcx create deployment challenge-app --image=nginx:1.30 --replicas=3 --port=80` and `svcx expose deployment challenge-app --port=80`, then run Check (Part A) to verify the 3-replica `ClusterIP` state and record `SVCX_CHALLENGE_IP` and `SVCX_CHALLENGE_UID`.

</details>

<details>
<summary>Solution (Part A)</summary>

```bash
svcx create deployment challenge-app --image=nginx:1.30 --replicas=3 --port=80 &&
svcx expose deployment challenge-app --port=80
```

</details>

**Check (Part A)**: verify Deployment `challenge-app` has 3 desired and available replicas, Service `challenge-app` is `ClusterIP` on `80:80` with 3 ready endpoints, and record `SVCX_CHALLENGE_IP` and `SVCX_CHALLENGE_UID` for Part B:

```bash
svcx rollout status deployment/challenge-app --timeout=180s &&
ch_rep=$(svcx get deployment challenge-app -o jsonpath='{.spec.replicas}:{.status.availableReplicas}') &&
[[ $ch_rep == "3:3" ]] &&
ch_spec=$(svcx get svc challenge-app -o jsonpath='{.spec.type}:{.spec.ports[0].port}:{.spec.ports[0].targetPort}') &&
[[ $ch_spec == "ClusterIP:80:80" ]] &&
svcx_wait_ready challenge-app 3 &&
SVCX_CHALLENGE_IP=$(svcx get svc challenge-app -o jsonpath='{.spec.clusterIP}') &&
SVCX_CHALLENGE_UID=$(svcx get svc challenge-app -o jsonpath='{.metadata.uid}') &&
[[ -n $SVCX_CHALLENGE_IP && -n $SVCX_CHALLENGE_UID ]] &&
echo "PASS: Task 8A verified" || { echo "FAIL: Task 8A check failed" >&2; false; }
```

**Goal (Part B — Scale to 5 and Switch Type in Place)**: Scale `deployment/challenge-app` to 5 replicas and patch Service `challenge-app` in place to `type: NodePort` (keeping the Service UID and ClusterIP recorded in Part A).

<details>
<summary>Hint</summary>

Scale with `svcx scale deployment challenge-app --replicas=5` and patch `{"spec":{"type":"NodePort"}}` without deleting the Service.

</details>

<details>
<summary>Solution (Part B)</summary>

```bash
svcx scale deployment challenge-app --replicas=5 &&
svcx patch svc challenge-app -p '{"spec":{"type":"NodePort"}}'
```

</details>

**Check (Part B)**: verify 5 desired and available replicas, type `NodePort` on `port: 80` and `targetPort: 80`, unchanged Service UID and ClusterIP (`SVCX_CHALLENGE_UID` and `SVCX_CHALLENGE_IP` from Part A), 5 ready endpoints, and a NodePort in `30000-32767`:

```bash
svcx rollout status deployment/challenge-app --timeout=180s &&
ch_rep=$(svcx get deployment challenge-app -o jsonpath='{.spec.replicas}:{.status.availableReplicas}') &&
[[ $ch_rep == "5:5" ]] &&
ch_spec=$(svcx get svc challenge-app -o jsonpath='{.spec.type}:{.spec.ports[0].port}:{.spec.ports[0].targetPort}') &&
[[ $ch_spec == "NodePort:80:80" ]] &&
ch_id=$(svcx get svc challenge-app -o jsonpath='{.metadata.uid}:{.spec.clusterIP}') &&
[[ -n ${SVCX_CHALLENGE_UID:-} && -n ${SVCX_CHALLENGE_IP:-} && $ch_id == "$SVCX_CHALLENGE_UID:$SVCX_CHALLENGE_IP" ]] &&
svcx_wait_ready challenge-app 5 &&
np=$(svcx get svc challenge-app -o jsonpath='{.spec.ports[0].nodePort}') &&
printf 'challenge-app NodePort=%s\n' "$np" &&
[[ $np =~ ^[0-9]+$ ]] && (( np >= 30000 && np <= 32767 )) &&
echo "PASS: Task 8B verified" || { echo "FAIL: Task 8B check failed" >&2; false; }
```

**Goal (Part C — Delete Challenge Resources)**: Delete Deployment `challenge-app` and Service `challenge-app`.

<details>
<summary>Hint</summary>

Use `svcx delete deployment challenge-app --ignore-not-found` and `svcx delete svc challenge-app --ignore-not-found` so retrying after a partial deletion finishes cleanly.

</details>

<details>
<summary>Solution (Part C)</summary>

```bash
svcx delete deployment challenge-app --ignore-not-found &&
svcx delete svc challenge-app --ignore-not-found
```

</details>

**Check (Part C)**: confirm both objects are removed:

```bash
svcx_must_fail 'deployments.apps "challenge-app" not found' svcx get deployment challenge-app &&
svcx_must_fail 'services "challenge-app" not found' svcx get svc challenge-app &&
echo "PASS: Task 8C verified" || { echo "FAIL: Task 8C check failed" >&2; false; }
```

### Diagnostic Drills: Spot the Misconception

Read each claim below and decide whether it is true or false before opening the answer.

**Card A: On a default Service (`publishNotReadyAddresses: false`), an unready Pod that still matches the Service selector stays in the ready endpoints.**

<details>
<summary>Check your prediction</summary>

False — failure layer: selector match versus endpoint readiness. Inspect the Pod's `Ready` condition, the Service's `spec.publishNotReadyAddresses`, and EndpointSlice YAML (`ready: false`); a failed readiness probe removes that Pod from normal Service routing even though its labels still match, unless the Service explicitly sets `publishNotReadyAddresses: true` ([EndpointSlices: Conditions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions)).

</details>

**Card B: `externalTrafficPolicy: Local` forwards external traffic to a Pod on another node when this node has no local ready endpoint.**

<details>
<summary>Check your prediction</summary>

False — failure layer: strict external traffic policy versus topology preference. With `Local` in iptables and nftables modes, a node forwards external traffic only to its own endpoints (ready ones, or serving-and-terminating ones when none is ready). While the Service still has a usable endpoint on another node, kube-proxy drops external traffic on a node with neither, so the client times out instead of reaching a remote Pod ([Virtual IPs and Service Proxies: external traffic policy](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#external-traffic-policy)).

</details>

**Card C: The Service ClusterIP is one of the selected Pod IPs.**

<details>
<summary>Check your prediction</summary>

False — failure layer: virtual Service IP versus backend Pod IPs. Compare `.spec.clusterIP` with the addresses in EndpointSlices; the ClusterIP comes from the `ServiceCIDR` range, while EndpointSlice addresses belong to the selected Pods ([Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)).

</details>

**Card D: Replacing Pods during a rollout changes the Service DNS name.**

<details>
<summary>Check your prediction</summary>

False — failure layer: stable Service discovery name versus changing backend membership. For a normal ClusterIP Service, the Service DNS name and ClusterIP stay stable while EndpointSlices track the replacement Pod IPs ([DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/)).

</details>

**Success Criteria**:

- [ ] You can create ClusterIP, NodePort, headless, ExternalName, and LoadBalancer Services and explain why each type fits its caller.
- [ ] You can map Service `port` to a numbered or named `targetPort` without guessing which socket receives traffic.
- [ ] You can debug a Service with zero endpoints by comparing selectors, labels, namespaces, and readiness, and prove the repair from EndpointSlices.
- [ ] You can explain why an empty Service is refused while a `Local` policy without a local endpoint times out.
- [ ] You can inspect EndpointSlices, ServiceCIDRs, and IPAddresses and decide whether a failure lives in discovery, routing, or the application.

### Cleanup

The Cleanup block removes only what Setup created: this run's kind cluster and its `/tmp/cka-svcx.*` directory. It verifies that this shell created the cluster, that `SVCX_CLUSTER` matches the name derived from `SVCX_DIR`, and that Docker still answers from the daemon ID recorded in `$SVCX_DIR/docker-id`. It then deletes the cluster through `$SVCX_DIR/kubeconfig`, verifies `kind get clusters` no longer lists it, removes the run files and directory, and unsets all lab variables and helper functions (including `svcx_cleanup` itself).

```bash
svcx_cleanup() {
  local clusters daemon recorded extra
  [[ ${SVCX_CREATED:-} == true && -n ${SVCX_CLUSTER:-} && -d ${SVCX_DIR:-} && -n ${SVCX_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $SVCX_DIR =~ ^/tmp/cka-svcx\.[[:alnum:]]{8}$ ||
    $SVCX_CLUSTER != "cka-svcx-$(printf %s "${SVCX_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$SVCX_DIR and $SVCX_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$SVCX_DIR/docker-id") || [[ -z $recorded || $recorded != "$SVCX_DOCKER_ID" ]]; then
    echo "The daemon record $SVCX_DIR/docker-id is missing or differs from SVCX_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run svcx_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "${SVCX_CLUSTER:?run the Setup block first}" --kubeconfig "${SVCX_DIR:?run the Setup block first}/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $SVCX_DIR until deletion of $SVCX_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$SVCX_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $SVCX_CLUSTER; run svcx_cleanup again." >&2; return 1
  fi
  rm -rf -- "${SVCX_DIR:?run the Setup block first}/cache" &&
    rm -f -- "${SVCX_DIR:?run the Setup block first}/kubeconfig" "${SVCX_DIR:?run the Setup block first}/kind-config.yaml" &&
    if ! extra=$(find "${SVCX_DIR:?run the Setup block first}" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $SVCX_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && : "${SVCX_DIR:?run the Setup block first}" && rm -f -- "$SVCX_DIR/docker-id" && rmdir -- "${SVCX_DIR:?run the Setup block first}" || { : "${SVCX_DIR:?run the Setup block first}" && printf '%s\n' "$recorded" > "$SVCX_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $SVCX_CLUSTER and $SVCX_DIR."
  unset SVCX_CREATED SVCX_READY SVCX_CLUSTER SVCX_DIR SVCX_DOCKER_ID SVCX_CP SVCX_WORKER SVCX_WEB_IP SVCX_BROKEN_IP SVCX_BROKEN_UID SVCX_NP_UID SVCX_CP_IP SVCX_WORKER_IP SVCX_CHALLENGE_IP SVCX_CHALLENGE_UID svcx_minor
  unset -f svcx svcx_must_fail svcx_wait_ready svcx_wait_http svcx_reset_failed_setup svcx_cleanup
}
svcx_cleanup
```

Check exit status with `echo "$?"`: success exits `0` and prints `Removed kind cluster cka-svcx-<suffix> and /tmp/cka-svcx.<suffix>.`. Running the entire Cleanup block again exits `1` and prints `This session did not create a lab cluster; nothing removed.`.

Recovery notes if Cleanup stops early:

- **Extra files in `$SVCX_DIR`**: move your files out, leave `docker-id` in place, and re-run the Cleanup block.
- **`failed to update kubeconfig` error**: kind logs that message on any read, lock, or write error while updating kubeconfig, and it still attempts to delete the listed nodes ([kind delete.go, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/delete/delete.go), [remove.go, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/kubeconfig/internal/kubeconfig/remove.go)). Read the underlying error, check `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` to see whether nodes remain, and confirm no other `kind` process is running before removing a stale lock file and re-running Cleanup.
- **Wrong Docker daemon**: switch your Docker context or `DOCKER_HOST` back so `docker info --format '{{.ID}}'` matches the recorded ID, then re-run Cleanup.
- **Lost session**: If you lose the Bash session, locate the run directory (`ls -d /tmp/cka-svcx.*`), set `SVCX_DIR=/tmp/cka-svcx.<suffix>`, derive `SVCX_CLUSTER=cka-svcx-$(printf %s "${SVCX_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')`, read the daemon ID from the run's own record with `SVCX_DOCKER_ID=$(<"$SVCX_DIR/docker-id")` (never from the live daemon; skip directories without `docker-id`), verify `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists `$SVCX_CLUSTER` and confirm those node containers belong to this exercise, then set `SVCX_CREATED=true` and run the Cleanup block. Do this only for a run directory and cluster you know this exercise created.

## Sources

Kubernetes behavior was checked on 2027-01-02 against the Kubernetes 1.37 documentation (`v1-37.docs.kubernetes.io`), the `v1.37.0` source tag, and the 1.33–1.37 changelogs; kind behavior against kind `v0.33.0`; BusyBox `nslookup` against `1_36_stable`. Shared facts align with [Module 5.6](../../part5-troubleshooting/module-5.6-services/), [Module 5.5](../../part5-troubleshooting/module-5.5-networking/), and [Module 1.1](../../part1-cluster-architecture/module-1.1-control-plane/). <!-- exam-version-literal: historical 1.33 1.37 -->

- [CKA Curriculum v1.37 (CNCF)](https://github.com/cncf/curriculum/blob/b3c8508b9f6cd0bcfa76c2e4b7cc9b6a2f109bec/CKA_Curriculum_v1.37.pdf) — "Use ClusterIP, NodePort, LoadBalancer service types and endpoints" under Services and Networking (20%). <!-- exam-version-literal: example 1.37 -->
- [Service (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/) — Service types, defaults, `port` and `targetPort`, multi-port rules, selectorless Services and custom EndpointSlices, `v1 Endpoints` deprecation since 1.33, NodePort static/dynamic bands, LoadBalancer fields (`allocateLoadBalancerNodePorts`, `loadBalancerClass`, `ipMode`), ExternalName, headless Services, Service environment variables, and `externalIPs` deprecation since 1.36. <!-- exam-version-literal: historical 1.33 1.36 1.37 -->
- [Virtual IPs and Service Proxies (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/) — virtual Service IPs, Linux kube-proxy modes (`iptables`, `nftables`, deprecated `ipvs`), `KubeProxyIPVS` schedule (1.35, 1.40, and 1.43), `ServiceCIDR`/`IPAddress` tracking (`#ip-address-objects`), session affinity, `externalTrafficPolicy`, `internalTrafficPolicy`, and `trafficDistribution` (`PreferSameNode`, `PreferSameZone`, deprecated `PreferClose`). <!-- exam-version-literal: historical 1.35 1.37 1.40 1.43 -->
- [Service ClusterIP allocation (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/cluster-ip-allocation/) — static/dynamic ClusterIP allocation bands. <!-- exam-version-literal: example 1.37 -->
- [Feature Gates (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/) — `NFTablesProxyMode` GA since 1.33 and `MultiCIDRServiceAllocator` GA since 1.33. <!-- exam-version-literal: historical 1.33 1.37 -->
- [IPv4/IPv6 dual-stack (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dual-stack/) — `ipFamilyPolicy`, `ipFamilies`, and `clusterIPs`. <!-- exam-version-literal: example 1.37 -->
- [EndpointSlices (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/) — stable since 1.21; `ready`, `serving`, and `terminating` conditions; duplicate endpoints across slices. <!-- exam-version-literal: historical 1.21 1.37 -->
- [DNS for Services and Pods (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/) — Service DNS records, headless Pod records, ExternalName CNAMEs, `ndots:5`, and `dnsPolicy`. <!-- exam-version-literal: example 1.37 -->
- [Using Source IP (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/tutorials/services/source-ip/) — SNAT under `externalTrafficPolicy: Cluster`, source IP preservation (and proxy load-balancer caveats) under `Local`, and `healthCheckNodePort` allocation. <!-- exam-version-literal: example 1.37 -->
- [Ephemeral Containers (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/ephemeral-containers/) and [Persistent Volumes: Access Modes (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes) — persistent attachment of `kubectl debug` ephemeral containers and shared-volume risks when copying Pods. <!-- exam-version-literal: example 1.37 -->
- [Network Policies (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/) — Pod egress/ingress isolation affecting test Pods. <!-- exam-version-literal: example 1.37 -->
- [DaemonSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/daemonset/), [ReplicaSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/), [kube-scheduler](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/), and [Topology Spread Constraints](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/topology-spread-constraints/) (Kubernetes v1.37) — workload creation, scheduling, node coverage, and skew limitations. <!-- exam-version-literal: example 1.37 -->
- [Service v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/), [ServiceCIDR v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/networking/service-cidr-v1/), and [IPAddress v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/networking/ip-address-v1/) (Kubernetes v1.37) — field definitions, including `healthCheckNodePort` and `clusterIP` cleared on `ExternalName`. <!-- exam-version-literal: example 1.37 -->
- [kubectl expose](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_expose/), [kubectl delete](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_delete/), [kubectl run](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_run/), [kubectl debug](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_debug/), and [kubectl Quick Reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/quick-reference/) (Kubernetes v1.37). <!-- exam-version-literal: example 1.37 -->
- [Version Skew Policy: kubectl (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl) — one-minor skew (1.36–1.38 for 1.37). <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- [Ingress (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/) and [Gateway API](https://gateway-api.sigs.k8s.io/) — HTTP routing layers in front of Services (taught in [Module 3.4](../module-3.4-ingress/)). <!-- exam-version-literal: example 1.37 -->
- Kubernetes `v1.37.0` source: [Service defaults](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go), [apimachinery validation](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apimachinery/pkg/util/validation/validation.go), [Service warnings](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/api/service/warnings.go), [ipallocator](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/service/ipallocator/ipallocator.go), [bitmap offset](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/service/ipallocator/bitmap.go), [headless+selectorless policy](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/service/storage/alloc.go), [portallocator](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/service/portallocator/allocator.go), [printers](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go), [kubelet service env vars](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go), [kube-proxy Linux startup](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-proxy/app/server_linux.go), [kubeadm kube-proxy defaults](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/componentconfigs/kubeproxy.go), [service health check](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/healthcheck/service_health.go), [iptables proxier](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go), [nftables proxier](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/nftables/proxier.go), [EndpointSlice controller](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/endpointslice/endpointslice_controller.go), [kubectl expose](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/expose/expose.go), [selector introspection](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/mapbasedselectorforobject.go), [kubectl create service](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_service.go), [kubectl debug](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/debug/debug.go), [kubectl describe](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/describe/describe.go), [feature gates](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go), and [core/v1 lifecycle](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/lifecycle.go).
- [BusyBox nslookup.c (`1_36_stable`) search](https://github.com/mirror/busybox/blob/1_36_stable/networking/nslookup.c#L797-L817) and [reply exit status](https://github.com/mirror/busybox/blob/1_36_stable/networking/nslookup.c#L635-L644) — search-list bypass for dotted names and non-zero exit on trailing search-suffix `NXDOMAIN`.
- kind `v0.33.0`: [release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), [defaults](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/apis/config/v1alpha4/default.go), [kubeadm init](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/create/actions/kubeadminit/init.go), [create.go](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/create/create.go), [delete.go](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/delete/delete.go), [kubeconfig remove.go](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/kubeconfig/internal/kubeconfig/remove.go), and [kind LoadBalancer docs](https://kind.sigs.k8s.io/docs/user/loadbalancer/).

## Next Module

[Module 3.2: Endpoints & EndpointSlices](../module-3.2-endpoints/) — Explore how Kubernetes scales Service backend discovery with EndpointSlices and topology hints.
