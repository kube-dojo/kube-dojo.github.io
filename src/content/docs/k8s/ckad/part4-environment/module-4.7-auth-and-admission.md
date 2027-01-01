---
revision_pending: false
title: "Module 4.7: Authentication, Authorization, and Admission Control"
slug: k8s/ckad/part4-environment/module-4.7-auth-and-admission
sidebar:
  order: 7
---
:::caution[Use caution with commands]
Some commands on this page may delete resources or files you already have. We are fixing them. Until then, run the commands only in an environment you can afford to lose.
:::


> **Complexity**: `[MEDIUM]` - Core CKAD Domain 4 competency (25% exam weight)
>
> **Time to Complete**: 45-55 minutes
>
> **Prerequisites**: [Module 4.4: SecurityContexts](../module-4.4-securitycontext/), [Module 4.5: ServiceAccounts](../module-4.5-serviceaccounts/), and basic Namespace and Pod manifests

> Updated for Kubernetes 1.37 (exam environment) on 2026-11-28, sources listed in the PR. <!-- exam-version-literal: historical 1.37 -->

---

## Learning Outcomes

After completing this module, you will be able to:

- **Trace** a Kubernetes API request through transport TLS, authentication (including anonymous fallback), ordered authorization, and the distinct create/update/patch, `DELETE`, and `CONNECT` admission paths (decoding/field validation, mutating admission, resource validation, and validating admission) to pinpoint which gate rejected a workload or client call.
- **Implement** namespace-scoped least-privilege RBAC (`Role`, `RoleBinding`, and `RoleBinding` referencing a `ClusterRole`) for an application ServiceAccount and prove exact permissions with `kubectl auth can-i`.
- **Configure** and test Pod Security Admission namespace labels (`enforce`, `audit`, `warn`, and version pins), and remediate Pod specs that fail `baseline` or `restricted` checks—including diagnosing silent Deployment rollouts whose ReplicaSets are blocked at Pod creation.
- **Diagnose** `ValidatingAdmissionPolicy` rejections by reading CEL validation expressions, binding scopes, and `validationActions`, and distinguish in-process policy rejections from RBAC (`403 Forbidden`) and authentication (`401 Unauthorized`) errors.

## Why This Module Matters

Hypothetical scenario: you deploy a release-status service into a newly hardened namespace called `payments`. Three things go wrong in ten minutes. First, `kubectl apply` accepts your Deployment, prints a warning about `runAsNonRoot`, and yet `kubectl get pods` stays empty. Second, once you fix the Pod spec and the container starts, the application logs `403 Forbidden` when listing ConfigMaps in `payments`. Third, when you update the Deployment manifest to set `spec.replicas: 6` for a load test, `kubectl apply` is immediately rejected by a message naming `ValidatingAdmissionPolicy` and a CEL expression `object.spec.replicas <= 5`.

Each failure came from a different gate in the API server request pipeline, and each needs a different fix. Widening RBAC will never unblock a Pod Security Admission rejection; relaxing a namespace security label will never fix a missing `RoleBinding`; and regenerating a ServiceAccount token will never satisfy a `ValidatingAdmissionPolicy`. The CKAD curriculum places authentication, authorization, and admission control inside Application Environment, Configuration and Security (25% of the exam) because developers must read these control-plane responses accurately under time pressure without guessing.

[Module 4.4](../module-4.4-securitycontext/) taught how to harden a Pod's `securityContext`, and [Module 4.5](../module-4.5-serviceaccounts/) taught how Pods receive ServiceAccount identities and projected tokens. This module connects those pieces into the full API access pipeline from a developer's perspective: how Kubernetes decides **who you are** (authentication), **what verbs you may invoke** (authorization), and **whether an object is allowed to be written** (admission control). For cluster-administrator depth beyond developer scope, this module links directly to [CKA Module 1.6: RBAC](/k8s/cka/part1-cluster-architecture/module-1.6-rbac/) and [CKS Module 4.2: Pod Security Admission](/k8s/cks/part4-microservice-vulnerabilities/module-4.2-pod-security-admission/) instead of repeating them.

## The Kubernetes API Request Pipeline

Every `kubectl` command, client-library call, and controller loop talks to `kube-apiserver` over HTTPS (port `6443` by default, or `443` behind a production load balancer). Before the API server persists any change to etcd, the request passes through an ordered chain of gates. Understanding the exact order turns cryptic error messages into an immediate checklist.

```text
Client (kubectl, Pod client, Controller)
   │  HTTPS / TLS
   ▼
┌──────────────────────────────────────────────────────────┐
│ 1. Authentication (Who are you?)                         │
│    X.509 cert, ServiceAccount JWT, OIDC, webhook, proxy  │
│    • First matching authenticator succeeds               │
│    • Invalid credential ──► HTTP 401 Unauthorized (STOP) │
│    • No credential + anonymous auth enabled              │
│      ──► system:anonymous (proceeds to Authorization)    │
└──────────────────────────┬───────────────────────────────┘
                           ▼
┌──────────────────────────────────────────────────────────┐
│ 2. Authorization (May you run this verb on this target?) │
│    Configured order (e.g. Node,RBAC; also Webhook/ABAC)  │
│    • Evaluated in configured order; first Allow/Deny wins│
│    • All return NoOpinion ──► default deny (HTTP 403)    │
└──────────────────────────┬───────────────────────────────┘
                           │
   ┌─────────┬─────────────┴────┬───────────────────────┐
   │ Read    │ Proxy / connect  │ Delete                │ Create / Update /
   │ (get,   │ (CONNECT: exec,  │ (DELETE)              │ Patch* (object body)
   │ list,   │  attach, port-   │                       │
   │ watch)  │  forward, proxy) │                       │
   ▼         ▼                  ▼                       ▼
[Bypasses  ┌─────────┐ ┌────────────────────┐ ┌──────────────────────────────┐
Admission] │ Decode  │ │ Decode & validate  │ │ 3a. Decoding & Field         │
   │       │ connect │ │ DeleteOptions      │ │     Validation (type errors  │
   │       │ options │ └─────────┬──────────┘ │     fail; Strict rejects     │
   │       └────┬────┘           ▼            │     unknown/duplicate fields)│
   │            ▼      ┌────────────────────┐ └──────────────┬───────────────┘
   │       ┌─────────┐ │ Storage callback   │                ▼
   │       │ Applic. │ │ loads existing obj │ ┌──────────────────────────────┐
   │       │ admiss. │ │ & runs applicable  │ │ 3b. Mutating Admission       │
   │       │ hooks   │ │ admission hooks    │ │     ServiceAccount,          │
   │       │ (Admit/ │ │ (new=nil,          │ │     LimitRanger,             │
   │       │ Validate│ │  old=existing)     │ │     DefaultStorageClass,     │
   │       │ • ANY   │ │ • ANY denies       │ │     NamespaceLifecycle       │
   │       │  denies │ │   ──► STOP         │ │     (Admit)*,                │
   │       │  ► STOP │ └─────────┬──────────┘ │     MutatingAdmissionPolicy  │
   │       └────┬────┘           │            │     / Webhook                │
   │            │                │            └──────────────┬───────────────┘
   │            │                │                           ▼
   │            │                │            ┌──────────────────────────────┐
   │            │                │            │ 3c. Post-Mutation Resource   │
   │            │                │            │     Validation               │
   │            │                │            └──────────────┬───────────────┘
   │            │                │                           │ [SSA create*:
   │            │                │                           │  extra 'create'
   │            │                │                           │  authz check]
   │            │                │                           ▼
   │            │                │            ┌──────────────────────────────┐
   │            │                │            │ 3d. Validating Admission     │
   │            │                │            │     PodSecurity,             │
   │            │                │            │     ResourceQuota,           │
   │            │                │            │     LimitRanger (bounds),    │
   │            │                │            │     ValidatingAdmissionPolicy│
   │            │                │            │     / Webhook                │
   │            │                │            │     • ANY denies ──► STOP    │
   │            │                │            └──────────────┬───────────────┘
   ▼            ▼                ▼                           ▼
Return       Serve       Delete / mark in etcd     Persist to etcd (only if
object       connection  (only if live delete      live write succeeds;
             (no etcd    succeeds; dry-run         dry-run does not persist)
              write)     does not persist)
```

Notice the asymmetry across the three gates:

- **Authentication** tries configured authenticators until the **first** one succeeds (order is not guaranteed). An invalid credential (such as an expired bearer token or untrusted client certificate) fails with **HTTP 401 Unauthorized**. When anonymous authentication is enabled for the endpoint (the default whenever authorization is not `AlwaysAllow`), a request that presents **no** credentials is not rejected with `401`; instead it is assigned `system:anonymous` (group `system:unauthenticated`) and sent to Authorization, where it typically receives **HTTP 403 Forbidden**.
- **Authorization** evaluates configured authorizers **in sequence** and stops at the **first** explicit allow or explicit deny (for example, an earlier `Webhook` deny stops evaluation before a later `RBAC` allow can run). If every authorizer returns no opinion, Kubernetes enforces **default deny** with **HTTP 403 Forbidden**.
- **Admission control** runs on write requests and `CONNECT` requests—never on read requests (`get`, `list`, `watch`). Unlike authentication and authorization, admission is unanimous: if **any** single admission controller rejects the request, the entire request is aborted immediately. Four execution details from the API server implementation matter when tracing failures:
  - **`patch` vs admission operations and Server-Side Apply creation (`*`):** Initial Authorization evaluates the HTTP `PATCH` verb (`patch`), whereas the API server's PATCH handler invokes admission with operation `CREATE` (when creating a new object, such as with Server-Side Apply) or `UPDATE` (when patching an existing object). When Server-Side Apply creates an absent object, `handlers/patch.go` also runs an additional `create` authorization check after mutation and post-mutation resource validation (`rest.BeforeCreate`) and right before validating admission—so with `patch` permission alone, the same Server-Side Apply command can update an existing resource but fails authorization (`403 Forbidden`) when creating an absent one.
  - **`DELETE` uses its own path:** Unlike create/update/patch writes that decode and validate a new object body, the `DELETE` handler decodes and validates `DeleteOptions` and passes a storage callback (`AdmissionToValidateObjectDeleteFunc`) into the registry. That callback supplies `nil` as the new object and a copy of the existing stored object as the old object before invoking applicable mutating (`Admit`) and validating (`Validate`) admission hooks. Persistence (removing the object or setting `deletionTimestamp` for graceful deletion) occurs only if a live write succeeds; server-side dry-run requests execute the pipeline without persisting to etcd.
  - **`CONNECT` has its own branch:** Proxy/connect requests (`exec`, `attach`, `port-forward`, `proxy`) decode connect options, invoke applicable admission hooks (`Admit` / `Validate`), and then serve the connection directly—they do not pass through storage resource validation or write to etcd.
  - **`NamespaceLifecycle` runs in `Admit` (`*`):** Although `NamespaceLifecycle` only rejects requests rather than modifying objects, it implements `Admit` and therefore runs during the mutating admission phase.

**Pause and predict:** A developer runs `kubectl get secrets -n payments` and gets a `403 Forbidden` error, while another developer runs `kubectl apply -f pod.yaml -n payments` and gets a `Forbidden` error mentioning `violates PodSecurity "restricted:v1.37"`. Both responses carry HTTP 403 in `kubectl`, yet one failed at Authorization and the other failed at Validating Admission. Why could a `ValidatingAdmissionPolicy` never have blocked the `kubectl get secrets` call?

<details>
<summary>Prediction answer</summary>

Read verbs (`get`, `list`, `watch`) bypass admission control completely. A failure on `kubectl get secrets` can only come from Authentication (`401`) or Authorization (`403`, such as a missing RBAC rule). By contrast, when `kubectl apply` submits a write request (`POST` or `PATCH`) to create or modify a Pod, RBAC first authorizes the write verb and the PodSecurity admission controller then inspects the Pod body and rejects it if it violates the namespace's enforced standard.

</details>

## Authentication: Proving Identity to the API Server

Kubernetes ties every API request to a **normal user** (humans and external automation), a **ServiceAccount** (workloads inside the cluster), or an **anonymous request** (`system:anonymous`, when anonymous authentication is enabled and no credentials are sent). ServiceAccounts are native namespaced API objects (`v1/ServiceAccount`). Normal users are not: Kubernetes has no `User` API object and does not store human passwords or accounts in etcd. Instead, cluster administrators wire the API server to external authentication methods:

