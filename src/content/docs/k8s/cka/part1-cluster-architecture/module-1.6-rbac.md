---
title: "Module 1.6: RBAC - Role-Based Access Control"
slug: k8s/cka/part1-cluster-architecture/module-1.6-rbac
sidebar:
  order: 7
lab:
  id: cka-1.6-rbac
  url: https://killercoda.com/kubedojo/scenario/cka-1.6-rbac
  duration: "45 min"
  difficulty: intermediate
  environment: kubernetes
revision_pending: false
---

> **Complexity**: `[MEDIUM]` - CKA competency "Manage role based access control (RBAC)" (Cluster Architecture, Installation and Configuration)
>
> **Time to Complete**: 60-75 minutes — an unmeasured planning estimate for the reading and the exercise; lab cluster creation is excluded.
>
> **Prerequisites**: Module 1.1 (Control Plane), understanding of namespaces
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Lesson checked against the Kubernetes 1.37 documentation, release notes and source on 2026-11-30; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

**Short on time?** Practice this module in 3–5 minute bite-size lessons with [Daily Dojo](/daily/#cka-module-1.6) (8 units, browser-only progress, no analytics).

---

## What You'll Be Able to Do

After completing this module, you will be able to:

- **Design** namespace and cluster RBAC scopes for least-privilege team access.
- **Implement** Roles, ClusterRoles, RoleBindings, ClusterRoleBindings, and ServiceAccount bindings with `kubectl`.
- **Diagnose** Forbidden authorization failures using `kubectl auth can-i`, `kubectl auth whoami`, impersonation, and binding inspection.
- **Evaluate** privilege escalation risks from wildcards, built-in roles, `bind`, `escalate`, `impersonate`, and Secrets access.
- **Compare** RBAC with Node and Webhook authorization modes for specialized security requirements.

---

## Why This Module Matters

Hypothetical scenario: a development platform hosts five product teams in one Kubernetes cluster, with each team isolated by namespace and each deployment pipeline running as its own ServiceAccount. One team asks for permission to restart pods, another asks for read-only access to production logs, and the monitoring stack asks to discover pods across every namespace. If the administrator grants `cluster-admin` because it is fast, the cluster works for the next hour, but every compromised workload and every leaked pipeline token now has a path toward production control.

RBAC is the mechanism that turns those informal requests into precise API permissions. Authentication only answers who made the request; authorization decides whether that identity may perform a verb such as `get`, `create`, or `delete` against a resource such as `pods`, `deployments`, `secrets`, or `rolebindings`. The Certified Kubernetes Administrator exam expects you to make that decision under time pressure, but the same skill matters more in production because RBAC mistakes are quiet until a user is blocked or an attacker is not.

This module teaches RBAC as an operational design tool rather than a pile of YAML. You will build the same four RBAC object kinds used in real clusters, bind them to users, groups, and ServiceAccounts, test the result with impersonation and with a real ServiceAccount token, and reason about built-in roles, aggregation, and escalation controls. The goal is not to memorize every permission string; the goal is to read a Forbidden error and know exactly which scope, subject, role reference, or verb could explain it.

The physical badge analogy is useful as long as you keep the scope clear. A Role or ClusterRole is the badge tier that says which rooms may be entered, while a RoleBinding or ClusterRoleBinding is the assignment that hands that badge tier to a person, group, or workload identity. Kubernetes adds one important twist: a reusable cluster-wide badge definition can be handed out only inside one namespace when a RoleBinding points at a ClusterRole.

## Authorization Pipeline: Who Decides?

Every Kubernetes API request enters the API server with a set of attributes: the authenticated user, optional groups, requested verb, API group, resource, namespace, resource name, and sometimes a non-resource URL such as `/metrics`. Authorization begins only after authentication has identified the caller, so RBAC is not a login system. It is the policy layer that answers whether an already identified subject can perform one requested action.

The API server can run several authorizers, and their order matters. The available modes are `Node`, `RBAC`, `Webhook`, `ABAC` (static, file-based policies that kubeadm clusters, including CKA exam clusters, do not enable), `AlwaysAllow`, and `AlwaysDeny`. Each authorizer returns allow, deny, or no opinion; the API server stops at the first definitive answer, and when every authorizer has no opinion the request is denied with HTTP 403 Forbidden. RBAC itself never returns deny: it either allows or has no opinion.

You configure that chain in exactly one of two ways. The traditional flag is `--authorization-mode`, an ordered, comma-separated list; kubeadm, and therefore kind and the exam clusters it builds, sets `--authorization-mode=Node,RBAC` on the API server unless you configure something else. The alternative is a structured configuration file passed with `--authorization-config`, which has been stable since Kubernetes 1.32 and is mutually exclusive with `--authorization-mode` and the `--authorization-webhook-*` flags: an API server given both refuses to start. If neither is set, the `kube-apiserver` flag default is `AlwaysAllow`, which is one more reason to read the real API server manifest instead of assuming. <!-- exam-version-literal: historical 1.32 -->

```yaml
# Passed to kube-apiserver as --authorization-config=<path>; never together with --authorization-mode
apiVersion: apiserver.config.k8s.io/v1
kind: AuthorizationConfiguration
authorizers:
  - type: Node
    name: node
  - type: RBAC
    name: rbac
```

The file lists the same authorizer types in order, and it adds what the flags cannot express: several webhooks in one chain, a per-webhook `failurePolicy` (`Deny` or `NoOpinion`), and CEL `matchConditions` that decide which requests a webhook sees at all. The API server reloads the file when it changes. A reload may reorder the Node and RBAC authorizers, but it must not add or remove them.

RBAC permissions are additive, which means there is no deny rule you can place in a Role to cancel a permission granted somewhere else. If Alice has one binding that grants `get` on pods and another binding that grants `delete` on pods, Alice has both powers. This additive model keeps evaluation predictable, but it also means least privilege must be designed by granting less, not by granting broadly and trying to subtract later.

Authorization is also separate from admission control. RBAC can decide that a user may create pods, but admission plugins still get a later chance to reject the pod because it violates Pod Security, quota, image policy, or another cluster rule. This distinction matters when you see an error after RBAC appears correct: Forbidden usually points at authorization, while validation or admission messages often point at a later control plane stage.

The dangerous configuration to remember is `AlwaysAllow,RBAC`. Because the first authorizer approves everything, RBAC never gets a useful chance to restrict anything, and the cluster behaves as if authorization were disabled; the Kubernetes documentation states that this chain has the same effect as `AlwaysAllow` alone. That detail appears simple, but it is a good exam trap because the flag still contains the word `RBAC`.

Node authorization is a special-purpose mode for kubelets, not a general substitute for RBAC. A kubelet credential must identify as `system:node:<nodeName>` and belong to the `system:nodes` group; the Node authorizer then allows the kubelet to read and write only the API objects needed for pods scheduled to that node. Kubelets may read only their own Node object and only pods bound to their node: that selector-aware check (`AuthorizeNodeWithSelectors`, which builds on `AuthorizeWithSelectors`) has been GA since Kubernetes 1.34, and the v1.37.0 source no longer defines either feature gate, so the behaviour is always on. In a hardened cluster, Node authorization is paired with the `NodeRestriction` admission plugin, which limits the writes a kubelet makes to its own Node object and its own bound pods. <!-- exam-version-literal: historical 1.34 1.37 -->

Webhook authorization delegates the decision to an external HTTP service. That can be useful when a cluster must integrate with a central policy engine or a corporate authorization service, but it also puts a synchronous dependency in the request path. If the webhook is slow, unavailable, or configured with the wrong failure behavior, ordinary API requests can become slow or fail even when the RBAC objects inside the cluster look correct.

Do not confuse Webhook authorization with validating or mutating admission webhooks. Authorization webhooks answer whether a request is allowed at all, before persistence and before admission changes the object. Admission webhooks evaluate the object after authorization has already allowed the operation, which means they are good for policy about object shape but not a replacement for correct RBAC on who may call the API.

**Pause and predict:** Consider an API server configured with the chained authorization modes `--authorization-mode=Node,RBAC,Webhook`. A kubelet request may be approved immediately by Node authorization before RBAC is evaluated, whereas an engineer requesting namespace resources usually passes through Node authorization to RBAC. What outcome do you expect if an incoming API request is evaluated across all three configured modules and every authorizer returns no opinion?

<details>
<summary>Check your prediction</summary>

The default outcome is deny. Kubernetes requires at least one authorizer in the configured chain to explicitly allow the request; if every authorizer abstains or returns no opinion, the API server rejects the call with an HTTP 403 Forbidden status code.

</details>

Analyzing authorizer evaluation order provides a systematic operational foundation for diagnosing access rejections across multi-tenant environments and complex control plane topologies.

When you troubleshoot authorization, separate the request path from the policy object. A Forbidden error on `kubectl get pods -n dev` might be caused by a missing RoleBinding, an incorrect subject, a Role in the wrong namespace, or an API group mismatch. A Forbidden error from a kubelet or aggregated API server might instead involve Node or Webhook authorization, so the first diagnostic question is always which identity and which authorizer are actually in play.

## RBAC Objects: Scope, Rules, and API Groups

The RBAC API has four object kinds, all in the `rbac.authorization.k8s.io` API group. Roles and ClusterRoles define permissions, while RoleBindings and ClusterRoleBindings attach those permissions to subjects. Most CKA tasks can be solved by correctly pairing those four objects with the requested namespace and the requested subject identity.

| Resource | Scope | Purpose |
|----------|-------|---------|
| **Role** | Namespace | Grants permissions within a namespace |
| **ClusterRole** | Cluster | Grants permissions cluster-wide |
| **RoleBinding** | Namespace | Binds Role/ClusterRole to subjects in a namespace |
| **ClusterRoleBinding** | Cluster | Binds ClusterRole to subjects cluster-wide |

A Role always belongs to one namespace, and every rule inside that Role is evaluated only for requests in that namespace. A ClusterRole is not namespaced, so it can describe permissions for cluster-scoped resources such as Nodes and PersistentVolumes, or it can define reusable permissions for namespaced resources such as pods and services. The subtle but powerful pattern is using a namespace RoleBinding that points to a ClusterRole, which reuses the ClusterRole's rule set while limiting the grant to the RoleBinding namespace.

```mermaid
flowchart LR
  subgraph Subjects ["Subject (Who?)"]
    U["User\nAlice"]
    SA["Service\nAccount"]
    G["Group"]
  end

  subgraph Roles ["Role (What permissions?)"]
    R["Role\nverbs:\n- get\n- list\n- create"]
  end

  subgraph Resources ["Resources (Which things?)"]
    P["pods"]
    S["services"]
    SEC["secrets"]
  end

  U -. "Bound\nvia\nBinding" .-> R
  R --> P
  R --> S
  R --> SEC
```

Think of a rule as a sentence with three mandatory nouns: API group, resource, and verb. The API group identifies the API family, the resource identifies the object collection or subresource, and the verb identifies the operation. If any part is wrong, the rule may look reasonable to a human while failing to match the actual request the API server is evaluating.

| Verb | Description |
|------|-------------|
| `get` | Read a single resource |
| `list` | List resources (get all) |
| `watch` | Watch for changes |
| `create` | Create new resources |
| `update` | Modify existing resources |
| `patch` | Partially modify resources |
| `delete` | Delete resources |
| `deletecollection` | Delete multiple resources |

The common read-only group is `get`, `list`, and `watch`, and you will see that combination constantly in viewer roles and monitoring roles. Read-write access usually adds `create`, `update`, `patch`, and `delete`, while full control uses `*` for all verbs. Wildcards are convenient in a lab, but in a shared cluster they also grant future verbs and future resources that did not exist when the role was written.

Kubernetes verbs are logical API operations, not always one-to-one shell commands. A command such as `kubectl logs` checks `get` on the `pods/log` subresource, while `kubectl scale` checks the `scale` subresource for a workload type. When a command fails unexpectedly, translate the command into the resource and subresource the API server sees; otherwise you may keep granting access to the parent resource while the actual subresource remains forbidden. A rule for `pods` does not cover `pods/log` or `pods/exec`: each subresource is named separately.

RBAC includes special administrative verbs that should make you slow down. The `bind` verb controls whether a user can create a binding that references a role whose permissions they do not already possess. The `escalate` verb controls whether a user can create or update a Role or ClusterRole with permissions beyond their own, and `impersonate` allows a caller to act as another user, group, or ServiceAccount for API requests.

```yaml
# role-pod-reader.yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: pod-reader
  namespace: default
rules:
  - apiGroups: [""]          # "" = core API group (pods, services, etc.)
    resources: ["pods"]
    verbs: ["get", "list", "watch"]
```

```bash
# Apply the Role
kubectl apply -f role-pod-reader.yaml

# Or create imperatively
kubectl create role pod-reader \
  --verb=get,list,watch \
  --resource=pods \
  -n default
```

This Role is deliberately narrow: it grants read-only access to pods in the `default` namespace and nothing else. It does not grant access to pods in `production`, it does not grant access to Secrets in `default`, and it does not grant access to Nodes because Nodes are cluster-scoped. The API server does not infer related resources; you must name each resource and subresource that the workload or user actually needs.

```yaml
# clusterrole-node-reader.yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: node-reader
rules:
  - apiGroups: [""]
    resources: ["nodes"]
    verbs: ["get", "list", "watch"]
```

```bash
# Apply
kubectl apply -f clusterrole-node-reader.yaml

# Or imperatively
kubectl create clusterrole node-reader \
  --verb=get,list,watch \
  --resource=nodes
```

The ClusterRole is the correct place for Node permissions because Nodes are not namespaced. If you tried to put `nodes` in a Role, the object might be accepted, but the rule cannot authorize a cluster-scoped Node request inside a namespace. That distinction is a common source of exam mistakes because many commands look similar until you ask whether the target resource has a namespace column in `kubectl api-resources`.

**Pause and predict:** You create a Role with `verbs: ["get", "list"]` for `resources: ["pods"]` in namespace `dev`. Before executing any commands or testing permissions with impersonation, predict whether the bound user can view pods in `production`, list cluster-wide Nodes, or watch pod changes in `dev`.

<details>
<summary>Check your prediction</summary>

The user cannot see pods in `production`, cannot list Nodes, and cannot watch pod changes in `dev`. Kubernetes RBAC requires an exact match across namespace, resource, and verb; because the Role is restricted to `dev` and only specifies the `get` and `list` verbs for `pods`, all other scopes, verbs, and resources remain unauthorized.

</details>

Evaluating verb and resource boundaries within namespaced scopes ensures that least-privilege role definitions do not inadvertently grant broader access across other workloads or cluster objects.

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: developer
  namespace: dev
rules:
  # Pods: full access, including logs and interactive exec
  - apiGroups: [""]
    resources: ["pods", "pods/log", "pods/exec"]
    verbs: ["*"]

  # Deployments: full access
  - apiGroups: ["apps"]
    resources: ["deployments", "replicasets"]
    verbs: ["*"]

  # Services: create and view
  - apiGroups: [""]
    resources: ["services"]
    verbs: ["get", "list", "create", "delete"]

  # ConfigMaps: read only
  - apiGroups: [""]
    resources: ["configmaps"]
    verbs: ["get", "list"]

  # Secrets: no access (not listed = denied)
```

Multiple rules let you express different permission levels for different API groups without creating a separate Role for every resource. Notice that `pods`, `services`, and `configmaps` use the empty core API group, while `deployments` and `replicasets` use `apps`. Also notice the absence of Secrets: RBAC denies by default when no rule matches, so leaving Secrets out is the least-privilege way to avoid granting them.

The `resourceNames` field can restrict a rule to specific existing object names, such as permitting updates only to a ConfigMap called `frontend-config`. That can be useful for leader election leases, approved maintenance objects, or a narrow automation account. It cannot restrict top-level `create` requests, because the object name might not exist at authorization time, and it cannot restrict `deletecollection` in a useful object-specific way.

ClusterRoles have one additional feature that Roles do not: `nonResourceURLs`. These permissions apply to API server paths that are not Kubernetes objects, such as `/healthz`, `/livez`, `/readyz`, or `/metrics`. Because non-resource URLs are not namespaced, a namespace Role cannot grant them, and the correct design is a ClusterRole bound with a ClusterRoleBinding to the identity that needs that endpoint.

Named resources are another place where request shape matters. If you restrict a rule with `resourceNames`, a request that lists or watches a collection matches only when it includes a `metadata.name` field selector for the allowed name, because the API server cannot authorize an unrestricted list against one allowed object name. That makes `resourceNames` useful for very specific automation, but awkward for humans who expect ordinary list and watch commands to work without extra selectors.

| API Group | Resources |
|-----------|-----------|
| `""` (core) | pods, services, configmaps, secrets, serviceaccounts, namespaces, nodes, persistentvolumes |
| `apps` | deployments, replicasets, statefulsets, daemonsets |
| `batch` | jobs, cronjobs |
| `networking.k8s.io` | networkpolicies, ingresses |
| `rbac.authorization.k8s.io` | roles, clusterroles, rolebindings, clusterrolebindings |
| `storage.k8s.io` | storageclasses, volumeattachments |
| `coordination.k8s.io` | leases |

```bash
# Find the API group for any resource
kubectl api-resources | grep deployment
# NAME         SHORTNAMES   APIVERSION   NAMESPACED   KIND
# deployments  deploy       apps/v1      true         Deployment
#                           ^^^^
#                           API group is "apps"
```

Before running this in an exam environment, predict the group you expect to see and then verify it with `kubectl api-resources`. This habit prevents one of the most common RBAC failures: granting `apiGroups: [""]` for a resource that actually lives in `apps`, `batch`, or another named API group. The core API group is the empty string `""`, not `"core"`, which is why YAML examples quote the empty value explicitly.

## Bindings, Subjects, and Workload Identity

RBAC subjects are the identities that receive permissions. A subject can be a User, a Group, or a ServiceAccount; Kubernetes itself does not store ordinary User objects, so those names come from the authentication layer. ServiceAccounts are Kubernetes API objects, and because they are namespaced, a ServiceAccount subject must include both `name` and `namespace`.

```yaml
# rolebinding-alice-pod-reader.yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: alice-pod-reader
  namespace: default
subjects:
  - kind: User
    name: alice
    apiGroup: rbac.authorization.k8s.io
roleRef:
  kind: Role
  name: pod-reader
  apiGroup: rbac.authorization.k8s.io
```

```bash
# Imperative command
kubectl create rolebinding alice-pod-reader \
  --role=pod-reader \
  --user=alice \
  -n default
```

This RoleBinding grants Alice the `pod-reader` Role only in the `default` namespace. A RoleBinding is namespaced even when its subject is a cluster-wide concept such as a user or group name. If Alice later needs the same access in `staging`, you create another RoleBinding in `staging` or use a carefully chosen ClusterRoleBinding if the access truly must span every namespace.

The `roleRef` field is immutable once a binding is created: the API server rejects an update that changes it, so a binding that points at the wrong role must be deleted and recreated. The subject list, by contrast, can be edited in place (`kubectl set subject` adds a subject). That split supports auditability: changing who receives a role is a different security event from changing which role is being granted, and someone allowed to update a binding's subjects cannot quietly swap in a more powerful role.

```yaml
# clusterrolebinding-bob-node-reader.yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRoleBinding
metadata:
  name: bob-node-reader
subjects:
  - kind: User
    name: bob
    apiGroup: rbac.authorization.k8s.io
roleRef:
  kind: ClusterRole
  name: node-reader
  apiGroup: rbac.authorization.k8s.io
```

```bash
# Imperative command
kubectl create clusterrolebinding bob-node-reader \
  --clusterrole=node-reader \
  --user=bob
```

A ClusterRoleBinding is intentionally broad. It binds a ClusterRole across the cluster, which is necessary for cluster-scoped resources such as Nodes, but risky when the ClusterRole describes namespaced resources such as pods. If you bind `view` with a ClusterRoleBinding, the subject can view allowed resources in every namespace, not just one team namespace.

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: dev-team-access
  namespace: development
subjects:
  # Bind to a user
  - kind: User
    name: alice
    apiGroup: rbac.authorization.k8s.io

  # Bind to a group
  - kind: Group
    name: developers
    apiGroup: rbac.authorization.k8s.io

  # Bind to a ServiceAccount
  - kind: ServiceAccount
    name: cicd-deployer
    namespace: development
roleRef:
  kind: Role
  name: developer
  apiGroup: rbac.authorization.k8s.io
```

One binding can contain multiple subjects, but the operational tradeoff is audit clarity. A binding named `dev-team-access` that grants a team group and a pipeline account may be convenient, but it also means future reviewers must inspect the subject list carefully to understand who has the grant. In regulated environments, separate bindings for humans and workloads often make access review easier, even when they point to the same role reference.

**Pause and predict:** Suppose you must grant a developer read-only access to pods in the `staging` namespace without allowing any access to pods running in `production`. Which RBAC resource strategies allow you to fulfill this requirement, and how can you structure the definition so that the permissions remain strictly namespace-scoped?

<details>
<summary>Check your prediction</summary>

You can create a `pod-reader` Role in `staging` and bind it with a RoleBinding in `staging`, or you can create a reusable ClusterRole with pod-reading rules and bind it using a RoleBinding in `staging`. Both strategies keep the grant namespace-scoped, while the ClusterRole approach is more maintainable when multiple namespaces share identical permission requirements.

</details>

Deciding between dedicated namespace Roles and reusable ClusterRoles bound locally is a key architectural choice when standardizing permissions across multi-tenant clusters.

```yaml
# Use the built-in "edit" ClusterRole in the "production" namespace only
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: alice-edit-production
  namespace: production
subjects:
  - kind: User
    name: alice
    apiGroup: rbac.authorization.k8s.io
roleRef:
  kind: ClusterRole     # Using ClusterRole
  name: edit            # Built-in ClusterRole
  apiGroup: rbac.authorization.k8s.io

# Alice can edit resources in "production" namespace only
```

That example is the reusable ClusterRole pattern in its most compact form. The `edit` ClusterRole is cluster-scoped as an object, but the RoleBinding exists in `production`, so the effective permission applies only inside `production`. This is the pattern you should reach for when many namespaces share one permission profile but each namespace has different users, groups, or ServiceAccounts.

ServiceAccounts provide identity for pods and controllers. A pod that does not set `.spec.serviceAccountName` is assigned the `default` ServiceAccount in its namespace by the ServiceAccount admission controller. Its RBAC username is `system:serviceaccount:<namespace>:<name>`, and it belongs to the groups `system:serviceaccounts` and `system:serviceaccounts:<namespace>`, so a binding to either group grants every ServiceAccount (in the cluster, or in that namespace) at once. That default identity usually has very little permission, but it is still an identity you should account for in RBAC design.

```bash
# List ServiceAccounts
kubectl get serviceaccounts
kubectl get sa

# Every namespace has a "default" ServiceAccount
kubectl get sa default -o yaml
```

```bash
# Create a ServiceAccount
kubectl create serviceaccount myapp-sa

# Or with YAML
cat > myapp-sa.yaml << 'EOF'
apiVersion: v1
kind: ServiceAccount
metadata:
  name: myapp-sa
  namespace: default
EOF
kubectl apply -f myapp-sa.yaml
```

Creating a dedicated ServiceAccount is the workload equivalent of issuing a dedicated badge instead of letting every process share the building's default visitor pass. It gives you one place to bind permissions, one identity to audit, and one name to use when a Forbidden error reports `system:serviceaccount:<namespace>:<name>`. It also keeps application permissions separate from deployment pipeline permissions, which should usually be different identities.

ServiceAccount credentials are short-lived tokens issued by the TokenRequest API, not Secrets. When token automounting is on, the kubelet mounts a projected volume named `kube-api-access-<suffix>` at `/var/run/secrets/kubernetes.io/serviceaccount` and keeps its bound token refreshed, and `kubectl create token <name>` asks the same API for a token you can use outside a pod; `--duration` sets the requested lifetime, which the API server refuses below 10 minutes and may shorten. Since Kubernetes 1.24 no long-lived token Secret is generated for a new ServiceAccount, so a learner who runs `kubectl get secrets` after `kubectl create serviceaccount` finds no token there. Old auto-generated token Secrets that go unused are labelled invalid and later deleted by the legacy token cleaner (GA since 1.30; one year for each step by default). A manually created Secret of type `kubernetes.io/service-account-token` still works, but it never expires, so use it only when nothing else can. <!-- exam-version-literal: historical 1.24 1.30 -->

ServiceAccount token mounting is a separate design decision from RBAC grants. A pod can have a ServiceAccount name for image pull secrets or identity conventions while setting `automountServiceAccountToken: false` when it never calls the Kubernetes API. Reducing token exposure does not replace RBAC, but it shrinks the value of a compromised container because there may be no API credential available to reuse.

```bash
# Create a Role
kubectl create role pod-reader \
  --verb=get,list,watch \
  --resource=pods

# Bind it to the ServiceAccount
kubectl create rolebinding myapp-pod-reader \
  --role=pod-reader \
  --serviceaccount=default:myapp-sa
#                  ^^^^^^^^^^^^^^^^^
#                  namespace:name format

# Mint a short-lived token for a test outside a pod (printed to stdout)
kubectl create token myapp-sa --duration=10m
```

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: myapp
spec:
  serviceAccountName: myapp-sa    # Use this ServiceAccount
  containers:
  - name: myapp
    image: nginx
```

The important diagnostic detail is the ServiceAccount namespace. A RoleBinding in `production` can bind a ServiceAccount from `cicd`, but the subject must explicitly say `namespace: cicd`; otherwise the binding may point at the wrong identity or at a ServiceAccount that is not used by the pod. When a pipeline reports Forbidden, compare the pod's ServiceAccount name with the RoleBinding subject before you rewrite the Role itself.

## Built-In Roles, Aggregation, and Escalation Guards

Kubernetes installs default ClusterRoles and ClusterRoleBindings so core components and common user-facing access patterns work immediately. Some names begin with `system:`, which signals control-plane ownership and should discourage manual edits. Other names, such as `cluster-admin`, `admin`, `edit`, and `view`, are intended for administrators to bind to users, groups, or ServiceAccounts with careful scope.

| ClusterRole | Permissions |
|-------------|-------------|
| `cluster-admin` | Full access to everything (superuser); bound by default to the `system:masters` group |
| `admin` | Read/write most resources in a namespace, including Roles and RoleBindings there; no write access to ResourceQuota or the namespace itself |
| `edit` | Read/write most namespaced objects, including Secrets; no access to Roles or RoleBindings |
| `view` | Read-only access to most namespaced objects; no Secrets, Roles, or RoleBindings |

The `cluster-admin` role is the superuser role, and a ClusterRoleBinding to it is effectively full cluster control. The `admin` role is normally granted through a RoleBinding in a namespace, where it gives broad namespace administration, including delegating access with namespace RoleBindings, without granting cluster-scoped resource control. The `edit` role allows most namespace object changes but no RBAC objects, while `view` is read-only and intentionally excludes Secrets because readable Secrets often mean usable credentials.

The built-in names are convenient, but their security meaning depends on the other identities in the namespace. `edit` can read Secrets, create pods that run as any ServiceAccount in the namespace, and request tokens for those ServiceAccounts, so the Kubernetes documentation warns that it can be used to gain the API access of any ServiceAccount in the namespace. That is why namespace administration is not only about verbs on resources; it also includes reviewing existing ServiceAccounts, Secrets, and admission controls.

```bash
# See all built-in ClusterRoles
kubectl get clusterroles | grep -v "^system:"

# Inspect a ClusterRole
kubectl describe clusterrole edit
```

The API server auto-reconciles default RBAC objects at startup when RBAC is active. If a default ClusterRole is missing a required rule or a default binding is missing a required subject, Kubernetes restores the missing piece so core components keep working across upgrades. Setting the annotation `rbac.authorization.kubernetes.io/autoupdate: "false"` on a default role or binding opts it out, which also means it misses fixes in later releases; that is why you should not treat manual edits to `system:` roles as a durable customization mechanism.

ClusterRole aggregation is the extension point behind the built-in `admin`, `edit`, and `view` roles. A ClusterRole can define an `aggregationRule` that selects other ClusterRoles by label, and a controller in the controller manager copies the selected rules into the aggregate role's `rules`, overwriting anything set there by hand. The standard labels are `rbac.authorization.k8s.io/aggregate-to-admin`, `aggregate-to-edit`, and `aggregate-to-view` set to `"true"`, which lets custom resource providers add read or edit rules to the familiar user-facing roles. The built-in roles also aggregate into each other: `view` rules flow into `edit`, and `edit` rules flow into `admin`.

```bash
# Give alice admin access to namespace "myapp"
kubectl create rolebinding alice-admin \
  --clusterrole=admin \
  --user=alice \
  -n myapp

# Give bob view access to namespace "production"
kubectl create rolebinding bob-view \
  --clusterrole=view \
  --user=bob \
  -n production
```

Aggregation is useful, but it is also a place where a small label can have wide impact. A ClusterRole labeled to aggregate into `view` grants every subject with `view` access the new rules, wherever `view` is bound, while a label aggregating into `edit` may grant mutation across many namespaces. Review aggregation labels with the same seriousness you would apply to direct bindings.

Kubernetes includes explicit escalation prevention for RBAC administration. A user can create or update a Role or ClusterRole only if they already have every permission contained in the new role, unless they have the special `escalate` verb for that RBAC resource type. Similarly, a user can create or update a binding only if they already hold the referenced role's permissions at the scope of the binding, unless they have the `bind` verb for that role.

That guard prevents a namespace developer from granting themselves `cluster-admin` just because they can create RoleBindings. It also explains why RBAC administration sometimes fails in surprising ways: the caller may have permission to create the `rolebindings` resource, but not permission to bind the powerful ClusterRole named in `roleRef`. The API server reports it as Forbidden with `user "<name>" (groups=[...]) is attempting to grant RBAC permissions not currently held:`, followed by the missing rules. When diagnosing this case, inspect both the permission to create bindings and the caller's authority to bind the referenced role.

Privilege escalation prevention applies at the API server, so it protects both declarative manifests and imperative `kubectl create rolebinding` commands. A GitOps controller, package installer, or human operator still presents an identity, and that identity must be authorized for the role or binding it is trying to create. When an installation guide asks for `bind` or `escalate`, treat that as a platform security decision rather than a routine namespace permission.

The `impersonate` verb belongs in the same mental category because it lets a subject ask the API server to evaluate requests as another identity: `impersonate` on `users`, `groups`, and `serviceaccounts` in the core API group, and on `uids` and `userextras` in `authentication.k8s.io`. Broad impersonation is equivalent to broad delegated access: if a user can impersonate the `system:masters` group or a privileged ServiceAccount, the cluster evaluates their later requests as that stronger identity. Constrained impersonation, alpha in Kubernetes 1.35 and beta and on by default since 1.36, narrows this. It needs two grants. The identity grant lives in the `authentication.k8s.io` group: a verb such as `impersonate:user-info` on `users` or `impersonate:serviceaccount` on `serviceaccounts`, usually limited with `resourceNames`. The action grant is a rule on the target resource in that resource's own API group, with a verb of the form `impersonate-on:<mode>:<verb>`, for example `impersonate-on:serviceaccount:list` on `pods` in the core group `""` or `impersonate-on:serviceaccount:create` on `deployments` in `apps`. Existing rules with the plain `impersonate` verb keep working: the API server checks the constrained permissions first and then falls back to them. <!-- exam-version-literal: historical 1.35 1.36 -->

## Testing and Debugging Permissions

RBAC troubleshooting should be systematic because many failures look identical at the command line. A Forbidden message names the user, verb, resource, API group, and namespace, and those fields are the fastest route to the broken object. If the error says Alice cannot list `pods` in API group `""` in the namespace `default`, do not start with Deployments or ClusterRoles for Nodes; start with pod list permissions in that namespace.

What would happen if you create two RoleBindings in the same namespace, one granting `get` on pods and one granting `delete` on pods? The user receives both permissions because RBAC is additive. If you wanted to prevent `delete`, you would remove the binding or avoid granting a role that includes `delete`; you would not add a deny rule, because RBAC has no deny rule.

Before testing what an identity may do, confirm who it is. `kubectl auth whoami` sends a SelfSubjectReview and prints the username, UID, groups, and extra attributes the API server resolved for your credentials; with `--as` it shows the impersonated identity instead. Every authenticated user may call it through the built-in `system:basic-user` ClusterRole.

```bash
# Who does the API server think I am?
kubectl auth whoami
# ATTRIBUTE                                           VALUE
# Username                                            kubernetes-admin
# Groups                                              [kubeadm:cluster-admins system:authenticated]
# Extra: authentication.kubernetes.io/credential-id   [X509SHA256=...]

# Which groups does an impersonated ServiceAccount get?
kubectl auth whoami --as=system:serviceaccount:default:myapp-sa
```

The `kubectl auth can-i` command wraps Kubernetes authorization review APIs, including self reviews and impersonated checks. It is not a substitute for reading the Role and binding YAML, but it tells you what the API server would decide for a specific request. Use it before and after a change so you can distinguish "policy not applied" from "policy applied but still wrong." It prints `yes` and exits 0, or prints `no` (sometimes followed by a reason) and exits 1; an error such as a failed impersonation also exits 1 but prints nothing on standard output, so a script must read the output as well as the exit status.

```bash
# Check your own permissions
kubectl auth can-i create pods
kubectl auth can-i delete deployments.apps
kubectl auth can-i '*' '*'  # Am I admin?

# Check in a specific namespace
kubectl auth can-i create pods -n production

# Check a subresource
kubectl auth can-i get pods --subresource=log -n production

# Check a cluster-scoped resource at cluster scope
kubectl auth can-i list nodes --all-namespaces

# Check for another user (requires impersonation permission)
kubectl auth can-i create pods --as=alice
kubectl auth can-i delete nodes --all-namespaces --as=bob

# Check for a ServiceAccount
kubectl auth can-i list secrets --as=system:serviceaccount:default:myapp-sa
```

Impersonation checks require permission to impersonate the target identity, so a failure to run the diagnostic can itself be an RBAC problem. In an exam cluster you often operate as an administrator and can use `--as` freely; in production, support roles may need narrowly scoped impersonation to test ServiceAccounts without receiving their actual tokens. Always make the impersonated namespace explicit for ServiceAccounts by using the full `system:serviceaccount:<namespace>:<name>` string: `--as=myapp-sa` tests an ordinary user named `myapp-sa`, which no ServiceAccount binding matches.

```bash
# What can I do in this namespace?
kubectl auth can-i --list

# What can alice do?
kubectl auth can-i --list --as=alice

# What can a ServiceAccount do?
kubectl auth can-i --list --as=system:serviceaccount:default:myapp-sa
```

The list form prints a table with the columns `Resources`, `Non-Resource URLs`, `Resource Names`, and `Verbs`. It is useful for broad audits, but it can be noisy because permissions from several bindings are merged. A focused check such as `kubectl auth can-i get secrets -n production --as=...` is better when you have a single expected action. Use the list form when you suspect a wildcard, built-in role, or ClusterRoleBinding has granted more than intended.

Rules reviews also have a blind spot: they show the effective permissions the API server can summarize, not necessarily the organizational reason those permissions exist. If a user inherits access through several groups, the output may tell you that `delete pods` is allowed without naming the ticket, team, or business owner behind the grant. Pair command output with binding inspection and your identity provider's group membership when you perform a real access review.

```bash
# Error: pods is forbidden
kubectl get pods
# Error from server (Forbidden): pods is forbidden: User "alice" cannot list resource "pods" in API group "" in the namespace "default"

# Debug steps:
# 1. Check what permissions the user has
kubectl auth can-i --list --as=alice

# 2. Check what roles are bound to the user
kubectl get rolebindings -A -o wide | grep alice
kubectl get clusterrolebindings -o wide | grep alice

# 3. Check the role's rules
kubectl describe role <role-name> -n <namespace>
kubectl describe clusterrole <clusterrole-name>
```

When you keep RBAC manifests in version control, `kubectl auth reconcile -f <file>` applies them in the way RBAC objects need: it creates missing Roles, ClusterRoles, and bindings, adds missing rules and subjects, and only removes extra rules or subjects when you pass `--remove-extra-permissions` or `--remove-extra-subjects`. It also deletes and recreates a binding whose `roleRef` changed, which `kubectl apply` cannot do because the field is immutable.

Hypothetical scenario: a CI/CD pipeline cannot deploy to `production`, and `kubectl auth can-i create deployments.apps -n production --as=system:serviceaccount:cicd:pipeline` returns `no`. The likely search path is subject namespace, RoleBinding namespace, Role API group, and deployment resource spelling. If the RoleBinding lives in `production` but the subject accidentally says `namespace: production`, the binding points at `system:serviceaccount:production:pipeline`, not the real pipeline identity in `cicd`.

Streaming subresources deserve special attention: `exec`, `attach`, and `port-forward` open a connection to the `pods/exec`, `pods/attach`, or `pods/portforward` subresource. The SPDY protocol sends a POST, which RBAC has always checked as `create`. The WebSocket protocol, which current `kubectl` versions try first, sends a GET that RBAC checks as `get`, so before Kubernetes 1.35 a role with only `get` on `pods/exec` could exec into pods. Kubernetes 1.35 added a second, synthetic `create` check for those WebSocket upgrades, behind the `AuthorizePodWebsocketUpgradeCreatePermission` feature gate, which is beta and on by default from 1.35 through 1.37. A legacy role that only granted `get` on `pods/exec` can therefore produce confusing failures after an upgrade, because ordinary pod reads still work. <!-- exam-version-literal: historical 1.35 1.37 -->

The safest way to update those streaming permissions is to treat them as interactive access, not as ordinary viewing. A user who can exec into a container may read environment variables, inspect mounted files, and run commands with the container's Linux permissions. Granting `pods/exec` should therefore be closer to granting shell access than granting `pods/log`, and it deserves a separate role when only a subset of responders need it.

```yaml
# FRAGILE: get alone let kubectl's WebSocket path through before the 1.35 change,
# and still does on an API server that turns AuthorizePodWebsocketUpgradeCreatePermission off
- apiGroups: [""]
  resources: ["pods/exec"]
  verbs: ["get"]

# CORRECT: SPDY (POST) needs create; WebSocket (GET) needs get and, with the gate on, create
- apiGroups: [""]
  resources: ["pods/exec", "pods/attach", "pods/portforward"]
  verbs: ["get", "create"]
```

The streaming subresources have always *intended* `create` to be the authorizing verb: the SPDY transport always required it. The WebSocket upgrade path historically only checked `get`, an inconsistency that let a `get`-only role exec into pods. Granting both `get` and `create` works on either transport and with the gate on or off, so it is the rule to write. You can check it without a running pod: `kubectl auth can-i create pods --subresource=exec -n <namespace> --as=<subject>`.

Exam scenarios usually combine scope and subject mistakes rather than exotic authorizer behavior. Work through the target action first: who is calling, what verb is requested, which API group and resource are involved, and whether the resource is namespaced. Once you can say that sentence clearly, the required Role, ClusterRole, RoleBinding, or ClusterRoleBinding often becomes obvious.

```bash
# Create namespace
kubectl create namespace development

# Create ServiceAccount
kubectl create serviceaccount developer -n development

# Bind edit ClusterRole (read/write most resources)
kubectl create rolebinding developer-edit \
  --clusterrole=edit \
  --serviceaccount=development:developer \
  -n development
```

This developer access scenario uses the built-in `edit` ClusterRole through a namespace RoleBinding. The grant is broad inside `development`, so it is acceptable for a training namespace or a trusted development sandbox, but it would be too broad for a controller that only updates Deployments. The design question is not whether `edit` works; the question is whether its included resources, Secrets among them, match the risk of the identity receiving it.

```bash
# ServiceAccount for monitoring tools
kubectl create serviceaccount monitoring -n monitoring

# Cluster-wide read access
kubectl create clusterrolebinding monitoring-view \
  --clusterrole=view \
  --serviceaccount=monitoring:monitoring
```

The monitoring scenario uses a ClusterRoleBinding because the ServiceAccount needs read access across namespaces. This is still less dangerous than `cluster-admin`, but it is not automatically perfect because `view` includes many readable resources. A stricter production design may create a custom ClusterRole for only pods, nodes, namespaces, and metrics-related resources the monitoring tool actually uses.

```bash
# Create role for deployments only
kubectl create role deployer \
  --verb=get,list,watch,create,update,patch,delete \
  --resource=deployments,services,configmaps \
  -n production

# Bind to CI/CD ServiceAccount
kubectl create rolebinding cicd-deployer \
  --role=deployer \
  --serviceaccount=cicd:pipeline \
  -n production
```

The CI/CD example intentionally binds a ServiceAccount from `cicd` into the `production` namespace. That is a valid cross-namespace subject grant because the RoleBinding's namespace controls where the permission applies, while the subject namespace identifies which ServiceAccount receives it. If the pipeline also needs to create Jobs in `batch`, the Role needs the correct API group and resource rather than a broader binding.

```bash
# Task: Create a Role that can get, list, and watch pods and services in namespace "app"

kubectl create role app-reader \
  --verb=get,list,watch \
  --resource=pods,services \
  -n app

# Task: Bind the role to user "john"
kubectl create rolebinding john-app-reader \
  --role=app-reader \
  --user=john \
  -n app

# Verify
kubectl auth can-i get pods -n app --as=john
# yes
kubectl auth can-i delete pods -n app --as=john
# no
```

That quick creation pattern is exam-friendly because it proves both the positive and negative cases. A single `yes` can hide an overbroad role, while a paired `no` confirms that the role did not accidentally include mutation. When time allows, test the namespace boundary too, because many RBAC mistakes come from creating a correct Role in the wrong namespace.

```bash
# Task: Create ServiceAccount "dashboard" that can list pods across all namespaces

kubectl create serviceaccount dashboard -n kube-system

kubectl create clusterrole pod-list \
  --verb=list \
  --resource=pods

kubectl create clusterrolebinding dashboard-pod-list \
  --clusterrole=pod-list \
  --serviceaccount=kube-system:dashboard
```

The dashboard scenario needs cluster-wide access to a namespaced resource, so a ClusterRoleBinding is appropriate. The ClusterRole itself is intentionally small: it grants `list` on pods, not `get` on Secrets, not `delete` on workloads, and not broad `view` unless the dashboard truly needs every resource that `view` includes. This is the kind of minimal custom role that turns RBAC from a checkbox into a security control.

## Patterns & Anti-Patterns

Use reusable ClusterRoles with namespace RoleBindings when many namespaces need the same permission profile but different subjects. This pattern gives you one rule set to maintain and many scoped grants to audit. It works especially well for team developer roles, read-only support roles, and namespace-local automation that should behave consistently across environments.

Use dedicated ServiceAccounts per workload or automation boundary. A deployment controller, monitoring scraper, and interactive debug pod have different reasons to call the API, so they should not share the `default` ServiceAccount. Dedicated identities make Forbidden errors easier to read and make it possible to revoke one workload's permissions without breaking every pod in the namespace.

Use `kubectl auth can-i` as a design test, not only as a break-glass diagnostic. After creating a role, test at least one expected allow, one expected deny, and one namespace boundary. That habit catches the common mistakes where a role grants the right resource but the binding targets the wrong subject, or where a ClusterRoleBinding accidentally turns a namespace requirement into a cluster-wide grant.

Use short-lived credentials. `kubectl create token --duration` and projected pod tokens expire on their own, while a manually created token Secret lives until someone deletes it; when you must hand a token to a person or a test, mint it with a short duration and keep it out of shared files.

Avoid binding `cluster-admin` to application ServiceAccounts. Teams often do this when a controller fails during installation and the chart's documentation suggests a broad role for convenience. The better alternative is to inspect the controller's actual API calls, start with read-only discovery if needed, and add only the resources and verbs required for reconciliation.

Avoid wildcard rules for long-lived production identities unless you have a deliberate platform-level reason. A wildcard on verbs or resources grants future API surface as the cluster evolves, including CRDs installed later. If you need a temporary wildcard for diagnosis, record it as temporary work, remove it quickly, and replace it with explicit verbs and resources before considering the incident closed.

Avoid editing `system:` ClusterRoles by hand. Auto-reconciliation may restore missing default permissions, and an incorrect change can break control-plane components before it is reverted. If you need to extend user-facing roles for custom resources, use ClusterRole aggregation labels; if you need a platform-specific component role, create a separate named ClusterRole and bind it explicitly.

Avoid treating RBAC as a network security boundary. RBAC controls API server actions, not pod-to-pod traffic, process privileges inside a container, or filesystem access inside a mounted volume. Pair it with NetworkPolicy, Pod Security, admission controls, image policy, and secret management, because a pod with no RBAC permission can still do damage through other paths if those layers are absent.

## Decision Framework

Start every RBAC decision by writing the request sentence: subject, verb, API group, resource, namespace, and resource name if relevant. For example, `system:serviceaccount:cicd:pipeline` needs `create` on `deployments.apps` in `production`. That sentence tells you whether the role must be namespaced, whether the binding must cross a ServiceAccount namespace, and whether a built-in role is too broad.

Choose a Role when the permission is unique to one namespace and unlikely to be reused. Choose a ClusterRole when the permission touches cluster-scoped resources, non-resource URLs, or a reusable permission profile for namespaced resources. Choose a RoleBinding when the grant should apply in one namespace, even if the referenced role is a ClusterRole, and choose a ClusterRoleBinding only when the grant must apply cluster-wide.

When the subject is a human, prefer group bindings from the authentication provider over many individual user bindings. Group bindings let identity management systems handle joiner and leaver workflows while Kubernetes keeps a stable policy object. Individual user bindings are still useful for exam tasks, short-lived break-glass access, and small clusters, but they age poorly when teams change.

When the subject is a workload, bind the exact ServiceAccount used by the pod or controller. Do not assume a RoleBinding in the target namespace automatically points at a ServiceAccount in that namespace or in the pipeline namespace. The subject namespace identifies the identity; the binding namespace identifies where a Role or namespaced grant applies.

When the request involves `pods/exec`, `pods/attach`, `pods/portforward`, `pods/log`, `deployments/scale`, or any other subresource, name the subresource explicitly. Subresources are separate authorization targets because they expose different capabilities than ordinary object reads. For the streaming connection subresources, grant `create` as well as `get`: the API server checks `create` on both transports unless the `AuthorizePodWebsocketUpgradeCreatePermission` gate is turned off.

When an existing built-in role looks close, inspect it before binding it. The `view` role avoids Secrets, `edit` can read Secrets and run pods as any ServiceAccount in the namespace, and `admin` is broader still inside a namespace because it can also manage Roles and RoleBindings there. The correct decision is based on the caller's operational task, not on the friendly name of the built-in role.

When someone must delegate access, decide whether they need the permissions themselves or only the right to hand them out. If they only delegate, grant `create` on `rolebindings` plus `bind` on the specific roles (for example `resourceNames: ["view", "edit"]` on `clusterroles`), rather than the roles' own permissions.

## Did You Know?

1. RBAC entered beta in Kubernetes v1.6 and reached general availability in Kubernetes v1.8, released in September 2017.
2. The RBAC API uses four object kinds: Role, ClusterRole, RoleBinding, and ClusterRoleBinding.
3. Pods have received short-lived, automatically rotated projected ServiceAccount tokens by default since Kubernetes v1.22, and since v1.24 Kubernetes no longer creates a long-lived token Secret for every ServiceAccount. <!-- exam-version-literal: historical 1.22 1.24 -->
4. Node authorization is a special-purpose kubelet authorizer that has been stable since Kubernetes v1.8; its selector-aware refinement, `AuthorizeNodeWithSelectors`, reached GA in Kubernetes v1.34 and limits each kubelet to reading its own Node object and the pods bound to it. <!-- exam-version-literal: historical 1.34 -->

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Wrong `apiGroup` | The Role looks correct, but the request uses another API group | Check `kubectl api-resources` and use `apps` for Deployments, `batch` for Jobs, and `""` for core resources |
| Missing namespace in binding | The binding is created in the wrong namespace or grants access somewhere unexpected | Always verify `-n <namespace>` on RoleBindings and test the intended namespace with `kubectl auth can-i` |
| Forgetting ServiceAccount namespace | The RoleBinding subject points at the wrong workload identity | Use the strict `namespace:name` format in commands and the `namespace:` field in YAML subjects |
| Testing a ServiceAccount with `--as=<name>` | `kubectl` impersonates an ordinary user of that name, which no ServiceAccount binding matches | Use `--as=system:serviceaccount:<namespace>:<name>` and confirm the identity with `kubectl auth whoami --as=...` |
| Using Role for cluster resources | Namespaced Roles cannot authorize requests for Nodes, PersistentVolumes, or non-resource URLs | Use a ClusterRole for cluster-scoped resources and bind it with the narrowest suitable binding |
| Empty apiGroup not quoted | YAML or review tooling hides the difference between core and named API groups | Use `apiGroups: [""]` with explicit quotes for core resources |
| Missing `create` verb on exec/attach subresources | The API server checks `create` on `pods/exec`, `pods/attach`, and `pods/portforward` for both SPDY and WebSocket requests while the default-on gate is enabled | Grant `get` and `create` on those subresources when interactive access is intended |
| Trying to change a binding's `roleRef` | `roleRef` is immutable, so the update is rejected | Delete and recreate the binding, or use `kubectl auth reconcile`, which does that for you |
| Overly broad `cluster-admin` | Teams use the fastest grant to make a controller or dashboard work | Replace it with a custom ClusterRole, then test expected allows and denies |
| Using `AlwaysAllow,RBAC` | The flag mentions RBAC, but the earlier authorizer approves everything first | Remove `AlwaysAllow` from production authorization chains and verify the active API server configuration |

## Quiz

<details>
<summary>1. Your company has five development teams, each with its own namespace. All teams need read/write Deployments, Services, and ConfigMaps, but no Secrets. What is the most maintainable RBAC design?</summary>

Create one reusable ClusterRole that grants the shared namespaced resource permissions, then create a RoleBinding in each namespace that references that ClusterRole and targets the right team group. The ClusterRole centralizes the rule set, while each RoleBinding keeps the grant namespace-scoped. Five separate Roles can work, but they create drift when the permission profile changes. A ClusterRoleBinding would be too broad because it would grant the permissions across all namespaces at once, and the built-in `edit` role would not meet the requirement because it includes Secrets.

</details>

<details>
<summary>2. A CI/CD ServiceAccount in <code>cicd</code> needs to create Deployments in <code>production</code>, but <code>kubectl auth can-i</code> returns <code>no</code>. The Role exists in <code>production</code>. What do you inspect first?</summary>

Inspect the RoleBinding in `production`, especially the ServiceAccount subject namespace and the Role's API group. The subject should identify `namespace: cicd` and `name: pipeline`, while the Role rule for Deployments should use `apiGroups: ["apps"]`. If the subject namespace is omitted or set to `production`, the binding points at a different identity. If the API group is `""`, the rule does not match Deployments. Also check that the test itself used `--as=system:serviceaccount:cicd:pipeline`, not `--as=pipeline`.

</details>

<details>
<summary>3. A monitoring ServiceAccount has a ClusterRoleBinding to <code>cluster-admin</code>, but it only needs to read pod and node information. How do you evaluate and replace that risk?</summary>

`cluster-admin` gives the monitoring pod full control over RBAC, Secrets, workloads, and cluster-scoped objects, so compromise of the monitoring pod becomes cluster compromise. Replace it with a custom ClusterRole that grants only the needed read verbs and resources, then bind that ClusterRole to the monitoring ServiceAccount. Test with `kubectl auth can-i --as=system:serviceaccount:monitoring:monitoring` for required and forbidden actions, using `--all-namespaces` for cluster-scoped resources such as nodes. This evaluates privilege escalation risk from built-in roles and overly broad bindings.

</details>

<details>
<summary>4. After a control plane upgrade, a developer can list pods but can no longer run <code>kubectl exec</code>. Their Role has <code>get</code>, <code>list</code>, and <code>watch</code> on <code>pods</code> and <code>pods/exec</code>. What changed?</summary>

The API server now checks `create` on the streaming subresources `pods/exec`, `pods/attach`, and `pods/portforward` for WebSocket requests too. Before Kubernetes 1.35, `kubectl`'s default WebSocket path was authorized with `get` alone; since 1.35 the default-on `AuthorizePodWebsocketUpgradeCreatePermission` gate adds the `create` check that SPDY requests always had. Listing pods still works because ordinary pod reads are separate authorization checks. Add `create` to the `pods/exec` rule while keeping the grant scoped to the intended namespace, and confirm with `kubectl auth can-i create pods --subresource=exec`. Do not fix this by granting broad `edit` or `cluster-admin` unless the user truly needs those wider permissions. <!-- exam-version-literal: historical 1.35 -->

</details>

<details>
<summary>5. A user receives Forbidden when accessing <code>/metrics</code> through the API server, and you find a namespace Role granting <code>get</code> on that path. Why does it fail?</summary>

`/metrics` is a non-resource URL, not a namespaced Kubernetes object. Roles cannot grant `nonResourceURLs`; that field belongs on ClusterRoles because the path is cluster-level API server surface. Create a ClusterRole with `nonResourceURLs: ["/metrics"]` and `verbs: ["get"]`, then bind it with a ClusterRoleBinding to the exact subject that needs metrics access. Keep the binding narrow because metrics endpoints can expose operational detail.

</details>

<details>
<summary>6. A developer can create RoleBindings but cannot bind the built-in <code>admin</code> ClusterRole. What RBAC escalation guard is blocking the request?</summary>

Kubernetes checks whether the caller already holds the permissions in the referenced role at the scope of the binding, or whether the caller has the special `bind` verb for that role. Permission to create the `rolebindings` resource alone is not enough to bind a more powerful role, and the error says the user `is attempting to grant RBAC permissions not currently held`. This prevents a user from escalating by binding themselves to `admin` or `cluster-admin`. The safe fix is to grant a narrow `bind` permission, with `resourceNames`, only for the roles that user is allowed to delegate.

</details>

<details>
<summary>7. You must compare RBAC, Node, and Webhook authorization for a new platform requirement. Which mode handles ordinary team access, which handles kubelet requests, and which delegates to an external service?</summary>

RBAC handles ordinary team, workload, namespace, and cluster resource permissions through Kubernetes API objects. Node authorization is for kubelet API requests and should be paired with NodeRestriction so kubelets remain tied to their own node and scheduled pods. Webhook authorization delegates the decision to an external HTTP service, which is useful for specialized policy integration but adds a synchronous dependency to API requests; an authorization configuration file lets you chain several webhooks and choose each one's failure policy. A strong design uses each mode for the request class it was built to evaluate.

</details>

<details>
<summary>8. You create a ServiceAccount <code>reporter</code> and run <code>kubectl get secrets</code> in its namespace, expecting its token. Nothing is listed. Where are its credentials, and how do you get a token for a quick test?</summary>

Kubernetes no longer generates a long-lived token Secret for a new ServiceAccount. Pods that use `reporter` receive a short-lived, automatically refreshed token through the projected `kube-api-access-<suffix>` volume, and for a test outside a pod you mint one with `kubectl create token reporter --duration=10m`, which uses the TokenRequest API and expires on its own. Creating a Secret of type `kubernetes.io/service-account-token` by hand still works, but that token never expires, so it is the last resort rather than the default.

</details>

## Hands-On Exercise

In this exercise you build a namespace-local workload identity, prove what it can and cannot do with impersonation and with a real ServiceAccount token, then work through streaming subresources, ClusterRole reuse, the built-in roles, a broken binding, aggregation, the escalation guard, and a least-privilege design. RBAC needs no container image beyond the kind node image: every task works on API objects and authorization reviews, so no pod is started.

This exercise was NOT EXECUTED for this revision of the lesson. Each task states the expected result, derived from the Kubernetes 1.37 and kind v0.33.0 behaviour cited in Sources, not from a recorded run: record what your cluster actually shows, and when it differs, treat the difference as the thing to explain. <!-- exam-version-literal: example 1.37 -->

### Setup

You need Docker with a running daemon, kind v0.33.0, and a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block first refuses to run if this shell already records a lab cluster, so a second Setup cannot overwrite the first run's names. It checks the `kubectl` client minor and stops outside 1.36 to 1.38, checks that Docker answers, and records the ID of the Docker daemon that answered, writes it to a `docker-id` file in the run directory before creating the cluster, and so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. Each refusal prints its reason and leaves the block with a non-zero exit status, so a script or an `&&` chain that runs the exercise stops there instead of going on without a cluster. It makes a private, empty directory with `mktemp -d` and derives a per-run cluster name from that directory's random suffix, so two runs never share a name. It creates the cluster with the Docker provider from the `kindest/node:v1.37.0` image pinned by digest (the digest the kind v0.33.0 release notes publish for that image, recorded in `docs/pins/kubernetes.yaml`) and writes the cluster's kubeconfig only into the run's directory, so your usual kubeconfig is not changed. <!-- exam-version-literal: example 1.36 1.38 -->

The block defines four helpers. `rbaclab` runs `kubectl` with this run's kubeconfig, its context `kind-<cluster name>`, and a `kubectl` cache directory inside the run directory on every call, so discovery and HTTP caches for this cluster never land in your home directory; every task names its namespace with `--namespace`. `rbaclab_sa` does the same as the `dev-sa` ServiceAccount, with the kubeconfig Task 3 writes into the run directory. `rbaclab_expect yes|no <arguments>` runs `kubectl auth can-i` through `rbaclab` and passes only when both the exit status and the output match the expectation: `yes` needs exit 0 and the output `yes`, `no` needs exit 1 and output that starts with `no`. A failed command, such as an impersonation the API server refuses, exits 1 with nothing on standard output, so it can never pass as `no`. The helper records the exit status of `kubectl auth can-i` with `|| rc=$?`, so an expected `no`, which exits 1, does not end a shell that has `errexit` set. `rbaclab_wait` repeats that check every 2 seconds for about 30 seconds, for changes that a controller applies after your command returns.

```bash
rbaclab() {
  command kubectl --kubeconfig "${RBACLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$RBACLAB_DIR/cache" \
    --context "kind-${RBACLAB_CLUSTER:?run the Setup block first}" "$@"
}
rbaclab_sa() {
  command kubectl --kubeconfig "${RBACLAB_DIR:?run the Setup block first}/dev-sa.kubeconfig" \
    --cache-dir "$RBACLAB_DIR/cache-sa" --context dev-sa "$@"
}
rbaclab_expect() {  # usage: rbaclab_expect yes|no <kubectl auth can-i arguments>
  local want=$1 out rc=0
  shift
  out=$(rbaclab auth can-i "$@") || rc=$?
  if [[ $want == yes && $rc -eq 0 && $out == yes ]] || [[ $want == no && $rc -eq 1 && $out == no* ]]; then
    echo "PASS $want: can-i $*"
  else
    echo "FAIL: expected $want, got exit $rc and output '$out': can-i $*" >&2
    return 1
  fi
}
rbaclab_wait() {  # usage: rbaclab_wait yes|no <kubectl auth can-i arguments>
  local attempt
  for attempt in {1..15}; do
    rbaclab_expect "$@" 2>/dev/null && return 0
    sleep 2
  done
  rbaclab_expect "$@"
}
rbaclab_must_fail() {  # usage: rbaclab_must_fail '<text the error must contain>' <command...>
  local out
  if out=$("${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
rbaclab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${RBACLAB_CREATED:-} || -n ${RBACLAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${RBACLAB_CLUSTER:-unknown}'; run rbaclab_cleanup first." >&2; false
elif [[ -z $rbaclab_minor || $rbaclab_minor -lt 36 || $rbaclab_minor -gt 38 ]]; then
  echo "kubectl client minor '${rbaclab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! docker info >/dev/null 2>&1; then
  echo 'This lab needs a running Docker daemon; start it first.' >&2; false
elif ! RBACLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $RBACLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset RBACLAB_DOCKER_ID; false
else
  RBACLAB_DIR=$(mktemp -d /tmp/cka-rbaclab.XXXXXXXX) &&
    RBACLAB_CLUSTER=cka-rbaclab-$(printf %s "${RBACLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$RBACLAB_DOCKER_ID" > "$RBACLAB_DIR/docker-id" &&
    printf 'RBACLAB_DIR=%s\nRBACLAB_CLUSTER=%s\nRBACLAB_DOCKER_ID=%s\n' "$RBACLAB_DIR" "$RBACLAB_CLUSTER" "$RBACLAB_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$RBACLAB_CLUSTER" \
      --kubeconfig "$RBACLAB_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    RBACLAB_CREATED=true &&
    rbaclab version
fi
```

Continue only when the block printed the `RBACLAB_DIR=...`, `RBACLAB_CLUSTER=...` and `RBACLAB_DOCKER_ID=...` lines, kind reported the cluster ready, and `rbaclab version` shows a server version of `v1.37.0`. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the empty directory with `kept_id=$(<"$RBACLAB_DIR/docker-id"); rm -f "$RBACLAB_DIR/docker-id" && rmdir "$RBACLAB_DIR" && unset RBACLAB_DIR RBACLAB_CLUSTER RBACLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$RBACLAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$RBACLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails, so the cluster can survive a failed Setup. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `RBACLAB_CREATED=true` and then the Cleanup block below. If the listing succeeds and does not show the name, remove the run's directory with `rm -f "$RBACLAB_DIR/kubeconfig"; kept_id=$(<"$RBACLAB_DIR/docker-id"); rm -f "$RBACLAB_DIR/docker-id" && rmdir "$RBACLAB_DIR" && unset RBACLAB_DIR RBACLAB_CLUSTER RBACLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$RBACLAB_DIR/docker-id"; false; }`.

`rbaclab` refuses to run when `RBACLAB_DIR` or `RBACLAB_CLUSTER` is unset, so a new terminal cannot silently fall back to another cluster: Bash prints `RBACLAB_DIR: run the Setup block first` and runs nothing. Each `rbaclab_expect` line prints `PASS yes: ...` or `PASS no: ...`; any `FAIL:` line means the cluster disagrees with the expected result, so stop and explain it before you continue.

### Task 1: Read the Authorizer Chain and Your Own Identity

Find out which authorizers this API server runs and who you are before you change anything. The kube-apiserver static pod's command line holds the authorization flags.

```bash
rbaclab_apiserver=$(rbaclab --namespace kube-system get pods -l component=kube-apiserver \
  -o jsonpath='{.items[0].spec.containers[0].command}') &&
  grep -o -- '--authorization-[a-z-]*=[^"]*' <<<"$rbaclab_apiserver"
rbaclab auth whoami
rbaclab_expect yes '*' '*' --all-namespaces
```

Expected results: one line, `--authorization-mode=Node,RBAC`, the default kubeadm writes, and no `--authorization-config`. `whoami` prints a table with `Username` `kubernetes-admin`, `Groups` `[kubeadm:cluster-admins system:authenticated]`, and an `Extra: authentication.kubernetes.io/credential-id` line with an `X509SHA256=` value: kind exports kubeadm's `admin.conf`, whose client certificate puts you in the `kubeadm:cluster-admins` group, which kubeadm binds to `cluster-admin`. The last line prints `PASS yes: can-i * * --all-namespaces`. If the first command prints nothing, the `rbaclab` call failed and printed its own error: fix that before you continue.

### Task 2: Build a Namespace-Local Developer Identity

Create a namespace, a dedicated ServiceAccount, and a Role for day-to-day developer actions, then bind them and test allows and denies by impersonating the ServiceAccount.

```bash
rbaclab create namespace dev-team
rbaclab create serviceaccount dev-sa --namespace dev-team
rbaclab create role developer --verb=get,list,watch,create,update,patch,delete \
  --resource=pods,deployments,services,configmaps --namespace dev-team
rbaclab create rolebinding dev-sa-developer --role=developer \
  --serviceaccount=dev-team:dev-sa --namespace dev-team
rbaclab get role developer --namespace dev-team -o yaml
```

Expected results: `namespace/dev-team created`, `serviceaccount/dev-sa created`, `role.rbac.authorization.k8s.io/developer created`, and `rolebinding.rbac.authorization.k8s.io/dev-sa-developer created`. The Role's YAML holds two rules with the same seven verbs: one for the core group `""` with `configmaps`, `pods`, and `services`, and one for the `apps` group with `deployments`. `kubectl` looked up each resource's group for you; a YAML author has to write those groups by hand.

```bash
rbaclab_expect yes get pods --namespace dev-team --as=system:serviceaccount:dev-team:dev-sa
rbaclab_expect yes delete pods --namespace dev-team --as=system:serviceaccount:dev-team:dev-sa
rbaclab_expect yes create deployments.apps --namespace dev-team --as=system:serviceaccount:dev-team:dev-sa
rbaclab_expect no get secrets --namespace dev-team --as=system:serviceaccount:dev-team:dev-sa
rbaclab_expect no get pods --namespace default --as=system:serviceaccount:dev-team:dev-sa
rbaclab_expect no list nodes --all-namespaces --as=system:serviceaccount:dev-team:dev-sa
rbaclab_expect no get pods --namespace dev-team --as=dev-sa
rbaclab auth can-i --list --namespace dev-team --as=system:serviceaccount:dev-team:dev-sa
```

Expected results: three `PASS yes` lines and four `PASS no` lines. Secrets were never granted, the Role applies only in `dev-team`, nodes are cluster-scoped, and `--as=dev-sa` impersonates an ordinary user called `dev-sa`, which the binding does not name. The `--list` table shows the Role's rules for `configmaps`, `pods`, `services`, and `deployments.apps`, plus rows every authenticated identity gets from the built-in discovery and self-review roles, such as `selfsubjectreviews.authentication.k8s.io` with `[create]` and non-resource URLs such as `/api` with `[get]`.

### Task 3: Use a Real ServiceAccount Token

Impersonation shows what the API server would decide; a token shows what the identity actually gets. Mint a 10-minute token for `dev-sa`, keep it inside the run directory, and write a separate kubeconfig for it there.

```bash
rbaclab_server=$(rbaclab config view -o jsonpath='{.clusters[0].cluster.server}') &&
  rbaclab_ca=$(rbaclab config view --raw -o jsonpath='{.clusters[0].cluster.certificate-authority-data}') &&
  [[ -n $rbaclab_server && -n $rbaclab_ca ]] &&
  base64 -d <<<"$rbaclab_ca" >"$RBACLAB_DIR/ca.crt" &&
  rbaclab create token dev-sa --namespace dev-team --duration=10m >"$RBACLAB_DIR/dev-sa.token" &&
  command kubectl config --kubeconfig "$RBACLAB_DIR/dev-sa.kubeconfig" --cache-dir "$RBACLAB_DIR/cache-sa" set-cluster rbaclab \
    --server "$rbaclab_server" --certificate-authority "$RBACLAB_DIR/ca.crt" --embed-certs=true &&
  command kubectl config --kubeconfig "$RBACLAB_DIR/dev-sa.kubeconfig" --cache-dir "$RBACLAB_DIR/cache-sa" set-credentials dev-sa \
    --token "$(<"$RBACLAB_DIR/dev-sa.token")" &&
  command kubectl config --kubeconfig "$RBACLAB_DIR/dev-sa.kubeconfig" --cache-dir "$RBACLAB_DIR/cache-sa" set-context dev-sa \
    --cluster rbaclab --user dev-sa --namespace dev-team &&
  rbaclab_sa auth whoami
rbaclab_sa get pods --namespace dev-team
rbaclab_must_fail 'cannot list resource "secrets" in API group "" in the namespace "dev-team"' rbaclab_sa get secrets --namespace dev-team
rbaclab_must_fail 'cannot list resource "pods" in API group "" in the namespace "default"' rbaclab_sa get pods --namespace default
rbaclab get secrets --namespace dev-team
```

Expected results: the `kubectl config` commands print `Cluster "rbaclab" set.`, `User "dev-sa" set.`, and `Context "dev-sa" created.`, and `whoami` shows `Username` `system:serviceaccount:dev-team:dev-sa`, a `UID`, `Groups` `[system:serviceaccounts system:serviceaccounts:dev-team system:authenticated]`, and an `Extra: authentication.kubernetes.io/credential-id` line with a `JTI=` value that identifies this token. `get pods` in `dev-team` prints `No resources found in dev-team namespace.` The next two commands fail with `Error from server (Forbidden): secrets is forbidden: User "system:serviceaccount:dev-team:dev-sa" cannot list resource "secrets" in API group "" in the namespace "dev-team"` and the same message for `pods` in the namespace `default`. Each expected refusal runs through the lab's `must_fail` helper, which passes only when the command fails and its output contains the text the task names, and which keeps that command inside an `if`, so a refusal is the normal path and does not end a shell that has `errexit` set; an `UNEXPECTED:` line means the API server accepted something it should have refused, so stop and explain it. The last command, run as the administrator, prints `No resources found in dev-team namespace.`: no token Secret was created for `dev-sa`. Ten minutes is the token's requested lifetime, and the API server accepts a ServiceAccount token for up to one more minute to allow for clock skew. Once it has expired, every `rbaclab_sa` command fails with `error: You must be logged in to the server (Unauthorized)`; rerun this block to mint a new one.

### Task 4: Grant Streaming Access and Meet the Immutable roleRef

The `developer` Role names `pods`, which does not cover the `pods/exec` subresource. Prove that, then grant a `get`-only exec rule, watch it fall short, and fix it.

```bash
rbaclab_expect no create pods --subresource=exec --namespace dev-team --as=system:serviceaccount:dev-team:dev-sa
rbaclab create role pod-exec-get-only --verb=get --resource=pods/exec --namespace dev-team
rbaclab create rolebinding dev-sa-exec --role=pod-exec-get-only \
  --serviceaccount=dev-team:dev-sa --namespace dev-team
rbaclab_expect yes get pods --subresource=exec --namespace dev-team --as=system:serviceaccount:dev-team:dev-sa
rbaclab_expect no create pods --subresource=exec --namespace dev-team --as=system:serviceaccount:dev-team:dev-sa
rbaclab create role pod-exec --verb=get,create --resource=pods/exec,pods/attach,pods/portforward --namespace dev-team
rbaclab_must_fail 'cannot change roleRef' rbaclab patch rolebinding dev-sa-exec --namespace dev-team --type=merge -p '{"roleRef":{"name":"pod-exec"}}'
```

Expected results: the first check passes as `no`. After the `get`-only role is bound, `get` on the exec subresource passes as `yes` and `create` still passes as `no`: on this 1.37 API server, with `AuthorizePodWebsocketUpgradeCreatePermission` on by default, an exec request over either transport would be refused. The new role is created, but the patch fails: the API server reports that the RoleBinding `dev-sa-exec` is invalid because `roleRef` is immutable. <!-- exam-version-literal: example 1.37 -->

```bash
rbaclab delete rolebinding dev-sa-exec --namespace dev-team
rbaclab create rolebinding dev-sa-exec --role=pod-exec \
  --serviceaccount=dev-team:dev-sa --namespace dev-team
rbaclab_expect yes create pods --subresource=exec --namespace dev-team --as=system:serviceaccount:dev-team:dev-sa
rbaclab_expect yes create pods --subresource=portforward --namespace dev-team --as=system:serviceaccount:dev-team:dev-sa
rbaclab_expect no create pods --subresource=exec --namespace default --as=system:serviceaccount:dev-team:dev-sa
```

Expected results: `rolebinding.rbac.authorization.k8s.io "dev-sa-exec" deleted`, then `... created`, then two `PASS yes` lines and one `PASS no` line. Deleting and recreating is the only way to point a binding at a different role.

### Task 5: Reuse a ClusterRole Per Namespace, Then Compare view and edit

A ServiceAccount from `team-a` needs to read pods in `team-b`. Reuse one ClusterRole through a RoleBinding, then compare what the built-in `view` and `edit` roles add.

```bash
rbaclab create namespace team-a
rbaclab create namespace team-b
rbaclab create serviceaccount reader --namespace team-a
rbaclab create clusterrole pod-reader-cluster --verb=get,list,watch --resource=pods
rbaclab create rolebinding reader-pods --clusterrole=pod-reader-cluster \
  --serviceaccount=team-a:reader --namespace team-b
rbaclab_expect yes list pods --namespace team-b --as=system:serviceaccount:team-a:reader
rbaclab_expect no list pods --namespace team-a --as=system:serviceaccount:team-a:reader
rbaclab_expect no list pods --namespace default --as=system:serviceaccount:team-a:reader
```

Expected results: `yes` in `team-b` only. The ClusterRole is a cluster-wide definition, but the RoleBinding in `team-b` limits the grant to `team-b`; the ServiceAccount's home namespace `team-a` gets nothing, because no binding exists there.

```bash
rbaclab create rolebinding reader-view --clusterrole=view \
  --serviceaccount=team-a:reader --namespace team-a
rbaclab_expect yes list deployments.apps --namespace team-a --as=system:serviceaccount:team-a:reader
rbaclab_expect no get secrets --namespace team-a --as=system:serviceaccount:team-a:reader
rbaclab_expect no list roles.rbac.authorization.k8s.io --namespace team-a --as=system:serviceaccount:team-a:reader
rbaclab create rolebinding reader-edit --clusterrole=edit \
  --serviceaccount=team-a:reader --namespace team-b
rbaclab_expect yes get secrets --namespace team-b --as=system:serviceaccount:team-a:reader
rbaclab_expect yes create serviceaccounts --subresource=token --namespace team-b --as=system:serviceaccount:team-a:reader
rbaclab_expect no create rolebindings.rbac.authorization.k8s.io --namespace team-b --as=system:serviceaccount:team-a:reader
```

Expected results: with `view` in `team-a`, Deployments are readable but Secrets and Roles are not. With `edit` in `team-b`, Secrets are readable and the ServiceAccount may mint tokens for any ServiceAccount in `team-b`, which is why `edit` can reach every ServiceAccount's API access there, while RoleBindings stay out of reach.

### Task 6: Troubleshoot a Binding That Points at the Wrong Subject

A user reports that the ServiceAccount `debug-sa` cannot read Secrets even though a binding exists. Set up the broken state, then diagnose and fix it before opening the solution.

```bash
rbaclab create namespace debug-rbac
rbaclab create serviceaccount debug-sa --namespace debug-rbac
rbaclab create role secret-reader --verb=get,list --resource=secrets --namespace debug-rbac
rbaclab create rolebinding wrong-binding --role=secret-reader \
  --serviceaccount=debug-rbac:other-sa --namespace debug-rbac
rbaclab_expect no get secrets --namespace debug-rbac --as=system:serviceaccount:debug-rbac:debug-sa
```

Expected result: `PASS no`. Note that the binding was created without complaint: the API server does not check that a subject exists.

<details>
<summary>Solution</summary>

```bash
# The binding names the wrong ServiceAccount
rbaclab get rolebinding wrong-binding --namespace debug-rbac -o jsonpath='{.subjects}{"\n"}'
# [{"kind":"ServiceAccount","name":"other-sa","namespace":"debug-rbac"}]

# Subjects are mutable, but replacing the binding keeps the fix obvious in review
rbaclab delete rolebinding wrong-binding --namespace debug-rbac
rbaclab create rolebinding secret-reader-debug-sa --role=secret-reader \
  --serviceaccount=debug-rbac:debug-sa --namespace debug-rbac

rbaclab_expect yes get secrets --namespace debug-rbac --as=system:serviceaccount:debug-rbac:debug-sa
```

Expected results: the subjects show `other-sa`, the binding is replaced, and the final check passes as `yes`. `rbaclab set subject rolebinding wrong-binding --namespace debug-rbac --serviceaccount=debug-rbac:debug-sa` would also work, but it adds a subject and leaves `other-sa` in the binding.

</details>

### Task 7: Extend view Through Aggregation

The built-in `view` role does not include Leases in `coordination.k8s.io`. Add read access to Leases to every `view` binding in the cluster by labelling a new ClusterRole, then take it away again.

```bash
rbaclab create namespace agg-lab
rbaclab create serviceaccount viewer --namespace agg-lab
rbaclab create rolebinding viewer-view --clusterrole=view \
  --serviceaccount=agg-lab:viewer --namespace agg-lab
rbaclab_expect no list leases.coordination.k8s.io --namespace agg-lab --as=system:serviceaccount:agg-lab:viewer
rbaclab create clusterrole lease-reader --verb=get,list,watch --resource=leases.coordination.k8s.io
rbaclab label clusterrole lease-reader rbac.authorization.k8s.io/aggregate-to-view=true
rbaclab_wait yes list leases.coordination.k8s.io --namespace agg-lab --as=system:serviceaccount:agg-lab:viewer
rbaclab get clusterrole view -o jsonpath='{.aggregationRule.clusterRoleSelectors}{"\n"}'
rbaclab_wait yes list leases.coordination.k8s.io --namespace team-a --as=system:serviceaccount:team-a:reader
rbaclab delete clusterrole lease-reader
rbaclab_wait no list leases.coordination.k8s.io --namespace agg-lab --as=system:serviceaccount:agg-lab:viewer
```

Expected results: `no` before the label. After the label, the aggregation controller in the controller manager copies the rule into `view` asynchronously, and `rbaclab_wait` passes as `yes` once it has (it retries for about 30 seconds). `view`'s selector is `[{"matchLabels":{"rbac.authorization.k8s.io/aggregate-to-view":"true"}}]`. The `team-a:reader` ServiceAccount from Task 5, which holds `view` in `team-a`, also passes as `yes` there, although nobody touched its binding. After the delete, the controller recomputes `view` and the last check passes as `no`. The lesson: one label widened every `view` binding in the cluster. The same rule also flowed into `edit` and `admin`, because `view` aggregates into `edit` and `edit` into `admin`; those two already grant Leases, so here it added nothing for them, but a rule with resources or verbs they lack would have widened every `edit` and `admin` binding too.

### Task 8: Hit the Escalation Guard, Then Delegate With bind

The user `alice` manages bindings in `esc-lab` but holds none of `edit`'s permissions. Try to bind `edit` as alice, then grant only the right to delegate it.

```bash
rbaclab create namespace esc-lab
rbaclab create serviceaccount deployer --namespace esc-lab
rbaclab create role binding-manager --verb=get,list,create --resource=rolebindings --namespace esc-lab
rbaclab create rolebinding alice-binding-manager --role=binding-manager --user=alice --namespace esc-lab
rbaclab_expect yes create rolebindings.rbac.authorization.k8s.io --namespace esc-lab --as=alice
rbaclab_must_fail 'is attempting to grant RBAC permissions not currently held' rbaclab create rolebinding deployer-edit --clusterrole=edit \
  --serviceaccount=esc-lab:deployer --namespace esc-lab --as=alice
```

Expected results: alice may create RoleBindings (`PASS yes`), yet the last command fails with `error: failed to create rolebinding: rolebindings.rbac.authorization.k8s.io "deployer-edit" is forbidden: user "alice" (groups=["system:authenticated"]) is attempting to grant RBAC permissions not currently held:` followed by the `edit` rules alice lacks. Impersonating with `--as` alone gives alice only the `system:authenticated` group.

```bash
rbaclab create clusterrole bind-edit --verb=bind --resource=clusterroles --resource-name=edit
rbaclab create rolebinding alice-bind-edit --clusterrole=bind-edit --user=alice --namespace esc-lab
rbaclab_expect yes bind clusterroles.rbac.authorization.k8s.io/edit --namespace esc-lab --as=alice
rbaclab create rolebinding deployer-edit --clusterrole=edit \
  --serviceaccount=esc-lab:deployer --namespace esc-lab --as=alice
rbaclab_expect yes get secrets --namespace esc-lab --as=system:serviceaccount:esc-lab:deployer
rbaclab_expect no get secrets --namespace esc-lab --as=alice
```

Expected results: `clusterrole.rbac.authorization.k8s.io/bind-edit created` and the RoleBinding are created; the `bind` check passes as `yes`, with a warning on standard error that `clusterroles` is not namespace scoped (the binding's namespace is still what the guard checks); alice's second attempt prints `rolebinding.rbac.authorization.k8s.io/deployer-edit created`. The ServiceAccount now has `edit` in `esc-lab`, while alice still cannot read Secrets herself: `bind` let her delegate the role without holding it.

### Task 9: Challenge - Least Privilege Setup

Create RBAC for a `deployment-manager` ServiceAccount in namespace `app` that can create, update, and delete Deployments in `app`, view but not modify Services in `app`, and view Pods in any namespace. Prove each requirement with an allow and a deny.

```bash
rbaclab create namespace app
# YOUR TASK: Create the necessary ServiceAccount, Roles, ClusterRole, and bindings
```

<details>
<summary>Solution</summary>

```bash
rbaclab create serviceaccount deployment-manager --namespace app
rbaclab create role deployment-manager \
  --verb=create,update,patch,delete,get,list,watch --resource=deployments --namespace app
rbaclab create role service-viewer --verb=get,list,watch --resource=services --namespace app
rbaclab create clusterrole pod-viewer --verb=get,list,watch --resource=pods
rbaclab create rolebinding dm-deployments --role=deployment-manager \
  --serviceaccount=app:deployment-manager --namespace app
rbaclab create rolebinding dm-services --role=service-viewer \
  --serviceaccount=app:deployment-manager --namespace app
rbaclab create clusterrolebinding dm-pods --clusterrole=pod-viewer \
  --serviceaccount=app:deployment-manager

rbaclab_expect yes create deployments.apps --namespace app --as=system:serviceaccount:app:deployment-manager
rbaclab_expect no create deployments.apps --namespace default --as=system:serviceaccount:app:deployment-manager
rbaclab_expect yes list services --namespace app --as=system:serviceaccount:app:deployment-manager
rbaclab_expect no delete services --namespace app --as=system:serviceaccount:app:deployment-manager
rbaclab_expect yes get pods --namespace kube-system --as=system:serviceaccount:app:deployment-manager
rbaclab_expect no delete pods --namespace kube-system --as=system:serviceaccount:app:deployment-manager
```

Expected results: the block creates seven objects (in `app` one ServiceAccount, two Roles and two RoleBindings; at cluster scope one ClusterRole and one ClusterRoleBinding), then prints three `PASS yes` and three `PASS no` lines. Pods across namespaces is the one requirement that needs a ClusterRoleBinding; everything else stays inside `app`.

</details>

**Card A: `cluster-admin` is the fastest safe grant.** Hypothetical scenario: an engineer troubleshooting an urgent deployment failure binds the `cluster-admin` ClusterRole to their developer ServiceAccount to bypass persistent permission errors quickly. They assume that granting complete administrative power is harmless during testing as long as the workload manifest only performs basic pod updates. Because the broad grant immediately silences authorization errors, they leave the binding in place, inadvertently granting the workload full control over all cluster Secrets, nodes, and RBAC policy.

<details>
<summary>Check your prediction</summary>

Failure layer: confusing temporary operational convenience with safe access delegation. Next action: replace the administrative binding with a tightly scoped Role or ClusterRole that specifies only the exact API groups, resources, and verbs required by the workload.

</details>

**Card B: A Role in `dev` also covers pods in `production`.** Hypothetical scenario: a developer defines a Role containing full verbs for pods in the `dev` namespace and expects those permissions to apply automatically across all application environments. They believe that because the underlying Pod resource schema and API group are identical across namespaces, a single namespace Role grants operational parity everywhere the service runs. When automated deployment pipelines attempt to inspect pods in `production`, the API server rejects the request with an HTTP 403 Forbidden error because the Role's authority ends at its namespace boundary.

<details>
<summary>Check your prediction</summary>

Failure layer: misunderstanding namespace scoping rules for Kubernetes Role objects. Next action: create an equivalent Role in `production`, or define a reusable ClusterRole and attach it within each target namespace using distinct RoleBindings.

</details>

**Card C: A ClusterRole always means cluster-wide access.** Hypothetical scenario: a security auditor notices that an application team's binding references the built-in `view` ClusterRole and immediately flags the configuration as a cluster-wide security violation. They assume that referencing any ClusterRole object inherently grants read access across all namespaces, nodes, and cluster resources without limitation. In reality, attaching a ClusterRole through a namespace-scoped RoleBinding restricts the granted permissions to the namespace where the binding resides.

<details>
<summary>Check your prediction</summary>

Failure layer: conflating the definition scope of a ClusterRole with the binding scope established by a RoleBinding. Next action: inspect the binding kind rather than just the roleRef; use a RoleBinding when reusing a ClusterRole within a single namespace, and reserve ClusterRoleBindings for true cluster-wide grants.

</details>

**Card D: If the Node authorizer has no opinion, the request is allowed.** Hypothetical scenario: a platform operator reviews control plane logs where an incoming API request from an external automation tool passes the Node authorizer without receiving an authorization grant. Convinced that an authorizer returning no opinion permits the API server to proceed with request execution, they assume downstream admission controllers will handle any remaining security checks. Because no later authorizer in the configured chain explicitly allows the request, the API server rejects the call with an authorization denial.

<details>
<summary>Check your prediction</summary>

Failure layer: misinterpreting authorizer abstention as an affirmative permission grant in chained authorization. Next action: ensure that at least one configured authorizer in the `--authorization-mode` chain (or the `--authorization-config` file) explicitly allows the subject, verb, and resource.

</details>

**Success Criteria**:

- [ ] Read the authorizer chain from the API server's flags and your own identity with `kubectl auth whoami`.
- [ ] Design namespace and cluster RBAC scopes for least-privilege team access.
- [ ] Implement Roles, ClusterRoles, RoleBindings, ClusterRoleBindings, and ServiceAccount bindings.
- [ ] Use a short-lived ServiceAccount token from `kubectl create token` and read the real Forbidden errors it produces.
- [ ] Diagnose Forbidden authorization failures with `kubectl auth can-i` and binding inspection, including subresources and the immutable `roleRef`.
- [ ] Evaluate privilege escalation risks from wildcards, built-in roles, aggregation, `bind`, `escalate`, `impersonate`, and Secrets.
- [ ] Compare RBAC, Node, and Webhook authorization modes when explaining your design choice.

### Cleanup

Remove only what Setup created: this run's kind cluster (which also removes every exercise object) and the run's private directory, including the ServiceAccount token and its kubeconfig. The function refuses to run unless this session created the cluster and `RBACLAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `RBACLAB_DIR`, so a directory and a name restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by its per-run name with the Docker provider and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's `kubectl` cache directories, the token, the CA file, both kubeconfigs, and the now empty directory. It never touches another kind cluster, your usual kubeconfig, or your own `kubectl` cache.

```bash
rbaclab_cleanup() {
  local clusters daemon recorded extra
  [[ ${RBACLAB_CREATED:-} == true && -n ${RBACLAB_CLUSTER:-} && -d ${RBACLAB_DIR:-} && -n ${RBACLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $RBACLAB_DIR =~ ^/tmp/cka-rbaclab\.[[:alnum:]]{8}$ ||
    $RBACLAB_CLUSTER != "cka-rbaclab-$(printf %s "${RBACLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$RBACLAB_DIR and $RBACLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$RBACLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$RBACLAB_DOCKER_ID" ]]; then
    echo "The daemon record $RBACLAB_DIR/docker-id is missing or differs from RBACLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run rbaclab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$RBACLAB_CLUSTER" --kubeconfig "$RBACLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $RBACLAB_DIR until deletion of $RBACLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$RBACLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $RBACLAB_CLUSTER; run rbaclab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$RBACLAB_DIR/cache" "$RBACLAB_DIR/cache-sa" &&
    rm -f -- "$RBACLAB_DIR/kubeconfig" "$RBACLAB_DIR/dev-sa.kubeconfig" "$RBACLAB_DIR/dev-sa.token" "$RBACLAB_DIR/ca.crt" &&
    if ! extra=$(find "$RBACLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $RBACLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$RBACLAB_DIR/docker-id" && rmdir -- "$RBACLAB_DIR" || { printf '%s\n' "$recorded" > "$RBACLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $RBACLAB_CLUSTER and $RBACLAB_DIR."
  unset RBACLAB_CREATED RBACLAB_CLUSTER RBACLAB_DIR RBACLAB_DOCKER_ID rbaclab_minor rbaclab_apiserver rbaclab_server rbaclab_ca
  unset -f rbaclab rbaclab_must_fail rbaclab_sa rbaclab_expect rbaclab_wait
}
if ! rbaclab_cleanup; then
  echo "rbaclab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected result: kind prints `Deleting cluster "cka-rbaclab-..."`, then the final line reads `Removed kind cluster cka-rbaclab-<suffix> and /tmp/cka-rbaclab.<suffix>.` There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. Deleting the cluster also ends every object and identity the tasks created, because they exist only inside this run's cluster, and the token stops working with it. If `rmdir` reports that the directory is not empty, you saved other files there; move them out, leave the `docker-id` file in place, and run the Cleanup block again. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `rm -f "$RBACLAB_DIR/kubeconfig" "$RBACLAB_DIR/kubeconfig.lock"` and run the Cleanup block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, recover in a new one with the `RBACLAB_DIR=...`, `RBACLAB_CLUSTER=...` and `RBACLAB_DOCKER_ID=...` lines Setup printed (if you no longer have them, `ls -d /tmp/cka-rbaclab.*` shows run directories, and each cluster name is `cka-rbaclab-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `RBACLAB_DOCKER_ID=$(<"$RBACLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone). Set the variables to those values, confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `RBACLAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and it deletes the cluster through the run's own kubeconfig, so kind never touches your usual kubeconfig. Do this only for a run directory and cluster you know this exercise created.

## Sources

Each entry names what it backs. Kubernetes behaviour was checked on 2026-11-30 against the current kubernetes.io pages (which serve the Kubernetes 1.37 documentation), the v1.37.0 source tag, and the 1.35 to 1.37 changelogs; kind behaviour against the kind v0.33.0 release notes and source. <!-- exam-version-literal: historical 1.35 1.37 -->

- [CKA Curriculum v1.37 (CNCF)](https://github.com/cncf/curriculum/blob/main/CKA_Curriculum_v1.37.pdf) — "Manage role based access control (RBAC)" under Cluster Architecture, Installation and Configuration (25%). <!-- exam-version-literal: example 1.37 -->
- [Authorization](https://kubernetes.io/docs/reference/access-authn-authz/authorization/) — the authorization modes, first-decision ordering and deny when every authorizer has no opinion, `AlwaysAllow,RBAC` behaving as `AlwaysAllow`, the `--authorization-config` file with `apiserver.config.k8s.io/v1` `AuthorizationConfiguration`, its webhook `failurePolicy`, `matchConditions` and reload rules, the ban on combining it with `--authorization-mode`, the `bind`, `escalate` and `impersonate` special verbs, and `kubectl auth can-i`.
- [Using RBAC Authorization](https://kubernetes.io/docs/reference/access-authn-authz/rbac/) — the four object kinds, `resourceNames` limits and field selectors, `nonResourceURLs`, immutable `roleRef`, aggregated ClusterRoles and their labels, auto-reconciliation and the `rbac.authorization.kubernetes.io/autoupdate` annotation, the user-facing roles (`edit` can read Secrets and run pods as any ServiceAccount; `view` cannot read Secrets, Roles or RoleBindings; `admin` cannot write ResourceQuota or the namespace), the escalation and bind restrictions with the `role-grantor` delegation pattern, ServiceAccount groups, and `kubectl auth reconcile`.
- [Node Authorization](https://kubernetes.io/docs/reference/access-authn-authz/node/) and [Admission Control: NodeRestriction](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#noderestriction) — `system:node:<nodeName>` in `system:nodes`, kubelets limited to their own Node object and bound pods, and NodeRestriction for kubelet writes.
- [User Impersonation](https://kubernetes.io/docs/reference/access-authn-authz/user-impersonation/) — the `impersonate` verb on users, groups, ServiceAccounts, UIDs and user extras, and constrained impersonation with `impersonate:<mode>` and `impersonate-on:<mode>:<verb>` and fallback to the `impersonate` verb.
- [Managing Service Accounts](https://kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/) and [Service Accounts](https://kubernetes.io/docs/concepts/security/service-accounts/) — the projected `kube-api-access` volume, TokenRequest tokens, no auto-generated token Secrets, the legacy token cleaner's one-year defaults, and `automountServiceAccountToken`.
- [Feature gates](https://kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/) — stages of `StructuredAuthorizationConfiguration` (stable since 1.32), `AuthorizeWithSelectors` and `AuthorizeNodeWithSelectors` (stable since 1.34), `ConstrainedImpersonation` (alpha 1.35, beta and default on since 1.36), and `AuthorizePodWebsocketUpgradeCreatePermission` (beta and default on since 1.35). <!-- exam-version-literal: historical 1.32 1.34 1.35 1.36 -->
- [Feature gates (removed)](https://kubernetes.io/docs/reference/command-line-tools-reference/feature-gates-removed/) — stages of the retired ServiceAccount token gates: `BoundServiceAccountTokenVolume` (stable 1.22), `LegacyServiceAccountTokenNoAutoGeneration` (beta and default on 1.24, stable 1.26) and `LegacyServiceAccountTokenCleanUp` (stable 1.30). <!-- exam-version-literal: historical 1.22 1.24 1.26 1.30 -->
- [Kubernetes feature gates, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go) and [API server feature gates, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/features/kube_features.go) — `AuthorizePodWebsocketUpgradeCreatePermission` still beta and default on, `ConstrainedImpersonation` beta, and no definition left for `AuthorizeWithSelectors`, `AuthorizeNodeWithSelectors` or `StructuredAuthorizationConfiguration`. [Pod subresource authorization, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/pod/rest/authorize.go) shows the extra `create` check on a request whose verb is `get`. <!-- exam-version-literal: example 1.37 -->
- [kube-apiserver authorization flags, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubeapiserver/options/authorization.go) — `--authorization-mode` defaulting to `AlwaysAllow` without `--authorization-config`, and the flags being mutually exclusive. [kubeadm control plane manifests, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/controlplane/manifests.go) — the default `Node,RBAC` mode. [kubeadm kubeconfig files, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/kubeconfig/kubeconfig.go) — `admin.conf` as `kubernetes-admin` in `kubeadm:cluster-admins`. <!-- exam-version-literal: example 1.37 -->
- [Default RBAC policy, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/auth/authorizer/rbac/bootstrappolicy/policy.go) — the `view` rules without Leases or Secrets, the `edit` rules with Secrets, `serviceaccounts/token` and Leases, and the aggregation labels that make `view` flow into `edit` and `edit` into `admin`. [RBAC escalation check, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/rbac/validation/rule.go) — `is attempting to grant RBAC permissions not currently held`. [Forbidden messages, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/handlers/responsewriters/errors.go) — `cannot <verb> resource "<resource>" in API group "<group>" in the namespace "<namespace>"`. [TokenRequest validation, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/authentication/validation/validation.go) — the 10-minute minimum. [x509 request authentication, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/authentication/request/x509/x509.go) — the `X509SHA256=` credential id. <!-- exam-version-literal: example 1.37 -->
- [kubectl auth can-i, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/auth/cani.go), [kubectl auth whoami, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/auth/whoami.go), [kubectl auth reconcile, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/auth/reconcile.go), [kubectl create token, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_token.go), [kubectl create role, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_role.go) and [kubectl create rolebinding, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_rolebinding.go) — `can-i` flags (`--list`, `--subresource`, `--all-namespaces`, `--quiet`), `yes` with exit 0 and `no` with exit 1, the namespace-scope warning and the `--list` columns; the `whoami` table; `--remove-extra-permissions` and `--remove-extra-subjects`; `--duration`; subresources in `--resource` and the resources allowed for `bind`, `escalate` and `impersonate`; and `failed to create rolebinding`. <!-- exam-version-literal: example 1.37 -->
- [kubectl auth can-i](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_can-i/), [kubectl auth whoami](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_whoami/), [kubectl auth reconcile](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_reconcile/) and [kubectl create token](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_token/) — the generated command references.
- [Role](https://kubernetes.io/docs/reference/kubernetes-api/rbac/role-v1/), [ClusterRole](https://kubernetes.io/docs/reference/kubernetes-api/rbac/cluster-role-v1/), [RoleBinding](https://kubernetes.io/docs/reference/kubernetes-api/rbac/role-binding-v1/) and [ClusterRoleBinding](https://kubernetes.io/docs/reference/kubernetes-api/rbac/cluster-role-binding-v1/) API references — the object fields used above.
- [Kubernetes v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md) — `create` required on `pods/exec`, `pods/attach` and `pods/portforward` for WebSocket requests behind the default-on gate (#134577), constrained impersonation (#134803), and `kubectl auth reconcile` retrying on conflict (#133323). [Kubernetes v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) — `ConstrainedImpersonation` promoted to beta and enabled by default (#137609). <!-- exam-version-literal: historical 1.35 1.36 -->
- [Version Skew Policy: kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl is supported within one minor version of `kube-apiserver`, so 1.36 to 1.38 for the 1.37 lab cluster. <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` digest used by the lab (also in `docs/pins/kubernetes.yaml`) and "You *must* use the `@sha256` digest"; [kind kubeconfig export, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/kubeconfig/kubeconfig.go) — the exported kubeconfig is read from `/etc/kubernetes/admin.conf`.

## Next Module

[Module 1.7: kubeadm Basics](../module-1.7-kubeadm/) - Uncover cluster bootstrapping, node join procedures, and control plane lifecycle management.
