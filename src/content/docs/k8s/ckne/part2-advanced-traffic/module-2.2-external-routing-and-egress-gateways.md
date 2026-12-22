---
title: "Module 2.2: Routing to Expose Networks & Cluster Egress Gateways"
slug: k8s/ckne/part2-advanced-traffic/module-2.2-external-routing-and-egress-gateways
sidebar:
  order: 32
---
> **Complexity**: `[COMPLEX]` - Both edges of the cluster: how traffic gets in, and which address it leaves from
>
> **Time to Complete**: 60-75 minutes for the reading; allow about 60 minutes more for the hands-on exercise. Both are unmeasured planning estimates; cluster creation and image pulls are excluded.
>
> **Prerequisites**: [Module 1.2: kube-proxy Replacement, CoreDNS, Endpoint Availability & Gateway API](/k8s/ckne/part1-core-service-operations/module-1.2-kube-proxy-coredns-endpoints-and-gateway-api/), [BGP & Routing for Kubernetes](/on-premises/networking/module-3.2-bgp-routing/) for sessions, AS numbers and route selection, [Istio Traffic Management](/k8s/ica/module-1.2-istio-traffic-management/) for `VirtualService` and `DestinationRule`, and [CKA 3.6: Network Policies](/k8s/cka/part3-services-networking/module-3.6-network-policies/)
>
> **Exam environment**: The CKNE exam environment runs Kubernetes {{exam-version ckne}}. The hands-on lab pins the Kubernetes 1.37 kind node image, the exam version recorded in `docs/pins/kubernetes.yaml` on 2026-12-20; if the exam moves to a newer minor before the lab does, the lab still runs 1.37. <!-- exam-version-literal: example 1.37 -->

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Configure** Cilium's BGP control plane to peer with an external router and advertise Service addresses, and **verify** the session and the route from both ends.
- **Diagnose** a Service that has an external address but cannot be reached, by separating address assignment, advertisement and delivery.
- **Compare** `externalTrafficPolicy: Cluster` and `Local`, and **predict** the router's next hops, the source address a Pod sees and the behaviour of a node without an endpoint.
- **Configure** a `CiliumEgressGatewayPolicy` that gives selected Pods a fixed source address, and **diagnose** it from the agent's egress table.
- **Configure** mesh egress through an Istio egress gateway under `REGISTRY_ONLY`, and **interpret** the access log of a request that was blocked, misrouted or sent without a gateway.
- **Evaluate** which exit control a requirement needs, and **close** the bypass that a Pod without a sidecar has.

---

## Why This Module Matters

Domain 3 of the CKNE curriculum, Advanced Traffic Management, is 20% of the exam. Two of its four competencies are about the edge of the cluster: "Implementing Routing to Expose Networks" and "Configuring Egress Gateways for Cluster Exit Traffic". Part 1 stayed inside the cluster, where one team owns every hop. At the edge, a router, a firewall or a partner's allowlist that you do not control has to agree with what your cluster does.

That changes how faults look. Inside the cluster, a broken Service usually has no endpoints. At the edge, every object can be healthy while the network outside has never heard of the address, or sees traffic arrive from an address it does not expect.

Hypothetical scenario: a payments team moves a workload to a new node pool. The Pods are Ready and every Service works. The bank's API starts to refuse connections, because the bank allowlists source addresses and the traffic now leaves from new nodes. The same week, a new Service gets its external address within seconds, and nobody outside can open it. In both cases `kubectl get` shows nothing wrong. The evidence is one step further out: in the router's table, and in the address the other side saw. This module teaches you to look there.

---

## Exam Knowledge and Lab Scaffolding

The lab runs on kind, so some of its steps exist only to imitate a network edge on your machine. Keep the two apart as you read:

| You will see | What it is | On the exam |
|---|---|---|
| An FRR container and `vtysh` | Lab scaffolding: a real BGP router that stands in for a top-of-rack switch | You may be given a peer's address and AS number; the task names them. Router administration is not a CKNE competency |
| An `agnhost` container outside the cluster | Lab scaffolding: a server that reports the source address it saw | The external system the task names |
| `docker run`, `docker exec`, `docker inspect` | How the lab reaches containers and node addresses | `ssh <host>`, and `kubectl get nodes -o wide` for addresses |
| The `edgelab` and `edgelab_helm` helpers | Wrappers that pin this run's kubeconfig, context and namespace | Plain `kubectl` (or `k`) and `helm`, against the context the task names |
| Cilium's BGP objects, `CiliumLoadBalancerIPPool`, `CiliumEgressGatewayPolicy`; Istio's `ServiceEntry`, `Gateway`, `VirtualService`, `DestinationRule` | One implementation of each competency. The Linux Foundation lists Cilium and Istio among its example tools | Know what each object does and where its documentation is; copy the shape from `docs.cilium.io` or `istio.io/latest/docs` |
| `externalTrafficPolicy`, `NetworkPolicy`, reading a source address, separating assignment from advertisement | Exam knowledge that does not depend on a vendor | The same fields and the same reasoning |

Both documentation sites are on the CKNE's allowed list. The FRR documentation and MetalLB's site are not.

---

## Exposing a Network: Assign, Advertise, Deliver

### Three jobs, three owners

A `LoadBalancer` Service works from outside only when three separate jobs are done:

```text
   1. ASSIGN                  2. ADVERTISE                 3. DELIVER
  +--------------------+    +----------------------+    +----------------------+
  | a controller fills |    | something tells the  |    | the receiving node   |
  | status.loadBalancer|--->| network which node   |--->| translates the       |
  | from a pool        |    | to send packets to   |    | address to a Pod     |
  +--------------------+    +----------------------+    +----------------------+
    kubectl get service       the router's table          externalTrafficPolicy
    shows EXTERNAL-IP         shows a next hop            decides which Pods
```

In a cloud, one controller usually does the first two jobs, so they look like one. On your own network they are separate, and an address in `EXTERNAL-IP` proves only the first.

Module 1.2 covered the first job with a `CiliumLoadBalancerIPPool` and the third with the kube-proxy replacement. The second job is new here. There are two common ways to do it:

| | L2 announcement | BGP |
|---|---|---|
| How the network learns | One node answers ARP or NDP requests for the address | Nodes open a routing session and advertise the address as a route |
| Cilium object | `CiliumL2AnnouncementPolicy`, shown in [Advanced Cilium](/k8s/cca/module-1.1-advanced-cilium/) | The BGP objects in the next section |
| Which nodes receive traffic | One node at a time for each address | Every node that advertises, if the router uses equal-cost multipath (ECMP) |
| What the network must provide | Clients or a router on the same L2 segment | A router that peers with the nodes |
| When a node fails | Another node takes over the address and answers for it | The router drops that next hop when the session ends |
| With `externalTrafficPolicy: Local` | Depends on the version: from 1.20.2, Cilium's 1.20 releases skip a node without a local backend; the 1.20 documentation still lists the two as incompatible <!-- exam-version-literal: example 1.20 --> | Cilium advertises only from nodes with a local endpoint |

[MetalLB](/platform/toolkits/infrastructure-networking/networking/module-5.4-metallb/) and [Load Balancing Without Cloud](/on-premises/networking/module-3.3-load-balancing/) teach both modes with MetalLB. The lab here uses Cilium's BGP control plane. It does not exercise L2 announcements.

### Cilium's BGP objects

[Advanced Cilium](/k8s/cca/module-1.1-advanced-cilium/) introduces these objects. What matters under a clock is how they find each other, because each link is a name or a label, and a mistake in one of them is not an API error:

```text
  CiliumBGPClusterConfig                    which nodes peer, with whom
    nodeSelector (optional) --> Nodes
    peers[].peerAddress / peerASN
    peers[].peerConfigRef.name
              |
              v
  CiliumBGPPeerConfig                       how the session behaves
    timers, gracefulRestart, authSecretRef
    families[].advertisements.matchLabels
              |
              v
  CiliumBGPAdvertisement                    which prefixes are offered
    advertisementType: Service, addresses: [LoadBalancerIP]
    selector.matchLabels
              |
              v
  Service (labels, externalTrafficPolicy)   gets its address from
                                            CiliumLoadBalancerIPPool
```