| Authentication Method | Typical Caller | How Identity Is Derived | Developer Relevance |
|---|---|---|---|
| **ServiceAccount JWTs** | Pods calling the API | Signed short-lived bearer token (`system:serviceaccount:<ns>:<name>`) mounted by kubelet | Configured via `spec.serviceAccountName` and projected volumes ([Module 4.5](../module-4.5-serviceaccounts/)) |
| **X.509 Client Certificates** | `kubectl` users, control-plane components | Subject `CN` becomes username; each `O` field becomes a group membership | Stored in `~/.kube/config`; Kubernetes does not support certificate revocation—certs stay valid until `notAfter` |
| **OpenID Connect (OIDC) / JWT** | Enterprise SSO users | Signed JWT validated against an external IdP | Often triggers `401 Unauthorized` when a short-lived SSO token expires |
| **Webhook Token / Authenticating Proxy** | Cloud IAM, reverse proxies | External service or TLS-authenticated proxy supplies username, groups, and extras | Dynamic group mapping makes identity inspection essential |

When you want to verify how the API server actually identifies your current `kubeconfig` context—especially when troubleshooting SSO groups or impersonation—run `kubectl auth whoami`. Under the hood, this calls the `SelfSubjectReview` API, which all authenticated users are normally permitted to create via the built-in `system:basic-user` ClusterRole. The API server fills in the status with your resolved username and groups without persisting any resource.

```bash
# Confirm your authenticated username and group memberships
kubectl auth whoami

# Machine-readable view (useful for inspecting extra attributes)
kubectl auth whoami -o yaml
```

Expected illustrative output:

```text
ATTRIBUTE   VALUE
Username    dev-alice
Groups      [team-payments system:authenticated]
```

If `kubectl auth whoami` itself returns `error: You must be logged in to the server (Unauthorized)` (HTTP 401), stop looking at RBAC immediately. An expired client certificate, stale OIDC token, wrong kubeconfig context, or invalid bearer token failed at step 1 before authorization ever ran.

## Authorization: Application RBAC and `kubectl auth can-i`

Once the API server knows who you are, Authorization decides whether that identity may execute a specific **verb** on a specific **resource** (or non-resource URL like `/healthz`) in a specific **namespace**. The Kubernetes API server supports several authorization modes (`RBAC`, `Node`, `Webhook`, `ABAC`, `AlwaysAllow`, `AlwaysDeny`), and **RBAC** (`rbac.authorization.k8s.io/v1`) is the standard dynamic authorization system used for namespace-scoped application access.

RBAC has two structural rules that govern every manifest you write:

1. **Permissions are purely additive.** There are no "deny" rules in RBAC. Everything not explicitly granted is denied by default.
2. **Scope is split cleanly between permission definition and grant binding.** Four object kinds cover every combination:

