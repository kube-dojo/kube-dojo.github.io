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

---

## What You'll Be Able to Do

After completing this module, you will be able to:

1. **Design** and **implement** ingress and egress NetworkPolicies that enforce least-privilege pod communication for complex microservices in a Kubernetes v1.35+ cluster.
2. **Diagnose** and **debug** connectivity failures caused by missing, overlapping, or overly restrictive policies.
3. **Evaluate** default-deny architectures and selectively allow required traffic flows while maintaining strict zero-trust security postures.
4. **Audit** existing NetworkPolicies to identify security gaps that permit lateral movement and remediate them effectively.

---

## Why This Module Matters

Hypothetical scenario: your web tier needs the API, and the API needs the database. If someone compromises the web Pod, can they bypass the API and connect straight to the database? An HTTP 200 from the API tells you nothing about that second path. You'll test both.

In a Kubernetes v1.35+ cluster, the native NetworkPolicy API describes the connections you intend to allow. A network plugin must enforce those rules. Keep application authentication and workload identity in place even on an allowed path. For a separate example of a sensitive destination, see [node metadata](/k8s/cks/part1-cluster-setup/module-1.4-node-metadata/).

---

## The Default Problem

By default, NetworkPolicy places no restrictions on Pod traffic. The arrows below show where a Pod could initiate a connection if routing and listeners are in place and no other control intervenes. They say nothing about application permissions.

```mermaid
flowchart TD
    subgraph Cluster["DEFAULT KUBERNETES NETWORKING (Without NetworkPolicies)"]
        W[Web Pod] <--> A[API Pod]
        A <--> D[DB Pod]
        W <--> D
        Att[Attacker Pod] <--> Any[Any Pod]
        Any <--> Sec[Secrets Pod]
        Att <--> Sec
        W <--> Att
    end

    classDef danger fill:#ffcccc,stroke:#cc0000,stroke-width:2px,color:#000;
    class Att danger;

    note1[No policy limits peer selection]
    note2[Web can try DB directly]
    note3[No network segmentation]

    Att -.- note1
    Att -.- note2
    Att -.- note3
```

The diagram is intentionally blunt because the default is easy to underestimate. A namespace boundary is an administrative boundary for object names and RBAC scoping; it is not automatically a packet filter. A Service name such as `db.production.svc.cluster.local` might feel internal, but any pod that can resolve it and route to the backing endpoints can try to connect unless a policy, service mesh, host firewall, or application control says otherwise.

For a new Pod-to-Pod connection, check **both** the source's egress and the destination's ingress. Each direction is open by default. Once the network plugin enforces a policy selecting a Pod for that direction, the union of matching rules determines what it permits. Policy changes take time to reach the plugin. Replies to allowed connections are implicitly allowed. Traffic between a Pod and its own node is also allowed. This exception concerns the node itself, not every other Pod running on it.

This distinction matters during audits because teams often say "we have a default deny" when they really have only an ingress default deny. That policy protects selected pods from unsolicited inbound connections, but it does not stop those same pods from calling arbitrary internal or external destinations. For lateral movement prevention, data exfiltration control, and metadata endpoint protection, egress policy deserves the same level of attention as ingress.

Pause and predict: if a namespace contains `web`, `api`, and `db` pods, and you apply only an ingress default-deny policy, which traffic directions are blocked and which directions still remain possible from a compromised `web` pod? Write your prediction in two columns before you read the next section, because that habit catches many NetworkPolicy mistakes.

The practical lesson is that NetworkPolicy is not an on-off switch for a namespace. It is a set of selectors that isolate matching pods in chosen directions and a set of allow rules that add back approved communication. If a pod is not selected, or if a direction is not controlled, Kubernetes does not infer the security posture you intended from the policy name.

---

## NetworkPolicy Fundamentals

A `NetworkPolicy` is a resource in the `networking.k8s.io/v1` API group. It describes which pods are selected, which traffic directions are controlled, which peers are allowed, and which ports are open. The object is namespace-scoped, so a policy created in `production` cannot directly select pods in `staging`, although its peer rules can match traffic from other namespaces through a `namespaceSelector`.

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: example
  namespace: default
spec:
  # Which pods this policy applies to
  podSelector:
    matchLabels:
      app: web

  # Which directions to control
  policyTypes:
  - Ingress  # Incoming traffic
  - Egress   # Outgoing traffic

  # What's allowed IN
  ingress:
  - from:
    - podSelector:
        matchLabels:
          app: frontend
    ports:
    - port: 80

  # What's allowed OUT
  egress:
  - to:
    - podSelector:
        matchLabels:
          app: database
    ports:
    - port: 5432