The operator turns the cluster configuration into one `CiliumBGPNodeConfig` for each node, and the agent on that node runs the session. Four defaults explain most surprises:

- **Nothing is advertised unless an advertisement matches.** The documentation says it plainly: "Default configuration is to not advertise any prefix." A session can be established and carry no routes.
- **Cilium opens the connection and does not listen.** The other router must accept connections from the node addresses. In FRR, `bgp listen range <prefix> peer-group <name>` accepts any peer in a prefix, so new nodes need no router change. FRR accepts 100 such dynamic neighbors by default; `bgp listen limit` raises it.
- **Service addresses are advertised as exact routes**, `/32` for IPv4 and `/128` for IPv6.
- **The hold timer is 90 seconds.** If a node disappears without closing its session, the router can keep sending traffic to it for that long. The documentation recommends lower values in data centers and uses 9 and 3 seconds as its example for hold and keepalive.

The router has a say too. With its traditional defaults, FRR follows RFC 8212: an external session without an inbound policy accepts no routes, and the summary shows `(Policy)` instead of a prefix count. The lab turns that off with `no bgp ebgp-requires-policy` to stay short. On a production router, write the filter that accepts exactly your pool's prefixes. It protects the network from a cluster that advertises something by mistake.

### Reading the chain when an address is unreachable

Start at the object nearest to you and walk outward. Stop at the first line that fails:

| Check | Command | If it fails |
|---|---|---|
| The Service has an address | `kubectl get service <name>` | No pool, or a pool that does not select this Service |
| The session is up on every node | `kubectl get ciliumbgpnodeconfigs -o yaml`, then `status.bgpInstances[].peers[].peeringState` | Wrong peer address or AS number, or the router refuses the node |
| The cluster configuration is valid | `kubectl describe ciliumbgpclusterconfig <name>`, conditions `NoMatchingNode`, `MissingPeerConfigs`, `ConflictingClusterConfig` | A selector or a reference |
| A prefix is advertised | The peer's `routeCount` in the same status | The labels on the advertisement or on the Service, or `externalTrafficPolicy: Local` without a ready endpoint |
| The router holds the route | On the router: the prefix and its next hops | The router's import policy |
| The node delivers | `curl` to a node that advertises the address | Endpoints and `externalTrafficPolicy` |

> **Pause and predict:** a Service of type `LoadBalancer` shows an `EXTERNAL-IP`. Both nodes report `established`, and the router reports zero prefixes from each. Which two label selectors could cause this, and which one would you check first?

<details>
<summary>Reveal the answer</summary>

The peer configuration selects the `CiliumBGPAdvertisement` by label, and the advertisement selects the Service by label. Check the Service first if other Services are already advertised, because that proves the first link. If nothing at all is advertised, start with the peer configuration. If both match, compare the two ends: when Cilium's `routeCount` says that it advertised the route and the router still counts `0`, look at the router's import filter. FRR prints `(Policy)` instead of a number only when a required import policy is missing altogether, not when a filter rejects your prefix.

</details>

### externalTrafficPolicy changes the route, not only the source

Module 1.2 showed what the policy does to the source address on one node. With BGP, the same field also decides who advertises:

| | `Cluster` | `Local` |
|---|---|---|
| Who may receive a request | Every node forwards to any ready endpoint | Only a node with a ready local endpoint |
| What Cilium advertises | The address from every peering node, even one without a Pod | The address only from nodes with a local endpoint |
| Client source address | Can be lost: if the request crosses to another node in SNAT mode, the Pod sees an address of the first node | Kept |
| Spread of traffic | Across the nodes, then across all ready Pods | Across the advertising nodes only; a node with one Pod gets about the same share as a node with three |
| When a node's last Pod goes away | The route stays | The route is withdrawn from that node |

Task 4 of the lab puts one Pod on one of two nodes and asks you to predict what the switch changes.

A NodePort client gets no routing help. It chooses a node itself, and under `Local` a node without an endpoint does not forward. A load balancer in front of NodePorts learns the same fact from `healthCheckNodePort`, which Module 1.2 reads from both nodes.

### What a real fabric adds

The lab proves the objects and the protocol. These points come from the documentation and were **not exercised in the lab**; learn them as reasoning:

- **ECMP has a ceiling.** Many routers limit the number of equal-cost paths they hold. If more nodes advertise an address than the router can use, the rest carry nothing. Ask the network team for the limit, then use a `nodeSelector` to peer from fewer nodes.
- **ECMP rehashes.** When a next hop appears or disappears, the router can move existing connections to another node, and that node may choose another Pod, which resets the connection. Resilient hashing on the router helps, as does Cilium's Maglev setting with `Cluster`.
- **An agent restart drops the session.** The BGP speaker lives in the Cilium agent, so an upgrade withdraws that node's routes until the agent is back. Graceful restart tells the router to keep them for a while. The price is slow detection of a real failure: the router may wait for the hold time plus the restart time.
- **There is no BFD.** Bidirectional Forwarding Detection is the usual way to detect a dead path quickly, and the Cilium 1.20 documentation says that Cilium does not support it. Shorter BGP timers are the substitute. <!-- exam-version-literal: example 1.20 -->
- **Take a node out in order.** Drain it, change the label that the cluster configuration selects so that its sessions end, wait for the router to remove the routes, and only then shut it down.

---

## Leaving the Cluster from a Known Address

### Which address does a Pod leave with?

A Pod's address usually means nothing outside the cluster, so the node masquerades: it rewrites the source to its own address when the packet leaves. The other side sees whichever node the Pod happens to run on. That is fine until someone outside has to recognise you by address. Then three things you treat as routine change your identity: rescheduling, scaling and replacing nodes.

An egress gateway separates "where the Pod runs" from "where its traffic leaves". Selected traffic is sent to a gateway node first, and that node rewrites the source to an address you chose:

```text
  worker                        gateway node                    outside
  +------------------+          +-----------------------+       +-----------------+
  | Pod              |  tunnel  | SNAT to the egress IP |       | firewall allows |
  | matches policy   |--------->| (egressIP, interface  |------>| one address     |
  | 10.244.1.7       |          |  or default route)    |       |                 |
  +------------------+          +-----------------------+       +-----------------+
      any other Pod or destination leaves from its own node, as before
```

### Writing a CiliumEgressGatewayPolicy

The feature needs two settings that the lab turns on at install time: kube-proxy replacement and BPF masquerading. The policy is cluster-scoped and answers three questions:

```yaml
apiVersion: cilium.io/v2
kind: CiliumEgressGatewayPolicy
metadata:
  name: payments-to-bank
spec:
  selectors:                 # 1. whose traffic
  - podSelector:
      matchLabels:
        app: payments
        io.kubernetes.pod.namespace: finance
  destinationCIDRs:          # 2. to where
  - 203.0.113.10/32
  egressGateway:             # 3. out through which node and address
    nodeSelector:
      matchLabels:
        egress-gateway: "true"
    egressIP: 198.51.100.20
```

- **The namespace is a label.** There is no `namespace` field. Without `io.kubernetes.pod.namespace`, the policy selects matching Pods in every namespace.
- **The destination is a CIDR,** and addresses inside the cluster are always excluded. A policy for `0.0.0.0/0` therefore does not break Pod-to-Pod traffic.
- **The address must already exist.** `egressIP` has to be assigned to an interface of the gateway node. Cilium does not add it. Set `egressIP` or `interface`, never both; with neither, Cilium uses the first address of the interface that holds the default route, which is what the lab does.

Read the result from the agent, not from the policy object:

```bash
kubectl -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg bpf egress list
```

Each row is one selected Pod and one destination. A missing row usually means that the selector does not match the Pod. A Pod that started moments ago may not have its row yet, and Cilium ignores a policy that sets both `egressIP` and `interface`. On every node except the gateway, the `Egress IP` column shows `0.0.0.0`, which is normal.

