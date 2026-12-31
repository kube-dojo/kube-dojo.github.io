---
title: "Module 3.6: Network Policies"
slug: k8s/cka/part3-services-networking/module-3.6-network-policies
sidebar:
  order: 7
revision_pending: false
lab:
  id: cka-3.6-network-policies
  url: https://killercoda.com/kubedojo/scenario/cka-3.6-network-policies
  duration: "45 min"
  difficulty: advanced
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - CKA competency "Define and enforce Network Policies" (Services and Networking, 20%)
>
> **Time to Complete**: 60-75 minutes — an unmeasured planning estimate for the reading and the exercise; lab cluster creation is excluded.
>
> **Prerequisites**: Module 3.1 (Services), Module 2.1 (Pods)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Lesson checked against the Kubernetes 1.37 documentation, release notes and source on 2026-12-02; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

---

## What You'll Be Able to Do

After completing this module, you will be able to:
- **Design** a namespace-level network segmentation strategy for a multi-tier Kubernetes application using default-deny baselines and targeted allow policies.
- **Implement** ingress and egress NetworkPolicies that authorize only the required pod, namespace, IP block, and port combinations.
- **Evaluate** selector logic across `podSelector`, `namespaceSelector`, and `ipBlock` rules so you can distinguish OR behavior from AND behavior before applying a manifest.
- **Diagnose** blocked or unexpectedly open connectivity by checking CNI support, policy selection, labels, DNS egress, and reciprocal ingress or egress rules.
- **Compare** Kubernetes NetworkPolicy enforcement with traditional firewall expectations, including additive rules, asynchronous enforcement, CNI differences, and layer 3/layer 4 limits.

## Why This Module Matters

Hypothetical scenario: your team runs a three-tier application in one namespace. The web pod receives public traffic through an ingress controller, the app pod talks to the database, and a batch worker occasionally calls an external API. During a dependency vulnerability response, the security team asks whether a compromised web pod could connect directly to the database, query cluster DNS, or call private infrastructure endpoints. Without NetworkPolicies, the honest answer is uncomfortable: in the default Kubernetes networking model, pods are normally allowed to communicate freely unless a policy-enforcing CNI plugin and matching policy objects say otherwise.

NetworkPolicies are Kubernetes' built-in way to express pod-level traffic intent at layer 3 and layer 4. They do not replace authentication, TLS, admission control, or runtime detection, but they reduce the blast radius when one workload behaves badly. Think of a namespace as an apartment building where every apartment starts with an unlocked door and an unlocked lobby exit. A NetworkPolicy does not move the apartments or change who lives there; it adds rules about which doors accept visitors and which exits each resident may use.

This matters on the CKA because the exam expects you to reason from first principles rather than memorize one manifest. You must know when a policy isolates a pod, when an empty object means "everything," how an empty rule list such as `ingress: []` selects no rules and isolates while an empty peer list such as `from: []` matches all sources, and why an egress lockdown breaks service discovery unless DNS is explicitly allowed. The operational habit is just as important as the YAML: design the intended flow, apply the smallest useful baseline, add one allow rule at a time, and verify the result with labels and connectivity tests instead of assuming the manifest says what you meant.

## NetworkPolicy Mental Model

NetworkPolicy is an application-centered firewall model. Traditional firewall rules often start with IP ranges because servers used to be long-lived and manually assigned. Kubernetes pods are the opposite: they are created, deleted, rescheduled, and replaced constantly, so a useful policy must follow labels and namespaces rather than individual pod IP addresses. A policy selects destination pods with `spec.podSelector`, then defines which ingress sources or egress destinations are allowed for those selected pods.

The most important default is easy to say but easy to forget under pressure: a pod is non-isolated until a NetworkPolicy selects it for a direction. If no policy selects a pod with `Ingress` in its `policyTypes`, inbound traffic is allowed. If no policy selects it with `Egress`, outbound traffic is allowed. Once at least one policy selects the pod for ingress, only allowed ingress flows are accepted; once at least one policy selects it for egress, only allowed egress flows are accepted. Two exceptions are written into the API itself: traffic to and from the node where the pod runs is always allowed, and a pod cannot block access to itself.

```mermaid
flowchart TD
    subgraph Flat Network - No Policies
        P1(Pod A) <--> P2(Pod B)
        P1 <--> P3(Pod C)
        P3 <--> P4(Pod D)
    end
    subgraph Isolated - Policy on Pod B
        P5(Pod A) --x P6(Pod B)
        P5 <--> P7(Pod C)
        P7 <--> P8(Pod D)
    end
    style P6 fill:#ff9999,stroke:#333,stroke-width:2px,color:#111
```

The diagram shows the first mental split. Policies are not global firewall objects floating above the whole cluster; they apply to selected pods in the namespace where the policy object exists. The selected pod is the protected object, and the policy direction determines whether you are controlling traffic coming into it or traffic leaving it. If a different pod is not selected by any policy, that different pod remains non-isolated for the relevant direction even though another workload in the same namespace may be tightly locked down.

| Concept | Description |
|---------|-------------|
| **Ingress** | Traffic coming INTO the pod from another endpoint |
| **Egress** | Traffic going OUT from the pod to another endpoint |
| **podSelector** | The criteria defining which pods the policy applies to |
| **Isolated pods** | Pods selected by at least one NetworkPolicy that lists that direction in `policyTypes` |
| **Additive rules** | Multiple policies = union of all rules; there is no explicit deny |

Read "additive" literally. Kubernetes NetworkPolicy does not have an explicit deny rule that wins over an allow rule, and there is no rule ordering like you may have seen in perimeter firewalls. If two policies select the same pod for ingress, the pod receives the union of both policies' allowed ingress traffic. If one policy allows frontend pods and another allows monitoring pods, both sources are allowed; deleting or tightening one policy does not erase traffic allowed by the other.

```yaml
# This policy makes pods with app=web isolated for INGRESS
# (they can still make outbound connections)
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: isolate-ingress
spec:
  podSelector:
    matchLabels:
      app: web         # Selects these pods
  policyTypes:
  - Ingress            # Only ingress is affected
```

**Pause and predict:** you create a NetworkPolicy that selects pods with label `app: web`, includes `policyTypes: [Ingress]`, and has no ingress rules. Can anything reach those pods? Now change only one line so the policy contains `ingress: [{}]`. Before you open the explanation, decide what that single pair of braces changes for inbound traffic to the selected pods.

<details>
<summary>Check your prediction</summary>

The answer turns on the difference between an empty list and an empty rule object. A selected pod with `policyTypes: [Ingress]` and no ingress rules is ingress-isolated with no allowed sources, so inbound traffic is denied by default (the node-local exception above still applies). A rule entry of `{}` is different: it is an allow rule with no source or port restrictions, so it allows all ingress for the selected pods. In other words, `ingress: []` means "allow nothing," while `ingress: [{}]` means "allow everything for this direction."

</details>

The next section turns this prediction into the baseline pattern, so hold both YAML shapes in mind while you follow how a namespace-wide object and a later exception are written side by side.

## Default-Deny and Allow Rules

Default-deny is the foundation of practical NetworkPolicy design because it changes the namespace from "everything talks unless stopped" to "nothing talks unless intended." In Kubernetes, the usual ingress baseline is a NetworkPolicy with `podSelector: {}`, `policyTypes: [Ingress]`, and no `ingress` rules. The empty root `podSelector` selects all pods in that policy's namespace, and the absence of ingress rules means those selected pods have no allowed inbound sources until later allow policies add them.

```yaml
# Deny all incoming traffic to pods in namespace
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: deny-all-ingress
  namespace: production
spec:
  podSelector: {}        # Empty = select ALL pods
  policyTypes:
  - Ingress              # No ingress rules = deny all ingress
```

Egress default-deny works the same way, but the operational consequences are often more surprising. When you isolate egress, you are not only stopping calls to outside systems; you are also stopping calls to internal platform services unless you explicitly allow them. DNS is the classic example. A pod may still be able to reach a database pod by direct IP if you allow that IP or pod path, but `db-service` resolution fails unless the pod can send DNS queries to CoreDNS.

```yaml
# Deny all outgoing traffic from pods in namespace
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: deny-all-egress
  namespace: production
spec:
  podSelector: {}        # All pods
  policyTypes:
  - Egress               # No egress rules = deny all egress
```

For high-risk namespaces, teams sometimes begin with a total lockdown and then add explicit flows. This is powerful, but it is also easy to deploy too early. If you apply both ingress and egress deny-all policies before you have mapped DNS, metrics scraping, webhook calls, and database paths, you can create a clean security posture and an outage at the same time. Use default-deny deliberately, and verify each required path as you restore it.

```yaml
# Complete lockdown
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: deny-all
spec:
  podSelector: {}
  policyTypes:
  - Ingress
  - Egress
```

Sometimes you need an explicit allow-all policy, usually during a controlled rollback or a short diagnostic window. The important point is that the wildcard lives inside the `ingress` or `egress` list, not in the root selector. A root `podSelector: {}` chooses all pods in the namespace; an item `- {}` inside a rule list allows all peers and ports for that direction. Those two empty objects look similar, but they answer different questions.

```yaml
# Explicitly allow all ingress (opens traffic additively even if deny-all remains present)
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-all-ingress
spec:
  podSelector: {}
  policyTypes:
  - Ingress
  ingress:
  - {}                   # Empty rule = allow all
```

```yaml
# Explicitly allow all egress
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-all-egress
spec:
  podSelector: {}
  policyTypes:
  - Egress
  egress:
  - {}                   # Empty rule = allow all
```

If `policyTypes` is omitted or empty, the API server infers `Ingress` for every policy, and it adds `Egress` only when the policy has at least one egress rule. That has a sharp edge: a policy meant to deny all egress has no egress rules, whether it leaves out the `egress` field or writes `egress: []`, so without an explicit `policyTypes: [Egress]` it defaults to `[Ingress]` and isolates the wrong direction. The inference is valid Kubernetes behavior, but it is not a good habit for exam work or production reviews. Explicit `policyTypes` make your intent visible to the next reader and prevent a small YAML edit from silently changing which direction is isolated.

## Selectors, Logic, and Ports

Selectors are where most NetworkPolicy mistakes hide. A `podSelector` in the root of the policy chooses the destination pods to which the policy applies. A `podSelector` under `from` chooses source pods for ingress, while a `podSelector` under `to` chooses destination pods for egress. A `namespaceSelector` chooses namespaces by labels, not by namespace names written as strings, and an `ipBlock` chooses CIDR ranges rather than Kubernetes objects.

```yaml
# Allow traffic from pods with label app=frontend
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-frontend
spec:
  podSelector:
    matchLabels:
      app: backend         # This policy applies to backend pods
  policyTypes:
  - Ingress
  ingress:
  - from:
    - podSelector:
        matchLabels:
          app: frontend    # Allow traffic from frontend pods
```

```mermaid
graph LR
    subgraph Allowed
        P1(Pod app: frontend) --✓--> P2(Pod app: backend)
    end
    subgraph Blocked
        P3(Pod app: other) -->|x| P4(Pod app: backend)
    end
```

In the same namespace, this policy is straightforward: backend pods are selected, frontend pods are allowed as sources, and other pods are not allowed by this policy. The phrase "by this policy" matters because policies are additive. If another policy also selects the backend pods and allows `app: other`, the connection from the "other" pod becomes allowed even though this specific policy does not mention it.

```yaml
# Allow traffic from all pods in namespace "monitoring"
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-monitoring
spec:
  podSelector:
    matchLabels:
      app: backend
  policyTypes:
  - Ingress
  ingress:
  - from:
    - namespaceSelector:
        matchLabels:
          name: monitoring    # Namespace must have this label
```

Namespaces need labels, and that is not just a style preference. The `namespaceSelector` in a NetworkPolicy does not match a namespace by its displayed name unless that name is represented as a label. The control plane sets an immutable `kubernetes.io/metadata.name` label on every namespace, with the namespace name as its value, which is the standard way to target one namespace by name. Custom labels such as `name: monitoring` or `env: production` still need to exist before a selector can match them.

