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
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Lesson checked against the Kubernetes 1.37 documentation, release notes and source on 2026-11-29; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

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

Hypothetical scenario: an application team reports that checkout pods are healthy, the database pods are healthy, and the Service object exists, yet requests from checkout to the database time out after deployment. One engineer starts editing the Service, another restarts CoreDNS, and a third deletes a NetworkPolicy because each symptom looks plausible in isolation. The outage keeps moving because no one has proved which network layer is actually failing.

Kubernetes networking feels difficult because the path is invisible unless you deliberately reveal it. A request can fail before it leaves the source pod, while resolving DNS, while being translated through a Service virtual IP, while selecting an endpoint, while crossing nodes through the CNI plugin, while passing a NetworkPolicy rule, or while exiting the cluster through node routing and firewall controls. The right troubleshooting habit is not to memorize a larger pile of commands; it is to build a small chain of observations where each command either confirms a layer or narrows the next layer to inspect.

This module trains that habit for the CKA troubleshooting domain and for real cluster work. You will preserve the same mental model throughout the lesson: start with the source pod, prove name resolution, prove raw connectivity, prove the Service-to-endpoint relationship, prove policy intent, then move outward to node, CNI, or infrastructure boundaries. The model does not depend on one dataplane: on the exam version kube-proxy still defaults to its iptables mode on Linux, nftables mode is a supported alternative, and CNI plugins differ in how they route Pods and enforce policy, but every one of them sits somewhere on this chain.

Think of cluster networking as a highway system. Pods are cars with unique addresses, Services are well-known exits that distribute traffic to several destinations, DNS is the navigation system that translates names into addresses, NetworkPolicies are toll gates that decide which traffic may pass, and the CNI plugin is the road authority that connects streets across nodes. When traffic stops moving, you do not repair every road at once; you inspect one checkpoint at a time until the broken checkpoint is obvious.

## Networking Model and First Triage

Kubernetes gives every pod its own IP address, and the platform expects pods to reach other pods without application-level port mapping. That design is powerful because a workload can move across nodes while still behaving like a small machine on a flat network, but it also means failure signals can look deceptively similar. A timeout from `wget` might mean a process is not listening, a NetworkPolicy denies the traffic, a CNI route is broken, or a firewall outside the cluster blocks node traffic.

The first discipline is to separate name, route, translation, and application response. If DNS cannot resolve a name, Service debugging is premature. If a pod IP responds but a Service name fails, the pod network is probably alive and the Service-to-endpoint path deserves attention. If a Service ClusterIP works from one namespace but not another, policy or namespace selection becomes more likely.

**Pause and predict:** If `nslookup web.network-lab.svc.cluster.local` succeeds but `wget http://web.network-lab.svc.cluster.local` returns connection refused, which layer has been proven good, and which layer should you inspect next?

<details>
<summary>Check your prediction</summary>

The successful `nslookup` proves name lookup only; it does not prove the Service path or application listener. A refused connection usually means traffic reached something that actively rejected the port: a backend where nothing listens, or a Service with no ready endpoints, which kube-proxy rejects. Check the Service's EndpointSlices, its `targetPort` and the backend listener next, not CoreDNS.

</details>

Keep the original error and the source of each test in your notes so later checks can distinguish a changed failure from a changed observation point.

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

The diagram is intentionally bottom-up because lower layers are prerequisites for higher ones. Pod-to-pod routing has to work before a ClusterIP can reliably forward traffic to backend pods. DNS has to return the expected Service name before a client can use stable service discovery. kube-proxy or its replacement has to translate a virtual IP to a real backend endpoint before the request reaches an application container. External access adds still more systems, including cloud load balancers, ingress controllers, node firewalls, and routing policies outside Kubernetes.

Use a purpose-built debug image when the application container is too small for networking tools. Many production containers are distroless or deliberately minimal, which is good for security and image size but frustrating during diagnosis. A debug pod gives you `curl`, `wget`, `dig`, `nslookup`, `ss`, `tcpdump`, and related utilities without rebuilding the application image. The Kubernetes DNS debugging guide uses its own `dnsutils` Pod for the same reason. An ephemeral debug container is especially useful when you must observe packets from the target pod's network namespace.

```bash
# Create a debug pod for testing (netshoot bundles curl, dig, ss, tcpdump and more).
kubectl run netshoot --image=nicolaka/netshoot:v0.17 --rm -it --restart=Never -- bash

# Or use a smaller BusyBox pod when you only need simple tools.
kubectl run debug --image=busybox:1.36 --rm -it --restart=Never -- sh
```

A debug pod you start yourself has its own labels, so NetworkPolicy may treat it differently from the workload that is failing. When the question is "what does this client experience?", test from the client itself or attach an ephemeral container to it, as shown in the next section.

Start every investigation by recording the source, destination, namespace, port, and observed error. "Service is down" is too broad to debug; "client pod `frontend-abc` in namespace `shop` times out when connecting to `http://orders.shop.svc.cluster.local:8080`, but can resolve the name" is actionable. That single sentence tells you the client identity, the policy context, the name being resolved, the transport port, and whether DNS has already been checked.

| Observation | Layer Mostly Proven | Next Useful Check |
|-------------|---------------------|-------------------|
| Pod cannot resolve any cluster Service name | None above DNS | Check `/etc/resolv.conf`, CoreDNS pods, the `kube-dns` EndpointSlices, and DNS egress policy |
| Pod resolves Service name but the Service has no ready endpoints | DNS | Check Service selector, pod labels, readiness, and EndpointSlice conditions |
| Pod IP works but Service ClusterIP fails | Pod network | Check Service ports, targetPort, EndpointSlices, traffic policy, and kube-proxy health |
| Same-node pod traffic works but cross-node pod traffic fails | Local pod networking | Check CNI pods on each node, routes, encapsulation, MTU, and firewalls |
| One namespace fails while another succeeds | Destination workload may be healthy | Check NetworkPolicy selectors, namespace selectors, and egress rules |
| External client fails while in-cluster client succeeds | Internal Service path | Check Ingress, LoadBalancer, NodePort, `externalTrafficPolicy`, cloud firewall, and node reachability |

Do not skip the exact error text. A DNS `NXDOMAIN`, a DNS timeout, a TCP timeout, a TCP connection refused, and an HTTP 503 each point to a different part of the path. A timeout often means traffic is being dropped or cannot return, while connection refused means something answered with a rejection: a host where nothing listens on the port, or kube-proxy's reject rule for a Service that has no endpoints. HTTP errors mean the network probably delivered the request far enough for an application, proxy, or ingress component to respond.

## Pod, CNI, and DNS Failures

### Pod-to-Pod and CNI Checks

Pod-to-pod checks are the cleanest way to separate the application process from cluster routing. First identify the source pod and target pod IPs with `kubectl get pods -o wide`, then test a minimal path before using a Service name. ICMP can be useful when allowed, but many clusters or images restrict ping, and a ClusterIP is a virtual address that is not expected to answer ping at all, so TCP checks against the actual application port are more reliable. Before running this, what output do you expect if the target pod is reachable at the IP layer but the application is not listening on the tested port?

```bash
# Get pod IPs.
kubectl get pods -o wide

# Test from one pod to another.
kubectl exec <source-pod> -- ping -c 3 <target-pod-ip>
kubectl exec <source-pod> -- wget -qO- --timeout=2 http://<target-pod-ip>:<port>
kubectl exec <source-pod> -- nc -zv -w 2 <target-pod-ip> <port>

# Capture packets from inside the practice cluster's client pod (run Setup in the exercise below first;
# netlab wraps kubectl for that cluster's network-lab namespace).
# Every container in a Pod shares the Pod's network namespace, so the debug
# container sees the same eth0. --target also shares that container's process
# namespace; --profile=netadmin adds the NET_ADMIN and NET_RAW capabilities
# that packet capture relies on.
# Start a short port 80 request loop in the same session so tcpdump sees traffic, and stop it on exit.
(
  : "${NETLAB_DIR:?run the Setup block first}" "${NETLAB_CLUSTER:?run the Setup block first}"
  declare -F netlab >/dev/null || { echo 'netlab: run the Setup block first' >&2; exit 1; }
  set -m
  ( for _ in {1..60}; do sleep 2; netlab exec client -- wget -qO- --timeout=2 http://web; done ) >/dev/null 2>&1 &
  gen=$!; set +m
  trap 'kill -- -"$gen" 2>/dev/null; wait "$gen" 2>/dev/null' EXIT; trap 'exit 130' INT TERM
  netlab debug client -it --image=nicolaka/netshoot:v0.17 --target=client \
    --profile=netadmin -- tcpdump -nni eth0 -c 10 port 80
)
```

Two `kubectl debug` details matter here. The `--share-processes` flag only applies together with `--copy-to`, when kubectl makes a copy of the Pod; an ephemeral container never needs it to see the network. And the default profile, `general`, adds neither `NET_ADMIN` nor `NET_RAW`; whether capture then works depends on the container runtime's default capabilities, so ask for `netadmin` explicitly when you capture packets. Ephemeral containers stay in the Pod until the Pod is deleted, so use them on Pods you are allowed to modify.

When pod-to-pod traffic fails, read the shape of the failure before changing anything. If no pods can reach any other pods, the CNI plugin or node networking is suspicious. If same-node traffic works but cross-node traffic fails, local Linux bridges may be fine while overlay encapsulation, routing, or firewall rules between nodes are broken. If ICMP works but TCP fails on one port, the pod network may be healthy and the problem may be NetworkPolicy, the listening process, or the wrong port.

```mermaid
flowchart TD
    Start["<b>POD-TO-POD TROUBLESHOOTING</b>"]
    S1["ping fails to any pod"] --> C1["Likely Cause: CNI not working"]
    S2["ping works, TCP fails"] --> C2["Likely Cause: NetworkPolicy or app issue"]
    S3["Same node works, cross fails"] --> C3["Likely Cause: CNI cross-node issue"]
    S4["Some pods work, some don't"] --> C4["Likely Cause: Specific pod/node problem"]
    S5["Intermittent failures"] --> C5["Likely Cause: MTU mismatch, overload"]
    
    Start --> S1
    Start --> S2
    Start --> S3
    Start --> S4
    Start --> S5
```

CNI troubleshooting has two sides: Kubernetes objects and node-local files. From the API, you can confirm whether the CNI plugin's DaemonSet pods are present and healthy on every node; list the DaemonSets rather than guessing a plugin name, because the plugin differs between clusters (kind runs `kindnet`, other clusters run Calico, Cilium, Flannel or a cloud provider's plugin). From the node, you can confirm whether the container runtime has CNI configuration under `/etc/cni/net.d/` and plugin binaries under `/opt/cni/bin/`. In a managed cluster, you may not be able to read those files, but knowing they exist helps you interpret events such as `FailedCreatePodSandBox` or pods stuck in `ContainerCreating`.

```bash
# Find the CNI plugin: list the DaemonSets and their pods on every node.
kubectl -n kube-system get daemonsets
kubectl -n kube-system get pods -o wide

# Check the CNI pod logs.
kubectl -n kube-system logs <cni-pod>

# On the node itself (an SSH session on a kubeadm node; inside the node container on kind):
ls -la /etc/cni/net.d/
ls -la /opt/cni/bin/
```

| Issue | Symptom | Fix |
|-------|---------|-----|
| CNI pods not running | New pods stuck in `ContainerCreating` with sandbox errors | Deploy or repair the CNI plugin |
| CNI config missing | Pods cannot get IPs; the node may report `NetworkReady=false` | Check `/etc/cni/net.d/` and kubelet events |
| CNI binary missing | Runtime sandbox errors | Install or repair CNI binaries |
| CIDR overlap | IP conflicts or unpredictable routing | Reconfigure pod CIDR or conflicting network ranges |
| MTU mismatch | Intermittent drops, especially on larger responses | Align MTU settings across overlay and underlay |

### DNS and CoreDNS Checks

DNS sits above pod routing but below most Service symptoms, so it deserves its own deliberate pass. A pod with the default `ClusterFirst` DNS policy receives a `/etc/resolv.conf` that points to the cluster DNS Service, named `kube-dns` for compatibility, which is backed by CoreDNS pods in `kube-system` on kubeadm and kind clusters. The file also carries a search list (`<namespace>.svc.cluster.local svc.cluster.local cluster.local`) and `options ndots:5`, so a C library resolver tries the search domains first for any name with fewer than five dots. That is why `data.prod` and `data.prod.svc.cluster.local` both reach the `data` Service in the `prod` namespace from a normal application. Slow DNS can be just as damaging as failed DNS because retries can make a healthy application look overloaded.

