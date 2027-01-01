---
revision_pending: false
title: "Module 5.6: Service Troubleshooting"
slug: k8s/cka/part5-troubleshooting/module-5.6-services
sidebar:
  order: 7
lab:
  id: cka-5.6-services
  url: https://killercoda.com/kubedojo/scenario/cka-5.6-services
  duration: "45 min"
  difficulty: intermediate
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - Critical for application access
>
> **Time to Complete**: 45 minutes — an unmeasured planning estimate for the reading and the exercise; lab cluster creation and image pulls are excluded.
>
> **Prerequisites**: [Module 5.5 (Network Troubleshooting)](../module-5.5-networking/), [Module 3.1 (Services)](../../part3-services-networking/module-3.1-services/), [Module 3.2 (Endpoints)](../../part3-services-networking/module-3.2-endpoints/), [Module 3.3 (DNS)](../../part3-services-networking/module-3.3-dns/), [Module 3.4 (Ingress)](../../part3-services-networking/module-3.4-ingress/)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Lesson checked against the Kubernetes 1.37 documentation, release notes and source on 2026-11-29; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Diagnose** service connectivity failures using the endpoint, selector, and pod readiness chain.
- **Fix** Services with no endpoints by correcting label selectors, checking pod readiness, and verifying port mappings.
- **Debug** NodePort, LoadBalancer, and Ingress access by separating Kubernetes routing failures from infrastructure exposure failures.
- **Trace** a Service request through DNS, kube-proxy rules, EndpointSlices, and backend pods.

## Why This Module Matters

Hypothetical scenario: a frontend deployment is healthy, its logs show repeated connection failures to `http://backend-api`, and the backend pods appear to be running. The application team wants to restart everything, the platform team suspects NetworkPolicy, and the incident channel is filling with guesses. A disciplined Service troubleshooting path prevents that drift because it asks one concrete question at a time: can the name resolve, does the Service select any ready endpoints, do the ports line up, and can traffic reach a backend directly?

Kubernetes Services are deliberately boring from the application point of view. A client talks to a stable DNS name or virtual IP, while pods behind that name are created, deleted, rescheduled, and replaced. That stability is the point, but it also hides several moving parts: API objects, labels, EndpointSlices, readiness gates, kube-proxy programming, node firewalls, cloud load balancers, and sometimes an Ingress controller. When a Service fails, the symptom is usually simple, but the cause can live at any layer between DNS and the container process.

This module teaches a repeatable troubleshooting loop for clusters on the exam version, Kubernetes {{exam-version cka}}. You will keep the original mental model of ClusterIP, NodePort, LoadBalancer, ExternalName, headless Services, and Ingress, then use that model to decide which check comes first. The goal is not to memorize every command. The goal is to build a small diagnostic routine that works under exam pressure and still holds up in production.

The reception desk analogy is still useful as long as you do not overextend it. A ClusterIP Service is an internal reception desk that only people inside the building can reach. A NodePort opens a window on every node. A LoadBalancer asks the infrastructure provider to build an entrance outside the building. An Ingress is a lobby directory that reads the requested host and path, then sends the visitor to the right desk. Each layer can be healthy while the next layer is broken, so your troubleshooting must follow the path the packet actually takes.

## Part 1: Build the Service Mental Model

The first mistake in Service troubleshooting is treating every Service type as if it exposes traffic in the same way. ClusterIP, NodePort, and LoadBalancer are layered. A NodePort still has a ClusterIP, a LoadBalancer usually still has a NodePort, and both still depend on endpoints that point to ready backend pods. ExternalName is different because it does not proxy traffic at all; it only returns a DNS alias, which means kube-proxy and EndpointSlices are not the important checks for that specific type.

```
┌──────────────────────────────────────────────────────────────┐
│                    SERVICE TYPES                              │
│                                                               │
│   ClusterIP (default)                                         │
│   ┌─────────────────────────────────────────────────────┐    │
│   │ Internal only, virtual IP, no external access       │    │
│   └─────────────────────────────────────────────────────┘    │
│                            ▲                                  │
│                            │ Builds on                        │
│   NodePort                 │                                  │
│   ┌─────────────────────────────────────────────────────┐    │
│   │ ClusterIP + port on every node (30000-32767)        │    │
│   └─────────────────────────────────────────────────────┘    │
│                            ▲                                  │
│                            │ Builds on                        │
│   LoadBalancer             │                                  │
│   ┌─────────────────────────────────────────────────────┐    │
│   │ ClusterIP + NodePort + cloud load balancer          │    │
│   └─────────────────────────────────────────────────────┘    │
│                                                               │
│   ExternalName                                                │
│   ┌─────────────────────────────────────────────────────┐    │
│   │ DNS CNAME record, no proxy, just name resolution    │    │
│   └─────────────────────────────────────────────────────┘    │
│                                                               │
└──────────────────────────────────────────────────────────────┘
```

A Service object describes intention, but it does not by itself prove that traffic can flow. The selector must match pods, those pods must be Ready, the endpoint controller must publish them through EndpointSlices, kube-proxy must notice the Service and endpoint changes, and the destination container must actually be listening on the target port. If any link in that chain is absent, the Service can look normal in `kubectl get svc` while clients still fail.

```
┌──────────────────────────────────────────────────────────────┐
│                    KUBE-PROXY FUNCTION                        │
│                                                               │
│   Service Created                                             │
│        │                                                      │
│        ▼                                                      │
│   kube-proxy watches Services and EndpointSlices             │
│        │                                                      │
│        ▼                                                      │
│   Programs rules on each node:                               │
│   ┌─────────────────────────────────────────────────────┐    │
│   │ iptables mode: iptables NAT and filter rules        │    │
│   │ nftables mode: the "kube-proxy" nftables table      │    │
│   │ ipvs mode:     kernel virtual servers (deprecated)  │    │
│   └─────────────────────────────────────────────────────┘    │
│        │                                                      │
│        ▼                                                      │
│   Traffic to ClusterIP → redirected to pod IPs              │
│                                                               │
│   If kube-proxy fails → Services stop working                │
│                                                               │
└──────────────────────────────────────────────────────────────┘
```

**Pause and predict:** If `kube-proxy` crashes on a single node, which client pods do you expect to lose access to a ClusterIP Service, and what comparison would confirm that scope before you edit the Service manifest?

<details>
<summary>Check your prediction</summary>

Clients on that node may lose ClusterIP access, but kernel Service rules already installed can keep forwarding until they become stale. kube-proxy programs those rules locally, so other nodes can keep translating. Confirm the scope by sending the same request from client pods on two different nodes before you change the Service manifest.

</details>

Write down the exact request, the client pod name, and the observed error before any change, so each later test compares like with like.

Service troubleshooting is easiest when you separate the control plane description from the data plane reality. The control plane has the Service object, selector, EndpointSlices, Ingress object, and events. The data plane has DNS resolution, kube-proxy rules, node ports, load balancer listeners, network policy enforcement, and a process listening inside a container. A good diagnostic path moves from the cheapest control plane checks toward the more invasive data plane checks only when the earlier evidence supports that direction.

## Part 2: Diagnose ClusterIP from Endpoints Backward

ClusterIP is the foundation for most Service debugging because the other Service types build on it. If a ClusterIP Service is broken, exposing it through NodePort or LoadBalancer only adds more places to look without fixing the underlying path. Start with endpoints because the endpoint list answers the most important routing question: does Kubernetes currently believe there is any ready backend for this Service?

```
┌──────────────────────────────────────────────────────────────┐
│               CLUSTERIP TROUBLESHOOTING                       │
│                                                               │
│   □ Service exists and has correct ports                     │
│   □ Endpoints exist (selector matches pods)                  │
│   □ Pods are in Ready state                                  │
│   □ Target port matches container port                       │
│   □ Pod is actually listening on the port                    │
│   □ kube-proxy is running on nodes                          │
│   □ No NetworkPolicy blocking traffic                       │
│                                                               │
└──────────────────────────────────────────────────────────────┘
```

An empty endpoint list is not a mysterious networking failure. It usually means the Service selector does not match the pod labels, or no matching pod has an IP yet. Read endpoints from the EndpointSlice API. The older v1 Endpoints API has been deprecated since Kubernetes v1.33: it cannot represent dual-stack Services, lacks the data newer features such as `trafficDistribution` need, and truncates Services with more than 1000 endpoints. On the exam version, `kubectl get endpoints` still answers, but the API server attaches a deprecation warning that kubectl prints first: `Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice`. If the Service has no endpoints, do not spend time inspecting kube-proxy rules yet; first prove why Kubernetes has no backend destinations. <!-- exam-version-literal: historical 1.33 -->

Read the slice carefully, because its short table hides readiness. A selected pod that has an IP is listed even while it is not Ready; its `ready` condition is then `false`, and kube-proxy sends it no new connections. The `kubectl get endpointslices` table prints every address without conditions, and `<unset>` when the list is empty, so a populated `ENDPOINTS` column does not prove a ready backend. `kubectl describe endpointslices` or `-o yaml` shows the `ready`, `serving` and `terminating` conditions.

```bash
# 1. Check service exists
kubectl get svc my-service
kubectl describe svc my-service

# 2. Check EndpointSlices (CRITICAL). ENDPOINTS shows <unset> when no pod is selected.
kubectl get endpointslices -l kubernetes.io/service-name=my-service
# Each endpoint's conditions: Ready, Serving, Terminating
kubectl describe endpointslices -l kubernetes.io/service-name=my-service
# The deprecated v1 Endpoints view still answers, after a deprecation warning:
kubectl get endpoints my-service
# No endpoints, or none Ready = problem with selector or pod readiness

# 3. Verify selector matches pods
kubectl get svc my-service -o jsonpath='{.spec.selector}'
# Compare to:
kubectl get pods --show-labels

# 4. Check pods are Ready
kubectl get pods -l <selector>
# All should show Ready (e.g., 1/1)

# 5. Verify pod is listening on port
# Many application images ship without netstat or ss — prefer a client-side probe:
kubectl exec <client-pod> -- wget -qO- --timeout=2 http://<pod-ip>:<container-port>
# On fuller images only: kubectl exec <pod> -- netstat -tlnp  or  ss -tlnp

# 6. Test directly to pod IP (same client probe — works on any image)
kubectl exec <client-pod> -- wget -qO- --timeout=2 http://<pod-ip>:<container-port>
```

The selector check deserves more care than many learners give it. A Service selector is a map of exact label key-value pairs, not a fuzzy search. `app: backend` does not match `app.kubernetes.io/name: backend`, `app: backend-api`, or `tier: backend`. When you compare selectors to pod labels, compare the actual keys as well as the values, because modern manifests often use the recommended `app.kubernetes.io/*` labels while older examples use short labels such as `app`.

| Issue | Symptom | Check | Fix |
|-------|---------|-------|-----|
| No endpoints | Connection refused (kube-proxy rejects a Service with no endpoints) | `kubectl get endpointslices -l kubernetes.io/service-name=<svc>` shows `<unset>` | Fix selector or pod labels |
| Wrong targetPort | Usually refused; timeout if something drops the packet | Compare port to container | Fix targetPort |
| Pod not Ready | Endpoints listed with `ready: false`; refused when none is ready | `kubectl describe endpointslices -l kubernetes.io/service-name=<svc>`, `kubectl get pods` | Fix readiness probe or application health |
| App not listening | Direct pod access fails | Client probe to pod IP:port | Fix application |
| kube-proxy down | All services fail | kube-proxy pods | Restart kube-proxy |