| Permission Object | Binding Object | Effective Scope | Typical Developer Use Case |
|---|---|---|---|
| `Role` | `RoleBinding` | Single namespace (the binding's namespace) | Grant one app's ServiceAccount read access to ConfigMaps in `payments` |
| `ClusterRole` | `RoleBinding` | Single namespace (the binding's namespace) | Reuse a shared `pod-reader` or built-in `view` ClusterRole inside one namespace |
| `ClusterRole` | `ClusterRoleBinding` | All namespaces + cluster-scoped resources | Cluster-wide controller reading Nodes or Pods across every namespace |

Notice the middle row: reusing a `ClusterRole` through a namespaced `RoleBinding` is a foundational least-privilege pattern. A `RoleBinding` in namespace `payments` can reference either a `Role` in `payments` **or** a cluster-scoped `ClusterRole`. When a `RoleBinding` references a `ClusterRole`, the permissions apply **only inside the `RoleBinding`'s namespace**, never cluster-wide. That lets platform teams define one `ClusterRole` (or use built-in roles like `view` or `edit`) and reuse it safely namespace by namespace.

### Writing Least-Privilege Application RBAC

Every RBAC rule specifies three lists: `apiGroups`, `resources`, and `verbs` (plus optional `resourceNames` to restrict access to specific named objects). Two mistakes account for most RBAC debugging time:

- **Wrong `apiGroups`:** Core resources (`pods`, `services`, `configmaps`, `secrets`, `serviceaccounts`; `endpointslices` is in `discovery.k8s.io`, NOT core) use the empty string `""`. Workloads such as `deployments` and `replicasets` live in `"apps"`, and `jobs`/`cronjobs` live in `"batch"`. When unsure, run `kubectl api-resources` to read the exact API group instead of guessing.
- **Missing subresources:** Reading Pod logs requires `pods/log` (not just `pods`), and scaling a Deployment requires `deployments/scale`. Because fetching Pod logs issues a `GET` on `/api/v1/namespaces/{namespace}/pods/{name}/log`, put `pods/log` in its own rule with `verbs: ["get"]` instead of bundling it with `list` and `watch`.

Here is a least-privilege `Role` and `RoleBinding` allowing ServiceAccount `status-checker` in namespace `payments` to read Pods and ConfigMaps, fetch Pod logs (`get` only), and read one specific Secret named `status-webhook-key`:

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: status-checker-role
  namespace: payments
rules:
- apiGroups: [""]                  # "" is the core API group
  resources: ["pods", "configmaps"]
  verbs: ["get", "list", "watch"]
- apiGroups: [""]
  resources: ["pods/log"]
  verbs: ["get"]
- apiGroups: [""]
  resources: ["secrets"]
  resourceNames: ["status-webhook-key"]
  verbs: ["get"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: status-checker-binding
  namespace: payments
subjects:
- kind: ServiceAccount
  name: status-checker
  namespace: payments
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: Role
  name: status-checker-role
```

Notice a subtle detail about `resourceNames`: you cannot restrict top-level `create` or `deletecollection` requests by `resourceNames`, and `list` or `watch` requests match a `resourceNames` rule only when the request specifies that exact name via a `metadata.name` field selector. Granting `verbs: ["get"]` with `resourceNames: ["status-webhook-key"]` ensures the ServiceAccount can fetch only that single named Secret and cannot list other Secrets in the namespace.

Also remember that **`roleRef` is immutable** on both `RoleBinding` and `ClusterRoleBinding`. If you bind the wrong `Role` or `ClusterRole` name, editing `roleRef` in place fails with a validation error; you must delete and recreate the binding (or use `kubectl replace --force -f ...`). That immutability is a security control so a user granted `update` on a binding's `subjects` list cannot swap its `roleRef` to a more privileged role.

### Fast Imperative Commands and `kubectl auth can-i`

Imperative commands with `--dry-run=client -o yaml` help reduce YAML typos before applying, and `kubectl auth can-i` verifies your RBAC rules directly against the API server without deploying a test Pod or scraping logs. When resources need different verb sets—such as `get`, `list`, `watch` on `pods` and `deployments.apps` versus `get` only on `pods/log`—split them into separate rules in YAML or separate Roles:

```bash
# Generate a namespaced Role manifest (note resource.group syntax) and apply it
kubectl create role pod-inspector -n payments \
  --verb=get,list,watch \
  --resource=pods,deployments.apps \
  --dry-run=client -o yaml > pod-inspector.yaml
kubectl apply -f pod-inspector.yaml

# Keep pods/log least-privilege (get only) in a separate Role
kubectl create role pod-log-reader -n payments \
  --verb=get \
  --resource=pods/log

# Bind both Roles (or --clusterrole=...) to a ServiceAccount (<namespace>:<name>)
kubectl create rolebinding pod-inspector-binding -n payments \
  --role=pod-inspector \
  --serviceaccount=payments:status-checker
kubectl create rolebinding pod-log-reader-binding -n payments \
  --role=pod-log-reader \
  --serviceaccount=payments:status-checker

# Inspect the impersonated username and resolved groups populated by kube-apiserver
kubectl auth whoami --as=system:serviceaccount:payments:status-checker

# Verify resolved groups when testing custom groups (system:authenticated is still appended for non-anonymous users)
kubectl auth whoami --as=dev-alice --as-group=team-payments

# Verify effective permissions (allowed AND denied actions) for that ServiceAccount
kubectl auth can-i list deployments.apps \
  --as=system:serviceaccount:payments:status-checker -n payments
# Expected: yes (with the bindings above)

kubectl auth can-i get pods --subresource=log \
  --as=system:serviceaccount:payments:status-checker -n payments
# Expected: yes (pod-log-reader grants get on pods/log)

kubectl auth can-i list pods --subresource=log \
  --as=system:serviceaccount:payments:status-checker -n payments
# Expected: no (pods/log rule grants get only)

kubectl auth can-i delete pods \
  --as=system:serviceaccount:payments:status-checker -n payments
# Expected: no

kubectl auth can-i list deployments.apps \
  --as=system:serviceaccount:payments:status-checker -n default
# Expected: no

# Enumerate allowed actions via SelfSubjectRulesReview (may be incomplete depending on authorizer)
kubectl auth can-i --list \
  --as=system:serviceaccount:payments:status-checker -n payments
```

Always run targeted **positive checks** (confirming each intended verb returns `yes`) and **negative checks** (confirming unintended verbs or other namespaces return `no`). Keep three impersonation and evaluation rules in mind:

- **How `--as` and `--as-group` resolve groups (traditional vs constrained impersonation):** `--as` uses user impersonation, which requires your caller to hold either traditional `impersonate` permission (for example, `cluster-admin` in a practice cluster) or constrained impersonation permissions (`ConstrainedImpersonation`, beta and enabled by default since Kubernetes v1.36). Group resolution differs across the two paths: <!-- exam-version-literal: historical 1.36 -->
  - **Traditional (`impersonate` verb):** When you pass `--as=system:serviceaccount:<namespace>:<name>` **without** `--as-group`, `kube-apiserver` automatically populates the ServiceAccount's fixed groups (`system:serviceaccounts`, `system:serviceaccounts:<namespace>`) and appends `system:authenticated`. Passing explicit `--as-group=...` replaces those default ServiceAccount groups (or supplies custom groups for a normal user, where omitting `--as-group` includes only `system:authenticated`, not IdP/certificate groups), **but it does not produce *only* the supplied groups**: for any non-anonymous identity, the impersonation filter still appends `system:authenticated` unless your `--as-group` list already includes `system:authenticated` or `system:unauthenticated` (and for `system:anonymous`, it ensures `system:unauthenticated`).
  - **Constrained impersonation (`impersonate:serviceaccount` / `impersonate:user-info`):** Constrained ServiceAccount mode accepts **only** the ServiceAccount username—`kube-apiserver` assigns the ServiceAccount's fixed groups (`system:serviceaccounts`, `system:serviceaccounts:<namespace>`, `system:authenticated`) and does not accept custom `--as-group` headers in that mode (custom groups require constrained `user-info` mode for non-ServiceAccount/non-node users, or traditional `impersonate`). Crucially, constrained impersonation authorizes **each actual API request** via `impersonate-on:<mode>:<verb>`: `kubectl auth whoami` sends `create` on `selfsubjectreviews.authentication.k8s.io`, targeted `kubectl auth can-i` sends `create` on `selfsubjectaccessreviews.authorization.k8s.io`, and `kubectl auth can-i --list` sends `create` on `selfsubjectrulesreviews.authorization.k8s.io`. A caller granted constrained impersonation only to list Pods can run that Pod request while `whoami` or `can-i` returns `Forbidden` unless the caller is also authorized to `create` those review resources under that mode; conversely, a `yes` from `can-i` checks only the impersonated identity's permissions and does not prove the caller holds `impersonate-on:<mode>:<verb>` for the target operation.
  - **Verify resolved groups first (with matching flags):** Because a `yes` from `kubectl auth can-i` reflects **all effective permissions** of the impersonated user and its resolved groups (including auto-appended `system:authenticated`), it does not by itself identify which binding supplied the grant. Run `kubectl auth whoami --as=... [--as-group=...]` with the **exact same** `--as` and `--as-group` flags you pass to `kubectl auth can-i` (omitting `--as-group` from both under constrained ServiceAccount mode), and under constrained impersonation also verify the caller's `impersonate-on:<mode>:<verb>` grant for the actual target operation (and for the review APIs if running `whoami`/`can-i`).
- **`--list` can be incomplete:** `kubectl auth can-i --list` calls `SelfSubjectRulesReview`, whose returned rule list may be incomplete depending on the server's authorization mode and any evaluation errors. Use it as a quick summary, not as a substitute for targeted `kubectl auth can-i <verb> <resource>` checks.
- **Exact ServiceAccount username format:** Double-check `system:serviceaccount:<namespace>:<name>`. Missing the `system:serviceaccount:` prefix or swapping `<namespace>` and `<name>` silently tests a different username—so your ServiceAccount's bindings will not match (though the check can still return `yes` if another binding, authorizer, or group grant permits that username or its effective groups).

> **Going deeper on cluster-wide RBAC:** For aggregated ClusterRoles, built-in user-facing roles, and privilege-escalation protections (`bind`, `escalate`, `impersonate`, and `ConstrainedImpersonation`—beta and enabled by default since Kubernetes v1.36 for scoping impersonation to specific actions and resources), see [CKA Module 1.6: RBAC](/k8s/cka/part1-cluster-architecture/module-1.6-rbac/). <!-- exam-version-literal: historical 1.36 -->

## Admission Control: Mutating and Validating Before Persistence

Authorization checks **who** is acting and **which verb/resource** they target, but it never inspects the YAML fields inside a Pod or Deployment. That is the job of **admission controllers**—plugins compiled into `kube-apiserver` (plus dynamic policy and webhook extensions) that intercept write requests (`CREATE`, `UPDATE`, `DELETE`) after authorization succeeds and before any live persistence to etcd (dry-run writes execute admission without persisting), and also run applicable admission hooks on `CONNECT` requests (which decode connect options, run admission, and serve the connection directly without storage validation or etcd persistence). Note two handler details: an HTTP `PATCH` request is initially authorized under the `patch` verb while the PATCH handler maps it to admission operation `CREATE` (for a new object, where Server-Side Apply also runs an extra `create` authorization check after mutation and post-mutation resource validation, right before validating admission) or `UPDATE` (for an existing object); and a `DELETE` request does not send a new object body—instead `handlers/delete.go` decodes and validates `DeleteOptions` and passes `AdmissionToValidateObjectDeleteFunc` to storage, which supplies `nil` as the new object and the existing stored resource as the old object to applicable `Admit`/`Validate` admission hooks.

For `CREATE`, `UPDATE`, and `PATCH` requests (object-body writes), before mutating admission runs, `kube-apiserver` decodes the request object and performs **field validation** (wrongly typed fields always fail decoding; unknown or duplicate fields are rejected under `fieldValidation=Strict`—which `kubectl`'s default `--validate=strict` requests—while the API server default is `Warn`, which warns and drops them). Because decoding runs first, a mutator never sees a malformed payload that decoding has already rejected. Object-body admission then executes in two distinct phases separated by **post-mutation resource validation** (followed by etcd persistence only if the live write succeeds):

1. **Mutating phase (can modify the object, or reject early via `Admit`):** Defaults and injects fields—and some built-in plugins also enforce early rejections here:
   - `ServiceAccount` sets `spec.serviceAccountName: default` when omitted and adds the projected volume and `volumeMount` specification to the Pod (unless automount is disabled); the kubelet then acquires and supplies the time-bound projected token via the `TokenRequest` API when starting the Pod.
   - `LimitRanger` injects default CPU/memory requests and limits from a namespace `LimitRange` in this phase (and validates min/max constraints in phase 2).
   - `DefaultStorageClass` fills in `spec.storageClassName` on PVCs that omit one.
   - `NamespaceLifecycle` implements `Admit` in the mutating phase to reject object creation in terminating or nonexistent namespaces and prevent deletion of `default`, `kube-system`, and `kube-public`.
   - `MutatingAdmissionPolicy` (stable since Kubernetes v1.36, enabled by default) and `MutatingAdmissionWebhook` apply custom mutations. <!-- exam-version-literal: historical 1.36 -->
2. **Post-mutation resource validation and Validating phase (read-only; accept or reject):** Storage-strategy resource validation checks the decoded and mutated object, and validating admission controllers then inspect that final mutated object so policies see every defaulted field:
   - `PodSecurity` checks Pod manifest fields against namespace Pod Security Standards.
   - `ResourceQuota` verifies that the new object fits inside namespace resource budgets.
   - `LimitRanger` validates min/max constraints against the namespace `LimitRange`.
   - `ValidatingAdmissionPolicy` (stable since Kubernetes v1.30, enabled by default) and `ValidatingAdmissionWebhook` evaluate custom cluster policies. <!-- exam-version-literal: historical 1.30 -->

Because mutating admission runs **before** validating admission, a `LimitRanger` default can satisfy a `ResourceQuota` requirement (every Pod must declare limits), and a `MutatingAdmissionPolicy` can inject a required label before a `ValidatingAdmissionPolicy` checks for that label. Conversely, in a namespace **enforcing** `restricted`, if a mutating webhook injects a sidecar container whose manifest fields violate the enforced Pod Security Standard (for example, omitting `allowPrivilegeEscalation: false` on a Linux Pod or setting `runAsUser: 0` on a Pod using the host user namespace), the validating `PodSecurity` controller catches and rejects the Pod in phase 2—while on Linux at runtime when `runAsNonRoot: true` is set, kubelet separately enforces non-root execution (checking the effective `runAsUser` first, and falling back to container image user metadata only when `runAsUser` is unset).

## Pod Security Admission (PSA) for Application Developers

**Pod Security Admission** is the built-in admission controller (stable since Kubernetes v1.25) that enforces the **Pod Security Standards (PSS)** at the namespace level. Instead of writing complex webhooks for baseline Pod hygiene, platform teams attach standard labels to a namespace, and `kube-apiserver` evaluates every Pod created there against one of three cumulative profiles: <!-- exam-version-literal: historical 1.25 -->

| Profile | Security Posture | Key Rules Developers Must Know |
|---|---|---|
| `privileged` | Unrestricted | No restrictions; intended for trusted system/infrastructure workloads. |
| `baseline` | Prevents known privilege escalations | Allows default Pods; forbids `privileged: true`, `hostNetwork`/`hostPID`/`hostIPC`, `hostPath` volumes, `hostPort`, dangerous `capabilities.add`, and `httpGet.host`/`tcpSocket.host` in probes/lifecycle hooks (v1.34+). <!-- exam-version-literal: historical 1.34 --> |
| `restricted` | Current Pod hardening best practices | Everything in `baseline`, **plus** only safe volume types (`configMap`, `csi`, `downwardAPI`, `emptyDir`, `ephemeral`, `image` [stable since v1.36], `persistentVolumeClaim`, `projected`, `secret`), Linux-only controls (`spec.os.name != windows`) for `allowPrivilegeEscalation: false`, `seccompProfile.type` of `RuntimeDefault` or `Localhost`, and `capabilities.drop: ["ALL"]` (only `NET_BIND_SERVICE` may be added back), and—for Pods using the host user namespace (default when `hostUsers` is omitted or `true`)—`runAsNonRoot: true` and `runAsUser` unset or non-zero (PSA policy revisions v1.35+ relax `runAsNonRoot` and `runAsUser` for Linux Pods with `hostUsers: false`; `UserNamespacesSupport` graduated to GA in v1.36). <!-- exam-version-literal: historical 1.35 1.36 --> |

### Namespace Labels and the Three Modes

Each namespace can configure up to three independent modes, with an optional version pin (`v1.37` or `latest`):

- `pod-security.kubernetes.io/enforce: <level>` — **Rejects** violating Pods.
- `pod-security.kubernetes.io/warn: <level>` — Allows the request, but returns a **user-facing warning** in `kubectl`.
- `pod-security.kubernetes.io/audit: <level>` — Allows the request, but adds an **audit annotation** to the cluster audit event.
- Optional version labels: `pod-security.kubernetes.io/<mode>-version: v1.37` (tightening PSA does not evict already-running Pods, but applies to later Pod admissions—including replacement Pods during rollouts or node drains—so pinning prevents a cluster upgrade from unexpectedly blocking future admissions of existing workloads).
- **Default `warn` inheritance:** When `enforce` is explicitly set stricter than an omitted `warn` level under standard PSA defaults, Kubernetes raises the omitted `warn` level (and its version, if also omitted) to match `enforce`—so setting `enforce=restricted` alone still emits warnings unless `warn` is explicitly lowered (for example, `warn=privileged`). By contrast, an omitted `audit` level is **not** raised to match `enforce`; it keeps the cluster's configured default (`privileged` by default).

```yaml
apiVersion: v1
kind: Namespace
metadata:
  name: payments
  labels:
    pod-security.kubernetes.io/enforce: baseline
    pod-security.kubernetes.io/enforce-version: v1.37
    pod-security.kubernetes.io/warn: restricted
    pod-security.kubernetes.io/warn-version: v1.37
    pod-security.kubernetes.io/audit: restricted
    pod-security.kubernetes.io/audit-version: v1.37
```

Before tightening an existing namespace from `baseline` to `restricted`, test the impact safely with a **server-side dry run**. Kubernetes runs a bounded check over existing Pods in the namespace—grouping identical violations and warning if count or time limits caused only a subset of Pods to be evaluated—without changing the live namespace yet. If the dry run reports incomplete coverage, verify the remaining workloads before enabling enforcement:

```bash
# Preview detected violations among existing Pods in payments
kubectl label --dry-run=server --overwrite namespace payments \
  pod-security.kubernetes.io/enforce=restricted \
  pod-security.kubernetes.io/enforce-version=v1.37

# Apply once existing workloads are verified compliant
kubectl label --overwrite namespace payments \
  pod-security.kubernetes.io/enforce=restricted \
  pod-security.kubernetes.io/enforce-version=v1.37
```

### The Critical Developer Trap: Deployments vs Pods Under PSA

A key PSA subtlety when deploying workload controllers: **`warn` and `audit` evaluate workload resources (`Deployment`, `ReplicaSet`, `StatefulSet`, `DaemonSet`, `Job`, `CronJob`), but `enforce` applies ONLY to Pod objects** (both on Pod creation and on significant Pod updates such as changing a container image or adding an ephemeral container—never on the parent Deployment or CronJob write itself).

Think about what happens when you run `kubectl apply -f deploy.yaml -n payments` in a namespace with `enforce: restricted` and `warn: restricted`, and your Deployment's Pod template omits `allowPrivilegeEscalation: false`:

1. `kubectl apply` **succeeds** (`deployment.apps/checkout created`) and prints a `Warning: would violate PodSecurity "restricted:v1.37": ...`.
2. Asynchronously, the **Deployment controller** creates a ReplicaSet, and the **ReplicaSet controller** tries to create Pods from that template.
3. The `PodSecurity` admission controller **rejects** every Pod creation attempt.
4. Once controller reconciliation has run, `kubectl get deploy checkout -n payments` shows `0/2` ready, `kubectl get pods -n payments` shows **no Pods at all**, and the real rejection reason sits inside `kubectl describe rs -n payments` or `kubectl get events -n payments` (`FailedCreate ... violates PodSecurity "restricted:v1.37"`). Note that reading the ReplicaSet immediately after `kubectl apply` can precede controller reconciliation, so wait briefly for the `FailedCreate` event to appear before diagnosing or remediating.

**Pause and predict:** You deploy a CronJob into a namespace labeled `pod-security.kubernetes.io/enforce=restricted` and `pod-security.kubernetes.io/warn=privileged`. `kubectl apply` exits `0` with zero warnings, yet no Pods ever run when the schedule fires. Why did `kubectl apply` succeed without a warning, what would have changed if `warn` had been omitted, and where do you look to confirm PSA blocked the workload?

<details>
<summary>Prediction answer</summary>

`kubectl apply` succeeded because `enforce` mode applies to Pod objects (at creation and on significant Pod updates), not when a CronJob or Job object is persisted, and setting `warn=privileged` explicitly suppressed workload-level warnings (had `warn` been omitted, standard PSA defaulting would have inherited `restricted` from `enforce` and emitted a warning on apply). Inspect the Job and namespace events (`kubectl describe job <name> -n <ns>` or `kubectl get events -n <ns> --sort-by=.lastTimestamp`) to see the `FailedCreate` event quoting the exact `PodSecurity "restricted"` violation when the Job controller attempts to create the Pod.

</details>

### Making a Pod Pass `restricted`

For Linux Pods using the **host user namespace** (the default when `spec.hostUsers` is omitted or `true`), every container (including `initContainers` and `ephemeralContainers`) in a `restricted` namespace must satisfy these admission-time `securityContext` checks:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: compliant-api
  namespace: payments
spec:
  securityContext:
    runAsNonRoot: true
    runAsUser: 1000
    seccompProfile:
      type: RuntimeDefault
  containers:
  - name: app
    image: busybox:1.36
    command: ["sh", "-c", "sleep 3600"]
    securityContext:
      allowPrivilegeEscalation: false
      capabilities:
        drop: ["ALL"]
```

Notice three distinctions that matter when debugging `restricted` Pods:

- **Pod-level vs container-level fields:** Setting `runAsNonRoot: true` and `seccompProfile.type: RuntimeDefault` at the Pod level satisfies those checks for all containers unless an individual container overrides them; `allowPrivilegeEscalation: false` and `capabilities.drop: ["ALL"]` exist only at the container level and must be set on every container, `initContainer`, and `ephemeralContainer`.
- **Admission-time field checks vs kubelet runtime enforcement (and optional `runAsUser`):** At admission time, PSA inspects only the Pod manifest fields—it does not inspect container image metadata. Under `restricted` for host-user-namespace Pods, an explicit `runAsUser` is **optional** (any non-zero value or unset/null is allowed; only `0` is forbidden). At runtime on Linux, when `runAsNonRoot: true` is set, the **kubelet** first checks the effective `runAsUser` from the Pod or container `securityContext` (failing if `0`, allowing any non-zero UID) and consults the container image's user metadata **only when `runAsUser` is unset**—refusing to start the container if the image specifies UID `0` or a non-numeric username that kubelet cannot verify is non-root. The example sets `runAsUser: 1000` so kubelet's explicit-UID check succeeds and `busybox:1.36` (whose image defaults to root) starts cleanly under `runAsNonRoot: true`.
- **User Namespaces relaxation (`hostUsers: false`):** For Pods that opt into Linux user namespaces by setting `spec.hostUsers: false` (`UserNamespacesSupport` graduated to GA in Kubernetes v1.36), PSA policy revisions v1.35+ relax both `runAsNonRoot` and `runAsUser` checks under `restricted` (and `procMount` under `baseline`), because UID `0` inside a Pod user namespace is never mapped to host UID `0`. `allowPrivilegeEscalation: false`, `capabilities.drop: ["ALL"]`, `seccompProfile`, and safe volume types still apply under `restricted`. <!-- exam-version-literal: historical 1.35 1.36 -->

> **Going deeper on PSA administration:** For cluster-wide `AdmissionConfiguration` defaults, static exemptions (by username, `RuntimeClassName`, or namespace), and migrating hundreds of namespaces, see [CKS Module 4.2: Pod Security Admission](/k8s/cks/part4-microservice-vulnerabilities/module-4.2-pod-security-admission/).

## ValidatingAdmissionPolicy (and MutatingAdmissionPolicy Awareness)

Pod Security Admission handles the three fixed Pod Security Standards, but organizations also enforce application-specific guardrails: blocking `:latest` image tags, requiring an `owner` label, or capping `spec.replicas` in staging namespaces. Historically, those rules required running external validating webhooks (such as OPA Gatekeeper or Kyverno), which added network hops, TLS certificate rotation, and availability risks to the API server hot path.

**ValidatingAdmissionPolicy** (`admissionregistration.k8s.io/v1`, stable since Kubernetes v1.30 and enabled by default) brings declarative policy validation directly into `kube-apiserver` using **Common Expression Language (CEL)**—with no external HTTP webhook to deploy or maintain. <!-- exam-version-literal: historical 1.30 -->

At developer depth, you need to understand the two core cluster-scoped objects that make a policy work (plus an optional parameter resource if the policy uses `paramKind`/`paramRef`):

1. **`ValidatingAdmissionPolicy`** defines *what* to match (`spec.matchConstraints`) and *what CEL rules must evaluate to `true`* (`spec.validations[].expression`).
2. **`ValidatingAdmissionPolicyBinding`** activates the policy (`spec.policyName`), scopes *where* it applies (`spec.matchResources.namespaceSelector` / `objectSelector`), and declares *how* failures are handled (`spec.validationActions`).

Without a binding, a `ValidatingAdmissionPolicy` does nothing. The example below demonstrates checking direct `CREATE` and `UPDATE` writes on `apps/v1` `deployments` (note that `kubectl scale` writes to the `deployments/scale` subresource using `autoscaling/v1` `Scale`, so a complete production replica guardrail must match `deployments/scale` separately):

```yaml
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicy
metadata:
  name: cap-replicas.example.com
spec:
  failurePolicy: Fail
  matchConstraints:
    resourceRules:
    - apiGroups: ["apps"]
      apiVersions: ["v1"]
      operations: ["CREATE", "UPDATE"]
      resources: ["deployments"]
  validations:
  - expression: "object.spec.replicas <= 5"
    message: "Direct Deployment writes in scoped namespaces may not exceed 5 replicas."
---
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicyBinding
metadata:
  name: cap-replicas-staging.example.com
spec:
  policyName: cap-replicas.example.com
  validationActions: [Deny]
  matchResources:
    namespaceSelector:
      matchLabels:
        environment: staging
```

Three details matter immediately when reading or debugging a `ValidatingAdmissionPolicy`:

- **`validationActions` mirrors PSA's three actions:** `Deny` (reject the request), `Warn` (return an HTTP warning to the client), and `Audit` (record the failure in the audit event). You can combine `[Warn, Audit]` for safe rollout, or `[Deny, Audit]` to block and log, but **`Deny` and `Warn` cannot be combined** in the same binding because a denied response already returns the error in the API response body.
- **Readable error attribution:** When a policy rejects your Deployment, `kube-apiserver` names both the policy and the binding:
  `ValidatingAdmissionPolicy 'cap-replicas.example.com' with binding 'cap-replicas-staging.example.com' denied request: Direct Deployment writes in scoped namespaces may not exceed 5 replicas.`
  You can inspect both objects (if your RBAC permits reading them) with `kubectl get validatingadmissionpolicy` and `kubectl describe validatingadmissionpolicybinding cap-replicas-staging.example.com`.
- **Null/optional fields in CEL:** In Kubernetes manifests, `object.spec.replicas` defaults to `1` on Deployments, whereas optional maps such as `object.metadata.labels` can be absent. Guard map presence before testing key membership using short-circuiting `has()`—for example, `has(object.metadata.labels) && 'owner' in object.metadata.labels`—so a Deployment without labels evaluates cleanly to `false` rather than raising a runtime evaluation error. Under the `ValidatingAdmissionPolicyBinding` API, a CEL expression that evaluates to `false` is always enforced according to `validationActions` (and defaults to HTTP `422 Invalid` when `reason` is omitted), whereas `failurePolicy` governs compilation errors, runtime evaluation errors, and policy misconfigurations (`failurePolicy: Fail` enforces those failures according to `validationActions`; `Ignore` ignores them).

### Developer Awareness: `MutatingAdmissionPolicy`

Alongside `ValidatingAdmissionPolicy`, **`MutatingAdmissionPolicy`** (`admissionregistration.k8s.io/v1`) graduated to stable and became enabled by default in Kubernetes v1.36. It uses the same Policy + Binding + CEL model to mutate incoming objects in-process via either a server-side `ApplyConfiguration` or a `JSONPatch`—for example, injecting a default label or a sidecar initContainer without an external mutating webhook. Even when cluster administrators rather than application developers author cluster-wide mutating policies, recognizing `MutatingAdmissionPolicy` explains why an admitted Pod can contain fields, labels, or sidecars that were not in your original YAML even when `kubectl get mutatingwebhookconfigurations` is empty. <!-- exam-version-literal: historical 1.36 -->

## Patterns & Anti-Patterns

| Pattern (Prefer) | Anti-Pattern (Avoid) | Why It Matters |
|---|---|---|
| Bind a `Role` (or reusable `ClusterRole`) via a namespaced **`RoleBinding`** to a dedicated `ServiceAccount`. | Bind `cluster-admin` or use a `ClusterRoleBinding` for a single-namespace application. | A compromised Pod with cluster-wide permissions can read Secrets or run privileged Pods in every namespace, including `kube-system`. |
| Verify RBAC with both positive and negative **`kubectl auth can-i --as=system:serviceaccount:<ns>:<sa>`** checks—after verifying resolved groups with matching `kubectl auth whoami --as=... [--as-group=...]` flags (traditional `--as-group` still appends `system:authenticated` unless `system:unauthenticated` is included; constrained ServiceAccount mode uses fixed groups, rejects custom `--as-group`, and authorizes each review API and target operation separately via `impersonate-on`). | Assume RBAC works because `kubectl apply` on the RoleBinding succeeded. | A `RoleBinding` succeeds even if the subject ServiceAccount name or namespace has a typo (or if an administrator binds a misspelled Role name); targeted `can-i` checks test the actual effective authorization result, and `whoami` shows which groups were in effect (under constrained impersonation, also verify the caller's `impersonate-on` grant for the target operation). |
| Roll out PSA with **`warn` + `audit`** and `kubectl label --dry-run=server` before flipping **`enforce`**. | Flip `pod-security.kubernetes.io/enforce=restricted` on a live namespace without testing. | Existing Deployments stop creating replacement Pods during rollouts or node drains, causing silent availability loss. |
| Pin PSA versions (`pod-security.kubernetes.io/enforce-version: v1.37`) on application namespaces. | Leave `enforce-version` unset (`latest`) on production namespaces. | New controls added in a future Kubernetes minor version can unexpectedly reject later Pod admissions (including replacement Pods) for existing workloads after a cluster upgrade. |
| Use **`ValidatingAdmissionPolicy`** (CEL) for straightforward declarative cluster guardrails. | Deploy a custom external webhook solely to check replica counts or required labels. | In-process CEL avoids network latency, webhook TLS management, and failure-mode outages on the API server write path. |

## Decision Framework: Triage and Tool Selection

### 1. Diagnosing an Access or Admission Error

```text
Request failed?
 ├─ HTTP 401 Unauthorized ("You must be logged in")
 │   └─ Gate: Authentication (invalid/expired credentials)
 │      Check: kubectl auth whoami, kubeconfig context/cert expiry, SA token mount & audience
 ├─ HTTP 403 Forbidden naming "User \"system:anonymous\" cannot ..."
 │   └─ Gate: Authentication (missing credentials with anonymous auth enabled) → denied at Authorization
 │      Check: Did the client omit its bearer token/client cert, or is automountServiceAccountToken disabled?
 ├─ HTTP 403 Forbidden naming "<authenticated-user-or-sa> cannot <verb> resource ..."
 │   └─ Gate: Authorization (ordered authorizer chain, typically RBAC)
 │      Check: kubectl auth whoami --as=<subject> [--as-group=<g>] (confirm resolved groups, incl. auto-appended system:authenticated); then kubectl auth can-i <verb> <resource>[/<name>] --as=<subject> [--as-group=<g>] [-n <ns>] (use matching flags on both; omit --as-group on both in constrained SA mode, and note constrained impersonation separately authorizes review APIs and target ops via impersonate-on)
 │      Fix: Role/ClusterRole apiGroups, resources/subresources, verbs, RoleBinding namespace & subject
 ├─ Rejected naming "violates PodSecurity ..." (or Deployment 0/N with FailedCreate events)
 │   └─ Gate: Validating Admission (Pod Security Admission)
 │      Check: kubectl get ns <ns> --show-labels; kubectl describe rs -n <ns>
 │      Fix: Pod/container securityContext (Linux-only controls when spec.os.name != windows: allowPrivilegeEscalation: false,
 │           drop ALL, seccompProfile; plus runAsNonRoot: true and unset/non-zero runAsUser for host-user-namespace Pods)
 └─ Rejected naming "ValidatingAdmissionPolicy '...' with binding '...'" or webhook name
     └─ Gate: Validating Admission (Policy / Webhook)
        Check: Read denied expression/message; inspect policy & binding namespaceSelector
        Fix: Update workload manifest to satisfy the policy (or fix namespace label if mis-scoped)
```

### 2. Choosing the Right Policy Mechanism

| Requirement | Right Mechanism | Why |
|---|---|---|
| Control which identities can read, list, create, or delete API objects | **RBAC** (`Role` / `ClusterRole` + binding) | Only authorization covers read verbs (`get`, `list`, `watch`) and per-subject API permissions. |
| Enforce standard Pod hardening (`baseline` or `restricted`) per namespace | **Pod Security Admission** namespace labels | Built-in, versioned, zero-maintenance, and maps directly to Kubernetes Pod Security Standards. |
| Reject manifests violating custom org rules (replica caps, required labels, allowed registries) | **`ValidatingAdmissionPolicy`** + Binding | Declarative in-process CEL; no external webhook infrastructure; supports `Deny`, `Warn`, `Audit`. |
| Inject defaults or standard labels/sidecars in-process on write | **`MutatingAdmissionPolicy`** + Binding | Runs in mutating phase (GA since 1.36) after decoding/field validation and before post-mutation resource validation and validating admission. <!-- exam-version-literal: historical 1.36 --> |
| Enforce complex external-data checks (e.g., querying an external signature store) | **Validating/Mutating Admission Webhook** | CEL policies cannot make outbound network calls to external systems. |

## Did You Know?

- **Did You Know?** Kubernetes does not support X.509 client certificate revocation—any valid client certificate signed by the cluster CA remains accepted until its `notAfter` expiration timestamp. That is why short certificate lifetimes or external OIDC providers are preferred over long-lived static certificates.
- **Did You Know?** Admission controllers never run on `get`, `list`, or `watch` requests. Even if a `ValidatingAdmissionPolicy` matches `resources: ["secrets"]`, it can only intercept write operations (`CREATE`, `UPDATE`, `DELETE`—with HTTP `PATCH` mapped to `CREATE` or `UPDATE` at admission) or `CONNECT`, never secret reads—read access is governed solely by the configured authorization chain (typically RBAC).
- **Did You Know?** A `RoleBinding` in namespace `payments` can reference a `ClusterRole`, and doing so grants those permissions **only inside `payments`**, not across the cluster.

## Common Mistakes

| Mistake | Symptom or Consequence | Fix |
|---|---|---|
| Testing `kubectl auth can-i` with `--as=my-sa` instead of `--as=system:serviceaccount:<ns>:my-sa` | Tests the wrong username (Kubernetes treats `my-sa` as a regular user rather than the ServiceAccount, without the ServiceAccount's default groups), so your ServiceAccount's bindings are never matched and any result reflects only grants matching `my-sa` or its effective groups. | Always pass the full ServiceAccount username `system:serviceaccount:<namespace>:<name>` and verify resolved groups with matching `kubectl auth whoami --as=... [--as-group=...]` flags (traditional `--as-group` still appends `system:authenticated` unless `system:unauthenticated` is passed; constrained ServiceAccount mode assigns fixed groups, refuses `--as-group` on both commands, and authorizes `SelfSubjectReview`/`SelfSubjectAccessReview`/`SelfSubjectRulesReview` separately from the target `impersonate-on` operation). |
| Putting `deployments` in `apiGroups: [""]` inside a `Role` | `403 Forbidden` when listing Deployments because `deployments` belong to the `apps` API group. | Run `kubectl api-resources` to confirm the exact group (`apps` for Deployments, `""` for Pods/ConfigMaps/Secrets). |
| Expecting `kubectl apply` to fail when a Deployment violates `pod-security.kubernetes.io/enforce=restricted` | Deployment creates with `0/N` ready and zero Pods, making the failure look like a scheduler or image issue. | Wait for controller reconciliation and check `kubectl describe rs -n <ns>` or `kubectl get events -n <ns>` for `FailedCreate ... violates PodSecurity`. |
| Trying to `kubectl edit` a `RoleBinding`'s `roleRef.name` to point at a different Role | API server rejects the update because `roleRef` is immutable. | Delete and recreate the `RoleBinding` (or run `kubectl replace --force -f binding.yaml`). |
| Combining `validationActions: [Deny, Warn]` in a `ValidatingAdmissionPolicyBinding` | API server rejects the binding manifest as invalid. | Use `[Deny]`, `[Deny, Audit]`, or `[Warn, Audit]`—never `Deny` and `Warn` together. |
| Omitting `capabilities.drop: ["ALL"]` or `allowPrivilegeEscalation: false` on an `initContainer` (or omitting `seccompProfile` when no allowed Pod-level profile is inherited) on a Linux Pod in a `restricted` namespace | PSA rejects the Pod even though the main application container is hardened. | On Linux Pods (`spec.os.name != windows`), apply per-container `restricted` fields (`capabilities.drop: ["ALL"]`, `allowPrivilegeEscalation: false`) to **all** containers (`containers`, `initContainers`, `ephemeralContainers`), and set `seccompProfile` at the Pod level or on every container. |

## Quiz

Test your judgment on these six exam-style scenarios before opening the answers.

### Question 1: Tracing the exact gate

An application Pod running with ServiceAccount `checkout-sa` in namespace `payments` tries to read ConfigMap `feature-flags` in `payments` and logs `configmaps "feature-flags" is forbidden: User "system:serviceaccount:payments:checkout-sa" cannot get resource "configmaps" in API group "" in the namespace "payments"`. Which gate rejected the request, and what should you check first?

A) Authentication failed because the projected token expired; recreate the Pod to force kubelet token rotation.
B) Authorization (RBAC) failed; run `kubectl auth can-i get configmaps/feature-flags --as=system:serviceaccount:payments:checkout-sa -n payments` and inspect RoleBindings in `payments`.
C) Validating Admission failed; check whether a `ValidatingAdmissionPolicy` in `payments` blocks ConfigMap reads.
D) Pod Security Admission failed; add `pod-security.kubernetes.io/enforce=baseline` to namespace `payments`.

<details>
<summary>Answer and reasoning</summary>

**Correct: B.** The error explicitly identifies the authenticated subject `system:serviceaccount:payments:checkout-sa`, which proves Authentication already succeeded. The `cannot get resource "configmaps"` rejection came from RBAC Authorization (`403 Forbidden`). Checking `kubectl auth can-i get configmaps/feature-flags` preserves the object name (so a `resourceNames`-scoped rule is evaluated accurately) and inspecting Roles/RoleBindings in `payments` targets the exact gate. A) is wrong because an authentication failure returns `401 Unauthorized` (or names `system:anonymous` when no credentials are sent) without identifying the ServiceAccount subject. C) is wrong because read verbs (`get`, `list`, `watch`) bypass admission controllers completely. D) is wrong because Pod Security Admission evaluates Pod objects on write, not ConfigMap reads.

