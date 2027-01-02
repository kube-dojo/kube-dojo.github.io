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

> **Complexity**: `[COMPLEX]` - Multiple layers to debug
>
> **Time to Complete**: 50-60 minutes — an unmeasured planning estimate for the reading and the exercise; lab cluster creation and image pulls are excluded.
>
> **Prerequisites**: Module 5.1 (Methodology), Module 3.1-3.7 (Services & Networking)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Lesson checked against the Kubernetes 1.37 documentation, release notes and source on 2027-01-02; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: example 1.37 -->

---

## What You'll Be Able to Do

After this module, you will be able to:
- **Diagnose** pod-to-pod, pod-to-service, and external-to-service connectivity failures with layer-by-layer evidence instead of guesswork
- **Trace** a request through pod IP routing, DNS, Service virtual IPs, EndpointSlices, kube-proxy rules, and the CNI data plane
- **Fix** NetworkPolicy, DNS, selector, readiness, and port-mapping faults that break otherwise healthy workloads
- **Evaluate** whether a failure belongs to the application, Kubernetes Service plumbing, cluster DNS, CNI routing, or external infrastructure
- **Implement** repeatable network-debugging drills with `kubectl`, `wget`, `nslookup`, `ss`, `tcpdump`, and ephemeral debug containers

---

## Why This Module Matters

Hypothetical scenario: an application team reports that checkout Pods are healthy, database Pods are healthy, and the Service exists, yet requests from checkout to the database time out after a rollout. One engineer edits the Service, another restarts CoreDNS, and a third deletes a NetworkPolicy because each guess sounds plausible. The outage keeps shifting because nobody proved which network layer failed first.

Kubernetes networking feels hard because the path stays invisible until you test one boundary at a time. A request can fail inside the source Pod, during DNS resolution, during Service virtual-IP translation, at endpoint selection, across nodes in the Container Network Interface (CNI) plugin, at a NetworkPolicy rule, or outside the cluster at node routing and firewalls. Build a short chain of checks where each command confirms one layer or narrows the next layer to inspect.