Port mapping is the next common failure because Service ports use two different concepts. `port` is what clients use when they talk to the Service. `targetPort` is where kube-proxy sends the connection on the selected pod. A named target port adds another lookup step: Kubernetes resolves the name against the container ports on each backend pod, which can be helpful during migrations but confusing when the name is misspelled.

```yaml
apiVersion: v1
kind: Service
metadata:
  name: my-service
spec:
  selector:
    app: myapp
  ports:
  - port: 80          # Port clients use to access service
    targetPort: 8080  # Port on the pod/container
    protocol: TCP     # TCP (default) or UDP
    name: http        # Optional name
```

```bash
# Verify the mapping
kubectl get svc my-service -o yaml | grep -A 5 ports:

# Check container is listening on targetPort (client probe — works when netstat/ss are absent)
kubectl exec <client-pod> -- wget -qO- --timeout=2 http://<pod-ip>:<targetPort>
# Fuller images only: kubectl exec <pod> -- sh -c 'netstat -tlnp 2>/dev/null || ss -tlnp'
```

Before running the direct pod test, what output do you expect if the Service selector is correct but the `targetPort` points to a closed port? The endpoint list should not be empty, because endpoint publication depends on pod selection and readiness rather than whether your application listens on the chosen target port. The direct test to the pod IP and target port should fail, while the direct test to the actual listening port should work, which is the evidence you need before changing the Service port mapping.

Readiness is the subtle part of this chain. A pod can be Running but not Ready, and a Service should not route ordinary traffic to a non-ready pod. A pod can also be Ready because its readiness probe is too weak, even though the application process is not listening on the Service target port. That is why the reliable path is endpoint list first, readiness state second, and direct pod port check third; each step narrows the failure instead of assuming that one green status field proves the whole path.

A useful worked example is the Service that has endpoints but still cannot serve traffic. Imagine the endpoint list contains two pod IPs, both pods report Ready, and `kubectl exec client -- wget http://service-name` still times out. At that point, the selector did its job and readiness allowed the pods into the serving set, so the next question is whether the Service forwards to the port where the application listens. Testing the pod IP on the declared `targetPort`, then testing the pod IP on the port named in the container manifest, turns a vague timeout into a port-mapping diagnosis.

The reverse example is just as important because it prevents false confidence. If the endpoint list is empty, a successful direct pod IP test does not prove the Service is healthy. It proves only that at least one pod can serve traffic when addressed directly. The Service still has no backend addresses to choose from, which means ordinary clients using the Service name will fail until the selector and readiness chain is repaired. In other words, direct pod access is a targeted diagnostic tool, not a replacement for endpoint publication.

EndpointSlices add one more practical detail for real clusters. Old runbooks and scripts often still read the v1 Endpoints object, which is why the deprecation warning matters: for a Service with more than 1000 endpoints that object is truncated and annotated `endpoints.kubernetes.io/over-capacity: truncated`, and the object cannot represent a dual-stack Service. When a `kubectl get endpoints` result looks surprising, trust the EndpointSlices with the Service name label and compare their addresses, ports, and readiness conditions. A Service with many replicas spreads its endpoints over several slices, and a Service without a selector gets slices only from whatever controller or person creates them.

```bash
kubectl get endpointslices -l kubernetes.io/service-name=my-service -o yaml
# Only the addresses and their ready condition, one line per endpoint:
kubectl get endpointslices -l kubernetes.io/service-name=my-service \
  -o jsonpath='{range .items[*].endpoints[*]}{.addresses[0]}{" ready="}{.conditions.ready}{"\n"}{end}'
```

## Part 3: Debug NodePort and External Traffic Policy

NodePort adds a node-level listener to the ClusterIP path, so you must keep two questions separate. First, does the Service work from inside the cluster through its ClusterIP or DNS name? Second, can a client outside the cluster reach a node IP and the allocated port? If the internal ClusterIP path is already broken, a NodePort test will only produce a louder version of the same failure.

```
┌──────────────────────────────────────────────────────────────┐
│               NODEPORT TROUBLESHOOTING                        │
│                                                               │
│   All ClusterIP checks, plus:                                │
│                                                               │
│   □ NodePort is in valid range (30000-32767)                │
│   □ Node firewall allows the port                           │
│   □ Cloud security group allows the port                    │
│   □ Node is reachable on the port                          │
│   □ Testing with correct node IP                           │
│                                                               │
└──────────────────────────────────────────────────────────────┘
```

A NodePort Service is often misunderstood because it opens the selected port on every node, not only on nodes that currently run a backend pod. In the default `externalTrafficPolicy: Cluster` mode, a packet can arrive at one node and be forwarded to a pod on another node. That behavior is convenient because any node IP can be used, but kube-proxy source-NATs that traffic by default, so the backend sees a node address instead of the client's. In `externalTrafficPolicy: Local` mode, a node forwards external traffic only to endpoints on itself (ready ones, or serving-and-terminating ones when none is ready), which preserves the client source IP, but nodes without a local backend do not forward the Service's external traffic at all.

Which node addresses answer also depends on the kube-proxy mode. In iptables mode, NodePorts are served on all of the node's local addresses by default; in nftables mode, only on the node's primary IP addresses, as recorded on the Node object. The kube-proxy `nodePortAddresses` setting (flag `--nodeport-addresses`) changes this, so a NodePort that answers on one node address and not another may be configuration, not a fault.

```bash
# Get NodePort value
kubectl get svc my-service -o jsonpath='{.spec.ports[0].nodePort}'

# Get node IPs
kubectl get nodes -o wide

# Test from outside cluster
curl http://<node-ip>:<nodeport>

# Test from inside cluster (should also work)
kubectl exec <pod> -- wget -qO- http://<node-ip>:<nodeport>

# Test all nodes (NodePort works on any node)
for node_ip in $(kubectl get nodes -o jsonpath='{.items[*].status.addresses[?(@.type=="InternalIP")].address}'); do
  curl -s --connect-timeout 2 http://${node_ip}:<nodeport> && echo "OK: $node_ip" || echo "FAIL: $node_ip"
done
```

The word "outside" is not precise enough during NodePort debugging. A client in another pod, a client on a worker node, a client on the same private subnet, and a client on a developer laptop all traverse different firewalls and routes. If a pod can reach the NodePort but a laptop times out, Kubernetes routing may be healthy while the cloud security group, network ACL, VPN route, or host firewall is dropping the packet before kube-proxy sees it.

| Issue | Symptom | Check | Fix |
|-------|---------|-------|-----|
| Firewall blocking | Timeout from external | `iptables -L -n` | Open port in firewall |
| Cloud SG blocking | Timeout from external | Cloud console | Add security group rule |
| Wrong node IP | Connection refused | `kubectl get nodes -o wide` | Use correct IP (internal vs external) |
| Port conflict | Service create fails | `ss -tlnp` or `netstat -tlnp` on node (host shell, not pod) | Use different nodePort |
| externalTrafficPolicy | Only some nodes work | Check policy | Set to Cluster or fix endpoints |

The `externalTrafficPolicy` setting is a deliberate tradeoff, not a magic performance option. `Cluster` maximizes reachability because all nodes can receive the traffic and forward it to a backend somewhere in the cluster. `Local` is useful when you need to preserve source IP or avoid a second hop, but it requires the external load balancer or client to avoid nodes that have no local endpoint. Load balancers learn which nodes those are from the Service's `healthCheckNodePort`, which kube-proxy answers with `503` on a node that has no local ready endpoint. That makes `Local` a common source of intermittent failures when pods are rescheduled unevenly and clients bypass the health check.

Two more Service fields shape where traffic goes, and both belong in the same check. `internalTrafficPolicy` does for in-cluster traffic what `externalTrafficPolicy` does for external traffic: with `Local`, kube-proxy routes ClusterIP traffic only to endpoints on the client's own node, using ready ones first and serving-and-terminating ones only when none is ready, and drops it when that node has neither, so the Service times out from some nodes only. `trafficDistribution` is a preference, not a guarantee: `PreferSameZone` and `PreferSameNode` ask the proxy to favour nearby endpoints and fall back to the rest of the cluster when none is nearby. Both values have been GA since Kubernetes 1.35, where the older value `PreferClose` was deprecated as an alias for `PreferSameZone`; setting it now returns the warning `spec.trafficDistribution: "PreferClose" is deprecated; use "PreferSameZone"`. A traffic policy set to `Local` takes precedence over `trafficDistribution` for that kind of traffic. <!-- exam-version-literal: historical 1.35 -->

```yaml
spec:
  type: NodePort
  externalTrafficPolicy: Local  # Only nodes with pods respond
  # vs
  externalTrafficPolicy: Cluster  # All nodes respond (default)
```

```bash
# Check the routing fields in one read (an unset trafficDistribution prints empty)
kubectl get svc my-service -o jsonpath='ext={.spec.externalTrafficPolicy} int={.spec.internalTrafficPolicy} dist={.spec.trafficDistribution} hc={.spec.healthCheckNodePort}{"\n"}'

# With Local policy, check which nodes have ready pods
kubectl get pods -l <selector> -o wide
# Only those node IPs will forward NodePort traffic for the Service (and, when a node has
# no ready pod left, one whose terminating pod is still serving)
```

**Pause and predict:** If you set `externalTrafficPolicy: Local` on a NodePort Service, but a specific node has no pods for that Service, what happens when an external client hits that node IP on the NodePort?

<details>
<summary>Check your prediction</summary>

Traffic to that node times out for that Service, because the node has no local endpoint while other nodes do, and the `Local` policy does not forward external traffic to other nodes; in iptables mode kube-proxy installs a `DROP` rule commented `has no local endpoints` for it. A node with a local ready endpoint can still succeed, so a useful NodePort test loops through all node IPs instead of testing only the first IP you copied from `kubectl get nodes -o wide`.

</details>

The next consideration is what the backend sees as the client address, which matters whenever access controls or logs depend on the original source.

NodePort is also where source address assumptions can mislead you. In `Cluster` policy, the receiving node replaces the client's source address with its own before forwarding, so backend logs and allow-lists see node addresses. In `Local` policy, the client's address survives, but reachability depends on local endpoints. When teams choose between these modes, they are choosing between broad node reachability and tighter source-address behavior. Troubleshooting becomes easier when that tradeoff is written down beside the Service instead of rediscovered during an outage.

Do not forget that a NodePort can be healthy while the chosen test address is wrong. Cloud nodes often have an internal address, an external address, a hostname, and sometimes provider-specific addresses. A test from inside the cluster may need the internal node IP, while a test from a developer laptop may need an external address or VPN-routable address. If you use an address that is not routable from your client, the symptom can look identical to a firewall drop, so always state the source network and selected node address together in your notes.

## Part 4: Diagnose LoadBalancer Without Blaming the App

LoadBalancer Services add infrastructure automation to the same Kubernetes Service chain. Kubernetes creates the Service object, then the cloud controller manager or an on-premises load balancer controller notices that object, provisions or configures an external load balancer, and writes the result into the Service's `.status.loadBalancer.ingress` list. Until something writes that status, `kubectl get svc` prints `<pending>` in the `EXTERNAL-IP` column. If no controller is available, no address pool exists, credentials are wrong, or quota prevents allocation, the Service can remain in `<pending>` even though every pod and endpoint behind it is healthy.