</details>

### Question 2: Scoping a ClusterRole to one namespace

A platform team maintains a cluster-scoped `ClusterRole` named `app-observer` that grants `get`, `list`, and `watch` on `pods` and `deployments.apps`, plus `get` on `pods/log`. You need ServiceAccount `reporter` in namespace `analytics` to have those permissions **only** in namespace `analytics`, with zero access to other namespaces. Which object should you create?

A) A `ClusterRoleBinding` referencing `ClusterRole/app-observer` with subject `ServiceAccount/reporter` in namespace `analytics`.
B) A `RoleBinding` in namespace `analytics` referencing `ClusterRole/app-observer` with subject `ServiceAccount/reporter` in namespace `analytics`.
C) A `RoleBinding` in namespace `default` referencing `ClusterRole/app-observer` with subject `ServiceAccount/reporter` in namespace `analytics`.
D) A `Role` in namespace `analytics` that references `ClusterRole/app-observer` via `roleRef`.

<details>
<summary>Answer and reasoning</summary>

**Correct: B.** A `RoleBinding` can reference a `ClusterRole` and bind its rules exclusively within the `RoleBinding`'s own namespace (`analytics`). That reuses `app-observer` without duplicating its rules and prevents cross-namespace access. A) is wrong because a `ClusterRoleBinding` grants the permissions across every namespace in the cluster. C) is wrong because a `RoleBinding` in `default` grants access inside `default`, not `analytics`, regardless of which namespace the subject ServiceAccount lives in. D) is wrong because `Role` objects define `rules`, not `roleRef` references to other roles.