```

Read the manifest from the inside out. The top-level `spec.podSelector` answers "which local pods become subject to this policy?" The `policyTypes` field answers "which directions become isolated?" The `ingress.from`, `egress.to`, and `ports` rules answer "which packets are allowed back through the wall?" If you reverse the target selector and the peer selector, the policy may be valid YAML while protecting the wrong workload.

NetworkPolicies operate at network layers 3 and 4, so the native API can match peers and ports but not HTTP paths, JWT claims, gRPC methods, or SQL commands. A rule can allow TCP port 8080 from `app: frontend` to `app: api`; it cannot allow only `GET /healthz` while blocking `POST /admin`. If you need layer 7 decisions, you must add another control such as an ingress gateway, service mesh policy, application authorization, or a CNI-specific extension.

The enforcement path is also important. The Kubernetes API server stores the policy, but kube-proxy does not enforce it, and the API server does not reject traffic. Enforcement is implemented by a CNI plugin such as Calico, Cilium, or another provider that supports NetworkPolicy. On clusters using a networking implementation without policy enforcement, the YAML may apply cleanly while packets continue to flow exactly as before.

Use this mental model when reading any NetworkPolicy under exam pressure. It keeps the target, direction, peer, and port decisions separate, which is important because a policy can be syntactically valid while still answering one of those questions incorrectly.

```mermaid
graph TD
    NP["NetworkPolicy Mental Model"] --> PS["podSelector:<br/>WHO does this policy apply to?<br/>(Empty = all pods in namespace)"]
    NP --> PT["policyTypes:<br/>WHAT traffic directions to control?<br/>- Ingress only<br/>- Egress only<br/>- Both"]
    NP --> IF["ingress.from:<br/>WHO can send traffic TO selected pods?"]
    NP --> ET["egress.to:<br/>WHERE can selected pods send traffic?"]
    NP --> P["ports:<br/>WHICH ports are allowed?<br/>(Omit = all ports)"]

    NP -.-> Crit["No rules for a selected direction?<br/>This policy contributes no allows there."]

    style Crit fill:#ffcccc,stroke:#ff0000,stroke-width:2px,color:#000
```

The phrase "policies are additive" means that Kubernetes never subtracts an allow rule with a later deny rule in the native API. If two policies select the same pod for ingress, the allowed ingress traffic is the union of both policies. This is unlike many firewall systems where rule order matters, and it is why native NetworkPolicy has no explicit deny statement; you deny by isolating first, then allowing only what should pass.

Before running this in a real cluster, what output do you expect if a policy selects `app: api` for ingress but another policy also selects `app: api` and allows traffic from `namespaceSelector: {}`? The correct prediction is that the broader policy wins as part of the union, not because it has priority, but because all matching allows are combined.

That additive model creates a useful audit tactic. When traffic is unexpectedly allowed, do not stare only at the policy you just wrote. List every policy in the namespace, identify which ones select the destination pod for ingress or the source pod for egress, and then union the matching rules mentally. The bug is often a second policy with a wider selector, a namespace label that matches too broadly, or a missing default-deny baseline.

---

## Essential Patterns

Start from a working connection so you can measure the effect of isolation. In a disposable namespace, isolate one direction, then add one required path at a time. If a request fails, check name resolution, the destination listener and routing as well as policy. The examples below are separate designs. Only the hands-on exercise should be applied as a sequence.

### Pattern 1: Default Deny All

The cornerstone pattern is a default-deny policy that selects all pods in a namespace. Use an empty `podSelector: {}` when you mean every pod in the policy's own namespace. An empty selector is not a wildcard across the cluster; it is scoped to the namespace named in `metadata.namespace`, which is exactly why teams often apply this pattern as part of namespace bootstrap.

Use this first manifest when you want to block inbound connections to every pod in the namespace while leaving outbound traffic untouched. It is a common starting point for web-facing workloads where you need to control who can reach the service before you begin tightening the service's own egress.

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-ingress
  namespace: secure
spec:
  podSelector: {}  # All pods
  policyTypes:
  - Ingress
```

Use the second manifest when outbound reach is the risk you are trying to reduce, such as preventing compromised workloads from scanning internal services or contacting external endpoints. It does not protect the pods from inbound callers, so pair it with ingress isolation when both directions matter.

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-egress
  namespace: secure
spec:
  podSelector: {}
  policyTypes:
  - Egress
```

Use the third manifest when the namespace should start from a fully isolated posture and every approved path must be added intentionally. This is the strictest baseline and the easiest one to audit, but it requires you to account for DNS, telemetry, time synchronization, and every real application dependency.

```yaml
# Deny BOTH ingress and egress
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

Compare an omitted rule list with a list containing one empty rule. With `Ingress` selected, `ingress: []` contributes no allows. In contrast, `ingress: [{}]` permits every source on every port. A more restrictive policy cannot cancel that permission.

### Pattern 2: Allow Specific Pod-to-Pod

After isolation, you add a specific service path. In this example, the destination is the API pod set, and the source is the frontend pod set. The target selector lives at `spec.podSelector`; the source selector lives under `ingress.from`. Swapping those fields is a common review finding because the policy will still apply but it will control a different pod group than intended.

```yaml
# Allow frontend pods to access api pods on port 8080
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-frontend-to-api
  namespace: production
spec:
  podSelector:
    matchLabels:
      app: api
  policyTypes:
  - Ingress
  ingress:
  - from:
    - podSelector:
        matchLabels:
          app: frontend
    ports:
    - protocol: TCP
      port: 8080
```

The rule allows only TCP port 8080, so the same frontend pod is not automatically allowed to reach every port on the API pod. If the API exposes metrics on a second port, add a separate rule or a second port entry after deciding whether the same source should have that access. Treat ports as part of the contract, not as an implementation detail to leave open by default.

### Pattern 3: Allow from Namespace