`spec.loadBalancerClass` decides which controller should act. When it is unset, the cluster's default implementation, usually the cloud provider integration, handles the Service. When it is set, the default implementation must ignore the Service, and only a controller watching that class will fulfil it; a class nobody implements leaves the Service pending forever, and the field cannot be changed once set. On the status side, each ingress entry carries an `ip` or a `hostname`, and an entry with an `ip` may carry `ipMode`: `VIP` (the default) means traffic arrives at the node still addressed to the load balancer IP, while `Proxy` means the load balancer delivers it already addressed to a node port or pod, which changes what kube-proxy has to do with it.

```
┌──────────────────────────────────────────────────────────────┐
│             LOADBALANCER REQUIREMENTS                         │
│                                                               │
│   Cloud environment:                                          │
│   • Cloud controller manager running                         │
│   • Proper cloud credentials configured                      │
│   • Cloud provider supports LoadBalancer                     │
│                                                               │
│   On-premises:                                                │
│   • MetalLB or similar solution installed                   │
│   • IP address pool configured                               │
│                                                               │
│   Without these → LoadBalancer stays Pending forever        │
│                                                               │
└──────────────────────────────────────────────────────────────┘
```

The first LoadBalancer question is whether an external address has been assigned. If the `EXTERNAL-IP` column is still pending, focus on the controller, events, annotations, address pools, and provider errors. If an external address exists but traffic fails, return to the layered model: validate ClusterIP, validate NodePort if allocated, then validate the external listener and firewall path. This sequence keeps you from debugging cloud load balancer settings when the Service has no endpoints, and it keeps you from changing application pods when the provider never created a listener.

```bash
# Check if external IP is assigned
kubectl get svc my-service
# EXTERNAL-IP column should show an IP, not <pending>

# Get detailed status
kubectl describe svc my-service

# Which controller should act, and what has it written back?
kubectl get svc my-service -o jsonpath='class={.spec.loadBalancerClass}{"\n"}{.status.loadBalancer}{"\n"}'

# Check events for errors
kubectl get events --field-selector involvedObject.name=my-service

# Test the LoadBalancer IP
curl http://<external-ip>:<port>
```

Events are valuable because the Service object is the meeting point between Kubernetes and the provider integration. A quota failure, unsupported annotation, missing subnet tag, address pool exhaustion, or permission problem often appears as a Service event before it appears anywhere else the Kubernetes operator can see. On managed platforms, you should also know where provider-specific controllers log their reconciliation errors, but the CKA-level move is to inspect the Service and relevant controller pods before changing manifests blindly.

| Issue | Symptom | Check | Fix |
|-------|---------|-------|-----|
| No cloud controller | Stays Pending | Check cloud-controller-manager | Install/configure CCM |
| Quota exceeded | Stays Pending | Cloud console | Request quota increase |
| Wrong annotations | LB misconfigured | Service annotations | Fix cloud-specific annotations |
| Unimplemented `loadBalancerClass` | Stays Pending, no events | `spec.loadBalancerClass` | Recreate the Service with a class a running controller serves, or without one |
| Security group | Can't reach LB | Cloud security rules | Open LB ports |
| MetalLB not installed | Stays Pending (bare metal) | Check MetalLB pods | Install MetalLB |

Cloud-specific commands are not portable, but the diagnostic principle is portable. Use Kubernetes to confirm what was requested, use provider tooling to confirm what was provisioned, then compare the listener, target, health check, and firewall path. In a bare-metal cluster, replace the cloud controller check with the installed load balancer implementation, such as MetalLB, and confirm that an address pool exists for the namespace and Service shape you are using.

```bash
# What Kubernetes recorded: the address the controller wrote back
kubectl describe svc my-service | grep "LoadBalancer Ingress"

# Then list the provisioned load balancers with your provider's own CLI or console,
# and compare listener ports, targets and health checks with the Service.

# Check cloud controller manager pods and logs (cloud clusters only — kind has no CCM by default).
# Labels differ between distributions; find the pods first, then read their logs.
kubectl -n kube-system get pods | grep cloud-controller
kubectl -n kube-system logs <cloud-controller-manager-pod> --tail=50
```

Which approach would you choose here and why: changing the Service type back to ClusterIP, opening a cloud security rule, or inspecting Service events first? In a pending-address case, Service events are the lowest-risk first move because they tell you whether Kubernetes asked for a load balancer and whether the controller rejected the request. In an assigned-address case with healthy endpoints, the security rule may be the right next hypothesis, but you should still prove which layer is failing before editing infrastructure.

Load balancer health checks are another source of confusion because they are not always identical to application traffic. A provider may check a node port, a health check node port, or a controller-managed endpoint depending on the platform and Service configuration. If the external address exists but the provider marks targets unhealthy, compare the provider health check settings with the Kubernetes Service ports and the backend readiness state. A Service can be internally reachable while the external load balancer refuses to send traffic because its own health criteria are failing.

Annotations deserve careful handling because they are provider contracts hidden inside a Kubernetes object. An annotation that is meaningful on one platform can be ignored or rejected on another, and a copied manifest may request a load balancer shape that the current cluster cannot provision. During troubleshooting, read annotations as inputs to the controller rather than as generic Kubernetes behavior. If events mention an unsupported annotation or invalid setting, the fix is usually to align the manifest with the provider documentation, not to change the backend deployment. The same caution applies to two old Service fields that copied manifests still carry: `spec.loadBalancerIP` has been deprecated since Kubernetes v1.24 because its meaning varies between implementations and a provider that does not support it ignores it, and `spec.externalIPs` has been deprecated since v1.36, so the API server warns `spec.externalIPs is deprecated and may no longer be implemented in some clusters` when you set it. <!-- exam-version-literal: historical 1.24 1.36 -->

On bare-metal clusters, the pending state is often a capacity or ownership question rather than a cloud API question. A controller such as MetalLB needs an address pool, permission to allocate from that pool, and network conditions that let the chosen address be announced or routed. If the pool is exhausted or scoped away from the namespace, the Service request has nowhere to go. That diagnosis still follows the same method: Kubernetes Service first, controller events second, implementation-specific logs third, and application pods only after the external allocation exists.

## Part 5: Troubleshoot Ingress as a Controller-Backed Route

Ingress is not a Service type. An Ingress object is a set of HTTP routing rules, and an Ingress controller is the running component that reads those rules and configures a proxy such as Envoy (through Contour), Traefik, HAProxy, NGINX, or a cloud provider's load balancer. If the controller is absent or watching a different class, the Ingress resource can exist forever without affecting traffic. That is why Ingress debugging starts with the controller, the class, and the backend Service rather than only with the application pod.

Two facts about the landscape shape what you will meet. The `networking.k8s.io/v1` Ingress API is generally available and frozen: it keeps its stability guarantees but gains no new features, and the Kubernetes project recommends Gateway API for new work ([Module 3.5](../../part3-services-networking/module-3.5-gateway-api/)). And the community `ingress-nginx` controller was retired in March 2026, with no further releases or security fixes, so older runbooks that start with `kubectl -n ingress-nginx` describe a controller you should not install today. The checks below are controller-agnostic, with Project Contour, the maintained controller [Module 3.4](../../part3-services-networking/module-3.4-ingress/) installs, as the worked example; the equivalent objects exist under other names in every controller.

```
┌──────────────────────────────────────────────────────────────┐
│                  INGRESS FLOW                                 │
│                                                               │
│   External Request                                            │
│        │                                                      │
│        ▼                                                      │
│   Ingress Controller (Contour, Traefik, HAProxy, etc.)       │
│        │                                                      │
│        │ Reads Ingress resources                             │
│        ▼                                                      │
│   Matches host/path rules                                     │
│        │                                                      │
│        ▼                                                      │
│   Routes to backend Service                                   │
│        │                                                      │
│        ▼                                                      │
│   Pod                                                         │
│                                                               │
│   Ingress Controller missing → Ingress rules do nothing      │
│                                                               │
└──────────────────────────────────────────────────────────────┘
```

Ingress failures often look different from Service failures. A timeout may mean the external load balancer or controller Service cannot be reached. An empty `ADDRESS` on the Ingress means no controller has claimed and reconciled it, or the controller's own Service has no external address yet. A `404` may mean the request reached the controller but no host and path rule matched. A `503` may mean the controller matched the rule but the backend Service has no usable endpoints. A TLS error may mean the Secret is missing, malformed, in the wrong namespace, or not referenced by the rule that matched the host.

```bash
# 1. Which classes exist, which controller serves each, and which is the default?
kubectl get ingressclass
kubectl get ingressclass <class> -o jsonpath='{.spec.controller}{"\n"}'

# 2. Is that controller running? Contour as installed in Module 3.4:
kubectl -n projectcontour get pods
# Other controllers: find their namespace first, for example kubectl get pods -A | grep -i -E 'ingress|traefik|haproxy'

# 3. Check the Ingress resource, its class and its ADDRESS
kubectl get ingress my-ingress
kubectl describe ingress my-ingress

# 4. Verify the backend Service and its endpoints
kubectl get svc <backend-service>
kubectl get endpointslices -l kubernetes.io/service-name=<backend-service>

# 5. Check Ingress events
kubectl describe ingress my-ingress | grep -A 10 Events

# 6. Check the controller logs (Contour control plane)
kubectl -n projectcontour logs -l app.kubernetes.io/component=contour --tail=50

# 7. Test with correct Host header
curl -H "Host: myapp.example.com" http://<ingress-ip>
```

The Host header check is not optional when you test Ingress by IP address. Most Ingress rules are written for a hostname, so a bare `curl http://<ingress-ip>` sends a request that does not match the configured host. Supplying `-H "Host: myapp.example.com"` lets you test routing before public DNS is updated, and it also separates DNS issues from controller routing issues. If the Host header test works but the browser fails, DNS or client-side TLS trust may be the remaining layer.

| Issue | Symptom | Check | Fix |
|-------|---------|-------|-----|
| No Ingress Controller | Empty ADDRESS; timeout or nothing | Controller pods, `kubectl get ingressclass` | Install a maintained Ingress Controller |
| Wrong ingressClassName | Rules ignored | `spec.ingressClassName` | Match controller class |
| Backend service missing | 503 error | `kubectl get svc` | Create backend service |
| TLS secret missing | TLS errors | `kubectl get secret` | Create TLS secret |
| Wrong host header | 404 | Test with -H flag | Use correct hostname |
| Path type mismatch | 404 on subpaths | Check pathType | Use Prefix or Exact |

Path matching is another place where a route that looks reasonable can behave differently than expected. `Exact` means only that exact path matches. `Prefix` means the request path starts with the configured path using Kubernetes path element semantics. When a user reports that `/api` works but `/api/v1` fails, or that `/exact/anything` fails while `/exact` works, the path type is part of the evidence, not a side detail.

```yaml
spec:
  rules:
  - host: example.com
    http:
      paths:
      - path: /api
        pathType: Prefix   # /api, /api/, /api/v1 all match
      - path: /exact
        pathType: Exact    # Only /exact matches
      - path: /
        pathType: Prefix   # Catch-all
```

```bash
# Get Ingress IP/hostname
kubectl get ingress my-ingress

# Test with specific host header
curl -v -H "Host: myapp.example.com" http://<ingress-ip>/path

# Test TLS: --resolve sends the right SNI name to the controller IP, which a Host header alone does not
curl -v --resolve myapp.example.com:443:<ingress-ip> https://myapp.example.com/path -k

# Check the data plane logs (Contour's Envoy, as in Module 3.4)
kubectl -n projectcontour logs -l app.kubernetes.io/component=envoy -c envoy --tail=20
```

