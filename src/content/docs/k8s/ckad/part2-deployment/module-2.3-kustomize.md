---
revision_pending: false
title: "Module 2.3: Kustomize"
slug: k8s/ckad/part2-deployment/module-2.3-kustomize
sidebar:
  order: 3
lab:
  id: ckad-2.3-kustomize
  url: https://killercoda.com/kubedojo/scenario/ckad-2.3-kustomize
  duration: "40-50 minutes"
  difficulty: intermediate
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - Template-free customization for Kubernetes
>
> **Time to Complete**: 40-50 minutes
>
> **Prerequisites**: Module 2.1 (Deployments), basic YAML understanding

---

## Learning Outcomes

After completing this module, you will be able to:

- **Design** Kustomize base and overlay layouts that keep shared Kubernetes manifests stable while allowing environment-specific changes.
- **Implement** transformations, image overrides, generators, and patches with `kubectl kustomize` and `kubectl apply -k`.
- **Diagnose** rendering and apply failures caused by wrong paths, patch target mismatches, selector changes, or generated name behavior.
- **Evaluate** when Kustomize is a better deployment fit than Helm and when Helm's packaging model is the right tradeoff.

## Why This Module Matters

Hypothetical scenario: your team owns one web application that runs in development, staging, and production. The Deployment, Service, labels, and port layout are mostly identical, but production needs more replicas, a different namespace, a fixed image tag, and stricter runtime settings. If every environment owns a complete copy of the YAML, the copies begin to drift. One person updates the selector in development, another updates the image in production, and a third forgets that the Service depends on the same label shape in every environment.

Kustomize solves that problem by treating Kubernetes YAML as the source material instead of replacing it with a template language. A base contains ordinary manifests that `kubectl` could already apply. An overlay references that base, then layers changes such as labels, namespaces, image tags, generated ConfigMaps, or targeted patches. The result is still ordinary Kubernetes YAML, but it is rendered from a small composition graph that makes shared intent visible and environment-specific intent explicit.

This matters for the CKAD because Kustomize is built into `kubectl`, and the exam rewards fast, reliable command habits. It also matters outside the exam because a clean Kustomize layout gives reviewers a useful question to ask: "What changed between dev and prod?" Instead of reading two almost identical Deployment files line by line, they can inspect the overlay and see only the customization. In this module you will build that structure, preview the rendered output, apply it with `kubectl apply -k`, and debug the failures that usually appear when overlays become more than a toy example.

## Kustomize as Layered Kubernetes YAML

Kustomize begins with a deliberately plain idea: keep the resource YAML valid before customization, then describe edits next to it. That is different from a text template. A Helm template can contain conditionals, loops, and values that do not form a valid Kubernetes object until rendering time. Kustomize prefers a smaller surface: start with real objects, then add transformations that update recognized Kubernetes reference fields when names and namespaces change.

The most important mental model is that a base is not an abstract parent class. It is a directory of resources that can be rendered on its own, and an overlay is another directory that imports the base and applies a controlled set of changes. For a small application, the base might contain one Deployment and one Service. For a larger application, it may also include ServiceAccounts, NetworkPolicies, ConfigMaps, and Ingress resources. The overlay should not repeat those files unless the entire object is genuinely different.

| Concept | Description |
|---------|-------------|
| **Base** | Shared kustomization (resources and any shared customizations) imported by overlays |
| **Overlay** | Customizations applied on top of base |
| **Patch** | Modifications to specific fields |
| **kustomization.yaml** | File that defines what to customize |

The table is short, but the operational distinction is important. A base is where you put the durable shape of the application. An overlay is where you put the local decision for a specific environment, cluster, tenant, or exam task. A patch is where you say, "for this rendered variant, change this field on that object." The `kustomization.yaml` file is the bill of materials and transformation plan for the directory.

```
┌─────────────────────────────────────────────────────────┐
│                   Kustomize Flow                        │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  Base                    Overlay                        │
│  ┌─────────────┐        ┌─────────────┐                │
│  │ deployment  │───────▶│  + replicas │                │
│  │   service   │        │  + env vars │                │
│  │  configmap  │        │  + labels   │                │
│  └─────────────┘        └─────────────┘                │
│         │                     │                         │
│         └─────────┬───────────┘                         │
│                   ▼                                     │
│            ┌─────────────┐                              │
│            │  Combined   │                              │
│            │  Resources  │                              │
│            └─────────────┘                              │
│                   │                                     │
│                   ▼                                     │
│         kubectl apply -k ./                             │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

The diagram shows a rendering pipeline, not a controller running in the cluster. Kustomize runs on the client side when you execute `kubectl kustomize`, `kubectl apply -k`, or `kubectl delete -k`. `kubectl kustomize` only renders YAML locally; `kubectl apply -k` sends create or patch requests for those rendered objects, and `kubectl delete -k` sends delete requests by identity. That means debugging starts before you touch the cluster: render the output, inspect the names, selectors, images, namespaces, and generated references, then apply only when the rendered YAML matches the intended state.

Pause and predict: if a Service selector is `app: web` in the base and an overlay changes labels on both the Deployment template and Service selector, what would break if only one side changed?

<details>
<summary>Check your prediction</summary>

Selectors are contracts between objects. A label change that reaches Pods but not Services (or Services but not Pods) can make the Deployment rollout look healthy while the Service selects zero endpoints and traffic quietly goes nowhere.

</details>

Kustomize also has a boundary that is easy to miss. It is excellent at composing a known set of manifests, but it is not trying to become a general-purpose programming language. When your deployment needs optional subcharts, deep conditional branching, reusable versioned packages, or install-time value schemas, Helm may be a better tool. When your problem is "same resources, different environment details," Kustomize keeps the configuration closer to the Kubernetes API.

## Building a Base Kustomization

A base directory should be boring. That is the point. You want a teammate to open the base and see the application anatomy without searching through environment-specific noise. If the base Deployment says the container listens on port 80, the Service selects `app: web`, and the resource name is `web-app`, those choices should remain true across environments unless a real environment boundary requires a difference.

The smallest useful layout has a `kustomization.yaml` beside the resources it manages. Kustomize discovers only the resources listed in that file; it does not automatically apply every YAML file in the directory. This explicit list prevents surprising applies when scratch files, temporary manifests, or old experiments sit nearby. It also gives you an exam-friendly checklist: if a rendered object is missing, first check whether it is listed under `resources:`.

```
my-app/
├── kustomization.yaml
├── deployment.yaml
└── service.yaml
```

```yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

resources:
- deployment.yaml
- service.yaml
```

The `apiVersion` and `kind` identify the file as a Kustomize configuration rather than a Kubernetes workload object. Under `resources`, each path is relative to the directory containing this `kustomization.yaml`. A resource can be a file, a directory containing another kustomization, or in some Kustomize workflows a remote reference, but for CKAD work you should expect local files and local bases. Keep paths simple and verify them from the directory you are rendering.

Command pattern (assumes `./my-app/` holds those files):

```bash
# Preview what will be applied
kubectl kustomize ./my-app/

# Apply the kustomization
kubectl apply -k ./my-app/ --dry-run=client

