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
:::caution[Use caution with commands]
Some commands on this page may delete resources or files you already have. We are fixing them. Until then, run the commands only in an environment you can afford to lose.
:::

> **Complexity**: `[MEDIUM]` - CKAD competency "Discover and use resources that extend Kubernetes (CRD, Operators)" (Application Environment, Configuration and Security)
>
> **Time to Complete**: 45-60 minutes — an unmeasured planning estimate for the reading and the exercise; lab cluster creation is excluded.
>
> **Prerequisites**: Understanding of Kubernetes resources and API structure, namespaces, and `kubectl apply`, `get`, `describe` and `patch`
>
> **Exam environment**: The CKAD exam environment runs Kubernetes {{exam-version ckad}}. Lesson checked against the Kubernetes 1.37 documentation, release notes and source on 2026-12-02; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

---

## Learning Outcomes

After completing this module, you will be able to:
- **Design** a namespaced CustomResourceDefinition with schema validation, version flags, and predictable resource names.
- **Implement** custom resources and use `kubectl` discovery commands to confirm served resources, short names, and validation behavior.
- **Diagnose** validation, naming, scope, patch-type, and operator-reconciliation failures by separating API-server behavior from controller behavior.
- **Evaluate** when a CRD, ConfigMap, built-in workload API, or full Operator is the right abstraction for a Kubernetes platform.

## Why This Module Matters

Hypothetical scenario: your platform team installs a database operator into a shared Kubernetes cluster. Application teams are told to create `Database` objects instead of writing StatefulSets, PersistentVolumeClaims, Services, Secrets, and backup CronJobs by hand. The first request appears simple, but the operational stakes are high: if the CRD schema accepts misspelled fields, the API server stores invalid intent; if the operator is missing, the custom object exists but no database appears; if someone deletes the CRD, every custom resource of that type is deleted with it.

That scenario is why CRDs matter for CKAD candidates even when the exam does not ask you to write a production-grade operator. Custom Resource Definitions extend the Kubernetes API with new nouns, so `kubectl get databases` can become as natural as `kubectl get pods`. The API server stores and validates those new objects, while a controller, often packaged as an Operator, watches the objects and turns declared intent into real cluster resources.

The practical skill is not memorizing one CRD manifest. The skill is reading the contract between the CRD, the custom resource, the API server, and the controller. On the Kubernetes version the exam runs, that contract is strict enough to catch many mistakes before an operator ever runs: the API server checks every custom resource against the CRD's schema, and `kubectl` asks it to refuse fields the schema does not know. It is also flexible enough that teams can model domain-specific workflows such as certificates, monitoring rules, gateways, backups, and databases.

The custom forms analogy still works well. Kubernetes built-in resources are like standard government forms: everyone recognizes a Pod, a Service, and a Deployment. A CRD lets an organization introduce a new official form with its own required fields, allowed values, and storage location. The operator is the clerk that reads submitted forms, performs the work, records status, and keeps checking until reality matches the form.

## CRDs Extend the Kubernetes API

A CustomResourceDefinition is a Kubernetes object that tells the API server about another Kubernetes object type. That sounds circular at first, but it is the same extension mechanism used by many mature platform projects. You create one cluster-scoped CRD named in `plural.group` form, and the API server starts serving a new REST endpoint under `/apis/<group>/<version>/<plural>` (with `/namespaces/<namespace>/` before the plural for a namespaced type), complete with discovery, authorization, admission, validation, watch support, and standard `kubectl` behavior.

Think of the CRD as the registration desk, not the workload itself. Registering `databases.example.com` tells Kubernetes how to accept objects named `Database`, but it does not create a database engine, a disk, or a network endpoint. The CRD gives the cluster a new vocabulary word; a custom resource uses that vocabulary word; a controller may then translate that resource into lower-level resources.

Here is a compact CRD. It is intentionally small so the shape is visible before the later sections add validation details, discovery commands, and operator behavior. Notice that the CRD uses `apiextensions.k8s.io/v1`, declares `example.com` as its API group, serves one version named `v1`, and defines the names that users will type through `kubectl`. The `metadata.name` must be exactly the plural followed by the group, or the API server refuses the CRD.

```yaml
apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata:
  name: databases.example.com    # plural.group format
spec:
  group: example.com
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
  scope: Namespaced
  names:
    plural: databases
    singular: database
    kind: Database
    shortNames:
    - db
```

Once that CRD is established, a user can submit a custom resource. The custom resource has the group and version from the CRD in `apiVersion`, the `kind` from `spec.names.kind`, normal Kubernetes metadata, and a `spec` payload whose shape should match the schema. From the API server's point of view, this object is not a second-class note tucked into a ConfigMap; it is an API object with the same storage, watch, RBAC, and admission pipeline that built-in resources use.

```yaml
apiVersion: example.com/v1
kind: Database
metadata:
  name: my-database
spec:
  engine: postgres
  size: large
```

Pause and predict: you see `kubectl get certificates` being used in a cluster. Is `Certificate` a built-in Kubernetes resource, a CRD-backed custom resource, or something else? Before running a command, decide what evidence would prove the answer, because CKAD tasks often reward fast discovery more than prior knowledge of every add-on project.

<details>
<summary>Answer</summary>

It is not built in: no core Kubernetes API group has a `certificates` resource that `kubectl get certificates` would list. The proof is API discovery. `kubectl api-resources` lists both built-in resources and CRD-backed resources, including their API groups, whether they are namespaced, and any short names. `kubectl get crd` lists only the CRD definitions themselves. If `certificates.cert-manager.io` exists as a CRD and `kubectl api-resources` shows `certificates` in the `cert-manager.io` group, the resource is provided by an extension, cert-manager in this case, rather than by the Kubernetes core API. On a cluster without cert-manager, the same command fails with `error: the server doesn't have a resource type "certificates"`.

</details>

The endpoint view explains why normal commands work after a CRD is accepted. Kubernetes already serves built-in endpoints such as Pods, Services, and Deployments. A CRD adds another endpoint under `/apis`, and `kubectl` learns about it through discovery rather than carrying a hard-coded list of every possible resource kind in the ecosystem.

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
│  kubectl commands now work:                                │
│  $ kubectl get databases                                   │
│  $ kubectl describe database my-database                   │
│  $ kubectl delete database my-database                     │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

The important boundary is that CRDs extend the API, not the scheduler, not the kubelet, and not application code by themselves. If you create a `Database` custom resource and no controller watches that type, the API server will happily store the object and do nothing more. That is not a Kubernetes failure; it is a missing reconciliation loop, and diagnosing that boundary is one of the main operational skills in this module.

## Anatomy of a CRD Schema

A useful CRD is more than a name. It defines how people refer to the resource, where resource instances live, which versions are served, which version is used for storage, and which field shapes the API server accepts. Each piece changes the behavior a user sees through `kubectl`, so learning the manifest is really learning the API contract.

### Names, Scope, and Versions

The `names` block is the user-facing vocabulary. The plural form is used in URLs and common list commands, the singular form is accepted by the CLI, the kind appears in YAML, and short names give interactive shortcuts when the author provides them. Short names are convenient, but they should not be used in scripts unless the team controls the CRD, because a short name can collide with another resource or be absent in a different cluster. The optional `categories` list puts the resource into named groups, so `kubectl get <category>` lists every resource in that group; a CRD that adds the category `all` makes its objects appear in `kubectl get all`.

```yaml
names:
  plural: databases      # Used in URLs: /apis/example.com/v1/databases
  singular: database     # Used in CLI: kubectl get database
  kind: Database         # Used in YAML: kind: Database
  shortNames:
  - db                   # Shortcuts: kubectl get db
  categories:
  - platform             # Groups: kubectl get platform
```

The API server checks those names before it serves anything. A new CRD whose plural, singular, short name, or kind collides with another CRD in the same group gets a `NamesAccepted` condition of `False` and never becomes `Established`, so neither requests nor discovery reach the type. A conflicting change to a CRD that is already established is different: `NamesAccepted` turns `False`, but the type stays established and keeps answering under the names it had already accepted, so the new name simply does not work. Reading both conditions with `kubectl describe crd <name>` is the quickest way to explain a CRD that exists but does not answer to the name you typed.

Scope decides whether each custom resource belongs to a namespace or to the whole cluster. A namespaced resource behaves like a ConfigMap or Secret: `kubectl get databases -n production` and `kubectl get databases -n staging` can show different objects. A cluster-scoped resource behaves more like a Node or StorageClass: there is one shared namespace-free collection, and RBAC needs to be designed with cluster-level access in mind.

```yaml
scope: Namespaced    # Resources exist in namespaces
# or
scope: Cluster       # Resources are cluster-wide
```

Scope is not a stylistic choice. Use namespaced scope when the object represents application-owned intent, tenant-owned configuration, or something that should follow namespace lifecycle and namespace RBAC boundaries. Use cluster scope when the object represents infrastructure shared across namespaces, such as a cluster-wide policy, gateway class, or storage backend definition. If you choose cluster scope for tenant intent, you make isolation harder; if you choose namespace scope for shared infrastructure, you may force duplicate objects and unclear ownership.

Versions let a CRD evolve without breaking every client at once. A version with `served: true` can be requested through the API, while the single version with `storage: true` is the version written to etcd. Production CRDs often begin with alpha or beta versions, later add a stable version, and keep old versions served for a migration window while conversion logic or compatible schemas protect existing resources.

```yaml
versions:
- name: v1
  served: true       # API server serves this version
  storage: true      # Store in etcd using this version (only one can be true)
```

For CKAD work, you usually need to read these flags rather than design a multi-version conversion plan. If a manifest uses `apiVersion: example.com/v1beta1` but the CRD serves only `v1`, `kubectl` cannot map the kind to a resource and the request fails before it reaches storage, so no controller ever sees it. If two versions are served but only one is storage, the API server can accept both versions while persisting the storage version internally.

Versioning becomes important the moment a CRD leaves a private lab and becomes a contract for other teams. A field that looks harmless today can become hard to remove once GitOps repositories, Helm charts, scripts, and controllers depend on it. For that reason, good CRD authors treat early versions as experimental, publish stable versions only when the schema has settled, and avoid changing field meanings under the same version name.

The `served` and `storage` flags also explain a subtle migration behavior. Serving an old version lets existing manifests keep applying while users move to a newer API version. Storing only one version keeps new writes in a single shape. In advanced CRDs, conversion webhooks can translate between versions, but CKAD-level troubleshooting still begins with reading which versions are served and which one is storage.

### Schema Validation and Its Error Messages

Schema validation is the part that prevents bad intent from entering the cluster. With `openAPIV3Schema`, the CRD author declares types, required fields, enumerations, defaults, numeric bounds, object structures, and other constraints. The API server applies these constraints to every create and update, so a wrong value is rejected immediately instead of turning into a silent operator failure later.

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

This schema says the custom resource must include `spec`, that `spec.engine` is required, that the engine must be one of three strings, and that `spec.size` has a default when omitted. The schema does not know how to run PostgreSQL or MongoDB. It only protects the API boundary so the stored object has a predictable shape for users, admission controllers, controllers, documentation tools, and `kubectl explain`.

The `apiextensions.k8s.io/v1` API requires every CRD schema to be structural, which means every field has a declared type, except subtrees explicitly marked `x-kubernetes-int-or-string` or `x-kubernetes-preserve-unknown-fields`. That regularity is what lets the API server prune, default, and validate every object the same way. It helps users because a rejected manifest names the exact field path that failed, and it helps controllers because the watch stream contains objects with expected shapes.