Namespace selectors are useful when the source is an administrative group rather than a single application label. Monitoring, ingress controllers, backup agents, and security scanners often live in their own namespaces, so allowing from the namespace can be clearer than copying pod labels into every policy. The tradeoff is that namespace labels become security-sensitive data, and an overly broad namespace selector can grant access to every pod in that namespace.

```yaml
# Allow any pod from 'monitoring' namespace
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-from-monitoring
  namespace: production
spec:
  podSelector:
    matchLabels:
      app: web
  policyTypes:
  - Ingress
  ingress:
  - from:
    - namespaceSelector:
        matchLabels:
          kubernetes.io/metadata.name: monitoring
```

In Kubernetes v1.35+, namespaces have the stable `kubernetes.io/metadata.name` label. Kubernetes sets its immutable value to the namespace name. A custom `name: monitoring` label could be missing from `monitoring` or present on several other namespaces. This rule allows every Pod in `monitoring` to reach the selected web Pods on all ports.

### Pattern 4: Allow to External CIDR

Egress policy becomes practical when a pod needs a small set of external destinations. The native API supports `ipBlock` rules, including an `except` list, which lets you describe CIDR-based destinations. This is appropriate for stable external ranges, private service endpoints, or broad allow-with-exceptions patterns, but it is a poor fit for SaaS destinations whose IP addresses change frequently unless your organization maintains an approved egress gateway.

```yaml
# Allow egress to specific IP range
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-external-api
  namespace: production
spec:
  podSelector:
    matchLabels:
      app: backend
  policyTypes:
  - Egress
  egress:
  - to:
    - ipBlock:
        cidr: 10.0.0.0/8
        except:
        - 10.0.1.0/24  # Except this subnet
    ports:
    - port: 443
```

`ipBlock` rules evaluate the source or destination address seen by the CNI at enforcement time. If traffic has already passed through a proxy, NAT gateway, ingress controller, or node-local redirection point, the original client address may not be the address the policy sees. This is why CIDR policy should be tested in the actual traffic path instead of only being reviewed as a static YAML object.

What would happen if you create a default-deny-egress policy but forget to add a DNS allow rule, then deploy an application that connects to `postgres.database.svc.cluster.local`? The application may report a database connection failure even though the real failure happens earlier, during name resolution, which is why DNS should be tested explicitly whenever you restrict egress.

### Pattern 5: Allow DNS (Critical)

If an egress-isolated application uses cluster DNS, trace the path to its resolver. A rule for the database port cannot also carry a DNS query to another destination. This example assumes queries reach DNS Pods in `kube-system` with the label shown.

```yaml
# Permit queries to this cluster's DNS Pods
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
    - port: 53
      protocol: UDP
    - port: 53
      protocol: TCP
```

Check the resolver in the client’s `/etc/resolv.conf` and the actual DNS Service, endpoints and Pod labels. A node-local cache can change the path. Widening the namespace selector to `{}` would trust Pods with that label in any namespace.

---

## Combining Selectors

Each hyphen under `from` or `to` starts another way to match a peer. Compare these two alternative `spec` fragments. In the first, the separate `podSelector` looks only in the policy’s own namespace.

```yaml
# OR: Allow from EITHER namespace OR pods with label
ingress:
- from:
  - namespaceSelector:
      matchLabels:
        env: prod
  - podSelector:
      matchLabels:
        role: frontend
---
# AND: Allow from pods with label IN namespace with label
ingress:
- from:
  - namespaceSelector:
      matchLabels:
        env: prod
    podSelector:
      matchLabels:
        role: frontend
```

The first rule has two peer entries, so a source can match either one. A pod with `role: frontend` in the same namespace as the policy can match the pod selector, and any pod in a namespace labeled `env: prod` can match the namespace selector. The second rule has one peer entry with both selectors, so a source must be a frontend pod and must also be in a namespace labeled `env: prod`.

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

Try a counterexample. A frontend Pod lives in the policy's own namespace, labeled `env: test`. The first rule admits it by role alone. The second excludes it because its namespace fails the `env: prod` test.

Stop and think: you apply a default-deny-ingress policy to a namespace, then create an allow rule for `app: frontend` to reach `app: api`. A new pod labeled `app: debug` can still reach `app: api`. Which other policy could explain that result, and how would the answer change if the debug pod were running in a namespace with a broad monitoring label?

Selector logic also has a namespace default that surprises people. A bare `podSelector` under `ingress.from` selects pods in the same namespace as the policy, not pods anywhere in the cluster. To match pods in another namespace, combine it with a `namespaceSelector`. That means cross-namespace rules should be explicit about both the namespace boundary and the pod identity unless the intended source really is every pod in the selected namespace.

For audits, build a small matrix before editing YAML. Put destinations on the rows, approved sources on the columns, and write the exact labels that prove each source identity. If the matrix cell says "monitoring namespace and Prometheus pods," the YAML should contain both selectors in one peer entry. If the cell says "any pod in monitoring namespace," then a namespace selector alone may be correct, but that is a broader trust decision.

---

## Practice Scenarios and Debugging Workflow

For each policy, identify the protected Pods, direction, peer and port. Assume no other policies apply unless stated.

### Scenario 1: Isolate Database

A database needs to answer API requests but may have no reason to initiate connections to other workloads. Here the API clients are in the same namespace as the database.

