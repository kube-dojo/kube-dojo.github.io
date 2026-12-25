---
title: "Module 2.3: Cross-Cluster Service Discovery & Load Balancing"
slug: k8s/ckne/part2-advanced-traffic/module-2.3-cross-cluster-discovery-and-load-balancing
sidebar:
  order: 33
---
> **Complexity**: `[COMPLEX]` - Two clusters, two control planes, one request path
>
> **Time to Complete**: 60-75 minutes for the reading; allow about 60 minutes more for the hands-on exercise. Both are unmeasured planning estimates; cluster creation and image pulls are excluded.
>
> **Prerequisites**: [Module 1.1](/k8s/ckne/part1-core-service-operations/module-1.1-cni-ipam-multus-and-packet-triage/) (Cilium with Helm, node-level triage), [Module 1.2](/k8s/ckne/part1-core-service-operations/module-1.2-kube-proxy-coredns-endpoints-and-gateway-api/) (Services, EndpointSlices, CoreDNS), and `DestinationRule` basics from [Istio Traffic Management](/k8s/ica/module-1.2-istio-traffic-management/)
>
> **Exam environment**: The CKNE exam environment runs Kubernetes {{exam-version ckne}}. The hands-on lab pins the Kubernetes 1.37 kind node image that matches that version on 2026-12-22, and it needs a Linux machine with Docker Engine. <!-- exam-version-literal: example 1.37 -->

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Compare** a flat Pod network, an exported Service and a gateway-connected mesh as ways to reach another cluster, and **choose** one from the addresses, trust and failure behavior you have.
- **Configure** Cilium Cluster Mesh between two clusters, share a Service with an annotation or with the Multi-Cluster Services API, and **prove** which cluster answered a request.
- **Configure** an Istio mesh with a control plane in each cluster and east-west gateways between two networks, and **spread** requests across both.
- **Implement** failover that leaves a region whose Pods are Ready but failing, and **explain** why a readiness-based preference and Istio's default ejection limit both stay in it.
- **Diagnose** a cross-cluster fault by layer: trust, addresses, path MTU, return path, endpoints, names and failover policy.

---

## Why This Module Matters

"Implementing Cross Cluster Service Discovery and Load Balancing" is one of four competencies in the CKNE's Advanced Traffic Management domain, which is 20% of the exam. The curriculum names no tool for it. The Linux Foundation's list of tools featured in the exam includes Cilium and Istio, and the documentation of both is open to you during the exam, so this module teaches the competency through those two.

A Kubernetes Service stops at the edge of its cluster. Its name is served by that cluster's CoreDNS, its endpoints come from that cluster's API server, and its address means something only to that cluster's nodes. Connecting two clusters means replacing each of those with something that crosses the boundary, and every piece you add can fail on its own. A mesh can report healthy control planes while requests time out, and a failover rule can be accepted by the API server and never fire.

Hypothetical scenario: a checkout service runs in two regions. The local copy starts to answer every request with a 503 after a bad configuration change, yet its Pods still pass their readiness probe. The remote copy is healthy, the clusters are connected and a "prefer local, fail over to remote" rule is in place. Customers see errors for an hour, because nothing in that rule ever looked at the 503s. In this module's lab you build that exact situation twice, once with Cilium and once with Istio, and make the traffic leave.

---

## Exam Knowledge and Lab Scaffolding

The lab runs two one-node kind clusters on one machine. Some of its steps exist only to make that possible:

| You will see | What it is | On the exam |
|---|---|---|
| `ka` and `kb` | Shell functions that run `kubectl` against cluster-a or cluster-b with this run's kubeconfigs | Plain `kubectl` with the context or host the task names |
| Kubeconfigs that point at the node's Docker address | kind publishes each API server on `127.0.0.1`, which the other cluster cannot use | The task's clusters already have reachable API servers |
| MetalLB | Gives `LoadBalancer` Services an address, because kind has no load balancer | A cloud or preinstalled load balancer, or a node port |
| `docker exec <node> ip link set ... mtu ...` | Breaks the path between the clusters on purpose | You would meet the fault, not create it |
| Cilium Helm values, `cilium-dbg`, `ServiceExport` and `ServiceImport`, `istioctl`, `DestinationRule`, `dig`, `ping -M do` | Exam knowledge | The same commands and objects |

---

## Four Questions Every Design Answers

A request that crosses clusters needs four things that a single cluster gives you for free:

```text
  Client Pod in cluster-a                                Server Pod in cluster-b
        |                                                          ^
        | 1. NAME    echo.web.svc.???  -> which address?           |
        | 2. CHOICE  which backends count, and which come first?   |
        | 3. PATH    can this packet reach that address and return?|
        | 4. TRUST   does each side accept the other's certificate?|
        +----------------------------------------------------------+
```

The tools differ in how they answer. This table is the map for the rest of the module:

| Question | Cilium Cluster Mesh, global Service | Cilium Cluster Mesh, MCS API | Istio, two networks |
|---|---|---|---|
| Name | The ordinary Service name, `echo.web.svc.cluster.local` | A second name, `echo.web.svc.clusterset.local` | The ordinary Service name |
| Choice | Every ready backend in both clusters; an affinity annotation prefers one side | The same data path, configured on the export | Envoy in the client's Pod: locality, load balancing and outlier detection |
| Path | Straight to the remote Pod's IP | Straight to the remote Pod's IP | To the other cluster's east-west gateway, port 15443 |
| Trust | Certificates between the clusters' control planes | The same | Workload mTLS from a shared root certificate |
| Pod CIDRs | Must not overlap | Must not overlap | May overlap when the clusters are separate networks |

Three older lessons cover the wider picture and are worth a read if the models are new to you: [Multi-Cluster & Hybrid Networking](/platform/disciplines/reliability-security/networking/module-1.5-multi-cluster-networking/) explains why organizations run several clusters and compares the network models, [Cross-Cluster & Cross-Region Networking](/cloud/advanced-operations/module-8.3-cross-cluster-networking/) covers cloud load balancers and data-transfer cost, and [Active-Active Multi-Site](/on-premises/multi-cluster/module-5.5-active-active-multi-site/) covers two problems this module leaves out: steering users to a site, and keeping data consistent when two sites accept writes.

---

## Cilium Cluster Mesh: One Pod Network Across Clusters

You'll reason through the namespace opt-out, `remote` affinity, the `service.cilium.io/shared` annotation, opt-in EndpointSlice synchronization, `clustermesh.cacheTTL`, the limits on global Service traffic through a NodePort or from the host network, and conflicting Service exports without testing them in the lab.

### What has to be true first

Cluster Mesh extends Cilium's own network: Pods in one cluster send packets straight to Pod IPs in the other, with no extra proxy or gateway. That only works if the clusters agree on some basics, so check them before you install anything. The Cilium setup guide requires:

- **the same datapath mode** in every cluster, tunnel or native routing;
- **Pod CIDRs that do not conflict** across all clusters, and node addresses that are unique;
- **IP connectivity between all nodes** on their `InternalIP`, and in tunnel mode the tunnel port between them (UDP 8472 for VXLAN);
- **a unique cluster name and a unique cluster ID** from 1 to 255, set at installation;
- **Cilium versions no more than one minor release apart**;
- **certificates each side trusts**, from a common CA or a bundle that lists every CA.

The name and ID deserve the emphasis. Changing either on a cluster with running workloads means restarting all of them, because the ID is part of every security identity.

### How state crosses

Each cluster runs a `clustermesh-apiserver` Deployment. It publishes the local cluster's nodes, endpoints, identities and services to other clusters through a small embedded etcd. Its `kvstoremesh` container connects to the other clusters and keeps a local copy of what they publish:

```text
        cluster-a                                         cluster-b
 +---------------------------+                    +---------------------------+
 | clustermesh-apiserver     |  mTLS, node port   | clustermesh-apiserver     |
 |  etcd: cluster-a's state <------------------------ kvstoremesh             |
 |  kvstoremesh ------------------------------------> etcd: cluster-b's state |
 |      | local copy         |  32379 in the lab  |         | local copy      |
 |      v                    |                    |         v                 |
 | cilium agents             |                    | cilium agents             |
 |  program eBPF             |                    |  program eBPF             |
 |      Pod ===================== VXLAN, node to node ===============> Pod    |
 +---------------------------+     UDP 8472       +---------------------------+
```