Stop and think: how does an Ingress controller routing HTTP traffic at Layer 7 differ from a `type: LoadBalancer` Service routing transport traffic at Layer 4 when things go wrong? With Ingress, a request can reach the controller and still fail because the host, path, TLS, or backend rule does not match. With a plain LoadBalancer Service, the provider listener usually forwards a port to the Service path, so failures more often involve address allocation, firewall reachability, health checks, endpoints, or target ports.

A productive Ingress investigation names the response source. A browser `404` might come from the Ingress controller default backend, the application behind a successfully matched route, or an upstream proxy in front of the cluster. A `curl -v` test with the expected Host header, a known path, and the controller IP helps identify which component generated the response. Once you know the response source, the next check is obvious: route rule matching for controller responses, backend application logs for app responses, or external proxy configuration for responses that never reached the controller.

TLS adds another matching layer because certificates are selected by host information and stored in Kubernetes Secrets. A valid Ingress rule can still fail TLS if the Secret name is wrong, the Secret is in the wrong namespace, the certificate does not cover the requested host, or the controller cannot read the Secret. Separate TLS negotiation from backend routing by testing HTTP when allowed, then testing HTTPS with verbose output. Use `curl --resolve` for the HTTPS test: a request to `https://<ingress-ip>` with only a `Host` header sends no server name in the TLS handshake, so the controller may present its default certificate even when the Ingress is correct. That split keeps certificate problems from being mistaken for missing endpoints, and it keeps backend application errors from being mistaken for certificate failures.

The backend Service remains part of the Ingress path even though the user sees only a hostname. If the controller matches the host and path but the backend Service has no endpoints, most controllers return an upstream failure rather than a Kubernetes-looking error. That is why an Ingress incident often loops back to the ClusterIP checklist. You confirm the controller and route, then you debug the backend Service exactly as you would if a pod inside the cluster had called it directly.

## Part 6: Check kube-proxy When the Pattern Is Node-Scoped or Cluster-Wide

kube-proxy is not where you begin every Service incident, but it becomes important when the evidence points to Service routing itself. If many unrelated Services fail from one node, if ClusterIP traffic behaves differently depending on where the client pod runs, or if recent Service changes do not appear to affect traffic, inspect kube-proxy and its rules. If only one Service fails and it has no endpoints, kube-proxy is probably not the first suspect.

```
┌──────────────────────────────────────────────────────────────┐
│                 KUBE-PROXY MODES                              │
│                                                               │
│   iptables mode (default on Linux when no mode is set)       │
│   • NAT and filter rules per Service                         │
│   • Check: iptables-save | grep '<namespace>/<service>'      │
│                                                               │
│   nftables mode (GA)                                          │
│   • One nftables table named kube-proxy                      │
│   • Check: nft list table ip kube-proxy                      │
│                                                               │
│   ipvs mode (deprecated)                                      │
│   • Kernel IPVS virtual servers                              │
│   • Check: ipvsadm -Ln                                       │
│                                                               │
│   If kube-proxy fails → that node's rules go stale           │
│                                                               │
└──────────────────────────────────────────────────────────────┘
```

The three Linux modes implement the same Service abstraction through different kernel mechanisms. In iptables mode, kube-proxy writes NAT rules that select backend endpoints and filter rules that reject Services with no endpoints. In nftables mode, it keeps everything in one nftables table named `kube-proxy`. In ipvs mode, it programs kernel virtual servers and real servers. When no mode is set, Kubernetes 1.37 uses `iptables`; a kube-proxy started without an explicit mode now logs `No kube-proxy mode specified: defaulting to 'iptables'` and records a `KubeProxyDefaultMode` warning event on the Node, because the default will switch to `nftables` in a later release (the 1.37 message names 1.40). kubeadm 1.37 writes `mode: iptables` into its kube-proxy configuration when you choose none, and kind also defaults to `iptables`, so those clusters show no such warning. `nftables` mode has been GA since 1.33. `ipvs` mode has been deprecated since 1.35 and is planned to be disabled by default in 1.40 and removed in 1.43, so new clusters should not choose it. The exam does not require you to hand-edit these rules, and in production you should not hand-edit them either, but inspecting their presence can confirm whether the node has received and applied the Service configuration. <!-- exam-version-literal: historical 1.33 1.35 1.37 1.40 1.43 -->

```bash
# Check kube-proxy pods and which node each runs on
kubectl -n kube-system get pods -l k8s-app=kube-proxy -o wide

# Check kube-proxy logs; the startup line names the mode ("Using iptables Proxier")
kubectl -n kube-system logs -l k8s-app=kube-proxy --tail=50

# Which mode is configured? On kubeadm and kind clusters the config lives in a ConfigMap.
kubectl -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\.conf}' | grep -E '^mode:'

# On the node, iptables mode: the rules for one Service
sudo iptables-save | grep '<namespace>/<service>'

# On the node, nftables mode
sudo nft list table ip kube-proxy | grep '<namespace>/<service>'

# On the node, ipvs mode (deprecated)
sudo ipvsadm -Ln
```

Some clusters replace kube-proxy entirely with their network plugin's own Service implementation. Then the kube-proxy pods are absent, and you follow that plugin's tooling for the same question: did this node receive the Service and its endpoints?

When kube-proxy is unhealthy, symptoms can be misleading because the application pods do not have to crash. DNS can still resolve, the Service object can still exist, and endpoints can still be populated. The packet simply does not get translated to a backend pod the way the Service model promises. That is why the node dimension matters: run the same client test from pods scheduled to different nodes, then compare kube-proxy pod status and logs on the nodes where the test fails.

| Issue | Symptom | Check | Fix |
|-------|---------|-------|-----|
| Not running | All services fail | Check pods | Restart DaemonSet |
| Wrong mode | Unexpected behavior | ConfigMap | Reconfigure mode |
| Stale rules | Service changes not reflected | iptables on node | Replace the kube-proxy Pod on that node |
| conntrack full | Random connection drops | dmesg for conntrack | Increase conntrack limit |