```yaml
# Only API pods can reach database on port 5432
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: db-isolation
  namespace: production
spec:
  podSelector:
    matchLabels:
      app: database
  policyTypes:
  - Ingress
  - Egress
  ingress:
  - from:
    - podSelector:
        matchLabels:
          app: api
    ports:
    - port: 5432
  egress: []  # No outgoing connections granted by this policy
```

The database can reply on the allowed TCP connection without a separate egress rule. It cannot initiate a new connection to an ordinary DNS Pod under this policy alone. Traffic to its own node remains possible, and another matching policy could add egress permissions.

### Scenario 2: Multi-tier Application

A classic three-tier application needs chained policies because each tier has a different trust relationship. The web tier should be reachable from the ingress controller, the API tier should be reachable from the web tier, and the database tier should be reachable from the API tier. If the web tier is compromised, the attacker should not be able to skip the API and connect directly to the database just because both pods share a namespace.

### Policy 1: Web Tier

```yaml
# Web tier: any Pod in the ingress-nginx namespace on TCP 80
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: web-policy
  namespace: app
spec:
  podSelector:
    matchLabels:
      tier: web
  policyTypes:
  - Ingress
  ingress:
  - from:
    - namespaceSelector:
        matchLabels:
          kubernetes.io/metadata.name: ingress-nginx
    ports:
    - port: 80
```

This permits every Pod in `ingress-nginx` on TCP 80. To restrict it to controller Pods, put a `podSelector` matching their verified labels alongside `namespaceSelector` in the same peer. Check how the plugin handles `hostNetwork` if the controller uses it.

### Policy 2: API Tier

```yaml
# API tier: only from web tier
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: api-policy
  namespace: app
spec:
  podSelector:
    matchLabels:
      tier: api
  policyTypes:
  - Ingress
  ingress:
  - from:
    - podSelector:
        matchLabels:
          tier: web
    ports:
    - port: 8080
```

If the web tier moves to another namespace, this same-namespace peer stops matching. The manifest stays valid. Add a namespace selector in the same peer as `tier: web` to identify the new source.

### Policy 3: DB Tier

```yaml
# DB tier: only from API tier
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: db-policy
  namespace: app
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
          tier: api
    ports:
    - port: 5432
```

Pause and predict: in the multi-tier policy above, the web tier allows ingress from the `ingress-nginx` namespace. If an attacker compromises a pod in that namespace that is not the ingress controller, would it get access to the web tier? Your answer should mention namespace labels, pod labels, and whether the policy uses one selector or both.

### Scenario 3: Exclude a Metadata Address from an Allow Rule

An `except` entry subtracts addresses from one CIDR. It cannot override a second allow rule, the own-node exception or a rewrite that changes the destination seen by the plugin. Verify the actual path and use provider controls to restrict metadata access.