Before running this, what output do you expect if `engine` is set to `redis`? The answer matters because it tells you which component is enforcing the contract.

```yaml
apiVersion: example.com/v1
kind: Database
metadata:
  name: my-database
spec:
  engine: redis
  size: large
```

<details>
<summary>Answer</summary>

The API server rejects the object during validation, so the database operator never receives it through its watch stream and nothing is stored. `kubectl apply` prints the error in a fixed form: the kind and name, the field path, the rejected value, and the rule.

```text
The Database "my-database" is invalid: spec.engine: Unsupported value: "redis": supported values: "postgres", "mysql", "mongodb"
```

When you see this class of error, inspect the CRD schema before debugging controller logs, because the controller did not get a chance to act on the rejected object.

</details>

Learn to read the four schema rejections you will meet most often, because each names its rule. The messages below are the ones a Kubernetes {{exam-version ckad}} API server returns for a `Cache` resource whose `spec.memoryLimit` is a required integer with `minimum: 128` and whose `spec.policy` is an enum of `lru` and `lfu`; the hands-on exercise produces each of them.

| You sent | The API server answers |
|----------|------------------------|
| `memoryLimit: "256"` (a string) | `The Cache "bad-type" is invalid: spec.memoryLimit: Invalid value: "string": spec.memoryLimit in body must be of type integer: "string"` |
| `memoryLimit: 64` | `The Cache "too-small" is invalid: spec.memoryLimit: Invalid value: 64: spec.memoryLimit in body should be greater than or equal to 128` |
| `policy: fifo` | `The Cache "bad-policy" is invalid: spec.policy: Unsupported value: "fifo": supported values: "lru", "lfu"` |
| no `memoryLimit` | `The Cache "no-limit" is invalid: spec.memoryLimit: Required value` |

Read each error from left to right. A wrong type reports the type it received (`"string"`) rather than your value, so `"256"` in quotes is the clue that YAML turned the number into a string. Older client-side messages in the `ValidationError(...)` form came from `kubectl` checking the manifest itself; with the default strict field validation, the API server validates the object and these server messages are what you see.

Strict schemas also protect against misspellings. Without a schema that requires `engine`, a user might submit `engin: postgres`, the API server might store the object, and the operator might ignore it or record a vague status condition. A good CRD fails early with a precise error, which is friendlier for application teams and safer for automation.

Defaults are useful, but they should not hide important choices. A default like `size: small` can make simple examples easier, while a default for a destructive retention policy could create unexpected data loss. When you inspect a CRD, read defaults as part of the API behavior, not as documentation decoration. A custom resource read back from the API may include fields the user did not write because the API server filled in schema defaults.

The `spec` and `status` split is another part of the schema contract. Users write desired state in `spec`; controllers write observed state in `status` when the CRD enables a status subresource. That separation prevents a normal user update from accidentally overwriting controller observations, and it makes troubleshooting clearer because you can compare what the user asked for with what the operator has actually seen or achieved.

### Unknown Fields, Pruning, and Field Validation

A field the schema does not declare is an unknown field, and what happens to it depends on the field-validation setting of the request. `kubectl apply`, `create`, and `replace` default to `--validate=strict`, which asks the API server to refuse the request: a typo such as `polcy` under `spec` fails with an error containing `strict decoding error: unknown field "spec.polcy"`, and nothing is stored. With `--validate=warn`, the API server drops the field, stores the rest, and returns a warning; with `--validate=false` (or `ignore`), it drops the field silently. Dropping undeclared fields before storage is called pruning.

`kubectl patch` has no `--validate` flag and sends no field-validation setting, so the API server uses its own default, `Warn`: an unknown field inside a patch is pruned and `kubectl` prints `Warning: unknown field "spec.polcy"` while reporting the patch as applied. A schema can opt a subtree out of pruning with `x-kubernetes-preserve-unknown-fields: true`: fields under that node that the schema does not declare are stored as sent, and the API server cannot warn about typos among them. Pruning resumes inside any child the schema does declare there, under `properties` or `additionalProperties`, so an undeclared field inside such a child is still refused, warned about, or dropped by the rules above.

The safe debugging habit follows from those rules: apply the manifest, then read back the stored object with `kubectl get <resource> <name> -o yaml` to see what the API server kept, and treat any `Warning: unknown field` line as a field that was thrown away.

### Reading the Rest of a Third-Party CRD

Third-party CRDs often carry more than OpenAPI types. You do not need to write these extensions for CKAD, but you need to recognize them when `kubectl get crd <name> -o yaml` shows them, because each one changes what you see or what the API server accepts.

- **`x-kubernetes-validations`** holds Common Expression Language (CEL) rules that relate fields, such as "production databases need at least two replicas". A failed rule is reported like any other field error, by default as `Invalid value:` followed by the rule's text; a rule's `reason` can change that prefix (for example `FieldValueRequired` gives `Required value`), and its `messageExpression` can build the text instead of the fixed `message`. To match an error to its rule, read the rule's `reason`, `message` and `messageExpression` together.
- **Validation ratcheting** means an update is accepted while an existing invalid value stays unchanged, for the validations that ratchet: tightening a bound such as a `maximum` does not break edits to unrelated fields of old objects, but you still cannot change a value into an invalid one. Some changes do not ratchet, among them adding a field to `required` and CEL transition rules that use `oldSelf`; after such a change, even a label-only edit of an old object can fail until the object is fixed. The CRD documentation lists every exception.
- **`additionalPrinterColumns`** choose the columns `kubectl get` prints; once defined, they replace the default AGE column unless the author adds it back. Missing columns never mean missing fields, so use `-o yaml` or JSONPath when you need the full object.
- **`selectableFields`** list extra fields that `kubectl get --field-selector` can filter on the server; every custom resource also supports `metadata.name` and, when namespaced, `metadata.namespace`. Selecting on any other field fails with `field label not supported`.
- **`kubectl explain <plural>.spec`** reads the OpenAPI v3 schema the API server publishes for each CRD version, marks required fields `-required-`, and is often the fastest way to learn the fields of an unfamiliar custom resource.
- **`categories`**, described above, explain why a custom type appears in `kubectl get all` or in another group listing.

> **Feature snapshot — as of 2026-12, for Kubernetes 1.37.** Feature stages change between minors; check the CRD documentation for your cluster's version before relying on a row. <!-- exam-version-literal: example 1.37 -->

| Schema feature | Field | Stage |
|----------------|-------|-------|
| CEL validation rules | `x-kubernetes-validations` | Stable since 1.29 <!-- exam-version-literal: historical 1.29 --> |
| Field selectors on custom fields | `selectableFields` | Stable since 1.32, always on <!-- exam-version-literal: historical 1.32 --> |
| Validation ratcheting on update | no field; automatic | Stable since 1.33, always on <!-- exam-version-literal: historical 1.33 --> |
| Ranges of numeric formats (`int32`, `int64`, `float`, `double`) enforced | `format` | Since 1.36; objects stored earlier with out-of-range values are kept through ratcheting <!-- exam-version-literal: historical 1.36 --> |
| Printer columns, categories, short names | `additionalPrinterColumns`, `names.categories`, `names.shortNames` | Stable in `apiextensions.k8s.io/v1` |
| `kubectl get crd` columns | NAME, SCOPE, VERSIONS, CREATED AT; GROUP, KIND, SHORTNAMES and ESTABLISHED with `-o wide` | Since 1.37 <!-- exam-version-literal: historical 1.37 --> |

