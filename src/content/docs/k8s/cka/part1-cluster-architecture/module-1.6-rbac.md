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
> **Time to Complete**: The section index allocates 40-50 minutes to this module.
>
> **Prerequisites**: Module 1.1 (Control Plane), understanding of namespaces
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. The hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: example 1.37 -->

For a quick practice session, try the [quiz](#quiz) or one of the [prediction and transfer cases](#prediction-and-transfer).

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

Hypothetical scenario: a development platform hosts five product teams in one Kubernetes cluster, with each team isolated by namespace and each deployment pipeline running as its own ServiceAccount. One team asks for permission to restart pods, another asks for read-only access to production logs, and the monitoring stack asks to discover pods across every namespace. If the administrator grants `cluster-admin` to all those identities, their requests can succeed, but a stolen credential for any of the granted identities can authorize requests across the cluster.

RBAC is the mechanism that turns those informal requests into precise API permissions. Authentication identifies the caller. Authorization decides whether that identity may perform a verb such as `get`, `create`, or `delete` against a resource such as `pods`, `deployments`, `secrets`, or `rolebindings`. The Certified Kubernetes Administrator exam expects you to make that decision under time pressure.

**Lesson advice.** For each team's request, identify the subject, namespace, and verb before choosing a rule. Practise making that decision before you test the grant.

This module teaches RBAC as an operational design tool rather than a pile of YAML. You will build the same four RBAC object kinds used in real clusters, bind them to users, groups, and ServiceAccounts, test the result with impersonation and with a real ServiceAccount token, and reason about built-in roles, aggregation, and escalation controls. The goal is not to memorize every permission string; the goal is to read a Forbidden error and know exactly which scope, subject, role reference, or verb could explain it.

In a building with badge access, a Role or ClusterRole is the badge tier that says which rooms may be entered, while a RoleBinding or ClusterRoleBinding is the assignment that hands that badge tier to a person, group, or workload identity. A RoleBinding can assign a reusable ClusterRole in just one namespace.

**Lesson advice.** When you use the badge analogy, read the badge tier for the permissions and the assignment for the subject and scope.

## Authorization Pipeline: Who Decides?

Every Kubernetes API request enters the API server with a set of attributes: the authenticated user, optional groups, requested verb, API group, resource, namespace, resource name, and sometimes a non-resource URL such as `/metrics`. Authorization begins only after authentication has identified the caller, so RBAC is not a login system. It is the policy layer that answers whether an already identified subject can perform one requested action.

The API server can run several authorizers, and their order matters. The available modes are `Node`, `RBAC`, `Webhook`, `ABAC` (static, file-based policies), `AlwaysAllow`, and `AlwaysDeny`. The API server stops at the first allow or deny. If every authorizer has no opinion, it returns HTTP 403 Forbidden. RBAC returns either allow or no opinion.

Set the authorizer chain with the ordered `--authorization-mode` flag or with a file passed to `--authorization-config`. Kubeadm defaults to `--authorization-mode=Node,RBAC`. The structured file and the `--authorization-mode` or `--authorization-webhook-*` flags are mutually exclusive. A bare `kube-apiserver` defaults to `AlwaysAllow` when neither configuration is supplied.

**Lesson advice.** To identify the active authorizers on a kubeadm cluster, read the API server manifest.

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

The file lists authorizers in order. It supports several webhooks, a `failurePolicy` of `Deny` or `NoOpinion` for each one, and CEL `matchConditions` that control which requests reach each webhook.

<details>
<summary>Version and reload behavior</summary>

Structured authorization configuration has been stable since Kubernetes 1.32. The API server reloads the configuration when it changes. A reload can reorder Node and RBAC authorizers. It requires the same set of non-webhook authorizer types. <!-- exam-version-literal: historical 1.32 -->

</details>

RBAC permissions are additive, which means there is no deny rule you can place in a Role to cancel a permission granted somewhere else. If Alice has one binding that grants `get` on pods and another binding that grants `delete` on pods, Alice has both powers. With additive rules, reducing access means removing or narrowing the grants that provide it.

Admission control runs after a request passes authorization. A user may have RBAC permission to create pods and still have a pod rejected by Pod Security, quota, or image policy. Both authorization and admission can return Forbidden.

**Lesson advice.** Read the error details before changing an access grant.

The chain `AlwaysAllow,RBAC` has the same effect as `AlwaysAllow` alone. The first authorizer allows every request, so the API server never consults RBAC.

**Lesson advice.** Read the order of the chain before you rely on any authorizer it names.

Node authorization handles kubelet requests. Kubelets identify as `system:node:<nodeName>` in the `system:nodes` group. The Node authorizer limits a kubelet's Node and Pod reads to its own Node object and the Pods bound to it. Pair it with `NodeRestriction` to limit the kubelet's writes to its own Node and assigned Pods.

<details>
<summary>Selector-aware Node authorization history</summary>

The selector-aware check reached GA in Kubernetes 1.34. Kubernetes 1.37 always applies it. The former `AuthorizeNodeWithSelectors` and `AuthorizeWithSelectors` gates no longer appear in the v1.37.0 source. <!-- exam-version-literal: historical 1.34 1.37 -->

</details>

Webhook authorization delegates the decision to an external HTTP service. That can be useful when a cluster must integrate with a central policy engine or a corporate authorization service, but it also puts a synchronous dependency in the request path. If the webhook is slow, unavailable, or configured with the wrong failure behavior, ordinary API requests can become slow or fail even when the RBAC objects inside the cluster look correct.

Do not confuse Webhook authorization with validating or mutating admission webhooks. Authorization webhooks answer whether a request is allowed at all, before persistence and before admission changes the object. Admission webhooks evaluate the object after authorization has already allowed the operation, which means they are good for policy about object shape but not a replacement for correct RBAC on who may call the API.

**Pause and predict:** Consider an API server configured with the chained authorization modes `--authorization-mode=Node,RBAC,Webhook`. A kubelet request may be approved immediately by Node authorization before RBAC is evaluated, whereas an engineer requesting namespace resources usually passes through Node authorization to RBAC. What outcome do you expect if an incoming API request is evaluated across all three configured modules and every authorizer returns no opinion?

<details>
<summary>Check your prediction</summary>

The default outcome is deny. Kubernetes requires at least one authorizer in the configured chain to explicitly allow the request; if every authorizer abstains or returns no opinion, the API server rejects the call with an HTTP 403 Forbidden status code.

</details>

A Forbidden error on `kubectl get pods -n dev` might be caused by a missing RoleBinding, an incorrect subject, a Role in the wrong namespace, or an API group mismatch. A kubelet request may be subject to Node authorization. An aggregated API server can delegate the authorization decision to the Kubernetes API server through a SubjectAccessReview.

**Lesson advice.** Identify the caller and the authorizer that evaluated the request before changing a Role or binding.

## RBAC Objects: Scope, Rules, and API Groups

The RBAC API has four object kinds, all in the `rbac.authorization.k8s.io` API group. Roles and ClusterRoles define permissions, while RoleBindings and ClusterRoleBindings attach those permissions to subjects.

**Lesson advice.** Identify the requested namespace and subject before choosing a role and binding.

| Resource | Scope | Purpose |
|----------|-------|---------|
| **Role** | Namespace | Grants permissions within a namespace |
| **ClusterRole** | Cluster | Defines rules that can be bound in one namespace or cluster-wide |
| **RoleBinding** | Namespace | Grants a Role or ClusterRole's permissions within the binding's namespace |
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

A resource rule specifies the API group, resource, and verb. The API group identifies the API family, the resource identifies the object collection or subresource, and the verb identifies the operation. If any part is wrong, the rule may look reasonable to a human while failing to match the actual request the API server is evaluating.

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

The common read-only group is `get`, `list`, and `watch`, and you will see that combination constantly in viewer roles and monitoring roles. Read-write access usually adds `create`, `update`, `patch`, and `delete`, while full control uses `*` for all verbs. Wildcards can also grant verbs and resources introduced after you create the role.

**Lesson advice.** If you use wildcards to explore permissions, keep that experiment in a lab. In a shared cluster, name the verbs and resources the identity needs.

Kubernetes verbs describe API operations. A command such as `kubectl logs` checks `get` on the `pods/log` subresource, while `kubectl scale` checks the `scale` subresource for a workload type. Each subresource needs its own rule match. A rule for `pods` alone does not grant access to `pods/log` or `pods/exec`.

**Lesson advice.** When a command fails unexpectedly, check which resource or subresource the API server authorizes before changing the rule.

The `bind` verb controls whether a user can create a binding that references a role whose permissions they do not already possess. The `escalate` verb controls whether a user can create or update a Role or ClusterRole with permissions beyond their own. The `impersonate` verb allows a caller to act as another user, group, or ServiceAccount for API requests.

**Lesson advice.** When reviewing a grant, check what the special verbs `bind`, `escalate`, and `impersonate` let the caller do.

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

The ClusterRole is the correct place for Node permissions because Nodes are not namespaced. If you tried to put `nodes` in a Role, the object might be accepted, but the rule cannot authorize a cluster-scoped Node request inside a namespace.

**Lesson advice.** Check the `NAMESPACED` column in `kubectl api-resources` before choosing a Role or ClusterRole.

**Pause and predict:** You create a Role with `verbs: ["get", "list"]` for `resources: ["pods"]` in namespace `dev`. Before executing any commands or testing permissions with impersonation, predict whether the bound user can view pods in `production`, list cluster-wide Nodes, or watch pod changes in `dev`.

<details>
<summary>Check your prediction</summary>

The user cannot see pods in `production`, cannot list Nodes, and cannot watch pod changes in `dev`. This binding grants only `get` and `list` on Pods in `dev`. Authorization checks the API group as well as the resource and verb.

</details>

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: developer
  namespace: dev
rules:
  # All verbs on Pods and the two listed subresources
  - apiGroups: [""]
    resources: ["pods", "pods/log", "pods/exec"]
    verbs: ["*"]

  # All verbs on Deployments and ReplicaSets
  - apiGroups: ["apps"]
    resources: ["deployments", "replicasets"]
    verbs: ["*"]

  # Services: read, create, and delete
  - apiGroups: [""]
    resources: ["services"]
    verbs: ["get", "list", "create", "delete"]

  # ConfigMaps: read only
  - apiGroups: [""]
    resources: ["configmaps"]
    verbs: ["get", "list"]

  # This Role contains no rule for Secrets
```

Multiple rules let you express different permission levels for different API groups without creating a separate Role for every resource. Notice that `pods`, `services`, and `configmaps` use the empty core API group, while `deployments` and `replicasets` use `apps`. This Role grants no direct API access to Secrets, though another binding could grant it. Developers can still read namespace Secrets indirectly by creating Pods or Deployments that mount them.

The `resourceNames` field can restrict a rule to specific existing object names, such as permitting updates only to a ConfigMap called `frontend-config`. You cannot restrict top-level `create` or `deletecollection` requests by resource name. For top-level `create`, the authorizer might not know the new object's name when it evaluates the request.

**Lesson advice.** Use `resourceNames` if the update grant should cover only the `frontend-config` ConfigMap.

A ClusterRole can name API server paths in `nonResourceURLs`. These permissions apply to API server paths that are not Kubernetes objects, such as `/healthz`, `/livez`, `/readyz`, or `/metrics`. Because non-resource URLs are not namespaced, a namespace Role cannot grant them, and the correct design is a ClusterRole bound with a ClusterRoleBinding to the identity that needs that endpoint.

Named resources are another place where request shape matters. If you restrict a rule with `resourceNames`, a request that lists or watches a collection matches only when it includes a `metadata.name` field selector for the allowed name.

**Lesson advice.** If a caller needs to list or watch under a `resourceNames` restriction, check that it can send the required selector.

| API Group | Resources |
|-----------|-----------|
| `""` (core) | pods, services, configmaps, secrets, serviceaccounts, namespaces, nodes, persistentvolumes |
| `apps` | deployments, replicasets, statefulsets, daemonsets |
| `batch` | jobs, cronjobs |
| `networking.k8s.io` | networkpolicies, ingresses |
| `rbac.authorization.k8s.io` | roles, clusterroles, rolebindings, clusterrolebindings |
| `storage.k8s.io` | storageclasses, volumeattachments |
| `coordination.k8s.io` | leases |

**Pause and predict:** Before you run `kubectl api-resources`, write down the API group you expect to see for Deployments. Then compare it with the `APIVERSION` column.

<details>
<summary>Check the Deployment API group</summary>

```bash
# Find the API group for Deployments
kubectl api-resources | grep deployment
# NAME         SHORTNAMES   APIVERSION   NAMESPACED   KIND
# deployments  deploy       apps/v1      true         Deployment
#                           ^^^^
#                           API group is "apps"
```

The `apps/v1` value identifies `apps` as the group and `v1` as the version. An RBAC rule for Deployments therefore needs `apiGroups: ["apps"]`. Use `apiGroups: [""]` for resources in the core API group.

</details>

## Bindings, Subjects, and Workload Identity

RBAC subjects are the identities that receive permissions. A subject can be a User, a Group, or a ServiceAccount; Kubernetes itself does not store ordinary User objects, so those names come from the authentication layer. A ServiceAccount subject names the account. In a RoleBinding, an omitted subject namespace means the binding's own namespace. A cross-namespace subject or a ServiceAccount subject in a ClusterRoleBinding must specify its namespace.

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

The `roleRef` field is immutable once a binding is created: the API server rejects an update that changes it, so a binding that points at the wrong role must be deleted and recreated. The subject list can be edited in place (`kubectl set subject` adds a subject). That separation lets you delegate maintenance of the subject list without letting that person change the role the binding grants.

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

One binding can contain multiple subjects.

**Lesson advice.** To review a binding like `dev-team-access`, read its entire subject list, including any team group and pipeline account. If their access is managed separately, give the human and workload subjects separate bindings so you can change one list independently.

**Pause and predict:** Suppose you must grant a developer read-only access to pods in the `staging` namespace without allowing any access to pods running in `production`. Which RBAC resource strategies allow you to fulfill this requirement, and how can you structure the definition so that the permissions remain strictly namespace-scoped?

<details>
<summary>Check your prediction</summary>

You can create a `pod-reader` Role in `staging` and bind it with a RoleBinding in `staging`, or you can create a reusable ClusterRole with pod-reading rules and bind it using a RoleBinding in `staging`. Both strategies keep the grant namespace-scoped.

**Lesson advice.** When several namespaces need the same rules, share one ClusterRole and keep the RoleBinding in each target namespace.

</details>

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

ServiceAccounts provide identity for pods and controllers. A pod that does not set `.spec.serviceAccountName` is assigned the `default` ServiceAccount in its namespace by the ServiceAccount admission controller. Its RBAC username is `system:serviceaccount:<namespace>:<name>`, and it belongs to the groups `system:serviceaccounts` and `system:serviceaccounts:<namespace>`, so a binding to either group grants every ServiceAccount (in the cluster, or in that namespace) at once. With RBAC enabled, that identity starts with only the default API discovery permissions.

**Lesson advice.** Check grants to both ServiceAccount groups when you review the default ServiceAccount's permissions.

```bash
# List ServiceAccounts
kubectl get serviceaccounts
kubectl get sa

# Every namespace has a "default" ServiceAccount
kubectl get sa default -o yaml
```

```bash
# Create a ServiceAccount
kubectl -n default create serviceaccount myapp-sa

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

**Lesson advice.** Give a workload a dedicated ServiceAccount and bind permissions to that identity. Use the full `system:serviceaccount:<namespace>:<name>` in a Forbidden error to find the binding. Give the app and its deployment pipeline separate ServiceAccounts when they need different permissions.

When token automounting is on, the kubelet mounts a projected volume named `kube-api-access-<suffix>` at `/var/run/secrets/kubernetes.io/serviceaccount`. It uses the TokenRequest API to obtain a short-lived token and refreshes the token before it expires.

For a test outside a Pod, use `kubectl create token <name>`. The `--duration` flag requests a lifetime. The API server rejects requests below 10 minutes and may issue a token with a different lifetime.

<details>
<summary>Why a new ServiceAccount has no token Secret</summary>

Kubernetes stopped automatically generating long-lived token Secrets for new ServiceAccounts by default in v1.24. The legacy token cleaner, stable since v1.30, marks unused auto-generated token Secrets invalid before deleting them. Each stage defaults to one year. Manually created `kubernetes.io/service-account-token` Secrets still supply long-lived credentials without automatic expiration. Use a TokenRequest unless a workload explicitly needs a long-lived token. <!-- exam-version-literal: historical 1.24 1.30 -->

</details>

A pod can use a ServiceAccount for image pull Secrets while setting `automountServiceAccountToken: false`.

**Lesson advice.** If the pod makes no Kubernetes API calls, disable token mounting to keep the automatically projected credential out of the pod.

```bash
# Create the Role if not already created above
kubectl -n default create role pod-reader \
  --verb=get,list,watch \
  --resource=pods

# Bind it to the ServiceAccount
kubectl -n default create rolebinding myapp-pod-reader \
  --role=pod-reader \
  --serviceaccount=default:myapp-sa
#                  ^^^^^^^^^^^^^^^^^
#                  namespace:name format

# Mint a short-lived token for a test outside a pod (printed to stdout)
kubectl -n default create token myapp-sa --duration=10m
```

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: myapp
  namespace: default
spec:
  serviceAccountName: myapp-sa    # Use this ServiceAccount
  containers:
  - name: myapp
    image: nginx
```

A RoleBinding in `production` can bind a ServiceAccount from `cicd`, but the subject must explicitly say `namespace: cicd`; otherwise the binding may point at the wrong identity or at a ServiceAccount that is not used by the pod.

**Lesson advice.** When a pipeline reports Forbidden, compare the pod's ServiceAccount name and namespace with the RoleBinding subject before you change the Role.

## Built-In Roles, Aggregation, and Escalation Guards

Kubernetes installs default ClusterRoles and ClusterRoleBindings. It provides roles such as `cluster-admin`, `admin`, `edit`, and `view` for administrators to bind to users, groups, or ServiceAccounts. Among the defaults, a `system:` prefix indicates that the control plane manages the object directly.

**Lesson advice.** Check what a `system:` role grants before editing it.

| ClusterRole | Permissions |
|-------------|-------------|
| `cluster-admin` | Full access to everything (superuser); bound by default to the `system:masters` group |
| `admin` | Read/write most resources in a namespace, including Roles and RoleBindings there; no write access to ResourceQuota or the namespace itself |
| `edit` | Read/write most namespaced objects, including Secrets; no access to Roles or RoleBindings |
| `view` | Read-only access to most namespaced objects; no Secrets, Roles, or RoleBindings |

The `cluster-admin` role is the superuser role, and a ClusterRoleBinding to it is effectively full cluster control. The `admin` role is normally granted through a RoleBinding in a namespace, where it gives broad namespace administration, including delegating access with namespace RoleBindings, without granting cluster-scoped resource control. The `edit` role allows most namespace object changes but no RBAC objects, while `view` is read-only and intentionally excludes Secrets because readable Secrets often mean usable credentials.

`edit` can read Secrets, create pods that run as any ServiceAccount in the namespace, and request tokens for those ServiceAccounts, so the Kubernetes documentation warns that it can be used to gain the API access of any ServiceAccount in the namespace.

**Lesson advice.** Before delegating namespace administration, review the ServiceAccounts, Secrets, and admission controls already there.

```bash
# List ClusterRoles whose names do not start with system:
kubectl get clusterroles | grep -v "^system:"

# Inspect a ClusterRole
kubectl describe clusterrole edit
```

The API server auto-reconciles default RBAC objects at startup when RBAC is active. It restores missing rules and subjects so default access keeps working across upgrades. Extra rules and subjects persist. The annotation `rbac.authorization.kubernetes.io/autoupdate: "false"` opts the object out of restoration, including missing permissions added to the defaults in later releases.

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

A ClusterRole labeled to aggregate into `view` grants every subject with `view` access to the new rules wherever `view` is bound. A label aggregating into `edit` may grant mutation across many namespaces.

**Lesson advice.** Before changing an aggregation label, check the bindings of the roles that will inherit the rule.

Kubernetes includes explicit escalation prevention for RBAC administration. A user can create or update a Role or ClusterRole only if they already have every permission contained in the new role, unless they have the special `escalate` verb for that RBAC resource type. Similarly, a user can create or update a binding only if they already hold the referenced role's permissions at the scope of the binding, unless they have the `bind` verb for that role.

That guard prevents a namespace developer from granting themselves `cluster-admin` just because they can create RoleBindings. It also explains a Forbidden response when the caller can create the `rolebindings` resource but cannot bind the ClusterRole named in `roleRef`. The API server reports `user "<name>" (groups=[...]) is attempting to grant RBAC permissions not currently held:`, followed by the missing rules.

**Lesson advice.** When diagnosing this case, inspect both the permission to create bindings and the caller's authority to bind the referenced role.

Privilege escalation prevention applies at the API server, so it protects both declarative manifests and imperative `kubectl create rolebinding` commands. A GitOps controller, package installer, or human operator still presents an identity, and that identity must be authorized for the role or binding it is trying to create.

**Lesson advice.** When an installation guide asks for `bind` or `escalate`, review the permissions that the installer could delegate before approving the grant.

Impersonation allows the API server to evaluate a request as a different identity. The plain `impersonate` verb applies to `users`, `groups`, and `serviceaccounts` in the core API group, and to `uids` and `userextras` in `authentication.k8s.io`.

**Lesson advice.** Review an impersonation grant on a privileged identity as delegation of that identity's API access.

<details>
<summary>How constrained impersonation limits a support identity</summary>

Constrained impersonation checks two permissions.

1. **Identity.** In `authentication.k8s.io`, grant a mode-specific verb such as `impersonate:user-info` on `users` or `impersonate:serviceaccount` on `serviceaccounts`.

   **Lesson advice.** Use `resourceNames` to select the intended identity.

2. **Action.** In the target resource's own group, grant `impersonate-on:<mode>:<verb>`. To let a support identity list Pods as one ServiceAccount, put `impersonate-on:serviceaccount:list` on `pods` in `""`. For a support identity authorized to create Deployments instead, the corresponding action check uses `impersonate-on:serviceaccount:create` on `deployments` in `apps`.

The API server checks constrained impersonation first and can fall back to a plain `impersonate` grant. The feature entered alpha in Kubernetes 1.35 and beta with the default enabled in 1.36. <!-- exam-version-literal: historical 1.35 1.36 -->

</details>

## Testing and Debugging Permissions

A Forbidden response can follow a mismatch in the identity, the binding scope, or the requested resource. For a namespaced resource, a Kubernetes Forbidden authorization message names the user, verb, resource, API group, and namespace. Use those fields to trace the matching bindings and rules. If the error says Alice cannot list `pods` in API group `""` in the namespace `default`, do not start with Deployments or ClusterRoles for Nodes; start with pod list permissions in that namespace.

**Pause and predict:** You bind two roles to the same user in one namespace. One grants `get` on pods and the other grants `delete`. Which actions can the user take? How would you remove just the delete permission?

<details>
<summary>Trace the two grants</summary>

The user receives both permissions because RBAC is additive. To remove `delete` in this example, remove the binding that grants it or replace that binding with one that grants rules without `delete`. RBAC has no rule that cancels a grant from another binding.

</details>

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

The `kubectl auth can-i` command wraps Kubernetes authorization review APIs, including self reviews and impersonated checks. The result reports the API server's decision for one request. It prints `yes` and exits 0, or prints `no` (sometimes followed by a reason) and exits 1; an error such as a failed impersonation also exits 1 but prints nothing on standard output, so a script must read the output as well as the exit status.

**Lesson advice.** Read the Role and binding YAML alongside the result. Run the same check before and after a policy change to see whether it changed the decision.

```bash
# Check your own permissions
kubectl auth can-i create pods
kubectl auth can-i delete deployments.apps
kubectl auth can-i '*' '*'  # Can I do everything in the current namespace?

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

Impersonation checks require permission to impersonate the target identity. A failed impersonation check can be a denial of that permission. For ServiceAccount checks, use the full `system:serviceaccount:<namespace>:<name>` identity. An `--as=myapp-sa` check tests an ordinary user named `myapp-sa`.

```bash
# What can I do in this namespace?
kubectl auth can-i --list

# What can alice do?
kubectl auth can-i --list --as=alice

# What can a ServiceAccount do?
kubectl auth can-i --list --as=system:serviceaccount:default:myapp-sa
```

The list form prints a table with the columns `Resources`, `Non-Resource URLs`, `Resource Names`, and `Verbs`. It is useful for broad audits, but it can be noisy because permissions from several bindings are merged. A focused check such as `kubectl auth can-i get secrets -n production --as=...` is better when you have a single expected action.

**Lesson advice.** Use the list form when you suspect a wildcard, built-in role, or ClusterRoleBinding has granted more than intended.

Rules reviews also have a blind spot: they show the effective permissions the API server can summarize, not necessarily the organizational reason those permissions exist. If a user inherits access through several groups, the output may tell you that `delete pods` is allowed without naming the ticket, team, or business owner behind the grant.

**Lesson advice.** Pair command output with binding inspection and your identity provider's group membership when you perform a real access review.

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

`kubectl auth reconcile -f <file>` creates missing Roles, ClusterRoles, and bindings and adds missing rules and subjects. It preserves extra permissions unless you pass `--remove-extra-permissions`. With an unchanged `roleRef`, it preserves extra subjects unless you pass `--remove-extra-subjects`. If `roleRef` changes, `kubectl` deletes and recreates the binding with only the subjects in the manifest. Anyone omitted loses that binding's grant even without `--remove-extra-subjects`.

Hypothetical scenario: a CI/CD pipeline cannot deploy to `production`, and `kubectl auth can-i create deployments.apps -n production --as=system:serviceaccount:cicd:pipeline` returns `no`. The likely search path is subject namespace, RoleBinding namespace, Role API group, and deployment resource spelling. If the RoleBinding lives in `production` but the subject accidentally says `namespace: production`, the binding points at `system:serviceaccount:production:pipeline`, not the real pipeline identity in `cicd`.

`exec`, `attach`, and `port-forward` connect to the `pods/exec`, `pods/attach`, or `pods/portforward` subresource. SPDY sends a POST and needs `create`. WebSocket sends a GET and needs `get`. The default-on `AuthorizePodWebsocketUpgradeCreatePermission` gate also requires `create` for the WebSocket request. **Kubernetes 1.38 difference:** 1.38 locks this gate on, so the `create` check can no longer be switched off and `get` alone on these subresources is never enough to open a stream ([1.38 changelog](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L467)). kubectl 1.38 also drops its two WebSocket opt-out variables, `KUBECTL_REMOTE_COMMAND_WEBSOCKETS` and `KUBECTL_PORT_FORWARD_WEBSOCKETS`: it always uses WebSocket, with SPDY as the fallback ([1.38 changelog](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L479)). <!-- exam-version-literal: example 1.38 -->

<details>
<summary>Why an older streaming rule can fail after an upgrade</summary>

Current `kubectl` versions try WebSocket first. Before Kubernetes 1.35, the WebSocket path checked `get` alone. Kubernetes 1.35 added the `create` check, with the feature gate beta and enabled by default through 1.37. An older `get`-only streaming rule can fail after the upgrade, while ordinary Pod reads still work. <!-- exam-version-literal: historical 1.35 1.37 -->

</details>

A user who can exec into a container may read environment variables, inspect mounted files, and run commands with the container's Linux permissions.

**Lesson advice.** Treat streaming subresources as interactive access. Give `pods/exec` its own role when only some responders need it.

```yaml
# FRAGILE: get alone let kubectl's WebSocket path through before the 1.35 change,
# and still does on a 1.35 to 1.37 API server that turns AuthorizePodWebsocketUpgradeCreatePermission off
- apiGroups: [""]
  resources: ["pods/exec"]
  verbs: ["get"]

# CORRECT: SPDY (POST) needs create; WebSocket (GET) needs get and, with the gate on, create
- apiGroups: [""]
  resources: ["pods/exec", "pods/attach", "pods/portforward"]
  verbs: ["get", "create"]
```

The SPDY path checks `create` when it starts a streaming request. The older WebSocket upgrade path checked `get`, which let a `get`-only role exec into pods before the additional check. Granting both `get` and `create` works on either transport and with the gate on or off, so it is the rule to write. `kubectl auth can-i create pods --subresource=exec -n <namespace> --as=<subject>` checks the `create` grant on `pods/exec` without a running pod.

When working through a scenario, write down the caller, verb, API group, resource, and namespace. Those fields tell you which rule to check and where its binding must apply.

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

This developer access scenario uses the built-in `edit` ClusterRole through a namespace RoleBinding. The grant covers a broad set of resources inside `development`, including Secrets.

**Lesson advice.** Check whether those resources fit the risk of the identity receiving the grant. Use a narrower Role for a controller that only updates Deployments.

```bash
# ServiceAccount for monitoring tools
kubectl create serviceaccount monitoring -n monitoring

# Cluster-wide read access
kubectl create clusterrolebinding monitoring-view \
  --clusterrole=view \
  --serviceaccount=monitoring:monitoring
```

The monitoring scenario uses a ClusterRoleBinding because the ServiceAccount needs read access across namespaces. If it only reads Pods, use a custom ClusterRole limited to Pod reads. If it also needs Nodes or a metrics endpoint, name those permissions separately. The default `view` role includes many namespaced resources and does not include Node access.

```bash
# Create a role for Deployments, Services, and ConfigMaps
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

These two checks confirm Pod reads and rule out the tested delete operation. Add a check for the same read in a different namespace to verify the binding boundary.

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

Use `kubectl auth can-i` as a design test, not only as a break-glass diagnostic. After creating a role, test at least one expected allow, one expected deny, and one namespace boundary. These checks can reveal a binding that targets the wrong subject or a ClusterRoleBinding that turns a namespace requirement into a cluster-wide grant.

Use short-lived credentials. `kubectl create token --duration` and projected pod tokens expire on their own, while a manually created token Secret lives until someone deletes it; when you must hand a token to a person or a test, mint it with a short duration and keep it out of shared files.

Avoid binding `cluster-admin` to application ServiceAccounts. When a controller installation fails with Forbidden, use the rejected API request to identify the missing resource and verb. Add only the permissions the controller needs for reconciliation.

Avoid wildcard rules for long-lived production identities unless you have a deliberate platform-level reason. A wildcard on verbs or resources grants future API surface as the cluster evolves, including CRDs installed later. If you need a temporary wildcard for diagnosis, record it as temporary work, remove it quickly, and replace it with explicit verbs and resources before considering the incident closed.

Avoid editing `system:` ClusterRoles by hand. Auto-reconciliation may restore missing default permissions, and an incorrect change can break control-plane components before it is reverted. If you need to extend user-facing roles for custom resources, use ClusterRole aggregation labels; if you need a platform-specific component role, create a separate named ClusterRole and bind it explicitly.

Avoid treating RBAC as a network security boundary. RBAC controls API server actions, not pod-to-pod traffic, process privileges inside a container, or filesystem access inside a mounted volume. Pair it with NetworkPolicy, Pod Security, admission controls, image policy, and secret management, because a pod with no RBAC permission can still do damage through other paths if those layers are absent.

## Decision Framework

Start every RBAC decision by writing the request sentence: subject, verb, API group, resource, namespace, and resource name if relevant. For example, `system:serviceaccount:cicd:pipeline` needs `create` on `deployments.apps` in `production`. That sentence tells you whether the role must be namespaced, whether the binding must cross a ServiceAccount namespace, and whether a built-in role is too broad.

Choose a Role when the permission is unique to one namespace and unlikely to be reused. Choose a ClusterRole when the permission touches cluster-scoped resources, non-resource URLs, or a reusable permission profile for namespaced resources. Choose a RoleBinding when the grant should apply in one namespace, even if the referenced role is a ClusterRole, and choose a ClusterRoleBinding only when the grant must apply cluster-wide.

When the subject is a human, prefer group bindings from the authentication provider over many individual user bindings. Group bindings let identity management systems handle joiner and leaver workflows while Kubernetes keeps a stable policy object. Individual user bindings are still useful for exam tasks, short-lived break-glass access, and small clusters, but they age poorly when teams change.

When the subject is a workload, bind the exact ServiceAccount used by the pod or controller. A RoleBinding in the target namespace defaults an omitted ServiceAccount subject namespace to that namespace. Set it explicitly for a pipeline that runs in a different namespace. The subject namespace identifies the identity. The binding namespace identifies where the grant applies.

When the request involves `pods/exec`, `pods/attach`, `pods/portforward`, `pods/log`, `deployments/scale`, or any other subresource, name the subresource explicitly. Kubernetes authorizes a subresource as its own request attribute. For the streaming connection subresources, grant `create` as well as `get`: the API server checks `create` on both transports unless the `AuthorizePodWebsocketUpgradeCreatePermission` gate is turned off, which Kubernetes 1.38 no longer allows. <!-- exam-version-literal: example 1.38 -->

When an existing built-in role looks close, inspect it before binding it. The `view` role avoids Secrets, `edit` can read Secrets and run pods as any ServiceAccount in the namespace, and `admin` is broader still inside a namespace because it can also manage Roles and RoleBindings there. The correct decision is based on the caller's operational task, not on the friendly name of the built-in role.

Treat `create` on `rolebindings` plus `bind` on a role as permission to grant that role to yourself. `resourceNames` limits which roles the caller can bind, but the caller chooses the subjects. If delegation must exclude the caller, enforce subject restrictions separately with an admission policy.

## Did You Know?

1. RBAC entered beta in Kubernetes v1.6 and reached general availability in Kubernetes v1.8, released in September 2017.
2. The RBAC API uses four object kinds: Role, ClusterRole, RoleBinding, and ClusterRoleBinding.
3. Pods have received short-lived, automatically rotated projected ServiceAccount tokens by default since Kubernetes v1.22, and since v1.24 Kubernetes no longer creates a long-lived token Secret for every ServiceAccount. <!-- exam-version-literal: historical 1.22 1.24 -->
4. Kubeadm adopted the Node authorizer in v1.7. Its selector-aware refinement reached GA in Kubernetes v1.34 and limits each kubelet to reading its own Node object and the Pods bound to it. <!-- exam-version-literal: historical 1.34 -->

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Wrong `apiGroup` | The Role looks correct, but the request uses another API group | Check `kubectl api-resources` and use `apps` for Deployments, `batch` for Jobs, and `""` for core resources |
| Missing namespace in binding | The binding is created in the wrong namespace or grants access somewhere unexpected | Always verify `-n <namespace>` on RoleBindings and test the intended namespace with `kubectl auth can-i` |
| Forgetting ServiceAccount namespace | The RoleBinding subject points at the wrong workload identity | Use the strict `namespace:name` format in commands and the `namespace:` field in YAML subjects |
| Testing a ServiceAccount with `--as=<name>` | `kubectl` impersonates an ordinary user of that name, which no ServiceAccount binding matches | Use `--as=system:serviceaccount:<namespace>:<name>` and confirm the identity with `kubectl auth whoami --as=...` |
| Using Role for cluster resources | Namespaced Roles cannot authorize requests for Nodes, PersistentVolumes, or non-resource URLs | Use a ClusterRole for cluster-scoped resources and bind it with the narrowest suitable binding |
| Empty apiGroup not quoted | The rule omits the empty string that names the core API group | Use `apiGroups: [""]` with explicit quotes for core resources |
| Missing `create` verb on exec/attach subresources | The API server checks `create` on `pods/exec`, `pods/attach`, and `pods/portforward` for both SPDY and WebSocket requests while the default-on gate is enabled | Grant `get` and `create` on those subresources when interactive access is intended |
| Trying to change a binding's `roleRef` | `roleRef` is immutable, so the update is rejected | Review the full subject list before recreating the binding, manually or with `kubectl auth reconcile`. Only the listed subjects receive the new grant |
| Overly broad `cluster-admin` | The built-in role grants wider permissions than the workload requires | Replace it with a custom ClusterRole, then test expected allows and denies |
| Using `AlwaysAllow,RBAC` | The flag mentions RBAC, but the earlier authorizer approves everything first | Remove `AlwaysAllow` from production authorization chains and verify the active API server configuration |

## Quiz

<details>
<summary>1. Your company has five development teams, each with its own namespace. All teams need read/write Deployments, Services, and ConfigMaps, but no Secrets. What is the most maintainable RBAC design?</summary>

**Lesson advice.** Create one reusable ClusterRole with the shared permissions and no Secret rules. In each namespace, bind it to the relevant team group with a RoleBinding. Check the binding kind and namespace during review. Use separate Roles if each team needs to update its rules independently.

A binding's `roleRef` identifies the ClusterRole while the binding itself determines the scope. A ClusterRoleBinding would grant the permissions across all namespaces, and the built-in `edit` role includes Secrets. RBAC alone cannot meet the no-Secrets requirement. Deployment writers can change Pod templates to mount Secrets or use a more privileged ServiceAccount. Enforce admission policies that restrict those choices or isolate sensitive workloads and Secrets in a separate namespace.

</details>

<details>
<summary>2. A CI/CD ServiceAccount named <code>pipeline</code> in <code>cicd</code> needs to create Deployments in <code>production</code>, but <code>kubectl auth can-i</code> returns <code>no</code>. The Role exists in <code>production</code>. What do you inspect first?</summary>

**Lesson advice.** Check the ServiceAccount subject namespace in the RoleBinding in `production`, then inspect the API group in its Role. Confirm that the test used `--as=system:serviceaccount:cicd:pipeline`.

The subject should identify `namespace: cicd` and `name: pipeline`, while the Role rule for Deployments should use `apiGroups: ["apps"]`. If the subject namespace is omitted or set to `production`, the binding points at a different identity. If the API group is `""`, the rule does not match Deployments.

</details>

<details>
<summary>3. A monitoring ServiceAccount has a ClusterRoleBinding to <code>cluster-admin</code>, but it only needs to read pod and node information. How do you evaluate and replace that risk?</summary>

`cluster-admin` gives the monitoring pod full control over RBAC, Secrets, workloads, and cluster-scoped objects, so compromise of the monitoring pod becomes cluster compromise. Replace it with a custom ClusterRole that grants only the needed read verbs and resources, then bind that ClusterRole to the monitoring ServiceAccount. Test with `kubectl auth can-i --as=system:serviceaccount:monitoring:monitoring` for required and forbidden actions, using `--all-namespaces` for cluster-scoped resources such as nodes. This evaluates privilege escalation risk from built-in roles and overly broad bindings.

</details>

<details>
<summary>4. After a control plane upgrade from v1.34 to v1.35 with default gates, a developer can list Pods but can no longer run <code>kubectl exec</code>. Their Role has <code>get</code>, <code>list</code>, and <code>watch</code> on <code>pods</code> and <code>pods/exec</code>. What changed?</summary><!-- exam-version-literal: historical 1.34 1.35 -->

The API server now checks `create` on the streaming subresources `pods/exec`, `pods/attach`, and `pods/portforward` for WebSocket requests too. Before Kubernetes 1.35, `kubectl`'s default WebSocket path was authorized with `get` alone; since 1.35 the default-on `AuthorizePodWebsocketUpgradeCreatePermission` gate adds the `create` check that SPDY requests always had. Listing pods still works because ordinary pod reads are separate authorization checks. <!-- exam-version-literal: historical 1.35 -->

**Lesson advice.** Add `create` to the `pods/exec` rule while keeping the grant scoped to the intended namespace, and confirm with `kubectl auth can-i create pods --subresource=exec`. Do not fix this by granting broad `edit` or `cluster-admin` unless the user truly needs those wider permissions.

</details>

<details>
<summary>5. A user receives Forbidden when accessing <code>/metrics</code> through the API server, and a teammate's attempt to grant <code>get</code> on that path with a namespace Role was rejected. Which role and binding grant access to this endpoint?</summary>

`/metrics` is a non-resource URL, not a namespaced Kubernetes object. Roles cannot grant `nonResourceURLs`; that field belongs on ClusterRoles because the path is cluster-level API server surface. Metrics endpoints can expose operational detail.

**Lesson advice.** Create a ClusterRole with `nonResourceURLs: ["/metrics"]` and `verbs: ["get"]`, then bind it with a ClusterRoleBinding to the exact subject that needs metrics access. Keep the binding narrow.

</details>

<details>
<summary>6. A developer can create RoleBindings but cannot bind the built-in <code>admin</code> ClusterRole. What RBAC escalation guard is blocking the request?</summary>

Kubernetes checks whether the caller already holds the permissions in the referenced role at the scope of the binding, or whether the caller has the special `bind` verb for that role. Permission to create the `rolebindings` resource alone is not enough to bind a more powerful role, and the error says the user `is attempting to grant RBAC permissions not currently held`. This prevents a user from escalating by binding themselves to `admin` or `cluster-admin`.

**Lesson advice.** Limit `bind` to specific roles with `resourceNames`. A user who can create RoleBindings can bind those roles to themselves unless a separate policy restricts subjects.

</details>

<details>
<summary>7. A cluster uses Node, RBAC, then Webhook authorization. The webhook times out and its failurePolicy is Deny. A kubelet reads a Pod assigned to its node. A team member makes a request for which Node and RBAC have no opinion. What happens to each request? Would changing the policy to NoOpinion allow the team's request?</summary>

The Node authorizer allows the kubelet's read before the request reaches the webhook. The team request reaches the webhook because the first two authorizers have no opinion. `Deny` rejects the request on timeout. With `NoOpinion`, every authorizer abstains and the API server still rejects the request.

**Lesson advice.** Grant ordinary team permissions with RBAC. Use Webhook authorization for decisions that depend on the external policy service. Use Node authorization with NodeRestriction for kubelet requests.

</details>

<details>
<summary>8. You create a ServiceAccount <code>reporter</code> and run <code>kubectl get secrets</code> in its namespace, expecting its token. Nothing is listed. Where are its credentials, and how do you get a token for a quick test?</summary>

Kubernetes no longer generates a long-lived token Secret for a new ServiceAccount. Pods that use `reporter` receive a short-lived, automatically refreshed token through the projected `kube-api-access-<suffix>` volume, and for a test outside a pod you mint one with `kubectl create token reporter --duration=10m`, which uses the TokenRequest API and expires on its own. Creating a Secret of type `kubernetes.io/service-account-token` by hand still works, but that token never expires, so it is the last resort rather than the default.

</details>

## Hands-On Exercise

In this exercise you build a namespace-local workload identity, prove what it can and cannot do with impersonation and with a real ServiceAccount token, then work through streaming subresources, ClusterRole reuse, the built-in roles, a broken binding, aggregation, the escalation guard, and a least-privilege design. The tasks use API objects and authorization reviews. They need no image beyond the kind node image and start no workload Pods.

Record your prediction before each check, then compare the API server's response with the expected result. If your result differs, use the request's identity, scope, resource, and verb to explain the difference.

### Setup

You need Docker with a running daemon, kind v0.33.0, and a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

Setup checks the supported client version and Docker before it creates a cluster from the pinned node image. Keep the printed run directory, cluster name, and daemon ID. Setup derives the cluster name from the random directory suffix in lowercase and puts the kubeconfig and daemon record in that directory.

Both lab helpers scope `kubectl` to the run's kubeconfig, context, and cache.

**Lesson advice.** Run the API checks through `rbaclab` as the lab administrator, or through `rbaclab_sa` after Task 3 creates the ServiceAccount kubeconfig. Use `rbaclab_expect` for an authorization decision, `rbaclab_wait` to allow a short convergence window after changes to RBAC, and `rbaclab_must_fail` for a specific API error.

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
  local attempt out
  for attempt in {1..15}; do
    out=$(rbaclab_expect "$@" 2>&1) && { printf '%s\n' "$out"; return 0; }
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

Continue when Setup prints the three `RBACLAB_` values and `rbaclab version` reports Server Version `v1.37.0`. If Setup stops, follow the branch below that matches its error.

<details>
<summary>If Setup stops before the cluster is ready</summary>

1. If this shell already records a run, complete Cleanup for that run before starting a new one. Setup refuses to overwrite an existing run. It also stops if the client version is outside the supported range, Docker is unavailable, or Docker reports no daemon ID.
2. If kind reports that nodes already exist for the new name, leave those nodes alone. Remove this run's temporary directory and retry Setup. This sequence preserves the daemon record if directory removal fails.

   ```bash
   kept_id=$(<"$RBACLAB_DIR/docker-id")
   rm -f "$RBACLAB_DIR/docker-id" && rmdir "$RBACLAB_DIR" &&
     unset RBACLAB_DIR RBACLAB_CLUSTER RBACLAB_DOCKER_ID ||
     { printf '%s\n' "$kept_id" > "$RBACLAB_DIR/docker-id"; false; }
   ```

3. If kind reports a different creation failure, check that `docker info --format '{{.ID}}'` still returns `$RBACLAB_DOCKER_ID`. Then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters`. Keep the run directory and retry the listing if Docker is unavailable. Kind attempts to delete nodes after a provisioning failure unless `--retain` was set. It can leave nodes behind if that attempt fails or if the final kubeconfig export fails.
4. If the listing succeeds and the name is present, set `RBACLAB_CREATED=true` and use Cleanup only if you have confirmed this run created the cluster. Two suffixes that differ only by letter case can yield the same cluster name. If you cannot confirm ownership, keep the run directory and stop. If the listing succeeds and that name is absent, clear this run's files and variables before you retry Setup.

   ```bash
   rm -f "$RBACLAB_DIR/kubeconfig"
   kept_id=$(<"$RBACLAB_DIR/docker-id")
   rm -f "$RBACLAB_DIR/docker-id" && rmdir "$RBACLAB_DIR" &&
     unset RBACLAB_DIR RBACLAB_CLUSTER RBACLAB_DOCKER_ID ||
     { printf '%s\n' "$kept_id" > "$RBACLAB_DIR/docker-id"; false; }
   ```

</details>

<details>
<summary>How the lab helpers distinguish a denial from an error</summary>

`rbaclab_expect` requires exit 0 and the output `yes` for an allow, or exit 1 and output beginning with `no` for a denial. An impersonation error can also exit 1. Its standard output lacks the expected decision, so the helper reports `FAIL`. The `|| rc=$?` assignment captures an expected denial even in a shell with `errexit` set. `rbaclab_wait` retries every two seconds for about 30 seconds before a final check. It prints the matching attempt's output and any warning. The authorizer reads from informer caches, so a change can take time to appear in an authorization check. `rbaclab_must_fail` requires the command to fail with the specified error text.

</details>

`rbaclab` stops before invoking `kubectl` when the run directory or cluster name is unset. With the directory unset, Bash reports `RBACLAB_DIR: run the Setup block first`. With only the cluster name unset, it reports `RBACLAB_CLUSTER: run the Setup block first`. Each successful `rbaclab_expect` check prints `PASS yes: ...` or `PASS no: ...`. For these checks, any `FAIL:` line means the check did not produce the expected authorization decision. Stop and explain it before you continue.

### Task 1: Read the Authorizer Chain and Your Own Identity

Find out which authorizers this API server runs and who you are before you change anything. The kube-apiserver static pod's command line holds the authorization flags.

```bash
rbaclab_apiserver=$(rbaclab --namespace kube-system get pods -l component=kube-apiserver \
  -o jsonpath='{.items[0].spec.containers[0].command}') &&
  grep -o -- '--authorization-[a-z-]*=[^"]*' <<<"$rbaclab_apiserver"
rbaclab auth whoami
rbaclab_expect yes '*' '*' --all-namespaces
```

<details>
<summary>Compare the authorizer and identity output</summary>

Expected results: one line, `--authorization-mode=Node,RBAC`, the default kubeadm writes, and no `--authorization-config`. `whoami` prints a table with `Username` `kubernetes-admin`, `Groups` `[kubeadm:cluster-admins system:authenticated]`, and an `Extra: authentication.kubernetes.io/credential-id` line with an `X509SHA256=` value: kind exports kubeadm's `admin.conf`, whose client certificate puts you in the `kubeadm:cluster-admins` group, which kubeadm binds to `cluster-admin`. The last line prints `PASS yes: can-i * * --all-namespaces`. If no authorization flag appears, inspect any error from `rbaclab` and check whether the Pod query returned the API server's command line.

</details>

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

<details>
<summary>Check the developer Role's two rule entries</summary>

Expected results: `namespace/dev-team created`, `serviceaccount/dev-sa created`, `role.rbac.authorization.k8s.io/developer created`, and `rolebinding.rbac.authorization.k8s.io/dev-sa-developer created`. The Role's YAML holds two rules with the same seven verbs: one for the core group `""` with `configmaps`, `pods`, and `services`, and one for the `apps` group with `deployments`. `kubectl` looked up each resource's group for you; a YAML author has to write those groups by hand.

</details>

```bash
rbaclab_wait yes get pods --namespace dev-team --as=system:serviceaccount:dev-team:dev-sa
rbaclab_expect yes delete pods --namespace dev-team --as=system:serviceaccount:dev-team:dev-sa
rbaclab_expect yes create deployments.apps --namespace dev-team --as=system:serviceaccount:dev-team:dev-sa
rbaclab_expect no get secrets --namespace dev-team --as=system:serviceaccount:dev-team:dev-sa
rbaclab_expect no get pods --namespace default --as=system:serviceaccount:dev-team:dev-sa
rbaclab_expect no list nodes --all-namespaces --as=system:serviceaccount:dev-team:dev-sa
rbaclab_expect no get pods --namespace dev-team --as=dev-sa
rbaclab auth can-i --list --namespace dev-team --as=system:serviceaccount:dev-team:dev-sa
```

<details>
<summary>Compare the namespace and identity checks</summary>

Expected results: three `PASS yes` lines and four `PASS no` lines. The `no` for `get secrets` covers only a direct API request. `dev-sa` can still create workloads that mount Secrets in `dev-team`. The Role applies only in `dev-team`, nodes are cluster-scoped, and `--as=dev-sa` impersonates an ordinary user called `dev-sa`, which the binding does not name. The `--list` table shows the Role's rules for `configmaps`, `pods`, `services`, and `deployments.apps`, plus rows every authenticated identity gets from the built-in discovery and self-review roles, such as `selfsubjectreviews.authentication.k8s.io` with `[create]` and non-resource URLs such as `/api` with `[get]`. The first check allows a short window for the developer binding to reach the authorizer caches.

</details>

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

<details>
<summary>Compare the token identity and the two server denials</summary>

Expected results: the `kubectl config` commands print `Cluster "rbaclab" set.`, `User "dev-sa" set.`, and `Context "dev-sa" created.` The `whoami` table should identify `system:serviceaccount:dev-team:dev-sa` with a `UID`, groups `[system:serviceaccounts system:serviceaccounts:dev-team system:authenticated]`, and an `Extra: authentication.kubernetes.io/credential-id` entry containing a `JTI=` value.

`get pods` in `dev-team` prints `No resources found in dev-team namespace.` The next two commands fail with `Error from server (Forbidden): secrets is forbidden: User "system:serviceaccount:dev-team:dev-sa" cannot list resource "secrets" in API group "" in the namespace "dev-team"` and the corresponding denial for Pods in `default`. The `rbaclab_must_fail` helper checks both the failure and its specific error text. An `UNEXPECTED:` message means the command succeeded or failed for another reason. Stop and diagnose the difference.

The final Secret listing runs as the administrator and prints `No resources found in dev-team namespace.` The TokenRequest did not create a token Secret. Ten minutes is the requested token lifetime. If `rbaclab_sa` reports `Unauthorized` after the token expires, rerun this block to request a new one.

</details>

### Task 4: Grant Streaming Access and Meet the Immutable roleRef

The `developer` Role names `pods`, which does not cover the `pods/exec` subresource. Before you run the checks, write down how a Role with only `get` on `pods/exec` should answer each authorization query. Use the results to explain the separate permission needed for a streaming request.

```bash
rbaclab_expect no create pods --subresource=exec --namespace dev-team --as=system:serviceaccount:dev-team:dev-sa
rbaclab create role pod-exec-get-only --verb=get --resource=pods/exec --namespace dev-team
rbaclab create rolebinding dev-sa-exec --role=pod-exec-get-only \
  --serviceaccount=dev-team:dev-sa --namespace dev-team
rbaclab_wait yes get pods --subresource=exec --namespace dev-team --as=system:serviceaccount:dev-team:dev-sa
rbaclab_expect no create pods --subresource=exec --namespace dev-team --as=system:serviceaccount:dev-team:dev-sa
rbaclab create role pod-exec --verb=get,create --resource=pods/exec,pods/attach,pods/portforward --namespace dev-team
rbaclab_must_fail 'field is immutable' rbaclab patch rolebinding dev-sa-exec --namespace dev-team --type=merge -p '{"roleRef":{"name":"pod-exec"}}'
```

<details>
<summary>Check the streaming permission and the rejected patch</summary>

Expected results: the first check passes as `no`. After the `get`-only role is bound, `get` on the exec subresource passes as `yes` and `create` still passes as `no`: on this 1.37 API server, with `AuthorizePodWebsocketUpgradeCreatePermission` on by default, an exec request over either transport would be refused. The new role is created, but the patch fails: the API server identifies `roleRef` and reports `field is immutable`. The first `get` check allows a short window for the new binding to apply. <!-- exam-version-literal: example 1.37 -->

</details>

```bash
rbaclab delete rolebinding dev-sa-exec --namespace dev-team
rbaclab create rolebinding dev-sa-exec --role=pod-exec \
  --serviceaccount=dev-team:dev-sa --namespace dev-team
rbaclab_wait yes create pods --subresource=exec --namespace dev-team --as=system:serviceaccount:dev-team:dev-sa
rbaclab_expect yes create pods --subresource=portforward --namespace dev-team --as=system:serviceaccount:dev-team:dev-sa
rbaclab_expect no create pods --subresource=exec --namespace default --as=system:serviceaccount:dev-team:dev-sa
```

<details>
<summary>Check the replacement binding</summary>

Expected results: `rolebinding.rbac.authorization.k8s.io "dev-sa-exec" deleted`, then `... created`, then two `PASS yes` lines and one `PASS no` line. Deleting and recreating is the only way to point a binding at a different role. The first exec check allows a short window for the replacement binding to apply.

</details>

### Task 5: Reuse a ClusterRole Per Namespace, Then Compare view and edit

A ServiceAccount from `team-a` needs to read pods in `team-b`. Reuse one ClusterRole through a RoleBinding, then compare what the built-in `view` and `edit` roles add.

```bash
rbaclab create namespace team-a
rbaclab create namespace team-b
rbaclab create serviceaccount reader --namespace team-a
rbaclab create clusterrole pod-reader-cluster --verb=get,list,watch --resource=pods
rbaclab create rolebinding reader-pods --clusterrole=pod-reader-cluster \
  --serviceaccount=team-a:reader --namespace team-b
rbaclab_wait yes list pods --namespace team-b --as=system:serviceaccount:team-a:reader
rbaclab_expect no list pods --namespace team-a --as=system:serviceaccount:team-a:reader
rbaclab_expect no list pods --namespace default --as=system:serviceaccount:team-a:reader
```

<details>
<summary>Check where the reader can list Pods</summary>

Expected results: `yes` in `team-b` only. The ClusterRole is a cluster-wide definition, but the RoleBinding in `team-b` limits the grant to `team-b`; the ServiceAccount's home namespace `team-a` gets nothing, because no binding exists there. The first check allows a short window for the `team-b` binding to apply.

</details>

```bash
rbaclab create rolebinding reader-view --clusterrole=view \
  --serviceaccount=team-a:reader --namespace team-a
rbaclab_wait yes list deployments.apps --namespace team-a --as=system:serviceaccount:team-a:reader
rbaclab_expect no get secrets --namespace team-a --as=system:serviceaccount:team-a:reader
rbaclab_expect no list roles.rbac.authorization.k8s.io --namespace team-a --as=system:serviceaccount:team-a:reader
rbaclab create rolebinding reader-edit --clusterrole=edit \
  --serviceaccount=team-a:reader --namespace team-b
rbaclab_wait yes get secrets --namespace team-b --as=system:serviceaccount:team-a:reader
rbaclab_expect yes create serviceaccounts --subresource=token --namespace team-b --as=system:serviceaccount:team-a:reader
rbaclab_expect no create rolebindings.rbac.authorization.k8s.io --namespace team-b --as=system:serviceaccount:team-a:reader
```

<details>
<summary>Compare view and edit permissions</summary>

Expected results: with `view` in `team-a`, Deployments are readable but Secrets and Roles are not. With `edit` in `team-b`, Secrets are readable and the ServiceAccount may mint tokens for any ServiceAccount in `team-b`, while RoleBindings stay out of reach. A token issued for another ServiceAccount authenticates as that ServiceAccount, so it can be used to call the API with the permissions that account holds. The first check in each namespace allows a short window for its new binding to apply.

</details>

### Task 6: Troubleshoot a Binding That Points at the Wrong Subject

A user reports that the ServiceAccount `debug-sa` cannot read Secrets even though a binding exists. Set up the broken state and choose how to diagnose it. Explain which field was wrong and why a rule change would have missed it.

```bash
rbaclab create namespace debug-rbac
rbaclab create serviceaccount debug-sa --namespace debug-rbac
rbaclab create role secret-reader --verb=get,list --resource=secrets --namespace debug-rbac
rbaclab create rolebinding wrong-binding --role=secret-reader \
  --serviceaccount=debug-rbac:other-sa --namespace debug-rbac
rbaclab_wait no get secrets --namespace debug-rbac --as=system:serviceaccount:debug-rbac:debug-sa
```

<details>
<summary>Check the broken binding</summary>

Expected result: `PASS no`. The API server accepted a binding for `other-sa`, a ServiceAccount this exercise never creates. The helper returns on the first `no`. That decision can already be true before the wrong binding takes effect.

</details>

<details>
<summary>Hint 1: find the bound identity</summary>

A RoleBinding applies the referenced Role to the identities in its `subjects` list. Which ServiceAccount does the current subject actually identify?

</details>

<details>
<summary>Hint 2: inspect the binding</summary>

Inspect `wrong-binding` in `debug-rbac` and compare the subject's name and namespace with the identity passed to `--as`. After correcting the subject, repeat the same authorization query.

</details>

<details>
<summary>Solution</summary>

```bash
# The binding names the wrong ServiceAccount
rbaclab get rolebinding wrong-binding --namespace debug-rbac -o jsonpath='{.subjects}{"\n"}'
# [{"kind":"ServiceAccount","name":"other-sa","namespace":"debug-rbac"}]

# Subjects are mutable
rbaclab delete rolebinding wrong-binding --namespace debug-rbac
rbaclab create rolebinding secret-reader-debug-sa --role=secret-reader \
  --serviceaccount=debug-rbac:debug-sa --namespace debug-rbac

rbaclab_wait yes get secrets --namespace debug-rbac --as=system:serviceaccount:debug-rbac:debug-sa
```

<details>
<summary>Check the repaired subject</summary>

Expected results: the subjects show `other-sa`, the binding is replaced, and the final check passes as `yes`. `rbaclab set subject rolebinding wrong-binding --namespace debug-rbac --serviceaccount=debug-rbac:debug-sa` would also work, but it adds a subject and leaves `other-sa` in the binding. The final check allows a short window for the replacement binding to apply.

</details>

</details>

### Task 7: Extend view Through Aggregation

The built-in `view` role does not include Leases in `coordination.k8s.io`. Label a ClusterRole to extend `view`. Before you run the block, predict what will happen to the `team-a:reader` identity from Task 5 and what will change once you delete the labeled role.

```bash
rbaclab create namespace agg-lab
rbaclab create serviceaccount viewer --namespace agg-lab
rbaclab create rolebinding viewer-view --clusterrole=view \
  --serviceaccount=agg-lab:viewer --namespace agg-lab
rbaclab_wait no list leases.coordination.k8s.io --namespace agg-lab --as=system:serviceaccount:agg-lab:viewer
rbaclab create clusterrole lease-reader --verb=get,list,watch --resource=leases.coordination.k8s.io
rbaclab label clusterrole lease-reader rbac.authorization.k8s.io/aggregate-to-view=true
rbaclab_wait yes list leases.coordination.k8s.io --namespace agg-lab --as=system:serviceaccount:agg-lab:viewer
rbaclab get clusterrole view -o jsonpath='{.aggregationRule.clusterRoleSelectors}{"\n"}'
rbaclab_wait yes list leases.coordination.k8s.io --namespace team-a --as=system:serviceaccount:team-a:reader
rbaclab delete clusterrole lease-reader
rbaclab_wait no list leases.coordination.k8s.io --namespace agg-lab --as=system:serviceaccount:agg-lab:viewer
```

<details>
<summary>Check the aggregation changes</summary>

Expected results: `no` before the label. After the label, the aggregation controller in the controller manager copies the rule into `view` asynchronously, and `rbaclab_wait` passes as `yes` once it has (it retries for about 30 seconds). `view`'s selector is `[{"matchLabels":{"rbac.authorization.k8s.io/aggregate-to-view":"true"}}]`. The `team-a:reader` ServiceAccount from Task 5, which holds `view` in `team-a`, also passes as `yes` there, although nobody touched its binding. After the delete, the controller recomputes `view` and the last check passes as `no`. The lesson: one label widened every `view` binding in the cluster. The same rule also flowed into `edit` and `admin`, because `view` aggregates into `edit` and `edit` into `admin`; those two already grant Leases, so here it added nothing for them, but a rule with resources or verbs they lack would have widened every `edit` and `admin` binding too. The first denial check allows a short convergence window after binding `view`.

</details>

### Task 8: Hit the Escalation Guard, Then Delegate With bind

Alice can create RoleBindings in `esc-lab`. Predict whether that lets her bind `edit` to `deployer`. After testing, decide whether the repair needs `edit`'s permissions or permission to delegate the role.

```bash
rbaclab create namespace esc-lab
rbaclab create serviceaccount deployer --namespace esc-lab
rbaclab create role binding-manager --verb=get,list,create --resource=rolebindings --namespace esc-lab
rbaclab create rolebinding alice-binding-manager --role=binding-manager --user=alice --namespace esc-lab
rbaclab_wait yes create rolebindings.rbac.authorization.k8s.io --namespace esc-lab --as=alice
rbaclab_must_fail 'is attempting to grant RBAC permissions not currently held' rbaclab create rolebinding deployer-edit --clusterrole=edit \
  --serviceaccount=esc-lab:deployer --namespace esc-lab --as=alice
```

<details>
<summary>Check the denied delegation</summary>

Expected results: alice may create RoleBindings (`PASS yes`), yet the last command fails with `error: failed to create rolebinding: rolebindings.rbac.authorization.k8s.io "deployer-edit" is forbidden: user "alice" (groups=["system:authenticated"]) is attempting to grant RBAC permissions not currently held:` followed by the `edit` rules alice lacks. Impersonating with `--as` alone gives alice only the `system:authenticated` group. The first check allows a short window for Alice's initial binding to apply.

</details>

```bash
rbaclab create clusterrole bind-edit --verb=bind --resource=clusterroles --resource-name=edit
rbaclab create rolebinding alice-bind-edit --clusterrole=bind-edit --user=alice --namespace esc-lab
rbaclab_wait yes bind clusterroles.rbac.authorization.k8s.io/edit --namespace esc-lab --as=alice
rbaclab create rolebinding deployer-edit --clusterrole=edit \
  --serviceaccount=esc-lab:deployer --namespace esc-lab --as=alice
rbaclab_wait yes get secrets --namespace esc-lab --as=system:serviceaccount:esc-lab:deployer
rbaclab_expect no get secrets --namespace esc-lab --as=alice
```

<details>
<summary>Check the named bind grant</summary>

Expected results: `clusterrole.rbac.authorization.k8s.io/bind-edit created` and the RoleBinding are created; the `bind` check passes as `yes`, with a warning that `clusterroles` is not namespace scoped (the binding's namespace is still what the guard checks); alice's second attempt prints `rolebinding.rbac.authorization.k8s.io/deployer-edit created`. The ServiceAccount now has `edit` in `esc-lab`. Alice's `get secrets` check still returns `no` because she named only `deployer` in that binding. She could also bind `edit` to herself in `esc-lab`. The first check after each new binding allows a short window for the change to apply.

</details>

### Task 9: Challenge - Least Privilege Setup

Create RBAC for a `deployment-manager` ServiceAccount in namespace `app` that can create, update, and delete Deployments in `app`, view but not modify Services in `app`, and view Pods in any namespace. Prove each requirement with an allow and a deny.

```bash
rbaclab create namespace app
# YOUR TASK: Create the necessary ServiceAccount, Roles, ClusterRole, and bindings
```

<details>
<summary>Hint 1: split the permission scopes</summary>

Two grants belong in `app`. The Pod read grant must work in every namespace. Which binding kind corresponds to each scope?

</details>

<details>
<summary>Hint 2: choose the checks before writing YAML</summary>

Write a check for each allowed action. Pair the Deployment check with the same verb outside `app`. Pair the Service and Pod checks with a mutation those grants should exclude.

</details>

<details>
<summary>Solution</summary>

```bash
rbaclab create serviceaccount deployment-manager --namespace app
rbaclab create role deployment-manager \
  --verb=create,update,delete --resource=deployments --namespace app
rbaclab create role service-viewer --verb=get,list,watch --resource=services --namespace app
rbaclab create clusterrole pod-viewer --verb=get,list,watch --resource=pods
rbaclab create rolebinding dm-deployments --role=deployment-manager \
  --serviceaccount=app:deployment-manager --namespace app
rbaclab create rolebinding dm-services --role=service-viewer \
  --serviceaccount=app:deployment-manager --namespace app
rbaclab create clusterrolebinding dm-pods --clusterrole=pod-viewer \
  --serviceaccount=app:deployment-manager

rbaclab_wait yes create deployments.apps --namespace app --as=system:serviceaccount:app:deployment-manager
rbaclab_expect yes update deployments.apps --namespace app --as=system:serviceaccount:app:deployment-manager
rbaclab_expect yes delete deployments.apps --namespace app --as=system:serviceaccount:app:deployment-manager
rbaclab_expect no create deployments.apps --namespace default --as=system:serviceaccount:app:deployment-manager
rbaclab_wait yes list services --namespace app --as=system:serviceaccount:app:deployment-manager
rbaclab_expect no delete services --namespace app --as=system:serviceaccount:app:deployment-manager
rbaclab_wait yes get pods --namespace kube-system --as=system:serviceaccount:app:deployment-manager
rbaclab_expect no delete pods --namespace kube-system --as=system:serviceaccount:app:deployment-manager
```

<details>
<summary>Check the challenge's objects and authorization decisions</summary>

Expected results: the block creates seven objects (in `app` one ServiceAccount, two Roles and two RoleBindings; at cluster scope one ClusterRole and one ClusterRoleBinding). Five checks pass as `yes` and three as `no`. The Deployment grant has only the three requested verbs. The ClusterRoleBinding covers Pod reads across namespaces. The other grants apply within `app`. The first check for each of the three grants allows a short window for its binding to apply.

</details>

</details>

**Transfer the design.** A second pipeline should patch Deployments in two approved namespaces and read their ResourceQuotas. It has no requirement to read Pods across the cluster. Sketch which reusable role definitions and bindings you would keep or change. Write an allow test in one approved namespace and a deny test in a third namespace.

### Prediction and transfer

Use the four cases to evaluate privilege escalation risks and explain which authorizer decides a request. Write your decision and its reason before opening the feedback.

**A resource appears after approval.** Hypothetical scenario: a team approves a namespace Role with `apiGroups: ["*"]`, `resources: ["*"]`, and `verbs: ["list"]` for a dashboard. A new namespaced custom resource is later installed. The dashboard only needs to list Pods. Predict whether the dashboard can list the new resources in its namespace without a new binding. What should the Role say instead?

<details>
<summary>Check the existing wildcard against the new resource</summary>

The API group and resource wildcards match the new resource. The existing grant therefore allows the same `list` verb on the new collection within the namespace. Change the rule to list Pods in the core group. Granting `cluster-admin` would extend the access further to all verbs across the cluster if bound with a ClusterRoleBinding.

</details>

**A support request crosses an action boundary.** Hypothetical scenario: an on-call engineer may impersonate a diagnostic ServiceAccount to list Pods in `dev`. The identity grant and the list action grant are already configured. The ServiceAccount itself can delete Pods. Predict whether the engineer can delete a Pod through that impersonation when they have no plain `impersonate` grant.

<details>
<summary>Distinguish the identity grant from the action grant</summary>

The engineer's constrained action grant covers listing. A delete would require authorization for that action as well as permission to assume the identity. The ServiceAccount's own delete permission cannot substitute for the engineer's action grant.

**Lesson advice.** Keep the approved action scoped to the requested operation and namespace.

</details>

**A platform team reviews a role update.** Hypothetical scenario: a release engineer has `update` on one namespaced Role and already holds every rule in the proposed update. A colleague suggests adding `escalate` so the change can go through. Decide whether this update needs `escalate`. Explain what a later update with a permission the engineer lacks would change.

<details>
<summary>Check the permission to edit and the rules being added</summary>

The proposed update needs no `escalate` grant because the engineer already holds the permissions at the Role's namespace scope. A later update containing an unheld rule would fail the escalation check unless the engineer acquired that permission or an authorized administrator delegated `escalate` for the Role.

</details>

**An external policy needs to deny a request.** Hypothetical scenario: a team has RBAC permission to create a Deployment. A configured authorization webhook would deny that create request under its maintenance policy. Predict the result when the chain is `Node,RBAC,Webhook` and Node has no opinion. How would evaluating the webhook before RBAC change that result?

<details>
<summary>Trace the first definitive decision</summary>

With RBAC first, the request passes authorization as soon as its rule matches. The webhook receives no request. If the webhook goes first and explicitly denies, the chain stops there and returns Forbidden. A webhook that returns no opinion leaves the decision to the remaining authorizers.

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

Run Cleanup in the same shell to delete the exercise cluster and the files created in its private directory. The helper checks the directory and cluster name against one another and compares the live Docker daemon ID with the saved record. It verifies that the cluster has disappeared before removing the run's kubeconfigs, caches, token, and CA file.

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

Expected result: kind prints `Deleting cluster "cka-rbaclab-..."`, then the final line reads `Removed kind cluster cka-rbaclab-<suffix> and /tmp/cka-rbaclab.<suffix>.` The exercise does not delete your cluster on shell exit. Kind deletes the containers that run the practice cluster.

<details>
<summary>If Cleanup stops, or the original shell closed</summary>

1. If Cleanup reports extra files in the run directory, move those files out, keep `docker-id`, and run Cleanup again. If Docker cannot list clusters, keep the directory and retry when Docker answers.
2. If Cleanup reports a daemon mismatch, switch the Docker context or `DOCKER_HOST` back until `docker info --format '{{.ID}}'` prints the recorded ID, then retry Cleanup.
3. If kind reports `failed to update kubeconfig`, the run's kubeconfig could not be read, written, or locked. Remove just that kubeconfig and its lock, then rerun Cleanup. Kind treats the missing kubeconfig as empty, and Cleanup still checks that the cluster is gone.

   ```bash
   rm -f "$RBACLAB_DIR/kubeconfig" "$RBACLAB_DIR/kubeconfig.lock"
   ```

4. If you lose the Bash session, recover the `RBACLAB_DIR`, `RBACLAB_CLUSTER`, and `RBACLAB_DOCKER_ID` values printed by Setup. If you no longer have them, `ls -d /tmp/cka-rbaclab.*` lists candidate directories. Use only a directory and cluster you know this run created. The cluster name ends in the directory's suffix in lowercase. Read `RBACLAB_DOCKER_ID=$(<"$RBACLAB_DIR/docker-id")` from that directory. Leave directories without that file alone. Confirm that Docker returns the recorded ID and that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the expected cluster. Set `RBACLAB_CREATED=true` and rerun the Cleanup block. It uses the recovered run's kubeconfig and checks that the name matches the directory.

</details>

## Sources

Each entry names what it backs. The references cover the Kubernetes 1.37 exam pin, the relevant 1.35 to 1.37 changes, and kind v0.33.0. The marked 1.38 differences were checked on 2026-12-22 against the v1.38.0 source tag and the 1.38 changelog. <!-- exam-version-literal: historical 1.35 1.37 1.38 -->

- [CKA Curriculum v1.37 (CNCF)](https://github.com/cncf/curriculum/blob/main/CKA_Curriculum_v1.37.pdf) — "Manage role based access control (RBAC)" under Cluster Architecture, Installation and Configuration (25%). <!-- exam-version-literal: example 1.37 -->
- [Authorization](https://kubernetes.io/docs/reference/access-authn-authz/authorization/) — the authorization modes, first-decision ordering and deny when every authorizer has no opinion, `AlwaysAllow,RBAC` behaving as `AlwaysAllow`, the `--authorization-config` file with `apiserver.config.k8s.io/v1` `AuthorizationConfiguration`, its webhook `failurePolicy`, `matchConditions` and reload rules, the ban on combining it with `--authorization-mode`, the `bind`, `escalate` and `impersonate` special verbs, and `kubectl auth can-i`.
- [Using RBAC Authorization](https://kubernetes.io/docs/reference/access-authn-authz/rbac/) — the four object kinds, `resourceNames` limits and field selectors, `nonResourceURLs`, immutable `roleRef`, aggregated ClusterRoles and their labels, auto-reconciliation and the `rbac.authorization.kubernetes.io/autoupdate` annotation, the user-facing roles (`edit` can read Secrets and run pods as any ServiceAccount; `view` cannot read Secrets, Roles or RoleBindings; `admin` cannot write ResourceQuota or the namespace), the escalation and bind restrictions with the `role-grantor` delegation pattern, ServiceAccount groups, and `kubectl auth reconcile`.
- [RBAC Good Practices](https://kubernetes.io/docs/concepts/security/rbac-good-practices/) covers namespace-level grants, wildcard expansion, and limiting the distribution of privileged ServiceAccount tokens. [RBAC subject matching](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/rbac/validation/rule.go) and [subject validation](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/rbac/validation/validation.go) show the namespace default for RoleBindings and the explicit namespace requirement for ServiceAccounts in ClusterRoleBindings.
- [Node Authorization](https://kubernetes.io/docs/reference/access-authn-authz/node/) and [Admission Control: NodeRestriction](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#noderestriction) — `system:node:<nodeName>` in `system:nodes`, kubelets limited to their own Node object and bound pods, and NodeRestriction for kubelet writes.
- [User Impersonation](https://kubernetes.io/docs/reference/access-authn-authz/user-impersonation/) — the `impersonate` verb on users, groups, ServiceAccounts, UIDs and user extras, and constrained impersonation with `impersonate:<mode>` and `impersonate-on:<mode>:<verb>` and fallback to the `impersonate` verb.
- [Managing Service Accounts](https://kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/) and [Service Accounts](https://kubernetes.io/docs/concepts/security/service-accounts/) — the projected `kube-api-access` volume, TokenRequest tokens, no auto-generated token Secrets, the legacy token cleaner's one-year defaults, and `automountServiceAccountToken`.
- [Feature gates](https://kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/) — stages of `StructuredAuthorizationConfiguration` (stable since 1.32), `AuthorizeWithSelectors` and `AuthorizeNodeWithSelectors` (stable since 1.34), `ConstrainedImpersonation` (alpha 1.35, beta and default on since 1.36), and `AuthorizePodWebsocketUpgradeCreatePermission` (beta and default on from 1.35 to 1.37, stable and locked on since 1.38). <!-- exam-version-literal: historical 1.32 1.34 1.35 1.36 1.37 1.38 -->
- [Feature gates (removed)](https://kubernetes.io/docs/reference/command-line-tools-reference/feature-gates-removed/) — stages of the retired ServiceAccount token gates: `BoundServiceAccountTokenVolume` (stable 1.22), `LegacyServiceAccountTokenNoAutoGeneration` (beta and default on 1.24, stable 1.26) and `LegacyServiceAccountTokenCleanUp` (stable 1.30). <!-- exam-version-literal: historical 1.22 1.24 1.26 1.30 -->
- [Kubernetes feature gates, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go) and [API server feature gates, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/features/kube_features.go) — `AuthorizePodWebsocketUpgradeCreatePermission` still beta and default on, `ConstrainedImpersonation` beta, and no definition left for `AuthorizeWithSelectors`, `AuthorizeNodeWithSelectors` or `StructuredAuthorizationConfiguration`. [Pod subresource authorization, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/pod/rest/authorize.go) shows the extra `create` check on a request whose verb is `get`. <!-- exam-version-literal: example 1.37 -->
- [kube-apiserver authorization flags, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubeapiserver/options/authorization.go) — `--authorization-mode` defaulting to `AlwaysAllow` without `--authorization-config`, and the flags being mutually exclusive. [kubeadm control plane manifests, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/controlplane/manifests.go) — the default `Node,RBAC` mode. [kubeadm kubeconfig files, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/kubeconfig/kubeconfig.go) — `admin.conf` as `kubernetes-admin` in `kubeadm:cluster-admins`. <!-- exam-version-literal: example 1.37 -->
- [Default RBAC policy, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/auth/authorizer/rbac/bootstrappolicy/policy.go) — the `view` rules without Leases or Secrets, the `edit` rules with Secrets, `serviceaccounts/token` and Leases, and the aggregation labels that make `view` flow into `edit` and `edit` into `admin`. [RBAC escalation check, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/rbac/validation/rule.go) — `is attempting to grant RBAC permissions not currently held`. [Forbidden messages, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/handlers/responsewriters/errors.go) — `cannot <verb> resource "<resource>" in API group "<group>" in the namespace "<namespace>"`. [TokenRequest validation, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/authentication/validation/validation.go) — the 10-minute minimum. [x509 request authentication, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/authentication/request/x509/x509.go) — the `X509SHA256=` credential id. <!-- exam-version-literal: example 1.37 -->
- [kubectl auth can-i, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/auth/cani.go), [kubectl auth whoami, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/auth/whoami.go), [kubectl auth reconcile, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/auth/reconcile.go), [kubectl create token, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_token.go), [kubectl create role, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_role.go) and [kubectl create rolebinding, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_rolebinding.go) — `can-i` flags (`--list`, `--subresource`, `--all-namespaces`, `--quiet`), `yes` with exit 0 and `no` with exit 1, the namespace-scope warning and the `--list` columns; the `whoami` table; `--remove-extra-permissions` and `--remove-extra-subjects`; `--duration`; subresources in `--resource` and the resources allowed for `bind`, `escalate` and `impersonate`; and `failed to create rolebinding`. <!-- exam-version-literal: example 1.37 -->
- [kubectl auth can-i](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_can-i/), [kubectl auth whoami](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_whoami/), [kubectl auth reconcile](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_reconcile/) and [kubectl create token](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_token/) — the generated command references.
- [Role](https://kubernetes.io/docs/reference/kubernetes-api/rbac/role-v1/), [ClusterRole](https://kubernetes.io/docs/reference/kubernetes-api/rbac/cluster-role-v1/), [RoleBinding](https://kubernetes.io/docs/reference/kubernetes-api/rbac/role-binding-v1/) and [ClusterRoleBinding](https://kubernetes.io/docs/reference/kubernetes-api/rbac/cluster-role-binding-v1/) API references — the object fields used above.
- [Kubernetes v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md) — `create` required on `pods/exec`, `pods/attach` and `pods/portforward` for WebSocket requests behind the default-on gate (#134577), constrained impersonation (#134803), and `kubectl auth reconcile` retrying on conflict (#133323). [Kubernetes v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) — `ConstrainedImpersonation` promoted to beta and enabled by default (#137609). [Kubernetes v1.38 changelog](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L467) — `AuthorizePodWebsocketUpgradeCreatePermission` promoted to GA and locked on (#142860), and [the two kubectl WebSocket variables removed](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L479) (#142861). <!-- exam-version-literal: historical 1.35 1.36 1.38 -->
- [Version Skew Policy: kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl is supported within one minor version of `kube-apiserver`, so 1.36 to 1.38 for the 1.37 lab cluster. <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- The [Kubernetes 1.6 changelog](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/CHANGELOG/CHANGELOG-1.6.md) records RBAC's beta promotion. The [Kubernetes 1.8 release announcement](https://kubernetes.io/blog/2017/09/kubernetes-18-security-workloads-and/) records its graduation to stable. The [kubeadm 1.8 release notes](https://kubernetes.io/blog/2017/10/kubeadm-v18-released/) describe the Node authorizer change in kubeadm 1.7.
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` digest used by the lab (also in `docs/pins/kubernetes.yaml`) and "You *must* use the `@sha256` digest"; [kind kubeconfig export, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/kubeconfig/kubeconfig.go) — the exported kubeconfig is read from `/etc/kubernetes/admin.conf`.

## Next Module

[Module 1.7: kubeadm Basics](../module-1.7-kubeadm/) - Uncover cluster bootstrapping, node join procedures, and control plane lifecycle management.
