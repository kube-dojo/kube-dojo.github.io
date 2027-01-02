---
title: "Module 1.1: Network Policies Deep Dive"
slug: k8s/cks/part1-cluster-setup/module-1.1-network-policies
sidebar:
  order: 1
revision_pending: false
lab:
  id: cks-1.1-network-policies
  url: https://killercoda.com/kubedojo/scenario/cks-1.1-network-policies
  duration: "35 min"
  difficulty: advanced
  environment: kubernetes
---

> **Complexity**: `[MEDIUM]` - Core CKS skill
>
> **Time to Complete**: 45-50 minutes
>
> **Prerequisites**: CKA networking knowledge, basic NetworkPolicy experience
>
> **Exam environment**: The CKS exam environment runs Kubernetes {{exam-version cks}}. Every Kubernetes reference on this page is verified against Kubernetes 1.37 documentation and the `v1.37.0` source tag. The hands-on exercise runs on a pinned Kubernetes 1.37 kind node image. <!-- exam-version-literal: example 1.37 -->

---

## What You'll Be Able to Do

After completing this module, you will be able to:

1. **Design** and **implement** ingress and egress NetworkPolicies that enforce least-privilege Pod communication for microservices in a Kubernetes {{exam-version cks}} cluster.
2. **Diagnose** and **debug** connectivity failures caused by missing, overlapping, or overly restrictive policies.
3. **Evaluate** default-deny architectures and selectively allow required traffic flows while maintaining strict zero-trust security postures.
4. **Audit** existing NetworkPolicies to identify security gaps that permit lateral movement and remediate them effectively.

---

## Why This Module Matters

Picture a three-tier application where `web` calls `api`, and `api` calls `db`. If an attacker compromises the `web` Pod, can they skip `api` and connect straight to `db`? Seeing `HTTP 200` from `web` to `api` tells you nothing about that shortcut. You have to test both the allowed path and the forbidden one.

In Kubernetes {{exam-version cks}}, the native `NetworkPolicy` API declares which IP and port connections Pods may accept or initiate ([Network Policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/)). A policy-capable network plugin enforces those rules on the data plane. NetworkPolicy does not replace application authentication, authorization, or encryption in transit: keep workload identity and TLS in place even on allowed paths (see [Pod-to-Pod Encryption](/k8s/cks/part4-microservice-vulnerabilities/module-4.5-pod-to-pod-encryption/) and [Node Metadata Protection](/k8s/cks/part1-cluster-setup/module-1.4-node-metadata/)).

---

## How Kubernetes Networking Defaults Work