Replacing a kube-proxy Pod is a legitimate recovery step only after you have enough evidence that the node rules are stale or the daemon is failing. kube-proxy is a DaemonSet in many clusters, so Kubernetes [replaces a Pod you delete](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/daemonset/#bare-pods). Match the step to the diagnosis. One failing node needs only the Pod on that node, while [`kubectl rollout restart`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_restart/) on the DaemonSet replaces the Pod on every node. Either step can briefly affect Service routing on the nodes it touches, so do it deliberately and verify afterwards that the expected rules or IPVS entries exist.

conntrack pressure can produce a different class of Service symptom: connections fail intermittently even though endpoints, ports, and kube-proxy rules look correct. Linux connection tracking keeps state for flows that pass through NAT, and when the table is exhausted, new connections may be dropped or behave unpredictably. The fix is not to edit the Service; it is to inspect node logs and kernel counters, then tune node capacity or reduce churn. For CKA-level troubleshooting, the important skill is recognizing that random drops across many Services on one node are not the same as a selector typo.

kube-proxy also depends on timely API observation. If the daemon cannot watch Services or EndpointSlices because of API connectivity, authentication, or resource pressure, its local rules can become stale. A stale-rule failure often appears after a deployment, scale event, or Service edit: old backends keep receiving traffic, new backends never receive traffic, or a deleted Service still leaves confusing traces. Comparing the desired state in the API with the node-local rule state tells you whether the node has caught up.

When you document a kube-proxy diagnosis, include the client pod node, the target Service, the endpoint state, and the kube-proxy pod name on the affected node. That record makes the difference between a reproducible node-scoped issue and a collection of unrelated curl failures. It also prevents a common handoff problem where the next operator restarts the application because the original notes never proved the node dimension. Good notes are part of the troubleshooting toolchain.

Practise the one-node repair in the disposable lab cluster only. Run the exercise's [Setup](#setup) once, then paste the whole block in the same Bash session. The lab has a single node, which stands in for the node you diagnosed.

```bash
(
  [[ ${SVCLAB_CREATED:-} == true && -n ${SVCLAB_NODE:-} ]] && declare -F svclab >/dev/null || exit 1

  # Find the kube-proxy Pod on the diagnosed node, and only that one
  proxy=$(svclab -n kube-system get pods -l k8s-app=kube-proxy \
    --field-selector "spec.nodeName=$SVCLAB_NODE" -o name) || exit 1
  [[ $proxy == pod/kube-proxy-?* && $proxy != *$'\n'* ]] || exit 1

  # Read its errors before you replace it
  svclab -n kube-system logs "$proxy" --since=5m | grep -i error

  # Replace that Pod and wait for the new one
  svclab -n kube-system delete "$proxy" || exit 1
  svclab -n kube-system wait pod -l k8s-app=kube-proxy --for=create --for=condition=Ready --timeout=90s || exit 1
  svclab -n kube-system get pods -l k8s-app=kube-proxy -o wide

  # Verify iptables rules exist for a Service every cluster has
  docker exec "$SVCLAB_NODE" iptables-save | grep 'default/kubernetes:https'
) || { echo 'The repair stopped. If no error is shown above, run Setup in this shell first.' >&2; false; }
```

Expect a new Pod name on the same node and rules that name `default/kubernetes:https`. An empty log search only means that no recent line contained `error`. Keep the cluster for the exercise.

## Patterns & Anti-Patterns

The best Service troubleshooting pattern is to follow the packet path while constantly checking whether your current evidence still supports the layer you are investigating. A Service is a chain, not a single switch. If you verify endpoints, direct pod reachability, Service DNS, ClusterIP, NodePort, and external exposure in that order, each result tells you where to go next. If you jump straight to a cloud console or restart deployments without that sequence, you are trading evidence for activity.

| Pattern | When to Use It | Why It Works | Scaling Consideration |
|---------|----------------|--------------|-----------------------|
| Endpoint-first diagnosis | A Service name or ClusterIP fails | Empty endpoints immediately identify selector or readiness problems | Read EndpointSlices: the deprecated Endpoints object truncates above 1000 endpoints and cannot show dual-stack Services |
| Inside-out exposure testing | NodePort, LoadBalancer, or Ingress fails | Proves the internal Service path before adding infrastructure layers | Keep a small debug pod pattern available in each namespace where policy allows it |
| Node-aware comparison | Failures vary by client pod or node IP | Separates node-local kube-proxy and firewall issues from app failures | Use pod placement and `kubectl get pods -o wide` to compare affected nodes |
| Event-guided provider debugging | LoadBalancer remains pending or misconfigured | Service events expose controller reconciliation failures early | Provider-specific logs and quotas still matter after Kubernetes events identify the class of failure |

Anti-patterns usually come from collapsing several layers into one vague phrase such as "networking is broken." That phrase does not tell you whether DNS failed, endpoints were empty, kube-proxy missed a rule, a firewall dropped a NodePort, or an Ingress class ignored the route. Good operators replace that phrase with a specific failing hop and a specific command that proves it.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Restarting pods before checking endpoints | A selector or readiness problem remains after the restart | Inspect Service selectors, pod labels, readiness, and EndpointSlices first |
| Testing Ingress only by IP | Host-based rules never match, producing misleading `404` results | Send the expected Host header or use DNS that resolves to the controller |
| Treating pending LoadBalancer as an app bug | Pods get changed even though no external load balancer exists | Inspect Service events, controller health, address pools, and provider quota |
| Assuming NodePort means internet reachable | Internal tests pass while external firewalls still block traffic | Test from the actual source network and verify host or cloud firewall rules |

## Decision Framework

Use the Service type and the first failing observation to decide where to start. The fastest path is almost always to confirm whether the Service has ready backends before inspecting external infrastructure. Once backends are known good, move outward one layer at a time: Service DNS, ClusterIP, NodePort, provider load balancer, then Ingress host and path routing when applicable.

```mermaid
flowchart TD
    A[Client cannot reach application] --> B{Service has ready endpoints?}
    B -->|No| C[Fix selector, labels, readiness, or pod health]
    B -->|Yes| D{Direct pod IP and targetPort works?}
    D -->|No| E[Fix container listener or targetPort]
    D -->|Yes| F{ClusterIP or DNS works inside cluster?}
    F -->|No| G[Check kube-proxy, DNS, NetworkPolicy, and node scope]
    F -->|Yes| H{External exposure type?}
    H -->|NodePort| I[Check node IP, NodePort, firewall, externalTrafficPolicy]
    H -->|LoadBalancer| J[Check external IP, events, controller, provider rules]
    H -->|Ingress| K[Check controller, ingressClassName, host, path, TLS, backend Service]
```

| Starting Symptom | First Check | If It Passes | If It Fails |
|------------------|-------------|--------------|-------------|
| Service DNS name fails inside cluster | Resolve name and inspect Service | Test ClusterIP and endpoints | Check CoreDNS, namespace, and Service existence |
| ClusterIP connection refused or times out | `kubectl describe endpointslices -l kubernetes.io/service-name=<svc>` (ready conditions included) | Test targetPort directly | Fix selector, labels, readiness, or endpoint publication |
| NodePort works from pod but not laptop | External route and firewall path | Check source IP and policy details | Open the right security group, ACL, route, or host firewall |
| LoadBalancer is pending | Service events and controller | Validate assigned address and listener | Fix controller, credentials, quota, annotation, or address pool |
| Ingress returns `404` | Host, path, and class | Inspect backend Service and controller logs | Correct host/path rule or `ingressClassName` |
| Many Services fail only from one node | kube-proxy pod and node rules | Compare NetworkPolicy or CNI behavior | Restart or repair kube-proxy on the affected node |

This framework is deliberately conservative. It does not assume that every timeout is a firewall, every `404` is an Ingress bug, or every pending external IP is a cloud outage. It asks for the lowest-cost proof at each layer, then moves outward only when the inner layer is known good. That habit is the difference between a troubleshooting script and a troubleshooting method.

In practice, you can turn the framework into a short incident worksheet. Write the client location, the name or address being called, the exact error, the Service type, whether endpoints exist, whether direct pod access works, whether ClusterIP works, and which external layer is next. This forces the team to share observations instead of conclusions. "NodePort is broken" becomes "pod client reaches ClusterIP, pod client reaches node internal IP and node port, laptop times out to external node IP," which points directly to routing or firewall boundaries.

The same worksheet helps during exams because it prevents command wandering. If the prompt says the Service has no endpoints, you should not burn time checking a cloud load balancer. If the prompt says the LoadBalancer has an external IP and internal ClusterIP works, you should not start by changing labels. CKA tasks are often solvable because the symptom contains enough evidence to choose the right layer. Your job is to read that evidence, run the confirming command, and make the smallest correction that matches the failing layer.

There is one more habit that makes this framework reliable: always keep the client perspective attached to the result. "The Service works" is incomplete unless you say from where it works. A pod in the same namespace, a pod in a different namespace, a node shell, a laptop over VPN, and an internet client can each observe a different part of the path. Recording the source location makes NetworkPolicy, DNS search paths, node firewalls, and cloud rules much easier to separate.

You should also distinguish refusal, timeout, and HTTP status failures. A connection refused often means the packet reached a host where no process was listening on the destination port, though proxies can complicate that picture. A timeout often means the packet was dropped, routed incorrectly, or blocked before a response returned. A `404` or `503` usually means an HTTP component answered, which shifts the investigation toward Ingress rule matching, upstream health, or the backend application rather than raw packet reachability.

Finally, keep temporary debug resources boring. A BusyBox or curl pod with a long sleep command is enough for most Service checks, and a disposable namespace keeps cleanup simple. Avoid installing extra tools or changing application deployments until the evidence requires it. The less you disturb the cluster while diagnosing, the more trustworthy your observations remain, and the easier it is to explain the eventual fix to another operator or examiner.

That explanation matters because Service incidents often cross team boundaries. Application owners understand container ports and readiness, platform owners understand controllers and node rules, and network owners understand external reachability. A clean layer-by-layer diagnosis gives each group the evidence it needs without forcing everyone to inspect every part of the stack.

## Did You Know?

- **Service IPs are virtual**: ClusterIP addresses are implemented by Service proxying on nodes rather than by binding the address as a normal network interface on one pod or one node.
- **NodePort range**: The default Service node port range is 30000-32767, and Kubernetes lets cluster administrators change it with an API server flag, although most clusters keep the default range.
- **LoadBalancer usually includes NodePort**: By default, a LoadBalancer Service also allocates a ClusterIP and node port; setting `spec.allocateLoadBalancerNodePorts: false` skips automatic node port allocation when the cluster's load balancer does not rely on node ports.
- **The routing fields have deprecated leftovers**: `trafficDistribution: PreferClose`, `spec.loadBalancerIP` and `spec.externalIPs` still pass validation, but each is deprecated; copied manifests that use them deserve a second look.
- **Headless Services have no ClusterIP**: Setting `clusterIP: None` makes DNS return backend pod addresses directly, which is useful for clients that need to discover individual pods rather than a single virtual IP.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Not checking endpoints first | The Service object exists, so the operator assumes Kubernetes has backends to route to | Start with `kubectl get endpointslices -l kubernetes.io/service-name=<svc>` (the deprecated `kubectl get endpoints` view answers with a warning), then compare selectors, pod labels, and readiness |
| Confusing `port` and `targetPort` | The manifest has two port fields with similar names, and both may contain valid-looking numbers | Treat `port` as the client-facing Service port and `targetPort` as the container-facing destination |
| Testing NodePort from the wrong IP | Node objects may show internal, external, and provider-specific addresses | Use `kubectl get nodes -o wide`, pick the address reachable from your source network, and verify firewall rules |
| Missing the Ingress controller | An Ingress resource is created, but no controller is watching it | Confirm controller pods and `IngressClass` before debugging host and path rules |
| Using the wrong `ingressClassName` | Multiple controllers exist, or the manifest was copied from another cluster | List `IngressClass` objects and set the class that your intended controller watches |
| Ignoring `externalTrafficPolicy: Local` | Some node IPs fail while others work, which looks intermittent | Check where ready pods are scheduled and either target nodes with local endpoints or use `Cluster` |
| Blaming kube-proxy too early | A single Service failure is mistaken for a node routing failure | Prove endpoints, target ports, and direct pod reachability before inspecting node rules |
| Treating pending LoadBalancer as a pod issue | The external IP is missing, but the healthy backend pods distract from the infrastructure request | Read Service events and controller logs, then verify cloud or on-premises load balancer prerequisites |

## Quiz

<details>
<summary>Question 1: The empty endpoints list</summary>

Your team deploys a backend API and creates a ClusterIP Service for it. The Service has a ClusterIP, but `kubectl get endpointslices -l kubernetes.io/service-name=backend-api` returns no ready addresses and frontend pods fail to connect. The most likely causes are a selector that does not exactly match pod labels, pods that match but are not Ready, or a manifest mistake that points the Service at the wrong workload. You should compare `kubectl get svc backend-api -o jsonpath='{.spec.selector}'` with `kubectl get pods --show-labels`, then inspect readiness and pod events. Changing kube-proxy or cloud firewall settings would be premature because Kubernetes has not published any backend destinations for the Service.

```bash
kubectl get svc backend-api -o jsonpath='{.spec.selector}'
kubectl get pods --show-labels
kubectl get endpointslices -l kubernetes.io/service-name=backend-api
# Ready conditions for any listed endpoints:
kubectl describe endpointslices -l kubernetes.io/service-name=backend-api
```

</details>

<details>
<summary>Question 2: The internal-only NodePort</summary>

A temporary dashboard is exposed through NodePort `30080`. A pod inside the cluster can reach `http://<node-ip>:30080`, but a developer laptop times out when using the same URL. That pattern usually means the Kubernetes Service path is working and an external route, host firewall, cloud security group, network ACL, or VPN path is blocking traffic before it reaches the node. The fix is to test from the actual source network, verify the node address is reachable from that network, and open the specific NodePort only where appropriate. Restarting the dashboard pods would not address a boundary firewall drop.

</details>

<details>
<summary>Question 3: The LoadBalancer stuck in pending</summary>

You move a manifest from a managed cloud cluster to a bare-metal cluster, and the `type: LoadBalancer` Service remains in `<pending>`. Kubernetes does not create an external load balancer by itself; it asks an infrastructure controller to do that work. In a managed cloud cluster, the cloud controller manager and provider integration usually fulfill the request, while a bare-metal cluster needs an implementation such as MetalLB and a configured address pool. The right evidence is in Service events and the load balancer controller status, not in the application container logs.

```bash
kubectl -n kube-system get pods | grep cloud-controller
kubectl get events --field-selector involvedObject.name=<service>
kubectl -n metallb-system get pods
```

</details>

<details>
<summary>Question 4: The confusing Ingress 404</summary>

An Ingress points `myapp.example.com` to a backend Service, the backend pods are Ready, and the Service has endpoints, but `curl http://<ingress-ip>` returns `404`. A `404` often means the request reached the controller but no host and path rule matched, especially when the test omitted the expected Host header. You should retry with `curl -H "Host: myapp.example.com" http://<ingress-ip>` and inspect `ingressClassName`, available `IngressClass` objects, and controller logs. A missing backend Service more often produces a controller-specific upstream error such as `503`, while a missing controller may produce a timeout or default response depending on the environment.

```bash
kubectl get ingress <name> -o jsonpath='{.spec.ingressClassName}{"\n"}'
kubectl get ingressclass
kubectl -n projectcontour get pods   # the controller from Module 3.4; use your controller's namespace
```

</details>

<details>
<summary>Question 5: The misaligned ports</summary>

A pod runs NGINX on container port `80`, but the Service has `port: 80` and `targetPort: 8080`. Clients reach the Service port, but kube-proxy forwards traffic to port `8080` on the pod IP, where nothing is listening. The endpoint list can still be populated because endpoint publication depends on selector and readiness rather than this exact listener check. Fix the Service to use `targetPort: 80` or change the application to listen on the target port, then verify with a direct pod IP test and a Service DNS test.

</details>

<details>
<summary>Question 6: The node-scoped ClusterIP failure</summary>

Two client pods run the same curl command against a ClusterIP Service. The pod on `node-a` succeeds, while the pod on `node-b` times out, and several unrelated Services show the same pattern from `node-b`. This points away from a single Service selector problem and toward node-local routing, kube-proxy, CNI, firewall, or conntrack behavior on `node-b`. Check the kube-proxy pod for that node, inspect recent kube-proxy logs, and compare that node's Service rules with a healthy node's, using the tool for the configured mode: `iptables-save` for the default iptables mode, `nft list table ip kube-proxy` for nftables, and `ipvsadm -Ln` only for the deprecated ipvs mode. Do not edit all affected Services when the shared failing dimension is the client node.

```bash
kubectl -n kube-system get pods -l k8s-app=kube-proxy -o wide   # the pod on node-b
kubectl -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\.conf}' | grep -E '^mode:'
kubectl -n kube-system logs <kube-proxy-pod-on-node-b> | grep "Using"
# On node-b, iptables mode:
sudo iptables-save | grep '<namespace>/<service>'
```

</details>

<details>
<summary>Question 7: The Local traffic policy surprise</summary>

A NodePort Service uses `externalTrafficPolicy: Local` so the team can preserve client source IPs. After a rollout, some node IPs respond and others time out even though the Service endpoints are healthy. This is expected when some nodes have no local backend pod for that Service that is ready, or still serving while it terminates, because Local policy avoids forwarding the packet across the cluster. Check `kubectl get pods -l <selector> -o wide`, compare the responding node IPs to pod placement, and either target only nodes with local endpoints or change the policy to `Cluster` if source IP preservation is less important than broad reachability.

</details>

## Hands-On Exercise: Service Troubleshooting Scenarios

Exercise scenario: you will create a small namespace, expose an nginx Deployment, break the Service in two different ways, expose it through NodePort and LoadBalancer, and practice reading the evidence before applying the fix. The point is not the nginx image; it is the sequence of observations. You should be able to explain why a missing endpoint list points to selectors or readiness, why a populated endpoint list can still fail when the target port is wrong, why a NodePort test must include the node address and the client's network, and why a pending LoadBalancer is an infrastructure question.

NOT EXECUTED: Tasks 2 to 5 were not run for this revision. Their expected results come from the Kubernetes 1.37 and kind v0.33.0 behaviour cited in Sources, not from a recording of a run: record what your cluster actually shows, and when it differs, treat the difference as the thing to explain. <!-- exam-version-literal: example 1.37 -->

### Setup

This exercise runs in a disposable [kind](https://kind.sigs.k8s.io/) cluster that the Setup block creates for this run only. You need Docker with a running daemon (every `kind` command in this exercise selects kind's Docker provider), kind v0.33.0, and a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block first refuses to run if this shell already records a lab cluster, so a second Setup cannot overwrite the first run's names. It checks the `kubectl` client minor and stops outside 1.36 to 1.38 before it creates anything, and it records the ID of the Docker daemon that answered, so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. Each refusal prints its reason and leaves the block with a non-zero exit status, so a script or an `&&` chain that runs the exercise stops there instead of going on without a cluster. It makes a private, empty directory with `mktemp -d` and derives a per-run cluster name from that directory's random suffix, so two runs never share a name. It creates the cluster with the Docker provider from the `kindest/node:v1.37.0` image pinned by digest (the digest the kind v0.33.0 release notes publish for that image, recorded in `docs/pins/kubernetes.yaml`) and writes the cluster's kubeconfig only into the run's directory, so your usual kubeconfig is not changed. It then records the cluster's single node name, creates the `service-lab` namespace, and defines `svclab`, which runs `kubectl` with this run's kubeconfig, its context `kind-<cluster name>`, and the `service-lab` namespace on every call, with a `kubectl` cache directory inside the run directory, so discovery and HTTP caches for this cluster never land in your home directory. <!-- exam-version-literal: example 1.36 1.38 -->

```bash
svclab() {
  command kubectl --kubeconfig "${SVCLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$SVCLAB_DIR/cache" \
    --context "kind-${SVCLAB_CLUSTER:?run the Setup block first}" --namespace service-lab "$@"
}
svclab_must_fail() {  # usage: svclab_must_fail '<text the error must contain>' <command...>
  local out
  if out=$("${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* || ( $1 == no && $out == *[[:space:]]* ) || ( $1 == no && $out != *no ) ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
svclab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${SVCLAB_CREATED:-} || -n ${SVCLAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${SVCLAB_CLUSTER:-unknown}'; run svclab_cleanup first." >&2; false
elif [[ -z $svclab_minor || $svclab_minor -lt 36 || $svclab_minor -gt 38 ]]; then
  echo "kubectl client minor '${svclab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! SVCLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $SVCLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset SVCLAB_DOCKER_ID; false
else
  SVCLAB_DIR=$(mktemp -d /tmp/cka-svclab.XXXXXXXX) &&
    SVCLAB_CLUSTER=cka-svclab-$(printf %s "${SVCLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$SVCLAB_DOCKER_ID" > "$SVCLAB_DIR/docker-id" &&
    printf 'SVCLAB_DIR=%s\nSVCLAB_CLUSTER=%s\nSVCLAB_DOCKER_ID=%s\n' "$SVCLAB_DIR" "$SVCLAB_CLUSTER" "$SVCLAB_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$SVCLAB_CLUSTER" --kubeconfig "$SVCLAB_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    SVCLAB_CREATED=true &&
    SVCLAB_NODE=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get nodes --name "$SVCLAB_CLUSTER") &&
    [[ $SVCLAB_NODE == "$SVCLAB_CLUSTER-control-plane" ]] &&
    kubectl --kubeconfig "$SVCLAB_DIR/kubeconfig" --cache-dir "$SVCLAB_DIR/cache" \
      --context "kind-$SVCLAB_CLUSTER" create namespace service-lab &&
    svclab wait --for=create serviceaccount/default --timeout=30s --request-timeout=5s &&
    svclab version
fi
```

Continue only when the block printed the `SVCLAB_DIR=...`, `SVCLAB_CLUSTER=...` and `SVCLAB_DOCKER_ID=...` lines, kind reported the cluster ready, `namespace/service-lab created` and then `serviceaccount/default condition met` appeared, and `svclab version` shows a server version of `v1.37.0`. The node check expects exactly one node named `<cluster name>-control-plane`, which is what kind creates without a config file; if it fails, the cluster is still this run's and the Cleanup block below removes it. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the empty directory with `: "${SVCLAB_DIR:?run the Setup block first}"; kept_id=$(<"$SVCLAB_DIR/docker-id"); rm -f "$SVCLAB_DIR/docker-id" && rmdir "$SVCLAB_DIR" && unset SVCLAB_DIR SVCLAB_CLUSTER SVCLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$SVCLAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$SVCLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails, so the cluster can survive a failed Setup. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `SVCLAB_CREATED=true` and then the Cleanup block below. If the listing succeeds and does not show the name, remove the run's directory with `: "${SVCLAB_DIR:?run the Setup block first}"; rm -f "$SVCLAB_DIR/kubeconfig"; kept_id=$(<"$SVCLAB_DIR/docker-id"); rm -f "$SVCLAB_DIR/docker-id" && rmdir "$SVCLAB_DIR" && unset SVCLAB_DIR SVCLAB_CLUSTER SVCLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$SVCLAB_DIR/docker-id"; false; }`.

Setup waits up to 30 seconds for the namespace's `default` ServiceAccount. A [controller](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-controller) creates that account shortly after the namespace, and [Pod admission](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-admission-controller) rejects a Pod while the account is missing. If a wait fails, do not start Task 1. Run `svclab get serviceaccount default --request-timeout=5s` to see whether the account is still missing or the API reports an access or connection problem. Then run [Cleanup](#cleanup) in this shell, resolve any access or connection problem, and run Setup again.

`svclab` refuses to run when `SVCLAB_DIR` or `SVCLAB_CLUSTER` is unset, so a new terminal cannot silently fall back to another cluster: Bash prints `SVCLAB_DIR: run the Setup block first` and runs nothing. Cluster-scoped reads such as `svclab get nodes` ignore the namespace but still use this run's kubeconfig and context.

Now create the workload: an nginx Deployment with two replicas and a BusyBox client Pod.

```bash
svclab create deployment web --image=nginx:1.30 --replicas=2
svclab run client --image=busybox:1.36 --restart=Never -- sleep 3600
svclab wait --for=condition=Available deployment/web --timeout=120s
svclab wait --for=condition=Ready pod/client --timeout=120s
```

Expected: `deployment.apps/web created`, `pod/client created`, then `deployment.apps/web condition met` and `pod/client condition met`. `kubectl create deployment` labels the Pods `app=web` and names their container `nginx`, which listens on port 80. If a wait times out, run `svclab get pods` and `svclab describe pod <name>` before continuing; an image pull failure here is an environment problem, not part of the exercise.

### Task 1: Create and Test a ClusterIP Service

Create the basic Service, then test by Service name and EndpointSlices. Before you run the endpoint commands, predict how many backend addresses you expect and why. With two ready replicas you should see two endpoint addresses for the Service port, which proves the selector and readiness path is working before you test more complex exposure types.

```bash
# Create the Service; kubectl expose copies the Deployment's selector app=web.
svclab expose deployment web --port=80
svclab get svc web

# Test connectivity through the Service name.
svclab exec client -- wget -qO- --timeout=2 http://web | grep -o '<title>.*</title>'

# The endpoints, then their conditions.
svclab get endpointslices -l kubernetes.io/service-name=web
svclab describe endpointslices -l kubernetes.io/service-name=web | grep -E 'Addresses|Ready'

# The deprecated v1 Endpoints view, for comparison.
svclab get endpoints web
```

Expected results:

- `service/web exposed`; `get svc` shows `web` of type `ClusterIP` with a `10.96.x.y` address (kind's default Service range is `10.96.0.0/16`) and `PORT(S)` `80/TCP`.
- `wget` prints `<title>Welcome to nginx!</title>`.
- One EndpointSlice named `web-<suffix>` with `ADDRESSTYPE` `IPv4`, `PORTS` `80` and `ENDPOINTS` listing two `10.244.x.y` Pod IPs; `describe` shows each address with `Ready: true`.
- `get endpoints web` first prints `Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice`, then a table with the same two addresses as `<ip>:80`.

<details>
<summary>Solution notes for Task 1</summary>

The Service resolves by name inside the namespace because Kubernetes DNS creates records for Services, and the EndpointSlice lists the ready nginx Pods behind it. The warning comes from the API server, not from kubectl: the v1 Endpoints API has been deprecated since 1.33, and EndpointSlices are where you read endpoints. If the wget command fails while endpoints are populated and ready, check NetworkPolicy, DNS, and the target port path rather than assuming the selector is wrong. If endpoints are empty, compare the Service selector to the pod labels immediately. <!-- exam-version-literal: historical 1.33 -->

</details>

### Task 2: Simulate and Fix a Selector Mismatch

Now break the Service selector on purpose. This is the cleanest way to see why a Service can exist, resolve, and still have nowhere to send traffic. Notice that the pods stay healthy, which is why restarting the Deployment would be the wrong fix. Before you run it, predict whether the client sees a timeout or a refusal.

```bash
# Break the Service.
svclab patch svc web -p '{"spec":{"selector":{"app":"broken"}}}'

# The API view: no endpoints.
svclab get endpointslices -l kubernetes.io/service-name=web

# Traffic through the Service.
svclab_must_fail 'Connection refused' svclab exec client -- wget -qO- --timeout=2 http://web

# Diagnose: the selector against the labels that exist.
svclab get svc web -o jsonpath='{.spec.selector}{"\n"}'
svclab get pods --show-labels
```

Expected results: `service/web patched`; the EndpointSlice now shows `ENDPOINTS` `<unset>`; `wget` fails at once with a connection-refused error (BusyBox prints `can't connect to remote host (...): Connection refused`), because kube-proxy in iptables mode rejects a Service with no endpoints; the selector prints `{"app":"broken"}`; and the `web` Pods carry `app=web` (plus a `pod-template-hash` label), while `client` carries `run=client`. The EndpointSlice controller and kube-proxy react asynchronously, so if `wget` still prints the nginx page, wait a few seconds and repeat it. Each request this exercise expects to fail runs through `svclab_must_fail`, which requires the refusal text named below, so the failure is the normal path and does not end a shell that has `errexit` set; an `UNEXPECTED:` line means the request succeeded where it should have failed, so stop and explain it (here, repeat it after a few seconds first).

Now restore the selector and verify the restore:

```bash
svclab patch svc web -p '{"spec":{"selector":{"app":"web"}}}'
svclab get endpointslices -l kubernetes.io/service-name=web
svclab exec client -- wget -qO- --timeout=2 http://web | grep -o '<title>.*</title>'
```

Expected: `service/web patched`, the EndpointSlice lists the two Pod IPs again, and `wget` prints the nginx title.

<details>
<summary>Solution notes for Task 2</summary>

The empty endpoint list is the key evidence. The Service selector asks for `app=broken`, while the pods are labeled `app=web`, so Kubernetes correctly publishes no endpoints, and the refusal is kube-proxy's answer for a Service with nowhere to send traffic. The fix is to restore the selector to the label that exists on the pods, then verify both endpoint publication and client connectivity. This is the same method you would use for a typo in a production manifest, but with a deliberately simple label.

</details>

### Task 3: Create and Test a NodePort Service

Create a NodePort Service and identify the allocated port and the node address. The inside-cluster test proves the NodePort path reaches kube-proxy and the backend from within the cluster network, but it does not prove that a laptop or external network can reach the same port.

```bash
svclab expose deployment web --type=NodePort --name=web-nodeport --port=80
svclab get svc web-nodeport

# Record the allocated node port and the node's InternalIP.
SVCLAB_NODEPORT=$(svclab get svc web-nodeport -o jsonpath='{.spec.ports[0].nodePort}')
SVCLAB_NODE_IP=$(svclab get node "$SVCLAB_NODE" -o jsonpath='{.status.addresses[?(@.type=="InternalIP")].address}')
printf 'node %s, node port %s\n' "$SVCLAB_NODE_IP" "$SVCLAB_NODEPORT"

# Test from within the cluster, through the node address.
svclab exec client -- wget -qO- --timeout=2 "http://$SVCLAB_NODE_IP:$SVCLAB_NODEPORT" | grep -o '<title>.*</title>'

# The traffic policies this Service defaulted to.
svclab get svc web-nodeport -o jsonpath='ext={.spec.externalTrafficPolicy} int={.spec.internalTrafficPolicy}{"\n"}'
```

Expected results: `service/web-nodeport exposed`; `get svc` shows type `NodePort` and `PORT(S)` `80:<node port>/TCP` with the node port in the default range 30000-32767; the `printf` line shows the node's address on the Docker network kind created and the same node port; `wget` prints the nginx title; and the policy line reads `ext=Cluster int=Cluster`, the defaults. If you also try `curl http://<node ip>:<node port>` from your own machine, whether it answers depends on whether your container runtime routes kind's network to your machine; a timeout there is a route outside Kubernetes, which is the lesson of Part 3, not a Service fault.

<details>
<summary>Solution notes for Task 3</summary>

The Service output shows the allocated node port, and the node object shows the address a client inside the cluster network can reach. kind runs kube-proxy in iptables mode, which serves NodePorts on all of the node's local addresses by default. If the internal pod test succeeds but an external test times out, the likely remaining layer is outside Kubernetes: cloud security rules, host firewall rules, routes, or the lab environment boundary. If both the ClusterIP and the NodePort fail, return to EndpointSlices, selectors and readiness before changing external settings.

</details>

### Task 4: Diagnose a Wrong Target Port

This task creates a Service that selects the correct pods but forwards traffic to the wrong port. That distinction is important because the endpoint list will not be empty. A learner who checks only endpoints might think the Service is healthy, while a learner who tests the target port directly will see the actual mismatch.

```bash
# Create a Service with the wrong targetPort.
cat <<'EOF' | svclab apply -f -
apiVersion: v1
kind: Service
metadata:
  name: wrong-port
spec:
  selector:
    app: web
  ports:
  - port: 80
    targetPort: 8080  # Wrong! nginx listens on 80
EOF

# Test through the Service (should fail).
svclab_must_fail 'Connection refused' svclab exec client -- wget -qO- --timeout=2 http://wrong-port

# Diagnose: endpoints exist, on port 8080.
svclab get endpointslices -l kubernetes.io/service-name=wrong-port

# Test one backend Pod directly on both ports.
SVCLAB_POD_IP=$(svclab get pods -l app=web -o jsonpath='{.items[0].status.podIP}')
svclab exec client -- wget -qO- --timeout=2 "http://$SVCLAB_POD_IP:80" | grep -o '<title>.*</title>'
svclab_must_fail 'Connection refused' svclab exec client -- wget -qO- --timeout=2 "http://$SVCLAB_POD_IP:8080"
```

Expected results: `service/wrong-port created`; `wget` through the Service fails with `Connection refused`; the EndpointSlice lists both `web` Pod IPs with `PORTS` `8080`; the direct test on port 80 prints the nginx title; and the direct test on port 8080 fails with `Connection refused`, because nothing in the Pod listens there. As in Task 2, both expected failures run through `svclab_must_fail`, and an `UNEXPECTED:` line means something answered on port 8080.

Now fix the Service and verify the fix:

```bash
svclab patch svc wrong-port -p '{"spec":{"ports":[{"port":80,"targetPort":80}]}}'
svclab get endpointslices -l kubernetes.io/service-name=wrong-port
svclab exec client -- wget -qO- --timeout=2 http://wrong-port | grep -o '<title>.*</title>'
```

Expected: `service/wrong-port patched`, the EndpointSlice now shows `PORTS` `80`, and `wget` prints the nginx title.

<details>
<summary>Solution notes for Task 4</summary>

The endpoint list confirms the selector and readiness chain is working. The direct pod tests show that nginx responds on port `80` and not on port `8080`, so the Service is forwarding to the wrong destination. The refusal through the Service is the Pod's own answer for a closed port, after kube-proxy translated the ClusterIP. Patching `targetPort` to `80` aligns the Service with the container listener. In a real cluster, you would prefer updating the source manifest and applying it through the normal delivery path after proving the diagnosis.

</details>

### Task 5: Read a Pending LoadBalancer

kind has no load balancer implementation by default, which makes it a clean place to see what a LoadBalancer Service looks like when nothing fulfils it. Before you run the commands, predict what `EXTERNAL-IP` shows and whether the Service is reachable at all.

```bash
svclab expose deployment web --type=LoadBalancer --name=web-lb --port=80
svclab get svc web-lb
svclab get svc web-lb -o jsonpath='class={.spec.loadBalancerClass} status={.status.loadBalancer}{"\n"}'
svclab describe svc web-lb | sed -n '/^Events:/,$p'

# The layers underneath still work: the node port this Service allocated.
SVCLAB_LB_NODEPORT=$(svclab get svc web-lb -o jsonpath='{.spec.ports[0].nodePort}')
svclab exec client -- wget -qO- --timeout=2 "http://$SVCLAB_NODE_IP:$SVCLAB_LB_NODEPORT" | grep -o '<title>.*</title>'
```

Expected results: `service/web-lb exposed`; `get svc` shows type `LoadBalancer`, `EXTERNAL-IP` `<pending>` and `PORT(S)` `80:<node port>/TCP`; the jsonpath line shows an empty class and an empty load balancer status; `describe` shows no events, because no controller has picked up the request; and `wget` through the node port prints the nginx title. Remove the Service when you have read it, and confirm it is gone:

```bash
svclab delete svc web-lb
svclab get svc
```

Expected: `service "web-lb" deleted from service-lab namespace` (kubectl has named the namespace of a deleted object since 1.34), and `get svc` lists only `web`, `web-nodeport` and `wrong-port`. <!-- exam-version-literal: historical 1.34 -->

<details>
<summary>Solution notes for Task 5</summary>

`<pending>` is what kubectl prints for a LoadBalancer Service whose `.status.loadBalancer.ingress` is empty: nothing has provisioned an address and written it back. The ClusterIP and the node port underneath still work, which is the evidence that the application and the Service chain are fine and the missing layer is the load balancer implementation. On a cloud cluster you would read the cloud controller manager's events and logs next; on kind you would install [Cloud Provider KIND](https://kind.sigs.k8s.io/docs/user/loadbalancer/); on bare metal, an implementation such as MetalLB with an address pool.

</details>

### Practice Drills

These drills keep the important motions fast. The `kubectl` forms with placeholders only read, so they suit any cluster. The selector drill changes a Service, so it uses `svclab`. Run that one after Task 5 and before Cleanup. Use them as short repetitions after the main lab rather than as a substitute for the reasoning path. The command is only useful when you know what question it answers.

```bash
# Task: View service configuration
kubectl get svc <service> -o yaml
```

```bash
# Task: List EndpointSlices for a service, then their ready conditions
kubectl get endpointslices -l kubernetes.io/service-name=<service>
kubectl describe endpointslices -l kubernetes.io/service-name=<service>
```

```bash
# Task: Find the NodePort of a service
kubectl get svc <service> -o jsonpath='{.spec.ports[0].nodePort}'
```

```bash
# Task: Read a Service's routing fields
kubectl get svc <service> -o jsonpath='ext={.spec.externalTrafficPolicy} int={.spec.internalTrafficPolicy} dist={.spec.trafficDistribution}{"\n"}'
```

```bash
# Task: Test HTTP to service
kubectl exec <pod> -- wget -qO- --timeout=2 http://<service>
```

```bash
# Task: Update service selector. The new Service selects app=drill-selector, which no Pod has.
svclab create service clusterip drill-selector --tcp=80:80
svclab patch svc drill-selector -p '{"spec":{"selector":{"app":"web"}}}'
svclab get endpointslices -l kubernetes.io/service-name=drill-selector
```

Expect the two Pod addresses that `web` also lists. If you see `<unset>` or no slice, wait a few seconds and repeat the last command. If you run the whole block again, `create` reports that the Service already exists, and the other two commands still work.

```bash
# Task: Verify the Ingress controller behind a class
kubectl get ingressclass
kubectl get ingressclass <class> -o jsonpath='{.spec.controller}{"\n"}'
```

```bash
# Task: Verify kube-proxy status and mode
kubectl -n kube-system get pods -l k8s-app=kube-proxy -o wide
kubectl -n kube-system logs -l k8s-app=kube-proxy --tail=20
```

```bash
# Task: Test Ingress rule
curl -H "Host: <hostname>" http://<ingress-ip>
```

### Card A: A kube-proxy crash on one node breaks ClusterIP for every pod in the cluster.

<details>
<summary>Reveal Card A</summary>

**False.** kube-proxy programs Service rules on each node separately. A crash on one node can affect clients scheduled there, but rules already installed can keep forwarding until they become stale. Compare the same request from client pods on two different nodes instead of assuming every client failed.

</details>

### Card B: externalTrafficPolicy Local forwards NodePort traffic to pods on other nodes.

<details>
<summary>Reveal Card B</summary>

**False.** With `Local`, a node sends external traffic only to endpoints on that same node (ready ones, or serving-and-terminating ones when none is ready). A node with neither does not forward the request to another node, while the `Cluster` policy may forward traffic across nodes.

</details>

### Card C: Empty endpoints mean the targetPort is wrong.

<details>
<summary>Reveal Card C</summary>

**False.** A wrong numeric `targetPort` still leaves endpoints populated, as Task 4 shows; traffic simply reaches a port where nothing listens. Empty endpoints usually point to a selector that matches no pods.

</details>

### Card D: kube-proxy logs are the first check for a selector mismatch.

<details>
<summary>Reveal Card D</summary>

**False.** A selector mismatch shows up in the API as a Service with no endpoints, so compare the Service selector with the pod labels first. Inspect kube-proxy later, when endpoints exist but traffic fails differently depending on the client's node.

</details>

**Success Criteria**: Confirm the Service name, the selector match, the node-port evidence, why a wrong numeric targetPort is not an empty endpoint list, and why a pending LoadBalancer is not an application fault.

- [ ] Created and tested a ClusterIP Service by name and EndpointSlice list, and read the deprecation warning on `kubectl get endpoints`.
- [ ] Identified and fixed a selector mismatch by comparing Service selectors to pod labels, and verified the restore.
- [ ] Created and reasoned through a NodePort Service using node IP and node port evidence.
- [ ] Diagnosed and fixed a wrong `targetPort` while endpoints were still populated.
- [ ] Read a pending LoadBalancer and proved the Service chain underneath it still worked.
- [ ] Explained when to inspect kube-proxy, cloud load balancer events, or Ingress controller logs.

### Cleanup

Remove only what Setup created: this run's kind cluster (which also removes every exercise object) and the run's private directory. The function refuses to run unless this session created the cluster and `SVCLAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `SVCLAB_DIR`, so a directory and a name restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. Otherwise it deletes the cluster by its per-run name with the Docker provider (the same provider Setup used, whatever `KIND_EXPERIMENTAL_PROVIDER` your shell sets) and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's `kubectl` cache directory, the kubeconfig file and the empty directory. It never touches another kind cluster, your usual kubeconfig, or your own `kubectl` cache.

```bash
svclab_cleanup() {
  local clusters daemon recorded extra
  [[ ${SVCLAB_CREATED:-} == true && -n ${SVCLAB_CLUSTER:-} && -d ${SVCLAB_DIR:-} && -n ${SVCLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $SVCLAB_DIR =~ ^/tmp/cka-svclab\.[[:alnum:]]{8}$ ||
    $SVCLAB_CLUSTER != "cka-svclab-$(printf %s "${SVCLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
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
  rm -rf -- "$SVCLAB_DIR/cache" && rm -f -- "$SVCLAB_DIR/kubeconfig" && if ! extra=$(find "$SVCLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $SVCLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$SVCLAB_DIR/docker-id" && rmdir -- "$SVCLAB_DIR" || { printf '%s\n' "$recorded" > "$SVCLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $SVCLAB_CLUSTER and $SVCLAB_DIR."
  unset SVCLAB_CREATED SVCLAB_CLUSTER SVCLAB_DIR SVCLAB_DOCKER_ID SVCLAB_NODE SVCLAB_NODE_IP SVCLAB_NODEPORT \
    SVCLAB_LB_NODEPORT SVCLAB_POD_IP svclab_minor
  unset -f svclab svclab_must_fail
}
if ! svclab_cleanup; then
  echo "svclab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected: kind prints `Deleting cluster "cka-svclab-..."`, then the `Removed kind cluster ...` line. There is no automatic EXIT cleanup: interrupting diagnosis must not silently delete the exercise. If `rmdir` reports that the directory is not empty, you saved other files there; move them out and run the Cleanup block again rather than deleting them. If `kind get clusters` fails, the function keeps the run's directory and variables so you can run it again once kind works. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `: "${SVCLAB_DIR:?run the Setup block first}"; rm -f "$SVCLAB_DIR/kubeconfig" "$SVCLAB_DIR/kubeconfig.lock"` and run the Cleanup block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, recover in a new one with the `SVCLAB_DIR=...`, `SVCLAB_CLUSTER=...` and `SVCLAB_DOCKER_ID=...` lines Setup printed (if you no longer have them, `ls -d /tmp/cka-svclab.*` shows run directories, and each cluster name is `cka-svclab-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `SVCLAB_DOCKER_ID=$(<"$SVCLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone). Set the variables to those values, confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `SVCLAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and it deletes the cluster through the run's own kubeconfig, so kind never touches your usual kubeconfig. Do this only for a run directory and cluster you know this exercise created.

## Learner check

> `kubectl get endpointslices -l kubernetes.io/service-name=my-service`

A ClusterIP Service resolves by DNS but connections time out. EndpointSlices for that Service show two ready backends on port 80, and a client-pod probe to each pod IP on port 80 succeeds. What layer should you inspect next before changing pod labels or restarting the deployment?

---

## Sources

Kubernetes behaviour was checked on 2026-11-29 against the current kubernetes.io pages (which serve the Kubernetes 1.37 documentation), the v1.37.0 source tag and the 1.35 to 1.37 changelogs; kind behaviour against the kind v0.33.0 release notes and documentation. Each entry names what it backs. <!-- exam-version-literal: historical 1.35 1.37 -->

- [Service](https://kubernetes.io/docs/concepts/services-networking/service/) — Service types, `port` and `targetPort`, the NodePort range 30000-32767 and `--service-node-port-range`, `nodePortAddresses` defaults (all local addresses in iptables mode, primary IPs in nftables mode), LoadBalancer status, `allocateLoadBalancerNodePorts`, `loadBalancerClass` (ignored by the default implementation, immutable once set), `ipMode` `VIP` and `Proxy`, `spec.loadBalancerIP` deprecated in v1.24, "External IPs" deprecated since v1.36, "Endpoints (deprecated)" since v1.33 with no dual-stack, no `trafficDistribution` data and truncation above 1000 endpoints (`endpoints.kubernetes.io/over-capacity: truncated`), and the supported `trafficDistribution` values. <!-- exam-version-literal: historical 1.24 1.33 1.36 -->
- [Service API source, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/types.go) and [lifecycle.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/lifecycle.go) — the field comments for `loadBalancerClass`, `allocateLoadBalancerNodePorts`, `internalTrafficPolicy`, `trafficDistribution` (`PreferClose` deprecated in favour of `PreferSameZone`) and `ipMode`; Endpoints deprecated in 1.33 with replacement `discovery.k8s.io/v1` EndpointSlice. The [apiserver deprecation helper](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/deprecation/deprecation.go) builds the warning text `v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice`, and [`pkg/api/service/warnings.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/api/service/warnings.go) the `externalIPs` and `PreferClose` warnings. <!-- exam-version-literal: example 1.37 --> <!-- exam-version-literal: historical 1.33 -->
- [EndpointSlices](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/) — the `ready`, `serving` and `terminating` conditions and Services without selectors. The v1.37.0 [printers](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go) print EndpointSlice addresses without conditions, `<unset>` for an empty list, and `<pending>` as `EXTERNAL-IP` for a LoadBalancer Service with no ingress status. <!-- exam-version-literal: example 1.37 -->
- [Virtual IPs and Service Proxies](https://kubernetes.io/docs/reference/networking/virtual-ips/) — kube-proxy modes; "In Kubernetes 1.37, this is iptables"; ipvs "Deprecated since Kubernetes v1.35", disabled by default from v1.40 and removed in v1.43; internal and external traffic policy (`Local` with no node-local endpoints drops or does not forward); the load balancer health check behaviour; `PreferSameZone`, `PreferSameNode`, fallback, and traffic policies taking precedence over `trafficDistribution`. <!-- exam-version-literal: historical 1.35 1.37 1.40 1.43 -->
- [kube-proxy Linux startup, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-proxy/app/server_linux.go) — the `No kube-proxy mode specified: defaulting to 'iptables'` message naming 1.40, logged and recorded as a `KubeProxyDefaultMode` warning event on the Node; the `Using iptables Proxier` startup line; the ipvs deprecation message. <!-- exam-version-literal: example 1.37 --> <!-- exam-version-literal: historical 1.40 -->
- [kube-proxy iptables proxier, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/iptables/proxier.go), [nftables proxier](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/nftables/proxier.go) and [service health server](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/proxy/healthcheck/service_health.go) — `REJECT` for a Service with no endpoints, `DROP` commented `has no local endpoints` for `Local` policies; the `kube-proxy` nftables table and `<namespace>/<service>/...` chain names; `503` from the health check node port when a node has no local endpoint. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) — kube-proxy warns when started without an explicit mode (#139957); kubeadm sets `mode: iptables` when none is given (#139777). <!-- exam-version-literal: historical 1.37 -->
- [Kubernetes v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) — warnings and deprecation for Service `.spec.externalIPs` (#137293). <!-- exam-version-literal: historical 1.36 -->
- [Kubernetes v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md) — `PreferSameZone` and `PreferSameNode` GA and `PreferClose` deprecated (#134457); ipvs mode deprecated (#134539). <!-- exam-version-literal: historical 1.35 -->
- [Kubernetes v1.34 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.34.md) — `kubectl delete` includes the namespace in its output (#126619); at v1.37.0 [`delete.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/delete/delete.go) prints `deleted from <namespace> namespace` for namespaced objects. <!-- exam-version-literal: historical 1.34 --> <!-- exam-version-literal: example 1.37 -->
- [Using Source IP](https://kubernetes.io/docs/tutorials/services/source-ip/) — NodePort traffic is source-NATed by default; `externalTrafficPolicy: Local` preserves the client address.
- [Debug Services](https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/) — the Service debugging flow with `kubectl get endpointslices -l kubernetes.io/service-name=...`, the kube-proxy log and rule checks.
- [DNS for Services and Pods](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/) — Service DNS names inside and across namespaces, and headless Service records.
- [Service API reference](https://kubernetes.io/docs/reference/kubernetes-api/core/service-v1/) — field names and defaults for `externalTrafficPolicy`, `internalTrafficPolicy` and `healthCheckNodePort`.
- [Cloud Controller Manager](https://kubernetes.io/docs/concepts/architecture/cloud-controller/) — the service controller that provisions cloud load balancers.
- [kind: LoadBalancer](https://kind.sigs.k8s.io/docs/user/loadbalancer/) — kind needs Cloud Provider KIND for LoadBalancer Services; without it they stay pending.
- [Ingress](https://kubernetes.io/docs/concepts/services-networking/ingress/) and the [Ingress API reference](https://kubernetes.io/docs/reference/kubernetes-api/networking/ingress-v1/) — the frozen, generally available Ingress API, the recommendation to use Gateway API, IngressClass, host rules and `pathType`.
- [Ingress NGINX Retirement](https://kubernetes.io/blog/2025/11/11/ingress-nginx-retirement/) — best-effort maintenance of the community controller ended in March 2026, with no further releases afterwards; the same fact and the Contour example agree with [Module 3.4](../../part3-services-networking/module-3.4-ingress/), which installs Project Contour and names its `projectcontour` namespace and component labels.
- [Network Policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/) — policy as one of the layers between a client and a Service backend.
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` digest used by the lab (also in `docs/pins/kubernetes.yaml`); [kind configuration](https://kind.sigs.k8s.io/docs/user/configuration/#kube-proxy-mode) — "By default iptables is used"; the v0.33.0 defaults in [`pkg/apis/config/v1alpha4/default.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/apis/config/v1alpha4/default.go) set the Pod subnet `10.244.0.0/16`, the Service subnet `10.96.0.0/16` and kube-proxy mode iptables.
- [Version Skew Policy: kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl is supported within one minor version of `kube-apiserver`, so 1.36 to 1.38 for the 1.37 lab cluster. <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- [kubectl Quick Reference](https://kubernetes.io/docs/reference/kubectl/quick-reference/) — `get`, `describe`, `patch`, `expose` and JSONPath forms used in the drills.

## Next Module

Continue to [Module 5.7: Logging & Monitoring](../module-5.7-logging-monitoring/) to learn how logs and metrics sharpen troubleshooting once the traffic path is understood.