> **Pause and predict:** the gateway node is replaced, and its successor does not have the label `egress-gateway: "true"`. Do the payments Pods fall back to their own node's address, or do they lose the bank?

<details>
<summary>Reveal the answer</summary>

They lose the bank. Cilium drops traffic to the policy's destinations when no node matches the gateway selector, and the agent's egress list shows `Not Found` as the gateway. That is the safer failure, since a fallback would send traffic from an address the bank does not expect. It also means that the gateway's label is now part of your node replacement procedure. The lab breaks the selector on purpose, so you can see what this outage looks like.

</details>

### Limits to plan for

These points come from the Cilium documentation. The lab shows the fail-closed behaviour, but **not the others**:

- **New Pods have a gap.** There is a delay before the policy applies to a new Pod. Its first connections can leave with another address. An application that connects once at startup may need to retry.
- **More than one gateway is not load balancing for a Pod.** With `egressGateways`, each Pod is assigned to one gateway from the list, and a change in the list reassigns Pods and breaks their existing connections. The remote side must allow every gateway's address.
- **Cloud networks have to agree.** The network around the nodes has to route traffic to and from the egress address. The documentation's AWS example is extra network interfaces with extra addresses, attached to the instances that serve as gateway nodes.
- **Some features exclude it.** Egress gateway does not work with Cluster Mesh, with `CiliumEndpointSlice` or with the `kvstore` identity mode.

---

## Controlling Mesh Egress with Istio

### A different question

Cilium's gateway works on packets: which Pod, which CIDR, which address. It cannot tell two host names on one address apart, and it keeps no request log. Istio's sidecar works on requests, so it can answer "which external hosts may this mesh call?" The two are separate features that share a name.

By default, a sidecar passes traffic to hosts it does not know (`ALLOW_ANY`). With `meshConfig.outboundTrafficPolicy.mode: REGISTRY_ONLY`, it blocks every host that is neither a Service in the mesh nor registered with a `ServiceEntry`. [Istio Traffic Management](/k8s/ica/module-1.2-istio-traffic-management/) introduces the objects; here you learn to recognise the failures.

### Read the failure from the access log

A blocked host, a broken route and a missing gateway all look like "the external API is down" to the application. The sidecar's access log tells them apart. The lab produces these states for an HTTP call to port 8080, and one more that you will predict:

| State | What the client gets | What the sidecar's log names | Meaning |
|---|---|---|---|
| Host not registered, no HTTP listener for the port | A closed connection without a response; `curl` prints code `000` | `UH`, `BlackHoleCluster` | Blocked by `REGISTRY_ONLY` as raw TCP |
| Host not registered, another host is registered on the same port | HTTP `502` | `block_all` | Blocked by `REGISTRY_ONLY` as HTTP |
| Host registered | HTTP `200` | `outbound\|8080\|\|external.lab` | Direct from the sidecar to the host |
| Routed through the egress gateway | HTTP `200` | `outbound\|80\|external-lab\|istio-egressgateway...` | Sidecar to gateway; the gateway's own log shows the second leg |

The first two rows are the same policy decision with two symptoms. Without a listener for the port, the sidecar's default outbound listener hands the raw connection to `BlackHoleCluster`, which has no endpoints. Registering one HTTP host creates a listener on its port, and so does a mesh Service with an HTTP port. From then on Envoy can read requests to that port and refuse unknown hosts with a proper response. An error that changes from `000` to `502` after an unrelated `ServiceEntry` appears is not a new fault.

### Two legs, one VirtualService

Sending a registered host through an egress gateway needs the route twice, because the same request is routed twice:

```text
  client Pod                      istio-system                    outside
  +-----------------------+       +-----------------------+       +--------------+
  | app -> sidecar        | leg 1 | istio-egressgateway   | leg 2 | external.lab |
  | gateways: [mesh]      |------>| gateways:             |------>| ServiceEntry |
  | port 8080             |       | [external-egress]     |       | endpoint     |
  | -> gateway Service:80 |       | port 80 -> host:8080  |       |              |
  +-----------------------+       +-----------------------+       +--------------+
```

- The `ServiceEntry` makes the host known to both proxies.
- The `Gateway` opens a port for that host on the Pods that its `selector` matches. It is configuration for an existing proxy. It does not deploy one.
- The `VirtualService` lists both `mesh` and the `Gateway` under `gateways`, with one match for each leg.
- The `DestinationRule` names the subset that leg 1 uses. Istio's task warns that it must be on the client's lookup path; in the lab it sits in the client's namespace.

One trap is documented for real hosts: use `resolution: DNS` in the `ServiceEntry`, not `NONE`. With `NONE`, the gateway forwards to the original destination address, which is its own, and the request loops. The lab uses `STATIC` with a fixed endpoint, because its external name exists nowhere in DNS.

Istio can also express this route with the Kubernetes Gateway API. For sidecar egress, its documentation still marks those instructions as experimental, so the lab uses Istio's own objects.

### REGISTRY_ONLY is not a wall

The sidecar enforces `REGISTRY_ONLY`, and the sidecar runs inside the Pod it is meant to restrict. A Pod without one is not restricted at all. Istio's security guide calls the setting "best-effort", and its egress gateway task says that Istio "cannot securely enforce" that all egress traffic flows through the gateway.

The enforcement has to come from outside the Pod. A NetworkPolicy does that, because the network plugin applies it to the Pods it selects, with or without a sidecar. Pods with `hostNetwork: true` are the exception: Kubernetes leaves the behaviour undefined for them, and most plugins ignore them when they match a `podSelector`. Keep such Pods out of the namespace by other means, for example an admission policy that refuses `hostNetwork`. The policy in the lab is this one:

```yaml
spec:
  podSelector: {}
  policyTypes: ["Egress"]
  egress:
  - to:                                   # all of istio-system: istiod, the gateway
    - namespaceSelector:
        matchLabels:
          kubernetes.io/metadata.name: istio-system
  - to:                                   # cluster DNS
    - namespaceSelector:
        matchLabels:
          kubernetes.io/metadata.name: kube-system
      podSelector:
        matchLabels:
          k8s-app: kube-dns
    ports:
    - {protocol: UDP, port: 53}
    - {protocol: TCP, port: 53}
```

A Pod with a sidecar keeps working. Its sidecar redirects the request to the gateway before the packet leaves the Pod, so the network plugin sees a connection to `istio-system`. A Pod without a sidecar addresses the external host itself, and no rule allows that. It can still call the gateway's Service like any other client, as the lab shows. Such a call is logged at the gateway, but nothing in this configuration checks who makes it. Limiting callers takes mutual TLS and an authorization policy. In practice, add rules for the in-cluster destinations that the namespace's workloads call; this policy blocks those too.

### TLS, and ambient mode

Neither of these is exercised in the lab:

- **TLS origination.** If the application itself uses HTTPS, the proxies can route by the server name in the TLS handshake, but they cannot read the requests inside. With TLS origination, the application sends plain HTTP and a proxy opens the HTTPS connection to the outside. The proxies can then see paths and response codes. Istio's guide warns you to set the CA certificates, subject alternative names and `sni` in the `DestinationRule`, so that the proxy verifies the server it connects to.
- **Ambient mode.** Without sidecars, a waypoint proxy acts as the egress gateway. Traffic to a `ServiceEntry` in a namespace that uses the waypoint goes through it, without the two-leg `VirtualService`. Enrolling a namespace does not prevent direct paths when the waypoint is unavailable. Istio's guide says to add an `AuthorizationPolicy` that allows only the waypoint's identity when egress control is a security requirement. For Pods outside the mesh, the question stays the same as with sidecars.

---

## Choosing and Combining Exit Controls