```bash
kubectl label namespace monitoring name=monitoring
```

The `ipBlock` selector is for CIDR-based traffic, especially traffic entering from or leaving to addresses outside the cluster object model; the API documentation says these should be cluster-external IPs, because Pod IPs are ephemeral. Its `except` field is a subtraction mechanism, and every exception must be a strict subset of the parent CIDR. A policy that allows `192.168.1.0/24` except `192.168.1.100/32` is valid; a policy that allows `192.168.0.0/16` except `10.0.0.0/24` is rejected because the exception is not inside the allowed range.

```yaml
# Allow traffic from specific IP ranges
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-external
spec:
  podSelector:
    matchLabels:
      app: web
  policyTypes:
  - Ingress
  ingress:
  - from:
    - ipBlock:
        cidr: 192.168.1.0/24      # Allow this range
        except:
        - 192.168.1.100/32        # Except this IP
```

Ports narrow a selected peer set to a layer 4 protocol and port. If you specify peers but omit ports, all ports are allowed from those peers. If you specify ports but omit peers, those ports are allowed from any source for ingress or to any destination for egress. That behavior is useful when it is intentional, but it can accidentally create a broad policy when a learner focuses on the port list and forgets that the peer field is empty.

```yaml
# Allow HTTP and HTTPS only
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-web-ports
spec:
  podSelector:
    matchLabels:
      app: web
  policyTypes:
  - Ingress
  ingress:
  - from:
    - podSelector: {}            # From any pod
    ports:
    - protocol: TCP
      port: 80
    - protocol: TCP
      port: 443
```

Each port entry has three fields. `protocol` is `TCP`, `UDP`, or `SCTP` (an SCTP rule is enforced only by a plugin that supports SCTP policies), and it defaults to `TCP` when omitted, which is why a DNS rule must name `UDP` explicitly. `port` is either a number or a named port, such as `http`, that matches the `name` of a container port on the destination pod. `endPort` turns a numeric `port` into an inclusive range: it must be greater than or equal to `port`, and the API server rejects it when `port` is missing or is a named port. Whether a range is enforced still depends on the network plugin, so test a range rule on your cluster before you rely on it.

```yaml
# Allow egress to a port range, plus a named port
egress:
- to:
  - ipBlock:
      cidr: 10.0.0.0/24
  ports:
  - protocol: TCP
    port: 32000
    endPort: 32768       # 32000-32768 inclusive
- to:
  - podSelector:
      matchLabels:
        app: metrics
  ports:
  - port: http-metrics   # Must match a containerPort name on the metrics pods
```

`kubectl describe networkpolicy` prints a range as `To Port Range: 32000-32768/TCP` and a single port as `To Port: 80/TCP`, which is a quick way to confirm how the API server stored the rule.

**Pause and predict:** if the `allow-web-ports` policy above changed `from` to `from: []`, what peer set would that HTTP rule describe? Then compare that answer with `from: [{podSelector: {}}]`. This is the kind of tiny YAML difference that shows up in real reviews because both versions look short and both seem plausible at a glance. Decide before you open the explanation.

<details>
<summary>Check your prediction</summary>

The reveal: `from: []` (an empty list) means allow from **any** source — any namespace and external IPs (`kubectl describe` shows `From: <any> (traffic not restricted by source)`). By contrast, `from: [{podSelector: {}}]` allows only pods in the **policy's own namespace**. The CKA trap is the cross-namespace gap: an empty list is a wildcard, while an empty pod selector is same-namespace only.

</details>

The next section turns this prediction into selector structure, so settle the peer-field contrast before you read how indentation and separate list markers change a match.

## AND, OR, and Multi-Rule Evaluation

The highest-value syntax lesson in this module is the difference between separate list items and combined selector fields. Separate entries under `from` or `to` behave like OR. A single entry containing both `podSelector` and `namespaceSelector` behaves like AND. The visual clue is indentation and dashes: if the selectors sit under different `-` list items, they are alternatives; if they sit in the same list item, both must match.

```yaml
# OR: local frontend pods or any pod in a namespace labeled name=monitoring
ingress:
- from:
  - podSelector:
      matchLabels:
        app: frontend
  - namespaceSelector:
      matchLabels:
        name: monitoring
  ports:
  - protocol: TCP
    port: 443
```

Read `ports` alongside `from`. A pod labeled `app=frontend` in the policy's namespace and a collector in a namespace labeled `name=monitoring` both match this rule on TCP 443. Neither matches it on TCP 80.

```yaml
# AND logic: from frontend pods IN monitoring namespace
ingress:
- from:
  - podSelector:
      matchLabels:
        app: frontend
    namespaceSelector:
      matchLabels:
        name: monitoring
```

```mermaid
graph TD
    subgraph Logical OR - Separate Items
        OR_P1[from: podSelector: app=A]
        OR_P2[from: podSelector: app=B]
        OR_P1 -.-> |Matches A| OR_Target((Target))
        OR_P2 -.-> |Matches B| OR_Target
    end
    subgraph Logical AND - Same Item
        AND_P1[from: podSelector: app=A\nAND\nnamespaceSelector: x=y]
        AND_P1 ==> |Matches A in NS y| AND_Target((Target))
    end
```

This distinction is not academic. Suppose your policy should allow only Prometheus pods in the monitoring namespace to scrape an API. If you accidentally write two entries, one for `podSelector: app=prometheus` and another for `namespaceSelector: name=monitoring`, you have allowed all Prometheus-labeled pods in the policy namespace and all pods in monitoring. The corrected version puts both selectors in one peer item, which means the source pod must have the label and must live in a matching namespace.

The same logic combines with ports and multiple rules. Within a single rule, a peer must match the peer constraints and the connection must match the port constraints. Across multiple rules, any matching rule can allow the connection. Across multiple policies that select the same pod and direction, any policy can contribute an allowed path. When debugging, you are always asking whether at least one selected policy permits the exact source, destination, protocol, and port.

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: complex-policy
spec:
  podSelector:
    matchLabels:
      app: api
  policyTypes:
  - Ingress
  - Egress
  ingress:
  # Rule 1: Allow from frontend in same namespace
  - from:
    - podSelector:
        matchLabels:
          app: frontend
    ports:
    - port: 8080
  # Rule 2: Allow from any pod in monitoring namespace
  - from:
    - namespaceSelector:
        matchLabels:
          name: monitoring
    ports:
    - port: 9090
  egress:
  # Rule 1: Allow to database pods
  - to:
    - podSelector:
        matchLabels:
          app: database
    ports:
    - port: 5432
  # Rule 2: Allow DNS to the CoreDNS pods (one peer item: both selectors must match)
  - to:
    - namespaceSelector:
        matchLabels:
          kubernetes.io/metadata.name: kube-system
      podSelector:
        matchLabels:
          k8s-app: kube-dns
    ports:
    - port: 53
      protocol: UDP
    - port: 53
      protocol: TCP
```

For traffic between two isolated pods, think about both sides of the conversation. The source pod's egress policy must allow the destination, and the destination pod's ingress policy must allow the source. A backend pod can be perfectly authorized to send to the database, but the database can still reject the connection if its ingress policy does not accept traffic from the backend. Reply packets for a connection that both sides allowed need no rule of their own. This reciprocal check is one reason NetworkPolicy troubleshooting often requires inspecting both workloads rather than staring at one manifest.

Before running this in a cluster, what output do you expect if the API pod can egress to `app=database` on 5432 but the database pod has a deny-all ingress policy with no allow rule? Predict whether the TCP connection fails at name resolution, at connection establishment, or at the application layer. Then verify by checking DNS separately from the target port, because different failures point to different missing rules.

## Egress, DNS, and External Destinations

Egress policy is where NetworkPolicy becomes more than simple "who can call my service" segmentation. It controls what selected pods are allowed to contact, which means it can block data exfiltration paths, accidental calls to private infrastructure, and unexpected dependency drift. It also means you are responsible for every platform dependency the workload uses. If a pod needs DNS, metrics, a cloud metadata endpoint, an internal API, or a database, those flows need to be represented deliberately.

```yaml
# Backend can only talk to database
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: backend-egress
spec:
  podSelector:
    matchLabels:
      app: backend
  policyTypes:
  - Egress
  egress:
  - to:
    - podSelector:
        matchLabels:
          app: database
    ports:
    - port: 5432
```

This policy is intentionally incomplete for most real applications because it omits DNS. Kubernetes Services are normally discovered through DNS names, and on kubeadm and kind clusters those names resolve through the CoreDNS pods in `kube-system`, which sit behind a Service named `kube-dns` and carry the label `k8s-app: kube-dns`, both kept for compatibility with the original kube-dns add-on. If egress is isolated and no DNS rule exists, `curl db-service` can fail even while direct traffic to a known pod IP or allowed endpoint succeeds. That is not a contradiction, but it is not proof either: a direct pod IP skips both DNS and the Service, so confirm the cause with a lookup. If `nslookup db-service` times out from the affected pod but answers from a pod without egress policy, the name lookup path is blocked while the data path may be allowed.

```yaml
# Allow DNS to the CoreDNS pods
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-dns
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
    - port: 53
      protocol: UDP
    - port: 53
      protocol: TCP
```

Read the `to` item carefully: `namespaceSelector` and `podSelector` sit in the same peer item, so the rule means "pods labeled `k8s-app: kube-dns` in the `kube-system` namespace." Written as two separate items, it would mean "any pod in `kube-system`, or any pod with that label in the policy's own namespace," which is broader. Include both UDP and TCP on port 53: DNS uses TCP for large answers and retries, and an omitted `protocol` would mean TCP only. The rule names the CoreDNS pods rather than the `kube-dns` Service IP because NetworkPolicy selects pods, not Services.

What would happen if you apply a deny-all egress policy to backend pods but forget this DNS exception? The pods may still reach the database by direct IP if another rule permits that destination, but service-name access fails because the pod cannot query DNS on TCP or UDP port 53. This is the most useful NetworkPolicy debugging split: test name resolution and raw connectivity separately so you know whether you are missing DNS egress, application egress, destination ingress, or all three.

External egress is usually expressed with `ipBlock`, but you need to be careful about what IP the network plugin sees. Service routing, NAT, node-level forwarding, and cloud networking rewrite source or destination addresses, and the NetworkPolicy documentation leaves undefined whether that rewriting happens before or after policy processing. A connection to a Service IP that is rewritten to a cluster-external IP may or may not be subject to an `ipBlock` rule. For exam work, understand the manifest shape; for production work, confirm behavior with your network plugin's documentation and a packet-level test when the destination path crosses cluster boundaries.

```yaml
# Allow egress to external IPs
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-external
spec:
  podSelector:
    matchLabels:
      app: web
  policyTypes:
  - Egress
  egress:
  - to:
    - ipBlock:
        cidr: 0.0.0.0/0        # All IPs
        except:
        - 10.0.0.0/8           # Except private ranges
        - 172.16.0.0/12
        - 192.168.0.0/16