# Delete resources
kubectl delete -k ./my-app/ --dry-run=client
```

Previewing and applying are separate habits: `kubectl kustomize` prints rendered YAML locally, `kubectl apply -k` sends it to the API server, and `kubectl delete -k` deletes the rendered objects by identity. A bad path, missing resource file, or unmatched implicit strategic merge patch fails preview before the API server sees anything; an unmatched explicit patch `target` succeeds silently, so inspect the rendered fields.

Exercise scenario: you inherit a directory that contains `deployment.yaml`, `service.yaml`, and `old-service.yaml`, but only the first two are referenced by `resources:`. A teammate asks why `old-service.yaml` did not deploy. How would you explain it?

<details>
<summary>Check your reasoning</summary>

Kustomize did not miss the file: `kustomization.yaml` is the authoritative resource list, and unlisted files in the directory are ignored. That explicitness is safer than directory globbing because it makes deployment membership reviewable.

</details>

For exam speed, use `kubectl kustomize <dir>` to preview rendered YAML locally and `kubectl diff -k <dir>` for a live comparison against the cluster. Scan `metadata.name`, `metadata.namespace`, selectors, container images, and patches before applying. If you pipe to `less` or `sed` (such as `kubectl kustomize <dir> | sed -n '1,120p'`), run `kubectl kustomize <dir>` first or enable `set -o pipefail` so the pipeline does not hide a render error.

## Transformations: Names, Labels, Namespaces, and Images

Transformations are broad edits that Kustomize can apply across resources. They are useful when a change is not tied to one field in one object. A namespace belongs on almost every namespaced resource. A name prefix might apply to all objects in an overlay so development and production resources can coexist. A label can be added to resources for ownership, environment tracking, or selection. The value of a transformation is consistency: one declaration changes the rendered set in a predictable way.

Labels are key-value pairs on objects, while selectors are queries that test against those labels. A descriptive label can be added freely to help humans and automation find objects. A selector label is part of a relationship between a controller, its Pods, and Services that route to those Pods. Kustomize's newer `labels` transformer lets you choose whether the label should be included in selectors and Pod templates. That choice is safer than blindly adding labels everywhere.

```yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

resources:
- deployment.yaml
- service.yaml

labels:
- pairs:
    app: my-app
    environment: production
  includeSelectors: true
  includeTemplates: true
```

Use `includeSelectors: true` only when you mean to change selectors as part of the rendered identity. If a Service and Deployment both start with matching selectors, Kustomize can keep the relationship consistent when the transformer applies to both sides. If you are adding an operational label such as `owner: platform` or `cost-center: shared`, you often do not want that label in immutable selectors. Selector changes can force controller replacement or cause apply failures on existing Deployments.

```yaml
commonAnnotations:
  owner: team-platform
  managed-by: kustomize
```

Annotations are usually safer for metadata that should not participate in selection. They can hold ownership hints, rollout notes, or tool markers without changing how Services find Pods. Kustomize can add common annotations across resources, but you should still avoid putting secrets or volatile values there. An annotation change on a Pod template can trigger a rollout, which is useful for some workflows and surprising for others.

```yaml
namePrefix: prod-
nameSuffix: -v1
```

Result: `deployment` becomes `prod-deployment-v1`

Name transformations look simple, but they are one of Kustomize's strongest features because it understands common Kubernetes name references. If a Deployment references a generated ConfigMap, or a ServiceAccount is referenced by a Pod template, Kustomize can update those references when the name is transformed. This is much safer than a search-and-replace because Kubernetes resource names appear in different fields depending on kind and API version.

```yaml
namespace: production
```

Namespaced resources receive this namespace; cluster-scoped resources cannot be deployed into a namespace.

Kustomize sets `metadata.namespace` on every resource except kinds it knows are cluster-scoped. An unknown custom kind also gets the namespace. For a `v1` Namespace listed in `resources:`, Kustomize changes `metadata.name` instead. With `namespace: production`, `Namespace/team-a` becomes `Namespace/production`. If you omit the Namespace object, create the namespace before running `kubectl apply -k` so the API server can accept the namespaced objects.

```yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

resources:
- deployment.yaml

images:
- name: nginx
  newTag: "1.21"

- name: myapp
  newName: my-registry.com/myapp
  newTag: v2.0.0
```

Image overrides are the cleanest way to move one base across environments without editing the Deployment. The base can use a readable image such as `nginx:1.20` or `myapp:latest`, while the overlay pins the environment's chosen tag or registry. The `name` field matches the image name found in the resource. `newTag` changes the tag, and `newName` changes the repository portion. This keeps image promotion visible in the overlay instead of buried in a copied Deployment.

Before running this, what output do you expect if a Deployment uses `nginx:1.20` and the overlay declares `images: [{ name: nginx, newTag: "1.21" }]`?

<details>
<summary>Check your prediction</summary>

The rendered Deployment keeps the same container name and other fields, while the `image` field becomes `nginx:1.21`. If the output does not change, check whether the image name in the resource actually matches `nginx`, or whether it already includes a different registry prefix.

</details>

These transformations compose: Kustomize reads resources, runs generators, applies patches and transformers, resolves references, and emits YAML. An explicit patch `target` or an `images` entry that matches nothing succeeds silently without your change, whereas an implicit strategic merge patch mismatch fails the build. Inspect the resulting fields.

## Generating ConfigMaps and Secrets

ConfigMaps and Secrets are often the first objects that make learners appreciate Kustomize. In plain Kubernetes, you can create them as static YAML. In Kustomize, generators let you describe the data source in `kustomization.yaml`, then Kustomize creates the object and updates recognized references. The important behavior is the content hash suffix. By default, generated ConfigMaps and Secrets receive a 10-character encoded name suffix derived from their content, so a data change produces a new object name.

That hash is useful because Pods do not automatically restart just because the contents of an existing ConfigMap changed. If a Deployment references `app-config-5k74h8c62m` and the generator data changes, Kustomize renders a new name such as `app-config-8g9t4f2b6c` and updates the Deployment reference. That Pod template change triggers a rollout. In other words, the generated name turns configuration content into part of the workload revision.

```yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

resources:
- deployment.yaml

configMapGenerator:
- name: app-config
  literals:
  - LOG_LEVEL=info
  - API_URL=http://api.example.com
```

The generated ConfigMap name will not usually be exactly `app-config`. It will include a suffix unless you disable that behavior. References inside known fields are updated, which is why a Deployment can still say it wants `app-config` in the source manifest while the rendered output points to the suffixed name. This is another place where previewing the output teaches you what the API server will see.

Pattern (requires `config.properties` and `settings.json` in the kustomization directory):

```yaml
configMapGenerator:
- name: app-config
  files:
  - config.properties
  - settings.json
```

Generating from files is useful when configuration already lives in application-like formats. Each file becomes a key in the ConfigMap unless you use a custom key mapping. This keeps large configuration blobs out of the Deployment manifest while still making the full rendered result inspectable. For CKAD practice, literals are faster to type, but file-based generation is common in real repositories because it mirrors how applications read local configuration.

Pattern (two Secret generators in one list; requires `tls.crt` and `tls.key` in the kustomization directory):

```yaml
secretGenerator:
- name: db-credentials
  literals:
  - username=admin
  - password=secret123
- name: tls-certs
  files:
  - tls.crt
  - tls.key
  type: kubernetes.io/tls
```

Secrets generated by Kustomize are Kubernetes Secret objects, not a secret management system. The generated YAML still contains base64-encoded values that should be handled carefully in repositories and logs. For exam exercises, a placeholder value is enough to demonstrate mechanics. In production, pair Kustomize with an approved secret workflow such as sealed secrets, external secret controllers, or a secure CI process that injects secret material outside the public source tree.

Stop and think: You change a literal in the `configMapGenerator` for `app-config` and run `kubectl apply -k` again. No workload references `app-config`. Which Pods restart?

<details>
<summary>Check your prediction</summary>

A content change produces a new name, and Kustomize updates existing references in recognized workload fields (such as `configMapRef` or `volumes[].configMap.name`). Generating a ConfigMap alone changes no Pod template and triggers no rollout until a workload references it.

</details>

By default, Kustomize adds a 10-character encoded hash suffix to generated ConfigMaps and Secrets:

- `app-config` becomes `app-config-5k74h8c62m`
- Existing references in recognized fields are automatically updated

Disable with (useful if legacy systems require fixed names; it removes the hash-based rollout trigger on data changes, though other Pod template changes still trigger rollouts):

```yaml
generatorOptions:
  disableNameSuffixHash: true