By default, Kubernetes places no NetworkPolicy restrictions on Pod traffic. Every Pod is **non-isolated** for both incoming (`Ingress`) and outgoing (`Egress`) connections ([The two sorts of pod isolation](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#the-two-sorts-of-pod-isolation)). Any Pod that can resolve a destination and route to a listening socket can attempt a connection unless a network policy, service mesh, host firewall, or application control intervenes.

```mermaid
flowchart TD
    subgraph Cluster["DEFAULT KUBERNETES NETWORKING (Without NetworkPolicies)"]
        W["Web Pod"] <--> A["API Pod"]
        A <--> D["DB Pod"]
        W <--> D
        Att["Attacker Pod"] <--> Any["Any Pod"]
        Any <--> Sec["Secrets Pod"]
        Att <--> Sec
        W <--> Att
    end

    classDef danger fill:#ffcccc,stroke:#cc0000,stroke-width:2px,color:#000;
    class Att danger;

    note1["No policy limits peer selection"]
    note2["Web can reach DB directly"]
    note3["No network segmentation"]

    Att -.- note1
    Att -.- note2
    Att -.- note3
```

A namespace is an administrative boundary for object names and RBAC, not a packet filter ([Namespaces](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/)). A Service such as `db.production.svc.cluster.local` is reachable from other namespaces unless a policy isolates its backing Pods.

Five rules govern how Kubernetes evaluates every Pod-to-Pod connection ([Network Policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#the-two-sorts-of-pod-isolation)):

1. **Ingress and egress isolation are independent.** A Pod is isolated for `Ingress` only when at least one `NetworkPolicy` selects it and includes `Ingress` in `policyTypes`; the same holds separately for `Egress`. An ingress default-deny policy leaves outbound traffic unrestricted.
2. **Both ends must allow a connection.** For Pod A to initiate a connection to Pod B, Pod A's egress policies (if isolated for egress) **and** Pod B's ingress policies (if isolated for ingress) must both permit it.
3. **Policies are additive (union, never subtract).** Native `NetworkPolicy` has no `Deny` rule and no rule priority. When several policies select the same Pod in the same direction, allowed traffic is the union of all matching rules. You restrict traffic by isolating first, then adding back only approved paths.
4. **Built-in traffic exceptions always apply.** Replies to an allowed connection are implicitly permitted without a reverse rule. Traffic between a Pod and its own host node is always allowed (covering the local node itself, not other Pods on that node). Containers inside the same Pod share one network namespace and can always communicate over `127.0.0.1`.
5. **Convergence, existing connections, and `hostNetwork` are plugin-defined.** `kubectl apply` returns once `kube-apiserver` stores the object in `etcd`, before every node's CNI agent finishes updating dataplane rules. Whether a new policy closes an already-open TCP connection depends on the CNI ([NetworkPolicy's impact on existing connections](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#networkpolicy-s-impact-on-existing-connections)), so always test with fresh connections. Handling of `hostNetwork` Pods is also CNI-defined; most plugins treat them like node traffic and ignore them in `podSelector` and `namespaceSelector` ([NetworkPolicy and hostNetwork pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#networkpolicy-and-hostnetwork-pods)).

> **Pause and predict:** A namespace holds `web`, `api`, and `db` Pods, and you apply only an ingress default-deny policy to all Pods. If an attacker compromises `web`, which traffic is blocked and which remains open?

<details>
<summary>Check your prediction</summary>

Inbound connections to `web`, `api`, and `db` are blocked because all three Pods are isolated for `Ingress` with no allow rules, so `web` cannot reach `api` or `db` inside this namespace. However, `web` is **not** isolated for `Egress`, so it can still open outbound connections to unisolated namespaces, external hosts, or cloud metadata endpoints. Stopping exfiltration and cross-namespace probing requires egress isolation too.

</details>

---

## Anatomy of a NetworkPolicy

A `NetworkPolicy` lives in `networking.k8s.io/v1` and is **namespace-scoped** ([NetworkPolicy v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/policy-resources/network-policy-v1/)). Its `spec.podSelector` matches only Pods in its own namespace, while `from` and `to` rules can reach across namespaces via `namespaceSelector`.

Native NetworkPolicies filter strictly at **OSI layers 3 and 4** (IPs, CIDRs, protocols, and ports). They cannot inspect HTTP paths, headers, JWT claims, gRPC methods, DNS hostnames (FQDNs), or TLS ([What you can't do with network policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#what-you-can-t-do-with-network-policies-at-least-not-yet)). For L7 authorization, FQDN egress, or cluster-wide admin rules, combine native policies with a gateway, service mesh, or CNI policy CRDs.

Enforcement is implemented by the **Container Network Interface (CNI) plugin**—such as Calico, Cilium, Antrea, or `kindnet` in `kind` `v0.33.0`—not by `kube-apiserver` or `kube-proxy` ([Network Plugins](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/)). Without a policy-enforcing CNI, `kubectl apply` succeeds silently while packets keep flowing.

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: example
  namespace: default
spec:
  # WHO this policy protects (local namespace only)
  podSelector:
    matchLabels:
      app: web

  # WHICH directions become isolated
  policyTypes:
  - Ingress
  - Egress

  # WHO may initiate connections IN to selected Pods
  ingress:
  - from:
    - podSelector:
        matchLabels:
          app: frontend
    ports:
    - protocol: TCP
      port: 80

  # WHERE selected Pods may initiate connections OUT to
  egress:
  - to:
    - podSelector:
        matchLabels:
          app: database
    ports:
    - protocol: TCP
      port: 5432
```

Read every manifest with four separate questions. Reversing `spec.podSelector` (protected target) and `ingress.from` (allowed caller) yields valid YAML that protects the wrong workload.

```mermaid
graph TD
    NP["NetworkPolicy Mental Model"] --> PS["podSelector:<br/>WHO does this policy apply to?<br/>(Empty {} = all Pods in namespace)"]
    NP --> PT["policyTypes:<br/>WHAT directions to isolate?<br/>Ingress, Egress, or both"]
    NP --> IF["ingress.from:<br/>WHO can send traffic TO selected Pods?"]
    NP --> ET["egress.to:<br/>WHERE can selected Pods send traffic?"]
    NP --> P["ports:<br/>WHICH ports and protocols?<br/>(Omit = all ports; default protocol = TCP)"]

    NP -.-> Crit["Isolated direction with no rules?<br/>This policy contributes zero allows."]

    style Crit fill:#ffcccc,stroke:#ff0000,stroke-width:2px,color:#000
```

Four API rules in the Kubernetes `v1.37.0` source prevent common bugs ([`defaults.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/networking/v1/defaults.go), [`validation.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/networking/validation/validation.go)):

- **Always declare `policyTypes` explicitly.** If `spec.policyTypes` is omitted, `kube-apiserver` always sets `["Ingress"]` and appends `"Egress"` **only** when `spec.egress` is non-empty (`SetDefaults_NetworkPolicy`). Writing `egress: []` without `policyTypes: [Egress]` silently isolates **ingress** instead of egress.
- **Distinguish `[]` from `[{}]`.** With `Ingress` in `policyTypes`, omitting `ingress` or writing `ingress: []` contributes no allows. In contrast, `ingress: [{}]` contains one empty rule permitting **all** sources on **all** ports—and no stricter policy can override it. The same holds for `egress: [{}]`.
- **Check protocols and port ranges.** Omitting `ports` allows every port. An omitted `protocol` defaults to `TCP` (`SetDefaults_NetworkPolicyPort`); valid values are `TCP`, `UDP`, and `SCTP` (if supported by the CNI). Port ranges use `endPort` (stable since Kubernetes v1.25; requires numeric `port`, `endPort >= port`, and CNI support—unsupported CNIs enforce only the single `port`) ([Targeting a range of ports](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#targeting-a-range-of-ports)). <!-- exam-version-literal: historical 1.25 -->
- **Know `NetworkPolicyPeer` validation.** Every `from` or `to` peer must specify at least one selector (`podSelector`, `namespaceSelector`, or `ipBlock`). You cannot combine `ipBlock` with `podSelector` or `namespaceSelector` in the same peer (`ValidateNetworkPolicyPeer`), and every CIDR in `ipBlock.except` must be a strict subset of `ipBlock.cidr` (`ValidateIPBlock`).

> **Pause and predict:** Policy A selects `app: api` for `Ingress` and allows only `app: frontend` on TCP 8080. Policy B also selects `app: api` for `Ingress` and allows `namespaceSelector: {}` with no `ports` field. Who can reach `app: api`?

<details>
<summary>Check your prediction</summary>

Every Pod in every namespace on every port. Native policies are additive, so Policy A and Policy B union together and admit everything Policy B allows.

</details>

---

## Core Policy Patterns

Roll out policies incrementally: confirm a working baseline first, isolate one direction, then open one required path at a time. The manifests below are standalone reference designs.

### Pattern 1: Default Deny Baselines

An empty `podSelector: {}` selects every Pod in `metadata.namespace`, giving new workloads a safe baseline ([Default policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#default-policies)).

> **Warning:** Applying a default-deny ingress or egress policy to a live namespace without first mapping required dependencies (including cluster DNS, probes, and backend ports) drops live traffic and can cause outages or failed writes. Always test in a staging or disposable namespace first.

```yaml
# Deny all ingress to every Pod in the namespace
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-ingress
  namespace: secure
spec:
  podSelector: {}
  policyTypes:
  - Ingress
---
# Deny all egress from every Pod in the namespace
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-egress
  namespace: secure
spec:
  podSelector: {}
  policyTypes:
  - Egress
---
# Deny BOTH ingress and egress (strictest starting baseline)
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-all
  namespace: secure
spec:
  podSelector: {}
  policyTypes:
  - Ingress
  - Egress
```

### Pattern 2: Same-Namespace Pod-to-Pod and Chained Tiers

Add one small policy per dependency, putting the **protected destination** in `spec.podSelector`, the **approved caller** in `ingress.from.podSelector`, and the exact port in `ports`. In a three-tier app (`web` -> `api` -> `db`), chain one policy per hop so a compromised `web` Pod cannot jump directly to `db`. For a database that never initiates outbound connections, pair ingress rules with `egress: []`:

```yaml
# Allow only API Pods to reach DB Pods on TCP 5432, and deny DB-initiated egress
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: db-isolation
  namespace: production
spec:
  podSelector:
    matchLabels:
      tier: db
  policyTypes:
  - Ingress
  - Egress
  ingress:
  - from:
    - podSelector:
        matchLabels:
          tier: api
    ports:
    - protocol: TCP
      port: 5432
  egress: []  # Replies on allowed connections pass; new outbound connections are blocked
```

A bare `podSelector` under `from` or `to` matches Pods **only in the policy's own namespace** ([Behavior of `to` and `from` selectors](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#behavior-of-to-and-from-selectors)). If `api` moves to another namespace, the manifest remains valid YAML but stops matching until you add a `namespaceSelector` in the same peer entry.

### Pattern 3: Cross-Namespace Selectors — OR vs AND

Since Kubernetes v1.22 (GA), the control plane stamps every Namespace with the immutable label `kubernetes.io/metadata.name` equal to its name ([Automatic labelling](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/#automatic-labelling)). <!-- exam-version-literal: historical 1.22 --> Use `kubernetes.io/metadata.name` instead of custom labels like `name: monitoring`, which can be missing or shared across namespaces.

When combining `namespaceSelector` and `podSelector`, YAML hyphen placement decides **OR** versus **AND** ([Behavior of `to` and `from` selectors](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#behavior-of-to-and-from-selectors)):

```yaml
# OR logic (TWO list items):
# Matches ANY Pod in namespace env=prod, OR any role=frontend Pod in THIS policy's namespace
ingress:
- from:
  - namespaceSelector:
      matchLabels:
        env: prod
  - podSelector:
      matchLabels:
        role: frontend
---
# AND logic (ONE list item):
# Matches ONLY role=frontend Pods inside namespaces labeled env=prod
ingress:
- from:
  - namespaceSelector:
      matchLabels:
        env: prod
    podSelector:
      matchLabels:
        role: frontend
```

```mermaid
graph TD
    subgraph "OR Logic (Two list items)"
        From1["from:"] --> Item1["- namespaceSelector: ..."]
        From1 --> Item2["- podSelector: ..."]
        Item1 -.-> Match1["Match EITHER"]
        Item2 -.-> Match1
    end

    subgraph "AND Logic (Same item)"
        From2["from:"] --> Item3["- namespaceSelector: ...<br/>  podSelector: ..."]
        Item3 -.-> Match2["Both MUST match"]
    end

    style Match1 fill:#ffcccc,stroke:#cc0000,color:#111
    style Match2 fill:#ccffcc,stroke:#00cc00,color:#111
```

Test with a counterexample: a `role: frontend` Pod in the policy's own namespace labeled `env: test`. The OR rule admits it via the separate `podSelector`; the AND rule rejects it because its namespace fails `env: prod`. Likewise, using only `namespaceSelector` (for example, `kubernetes.io/metadata.name: ingress-nginx`) permits **every** Pod in that namespace on the listed port—add the controller's verified `podSelector` to the same peer entry when only controller Pods should connect.

> **Pause and predict:** You apply default-deny ingress to `production`, plus an allow rule intended for `app: frontend` to reach `app: api`. An unlabeled Pod `debug` in `production` can still reach `app: api`. What two policy mistakes could cause this?

<details>
<summary>Check your prediction</summary>

First, another policy in `production` may select `app: api` (or `{}`) with a broad rule (such as `namespaceSelector: {}` or `ingress: [{}]`), reopening access via additive union. Second, the allow rule may split `namespaceSelector` and `podSelector` into two `-` items (OR logic), letting the `namespaceSelector` item match `production` even without `app: frontend`.

</details>

### Pattern 4: Allowing DNS Under Egress Isolation

Hostname connections (`db.production.svc.cluster.local` or external URLs) resolve DNS **before** opening TCP. An egress policy that allows TCP 5432 to `db` without DNS looks like a database outage when name resolution failed first ([DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/)).

Allow **both UDP and TCP port 53** (UDP for standard queries, TCP for large answers and fallback) to the verified DNS Pods in `kube-system` using AND logic:

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-dns
  namespace: production
spec:
  podSelector: {}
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

Check `/etc/resolv.conf` inside a client Pod, the DNS Service, its EndpointSlices, and the DNS Pod labels before reusing this manifest—NodeLocal DNSCache or another cluster distribution can change the path. Never widen `namespaceSelector` to `{}` here, or any Pod in any namespace labeled `k8s-app: kube-dns` becomes an allowed port-53 destination.

### Pattern 5: External CIDRs (`ipBlock`) and Metadata Exclusion

Use `ipBlock` for stable cluster-external ranges—never for ephemeral Pod IPs ([NetworkPolicy resource](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/#networkpolicy-resource)). You can exclude subnets inside `cidr` with `except`, such as blocking the cloud IPv4 metadata endpoint (`169.254.169.254/32`) ([EC2 Instance Metadata](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-instance-metadata.html), [GKE Network Policies](https://cloud.google.com/kubernetes-engine/docs/how-to/network-policy)):

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: block-metadata
  namespace: default
spec:
  podSelector: {}
  policyTypes:
  - Egress
  egress:
  - to:
    - ipBlock:
        cidr: 0.0.0.0/0
        except:
        - 169.254.169.254/32
```

Remember four `ipBlock` limits:

1. **NAT and proxies rewrite addresses.** The CNI matches the IP it observes, not `X-Forwarded-For` or the pre-NAT source.
2. **`except` applies only to that single `ipBlock`.** A second policy allowing `0.0.0.0/0` (or the own-node exception when metadata is served on the host) can still permit traffic.
3. **`0.0.0.0/0` remains broad** and does not cover IPv6 metadata endpoints (such as `fd00:ec2::254/128`).
4. **Pair NetworkPolicy with cloud controls** such as IMDSv2 hop limits or GKE Workload Identity (see [Module 1.4: Node Metadata Protection](/k8s/cks/part1-cluster-setup/module-1.4-node-metadata/)).

---

## Auditing and Debugging NetworkPolicies

### Choosing the Right Selector

| Traffic Path | Prefer | Watch For |
| --- | --- | --- |
| Same-namespace Pod to Pod | `podSelector` | Target vs caller swap; explicit ports |
| Cross-namespace service or controller | `namespaceSelector` + `podSelector` (same `-` item) | Two `-` items turn AND into OR |
| External fixed CIDR or metadata block | `ipBlock` (`cidr` + `except`) | NAT/proxy rewrites; cannot mix with label selectors in one peer |
| Egress lockdown | Default-deny `Egress` + explicit DNS and backend allows | UDP and TCP 53 to verified DNS Pod labels |

### Auditing Existing Policies

Never trust a policy's name—`deny-all` may select only one label, while an old debug rule may open everything.

1. **Inventory everything together.** List Pods (`--show-labels`), Services, EndpointSlices, namespaces (`--show-labels`), and **all** NetworkPolicies in the namespace, then union every policy that selects each Pod per direction.
2. **Check label governance.** A selector is only as strong as the RBAC and admission rules controlling who can edit those Pod or Namespace labels.
3. **Run both positive and negative probes.** A passing `web -> api` request proves the app works; only a failing `web -> db` request proves isolation holds.
4. **Write a short reachability statement** listing every allowed path and denied threat-model path, and confirm the live cluster matches every sentence.

### Diagnostic Order When Traffic Fails

Debug in one consistent order instead of editing YAML blindly ([Debug Services](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/)):

1. **Confirm CNI enforcement.** Check cluster config rather than only `kube-system`—Calico commonly runs in `calico-system` ([Calico component logs](https://docs.tigera.io/calico/latest/operations/troubleshoot/component-logs)). A running CNI Pod is not proof of enforcement; verify with a before-and-after probe.
2. **Check labels, Services, and EndpointSlices.** Confirm target Pod labels match `spec.podSelector` and the destination Service's EndpointSlices list ready listeners. DNS resolves Service names, not bare Pod names.
3. **Separate DNS from TCP reachability.** Run `nslookup` on the Service FQDN first; if DNS fails, check egress port 53 before touching ingress rules.
4. **Inspect both ends across all matching policies.** Check source egress and destination ingress together. Native Kubernetes has no standardized verdict log, so treat CNI flow tools (such as Hubble or Calico logs) as supporting evidence alongside the API objects and live probes.

### Common Mistakes

| Mistake | Symptom | Fix |
| --- | --- | --- |
| Omitting `policyTypes` on `egress: []` | Defaults to `Ingress` only; egress stays open and ingress breaks | Always set `policyTypes` explicitly |
| Reversing `spec.podSelector` and `ingress.from` | Intended traffic stays blocked despite existing policy | Put destination in `spec.podSelector`, caller in `from` |
| Splitting `namespaceSelector` and `podSelector` across two `-` items | Unauthorized Pods in the namespace or local namespace get through | Remove the second `-` so both sit in one peer entry |
| Matching a custom `name:` label on namespaces | Cross-namespace rule matches nothing or wrong namespaces | Use immutable `kubernetes.io/metadata.name` |
| Forgetting DNS when isolating egress | Hostname calls fail before TCP starts | Allow UDP and TCP 53 to verified DNS Pods |
| Reading only the newest policy | Blocked traffic still passes via an older broad policy | Union **all** NetworkPolicies selecting the Pod in that direction |

---

## Quiz

<details>
<summary>Question 1: Your <code>production</code> namespace has a <code>default-deny-ingress</code> policy, yet the API Pod still receives traffic from Pods in <code>kube-system</code>. What do you check first?</summary>

List every `NetworkPolicy` in `production` and find all policies selecting the API Pod for `Ingress`. Because policies are additive, a second policy allowing `kube-system` (or `namespaceSelector: {}`) reopens the path despite `default-deny-ingress`. If no policy explains it, verify CNI enforcement and check whether the source is the Pod's local node or a `hostNetwork` Pod.

</details>

<details>
<summary>Question 2: You allow the <code>monitoring</code> namespace to scrape metrics using <code>namespaceSelector: {matchLabels: {name: monitoring}}</code>, but Prometheus times out. What should you check?</summary>

The `monitoring` namespace may lack a custom `name: monitoring` label. Switch to the control-plane label `kubernetes.io/metadata.name: monitoring`, then verify `spec.podSelector`, the metrics port, and Prometheus's egress policy.

</details>

<details>
<summary>Question 3: An unlabeled Pod in <code>production</code> can still reach the database even though you intended to allow only <code>app: api</code> Pods from namespaces labeled <code>env: prod</code>. Which YAML bug do you suspect?</summary>

Two `-` list items under `ingress.from` turned AND into OR: the standalone `namespaceSelector` item matched `production` (labeled `env: prod`), admitting any Pod in it regardless of `podSelector`. Put both selectors in one `-` item, and verify `spec.podSelector` targets the database Pods.

</details>

<details>
<summary>Question 4: After applying default-deny egress plus an allow rule for an external API's CIDR on TCP 443, the app connects to the raw IP but fails on <code>api.example.com</code>. What is missing?</summary>

DNS egress. Hostnames need a DNS lookup before TCP 443 opens. Allow UDP and TCP port 53 to your cluster's verified DNS Pods, then test `nslookup` and HTTPS separately.

</details>

<details>
<summary>Question 5: You apply <code>policyTypes: [Egress]</code> and <code>egress: []</code> to database Pods. Does this block two containers inside the same database Pod from talking over <code>127.0.0.1</code>?</summary>

No. Containers in the same Pod share one network namespace and communicate over `127.0.0.1`. NetworkPolicy applies across the Pod boundary, while replies to allowed ingress connections, local-node traffic, and other matching policies' allows still pass.

</details>

<details>
<summary>Question 6: A policy allows <code>10.0.0.0/8</code> except <code>10.0.1.0/24</code>, yet requests from a client in <code>10.0.1.0/24</code> still reach the application. What path detail explains this?</summary>

A proxy, ingress controller, load balancer, or SNAT gateway rewrote the source IP before the packet reached the CNI. `ipBlock` matches the IP observed at enforcement, not HTTP headers such as `X-Forwarded-For`. Enforce client-subnet controls where the original IP is still visible.

</details>

---

## Hands-On Exercise

This exercise runs in a disposable single-node [kind](https://kind.sigs.k8s.io/) cluster (`kubedojo-cks11`) pinned to Kubernetes 1.37 ([kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)). You need `kind` `v0.33.0`, `kubectl` within one minor version of `1.37` (`1.36`–`1.38`, per the [Version Skew Policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl)), and a running Docker daemon. `kind`'s built-in `kindnet` CNI enforces `NetworkPolicy`, and every Pod runs `nginx:1.30-alpine`, which serves HTTP on port 80 and includes `wget` and `nslookup`. <!-- exam-version-literal: example 1.37 -->

Because policy updates reach the CNI asynchronously after `kubectl apply` returns, if a Check shows the previous behavior right away, wait a few seconds and re-run it.

### Setup

```bash
kind get clusters            # kubedojo-cks11 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-cks11.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-cks11 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

In another terminal, run the export line first.

`kubectl get nodes` should list `kubedojo-cks11-control-plane` in `Ready` state running `v1.37.0`.

---

### Task 1: Build the Workloads and Verify Default Open Traffic

**Goal:** Create namespaces `exercise` and `ops`, deploy `web` (`tier=web`), `api` (`tier=api`), and `db` (`tier=db`) in `exercise`, deploy `scanner` (`role=scanner`) and `intruder` (`role=other`) in `ops`, expose `api`, `db`, and `scanner` on port 80, and verify that `web` can reach both `api` and `db` before any policy exists.

<details>
<summary>Hint</summary>

Use `kubectl create namespace`, `kubectl run ... --image=nginx:1.30-alpine --labels=...` (with `--expose --port=80` on `api`, `db`, and `scanner`), and `kubectl wait --for=condition=Ready pod --all --timeout=180s`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create namespace exercise && kubectl create namespace ops
kubectl -n exercise run web --image=nginx:1.30-alpine --labels=tier=web
kubectl -n exercise run api --image=nginx:1.30-alpine --labels=tier=api --expose --port=80
kubectl -n exercise run db --image=nginx:1.30-alpine --labels=tier=db --expose --port=80
kubectl -n ops run scanner --image=nginx:1.30-alpine --labels=role=scanner --expose --port=80
kubectl -n ops run intruder --image=nginx:1.30-alpine --labels=role=other
kubectl -n exercise wait --for=condition=Ready pod --all --timeout=180s && kubectl -n ops wait --for=condition=Ready pod --all --timeout=180s
```

</details>

**Check:**

```bash
kubectl -n exercise get pods,endpointslices -L tier
kubectl -n exercise exec web -- wget -T 3 -O /dev/null http://api/
kubectl -n exercise exec web -- wget -T 3 -O /dev/null http://db/
```

You should see `web`, `api`, and `db` `1/1 Running` with `tier` labels, ready EndpointSlices for `api` and `db`, and both `wget` commands printing `saved`. If any Pod is not `Running` or `wget` fails before any policy exists, fix the Pod or Service before continuing.

---

### Task 2: Isolate Ingress with Default Deny

**Goal:** Apply a `NetworkPolicy` named `default-deny-ingress` in `exercise` that selects all Pods in `exercise` and isolates `Ingress` with no allow rules.

<details>
<summary>Hint</summary>

Use `podSelector: {}` and `policyTypes: [Ingress]` with no `ingress` rules.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n exercise apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: default-deny-ingress}
spec:
  podSelector: {}
  policyTypes: [Ingress]
EOF
```

</details>

**Check:**

```bash
kubectl -n exercise exec web -- wget -T 3 -O /dev/null http://api/
kubectl -n exercise exec api -- wget -T 3 -O /dev/null http://db/
```

Both commands should resolve the Service IP (`Connecting to ...`) and fail with `wget: download timed out`. If either still prints `saved`, confirm `default-deny-ingress` is in `exercise` with `podSelector: {}` and `policyTypes: [Ingress]`.

---

### Task 3: Allow Only `web` to `api` and `api` to `db`

**Goal:** Create `allow-web-to-api` (protecting `tier=api`, allowing `tier=web` on TCP 80) and `allow-api-to-db` (protecting `tier=db`, allowing `tier=api` on TCP 80) in `exercise`, keeping `web` blocked from `db`.

<details>
<summary>Hint</summary>

Put the destination tier in `spec.podSelector` and the caller tier in `ingress[0].from[0].podSelector`, limiting `ports` to TCP 80.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n exercise apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: allow-web-to-api}
spec:
  podSelector: {matchLabels: {tier: api}}
  policyTypes: [Ingress]
  ingress:
  - from: [{podSelector: {matchLabels: {tier: web}}}]
    ports: [{protocol: TCP, port: 80}]
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: allow-api-to-db}
spec:
  podSelector: {matchLabels: {tier: db}}
  policyTypes: [Ingress]
  ingress:
  - from: [{podSelector: {matchLabels: {tier: api}}}]
    ports: [{protocol: TCP, port: 80}]
EOF
```

</details>

**Check:**

```bash
kubectl -n exercise exec web -- wget -T 3 -O /dev/null http://api/
kubectl -n exercise exec api -- wget -T 3 -O /dev/null http://db/
kubectl -n exercise exec web -- wget -T 3 -O /dev/null http://db/
```

The first two commands should print `saved`, and the third (`web` to `db`) should resolve `db` and fail with `wget: download timed out`. If `web` reaches `db` or fails to reach `api`, check `spec.podSelector` versus `from` in both policies.

---

### Task 4: Restrict `web` Egress While Keeping DNS and `api` Working

**Goal:** Apply an egress policy named `web-egress` in `exercise` selecting `tier=web` that permits only cluster DNS (UDP and TCP 53 to `kube-system` Pods labeled `k8s-app=kube-dns`) and `tier=api` on TCP 80, blocking `web` from reaching unisolated workloads such as `scanner.ops`.

<details>
<summary>Hint</summary>

Set `policyTypes: [Egress]` with two `egress` entries: one combining `namespaceSelector` (`kubernetes.io/metadata.name: kube-system`) and `podSelector` (`k8s-app: kube-dns`) in a single `to` item on UDP/TCP 53, and one allowing `tier: api` on TCP 80.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n exercise apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: web-egress}
spec:
  podSelector: {matchLabels: {tier: web}}
  policyTypes: [Egress]
  egress:
  - to:
    - namespaceSelector: {matchLabels: {kubernetes.io/metadata.name: kube-system}}
      podSelector: {matchLabels: {k8s-app: kube-dns}}
    ports: [{protocol: UDP, port: 53}, {protocol: TCP, port: 53}]
  - to: [{podSelector: {matchLabels: {tier: api}}}]
    ports: [{protocol: TCP, port: 80}]
EOF
```

</details>

**Check:**

```bash
kubectl -n exercise exec web -- nslookup api.exercise.svc.cluster.local
kubectl -n exercise exec web -- wget -T 3 -O /dev/null http://api/
kubectl -n exercise exec web -- wget -T 3 -O /dev/null http://scanner.ops.svc.cluster.local/
```

`nslookup` should return the `api` Service IP, `web` to `api` should print `saved`, and `web` to `scanner.ops` should resolve the address and fail with `wget: download timed out` even though `ops` has no ingress policy. If `nslookup` times out, verify both `kube-system` and `k8s-app: kube-dns` sit in one `to` entry with UDP and TCP 53.

---

### Task 5: Allow Only `ops/scanner` Cross-Namespace Access to `db`

**Goal:** Apply `allow-ops-db` in `exercise` protecting `tier=db` so **only** Pods labeled `role=scanner` inside namespace `ops` can reach `db` on TCP 80, keeping `ops/intruder` (`role=other`) blocked.

<details>
<summary>Hint</summary>

Use `kubernetes.io/metadata.name: ops` and `podSelector: {matchLabels: {role: scanner}}` under a **single** `-` entry in `ingress[0].from` (AND logic, not two `-` items).

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n exercise apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: allow-ops-db}
spec:
  podSelector: {matchLabels: {tier: db}}
  policyTypes: [Ingress]
  ingress:
  - from:
    - namespaceSelector: {matchLabels: {kubernetes.io/metadata.name: ops}}
      podSelector: {matchLabels: {role: scanner}}
    ports: [{protocol: TCP, port: 80}]
EOF
```

</details>

**Check:**

```bash
kubectl -n ops exec scanner -- wget -T 3 -O /dev/null http://db.exercise.svc.cluster.local/
kubectl -n ops exec intruder -- wget -T 3 -O /dev/null http://db.exercise.svc.cluster.local/
```

`scanner` should print `saved`, and `intruder` should resolve `db.exercise.svc.cluster.local` and fail with `wget: download timed out`. If `intruder` connects, inspect `allow-ops-db` for a stray second `-` that turned AND into OR.

---

### Challenge: Audit and Close an Additive Lateral-Movement Leak

Inject a realistic outage-leftover policy in `exercise` that opens `db` via an empty ingress rule (`ingress: [{}]`):

```bash
kubectl -n exercise apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: temp-debug-allow}
spec:
  podSelector: {matchLabels: {tier: db}}
  policyTypes: [Ingress]
  ingress: [{}]
EOF
```

Because native policies are additive, `ops/intruder` can now reach `db.exercise` even though `default-deny-ingress`, `allow-api-to-db`, and `allow-ops-db` are unchanged (meanwhile `web` is still stopped by `web-egress`, showing why egress isolation adds defense in depth).

**Goal:** Audit the NetworkPolicies in `exercise`, identify which policy opened `db` to every source, remove it, and verify that `ops/scanner` still reaches `db.exercise` while `ops/intruder` is blocked again.

<details>
<summary>Hint</summary>

Run `kubectl -n exercise get networkpolicies` and `kubectl -n exercise describe networkpolicy` on every policy selecting `tier=db` to spot the allow-all rule, then delete that policy.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n exercise get networkpolicies
kubectl -n exercise describe networkpolicy temp-debug-allow
kubectl -n exercise delete networkpolicy temp-debug-allow
```

</details>

**Check:**

```bash
kubectl -n ops exec scanner -- wget -T 3 -O /dev/null http://db.exercise.svc.cluster.local/
kubectl -n ops exec intruder -- wget -T 3 -O /dev/null http://db.exercise.svc.cluster.local/
```

`scanner` should print `saved` and `intruder` should fail with `wget: download timed out`. If `intruder` still connects, list all policies in `exercise` again and check every one whose `podSelector` matches `tier=db` or `{}`.

---

### Cleanup

```bash
kind delete cluster --name kubedojo-cks11
rm -f "$HOME/kubedojo-cks11.yaml"
```

---

## Sources

Every Kubernetes documentation link below is pinned to Kubernetes 1.37 (`v1-37.docs.kubernetes.io`) and checked against the `v1.37.0` source tag and `kind` `v0.33.0`. <!-- exam-version-literal: example 1.37 -->

- [Network Policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/) — isolation model, additive union, default policies, OR vs AND selectors, `endPort` (stable since Kubernetes v1.25), `hostNetwork` behavior, existing connections, and API limits. <!-- exam-version-literal: historical 1.25 -->
- [NetworkPolicy v1 API Reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/policy-resources/network-policy-v1/) — `networking.k8s.io/v1` schema, `NetworkPolicyPeer`, `IPBlock`, and `NetworkPolicyPort`.
- [`pkg/apis/networking/v1/defaults.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/networking/v1/defaults.go) and [`pkg/apis/networking/validation/validation.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/networking/validation/validation.go) — `SetDefaults_NetworkPolicy`, `SetDefaults_NetworkPolicyPort`, `ValidateNetworkPolicyPeer`, `ValidateNetworkPolicyPort`, and `ValidateIPBlock`.
- [Namespaces — Automatic labelling](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/#automatic-labelling) — immutable `kubernetes.io/metadata.name` label (stable since Kubernetes v1.22). <!-- exam-version-literal: historical 1.22 -->
- [Labels and Selectors](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/labels/) — `matchLabels` and selector evaluation.
- [DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/) and [Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/) — Service DNS records and EndpointSlices.
- [Debug Services](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/) — isolating DNS, Service endpoints, and connectivity failures.
- [Network Plugins](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/) — CNI responsibility for NetworkPolicy enforcement.
- [Version Skew Policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl) and [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — `kubectl` ±1 minor skew and pinned `kindest/node:v1.37.0` digest.
- [Calico Kubernetes NetworkPolicy](https://docs.tigera.io/calico/latest/network-policy/get-started/kubernetes-policy) and [Calico Component Logs](https://docs.tigera.io/calico/latest/operations/troubleshoot/component-logs) — CNI enforcement and `calico-system` troubleshooting.
- [AWS EC2 Instance Metadata](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-instance-metadata.html) and [GKE Network Policies](https://cloud.google.com/kubernetes-engine/docs/how-to/network-policy) — cloud metadata endpoints and managed CNI policy controls.
- [CNCF CKS Certification](https://www.cncf.io/training/certification/cks/) — CKS exam Cluster Setup domain.

---

## Next Module

Now that you have locked down Pod-to-Pod ingress and egress traffic and practiced auditing selectors, the next step is evaluating the broader hardening baseline around the control plane, worker nodes, and Kubernetes component configuration.

[Module 1.2: CIS Benchmarks](../module-1.2-cis-benchmarks/) — Use `kube-bench` and CIS guidance to identify insecure cluster settings before attackers combine weak defaults with overly broad network reach.