```mermaid
flowchart TD
    A["Pod makes DNS query"]
    B["/etc/resolv.conf<br>(points to kube-dns service)"]
    C["kube-dns Service<br>(10.96.0.10 typically)"]
    D["CoreDNS Pods<br>(in kube-system)"]
    E["Cluster domain (*.svc.cluster.local) -> resolve"]
    F["External domain -> forward to upstream DNS"]

    A --> B
    B --> C
    C --> D
    D --> E
    D --> F
```

Test DNS from the same source pod that experiences the failure. Testing from your laptop, from a node, or from a different namespace changes the resolver configuration and NetworkPolicy context. Prefer fully qualified names when validating cluster DNS from minimal images; a failure on a short name but success on the FQDN may reveal search-path assumptions rather than a broken CoreDNS zone. If cluster names resolve but external names fail, CoreDNS may be healthy for Kubernetes zones while upstream forwarding, node DNS, or egress policy remains broken.

BusyBox images need one extra caution, because BusyBox's `nslookup` is its own small DNS client rather than the C library resolver. In the BusyBox 1.36 source, it appends the `search` domains only to a name with no dot at all, and it ignores `ndots`. So from a `busybox:1.36` pod, `nslookup web` finds the Service through the first search domain (it queries every search domain at once, so it also prints `NXDOMAIN` for the others and exits non-zero; read the answer, not the exit status), while `nslookup web.network-lab` or `nslookup kubernetes.default` returns only `NXDOMAIN` even though cluster DNS is healthy, and `wget http://web.network-lab` in the same pod still works because `wget` uses the C library resolver. Treat a BusyBox `NXDOMAIN` on a dotted short name as a tool limit, not a DNS failure: repeat it with the FQDN, or use the `dnsutils` Pod from the DNS debugging guide when you need resolver behaviour that matches your applications. <!-- exam-version-literal: example 1.36 -->

```bash
# Check the pod's DNS config: nameserver, search list, ndots.
kubectl exec <pod> -- cat /etc/resolv.conf

# Test cluster DNS with the FQDN first (reliable from BusyBox and glibc clients).
kubectl exec <pod> -- nslookup kubernetes.default.svc.cluster.local

# Test service DNS (FQDN form is the reliable check from BusyBox).
kubectl exec <pod> -- nslookup <service-name>.<namespace>.svc.cluster.local
# A one-label name also resolves from BusyBox, which applies the search list to it;
# BusyBox also prints NXDOMAIN for the other search domains and exits non-zero.
kubectl exec <pod> -- nslookup <service-name>

# Test external DNS.
kubectl exec <pod> -- nslookup example.com
```

CoreDNS itself is reached through a Kubernetes Service, so DNS troubleshooting often becomes Service troubleshooting for the `kube-dns` Service. Check the CoreDNS pods, logs, Service, ConfigMap, and EndpointSlices before editing application workloads. The CoreDNS pods carry the label `k8s-app=kube-dns`, again for backward compatibility with the original kube-dns add-on. A `kube-dns` Service with no ready endpoints means queries have nowhere to go, while a forwarding loop or bad upstream resolver can make CoreDNS repeatedly restart. A restrictive egress NetworkPolicy can also block UDP or TCP port 53, which looks like DNS failure even when CoreDNS is perfectly healthy.

```bash
# Check CoreDNS pods.
kubectl -n kube-system get pods -l k8s-app=kube-dns
kubectl -n kube-system logs -l k8s-app=kube-dns

# Check the kube-dns service.
kubectl -n kube-system get svc kube-dns

# Check the CoreDNS configmap.
kubectl -n kube-system get configmap coredns -o yaml

# Verify the kube-dns endpoints and their ready conditions.
kubectl -n kube-system get endpointslice -l kubernetes.io/service-name=kube-dns
kubectl -n kube-system describe endpointslice -l kubernetes.io/service-name=kube-dns
```

| Issue | Symptom | Diagnosis | Fix |
|-------|---------|-----------|-----|
| CoreDNS not running | All DNS fails | Check CoreDNS pods | Fix or restart CoreDNS |
| Wrong nameserver | DNS timeout | Check `/etc/resolv.conf` | Fix the kubelet `clusterDNS` setting or the Pod's `dnsPolicy` |
| CoreDNS forwarding loop | CoreDNS pods in `CrashLoopBackOff`, DNS fails or flaps | `Loop ... detected` in CoreDNS logs | Point the node resolver configuration or `forward` at a real upstream |
| Network policy blocks | DNS times out from selected pods only | Check egress policies that select the client | Allow egress to CoreDNS on UDP and TCP 53 |
| `ndots` issue | Slow external DNS | Check `ndots` in `resolv.conf` | Adjust `dnsConfig` only when justified |

Use fixes that match the evidence. Scaling CoreDNS helps only when there are too few healthy replicas; it does not repair a blocked egress policy or a bad Service selector. Editing the CoreDNS ConfigMap can be necessary for loop or upstream problems, but it is a cluster-level change and should be treated as such. In an exam lab you may make a direct correction, while in production you would normally capture the current ConfigMap, make the smallest change, and monitor logs plus DNS query behavior.

```bash
# Check the CoreDNS deployment.
kubectl -n kube-system get deployment coredns

# Preview scaling up if replicas were accidentally reduced (drop --dry-run=server to apply).
kubectl -n kube-system scale deployment coredns --replicas=2 --dry-run=server

# Check for pod issues.
kubectl -n kube-system describe pod -l k8s-app=kube-dns --show-events=true
```

The CoreDNS `loop` plugin sends a probe query to itself at startup; if the probe comes back more than twice, CoreDNS concludes it is forwarding to itself and halts the process, so Kubernetes restarts it and the Pod ends up in `CrashLoopBackOff`. The usual cause is the `forward . /etc/resolv.conf` line meeting a node whose resolver file names a local stub such as `127.0.0.53` from systemd-resolved. The permanent fix is a real upstream: point the kubelet's `resolvConf` at the full resolver file (`/run/systemd/resolve/resolv.conf` with systemd-resolved; kubeadm detects systemd-resolved and sets this for you), or forward to explicit upstream servers. Deleting the `loop` line only hides the loop.

```bash
# Check logs for a "Loop" message.
kubectl -n kube-system logs -l k8s-app=kube-dns | grep -i loop

# Inspect the forward line in the Corefile, then fix the upstream it points at.
kubectl -n kube-system get configmap coredns -o jsonpath='{.data.Corefile}' | grep -n forward
```

```bash
# On the node (SSH on a kubeadm node; inside the node container on kind):
# kubelet config for cluster DNS and the resolver file it hands to Pods.
grep -A 2 -E 'clusterDNS|resolvConf' /var/lib/kubelet/config.yaml

# clusterDNS should list the kube-dns Service IP, for example:
# - 10.96.0.10
```

## Service, Policy, and External Paths

### Service Translation and EndpointSlices

Service troubleshooting starts after you know the source pod can send traffic and resolve names. A ClusterIP is not a real pod address; it is a virtual IP that kube-proxy, or an equivalent dataplane, translates to one of the Service's endpoints. That translation depends on a chain of objects: the Service selector must match pod labels, the EndpointSlice controller must list the selected pods in the Service's EndpointSlices, those endpoints must be ready, and the Service port must map to the actual container port. A failure in any one of those objects can make a healthy pod look unreachable.

```mermaid
flowchart TD
    A["Client Pod"]
    B["DNS Resolution<br>(service.namespace -> ClusterIP)"]
    C["kube-proxy Rules<br>(iptables/nftables)"]
    D["Endpoint Selection<br>(one of the ready backend pods)"]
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
    
    Note["Each step can fail - check systematically"]
```

Test a Service by both ClusterIP and DNS name when possible. If the ClusterIP works but the DNS name fails, the Service object and endpoints are probably functional while DNS is not. If DNS resolves but the ClusterIP fails, focus on the Service ports, endpoints, readiness, traffic policy, kube-proxy, and policy. If the pod IP works but the Service fails, compare `port` and `targetPort` before assuming the application changed.

```bash
# Test by ClusterIP.
kubectl exec <pod> -- wget -qO- --timeout=2 http://<service-cluster-ip>:<port>

# Test by DNS name.
kubectl exec <pod> -- wget -qO- --timeout=2 http://<service-name>:<port>

# Test with curl if available.
kubectl exec <pod> -- curl -s --connect-timeout 2 http://<service-name>:<port>
```

Endpoints are the most important Service clue, and on current clusters the place to read them is the EndpointSlice API. The older v1 Endpoints API has been deprecated since Kubernetes v1.33: it cannot represent dual-stack Services, lacks fields that newer features such as `trafficDistribution` need, and truncates Services with more than 1000 endpoints, so `kubectl get endpoints` also prints a deprecation warning. The troubleshooting question is unchanged: did the Service choose the pods you thought it chose, and are those pods currently eligible to receive traffic? <!-- exam-version-literal: historical 1.33 -->

Read the answer carefully, because the short table hides half of it. A selected Pod that has an IP is listed in the EndpointSlice even while it is not Ready; its `ready` condition is then `false`, and kube-proxy does not send new connections to it. The `kubectl get endpointslice` table prints every address with no conditions, and `<unset>` when the list is empty. So a populated `ENDPOINTS` column does not prove a ready backend; `kubectl describe endpointslice` or `-o yaml` shows the conditions.

```bash
# Check service exists and has correct type and ports.
kubectl get svc <service-name>
kubectl describe svc <service-name>

# Critical: list the Service's EndpointSlices. ENDPOINTS shows <unset> when none are selected.
kubectl get endpointslice -l kubernetes.io/service-name=<service-name>

# Read each endpoint's conditions: Ready, Serving, Terminating.
kubectl describe endpointslice -l kubernetes.io/service-name=<service-name>

# Check selector matches pods.
kubectl get svc <service-name> -o jsonpath='{.spec.selector}'
kubectl get pods -l <selector>

# Check pods are Ready.
kubectl get pods -l <selector> -o wide
```

What the client sees depends on why there is no backend. With no endpoints at all, kube-proxy in its default iptables mode installs a `REJECT` rule for the Service (its comment reads `<namespace>/<service> has no endpoints`), so a client gets an immediate connection refused rather than a timeout. Traffic policies add a quieter case. With `internalTrafficPolicy: Local`, kube-proxy routes in-cluster traffic only to endpoints on the client's own node (ready ones, or serving-and-terminating ones when none is ready) and drops it when that node has neither, which looks like a timeout from some nodes only. With `externalTrafficPolicy: Local`, a node with neither kind of local endpoint does not forward external traffic for the Service, and for a LoadBalancer Service, load balancers learn which nodes to skip from its `healthCheckNodePort`: kube-proxy answers `200` only when it is healthy and the node has a local ready endpoint, so a node that is only draining terminating endpoints already answers `503`.

| Issue | Symptom | Diagnosis | Fix |
|-------|---------|-----------|-----|
| No endpoints | Connection refused | EndpointSlice `ENDPOINTS` shows `<unset>` | Fix selector, pod labels, or workload availability |
| Wrong selector | No endpoints | Compare Service selector and pod labels | Patch the Service selector or relabel pods |
| Wrong port | Connection refused | Check Service `port` versus `targetPort` | Align Service mapping with container listener |
| Pods not Ready | Endpoints listed with `ready: false`; refused if none is ready | `kubectl describe endpointslice`, readiness probes, pod conditions | Fix readiness probe or application health |
| `internalTrafficPolicy: Local` | Timeouts from nodes without a local backend | `kubectl get svc -o yaml`, pod placement with `-o wide` | Add local backends or use `Cluster` |
| kube-proxy down | Many Services fail on a node or cluster-wide | Check kube-proxy pods and node rules | Restart or repair kube-proxy configuration |

```bash
# Check kube-proxy pods when many Services fail from a node or across the cluster.
kubectl -n kube-system get pods -l k8s-app=kube-proxy -o wide
```

```bash
# Inspect recent kube-proxy logs for rule-programming or backend errors.
kubectl -n kube-system logs -l k8s-app=kube-proxy --tail=50
```

Selector and port bugs are common because they are visually small but semantically large. A Deployment might label pods `app.kubernetes.io/name: web` while an older Service selects `app: web`, producing no endpoints even though both objects look reasonable at a glance. A Service might expose port 80 and target port 8080, while the container listens on 80, which produces a refused connection after traffic reaches the pod. Which approach would you choose here and why: patch the Service selector to match existing pods, or change pod labels to match the Service?

```bash
# Get service selector.
kubectl get svc my-service -o jsonpath='{.spec.selector}'
# Example output: {"app":"myapp"}

# Get pod labels.
kubectl get pods --show-labels

# If they do not match, preview the Service selector fix (drop --dry-run=server -o yaml to apply).
kubectl patch svc my-service --dry-run=server -o yaml -p '{"spec":{"selector":{"app":"correct-label"}}}'
# Or fix pod labels when the Service selector is the intended contract.
```

