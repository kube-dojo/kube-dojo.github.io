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

> **Complexity**: `[MEDIUM]` - CKA competency "Use ClusterIP, NodePort, LoadBalancer service types and endpoints" (Services and Networking, 20%)
>
> **Time to Complete**: 60-75 minutes — an unmeasured planning estimate for the reading and the exercise; lab cluster creation is excluded.
>
> **Prerequisites**: Module 2.1 (Pods), Module 2.2 (Deployments)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Lesson checked against the Kubernetes 1.37 documentation, release notes and source on 2026-12-02; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

---

## What You'll Be Able to Do

After completing this module, you will be able to:

- **Design** highly available Service exposure by choosing ClusterIP, NodePort, LoadBalancer, ExternalName, or headless Services for a stated access requirement.
- **Implement** declarative and imperative Service definitions that correctly map `port`, `targetPort`, named ports, protocols, selectors, and multi-port traffic.
- **Diagnose** Service routing failures by tracing the path from DNS name to Service, EndpointSlice, selected Pod, target port, and kube-proxy forwarding rule.
- **Evaluate** traffic behavior for session affinity, `externalTrafficPolicy`, `internalTrafficPolicy`, and the `trafficDistribution` preferences `PreferSameZone` and `PreferSameNode`.
- **Debug** kube-proxy data-plane symptoms by comparing iptables, nftables, and deprecated IPVS evidence without confusing proxy rules with application failures.

## Why This Module Matters

Hypothetical scenario: your team deploys a payment frontend with three replicas, tests it successfully, and then watches it fail after a routine rollout because another application was configured to call one Pod IP directly. The broken configuration worked only while that exact Pod existed. When the Deployment replaced it, the client kept dialing a dead address, even though healthy replacement Pods were ready and serving traffic. Kubernetes Services exist to remove that fragile coupling between client configuration and backend Pod lifecycles.

Pods are intentionally disposable. The scheduler may place a replacement Pod on another node, a Deployment rollout may create a new replica set, and a failed readiness probe may remove a Pod from traffic even before the container is fully terminated. Service objects give clients a stable name and usually a stable virtual IP while Kubernetes continuously updates the backend set. That stable identity is not a convenience feature; it is the difference between a cluster that tolerates normal change and a cluster where every rollout becomes a network outage.

For the CKA exam, Services sit at the intersection of command fluency and diagnostic reasoning. You need to create a Service quickly, but you also need to explain why a Service has no endpoints, why `port` and `targetPort` are not interchangeable, why a ClusterIP is unreachable from outside the cluster, and why a NodePort may still fail when host firewalls block the allocated range. This module keeps the original examples, diagrams, tables, and source references, but rebuilds the lesson around the reasoning chain you will use under exam pressure and in real operations.

> **The Restaurant Analogy**
>
> Imagine a restaurant where the chefs are Pods. Chefs change shifts, call in sick, and move between stations, but customers do not need each chef's private phone number. They call the restaurant's public number, and the host directs the request to an available chef. A Kubernetes Service is that stable phone number and routing desk: clients use one identity while Kubernetes keeps track of which backends are currently ready.

## Service Identity and the Pod Churn Problem

The first Service concept to internalize is that a Service is not a Pod and not a process. It is an API object that describes a durable access point and a selection rule for finding backends. The selection rule usually says "send traffic to Pods with these labels," while the access point exposes a name, a virtual IP, and one or more ports. This separation lets a Deployment replace Pods without forcing every client to relearn backend addresses.

When a client tries to call a Pod IP directly, the client is taking responsibility for a thing Kubernetes intentionally treats as temporary. That may be acceptable during a one-minute debugging session, but it is a brittle production contract. A Service moves the contract up one level: the client depends on `web-service.default.svc.cluster.local` or the Service ClusterIP, and Kubernetes keeps the backend membership current as Pods appear, disappear, become ready, or fail readiness checks.

```mermaid
flowchart TD
    Client[Client] -->|Which IP?| Q{?}
    Q -.-> P1[Pod: web-abc123\nIP: 10.244.1.5\nDELETED]
    Q -.-> P2[Pod: web-def456\nIP: 10.244.2.8\nRUNNING]
    Q -.-> P3[Pod: web-xyz999\nIP: 10.244.3.2\nNEW]

    Client2[Client] -->|Always uses 10.96.45.123| Svc[Service: web-service\nClusterIP: 10.96.45.123]
    Svc -->|Load Balances| P4[Pod: web-def456\n10.244.2.8]
    Svc -->|Load Balances| P5[Pod: web-ghi789\n10.244.1.12]
    Svc -->|Load Balances| P6[Pod: web-xyz999\n10.244.3.2]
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
│   │            (Never changes!)                           │    │
│   │                                                       │    │
│   │     Selector: app=web                                 │    │
│   │         │                                             │    │
│   │         ├──► Pod: web-def456 (10.244.2.8)             │    │
│   │         ├──► Pod: web-ghi789 (10.244.1.12)            │    │
│   │         └──► Pod: web-xyz999 (10.244.3.2)             │    │
│   └───────────────────────────────────────────────────────┘    │
│                                                                │
│   Client always uses 10.96.45.123 - Kubernetes handles rest    │
│                                                                │
└────────────────────────────────────────────────────────────────┘
```

</details>

Read the diagram from left to right as an operational timeline. The top half shows why direct Pod addressing fails: the address that was correct yesterday may point to nothing after a rollout. The bottom half shows the Service contract: the Service IP and DNS name stay stable while EndpointSlices update the current Pod IPs. The important CKA habit is to ask whether the problem is with the stable front door, the backend membership list, or the application listening behind that membership list.

**Pause and predict:** if a Service selector matches three running Pods, and one Pod becomes unready because its readiness probe fails, should a new client request still be sent to that unready Pod? Decide before opening the explanation.

<details>
<summary>Check your prediction</summary>

No. A new client request is not sent to the unready Pod because the ready endpoints used for Service traffic omit Pods whose readiness probe fails, even when their labels still match the selector.

</details>

The next section is a map of the Service fields and the backend addresses they describe; use it to separate client-facing configuration from the evidence you inspect during a failure.

The main parts of a normal Service are compact, but each one answers a different question. `ClusterIP` is the stable internal virtual IP. `selector` tells Kubernetes which Pods are eligible backends. `port` is what clients connect to on the Service. `targetPort` is where traffic lands on the selected Pods. Endpoints and EndpointSlices are the resolved backend addresses that Kubernetes derives from the selector and Pod readiness.

| Component | Description |
|-----------|-------------|
| **ClusterIP** | Stable internal IP address for the service |
| **Selector** | Labels that identify which pods to route to |
| **Port** | The port the service listens on |
| **TargetPort** | The port on the pods to forward traffic to |
| **Endpoints** | Actual pod IPs backing the service |

The `port` and `targetPort` distinction is the most common early mistake because the names sound similar. A useful analogy is a building lobby: the Service `port` is the lobby desk clients approach, while `targetPort` is the room number where the request is delivered after the lobby routes it. If `targetPort` is omitted, Kubernetes defaults it to the same value as `port`, which is convenient for simple nginx examples but dangerous when the application listens on a different container port.

Behind the Service object, kube-proxy or an alternative data plane programs the node networking rules that make a virtual IP useful. In the common Linux kube-proxy case, traffic to the Service IP is captured and translated to one of the backend Pod IPs. The Service IP usually does not exist as a normal address on a node interface; it is a virtual destination recognized by the cluster networking rules. That is why pinging a ClusterIP is not a reliable Service test, while an HTTP request to the configured Service port is meaningful.

```mermaid
sequenceDiagram
    participant C as Client
    participant KP as kube-proxy (Node)
    participant P as Pod
    C->>KP: 1. Request to Service IP (10.96.45.123:80)
    Note over KP: 2. Intercepts traffic on Node
    Note over KP: 3. Applies iptables/nftables rules
    KP->>P: 4. Forward to one ready Pod IP
    Note over P: 5. Receives request on targetPort
```

<details>
<summary>View Legacy ASCII Diagram</summary>

```text
┌────────────────────────────────────────────────────────────────┐
│                   Service Request Flow                         │
│                                                                │
│   1. Client sends request to Service IP (10.96.45.123:80)      │
│                         │                                      │
│                         ▼                                      │
│   2. kube-proxy (on each node) intercepts                      │
│                         │                                      │
│                         ▼                                      │
│   3. kube-proxy uses iptables/nftables rules                   │
│                         │                                      │
│                         ▼                                      │
│   4. Request forwarded to one of the pod IPs                   │
│      (random choice in iptables and nftables modes)            │
│                         │                                      │
│                         ▼                                      │
│   5. Pod receives request on targetPort                        │
│                                                                │
└────────────────────────────────────────────────────────────────┘
```

</details>

On Linux, kube-proxy has three modes, and each leaves different evidence on the node. `iptables` is still the default when no mode is configured, and it picks a backend at random for each new connection. `nftables` keeps all of its rules in one nftables table named `kube-proxy` and also picks at random; it has been generally available since Kubernetes 1.33. `ipvs` programs kernel virtual servers and has been deprecated since 1.35. kube-proxy now warns at startup when no mode is set, because the default will move to `nftables`; kubeadm, and therefore kind, writes `mode: iptables` explicitly, so a fresh kind cluster runs iptables without that warning. The dated snapshot below holds the version details that will change. For the CKA, you usually do not need to edit kube-proxy rules directly, but you do need to know that a Service failure can be caused by selector state, Pod readiness, application listening ports, node firewalls, or the node data plane. <!-- exam-version-literal: historical 1.33 1.35 -->

> **kube-proxy and Service API snapshot — as of 2026-12, checked against the Kubernetes v1.37.0 source and the 1.33 to 1.37 changelogs. This changes between releases; verify against the release notes of your cluster's version before relying on specifics.** <!-- exam-version-literal: historical 1.33 1.37 -->
>
> - **`iptables` mode**: the default on Linux when no mode is set. Since 1.37, kube-proxy logs a warning and records a `KubeProxyDefaultMode` event on the Node when it starts without an explicit mode; the message names 1.40 as the release that switches the default to `nftables`. <!-- exam-version-literal: historical 1.37 1.40 -->
> - **`nftables` mode**: generally available since 1.33. <!-- exam-version-literal: historical 1.33 -->
> - **`ipvs` mode**: deprecated since 1.35. In 1.37 it sits behind the `KubeProxyIPVS` feature gate, on by default and itself marked deprecated; the documented plan disables it by default from 1.40 and removes it in 1.43. <!-- exam-version-literal: historical 1.35 1.37 1.40 1.43 -->
> - **`trafficDistribution`**: `PreferSameZone` and `PreferSameNode` are generally available since 1.35; `PreferClose` is a deprecated alias for `PreferSameZone`, and the API server returns a warning when you use it. <!-- exam-version-literal: historical 1.35 -->
> - **ServiceCIDR and IPAddress** (`networking.k8s.io/v1`): generally available since 1.33, with the `MultiCIDRServiceAllocator` feature gate locked on since 1.34. <!-- exam-version-literal: historical 1.33 1.34 -->
> - **v1 Endpoints API**: deprecated since 1.33, still served, and not planned for removal; read EndpointSlices instead. <!-- exam-version-literal: historical 1.33 -->
> - **Service `.spec.externalIPs`**: deprecated since 1.36; the API server returns a warning when the field is set. <!-- exam-version-literal: historical 1.36 -->

## Choosing the Right Service Type

Service type is an exposure decision, not a performance label. Start by asking who needs to reach the application. If only other Pods inside the cluster need it, ClusterIP is the default and usually the correct answer. If traffic must enter the cluster from outside, NodePort, LoadBalancer, Ingress, or Gateway become candidates, and the right choice depends on whether you need a quick exam answer, a cloud-managed external address, or a production HTTP routing layer.

| Type | Scope | Use Case | Exam Frequency |
|------|-------|----------|----------------|
| **ClusterIP** | Internal only | Pod-to-pod communication | [High] |
| **NodePort** | External via node IP | Development, testing | [Medium-High] |
| **LoadBalancer** | External via cloud LB | Production in cloud | [Medium] |
| **ExternalName** | DNS alias | External services | [Low] |

ClusterIP is the default because internal communication is the safest baseline. Omitting `spec.type` gives you a stable internal Service address that is reachable from Pods inside the cluster, but not directly from a laptop on the outside network. That default matters on the exam because a task may ask for an internal backend Service and never mention `type`; adding NodePort or LoadBalancer would overexpose the workload and change the answer.

```yaml
# Internal-only access - most common type
apiVersion: v1
kind: Service
metadata:
  name: web-service
spec:
  type: ClusterIP           # Default, can be omitted
  selector:
    app: web                # Match pods with label app=web
  ports:
  - port: 80                # Service listens on port 80
    targetPort: 8080        # Forward to pod port 8080
```