```

Disabling the suffix is a tradeoff: a fixed name helps when an external consumer expects an exact object name, but removing the hash removes that content-change rollout trigger. Decide how the workload will reload config—such as `kubectl rollout restart deployment/<name>`, an annotation bump, or a watching controller.

The old generated object may remain after an update, and that is not automatically a bug. It can support rollbacks because a previous ReplicaSet may still reference the previous hashed name. In a small namespace, old generated objects are easy to spot and clean manually. In a long-lived environment, you need a cleanup policy that respects rollback windows. Do not delete old ConfigMaps blindly during an active rollout investigation.

## Patches and Overlay Composition

Patches are for changes that are specific enough that a broad transformer would be too blunt. Changing all resource names belongs in a transformer. Changing the replica count of one Deployment belongs in a patch. Adding resource limits to every Deployment might be a targeted patch with a kind selector, but it needs review because container lists and names vary across applications. Patches give you precision, and precision requires matching the right object.

The most common patching failure is a target mismatch. A patch names `my-app`, but the base Deployment is named `web-app`. Or the overlay adds `namePrefix: prod-`, and the learner thinks the patch must target `prod-web-app` rather than the name arriving from the base. Inside one kustomization, `patches` run before that overlay's own `namespace`, `namePrefix`, and `nameSuffix`, so patches match the resource identity arriving from `resources:` (including any name or namespace a base already transformed). When in doubt, render before and after removing the patch to see what changed.

The patch patterns below assume `deployment.yaml` defines `Deployment/my-app`:

```yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

resources:
- deployment.yaml

patches:
- patch: |-
    apiVersion: apps/v1
    kind: Deployment
    metadata:
      name: my-app
    spec:
      replicas: 5
```

This inline strategic merge patch matches by full resource identity (`apiVersion`, `kind`, `metadata.name`, and `metadata.namespace` when set) when no `target:` is given, supplying only the fields to add or change. Explicit `target:` selectors instead filter by `group`, `version`, `kind`, `name`, `namespace`, `labelSelector`, and `annotationSelector`. Reviewers see only the override instead of a copied Deployment.

```yaml
patches:
- path: increase-replicas.yaml
```

**increase-replicas.yaml:**

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: my-app
spec:
  replicas: 5
```

Patch files are better when the patch is more than a few lines or when several overlays reuse the same patch shape. A file also keeps `kustomization.yaml` readable. The tradeoff is navigation: the person reviewing the overlay must open another file to understand the change. For small exam tasks, inline patches are fast. For team repositories, patch files often age better because they can be named after the intent, such as `increase-replicas.yaml` or `add-resource-limits.yaml`.

For precise modifications (pattern; assumes `Deployment/my-app` already has `spec.replicas` and a `metadata.labels` map):

```yaml
patches:
- target:
    kind: Deployment
    name: my-app
  patch: |-
    - op: replace
      path: /spec/replicas
      value: 5
    - op: add
      path: /metadata/labels/version
      value: v2
```

JSON patches (RFC 6902) apply exact `replace`, `add`, or `remove` operations at JSON pointer paths. `op: add` requires its parent (`metadata.labels` above) to exist and replaces any existing value at that key; if `metadata.labels` may be absent, define it in the base, add `/metadata/labels` as a map, or use strategic merge. Preview immediately to confirm the rendered field.

What would happen if your overlay references `../../base` but the base directory was renamed to `common`?

<details>
<summary>Check your prediction</summary>

`kubectl kustomize` fails with an accumulation/path error before anything is applied. Render the overlay, read the missing path in the error, and fix the `resources:` entry in the overlay's `kustomization.yaml` (where the relative path is declared) rather than editing the base manifests.

</details>

Pattern (targets every Deployment in the kustomization):

```yaml
patches:
- target:
    kind: Deployment
  patch: |-
    - op: add
      path: /spec/template/spec/containers/0/resources
      value:
        limits:
          memory: 256Mi
          cpu: 200m
```

Targeting all Deployments can save time, but it also hides assumptions. The JSON pointer above assumes container index `0` is the intended container, and `op: add` on `/resources` replaces any existing `resources` member—overwriting existing `requests` and `limits` even in a one-container Pod. In a multi-container Pod, index `0` may also be a sidecar or shift when another container is inserted. Prefer named strategic merge patches when container identity or existing `resources` settings matter, and use broad target patches only when the resource structure is uniform by policy.

Patching should follow a simple workflow. First render the base alone so you know the starting shape. Then render the overlay and inspect only the changed fields. Finally apply the overlay when the rendered result matches the intent. This workflow catches wrong names, wrong paths, and unintended selector edits while the cost is still a local command. It also builds the CKAD habit of proving output before changing cluster state.

## Overlays for Environments

An overlay directory turns Kustomize from a single-directory convenience into a maintainable deployment pattern. The base says what the application is. Each overlay says how that application should differ for one target. Development may use one replica, a development namespace, and a fast-moving image tag. Production may use more replicas, a production namespace, a pinned release tag, and stricter configuration. The shared base remains unchanged.

```
my-app/
├── base/
│   ├── kustomization.yaml
│   ├── deployment.yaml
│   └── service.yaml
├── overlays/
│   ├── dev/
│   │   └── kustomization.yaml
│   ├── staging/
│   │   └── kustomization.yaml
│   └── prod/
│       └── kustomization.yaml
```

This layout is common because it makes review paths obvious. A change under `base/` affects every overlay that imports it unless an overlay overrides that field. A change under `overlays/prod/` affects production only. That is a strong ownership signal. It also helps with rollback reasoning: if production broke after an overlay-only change, you can focus on the production overlay. If every environment broke after a base change, start in the base.

Pattern (assumes the `my-app/` tree, `Deployment/my-app` with image `my-app`, and existing `development` and `production` namespaces):

```yaml
# base/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

resources:
- deployment.yaml
- service.yaml
```

The base kustomization should avoid environment-specific namespace, replica, and image promotion decisions unless every environment truly shares them. It is fine for a base to include stable labels that describe the application, but be cautious with labels that imply environment or release channel. A base that already says `environment: production` forces every non-production overlay to undo it, which is the opposite of clean composition.

```yaml
# overlays/dev/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

resources:
- ../../base

namePrefix: dev-
namespace: development

patches:
- patch: |-
    apiVersion: apps/v1
    kind: Deployment
    metadata:
      name: my-app
    spec:
      replicas: 1

images:
- name: my-app
  newTag: dev-latest
```

The development overlay is intentionally small. It imports the base, prefixes names, selects a namespace, sets one replica, and points at a development image tag. Because the patch targets the base name `my-app`, the overlay remains readable even though the rendered Deployment will be named `dev-my-app`. That distinction is worth practicing because many learners waste time patching the post-prefix name and wondering why the patch does not match.

```yaml
# overlays/prod/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

resources:
- ../../base

namePrefix: prod-
namespace: production

patches:
- patch: |-
    apiVersion: apps/v1
    kind: Deployment
    metadata:
      name: my-app
    spec:
      replicas: 5

images:
- name: my-app
  newTag: v1.2.3

configMapGenerator:
- name: app-config
  literals:
  - LOG_LEVEL=warn
  - ENABLE_DEBUG=false
```

The production overlay introduces a different kind of change: configuration generation. It still does not copy the Deployment or Service. Instead, it describes the production differences. This keeps the environment delta compact enough for review. A reviewer can ask whether five replicas are enough, whether `v1.2.3` is the approved tag, and whether `LOG_LEVEL=warn` is appropriate without revalidating the entire Deployment shape.

```bash
# Preview overlays from the my-app/ root before applying
kubectl kustomize overlays/dev/
kubectl kustomize overlays/prod/

# Apply dev and prod after verifying the rendered output and namespaces
kubectl apply -k overlays/dev/ --dry-run=client
kubectl apply -k overlays/prod/ --dry-run=client
```

Apply the overlay rather than the base when environment changes are needed. In a cluster where environments coexist, prefixes and namespaces keep identities distinct. You may omit prefixes when a task requires exact names, though multiple overlays can still coexist in one namespace whenever their resource names and selectors are distinct.

Which approach would you choose here and why: copy the full Deployment into `overlays/prod/`, or keep the Deployment in `base/` and patch only replicas and image tag?

<details>
<summary>Check your reasoning</summary>

Keep the Deployment in `base/` and patch only replicas and the image tag when the object shape is shared, because it reduces drift and review noise. Copying the full object is justified only when production is genuinely a different workload shape, not merely a different environment setting.

</details>