| Requirement | Control | Why the others do not meet it |
|---|---|---|
| "The partner allowlists one source address" | Cilium egress gateway | An Istio gateway's traffic leaves from the node its Pod runs on |
| "Only these external host names" | Cilium `toFQDNs`, enforced outside the Pod; or Istio `REGISTRY_ONLY` with `ServiceEntry`, which reads the host of each HTTP request | A plain CIDR policy needs the addresses in advance |
| "Log every external request from the mesh" | Istio egress gateway with access logs | Packet-level controls do not see requests |
| "No Pod in this namespace may bypass the gateway" | NetworkPolicy | `REGISTRY_ONLY` covers only Pods with a sidecar |
| "All of the above" | NetworkPolicy, then the Istio gateway, then a Cilium policy that selects the gateway's Pods | Each layer answers one question |

The two host-name controls differ. A `toFQDNs` rule in a `CiliumNetworkPolicy` allows the addresses that DNS answers returned for a name. It works only together with an egress rule that allows DNS requests and has a `rules.dns` section, because Cilium learns the addresses from those answers. Cilium's documentation strongly prefers to intercept only the cluster DNS service, so that no other resolver can influence what a name allows. A `toFQDNs` rule needs no sidecar, but two names on one address are the same destination to it. [Advanced Cilium](/k8s/cca/module-1.1-advanced-cilium/) lists it among Cilium's policy features; this lab does not exercise it.

The last row is what the lab builds. The NetworkPolicy forces traffic to the Istio gateway, the Istio gateway decides and logs, and the Cilium policy gives the gateway's traffic one address. Build it in the order that lets you test each layer alone, and keep the evidence of each: a blocked direct call, a gateway log line, and the address the other side saw.

**Lesson advice.** Add a layer only when a requirement asks for it. A gateway that every external call depends on is also a new way for every external call to fail.

---

## Version Snapshot

> **Landscape snapshot — as of 2026-12, checked 2026-12-22. These projects release often; verify against each project's release page and compatibility list before relying on specifics.**
>
> | Component | Version in the lab | Note |
> |---|---|---|
> | Kubernetes, kind | 1.37.0 node image, kind 0.33.0 <!-- exam-version-literal: example 1.37 --> | From `docs/pins/kubernetes.yaml`. |
> | Cilium | 1.20.6 <!-- exam-version-literal: example 1.20 --> | The BGP, LB IPAM and egress gateway objects are `cilium.io/v2`. Its compatibility list names Kubernetes 1.33 to 1.36 as e2e tested; the lab runs it on a 1.37 node image, which shows this lab working, not upstream support. <!-- exam-version-literal: example 1.33 1.36 1.37 --> |
> | Istio | 1.32.2, sidecar mode <!-- exam-version-literal: example 1.32 --> | Its support table lists Kubernetes 1.33 to 1.37 for the 1.32 release. The charts come from `https://blob.istio.io/istio-release/charts`, the address in Istio's Helm guide. <!-- exam-version-literal: example 1.33 1.37 1.32 --> |
> | FRR | 10.7.1 | Lab scaffolding. |
> | Helm | 3.22.1 on the lab runner | The lab accepts Helm 3.22 or a later 3.x release; Helm 4 is untested here. |
> | Lab images | `agnhost` 2.61, `curl` 8.24.0 | Illustrative tooling, pinned by digest. |

---

## Did You Know?

- **A pool written as a CIDR can hand out its first address.** Cilium's LB IPAM uses every address of a CIDR by default, including the ones that look like network and broadcast addresses. Set `allowFirstLastIPs: "No"` to reserve them, or use a `start` and `stop` range, as the lab does.
- **`Cluster` keeps advertising a Service that has no Pods.** By default, Cilium advertises a `Cluster` Service's address from every peering node even when all its backends are gone. With `Local`, the route disappears together with the last endpoint.
- **An autoscaler does not undo a scale to zero.** Istio's `gateway` chart turns autoscaling on by default. Even so, a HorizontalPodAutoscaler with a minimum above zero stops adjusting a target that you scale to zero, until you raise the replica count yourself. An egress gateway that someone scaled to zero stays down.
- **A NetworkPolicy's destination is the address the packet carries when it is checked.** That is why the lab's policy never mentions the external server and the mesh client still reaches it.

---

## Common Mistakes

| Mistake | Why it happens | Fix |
|---|---|---|
| Treating `EXTERNAL-IP` as proof that a Service is reachable | In a cloud, the same controller assigns and advertises | Check the route on the router, or at least `routeCount` in the `CiliumBGPNodeConfig` status |
| Debugging the BGP session when it is already established | "BGP does not work" sounds like a session problem | Read the session state first; with a session up and no prefixes, look at labels |
| Setting `Local` without checking where the Pods run | The setting is often copied to "keep the client IP" | Spread the Pods across nodes; only nodes with a ready endpoint receive traffic |
| Testing a source address through an ECMP address and drawing a conclusion | One request takes one path, and another may take the other | Test through a specific node, as the lab does with the control-plane NodePort |
| Setting `egressIP` to an address that no gateway interface has | It looks like the field that creates the address | Assign the address to the node first, then apply the policy again |
| Expecting an Istio egress gateway to give a fixed source address | "Egress gateway" names two different features | Add a Cilium egress policy for the gateway's Pods, or pin the exit in the network |
| Calling `REGISTRY_ONLY` a security control | It blocks a test from a normal Pod | Test from a Pod without a sidecar, then enforce with a NetworkPolicy |
| Writing the `VirtualService` with the `mesh` leg only | The request does reach the gateway | Add the second match for the gateway leg; read the gateway's own log |

---

## Quiz

<details>
<summary>1. A new LoadBalancer Service shows EXTERNAL-IP 10.250.0.14. Other Services in the cluster are reachable through the same router. The router has no route for 10.250.0.14, and both nodes' sessions are established. What do you check first, and why not the peer configuration?</summary>

Check the labels on the new Service against the `selector` in the `CiliumBGPAdvertisement`. The working Services prove that the session is up, that the peer configuration selects the advertisement, and that the router accepts prefixes from this cluster. The one link that is specific to the new Service is the advertisement's Service selector. The external address proves only that LB IPAM found a pool. If the labels match, check next whether the Service uses `externalTrafficPolicy: Local` without a ready endpoint, because Cilium does not advertise it then.

</details>

<details>
<summary>2. You change a Service with three Pods, two on node A and one on node B, from Cluster to Local. The cluster has four peering nodes. What happens to the router's next hops, to the client address in the application's log, and to the load on each Pod?</summary>

The next hops drop from four to two, nodes A and B, because Cilium withdraws the route from nodes without a local endpoint. The application now logs real client addresses, since no node forwards external traffic to another. The load becomes uneven: the router splits traffic about evenly between two nodes, so the single Pod on node B gets about as much as the two Pods on node A together. Spread the Pods evenly if that matters.

</details>

<details>
<summary>3. With externalTrafficPolicy Cluster, a tester sends one request to the advertised address, sees the correct client address in the Pod's log, and reports that Cluster preserves source addresses. What went wrong with the test?</summary>

The router chose one of several equal-cost next hops, and this request happened to enter on the node that runs the Pod, so nothing had to be forwarded. A request that enters on another node is forwarded, and in SNAT mode the Pod then sees an address of the node that forwarded it. The test has to control the entry node: send the request to the NodePort of a node without an endpoint. That is how the lab shows the rewrite.

</details>

<details>
<summary>4. An egress policy selects Pods with app=payments and sends them through a gateway node. The bank still sees the worker's address. On the worker, <code>cilium-dbg bpf egress list</code> has no row for the Pod. Name two possible causes, and one that this evidence rules out.</summary>

A missing row usually means that the policy does not match the Pod: the label may be wrong or missing on the Pod, or the policy's `io.kubernetes.pod.namespace` value may name another namespace. Two other causes are possible. The policy applies to new Pods after a delay, and Cilium ignores a policy that sets both `egressIP` and `interface`. The evidence rules out a wrong `egressIP`: in that case the row would exist, and the gateway would drop the traffic instead of letting it leave from the worker.

</details>

<details>
<summary>5. In a REGISTRY_ONLY mesh, plain HTTP calls to api.partner.example on port 8080 ended without any response last week. Today, after another team registered a different HTTP host on the same port, the same calls return 502. Is the partner failing in a new way?</summary>