```

The example allows public internet destinations while carving out common private address ranges. That pattern can be a useful guardrail for workloads that need vendor APIs but should not reach internal networks. It is not a complete data-loss prevention strategy, and it does not understand HTTP hosts or TLS SNI because the standard NetworkPolicy API operates at layer 3 and layer 4. If you need layer 7 policy, you are looking at CNI-specific extensions, service mesh policy, gateway policy, or application authorization.

## CNI Enforcement and Debugging

NetworkPolicy is an API contract, not a guarantee that every cluster enforces it. The Kubernetes API server will accept a valid NetworkPolicy object even when the installed CNI plugin does not implement policy enforcement. That is why a policy can look correct in `kubectl describe` while traffic still flows freely. The first debugging question is not "which selector did I miss?" but "does this cluster's network plugin actually enforce NetworkPolicy?"

Network policy handling is also asynchronous. Because the plugin may implement policy in a distributed manner, pods can see a slightly inconsistent view of policies when a pod is first created or when pods or policies change. Whether a policy change affects a connection that is already open is implementation-defined, so a long-lived connection can keep working after a policy that would now deny it. Traditional firewalls often invite a mental model of immediate ordered rule evaluation; Kubernetes NetworkPolicy is a declarative desired state reconciled by the networking implementation. For CKA tasks, wait briefly and retest with a new connection; for production rollouts, stage policy changes and watch both connectivity and application health.

```mermaid
flowchart TD
    A[Network Policy Issue?] --> B{Does the network plugin enforce NetworkPolicy?}
    B -->|No| C[Objects are stored but not enforced: install or enable a policy-capable plugin]
    B -->|Yes| D[kubectl get networkpolicy -n namespace]
    D --> E[kubectl describe networkpolicy name]
    E --> F[Check pod labels match]
    F --> G[Check namespace labels]
    G --> H[Test one new connection with a timeout and check its exit status]
```

When you debug, work from the outside inward. Confirm the CNI, list policies in the right namespace, describe the policy to see how Kubernetes interpreted it, check labels on selected pods and namespaces, and then test a single connection with a clear source and destination. Avoid testing through a Service name first when egress policies are involved, because a failed Service name can mean DNS is blocked before the request ever reaches the intended destination.

```bash
# List network policies
kubectl get networkpolicy
kubectl get netpol                 # Short form

# Describe policy
kubectl describe networkpolicy <name>

# Check pod labels
kubectl get pods --show-labels

# Check namespace labels
kubectl get namespaces --show-labels

# Test connectivity: a new connection with a short timeout, then read the exit status
kubectl exec <pod> -- nc -zv -w 2 target-service 80; echo "exit $?"
kubectl exec <pod> -- wget -q -O /dev/null -T 2 http://target-service; echo "exit $?"
kubectl exec <pod> -- curl -s -o /dev/null --max-time 2 http://target-service; echo "exit $?"
```

Read the exit status, not only the printed text. A blocked connection makes the client exit non-zero after its timeout, but so does a missing tool in the image, a wrong pod name, or a `kubectl` error, so a negative result proves a block only when the same command succeeded before the policy change. The lab below wraps this check in a function that tells a failed test apart from a failed `kubectl` call.

| Symptom | Cause | Solution |
|---------|-------|----------|
| Policy not enforced | Network plugin does not enforce NetworkPolicy, or its policy controller did not start | Confirm plugin support and its logs; use a policy-capable plugin (see the snapshot below) |
| Can't resolve DNS | DNS egress blocked | Add UDP and TCP 53 egress to the CoreDNS pods |
| Cross-namespace blocked | namespaceSelector wrong | Label namespaces, check selector |
| All traffic blocked | Empty podSelector in deny | Create allow rules for needed traffic |
| Pods can still communicate | Labels don't match, or another policy allows the path | Verify podSelector matches pod labels, then check every policy that selects the pod |

> **Landscape snapshot — as of 2026-12. This changes fast; verify against each project's documentation before relying on specifics.**

| Network plugin | NetworkPolicy enforcement (checked 2026-12-02) |
|----------------|------------------------------------------------|
| kindnet (kind's default plugin) | Enforces standard NetworkPolicy, ingress and egress, through the embedded `kube-network-policies` controller since kind v0.24.0. In kind v0.33.0 the controller fails open: if it cannot be created, kindnet logs a line ending `skipping network policies` and traffic is not filtered, and a failure later in its startup is logged without that line. A before-and-after traffic test is the proof of enforcement. It evaluates no cluster-scoped policy. |
| Flannel | The `flanneld` binary does not enforce NetworkPolicy; the Flannel Helm chart's `netpol.enabled` option deploys `kube-network-policies` beside it. |
| Calico | Its README lists Kubernetes network policy support and several data planes (eBPF, standard Linux, Windows, VPP). |
| Cilium | Its README describes an eBPF datapath that enforces identity-aware policy from layer 3 to layer 7. |
| Weave Net | The `weaveworks/weave` repository is archived, so guides that recommend it are out of date. |

Several edge cases are worth remembering because they explain confusing test results. Traffic to and from a pod's own node is always allowed, whatever the pod's policies say, so kubelet probes, which come from the node, are not blocked by NetworkPolicy; a probe that fails after a policy change points to something else, such as a probe command that calls another service the pod's egress now blocks. NetworkPolicy behavior for pods using `hostNetwork: true` is undefined: a plugin either applies policy to them like other pods, or cannot tell them apart and treats their traffic as node traffic. The standard API does not express explicit deny actions, Service-name targets, node identity restrictions, TLS requirements, or HTTP path rules, and it cannot stop a pod's loopback or incoming host traffic. A deny-all policy is only guaranteed to deny TCP, UDP and SCTP, and SCTP only with a plugin that supports SCTP policies; ICMP behavior is undefined and varies between plugins. The `endPort` field is stable, but enforcement of a range still depends on the plugin behind the API.

In Kubernetes {{exam-version cka}}, NetworkPolicy is still served only as `networking.k8s.io/v1`, and the 1.35, 1.36 and 1.37 changelogs list no NetworkPolicy API change. Kubernetes 1.7 moved NetworkPolicy from `extensions/v1beta1` into `networking.k8s.io/v1` with the same structure, and 1.16 stopped serving `extensions/v1beta1` NetworkPolicy, so an old manifest needs only its `apiVersion` changed. The practical lesson is that NetworkPolicy knowledge stays useful across supported releases, but you must still check network plugin capability before assuming a manifest will both apply and enforce. <!-- exam-version-literal: historical 1.35 1.36 1.37 1.16 -->

Cluster-wide guardrails, such as "no tenant namespace may ever reach the metadata service" or "every namespace may always reach DNS," are outside what namespaced NetworkPolicy can express, because any namespace owner can add an allow policy and there is no deny that wins. SIG Network develops that layer out of tree as the Network Policy API project. It is a CustomResourceDefinition you install, not part of the API a kubeadm or kind cluster serves.

> **Policy API snapshot — as of 2026-12. This changes fast; verify against the project's releases before relying on specifics.** The Network Policy API project released v0.3.1 on 2026-11-19. Its one resource is the cluster-scoped `ClusterNetworkPolicy` in API group `policy.networking.k8s.io`, served as `v1beta1` (the storage version since v0.3.0) and `v1alpha2`. It replaced the earlier `AdminNetworkPolicy` and `BaselineAdminNetworkPolicy` in v0.2.0, with a `tier` field of `Admin` (evaluated before NetworkPolicy) or `Baseline` (evaluated after it) and rule actions `Accept`, `Deny` and `Pass`. A cluster enforces it only when its network plugin implements it; kind v0.33.0's kindnet evaluates only standard NetworkPolicy.

## Worked Reference Policies

A useful way to internalize NetworkPolicy is to translate application architecture into a small set of protected destinations. Do not begin by asking, "Which pods can send traffic?" Begin by asking, "Which pod should be protected from receiving traffic?" That framing keeps the root `podSelector` honest. Once you know the protected destination, you can add the minimum source selector and port list that represents the intended flow. The examples in this section preserve the common policy shapes you will reuse under time pressure.

The database protection pattern is the simplest serious example. A database pod should usually receive traffic only from the application tier, not from the web tier, not from monitoring unless explicitly needed, and not from arbitrary debug pods. The policy below selects database pods as the protected destination and allows only backend pods on the database port. If you later discover that migrations run from a separate job label, add a second narrow allow policy rather than widening this one to the whole namespace.

```yaml
# Only allow backend pods to access database
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: db-protection
  namespace: production
spec:
  podSelector:
    matchLabels:
      app: database
  policyTypes:
  - Ingress
  ingress:
  - from:
    - podSelector:
        matchLabels:
          app: backend
    ports:
    - port: 5432
```

Notice what this policy does not say. It does not grant backend pods permission to egress anywhere, and it does not protect a database pod if the database label is missing or different. It also does not mention a Service, because the standard API selects pods and peers, not Service names. In a cluster with an egress lockdown, the backend tier still needs an egress rule to the database and likely a DNS rule if it connects by Service name. Treat ingress and egress as two halves of the same request path.

For a three-tier application, write the policies in the same order you would draw the architecture: traffic enters the web tier, the web tier calls the app tier, and the app tier calls the database tier. The theory examples below use `tier: web/app/db`; the hands-on lab uses `tier: frontend/backend/database` — the selector logic is identical, only the label values differ. This is easier to review than one giant policy because each object has a single protected destination. Smaller policy objects also make additive behavior less surprising. When a future reviewer asks why the database accepts traffic, they can inspect the database policy instead of scanning an all-purpose manifest with many unrelated rules.

```yaml
# Web tier - only from ingress controller
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: web-policy
spec:
  podSelector:
    matchLabels:
      tier: web
  ingress:
  - from:
    - namespaceSelector:
        matchLabels:
          kubernetes.io/metadata.name: ingress-nginx
  policyTypes:
  - Ingress
```

The web policy is deliberately based on the ingress controller's namespace, not on a client IP range. In many clusters, traffic reaching a pod through an ingress controller arrives from controller pods, node-local paths, or implementation-specific addresses rather than from the original internet client. NetworkPolicy is usually the wrong place to express browser identity or HTTP route rules. Let the ingress layer handle HTTP routing and authentication, then let NetworkPolicy express which cluster components may reach the web pods at all.

```yaml
# App tier - only from web tier
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: app-policy
spec:
  podSelector:
    matchLabels:
      tier: app
  ingress:
  - from:
    - podSelector:
        matchLabels:
          tier: web
  policyTypes:
  - Ingress
```

The app policy uses a same-namespace pod selector because the web and app workloads are often deployed together. If your platform splits web and app workloads into different namespaces, combine a `namespaceSelector` with the web pod label in the same peer item. Do not write two separate peer entries unless you really mean "any web pod in the current namespace or any pod in the selected namespace." The difference is small in YAML, but it changes the security boundary.

```yaml
# DB tier - only from app tier
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: db-policy
spec:
  podSelector:
    matchLabels:
      tier: db
  ingress:
  - from:
    - podSelector:
        matchLabels:
          tier: app
    ports:
    - port: 5432
  policyTypes:
  - Ingress
```

The database policy narrows both source and port, which is the right default for sensitive stateful workloads. If the database exposes a metrics port, add a separate monitoring allow rule that names the monitoring namespace and metrics port. Keeping operational access separate from application access helps reviews because each rule answers a different question. It also lets you remove one access path without accidentally breaking the other, which matters during incident response.

Comprehensive namespace isolation is a different pattern. It says that selected pods may communicate only inside the namespace, with a DNS exception so Service discovery still works. This pattern can be useful for training labs, tenant-like namespaces, or environments where workloads inside the namespace are trusted together but should not initiate arbitrary cross-namespace connections. It is not a substitute for tier policies when different pods in the same namespace have different sensitivity.

```yaml
# Default deny all, then allow within namespace only
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: namespace-isolation
spec:
  podSelector: {}
  policyTypes:
  - Ingress
  - Egress
  ingress:
  - from:
    - podSelector: {}      # Same namespace only
  egress:
  - to:
    - podSelector: {}      # Same namespace only
  - to:                    # Plus DNS
    - namespaceSelector: {}
    ports:
    - port: 53
      protocol: UDP
    - port: 53
      protocol: TCP