```yaml
# Allow the IPv4 range except for one metadata address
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

Be careful with broad `0.0.0.0/0` egress rules. They can be useful as a transition step when the immediate objective is only to block metadata, but they still allow almost every other destination. A mature design usually routes outbound internet access through a controlled egress path, uses workload identity instead of node metadata where possible, and narrows external destinations when the application contract is stable enough.

When traffic fails, follow a diagnostic order instead of guessing. First confirm that the target pod labels match `spec.podSelector`. Then list every policy in the namespace and identify which policies select the target for ingress or the source for egress. After that, test DNS separately from TCP reachability, because a name-resolution failure can make a valid allow rule look broken.

Identify the networking implementation from the cluster configuration and check that policy enforcement is enabled. Looking for a Pod name in `kube-system` can miss [Calico in `calico-system`](https://docs.tigera.io/calico/latest/operations/troubleshoot/component-logs). Even finding a running agent doesn't establish that it enforces this policy. Test a known working path before and after isolation.

Use a Service name for the DNS test. An ordinary Pod name alone doesn't create a Service record. Compare the Service's EndpointSlices with the intended backend, then use a client in the relevant namespace to test the listener. You'll do this with `web` and `api` in the exercise.

---

## Auditing Existing Policies

Auditing NetworkPolicies is different from writing a new policy because you inherit someone else's labels, naming habits, and exceptions. Start by inventorying pods, Services, namespaces, and policies together, then classify each policy by destination pod set and controlled direction. That classification matters because a policy named `deny-all` may select only one application, while a policy named `allow-monitoring` may accidentally allow an entire platform namespace.

The first audit question is whether every sensitive pod is isolated for ingress, egress, or both. A database pod with no matching ingress policy is still open to the namespace and cluster according to the default model. A job runner with no matching egress policy can still reach internal services and external endpoints. Do not infer isolation from namespace names, team names, or policy intent; infer it only from selectors that actually match pods.

The second question is whether each allow rule maps to a real application dependency. If an API server needs PostgreSQL on port 5432, the policy should name the API source, the database destination, and that port. If a rule omits ports, allows an entire namespace, or uses `0.0.0.0/0`, ask whether that breadth is an intentional contract or a shortcut created during an outage. The answer changes whether you keep, narrow, or replace the rule.

The third question is who controls the labels that grant access. A `namespaceSelector` is only as strong as the process that assigns namespace labels, and a `podSelector` is only as strong as deployment ownership and admission controls. If any team can label a namespace `network-access=trusted`, that label is not a security boundary. Policy audits should therefore include label governance, not just manifest syntax.

Egress review deserves its own pass because it exposes hidden dependencies. DNS, metrics, tracing, package mirrors, object storage, and cloud APIs may all appear only when traffic is blocked. Instead of opening broad egress after the first failure, record the failing destination, decide whether it is a legitimate dependency, and then add the narrowest rule that satisfies it. That sequence turns debugging into documentation.

Testing should include both positive and negative probes. A successful `web` to `api` connection proves the required path works, but it does not prove `web` cannot reach `db`. A denied probe should be chosen deliberately from the threat model, such as a frontend pod trying a database port or a workload attempting the metadata endpoint. Keep those probes with the policy change so future reviewers can repeat the evidence.

Native Kubernetes does not standardize policy verdict logs, so audit depth depends on the CNI. Cilium, Calico, and managed cloud CNIs expose different troubleshooting commands, flow logs, and policy reports. Treat those tools as supporting evidence, not as a substitute for understanding the API object. If the manifest is too broad, a beautiful flow log only confirms that the broad rule is being used.

Finally, audit in small changes. Replacing a namespace's entire policy set in one commit makes it hard to tell which rule broke DNS, metrics, or an application callback. A safer sequence is to add default deny in a staging copy, introduce one allow path, verify expected success and failure, and then repeat. That workflow is slower than pasting a large manifest, but it gives you rollback points and a clear review history.

The output of an audit should be a short reachability statement, not just a pile of YAML. For example: "`tier=web` may reach `tier=api` on TCP 8080; `tier=api` may reach `tier=db` on TCP 5432; all tiers may reach CoreDNS on TCP and UDP 53; direct `web` to `db` is denied." If the statement and the policies disagree, fix the policies or correct the statement before the review is complete.

---

## Patterns & Anti-Patterns

The useful patterns are not just YAML snippets; they are operating habits that keep policy review manageable as namespaces grow. A namespace bootstrap default deny gives every new workload a safe starting posture. Small allow policies named after the traffic path make ownership visible. Selector checks before and after apply prevent silent mismatches. Together, those habits let teams reason about network posture without reading one giant manifest that tries to encode the whole application.

| Pattern | When to Use It | Why It Works | Scaling Consideration |
|---------|----------------|--------------|-----------------------|
| Namespace default deny | New application namespace, regulated workload, shared cluster | New pods start isolated until reviewed paths are added | Automate it in namespace templates so teams do not forget it |
| Path-specific allow policy | One service needs to reach one destination on a known port | Reviewers can map the policy name to an application dependency | Keep labels stable and owned by deployment manifests |
| DNS egress exception | Any namespace with egress isolation and name-based dependencies | Service discovery keeps working while other egress stays constrained | Verify CoreDNS labels on each cluster flavor before templating |
| Namespace plus pod selector | Cross-namespace traffic from a known controller or service | Both administrative boundary and workload identity must match | Require namespace labels through platform automation |

The matching anti-pattern is treating NetworkPolicy as decorative compliance evidence. A policy that exists but selects no pods changes nothing. A policy that selects the right pods but allows an entire namespace may be too broad for a multi-tenant platform namespace. A policy that locks down ingress while leaving egress open may satisfy a narrow checklist while still allowing exfiltration from a compromised workload.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Policy names claim deny-all but selectors match only one app | New or unlabeled pods remain non-isolated | Use `podSelector: {}` for namespace baselines, then add app-specific allows |
| Separate `namespaceSelector` and `podSelector` entries when both are required | The rule becomes OR logic and permits too many sources | Put both selectors in the same peer entry for AND logic |
| Copying DNS policy without checking labels | DNS remains blocked because CoreDNS labels differ | Inspect namespace and pod labels before writing the allow rule |
| Depending only on CIDR rules behind proxies or NAT | The CNI may see the proxy address instead of the original peer | Test from the real path or enforce at the egress gateway layer |

Use these tables as review checklists, not as a replacement for design. A good policy answers four concrete questions: which pods are isolated, which direction is controlled, which peer identity is allowed, and which port is part of the application contract. If a reviewer cannot answer those questions from the manifest and labels, the policy is not ready even if it applies without an API error.

---

## Decision Framework

When you are designing a policy under time pressure, choose the narrowest selector that still matches the real operational boundary. Pod labels are usually best for application-to-application flows inside one namespace. Namespace labels are useful for platform-owned namespaces such as ingress or monitoring. CIDR rules are useful for external networks, but they need extra skepticism around NAT, proxies, cloud metadata, and changing SaaS address ranges.

| Decision Point | Prefer This | When It Fits | Watch For |
|----------------|-------------|--------------|-----------|
| Same namespace service call | `podSelector` | Web to API, API to DB, worker to queue | Source and destination labels must be stable |
| Cross-namespace service call | `namespaceSelector` plus `podSelector` | Ingress controller, monitoring scraper, shared gateway | Separate list items create OR logic |
| External destination | `ipBlock` | Private endpoint, fixed CIDR, metadata block | NAT and changing IP ranges can invalidate assumptions |
| Egress lockdown | Default-deny egress plus DNS allow | Sensitive workloads, regulated namespaces | Applications may need explicit time, telemetry, and API paths |

The flow is simple enough to memorize. Start by asking whether you are protecting incoming traffic to a pod or outgoing traffic from a pod. For ingress, the destination pod selector is the asset you are protecting; for egress, the source pod selector is the workload whose outbound reach you are limiting. Then decide whether the peer is a pod identity, a namespace boundary, or an IP range.

If you are unsure which selector to use, sketch the allowed path as a sentence: "pods with label `tier=web` in namespace `app` may reach pods with label `tier=api` in namespace `app` on TCP 8080." Every noun phrase in that sentence should appear as a selector or namespace in the manifest, and every verb phrase should map to ingress or egress. This prevents the common mistake of writing a policy that describes the source where the target belongs.

For production rollout, stage policy changes with observability. Apply default deny in a test namespace first, verify expected failures, then add allow policies and verify expected successes. If your CNI offers flow logs or policy verdicts, use them during rollout. Native Kubernetes does not provide a universal "why was this packet denied?" command, so your debugging experience depends heavily on CNI tooling and disciplined labels.

---

## Did You Know?

- **NetworkPolicies are additive in Kubernetes v1.35+.** Native NetworkPolicy still has no explicit deny rule; isolation plus the union of matching allow rules is the whole model, so rule ordering does not save you from an overly broad second policy.
- **A pod with no matching policy remains allow-all for that direction.** Ingress and egress isolation are independent, which means an ingress default deny does not automatically constrain outbound calls from the same pod.
- **DNS normally needs both UDP and TCP port 53.** UDP is common for ordinary queries, but TCP is used for larger responses and fallback behavior, so strict egress policies should allow both protocols to CoreDNS when name resolution is required.
- **Encryption is separate from traffic policy.** These [WireGuard settings](https://github.com/cilium/cilium/blob/v1.20.6/Documentation/security/network/encryption-wireguard.rst) are Helm values for Cilium `1.20.6`. The [chart](https://github.com/cilium/cilium/blob/v1.20.6/install/kubernetes/cilium/templates/cilium-configmap.yaml) renders a flat `enable-wireguard` key in the agent ConfigMap. Don't paste the Helm values into the ConfigMap.

```yaml
# Enable Cilium transparent encryption (cluster-level)
# Helm values only
encryption:
  enabled: true
  type: wireguard