No. Both results are the sidecar's own refusal, and the partner's host is still not registered. With no listener for the port, the sidecar's default outbound listener sent the connection to `BlackHoleCluster`, and the client got no response. Now that another host is registered as HTTP on port 8080, the sidecar has an HTTP listener there. It reads the request, finds no matching host and answers 502 from the `block_all` route. Neither request reached the partner. Confirm it in the sidecar's access log, then register the host if the mesh should reach it.

</details>

<details>
<summary>6. After you add a Gateway, a DestinationRule and a VirtualService, the client's sidecar logs a request to istio-egressgateway, but the external server receives nothing. Where do you look next, and for what?</summary>

In the egress gateway's own access log. The client's log proves leg 1: the `mesh` rule matched, and the request went to the gateway. If the gateway logs the request with an error, leg 2 is wrong: the `VirtualService` lacks a match for the `Gateway` object, refers to it without the namespace, or the `Gateway` does not list the host. If the gateway logs nothing, look at the connection between the two proxies, including a NetworkPolicy in the client's namespace that does not allow `istio-system`.

</details>

<details>
<summary>7. A security review asks for two things: "all external calls from the shop namespace are logged by host name" and "the acquirer sees one source address". A colleague proposes an Istio egress gateway for both. Evaluate the proposal.</summary>

It meets the first requirement only in part and the second not at all. The gateway logs what passes through it, but a Pod without a sidecar bypasses it, so the namespace also needs a NetworkPolicy that allows egress only to the gateway, cluster DNS and the in-cluster services it uses. The source address is that of the node the gateway Pod runs on, and it changes when the Pod moves. Add a `CiliumEgressGatewayPolicy` that selects the gateway's Pods, or an equivalent fixed exit in the network. Then prove all three: a direct call from a Pod without a sidecar fails, the gateway logs a call, and the acquirer's side sees the pinned address.

</details>

<details>
<summary>8. Your cluster advertises Services over BGP. During Cilium upgrades, clients see short outages on each node in turn. A colleague enables graceful restart with a 120-second restart time. What improves, and what gets worse?</summary>

Upgrades improve. The agent holds the BGP session, so a restart ends the session and the router normally drops that node's routes. With graceful restart, the router keeps them for up to the restart time while the datapath goes on forwarding. Real failures get worse: when a node dies, the router may keep sending traffic to it for the hold time plus the restart time before it withdraws the routes. Choose a restart time that is only a little longer than the agent needs to start, and lower the hold timer.

</details>

---

## Hands-On Exercise

This exercise follows the module on one disposable two-node kind cluster without kube-proxy: install Cilium with its BGP control plane and egress gateway, peer it with an FRR router, advertise a Service, compare the two external traffic policies, pin a Pod's exit address, then control mesh egress with Istio and close the bypass. Each task states the results to expect. The repository's lab harness runs every block of this exercise and checks the main results on a hosted Linux runner, with kind v0.33.0, the pinned Kubernetes 1.37.0 node image and the runner's Helm (3.22.1 when this page was written). Record what your cluster shows; when it differs, the difference is the thing to explain. <!-- exam-version-literal: example 1.37 -->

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

`edgelab` and `edgelab_helm` never fall back to another cluster. A new terminal does not have them, so Bash prints `command not found`. When they exist but `EDGELAB_DIR` or `EDGELAB_CLUSTER` is unset, Bash names the missing variable, prints `run the Setup block first`, and does not run that command. The commands that start containers or write files for them carry the same guard, because Bash goes on with the next line of a pasted block after one command stops. A `-n kube-system` on an `edgelab` command overrides its default namespace but never its kubeconfig or context.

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

`kubeProxyReplacement` and `bpf.masquerade` are the egress gateway's two prerequisites. `k8sServiceHost` points at the control-plane container because, without kube-proxy, nothing translates the `kubernetes` Service until Cilium runs. The last two values are for Istio in Task 6: socket-level load balancing stays in the host namespace, so that a Pod's connections still reach its sidecar as the application made them, and Cilium leaves other CNI configuration files alone. Cilium's Istio guide also asks for `istiod` with `hostNetwork: true` when sidecar injection meets an overlay network, so that the API server can reach the injection webhook. In the hosted runs of this lab, injection worked without it; remember the setting if Pods start without a sidecar on your cluster.

</details>

### Task 2: Peer Cilium with an FRR Router

Start the router first. It joins the cluster's Docker network as AS 65000, accepts BGP sessions from any address in that subnet, and gets three Linux capabilities instead of `--privileged`. The FRR image ships with `bgpd` switched off, so the block copies the image's `daemons` file and turns it on.

```bash
EDGELAB_FRR=${EDGELAB_CLUSTER:?run the Setup block first}-frr
EDGELAB_FRR_IMAGE=quay.io/frrouting/frr:10.7.1@sha256:e995beaa50fdc9edb35eadcfefa29b7f062cc06f2b812613789b68fa541554d2
mkdir -p "${EDGELAB_DIR:?run the Setup block first}/files/frr"
: "${EDGELAB_DIR:?run the Setup block first}" && docker run --rm --entrypoint cat "$EDGELAB_FRR_IMAGE" /etc/frr/daemons | sed 's/^bgpd=no$/bgpd=yes/' > "${EDGELAB_DIR:?run the Setup block first}/files/frr/daemons"
grep -x 'bgpd=yes' "${EDGELAB_DIR:?run the Setup block first}/files/frr/daemons"
cat > "${EDGELAB_DIR:?run the Setup block first}/files/frr/frr.conf" <<EOF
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
printf '%s\n' 'service integrated-vtysh-config' > "${EDGELAB_DIR:?run the Setup block first}/files/frr/vtysh.conf"
chmod 0644 "${EDGELAB_DIR:?run the Setup block first}/files/frr/daemons" "$EDGELAB_DIR/files/frr/frr.conf" "$EDGELAB_DIR/files/frr/vtysh.conf"
docker run -d --name "${EDGELAB_FRR:?run the Setup block first}" --label "ckne-edgelab=$EDGELAB_CLUSTER" --network "${EDGELAB_NET:?run the Setup block first}" \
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

The cluster configuration has no `nodeSelector`, so every node peers. Cilium opens the TCP connection and does not listen for one by default, which is why the router needs a listen range and not two configured neighbors. A number in FRR's `State/PfxRcd` column means that the session is Established and counts the prefixes received; a word such as `Active` or `Connect` there means that it is not.

</details>

### Task 3: Assign an Address, Then Advertise It

Create an address pool, one backend Pod on the worker, and a `LoadBalancer` Service.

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
sleep 10  # give a route time to appear
edgelab_sessions
docker exec "${EDGELAB_FRR:?run Task 2 first}" vtysh -c 'show bgp ipv4 unicast'
docker exec "$EDGELAB_FRR" ip route get "$EDGELAB_LB"
```

The Service has an `EXTERNAL-IP`, and both sessions are established. Before you read on, decide why the router has no route, and which object you would change.

Expected results: an `EXTERNAL-IP` from `10.250.0.10` to `10.250.0.20`, two `established` sessions, `No BGP prefixes displayed, 0 exist` from the router, and an `ip route get` answer that uses the Docker network's default gateway: the router has no specific route, so it would send the packet away from the cluster.

Compare the Service's labels with the `selector` in `edge-services`: the advertisement asks for `expose: bgp`, and the Service has no labels. Add the label, and wait until the router's kernel holds a route with both nodes as next hops.