**Kubernetes 1.38 upgrade** — Remove `CRDValidationRatcheting` and `CustomResourceFieldSelectors` from `--feature-gates` before upgrading. [Both gates are gone](https://github.com/kubernetes/kubernetes/blob/v1.38.0/CHANGELOG/CHANGELOG-1.38.md#L1244). Validation ratcheting still applies, and you can still filter custom resources by fields listed in `selectableFields`. <!-- exam-version-literal: example 1.38 -->

## Working With Custom Resources

CRDs are discovered and operated through ordinary Kubernetes commands. That is one of their best design qualities: once the API server knows the new resource, users do not need a special client just to list, describe, patch, delete, or explain it. The same mental model you use for Deployments applies, with one added step: identify the API group, exact resource name, scope, and schema before assuming what a command should show.

Start with the definitions. `kubectl get crd` lists cluster-scoped CRD objects, not the custom resources created from them; on a Kubernetes {{exam-version ckad}} cluster each row shows the CRD name, its scope, its served versions with `(storage)` after the storage version, and its creation time. `kubectl describe crd` is useful because it shows versions, names, accepted names, and the `NamesAccepted` and `Established` conditions. `kubectl get crd <name> -o yaml` is the deepest view when you need to inspect validation, status subresources, printer columns, or version flags.

```bash
# List all CRDs (add -o wide for group, kind, short names and Established)
kubectl get crd

# Describe a CRD
kubectl describe crd databases.example.com

# Get CRD YAML
kubectl get crd databases.example.com -o yaml
```

After the CRD exists, use the resource names defined by the CRD. Plural names are common for listing, singular names are readable for a single object, and short names are convenient if they are present. For scripts and learning material, the full `kubectl` binary name is safer than a shell alias, because aliases do not expand in non-interactive shells and copied examples should run as written.

```bash
# List custom resources (once CRD exists)
kubectl get databases
kubectl get db                    # Using shortName

# Describe a CR
kubectl describe database my-database

# Get CR YAML
kubectl get database my-database -o yaml

# Delete a CR
# kubectl delete database my-database
```

The most common discovery mistake is mixing the CRD name with the resource name. `databases.example.com` is the CRD object name, while `databases`, `database`, and possibly `db` are names for the custom resource endpoint. If `kubectl get database` fails, do not guess the plural; run `kubectl api-resources --api-group=example.com` or inspect `spec.names` in the CRD.

```bash
# List CRDs
kubectl get crd

# View CRD details
kubectl describe crd NAME

# Work with custom resources (RESOURCE is the plural, singular or short name)
kubectl get RESOURCE
kubectl describe RESOURCE NAME
# kubectl delete RESOURCE NAME

# Get API resources of one group (includes CRD-backed types)
kubectl api-resources --api-group=example.com

# Check if CRD exists
kubectl get crd databases.example.com
```

`kubectl explain` works for custom resources because the API server publishes each CRD's structural schema. That makes it a fast exam tool: it tells you accepted field paths and required fields without opening documentation in another window. Right after a CRD is created, the published schema can lag a few seconds behind; if `explain` cannot find the resource yet, repeat the command once discovery lists the type, instead of looping on it blindly.

```bash
kubectl explain databases
kubectl explain databases.spec
kubectl explain databases.spec --recursive
```

### Patching Custom Resources

`kubectl patch` defaults to a strategic merge patch (`--type=strategic`). Strategic merge relies on patch metadata, such as which list fields merge by a key, that exists only for the built-in Go types compiled into Kubernetes. A custom resource has no such metadata, so the API server's custom resource handler accepts only JSON patch, JSON merge patch, and server-side apply, and refuses a strategic merge patch with HTTP 415 Unsupported Media Type. `kubectl` reports it like this:

```text
error: application/strategic-merge-patch+json is not supported by example.com/v1, Kind=Website: the body of the request was in an unknown format - accepted media types include: application/json-patch+json, application/merge-patch+json, application/apply-patch+yaml
```

Nothing changes on the object. Use `--type=merge` for most custom resource edits. A JSON merge patch merges objects recursively: a scalar it names is replaced, a field it does not name is kept (patching `{"spec":{"replicas":2}}` leaves `spec.domain` as it was), a list it names is replaced as a whole, and a field set to `null` is removed. Use `--type=json` when you need a precise operation such as removing one list entry. Server-side apply (`kubectl apply --server-side`) also works and tracks field ownership, which matters when several tools edit the same object.

```bash
# Default strategic merge patch: refused for a custom resource
# kubectl patch website my-blog -p '{"spec":{"replicas":4}}'

# JSON merge patch: accepted
# kubectl patch website my-blog --type=merge -p '{"spec":{"replicas":2}}'

# JSON patch: one explicit operation
# kubectl patch website my-blog --type=json -p '[{"op":"replace","path":"/spec/replicas","value":3}]'
```

Remember the field-validation rule from the schema section: a merge patch that misspells a field is not refused but pruned, with a `Warning: unknown field` line, so read the object back after an important patch.

### Recognizing Common Third-Party CRDs

Some CRDs are worth recognizing because they appear in many clusters. cert-manager creates certificate-related resources, the Prometheus Operator creates monitoring resources, and Gateway API provides gateway and route resources. Recognition helps you move faster, but the reliable method is still discovery through the API server, not memory, and a fresh cluster, including the kind cluster in this module's exercise, has none of them installed: there, `kubectl get crd` prints `No resources found`.

> **Ecosystem snapshot — as of 2026-12 (checked 2026-12-02 against each project's releases and CRD manifests).** Project releases and CRD lists change; verify against the project before relying on a row.

| Project | API group | Example CRDs on a cluster that has it installed | Release checked |
|---------|-----------|-------------------------------------------------|-----------------|
| cert-manager | `cert-manager.io`, `acme.cert-manager.io` | `certificates`, `certificaterequests`, `issuers` (namespaced), `clusterissuers` (cluster-scoped), plus `orders` and `challenges` for ACME | v1.21.3 <!-- exam-version-literal: example 1.21 --> |
| Prometheus Operator | `monitoring.coreos.com` | `prometheuses`, `alertmanagers`, `servicemonitors`, `podmonitors`, `prometheusrules`, and more | v0.95.2 |
| Gateway API (standard channel) | `gateway.networking.k8s.io` | `gatewayclasses` (cluster-scoped), `gateways`, `httproutes`, `grpcroutes`, `referencegrants`; `httproutes` served as `v1` (storage) and `v1beta1` | v1.7.0 |

```bash
# On a cluster with these projects installed: list their CRDs by group
kubectl get crd -o name | grep cert-manager.io
# customresourcedefinition.apiextensions.k8s.io/certificates.cert-manager.io
# ...

kubectl get crd -o name | grep monitoring.coreos.com
kubectl get crd -o name | grep gateway.networking.k8s.io
```

Which approach would you choose here and why: read the CRD YAML first, run `kubectl explain`, or inspect operator logs? If the question is "what fields can I set," start with schema and explain. If the question is "why did my valid object not create child resources," move to status, events, and controller logs. That order prevents you from debugging the wrong layer.

## Operators and Reconciliation

An Operator is usually described as "CRD plus controller," but the phrase is only useful if you keep the two responsibilities separate. The CRD defines the shape of desired state. The controller watches custom resources, compares desired state with actual cluster state, creates or updates supporting objects, records status, and repeats whenever something changes.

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

The diagram shows the operational boundary clearly. The user creates one custom resource. The controller sees that object and creates a StatefulSet, a Service, a Secret, and often other resources such as PersistentVolumeClaims, backup jobs, PodDisruptionBudgets, or monitoring rules. The custom resource is the stable interface; the generated resources are implementation details managed by the operator.

That split is powerful because it lets domain experts encode operational knowledge once. Instead of teaching every application team how to set every PostgreSQL flag, the platform team publishes a `Database` API with fields such as `engine`, `size`, `backupPolicy`, and `version`. The operator can translate those fields into safe Kubernetes primitives, enforce naming conventions, rotate credentials, and update status conditions that users can inspect.

| Benefit | Example |
|---------|---------|
| Abstraction | Create `Database`, operator handles StatefulSet, PVC, etc. |
| Automation | Operator handles backups, failover, scaling |
| Domain expertise | Operator knows how to properly configure Postgres |
| Day 2 operations | Upgrades, restores, monitoring built-in |

The table is useful, but it hides an important tradeoff. Operators reduce repeated manual work only when the controller is actively maintained, observable, and compatible with the cluster version. A neglected operator can become a fragile dependency because users keep submitting custom resources while the reconciliation logic lags behind API changes, image changes, or operational requirements.

Status conditions are the operator's public progress report. A mature controller does not force users to infer everything from child resources or logs; it updates fields such as observed generation, readiness, reason, message, and last transition time. When a custom resource has useful conditions, the fastest troubleshooting command is often `kubectl describe <resource> <name>` because it shows whether the controller accepted the latest desired state and what it is waiting for.

Observed generation is especially helpful because it connects a user's latest edit to the controller's latest reconciliation. When the CRD enables the status subresource, the API server increments `metadata.generation` on every change except changes to `metadata` or `status` (in practice, `spec` edits), and a controller can copy that value into status after processing the change. If `metadata.generation` is newer than the observed generation, the controller has not reconciled the latest version yet. That distinction is more precise than simply asking whether a child Pod exists.

Finalizers are another operator mechanism that CRD users encounter during deletion. A controller can add a finalizer string to a custom resource to delay deletion while it cleans up external systems or child resources. If the controller is gone or broken, the custom resource may sit in a terminating state because Kubernetes is waiting for the finalizer to be removed. That is a controller-lifecycle problem, not a schema-validation problem.

Owner references connect generated child resources back to the custom resource when the owner and child are in compatible scopes. They help Kubernetes garbage collection remove child resources after the owner is deleted, but they are not a substitute for operator logic. A database operator might still need finalizers because it manages external backups, cloud resources, or ordered shutdown steps that Kubernetes garbage collection cannot understand.

RBAC is part of reconciliation too. A controller can watch `Database` objects successfully but fail to create StatefulSets or Secrets if its service account lacks permissions. In that case the custom resource exists, the operator pod runs, and the schema is valid, yet reconciliation still fails. Status conditions and events should point toward authorization errors, which is why reading the custom resource before tailing logs is a practical habit.

Additional printer columns can make CRDs feel like built-in resources by showing selected fields in `kubectl get` output. For example, a `Database` CRD might print engine, size, ready status, and age. These columns do not change the stored object, but they improve operational scanning and can reveal whether a controller is writing status. If a CRD lacks printer columns, use `-o yaml` or JSONPath instead of assuming the resource has no useful state.

Stop and think: a CRD for `Database` exists in the cluster, and you create a `Database` custom resource, but no actual database gets provisioned. What is missing, and which command would you run before opening the operator logs?

<details>
<summary>Answer</summary>

What is missing is a working controller for the type: the API server stored the object, which is all a CRD can do. Before opening logs, run `kubectl describe database <name>` and read its status, conditions, and events, because those show whether any controller has seen the object at all. No status and no events usually mean no controller is running for the type; a condition such as `Ready=False` with a reason means the controller saw the object and is telling you what it is waiting for.

</details>

The controller boundary also explains why deletion behavior deserves caution. Deleting a custom resource should trigger the operator's cleanup logic if the operator uses finalizers. Deleting the CRD itself is much broader: the CRD carries the `customresourcecleanup.apiextensions.k8s.io` finalizer, so the API server stops accepting new objects of that type, deletes every existing custom resource of the type in every namespace, and only then removes the CRD and its endpoint. Treat CRD deletion as an administrative change, not as a normal application cleanup command.

A well-designed operator makes this boundary visible instead of mysterious. It documents which fields users own, which child resources it owns, which status conditions it writes, and what happens during deletion. That documentation is not just for platform engineers. CKAD users benefit because the same clues show up in `kubectl describe`, YAML output, events, and RBAC failures during ordinary troubleshooting.

## Debugging and Discovery Workflow

When a CRD-backed workflow fails, resist the urge to jump straight to controller logs. The API server and the controller fail in different ways, and the error location tells you which evidence matters. A validation failure means the API server rejected the object. A successful apply followed by no child resources points toward reconciliation. A command that cannot find the resource may be a naming, group, version, or scope problem.

The first branch is discovery. Confirm that the CRD exists, that it is established, and that the resource appears in API discovery. Two readiness signals are involved: the API server's handler answers requests for a new type once its names are accepted, while discovery lists the type only once the CRD is `Established`, and `kubectl` finds types through discovery. The Kubernetes documentation therefore calls waiting for `Established` and then watching discovery for your resource the reliable readiness check. A manifest applied too early fails with `no matches for kind "Database" in version "example.com/v1"` and the hint `ensure CRDs are installed first`.

The second branch is schema. If `kubectl apply` fails with a validation message, inspect `spec.versions[*].schema.openAPIV3Schema`. Look for required fields, enum values, minimums, type mismatches, CEL rules, and nested object shapes. Remember that CRD validation happens before the controller sees the object, so controller logs are not the first evidence for schema rejection.

The third branch is scope and namespace. A namespaced CRD can have one `my-database` object in `dev` and another in `production`; a cluster-scoped CRD cannot. If `kubectl get databases` shows nothing, add `-A` or the expected namespace, then compare `kubectl api-resources` output to see whether the resource is namespaced. This single check prevents many false assumptions about missing resources.

The last branch is reconciliation. If the custom resource is accepted and visible, describe it, inspect its `status` field, check events, then inspect the operator deployment, pods, RBAC, and logs. Many operators record conditions such as `Ready`, `Reconciling`, or `Error` directly on the custom resource, and those status fields are usually more focused than scrolling through every controller log line.

Events are short-lived but valuable. A controller may emit an event when it cannot create a child resource, when it rejects a value that passed basic schema validation, or when it is waiting for an external dependency. Because events are namespaced for namespaced resources, query the same namespace as the custom resource. If the resource is cluster-scoped, expect the event pattern to vary by controller implementation.

Managed fields can help when server-side apply or multiple automation systems are involved. They show which field manager last claimed ownership of particular fields, which can explain why an update conflicts or why a field keeps reverting. You do not need to memorize the full managed-fields format for CKAD, but knowing that it exists helps you distinguish a validation problem from a field-ownership or automation-overwrite problem.

Discovery cache staleness can create confusing moments during fast CRD creation and deletion. `kubectl` caches discovery data under its cache directory for up to six hours. Commands that cannot map a resource name refresh that cache and retry, and `kubectl api-resources` always asks the server unless you pass `--cached`, so it is the command to run when you need a fresh answer. In scripts, wait for the condition with `kubectl wait --for=condition=Established crd/<name> --timeout=60s`, then retry a fresh `kubectl api-resources --api-group=<group> -o name` a bounded number of times until it lists the resource, checking the command's exit status as well as its output, so the next command does not depend on timing luck and a failing command never looks like an empty answer.

RBAC errors should be read literally. A user may have permission to create custom resources in a namespace but not permission to list CRDs, or an operator may have permission to watch the custom resource but not to create the child resources it needs. These are different subjects and verbs. `kubectl auth can-i` is often the right next command when the error message says forbidden rather than invalid.

Deletion debugging has its own order. If a custom resource stays terminating, inspect metadata finalizers, then check whether the controller that owns the finalizer is running. Removing a finalizer manually can unblock a lab, but it can also skip cleanup that the operator was supposed to perform. In real environments, finalizer removal should be a deliberate recovery action with a clear understanding of what cleanup is being bypassed.

Schema and controller validation can both exist, and they fail at different times. The API server catches structural mistakes such as wrong types, missing required fields, enum violations, and broken CEL rules. A controller may still reject a semantically valid object because the requested database version is unavailable, a referenced Secret is missing, or an external quota is exhausted. Good troubleshooting asks which layer had enough information to make the decision.

This diagnostic order is also a CKAD time saver. The exam rewards precise use of `kubectl`, and CRDs can look unfamiliar under pressure. If you separate "is the API endpoint present," "was the object accepted," "is the object in the namespace I queried," and "is a controller reconciling it," most CRD problems collapse into a small set of repeatable commands.

Exercise scenario: a teammate gives you a `KafkaTopic` manifest and says the operator should create the topic automatically. `kubectl apply` rejects `spec.partitions: 0` with a minimum-value error. The correct fix is not to restart the Kafka operator; it is to either submit a value accepted by the CRD schema or ask the CRD owner to change the schema if `0` is supposed to mean "operator decides."

## Worked Example: Website CRD

This worked example uses a small `Website` CRD because it is small enough to inspect in one sitting. The point is not to build a website operator; there is no controller in this example. The point is to see the API server accept a new resource type, store custom resources, expose the resource through discovery, support `kubectl explain`, and enforce the boundary between stored intent and automated action. The hands-on exercise below runs the same steps, with checks, on a disposable cluster.

Use one Bash session and a fresh disposable cluster that only you use. Export `KUBECONFIG` with the absolute path to its single kubeconfig file. Use the `default` namespace and keep the context fixed. Stop on any error or interruption and use a fresh cluster for another run. The API server can publish a new type a few seconds late, so `explain46` tries `explain` up to 16 times. The later kind lab has its own setup.

```bash
ck46() {
  [[ ${KUBECONFIG:-} == /* && $KUBECONFIG != *:* && -s $KUBECONFIG ]] || { echo "Check KUBECONFIG" >&2; return 1; }
  command kubectl --kubeconfig "$KUBECONFIG" --namespace default "$@"
}
create46() {
  local id
  id=$(ck46 create -f - -o jsonpath='{.metadata.uid}') && [[ -n $id ]] && printf %s "$id"
}
delete46() {
  [[ -n ${2:-} ]] && ck46 delete --raw "$1" -f - <<< '{"kind":"DeleteOptions","apiVersion":"v1","preconditions":{"uid":"'"$2"'"}}'
}
explain46() { local n; for n in {1..15}; do ck46 explain "$1" 2>/dev/null && return; sleep 2; done; ck46 explain "$1"; }
```

First create the CRD and wait until the API endpoint is established. The wait command is not decorative. Without it, a fast terminal can submit the first custom resource before discovery lists the new type, producing a confusing "no matches for kind" error even though the CRD was just applied successfully.

```bash
site_ready= blog_uid= shop_uid=
site_uid=$(create46 <<'EOF'
apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata:
  name: websites.example.com
spec:
  group: example.com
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
              domain:
                type: string
              replicas:
                type: integer
  scope: Namespaced
  names:
    plural: websites
    singular: website
    kind: Website
    shortNames:
    - ws
EOF

# Verify CRD created and API endpoint is established
) && ck46 wait --for=condition=Established --timeout=60s crd/websites.example.com &&
  site_ready=$site_uid && ck46 get crd websites.example.com && explain46 websites >/dev/null
```

Now create two custom resources. They will be stored by the API server because the CRD exists and the `spec` fields match the schema types. No Deployment, Service, or Ingress appears, because this example deliberately has no controller watching `Website` objects. That absence is useful: it forces you to see what a CRD alone does and does not do.

```bash
blog_uid= shop_uid=
if [[ -n ${site_ready:-} ]] && current=$(ck46 get crd websites.example.com -o jsonpath='{.metadata.uid}') && [[ $current == "$site_ready" ]]; then
  blog_uid=$(create46 <<'EOF'
apiVersion: example.com/v1
kind: Website
metadata:
  name: my-blog
spec:
  domain: blog.example.com
  replicas: 3
EOF
  ) && [[ -n $blog_uid ]] && shop_uid=$(create46 <<'EOF'
apiVersion: example.com/v1
kind: Website
metadata:
  name: my-shop
spec:
  domain: shop.example.com
  replicas: 5
EOF
  )
fi

# List using different names
kubectl get websites
kubectl get website
kubectl get ws
```

Inspect one object and patch it. The patch command uses `--type=merge` because the default strategic merge patch is refused for custom resources with the `415` error shown in the patching section: strategic merge needs type metadata that only built-in types have.

```bash
# Describe
kubectl describe website my-blog

# Get YAML
kubectl get ws my-blog -o yaml

# Edit with a JSON merge patch (the default strategic merge patch is refused for custom resources)
[[ -n ${blog_uid:-} && -n ${shop_uid:-} ]] && ck46 patch websites.example.com my-blog --type=merge -p '{"metadata":{"uid":"'"$blog_uid"'"},"spec":{"replicas":2}}'
```

Finally, confirm discovery and schema visibility. `kubectl api-resources` shows the new resource group, namespaced status, kind, and short names, and it always asks the server, so it also refreshes `kubectl`'s discovery cache. `kubectl explain` reads the published schema and helps you navigate the custom object fields without leaving the terminal; if it cannot find the resource right after the CRD was created, repeat it once discovery lists `websites`.

```bash
# Check API resources
kubectl api-resources --api-group=example.com

# Use explain
kubectl explain websites.spec
```

Remove just the two Website objects. Each delete sends the UID from its create response as a precondition. A replacement with the same name has a different UID, so the server refuses that delete. Check for an empty list and a CRD that still exists. Deleting the CRD would erase Websites in every namespace.

```bash
if [[ -n ${blog_uid:-} ]]; then delete46 /apis/example.com/v1/namespaces/default/websites/my-blog "$blog_uid" && blog_uid=; fi &&
if [[ -n ${shop_uid:-} ]]; then delete46 /apis/example.com/v1/namespaces/default/websites/my-shop "$shop_uid" && shop_uid=; fi &&
ck46 get websites.example.com &&
ck46 get crd websites.example.com
```

The example ends at the cleanup because it has proven the full API behavior: definition, establishment, custom resource creation, listing through plural and short names, description, YAML retrieval, merge patch, discovery, explanation, and deletion. A real operator would add reconciliation after the custom resources exist, but the API mechanics are the same.

## Patterns & Anti-Patterns

Use CRDs when you need a durable Kubernetes API for domain-specific desired state. They work best when users should declare intent and a controller should reconcile that intent repeatedly. They are weaker when you only need one application setting, a short-lived script input, or a value that does not benefit from Kubernetes API semantics such as RBAC, watch, validation, ownership, and status.

| Pattern | When to Use It | Why It Works |
|---------|----------------|--------------|
| Schema-first CRD | Users or automation submit custom resources directly | Validation catches bad intent before reconciliation and gives `kubectl explain` useful structure. |
| Namespaced tenant resource | Application teams own separate instances in separate namespaces | Namespace RBAC, quotas, and lifecycle boundaries align with the resource ownership model. |
| Controller-owned status | The operator needs to report readiness, errors, or observed state | Status separates desired state in `spec` from observed state, making troubleshooting faster. |
| Stable names with optional short names | Humans use the resource interactively, but scripts must be portable | Full names remain predictable while short names improve interactive ergonomics. |
| Merge patch or server-side apply for automation | Scripts update custom resources | Both are accepted by every custom resource; the default strategic merge patch is not. |

Anti-patterns usually come from using CRDs as either too much or too little. Too much means every small configuration value becomes a new API type, creating documentation, RBAC, versioning, and migration work for little benefit. Too little means the CRD accepts unstructured blobs, so the API server cannot protect users and the operator becomes responsible for every validation error after the fact.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| CRD without a controller when action is expected | Users create objects and wait for child resources that never appear. | Install or build a controller, or document clearly that the CRD is storage-only. |
| Loose schema with arbitrary fields | Misspellings and wrong types are accepted, then fail later in controller logic. | Define a structural OpenAPI v3 schema with required fields, enums, bounds, and defaults; keep `x-kubernetes-preserve-unknown-fields` for subtrees that truly need it. |
| Cluster-scoped resource for tenant-owned intent | Namespace isolation and delegated RBAC become awkward or unsafe. | Use namespaced scope unless the object truly represents shared cluster infrastructure. |
| Deleting CRDs as cleanup | All custom resources of that type are deleted across the cluster. | Delete instances intentionally, back them up when needed, and restrict CRD deletion with RBAC. |

The scaling consideration is operational ownership. A CRD is an API promise, so changing it affects every manifest, GitOps pipeline, user script, and controller that depends on it. Before introducing one, decide who owns versioning, documentation, upgrade testing, backup and restore, RBAC examples, and failure-mode support.

## Decision Framework

The decision to create or use a CRD should start with the problem's lifecycle. If the data is static application configuration read by one workload, a ConfigMap may be enough. If the desired state should be validated by the API server, watched by a controller, exposed through RBAC, and reported through status, a CRD is a stronger fit. If the behavior maps cleanly to a built-in Kubernetes API, use the built-in API instead of inventing a parallel abstraction.

```text
Need to model new Kubernetes-facing desired state?
  |
  +-- No --> Use a built-in resource, ConfigMap, Secret, or application config.
  |
  +-- Yes
       |
       +-- Does Kubernetes already provide the API shape?
       |      |
       |      +-- Yes --> Use the built-in API and avoid duplicate abstractions.
       |      |
       |      +-- No
       |
       +-- Should the API server validate and store the object?
       |      |
       |      +-- No --> Use a simpler configuration or external service API.
       |      |
       |      +-- Yes
       |
       +-- Does something need to reconcile the object continuously?
              |
              +-- No --> CRD can be storage/discovery only, but document that clearly.
              |
              +-- Yes --> CRD plus controller/operator is the right pattern.
```

Use the matrix when you are reviewing another team's design. It keeps the conversation concrete by comparing lifecycle, validation, ownership, and operational behavior rather than arguing about whether CRDs are fashionable. The best choice is the one whose failure modes your team is prepared to own.

| Choice | Fits Best When | Avoid When |
|--------|----------------|------------|
| Built-in Kubernetes API | Deployments, Services, Jobs, Ingress-like routing, or standard workload needs already model the problem | You need domain fields and status that built-ins cannot express cleanly. |
| ConfigMap or Secret | A workload only needs key-value configuration or credentials | Users need validation, discovery, status, or controller-driven lifecycle management. |
| CRD without controller | The cluster needs typed storage, validation, and discovery for custom intent | Users expect the object to create or repair real infrastructure automatically. |
| CRD plus Operator | Desired state must be reconciled into lower-level resources over time | The team cannot maintain controller logic, RBAC, upgrades, and observability. |

For CKAD tasks, the framework usually reduces to a smaller checklist. Confirm the CRD exists, confirm the resource name and scope, apply a valid custom resource, inspect the object, and determine whether an operator should act on it. If action is expected but absent, debug the controller side; if acceptance fails, debug the schema and manifest side.

The same framework helps when you inherit a cluster with many extensions already installed. Begin by grouping CRDs by API group, because the group name usually reveals the owning project or platform team. Then sample one custom resource from each important group and compare its `spec`, `status`, events, and generated child resources. That exercise turns a long unfamiliar CRD list into a map of which APIs are only declarations, which APIs are reconciled, and which teams own the operational behavior.

When you are designing a new abstraction, write one example custom resource before writing the CRD. If the example reads like a clear request a user would naturally make, the CRD may be justified. If the example is just a bag of low-level knobs copied from Deployments, Services, and ConfigMaps, the abstraction probably leaks implementation details. A good CRD makes the user's desired outcome easier to state while keeping enough detail for safe reconciliation.

## Did You Know?

- **CRDs are themselves Kubernetes resources.** The `apiextensions.k8s.io/v1` API group defines how to register custom resource types, so the extension mechanism is managed through the same API style learners already use for other cluster objects.
- **Deleting a CRD deletes all of its custom resources.** `kubectl delete crd databases.example.com` is not just deleting a schema document: the CRD's cleanup finalizer makes the API server delete every stored `Database` object in every namespace before the definition itself goes away.
- **A CRD can serve multiple versions while storing only one.** This lets API authors support migration windows such as `v1alpha1`, `v1beta1`, and `v1` while new writes are stored in one version.
- **The default `kubectl patch` does not work on custom resources.** Strategic merge patch needs type metadata that only built-in types carry, so the API server refuses it for custom resources with HTTP 415; `--type=merge` and `--type=json` work everywhere.
- **Many widely used Kubernetes projects are API extensions.** cert-manager, the Prometheus Operator, Gateway API implementations, Argo CD, and service mesh projects commonly rely on CRDs to expose domain-specific resources.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Confusing the CRD with a custom resource | The names look related, and both are manipulated with `kubectl`. | Treat the CRD as the API definition and the custom resource as one instance of that API. |
| Deleting a CRD as routine cleanup | The command looks like removing one object, but it removes the resource type. | Delete custom resources first, back up important instances, and restrict CRD deletion through RBAC. |
| Querying the wrong name | The CRD name, plural, singular, kind, and short name are different entry points. | Use `kubectl api-resources` and `spec.names` to choose the correct command form. |
| Expecting a CRD to perform work by itself | The API server stores objects but does not run domain automation. | Install or debug the controller/operator that watches the custom resource type. |
| Ignoring namespace scope | Namespaced resources disappear from the default view when they live elsewhere. | Check `kubectl api-resources` for the namespaced column and query with `-n` or `-A`. |
| Debugging controller logs before validation | API-server schema rejection happens before the controller receives the object. | Read the validation error, inspect `openAPIV3Schema`, and fix the manifest or schema. |
| Using the default `kubectl patch` on a custom resource | The default type is strategic merge, which custom resources refuse. | Pass `--type=merge` or `--type=json`, or use server-side apply. |
| Trusting a patch that printed `Warning: unknown field` | `kubectl patch` sends no field validation, so the API server prunes unknown fields and only warns. | Fix the field name, re-run the patch, and read the object back. |
| Using loose schemas for important APIs | It feels faster during early development, but users can submit invalid intent. | Add required fields, types, enums, defaults, and bounds as soon as the API is shared. |

## Quiz

<details>
<summary>Question 1: Your team installs a <code>Database</code> CRD and creates a custom resource with <code>spec.engine: postgres</code>. No StatefulSet, Service, or PVC appears, but <code>kubectl get database my-database</code> succeeds. What should you check next?</summary>

The custom resource was accepted by the API server, so the next question is whether a controller is reconciling it. Describe the custom resource and inspect status and events, then check whether the database operator deployment and pods are running with the right RBAC. A CRD alone only stores and validates the object; it does not create child resources. Restarting the API server or rewriting the schema would not address the missing reconciliation loop.

</details>

<details>
<summary>Question 2: A colleague accidentally runs <code>kubectl delete crd databases.example.com</code> and several namespaces lose their <code>Database</code> objects. Why did this happen, and what control would reduce the risk?</summary>

The CRD is the API definition for every custom resource of that type. Its cleanup finalizer makes the API server delete every stored resource of the type, in every namespace, before the CRD is removed. This is different from deleting one `Database` instance in one namespace. Restrict CRD deletion with RBAC, back up important custom resources, and require an explicit change process for cluster-scoped API definitions. Deleting individual custom resources should be the normal cleanup path.

</details>

<details>
<summary>Question 3: You receive <code>The KafkaTopic "orders-topic" is invalid: spec.partitions: Invalid value: 0: spec.partitions in body should be greater than or equal to 1</code>. The operator owner says zero means automatic sizing. Where is the mismatch?</summary>

The mismatch is between the submitted custom resource and the CRD's OpenAPI schema. The API server rejected the object because the schema requires `spec.partitions` to be at least one, so the operator never saw the custom resource. Either the manifest must use a valid partition count, or the CRD owner must change the schema if zero is truly supported. Operator logs are secondary evidence here because validation failed first.

</details>

<details>
<summary>Question 4: A developer runs <code>kubectl get databases</code> in the <code>staging</code> namespace and sees no objects, while you know <code>my-database</code> exists in <code>production</code>. What should you explain?</summary>

If the CRD uses `scope: Namespaced`, each `Database` custom resource lives inside one namespace. The resource can exist in `production` and be invisible from `staging` unless the command uses `-n production` or `-A`. The CRD is not broken; the query scope is wrong. If the resource should be shared cluster-wide, that is a CRD design decision with different RBAC and ownership tradeoffs.

</details>

<details>
<summary>Question 5: You run <code>kubectl get database</code> and receive <code>error: the server doesn't have a resource type "database"</code>, but the CRD <code>databases.example.com</code> exists. What discovery commands help you avoid guessing?</summary>

Run `kubectl api-resources --api-group=example.com` to see the actual resource names, kind, short names, and namespaced status as the server serves them right now. Then inspect `kubectl get crd databases.example.com -o yaml` if you need the exact `spec.names` block, and `kubectl describe crd databases.example.com` for the `NamesAccepted` and `Established` conditions: a new CRD whose names were not accepted never becomes established and is not served at all, and a later name change that conflicted leaves the type answering only under its earlier accepted names. The CRD object name is not always the command form you should use, and guessing pluralization wastes time.

</details>

<details>
<summary>Question 6: An automation script runs <code>kubectl patch website my-blog -p '{"spec":{"replicas":2}}'</code> against a custom resource and fails with <code>error: application/strategic-merge-patch+json is not supported by example.com/v1, Kind=Website</code>. Why, and what should the script run instead?</summary>

Without `--type`, `kubectl patch` sends a strategic merge patch. Strategic merge relies on patch metadata that only the built-in types compiled into Kubernetes carry, so the API server accepts only JSON patch, JSON merge patch, and server-side apply for custom resources and refuses the request with HTTP 415; nothing on the object changed. The script should pass `--type=merge` (or `--type=json` for a precise operation), or use server-side apply when it needs field ownership, and then read the object back, because a merge patch with a misspelled field is pruned with only a warning.

</details>

<details>
<summary>Question 7: You are reviewing a proposal to model one application's static feature flags as a new cluster-scoped CRD plus operator. How would you evaluate that design?</summary>

Start by asking whether the problem needs Kubernetes API semantics: validation, discovery, RBAC, watch behavior, status, and reconciliation. Static feature flags for one application often fit better in a ConfigMap or the application's own configuration system. A cluster-scoped CRD plus operator adds versioning, RBAC, lifecycle, and controller maintenance responsibilities. It becomes a good design only if many teams need a shared declarative API and continuous reconciliation.

</details>

<details>
<summary>Question 8: <code>kubectl apply</code> refuses a <code>Cache</code> manifest with <code>strict decoding error: unknown field "spec.polcy"</code>, but a teammate's <code>kubectl patch cache c1 --type=merge -p '{"spec":{"polcy":"lfu"}}'</code> succeeds with a warning. Why do the two behave differently, and what did the patch change?</summary>

`kubectl apply` defaults to `--validate=strict`, so the API server refuses any field the schema does not declare. `kubectl patch` sends no field-validation setting, so the API server uses its default, `Warn`: it prunes the unknown `polcy` field, stores the rest, and returns `Warning: unknown field "spec.polcy"`. The patch changed nothing that the schema declares, so `spec.policy` still holds its old value. Fix the field name and read the object back.

</details>

## Hands-On Exercise

Exercise scenario: in a kind cluster that this exercise creates and deletes, you prove that a `Website` kind does not exist yet, install its CRD and watch the API server serve it, create and read custom resources with schema defaults, patch them the right way and watch the default patch type be refused, collect each schema rejection from a validation drill, compare a cluster-scoped CRD with a namespaced one, and finally delete a CRD and prove its custom resources went with it. No task pulls a container image: CRDs and custom resources are API objects only, so the only image the exercise needs is the kind node image.

This exercise was NOT EXECUTED for this revision of the lesson. Each task states the expected result, derived from the Kubernetes 1.37 and kind v0.33.0 behaviour cited in Sources, not from a recorded run: record what your cluster actually shows, and when it differs, treat the difference as the thing to explain. <!-- exam-version-literal: example 1.37 -->

Read each task as a miniature troubleshooting lab, not just a typing exercise. Predict the output before you run each block. After each command, ask which component accepted or refused the request and which component, if any, is expected to act on it.

### Setup

You need Docker with a running daemon on a cgroup v2 host, kind v0.33.0, and a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image. The Kubernetes 1.37 kubelet refuses to start on cgroup v1 by default, so the block checks the cgroup version Docker reports. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block first refuses to run if this shell already records a lab cluster, so a second Setup cannot overwrite the first run's names. It checks the `kubectl` client minor and stops outside 1.36 to 1.38, checks that Docker answers and reports cgroup version 2, and records the ID of the Docker daemon that answered, so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. Each failed check prints why and ends the block with a non-zero status. It makes a private, empty directory with `mktemp -d`, derives a per-run cluster name from that directory's random suffix, so two runs never share a name, and writes the daemon ID into a `docker-id` file in that directory before it creates anything, so the record survives a lost shell. It creates the cluster with the Docker provider from the `kindest/node:v1.37.0` image pinned by digest (the digest the kind v0.33.0 release notes publish for that image, recorded in `docs/pins/kubernetes.yaml`) and writes the cluster's kubeconfig only into the run's directory, so your usual kubeconfig is not changed. It then creates the `crd-lab` namespace. <!-- exam-version-literal: example 1.36 1.38 -->

The block defines three functions. `cdlab` runs `kubectl` with this run's kubeconfig, its context `kind-<cluster name>`, the `crd-lab` namespace, a `kubectl` cache directory inside the run directory, and a 30-second limit on each API request, so discovery and HTTP caches for this cluster never land in your home directory and no request can hang a block; a later `--request-timeout` on the command line overrides the limit, and `wait` and `delete` keep their own `--timeout` deadlines. CRDs are cluster-scoped, so `cdlab` commands on `crd` objects and on cluster-scoped custom resources ignore its namespace; they still use this run's kubeconfig and context. `cdlab_wait_discovery` asks the API server for fresh discovery every 2 seconds, for about a minute (each attempt is limited to 10 seconds), until an API group lists exactly the resources a task expects: a CRD's `Established` condition does not guarantee that discovery has caught up, in either direction. It accepts an answer only when `kubectl` itself succeeded, so a failed call, which prints nothing, never counts as the empty list a task waits for, and it returns a non-zero status when the minute runs out. `cdlab_must_fail` runs a `cdlab` command that the task expects to fail, inside an `if`: it passes only when the command fails and its error contains the text the task names, and otherwise prints an `UNEXPECTED:` line and returns a non-zero status.

```bash
cdlab() {
  [[ ${CDLAB_READY:-} == true || $1 == version ]] || { echo 'Complete Setup first.' >&2; return 1; }
  command kubectl --kubeconfig "${CDLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$CDLAB_DIR/cache" --request-timeout=30s \
    --context "kind-${CDLAB_CLUSTER:?run the Setup block first}" --namespace crd-lab "$@"
}
cdlab_wait_discovery() {  # usage: cdlab_wait_discovery <api group> <expected `-o name` output, or ''>
  local deadline=$((SECONDS + 60)) names
  while ((SECONDS < deadline)); do
    if names=$(cdlab api-resources --api-group="$1" -o name --request-timeout=10s) && [[ $names == "$2" ]]; then
      return 0
    fi
    sleep 2
  done
  echo "Discovery for $1 did not show '${2:-nothing}' within a minute." >&2
  return 1
}
cdlab_must_fail() {  # usage: cdlab_must_fail '<text the error must contain>' <cdlab arguments...>
  local out
  if out=$(cdlab "${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
cdlab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${CDLAB_CREATED:-} || -n ${CDLAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${CDLAB_CLUSTER:-unknown}'; run cdlab_cleanup first." >&2
  false
elif [[ -z $cdlab_minor || $cdlab_minor -lt 36 || $cdlab_minor -gt 38 ]]; then
  echo "kubectl client minor '${cdlab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2
  false
elif ! cdlab_cgroup=$(docker info --format '{{.CgroupVersion}}' 2>/dev/null); then
  echo 'This lab needs a running Docker daemon; start it first.' >&2
  false
elif [[ $cdlab_cgroup != 2 ]]; then
  echo "Docker reports cgroup version '${cdlab_cgroup}'; the Kubernetes 1.37 kubelet needs a cgroup v2 host." >&2
  false
elif ! CDLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $CDLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset CDLAB_DOCKER_ID
  false
else
  CDLAB_READY=false
  CDLAB_DIR=$(mktemp -d /tmp/ckad-crdlab.XXXXXXXX) &&
    CDLAB_CLUSTER=ckad-crdlab-$(printf %s "${CDLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$CDLAB_DOCKER_ID" > "$CDLAB_DIR/docker-id" &&
    printf 'CDLAB_DIR=%s\nCDLAB_CLUSTER=%s\nCDLAB_DOCKER_ID=%s\n' "$CDLAB_DIR" "$CDLAB_CLUSTER" "$CDLAB_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$CDLAB_CLUSTER" \
      --kubeconfig "$CDLAB_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    CDLAB_CREATED=true &&
    command kubectl --kubeconfig "$CDLAB_DIR/kubeconfig" --cache-dir "$CDLAB_DIR/cache" --request-timeout=30s \
      --context "kind-$CDLAB_CLUSTER" create namespace crd-lab &&
    cdlab version && CDLAB_READY=true
fi
```

Continue only when the block printed the `CDLAB_DIR=...`, `CDLAB_CLUSTER=...` and `CDLAB_DOCKER_ID=...` lines, kind reported the cluster ready, `namespace/crd-lab created` appeared, and `cdlab version` shows a server version of `v1.37.0`. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the run directory with `kept_id=$(<"$CDLAB_DIR/docker-id"); rm -f "$CDLAB_DIR/docker-id" && rmdir "$CDLAB_DIR" && unset CDLAB_DIR CDLAB_CLUSTER CDLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$CDLAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$CDLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails, so the cluster can survive a failed Setup. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `CDLAB_CREATED=true` and then the Cleanup block below. If the listing succeeds and does not show the name, remove the run's directory with `rm -rf "$CDLAB_DIR/cache"; rm -f "$CDLAB_DIR/kubeconfig"; kept_id=$(<"$CDLAB_DIR/docker-id"); rm -f "$CDLAB_DIR/docker-id" && rmdir "$CDLAB_DIR" && unset CDLAB_DIR CDLAB_CLUSTER CDLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$CDLAB_DIR/docker-id"; false; }`.

`cdlab` allows only the version check until Setup succeeds. After an interruption, a task prints `Complete Setup first.` and stops. In a new terminal the function is absent. Even if you paste its definition again, missing run variables cannot redirect it to your usual cluster.

Every command this exercise expects the API server or `kubectl` to refuse runs through `cdlab_must_fail`, which keeps the command inside an `if`, so the refusal is the normal path and does not end a shell that has `errexit` set. Each task block chains its steps with `&&`, so a failed step stops the block with a non-zero status before any later check can run. An `UNEXPECTED:` line, or a block that stops early, means something was accepted, refused for another reason, or did not answer: stop and explain the difference before going on.

### Task 1: Prove the Type Is Missing, Then Install the Website CRD

Start from an empty API: try to create a `Website` before its CRD exists, then install the CRD and prove that the API server serves it. The CRD requires `spec.domain`, bounds `spec.replicas` between 1 and 10 with a default of 1, gives the type the short name `ws`, and adds printer columns. Predict which component refuses the first apply.

```bash
cdlab get crd &&
  cdlab_must_fail 'no matches for kind "Website" in version "example.com/v1"' apply -f - <<'EOF'
apiVersion: example.com/v1
kind: Website
metadata:
  name: my-blog
spec:
  domain: blog.example.com
EOF
```

Expected results: `No resources found`, because a new kind cluster has no CRDs. The apply is refused by `kubectl` itself, before any request reaches storage, so the block prints `Failed as expected:` followed by an error that ends in `no matches for kind "Website" in version "example.com/v1"` and a second line, `ensure CRDs are installed first`: discovery has no resource for that kind, so `kubectl` cannot even build the request.

```bash
cdlab apply -f - <<'EOF' &&
apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata:
  name: websites.example.com
spec:
  group: example.com
  scope: Namespaced
  names:
    plural: websites
    singular: website
    kind: Website
    shortNames:
      - ws
  versions:
    - name: v1
      served: true
      storage: true
      schema:
        openAPIV3Schema:
          type: object
          required:
            - spec
          properties:
            spec:
              type: object
              required:
                - domain
              properties:
                domain:
                  type: string
                replicas:
                  type: integer
                  minimum: 1
                  maximum: 10
                  default: 1
      additionalPrinterColumns:
        - name: Domain
          type: string
          jsonPath: .spec.domain
        - name: Replicas
          type: integer
          jsonPath: .spec.replicas
        - name: Age
          type: date
          jsonPath: .metadata.creationTimestamp
EOF
  cdlab wait --for=condition=Established crd/websites.example.com --timeout=60s &&
  cdlab_wait_discovery example.com websites.example.com &&
  cdlab get crd websites.example.com &&
  cdlab api-resources --api-group=example.com &&
  cdlab_tries=0 &&
  until cdlab explain websites.spec >/dev/null 2>&1 || (( ++cdlab_tries >= 15 )); do sleep 2; done &&
  cdlab explain websites.spec
```

Expected results: `customresourcedefinition.apiextensions.k8s.io/websites.example.com created`, then `customresourcedefinition.apiextensions.k8s.io/websites.example.com condition met`, then `cdlab_wait_discovery` returns without output once fresh discovery lists `websites.example.com`, usually at once. If it prints its timeout message instead, the chain stops: describe the CRD with `cdlab describe crd websites.example.com` and read its `NamesAccepted` and `Established` conditions before going on. `get crd` prints one row with NAME `websites.example.com`, SCOPE `Namespaced`, VERSIONS `v1(storage)`, and a CREATED AT timestamp. `api-resources` lists `websites` with SHORTNAMES `ws`, APIVERSION `example.com/v1`, NAMESPACED `true`, and KIND `Website`. `explain` names group `example.com`, kind `Website`, and version `v1`, and lists the `domain` field marked `-required-` and the `replicas` field. The published schema can be a few seconds behind discovery, so the block first retries `explain` quietly every 2 seconds, about 15 times, and then runs it once more to print the answer. If `explain` still cannot find the resource, the block ends with its error: describe the CRD as above before going on.

- [ ] Predicted that `kubectl`, not the API server, refused the first apply.
- [ ] Explained why `Established` and a discovery listing are two separate readiness checks.

### Task 2: Create, List, Default, and Patch Website Resources

Create `my-blog` with three replicas and `my-shop` without a `replicas` field, list them through every name the CRD defines, prove the schema default, then patch `my-blog` twice: once with a JSON merge patch and once with the default patch type. Predict the stored `replicas` of `my-shop` and the outcome of the second patch.

```bash
cdlab apply -f - <<'EOF' &&
apiVersion: example.com/v1
kind: Website
metadata:
  name: my-blog
spec:
  domain: blog.example.com
  replicas: 3
---
apiVersion: example.com/v1
kind: Website
metadata:
  name: my-shop
spec:
  domain: shop.example.com
EOF
  cdlab get websites &&
  cdlab get website &&
  cdlab get ws &&
  cdlab wait website/my-shop --for=jsonpath='{.spec.replicas}'=1 --timeout=30s
```

Expected results: `website.example.com/my-blog created` and `website.example.com/my-shop created`. Each of the three `get` commands prints the same table, with the printer columns NAME, DOMAIN, REPLICAS, AGE: `my-blog` with `blog.example.com` and `3`, `my-shop` with `shop.example.com` and `1`. The `wait` prints `website.example.com/my-shop condition met`: the stored object has `replicas: 1`, which you never wrote, because the API server applied the schema default. If the wait times out instead, it ends with a non-zero status: read `cdlab get website my-shop -o yaml` before going on.

```bash
cdlab patch website my-blog --type=merge -p '{"spec":{"replicas":2}}' &&
  cdlab wait website/my-blog --for=jsonpath='{.spec.replicas}'=2 --timeout=30s &&
  cdlab wait website/my-blog --for=jsonpath='{.spec.domain}'=blog.example.com --timeout=10s &&
  cdlab_must_fail 'is not supported by example.com/v1, Kind=Website' \
    patch website my-blog -p '{"spec":{"replicas":4}}' &&
  cdlab wait website/my-blog --for=jsonpath='{.spec.replicas}'=2 --timeout=10s
```

Expected results: `website.example.com/my-blog patched`, then `website.example.com/my-blog condition met` twice: `replicas` is now `2`, and `spec.domain`, which the merge patch did not name, is unchanged. The second patch uses the default strategic merge type, so the block prints `Failed as expected:` and an error that contains `application/strategic-merge-patch+json is not supported by example.com/v1, Kind=Website` and `the body of the request was in an unknown format - accepted media types include: application/json-patch+json, application/merge-patch+json, application/apply-patch+yaml`: the API server answered HTTP 415. The last `wait` prints `condition met` again, because the refused patch changed nothing and `replicas` is still `2`.

- [ ] Explained where `my-shop` got `replicas: 1`.
- [ ] Named the three patch types the API server accepts for a custom resource.

### Task 3: Collect the Schema Rejections

Install a `Cache` CRD in the `drill.example.com` group whose `spec.memoryLimit` is a required integer of at least `128` and whose `spec.policy` is `lru` or `lfu`, then send five invalid objects, one per mistake, and one corrected object. Predict the field path and rule in each error before you run the blocks.

```bash
cdlab apply -f - <<'EOF' &&
apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata:
  name: caches.drill.example.com
spec:
  group: drill.example.com
  scope: Namespaced
  names:
    plural: caches
    singular: cache
    kind: Cache
  versions:
    - name: v1
      served: true
      storage: true
      schema:
        openAPIV3Schema:
          type: object
          required:
            - spec
          properties:
            spec:
              type: object
              required:
                - memoryLimit
              properties:
                memoryLimit:
                  type: integer
                  minimum: 128
                policy:
                  type: string
                  enum:
                    - lru
                    - lfu
EOF
  cdlab wait --for=condition=Established crd/caches.drill.example.com --timeout=60s &&
  cdlab_wait_discovery drill.example.com caches.drill.example.com
```

Expected results: `customresourcedefinition.apiextensions.k8s.io/caches.drill.example.com created`, then `condition met`, then `cdlab_wait_discovery` returns without output.

```bash
cdlab_must_fail 'spec.memoryLimit in body must be of type integer' apply -f - <<'EOF' &&
apiVersion: drill.example.com/v1
kind: Cache
metadata:
  name: bad-type
spec:
  memoryLimit: "256"
EOF
  cdlab_must_fail 'spec.memoryLimit in body should be greater than or equal to 128' apply -f - <<'EOF' &&
apiVersion: drill.example.com/v1
kind: Cache
metadata:
  name: too-small
spec:
  memoryLimit: 64
EOF
  cdlab_must_fail 'spec.policy: Unsupported value: "fifo"' apply -f - <<'EOF' &&
apiVersion: drill.example.com/v1
kind: Cache
metadata:
  name: bad-policy
spec:
  memoryLimit: 256
  policy: fifo
EOF
  cdlab_must_fail 'spec.memoryLimit: Required value' apply -f - <<'EOF' &&
apiVersion: drill.example.com/v1
kind: Cache
metadata:
  name: no-limit
spec:
  policy: lru
EOF
  cdlab_must_fail 'unknown field "spec.polcy"' apply -f - <<'EOF' &&
apiVersion: drill.example.com/v1
kind: Cache
metadata:
  name: typo
spec:
  memoryLimit: 256
  polcy: lru
EOF
  if ! cdlab_caches=$(cdlab get caches -o name); then
    echo 'UNEXPECTED: listing caches failed, so nothing is proven.' >&2
    false
  elif [[ -n $cdlab_caches ]]; then
    printf 'UNEXPECTED: stored despite the schema: %s\n' "$cdlab_caches" >&2
    false
  else
    echo 'No Cache was stored.'
  fi
```

Expected results: five `Failed as expected:` lines, one per apply, carrying these errors:

- `The Cache "bad-type" is invalid: spec.memoryLimit: Invalid value: "string": spec.memoryLimit in body must be of type integer: "string"`. The quotes made YAML send a string, and the error names the type it received, not your value.
- `The Cache "too-small" is invalid: spec.memoryLimit: Invalid value: 64: spec.memoryLimit in body should be greater than or equal to 128`.
- `The Cache "bad-policy" is invalid: spec.policy: Unsupported value: "fifo": supported values: "lru", "lfu"`.
- `The Cache "no-limit" is invalid: spec.memoryLimit: Required value`.
- An error for `typo` that contains `strict decoding error: unknown field "spec.polcy"`, because `kubectl apply` validates strictly by default; with `--validate=false` the API server would have stored `typo` and silently pruned `polcy`.

The final check prints `No Cache was stored.`: it reads the stored list with its own exit status, so a failed `get` cannot pass for an empty list, and it runs only after all five refusals carried their expected errors. Now send a valid object and read it back.

```bash
cdlab apply -f - <<'EOF' &&
apiVersion: drill.example.com/v1
kind: Cache
metadata:
  name: good-cache
spec:
  memoryLimit: 256
  policy: lru
EOF
  cdlab wait cache/good-cache --for=jsonpath='{.spec.memoryLimit}'=256 --timeout=30s &&
  cdlab delete crd caches.drill.example.com --timeout=120s &&
  cdlab_wait_discovery drill.example.com ''
```

Expected results: `cache.drill.example.com/good-cache created`, then `cache.drill.example.com/good-cache condition met`. The delete first prints `Warning: deleting cluster-scoped resources, not scoped to the provided namespace`, because `cdlab` passes `--namespace` and a CRD has no namespace (every CRD delete in this exercise shows it), then `customresourcedefinition.apiextensions.k8s.io "caches.drill.example.com" deleted`, and `cdlab_wait_discovery` returns without output once fresh discovery lists nothing in `drill.example.com`. Deleting the CRD also deleted `good-cache`; Task 5 proves that behaviour for the `Website` type.

- [ ] Matched each error to the schema keyword that produced it.
- [ ] Explained why `typo` was refused by field validation rather than by the schema's `required` list.

### Task 4: Compare a Cluster-Scoped CRD

Install a cluster-scoped `BackupPolicy` CRD in the `drill.example.com` group with the short name `bp` and the category `drill`, create one object, and read where it lives. Predict whether the object gets the `crd-lab` namespace that `cdlab` passes on every call.

```bash
cdlab apply -f - <<'EOF' &&
apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata:
  name: backuppolicies.drill.example.com
spec:
  group: drill.example.com
  scope: Cluster
  names:
    plural: backuppolicies
    singular: backuppolicy
    kind: BackupPolicy
    shortNames:
      - bp
    categories:
      - drill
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
                schedule:
                  type: string
                retentionDays:
                  type: integer
                  minimum: 1
EOF
  cdlab wait --for=condition=Established crd/backuppolicies.drill.example.com --timeout=60s &&
  cdlab_wait_discovery drill.example.com backuppolicies.drill.example.com &&
  cdlab api-resources --api-group=drill.example.com --namespaced=false &&
  cdlab apply -f - <<'EOF' &&
apiVersion: drill.example.com/v1
kind: BackupPolicy
metadata:
  name: nightly
spec:
  schedule: "0 2 * * *"
  retentionDays: 7
EOF
  cdlab get drill &&
  cdlab get bp nightly -o jsonpath='namespace=[{.metadata.namespace}] schedule={.spec.schedule}{"\n"}' &&
  cdlab delete crd backuppolicies.drill.example.com --timeout=120s &&
  cdlab_wait_discovery drill.example.com ''
```

Expected results: `customresourcedefinition.apiextensions.k8s.io/backuppolicies.drill.example.com created`, then `condition met`, then `cdlab_wait_discovery` returns without output. `api-resources --namespaced=false` lists `backuppolicies` with SHORTNAMES `bp`, APIVERSION `drill.example.com/v1`, NAMESPACED `false`, and KIND `BackupPolicy`. The apply prints `backuppolicy.drill.example.com/nightly created`. `get drill` lists `nightly` through the category (`kubectl` may prefix the name with `backuppolicy.drill.example.com/`), and the JSONPath line prints `namespace=[] schedule=0 2 * * *`: a cluster-scoped object has no namespace, and `kubectl` dropped the `--namespace` flag for it. The delete prints the cluster-scope warning from Task 3, then `customresourcedefinition.apiextensions.k8s.io "backuppolicies.drill.example.com" deleted`, and the last discovery wait returns without output.

- [ ] Explained why `nightly` has no namespace even though every `cdlab` call passes one.
- [ ] Named a kind of object that should be cluster-scoped and one that should not.

### Task 5: Delete the Website CRD and Prove Its Resources Went With It

`my-blog` and `my-shop` still exist. Delete their CRD, wait until fresh discovery no longer lists the group's resources, then ask the API server for `my-blog` directly. Predict the answer.

```bash
cdlab get websites -o name &&
  cdlab delete crd websites.example.com --timeout=120s &&
  cdlab_wait_discovery example.com '' &&
  cdlab_must_fail '(NotFound)' get --raw /apis/example.com/v1/namespaces/crd-lab/websites/my-blog
```

Expected results: `website.example.com/my-blog` and `website.example.com/my-shop`, then the cluster-scope warning and `customresourcedefinition.apiextensions.k8s.io "websites.example.com" deleted`. `kubectl delete` waits until the CRD object is gone, and the CRD's `customresourcecleanup.apiextensions.k8s.io` finalizer lets it go only after the API server has deleted every `Website`. `cdlab_wait_discovery` returns without output, and the last line reads `Failed as expected: Error from server (NotFound): the server could not find the requested resource`. The chain matters: the final lookup runs only after the listing proved both objects existed and the delete and discovery wait succeeded, and it passes only on a `NotFound` answer, because a timeout or a connection error proves nothing about `my-blog`. If you run the block a second time, the first listing fails because the type is gone, and the block stops there instead of claiming a deletion it did not watch.

- [ ] Explained why deleting one CRD removed two custom resources.
- [ ] Explained why the final lookup is chained after the listing and the delete instead of run on its own.

### Success Criteria

- [ ] You can explain the difference between a CRD and a custom resource without using the word "operator" as a shortcut.
- [ ] You can use `kubectl get crd`, `kubectl api-resources`, and `kubectl explain` to discover an unfamiliar CRD-backed API.
- [ ] You can identify whether a failure belongs to API-server validation, field validation, patch type, namespace scope, resource naming, or controller reconciliation.
- [ ] You can create and remove the drill CRDs without leaving custom resources behind.
- [ ] You can describe when a CRD is unnecessary because a ConfigMap, Secret, or built-in Kubernetes resource is simpler.
- [ ] You removed the lab cluster and its run directory with the ownership-checked cleanup.

### Cleanup

Remove only what Setup created: this run's kind cluster (which also removes every exercise object) and the run's private directory. The function refuses to run unless this session created the cluster, `CDLAB_DIR` has the `/tmp/ckad-crdlab.XXXXXXXX` shape Setup's `mktemp` gives it, and the run directory still holds the `docker-id` record Setup wrote, with the same ID as `CDLAB_DOCKER_ID`. It derives the cluster name from that directory, as Setup did, and refuses a `CDLAB_CLUSTER` that names any other cluster, so it can never delete another run's cluster. It then refuses, keeping everything, unless Docker still answers from that daemon, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by its per-run name with the Docker provider and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's `kubectl` cache directory and kubeconfig. It removes the daemon record and the directory last, and only when nothing else is left in the directory, so a rerun still finds the record. It never touches another kind cluster, your usual kubeconfig, or your own `kubectl` cache.

```bash
cdlab_cleanup() {
  local clusters cluster daemon recorded extra
  [[ ${CDLAB_CREATED:-} == true && ${CDLAB_DIR:-} =~ ^/tmp/ckad-crdlab\.[[:alnum:]]{8}$ && -d $CDLAB_DIR && -n ${CDLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  cluster=ckad-crdlab-$(printf %s "${CDLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  if [[ -n ${CDLAB_CLUSTER:-} && $CDLAB_CLUSTER != "$cluster" ]]; then
    echo "CDLAB_CLUSTER '$CDLAB_CLUSTER' does not belong to $CDLAB_DIR (expected '$cluster'); nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$CDLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$CDLAB_DOCKER_ID" ]]; then
    echo "The daemon record $CDLAB_DIR/docker-id is missing or differs from CDLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run cdlab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$cluster" --kubeconfig "$CDLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $CDLAB_DIR until deletion of $cluster is confirmed." >&2; return 1
  fi
  if grep -qx -- "$cluster" <<<"$clusters"; then
    echo "kind still lists $cluster; run cdlab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$CDLAB_DIR/cache" && rm -f -- "$CDLAB_DIR/kubeconfig" "$CDLAB_DIR/kubeconfig.lock" || return
  if ! extra=$(find "$CDLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
    echo "Cluster $cluster is gone, but $CDLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run cdlab_cleanup again." >&2; return 1
  fi
  rm -f -- "$CDLAB_DIR/docker-id" && rmdir -- "$CDLAB_DIR" || { printf '%s\n' "$recorded" > "$CDLAB_DIR/docker-id"; return 1; }
  echo "Removed kind cluster $cluster and $CDLAB_DIR."
  unset CDLAB_READY CDLAB_CREATED CDLAB_CLUSTER CDLAB_DIR CDLAB_DOCKER_ID cdlab_minor cdlab_cgroup cdlab_caches cdlab_tries
  unset -f cdlab cdlab_wait_discovery cdlab_must_fail
}
cdlab_cleanup
```

Expected result: kind prints `Deleting cluster "ckad-crdlab-..."`, then the final line reads `Removed kind cluster ckad-crdlab-<suffix> and /tmp/ckad-crdlab.<suffix>.` There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. If Cleanup reports that the run directory holds files this lab did not create, you saved other files there: move them out of the run directory, keep this shell and its variables, and run the Cleanup block again; the daemon record is still in place, the cluster is already gone, kind treats deleting it again as a no-op, and the block re-checks the listing before it removes the record and the empty directory and clears the variables. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `rm -f "$CDLAB_DIR/kubeconfig" "$CDLAB_DIR/kubeconfig.lock"` and run the Cleanup block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, recover in a new one with the `CDLAB_DIR=...` line Setup printed (if you no longer have it, `ls -d /tmp/ckad-crdlab.*` shows run directories, and each cluster name is `ckad-crdlab-` plus its directory's suffix in lower case), and take the daemon ID from the run's own record with `CDLAB_DOCKER_ID=$(<"$CDLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone. Confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `CDLAB_CREATED=true` and the Cleanup block. You do not set `CDLAB_CLUSTER`: Cleanup derives the cluster name from the run directory, and if `CDLAB_CLUSTER` holds any other name it refuses and removes nothing; an empty or unset value means no name was supplied. It deletes the cluster through the run's own kubeconfig with `KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$cluster" --kubeconfig "$CDLAB_DIR/kubeconfig"`, so kind never touches your usual kubeconfig. Do this only for a run directory and cluster you know this exercise created.

## Learner check

> The safest discovery habit is to wait for the CRD to become established, then retry a fresh discovery listing, a bounded number of times and checking `kubectl`'s exit status, until it shows the custom resource.

Before moving on, explain why the CRD's Established condition and client-side discovery are related but separate readiness checks. Your answer should mention what the API server has accepted, what `kubectl` still needs to discover (and what its discovery cache may still remember), and how a bounded retry that checks the exit status avoids both a misleading failure immediately after CRD creation and a failing command that looks like an empty answer.

## Sources

Each entry names what it backs. Kubernetes behaviour was checked on 2026-12-02 against the current kubernetes.io pages (which serve the Kubernetes 1.37 documentation), the v1.37.0 source tag, and the 1.35 to 1.37 changelogs; where the documentation and the v1.37.0 source disagree, the lesson follows the source and says so. kind behaviour was checked against the kind v0.33.0 release notes, and third-party CRDs against each project's releases and CRD manifests, on the same date. <!-- exam-version-literal: historical 1.35 1.37 -->

- [DeleteOptions.preconditions.uid, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apimachinery/pkg/apis/meta/v1/types.go#L815-L819) · [kubectl delete --raw](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/rawhttp/raw.go#L45-L78) <!-- exam-version-literal: example 1.37 -->
- [CKAD Curriculum v1.37 (CNCF)](https://github.com/cncf/curriculum/blob/main/CKAD_Curriculum_v1.37.pdf) — "Discover and use resources that extend Kubernetes (CRD, Operators)" under Application Environment, Configuration and Security. <!-- exam-version-literal: example 1.37 -->
- [Custom Resources](https://kubernetes.io/docs/concepts/extend-kubernetes/api-extension/custom-resources/) — custom resources as API extensions, and custom resources without a controller as storage only.
- [Extend the Kubernetes API with CustomResourceDefinitions](https://kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/) — the `<plural>.<group>` name, the `Established` condition and discovery as the reliable readiness check, deletion of all instances with the CRD, the structural schema rules, pruning with `--validate=false` and `x-kubernetes-preserve-unknown-fields`, validation rules (stable since 1.29), validation ratcheting (stable since 1.33), defaulting, publishing the schema for `kubectl explain`, printer columns, field selectors (stable since 1.32), and categories. <!-- exam-version-literal: historical 1.29 1.32 1.33 -->
- [API reference: CustomResourceDefinition](https://kubernetes.io/docs/reference/kubernetes-api/apiextensions/custom-resource-definition-v1/) — the CRD fields, including `names.categories`, `names.shortNames`, `scope`, `versions[].served`, `versions[].storage`, `additionalPrinterColumns` and `selectableFields`, and the status conditions; the old `extend-resources/` path now redirects here (loaded 2026-12-02).
- [Versions in CustomResourceDefinitions](https://kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definition-versioning/) — served and storage versions and conversion between them.
- [CRD validation, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiextensions-apiserver/pkg/apiserver/validation/validation.go), [field error formatting, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apimachinery/pkg/util/validation/field/errors.go) and the [kube-openapi validation messages pinned by v1.37.0](https://github.com/kubernetes/kube-openapi/blob/d427ff9ee9ad/pkg/validation/errors/schema.go) — the `Invalid value`, `Unsupported value: ...: supported values: ...` and `Required value` errors with their field paths, the type error that reports the received type, and the `in body must be of type` and `in body should be greater than or equal to` wording. <!-- exam-version-literal: example 1.37 -->
- [kubectl error printing, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/util/helpers.go) — the `The <Kind> "<name>" is invalid` form, `the server doesn't have a resource type`, and `--validate=strict` as the default of `apply`, `create` and `replace`, with `warn` and `ignore`. <!-- exam-version-literal: example 1.37 -->
- [Custom resource handler, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiextensions-apiserver/pkg/apiserver/customresource_handler.go), [patch handler, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/handlers/patch.go), [request field-validation default, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/handlers/rest.go) and [kubectl patch, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/patch/patch.go) — custom resources accept only JSON patch, JSON merge patch and apply patches (the CBOR apply type only behind the alpha `CBORServingAndStorage` gate, off by default), the 415 `the body of the request was in an unknown format - accepted media types include:` message, `kubectl patch` defaulting to `--type=strategic`, sending no field validation and wrapping the refusal as `... is not supported by ...`, the server default `Warn` that prunes unknown fields with a warning, and `strict decoding error: unknown field`. <!-- exam-version-literal: example 1.37 -->
- [Update API Objects in Place Using kubectl patch](https://kubernetes.io/docs/tasks/manage-kubernetes-objects/update-api-object-kubectl-patch/) — strategic merge, JSON merge and JSON patch, and "Strategic merge patch is not supported for custom resources".
- [Server-Side Apply](https://kubernetes.io/docs/reference/using-api/server-side-apply/) and [API Concepts](https://kubernetes.io/docs/reference/using-api/api-concepts/) — field ownership and managed fields, and the `fieldValidation` request parameter with `Strict`, `Warn` and `Ignore`.
- [apiextensions-apiserver feature gates, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiextensions-apiserver/pkg/features/kube_features.go) — `CRDValidationRatcheting` GA and locked on since 1.33, `CustomResourceFieldSelectors` GA and locked on since 1.32. <!-- exam-version-literal: historical 1.32 1.33 --> <!-- exam-version-literal: example 1.37 -->
- [CRD table columns, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiextensions-apiserver/pkg/registry/customresourcedefinition/tableconvertor/tableconvertor.go) — default NAME, SCOPE, VERSIONS and CREATED AT with `(storage)` on the storage version, and GROUP, KIND, SHORTNAMES and ESTABLISHED only in wide output. The 1.37 changelog entry lists GROUP among the new default columns; the source prints it only with `-o wide`, and the lesson follows the source. <!-- exam-version-literal: example 1.37 --> <!-- exam-version-literal: historical 1.37 -->
- [Kubernetes v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) and [v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) — CRD validation enforcing the ranges of numeric formats with ratcheting for existing objects (#136582, 1.36), and the new `kubectl get crd` columns (#131599, 1.37). The [v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md) has no change to the behaviour this lesson teaches. <!-- exam-version-literal: historical 1.35 1.36 1.37 -->
- [CRD finalizer controller, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiextensions-apiserver/pkg/controller/finalizer/crd_finalizer.go) and [kubectl delete, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/delete/delete.go) — the `customresourcecleanup.apiextensions.k8s.io` finalizer deleting every instance before the CRD goes away, and the `"<name>" deleted` output. <!-- exam-version-literal: example 1.37 -->
- [kubectl explain](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_explain/), [api-resources](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_api-resources/), [patch](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_patch/) and [wait](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_wait/) — the commands' flags, including `--api-group`, `--namespaced`, `--cached`, `--type` and `--for=jsonpath`. [kubectl api-resources, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/apiresources/apiresources.go) invalidates the discovery cache unless `--cached` is set, and [kubectl's client flags, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/cli-runtime/pkg/genericclioptions/config_flags.go) keep the discovery and HTTP caches under `--cache-dir` with a 6-hour discovery cache. <!-- exam-version-literal: example 1.37 -->
- [Namespaces](https://kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/), [Finalizers](https://kubernetes.io/docs/concepts/overview/working-with-objects/finalizers/), [Controllers](https://kubernetes.io/docs/concepts/architecture/controller/) and [Operator pattern](https://kubernetes.io/docs/concepts/extend-kubernetes/operator/) — namespaced and cluster-scoped resources, finalizers blocking deletion, the control loop, and operators as controllers for custom resources.
- [Common Expression Language in Kubernetes](https://kubernetes.io/docs/reference/using-api/cel/) and [Field Selectors](https://kubernetes.io/docs/concepts/overview/working-with-objects/field-selectors/) — the CEL rules behind `x-kubernetes-validations` and server-side filtering with `--field-selector`.
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` digest used by the lab (also in `docs/pins/kubernetes.yaml`) and "You *must* use the `@sha256` digest".
- [Version Skew Policy: kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl is supported within one minor version of `kube-apiserver`, so 1.36 to 1.38 for the 1.37 lab cluster. <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- [cert-manager v1.21.3 release](https://github.com/cert-manager/cert-manager/releases/tag/v1.21.3), its [CRD manifests](https://github.com/cert-manager/cert-manager/tree/v1.21.3/deploy/crds) and the [cert-manager Certificate documentation](https://cert-manager.io/docs/usage/certificate/) — the `cert-manager.io` and `acme.cert-manager.io` CRDs in the ecosystem snapshot. <!-- exam-version-literal: example 1.21 -->
- [Prometheus Operator v0.95.2 release](https://github.com/prometheus-operator/prometheus-operator/releases/tag/v0.95.2) and [introduction](https://prometheus-operator.dev/docs/getting-started/introduction/) — the `monitoring.coreos.com` CRDs in the ecosystem snapshot.
- [Gateway API v1.7.0 release](https://github.com/kubernetes-sigs/gateway-api/releases/tag/v1.7.0), its [standard-channel CRDs](https://github.com/kubernetes-sigs/gateway-api/tree/v1.7.0/config/crd/standard) and [API overview](https://gateway-api.sigs.k8s.io/docs/concepts/api-overview/) — the `gateway.networking.k8s.io` CRDs in the ecosystem snapshot, with `httproutes` served as `v1` (storage) and `v1beta1`.

## Next Module

[Module 4.7: Authentication, Authorization, and Admission Control](../module-4.7-auth-and-admission/) - Trace the API request pipeline through authentication, application RBAC, Pod Security Admission, and ValidatingAdmissionPolicy.