```bash
# Check service ports.
kubectl get svc my-service -o yaml | grep -A 10 "ports:"

# Verify pod is listening on targetPort.
kubectl exec <pod> -- netstat -tlnp
# Or use ss when netstat is unavailable.
kubectl exec <pod> -- ss -tlnp

# Preview the service port mapping fix (drop --dry-run=server -o yaml to apply).
kubectl patch svc my-service --dry-run=server -o yaml -p '{"spec":{"ports":[{"port":80,"targetPort":8080}]}}'
```

### kube-proxy Modes and Their State

kube-proxy watches Services and EndpointSlices and programs each node so that traffic to a ClusterIP reaches an endpoint. How it programs the node is its mode, and the mode decides which node-level tool shows you the rules. On Linux the modes are `iptables`, `nftables` and `ipvs`. When no mode is set, Kubernetes 1.37 uses `iptables`, and since 1.37 kube-proxy logs a warning when the mode is not set explicitly, because a future release will switch the default to `nftables`. kubeadm 1.37 writes `mode: iptables` into its kube-proxy configuration when you do not choose one, and kind also defaults to `iptables`. `nftables` mode has been GA since 1.33. `ipvs` mode has been deprecated since 1.35: the documentation plans to disable it by default in 1.40, behind a new `KubeProxyIPVS` feature gate, and to remove it in 1.43, so new clusters should not choose it. <!-- exam-version-literal: historical 1.33 1.35 1.37 1.40 1.43 -->

```bash
# Which mode is this kube-proxy using? On kubeadm and kind clusters the config lives in a ConfigMap.
kubectl -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\.conf}' | grep -E '^mode:'

# On the node, the rules for one Service (iptables mode):
iptables-save | grep '<namespace>/<service>'
```

Treat kube-proxy as a later suspect, not an early one: for a single Service with no endpoints or a wrong `targetPort`, kube-proxy is doing exactly what the API tells it to do. Some clusters replace kube-proxy entirely with their CNI plugin's own Service implementation; then the kube-proxy pods are absent and you follow that plugin's tooling instead.

### NetworkPolicy Direction and DNS Egress

NetworkPolicy adds another decision layer because it changes what traffic is allowed after pods are selected by policy. A pod becomes isolated for a direction only when some policy selecting that pod lists that direction in its `policyTypes`; policies that select it for the other direction leave this one alone. Within one direction for one pod, policies are additive: traffic is allowed if any applicable policy allows it. A connection is allowed only when applicable egress rules on the source pod and ingress rules on the destination pod BOTH permit it, and reply traffic for an allowed connection is allowed implicitly. This is the source of many surprises: adding an ingress-only policy does not restrict egress, while adding `Egress` with no egress rules blocks DNS, package repositories, APIs, and other dependencies.

```mermaid
flowchart TD
    A["No NetworkPolicy selects the pod for a direction"] --> B["That direction: all traffic allowed"]
    C["A NetworkPolicy selects the pod and lists the direction in policyTypes"] --> D["That direction is isolated, then:"]
    
    D --> E["Ingress rules: What can connect TO this pod"]
    D --> F["Egress rules: What this pod can connect TO"]
    
    E -.-> G["No ingress rules in any such policy -> all ingress denied"]
    F -.-> H["No egress rules in any such policy -> all egress denied"]
    
    I["Policies are additive: If ANY applicable policy allows, it is allowed"]
```

*Diagram caption: the additive union above applies to multiple policies for ONE pod and ONE direction (ingress or egress), not the full bidirectional check between two pods.*

Policy debugging must use the real source and destination pods because labels, namespaces, and directions all matter. A test from a privileged debug namespace may bypass the exact rule that blocks the application. Always list policies in the relevant namespace, inspect pod selectors, and read both `policyTypes` and rule bodies. Remember that Kubernetes defines the API semantics, while the network plugin must implement enforcement; a cluster without NetworkPolicy enforcement accepts the objects without filtering any traffic. Enforcement is also asynchronous: a plugin may take a moment to apply a new policy, and whether a policy change affects connections that are already open is implementation-defined, so retest with a new connection after each change.

```bash
# List all NetworkPolicies.
kubectl get networkpolicy -A

# Check policies in a specific namespace.
kubectl get networkpolicy -n <namespace>

# Examine policy details.
kubectl describe networkpolicy <name> -n <namespace>

# Check which pods are selected.
kubectl get networkpolicy <name> -n <namespace> -o jsonpath='{.spec.podSelector}'
```

| Issue | Symptom | Fix |
|-------|---------|-----|
| Egress blocks DNS | DNS times out from the selected pods | Allow egress to CoreDNS on UDP and TCP port 53 |
| Ingress too restrictive | Connection timeout from expected clients | Check ingress rules and add the correct source |
| Forgot namespace | Cross-namespace traffic blocked | Add a `namespaceSelector` or use same-namespace rules intentionally |
| Wrong pod selector | Policy not applied or applies to wrong pods | Fix `podSelector` labels and verify selected pods |
| Selectors in separate `to` items | Policy allows far more than intended | Put `namespaceSelector` and `podSelector` in the same item to require both |

The canonical DNS egress rule allows UDP and TCP port 53 to the CoreDNS pods. Select the namespace by `kubernetes.io/metadata.name`, an immutable label the control plane sets on every namespace to its name, and the pods by `k8s-app: kube-dns`. Note the YAML shape: `namespaceSelector` and `podSelector` in the same `to` item mean "pods with this label in this namespace". Written as two separate items (a second `-` before `podSelector`), they mean "any pod in `kube-system`, or any pod with this label in the policy's own namespace", which is a different and broader rule. A policy like this should be paired with application-specific egress allows rather than treated as a universal fix.

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-dns
spec:
  podSelector: {}  # All pods in this namespace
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