```bash
edgelab label service echo expose=bgp
edgelab_nexthops() {  # usage: edgelab_nexthops [address], by default the echo Service's
  docker exec "${EDGELAB_FRR:?run Task 2 first}" ip route show "${1-${EDGELAB_LB:?run Task 3 first}}" | grep -o 'via [0-9.]*' | cut -d' ' -f2 | LC_ALL=C sort | tr '\n' ' '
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

Expected results: through the control-plane NodePort, the Pod saw the control-plane node's `CiliumInternalIP`, not the client. The six requests to the LoadBalancer address show either answer: the router picks one of the two next hops, and only a request that enters at the control-plane node loses the client address. In each hosted run all six took the same path, but the path differed between runs, so six answers with the client's address do not prove that `Cluster` keeps it.

Now switch the policy and predict three things: how many next hops the router keeps, which source address the Pod sees, and what the control-plane NodePort does.

```bash
edgelab patch service echo -p '{"spec":{"externalTrafficPolicy":"Local"}}'
for edgelab_try in {1..60}; do [[ $(edgelab_nexthops) == "${EDGELAB_WORKER_IP:?run the Setup block first} " ]] && break; sleep 2; done
echo "next hops for $EDGELAB_LB: $(edgelab_nexthops)"
docker exec "$EDGELAB_FRR" ip route show "$EDGELAB_LB"
for edgelab_i in 1 2 3 4 5 6; do edgelab_outside "http://$EDGELAB_LB/clientip"; echo; done | tee "$EDGELAB_DIR/files/local-lb.txt"
for edgelab_try in {1..15}; do edgelab_rc=0; edgelab_outside "http://$EDGELAB_CP_IP:$EDGELAB_NODEPORT/clientip" || edgelab_rc=$?; [[ $edgelab_rc -eq 7 ]] && break; sleep 2; done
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
docker run -d --name "${EDGELAB_EXT:?run the Setup block first}" --label "ckne-edgelab=$EDGELAB_CLUSTER" --network "${EDGELAB_NET:?run the Setup block first}" \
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

Next, break it. Point the policy at a node name that no node has, and check the answer you gave for the payments Pods.

```bash
edgelab_policy no-such-node
for edgelab_try in {1..30}; do [[ -z $(edgelab_source 2>/dev/null) ]] && break; sleep 2; done
EDGELAB_NOGW=$(edgelab_source); echo "gateway selector matches no node: the server saw '${EDGELAB_NOGW}'"
edgelab -n kube-system exec "$(edgelab_agent "$EDGELAB_WORKER")" -c cilium-agent -- cilium-dbg bpf egress list
edgelab_policy "$EDGELAB_CP"
for edgelab_try in {1..30}; do [[ $(edgelab_source 2>/dev/null) == "$EDGELAB_CP_IP" ]] && break; sleep 2; done
echo "gateway restored: the server saw $(edgelab_source)"
```

Expected results: `curl` times out (exit code 28), the server saw `''`, and the worker's egress list still has the Pod's row, with `Not Found` in the `Gateway IP` column. Restoring the selector brings the control-plane address back.

<details>
<summary>Solution notes for Task 5</summary>

The policy fails closed. Cilium's documentation says that it drops traffic to the destination CIDRs when no node matches, so a mistyped or removed gateway label is an outage for the selected Pods and not a silent return to node addresses. That is the right failure for an allowlisted destination, and it is why you check `bpf egress list` before you blame the remote firewall.

</details>

### Task 6: Control Mesh Egress with REGISTRY_ONLY

Install Istio's control plane with `REGISTRY_ONLY` and access logs, and an egress gateway from the `gateway` chart. Autoscaling is off, because this cluster has no metrics server and Task 7 sets the replica count by hand.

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
edgelab_proxylog() {  # usage: edgelab_proxylog <text to wait for> <namespace> <pod or deployment/name>
  for edgelab_try in {1..15}; do edgelab -n "$2" logs "$3" -c istio-proxy --tail=20 | grep -qF "$1" && break; sleep 2; done
  edgelab -n "$2" logs "$3" -c istio-proxy --tail=3
}
EDGELAB_CODE_NONE=$(edgelab_code external.lab) && echo "external.lab, not registered: HTTP $EDGELAB_CODE_NONE"
edgelab_proxylog BlackHoleCluster mesh-lab client
```

Expected results: `istio-proxy` runs as an init container next to `istio-init`, and the request ends with `HTTP 000`: the sidecar accepted the connection and closed it without a response. `curl`'s exit code was 52 (empty reply) in some hosted runs and 56 (receive failure) in others, so do not build a diagnosis on it. The sidecar's access log names `BlackHoleCluster` with the response flag `UH`. Envoy writes the log with a short delay, so `edgelab_proxylog` waits until the line it looks for is there.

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
edgelab_proxylog block_all mesh-lab client
```

Expected results: `HTTP 200` for `external.lab`, with `outbound|8080||external.lab` in the log, and `HTTP 502` for `other.lab`, with the route name `block_all`.

<details>
<summary>Solution notes for Task 6</summary>

Both `000` and `502` mean "blocked by `REGISTRY_ONLY`". Before the `ServiceEntry`, the sidecar had no HTTP listener for port 8080, so its default outbound listener sent the raw connection to `BlackHoleCluster`, and `curl` never saw an HTTP response. Once a registered host created an HTTP listener on that port, Envoy could read the request, find no matching host and answer `502` itself. Neither code came from the external server. Read the sidecar's log before you blame the destination.

</details>

### Task 7: Route Through the Istio Egress Gateway

Four objects send the registered host through the gateway: the `ServiceEntry` you already have, a `Gateway` that opens a port on the egress gateway for the host, a `DestinationRule` for the gateway's Service, and a `VirtualService` with one rule for each leg. The `Gateway` lives beside the proxy it configures, and the two routing objects live beside the client.

```bash
edgelab -n istio-system apply -f - <<EOF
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
EOF
edgelab -n mesh-lab apply -f - <<EOF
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
  edgelab_code external.lab >/dev/null; sleep 2
  edgelab -n istio-system logs deployment/istio-egressgateway --tail=20 | grep -qF 'outbound|8080||external.lab' && break
done
EDGELAB_CODE_GW=$(edgelab_code external.lab) && echo "external.lab, through the egress gateway: HTTP $EDGELAB_CODE_GW"
EDGELAB_GW_SOURCE=$(edgelab_mesh external.lab /clientip | cut -d: -f1) && echo "the external server saw $EDGELAB_GW_SOURCE (worker $EDGELAB_WORKER_IP)"
edgelab_proxylog 'outbound|80|external-lab|istio-egressgateway' mesh-lab client
edgelab_proxylog 'outbound|8080||external.lab' istio-system deployment/istio-egressgateway
```

Expected results: `HTTP 200`. The client sidecar's log now names `outbound|80|external-lab|istio-egressgateway.istio-system.svc.cluster.local`, and the gateway's log names `outbound|8080||external.lab`: one request, two legs. The external server saw the worker's address, because the gateway Pod runs on the worker and leaves the cluster like any other Pod there. The gateway gives you a control point, not a fixed address.

Now take the gateway away. With `external.lab` still registered, predict whether the sidecar falls back to a direct connection.

```bash
edgelab -n istio-system scale deployment istio-egressgateway --replicas=0
for edgelab_try in {1..60}; do [[ -z $(edgelab -n istio-system get pods -l istio=egressgateway -o name) ]] && break; sleep 2; done
for edgelab_try in {1..15}; do EDGELAB_CODE_NOGW=$(edgelab_code external.lab); [[ $EDGELAB_CODE_NOGW == 503 ]] && break; sleep 2; done
echo "external.lab, egress gateway scaled to zero: HTTP $EDGELAB_CODE_NOGW"
edgelab_proxylog ' 503 UH ' mesh-lab client
```