```mermaid
flowchart LR
    subgraph Cluster Environment
        Client[Other Pod / Client] -->|Allowed| CIP[ClusterIP\n10.96.45.123]
        CIP --> P1[Pod: app=web]
        CIP --> P2[Pod: app=web]
    end
    Ext[External Client] --x|Blocked| CIP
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

Headless Services are still Services, but they deliberately remove the virtual IP. Setting `.spec.clusterIP: None` tells Kubernetes not to allocate a ClusterIP and not to have kube-proxy load balance through that virtual address. DNS instead returns the backend Pod addresses directly, which is useful when the client needs to make its own backend choice, as with some clustered databases, peer-aware systems, or StatefulSet patterns. The tradeoff is that your application now owns more of the load-distribution behavior.

NodePort opens the Service on a port from the configured node-port range, which defaults to `30000-32767` and is set by the kube-apiserver flag `--service-node-port-range`. A NodePort Service is also a ClusterIP Service: it keeps its ClusterIP and adds the node port on top. In the usual setup, every node listens on the same NodePort and forwards to the Service, even if the chosen backend Pod is on another node. That makes NodePort simple for labs, bare-metal experiments, and exam tasks, but it also exposes a high port on each node and requires firewalls, routing, and security groups to allow that port. Treat it as a primitive building block rather than a complete production edge strategy.

```yaml
# Exposes service on each node's IP at a static port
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
    nodePort: 30080       # External port (30000-32767)
```

```mermaid
flowchart TD
    Ext[External Client: 192.168.1.10:30080 OR 192.168.1.11:30080] --> N1
    Ext --> N2

    subgraph Cluster
        N1[Node 1: 192.168.1.10\nListen: :30080] --> Pod1[Pod: app=web]
        N2[Node 2: 192.168.1.11\nListen: :30080] --> Pod1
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
│             (Both work!)                                       │
│                                                                │
└────────────────────────────────────────────────────────────────┘
```

</details>

The NodePort allocation range is designed to reduce collisions between explicit and automatic assignments. Kubernetes splits the range into two bands: automatic assignment uses the upper band first and touches the lower band only once the upper band is exhausted, so a port you request in the lower band is unlikely to be taken already. For the default range the static band is `30000-30085` and the dynamic band is `30086-32767`. You should still avoid hand-picking NodePorts unless a task requires it, because fixed ports become shared cluster resources that can conflict with other teams, firewall policy, and future automation. When an exam prompt specifies a NodePort, write it in YAML or patch it in: `kubectl expose` has no node-port flag, and `kubectl create service nodeport --node-port` sets its own selector (`app=<service name>`), which rarely matches an existing workload.

LoadBalancer asks the cluster environment to provision an external load balancer for the Service. On managed clouds, the cloud controller manager usually creates a cloud load-balancer resource and writes its IP or hostname into `.status.loadBalancer.ingress`. Until something writes that status, `kubectl get svc` prints `<pending>` in the `EXTERNAL-IP` column: that is what a kind cluster shows, because kind runs no load-balancer controller unless you add one such as Cloud Provider KIND, and a bare-metal cluster needs an implementation such as MetalLB. A LoadBalancer Service is also a NodePort Service by default, though providers that route directly to Pods may support disabling the node ports with `allocateLoadBalancerNodePorts: false`. Two more fields decide who acts and how traffic arrives. `spec.loadBalancerClass` hands the Service to a specific controller; the default implementation ignores a Service with a class set, a class that no controller serves leaves the Service pending forever, and the field cannot be changed once set. On the status side, an ingress entry with an `ip` may carry `ipMode`: `VIP` (the default) means traffic reaches the node still addressed to the load-balancer IP, while `Proxy` means the load balancer rewrote the destination to the node's IP and node port or to the Pod's IP and port, and Service implementations may adjust their routing accordingly. The important distinction is that the Kubernetes Service records the desired exposure, while the environment performs the actual provisioning.

```yaml
# Creates external load balancer (cloud provider)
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
    Internet --> CloudLB[Cloud Load Balancer\nExt IP: 34.85.123.45]
    CloudLB --> NP[NodePort Auto-created]

    subgraph Kubernetes Cluster
        NP --> P1[Pod]
        NP --> P2[Pod]
        NP --> P3[Pod]
    end
```

<details>
<summary>View Legacy ASCII Diagram</summary>

```text
┌────────────────────────────────────────────────────────────────┐
│                   LoadBalancer Service                         │
│                                                                │
│   Cloud provider creates an external load balancer             │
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
│   │             NodePort (auto-created)              │         │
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

ExternalName is different because it does not proxy traffic at all. It creates a DNS CNAME-style alias from a Kubernetes Service name to an external DNS name, which can be helpful when applications expect to call a cluster-local name but the real dependency lives outside the cluster. Because there is no ClusterIP, selector, or kube-proxy routing, ExternalName cannot fix network reachability, TLS hostname mismatch, or authentication problems. It only changes how the name resolves.

```yaml
# DNS alias to external service (no proxying)
apiVersion: v1
kind: Service
metadata:
  name: external-db
spec:
  type: ExternalName
  externalName: database.example.com   # Returns CNAME record
  # No selector - points to external DNS name
```

```mermaid
flowchart LR
    Pod -->|DNS Lookup| DNS[DNS: external-db.default.svc]
    DNS -.->|Returns CNAME| CNAME[database.example.com]
    CNAME --> ExtDB[External DB outside K8s]
```

<details>
<summary>View Legacy ASCII Diagram</summary>

```text
┌────────────────────────────────────────────────────────────────┐
│                   ExternalName Service                         │
│                                                                │
│   DNS alias - no ClusterIP, no proxying                        │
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
│                     │  (outside K8s)   │
│                     └──────────────────┘                       │
│                                                                │
└────────────────────────────────────────────────────────────────┘
```

</details>

Be careful with `ExternalName` values that look like raw IP addresses. The API server accepts an IPv4 string there, but DNS treats it as a name made of digits, and DNS servers do not resolve such names, so an external name of `192.168.1.50` does not point the Service at that address. If you need a stable Kubernetes Service name for manually managed backend IPs, a selectorless Service with EndpointSlices you write yourself is the explicit pattern. Which approach would you choose for a legacy database with fixed private IPs, and why?

### Where ClusterIPs and Node Ports Come From

Every ClusterIP comes from a Service IP range, and in current Kubernetes that range is an API object you can read. The API server creates a cluster-scoped ServiceCIDR named `kubernetes` from its `--service-cluster-ip-range` flag, and every allocated ClusterIP is recorded as an IPAddress object whose name is the address and whose parent is the Service. Both kinds belong to `networking.k8s.io/v1`. An administrator who runs out of Service IPs can add another ServiceCIDR instead of rebuilding the control plane, and an operator chasing a "provided IP is already allocated" error can find the owner with one `get`.

```bash
kubectl get servicecidrs
# NAME         CIDRS          AGE
# kubernetes   10.96.0.0/16   12m      <- kind's default Service range

kubectl get ipaddresses
# NAME         PARENTREF
# 10.96.0.1    services/default/kubernetes
# 10.96.0.10   services/kube-system/kube-dns
```

ClusterIPs use the same two-band idea as node ports. The static band at the start of the range is kept free for addresses you request in `spec.clusterIP`, and automatic allocation starts in the upper band; the band size is `min(max(16, range size / 16), 256)` addresses, so a `/16` range keeps 256 addresses for static requests. That is why a fixed ClusterIP such as the DNS Service's `10.96.0.10` lives near the start of the range.

On a dual-stack cluster, `spec.ipFamilyPolicy` decides how many families a Service gets: `SingleStack` (the default when you set nothing) allocates one ClusterIP, `PreferDualStack` allocates IPv4 and IPv6 when the cluster supports both and falls back to one family otherwise, and `RequireDualStack` fails if the cluster cannot give both. `spec.ipFamilies` lists the families in order, and the first one decides `spec.clusterIP`; the full list is in `spec.clusterIPs`. A kind cluster is IPv4-only by default, so its Services show one family.

## Creating Services and Mapping Ports

In the CKA, imperative commands are valuable because they create correct boilerplate quickly. The safest workflow is often to generate YAML with `--dry-run=client -o yaml`, review the selector and ports, then apply the manifest. That approach is fast enough for the exam while leaving an auditable manifest if you need to specify fields such as `nodePort`, named ports, `sessionAffinity`, or traffic policy. Commands should use the full `kubectl` binary so copied blocks work in non-interactive shells and training environments.

```bash
# Expose a deployment (most common exam task)
kubectl expose deployment nginx --port=80 --target-port=8080 --name=nginx-svc

# Expose with NodePort
kubectl expose deployment nginx --port=80 --type=NodePort --name=nginx-np

# Expose a pod
kubectl expose pod nginx --port=80 --name=nginx-pod-svc

# Generate YAML without creating
kubectl expose deployment nginx --port=80 --dry-run=client -o yaml > svc.yaml

# Headless Service for the same Pods
kubectl expose deployment nginx --port=80 --cluster-ip=None --name=nginx-headless

# create service builds its OWN selector: app=my-svc (not "existing pods")
kubectl create service clusterip my-svc --tcp=80:8080

# The only imperative way to choose a node port, with the same app=<name> selector
kubectl create service nodeport my-np --tcp=80:8080 --node-port=30080
```

```bash
# Full syntax
kubectl expose deployment <name> \
  --port=<service-port> \
  --target-port=<container-port-number-or-name> \
  --type=<ClusterIP|NodePort|LoadBalancer> \
  --name=<service-name> \
  --protocol=<TCP|UDP|SCTP> \
  --selector=<key=value,...>

# Examples
kubectl expose deployment web --port=80 --target-port=8080
kubectl expose deployment web --port=80 --type=NodePort
kubectl expose deployment web --port=80 --type=LoadBalancer
```

`kubectl expose` copies the selector from the object you expose (a Deployment's `spec.selector`, a Pod's labels), which is why it is the safer imperative path for an existing workload. When you leave out `--port`, it copies the container ports from the workload, and when the workload declares no container port at all, the command fails because it has nothing to copy. When you leave out `--target-port`, the target port equals the Service port. There is no `--node-port` flag: set `nodePort` in YAML, or patch it after `expose`. `kubectl create service` is the opposite trade-off: it can set a node port, but it writes the selector `app=<service name>`, which matches only Pods labelled that way.

The declarative form is where Services become easier to review. A selector should match only the intended Pods, and every multi-port Service should name its ports so downstream references remain unambiguous. Named `targetPort` values are especially useful when container ports differ across versions, because the Service can route to a named container port rather than a hardcoded number. The Service still needs a valid backend port at runtime, but the manifest communicates intent more clearly.

```yaml
# Complete service example
apiVersion: v1
kind: Service
metadata:
  name: web-service
  labels:
    app: web
spec:
  type: ClusterIP
  selector:
    app: web              # MUST match pod labels
    tier: frontend
  ports:
  - name: http            # Named port (good practice)
    port: 80              # Service port
    targetPort: 8080      # Pod port (can be name or number)
    protocol: TCP         # TCP (default) or UDP
```

```yaml
# Service with multiple ports
apiVersion: v1
kind: Service
metadata:
  name: multi-port-svc
spec:
  selector:
    app: web
  ports:
  - name: http            # Required when multiple ports
    port: 80
    targetPort: 8080
  - name: https
    port: 443
    targetPort: 8443
  - name: metrics
    port: 9090
    targetPort: 9090
```

The API server enforces the naming rules. With more than one port, every port needs a `name`, each name must be unique within the Service, and a name must be a lowercase DNS label (letters, digits and `-`). A named `targetPort` refers to a container port `name` in the Pod spec, which has its own, stricter rule: lowercase letters, digits and `-`, at most 15 characters, at least one letter, and no `-` at either end. The pairing looks like this:

```yaml
# In the Deployment's Pod template
ports:
- name: http              # container port name, at most 15 characters
  containerPort: 8080
---
# In the Service
ports:
- name: web               # Service port name
  port: 80
  targetPort: http        # resolved per Pod to that Pod's "http" port
```

Each selected Pod resolves `http` to its own port number, so a rollout that moves the application from 8080 to 9090 needs no Service change as long as the new template keeps the name.

Before running this, what output do you expect if the selector uses `app: web` but the Deployment template labels its Pods with `app: frontend`? The Service will still be created, because the API server accepts a selector that currently matches no Pods. The failure appears in the endpoint layer: `kubectl get endpointslices -l kubernetes.io/service-name=<service>` shows an EndpointSlice with no endpoints (`<unset>` in the `ENDPOINTS` column), and client traffic has nowhere useful to go.

Selector matching is exact for the labels you specify, but Pods may have additional labels. That means a Service selecting `app: web` and `tier: frontend` will match a Pod with those two labels plus `version: v2`; it will not match a Pod that is missing `tier: frontend`. This is a powerful model because you can route to a slice of a workload, but it is unforgiving when labels drift between Deployment templates and Service manifests.