</details>

### Question 3: Why `kubectl apply` succeeded but zero Pods exist

Namespace `payments` has labels `pod-security.kubernetes.io/enforce=restricted` and `pod-security.kubernetes.io/warn=restricted`. You apply a Deployment whose Pod template sets `runAsNonRoot: true` and `runAsUser: 1000`, but omits `allowPrivilegeEscalation: false`, `capabilities.drop: ["ALL"]`, and `seccompProfile`. `kubectl apply` prints a warning and exits `0`, yet `kubectl get pods -n payments` returns `No resources found`. What happened?

A) The scheduler could not find a node that supports `restricted` security contexts, so the Pods were automatically deleted.
B) Pod Security Admission `warn` mode warned on the Deployment, while `enforce` mode applies only to Pod objects (not Deployment writes), so the ReplicaSet controller's Pod creation requests are being rejected.
C) `kubectl apply` always bypasses admission controllers unless `--validate=strict` is passed.
D) The Deployment's `default` ServiceAccount lacks RBAC permission to create Pods in `payments`.

<details>
<summary>Answer and reasoning</summary>

**Correct: B.** Pod Security Admission evaluates `warn` and `audit` against workload resources such as Deployments (producing the warning during `kubectl apply`), whereas `enforce` applies only to Pod objects. As a result, the Deployment is stored, and the ReplicaSet controller's Pod creation calls are rejected by PSA (`FailedCreate` events on the ReplicaSet). A) is wrong because the Pods were rejected at admission before reaching the scheduler. C) is wrong because admission controllers always run server-side on writes regardless of client flags. D) is wrong because the ReplicaSet controller uses its own control-plane controller identity, not the Pod's ServiceAccount, to create Pods.

</details>

### Question 4: Fixing an immutable binding

While configuring RBAC for a service, you accidentally bind ServiceAccount `payments:metrics-sa` to `Role/old-reader` using `RoleBinding/metrics-binding` in namespace `payments`. You need it bound to `Role/metrics-reader` instead. Running `kubectl edit rolebinding metrics-binding -n payments` and changing `roleRef.name` fails. Why, and what is the fastest valid fix?

A) `roleRef` is immutable on `RoleBinding` objects; delete and recreate `metrics-binding` pointing to `Role/metrics-reader`.
B) `RoleBinding` objects cannot be modified once a ServiceAccount uses them; you must delete the ServiceAccount first.
C) You must convert `metrics-binding` into a `ClusterRoleBinding` because `RoleBinding` objects can reference only one Role over the lifetime of a namespace.
D) You must restart `kube-apiserver` to clear the RBAC cache before editing `roleRef.name`.

<details>
<summary>Answer and reasoning</summary>

**Correct: A.** Kubernetes intentionally makes `roleRef` immutable on both `RoleBinding` and `ClusterRoleBinding` so a principal permitted to manage a binding's `subjects` cannot swap in a more privileged role. Deleting and recreating the binding (or `kubectl replace --force -f ...`) is the required fix. B) is wrong because the ServiceAccount does not lock the binding. C) is wrong because deleting and recreating a `RoleBinding` with the same name is allowed. D) is wrong because RBAC is evaluated dynamically and the rejection is an API validation rule, not a cache issue.

</details>

### Question 5: Reading a `ValidatingAdmissionPolicy` rejection

You edit Deployment `api` in namespace `staging` (labeled `environment=staging`) to change `spec.replicas` from `2` to `8`, apply it with `kubectl apply`, and receive:
`ValidatingAdmissionPolicy 'cap-replicas.example.com' with binding 'cap-replicas-staging.example.com' denied request: failed expression: object.spec.replicas <= 5`.
Your teammate wants to add `Warn` alongside `Deny` in `validationActions` so developers see both a warning and a denial, and asks why an identical Deployment manifest change in `production` (labeled `environment=production`) was allowed to set `spec.replicas: 8`. Which answer is accurate?

A) Both namespaces are affected, but `production` bypassed the policy because `kubectl apply` skips admission whenever a Deployment already exists.
B) `production` was not selected by the binding's `namespaceSelector` (`environment: staging`), and `validationActions` cannot combine `Deny` and `Warn` together.
C) The policy was skipped in `production` because `ValidatingAdmissionPolicy` only runs on `CREATE`, never on `UPDATE`.
D) Adding `Warn` alongside `Deny` is the standard way to surface policy failures to `kubectl` users.

<details>
<summary>Answer and reasoning</summary>