Expected results: `HTTP 503`. The sidecar's log shows `503 UH` with the gateway's cluster, `outbound|80|external-lab|istio-egressgateway...`: the route still names the gateway, the gateway has no healthy endpoint, and the sidecar does not invent another path. The flag is the one from Task 6, but the cluster tells you that this is an outage and not a refusal.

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
for edgelab_try in {1..15}; do EDGELAB_CODE_BYPASS=$(edgelab_direct -o /dev/null -w '%{http_code}'); [[ $EDGELAB_CODE_BYPASS == 200 ]] && break; sleep 2; done
echo "no sidecar, direct: HTTP $EDGELAB_CODE_BYPASS"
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
for edgelab_try in {1..15}; do EDGELAB_CODE_DOOR=$(edgelab -n mesh-lab exec bypass -- curl -s -o /dev/null -w '%{http_code}' --max-time 5 -H 'Host: external.lab' http://istio-egressgateway.istio-system/hostname); [[ $EDGELAB_CODE_DOOR == 200 ]] && break; sleep 2; done
echo "no sidecar, asking the egress gateway: HTTP $EDGELAB_CODE_DOOR"
EDGELAB_BYPASS_IP=$(edgelab -n mesh-lab get pod bypass -o jsonpath='{.status.podIP}') && echo "the bypass Pod is $EDGELAB_BYPASS_IP"
edgelab_proxylog "${EDGELAB_BYPASS_IP:?no address for the bypass Pod}:" istio-system deployment/istio-egressgateway
```

Expected results: the direct request now ends with `HTTP 000` and `command terminated with exit code 28` (a timeout), while the `client` Pod still gets `HTTP 200`, from the pinned address. The last request shows what remains open: the `bypass` Pod reaches `external.lab` by asking the egress gateway for it, and the gateway logs the call with that Pod's address.

<details>
<summary>Solution notes for Task 8</summary>

The NetworkPolicy never names the external server. The `client` Pod still works because its packets leave the Pod addressed to the gateway in `istio-system`: the sidecar already rewrote where the request goes. The `bypass` Pod addresses the server itself, and no rule allows that. The policy also protects against a Pod whose injection failed, because it does not depend on the sidecar. It does need a network plugin that enforces NetworkPolicy, and it covers one namespace; the next namespace needs its own.

The `bypass` Pod's call through the gateway is not a bypass: the traffic left where you wanted, and it was logged. But the gateway served a client without a mesh identity. If only certain workloads may use it, the gateway has to require mutual TLS and authorize the caller.

</details>

### Task 9: Write Both Edges Yourself

Build this without copying from the tasks above. Use the Cilium documentation, as you would on the exam:

1. Expose the `echo` Deployment through a second Service named `audit`, on port 80, that keeps the client's source address and is advertised to the router. Do not change any BGP object.
2. Start a Pod named `audit` in `net-lab` with the label `app: audit`. Its traffic to the external server must leave from the control-plane node's address.
3. Prove both from outside the cluster: the router's next hops for the new address, and the source address the external server reports.

Decide first which object each requirement needs, and which existing object already does part of the work.

<details>
<summary>One solution</summary>

```bash
edgelab expose deployment echo --name=audit --port=80 --target-port=8080 --type=LoadBalancer --labels=expose=bgp
edgelab patch service audit -p '{"spec":{"externalTrafficPolicy":"Local"}}'
edgelab run audit --image=curlimages/curl:8.24.0@sha256:7e4453d5b75226300a567e6b7b865d8c0da503d1550bbf5cd57849d69c8d9d4c \
  --labels=app=audit --restart=Never --command -- sleep 7200
edgelab wait --for=condition=Ready pod/audit --timeout=120s
edgelab apply -f - <<EOF
apiVersion: cilium.io/v2
kind: CiliumEgressGatewayPolicy
metadata:
  name: pin-audit
spec:
  selectors:
  - podSelector:
      matchLabels:
        app: audit
        io.kubernetes.pod.namespace: net-lab
  destinationCIDRs:
  - ${EDGELAB_EXT_IP:?run Task 5 first}/32
  egressGateway:
    nodeSelector:
      matchLabels:
        kubernetes.io/hostname: ${EDGELAB_CP:?run the Setup block first}
EOF
```

The Service needs the label that the existing advertisement selects, and `externalTrafficPolicy: Local`, so only the worker is a next hop. The pool assigns the address without any change. The exit needs a policy of its own, because the first policy selects `app: egress-client`. Adding a second `podSelector` to that policy would also work.

</details>

Check your own version, or the solution, with this block. It creates nothing:

```bash
for edgelab_try in {1..30}; do EDGELAB_AUDIT_LB=$(edgelab get service audit -o jsonpath='{.status.loadBalancer.ingress[0].ip}'); [[ -n $EDGELAB_AUDIT_LB && $(edgelab_nexthops "$EDGELAB_AUDIT_LB") == "$EDGELAB_WORKER_IP " ]] && break; sleep 2; done
echo "next hops for $EDGELAB_AUDIT_LB (the echo Service has $EDGELAB_LB): $(edgelab_nexthops "$EDGELAB_AUDIT_LB")"
for edgelab_try in {1..15}; do EDGELAB_AUDIT_CLIENT=$(edgelab_outside "http://$EDGELAB_AUDIT_LB/clientip" | cut -d: -f1); [[ -n $EDGELAB_AUDIT_CLIENT ]] && break; sleep 2; done
echo "the echo Pod saw $EDGELAB_AUDIT_CLIENT (client $EDGELAB_FRR_IP)"
for edgelab_try in {1..30}; do EDGELAB_AUDIT_EXIT=$(edgelab exec audit -- curl -sS --max-time 5 "http://$EDGELAB_EXT_IP:8080/clientip" | cut -d: -f1); [[ $EDGELAB_AUDIT_EXIT == "$EDGELAB_CP_IP" ]] && break; sleep 2; done
echo "the external server saw $EDGELAB_AUDIT_EXIT (control-plane $EDGELAB_CP_IP)"
```

Expected results: an address from the pool that differs from the `echo` Service's, the worker as its only next hop, the router's address as the client the Pod saw, and the control-plane node's address at the external server.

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
- [ ] Told a `BlackHoleCluster` refusal, a `block_all` 502 and a missing-gateway 503 apart from their evidence.
- [ ] Sent a registered host through the Istio egress gateway, then gave that traffic one source address with a Cilium policy.
- [ ] Showed the bypass of a Pod without a sidecar, and closed it with a NetworkPolicy while mesh egress kept working.
- [ ] Exposed a second Service and pinned a second Pod's exit with objects you wrote yourself, and proved both from outside the cluster.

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
    EDGELAB_BYPASS_SOURCE EDGELAB_CODE_CLOSED EDGELAB_CODE_MESH EDGELAB_CODE_DOOR EDGELAB_BYPASS_IP EDGELAB_AUDIT_LB EDGELAB_AUDIT_CLIENT \
    EDGELAB_AUDIT_EXIT \
    edgelab_minor edgelab_helm_version edgelab_try edgelab_both edgelab_i edgelab_rc edgelab_node edgelab_istio
  unset -f edgelab edgelab_helm edgelab_sessions edgelab_nexthops edgelab_outside edgelab_source edgelab_policy edgelab_agent \
    edgelab_mesh edgelab_code edgelab_proxylog edgelab_direct
}
if ! edgelab_cleanup; then
  echo "edgelab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected: the containers line, kind's `Deleting cluster "ckne-edgelab-..."`, then the `Removed kind cluster ...` line. There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. If you stopped before Task 2, there are no containers and the first line is missing. If Cleanup reports files left in the directory, move those files out, leave `docker-id` in place, and run the Cleanup block again. If `kind get clusters` fails, the function keeps the run's directory and variables so you can run it again once kind works. If kind reports `failed to update kubeconfig`, remove that file and its lock with `rm -f "$EDGELAB_DIR/kubeconfig" "$EDGELAB_DIR/kubeconfig.lock"` and run the Cleanup block again; the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, paste the `EDGELAB_DIR=...`, `EDGELAB_CLUSTER=...` and `EDGELAB_DOCKER_ID=...` lines Setup printed into a new Bash session, in that order (if you no longer have them, `ls -d /tmp/ckne-edgelab.*` shows run directories, and each cluster name is `ckne-edgelab-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `EDGELAB_DOCKER_ID=$(<"$EDGELAB_DIR/docker-id")`, never from whatever daemon Docker selects now; leave any directory without that record alone). If you reconstructed the values, set `EDGELAB_DIR` and `EDGELAB_CLUSTER` before reading the daemon ID. Confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `EDGELAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and passes the run's own kubeconfig to `kind delete cluster`, so kind updates that file. **Lesson advice.** Do this only for a run directory and cluster you know this exercise created.

---

## Sources

All sources were checked on 2026-12-22. Lab observations come from hosted runs of this module's lab through the repository's lab harness; the proof, `scripts/labs/proofs/ckne-2.2-bgp-egress-gateway.json`, checks the main results on every run. The [feasibility report](https://github.com/kube-dojo/kube-dojo.github.io/blob/main/docs/content-upgrade/ckne/lab-feasibility-2.1-2.2.md) records the trials that shaped the lab.

- [CNCF CKNE curriculum](https://github.com/cncf/curriculum/blob/main/ckne/README.md) — Domain 3, Advanced Traffic Management (20%), and the names of the two competencies this module covers.
- [LF Important Instructions: CKNE](https://docs.linuxfoundation.org/tc-docs/certification/important-instructions-ckne) — the Kubernetes version of the exam environment and the list of example tools, which includes Cilium and Istio. [LF Certification Resources Allowed, CKNE section](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed#certified-kubernetes-network-engineer-ckne) — the allowed sites.
- [Cilium: BGP Control Plane Resources, v1.20](https://docs.cilium.io/en/v1.20/network/bgp-control-plane/bgp-control-plane-configuration/) — the four BGP objects and their references; no listening port by default; "Default configuration is to not advertise any prefix."; exact `/32` and `/128` routes; the timer defaults (hold 90, keepalive 30) and the 9 and 3 second example; graceful restart; `externalTrafficPolicy` and advertisement; ECMP limits. <!-- exam-version-literal: example 1.20 -->
- [Cilium: BGP Control Plane Operation Guide, v1.20](https://docs.cilium.io/en/v1.20/network/bgp-control-plane/bgp-control-plane-operation/) — the status conditions, `CiliumBGPNodeConfig` with `peeringState` and `routeCount`, agent restarts, node shutdown order, ECMP rehashing, resilient hashing and Maglev, no BFD support, the hold-plus-restart time, and a Service that loses all its backends. <!-- exam-version-literal: example 1.20 -->
- [Cilium: LoadBalancer IP Address Management, v1.20](https://docs.cilium.io/en/v1.20/network/lb-ipam/) — `CiliumLoadBalancerIPPool`, `start` and `stop` blocks, all addresses of a CIDR used by default, and `allowFirstLastIPs`. <!-- exam-version-literal: example 1.20 -->
- [Cilium: L2 Announcements, v1.20](https://docs.cilium.io/en/v1.20/network/l2-announcements/) — one node answers ARP and NDP for each address, migration to another node, and the incompatibility with `externalTrafficPolicy: Local` that the page still lists. [Cilium source, v1.20.6, `pkg/l2announcer/l2announcer.go`](https://github.com/cilium/cilium/blob/v1.20.6/pkg/l2announcer/l2announcer.go) and [PR #46399](https://github.com/cilium/cilium/pull/46399), backported in 1.20.2 — the announcer ignores a `Local` Service that has no local backend; [issue #49666](https://github.com/cilium/cilium/issues/49666) tracks the outdated documentation. <!-- exam-version-literal: example 1.20 -->
- [Cilium: Egress Gateway, v1.20](https://docs.cilium.io/en/v1.20/network/egress-gateway/egress-gateway/) — the two required features, the policy's fields, the namespace label, excluded cluster addresses, dropped traffic when no node matches, `No Egress IP configured`, no reaction to later address changes, the delay for new Pods, multiple gateways, incompatible features, the AWS example, and `cilium-dbg bpf egress list`. <!-- exam-version-literal: example 1.20 -->
- [Cilium: Masquerading, v1.20](https://docs.cilium.io/en/v1.20/network/concepts/masquerading/) — traffic that leaves the cluster is masqueraded to the node's address. [Cilium: Integration with Istio, v1.20](https://docs.cilium.io/en/v1.20/network/servicemesh/istio/) — `socketLB.hostNamespaceOnly` and `cni.exclusive=false` with kube-proxy replacement, and `istiod` on the host network for sidecar injection in overlay mode. [Cilium: Layer 3 policies, v1.20](https://docs.cilium.io/en/v1.20/security/policy/layer3/) — `toFQDNs` allows the addresses in DNS responses, and needs a policy that allows DNS requests with `rules.dns`. [Cilium: Layer 7 policies, v1.20](https://docs.cilium.io/en/v1.20/security/policy/layer7/) — intercept DNS traffic only to the cluster DNS service. [Cilium: Kubernetes compatibility, v1.20](https://docs.cilium.io/en/v1.20/network/kubernetes/compatibility/) — the e2e-tested Kubernetes versions. <!-- exam-version-literal: example 1.20 -->
- [Kubernetes: Virtual IPs and Service Proxies](https://kubernetes.io/docs/reference/networking/virtual-ips/) — `externalTrafficPolicy` values, and no forwarding under `Local` without a node-local endpoint. [Kubernetes: Using Source IP](https://kubernetes.io/docs/tutorials/services/source-ip/) — the source address under `Cluster` and `Local`, shown with kube-proxy.
- [Kubernetes: Horizontal Pod Autoscaling](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/) — implicit deactivation when the target's replica count is set to 0.
- [Kubernetes: Network Policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/) — egress isolation, additive rules, selectors, enforcement by the network plugin, and the undefined behaviour for `hostNetwork` Pods.
- [Istio: Egress Gateways](https://istio.io/latest/docs/tasks/traffic-management/egress/egress-gateway/) — the `ServiceEntry`, `Gateway`, `DestinationRule` and `VirtualService` for an egress gateway, the `resolution: NONE` loop, the `DestinationRule` lookup warning, "cannot securely enforce", and the NetworkPolicy that allows `istio-system` and DNS.
- [Istio: Accessing External Services](https://istio.io/latest/docs/tasks/traffic-management/egress/egress-control/) — `ALLOW_ANY` as the default, and `REGISTRY_ONLY`. [Istio: Security Best Practices](https://istio.io/latest/docs/ops/best-practices/security/) — `REGISTRY_ONLY` as "best-effort", and the `DestinationRule` fields for TLS origination. [Istio: Egress TLS Origination](https://istio.io/latest/docs/tasks/traffic-management/egress/egress-tls-origination/) — the application sends HTTP and Istio opens the HTTPS connection. [Istio blog: Monitoring Blocked and Passthrough External Service Traffic](https://istio.io/latest/blog/2019/monitoring-external-service-traffic/) — `BlackHoleCluster`, the listeners that registered ports create, and the `block_all` route with its direct 502 response.
- [Istio: Egress gateways in ambient mode](https://istio.io/latest/docs/ambient/usage/egress-gateway/) — a waypoint as the egress gateway, and the `AuthorizationPolicy` needed to prevent direct paths. [Istio: Install with Helm](https://istio.io/latest/docs/setup/install/helm/) — the chart repository. [Istio: Supported Releases](https://istio.io/latest/docs/releases/supported-releases/) — Kubernetes versions for each release. [Istio `gateway` chart values, 1.32.2](https://github.com/istio/istio/blob/1.32.2/manifests/charts/gateway/values.yaml) — autoscaling on by default. <!-- exam-version-literal: example 1.32 -->
- [FRR: BGP](https://docs.frrouting.org/en/latest/bgp.html) — `bgp listen range`, `bgp listen limit` (100 by default), `bgp ebgp-requires-policy` with RFC 8212 and the `(Policy)` mark, and `maximum-paths`.
- [`docs/pins/kubernetes.yaml`](https://github.com/kube-dojo/kube-dojo.github.io/blob/main/docs/pins/kubernetes.yaml) — the `kindest/node:v1.37.0` digest the lab pins. <!-- exam-version-literal: example 1.37 -->

## Next Module

[Module 2.3: Cross-Cluster Service Discovery & Load Balancing](/k8s/ckne/part2-advanced-traffic/module-2.3-cross-cluster-discovery-and-load-balancing/) connects clusters to each other: cross-cluster service discovery, load balancing and failover between regions.