Overlays can also become too clever. If an overlay has many patches that undo other patches, imported components whose order is hard to reason about, and generated names that external systems depend on, the design has outgrown the simple "base plus environment delta" model. At that point, split the base, introduce clearer components, or consider whether a packaging tool with explicit values is more honest. Kustomize stays maintainable when each layer has a single reason to exist.

## Previewing, Applying, and Debugging Fast

Kustomize debugging is mostly disciplined rendering. If `kubectl kustomize overlays/prod/` does not render the object you expect, `kubectl apply -k overlays/prod/` will not magically fix it. Start with the local output and classify the failure. A path error means Kustomize could not read a file or directory. A patch error can mean no target matched or the match was ambiguous; a valid render with unexpected fields can come from an unmatched explicit target, a wrong replacement value, or a later transformation.

Command patterns (run `./` inside a directory with `kustomization.yaml`; run `overlays/prod/` from the project root, which has none):

```bash
# Preview, apply, or delete from a directory containing kustomization.yaml
kubectl kustomize ./
kubectl apply -k ./ --dry-run=client
kubectl delete -k ./ --dry-run=client

# View a specific overlay from the project root
kubectl kustomize overlays/prod/
```

These four commands are the exam quick reference because they cover the full loop. Preview, apply, delete, and render a specific overlay. Use full `kubectl` commands in scripts and copied examples. Many engineers use a short alias interactively, but aliases are not reliable in non-interactive shells and should not appear in runnable examples. Copy-paste safety matters when a lab timer is running.

```yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources:
- deployment.yaml
```

A minimal kustomization is often enough to begin. Add one transformation at a time and render after each one. If you add namespace, labels, images, generators, and patches all at once, the first render failure gives you too many suspects. Incremental rendering is not slow; it is the fastest way to isolate the mistake. On Kubernetes {{exam-version ckad}} exam environments, the `kubectl` integration is expected behavior, so the local render loop should be part of your normal workflow.

```yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

resources:
- deployment.yaml
- service.yaml

namespace: my-namespace
namePrefix: prod-

labels:
- pairs:
    app: my-app
  includeSelectors: true
  includeTemplates: true

images:
- name: nginx
  newTag: "1.21"

configMapGenerator:
- name: config
  literals:
  - KEY=value
```

When rendered output looks wrong, inspect the rendered objects before deciding whether to apply or delete. Are the resource names correct after prefixing? Are the namespaces present where allowed? Do the Service selectors still match the Pod template labels? Did the image tag change on the intended container? Did the generated ConfigMap name appear in the Deployment reference? These checks are more useful than staring at the kustomization file because the rendered output is the truth that `apply` will send.

For path failures, run `pwd` and inspect the overlay path you passed to `kubectl`. Relative paths inside `resources:` are resolved from the kustomization file's directory, not from the shell directory in a vague global sense. For patch failures, compare `apiVersion`, `kind`, `metadata.name`, and sometimes namespace. For generator surprises, check whether the suffix hash is expected. For selector surprises, inspect both sides of the relationship, not just the field you edited.

Apply only after the render is credible. If `kubectl kustomize` fails, stay out of the cluster and fix the kustomization graph. If render succeeds but `kubectl apply -k` fails, the failure has moved to client configuration (kubeconfig, context, auth), cluster connectivity, empty rendered input, or API validation, admission, and cluster state—keep the rendered YAML visible while reading that error.

When rendered YAML is valid but surprising, compare resource identities first: `apiVersion` (API group and version), `kind`, `metadata.name`, and `metadata.namespace` decide which object is created, updated, or deleted. Then check relationship fields such as selectors, ServiceAccount references, ConfigMap references, and container images.

For overlays, render the base and overlay separately when the source of a change is unclear. The base render tells you the shared starting point. The overlay render tells you the final state after imports, generators, transformers, and patches. If a field is already wrong in the base, fix the base or decide whether every environment should inherit that shape. If the field is correct in the base and wrong only in the overlay, inspect the overlay's transformers and patches before touching the shared files.

This same method helps during cleanup. `kubectl delete -k` renders the kustomization and deletes the objects identified by the current render. If you changed names, prefixes, namespaces, or generator options after applying, the delete command may no longer point at the same object identities. Preview the current render before deleting. If it no longer matches the applied identities, either restore the previous overlay long enough to delete cleanly or delete the leftover objects explicitly after confirming their names.

Finally, treat generated resources as part of the rendered contract. A generated ConfigMap or Secret is a real Kubernetes object with a generated name and data keys, and optional labels or workload references. If an application cannot find configuration after a rollout, inspect the rendered generated object and the rendered Pod template together. The mistake may be a missing key, an unexpected suffix because a reference was not updated, or a fixed-name generator option that prevented a rollout from happening.

## Patterns & Anti-Patterns

Kustomize works best when the repository structure tells the same story as the deployment process. Put stable application shape in the base, put environment decisions in overlays, and use patches for focused changes. That is not just style. It gives reviewers a smaller diff, gives operators a predictable render path, and gives learners a clean way to reason about what `kubectl apply -k` will change.

| Pattern | When to Use | Why It Works |
|---------|-------------|--------------|
| Base plus environment overlays | The same app runs in dev, staging, and production with small differences | Shared manifests stay in one place while overlays expose environment deltas |
| Preview before apply | Any time a kustomization includes transformations, generators, or patches | The rendered YAML reveals name, selector, namespace, image, and patch results before cluster mutation |
| Small patches with clear targets | One resource needs a field change such as replicas, image-related policy, or resources | Reviewers can see the intended override without rereading an entire copied object |
| Hash-suffixed generators | Workloads should roll when configuration content changes | Generated names make configuration changes visible in Pod template references |

The patterns all share one property: they reduce hidden state. A base plus overlays makes inheritance explicit through `resources:`. Preview before apply separates local rendering from cluster mutation. Small patches show intent. Hash-suffixed generators make configuration revisions visible. When a Kustomize repository becomes hard to debug, it is usually because one of those visibility properties has been lost.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Copying full manifests into every overlay | Environments drift and reviewers cannot tell which differences are intentional | Keep shared objects in the base and patch only real deltas |
| Adding labels to selectors casually | Existing Deployments may reject immutable selector changes, or Services may stop matching Pods | Decide whether a label is descriptive or selective before setting `includeSelectors` |
| Disabling generator hashes by default | Config changes may not roll Pods because object names stay fixed | Keep hashes unless a fixed-name integration requires otherwise |
| Patching by list index in complex Pods | A new sidecar or reordered container list can patch the wrong container | Prefer patches that match named containers when workload shape is not guaranteed |

Anti-patterns are attractive because they feel faster at the start. Copying a manifest is faster than learning a patch for the first change. Adding labels everywhere is faster than thinking about selectors. Disabling hashes makes names easier to read. Index-based JSON patches are quick to type. The cost appears later, when the rendered output is valid but operationally wrong. The better alternative is slightly more deliberate and much easier to audit.

## Decision Framework

Choose Kustomize when your primary problem is controlled variation of Kubernetes manifests. Choose Helm when your primary problem is packaging, distribution, and parameterized installation. The difference is not "simple tool versus advanced tool" in a moral sense. It is a difference in where complexity lives. Kustomize keeps complexity in overlays and patches against valid YAML. Helm keeps complexity in templates, values, chart metadata, and release management.

```
Start
  |
  v
Do you already have valid Kubernetes YAML?
  |-- no --> Need a reusable install package with values? --> Use Helm
  |
 yes
  |
  v
Are differences mostly labels, namespaces, images, replicas, config, or small patches?
  |-- yes --> Use Kustomize overlays
  |
 no
  |
  v
Do you need conditionals, loops, dependencies, or chart distribution?
  |-- yes --> Use Helm
  |
 no
  |
  v
Split the manifests or simplify the deployment shape, then reassess.
```

This framework keeps you from forcing every deployment through the tool you happen to know best. If a third-party project ships a Helm chart and you need versioned release management, Helm is the natural fit. If your team has first-party YAML and needs development, staging, and production variants, Kustomize is usually lower ceremony. If you need both, a common pattern is to render a Helm chart and then use Kustomize as a post-render customization layer, but that adds another boundary to debug.