```

---

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Forgetting DNS egress | The policy author focuses on the final database or API destination and forgets name resolution happens first | Allow UDP and TCP port 53 to the actual CoreDNS pods, using observed labels |
| Reversing target and source selectors | `podSelector` and `ingress.from.podSelector` both look like pod identity fields | Read `spec.podSelector` as the protected pod set and `from` or `to` as the peer set |
| Splitting selectors into separate list items | YAML hyphens are easy to treat as visual indentation instead of logic boundaries | Put `namespaceSelector` and `podSelector` in the same peer entry when both must match |
| Treating a custom `name` label as the namespace name | The label may be missing or unrelated to the name | Match `kubernetes.io/metadata.name` for an exact namespace |
| Using a CNI without policy enforcement | The API accepts NetworkPolicy objects even when the dataplane does not enforce them | Confirm the cluster networking plugin supports and enables NetworkPolicy |
| Opening all ports by omitting `ports` | The author tests one service port and forgets the rule allows every port for the peer | Add explicit ports and protocols that match the application contract |
| Trusting CIDR rules through NAT | The policy may see the proxy or node address instead of the original source | Validate traffic from the real path and enforce original identity at the right layer |
| Auditing only the newest policy | Native policies are additive, so older broad allows still apply | List all policies selecting the same pods and union the allowed peers during review |

---

## Quiz

Evaluate your understanding before moving to the hands-on lab. Each question is scenario-based because real NetworkPolicy work is usually a diagnosis task, not a vocabulary task.

<details>
<summary>Question 1: A security audit reveals that your production namespace has a default-deny-ingress NetworkPolicy, but the API pod is still receiving traffic from pods in <code>kube-system</code>. What do you check first?</summary>

Start by listing every NetworkPolicy in the production namespace and checking which ones select the API pod for ingress. Native policies are additive, so a second policy that allows `kube-system` traffic can reopen the path even when a default-deny policy also matches. You should also verify CNI enforcement, but the fastest logical check is the union of policies selecting the destination pod. If no policy explains the allow, then move to dataplane-specific behavior and the exact source address seen by the pod.
</details>

<details>
<summary>Question 2: You allow the <code>monitoring</code> namespace to scrape metrics with <code>namespaceSelector: {matchLabels: {name: monitoring}}</code>, but Prometheus still times out. What likely changed between your assumption and the cluster state?</summary>

The namespace may lack the custom `name: monitoring` label. Use `kubernetes.io/metadata.name: monitoring` for that namespace, then check the target selector, metrics port and scraper egress. A timeout alone cannot tell you which check failed.
</details>

<details>
<summary>Question 3: A tester creates an unlabeled pod in the production namespace and can still curl the database, even though you intended to allow only <code>app: api</code>. Which YAML structure mistake would you suspect?</summary>

Suspect separate peer entries that turned intended AND logic into OR logic. If the rule has one item for `podSelector: {matchLabels: {app: api}}` and another item for a broad `namespaceSelector`, the tester may match the namespace path even without the API label. The fix is to put the namespace selector and pod selector under the same `from` item when both conditions must be true. You should also confirm the policy selects the database pod, because protecting the wrong target creates a similar symptom.
</details>

<details>
<summary>Question 4: You must diagnose a connectivity failure caused by missing DNS egress after default-deny egress is applied. The app can connect to an external IP address but fails when using <code>api.example.com</code>; what is the root cause?</summary>

The egress policy likely allows the final external destination but not DNS traffic to CoreDNS. Hostname-based connections need a DNS lookup before any TCP connection to the API can start. Add an egress rule for UDP and TCP port 53 to the DNS pods using the labels in your cluster, then retest name resolution and the application connection separately. This is a policy design issue, not an application retry problem.
</details>

<details>
<summary>Question 5: You set <code>policyTypes: [Egress]</code> and <code>egress: []</code> on database pods. Will this block communication between containers in the same pod over <code>localhost</code>, and why?</summary>

No. Containers in a Pod share the network namespace and can communicate over `127.0.0.1`. The policy isolates egress across the Pod boundary. Replies, traffic to the resident node and other policies’ allows still apply.
</details>

<details>
<summary>Question 6: A policy permits <code>10.0.0.0/8</code> except <code>10.0.1.0/24</code>, but requests from an address inside the excepted subnet still appear to reach the application. What path detail could explain it?</summary>

A proxy, ingress controller, load balancer, or NAT device may be changing the source address before the packet reaches the enforcement point. `ipBlock` matching uses the IP observed by the CNI, not an application header such as `X-Forwarded-For`. Inspect the real source address at the pod or use CNI flow tooling if available. If the original client subnet matters, enforce that decision at the layer that still sees the original address.
</details>

---

## Hands-On Exercise

In a fresh cluster, let `web` call `api` and let the API tier call `db`. Keep `web` from calling `db` directly. Both servers are nginx stand-ins on TCP 80. You will test each hop separately, then debug a reversed rule for a metrics client.

### Setup

Use one Bash session with `kubectl` pointed at a disposable cluster with cluster DNS and NetworkPolicy enforcement. Stop if `exercise` already exists. [`--expose`](https://github.com/kubernetes/kubectl/blob/v0.37.3/pkg/cmd/run/run.go#L655-L668) creates a [Service](https://kubernetes.io/docs/concepts/services-networking/service/) whose selector copies the supplied labels. Both API Pods need `tier=api` for policy, but only nginx gets `backend=api` so the Service never sends requests to the sleeping curl client.

```bash
kubectl create namespace exercise
kubectl get pods -A -o wide

