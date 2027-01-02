---
revision_pending: false
title: "Module 5.5: Network Troubleshooting"
slug: k8s/cka/part5-troubleshooting/module-5.5-networking
sidebar:
  order: 6
lab:
  id: cka-5.5-networking
  url: https://killercoda.com/kubedojo/scenario/cka-5.5-networking
  duration: "50-60 min"
  difficulty: advanced
  environment: kubernetes
---

> **Complexity**: `[COMPLEX]` — Multiple layers to debug
>
> **Time to Complete**: 50–60 minutes
>
> **Prerequisites**: Module 5.1 (Methodology), Modules 3.1–3.7 (Services & Networking)
>
> **Exam environment**: The CKA exam runs Kubernetes {{exam-version cka}}. Verified against the Kubernetes 1.37 documentation, release notes, and `v1.37.0` source on 2027-01-02; the hands-on lab uses a Kubernetes 1.37 `kind` node image. <!-- exam-version-literal: example 1.37 -->

---

## What You'll Be Able to Do

After this module, you will be able to:
- **Diagnose** pod-to-pod, pod-to-service, and external-to-service connectivity failures with layer-by-layer evidence instead of guesswork
- **Trace** a request through pod IP routing, DNS, Service virtual IPs, EndpointSlices, `kube-proxy` rules, and the CNI data plane
- **Fix** NetworkPolicy, DNS, selector, readiness, and port-mapping faults that break otherwise healthy workloads
- **Evaluate** whether a failure belongs to the application, Kubernetes Service plumbing, cluster DNS, CNI routing, or external infrastructure
- **Implement** repeatable network-debugging drills with `kubectl`, `wget`, `nslookup`, `ss`, `tcpdump`, and ephemeral debug containers

---

## Why This Module Matters

Picture an ordinary production outage: after a rollout, checkout Pods are running, database Pods are running, and the database Service exists, yet checkout requests time out. One engineer edits the Service, another restarts CoreDNS, and a third deletes a NetworkPolicy because each guess sounds plausible. The symptoms keep shifting because nobody proved which network layer failed first.

Kubernetes networking feels difficult because a single request crosses several invisible boundaries: the source Pod's resolver, cluster DNS, Service virtual-IP translation, endpoint selection, the Container Network Interface (CNI) data plane between nodes, NetworkPolicies on both ends, and any external load balancer or firewall. Think of the cluster as a road system: Pods are houses with unique addresses, DNS is the address book, Services are well-known intersections that forward traffic to a group of houses, NetworkPolicies are checkpoints that decide which traffic may pass, and the CNI plugin builds the roads between nodes. When traffic stops moving, check one checkpoint at a time instead of rebuilding every road at once.