| Situation | Prefer Kustomize | Prefer Helm |
|-----------|------------------|-------------|
| Existing YAML needs environment variants | Yes, overlays and patches fit directly | Only if packaging or values schemas are also needed |
| CKAD task asks for built-in customization | Yes, `kubectl apply -k` is available | Usually unnecessary unless the task explicitly uses Helm |
| Application has many optional components | Possible, but overlays can become tangled | Yes, templates and values handle conditional structure |
| Team wants release objects and chart versions | Kustomize alone does not provide Helm release history | Yes, Helm tracks releases and chart packaging |
| Need to patch third-party rendered YAML | Yes, Kustomize is useful as a post-render step | Helm may still own the initial render |

For CKAD practice, default to Kustomize when the task mentions `kustomization.yaml`, overlays, patches, generated ConfigMaps, or `kubectl apply -k`. Do not reach for Helm simply because Helm can also produce Kubernetes YAML. The exam is testing whether you can compose and render the resources with the built-in tool. For production engineering, make the same decision based on maintainability: use the tool whose failure modes your team can debug under pressure.

## Did You Know?

- **Kustomize is built into kubectl since Kubernetes 1.14.** That means a Kubernetes {{exam-version ckad}} exam environment can render and apply kustomizations without a separate Kustomize binary. <!-- exam-version-literal: historical 1.14 -->

- **Hash suffixes on generated ConfigMaps and Secrets are rollout signals.** A content change creates a new generated name; when a workload already references it through a recognized field, Kustomize updates that reference so the Pod template changes.

- **The `labels` transformer can include or exclude selectors.** That choice matters because selector labels define relationships, while descriptive labels are mostly for humans and automation.

- **Kustomize and Helm can be combined, but that adds a debugging boundary.** Helm may render a chart first, then Kustomize may patch the rendered YAML, so preview each stage.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Wrong path to base | The overlay uses a relative path such as `../../base`, but the directory moved or the path was typed from the wrong mental location | Render with `kubectl kustomize overlays/name/`, read the path error, and fix the `resources:` entry relative to that overlay's `kustomization.yaml` |
| Patch target name mismatch | The patch targets the post-prefix name or a stale resource name instead of the arriving object identity | For an implicit strategic merge patch, match the arriving `apiVersion`, `kind`, `metadata.name`, and `metadata.namespace` (including any base transforms); for an explicit `target:`, verify its selector fields, then preview the rendered fields |
| Omitting `apiVersion` and `kind` | The bundled Kustomize defaults omitted `apiVersion` and `kind`, so the omission passes silently until stricter tooling or a `Component` needs them | Include `apiVersion: kustomize.config.k8s.io/v1beta1` and `kind: Kustomization` explicitly at the top of every kustomization |
| Forgetting `resources` section | Files exist in the directory, but Kustomize applies only resources that are listed or imported | List every resource file or base directory explicitly under `resources:` |
| Not previewing before apply | The overlay is treated like a static manifest, so valid-but-unintended changes reach the cluster without inspection | Run `kubectl kustomize <dir>` first and inspect names, namespaces, selectors, images, generated references, and patches |
| Adding selector labels without intent | Labels feel harmless, but selectors affect Deployment immutability and Service-to-Pod routing | Use `includeSelectors` only when selector relationships should change, and use annotations or non-selector labels for metadata |
| Disabling generator hash suffixes reflexively | Stable generated names look easier to read, but Pods may not roll when config changes | Keep suffix hashes unless a fixed-name integration requires them, and define a separate restart mechanism if hashes are disabled |
| Patching container index `0` in shared workloads | The patch works in a one-container example but can hit the wrong container when sidecars are added | Patch by container name when possible, or enforce a policy that makes index-based patches safe |

## Quiz

<details>
<summary>Question 1: Your team has a base deployment that works in development. For production, you need to change the namespace to <code>production</code>, increase replicas to 5, and use image tag <code>v2.1.0</code> instead of <code>latest</code> without modifying the base files. How do you set this up with Kustomize?</summary>

Create a production overlay such as `overlays/prod/kustomization.yaml` that references `../../base`, sets `namespace: production`, declares an `images` override, and patches the Deployment replica count. The base remains the shared application definition, while the overlay captures only the production differences. This is better than copying the full Deployment because base fixes reach production after you rebuild and apply the overlay, provided overlay overrides preserve them. Before applying, run `kubectl kustomize overlays/prod/` and confirm the rendered namespace, image tag, and replica count are correct.

Pattern (assumes a base `Deployment/web-app` using `nginx` and an existing `production` namespace):

```yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources:
- ../../base
namespace: production
images:
- name: nginx
  newTag: "v2.1.0"
patches:
- patch: |-
    apiVersion: apps/v1
    kind: Deployment
    metadata:
      name: web-app
    spec:
      replicas: 5
```

</details>

<details>
<summary>Question 2: You run <code>kubectl apply -k ./</code> and get an error that a listed resource has no such file or directory. The file appears to exist when you list the current shell directory. What should you check first?</summary>

Check the path from the perspective of the `kustomization.yaml` file that contains the `resources:` entry. Relative resource paths are resolved from that file's directory, so your shell directory can mislead you if you are rendering an overlay from elsewhere. Also check exact filename spelling, case, and `.yaml` versus `.yml`. The fix is to update the `resources:` path or run the command against the intended directory, then preview again before applying.

</details>

<details>
<summary>Question 3: A colleague asks why the team should not use Helm for every environment variation. Give two concrete cases where Kustomize is the better fit.</summary>

Kustomize is better when the team already has valid Kubernetes YAML and only needs environment differences such as namespace, image tag, replicas, labels, generated ConfigMaps, or small patches. It is also a strong fit when you need to customize third-party rendered YAML without maintaining a fork, because patches can be applied after the base resources are available. Helm is still useful for packaging, dependencies, release records, and conditional templates. The decision should follow the problem shape, not tool preference.

</details>

<details>
<summary>Question 4: You update a <code>configMapGenerator</code> literal and reapply the overlay. The new Pods reference a new ConfigMap name, but the old ConfigMap still exists. Is this a failure?</summary>

This is expected behavior when generated names include a content hash. The data change produces a new generated ConfigMap name, and Kustomize updates references so the Deployment's Pod template changes and a rollout can happen. The old ConfigMap may remain so older ReplicaSets or rollbacks can still reference the configuration they were created with. You can clean old generated ConfigMaps after the rollback window, but you should not treat their temporary presence as a render failure.

</details>

<details>
<summary>Question 5: A production overlay uses <code>namePrefix: prod-</code>, and a patch targets a Deployment named <code>prod-api</code>. The base Deployment is named <code>api</code>, and the patch does not apply. What is the likely problem?</summary>

The patch is probably targeting the transformed name instead of the base resource name. Kustomize matches many patches against the resource identity from the base, then applies name transformations to the rendered output. The patch should target `metadata.name: api`, and the final rendered Deployment can still become `prod-api`. Previewing the overlay will confirm whether the replica, image, or resource field changed as intended.

</details>

<details>
<summary>Question 6: Your Service exists and your Deployment rollout is healthy, but traffic to the Service returns no endpoints after a label transformation. What do you inspect?</summary>

Inspect both the Service selector and the Pod template labels in the rendered output. A label transformer may have changed one side of the relationship or added a selector label that does not exist on the Pods. The Service routes only to Pods whose labels match its selector, so a healthy Deployment can still be unreachable through the Service. Fix the label transformer settings or the base labels, then render again before applying.

</details>

<details>
<summary>Question 7: A JSON patch adds resource limits at <code>/spec/template/spec/containers/0/resources</code>. It works today, but the team plans to add a sidecar. What risk should you raise in review?</summary>

The patch depends on container list order, so it may target the wrong container if a sidecar is inserted before the application container. That is acceptable in a tightly controlled one-container exercise, but it is fragile in a shared production workload. A safer approach is to use a patch that matches the container by name when the workload has multiple containers or may grow sidecars. The review should ask whether the list order is guaranteed by policy before accepting the patch.

</details>

## Hands-On Exercise