```yaml
# Service selector MUST match pod labels exactly
# Service:
spec:
  selector:
    app: web
    tier: frontend

# Pod (will be selected):
metadata:
  labels:
    app: web
    tier: frontend
    version: v2          # Extra labels OK

# Pod (will NOT be selected - missing tier):
metadata:
  labels:
    app: web
    version: v2
```

Service discovery usually starts with DNS, not with IP addresses. Kubernetes DNS names follow the pattern `<service>.<namespace>.svc.<cluster-domain>`, and Pod resolver search paths make short names convenient inside the same namespace. From another namespace, use at least `<service>.<namespace>`, and in configuration files that must be unambiguous, prefer the fully qualified name. The difference between `api` and `api.backend` is often the difference between calling your own namespace by accident and calling the intended backend namespace.

```bash
# From a pod in the same namespace
curl web-service

# From a pod in different namespace
curl web-service.production

# Fully qualified (always works)
curl web-service.production.svc.cluster.local
```

Kubernetes also injects Service environment variables into Pods, but only for Services that already existed when the Pod was created. That timing rule makes environment variables a poor discovery mechanism for dynamic systems, because creating a Service later does not retroactively update existing Pod environments. DNS is the normal answer because it is resolved at runtime and follows Service changes without recreating clients. You should recognize the environment variables, but design around DNS for ordinary Service-to-Service communication.

```bash
# Environment variables for service "web-service"
WEB_SERVICE_SERVICE_HOST=10.96.45.123
WEB_SERVICE_SERVICE_PORT=80

# Note: Only works for services created BEFORE the pod
```

Exercise scenario: you inherit a namespace where an API Deployment exposes container port `3000`, a Service exposes `port: 80`, and clients intermittently report connection refused. Start by checking whether `targetPort` is `3000`, whether the selected Pods are ready, and whether the application is listening on the expected socket inside the container. If any one of those links is wrong, the Service can exist, DNS can resolve, and the request can still fail at delivery time. The point is to diagnose the chain, not just the object.

## EndpointSlices, Traffic Policy, and kube-proxy Behavior

Endpoints and EndpointSlices are the live backend inventory for a Service. Legacy Endpoints are easy to read, but EndpointSlices are the modern scalable API and the place where newer traffic behavior is expressed. If a Service has no endpoints, clients cannot reach selected backends through that Service, regardless of whether the Service YAML looks correct. If endpoints exist but traffic fails, move down the chain to Pod health, target ports, NetworkPolicy, node routing, or application behavior.

```bash
# List services
kubectl get services
kubectl get svc                    # Short form

# Get service details (Selector, TargetPort, Endpoints lines)
kubectl describe svc web-service

# Get service YAML
kubectl get svc web-service -o yaml

# Find service ClusterIP
kubectl get svc web-service -o jsonpath='{.spec.clusterIP}'
```

```bash
# View EndpointSlices (the current endpoint API)
kubectl get endpointslices -l kubernetes.io/service-name=web-service
# NAME                ADDRESSTYPE   PORTS   ENDPOINTS               AGE
# web-service-x8z9w   IPv4          8080    10.244.1.5,10.244.2.8   5m

# Addresses with their ready, serving and terminating conditions and node names
kubectl describe endpointslices -l kubernetes.io/service-name=web-service
```

```bash
# The deprecated v1 Endpoints view still answers, after an API warning
kubectl get endpoints web-service
# Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice
# NAME          ENDPOINTS                         AGE
# web-service   10.244.1.5:8080,10.244.2.8:8080   5m
```

The v1 Endpoints API has been deprecated since Kubernetes 1.33. It is still served and is not planned for removal, but it cannot represent a dual-stack Service, carries none of the data newer features such as `trafficDistribution` need, and truncates a Service with more than 1000 endpoints (marking it with the `endpoints.kubernetes.io/over-capacity: truncated` annotation). EndpointSlices have none of those limits, so read them first; `kubectl get endpoints` is fine for a quick glance at a small lab, and the warning line is the API server reminding you of the deprecation, not an error. <!-- exam-version-literal: historical 1.33 -->

Selectorless Services are valid when Kubernetes should not discover Pods automatically. This pattern is useful for routing through a Kubernetes name toward a manually managed backend, such as a legacy appliance, a database outside the cluster, or a migration target. The Service defines the stable frontend, while you create the EndpointSlices yourself and link them to the Service with the `kubernetes.io/service-name` label. The tradeoff is ownership: Kubernetes will not update those backend addresses for you, so drift and stale IPs become your operational responsibility.

```yaml
# Service without selector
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
# EndpointSlice you maintain yourself
apiVersion: discovery.k8s.io/v1
kind: EndpointSlice
metadata:
  name: external-service-1                       # convention: Service name as prefix
  labels:
    kubernetes.io/service-name: external-service # links the slice to the Service
addressType: IPv4
ports:
- name: http                                     # matches the Service port name
  protocol: TCP
  port: 80
endpoints:
- addresses: ["192.168.1.100"]
- addresses: ["192.168.1.101"]
```

The endpoint addresses must not be loopback or link-local addresses, and they cannot be the ClusterIPs of other Services, because kube-proxy does not forward to a virtual IP. A selectorless Service also has one notable safety restriction: the API server refuses to proxy to endpoints that are not Pods, so `kubectl port-forward service/external-service 8080:80` fails. That protects users from treating an arbitrary endpoint as though it were a Pod selected by the Kubernetes API. Similarly, `.spec.externalIPs` is user-managed; Kubernetes does not allocate or provision those addresses, it only programs routing for traffic destined to addresses you have already arranged to route to a node. That field has been deprecated since Kubernetes 1.36 and draws an API warning; use a load-balancer controller or a Gateway API implementation instead. <!-- exam-version-literal: historical 1.36 -->

Traffic policy fields shape how backends are chosen after the Service has a backend set. `externalTrafficPolicy` (on NodePort and LoadBalancer Services) defaults to `Cluster`: any node accepts the traffic and may forward it to a backend on another node, source-NATing it on the way, so the backend sees a node address rather than the client. `Local` preserves the client source IP and avoids the second hop, but a node only forwards to its own endpoints (ready ones, or serving-and-terminating ones when none is ready), and a node with neither does not forward the traffic at all. For a LoadBalancer Service with `Local`, Kubernetes allocates a `healthCheckNodePort`; kube-proxy answers it with HTTP 200 on nodes where it is healthy and the Service has a local ready endpoint, and 503 otherwise, which is how a cloud load balancer learns which nodes to skip. `internalTrafficPolicy` applies the same choice to traffic from inside the cluster: with `Local`, kube-proxy sends ClusterIP traffic only to endpoints on the client's own node, with the same ready-then-terminating fallback, and does not forward it when that node has neither. These settings are powerful when source IP or node-locality matters, but they are dangerous when you expect any node to be able to forward to any healthy Pod.

```yaml
# Sticky sessions - route same client to same pod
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
      timeoutSeconds: 10800      # 3 hours, the default; 1 to 86400 allowed
  ports:
  - port: 80
```

Session affinity is a request-distribution hint, not a substitute for durable session storage. `ClientIP` keeps a client routed to the same backend for `timeoutSeconds`, which defaults to 10800 (3 hours) and may be at most 86400 (one day), but it cannot preserve memory from a deleted Pod. If the selected Pod disappears, clients are remapped to remaining endpoints. Affinity is keyed on the source IP that reaches the node, so many clients behind one NAT gateway or proxy look like one client and can all land on one Pod. Use affinity for workloads that benefit from stickiness, such as WebSocket-style traffic, while still moving real session state to a shared store when correctness matters.

| Scenario | Use Affinity? |
|----------|---------------|
| Stateless API | No (default) |
| Shopping cart in pod memory | Yes (but better: use Redis) |
| WebSocket connections | Yes |
| Authentication sessions in memory | Yes (but better: external store) |

`spec.trafficDistribution` expresses a preference rather than a rule. `PreferSameZone` sends a client's traffic to endpoints in its own zone and spreads it cluster-wide when that zone has none. `PreferSameNode` prefers endpoints on the client's own node, falls back to the same zone, and then to the whole cluster. `PreferClose` is the older, deprecated name for `PreferSameZone`; the API server accepts it with the warning `spec.trafficDistribution: "PreferClose" is deprecated; use "PreferSameZone"`, so new manifests should use the clearer names. With no value, traffic is spread evenly across all ready endpoints. A traffic policy set to `Local` takes precedence over `trafficDistribution` for that kind of traffic, so `internalTrafficPolicy: Local` plus `PreferSameZone` behaves like `Local` for in-cluster clients. These preferences can reduce latency or cross-zone cost, but they do not replace readiness, capacity planning, or failure-domain design: a zone or node with few endpoints and many clients overloads those endpoints.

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
  trafficDistribution: PreferSameNode  # Route to local node first
```

| Value | Behavior | If nothing is nearby |
|-------|----------|----------------------|
| `PreferSameNode` | Prefer ready endpoints on the client's node | Same zone, then the whole cluster |
| `PreferSameZone` | Prefer ready endpoints in the client's zone | The whole cluster |
| `PreferClose` (deprecated) | Same as `PreferSameZone` | The whole cluster |
| unset | Spread across all ready endpoints | Not applicable |

**Pause and predict:** if you set `externalTrafficPolicy: Local` for a NodePort Service and send traffic to a node with no local backend Pod, what should you check before blaming DNS? Predict the result before opening the explanation.

<details>
<summary>Check your prediction</summary>

The DNS name may resolve correctly and the NodePort may be open, but in iptables and nftables modes `externalTrafficPolicy: Local` does not forward external traffic to remote endpoints. While the Service still has a usable endpoint on another node, kube-proxy drops the traffic on a node with no local endpoint that is ready, or still serving while it terminates, so the client times out instead of being refused ([Virtual IPs and Service Proxies: external traffic policy](https://kubernetes.io/docs/reference/networking/virtual-ips/#external-traffic-policy)). Check node placement, EndpointSlice endpoint conditions and node names, Service policy fields, and whether the receiving node has a local endpoint that is ready, or still serving while it terminates.

</details>

The next section is a closer look at node forwarding rules; compare those rules with the Service specification before deciding which part of the request path needs investigation.

When endpoint state looks correct and clients still fail, kube-proxy inspection becomes useful. In iptables mode, rules in `KUBE-SERVICES`, `KUBE-SVC-*`, and `KUBE-SEP-*` chains show how the virtual Service IP is translated to backend Pod IPs. In nftables mode, the same idea appears in the `kube-proxy` nftables table. In the deprecated IPVS mode, `ipvsadm` shows virtual servers and real servers. This is advanced evidence, but it can separate a broken data plane from a broken application.

```mermaid
flowchart TD
    Start[Service Not Working?] --> Svc{kubectl get svc}
    Svc -->|Check TYPE, IP, PORT| EP{kubectl get endpointslices}
    EP -->|No endpoints?| LBL[Selector mismatch\nCheck pod labels]
    EP -->|Endpoints exist?| HLTH[Pods not responding\nCheck pod health]

    Svc --> DESC{kubectl describe svc}
    DESC --> VSEL[Verify selector matches]

    Start --> TST[Test from inside cluster:\nkubectl run test...]
```

<details>
<summary>View Legacy ASCII Diagram</summary>

```text
Service Not Working?
    │
    ├── kubectl get svc (check service exists)
    │       │
    │       └── Check TYPE, CLUSTER-IP, EXTERNAL-IP, PORT
    │
    ├── kubectl get endpointslices -l kubernetes.io/service-name=<svc>
    │       │
    │       ├── No endpoints? → Selector doesn't match pods
    │       │                   Check pod labels
    │       │
    │       └── Endpoints exist? → Pods aren't responding
    │                              Check pod health
    │
    ├── kubectl describe svc <svc> (check selector)
    │       │
    │       └── Verify selector matches pod labels
    │
    └── Test from inside cluster:
        kubectl run test --rm -it --image=busybox:1.36 --restart=Never -- wget -qO- <svc>
```

</details>

| Symptom | Cause | Solution |
|---------|-------|----------|
| No endpoints, and clients get an immediate connection refused | Selector matches no ready Pod; in iptables mode kube-proxy rejects traffic to a Service with no endpoints | Fix selector, Pod labels or readiness |
| Connection refused with endpoints present | Pod not listening on `targetPort` | Check the container port and the process inside |
| Timeout | Pod hanging, NetworkPolicy dropping traffic, or a `Local` traffic policy on a node with no local endpoint | Check Pod health, policies, and the policy fields |
| NodePort not accessible | Firewall blocking port | Check node firewall rules |
| Wrong service type | Using ClusterIP for external access | Change to NodePort/LoadBalancer |

```bash
# Check service and endpoints
kubectl get svc,endpointslices

# Inspect modern EndpointSlices to diagnose backend routing
kubectl get endpointslices -l kubernetes.io/service-name=web-service

# Verify selector matches pods
kubectl get pods --selector=app=web