Optional test with Bash 4+ and `jq`, only after Step 4a succeeds and before 4b. Save the exact deny policy in memory, then [conditionally](https://v1-37.docs.kubernetes.io/docs/reference/using-api/api-concepts/#updates-to-existing-resources) move its selector off the server for one request. Expect the nginx page. The exit trap attempts restoration even if the request fails. A successful request must be followed by Step 4a’s expected timeout after restoration. If interrupted or the test fails, stop and use Cleanup to discard this private cluster. Never overwrite a replacement.

```bash
[[ ${policy_test:-} == "${NETLAB_DIR:?}" ]] && unset policy_test && (
# Save the policy.
deny=${policy_ids[web-deny-ingress]:?}
backup=$(netlab get networkpolicy web-deny-ingress -o json) &&
test_policy=$(jq -e --arg id "$deny" 'select(.metadata.uid==$id and .metadata.namespace=="network-lab" and
  .metadata.name=="web-deny-ingress" and .kind=="NetworkPolicy" and .apiVersion=="networking.k8s.io/v1" and
  .spec=={podSelector:{matchLabels:{app:"web"}},policyTypes:["Ingress"]} and
  (.metadata.resourceVersion|length>0)) | .spec.podSelector.matchLabels.app="unused"' <<< "$backup") &&
changed=$(netlab replace -f - -o json <<< "$test_policy") || exit 1
trap 'exit 130' INT
trap 'restored=$(jq -e --argjson old "$backup" "select(.metadata.uid==\$old.metadata.uid and (.metadata.resourceVersion|length>0)) | .spec=\$old.spec" <<< "$changed") &&
  netlab replace -f - <<< "$restored" || exit 1' EXIT

# Test connectivity.
sleep 5 && netlab exec client -- wget -qO- --timeout=2 http://web
) && sleep 5 &&
netlab_must_fail "download timed out" exec client -- wget -qO- --timeout=2 http://web && policy_test=$NETLAB_DIR
```

### External Access

External connectivity adds the fewest Kubernetes guarantees and the most environment-specific behavior. For outbound traffic, prove DNS first, then prove raw IP reachability, then compare pod behavior with node behavior. For inbound traffic, distinguish NodePort, LoadBalancer, and Ingress because each adds different infrastructure. A LoadBalancer stuck in `pending` is usually a cloud-controller or provider integration issue, while an Ingress returning the wrong response may be an ingress-controller, host rule, TLS, or backend Service issue.

```bash
# Test outbound.
kubectl exec <pod> -- wget -qO- --timeout=5 http://example.com

# If failing, check DNS resolution.
kubectl exec <pod> -- nslookup example.com

# Check the network path by IP, without DNS.
kubectl exec <pod> -- nc -zv -w 3 <external-ip> 443

# Compare node-level connectivity (run on the node).
curl -I http://example.com
```

```bash
# For a NodePort service.
curl http://<node-ip>:<node-port>

# For a LoadBalancer, if available.
kubectl get svc <service> -o jsonpath='{.status.loadBalancer.ingress[0].ip}'
curl http://<lb-ip>

# For Ingress.
curl -H "Host: <hostname>" http://<ingress-ip>
```

| Issue | Check | Fix |
|-------|-------|-----|
| NAT not working | Node packet rules and CNI egress behavior | Check CNI and kube-proxy or replacement dataplane |
| Firewall blocking | Cloud firewall rules or security groups | Open only the required ports and sources |
| No route to internet | Node routing and default gateway | Fix node network configuration |
| LoadBalancer pending | Cloud controller and provider events | Repair cloud integration or use the supported Service type |
| Some nodes never answer | `externalTrafficPolicy: Local` and pod placement | Expected for nodes with no local endpoint that is ready, or still serving while it terminates; check the load balancer health checks |

### Worked Example: Following One Failed Request

Exercise scenario: a frontend pod in namespace `shop` cannot call `http://orders.shop.svc.cluster.local:8080`, and the only symptom from the application log is a timeout. Start by resisting the urge to inspect the most complex component first. A timeout is a shape, not a diagnosis, and several layers can produce it. The useful move is to write a short fault statement that names the source pod, destination name, namespace, port, and error. That statement gives you a stable thread to follow while the cluster presents many tempting distractions.

The first check is whether the source pod has the resolver configuration Kubernetes should have provided. If `/etc/resolv.conf` points at an unexpected nameserver, then every Service name test becomes suspect. If the nameserver is the cluster DNS Service and `nslookup orders.shop.svc.cluster.local` returns an address, you have not proven the Service path, but you have proven that the source pod can reach DNS far enough to receive a useful answer. That small distinction prevents the common mistake of declaring the whole network healthy after one successful name lookup.

Next, compare a short Service name with the fully qualified name. If the fully qualified name works and the short name fails, the Service may exist while the namespace search path, the caller's assumption, or the lookup tool is wrong (remember BusyBox `nslookup` and dotted names). If both forms fail with the same timeout, inspect CoreDNS and DNS egress policy. If both forms resolve to the same ClusterIP, move on instead of continuing to tune DNS. Troubleshooting stays fast when you leave a layer after it gives you the specific proof you needed.

After DNS resolves, inspect the Service object and its EndpointSlices before testing deeper packet paths. A Service can resolve even when it has no backends, because the DNS record belongs to the Service object, not to the selected pods. No endpoints, or endpoints that are all `ready: false`, shift the investigation toward selectors, labels, readiness, or workload availability. Ready endpoints shift the investigation toward ports, policies, kube-proxy, or backend application behavior. The endpoint list is therefore the hinge between name discovery and actual traffic delivery.

Suppose the EndpointSlice is empty. The Service selector might be `app: orders`, while the Deployment template labels pods with `app.kubernetes.io/name: orders`. Both labels are reasonable in isolation, but Kubernetes does not infer that they mean the same workload. The repair should preserve the intended ownership model: if the platform standard says Services use the recommended `app.kubernetes.io/name` label, patch the Service; if an older Service contract is intentional, update the pod template and roll the Deployment. The exam version is usually simpler, but the reasoning is the same. Note that an empty Service usually answers with connection refused, so a pure timeout already hints that endpoints exist.

Suppose ready endpoints exist, yet the request still times out. Now test a selected pod IP directly from the same frontend pod, using the port that the application is supposed to listen on. If the pod IP works and the Service fails, the workload listener and pod route are probably healthy, so Service port mapping, traffic policy, or kube-proxy behavior deserves attention. If the pod IP fails in the same way, the Service is not the first suspect. You are now looking at policy, the target process, CNI routing, or node-level packet handling.

When a direct pod IP fails, distinguish timeout from refused connection. Refused connection normally means the destination stack answered but no process accepted the port, which points toward the application listener, container port, or `targetPort`. Timeout suggests a drop, missing route, blocked return path, or policy denial. That difference is why a raw `curl` result is not enough; you need to preserve the exact error, the tested destination, and whether the same source can reach anything else in the namespace.

Now add NetworkPolicy to the reasoning. If only pods from one namespace fail while pods in the target namespace succeed, policy becomes more likely than CNI. Inspect both sides of the rule: ingress to the `orders` pods and egress from the `frontend` pods. A policy that selects `orders` for ingress can block callers even when egress is open, while a policy that selects `frontend` for egress can block outbound traffic before it reaches the Service. Direction matters because Kubernetes treats ingress and egress isolation independently.

DNS failures after policy changes deserve extra care because they can masquerade as application outages. An egress deny policy without a DNS exception may prevent the pod from resolving `orders`, external package repositories, or cloud metadata endpoints. If a pod can reach a known IP but cannot resolve names, do not restart every CoreDNS pod first. Confirm the policy selects the client, then add an explicit DNS egress allow to the cluster DNS destination. That fix matches the symptom and preserves the security intent.

If the Service path works from one node but not another, return to CNI, node placement and traffic policy. Use `kubectl get pods -o wide` to identify where the source and destination pods run, then compare same-node and cross-node behavior. Same-node success with cross-node failure often indicates overlay encapsulation, routing, MTU, or firewall problems between nodes. A Service with `internalTrafficPolicy: Local` produces a similar node-dependent pattern on purpose. A selector issue, by contrast, affects all clients the same way because the Service has the same endpoint set from the API perspective.

MTU problems are especially confusing because small checks can pass while larger responses fail. A tiny TCP handshake or short HTTP response may succeed, then a larger payload stalls when encapsulation overhead pushes packets beyond the real path MTU. The symptom often appears intermittent because it depends on response size, path, and retransmission behavior. In that case, look for CNI documentation, node interface MTU, overlay mode, and whether recent infrastructure changes altered the underlay network.

kube-proxy is a later suspect, not an early one. If many Services fail from one node, or if ClusterIP traffic behaves differently depending on the source node, kube-proxy rules or the node dataplane may be involved. Check kube-proxy pods, node logs, and whether the cluster uses iptables, nftables, or another implementation. For a single Service with no endpoints or a wrong target port, kube-proxy is probably doing exactly what the API tells it to do, so changing kube-proxy would only add risk.

External access should be debugged only after the internal Service path is proven. If a pod inside the cluster can reach the Service by DNS and ClusterIP, then the workload, endpoints, and basic Service plumbing are healthy. An external failure through Ingress or LoadBalancer belongs to the outer path: ingress-controller rules, host headers, TLS, cloud load balancer health checks, NodePort reachability, `externalTrafficPolicy`, or firewall policy. This separation keeps you from relabeling pods when the real issue is a missing host rule.

Ingress troubleshooting also depends on preserving the HTTP host header. A request to the ingress IP without the expected `Host` value may hit a default backend, while the same IP with the correct host routes to the intended Service. That is why `curl -H "Host: <hostname>" http://<ingress-ip>` is a sharper test than a bare curl to the IP. If the host-specific request works but public DNS fails, the Kubernetes path may be healthy and the remaining problem may live in external DNS or load balancer configuration.

LoadBalancer troubleshooting varies by provider, but the decision point is still straightforward. If the Service remains pending, Kubernetes did not receive an external address from the cloud or load-balancer integration. If it has an external address but health checks fail, inspect node ports, firewall rules, service annotations, `externalTrafficPolicy`, and backend readiness. If the load balancer reaches the ingress controller but the controller cannot reach the backend Service, return to the internal Service checks you already practiced. Each provider adds details, but the layered method remains stable.

Packet capture is most useful after you have a precise question. Capturing on every node before forming a hypothesis creates noise and may require privileges you do not need. A better question is, "Do packets for port 8080 arrive at the target pod when the frontend connects?" An ephemeral debug container with `tcpdump` and the `netadmin` profile can answer that without modifying the application image. If packets arrive but no response leaves, inspect the application listener or local policy. If packets never arrive, move backward toward Service, policy, CNI, or source routing.

Be careful with successful tests, too. A successful `nslookup` proves that a DNS query completed; it does not prove that the application protocol works. A successful `ping` proves only some IP reachability if ICMP is allowed; it does not prove TCP on the application port. A successful `curl` from a different namespace proves the destination can answer somebody; it does not prove the affected source is allowed. Good troubleshooting treats every success as a bounded proof with a clear edge.

In exam conditions, write the smallest fix that restores the intended path. If endpoints are empty because of a selector mismatch, patch the selector or labels rather than restarting the Deployment. If DNS is blocked by policy, add the DNS egress rule rather than deleting every policy. If `targetPort` is wrong, fix the Service mapping rather than changing the application image. The fastest fix is usually the one closest to the failing proof, not the one that touches the most famous component.

In production conditions, the same method gains one more requirement: preserve evidence before and after the change. Capture the failed command, the relevant object output, the proposed correction, and the successful retest. That evidence lets reviewers see why a label patch, policy rule, or Service port change was justified. It also protects future responders from repeating the same investigation when a similar symptom appears later in another namespace.

Finally, convert the investigation into a reusable drill. Pick one healthy Service and practice resolving its name, listing EndpointSlices, testing ClusterIP, testing a selected pod IP, checking policy, and identifying node placement. Then deliberately break one variable in a lab namespace and predict the symptom before running the command. This kind of rehearsal builds the mental index you need when the real failure is noisy, time-bound, and surrounded by unrelated cluster events.

Another useful habit is to name the boundary you just crossed. When you move from a Service name to a ClusterIP, you crossed the DNS boundary. When you move from a ClusterIP to a selected pod IP, you crossed the Service translation boundary. When you move from same-node traffic to cross-node traffic, you crossed the CNI node boundary. Naming those boundaries makes your notes clearer and helps a reviewer understand why the next command follows from the previous one.

The same boundary habit keeps you honest about rollback. If you changed a NetworkPolicy to test a policy boundary, the retest should exercise the same source, destination, and port that failed before. If you changed a Service selector to test the endpoint boundary, the retest should show ready endpoints returning before you declare the application fixed. A change that improves a different path may still be useful information, but it does not prove that the original incident is resolved.

You should also separate control-plane truth from data-plane truth. The API may show a correct Service selector, EndpointSlices, and policies, while a node still has stale packet rules or a CNI process is unhealthy. Conversely, the node dataplane may be ready, while the API objects tell it to route to nothing because every endpoint is `ready: false`. Good troubleshooting checks both views at the moment they become relevant instead of assuming one view automatically guarantees the other.

Readiness deserves special attention because it is intentionally conservative. When a pod is not Ready, its endpoint stays in the EndpointSlice with `ready: false`, and kube-proxy stops sending new connections to it, which protects clients from a backend that cannot safely receive traffic. That behavior is correct even when it surprises someone who only looked at `Running` status. If a rollout fails readiness because a database dependency is unavailable, the Service symptom may be no ready endpoints, but the real fix belongs to the application dependency or readiness probe design.

Named ports can make Service manifests easier to maintain, but they add one more thing to inspect. A Service `targetPort` can refer to a named container port, and that name must exist on the selected pods. If a Deployment changes the port name while leaving the number familiar, the YAML can look reasonable while traffic goes nowhere useful. In troubleshooting, inspect the rendered pod spec and Service together, not just the Service summary.

Dual-stack clusters add another source of misleading partial success. A client might resolve both IPv4 and IPv6 addresses, then prefer an address family that the path cannot actually carry. The symptom can look like slow connection attempts or inconsistent behavior across images and client libraries. If a cluster uses dual-stack networking, include address family in your notes and compare what DNS returned with what the source pod actually tried to connect to; a dual-stack Service has one EndpointSlice per address family, which the deprecated Endpoints API cannot show.

Headless Services are a deliberate exception to the usual ClusterIP mental model. They return individual ready backend pod addresses through DNS instead of sending traffic through a virtual IP. That makes them useful for stateful systems, but it changes the debugging path: DNS answers now expose pod membership directly, and kube-proxy translation is not the central question. If a headless Service is involved, inspect the DNS answer set, pod readiness, and StatefulSet identity before using the ordinary ClusterIP checklist.

ExternalName Services are another exception because they do not select pods at all. They create a DNS CNAME to an external name, and the control plane creates no EndpointSlices for them, so missing endpoints are expected and not a failure. If a learner applies the endpoint-first rule without recognizing the Service type, they may chase a selector that does not exist. Always read the Service type early; ClusterIP, Headless, NodePort, LoadBalancer, Ingress backend, and ExternalName each change which checks are meaningful.

Finally, remember that troubleshooting commands can alter timing. Starting a debug pod, running repeated DNS queries, or deleting a policy in a lab changes the environment enough to mask race conditions or cache behavior. That does not mean you should avoid tools; it means you should record the order of observations and prefer the least invasive command that can answer the current question. Clear notes turn a live debugging session into evidence rather than folklore.

## Patterns & Anti-Patterns

Good network troubleshooting is repeatable because it turns vague connectivity complaints into a fixed sequence of proofs. The sequence should begin from the complaining workload, not from the object you suspect. From there, use progressively broader checks: local resolver config, DNS response, direct pod IP, Service ClusterIP, EndpointSlices, policy, node path, and external infrastructure. This pattern avoids the common trap where an engineer edits three unrelated objects and then cannot tell which change altered the outcome.

| Pattern | When to Use | Why It Works | Scaling Consideration |
|---------|-------------|--------------|-----------------------|
| Source-based testing | Any user-facing network failure | It preserves namespace, labels, service account, DNS config, and policy context | Use ephemeral containers on the real client, or debug pods that mirror its labels |
| Endpoint-first Service debugging | Service resolves but traffic fails | No endpoints, or none ready, explains many Service failures quickly | Read EndpointSlice conditions, not just the address list |
| Policy isolation by direction | NetworkPolicy may be involved | Ingress and egress isolation are separate, so direction prevents false conclusions | Maintain policy diagrams or generated reports for busy namespaces |
| Compare pod IP and Service path | Unsure whether Service plumbing is broken | Direct pod IP proves the workload listener and pod route before testing virtual IP translation | Automate smoke tests that hit both direct and Service paths in staging |

Anti-patterns usually come from moving faster than the evidence. Restarting CoreDNS because any network symptom mentions a name wastes time when the Service has no endpoints. Deleting all NetworkPolicies proves little if you never tested from the affected source pod first. Editing kube-proxy or CNI settings before proving a simple selector mismatch turns a local bug into a cluster risk. A better habit is to make one observation, form one hypothesis, run one command that can disprove it, and then move to the next layer.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Restarting cluster components first | You disrupt healthy systems and hide the original signal | Prove DNS, endpoints, policy, and pod listener state first |
| Testing from an unrelated debug pod | The debug pod may have different namespace, labels, DNS, and policy | Test from the actual source pod or mirror its labels and namespace |
| Treating `Connection refused` as a routing issue | Something answered with a rejection: a closed port or a Service with no endpoints | Check EndpointSlices, `targetPort`, container listener, and readiness before CNI |
| Ignoring readiness | A pod can be Running but listed with `ready: false` | Check readiness probes and EndpointSlice conditions before blaming kube-proxy |
| Trusting a BusyBox `NXDOMAIN` on a dotted short name | BusyBox `nslookup` skips the search list for names with a dot | Retest with the FQDN or a `dnsutils` Pod |
| Assuming NetworkPolicy always works | The API object may exist without CNI enforcement | Prove enforcement with traffic: a connection the policy allows succeeds while one it denies fails; the plugin's logs can explain a failed test but cannot replace it |
| Fixing DNS by hard-coding IPs | You bypass service discovery and create brittle configuration | Repair CoreDNS, `kube-dns` endpoints, or DNS egress policy |

## Decision Framework

Use the first reliable symptom to choose the next branch, then keep narrowing until only one layer remains. This framework is not a replacement for judgement, but it prevents expensive detours. The important detail is that each branch asks for evidence that can be collected quickly with `kubectl` and ordinary network tools. If a branch proves healthy, do not keep working there just because it was your first suspicion.

```mermaid
flowchart TD
    A["Start from affected source pod"] --> B{"Can resolve Service DNS (FQDN)?"}
    B -- "No" --> C["Inspect resolv.conf, CoreDNS, kube-dns EndpointSlices, DNS egress policy"]
    B -- "Yes" --> D{"Does direct pod IP work?"}
    D -- "No" --> E["Inspect app listener, pod route, CNI, same-node vs cross-node path"]
    D -- "Yes" --> F{"Does Service ClusterIP work?"}
    F -- "No" --> G["Inspect selector, EndpointSlice conditions, ports, traffic policy, kube-proxy"]
    F -- "Yes" --> H{"Does namespace or client identity change result?"}
    H -- "Yes" --> I["Inspect NetworkPolicy ingress and egress selectors"]
    H -- "No" --> J{"Is failure external only?"}
    J -- "Yes" --> K["Inspect Ingress, LoadBalancer, NodePort, firewall, cloud routes"]
    J -- "No" --> L["Inspect application protocol, retries, TLS, and upstream behavior"]
```

| Symptom | First Command | Likely Branch | Do Not Do Yet |
|---------|---------------|---------------|---------------|
| DNS name times out | `kubectl exec <pod> -- nslookup <service>.<namespace>.svc.cluster.local` | DNS or DNS egress | Do not patch Service ports |
| DNS resolves but connection is refused | `kubectl get endpointslice -l kubernetes.io/service-name=<service>` | Selector, labels, readiness, `targetPort` | Do not restart CoreDNS |
| Pod IP works but Service fails | `kubectl describe svc <service>` | Service ports, endpoints, traffic policy, kube-proxy | Do not rebuild the application image |
| Same namespace works, other namespace fails | `kubectl get networkpolicy -A` | NetworkPolicy selectors | Do not delete policies cluster-wide |
| Internal works, external fails | `kubectl get ingress,svc` | Ingress, LoadBalancer, NodePort, firewall | Do not change pod labels first |

Apply the framework with a strict bias toward reversible observations. Reads are cheap, packet captures are targeted, and one temporary lab-only policy removal is easier to reason about than a cluster-wide restart. In an exam, the fastest path is usually a small correction to labels, ports, readiness, DNS config, or a policy rule. In production, the safest path includes saving before-and-after evidence so reviewers can see why the change matched the failure.

## Did You Know?

- Kubernetes Services are virtual abstractions. kube-proxy still defaults to iptables mode on Linux in Kubernetes 1.37 and warns when the mode is left unset, because a future release will make nftables the default; IPVS mode has been deprecated since 1.35. <!-- exam-version-literal: historical 1.35 1.37 -->
- DNS for Services is exposed through a Service named `kube-dns`, and the CoreDNS pods behind it carry the label `k8s-app=kube-dns`, both kept for backward compatibility with the original kube-dns add-on.
- NetworkPolicies are additive within each direction for one pod, but a cross-pod connection requires BOTH matching egress on the source and ingress on the destination.
- EndpointSlices replaced the v1 Endpoints API, which has been deprecated since Kubernetes v1.33; `kubectl get endpoints` now prints a deprecation warning, so make `kubectl get endpointslice -l kubernetes.io/service-name=<service>` your habit. <!-- exam-version-literal: historical 1.33 -->

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Not checking endpoints | The Service object exists, so it feels like routing must be configured | Always check the Service's EndpointSlices and their conditions before changing DNS or CNI |
| Reading only the EndpointSlice address list | The `get` table lists not-ready Pods too and hides conditions | Use `kubectl describe endpointslice` and look at `Ready` |
| Forgetting DNS in NetworkPolicy | Egress deny rules block UDP and TCP port 53 along with application traffic | Add a narrow egress allow to the CoreDNS pods |
| Testing from the wrong pod | Debug pods in another namespace have different labels and policy context | Test from the actual source pod or intentionally mirror its namespace and labels |
| Ignoring pod readiness | Running pods stay listed with `ready: false` until probes pass | Check readiness probes, pod conditions, and endpoint conditions together |
| Confusing `port` and `targetPort` | The Service accepts one port but forwards to a different container port | Match `targetPort` to the process listening inside the selected pods |
| Treating all timeouts as CNI failures | Policy drops, firewall drops, and Local traffic policies can all look like timeouts | Compare DNS, pod IP, Service IP, node placement, and namespace-specific behavior |
| Hard-coding ClusterIPs during a DNS issue | The workaround bypasses service discovery and creates future drift | Fix CoreDNS, resolver config, or DNS egress instead of embedding IPs |

## Quiz

<details>
<summary>Question 1: A frontend pod can resolve <code>api.shop.svc.cluster.local</code>, but <code>wget</code> to the Service returns connection refused. What do you check next, and why?</summary>

DNS has already been proven good enough to return the Service name, so the next checks should focus on Service translation and the backend listener. Run `kubectl get endpointslice -l kubernetes.io/service-name=api` and `kubectl describe endpointslice` for the same label, then `kubectl describe svc api` for its ports. A refusal means something rejected the port: either the Service has no ready endpoints, which kube-proxy rejects, or traffic reached a pod where no process listens on the `targetPort`. If there are no endpoints, fix selector labels or readiness before changing kube-proxy or CNI settings.

</details>

<details>
<summary>Question 2: Your team adds an egress NetworkPolicy, and suddenly pods cannot resolve internal or external names, although direct IP traffic still works. How do you fix the failure?</summary>

The policy isolated egress for those pods and forgot DNS, so DNS packets to CoreDNS are being dropped. Confirm the policy selects the affected pods, then allow UDP and TCP port 53 to the CoreDNS pods, selected with `namespaceSelector` `kubernetes.io/metadata.name: kube-system` and `podSelector` `k8s-app: kube-dns` in the same `to` item. Direct IP connectivity working is an important clue because it separates routing from name resolution. The fix should be a narrow DNS egress allow plus any required application destinations, not removing all policy controls.

</details>

<details>
<summary>Question 3: After a Deployment rollout, clients of a Service get connection refused. The new pods are Running. What evidence explains the failure?</summary>

Running pods are not enough. First compare `kubectl get svc <name> -o jsonpath='{.spec.selector}'` with `kubectl get pods --show-labels`: if the rollout changed the labels, the EndpointSlice is empty (`<unset>`) and kube-proxy rejects connections. If the labels match, read `kubectl describe endpointslice -l kubernetes.io/service-name=<name>`: the new pods are listed, but with `Ready: false` while their readiness probes fail, so no endpoint is ready. Fix the selector or labels according to the workload contract, or fix the readiness failure.

</details>

<details>
<summary>Question 4: Same-node pod traffic works, but cross-node pod traffic times out. Which layer is most suspicious, and what checks support that diagnosis?</summary>

The CNI cross-node path is the most suspicious because local pod networking has already been proven by same-node traffic. Check the CNI DaemonSet pods on every node, CNI logs, node routes, encapsulation settings, MTU, and firewall rules between nodes. A same-node success does not prove overlay or routed traffic between nodes, so restarting the application would not address the most likely failure. If only one node pair fails, compare node-level networking and CNI pod health on those nodes first.

</details>

<details>
<summary>Question 5: A Service exposes <code>port: 80</code> and <code>targetPort: 8080</code>, but the container listens on port 80. Will clients reach the application through the Service?</summary>

No, not through that Service mapping. Clients connect to the Service on port 80, but kube-proxy forwards to port 8080 on the selected pod, where the application is not listening. The symptom is commonly connection refused, because the pod's network stack rejects the closed port; a policy or firewall that drops the packet would turn it into a timeout instead. Fix the Service `targetPort` to 80 or change the application to listen on 8080, then verify the EndpointSlice ports and retry from the source pod.

</details>

<details>
<summary>Question 6: CoreDNS pods are in CrashLoopBackOff and their logs say a loop was detected. What caused the condition, and what permanent fix should you make?</summary>

The CoreDNS `loop` plugin sent its probe query and saw it return, so CoreDNS concluded it was forwarding to itself and halted; Kubernetes keeps restarting it. The usual cause is `forward . /etc/resolv.conf` on a node whose resolver file names a local stub, such as systemd-resolved's `127.0.0.53`, which sends the queries back into CoreDNS. The permanent fix is a real upstream: set the kubelet's `resolvConf` to the full resolver file (`/run/systemd/resolve/resolv.conf` with systemd-resolved) or forward to explicit upstream servers. Removing the `loop` line only hides the loop.

</details>

<details>
<summary>Question 7: In-cluster clients can reach a Service, but users outside the cluster cannot reach it through an Ingress hostname. Where should you focus first?</summary>

The internal Service path is already proven, so focus on the external path: Ingress rules, ingress-controller health, host matching, TLS settings, LoadBalancer or NodePort exposure, `externalTrafficPolicy`, and cloud firewall rules. Rechecking pod labels is lower value because in-cluster clients already reached the backend through the Service. Use `curl -H "Host: <hostname>" http://<ingress-ip>` to separate DNS or load-balancer issues from host-rule issues. Then inspect ingress-controller logs and events for routing or certificate errors.

</details>

<details>
<summary>Question 8: From a BusyBox client pod, <code>nslookup web.shop</code> returns NXDOMAIN, but <code>nslookup web.shop.svc.cluster.local</code> and <code>wget -qO- http://web.shop</code> both work. Is cluster DNS broken?</summary>

No. BusyBox's `nslookup` applies the `search` list only to names with no dot and ignores `ndots`, so it sent `web.shop` to CoreDNS unchanged, and that name does not exist. `wget` uses the C library resolver, which tries the search domains for a name with fewer than five dots and finds `web.shop.svc.cluster.local`. Record the FQDN result as the DNS proof and move on to the next layer.

</details>

## Hands-On Exercise: Network Troubleshooting

This exercise builds a small namespace, proves normal connectivity, breaks a Service selector, and then walks NetworkPolicy direction one side at a time. The point is not the nginx workload; it is the investigation sequence. Run the checks from the client pod, write down which layer each command proves, and avoid fixing a deliberate break until you can explain the symptom.

Each task states the expected result. Those are expectations from the Kubernetes 1.37 and kind v0.33.0 behaviour cited in Sources, not a recording of a run: record what your cluster actually shows, and when it differs, treat the difference as the thing to explain. <!-- exam-version-literal: example 1.37 -->

### Setup

This exercise runs in a disposable [kind](https://kind.sigs.k8s.io/) cluster that the Setup block creates for this run only. You need Docker with a running daemon (every `kind` command in this exercise selects kind's Docker provider, and Tasks 3 and 5 run commands inside the kind node container with `docker exec`), kind v0.33.0, and a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block first refuses to run if this shell already records a lab cluster, so a second Setup cannot overwrite the first run's names. It checks the `kubectl` client minor and stops outside 1.36 to 1.38, and it records the ID of the Docker daemon that answered and writes it to a `docker-id` file in the run directory before it creates the cluster, so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon, and the record survives a lost shell. Each refusal prints its reason and leaves the block with a non-zero exit status, so a script or an `&&` chain that runs the exercise stops there instead of going on without a cluster. It makes a private, empty directory with `mktemp -d` and derives a per-run cluster name from that directory's random suffix, so two runs never share a name. It creates the cluster with the Docker provider from the `kindest/node:v1.37.0` image pinned by digest (the digest the kind v0.33.0 release notes publish for that image, recorded in `docs/pins/kubernetes.yaml`) and writes the cluster's kubeconfig only into the run's directory, so your usual kubeconfig is not changed. It then records the cluster's single node name, creates the `network-lab` namespace, and defines `netlab`, which runs `kubectl` with this run's kubeconfig, its context `kind-<cluster name>`, and the `network-lab` namespace on every call, with a `kubectl` cache directory inside the run directory, so discovery and HTTP caches for this cluster never land in your home directory. It also defines `netlab_must_fail`, which runs a `netlab` command that a task expects to fail, inside an `if`: it passes only when the command fails and its output contains the text the task names, and otherwise prints an `UNEXPECTED:` line and returns a non-zero status. <!-- exam-version-literal: example 1.36 1.38 -->

```bash
netlab() {
  command kubectl --kubeconfig "${NETLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$NETLAB_DIR/cache" \
    --context "kind-${NETLAB_CLUSTER:?run the Setup block first}" --namespace network-lab "$@"
}
netlab_must_fail() {  # usage: netlab_must_fail '<text the output must contain>' <netlab arguments...>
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
netlab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${NETLAB_CREATED:-} || -n ${NETLAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${NETLAB_CLUSTER:-unknown}'; run netlab_cleanup first." >&2; false
elif [[ -z $netlab_minor || $netlab_minor -lt 36 || $netlab_minor -gt 38 ]]; then
  echo "kubectl client minor '${netlab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! NETLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $NETLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset NETLAB_DOCKER_ID; false
else
  NETLAB_DIR=$(mktemp -d /tmp/cka-netlab.XXXXXXXX) &&
    NETLAB_CLUSTER=cka-netlab-$(printf %s "${NETLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$NETLAB_DOCKER_ID" > "$NETLAB_DIR/docker-id" &&
    printf 'NETLAB_DIR=%s\nNETLAB_CLUSTER=%s\nNETLAB_DOCKER_ID=%s\n' "$NETLAB_DIR" "$NETLAB_CLUSTER" "$NETLAB_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$NETLAB_CLUSTER" --kubeconfig "$NETLAB_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    NETLAB_CREATED=true &&
    NETLAB_NODE=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get nodes --name "$NETLAB_CLUSTER") &&
    [[ $NETLAB_NODE == "$NETLAB_CLUSTER-control-plane" ]] &&
    kubectl --kubeconfig "$NETLAB_DIR/kubeconfig" --cache-dir "$NETLAB_DIR/cache" \
      --context "kind-$NETLAB_CLUSTER" create namespace network-lab &&
    netlab version
fi
```

Continue only when the block printed the `NETLAB_DIR=...`, `NETLAB_CLUSTER=...` and `NETLAB_DOCKER_ID=...` lines, kind reported the cluster ready, `namespace/network-lab created` appeared, and `netlab version` shows a server version of `v1.37.0`. The node check expects exactly one node named `<cluster name>-control-plane`, which is what kind creates without a config file; if it fails, the cluster is still this run's and the Cleanup block below removes it. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the run directory with `kept_id=$(<"$NETLAB_DIR/docker-id"); rm -f "$NETLAB_DIR/docker-id" && rmdir "$NETLAB_DIR" && unset NETLAB_DIR NETLAB_CLUSTER NETLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$NETLAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$NETLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails, so the cluster can survive a failed Setup. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `NETLAB_CREATED=true` and then the Cleanup block below. If the listing succeeds and does not show the name, remove the run's directory with `rm -rf "$NETLAB_DIR/cache"; rm -f "$NETLAB_DIR/kubeconfig"; kept_id=$(<"$NETLAB_DIR/docker-id"); rm -f "$NETLAB_DIR/docker-id" && rmdir "$NETLAB_DIR" && unset NETLAB_DIR NETLAB_CLUSTER NETLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$NETLAB_DIR/docker-id"; false; }`.

`netlab` refuses to run when `NETLAB_DIR` or `NETLAB_CLUSTER` is unset, so a new terminal cannot silently fall back to another cluster: Bash prints `NETLAB_DIR: run the Setup block first` and runs nothing. A later `-n kube-system` on a `netlab` command overrides its default namespace but never its kubeconfig or context, so those commands still read this run's cluster.

Now create the workload: an nginx Deployment with two replicas, a Service in front of it, and a BusyBox client Pod. The block first waits for the namespace's `default` ServiceAccount, which the controller manager creates a moment after the namespace: until it exists, the API server refuses any Pod in the namespace with `error looking up service account network-lab/default`.

```bash
netlab wait --for=create serviceaccount/default --timeout=60s
netlab create deployment web --image=nginx:1.30 --replicas=2
netlab expose deployment web --port=80
netlab run client --image=busybox:1.36 --restart=Never -- sleep 3600
netlab wait --for=condition=Available deployment/web --timeout=120s
netlab wait --for=condition=Ready pod/client --timeout=120s
```

Expected: `serviceaccount/default condition met`, `deployment.apps/web created`, `service/web exposed`, `pod/client created`, then `deployment.apps/web condition met` and `pod/client condition met`. `kubectl create deployment` labels the Pods `app=web`, `kubectl expose` copies that selector into the Service, and `kubectl run` labels the client `run=client`; the policies in Task 4 rely on those labels. If a wait times out, run `netlab get pods` and `netlab describe pod <name>` before continuing; an image pull failure here is an environment problem, not part of the exercise.

### Task 1: Verify Basic Connectivity and DNS

First establish the healthy baseline. If this baseline fails, do not continue to the simulated failures; debug the baseline with the same method from the core lesson.

```bash
# Service and pod IPs.
netlab get svc,pods -o wide

# The client's resolver configuration.
netlab exec client -- cat /etc/resolv.conf

# FQDN lookup, then traffic through the Service name.
netlab exec client -- nslookup web.network-lab.svc.cluster.local
netlab exec client -- wget -qO- --timeout=2 http://web | grep -o '<title>.*</title>'

# The BusyBox search-list rule: one label, then a dotted short name.
netlab_must_fail "can't find web.svc.cluster.local: NXDOMAIN" exec client -- nslookup web
netlab_must_fail "can't find web.network-lab: NXDOMAIN" exec client -- nslookup web.network-lab
netlab exec client -- wget -qO- --timeout=2 http://web.network-lab | grep -o '<title>.*</title>'
```

Expected results:

- `get svc,pods` shows Service `web` of type `ClusterIP` with a `10.96.x.y` address (kind's default Service range is `10.96.0.0/16`), two `web-...` Pods and the `client` Pod `Running`, each with a `10.244.x.y` Pod IP.
- `resolv.conf` shows `nameserver 10.96.0.10`, a `search` line starting `network-lab.svc.cluster.local svc.cluster.local cluster.local` (your host's own search domains may follow), and `options ndots:5`.
- The FQDN lookup returns the Service's ClusterIP, and `wget` prints `<title>Welcome to nginx!</title>`.
- `nslookup web` also returns the ClusterIP, under the name `web.network-lab.svc.cluster.local`: BusyBox appended the search domains because the name has no dot. It sends a query for every search domain at once, though, so it also prints `** server can't find web.svc.cluster.local: NXDOMAIN`, the same for `web.cluster.local` and for any search domain your host adds, and exits non-zero although the name resolved. That is why the block runs it through `netlab_must_fail`, which prints `Failed as expected:` and the whole output: read the `Name:` and `Address:` lines in it. A BusyBox `nslookup` exit status is not a DNS health signal.
- `nslookup web.network-lab` returns `** server can't find web.network-lab: NXDOMAIN` and exits non-zero, so the block prints `Failed as expected:` followed by that line, while the `wget` to the same name still prints the nginx title. If your BusyBox build's `nslookup` uses the C library resolver instead, these two lookups can print `UNEXPECTED: the command succeeded`; note that and continue, because the FQDN check is the reliable one either way.

Each command this exercise expects to fail runs through `netlab_must_fail`, which keeps the command inside an `if`, so the failure is the normal path and does not end a shell that has `errexit` set. It passes only when the output also contains the error the task names, because a command can fail for a reason that proves nothing, such as a Pod that is not running. An `UNEXPECTED:` line means the command succeeded where it should have failed, or failed with a different error; the helper then returns a non-zero status, so stop and explain it (the two search-list lookups above are the one exception you may note and pass).

<details>
<summary>Solution notes for Task 1</summary>

The baseline proves that the client can reach cluster DNS, that the Service has at least one ready endpoint, and that kube-proxy forwards the ClusterIP to it. The last three commands show why the lesson prefers FQDNs with BusyBox: the `NXDOMAIN` came from the lookup tool's search rule, not from CoreDNS, and `wget`, which uses the C library resolver and `ndots:5`, resolved the same name. If the FQDN fails but direct ClusterIP access works, inspect CoreDNS and resolver configuration. If DNS works but `wget` fails, inspect EndpointSlices and Service port mapping.

</details>

### Task 2: Check EndpointSlices and Readiness

EndpointSlices connect the Service abstraction to real backend pod addresses. In this task, compare the Service selector with pod labels and confirm that the selected pods are listed and ready. This is the habit that prevents wasted time on DNS or CNI when a simple label mismatch is the actual fault.

```bash
netlab get endpointslice -l kubernetes.io/service-name=web
netlab describe endpointslice -l kubernetes.io/service-name=web
netlab get svc web -o jsonpath='{.spec.selector}{"\n"}'
netlab get pods -l app=web -o wide --show-labels
```

Expected results: one EndpointSlice named `web-<suffix>` with `ADDRESSTYPE` `IPv4`, `PORTS` `80` and `ENDPOINTS` listing the two `web` Pod IPs from Task 1. `describe` shows each endpoint with `Conditions: Ready: true` and a `TargetRef` of `Pod/web-...`. The selector prints `{"app":"web"}`, and both `web` Pods carry `app=web`.

<details>
<summary>Solution notes for Task 2</summary>

The selector matches the labels that `kubectl create deployment web` set, and each selected Pod appears as an endpoint whose `Ready` condition is `true`. Remember that the `get` table alone cannot tell you that: a Pod failing its readiness probe would still be listed there, with `Ready: false` visible only in `describe` or `-o yaml`. If endpoints exist and are ready but traffic fails, inspect Service `port` and `targetPort`, then test a Pod IP directly from the client.

</details>

### Task 3: Simulate a Selector Mismatch

Now deliberately break the Service by changing its selector to a label that no pod has. Before running the commands, predict three things: whether DNS still resolves, what the EndpointSlice shows, and whether the client sees a timeout or a refusal. The last command looks at the same fault from the dataplane, inside the kind node container: the packet rule kube-proxy programmed for it.

```bash
# Break the service by changing its selector.
netlab patch svc web -p '{"spec":{"selector":{"app":"wrong"}}}'
sleep 5  # the EndpointSlice controller and kube-proxy react asynchronously

# The API view: no endpoints.
netlab get endpointslice -l kubernetes.io/service-name=web

# DNS still answers, because the record belongs to the Service.
netlab exec client -- nslookup web.network-lab.svc.cluster.local

# Traffic through the Service is now rejected.
netlab_must_fail 'Connection refused' exec client -- wget -qO- --timeout=2 http://web

# The dataplane view, inside this run's kind node container: kube-proxy's reject rule.
docker exec "${NETLAB_NODE:?run the Setup block first}" iptables-save -t filter | grep 'network-lab/web has no endpoints'
```

Expected results: `service/web patched`; the EndpointSlice now shows `ENDPOINTS` `<unset>`; the FQDN still resolves to the same ClusterIP; `wget` fails at once with a connection-refused error, so the block prints `Failed as expected:` followed by BusyBox's `can't connect to remote host (...): Connection refused`; and the node shows one `-A KUBE-SERVICES` rule whose comment is `"network-lab/web has no endpoints"` and whose target is `REJECT`. The EndpointSlice controller and kube-proxy react asynchronously, which is why the block waits five seconds after the patch; if it still prints `UNEXPECTED: the command succeeded` with the nginx page, or the rule is missing, wait a few seconds more and repeat those two commands.

Now restore the selector and confirm the fix from both views:

```bash
netlab patch svc web -p '{"spec":{"selector":{"app":"web"}}}'
sleep 5  # the EndpointSlice controller and kube-proxy react asynchronously
netlab get endpointslice -l kubernetes.io/service-name=web
netlab exec client -- wget -qO- --timeout=2 http://web | grep -o '<title>.*</title>'
if ! netlab_rules=$(docker exec "$NETLAB_NODE" iptables-save -t filter); then
  echo 'UNEXPECTED: reading the node rules failed, so nothing is proven.' >&2
  false
elif [[ $netlab_rules == *'network-lab/web has no endpoints'* ]]; then
  echo 'FAIL: kube-proxy still has the reject rule.' >&2
  false
else
  echo 'The reject rule is gone.'
fi
```

Expected: the EndpointSlice lists the two Pod IPs again, `wget` prints the nginx title, and the final line reads `The reject rule is gone.` The last check reads the rules first and tests that read on its own, so a failed `docker exec`, which prints no rules, cannot pass for a rule that is gone; only then does it look for the rule's comment in the text it read. A `FAIL:` line about the reject rule means kube-proxy has not removed it yet, even after the block's five-second wait, so wait a few seconds more and repeat that check.

<details>
<summary>Solution notes for Task 3</summary>

The refused connection correlates with an empty EndpointSlice, not with a missing Service or DNS record. kube-proxy in iptables mode answers a Service with no endpoints with a `REJECT` rule, which is why the symptom is an immediate refusal instead of a timeout. Restoring the selector to `app=web` repopulates the endpoints, removes the reject rule and makes the Service reachable again. This is the most exam-relevant Service troubleshooting loop: compare selector, labels, readiness and endpoints, then retry from the original source.

</details>

### Task 4: Walk NetworkPolicy Direction

This task applies policies one direction at a time so you can see how direction changes the symptom. A NetworkPolicy object proves nothing by itself: the API server stores it whether or not the network plugin enforces it. kind's default network plugin, kindnet, has enforced NetworkPolicy since kind v0.24.0 through the kube-network-policies project, and kind v0.33.0's kindnet still does, but its policy controller fails open: if it cannot start, kindnet logs a line ending `skipping network policies` and filters nothing. So the proof of enforcement is traffic, not a log line: to the same destination and port, a connection the policies allow must succeed while a connection they deny fails. A second BusyBox Pod, `probe`, supplies the denied connection. Policies take effect asynchronously, so each block below that changes a policy waits five seconds before it tests.

```bash
( set -eo pipefail
# The network plugin, and no policies yet.
netlab -n kube-system get daemonsets
netlab get networkpolicy

# A second client: kubectl run labels it run=probe, which no policy below allows.
netlab run probe --image=busybox:1.36 --restart=Never -- sleep 3600
netlab wait --for=condition=Ready pod/probe --timeout=120s

# Before any policy, both clients reach the web Pods through the Service.
netlab exec client -- wget -qO- --timeout=2 http://web | grep -o '<title>.*</title>'
netlab exec probe -- wget -qO- --timeout=2 http://web | grep -o '<title>.*</title>'
)
```

Expected: DaemonSets `kindnet` and `kube-proxy`, each with one ready Pod, and `No resources found in network-lab namespace.`; then `pod/probe created`, `pod/probe condition met`, and the nginx title twice. The probe's request is the connection the policies below will deny, and it succeeds now, before any policy exists: that is the first half of the enforcement proof.

**Step 4a — isolate the server for ingress.** Use Bash 4+ for the policy UID records. This policy selects the `web` Pods and lists only `Ingress`, with no ingress rules:

```bash
declare -A policy_ids=()
policy_create() {
  local uid; unset policy_test
  [[ ${NETLAB_CREATED:-} == true ]] && uid=$(netlab create -o jsonpath='{.metadata.uid}' -f -) &&
    [[ -n $uid ]] && policy_ids[$1]=$uid
}
policy_create web-deny-ingress <<'EOF' &&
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
sleep 5 &&
netlab exec client -- nslookup web.network-lab.svc.cluster.local &&
netlab_must_fail 'download timed out' exec client -- wget -qO- --timeout=2 http://web && policy_test=$NETLAB_DIR
```

Expected: the FQDN still resolves, because the client's egress and CoreDNS are not selected; `wget` now fails with a timeout after about two seconds, so the block prints `Failed as expected:` followed by BusyBox's `wget: download timed out`. It is not connection refused, because the policy drops the packets silently. `UNEXPECTED: the command succeeded` means the policy is not enforced yet: wait a few seconds and repeat the `netlab_must_fail` line.

**Step 4b — allow the client in.** Add a second ingress policy for the same Pods; policies are additive, so this one opens what the first closed, for this source and port only:

```bash
[[ ${policy_test:-} == "${NETLAB_DIR:?}" ]] && policy_create web-allow-client <<'EOF' &&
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
( set -eo pipefail
sleep 5  # policies apply asynchronously

# The enforcement proof: the same Service and port, one allowed source and one denied source.
netlab exec client -- wget -qO- --timeout=2 http://web | grep -o '<title>.*</title>'
netlab_must_fail 'download timed out' exec probe -- wget -qO- --timeout=2 http://web
)
```

Expected: the client's `wget` prints the nginx title again, with `web-deny-ingress` still in place, and the probe's `wget` fails with `Failed as expected:` and `wget: download timed out`. This pair proves that the plugin enforces policy. Both requests go to the same Service and port at the same moment from two BusyBox Pods on the same node that differ, as far as the policies can see, only in their `run` label, so a broken network or a stopped nginx would have failed both, and a plugin that ignores policy would have let both through; the probe's own request succeeded before any policy existed. If the probe's request succeeds instead (`UNEXPECTED: the command succeeded`), wait a few seconds and repeat that line. If it still succeeds, this cluster does not enforce NetworkPolicy, and the remaining steps show nothing until that is fixed. Only then read the plugin's logs for the reason: on kind, `netlab -n kube-system logs daemonset/kindnet | grep 'skipping network policies'` shows whether kindnet's policy controller failed to start. A log line can explain a failed traffic test, but a missing log line proves nothing.

**Step 4c — isolate the client for egress.** Now select the client for `Egress` with no egress rules:

```bash
policy_create client-deny-egress <<'EOF' &&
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
( set -eo pipefail
sleep 5  # policies apply asynchronously
netlab_must_fail 'no servers could be reached' exec client -- nslookup web.network-lab.svc.cluster.local
netlab_must_fail "bad address 'web'" exec client -- wget -qO- --timeout=2 http://web
)
```

Expected: both fail, and the first failure is DNS; the block prints `Failed as expected:` before each error. `nslookup` waits and then reports `;; connection timed out; no servers could be reached`; `wget` cannot even resolve the name and reports `bad address 'web'` after its own resolver retries, which can take tens of seconds. The ingress side still allows the client; the client's own egress now blocks the query to CoreDNS and the connection to nginx alike. As in Step 4a, `UNEXPECTED: the command succeeded` means the policy is not enforced yet.

**Step 4d — allow DNS and the web Pods.** Add an egress policy for the client with two rules: DNS to the CoreDNS Pods, and TCP 80 to the `web` Pods:

```bash
policy_create client-allow-dns-web <<'EOF' &&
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
( set -eo pipefail
sleep 5  # policies apply asynchronously
netlab exec client -- nslookup web.network-lab.svc.cluster.local
netlab exec client -- wget -qO- --timeout=2 http://web | grep -o '<title>.*</title>'
netlab get networkpolicy
)
```

Expected: DNS resolves and `wget` prints the nginx title, with all four policies listed. The connection to the Service works even though the rule names Pods, not the ClusterIP, because kindnet's policy engine checks packets in the node's postrouting hook, after kube-proxy has already translated the ClusterIP to a `web` Pod IP. The NetworkPolicy documentation leaves the order of such address rewriting and policy processing to each implementation, so on another plugin, test this pattern rather than assume it.

Finally, remove the four lab policies and confirm the baseline:

```bash
( set -eo pipefail
for name in web-deny-ingress web-allow-client client-deny-egress client-allow-dns-web; do
  uid=${policy_ids[$name]:?}
  netlab delete --raw "/apis/networking.k8s.io/v1/namespaces/network-lab/networkpolicies/$name" -f - \
    <<< '{"apiVersion":"v1","kind":"DeleteOptions","preconditions":{"uid":"'"$uid"'"}}' || exit 1
done
sleep 5  # policies apply asynchronously
netlab exec client -- wget -qO- --timeout=2 http://web | grep -o '<title>.*</title>'
netlab exec probe -- wget -qO- --timeout=2 http://web | grep -o '<title>.*</title>'
)
```

Expected results include four API responses and the nginx title twice. [UID preconditions](https://github.com/kubernetes/apimachinery/blob/v0.37.0/pkg/apis/meta/v1/types.go) protect replacements. If cleanup stops partway, use the cluster Cleanup below.

<details>
<summary>Solution notes for Task 4</summary>

The proof that kindnet enforced the policies is the traffic in Step 4b, not a log: to the same Service and port, the allowed client got the nginx page while the denied probe timed out, and the probe's request succeeded both before the first policy and after the last one was deleted. Step 4a showed that ingress isolation on the server leaves DNS alone and turns the symptom into a timeout. Step 4b also showed that policies for one Pod and one direction add up. Step 4c showed that egress isolation on the client breaks name resolution first, so an application would report a DNS error even though nginx and CoreDNS are healthy. Step 4d is the canonical repair: a narrow DNS allow to the CoreDNS Pods plus the application destination, with both selectors in one `to` item. Had the probe connected in Step 4b, the plugin would not have been enforcing policy; kindnet's `skipping network policies` log line could then explain why, but no log line, present or absent, proves enforcement.

</details>

### Task 5: Read the Node and DNS Plumbing

The last task looks at the node-level files from the CNI and DNS sections. Run the node commands only inside this run's kind node container, never on your own machine.

```bash
# Inside the kind node container: the CNI configuration and plugin binaries.
docker exec "${NETLAB_NODE:?run the Setup block first}" ls /etc/cni/net.d/ /opt/cni/bin/

# Inside the kind node container: the kubelet's cluster DNS setting.
docker exec "$NETLAB_NODE" grep -A 1 clusterDNS /var/lib/kubelet/config.yaml

# Through the API: CoreDNS, the kube-dns Service and its endpoints, and kube-proxy's mode.
netlab -n kube-system get pods -l k8s-app=kube-dns -o wide
netlab -n kube-system get svc kube-dns
netlab -n kube-system get endpointslice -l kubernetes.io/service-name=kube-dns
netlab -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\.conf}' | grep -E '^mode:'
```

Expected results: `/etc/cni/net.d/` holds `10-kindnet.conflist`, written by kindnet, and `/opt/cni/bin/` holds the plugin binaries it uses. `clusterDNS` lists `10.96.0.10`, the same address as the `nameserver` in the client's `resolv.conf` and the `CLUSTER-IP` of the `kube-dns` Service. Two CoreDNS Pods are `Running`, the `kube-dns` EndpointSlice lists their two Pod IPs with ports `53` and `9153`, and the kube-proxy mode line reads `mode: iptables`, the default this lesson described.

<details>
<summary>Solution notes for Task 5</summary>

The chain from Task 1 is now visible end to end: the kubelet's `clusterDNS` becomes the Pod's `nameserver`, that address is the `kube-dns` ClusterIP, kube-proxy (in iptables mode) translates it to a CoreDNS endpoint, and kindnet's CNI configuration gave every Pod the address it used. On a kubeadm cluster you would read the same files over SSH on the node; on a managed cluster you may only have the API view, which is why the API checks come first in the lesson.

</details>

### Practice Drills

Use these short drills until the command sequence feels automatic. They are general `kubectl` forms for any cluster, outside the lab's `netlab` helper. Interpret each result rather than treating the commands as a checklist; the CKA exam rewards fast diagnosis, and speed comes from knowing what each observation proves.

```bash
# Drill 1: Test cluster DNS from a pod (FQDN — reliable from BusyBox).
kubectl exec <pod> -- nslookup kubernetes.default.svc.cluster.local
```

```bash
# Drill 2: View a Service's endpoints and their readiness.
kubectl get endpointslice -l kubernetes.io/service-name=<service>
kubectl describe endpointslice -l kubernetes.io/service-name=<service>
```

```bash
# Drill 3: Test HTTP to service from a pod.
kubectl exec <pod> -- wget -qO- --timeout=2 http://<service>
```

```bash
# Drill 4: Verify CoreDNS is healthy.
kubectl -n kube-system get pods -l k8s-app=kube-dns
kubectl -n kube-system logs -l k8s-app=kube-dns --tail=20
```

```bash
# Drill 5: View pod DNS configuration.
kubectl exec <pod> -- cat /etc/resolv.conf
```

```bash
# Drill 6: Find all NetworkPolicies in a namespace.
kubectl get networkpolicy -n <namespace>
```

```bash
# Drill 7: Find the CNI plugin and verify its pods are running on every node.
kubectl -n kube-system get daemonsets
kubectl -n kube-system get pods -o wide
```

```bash
# Drill 8: Full connectivity debug.
kubectl exec <pod> -- nslookup <service>.<namespace>.svc.cluster.local  # DNS (FQDN)
kubectl exec <pod> -- nc -zv -w 2 <service> 80                           # TCP
kubectl get endpointslice -l kubernetes.io/service-name=<service>        # Endpoints
```

### Card A: A successful nslookup proves the Service path and the application listener.

<details>
<summary>Reveal Card A</summary>

**False.** Name lookup confirms that the client received a DNS answer for the Service name. Test traffic through the Service separately before concluding that translation and the application listener work.

</details>

### Card B: Connection refused means the CNI dropped the packet.

<details>
<summary>Reveal Card B</summary>

**False.** A refusal is an answer, not a drop: a closed port on the backend, or kube-proxy's reject rule for a Service with no endpoints. A drop usually appears as a timeout; compare the EndpointSlice, the Service mapping and the backend listener.

</details>

### Card C: An empty EndpointSlice is fixed by restarting CoreDNS.

<details>
<summary>Reveal Card C</summary>

**False.** DNS can resolve an existing Service even when it has no endpoints. Check its selector against pod labels and readiness before changing any component.

</details>

### Card D: Same-node pod traffic proves that cross-node routes work.

<details>
<summary>Reveal Card D</summary>

**False.** Same-node success tests a local path, while cross-node traffic also depends on routes, encapsulation, MTU, and firewalls between nodes. Test pods on different nodes to verify that boundary.

</details>

**Success Criteria**: Confirm name lookup, the Service port mapping, endpoint membership and readiness, policy direction, and why a refused connection is not a failed name lookup.

- [ ] Verified pod-to-service connectivity from the source pod
- [ ] Confirmed DNS resolution with the FQDN, and explained the BusyBox `NXDOMAIN` on a dotted short name
- [ ] Explained the relationship among Service selector, pod labels, readiness, and EndpointSlice conditions
- [ ] Simulated and fixed a selector mismatch, and saw kube-proxy's reject rule appear and disappear
- [ ] Proved that the plugin enforces NetworkPolicy with an allowed and a denied connection to the same Service
- [ ] Showed how ingress and egress isolation change the symptom, and repaired egress with a narrow DNS allow
- [ ] Traced `clusterDNS`, `resolv.conf`, the `kube-dns` Service and the CNI configuration inside the kind node

### Cleanup

Remove only what Setup created: this run's kind cluster (which also removes every exercise object) and the run's private directory. The function refuses to run unless this session created the cluster and `NETLAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `NETLAB_DIR`, so a directory and a name restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create. It also refuses, keeping everything, unless the run's `docker-id` record matches `NETLAB_DOCKER_ID` and Docker still answers from that daemon, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. Otherwise it deletes the cluster by its per-run name with the Docker provider (the same provider Setup used, whatever `KIND_EXPERIMENTAL_PROVIDER` your shell sets) and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's `kubectl` cache directory, the kubeconfig file, the daemon record and the empty directory; if the directory holds anything else, it stops and keeps the record. It never touches another kind cluster, your usual kubeconfig, or your own `kubectl` cache.

```bash
netlab_cleanup() {
  local clusters daemon recorded extra
  [[ ${NETLAB_CREATED:-} == true && -n ${NETLAB_CLUSTER:-} && -d ${NETLAB_DIR:-} && -n ${NETLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $NETLAB_DIR =~ ^/tmp/cka-netlab\.[[:alnum:]]{8}$ ||
    $NETLAB_CLUSTER != "cka-netlab-$(printf %s "${NETLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$NETLAB_DIR and $NETLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$NETLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$NETLAB_DOCKER_ID" ]]; then
    echo "The daemon record $NETLAB_DIR/docker-id is missing or differs from NETLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run netlab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$NETLAB_CLUSTER" --kubeconfig "$NETLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $NETLAB_DIR until deletion of $NETLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$NETLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $NETLAB_CLUSTER; run netlab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$NETLAB_DIR/cache" &&
    rm -f -- "$NETLAB_DIR/kubeconfig" &&
    if ! extra=$(find "$NETLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $NETLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$NETLAB_DIR/docker-id" && rmdir -- "$NETLAB_DIR" || { printf '%s\n' "$recorded" > "$NETLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $NETLAB_CLUSTER and $NETLAB_DIR."
  unset NETLAB_CREATED NETLAB_CLUSTER NETLAB_DIR NETLAB_DOCKER_ID NETLAB_NODE netlab_minor netlab_rules
  unset policy_ids policy_test
  unset -f policy_create
  unset -f netlab netlab_must_fail
}
if ! netlab_cleanup; then
  echo "netlab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
  false
fi
```

Expected: kind prints `Deleting cluster "cka-netlab-..."`, then the `Removed kind cluster ...` line. There is no automatic EXIT cleanup: interrupting diagnosis must not silently delete the exercise. If Cleanup reports that the run directory holds files this lab did not create, you saved other files there: move them out, leave the directory and its `docker-id` record in place, and run the Cleanup block again. The cluster is already gone, so kind finds no nodes to delete, the listing confirms that the name is absent, and the function then removes the directory and resets the shell variables. Do not remove the directory by hand: `netlab_cleanup` refuses to run without it, and Setup refuses to run while the variables are still set. If `kind get clusters` fails, the function keeps the run's directory and variables so you can run it again once kind works. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `rm -f "$NETLAB_DIR/kubeconfig" "$NETLAB_DIR/kubeconfig.lock"` and run the Cleanup block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, recover in a new one with the `NETLAB_DIR=...`, `NETLAB_CLUSTER=...` and `NETLAB_DOCKER_ID=...` lines Setup printed (if you no longer have them, `ls -d /tmp/cka-netlab.*` shows run directories, and each cluster name is `cka-netlab-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `NETLAB_DOCKER_ID=$(<"$NETLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone). Set the variables to those values, confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `NETLAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and it deletes the cluster through the run's own kubeconfig, so kind never touches your usual kubeconfig. Do this only for a run directory and cluster you know this exercise created.

## Learner check

Before moving on, confirm you can explain these remediation points in your own words:

> BusyBox's `nslookup` applies the `search` list only to names with no dot and ignores `ndots`, so a dotted short name such as `web.network-lab` can return `NXDOMAIN` from a BusyBox pod even when cluster DNS is healthy; check with the FQDN.

> A connection is allowed only when applicable egress rules on the source pod and ingress rules on the destination pod BOTH permit it; the additive union applies separately within each direction.

> A Service with no endpoints answers with connection refused (kube-proxy's reject rule), while a policy drop answers with a timeout.

## Sources

Kubernetes behaviour was checked on 2026-11-29 against the current kubernetes.io pages (which serve the Kubernetes 1.37 documentation), the v1.37.0 source tag and the 1.35 to 1.37 changelogs; kind behaviour against the kind v0.33.0 tag and release notes. The Managing Service Accounts and `kubectl wait` entries and the BusyBox `wget` and `xconnect.c` sources were checked on 2026-12-02. Each entry names what it backs. <!-- exam-version-literal: historical 1.35 1.37 -->

- [Services, Load Balancing, and Networking](https://kubernetes.io/docs/concepts/services-networking/) — the Kubernetes network model: every Pod gets its own IP and Pods reach each other without NAT.
- [Service](https://kubernetes.io/docs/concepts/services-networking/service/) — selectors, ports and `targetPort`, headless and ExternalName Services (no EndpointSlices for ExternalName), traffic policies, and "Endpoints (deprecated)": deprecated since v1.33, no dual-stack, no `trafficDistribution` data, truncation above 1000 endpoints. The deprecation is declared in [`staging/src/k8s.io/api/core/v1/lifecycle.go` at v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/lifecycle.go) (deprecated in 1.33, replacement `discovery.k8s.io/v1` EndpointSlice), which is what makes the API server return a deprecation warning to `kubectl get endpoints`; [CHANGELOG-1.33](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.33.md) (#130098). <!-- exam-version-literal: historical 1.33 --> <!-- exam-version-literal: example 1.37 -->
- [EndpointSlices](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/) — the `ready`, `serving` and `terminating` conditions; `serving` maps to the Pod's `Ready` condition. The v1.37.0 printer `formatDiscoveryEndpoints` in [`pkg/printers/internalversion/printers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go) prints addresses without conditions and `<unset>` for an empty list. <!-- exam-version-literal: example 1.37 -->
- [Virtual IPs and Service Proxies](https://kubernetes.io/docs/reference/networking/virtual-ips/) — kube-proxy modes; "In Kubernetes 1.37, this is iptables, but a future version of Kubernetes will change the default to nftables"; IPVS "Deprecated since Kubernetes v1.35", disabled by default from v1.40 and removed in v1.43; internal and external traffic policy (`Local` with no node-local endpoints drops or does not forward), the kube-proxy health check on port 10256 for `Cluster` Services and the per-Service `healthCheckNodePort` check for `Local` ones. <!-- exam-version-literal: historical 1.35 1.37 1.40 1.43 -->
- [kube-proxy iptables proxier, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go) — a Service with no endpoints gets a filter-table `REJECT` rule commented `"<namespace>/<service> has no endpoints"`; `internalTrafficPolicy: Local` with no local endpoints gets `DROP`. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) — kube-proxy warns when started without an explicit mode (#139957); kubeadm sets `mode: iptables` when none is given (#139777) and warns that ipvs is deprecated (#139067); the `KubeProxyIPVS` feature gate was added (#139397, `Deprecated` and on by default at v1.37.0 in [`pkg/features/kube_features.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go)); CoreDNS updated to v1.14.6 (#140497), the kubeadm default in [`cmd/kubeadm/app/constants/constants.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/constants/constants.go). <!-- exam-version-literal: historical 1.37 --> <!-- exam-version-literal: example 1.14 -->
- [Kubernetes v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md) — "Marked `ipvs` mode in kube-proxy as deprecated" (#134539); nftables mode GA as of v1.33. <!-- exam-version-literal: historical 1.33 1.35 -->
- [Network Policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/) — the two sorts of isolation, additive policies, both ends must allow, reply traffic implicitly allowed, the `kubernetes.io/metadata.name` label, `to`/`from` selector semantics, enforcement requires a supporting plugin, "Pod lifecycle" (policy handling takes time) and "NetworkPolicy's impact on existing connections" (implementation-defined).
- [DNS for Services and Pods](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/) — the Pod `resolv.conf` search list and `options ndots:5`, namespace-qualified names, headless Service records, and DNS policies.
- [Debugging DNS Resolution](https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/) — the `dnsutils` test Pod, the `k8s-app=kube-dns` label kept for compatibility, and the systemd-resolved forwarding loop with the kubelet `--resolv-conf` fix that kubeadm applies automatically.
- [Customizing DNS Service](https://kubernetes.io/docs/tasks/administer-cluster/dns-custom-nameservers/) — the CoreDNS ConfigMap, the Corefile and its `forward` and `loop` plugins.
- [CoreDNS loop plugin](https://coredns.io/plugins/loop/) — the probe query, halting on a detected loop, `CrashLoopBackOff` in Kubernetes, and the local-stub cause.
- [BusyBox `nslookup` source, 1.36.1](https://github.com/mirror/busybox/blob/1_36_1/networking/nslookup.c) — `add_query_with_search` appends search domains only when the name contains no dot, adding one query per search domain; any error answer prints `server can't find` and sets the exit status to failure; no `ndots` handling; the `NXDOMAIN` and `connection timed out; no servers could be reached` messages. The [`wget` source](https://github.com/mirror/busybox/blob/1_36_1/networking/wget.c) arms its `--timeout` alarm around the connect and dies with `download timed out`, and [`libbb/xconnect.c`](https://github.com/mirror/busybox/blob/1_36_1/libbb/xconnect.c) reports a failed name lookup as `bad address '<host>'`. <!-- exam-version-literal: example 1.36 -->
- [Debug Services](https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/) — the Service debugging flow with `kubectl get endpointslices -l kubernetes.io/service-name=...` and the kube-proxy checks.
- [kubectl debug reference](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_debug/) and [Debug Running Pods](https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/) — ephemeral containers, `--target`, `--share-processes` only with `--copy-to`, and the `general` default and `netadmin` profiles. The v1.37.0 [profiles source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/debug/profiles.go) grants `NET_ADMIN` and `NET_RAW` for `netadmin`. <!-- exam-version-literal: example 1.37 -->
- [kubectl scale reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_scale/) and [kubectl patch reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_patch/) — `--dry-run=server` validates scaling and patching against the API server without persisting changes.
- [Managing Service Accounts](https://kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/) — the ServiceAccount controller "ensures a ServiceAccount named "default" exists in every active namespace", and the ServiceAccount admission controller rejects a Pod whose ServiceAccount does not exist, "even for the `default` ServiceAccount". The [kubectl wait reference](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_wait/) documents `--for=create`.
- [Service Internal Traffic Policy](https://kubernetes.io/docs/concepts/services-networking/service-traffic-policy/) — `internalTrafficPolicy: Local` routes only to node-local endpoints.
- [Ingress](https://kubernetes.io/docs/concepts/services-networking/ingress/) — host rules and the default backend.
- [Container Network Interface Specification](https://www.cni.dev/docs/spec/) — CNI configuration and plugin binaries.
- [Version Skew Policy: kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl is supported within one minor version of `kube-apiserver`, so 1.36 to 1.38 for the 1.37 lab cluster. <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` digest used by the lab (also in `docs/pins/kubernetes.yaml`) and "You *must* use the `@sha256` digest".
- [kind v0.24.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.24.0) — "Out-of-the-box support for network policy via sigs.k8s.io/kube-network-policies". At v0.33.0, kindnetd still runs the policy controller with `FailOpen: true` and logs `skipping network policies` when it cannot start ([`images/kindnetd/cmd/kindnetd/main.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/kindnetd/cmd/kindnetd/main.go)), and writes `/etc/cni/net.d/10-kindnet.conflist` ([`cni.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/kindnetd/cmd/kindnetd/cni.go)). The [kube-network-policies dataplane controller](https://github.com/kubernetes-sigs/kube-network-policies/blob/main/pkg/dataplane/controller.go) evaluates packets in the postrouting hook before source NAT and matches the translated Pod IP for Service traffic.
- [kind configuration: kube-proxy mode](https://kind.sigs.k8s.io/docs/user/configuration/#kube-proxy-mode) — iptables, nftables and ipvs, "By default iptables is used"; the v0.33.0 defaults in [`pkg/apis/config/v1alpha4/default.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/apis/config/v1alpha4/default.go) set the Pod subnet `10.244.0.0/16` and Service subnet `10.96.0.0/16`.
- [cncf.io: CKA](https://www.cncf.io/training/certification/cka/) — the CKA exam and its Troubleshooting domain.

## Next Module

Continue to [Module 5.6: Service Troubleshooting](../module-5.6-services/) for a deeper dive into Service, Ingress, and LoadBalancer troubleshooting.