On a fresh Kubernetes {{exam-version ckad}} cluster, build a base and overlays whose Deployment reads its generated ConfigMap, trigger a hash rollout, and complete seven timed drills. Use a fresh Bash shell with Docker, kind v0.33.0, and `kubectl` (`Kustomize Version: v5.8.1`). Draft each task and predict its output before opening the solution; run the blocks in order and finish with Cleanup.

### Setup

Use a shell with `KUBECONFIG` unset. Setup creates a private directory and kind cluster (`kindest/node:v1.37.0`), exports `KUBECONFIG`, sets context namespace `kustomize-lab`, and refuses to overwrite an active lab.

```bash
start_kustomize() {
  [[ ! -v kz_dir && ! -v KUBECONFIG && ! -v KIND_EXPERIMENTAL_PROVIDER ]] || { echo "Lab or cluster settings already present. Use a fresh shell or run cleanup_kustomize first." >&2; return 1; }
  kz_daemon=$(docker info --format '{{.ID}}') && [[ -n $kz_daemon ]] || { echo "Cannot identify Docker. Check the daemon." >&2; return 1; }
  kz_dir=$(mktemp -d /tmp/ckad-kustomize.XXXXXXXX) || { echo "Cannot create a private directory in /tmp." >&2; unset kz_dir; return 1; }
  kz_cluster=kz-$(basename "$kz_dir" | tr '[:upper:].' '[:lower:]-')
  unset kz_node
  export KUBECONFIG="$kz_dir/config" KIND_EXPERIMENTAL_PROVIDER=docker
  kind create cluster --name "$kz_cluster" --kubeconfig "$KUBECONFIG" --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 || { echo "Start failed. Stop here and follow recovery below." >&2; return 1; }
  kz_node=$(docker inspect --format '{{.Id}}' "$kz_cluster-control-plane") && [[ -n $kz_node ]] || { echo "Cannot record the node ID. Follow recovery below." >&2; return 1; }
  kubectl version && kubectl create namespace kustomize-lab && kubectl config set-context --current --namespace=kustomize-lab || { echo "Cannot prepare lab API/namespace. Run cleanup_kustomize." >&2; return 1; }
}
cleanup_kustomize() {
  [[ -v kz_dir ]] || { echo "Nothing left to clean up."; return 0; }
  [[ $kz_dir =~ ^/tmp/ckad-kustomize\.[[:alnum:]]{8}$ && $KUBECONFIG == "$kz_dir/config" && $kz_cluster == "kz-$(basename "$kz_dir" | tr '[:upper:].' '[:lower:]-')" ]] || { echo "Lab paths or cluster name changed. Nothing removed." >&2; return 1; }
  if [[ -z $kz_daemon || $(docker info --format '{{.ID}}') != "$kz_daemon" ]]; then
    echo "Cannot confirm the original Docker daemon. Reconnect and retry." >&2; return 1
  fi
  local names; names=$(kind get clusters) || { echo "Cannot list clusters. Retry cleanup." >&2; return 1; }
  if grep -Fxq "$kz_cluster" <<<"$names"; then
    [[ -n ${kz_node:-} && $(docker inspect --format '{{.Id}}' "$kz_cluster-control-plane") == "$kz_node" ]] || { echo "No matching node ID (cluster start may have failed). Nothing removed. Follow recovery below." >&2; return 1; }
    kind delete cluster --name "$kz_cluster" --kubeconfig "$KUBECONFIG" || { echo "Cluster deletion failed. Retry cleanup." >&2; return 1; }
  fi
  [[ $PWD == "$kz_dir"* ]] && cd /tmp
  rm -r -- "$kz_dir" || { echo "Cannot remove the lab directory. Check permissions." >&2; return 1; }
  echo "Cleaned up $kz_cluster"
  unset kz_dir kz_cluster kz_node kz_daemon KUBECONFIG KIND_EXPERIMENTAL_PROVIDER
}
start_kustomize
```

**Recovery.** If setup fails, keep this shell and run `cleanup_kustomize`. If it refuses because a cluster exists without a matching node ID, check `kind get clusters` on the original daemon; only if this run created the node, set `kz_node=$(docker inspect --format '{{.Id}}' "$kz_cluster-control-plane")` and retry cleanup.

### Part 1: Create the Base

In `$kz_dir/demo/base`, create `Deployment/web-app` (1 replica, label/selector `app: web`, container `nginx` using `nginx:1.25` on port 80, reading `app-config` via `envFrom`), `Service/web-app` (port 80, selector `app: web`), and `base/kustomization.yaml`. Predict `configMapRef.name` in `kubectl kustomize base/`.

<details>
<summary>Solution and checks</summary>

```bash
( set -e; [[ -n ${kz_node:-} && -d ${kz_dir:-} && ${KUBECONFIG:-} == "$kz_dir/config" ]] || { echo "Run Setup first." >&2; exit 1; }
mkdir -p "$kz_dir/demo/base" && cd "$kz_dir/demo"
cat << 'EOF' > base/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata: { name: web-app }
spec:
  replicas: 1
  selector: { matchLabels: { app: web } }
  template:
    metadata: { labels: { app: web } }
    spec:
      containers:
      - name: nginx
        image: nginx:1.25
        ports: [{ containerPort: 80 }]
        envFrom: [{ configMapRef: { name: app-config } }]
EOF
cat << 'EOF' > base/service.yaml
apiVersion: v1
kind: Service
metadata: { name: web-app }
spec:
  selector: { app: web }
  ports: [{ port: 80 }]
EOF
cat << 'EOF' > base/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources: [deployment.yaml, service.yaml]
EOF
kubectl kustomize base/
)
```

Without a generator in the base, `configMapRef.name` stays `app-config`. A base mistake carries into overlays unless an overlay overrides that field.

</details>

### Part 2: Create the Dev Overlay

In `$kz_dir/demo/overlays/dev/kustomization.yaml`, reference `../../base`, set `namePrefix: dev-` and `namespace: development`, override `nginx` to `1.27-alpine`, and generate `app-config` (`ENV=development`, `DEBUG=true`). Predict the rendered ConfigMap name and `configMapRef.name`, then render.

<details>
<summary>Solution and checks</summary>

```bash
( set -e; [[ -n ${kz_node:-} && -d ${kz_dir:-} && ${KUBECONFIG:-} == "$kz_dir/config" ]] || { echo "Run Setup first." >&2; exit 1; }
cd "$kz_dir/demo" && mkdir -p overlays/dev
cat << 'EOF' > overlays/dev/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources: [../../base]
namePrefix: dev-
namespace: development
images:
- { name: nginx, newTag: "1.27-alpine" }
configMapGenerator:
- name: app-config
  literals: [ENV=development, DEBUG=true]
EOF
kubectl kustomize overlays/dev/
)
```

Kustomize generates `dev-app-config-<10-char hash>`, sets `namespace: development`, overrides the image, and rewrites `dev-web-app`'s `configMapRef.name`.

</details>

### Part 3: Create the Prod Overlay

In `$kz_dir/demo/overlays/prod/kustomization.yaml`, reference `../../base`, set `namePrefix: prod-` and `namespace: production`, patch `web-app` to `replicas: 3`, override `nginx` to `1.27`, and generate `app-config` (`ENV=production`, `DEBUG=false`). Predict the patch target name, then render.

<details>
<summary>Solution and checks</summary>

```bash
( set -e; [[ -n ${kz_node:-} && -d ${kz_dir:-} && ${KUBECONFIG:-} == "$kz_dir/config" ]] || { echo "Run Setup first." >&2; exit 1; }
cd "$kz_dir/demo" && mkdir -p overlays/prod
cat << 'EOF' > overlays/prod/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources: [../../base]
namePrefix: prod-
namespace: production
patches:
- patch: |-
    apiVersion: apps/v1
    kind: Deployment
    metadata: { name: web-app }
    spec: { replicas: 3 }
images:
- { name: nginx, newTag: "1.27" }
configMapGenerator:
- name: app-config
  literals: [ENV=production, DEBUG=false]
EOF
kubectl kustomize overlays/prod/
)
```

