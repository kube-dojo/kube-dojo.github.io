---
revision_pending: false
title: "Module 4.7: Authentication, Authorization, and Admission Control"
slug: k8s/ckad/part4-environment/module-4.7-auth-and-admission
sidebar:
  order: 7
---

> **Complexity**: `[MEDIUM]` - Core CKAD Domain 4 competency (Application Environment, Configuration and Security)
>
> **Time to Complete**: 45-60 minutes — an unmeasured planning estimate for the reading and the exercise; lab cluster creation is excluded.
>
> **Prerequisites**: [Module 4.4: SecurityContexts](../module-4.4-securitycontext/), [Module 4.5: ServiceAccounts](../module-4.5-serviceaccounts/), and basic Namespace, Pod, and Deployment manifests
>
> **Exam environment**: The CKAD exam environment runs Kubernetes {{exam-version ckad}}. Lesson checked against the [Kubernetes 1.37 documentation](https://v1-37.docs.kubernetes.io/docs/concepts/security/controlling-access/) and `v1.37.0` source on 2027-01-02; the hands-on lab pins a Kubernetes 1.37 `kind` node image. <!-- exam-version-literal: historical 1.37 -->

---

## Learning Outcomes

After completing this module, you will be able to trace, configure, and troubleshoot API access and admission gates on a Kubernetes {{exam-version ckad}} cluster:

- **Trace** a Kubernetes API request through TLS transport, authentication (including multi-credential precedence and anonymous fallback), ordered authorization, and the distinct create/update/patch, `DELETE`, and `CONNECT` admission paths (including the `create` authorization check on Pod WebSocket streaming subresources) to pinpoint which gate rejected a call.
- **Implement** namespace-scoped least-privilege RBAC (`Role`, `RoleBinding`, and a `RoleBinding` referencing a `ClusterRole`) for an application ServiceAccount and prove exact permissions with `kubectl auth whoami` and `kubectl auth can-i`.
- **Configure** and test Pod Security Admission namespace labels (`enforce`, `audit`, `warn`, and version pins), diagnose silent Deployment rollouts whose ReplicaSets are blocked at Pod creation, and remediate Pod specs to pass `restricted`.
- **Diagnose** `ValidatingAdmissionPolicy` rejections by reading CEL validation expressions, binding scopes, and `validationActions`, and distinguish admission rejections from RBAC (`403 Forbidden`) and authentication (`401 Unauthorized`) errors.

---

## Why This Module Matters

Hypothetical scenario: you deploy a release-status service into a newly hardened namespace called `payments`. Three things fail in ten minutes. First, `kubectl apply` accepts your Deployment, prints a warning about `runAsNonRoot`, and yet `kubectl get pods` stays empty. Second, after you harden the Pod template and the container starts, the application logs `403 Forbidden` when it tries to list ConfigMaps in `payments`. Third, when you edit the Deployment manifest to set `spec.replicas: 6` for a load test, `kubectl apply` fails immediately with a message naming a `ValidatingAdmissionPolicy` and the rule `object.spec.replicas <= 5`.

Each failure came from a different gate in the API server request pipeline, and each needs a different fix. Widening RBAC permissions will not unblock a Pod Security Admission rejection. Relaxing a namespace security label will not fix a missing `RoleBinding`. Regenerating a ServiceAccount token will not satisfy a `ValidatingAdmissionPolicy`.

[Module 4.4](../module-4.4-securitycontext/) explained how to harden a Pod's `securityContext`, and [Module 4.5](../module-4.5-serviceaccounts/) explained how Pods receive ServiceAccount identities and projected tokens. This module connects those pieces into the full API access pipeline from an application developer's perspective: **who you are** (authentication), **which actions you may invoke** (authorization), and **whether an object or connection is allowed** (admission control) ([Controlling Access to the Kubernetes API](https://v1-37.docs.kubernetes.io/docs/concepts/security/controlling-access/)). For cluster-administrator depth beyond developer scope, see [CKA Module 1.6: RBAC](/k8s/cka/part1-cluster-architecture/module-1.6-rbac/) and [CKS Module 4.2: Pod Security Admission](/k8s/cks/part4-microservice-vulnerabilities/module-4.2-pod-security-admission/).

### How to read the commands on this page

- **Syntax examples** in the theory sections use `UPPERCASE` placeholders such as `NAMESPACE` or `SA_NAME` and are labeled as syntax. Do not run them verbatim. Even `--dry-run=client -o yaml` preview commands such as `kubectl create role` still invoke API discovery against your active context (which can contact your cluster, write `~/.kube/cache`, or warn if no server is reachable) unless run through `authk` inside the lab.
- **Live lab commands** appear only under [Hands-On Exercise](#hands-on-exercise). They run through the `authk` helper function (with `KUBERC=off KUBECTL_KUBERC=false`) against a disposable `kind` cluster created by Setup, leaving your own `KUBECONFIG`, `kuberc`, clusters, and files untouched.

---

## The Kubernetes API Request Pipeline

Every API request from `kubectl`, an in-cluster application client, or a controller talks to `kube-apiserver` (the Kubernetes API server) over HTTPS secured with **TLS** (Transport Layer Security), on port `6443` by default ([Transport security](https://v1-37.docs.kubernetes.io/docs/concepts/security/controlling-access/#transport-security)). Before `kube-apiserver` persists any live write to `etcd` (the cluster's key-value backing store), the request passes through an ordered chain of gates ([Controlling Access to the Kubernetes API](https://v1-37.docs.kubernetes.io/docs/concepts/security/controlling-access/)). Reading the exact order turns cryptic error messages into a fast checklist.

```text
Client (kubectl, Pod client, Controller)
   │  HTTPS / TLS
   ▼
┌─────────────────────────────────────────────────────────────┐
│ 1. Authentication (Who are you?)                            │
│    X.509 cert, bearer tokens (SA JWT, OIDC, webhook),       │
│    proxy header                                             │
│    • First matching authenticator short-circuits (order is  │
│      not guaranteed by the API server)                      │
│    • No match + error, OR no credentials & no anonymous     │
│      auth for path ──► HTTP 401 Unauthorized (STOP)         │
│    • No credentials + anonymous auth enabled for path       │
│      ──► system:anonymous (proceeds to Authorization)       │
└──────────────────────────┬──────────────────────────────────┘
                           ▼
┌─────────────────────────────────────────────────────────────┐
│ 2. Authorization (May you run this verb on this target?)    │
│    Configured order (e.g., Node,RBAC; also Webhook/ABAC)    │
│    • First explicit Allow or Deny wins                      │
│    • All NoOpinion (no error) ──► default deny (HTTP 403);  │
│      unresolved evaluation error ──► HTTP 500               │
└──────────────────────────┬──────────────────────────────────┘
                           │
   ┌─────────┬─────────────┴────────┬───────────────────────┐
   │ Read    │ Connect / Proxy      │ Delete                │ Create / Update /
   │ (get,   │ (CONNECT: exec,      │ (DELETE)              │ Patch* (object body)
   │ list,   │  attach, port-       │                       │
   │ watch)  │  forward, proxy)     │                       │
   ▼         ▼                      ▼                       ▼
[Bypasses  ┌─────────────────┐ ┌────────────────────┐ ┌──────────────────────────────┐
Admission] │ Decode connect  │ │ Decode & validate  │ │ 3a. Decoding & Field         │
   │       │ options         │ │ DeleteOptions      │ │     Validation (type errors  │
   │       └────────┬────────┘ └─────────┬──────────┘ │     fail; Strict rejects     │
   │                ▼                    ▼            │     unknown/duplicate fields)│
   │       ┌─────────────────┐ ┌────────────────────┐ └──────────────┬───────────────┘
   │       │ Applicable      │ │ Storage callback   │                ▼
   │       │ admission hooks │ │ loads existing obj │ ┌──────────────────────────────┐
   │       │ (Admit/Validate)│ │ & runs applicable  │ │ 3b. Mutating Admission       │
   │       │ • ANY denies    │ │ admission hooks    │ │     ServiceAccount,          │
   │       │   ──► STOP      │ │ (new=nil,          │ │     LimitRanger,             │
   │       └────────┬────────┘ │  old=existing)     │ │     DefaultStorageClass,     │
   │                ▼          │ • ANY denies       │ │     NamespaceLifecycle       │
   │       ┌─────────────────┐ │   ──► STOP         │ │     (Admit)*,                │
   │       │ Pod exec/attach/│ └─────────┬──────────┘ │     MutatingAdmissionPolicy  │
   │       │ portforward:    │           │            │     / Webhook                │
   │       │ extra 'create'  │           │            └──────────────┬───────────────┘
   │       │ authz check*    │           │                           ▼
   │       │ (HTTP 403 STOP) │           │            ┌──────────────────────────────┐
   │       └────────┬────────┘           │            │ 3c. Post-Mutation Resource   │
   │                │                    │            │     Validation               │
   │                │                    │            └──────────────┬───────────────┘
   │                │                    │                           │ [Server-Side Apply
   │                │                    │                           │  (SSA) create*:
   │                │                    │                           │  extra 'create'
   │                │                    │                           │  authz check]
   │                │                    │                           ▼
   │                │                    │            ┌──────────────────────────────┐
   │                │                    │            │ 3d. Validating Admission     │
   │                │                    │            │     PodSecurity,             │
   │                │                    │            │     ResourceQuota,           │
   │                │                    │            │     LimitRanger (bounds),    │
   │                │                    │            │     ValidatingAdmissionPolicy│
   │                │                    │            │     / Webhook                │
   │                │                    │            │     • ANY denies ──► STOP    │
   │                │                    │            └──────────────┬───────────────┘
   ▼                ▼                    ▼                           ▼
Return       Serve connection    Delete / mark in etcd     Persist to etcd (live write
object       (no etcd write)     (live delete only;        only; dry-run does not
                                 dry-run does not          persist)
                                 persist)
```

Notice the three structural asymmetries across these gates:

- **Authentication stops at the first success.** When multiple authenticator modules are enabled, the **first** one that successfully verifies the request short-circuits evaluation, and `kube-apiserver` **does not guarantee the order** authenticators run in ([Authentication methods](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/authentication/#authentication-methods)). Because the first match wins, an invalid credential does not always cause a `401` if another enabled authenticator verifies the request first (for example, a request carrying both a valid client certificate and an expired bearer token authenticates via the certificate if the certificate authenticator runs first). When **no** authenticator succeeds—either because at least one returned an error (such as an invalid credential) or because no credentials were sent and anonymous authentication is disabled or not enabled for that path—`kube-apiserver` returns **HTTP 401 Unauthorized** ([Anonymous requests](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/authentication/#anonymous-requests)). When a request sends **no** credentials and anonymous authentication is enabled for that path (the default whenever an authorization mode other than `AlwaysAllow` is configured), `kube-apiserver` assigns user `system:anonymous` and group `system:unauthenticated` and forwards the request to Authorization, where it usually receives **HTTP 403 Forbidden**.
- **Authorization stops at the first explicit decision.** `kube-apiserver` evaluates configured authorizers in order (`--authorization-mode` or structured `--authorization-config`) and stops at the first explicit `Allow` or `Deny` ([Authorization verdicts](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/authorization/#determine-whether-a-request-is-allowed-or-denied)). If every authorizer returns `NoOpinion` without an evaluation error, Kubernetes enforces **default deny** with **HTTP 403 Forbidden**; an unresolved evaluation error (such as an unreachable authorization webhook) can instead surface as **HTTP 500 Internal Server Error** ([`authorization.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/filters/authorization.go)).
- **Admission control is unanimous and skips reads.** Admission controllers run on write requests (`CREATE`, `UPDATE`, `DELETE`, `PATCH`) and `CONNECT` requests, never on read requests (`get`, `list`, `watch`) ([Admission control](https://v1-37.docs.kubernetes.io/docs/concepts/security/controlling-access/#admission-control)). If **any** single enforcing admission plugin or policy denies the request, the entire request is rejected before persistence (or before serving a `CONNECT` stream).

Five handler details from Kubernetes `v1.37.0` explain surprises that catch developers during debugging:

1. **Pod WebSocket `CONNECT` runs an extra `create` authorization check (`*`):** Streaming subresources (`pods/exec`, `pods/attach`, and `pods/portforward`) upgrade over WebSockets using HTTP `GET`, which passes initial Authorization under the `get` verb. In Kubernetes {{exam-version ckad}}, the feature gate [`AuthorizePodWebsocketUpgradeCreatePermission`](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/#feature-gates-for-alpha-or-beta-features) (beta, enabled by default since `v1.35`) requires the connection handler (`ExecREST.Connect`, `AttachREST.Connect`, `PortForwardREST.Connect`) to run a second authorization check for the **`create`** verb after `CONNECT` admission hooks finish ([`ConnectResource`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/handlers/rest.go), [`subresources.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/pod/rest/subresources.go)). Granting only `get` on `pods/exec` therefore fails with `403 Forbidden` even after `CONNECT` admission passes.
2. **`PATCH` maps to `CREATE` or `UPDATE` in admission (`*`):** Initial Authorization evaluates HTTP `PATCH` under the `patch` verb. Inside the PATCH handler, admission runs with operation `UPDATE` when patching an existing object, or `CREATE` when creating a new object (such as with **Server-Side Apply**, where the API server merges partial manifests on the server) ([`handlers/patch.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/handlers/patch.go)). When Server-Side Apply creates a missing object, `kube-apiserver` also runs an extra `create` authorization check after mutation and post-mutation resource validation and right before validating admission ([Access control and permissions](https://v1-37.docs.kubernetes.io/docs/reference/using-api/server-side-apply/#rbac-and-permissions)). With `patch` permission alone, Server-Side Apply can update an existing object but returns `403 Forbidden` when creating a new one.
3. **`DELETE` follows its own callback path:** A `DELETE` request carries no new object body. `kube-apiserver` decodes and validates `DeleteOptions`, loads the stored object in a storage callback (`AdmissionToValidateObjectDeleteFunc`), and passes `nil` as the new object and the existing object as the old object to applicable `Admit` and `Validate` hooks ([`handlers/delete.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/handlers/delete.go), [`rest/delete.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/registry/rest/delete.go)). Live deletes remove the object or set `deletionTimestamp`; server-side dry-run requests execute admission without changing `etcd` ([Dry-run](https://v1-37.docs.kubernetes.io/docs/reference/using-api/api-concepts/#dry-run)).
4. **`CONNECT` bypasses storage validation and `etcd`:** Proxy and streaming requests (`exec`, `attach`, `port-forward`, `proxy`) decode connect options, run applicable `Admit` and `Validate` hooks, run any handler-level checks (such as the `create` check above), and then serve the connection directly without persisting to `etcd` ([`ConnectResource`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/handlers/rest.go)).
5. **`NamespaceLifecycle` runs in the mutating (`Admit`) phase (`*`):** Although `NamespaceLifecycle` only rejects requests rather than changing fields, it implements `Admit` and runs during phase `3b` ([`NamespaceLifecycle.Admit`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/admission/plugin/namespace/lifecycle/admission.go)).

**Pause and predict:** A developer runs `kubectl get secrets -n NAMESPACE` and gets `403 Forbidden`. Another developer runs `kubectl apply --dry-run=server -f POD_FILE -n NAMESPACE` and gets `Forbidden` mentioning `violates PodSecurity "restricted:v1.37"`. Both commands report HTTP `403`, yet one failed at Authorization and the other failed at Validating Admission. Why could a `ValidatingAdmissionPolicy` never have blocked the `kubectl get secrets` call?

<details>
<summary>Prediction answer</summary>

Read verbs (`get`, `list`, `watch`) bypass admission control completely, so a `ValidatingAdmissionPolicy` never evaluates `kubectl get secrets` ([Controlling Access to the Kubernetes API](https://v1-37.docs.kubernetes.io/docs/concepts/security/controlling-access/)). In this example, the HTTP `403 Forbidden` response comes from Authorization (such as a missing RBAC rule); other failures on a read come from outside admission as well (such as transport TLS, Authentication `401`, or API-server/storage errors). When `kubectl apply` submits a write request (`POST` or `PATCH`) for a Pod, Authorization first allows the write verb, and the validating `PodSecurity` admission controller then inspects the Pod body and rejects it if it violates the namespace's enforced standard.

</details>

---

## Authentication: Proving Identity to the API Server

Kubernetes recognizes two categories of authenticated identities: **normal users** (humans and external automation) and **ServiceAccounts** (namespaced API objects used by Pods and in-cluster automation) ([Users in Kubernetes](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/authentication/#users-in-kubernetes)). Kubernetes has no `User` API object and does not store human passwords in `etcd`. Instead, cluster administrators connect `kube-apiserver` to external authentication methods:

| Authentication Method | Typical Caller | How Identity Is Derived | Developer Relevance |
|---|---|---|---|
| **ServiceAccount JWTs** | Pods calling the API | Signed short-lived **JSON Web Token (JWT)** (`system:serviceaccount:<ns>:<name>`) projected into the Pod by the **kubelet** (the node agent) ([Service account tokens](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/authentication/#service-account-tokens)) | Configured via `spec.serviceAccountName` and projected volumes ([Module 4.5](../module-4.5-serviceaccounts/)). |
| **X.509 Client Certificates** | `kubectl` users, control-plane components | Public-key TLS identity certificate signed by the cluster CA: `CN` (Common Name) becomes the username; each `O` (Organization) becomes a group ([X.509 client certificates](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/authentication/#x509-client-certificates)) | Stored in `kubeconfig`; Kubernetes does not support certificate revocation, so a signed cert stays valid until it expires. |
| **OpenID Connect (OIDC) / JWT** | Enterprise single sign-on (SSO) users | Signed JWT verified against an external identity provider ([JSON Web Token authentication](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/authentication/#json-web-token-authentication)) | Expired SSO tokens trigger `401 Unauthorized` when no other authenticator verifies the request. |
| **Webhook Token / Authenticating Proxy** | Cloud IAM, reverse proxies | External service or TLS-authenticated proxy supplies username, groups, and extra attributes ([External integrations](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/authentication/#external-integrations)) | Dynamic group mappings make identity inspection essential before debugging RBAC. |

To see how `kube-apiserver` actually identifies your active `kubeconfig` context, use `kubectl auth whoami` ([`kubectl auth whoami`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_whoami/)). It submits a [`SelfSubjectReview`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/authentication-resources/self-subject-review-v1/) request, which all authenticated users can normally create via the built-in `system:basic-user` ClusterRole. The API server fills in `.status.userInfo` with your resolved username and groups without storing an object.

```bash
# Syntax (read-only): inspect your current authenticated username and groups
kubectl auth whoami

# Syntax (read-only): include extra attributes in YAML format
kubectl auth whoami -o yaml
```

Output from a Kubernetes `v1.37.0` `kind` lab cluster (the `X509SHA256` digest varies per cluster):

```text
ATTRIBUTE                                           VALUE
Username                                            kubernetes-admin
Groups                                              [kubeadm:cluster-admins system:authenticated]
Extra: authentication.kubernetes.io/credential-id   [X509SHA256=<cert-sha256>]
```

If `kubectl auth whoami` itself returns `error: You must be logged in to the server (Unauthorized)` (`HTTP 401`), stop debugging RBAC. Your credentials failed at step 1 before Authorization ran—check your active context, client certificate expiry, OIDC login, or ServiceAccount token.

---

## Authorization: Application RBAC and `kubectl auth can-i`

After Authentication identifies the caller, Authorization decides whether that identity may invoke a specific **verb** (such as `get`, `list`, `create`, `patch`, or `delete`) on a specific **resource** (or non-resource URL such as `/healthz`) in a specific **namespace** ([Request attributes used in authorization](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/authorization/#request-attributes-used-in-authorization)). `kube-apiserver` supports several authorization modes (`Node`, `RBAC`, `Webhook`, Attribute-Based Access Control (`ABAC`), `AlwaysAllow`, `AlwaysDeny`), and **Role-Based Access Control (RBAC)** (`rbac.authorization.k8s.io/v1`) is the standard dynamic authorization system for application access ([Using RBAC Authorization](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/rbac/)).

Two structural rules govern every RBAC manifest:

1. **RBAC is purely additive.** There are no deny rules in RBAC. Any action not explicitly allowed is denied by default ([Using RBAC Authorization](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/rbac/)).
2. **Permissions and bindings are split cleanly across four kinds** ([API objects](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/rbac/#api-overview)):

| Permission Object | Binding Object | Effective Scope | Typical Developer Use Case |
|---|---|---|---|
| `Role` | `RoleBinding` | Single namespace (the binding's namespace) | Grant one app's ServiceAccount read access to ConfigMaps in `payments`. |
| `ClusterRole` | `RoleBinding` | Single namespace (the binding's namespace) | Reuse a shared `ClusterRole` (such as built-in `view`) inside one namespace only. |
| `ClusterRole` | `ClusterRoleBinding` | All namespaces + cluster-scoped resources | Grant a cluster-wide controller read access to Nodes or Pods in every namespace. |

Pay special attention to the middle row. A `RoleBinding` in namespace `payments` can reference a `Role` in `payments` **or** a cluster-scoped `ClusterRole` ([RoleBinding and ClusterRoleBinding](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/rbac/#rolebinding-and-clusterrolebinding)). When a `RoleBinding` references a `ClusterRole`, the permissions apply **only inside the `RoleBinding`'s namespace**, never across other namespaces or cluster-scoped resources. Platform teams use this pattern to maintain one reusable `ClusterRole` and bind it safely one namespace at a time.

### Writing Least-Privilege Application RBAC

Every resource RBAC rule lists `apiGroups`, `resources`, and `verbs` (plus optional `resourceNames` to target individual named objects; `ClusterRole` objects can also carry separate `nonResourceURLs` rules for paths like `/healthz`) ([Referring to resources](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/rbac/#referring-to-resources)). Three mistakes cause most application RBAC bugs:

- **Wrong `apiGroups`:** Core resources (`pods`, `services`, `configmaps`, `secrets`, `serviceaccounts`) use the empty string `""`. `endpointslices` belongs to `"discovery.k8s.io"`, not `""`. Workloads such as `deployments` and `replicasets` belong to `"apps"`, and `jobs` and `cronjobs` belong to `"batch"`. Lesson advice: run `kubectl api-resources` whenever you are unsure of a resource's exact API group rather than guessing.
- **Missing or over-scoped subresources:** A **subresource** is a nested API endpoint attached to a parent resource, such as `pods/log`, `pods/exec`, or `deployments/scale`. Fetching Pod logs sends `GET` to `/api/v1/namespaces/{namespace}/pods/{name}/log`, so give `pods/log` its own rule with `verbs: ["get"]` instead of bundling it with `list` and `watch`. Interactive streaming commands (`kubectl exec`, `kubectl attach`, `kubectl port-forward`) require `create` on `pods/exec`, `pods/attach`, or `pods/portforward` (and in Kubernetes {{exam-version ckad}}, WebSocket upgrades also enforce `create` via `AuthorizePodWebsocketUpgradeCreatePermission`).
- **Misunderstanding `resourceNames`:** You cannot restrict `deletecollection` or **top-level** `create` requests with `resourceNames`, because the object name is not known at authorization time for those operations. However, the `create` limitation applies only to top-level resources, **not subresources**—for example, you can use `resourceNames` with `create` on `pods/exec` to restrict exec access to specific named Pods ([Referring to resources](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/rbac/#referring-to-resources)). `list` and `watch` requests match a `resourceNames` rule only when the request includes a `metadata.name` field selector for that exact name.

The manifest below grants ServiceAccount `status-checker` in namespace `payments` least-privilege access: read `pods` and `configmaps`, read `pods/log` (`get` only), and read a single Secret named `status-webhook-key`:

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

Remember also that **`roleRef` is immutable** on both `RoleBinding` and `ClusterRoleBinding` ([RoleBinding and ClusterRoleBinding](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/rbac/#rolebinding-and-clusterrolebinding), [`RoleBinding v1`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/authorization-resources/role-binding-v1/)). If you bind the wrong `Role` or `ClusterRole` name, editing `roleRef` in place fails validation. In a disposable lab you can delete and recreate the binding; on a live cluster, verify your target context, subjects, and replacement manifest first, and when permissions can safely overlap, create and verify a differently named replacement binding before removing the old one so running applications do not suffer a `403` gap. Immutability prevents someone with `update` permission on a binding's `subjects` list from silently swapping `roleRef` to a more privileged role.

### Previewing Imperative RBAC Commands and Testing with `kubectl auth can-i`

Lesson advice: use `--dry-run=client -o yaml` with `kubectl create role` and `kubectl create rolebinding` to generate clean starter manifests without memorizing indentation. Note that `--dry-run=client` does not send a write request to the API server, but `kubectl create role` still resolves resource names through API discovery against your active context (which can contact that server, write `~/.kube/cache`, or print a `localhost:8080` discovery warning if no server is reachable) ([`create_role.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_role.go)). When two resources need different verb sets—such as `get`, `list`, `watch` on `pods` and `deployments.apps` versus `get` only on `pods/log`—split them into separate rules in YAML or separate Roles:

```bash
# Syntax (client-side preview; does not write objects, though create role uses API discovery)
kubectl create role pod-inspector --dry-run=client -o yaml -n NAMESPACE \
  --verb=get,list,watch \
  --resource=pods,deployments.apps

kubectl create role pod-log-reader --dry-run=client -o yaml -n NAMESPACE \
  --verb=get \
  --resource=pods/log

kubectl create rolebinding pod-inspector-binding --dry-run=client -o yaml -n NAMESPACE \
  --role=pod-inspector \
  --serviceaccount=NAMESPACE:SA_NAME

kubectl create rolebinding pod-log-reader-binding --dry-run=client -o yaml -n NAMESPACE \
  --role=pod-log-reader \
  --serviceaccount=NAMESPACE:SA_NAME
```

To prove what an identity can and cannot do against a live cluster without deploying a test Pod, use **`kubectl auth can-i`** with user **impersonation** (`--as=...`), where the API server evaluates the request as if it came from another identity ([`kubectl auth can-i`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_can-i/), [User Impersonation](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/user-impersonation/)):

```bash
# Syntax (read-only): confirm resolved username and groups before running can-i
kubectl auth whoami --as=system:serviceaccount:NAMESPACE:SA_NAME
kubectl auth whoami --as=USER_NAME --as-group=GROUP_NAME

# Syntax (read-only): test positive and negative permissions (exit 0 for yes, exit 1 for no)
kubectl auth can-i list deployments.apps --as=system:serviceaccount:NAMESPACE:SA_NAME -n NAMESPACE
kubectl auth can-i get pods --subresource=log --as=system:serviceaccount:NAMESPACE:SA_NAME -n NAMESPACE
kubectl auth can-i create pods --subresource=exec --as=system:serviceaccount:NAMESPACE:SA_NAME -n NAMESPACE
kubectl auth can-i get secrets --as=system:serviceaccount:NAMESPACE:SA_NAME -n NAMESPACE

# Syntax (read-only): summarize allowed rules via SelfSubjectRulesReview (may be incomplete)
kubectl auth can-i --list --as=system:serviceaccount:NAMESPACE:SA_NAME -n NAMESPACE
```

Lesson advice: always run both **positive checks** (confirming intended verbs return `yes`) and **negative checks** (confirming excluded verbs, subresources, Secrets, and other namespaces return `no`). Keep four impersonation and evaluation rules in mind:

1. **Traditional vs constrained impersonation:** `--as` requires either the traditional `impersonate` verb (for example, `cluster-admin` in a practice cluster) or **Constrained Impersonation** (`ConstrainedImpersonation`, beta and enabled by default since Kubernetes `v1.36`) ([Constrained Impersonation](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/user-impersonation/#constrained-impersonation)).
2. **How groups resolve with `--as` and `--as-group`:** Under traditional `impersonate`, passing `--as=system:serviceaccount:NAMESPACE:SA_NAME` without `--as-group` makes `kube-apiserver` populate the ServiceAccount's fixed groups (`system:serviceaccounts`, `system:serviceaccounts:NAMESPACE`) and append `system:authenticated` ([`impersonation.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/filters/impersonation/impersonation.go)). Passing `--as-group=...` replaces default groups, **but `kube-apiserver` still appends `system:authenticated`** for any non-anonymous user unless your list already includes `system:authenticated` or `system:unauthenticated`. Under constrained ServiceAccount mode (`impersonate:serviceaccount`) ([ServiceAccount mode](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/user-impersonation/#serviceaccount-mode)), `kube-apiserver` allows specifying only the ServiceAccount username, assigns its fixed groups, and does not match custom `--as-group` headers in that mode ([`mode.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/filters/impersonation/mode.go)).
3. **Constrained impersonation authorizes each API call separately:** Constrained impersonation checks `impersonate-on:<mode>:<verb>` for every request. `kubectl auth whoami` sends `create` on `selfsubjectreviews.authentication.k8s.io`; targeted `kubectl auth can-i` sends `create` on `selfsubjectaccessreviews.authorization.k8s.io`; `kubectl auth can-i --list` sends `create` on `selfsubjectrulesreviews.authorization.k8s.io`. A targeted resource check also uses API discovery under the impersonated identity when discovery cache is cold—if constrained impersonation permits the review but not discovery, a resource such as `deployments.apps` can fail to resolve and be checked literally, returning a misleading `no`, so treat resource-resolution warnings as a failed probe rather than an RBAC verdict ([`cani.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/auth/cani.go)). A caller allowed to impersonate a ServiceAccount only to list Pods can receive `Forbidden` from `whoami` or `can-i` unless also authorized for those review APIs. Conversely, a `yes` from `can-i` tests the impersonated identity's permissions, not whether the caller holds `impersonate-on` for the target verb.
4. **Check resolved groups first, watch `--list`, and verify the exact prefix:** Run `kubectl auth whoami` with the exact same `--as` and `--as-group` flags as `kubectl auth can-i` so you know which groups are active. Treat `kubectl auth can-i --list` ([`SelfSubjectRulesReview v1`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/authorization-resources/self-subject-rules-review-v1/)) as a summary only, because its output can be incomplete depending on the active authorizers. Always write the full ServiceAccount username `system:serviceaccount:NAMESPACE:SA_NAME`—passing `--as=SA_NAME` tests a normal user named `SA_NAME` without the ServiceAccount's bindings or default groups.

> **Going deeper on cluster-wide RBAC:** For aggregated ClusterRoles, built-in roles, and privilege-escalation controls (`bind`, `escalate`, `impersonate`, and `ConstrainedImpersonation`), see [CKA Module 1.6: RBAC](/k8s/cka/part1-cluster-architecture/module-1.6-rbac/).

---

## Admission Control: Mutating and Validating Before Persistence

Authorization checks **who** is calling and **which verb and resource** they target, but it never inspects the fields inside a Pod or Deployment manifest. **Admission controllers** are plugins compiled into `kube-apiserver` (plus dynamic policy and webhook extensions) that intercept write requests (`CREATE`, `UPDATE`, `DELETE`, `PATCH`) and `CONNECT` requests after Authorization succeeds and before any live persistence to `etcd` ([Admission Control in Kubernetes](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/admission-controllers/)).

For object-body writes (`CREATE`, `UPDATE`, `PATCH`), `kube-apiserver` first decodes the request and runs **field validation** ([Field validation](https://v1-37.docs.kubernetes.io/docs/reference/using-api/api-concepts/#field-validation)). Wrongly typed fields always fail decoding. Unknown or duplicate fields are rejected under `fieldValidation=Strict` (which `kubectl` requests by default via `--validate=strict`), whereas the API server default is `Warn` (warn and drop them). Because decoding runs first, mutating controllers never see a payload that fails decoding.

Admission then runs in two distinct phases separated by **post-mutation resource validation** ([Admission control phases](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#admission-control-phases)):

1. **Mutating phase (modifies objects, and may reject early via `Admit`):**
   - `ServiceAccount` sets `spec.serviceAccountName: default` when omitted and adds the projected token volume and `volumeMount` unless automount is disabled, skipping any container that already mounts a volume at `/var/run/secrets/kubernetes.io/serviceaccount` (and omitting the projected volume if every container already uses that path); the kubelet later fetches the time-bound token via `TokenRequest` when starting the Pod ([ServiceAccount admission controller](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-admission-controller), [`serviceaccount/admission.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/serviceaccount/admission.go)).
   - `LimitRanger` injects default container CPU and memory requests and limits from a namespace `LimitRange` ([Limit Ranges](https://v1-37.docs.kubernetes.io/docs/concepts/policy/limit-range/)).
   - `DefaultStorageClass` fills in `spec.storageClassName` on PersistentVolumeClaim creation when the field is omitted (not explicitly set to `""`) and a default StorageClass exists; without a default StorageClass, it leaves the field unset ([`setdefault/admission.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/storage/storageclass/setdefault/admission.go)).
   - `NamespaceLifecycle` runs in `Admit` to reject object creation in missing or terminating namespaces and block deletion of `default`, `kube-system`, and `kube-public`.
   - `MutatingAdmissionPolicy` (stable since Kubernetes `v1.36`, enabled by default) and `MutatingAdmissionWebhook` apply custom mutations ([Mutating Admission Policy](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/mutating-admission-policy/)).
2. **Post-mutation resource validation and Validating phase (read-only; accept or reject):**
   - Storage-strategy validation verifies the final mutated object before validating plugins inspect it.
   - `PodSecurity` checks Pod fields against namespace Pod Security Standards.
   - `ResourceQuota` checks that the mutated object fits inside namespace resource budgets ([Resource Quotas](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/)).
   - `LimitRanger` verifies min/max bounds against the namespace `LimitRange`.
   - `ValidatingAdmissionPolicy` (stable since Kubernetes `v1.30`, enabled by default) and `ValidatingAdmissionWebhook` evaluate custom cluster policies ([Validating Admission Policy](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/)).

Because mutating admission runs **before** validating admission, defaults injected by `LimitRanger` can satisfy a `ResourceQuota` that requires limits on every Pod. Conversely, in a namespace enforcing `restricted`, if a mutating webhook injects a sidecar container that omits `allowPrivilegeEscalation: false` on a Linux Pod, the validating `PodSecurity` controller catches and rejects the Pod in phase 2.

---

## Pod Security Admission (PSA) for Application Developers

**Pod Security Admission (PSA)** is the built-in admission controller (stable since Kubernetes `v1.25`) that enforces the **Pod Security Standards (PSS)** per namespace using standard labels ([Pod Security Admission](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-admission/)). Every non-exempt Pod created in a labeled namespace is evaluated against one of three cumulative profiles ([Pod Security Standards](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/)):

| Profile | Security Posture | Key Rules Developers Must Know |
|---|---|---|
| `privileged` | Unrestricted | No restrictions; intended for trusted cluster infrastructure. |
| `baseline` | Prevents known privilege escalations | Allows default Pods; forbids `privileged: true`, `hostNetwork`/`hostPID`/`hostIPC`, `hostPath` volumes, `hostPort`, dangerous `capabilities.add`, and `httpGet.host`/`tcpSocket.host` in probes and lifecycle hooks (`v1.34+`) ([Baseline](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/#baseline)). |
| `restricted` | Current Pod hardening best practices | Everything in `baseline`, plus: only allowed volume types (`configMap`, `csi`, `downwardAPI`, `emptyDir`, `ephemeral`, `image` [stable since `v1.36`], `persistentVolumeClaim`, `projected`, `secret`) ([`check_restrictedVolumes.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/pod-security-admission/policy/check_restrictedVolumes.go)); Linux-only (`spec.os.name != windows`) controls requiring `allowPrivilegeEscalation: false`, `seccompProfile.type` of `RuntimeDefault` or `Localhost` (Linux syscall filtering), and `capabilities.drop: ["ALL"]` (only `NET_BIND_SERVICE` may be added back); and—for Pods using the host user namespace (`hostUsers` omitted or `true`)—`runAsNonRoot: true` and `runAsUser` unset or non-zero ([Restricted](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/#restricted)). |

### Namespace Labels and the Three Modes

Each namespace can set up to three independent modes, each with an optional version pin (`v1.37` or `latest`) ([Pod Security Admission labels for namespaces](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-admission/#pod-security-admission-labels-for-namespaces)):

- `pod-security.kubernetes.io/enforce: <level>` — **Rejects** violating Pods.
- `pod-security.kubernetes.io/warn: <level>` — Allows the request and returns a **user-facing warning** to `kubectl`.
- `pod-security.kubernetes.io/audit: <level>` — Allows the request and records an **audit annotation** in the cluster audit event.
- `pod-security.kubernetes.io/<mode>-version: v1.37` — Pins the rule revision. Tightening PSA never evicts already-running Pods, but it applies to later Pod admissions (such as replacement Pods during rollouts or node drains), so pinning avoids surprise blocks after a cluster upgrade.
- **Default `warn` inheritance:** When `enforce` is set stricter than an omitted `warn` level under standard PSA defaults, Kubernetes raises the omitted `warn` level (and omitted `warn-version`) to match `enforce` ([`PolicyToEvaluate` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/pod-security-admission/api/helpers.go)). Setting `enforce=restricted` alone therefore still emits warnings on requests that PSA otherwise allows—such as workload-template writes like Deployments—unless `warn` is explicitly lowered (for example, `warn=privileged`); on requests that `enforce` already rejects (such as a violating direct Pod create), PSA suppresses the warning and returns only the denial ([`admission.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/pod-security-admission/admission/admission.go)). An omitted `audit` level is **not** raised to match `enforce`; it stays at the cluster default (`privileged` by default).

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

Before tightening an existing namespace from `baseline` to `restricted`, run a **server-side dry run** ([Add labels to existing namespaces with `kubectl label`](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/enforce-standards-namespace-labels/#add-labels-to-existing-namespaces-with-kubectl-label)). `kube-apiserver` checks existing Pods in the namespace (bounded by count and time limits, warning if only a subset could be evaluated) and prints violations without changing the live namespace ([`admission.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/pod-security-admission/admission/admission.go)):

```bash
# Syntax (server-side dry-run): preview existing Pod violations before enforcing
kubectl label --dry-run=server --overwrite namespace NAMESPACE \
  pod-security.kubernetes.io/enforce=restricted \
  pod-security.kubernetes.io/enforce-version=v1.37
```

### The Critical Developer Trap: Deployments vs Pods Under PSA

**`warn` and `audit` evaluate workload resources (`Deployment`, `ReplicaSet`, `StatefulSet`, `DaemonSet`, `Job`, `CronJob`), whereas `enforce` applies only to Pod objects** (on Pod creation and significant Pod updates such as changing a container image or adding an ephemeral container—never on the parent Deployment or CronJob write) ([Workload resources and Pod templates](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-admission/#workload-resources-and-pod-templates), [`isSignificantPodUpdate`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/pod-security-admission/admission/admission.go)).

When you apply a Deployment to a namespace with `enforce=restricted` and `warn=restricted`, and the Pod template omits `allowPrivilegeEscalation: false`:

1. `kubectl apply` **succeeds** (`deployment.apps/checkout created`) and prints `Warning: would violate PodSecurity "restricted:v1.37": ...`.
2. Asynchronously, the Deployment controller creates a ReplicaSet, and the ReplicaSet controller tries to create Pods.
3. The `PodSecurity` admission controller **rejects** every Pod creation request.
4. Once controller reconciliation runs, `kubectl get deploy` shows `0/N` ready, `kubectl get pods` shows **no Pods**, and the real rejection sits in `kubectl describe rs -n NAMESPACE` or `kubectl get events -n NAMESPACE` (`FailedCreate ... violates PodSecurity "restricted:v1.37"`).

**Pause and predict:** You deploy a CronJob into a namespace labeled `pod-security.kubernetes.io/enforce=restricted` and `pod-security.kubernetes.io/warn=privileged`. `kubectl apply` exits `0` with no warning, yet no Pods ever run when the schedule fires. Why was there no warning, what would have happened if `warn` had been omitted, and where do you confirm the block?

<details>
<summary>Prediction answer</summary>

`kubectl apply` succeeded because `enforce` applies only to Pod objects, not to CronJob or Job writes. Setting `warn=privileged` explicitly suppressed workload-level warnings; had `warn` been omitted, standard PSA defaulting would have raised `warn` to `restricted` and emitted a warning on apply. Check `kubectl describe job JOB_NAME -n NAMESPACE` or `kubectl get events -n NAMESPACE --sort-by=.lastTimestamp` to find the `FailedCreate` event naming `PodSecurity "restricted"`.

</details>

### Making a Pod Pass `restricted`

For Linux Pods using the host user namespace (`spec.hostUsers` omitted or `true`), every container—including `initContainers` and `ephemeralContainers`—must satisfy these `securityContext` fields ([Restricted](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/#restricted)):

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

Three details prevent subtle failures when hardening Pods for `restricted`:

- **Pod-level vs container-level fields:** Setting `runAsNonRoot: true` and `seccompProfile.type: RuntimeDefault` at the Pod level covers all containers unless a container overrides them. `allowPrivilegeEscalation: false` and `capabilities.drop: ["ALL"]` exist only at the container level and must be set on every container, `initContainer`, and `ephemeralContainer`.
- **Admission-time field checks vs kubelet runtime enforcement:** At admission time, PSA reads only the Pod manifest and never inspects the container image. For host-user-namespace Pods under `restricted`, an explicit `runAsUser` is optional (any non-zero UID or unset is allowed; only `0` is forbidden). At runtime on Linux, when `runAsNonRoot: true` is set, the **kubelet** checks the effective `runAsUser` first (failing on `0`, allowing any non-zero UID) and inspects container image user metadata only when `runAsUser` is unset—refusing to start if the image defaults to UID `0` or an unverified non-numeric username ([`verifyRunAsNonRoot`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/security_context_others.go), [`Pod v1`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/workload-resources/pod-v1/)). The example sets `runAsUser: 1000` so `busybox:1.37.0` (whose image defaults to root) starts cleanly under `runAsNonRoot: true`.
- **User Namespaces relaxation (`hostUsers: false`):** A Linux **user namespace** remaps container UIDs and GIDs so UID `0` inside the container maps to an unprivileged UID on the host ([User Namespaces](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/user-namespaces/)). For Linux Pods with `spec.hostUsers: false` (`UserNamespacesSupport` graduated to stable in `v1.36`), PSA policy revisions `v1.35+` relax `runAsNonRoot` and `runAsUser` under `restricted` (and `procMount` under `baseline`) ([Integration with Pod security admission checks](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/user-namespaces/#integration-with-pod-security-admission-checks), [`check_runAsNonRoot.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/pod-security-admission/policy/check_runAsNonRoot.go)). `allowPrivilegeEscalation: false`, `capabilities.drop: ["ALL"]`, `seccompProfile`, and allowed volume types still apply under `restricted`.

> **Going deeper on PSA administration:** For cluster-wide `AdmissionConfiguration` defaults and static exemptions (by username, `RuntimeClassName`, or namespace), see [CKS Module 4.2: Pod Security Admission](/k8s/cks/part4-microservice-vulnerabilities/module-4.2-pod-security-admission/).

---

## ValidatingAdmissionPolicy and MutatingAdmissionPolicy Awareness

Pod Security Admission enforces the three built-in Pod Security Standards, while organizations also enforce custom guardrails such as blocking `:latest` image tags, requiring an `owner` label, or capping `spec.replicas` in staging namespaces. Historically, custom rules required external admission webhooks (such as OPA Gatekeeper or Kyverno), adding network hops, TLS certificate management, and availability risk on the API server write path ([Dynamic Admission Control](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/)).

**`ValidatingAdmissionPolicy`** (`admissionregistration.k8s.io/v1`, stable since `v1.30` and enabled by default) evaluates declarative policy expressions directly inside `kube-apiserver` using **Common Expression Language (CEL)**—a fast, non-Turing-complete expression language with no outbound network access ([Validating Admission Policy](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/)).

Two cluster-scoped resources work together (plus an optional parameter resource when using `paramKind`/`paramRef`) ([What Resources Make a Policy](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/#what-resources-make-a-policy)):

1. **`ValidatingAdmissionPolicy`** defines which requests to match (`spec.matchConstraints`) and which CEL expressions must evaluate to `true` (`spec.validations[].expression`) ([`ValidatingAdmissionPolicy v1`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/policy-resources/validating-admission-policy-v1/)).
2. **`ValidatingAdmissionPolicyBinding`** activates the policy (`spec.policyName`), scopes where it applies (`spec.matchResources.namespaceSelector` and `objectSelector`), and sets how failures are handled (`spec.validationActions`) ([`ValidatingAdmissionPolicyBinding v1`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/policy-resources/validating-admission-policy-binding-v1/)).

Without a binding, a `ValidatingAdmissionPolicy` does nothing. The example below checks direct `CREATE` and `UPDATE` writes on `apps/v1` `deployments`. Note that `kubectl scale` writes to the `deployments/scale` subresource (`autoscaling/v1` `Scale`), so a production replica guardrail must match `deployments/scale` separately:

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

Three rules matter most when reading or troubleshooting a `ValidatingAdmissionPolicy`:

- **`validationActions` mirrors PSA's three modes:** `Deny` rejects the request, `Warn` returns an HTTP warning header while allowing the request, and `Audit` adds an audit annotation ([Validation actions](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/#validation-actions)). You can combine `[Warn, Audit]` or `[Deny, Audit]`, but **`Deny` and `Warn` cannot be combined** in the same binding because a denied response already returns the failure in the response body.
- **Clear error attribution:** A rejection names both the policy and the binding:
  `ValidatingAdmissionPolicy 'cap-replicas.example.com' with binding 'cap-replicas-staging.example.com' denied request: Direct Deployment writes in scoped namespaces may not exceed 5 replicas.`
  If your RBAC permits reading them, inspect both objects with `kubectl get validatingadmissionpolicy` and `kubectl describe validatingadmissionpolicybinding BINDING_NAME`.
- **Optional fields (`has()`) and `failurePolicy`:** On Deployments, `object.spec.replicas` defaults to `1` ([`Deployment v1`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/workload-resources/deployment-v1/)). Optional maps such as `object.metadata.labels` can be absent, so guard them with short-circuiting `has()`—for example `has(object.metadata.labels) && 'owner' in object.metadata.labels`—so a missing map evaluates cleanly to `false` instead of raising a runtime error ([Validation Expression](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/#validation-expression)). A CEL expression that evaluates to `false` is enforced according to `validationActions` (defaulting to HTTP `422 Invalid` when `reason` is omitted) ([`validator.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/admission/plugin/policy/validating/validator.go)). By contrast, `failurePolicy` (`Fail` by default, or `Ignore`) controls how configuration errors and CEL evaluation errors are handled ([Failure Policy](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/#failure-policy)).

### Developer Awareness: `MutatingAdmissionPolicy`

**`MutatingAdmissionPolicy`** (`admissionregistration.k8s.io/v1`) graduated to stable and became enabled by default in Kubernetes `v1.36` ([Mutating Admission Policy](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/mutating-admission-policy/), [`MutatingAdmissionPolicy v1`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/policy-resources/mutating-admission-policy-v1/)). It uses the same Policy + Binding + CEL pattern to mutate incoming objects in-process via server-side [`ApplyConfiguration`](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/mutating-admission-policy/#patch-type-apply-configuration) or [`JSONPatch`](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/mutating-admission-policy/#patch-type-json-patch)—for example injecting a standard label or sidecar without running an external webhook. Even if platform administrators author those policies, knowing `MutatingAdmissionPolicy` explains why a Pod can receive extra labels or containers when `kubectl get mutatingwebhookconfigurations` is empty.

---

## Patterns & Anti-Patterns

| Pattern (Prefer) | Anti-Pattern (Avoid) | Why It Matters |
|---|---|---|
| Bind a `Role` (or reusable `ClusterRole`) via a namespaced **`RoleBinding`** to a dedicated `ServiceAccount`. | Bind `cluster-admin` or use a `ClusterRoleBinding` for a single-namespace application. | A compromised Pod with cluster-wide rights can read Secrets or create privileged Pods in every namespace, including `kube-system`. |
| Verify RBAC with both positive and negative **`kubectl auth can-i`** checks after confirming active groups with matching **`kubectl auth whoami`** flags. | Assume RBAC works just because `kubectl apply` accepted the `RoleBinding`. | A `RoleBinding` is accepted even when the subject ServiceAccount or `roleRef` name has a typo; `can-i` tests effective authorization, and `whoami` shows the exact groups in effect. |
| Roll out PSA with **`warn` + `audit`** and `kubectl label --dry-run=server` before enabling **`enforce`**. | Flip `enforce=restricted` on a live namespace without testing existing workloads. | Existing Deployments stop creating replacement Pods during rollouts or node drains, causing silent outages. |
| Pin PSA versions (`pod-security.kubernetes.io/enforce-version: v1.37`) on application namespaces. | Leave `enforce-version` unset (`latest`) on production namespaces. | New checks in a future Kubernetes minor version can block replacement Pods for existing workloads after a cluster upgrade. |
| Use **`ValidatingAdmissionPolicy`** (CEL) for declarative in-cluster rules. | Maintain a custom external webhook only to cap replicas or require labels. | In-process CEL avoids network latency, webhook TLS rotation, and webhook outage risk on API writes. |

---

## Decision Framework: Triage and Tool Selection

### 1. Diagnosing an Access or Admission Error

```text
Request failed?
 ├─ HTTP 401 Unauthorized ("You must be logged in")
 │   └─ Gate: Authentication (no authenticator succeeded—either an authenticator returned an
 │      error or no credentials were sent with anonymous auth disabled for that path)
 │      Check: kubectl auth whoami, kubeconfig context/cert expiry, SA token mount & audience
 ├─ HTTP 403 Forbidden naming 'User "system:anonymous" cannot ...'
 │   └─ Gate: Authentication (no credentials + anonymous auth enabled) → denied at Authorization
 │      Check: Did the client omit its bearer token/cert, or is automountServiceAccountToken false?
 ├─ HTTP 403 Forbidden naming '<user-or-sa> cannot <verb> resource ...'
 │   ├─ On pods/exec, pods/attach, or pods/portforward?
 │   │   └─ Remember: WebSocket upgrades require 'create' (not only 'get') in Kubernetes 1.37
 │   └─ Gate: Authorization (ordered authorizer chain, typically RBAC)
 │      Check: kubectl auth whoami --as=SUBJECT [--as-group=GROUP], then matching
 │             kubectl auth can-i VERB RESOURCE[/NAME] --as=SUBJECT [--as-group=GROUP] -n NAMESPACE
 │      Fix: Role/ClusterRole apiGroups, resources/subresources, verbs, RoleBinding namespace & subject
 ├─ Rejected naming 'violates PodSecurity ...' (or Deployment 0/N with FailedCreate events)
 │   └─ Gate: Validating Admission (Pod Security Admission)
 │      Check: kubectl get ns NAMESPACE --show-labels; kubectl describe rs -n NAMESPACE
 │      Fix: Pod/container securityContext (Linux-only controls when spec.os.name != windows:
 │           allowPrivilegeEscalation: false, drop ALL, seccompProfile; plus runAsNonRoot: true
 │           and unset/non-zero runAsUser for host-user-namespace Pods)
 └─ Rejected naming "ValidatingAdmissionPolicy '...' with binding '...'" or a webhook name
     └─ Gate: Validating Admission (Policy / Webhook)
        Check: Read the denied expression and message; inspect policy and binding selectors
        Fix: Update the workload manifest (or fix the namespace label if mis-scoped)
```

### 2. Choosing the Right Policy Mechanism

| Requirement | Right Mechanism | Why |
|---|---|---|
| Control which identities can read, list, create, or delete API objects | **RBAC** (`Role` / `ClusterRole` + binding) | Only Authorization covers read verbs (`get`, `list`, `watch`) and per-subject API permissions. |
| Enforce standard Pod hardening (`baseline` or `restricted`) per namespace | **Pod Security Admission** namespace labels | Built-in, versioned, zero-maintenance, and tied directly to Pod Security Standards. |
| Reject manifests violating custom org rules (replica caps, required labels, allowed registries) | **`ValidatingAdmissionPolicy`** + Binding | Declarative in-process CEL with `Deny`, `Warn`, and `Audit` actions and no external webhook. |
| Inject defaults, labels, or sidecars in-process on write | **`MutatingAdmissionPolicy`** + Binding | Runs in the mutating phase (stable since `v1.36`) before post-mutation resource validation and validating admission. |
| Enforce checks requiring external network calls (such as querying an external signature store) | **Validating / Mutating Admission Webhook** | CEL policies execute inside `kube-apiserver` and cannot make outbound network requests. |

---

## Did You Know?

- **No X.509 certificate revocation:** Kubernetes does not support client certificate revocation; any certificate signed by the cluster CA stays valid until its `notAfter` timestamp expires ([X.509 client certificates](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/authentication/#x509-client-certificates)). That is why short lifetimes or OIDC providers are preferred over long-lived static certificates.
- **Admission never runs on reads:** Even if a `ValidatingAdmissionPolicy` matches `resources: ["secrets"]`, it can intercept only writes (`CREATE`, `UPDATE`, `DELETE`, with `PATCH` mapped to `CREATE`/`UPDATE`) or `CONNECT`, never `get`, `list`, or `watch` ([Controlling Access to the Kubernetes API](https://v1-37.docs.kubernetes.io/docs/concepts/security/controlling-access/#admission-control)).
- **One `ClusterRole`, many namespaces:** A `RoleBinding` in namespace `payments` referencing a `ClusterRole` grants those permissions **only inside `payments`**, never cluster-wide ([RoleBinding and ClusterRoleBinding](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/rbac/#rolebinding-and-clusterrolebinding)).

---

## Common Mistakes

| Mistake | Symptom or Consequence | Fix |
|---|---|---|
| Testing `kubectl auth can-i` with `--as=SA_NAME` instead of `--as=system:serviceaccount:NAMESPACE:SA_NAME` | Tests a regular user named `SA_NAME` without the ServiceAccount's bindings or default groups. | Always pass `system:serviceaccount:NAMESPACE:SA_NAME` and verify resolved groups first with matching `kubectl auth whoami` flags. |
| Granting only `get` on `pods/exec` | `kubectl exec` fails with `403 Forbidden` because Kubernetes {{exam-version ckad}} enforces `create` on Pod WebSocket upgrades (`AuthorizePodWebsocketUpgradeCreatePermission`). | Keep `get` and also grant `create` on `pods/exec` (and `pods/attach` or `pods/portforward` as needed) in a dedicated rule for WebSocket clients (POST-based/SPDY paths check `create` directly, while WebSocket upgrade sends HTTP `GET` first and then checks `create`). |
| Putting `deployments` in `apiGroups: [""]` inside a `Role` | `403 Forbidden` on Deployment calls because `deployments` belong to the `apps` API group. | Run `kubectl api-resources` to verify the exact group (`apps` for Deployments, `""` for Pods/ConfigMaps/Secrets, `discovery.k8s.io` for EndpointSlices). |
| Expecting `kubectl apply` to fail when a Deployment violates `enforce=restricted` | Deployment creates with `0/N` ready and zero Pods, looking like a scheduling issue. | Wait for controller reconciliation and inspect `kubectl describe rs -n NAMESPACE` or `kubectl get events -n NAMESPACE` for `FailedCreate ... violates PodSecurity`. |
| Running `kubectl edit` on a `RoleBinding`'s `roleRef.name` | API server rejects the update because `roleRef` is immutable. | Recreate the `RoleBinding` (on a live cluster where permissions may safely overlap, create and verify a differently named replacement binding first before deleting the old one). |
| Setting `validationActions: [Deny, Warn]` in a `ValidatingAdmissionPolicyBinding` | API server rejects the binding as invalid. | Use `[Deny]`, `[Deny, Audit]`, or `[Warn, Audit]`—never `Deny` and `Warn` together. |
| Hardening only the main container while forgetting an `initContainer` on a Linux Pod in a `restricted` namespace | PSA rejects the Pod because every container, `initContainer`, and `ephemeralContainer` is checked. | Set `allowPrivilegeEscalation: false` and `capabilities.drop: ["ALL"]` on every container, and set `seccompProfile` at the Pod level or on every container. |

---

## Quiz

Test your judgment on these six exam-style scenarios before opening the answers.

### Question 1: Tracing the exact gate

An application Pod running with ServiceAccount `checkout-sa` in namespace `payments` tries to read ConfigMap `feature-flags` in `payments` and logs `configmaps "feature-flags" is forbidden: User "system:serviceaccount:payments:checkout-sa" cannot get resource "configmaps" in API group "" in the namespace "payments"`. Which gate rejected the request, and what should you check first?

A) Authentication failed because the projected token expired; recreate the Pod to force kubelet token rotation.
B) Authorization (RBAC) failed; run `kubectl auth can-i get configmaps/feature-flags --as=system:serviceaccount:payments:checkout-sa -n payments` (syntax for the `payments` cluster) and inspect RoleBindings in `payments`.
C) Validating Admission failed; check whether a `ValidatingAdmissionPolicy` in `payments` blocks ConfigMap reads.
D) Pod Security Admission failed; add `pod-security.kubernetes.io/enforce=baseline` to namespace `payments`.

<details>
<summary>Answer and reasoning</summary>

**Correct: B.** The error names the authenticated identity `system:serviceaccount:payments:checkout-sa`, proving Authentication succeeded. The `cannot get resource "configmaps"` error came from Authorization (`403 Forbidden`). Testing `configmaps/feature-flags` keeps the object name so any `resourceNames` rule is evaluated accurately. A) is wrong because an authentication error returns `401 Unauthorized` (or falls back to `system:anonymous` when no credentials are sent) without identifying the ServiceAccount. C) is wrong because read verbs (`get`, `list`, `watch`) bypass admission control. D) is wrong because Pod Security Admission evaluates Pod writes, not ConfigMap reads.

</details>

### Question 2: Scoping a ClusterRole to one namespace

A platform team maintains a cluster-scoped `ClusterRole` named `app-observer` that grants `get`, `list`, and `watch` on `pods` and `deployments.apps`, plus `get` on `pods/log`. You need ServiceAccount `reporter` in namespace `analytics` to have those permissions **only** in namespace `analytics`, with zero access to other namespaces. Which object should you create?

A) A `ClusterRoleBinding` referencing `ClusterRole/app-observer` with subject `ServiceAccount/reporter` in namespace `analytics`.
B) A `RoleBinding` in namespace `analytics` referencing `ClusterRole/app-observer` with subject `ServiceAccount/reporter` in namespace `analytics`.
C) A `RoleBinding` in namespace `default` referencing `ClusterRole/app-observer` with subject `ServiceAccount/reporter` in namespace `analytics`.
D) A `Role` in namespace `analytics` that references `ClusterRole/app-observer` via `roleRef`.

<details>
<summary>Answer and reasoning</summary>

**Correct: B.** A `RoleBinding` can reference a `ClusterRole` and scope its rules strictly to the `RoleBinding`'s namespace (`analytics`). A) is wrong because a `ClusterRoleBinding` grants permissions across every namespace. C) is wrong because a `RoleBinding` in `default` grants permissions inside `default`, not `analytics`. D) is wrong because `Role` objects define `rules`, not `roleRef`.

</details>

### Question 3: Why `kubectl apply` succeeded but zero Pods exist

Namespace `payments` has labels `pod-security.kubernetes.io/enforce=restricted` and `pod-security.kubernetes.io/warn=restricted`. You apply a Deployment whose Pod template sets `runAsNonRoot: true` and `runAsUser: 1000`, but omits `allowPrivilegeEscalation: false`, `capabilities.drop: ["ALL"]`, and `seccompProfile`. `kubectl apply` prints a warning and exits `0`, yet no Pods appear. What happened?

A) The scheduler could not find a node that supports `restricted` security contexts, so the Pods were automatically deleted.
B) Pod Security Admission `warn` mode warned on the Deployment, while `enforce` mode applies only to Pod objects, so the ReplicaSet controller's Pod creation requests are being rejected.
C) `kubectl apply` always bypasses admission controllers unless `--validate=strict` is passed.
D) The Deployment's `default` ServiceAccount lacks RBAC permission to create Pods in `payments`.

<details>
<summary>Answer and reasoning</summary>

**Correct: B.** Pod Security Admission evaluates `warn` and `audit` against workload resources such as Deployments (producing the apply warning), while `enforce` applies only to Pod objects. The Deployment is stored, and the ReplicaSet controller's Pod creation requests fail admission (`FailedCreate` events on the ReplicaSet). A) is wrong because Pods were rejected before reaching the scheduler. C) is wrong because admission controllers run server-side on every write submitted to the API server (including `--dry-run=server`) independently of `--validate=strict` (only `--dry-run=client` skips sending the write to the server). D) is wrong because the ReplicaSet controller uses its own control-plane controller identity to create Pods.

</details>

### Question 4: Fixing an immutable binding

While configuring RBAC for a service, you accidentally bind ServiceAccount `payments:metrics-sa` to `Role/old-reader` using `RoleBinding/metrics-binding` in namespace `payments`. You need it bound to `Role/metrics-reader` instead. Editing `roleRef.name` fails. Why, and what is the fastest valid fix?

A) `roleRef` is immutable on `RoleBinding` objects; recreate the binding pointing to `Role/metrics-reader` (on a live cluster where permissions may safely overlap, create and verify a replacement binding under a new name before deleting `metrics-binding`).
B) `RoleBinding` objects cannot be modified once a ServiceAccount uses them; you must delete the ServiceAccount first.
C) You must convert `metrics-binding` into a `ClusterRoleBinding` because a `RoleBinding` can reference only one Role over the lifetime of a namespace.
D) You must restart `kube-apiserver` to clear the RBAC cache before editing `roleRef.name`.

<details>
<summary>Answer and reasoning</summary>

**Correct: A.** `roleRef` is immutable on both `RoleBinding` and `ClusterRoleBinding` so a caller allowed to manage `subjects` cannot swap in a higher-privileged role. Recreate the binding with the intended `roleRef` (creating and verifying a differently named replacement first before removing the old one on a live cluster to avoid a `403` gap). B) is wrong because ServiceAccounts do not lock bindings. C) is wrong because recreating a `RoleBinding` with the same name is allowed. D) is wrong because RBAC is dynamic and this is an API validation rule.

</details>

### Question 5: Reading a `ValidatingAdmissionPolicy` rejection

You edit Deployment `api` in namespace `staging` (labeled `environment=staging`) to change `spec.replicas` from `2` to `8`, apply it, and receive:
`ValidatingAdmissionPolicy 'cap-replicas.example.com' with binding 'cap-replicas-staging.example.com' denied request: Direct Deployment writes in scoped namespaces may not exceed 5 replicas.`
Your teammate wants to add `Warn` alongside `Deny` in `validationActions` and asks why the same manifest change in `production` (labeled `environment=production`) was allowed to set `spec.replicas: 8`. Which answer is accurate?

A) Both namespaces are affected, but `production` bypassed the policy because `kubectl apply` skips admission whenever a Deployment already exists.
B) `production` was not selected by the binding's `namespaceSelector` (`environment: staging`), and `validationActions` cannot combine `Deny` and `Warn` together.
C) The policy was skipped in `production` because `ValidatingAdmissionPolicy` only runs on `CREATE`, never on `UPDATE`.
D) Adding `Warn` alongside `Deny` is the standard way to surface policy failures to `kubectl` users.

<details>
<summary>Answer and reasoning</summary>

**Correct: B.** The `ValidatingAdmissionPolicyBinding` scopes the policy to namespaces matching `environment: staging`, so `production` is outside its scope. Kubernetes also forbids combining `Deny` and `Warn` in `validationActions`; use `[Deny, Audit]` or `[Warn, Audit]` instead. A) is wrong because changing `spec.replicas` from `2` to `8` sends a non-empty HTTP `PATCH` (note that an unchanged client-side apply with an empty `{}` patch returns locally without sending `PATCH`), which is authorized as `patch` and admitted as `UPDATE`. C) is wrong because `matchConstraints` matches `CREATE` and `UPDATE`. D) is wrong because `[Deny, Warn]` fails API validation.

</details>

### Question 6: Mutating vs Validating order

A namespace has a `LimitRange` that injects default container requests and limits, a `ResourceQuota` that requires every Pod to specify CPU and memory limits (with remaining quota headroom available), and a `PodSecurity` label `enforce=restricted`. You submit a compliant `restricted` Pod manifest that omits `resources.limits`. Will the Pod be admitted?

A) No, because `ResourceQuota` runs before `LimitRanger` and rejects any Pod without explicit limits in the submitted YAML.
B) Yes, because mutating admission (`LimitRanger`) injects the default limits before post-mutation resource validation and validating admission (`ResourceQuota` and `PodSecurity`) evaluate the Pod.
C) No, because `PodSecurity` rejects any Pod modified by a mutating admission controller.
D) Yes, because `ResourceQuota` only checks Pods after they are scheduled onto a node.

<details>
<summary>Answer and reasoning</summary>

**Correct: B.** After decoding and field validation, mutating admission (`LimitRanger`) injects default requests and limits, post-mutation resource validation checks the mutated Pod, and validating admission (`ResourceQuota` and `PodSecurity`) inspects the result. Because the defaults satisfy the quota headroom and the Pod complies with `restricted`, it is admitted. A) reverses the phase order. C) is wrong because validating controllers evaluate the post-mutation object. D) is wrong because `ResourceQuota` runs at admission before persistence and scheduling.

</details>

---

## Hands-On Exercise

In this exercise you will create a disposable Kubernetes 1.37 `kind` cluster, inspect identities and build least-privilege RBAC, scope a `ClusterRole` to a single namespace while observing `roleRef` immutability, enforce Pod Security Admission (`restricted:v1.37`) on a namespace, diagnose a blocked Deployment and remediate it to start non-root, and enforce a `ValidatingAdmissionPolicy` on direct Deployment writes. Every task runs inside a dedicated `auth-lab` namespace and a private `/tmp` directory, so your own clusters, `KUBECONFIG`, `kuberc`, and files are never touched. <!-- exam-version-literal: example 1.37 -->

Every Pod in this exercise uses the digest-pinned `busybox:1.37.0` image (`busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec`, a BusyBox image tag, not a Kubernetes version).

### Setup

**Requirements:** one Bash session with `docker` (daemon running, with Docker Hub pull access for `kindest/node:v1.37.0` and `busybox:1.37.0`), `kind` v0.33.0 ([kind Quick Start](https://kind.sigs.k8s.io/docs/user/quick-start/)), `kubectl` client 1.36–1.38 (within one minor of the 1.37 node per the [Kubernetes version skew policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl)), `mktemp`, `grep`, `tr`, `sed`, and `find`. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

Setup verifies every required tool, your `kubectl` client version, and Docker connectivity (confirming `docker` resolves to the executable on `PATH`, not a shell alias or function, so the probe targets the same `docker` executable that `kind` runs) **before** creating any directory or setting variables. It writes the active Docker daemon ID to `"$AUTHLAB_DIR/docker-id"` before calling `kind create cluster` (cleaning up immediately if that write fails), sets `AUTHLAB_CREATED_CLUSTER` only after `kind create cluster` succeeds (allowing Cleanup even after a partial failure), waits until the node is `Ready`, creates namespace `auth-lab`, waits for its `default` ServiceAccount, verifies server version `v1.37.0`, and sets `AUTHLAB_READY=true` only after every check succeeds. Every task command uses `authk`, which refuses to run unless `AUTHLAB_READY=true`, disables personal [`kuberc`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/kuberc/) defaults and aliases (`KUBERC=off KUBECTL_KUBERC=false`), and passes `--kubeconfig`, `--cache-dir`, and `--context` directly without modifying `KUBECONFIG` or `KUBECACHEDIR` ([`kubectl` options](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_options/)). Keep any personal notes outside `$AUTHLAB_DIR` (never under `$AUTHLAB_DIR/cache`, which Cleanup removes recursively as `kubectl`'s discovery cache).

```bash
_authk_raw() {
  KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${AUTHLAB_DIR:?run Setup first}/kubeconfig" \
    --cache-dir "${AUTHLAB_DIR:?run Setup first}/cache" \
    --context "kind-${AUTHLAB_CLUSTER:?run Setup first}" "$@"
}
authk() {
  [[ ${AUTHLAB_READY:-} == true ]] || {
    echo 'Setup did not finish; run Setup until it prints "Setup ready" first.' >&2
    return 1
  }
  _authk_raw "$@"
}
authlab_must_fail() { # usage: authlab_must_fail '<expected text>' <command...>
  local out
  if out=$("${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* || ( $1 == no && $out != no ) ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
authlab_reset_setup() {
  local clusters cluster daemon recorded extra
  if [[ -n ${AUTHLAB_CREATED_CLUSTER:-} ]]; then
    echo 'A lab cluster was created; run the Cleanup block instead.' >&2
    return 1
  fi
  [[ ${AUTHLAB_DIR:-} =~ ^/tmp/ckad-authlab\.[A-Za-z0-9]{8}$ && -d $AUTHLAB_DIR && -n ${AUTHLAB_DOCKER_ID:-} ]] || {
    echo 'No failed pre-cluster Setup directory to reset; nothing removed.' >&2
    return 1
  }
  cluster=ckad-authlab-$(printf %s "${AUTHLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  if ! recorded=$(<"$AUTHLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$AUTHLAB_DOCKER_ID" ]]; then
    echo "The daemon record $AUTHLAB_DIR/docker-id is missing or differs from AUTHLAB_DOCKER_ID; nothing removed." >&2
    return 1
  fi
  if [[ $(type -t docker 2>/dev/null) != file ]]; then
    echo 'docker is shadowed by a shell alias or function; unset it so Setup and kind use the same docker executable.' >&2
    return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it first." >&2
    return 1
  fi
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters 2>/dev/null); then
    echo 'Cannot list kind clusters; fix Docker or kind and run authlab_reset_setup again.' >&2
    return 1
  fi
  if grep -qx -- "$cluster" <<<"$clusters"; then
    echo "Cluster $cluster exists; run AUTHLAB_CREATED_CLUSTER=$cluster and then run the Cleanup block." >&2
    return 1
  fi
  rm -f -- "${AUTHLAB_DIR:?run Setup first}/kubeconfig" "${AUTHLAB_DIR:?run Setup first}/kubeconfig.lock" || return 1
  if ! extra=$(find "${AUTHLAB_DIR:?run Setup first}" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
    echo "Kept $AUTHLAB_DIR because it contains unexpected entries (${extra:-unreadable}); move them out and retry." >&2
    return 1
  fi
  if ! { rm -f -- "${AUTHLAB_DIR:?run Setup first}/docker-id" && rmdir -- "${AUTHLAB_DIR:?run Setup first}"; }; then
    printf '%s\n' "$recorded" > "${AUTHLAB_DIR:?run Setup first}/docker-id"
    return 1
  fi
  unset AUTHLAB_DIR AUTHLAB_CLUSTER AUTHLAB_DOCKER_ID AUTHLAB_READY
  echo "Reset failed Setup cleanly; you can run authlab_setup again."
}
authlab_setup() {
  local tool minor clusters dir cluster
  if [[ -n ${AUTHLAB_CREATED_CLUSTER:-} || -n ${AUTHLAB_READY:-} || -n ${AUTHLAB_DIR:-} || -n ${AUTHLAB_CLUSTER:-} ]]; then
    echo "This shell already records lab state ('${AUTHLAB_CLUSTER:-unknown}'); run Cleanup or authlab_reset_setup first." >&2
    return 1
  fi
  for tool in docker kind kubectl mktemp grep tr sed find; do
    if ! command -v "$tool" >/dev/null 2>&1; then
      echo "Missing required tool '$tool'; install it and run authlab_setup again." >&2
      return 1
    fi
  done
  minor=$(KUBERC=off KUBECTL_KUBERC=false command kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
  if [[ -z $minor || $minor -lt 36 || $minor -gt 38 ]]; then
    echo "kubectl client minor '${minor:-unknown}' is outside 1.36-1.38; install a supported kubectl first." >&2
    return 1
  fi
  if [[ $(type -t docker 2>/dev/null) != file ]]; then
    echo 'docker is shadowed by a shell alias or function; unset it so Setup and kind use the same docker executable.' >&2
    return 1
  fi
  if ! docker info >/dev/null 2>&1; then
    echo 'This lab needs a running Docker daemon; start Docker and run authlab_setup again.' >&2
    return 1
  fi
  if ! AUTHLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $AUTHLAB_DOCKER_ID ]]; then
    echo 'Docker reported no daemon ID; fix Docker and run authlab_setup again.' >&2
    unset AUTHLAB_DOCKER_ID
    return 1
  fi
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters 2>/dev/null); then
    echo 'kind could not list clusters; check Docker permissions and run authlab_setup again.' >&2
    unset AUTHLAB_DOCKER_ID
    return 1
  fi
  dir=$(mktemp -d /tmp/ckad-authlab.XXXXXXXX) || { unset AUTHLAB_DOCKER_ID; return 1; }
  cluster=ckad-authlab-$(printf %s "${dir##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  if grep -qx -- "$cluster" <<<"$clusters"; then
    rmdir -- "${dir:?run Setup first}" 2>/dev/null || true
    unset AUTHLAB_DOCKER_ID
    echo "A kind cluster named '$cluster' already exists; run authlab_setup again for a fresh name." >&2
    return 1
  fi
  AUTHLAB_DIR=$dir
  AUTHLAB_CLUSTER=$cluster
  if ! { [[ ${AUTHLAB_DIR:-} =~ ^/tmp/ckad-authlab\.[A-Za-z0-9]{8}$ && -d $AUTHLAB_DIR && -n ${AUTHLAB_DOCKER_ID:-} ]] && printf '%s\n' "$AUTHLAB_DOCKER_ID" > "$AUTHLAB_DIR/docker-id" && [[ -s $AUTHLAB_DIR/docker-id ]]; }; then
    rm -f -- "${AUTHLAB_DIR:?run Setup first}/docker-id" 2>/dev/null || true
    rmdir -- "${AUTHLAB_DIR:?run Setup first}" 2>/dev/null || true
    unset AUTHLAB_DIR AUTHLAB_CLUSTER AUTHLAB_DOCKER_ID
    echo 'Could not record Docker daemon ID; free disk space or check permissions and run authlab_setup again.' >&2
    return 1
  fi
  printf 'AUTHLAB_DIR=%s\nAUTHLAB_CLUSTER=%s\nAUTHLAB_DOCKER_ID=%s\n' "$AUTHLAB_DIR" "$AUTHLAB_CLUSTER" "$AUTHLAB_DOCKER_ID"
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "${AUTHLAB_CLUSTER:?run Setup first}" --kubeconfig "${AUTHLAB_DIR:?run Setup first}/kubeconfig" --wait 120s --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 || return 1
  AUTHLAB_CREATED_CLUSTER=$AUTHLAB_CLUSTER
  _authk_raw wait --for=condition=Ready nodes --all --timeout=120s &&
    _authk_raw create namespace auth-lab &&
    _authk_raw wait --for=create serviceaccount/default -n auth-lab --timeout=60s --request-timeout=5s &&
    _authk_raw version | grep -Fq 'Server Version: v1.37.0' &&
    AUTHLAB_READY=true &&
    echo "Setup ready: cluster=$AUTHLAB_CLUSTER dir=$AUTHLAB_DIR namespace=auth-lab"
}
authlab_setup
```

**Expected output:** `AUTHLAB_DIR=/tmp/ckad-authlab.<8 chars>`, `AUTHLAB_CLUSTER=ckad-authlab-<suffix>`, `AUTHLAB_DOCKER_ID=...`, `kind` startup lines, `node/<cluster>-control-plane condition met`, `namespace/auth-lab created`, `serviceaccount/default condition met`, and `Setup ready: cluster=...`. Keep the three printed assignments for Cleanup.

**If Setup fails:**
- **Before cluster creation** (missing tool, wrong `kubectl` minor, Docker stopped, or failed `docker-id` write): fix the error and run `authlab_setup` again; no directory or lab state was left behind.
- **During `kind create cluster`:** check Docker, then run `authlab_reset_setup`. If the cluster was never created, `authlab_reset_setup` removes the empty run directory so you can run `authlab_setup` again. If `authlab_reset_setup` reports the cluster exists, run `AUTHLAB_CREATED_CLUSTER=$AUTHLAB_CLUSTER` and run the [Cleanup](#cleanup) block; because Cleanup unsets `authlab_setup` and the other helper functions, re-run the entire Setup block to start fresh.
- **After `kind create cluster` succeeded** (node wait, namespace wait, or version check failed): `AUTHLAB_CREATED_CLUSTER` is already set and `AUTHLAB_READY` is unset, so `authk` refuses tasks; run the [Cleanup](#cleanup) block and then re-run the entire Setup block.
- **If Setup was interrupted before `kind create cluster` and left a directory with a missing or empty `docker-id`:** confirm `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` does not list `$AUTHLAB_CLUSTER`, inspect `$AUTHLAB_DIR` and move out any files you want to keep, remove only the empty `$AUTHLAB_DIR`, run `unset AUTHLAB_DIR AUTHLAB_CLUSTER AUTHLAB_DOCKER_ID AUTHLAB_READY`, and run `authlab_setup` again (never delete any cluster).

---

### Task 1: Verify Your Identity and Build Least-Privilege App RBAC

**Goal:**
1. Confirm your own cluster identity with `authk auth whoami`.
2. In namespace `auth-lab`, create ServiceAccount `app-reader`, Role `config-and-pod-reader`, and RoleBinding `app-reader-binding` binding `config-and-pod-reader` to `auth-lab:app-reader`.
3. Configure `config-and-pod-reader` with two least-privilege rules in core API group `""`:
   - `get`, `list`, and `watch` on `pods` and `configmaps`
   - `get` only on `pods/log` (no `list`, no `watch`, no `secrets`, no `pods/exec`, no write verbs)
4. Inspect `app-reader`'s resolved identity and default groups with `authk auth whoami --as=system:serviceaccount:auth-lab:app-reader`, then verify positive and negative permissions with `authk auth can-i`.

<details>
<summary>Hint</summary>

Apply `ServiceAccount/app-reader`, `Role/config-and-pod-reader` (two separate entries under `rules:` so `pods/log` gets only `["get"]`), and `RoleBinding/app-reader-binding` declaratively with `authk apply -f -` (or generate starter YAML with `authk create ... --dry-run=client -o yaml | authk apply -f -` so rerunning after a transient error stays idempotent).

</details>

<details>
<summary>Solution</summary>

```bash
authk auth whoami &&
  authk apply -f - <<'EOF' &&
apiVersion: v1
kind: ServiceAccount
metadata:
  name: app-reader
  namespace: auth-lab
---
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
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: app-reader-binding
  namespace: auth-lab
subjects:
- kind: ServiceAccount
  name: app-reader
  namespace: auth-lab
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: Role
  name: config-and-pod-reader
EOF
  authk auth whoami --as=system:serviceaccount:auth-lab:app-reader &&
  authk auth can-i list pods --as=system:serviceaccount:auth-lab:app-reader -n auth-lab &&
  authk auth can-i list configmaps --as=system:serviceaccount:auth-lab:app-reader -n auth-lab &&
  authk auth can-i get pods --subresource=log --as=system:serviceaccount:auth-lab:app-reader -n auth-lab &&
  authlab_must_fail no authk auth can-i list pods --subresource=log --as=system:serviceaccount:auth-lab:app-reader -n auth-lab &&
  authlab_must_fail no authk auth can-i create pods --subresource=exec --as=system:serviceaccount:auth-lab:app-reader -n auth-lab &&
  authlab_must_fail no authk auth can-i get secrets --as=system:serviceaccount:auth-lab:app-reader -n auth-lab &&
  authlab_must_fail no authk auth can-i list pods --as=system:serviceaccount:auth-lab:app-reader -n default
```

</details>

**Check Task 1:**

```bash
authk get sa/app-reader role/config-and-pod-reader rolebinding/app-reader-binding -n auth-lab -o jsonpath='{range .items[*]}{.kind}/{.metadata.name}: rules={.rules} roleRef={.roleRef.kind}/{.roleRef.name} subjects={.subjects}{"\n"}{end}'
authk auth whoami --as=system:serviceaccount:auth-lab:app-reader
( for q in "-n auth-lab get pods" "-n auth-lab list pods" "-n auth-lab watch pods" "-n auth-lab get configmaps" "-n auth-lab list configmaps" "-n auth-lab watch configmaps" "-n auth-lab get pods --subresource=log" "-n auth-lab list pods --subresource=log" "-n auth-lab watch pods --subresource=log" "-n auth-lab create pods --subresource=exec" "-n auth-lab create pods" "-n auth-lab update configmaps" "-n auth-lab get secrets" "-n auth-lab delete pods" "-n default list pods"; do res=$(authk auth can-i --as=system:serviceaccount:auth-lab:app-reader $q) || [[ $res == no ]] || exit 1; printf '%-42s %s\n' "$q" "$res"; done )
```

**Expected output:** `ServiceAccount/app-reader`, `Role/config-and-pod-reader` with exact rules (`pods`, `configmaps` -> `get,list,watch`; `pods/log` -> `get`), and `RoleBinding/app-reader-binding` with `roleRef=Role/config-and-pod-reader` and only `ServiceAccount` `app-reader` in `auth-lab` (an omitted `namespace` on a `ServiceAccount` subject inside a namespaced `RoleBinding` resolves to `auth-lab`); `whoami` shows `system:serviceaccount:auth-lab:app-reader` and group `system:serviceaccounts:auth-lab`; the first 7 `can-i` probes print `yes` and the last 8 print `no`. If any object is missing, `rules` or `subjects` contain extra or missing entries, or any `can-i` answer differs, Task 1 is incomplete.

---

### Task 2: Scope a `ClusterRole` to One Namespace and Observe `roleRef` Immutability

**Goal:**
1. Create cluster-scoped ClusterRole `deploy-viewer` granting only `get` and `list` on `deployments.apps`.
2. Bind `deploy-viewer` to `auth-lab:app-reader` **only inside `auth-lab`** using RoleBinding `deploy-viewer-auth-lab` (never a `ClusterRoleBinding`, and binding only `app-reader`, not a group).
3. Confirm that `app-reader` can get and list Deployments in `auth-lab` (`yes`), cannot patch or delete them in `auth-lab` (`no`), and cannot list them in `default` (`no`).
4. Prove that `roleRef` is immutable by attempting to patch `roleRef.name` on `deploy-viewer-auth-lab` and observing the API validation error (`field is immutable`).

<details>
<summary>Hint</summary>

Apply `ClusterRole/deploy-viewer` and `RoleBinding/deploy-viewer-auth-lab` declaratively with `authk apply -f -` (or pipe `authk create clusterrole ... --dry-run=client -o yaml | authk apply -f -` so rerunning stays idempotent). Test immutability with `authlab_must_fail 'field is immutable' authk patch rolebinding deploy-viewer-auth-lab -n auth-lab --type=merge -p '{"roleRef":{"name":"config-and-pod-reader"}}'`.

</details>

<details>
<summary>Solution</summary>

```bash
authk apply -f - <<'EOF' &&
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: deploy-viewer
rules:
- apiGroups: ["apps"]
  resources: ["deployments"]
  verbs: ["get", "list"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: deploy-viewer-auth-lab
  namespace: auth-lab
subjects:
- kind: ServiceAccount
  name: app-reader
  namespace: auth-lab
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: ClusterRole
  name: deploy-viewer
EOF
  authk auth can-i list deployments.apps --as=system:serviceaccount:auth-lab:app-reader -n auth-lab &&
  authlab_must_fail no authk auth can-i delete deployments.apps --as=system:serviceaccount:auth-lab:app-reader -n auth-lab &&
  authlab_must_fail no authk auth can-i list deployments.apps --as=system:serviceaccount:auth-lab:app-reader -n default &&
  authlab_must_fail 'field is immutable' \
    authk patch rolebinding deploy-viewer-auth-lab -n auth-lab --type=merge \
      -p '{"roleRef":{"name":"config-and-pod-reader"}}'
```

</details>

**Check Task 2:**

```bash
authk get clusterrole/deploy-viewer -o jsonpath='ClusterRole/{.metadata.name}: rules={.rules}{"\n"}' && authk get rolebinding/deploy-viewer-auth-lab -n auth-lab -o jsonpath='RoleBinding/{.metadata.name}: roleRef={.roleRef.kind}/{.roleRef.name} subjects={.subjects}{"\n"}' && authk get clusterrolebinding -o jsonpath='ClusterRoleBindings-for-deploy-viewer=[{range .items[?(@.roleRef.name=="deploy-viewer")]}{.metadata.name} {end}]{"\n"}'
( for q in "-n auth-lab get deployments.apps" "-n auth-lab list deployments.apps" "-n auth-lab patch deployments.apps" "-n auth-lab delete deployments.apps" "-n default list deployments.apps"; do res=$(authk auth can-i --as=system:serviceaccount:auth-lab:app-reader $q) || [[ $res == no ]] || exit 1; printf '%-35s %s\n' "$q" "$res"; done )
authlab_must_fail 'field is immutable' authk patch rolebinding deploy-viewer-auth-lab -n auth-lab --type=merge -p '{"roleRef":{"name":"config-and-pod-reader"}}'
```

**Expected output:** `ClusterRole/deploy-viewer` has only `apiGroups: ["apps"]`, `resources: ["deployments"]`, `verbs: ["get","list"]`; `RoleBinding/deploy-viewer-auth-lab` has `roleRef=ClusterRole/deploy-viewer` and only `ServiceAccount` `app-reader` in `auth-lab`; `ClusterRoleBindings-for-deploy-viewer=[]`; the first two `can-i` probes print `yes` and the last three print `no`; and the `roleRef` patch prints `Failed as expected: ... field is immutable`. If `deploy-viewer` includes extra verbs, any `ClusterRoleBinding` binds it, `subjects` includes a group or wrong account, any `can-i` answer differs, or the patch succeeds, Task 2 is incomplete.

---

### Task 3: Enforce PSA `restricted:v1.37` and Diagnose a Blocked Deployment

**Goal:**
1. Preview with `--dry-run=server`, then apply these labels to namespace `auth-lab`:
   - `pod-security.kubernetes.io/enforce=restricted`
   - `pod-security.kubernetes.io/enforce-version=v1.37`
   - `pod-security.kubernetes.io/warn=restricted`
   - `pod-security.kubernetes.io/warn-version=v1.37`
2. Apply a 1-replica Deployment named `web-check` in `auth-lab` (label `app: web-check`, `serviceAccountName: app-reader`, digest-pinned `busybox:1.37.0`, command `["sh", "-c", "sleep 3600"]`) **without** `restricted` `securityContext` fields.
3. Observe that `authk apply` succeeds with a `Warning: would violate PodSecurity "restricted:v1.37"` message, zero Pods are created by the current controller-owned ReplicaSet (`DESIRED` `1`, `CURRENT` `0`), and that ReplicaSet records a `FailedCreate` event quoting `violates PodSecurity "restricted:v1.37"`.

<details>
<summary>Hint</summary>

Label `auth-lab` with `authk label --dry-run=server --overwrite namespace auth-lab ...`, then repeat without `--dry-run=server`. After applying `deploy/web-check`, wait until the Deployment controller creates the ReplicaSet and inspect `authk describe rs -l app=web-check -n auth-lab` or `authk get events -n auth-lab --field-selector reason=FailedCreate`.

</details>

<details>
<summary>Solution</summary>

```bash
authk label --dry-run=server --overwrite namespace auth-lab \
  pod-security.kubernetes.io/enforce=restricted \
  pod-security.kubernetes.io/enforce-version=v1.37 \
  pod-security.kubernetes.io/warn=restricted \
  pod-security.kubernetes.io/warn-version=v1.37 &&
  authk label --overwrite namespace auth-lab \
    pod-security.kubernetes.io/enforce=restricted \
    pod-security.kubernetes.io/enforce-version=v1.37 \
    pod-security.kubernetes.io/warn=restricted \
    pod-security.kubernetes.io/warn-version=v1.37 &&
  authk apply --request-timeout=10s -f - <<'EOF' &&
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
      terminationGracePeriodSeconds: 5
      containers:
      - name: app
        image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
        command: ["sh", "-c", "sleep 3600"]
EOF
  (
    deadline=$((SECONDS + 60))
    while (( SECONDS < deadline )); do
      dep_meta=$(authk get deploy web-check -n auth-lab --request-timeout=10s \
        -o jsonpath='{.metadata.uid}|{.metadata.generation}|{.status.observedGeneration}|{.metadata.annotations.deployment\.kubernetes\.io/revision}' 2>/dev/null) || dep_meta=""
      IFS='|' read -r dep_uid dep_gen dep_obs dep_rev <<<"$dep_meta"
      if [[ -n $dep_uid && -n $dep_gen && $dep_gen == "$dep_obs" && -n $dep_rev ]]; then
        rs_lines=$(authk get rs -l app=web-check -n auth-lab --request-timeout=10s \
          -o jsonpath='{range .items[*]}{.metadata.name}|{.metadata.uid}|{.metadata.annotations.deployment\.kubernetes\.io/revision}|{.metadata.ownerReferences[?(@.controller==true)].uid}{"\n"}{end}' 2>/dev/null) || rs_lines=""
        while IFS='|' read -r rs_name rs_uid rs_rev rs_owner; do
          if [[ -n $rs_uid && $rs_owner == "$dep_uid" && $rs_rev == "$dep_rev" ]]; then
            ev_msg=$(authk get events -n auth-lab --request-timeout=10s \
              --field-selector "involvedObject.uid=${rs_uid},reason=FailedCreate" \
              -o jsonpath='{range .items[*]}{.message}{"\n"}{end}' 2>/dev/null) || ev_msg=""
            if grep -Fq 'violates PodSecurity "restricted:v1.37"' <<<"$ev_msg"; then
              authk get deploy,rs,pods -n auth-lab --request-timeout=10s &&
                authk describe rs "$rs_name" -n auth-lab --request-timeout=10s
              exit 0
            fi
          fi
        done <<<"$rs_lines"
      fi
      sleep 2
    done
    echo 'Timed out waiting for web-check ReplicaSet FailedCreate PSA denial event' >&2
    exit 1
  )
```

</details>

**Check Task 3:**

```bash
authk get ns auth-lab -o jsonpath='enforce={.metadata.labels.pod-security\.kubernetes\.io/enforce}:{.metadata.labels.pod-security\.kubernetes\.io/enforce-version} warn={.metadata.labels.pod-security\.kubernetes\.io/warn}:{.metadata.labels.pod-security\.kubernetes\.io/warn-version}{"\n"}'
authk get deploy web-check -n auth-lab -o jsonpath='desired={.spec.replicas} gen={.metadata.generation} observed={.status.observedGeneration} ready={.status.readyReplicas} rev={.metadata.annotations.deployment\.kubernetes\.io/revision}{"\n"}'
authk get rs -l app=web-check -n auth-lab -o custom-columns='RS:.metadata.name,REV:.metadata.annotations.deployment\.kubernetes\.io/revision,DESIRED:.spec.replicas,CURRENT:.status.replicas' && authk get events -n auth-lab --field-selector reason=FailedCreate -o custom-columns='OBJECT:.involvedObject.name,REASON:.reason,MESSAGE:.message'
```

**Expected output:** `enforce=restricted:v1.37 warn=restricted:v1.37`; `desired=1` with `observed` equal to `gen`, empty `ready`, and a revision number (`rev=1` on a fresh Deployment); the ReplicaSet row matching `rev` shows `DESIRED` `1` and `CURRENT` `0`; and the `FailedCreate` event table lists that same `RS` name with `violates PodSecurity "restricted:v1.37"`. If the namespace labels are not `restricted:v1.37`, `desired` is not `1`, `observed` lags `gen`, the current revision's ReplicaSet has `CURRENT` greater than `0`, or no `FailedCreate` event quotes `violates PodSecurity "restricted:v1.37"` for that ReplicaSet, Task 3 is incomplete.

---

### Task 4: Remediate the Deployment to Pass `restricted` and Start Non-Root

**Goal:**
1. Keep `pod-security.kubernetes.io/enforce=restricted` and `enforce-version=v1.37` on namespace `auth-lab`.
2. Update `deployment/web-check` in `auth-lab` so its Pod template satisfies `restricted:v1.37` and starts cleanly as a non-root user:
   - Pod `securityContext`: `runAsNonRoot: true`, non-zero `runAsUser` (for example `1000`), and `seccompProfile.type: RuntimeDefault`
   - Container `securityContext`: `allowPrivilegeEscalation: false` and `capabilities.drop: ["ALL"]`
   - Keep `serviceAccountName: app-reader` and the digest-pinned `busybox:1.37.0` image.
3. Wait for `deployment/web-check` to roll out `1/1` Ready and confirm `id -u` inside the running container reports a non-zero UID.

<details>
<summary>Hint</summary>

Apply the updated Deployment manifest with Pod-level `runAsNonRoot: true`, `runAsUser: 1000`, and `seccompProfile.type: RuntimeDefault`, plus container-level `allowPrivilegeEscalation: false` and `capabilities.drop: ["ALL"]`. Wait with `authk rollout status deploy/web-check -n auth-lab --timeout=180s`.

</details>

<details>
<summary>Solution</summary>

```bash
authk apply -f - <<'EOF' &&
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
      terminationGracePeriodSeconds: 5
      securityContext:
        runAsNonRoot: true
        runAsUser: 1000
        seccompProfile:
          type: RuntimeDefault
      containers:
      - name: app
        image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
        command: ["sh", "-c", "sleep 3600"]
        securityContext:
          allowPrivilegeEscalation: false
          capabilities:
            drop: ["ALL"]
EOF
  authk rollout status deploy/web-check -n auth-lab --timeout=180s &&
  authk get pods -l app=web-check -n auth-lab &&
  authk exec deploy/web-check -n auth-lab -- id -u
```

</details>

**Check Task 4:**

```bash
authk get ns auth-lab -o jsonpath='enforce={.metadata.labels.pod-security\.kubernetes\.io/enforce}:{.metadata.labels.pod-security\.kubernetes\.io/enforce-version}{"\n"}' && authk get deploy web-check -n auth-lab -o jsonpath='ready={.status.readyReplicas}/{.spec.replicas} sa={.spec.template.spec.serviceAccountName} runAsNonRoot={.spec.template.spec.securityContext.runAsNonRoot} seccomp={.spec.template.spec.securityContext.seccompProfile.type} ape={.spec.template.spec.containers[0].securityContext.allowPrivilegeEscalation} drop={.spec.template.spec.containers[0].securityContext.capabilities.drop} image={.spec.template.spec.containers[0].image}{"\n"}'
authk get pods -l app=web-check -n auth-lab -o custom-columns='NAME:.metadata.name,PHASE:.status.phase,READY:.status.conditions[?(@.type=="Ready")].status,UID:.spec.securityContext.runAsUser'
authk exec deploy/web-check -n auth-lab -- id -u
```

**Expected output:** `enforce=restricted:v1.37`; `ready=1/1 sa=app-reader runAsNonRoot=true seccomp=RuntimeDefault ape=false drop=["ALL"] image=busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec`; one `Running` Pod with `READY` `True` and a non-zero `UID` (`1000` in the Solution); and `id -u` prints that non-zero UID (`1000`). If `auth-lab` does not enforce `restricted:v1.37`, `runAsNonRoot`, `seccomp=RuntimeDefault`, `ape=false`, `drop=["ALL"]`, or the pinned image digest is missing or different, the Pod is not `Running`/`Ready`, or `id -u` prints `0`, Task 4 is incomplete.

---

### Task 5: Enforce a `ValidatingAdmissionPolicy` on Direct Deployment Writes

**Goal:**
1. Label namespace `auth-lab` with `environment=staging`.
2. Create `ValidatingAdmissionPolicy` `max-three-replicas.example.com` (`failurePolicy: Fail`, matching `apps/v1` `deployments` on `CREATE` and `UPDATE`) with CEL rule `object.spec.replicas <= 3` and message `Direct Deployment writes in staging may not exceed 3 replicas.`.
3. Create `ValidatingAdmissionPolicyBinding` `max-three-replicas-staging.example.com` referencing `max-three-replicas.example.com` with `validationActions: [Deny]` scoped via `namespaceSelector` to `environment: staging`.
4. Poll with `--dry-run=server` until the API server actively denies a 4-replica merge patch on `deploy/web-check` with that exact message, confirm the live 4-replica merge patch is denied, and then patch `deploy/web-check` to `2` replicas and wait for `2/2` Ready.

<details>
<summary>Hint</summary>

Label `auth-lab` with `authk label namespace auth-lab environment=staging --overwrite`. After applying the `ValidatingAdmissionPolicy` and `ValidatingAdmissionPolicyBinding`, poll `authk patch deploy/web-check -n auth-lab --dry-run=server --type=merge -p '{"spec":{"replicas":4}}'` until it returns the policy denial before running the live 4-replica and 2-replica patches. Remember that `kubectl scale` targets `deployments/scale` rather than `deployments`, so use `authk patch` here.

</details>

<details>
<summary>Solution</summary>

```bash
authk label namespace auth-lab environment=staging --overwrite &&
  authk apply -f - <<'EOF' &&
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
  (
    expected="ValidatingAdmissionPolicy 'max-three-replicas.example.com' with binding 'max-three-replicas-staging.example.com' denied request: Direct Deployment writes in staging may not exceed 3 replicas."
    deadline=$((SECONDS + 60))
    while (( SECONDS < deadline )); do
      rc=0
      out=$(authk patch deploy/web-check -n auth-lab \
        --dry-run=server --request-timeout=10s --type=merge \
        -p '{"spec":{"replicas":4}}' 2>&1) || rc=$?
      if (( rc != 0 )) && grep -Fq "$expected" <<<"$out"; then
        printf '%s\n' "$out"
        exit 0
      fi
      sleep 2
    done
    echo 'Timed out waiting for ValidatingAdmissionPolicy to deny the dry-run 4-replica patch' >&2
    exit 1
  ) &&
  authlab_must_fail "ValidatingAdmissionPolicy 'max-three-replicas.example.com' with binding 'max-three-replicas-staging.example.com' denied request: Direct Deployment writes in staging may not exceed 3 replicas." \
    authk patch deploy/web-check -n auth-lab --request-timeout=10s --type=merge -p '{"spec":{"replicas":4}}' &&
  authk patch deploy/web-check -n auth-lab --request-timeout=10s --type=merge -p '{"spec":{"replicas":2}}' &&
  authk rollout status deploy/web-check -n auth-lab --timeout=180s &&
  authk get deploy web-check -n auth-lab
```

</details>

**Check Task 5:**

```bash
authk get ns auth-lab -o jsonpath='environment={.metadata.labels.environment}{"\n"}' && authk get validatingadmissionpolicy max-three-replicas.example.com -o jsonpath='failurePolicy={.spec.failurePolicy} ops={.spec.matchConstraints.resourceRules[0].operations} res={.spec.matchConstraints.resourceRules[0].resources} expr={.spec.validations[0].expression}{"\n"}' && authk get validatingadmissionpolicybinding max-three-replicas-staging.example.com -o jsonpath='policy={.spec.policyName} actions={.spec.validationActions} nsSel={.spec.matchResources.namespaceSelector.matchLabels}{"\n"}'
authk patch deploy/web-check -n auth-lab --dry-run=server --request-timeout=10s --type=merge -p '{"spec":{"replicas":3}}' -o jsonpath='dry-run-3-allowed: replicas={.spec.replicas}{"\n"}' && authk get deploy web-check -n auth-lab -o jsonpath='live: spec={.spec.replicas} ready={.status.readyReplicas}{"\n"}'
authlab_must_fail "ValidatingAdmissionPolicy 'max-three-replicas.example.com' with binding 'max-three-replicas-staging.example.com' denied request: Direct Deployment writes in staging may not exceed 3 replicas." authk patch deploy/web-check -n auth-lab --dry-run=server --request-timeout=10s --type=merge -p '{"spec":{"replicas":4}}' && authlab_must_fail "ValidatingAdmissionPolicy 'max-three-replicas.example.com' with binding 'max-three-replicas-staging.example.com' denied request: Direct Deployment writes in staging may not exceed 3 replicas." authk create deployment dry-check --image=busybox:1.37.0 --replicas=4 -n auth-lab --dry-run=server --request-timeout=10s
```

**Expected output:** `environment=staging`, `failurePolicy=Fail ops=["CREATE","UPDATE"] res=["deployments"] expr=object.spec.replicas <= 3`, `policy=max-three-replicas.example.com actions=["Deny"] nsSel={"environment":"staging"}`, `dry-run-3-allowed: replicas=3`, `live: spec=2 ready=2`, and two `Failed as expected:` lines quoting `ValidatingAdmissionPolicy 'max-three-replicas.example.com' with binding 'max-three-replicas-staging.example.com' denied request: Direct Deployment writes in staging may not exceed 3 replicas.` (for both the 4-replica `UPDATE` patch and the 4-replica `CREATE` dry-run). If `validationActions` does not include `Deny`, `matchConstraints` omits `CREATE`, the 3-replica dry-run is denied, either 4-replica dry-run succeeds, or `web-check` is not running `2/2`, Task 5 is incomplete.

---

### Cleanup

Remove only what Setup created: this run's disposable `kind` cluster (which deletes all namespaced and cluster-scoped objects created inside it) and this run's private directory. When copied alone into a new terminal, Cleanup refuses immediately and touches nothing. Before deleting the cluster, it verifies `AUTHLAB_CREATED_CLUSTER` (which Setup sets only after `kind create cluster` succeeds), checks the `/tmp/ckad-authlab.<8 chars>` pattern, derives the cluster name from that suffix, refuses if `AUTHLAB_CREATED_CLUSTER` or `AUTHLAB_CLUSTER` differs, confirms `docker` resolves to the executable on `PATH`, and verifies that Docker still answers from the daemon ID Setup wrote to `"$AUTHLAB_DIR/docker-id"`. After confirming `kind get clusters` no longer lists the cluster, it recursively deletes `$AUTHLAB_DIR/cache` (`kubectl`'s discovery cache—do not save personal files inside `cache`) and removes `kubeconfig` and `kubeconfig.lock`, then preserves any other unexpected files inside `$AUTHLAB_DIR`.

```bash
authlab_cleanup() {
  local clusters cluster daemon recorded extra
  [[ -n ${AUTHLAB_CREATED_CLUSTER:-} && ${AUTHLAB_DIR:-} =~ ^/tmp/ckad-authlab\.[A-Za-z0-9]{8}$ && -d $AUTHLAB_DIR && -n ${AUTHLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2
    return 1
  }
  cluster=ckad-authlab-$(printf %s "${AUTHLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  if [[ $AUTHLAB_CREATED_CLUSTER != "$cluster" || ( -n ${AUTHLAB_CLUSTER:-} && $AUTHLAB_CLUSTER != "$cluster" ) ]]; then
    echo "AUTHLAB_CREATED_CLUSTER '$AUTHLAB_CREATED_CLUSTER' does not belong to $AUTHLAB_DIR (expected '$cluster'); nothing removed." >&2
    return 1
  fi
  if ! recorded=$(<"$AUTHLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$AUTHLAB_DOCKER_ID" ]]; then
    echo "The daemon record $AUTHLAB_DIR/docker-id is missing or differs from AUTHLAB_DOCKER_ID; nothing removed." >&2
    return 1
  fi
  if [[ $(type -t docker 2>/dev/null) != file ]]; then
    echo 'docker is shadowed by a shell alias or function; unset it so Cleanup and kind use the same docker executable.' >&2
    return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run authlab_cleanup again." >&2
    return 1
  fi
  [[ ${AUTHLAB_CREATED_CLUSTER:-} == "ckad-authlab-$(printf %s "${AUTHLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" && ${AUTHLAB_DIR:-} =~ ^/tmp/ckad-authlab\.[A-Za-z0-9]{8}$ && -f $AUTHLAB_DIR/docker-id && $(<"$AUTHLAB_DIR/docker-id") == "${AUTHLAB_DOCKER_ID:-}" && $(type -t docker 2>/dev/null) == file && $(docker info --format '{{.ID}}' 2>/dev/null) == "${AUTHLAB_DOCKER_ID:-}" ]] && KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "${AUTHLAB_CREATED_CLUSTER:?this lesson created no cluster}" --kubeconfig "${AUTHLAB_DIR:?run Setup first}/kubeconfig" || return 1
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $AUTHLAB_DIR until deletion of $cluster is confirmed." >&2
    return 1
  fi
  if grep -qx -- "$cluster" <<<"$clusters"; then
    echo "kind still lists $cluster; run authlab_cleanup again." >&2
    return 1
  fi
  [[ ${AUTHLAB_DIR:-} =~ ^/tmp/ckad-authlab\.[A-Za-z0-9]{8}$ && -d $AUTHLAB_DIR ]] && rm -rf -- "${AUTHLAB_DIR:?run Setup first}/cache" || return 1
  [[ ${AUTHLAB_DIR:-} =~ ^/tmp/ckad-authlab\.[A-Za-z0-9]{8}$ && -d $AUTHLAB_DIR ]] && rm -f -- "${AUTHLAB_DIR:?run Setup first}/kubeconfig" "${AUTHLAB_DIR:?run Setup first}/kubeconfig.lock" || return 1
  if ! extra=$(find "${AUTHLAB_DIR:?run Setup first}" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
    echo "Cluster is gone, but $AUTHLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2
    return 1
  fi
  if ! { [[ ${AUTHLAB_DIR:-} =~ ^/tmp/ckad-authlab\.[A-Za-z0-9]{8}$ && -d $AUTHLAB_DIR ]] && rm -f -- "${AUTHLAB_DIR:?run Setup first}/docker-id" && rmdir -- "${AUTHLAB_DIR:?run Setup first}"; }; then
    printf '%s\n' "$recorded" > "${AUTHLAB_DIR:?run Setup first}/docker-id"
    return 1
  fi
  echo "Removed kind cluster $cluster and $AUTHLAB_DIR."
  unset AUTHLAB_CREATED_CLUSTER AUTHLAB_READY AUTHLAB_CLUSTER AUTHLAB_DIR AUTHLAB_DOCKER_ID
  unset -f _authk_raw authk authlab_must_fail authlab_reset_setup authlab_setup
}
if ! authlab_cleanup; then
  echo "authlab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
  false
fi
```

**Expected output:** `Deleting cluster "ckad-authlab-..."` followed by `Removed kind cluster ckad-authlab-<suffix> and /tmp/ckad-authlab.<suffix>.`

**Recovery notes:**
- Running Cleanup again after a partial failure is safe: `kind delete cluster` treats an already-deleted cluster as gone, and Cleanup still checks `kind get clusters` before removing files.
- If Cleanup reports extra files in `$AUTHLAB_DIR`, move your files out and run the Cleanup block again.
- If `kind` reports `failed to update kubeconfig`, remove the corrupt kubeconfig and lock with `rm -f -- "${AUTHLAB_DIR:?set AUTHLAB_DIR first}/kubeconfig" "${AUTHLAB_DIR:?set AUTHLAB_DIR first}/kubeconfig.lock"` and run the Cleanup block again.
- If Docker switched contexts or `DOCKER_HOST`, switch back so `docker info --format '{{.ID}}'` matches the recorded ID and run Cleanup again.
- If you lose the Bash session, recover in a new shell using the `AUTHLAB_DIR=...` line Setup printed (or list `/tmp/ckad-authlab.*` and confirm the directory is yours). Set `AUTHLAB_DIR` to that path, read Setup's daemon record with `[[ ${AUTHLAB_DIR:-} =~ ^/tmp/ckad-authlab\.[A-Za-z0-9]{8}$ && -f $AUTHLAB_DIR/docker-id ]] && AUTHLAB_DOCKER_ID=$(<"$AUTHLAB_DIR/docker-id")` (never from whatever daemon Docker selects now; skip any directory without `docker-id`), set `AUTHLAB_CREATED_CLUSTER=ckad-authlab-$(printf %s "${AUTHLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')`, and run the Cleanup block above. Do this only for a run directory you know this exercise created.

---

## Learner check

> Unlike Authentication and Authorization, Admission Control runs only on write and `CONNECT` requests—never on `get`, `list`, or `watch`—and any single denying controller aborts the request before `etcd` persistence (for live writes) or before serving the connection (for `CONNECT`).

Before moving on, trace what happens when a developer submits a standard host-user-namespace Deployment (`hostUsers` omitted) in a namespace with `pod-security.kubernetes.io/enforce=restricted` and a `ValidatingAdmissionPolicy` requiring an `owner` label on Deployments. Explain which gate runs first, why a missing `owner` label fails immediately on `kubectl apply` whereas a missing `runAsNonRoot: true` only stops the ReplicaSet from creating Pods, and why neither policy affects `kubectl get deployments`.

---

## Sources

- [Kubernetes v1.37: Controlling Access to the Kubernetes API](https://v1-37.docs.kubernetes.io/docs/concepts/security/controlling-access/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Authenticating](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/authentication/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: User Impersonation](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/user-impersonation/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Managing Service Accounts](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Authorization](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/authorization/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Using RBAC Authorization](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/rbac/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Feature Gates (`AuthorizePodWebsocketUpgradeCreatePermission`, `ConstrainedImpersonation`, `MutatingAdmissionPolicy`, `UserNamespacesSupport`, `ImageVolume`)](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Admission Control in Kubernetes](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/admission-controllers/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Dynamic Admission Control](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Pod Security Admission](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-admission/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Pod Security Standards](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Enforce Pod Security Standards with Namespace Labels](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/enforce-standards-namespace-labels/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: User Namespaces](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/user-namespaces/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Validating Admission Policy](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Mutating Admission Policy](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/mutating-admission-policy/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: API Concepts (Field Validation and Dry-run)](https://v1-37.docs.kubernetes.io/docs/reference/using-api/api-concepts/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Server-Side Apply (Access Control and Permissions)](https://v1-37.docs.kubernetes.io/docs/reference/using-api/server-side-apply/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Resource Quotas](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Limit Ranges](https://v1-37.docs.kubernetes.io/docs/concepts/policy/limit-range/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Version Skew Policy (`kubectl`)](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 API: `SelfSubjectReview v1`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/authentication-resources/self-subject-review-v1/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 API: `SelfSubjectRulesReview v1`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/authorization-resources/self-subject-rules-review-v1/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 API: `Role v1`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/authorization-resources/role-v1/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 API: `RoleBinding v1`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/authorization-resources/role-binding-v1/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 API: `Pod v1`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/workload-resources/pod-v1/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 API: `Deployment v1`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/workload-resources/deployment-v1/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 API: `ValidatingAdmissionPolicy v1`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/policy-resources/validating-admission-policy-v1/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 API: `ValidatingAdmissionPolicyBinding v1`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/policy-resources/validating-admission-policy-binding-v1/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 API: `MutatingAdmissionPolicy v1`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/policy-resources/mutating-admission-policy-v1/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 `kubectl`: `kubectl auth whoami`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_whoami/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 `kubectl`: `kubectl auth can-i`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_can-i/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 `kubectl`: Options (`--kubeconfig`, `--context`, `--cache-dir`)](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_options/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 `kubectl`: `kuberc` (`KUBERC=off`, `KUBECTL_KUBERC=false`)](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/kuberc/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: Authorization filter (`filters/authorization.go`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/filters/authorization.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: `ConnectResource` handler (`handlers/rest.go`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/handlers/rest.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: Pod streaming subresources `create` check (`pkg/registry/core/pod/rest/subresources.go`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/pod/rest/subresources.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: `DELETE` handler and admission callback (`handlers/delete.go`, `rest/delete.go`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/handlers/delete.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: `PATCH` admission mapping and SSA `create` authz (`handlers/patch.go`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/handlers/patch.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: `NamespaceLifecycle.Admit`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/admission/plugin/namespace/lifecycle/admission.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: `ServiceAccount` and `DefaultStorageClass` admission plugins](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/serviceaccount/admission.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: Impersonation filter and constrained modes (`impersonation.go`, `mode.go`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/filters/impersonation/impersonation.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: `kubectl auth can-i` and `kubectl create role` discovery (`cani.go`, `create_role.go`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/auth/cani.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: kubelet `verifyRunAsNonRoot` precedence](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/security_context_others.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: PSA policy evaluation, `restrictedVolumes`, and `runAsNonRoot` checks](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/pod-security-admission/admission/admission.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: `ValidatingAdmissionPolicy` message precedence and default `Invalid` reason](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/admission/plugin/policy/validating/validator.go) <!-- exam-version-literal: example 1.37 -->
- [kind Quick Start, cluster names, and kubeconfig](https://kind.sigs.k8s.io/docs/user/quick-start/)
- [kind v0.33.0 release notes (`kindest/node:v1.37.0`)](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)

## Next Module

[Part 4 Cumulative Quiz](../part4-cumulative-quiz/) - Test your mastery of environment, configuration, security, RBAC, and admission control topics.
