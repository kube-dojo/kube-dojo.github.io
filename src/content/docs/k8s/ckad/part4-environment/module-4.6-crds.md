---
revision_pending: false
title: "Module 4.6: Custom Resource Definitions (CRDs)"
slug: k8s/ckad/part4-environment/module-4.6-crds
sidebar:
  order: 6
lab:
  id: ckad-4.6-crds
  url: https://killercoda.com/kubedojo/scenario/ckad-4.6-crds
  duration: "40 min"
  difficulty: advanced
  environment: kubernetes
---

> **Complexity**: `[MEDIUM]` - CKAD competency "Discover and use resources that extend Kubernetes (CRD, Operators)" ([CNCF CKAD Curriculum](https://github.com/cncf/curriculum/blob/main/CKAD_Curriculum.pdf))
>
> **Time to Complete**: 45-60 minutes (planning estimate for reading and the exercise, excluding lab cluster creation)
>
> **Prerequisites**: Kubernetes resources and API structure, namespaces, and `kubectl apply`, `get`, `describe`, and `patch`
>
> **Exam environment**: The CKAD exam environment runs Kubernetes {{exam-version ckad}}.

---

## Learning Outcomes

After completing this module, you will be able to:

- **Design** a namespaced CustomResourceDefinition with schema validation, version flags, and predictable resource names.
- **Implement** custom resources and use `kubectl` discovery commands to confirm served resources, short names, and validation behavior.
- **Diagnose** validation, naming, scope, patch-type, and operator-reconciliation failures by separating API-server behavior from controller behavior.
- **Evaluate** when a CRD, ConfigMap, built-in workload API, or full Operator is the right abstraction for a Kubernetes platform.

## Why CRDs Exist

Suppose your platform team installs a database operator into a shared Kubernetes cluster. Application developers are told to submit `Database` objects instead of hand-writing StatefulSets, PersistentVolumeClaims, Services, Secrets, and backup CronJobs. The request looks simple, yet three real failure modes sit underneath it: if the schema accepts a misspelled field, the API server stores broken intent; if no operator is running, the `Database` object sits in etcd while no database is ever created; and if someone deletes the CRD itself, every `Database` object in every namespace disappears with it.

Custom Resource Definitions (CRDs) are how Kubernetes lets a cluster learn new nouns ([Custom Resources](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/api-extension/custom-resources/)). Built-in resources are like standard government forms: everyone knows what a Pod, a Service, and a Deployment look like. A CRD introduces a new official form with its own name, required fields, allowed values, and storage path. A controller—often packaged as an **Operator**—acts as the clerk who reads each submitted form, builds the real cluster resources, records progress in `status`, and keeps reconciling until reality matches the form ([Operator pattern](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/operator/)).

For CKAD, you do not have to write a production operator in Go. You need to read and use the contract between four actors: the **CRD** (the type definition), the **custom resource** (one instance of that type), the **API server** (which validates and stores instances), and the **controller** (which acts on them).

## How a CRD Extends the Kubernetes API

A `CustomResourceDefinition` is itself a cluster-scoped Kubernetes object in the `apiextensions.k8s.io/v1` API group ([Extend the Kubernetes API with CustomResourceDefinitions](https://v1-37.docs.kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/)). When you apply one, the API server dynamically serves a new REST endpoint at `/apis/<group>/<version>/<plural>` (or `/apis/<group>/<version>/namespaces/<namespace>/<plural>` for namespaced resources), complete with API discovery, RBAC authorization, admission, OpenAPI validation, watches, and standard `kubectl` commands.

The CRD's `metadata.name` must match `<plural>.<group>` exactly, or the API server rejects the definition ([API reference: CustomResourceDefinition](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/apiextensions/custom-resource-definition-v1/)).

```yaml
apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata:
  name: databases.example.com    # must be <plural>.<group>
spec:
  group: example.com
  scope: Namespaced
  names:
    plural: databases
    singular: database
    kind: Database
    shortNames:
    - db
  versions:
  - name: v1
    served: true
    storage: true
    schema:
      openAPIV3Schema:
        type: object
        properties:
          spec:
            type: object
            properties:
              engine:
                type: string
              size:
                type: string
```

Once that CRD is established, a user can submit a `Database` custom resource whose `apiVersion` combines the CRD's group and version (`example.com/v1`) and whose `kind` matches `spec.names.kind`:

```yaml
apiVersion: example.com/v1
kind: Database
metadata:
  name: my-database
spec:
  engine: postgres
  size: large
```

```text
┌─────────────────────────────────────────────────────────────┐
│                 CRD Creates New API Endpoint                │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Before CRD:                                                │
│  ┌─────────────────────────────────┐                       │
│  │ /api/v1/pods                    │                       │
│  │ /api/v1/services                │                       │
│  │ /apis/apps/v1/deployments       │                       │
│  └─────────────────────────────────┘                       │
│                                                             │
│  After CRD (group: example.com, plural: databases):        │
│  ┌─────────────────────────────────┐                       │
│  │ /api/v1/pods                    │                       │
│  │ /api/v1/services                │                       │
│  │ /apis/apps/v1/deployments       │                       │
│  │ /apis/example.com/v1/databases  │  ← NEW!               │
│  └─────────────────────────────────┘                       │
│                                                             │
│  Ordinary kubectl commands now work:                       │
│  $ kubectl get databases                                   │
│  $ kubectl describe database my-database                   │
│  $ kubectl delete database my-database                     │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

Notice the boundary: the CRD registers a new API type and stores valid objects, nothing more. It does not start Pods, provision disks, or configure PostgreSQL. If you create `my-database` when no controller watches `databases.example.com`, the API server stores the object cleanly and stops there.

> **Pause and predict:** You see a colleague run `kubectl get certificates` in a cluster. Is `Certificate` a built-in Kubernetes resource or a CRD-backed custom resource, and what command proves it?

<details>
<summary>Answer</summary>

`Certificate` is not a built-in Kubernetes resource. Prove it with API discovery: `kubectl api-resources` lists both built-in and CRD-backed resources alongside their API group, scope, and short names, while `kubectl get crd` lists only CRD definitions. If `certificates.cert-manager.io` appears in `kubectl get crd` and `kubectl api-resources` lists `certificates` under `cert-manager.io`, it is provided by an extension (cert-manager). On a cluster without that CRD, `kubectl get certificates` fails with `error: the server doesn't have a resource type "certificates"`.

</details>

## Reading and Writing a CRD Contract

Every field in a CRD changes what `kubectl` and the API server do. Learning the anatomy means reading four parts: naming and scope, versions, schema validation, and the subresources and extensions you will meet on third-party CRDs.

### Names, Scope, and Versions

The `spec.names` block defines every name users and YAML manifests use to address the type ([API reference: CustomResourceDefinition](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/apiextensions/custom-resource-definition-v1/)):

```yaml
names:
  plural: databases      # REST URL and list commands: kubectl get databases
  singular: database     # CLI singular alias: kubectl get database
  kind: Database         # Manifest kind: kind: Database
  shortNames:
  - db                   # Interactive shortcut: kubectl get db
  categories:
  - platform             # Group alias: kubectl get platform
```

Short names are handy at a terminal, but avoid them in automation unless you own the cluster, because another CRD can claim the same short name. Adding `all` to `categories` makes custom resources appear in `kubectl get all` ([Categories](https://v1-37.docs.kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/#categories)).

Before serving a CRD, the API server checks for name collisions inside the same API group and records two status conditions ([naming controller](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiextensions-apiserver/pkg/controller/status/naming_controller.go), [custom resource handler](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiextensions-apiserver/pkg/apiserver/customresource_handler.go)):

- **`NamesAccepted`**: `True` when `plural`, `singular`, `kind`, and `shortNames` do not collide with another CRD in the same group.
- **`Established`**: `True` once the API server is serving the endpoint.

If a brand-new CRD collides on names, `NamesAccepted` is `False` and `Established` stays `False`, so the type is never served. If an update to an already-established CRD introduces a conflicting name, `NamesAccepted` turns `False` while `Established` stays `True` and the server keeps answering under the previously accepted names (`status.acceptedNames`). Checking both conditions with `kubectl describe crd <name>` explains a CRD that exists yet refuses to answer to the name you typed.

`spec.scope` is either `Namespaced` or `Cluster` ([Namespaces](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/)):

- **`Namespaced`**: each instance belongs to one namespace, like a ConfigMap or Deployment. Use this for application-owned or tenant-owned intent so namespace RBAC and lifecycle isolation apply naturally.
- **`Cluster`**: instances exist outside any namespace, like a Node or StorageClass. Use this only for shared cluster-wide infrastructure (for example a `ClusterIssuer` or `GatewayClass`). `kubectl` ignores `--namespace` when querying a cluster-scoped custom resource.

`spec.versions` lets a CRD evolve without breaking existing manifests ([Versions in CustomResourceDefinitions](https://v1-37.docs.kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definition-versioning/)):

```yaml
versions:
- name: v1
  served: true       # Clients can request this version
  storage: true      # Persisted format in etcd (exactly one version must be true)
```

Multiple versions can have `served: true` during a migration (for example `v1beta1` alongside `v1`), while exactly one version has `storage: true` to define how objects are stored in etcd. If a manifest declares `apiVersion: example.com/v1beta1` when only `v1` is served, `kubectl` fails before the object reaches storage.

### Schema Validation, Defaults, and Unknown Fields

In `apiextensions.k8s.io/v1`, every version must declare a **structural** `openAPIV3Schema`—meaning every field has an explicit type, except subtrees explicitly marked with `x-kubernetes-int-or-string: true` or `x-kubernetes-preserve-unknown-fields: true` ([Specifying a structural schema](https://v1-37.docs.kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/#specifying-a-structural-schema)). That structure lets the API server validate, default, prune, and publish the schema for `kubectl explain`.

```yaml
schema:
  openAPIV3Schema:
    type: object
    required: ["spec"]
    properties:
      spec:
        type: object
        required: ["engine"]
        properties:
          engine:
            type: string
            enum: ["postgres", "mysql", "mongodb"]
          size:
            type: string
            default: "small"
```

When a user omits `spec.size`, the API server fills in `"small"` before storing and returning the object ([Defaulting](https://v1-37.docs.kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/#defaulting)). When a user submits a forbidden value, the API server rejects the request before any controller sees it.

> **Pause and predict:** With the schema above, what happens if you submit `spec.engine: redis`? Which component rejects it?

<details>
<summary>Answer</summary>

The API server rejects the object during schema validation—nothing is stored and no operator ever receives it. `kubectl apply` prints:

```text
The Database "my-database" is invalid: spec.engine: Unsupported value: "redis": supported values: "postgres", "mysql", "mongodb"
```

Whenever you see `The <Kind> "<name>" is invalid:`, inspect the manifest and the CRD schema first, not the operator logs.

</details>

Every Kubernetes {{exam-version ckad}} schema rejection follows a predictable pattern naming the kind, object name, field path, and rule ([kubectl error formatting](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/util/helpers.go)):

| Mistake on a `Cache` (`memoryLimit` required integer >= 128, `policy` enum `lru`/`lfu`) | Exact API-server rejection |
|---|---|
| `memoryLimit: "256"` (string, not integer) | `The Cache "bad-type" is invalid: spec.memoryLimit: Invalid value: "string": spec.memoryLimit in body must be of type integer: "string"` |
| `memoryLimit: 64` | `The Cache "too-small" is invalid: spec.memoryLimit: Invalid value: 64: spec.memoryLimit in body should be greater than or equal to 128` |
| `policy: fifo` | `The Cache "bad-policy" is invalid: spec.policy: Unsupported value: "fifo": supported values: "lru", "lfu"` |
| `memoryLimit` omitted | `The Cache "no-limit" is invalid: spec.memoryLimit: Required value` |

Notice the first row: a type error prints the received type (`"string"`), not the string value `"256"`.

What about a field the schema does **not** declare at all (like a typo `spec.polcy`)? That depends on server-side field validation ([API Concepts](https://v1-37.docs.kubernetes.io/docs/reference/using-api/api-concepts/), [Field pruning](https://v1-37.docs.kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/#field-pruning)):

- **`kubectl apply`, `create`, and `replace`** default to `--validate=strict` ([helpers.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/util/helpers.go)), so the API server refuses the request with `strict decoding error: unknown field "spec.polcy"` and stores nothing.
- **`--validate=warn`** drops (**prunes**) the unknown field, stores the remaining valid fields, and prints `Warning: unknown field "spec.polcy"`. **`--validate=ignore`** (or `--validate=false`) prunes silently.
- **`kubectl patch`** has no `--validate` flag and sends no field-validation directive, so the API server applies its default, `Warn` ([rest.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/handlers/rest.go)): a misspelled field in a merge patch is pruned with a `Warning: unknown field` line while `kubectl` reports the object as patched. Always treat that warning as a discarded edit and read the object back.
- A subtree marked `x-kubernetes-preserve-unknown-fields: true` opts out of pruning for undeclared keys directly under it, though pruning still applies inside any child declared under `properties` or `additionalProperties`.

### Subresources, CEL Rules, and Other Fields You Will Meet

Real-world CRDs add a few more fields under each version in `spec.versions[]`. Know what each does when you read `kubectl get crd <name> -o yaml`:

- **`subresources.status`** exposes a separate `/status` endpoint so users own `spec` and controllers own `status` ([Subresources](https://v1-37.docs.kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/#subresources), [strategy.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiextensions-apiserver/pkg/registry/customresource/strategy.go), [status_strategy.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiextensions-apiserver/pkg/registry/customresource/status_strategy.go)). Without it, any non-`metadata` update (even a status write) increments `metadata.generation`. With `subresources.status` enabled, normal create/update/patch requests ignore `status` changes, and controller updates to `/status` change only `status` without incrementing `metadata.generation`. That lets a controller record `status.observedGeneration` so you can see whether it has reconciled the latest `metadata.generation`. (A CRD can also enable `subresources.scale` so `kubectl scale` and HorizontalPodAutoscaler work on custom resources.)
- **`x-kubernetes-validations`** attaches Common Expression Language (CEL) rules to any schema node—for example enforcing that a `prod` database has at least two replicas ([Validation rules](https://v1-37.docs.kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/#validation-rules), [CEL in Kubernetes](https://v1-37.docs.kubernetes.io/docs/reference/using-api/cel/)). Stable since Kubernetes 1.29. A failed rule reports `Invalid value:` followed by `message` (or `messageExpression`, or a custom `reason`). <!-- exam-version-literal: historical 1.29 -->
- **Validation ratcheting** (stable and always on since Kubernetes 1.33) lets an update succeed when an already-stored invalid value stays unchanged, so tightening a CRD bound does not break unrelated edits to older objects; you still cannot write a new invalid value ([Validation ratcheting](https://v1-37.docs.kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/#validation-ratcheting)). Exceptions that do **not** ratchet include adding a field to `required`, `allOf`/`oneOf`/`anyOf`/`not`, and CEL transition rules referencing `oldSelf`. Numeric format bounds (`int32`, `int64`, `float`, `double`) have also been enforced since Kubernetes 1.36, with ratcheting protecting pre-existing out-of-range objects ([v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md)). <!-- exam-version-literal: historical 1.33 1.36 -->
- **`additionalPrinterColumns`** defines the columns `kubectl get <resource>` displays using JSONPath expressions ([Additional printer columns](https://v1-37.docs.kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/#additional-printer-columns)). Adding any custom column replaces the default `AGE` column unless you include an `Age` entry pointing to `.metadata.creationTimestamp` ([tableconvertor.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiextensions-apiserver/pkg/registry/customresource/tableconvertor/tableconvertor.go)). Missing columns never mean missing fields—use `-o yaml` or JSONPath for the full object.
- **`selectableFields`** (stable and always on since Kubernetes 1.32) lists extra fields that `kubectl get --field-selector` can filter server-side beyond the built-in `metadata.name` and `metadata.namespace` selectors ([Field selectors](https://v1-37.docs.kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/#field-selectors)). Filtering on any unlisted field fails with `field label not supported`. <!-- exam-version-literal: historical 1.32 -->

## Operating Custom Resources With `kubectl`

Once a CRD is established, daily work uses the same `kubectl` verbs you already know, plus three discovery commands that eliminate guessing.

### Discovering Types and Fields

On Kubernetes {{exam-version ckad}}, `kubectl get crd` prints `NAME`, `SCOPE`, `VERSIONS` (served versions only, marking the storage version with `(storage)`), and `CREATED AT`; adding `-o wide` adds `GROUP`, `KIND`, `SHORTNAMES`, and `ESTABLISHED` ([CRD tableconvertor](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiextensions-apiserver/pkg/registry/customresourcedefinition/tableconvertor/tableconvertor.go), [v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md)). <!-- exam-version-literal: example 1.37 -->

```bash
kubectl get crd                                    # list installed CRDs (add -o wide for group/kind/shortNames/Established)
kubectl describe crd databases.example.com         # check NamesAccepted and Established conditions
kubectl api-resources --api-group=example.com      # fresh list of plural, shortNames, apiVersion, scope, kind
kubectl explain databases.spec --recursive         # read the published OpenAPI v3 schema directly in the terminal
```

Keep two discovery details in mind:

1. **Do not confuse the CRD name with the resource name.** `databases.example.com` is the CRD object; `databases`, `database`, and `db` are the resource names for instances. If a name fails, check `kubectl api-resources --api-group=<group>` instead of guessing.
2. **Wait for both `Established` and fresh discovery.** Right after creating a CRD, wait with `kubectl wait --for=condition=Established crd/<name> --timeout=60s` ([`kubectl wait`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_wait/)). `kubectl` caches discovery data on disk for 6 hours ([config_flags.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/cli-runtime/pkg/genericclioptions/config_flags.go)); unknown-resource lookups refresh the cache automatically, and `kubectl api-resources` always fetches fresh discovery from the server unless you pass `--cached` ([apiresources.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/apiresources/apiresources.go)). The OpenAPI schema for `kubectl explain` can lag a second or two behind discovery, so re-run `explain` once if a brand-new CRD is not listed immediately.

### Patching Custom Resources

`kubectl patch` defaults to `--type=strategic`, which relies on Go struct merge tags compiled only into built-in Kubernetes types ([Update API Objects in Place Using kubectl patch](https://v1-37.docs.kubernetes.io/docs/tasks/manage-kubernetes-objects/update-api-object-kubectl-patch/), [patch.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/patch/patch.go)). Custom resources reject strategic merge patch with HTTP 415 and leave the object unchanged:

```text
error: application/strategic-merge-patch+json is not supported by example.com/v1, Kind=Website: the body of the request was in an unknown format - accepted media types include: application/json-patch+json, application/merge-patch+json, application/apply-patch+yaml
```

Use one of the three supported update mechanisms instead:

- **JSON merge patch (`--type=merge`)**: merges objects recursively (omitted keys stay intact, lists are replaced whole, `null` deletes a key). Best for most CLI edits.
- **JSON patch (`--type=json`)**: applies an explicit array of `add`, `replace`, or `remove` operations—useful when editing a single element of a list.
- **Server-Side Apply (`kubectl apply --server-side`)**: tracks field ownership in `metadata.managedFields` so multiple controllers or tools do not silently clobber each other's fields ([Server-Side Apply](https://v1-37.docs.kubernetes.io/docs/reference/using-api/server-side-apply/)).

```bash
# JSON merge patch (preferred for simple field updates)
kubectl patch website my-blog --type=merge -p '{"spec":{"replicas":2}}'

# JSON patch (explicit operation on one path)
kubectl patch website my-blog --type=json -p '[{"op":"replace","path":"/spec/replicas","value":3}]'
```

### Recognizing Common Ecosystem CRDs

A fresh cluster has no CRDs (`kubectl get crd` prints `No resources found`). In real clusters, you will often meet CRDs installed by well-known ecosystem projects:

| Project | API group(s) | Common CRDs | Reference |
|---|---|---|---|
| **cert-manager** | `cert-manager.io`, `acme.cert-manager.io` | `certificates`, `certificaterequests`, `issuers` (namespaced), `clusterissuers` (cluster-scoped) | [cert-manager Certificate docs](https://cert-manager.io/docs/usage/certificate/) |
| **Prometheus Operator** | `monitoring.coreos.com` | `prometheuses`, `alertmanagers`, `servicemonitors`, `podmonitors`, `prometheusrules` | [Prometheus Operator overview](https://prometheus-operator.dev/docs/getting-started/introduction/) |
| **Gateway API** | `gateway.networking.k8s.io` | `gatewayclasses` (cluster-scoped), `gateways`, `httproutes`, `grpcroutes`, `referencegrants` | [Gateway API overview](https://gateway-api.sigs.k8s.io/docs/concepts/api-overview/) |

> **Warning — Deleting a CRD deletes every custom resource of that type across the entire cluster:**
> A CRD carries the `customresourcecleanup.apiextensions.k8s.io` finalizer ([CRD finalizer controller](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiextensions-apiserver/pkg/controller/finalizer/crd_finalizer.go)). Running `kubectl delete crd <name>` stops new writes, deletes **every stored instance in every namespace**, and then removes the API endpoint ([Delete a CustomResourceDefinition](https://v1-37.docs.kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/#delete-a-customresourcedefinition)). If an operator watches those instances, deleting the CRD can trigger mass deletion of real databases, TLS secrets, or persistent volumes. Always delete individual custom resources for routine cleanup, back up custom resources before administrative CRD changes, and restrict `delete` on `customresourcedefinitions` through RBAC.

## Operators and the Reconciliation Boundary

An Operator pairs a CRD with a controller running inside the cluster ([Controllers](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/controller/), [Operator pattern](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/operator/)). The CRD defines desired state; the controller runs a watch loop that drives actual cluster state toward that desired state and reports progress in `status`.

```text
┌─────────────────────────────────────────────────────────────┐
│                    Operator Pattern                          │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  1. User Creates Custom Resource                            │
│  ┌─────────────────────────────────┐                       │
│  │ apiVersion: example.com/v1      │                       │
│  │ kind: Database                  │                       │
│  │ spec:                           │                       │
│  │   engine: postgres              │                       │
│  └─────────────────────────────────┘                       │
│                    │                                        │
│                    ▼                                        │
│  2. Controller Watches for Database CRs                    │
│  ┌─────────────────────────────────┐                       │
│  │ Operator Pod                    │                       │
│  │ - Sees new Database CR          │                       │
│  │ - Creates StatefulSet           │                       │
│  │ - Creates Service               │                       │
│  │ - Creates Secret (password)     │                       │
│  │ - Updates CR status             │                       │
│  └─────────────────────────────────┘                       │
│                    │                                        │
│                    ▼                                        │
│  3. Actual Resources Created                               │
│  ┌─────────────────────────────────┐                       │
│  │ StatefulSet: my-database        │                       │
│  │ Service: my-database            │                       │
│  │ Secret: my-database-creds       │                       │
│  └─────────────────────────────────┘                       │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

Four controller mechanisms show up when you operate or debug operator-managed custom resources:

- **Status conditions and `observedGeneration`**: mature controllers write `status.conditions` (`Ready`, `Reconciling`, `Degraded`) and copy the reconciled `metadata.generation` into `status.observedGeneration`. If `metadata.generation` is higher than `observedGeneration`, the controller has not finished processing your latest edit.
- **Owner references**: when a controller attaches `metadata.ownerReferences` to generated StatefulSets, Services, or Secrets, Kubernetes garbage collection removes those child resources automatically when the parent custom resource is deleted ([Owners and Dependents](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/owners-dependents/)).
- **Finalizers**: when cleanup requires external work (such as flushing a cloud bucket or taking a final backup), the controller adds an entry to `metadata.finalizers` ([Finalizers](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/finalizers/)). Kubernetes keeps the object in `Terminating` until the controller finishes and removes its finalizer. If the controller is down or broken, the custom resource stays stuck in `Terminating`—a controller-lifecycle issue, not a schema bug.
- **Controller RBAC**: a controller may have permission to watch `Database` objects yet lack permission to create StatefulSets or Secrets. Events, status conditions, and `kubectl auth can-i` expose that gap quickly.

> **Stop and think:** A `Database` CRD exists and `kubectl apply` accepts your `my-database` object, yet no StatefulSet or Pod appears. What is missing, and which command should you run before opening operator logs?

<details>
<summary>Answer</summary>

A working reconciliation loop is missing—the CRD only told the API server how to store `Database` objects. Before tailing logs, run `kubectl describe database my-database` and inspect its `status`, conditions, and events. Empty status and no events point to a missing or stopped controller; a condition like `Ready=False` with a reason tells you directly what the controller is blocked on (such as missing RBAC or an invalid referenced Secret).

</details>

## Debugging CRD Failures and Choosing the Right Abstraction

When a CRD workflow breaks, work through four layers in order instead of jumping straight to controller logs:

1. **Discovery**: Does `kubectl get crd <name>` exist, are `NamesAccepted` and `Established` both `True` in `kubectl describe crd`, and does `kubectl api-resources --api-group=<group>` list the plural and scope? Applying a manifest before establishment fails with `no matches for kind ... ensure CRDs are installed first`.
2. **Schema and field validation**: If `kubectl apply` fails with `The <Kind> "<name>" is invalid` or `strict decoding error: unknown field`, the API server rejected the request before any controller saw it. Check `kubectl explain <plural>.spec` or the CRD's `openAPIV3Schema` and CEL rules. For example, if a `KafkaTopic` manifest fails with `spec.partitions in body should be greater than or equal to 1`, restarting the Kafka operator will never help—fix the manifest or ask the CRD owner to update the schema.
3. **Scope and namespace**: If `kubectl get <plural>` returns nothing, check whether the CRD is `Namespaced` in `kubectl api-resources` and re-run with `-n <namespace>` or `-A`.
4. **Reconciliation**: If the custom resource exists in the right namespace, run `kubectl describe <resource> <name>` to read `status` and namespaced events, then check the operator's Deployment, Pod logs, RBAC (`kubectl auth can-i`), and `metadata.finalizers` (if stuck terminating).

When deciding whether a problem even needs a CRD, start from lifecycle rather than habit:

```text
Need to model new Kubernetes-facing desired state?
  |
  +-- No --> Use a built-in resource, ConfigMap, Secret, or app config.
  |
  +-- Yes
       |
       +-- Does a built-in Kubernetes API already fit?
       |      +-- Yes --> Use the built-in API.
       |      +-- No  --> Does something reconcile it continuously?
       |                     +-- No  --> Storage-only CRD (document that clearly).
       |                     +-- Yes --> CRD + Operator.
```

| Choice | Fits Best When | Avoid When |
|---|---|---|
| **Built-in API** | Deployments, Services, Jobs, or standard workloads already express the need | Domain fields and custom status cannot fit cleanly |
| **ConfigMap / Secret** | One workload only needs key-value configuration or credentials | You need schema validation, API discovery, status, or controller lifecycle |
| **CRD without controller** | You want typed, RBAC-protected storage and discovery for custom intent | Users expect real infrastructure to appear automatically |
| **CRD + Operator** | Many teams declare domain intent that a maintained controller reconciles continuously | No team can own controller upgrades, RBAC, and observability |

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---|---|---|
| Confusing the CRD name with the resource name | Both work with `kubectl`, e.g. `databases.example.com` vs `databases` | Run `kubectl api-resources --api-group=<group>` to see the exact resource name and short names |
| Deleting a CRD to clean up instances | `kubectl delete crd` looks like deleting one object | Delete individual custom resources instead; restrict `delete` on CRDs with RBAC |
| Expecting a CRD alone to create workloads | The API server accepts and stores the custom resource cleanly | Check `describe` status/events, then verify the watching controller is running with valid RBAC |
| Debugging operator logs for a schema rejection | The error appears during `kubectl apply`, before any watch event fires | Read the field path in the error and compare with `kubectl explain <plural>.spec` |
| Using default `kubectl patch` on a custom resource | Default `--type=strategic` is unsupported for custom resources (HTTP 415) | Pass `--type=merge` or `--type=json`, or use `kubectl apply --server-side` |
| Ignoring `Warning: unknown field` on `kubectl patch` | `kubectl patch` triggers server default `Warn`, pruning typos silently | Fix the misspelled field, re-run the patch, and read the object back with `-o yaml` |

## Quiz

<details>
<summary>Question 1: You install a <code>Database</code> CRD and apply a valid <code>Database</code> object, and <code>kubectl get database my-database</code> shows it, yet no StatefulSet or Service appears. What should you check next?</summary>

The API server accepted and stored the object, so the gap is on the reconciliation side. Run `kubectl describe database my-database` to inspect its `status` and events, then verify whether a database operator Deployment and Pod are running with RBAC permissions to watch `Database` objects and create child resources. A CRD alone only extends storage and validation.

</details>

<details>
<summary>Question 2: A teammate runs <code>kubectl delete crd databases.example.com</code> and every namespace loses its <code>Database</code> objects. Why did that happen, and how do you prevent it?</summary>

Deleting a CRD triggers its `customresourcecleanup.apiextensions.k8s.io` finalizer, which makes the API server delete every stored custom resource of that type across all namespaces before removing the CRD endpoint. Prevent it by restricting `delete` on `customresourcedefinitions` via RBAC, backing up critical custom resources, and deleting individual instances for routine cleanup.

</details>

<details>
<summary>Question 3: <code>kubectl apply</code> rejects a <code>KafkaTopic</code> with <code>spec.partitions: Invalid value: 0: spec.partitions in body should be greater than or equal to 1</code>. Where is the mismatch?</summary>

The mismatch is between the manifest and the CRD's OpenAPI v3 schema. The API server rejected the object before the Kafka operator ever received it, so restarting or inspecting the operator will not help. Either submit a partition count of at least `1` or have the CRD owner relax the schema if `0` is meant to be valid.

</details>

<details>
<summary>Question 4: A developer runs <code>kubectl get databases</code> in the <code>staging</code> namespace and sees nothing, even though <code>my-database</code> exists in <code>production</code>. What is happening?</summary>

The `Database` CRD has `scope: Namespaced`, so each custom resource lives inside a single namespace. The object is intact in `production`; query it with `kubectl get databases -n production` or `kubectl get databases -A`.

</details>

<details>
<summary>Question 5: <code>kubectl get crd databases.example.com</code> succeeds, yet <code>kubectl get database</code> fails with <code>error: the server doesn't have a resource type "database"</code>. What should you check?</summary>

Run `kubectl api-resources --api-group=example.com` to see what resource names the server actually serves, and run `kubectl describe crd databases.example.com` to inspect its `NamesAccepted` and `Established` conditions plus `status.acceptedNames`. A new CRD with a name conflict never becomes `Established`, and an update conflict leaves an established CRD answering only under its earlier accepted names.

</details>

<details>
<summary>Question 6: A script runs <code>kubectl patch website my-blog -p '{"spec":{"replicas":2}}'</code> and fails with <code>application/strategic-merge-patch+json is not supported by example.com/v1, Kind=Website</code>. Why, and what should it run instead?</summary>

`kubectl patch` defaults to `--type=strategic`, which requires compiled-in merge metadata that only built-in Kubernetes types have. Custom resources refuse strategic merge patch with HTTP 415 and change nothing. Switch the script to `--type=merge` (or `--type=json` for targeted list edits), or use `kubectl apply --server-side`, and read the object back afterward.

</details>

<details>
<summary>Question 7: <code>kubectl apply</code> refuses a <code>Cache</code> manifest with <code>strict decoding error: unknown field "spec.polcy"</code>, while <code>kubectl patch cache c1 --type=merge -p '{"spec":{"polcy":"lfu"}}'</code> exits 0 with a warning. What changed on <code>c1</code>?</summary>

Nothing in `spec` changed. `kubectl apply` defaults to `--validate=strict` and refuses undeclared fields. `kubectl patch` sends no field-validation setting, so the API server uses its default `Warn`, prunes the unknown `spec.polcy` field, prints `Warning: unknown field "spec.polcy"`, and leaves `spec.policy` untouched. Fix the spelling to `policy` and re-run the patch.

</details>

## Hands-On Exercise

In this exercise you spin up a throwaway Kubernetes 1.37 practice cluster with `kind`, register your own CRDs, observe schema defaults and validation rejections, compare cluster-scoped and namespaced CRDs, prove that deleting a CRD removes its custom resources, and finish by extending an existing CRD with a status subresource and a CEL rule. Every task uses plain `kubectl` commands. <!-- exam-version-literal: example 1.37 -->

### Setup

Create a fresh practice cluster pinned to the Kubernetes 1.37 node image from the [kind v0.33.0 release](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0). In another terminal, run the export line first. <!-- exam-version-literal: example 1.37 -->

```bash
kind get clusters            # kubedojo-ckad46 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-ckad46.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-ckad46 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

`kubectl get nodes` should list `kubedojo-ckad46-control-plane` in `Ready` status with version `v1.37.0`.

### Task 1: Install the Website CRD and Discover Its API

**Goal:** Install a namespaced `Website` CRD (`websites.example.com`, group `example.com`, version `v1`, short name `ws`) with a required string `spec.domain`, an integer `spec.replicas` bounded between `1` and `10` (default `1`), and `Domain`, `Replicas`, and `Age` printer columns, then wait until it is `Established`.

**Hint:** Apply the `apiextensions.k8s.io/v1` CRD manifest with `kubectl apply -f - <<'EOF'`, then run `kubectl wait --for=condition=Established crd/websites.example.com --timeout=60s`.

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata: { name: websites.example.com }
spec:
  group: example.com
  scope: Namespaced
  names: { plural: websites, singular: website, kind: Website, shortNames: [ws] }
  versions:
  - name: v1
    served: true
    storage: true
    schema:
      openAPIV3Schema:
        type: object
        required: [spec]
        properties:
          spec:
            type: object
            required: [domain]
            properties:
              domain: { type: string }
              replicas: { type: integer, minimum: 1, maximum: 10, default: 1 }
    additionalPrinterColumns:
    - { name: Domain, type: string, jsonPath: .spec.domain }
    - { name: Replicas, type: integer, jsonPath: .spec.replicas }
    - { name: Age, type: date, jsonPath: .metadata.creationTimestamp }
EOF
kubectl wait --for=condition=Established crd/websites.example.com --timeout=60s
```

</details>

**Check:**

```bash
kubectl get crd websites.example.com
kubectl api-resources --api-group=example.com
kubectl explain websites.spec
```

`get crd` shows `websites.example.com`, `Namespaced`, and `v1(storage)`; `api-resources` lists `websites` with short name `ws`, `example.com/v1`, `true`, and `Website`; `explain` lists `domain` (`-required-`) and `replicas`. If `api-resources` is empty, `kubectl describe crd websites.example.com` will show `NamesAccepted` or `Established` as `False`; if `api-resources` lists `websites` but `explain` lags for a second, re-run `explain` once.

### Task 2: Create Custom Resources, Observe Defaults, and Patch Safely

**Goal:** Create two `Website` objects—`my-blog` (`domain: blog.example.com`, `replicas: 3`) and `my-shop` (`domain: shop.example.com`, omitting `replicas`)—then update `my-blog` to `replicas: 2` with a JSON merge patch.

**Hint:** Omit `replicas` on `my-shop` so the API server fills in the schema default (`1`), and pass `--type=merge` to `kubectl patch`.

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: example.com/v1
kind: Website
metadata: { name: my-blog }
spec: { domain: blog.example.com, replicas: 3 }
---
apiVersion: example.com/v1
kind: Website
metadata: { name: my-shop }
spec: { domain: shop.example.com }
EOF
kubectl patch website my-blog --type=merge -p '{"spec":{"replicas":2}}'
```

</details>

**Check:**

```bash
kubectl get ws
kubectl get website my-shop -o jsonpath='{.spec.replicas}{"\n"}'
kubectl patch website my-blog -p '{"spec":{"replicas":4}}'
```

`kubectl get ws` prints the custom `DOMAIN`, `REPLICAS`, and `AGE` columns with `my-blog` at `2` and `my-shop` at `1`; the JSONPath prints `1`; and the third command fails with `application/strategic-merge-patch+json is not supported by example.com/v1, Kind=Website` because default strategic merge patch is refused for custom resources. If `my-shop` prints an empty line instead of `1`, the CRD schema is missing `default: 1` on `spec.replicas`.

### Task 3: Enforce Schema Rules and Strict Field Validation

**Goal:** Install a namespaced `Cache` CRD (`caches.drill.example.com`, group `drill.example.com`, version `v1`) requiring integer `spec.memoryLimit` (`minimum: 128`) and optional `spec.policy` (`enum: [lru, lfu]`), then create a valid `Cache` named `good-cache` (`memoryLimit: 256`, `policy: lru`).

**Hint:** Wait for `Established` on `crd/caches.drill.example.com` before applying `good-cache`.

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata: { name: caches.drill.example.com }
spec:
  group: drill.example.com
  scope: Namespaced
  names: { plural: caches, singular: cache, kind: Cache }
  versions:
  - name: v1
    served: true
    storage: true
    schema:
      openAPIV3Schema:
        type: object
        required: [spec]
        properties:
          spec:
            type: object
            required: [memoryLimit]
            properties:
              memoryLimit: { type: integer, minimum: 128 }
              policy: { type: string, enum: [lru, lfu] }
EOF
kubectl wait --for=condition=Established crd/caches.drill.example.com --timeout=60s
```

```bash
kubectl apply -f - <<'EOF'
apiVersion: drill.example.com/v1
kind: Cache
metadata: { name: good-cache }
spec: { memoryLimit: 256, policy: lru }
EOF
```

</details>

**Check:**

```bash
kubectl get caches
kubectl apply -f - <<<'{"apiVersion":"drill.example.com/v1","kind":"Cache","metadata":{"name":"too-small"},"spec":{"memoryLimit":64}}'
kubectl apply -f - <<<'{"apiVersion":"drill.example.com/v1","kind":"Cache","metadata":{"name":"typo"},"spec":{"memoryLimit":256,"polcy":"lru"}}'
```

`kubectl get caches` lists only `good-cache`; the second command fails with `spec.memoryLimit in body should be greater than or equal to 128`; and the third fails with `strict decoding error: unknown field "spec.polcy"`. If either invalid manifest prints `created`, your CRD schema is missing `minimum: 128` or `--validate` was disabled.

### Task 4: Compare a Cluster-Scoped CRD With a Namespaced One

**Goal:** Install a cluster-scoped `BackupPolicy` CRD (`backuppolicies.drill.example.com`, short name `bp`, category `drill`) with `spec.schedule` (string) and `spec.retentionDays` (integer `minimum: 1`), then create a `BackupPolicy` named `nightly` (`schedule: "0 2 * * *"`, `retentionDays: 7`).

**Hint:** Set `scope: Cluster` and `categories: [drill]` in the CRD manifest.

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata: { name: backuppolicies.drill.example.com }
spec:
  group: drill.example.com
  scope: Cluster
  names: { plural: backuppolicies, singular: backuppolicy, kind: BackupPolicy, shortNames: [bp], categories: [drill] }
  versions:
  - name: v1
    served: true
    storage: true
    schema:
      openAPIV3Schema:
        type: object
        properties:
          spec:
            type: object
            properties:
              schedule: { type: string }
              retentionDays: { type: integer, minimum: 1 }
EOF
kubectl wait --for=condition=Established crd/backuppolicies.drill.example.com --timeout=60s
```

```bash
kubectl apply -f - <<'EOF'
apiVersion: drill.example.com/v1
kind: BackupPolicy
metadata: { name: nightly }
spec: { schedule: "0 2 * * *", retentionDays: 7 }
EOF
```

</details>

**Check:**

```bash
kubectl api-resources --api-group=drill.example.com --namespaced=false
kubectl get drill
kubectl get bp nightly -n kube-system -o jsonpath='namespace=[{.metadata.namespace}] schedule={.spec.schedule}{"\n"}'
```

`api-resources` lists `backuppolicies` with `NAMESPACED` set to `false`; `kubectl get drill` lists `nightly` through its category; and the JSONPath prints `namespace=[] schedule=0 2 * * *` even when `-n kube-system` is passed, proving the object has no namespace. If `kubectl get bp nightly -n kube-system` returns `NotFound`, the CRD was created with `scope: Namespaced` instead of `Cluster`.

### Task 5: Delete a CRD and Prove Its Custom Resources Vanish With It

**Goal:** Confirm `my-blog` and `my-shop` still exist, then delete `crd/websites.example.com` on this practice cluster and prove that both custom resources and the API endpoint are gone. (Do not run `kubectl delete crd` like this on a shared or production cluster—as warned above, it removes every instance across all namespaces.)

**Hint:** List `websites` first, delete the CRD, then check `kubectl api-resources --api-group=example.com` and query `my-blog` with `kubectl get --raw`.

<details>
<summary>Solution</summary>

```bash
kubectl get websites -o name
kubectl delete crd websites.example.com
```

</details>

**Check:**

```bash
kubectl api-resources --api-group=example.com
kubectl get --raw /apis/example.com/v1/namespaces/default/websites/my-blog
```

`api-resources` prints only the header row with no resources under `example.com`, and `kubectl get --raw` fails with `Error from server (NotFound): the server could not find the requested resource`. If `get --raw` returns JSON for `my-blog`, the CRD is still terminating or was not deleted.

### Challenge: Add a Status Subresource and CEL Rule to an Existing CRD

**Goal:** Extend the existing `caches.drill.example.com` CRD in place—without deleting it—to enable `subresources.status`, add `status.phase` (string), and add a CEL rule (`x-kubernetes-validations`) on `spec` requiring caches with `memoryLimit >= 512` to set `policy: lru`. Then record `status.phase: Ready` on `good-cache` via the `/status` subresource.

**Hint:** Use `kubectl patch crd caches.drill.example.com --type=json` to add `/spec/versions/0/subresources`, `status`, and `x-kubernetes-validations`, then run `kubectl patch cache good-cache --subresource=status --type=merge -p '{"status":{"phase":"Ready"}}'`.

<details>
<summary>Solution</summary>

```bash
kubectl patch crd caches.drill.example.com --type=json -p '[
  {"op":"add","path":"/spec/versions/0/subresources","value":{"status":{}}},
  {"op":"add","path":"/spec/versions/0/schema/openAPIV3Schema/properties/status","value":{"type":"object","properties":{"phase":{"type":"string"}}}},
  {"op":"add","path":"/spec/versions/0/schema/openAPIV3Schema/properties/spec/x-kubernetes-validations","value":[{"rule":"self.memoryLimit < 512 || (has(self.policy) && self.policy == \"lru\")","message":"caches of 512 or more require policy lru"}]}
]'
```

```bash
kubectl patch cache good-cache --subresource=status --type=merge -p '{"status":{"phase":"Ready"}}'
```

</details>

**Check:**

```bash
kubectl get cache good-cache -o jsonpath='status=[{.status.phase}] gen={.metadata.generation}{"\n"}'
kubectl apply -f - <<'EOF'
apiVersion: drill.example.com/v1
kind: Cache
metadata: { name: big-lfu }
spec: { memoryLimit: 512, policy: lfu }
EOF
```

The first command prints `status=[Ready] gen=1` (confirming `/status` updated without incrementing `metadata.generation`), and the second fails with `caches of 512 or more require policy lru`. If `status=[]` or `big-lfu` is created, check `kubectl get crd caches.drill.example.com -o yaml` for missing `subresources.status` or `x-kubernetes-validations`.

### Cleanup

Delete the practice cluster and its kubeconfig file when you finish:

```bash
kind delete cluster --name kubedojo-ckad46
rm -f "$HOME/kubedojo-ckad46.yaml"
```

## Sources

- [CKAD Curriculum (CNCF)](https://github.com/cncf/curriculum/blob/main/CKAD_Curriculum.pdf) — "Discover and use resources that extend Kubernetes (CRD, Operators)" under Application Environment, Configuration and Security.
- [Custom Resources (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/api-extension/custom-resources/) — custom resources as API extensions and storage-only behavior without a controller. <!-- exam-version-literal: example 1.37 -->
- [Extend the Kubernetes API with CustomResourceDefinitions (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/) — `<plural>.<group>` naming, `Established` and discovery readiness, deletion of all instances with the CRD, structural schemas, field pruning, defaulting, CEL validation rules (stable since 1.29), field selectors (stable since 1.32), validation ratcheting (stable since 1.33), printer columns, `status` and `scale` subresources, and categories. <!-- exam-version-literal: example 1.37 --> <!-- exam-version-literal: historical 1.29 1.32 1.33 -->
- [API reference: CustomResourceDefinition v1 (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/apiextensions/custom-resource-definition-v1/) — CRD fields and status conditions. <!-- exam-version-literal: example 1.37 -->
- [Versions in CustomResourceDefinitions (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definition-versioning/) — `served` and `storage` version flags. <!-- exam-version-literal: example 1.37 -->
- [Update API Objects in Place Using kubectl patch (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/manage-kubernetes-objects/update-api-object-kubectl-patch/) and [Server-Side Apply (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/using-api/server-side-apply/) — why strategic merge patch is unsupported on custom resources, JSON merge patch, JSON patch, and field ownership. <!-- exam-version-literal: example 1.37 -->
- [API Concepts (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/using-api/api-concepts/) and [CEL in Kubernetes (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/using-api/cel/) — `fieldValidation` directives (`Strict`, `Warn`, `Ignore`) and CEL validation expressions. <!-- exam-version-literal: example 1.37 -->
- [Operator pattern](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/operator/), [Controllers](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/controller/), [Namespaces](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/), [Owners and Dependents](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/owners-dependents/), and [Finalizers](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/finalizers/) (Kubernetes v1.37). <!-- exam-version-literal: example 1.37 -->
- Kubernetes v1.37.0 source: [CRD tableconvertor](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiextensions-apiserver/pkg/registry/customresourcedefinition/tableconvertor/tableconvertor.go), [custom resource tableconvertor](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiextensions-apiserver/pkg/registry/customresource/tableconvertor/tableconvertor.go), [custom resource strategy](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiextensions-apiserver/pkg/registry/customresource/strategy.go), [status strategy](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiextensions-apiserver/pkg/registry/customresource/status_strategy.go), [naming controller](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiextensions-apiserver/pkg/controller/status/naming_controller.go), [custom resource handler](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiextensions-apiserver/pkg/apiserver/customresource_handler.go), [CRD finalizer controller](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiextensions-apiserver/pkg/controller/finalizer/crd_finalizer.go), [kubectl patch](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/patch/patch.go), [kubectl helpers](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/util/helpers.go), [kubectl api-resources](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/apiresources/apiresources.go), [request fieldValidation default](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/handlers/rest.go), and [kubectl discovery cache](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/cli-runtime/pkg/genericclioptions/config_flags.go). <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) (numeric format range enforcement with ratcheting) and [Kubernetes v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) (new `kubectl get crd` columns). <!-- exam-version-literal: historical 1.36 1.37 -->
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — pinned `kindest/node:v1.37.0` image digest.
- Ecosystem CRD docs: [cert-manager Certificate](https://cert-manager.io/docs/usage/certificate/), [Prometheus Operator Introduction](https://prometheus-operator.dev/docs/getting-started/introduction/), and [Gateway API Overview](https://gateway-api.sigs.k8s.io/docs/concepts/api-overview/).

## Next Module

[Module 4.7: Authentication, Authorization, and Admission Control](../module-4.7-auth-and-admission/) - Trace the API request pipeline through authentication, application RBAC, Pod Security Admission, and ValidatingAdmissionPolicy.