The patch targets `web-app` (not `prod-web-app`) because `patches` run before this overlay's `namePrefix` and `namespace`.

</details>

### Part 4: Apply Dev, Verify ConfigMap Consumption, and Trigger a Hash Rollout

Create `development` (with a guard), apply `overlays/dev/`, wait for rollout, and inspect `get all`, `get configmaps`, `configMapRef.name`, and `printenv ENV DEBUG` in the Pod. Then change `DEBUG=true` to `DEBUG=false`, preview the new ConfigMap name, re-apply, wait for rollout, verify both ConfigMaps and the new `DEBUG` value, and delete the overlay and guarded namespace.

<details>
<summary>Solution and checks</summary>

```bash
if [[ -n ${kz_node:-} && -d ${kz_dir:-} && ${KUBECONFIG:-} == "$kz_dir/config" ]]; then
cd "$kz_dir/demo"
dev_ns_created=false
if kubectl create namespace development; then
dev_ns_created=true
kubectl apply -k overlays/dev/
kubectl rollout status deployment/dev-web-app -n development --timeout=180s
kubectl get all -n development
kubectl get configmaps -n development
cm_before=$(kubectl get deployment dev-web-app -n development -o jsonpath='{.spec.template.spec.containers[0].envFrom[0].configMapRef.name}')
echo "cm_before=$cm_before"
kubectl exec -n development deployment/dev-web-app -- printenv ENV DEBUG
sed 's/DEBUG=true/DEBUG=false/' overlays/dev/kustomization.yaml > overlays/dev/kustomization.yaml.tmp && mv overlays/dev/kustomization.yaml.tmp overlays/dev/kustomization.yaml
kubectl kustomize overlays/dev/ | grep -E 'name: dev-app-config-'
kubectl apply -k overlays/dev/
kubectl rollout status deployment/dev-web-app -n development --timeout=180s
kubectl get configmaps -n development
cm_after=$(kubectl get deployment dev-web-app -n development -o jsonpath='{.spec.template.spec.containers[0].envFrom[0].configMapRef.name}')
echo "cm_after=$cm_after"
test "$cm_before" != "$cm_after" && echo "hash changed: $cm_before -> $cm_after"
kubectl exec -n development deployment/dev-web-app -- printenv ENV DEBUG
kubectl delete -k overlays/dev/
if [[ $dev_ns_created == true ]]; then kubectl delete namespace development; fi
else echo "Namespace development already exists." >&2; false; fi
else echo "Run Setup first." >&2; false; fi
```

Updating `DEBUG` generates a new 10-character hash, updates `configMapRef.name`, and triggers a rollout (`DEBUG=false`), while leaving the old ConfigMap available for rollbacks until cleanup.

</details>

### Practice Drills

Short timed slices inside `$kz_dir`. Draft each kustomization and predict its output before opening the solution.

### Drill 1: Basic Kustomization (Target: 3 minutes)

In `$kz_dir/drill1`, deploy `Deployment/nginx` (`nginx:1.27-alpine`) into a guarded `drill1-lab` namespace with label `environment: test` (`includeSelectors: true`, `includeTemplates: true`), wait for rollout, query `-l environment=test`, and clean up.

<details>
<summary>Solution</summary>

```bash
( set -e; [[ -n ${kz_node:-} && -d ${kz_dir:-} && ${KUBECONFIG:-} == "$kz_dir/config" ]] || { echo "Run Setup first." >&2; exit 1; }
mkdir -p "$kz_dir/drill1" && cd "$kz_dir/drill1"
cat << 'EOF' > deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata: { name: nginx }
spec:
  replicas: 1
  selector: { matchLabels: { app: nginx } }
  template:
    metadata: { labels: { app: nginx } }
    spec:
      containers: [{ name: nginx, image: "nginx:1.27-alpine" }]
EOF
cat << 'EOF' > kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources: [deployment.yaml]
namespace: drill1-lab
labels:
- pairs: { environment: test }
  includeSelectors: true
  includeTemplates: true
EOF
kubectl kustomize ./
drill1_ns_created=false
kubectl create namespace drill1-lab
drill1_ns_created=true
kubectl apply -k ./
kubectl rollout status deployment/nginx -n drill1-lab --timeout=180s
kubectl get deployments,pods -n drill1-lab -l environment=test
kubectl delete -k ./
if [[ $drill1_ns_created == true ]]; then kubectl delete namespace drill1-lab; fi
)
```

</details>

### Drill 2: Image Override (Target: 2 minutes)

In `$kz_dir/drill2`, override `Deployment/app`'s `nginx:1.19` image to tag `1.22` and verify `image: nginx:1.22` in the render.

<details>
<summary>Solution</summary>

```bash
( set -e; [[ -n ${kz_node:-} && -d ${kz_dir:-} && ${KUBECONFIG:-} == "$kz_dir/config" ]] || { echo "Run Setup first." >&2; exit 1; }
mkdir -p "$kz_dir/drill2" && cd "$kz_dir/drill2"
cat << 'EOF' > deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata: { name: app }
spec:
  selector: { matchLabels: { app: app } }
  template:
    metadata: { labels: { app: app } }
    spec:
      containers: [{ name: app, image: "nginx:1.19" }]
EOF
cat << 'EOF' > kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources: [deployment.yaml]
images: [{ name: nginx, newTag: "1.22" }]
EOF
kubectl kustomize ./ | grep -F 'image: nginx:1.22'
)
```

</details>

### Drill 3: ConfigMap Generator (Target: 3 minutes)

In `$kz_dir/drill3`, wire `Deployment/app` to `app-config` via `envFrom` and generate `app-config` (`DATABASE_URL=postgres://localhost`, `LOG_LEVEL=debug`). Predict both rendered names, then render.

<details>
<summary>Solution</summary>

```bash
( set -e; [[ -n ${kz_node:-} && -d ${kz_dir:-} && ${KUBECONFIG:-} == "$kz_dir/config" ]] || { echo "Run Setup first." >&2; exit 1; }
mkdir -p "$kz_dir/drill3" && cd "$kz_dir/drill3"
cat << 'EOF' > deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata: { name: app }
spec:
  selector: { matchLabels: { app: app } }
  template:
    metadata: { labels: { app: app } }
    spec:
      containers:
      - name: app
        image: nginx
        envFrom: [{ configMapRef: { name: app-config } }]
EOF
cat << 'EOF' > kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources: [deployment.yaml]
configMapGenerator:
- name: app-config
  literals: [DATABASE_URL=postgres://localhost, LOG_LEVEL=debug]
EOF
kubectl kustomize ./
)
```

</details>

### Drill 4: Patches (Target: 4 minutes)

In `$kz_dir/drill4`, patch `Deployment/web` (`replicas: 1`) inline to `replicas: 3` with container limits `memory: 128Mi` and `cpu: 100m`, then render.

<details>
<summary>Solution</summary>

```bash
( set -e; [[ -n ${kz_node:-} && -d ${kz_dir:-} && ${KUBECONFIG:-} == "$kz_dir/config" ]] || { echo "Run Setup first." >&2; exit 1; }
mkdir -p "$kz_dir/drill4" && cd "$kz_dir/drill4"
cat << 'EOF' > deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata: { name: web }
spec:
  replicas: 1
  selector: { matchLabels: { app: web } }
  template:
    metadata: { labels: { app: web } }
    spec:
      containers: [{ name: nginx, image: nginx }]
EOF
cat << 'EOF' > kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources: [deployment.yaml]
patches:
- patch: |-
    apiVersion: apps/v1
    kind: Deployment
    metadata: { name: web }
    spec:
      replicas: 3
      template:
        spec:
          containers:
          - name: nginx
            resources: { limits: { memory: 128Mi, cpu: 100m } }
EOF
kubectl kustomize ./
)
```

</details>

### Drill 5: Name Prefix and Namespace (Target: 2 minutes)

In `$kz_dir/drill5`, transform `Deployment/app` with `namePrefix: staging-`, `namespace: staging`, and label `env: staging` (including selectors and templates), then render.

<details>
<summary>Solution</summary>