**Correct: B.** A `ValidatingAdmissionPolicyBinding` scopes where the policy applies—here via `namespaceSelector: {matchLabels: {environment: staging}}`—so `production` is outside that binding's scope. Furthermore, Kubernetes forbids combining `Deny` and `Warn` in `validationActions` because `Deny` already returns the failure in the API response body; use `[Deny, Audit]` or `[Warn, Audit]` instead. A) is wrong because applying a manifest change (such as changing `spec.replicas` from `2` to `8`) to an existing Deployment sends an HTTP `PATCH`—always in server-side apply, and in client-side apply whenever the calculated patch is non-empty (note that an unchanged client-side apply whose calculated patch is `{}` returns locally without sending an HTTP `PATCH` and therefore skips admission). Once that `PATCH` reaches the API server for an existing object, it is authorized under the `patch` verb and evaluated in admission as `UPDATE`. C) is wrong because `matchConstraints` explicitly lists `operations: ["CREATE", "UPDATE"]`. D) is wrong because `[Deny, Warn]` is rejected by API validation.

</details>

### Question 6: Mutating vs Validating order

A namespace has a `LimitRange` that injects default container requests/limits, a `ResourceQuota` that requires every Pod to specify CPU and memory limits (with plenty of remaining CPU and memory quota headroom available), and a `PodSecurity` label `enforce=restricted`. You submit a compliant `restricted` Pod manifest that omits `resources.limits`. Will the Pod be admitted?

A) No, because `ResourceQuota` runs before `LimitRanger` and rejects any Pod without explicit limits in the submitted YAML.
B) Yes, because mutating admission (`LimitRanger`) injects the default limits before post-mutation resource validation and validating admission (`ResourceQuota` and `PodSecurity`) evaluate the Pod.
C) No, because `PodSecurity` rejects any Pod modified by a mutating admission controller.
D) Yes, because `ResourceQuota` only checks Pods after they are scheduled onto a node.

<details>
<summary>Answer and reasoning</summary>

**Correct: B.** After request decoding and field validation succeed, admission runs in two phases: mutating admission controllers (`LimitRanger`) run first and inject default `resources.requests` and `resources.limits`, post-mutation resource validation checks the resulting object, and validating admission controllers (`ResourceQuota`, `PodSecurity`) then inspect the mutated Pod. Because the defaults are now present and fit inside the remaining namespace quota headroom, `ResourceQuota` accepts the Pod. A) reverses the phase order. C) is wrong because validating controllers are specifically designed to validate the post-mutation object. D) is wrong because `ResourceQuota` enforces at admission before persistence and scheduling.

</details>

## Hands-On Exercise

Simulation: run this time-boxed 15-minute drill in a disposable practice cluster where you have administrative permissions to create namespaces, RBAC objects, and cluster-scoped `ValidatingAdmissionPolicy` resources. Expected outputs below are illustrative; exact timestamps and event wording vary by cluster.

To use a kind cluster, run the optional block below first. It refuses to run while this shell still records an earlier run, so a second run cannot overwrite the first run's names. It records the ID of the Docker daemon that answered (`AUTHLAB_DOCKER_ID`), so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon, and stops if Docker reports none. It makes a private directory with `mktemp -d`, derives a per-run cluster name from its random suffix, and creates the cluster with kind's Docker provider (`KIND_EXPERIMENTAL_PROVIDER=docker`, whatever your shell sets) from the `kindest/node:v1.37.0` image pinned by the digest the kind v0.33.0 release notes publish (recorded in `docs/pins/kubernetes.yaml`), writing the kubeconfig into that directory. Only after creation succeeds does it export `KUBECONFIG` for that kubeconfig and `KUBECACHEDIR` for a cache directory beside it, so the drill's `kubectl` commands reach this cluster and keep their discovery and HTTP caches out of `~/.kube/cache`. It records the context as `AUTHLAB_CONTEXT`, and every `kubectl` command in the drill passes `--context "${AUTHLAB_CONTEXT:?}"`: in a terminal without that variable Bash refuses to run the command, and in one without this run's `KUBECONFIG` `kubectl` stops because the context does not exist, so no command can fall back to your default cluster. Run the whole drill in this terminal. If you use another disposable cluster, skip the block and set `AUTHLAB_CONTEXT` to that cluster's context. If `kind create cluster` fails, `AUTHLAB_CREATED` stays unset, but the cluster can survive the failure. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the directory with `rm -f "$AUTHLAB_DIR/kubeconfig"; kept_id=$(<"$AUTHLAB_DIR/docker-id"); rm -f "$AUTHLAB_DIR/docker-id" && rmdir "$AUTHLAB_DIR" && unset AUTHLAB_DIR AUTHLAB_CLUSTER AUTHLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$AUTHLAB_DIR/docker-id"; false; }`, and run the block again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$AUTHLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name (`echo "$AUTHLAB_CLUSTER"`). When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `AUTHLAB_CREATED=true` and then the last block in Cleanup, which deletes it. If the listing succeeds and does not show the name, remove the directory and variables as for a name clash.

```bash
[[ -z ${AUTHLAB_CREATED:-} && -z ${AUTHLAB_DIR:-} ]] ||
  { echo 'This shell already records a lab run; run the cleanup block first.' >&2; false; } &&
  { AUTHLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) && [[ -n $AUTHLAB_DOCKER_ID ]] ||
    { echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
      unset AUTHLAB_DOCKER_ID; false; }; } &&
  AUTHLAB_DIR=$(mktemp -d /tmp/ckad-authlab.XXXXXXXX) &&
  AUTHLAB_CLUSTER=ckad-authlab-$(printf %s "${AUTHLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
  printf '%s\n' "$AUTHLAB_DOCKER_ID" > "$AUTHLAB_DIR/docker-id" &&
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$AUTHLAB_CLUSTER" \
    --kubeconfig "$AUTHLAB_DIR/kubeconfig" \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
  AUTHLAB_CREATED=true &&
  export KUBECONFIG="$AUTHLAB_DIR/kubeconfig" KUBECACHEDIR="$AUTHLAB_DIR/cache" &&
  AUTHLAB_CONTEXT=kind-$AUTHLAB_CLUSTER &&
  printf 'AUTHLAB_DIR=%s\nAUTHLAB_CLUSTER=%s\nAUTHLAB_CONTEXT=%s\nAUTHLAB_DOCKER_ID=%s\n' "$AUTHLAB_DIR" "$AUTHLAB_CLUSTER" "$AUTHLAB_CONTEXT" "$AUTHLAB_DOCKER_ID"
```

### Task 1: Check your identity and build least-privilege app RBAC

Create namespace `auth-lab` and ServiceAccount `app-reader`. Create a Role `config-and-pod-reader` with split rules granting `get`, `list`, and `watch` on `pods` and `configmaps`, plus `get` only on `pods/log` (no Secrets, no write verbs), bind it to `app-reader` in `auth-lab`, inspect the impersonated identity/groups with `kubectl auth whoami`, and verify the lab fixture's effective permissions using `kubectl auth can-i`.

```bash
kubectl --context "${AUTHLAB_CONTEXT:?}" auth whoami
kubectl --context "${AUTHLAB_CONTEXT:?}" create namespace auth-lab
kubectl --context "${AUTHLAB_CONTEXT:?}" create serviceaccount app-reader -n auth-lab

cat << 'EOF' | kubectl --context "${AUTHLAB_CONTEXT:?}" apply -f -
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: config-and-pod-reader
  namespace: auth-lab
rules:
- apiGroups: [""]
  resources: ["pods", "configmaps"]
  verbs: ["get", "list", "watch"]
- apiGroups: [""]
  resources: ["pods/log"]
  verbs: ["get"]
EOF

kubectl --context "${AUTHLAB_CONTEXT:?}" create rolebinding app-reader-binding -n auth-lab \
  --role=config-and-pod-reader \
  --serviceaccount=auth-lab:app-reader
```

Inspect the impersonated ServiceAccount identity (noting the default groups `system:serviceaccounts`, `system:serviceaccounts:auth-lab`, and `system:authenticated` that `kube-apiserver` populates when `--as-group` is omitted), then verify the expected outcomes of this lab fixture's grants (positive Pod, ConfigMap, and `pods/log` checks, plus negative `pods/log` `list`, Secret, and cross-namespace checks; remember `can-i` evaluates all effective permissions of that identity and its groups, not only a single binding):

```bash
authlab_must_fail() {  # usage: authlab_must_fail '<text the error must contain>' <command...>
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
kubectl --context "${AUTHLAB_CONTEXT:?}" auth whoami --as=system:serviceaccount:auth-lab:app-reader
kubectl --context "${AUTHLAB_CONTEXT:?}" auth can-i list pods --as=system:serviceaccount:auth-lab:app-reader -n auth-lab
kubectl --context "${AUTHLAB_CONTEXT:?}" auth can-i list configmaps --as=system:serviceaccount:auth-lab:app-reader -n auth-lab
kubectl --context "${AUTHLAB_CONTEXT:?}" auth can-i get pods --subresource=log --as=system:serviceaccount:auth-lab:app-reader -n auth-lab
authlab_must_fail no kubectl --context "${AUTHLAB_CONTEXT:?}" auth can-i list pods --subresource=log --as=system:serviceaccount:auth-lab:app-reader -n auth-lab
authlab_must_fail no kubectl --context "${AUTHLAB_CONTEXT:?}" auth can-i get secrets --as=system:serviceaccount:auth-lab:app-reader -n auth-lab
authlab_must_fail no kubectl --context "${AUTHLAB_CONTEXT:?}" auth can-i list pods --as=system:serviceaccount:auth-lab:app-reader -n default
```

Expected results (in a clean disposable cluster with only these lab grants): `yes`, `yes`, `yes`, `no`, `no`, `no`. Each expected `no` (which `kubectl auth can-i` reports with exit status 1) sits in an `if`, so a denial is the normal path and does not end a shell that has `errexit` set; an `UNEXPECTED:` line means the API server granted something it should have refused, so stop and explain it.

### Task 2: Reuse a ClusterRole inside one namespace only

Create a ClusterRole `deploy-viewer` that allows `get` and `list` on `deployments.apps`, and bind it to `app-reader` **only** inside `auth-lab` using a `RoleBinding` (not a `ClusterRoleBinding`). Verify the lab fixture's effective permissions allow listing Deployments in `auth-lab` and deny it in `default`.

<details>
<summary>Solution guidance for Task 2</summary>

```bash
authlab_must_fail() {  # usage: authlab_must_fail '<text the error must contain>' <command...>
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
kubectl --context "${AUTHLAB_CONTEXT:?}" create clusterrole deploy-viewer \
  --verb=get,list \
  --resource=deployments.apps

kubectl --context "${AUTHLAB_CONTEXT:?}" create rolebinding deploy-viewer-auth-lab -n auth-lab \
  --clusterrole=deploy-viewer \
  --serviceaccount=auth-lab:app-reader

kubectl --context "${AUTHLAB_CONTEXT:?}" auth can-i list deployments.apps --as=system:serviceaccount:auth-lab:app-reader -n auth-lab
# Expected: yes (from this RoleBinding in auth-lab)
# Expected: no (in a clean lab cluster without other grants; RoleBinding scopes ClusterRole to auth-lab)
authlab_must_fail no kubectl --context "${AUTHLAB_CONTEXT:?}" auth can-i list deployments.apps --as=system:serviceaccount:auth-lab:app-reader -n default
```

Because a `RoleBinding` scopes a `ClusterRole` to the binding's namespace, this binding grants `app-reader` Deployment read access in `auth-lab` and nowhere else.

</details>

### Task 3: Observe PSA `enforce` on a Deployment vs a Pod, then remediate

Label `auth-lab` with `pod-security.kubernetes.io/enforce=restricted`, `enforce-version=v1.37`, and `warn=restricted`. First test the label change with `--dry-run=server`, then apply it. Deploy a bare `busybox:1.36` Deployment (using the default host user namespace), wait for the Deployment and ReplicaSet controllers to reconcile and record `FailedCreate` events, and then patch the Pod template to satisfy `restricted`.