```

This policy is compact, but it deserves careful review. The ingress and first egress rules use `podSelector: {}`, which means any pod in the same namespace. The DNS rule uses `namespaceSelector: {}`, which means any pod in any namespace, but it narrows the port to 53. In a production cluster you may prefer the precise DNS peer from the previous section, which selects the CoreDNS pods in `kube-system` in one peer item. The broader example remains useful because it exposes the selector mechanics.

When you build your own policies, write a one-sentence contract above each manifest before you write YAML. For example: "Database pods accept TCP 5432 only from app pods in this namespace." Then check every field against that sentence. The root selector should identify database pods, the ingress source should identify app pods, and the port should be 5432. If any field cannot be traced back to the sentence, you are probably encoding an assumption rather than a requirement.

There is also a rollout lesson here, and it starts from the isolation rule: an allow policy is not neutral, because the first policy that selects a pod for a direction isolates that pod for that direction. Applying a default-deny policy before allow policies gives immediate protection but risks a short interruption. Applying allow policies first and default-deny second avoids that interruption only for flows the allows already cover: each pod an allow selects loses every flow the allow omits as soon as it applies, while pods that no allow selects keep the old broad reachability until the final step. So when you first isolate a workload, put all its required flows in place together (for example, the application allow and the monitoring allow for the database pods in one apply), or stage and verify each transition. In a lab, either order is acceptable if you understand the transient behavior. In production, choose the order deliberately, announce the expected symptoms, and keep a rollback manifest ready that is narrower than a permanent wildcard.

Finally, make negative tests part of your definition of done. A successful frontend-to-app request only proves that one allowed path works; it does not prove that the database is protected from the frontend. For each sensitive destination, test at least one intended source and one unintended source. If the unintended source succeeds, inspect additive policies first, then selector labels, then CNI enforcement. That diagnosis order prevents you from rewriting correct YAML while a broader policy or unsupported dataplane is the real cause.

## Patterns & Anti-Patterns

Patterns are useful because they keep policy authoring from becoming a pile of one-off YAML. The best patterns start with a default posture, add explicit business flows, and leave enough observability to debug without disabling everything. They also treat labels as part of the contract: if `tier=app` drives network access, then that label needs the same care as a Service selector or Deployment template label.

| Pattern | When to Use It | Why It Works | Scaling Considerations |
|---------|----------------|--------------|------------------------|
| Namespace default-deny ingress | Any shared namespace containing workloads with different trust levels | It prevents accidental inbound reachability and forces explicit allow rules | Apply during maintenance or with staged allow policies to avoid surprising existing traffic |
| Tier-to-tier allow policies | Web, app, and database workloads with predictable request direction | It maps application architecture directly to labels and ports | Keep tier labels stable and review additive policies that may widen access |
| DNS plus service egress bundle | Workloads under egress isolation that still use Kubernetes Services | It separates name resolution from application data paths | Select the CoreDNS pods (`k8s-app: kube-dns` in `kube-system`) in one peer item and include both UDP and TCP port 53 |
| Namespace-labeled platform access | Monitoring, ingress, or logging namespaces need controlled access | It avoids copying individual pod labels across platform components | Use `kubernetes.io/metadata.name` or managed namespace labels consistently |

Anti-patterns usually come from treating NetworkPolicy as a last-minute YAML patch instead of a design artifact. A team applies a deny-all policy, discovers an application outage, adds `ingress: [{}]` or `egress: [{}]` to get green health checks, and accidentally returns to a flat network. Another team copies a namespace selector from a blog post but never labels the namespace, so the policy looks precise and matches nothing. These are not syntax problems as much as workflow problems.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Relying on default cluster reachability | A compromised low-value pod can probe or contact sensitive pods | Start sensitive namespaces with default-deny and add reviewed allows |
| Using wildcard rules as a permanent fix | `ingress: [{}]` or `egress: [{}]` cancels the isolation you meant to create | Add narrowly scoped peers and ports, then test the exact flow |
| Writing selectors before labels are owned | Policies silently miss namespaces or pods when labels drift | Treat network labels as stable API and validate them in review |
| Assuming one-sided policy is enough | Source egress may allow a flow while destination ingress blocks it, or the reverse | Check both selected source egress and selected destination ingress |
| Expecting layer 7 filtering | HTTP paths, methods, and SNI are not part of standard NetworkPolicy | Use CNI extensions, mesh policy, ingress controls, or app authorization for layer 7 |

## Decision Framework

Use a decision framework when you are staring at a blank file or a broken connection. Start by identifying the protected pod, because the root `podSelector` answers "which pods does this policy isolate?" Next decide the direction, because ingress and egress are independent. Then choose the smallest peer type that represents the flow: pod labels for same-namespace workloads, namespace labels for cross-namespace groups, combined selectors for a labeled pod inside a labeled namespace, and `ipBlock` for CIDR-based external paths.

```mermaid
flowchart TD
    A[Need to control a connection] --> B{Which pod should be protected?}
    B --> C[Set root podSelector in that namespace]
    C --> D{Direction?}
    D -->|Inbound to protected pod| E[Use policyTypes: Ingress]
    D -->|Outbound from protected pod| F[Use policyTypes: Egress]
    E --> G{Who is the peer?}
    F --> G
    G -->|Same namespace workload| H[podSelector]
    G -->|Any pod in another namespace| I[namespaceSelector]
    G -->|Specific pod label in namespace label| J[podSelector + namespaceSelector in one item]
    G -->|External CIDR| K[ipBlock with optional except]
    H --> L[Add ports, apply, test]
    I --> L
    J --> L
    K --> L
