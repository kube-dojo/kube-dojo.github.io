---
revision_pending: false
title: "Module 4.7: Authentication, Authorization, and Admission Control"
slug: k8s/ckad/part4-environment/module-4.7-auth-and-admission
sidebar:
  order: 7
---

> **Complexity**: `[MEDIUM]` - Core CKAD Domain 4 competency (Application Environment, Configuration and Security)
>
> **Time to Complete**: 45-60 minutes (reading and hands-on exercise, excluding cluster creation)
>
> **Prerequisites**: [Module 4.4: SecurityContexts](../module-4.4-securitycontext/), [Module 4.5: ServiceAccounts](../module-4.5-serviceaccounts/), and basic Namespace, Pod, and Deployment manifests
>
> **Exam environment**: Kubernetes {{exam-version ckad}}

---

## Learning Outcomes

After completing this module, you will be able to:

- **Trace** a Kubernetes API request through TLS, authentication, authorization, and admission control (including mutating vs. validating phases and read vs. write/connect paths) to pinpoint which gate rejected a call.
- **Implement** namespace-scoped least-privilege RBAC (`Role`, `RoleBinding`, and a `RoleBinding` referencing a `ClusterRole`) for an application ServiceAccount and verify permissions with `kubectl auth whoami` and `kubectl auth can-i`.
- **Configure** and test Pod Security Admission namespace labels (`enforce`, `audit`, `warn`, and version pins), diagnose Deployments whose ReplicaSets are blocked at Pod creation, and harden Pod specs to pass `restricted`.
- **Diagnose** `ValidatingAdmissionPolicy` rejections by reading CEL expressions, binding scopes, and `validationActions`, and distinguish admission rejections from RBAC (`403 Forbidden`) and authentication (`401 Unauthorized`) errors.

---

## Why This Module Matters

Hypothetical scenario: you deploy a release-status service into a newly hardened namespace called `payments`. Three things break in ten minutes. First, `kubectl apply` accepts your Deployment, prints a warning about `runAsNonRoot`, and yet `kubectl get pods` stays empty. Second, after you harden the Pod template and the container starts, the application logs `403 Forbidden` when trying to list ConfigMaps in `payments`. Third, when you raise `spec.replicas` to `6` for a load test, `kubectl apply` fails immediately with a message naming a `ValidatingAdmissionPolicy` and the rule `object.spec.replicas <= 5`.

Each failure came from a different gate in the API server request pipeline, and each needs a different fix. Widening RBAC permissions will not unblock a Pod Security Admission rejection. Relaxing a namespace security label will not fix a missing `RoleBinding`. Rotating a ServiceAccount token will not satisfy a `ValidatingAdmissionPolicy`.

