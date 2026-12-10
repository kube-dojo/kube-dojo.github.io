---
citations_verified: true
title: "Module 1.4: Kustomize - Template-Free Configuration"
slug: k8s/cka/part1-cluster-architecture/module-1.4-kustomize
revision_pending: false
sidebar:
  order: 5
lab:
  id: cka-1.4-kustomize
  url: https://killercoda.com/kubedojo/scenario/cka-1.4-kustomize
  duration: "35 min"
  difficulty: intermediate
  environment: kubernetes
---

> **Complexity**: `[MEDIUM]` - Essential CKA skill; Kustomize is built into `kubectl`
>
> **Time to Complete**: 40-55 minutes — an unmeasured planning estimate for the reading and the exercise; lab cluster creation and image pulls are excluded.
>
> **Prerequisites**: Module 0.1 (working cluster), basic YAML knowledge, comfortable reading Deployments and Services
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Lesson checked on 2026-11-30 against the Kubernetes 1.37 documentation and source and against Kustomize v5.8.1, the version built into `kubectl` v1.37.0; the hands-on lab pins a Kubernetes 1.37 kind node image, and the lab proof checks the exercise's expected results on that image. <!-- exam-version-literal: example 1.37 -->

**Short on time?** Daily Dojo practice for this module is not available yet; the [Daily Dojo hub](/daily/#cka-module-1.4) shows its status.

---

## Learning Outcomes

After this module, you will be able to:

- **Design** a base-and-overlay directory structure that keeps shared Kubernetes manifests reusable while allowing environment-specific changes.
- **Apply** Kustomize transformations for namespaces, names, labels, images, ConfigMaps, Secrets, and patches without editing the base resources.
- **Debug** rendered Kustomize output before applying it to a cluster, using `kubectl kustomize`, `kubectl diff -k`, and dry-run validation.
- **Evaluate** when Kustomize is the right tool compared with Helm, plain `kubectl apply`, or a GitOps controller.
- **Repair** common overlay failures such as bad relative paths, patch target mismatches, selector label damage, generator hash surprises, and the deprecated fields that current Kustomize warns about.

---

## Why This Module Matters

Hypothetical scenario: A platform team inherits a Kubernetes repository with three nearly identical folders named `dev`, `staging`, and `prod`. Each folder contains a Deployment, Service, ConfigMap, and Ingress for the same application. During an incident, the team patches a missing readiness probe in production, then forgets to apply the same fix to staging. Two weeks later, staging passes a release candidate that production would have rejected. The outage was not caused by Kubernetes being unpredictable; it was caused by configuration drift that the repository design made easy.

Kustomize solves that exact class of problem by separating what stays the same from what changes by environment. The shared application shape lives in a base. Each environment has an overlay that references the base and describes only the differences: namespace, image tag, replica count, labels, resource limits, or generated configuration. The learner still works with normal Kubernetes YAML, but the final manifest is assembled by a deterministic renderer before `kubectl` sends anything to the API server.

For the CKA, Kustomize matters because it is built into `kubectl` and appears in practical tasks where speed and correctness both matter. You may be asked to apply a provided overlay, fix a broken `kustomization.yaml`, preview rendered output, or patch a Deployment without modifying the base. Outside the exam, the same skills show up in GitOps repositories, promotion workflows, and multi-environment application delivery.

> **The Transparent Film Analogy**
>
> Think of Kustomize like transparent film overlays on a projector. The base slide contains the stable application: Deployment, Service, labels, probes, and container ports. The production film adds five replicas and stronger resource limits. The development film adds a different namespace and a cheaper image tag. Each film changes what the audience sees, but the original slide remains intact and reusable.

---

## Part 1: The Mental Model

Kustomize is not a package manager and it is not a template engine. [It is a manifest renderer that reads Kubernetes resources, runs generators, applies patches and transformations, and prints the final YAML.](https://kubernetes.io/docs/tasks/manage-kubernetes-objects/kustomization/) That distinction matters because Kustomize does not install release history, manage chart dependencies, or remember a previous deployment. It produces manifests; `kubectl apply -k` then applies those manifests.

**Lesson advice.** The first habit to build is previewing the rendered output before you apply it. The command `kubectl kustomize <directory>` prints the YAML that Kustomize would generate. The command `kubectl apply -k <directory>` renders and applies that same output. **Lesson advice.** In the exam and in real clusters, previewing first catches broken paths, incorrect names, unwanted selector changes, and surprising generated names before they become API objects.

The mental model becomes easier if you separate three moments in time. First, you have source files in Git, which may include a base, one or more overlays, patches, and generator inputs. Second, Kustomize renders those files into a single stream of ordinary Kubernetes YAML. Third, `kubectl apply` compares that rendered YAML with cluster state and submits create or update requests to the API server. **Lesson advice.** Most confusing Kustomize bugs happen because a learner skips the middle moment and assumes the files on disk are the same thing as the objects Kubernetes will receive.

That middle moment is also where Kustomize earns its place in a CKA workflow. You do not need a cluster to answer many questions about a broken overlay, because the renderer can prove whether paths, names, patches, and generated references line up. **Lesson advice.** When a task is under time pressure, this matters more than it first appears. A failed apply can leave you reading server errors, admission messages, and partial object state, while a failed render usually points back to a specific local directory or file that you can repair directly.

```text
┌────────────────────────────────────────────────────────────────┐
│                     Kustomize Rendering Flow                    │
│                                                                │
│   base/                              overlays/prod/             │
│   ┌──────────────────────┐          ┌────────────────────────┐  │
│   │ deployment.yaml       │          │ kustomization.yaml      │  │
│   │ service.yaml          │          │ patch-replicas.yaml     │  │
│   │ kustomization.yaml    │          │ patch-resources.yaml    │  │
│   └──────────┬───────────┘          └───────────┬────────────┘  │
│              │                                  │               │
│              └──────────────┬───────────────────┘               │
│                             ▼                                   │
│                    ┌─────────────────┐                          │
│                    │ Kustomize build │                          │
│                    │ render only     │                          │
│                    └────────┬────────┘                          │
│                             ▼                                   │
│                  final Kubernetes YAML                          │
│                             │                                   │
│                 kubectl apply sends this                        │
│                             ▼                                   │
│                    Kubernetes API server                        │
└────────────────────────────────────────────────────────────────┘
```

**Lesson advice.** The base should be boring. It should define the objects that every environment needs, with safe defaults and names that make sense before environment-specific prefixes are added. **Lesson advice.** The overlay should be small and opinionated. It says, "for this environment, use this namespace, this image tag, these resource limits, and these generated configuration values."

**Lesson advice.** A useful review question is whether a future teammate could read the base without knowing which environment will use it. If the answer is yes, the base is probably doing its job. If the base mentions production-only replica counts, development-only debug flags, or a staging-only namespace, then the repository is starting to hide environment decisions in the shared layer. Kustomize does not stop you from making that design mistake, **Lesson advice.** so the discipline has to come from how you divide the files.

| Term | What it means | Practical test |
|------|---------------|----------------|
| **Base** | A directory containing reusable Kubernetes resources and a `kustomization.yaml` that lists them. | **Lesson advice.** Could another environment reuse this without copying files? |
| **Overlay** | A directory with its own `kustomization.yaml` that references a base and adds environment-specific changes. | **Lesson advice.** Does this contain only what differs for one environment? |
| **Patch** | A partial YAML document or JSON patch that modifies a matching resource in the rendered set. | **Lesson advice.** Does the target match the resource kind and its name as it arrives from the base? |
| **Transformer** | A Kustomize feature that changes many resources, such as names, namespaces, labels, annotations, or images. | **Lesson advice.** Would it apply consistently across all included resources? |
| **Generator** | A feature that creates ConfigMaps or Secrets from literals, files, or environment files. | **Lesson advice.** Does the generated object name change when content changes? |
| **Rendered output** | The final YAML produced by Kustomize before it is applied to Kubernetes. | **Lesson advice.** Did you inspect this before changing the cluster? |

**Pause and predict:** Before reviewing the base manifests, consider what belongs in a shared base versus an environment overlay. The opening scenario's missing readiness probe has to reach every environment, and production also needs `replicas: 10`. Where does each change belong?

<details>
<summary>Check your prediction</summary>

**Lesson advice.** The readiness probe belongs in the shared base, because every environment needs the same check. A production replica count such as `replicas: 10` belongs in an environment overlay rather than the shared base. **Lesson advice.** The base should define only generic workload structures that all targets share safely, leaving environment-specific scale, resource boundaries, and capacity tuning to individual overlays.

</details>

---

## Part 2: Build a Clean Base

A base directory starts with normal Kubernetes manifests. There is no special syntax inside the Deployment or Service just because Kustomize will render them. **Lesson advice.** This is one reason Kustomize works well for teams that already know Kubernetes YAML: the base remains readable by standard Kubernetes tooling, code review, and documentation.

The base also needs a kustomization file. This file is the local build recipe. It tells Kustomize which resources belong in this unit and which transformations or generators should run. [The directory you pass to `kubectl kustomize` or `kubectl apply -k` must contain one.](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_kustomize/) Kustomize accepts exactly one of three names, `kustomization.yaml`, `kustomization.yml`, or `Kustomization`: with none it fails with an error that says `unable to find one of` and lists those names, and with two it refuses to guess (`Found multiple kustomization files`).

A common convention in interactive shells is to shorten `kubectl`, but **Lesson advice.** that habit is risky in training material and copied scripts because aliases often do not expand in non-interactive execution. The CKA environment may also start from a clean shell, so this module's examples use the full `kubectl` command; the exercise's `kzlab` function (Setup) is `kubectl` pinned to the lab cluster. **Lesson advice.** Before you begin a timed task, a safer readiness check is to confirm that the real binary is available and that its client version prints as expected.

```bash
kubectl version --client
```

On a `kubectl` `v1.37.0` client this prints two lines, `Client Version: v1.37.0` and `Kustomize Version: v5.8.1`. **Lesson advice.** The second line matters more than it looks. `kubectl kustomize` and `kubectl apply -k` run the Kustomize library compiled into your client, not anything installed on the cluster, so the client decides which Kustomize fields, warnings, and flags you get. Part 7 keeps a dated snapshot of which client carries which Kustomize.

The following base defines a small web application. **Lesson advice.** It deliberately keeps the namespace out of the base because namespaces usually differ by environment. It also uses stable labels for selectors and pod matching. Later sections will explain why **Lesson advice.** changing selector labels casually is one of the easiest ways to break an otherwise valid overlay.

```bash
mkdir -p webapp/base
```

```yaml
# webapp/base/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: webapp
  labels:
    app.kubernetes.io/name: webapp
    app.kubernetes.io/component: frontend
spec:
  replicas: 1
  selector:
    matchLabels:
      app.kubernetes.io/name: webapp
      app.kubernetes.io/component: frontend
  template:
    metadata:
      labels:
        app.kubernetes.io/name: webapp
        app.kubernetes.io/component: frontend
    spec:
      containers:
        - name: webapp
          image: nginx:1.25
          ports:
            - containerPort: 80
          resources:
            requests:
              memory: "64Mi"
              cpu: "100m"
```

```yaml
# webapp/base/service.yaml
apiVersion: v1
kind: Service
metadata:
  name: webapp
  labels:
    app.kubernetes.io/name: webapp
spec:
  selector:
    app.kubernetes.io/name: webapp
    app.kubernetes.io/component: frontend
  ports:
    - name: http
      port: 80
      targetPort: 80
```

```yaml
# webapp/base/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

resources:
  - deployment.yaml
  - service.yaml
```

**Lesson advice.** Preview the base before creating overlays. This step teaches you to treat Kustomize as a renderer first and an apply mechanism second. If the rendered base is invalid, every overlay that references it inherits the problem.

```bash
kubectl kustomize webapp/base/
```

You should see a Deployment and a Service. Nothing has been applied to the cluster yet. The command is safe because it only prints YAML. **Lesson advice.** If you want Kubernetes client-side validation without changing the cluster, pipe the rendered output to a dry-run apply.

```bash
kubectl kustomize webapp/base/ | kubectl apply --dry-run=client -f -
```

The base is intentionally minimal, but it is not a stub. It contains the API resources that define the workload shape. The overlay will decide the environment, image version, replica count, and operational policy. **Lesson advice.** That separation is what prevents environment drift from becoming a maintenance habit.

Notice that the base Deployment and Service use the same stable label pair for the selector relationship. This is deliberate because selector labels are part of the contract between objects, not merely decorative metadata. A Service that selects pods by `app.kubernetes.io/name` and `app.kubernetes.io/component` must continue to find pods after the overlay renders. When you later add environment labels, prefixes, and image changes, **Lesson advice.** you should verify that those changes do not accidentally change the meaning of the selector contract.

**Lesson advice.** There is also a practical exam reason to keep the base small and conventional. If the base is valid Kubernetes YAML, you can reason about it with the same habits you already use for Deployments and Services. You can inspect `spec.selector.matchLabels`, compare it with the pod template labels, and check the container image without learning a second syntax. Kustomize adds composition around those objects; it does not replace the need to understand the objects themselves.

---

## Part 3: Add Overlays Without Copying the Base

An overlay references the base by relative path. If the overlay is in `webapp/overlays/dev/`, then `../../base` means "go up from `dev` to `overlays`, go up from `overlays` to `webapp`, then enter `base`." **Lesson advice.** Most beginner Kustomize failures are not YAML syntax failures; they are path failures caused by counting directory levels incorrectly.

The development overlay below adds a namespace, a name prefix, and an environment label. The prefix prevents name collisions when multiple rendered variants share a cluster. The namespace keeps objects in the correct administrative boundary. The label makes it easy to query, filter, and operate on all resources for the development environment.

```bash
mkdir -p webapp/overlays/dev webapp/overlays/prod
```

```yaml
# webapp/overlays/dev/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

resources:
  - ../../base

namePrefix: dev-
namespace: development

labels:
  - pairs:
      environment: dev
      app.kubernetes.io/managed-by: kustomize
    includeSelectors: false
    includeTemplates: true
```

**Lesson advice.** The `labels` field is safer here than a selector-changing label strategy. [With neither switch set, Kustomize adds the pairs only to each object's own `metadata.labels`, and the two switches decide exactly where else the labels land.](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/api/internal/target/kusttarget_configplugin.go) `includeTemplates: true` also adds them to pod templates such as a Deployment's `spec.template.metadata.labels`, so the running Pods carry `environment: dev` and `kubectl get pods -l environment=dev` finds them, while selectors stay untouched. `includeSelectors: true` adds them to selectors as well as templates, which narrows what Services and Deployments select. **Lesson advice.** For a new workload that may work. For an existing workload it changes the Deployment selector, which the API server rejects.

The important phrase in that paragraph is "for an existing workload." Kubernetes allows many fields to change over time, but [in `apps/v1` a Deployment's `.spec.selector` is immutable after creation](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/): the selector is identity, not decoration. If a label transformer changes selectors after the Deployment already exists, the API server rejects the update because the controller would no longer own the same pod set. Even if an object is new and the apply succeeds, selector changes can still surprise operators because the Service and Deployment may stop agreeing about which pods are part of the application.

**Pause and predict:** When Kustomize renders an overlay configured with `namePrefix: dev-` targeting a base with a Service named `webapp`, will the resulting Service be named `webapp`, `dev-webapp`, or `webapp-dev`?

<details>
<summary>Check your prediction</summary>

The rendered Service will be named `dev-webapp`. The transformer prepends prefix strings directly to `metadata.name` across all managed resources in the compilation unit.

</details>

```bash
kubectl kustomize webapp/overlays/dev/
```

**Lesson advice.** A production overlay usually needs stronger differences. It may change replicas, image tags, resource limits, generated configuration, or annotations used by policy and observability tools. **Lesson advice.** The key is that the overlay still avoids copying the entire Deployment. It expresses only the production-specific decisions.

**Lesson advice.** Production is the environment where overlay discipline pays off most clearly. You want production to be different where operations require it, but you do not want production to become a fork of the application definition. Five replicas, stronger resource limits, a production namespace, and a hardened image tag are legitimate production decisions. Copying the whole Deployment just to express those decisions creates a second source of truth, and that second source will eventually miss a shared fix unless review culture is unusually strict.

```yaml
# webapp/overlays/prod/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

resources:
  - ../../base

namePrefix: prod-
namespace: production

labels:
  - pairs:
      environment: production
      app.kubernetes.io/managed-by: kustomize
    includeSelectors: false
    includeTemplates: true

images:
  - name: nginx
    newTag: "1.25-alpine"

patches:
  - path: patch-replicas.yaml
  - path: patch-resources.yaml
```

```yaml
# webapp/overlays/prod/patch-replicas.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: webapp
spec:
  replicas: 5
```

```yaml
# webapp/overlays/prod/patch-resources.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: webapp
spec:
  template:
    spec:
      containers:
        - name: webapp
          resources:
            requests:
              memory: "256Mi"
              cpu: "250m"
            limits:
              memory: "512Mi"
              cpu: "500m"
```

Notice the patch target name: `webapp`, not `prod-webapp`. [Inside one kustomization, Kustomize runs `patches` before `namespace`, `namePrefix`, and `nameSuffix`](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/api/internal/target/kusttarget_configplugin.go), so a patch names the resource as it arrives from `resources`: `Deployment/webapp`, with no namespace. This surprises learners because the final object name includes the prefix, but the patch still describes the resource before this overlay renames it. For the same reason, **Lesson advice.** do not copy the overlay's `namespace: production` into a patch's `metadata`. At patch time the resource has no namespace yet, so the patch would match nothing and the build would stop with `no resource matches strategic merge patch`.

**Lesson advice.** Preview production and inspect the output carefully. The final Deployment name should include the prefix, the namespace should be production, the image tag should be changed, and the replica count should be five. If any of those are missing, fix the render before applying to a cluster.

```bash
kubectl kustomize webapp/overlays/prod/
```

---

## Part 4: Transformers as Controlled Bulk Edits

Transformers are powerful because they apply a consistent change across many resources. They are also risky because a broad transformation can affect more fields than a beginner expects. **Lesson advice.** The right way to use them is to understand which fields they touch, preview output, and keep environment overlays narrow enough that review stays meaningful.

Think of a transformer as a controlled bulk edit with Kubernetes awareness. A text editor search-and-replace can change names in places where they are comments, examples, or unrelated strings. Kustomize transformers operate on structured resource fields and, for known reference relationships, update related fields together. That structure is useful, but it does not remove judgment. **Lesson advice.** You still need to decide whether a bulk edit is the clearest expression of intent or whether a targeted patch would be safer for a single object.

The name transformers are straightforward. `namePrefix` prepends text to resource names, while `nameSuffix` appends text. Kustomize also updates internal references when it understands the relationship, such as a Deployment referring to a generated ConfigMap. **Lesson advice.** This is one reason Kustomize is better than simple search-and-replace.

```yaml
# Example name transformation
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

resources:
  - ../../base

namePrefix: prod-
nameSuffix: -blue
```

```text
┌──────────────────────────┐
│ Base name                │
│ webapp                   │
└─────────────┬────────────┘
              │ namePrefix: prod-
              │ nameSuffix: -blue
              ▼
┌──────────────────────────┐
│ Rendered name            │
│ prod-webapp-blue         │
└──────────────────────────┘
```

The namespace transformer sets `metadata.namespace` on namespaced resources. [It does not make cluster-scoped resources namespaced.](https://kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/) A Namespace object, ClusterRole, ClusterRoleBinding, CustomResourceDefinition, and StorageClass are cluster-scoped, so the namespace transformer cannot turn them into namespaced objects. This is important when an overlay includes both application resources and cluster-level resources.

```yaml
# Example namespace transformation
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

resources:
  - ../../base

namespace: production
```

**Lesson advice.** The image transformer is the preferred way to change image tags when the image name already exists in the base. It avoids writing a patch against the nested container list, and it is easier to scan during review. [Each entry matches containers by the original image `name` and can set a new name or registry (`newName`), a new tag (`newTag`), or a pinned `digest`.](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/api/types/image.go)

```yaml
# Example image transformation
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

resources:
  - ../../base

images:
  - name: nginx
    newName: registry.example.com/platform/nginx
    newTag: "1.25-alpine"
```

Labels deserve special care. Older examples use `commonLabels`, which always adds its labels to selectors as well as to object metadata and pod templates. **Lesson advice.** That can be acceptable when creating a brand-new workload, but it is dangerous when updating a live Deployment because selector fields are immutable. [Current Kustomize deprecates `commonLabels` in favour of `labels`](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/api/types/kustomization.go): it still renders the old field but prints a warning, and Part 5 shows how to migrate it. **Lesson advice.** Use `labels` and decide explicitly whether templates and selectors are included.

```yaml
# Safer label transformation for environment metadata
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

resources:
  - ../../base

labels:
  - pairs:
      environment: production
      team: platform
    includeSelectors: false   # leave selectors alone
    includeTemplates: true    # also label the Pods
```

| Transformer | What it changes | Main risk | Safer habit |
|-------------|-----------------|-----------|-------------|
| `namePrefix` | Resource names and known references. | Patches written against prefixed names do not match. | **Lesson advice.** Patch the base name and preview final names. |
| `nameSuffix` | Resource names and known references. | Long names may exceed Kubernetes name length limits. | **Lesson advice.** Keep suffixes short and environment-oriented. |
| `namespace` | Namespaced resource metadata. | Cluster-scoped resources remain cluster-scoped. | **Lesson advice.** Preview mixed resource sets before applying. |
| `images` | Container image references matching the original image name. | A name mismatch leaves the image unchanged. | **Lesson advice.** Preview and search rendered output for `image:`. |
| `labels` | Object metadata only by default; also pod templates with `includeTemplates: true`; also selectors with `includeSelectors: true`. | Selector changes can break or be rejected. | **Lesson advice.** Leave `includeSelectors` false for operational labels; add `includeTemplates: true` when Pods need the label. |
| `commonAnnotations` | Object annotations, and the pod template annotations of workloads. | Changing a value changes every pod template, so every workload rolls; sensitive values become visible metadata. | **Lesson advice.** Keep secrets in Secret data, and change shared annotations deliberately. |

**Lesson advice.** A senior-level Kustomize review asks whether the transformer expresses intent better than a patch. If you are changing every resource in the overlay, a transformer is clearer. If you are changing one field on one object, a patch is often clearer. If you are changing behavior that Kubernetes treats as immutable, you need to plan a migration instead of assuming the renderer can force it through.

**Lesson advice.** The review should also ask whether the rendered output will be understandable to someone debugging the cluster later. A namespace transformer is easy to explain because every namespaced object lands in the environment namespace. An image transformer is easy to explain because the base image name maps to a specific tag or registry in that overlay. A broad label rule with selector inclusion is harder to explain because it can affect metadata, pod templates, and controller selectors at once. **Lesson advice.** When the effect is broad, the preview step becomes part of the design, not just a final check.

---

## Part 5: Patches and Why Names Matter

Patches are how overlays make targeted changes to resources from the base. The two practical patch styles you will see most often are strategic merge patches and JSON 6902 patches. Strategic merge patches look like partial Kubernetes objects. [JSON patches look like a list of operations against JSON paths.](https://www.rfc-editor.org/rfc/rfc6902) Both go in the same `patches` field, and Kustomize tells them apart by their content. Both are useful, but they solve different problems.

**Lesson advice.** The strongest reason to use a patch is that the change belongs to one object, not to the whole overlay. A replica count, readiness probe, resource limit, or pod security setting may be production-specific, but it does not necessarily need a transformer that touches every resource. Patches let you keep the base readable while expressing the operational difference near the environment that owns it. The trade-off is that patch identity must be exact: the kind, name, API version, and list merge keys have to match what Kustomize is rendering.

**Lesson advice.** Strategic merge is usually easier for Kubernetes-native objects such as Deployments. It understands merge keys for many Kubernetes lists. For example, containers merge by `name`, so a patch that mentions the `webapp` container modifies that container instead of replacing the entire container list. This is exactly why container names must be accurate.

```yaml
# webapp/overlays/prod/patch-probes.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: webapp
spec:
  template:
    spec:
      containers:
        - name: webapp
          readinessProbe:
            httpGet:
              path: /
              port: 80
            initialDelaySeconds: 5
            periodSeconds: 10
```

> **What would happen if:** Your production patch references a container named `app`, but the base Deployment's container is named `webapp`. Before you read on, decide whether you expect a render error, a new container, or a modified existing container.

[If the base container is named `webapp` and the patch uses `app`, the strategic merge patch adds a second container instead of modifying the existing one.](https://kubernetes.io/docs/tasks/manage-kubernetes-objects/update-api-object-kubectl-patch/) The render succeeds either way, and what happens at apply time depends on what the patch carried. A patch with only resource settings leaves the new `app` container without an image, which the API server rejects because every container needs one. A patch that also sets an image produces a valid Deployment with an unintended second container, which is worse because nothing fails. **Lesson advice.** This is why previewing the full output and reading the container list matters.

**Lesson advice.** JSON 6902 patches are better when you need exact operations, especially against scalar fields or lists where strategic merge behavior is not what you want. They are also useful when you want the patch to fail if a path is missing, because a `replace` operation expects the target path to exist. A JSON patch has no `metadata` of its own, so it always needs a `target`; without one the build fails with `must specify a target for JSON patch`.

```yaml
# webapp/overlays/prod/kustomization.yaml fragment
patches:
  - target:
      kind: Deployment
      name: webapp
    patch: |-
      - op: replace
        path: /spec/replicas
        value: 5
      - op: add
        path: /metadata/annotations/reviewed-by
        value: platform-team
```

Patch targeting can also use kind, name, namespace, group, version, and label selectors. **Lesson advice.** For exam work, target by kind and name unless the task clearly asks for label selection. **Lesson advice.** For repository work, target enough identity to make accidental matches unlikely.

```yaml
# Target one Deployment by kind and base name
patches:
  - path: patch-resources.yaml
    target:
      kind: Deployment
      name: webapp
```

```yaml
# Target all frontend Deployments by label
patches:
  - path: patch-frontend-memory.yaml
    target:
      kind: Deployment
      labelSelector: "app.kubernetes.io/component=frontend"
```

How a patch fails to match tells you where to look. [A strategic merge patch without a `target` must match exactly one resource by its own kind, API version, name, and namespace; when it matches none, the build stops](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/plugin/builtin/patchtransformer/PatchTransformer.go) with an error such as `no resource matches strategic merge patch "Deployment.v1.apps/prod-webapp.[noNs]"`. A patch with a `target` selector that selects nothing is not an error at all: the render succeeds and the change is simply missing. **Lesson advice.** So an error points at the patch file's own `metadata`, and a silent miss points at the `target`.

| Patch style | Best use | Example decision | Failure mode to check |
|-------------|----------|------------------|-----------------------|
| Strategic merge | Kubernetes-native objects where partial YAML is readable. | Add resources, probes, replicas, or pod security context. | Wrong list merge key creates a new list item. |
| JSON 6902 | Precise operations against exact paths. | Replace `/spec/replicas` or add a single annotation. | Wrong path fails or modifies an unintended path. |
| Patch without `target` | One resource, named in the patch's own `metadata`. | Patch only `Deployment/webapp`. | A prefixed or namespaced name fails the build: `no resource matches strategic merge patch`. |
| Patch with `target` | A resource or class of resources picked by a selector. | Patch all frontend Deployments. | A selector that matches nothing changes nothing, silently; one that matches too much changes too much. |

**Lesson advice.** The senior habit is to make patch intent obvious during review. A patch file named `patch.yaml` forces reviewers to open it before they know what risk it carries. A patch named `patch-resources.yaml` or `patch-readiness-probe.yaml` tells the reviewer what behavior should change and makes accidental scope creep easier to spot.

**Lesson advice.** Patch files should be small enough that a reviewer can answer two questions quickly. What resource is this patch supposed to match, and what behavior is it supposed to change? If a patch changes replicas, resources, probes, labels, and annotations at the same time, it is harder to detect an accidental selector mutation or a container-name mismatch. Splitting patches by intent is not ceremony; it is a way to make rendered-output review faster and more reliable when a repository grows beyond one application.

### Deprecated Fields You Will Still Meet

Old repositories, blog posts, and some practice tasks still use fields from earlier Kustomize releases. [Current Kustomize still reads them and prints one warning per field on standard error](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/api/types/kustomization.go), for example `# Warning: 'patchesStrategicMerge' is deprecated. Please use 'patches' instead. Run 'kustomize edit fix' to update your Kustomization automatically.` The render still succeeds. Only two of the old fields are simply renamed as Kustomize loads the file: `bases` entries are added to `resources` and `imageTags` entries to `images`. [The other four keep their own code paths, and `patchesJson6902` runs at a different point in the build than `patches` does.](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/api/internal/target/kusttarget_configplugin.go) **Lesson advice.** So recognise these fields when you read them, write the current ones yourself, and compare renders to prove each migration. The Kubernetes documentation's Kustomize feature list still lists several of them without a deprecation note, **Lesson advice.** so do not take their presence there as a recommendation.

| Deprecated field | Current field | What to keep in mind when migrating |
|------------------|---------------|-------------------------------------|
| `bases` | `resources` | List the base directories under `resources`; nothing else changes. |
| `commonLabels` | `labels` with `includeSelectors: true` | That is the exact equivalent, selectors and templates included. Leaving out `includeSelectors` removes the labels from selectors, which is also a selector change that a live Deployment rejects. |
| `patchesStrategicMerge` | `patches` with `path:` (or inline `patch:`) | Each file becomes one `patches` entry. Both fields run before `namespace` and `namePrefix`, so the patch files need no change. `edit fix` appends the moved entries after any existing `patches`, so their order relative to those patches can change; **Lesson advice.** compare renders. |
| `patchesJson6902` | `patches` with `target` plus `path` or `patch` | Not the same target. `patchesJson6902` runs after `namespace`, `namePrefix`, `nameSuffix`, `labels`, and `commonAnnotations`, while `patches` runs before them, so a target that names the prefixed or namespaced resource selects nothing after the move and the patch is silently skipped; a patch that touched labels or annotations also now runs before those transformers. **Lesson advice.** Retarget each entry to the resource as it arrives from `resources`, then compare renders. |
| `imageTags` | `images` | Same entries under the current name. |
| `vars` | `replacements` | A different mechanism; Kustomize marks the automatic conversion experimental. |

```yaml
# Deprecated: renders, with one warning each for bases, commonLabels and patchesStrategicMerge
bases:
  - ../../base
commonLabels:
  environment: prod
patchesStrategicMerge:
  - patch-replicas.yaml
```

```yaml
# Current fields with the same rendered output
resources:
  - ../../base
labels:
  - pairs:
      environment: prod
    includeSelectors: true
patches:
  - path: patch-replicas.yaml
```

[`kustomize edit fix` rewrites `patchesStrategicMerge`, `patchesJson6902`, and `commonLabels` in place, and `kustomize edit fix --vars` also attempts `vars`](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/kustomize/commands/edit/fix/fix.go); it re-renders afterwards and warns if the output changed, but it moves `patchesJson6902` entries without retargeting them, **Lesson advice.** so that warning is the one to read. [The standalone `kustomize` command registers `edit` (including `edit fix`), `create`, and `localize`](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/kustomize/commands/commands.go). [`kubectl kustomize` registers the build command alone](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/kustomize/kustomize.go), **Lesson advice.** so in the exam you migrate fields by hand and prove the result by rendering before and after: identical output means a faithful migration.

---

## Part 6: ConfigMap and Secret Generators

Generators create ConfigMaps and Secrets from files, literals, or environment files. They are useful because **Lesson advice.** configuration content often belongs near the overlay that owns it. A development overlay may set a verbose log level. A production overlay may set a stricter timeout. The generator keeps that environment-owned configuration close to the environment-owned kustomization.

Generators also make configuration changes visible in the same review as workload changes. If a production overlay changes a timeout file and a resource limit patch together, reviewers can reason about both effects before the manifest is applied. **Lesson advice.** Without a generator, teams often hand-create ConfigMaps in a separate folder or apply them manually, which weakens the link between the application version and the configuration it expects. Kustomize does not solve every configuration-management problem, but it gives you a clean way to keep ordinary ConfigMap and Secret inputs inside the overlay boundary.

The most important generator behavior is the hash suffix. [By default, Kustomize appends a 10-character hash of the generated object's name and data to its name](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/api/hasher/hasher.go), after every prefix and suffix, as the last step of the build. When the content changes, the generated name changes. If a Deployment references that generated object through Kustomize-managed name references, the Pod template changes too, which triggers a rollout.

[Where the keys come from depends on the source type.](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/api/types/kvpairsources.go) `literals` makes one key per `KEY=value` entry. `envs` reads a file with one `KEY=value` pair per line and makes one key per line. `files` makes one key per file, named after the file (or `key=path` to choose the name), whose value is the whole file. **Lesson advice.** Match the source to how the container reads it: a container that uses `envFrom` gets one environment variable per key, so feed it `literals` or `envs`; a `files` ConfigMap belongs in a volume mount for an application that reads a configuration file.

```bash
mkdir -p webapp/overlays/prod/config
```

```bash
cat > webapp/overlays/prod/config/app.env << 'EOF'
LOG_LEVEL=info
FEATURE_FLAGS=checkout-v2
REQUEST_TIMEOUT_SECONDS=10
EOF
```

```yaml
# webapp/overlays/prod/kustomization.yaml fragment
configMapGenerator:
  - name: webapp-config
    envs:
      - config/app.env
```

A Deployment can consume that generated ConfigMap by the logical name from the generator. [Kustomize rewrites the reference to the hashed rendered name.](https://kubernetes.io/docs/tasks/manage-kubernetes-objects/kustomization/) This is the useful part: you write the stable logical name, and Kustomize keeps the applied name content-addressed.

```yaml
# Example base Deployment fragment
envFrom:
  - configMapRef:
      name: webapp-config
```

```text
┌──────────────────────────────┐
│ Generator logical name       │
│ webapp-config                │
└─────────────┬────────────────┘
              │ content changes
              ▼
┌──────────────────────────────┐
│ Rendered ConfigMap name      │
│ webapp-config-<10-char hash> │
└─────────────┬────────────────┘
              │ Deployment reference rewritten
              ▼
┌──────────────────────────────┐
│ Pod template changes         │
│ rollout is triggered         │
└──────────────────────────────┘
```

When the base already generates `webapp-config`, as the base in the hands-on exercise does, an overlay entry with the same name must say how to combine the two. [The `behavior` field decides](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/api/resmap/reswrangler.go): `create`, the default, fails because the name already exists (`behavior must be merge or replace`); `merge` keeps the base's keys and lets the overlay's value win for any key both define; `replace` discards the base's data and keeps only the overlay's keys. `merge` and `replace` in turn fail when no object of that name exists yet.

Secrets can be generated the same way, but generating a Secret does not make secret handling secure by itself. If you commit plaintext password files to Git, Kustomize will faithfully create Secrets from leaked material. **Lesson advice.** For real environments, use sealed secrets, external secret operators, SOPS, or another secret management workflow. For the CKA, you only need to understand the Kustomize mechanics.

```yaml
# webapp/overlays/prod/kustomization.yaml fragment
secretGenerator:
  - name: webapp-db
    literals:
      - username=webapp
      - password=change-me-in-real-life
    type: Opaque
```

**Pause and predict:** If a team configures `disableNameSuffixHash: true` on a ConfigMap generator and subsequently alters the data payload, will existing Pods automatically restart when the updated manifest is applied?

<details>
<summary>Check your prediction</summary>

Existing Pods will not roll automatically when applied. Because the generated ConfigMap name remains static, the Deployment pod template specification is unchanged, leaving the controller with no trigger to initiate a rolling update.

</details>

Legacy software stacks occasionally mandate predictable configuration object names rather than generated hashed identifiers. Disabling hash generation accommodates those naming constraints but requires deliberate operational intervention whenever configuration values must take effect immediately.

```yaml
# Disabling the generator hash suffix
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

configMapGenerator:
  - name: webapp-config
    literals:
      - LOG_LEVEL=info

generatorOptions:
  disableNameSuffixHash: true
```

[The field name is `disableNameSuffixHash`, not `disableNameSuffix`.](https://kubernetes.io/docs/tasks/manage-kubernetes-objects/kustomization/) This detail matters in troubleshooting because examples from memory or outdated notes can lead to a kustomization that does not behave as expected. **Lesson advice.** When in doubt, render output and inspect the generated names instead of assuming the option worked. [`generatorOptions` applies to every generator in the kustomization, and a generator's own `options` block can set the same fields for that generator alone: `labels`, `annotations`, `disableNameSuffixHash`, and `immutable`.](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/api/types/generatoroptions.go)

**Lesson advice.** Hash suffixes are worth keeping unless you can name the system that truly requires stable generated object names. With the suffix enabled, a ConfigMap content change becomes a name change, and a rewritten pod template reference gives the Deployment controller a reason to create new Pods. With the suffix disabled, the object data can change while the pod template stays identical, and [ConfigMaps consumed as environment variables are not updated automatically and require a pod restart](https://kubernetes.io/docs/concepts/configuration/configmap/), so existing Pods keep the older values until something else restarts them. That difference is easy to miss if you only inspect the ConfigMap and forget to inspect the Deployment template.

---

## Part 7: Debugging Kustomize Like an Operator

Debugging Kustomize starts before you talk to the API server. If rendering fails, Kubernetes never sees the resources. If rendering succeeds but the output is wrong, Kubernetes may accept an object that behaves differently than you intended. **Lesson advice.** The safest workflow is render, inspect, validate, diff, then apply.

**Lesson advice.** This order is intentionally conservative because it separates local mistakes from cluster mistakes. A bad relative path, missing kustomization file, or unmatched patch target is a local composition problem. A rejected immutable selector, missing namespace, or failed admission policy is a cluster interaction problem. If you apply before rendering, these categories blur together and you spend time asking the API server questions that the local renderer could have answered faster.

```bash
kubectl kustomize webapp/overlays/prod/
```

**Lesson advice.** Use `grep` or `yq` if available to inspect a specific field quickly, but do not depend on them in the exam unless you know they exist. **Lesson advice.** Plain `kubectl kustomize` output is enough for most tasks. Search the rendered YAML for `name:`, `namespace:`, `image:`, `replicas:`, and any field the task specifically asked you to change.

```bash
kubectl kustomize webapp/overlays/prod/ | grep -E "name:|namespace:|image:|replicas:"
```

Dry-run validation catches API-level mistakes without creating resources. It is not a full server-side admission test when using client dry-run, but it catches many structural errors. **Lesson advice.** Server dry-run is stronger. The API server runs validation and admission without persisting anything, but it needs the target namespaces to exist and, for updates, compares against the live objects.

```bash
kubectl kustomize webapp/overlays/prod/ | kubectl apply --dry-run=client -f -
```

```bash
kubectl apply --dry-run=server -k webapp/overlays/prod/
```

[Diff shows what would change compared with the current cluster.](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_diff/) It exits with status 0 when there are no differences, 1 when it found differences, and more than 1 when `kubectl` or `diff` failed, so a script can tell "nothing to do" from "something will change". This is useful when a rendered overlay is valid but may update existing objects in surprising ways. In a GitOps workflow, the controller may perform the apply, but **Lesson advice.** the human still benefits from rendering and diffing locally during review.

```bash
kubectl diff -k webapp/overlays/prod/
```

**Lesson advice.** Apply only after the render matches the task. **Lesson advice.** In the CKA, create namespaces first if the overlay expects them and the task does not provide them. Kustomize setting `namespace: production` does not automatically create the Namespace object unless you include a Namespace resource.

```bash
kubectl create namespace production
kubectl apply -k webapp/overlays/prod/
kubectl get deploy,svc -n production
```

**Lesson advice.** A good troubleshooting sequence is intentionally repetitive. First, prove the path exists. Second, prove the base renders. Third, prove the overlay renders. Fourth, prove the rendered output contains the intended change. Fifth, apply or diff. This sequence prevents you from debugging the cluster when the problem is really a relative path in a local directory.

```text
┌──────────────────────────────┐
│ Kustomize troubleshooting    │
└───────────────┬──────────────┘
                ▼
┌──────────────────────────────┐
│ Does the overlay path exist? │
└───────────────┬──────────────┘
                ▼
┌──────────────────────────────┐
│ Does the base render alone?  │
└───────────────┬──────────────┘
                ▼
┌──────────────────────────────┐
│ Does the overlay render?     │
└───────────────┬──────────────┘
                ▼
┌──────────────────────────────┐
│ Is the intended field right? │
└───────────────┬──────────────┘
                ▼
┌──────────────────────────────┐
│ dry-run, diff, then apply    │
└──────────────────────────────┘
```

When an overlay fails with a resource accumulation error, **Lesson advice.** read the path in the error message literally. It usually tells you which file or directory Kustomize tried to load. When a patch fails with `no resource matches strategic merge patch`, compare the patch's kind, name, and namespace with the resource as it arrives from `resources`. When a patch appears to do nothing, check its `target` selector and the container names. When a generated ConfigMap does not roll pods, inspect whether the Deployment reference was rewritten and whether hash suffixing was disabled.

**Lesson advice.** For CKA practice, build a habit of writing down the intended field before you run the command. If the task says production should have five replicas, ask where that number should appear in the rendered Deployment and then verify exactly that field. If the task says the production image should use a specific tag, search for `image:` in the rendered output and confirm that the tag changed in the container you intended. This small pause turns Kustomize debugging from "look at a wall of YAML" into "prove or disprove one expectation at a time."

### Where kubectl and the Standalone Binary Differ

[`kubectl kustomize DIR` is the standalone `kustomize build DIR` command compiled into `kubectl`, with the same build flags.](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/kustomize/kustomize.go) [`kubectl apply -k`, `diff -k`, `delete -k`, and `get -k` run the same library with fixed default options and accept none of those flags.](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/cli-runtime/pkg/resource/kustomizevisitor.go) Three differences follow from that:

- **Load restrictions.** By default a kustomization may load files only from inside its own directory tree. Another kustomization directory such as `../../base` is fine, because each directory with a kustomization file is its own root, but a file reference that escapes the tree, such as `resources: [../../base/deployment.yaml]`, fails with `security; file '...' is not in or below '...'`. `kubectl kustomize --load-restrictor LoadRestrictionsNone DIR` lifts the restriction for one render; `kubectl apply -k` cannot. **Lesson advice.** Prefer referencing the base directory or moving the file under the kustomization.
- **Helm charts.** A `helmCharts` entry inflates a chart by running the `helm` binary, so it needs `kubectl kustomize --enable-helm DIR`, plus `--helm-command` when `helm` is not on your `PATH`. Without the flag, and always under `kubectl apply -k`, the build fails with `must specify --enable-helm`. To apply such an overlay, pipe the render: `kubectl kustomize --enable-helm DIR | kubectl apply -f -`.
- **Editing commands.** The standalone binary also has `kustomize edit` (including `edit fix`), `kustomize create`, and `kustomize localize`. `kubectl` has none of them, **Lesson advice.** so in the exam you write `kustomization.yaml` by hand.

Deprecation warnings appear on standard error in both, so piping a render into `kubectl apply -f -` still shows them on your terminal.

> **Kustomize in `kubectl`: snapshot as of 2026-11.** This changes with each `kubectl` minor release; **Lesson advice.** run `kubectl version --client` before relying on it. The Kubernetes 1.36 changelog records the move to v5.8.1, and the 1.37 changelog records no Kustomize change. <!-- exam-version-literal: example 1.36 1.37 -->

| `kubectl` client | Embedded Kustomize | Notable for this module |
|------------------|--------------------|-------------------------|
| `v1.37.0` | `v5.8.1` | The behaviour this lesson teaches. |
| `v1.36.0` | `v5.8.1` | Same Kustomize as `v1.37.0`. |
| `v1.35.0` | `v5.7.1` | Older Kustomize; **Lesson advice.** check its release notes before relying on the Helm details below. |

Kustomize v5.8.0 (November 2025) made the `namespace` field propagate into `helmCharts` and let `replacements` edit values inside embedded YAML or JSON; v5.8.1 (February 2026) fixed a namespace-propagation regression in v5.8.0 and added support for Helm v4 alongside Helm v3.

---

## Part 8: Kustomize vs Helm vs Plain Manifests

Kustomize, Helm, and plain manifests can all deploy Kubernetes objects, but they optimize for different situations. **Lesson advice.** Plain manifests are easiest when there is only one environment and little variation. **Lesson advice.** Kustomize is strongest when you own the manifests and need environment overlays without templates. [Helm is strongest when you want packaging, values files, dependencies, and release history.](https://helm.sh/docs/topics/charts/)

The comparison is not about which tool is more professional. It is about where the variation lives and who owns the source material. If you own a Deployment and need three environment variants, Kustomize lets you keep ordinary Kubernetes YAML while expressing differences without copying the whole object. If you consume a third-party application that already ships as a chart, **Lesson advice.** Helm may give you a better supported interface than editing rendered YAML directly. If you need one temporary debug Pod, **Lesson advice.** plain manifests are simpler than building a directory hierarchy around it.

**Lesson advice.** Another useful way to decide is to ask who should be able to review the change. Kustomize overlays are friendly to Kubernetes reviewers because the final intent remains close to standard manifests: a Deployment patch still looks like part of a Deployment, and an image transformer still names an image. Helm values can be cleaner for packaged software, but the relationship between a value and the rendered object may require chart knowledge. Plain manifests are the easiest to read for one-off work, but they provide no built-in answer when the same object needs controlled differences across environments.

The wrong decision often shows up as friction during change. **Lesson advice.** If every environment folder contains copied YAML, plain manifests have exceeded their useful size. If a Kustomize repository starts simulating conditionals, loops, and reusable functions, the team may be trying to use Kustomize as a template language. If a Helm chart has only one Deployment and three values, Helm may be more machinery than the task needs.

| Aspect | Plain manifests | Kustomize | Helm |
|--------|-----------------|-----------|------|
| Primary model | Apply YAML files directly. | Render bases plus overlays. | Render charts with templates and values. |
| Best fit | **Lesson advice.** Single environment or simple demos. | Owned manifests with controlled environment differences. | Packaged applications, dependencies, release lifecycle. |
| Template language | None. | None. | Go templates. |
| Built into `kubectl` | Yes, through normal apply. | Yes, through `kubectl apply -k` and `kubectl kustomize`. | No, separate Helm CLI. |
| Release history | No. | No. | Yes, Helm releases track revisions. |
| Drift control | **Lesson advice.** Manual unless paired with GitOps. | Strong repository structure, stronger with GitOps. | Stronger release model, stronger with GitOps. |
| Exam speed | **Lesson advice.** Fast for simple resources. | Fast for overlays and patch tasks. | Useful when chart tasks are explicit. |

**Lesson advice.** For the CKA, choose the tool the task asks for. If the task says apply a Kustomize configuration, use `kubectl apply -k`. If it asks you to preview a Kustomize directory, use `kubectl kustomize`. If it asks for a Helm release, use Helm. **Lesson advice.** Do not convert a Kustomize task into a Helm task because you prefer Helm; the grader expects a specific cluster outcome and sometimes a specific workflow. Kustomize's `helmCharts` field (Part 7) can render a chart inside an overlay, but it does so by running `helm template` (and `helm pull` for a remote chart): it creates no Helm release and keeps no release history.

In real teams, Kustomize often pairs with GitOps controllers such as Argo CD or Flux. The repository contains bases and overlays. [The controller watches an overlay path and applies the rendered output.](https://fluxcd.io/flux/components/kustomize/kustomizations/) Rollback then comes from Git history or controller sync behavior, not from Kustomize itself. That division is healthy: Kustomize renders configuration, while GitOps manages continuous reconciliation.

---

## Part 9: Worked Example - Fix a Broken Production Overlay

Exercise scenario: A team reports that `kubectl apply -k webapp/overlays/prod/` fails after a directory cleanup. The base still exists, but the overlay cannot find it. **Lesson advice.** Instead of editing randomly, debug the render path first.

Broken overlay:

```yaml
# webapp/overlays/prod/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

resources:
  - ../base

namePrefix: prod-
namespace: production
```

The overlay lives at `webapp/overlays/prod/`. From there, `../base` means `webapp/overlays/base`, which does not exist. Kustomize first tries the entry as a file, then as a directory, and its error says so: an `accumulating resources` error that quotes `accumulating resources from '../base'`. The correct path is `../../base`, because the overlay must go up to `overlays`, then up to `webapp`, then down into `base`.

Corrected overlay:

```yaml
# webapp/overlays/prod/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

resources:
  - ../../base

namePrefix: prod-
namespace: production
```

Now render before applying:

```bash
kubectl kustomize webapp/overlays/prod/
```

Suppose the render succeeds, but the production task also requires five replicas and the rendered Deployment still has one. **Lesson advice.** Add a patch with the base resource name, not the prefixed final name.

```yaml
# webapp/overlays/prod/patch-replicas.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: webapp
spec:
  replicas: 5
```

```yaml
# webapp/overlays/prod/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

resources:
  - ../../base

namePrefix: prod-
namespace: production

patches:
  - path: patch-replicas.yaml
```

Finally, render and check the exact field:

```bash
kubectl kustomize webapp/overlays/prod/ | grep -A 8 "kind: Deployment"
```

This example is small, but it models the senior workflow. You corrected the path, verified the render, added the smallest patch that expressed the production difference, and verified the rendered field before applying. **Lesson advice.** The important skill is not memorizing this exact file layout; it is following a repeatable reasoning path when Kustomize output surprises you.

That reasoning path scales beyond the example because it keeps the question narrow at each step. A broken path is repaired in the overlay recipe, not in the Deployment. A missing replica change is repaired in the patch target, not by copying the full base into production. A confusing final name is explained by the order of Kustomize transformations, not by guessing that Kubernetes renamed the object after apply. **Lesson advice.** When you can name the layer that owns the symptom, Kustomize stops feeling like magic and starts behaving like a deterministic build step.

---

## Did You Know?

- **[Kustomize has been built into `kubectl` since Kubernetes v1.14](https://kubernetes.io/docs/tasks/manage-kubernetes-objects/kustomization/)**: That makes it practical in exam environments because you can use `kubectl kustomize` and `kubectl apply -k` without installing a separate binary, and `kubectl version --client` names the Kustomize version your client carries. <!-- exam-version-literal: historical 1.14 -->
- **GitOps tools commonly understand Kustomize paths directly**: [Argo CD](https://argo-cd.readthedocs.io/en/stable/user-guide/kustomize/) and Flux can watch an overlay directory, render it, and continuously reconcile the resulting resources to a cluster.
- **Generated ConfigMap and Secret names are content-sensitive by default**: The 10-character hash covers the generated object's name and data, not its labels or annotations, so editing a value renames the object and rolls the Pods that reference it, while relabelling it does neither.
- **[Kustomize can inflate Helm charts](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_kustomize/)**: `kubectl kustomize --enable-helm` renders charts listed under `helmCharts` by running your local `helm` binary and then applies the overlay's transformations to the result. **Lesson advice.** This adds a second tool to every render and should be justified by a real need; [`kubectl apply -k` never inflates charts](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/cli-runtime/pkg/resource/kustomizevisitor.go).

---

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|--------------|---------------|
| Referencing the base with the wrong relative path | Kustomize fails before Kubernetes sees any resource, with an `accumulating resources` error that names the path. | **Lesson advice.** Count from the overlay directory and verify with `kubectl kustomize <overlay>`. |
| Forgetting a kustomization file in the base or overlay | A directory full of YAML is not automatically a Kustomize unit; Kustomize reports `unable to find one of` the three accepted file names. | **Lesson advice.** Add `apiVersion`, `kind: Kustomization`, and a `resources` list to each Kustomize directory. |
| Writing patches against rendered prefixed names | Kustomize runs an overlay's patches before its `namePrefix`, so a patch without `target` fails with `no resource matches strategic merge patch`, and a `target` with the prefixed name silently matches nothing. | **Lesson advice.** Use `metadata.name` from the base, then verify the final prefixed name in rendered output. |
| Using broad label transformations that mutate selectors | Deployment selectors are immutable after creation, and Services may stop selecting the intended pods. | **Lesson advice.** Prefer `labels` with `includeSelectors: false`, plus `includeTemplates: true` when Pods need the label. |
| Keeping deprecated fields such as `commonLabels` or `patchesStrategicMerge` | Old examples still render, with only a warning on standard error, so the habit survives. | **Lesson advice.** Write `labels` and `patches`; migrate `commonLabels` to `labels` with `includeSelectors: true` when live selectors already carry the label, retarget moved `patchesJson6902` entries to the name and namespace the resource has as it arrives from `resources`, and compare renders before and after. |
| Feeding `envFrom` from a `files` generator | `files` makes one key per file holding the whole file, so the container gets no variable per setting. | **Lesson advice.** Use `envs` or `literals` for environment variables; mount a `files` ConfigMap as a volume. |
| Disabling generator hash suffixes without understanding the rollout impact | Pods may keep running with old configuration because the referenced object name does not change. | **Lesson advice.** Keep hash suffixes enabled unless a legacy integration requires stable names, then plan restarts separately. |
| Expecting `kubectl apply -k` to inflate `helmCharts` or load files outside the directory | `apply -k` uses fixed defaults: Helm disabled and the load restriction on. | **Lesson advice.** Render with `kubectl kustomize --enable-helm` (or `--load-restrictor LoadRestrictionsNone`) and pipe the result to `kubectl apply -f -`. |
| Applying before rendering | Valid YAML can still be the wrong YAML, and apply makes mistakes live. | **Lesson advice.** Run `kubectl kustomize`, then dry-run or diff before `kubectl apply -k`. |
| Treating Kustomize like Helm | Kustomize has no release history, rollback command, chart dependencies, or templating language. | **Lesson advice.** Use Git history or GitOps for rollback, and choose Helm when package management is the requirement. |
| Copying base manifests into every overlay | Shared changes drift across environments, recreating the problem Kustomize is meant to solve. | **Lesson advice.** Keep the base as the source of shared resources and put only differences in overlays. |

---

## Quiz

**Lesson advice.** Use these questions as reasoning drills rather than recall checks. In each one, identify the layer that owns the problem before choosing a command: source files, Kustomize rendering, Kubernetes validation, or live cluster state. That habit matches how real troubleshooting works because a single failed deployment can involve more than one layer. The best answer is rarely "rerun apply"; it is usually "prove which layer is wrong, repair the smallest thing, and preview again."

1. **Your team deploys the same API to development, staging, and production. A developer copied the Deployment into all three environment folders and changed the replica count in each copy. A security context fix was later applied only to production. How would you redesign the repository with Kustomize, and why does that reduce risk?**

   <details>
   <summary>Answer</summary>

   **Lesson advice.** Create a shared `base/` directory containing the Deployment, Service, and any common configuration. Then create `overlays/dev/`, `overlays/staging/`, and `overlays/prod/`, each with its own `kustomization.yaml` referencing `../../base`. Put environment-specific changes such as namespace, name prefix, image tag, replica count, and resource limits in overlays. This reduces risk because the security context fix is made once in the base and inherited by every environment. The overlays still express real differences, but they no longer duplicate the whole workload definition.

   </details>

2. **During a CKA task, `kubectl apply -k webapp/overlays/staging/` fails with an `accumulating resources` error that quotes `../base`. The base directory is `webapp/base`, and the overlay is `webapp/overlays/staging`. What should you check and change before trying to apply again?**

   <details>
   <summary>Answer</summary>

   **Lesson advice.** Check the relative path from the overlay directory, not from your current shell directory. From `webapp/overlays/staging`, the path `../base` points to `webapp/overlays/base`, which is wrong. The correct path is usually `../../base`. Change the overlay's `resources` entry to `../../base`, then run `kubectl kustomize webapp/overlays/staging/` to verify rendering before applying.

   </details>

3. **A production overlay uses `namePrefix: prod-` and lists `patch-replicas.yaml` under `patches` with `target: {kind: Deployment, name: prod-webapp}`. The render succeeds, but the Deployment still has one replica. Why, what would have happened without the `target`, and what is the fix?**

   <details>
   <summary>Answer</summary>

   An overlay's patches run before its `namePrefix`, so at patch time the Deployment is still named `webapp`. A `target` selector that matches nothing is not an error, so the render succeeds and the patch is silently skipped. Without the `target`, Kustomize would match the patch by its own `metadata.name`; if that also said `prod-webapp`, the build would fail with `no resource matches strategic merge patch`. **Lesson advice.** Fix the selector to `name: webapp` (or drop the `target` and keep `metadata.name: webapp` in the patch file), render with `kubectl kustomize`, and confirm that `spec.replicas` changed in the final output.

   </details>

4. **A team adds `commonLabels: { environment: prod }` to an overlay for an existing Deployment. Rendering prints a warning, and the apply fails because the Deployment selector is immutable. What happened, and how should the team add environment labels more safely?**

   <details>
   <summary>Answer</summary>

   `commonLabels` always adds its labels to selectors as well as metadata and pod templates, so the rendered Deployment carries a new `spec.selector`, and Kubernetes rejects selector changes on an existing `apps/v1` Deployment. The warning was Kustomize saying that `commonLabels` is deprecated in favour of `labels`. **Lesson advice.** Use `labels` with `includeSelectors: false` for operational metadata, and add `includeTemplates: true` if the Pods should carry the label too. Then render the output and verify that metadata and pod template labels changed while the selectors stayed exactly as they are in the cluster.

   </details>

5. **Your application reads settings from a ConfigMap generated by Kustomize. After changing the config file and reapplying the overlay, you expect a rollout, but the Deployment does not restart. What two Kustomize-related details would you inspect first?**

   <details>
   <summary>Answer</summary>

   **Lesson advice.** First, inspect whether generator hash suffixing is enabled. If `generatorOptions.disableNameSuffixHash: true` is set, or the generator's own `options` sets it, the ConfigMap name stays stable and does not change the Pod template. Second, inspect whether the Deployment reference is managed in a way Kustomize can rewrite to the generated name. Render the overlay and compare the generated ConfigMap name with the name referenced by the Deployment. If the reference does not change, Kubernetes has no reason to roll the Pods.

   </details>

6. **A teammate wants to use Kustomize for a third-party monitoring stack that already has a maintained Helm chart with dependencies and release notes. They also want rollback history. How would you evaluate that choice?**

   <details>
   <summary>Answer</summary>

   **Lesson advice.** Kustomize is strongest when the team owns the manifests and needs environment overlays. A third-party monitoring stack with chart dependencies and expected rollback history is often a better fit for Helm. Helm provides chart packaging, values, dependencies, and release revisions. Kustomize could still customize the chart's rendered output in an advanced workflow, for example through `helmCharts` and `kubectl kustomize --enable-helm`, but that creates no Helm release and adds complexity. The recommendation should be based on the operational requirement: if package management and release history are central, Helm is likely the better primary tool.

   </details>

7. **You render a production overlay and notice two containers in the Deployment: `webapp` and `app`. The base originally had only `webapp`. Your patch named the container `app` and set both an image and resource limits. What likely caused the second container, what happens if you apply it, and how do you repair it?**

   <details>
   <summary>Answer</summary>

   The strategic merge patch used the wrong container name. Strategic merge uses `name` as the merge key for the container list, so a patch entry named `app` does not modify the existing `webapp` container; it adds a new container entry. Because the patch also set an image, the new container is valid and the API server accepts the Deployment. The cluster then runs an extra container, and nothing failed at apply time. **Lesson advice.** Read the rendered container list before you apply. **Lesson advice.** Repair the patch by changing the container name to `webapp`, render the overlay again, and verify that there is one container with the expected image and resource requests and limits.

   </details>

8. **An overlay lists a chart under `helmCharts`. `kubectl kustomize --enable-helm overlays/prod` renders it, but `kubectl apply -k overlays/prod` fails with `must specify --enable-helm`. Why, and how do you apply the overlay?**

   <details>
   <summary>Answer</summary>

   `kubectl kustomize` accepts the standalone build flags, including `--enable-helm`, but `kubectl apply -k` runs Kustomize with fixed defaults in which Helm chart inflation is disabled, and it has no flag to turn it on. Render with Helm enabled and pipe the result into apply: `kubectl kustomize --enable-helm overlays/prod | kubectl apply -f -`. **Lesson advice.** Preview the render first, as always, and remember that this creates ordinary objects, not a Helm release.

   </details>

---

## Hands-On Exercise

**Task**: The platform on-call reports that development and production were maintained as full copies of the same web application, and production is still on the old image tag. Build one shared base and two overlays, preview every render, apply only after a dry run, then repair a deprecated field and a broken base path without storing the changes those mistakes would make.

**Lesson advice.** This exercise follows the same progression you should use in the exam: create the base, add a simple overlay, add a production overlay, render before applying, validate with dry-run and diff, apply only after the output is correct, and then clean up. It runs in a disposable kind cluster that the Setup block creates for this run only, and it never touches another cluster or your usual kubeconfig.

The expected results below were checked with the lab proof on kind for the Kubernetes 1.37 version that proof pins: **Lesson advice.** record what your cluster actually shows, and when it differs, treat the difference as the thing to explain. <!-- exam-version-literal: example 1.37 -->

The exercise intentionally repeats render commands more often than a rushed operator might. **Lesson advice.** That repetition is the point. You are training yourself to treat rendered YAML as the contract between the repository and the cluster, not as an optional diagnostic artifact. When the output looks wrong, stop in the repository and repair the Kustomize input. When the output looks right but the API server rejects it, move your attention to cluster constraints such as namespaces, immutable fields, admission policy, and permissions.

### Setup

You need Docker with a running daemon, kind v0.33.0, network access to pull the `nginx` images, and a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image. The expected results assume the Kustomize v5.8.1 that the 1.36 and 1.37 clients embed; if `kubectl version --client` reports another Kustomize version, **Lesson advice.** compare its release notes before trusting the expected output. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block first refuses to run if this shell already records a lab cluster, so a second Setup cannot overwrite the first run's names. It checks the `kubectl` client minor and stops outside 1.36 to 1.38, checks that Docker answers, and records the ID of the Docker daemon that answered, writes it to a `docker-id` file in the run directory before creating the cluster, and so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. Each refusal prints its reason and leaves the block with a non-zero exit status, so a script or an `&&` chain that runs the exercise stops there instead of going on without a cluster. It makes a private, empty directory with `mktemp -d` and derives a per-run cluster name from that directory's random suffix, so two runs rarely share a name; the next paragraph covers a collision. It creates the cluster with the Docker provider from the `kindest/node:v1.37.0` image pinned by digest (the digest the kind v0.33.0 release notes publish for that image, recorded in `docs/pins/kubernetes.yaml`) and writes the cluster's kubeconfig only into the run's directory, so your usual kubeconfig is not changed. It defines `kzlab`, which runs `kubectl` with this run's kubeconfig, its context `kind-<cluster name>`, and a `kubectl` cache directory inside the run directory on every call, so discovery and HTTP caches for this cluster never land in your home directory, prints the versions, and finally changes into the run's directory, where every later step creates its files. <!-- exam-version-literal: example 1.36 1.38 -->

```bash
kzlab() {
  command kubectl --kubeconfig "${KZLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$KZLAB_DIR/cache" \
    --context "kind-${KZLAB_CLUSTER:?run the Setup block first}" "$@"
}
kzlab_must_fail() {  # usage: kzlab_must_fail '<text the error must contain>' <command...>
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
kzlab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${KZLAB_CREATED:-} || -n ${KZLAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${KZLAB_CLUSTER:-unknown}'; run kzlab_cleanup first." >&2; false
elif [[ -z $kzlab_minor || $kzlab_minor -lt 36 || $kzlab_minor -gt 38 ]]; then
  echo "kubectl client minor '${kzlab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! docker info >/dev/null 2>&1; then
  echo 'This lab needs a running Docker daemon; start it first.' >&2; false
elif ! KZLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $KZLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset KZLAB_DOCKER_ID; false
else
  KZLAB_HOME=$PWD &&
    KZLAB_DIR=$(mktemp -d /tmp/cka-kustomize.XXXXXXXX) &&
    KZLAB_CLUSTER=cka-kz-$(printf %s "${KZLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$KZLAB_DOCKER_ID" > "$KZLAB_DIR/docker-id" &&
    printf 'KZLAB_DIR=%s\nKZLAB_CLUSTER=%s\nKZLAB_DOCKER_ID=%s\n' "$KZLAB_DIR" "$KZLAB_CLUSTER" "$KZLAB_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$KZLAB_CLUSTER" \
      --kubeconfig "$KZLAB_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    KZLAB_CREATED=true &&
    kzlab version &&
    cd -- "$KZLAB_DIR"
fi
```

Continue only when the block printed the `KZLAB_DIR=...`, `KZLAB_CLUSTER=...` and `KZLAB_DOCKER_ID=...` lines, kind reported the cluster ready, `kzlab version` printed a `Kustomize Version` line and a server version of `v1.37.0`, and `pwd` now prints the run's directory. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the empty directory with `kept_id=$(<"$KZLAB_DIR/docker-id"); rm -f "$KZLAB_DIR/docker-id" && rmdir "$KZLAB_DIR" && unset KZLAB_DIR KZLAB_CLUSTER KZLAB_HOME KZLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$KZLAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$KZLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. When a creation step fails, [kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/create/create.go), so the cluster can survive a failed Setup. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `KZLAB_CREATED=true` and then the Cleanup block below. If the listing succeeds and does not show the name, remove the run's directory with `rm -f "$KZLAB_DIR/kubeconfig"; kept_id=$(<"$KZLAB_DIR/docker-id"); rm -f "$KZLAB_DIR/docker-id" && rmdir "$KZLAB_DIR" && unset KZLAB_DIR KZLAB_CLUSTER KZLAB_HOME KZLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$KZLAB_DIR/docker-id"; false; }`.

`kzlab` refuses to run when `KZLAB_DIR` or `KZLAB_CLUSTER` is unset, so a new terminal cannot silently fall back to another cluster: Bash prints `KZLAB_DIR: run the Setup block first` and runs nothing. `kzlab kustomize` is `kubectl kustomize` with this run's kubeconfig and context. [That command is the local build, constructed with an output stream and no cluster client](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/kustomize/kustomize.go), so in the exam you type `kubectl kustomize` the same way. `kzlab` sets no default namespace: `apply -k` takes each object's namespace from the rendered output, and the `get` commands name their namespace with `-n`. Stay in the run's directory: the steps use relative paths such as `webapp/overlays/prod/`, exactly as an exam task would.

Steps 1 to 4, 6, and 8 to 10 only write files. Expected for each of them: no output and a zero exit status; the render step that follows each group (Steps 5, 7, and 11) shows what the files produce.

### Step 1: Create the directory structure

```bash
mkdir -p webapp/base
mkdir -p webapp/overlays/dev
mkdir -p webapp/overlays/prod
mkdir -p webapp/overlays/prod/config
```

### Step 2: Create the base Deployment

```bash
cat > webapp/base/deployment.yaml << 'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: webapp
  labels:
    app.kubernetes.io/name: webapp
    app.kubernetes.io/component: frontend
spec:
  replicas: 1
  selector:
    matchLabels:
      app.kubernetes.io/name: webapp
      app.kubernetes.io/component: frontend
  template:
    metadata:
      labels:
        app.kubernetes.io/name: webapp
        app.kubernetes.io/component: frontend
    spec:
      containers:
        - name: webapp
          image: nginx:1.25
          ports:
            - containerPort: 80
          envFrom:
            - configMapRef:
                name: webapp-config
          resources:
            requests:
              memory: "64Mi"
              cpu: "100m"
EOF
```

### Step 3: Create the base Service

```bash
cat > webapp/base/service.yaml << 'EOF'
apiVersion: v1
kind: Service
metadata:
  name: webapp
  labels:
    app.kubernetes.io/name: webapp
spec:
  selector:
    app.kubernetes.io/name: webapp
    app.kubernetes.io/component: frontend
  ports:
    - name: http
      port: 80
      targetPort: 80
EOF
```

### Step 4: Create the base kustomization

```bash
cat > webapp/base/kustomization.yaml << 'EOF'
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

resources:
  - deployment.yaml
  - service.yaml

configMapGenerator:
  - name: webapp-config
    literals:
      - LOG_LEVEL=debug
      - FEATURE_FLAGS=local
EOF
```

### Step 5: Render the base and inspect generated names

```bash
kzlab kustomize webapp/base/
kzlab kustomize webapp/base/ | grep 'webapp-config'
```

Expected: three objects, a ConfigMap, a Service named `webapp`, and a Deployment named `webapp`, with no namespace on any of them. The ConfigMap is named `webapp-config-` followed by a 10-character hash and holds `FEATURE_FLAGS: local` and `LOG_LEVEL: debug`. The `grep` prints two lines with the same hashed name: the ConfigMap's own `name:` and the Deployment's `configMapRef` name, which Kustomize rewrote. If the Deployment still references plain `webapp-config` while the generated ConfigMap has a suffix, **Lesson advice.** stop and inspect the YAML before moving on.

### Step 6: Create the development overlay

```bash
cat > webapp/overlays/dev/kustomization.yaml << 'EOF'
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

resources:
  - ../../base

namePrefix: dev-
namespace: development

labels:
  - pairs:
      environment: dev
      app.kubernetes.io/managed-by: kustomize
    includeSelectors: false
    includeTemplates: true

images:
  - name: nginx
    newTag: "1.25"
EOF
```

### Step 7: Render development and verify the transformation

```bash
kzlab kustomize webapp/overlays/dev/
kzlab kustomize webapp/overlays/dev/ | grep -A 3 -E 'selector:|matchLabels:'
```

Expected: the three objects are named `dev-webapp-config-<hash>`, `dev-webapp` (Service), and `dev-webapp` (Deployment), each with `namespace: development` and with `environment: dev` and `app.kubernetes.io/managed-by: kustomize` in its `metadata.labels`. The Deployment's pod template labels carry the same two pairs, because of `includeTemplates: true`, and the image is `nginx:1.25`. The second command shows that the Service `selector` and the Deployment `matchLabels` still contain only `app.kubernetes.io/name: webapp` and `app.kubernetes.io/component: frontend`. The hash differs from Step 5 because the generated name, which the hash covers, now has the `dev-` prefix.

### Step 8: Create production configuration input

```bash
cat > webapp/overlays/prod/config/app.env << 'EOF'
LOG_LEVEL=info
FEATURE_FLAGS=checkout-v2
REQUEST_TIMEOUT_SECONDS=10
EOF
```

### Step 9: Create production patches

```bash
cat > webapp/overlays/prod/patch-replicas.yaml << 'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: webapp
spec:
  replicas: 5
EOF
```

```bash
cat > webapp/overlays/prod/patch-resources.yaml << 'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: webapp
spec:
  template:
    spec:
      containers:
        - name: webapp
          resources:
            requests:
              memory: "256Mi"
              cpu: "250m"
            limits:
              memory: "512Mi"
              cpu: "500m"
EOF
```

### Step 10: Create the production overlay

Write `webapp/overlays/prod/kustomization.yaml` so the render differs from the base in these ways: prefix every name with `prod-`, put the objects in the `production` namespace, add `environment: production` and `app.kubernetes.io/managed-by: kustomize` to object metadata and pod templates without changing selectors, set the nginx tag to `1.25-alpine`, set five replicas and the resource requests and limits from the patches in Step 9, and replace the base ConfigMap's data with the keys in `config/app.env`.

<details>
<summary>Hint: where each requirement goes</summary>

The prefix, namespace, labels, and image tag are kustomization fields. The replica count and resources are the two patch files from Step 9. The base already generates `webapp-config`, so an overlay generator of that name has to set `behavior`. Labels that must not change selectors set `includeSelectors` to false; pod templates receive them when `includeTemplates` is true.

</details>

<details>
<summary>Solution</summary>

```bash
cat > webapp/overlays/prod/kustomization.yaml << 'EOF'
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

resources:
  - ../../base

namePrefix: prod-
namespace: production

labels:
  - pairs:
      environment: production
      app.kubernetes.io/managed-by: kustomize
    includeSelectors: false
    includeTemplates: true

images:
  - name: nginx
    newTag: "1.25-alpine"

configMapGenerator:
  - name: webapp-config
    behavior: replace
    envs:
      - config/app.env

patches:
  - path: patch-replicas.yaml
  - path: patch-resources.yaml
EOF
```

`behavior: replace` is required here because the base already generates `webapp-config`; without it the default `create` fails with `behavior must be merge or replace`. `envs` turns each line of `app.env` into its own key, which is what the Deployment's `envFrom` needs.

</details>

### Step 11: Render production and verify specific fields

```bash
kzlab kustomize webapp/overlays/prod/
kzlab kustomize webapp/overlays/prod/ | grep -E "name:|namespace:|replicas:|image:|memory:|cpu:|LOG_LEVEL|FEATURE_FLAGS|TIMEOUT"
```

Expected: the Deployment is named `prod-webapp` in the `production` namespace, with five replicas, the image `nginx:1.25-alpine`, requests of `256Mi` and `250m`, and limits of `512Mi` and `500m`. The ConfigMap `prod-webapp-config-<hash>` holds exactly three keys, `LOG_LEVEL` (`info`), `FEATURE_FLAGS` (`checkout-v2`), and `REQUEST_TIMEOUT_SECONDS` (`"10"`, a string), and nothing from the base's `debug` and `local` values, because `replace` discarded them. The Deployment's `configMapRef` names the same hashed ConfigMap.

### Step 12: Validate without changing the cluster, then prepare namespaces

```bash
kzlab apply --dry-run=client -k webapp/overlays/prod/
kzlab create namespace development
kzlab create namespace production
kzlab apply --dry-run=server -k webapp/overlays/prod/
kzlab_must_fail 'name: prod-webapp' kzlab diff -k webapp/overlays/prod/
```

Expected: the client dry run prints three lines ending in `created (dry run)`, for `configmap/prod-webapp-config-<hash>`, `service/prod-webapp`, and `deployment.apps/prod-webapp`. The two `create namespace` commands print `namespace/development created` and `namespace/production created`; the server dry run needs the namespace to exist, which is why it runs after them, and prints the same three objects ending in `created (server dry run)`. The diff shows all three objects as additions and is printed by `kzlab_must_fail` as `Failed as expected:` when `kubectl diff` exits non-zero (status 1 means it found differences, as Part 7 explains) and its output contains `name: prod-webapp`. Exit 0, or a failure that does not show that object, prints `UNEXPECTED:` and the helper returns non-zero. Each command this exercise expects to fail runs through `kzlab_must_fail`, which keeps the command inside an `if`, so the refusal is the normal path and does not end a shell that has `errexit` set.

### Step 13: Apply development and production

```bash
kzlab apply -k webapp/overlays/dev/
kzlab apply -k webapp/overlays/prod/
kzlab rollout status deployment/dev-webapp -n development --timeout=180s
kzlab rollout status deployment/prod-webapp -n production --timeout=180s
```

Expected: each apply prints three `created` lines, for the overlay's ConfigMap, Service, and Deployment, and both rollouts end with `successfully rolled out`. The five production replicas request `1250m` of CPU between them (five times `250m`), on top of what the control plane components request. If the production rollout times out, `kzlab get pods -n production` shows some Pods `Pending`, and `kzlab describe pod -n production <pending pod>` names `Insufficient cpu`: give Docker more CPUs, or treat it as an extra troubleshooting exercise.

### Step 14: Verify cluster state

```bash
kzlab get deploy,svc,configmap -n development
kzlab get deploy,svc,configmap -n production
kzlab get deploy prod-webapp -n production -o jsonpath='{.spec.replicas}{"\n"}'
kzlab get deploy prod-webapp -n production -o jsonpath='{.spec.template.spec.containers[0].image}{"\n"}'
kzlab get pods -n production -l environment=production
kzlab exec -n production deploy/prod-webapp -- printenv LOG_LEVEL
```

Expected: each namespace lists its Deployment (`dev-webapp` at `1/1`, `prod-webapp` at `5/5`), its Service, its hashed ConfigMap, and the `kube-root-ca.crt` ConfigMap that Kubernetes creates in every namespace. The jsonpath commands print `5` and `nginx:1.25-alpine`. The label query lists the five production Pods, which proves `includeTemplates: true` reached the pod template, and `printenv` prints `info`, the production value that replaced the base's `debug`.

### Step 15: Meet a deprecated field without changing the cluster

This step writes a throwaway overlay in the style of an old repository, on top of the live development overlay, and lets the API server judge it with a server dry run, which validates the update against the live objects without storing anything.

```bash
mkdir -p webapp/overlays/legacy
cat > webapp/overlays/legacy/kustomization.yaml << 'EOF'
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

bases:
  - ../dev

commonLabels:
  team: web
EOF
kzlab kustomize webapp/overlays/legacy/ > webapp/legacy-old.yaml
kzlab kustomize webapp/overlays/legacy/ | grep -A 4 -E 'selector:|matchLabels:'
kzlab_must_fail 'field is immutable' kzlab apply --dry-run=server -k webapp/overlays/legacy/
```

Expected: each render prints two warnings on standard error, `# Warning: 'bases' is deprecated. Please use 'resources' instead.` and `# Warning: 'commonLabels' is deprecated. Please use 'labels' instead.`, each followed by `Run 'kustomize edit fix' to update your Kustomization automatically.` The `grep` shows `team: web` inside the Service `selector` and the Deployment `matchLabels`. The server dry run reports the ConfigMap and Service as `configured (server dry run)` and rejects the Deployment: `The Deployment "dev-webapp" is invalid`, naming `spec.selector` and `field is immutable`. The ConfigMap keeps its name, because the hash covers its name and data, not its labels.

Now rewrite this overlay with current fields so its render matches `webapp/legacy-old.yaml`. Then compare the two files and read the live selector.

<details>
<summary>Hint: what the warnings name</summary>

Each warning from the first render names the current field. The selector behaviour of the old label field is the current label field with the selector switch turned on.

</details>

<details>
<summary>Solution</summary>

```bash
cat > webapp/overlays/legacy/kustomization.yaml << 'EOF'
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

resources:
  - ../dev

labels:
  - pairs:
      team: web
    includeSelectors: true
EOF
kzlab kustomize webapp/overlays/legacy/ > webapp/legacy-new.yaml
diff webapp/legacy-old.yaml webapp/legacy-new.yaml && echo 'renders identical'
kzlab get deploy dev-webapp -n development -o jsonpath='{.spec.selector.matchLabels}{"\n"}'
```

</details>

Expected: no warnings this time, then `renders identical`, because `labels` with `includeSelectors: true` is exactly what `commonLabels` meant; that is also why the migration alone would not make this overlay safe to apply. The final command shows the live selector unchanged, with only `app.kubernetes.io/component` and `app.kubernetes.io/name`, because a server dry run stores nothing. **Lesson advice.** Apply neither version: to add a team label safely you would set `includeSelectors: false` and `includeTemplates: true`.

### Step 16: Break and repair one overlay on purpose

```bash
cp webapp/overlays/prod/kustomization.yaml prod-kustomization.good
sed -E 's#^([[:space:]]*-[[:space:]]*)\.\./\.\./base/?[[:space:]]*$#\1../base#' prod-kustomization.good > webapp/overlays/prod/kustomization.yaml
kzlab_must_fail "accumulating resources from '../base'" kzlab kustomize webapp/overlays/prod/
```

Expected: no YAML, and an `accumulating resources` error that quotes `accumulating resources from '../base'`, the path Kustomize could not load from `webapp/overlays/prod/`. Read that error and put the overlay back so a diff against the live objects is empty. The copy made before the edit is `prod-kustomization.good`.

<details>
<summary>Hint: what the quoted path means</summary>

The error quotes the path the overlay tried to load. From `webapp/overlays/prod/`, a path of `../base` is `webapp/overlays/base`, not the base directory from Step 1. That directory is two levels up.

</details>

<details>
<summary>Solution</summary>

```bash
cp prod-kustomization.good webapp/overlays/prod/kustomization.yaml
kzlab diff -k webapp/overlays/prod/; echo "diff exit status: $?"
```

</details>

Expected: no diff output and `diff exit status: 0`, which proves the restored overlay renders the objects that are already live. **Lesson advice.** This deliberate failure builds the diagnostic habit you need under exam pressure.

### Prediction cards: labels, generators, and patches

These cases practise Apply and Repair: decide what the render or the API server will do, then open the feedback and check your decision against the mechanism.

**Card A.** A Deployment was created from an overlay that set `commonLabels: {team: web}`, so the live selector includes `team: web`. You replace that field with a `labels` entry whose only content is `pairs: {team: web}`, and you leave both switches unset. Before you apply, decide what the rendered selector contains and whether the API server accepts the update.

<details>
<summary>What the default labels field does to a selector</summary>

With neither switch set, `labels` adds pairs only to each object's own `metadata.labels`. The rendered selector no longer contains `team: web`. That is a change to `.spec.selector`, which `apps/v1` rejects as immutable. Keeping the selector means `includeSelectors: true`, the equivalent of the old `commonLabels` field.

</details>

**Card B.** The base generates a ConfigMap named `webapp-config` with `LOG_LEVEL: debug` and `FEATURE_FLAGS: local`. The overlay adds a generator with the same name, `behavior: merge`, and only `LOG_LEVEL: info`. Which keys does the rendered ConfigMap contain?

<details>
<summary>Which keys merge keeps</summary>

`merge` keeps the base keys and lets the overlay value win for a key both define. The rendered data has `LOG_LEVEL: info` and `FEATURE_FLAGS: local`. `replace` would have dropped `FEATURE_FLAGS`.

</details>

**Card C.** An overlay `patches` entry is a JSON patch that replaces `/spec/replicas` with `5`. The entry has the operation list and no `target`. What does the build do?

<details>
<summary>What a JSON patch without a target does</summary>

A JSON patch has no metadata of its own, so it needs a `target`. Without one the build stops with `must specify a target for JSON patch`. **Lesson advice.** Add a target for the resource as it arrives from `resources`.

</details>

**Card D.** A kustomization already lists `patch-resources.yaml` under `patches` and `patch-replicas.yaml` under `patchesStrategicMerge`. After `kustomize edit fix`, which of those two patches runs first?

<details>
<summary>Which patch runs first after edit fix</summary>

Before `edit fix`, the builtin order ran the `patchesStrategicMerge` transformer ahead of the `patches` transformer. `edit fix` appends each moved `patchesStrategicMerge` entry after the `patches` entries that were already there, and it does not rewrite the patch file. `patch-resources.yaml` still runs first. `patch-replicas.yaml` runs after it. **Lesson advice.** Compare the two renders, because that order relative to patches that were already listed can differ from the order the old field had.

</details>

**Success Criteria**:

- [ ] You can explain why the base contains shared resources but not environment-specific production settings.
- [ ] You can render a base and an overlay before applying either one.
- [ ] You can use `namePrefix`, `namespace`, `labels`, `images`, patches, and generators in a working overlay.
- [ ] You can explain why production patches target `metadata.name: webapp` instead of `prod-webapp`.
- [ ] You can verify that generated ConfigMap names and Deployment references match in rendered output.
- [ ] You can recognise a deprecated field from its warning and write its current replacement.
- [ ] You can diagnose and repair a broken relative path in an overlay and prove the repair with `kubectl diff -k`.
- [ ] You can validate with dry-run before applying resources to the cluster.
- [ ] You can clean up everything created by the exercise.

### Cleanup

If you plan to do the Practice Drills below, do them before this block: they use `kzlab` and this cluster. Remove only what Setup created: this run's kind cluster (which also removes every exercise object) and the run's private directory with its kubeconfig and the exercise files. The function refuses to run unless this session created the cluster and `KZLAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `KZLAB_DIR`, so a directory and a name restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because [kind lists and deletes nodes with `docker ps` on whichever daemon the Docker CLI currently selects](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/providers/docker/provider.go) and [returns success when that daemon has no such cluster](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cmd/kind/delete/cluster/deletecluster.go). It returns to the directory you started Setup from, deletes the cluster by its per-run name with the Docker provider (the same provider Setup used, whatever `KIND_EXPERIMENTAL_PROVIDER` your shell sets) and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the exercise's own files, the run's `kubectl` cache directory and the empty directory. It never touches another kind cluster, your usual kubeconfig, or your own `kubectl` cache.

```bash
kzlab_cleanup() {
  local clusters daemon recorded extra
  [[ ${KZLAB_CREATED:-} == true && -n ${KZLAB_CLUSTER:-} && -d ${KZLAB_DIR:-} && -n ${KZLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $KZLAB_DIR =~ ^/tmp/cka-kustomize\.[[:alnum:]]{8}$ ||
    $KZLAB_CLUSTER != "cka-kz-$(printf %s "${KZLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$KZLAB_DIR and $KZLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$KZLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$KZLAB_DOCKER_ID" ]]; then
    echo "The daemon record $KZLAB_DIR/docker-id is missing or differs from KZLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run kzlab_cleanup again." >&2; return 1
  fi
  cd -- "${KZLAB_HOME:-$HOME}" || return
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$KZLAB_CLUSTER" --kubeconfig "$KZLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $KZLAB_DIR until deletion of $KZLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$KZLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $KZLAB_CLUSTER; run kzlab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$KZLAB_DIR/webapp" "$KZLAB_DIR/drill-preview" "$KZLAB_DIR/drill-patch" "$KZLAB_DIR/drill-generator" \
    "$KZLAB_DIR/cache" &&
    rm -f -- "$KZLAB_DIR/kubeconfig" "$KZLAB_DIR/prod-kustomization.good" &&
    if ! extra=$(find "$KZLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $KZLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$KZLAB_DIR/docker-id" && rmdir -- "$KZLAB_DIR" || { printf '%s\n' "$recorded" > "$KZLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $KZLAB_CLUSTER and $KZLAB_DIR."
  unset KZLAB_CREATED KZLAB_CLUSTER KZLAB_DIR KZLAB_DOCKER_ID KZLAB_HOME kzlab_minor
  unset -f kzlab kzlab_must_fail
}
if ! kzlab_cleanup; then
  echo "kzlab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected: kind prints `Deleting cluster "cka-kz-..."`, then the final line reads `Removed kind cluster cka-kz-<suffix> and /tmp/cka-kustomize.<suffix>.` There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. If `rmdir` reports that the directory is not empty, you saved other files there; move them out, leave the `docker-id` file in place, and run the Cleanup block again. If `kind get clusters` fails, the function keeps the run's directory and variables so you can run it again once kind works. If kind reports [`failed to update kubeconfig`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/delete/delete.go), it could not [read or lock](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/kubeconfig/internal/kubeconfig/remove.go) the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `rm -f "$KZLAB_DIR/kubeconfig" "$KZLAB_DIR/kubeconfig.lock"` and run the Cleanup block again. [kind reads a missing kubeconfig as empty](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/kubeconfig/internal/kubeconfig/read.go), and the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, recover in a new one with the `KZLAB_DIR=...`, `KZLAB_CLUSTER=...` and `KZLAB_DOCKER_ID=...` lines Setup printed (if you no longer have them, `ls -d /tmp/cka-kustomize.*` shows run directories, and each cluster name is `cka-kz-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `KZLAB_DOCKER_ID=$(<"$KZLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone). Set the variables to those values, confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `KZLAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and it deletes the cluster through the run's own kubeconfig, so kind never touches your usual kubeconfig. The new session does not know the directory you started Setup from, so the block returns to your home directory. Do this only for a run directory and cluster you know this exercise created.

---

## Practice Drills

These drills run in the exercise's directory with `kzlab`, before its Cleanup block; if you already cleaned up, run Setup again first and Cleanup afterwards. Cleanup removes the drill directories along with the rest of the run's files.

### Drill 1: Preview Before Apply

Create a tiny Kustomize base and prove to yourself that previewing does not change the cluster. **Lesson advice.** This drill trains the safest first move for any exam task involving `-k`. The kustomization sets no namespace, so the Deployment goes to the namespace the commands name, `default`.

```bash
mkdir -p drill-preview
cat > drill-preview/deployment.yaml << 'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: preview-demo
spec:
  replicas: 1
  selector:
    matchLabels:
      app: preview-demo
  template:
    metadata:
      labels:
        app: preview-demo
    spec:
      containers:
        - name: nginx
          image: nginx:1.25
EOF

cat > drill-preview/kustomization.yaml << 'EOF'
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

resources:
  - deployment.yaml
EOF

kzlab kustomize drill-preview/
kzlab get deploy preview-demo -n default
kzlab apply -k drill-preview/ -n default
kzlab get deploy preview-demo -n default
kzlab delete -k drill-preview/ -n default
```

Expected: the render prints the Deployment; the first `get` fails with `Error from server (NotFound)` because rendering created nothing; the apply prints `deployment.apps/preview-demo created`; the second `get` lists the Deployment; and the delete prints `deployment.apps "preview-demo" deleted from default namespace`.

### Drill 2: Repair a Patch Name

This drill creates a patch that targets the wrong name. Your job is to render, read the error, repair the patch target, and render again.

```bash
mkdir -p drill-patch/base drill-patch/overlay
cat > drill-patch/base/deployment.yaml << 'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
spec:
  replicas: 1
  selector:
    matchLabels:
      app: api
  template:
    metadata:
      labels:
        app: api
    spec:
      containers:
        - name: api
          image: nginx:1.25
EOF

cat > drill-patch/base/kustomization.yaml << 'EOF'
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

resources:
  - deployment.yaml
EOF

cat > drill-patch/overlay/patch-replicas.yaml << 'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: prod-api
spec:
  replicas: 3
EOF

cat > drill-patch/overlay/kustomization.yaml << 'EOF'
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

resources:
  - ../base

namePrefix: prod-

patches:
  - path: patch-replicas.yaml
EOF

kzlab kustomize drill-patch/overlay/
```

Expected: no YAML, and the error `no resource matches strategic merge patch "Deployment.v1.apps/prod-api.[noNs]"`, which also says `failed to find unique target for patch`. Here `../base` is correct, because this overlay sits one level below `drill-patch/`. Repair `patch-replicas.yaml` so the target name is `api`, then render again and confirm that the final `prod-api` Deployment has three replicas.

### Drill 3: Generator Hash Observation

This drill shows why generated ConfigMap names change when content changes. Render once, change a literal, and render again.

```bash
mkdir -p drill-generator
cat > drill-generator/kustomization.yaml << 'EOF'
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

configMapGenerator:
  - name: app-config
    literals:
      - LOG_LEVEL=info
EOF

kzlab kustomize drill-generator/

cat > drill-generator/kustomization.yaml << 'EOF'
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization

configMapGenerator:
  - name: app-config
    literals:
      - LOG_LEVEL=debug
EOF

kzlab kustomize drill-generator/
```

Expected: both renders produce one ConfigMap named `app-config-` plus a 10-character hash, and the two hashes differ because the data changed. Rendering the first version again would reproduce the first hash exactly.

### Drill 4: Choose the Right Tool

Read each scenario and decide whether plain manifests, Kustomize, or Helm is the best primary tool. Then compare your answer with the explanation.

1. You have one Namespace and one debug Pod for a quick troubleshooting task.
2. You own a web application and need dev, staging, and production variants.
3. You need to install a third-party ingress controller with dependencies and release rollback.

<details>
<summary>Suggested reasoning</summary>

**Lesson advice.** Plain manifests are enough for the quick debug Pod because there is no reusable environment structure. Kustomize fits the owned web application because the base can hold the shared workload while overlays hold environment differences. Helm fits the third-party ingress controller because chart packaging, dependencies, values, and release history are part of the requirement.

</details>

---

## Sources

Checked on 2026-11-30 against documentation and source, and the hands-on expected results were checked with the lab proof on kind for the Kubernetes 1.37 node image that proof pins. Kubernetes behaviour was checked against the current kubernetes.io pages (which serve the Kubernetes 1.37 documentation), the `v1.37.0` source tag and the 1.35 to 1.37 changelogs; Kustomize behaviour against the `kustomize/v5.8.1` source tag and its release notes; kind behaviour against the kind v0.33.0 source files named below and the v0.33.0 release notes. Each entry names what it backs. <!-- exam-version-literal: example 1.35 1.37 -->

- [`kubectl` `go.mod` at `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/go.mod) — `sigs.k8s.io/kustomize/kustomize/v5 v5.8.1`; the same file at [`v1.36.0`](https://github.com/kubernetes/kubernetes/blob/v1.36.0/staging/src/k8s.io/kubectl/go.mod) pins `v5.8.1` and at [`v1.35.0`](https://github.com/kubernetes/kubernetes/blob/v1.35.0/staging/src/k8s.io/kubectl/go.mod) pins `v5.7.1` (the snapshot table).
- [Kubernetes v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) — "Updated kustomize dependency to `v5.8.1`" (#136892); the [v1.37](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) and [v1.35](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md) changelogs record no Kustomize change. <!-- exam-version-literal: historical 1.35 1.36 1.37 -->
- [`kubectl version` source at `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/version/version.go) — the `Client Version:` and `Kustomize Version:` lines of `kubectl version --client`.
- [`kubectl kustomize` source at `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/kustomize/kustomize.go) — the command is Kustomize's own build command; [`KustomizeVisitor`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/cli-runtime/pkg/resource/kustomizevisitor.go) — `apply -k` and the other `-k` commands run Kustomize with default options (load restriction on, plugins and Helm off) and take no build flags.
- [Kustomize v5.8.1 release notes](https://github.com/kubernetes-sigs/kustomize/releases/tag/kustomize%2Fv5.8.1) and [v5.8.0 release notes](https://github.com/kubernetes-sigs/kustomize/releases/tag/kustomize%2Fv5.8.0) — Helm v4 support beside v3 and the namespace-propagation fix; namespace propagation into `helmCharts` and `replacements` into structured data.
- [`api/types/kustomization.go`, kustomize/v5.8.1](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/api/types/kustomization.go) — the deprecated fields (`bases`, `commonLabels`, `imageTags`, `patchesJson6902`, `patchesStrategicMerge`, `vars`), their warning texts, and the load-time rewrite of `bases` into `resources` and `imageTags` into `images` (the only two); [`api/types/labels.go`](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/api/types/labels.go) — `includeSelectors`, `includeTemplates`, and `commonLabels` converting to `labels` with `includeSelectors: true`.
- [`api/internal/target/kusttarget_configplugin.go`, kustomize/v5.8.1](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/api/internal/target/kusttarget_configplugin.go) — the builtin transformer order (`patchesStrategicMerge` and `patches`, then namespace, prefix, suffix, labels, annotations, then `patchesJson6902`, replicas, images, replacements), each deprecated patch field read by its own transformer, and where `labels` lands for each switch; [`api/internal/target/kusttarget.go`](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/api/internal/target/kusttarget.go) — generators before transformers, name hashes added last, deprecation warnings printed on standard error, and the missing-kustomization error.
- [`plugin/builtin/patchtransformer/PatchTransformer.go`, kustomize/v5.8.1](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/plugin/builtin/patchtransformer/PatchTransformer.go) — `no resource matches strategic merge patch` for an unmatched patch without `target`, `must specify a target for JSON patch`, and a `target` selector that may select nothing; [`api/resmap/reswrangler.go`](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/api/resmap/reswrangler.go) — `failed to find unique target for patch`, and generator `behavior` `create`, `merge` (overlay value wins), and `replace`.
- [`api/hasher/hasher.go`, kustomize/v5.8.1](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/api/hasher/hasher.go) — the 10-character suffix over a ConfigMap's name, `data`, and `binaryData`, and over a Secret's `type`, name, `data`, and `stringData`; [`api/types/kvpairsources.go`](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/api/types/kvpairsources.go) — `literals`, `files` (`[key=]path`, value is the whole file), and `envs` (one pair per line); [`api/types/generatoroptions.go`](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/api/types/generatoroptions.go) — `labels`, `annotations`, `disableNameSuffixHash`, `immutable`; [`api/types/image.go`](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/api/types/image.go) — `newName`, `newTag`, `digest`.
- [`kustomize/commands/build/flagenablehelm.go`](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/kustomize/commands/build/flagenablehelm.go) and [`flagloadrestrictor.go`](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/kustomize/commands/build/flagloadrestrictor.go), kustomize/v5.8.1 — `--enable-helm`, `--helm-command`, and `--load-restrictor` with its default `LoadRestrictionsRootOnly`; the [Helm generator](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/plugin/builtin/helmchartinflationgenerator/HelmChartInflationGenerator.go) — `must specify --enable-helm`, Helm v3 or v4; [`api/internal/loader/loadrestrictions.go`](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/api/internal/loader/loadrestrictions.go) — `security; file '...' is not in or below '...'`; [`kustomize/commands/edit/fix/fix.go`](https://github.com/kubernetes-sigs/kustomize/blob/kustomize/v5.8.1/kustomize/commands/edit/fix/fix.go) — what `kustomize edit fix` and `--vars` rewrite.
- [Declarative Management of Kubernetes Objects Using Kustomize](https://kubernetes.io/docs/tasks/manage-kubernetes-objects/kustomization/) — `kubectl` support for kustomization files since 1.14, `kubectl kustomize` and `apply -k`, generators and `disableNameSuffixHash`, generated-name reference rewriting, bases and overlays, and the feature list that still shows deprecated fields. <!-- exam-version-literal: historical 1.14 -->
- [`kubectl kustomize` reference](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_kustomize/) — the DIR argument must contain a kustomization file; `--enable-helm`, `--helm-command`, and `--load-restrictor` with its default.
- [`kubectl apply` reference](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_apply/) and [`kubectl diff` reference](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_diff/) — `-k`, `--dry-run=client|server`, and the diff exit statuses 0, 1, and greater than 1; [`kubectl delete` source at `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/delete/delete.go) — the `deleted from <namespace> namespace` line that Drill 1 expects, as in Module 5.6.
- [Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) — selector and pod template labels must match, and `.spec.selector` is immutable after creation in `apps/v1`.
- [ConfigMaps](https://kubernetes.io/docs/concepts/configuration/configmap/) — `envFrom`, and ConfigMaps consumed as environment variables are not updated automatically and require a Pod restart.
- [Namespaces](https://kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/) — namespaced versus cluster-scoped objects.
- [Update API Objects in Place Using kubectl patch](https://kubernetes.io/docs/tasks/manage-kubernetes-objects/update-api-object-kubectl-patch/) — strategic merge on container lists uses `name` as the merge key.
- [RFC 6902](https://www.rfc-editor.org/rfc/rfc6902) — JSON Patch operations, and `replace` requiring an existing target location.
- [Version Skew Policy: kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — `kubectl` is supported within one minor version of `kube-apiserver`, so 1.36 to 1.38 for the 1.37 lab cluster. <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` digest used by the lab (also in `docs/pins/kubernetes.yaml`). [create.go](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/create/create.go) deletes nodes after a failed provision or action unless `--retain` is set, ignores that delete's error, and returns a kubeconfig-export error without deleting. [delete.go](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/delete/delete.go) logs `failed to update kubeconfig` and still returns that error. [remove.go](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/kubeconfig/internal/kubeconfig/remove.go) locks the kubeconfig, then reads it. [read.go](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/kubeconfig/internal/kubeconfig/read.go) treats a missing file as an empty config. [provider.go](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/providers/docker/provider.go) lists clusters and nodes with `docker ps`. [delete cluster](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cmd/kind/delete/cluster/deletecluster.go) returns success when the cluster is already gone.
- [Argo CD: Kustomize](https://argo-cd.readthedocs.io/en/stable/user-guide/kustomize/) and [Flux: Kustomization](https://fluxcd.io/flux/components/kustomize/kustomizations/) — GitOps controllers render an overlay path and reconcile the result.
- [Helm: Charts](https://helm.sh/docs/topics/charts/) — Go-template rendering, values files, and chart dependencies.

## Next Module

[Module 1.5: CRDs & Operators](../module-1.5-crds-operators/) - Extending Kubernetes with Custom Resource Definitions.