# Test connectivity from within cluster
kubectl run test --rm -it --image=busybox:1.36 --restart=Never -- \
  wget -qO- http://web-service

# Check the listening sockets in the Pod's network namespace; many app images
# ship no netstat or ss, so attach a BusyBox ephemeral container instead
kubectl debug -it <pod> --image=busybox:1.36 -- netstat -tln
```

For DNS, compare the answer for the full Service name with its ClusterIP. For example, `web-service` in `default` with the cluster domain `cluster.local` has the name `web-service.default.svc.cluster.local`. To try this on the private cluster after Task 1, use its `web` Service and client.

```bash
svcx exec client-cp -- nslookup web.services-lab.svc.cluster.local
```

```bash
# 1. Get the Service ClusterIP
kubectl get svc web-service
# Example IP: 10.96.45.123

# 2. Open a shell on a Kubernetes node (on kind: docker exec -it <node-name> bash)
ssh user@node-01

# 3. Search iptables rules for the Service IP
sudo iptables-save | grep 10.96.45.123
# You will see a rule, commented with <namespace>/<service>, that jumps to a KUBE-SVC-* chain:
# -A KUBE-SERVICES -d 10.96.45.123/32 -p tcp -m comment --comment "default/web-service cluster IP" -m tcp --dport 80 -j KUBE-SVC-XXXXXXXXXXXXXXXX
# A Service with no endpoints has a REJECT rule in the filter table instead:
# ... --comment "default/web-service has no endpoints" ... -j REJECT

# 4. Inspect the KUBE-SVC chain to find the load balancing logic
sudo iptables-save | grep KUBE-SVC-XXXXXXXXXXXXXXXX
# You will see rules distributing traffic to KUBE-SEP-* chains (one for each Pod endpoint) using probabilities.

# 5. Inspect a KUBE-SEP (Service Endpoint) chain to find the actual Pod IP
sudo iptables-save | grep KUBE-SEP-YYYYYYYYYYYYYYYY
# You will see the DNAT rule translating the destination to the Pod IP:
# -A KUBE-SEP-YYYYYYYYYYYYYYYY -p tcp -m comment --comment default/web-service -m tcp -j DNAT --to-destination 10.244.1.5:8080
```

On clusters running kube-proxy in `nftables` mode, the equivalent first look is `nft list table ip kube-proxy | grep 10.96.45.123`, because kube-proxy keeps every rule in that one table and names its chains after `<namespace>/<service>`. On legacy clusters still using the deprecated IPVS mode, `ipvsadm -Ln -t 10.96.45.123:80` shows the virtual server and real server table. To find the mode first, read the kube-proxy ConfigMap (`kubectl -n kube-system get configmap kube-proxy -o yaml` on kubeadm and kind clusters) or the kube-proxy log line `Using iptables Proxier`. These commands should come after ordinary Service, EndpointSlice, Pod, and application checks; otherwise you risk spending time in the data plane while the selector is simply misspelled.

## Worked Example: Trace a Service Failure End to End

The fastest Service debugging habit is to walk the request path in order and refuse to skip layers. A request starts as a name, becomes a Service virtual destination, resolves to a backend set, enters node-level forwarding, and finally reaches an application socket. Each layer can fail independently, and the symptom seen by the caller is often too vague to identify the failing layer by itself. A timeout, connection refused error, or empty response body should become a structured investigation rather than a guess about which YAML field looks suspicious.

Start by proving the Service object exists and exposes the port the client is actually using. This is not merely a command-memory step; it establishes the contract that clients are supposed to call. If the Service type, ClusterIP, port, or namespace is wrong, deeper checks will only produce confusing evidence. On the CKA, this first command also prevents wasted edits when the real issue is that the Service was created in `default` while the workload and client are in another namespace.

```bash
kubectl get svc web-service -o wide
```

After the Service contract is visible, inspect the selector and compare it against the selected Pods. Do not rely on names that look similar, because Kubernetes does not infer that `web`, `web-app`, and `frontend-web` are related. The selector must match labels exactly for the keys it specifies, and it only selects Pods in the same namespace. This is why a Service can look correct in `kubectl get svc` output while still routing to no backends at all.

```bash
kubectl get svc web-service -o yaml
kubectl get pods --show-labels
kubectl get pods --selector=app=web,tier=frontend
```

Next, ask Kubernetes what backend set it actually built. EndpointSlices are better evidence than your expectation because they reflect selector matching, namespace scope, readiness, and port resolution after controllers have done their work. If the EndpointSlice list is empty, kube-proxy has no useful backend information to program for that Service. If EndpointSlices exist, note the endpoint addresses, readiness, and ports before moving to application or node-level checks.

```bash
kubectl get endpointslices -l kubernetes.io/service-name=web-service -o wide
kubectl describe endpointslices -l kubernetes.io/service-name=web-service
```

In `busybox:1.36`, `nslookup` can print the right address for a short name and still exit nonzero when another search suffix returns `NXDOMAIN`. Compare the answer for the full name with the Service's ClusterIP. Run HTTP separately so a lookup status cannot skip the request. If the full name works but the short name fails, check the client's namespace and DNS search list.

For a repeatable check, use the client and Service from [Task 1](#task-1-workload-clients-and-a-clusterip-with-a-named-targetport) in the same Bash session. There the Service is `web` in `services-lab`. Run each line separately and inspect its result.

```bash
svcx exec client-cp -- nslookup web.services-lab.svc.cluster.local
svcx_wait_http client-cp http://web
```

When an endpoint exists and DNS works, verify the Pod-side socket. A Service cannot make a container listen on a port it never opened. The cleanest check is often to inspect the Pod spec for container ports, then execute a simple socket or HTTP check inside the selected Pod if the image contains suitable tools. Container port declarations are documentation for humans and integrations, but the real application process must still bind the target port.

```bash
kubectl get pod -l app=web -o jsonpath='{range .items[*]}{.metadata.name}{" "}{.status.podIP}{"\n"}{end}'
kubectl get pod -l app=web -o jsonpath='{.items[0].spec.containers[*].ports}{"\n"}'
kubectl debug -it <pod> --image=busybox:1.36 -- netstat -tln
```

Only after the Service, selector, endpoints, DNS, and application socket are plausible should you inspect the node data plane. In iptables mode, look for the Service IP and port in NAT rules, then follow the `KUBE-SVC-*` chain toward endpoint-specific rules. In nftables mode, inspect the `kube-proxy` nftables table for the same Service IP. This layer matters when every Kubernetes object looks healthy but traffic still disappears, especially after kube-proxy configuration changes or node-level packet-filter changes.

```bash
kubectl get svc web-service -o jsonpath='{.spec.clusterIP}{"\n"}'
sudo iptables-save | grep 10.96.45.123                    # iptables mode
sudo nft list table ip kube-proxy | grep 10.96.45.123     # nftables mode
```

For a deprecated IPVS-mode cluster, the diagnostic evidence looks different, but the reasoning is the same. You are still looking for a virtual Service destination and real backend servers. If IPVS shows no real servers, return to EndpointSlices and kube-proxy synchronization. If IPVS shows backends but traffic fails, compare the backend Pod IPs and ports with the application socket and any policy that could block the path. The tool changes, but the chain of responsibility does not.

```bash
sudo ipvsadm -Ln
sudo ipvsadm -Ln -t 10.96.45.123:80
```

External exposure adds one more layer above the Service. For NodePort, confirm the allocated node port and then confirm that the client can reach a node address on that port. For LoadBalancer, check whether an external address was provisioned and whether the provider has reported events or health-check failures. For either type, remember that `externalTrafficPolicy: Local` changes which nodes are valid entry points, because nodes with no local endpoint that is ready, or still serving while it terminates, do not forward the traffic by design.

```bash
kubectl get svc frontend-svc -o jsonpath='{.spec.type}{" "}{.spec.ports[0].nodePort}{"\n"}'
kubectl describe svc frontend-svc
```

This worked example is deliberately repetitive because repetition is how you avoid false conclusions during an outage or an exam clock. The correct sequence is Service contract, selector, EndpointSlice, in-cluster DNS and HTTP, Pod socket, node data plane, and external entry layer. If you can state which layer each command proves, you can diagnose most Service failures without memorizing a unique recipe for every symptom. The best administrators are not faster because they guess; they are faster because their checks eliminate whole classes of failure in a stable order.

There is another reason to keep this order: each layer has a different owner in many clusters. Application teams often own container ports, labels, readiness probes, and Deployment rollout timing. Platform teams often own kube-proxy mode, node firewalls, CNI behavior, and cloud load-balancer integration. When you bring evidence from the wrong layer, the conversation becomes vague and political; when you bring evidence from the correct layer, the next action is usually obvious. A Service diagnosis should produce a sentence like "the Service selector matches zero ready Pods" or "the node received NodePort traffic but local policy has no local endpoint," not merely "networking is broken."

Namespace scope deserves special attention because it creates failures that look like name-resolution problems but are really object-location problems. A Service selects only Pods in its own namespace, and a short DNS name resolves relative to the caller's namespace first. That means a backend named `api` in namespace `backend` and an unrelated Service named `api` in namespace `frontend` can both exist without conflict, while a client using the short name may quietly call the wrong one. In exam conditions, always include namespace checks when endpoint evidence does not match your expectation.

Readiness also changes the Service view of reality. A Pod can be running, have an IP address, and still be removed from endpoints if it is not ready. That behavior is exactly what you want during a rollout because clients should not receive traffic before the application is prepared to serve it. The practical consequence is that `kubectl get pods` is not enough evidence by itself. Pair it with EndpointSlices, Pod conditions, and events when a Service has fewer backends than the replica count suggests.

The `port` and `targetPort` relationship is another place where a clean object can hide a broken delivery path. The Service can accept connections perfectly on `port: 80`, kube-proxy can translate them perfectly to a selected Pod, and the application can still refuse the connection because traffic arrives at the wrong container port. This is why a good Service review compares the Service manifest with the Deployment template and, when needed, with the process actually listening inside the container. It is not enough for the YAML to be valid; the YAML must describe the running application.

EndpointSlices also help you reason about scale. Legacy Endpoints pack backend addresses into a single object, which becomes awkward for very large Services and cannot represent newer distribution hints as cleanly. EndpointSlices divide the backend set into smaller slices and carry information that controllers and data planes can use for topology-aware behavior. For most small labs, both APIs show enough to debug a simple selector mismatch, but learning EndpointSlices now prepares you for clusters where a Service may have hundreds or thousands of backends.

Traffic policies are easiest to understand if you separate preference from requirement. `trafficDistribution: PreferSameNode` and `PreferSameZone` express preferences that can fall back when the preferred endpoint is not available. `internalTrafficPolicy: Local` and `externalTrafficPolicy: Local` are much stricter because the receiving node does not forward traffic when it has no local endpoint that is ready, or still serving while it terminates. A preference optimizes a path; a local-only policy can remove a path. Confusing those two ideas leads to bad availability assumptions.

Session affinity has a similar boundary. It influences which backend receives a client's requests, but it does not promise that backend will remain alive or that its memory is durable. If a sticky Pod is deleted during a rollout, Kubernetes must choose a remaining endpoint, and any state stored only in the deleted Pod is gone. That is why session affinity is a routing feature, not a data architecture. Use it to smooth connection behavior when appropriate, but do not use it to justify keeping critical state inside Pods.

External exposure should be tested from both sides of the boundary. A NodePort Service can be healthy inside the cluster while an outside client fails because a host firewall blocks the port. A LoadBalancer Service can have correct selectors and endpoints while the cloud provider has not assigned an external address or has marked nodes unhealthy. Conversely, an external address can exist while the backend set is empty. Always separate "the edge exists" from "the edge reaches a ready application."

The kube-proxy layer is powerful evidence precisely because it is downstream of the Kubernetes API objects. If rules reference the Service IP and backend Pod IPs you expect, the data plane has at least received the desired state. If the rules are absent on one node but present on another, you may be looking at a node-local kube-proxy or synchronization problem. If the rules exist everywhere but clients fail only for one application, the issue may be above the data plane, such as the target port or application readiness. The trick is to use proxy evidence to narrow the scope, not to replace ordinary Service checks.

Finally, write down the smallest reproducible observation before changing anything. "From a temporary Pod in namespace `default`, DNS for `web-service` resolves, EndpointSlices contain two ready addresses on port 8080, and HTTP returns connection refused" is a high-quality observation. It points directly toward the backend application socket or target port. "The Service is broken" is a low-quality observation because it hides the layer that failed. Clear observations make repairs faster, and they make post-fix verification much more convincing.

Use the same discipline after a fix. If you changed a selector, prove EndpointSlices now contain the expected Pods before declaring the Service repaired. If you changed `targetPort`, prove the temporary client reaches the application and that the Pod is listening on the intended port. If you changed a NodePort firewall, prove the external path and the in-cluster path separately so you know which boundary improved. Verification should mirror diagnosis because the same layered evidence that found the fault is the evidence that proves the repair.

That habit also keeps documentation honest. Record the object you changed, the command that proved the change, and the remaining risk if the fix depends on scheduling, cloud health checks, or client retry behavior. Future operators can then tell whether a recurrence is the same failure or a similar symptom from another layer.

## Patterns & Anti-Patterns

Good Service design starts with a narrow access contract. A backend used only by in-cluster clients should normally be ClusterIP, even if a developer wants to test it externally for a few minutes. A public HTTP application should usually be exposed through an Ingress or Gateway controller backed by a Service, not through a growing pile of ad hoc NodePorts. A database or peer-aware workload may need headless Service discovery, but only when the client understands multiple backend addresses and can choose safely.

| Pattern | When to Use | Why It Works | Scaling Consideration |
|---------|-------------|--------------|-----------------------|
| ClusterIP for internal APIs | Backend services called only by Pods | Keeps exposure private and stable | Use DNS names and readiness probes so endpoints track healthy Pods |
| NodePort for bounded labs or specified exam tasks | You need quick external access without cloud provisioning | Opens the same high port on nodes | Confirm firewall rules and avoid unnecessary fixed ports |
| LoadBalancer for cloud edge entry | One Service needs a cloud-managed external address | Delegates external IP and load balancer provisioning | Understand provider cost, health checks, and NodePort allocation behavior |
| Headless Service for client-side discovery | Clients must see individual Pod addresses | DNS returns backend records instead of one VIP | Application must handle balancing, retries, and membership changes |
| EndpointSlice-first troubleshooting | Endpoint count or topology matters | Shows modern backend state and hints | Legacy Endpoints may be truncated or less expressive at scale |

The anti-patterns are almost always shortcuts that hide the real contract. Direct Pod IPs look easy until a rollout changes them. NodePort looks universal until every node is externally reachable on a high port that no firewall permits. Session affinity looks like state management until a Pod dies and the in-memory state disappears. Selectorless Services look like magic until nobody owns the manually maintained backend list.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Hardcoding Pod IPs in client config | Rollouts and reschedules break connectivity | Use Service DNS names and selectors |
| Exposing every workload as NodePort | Enlarges the attack surface and complicates firewall policy | Keep backends ClusterIP and expose a controlled edge |
| Treating `port` and `targetPort` as the same field | Traffic reaches the Service but misses the application socket | Map Service port to the actual container listening port |
| Using `ExternalName` for raw IP targets | DNS treats the value as a name, not managed routing | Use selectorless Services with explicit endpoints when appropriate |
| Relying on `ClientIP` affinity for correctness | Deleted Pods still lose in-memory state | Store session state outside the Pod |
| Debugging kube-proxy before selectors | Time is wasted below the failing layer | Check Service, selector, EndpointSlice, and Pod readiness first |

## Decision Framework

Choose Service design by working from the caller backward. If the caller is another Pod, start with ClusterIP. If the caller is outside the cluster and the prompt specifically asks for a node port, use NodePort and verify the allocated or requested port. If the caller is outside the cluster in a cloud environment and needs a dedicated external address, use LoadBalancer. If the caller needs HTTP host or path routing across many applications, put Ingress or Gateway in front of Services rather than assigning a public load balancer to every workload.

```text
Need to expose a workload?
    │
    ├── Only Pods inside the cluster call it?
    │       └── Use ClusterIP, usually with Service DNS.
    │
    ├── Client must discover individual Pod addresses?
    │       └── Use a headless Service and verify client behavior.
    │
    ├── Need a DNS alias to an external hostname?
    │       └── Use ExternalName, not raw IP strings.
    │
    ├── Need quick external access or exam-specified node port?
    │       └── Use NodePort and check node firewalls.
    │
    └── Need cloud-managed external load balancing?
            └── Use LoadBalancer, or Ingress/Gateway for HTTP routing.