```bash
( set -e; [[ -n ${kz_node:-} && -d ${kz_dir:-} && ${KUBECONFIG:-} == "$kz_dir/config" ]] || { echo "Run Setup first." >&2; exit 1; }
mkdir -p "$kz_dir/drill5" && cd "$kz_dir/drill5"
cat << 'EOF' > deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata: { name: app }
spec:
  selector: { matchLabels: { app: app } }
  template:
    metadata: { labels: { app: app } }
    spec:
      containers: [{ name: nginx, image: nginx }]
EOF
cat << 'EOF' > kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources: [deployment.yaml]
namePrefix: staging-
namespace: staging
labels:
- pairs: { env: staging }
  includeSelectors: true
  includeTemplates: true
EOF
kubectl kustomize ./
)
```

</details>

### Drill 6: Complete Overlay Scenario (Target: 6 minutes)

In `$kz_dir/drill6`, build `base/` (`Deployment/api`, `my-api:latest`, port 8080) with `overlays/dev` (`dev-`, `dev`, `dev-latest`) and `overlays/prod` (`prod-`, `prod`, `v1.0.0`, `replicas: 3`), then render both.

<details>
<summary>Solution</summary>

```bash
( set -e; [[ -n ${kz_node:-} && -d ${kz_dir:-} && ${KUBECONFIG:-} == "$kz_dir/config" ]] || { echo "Run Setup first." >&2; exit 1; }
mkdir -p "$kz_dir/drill6"/{base,overlays/dev,overlays/prod} && cd "$kz_dir/drill6"
cat << 'EOF' > base/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata: { name: api }
spec:
  replicas: 1
  selector: { matchLabels: { app: api } }
  template:
    metadata: { labels: { app: api } }
    spec:
      containers:
      - { name: api, image: "my-api:latest", ports: [{ containerPort: 8080 }] }
EOF
cat << 'EOF' > base/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources: [deployment.yaml]
EOF
cat << 'EOF' > overlays/dev/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources: [../../base]
namePrefix: dev-
namespace: dev
images: [{ name: my-api, newTag: dev-latest }]
EOF
cat << 'EOF' > overlays/prod/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources: [../../base]
namePrefix: prod-
namespace: prod
images: [{ name: my-api, newTag: v1.0.0 }]
patches:
- patch: |-
    apiVersion: apps/v1
    kind: Deployment
    metadata: { name: api }
    spec: { replicas: 3 }
EOF
echo "=== DEV ===" && kubectl kustomize overlays/dev/
echo "=== PROD ===" && kubectl kustomize overlays/prod/
)
```

</details>

### Drill 7: Multiple Secret Generators vs Duplicate Keys (Target: 2 minutes)

Create placeholder `tls.crt` and `tls.key` in `$kz_dir/drill7` and `$kz_dir/drill7-dup`. Render one `secretGenerator:` list with `db-credentials` and `tls-certs` (`type: kubernetes.io/tls`) versus two top-level `secretGenerator:` keys; predict both Secret counts first.

<details>
<summary>Solution</summary>

```bash
( set -e; [[ -n ${kz_node:-} && -d ${kz_dir:-} && ${KUBECONFIG:-} == "$kz_dir/config" ]] || { echo "Run Setup first." >&2; exit 1; }
mkdir -p "$kz_dir/drill7" "$kz_dir/drill7-dup"
printf 'placeholder-cert\n' > "$kz_dir/drill7/tls.crt" && printf 'placeholder-key\n' > "$kz_dir/drill7/tls.key"
cp "$kz_dir/drill7/tls.crt" "$kz_dir/drill7/tls.key" "$kz_dir/drill7-dup/"
cat << 'EOF' > "$kz_dir/drill7/kustomization.yaml"
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
secretGenerator:
- name: db-credentials
  literals: [username=admin, password=placeholder-pass]
- name: tls-certs
  files: [tls.crt, tls.key]
  type: kubernetes.io/tls
EOF
kubectl kustomize "$kz_dir/drill7" | grep -E '^(kind:|  name:|type:)'
echo "single-list-secrets=$(kubectl kustomize "$kz_dir/drill7" | grep -c '^kind: Secret$')"
awk '/^- name: tls-certs/{print "secretGenerator:"} 1' "$kz_dir/drill7/kustomization.yaml" > "$kz_dir/drill7-dup/kustomization.yaml"
kubectl kustomize "$kz_dir/drill7-dup" | grep -E '^(kind:|  name:|type:)'
echo "duplicate-key-secrets=$(kubectl kustomize "$kz_dir/drill7-dup" | grep -c '^kind: Secret$')"
)
```

</details>

### Success Criteria

- [ ] Base renders matching selectors and `configMapRef: app-config`.
- [ ] Dev and prod overlays render expected prefixes, namespaces, images, patched replicas, and hashed ConfigMaps.
- [ ] Changing `DEBUG` in dev produces a new ConfigMap hash, rolls `dev-web-app`, and updates `printenv DEBUG` to `false`.
- [ ] Drills 1–7 render (and Drill 1 applies and cleans up) inside `$kz_dir`.
- [ ] Cleanup removes only this run's cluster, namespaces, and directory, and succeeds a second time.

### Cleanup

Remove this run's kind cluster and directory, then repeat cleanup. (On a shared cluster, delete only namespaces this run created and restore your kubeconfig context.)

```bash
lab_name=$kz_cluster lab_path=$kz_dir
cleanup_kustomize
cleanup_kustomize
```

## Learner check

Suppose a `kustomization.yaml` declares `db-credentials` (from literals) and `tls-certs` (from `tls.crt` and `tls.key`) under one `secretGenerator:` list. How many Secret objects should `kubectl kustomize` render, and what happens if you use two separate top-level `secretGenerator:` keys instead?

<details>
<summary>Check your reasoning</summary>

One `secretGenerator:` list with two valid entries renders two Secret objects (`db-credentials-<10-char hash>` and `tls-certs-<10-char hash>`). Duplicate top-level mapping keys are invalid YAML; Kustomize's current YAML-to-JSON decoder does not reject them strictly, so the second `secretGenerator:` key silently overwrites the first and drops `db-credentials`.

</details>

## Sources

- [Kubernetes documentation: Managing Kubernetes objects using Kustomize](https://kubernetes.io/docs/tasks/manage-kubernetes-objects/kustomization/)
- [kubectl apply reference](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_apply/)
- [kubectl delete reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_delete/)
- [kubectl diff reference](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_diff/)
- [kubectl kustomize reference](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_kustomize/)
- [RFC 6902: JavaScript Object Notation (JSON) Patch](https://www.rfc-editor.org/rfc/rfc6902)
- [Kustomize v5.8.1 source (PatchTransformer, Hasher, Kustomization)](https://github.com/kubernetes-sigs/kustomize/tree/kustomize/v5.8.1)
- [Kustomize kustomization reference](https://kubectl.docs.kubernetes.io/references/kustomize/kustomization/)
- [Kustomize resources reference](https://kubectl.docs.kubernetes.io/references/kustomize/kustomization/resource/)
- [Kustomize patches reference](https://kubectl.docs.kubernetes.io/references/kustomize/kustomization/patches/)
- [Kustomize images reference](https://kubectl.docs.kubernetes.io/references/kustomize/kustomization/images/)
- [Kustomize ConfigMap generator reference](https://kubectl.docs.kubernetes.io/references/kustomize/kustomization/configmapgenerator/)
- [Kustomize Secret generator reference](https://kubectl.docs.kubernetes.io/references/kustomize/kustomization/secretgenerator/)
- [Kustomize labels reference](https://kubectl.docs.kubernetes.io/references/kustomize/kustomization/labels/)
- [Kustomize namePrefix reference](https://kubectl.docs.kubernetes.io/references/kustomize/kustomization/nameprefix/)
- [Kustomize namespace reference](https://kubectl.docs.kubernetes.io/references/kustomize/kustomization/namespace/)

## Next Module

[Module 2.4: Deployment Strategies](../module-2.4-deployment-strategies/) - Blue/green, canary, and rolling deployment patterns.