This module trains that habit for the [CNCF CKA](https://www.cncf.io/training/certification/cka/) troubleshooting domain and for real clusters. Start from the failing source Pod, prove name lookup, prove direct IP reachability, prove Service-to-endpoint wiring, prove policy intent, and then check node, CNI, or external boundaries. On Linux in Kubernetes {{exam-version cka}}, `kube-proxy` still defaults to `iptables` mode when unset, `nftables` mode is a stable alternative, and some CNI plugins replace `kube-proxy` altogether ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-modes)). Every dataplane still fits this same layered chain.

Think of cluster networking as a road system: Pods are houses with unique addresses, DNS is the address book that turns names into addresses, Services are well-known intersections that forward traffic to a group of houses, NetworkPolicies are checkpoints that decide which traffic may pass, and the CNI plugin builds the roads between nodes. When traffic stops moving, inspect one checkpoint at a time instead of rebuilding every road at once.

## Networking Model and First Triage

In the [Kubernetes networking model](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/), each Pod (except `hostNetwork: true` Pods, which share the node's network namespace) gets its own IP address and can reach other Pods without application-level port mapping or NAT. That flat model keeps workloads portable across nodes, but different failures can produce similar errors. A timeout from `wget` can mean a NetworkPolicy dropped packets, a CNI route broke, a Local traffic policy dropped traffic on a node without a local backend, or an external firewall blocked the return path.

Separate name resolution, route reachability, Service translation, and application listening before editing any object. If DNS cannot resolve a name, Service debugging is premature. If a Pod IP answers while a Service ClusterIP fails, the Pod network works and the Service-to-endpoint path is the next suspect. If a Service works from one namespace and times out from another, inspect NetworkPolicies and selectors.

**Pause and predict:** If `nslookup web.network-lab.svc.cluster.local` returns a ClusterIP, and `wget http://web.network-lab.svc.cluster.local` returns `Connection refused`, which layer did you prove, and which layer should you check next?

<details>
<summary>Check your prediction</summary>

The successful `nslookup` proves name resolution for that FQDN; it does not prove the Service dataplane or the backend listener. A refused connection means something answered with an active rejection: either a backend Pod where no process listens on the target port, or a Service with zero usable endpoints, for which `kube-proxy` in `iptables` mode installs a `REJECT` rule ([kube-proxy iptables proxier v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go#L888-L898)). Check the Service's EndpointSlices, its `targetPort`, and the container listener next instead of restarting CoreDNS. <!-- exam-version-literal: example 1.37 -->

</details>

Write down the exact error text and the source Pod for every check so you can tell a changed failure apart from a changed test location.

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

Lower layers are prerequisites for higher ones. Pod-to-pod routing carries traffic between Pods and nodes; DNS turns Service names into addresses; `kube-proxy` or a CNI replacement maps a Service virtual IP (ClusterIP) to a usable backend Pod IP; external access adds Ingress controllers, NodePorts, cloud load balancers, and external firewalls on top.

Many production images are minimal or distroless, so they lack `curl`, `wget`, `dig`, `nslookup`, `ss`, or `tcpdump`. When the failing container lacks those tools, you can either run a separate debug Pod (such as `nicolaka/netshoot`, `busybox`, or the `dnsutils` Pod from [Debugging DNS Resolution](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/#create-a-simple-pod-to-use-as-a-test-environment)) or attach an [ephemeral debug container](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/#ephemeral-container) directly to the failing Pod so it shares the Pod's network namespace.

General syntax previews below use ALL-CAPS placeholders and `--dry-run=client` so copying a single line never creates or changes anything in your cluster:

```bash
# Syntax (preview only; drop --dry-run=client -o yaml and add --rm -it in a disposable lab for an interactive shell):
kubectl run DEBUG_POD --image=nicolaka/netshoot:v0.17 --restart=Never --dry-run=client -o yaml -- bash
kubectl run DEBUG_POD --image=busybox:1.36 --restart=Never --dry-run=client -o yaml -- sh
```

A separate debug Pod carries its own labels and namespace, so NetworkPolicies can treat it differently from the failing workload. When policy might be involved, prefer testing from the failing Pod itself or attaching an ephemeral container; before creating a separate debug Pod with workload-like labels, verify that those labels do not match any live Service or workload controller so the debug Pod cannot receive production requests or be acquired by a ReplicaSet ([ReplicaSet — Non-Template Pod acquisitions](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/#non-template-pod-acquisitions)).

Start every investigation with one concrete fault statement naming the source Pod, destination name, namespace, port, and observed error. "Service is down" is vague; "Pod `frontend-abc` in namespace `shop` times out connecting to `http://orders.shop.svc.cluster.local:8080`, while DNS resolves the name" quickly narrows the search.

| Observation | Layer Mostly Proven | Next Useful Check |
|-------------|---------------------|-------------------|
| Pod cannot resolve any cluster Service name | None above DNS | Check `/etc/resolv.conf`, CoreDNS Pods, `kube-dns` EndpointSlices, and DNS egress policy |
| Pod resolves Service name, but Service has no usable endpoints | DNS | Check Service selector, Pod labels, readiness, and EndpointSlice YAML conditions |
| Direct Pod IP answers, but Service ClusterIP fails | Pod network and listener | Check Service `port`/`targetPort`, EndpointSlices, traffic policy, and `kube-proxy` health |
| Same-node Pod traffic works, cross-node Pod traffic fails | Local node networking | Check CNI DaemonSet Pods on each node, routes, encapsulation, MTU, and inter-node firewalls |
| One namespace or client fails while another succeeds | Destination workload may be healthy | Check NetworkPolicy ingress rules on destination and egress rules on source |
| External client fails while in-cluster client succeeds | Internal Service path | Check Ingress, LoadBalancer, NodePort, `externalTrafficPolicy`, cloud firewall, and node reachability |

Do not blur the exact error text. A DNS `NXDOMAIN` (name does not exist), a DNS timeout, a TCP timeout, a TCP `Connection refused`, and an HTTP `503` point to different parts of the path. A TCP timeout usually indicates a packet drop, missing return route, or policy denial; `Connection refused` indicates an active rejection from a closed port or from `kube-proxy`'s no-endpoints `REJECT` rule; an HTTP error shows the TCP connection reached an application, proxy, or Ingress component.

## Pod, CNI, and DNS Failures

### Pod-to-Pod and CNI Checks

Pod-to-pod tests separate the application listener from cluster routing. List Pods with their IPs and nodes using `-o wide`, then test directly to a target Pod IP before involving a Service name. ICMP (`ping`) can be blocked by clusters or absent in minimal images, and a ClusterIP virtual address does not answer `ping`, so a TCP test to the target application port gives clearer evidence.

General syntax (read-only; replace ALL-CAPS placeholders with your cluster's names):

```bash
# Syntax: list Pod IPs and hosting nodes.
kubectl get pods -n NAMESPACE -o wide

# Syntax: test Pod-to-Pod reachability by IP and TCP port.
kubectl exec -n NAMESPACE SOURCE_POD -- ping -c 3 TARGET_POD_IP
kubectl exec -n NAMESPACE SOURCE_POD -- wget -qO- --timeout=2 http://TARGET_POD_IP:PORT
kubectl exec -n NAMESPACE SOURCE_POD -- nc -zv -w 2 TARGET_POD_IP PORT
```

To inspect packets inside a running Pod's network namespace without modifying its image, attach an ephemeral container with [`kubectl debug`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_debug/). `kubectl debug` has **no dry-run mode** and appends a non-removable ephemeral container to the target Pod until the Pod is deleted. Practice it in the disposable lab (Task 5), and in production use an explicitly selected context and an approved capture with only the required privilege:

```bash
# Syntax (mutates TARGET_POD; no dry-run mode—run against the disposable lab cluster in Task 5):
kubectl --context LAB_CONTEXT debug -n NAMESPACE TARGET_POD --attach --image=nicolaka/netshoot:v0.17 --profile=netadmin -- \
  timeout 20 tcpdump -lnni eth0 -c 6 port 80
```

Three `kubectl debug` details matter in Kubernetes {{exam-version cka}} ([`kubectl debug` reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_debug/), [`profiles.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/debug/profiles.go)): <!-- exam-version-literal: example 1.37 -->
- `--target=CONTAINER` asks the container runtime to share the target container's process namespace (which requires runtime support and is unnecessary for packet capture, because an ephemeral container already shares the Pod's network namespace).
- `--share-processes` applies together with `--copy-to` when copying a Pod, not to plain ephemeral containers.
- Linux packet capture (`tcpdump`) needs `NET_RAW` (not `NET_ADMIN`), while `kubectl debug`'s built-in `--profile=netadmin` adds both `NET_ADMIN` and `NET_RAW` and the default `general` profile adds neither. Because `NET_ADMIN` can modify the Pod's shared network stack, reserve `--profile=netadmin` for disposable labs or approved captures.

Read the failure pattern before changing anything. If no Pod can reach any other Pod, suspect the CNI plugin or node networking. If same-node traffic works while cross-node traffic fails, local bridges work while overlay encapsulation, inter-node routing, Maximum Transmission Unit (MTU) sizing, or node firewalls are broken. If ICMP works and TCP fails on one port, suspect NetworkPolicy, a wrong port, or a process that is not listening.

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

CNI troubleshooting spans Kubernetes API objects and node files ([CNI Specification](https://www.cni.dev/docs/spec/) for the JSON configuration format and `CNI_PATH`; [Network Plugins](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/) for Kubernetes CNI defaults). Through the API, check whether the CNI plugin's DaemonSet Pods are running on every node — list the DaemonSets instead of assuming one plugin name, because clusters differ (`kind` runs `kindnet`, while other clusters run Calico, Cilium, Flannel, or a cloud CNI). On a self-managed Linux node, `/etc/cni/net.d/` and `/opt/cni/bin/` are the common default directories for CNI configuration and plugin binaries, though a container runtime can be configured to use alternative directories. In a managed cluster you may not have node SSH access, so events like `FailedCreatePodSandBox` or Pods stuck in `ContainerCreating` are your API-level clues.

General syntax (read-only; replace ALL-CAPS placeholders):

```bash
# Syntax: find the CNI DaemonSet and inspect its Pods and logs.
kubectl -n kube-system get daemonsets
kubectl -n kube-system get pods -o wide
kubectl -n kube-system logs CNI_POD
```

On a real node (or inside the practice `kind` node container in Task 5), inspecting the container runtime's configured CNI directories (by default `/etc/cni/net.d/` and `/opt/cni/bin/`; [Network Plugins](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/)) confirms whether the CNI configuration and binaries are present; node-level CNI repairs are performed through the cluster's CNI installer or node administration procedure rather than ad-hoc edits.

| Issue | Symptom | Fix |
|-------|---------|-----|
| CNI Pods not running | New Pods stuck in `ContainerCreating` with sandbox errors | Deploy or repair the CNI plugin DaemonSet |
| CNI config missing | Pods cannot get IPs; node may report `NetworkReady=false` | Verify `/etc/cni/net.d/` and kubelet events, then restore CNI config |
| CNI binary missing | Runtime sandbox creation errors | Reinstall or repair CNI binaries in `/opt/cni/bin/` |
| CIDR overlap | IP conflicts or misrouted packets | Reconfigure non-overlapping Pod and host/network CIDRs |
| MTU mismatch | Small handshakes pass while larger responses stall or drop | Align CNI overlay MTU with the underlay path MTU |

### DNS and CoreDNS Checks

A Pod with the default `dnsPolicy: ClusterFirst` receives a `/etc/resolv.conf` configured by the kubelet ([DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#pod-s-dns-policy)). For an ordinary non-`hostNetwork` Pod without a node-local DNS cache, its `nameserver` points to the cluster DNS Service (`kube-dns`, kept under that name for backward compatibility, and backed by CoreDNS Pods in `kube-system` on `kubeadm` and `kind` clusters). Keep two exceptions in mind: a `hostNetwork: true` Pod with `ClusterFirst` falls back to `Default` unless you set `ClusterFirstWithHostNet`, and clusters running [NodeLocal DNSCache](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/nodelocaldns/) point `nameserver` at the node-local cache address. Its `search` line lists `<namespace>.svc.cluster.local svc.cluster.local cluster.local`, and `options ndots:5` tells standard C library resolvers to try those search domains before querying an absolute name whenever a name has fewer than five dots. That is why a normal application can reach the `data` Service in namespace `prod` using either `data.prod` or the fully qualified domain name (FQDN) `data.prod.svc.cluster.local`.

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

Test DNS from the failing source Pod itself, because testing from your workstation, a node, or another namespace changes both `/etc/resolv.conf` and NetworkPolicy scope. Test the FQDN first: if the FQDN resolves and a short name fails, check search paths, namespace spelling, or the lookup tool rather than CoreDNS zones. If cluster names resolve and external names fail, check CoreDNS upstream forwarding, node DNS, and egress policy.

Watch out for BusyBox `nslookup`. In the [BusyBox 1.36.1 `nslookup.c` source](https://github.com/mirror/busybox/blob/1_36_1/networking/nslookup.c), `add_query_with_search` appends `search` domains only when the queried name contains no dot at all, and it ignores `ndots`. Inside a `busybox:1.36` Pod: <!-- exam-version-literal: example 1.36 -->
- `nslookup web` resolves `web.network-lab.svc.cluster.local`, yet BusyBox queries every search domain at once, prints `NXDOMAIN` for the non-matching search domains, and exits non-zero — so read the answer lines, not the exit status.
- `nslookup web.network-lab` sends `web.network-lab` verbatim without search suffixes and fails (`NXDOMAIN`, or `SERVFAIL`/timeout if upstream DNS is unreachable), even while `wget http://web.network-lab` succeeds in the same Pod because `wget` uses the C library resolver (`ndots:5`).
- `nslookup web.network-lab.svc.cluster.local` (the FQDN) succeeds cleanly and exits `0`.

Treat a BusyBox `nslookup` failure on a dotted short name as a tool limit, not a CoreDNS outage: retest with the FQDN or use the `dnsutils` Pod from [Debugging DNS Resolution](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/#create-a-simple-pod-to-use-as-a-test-environment).

General syntax (read-only; replace ALL-CAPS placeholders):

```bash
# Syntax: inspect the Pod's resolver config.
kubectl exec -n NAMESPACE POD -- cat /etc/resolv.conf

# Syntax: test cluster DNS with FQDNs first (reliable in BusyBox and glibc clients).
kubectl exec -n NAMESPACE POD -- nslookup kubernetes.default.svc.cluster.local
kubectl exec -n NAMESPACE POD -- nslookup SERVICE.NAMESPACE.svc.cluster.local

# Syntax: test external DNS resolution.
kubectl exec -n NAMESPACE POD -- nslookup example.com
```

Because CoreDNS sits behind the `kube-dns` Service, DNS failures often turn into Service debugging for `kube-dns`. CoreDNS Pods carry the label `k8s-app=kube-dns` ([Debugging DNS Resolution](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/)). Check CoreDNS Pods, logs, the `coredns` ConfigMap, the `kube-dns` Service, and the `kube-dns` EndpointSlices.

General syntax (read-only):

```bash
# Syntax: inspect CoreDNS Pods, logs, Service, ConfigMap, and EndpointSlice conditions.
kubectl -n kube-system get pods -l k8s-app=kube-dns -o wide
kubectl -n kube-system logs -l k8s-app=kube-dns --tail=50
kubectl -n kube-system get svc kube-dns
kubectl -n kube-system get configmap coredns -o yaml
kubectl -n kube-system get endpointslice -l kubernetes.io/service-name=kube-dns -o yaml
```

| Issue | Symptom | Diagnosis | Fix |
|-------|---------|-----------|-----|
| CoreDNS not running | Cluster DNS queries time out | Check CoreDNS Pods and Deployment replicas | Repair Deployment or Pod scheduling failure |
| Wrong nameserver | DNS times out or hits wrong resolver | Check `/etc/resolv.conf` inside the Pod | Fix kubelet `clusterDNS` or Pod `dnsPolicy`/`dnsConfig` |
| CoreDNS forwarding loop | CoreDNS Pods in `CrashLoopBackOff` | `Loop ... detected` in CoreDNS logs | Point kubelet `resolvConf` or Corefile `forward` at a real upstream |
| Egress NetworkPolicy blocks DNS | DNS times out from selected Pods while unselected Pods resolve | Inspect egress NetworkPolicies selecting the client | Allow egress on UDP and TCP port `53` to CoreDNS Pods |
| High `ndots` latency | Slow external lookups | Inspect `ndots` in `/etc/resolv.conf` and query counts | Tune `dnsConfig` or use trailing dots where appropriate |

A common cluster DNS failure is a forwarding loop detected by the [CoreDNS `loop` plugin](https://coredns.io/plugins/loop/). At startup, the `loop` plugin sends a probe query; if the query returns more than twice, CoreDNS halts and Kubernetes restarts it in `CrashLoopBackOff`. On Linux hosts running `systemd-resolved`, `/etc/resolv.conf` often lists the local stub `127.0.0.53`; when a non-`hostNetwork` CoreDNS Pod inherits that address, `127.0.0.53` resolves to loopback inside the CoreDNS Pod's own network namespace, causing `forward . /etc/resolv.conf` in the Corefile to forward queries to itself ([Debugging DNS Resolution — Known issues](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/#known-issues)). The permanent repair on a real host is to point kubelet's `--resolv-conf` (or `resolvConf` in kubelet config) at the non-stub resolver file (`/run/systemd/resolve/resolv.conf` for `systemd-resolved`; `kubeadm` detects this automatically) or configure explicit upstream resolvers in the CoreDNS ConfigMap ([Customizing DNS Service](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/)). Removing the `loop` plugin hides the symptom without fixing the loop.

General syntax (read-only and `--dry-run=client` preview; replace ALL-CAPS placeholders):

```bash
# Syntax: inspect CoreDNS Deployment, loop errors, and forward directive.
kubectl -n kube-system get deployment coredns
kubectl -n kube-system describe pod -l k8s-app=kube-dns --show-events=true
kubectl -n kube-system logs -l k8s-app=kube-dns | grep -i loop
kubectl -n kube-system get configmap coredns -o jsonpath='{.data.Corefile}' | grep -n forward

# Syntax (preview only; --dry-run=client still reads the Deployment from LAB_CONTEXT—never run without --dry-run=client outside a disposable lab):
kubectl --context LAB_CONTEXT -n kube-system scale deployment coredns --replicas=2 --dry-run=client -o yaml
```

## Service, Policy, and External Paths

### Service Translation and EndpointSlices

A ClusterIP is a virtual IP that `kube-proxy` (or a CNI replacement) translates to a usable backend Pod IP ([Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)). For a controller-managed, selector-based ClusterIP Service, that path requires four things to align: the Service selector matches the backend Pod labels, the EndpointSlice lists usable endpoints, the Service `port` maps to the `targetPort` where the container listens, and `kube-proxy` programs those rules on the node. (A selectorless Service intentionally has no `.spec.selector` and routes to manually or controller-managed EndpointSlices instead; [Services without selectors](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#services-without-selectors).)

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

Compare DNS lookup, ClusterIP, and DNS-name requests from the failing Pod. Check the resolved DNS addresses first, then compare the same address family, port, and `Host` header: if DNS lookup fails while the ClusterIP works, DNS is broken while Service plumbing works (whereas an HTTP request by name can also differ from an IP request because of the `Host` header or dual-stack address family selection). If DNS resolves and the ClusterIP fails, check EndpointSlices, ports, readiness, traffic policy, policy rules, and `kube-proxy`. If a direct Pod IP on its backend `targetPort` works while the ClusterIP fails, check `port` vs `targetPort` and traffic policy before suspecting the application.

General syntax (read-only; replace ALL-CAPS placeholders):

```bash
# Syntax: compare ClusterIP vs DNS name from the same source Pod.
kubectl exec -n NAMESPACE POD -- wget -qO- --timeout=2 http://SERVICE_IP:PORT
kubectl exec -n NAMESPACE POD -- wget -qO- --timeout=2 http://SERVICE:PORT
kubectl exec -n NAMESPACE POD -- curl -s --connect-timeout 2 http://SERVICE:PORT
```

Inspect **EndpointSlices** (`discovery.k8s.io/v1`), not the legacy `v1 Endpoints` API. The `v1 Endpoints` API has been deprecated since Kubernetes v1.33 ([Service — Endpoints (deprecated)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#endpoints), [`core/v1/lifecycle.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/lifecycle.go#L41-L48)): it does not support dual-stack clusters, lacks fields for newer features such as `trafficDistribution`, truncates Services with more than 1000 endpoints, and causes `kubectl get endpoints` to print a deprecation warning. <!-- exam-version-literal: historical 1.33 --> <!-- exam-version-literal: example 1.37 -->

Read EndpointSlice output carefully, because different `kubectl` views hide different fields:
- `kubectl get endpointslice -l kubernetes.io/service-name=SERVICE` lists up to three addresses per row without conditions, and prints `<unset>` when the slice is empty ([`printers.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go#L891-L918)). A populated `ENDPOINTS` column does not prove any endpoint is ready. <!-- exam-version-literal: example 1.37 -->
- `kubectl describe endpointslice -l kubernetes.io/service-name=SERVICE` prints only the `Ready` condition under `Conditions:` — it hides `Serving` and `Terminating` ([`describe.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/describe/describe.go#L3171-L3177)). <!-- exam-version-literal: example 1.37 -->
- `kubectl get endpointslice -l kubernetes.io/service-name=SERVICE -o yaml` shows all condition fields that are set (`ready`, `serving`, and `terminating`; [EndpointSlices — Conditions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions)). In the [EndpointSlice v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/service-resources/endpoint-slice-v1/), an omitted (`nil`) `ready` or `serving` field is interpreted as `true`, and an omitted `terminating` field is interpreted as `false`.

Understanding those three conditions prevents false diagnoses during rollouts ([`endpointslice/utils.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/utils.go#L38-L50), [`pkg/proxy/topology.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/topology.go#L41-L88)): <!-- exam-version-literal: example 1.37 -->
- `serving` reflects the Pod's `Ready` condition (true when its readiness probe passes, even while the Pod is terminating).
- `terminating` is `true` once the Pod has a `deletionTimestamp`.
- `ready` is `serving && !terminating`, except when the Service sets `spec.publishNotReadyAddresses: true`, which marks selected Pods `ready: true` even when unready.
- By default, `kube-proxy` routes new connections to `ready: true` endpoints; however, if **no** `ready: true` endpoint is available (evaluated independently for `Cluster` and `Local` traffic policies), `kube-proxy` falls back to endpoints with `serving: true` and `terminating: true` so draining Pods can finish handling requests. Only when no usable (`ready: true` or fallback `serving && terminating`) endpoint exists does `kube-proxy` treat the backend set as empty.

What the client observes in `iptables` mode depends on whether usable endpoints exist anywhere in the cluster ([`pkg/proxy/iptables/proxier.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go#L886-L916)): <!-- exam-version-literal: example 1.37 -->
- **Zero usable endpoints cluster-wide:** `kube-proxy` installs a filter-table `REJECT` rule commented `"<namespace>/<service> has no endpoints"`. TCP clients receive `Connection refused` instead of waiting for a timeout, regardless of `Cluster` or `Local` traffic policy.
- **`internalTrafficPolicy: Local` with usable endpoints on other nodes, but none on the client's node:** `kube-proxy` installs a `DROP` rule commented `"<namespace>/<service> has no local endpoints"`. Clients on that node see a timeout, while clients on nodes with a local usable endpoint succeed ([Service Internal Traffic Policy](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service-traffic-policy/)).
- **`externalTrafficPolicy: Local` with usable endpoints on other nodes, but none on this node:** `kube-proxy` installs a `DROP` rule for external traffic on that node and does not forward it across nodes. For `LoadBalancer` Services with `externalTrafficPolicy: Local`, Kubernetes exposes a `healthCheckNodePort` ([Create an External Load Balancer](https://v1-37.docs.kubernetes.io/docs/tasks/access-application-cluster/create-external-load-balancer/), [Service v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/service-resources/service-v1/)): `kube-proxy` answers `200` when healthy and serving a local ready endpoint ([Virtual IPs — External traffic policy](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#external-traffic-policy)), and `503` when no local `ready: true` endpoint exists (including when local endpoints are only terminating; [`service_health.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/healthcheck/service_health.go)). For `Cluster` Services, load balancer health checks target `${NODE_IP}:10256/healthz` ([Virtual IPs — External traffic policy](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#external-traffic-policy)). <!-- exam-version-literal: example 1.37 -->

General syntax (read-only; replace ALL-CAPS placeholders):

```bash
# Syntax: inspect Service definition, EndpointSlices (all three conditions), selector, and Pods.
kubectl get svc -n NAMESPACE SERVICE
kubectl describe svc -n NAMESPACE SERVICE
kubectl get endpointslice -n NAMESPACE -l kubernetes.io/service-name=SERVICE
kubectl get endpointslice -n NAMESPACE -l kubernetes.io/service-name=SERVICE -o yaml
kubectl get svc -n NAMESPACE SERVICE -o jsonpath='{.spec.selector}{"\n"}'
kubectl get pods -n NAMESPACE -l SELECTOR -o wide --show-labels
```

| Issue | Symptom | Diagnosis | Fix |
|-------|---------|-----------|-----|
| Zero usable endpoints anywhere | `Connection refused` (in `iptables` mode) | EndpointSlice `ENDPOINTS` shows `<unset>`, or YAML shows `ready: false` and not serving-terminating | Fix selector, Pod labels, workload replicas, or readiness probe |
| Wrong selector | Empty EndpointSlice (`<unset>`) | Compare Service `.spec.selector` and Pod labels | Replace selector (null old keys or use JSON patch) or relabel Pods |
| Wrong `targetPort` | `Connection refused` | Compare Service `targetPort` with container listening port | Align `targetPort` with container listener |
| Pods unready (`ready: false`, `serving: false`) | Listed in `get endpointslice`, but unusable | Inspect EndpointSlice YAML (`-o yaml`), Pod conditions, and readiness probes | Repair application health or readiness probe |
| `internalTrafficPolicy: Local` with endpoints only on other nodes | Timeout from nodes without a local backend (`DROP`) | Check `.spec.internalTrafficPolicy` and Pod placement with `-o wide` | Run local backends on those nodes or switch to `Cluster` |
| `kube-proxy` unhealthy | Many Services fail on a node or cluster-wide | Inspect `kube-proxy` Pods and logs | Repair or restart `kube-proxy` |

General syntax (read-only):

```bash
# Syntax: check kube-proxy Pods and recent logs when multiple Services fail.
kubectl -n kube-system get pods -l k8s-app=kube-proxy -o wide
kubectl -n kube-system logs -l k8s-app=kube-proxy --tail=50
```

Selector and port bugs look tiny in YAML and break traffic completely. Watch out for default `kubectl patch` behavior: [`kubectl patch`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_patch/) defaults to strategic merge patch, which **merges** map keys in `.spec.selector` instead of replacing the map. Suppose a Deployment labels Pods `app.kubernetes.io/name: web`, while an older Service selects `app: web`. Patching `{"spec":{"selector":{"app.kubernetes.io/name":"web"}}}` with default strategic merge leaves **both** `app: web` and `app.kubernetes.io/name: web` in the selector, so the EndpointSlice stays empty! Either set the obsolete key to `null` in a strategic merge patch, or use `--type=json` to replace `/spec/selector` cleanly.

Similarly, suppose a Service exposes `port: 80` and forwards to `targetPort: 8080`, while the container listens on `80`. Confirm the container's listening port first, then set `targetPort` to `80` (matching the container listener).

General syntax (read-only and `--dry-run=client` previews; replace ALL-CAPS placeholders):

```bash
# Syntax: compare selector and Pod labels.
kubectl get svc -n NAMESPACE SERVICE -o jsonpath='{.spec.selector}{"\n"}'
kubectl get pods -n NAMESPACE --show-labels

# Syntax (preview only): replace selector cleanly using JSON patch (avoids keeping old selector keys).
kubectl patch svc -n NAMESPACE SERVICE --type=json --dry-run=client -o yaml \
  -p '[{"op":"replace","path":"/spec/selector","value":{"app.kubernetes.io/name":"web"}}]'

# Syntax (preview only): or null the old key explicitly in strategic merge patch.
kubectl patch svc -n NAMESPACE SERVICE --dry-run=client -o yaml \
  -p '{"spec":{"selector":{"app":null,"app.kubernetes.io/name":"web"}}}'
```

```bash
# Syntax: check Service ports and verify the container's listening port.
kubectl get svc -n NAMESPACE SERVICE -o jsonpath='{.spec.ports}{"\n"}'
kubectl exec -n NAMESPACE POD -- ss -tlnp

# Syntax (preview only): fix targetPort to 80 to match a container listening on port 80.
kubectl patch svc -n NAMESPACE SERVICE --dry-run=client -o yaml \
  -p '{"spec":{"ports":[{"port":80,"protocol":"TCP","targetPort":80}]}}'
```

### kube-proxy Modes and Their State

On Linux, `kube-proxy` supports three modes: `iptables`, `nftables`, and `ipvs` (Windows uses `kernelspace`) ([Virtual IPs — Proxy modes](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-modes)). In Kubernetes {{exam-version cka}}:
- `iptables` remains the default when no mode is configured, and `kube-proxy` logs a warning when started without an explicit mode because a future release plans to change the default to `nftables` ([Kubernetes v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md)). Both `kubeadm` 1.37 and `kind` v0.33.0 configure `mode: iptables` by default ([kind kube-proxy mode](https://kind.sigs.k8s.io/docs/user/configuration/#kube-proxy-mode)). <!-- exam-version-literal: example 1.37 -->
- `nftables` mode has been GA since Kubernetes 1.33 and is the recommended modern mode on Linux kernels 5.13+. <!-- exam-version-literal: historical 1.33 -->
- `ipvs` mode has been deprecated since Kubernetes 1.35; the upstream docs plan to disable it by default in 1.40 (behind the `KubeProxyIPVS` feature gate) and remove it in 1.43 ([Virtual IPs — IPVS proxy mode](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-mode-ipvs)). <!-- exam-version-literal: historical 1.35 1.40 1.43 -->

General syntax (read-only):

```bash
# Syntax: read kube-proxy's configured mode on kubeadm and kind clusters.
kubectl -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\.conf}' | grep -E '^mode:'
```

On a Linux node running `iptables` mode (practiced inside the `kind` node container in Task 2), `iptables-save` shows the rules for a Service; on `nftables` mode, inspect with `nft list ruleset`. Treat `kube-proxy` as a later suspect: when a single Service has no endpoints or a wrong `targetPort`, `kube-proxy` is faithfully implementing the broken API spec. Some CNI plugins replace `kube-proxy` completely, in which case `kube-proxy` Pods are absent and you use that CNI plugin's inspection tools.

### NetworkPolicy Direction and DNS Egress

A [NetworkPolicy](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#the-two-sorts-of-pod-isolation) controls TCP, UDP, and SCTP traffic and isolates a Pod independently for **ingress** (incoming connections) and **egress** (outgoing connections); ICMP handling is implementation-dependent, and `hostNetwork` Pods can be treated as node traffic ([Network Policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/)). A Pod becomes isolated for a direction only when at least one NetworkPolicy selects that Pod and includes that direction in `policyTypes`. Within one direction for one Pod, applicable policies combine **additively**: traffic is allowed if any applicable policy allows it. Between two Pods, a connection succeeds only when applicable egress rules on the source Pod **and** applicable ingress rules on the destination Pod both permit it; reply traffic for an allowed connection is implicitly allowed.

Keep two important exceptions in mind from the [Kubernetes 1.37 NetworkPolicy docs](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#what-you-can-t-do-with-network-policies-at-least-not-yet): <!-- exam-version-literal: example 1.37 -->
1. **Resident node and localhost exception:** Traffic to and from a Pod's own resident node (such as kubelet HTTP readiness and liveness probes) is always allowed, and Pods cannot block localhost/loopback traffic (`127.0.0.1` / `::1`). A passing kubelet probe therefore does **not** disprove ingress isolation!
2. **Plugin enforcement and timing:** Kubernetes validates and stores NetworkPolicy objects even when the cluster's network plugin does not enforce them. Enforcement is also asynchronous after `apply`, and whether a policy change closes already-open connections is implementation-defined ([NetworkPolicy's impact on existing connections](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#networkpolicy-s-impact-on-existing-connections)), so retest with a new connection after each change.

```mermaid
flowchart TD
    A["No NetworkPolicy selects the Pod for a direction"] --> B["Non-isolated: all connections allowed in that direction"]
    C["A NetworkPolicy selects the Pod and lists the direction in policyTypes"] --> D["Isolated for that direction:"]

    D --> E["Ingress rules: who may connect TO this Pod<br>(resident node and localhost still allowed)"]
    D --> F["Egress rules: where this Pod may connect TO<br>(resident node and localhost still allowed)"]

    E -.-> G["No ingress rules -> TCP/UDP/SCTP from other Pods and external sources denied<br>(ICMP is CNI-dependent; hostNetwork sources may count as node traffic)"]
    F -.-> H["No egress rules -> outbound TCP/UDP/SCTP to Pods/Services/DNS denied"]

    I["Additive union applies within ONE Pod and ONE direction"]
```

*Diagram caption: the additive union applies to multiple policies for one Pod in one direction. A Pod-to-Pod connection still requires permission on both the source's egress side and the destination's ingress side.*

General syntax (read-only; replace ALL-CAPS placeholders):

```bash
# Syntax: inspect NetworkPolicies across the cluster or in one namespace.
kubectl get networkpolicy -A
kubectl get networkpolicy -n NAMESPACE
kubectl describe networkpolicy POLICY_NAME -n NAMESPACE
kubectl get networkpolicy POLICY_NAME -n NAMESPACE -o jsonpath='{.spec.podSelector}{"\n"}'
```

| Issue | Symptom | Fix |
|-------|---------|-----|
| Egress blocks DNS | DNS times out from selected Pods while unselected Pods resolve | Add an egress allow to CoreDNS on UDP and TCP port `53` |
| Ingress too restrictive | Expected clients time out while resident-node probes still pass | Add an ingress rule matching the client's labels and namespace |
| Missing `namespaceSelector` | Cross-namespace clients blocked | Add `namespaceSelector` alongside `podSelector` |
| Wrong `podSelector` | Policy misses target Pods or isolates the wrong Pods | Fix `.spec.podSelector` and verify matching Pods |
| Split `to`/`from` items | Policy allows far more traffic than intended (OR instead of AND) | Put `namespaceSelector` and `podSelector` in the same list item |

When isolating egress, check the Pod's actual DNS resolver first (CoreDNS Pods vs [NodeLocal DNSCache](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/nodelocaldns/)) and how your CNI evaluates egress policies relative to Service DNAT. On clusters where Pods query CoreDNS Pods directly and the CNI enforces post-DNAT Pod IPs (including this module's `kind` lab), allow UDP and TCP port `53` to `kube-system` via `kubernetes.io/metadata.name` (an immutable label the control plane maintains on every namespace; [Targeting a Namespace by its name](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#targeting-a-namespace-by-its-name)) and CoreDNS via `k8s-app: kube-dns`. Pay close attention to YAML dashes ([Behavior of to and from selectors](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#behavior-of-to-and-from-selectors)): putting `namespaceSelector` and `podSelector` in the **same** `-` item means **AND** (Pods labeled `k8s-app: kube-dns` inside `kube-system`), whereas putting a second `-` before `podSelector` means **OR** (any Pod in `kube-system`, OR any Pod labeled `k8s-app: kube-dns` in the policy's own namespace). Remember that applying any policy with `policyTypes: [Egress]` makes every selected Pod egress-isolated, blocking outbound database, API, and external traffic unless separate egress rules allow it — scope `podSelector` to the intended Pods rather than `{}` on a live namespace:

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-dns
spec:
  podSelector:
    matchLabels:
      app: SAMPLE_APP  # Scope to intended Pods; policyTypes: [Egress] isolates every selected Pod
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

### External Access

External connectivity depends heavily on the hosting infrastructure. For outbound traffic, prove DNS first, then prove raw IP reachability without DNS, then compare Pod behavior with node behavior. For inbound traffic, separate `NodePort`, `LoadBalancer`, and `Ingress` ([Service — Service type](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#publishing-services-service-types), [Ingress](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/)). A `LoadBalancer` stuck in `<pending>` points to missing cloud-controller or provider integration; an `Ingress` hitting the default backend often points to a missing or mismatched `Host` header, path rule, TLS secret, or IngressClass.

General syntax (read-only; replace ALL-CAPS placeholders):

```bash
# Syntax: diagnose outbound connectivity from a Pod.
kubectl exec -n NAMESPACE POD -- wget -qO- --timeout=5 http://example.com
kubectl exec -n NAMESPACE POD -- nslookup example.com
kubectl exec -n NAMESPACE POD -- nc -zv -w 3 EXTERNAL_IP 443

# Syntax: test inbound NodePort, LoadBalancer (IP or hostname), or Ingress (send Host header for Ingress).
curl -sS --connect-timeout 3 http://NODE_IP:NODE_PORT
kubectl get svc -n NAMESPACE SERVICE -o jsonpath='{range .status.loadBalancer.ingress[*]}{.ip}{.hostname}{"\n"}{end}'
curl -sS --connect-timeout 3 http://LB_ADDRESS
curl -sS --connect-timeout 3 -H "Host: HOSTNAME" http://INGRESS_IP
```

| Issue | Check | Fix |
|-------|-------|-----|
| Outbound NAT or CNI egress broken | Compare Pod IP test vs node curl test | Check CNI egress / masquerade rules and node routing |
| Cloud firewall blocking | Security groups, firewall rules, and packet counters | Open only the required ports and sources |
| No route to internet | Node routing table and default gateway | Repair node routing outside Kubernetes |
| `LoadBalancer` `<pending>` | Service events and cloud-controller-manager logs | Fix cloud provider integration or use a supported Service type |
| Some nodes never answer external traffic | `externalTrafficPolicy: Local`, Pod placement, and `healthCheckNodePort` | Expected on nodes with no local usable endpoint; check load balancer health probes |

### Worked Example: Following One Failed Request

Hypothetical scenario: a `frontend` Pod in namespace `shop` times out calling `http://orders.shop.svc.cluster.local:8080`. Resist jumping straight to CoreDNS or `kube-proxy`; write down the exact fault statement (source Pod, destination FQDN, port `8080`, timeout) and walk the boundaries in order.

1. **Check DNS from `frontend`:** Inspect `/etc/resolv.conf` and run `nslookup orders.shop.svc.cluster.local`. If it returns the `orders` ClusterIP, DNS lookup for that FQDN works — move on instead of tuning CoreDNS. If a short name fails while the FQDN works, check search domains or BusyBox `nslookup` behavior. If both time out, inspect CoreDNS and DNS egress policies.
2. **Inspect the Service and EndpointSlices:** With default CoreDNS settings, an ordinary ClusterIP Service still resolves in DNS even when it has zero endpoints, because DNS records come from the Service object rather than from Pods (headless Services depend on endpoint addresses, and CoreDNS configured with `ignore empty_service` returns `NXDOMAIN` for an empty Service; [CoreDNS kubernetes plugin](https://coredns.io/plugins/kubernetes/)). Read `kubectl get svc orders -n shop` and `kubectl get endpointslice -n shop -l kubernetes.io/service-name=orders -o yaml`. Check the Service `type`, `port`/`targetPort`, selector, and every endpoint's `ready`, `serving`, and `terminating` conditions.
   - If the EndpointSlice is empty (`<unset>`), compare `.spec.selector` with Pod labels. Remember that in `iptables` mode an empty Service normally yields `Connection refused` rather than a timeout, so a timeout already hints that endpoints exist or packets are dropped.
   - If endpoints exist with `ready: false` and `serving: false`, inspect readiness probes and Pod events. Remember that if all remaining endpoints are `serving: true` and `terminating: true`, `kube-proxy` can still route to them during draining.
   - Watch for **named ports**: if `targetPort` uses a name such as `http`, that exact port name must exist on the selected Pods.
3. **Test a selected Pod IP directly from `frontend`:** Use the EndpointSlice's resolved backend port (`TARGET_PORT`, which may differ from the Service port `8080`) for the direct Pod probe and port `8080` for the ClusterIP probe. If `http://POD_IP:TARGET_PORT` answers while the Service ClusterIP fails, the application listener and Pod route work; inspect Service `port`/`targetPort`, `internalTrafficPolicy: Local`, and `kube-proxy`. If the direct Pod IP also times out, focus on NetworkPolicy, CNI routing, or node firewalls.
4. **Check NetworkPolicy on both ends:** Test whether another Pod in `shop` or another namespace sees the same timeout. Inspect ingress policies selecting `orders` and egress policies selecting `frontend`. If `frontend` can reach an IP directly yet cannot resolve names, check for an egress policy missing UDP/TCP `53` to the Pod's resolver (for example, `kube-system` / `k8s-app=kube-dns`).
5. **Check node placement, CNI, MTU, and `kube-proxy`:** Compare same-node vs cross-node behavior with `kubectl get pods -n shop -o wide`. Same-node success with cross-node failure points to CNI routes, overlay encapsulation, MTU mismatch (small handshakes pass while larger responses stall), inter-node firewalls, or `internalTrafficPolicy: Local`. Suspect `kube-proxy` only when many Services fail from a node or rules disagree with healthy EndpointSlices.
6. **Check special Service types and dual-stack:**
   - **Headless Services (`clusterIP: None`):** DNS returns Pod IPs directly instead of a ClusterIP virtual IP, so `kube-proxy` ClusterIP translation is not in the path ([Service — Headless Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#headless-services)).
   - **ExternalName Services:** DNS returns a `CNAME` to an external hostname and the control plane creates no EndpointSlices, so missing EndpointSlices are expected ([Service — type: ExternalName](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#externalname)).
   - **Dual-stack Services:** Each address family (`IPv4` and `IPv6`) gets its own EndpointSlice, so record which address family DNS returned and which one the client tried.
7. **Use targeted packet capture and minimal fixes:** Only after narrowing the suspect, run an approved capture with minimal required privilege (in a disposable lab, `kubectl debug --profile=netadmin` with `tcpdump`) to ask a specific question ("do port `8080` packets arrive at `orders`?"). In the exam and in production, apply the smallest change that fixes the proven fault and retest from the exact same source, destination, and port. Keep in mind that separate control-plane objects can look right while node data-plane rules are stale, and that running debug commands can alter cache or timing behavior — record observations in order.

## Patterns & Anti-Patterns

Repeatable network troubleshooting turns vague complaints into a fixed sequence of small proofs starting from the failing source Pod.

| Pattern | When to Use | Why It Works | Scaling Consideration |
|---------|-------------|--------------|-----------------------|
| Source-based testing | Any Pod connectivity complaint | Preserves namespace, labels, `/etc/resolv.conf`, and policy context | Prefer the failing Pod or an ephemeral container; verify labels before adding a separate debug Pod |
| EndpointSlice-first Service checks | Service resolves in DNS, but traffic fails | Reveals selector mismatches, readiness, and draining states directly | Inspect `-o yaml` for `ready`, `serving`, and `terminating` conditions |
| Directional NetworkPolicy checks | Traffic times out selectively | Ingress and egress isolation are independent | Maintain policy maps for busy namespaces |
| Direct Pod IP vs ClusterIP comparison | Unsure whether Service translation broke | Proves listener and Pod route before virtual-IP translation | Automate direct and Service smoke checks in staging |

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Restarting CoreDNS or `kube-proxy` first | Disrupts healthy components and destroys evidence | Prove DNS, EndpointSlices, listener, and policy state first |
| Testing from an unrelated debug Pod | Different namespace and labels bypass the real NetworkPolicy | Test from the affected source Pod or attach an ephemeral container |
| Treating `Connection refused` as a CNI drop | Something actively rejected the port (closed listener or empty Service `REJECT`) | Check EndpointSlices, `targetPort`, and listener before CNI |
| Reading only `kubectl get` or `describe endpointslice` | `get` hides all conditions; `describe` hides `Serving` and `Terminating` | Run `kubectl get endpointslice ... -o yaml` |
| Assuming a passing kubelet probe disproves ingress policy | NetworkPolicy still allows traffic from the Pod's resident node | Test from a peer Pod that the policy denies |
| Trusting BusyBox `nslookup` `NXDOMAIN` on a dotted short name | BusyBox skips `search` domains when a name contains a dot | Retest with the FQDN or `dnsutils` |
| Assuming a stored NetworkPolicy is enforced | API stores policies even if the CNI ignores them | Prove enforcement with one allowed and one denied traffic test to the same destination |
| Hard-coding ClusterIPs during a DNS issue | Bypasses service discovery and breaks when Services recreate | Repair CoreDNS, `kube-dns` endpoints, or DNS egress rules |

## Decision Framework

Follow the first verified symptom down one branch until you prove or eliminate that layer, then move on.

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

| Symptom | First Syntax Check (replace CAPS placeholders) | Likely Branch | Do Not Do Yet |
|---------|------------------------------------------------|---------------|---------------|
| DNS name times out | `kubectl exec -n NAMESPACE POD -- nslookup SERVICE.NAMESPACE.svc.cluster.local` | DNS or DNS egress policy | Do not edit Service ports |
| DNS resolves, TCP `Connection refused` | `kubectl get endpointslice -n NAMESPACE -l kubernetes.io/service-name=SERVICE -o yaml` | Selector, labels, readiness, `targetPort` | Do not restart CoreDNS |
| Direct Pod IP works, ClusterIP fails | `kubectl describe svc -n NAMESPACE SERVICE` | Ports, EndpointSlices, traffic policy, `kube-proxy` | Do not rebuild the app image |
| One client/namespace works, another times out | `kubectl get networkpolicy -A` | NetworkPolicy ingress/egress selectors | Do not delete all policies |
| Internal works, external fails | `kubectl get ingress,svc -n NAMESPACE` | Ingress, LoadBalancer, NodePort, firewall | Do not relabel Pods first |

## Did You Know?

- On Linux in Kubernetes 1.37, `kube-proxy` still defaults to `iptables` mode because a future release plans to switch the default to `nftables`, and `ipvs` mode has been deprecated since 1.35 ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/#proxy-modes)); `kube-proxy` logs a warning in 1.37 if no mode is explicitly configured ([Kubernetes v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md)). <!-- exam-version-literal: historical 1.35 1.37 -->
- Cluster DNS uses a Service named `kube-dns` and CoreDNS Pods labeled `k8s-app=kube-dns` for backward compatibility with the original kube-dns add-on ([Debugging DNS Resolution](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/)).
- Even under a default-deny ingress NetworkPolicy, a Pod still accepts traffic from its resident node (including kubelet probes) and over localhost ([Network Policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#what-you-can-t-do-with-network-policies-at-least-not-yet)).
- The `v1 Endpoints` API has been deprecated since Kubernetes v1.33; use `EndpointSlice` (`discovery.k8s.io/v1`) and inspect `-o yaml` when you need `ready`, `serving`, and `terminating` together ([Service — Endpoints (deprecated)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#endpoints)). <!-- exam-version-literal: historical 1.33 -->

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Not checking EndpointSlices | The Service object exists, so routing looks present | Inspect EndpointSlice YAML (`-o yaml`) before touching DNS or CNI |
| Trusting `kubectl describe endpointslice` for draining | `describe` prints only `Ready` and hides `Serving` and `Terminating` | Use `kubectl get endpointslice -l kubernetes.io/service-name=SERVICE -o yaml` |
| Patching a new selector key with default strategic merge | Strategic merge keeps old keys in `.spec.selector`, so both keys must match | Null the old key or use `--type=json` to replace `/spec/selector` |
| Forgetting DNS in egress NetworkPolicy | Egress isolation blocks UDP and TCP port `53` unless explicitly allowed | Add an egress rule with `namespaceSelector` (`kube-system`) and `podSelector` (`k8s-app: kube-dns`) in one `to` item |
| Splitting `namespaceSelector` and `podSelector` across two `-` items | Two items are ORed instead of ANDed, opening far more traffic than intended | Put both selectors inside a single `-` item under `to:` or `from:` |
| Ignoring `Local` vs empty-Service behavior | `Local` drops when endpoints exist elsewhere, but an empty Service rejects (`REJECT`) | Check whether usable endpoints exist anywhere before blaming node placement |
| Confusing `port` and `targetPort` | Service accepts one port and forwards to another container port | Match `targetPort` to the port where the container actually listens |
| Testing from the wrong Pod | Debug Pods in another namespace have different labels and policies | Test from the affected source Pod or attach an ephemeral container |

## Quiz

<details>
<summary>Question 1: A frontend Pod resolves <code>api.shop.svc.cluster.local</code>, and <code>wget</code> returns <code>Connection refused</code>. What do you check next, and why?</summary>

DNS resolution for that FQDN already succeeded, so check Service translation and the backend listener next. Inspect the Service and its EndpointSlice YAML (syntax: `kubectl get endpointslice -n NAMESPACE -l kubernetes.io/service-name=SERVICE -o yaml` and `kubectl describe svc -n NAMESPACE SERVICE`). `Connection refused` means something actively rejected the port: either the Service has zero usable endpoints (which `kube-proxy` in `iptables` mode rejects with a `REJECT` rule) or traffic reached a Pod where no process listens on `targetPort`.

</details>

<details>
<summary>Question 2: After adding an egress NetworkPolicy, selected Pods cannot resolve internal or external names, while direct IP requests still work. How do you fix it?</summary>

Egress isolation blocked DNS packets to CoreDNS while leaving routing intact. Confirm the policy selects those Pods, then add an egress rule allowing UDP and TCP port `53` to CoreDNS Pods using `namespaceSelector` (`kubernetes.io/metadata.name: kube-system`) and `podSelector` (`k8s-app: kube-dns`) inside the **same** `to` item, alongside the specific application destinations those Pods need.

</details>

<details>
<summary>Question 3: During a rollout, all remaining endpoints in a Service's EndpointSlice show <code>ready: false</code>, <code>serving: true</code>, and <code>terminating: true</code>. Will <code>kube-proxy</code> automatically reject new connections?</summary>

No. When no `ready: true` endpoint is available, Kubernetes {{exam-version cka}} `kube-proxy` falls back to endpoints that have both `serving: true` and `terminating: true` (for both `Cluster` and `Local` traffic policies) so draining backends can finish serving traffic ([`pkg/proxy/topology.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/topology.go#L41-L88)). To see `serving` and `terminating` alongside `ready`, inspect the EndpointSlice with `-o yaml` rather than `kubectl describe endpointslice`. <!-- exam-version-literal: example 1.37 -->

</details>

<details>
<summary>Question 4: A Service has <code>internalTrafficPolicy: Local</code>. On a node with no local backend Pod, when does a client see a timeout versus <code>Connection refused</code> in <code>iptables</code> mode?</summary>

When usable endpoints exist on **other** nodes in the cluster and none exist on the client's node, `kube-proxy` in `iptables` mode installs a `DROP` rule (`has no local endpoints`), so the client times out. When **zero** usable endpoints exist anywhere in the cluster, `kube-proxy` installs a `REJECT` rule (`has no endpoints`), so the client receives `Connection refused` instead of timing out ([`pkg/proxy/iptables/proxier.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go#L886-L916)). <!-- exam-version-literal: example 1.37 -->

</details>

<details>
<summary>Question 5: A Service selects <code>app: web</code> while new Pods are labeled only <code>app.kubernetes.io/name: web</code>. Why can a default <code>kubectl patch</code> adding <code>app.kubernetes.io/name: web</code> leave the EndpointSlice empty?</summary>

`kubectl patch` defaults to strategic merge patch, which merges keys inside `.spec.selector` instead of replacing the map. The Service ends up requiring **both** `app: web` and `app.kubernetes.io/name: web`, which matches no Pod. Remove the old key by setting `"app": null` in the strategic merge patch or replace `/spec/selector` with `--type=json`.

</details>

<details>
<summary>Question 6: You apply a deny-all ingress NetworkPolicy to <code>web</code> Pods, yet the kubelet's HTTP readiness probe on port 80 keeps passing. Does that prove the CNI plugin ignores NetworkPolicy?</summary>

No. In Kubernetes {{exam-version cka}}, the NetworkPolicy API cannot block traffic from a Pod's own resident node (where the kubelet runs) or over localhost ([Network Policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#what-you-can-t-do-with-network-policies-at-least-not-yet)). To test enforcement, send traffic from another Pod that the policy denies, paired with an allowed control connection to the same Service and port.

</details>

<details>
<summary>Question 7: CoreDNS Pods are in <code>CrashLoopBackOff</code> and their logs report a detected loop. What caused it, and what is the permanent fix?</summary>

The CoreDNS `loop` plugin detected that its startup probe query looped back to CoreDNS and halted the process ([CoreDNS loop plugin](https://coredns.io/plugins/loop/)). This typically happens when `forward . /etc/resolv.conf` points at a local stub resolver such as `systemd-resolved`'s `127.0.0.53`. Permanently fix it by pointing kubelet's `resolvConf` at the non-stub file (`/run/systemd/resolve/resolv.conf` with `systemd-resolved`) or forwarding to explicit upstream resolvers; deleting the `loop` plugin only hides the loop.

</details>

<details>
<summary>Question 8: From a BusyBox Pod, <code>nslookup web.shop</code> returns <code>NXDOMAIN</code>, while <code>nslookup web.shop.svc.cluster.local</code> and <code>wget -qO- http://web.shop</code> both work. Is cluster DNS broken?</summary>

No. BusyBox's `nslookup` appends `search` domains only to names containing no dot and ignores `ndots`, so it queried `web.shop` unchanged ([BusyBox 1.36.1 `nslookup.c`](https://github.com/mirror/busybox/blob/1_36_1/networking/nslookup.c)). `wget` uses the C library resolver, which applies `ndots:5` and the search list to resolve `web.shop.svc.cluster.local`. Use the FQDN or `dnsutils` as your DNS proof. <!-- exam-version-literal: example 1.36 -->

</details>

## Hands-On Exercise: Network Troubleshooting

This exercise creates a private, disposable [kind](https://kind.sigs.k8s.io/) cluster, verifies a healthy baseline, repairs a broken Service (selector mismatch plus wrong `targetPort`), enforces ingress and egress NetworkPolicies one direction at a time, and traces node-level CNI, DNS, `kube-proxy`, and live `tcpdump` capture.

Every task below has a **Goal**, a **Hint**, a hidden **Solution**, and a short **Check** that shows the live cluster state alongside what a right solution produces and how a wrong one looks. Try solving each task yourself before opening the hidden Solution.

### Setup

Use one Bash 4+ terminal for the whole exercise. You need Docker (with a running daemon), `kind` v0.33.0, GNU/POSIX `timeout`, and `kubectl` 1.36–1.38 (within one minor version of the Kubernetes 1.37 node image; [Version Skew Policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl)). <!-- exam-version-literal: example 1.36 1.37 1.38 -->

Setup checks every required tool (`bash` 4+, `docker` as a real executable rather than an alias/function, `kind`, `kubectl` 1.36–1.38, `timeout`, `grep`, `sed`, `tr`, `mktemp`, `find`, `sort`, `diff`, and a running Docker daemon ID) **before** creating any directory or setting any variable. It creates a private `/tmp/cka-netlab.XXXXXXXX` folder, writes `docker-id`, creates the disposable `kindest/node:v1.37.0` cluster ([kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), pinned in `docs/pins/kubernetes.yaml`) with its own kubeconfig and `kubectl` cache inside that folder, records the control-plane container ID in `node-id`, deploys `web` (`nginx:1.30`, 2 replicas), `service/web`, `client` (`busybox:1.36`), and `probe` (`busybox:1.36`), and waits until `client` and `probe` resolve `web.network-lab.svc.cluster.local` and fetch `<title>Welcome to nginx!</title>` over HTTP. <!-- exam-version-literal: example 1.36 1.38 -->

Setup defines five helpers and one node variable for the tasks: `netlab` runs `kubectl` pinned to this lab's `--kubeconfig`, `--cache-dir`, `--context`, and `network-lab` namespace with `KUBERC=off` so your personal [`kuberc`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/kuberc/#disable-kuberc) defaults cannot redirect commands; `netlab_save` atomically writes a command's output into `NETLAB_DIR` only after the command succeeds; `netlab_must_fail` confirms a `netlab` command fails with an expected error; `netlab_wait_until` and `netlab_wait_fail` retry within a wall-clock deadline; and `NETLAB_NODE` names the practice `kind` node container. Two separate flags guard the lifecycle: `NETLAB_CREATED` stores this run's cluster name only after `kind create cluster` creates it (opening Cleanup), while `NETLAB_READY=true` opens `netlab` and the exercise tasks only after the final live HTTP baseline passes.

```bash
_netlab_k() {
  KUBERC=off KUBECTL_KUBERC=false command timeout "${NETLAB_CALL_TIMEOUT:-120}" kubectl \
    --kubeconfig "${NETLAB_DIR:?run Setup first}/kubeconfig" \
    --cache-dir "${NETLAB_DIR:?run Setup first}/cache" \
    --context "kind-${NETLAB_CLUSTER:?run Setup first}" \
    --namespace network-lab "$@"
}
netlab() {
  [[ ${NETLAB_READY:-} == true ]] || {
    echo 'Setup did not finish; fix the error or run Cleanup, then re-run Setup.' >&2
    return 1
  }
  _netlab_k "$@"
}
netlab_save() {  # usage: netlab_save <filename> <cmd...>
  [[ ${NETLAB_READY:-} == true ]] || { echo 'Setup did not finish; fix the error or run Cleanup, then re-run Setup.' >&2; return 1; }
  local tmp out
  out=$("${@:2}") || return 1
  tmp=$(mktemp "${NETLAB_DIR:?run Setup first}/.${1:?}.XXXXXX") || return 1
  if ! { printf '%s\n' "$out" > "${tmp:?}" && mv -f -- "$tmp" "${NETLAB_DIR:?run Setup first}/$1"; }; then
    rm -f -- "$tmp"
    return 1
  fi
}
netlab_must_fail() {  # usage: netlab_must_fail '<required substring>' <netlab args...>
  local out
  if out=$(netlab "${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
netlab_wait_until() {  # usage: netlab_wait_until <timeout_sec> <label> <cmd...>
  local secs=$1 label=$2 rem out=''
  local deadline=$((SECONDS + secs))
  shift 2
  while (( (rem = deadline - SECONDS) > 0 )); do
    if [[ $(type -t "$1" 2>/dev/null) == function ]]; then
      out=$(NETLAB_CALL_TIMEOUT=$rem "$@" 2>&1) && { [[ -n $out ]] && printf '%s\n' "$out"; return 0; }
    else
      out=$(command timeout "$rem" "$@" 2>&1) && { [[ -n $out ]] && printf '%s\n' "$out"; return 0; }
    fi
    (( deadline - SECONDS > 0 )) && sleep 2
  done
  printf 'Timed out waiting for %s. Last output:\n%s\n' "$label" "$out" >&2
  return 1
}
netlab_wait_fail() {  # usage: netlab_wait_fail <timeout_sec> '<required substring>' <netlab args...>
  local secs=$1 want=$2 rem out=''
  local deadline=$((SECONDS + secs))
  shift 2
  while (( (rem = deadline - SECONDS) > 0 )); do
    if out=$(NETLAB_CALL_TIMEOUT=$rem netlab "$@" 2>&1); then
      :
    elif [[ -z $want || $out == *"$want"* ]]; then
      printf 'Failed as expected: %s\n' "$out"
      return 0
    fi
    (( deadline - SECONDS > 0 )) && sleep 2
  done
  printf 'Timed out waiting for failure "%s". Last output:\n%s\n' "$want" "$out" >&2
  return 1
}
_netlab_setup() {
  local tool minor existing dir cluster node node_id clusters
  if [[ -n ${NETLAB_CREATED:-} || -n ${NETLAB_DIR:-} || -n ${NETLAB_CLUSTER:-} || -n ${NETLAB_DOCKER_ID:-} || -n ${NETLAB_READY:-} ]]; then
    echo "This shell already records lab cluster '${NETLAB_CLUSTER:-unknown}'; run Cleanup first." >&2
    return 1
  fi
  if (( BASH_VERSINFO[0] < 4 )); then
    echo "Bash 4+ is required (found ${BASH_VERSION:-unknown})." >&2
    return 1
  fi
  for tool in docker kind kubectl timeout grep sed tr mktemp find sort diff; do
    if ! command -v "$tool" >/dev/null 2>&1; then
      echo "Missing required tool: $tool" >&2
      return 1
    fi
  done
  if [[ $(type -t docker 2>/dev/null) != file ]]; then
    echo 'docker is overridden by a shell alias or function; run Setup where docker resolves to the executable kind uses.' >&2
    return 1
  fi
  minor=$(KUBERC=off KUBECTL_KUBERC=false command kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
  if [[ -z $minor || $minor -lt 36 || $minor -gt 38 ]]; then
    echo "kubectl client minor '${minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2
    return 1
  fi
  if ! NETLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $NETLAB_DOCKER_ID ]]; then
    unset NETLAB_DOCKER_ID
    echo 'Docker daemon is not answering with an ID; start Docker and retry Setup.' >&2
    return 1
  fi
  if ! existing=$(KIND_EXPERIMENTAL_PROVIDER=docker command kind get clusters 2>/dev/null); then
    unset NETLAB_DOCKER_ID
    echo 'kind could not list clusters on Docker; verify Docker access and retry Setup.' >&2
    return 1
  fi
  dir=$(mktemp -d /tmp/cka-netlab.XXXXXXXX) || { unset NETLAB_DOCKER_ID; return 1; }
  cluster=cka-netlab-$(printf %s "${dir##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  if grep -qx -- "$cluster" <<<"$existing"; then
    rmdir -- "${dir:?run Setup first}"
    unset NETLAB_DOCKER_ID
    echo "Random cluster name '$cluster' already exists; re-run Setup for a fresh name." >&2
    return 1
  fi
  NETLAB_DIR=$dir
  NETLAB_CLUSTER=$cluster
  if ! (set -C; : "${NETLAB_DIR:?run Setup first}"; printf '%s\n' "${NETLAB_DOCKER_ID:?run Setup first}" > "$NETLAB_DIR/docker-id"); then
    rmdir -- "${NETLAB_DIR:?run Setup first}" 2>/dev/null || true
    unset NETLAB_DIR NETLAB_CLUSTER NETLAB_DOCKER_ID
    return 1
  fi
  printf 'NETLAB_DIR=%s\nNETLAB_CLUSTER=%s\nNETLAB_DOCKER_ID=%s\n' "$NETLAB_DIR" "$NETLAB_CLUSTER" "$NETLAB_DOCKER_ID"
  if ! KIND_EXPERIMENTAL_PROVIDER=docker command kind create cluster --name "${NETLAB_CLUSTER:?run Setup first}" --kubeconfig "${NETLAB_DIR:?run Setup first}/kubeconfig" --wait 120s --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5; then
    if clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker command kind get clusters 2>/dev/null) && grep -qx -- "$NETLAB_CLUSTER" <<<"$clusters"; then
      NETLAB_CREATED=$NETLAB_CLUSTER
      node_id=$(command docker inspect --format '{{.Id}}' "${NETLAB_CLUSTER}-control-plane" 2>/dev/null || true)
      [[ -n $node_id ]] && printf '%s\n' "$node_id" > "${NETLAB_DIR:?run Setup first}/node-id"
      echo 'kind create cluster stopped after creating a partial cluster; run Cleanup, then retry Setup.' >&2
    else
      rm -f -- "${NETLAB_DIR:?run Setup first}/kubeconfig" "${NETLAB_DIR:?run Setup first}/kubeconfig.lock" "${NETLAB_DIR:?run Setup first}/docker-id"
      rmdir -- "${NETLAB_DIR:?run Setup first}" 2>/dev/null || true
      unset NETLAB_DIR NETLAB_CLUSTER NETLAB_DOCKER_ID
      echo 'kind create cluster failed before creating a cluster; fix the error and re-run Setup.' >&2
    fi
    return 1
  fi
  NETLAB_CREATED=$NETLAB_CLUSTER
  node=$(KIND_EXPERIMENTAL_PROVIDER=docker command kind get nodes --name "${NETLAB_CREATED:?this lesson created no cluster}") || return 1
  [[ $node == "$NETLAB_CLUSTER-control-plane" ]] || {
    echo "Expected single node '$NETLAB_CLUSTER-control-plane', got '$node'." >&2
    return 1
  }
  node_id=$(command docker inspect --format '{{.Id}}' "$node") && [[ -n $node_id ]] || return 1
  printf '%s\n' "$node_id" > "${NETLAB_DIR:?run Setup first}/node-id" || return 1
  NETLAB_NODE=$node
  KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${NETLAB_DIR:?run Setup first}/kubeconfig" --cache-dir "${NETLAB_DIR:?run Setup first}/cache" --context "kind-${NETLAB_CLUSTER:?run Setup first}" create namespace network-lab &&
    _netlab_k version &&
    _netlab_k wait --for=create serviceaccount/default --timeout=60s &&
    _netlab_k create deployment web --image=nginx:1.30 --replicas=2 &&
    _netlab_k expose deployment web --port=80 &&
    _netlab_k run client --image=busybox:1.36 --restart=Never -- sh -c 'trap "exit 0" TERM INT; while :; do sleep 3600 & wait $!; done' &&
    _netlab_k run probe --image=busybox:1.36 --restart=Never -- sh -c 'trap "exit 0" TERM INT; while :; do sleep 3600 & wait $!; done' &&
    _netlab_k wait --for=condition=Available deployment/web --timeout=180s &&
    _netlab_k wait --for=condition=Ready pod/client --timeout=120s &&
    _netlab_k wait --for=condition=Ready pod/probe --timeout=120s &&
    netlab_wait_until 90 'web DNS and HTTP baseline' _netlab_k exec client -- sh -c 'nslookup web.network-lab.svc.cluster.local >/dev/null && wget -qO- --timeout=2 http://web | grep -q "<title>Welcome to nginx!</title>"' &&
    netlab_wait_until 30 'probe HTTP baseline' _netlab_k exec probe -- sh -c 'wget -qO- --timeout=2 http://web | grep -q "<title>Welcome to nginx!</title>"' &&
    NETLAB_READY=true &&
    echo "Setup ready: $NETLAB_CLUSTER in $NETLAB_DIR"
}
_netlab_setup
```

Expected output includes `NETLAB_DIR=...`, `NETLAB_CLUSTER=...`, `NETLAB_DOCKER_ID=...`, `namespace/network-lab created`, `Server Version: v1.37.0`, `serviceaccount/default condition met`, `deployment.apps/web condition met`, `pod/client condition met`, `pod/probe condition met`, and finally `Setup ready: cka-netlab-... in /tmp/cka-netlab....`.

**If Setup fails:**
- If Setup stopped before creating a cluster (missing tool, unsupported `kubectl`, stopped Docker, or `kind create cluster` failing before creating a node), Setup leaves no cluster and no run folder behind: fix the reported issue and re-run Setup.
- If Setup stopped after creating a cluster (or was interrupted after printing `NETLAB_DIR=...`), `NETLAB_READY` stays unset so tasks stay locked: run the [Cleanup](#cleanup) block once to remove the partial cluster and/or temporary folder, fix the cause, and re-run Setup.

### Task 1: Establish the Baseline and Prove DNS vs Resolver Behavior

First establish the healthy baseline. If this baseline fails, do not continue to the simulated failures; debug the baseline with the same method from the lesson first.

**Goal:** From `client`, inspect `/etc/resolv.conf`, verify FQDN resolution for `web.network-lab.svc.cluster.local`, fetch `<title>Welcome to nginx!</title>` over HTTP via `http://web` and `http://web.network-lab`, and observe BusyBox `nslookup` failing on `web.network-lab` while `wget` succeeds. Save the `web` Service ClusterIP (one line) to `web-ip.txt` and the two sorted `web` Pod IPs (one per line) to `web-pods.txt` inside `NETLAB_DIR` using `netlab_save`.

<details>
<summary>Hint</summary>

Use `netlab exec client -- cat /etc/resolv.conf`, `netlab exec client -- nslookup web.network-lab.svc.cluster.local`, and `netlab_must_fail` for the BusyBox short-name `nslookup` checks. Save `web-ip.txt` with `netlab_save web-ip.txt netlab get svc web -o jsonpath='{.spec.clusterIP}'` and `web-pods.txt` with `netlab_save web-pods.txt netlab get pods -l app=web --sort-by=.status.podIP -o jsonpath='{range .items[*]}{.status.podIP}{"\n"}{end}'`.

</details>

<details>
<summary>Solution</summary>

```bash
netlab get svc,pods -o wide &&
  netlab exec client -- cat /etc/resolv.conf &&
  netlab exec client -- nslookup web.network-lab.svc.cluster.local &&
  netlab exec client -- wget -qO- --timeout=2 http://web | grep -o '<title>.*</title>' &&
  netlab_must_fail "can't find web.svc.cluster.local: NXDOMAIN" exec client -- nslookup web &&
  { netlab exec client -- nslookup web.network-lab || echo "Observed BusyBox nslookup failure on dotted short name (exit $?)"; } &&
  netlab exec client -- wget -qO- --timeout=2 http://web.network-lab | grep -o '<title>.*</title>' &&
  netlab_save web-ip.txt netlab get svc web -o jsonpath='{.spec.clusterIP}' &&
  netlab_save web-pods.txt netlab get pods -l app=web --sort-by=.status.podIP -o jsonpath='{range .items[*]}{.status.podIP}{"\n"}{end}'
```

</details>

**Check Task 1:**

```bash
diff -u "${NETLAB_DIR:?run Setup first}/web-ip.txt" <(netlab get svc web -o jsonpath='{.spec.clusterIP}{"\n"}') &&
  diff -u "${NETLAB_DIR:?run Setup first}/web-pods.txt" <(netlab get pods -l app=web --sort-by=.status.podIP -o jsonpath='{range .items[*]}{.status.podIP}{"\n"}{end}') &&
  cat "${NETLAB_DIR:?run Setup first}/web-ip.txt" "${NETLAB_DIR:?run Setup first}/web-pods.txt" &&
  netlab exec client -- nslookup web.network-lab.svc.cluster.local &&
  netlab exec client -- wget -qO- --timeout=2 http://web.network-lab | grep -o '<title>.*</title>'
```

A right solution prints zero `diff` lines, prints the saved `web` ClusterIP and two `web` Pod IPs, prints the matching `Address:` under `Name: web.network-lab.svc.cluster.local`, and ends with `<title>Welcome to nginx!</title>`. A wrong solution leaves `web-ip.txt` or `web-pods.txt` missing or mismatched (so `diff` prints `-`/`+` lines and exits non-zero) or fails DNS/HTTP.

### Task 2: Diagnose and Repair a Selector Mismatch and Wrong `targetPort`

First, simulate a realistic double fault on `service/web`: replace its selector with `app.kubernetes.io/name: wrong` (removing `app: web`) and change `targetPort` to `8080` while nginx listens on port `80`. Wait until both the API (`<unset>` endpoints) and the dataplane (`Connection refused` and `kube-proxy`'s `REJECT` rule) reflect the fault.

```bash
netlab patch svc web --type=json -p '[
  {"op":"replace","path":"/spec/selector","value":{"app.kubernetes.io/name":"wrong"}},
  {"op":"replace","path":"/spec/ports/0/targetPort","value":8080}
]' &&
  netlab_wait_until 60 'empty EndpointSlice' bash -c '
    addrs=$(KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${1:?}/kubeconfig" --cache-dir "${1:?}/cache" --context "kind-${2:?}" --namespace network-lab get endpointslice -l kubernetes.io/service-name=web -o jsonpath="{.items[*].endpoints[*].addresses[*]}") && [[ -z $addrs ]]
  ' _ "${NETLAB_DIR:?run Setup first}" "${NETLAB_CLUSTER:?run Setup first}" &&
  netlab exec client -- nslookup web.network-lab.svc.cluster.local &&
  netlab_wait_fail 60 'Connection refused' exec client -- wget -qO- --timeout=2 http://web &&
  netlab_wait_until 60 'kube-proxy REJECT rule' docker exec "${NETLAB_NODE:?run Setup first}" sh -c 'iptables-save -t filter | grep -F "network-lab/web has no endpoints"'
```

Notice that DNS still resolves `web.network-lab.svc.cluster.local` to the same ClusterIP while `wget` fails with `Connection refused` instead of timing out, and `iptables-save` inside the kind node shows `-A KUBE-SERVICES ... -m comment --comment "network-lab/web has no endpoints" -j REJECT`.

**Goal:** Inspect `service/web`, its EndpointSlice YAML (`-o yaml` so you see `ready`, `serving`, and `terminating`), and the `web` Pod labels. Repair `service/web` so `.spec.selector` is strictly `{"app":"web"}` (no leftover `app.kubernetes.io/name` key) and `targetPort` is `80`. Confirm two `ready: true` endpoints in the EndpointSlice, the nginx title over HTTP, and that `kube-proxy`'s `network-lab/web has no endpoints` rule is gone.

<details>
<summary>Hint</summary>

Do not use a plain strategic merge patch `{"spec":{"selector":{"app":"web"}}}` without nulling `"app.kubernetes.io/name": null` — strategic merge keeps the old key and leaves the EndpointSlice empty. Use `--type=json` to replace both `/spec/selector` and `/spec/ports/0/targetPort` cleanly.

</details>

<details>
<summary>Solution</summary>

```bash
netlab get endpointslice -l kubernetes.io/service-name=web -o yaml &&
  netlab get pods -l app=web --show-labels &&
  netlab patch svc web --type=json -p '[
    {"op":"replace","path":"/spec/selector","value":{"app":"web"}},
    {"op":"replace","path":"/spec/ports/0/targetPort","value":80}
  ]' &&
  netlab_wait_until 60 'HTTP 200 via repaired service/web' netlab exec client -- sh -c 'wget -qO- --timeout=2 http://web | grep -o "<title>Welcome to nginx!</title>"'
```

</details>

**Check Task 2:**

```bash
netlab get svc web -o jsonpath='selector={.spec.selector} targetPort={.spec.ports[0].targetPort}{"\n"}' &&
  netlab get endpointslice -l kubernetes.io/service-name=web -o jsonpath='{range .items[*].endpoints[*]}{.addresses[0]} ready={.conditions.ready} serving={.conditions.serving} terminating={.conditions.terminating}{"\n"}{end}' &&
  netlab exec client -- wget -qO- --timeout=2 http://web | grep -o '<title>.*</title>' &&
  docker exec "${NETLAB_NODE:?run Setup first}" sh -c 'iptables-save -t filter | grep -F "network-lab/web has no endpoints" || echo "no-endpoints REJECT rule absent"'
```

A right solution prints `selector={"app":"web"} targetPort=80`, two distinct `web` Pod IPs each showing `ready=true serving=true terminating=false`, `<title>Welcome to nginx!</title>`, and `no-endpoints REJECT rule absent`. A wrong solution shows a leftover `app.kubernetes.io/name` key, `targetPort=8080`, zero endpoints, a `Connection refused` error from `wget`, or the lingering `network-lab/web has no endpoints` rule.

### Task 3: Isolate Ingress, Prove Enforcement, and Allow Only `client`

A stored NetworkPolicy proves nothing by itself: `kind`'s `kindnet` CNI enforces NetworkPolicy via `kube-network-policies` (since [kind v0.24.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.24.0)), yet its policy controller starts with `FailOpen: true` and logs `skipping network policies` if initialization fails ([`kindnetd/main.go` v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/kindnetd/cmd/kindnetd/main.go#L226-L261)). Therefore, enforcement is proved only by live traffic: to the same Service and port, an allowed Pod succeeds while a denied Pod (`probe`) times out.

First, clear any prior `web-allow-client` policy (so this step can be replayed), isolate `web` for ingress (`web-deny-ingress`), and wait until both `client` and `probe` time out while DNS still resolves and loopback inside a `web` Pod still answers:

```bash
netlab delete networkpolicy web-allow-client --ignore-not-found &&
  netlab apply -f - <<'EOF' &&
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: web-deny-ingress
spec:
  podSelector:
    matchLabels:
      app: web
  policyTypes:
  - Ingress
EOF
  netlab exec client -- nslookup web.network-lab.svc.cluster.local &&
  netlab_wait_fail 60 'download timed out' exec client -- wget -qO- --timeout=2 http://web &&
  netlab_wait_fail 60 'download timed out' exec probe -- wget -qO- --timeout=2 http://web &&
  (wp=$(netlab get pods -l app=web -o jsonpath='{.items[0].metadata.name}') && netlab exec "$wp" -- curl -sf http://127.0.0.1/ | grep -o '<title>.*</title>')
```

Notice three things: DNS still resolves (client egress is not isolated), `wget` fails with `download timed out` (silent drop, not `Connection refused`), and `127.0.0.1` inside `web` still answers (the Kubernetes NetworkPolicy API does not block loopback or the resident node).

**Goal:** Keep `web-deny-ingress` in place (do not delete or add ingress rules to it). Create an additive NetworkPolicy named `web-allow-client` in `network-lab` selecting `app: web` that allows ingress on TCP port `80` ONLY from Pods labeled `run: client` in `network-lab` (no `namespaceSelector`). Prove enforcement: `client` reaches `http://web`, while `probe` (`run=probe`) still times out.

<details>
<summary>Hint</summary>

Set `podSelector.matchLabels.app: web`, `policyTypes: [Ingress]`, and one `ingress` rule with `from: [{podSelector: {matchLabels: {run: client}}}]` and `ports: [{protocol: TCP, port: 80}]`.

</details>

<details>
<summary>Solution</summary>

```bash
netlab apply -f - <<'EOF' &&
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: web-allow-client
spec:
  podSelector:
    matchLabels:
      app: web
  policyTypes:
  - Ingress
  ingress:
  - from:
    - podSelector:
        matchLabels:
          run: client
    ports:
    - protocol: TCP
      port: 80
EOF
  netlab_wait_until 60 'client allowed by web-allow-client' netlab exec client -- sh -c 'wget -qO- --timeout=2 http://web | grep -o "<title>Welcome to nginx!</title>"'
```

</details>

**Check Task 3:**

```bash
netlab get networkpolicy web-deny-ingress web-allow-client -o jsonpath='{range .items[*]}{.metadata.name}: podSelector={.spec.podSelector} types={.spec.policyTypes} ingress={.spec.ingress}{"\n"}{end}' &&
  netlab_wait_until 60 'client allowed' netlab exec client -- sh -c 'wget -qO- --timeout=2 http://web | grep -o "<title>.*</title>"' &&
  netlab_wait_fail 30 'download timed out' exec probe -- wget -qO- --timeout=2 http://web
```

A right solution prints `web-deny-ingress: podSelector={"matchLabels":{"app":"web"}} types=["Ingress"] ingress=` (empty `ingress`), `web-allow-client` restricting `from` to `run: client` (no `namespaceSelector`) and `ports` to TCP `80`, `<title>Welcome to nginx!</title>` for `client`, and `Failed as expected: wget: download timed out` for `probe`. A wrong solution omits `ports`, adds `namespaceSelector`, edits `web-deny-ingress` so its `ingress=` is non-empty, or lets `probe` succeed instead of timing out.

### Task 4: Isolate Client Egress and Repair DNS + App Reachability

First, clear any prior `client-allow-dns-web` policy (so this step can be replayed), isolate `client` for egress (`client-deny-egress`) with no egress rules, and wait until DNS fails (`no servers could be reached`) and `wget` fails (`bad address 'web'`):

```bash
netlab delete networkpolicy client-allow-dns-web --ignore-not-found &&
  netlab apply -f - <<'EOF' &&
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: client-deny-egress
spec:
  podSelector:
    matchLabels:
      run: client
  policyTypes:
  - Egress
EOF
  netlab_wait_fail 60 'no servers could be reached' exec client -- nslookup web.network-lab.svc.cluster.local &&
  netlab_must_fail "bad address 'web'" exec client -- wget -qO- --timeout=2 http://web
```

`client`'s egress isolation breaks DNS first, so an application reports a DNS error even though CoreDNS and nginx are both healthy. On `kindnet`, the policy engine evaluates egress packets in postrouting after `kube-proxy` translates the Service ClusterIP to a `web` Pod IP, so targeting `app: web` allows `http://web` ([`kube-network-policies` dataplane controller](https://github.com/kubernetes-sigs/kube-network-policies/blob/main/pkg/dataplane/controller.go)); note that Kubernetes leaves DNAT vs egress-policy evaluation order implementation-defined, so other CNI plugins may behave differently.

**Goal:** Keep `client-deny-egress` in place (with empty egress rules). Create a NetworkPolicy named `client-allow-dns-web` in `network-lab` selecting `run: client` with `policyTypes: [Egress]` and two egress rules:
1. UDP and TCP port `53` ONLY to Pods labeled `k8s-app: kube-dns` in namespace `kube-system` (`namespaceSelector` and `podSelector` in the **same** `to` item).
2. TCP port `80` ONLY to Pods labeled `app: web` in `network-lab`.

<details>
<summary>Hint</summary>

Write `namespaceSelector` and `podSelector` under one `-` item under `to:` so they are ANDed, and list both `UDP` and `TCP` port `53` under `ports:`. Add a second `egress` item with `to: [{podSelector: {matchLabels: {app: web}}}]` and `ports: [{protocol: TCP, port: 80}]`.

</details>

<details>
<summary>Solution</summary>

```bash
netlab apply -f - <<'EOF' &&
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: client-allow-dns-web
spec:
  podSelector:
    matchLabels:
      run: client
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
  - to:
    - podSelector:
        matchLabels:
          app: web
    ports:
    - protocol: TCP
      port: 80
EOF
  netlab_wait_until 60 'client DNS and HTTP restored' netlab exec client -- sh -c 'nslookup web.network-lab.svc.cluster.local >/dev/null && wget -qO- --timeout=2 http://web | grep -o "<title>Welcome to nginx!</title>"'
```

</details>

**Check Task 4:**

```bash
netlab get networkpolicy client-deny-egress client-allow-dns-web -o jsonpath='{range .items[*]}{.metadata.name}: podSelector={.spec.podSelector} types={.spec.policyTypes} egress={.spec.egress}{"\n"}{end}' &&
  netlab_wait_until 60 'client DNS and HTTP' netlab exec client -- sh -c 'nslookup web.network-lab.svc.cluster.local >/dev/null && wget -qO- --timeout=2 http://web | grep -o "<title>.*</title>"' &&
  (probe_ip=$(netlab get pod probe -o jsonpath='{.status.podIP}') && netlab_wait_fail 30 'download timed out' exec client -- wget -qO- --timeout=2 "http://${probe_ip}:80")
```

A right solution prints `client-deny-egress` with empty `egress=`, `client-allow-dns-web` selecting `run: client` with one combined `kube-system` + `k8s-app: kube-dns` item on UDP and TCP `53` and one `app: web` item on TCP `80`, `<title>Welcome to nginx!</title>` for `client` -> `http://web`, and `Failed as expected: wget: download timed out` when `client` probes `probe`'s Pod IP on port `80` (proving non-`web` egress is blocked). A wrong solution splits the DNS selectors across two `to` items, omits TCP `53`, leaves `client-deny-egress` modified, or omits `to:` on the port `80` rule (causing `client` -> `probe:80` to return `Connection refused` instead of `download timed out`).

Remove the four NetworkPolicies and verify both `client` and `probe` reach `http://web` again:

```bash
netlab delete networkpolicy web-deny-ingress web-allow-client client-deny-egress client-allow-dns-web &&
  netlab_wait_until 60 'client restored' netlab exec client -- sh -c 'wget -qO- --timeout=2 http://web | grep -q "<title>Welcome to nginx!</title>"' &&
  netlab_wait_until 30 'probe restored' netlab exec probe -- sh -c 'wget -qO- --timeout=2 http://web | grep -q "<title>Welcome to nginx!</title>"'
```

### Task 5: Trace Node Plumbing and Capture Live Packets with an Ephemeral Container

Run the node inspection commands only inside this run's `kind` node container (`${NETLAB_NODE:?run Setup first}`), never on your own host.

**Goal:** Inspect the practice `kind` node container's CNI directories (`/etc/cni/net.d/` and `/opt/cni/bin/`) and kubelet `clusterDNS`, inspect `kube-dns` and `kube-proxy` through the API, and save three key-value lines (`clusterDNS=...`, `kubeDnsIP=...`, `proxyMode=...`) to `plumbing.txt` in `NETLAB_DIR`. Then attach an ephemeral `netshoot` container (`--profile=netadmin`) to `client` to capture live port `80` traffic to `capture.txt` in `NETLAB_DIR`.

<details>
<summary>Hint</summary>

Read `clusterDNS` from `/var/lib/kubelet/config.yaml` inside `${NETLAB_NODE:?run Setup first}`, `kubeDnsIP` from `netlab -n kube-system get svc kube-dns`, and `proxyMode` from `netlab -n kube-system get configmap kube-proxy`. For capture, run `netlab debug client --attach --image=nicolaka/netshoot:v0.17 --profile=netadmin -- sh -c '...'` with a background `curl` loop and `timeout 20 tcpdump -lnni eth0 -c 6 port 80 2>&1` (line-buffered `-l` ensures output flushes before `timeout` exits), saved via `netlab_save`.

</details>

<details>
<summary>Solution</summary>

```bash
docker exec "${NETLAB_NODE:?run Setup first}" ls /etc/cni/net.d/ /opt/cni/bin/ &&
  netlab -n kube-system get pods -l k8s-app=kube-dns -o wide &&
  netlab_save plumbing.txt bash -c '
    cdns=$(docker exec "${1:?}" grep -A 1 clusterDNS /var/lib/kubelet/config.yaml | sed -n "s/^[[:space:]]*-[[:space:]]*//p") &&
    kdns=$(KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${2:?}/kubeconfig" --cache-dir "${2:?}/cache" --context "kind-${3:?}" -n kube-system get svc kube-dns -o jsonpath="{.spec.clusterIP}") &&
    pmode=$(KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${2:?}/kubeconfig" --cache-dir "${2:?}/cache" --context "kind-${3:?}" -n kube-system get configmap kube-proxy -o jsonpath="{.data.config\.conf}" | sed -n "s/^mode: *//p") &&
    printf "clusterDNS=%s\nkubeDnsIP=%s\nproxyMode=%s\n" "$cdns" "$kdns" "$pmode"
  ' _ "${NETLAB_NODE:?run Setup first}" "${NETLAB_DIR:?run Setup first}" "${NETLAB_CLUSTER:?run Setup first}" &&
  netlab_save capture.txt netlab debug client --attach --image=nicolaka/netshoot:v0.17 --profile=netadmin -- \
    sh -c '(for i in 1 2 3 4 5; do sleep 1; curl -s -m 2 -o /dev/null http://web; done) & timeout 20 tcpdump -lnni eth0 -c 6 port 80 2>&1' &&
  cat "${NETLAB_DIR:?run Setup first}/plumbing.txt" "${NETLAB_DIR:?run Setup first}/capture.txt"
```

</details>

**Check Task 5:**

```bash
docker exec "${NETLAB_NODE:?run Setup first}" sh -c 'ls /etc/cni/net.d/ && grep -A 1 clusterDNS /var/lib/kubelet/config.yaml' &&
  netlab -n kube-system get svc kube-dns -o jsonpath='live_kubeDnsIP={.spec.clusterIP}{"\n"}' &&
  netlab get pod client -o jsonpath='clientIP={.status.podIP} ephemeral={.spec.ephemeralContainers[*].name} caps={.spec.ephemeralContainers[*].securityContext.capabilities.add[*]}{"\n"}' &&
  cat "${NETLAB_DIR:?run Setup first}/plumbing.txt" "${NETLAB_DIR:?run Setup first}/capture.txt"
```

A right solution shows `10-kindnet.conflist` and `10.96.0.10` from the node's `kubelet` config matching `live_kubeDnsIP=10.96.0.10` and `plumbing.txt` (`clusterDNS=10.96.0.10`, `kubeDnsIP=10.96.0.10`, `proxyMode=iptables`), a non-empty `ephemeral=debugger-...` container on `client` with `caps=NET_ADMIN NET_RAW`, and `capture.txt` showing bidirectional TCP port `80` packets (`Flags [S]`, `Flags [S.]`, `Flags [.]`, `HTTP: GET / HTTP/1.1`, `HTTP: HTTP/1.1 200 OK`) between `clientIP` and the `web` ClusterIP. A wrong solution leaves `ephemeral=` empty, records a mismatched `clusterDNS`/`proxyMode`, or has an empty or unrelated `capture.txt`.

### Practice Drill: Rapid Three-Layer Triage

Run this compact drill in the active practice cluster to combine checks not already paired together in Tasks 1–5 (API Service DNS, raw TCP probe, EndpointSlice condition slice, CNI DaemonSets, and CoreDNS logs). Because Task 5 attached an ephemeral container to `client`, `netlab exec client` now prints `Defaulted container "client" out of: client, debugger-... (ephem)` — a direct reminder that ephemeral containers stay on a Pod until the Pod is deleted. Outside this lab, replace `netlab` with `kubectl` and substitute your own names.

```bash
netlab exec client -- nslookup kubernetes.default.svc.cluster.local &&
  netlab exec client -- nc -zv -w 2 web 80 &&
  netlab get endpointslice -l kubernetes.io/service-name=web -o yaml | grep -A 6 'conditions:' &&
  netlab -n kube-system get daemonsets &&
  netlab -n kube-system logs -l k8s-app=kube-dns --tail=10
```

### Card A: A successful nslookup proves the Service path and the application listener.

<details>
<summary>Reveal Card A</summary>

**False.** Name lookup confirms that the client received a DNS answer for the Service name. Test traffic through the Service separately before concluding that translation and the application listener work.

</details>

### Card B: Connection refused means the CNI dropped the packet.

<details>
<summary>Reveal Card B</summary>

**False.** A refusal is an active rejection, not a drop: a closed port on the backend, or `kube-proxy`'s `REJECT` rule for a Service with zero usable endpoints. A drop usually appears as a timeout; compare the EndpointSlice YAML, the Service mapping, and the backend listener.

</details>

### Card C: An empty EndpointSlice is fixed by restarting CoreDNS.

<details>
<summary>Reveal Card C</summary>

**False.** With default CoreDNS settings, an ordinary ClusterIP Service resolves in DNS even when it has no endpoints. Compare `.spec.selector` against Pod labels and check Pod readiness before touching any cluster component.

</details>

### Card D: Same-node pod traffic proves that cross-node routes work.

<details>
<summary>Reveal Card D</summary>

**False.** Same-node success tests a local bridge path, while cross-node traffic also depends on node routes, overlay encapsulation, MTU, and inter-node firewalls. Test Pods on different nodes to verify that boundary.

</details>

**Success Criteria**: Confirm name lookup, Service port mapping, EndpointSlice conditions, NetworkPolicy direction and enforcement, node plumbing, and packet capture.

- [ ] Passed Task 1: verified baseline DNS and HTTP, and explained BusyBox `nslookup` failure on a dotted short name
- [ ] Passed Task 2: repaired both selector mismatch and wrong `targetPort`, and verified `kube-proxy`'s reject rule disappeared
- [ ] Passed Task 3: proved NetworkPolicy enforcement with an allowed client and denied probe while keeping `web-deny-ingress`
- [ ] Passed Task 4: repaired client egress isolation with a narrow combined-selector DNS rule and app rule, and verified non-`web` egress times out
- [ ] Passed Task 5: traced `clusterDNS`, `kube-dns`, `kube-proxy` mode, CNI files, and captured live port `80` packets with `kubectl debug --profile=netadmin`

### Cleanup

Remove only what Setup created: this run's `kind` cluster and its `/tmp/cka-netlab.XXXXXXXX` folder. There is no automatic `EXIT` cleanup: interrupting a task or closing the terminal leaves the cluster running until you run Cleanup. Copying Cleanup alone into a fresh terminal touches nothing and prints `Nothing to clean up in this shell.`

Before deleting a cluster, `netlab_cleanup` verifies that `NETLAB_DIR` matches `/tmp/cka-netlab.XXXXXXXX`, that `NETLAB_CLUSTER` and `NETLAB_CREATED` match the exact suffix of `NETLAB_DIR`, that Docker still answers from the daemon ID saved in `docker-id`, and that the control-plane container's live ID matches `node-id`. It checks `NETLAB_DIR/cache` for symlinks or unexpected files before removing only `kubectl` cache entries (never `rm -rf`), removes the lab files and `docker-id`, and unsets only `NETLAB_*` variables and lab functions. If the cluster is already gone (for example, after an interrupted Setup or partial Cleanup), it removes only the verified local folder.

```bash
netlab_cleanup() {
  local clusters daemon recorded node_rec node_live bad extra
  if [[ -z ${NETLAB_CREATED:-} && -z ${NETLAB_DIR:-} && -z ${NETLAB_CLUSTER:-} && -z ${NETLAB_DOCKER_ID:-} && -z ${NETLAB_READY:-} ]]; then
    echo 'Nothing to clean up in this shell.'
    return 0
  fi
  if [[ -z ${NETLAB_DIR:-} || -z ${NETLAB_CLUSTER:-} || ! -d ${NETLAB_DIR:-} || -L ${NETLAB_DIR:-} ||
    ! $NETLAB_DIR =~ ^/tmp/cka-netlab\.[[:alnum:]]{8}$ ||
    $NETLAB_CLUSTER != "cka-netlab-$(printf %s "${NETLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo 'Incomplete or mismatched lab directory/cluster record in this shell; nothing removed.' >&2
    return 1
  fi
  if [[ -n ${NETLAB_CREATED:-} && $NETLAB_CREATED != "$NETLAB_CLUSTER" ]]; then
    echo "NETLAB_CREATED ('$NETLAB_CREATED') does not match NETLAB_CLUSTER ('$NETLAB_CLUSTER'); nothing removed." >&2
    return 1
  fi
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker command kind get clusters 2>/dev/null); then
    echo "Cannot list kind clusters; kept $NETLAB_DIR until cluster state is confirmed." >&2
    return 1
  fi
  if [[ ! -e ${NETLAB_DIR:?run Setup first}/docker-id ]]; then
    if [[ -z $(find "${NETLAB_DIR:?run Setup first}" -mindepth 1 -print -quit) ]] && ! grep -qx -- "$NETLAB_CLUSTER" <<<"$clusters"; then
      rmdir -- "${NETLAB_DIR:?run Setup first}" || return 1
      echo "Removed empty lab directory $NETLAB_DIR."
      unset NETLAB_CREATED NETLAB_READY NETLAB_CLUSTER NETLAB_DIR NETLAB_DOCKER_ID NETLAB_NODE
      unset -f _netlab_k _netlab_setup netlab netlab_save netlab_must_fail netlab_wait_until netlab_wait_fail
      return 0
    fi
    echo "The daemon record $NETLAB_DIR/docker-id is missing; nothing removed." >&2
    return 1
  fi
  if ! recorded=$(<"${NETLAB_DIR:?run Setup first}/docker-id") || [[ -z $recorded || $recorded != "$NETLAB_DOCKER_ID" ]]; then
    echo "The daemon record $NETLAB_DIR/docker-id differs from NETLAB_DOCKER_ID; nothing removed." >&2
    return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run netlab_cleanup again." >&2
    return 1
  fi
  if grep -qx -- "$NETLAB_CLUSTER" <<<"$clusters"; then
    [[ -n ${NETLAB_CREATED:-} ]] || {
      echo "Cluster $NETLAB_CLUSTER exists, but NETLAB_CREATED is unset; confirm ownership and set NETLAB_CREATED=$NETLAB_CLUSTER before retrying Cleanup." >&2
      return 1
    }
    if [[ -f ${NETLAB_DIR:?run Setup first}/node-id ]] && node_live=$(command docker inspect --format '{{.Id}}' "${NETLAB_CREATED}-control-plane" 2>/dev/null); then
      node_rec=$(<"${NETLAB_DIR:?run Setup first}/node-id")
      if [[ -z $node_rec || $node_live != "$node_rec" ]]; then
        echo "Control-plane container ID for $NETLAB_CREATED does not match node-id; nothing removed." >&2
        return 1
      fi
    fi
    KIND_EXPERIMENTAL_PROVIDER=docker command kind delete cluster --name "${NETLAB_CREATED:?this lesson created no cluster}" --kubeconfig "${NETLAB_DIR:?run Setup first}/kubeconfig" || return 1
    if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker command kind get clusters 2>/dev/null) || grep -qx -- "$NETLAB_CLUSTER" <<<"$clusters"; then
      echo "kind still lists $NETLAB_CLUSTER (or cannot list clusters); run netlab_cleanup again." >&2
      return 1
    fi
  fi
  if [[ -L ${NETLAB_DIR:?run Setup first}/cache ]]; then
    echo "Unexpected symlink $NETLAB_DIR/cache; move it out and run Cleanup again." >&2
    return 1
  fi
  if [[ -d ${NETLAB_DIR:?run Setup first}/cache ]]; then
    if bad=$(find "${NETLAB_DIR:?run Setup first}/cache" -mindepth 1 -maxdepth 1 \( ! -type d -o \( ! -name discovery ! -name http \) \) -print -quit) && [[ -n $bad ]]; then
      echo "Unexpected entry in $NETLAB_DIR/cache ($bad); move it out and run Cleanup again." >&2
      return 1
    fi
    if [[ -d ${NETLAB_DIR:?run Setup first}/cache/discovery ]] && bad=$(find "${NETLAB_DIR:?run Setup first}/cache/discovery" \( ! -type d ! \( -type f -name '*.json' \) \) -print -quit) && [[ -n $bad ]]; then
      echo "Unexpected file in $NETLAB_DIR/cache/discovery ($bad); move it out and run Cleanup again." >&2
      return 1
    fi
    if [[ -d ${NETLAB_DIR:?run Setup first}/cache/http ]] && bad=$(find "${NETLAB_DIR:?run Setup first}/cache/http" \( ! -type d ! -type f \) -print -quit) && [[ -n $bad ]]; then
      echo "Unexpected entry in $NETLAB_DIR/cache/http ($bad); move it out and run Cleanup again." >&2
      return 1
    fi
    if [[ -d ${NETLAB_DIR:?run Setup first}/cache/http ]] && bad=$(find "${NETLAB_DIR:?run Setup first}/cache/http" -type f -print | grep -Ev '/[0-9a-f]{32,64}$' | head -n 1) && [[ -n $bad ]]; then
      echo "Unexpected file in $NETLAB_DIR/cache/http ($bad); move it out and run Cleanup again." >&2
      return 1
    fi
    find "${NETLAB_DIR:?run Setup first}/cache" -type f -exec rm -f -- {} + &&
      find "${NETLAB_DIR:?run Setup first}/cache" -depth -type d -exec rmdir -- {} + || return 1
  fi
  rm -f -- "${NETLAB_DIR:?run Setup first}/kubeconfig" \
    "${NETLAB_DIR:?run Setup first}/kubeconfig.lock" \
    "${NETLAB_DIR:?run Setup first}/node-id" \
    "${NETLAB_DIR:?run Setup first}/web-ip.txt" \
    "${NETLAB_DIR:?run Setup first}/web-pods.txt" \
    "${NETLAB_DIR:?run Setup first}/plumbing.txt" \
    "${NETLAB_DIR:?run Setup first}/capture.txt" || return 1
  if ! extra=$(find "${NETLAB_DIR:?run Setup first}" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
    echo "Cluster is gone, but $NETLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run Cleanup again." >&2
    return 1
  fi
  if ! { rm -f -- "${NETLAB_DIR:?run Setup first}/docker-id" && rmdir -- "${NETLAB_DIR:?run Setup first}"; }; then
    printf '%s\n' "$recorded" > "${NETLAB_DIR:?run Setup first}/docker-id"
    return 1
  fi
  echo "Removed kind cluster $NETLAB_CLUSTER and $NETLAB_DIR."
  unset NETLAB_CREATED NETLAB_READY NETLAB_CLUSTER NETLAB_DIR NETLAB_DOCKER_ID NETLAB_NODE
  unset -f _netlab_k _netlab_setup netlab netlab_save netlab_must_fail netlab_wait_until netlab_wait_fail
}
if ! netlab_cleanup; then
  echo 'netlab_cleanup stopped before it finished; fix the reason above and run the Cleanup block again.' >&2
  false
fi
```

Expected: `kind` prints `Deleting cluster "cka-netlab-..."`, followed by `Removed kind cluster cka-netlab-... and /tmp/cka-netlab.....`. Running Cleanup a second time prints `Nothing to clean up in this shell.` and exits `0`.

**Recovery if Cleanup stops or you lose the Bash session:**
- If Cleanup reports extra files in `NETLAB_DIR` or `NETLAB_DIR/cache`, move those files out (keep `docker-id`), then re-run Cleanup.
- If `kind` reports `failed to update kubeconfig`, remove `${NETLAB_DIR:?run Setup first}/kubeconfig` and `${NETLAB_DIR:?run Setup first}/kubeconfig.lock` with `rm -f -- "${NETLAB_DIR:?run Setup first}/kubeconfig" "${NETLAB_DIR:?run Setup first}/kubeconfig.lock"`, then re-run Cleanup.
- If Cleanup reports a Docker daemon mismatch, switch your Docker context or `DOCKER_HOST` back to the recorded daemon ID and re-run Cleanup.
- If you lose the Bash session, recover in a new Bash shell using the `NETLAB_DIR=...` and `NETLAB_CLUSTER=...` lines Setup printed (or list `ls -d /tmp/cka-netlab.*` and derive `cka-netlab-` plus the lowercase 8-character suffix). Read the daemon ID from the run's own record with `: "${NETLAB_DIR:?set NETLAB_DIR first}" && NETLAB_DOCKER_ID=$(<"$NETLAB_DIR/docker-id")` — never from whatever daemon Docker selects right now. Run `KIND_EXPERIMENTAL_PROVIDER=docker command kind get clusters` on that daemon: if it lists `$NETLAB_CLUSTER`, set `NETLAB_CREATED=$NETLAB_CLUSTER`; if `$NETLAB_CLUSTER` is already absent, leave `NETLAB_CREATED` unset for local-only folder removal. Then run the Cleanup block above. Do this only for a run directory and cluster you know this exercise created.

## Learner check

Before moving on, confirm you can explain these remediation points in your own words:

> BusyBox's `nslookup` applies `search` domains only to dotless names and ignores `ndots`, so `nslookup web.network-lab` can fail even when cluster DNS is healthy; verify DNS with the FQDN.

> `kubectl describe endpointslice` shows only `Ready`; inspect `-o yaml` to read `ready`, `serving`, and `terminating`, and remember that `kube-proxy` falls back to `serving: true` + `terminating: true` endpoints when no `ready: true` endpoint exists.

> A connection between two Pods requires both source egress and destination ingress permission; isolation still allows traffic to and from the Pod's resident node and over localhost.

> In `iptables` mode, a Service with zero usable endpoints anywhere triggers a `REJECT` rule (`Connection refused`), whereas `internalTrafficPolicy: Local` with usable endpoints only on other nodes triggers a `DROP` rule (timeout).

## Sources

Kubernetes behavior was verified on 2027-01-02 against the Kubernetes 1.37 documentation (`v1-37.docs.kubernetes.io`), the `v1.37.0` source tag, and the 1.33–1.37 changelogs; `kind` behavior against `v0.33.0`; BusyBox against `1_36_1`. <!-- exam-version-literal: historical 1.33 1.37 -->

- [Services, Load Balancing, and Networking](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/) — flat Pod IP model and Pod-to-Pod networking without NAT.
- [Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/), [Service v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/service-resources/service-v1/), and [Create an External Load Balancer](https://v1-37.docs.kubernetes.io/docs/tasks/access-application-cluster/create-external-load-balancer/) — selectors, selectorless Services, `port`/`targetPort`, Headless and `ExternalName` Services, `LoadBalancerIngress` (`ip`/`hostname`), `healthCheckNodePort`, and `v1 Endpoints` deprecation since v1.33 ([`core/v1/lifecycle.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/lifecycle.go)). <!-- exam-version-literal: historical 1.33 --> <!-- exam-version-literal: example 1.37 -->
- [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions) and [EndpointSlice v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/service-resources/endpoint-slice-v1/) — `ready`, `serving`, and `terminating` conditions and omitted/`nil` semantics; [`endpointslice/utils.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/utils.go) (`publishNotReadyAddresses`), [`printers.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go) (`<unset>`), and [`describe.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/describe/describe.go) (`describe` prints `Ready` only). <!-- exam-version-literal: example 1.37 -->
- [Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/) — `kube-proxy` modes (`iptables` default in 1.37, `nftables` GA since 1.33, `ipvs` deprecated since 1.35 / default-off 1.40 / removed 1.43), `externalTrafficPolicy`, and traffic to terminating endpoints; [`pkg/proxy/topology.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/topology.go), [`pkg/proxy/healthcheck/service_health.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/healthcheck/service_health.go), and [`pkg/proxy/iptables/proxier.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go) (`REJECT` vs `DROP`). <!-- exam-version-literal: historical 1.33 1.35 1.37 1.40 1.43 -->
- [Kubernetes v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) — `kube-proxy` unset-mode warning, `kubeadm` explicit `mode: iptables`, and `KubeProxyIPVS` feature gate. <!-- exam-version-literal: historical 1.37 -->
- [Service Internal Traffic Policy](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service-traffic-policy/) — `internalTrafficPolicy: Local` routing semantics.
- [Network Policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/) — two sorts of isolation, TCP/UDP/SCTP scope, additive union, bidirectional requirement, resident node and localhost exceptions, `hostNetwork` caveats, `kubernetes.io/metadata.name`, `to`/`from` selector semantics, async enforcement, and existing-connection behavior.
- [DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/), [NodeLocal DNSCache](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/nodelocaldns/), and [CoreDNS kubernetes plugin](https://coredns.io/plugins/kubernetes/) — `ClusterFirst`, `ClusterFirstWithHostNet`, `/etc/resolv.conf`, `search` list, `ndots:5`, headless DNS records, and `ignore empty_service`.
- [Debugging DNS Resolution](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/) — `dnsutils` Pod, `k8s-app=kube-dns`, and `systemd-resolved` forwarding loop with kubelet `--resolv-conf`.
- [Customizing DNS Service](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/) and [CoreDNS loop plugin](https://coredns.io/plugins/loop/) — CoreDNS ConfigMap, `forward`, and `loop` detection.
- [BusyBox 1.36.1 `nslookup.c`](https://github.com/mirror/busybox/blob/1_36_1/networking/nslookup.c), [`wget.c`](https://github.com/mirror/busybox/blob/1_36_1/networking/wget.c), and [`libbb/xconnect.c`](https://github.com/mirror/busybox/blob/1_36_1/libbb/xconnect.c) — BusyBox search-list behavior, `download timed out`, and `bad address`. <!-- exam-version-literal: example 1.36 -->
- [Debug Services](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/) — Service debugging flow with EndpointSlices and `kube-proxy`.
- [Debug Running Pods](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/), [`kubectl debug` reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_debug/), and [`profiles.go` v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/debug/profiles.go) — ephemeral containers, `--attach`, `--target`, `--share-processes`, `general`, and `netadmin`. <!-- exam-version-literal: example 1.37 -->
- [`kubectl patch` reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_patch/), [`kubectl scale` reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_scale/), [`kubectl wait` reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_wait/), and [`kuberc` reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/kuberc/#disable-kuberc) — strategic merge vs JSON patch, `--dry-run=client`, `--for=create`, and `KUBERC=off`.
- [ReplicaSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/#non-template-pod-acquisitions) — non-template Pod acquisitions when standalone Pods match a controller selector.
- [Managing Service Accounts](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/) — `default` ServiceAccount creation and Pod admission.
- [Ingress](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/ingress/) — host rules and default backend.
- [Network Plugins](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/) and [Container Network Interface Specification](https://www.cni.dev/docs/spec/) — default `/etc/cni/net.d/` and `/opt/cni/bin/` Kubernetes directories, JSON network configuration format, and `CNI_PATH`.
- [Version Skew Policy: kubectl](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl) — `kubectl` within one minor version of `kube-apiserver` (1.36–1.38 for 1.37). <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), [kind v0.24.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.24.0), [kind kube-proxy configuration](https://kind.sigs.k8s.io/docs/user/configuration/#kube-proxy-mode), [`kindnetd/main.go` v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/kindnetd/cmd/kindnetd/main.go), [`cni.go` v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/kindnetd/cmd/kindnetd/cni.go), and [`kube-network-policies` dataplane controller](https://github.com/kubernetes-sigs/kube-network-policies/blob/main/pkg/dataplane/controller.go).
- [CNCF CKA](https://www.cncf.io/training/certification/cka/) — CKA exam and Troubleshooting domain.

## Next Module

Continue to [Module 5.6: Service Troubleshooting](../module-5.6-services/) for a deeper dive into Service, Ingress, and LoadBalancer troubleshooting.