[Module 4.4](../module-4.4-securitycontext/) showed how to harden a Pod's `securityContext`, and [Module 4.5](../module-4.5-serviceaccounts/) showed how Pods receive ServiceAccount identities and projected tokens. This module connects those pieces into the full API access pipeline from an application developer's perspective: **who you are** (authentication), **which actions you may invoke** (authorization), and **whether an object or connection is allowed** (admission control) ([Controlling Access to the Kubernetes API](https://v1-37.docs.kubernetes.io/docs/concepts/security/controlling-access/)). For cluster-administrator depth beyond developer scope, see [CKA Module 1.6: RBAC](/k8s/cka/part1-cluster-architecture/module-1.6-rbac/) and [CKS Module 4.2: Pod Security Admission](/k8s/cks/part4-microservice-vulnerabilities/module-4.2-pod-security-admission/).

---

## 1. The Kubernetes API Request Pipeline

Every request from `kubectl`, an in-cluster application client, or a controller talks to `kube-apiserver` over HTTPS secured with **TLS** (Transport Layer Security), on port `6443` by default ([Transport security](https://v1-37.docs.kubernetes.io/docs/concepts/security/controlling-access/#transport-security)). Before `kube-apiserver` writes any change to `etcd` (the cluster's backing key-value store), the request passes through an ordered chain of gates ([Controlling Access to the Kubernetes API](https://v1-37.docs.kubernetes.io/docs/concepts/security/controlling-access/)).

```text
Client (kubectl, Pod client, Controller)
   │  HTTPS / TLS
   ▼
┌──────────────────────────────────────────────────────────┐
│ 1. Authentication  ("Who are you?")                      │
│    X.509 cert, ServiceAccount JWT, OIDC, webhook, proxy  │
│    • First matching authenticator wins                   │
│    • Error / no match (or no creds & anonymous disabled) │
│      ──► HTTP 401 Unauthorized (STOP)                    │
│    • No creds + anonymous enabled ──► system:anonymous   │
└──────────────────────────┬───────────────────────────────┘
                           ▼
┌──────────────────────────────────────────────────────────┐
│ 2. Authorization  ("May you run this verb here?")        │
│    Evaluated in configured order (e.g., Node, RBAC)      │
│    • First explicit Allow or Deny wins                   │
│    • All NoOpinion ──► default deny (HTTP 403 Forbidden) │
└──────────────────────────┬───────────────────────────────┘
                           │
         ┌─────────────────┴──────────────────────┐
         │ Reads                                  │ Writes (CREATE, UPDATE,
         │ (get, list, watch)                     │ PATCH, DELETE) & CONNECT
         ▼                                        ▼
  [Bypasses Admission]             ┌──────────────────────────────────┐
         │                         │ 3. Admission Control             │
         │                         │    a) Decode & field validation  │
         │                         │    b) Mutating admission         │
         │                         │       (defaults, labels, patches)│
         │                         │    c) Post-mutation validation   │
         │                         │    d) Validating admission       │
         │                         │       (PodSecurity, Quota, VAP)  │
         │                         │    • ANY denial ──► STOP         │
         │                         └──────────────┬───────────────────┘
         ▼                                        ▼
   Return object                    Persist to etcd (or serve CONNECT)
```

Three rules separate these gates cleanly when you are reading an error message:

- **Authentication stops at the first success.** When multiple authenticators are enabled, the first one that verifies the request wins, and `kube-apiserver` does not guarantee the order in which authenticators run ([Authentication methods](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/authentication/#authentication-methods)). If no authenticator succeeds (for example, an expired certificate or invalid bearer token, or no credentials when anonymous access is disabled), `kube-apiserver` returns **HTTP 401 Unauthorized**. If no credentials are sent and anonymous requests are enabled for that path (the default whenever an authorization mode other than `AlwaysAllow` is configured), `kube-apiserver` assigns user `system:anonymous` and group `system:unauthenticated` and sends the request to Authorization, where it normally hits **HTTP 403 Forbidden** ([Anonymous requests](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/authentication/#anonymous-requests)).
- **Authorization stops at the first explicit decision.** `kube-apiserver` checks configured authorizers in order (`--authorization-mode` or structured `--authorization-config`) and stops at the first `Allow` or `Deny` ([Authorization verdicts](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/authorization/#determine-whether-a-request-is-allowed-or-denied)). If every authorizer returns `NoOpinion`, Kubernetes enforces **default deny** (`HTTP 403 Forbidden`). If an authorizer (such as an unreachable webhook) fails with an unresolved evaluation error, the request can instead fail with `HTTP 500`.
- **Admission control is unanimous and skips reads.** Admission controllers inspect write requests (`CREATE`, `UPDATE`, `PATCH`, `DELETE`) and `CONNECT` requests (`exec`, `attach`, `port-forward`, `proxy`), never read requests (`get`, `list`, `watch`) ([Admission control](https://v1-37.docs.kubernetes.io/docs/concepts/security/controlling-access/#admission-control)). If **any** enforcing admission plugin or policy denies the request, it is rejected before `etcd` persistence (or before opening a `CONNECT` stream).

Three practical request-path details prevent common surprises on Kubernetes {{exam-version ckad}}:

1. **Pod streaming (`exec`, `attach`, `port-forward`) checks `create` on WebSocket upgrades:** Modern `kubectl` upgrades `pods/exec`, `pods/attach`, and `pods/portforward` over WebSockets starting with an HTTP `GET`, which passes initial Authorization as `get`. In Kubernetes {{exam-version ckad}}, the feature gate [`AuthorizePodWebsocketUpgradeCreatePermission`](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/#feature-gates-for-alpha-or-beta-features) (beta, enabled by default since `v1.35`) runs a second authorization check for **`create`** on that subresource before serving the stream. Granting only `get` on `pods/exec` therefore fails with `403 Forbidden`.
2. **`PATCH` maps to `CREATE` or `UPDATE` in admission:** Authorization evaluates HTTP `PATCH` under the `patch` verb, while admission sees `UPDATE` when patching an existing object or `CREATE` when creating a new one (such as with **Server-Side Apply**). When Server-Side Apply creates a missing object, `kube-apiserver` also requires **`create`** authorization ([Server-Side Apply permissions](https://v1-37.docs.kubernetes.io/docs/reference/using-api/server-side-apply/#rbac-and-permissions)).
3. **`DELETE` and `CONNECT` skip object-body creation:** A `DELETE` validates `DeleteOptions` and runs admission against the stored object before removing it from `etcd`; a `CONNECT` validates connect options, runs admission (plus the `create` check for Pod streams), and serves the stream without writing to `etcd`. Server-side dry-run (`--dry-run=server`) executes the full pipeline—including admission—without persisting changes ([Dry-run](https://v1-37.docs.kubernetes.io/docs/reference/using-api/api-concepts/#dry-run)).

> **Pause and predict:** A developer runs `kubectl get secrets -n payments` and gets `403 Forbidden`. Another developer runs `kubectl apply --dry-run=server -f pod.yaml -n payments` and gets `Forbidden` mentioning `violates PodSecurity "restricted:v1.37"`. Why could a `ValidatingAdmissionPolicy` never have caused the `kubectl get secrets` error?

<details>
<summary>Check your prediction</summary>

Read verbs (`get`, `list`, `watch`) bypass admission control completely, so a `ValidatingAdmissionPolicy` never evaluates `kubectl get secrets` ([Controlling Access to the Kubernetes API](https://v1-37.docs.kubernetes.io/docs/concepts/security/controlling-access/)). The `403 Forbidden` on `get secrets` came from Authorization (such as a missing RBAC rule). In contrast, `kubectl apply --dry-run=server` sends a write request, which passes Authorization and then reaches the validating `PodSecurity` admission controller.

</details>

---

## 2. Authentication: Proving Identity to the API Server

Kubernetes recognizes two kinds of authenticated identities: **normal users** (humans and external automation) and **ServiceAccounts** (namespaced API objects used by Pods and in-cluster automation) ([Users in Kubernetes](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/authentication/#users-in-kubernetes)). Kubernetes has no `User` API object and does not store human passwords in `etcd`; instead, `kube-apiserver` verifies credentials through configured authenticators:

| Method | Typical Caller | How Identity Is Derived | Developer Relevance |
|---|---|---|---|
| **ServiceAccount JWTs** | Pods calling the API | Short-lived signed **JSON Web Token (JWT)** (`system:serviceaccount:<ns>:<name>`) projected into the Pod by the kubelet ([Service account tokens](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/authentication/#service-account-tokens)) | Selected via `spec.serviceAccountName` ([Module 4.5](../module-4.5-serviceaccounts/)). |
| **X.509 Client Certificates** | `kubectl` users, control plane | TLS certificate signed by the cluster CA: `CN` becomes the username; each `O` becomes a group ([X.509 client certificates](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/authentication/#x509-client-certificates)) | Stored in `kubeconfig`; Kubernetes has no client cert revocation, so a signed cert stays valid until it expires. |
| **OpenID Connect (OIDC) / JWT** | Enterprise SSO users | Signed JWT verified against an external identity provider ([JSON Web Token authentication](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/authentication/#json-web-token-authentication)) | Expired SSO tokens return `401 Unauthorized` when no other authenticator matches. |
| **Webhook Token / Proxy** | Cloud IAM, reverse proxies | External service or TLS proxy supplies username and groups ([External integrations](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/authentication/#external-integrations)) | Dynamic group mappings make identity inspection essential before debugging RBAC. |

To see how `kube-apiserver` identifies your current `kubeconfig` context, run `kubectl auth whoami` ([`kubectl auth whoami`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_whoami/)). It submits a [`SelfSubjectReview`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/authentication-resources/self-subject-review-v1/) (permitted for all authenticated users by the built-in `system:basic-user` ClusterRole) and returns your resolved username and groups without storing an object:

```bash
kubectl auth whoami
```

Real output from a Kubernetes `v1.37.0` `kind` cluster (the certificate digest varies per cluster):

```text
ATTRIBUTE                                           VALUE
Username                                            kubernetes-admin
Groups                                              [kubeadm:cluster-admins system:authenticated]
Extra: authentication.kubernetes.io/credential-id   [X509SHA256=<cert-sha256>]
```

If `kubectl auth whoami` itself returns `error: You must be logged in to the server (Unauthorized)` (`HTTP 401`), stop debugging RBAC—your credentials failed at Authentication. Check your active `kubeconfig` context, client certificate expiry, OIDC login, or ServiceAccount token mount.

---

## 3. Authorization: Application RBAC and `kubectl auth can-i`

Once Authentication identifies the caller, Authorization checks whether that identity may run a specific **verb** (`get`, `list`, `watch`, `create`, `update`, `patch`, `delete`) on a specific **resource** (or non-resource URL such as `/healthz`) in a target namespace ([Request attributes used in authorization](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/authorization/#request-attributes-used-in-authorization)). Among the supported authorizers (`Node`, `RBAC`, `Webhook`, `ABAC`, `AlwaysAllow`, `AlwaysDeny`), **Role-Based Access Control (RBAC)** (`rbac.authorization.k8s.io/v1`) is the standard mechanism for application permissions ([Using RBAC Authorization](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/rbac/)).

Two core rules govern RBAC:

1. **RBAC is purely additive.** There are no deny rules; anything not explicitly granted is denied by default.
2. **Permissions and bindings are split across four objects** ([API overview](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/rbac/#api-overview)):

| Permission Object | Binding Object | Effective Scope | Typical Developer Use Case |
|---|---|---|---|
| `Role` | `RoleBinding` | Single namespace (the binding's namespace) | Grant one app's ServiceAccount read access to ConfigMaps in `payments`. |
| `ClusterRole` | `RoleBinding` | Single namespace (the binding's namespace) | Reuse a shared `ClusterRole` (such as built-in `view`) inside one namespace only. |
| `ClusterRole` | `ClusterRoleBinding` | All namespaces + cluster-scoped resources | Grant a cluster-wide controller read access to Nodes or Pods everywhere. |

Notice the middle row: a `RoleBinding` in namespace `payments` can reference either a `Role` in `payments` **or** a cluster-scoped `ClusterRole` ([RoleBinding and ClusterRoleBinding](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/rbac/#rolebinding-and-clusterrolebinding)). When a `RoleBinding` references a `ClusterRole`, those permissions apply **only inside the `RoleBinding`'s namespace**, never across other namespaces or cluster-scoped resources. Platform teams use this pattern to maintain one reusable `ClusterRole` and bind it safely namespace by namespace.

### Writing Least-Privilege RBAC Rules

Each rule in a `Role` or `ClusterRole` specifies `apiGroups`, `resources`, and `verbs` (plus optional `resourceNames` to target individual named objects) ([Referring to resources](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/rbac/#referring-to-resources)). Watch three details that cause most RBAC bugs:

- **Exact `apiGroups`:** Core resources (`pods`, `services`, `configmaps`, `secrets`, `serviceaccounts`) belong to the empty string `""`. `deployments` and `replicasets` belong to `"apps"`, `jobs` and `cronjobs` to `"batch"`, and `endpointslices` to `"discovery.k8s.io"`. When unsure, run `kubectl api-resources` rather than guessing.
- **Explicit subresources:** A subresource is a nested endpoint on a resource, such as `pods/log`, `pods/exec`, or `deployments/scale`. Reading Pod logs sends `GET` on `pods/log`, so give `pods/log` its own rule with `verbs: ["get"]` instead of bundling it with `list` and `watch`. Interactive `kubectl exec`, `attach`, and `port-forward` require `create` on `pods/exec`, `pods/attach`, or `pods/portforward` (and `get` too when clients upgrade over WebSockets).
- **How `resourceNames` behaves:** You cannot restrict `deletecollection` or **top-level** `create` requests with `resourceNames`, because the object name is not known at authorization time (though `resourceNames` *can* restrict `create` on a subresource such as `pods/exec` because the Pod already exists). `list` and `watch` match a `resourceNames` rule only when the request includes a `metadata.name` field selector for that exact name.

This manifest grants ServiceAccount `status-checker` in namespace `payments` least-privilege access: read `pods` and `configmaps`, read `pods/log` (`get` only), and read one named Secret (`status-webhook-key`):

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

**`roleRef` is immutable** on both `RoleBinding` and `ClusterRoleBinding` ([RoleBinding and ClusterRoleBinding](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/rbac/#rolebinding-and-clusterrolebinding)). Attempting to edit `roleRef.name` in place fails validation—this prevents someone who can edit a binding's `subjects` list from silently swapping in a more privileged role.

> **Production warning:** On a live cluster, deleting a `RoleBinding` before its replacement exists causes immediate `403 Forbidden` failures for running workloads. When permissions can safely overlap, create and verify the replacement binding under a new name first, then delete the old binding. In a disposable practice cluster, deleting and recreating the binding is fine.

### Imperative Creation and Testing with `kubectl auth can-i`

In daily work and on the CKAD exam, generate or create simple Roles and RoleBindings with `kubectl create` (add `--dry-run=client -o yaml` when you want to edit multiple rules before applying):

```bash
# Syntax examples (replace NAMESPACE and SA_NAME)
kubectl create role pod-inspector -n NAMESPACE \
  --verb=get,list,watch --resource=pods,deployments.apps \
  --dry-run=client -o yaml

kubectl create rolebinding pod-inspector-binding -n NAMESPACE \
  --role=pod-inspector --serviceaccount=NAMESPACE:SA_NAME \
  --dry-run=client -o yaml
```

To prove what an identity can and cannot do without deploying a test Pod, use **`kubectl auth can-i`** with user **impersonation** (`--as=...`), which requires either traditional `impersonate` rights or **Constrained Impersonation** (`ConstrainedImpersonation`, beta and enabled by default since Kubernetes 1.36) ([`kubectl auth can-i`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_can-i/), [User Impersonation](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/user-impersonation/)) <!-- exam-version-literal: historical 1.36 -->:

```bash
# Syntax examples: verify identity first, then test both positive and negative permissions
kubectl auth whoami --as=system:serviceaccount:NAMESPACE:SA_NAME
kubectl auth can-i list deployments.apps --as=system:serviceaccount:NAMESPACE:SA_NAME -n NAMESPACE
kubectl auth can-i get pods --subresource=log --as=system:serviceaccount:NAMESPACE:SA_NAME -n NAMESPACE
kubectl auth can-i get secrets --as=system:serviceaccount:NAMESPACE:SA_NAME -n NAMESPACE
```

Two rules keep `kubectl auth can-i` reliable:

1. **Always write the full ServiceAccount prefix:** `system:serviceaccount:NAMESPACE:SA_NAME`. Passing `--as=SA_NAME` tests a normal user named `SA_NAME` instead of the ServiceAccount, without the ServiceAccount's bindings or default groups (`system:serviceaccounts` and `system:serviceaccounts:NAMESPACE`). Passing `--as-group=...` replaces default groups (while `kube-apiserver` still appends `system:authenticated` for non-anonymous users), so check resolved groups with `kubectl auth whoami` using the same `--as` flags.
2. **Test both `yes` and `no`:** `kubectl auth can-i` exits `0` on `yes` and `1` on `no`. Confirm intended verbs return `yes`, and confirm excluded verbs, Secrets, and other namespaces return `no`. Treat `kubectl auth can-i --list` as a convenience summary rather than a complete proof, because its `SelfSubjectRulesReview` output can be incomplete depending on the cluster's authorizers ([`SelfSubjectRulesReview v1`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/authorization-resources/self-subject-rules-review-v1/)).

---

## 4. Admission Control: Mutating Before Validating

Authorization checks **who** is calling and **which verb and resource** they target, but it never inspects fields inside a Pod or Deployment manifest. **Admission controllers** are plugins built into `kube-apiserver` (plus dynamic policy and webhook extensions) that intercept write and `CONNECT` requests after Authorization and before `etcd` persistence ([Admission Control in Kubernetes](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/admission-controllers/)).

For object writes (`CREATE`, `UPDATE`, `PATCH`), `kube-apiserver` first decodes the payload and runs **field validation**—wrongly typed fields fail decoding, and unknown or duplicate fields fail under `fieldValidation=Strict` (`kubectl`'s default) ([Field validation](https://v1-37.docs.kubernetes.io/docs/reference/using-api/api-concepts/#field-validation)). Admission then runs in two phases separated by post-mutation resource validation ([Admission control phases](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#admission-control-phases)):

1. **Mutating phase (modifies objects, and may reject early):**
   - `ServiceAccount` sets `spec.serviceAccountName: default` when omitted and injects the projected token volume unless automount is disabled ([ServiceAccount admission controller](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-admission-controller)).
   - `LimitRanger` injects default container CPU and memory requests and limits from a namespace `LimitRange` ([Limit Ranges](https://v1-37.docs.kubernetes.io/docs/concepts/policy/limit-range/)).
   - `DefaultStorageClass` fills in `spec.storageClassName` on new PVCs when omitted and a default StorageClass exists.
   - `NamespaceLifecycle` rejects writes into missing or terminating namespaces and blocks deletion of `default`, `kube-system`, and `kube-public`.
   - `MutatingAdmissionPolicy` (stable and enabled by default since Kubernetes 1.36) and `MutatingAdmissionWebhook` apply custom mutations ([Mutating Admission Policy](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/mutating-admission-policy/)) <!-- exam-version-literal: historical 1.36 -->.
2. **Post-mutation validation and Validating phase (read-only; accept or reject):**
   - Resource validation checks the final mutated object before validating controllers run.
   - `PodSecurity` checks Pod fields against the namespace's Pod Security Standards.
   - `ResourceQuota` checks that the mutated object fits inside namespace quotas ([Resource Quotas](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/)).
   - `LimitRanger` enforces min/max bounds from the namespace `LimitRange`.
   - `ValidatingAdmissionPolicy` (stable since Kubernetes 1.30) and `ValidatingAdmissionWebhook` evaluate custom cluster policies ([Validating Admission Policy](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/)) <!-- exam-version-literal: historical 1.30 -->.

Because mutating admission runs **before** validating admission, defaults injected by `LimitRanger` can satisfy a `ResourceQuota` requiring CPU and memory limits on every Pod. Conversely, if a mutating webhook or `MutatingAdmissionPolicy` injects a sidecar that omits `allowPrivilegeEscalation: false` into a `restricted` namespace, `PodSecurity` catches and rejects the Pod in phase 2. Knowing about `MutatingAdmissionPolicy` (which mutates objects in-process using CEL `ApplyConfiguration` or `JSONPatch`) also explains why a Pod can gain extra labels or sidecars even when `kubectl get mutatingwebhookconfigurations` is empty.

---

## 5. Pod Security Admission (PSA) for Application Developers

**Pod Security Admission (PSA)** is the built-in validating admission controller (stable since Kubernetes 1.25) that enforces the **Pod Security Standards (PSS)** per namespace through standard labels ([Pod Security Admission](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-admission/)) <!-- exam-version-literal: historical 1.25 -->. Every non-exempt Pod in a labeled namespace is checked against one of three cumulative profiles ([Pod Security Standards](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/)):

| Profile | Security Posture | Key Rules Developers Must Know |
|---|---|---|
| `privileged` | Unrestricted | No restrictions; intended for trusted cluster infrastructure. |
| `baseline` | Prevents known privilege escalations | Allows default Pods; forbids `privileged: true`, `hostNetwork`/`hostPID`/`hostIPC`, `hostPath` volumes, `hostPort`, dangerous `capabilities.add`, and `httpGet.host`/`tcpSocket.host` in probes and lifecycle hooks (`v1.34+`) ([Baseline](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/#baseline)). |
| `restricted` | Hardening best practices | Everything in `baseline`, plus: only allowed volume types (`configMap`, `csi`, `downwardAPI`, `emptyDir`, `ephemeral`, `image` [stable since `v1.36`], `persistentVolumeClaim`, `projected`, `secret`); Linux-only (`spec.os.name != windows`) controls requiring `allowPrivilegeEscalation: false`, `seccompProfile.type` of `RuntimeDefault` or `Localhost`, and `capabilities.drop: ["ALL"]` (only `NET_BIND_SERVICE` may be added back); and—for Pods using the host user namespace (`hostUsers` omitted or `true`)—`runAsNonRoot: true` and `runAsUser` unset or non-zero ([Restricted](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/#restricted)). |

### Namespace Labels and the Three Modes

Each namespace can set up to three independent modes, each with an optional version pin (`v1.37` or `latest`) ([Pod Security Admission labels for namespaces](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-admission/#pod-security-admission-labels-for-namespaces)):

- `pod-security.kubernetes.io/enforce: <level>` — **Rejects** violating Pods.
- `pod-security.kubernetes.io/warn: <level>` — Allows the request and returns a **user-facing warning** to `kubectl`.
- `pod-security.kubernetes.io/audit: <level>` — Allows the request and records an **audit annotation** in the audit log.
- `pod-security.kubernetes.io/<mode>-version: v1.37` — Pins the rule revision so a later cluster upgrade does not unexpectedly reject replacement Pods for existing workloads.

When you set `enforce` without setting `warn`, standard PSA defaults automatically raise `warn` (and `warn-version`) to match `enforce` on requests that PSA allows (such as Deployment writes), whereas direct Pod creations that `enforce` rejects return the denial without a redundant warning. Omitting `audit` leaves `audit` at the cluster default (`privileged`).

Before tightening an existing namespace to `restricted`, run a **server-side dry run** so `kube-apiserver` evaluates existing Pods and prints violations without changing the namespace ([Enforce Pod Security Standards with Namespace Labels](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/enforce-standards-namespace-labels/#add-labels-to-existing-namespaces-with-kubectl-label)):

```bash
# Syntax example (server-side dry-run preview)
kubectl label --dry-run=server --overwrite namespace NAMESPACE \
  pod-security.kubernetes.io/enforce=restricted \
  pod-security.kubernetes.io/enforce-version=v1.37
```

### The Critical Developer Trap: Deployments vs. Pods

**`warn` and `audit` evaluate workload resources (`Deployment`, `ReplicaSet`, `StatefulSet`, `DaemonSet`, `Job`, `CronJob`), whereas `enforce` applies only to Pod objects** (on Pod creation and significant Pod updates such as changing an image or adding an ephemeral container) ([Workload resources and Pod templates](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-admission/#workload-resources-and-pod-templates)).

When you apply a Deployment into a namespace with `enforce=restricted` and `warn=restricted`, and the Pod template misses a `restricted` field:

1. `kubectl apply` **succeeds** (`deployment.apps/checkout created`) and prints `Warning: would violate PodSecurity "restricted:v1.37": ...`.
2. The Deployment controller creates a ReplicaSet, and the ReplicaSet controller tries to create Pods.
3. `PodSecurity` **rejects** every Pod creation request.
4. `kubectl get deploy` shows `0/N` ready, `kubectl get pods` is empty, and the real error sits in `kubectl describe rs -n NAMESPACE` or `kubectl get events -n NAMESPACE` (`FailedCreate ... violates PodSecurity "restricted:v1.37"`).

> **Pause and predict:** You apply a CronJob in a namespace labeled `enforce=restricted` and `warn=privileged`. `kubectl apply` exits `0` with no warning, yet no Pods ever run on schedule. Why was there no warning, and where do you confirm the block?

<details>
<summary>Check your prediction</summary>

`enforce` applies only to Pod objects, so the CronJob write succeeded; setting `warn=privileged` explicitly suppressed workload-template warnings (omitting `warn` would have inherited `restricted` and warned on apply). Inspect `kubectl describe job JOB_NAME -n NAMESPACE` or `kubectl get events -n NAMESPACE --sort-by=.lastTimestamp` to see the `FailedCreate` event naming `PodSecurity "restricted"`.

</details>

### Making a Pod Pass `restricted`

For Linux Pods using the host user namespace (`spec.hostUsers` omitted or `true`), every container—including `initContainers` and `ephemeralContainers`—must satisfy `restricted` ([Restricted](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/#restricted)):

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
    image: busybox:1.37.0
    command: ["sh", "-c", "sleep 3600"]
    securityContext:
      allowPrivilegeEscalation: false
      capabilities:
        drop: ["ALL"]
```

Three details prevent subtle failures:

- **Pod-level vs. container-level fields:** `runAsNonRoot: true` and `seccompProfile.type: RuntimeDefault` can be set once at the Pod level to cover all containers (unless overridden). `allowPrivilegeEscalation: false` and `capabilities.drop: ["ALL"]` exist only at the container level and must appear on every container, `initContainer`, and `ephemeralContainer`.
- **Admission vs. kubelet runtime:** At admission time, PSA reads only the Pod manifest and never inspects the image; `runAsUser` may be omitted or any non-zero UID (only `0` is forbidden). At runtime on Linux, if `runAsNonRoot: true` is set and `runAsUser` is omitted, the kubelet inspects the image's default user and refuses to start if it defaults to root (`0`) ([`Pod v1`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/workload-resources/pod-v1/)). Setting `runAsUser: 1000` lets root-defaulting images like `busybox:1.37.0` start cleanly.
- **Linux user namespaces (`hostUsers: false`):** `UserNamespacesSupport` graduated to stable in Kubernetes 1.36 ([User Namespaces](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/user-namespaces/)) <!-- exam-version-literal: historical 1.36 -->. For Linux Pods with `spec.hostUsers: false`, container UID `0` maps to an unprivileged UID on the host, so PSA revisions `v1.35+` relax `runAsNonRoot` and `runAsUser` under `restricted` (while keeping `allowPrivilegeEscalation: false`, `capabilities.drop: ["ALL"]`, `seccompProfile`, and allowed volume types) ([Integration with Pod security admission checks](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/user-namespaces/#integration-with-pod-security-admission-checks)).

---

## 6. `ValidatingAdmissionPolicy`: In-Process CEL Policies

Pod Security Admission enforces the three built-in Pod Security Standards, while organizations also enforce custom guardrails such as blocking `:latest` image tags, requiring an `owner` label, or capping `spec.replicas` in staging namespaces. Historically those rules needed external admission webhooks (like OPA Gatekeeper or Kyverno), which add network hops, TLS certificate management, and availability risk on API writes ([Dynamic Admission Control](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/)).

**`ValidatingAdmissionPolicy`** (`admissionregistration.k8s.io/v1`, stable since `v1.30`) evaluates declarative rules directly inside `kube-apiserver` using **Common Expression Language (CEL)**—a fast, non-Turing-complete expression language with no outbound network calls ([Validating Admission Policy](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/)).

Two cluster-scoped resources work together ([What Resources Make a Policy](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/#what-resources-make-a-policy)):

1. **`ValidatingAdmissionPolicy`** defines which requests to match (`spec.matchConstraints`) and which CEL expressions must return `true` (`spec.validations[].expression`).
2. **`ValidatingAdmissionPolicyBinding`** activates the policy (`spec.policyName`), scopes where it applies (`spec.matchResources.namespaceSelector` and `objectSelector`), and chooses how failures are handled (`spec.validationActions`).

Without a binding, a `ValidatingAdmissionPolicy` does nothing. Note also that `kubectl scale` writes to the `deployments/scale` subresource (`autoscaling/v1` `Scale`), not `deployments`—so capping replicas across both direct edits and `kubectl scale` requires matching both `"deployments"` and `"deployments/scale"` (you will test that exact difference in the Challenge):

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
    message: "Deployments in scoped namespaces may not exceed 5 replicas."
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

Three details matter when reading or troubleshooting a `ValidatingAdmissionPolicy`:

- **`validationActions` (`Deny`, `Warn`, `Audit`):** You can roll out a policy safely with `[Warn, Audit]` and switch to `[Deny]` or `[Deny, Audit]` once workloads comply, but **`Deny` and `Warn` cannot be combined** in the same binding because a denied response already returns the error in the response body ([Validation actions](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/#validation-actions)).
- **Clear error attribution:** A denial names both the policy and the binding:
  `ValidatingAdmissionPolicy 'cap-replicas.example.com' with binding 'cap-replicas-staging.example.com' denied request: Deployments in scoped namespaces may not exceed 5 replicas.`
  If your RBAC allows it, inspect both objects with `kubectl get validatingadmissionpolicy` and `kubectl describe validatingadmissionpolicybinding BINDING_NAME`.
- **Optional fields and `failurePolicy`:** On Deployments, `object.spec.replicas` defaults to `1` ([`Deployment v1`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/workload-resources/deployment-v1/)). Guard optional maps such as `object.metadata.labels` with `has()`—for example `has(object.metadata.labels) && 'owner' in object.metadata.labels`—so missing labels evaluate to `false` instead of raising an evaluation error ([Validation Expression](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/#validation-expression)). A `false` expression follows `validationActions` (defaulting to HTTP `422 Invalid`), whereas `failurePolicy` (`Fail` by default, or `Ignore`) controls what happens on configuration or runtime evaluation errors ([Failure Policy](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/#failure-policy)).

---

## 7. Quick Triage and Mechanism Selection

### Diagnosing an Access or Admission Error

```text
Request failed?
 ├─ HTTP 401 Unauthorized ("You must be logged in")
 │   └─ Gate: Authentication (invalid/expired creds, or no creds with anonymous disabled)
 │      Check: kubectl auth whoami, kubeconfig context/cert expiry, SA token mount
 ├─ HTTP 403 Forbidden naming 'User "system:anonymous" cannot ...'
 │   └─ Gate: No credentials sent + anonymous auth enabled → denied at Authorization
 │      Check: Missing bearer token/cert, or automountServiceAccountToken: false
 ├─ HTTP 403 Forbidden naming '<user-or-sa> cannot <verb> resource ...'
 │   └─ Gate: Authorization (RBAC)
 │      Note: pods/exec, attach, portforward WebSockets need 'create' (not only 'get')
 │      Check: kubectl auth can-i VERB RESOURCE --as=system:serviceaccount:NS:SA -n NS
 │      Fix: Role/ClusterRole apiGroups, resources/subresources, verbs, RoleBinding scope
 ├─ Rejected naming 'violates PodSecurity ...' (or Deployment 0/N with FailedCreate)
 │   └─ Gate: Validating Admission (Pod Security Admission)
 │      Check: kubectl get ns NS --show-labels; kubectl describe rs -n NS
 │      Fix: Pod & container securityContext on every container (including initContainers)
 └─ Rejected naming "ValidatingAdmissionPolicy '...' with binding '...'" or webhook
     └─ Gate: Validating Admission (Policy / Webhook)
        Check: Read the denied message; inspect policy rules and binding selectors
        Fix: Update the workload manifest (or namespace label if mis-scoped)
```

### Choosing the Right Mechanism

| Requirement | Right Mechanism | Why |
|---|---|---|
| Control who can read, list, create, or delete API objects | **RBAC** (`Role`/`ClusterRole` + binding) | Only Authorization governs read verbs and per-identity permissions. |
| Enforce standard Pod hardening (`baseline`/`restricted`) per namespace | **Pod Security Admission** labels | Built-in, version-pinned, zero extra controllers. |
| Enforce custom declarative rules (replica caps, required labels) | **`ValidatingAdmissionPolicy`** + Binding | In-process CEL with `Deny`/`Warn`/`Audit` and no external webhook. |
| Inject defaults, labels, or sidecars in-process on write | **`MutatingAdmissionPolicy`** + Binding | Runs in the mutating phase before validating admission. |
| Enforce checks requiring outbound network calls (e.g., external signature lookup) | **Admission Webhook** | CEL runs in-process and cannot make outbound network requests. |

---

## Quiz

Test your judgment on these six scenarios before opening the answers.

### Question 1: Tracing the exact gate

A Pod running as ServiceAccount `checkout-sa` in namespace `payments` logs `configmaps "feature-flags" is forbidden: User "system:serviceaccount:payments:checkout-sa" cannot get resource "configmaps" in API group "" in the namespace "payments"`. Which gate rejected the call, and what should you check first?

A) Authentication failed because the projected token expired; recreate the Pod to force token rotation.
B) Authorization (RBAC) failed; run `kubectl auth can-i get configmaps/feature-flags --as=system:serviceaccount:payments:checkout-sa -n payments` and inspect RoleBindings in `payments`.
C) Validating Admission failed; check whether a `ValidatingAdmissionPolicy` blocks ConfigMap reads.
D) Pod Security Admission failed; switch namespace `payments` to `enforce=baseline`.

<details>
<summary>Answer and reasoning</summary>

**Correct: B.** Naming `system:serviceaccount:payments:checkout-sa` proves Authentication succeeded; `cannot get resource "configmaps"` is an Authorization (`403 Forbidden`) denial. Keeping `/feature-flags` in `can-i` ensures any `resourceNames` rule is evaluated accurately. A) is wrong because failed authentication returns `401 Unauthorized` without identifying the ServiceAccount. C) is wrong because reads bypass admission control. D) is wrong because PSA checks Pod writes, not ConfigMap reads.

</details>

### Question 2: Scoping a ClusterRole to one namespace

A platform team maintains ClusterRole `app-observer` (`get`/`list`/`watch` on `pods` and `deployments.apps`, plus `get` on `pods/log`). You need ServiceAccount `reporter` in namespace `analytics` to have those rights **only** inside `analytics`. Which object should you create?

A) A `ClusterRoleBinding` referencing `ClusterRole/app-observer` for `analytics:reporter`.
B) A `RoleBinding` in namespace `analytics` referencing `ClusterRole/app-observer` for `analytics:reporter`.
C) A `RoleBinding` in namespace `default` referencing `ClusterRole/app-observer` for `analytics:reporter`.
D) A `Role` in namespace `analytics` with `roleRef` pointing to `ClusterRole/app-observer`.

<details>
<summary>Answer and reasoning</summary>

**Correct: B.** A `RoleBinding` can reference a `ClusterRole` and confine its rules to the `RoleBinding`'s namespace (`analytics`). A) grants access across all namespaces. C) grants access inside `default`, not `analytics`. D) is invalid because `Role` defines `rules`, not `roleRef`.

</details>

### Question 3: Why `kubectl apply` succeeded with zero Pods

Namespace `payments` has `enforce=restricted` and `warn=restricted`. You apply a Deployment whose Pod template sets `runAsNonRoot: true` and `runAsUser: 1000`, but omits `allowPrivilegeEscalation: false`, `capabilities.drop: ["ALL"]`, and `seccompProfile`. `kubectl apply` prints a warning and exits `0`, yet zero Pods appear. Why?

A) The scheduler could not find a node supporting `restricted`, so it deleted the Pods.
B) PSA `warn` warned on the Deployment write, while `enforce` applies only to Pod objects, so the ReplicaSet controller's Pod creation calls are being rejected.
C) `kubectl apply` skips admission unless `--validate=strict` is passed.
D) The Deployment's ServiceAccount lacks RBAC permission to create Pods.

<details>
<summary>Answer and reasoning</summary>

**Correct: B.** PSA evaluates `warn` and `audit` on workload resources like Deployments, while `enforce` applies only to Pod objects. The Deployment is stored and the ReplicaSet records `FailedCreate` events quoting `PodSecurity "restricted"`. A) is wrong because Pods are rejected before scheduling. C) is wrong because server-side admission runs independently of `--validate=strict`. D) is wrong because the ReplicaSet controller creates Pods with its own control-plane identity.

</details>

### Question 4: Fixing an immutable binding

You accidentally bind `payments:metrics-sa` to `Role/old-reader` using `RoleBinding/metrics-binding`. Editing `roleRef.name` to `metrics-reader` fails. Why, and what is the safe fix on a live cluster?

A) `roleRef` is immutable on `RoleBinding` objects; create and verify a replacement binding under a new name pointing to `Role/metrics-reader`, then delete `metrics-binding`.
B) Active ServiceAccounts lock RoleBindings; delete `metrics-sa` first.
C) Convert `metrics-binding` into a `ClusterRoleBinding` because a `RoleBinding` can point to only one Role per namespace.
D) Restart `kube-apiserver` to flush the RBAC cache before editing `roleRef.name`.

<details>
<summary>Answer and reasoning</summary>

**Correct: A.** `roleRef` is immutable so someone allowed to edit `subjects` cannot swap in a more privileged role. Creating and verifying a replacement binding before removing the old one avoids a `403` gap for running Pods. B), C), and D) are false.

</details>

### Question 5: Reading a `ValidatingAdmissionPolicy` rejection

Raising `spec.replicas` from `2` to `8` on Deployment `api` in namespace `staging` (`environment=staging`) fails with:
`ValidatingAdmissionPolicy 'cap-replicas.example.com' with binding 'cap-replicas-staging.example.com' denied request: Deployments in scoped namespaces may not exceed 5 replicas.`
Why did the same change succeed in `production` (`environment=production`), and can you set `validationActions: [Deny, Warn]`?

A) `production` bypassed admission because the Deployment already existed; `[Deny, Warn]` is allowed.
B) `production` did not match the binding's `namespaceSelector` (`environment: staging`), and `Deny` and `Warn` cannot be combined in `validationActions`.
C) `ValidatingAdmissionPolicy` only runs on `CREATE`, never on `UPDATE`.
D) `[Deny, Warn]` is required so `kubectl` displays the denial message.

<details>
<summary>Answer and reasoning</summary>

**Correct: B.** The binding's `namespaceSelector` scopes enforcement to `environment: staging`, leaving `production` unmatched. Kubernetes rejects `[Deny, Warn]` together; use `[Deny]`, `[Deny, Audit]`, or `[Warn, Audit]`. A) and C) are wrong because updating `spec.replicas` sends a write that runs `UPDATE` admission. D) is wrong because `Deny` already returns the error in the response body.

</details>

### Question 6: Mutating vs. Validating order

A namespace has a `LimitRange` injecting default CPU/memory limits, a `ResourceQuota` requiring limits on every Pod (with headroom available), and PSA `enforce=restricted`. You submit a compliant `restricted` Pod manifest without `resources.limits`. Is it admitted?

A) No—`ResourceQuota` runs before `LimitRanger` and rejects the Pod.
B) Yes—mutating admission (`LimitRanger`) injects the defaults before post-mutation validation and validating admission (`ResourceQuota` and `PodSecurity`) run.
C) No—`PodSecurity` rejects any Pod modified by a mutating controller.
D) Yes—`ResourceQuota` only checks Pods after scheduling.

<details>
<summary>Answer and reasoning</summary>

**Correct: B.** Mutating admission (`LimitRanger`) injects the defaults first; post-mutation validation and validating admission (`ResourceQuota`, `PodSecurity`) then inspect the mutated Pod and admit it. A) reverses phase order; C) and D) are false.

</details>

---

## Hands-On Exercise

Practice authentication inspection, least-privilege RBAC, Pod Security Admission, and `ValidatingAdmissionPolicy` in a disposable Kubernetes 1.37 `kind` cluster using plain `kubectl`. <!-- exam-version-literal: example 1.37 --> Every Pod uses the digest-pinned `busybox:1.37.0` image (`busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec`). Try each task before opening the **Solution**, then run **Check**.

### Setup

You need Docker, `kind` ([kind Quick Start](https://kind.sigs.k8s.io/docs/user/quick-start/)), and `kubectl` installed locally. Run Setup in one terminal:

```bash
kind get clusters            # kubedojo-ckad47 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-ckad47.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-ckad47 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

In another terminal, run the export line first.

---

### Task 1: Build Least-Privilege App RBAC and Verify with `whoami` and `can-i`

**Goal:** Create namespace `auth-lab`, ServiceAccount `app-reader`, Role `config-and-pod-reader`, and RoleBinding `app-reader-binding` binding that Role to `auth-lab:app-reader`. Grant `get`, `list`, and `watch` on `pods` and `configmaps`, and **`get` only** on `pods/log` (no `secrets`, no `pods/exec`, no writes).

<details>
<summary>Hint</summary>

Create the namespace and ServiceAccount imperatively, apply `Role/config-and-pod-reader` with two separate entries under `rules:` so `pods/log` gets only `["get"]`, and bind it with `kubectl create rolebinding`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create namespace auth-lab
kubectl create serviceaccount app-reader -n auth-lab
kubectl apply -f - <<'EOF'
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
kubectl create rolebinding app-reader-binding -n auth-lab --role=config-and-pod-reader --serviceaccount=auth-lab:app-reader
```

</details>

**Check:**

```bash
kubectl auth whoami --as=system:serviceaccount:auth-lab:app-reader
kubectl auth can-i get pods --subresource=log --as=system:serviceaccount:auth-lab:app-reader -n auth-lab
kubectl auth can-i get secrets --as=system:serviceaccount:auth-lab:app-reader -n auth-lab
```

Expected output: `whoami` shows `Username: system:serviceaccount:auth-lab:app-reader` and group `system:serviceaccounts:auth-lab`; `can-i get pods --subresource=log` prints `yes`; `can-i get secrets` prints `no` (exit `1`). A wrong result prints `no` for `pods/log`, `yes` for `secrets`, or misses the `system:serviceaccounts:auth-lab` group because `--as` omitted the `system:serviceaccount:auth-lab:` prefix.

---

### Task 2: Scope a `ClusterRole` to One Namespace and Test `roleRef` Immutability

**Goal:** Create ClusterRole `deploy-viewer` (`get` and `list` on `deployments.apps`) and bind it to `auth-lab:app-reader` **only inside `auth-lab`** using RoleBinding `deploy-viewer-auth-lab`. Then verify `app-reader` can list Deployments in `auth-lab`, cannot list them in `default`, and cannot edit `roleRef` in place.

<details>
<summary>Hint</summary>

Use `kubectl create clusterrole` and `kubectl create rolebinding --clusterrole=deploy-viewer ...`—never `create clusterrolebinding`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create clusterrole deploy-viewer --verb=get,list --resource=deployments.apps
kubectl create rolebinding deploy-viewer-auth-lab -n auth-lab --clusterrole=deploy-viewer --serviceaccount=auth-lab:app-reader
```

</details>

**Check:**

```bash
kubectl auth can-i list deployments.apps --as=system:serviceaccount:auth-lab:app-reader -n auth-lab
kubectl auth can-i list deployments.apps --as=system:serviceaccount:auth-lab:app-reader -n default
kubectl patch rolebinding deploy-viewer-auth-lab -n auth-lab --type=merge -p '{"roleRef":{"name":"config-and-pod-reader"}}'
```

Expected output: `yes` in `auth-lab`, `no` (exit `1`) in `default`, and the patch fails with `field is immutable`. A wrong result returns `yes` in `default` (meaning a `ClusterRoleBinding` was created instead of a `RoleBinding`) or returns `no` in `auth-lab`.

---

### Task 3: Enforce PSA `restricted:v1.37` and Catch a Blocked Deployment

**Goal:** Preview with `--dry-run=server`, then label `auth-lab` with `pod-security.kubernetes.io/enforce=restricted`, `enforce-version=v1.37`, `warn=restricted`, and `warn-version=v1.37`. Deploy a 1-replica Deployment `web-check` (`serviceAccountName: app-reader`, `busybox:1.37.0`) **without** `restricted` `securityContext` fields and observe the silent Deployment rollout failure.

<details>
<summary>Hint</summary>

Label `auth-lab` with `kubectl label --dry-run=server --overwrite namespace auth-lab ...`, repeat without `--dry-run=server`, then apply the Deployment.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl label --dry-run=server --overwrite namespace auth-lab \
  pod-security.kubernetes.io/enforce=restricted pod-security.kubernetes.io/enforce-version=v1.37 \
  pod-security.kubernetes.io/warn=restricted pod-security.kubernetes.io/warn-version=v1.37
kubectl label --overwrite namespace auth-lab \
  pod-security.kubernetes.io/enforce=restricted pod-security.kubernetes.io/enforce-version=v1.37 \
  pod-security.kubernetes.io/warn=restricted pod-security.kubernetes.io/warn-version=v1.37
kubectl apply -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web-check
  namespace: auth-lab
spec:
  replicas: 1
  selector:
    matchLabels: { app: web-check }
  template:
    metadata:
      labels: { app: web-check }
    spec:
      serviceAccountName: app-reader
      containers:
      - name: app
        image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
        command: ["sh", "-c", "sleep 3600"]
EOF
```

</details>

**Check:** Wait a few seconds for the ReplicaSet controller to try creating a Pod, then inspect labels, workloads, and events:

```bash
kubectl get ns auth-lab --show-labels
kubectl get deploy,rs,pods -n auth-lab
kubectl get events -n auth-lab --field-selector reason=FailedCreate
```

Expected output: `auth-lab` shows `enforce=restricted`, `enforce-version=v1.37`, `warn=restricted`, and `warn-version=v1.37`; `deploy/web-check` is `0/1`, its ReplicaSet has `DESIRED 1` and `CURRENT 0`, no Pods exist; and `get events` shows `FailedCreate` quoting `violates PodSecurity "restricted:v1.37"`. A wrong result shows a `Running` Pod (meaning `enforce=restricted` was not set) or zero `FailedCreate` events.

---

### Task 4: Harden the Deployment to Pass `restricted` and Run Non-Root

**Goal:** Keeping `enforce=restricted:v1.37` on `auth-lab`, update `deployment/web-check` with Pod-level `runAsNonRoot: true`, `runAsUser: 1000`, and `seccompProfile.type: RuntimeDefault`, plus container-level `allowPrivilegeEscalation: false` and `capabilities.drop: ["ALL"]`, and verify it runs as a non-root UID.

<details>
<summary>Hint</summary>

Apply the updated Deployment manifest and wait with `kubectl rollout status deploy/web-check -n auth-lab --timeout=180s`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web-check
  namespace: auth-lab
spec:
  replicas: 1
  selector:
    matchLabels: { app: web-check }
  template:
    metadata:
      labels: { app: web-check }
    spec:
      serviceAccountName: app-reader
      securityContext:
        runAsNonRoot: true
        runAsUser: 1000
        seccompProfile: { type: RuntimeDefault }
      containers:
      - name: app
        image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
        command: ["sh", "-c", "sleep 3600"]
        securityContext:
          allowPrivilegeEscalation: false
          capabilities: { drop: ["ALL"] }
EOF
kubectl rollout status deploy/web-check -n auth-lab --timeout=180s
```

</details>

**Check:**

```bash
kubectl get deploy,pods -n auth-lab
kubectl exec deploy/web-check -n auth-lab -- id -u
```

Expected output: `deploy/web-check` is `1/1`, one Pod is `Running` (`1/1`), and `id -u` prints `1000`. A wrong result stays at `0/1` with `CreateContainerConfigError` or `FailedCreate`, or prints `0` from `id -u`.

---

### Task 5: Enforce a `ValidatingAdmissionPolicy` on Direct Deployment Writes

**Goal:** Label `auth-lab` with `environment=staging`, then create `ValidatingAdmissionPolicy` `max-three-replicas.example.com` (`failurePolicy: Fail`, matching `apps/v1` `deployments` on `CREATE` and `UPDATE`, CEL `object.spec.replicas <= 3`, message `Deployments in staging may not exceed 3 replicas.`) and `ValidatingAdmissionPolicyBinding` `max-three-replicas-staging.example.com` (`validationActions: [Deny]`, `namespaceSelector` `environment: staging`). Confirm a 4-replica patch is denied while a 2-replica patch rolls out cleanly.

<details>
<summary>Hint</summary>

Label `auth-lab` with `kubectl label namespace auth-lab environment=staging --overwrite`, then apply both the `ValidatingAdmissionPolicy` and its `ValidatingAdmissionPolicyBinding`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl label namespace auth-lab environment=staging --overwrite
kubectl apply -f - <<'EOF'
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
    message: "Deployments in staging may not exceed 3 replicas."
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
      matchLabels: { environment: staging }
EOF
```

</details>

**Check:** Wait a couple of seconds for the API server to load the policy, then test a denied 4-replica dry-run patch and an allowed 2-replica live patch:

```bash
kubectl patch deploy/web-check -n auth-lab --dry-run=server --type=merge -p '{"spec":{"replicas":4}}'
kubectl patch deploy/web-check -n auth-lab --type=merge -p '{"spec":{"replicas":2}}'
kubectl rollout status deploy/web-check -n auth-lab --timeout=180s
```

Expected output: the 4-replica dry-run fails with `ValidatingAdmissionPolicy 'max-three-replicas.example.com' with binding 'max-three-replicas-staging.example.com' denied request: Deployments in staging may not exceed 3 replicas.`; the 2-replica patch succeeds and rolls out `deployment "web-check" successfully rolled out`. A wrong result lets the 4-replica dry-run succeed (missing binding, `Warn` instead of `Deny`, or wrong namespace label) or blocks the 2-replica patch.

---

### Challenge: Close the `deployments/scale` Gap

**Goal:** Right now `kubectl scale deploy/web-check -n auth-lab --replicas=4` still bypasses `max-three-replicas.example.com`, because `kubectl scale` writes to the `deployments/scale` subresource (`autoscaling/v1` `Scale`) instead of `deployments`. Update `max-three-replicas.example.com` so it also matches `deployments/scale`, then prove `kubectl scale --replicas=4` is denied while `kubectl scale --replicas=3` rolls out cleanly.

<details>
<summary>Hint</summary>

Both `Deployment` and `Scale` expose `object.spec.replicas`. Use `kubectl patch validatingadmissionpolicy max-three-replicas.example.com --type=json` to append `"deployments/scale"` to `/spec/matchConstraints/resourceRules/0/resources/-`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl patch validatingadmissionpolicy max-three-replicas.example.com --type=json \
  -p '[{"op":"add","path":"/spec/matchConstraints/resourceRules/0/resources/-","value":"deployments/scale"}]'
```

</details>

**Check:** Wait a couple of seconds for the updated policy to load, then test `kubectl scale`:

```bash
kubectl scale deploy/web-check -n auth-lab --replicas=4
kubectl scale deploy/web-check -n auth-lab --replicas=3
kubectl rollout status deploy/web-check -n auth-lab --timeout=180s
```

Expected output: `--replicas=4` fails with `ValidatingAdmissionPolicy 'max-three-replicas.example.com' with binding 'max-three-replicas-staging.example.com' denied request: Deployments in staging may not exceed 3 replicas.`, `--replicas=3` prints `deployment.apps/web-check scaled`, and `rollout status` prints `deployment "web-check" successfully rolled out`. A wrong result scales `web-check` to `4` replicas instead of denying the scale subresource.

---

### Cleanup

Delete the practice cluster and its kubeconfig file:

```bash
kind delete cluster --name kubedojo-ckad47
rm -f "$HOME/kubedojo-ckad47.yaml"
```

---

## Sources

- [Kubernetes v1.37: Controlling Access to the Kubernetes API](https://v1-37.docs.kubernetes.io/docs/concepts/security/controlling-access/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Authenticating](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/authentication/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: User Impersonation](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/user-impersonation/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Managing Service Accounts](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Authorization](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/authorization/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Using RBAC Authorization](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/rbac/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Feature Gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Admission Control in Kubernetes](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/admission-controllers/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Dynamic Admission Control](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Pod Security Admission](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-admission/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Pod Security Standards](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Enforce Pod Security Standards with Namespace Labels](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/enforce-standards-namespace-labels/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: User Namespaces](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/user-namespaces/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Validating Admission Policy](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Mutating Admission Policy](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/mutating-admission-policy/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: API Concepts (Field Validation and Dry-run)](https://v1-37.docs.kubernetes.io/docs/reference/using-api/api-concepts/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Server-Side Apply](https://v1-37.docs.kubernetes.io/docs/reference/using-api/server-side-apply/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Resource Quotas](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Limit Ranges](https://v1-37.docs.kubernetes.io/docs/concepts/policy/limit-range/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 API: `SelfSubjectReview v1`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/authentication-resources/self-subject-review-v1/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 API: `SelfSubjectRulesReview v1`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/authorization-resources/self-subject-rules-review-v1/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 API: `Pod v1`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/workload-resources/pod-v1/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 API: `Deployment v1`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/workload-resources/deployment-v1/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 `kubectl`: `kubectl auth whoami`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_whoami/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 `kubectl`: `kubectl auth can-i`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_can-i/) <!-- exam-version-literal: example 1.37 -->
- [kind Quick Start](https://kind.sigs.k8s.io/docs/user/quick-start/)
- [kind v0.33.0 release notes (`kindest/node:v1.37.0`)](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)

## Next Module

[Part 4 Cumulative Quiz](../part4-cumulative-quiz/) - Test your mastery of environment, configuration, security, RBAC, and admission control topics.