kubectl run web --image=curlimages/curl -n exercise --labels="tier=web" --command -- sleep 3600
kubectl run api --image=nginx -n exercise --labels="tier=api,backend=api" --expose --port=80
kubectl run api-client --image=curlimages/curl -n exercise --labels="tier=api" --command -- sleep 3600
kubectl run db --image=nginx -n exercise --labels="tier=db" --expose --port=80
kubectl run metrics --image=curlimages/curl -n exercise --labels="tier=metrics" --command -- sleep 3600
kubectl wait -n exercise --for=condition=Ready pod --all --timeout=180s
kubectl get pods -n exercise --show-labels
kubectl get services -n exercise -o wide
kubectl get endpointslices -n exercise -o custom-columns='SLICE:.metadata.name,PODS:.endpoints[*].targetRef.name,READY:.endpoints[*].conditions.ready'
```

Check for one ready backend per Service, `api` for `api` and `db` for `db`. If the slices are still updating, check again before continuing. In this namespace DNS resolves the short Service names. The clients below open fresh connections so an existing session cannot hide a change.

```bash
probe() {
  kubectl exec -n exercise "$1" -- curl -fsSv --connect-timeout 3 --max-time 6 -o /dev/null -w 'HTTP %{http_code}\n' "http://$2/"
}
probe web api
probe api-client db
probe web db
probe metrics db
```

All four probes should return `HTTP 200`. Stop and fix any baseline failure first. In curl's verbose output, look for the Service IP after `Trying`. [Error 6](https://curl.se/libcurl/c/libcurl-errors.html) indicates a name lookup failure, 7 a connection failure and 28 a timeout. None alone identifies a policy verdict.

### Task 1: Establish a Baseline

Write and apply a NetworkPolicy named `default-deny` in the `exercise` namespace that denies all ingress traffic to all pods in the namespace. The important implementation detail is the empty `podSelector`, because it selects every pod in the policy namespace. Do not add an `ingress` rule yet; the absence of rules is what creates the deny posture.

<details>
<summary>View Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny
  namespace: exercise
spec:
  podSelector: {}
  policyTypes:
  - Ingress
EOF
```
</details>

Run fresh probes after each policy change. The API acknowledges the object before you can be sure the plugin has processed it. If the previous result persists, retry for up to 30 seconds. Stop if the expected change never appears.

```bash
kubectl describe networkpolicy default-deny -n exercise
probe api-client db
probe web api
```

Expect both requests to fail at connection time, typically with a timeout after `Trying`. If HTTP still works, check enforcement, labels and all matching policies. If curl never starts or DNS fails, fix that before interpreting the result.

### Task 2: Allow Web to API

Write a NetworkPolicy named `allow-web-to-api` that allows pods labeled `tier=web` to connect to pods labeled `tier=api` on port 80. In this task, the API pod set is the destination and therefore belongs in `spec.podSelector`. The web pod set is the source and therefore belongs under `ingress.from`.