```

| Decision Question | Prefer This | Avoid This | Reasoning |
|-------------------|-------------|------------|-----------|
| Do clients live in the same cluster? | ClusterIP | NodePort by habit | Internal-only exposure reduces risk and noise |
| Do clients need one stable VIP? | Normal ClusterIP | Headless Service | kube-proxy can balance across ready endpoints |
| Do clients need backend identity? | Headless Service | Client scraping Endpoints manually | DNS can expose Pod records through a supported API path |
| Do you need source IP preservation? | `externalTrafficPolicy: Local` with planned Pod placement | Assuming every node can forward | Local policy drops traffic on nodes without local endpoints |
| Are you troubleshooting no endpoints? | Compare selector and Pod labels first | Restarting kube-proxy first | The backend set is empty before the data plane is relevant |

This framework also helps you answer exam questions without overbuilding. If a prompt asks for a Service reachable only from inside the cluster, do not add a LoadBalancer because it feels more complete. If a prompt asks for a specific NodePort, do not rely on automatic allocation. If a prompt asks why a Service has no endpoints, do not change the Service type; inspect selectors, namespaces, labels, and readiness first. The simplest correct Service is usually the most robust answer.

## Did You Know?

1. **EndpointSlices became stable in Kubernetes v1.21 and the v1 Endpoints API has been deprecated since v1.33**: modern Service troubleshooting should read EndpointSlices because they scale better, support dual-stack, and carry newer routing information; `kubectl get endpoints` still works but prints a deprecation warning first. <!-- exam-version-literal: historical 1.21 1.33 -->
2. **The default NodePort range `30000-32767` has a reserved static band**: automatic assignment starts in `30086-32767`, so a port you request in `30000-30085` is unlikely to be taken already.
3. **kube-proxy IPVS mode has been deprecated since v1.35**: iptables remains the default Linux proxy mode when unspecified, nftables is the replacement, and kube-proxy now warns at startup when no mode is set because the default is planned to move to nftables. <!-- exam-version-literal: historical 1.35 -->
4. **Service ClusterIPs are virtual destinations**: they usually are not assigned to a normal network interface, so the useful test is traffic to the Service port, not whether the virtual IP behaves like a host address.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Selector mismatch leaves a Service with no endpoints | Deployment labels and Service selectors were typed separately and drifted | Compare `kubectl get svc -o yaml`, `kubectl get pods --show-labels`, and EndpointSlices in the same namespace |
| `targetPort` points to the wrong application socket | Authors remember the client-facing Service port but forget the container listens elsewhere | Set `targetPort` to the actual container port or a named container port |
| ClusterIP is used for an externally reachable frontend | ClusterIP is the default, so the Service is created without an obvious error | Change to the requested external exposure pattern, usually NodePort, LoadBalancer, Ingress, or Gateway |
| NodePort is created but unreachable from outside | The Service exists, but network firewalls or security groups block the high port | Confirm node reachability, the NodePort value, and external firewall policy |
| Cross-namespace calls use only the short Service name | DNS search paths first try the caller's namespace | Use `<service>.<namespace>` or the full FQDN for cross-namespace configuration |
| Session affinity is treated as durable state | `ClientIP` stickiness hides the need for shared session storage | Store correctness-critical state outside Pods and use affinity only as a routing preference |
| EndpointSlice evidence is ignored | Operators keep checking only Service YAML after the object exists | Inspect EndpointSlices to see the current backend addresses, readiness, ports, and topology hints |
| `kubectl create service` used for an existing Deployment | The command looks like the imperative equivalent of a Service manifest | It selects `app=<service name>`; use `kubectl expose`, or fix the selector with `kubectl set selector` |
| `internalTrafficPolicy: Local` set for "performance" | It sounds like a harmless locality preference | Traffic from clients on nodes without a local ready or serving-and-terminating endpoint is not forwarded; use `trafficDistribution: PreferSameNode` for a preference with fallback |

## Quiz

<details>
<summary>1. A developer has a Service with <code>port: 80</code> and <code>targetPort: 8080</code>, but their app container listens on port 80. Users report connection refused when hitting the Service. What went wrong and how would you fix it?</summary>

The Service is accepting traffic on port 80 and then forwarding it to port 8080 on each selected Pod. If the container listens on port 80, nothing is accepting traffic on 8080, so the connection can be refused even though DNS and endpoint selection are working. Fix the Service by changing `targetPort` to 80, or change the application and container port definition so the app really listens on 8080. The key distinction is that `port` is the client-facing Service port, while `targetPort` is the backend Pod socket.

</details>

<details>
<summary>2. You deploy a new microservice and create a Service for it, but <code>kubectl get endpointslices -l kubernetes.io/service-name=&lt;service&gt;</code> shows <code>&lt;unset&gt;</code> in the <code>ENDPOINTS</code> column. The Pods are running and show <code>1/1 READY</code>. Walk through your debugging process.</summary>

Running, ready Pods with no endpoints usually means the Service selector does not match them in the same namespace. First inspect the Service selector with `kubectl get svc <name> -o jsonpath='{.spec.selector}'`, then compare it with `kubectl get pods --show-labels` or a targeted `kubectl get pods --selector=...`. Confirm the Service and Pods are in the same namespace, because Services do not select Pods across namespaces. If the Service was made with `kubectl create service`, its selector is `app=<service name>`, which is a common cause. Fix the selector (or the labels), then prove the repair by watching the EndpointSlice list the Pod IPs.

</details>

<details>
<summary>3. A frontend was created as a ClusterIP Service, but external users cannot reach it. What is wrong, what are the options, and what trade-offs should you consider?</summary>

ClusterIP is intentionally internal-only, so outside clients cannot reach it directly. For a quick lab or an exam task, NodePort may be enough, but it exposes a high port on every node and depends on node firewall reachability. LoadBalancer gives a cloud-managed external address when the environment supports it, while Ingress or Gateway is usually better for HTTP routing across multiple Services. The correct fix depends on the requested access pattern, not on changing the app container.

</details>

<details>
<summary>4. During a CKA task, you need to expose <code>payment-api</code> as a NodePort Service on Service port 80, target container port 3000, and NodePort 30100. What would you create, and what happens if you omit <code>targetPort</code>?</summary>

Use a NodePort Service manifest so you can set `nodePort: 30100` explicitly under the Service port. The Service should select the `payment-api` Pods, expose `port: 80`, and forward to `targetPort: 3000`. If you omit `targetPort`, Kubernetes defaults it to the same value as `port`, so traffic goes to port 80 on the Pod instead of port 3000. That would fail if the application only listens on 3000.

</details>

<details>
<summary>5. A Pod in namespace <code>frontend</code> can reach <code>api.backend</code>, but <code>api</code> fails. Explain why and when you would use the full FQDN.</summary>

The short name `api` is resolved relative to the caller's namespace first, so Kubernetes DNS looks for `api.frontend.svc.cluster.local`. The name `api.backend` includes the target namespace, so it resolves to the Service in `backend`. In production configuration, the full name `api.backend.svc.cluster.local` can be clearer because it removes namespace ambiguity and does not depend on search-path assumptions. Short names are convenient inside one namespace, but they are a poor cross-namespace contract.

</details>

<details>
<summary>6. Your team enables <code>externalTrafficPolicy: Local</code> on a NodePort Service, then some node IPs intermittently drop traffic. What should you inspect before changing DNS?</summary>

With `externalTrafficPolicy: Local`, a node only forwards external traffic to local endpoints: ready ones, or serving-and-terminating ones when none is ready. If the load balancer or client sends traffic to a node that has no local backend Pod, the traffic can be dropped even though DNS points to a valid node address. Inspect Pod placement, EndpointSlices, Service policy fields, and any cloud load-balancer health checks that decide which nodes receive traffic. The fix may be to adjust Pod spread, change the policy, or configure health checks to target only nodes with local endpoints.

</details>

<details>
<summary>7. A latency-sensitive cache Service uses <code>trafficDistribution: PreferSameNode</code> on a Kubernetes {{exam-version cka}} cluster, but clients still sometimes reach remote Pods. Is the Service broken?</summary>

No, the word `Prefer` is important. `PreferSameNode` sends a client's traffic to a ready endpoint on its own node when one exists; when the client's node has none, it falls back to an endpoint in the same zone and then to the whole cluster. Verify EndpointSlices and Pod placement before assuming a bug: a client on a node without a cache Pod is expected to reach a remote one. If strict locality is required, `internalTrafficPolicy: Local` gives it, at the price of dropped traffic on nodes without a local endpoint, so pair it with scheduling (a DaemonSet or topology spread) that guarantees a local endpoint where clients run.

</details>

<details>
<summary>8. Every Service, selector, EndpointSlice, DNS lookup, and Pod socket looks correct, but traffic to the ClusterIP still times out on one node. How would you debug kube-proxy evidence across iptables, nftables, and deprecated IPVS modes?</summary>

First confirm which proxy mode the cluster is using, because the evidence lives in different tools. In iptables mode, search the NAT rules for the Service ClusterIP and follow the `KUBE-SVC-*` and `KUBE-SEP-*` chains to see whether the virtual destination maps to backend Pod IPs. In nftables mode, inspect `nft list table ip kube-proxy` for the same Service IP and backend translation rules. In the deprecated IPVS mode, use `ipvsadm -Ln` to compare the virtual server and real server table, then return to EndpointSlices if the data plane lacks the expected backends.

</details>

## Hands-On Exercise

Exercise scenario: build every Service type this module teaches against one small nginx workload, break a selector and repair it, and watch a local-only traffic policy drop traffic on one node and not the other. The goal is not just to make `kubectl` print green output, but to practice the evidence chain: Service object, selector, EndpointSlices, DNS lookup, node port, and traffic policy. Pause after each verification command and say which layer you just proved.

Each task gives the expected result for Kubernetes 1.37 and kind v0.33.0. Record what you see and investigate differences before continuing. <!-- exam-version-literal: example 1.37 -->

The lab runs two images, both pinned by tag: `nginx:1.30` as the backend, because it listens on port 80 and serves a page whose `<title>Welcome to nginx!</title>` line proves which request reached it, and `busybox:1.36` as the client, because its `wget` and `nslookup` show HTTP and DNS results with no extra install. The `1.36` in `busybox:1.36` is BusyBox's own version, not a Kubernetes minor. Renewed Module 5.6 uses the same two images.

### Setup

You need Docker with a running daemon (every `kind` command in this exercise selects kind's Docker provider), kind v0.33.0, and a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block first refuses to run if this shell already records a lab cluster, so a second Setup cannot overwrite the first run's names. It checks the `kubectl` client minor and stops outside 1.36 to 1.38, checks that Docker answers, and records the ID of the Docker daemon that answered, writes it to a `docker-id` file in the run directory before creating the cluster, and so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. Each refusal prints its reason and leaves the block with a non-zero exit status, so a script or an `&&` chain that runs the exercise stops there instead of going on without a cluster. It makes a private, empty directory with `mktemp -d` and derives a per-run cluster name from that directory's random suffix, so two runs never share a name. It writes a kind configuration with one control-plane node and one worker into that directory, because the traffic-policy task needs a client on a node without a backend. It creates the cluster with the Docker provider from the `kindest/node:v1.37.0` image pinned by digest (the digest the kind v0.33.0 release notes publish for that image, recorded in `docs/pins/kubernetes.yaml`) and writes the cluster's kubeconfig only into the run's directory, so your usual kubeconfig is not changed. It then waits for both nodes to be Ready and creates the `services-lab` namespace. <!-- exam-version-literal: example 1.36 1.38 -->

The `svcx` helper always uses this run's kubeconfig, context `kind-<cluster name>`, namespace `services-lab` and private cache. `svcx_wait_ready <service> <count>` checks the Service and polls its EndpointSlices every two seconds for about a minute. Even zero requires a slice. An empty list can mean the controller has yet to create one. `svcx_must_fail` checks both failure and the expected message.

A patch can update the API object while a node still uses its old forwarding rules. `svcx_wait_http` tries up to ten requests, one second apart, looking for the nginx title or, with `timeout`, a failed request reporting a download timeout. If the last attempt still disagrees, inspect the client, URL and last response it prints.

```bash
svcx() {
  command kubectl --kubeconfig "${SVCX_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$SVCX_DIR/cache" \
    --context "kind-${SVCX_CLUSTER:?run the Setup block first}" --namespace services-lab "$@"
}
svcx_wait_ready() {  # usage: svcx_wait_ready <service> <number of ready endpoints>
  local out rc=none count=none attempt
  svcx get service "$1" -o name >/dev/null || return 1
  for attempt in {1..30}; do
    rc=0
    out=$(svcx get endpointslices -l "kubernetes.io/service-name=$1" \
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
svcx_wait_http() {  # client, URL, optional "timeout"
  local attempt out
  for attempt in {1..10}; do
    if out=$(svcx exec "$1" -- wget -qO- --timeout=3 "$2" 2>&1); then
      if [[ ${3:-} != timeout && $out == *'<title>Welcome to nginx!</title>'* ]]; then
        grep -o '<title>Welcome to nginx!</title>' <<<"$out"
        return 0
      fi
    elif [[ ${3:-} == timeout && $out == *'wget: download timed out'* ]]; then
      printf 'Failed as expected: %s\n' "$out"
      return 0
    fi
    sleep 1
  done
  printf 'FAIL: %s from %s expected %s, last response:\n%s\n' "$2" "$1" "${3:-nginx}" "$out" >&2
  return 1
}
svcx_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${SVCX_CREATED:-} || -n ${SVCX_DIR:-} ]]; then
  echo "This shell already records lab cluster '${SVCX_CLUSTER:-unknown}'; run the entire Cleanup block below in this shell before retrying Setup. If cluster creation failed, follow the recovery steps just after Setup instead." >&2; false