This module builds that habit for the [CNCF CKA](https://www.cncf.io/training/certification/cka/) troubleshooting domain and for day-to-day cluster operations: start from the failing source Pod, prove name lookup, prove direct IP reachability, prove Service-to-endpoint wiring, prove policy intent, and only then move down to CNI or out to external infrastructure.

## The Layered Model and First Triage

In the [Kubernetes networking model](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/), every Pod receives its own IP address and can reach every other Pod without application-level port mapping or NAT (except `hostNetwork: true` Pods, which share their node's network namespace). That flat model keeps workloads portable across nodes, but very different breaks can look identical to a client. A timeout from `wget` can mean a NetworkPolicy dropped packets, a CNI route broke, a `Local` traffic policy dropped traffic on a node without a local backend, or an external firewall blocked the return path.

Lower layers are prerequisites for higher ones, so troubleshoot bottom-up and prove one boundary before editing anything.

```mermaid
flowchart TD
    L4["<b>Layer 4: External Access</b><br>Ingress / LoadBalancer / NodePort"]
    L3["<b>Layer 3: Service Network</b><br>ClusterIP Services (virtual IPs via kube-proxy)"]
    L2["<b>Layer 2: DNS</b><br>CoreDNS (service.namespace.svc.cluster.local)"]
    L1["<b>Layer 1: Pod Network</b><br>CNI Plugin (pod-to-pod, cross-node)"]

    L4 --> L3
    L3 --> L2
    L2 --> L1

    style L4 fill:#f9f9f9,stroke:#333,stroke-width:1px,color:#111
    style L3 fill:#f9f9f9,stroke:#333,stroke-width:1px,color:#111
    style L2 fill:#f9f9f9,stroke:#333,stroke-width:1px,color:#111
    style L1 fill:#f9f9f9,stroke:#333,stroke-width:1px,color:#111

    Note["Troubleshoot bottom-up: Pod -> DNS -> Service -> External"]
```

Start every investigation with one concrete fault statement naming the source Pod, destination name or IP, namespace, port, and exact error text. "Service is down" hides the clues; "Pod `frontend-abc` in namespace `shop` times out calling `http://orders.shop.svc.cluster.local:8080`, while DNS resolves the name" already eliminates half the stack. Keep the exact error text in front of you:
- **DNS `NXDOMAIN` or DNS timeout:** name resolution failed before any application packet left.
- **TCP timeout:** packets are being dropped silently (NetworkPolicy, missing route, firewall, or a `Local` traffic policy with no local backend).
- **TCP `Connection refused`:** something actively rejected the port (no process listening on the backend port, or `kube-proxy`'s no-endpoints `REJECT` rule).
- **HTTP `502` / `503` / `504`:** TCP reached an application, proxy, or Ingress component; read that component's logs next.

**Pause and predict:** If `nslookup web.network-lab.svc.cluster.local` returns a ClusterIP, and `wget http://web.network-lab.svc.cluster.local` returns `Connection refused`, which layer did you prove, and which layer should you check next?

<details>
<summary>Check your prediction</summary>

The successful `nslookup` proves DNS resolution for that FQDN; it does not prove Service routing or the backend listener. `Connection refused` is an active rejection: either no process listens on the Pod's `targetPort`, or the Service has zero usable endpoints and `kube-proxy` in `iptables` mode installed a `REJECT` rule ([`pkg/proxy/iptables/proxier.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go#L888-L898)). Check the Service's EndpointSlices, `targetPort`, and container listener next instead of restarting CoreDNS. <!-- exam-version-literal: example 1.37 -->

</details>

### Choosing Where to Test

Always test from the failing source Pod when possible. Testing from your workstation, a node, or a Pod in another namespace changes `/etc/resolv.conf`, source IP, and NetworkPolicy matching.

Minimal and distroless container images often omit `wget`, `curl`, `nslookup`, `ss`, or `tcpdump`. When the failing container lacks those tools, you have two choices:
1. **Attach an ephemeral debug container** with [`kubectl debug`](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/#ephemeral-container) so the tools share the failing Pod's exact network namespace, IP, and NetworkPolicy identity.
2. **Run a separate debug Pod** (such as `nicolaka/netshoot`, `busybox`, or the `dnsutils` Pod from [Debugging DNS Resolution](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/#create-a-simple-pod-to-use-as-a-test-environment)).

```bash
# Preview a throwaway debug Pod manifest (drop --dry-run=client -o yaml and add --rm -it to open a shell):
kubectl run DEBUG_POD --image=nicolaka/netshoot:v0.17 --restart=Never --dry-run=client -o yaml -- bash
kubectl run DEBUG_POD --image=busybox:1.36 --restart=Never --dry-run=client -o yaml -- sh
```

Remember that a separate debug Pod has its own labels and namespace, so NetworkPolicies may treat it differently from the failing workload. Before giving a debug Pod the same labels as a real workload to mimic policy rules, check that those labels do not match any live Service or ReplicaSet selector, or the debug Pod could receive production traffic or be adopted by a ReplicaSet ([ReplicaSet — Non-Template Pod acquisitions](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/#non-template-pod-acquisitions)).

| Observation | Layer Proven | Next Useful Check |
|-------------|--------------|-------------------|
| Pod cannot resolve any cluster Service name | None above DNS | `/etc/resolv.conf`, CoreDNS Pods, `kube-dns` EndpointSlices, DNS egress policy |
| DNS resolves, Service has no usable endpoints | DNS | Service selector, Pod labels, readiness probes, EndpointSlice YAML |
| Direct Pod IP answers, Service ClusterIP fails | Pod network and listener | Service `port`/`targetPort`, EndpointSlices, traffic policy, `kube-proxy` |
| Same-node Pods connect, cross-node Pods fail | Local node networking | CNI DaemonSet Pods on each node, routes, encapsulation, MTU, inter-node firewalls |
| One client or namespace fails while another works | Destination workload may be healthy | NetworkPolicy ingress rules on destination and egress rules on source |
| In-cluster client works, external client fails | Internal Service path | Ingress, LoadBalancer, NodePort, `externalTrafficPolicy`, cloud firewall |

## Pod-to-Pod and CNI Troubleshooting

Direct Pod-to-Pod tests separate the application listener and Pod network from DNS and Service translation. List Pods with their IPs and hosting nodes (`-o wide`), then test directly to a target Pod IP on its container port. Prefer a TCP probe (`wget`, `curl`, or `nc`) over `ping`: clusters often drop ICMP, minimal images may omit `ping`, and ClusterIP virtual addresses never answer ICMP echo requests.

```bash
kubectl get pods -n NAMESPACE -o wide
kubectl exec -n NAMESPACE SOURCE_POD -- wget -qO- --timeout=2 http://TARGET_POD_IP:PORT
kubectl exec -n NAMESPACE SOURCE_POD -- nc -zv -w 2 TARGET_POD_IP PORT
```

Read the pattern across nodes and ports before changing anything:

```mermaid
flowchart TD
    Start["<b>POD-TO-POD TROUBLESHOOTING</b>"]
    S1["No Pod can reach any other Pod"] --> C1["Suspect CNI plugin or node networking"]
    S2["ICMP works, TCP port fails"] --> C2["Suspect NetworkPolicy, wrong port, or listener"]
    S3["Same node works, cross-node fails"] --> C3["Suspect CNI cross-node route, overlay, or firewall"]
    S4["Some Pods work, others fail"] --> C4["Suspect specific Pod, node, or policy selector"]
    S5["Small requests pass, large payloads stall"] --> C5["Suspect MTU mismatch or overload"]

    Start --> S1
    Start --> S2
    Start --> S3
    Start --> S4
    Start --> S5
```

### Checking the CNI Plugin

CNI troubleshooting spans Kubernetes API objects and node files ([Network Plugins](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/), [CNI Specification](https://www.cni.dev/docs/spec/)). Start from the API: list DaemonSets in `kube-system` rather than guessing one plugin name, because clusters differ (`kind` runs `kindnet`, while other clusters run Calico, Cilium, Flannel, or a cloud CNI).

```bash
kubectl -n kube-system get daemonsets
kubectl -n kube-system get pods -o wide
kubectl -n kube-system logs CNI_POD
```

On self-managed Linux nodes, `/etc/cni/net.d/` (JSON network configuration) and `/opt/cni/bin/` (plugin binaries) are the default CNI directories, though a container runtime can configure alternate paths. When you lack node access on a managed cluster, Pod events such as `FailedCreatePodSandBox` and Pods stuck in `ContainerCreating` are your API-level signs of a CNI fault.

| CNI Issue | Symptom | Fix |
|-----------|---------|-----|
| CNI Pods not running | New Pods stuck in `ContainerCreating` with sandbox errors | Deploy or repair the CNI DaemonSet |
| CNI config missing | Pods cannot get IPs; node may report `NetworkReady=false` | Check `/etc/cni/net.d/` and kubelet events; restore via CNI installer |
| CNI binary missing | Runtime sandbox creation errors | Reinstall or repair plugin binaries in `/opt/cni/bin/` |
| CIDR overlap | IP conflicts or misrouted packets | Configure non-overlapping Pod and node/network CIDRs |
| MTU mismatch | Small handshakes pass while larger responses stall | Align overlay MTU with the underlay path MTU |

### Packet Capture with `kubectl debug`

When higher-level checks narrow the question to "do packets actually leave the client or reach the server?", attach an ephemeral container with [`kubectl debug`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_debug/) and run `tcpdump` inside the Pod's shared network namespace.

> **Warning:** `kubectl debug` has no dry-run mode and permanently appends an ephemeral container to the target Pod until that Pod is deleted. Its built-in `--profile=netadmin` adds both `NET_ADMIN` and `NET_RAW` ([`profiles.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/debug/profiles.go)); `tcpdump` itself only needs `NET_RAW`, whereas `NET_ADMIN` allows modifying the Pod's shared network stack. Reserve `--profile=netadmin` for disposable labs or approved production captures. <!-- exam-version-literal: example 1.37 -->

```bash
kubectl debug -n NAMESPACE TARGET_POD --attach --image=nicolaka/netshoot:v0.17 --profile=netadmin -- \
  timeout 20 tcpdump -lnni eth0 -c 6 port 80
```

Two other `kubectl debug` flags are easy to mix up: `--target=CONTAINER` shares a specific container's process namespace (unnecessary for packet capture, because ephemeral containers already share the Pod's network namespace), and `--share-processes` applies only when copying a Pod with `--copy-to`.

## DNS and CoreDNS Troubleshooting

With the default `dnsPolicy: ClusterFirst`, the kubelet writes each Pod's `/etc/resolv.conf` so its `nameserver` points to the cluster DNS Service (`kube-dns`, backed by CoreDNS Pods in `kube-system` on `kubeadm` and `kind` clusters), its `search` list contains `<namespace>.svc.cluster.local svc.cluster.local cluster.local`, and `options ndots:5` instructs standard C library resolvers to try those search suffixes before querying an absolute name whenever the name has fewer than five dots ([DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#pod-s-dns-policy)). Two exceptions change that `nameserver`: a `hostNetwork: true` Pod with `ClusterFirst` falls back to node DNS unless set to `ClusterFirstWithHostNet`, and clusters running [NodeLocal DNSCache](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/nodelocaldns/) point Pods at the node-local cache IP instead of `kube-dns`.

```mermaid
flowchart TD
    A["Pod makes DNS query"]
    B["/etc/resolv.conf<br>(points to kube-dns Service)"]
    C["kube-dns Service<br>(10.96.0.10 on kind/kubeadm defaults)"]
    D["CoreDNS Pods<br>(in kube-system)"]
    E["Cluster domain (*.svc.cluster.local) -> resolve locally"]
    F["External domain -> forward to upstream DNS"]

    A --> B
    B --> C
    C --> D
    D --> E
    D --> F
```

Test DNS from the failing source Pod using the **FQDN first** (`service.namespace.svc.cluster.local`). If the FQDN resolves and a short name fails, suspect search paths, namespace spelling, or the lookup tool rather than CoreDNS. If cluster names resolve and external names fail, suspect CoreDNS upstream forwarding, node DNS, or egress policy.

### The BusyBox `nslookup` Trap

Inside minimal `busybox:1.36` containers, `nslookup` does **not** behave like a standard application resolver. In the [BusyBox 1.36.1 `nslookup.c` source](https://github.com/mirror/busybox/blob/1_36_1/networking/nslookup.c), `add_query_with_search` appends `/etc/resolv.conf` search domains only when the name contains **no dot at all**, and ignores `ndots`: <!-- exam-version-literal: example 1.36 -->
- `nslookup web` resolves `web.network-lab.svc.cluster.local`, yet queries every search domain and exits non-zero because the non-matching suffixes return `NXDOMAIN`.
- `nslookup web.network-lab` sends `web.network-lab` unchanged without search domains and fails (`NXDOMAIN`, or `SERVFAIL`/timeout if upstream DNS is unreachable), even while `wget http://web.network-lab` succeeds in the same Pod because `wget` uses the C library resolver (`ndots:5`).
- `nslookup web.network-lab.svc.cluster.local` succeeds cleanly and exits `0`.

Always confirm DNS with the FQDN (or the `dnsutils` Pod) before concluding CoreDNS is broken.

### Inspecting CoreDNS and Forwarding Loops

Because CoreDNS sits behind the `kube-dns` Service (Pods labeled `k8s-app=kube-dns`; [Debugging DNS Resolution](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/)), a DNS outage often turns into Service debugging for `kube-dns`:

```bash
# From the failing Pod:
kubectl exec -n NAMESPACE POD -- cat /etc/resolv.conf
kubectl exec -n NAMESPACE POD -- nslookup kubernetes.default.svc.cluster.local
kubectl exec -n NAMESPACE POD -- nslookup SERVICE.NAMESPACE.svc.cluster.local

# In kube-system:
kubectl -n kube-system get pods -l k8s-app=kube-dns -o wide
kubectl -n kube-system logs -l k8s-app=kube-dns --tail=50
kubectl -n kube-system get svc kube-dns
kubectl -n kube-system get configmap coredns -o yaml
kubectl -n kube-system get endpointslice -l kubernetes.io/service-name=kube-dns -o yaml
```

A classic CoreDNS failure is `CrashLoopBackOff` with `Loop ... detected` in the logs ([CoreDNS `loop` plugin](https://coredns.io/plugins/loop/)). At startup, `loop` sends a probe query; if it loops back more than twice, CoreDNS exits. On Linux hosts running `systemd-resolved`, `/etc/resolv.conf` often lists the local stub `127.0.0.53`; when a non-`hostNetwork` CoreDNS Pod inherits that address, `forward . /etc/resolv.conf` forwards queries back to its own loopback ([Debugging DNS Resolution — Known issues](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/#known-issues)). Fix the cause by pointing kubelet's `resolvConf` / `--resolv-conf` at the non-stub file (`/run/systemd/resolve/resolv.conf` for `systemd-resolved`) or configuring explicit upstream servers in the `coredns` ConfigMap ([Customizing DNS Service](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/)). Deleting the `loop` plugin hides the symptom without stopping the loop.

| DNS Issue | Symptom | Diagnosis | Fix |
|-----------|---------|-----------|-----|
| CoreDNS not running | Cluster DNS queries time out | Check CoreDNS Pods and Deployment replicas | Repair Deployment or scheduling failure |
| Wrong `nameserver` | DNS times out or hits wrong resolver | Inspect `/etc/resolv.conf` in the Pod | Fix kubelet `clusterDNS` or Pod `dnsPolicy`/`dnsConfig` |
| Forwarding loop | CoreDNS Pods in `CrashLoopBackOff` | `Loop ... detected` in CoreDNS logs | Point kubelet `resolvConf` or Corefile `forward` at a real upstream |
| Egress policy blocks DNS | Selected Pods time out on DNS while unselected Pods resolve | Inspect egress NetworkPolicies selecting the client | Allow egress UDP and TCP port `53` to CoreDNS Pods |
| High `ndots` latency | Slow external lookups | Check `ndots` and query volume | Tune `dnsConfig` or use trailing dots |

## Services, EndpointSlices, and `kube-proxy`

A ClusterIP is a virtual IP that `kube-proxy` (or a CNI replacement) translates to a usable backend Pod IP ([Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)). For a normal selector-based Service, four links must line up: `.spec.selector` matches the backend Pod labels, the EndpointSlice lists usable endpoints, `port` maps to the `targetPort` where the container listens, and `kube-proxy` programs those rules on the node. (A selectorless Service omits `.spec.selector` intentionally and routes to manually or controller-managed EndpointSlices; [Services without selectors](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#services-without-selectors).)

```mermaid
flowchart TD
    A["Client Pod"]
    B["DNS Resolution<br>(service.namespace -> ClusterIP)"]
    C["kube-proxy Rules<br>(iptables or nftables)"]
    D["Endpoint Selection<br>(usable backend Pod)"]
    E["Target Pod"]

    A --> B
    B --> C
    C --> D
    D --> E

    style A fill:#f9f9f9,stroke:#333,color:#111
    style B fill:#f9f9f9,stroke:#333,color:#111
    style C fill:#f9f9f9,stroke:#333,color:#111
    style D fill:#f9f9f9,stroke:#333,color:#111
    style E fill:#f9f9f9,stroke:#333,color:#111

    Note["Each step can fail - verify one boundary at a time"]
```

Compare three tests from the same failing Pod: DNS lookup, ClusterIP on the Service `port`, and direct Pod IP on the backend `targetPort` (keeping address family and HTTP `Host` header in mind). If the ClusterIP works while DNS fails, debug DNS. If a direct Pod IP works while the ClusterIP fails, the application and Pod network are healthy — check EndpointSlices, ports, traffic policy, and `kube-proxy`.

```bash
kubectl exec -n NAMESPACE POD -- wget -qO- --timeout=2 http://SERVICE_IP:PORT
kubectl exec -n NAMESPACE POD -- wget -qO- --timeout=2 http://SERVICE:PORT
```

### Reading EndpointSlices Accurately

Inspect **EndpointSlices** (`discovery.k8s.io/v1`), not the legacy `v1 Endpoints` API, which has been deprecated since Kubernetes 1.33 because it lacks dual-stack support, newer fields like `trafficDistribution`, and truncates Services above 1,000 endpoints ([Service — Endpoints (deprecated)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#endpoints), [`core/v1/lifecycle.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/lifecycle.go#L41-L48)). <!-- exam-version-literal: historical 1.33 --> <!-- exam-version-literal: example 1.37 -->

Different `kubectl` commands hide different EndpointSlice fields, so choose the right view:
- `kubectl get endpointslice -l kubernetes.io/service-name=SERVICE` prints up to three addresses and no conditions (`<unset>` when empty; [`printers.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go#L891-L918)). Seeing IPs there does not prove any endpoint is ready. <!-- exam-version-literal: example 1.37 -->
- `kubectl describe endpointslice -l kubernetes.io/service-name=SERVICE` prints **only** `Ready` under `Conditions:` and hides `Serving` and `Terminating` ([`describe.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/describe/describe.go#L3171-L3177)). <!-- exam-version-literal: example 1.37 -->
- `kubectl get endpointslice -l kubernetes.io/service-name=SERVICE -o yaml` shows every set condition (`ready`, `serving`, and `terminating`; [EndpointSlices — Conditions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions)). In the [EndpointSlice v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/service-resources/endpoint-slice-v1/), an omitted `ready` or `serving` field means `true`, and an omitted `terminating` field means `false`.

Those three conditions explain how traffic behaves during rollouts ([`endpointslice/utils.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/utils.go#L38-L50), [`pkg/proxy/topology.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/topology.go#L41-L88)): <!-- exam-version-literal: example 1.37 -->
- `serving` mirrors the Pod's `Ready` condition (even while terminating).
- `terminating` becomes `true` once the Pod has a `deletionTimestamp`.
- `ready` is `serving && !terminating`, unless the Service sets `spec.publishNotReadyAddresses: true`, which marks selected Pods `ready: true` even when unready.
- `kube-proxy` routes new connections to `ready: true` endpoints; if **no** `ready: true` endpoint is available (evaluated independently for `Cluster` and `Local` policies), it falls back to endpoints with `serving: true` and `terminating: true` so draining Pods can finish handling requests. Only when neither exists is the backend set empty.

### `REJECT` vs `DROP` in `iptables` Mode

When a Service has no backend to forward to, what the client sees in `iptables` mode tells you whether endpoints exist elsewhere in the cluster ([`pkg/proxy/iptables/proxier.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go#L886-L916)): <!-- exam-version-literal: example 1.37 -->
- **Zero usable endpoints cluster-wide:** `kube-proxy` installs a filter-table `REJECT` rule commented `"<namespace>/<service> has no endpoints"`. TCP clients get `Connection refused`, regardless of `Cluster` or `Local` traffic policy.
- **`internalTrafficPolicy: Local` (or `externalTrafficPolicy: Local`) with usable endpoints on other nodes, but none on this node:** `kube-proxy` installs a `DROP` rule commented `"<namespace>/<service> has no local endpoints"`, so clients on that node time out while nodes with a local backend succeed ([Service Internal Traffic Policy](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service-traffic-policy/)).
- For `LoadBalancer` Services with `externalTrafficPolicy: Local`, Kubernetes allocates a `healthCheckNodePort` ([Create an External Load Balancer](https://v1-37.docs.kubernetes.io/docs/tasks/access-application-cluster/create-external-load-balancer/), [Service v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/service-resources/service-v1/)): `kube-proxy` returns `200` when a local `ready: true` endpoint exists ([Virtual IPs — External traffic policy](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#external-traffic-policy)) and `503` otherwise, including when local endpoints are only terminating ([`service_health.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/healthcheck/service_health.go)). For `Cluster` Services, load balancer health checks target `${NODE_IP}:10256/healthz`. <!-- exam-version-literal: example 1.37 -->

### Fixing Selector and `targetPort` Bugs Safely

Inspect the Service, EndpointSlice YAML, and Pod labels together:

```bash
kubectl describe svc -n NAMESPACE SERVICE
kubectl get endpointslice -n NAMESPACE -l kubernetes.io/service-name=SERVICE -o yaml
kubectl get pods -n NAMESPACE --show-labels -o wide
```

Watch out for default [`kubectl patch`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_patch/) behavior: it uses strategic merge patch, which **merges** keys inside `.spec.selector` instead of replacing the map. If a Service selects `app: web` and new Pods carry only `app.kubernetes.io/name: web`, patching `{"spec":{"selector":{"app.kubernetes.io/name":"web"}}}` leaves **both** keys in `.spec.selector`, so the EndpointSlice stays empty. Replace `/spec/selector` cleanly with `--type=json` or explicitly null the obsolete key:

```bash
# Preview replacing the selector map cleanly:
kubectl patch svc -n NAMESPACE SERVICE --type=json --dry-run=client -o yaml \
  -p '[{"op":"replace","path":"/spec/selector","value":{"app.kubernetes.io/name":"web"}}]'

# Or null the old key in a strategic merge patch:
kubectl patch svc -n NAMESPACE SERVICE --dry-run=client -o yaml \
  -p '{"spec":{"selector":{"app":null,"app.kubernetes.io/name":"web"}}}'

# Confirm the container's listening port, then preview repairing targetPort:
kubectl exec -n NAMESPACE POD -- ss -tlnp
kubectl patch svc -n NAMESPACE SERVICE --dry-run=client -o yaml \
  -p '{"spec":{"ports":[{"port":80,"protocol":"TCP","targetPort":80}]}}'
```

### `kube-proxy` Modes

In Kubernetes {{exam-version cka}}, `kube-proxy` on Linux supports `iptables`, `nftables`, and `ipvs` (Windows uses `kernelspace`; [Virtual IPs — Proxy modes](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-modes)):
- `iptables` remains the default when no mode is configured, and logs a warning in Kubernetes 1.37 when unset because a future release plans to make `nftables` the default ([Kubernetes v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md)). Both `kubeadm` 1.37 and `kind` v0.33.0 configure `mode: iptables` explicitly ([kind kube-proxy mode](https://kind.sigs.k8s.io/docs/user/configuration/#kube-proxy-mode)). <!-- exam-version-literal: example 1.37 -->
- `nftables` has been GA since Kubernetes 1.33 (Linux kernels 5.13+) and is inspected with `nft list ruleset` instead of `iptables-save`. <!-- exam-version-literal: historical 1.33 -->
- `ipvs` has been deprecated since Kubernetes 1.35, with upstream plans to disable it by default in 1.40 (`KubeProxyIPVS`) and remove it in 1.43 ([Virtual IPs — IPVS proxy mode](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-mode-ipvs)). <!-- exam-version-literal: historical 1.35 1.40 1.43 -->

Some CNI plugins replace `kube-proxy` entirely, so `kube-proxy` Pods will not exist on those clusters. When `kube-proxy` is present, suspect it only when many Services fail from a node or node rules disagree with healthy EndpointSlices:

```bash
kubectl -n kube-system get pods -l k8s-app=kube-proxy -o wide
kubectl -n kube-system logs -l k8s-app=kube-proxy --tail=50
kubectl -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\.conf}' | grep -E '^mode:'
```

| Service Issue | Symptom | Diagnosis | Fix |
|---------------|---------|-----------|-----|
| Zero usable endpoints anywhere | `Connection refused` (`iptables` mode) | EndpointSlice `<unset>` or `ready: false` and not serving-terminating | Fix selector, Pod labels, replicas, or readiness probe |
| Wrong selector | Empty EndpointSlice (`<unset>`) | Compare `.spec.selector` and Pod labels | Replace selector (`--type=json` or null old keys) |
| Wrong `targetPort` | `Connection refused` | Compare Service `targetPort` with `ss -tlnp` in Pod | Align `targetPort` with container listener |
| Pods unready (`ready: false`, `serving: false`) | IPs listed in `get`, yet traffic fails | Read EndpointSlice `-o yaml` and Pod readiness probes | Repair application health or probe |
| `internalTrafficPolicy: Local` with remote-only Pods | Timeout on nodes without local Pods (`DROP`) | Check `.spec.internalTrafficPolicy` and Pod nodes (`-o wide`) | Schedule local backends or switch to `Cluster` |
| `kube-proxy` unhealthy | Many Services fail on a node or cluster-wide | Check `kube-proxy` Pods and logs | Repair or restart `kube-proxy` |

## NetworkPolicy Troubleshooting

A [NetworkPolicy](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/) filters TCP, UDP, and SCTP traffic and isolates a Pod independently for **ingress** (incoming) and **egress** (outgoing); ICMP handling depends on the CNI plugin, and `hostNetwork` Pods can be treated as node traffic. A Pod becomes isolated in a direction only when at least one NetworkPolicy selects it and lists that direction in `policyTypes`. Within one Pod and one direction, policies combine **additively** (any matching allow rule permits the packet). Between two Pods, a connection succeeds only when applicable egress rules on the source **and** applicable ingress rules on the destination both allow it; reply packets for an allowed connection are implicitly permitted.

```mermaid
flowchart TD
    A["No NetworkPolicy selects the Pod for a direction"] --> B["Non-isolated: all connections allowed in that direction"]
    C["A NetworkPolicy selects the Pod and lists the direction in policyTypes"] --> D["Isolated for that direction:"]

    D --> E["Ingress rules: who may connect TO this Pod<br>(resident node and localhost still allowed)"]
    D --> F["Egress rules: where this Pod may connect TO<br>(resident node and localhost still allowed)"]

    E -.-> G["No ingress rules -> TCP/UDP/SCTP from other Pods and external sources denied"]
    F -.-> H["No egress rules -> outbound TCP/UDP/SCTP to Pods, Services, and DNS denied"]

    I["Additive union applies within ONE Pod and ONE direction"]
```

Keep two practical facts in mind from the [NetworkPolicy limitations docs](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#what-you-can-t-do-with-network-policies-at-least-not-yet):
1. **Resident node and localhost are always allowed:** A NetworkPolicy cannot block traffic to or from the Pod's own resident node (such as kubelet HTTP readiness probes) or over loopback (`127.0.0.1` / `::1`). A passing kubelet probe never disproves ingress isolation.
2. **Storing a policy does not prove enforcement:** Kubernetes accepts NetworkPolicy objects even when the CNI plugin ignores them. Enforcement is also asynchronous after `apply`, and the effect on already-open connections is implementation-defined ([impact on existing connections](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#networkpolicy-s-impact-on-existing-connections)). Always prove enforcement with a new connection from an allowed Pod and a denied Pod to the same destination.

```bash
kubectl get networkpolicy -A
kubectl describe networkpolicy POLICY_NAME -n NAMESPACE
```

### Egress Isolation and DNS Rules

> **Warning:** Adding any policy with `policyTypes: [Egress]` isolates every Pod matching `podSelector` and drops all outbound traffic — including DNS, databases, and APIs — unless explicitly allowed. Scope `podSelector` to the intended workload rather than using `{}` on a live namespace.

When isolating egress, check which resolver the Pod uses (CoreDNS Pods vs NodeLocal DNSCache) and allow UDP and TCP port `53`. Target `kube-system` using the control plane's immutable `kubernetes.io/metadata.name` label ([Targeting a Namespace by its name](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#targeting-a-namespace-by-its-name)) and CoreDNS via `k8s-app: kube-dns`. Pay close attention to YAML list dashes ([Behavior of to and from selectors](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#behavior-of-to-and-from-selectors)): putting `namespaceSelector` and `podSelector` in the **same** `-` item means **AND** (`kube-dns` Pods inside `kube-system`), whereas a second `-` before `podSelector` means **OR** (every Pod in `kube-system`, plus any `kube-dns` Pod in the local namespace).

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-dns
spec:
  podSelector:
    matchLabels:
      app: SAMPLE_APP
  policyTypes:
  - Egress
  egress:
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
```

| NetworkPolicy Issue | Symptom | Fix |
|---------------------|---------|-----|
| Egress blocks DNS | DNS times out from selected Pods while unselected Pods resolve | Add an egress allow to CoreDNS on UDP and TCP port `53` |
| Ingress too restrictive | Clients time out while kubelet probes still pass | Add an ingress rule matching the client's labels and namespace |
| Missing `namespaceSelector` | Cross-namespace clients blocked | Add `namespaceSelector` in the same item as `podSelector` |
| Split `to`/`from` items | Policy allows far wider traffic than intended (OR instead of AND) | Put `namespaceSelector` and `podSelector` under one `-` item |
| Wrong `podSelector` | Policy misses target Pods or isolates the wrong Pods | Correct `.spec.podSelector` and verify matched Pods |

## External Access and Special Service Types

External connectivity adds infrastructure outside Kubernetes. For **outbound** failures, prove DNS first, then raw IP reachability without DNS, then compare a Pod against its node to separate CNI egress/masquerade from node routing or cloud firewalls. For **inbound** failures, separate `NodePort`, `LoadBalancer`, and `Ingress` ([Service types](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#publishing-services-service-types), [Ingress](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/)). A `LoadBalancer` stuck in `<pending>` points to missing cloud-controller integration; an `Ingress` returning the default backend points to a mismatched `Host` header, path rule, TLS Secret, or `IngressClass`.

```bash
# Outbound check from a Pod:
kubectl exec -n NAMESPACE POD -- nslookup example.com
kubectl exec -n NAMESPACE POD -- nc -zv -w 3 EXTERNAL_IP 443

# Inbound checks against NodePort, LoadBalancer (IP or hostname), and Ingress:
curl -sS --connect-timeout 3 http://NODE_IP:NODE_PORT
kubectl get svc -n NAMESPACE SERVICE -o jsonpath='{range .status.loadBalancer.ingress[*]}{.ip}{.hostname}{"\n"}{end}'
curl -sS --connect-timeout 3 -H "Host: HOSTNAME" http://INGRESS_IP
```

| External Issue | Check | Fix |
|----------------|-------|-----|
| Outbound NAT or CNI egress broken | Compare Pod IP probe vs node `curl` | Check CNI masquerade rules and node routing |
| Cloud firewall blocking | Security groups, firewall rules, packet counters | Open only required ports and sources |
| `LoadBalancer` `<pending>` | Service events and cloud-controller-manager logs | Fix cloud provider integration or use a supported Service type |
| Only some nodes answer externally | `externalTrafficPolicy: Local`, Pod placement, `healthCheckNodePort` | Expected on nodes without local endpoints; check load balancer probes |

Keep four special Service cases in mind when normal ClusterIP assumptions do not match:
- **Headless Services (`clusterIP: None`):** DNS returns Pod IPs directly and `kube-proxy` ClusterIP translation is not in the path ([Headless Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#headless-services)).
- **`ExternalName` Services:** DNS returns a `CNAME` to an external hostname and Kubernetes creates no EndpointSlices ([ExternalName](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#externalname)).
- **Dual-stack Services:** IPv4 and IPv6 each get their own EndpointSlice, so record which address family DNS returned and which one the client dialed.
- **Named `targetPort`:** If `targetPort` is a name such as `http`, that exact port name must exist on the target Pods.

## Worked Example: Tracing One Failed Request

Suppose a `frontend` Pod in namespace `shop` times out calling `http://orders.shop.svc.cluster.local:8080`. Walk one boundary at a time:

1. **Test DNS from `frontend`:** Inspect `/etc/resolv.conf` and run `nslookup orders.shop.svc.cluster.local`. If it returns the `orders` ClusterIP, DNS works for that FQDN — move on instead of tuning CoreDNS. (Under default CoreDNS settings, an ordinary ClusterIP Service resolves even with zero endpoints, unless CoreDNS configures `ignore empty_service`; [CoreDNS `kubernetes` plugin](https://coredns.io/plugins/kubernetes/).)
2. **Inspect the Service and EndpointSlice YAML:** Run `kubectl get svc orders -n shop` and `kubectl get endpointslice -n shop -l kubernetes.io/service-name=orders -o yaml`. Check selector, `port`/`targetPort`, and `ready`/`serving`/`terminating` conditions. Because an empty Service normally returns `Connection refused` in `iptables` mode, a timeout already hints that endpoints exist and packets are being dropped.
3. **Test a backend Pod IP directly from `frontend`:** Dial `http://POD_IP:TARGET_PORT` (using the backend port from the EndpointSlice). If the Pod IP answers while the ClusterIP fails, the application listener and Pod route work — inspect `port`/`targetPort`, `internalTrafficPolicy: Local`, and `kube-proxy`. If the Pod IP also times out, check NetworkPolicy and CNI routing.
4. **Check NetworkPolicy on both ends:** Compare against another Pod in `shop` or another namespace, and inspect ingress policies on `orders` alongside egress policies on `frontend`.
5. **Check node placement, CNI, MTU, and `kube-proxy`:** Run `kubectl get pods -n shop -o wide`. Same-node success with cross-node failure narrows the fault to CNI routes, overlay encapsulation, MTU, inter-node firewalls, or `internalTrafficPolicy: Local`.
6. **Capture only if needed, then apply one minimal fix:** If the fault is still ambiguous, run a targeted packet capture to answer one yes/no question ("do port `8080` SYNs reach `orders`?"), apply the smallest fix, and retest from `frontend` to the exact same FQDN and port. Remember that control-plane specs can look right while node data-plane rules are stale, so confirm live traffic after every change.

## Decision Framework

Follow the first verified symptom down one branch until you prove or eliminate that layer.

```mermaid
flowchart TD
    A["Start from affected source Pod"] --> B{"Can resolve Service FQDN?"}
    B -- "No" --> C["Check resolv.conf, CoreDNS, kube-dns EndpointSlices, DNS egress policy"]
    B -- "Yes" --> D{"Does direct Pod IP + port work?"}
    D -- "No" --> E["Check app listener, NetworkPolicy, Pod route, CNI, same-node vs cross-node"]
    D -- "Yes" --> F{"Does Service ClusterIP + port work?"}
    F -- "No" --> G["Check selector, EndpointSlice YAML, port/targetPort, traffic policy, kube-proxy"]
    F -- "Yes" --> H{"Does client identity or namespace change result?"}
    H -- "Yes" --> I["Check NetworkPolicy ingress and egress selectors"]
    H -- "No" --> J{"Is failure external only?"}
    J -- "Yes" --> K["Check Ingress, LoadBalancer, NodePort, externalTrafficPolicy, firewall"]
    J -- "No" --> L["Check application protocol, retries, TLS, and upstream dependencies"]
```

| Symptom | First Check | Likely Branch | Avoid Doing First |
|---------|-------------|---------------|-------------------|
| DNS name times out | `kubectl exec -n NS POD -- nslookup SVC.NS.svc.cluster.local` | DNS or DNS egress policy | Editing Service ports |
| DNS resolves, `Connection refused` | `kubectl get endpointslice -n NS -l kubernetes.io/service-name=SVC -o yaml` | Selector, readiness, `targetPort`, listener | Restarting CoreDNS |
| Direct Pod IP works, ClusterIP fails | `kubectl describe svc -n NS SVC` | Ports, EndpointSlices, traffic policy, `kube-proxy` | Rebuilding the app image |
| One client works, another times out | `kubectl get networkpolicy -A` | NetworkPolicy ingress or egress selectors | Deleting all policies |
| Internal works, external fails | `kubectl get ingress,svc -n NS` | Ingress, LoadBalancer, NodePort, firewall | Relabeling Pods |

## Quiz

<details>
<summary>Question 1: A frontend Pod resolves <code>api.shop.svc.cluster.local</code>, and <code>wget</code> returns <code>Connection refused</code>. What do you check next, and why?</summary>

DNS resolution for that FQDN succeeded, so inspect Service translation and the backend listener next (`kubectl get endpointslice -n shop -l kubernetes.io/service-name=api -o yaml` and `kubectl describe svc -n shop api`). `Connection refused` is an active rejection: either the Service has zero usable endpoints (triggering `kube-proxy`'s `REJECT` rule in `iptables` mode) or nothing listens on the Pod's `targetPort`.

</details>

<details>
<summary>Question 2: After adding an egress NetworkPolicy, selected Pods cannot resolve internal or external names, while direct IP requests still work. How do you fix it?</summary>

Egress isolation blocked DNS packets to CoreDNS. Add an egress rule allowing UDP and TCP port `53` to CoreDNS Pods using `namespaceSelector` (`kubernetes.io/metadata.name: kube-system`) and `podSelector` (`k8s-app: kube-dns`) in the **same** `to` item, alongside the specific application egress rules those Pods need.

</details>

<details>
<summary>Question 3: During a rollout, all remaining endpoints in a Service's EndpointSlice show <code>ready: false</code>, <code>serving: true</code>, and <code>terminating: true</code>. Will <code>kube-proxy</code> automatically reject new connections?</summary>

No. When no `ready: true` endpoint is available, Kubernetes {{exam-version cka}} `kube-proxy` falls back to endpoints with both `serving: true` and `terminating: true` (for both `Cluster` and `Local` traffic policies) so draining Pods can finish serving requests. Check `-o yaml` rather than `kubectl describe endpointslice`, which prints only `Ready`.

</details>

<details>
<summary>Question 4: A Service has <code>internalTrafficPolicy: Local</code>. On a node with no local backend Pod, when does a client see a timeout versus <code>Connection refused</code> in <code>iptables</code> mode?</summary>

When usable endpoints exist on **other** nodes and none exist locally, `kube-proxy` installs a `DROP` rule (`has no local endpoints`), so the client times out. When **zero** usable endpoints exist anywhere in the cluster, `kube-proxy` installs a `REJECT` rule (`has no endpoints`), so the client receives `Connection refused`.

</details>

<details>
<summary>Question 5: A Service selects <code>app: web</code> while new Pods are labeled only <code>app.kubernetes.io/name: web</code>. Why can a default <code>kubectl patch</code> adding <code>app.kubernetes.io/name: web</code> leave the EndpointSlice empty?</summary>

`kubectl patch` defaults to strategic merge patch, which merges map keys in `.spec.selector` instead of replacing the map. The Service ends up requiring **both** `app: web` and `app.kubernetes.io/name: web`, matching no Pod. Null the old key (`"app": null`) or replace `/spec/selector` with `--type=json`.

</details>

<details>
<summary>Question 6: You apply a deny-all ingress NetworkPolicy to <code>web</code> Pods, yet the kubelet's HTTP readiness probe on port 80 keeps passing. Does that prove the CNI plugin ignores NetworkPolicy?</summary>

No. NetworkPolicies cannot block traffic from a Pod's own resident node (where the kubelet runs) or over localhost. Prove enforcement by testing from a denied peer Pod alongside an allowed Pod against the same Service and port.

</details>

<details>
<summary>Question 7: CoreDNS Pods are in <code>CrashLoopBackOff</code> and their logs report a detected loop. What caused it, and what is the permanent fix?</summary>

The CoreDNS `loop` plugin detected its startup probe cycling back to itself — usually because `forward . /etc/resolv.conf` inherited a local stub address such as `systemd-resolved`'s `127.0.0.53`. Point kubelet's `resolvConf` at the non-stub file (`/run/systemd/resolve/resolv.conf`) or configure explicit upstream resolvers in the `coredns` ConfigMap; removing `loop` only hides the fault.

</details>

<details>
<summary>Question 8: From a BusyBox Pod, <code>nslookup web.shop</code> returns <code>NXDOMAIN</code>, while <code>nslookup web.shop.svc.cluster.local</code> and <code>wget -qO- http://web.shop</code> both work. Is cluster DNS broken?</summary>

No. BusyBox's `nslookup` applies `search` domains only to dotless names and ignores `ndots`, so it queried `web.shop` unchanged. `wget` uses the C library resolver, which applies `ndots:5` and resolves `web.shop.svc.cluster.local`. Always test with the FQDN or `dnsutils`.

</details>

## Hands-On Exercise: Network Troubleshooting

This exercise creates a private [kind](https://kind.sigs.k8s.io/) cluster so you can verify a healthy baseline, fix a broken Service, test ingress and egress NetworkPolicies, inspect node CNI/DNS plumbing with live `tcpdump`, and solve a two-layer outage using plain `kubectl`. Every task gives a **Goal**, a **Hint**, a hidden **Solution**, and a short **Check**.

### Setup

You need Docker running, `kind` v0.33.0, and `kubectl` 1.36–1.38 ([Version Skew Policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl)). Setup creates a Kubernetes 1.37 cluster named `kubedojo-cka55` and deploys `web` (2 `nginx` replicas), `service/web`, `client`, and `probe` in namespace `network-lab` (about 2 minutes). <!-- exam-version-literal: example 1.36 1.37 1.38 -->

```bash
kind get clusters            # kubedojo-cka55 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-cka55.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-cka55 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
kubectl create namespace network-lab
kubectl config set-context --current --namespace=network-lab
kubectl wait --for=create serviceaccount/default --timeout=60s
kubectl create deployment web --image=nginx:1.30 --replicas=2
kubectl expose deployment web --port=80
kubectl run client --image=busybox:1.36 --restart=Never -- sleep 86400
kubectl run probe --image=busybox:1.36 --restart=Never -- sleep 86400
kubectl wait --for=condition=Available deployment/web --timeout=180s
kubectl wait --for=condition=Ready pod/client pod/probe --timeout=120s
```

In another terminal, run the export line first.

### Task 1: Verify the Baseline and Compare DNS Lookups

Confirm that DNS and HTTP work before simulating any fault.

**Goal:** From `client`, inspect `/etc/resolv.conf`, resolve `web.network-lab.svc.cluster.local`, observe BusyBox `nslookup` failing on the dotted short name `web.network-lab`, and confirm `wget` reaches `http://web.network-lab`.

<details>
<summary>Hint</summary>

Run `kubectl exec client -- cat /etc/resolv.conf`, then compare `nslookup web.network-lab.svc.cluster.local`, `nslookup web.network-lab`, and `wget -qO- --timeout=2 http://web.network-lab`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl get svc,pods -o wide
kubectl exec client -- cat /etc/resolv.conf
kubectl exec client -- nslookup web.network-lab.svc.cluster.local
kubectl exec client -- nslookup web.network-lab
kubectl exec client -- wget -qO- --timeout=2 http://web.network-lab | grep -o '<title>.*</title>'
```

</details>

**Check Task 1:**

```bash
kubectl exec client -- nslookup web.network-lab.svc.cluster.local
kubectl exec client -- wget -qO- --timeout=2 http://web.network-lab | grep -o '<title>.*</title>'
```

This prints `Name: web.network-lab.svc.cluster.local` with the `web` ClusterIP under `Address:` and `<title>Welcome to nginx!</title>` (while `nslookup web.network-lab` in the solution exits non-zero because BusyBox skips search domains on dotted names). A wrong or unready baseline times out on the FQDN lookup or fails to return the nginx title.

### Task 2: Repair a Broken Service Selector and `targetPort`

First, break `service/web` with two realistic faults at once: replace its selector with `app.kubernetes.io/name: wrong` and change `targetPort` to `8080` while nginx listens on port `80`:

```bash
kubectl patch svc web --type=json -p '[
  {"op":"replace","path":"/spec/selector","value":{"app.kubernetes.io/name":"wrong"}},
  {"op":"replace","path":"/spec/ports/0/targetPort","value":8080}
]'
```

Give the EndpointSlice and `kube-proxy` a few seconds to update, then inspect the broken state:

```bash
kubectl get endpointslice -l kubernetes.io/service-name=web -o yaml
kubectl exec client -- nslookup web.network-lab.svc.cluster.local
kubectl exec client -- wget -qO- --timeout=2 http://web
docker exec kubedojo-cka55-control-plane iptables-save -t filter | grep -F 'network-lab/web has no endpoints'
```

Notice that DNS still resolves `web.network-lab.svc.cluster.local`, `wget` fails immediately with `Connection refused`, and `iptables-save` shows `kube-proxy`'s `network-lab/web has no endpoints` `REJECT` rule.

**Goal:** Repair `service/web` so `.spec.selector` is strictly `{"app":"web"}` (no leftover `app.kubernetes.io/name` key) and `targetPort` is `80`, restoring two `ready: true` endpoints and HTTP traffic.

<details>
<summary>Hint</summary>

Check the `web` Pod labels first, then use `kubectl patch svc web --type=json` so you replace `/spec/selector` cleanly instead of merging keys, and set `/spec/ports/0/targetPort` back to `80`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl get pods -l app=web --show-labels
kubectl patch svc web --type=json -p '[
  {"op":"replace","path":"/spec/selector","value":{"app":"web"}},
  {"op":"replace","path":"/spec/ports/0/targetPort","value":80}
]'
```

</details>

**Check Task 2:**

```bash
kubectl get svc web -o jsonpath='selector={.spec.selector} targetPort={.spec.ports[0].targetPort}{"\n"}'
kubectl get endpointslice -l kubernetes.io/service-name=web -o jsonpath='{range .items[*].endpoints[*]}{.addresses[0]} ready={.conditions.ready} serving={.conditions.serving} terminating={.conditions.terminating}{"\n"}{end}'
kubectl exec client -- wget -qO- --timeout=2 http://web | grep -o '<title>.*</title>'
```

This prints `selector={"app":"web"} targetPort=80`, two distinct Pod IPs with `ready=true serving=true terminating=false`, and `<title>Welcome to nginx!</title>`. A wrong repair leaves a stale `app.kubernetes.io/name` key in the selector, keeps `targetPort=8080`, shows zero endpoints, or fails `wget` with `Connection refused`.

### Task 3: Isolate Ingress and Allow Only `client`

`kind`'s `kindnet` CNI enforces NetworkPolicies via `kube-network-policies` (since [kind v0.24.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.24.0)), yet fails open if initialization fails ([`kindnetd/main.go` v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/kindnetd/cmd/kindnetd/main.go#L226-L261)). Prove enforcement with live traffic.

Apply a deny-all ingress policy on `app: web`:

```bash
kubectl apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: web-deny-ingress
spec:
  podSelector:
    matchLabels: {app: web}
  policyTypes: [Ingress]
EOF
```

Observe that both `client` and `probe` now time out while loopback inside `web` still answers:

```bash
kubectl exec client -- wget -qO- --timeout=2 http://web
kubectl exec probe -- wget -qO- --timeout=2 http://web
kubectl exec deploy/web -- curl -sf http://127.0.0.1/ | grep -o '<title>.*</title>'
```

**Goal:** Keep `web-deny-ingress` unchanged. Create an additive NetworkPolicy named `web-allow-client` in `network-lab` selecting `app: web` that allows ingress on TCP port `80` ONLY from Pods labeled `run: client` in `network-lab` (no `namespaceSelector`).

<details>
<summary>Hint</summary>

Select `app: web`, set `policyTypes: [Ingress]`, and add one `ingress` rule with `from` matching `podSelector: {matchLabels: {run: client}}` and `ports` matching TCP `80`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: web-allow-client
spec:
  podSelector:
    matchLabels: {app: web}
  policyTypes: [Ingress]
  ingress:
  - from:
    - podSelector:
        matchLabels: {run: client}
    ports:
    - {protocol: TCP, port: 80}
EOF
```

</details>

**Check Task 3:**

```bash
kubectl get networkpolicy web-deny-ingress web-allow-client -o jsonpath='{range .items[*]}{.metadata.name}: types={.spec.policyTypes} ingress={.spec.ingress}{"\n"}{end}'
kubectl exec client -- wget -qO- --timeout=2 http://web | grep -o '<title>.*</title>'
kubectl exec probe -- wget -qO- --timeout=2 http://web
```

This shows `web-deny-ingress` with empty `ingress=`, `web-allow-client` matching `run: client` on TCP `80`, `<title>Welcome to nginx!</title>` from `client`, and `wget: download timed out` from `probe`. A wrong policy edits `web-deny-ingress`, omits `ports`, adds a `namespaceSelector`, or lets `probe` reach `http://web`.

### Task 4: Isolate Client Egress and Restore DNS + App Access

Apply a deny-all egress policy on `client`:

```bash
kubectl apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: client-deny-egress
spec:
  podSelector:
    matchLabels: {run: client}
  policyTypes: [Egress]
EOF
```

Observe that DNS fails first (`no servers could be reached`), so `wget` reports `bad address 'web'` even though CoreDNS and nginx are healthy:

```bash
kubectl exec client -- nslookup web.network-lab.svc.cluster.local
kubectl exec client -- wget -qO- --timeout=2 http://web
```

On `kindnet`, egress policies run after Service DNAT ([`kube-network-policies` dataplane controller](https://github.com/kubernetes-sigs/kube-network-policies/blob/main/pkg/dataplane/controller.go)), so allowing egress to `app: web` permits `http://web` (other CNIs can evaluate egress before or after DNAT).

**Goal:** Keep `client-deny-egress` unchanged. Create `client-allow-dns-web` in `network-lab` selecting `run: client` with `policyTypes: [Egress]` and two rules:
1. UDP and TCP port `53` ONLY to Pods labeled `k8s-app: kube-dns` in `kube-system` (both selectors in one `to` item).
2. TCP port `80` ONLY to Pods labeled `app: web` in `network-lab`.

<details>
<summary>Hint</summary>

Put `namespaceSelector` (`kubernetes.io/metadata.name: kube-system`) and `podSelector` (`k8s-app: kube-dns`) under the same `-` item under `to:` so they are ANDed, include both `UDP` and `TCP` port `53`, and add a second `egress` entry for `app: web` on TCP `80`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: client-allow-dns-web
spec:
  podSelector:
    matchLabels: {run: client}
  policyTypes: [Egress]
  egress:
  - to:
    - namespaceSelector:
        matchLabels: {kubernetes.io/metadata.name: kube-system}
      podSelector:
        matchLabels: {k8s-app: kube-dns}
    ports:
    - {protocol: UDP, port: 53}
    - {protocol: TCP, port: 53}
  - to:
    - podSelector:
        matchLabels: {app: web}
    ports:
    - {protocol: TCP, port: 80}
EOF
```

</details>

**Check Task 4:**

```bash
kubectl get networkpolicy client-deny-egress client-allow-dns-web -o jsonpath='{range .items[*]}{.metadata.name}: types={.spec.policyTypes} egress={.spec.egress}{"\n"}{end}'
kubectl exec client -- wget -qO- --timeout=2 http://web | grep -o '<title>.*</title>'
kubectl exec client -- wget -qO- --timeout=2 "http://$(kubectl get pod probe -o jsonpath='{.status.podIP}'):80"
```

This shows `client-deny-egress` with empty `egress=`, `client-allow-dns-web` with one combined `kube-system` + `k8s-app: kube-dns` rule on UDP/TCP `53` and one `app: web` rule on TCP `80`, `<title>Welcome to nginx!</title>` for `http://web`, and `wget: download timed out` when `client` dials `probe`'s Pod IP on port `80`. A wrong policy splits `namespaceSelector` and `podSelector` into two `to` items, omits TCP `53`, edits `client-deny-egress`, or omits `to:` on port `80` (turning the `probe` timeout into `Connection refused`).

Remove the four policies before Task 5:

```bash
kubectl delete networkpolicy web-deny-ingress web-allow-client client-deny-egress client-allow-dns-web
```

### Task 5: Inspect Node Plumbing and Capture Live Packets

Inspect the practice `kind` node container (`kubedojo-cka55-control-plane`), never your own host.

**Goal:** Check `/etc/cni/net.d/`, `/opt/cni/bin/`, and kubelet's `clusterDNS` inside `kubedojo-cka55-control-plane`, compare `clusterDNS` with `kube-dns`'s ClusterIP and `kube-proxy`'s `mode`, and capture live port `80` traffic on `client` with an ephemeral `nicolaka/netshoot:v0.17` container (`--profile=netadmin`).

<details>
<summary>Hint</summary>

Read `clusterDNS` from `/var/lib/kubelet/config.yaml` with `docker exec kubedojo-cka55-control-plane`, check `kube-dns` and `kube-proxy` in `kube-system`, and run `kubectl debug client --attach --image=nicolaka/netshoot:v0.17 --profile=netadmin -- sh -c '...'` with a short background `curl` loop and `timeout 20 tcpdump -lnni eth0 -c 6 port 80 2>&1`.

</details>

<details>
<summary>Solution</summary>

```bash
docker exec kubedojo-cka55-control-plane ls /etc/cni/net.d/ /opt/cni/bin/
docker exec kubedojo-cka55-control-plane grep -A 1 clusterDNS /var/lib/kubelet/config.yaml
kubectl -n kube-system get svc kube-dns -o jsonpath='kubeDnsIP={.spec.clusterIP}{"\n"}'
kubectl -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\.conf}' | grep -E '^mode:'
kubectl debug client --attach --image=nicolaka/netshoot:v0.17 --profile=netadmin -- \
  sh -c '(for i in 1 2 3 4 5; do sleep 1; curl -s -m 2 -o /dev/null http://web; done) & timeout 20 tcpdump -lnni eth0 -c 6 port 80 2>&1'
```

</details>

**Check Task 5:**

```bash
kubectl -n kube-system get pods -l k8s-app=kube-dns -o wide
kubectl get pod client -o jsonpath='ephemeral={.spec.ephemeralContainers[*].name} caps={.spec.ephemeralContainers[*].securityContext.capabilities.add[*]}{"\n"}'
```

The Solution shows `10-kindnet.conflist`, `clusterDNS` matching `kubeDnsIP=10.96.0.10`, `mode: iptables`, and captured TCP port `80` handshake/HTTP packets (`Flags [S]`, `Flags [S.]`); Check confirms `coredns` Pods are Running and `client` carries a `debugger-...` ephemeral container with `caps=NET_ADMIN NET_RAW`. A wrong result leaves `ephemeral=` empty, shows a `clusterDNS`/`kube-dns` mismatch, or captures zero port `80` packets.

### Challenge: Triage and Fix a Two-Layer Outage

Create a broken `api` Service and a broken `api-restrict` NetworkPolicy on `app: web`:

```bash
kubectl expose deployment web --name=api --port=8080 --target-port=9090
kubectl apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: api-restrict
spec:
  podSelector:
    matchLabels: {app: web}
  policyTypes: [Ingress]
  ingress:
  - from:
    - podSelector:
        matchLabels: {run: wrong-client}
EOF
```

**Goal:** From `client`, calling `http://api:8080` times out. Without deleting `api-restrict`, diagnose every broken layer in order and repair both so `client` gets `<title>Welcome to nginx!</title>` from `http://api:8080` while `probe` still times out.

<details>
<summary>Hint</summary>

Check DNS for `api.network-lab.svc.cluster.local`, then inspect the `api` EndpointSlice YAML (notice its port) and `kubectl describe networkpolicy api-restrict` (notice its client selector). Fixing only `api-restrict` changes the error from a timeout to `Connection refused`, pointing straight at `service/api`'s `targetPort`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl get endpointslice -l kubernetes.io/service-name=api -o yaml
kubectl describe networkpolicy api-restrict
kubectl patch networkpolicy api-restrict --type=json \
  -p '[{"op":"replace","path":"/spec/ingress/0/from/0/podSelector/matchLabels","value":{"run":"client"}}]'
kubectl patch svc api --type=json -p '[{"op":"replace","path":"/spec/ports/0/targetPort","value":80}]'
```

</details>

**Check Challenge:**

```bash
kubectl get svc api -o jsonpath='port={.spec.ports[0].port} targetPort={.spec.ports[0].targetPort}{"\n"}'
kubectl exec client -- wget -qO- --timeout=2 http://api:8080 | grep -o '<title>.*</title>'
kubectl exec probe -- wget -qO- --timeout=2 http://api:8080
```

This prints `port=8080 targetPort=80`, `<title>Welcome to nginx!</title>` from `client`, and `wget: download timed out` from `probe` (after Task 5, `kubectl exec client` also notes that it defaulted to container `client`). A wrong fix leaves `targetPort=9090` (`Connection refused`), deletes `api-restrict` (letting `probe` succeed), or leaves `client` timing out.

### Cleanup

Remove the practice cluster and its kubeconfig file:

```bash
kind delete cluster --name kubedojo-cka55
rm -f "$HOME/kubedojo-cka55.yaml"
```

## Sources

Kubernetes behavior was verified on 2027-01-02 against Kubernetes 1.37 docs (`v1-37.docs.kubernetes.io`), tag `v1.37.0`, and the 1.33–1.37 changelogs; `kind` against `v0.33.0`; BusyBox against `1_36_1`. <!-- exam-version-literal: historical 1.33 1.37 -->

- [Services, Load Balancing, and Networking](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/) — flat Pod IP model and Pod-to-Pod networking without NAT.
- [Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/), [Service v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/service-resources/service-v1/), and [Create an External Load Balancer](https://v1-37.docs.kubernetes.io/docs/tasks/access-application-cluster/create-external-load-balancer/) — selectors, selectorless Services, `port`/`targetPort`, Headless and `ExternalName` Services, `healthCheckNodePort`, and `v1 Endpoints` deprecation since 1.33 ([`core/v1/lifecycle.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/lifecycle.go)). <!-- exam-version-literal: historical 1.33 --> <!-- exam-version-literal: example 1.37 -->
- [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions) and [EndpointSlice v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/service-resources/endpoint-slice-v1/) — `ready`, `serving`, and `terminating` conditions; [`endpointslice/utils.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/utils.go), [`printers.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go), and [`describe.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/describe/describe.go). <!-- exam-version-literal: example 1.37 -->
- [Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/), [Service Internal Traffic Policy](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service-traffic-policy/), and [Kubernetes v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) — `kube-proxy` modes (`iptables`, `nftables`, `ipvs`), `Local` vs `Cluster`, draining fallback, and `REJECT` vs `DROP` ([`pkg/proxy/topology.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/topology.go), [`pkg/proxy/healthcheck/service_health.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/healthcheck/service_health.go), [`pkg/proxy/iptables/proxier.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go)). <!-- exam-version-literal: example 1.37 -->
- [Network Policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/) — isolation directions, TCP/UDP/SCTP scope, additive union, resident node and localhost exceptions, `kubernetes.io/metadata.name`, `to`/`from` selector semantics, and existing connections.
- [DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/), [Debugging DNS Resolution](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/), [Customizing DNS Service](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/), [NodeLocal DNSCache](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/nodelocaldns/), [CoreDNS `kubernetes` plugin](https://coredns.io/plugins/kubernetes/), and [CoreDNS `loop` plugin](https://coredns.io/plugins/loop/) — `ClusterFirst`, `/etc/resolv.conf`, `ndots:5`, `k8s-app=kube-dns`, and `systemd-resolved` forwarding loops.
- [BusyBox 1.36.1 `nslookup.c`](https://github.com/mirror/busybox/blob/1_36_1/networking/nslookup.c), [`wget.c`](https://github.com/mirror/busybox/blob/1_36_1/networking/wget.c), and [`libbb/xconnect.c`](https://github.com/mirror/busybox/blob/1_36_1/libbb/xconnect.c) — BusyBox search-list behavior, `download timed out`, and `bad address`. <!-- exam-version-literal: example 1.36 -->
- [Debug Running Pods](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/), [`kubectl debug` reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_debug/), [`profiles.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/debug/profiles.go), and [`kubectl patch` reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_patch/). <!-- exam-version-literal: example 1.37 -->
- [ReplicaSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/#non-template-pod-acquisitions), [Ingress](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/), [Network Plugins](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/), [CNI Specification](https://www.cni.dev/docs/spec/), and [Version Skew Policy: kubectl](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl).
- [kind v0.33.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), [kind v0.24.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.24.0), [kind kube-proxy mode](https://kind.sigs.k8s.io/docs/user/configuration/#kube-proxy-mode), [`kindnetd/main.go` v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/kindnetd/cmd/kindnetd/main.go), and [`kube-network-policies` dataplane controller](https://github.com/kubernetes-sigs/kube-network-policies/blob/main/pkg/dataplane/controller.go).
- [CNCF CKA](https://www.cncf.io/training/certification/cka/) — CKA exam and Troubleshooting domain.

## Next Module

Continue to [Module 5.6: Service Troubleshooting](../module-5.6-services/) for a deeper dive into Service, Ingress, and LoadBalancer troubleshooting.