```

| Decision | Choose This | Avoid This |
|----------|-------------|------------|
| You need to block all inbound traffic by default | `podSelector: {}` with `policyTypes: [Ingress]` and no ingress rules | A wildcard `ingress: [{}]`, which allows all inbound traffic |
| You need same-namespace app-to-db access | Destination policy on DB pods, source `podSelector` for app pods, database port | A namespace-wide allow that lets every pod reach the database |
| You need monitoring from a platform namespace | `namespaceSelector` using a real namespace label, optionally combined with monitoring pod labels | Assuming namespace names are selectors without labels |
| You need external API egress | `ipBlock` for vendor ranges plus DNS egress when names are used | Opening `0.0.0.0/0` without exceptions or review |
| You need HTTP path filtering | A higher-layer control outside standard NetworkPolicy | Trying to express paths, hosts, or TLS policy in `networking.k8s.io/v1` |

The order of applying policies does not change the final additive result, but rollout order still matters operationally. If you apply deny-all before the matching allow rules, there may be a short outage. If you apply allow rules before deny-all, each allow isolates the pods it selects as soon as it applies, so those pods lose any flow the allow omits, while pods no allow selects keep the old flat access until deny-all arrives. In production, use a staging namespace or a controlled window; in the exam, be ready to apply, test, and adjust quickly.

One practical review method is to write a traffic matrix before writing manifests. Put protected destinations down one side, source identities across the top, and ports in the cells. The matrix does not need to be fancy; it only needs to force a clear yes or no for each relationship. When a cell is blank, the policy should not accidentally allow it through a wildcard selector. When a cell is allowed, you should be able to point to the exact policy that grants it.

For example, a web-to-app-to-database system has at least three important negative cells: web-to-database, database-to-app, and random-debug-pod-to-database. Many teams test only the positive path because it feels like proof that the system works. NetworkPolicy validation needs the opposite habit as well. A passing negative test gives confidence that a broad selector, a copied wildcard, or an additive legacy policy has not quietly undone the design.

The matrix also helps with egress, where hidden dependencies are common. A pod that calls an external API may need DNS, a proxy, a certificate revocation endpoint, and the actual vendor API. If you forget those support flows, the policy may be secure but unusable. If you allow all egress to make the app work, the policy may be usable but weak. The engineering task is to identify each dependency and decide whether it belongs in Kubernetes NetworkPolicy, a proxy rule, or the application configuration.

Another useful habit is to separate platform access from application access. Ingress controllers, monitoring systems, log collectors, and scanners often need cross-namespace reachability that application pods should not have. If those flows are mixed into app policies without clear labels, later reviewers cannot tell whether a broad namespace rule supports production traffic or a platform tool. Dedicated policies named for the platform function make the additive model easier to audit and safer to change.

Label ownership deserves explicit attention because NetworkPolicy depends on labels as security inputs. A Deployment label used only for grouping can sometimes be casual; a label used by NetworkPolicy decides who can reach a sensitive workload. That label should be stable, reviewed, and difficult to spoof through uncontrolled workload creation. In stricter environments, admission policy can enforce allowed label keys or prevent untrusted teams from assigning labels that grant privileged network access.

Do not assume that a Service selector and a NetworkPolicy selector should always be identical. A Service selector decides which pods receive traffic through that Service, while a NetworkPolicy selector decides which pods are isolated or allowed. They often overlap, but they answer different questions. If a rollout temporarily includes old and new pods behind one Service, you may still want the policy to protect both versions. Conversely, an admin or migration pod might share a Service label but should not receive the same inbound access.

When troubleshooting, keep a short sequence in mind: selected destination, isolated direction, allowed peer, allowed port, reciprocal side, infrastructure dependency. This sequence prevents random edits. If the destination pod is not selected, the policy cannot protect it. If the direction is not isolated, the rule may be irrelevant. If the peer or port does not match, the flow is blocked. If the source egress or destination ingress is missing, only one side of the conversation is authorized.

Established connections can make policy tests look inconsistent if you reuse the same long-lived client process. Whether a policy change affects an open connection is implementation-defined, so some plugins let an existing connection continue until it closes while new connections follow the updated policy. For clean tests, start a fresh command after each policy change and use short timeouts. This is why the lab uses one-shot `wget` calls rather than a persistent shell connection as evidence. Fresh tests reduce ambiguity when the dataplane is reconciling.

Finally, remember that NetworkPolicy is a boundary, not a proof of application identity. If two pods share a label and namespace, the policy treats them the same even if one runs a different image or code path. Authentication between services, least-privilege credentials, and application authorization still matter. NetworkPolicy reduces which network paths exist; it does not prove that every allowed caller is safe, patched, or authorized to perform every business action exposed by the destination.

For CKA preparation, practice saying the allow decision out loud in both directions. "The backend can receive from frontend on port 80" is an ingress statement about backend pods, while "the frontend can send to backend on port 80" is an egress statement about frontend pods. Many wrong answers come from mixing those viewpoints. If a problem gives you only one side, ask whether the other side is isolated. If it is not isolated, one policy may be enough; if it is isolated, the reciprocal allow must exist too. This habit also protects you from overfitting to examples that show only ingress policy, because real locked-down namespaces often combine both directions and require a complete path analysis. It also gives you a quick sanity check when an answer choice sounds secure but authorizes the wrong endpoint.

## Did You Know?

- NetworkPolicy moved from `extensions/v1beta1` into `networking.k8s.io/v1` in Kubernetes 1.7 with an unchanged structure, and Kubernetes 1.16 stopped serving the old `extensions/v1beta1` version. <!-- exam-version-literal: historical 1.16 -->
- The `endPort` field for contiguous port ranges was alpha in Kubernetes 1.21, beta in 1.22 and stable in 1.25, which matters when you need a range without writing many individual port entries. <!-- exam-version-literal: historical 1.21 1.22 1.25 -->
- NetworkPolicy is defined for TCP, UDP, and SCTP (SCTP support has been stable since Kubernetes 1.20, and SCTP rules still need a plugin that supports SCTP policies); for ICMP and other protocols, the behavior is undefined and depends on the plugin. <!-- exam-version-literal: historical 1.20 -->
- The Kubernetes 1.35, 1.36 and 1.37 changelogs contain no NetworkPolicy change. The newer policy work, the cluster-scoped `ClusterNetworkPolicy`, lives out of tree in SIG Network's Network Policy API project. <!-- exam-version-literal: historical 1.35 1.36 1.37 -->

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Using a plugin that does not enforce policy | The API accepts policies even when the dataplane does not enforce them | Verify that the plugin enforces NetworkPolicy with a before-and-after traffic test, and read its logs for policy-controller errors; see the landscape snapshot for current options |
| Forgetting DNS egress | Egress default-deny blocks CoreDNS queries before the app can resolve Service names | Add UDP and TCP port 53 egress to the CoreDNS pods, `k8s-app: kube-dns` in `kube-system` |
| Leaving namespaces unlabeled | `namespaceSelector` matches labels, not the visible namespace name by itself | Add stable namespace labels or use `kubernetes.io/metadata.name` where appropriate |
| Confusing OR with AND selector logic | Separate YAML list items look visually close to combined selector fields | Put `podSelector` and `namespaceSelector` in the same peer item when both must match |
| Writing `ingress: [{}]` when intending deny-all | An empty rule object is a wildcard allow, not an empty allow list | Use no `ingress` rules or `ingress: []` for deny-all on selected pods |
| Omitting `policyTypes` in reviewed manifests | API inference hides which directions were meant to be isolated, and a deny-all egress policy without it isolates only ingress | Declare `Ingress`, `Egress`, or both explicitly in every teaching or production manifest |
| Omitting `protocol: UDP` on a DNS rule | `protocol` defaults to TCP, so a port-53 rule without it allows only DNS over TCP | List both `UDP` and `TCP` for port 53 |
| Expecting host-networked pods to behave like normal pods | `hostNetwork: true` can move traffic outside pod-centric enforcement paths | Avoid relying on standard NetworkPolicy for host-networked workloads without CNI-specific proof |

## Quiz

<details>
<summary>1. Your team applies a namespace-wide deny-all ingress policy, but Prometheus can still scrape every pod. What do you check first, and why?</summary>

First check whether the cluster's network plugin actually enforces NetworkPolicy. The API server can store valid NetworkPolicy objects even when the network plugin ignores them, so a correct-looking policy does not prove enforcement. This is a diagnosis of blocked or unexpectedly open connectivity by checking CNI support before selector details. If the plugin is capable, then check whether Prometheus is using `hostNetwork: true` (its traffic may then count as node traffic, which is always allowed to pods on the same node), whether another additive policy allows the traffic, and whether the deny-all policy exists in the same namespace as the protected pods.

</details>

<details>
<summary>2. After an egress lockdown, backend pods can connect to a database pod by IP, but <code>curl db-service</code> fails, and <code>nslookup db-service</code> times out from a backend pod while it answers from a pod with no egress policy. Which rule is missing?</summary>

The missing rule is DNS egress: UDP and TCP port 53 to the CoreDNS pods. The lookup evidence is what identifies it: the same name resolves from an unrestricted pod, so CoreDNS and the Service record are healthy, and only the backend's path to CoreDNS is blocked. The direct IP test alone could not show that, because it skips both DNS and the Service. Add a DNS allow rule whose single `to` item combines `namespaceSelector` `kubernetes.io/metadata.name: kube-system` with `podSelector` `k8s-app: kube-dns`, then keep the database egress rule narrow. This fixes discovery without opening all outbound traffic.

</details>

<details>
<summary>3. A policy was intended to allow only frontend pods inside the monitoring namespace, but every pod in monitoring can connect. What is the likely YAML bug?</summary>

The likely bug is that `podSelector` and `namespaceSelector` were written as separate list items under `from`, which creates OR behavior. Separate peer entries mean "frontend pods" or "anything in monitoring," so every monitoring pod becomes allowed. Put both selectors in the same peer item to require AND behavior: the source must have the frontend label and live in a namespace matching the monitoring label. This is an indentation and dash placement issue, not a Kubernetes scheduling issue.

</details>

<details>
<summary>4. You need web pods to call a public payment API, app pods to call the database, and no other egress. How would you design the policies?</summary>

Start with default-deny egress for the namespace or for the selected tiers that need control. Add a DNS egress rule for pods that use names, because both the payment API and internal Services may require resolution. For web pods, add an `ipBlock` egress rule for the payment API ranges and the required port, usually TCP 443. For app pods, add an egress rule to database pods on the database port, and confirm the database ingress policy also allows app pods.

</details>

<details>
<summary>5. A production policy uses <code>namespaceSelector: {matchLabels: {env: production}}</code>, but it matches nothing. What do you verify?</summary>

Verify the labels on the namespace itself with `kubectl get namespace production --show-labels`. Namespace selectors match namespace labels, and Kubernetes does not invent arbitrary labels such as `env: production` just because the namespace is named production; the only label the control plane sets is `kubernetes.io/metadata.name`. Add the intended label or change the policy to use a label that already exists and is stable. After that, describe the policy and retest from a pod in the selected namespace.

</details>

<details>
<summary>6. A legacy manifest uses <code>apiVersion: extensions/v1beta1</code> for NetworkPolicy and is rejected by a Kubernetes {{exam-version cka}} API server. What is the fix?</summary>

Update the manifest to `apiVersion: networking.k8s.io/v1`. The `extensions/v1beta1` NetworkPolicy has not been served since Kubernetes 1.16, and the structure did not change when the API moved, so for ordinary policies the API version is the main change. Check the result with `kubectl apply --dry-run=server -f <file>` before you apply it for real. The underlying issue is API lifecycle removal, not a failure of the policy concept. <!-- exam-version-literal: historical 1.16 -->

</details>

<details>
<summary>7. You allow <code>192.168.0.0/16</code> with an <code>except</code> value of <code>10.0.0.0/24</code>, and the API server rejects it. Why?</summary>

Every `except` CIDR must be a strict subset of the parent `cidr` block, and the API server's validation error says exactly that: `` must be a strict subset of `cidr` ``. `10.0.0.0/24` is not part of `192.168.0.0/16`, so Kubernetes rejects the policy as invalid. Use an exception such as `192.168.1.0/24` if that is the range you need to subtract, or create separate rules for unrelated ranges. This validation prevents mathematically meaningless exceptions from entering the policy.

</details>

<details>
<summary>8. A rule lists <code>port: http</code> with <code>endPort: 8090</code>, and the API server rejects the policy. What is wrong, and how do you write a range?</summary>

`endPort` only extends a numeric `port`; the API server rejects it when `port` is a named port (`` may not be specified when `port` is non-numeric ``) or missing (`` may not be specified when `port` is not specified ``). Write the range as `port: 8080` with `endPort: 8090`, which allows 8080 to 8090 inclusive, or drop `endPort` and keep the named port if the container exposes one port called `http`. Remember that `protocol` defaults to TCP for either form.

</details>

## Hands-On Exercise

Exercise scenario: you build a small three-tier namespace and move it from default Kubernetes reachability to explicit tier-to-tier access, then lock down one tier's egress. The goal is not only to apply manifests, but to observe each transition: first everything can talk, then deny-all blocks every tier, a frontend-to-backend allow restores only that path, a backend-to-database allow completes the chain, a default-deny egress on the backend breaks its DNS, and a DNS allow plus a database egress allow restore it.

The exercise runs in a disposable kind cluster that Setup creates for this run only. kind's default network plugin, kindnet, enforces NetworkPolicy (see the landscape snapshot), so the cluster needs no extra CNI. Every Pod runs the `nginx:1.30-alpine` image, pinned by tag: nginx serves HTTP on port 80, and the image's Alpine base ships BusyBox `wget`, `nslookup` and `timeout`, so each Pod is both a server and a test client.

The commands of this exercise, from Setup through the drills to Cleanup, ran on 2026-12-31 on a GitHub-hosted runner: a one-node kind v0.33.0 cluster with the pinned Kubernetes v1.37.0 node image and a `kubectl` v1.37.3 client. Every command finished, and every `PASS` line named below appeared. The run did not need the recovery steps for a failed Setup, a lost Bash session or a Cleanup that stops, so those were not run. Drill 8's starter block is only a comment, so the run used its solution, and the drill commands check stored policies, not traffic. Record what your own cluster actually shows, and when it differs from an expected result, treat the difference as the thing to explain. <!-- exam-version-literal: example 1.37 -->

### Setup

You need Docker with a running daemon, kind v0.33.0, and a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block first refuses to run if this shell already records a lab cluster, so a second Setup cannot overwrite the first run's names. It checks the `kubectl` client minor and stops outside 1.36 to 1.38, checks that Docker answers, and records the ID of the Docker daemon that answered, writes it to a `docker-id` file in the run directory before creating the cluster, and so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. Each refusal prints its reason and leaves the block with a non-zero exit status, so a script or an `&&` chain that runs the exercise stops there instead of going on without a cluster. It makes a private, empty directory with `mktemp -d` and derives a per-run cluster name from that directory's random suffix, so two runs never share a name. It creates the cluster with the Docker provider from the `kindest/node:v1.37.0` image pinned by digest (the digest the kind v0.33.0 release notes publish for that image, recorded in `docs/pins/kubernetes.yaml`) and writes the cluster's kubeconfig only into the run's directory, so your usual kubeconfig is not changed. It then creates the `netpol-lab` namespace. <!-- exam-version-literal: example 1.36 1.38 -->

The block defines three helpers. `nplab` runs `kubectl` with this run's kubeconfig, its context `kind-<cluster name>`, the `netpol-lab` namespace, and a `kubectl` cache directory inside the run directory on every call, so discovery and HTTP caches for this cluster never land in your home directory. `nplab_expect succeeds|fails <pod> <command>` runs the command inside the Pod under an 8-second `timeout` and passes only when `kubectl exec` itself exits 0 and the Pod reports the expected outcome: the Pod prints `succeeds` or `fails` from the command's exit status, so a failed `kubectl` call (a wrong Pod name, an unreachable API server) exits non-zero and can never pass as `fails`. Before it runs the command, the Pod checks that `timeout` and the command exist and otherwise prints `missing-tool`, which never matches either expectation. A `fails` result still means only that the connection attempt failed: it is evidence of a policy block when a positive control shows the destination is up, which is why the tasks pair each blocked path with one, such as the server fetching its own page over loopback, which no NetworkPolicy can block. `nplab_wait` repeats that check every 2 seconds for about a minute, because the network plugin applies a policy change after your `apply` returns.

```bash
nplab() {
  command kubectl --kubeconfig "${NPLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$NPLAB_DIR/cache" \
    --context "kind-${NPLAB_CLUSTER:?run the Setup block first}" --namespace netpol-lab "$@"
}
nplab_expect() {  # usage: nplab_expect succeeds|fails <pod> <command to run inside the pod>
  local want=$1 pod=$2 out rc
  shift 2
  rc=0
  out=$(nplab exec "$pod" -- sh -c 'command -v timeout >/dev/null && command -v "$1" >/dev/null ||
    { echo missing-tool; exit 0; }; if timeout 8 "$@" >/dev/null 2>&1; then echo succeeds; else echo fails; fi' probe "$@") || rc=$?
  if [[ $rc -eq 0 && $out == "$want" ]]; then
    echo "PASS $want: $pod: $*"
  else
    echo "FAIL: expected $want, got exit $rc and output '$out': $pod: $*" >&2
    return 1
  fi
}
nplab_wait() {  # usage: nplab_wait succeeds|fails <pod> <command to run inside the pod>
  local attempt
  for attempt in {1..6}; do
    nplab_expect "$@" 2>/dev/null && return 0
    sleep 2
  done
  nplab_expect "$@"
}
nplab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${NPLAB_CREATED:-} || -n ${NPLAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${NPLAB_CLUSTER:-unknown}'; run nplab_cleanup first." >&2; false
elif [[ -z $nplab_minor || $nplab_minor -lt 36 || $nplab_minor -gt 38 ]]; then
  echo "kubectl client minor '${nplab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! docker info >/dev/null 2>&1; then
  echo 'This lab needs a running Docker daemon; start it first.' >&2; false
elif ! NPLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $NPLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset NPLAB_DOCKER_ID; false
else
  NPLAB_DIR=$(mktemp -d /tmp/cka-nplab.XXXXXXXX) &&
    NPLAB_CLUSTER=cka-nplab-$(printf %s "${NPLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$NPLAB_DOCKER_ID" > "$NPLAB_DIR/docker-id" &&
    printf 'NPLAB_DIR=%s\nNPLAB_CLUSTER=%s\nNPLAB_DOCKER_ID=%s\n' "$NPLAB_DIR" "$NPLAB_CLUSTER" "$NPLAB_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$NPLAB_CLUSTER" \
      --kubeconfig "$NPLAB_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    NPLAB_CREATED=true &&
    command kubectl --kubeconfig "$NPLAB_DIR/kubeconfig" --cache-dir "$NPLAB_DIR/cache" \
      --context "kind-$NPLAB_CLUSTER" create namespace netpol-lab &&
    nplab version
fi
```

Continue only when the block printed the `NPLAB_DIR=...`, `NPLAB_CLUSTER=...` and `NPLAB_DOCKER_ID=...` lines, kind printed `You can now use your cluster with:`, `namespace/netpol-lab created` appeared, and `nplab version` shows a server version of `v1.37.0`. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the empty directory with `kept_id=$(<"$NPLAB_DIR/docker-id"); rm -f "$NPLAB_DIR/docker-id" && rmdir "$NPLAB_DIR" && unset NPLAB_DIR NPLAB_CLUSTER NPLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$NPLAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$NPLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails, so the cluster can survive a failed Setup. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `NPLAB_CREATED=true` and then the Cleanup block below. If the listing succeeds and does not show the name, remove the run's directory with `rm -f "$NPLAB_DIR/kubeconfig"; kept_id=$(<"$NPLAB_DIR/docker-id"); rm -f "$NPLAB_DIR/docker-id" && rmdir "$NPLAB_DIR" && unset NPLAB_DIR NPLAB_CLUSTER NPLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$NPLAB_DIR/docker-id"; false; }`.

`nplab` refuses to run when `NPLAB_DIR` or `NPLAB_CLUSTER` is unset, so a new terminal cannot silently fall back to another cluster: Bash prints `NPLAB_DIR: run the Setup block first` and runs nothing. A later `-n kube-system` on an `nplab` command overrides its default namespace but never its kubeconfig or context. Each `nplab_expect` or `nplab_wait` line prints `PASS succeeds: ...` or `PASS fails: ...`; any `FAIL:` line means the cluster disagrees with the expected result, so stop and explain it before you continue.

### Task 1: Create the Tier Pods and Check Enforcement

Create one Pod per tier, a Service in front of the database so the backend can find it by name, and record the Pod IPs. Then read kindnet's log for the one startup failure it names, because a plugin that is not enforcing would make Task 3's blocked checks fail. The log check is a hint, not proof: Task 3's before-and-after traffic test is what proves enforcement.

```bash
nplab run frontend --image=nginx:1.30-alpine --labels=tier=frontend
nplab run backend --image=nginx:1.30-alpine --labels=tier=backend
nplab run database --image=nginx:1.30-alpine --labels=tier=database
nplab expose pod database --port=80
nplab wait --for=condition=Ready pod/frontend pod/backend pod/database --timeout=120s
NPLAB_BACKEND_IP=$(nplab get pod backend -o jsonpath='{.status.podIP}') &&
  NPLAB_DATABASE_IP=$(nplab get pod database -o jsonpath='{.status.podIP}') &&
  [[ -n $NPLAB_BACKEND_IP && -n $NPLAB_DATABASE_IP ]] &&
  printf 'backend=%s database=%s\n' "$NPLAB_BACKEND_IP" "$NPLAB_DATABASE_IP"

nplab -n kube-system get daemonset kindnet
if nplab_logs=$(nplab -n kube-system logs daemonset/kindnet); then
  grep -i 'skipping network policies' <<<"$nplab_logs" ||
    echo 'No "skipping network policies" line in the kindnet log.'
else
  echo 'Could not read the kindnet logs; fix that before you trust any policy result.' >&2
fi
```

Expected results: `pod/frontend created`, `pod/backend created`, `pod/database created`, `service/database exposed`, then three `condition met` lines. `kubectl expose pod` copies the database Pod's only label, `tier=database`, into the Service selector. The `printf` line shows two `10.244.0.x` addresses (kind's Pod range is `10.244.0.0/16`). The DaemonSet `kindnet` shows one desired and one ready Pod, and the log check prints `No "skipping network policies" line in the kindnet log.` If it prints a `skipping network policies` line instead, kindnet could not create its policy controller and is not enforcing policy on this cluster: stop, run Cleanup, and create a new cluster. A controller that was created can still fail later in its startup with a different log line, so if Task 3's blocked checks report `FAIL`, read the whole kindnet log for errors.

<details>
<summary>What this proves</summary>

The Pods give you three stable labels for policy selection, and the recorded IPs let you test pod-to-pod paths without DNS. The kindnet check is the first step of the debugging order from the lesson: before any selector question, look for evidence that the plugin enforces policy, then prove it with traffic. If an image pull fails, a Pod never becomes Ready; that is an environment problem, so fix it before you test anything.

</details>

### Task 2: Verify Default Connectivity

No policy exists yet, so every Pod is non-isolated in both directions. Prove the baseline from each tier, including a DNS lookup of the database Service from the backend.

```bash
nplab_expect succeeds frontend wget -q -O /dev/null -T 2 "http://${NPLAB_BACKEND_IP:?run Task 1 first}/"
nplab_expect succeeds frontend wget -q -O /dev/null -T 2 "http://${NPLAB_DATABASE_IP:?run Task 1 first}/"
nplab_expect succeeds backend wget -q -O /dev/null -T 2 "http://$NPLAB_DATABASE_IP/"
nplab_expect succeeds database wget -q -O /dev/null -T 2 "http://$NPLAB_BACKEND_IP/"
nplab_expect succeeds backend nslookup database.netpol-lab.svc.cluster.local
```

Expected results: five `PASS succeeds: ...` lines. The baseline also proves that `wget`, `nslookup` and `timeout` exist in the image, which is what makes every later `fails` result meaningful: the same command succeeded here, so a later failure, next to a positive control showing that the destination is still up, comes from the policy.

<details>
<summary>What this proves</summary>

This confirms the starting point: without a policy selecting a Pod, it is non-isolated for both directions. If any baseline check fails before any policy is applied, fix the Pod or cluster networking problem first. Do not continue into NetworkPolicy debugging until the flat-network baseline works, because otherwise you will misattribute an unrelated failure to policy logic.

</details>

### Task 3: Apply a Namespace-Wide Deny-All Ingress Policy

```bash
nplab apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: deny-all-ingress
spec:
  podSelector: {}
  policyTypes:
  - Ingress
EOF
nplab_wait fails frontend wget -q -O /dev/null -T 2 "http://${NPLAB_BACKEND_IP:?run Task 1 first}/"
nplab_expect fails backend wget -q -O /dev/null -T 2 "http://${NPLAB_DATABASE_IP:?run Task 1 first}/"
nplab_expect succeeds backend wget -q -O /dev/null -T 2 http://127.0.0.1/
nplab_expect succeeds database wget -q -O /dev/null -T 2 http://127.0.0.1/
nplab_expect succeeds backend nslookup database.netpol-lab.svc.cluster.local
```

Expected results: `networkpolicy.networking.k8s.io/deny-all-ingress created`, then `PASS fails` for both connections, `PASS succeeds` for both loopback controls, and `PASS succeeds` for the DNS lookup. Each blocked check takes about 2 seconds, because the policy drops packets silently and the client waits for its 2-second timeout instead of receiving a refusal. The loopback controls show that nginx is still serving in the backend and database Pods: a Pod's traffic to itself over loopback is outside what NetworkPolicy can block, so the two failures come from the policy, not from a stopped server.

<details>
<summary>What this proves</summary>

The empty root `podSelector` selects all Pods in the namespace, and `policyTypes: [Ingress]` with no ingress rules leaves them no allowed inbound sources. DNS still works because the policy does not touch egress and does not select CoreDNS, which lives in `kube-system`; the reply from CoreDNS belongs to a connection the backend opened, so it needs no ingress rule. If a connection still succeeds, check enforcement (Task 1) before rewriting the policy.

</details>

### Task 4: Allow Frontend to Backend on HTTP

```bash
nplab apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-frontend-to-backend
spec:
  podSelector:
    matchLabels:
      tier: backend
  policyTypes:
  - Ingress
  ingress:
  - from:
    - podSelector:
        matchLabels:
          tier: frontend
    ports:
    - protocol: TCP
      port: 80
EOF
nplab_wait succeeds frontend wget -q -O /dev/null -T 2 "http://${NPLAB_BACKEND_IP:?run Task 1 first}/"
nplab_expect fails database wget -q -O /dev/null -T 2 "http://$NPLAB_BACKEND_IP/"
```

Expected results: `networkpolicy.networking.k8s.io/allow-frontend-to-backend created`, `PASS succeeds` for frontend to backend, and `PASS fails` for database to backend.

<details>
<summary>What this proves</summary>

The first test confirms the intended allow path, while the second confirms the policy did not reopen backend ingress to every Pod. Because policies are additive, this policy does not remove the deny-all baseline; it adds one allowed ingress path for the backend Pods. A policy is not validated just because the allowed client works: you also need a negative test showing an unintended source remains blocked.

</details>

### Task 5: Allow Backend to Database

```bash
nplab apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-backend-to-database
spec:
  podSelector:
    matchLabels:
      tier: database
  policyTypes:
  - Ingress
  ingress:
  - from:
    - podSelector:
        matchLabels:
          tier: backend
    ports:
    - protocol: TCP
      port: 80
EOF
nplab_wait succeeds backend wget -q -O /dev/null -T 2 "http://${NPLAB_DATABASE_IP:?run Task 1 first}/"
nplab_expect fails frontend wget -q -O /dev/null -T 2 "http://$NPLAB_DATABASE_IP/"
```

Expected results: `networkpolicy.networking.k8s.io/allow-backend-to-database created`, `PASS succeeds` for backend to database, and `PASS fails` for frontend to database.

<details>
<summary>What this proves</summary>

This mirrors the previous allow rule but protects database Pods and allows only backend sources. The example uses port 80 because the lab Pod is nginx; a real database would use its own port, such as 5432 for PostgreSQL. The database policy does not mention frontend Pods at all: frontend reaches backend, backend reaches database, and the database stays unreachable from the frontend unless you explicitly add that path.

</details>

### Task 6: Lock Down Backend Egress and Watch DNS Break

Now isolate the backend for egress with no egress rules. Predict three results before you run the block: the backend's DNS lookup, the backend's connection to the database IP, and the frontend's connection to the backend.

```bash
nplab apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: backend-deny-egress
spec:
  podSelector:
    matchLabels:
      tier: backend
  policyTypes:
  - Egress
EOF
nplab_wait fails backend nslookup database.netpol-lab.svc.cluster.local
nplab_expect succeeds frontend nslookup database.netpol-lab.svc.cluster.local
nplab_expect fails backend wget -q -O /dev/null -T 2 "http://${NPLAB_DATABASE_IP:?run Task 1 first}/"
nplab_expect succeeds database wget -q -O /dev/null -T 2 http://127.0.0.1/
nplab_expect succeeds frontend wget -q -O /dev/null -T 2 "http://${NPLAB_BACKEND_IP:?run Task 1 first}/"
```

Expected results: `networkpolicy.networking.k8s.io/backend-deny-egress created`, then `PASS fails` for the backend's DNS lookup, `PASS succeeds` for the same lookup from the frontend, `PASS fails` for backend to database, `PASS succeeds` for the database loopback control, and `PASS succeeds` for frontend to backend. The backend's DNS check took about 5 seconds in the recorded run, because the resolver retries before it gives up; the helper stops it after 8 seconds at the latest. The frontend lookup is the positive control for DNS: CoreDNS and the Service record are healthy, so only the backend's path to CoreDNS is blocked.

<details>
<summary>What this proves</summary>

Egress isolation breaks name resolution first: the backend can no longer send its query to CoreDNS, even though CoreDNS is healthy, and the database ingress policy from Task 5 no longer helps because the backend's own egress now blocks the connection. Frontend to backend still works because egress isolation on the backend does not stop replies on a connection the frontend opened and the backend's ingress policy allowed. That is the two-sided rule in practice: each direction is decided by its own policies.

</details>

### Task 7: Allow DNS Egress to CoreDNS

```bash
nplab apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: backend-allow-dns
spec:
  podSelector:
    matchLabels:
      tier: backend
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
EOF
nplab_wait succeeds backend nslookup database.netpol-lab.svc.cluster.local
nplab_expect fails backend wget -q -O /dev/null -T 2 "http://${NPLAB_DATABASE_IP:?run Task 1 first}/"
nplab_expect succeeds database wget -q -O /dev/null -T 2 http://127.0.0.1/
```

Expected results: `networkpolicy.networking.k8s.io/backend-allow-dns created`, `PASS succeeds` for the DNS lookup, still `PASS fails` for backend to database, and `PASS succeeds` for the database loopback control.

<details>
<summary>What this proves</summary>

The DNS rule restores name resolution and nothing else: the lookup goes to the `kube-dns` Service IP, and the rule matches because it names the CoreDNS Pods and their port 53, after the Service address is translated to a CoreDNS Pod. The database connection still fails because no egress rule allows it yet. Splitting the two checks is the debugging habit from the lesson: name resolution and the data path are separate permissions.

</details>

### Task 8: Allow Backend Egress to the Database

```bash
nplab apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: backend-allow-database
spec:
  podSelector:
    matchLabels:
      tier: backend
  policyTypes:
  - Egress
  egress:
  - to:
    - podSelector:
        matchLabels:
          tier: database
    ports:
    - protocol: TCP
      port: 80
EOF
nplab_wait succeeds backend wget -q -O /dev/null -T 2 "http://${NPLAB_DATABASE_IP:?run Task 1 first}/"
nplab_expect succeeds backend wget -q -O /dev/null -T 2 http://database.netpol-lab.svc.cluster.local/
nplab_expect fails frontend wget -q -O /dev/null -T 2 "http://$NPLAB_DATABASE_IP/"
```

Expected results: `networkpolicy.networking.k8s.io/backend-allow-database created`, then `PASS succeeds` for the database IP, `PASS succeeds` for the database Service name, and `PASS fails` for frontend to database: opening the backend's egress changed nothing for the database's ingress.

<details>
<summary>What this proves</summary>

The full path now has every permission it needs: backend egress to DNS, backend egress to the database, and database ingress from the backend. The connection through the Service name works even though the rule names Pods, not the ClusterIP, because kindnet's policy engine checks packets after kube-proxy has translated the ClusterIP to the database Pod IP, as Module 5.5 also shows. The NetworkPolicy documentation leaves the order of address rewriting and policy processing to each implementation, so on another plugin, test this pattern rather than assume it.

</details>

### Task 9: Review Active Policies

```bash
nplab get networkpolicy
nplab describe networkpolicy deny-all-ingress backend-allow-dns
```

Expected results: six policies, `allow-backend-to-database`, `allow-frontend-to-backend`, `backend-allow-database`, `backend-allow-dns`, `backend-deny-egress` and `deny-all-ingress`, with their `POD-SELECTOR` column showing `<none>` for `deny-all-ingress` and the `tier=...` label for the others. In `describe`, `deny-all-ingress` shows `PodSelector: <none> (Allowing the specific traffic to all pods in this namespace)`, `Allowing ingress traffic:` followed by `<none> (Selected pods are isolated for ingress connectivity)`, `Not affecting egress traffic`, and `Policy Types: Ingress`. `backend-allow-dns` shows `To Port: 53/UDP` and `To Port: 53/TCP`, and a `To:` peer with both `NamespaceSelector: kubernetes.io/metadata.name=kube-system` and `PodSelector: k8s-app=kube-dns`.

<details>
<summary>What this proves</summary>

The describe output is your audit view: it shows which Pods each policy selects, which directions it affects, and how the API server stored each rule. The DNS policy shows both selectors under one `To:` peer, which is how you confirm AND logic without re-reading YAML indentation. For production practice, compare the output with the intended traffic matrix rather than treating the existence of policy objects as proof of safety.

</details>

**Card A: A NetworkPolicy with policyTypes Ingress and no ingress rules allows all ingress.** A learner selects web pods, sets policyTypes to Ingress only, omits any ingress field, and expects clients to keep reaching those pods.

<details>
<summary>Check your prediction</summary>

Failure layer: treating a listed direction with no rules as an open path. Next action: read a policyTypes entry of Ingress with no ingress rules as isolation that permits no inbound peers, then compare a later rule before you assume clients can still connect.

</details>

**Card B: `ingress: [{}]` is a deny-all rule.** A learner inserts one pair of braces under ingress while tightening a baseline and expects that object to block every inbound client.

<details>
<summary>Check your prediction</summary>

Failure layer: reading an empty rule object as a block-everything rule. Next action: treat `ingress: [{}]` as one rule with no peer or port limits, which permits inbound traffic for the selected pods, and use a missing ingress list when the goal is isolation without a matching rule.

</details>

**Card C: `from: []` allows pods in the same namespace only.** A learner clears the peer list on an HTTP rule and expects that form to admit only workloads that share the policy namespace.

<details>
<summary>Check your prediction</summary>

Failure layer: confusing an empty peer list with a same-namespace pod selector. Next action: read a missing or empty `from` field as a match for all sources, which `kubectl describe` shows as `From: <any> (traffic not restricted by source)`, and use an explicit pod selector when the peer set should be narrower than that.

</details>

**Card D: `from: [{podSelector: {}}]` selects only pods that have no labels.** A learner sees a selector with no matchLabels under from and expects it to match only workloads created without labels.

<details>
<summary>Check your prediction</summary>

Failure layer: reading an empty selector as a filter for unlabeled pods. Next action: treat `podSelector: {}` as a selector with no label constraints, which selects every pod in the policy namespace, and confirm that peer set with `kubectl describe` before you ship the manifest.

</details>

**Success Criteria**: Check each item only after an `nplab_expect` or `nplab_wait` line printed `PASS` for it.

- [ ] You checked the kindnet log for a policy-controller failure, then proved enforcement with a path that worked before deny-all and was blocked after it while its loopback control still succeeded.
- [ ] You verified default-allow behavior before applying any policy.
- [ ] You implemented a namespace-wide deny-all ingress baseline with `podSelector: {}`.
- [ ] You restored frontend-to-backend access without allowing database-to-backend access.
- [ ] You added a backend-to-database policy and explained why the database should not accept frontend traffic directly.
- [ ] You broke the backend's DNS with a default-deny egress policy, restored it with a DNS-only allow, and then allowed the database path.
- [ ] You used `kubectl describe networkpolicy` and at least one negative connectivity test to validate policy logic.

### Practice Drills

These drills give you smaller repetitions of the same exam muscle memory. Run them in this run's lab cluster after Task 9 and before Cleanup: they use `nplab`, so every command reaches only this cluster, and Cleanup removes everything they create. They check how the API server stored each policy with `describe`. To test the traffic too, use `nplab_expect` from a Pod as the tasks do: first show the path `succeeds` before the policy, then pair each `fails` result with a positive control, such as the destination fetching its own page over loopback, so a stopped server cannot pass as a policy block. The target times are suggestions for fluency, not grading requirements.

#### Drill 1: Deny All Ingress

```bash
# Create pod
nplab run test-pod --image=nginx:1.30-alpine --labels="app=test"

# Create deny-all ingress
nplab apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: deny-ingress
spec:
  podSelector:
    matchLabels:
      app: test
  policyTypes:
  - Ingress
EOF

# Verify
nplab describe networkpolicy deny-ingress

# Cleanup
nplab delete networkpolicy deny-ingress
nplab delete pod test-pod
```

#### Drill 2: Allow from Specific Pod

```bash
# Create pods
nplab run server --image=nginx:1.30-alpine --labels="role=server"
nplab run client --image=nginx:1.30-alpine --labels="role=client"
nplab run other --image=nginx:1.30-alpine --labels="role=other"

# Create policy allowing only client
nplab apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-client
spec:
  podSelector:
    matchLabels:
      role: server
  policyTypes:
  - Ingress
  ingress:
  - from:
    - podSelector:
        matchLabels:
          role: client
    ports:
    - port: 80
EOF

# Verify policy
nplab describe networkpolicy allow-client

# Cleanup
nplab delete networkpolicy allow-client
nplab delete pod server client other
```

#### Drill 3: Allow from Namespace

```bash
# Create namespace with label
nplab create namespace allowed
nplab label namespace allowed name=allowed

# Create pods
nplab run target --image=nginx:1.30-alpine --labels="app=target"
nplab run source --image=nginx:1.30-alpine -n allowed

# Create policy
nplab apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-namespace
spec:
  podSelector:
    matchLabels:
      app: target
  policyTypes:
  - Ingress
  ingress:
  - from:
    - namespaceSelector:
        matchLabels:
          name: allowed
EOF

# Verify
nplab describe networkpolicy allow-namespace

# Cleanup
nplab delete networkpolicy allow-namespace
nplab delete pod target
nplab delete namespace allowed
```

#### Drill 4: Egress with DNS

```bash
# Create pod
nplab run egress-test --image=nginx:1.30-alpine --labels="app=egress"

# Create egress policy with DNS
nplab apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: egress-dns
spec:
  podSelector:
    matchLabels:
      app: egress
  policyTypes:
  - Egress
  egress:
  # Allow DNS to the CoreDNS pods
  - to:
    - namespaceSelector:
        matchLabels:
          kubernetes.io/metadata.name: kube-system
      podSelector:
        matchLabels:
          k8s-app: kube-dns
    ports:
    - port: 53
      protocol: UDP
    - port: 53
      protocol: TCP
  # Allow HTTPS to any destination
  - to: []
    ports:
    - port: 443
EOF

# Verify
nplab describe networkpolicy egress-dns

# Cleanup
nplab delete networkpolicy egress-dns
nplab delete pod egress-test
```

#### Drill 5: Port-Specific Ingress

```bash
# Create pod
nplab run web --image=nginx:1.30-alpine --labels="app=web"

# Allow only ports 80 and 443
nplab apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: web-ports
spec:
  podSelector:
    matchLabels:
      app: web
  policyTypes:
  - Ingress
  ingress:
  - ports:
    - port: 80
      protocol: TCP
    - port: 443
      protocol: TCP
EOF

# Verify
nplab describe networkpolicy web-ports

# Cleanup
nplab delete networkpolicy web-ports
nplab delete pod web
```

#### Drill 6: IP Block Policy

```bash
# Create pod
nplab run ip-test --image=nginx:1.30-alpine --labels="app=ip-test"

# Create policy with IP block
nplab apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: ip-block
spec:
  podSelector:
    matchLabels:
      app: ip-test
  policyTypes:
  - Ingress
  ingress:
  - from:
    - ipBlock:
        cidr: 10.0.0.0/8
        except:
        - 10.0.1.0/24
EOF

# Verify
nplab describe networkpolicy ip-block

# Cleanup
nplab delete networkpolicy ip-block
nplab delete pod ip-test
```

#### Drill 7: Combined AND Selector

```bash
# Create namespace
nplab create namespace restricted
nplab label namespace restricted name=restricted

# Create pod
nplab run secure --image=nginx:1.30-alpine --labels="app=secure"

# Create policy with AND logic
nplab apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: and-policy
spec:
  podSelector:
    matchLabels:
      app: secure
  policyTypes:
  - Ingress
  ingress:
  - from:
    # AND: must be frontend pod IN restricted namespace
    - podSelector:
        matchLabels:
          role: frontend
      namespaceSelector:
        matchLabels:
          name: restricted
EOF

# Verify
nplab describe networkpolicy and-policy

# Cleanup
nplab delete networkpolicy and-policy
nplab delete pod secure
nplab delete namespace restricted
```

#### Drill 8: Challenge - Complete Network Isolation

Without looking at the solution, create a namespace named `secure`, run two pods named `app` and `db`, deny all ingress, allow the app pod to receive traffic from pods in any namespace, allow the database to receive only app traffic on 5432, verify with `kubectl describe`, and clean up everything. Use `nplab -n secure` so every command reaches this run's cluster and the `secure` namespace. The challenge is not speed alone; the goal is to keep the selector logic explainable while you type. If you cannot say which pod is selected by the root `podSelector`, pause before applying.

```bash
# YOUR TASK: Complete in under 7 minutes
```

<details>
<summary>Solution</summary>

```bash
# 1. Create namespace
nplab create namespace secure

# 2. Create pods
nplab -n secure run app --image=nginx:1.30-alpine --labels="tier=app"
nplab -n secure run db --image=nginx:1.30-alpine --labels="tier=db"

# 3. Deny all ingress
nplab -n secure apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: deny-all
  namespace: secure
spec:
  podSelector: {}
  policyTypes:
  - Ingress
EOF

# 4. Allow app from pods in any namespace
nplab -n secure apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-app
  namespace: secure
spec:
  podSelector:
    matchLabels:
      tier: app
  policyTypes:
  - Ingress
  ingress:
  - from:
    - namespaceSelector: {}
EOF

# 5. Allow db from app only
nplab -n secure apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-db
  namespace: secure
spec:
  podSelector:
    matchLabels:
      tier: db
  policyTypes:
  - Ingress
  ingress:
  - from:
    - podSelector:
        matchLabels:
          tier: app
    ports:
    - port: 5432
EOF

# 6. Verify
nplab -n secure get networkpolicy
nplab -n secure describe networkpolicy

# 7. Cleanup
nplab delete namespace secure
```

</details>

### Cleanup

Remove only what Setup created: this run's kind cluster (which also removes every exercise and drill object) and the run's private directory. The function refuses to run unless this session created the cluster and `NPLAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `NPLAB_DIR`, so a directory and a name restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by its per-run name with the Docker provider and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's `kubectl` cache directory, the kubeconfig, and the now empty directory. It never touches another kind cluster, your usual kubeconfig, or your own `kubectl` cache.

```bash
nplab_cleanup() {
  local clusters daemon recorded extra
  [[ ${NPLAB_CREATED:-} == true && -n ${NPLAB_CLUSTER:-} && -d ${NPLAB_DIR:-} && -n ${NPLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $NPLAB_DIR =~ ^/tmp/cka-nplab\.[[:alnum:]]{8}$ ||
    $NPLAB_CLUSTER != "cka-nplab-$(printf %s "${NPLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$NPLAB_DIR and $NPLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$NPLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$NPLAB_DOCKER_ID" ]]; then
    echo "The daemon record $NPLAB_DIR/docker-id is missing or differs from NPLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run nplab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$NPLAB_CLUSTER" --kubeconfig "$NPLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $NPLAB_DIR until deletion of $NPLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$NPLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $NPLAB_CLUSTER; run nplab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$NPLAB_DIR/cache" &&
    rm -f -- "$NPLAB_DIR/kubeconfig" &&
    if ! extra=$(find "$NPLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $NPLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$NPLAB_DIR/docker-id" && rmdir -- "$NPLAB_DIR" || { printf '%s\n' "$recorded" > "$NPLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $NPLAB_CLUSTER and $NPLAB_DIR."
  unset NPLAB_CREATED NPLAB_CLUSTER NPLAB_DIR NPLAB_DOCKER_ID NPLAB_BACKEND_IP NPLAB_DATABASE_IP nplab_minor nplab_logs
  unset -f nplab nplab_expect nplab_wait
}
if ! nplab_cleanup; then
  echo "nplab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected result: kind prints `Deleting cluster "cka-nplab-..."`, then the final line reads `Removed kind cluster cka-nplab-<suffix> and /tmp/cka-nplab.<suffix>.` There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. Deleting the cluster also removes every Pod, Service, namespace and policy the tasks and drills created, because they exist only inside this run's cluster. If `rmdir` reports that the directory is not empty, you saved other files there: move them out, leave the directory itself in place, and run `nplab_cleanup` again. The cluster is already gone, so kind finds no nodes to delete, the listing confirms that the name is absent, and the function then removes the empty directory and resets the shell variables, so a later Setup can start a new run. Do not remove the directory by hand: `nplab_cleanup` refuses to run without it, and Setup refuses to run while the variables are still set. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `rm -f "$NPLAB_DIR/kubeconfig" "$NPLAB_DIR/kubeconfig.lock"` and run the Cleanup block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, recover in a new one with the `NPLAB_DIR=...`, `NPLAB_CLUSTER=...` and `NPLAB_DOCKER_ID=...` lines Setup printed (if you no longer have them, `ls -d /tmp/cka-nplab.*` shows run directories, and each cluster name is `cka-nplab-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `NPLAB_DOCKER_ID=$(<"$NPLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone). Set the variables to those values, confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `NPLAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and it deletes the cluster with `KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$NPLAB_CLUSTER" --kubeconfig "$NPLAB_DIR/kubeconfig"` through the run's own kubeconfig, so kind never touches your usual kubeconfig. Do this only for a run directory and cluster you know this exercise created.

## Learner check

> Read "additive" literally. Kubernetes NetworkPolicy does not have an explicit deny rule that wins over an allow rule, and there is no rule ordering like you may have seen in perimeter firewalls.

## Sources

Each entry names what it backs. Kubernetes behaviour was checked on 2026-12-02 against the current kubernetes.io pages (which serve the Kubernetes 1.37 documentation), the v1.37.0 source tag, and the 1.35 to 1.37 changelogs; kind behaviour against the kind v0.33.0 release notes and source; the snapshots against each project's repository on the same date. <!-- exam-version-literal: historical 1.35 1.37 -->

- [CKA Curriculum v1.37 (CNCF)](https://github.com/cncf/curriculum/blob/main/CKA_Curriculum_v1.37.pdf) — "Define and enforce Network Policies" under Services and Networking (20%). <!-- exam-version-literal: example 1.37 -->
- [Network Policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/) — isolation per direction and additive policies, node-local traffic always allowed and a pod never blocking itself, `from` and `to` behaviour with AND and OR peers, `ipBlock` for cluster-external IPs and undefined address-rewrite ordering, the default policies, TCP, UDP and SCTP (SCTP only with a plugin that supports SCTP policies) with undefined ICMP behaviour, `endPort` (stable since 1.25) and its rules, targeting a namespace by `kubernetes.io/metadata.name`, asynchronous enforcement, undefined `hostNetwork` behaviour, what the API cannot do (including blocking loopback traffic), the two sorts of isolation (the first policy that selects a pod for a direction isolates it), and implementation-defined effects on existing connections. <!-- exam-version-literal: historical 1.25 -->
- [Declare Network Policy](https://kubernetes.io/docs/tasks/administer-cluster/declare-network-policy/) and the [NetworkPolicy API reference](https://kubernetes.io/docs/reference/kubernetes-api/networking/network-policy-v1/) — the task flow and the object fields used above.
- [NetworkPolicy types, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/networking/v1/types.go) — an empty root `podSelector` selects every pod in the namespace, named and numeric `port`, the `endPort` rules, and empty or missing `from`, `to` and `ports` matching everything. [NetworkPolicy defaulting, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/networking/v1/defaults.go) — an omitted or empty `policyTypes` becomes `[Ingress]`, plus `Egress` only when the policy has at least one egress rule, and an omitted `protocol` becomes TCP. [NetworkPolicy validation, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/networking/validation/validation.go) — `` must be a strict subset of `cidr` `` for `except`, and the `endPort` errors (`` may not be specified when `port` is non-numeric ``, `` may not be specified when `port` is not specified ``, `` must be greater than or equal to `port` ``). [kubectl describe, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/describe/describe.go) — the `describe networkpolicy` lines quoted in the lesson and Task 9. <!-- exam-version-literal: example 1.37 -->
- [Namespaces: automatic labelling](https://kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/#automatic-labelling) — the immutable `kubernetes.io/metadata.name` label.
- [DNS for Services and Pods](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/) and [Debugging DNS Resolution](https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/) — Service names resolved through cluster DNS, the `kube-dns` Service and the `k8s-app=kube-dns` CoreDNS Pods, as Modules 3.3 and 5.5 also teach.
- [Deprecated API Migration Guide](https://kubernetes.io/docs/reference/using-api/deprecation-guide/) — `extensions/v1beta1` NetworkPolicy no longer served as of v1.16. [Kubernetes v1.7 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.7.md) — NetworkPolicy promoted from `extensions/v1beta1` to `networking.k8s.io/v1` with its structure unchanged. <!-- exam-version-literal: historical 1.16 -->
- [Feature gates (removed)](https://kubernetes.io/docs/reference/command-line-tools-reference/feature-gates-removed/) — `NetworkPolicyEndPort` alpha in 1.21, beta from 1.22 and stable from 1.25; `SCTPSupport` stable from 1.20. <!-- exam-version-literal: historical 1.21 1.22 1.25 1.20 -->
- [Kubernetes v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md), [v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) and [v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) — searched for "NetworkPolicy", "network policy" and "netpol" with no match, so no NetworkPolicy change in these releases. <!-- exam-version-literal: historical 1.35 1.36 1.37 -->
- [Version Skew Policy: kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl is supported within one minor version of `kube-apiserver`, so 1.36 to 1.38 for the 1.37 lab cluster. <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- [kind v0.24.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.24.0) — out-of-the-box network policy support via `kube-network-policies`, and disabling the default CNI as an unsupported power-user option ([kind configuration: disable default CNI](https://kind.sigs.k8s.io/docs/user/configuration/#disable-default-cni)). [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` digest used by the lab (also in `docs/pins/kubernetes.yaml`). [kindnetd, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/kindnetd/cmd/kindnetd/main.go) — the embedded `kube-network-policies` controller with only the standard NetworkPolicy evaluator, `FailOpen: true`, and the `skipping network policies` log lines.
- [kube-network-policies README](https://github.com/kubernetes-sigs/kube-network-policies/blob/main/README.md) — the network policy controller kindnet and the Flannel chart embed, with separate deployment for ClusterNetworkPolicy.
- Network Policy API project: [website](https://network-policy-api.sigs.k8s.io/), [v0.2.0](https://github.com/kubernetes-sigs/network-policy-api/releases/tag/v0.2.0) (ClusterNetworkPolicy replaces AdminNetworkPolicy and BaselineAdminNetworkPolicy, `tier` Admin or Baseline, `Allow` renamed `Accept`), [v0.3.0](https://github.com/kubernetes-sigs/network-policy-api/releases/tag/v0.3.0) (`v1beta1` as the storage version, `v1alpha2` still served), [v0.3.1](https://github.com/kubernetes-sigs/network-policy-api/releases/tag/v0.3.1) (released 2026-11-19), and the [v0.3.1 ClusterNetworkPolicy CRD](https://github.com/kubernetes-sigs/network-policy-api/blob/v0.3.1/config/crd/standard/policy.networking.k8s.io_clusternetworkpolicies.yaml) (group `policy.networking.k8s.io`, cluster scope, actions `Accept`, `Deny` and `Pass`).
- Landscape snapshot sources, checked 2026-12-02: [Flannel README](https://github.com/flannel-io/flannel/blob/master/README.md) (no native enforcement; `netpol.enabled` deploys kube-network-policies), [Calico README](https://github.com/projectcalico/calico/blob/master/README.md) (data planes and network policy support), [Cilium README](https://github.com/cilium/cilium/blob/main/README.rst) (eBPF datapath, identity-aware L3-L7 policy), and the archived [Weave Net repository](https://github.com/weaveworks/weave). These agree with the snapshot in Module 1.2.
- [nginx Docker Official Image](https://hub.docker.com/_/nginx) — the `1.30-alpine` tag used by every lab Pod, built on Alpine Linux, whose BusyBox provides `wget`, `nslookup` and `timeout`.

## Next Module

[Module 3.7: CNI & Cluster Networking](../module-3.7-cni/) - Take your knowledge of Network Policies to the next tier by tearing down the abstraction layer and discovering how different Container Network Interfaces physically manipulate IP tables and eBPF filters to implement these logical configurations under the hood.