elif [[ -z $svcx_minor || $svcx_minor -lt 36 || $svcx_minor -gt 38 ]]; then
  echo "kubectl client minor '${svcx_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! docker info >/dev/null 2>&1; then
  echo 'This lab needs a running Docker daemon; start it first.' >&2; false
elif ! SVCX_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $SVCX_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset SVCX_DOCKER_ID; false
else
  SVCX_DIR=$(mktemp -d /tmp/cka-svcx.XXXXXXXX) &&
    SVCX_CLUSTER=cka-svcx-$(printf %s "${SVCX_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$SVCX_DOCKER_ID" > "$SVCX_DIR/docker-id" &&
    printf 'SVCX_DIR=%s\nSVCX_CLUSTER=%s\nSVCX_DOCKER_ID=%s\n' "$SVCX_DIR" "$SVCX_CLUSTER" "$SVCX_DOCKER_ID" &&
    printf '%s\n' 'kind: Cluster' 'apiVersion: kind.x-k8s.io/v1alpha4' 'nodes:' \
      '- role: control-plane' '- role: worker' >"$SVCX_DIR/kind-config.yaml" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$SVCX_CLUSTER" \
      --config "$SVCX_DIR/kind-config.yaml" --kubeconfig "$SVCX_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    SVCX_CREATED=true &&
    SVCX_CP=$SVCX_CLUSTER-control-plane &&
    SVCX_WORKER=$SVCX_CLUSTER-worker &&
    svcx wait --for=condition=Ready "node/$SVCX_CP" "node/$SVCX_WORKER" --timeout=180s &&
    command kubectl --kubeconfig "$SVCX_DIR/kubeconfig" --cache-dir "$SVCX_DIR/cache" \
      --context "kind-$SVCX_CLUSTER" create namespace services-lab &&
    svcx version
fi
```

Continue only when the block printed the `SVCX_DIR=...`, `SVCX_CLUSTER=...` and `SVCX_DOCKER_ID=...` lines, kind reported the cluster ready, both `node/... condition met` lines and `namespace/services-lab created` appeared, and `svcx version` shows a server version of `v1.37.0`. kind names the nodes `<cluster name>-control-plane` and `<cluster name>-worker`, and with a worker present it keeps the `node-role.kubernetes.io/control-plane:NoSchedule` taint on the control-plane node, which matters in Task 1. If the node wait fails, the cluster is still this run's and the Cleanup block below removes it. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the run's files with `rm -f "$SVCX_DIR/kind-config.yaml"; kept_id=$(<"$SVCX_DIR/docker-id"); rm -f "$SVCX_DIR/docker-id" && rmdir "$SVCX_DIR" && unset SVCX_DIR SVCX_CLUSTER SVCX_DOCKER_ID || { printf '%s\n' "$kept_id" > "$SVCX_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$SVCX_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails, so the cluster can survive a failed Setup. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `SVCX_CREATED=true` and then the Cleanup block below. If the listing succeeds and does not show the name, remove the run's directory with `rm -f "$SVCX_DIR/kubeconfig" "$SVCX_DIR/kind-config.yaml"; kept_id=$(<"$SVCX_DIR/docker-id"); rm -f "$SVCX_DIR/docker-id" && rmdir "$SVCX_DIR" && unset SVCX_DIR SVCX_CLUSTER SVCX_DOCKER_ID || { printf '%s\n' "$kept_id" > "$SVCX_DIR/docker-id"; false; }`.

`svcx` refuses to run when `SVCX_DIR` or `SVCX_CLUSTER` is unset, so a new terminal cannot silently fall back to another cluster: Bash prints `SVCX_DIR: run the Setup block first` and runs nothing. Cluster-scoped reads such as `svcx get nodes` ignore the namespace but still use this run's kubeconfig and context.

### Task 1: Workload, Clients, and a ClusterIP With a Named targetPort

Create the backend and two client Pods. The `web` Deployment runs two nginx replicas pinned to the worker node and names its container port `http`. `client-worker` runs on the worker, next to the backends; `client-cp` runs on the control-plane node, which has no backend, and so needs a toleration for the control-plane taint. Pinning by the `kubernetes.io/hostname` label keeps the placement fixed, which Task 6 depends on.

```bash
svcx apply -f - <<EOF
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
EOF
svcx wait --for=condition=Available deployment/web --timeout=180s
svcx wait --for=condition=Ready pod/client-worker pod/client-cp --timeout=180s
svcx get pods -o wide
```

Expected: `deployment.apps/web created`, `pod/client-worker created` and `pod/client-cp created`, then `deployment.apps/web condition met`, `pod/client-worker condition met` and `pod/client-cp condition met`. `get pods -o wide` shows two `web-...` Pods and `client-worker` on `<cluster name>-worker` and `client-cp` on `<cluster name>-control-plane`, each with a `10.244.x.y` Pod IP. If a wait times out, run `svcx describe pod <name>`; an image pull failure here is an environment problem, not part of the exercise.

Now create a ClusterIP Service whose `targetPort` is the container port name, and check each layer:

```bash
svcx apply -f - <<'EOF'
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
svcx get svc web
svcx_wait_ready web 2
svcx get endpointslices -l kubernetes.io/service-name=web
SVCX_WEB_IP=$(svcx get svc web -o jsonpath='{.spec.clusterIP}')
printf 'Compare the DNS answer with %s\n' "$SVCX_WEB_IP"
svcx exec client-cp -- nslookup web.services-lab.svc.cluster.local
svcx_wait_http client-cp http://web
svcx get servicecidrs
svcx get ipaddresses "$SVCX_WEB_IP"
```

Expected results:

- `service/web created`; `get svc` shows `web` of type `ClusterIP` with a `10.96.x.y` address (kind's default Service range is `10.96.0.0/16`), `EXTERNAL-IP` `<none>` and `PORT(S)` `80/TCP`.
- `PASS: web has 2 ready endpoints`.
- One EndpointSlice named `web-<suffix>` with `ADDRESSTYPE` `IPv4`, `PORTS` `80` (the name `http` resolved to the number in each Pod) and `ENDPOINTS` listing the two `web` Pod IPs.
- The DNS answer includes `$SVCX_WEB_IP`. The independent HTTP check prints `<title>Welcome to nginx!</title>`.
- `get servicecidrs` shows the default ServiceCIDR `kubernetes` with `CIDRS` `10.96.0.0/16`, and `get ipaddresses` shows one IPAddress named after the `web` ClusterIP with `PARENTREF` `services/services-lab/web`.

<details>
<summary>Solution notes for Task 1</summary>

The Service selects `app=web` and sends traffic to the container port named `http`, so the EndpointSlice carries port 80 even though the Service manifest never says 80 for the target. The client on the control-plane node reaches Pods on the worker because the Service defaults to `internalTrafficPolicy: Cluster`. The IPAddress object is the allocator's record of the ClusterIP; if a manifest requests a ClusterIP that is already taken, this is where you find its owner.

</details>

### Task 2: Break a Selector With kubectl create service, Then Repair It

`kubectl create service` looks like the quick way to make a Service for `web`, but it writes its own selector. Predict whether the client sees a timeout or a refusal before you run the last line.

```bash
svcx create service clusterip web-broken --tcp=80:80
svcx get svc web-broken -o jsonpath='{.spec.selector}{"\n"}'
svcx_wait_ready web-broken 0
svcx get endpointslices -l kubernetes.io/service-name=web-broken
svcx_must_fail "wget: can't connect to remote host" svcx exec client-cp -- wget -qO- --timeout=3 http://web-broken
```

Each expected refusal runs through the lab's `svcx_must_fail` helper, which passes only when the command fails and its output contains the text the task names, and which keeps that command inside an `if`, so a refusal is the normal path and does not end a shell that has `errexit` set; an `UNEXPECTED:` line means the command succeeded or failed with a different message, so stop and explain it. Expected results: `service/web-broken created`; the selector prints `{"app":"web-broken"}`, which no Pod carries; `PASS: web-broken has 0 ready endpoints`; the EndpointSlice `web-broken-<suffix>` shows `ENDPOINTS` `<unset>`; and `wget` fails at once with `wget: can't connect to remote host (<ClusterIP>): Connection refused`, followed by `command terminated with exit code 1`, because kube-proxy in iptables mode rejects traffic to a Service with no endpoints.

Repair the selector in place and verify the repair:

```bash
svcx set selector service web-broken app=web
svcx_wait_ready web-broken 2
svcx exec client-cp -- wget -qO- --timeout=3 http://web-broken | grep -o '<title>.*</title>'
```

Expected: `service/web-broken selector updated`, `PASS: web-broken has 2 ready endpoints`, and the nginx title. kube-proxy reprograms the node rules shortly after the EndpointSlice changes, so if `wget` is still refused, wait a few seconds and repeat it.

<details>
<summary>Solution notes for Task 2</summary>

The Service existed, had a ClusterIP and resolved in DNS, yet had nowhere to send traffic: the empty EndpointSlice is the evidence, and the immediate refusal is kube-proxy's answer for a Service without endpoints. `kubectl create service` always writes `app=<service name>`; `kubectl expose deployment web` would have copied the Deployment's selector instead. The repair is proven by the endpoint count and by a successful request, not by the `selector updated` message alone.

</details>

### Task 3: NodePort, Automatic and Fixed

Expose the Deployment as a NodePort, read the port Kubernetes chose, then move it to a fixed port in the static band. Test through both node addresses from inside the cluster.

```bash
svcx expose deployment web --type=NodePort --name=web-np --port=80 --target-port=http
svcx get svc web-np
svcx patch svc web-np --type=json -p '[{"op":"replace","path":"/spec/ports/0/nodePort","value":30080}]'
svcx get svc web-np
SVCX_CP_IP=$(svcx get node "$SVCX_CP" -o jsonpath='{.status.addresses[?(@.type=="InternalIP")].address}')
SVCX_WORKER_IP=$(svcx get node "$SVCX_WORKER" -o jsonpath='{.status.addresses[?(@.type=="InternalIP")].address}')
printf 'control-plane %s, worker %s\n' "$SVCX_CP_IP" "$SVCX_WORKER_IP"
svcx_wait_http client-cp "http://$SVCX_CP_IP:30080"
svcx_wait_http client-cp "http://$SVCX_WORKER_IP:30080"
svcx get svc web-np -o jsonpath='ext={.spec.externalTrafficPolicy} int={.spec.internalTrafficPolicy}{"\n"}'
```

Expected results: `service/web-np exposed`; the first `get svc` shows type `NodePort` and `PORT(S)` `80:<node port>/TCP` with a port in the dynamic band `30086-32767`, because automatic assignment starts there; `service/web-np patched`, and the second `get svc` shows `80:30080/TCP`; the `printf` line shows two addresses on the Docker network kind created; both `svcx_wait_http` calls print the nginx title, even through the control-plane node, which runs no `web` Pod; and the policy line reads `ext=Cluster int=Cluster`, the defaults. Whether `curl http://<node ip>:30080` also works from your own machine depends on whether your container runtime routes kind's network to it; a timeout there is a route outside Kubernetes, not a Service fault.

<details>
<summary>Solution notes for Task 3</summary>

`kubectl expose` has no node-port flag, so a fixed port is set in YAML or, as here, patched in. Port 30080 lies in the static band `30000-30085` that automatic assignment avoids until the dynamic band is full. With `externalTrafficPolicy: Cluster`, the control-plane node accepts the node-port traffic and forwards it to a Pod on the worker; with `Local`, a node without a local endpoint would not forward it.

</details>

### Task 4: Headless Service and DNS

Create a headless Service for the same Pods and compare what DNS returns for it and for the normal Service.

```bash
svcx expose deployment web --name=web-headless --cluster-ip=None --port=80 --target-port=http
svcx get svc web-headless
svcx_wait_ready web-headless 2
svcx exec client-cp -- nslookup web-headless.services-lab.svc.cluster.local
svcx exec client-cp -- nslookup web.services-lab.svc.cluster.local
svcx get pods -l app=web -o wide
```

Expected results: `service/web-headless exposed`; `get svc` shows `CLUSTER-IP` `None` and `PORT(S)` `80/TCP`; `PASS: web-headless has 2 ready endpoints`; the first lookup returns two `Address:` lines, the two `web` Pod IPs that `get pods -o wide` lists; the second returns one `Address:` line, the `web` ClusterIP (`$SVCX_WEB_IP`). BusyBox `nslookup` also asks for IPv6 records and may print a line saying it found no answer for them; in this IPv4-only cluster that is expected.

<details>
<summary>Solution notes for Task 4</summary>

A headless Service still has a selector and EndpointSlices, but no virtual IP, so DNS answers with the ready Pod addresses and the client chooses among them. The normal Service hides the Pods behind one stable address that kube-proxy translates.

</details>

### Task 5: ExternalName as a DNS Alias

Create an ExternalName Service that aliases the `web` Service's full name. Pointing it at a name inside the cluster keeps the task independent of internet access; for a real external dependency you would use its public DNS name.

```bash
svcx create service externalname web-alias --external-name=web.services-lab.svc.cluster.local
svcx get svc web-alias
svcx get endpointslices -l kubernetes.io/service-name=web-alias
svcx exec client-cp -- nslookup web-alias.services-lab.svc.cluster.local
svcx exec client-cp -- wget -qO- --timeout=3 http://web-alias | grep -o '<title>.*</title>'
```

Expected results: `service/web-alias created`; `get svc` shows type `ExternalName`, `CLUSTER-IP` `<none>`, `EXTERNAL-IP` `web.services-lab.svc.cluster.local` and `PORT(S)` `<none>`; `get endpointslices` prints `No resources found in services-lab namespace.`, because an ExternalName Service has no selector and no endpoints; `nslookup` shows `canonical name = web.services-lab.svc.cluster.local` and then the `web` ClusterIP; and `wget` prints the nginx title, because the client followed the alias to the `web` Service.

<details>
<summary>Solution notes for Task 5</summary>

The ExternalName Service exists only in DNS: CoreDNS answers its name with a CNAME record, and the client resolves and connects to the target itself. No kube-proxy rule and no EndpointSlice is involved, which is why an ExternalName cannot fix reachability, TLS names, or authentication for the target.

</details>

### Task 6: internalTrafficPolicy Local, Then Restore It

Make the `web` Service local-only for in-cluster traffic and call it from both clients. Predict which client fails, and how, before you run it.

```bash
svcx patch svc web -p '{"spec":{"internalTrafficPolicy":"Local"}}'
svcx get svc web -o jsonpath='int={.spec.internalTrafficPolicy}{"\n"}'
svcx exec client-worker -- wget -qO- --timeout=3 http://web | grep -o '<title>.*</title>'
svcx_wait_http client-cp http://web timeout
```

Expect `service/web patched` and `int=Local`. The worker still serves the nginx page. On the control-plane node, an early request can still reach nginx while kube-proxy updates the rules. Once the policy takes effect, this node has no local backend and drops the traffic. Look for `wget: download timed out` after about three seconds on that attempt. A refusal like Task 2's would fail this check.

Restore the default and verify the restore:

```bash
svcx patch svc web -p '{"spec":{"internalTrafficPolicy":"Cluster"}}'
svcx get svc web -o jsonpath='int={.spec.internalTrafficPolicy}{"\n"}'
svcx_wait_http client-cp http://web
```

Expect `service/web patched`, `int=Cluster`, then the nginx title once forwarding resumes on the control-plane node.

<details>
<summary>Solution notes for Task 6</summary>

`internalTrafficPolicy: Local` is a requirement, not a preference: it removes every path except the local one. The EndpointSlice never changed and DNS still resolved, so the failure is visible only when you compare clients on different nodes. If you needed locality with a fallback, `trafficDistribution: PreferSameNode` would send `client-worker` to a local Pod and still serve `client-cp` from the worker.

</details>

### Task 7: A LoadBalancer Without a Load-Balancer Controller

```bash
svcx expose deployment web --type=LoadBalancer --name=web-lb --port=80 --target-port=http
svcx get svc web-lb
svcx get svc web-lb -o jsonpath='class={.spec.loadBalancerClass} ingress={.status.loadBalancer.ingress}{"\n"}'
svcx delete svc web-lb
svcx_must_fail 'services "web-lb" not found' svcx get svc web-lb
```

Expected results: `service/web-lb exposed`; `get svc` shows type `LoadBalancer`, `EXTERNAL-IP` `<pending>` and `PORT(S)` `80:<node port>/TCP`; the jsonpath line prints `class= ingress=`, an empty class and no ingress status; `service "web-lb" deleted from services-lab namespace`; and the last command runs through `svcx_must_fail` and fails with `Error from server (NotFound): services "web-lb" not found`, which confirms the removal.

<details>
<summary>Solution notes for Task 7</summary>

`<pending>` means nothing has written `.status.loadBalancer.ingress`: kind runs no load-balancer controller, so the request waits forever, while the node port underneath already works. On a cloud cluster you would read the cloud controller manager's events next; on kind you could install Cloud Provider KIND.

</details>

### Task 8: Challenge — Scale, Count, and Switch Type

```bash
# YOUR TASK (complete in under 5 minutes, all with svcx):
# 1. Create a Deployment 'challenge-app' (nginx:1.30, 3 replicas, container port 80)
# 2. Expose it as a ClusterIP Service on port 80
# 3. Prove it has 3 ready endpoints
# 4. Scale to 5 replicas and prove 5 ready endpoints
# 5. Switch the Service to NodePort without deleting it, and read the assigned nodePort
# 6. Delete the Deployment and the Service
```

<details>
<summary>Solution for the challenge</summary>

```bash
svcx create deployment challenge-app --image=nginx:1.30 --replicas=3 --port=80
svcx expose deployment challenge-app --port=80
svcx_wait_ready challenge-app 3
svcx scale deployment challenge-app --replicas=5
svcx_wait_ready challenge-app 5
svcx patch svc challenge-app -p '{"spec":{"type":"NodePort"}}'
svcx get svc challenge-app -o jsonpath='{.spec.ports[0].nodePort}{"\n"}'
svcx delete deployment challenge-app
svcx delete svc challenge-app
```

Expected: `PASS: challenge-app has 3 ready endpoints`, then `PASS: challenge-app has 5 ready endpoints`; the patch prints `service/challenge-app patched` and the jsonpath line a port in `30086-32767`; the deletes print `deployment.apps "challenge-app" deleted from services-lab namespace` and `service "challenge-app" deleted from services-lab namespace`. Changing `type` in place keeps the ClusterIP; deleting and recreating the Service would allocate a new one. `--port=80` on `create deployment` matters: without a container port, `kubectl expose` without `--port` has nothing to copy.

</details>

**Card A: An unready Pod that still matches the Service selector stays in the ready endpoints.** A learner sees three matching Pod labels and assumes the Service will continue sending requests to all three after one probe fails.

<details>
<summary>Check your prediction</summary>

Failure layer: selector match versus endpoint readiness. Next action: inspect the Pod's Ready condition and the Service's EndpointSlices; the failed probe makes that Pod's endpoint unready, so normal Service routing does not select it for new requests despite its matching labels.

</details>

**Card B: externalTrafficPolicy Local forwards to a Pod on another node when this node has no local ready endpoint.** A client reaches this node's NodePort while the only ready backend runs elsewhere and expects automatic cross-node fallback.

<details>
<summary>Check your prediction</summary>

Failure layer: strict external traffic policy versus topology preference. Next action: inspect `externalTrafficPolicy`, EndpointSlice node names and conditions, and Pod placement; with `Local` in iptables and nftables modes, a node forwards external traffic only to its own endpoints (ready ones, or serving-and-terminating ones when none is ready). While the Service still has a usable endpoint on another node, kube-proxy drops the traffic on a node with neither, so the client times out instead of reaching a remote Pod ([Virtual IPs and Service Proxies: external traffic policy](https://kubernetes.io/docs/reference/networking/virtual-ips/#external-traffic-policy)).

</details>

**Card C: The Service ClusterIP is one of the selected Pod IPs.** An operator compares `kubectl get svc` with `kubectl get pods -o wide` and expects the stable front door to appear in both columns.

<details>
<summary>Check your prediction</summary>

Failure layer: virtual Service address versus backend Pod addresses. Next action: compare the Service's `.spec.clusterIP` with the addresses in its EndpointSlices; the ClusterIP comes from the Service IP range, while the endpoint addresses identify selected Pods that receive forwarded traffic.

</details>

**Card D: Changing which Pods are ready changes the Service DNS name.** A rollout replaces two ready Pods, and a client expects to discover a new Service hostname before sending its next request.

<details>
<summary>Check your prediction</summary>

Failure layer: stable Service discovery name versus changing backend membership. Next action: resolve the same Service name and inspect its EndpointSlices separately; for a normal ClusterIP Service, the DNS name continues to identify the Service while ready Pod membership changes behind it.

</details>

**Success Criteria**:

- [ ] You can create ClusterIP, NodePort, headless, ExternalName and LoadBalancer Services and explain why each type fits its caller.
- [ ] You can map Service `port` to a numbered or named `targetPort` without guessing which socket receives traffic.
- [ ] You can debug a Service with zero endpoints by comparing selectors, labels, namespaces, and readiness, and prove the repair from EndpointSlices.
- [ ] You can explain why an empty Service is refused while a `Local` policy without a local endpoint times out.
- [ ] You can inspect EndpointSlices, ServiceCIDRs and IPAddresses and decide whether the failure is in discovery, routing, or the application.

### Cleanup

Remove only what Setup created: this run's kind cluster (which also removes every exercise object) and the run's private directory. The function refuses to run unless this session created the cluster and `SVCX_CLUSTER` is the name Setup derives from the `mktemp` directory in `SVCX_DIR`, so a directory and a name restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by its per-run name with the Docker provider and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's `kubectl` cache directory, the kubeconfig, the kind configuration, and the now empty directory. It never touches another kind cluster, your usual kubeconfig, or your own `kubectl` cache.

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
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$SVCX_CLUSTER" --kubeconfig "$SVCX_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $SVCX_DIR until deletion of $SVCX_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$SVCX_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $SVCX_CLUSTER; run svcx_cleanup again." >&2; return 1
  fi
  rm -rf -- "$SVCX_DIR/cache" &&
    rm -f -- "$SVCX_DIR/kubeconfig" "$SVCX_DIR/kind-config.yaml" &&
    if ! extra=$(find "$SVCX_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $SVCX_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$SVCX_DIR/docker-id" && rmdir -- "$SVCX_DIR" || { printf '%s\n' "$recorded" > "$SVCX_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $SVCX_CLUSTER and $SVCX_DIR."
  unset SVCX_CREATED SVCX_CLUSTER SVCX_DIR SVCX_DOCKER_ID SVCX_CP SVCX_WORKER SVCX_WEB_IP SVCX_CP_IP SVCX_WORKER_IP svcx_minor
  unset -f svcx svcx_must_fail svcx_wait_ready svcx_wait_http
}
svcx_cleanup
```

Check the status immediately with `echo "$?"`. Success returns zero. If cleanup stops, correct the reported problem and retry in this shell. Running the block again after success returns nonzero and prints `This session did not create a lab cluster; nothing removed.` The run variables have already been cleared.

Expected result: kind prints `Deleting cluster "cka-svcx-..."`, then the final line reads `Removed kind cluster cka-svcx-<suffix> and /tmp/cka-svcx.<suffix>.` There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. Deleting the cluster also ends every object the tasks created, because they exist only inside this run's cluster. If `rmdir` reports that the directory is not empty, you saved other files there; move them out, leave the `docker-id` file in place, and run the Cleanup block again. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `rm -f "$SVCX_DIR/kubeconfig" "$SVCX_DIR/kubeconfig.lock"` and run the Cleanup block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, recover in a new one with the `SVCX_DIR=...`, `SVCX_CLUSTER=...` and `SVCX_DOCKER_ID=...` lines Setup printed (if you no longer have them, `ls -d /tmp/cka-svcx.*` shows run directories, and each cluster name is `cka-svcx-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `SVCX_DOCKER_ID=$(<"$SVCX_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone). Set the variables to those values, confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `SVCX_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and it deletes the cluster through the run's own kubeconfig, so kind never touches your usual kubeconfig. Do this only for a run directory and cluster you know this exercise created.

## Sources

Each entry names what it backs. Kubernetes behaviour was checked on 2026-12-02 against the current kubernetes.io pages (which serve the Kubernetes 1.37 documentation), the v1.37.0 source tag and the 1.33 to 1.37 changelogs; kind behaviour against the kind v0.33.0 release notes and source. Shared facts agree with the renewed [Module 5.6](../../part5-troubleshooting/module-5.6-services/), [Module 5.5](../../part5-troubleshooting/module-5.5-networking/) and [Module 1.1](../../part1-cluster-architecture/module-1.1-control-plane/). <!-- exam-version-literal: historical 1.33 1.37 -->

- [BusyBox nslookup](https://github.com/mirror/busybox/blob/1_36_stable/networking/nslookup.c#L635-L646) records a failed DNS reply in the exit status. [Search suffix handling](https://github.com/mirror/busybox/blob/1_36_stable/networking/nslookup.c#L797-L819) explains why the full name avoids extra lookups.
- [CKA Curriculum v1.37 (CNCF)](https://github.com/cncf/curriculum/blob/b3c8508b9f6cd0bcfa76c2e4b7cc9b6a2f109bec/CKA_Curriculum_v1.37.pdf) — "Use ClusterIP, NodePort, LoadBalancer service types and endpoints" under Services and Networking (20%). <!-- exam-version-literal: example 1.37 -->
- [Service](https://kubernetes.io/docs/concepts/services-networking/service/) — Service types and defaults, `port` and `targetPort` (a number or a container port name), multi-port naming, Services without selectors and custom EndpointSlices (the `kubernetes.io/service-name` label, no loopback, link-local or ClusterIP endpoints, and no API-server proxying, so `kubectl port-forward` to a selectorless Service fails), "Endpoints (deprecated)" since v1.33 with no dual-stack, no `trafficDistribution` data and truncation above 1000 endpoints, the NodePort range and `--service-node-port-range`, the static band `30000-30085` and dynamic band `30086-32767`, LoadBalancer status, `allocateLoadBalancerNodePorts`, `loadBalancerClass` (ignored by the default implementation, immutable), `ipMode` `VIP` and `Proxy`, ExternalName with IPv4-looking names, headless Services, environment variables only for Services created before the Pod, and "External IPs" deprecated since v1.36. <!-- exam-version-literal: historical 1.33 1.36 -->
- [Virtual IPs and Service Proxies](https://kubernetes.io/docs/reference/networking/virtual-ips/) — the Linux kube-proxy modes, "In Kubernetes 1.37, this is `iptables`, but a future version of Kubernetes will change the default to `nftables`", ipvs deprecated since v1.35 and disabled by default from v1.40 and removed in v1.43 via the `KubeProxyIPVS` gate, session affinity (`None` default, `timeoutSeconds` default 10800), ServiceCIDR and IPAddress objects with the default ServiceCIDR `kubernetes`, internal and external traffic policy (`Local` drops or does not forward without node-local endpoints), the load-balancer health check, `PreferSameZone`, `PreferSameNode` with its same-zone then cluster-wide fallback, `PreferClose` deprecated, and `Local` policies taking precedence over `trafficDistribution`. <!-- exam-version-literal: historical 1.35 1.37 1.40 1.43 -->
- [Service ClusterIP allocation](https://kubernetes.io/docs/concepts/services-networking/cluster-ip-allocation/) — the static and dynamic ClusterIP bands and the band formula `min(max(16, cidrSize / 16), 256)`.
- [IPv4/IPv6 dual-stack](https://kubernetes.io/docs/concepts/services-networking/dual-stack/) — `ipFamilyPolicy` `SingleStack` (default), `PreferDualStack` and `RequireDualStack`, and the first listed family deciding `.spec.clusterIP`.
- [EndpointSlices](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/) — EndpointSlices as the current endpoint API, stable since v1.21, and the `ready`, `serving` and `terminating` conditions. <!-- exam-version-literal: historical 1.21 -->
- [DNS for Services and Pods](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/) — Service names inside and across namespaces, headless Service records returning Pod addresses, and ExternalName CNAME records.
- [Using Source IP](https://kubernetes.io/docs/tutorials/services/source-ip/) — NodePort traffic source-NATed by default and `externalTrafficPolicy: Local` preserving the client address.
- [Service API reference](https://kubernetes.io/docs/reference/kubernetes-api/core/service-v1/), [ServiceCIDR](https://kubernetes.io/docs/reference/kubernetes-api/networking/service-cidr-v1/) and [IPAddress](https://kubernetes.io/docs/reference/kubernetes-api/networking/ip-address-v1/) API references — field names and defaults for `externalTrafficPolicy`, `internalTrafficPolicy`, `healthCheckNodePort` and `sessionAffinityConfig`, and the `networking.k8s.io/v1` kinds.
- [Kubernetes API source, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/types.go) and [Service defaults](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go) — `PreferClose` "Deprecated: use PreferSameZone", the 10800-second affinity default and the 86400-second ceiling, `targetPort` defaulting to `port`, and both traffic policies defaulting to `Cluster`. [Service validation, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go) — required, unique DNS-label port names on multi-port Services and the affinity bounds. [Service warnings, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/api/service/warnings.go) — the `PreferClose` and `externalIPs` warning texts. [core/v1 lifecycle, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/lifecycle.go) marks Endpoints deprecated in 1.33 with the replacement `discovery.k8s.io/v1` EndpointSlice, and the [API server deprecation helper, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/deprecation/deprecation.go), which the [request installer](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/installer.go) calls for every deprecated kind, builds the warning `v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice`. <!-- exam-version-literal: example 1.37 --> <!-- exam-version-literal: historical 1.33 -->
- [Feature gates, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go) — `PreferSameTrafficDistribution` GA since 1.35, `KubeProxyIPVS` marked deprecated in 1.37 and on by default, `NFTablesProxyMode` GA since 1.33, and `MultiCIDRServiceAllocator` GA since 1.33 and locked on since 1.34. [networking.k8s.io/v1 types, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/networking/v1/types.go) — ServiceCIDR and IPAddress introduced in v1 at 1.33. [NodePort allocator, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/service/portallocator/allocator.go) — the static band `min(max(16, range size / 32), 128)`. [ClusterIP allocator errors, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/service/ipallocator/interfaces.go) — `provided IP is already allocated`. <!-- exam-version-literal: example 1.37 --> <!-- exam-version-literal: historical 1.33 1.34 1.35 -->
- [kube-proxy Linux startup, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-proxy/app/server_linux.go) — `No kube-proxy mode specified: defaulting to 'iptables'` naming 1.40, the `KubeProxyDefaultMode` Node event, the ipvs deprecation message, and the `Using iptables Proxier` log line. [iptables proxier](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go) and [nftables proxier](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/nftables/proxier.go), v1.37.0 — the `<namespace>/<service> cluster IP` comment, random endpoint choice (`statistic` probabilities, `numgen random`), `REJECT` for `has no endpoints`, `DROP` for `has no local endpoints`, and the `kube-proxy` nftables table. <!-- exam-version-literal: example 1.37 --> <!-- exam-version-literal: historical 1.40 -->
- [kubectl expose, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/expose/expose.go), [kubectl create service, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_service.go) and [kubectl set selector, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/set/set_selector.go) — the `expose` flags (`--port`, `--target-port`, `--type`, `--name`, `--protocol`, `--selector`, `--cluster-ip`; no node-port flag), the selector and port copied from the exposed object and `couldn't find port via --port flag or introspection`; `create service` writing `app=<name>`, `--tcp`, `--clusterip`, `--node-port` and `--external-name`; and `selector updated`. <!-- exam-version-literal: example 1.37 -->
- [kubectl Quick Reference](https://kubernetes.io/docs/reference/kubectl/quick-reference/) and [kubectl expose](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_expose/) — the generated command references.
- [Kubernetes v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) — kube-proxy warns when started without an explicit mode (#139957); kubeadm sets `mode: iptables` when none is given (#139777) and warns that ipvs is deprecated (#139067). [Kubernetes v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) — warnings and deprecation for `.spec.externalIPs` (#137293). [Kubernetes v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md) — `PreferSameZone` and `PreferSameNode` GA and `PreferClose` deprecated; ipvs mode deprecated (#134539). [Kubernetes v1.33 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.33.md) — "The v1 Endpoints API is now officially deprecated (though still fully supported)" (#130098) and `MultiCIDRServiceAllocator` graduated to stable. <!-- exam-version-literal: historical 1.33 1.35 1.36 1.37 -->
- [Version Skew Policy: kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl is supported within one minor version of `kube-apiserver`, so 1.36 to 1.38 for the 1.37 lab cluster. <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` digest used by the lab (also in `docs/pins/kubernetes.yaml`). [kind defaults, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/apis/config/v1alpha4/default.go) — Pod subnet `10.244.0.0/16`, Service subnet `10.96.0.0/16` and kube-proxy mode iptables. [kind kubeadm init, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/create/actions/kubeadminit/init.go) — the control-plane taint removed only for a single-node cluster. [kind cluster creation, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/create/create.go) — node deletion after a failed step, ignored delete errors, and the kubeconfig export last. [kind: LoadBalancer](https://kind.sigs.k8s.io/docs/user/loadbalancer/) — LoadBalancer Services stay pending without Cloud Provider KIND.
- [Ingress](https://kubernetes.io/docs/concepts/services-networking/ingress/) and [Gateway API](https://gateway-api.sigs.k8s.io/) — the HTTP routing layers that sit in front of Services, taught in [Module 3.4](../module-3.4-ingress/).

## Next Module

[Module 3.2: Endpoints & EndpointSlices](../module-3.2-endpoints/) - Plunge deeper into the architectural transition from legacy Endpoints to highly scalable EndpointSlices, exploring exactly how Kubernetes tracks large numbers of Pods at enterprise scale.