```bash
# Preview before enforcing
kubectl --context "${AUTHLAB_CONTEXT:?}" label --dry-run=server --overwrite namespace auth-lab \
  pod-security.kubernetes.io/enforce=restricted \
  pod-security.kubernetes.io/enforce-version=v1.37 \
  pod-security.kubernetes.io/warn=restricted \
  pod-security.kubernetes.io/warn-version=v1.37

# Apply labels
kubectl --context "${AUTHLAB_CONTEXT:?}" label --overwrite namespace auth-lab \
  pod-security.kubernetes.io/enforce=restricted \
  pod-security.kubernetes.io/enforce-version=v1.37 \
  pod-security.kubernetes.io/warn=restricted \
  pod-security.kubernetes.io/warn-version=v1.37

# Snapshot existing FailedCreate events, apply the non-compliant Deployment, and wait for a new/updated PSA denial
(
  prior_rc=0
  prior_events=$(kubectl --context "${AUTHLAB_CONTEXT:?}" get events -n auth-lab --request-timeout=10s \
    --field-selector reason=FailedCreate \
    -o jsonpath='{range .items[*]}{.involvedObject.uid}{"|"}{.metadata.name}{"|"}{.metadata.resourceVersion}{"\n"}{end}') || prior_rc=$?
  if [ "$prior_rc" -ne 0 ]; then
    printf '%s\n' "Failed to snapshot existing FailedCreate events (exit ${prior_rc}); skipping Deployment apply and wait." >&2
    exit 1
  fi

  # Create a non-compliant Deployment
  apply_rc=0
  kubectl --context "${AUTHLAB_CONTEXT:?}" apply --request-timeout=10s -f - << 'EOF' || apply_rc=$?
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web-check
  namespace: auth-lab
spec:
  replicas: 1
  selector:
    matchLabels:
      app: web-check
  template:
    metadata:
      labels:
        app: web-check
    spec:
      serviceAccountName: app-reader
      containers:
      - name: app
        image: busybox:1.36
        command: ["sh", "-c", "sleep 3600"]
EOF
  if [ "$apply_rc" -ne 0 ]; then
    printf '%s\n' "Failed to apply Deployment web-check (exit ${apply_rc}); skipping ReplicaSet wait." >&2
    exit 1
  fi

  # Wait for web-check's current controller-owned ReplicaSet to record a new/updated PSA FailedCreate denial
  failed_create=0
  rs_name=""
  for i in 1 2 3 4 5 6 7 8 9 10; do
    dep_rc=0
    dep_meta=$(kubectl --context "${AUTHLAB_CONTEXT:?}" get deploy web-check -n auth-lab --request-timeout=10s \
      -o jsonpath='{.metadata.uid}{"|"}{.metadata.generation}{"|"}{.status.observedGeneration}{"|"}{.metadata.annotations.deployment\.kubernetes\.io/revision}' 2>/dev/null) || dep_rc=$?
    if [ "$dep_rc" -eq 0 ]; then
      IFS='|' read -r dep_uid dep_gen dep_obs dep_rev <<< "$dep_meta"
      if [ -n "$dep_uid" ] && [ -n "$dep_gen" ] && [ "$dep_gen" = "$dep_obs" ] && [ -n "$dep_rev" ]; then
        rs_rc=0
        rs_lines=$(kubectl --context "${AUTHLAB_CONTEXT:?}" get rs -l app=web-check -n auth-lab --request-timeout=10s \
          -o jsonpath='{range .items[*]}{.metadata.name}{"|"}{.metadata.uid}{"|"}{.metadata.annotations.deployment\.kubernetes\.io/revision}{"|"}{.metadata.ownerReferences[?(@.controller==true)].uid}{"\n"}{end}' 2>/dev/null) || rs_rc=$?
        if [ "$rs_rc" -eq 0 ] && [ -n "$rs_lines" ]; then
          while IFS='|' read -r cand_name cand_uid cand_rev cand_owner; do
            if [ -n "$cand_uid" ] && [ "$cand_owner" = "$dep_uid" ] && [ "$cand_rev" = "$dep_rev" ]; then
              ev_rc=0
              ev_lines=$(kubectl --context "${AUTHLAB_CONTEXT:?}" get events -n auth-lab --request-timeout=10s \
                --field-selector "involvedObject.uid=${cand_uid},reason=FailedCreate" \
                -o jsonpath='{range .items[*]}{.metadata.name}{"|"}{.metadata.resourceVersion}{"|"}{.message}{"\n"}{end}' 2>/dev/null) || ev_rc=$?
              if [ "$ev_rc" -eq 0 ] && [ -n "$ev_lines" ]; then
                while IFS='|' read -r ev_name ev_rv ev_msg; do
                  ev_key="${cand_uid}|${ev_name}|${ev_rv}"
                  if printf '%s' "$ev_msg" | grep -Fq 'violates PodSecurity "restricted:v1.37"' \
                    && ! printf '%s\n' "$prior_events" | grep -Fxq "$ev_key"; then
                    failed_create=1
                    rs_name="$cand_name"
                    break 3
                  fi
                done <<< "$ev_lines"
              fi
            fi
          done <<< "$rs_lines"
        fi
      fi
    fi
    sleep 1
  done

  if [ "$failed_create" -eq 1 ]; then
    kubectl --context "${AUTHLAB_CONTEXT:?}" get deploy,rs,pods -n auth-lab --request-timeout=10s
    kubectl --context "${AUTHLAB_CONTEXT:?}" describe rs "$rs_name" -n auth-lab --request-timeout=10s
  else
    printf '%s\n' "Timed out waiting for current web-check ReplicaSet FailedCreate PSA denial event after 10 attempts." >&2
    exit 1
  fi
)
```

Expected result: `kubectl apply` prints a `Warning: would violate PodSecurity "restricted:v1.37"`, the Deployment shows `0/1`, no Pods exist, and once controller reconciliation observes the current Deployment generation, the bounded subshell matches the current `web-check` ReplicaSet (controller owner UID equal to `deploy/web-check` and current `deployment.kubernetes.io/revision`) and a new or updated (`resourceVersion` absent from the pre-apply snapshot) `reason=FailedCreate` event containing `violates PodSecurity "restricted:v1.37"`, then prints the Deployment/ReplicaSet/Pod summary and `kubectl describe rs "$rs_name"` output. On timeout, the subshell prints an explicit error to stderr and exits non-zero (`1`) without closing an interactive shell. Confirm that exact PSA denial event appears before moving to remediation.

<details>
<summary>Solution guidance for remediating Task 3</summary>

Update the Deployment's Pod template with the required `restricted` controls for a Linux host-user-namespace Pod (an explicit non-zero `runAsUser` is optional for PSA as long as it is not `0`, and is set to `1000` here so kubelet's explicit-UID check succeeds before image metadata is consulted, allowing `busybox:1.36` to start under `runAsNonRoot: true`):

```bash
cat << 'EOF' | kubectl --context "${AUTHLAB_CONTEXT:?}" apply -f -
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web-check
  namespace: auth-lab
spec:
  replicas: 1
  selector:
    matchLabels:
      app: web-check
  template:
    metadata:
      labels:
        app: web-check
    spec:
      serviceAccountName: app-reader
      securityContext:
        runAsNonRoot: true
        runAsUser: 1000
        seccompProfile:
          type: RuntimeDefault
      containers:
      - name: app
        image: busybox:1.36
        command: ["sh", "-c", "sleep 3600"]
        securityContext:
          allowPrivilegeEscalation: false
          capabilities:
            drop: ["ALL"]
EOF

kubectl --context "${AUTHLAB_CONTEXT:?}" rollout status deploy/web-check -n auth-lab --timeout=60s
kubectl --context "${AUTHLAB_CONTEXT:?}" get pods -n auth-lab
```

Expected result: `deployment "web-check" successfully rolled out` and `1/1 Running`.

</details>

### Task 4: Enforce a `ValidatingAdmissionPolicy` on direct Deployment writes in `auth-lab`

Label `auth-lab` with `environment=staging`, create a `ValidatingAdmissionPolicy` and `ValidatingAdmissionPolicyBinding` that check direct `CREATE` and `UPDATE` writes on `apps/v1` `deployments` to cap `spec.replicas` at `3` in `environment=staging` namespaces (as a demonstration of direct Deployment writes; `kubectl scale` uses the separate `deployments/scale` subresource). First confirm with `--dry-run=server` that the policy hook has refreshed and actively denies a 4-replica patch (skipping both live patches if the probe does not observe the denial), then verify that the live 4-replica patch is denied while patching to `2` succeeds.

<details>
<summary>Solution guidance for Task 4</summary>

```bash
authlab_must_fail() {  # usage: authlab_must_fail '<text the error must contain>' <command...>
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
kubectl --context "${AUTHLAB_CONTEXT:?}" label namespace auth-lab environment=staging

cat << 'EOF' | kubectl --context "${AUTHLAB_CONTEXT:?}" apply -f -
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicy
metadata:
  name: max-three-replicas.example.com
spec:
  failurePolicy: Fail
  matchConstraints:
    resourceRules:
    - apiGroups: ["apps"]
      apiVersions: ["v1"]
      operations: ["CREATE", "UPDATE"]
      resources: ["deployments"]
  validations:
  - expression: "object.spec.replicas <= 3"
    message: "Direct Deployment writes in staging may not exceed 3 replicas."
---
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicyBinding
metadata:
  name: max-three-replicas-staging.example.com
spec:
  policyName: max-three-replicas.example.com
  validationActions: [Deny]
  matchResources:
    namespaceSelector:
      matchLabels:
        environment: staging
EOF

# Wait for the API server's policy informer/hook snapshot to refresh (bounded dry-run probe)
(
  active=0
  for i in 1 2 3 4 5 6 7 8 9 10; do
    rc=0
    out=$(kubectl --context "${AUTHLAB_CONTEXT:?}" patch deploy/web-check -n auth-lab \
      --dry-run=server --request-timeout=10s --type=merge \
      -p '{"spec":{"replicas":4}}' 2>&1) || rc=$?
    if [ "$rc" -ne 0 ] \
      && printf '%s' "$out" | grep -Fq "ValidatingAdmissionPolicy 'max-three-replicas.example.com' with binding 'max-three-replicas-staging.example.com' denied request: Direct Deployment writes in staging may not exceed 3 replicas."; then
      printf '%s\n' "$out"
      active=1
      break
    fi
    sleep 1
  done

  if [ "$active" -eq 1 ]; then
    # Expected to be denied by ValidatingAdmissionPolicy (live UPDATE on deployments)
    authlab_must_fail "ValidatingAdmissionPolicy 'max-three-replicas.example.com' with binding 'max-three-replicas-staging.example.com' denied request: Direct Deployment writes in staging may not exceed 3 replicas." \
      kubectl --context "${AUTHLAB_CONTEXT:?}" patch deploy/web-check -n auth-lab --request-timeout=10s --type=merge -p '{"spec":{"replicas":4}}'

    # Expected to succeed
    kubectl --context "${AUTHLAB_CONTEXT:?}" patch deploy/web-check -n auth-lab --request-timeout=10s --type=merge -p '{"spec":{"replicas":2}}'
    kubectl --context "${AUTHLAB_CONTEXT:?}" get deploy web-check -n auth-lab
  else
    printf '%s\n' "Policy probe did not observe the expected denial within 10 attempts; skipping live patches." >&2
    exit 1
  fi
)
```

Expected result: the bounded `--dry-run=server` probe (with `--request-timeout=10s` per request) requires both a non-zero exit status and a fixed-string match (`grep -Fq`) for the full policy/binding denial including the configured replica-cap message (so a policy evaluation error cannot satisfy the gate) before running either live patch. Once active, the live 4-replica patch fails with `ValidatingAdmissionPolicy 'max-three-replicas.example.com' with binding 'max-three-replicas-staging.example.com' denied request: Direct Deployment writes in staging may not exceed 3 replicas.`, and patching to `2` succeeds. As in Task 1, the expected denial sits in an `if`; an `UNEXPECTED:` line means the API server accepted the 4-replica patch. If the probe times out without seeing that exact denial, the subshell skips both live patches, prints an error to stderr, and exits non-zero (`1`) without closing an interactive shell. Note why this test uses `kubectl patch` rather than `kubectl scale`: `kubectl scale` writes to the `deployments/scale` subresource (`autoscaling/v1` `Scale`), which a rule matching only `resources: ["deployments"]` does not intercept unless `deployments/scale` is matched separately.

</details>

### Cleanup

Remove cluster-scoped objects first, then delete the lab namespace:

```bash
kubectl --context "${AUTHLAB_CONTEXT:?}" delete validatingadmissionpolicybinding max-three-replicas-staging.example.com
kubectl --context "${AUTHLAB_CONTEXT:?}" delete validatingadmissionpolicy max-three-replicas.example.com
kubectl --context "${AUTHLAB_CONTEXT:?}" delete clusterrole deploy-viewer
kubectl --context "${AUTHLAB_CONTEXT:?}" delete namespace auth-lab
```

If the optional block created this run's kind cluster, remove it last. The block refuses to run unless this session created the cluster and `AUTHLAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `AUTHLAB_DIR`, so a directory and a name restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. If it reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the block again. The block deletes only that per-run cluster, with the same Docker provider, then stores the output of `kind get clusters` and removes the run's directory (kubeconfig and `kubectl` cache) only when kind can list clusters and no longer lists the name; otherwise it stops and keeps the directory so you can run it again. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way: remove that file and its lock with `rm -f "$AUTHLAB_DIR/kubeconfig" "$AUTHLAB_DIR/kubeconfig.lock"` and run the block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. On success it unsets `KUBECONFIG` and `KUBECACHEDIR`, so this shell falls back to `~/.kube/config`. If you lose the Bash session, recover in a new one with the `AUTHLAB_DIR=...`, `AUTHLAB_CLUSTER=...` and `AUTHLAB_DOCKER_ID=...` lines the block printed (if you no longer have them, `ls -d /tmp/ckad-authlab.*` shows run directories, and each cluster name is `ckad-authlab-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `AUTHLAB_DOCKER_ID=$(<"$AUTHLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone). Set the variables to those values, confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `AUTHLAB_CREATED=true` and the Cleanup block. Do this only for a run directory and cluster you know this exercise created.

```bash
if [[ ${AUTHLAB_CREATED:-} == true && -n ${AUTHLAB_CLUSTER:-} && -d ${AUTHLAB_DIR:-} && -n ${AUTHLAB_DOCKER_ID:-} ]]; then
  if [[ ! $AUTHLAB_DIR =~ ^/tmp/ckad-authlab\.[[:alnum:]]{8}$ ||
    $AUTHLAB_CLUSTER != "ckad-authlab-$(printf %s "${AUTHLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$AUTHLAB_DIR and $AUTHLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2
  elif ! recorded=$(<"$AUTHLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$AUTHLAB_DOCKER_ID" ]]; then
    echo "The daemon record $AUTHLAB_DIR/docker-id is missing or differs from AUTHLAB_DOCKER_ID; nothing removed." >&2
  elif ! authlab_daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $authlab_daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run this block again." >&2
  elif KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$AUTHLAB_CLUSTER" --kubeconfig "$AUTHLAB_DIR/kubeconfig" &&
    authlab_clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) &&
    ! grep -qx -- "$AUTHLAB_CLUSTER" <<<"$authlab_clusters"; then
    rm -rf -- "$AUTHLAB_DIR/cache" && rm -f -- "$AUTHLAB_DIR/kubeconfig" && if ! extra=$(find "$AUTHLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $AUTHLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; false; elif rm -f -- "$AUTHLAB_DIR/docker-id" && rmdir -- "$AUTHLAB_DIR"; then true; else printf '%s\n' "$recorded" > "$AUTHLAB_DIR/docker-id"; false; fi &&
      unset KUBECONFIG KUBECACHEDIR AUTHLAB_DIR AUTHLAB_CLUSTER AUTHLAB_CREATED AUTHLAB_CONTEXT AUTHLAB_DOCKER_ID authlab_clusters authlab_daemon
  else
    echo "Could not confirm that kind deleted $AUTHLAB_CLUSTER; kept $AUTHLAB_DIR. Fix the error and run this block again." >&2
  fi
fi
```

### Success Criteria

- [ ] `kubectl auth whoami` reports your authenticated identity and groups, and `kubectl auth whoami --as=system:serviceaccount:auth-lab:app-reader` shows the ServiceAccount username and default groups populated by `kube-apiserver`.
- [ ] In the clean lab fixture, `kubectl auth can-i --as=system:serviceaccount:auth-lab:app-reader` returns `yes` for `list pods`, `list configmaps`, and `get pods --subresource=log` in `auth-lab`, and `no` for `list pods --subresource=log`, `get secrets` in `auth-lab`, and `list pods` in `default`.
- [ ] In the clean lab fixture, `RoleBinding/deploy-viewer-auth-lab` grants `list deployments.apps` in `auth-lab` (`yes`) while `default` returns `no`.
- [ ] The unhardened Deployment triggers a PSA warning on apply and a new/updated `FailedCreate` event referencing `violates PodSecurity "restricted:v1.37"` on the current controller-owned `web-check` ReplicaSet (`involvedObject.uid` matching `deploy/web-check` owner UID and current revision) after controller reconciliation, then rolls out `1/1 Running` after adding `restricted` `securityContext` fields.
- [ ] The `--dry-run=server` probe confirms the exact replica-cap denial from `max-three-replicas.example.com` and its binding before running the live patches, patching `web-check` to `4` replicas is denied with that policy message while patching to `2` succeeds, and all cluster-scoped and namespaced lab objects are cleaned up.

## Learner check

> Unlike Authentication and Authorization, Admission Control runs only on write and `CONNECT` requests—never on `get`, `list`, or `watch`—and any single denying controller aborts the request before etcd persistence (for live writes) or before serving the connection (for `CONNECT`).

Before moving on, trace what happens when a developer submits a standard host-user-namespace Deployment (`hostUsers` omitted) in a namespace with `pod-security.kubernetes.io/enforce=restricted` and a `ValidatingAdmissionPolicy` requiring an `owner` label on Deployments. Explain which gate runs first, why a missing `owner` label fails immediately on `kubectl apply` whereas a missing `runAsNonRoot: true` only stops the ReplicaSet from creating Pods, and why neither policy affects `kubectl get deployments`.

## Sources

- [Kubernetes: Controlling Access to the Kubernetes API](https://kubernetes.io/docs/concepts/security/controlling-access/)
- [Kubernetes: Authenticating](https://kubernetes.io/docs/reference/access-authn-authz/authentication/)
- [Kubernetes: User Impersonation (and Constrained Impersonation)](https://kubernetes.io/docs/reference/access-authn-authz/user-impersonation/)
- [Kubernetes: Managing Service Accounts](https://kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/)
- [Kubernetes: Authorization](https://kubernetes.io/docs/reference/access-authn-authz/authorization/)
- [Kubernetes: Using RBAC Authorization](https://kubernetes.io/docs/reference/access-authn-authz/rbac/)
- [Kubernetes API: SelfSubjectRulesReview v1](https://kubernetes.io/docs/reference/kubernetes-api/definitions/self-subject-rules-review-v1-authorization/)
- [Kubernetes: Admission Control in Kubernetes](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/)
- [Kubernetes: Pod Security Admission](https://kubernetes.io/docs/concepts/security/pod-security-admission/)
- [Kubernetes: Pod Security Standards](https://kubernetes.io/docs/concepts/security/pod-security-standards/)
- [Kubernetes: Use an Image Volume With a Pod](https://kubernetes.io/docs/tasks/configure-pod-container/image-volumes/)
- [Kubernetes: User Namespaces (Integration with Pod Security Standards)](https://kubernetes.io/docs/concepts/workloads/pods/user-namespaces/)
- [Kubernetes: Enforce Pod Security Standards with Namespace Labels](https://kubernetes.io/docs/tasks/configure-pod-container/enforce-standards-namespace-labels/)
- [Kubernetes: Enforce Pod Security Standards by Configuring the Built-in Admission Controller](https://kubernetes.io/docs/tasks/configure-pod-container/enforce-standards-admission-controller/)
- [Kubernetes: Validating Admission Policy](https://kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/)
- [Kubernetes: Mutating Admission Policy](https://kubernetes.io/docs/reference/access-authn-authz/mutating-admission-policy/)
- [Kubernetes API: Role v1](https://kubernetes.io/docs/reference/kubernetes-api/rbac/role-v1/)
- [Kubernetes API: RoleBinding v1](https://kubernetes.io/docs/reference/kubernetes-api/rbac/role-binding-v1/)
- [Kubernetes API: Pod v1 (`runAsNonRoot` / `runAsUser`)](https://kubernetes.io/docs/reference/kubernetes-api/workload-resources/pod-v1/)
- [Kubernetes API: Deployment v1 (`spec.replicas` defaulting)](https://kubernetes.io/docs/reference/kubernetes-api/workload-resources/deployment-v1/)
- [Kubernetes: Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)
- [Kubernetes API: ValidatingAdmissionPolicy v1](https://kubernetes.io/docs/reference/kubernetes-api/admissionregistration/validating-admission-policy-v1/)
- [Kubernetes API: ValidatingAdmissionPolicyBinding v1](https://kubernetes.io/docs/reference/kubernetes-api/admissionregistration/validating-admission-policy-binding-v1/)
- [Kubernetes API: MutatingAdmissionPolicy v1](https://kubernetes.io/docs/reference/kubernetes-api/admissionregistration/mutating-admission-policy-v1/)
- [Kubernetes kubectl reference: kubectl auth can-i](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_can-i/)
- [Kubernetes kubectl reference: kubectl auth whoami](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_whoami/)
- [Kubernetes kubectl reference: kubectl api-resources](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_api-resources/)
- [Kubernetes kubectl reference: kubectl create namespace](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_namespace/)
- [Kubernetes kubectl reference: kubectl create serviceaccount](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_serviceaccount/)
- [Kubernetes kubectl reference: kubectl create role](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_role/)
- [Kubernetes kubectl reference: kubectl create rolebinding](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_rolebinding/)
- [Kubernetes kubectl reference: kubectl create clusterrole](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_clusterrole/)
- [Kubernetes kubectl reference: kubectl label](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_label/)
- [Kubernetes kubectl reference: kubectl apply](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_apply/)
- [Kubernetes kubectl reference: kubectl replace](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_replace/)
- [Kubernetes kubectl reference: kubectl patch](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_patch/)
- [Kubernetes kubectl reference: kubectl get](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_get/)
- [Kubernetes kubectl reference: kubectl describe](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_describe/)
- [Kubernetes kubectl reference: kubectl delete](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_delete/)
- [Kubernetes kubectl reference: kubectl rollout status](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_status/)
- [Kubernetes: API Concepts (Dry-run and Field Validation)](https://kubernetes.io/docs/reference/using-api/api-concepts/)
- [Kubernetes: Server-Side Apply (Access Control and Permissions)](https://kubernetes.io/docs/reference/using-api/server-side-apply/)
- [Kubernetes: Resource Quotas](https://kubernetes.io/docs/concepts/policy/resource-quotas/)
- [Kubernetes: Dynamic Admission Control](https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/)
- [Kubernetes v1.37.0 source: ConnectResource handler](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/handlers/rest.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: DELETE handler (`DeleteResource`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/handlers/delete.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: DELETE admission callback (`AdmissionToValidateObjectDeleteFunc`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/registry/rest/delete.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: PATCH admission operation mapping](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/handlers/patch.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: NamespaceLifecycle.Admit](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/admission/plugin/namespace/lifecycle/admission.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: Impersonation filter (default ServiceAccount and `system:authenticated` groups)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/filters/impersonation/impersonation.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: Constrained impersonation modes (`serviceAccountImpersonationMode`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/filters/impersonation/mode.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: kubectl apply patcher](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/apply/patcher.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: kubelet `verifyRunAsNonRoot` precedence](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/security_context_others.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: Pod Security Admission restricted volumes check (`check_restrictedVolumes.go`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/pod-security-admission/policy/check_restrictedVolumes.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: Pod Security Admission baseline procMount user-namespace relaxation (`check_procMount_baseline.go`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/pod-security-admission/policy/check_procMount_baseline.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: Pod Security Admission bounded namespace evaluation](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/pod-security-admission/admission/admission.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: ValidatingAdmissionPolicy validator default Invalid reason](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/admission/plugin/policy/validating/validator.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: ReplicaSet FailedCreate event](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/controller_utils.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: Event selectable fields (`involvedObject.uid`, `reason`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/event/strategy.go) <!-- exam-version-literal: example 1.37 -->
- [kind releases (`kindest/node:v1.37.0`)](https://github.com/kubernetes-sigs/kind/releases)

## Next Module

[Part 4 Cumulative Quiz](../part4-cumulative-quiz/) - Test your mastery of environment, configuration, security, RBAC, and admission control topics.