Read the two paths separately, because they fail separately. The **control path** (mTLS to the other cluster's `clustermesh-apiserver`) decides whether your cluster knows about remote Pods. The **data path** (node to node, UDP 8472 in tunnel mode) decides whether packets arrive. When the control path breaks after a healthy start, Cilium keeps the last state it learned: by default `clustermesh.cacheTTL` is `0s`, which means the cache is never revoked, so clients can keep choosing backends in a cluster that is gone.

### Connecting two clusters with Helm

The whole connection fits in one values file. Both clusters share the list of clusters, and each ignores its own entry, so the only values that differ are the name and the ID:

```yaml
# clusters.yaml, used for both clusters
ipam:
  mode: kubernetes                 # Pod CIDRs from node.spec.podCIDRs
clustermesh:
  useAPIServer: true               # run clustermesh-apiserver
  config:
    enabled: true
    clusters:
      cluster-a:
        ips: ["<a node address in cluster-a>"]
        port: 32379
      cluster-b:
        ips: ["<a node address in cluster-b>"]
        port: 32379
  apiserver:
    service:
      type: NodePort               # LoadBalancer is the usual choice outside a lab
      nodePort: 32379
```

Install it with `--set cluster.name=cluster-a --set cluster.id=1` on one side and `cluster-b` and `2` on the other. The Cilium CLI wraps the same Helm changes in `cilium clustermesh enable`, `cilium clustermesh connect` and `cilium clustermesh status`; the [CCA lesson](/k8s/cca/module-1.1-advanced-cilium/) uses that route. Learn both, because a task may give you either tool.

One step is easy to miss. With its default settings the chart creates a new CA in every cluster, and two clusters with two CAs do not trust each other. The setup guide has you copy the `cilium-ca` Secret from the first cluster to the second before you enable Cluster Mesh there. The lab leaves that step out on purpose, so that you see what the failure looks like.

### A global Service

Cluster Mesh shares no Service by default. You create a Service with the **same name and namespace** in both clusters and annotate it in both:

```yaml
apiVersion: v1
kind: Service
metadata:
  name: echo
  namespace: web
  annotations:
    service.cilium.io/global: "true"      # merge backends from every cluster
    service.cilium.io/affinity: "local"   # optional: prefer this cluster's backends
spec:
  selector: {app: echo}
  ports:
  - port: 8080
```

The client keeps using `echo.web` and its own cluster's ClusterIP. Cilium adds the other cluster's backends behind that address. Two annotations shape the result:

| Annotation | Values | Effect |
|---|---|---|
| `service.cilium.io/affinity` | `none` (default), `local`, `remote` | Which side serves the traffic. The other side is used only when the preferred one has no healthy backend. |
| `service.cilium.io/shared` | `"true"` (default for a global Service), `"false"` | Whether this cluster's backends are offered to the others. With `"false"` this cluster still uses remote backends but keeps its own to itself. |

Set affinity per cluster: it describes what clients in **this** cluster prefer. In Cilium 1.20.6 the agent applies `local` by leaving the remote backends out of its service table for as long as a healthy local one exists, so do not be surprised when they vanish from the list. <!-- exam-version-literal: example 1.20 -->

> **Pause and predict:** in cluster-a, `kubectl -n web get endpointslices` lists one address for `echo`, the local Pod. Requests from a cluster-a Pod are answered by both clusters. Is one of the two wrong?

<details>
<summary>Reveal the answer</summary>

Neither is wrong. EndpointSlices are Kubernetes objects of cluster-a, and by default Cilium does not write remote backends into them; synchronizing them is a separate beta feature (`clustermesh.enableEndpointSliceSynchronization`, plus the annotation `service.cilium.io/global-sync-endpoint-slices: "true"` on the Service). Cilium merges the backends in its own service table. Read that table with `cilium-dbg service list --clustermesh-affinity`, which in the lab shows both Pod addresses behind the one ClusterIP. It also means that a component that reads EndpointSlices, such as another vendor's ingress controller, may not see remote backends unless you turn synchronization on.

</details>

A whole namespace can also opt out: one annotated `clustermesh.cilium.io/global=false` shares nothing with the other clusters, whatever its Services say.

**Headless Services** need that same synchronization. A headless Service has no ClusterIP to balance behind, so clients find the Pods through DNS, and DNS reads EndpointSlices. Turn the feature on, and Cilium synchronizes headless global Services without the extra annotation. The lab does not run a headless Service, so read this paragraph as reasoning from Cilium's documentation.

Two limits catch people out. Without kube-proxy replacement, a request through a NodePort gets local backends only. So does a request from a host-network Pod or from the node itself, unless Cilium's socket load balancing is turned on for the host namespace. And affinity reacts to a backend's **availability**, never to its answers. A Pod that is Ready and returns 503 to every request is, to Cilium's load balancer, a perfectly good local backend.

---

## The Multi-Cluster Services API

A global Service is a Cilium feature. The **Multi-Cluster Services (MCS) API** is a Kubernetes SIG Multicluster standard for the same job, and several projects implement it: Cilium, [Submariner](https://submariner.io/) with its Lighthouse component, and cloud providers. [GKE Fleet Management](/cloud/gke-deep-dive/module-6.5-gke-fleet/) shows the Google version. Learn the contract once and you can work with any of them.

The contract has two objects and one name:

```text
   cluster-b (exports)                                 cluster-a (imports)

   Service orders            you create this
      |
   ServiceExport orders      you create this   ---->   ServiceImport orders
   (same name + namespace)                             the controller creates this
                                                          |
                                                       orders.web.svc.clusterset.local
                                                       resolves to a clusterset IP
```

- **`ServiceExport`** has the Service's name and namespace and says "offer this to the other clusters". Nothing is shared until you create one. On Cilium, its `spec.exportedAnnotations` field carries settings such as `service.cilium.io/affinity` to the importing clusters.
- **`ServiceImport`** appears in the importing clusters. The implementation manages it; you read it. It holds the **clusterset IP**, the address that clients in the importing cluster use for the shared Service. If several clusters export the same name and namespace, they become one import with all their endpoints.
- **`<service>.<namespace>.svc.clusterset.local`** is the shared name. The ordinary `cluster.local` name keeps its local meaning, so a client opts in to other clusters by using the longer name.

The proposal calls the assumption behind this **namespace sameness**: a namespace with a given name means the same thing in every cluster of the set. Cilium exports to every cluster **where that namespace exists**, so a missing namespace on the consumer is a quiet reason for a missing import.

How a cluster provides the `clusterset.local` answer depends on the implementation, and the difference matters when you troubleshoot DNS:

| | Cilium | Submariner with Lighthouse |
|---|---|---|
| Who answers | The cluster's own CoreDNS, through its `kubernetes` plugin with the `multicluster` option | A separate Lighthouse DNS server; CoreDNS forwards the `clusterset.local` zone to it |
| What you get | A ClusterIP that belongs to the importing cluster, on a derived Service | In [this track's trial run](https://github.com/kube-dojo/kube-dojo.github.io/blob/main/docs/content-upgrade/ckne/lab-feasibility-2.3-3.1.md), the exporting cluster's own ClusterIP |
| Turned on by | `clustermesh.mcsapi.enabled=true`, plus `clustermesh.mcsapi.corednsAutoConfigure.enabled=true` or a manual CoreDNS change | `subctl join`, which installs Lighthouse |

This module's lab runs the Cilium column. To run the Submariner column, follow the exercise in [Hybrid Cloud Connectivity](/on-premises/resilience/module-8.2-hybrid-connectivity/#hands-on-exercise-cross-cluster-service-discovery): it joins two kind clusters, exports a Service from one and calls it from the other. Use a separate shell for it, because it defines its own `ka` and `kb`.

If two exports of the same Service disagree, for example about session affinity, the API does not reject either one. It sets a `Conflict` condition on the `ServiceExport` objects and the oldest export wins. So `kubectl get serviceexport <name> -o yaml` in the **exporting** cluster is the first command when an import looks wrong, not the last.

> **Pause and predict:** `orders` runs and is exported in cluster-b only. A Pod in cluster-a looks up `orders.web.svc.cluster.local` and `orders.web.svc.clusterset.local`. What does each return?

<details>
<summary>Reveal the answer</summary>

The first returns `NXDOMAIN`: cluster-a has no Service named `orders`, and the export does not change the `cluster.local` zone. The second returns the clusterset IP. An application that must reach an exported Service has to be configured with the `clusterset.local` name, which makes a cross-cluster dependency visible in its configuration.

</details>

---

## Istio Across Two Networks

### Why use a gateway when Pods can be routed

Sometimes Pod IPs cannot be routed between clusters: the CIDRs overlap, the clusters belong to different owners, or only a load balancer address is reachable. Istio calls a group of workloads that can reach each other directly a **network**, and it can run one mesh across several of them. Traffic between networks then goes through an **east-west gateway** in the destination cluster.

The shape in this lab is **multi-primary on different networks**: each cluster runs its own Istio control plane (`istiod`), and each control plane watches both API servers.

```text
  cluster-a: network1, region1                       cluster-b: network2, region2
 +------------------------------------+            +------------------------------------+
 | istiod <--- watches endpoints ---- | ---------- | --> API server                     |
 |   | pushes to the client's sidecar |            |                                    |
 |   v                                |            |                                    |
 | client Pod                         |            |  east-west gateway      echo Pod   |
 | [app] -> [Envoy sidecar] ---------------------> |  LoadBalancer :15443 -> [Envoy] -> |
 |             |                      |    mTLS    |  passes TLS through     [app]      |
 |             +--> echo Pod (local)  |            |                                    |
 +------------------------------------+            +------------------------------------+
```

The gateway listens on port 15443 in `AUTO_PASSTHROUGH` mode. It reads the TLS server name to pick the Service and forwards the encrypted stream without opening it, so mTLS still runs from the client's sidecar to the server's. That is also why it must sit behind a plain TCP load balancer: one that ends TLS itself breaks the handshake.

### The six settings that make it one mesh

| Setting | Where | If it is wrong |
|---|---|---|
| A shared root of trust | A `cacerts` Secret in `istio-system` in each cluster, before Istio is installed, with intermediates from one root | Each cluster has its own root, and cross-cluster calls fail during the TLS handshake |
| The same `meshID` and a different `clusterName` | Istio installation values | If the other cluster's remote secret carries this cluster's own name, `istiod` ignores it, and only local endpoints appear |
| A `network` value, and the label `topology.istio.io/network` on `istio-system` | Installation values and the namespace | Istio treats remote Pods as directly reachable and hands out their Pod IPs instead of the gateway |
| An east-west gateway Service with a reachable address and the network label | `istio-system` in each cluster | Istio knows no gateway for the remote network and hands out remote Pod IPs. An external address that is still pending has the same effect |
| The `cross-network-gateway` resource, which opens port 15443 for `*.local` | `istio-system` in each cluster | The endpoint list looks right, and calls fail at the remote gateway |
| A remote secret in each direction | `istioctl create-remote-secret` for one cluster, applied to the other | The control plane never learns the other cluster's endpoints |

The most useful single command asks the **client's** sidecar what it would use. It shows what the control plane learned; it does not prove the shared root or the gateway's open port:

```bash
istioctl proxy-config endpoints <client-pod>.<namespace> \
  --cluster 'outbound|8080||echo.sample.svc.cluster.local'
```

One line per endpoint: the local Pod IP, and for the other cluster its **gateway address on port 15443**. Two other shapes tell you where to look:

- **Only the local line.** Check that the other cluster has the same Service with a Ready Pod. Then check the remote secret: the control plane may not be able to read the other cluster. If `istioctl remote-clusters` says `synced`, check that the remote Pods have sidecars and that mTLS is not disabled for them, because Istio leaves out remote endpoints it cannot reach with mTLS.
- **A remote Pod IP instead of the gateway.** Istio does not see two networks, or it knows no address for the remote gateway. Check the network label and value, then the gateway Service's external address.

One setting on the Cilium side matters as well. The lab keeps kube-proxy, which Cilium recommends together with Istio. If Cilium replaces kube-proxy, set `socketLB.hostNamespaceOnly=true`, so that its socket-level load balancing does not interfere with the sidecar. If you install Istio's own CNI plugin, set `cni.exclusive=false`, with or without kube-proxy. This module uses sidecars throughout; Istio's ambient mode crosses networks through a different gateway and is not covered here. [Multi-Cloud Service Mesh](/cloud/enterprise-hybrid/module-10.7-multi-cloud-mesh/) covers the design choices around this shape: primary-remote, certificate rotation and cost.

### Locality failover, and the setting that keeps it from working

Istio knows where each endpoint runs from its node's `topology.kubernetes.io/region` and `zone` labels. Once a `DestinationRule` turns on outlier detection for a Service, clients send requests to the closest endpoints and move on only when those are unhealthy. Leaving a region therefore needs two things in that rule:

1. **Outlier detection**, so that Envoy can notice a bad endpoint. A `failover` rule without it has no effect. The `failover` list itself only sets the order: `region2` is tried before any other region, but the others remain as a last resort. It is not a way to keep traffic out of a region.
2. **An ejection limit that allows it.** `maxEjectionPercent` caps how much of the Service's endpoint pool may be ejected, and it defaults to **10%**.

```yaml
apiVersion: networking.istio.io/v1
kind: DestinationRule
metadata:
  name: echo
  namespace: sample
spec:
  host: echo.sample.svc.cluster.local
  trafficPolicy:
    connectionPool:
      http:
        maxRequestsPerConnection: 1    # lab only: a new connection for each request
    loadBalancer:
      simple: ROUND_ROBIN
      localityLbSetting:
        enabled: true
        failover:
        - from: region1
          to: region2
    outlierDetection:
      consecutive5xxErrors: 1          # lab only: one bad answer is enough
      interval: 1s
      baseEjectionTime: 3m
      maxEjectionPercent: 100          # without this line the lab's failover never happens
```

The arithmetic explains the last line. The Service has two endpoints: one local Pod and one gateway. Envoy ejects an endpoint only if the ejected share, **counting that endpoint**, stays within the limit. Ejecting the local one would be 50% of the pool, which is over 10%, and Envoy's option to always allow one ejection is off by default. So a rule copied from Istio's locality failover task, which does not set `maxEjectionPercent`, leaves this two-endpoint Service in the failing region.

`maxEjectionPercent: 100` is not a free win. It allows Envoy to eject every endpoint it considers bad, and when a fault affects all regions, you would rather keep trying than eject everything. With many endpoints per region, pick the smallest value that still covers a whole region: with two equal regions on one network that is 50. Remember what is counted, too. Across networks, Istio replaces the remote Pods with the gateway's address and gives it a weight, so ten remote Pods behind one gateway are a single endpoint in the client's pool.

Ejecting **some** of a region is not failover either. Istio ranks endpoints by zone and then by region, and Envoy keeps all traffic at one rank while about 72% or more of its endpoints are healthy. Below that it moves traffic to the next rank gradually: with half of them ejected, 70% of the requests still stay.

### Splitting traffic by weight instead

`failover` keeps traffic close until something breaks. To send a fixed share to each region, use `distribute` in the same place. The two are alternatives: Istio accepts only one of `distribute`, `failover` and `failoverPriority` in a rule. The lab does not run this one.

```yaml
    loadBalancer:
      localityLbSetting:
        enabled: true
        distribute:
        - from: region1/*
          to:
            "region1/*": 80            # the weights must add up to 100
            "region2/*": 20            # a region you leave out gets nothing
    outlierDetection:                  # needed here too
      consecutive5xxErrors: 5
      maxEjectionPercent: 50           # the same limit applies here
```

> **Pause and predict:** go back to the failover rule. All `region1` Pods are Ready and answer 503. Outlier detection is configured as in that rule. Which component notices, and does `kubectl get pods` in cluster-a change?

<details>
<summary>Reveal the answer</summary>

Each client's Envoy sidecar notices on its own, from the answers it receives, and it ejects the endpoint only from its own pool. Kubernetes does not take part: the Pods stay Ready, the EndpointSlice still lists them, and another client that has not sent a request yet has ejected nothing. That is why the evidence is in `istioctl proxy-config endpoints` for a particular client, in the `OUTLIER CHECK` column.

</details>

---

## Diagnosing Cross-Cluster Faults

### Work outward from the client

"The other cluster does not answer" describes at least six different faults. Ask the questions in this order and stop at the first wrong answer. Each check needs only the ones above it:

```text
 1 TRUST     do the control planes accept each other?     no -> CA or root mismatch
      |
 2 STATE     does this cluster know the remote backends?  no -> export, annotation, remote secret
                                                           (affinity: local hides them by design)
      |
 3 NAME      does the name resolve to the right address?  no -> CoreDNS, clusterset zone, import
      |
 4 PATH      does a small packet reach the remote Pod?    no -> overlap, firewall, return path
      |
 5 SIZE      does a full-size packet reach it too?        no -> path MTU
      |
 6 CHOICE    does the client pick the backend you expect? no -> affinity, locality, ejection
```

| Layer | Cilium Cluster Mesh | Istio, two networks |
|---|---|---|
| Trust | `clustermesh-apiserver kvstoremesh-dbg troubleshoot` in the `kvstoremesh` container | Compare `root-cert.pem` from the two `cacerts` Secrets |
| State | `cilium-dbg status --all-clusters`, then `cilium-dbg service list --clustermesh-affinity` | `istioctl remote-clusters`, then `istioctl proxy-config endpoints` for the client |
| Name | `dig <service>.<namespace>.svc.clusterset.local` against each CoreDNS Pod | `dig` for the ordinary Service name |
| Path | `ping` or `curl` to the remote **Pod IP** | A TCP connection to the remote gateway address on port 15443, from a node or a Pod **without** a sidecar. A connection that opens and is then reset is a pass: the port expects mesh TLS |
| Size | `ping -M do -s <size>` to the remote Pod IP | The same, between nodes |
| Choice | The `affinity` and `shared` annotations on the Service in **both** clusters | The `OUTLIER CHECK` column and the `DestinationRule` |

### Trust mismatch (exercised in the lab)

Two clusters whose certificates come from different CAs refuse each other before any state crosses. In the lab, both Cilium installations succeed, every rollout finishes and both nodes are Ready. Only the connection between the clusters is broken. The agent's status says so, but it also contains a line that misleads people:

```text
ClusterMesh:            0/1 remote clusters ready
   cluster-b: not-ready, 0 nodes, 0 endpoints, 0 identities, 0 services, ...
   └  etcd: 1/1 connected, ...
   └  remote configuration: expected=true, retrieved=false
```

`etcd: 1/1 connected` is not the connection to cluster-b. The agents talk only to their own cluster's `clustermesh-apiserver`, and that works. The connection that crosses the boundary belongs to the `kvstoremesh` container, so test it from there. From the hosted lab run, with the tool's icons written as words and the long line wrapped:

```text
Cluster "cluster-b":
   - https://cluster-b.mesh.cilium.io:32379
     [ok]     Hostname resolved to: 172.18.0.3
     [ok]     TCP connection successfully established to 172.18.0.3:32379
     [failed] Cannot establish TLS connection to cluster-b.mesh.cilium.io:32379:
              tls: failed to verify certificate: x509: certificate signed by unknown authority
```

This output does the layering for you. The name resolved and TCP connected, so the address, the port and the firewall are fine. Do not compare the two CAs by name: both call themselves `CN=Cilium CA`. Compare their fingerprints.

The Istio form of the fault looks different, because there it is the workloads that present certificates. The endpoint list can be complete while the calls fail with a TLS error. Istio's guide compares the two roots directly:

```bash
diff <(ka -n istio-system get secret cacerts -o jsonpath='{.data.root-cert\.pem}') \
     <(kb -n istio-system get secret cacerts -o jsonpath='{.data.root-cert\.pem}')
```

A missing `cacerts` Secret is the same fault: by default each Istio installation generates its own root. The lab checks that the two roots match; it does not run the Istio mismatch.

### Path MTU (exercised in the lab)

A tunnel adds bytes to every packet. VXLAN costs 50 of them, so on a 1500-byte network Cilium gives Pods a route MTU of 1450. When some link **between** the clusters is smaller than both ends believe, small packets pass and large ones can vanish. Health checks, DNS lookups and TCP handshakes are small. The first large response is what hangs.

Why the large packet disappears depends on the mode:

- **Native routing.** The router before the small link should answer "fragmentation needed", and the sender then uses smaller packets. The black hole appears where a firewall filters that answer, or where a switch or link drops the packet without sending one.
- **Tunnel mode.** Cilium does not forbid fragmentation of the outer packet, so a router may split it and nothing is lost. The black hole appears where a link drops the oversized packet outright, as in the lab, or where a firewall drops fragments.

Test it with pings that may not be fragmented, and get the size right: `ping -s` sets the payload, and the ICMP and IPv4 headers add 28 bytes. Read the kind of failure, not just the fact of it:

| Result | What it means |
|---|---|
| `Message too large` or `message too long` at once (the wording depends on the image) | The sender's kernel refused the packet before sending it, because it knows a limit. Compare the size with `ip route get <address>`: either you went over the route's own MTU, or the kernel has learned a smaller path MTU, and then path MTU discovery is working. |
| `Frag needed and DF set` from an address on the way | A router reported its smaller link. Path MTU discovery works, and the sender will adapt. |
| Small pings answered, a size the route allows is lost in silence | Something on the path drops the packet and nobody tells the sender: a path MTU black hole. |
| Everything lost | Not an MTU fault. Go back to the path. |

`ping` reports `100% packet loss` for an error and for silence alike, so read the lines above the summary. In the lab, with the link into cluster-b cut from 1500 to 1400 bytes, a 1350-byte packet was answered and a 1450-byte packet, which the client's route still allowed, got no answer and no error.

Do not use a file transfer as the test in a lab like this one. In a trial run, a 300 kB HTTP upload succeeded while the full-size ping was lost. This page has not traced why, and TCP has several ways to end up with smaller packets.

The repair is to make both ends believe the truth: raise the MTU of the small link, or set Cilium's `MTU` Helm value to fit it. [On-Premises 3.5](/on-premises/networking/module-3.5-cross-cluster-networking/) works through the overhead arithmetic for stacked tunnels.

### Overlapping CIDRs (reasoning, not exercised in the lab)

If both clusters use `10.10.0.0/16` for Pods, `10.10.0.7` can be a real Pod in each. Nothing in a packet says which one was meant, so requests to it either fail or reach **the wrong Pod**, which is worse. Trust and state can look fine all the while, because the control planes talk over node addresses, which do not overlap.

It is easy to do by accident. In its default `cluster-pool` mode Cilium allocates from `10.0.0.0/8`, so two default installations draw from the same range. Compare the ranges before you connect anything:

```bash
ka get ciliumnodes -o jsonpath='{.items[*].spec.ipam.podCIDRs}{"\n"}'
kb get ciliumnodes -o jsonpath='{.items[*].spec.ipam.podCIDRs}{"\n"}'
```

There is no quick repair, because Pod CIDRs cannot simply be edited on a running cluster ([Module 1.1](/k8s/ckne/part1-core-service-operations/module-1.1-cni-ipam-multus-and-packet-triage/) covers the limits). Rebuild one side with a free range, or stop routing Pod IPs: with Istio's multi-network model, service endpoints may have overlapping addresses, because only the gateway address has to be unique.

### Asymmetric routing (reasoning, not exercised in the lab)

Real sites often have two links between them. If a request leaves over one and the reply returns over the other, both directions work on their own and the connection still fails, because something on the way expects to see both halves:

- a **stateful firewall** sees a reply to a connection it has no record of, and drops it. This is the native-routing form, where the firewall sees the Pods' own packets. In tunnel mode it sees only UDP 8472 between nodes, and the matching fault is a rule that allows that port in one direction only;
- a Linux router with **strict reverse-path filtering** (`rp_filter=1`) drops a packet that arrives on an interface it would not use to answer. The kernel documentation recommends loose mode (`2`) where routing is asymmetric.

The signature is a request that arrives and a reply that leaves but never returns. Capture on both ends at once, bounded as in Module 1.1: a SYN on the server's node, a SYN-ACK leaving it, and no SYN-ACK on the client's node places the fault on the return path. Test from both clusters, because a one-way check can pass. Fix the routes so that both directions share a path; loosening the filter is the fallback.

---

## Patterns and Anti-Patterns

| Pattern | When to use it | Why it works | Scaling note |
|---|---|---|---|
| Plan CIDRs, cluster names and IDs before the first cluster | Any chance that clusters will ever be connected | All three are expensive or impossible to change later | Keep one registry for the fleet; Cluster Mesh supports 255 clusters by default |
| Prefer local, fail over to remote | Active-active services where latency or transfer cost matters | Normal traffic stays close; the remote copy is spare capacity | Each region must be able to carry the load of the one that fails |
| Export per Service, not per cluster | Several teams share a cluster set | `ServiceExport` makes each cross-cluster dependency an object that you can list and review | Agree on namespace names first, because sameness is assumed |
| Test failover with errors, not only by deleting Pods | Before you rely on it | Deleting Pods tests readiness; returning 503 tests whether anything watches the answers | Repeat after every change to the failover rule or the number of endpoints |

| Anti-pattern | What goes wrong | Do this instead |
|---|---|---|
| Treating a connected control plane as proof that traffic flows | State and packets use different paths and ports | Prove one request to a named remote Pod |
| One identical affinity annotation pushed to every cluster by a pipeline | `remote` in both clusters sends every request across the link, although a local copy is available | Set affinity per cluster, and review it like a route |
| Copying a failover rule without its ejection limit | The rule is accepted and never fires on a small pool | Work out what share of the pool one region is, and set `maxEjectionPercent` to cover it |
| Running a global Service and a mesh failover rule for the same Service | Two load balancers make the choice, and you debug the wrong one | Give each Service one owner for cross-cluster traffic |
| Connecting clusters with different owners into one Cluster Mesh | All connected clusters form one trust domain, and Cilium's checks cannot fully contain a compromised control plane | Publish the one API through an ordinary ingress or API gateway. A shared Istio mesh is no way around this: it needs a common root and access to each other's API servers |

---

## Decision Framework

```mermaid
flowchart TD
  A{Same owner and<br/>same level of trust?} -->|No| P[Do not join the clusters:<br/>publish the API through an<br/>ingress or API gateway]
  A -->|Yes| B{Do Pod CIDRs overlap, or are<br/>Pod IPs unroutable between clusters?}
  B -->|Yes| G[Istio on separate networks,<br/>through east-west gateways]
  B -->|No| C{Must failover react to<br/>HTTP errors, or must the<br/>traffic carry workload mTLS?}
  C -->|Yes| M[Istio: outlier detection<br/>and locality failover]
  C -->|No| D{Should clients opt in with a<br/>separate name, on a standard API?}
  D -->|Yes| S[MCS API:<br/>ServiceExport and ServiceImport]
  D -->|No| L[Cilium global Service<br/>with affinity]
```

| | Cilium global Service | MCS API | Istio, two networks |
|---|---|---|---|
| Client change | None | New host name | None, but a sidecar in each Pod |
| What triggers failover | No available local backend | Depends on the implementation | Errors and connection failures, per client |
| Cost to run | A CNI choice in every cluster | An implementation in every cluster | Control planes, sidecars and gateways |
| Portability | Cilium only | Several implementations | Not tied to one CNI |
| Hardest failure to spot | Ready Pods that return errors | A missing namespace or a conflicting export | An ejection limit that blocks failover |

In a task, let the wording decide. "Annotate the Service" or "prefer local endpoints" points to a global Service, "export" or `clusterset.local` to the MCS API, and "region", "locality" or "east-west gateway" to Istio.

---

## Version Snapshot

> **Landscape snapshot — as of 2026-12, checked 2026-12-22. These projects release often; verify against each project's release page and compatibility list before relying on specifics.**
>
> | Component | Version in the lab | Note |
> |---|---|---|
> | Cilium | 1.20.6 <!-- exam-version-literal: example 1.20 --> | Its compatibility list names Kubernetes 1.33 to 1.36 as e2e tested. The lab runs it on a 1.37 node image, which shows this lab working, not upstream support. <!-- exam-version-literal: example 1.33 1.36 1.37 --> |
> | MCS API in Cilium | `multicluster.x-k8s.io/v1beta1` | Needs CoreDNS 1.12.2 or later. Submariner 0.25 used `v1alpha1` in this track's trial run. <!-- exam-version-literal: example 1.12 --> |
> | Istio | 1.32.2 <!-- exam-version-literal: example 1.32 --> | Its supported-releases page lists Kubernetes 1.33 to 1.37. <!-- exam-version-literal: example 1.33 1.37 --> |
> | MetalLB | 0.16.2 | Lab scaffolding only. |
> | kind / node image | 0.33.0 / Kubernetes 1.37.0 <!-- exam-version-literal: example 1.37 --> | From `docs/pins/kubernetes.yaml`. |
> | Helm | 3.22.1 on the lab runner | The lab accepts Helm 3.22 or later, or Helm 4. |

---

## Did You Know?

- **Cluster Mesh and an Istio multi-network mesh can run on the same clusters.** The lab does it. Istio believes the network labels you give it, not the routes that exist, so its traffic uses the gateways although Cilium could deliver it directly.
- **The MCS standard has no DNS name for "this Service in that cluster".** The proposal reserves the form `<clusterid>.<service>.<namespace>.svc.clusterset.local` but does not allow it for a Service, and Cilium follows that. Submariner documents it as a way to pin a client to one cluster. If you need this portably, export two Services with different names.

---

## Common Mistakes

| Mistake | Why it happens | Fix |
|---|---|---|
| Installing Cilium twice with default values and then connecting the clusters | Each installation works alone, with its own CA and the same default Pod range | Share the CA, set `cluster.name` and `cluster.id`, and give each cluster its own Pod CIDR before you install |
| Annotating the Service as global in one cluster only | The annotation reads like a switch for the whole mesh | Create the Service with the same name and namespace in both clusters and annotate both |
| Reading `kubectl get endpointslices` to check for remote backends | It is the right check inside one cluster | Read `cilium-dbg service list --clustermesh-affinity`, or `istioctl proxy-config endpoints` for a mesh client |
| Calling `orders.web` and expecting the exported Service | The short name works for every local Service | Use the full `orders.web.svc.clusterset.local` name |
| Expecting `affinity: local` to leave a Pod that returns errors | The word "failover" is used for both ideas | It leaves only when no local backend is available. Fail readiness, or use outlier detection |
| Writing `failover` without `outlierDetection` | The YAML is valid and accepted | Add `outlierDetection`; without it the failover rule has no effect |
| Using `failover` to keep data out of a region | The list reads like an allow-list | It only sets the order. Keep a Service out of a region by not deploying or not sharing it there |
| Testing the path with a plain `ping` | It proves that a small packet crosses | Add `-M do -s <route MTU minus 28>` to prove that a full-size packet crosses |

---

## Quiz

<details>
<summary>1. One platform team runs two clusters. Both use Cilium and <code>10.244.0.0/16</code> for Pods, and neither can be rebuilt this quarter. Services in cluster one must call <code>orders</code> in cluster two with workload mTLS. Which connection do you propose, why does the other one fail, and what would change if the clusters belonged to two companies that do not trust each other?</summary>

Istio multi-primary on different networks, with an east-west gateway in each cluster. The client's sidecar sends to the remote gateway's address, so the overlapping Pod addresses never have to be routed between the clusters, and mTLS runs from workload to workload.

Cluster Mesh fails on the addresses. Its Pod-to-Pod path needs Pod CIDRs that do not conflict: here a `10.244.x.y` address can belong to a Pod in either cluster, and a packet cannot say which one it wants. Fixing that means rebuilding one cluster's Pod range. An `orders` export through the MCS API on Cilium has the same path underneath, so it does not help.

Without mutual trust, neither fits. Cluster Mesh makes all its clusters one trust domain. Multi-primary Istio needs a common root certificate and gives each control plane access to the other's API server, and the standard east-west gateway configuration exposes every `*.local` service to the mesh. Publish the one API through an ordinary ingress or API gateway instead.

</details>

<details>
<summary>2. <code>cilium-dbg status --all-clusters</code> reports <code>1/1 remote clusters ready</code> in both clusters. The <code>cart</code> Service exists in namespace <code>shop</code> in both, and cluster-a's copy has <code>service.cilium.io/global: "true"</code>. The Pods behind both copies are Ready, but clients in cluster-a only ever reach local ones. What do you check next?</summary>

Cluster-b's copy of the Service. A Service is global only when it has the same name and namespace **and** the annotation in both clusters. The status line proves the control planes are connected, so trust and state exchange work; it says nothing about which Services are shared. Other settings give the same symptom: `service.cilium.io/shared: "false"` in cluster-b, which keeps its backends private, and `service.cilium.io/affinity: "local"` in cluster-a, which is working as designed while local Pods are available; and `clustermesh.cilium.io/global: "false"` on the `shop` namespace. The service list in cluster-a cannot tell these apart, because the remote backend is missing from it in every case. Read the annotations of the Service, and then of the namespace, in **both** clusters.

</details>

<details>
<summary>3. You are moving a service from cluster-a to cluster-b. During the move, clients in cluster-a should use the Pods in both clusters, but no client in cluster-b may be sent to cluster-a. Which annotations do you set, and where?</summary>

Annotate the Service `service.cilium.io/global: "true"` in both clusters, and add `service.cilium.io/shared: "false"` in **cluster-a**. The `shared` annotation controls whether a cluster offers its own backends to others: cluster-a stops offering, so cluster-b sees only its own Pods, while cluster-a still merges cluster-b's. Setting `affinity: "local"` in cluster-b is close but weaker, because cluster-b would still fall back to cluster-a when its own Pods are unavailable.

</details>

<details>
<summary>4. In cluster-b the <code>ServiceExport</code> for <code>orders</code> reports no problem, and a third cluster imports it. Cluster-a is connected and already imports Services from other namespaces, but it has no <code>ServiceImport</code> for <code>orders</code>. What is the likely cause on Cilium, and which two commands confirm it?</summary>

The Service's namespace does not exist in cluster-a. Cilium exports a Service to every cluster on which that namespace is present, so there is nowhere to create the import and no error on either side. Confirm with `kubectl get namespace <namespace>` in cluster-a and `kubectl get serviceimports -A` there. The third cluster rules out the export itself, and the other imports show that the MCS API is enabled in cluster-a; if it had no imports at all, `clustermesh.mcsapi.enabled` there would be the first suspect. Create the namespace and the import follows.

</details>

<details>
<summary>5. In a two-network Istio mesh, requests to the other cluster time out. <code>istioctl proxy-config endpoints</code> on the client lists <code>10.10.0.31:8080</code> (local) and <code>10.20.0.44:8080</code>, both HEALTHY. What is wrong, and why is HEALTHY no comfort?</summary>

The second endpoint should be the remote east-west gateway's address on port 15443, not a remote Pod IP. The control plane has read the other cluster, so the remote secret works, but it either believes both Pods are on one network or knows no address for the remote gateway, and so it hands out an address the client cannot reach. Check the `topology.istio.io/network` label on `istio-system` in both clusters, the `network` installation value, and that the remote gateway Service has an external address and carries the network label. HEALTHY means that no health check has marked the endpoint as failed. It is not proof that a packet ever reached it.

</details>

<details>
<summary>6. A Service has three Pods in one zone of <code>region1</code>, where the client runs, and three in <code>region2</code>, all on one network, so the client's pool holds six Pod IPs. The rule sets <code>maxEjectionPercent: 30</code>. All three <code>region1</code> Pods start returning 503. How many can Envoy eject, and what do clients see?</summary>

One. Envoy ejects an endpoint only if the share of ejected endpoints, counting that one, stays within the limit: one of six is about 17%, two of six is about 33%, which is over 30. Two failing Pods stay in the pool. With two of its three endpoints still counted as healthy, `region1` also keeps about 93% of the requests (67% times Envoy's factor of 1.4), so clients see almost no improvement. The rule needs at least 50, the share of the pool that `region1` holds. If the regions were on separate networks, `region2` would appear as a single gateway address and `region1` would hold three of four endpoints, so it would need 75.

</details>

<details>
<summary>7. Two sites are joined with native routing. After a network change between them, health checks between clusters stay green and small API calls work. Downloads of a few megabytes hang. From a client Pod, whose route MTU is 1450, <code>ping -M do -s 1422</code> to a remote Pod prints nothing but loss, and <code>-s 1300</code> is answered. What is the fault, and what would a <code>Message too large</code> error have meant?</summary>

A path MTU black hole. A 1422-byte payload plus 28 bytes of headers is exactly the 1450 bytes that the route allows, so the client sent it, and something on the path dropped it without telling the sender. The largest packet that crosses is at least 1328 bytes and less than 1450. Find the link that shrank and restore its MTU, or lower Cilium's `MTU` value on both sides to fit. A `Message too large` error would have come from the client's own kernel, before sending. Since 1450 bytes is exactly what the route allows, it would mean that a router had reported its smaller link and the kernel had remembered it. The small link would still be there, but path MTU discovery would be working and TCP would adapt to it.

</details>

<details>
<summary>8. The link between two Cluster Mesh clusters has been down for an hour. The Service is global with no affinity. About half of the requests in cluster-a time out, and the service list still shows cluster-b's backends. Why has Cilium not removed them, and what are two ways to protect clients?</summary>

By default Cilium keeps the last state it learned from an unreachable cluster: `clustermesh.cacheTTL` is `0s`, which means the cache is never revoked. A lost control connection does not prove that the remote Pods are down, so keeping them is a defensible default, but here it hurts. To limit the damage, set `clustermesh.cacheTTL` to a duration such as `15m`, after which the unreachable cluster's backends are withdrawn, or annotate the Service with `affinity: "local"`, so that clients use remote backends only when no local one is available.

</details>

<details>
<summary>9. Two clusters are joined with native routing, so Pod packets cross the site links as they are. A Pod in cluster-a cannot open a TCP connection to a Pod in cluster-b. A capture on the node in cluster-b shows the SYN arriving and a SYN-ACK leaving. A capture on the node in cluster-a shows only the SYN going out. Connections that start in cluster-b fail in the same way. Which layer is it, and why is a wrong Pod CIDR unlikely?</summary>

The return path. The request crossed and the reply was sent, so names, endpoints and the forward route are right; the reply is lost between the two nodes. With two links between the sites, suspect asymmetric routing: a stateful firewall that never saw the SYN drops the SYN-ACK, or a router with strict reverse-path filtering discards a packet that arrived on an unexpected interface. Compare the routes in both directions and make them use the same link. With an overlapping Pod CIDR you would expect the SYN to go to the wrong Pod or never to be sent to cluster-b. Here it arrived at the right node, and that Pod answered.

</details>

---

## Hands-On Exercise

You connect two disposable one-node kind clusters, first with Cilium Cluster Mesh and then with Istio, and break the connection in ways that look alike from the client. Each task states the result that the repository's lab harness checks when it runs every block of this exercise on a hosted Linux runner, with kind v0.33.0, the pinned Kubernetes 1.37.0 node image and the runner's Helm (3.22.1 when this page was written). Record what your clusters show; when it differs, the difference is the thing to explain. <!-- exam-version-literal: example 1.37 -->

### Setup

**You need a Linux machine with Docker Engine.** The two clusters reach each other, and your shell reaches both, on the nodes' own Docker addresses. Docker Desktop on macOS or Windows runs containers inside a virtual machine and does not expose those addresses, and Docker in rootless mode hides them too, so this lab does not work with either; use a Linux virtual machine or server.

You also need kind v0.33.0, a `kubectl` client from 1.36 to 1.38 (inside the one-minor skew of the 1.37 node image), Helm 3.22 or later or Helm 4, `curl`, `make`, `openssl`, `sha256sum`, an x86-64 machine (the lab downloads the `linux-amd64` Istio release) and network access to GitHub, the Helm repository and the container registries. Give the machine at least 4 CPUs and 8 GB of memory. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block refuses to run, with a printed reason and a non-zero status, if this shell already has Setup state, if a tool is missing or outside its range, or if Docker is not a local Linux engine. It then makes a private directory with `mktemp -d`, derives both cluster names from that directory's random suffix, and writes the Docker daemon ID to a `docker-id` file before it creates anything. It creates the two clusters without a network plugin and with Pod and Service ranges that do not overlap, and labels their nodes as `region1` and `region2`.

Two functions keep every call on the right cluster. `ka` runs `kubectl` against cluster-a and `kb` against cluster-b, each with a kubeconfig in the run directory that names the API server by its address on Docker's `kind` network. That matters later: the credentials Istio copies from one cluster to the other carry this address, and kind's usual `127.0.0.1` address would point the other cluster at itself.

```bash
ka() { command kubectl --kubeconfig "${MESH_DIR:?run the Setup block first}/a.kubeconfig" --cache-dir "$MESH_DIR/cache/a" "$@"; }
kb() { command kubectl --kubeconfig "${MESH_DIR:?run the Setup block first}/b.kubeconfig" --cache-dir "$MESH_DIR/cache/b" "$@"; }
mesh_wait() {  # usage: mesh_wait <seconds> <what> <command...>; repeat the command until it succeeds
  local deadline=$((SECONDS + $1)) what=$2; shift 2
  until "$@"; do (( SECONDS < deadline )) || { echo "TIMEOUT waiting for: $what" >&2; return 1; }; sleep 3; done
  echo "ready: $what"
}
mesh_node_ip() { docker inspect -f '{{(index .NetworkSettings.Networks "kind").IPAddress}}' "$1-control-plane"; }
mesh_go=
mesh_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
mesh_helm_version=$(helm version --template '{{.Version}}' 2>/dev/null)
mesh_missing=$(for mesh_tool in kind curl make openssl sha256sum tar; do command -v "$mesh_tool" >/dev/null || printf '%s ' "$mesh_tool"; done)
if [[ -n ${MESH_CREATED:-} || -n ${MESH_DIR:-} ]]; then
  echo "This shell already has Setup state for '${MESH_DIR:-unknown}'. Run the Cleanup block, or see the failed-Setup instructions below." >&2; false
elif [[ $(uname -sm) != "Linux x86_64" || $(docker info --format '{{.OperatingSystem}}' 2>/dev/null) == "Docker Desktop" ||
  $(docker info --format '{{.SecurityOptions}}' 2>/dev/null) == *rootless* ||
  ${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}' 2>/dev/null)} != unix://* ]]; then
  echo "This lab needs an x86-64 Linux machine and that machine's own Docker Engine, not Docker Desktop, rootless mode or a remote daemon." >&2; false
elif [[ -n $mesh_missing ]]; then
  echo "Install these tools first: $mesh_missing" >&2; false
elif [[ -z $mesh_minor || $mesh_minor -lt 36 || $mesh_minor -gt 38 ]]; then
  echo "kubectl client minor '${mesh_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif [[ ! $mesh_helm_version =~ ^v(3\.(2[2-9]|[3-9][0-9])|4\.[0-9]+)\. ]]; then
  echo "Helm '${mesh_helm_version:-not found}' is not 3.22 or later or 4.x; install a supported Helm first." >&2; false
elif ! MESH_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $MESH_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset MESH_DOCKER_ID; false
else
  MESH_DIR=$(mktemp -d /tmp/ckne-mesh.XXXXXXXX) &&
    MESH_NAME=ckne-mesh-$(printf %s "${MESH_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    MESH_A=$MESH_NAME-a && MESH_B=$MESH_NAME-b &&
    printf '%s\n' "$MESH_DOCKER_ID" > "$MESH_DIR/docker-id" &&
    printf 'MESH_DIR=%s\nMESH_NAME=%s\n%s\n' "$MESH_DIR" "$MESH_NAME" 'MESH_DOCKER_ID=$(<"$MESH_DIR/docker-id")' &&
    mkdir "$MESH_DIR/files" && MESH_CREATED=true && mesh_go=yes
fi
mesh_create() {  # usage: mesh_create <a|b> <cluster> <region> <pod CIDR> <service CIDR>
  local ip
  cat > "$MESH_DIR/files/kind-$1.yaml" <<EOF &&
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
networking:
  disableDefaultCNI: true
  podSubnet: $4
  serviceSubnet: $5
nodes:
- role: control-plane
  labels:
    topology.kubernetes.io/region: $3
    topology.kubernetes.io/zone: $3-zone1
EOF
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$2" --kubeconfig "$MESH_DIR/kind.kubeconfig" \
      --config "$MESH_DIR/files/kind-$1.yaml" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    ip=$(mesh_node_ip "$2") && [[ $ip =~ ^[0-9]+(\.[0-9]+){3}$ ]] &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind get kubeconfig --internal --name "$2" |
    sed "s#https://$2-control-plane:6443#https://$ip:6443#" > "$MESH_DIR/$1.kubeconfig" &&
    grep "server: https://$ip:6443" "$MESH_DIR/$1.kubeconfig"
}
[[ $mesh_go == yes ]] &&
  mesh_create a "$MESH_A" region1 10.10.0.0/16 10.110.0.0/16 &&
  mesh_create b "$MESH_B" region2 10.20.0.0/16 10.120.0.0/16 &&
  MESH_PREFIX=$(docker network inspect kind -f '{{range .IPAM.Config}}{{.Subnet}}{{"\n"}}{{end}}' | sed -n 's#^\([0-9]*\.[0-9]*\)\.0\.0/16$#\1#p' | head -1) &&
  { [[ -n $MESH_PREFIX ]] || { echo "Docker's kind network is not an IPv4 /16, which Task 6 needs; run Cleanup." >&2; false; }; } &&
  echo "kind network: $MESH_PREFIX.0.0/16" &&
  ka version && ka get nodes -L topology.kubernetes.io/region && kb get nodes -L topology.kubernetes.io/region
```

Continue only when the block printed the `MESH_DIR=...`, `MESH_NAME=...` and `MESH_DOCKER_ID=...` lines, two `server: https://...:6443` lines with different addresses, the `kind network` line, a server version of `v1.37.0`, and one node in each cluster, in `region1` and `region2`. Both nodes are `NotReady`, because there is no network plugin yet.

If the block fails after it printed those three lines, fix the reason and run the Cleanup block; it removes whichever of the two clusters exist, and then you can run Setup again. The cluster names contain the random suffix of a directory that `mktemp` just made, so they belong to this run. If Pods later report `too many open files`, raise the inotify limits that [kind's known issues](https://kind.sigs.k8s.io/docs/user/known-issues/#pod-errors-due-to-too-many-open-files) page gives.

### Task 1: Connect the Clusters and Find Out Why They Refuse

Install Cilium in both clusters with one values file. It takes Pod addresses from each node's own Pod CIDR, lists both clusters with their node addresses, exposes each `clustermesh-apiserver` on node port 32379, and turns on the MCS API with automatic CoreDNS configuration for Task 4.

```bash
cat > "${MESH_DIR:?run the Setup block first}/files/clusters.yaml" <<EOF
operator:
  replicas: 1
ipam:
  mode: kubernetes
clustermesh:
  useAPIServer: true
  config:
    enabled: true
    clusters:
      cluster-a:
        ips: ["$(mesh_node_ip "$MESH_A")"]
        port: 32379
      cluster-b:
        ips: ["$(mesh_node_ip "$MESH_B")"]
        port: 32379
  apiserver:
    service:
      type: NodePort
      nodePort: 32379
  mcsapi:
    enabled: true
    corednsAutoConfigure:
      enabled: true
EOF
mesh_cilium() {  # usage: mesh_cilium <a|b> <cluster ID>
  HELM_CACHE_HOME="$MESH_DIR/helm/cache" HELM_CONFIG_HOME="$MESH_DIR/helm/config" HELM_DATA_HOME="$MESH_DIR/helm/data" \
    command helm --kubeconfig "$MESH_DIR/$1.kubeconfig" upgrade --install cilium cilium \
    --repo https://helm.cilium.io/ --version 1.20.6 --namespace kube-system --timeout 10m \
    --set cluster.name="cluster-$1" --set cluster.id="$2" -f "$MESH_DIR/files/clusters.yaml"
}
mesh_cilium a 1
mesh_cilium b 2
mesh_rollout() {  # usage: mesh_rollout <ka|kb>
  "$1" -n kube-system rollout status daemonset/cilium --timeout=300s &&
    "$1" -n kube-system rollout status deployment/clustermesh-apiserver --timeout=300s &&
    "$1" wait --for=condition=Ready node --all --timeout=300s
}
mesh_rollout ka && mesh_rollout kb
ka get ciliumnodes -o custom-columns=NAME:.metadata.name,POD_CIDRS:.spec.ipam.podCIDRs && kb get ciliumnodes -o custom-columns=NAME:.metadata.name,POD_CIDRS:.spec.ipam.podCIDRs
mesh_state() { "$1" -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg status --all-clusters | sed -n '/^ClusterMesh/,/^[A-Z]/p' | sed '$d'; }  # usage: mesh_state <ka|kb>; what that cluster's agent knows about the other cluster
mesh_agent_up() { mesh_state ka > "$MESH_DIR/files/state.txt" 2>&1; grep -q 'etcd: 1/1 connected' "$MESH_DIR/files/state.txt" && grep -q 'retrieved=false' "$MESH_DIR/files/state.txt"; }
mesh_wait 90 "cluster-a's agent has finished its own connections" mesh_agent_up
cat "$MESH_DIR/files/state.txt"
```

Expected results: both installations report `STATUS: deployed` (Helm may print a `coalesce.go` warning about `clustermesh.config.clusters` first; ignore it), every rollout finishes, both nodes are Ready, and the Pod CIDRs are `10.10.0.0/24` and `10.20.0.0/24`. By every check you know from a single cluster, both are healthy. The last command disagrees: `0/1 remote clusters ready`, and cluster-b is `not-ready` with 0 nodes.

Work out which layer is broken before you open the evidence: the network between the nodes, the port, or the certificates? Decide which component has to be asked, too; read `etcd: 1/1 connected` in that status with care.

<details>
<summary>Commands for the evidence</summary>

```bash
mesh_debug() { "$1" -n kube-system exec deploy/clustermesh-apiserver -c kvstoremesh -- clustermesh-apiserver kvstoremesh-dbg troubleshoot cluster-b; }
mesh_refused() { mesh_debug ka > "$MESH_DIR/files/trust.txt" 2>&1; grep -q 'certificate signed by unknown authority' "$MESH_DIR/files/trust.txt"; }
mesh_wait 60 "the troubleshoot command names the certificate problem" mesh_refused
cat "$MESH_DIR/files/trust.txt"
for mesh_k in ka kb; do
  echo "$mesh_k CA: $("$mesh_k" -n kube-system get secret cilium-ca -o go-template='{{index .data "ca.crt" | base64decode}}' | openssl x509 -noout -fingerprint -sha256)"
done
```

</details>

Expected results: the troubleshoot output for `cluster-b` reports that the host name resolved, that TCP connected to port 32379, and then `Cannot establish TLS connection ... certificate signed by unknown authority`. The two CA fingerprints differ, although both certificates carry the name `Cilium CA`.

<details>
<summary>Solution notes for Task 1</summary>

The chart generated a CA in each cluster, because neither had a `cilium-ca` Secret to reuse. The troubleshoot output rules out the other layers on the way: the name resolved to the node's address and the TCP connection opened, so the network and the port are fine, and the failure is in the TLS step. Note where the command ran. The agents connect only to their own cluster's `clustermesh-apiserver`; the connection that crosses the boundary belongs to the `kvstoremesh` container, so that is the place to test it.

</details>

### Task 2: Repair the Trust and Prove the Path

Copy cluster-a's CA into cluster-b, run the same Helm command again so that the chart issues cluster-b's certificates from it, and restart the components that hold the old ones.

```bash
ka -n kube-system get secret cilium-ca -o go-template='{"data":{"ca.crt":"{{index .data "ca.crt"}}","ca.key":"{{index .data "ca.key"}}"}}' |
  kb -n kube-system patch secret cilium-ca --type=merge --patch-file /dev/stdin
mesh_cilium b 2
kb -n kube-system rollout restart deployment/clustermesh-apiserver daemonset/cilium
kb -n kube-system rollout status deployment/clustermesh-apiserver --timeout=300s && kb -n kube-system rollout status daemonset/cilium --timeout=300s
mesh_ready() { mesh_state "$1" 2>/dev/null | grep -q '1/1 remote clusters ready'; }
mesh_wait 240 "cluster-a is connected to cluster-b" mesh_ready ka
mesh_wait 240 "cluster-b is connected to cluster-a" mesh_ready kb
mesh_state ka
ka -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg node list
```

Expected results: `secret/cilium-ca patched`, both rollouts finish, both `ready:` lines appear, the status shows `1/1 remote clusters ready` with cluster-b `ready`, and cluster-a's node list contains `cluster-b/...` with an address from `10.20.0.0/24`.

A connected control plane is not yet a working path. Task 3 sends the first request.

### Task 3: Share a Service, Steer It, and Find the Limit

Deploy the same `echo` Service in both clusters. Its Pods answer `/hostname` with their own name, so each answer says which cluster it came from.

```bash
mesh_app() {  # usage: mesh_app <ka|kb> <region> <namespace> <annotation>
  "$1" create namespace "$3" --dry-run=client -o yaml | "$1" apply -f - &&
    "$1" -n "$3" apply -f - <<EOF && "$1" -n "$3" rollout status deployment/"echo-$2" --timeout=300s
apiVersion: apps/v1
kind: Deployment
metadata:
  name: echo-$2
spec:
  selector:
    matchLabels: {app: echo}
  template:
    metadata:
      labels: {app: echo}
    spec:
      containers:
      - name: echo
        image: registry.k8s.io/e2e-test-images/agnhost:2.68.0@sha256:bca0907778bb7505ffc553c3cc7ff58d0d532ba5529797546e080e931b25d062
        args: ["netexec", "--http-port=8080"]
        readinessProbe:
          tcpSocket: {port: 8080}
---
apiVersion: v1
kind: Service
metadata:
  name: echo
  annotations: {$4}
spec:
  selector: {app: echo}
  ports:
  - name: http
    port: 8080
EOF
}
mesh_client() {  # usage: mesh_client <namespace>; a client Pod in cluster-a
  ka -n "$1" run client --image=nicolaka/netshoot:v0.17@sha256:7c6d613e96cbd29bc74f2d1d35035eeb2ec5e7b1cfbbc3277bd697bc3db7b40a \
    --restart=Never --command -- sleep infinity && ka -n "$1" wait --for=condition=Ready pod/client --timeout=300s
}
mesh_ask() {  # usage: mesh_ask <namespace> <n>; count n answers by Deployment and HTTP status
  local i; for ((i = 0; i < $2; i++)); do
    ka -n "$1" exec client -c client -- curl -s --max-time 5 -w ' HTTP %{http_code}\n' "http://echo.$1:8080/hostname" || true
  done | sed -E 's/^(echo-region[12])-[a-z0-9]+-[a-z0-9]+/\1/' | sort | uniq -c | tee "$MESH_DIR/files/answers.txt"
}
mesh_both() { mesh_ask "$1" 20 >/dev/null; grep -q 'echo-region1 HTTP 200' "$MESH_DIR/files/answers.txt" && grep -q 'echo-region2 HTTP 200' "$MESH_DIR/files/answers.txt"; }
mesh_only() { mesh_ask "$1" 10 >/dev/null; [[ $(tr -s ' ' < "$MESH_DIR/files/answers.txt") == " 10 $2" ]]; }
mesh_backends() {  # the backends behind the echo Service's ClusterIP in cluster-a
  local vip; vip=$(ka -n web get service echo -o jsonpath='{.spec.clusterIP}') &&
    ka -n kube-system exec ds/cilium -c cilium-agent -- cilium-dbg service list --clustermesh-affinity |
    awk -v vip="$vip:8080" 'index($0, vip) {on = 1; print; next} on && /^[[:space:]]/ {print; next} {on = 0}'
}
mesh_app ka region1 web '"service.cilium.io/global": "true"'
mesh_app kb region2 web '"service.cilium.io/global": "true"'
mesh_client web
mesh_wait 120 "answers from both clusters" mesh_both web && cat "$MESH_DIR/files/answers.txt"
mesh_backends
ka -n web get endpointslices -l kubernetes.io/service-name=echo
```

Expected results: answers from both `echo-region1` and `echo-region2` (8 and 12 of 20 in one hosted run; the split varies). The service table lists two backends for the Service's ClusterIP, one from `10.10.0.0/24` and one from `10.20.0.0/24`. The EndpointSlice lists only the local one.

Now prefer the local cluster. After that, take the local backend away:

```bash
ka -n web annotate service echo service.cilium.io/affinity=local
mesh_table_only() { local out; out=$(mesh_backends) && [[ $out == *"=> $1."* && $out != *"=> $2."* ]]; }  # usage: mesh_table_only <range that is listed> <range that is not>
mesh_wait 60 "only cluster-a's backend is left in the service table" mesh_table_only 10.10.0 10.20.0
mesh_wait 60 "10 of 10 answers from region1" mesh_only web "echo-region1 HTTP 200"
mesh_backends
```

Expected results: `service/echo annotated`, ten answers from `echo-region1`, and a backend list that now holds the local address only.

```bash
ka -n web scale deployment echo-region1 --replicas=0
mesh_wait 60 "10 of 10 answers from region2 with no local backend" mesh_only web "echo-region2 HTTP 200"
ka -n web wait --for=delete pod -l app=echo --timeout=60s
mesh_wait 60 "only cluster-b's backend is left in the service table" mesh_table_only 10.20.0 10.10.0
mesh_backends
```

Expected results: ten answers from `echo-region2`, and then a backend list that holds cluster-b's address only. The traffic moves first: while the local Pod shuts down, its address can stay in the table for a few seconds although new connections no longer use it. That is the failover this annotation promises.

Now predict the harder case. Bring the local Pod back so that it is Ready but answers **every** request with a 503. Where will ten requests go?

```bash
mesh_break() {  # usage: mesh_break <namespace>; region1's Pod answers every request with 503 and stays Ready
  ka -n "$1" patch deployment echo-region1 --type=json -p '[{"op":"replace","path":"/spec/template/spec/containers/0/args","value":["netexec","--http-port=8080","--http-override=/echo?code=503&msg=region1-failing"]}]' &&
    ka -n "$1" scale deployment echo-region1 --replicas=1 && ka -n "$1" rollout status deployment/echo-region1 --timeout=180s
}
mesh_break web
mesh_wait 60 "10 of 10 answers are region1's 503" mesh_only web "region1-failing HTTP 503" && cat "$MESH_DIR/files/answers.txt"
ka -n web get pods -l app=echo
```

Expected results: `10 region1-failing HTTP 503`, while the Pod shows `1/1 Running`. A healthy copy of the Service is one hop away, and not one request reaches it.

<details>
<summary>Solution notes for Task 3</summary>

Affinity chooses between backends that Kubernetes considers available. Scaling to zero removes the local backend, so the remote one is used. A Pod that passes its readiness probe stays a backend, whatever it answers, because Cilium balances connections here and does not read HTTP status codes. Two repairs exist. Make readiness honest, so that a Pod that cannot serve is not Ready, or put something in the path that watches the answers. Task 7 does the second.

</details>

### Task 4: Export a Service with the MCS API

`orders` will exist in cluster-b only. Look at how the installation prepared cluster-a's DNS, then create the Service and export it.

```bash
ka -n kube-system get configmap coredns -o jsonpath='{.data.Corefile}' | grep -B1 -A6 'kubernetes '
kb -n web create deployment orders --image=registry.k8s.io/e2e-test-images/agnhost:2.68.0@sha256:bca0907778bb7505ffc553c3cc7ff58d0d532ba5529797546e080e931b25d062 -- /agnhost netexec --http-port=8080
kb -n web expose deployment orders --port=8080
kb -n web rollout status deployment/orders --timeout=180s
ka -n web exec client -- dig orders.web.svc.clusterset.local | grep 'status:'
kb apply -f - <<'EOF'
apiVersion: multicluster.x-k8s.io/v1beta1
kind: ServiceExport
metadata:
  name: orders
  namespace: web
EOF
```

Before the export, the name answers `NXDOMAIN`. Now find the import in cluster-a, resolve the shared name, and prove which cluster answers.

<details>
<summary>Commands for the evidence</summary>

```bash
mesh_imported() { [[ $(ka -n web get serviceimport orders -o jsonpath='{.spec.ips[0]}' 2>/dev/null) == 10.110.* ]]; }
mesh_dns_all() {  # every CoreDNS Pod in cluster-a returns one and the same address from cluster-a's Service range
  local ip answers='' same='^(10\.110\.[0-9]+\.[0-9]+) (\1 )*$'
  for ip in $(ka -n kube-system get pods -l k8s-app=kube-dns -o jsonpath='{.items[*].status.podIP}'); do
    answers+="$(ka -n web exec client -- dig +short "@$ip" orders.web.svc.clusterset.local) "
  done
  [[ $answers =~ $same ]]
}
mesh_orders() { MESH_ANSWER=$(ka -n web exec client -- curl -s --max-time 5 http://orders.web.svc.clusterset.local:8080/hostname) && [[ $MESH_ANSWER == orders-* ]]; }
mesh_wait 120 "ServiceImport web/orders has an address in cluster-a" mesh_imported
kb -n web wait --for=condition=Ready serviceexport/orders --timeout=60s
kb -n web get serviceexport orders -o jsonpath='{range .status.conditions[*]}{.type}={.status} {.reason}{"\n"}{end}'
ka -n web get serviceimport orders -o wide
ka -n web get services
mesh_wait 120 "every CoreDNS Pod in cluster-a resolves the shared name" mesh_dns_all
ka -n web exec client -- dig +noall +answer orders.web.svc.clusterset.local
mesh_wait 60 "an answer through the shared name" mesh_orders
echo "answered by $MESH_ANSWER" && kb -n web get pod "$MESH_ANSWER" -o wide
```

</details>

Expected results: the CoreDNS configuration has `kubernetes cluster.local clusterset.local ...` with the line `multicluster clusterset.local`, which the installation added. The export reports `Valid=True`, `Ready=True` and `Conflict=False`. The import appears within seconds with an address from `10.110.0.0/16`, and `get services` shows a Service named `derived-...` with that same address and no Service named `orders`. Every CoreDNS Pod returns the address, and the answer comes from an `orders-...` Pod that exists in cluster-b.

Withdraw the export and watch the consumer lose it:

```bash
kb -n web delete serviceexport orders
mesh_gone() { [[ $(ka -n web get serviceimport orders 2>&1) == *NotFound* && $(ka -n web exec client -- dig orders.web.svc.clusterset.local) == *'status: NXDOMAIN'* ]]; }
mesh_wait 120 "the import is gone and the name answers NXDOMAIN" mesh_gone
```

Expected results: `serviceexport.multicluster.x-k8s.io "orders" deleted`, then the `ready:` line. `orders` itself still runs in cluster-b.

<details>
<summary>Solution notes for Task 4</summary>

Cilium created a Service named `derived-...` in cluster-a to carry the import, and the shared name resolves to **that** Service's ClusterIP, from cluster-a's own range. The proof that the request crossed is the Pod name: it exists in cluster-b and not in cluster-a. The import arrived only because the `web` namespace exists in cluster-a. The per-replica DNS check is a habit worth keeping: after a CoreDNS change, one replica can answer while another still runs the old configuration, and a single lucky `dig` hides it.

</details>

### Task 5: Find a Path MTU Black Hole

Measure the healthy path first. The client's route has an MTU; `ping -s` sets the payload, and 28 bytes of headers come on top.

```bash
MESH_POD_B=$(kb -n web get pods -l app=echo -o jsonpath='{.items[0].status.podIP}') && echo "Pod in cluster-b: $MESH_POD_B"
MESH_MTU=$(ka -n web exec client -- ip route get "$MESH_POD_B" | sed -n 's/.* mtu \([0-9]*\).*/\1/p' | head -1) && echo "route MTU: ${MESH_MTU:?no MTU on the route}"
mesh_ping() { ka -n web exec client -- ping -c 3 -W 2 -M do -s "$1" "$MESH_POD_B"; }  # usage: mesh_ping <payload bytes>
mesh_ping $((MESH_MTU - 28))
mesh_ping $((MESH_MTU - 27)) || echo "refused by the sender, as expected"
```

Now shrink the link into cluster-b, as a changed VPN or a misconfigured switch would, and test again. Which of the three pings below fails, and will it fail in the same way as the oversized one above?

```bash
docker exec "$MESH_B-control-plane" ip link set eth0 mtu 1400
mesh_lost() { local out; out=$(mesh_ping $((MESH_MTU - 28)) 2>&1); [[ $out == *'100% packet loss'* && $out != *[Mm]'essage too l'* ]]; }
mesh_wait 60 "full-size packets disappear without an error" mesh_lost
mesh_ping 56
mesh_ping 1322
mesh_ping $((MESH_MTU - 28)) || echo "no answer and no error message"
```

Expected results, in order: the route MTU is 1450, 50 bytes below the node's 1500 for the VXLAN headers. The first ping (`1422(1450) bytes of data`) is answered. The second, one byte larger, is refused at once with `Message too large`. After the change, the 56-byte and 1322-byte pings are answered, and the 1422-byte ping that worked a minute ago shows `100% packet loss` with no error line.

Repair it, and confirm the repair with the size that failed:

```bash
docker exec "$MESH_B-control-plane" ip link set eth0 mtu 1500
mesh_full() { mesh_ping $((MESH_MTU - 28)) >/dev/null; }
mesh_wait 60 "full-size packets cross again" mesh_full
mesh_linked() { ka -n kube-system exec deploy/clustermesh-apiserver -c kvstoremesh -- clustermesh-apiserver kvstoremesh-dbg troubleshoot cluster-b 2>&1 | grep -q 'Etcd connection successfully established'; }
mesh_wait 120 "cluster-a can open a new connection to cluster-b's control plane" mesh_linked
```

Expected results: both `ready:` lines.

### Task 6: Build an Istio Mesh Across Two Networks

The clusters keep Cilium as their network plugin. Istio is told that they are two separate networks, so it ignores the direct path that Cluster Mesh provides and sends cross-cluster traffic through gateways.

First give each cluster a small range of load balancer addresses from kind's Docker network. [MetalLB](/platform/toolkits/infrastructure-networking/networking/module-5.4-metallb/) is lab scaffolding here. Every kind cluster on this machine shares that network, so stop first if another lab's cluster runs MetalLB with addresses that end in `.253.200` to `.253.219`.

```bash
mesh_verified=
curl -fsSLo "$MESH_DIR/files/metallb.yaml" https://raw.githubusercontent.com/metallb/metallb/v0.16.2/config/manifests/metallb-native.yaml &&
  echo "e5f7c268f114c446dc60aaad71b7cabf861f637743e033e354d7d48592807c6d  $MESH_DIR/files/metallb.yaml" | sha256sum -c - && mesh_verified=yes
mesh_metallb() {  # usage: mesh_metallb <ka|kb>
  "$1" apply -f "$MESH_DIR/files/metallb.yaml" >/dev/null && "$1" -n metallb-system rollout status deployment/controller --timeout=300s &&
    "$1" -n metallb-system rollout status daemonset/speaker --timeout=300s
}
mesh_pool() {  # usage: mesh_pool <ka|kb> <first> <last>
  "$1" apply -f - <<EOF
apiVersion: metallb.io/v1beta1
kind: IPAddressPool
metadata: {name: lab, namespace: metallb-system}
spec:
  addresses: ["$MESH_PREFIX.253.$2-$MESH_PREFIX.253.$3"]
---
apiVersion: metallb.io/v1beta1
kind: L2Advertisement
metadata: {name: lab, namespace: metallb-system}
EOF
}
[[ $mesh_verified == yes ]] && mesh_metallb ka && mesh_metallb kb
[[ $mesh_verified == yes ]] && mesh_wait 120 "address pool in cluster-a" mesh_pool ka 200 209 &&
  mesh_wait 120 "address pool in cluster-b" mesh_pool kb 210 219
```

Then install Istio. The Makefile in the release creates one root certificate and an intermediate for each cluster; the `cacerts` Secret must exist before `istiod` starts, or `istiod` creates its own root.

```bash
mesh_verified=
curl -fsSLo "$MESH_DIR/files/istio.tar.gz" https://github.com/istio/istio/releases/download/1.32.2/istio-1.32.2-linux-amd64.tar.gz &&
  echo "a9aedb1cc3ba5fb70bad60cc18799711ef3d7f51ddd1ab4c89b7c15cc375ff11  $MESH_DIR/files/istio.tar.gz" | sha256sum -c - &&
  tar -xzf "$MESH_DIR/files/istio.tar.gz" -C "$MESH_DIR/files" && MESH_ISTIO=$MESH_DIR/files/istio-1.32.2 && mesh_verified=yes
[[ $mesh_verified == yes ]] && mkdir -p "$MESH_DIR/files/certs" && make -C "$MESH_DIR/files/certs" -f "$MESH_ISTIO/tools/certs/Makefile.selfsigned.mk" root-ca cluster-a-cacerts cluster-b-cacerts >/dev/null &&
  ls "$MESH_DIR/files/certs/cluster-a"
mesh_ctl() { "$MESH_ISTIO/bin/istioctl" --kubeconfig "$MESH_DIR/$1.kubeconfig" "${@:2}"; }  # usage: mesh_ctl <a|b> <istioctl arguments...>
mesh_istio() {  # usage: mesh_istio <a|b> <network>
  local k="k$1" certs="$MESH_DIR/files/certs/cluster-$1"
  [[ $mesh_verified == yes ]] || { echo "Istio was not downloaded and verified; run the start of this block again." >&2; return 1; }
  "$k" create namespace istio-system --dry-run=client -o yaml | "$k" apply -f - &&
    "$k" label namespace istio-system topology.istio.io/network="$2" --overwrite &&
    "$k" -n istio-system create secret generic cacerts --dry-run=client -o yaml --from-file="$certs/ca-cert.pem" --from-file="$certs/ca-key.pem" \
      --from-file="$certs/root-cert.pem" --from-file="$certs/cert-chain.pem" | "$k" apply -f - &&
    cat > "$MESH_DIR/files/istio-$1.yaml" <<EOF &&
apiVersion: install.istio.io/v1alpha1
kind: IstioOperator
spec:
  profile: minimal
  values:
    global:
      meshID: mesh1
      multiCluster:
        clusterName: cluster-$1
      network: $2
EOF
    mesh_ctl "$1" install -y -f "$MESH_DIR/files/istio-$1.yaml" &&
    "$MESH_ISTIO/samples/multicluster/gen-eastwest-gateway.sh" --network "$2" | mesh_ctl "$1" install -y -f - &&
    "$k" -n istio-system apply -f "$MESH_ISTIO/samples/multicluster/expose-services.yaml"
}
mesh_istio a network1
mesh_istio b network2
mesh_gateway() { [[ -n $("$1" -n istio-system get service istio-eastwestgateway -o jsonpath='{.status.loadBalancer.ingress[0].ip}') ]]; }
mesh_wait 180 "east-west gateway address in cluster-a" mesh_gateway ka
mesh_wait 180 "east-west gateway address in cluster-b" mesh_gateway kb
diff <(ka -n istio-system get secret cacerts -o jsonpath='{.data.root-cert\.pem}') <(kb -n istio-system get secret cacerts -o jsonpath='{.data.root-cert\.pem}') && echo "both clusters share one root certificate"
```

Now let each control plane read the other cluster, and deploy the same workload into a namespace with sidecar injection:

```bash
mesh_ctl a create-remote-secret --name=cluster-a > "$MESH_DIR/files/secret-a.yaml" && kb apply -f "$MESH_DIR/files/secret-a.yaml"
mesh_ctl b create-remote-secret --name=cluster-b > "$MESH_DIR/files/secret-b.yaml" && ka apply -f "$MESH_DIR/files/secret-b.yaml"
mesh_synced() { mesh_ctl "$1" remote-clusters | grep -E "^cluster-$2 .*synced"; }  # usage: mesh_synced <reader> <other>
mesh_wait 120 "cluster-a's istiod has read cluster-b" mesh_synced a b
mesh_wait 120 "cluster-b's istiod has read cluster-a" mesh_synced b a
mesh_inject() { "$1" create namespace sample --dry-run=client -o yaml | "$1" apply -f - && "$1" label namespace sample istio-injection=enabled --overwrite; }
mesh_inject ka && mesh_inject kb
mesh_app ka region1 sample ''
mesh_app kb region2 sample ''
mesh_client sample
mesh_endpoints() { mesh_ctl a proxy-config endpoints client.sample --cluster 'outbound|8080||echo.sample.svc.cluster.local'; }
mesh_two() { local out; out=$(mesh_endpoints) && grep -qE '^10\.10\.[0-9.]+:8080 +HEALTHY' <<<"$out" && grep -qE ':15443 +HEALTHY' <<<"$out"; }
mesh_wait 180 "the client's sidecar has both endpoints" mesh_two
mesh_endpoints
mesh_wait 180 "answers from both clusters" mesh_both sample && cat "$MESH_DIR/files/answers.txt"
```

Expected results: two `OK` lines from `sha256sum`; both gateways get an address from their pool; `both clusters share one root certificate`; each control plane lists the other cluster as `synced`. The client's sidecar lists two endpoints, a local Pod address on port 8080 and cluster-b's gateway address on port 15443, both `HEALTHY` and `OK`. The answers come from both regions (10 and 10 of 20 in one hosted run).

<details>
<summary>Solution notes for Task 6</summary>

Cluster-b's Pod address, which cluster-a could reach directly in Task 3, does not appear in the list. Istio saw that the endpoint belongs to `network2` and put that network's gateway in its place. If you see a `10.20.0.x` address here instead, Istio did not know the networks apart: check the namespace label and the `network` value. The region labels have no effect yet, because no `DestinationRule` turns on outlier detection for this Service.

</details>

### Task 7: Make Traffic Leave the Failing Region

Apply the rule from Istio's locality failover task, which prefers the client's region and names `region2` as its fallback. Only the ejection time is longer here, so that you can still read the result. Then break `region1` in the same way as in Task 3.

```bash
ka -n sample apply -f - <<'EOF'
apiVersion: networking.istio.io/v1
kind: DestinationRule
metadata:
  name: echo
spec:
  host: echo.sample.svc.cluster.local
  trafficPolicy:
    connectionPool:
      http:
        maxRequestsPerConnection: 1
    loadBalancer:
      simple: ROUND_ROBIN
      localityLbSetting:
        enabled: true
        failover:
        - from: region1
          to: region2
    outlierDetection:
      consecutive5xxErrors: 1
      interval: 1s
      baseEjectionTime: 3m
EOF
mesh_wait 120 "10 of 10 answers from region1" mesh_only sample "echo-region1 HTTP 200"
mesh_break sample
mesh_wait 60 "10 of 10 answers are region1's 503" mesh_only sample "region1-failing HTTP 503"
sleep 10
mesh_ask sample 10
mesh_endpoints
```

Expected results: ten answers from `echo-region1` while it is healthy. After the break, ten answers are `region1-failing HTTP 503`, and ten seconds later, long after the one-second detection interval, they still are. Both endpoints show `HEALTHY` and `OK`.

The rule has outlier detection, one error is enough to trigger it, and the healthy region is in the list. Find the reason in the `DestinationRule` reference or in the section on locality failover above, write the patch yourself, and then compare.

<details>
<summary>Solution</summary>

```bash
ka -n sample patch destinationrule echo --type=merge -p '{"spec":{"trafficPolicy":{"outlierDetection":{"maxEjectionPercent":100}}}}'
mesh_wait 120 "10 of 10 answers from region2" mesh_only sample "echo-region2 HTTP 200" && cat "$MESH_DIR/files/answers.txt"
mesh_endpoints
ka -n sample get pods -l app=echo
```

Expected results: `destinationrule.networking.istio.io/echo patched`, then `10 echo-region2 HTTP 200`. The endpoint list shows the `region1` Pod address with `STATUS` `HEALTHY` and `OUTLIER CHECK` `FAILED` and the gateway address with `OK`. The `region1` Pod is still `2/2 Running`: Kubernetes never noticed.

`maxEjectionPercent` defaults to 10%. With two endpoints, ejecting one would be 50%, so Envoy detected the errors and was not allowed to act. The first request or two after the patch can still get a 503, because an endpoint has to fail once to be ejected. After `baseEjectionTime` the Pod returns to the pool, fails again and is ejected for longer.

</details>

### Success Criteria

- [ ] Showed that two healthy Cilium installations refused each other, named the failing step from the troubleshoot output, and repaired it with a shared CA.
- [ ] Received answers from both clusters through one global Service, steered them with affinity, and explained why a Ready Pod that returns 503 kept all the traffic.
- [ ] Exported `orders`, resolved its `clusterset.local` name on every CoreDNS Pod, proved which cluster answered, and withdrew the export.
- [ ] Told a sender that refuses an oversized packet from a path that drops it in silence, and confirmed the repair with the size that failed.
- [ ] Listed a local Pod address and a remote gateway address in one client's endpoints, and received answers from both regions.
- [ ] Explained why the failover rule did not fire, fixed it, and showed the ejected endpoint.

### Cleanup

Remove only what Setup created: this run's two kind clusters and its private directory. The function refuses to run unless the names and the directory belong together, and unless Docker still answers from the daemon that Setup recorded, because `kind delete cluster` reports success on a daemon that never had the cluster. It confirms that both clusters are gone before it removes the directory.

```bash
mesh_cleanup() {
  local clusters daemon recorded extra
  [[ ${MESH_CREATED:-} == true && -n ${MESH_NAME:-} && -d ${MESH_DIR:-} && -n ${MESH_DOCKER_ID:-} ]] || {
    echo 'This session did not create lab clusters; nothing removed.' >&2; return 1;
  }
  if [[ ! $MESH_DIR =~ ^/tmp/ckne-mesh\.[[:alnum:]]{8}$ ||
    $MESH_NAME != "ckne-mesh-$(printf %s "${MESH_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$MESH_DIR and $MESH_NAME are not a run directory and a name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$MESH_DIR/docker-id") || [[ -z $recorded || $recorded != "$MESH_DOCKER_ID" ]]; then
    echo "The daemon record $MESH_DIR/docker-id is missing or differs from MESH_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run mesh_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$MESH_NAME-a" --kubeconfig "$MESH_DIR/kind.kubeconfig" || return
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$MESH_NAME-b" --kubeconfig "$MESH_DIR/kind.kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $MESH_DIR until the deletion is confirmed." >&2; return 1
  fi
  if grep -qxE -- "$MESH_NAME-[ab]" <<<"$clusters"; then
    echo "kind still lists a cluster of $MESH_NAME; run mesh_cleanup again." >&2; return 1
  fi
  rm -rf -- "$MESH_DIR/cache" "$MESH_DIR/helm" "$MESH_DIR/files" && rm -f -- "$MESH_DIR/kind.kubeconfig" "$MESH_DIR/a.kubeconfig" "$MESH_DIR/b.kubeconfig" && if ! extra=$(find "$MESH_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "The clusters are gone, but $MESH_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$MESH_DIR/docker-id" && rmdir -- "$MESH_DIR" || { printf '%s\n' "$recorded" > "$MESH_DIR/docker-id"; false; } || return
  echo "Removed both clusters of $MESH_NAME and $MESH_DIR."
  unset "${!MESH_@}" "${!mesh_@}"
  unset -f ka kb $(compgen -A function mesh_)
}
if ! mesh_cleanup; then
  echo "mesh_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2; false
fi
```

Expected: kind prints `Deleting cluster` twice, then the `Removed both clusters ...` line. Nothing cleans up automatically if you close the terminal. If you lose the Bash session, open a new one and paste the `MESH_DIR=...`, `MESH_NAME=...` and `MESH_DOCKER_ID=$(<"$MESH_DIR/docker-id")` lines that Setup printed, in that order; the last one reads the daemon ID from the run's own record. Then set `MESH_CREATED=true` and run the Cleanup block. Do this only for a run directory you know this exercise created. If kind reports `failed to update kubeconfig`, remove `"$MESH_DIR/kind.kubeconfig.lock"` and run the Cleanup block again.

---

## Sources

All sources were checked on 2026-12-22. Lab observations come from hosted runs of this module's lab through the repository's lab harness; the proof, `scripts/labs/proofs/ckne-2.3-cross-cluster-discovery.json`, checks the stated results on every run.

- [CNCF CKNE curriculum](https://github.com/cncf/curriculum/blob/main/ckne/README.md) — Advanced Traffic Management at 20% and its four competencies.
- [LF Important Instructions: CKNE](https://docs.linuxfoundation.org/tc-docs/certification/important-instructions-ckne) — the exam environment's Kubernetes version (recorded in `docs/pins/kubernetes.yaml`) and the list of featured tools. [LF Certification Resources Allowed, CKNE section](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed#certified-kubernetes-network-engineer-ckne) — the Cilium and Istio documentation among the allowed sites.
- [Cilium: Setting up Cluster Mesh](https://docs.cilium.io/en/stable/network/clustermesh/setup/) — the addressing and version requirements, cluster name and ID rules, restarting workloads after a change, the 255-cluster default, certificates and the shared `cilium-ca`, the Helm values, the service types and the CLI alternative.
- [Cilium: Cluster Mesh introduction](https://docs.cilium.io/en/stable/network/clustermesh/intro/) — the `clustermesh-apiserver` containers, direct Pod-to-Pod forwarding without a gateway, and the single trust domain.
- [Cilium: Global Services](https://docs.cilium.io/en/stable/network/clustermesh/global-services/) — same name and namespace, the `global` and `shared` annotations and their flow chart, EndpointSlice synchronization as an opt-in beta feature and its default for headless Services, `cacheTTL`, and the NodePort and host-network limits without kube-proxy replacement. [Service Affinity](https://docs.cilium.io/en/stable/network/clustermesh/affinity/) — `none`, `local` and `remote`, and `cilium-dbg service list --clustermesh-affinity`.
- [Cilium: Multi-Cluster Services API](https://docs.cilium.io/en/stable/network/clustermesh/mcsapi/) — `clustermesh.mcsapi.enabled`, the CoreDNS 1.12.2 minimum, automatic CoreDNS configuration, the derived Service, and export only to clusters where the namespace is present. <!-- exam-version-literal: example 1.12 -->
- [Cilium: Cluster Mesh troubleshooting](https://docs.cilium.io/en/stable/operations/troubleshooting/#cluster-mesh-troubleshooting) — the `troubleshoot` commands and which connection each one tests. [System requirements](https://docs.cilium.io/en/stable/operations/system_requirements/) — UDP 8472 for VXLAN. [Routing](https://docs.cilium.io/en/stable/network/concepts/routing/) — 50 bytes of VXLAN overhead per packet.
- [Cilium Helm chart values, v1.20.6](https://github.com/cilium/cilium/blob/v1.20.6/install/kubernetes/cilium/values.yaml) — the defaults for `clustermesh`, namespaces global by default and the `clustermesh.cilium.io/global` annotation, node port 32379, the `helm` certificate method and `MTU`. [Agent source, v1.20.6, `selectbackends.go`](https://github.com/cilium/cilium/blob/v1.20.6/pkg/clustermesh/selectbackends.go) — `local` affinity includes remote backends only when no healthy local backend is active, and local backends that are terminating stay in the list. [Datapath source, v1.20.6, `encap.h`](https://github.com/cilium/cilium/blob/v1.20.6/bpf/lib/encap.h) — the tunnel key is set without a don't-fragment flag. <!-- exam-version-literal: example 1.20 --> [Chart template for the CA](https://github.com/cilium/cilium/blob/v1.20.6/install/kubernetes/cilium/templates/_helpers.tpl) — the chart reuses an existing `cilium-ca` Secret and otherwise generates a CA. [Cluster-pool IPAM](https://docs.cilium.io/en/stable/network/concepts/ipam/cluster-pool/) — `10.0.0.0/8` as the default Pod range.
- [Cilium: Integration with Istio](https://docs.cilium.io/en/stable/network/servicemesh/istio/) — keeping kube-proxy as the recommended setup with Istio, and the settings needed without it.
- [KEP-1645: Multi-Cluster Services API](https://github.com/kubernetes/enhancements/blob/master/keps/sig-multicluster/1645-multi-cluster-services-api/README.md) — clusterset, namespace sameness, `ServiceExport` and `ServiceImport`, the `clusterset.local` name and the unchanged `cluster.local` zone, the clusterset IP, and conflict resolution by the oldest export. [Submariner: Service Discovery](https://submariner.io/getting-started/architecture/service-discovery/) — Lighthouse, its DNS server and the CoreDNS forward; its [user guide](https://submariner.io/operations/usage/) documents the per-cluster name.
- [Istio: Install Multi-Primary on different networks](https://istio.io/latest/docs/setup/install/multicluster/multi-primary_multi-network/) — the installation values, the network label, the east-west gateway, the warning about Layer 7 load balancers, exposing services and remote secrets. [Before you begin](https://istio.io/latest/docs/setup/install/multicluster/before-you-begin/) — API server access and the shared root with per-cluster intermediates. [Deployment models](https://istio.io/latest/docs/ops/deployment/deployment-models/) — networks, and overlapping addresses across networks.
- [Istio: Troubleshooting Multicluster](https://istio.io/latest/docs/ops/diagnostic-tools/multicluster/) — individually generated roots by default, the `cacerts` comparison, and reading `proxy-config endpoint` output. [Istio source, 1.32.2, `ep_filters.go`](https://github.com/istio/istio/blob/1.32.2/pilot/pkg/xds/endpoints/ep_filters.go) — remote endpoints replaced by a weighted gateway endpoint, remote Pod IPs used when no gateway is known, and remote endpoints without mTLS left out. [`secretcontroller.go`](https://github.com/istio/istio/blob/1.32.2/pkg/kube/multicluster/secretcontroller.go) — a remote secret with the local cluster's own name is ignored. [`loadbalancer.go`](https://github.com/istio/istio/blob/1.32.2/pilot/pkg/networking/core/loadbalancer/loadbalancer.go) — the `failover` target ranks before other regions, which stay in the list. <!-- exam-version-literal: example 1.32 -->
- [Istio: Locality Load Balancing](https://istio.io/latest/docs/tasks/traffic-management/locality-load-balancing/) and its [failover task](https://istio.io/latest/docs/tasks/traffic-management/locality-load-balancing/failover/) — the node labels, the need for outlier detection, and the rule without `maxEjectionPercent`. [DestinationRule reference](https://istio.io/latest/docs/reference/config/networking/destination-rule/) — `failover` has no effect without outlier detection, and the 10% default. [Envoy source, release v1.40, `outlier_detection_impl.cc`](https://github.com/envoyproxy/envoy/blob/release/v1.40/source/common/upstream/outlier_detection_impl.cc) — the ejection test counts the endpoint being ejected, and `always_eject_one_host` is off by default. [Envoy: Priority levels](https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/upstream/load_balancing/priority) — the 1.4 overprovisioning factor and the share of traffic each priority level keeps. [Istio: Locality weighted distribution](https://istio.io/latest/docs/tasks/traffic-management/locality-load-balancing/distribute/) — `distribute` and its need for outlier detection. <!-- exam-version-literal: example 1.40 -->
- [Istio: Supported releases](https://istio.io/latest/docs/releases/supported-releases/) and [Cilium Kubernetes compatibility, v1.20 docs](https://docs.cilium.io/en/v1.20/network/kubernetes/compatibility/) — the tested Kubernetes versions for the snapshot. <!-- exam-version-literal: example 1.20 -->
- [Linux kernel: IP sysctl](https://www.kernel.org/doc/html/latest/networking/ip-sysctl.html) — `rp_filter` strict and loose modes and asymmetric routing. [RFC 1191: Path MTU Discovery](https://www.rfc-editor.org/rfc/rfc1191) — the router's "fragmentation needed" answer and the sender's reaction.
- [kind: Known issues](https://kind.sigs.k8s.io/docs/user/known-issues/) — container networks not reachable on Docker Desktop, and inotify limits. [Docker: Rootless mode troubleshooting](https://docs.docker.com/engine/security/rootless/troubleshoot/) — container addresses that the machine cannot reach in rootless mode.
- [`agnhost` netexec, Kubernetes v1.37.0 source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/test/images/agnhost/netexec/netexec.go) — `/hostname`, and `--http-override`, which makes every request answer as the given path. <!-- exam-version-literal: example 1.37 -->
- [KubeDojo: CKNE lab feasibility report](https://github.com/kube-dojo/kube-dojo.github.io/blob/main/docs/content-upgrade/ckne/lab-feasibility-2.3-3.1.md) — the recorded Submariner run in which the clusterset name resolved to the exporting cluster's ClusterIP.
- [`docs/pins/kubernetes.yaml`](https://github.com/kube-dojo/kube-dojo.github.io/blob/main/docs/pins/kubernetes.yaml) — the kind node image digest.

## Next Module

[Module 3.1: Network Policies, Gateway TLS, Encryption & Pod AuthN/AuthZ](/k8s/ckne/part3-security-observability-mock/module-3.1-gateway-tls-encryption-and-pod-authn-authz/) opens Part 3 and turns from where traffic goes to who may send it: network policies, certificates for gateways, encryption between nodes and workloads, and authorization.