<details>
<summary>View Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-web-to-api
  namespace: exercise
spec:
  podSelector:
    matchLabels:
      tier: api
  policyTypes:
  - Ingress
  ingress:
  - from:
    - podSelector:
        matchLabels:
          tier: web
    ports:
    - port: 80
EOF
```
</details>

Test the first exception now. Expect HTTP 200 from the API while the database remains unreachable from the same client.

```bash
probe web api
probe web db
```

### Task 3: Allow API to DB

Write a NetworkPolicy named `allow-api-to-db` that allows pods labeled `tier=api` to connect to pods labeled `tier=db` on port 80. This is the same pattern as the previous task with different labels, but resist the temptation to copy without reading. The target selector must change to the database tier, and the allowed source must change to the API tier.

<details>
<summary>View Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-api-to-db
  namespace: exercise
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
          tier: api
    ports:
    - port: 80
EOF
```
</details>

Verify your policies:

```bash
probe web api         # HTTP 200
probe api-client db   # HTTP 200
probe web db          # expect connection failure
```

Compare the last two requests. The same database answered the API client, and the same web client reached it before isolation. If the web request now fails after resolving `db`, that supports the intended restriction. Check the endpoints and plugin verdicts if available before attributing an unexpected failure to policy.

### Task 4: Audit and Debug a Broken Policy

Diagnose the metrics client’s connectivity failure. It needs to reach the database on TCP 80. Predict which Pod this policy protects, then apply it and compare two requests to the same Service.

```bash
cat <<EOF | kubectl apply -f -
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-metrics-to-db
  namespace: exercise
spec:
  podSelector:
    matchLabels:
      tier: metrics
  policyTypes:
  - Ingress
  ingress:
  - from:
    - podSelector:
        matchLabels:
          tier: db
    ports:
    - port: 80
EOF
kubectl get networkpolicies -n exercise
probe api-client db   # HTTP 200
probe metrics db      # expect connection failure
```

Your task is to identify the logical error in the policy above, delete it, and write the correct policy so that the `metrics` pod can curl the `db` pod. The hint is the same target-source distinction you used earlier: the protected destination belongs in `spec.podSelector`, and the allowed caller belongs under `ingress.from.podSelector`.

<details>
<summary>View Solution</summary>

The broken policy was applied to the `metrics` pod (target) and allowed ingress from the `db` pod. It should be applied to the `db` pod (target) and allow ingress from the `metrics` pod.

```bash
kubectl delete networkpolicy allow-metrics-to-db -n exercise
```

Correct policy:

```bash
kubectl apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-metrics-to-db
  namespace: exercise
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
          tier: metrics
    ports:
    - port: 80
EOF
```

Apply the correct policy, then verify:

```bash
probe metrics db      # HTTP 200
probe web db          # still expect connection failure
```
</details>

### Success Criteria

- [ ] The `exercise` namespace exists and contains `web`, `api`, `api-client`, `db`, and `metrics` pods with the intended tier labels.
- [ ] A default-deny ingress policy selects all pods in the `exercise` namespace.
- [ ] The `api` Service has only the nginx Pod as a ready endpoint and `web` gets HTTP 200 from it.
- [ ] A pod labeled `tier=api` can reach `db` on port 80 after the allow policy is applied.
- [ ] `web` resolved and reached `db` before isolation and still resolves it but cannot connect after isolation.
- [ ] The corrected metrics policy selects `tier=db` as the target and allows `tier=metrics` as the source.

### Cleanup

Restore the environment to its initial state after you finish the lab. Deleting the namespace removes the pods and policies together, which is cleaner than deleting each object one at a time. If you are using a shared training cluster, confirm the namespace name before running the cleanup command.

```bash
kubectl delete namespace exercise
```

---

## Learner check

Suppose you remove `backend=api` from the Service selector but keep `tier=api`. Can DNS still work while some HTTP requests fail?

Yes. DNS still resolves the Service. Both `api` and `api-client` now match its selector, but only nginx listens on TCP 80. Check the EndpointSlices before changing a NetworkPolicy.

---

## Sources

- https://kubernetes.io/docs/concepts/services-networking/network-policies/
- https://kubernetes.io/docs/reference/kubernetes-api/policy-resources/network-policy-v1/
- https://kubernetes.io/docs/concepts/overview/working-with-objects/labels/
- https://kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/
- https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/
- https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/
- https://kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/
- https://docs.tigera.io/calico/latest/network-policy/get-started/kubernetes-policy
- https://github.com/cilium/cilium/blob/v1.20.6/Documentation/security/network/encryption-wireguard.rst
- https://github.com/cilium/cilium/blob/v1.20.6/install/kubernetes/cilium/templates/cilium-configmap.yaml
- https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-instance-metadata.html
- https://cloud.google.com/kubernetes-engine/docs/how-to/network-policy

## Next Module

Now that you have locked down pod-to-pod communication and practiced selector-driven debugging, the next step is to evaluate the broader hardening baseline around the control plane, worker nodes, and Kubernetes component configuration.

[Module 1.2: CIS Benchmarks](../module-1.2-cis-benchmarks/) - Next you will use kube-bench and the CIS guidance to identify insecure cluster settings before attackers can combine weak defaults with overly broad network reach.
