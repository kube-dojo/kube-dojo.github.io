---
revision_pending: false
title: "Module 2.2: Helm Package Manager"
slug: k8s/ckad/part2-deployment/module-2.2-helm
sidebar:
  order: 2
lab:
  id: ckad-2.2-helm
  url: https://killercoda.com/kubedojo/scenario/ckad-2.2-helm
  duration: "30 min"
  difficulty: intermediate
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - Essential CKAD deployment tooling
>
> **Time to Complete**: 45-55 minutes
>
> **Prerequisites**: Module 2.1 (Deployments), understanding of YAML templates
>
> **Tested versions (2026-12-29)**: Verified with Helm `v4.3.3` on Kubernetes 1.37 (Helm 4.3.x officially supports Kubernetes 1.34–1.37). The Linux Foundation CKAD exam pages name Kubernetes {{exam-version ckad}} and permit `helm.sh/docs`, but do not publish a Helm version—check `helm version` on the exam terminal. <!-- exam-version-literal: example 1.34 1.37 -->

---

## Learning Outcomes

After completing this module, you will be able to:

- **Deploy** Helm charts with repository configuration, namespace targeting, custom values, and Kubernetes {{exam-version ckad}} verification.
- **Design** values override strategies that separate chart defaults, reusable environment files, and command-line overrides.
- **Diagnose** failed Helm releases by combining `helm status`, `helm history`, rendered manifests, Kubernetes events, and rollback operations.
- **Evaluate** when to install, upgrade, rollback, uninstall, or render a chart locally in CKAD-style deployment scenarios.
- **Compare** chart structure, release revisions, and generated Kubernetes objects to trace how a value becomes running workload state.

## Why This Module Matters

Hypothetical scenario: you are given a namespace named `web`, a chart repository, and a requirement to deploy nginx with two replicas and an internal service. If you hand-write a Deployment, Service, labels, probes, and resource settings from memory, you may finish with valid YAML but fail the task because the question asked for a Helm release. If you install the chart quickly but forget the namespace, the workload may run in `default`, and namespace-scoped follow-up commands will miss it until global discovery (`helm list -A`) reveals the actual namespace.

Helm solves a practical packaging problem that shows up as soon as Kubernetes manifests stop being tiny. A real application is rarely one object; it is usually a Deployment, Service, ConfigMap, Secret, ServiceAccount, role binding, ingress object, and several labels that must agree with one another. A chart packages those related resources so they can be installed, upgraded, inspected, and rolled back as a unit instead of being copied between directories by hand.

For a CKAD learner, Helm is not about becoming a chart author on day one. Your immediate job is to recognize the release lifecycle, choose the right command under time pressure, and prove that the generated Kubernetes objects match the task. That means you need to know how repositories feed charts, how values change rendered manifests, how namespaces scope releases, and how history lets you recover when an upgrade creates the wrong state.

The useful mental model is an app store, but with source-controlled settings instead of a graphical preferences window. Application charts are packaged applications (library charts share templates only and cannot be installed directly), repositories are catalogs, releases are installed instances, and values are the settings that adapt the same chart to different environments. The analogy stops where Kubernetes begins: Helm does not make a broken image healthy, bypass RBAC, or guarantee that a Service is reachable. It renders and submits Kubernetes resources, then the cluster still enforces every normal scheduling, validation, and readiness rule.

Helm also gives you a vocabulary for repeatability. Without a package manager, the phrase "deploy nginx" could mean applying a random local YAML file, copying a manifest from a tutorial, or editing a previous Deployment until it looks close enough. With Helm, the phrase can become precise: install this chart at a recorded version, with this release name, in this namespace, using this values file and these overrides—while accounting for any chart-generated values such as TLS certificates. That precision is what lets another operator reproduce your work.

The tradeoff is that Helm adds an abstraction layer you must learn to peel back. When a Pod fails, you should not blame Helm automatically, but you also should not ignore Helm's role in producing the manifest. A reliable operator can move in both directions: from chart and values down to rendered YAML, and from live Kubernetes object back up to the value or template that created it.

For the CKAD exam, that bidirectional movement saves time because tasks are usually small and tightly scoped. You may not need to explain every template function, but you do need to find the value key that controls replica count, install the release into the requested namespace, and prove that the generated objects match the requirement. The goal is operational fluency, not memorizing every possible Helm flag.

## Helm's Packaging Model

Helm begins with a separation between intent and instance. The chart describes the shape of an application, the values describe how this installation should vary, and the release records what Helm created for a particular name in a particular namespace. That separation is why the same nginx chart can produce a tiny one-replica classroom workload, a three-replica internal service, or a production chart pinned to specific resources without copying the templates.

The vocabulary is compact, but each word matters during troubleshooting. A chart is not the running application; it is the package. A release is not the chart; it is one installation of that chart. A revision is not a container image tag; it is Helm's stored record of one install, upgrade, or rollback event for that release. When you keep those boundaries clear, Helm errors become much easier to read.

| Term | Description |
|------|-------------|
| **Chart** | Package of Kubernetes resources (like an app) |
| **Release** | Installed instance of a chart |
| **Repository** | Collection of charts (like apt repos) |
| **Values** | Configuration for customizing a chart |
| **Revision** | Version of a release after upgrade/rollback |

At render time, Helm combines templates with values to produce ordinary Kubernetes YAML. The API server never sees a magic Helm object for your Deployment; it sees a Deployment manifest that Helm generated and submitted. Helm records a pending release before creating ordinary chart resources, then updates its status once the install finishes so it can compare, upgrade, and roll back later.

```
Chart (template) + Values (config) = Release (running app)
```

```
┌─────────────────────────────────────────────────────────┐
│                    Helm Workflow                        │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  Repository          Chart            Release           │
│  ┌─────────┐       ┌─────────┐      ┌─────────┐        │
│  │ bitnami │──────▶│  nginx  │─────▶│ my-web  │        │
│  │  repo   │ pull  │  chart  │install│ release │        │
│  └─────────┘       └─────────┘      └─────────┘        │
│                         │                 │            │
│                         ▼                 ▼            │
│                    ┌─────────┐      ┌─────────┐        │
│                    │ values  │      │  Pods   │        │
│                    │  .yaml  │      │Services │        │
│                    └─────────┘      │ConfigMaps│       │
│                                     └─────────┘        │
└─────────────────────────────────────────────────────────┘
```

The diagram hides one operational detail that becomes important during debugging: the Kubernetes objects are still first-class cluster resources. You can inspect Pods with `kubectl`, check labels with selectors, and read events when scheduling or image pull failures occur. Helm gives you the release context, while Kubernetes gives you the workload truth.

Pause and predict: if the chart renders a Deployment whose Pod template references a missing image tag, which tool tells you that Helm installed successfully, and which tool shows that the Pods are failing afterward?

<details><summary>Check your prediction</summary>

Both tools are needed: Helm can report a deployed release because the API server accepted the manifests, while `kubectl get pods` and `kubectl describe pod` reveal the image pull failure once the kubelet tries to start the containers.
</details>

This is the first senior habit to build: always connect Helm state to Kubernetes state. A release can exist while its Pods are pending, a Pod can crash while Helm history looks clean, and a rollback can create a new revision while the old broken revision remains visible in history. Treat Helm as the package manager and Kubernetes as the runtime, then move between them deliberately.

Helm release metadata gives you an audit trail while revisions are retained (subject to `--history-max` pruning and uninstall) for operations that otherwise look like separate Kubernetes updates. If an upgrade changes a Deployment and Service at the same time, Kubernetes can show each object, but Helm can show that both changes belonged to one release revision. That grouping is why `helm history` is often the fastest way to reconstruct what changed during a hurried lab or automated deployment.

The release name is part of that audit trail, so naming discipline matters. Two releases can install the same chart with different values, and those releases may create objects whose names include the release name. If you accidentally install `web` and then later install `web-prod`, you have not renamed the first release; you have created a second release with separate history and potentially overlapping Kubernetes resources.

Labels are the bridge between the two worlds. Many charts apply common labels such as `app.kubernetes.io/instance` and `app.kubernetes.io/name`, which make it possible to select the Pods created by a release without guessing generated resource names. When a task asks you to verify a release, label-based `kubectl` queries usually give cleaner evidence than scanning every Pod in the namespace.

Chart versions and application versions are another boundary worth keeping straight. A chart version describes the package and templates, while an app version often describes the software shipped by the chart. Upgrading the chart can change templates, defaults, labels, or helper behavior even when the container image remains the same. Upgrading only the image tag can change runtime behavior while the chart package stays stable.

Helm is therefore best treated as a change coordinator rather than a health oracle. It can coordinate the desired change, store revisions, and render manifests, but the kubelet computes Pod readiness from container readiness and readiness gates, and the EndpointSlice controller maintains Service endpoints. When troubleshooting, first locate the release and intended configuration, then read the Kubernetes status that proves whether the cluster accepted and achieved that intended state.

## Installing Charts Without Losing Context

Repository management is the front door to most CKAD Helm tasks. You add a repository once, refresh the local index, search for a chart, and then install by repository-qualified chart name. In an exam environment, the repository may already exist, so check `helm repo list` and refresh the index as in the isolated repository block below to avoid stale chart-index confusion. Theory commands below pass `--repo https://charts.bitnami.com/bitnami` directly so they need no repository setup, and use previews (`--dry-run=client`/`--dry-run=server` for `install`/`upgrade`, `--dry-run` for `rollback`/`uninstall`); drop the dry-run flag in a practice cluster.

A preview can still need a cluster. Helm 3.22.2 stops `helm install --dry-run=client` with `Kubernetes cluster unreachable` when no cluster answers, while Helm 4.3.3 renders it. On both versions `helm upgrade`, with or without `--install`, looks up the release history first, so even its client preview needs a reachable cluster. `helm template RELEASE CHART` needs no cluster on either version, and with a downloaded chart archive as `CHART` it also works offline.

```bash
repo_tmp=$(mktemp -d) && (
rhelm() {
  HELM_CONFIG_HOME="${repo_tmp:?run mktemp above first}/config" \
    HELM_CACHE_HOME="$repo_tmp/cache" \
    HELM_REPOSITORY_CONFIG="$repo_tmp/config/repositories.yaml" \
    HELM_REPOSITORY_CACHE="$repo_tmp/cache/repository" \
    command helm "$@"
}
# Add, update, list, and search in isolated paths
rhelm repo add bitnami https://charts.bitnami.com/bitnami &&
rhelm repo update &&
rhelm repo list &&
rhelm search repo nginx &&
rhelm search repo bitnami/nginx --versions
)
```

The archived `stable` repository (`https://charts.helm.sh/stable`) appears in many older examples, so you should recognize it, but prefer maintained vendor repositories when the task gives you a choice. The repository URL is not where the release lives; it serves the repository index (`index.yaml`), which can reference chart archives hosted there or at another URL. The release lives in a Kubernetes namespace, and that namespace decision follows you through install, list, status, get, history, rollback, and uninstall commands.

Repository cache behavior is easy to overlook because Helm commands feel immediate. A fresh repository add downloads and caches the repository index, while an identical repeated add skips the download. Refresh a previously cached index (as in the isolated repository block above) before searching or installing from a configured repository.

Search results should also be read carefully. A short name like `nginx` can match multiple charts across multiple repositories, and the first result is not automatically the chart required by the task. Use the repository-qualified name, such as `bitnami/nginx`, or pass `--repo` explicitly when installing so the command is unambiguous. If the task provides a chart version, pin it explicitly instead of letting the repository's latest version decide the package.

Installing a chart is a commitment to a release name, chart reference, namespace, and values set. The release name is the handle you will use later, so choose the exact name from the task rather than improvising. The namespace is equally important because Helm scopes releases by namespace; `helm list -n web` and `helm list -n production` can show different worlds even when the cluster has the same chart installed twice.

The commands below are **syntax patterns (mutually exclusive alternatives, not a sequential script)**; on a live install (without `--dry-run=client`), reusing `my-release` fails once that release name exists—a client preview skips the release-history check, so a passing preview does not prove the name is free—and `-f values.yaml` requires creating that file locally first:

```bash
# Pattern: install with default values
helm install my-release nginx --repo https://charts.bitnami.com/bitnami --dry-run=client

# Pattern: install in a namespace, creating it if absent
helm install my-release nginx --repo https://charts.bitnami.com/bitnami -n production --create-namespace --dry-run=client

# Pattern: install with a custom values file (create values.yaml first)
helm install my-release nginx --repo https://charts.bitnami.com/bitnami -f values.yaml --dry-run=client

# Pattern: install with inline values
helm install my-release nginx --repo https://charts.bitnami.com/bitnami --set replicaCount=3 --dry-run=client

# Pattern: install with multiple value overrides
helm install my-release nginx --repo https://charts.bitnami.com/bitnami \
  --set replicaCount=3 \
  --set service.type=NodePort --dry-run=client

# Pattern: dry-run (see what would be rendered; Helm 3 still needs a reachable cluster)
helm install my-release nginx --repo https://charts.bitnami.com/bitnami --dry-run=client

# Pattern: generate a release name automatically
helm install nginx --repo https://charts.bitnami.com/bitnami --generate-name --dry-run=client
```

Use `--generate-name` only when the task does not care about a stable release name. Most assessment and production workflows do care, because follow-up commands must address the release predictably. A generated name can be fine for a throwaway smoke test, but it is a poor fit for a requirement that later says "upgrade the release named `web`" or "rollback `frontend` to revision 1."

Install commands should be written as if someone will need to explain them later. The release name, chart reference, namespace, values file, and inline overrides are the evidence of your intent. A command copied from a tutorial with a different release name may create valid resources while still failing the requirement. A command that names the release and namespace exactly as requested gives you a clean path to later verification.

When a chart creates several objects, do not assume the resource names will all match the release name exactly. Many charts generate names through helpers that combine release name, chart name, fullname overrides, and truncation rules. The Bitnami helper joins release and chart name (`web` becomes `web-nginx`), but uses the release name alone when it already contains the chart name (`my-nginx` stays `my-nginx`). Labels are often more stable for verification than generated names. That is why the lab checks Pods with `app.kubernetes.io/instance=web` rather than assuming a specific Pod prefix.

Listing releases is your orientation step after installation. Use the namespace flag when the task names a namespace, and use `-A` for all namespaces when you are unsure where a release was created. On Helm 4, plain `helm list` already includes every release status and `--all` was removed; on Helm 3, plain `helm list` shows deployed and failed releases only, so add `-a`/`--all` there when you need every status.

```bash
# Pattern: list releases in current namespace (every status on Helm 4; add -a on Helm 3)
helm list

# Pattern: list across all namespaces
helm list -A

# Pattern: list in specific namespace
helm list -n production

# Pattern: filter by status (works on Helm 3 and Helm 4)
helm list --failed
helm list --pending
```

The next layer is inspection before and after install. `helm show` reads chart metadata and default values from the chart source, while `helm get` reads information from an installed release. That distinction prevents a common debugging error: looking at defaults and assuming they are the live values. Defaults are the recipe; release data is the meal that was actually cooked.

```bash
# Pattern: inspect a chart before installing
helm show chart nginx --repo https://charts.bitnami.com/bitnami
helm show values nginx --repo https://charts.bitnami.com/bitnami
helm show all nginx --repo https://charts.bitnami.com/bitnami

# Pattern: inspect an existing release (replace RELEASE with your release name)
helm get values RELEASE
helm get all RELEASE
helm get manifest RELEASE
helm history RELEASE
```

Before running this, what output do you expect from `helm show values nginx --repo https://charts.bitnami.com/bitnami` compared with `helm get values RELEASE` after you install with `--set replicaCount=3`?

<details><summary>Check your prediction</summary>

`helm show values nginx --repo https://charts.bitnami.com/bitnami` prints the chart's default values, whereas `helm get values RELEASE` prints only the user-supplied overrides stored for the release. Add `-a` (`--all`) to `helm get values` when you need every computed value including defaults.
</details>

Namespace targeting is also why Helm and `kubectl` verification commands should be paired. If you install `my-release` into `web`, verify the release with `helm list -n web` and verify the workload with `kubectl get pods -n web`. Keeping the namespace flag consistent makes your transcript easy to audit and prevents you from chasing objects in the wrong place.

If a release appears missing, resist the urge to reinstall immediately. First run `helm list -A` and inspect namespaces, because a second install with the same chart and a different namespace can make cleanup harder. If the release is found elsewhere, decide whether the correct action is uninstalling the mistaken release or reinstalling in the required namespace. The right answer depends on the task, but discovery should come before mutation.

The same principle applies to chart inspection. `helm show values` is useful before installation because it tells you which knobs the chart exposes, but it does not prove what an installed release is using. After installation, switch to `helm get values` and `helm get manifest` so you inspect the release that exists in the cluster. Mixing those two perspectives is a common source of false confidence.

## Values as the Contract Between Chart and Cluster

Values are the contract between the generic chart and the specific cluster state you want. The chart author chooses which knobs exist, and you choose how to set those knobs for this environment. That contract is powerful because it reduces duplication, but it is also where many Helm mistakes begin: a misspelled key can be silently ignored by a template, a string can be parsed as a number, and an upgrade can unintentionally drop a previous override.

Helm applies values in a precedence order, with later and more specific inputs winning. Think of the chart default as the factory setting, the values file as the environment profile, and `--set` as a command-line override—though Helm stores `--set` values with the release, so they can persist into later upgrades that reuse values. The model is simple, but it becomes easy to misuse when you spread important settings across a long shell command that nobody can review.

### Values Hierarchy (Lowest to Highest Priority)

1. Default values in chart (`values.yaml`)
2. Parent chart values
3. Values file passed with `-f`
4. Individual values with `--set`

The hierarchy explains why an inline value wins over a file. It also explains why multiple files are read from left to right, with later files overriding earlier ones when the same key appears. That design lets you keep a base `values.yaml`, layer a `production.yaml`, and still apply a one-off override for a short exercise without editing the file.

### Values File Example (Pattern)

Save this pattern locally (for example as `my-values.yaml`) before using `-f`. `nodeSelector` requires a node carrying that label if forwarded by the chart, and `image` overrides must match the chart's container layout.

```yaml
replicaCount: 3
image:
  repository: bitnami/nginx
  tag: "latest"
  pullPolicy: IfNotPresent
service:
  type: NodePort
  ports:
    http: 80
resources:
  limits: { cpu: 100m, memory: 128Mi }
  requests: { cpu: 50m, memory: 64Mi }
nodeSelector:
  disktype: ssd # Requires a node labeled disktype=ssd
```

The example quotes the tag so YAML treats version strings as strings. Resource quantities must still be valid for the Kubernetes {{exam-version ckad}} API server.

Values are validated only when the chart includes `values.schema.json` or template functions such as `required` reject invalid inputs; Kubernetes then validates the rendered manifests. Because a typo can be ignored silently, inspect defaults, render or dry-run the manifest, and verify the live object.

Secret values deserve caution: Helm release storage keeps rendered manifests and values in Kubernetes storage. Avoid placing real credentials in values files; use your organization's secret workflow instead.

These **install patterns** are mutually exclusive alternatives assuming `my-values.yaml`, `values.yaml`, and `production.yaml` exist locally:

```bash
helm install my-release nginx --repo https://charts.bitnami.com/bitnami -f my-values.yaml --dry-run=client
helm install my-release nginx --repo https://charts.bitnami.com/bitnami -f values.yaml -f production.yaml --dry-run=client     # later file wins
helm install my-release nginx --repo https://charts.bitnami.com/bitnami -f values.yaml --set replicaCount=5 --dry-run=client   # --set wins
```

Values files are usually the safer default for anything you would want to repeat. They are reviewable, diffable, and less error-prone than a long `--set` chain. Inline overrides still matter in CKAD-style tasks because they are fast, but use them for small changes such as replica count, service type, or one named key rather than for a whole environment profile.

There is also a human factor. A values file can be read by someone who does not know the exact shell command that created the release, while a long command may only live in terminal history. When an upgrade fails, a file gives you a stable comparison point: expected values, previous values, and current release values. That comparison is often enough to reveal whether the mistake is an omitted key, a typo, or an intentional change.

These are **`--set` flag fragments** to append to `helm install`, `helm upgrade`, or `helm template` (not standalone Bash commands). Shell quotes only protect characters from Bash, not Helm's `--set` delimiters (`,`, `.`, `{`, `}`): escape literal delimiters with a backslash (`\,`, `\.`) and use `--set-string` to force a scalar like a numeric tag to remain a string:

```text
--set replicaCount=3                              # Simple scalar
--set image.tag=latest                            # Nested key
--set-string image.tag=1.21                       # Force string (no numeric coercion)
--set 'nodeSelector.kubernetes\.io/os=linux'      # Escape Helm delimiters with backslash
--set nodeSelector.disktype=ssd                   # Nested map value
--set replicaCount=3,service.type=NodePort        # Multiple comma-separated values
--set ingress.hosts[0].host=example.com           # List item (indexed array)
```

Pause and predict: if you pass both a values file with `replicaCount: 2` and `--set replicaCount=5` on the same install command, which value wins?

<details><summary>Check your prediction</summary>

The inline `--set replicaCount=5` wins because `--set` has higher precedence than `-f` files. That lets command-line overrides patch a reusable file, though it can also hide settings that reviewers expect to see in version control.
</details>

The design rule is to keep durable intent in a file and temporary intent on the command line. If a setting explains how production should run, put it in a values file. If a setting exists only to complete a lab or test a small change, `--set` is acceptable. This distinction makes upgrades safer because you can reapply the full file instead of reconstructing previous choices from memory.

For CKAD practice, learn both forms instead of choosing one permanently. A time-boxed task may reward a short inline override, while a troubleshooting prompt may require you to open or create a values file. The skill is not "always use files" or "always use `--set`"; the skill is matching the persistence of the configuration to the persistence of the task.

When multiple value sources are involved, write the command in the same order you want Helm to reason about them. Start with broad defaults through files, then add the narrowest override last. If the final result surprises you, simplify the command and render again. Debugging values is much easier when each layer has an identifiable purpose instead of being a pile of unrelated flags.

## Release Lifecycle: Install, Upgrade, Roll Back, and Uninstall

A Helm release has a history, and that history is the reason rollback is possible. The first install creates revision 1. Each upgrade that passes preparation and template rendering creates a later revision (preparation or rendering errors fail before a revision is recorded). A rollback also creates a new revision that points live resources back toward an earlier state; earlier revisions remain until pruned by `--history-max` (default 10) or purged by uninstall.

History is especially helpful when two changes happen close together. Imagine one upgrade changed `replicaCount`, and the next changed the image tag. If Pods start failing after the second change, rolling back to the immediately previous revision may preserve the replica change while undoing the image change. If you instead roll back too far, you may fix the image problem but also undo a valid scaling change. Start with the history table, then compare revision-specific values (`helm get values RELEASE --revision REVISION`) and manifests (`helm get manifest`) because history metadata alone does not show which values changed.

Release descriptions can improve that decision when automation uses them, because they give future operators context beyond a revision number. Even without custom descriptions, the status and updated timestamp can guide your investigation. The key is to read history before action, not after. Once you have rolled back, the history changes again, and the original sequence becomes slightly harder for beginners to interpret.

Upgrades are where values discipline matters most. If you run `helm upgrade` with only one inline value, Helm has to decide what to do with values from the previous release and values from the new chart defaults. The `--reuse-values` flag tells Helm to carry the previous release's values forward and then apply your new overrides, which is often the intended behavior for a small change (use `--reset-then-reuse-values` when also upgrading the chart version to pick up new chart defaults).

These **upgrade patterns** assume `my-release` exists (except `--install`) and `new-values.yaml` was created locally first. All four read the release history, so they need a reachable cluster:

```bash
helm upgrade my-release nginx --repo https://charts.bitnami.com/bitnami --set replicaCount=5 --dry-run=client
helm upgrade my-release nginx --repo https://charts.bitnami.com/bitnami -f new-values.yaml --dry-run=client
helm upgrade --install my-release nginx --repo https://charts.bitnami.com/bitnami --dry-run=client
helm upgrade my-release nginx --repo https://charts.bitnami.com/bitnami --reuse-values --set replicaCount=5 --dry-run=client
```

Stop and think: you run `helm upgrade RELEASE CHART --set replicaCount=5` without `--reuse-values`. What should you check before assuming the release still has every customization from the previous install?

<details><summary>Check your prediction</summary>

Inspect `helm get values RELEASE` and compare it with the values file or flags you intended to preserve. Passing only `--set replicaCount=5` without `--reuse-values` discards earlier custom overrides and resets omitted keys to chart defaults.
</details>

In automated delivery, `helm upgrade --install` is popular because it turns two possible states into one command path. That convenience does not remove the need for explicit values, chart version selection, namespace targeting, and verification. The command answers "should this release exist after the job runs?" It does not answer "did we select the exact package and configuration intended for this environment?"

Helm also has failure-management flags that can change the operational result of an upgrade, but you should understand the release model before relying on them. On Helm 4, `--rollback-on-failure` and `--force-replace` replace Helm 3's `--atomic` and `--force` (which remain deprecated aliases on Helm 4.3.3). Automated rollback is not a substitute for reading history, status, and Kubernetes events when a deployment fails.

Rollback should be deliberate, not a reflex. First read history, identify the revision that corresponds to the last known good state, and then roll back to that revision. If you omit the revision, Helm rolls back to the previous revision, which is convenient when you know the last upgrade is the only problem and risky when several changes have happened quickly. The previews below require an existing `my-release` (and revision `2` for Option A). They print `Rollback was a success!` although nothing changed. Helm 3 accepts only the bare `--dry-run` here; Helm 4 accepts it with a deprecation warning and prefers `--dry-run=client`:

```bash
helm history my-release              # Inspect history first
helm rollback my-release 2 --dry-run # Option A: specific revision
helm rollback my-release --dry-run   # Option B: immediately previous revision
```

Uninstalling removes the release's Kubernetes resources, while `--keep-history` retains release metadata. Because plain uninstall purges history immediately, these are **mutually exclusive alternatives** targeting an existing `my-release`. The previews print `release "my-release" uninstalled`, yet the release stays:

```bash
helm uninstall my-release --dry-run                  # Option A: purge release and history
helm uninstall my-release --keep-history --dry-run   # Option B: remove resources, keep history
helm uninstall my-release -n production --dry-run    # Target a specific namespace
```

The quickest complete workflow is install, verify, upgrade, verify, rollback only if needed, verify again, and clean up and verify removal when the task is done. Notice that verification appears after every state-changing command. Helm can tell you whether the release operation ran, but Kubernetes tells you whether the Pods, Services, labels, and events match the desired state.

One more lifecycle detail matters for cleanup: uninstalling a release is not the same as deleting every object that ever touched the application. Charts can use hooks, retain policies, persistent volumes, or CRDs that need separate handling depending on chart design. For this module's nginx exercises, normal uninstall is enough, but the habit of checking remaining resources is valuable when you later work with databases or operators.

If a chart includes CRDs, understand that Helm has special behavior around installing and upgrading them. Many application charts avoid this complexity, but platform charts and operators often depend on it. The practical takeaway for CKAD-level work is to recognize when a chart creates ordinary namespaced workloads versus cluster-scoped supporting resources. That recognition affects cleanup, permissions, and what namespace flags can actually control.

### Scenario 1: Install and Configure (Worked Pattern)

These three scenarios are illustrative patterns; the verified cluster lab starts in **Hands-On Exercise** below.

```bash
helm install my-nginx nginx --repo https://charts.bitnami.com/bitnami \
  --set replicaCount=2 --set service.type=ClusterIP -n web --create-namespace --dry-run=client
```

`--dry-run=client` creates no release or namespace, so inspect the rendered manifest here (Helm 3.22.2 needs a reachable cluster even for this preview; `helm template` does not). Read the Deployment name from it before you write a rollout check: it is `my-nginx`, because the release name already contains `nginx`. In a practice cluster where you drop `--dry-run=client`, `--create-namespace` does not replace explicit namespace discipline: every follow-up check (`helm list -n web`, `kubectl rollout status deployment/my-nginx -n web --timeout=180s`, `kubectl get deployment,pods -n web -l app.kubernetes.io/instance=my-nginx`) must repeat `-n web` so release and workload checks line up.

### Scenario 2: Upgrade and Rollback (Worked Pattern)

These previews target an existing `my-nginx` release in `-n web` (created without `--dry-run=client`): `upgrade`, `rollback` (revision `1`), and `uninstall` all read that release.

```bash
# Inspect an existing release before previewing changes
helm list -n web
helm get values my-nginx -n web
helm history my-nginx -n web

# Preview upgrade, rollback (to existing revision 1), and uninstall
helm upgrade my-nginx nginx --repo https://charts.bitnami.com/bitnami --reuse-values --set replicaCount=3 -n web --dry-run=client
helm rollback my-nginx 1 -n web --dry-run
helm get manifest my-nginx -n web --revision 1   # what the rollback would restore
helm uninstall my-nginx -n web --dry-run
```

Only the `upgrade` preview renders a new manifest. The `rollback` and `uninstall` previews print `Rollback was a success!` and `release "my-nginx" uninstalled` as a real run does, but they show no manifest and change nothing: `helm history my-nginx -n web` lists the same revisions as before. To see what a rollback would restore, read the stored manifest of revision `1`. In a practice cluster, drop `--dry-run=client`/`--dry-run` before verifying live rollouts (`kubectl rollout status deployment/my-nginx -n web --timeout=180s`), new revisions (`helm history my-nginx -n web`), or removal (`helm list -n web`). This upgrade changes only `replicaCount` intentionally because `--reuse-values` carries forward `service.type=ClusterIP` (an unpinned chart version or chart-generated fields such as self-signed TLS certificates can still change). Omitting `--reuse-values` when passing only `--set replicaCount=3` re-applies chart defaults for omitted keys (for example, `service.type` reverts to `LoadBalancer`). Always check values and history before rolling back.

### Scenario 3: Inspect Before Install (Worked Pattern)

```bash
helm show values nginx --repo https://charts.bitnami.com/bitnami | grep -nE '^(replicaCount|service):|^  type:'
helm install test-nginx nginx --repo https://charts.bitnami.com/bitnami --dry-run=client | grep -nE '^(kind:|  name:|  type:|  replicas:)'
helm install test-nginx nginx --repo https://charts.bitnami.com/bitnami --dry-run=server
```

Inspect the values and the rendered manifests. `--dry-run=server` also asks the cluster whether it knows every resource kind and whether an object with the same name already exists outside the release. It does not send the objects to the API server, so a wrong field type, a quota, or an admission policy stays unnoticed. For those checks use `helm template test-nginx nginx --repo https://charts.bitnami.com/bitnami | kubectl apply --dry-run=server -f -`; the target namespace must exist. In a practice cluster, drop `--dry-run=server` to install `test-nginx`, then check `kubectl rollout status deployment/test-nginx --timeout=180s` and clean up with `helm uninstall`. Use `grep` rather than `head` when searching chart defaults (`head` shows only a prefix and can omit target keys), and use the same release name in the dry run and install so generated names and labels match. For `install` and `upgrade`, use `--dry-run=client` or `--dry-run=server` on both Helm 3 and Helm 4 (a bare `--dry-run` is deprecated on Helm 4), and avoid pasting dry-run output containing rendered Secrets.

Pin chart versions whenever reproducibility matters: installing without a pinned version—even when "latest" is requested—allows different packages over time, and reproducibility also requires accounting for generated values such as certificates.

## Chart Structure and Debugging Workflow

You do not need to author a complete chart for this module, but chart structure explains what you are inspecting. `Chart.yaml` describes metadata, `values.yaml` defines defaults, `templates/` holds the Kubernetes manifests with template expressions, and `charts/` stores dependencies. When Helm renders, it reads those pieces together and produces ordinary manifests that the Kubernetes API server can validate.

```
my-chart/
├── Chart.yaml          # Chart metadata
├── values.yaml         # Default configuration
├── charts/             # Dependency charts
├── templates/          # Kubernetes manifests
│   ├── deployment.yaml
│   ├── service.yaml
│   ├── _helpers.tpl    # Template helpers
│   └── NOTES.txt       # Post-install notes
└── README.md
```

The tree also explains why debugging should move from broad to specific. First ask whether the release exists in the expected namespace. Then ask what values Helm stored. Then render or retrieve the manifest and compare the generated resource fields with the task. Finally, use `kubectl` to inspect the live objects and events because runtime failures can originate in application code, image pulls, kubelet checks, or controller reconciliation—not the chart package alone.

Template helpers are worth recognizing even if you never edit them in this module. Files such as `_helpers.tpl` often define names, labels, and selector fragments reused across multiple templates. If a generated Deployment and Service share a selector, that consistency may come from a helper. If labels look different from what you expected, the helper is one reason the chart may produce names that do not exactly mirror the release name.

`NOTES.txt` is another chart file with operational value. It does not create Kubernetes objects, but it can print useful post-install instructions, service URLs, test commands, or chart-specific caveats. When a release installs successfully and you do not know how to reach it, `helm get notes` can be faster than guessing which Service port or label the chart author intended you to use.

Pause and predict: what happens if you run `helm install RELEASE CHART` in the `default` namespace, then later run `helm list -n production`?

<details><summary>Check your prediction</summary>

`RELEASE` will not appear in `helm list -n production` because Helm release records are namespace-scoped. During the exam, a correct release in the wrong namespace fails a namespaced requirement; use `helm list -A` to locate it.
</details>

These **troubleshooting patterns** target an existing release (run `helm uninstall STUCK_RELEASE` only after `helm list --pending` identifies one):

```bash
helm list --pending
helm uninstall STUCK_RELEASE --dry-run
helm get manifest RELEASE | kubectl apply --dry-run=server -f -
helm template RELEASE nginx --repo https://charts.bitnami.com/bitnami --debug
helm status RELEASE
```

Validating `helm get manifest` with `kubectl apply --dry-run=server` catches schema and admission issues on the stored manifest without mutating the cluster. Avoid hand-editing Helm-managed objects with `kubectl edit`: later Helm upgrades re-render from chart and values and can overwrite manual edits.

```bash
helm get notes RELEASE                                     # Requires an existing release
helm template RELEASE nginx --repo https://charts.bitnami.com/bitnami
helm install RELEASE nginx --repo https://charts.bitnami.com/bitnami --dry-run=client --debug
```

`helm template` and `helm install --dry-run=client --debug` check rendering only (on Helm 3.22.2 the second one needs a reachable cluster). Neither they nor Helm's own `--dry-run=server` exercise live API admission; pipe the manifest to `kubectl apply --dry-run=server -f -` for that, as above. `helm get notes` requires an existing release (or one kept with `--keep-history`) and prints post-install hints.

A practical debugging sequence for CKAD work is: list the release, get status, get values, get manifest, inspect Kubernetes objects by label, then read events from a failing Pod. Do not start by changing values blindly. The fastest fix is usually the one that proves whether the failure is chart selection, namespace scope, values precedence, rendered YAML, or runtime behavior.

The same sequence works when the release status itself is pending or failed. Pending states can come from hooks, waiting behavior, unavailable resources, or interrupted operations, so read `helm status` before cleanup. If you decide to uninstall a stuck release, verify whether any Pods, Jobs, or Services remain afterward. Cleanup without inspection can hide useful evidence or leave objects that interfere with the next install.

Finally, keep command output scoped. `helm get all` can be useful, but it may be noisy, and noisy output burns exam time. Use the narrow command first: values when debugging configuration, manifest when debugging rendered YAML, notes when looking for access instructions, and history when recovering a previous state. The right narrow command gives you a cleaner answer than a broad dump you have to skim.

## Patterns & Anti-Patterns

Patterns and anti-patterns are useful only when they change your next command. For Helm, the difference between a reliable workflow and a fragile one is usually not the syntax of `helm install`; it is whether the operator keeps values reviewable, namespaces explicit, and verification connected to both Helm and Kubernetes state. The table below turns those habits into decision rules you can apply during labs and real deployments.

| Pattern | When to Use It | Why It Works | Scaling Consideration |
|---------|----------------|--------------|-----------------------|
| Values file as environment contract | Repeated installs or upgrades for dev, staging, or production | Keeps durable settings reviewable and reproducible | Store files with the application or platform repo so chart upgrades can be reviewed |
| Namespace-explicit commands | Any task outside `default` or any multi-team cluster | Prevents release lookup and workload verification from drifting apart | Use scripts or CI variables to pass the namespace consistently |
| Inspect before mutate | Unknown chart, unclear defaults, or high-risk upgrade | `helm show values`, dry run, and template output expose generated intent | Add render validation to pipelines before cluster changes |
| History-first rollback | Failed upgrade or suspected bad release revision | Avoids rolling back to the wrong revision under pressure | Keep release descriptions meaningful when automation performs upgrades |

| Anti-pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Long unrepeated `--set` chains | Important settings disappear from review and are easy to mistype | Move durable settings into a values file and reserve `--set` for small overrides |
| Listing without namespace context | A valid release appears missing, or the wrong release is inspected | Use `helm list -A` for discovery, then repeat `-n NAMESPACE` on focused commands |
| Treating Helm success as app health | The release exists while Pods crash, stay pending, or fail readiness | Pair Helm checks with `kubectl get pods`, `kubectl describe`, and label-based selectors |
| Rollback without history | Recovery targets the wrong revision or hides the original failure | Run `helm history` and choose the revision intentionally |

The senior habit underneath both tables is evidence sequencing. Helm has enough commands that you can always run another command, but another command is not automatically useful. Choose the command that narrows the failure domain: repository, chart, values, release history, rendered manifest, or live Kubernetes object. When each step has a purpose, Helm becomes fast instead of noisy.

## Decision Framework

Use this framework when a task gives you a Helm release and asks for a change or diagnosis. Start by identifying whether the release already exists, then decide whether you are reading, rendering, mutating, or recovering. The table is intentionally command-oriented because under time pressure you need a small set of reliable moves, not a philosophical taxonomy of package managers.

| Situation | First Command | Follow-up Command | Decision Rule |
|-----------|---------------|-------------------|---------------|
| You do not know where the release lives | `helm list -A` | `helm status RELEASE -n NAMESPACE` | Discover globally, then work in the exact namespace |
| You need default chart options | `helm show values CHART` | `helm show chart CHART` | Read chart defaults before choosing override keys |
| You need live release settings | `helm get values RELEASE -n NAMESPACE` | `helm get manifest RELEASE -n NAMESPACE` | Inspect stored release state, not just chart defaults |
| You need a first deployment | `helm install RELEASE CHART -n NAMESPACE` | `kubectl get pods -n NAMESPACE` | Install (add `--create-namespace` if the namespace does not exist yet), then verify workload objects in Kubernetes |
| You need install-or-upgrade automation | `helm upgrade --install RELEASE CHART -n NAMESPACE` | `helm history RELEASE -n NAMESPACE` | Installs if absent, or upgrades (creating a new revision) if present; pass the same namespace on both commands |
| You need a small change | `helm upgrade RELEASE CHART --reuse-values --set KEY=VALUE -n NAMESPACE` | `helm get values RELEASE -n NAMESPACE` | Carry forward prior settings unless you intentionally replace them |
| You need recovery | `helm history RELEASE -n NAMESPACE` | `helm rollback RELEASE REVISION -n NAMESPACE` | Pick the known-good revision, then verify Pods and Services |

The framework also tells you when Helm is the wrong first tool. If Pods are already created and failing image pulls, start with Kubernetes events after confirming the release exists. If the Service is unreachable, inspect the generated Service and the selected Pods. If the release itself is pending or failed, stay in Helm long enough to read status and manifest, then cross-check the Kubernetes objects that Helm created.

Pause and decide: a one-time lab asks you to set `replicaCount=3`, while your production deployment needs replicas, resource requests, service type, node selector, and image tag. Which approach should you choose for each and why?

<details><summary>Check your decision</summary>

Use `--set` for the one-time lab because the override is small and disposable. Use a values file for the production deployment because those settings define durable operational intent that should be reviewed, diffed, and reapplied cleanly.
</details>

## Did You Know?

- **Helm 3 removed Tiller.** Helm 2 used a server-side component called Tiller that commonly required broad cluster permissions, while Helm 3 and later use the user's Kubernetes credentials directly from the client workflow.
- **Helm 4 is the current major line in the official documentation.** Helm 4 defaults new releases to server-side apply while upgraded Helm 3 releases keep client-side apply unless changed; `helm list` now includes every status by default without `--all`, and `--wait` defaults to the `watcher` strategy when passed alone.
- **`helm upgrade --install` is an install-or-upgrade operation, not guaranteed idempotent.** It installs when the release does not exist and runs an upgrade when it does—creating a new revision and potentially changing generated resources such as self-signed TLS Secrets.
- **Helm stores release history in Kubernetes storage.** The default driver stores revisions as Secrets, which is why rollback can target older revisions and why namespace scope matters for release discovery.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Stale repository index | A previously cached repository index can go stale over time (even though a fresh repository add downloads the current index) | Refresh the index as shown in the isolated repository block above before relying on search results |
| Wrong namespace | Helm commands default to the current namespace, while the task may require `web`, `production`, or another target | Use `-n NAMESPACE` consistently and use `helm list -A` when discovering an unknown release |
| `--set` typos | Chart values are key-based, so a misspelled path may not change the rendered field you intended | Check `helm show values`, run a dry run, and inspect `helm get values` after installation |
| Forgetting `--reuse-values` | An upgrade meant to change one field can lose previous customizations when the full desired values are not supplied | Use a complete values file or add `--reuse-values` for small follow-up changes |
| Not checking history before rollback | The previous revision might not be the last known good state after multiple changes | Run `helm history` and rollback to a specific revision when the target matters |
| Confusing chart defaults with release values | `helm show values` reads the chart, not the installed release | Use `helm get values RELEASE -n NAMESPACE` for stored user inputs, add `-a` for computed values, and check `kubectl` for live cluster state |
| Treating rendered YAML as runtime proof | A manifest can be valid while Pods fail image pulls, scheduling, or readiness | Pair `helm get manifest` with `kubectl get pods`, `kubectl describe`, and events |

## Quiz

<details>
<summary>Question 1: Your CI/CD pipeline needs to deploy a chart that may or may not already be installed in the cluster. It should install on first run and upgrade on later runs without failing on an existing release. What Helm pattern should you use?</summary>

Use `helm upgrade --install RELEASE CHART --dry-run=client` to preview (drop `--dry-run=client` in a live deployment) with the correct namespace and values inputs. The `--install` flag runs an install when the release is absent and an upgrade when it already exists—note that it is not guaranteed idempotent because repeated runs create new revisions and can regenerate dynamic resources such as self-signed TLS Secrets. A plain `helm install` would fail after the first run, while a plain `helm upgrade` would fail before the release exists. Pin the chart version and pass an explicit values file rather than depending on changing repository defaults.
</details>

<details>
<summary>Question 2: A teammate upgraded a release with <code>helm upgrade RELEASE CHART --set replicaCount=5</code>, and now <code>service.type</code> has gone back to the chart default instead of the earlier <code>ClusterIP</code> value. What should you diagnose and how should future upgrades be written?</summary>

Diagnose the release values first with `helm get values RELEASE -n NAMESPACE` and compare them with the values file or install command that created the previous revision. The likely mistake is that the upgrade supplied only one inline value and did not carry forward the earlier custom settings. Future upgrades should use a complete values file or use `--reuse-values` when applying a small additional override. Rolling back can restore the previous revision, but the durable fix is making the desired values explicit.
</details>

<details>
<summary>Question 3: During an exam task, the release <code>web-prod</code> exists in the <code>frontend</code> namespace, but <code>helm get values web-prod</code> returns a release-not-found error. What should you check before changing the chart?</summary>

Check namespace scope before changing anything. Helm releases are namespaced, so the command should be `helm get values web-prod -n frontend` unless your current context already points there. Use `helm list -A` when you are unsure where the release lives, then repeat the discovered namespace on status, values, history, rollback, and uninstall commands. Running `helm install` or `helm upgrade --install` before confirming namespace context wastes time and can create a second release in the wrong namespace.
</details>

<details>
<summary>Question 4: You installed a chart and the Pods are crash-looping. You need to inspect the exact Kubernetes YAML that Helm generated and then decide whether the problem is rendering or runtime behavior. What sequence should you use?</summary>

Start with `helm get manifest RELEASE -n NAMESPACE` to retrieve the rendered YAML stored for the release. If the manifest looks suspicious, validate or render again with `helm template` or a dry run using the same values. If the manifest is correct, switch to Kubernetes checks such as `kubectl get pods -n NAMESPACE` and `kubectl describe pod` to read events, container state, and readiness details. Helm can show what it submitted, but Kubernetes explains why the workload is not healthy.
</details>

<details>
<summary>Question 5: You need to deploy nginx into a new <code>checkout</code> namespace as release <code>api-gw</code> with three replicas and an internal service. Which parts of the command protect you from the two most common namespace mistakes?</summary>

Use both `-n checkout` and `--create-namespace`, for example `helm install api-gw nginx --repo https://charts.bitnami.com/bitnami --set replicaCount=3 --set service.type=ClusterIP -n checkout --create-namespace --dry-run=client`. Without `-n checkout`, the release lands in the current namespace (`default`); without `--create-namespace`, installing into an absent namespace fails. After a live install (without `--dry-run=client`), verify with `helm list -n checkout` and `kubectl rollout status deployment/api-gw-nginx -n checkout`.
</details>

<details>
<summary>Question 6: An upgrade failed, and a teammate wants to immediately run <code>helm rollback RELEASE</code> with no revision argument. What information should you gather first, and when is the shorthand acceptable?</summary>

Run `helm history RELEASE -n NAMESPACE` first so you can see the revision sequence and identify the last known good state. The no-revision shorthand is acceptable only when you are confident that the immediately previous revision is the desired target. If several upgrades or rollbacks happened recently, an explicit revision is safer because it avoids recovering to another bad state. After rollback, verify both Helm status and Kubernetes workload health.
</details>

<details>
<summary>Question 7: You are choosing between a values file and <code>--set</code> for a deployment that includes resources, service type, image tag, node selector, and replica count. Which approach should you choose and why?</summary>

Choose a values file for that deployment because the configuration is durable, multi-key, and worth reviewing as a complete environment contract. A long `--set` command is easy to mistype and hard to reconstruct during the next upgrade. Inline overrides are still useful for small, temporary changes such as one replica adjustment in a lab. For the larger deployment, store the values file, install or upgrade with `-f`, and inspect the release values afterward.
</details>

## Hands-On Exercise

Use a fresh Bash shell (4.2+), Docker, kind `v0.33.0`, and `kubectl` `1.36`–`1.38`. Setup creates a private Kubernetes {{exam-version ckad}} kind cluster, verifies Helm `v4.3.3` by SHA-256, and uses `bitnami/nginx` `25.2.22`. The hosted Killercoda lab has its own instructions. Draft each task and drill before opening its solution.

### Setup

Defines `lk` (cluster-scoped `kubectl`), `lh` (isolated `helm`), `ready` (rollout wait), `start_lab`, and `cleanup_lab`. A second `start_lab` refuses while a cluster is recorded; after a failed start, run `cleanup_lab` in this shell. In a new terminal these functions do not exist: `lh: command not found` or `lk: command not found` means that nothing ran, so return to the Setup terminal.

```bash
lk() {
  [[ -n ${HELMLAB_DIR:-} && -n ${HELMLAB_NODE:-} && -f $HELMLAB_DIR/kubeconfig ]] || { echo "Run Setup first." >&2; return 1; }
  command kubectl --kubeconfig "$HELMLAB_DIR/kubeconfig" --cache-dir "$HELMLAB_DIR/cache" --context "kind-$HELMLAB_CLUSTER" "$@"
}
lh() {
  [[ -n ${HELMLAB_DIR:-} && -x $HELMLAB_DIR/bin/helm && -f $HELMLAB_DIR/kubeconfig ]] || { echo "Run Setup first." >&2; return 1; }
  HELM_CONFIG_HOME="$HELMLAB_DIR/helm/config" HELM_CACHE_HOME="$HELMLAB_DIR/helm/cache" HELM_DATA_HOME="$HELMLAB_DIR/helm/data" \
    KUBECACHEDIR="$HELMLAB_DIR/cache" command "$HELMLAB_DIR/bin/helm" --kubeconfig "$HELMLAB_DIR/kubeconfig" --kube-context "kind-$HELMLAB_CLUSTER" "$@"
}
ready() { local ns=${2:-default}; lk rollout status "deployment/$1-nginx" -n "$ns" --timeout=180s; }
start_lab() {
  [[ ! -v HELMLAB_DIR ]] || { echo "Lab already recorded in this shell ($HELMLAB_CLUSTER); run cleanup_lab first." >&2; return 1; }
  local minor os arch sha archive
  minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
  [[ -n $minor && $minor -ge 36 && $minor -le 38 ]] || { echo "kubectl client minor '${minor:-unknown}' is outside 1.36-1.38." >&2; return 1; }
  [[ -z $(compgen -e HELM_) ]] || { echo "Unset exported HELM_ variables first: $(compgen -e HELM_ | paste -s -d ' ' -)." >&2; return 1; }
  case "$(uname -s):$(uname -m)" in
    Linux:x86_64)              os=linux  arch=amd64 sha=6cdf79e68da335e67f615c89c9ff090ff4733dbfef5ee8fd5f93ffbdd7460656 ;;
    Linux:aarch64|Linux:arm64) os=linux  arch=arm64 sha=4df87b2eb63600185b960efb3eb16524e4cc50a0165555943639fae4ca462637 ;;
    Darwin:x86_64)             os=darwin arch=amd64 sha=5507653dc84c6df03802241446486777b421737ea15cf16f5bc59db8b31244fe ;;
    Darwin:arm64)              os=darwin arch=arm64 sha=f9159afca8952e25e7fd4f9b74b07cb402b11a6c38c5366f930cfd2ef27f5462 ;;
    *) echo "Unsupported platform $(uname -s) $(uname -m)." >&2; return 1 ;;
  esac
  HELMLAB_DAEMON=$(docker info --format '{{.ID}}' 2>/dev/null) && [[ -n $HELMLAB_DAEMON ]] || { unset HELMLAB_DAEMON; echo "Cannot identify Docker daemon." >&2; return 1; }
  HELMLAB_DIR=$(mktemp -d /tmp/ckad-helm.XXXXXXXX) || { unset HELMLAB_DIR HELMLAB_DAEMON; echo "Cannot create private directory." >&2; return 1; }
  HELMLAB_CLUSTER=ckad-helm-$(printf %s "${HELMLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  archive="helm-v4.3.3-${os}-${arch}.tar.gz"
  unset HELMLAB_NODE
  if ! curl -fsSL -o "$HELMLAB_DIR/$archive" "https://get.helm.sh/$archive" ||
     ! { if command -v sha256sum >/dev/null 2>&1; then (cd "$HELMLAB_DIR" && printf '%s  %s\n' "$sha" "$archive" | sha256sum -c -);
         elif command -v shasum >/dev/null 2>&1; then (cd "$HELMLAB_DIR" && printf '%s  %s\n' "$sha" "$archive" | shasum -a 256 -c -);
         else echo "Neither sha256sum nor shasum found." >&2; false; fi; } ||
     ! { tar -xzf "$HELMLAB_DIR/$archive" -C "$HELMLAB_DIR" "${os}-${arch}/helm" && mkdir -p "$HELMLAB_DIR/bin" &&
         mv "$HELMLAB_DIR/${os}-${arch}/helm" "$HELMLAB_DIR/bin/helm" && rm -rf -- "$HELMLAB_DIR/${os}-${arch}" "$HELMLAB_DIR/$archive"; } ||
     [[ $("$HELMLAB_DIR/bin/helm" version --template '{{.Version}}') != v4.3.3 ]]; then
    echo "Helm v4.3.3 install or checksum check failed; removing $HELMLAB_DIR." >&2
    rm -rf -- "$HELMLAB_DIR/bin" "$HELMLAB_DIR/${os}-${arch}" "$HELMLAB_DIR/$archive" && rmdir -- "$HELMLAB_DIR" 2>/dev/null || true
    unset HELMLAB_DIR HELMLAB_CLUSTER HELMLAB_DAEMON HELMLAB_NODE; return 1
  fi
  if ! KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$HELMLAB_CLUSTER" --kubeconfig "$HELMLAB_DIR/kubeconfig" --wait 180s \
       --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5; then
    echo "Cluster start failed. Run cleanup_lab to remove partial files." >&2; return 1
  fi
  HELMLAB_NODE=$(docker inspect --format '{{.Id}}' "$HELMLAB_CLUSTER-control-plane" 2>/dev/null) && [[ -n $HELMLAB_NODE ]] || {
    unset HELMLAB_NODE; echo "Cannot identify node container. Inspect before running cleanup_lab." >&2; return 1; }
  lk version && lh version --template '{{.Version}}{{"\n"}}' &&
    lh repo add bitnami https://charts.bitnami.com/bitnami && lh repo update || { echo "Cluster check or repo setup failed. Run cleanup_lab." >&2; return 1; }
}
cleanup_lab() {
  [[ -v HELMLAB_DIR ]] || { echo "Nothing left to clean up."; return 0; }
  local cluster names f
  [[ $HELMLAB_DIR =~ ^/tmp/ckad-helm\.[[:alnum:]]{8}$ ]] || { echo "Unexpected lab directory ($HELMLAB_DIR); nothing removed." >&2; return 1; }
  cluster=ckad-helm-$(printf %s "${HELMLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  [[ ${HELMLAB_CLUSTER:-} == "$cluster" ]] || { echo "Cluster name mismatch; nothing removed." >&2; return 1; }
  if [[ -z ${HELMLAB_DAEMON:-} || $(docker info --format '{{.ID}}' 2>/dev/null) != "$HELMLAB_DAEMON" ]]; then
    echo "Docker daemon changed; reconnect to ${HELMLAB_DAEMON:-unknown} and retry cleanup_lab." >&2; return 1
  fi
  names=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || { echo "Cannot list kind clusters; retry cleanup_lab." >&2; return 1; }
  if grep -Fxq "$cluster" <<<"$names"; then
    [[ -n ${HELMLAB_NODE:-} && $(docker inspect --format '{{.Id}}' "$cluster-control-plane" 2>/dev/null) == "$HELMLAB_NODE" ]] || {
      echo "No matching node ID for $cluster; verify ownership before manual deletion." >&2; return 1; }
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$cluster" --kubeconfig "$HELMLAB_DIR/kubeconfig" || {
      echo "Cluster deletion failed; retry cleanup_lab." >&2; return 1; }
    names=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) && ! grep -Fxq "$cluster" <<<"$names" || {
      echo "Cannot confirm cluster deletion; retry cleanup_lab." >&2; return 1; }
  fi
  for f in kubeconfig kubeconfig.lock cache helm bin values.yaml prod-values.yaml; do
    [[ ! -e $HELMLAB_DIR/$f ]] || rm -rf -- "$HELMLAB_DIR/$f" || { echo "Cannot remove $f." >&2; return 1; }
  done
  rmdir -- "$HELMLAB_DIR" || { echo "Check $HELMLAB_DIR for extra files, move them out, and retry cleanup_lab." >&2; return 1; }
  echo "Cleaned up $cluster"
  unset HELMLAB_DIR HELMLAB_CLUSTER HELMLAB_DAEMON HELMLAB_NODE
}
start_lab
```

### Task 1: Inspect and Install

Find `replicaCount` and `service.type` in `bitnami/nginx` `25.2.22`, deploy release `web` with two replicas and a `ClusterIP` service, wait for the rollout, and verify Helm release state, cluster version, Deployment readiness, and Pods.

<details><summary>Task 1 solution</summary>

```bash
lh show values bitnami/nginx --version 25.2.22 | grep -nE '^(replicaCount|service):|^  type:'
lh install web bitnami/nginx --version 25.2.22 --set replicaCount=2 --set service.type=ClusterIP
ready web
lh list
lk version
lk get deployment web-nginx
lk get pods -l app.kubernetes.io/instance=web
```

`grep` finds `replicaCount` and `service.type` reliably (`head` can omit them). `kubectl version` replaces the removed `--short` flag. Pod discovery depends on the chart's actual `app.kubernetes.io/instance=web` label and waiting for `rollout status` (`2/2` Ready).
</details>

### Task 2: Upgrade

Upgrade `web` to three replicas while keeping the `ClusterIP` service override, wait for the rollout, and check history, stored values, Deployment readiness, and Pods.

<details><summary>Task 2 solution</summary>

```bash
lh upgrade web bitnami/nginx --version 25.2.22 --reuse-values --set replicaCount=3
ready web
lh history web
lh get values web
lk get deployment web-nginx
lk get pods -l app.kubernetes.io/instance=web
```

`lh history web` adds revision 2, `lh get values web` keeps both `replicaCount: 3` and `service.type: ClusterIP`, and `web-nginx` reaches `3/3` Ready.
</details>

### Task 3: Rollback

Inspect `web` history first, roll back to revision 1, wait for the rollout, and verify stored values, history, and ready replicas.

<details><summary>Task 3 solution</summary>

```bash
lh history web
lh rollback web 1
ready web
lh get values web
lh history web
lk get deployment web-nginx
lk get pods -l app.kubernetes.io/instance=web
```

Rollback creates revision 3 (`Rollback to 1`), restores `replicaCount: 2` and `service.type: ClusterIP`, and reconciles `web-nginx` back to `2/2` Ready.
</details>

### Task 4: Cleanup

Uninstall release `web` and verify that neither the Helm release nor its Deployment remains.

<details><summary>Task 4 solution</summary>

```bash
lh uninstall web
lh list
lk get deployment -l app.kubernetes.io/instance=web
```
</details>

### Practice Drills

Run these drills in the same cluster to build command fluency. Solve each drill before opening its closed solution.

### Drill 1: Repository Management (Target: 2 minutes)

Re-add `bitnami` to observe how Helm handles an identical entry, refresh the repository index, search for `mysql` charts, and list configured repositories.

<details><summary>Drill 1 solution</summary>

```bash
lh repo add bitnami https://charts.bitnami.com/bitnami
lh repo update
lh search repo mysql
lh repo list
```

Because Setup already added `bitnami`, the identical `repo add` skips downloading; `repo update` refreshes the cache and `search repo mysql` lists matching charts.
</details>

### Drill 2: Basic Install (Target: 2 minutes)

Install `bitnami/nginx` `25.2.22` as `drill2`, wait for its Deployment, inspect release listing and status, and uninstall it.

<details><summary>Drill 2 solution</summary>

```bash
lh install drill2 bitnami/nginx --version 25.2.22
ready drill2
lh list
lh status drill2
lk get deployment drill2-nginx
lh uninstall drill2
```
</details>

### Drill 3: Install with Values (Target: 3 minutes)

Save `$HELMLAB_DIR/values.yaml` with `replicaCount: 2` and `service.type: ClusterIP`, install `drill3` from it, wait for readiness, verify both stored Helm values and the live Deployment and Service, and uninstall `drill3`.

<details><summary>Drill 3 solution</summary>

```bash
cat << 'EOF' > "${HELMLAB_DIR:?run Setup first}/values.yaml"
replicaCount: 2
service:
  type: ClusterIP
EOF
lh install drill3 bitnami/nginx --version 25.2.22 -f "$HELMLAB_DIR/values.yaml"
ready drill3
lh get values drill3
lk get deployment,svc drill3-nginx
lh uninstall drill3
```

`lh get values` checks stored inputs only; `lk get deployment,svc` confirms the live Deployment (`2/2`) and Service (`ClusterIP`) applied them.
</details>

### Drill 4: Install-or-Upgrade and Rollback (Target: 4 minutes)

Deploy `drill4` with `helm upgrade --install` (`replicaCount=1`, `service.type=ClusterIP`), run the exact same command a second time to observe its revision behavior, upgrade to three replicas, check history, roll back to revision 1, verify values and readiness, and uninstall `drill4`.

<details><summary>Drill 4 solution</summary>

```bash
lh upgrade --install drill4 bitnami/nginx --version 25.2.22 --set replicaCount=1 --set service.type=ClusterIP
ready drill4
lh upgrade --install drill4 bitnami/nginx --version 25.2.22 --set replicaCount=1 --set service.type=ClusterIP
ready drill4
lh status drill4
lh upgrade drill4 bitnami/nginx --version 25.2.22 --reuse-values --set replicaCount=3
ready drill4
lh history drill4
lh rollback drill4 1
ready drill4
lh get values drill4
lk get deployment drill4-nginx
lh uninstall drill4
```

Repeating `upgrade --install` advances `drill4` to revision 2 (and regenerates its TLS Secret), showing why it is install-or-upgrade rather than guaranteed idempotent.
</details>

### Drill 5: Namespace Operations (Target: 3 minutes)

Record whether `helm-test` already exists before installing `drill5` into it with `--create-namespace`. Wait for readiness, inspect release and Pods in `helm-test`, uninstall `drill5`, and delete `helm-test` only if this drill created it.

<details><summary>Drill 5 solution</summary>

```bash
if lk get namespace helm-test >/dev/null 2>&1; then drill5_ns_created=false; else drill5_ns_created=true; fi
lh install drill5 bitnami/nginx --version 25.2.22 -n helm-test --create-namespace
ready drill5 helm-test
lh list -n helm-test
lk get deployment,pods -n helm-test
lh uninstall drill5 -n helm-test
if [[ $drill5_ns_created == true ]]; then lk delete namespace helm-test; else echo "Kept pre-existing namespace helm-test."; fi
```
</details>

### Drill 6: Multi-Replica Values-File Scenario (Target: 6 minutes)

Deploy `prod-web` with three replicas, `NodePort` `30080`, and per-container CPU/memory requests and limits. Replicas, `NodePort`, and container limits are a CKAD values-file pattern—not production readiness alone. `NodePort` binds a node port (`30000`–`32767` by default), but external access still requires reachable nodes, permitted firewall ports, and ready EndpointSlices; `--dry-run=client` renders locally only and cannot verify port `30080` is free. CPU limits throttle; memory limits enforce reactively via OOM kills; neither sets an aggregate cap across replicas.

Write `$HELMLAB_DIR/prod-values.yaml`, run a client dry run, install and verify `prod-web`, upgrade to five replicas, check status and history, roll back to revision 1, verify `3/3`, and uninstall.

<details><summary>Drill 6 solution</summary>

```bash
cat << 'EOF' > "${HELMLAB_DIR:?run Setup first}/prod-values.yaml"
replicaCount: 3
service:
  type: NodePort
  nodePorts:
    http: 30080
resources:
  limits:
    cpu: 100m
    memory: 128Mi
  requests:
    cpu: 50m
    memory: 64Mi
EOF
lh install prod-web bitnami/nginx --version 25.2.22 -f "$HELMLAB_DIR/prod-values.yaml" --dry-run=client | grep -nE '^(kind:|  replicas:|  type:|      nodePort:)'
lh install prod-web bitnami/nginx --version 25.2.22 -f "$HELMLAB_DIR/prod-values.yaml"
ready prod-web
lh list
lh get values prod-web
lk get deployment,svc prod-web-nginx
lk get endpointslices -l kubernetes.io/service-name=prod-web-nginx
lk get pods -l app.kubernetes.io/instance=prod-web
lh upgrade prod-web bitnami/nginx --version 25.2.22 -f "$HELMLAB_DIR/prod-values.yaml" --set replicaCount=5
ready prod-web
lh status prod-web
lk get deployment prod-web-nginx
lh history prod-web
lh rollback prod-web 1
ready prod-web
lk get deployment prod-web-nginx
lh uninstall prod-web
```
</details>

### Cleanup

Remove the private kind cluster and run directory, then call `cleanup_lab` a second time to verify it is safe to repeat.

<details><summary>Cleanup solution</summary>

```bash
cleanup_lab
cleanup_lab
```

The first call deletes the kind cluster and `$HELMLAB_DIR`; the second prints `Nothing left to clean up.` and exits 0.
</details>

### Success Criteria

- [ ] Your cluster reports a supported Kubernetes {{exam-version ckad}} server version with `kubectl version` (no `--short`).
- [ ] You can add and update the Bitnami repository without relying on a preconfigured environment.
- [ ] You can deploy a named Helm release with custom values and verify both Helm state and live Kubernetes readiness.
- [ ] You can explain which value wins when defaults, values files, and `--set` all define the same key.
- [ ] You can upgrade a release while preserving previous values intentionally.
- [ ] You can inspect release history and roll back to a specific revision.
- [ ] You can clean up releases, namespaces created by the run, and local lab files without leaving stale resources.

## Learner check

You installed the Bitnami nginx chart (`CHART`) as `RELEASE` with `--set replicaCount=2 --set service.type=ClusterIP`, then ran `helm upgrade RELEASE CHART --set replicaCount=3` without `--reuse-values` or a values file. What happens to `service.type`, and how do you inspect and prevent that change?

<details><summary>Check your reasoning</summary>

Omitting `--reuse-values` on an upgrade that passes only `--set replicaCount=3` discards earlier user overrides and re-applies chart defaults for every omitted key, so `service.type` returns to the default of the chart you upgrade to. For Bitnami nginx that is `LoadBalancer`; another chart may default to `ClusterIP`. Inspect stored overrides with `helm get values RELEASE` and live state with `kubectl get svc`; prevent it by passing a complete values file or `--reuse-values`.
</details>

## Sources

- [Helm Documentation](https://helm.sh/docs/), [Helm 4 Overview](https://helm.sh/docs/overview/), [Using Helm](https://helm.sh/docs/intro/using_helm/), [Charts](https://helm.sh/docs/topics/charts/), and [Values Best Practices](https://helm.sh/docs/chart_best_practices/values/)
- [Helm Version Support Policy (Helm 4)](https://helm.sh/docs/topics/version_skew/) and [(Helm 3)](https://helm.sh/docs/v3/topics/version_skew/)
- [Helm v4.3.3 Release](https://github.com/helm/helm/releases/tag/v4.3.3) and [Helm v4.3.3 source (`install.go`, `upgrade.go`, `repo_add.go`)](https://github.com/helm/helm/tree/v4.3.3/pkg)
- [Helm CLI Reference: install](https://helm.sh/docs/helm/helm_install/), [upgrade](https://helm.sh/docs/helm/helm_upgrade/), [rollback](https://helm.sh/docs/helm/helm_rollback/), [history](https://helm.sh/docs/helm/helm_history/), [list (Helm 4)](https://helm.sh/docs/helm/helm_list/), [list (Helm 3)](https://helm.sh/docs/v3/helm/helm_list/), [repo add](https://helm.sh/docs/helm/helm_repo_add/), [get values](https://helm.sh/docs/helm/helm_get_values/), [get manifest](https://helm.sh/docs/helm/helm_get_manifest/), [template](https://helm.sh/docs/helm/helm_template/), [uninstall](https://helm.sh/docs/helm/helm_uninstall/)
- [Artifact Hub: bitnami/nginx](https://artifacthub.io/packages/helm/bitnami/nginx) and [the Bitnami name helper (`common.names.fullname`)](https://github.com/bitnami/charts/blob/main/bitnami/common/templates/_names.tpl)
- Dry runs in the source: [Helm v3.22.2 `install.go`](https://github.com/helm/helm/blob/v3.22.2/pkg/action/install.go) (cluster check before every install preview), [Helm v4.3.3 `install.go`](https://github.com/helm/helm/blob/v4.3.3/pkg/action/install.go) (a dry run returns before the objects are sent), and [`rollback.go`](https://github.com/helm/helm/blob/v4.3.3/pkg/cmd/rollback.go) (same success message in a dry run)
- [Kubernetes Namespaces](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/), [Recommended Labels](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/common-labels/), [Pod Conditions](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-conditions), [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/), [Service Type NodePort](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#type-nodeport), and [Resource Management for Pods and Containers](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/)
- [Linux Foundation CKAD Page](https://training.linuxfoundation.org/certification/certified-kubernetes-application-developer-ckad/) and [CKA/CKAD/CKS Exam FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks)

## Next Module

[Module 2.3: Kustomize](../module-2.3-kustomize/) - Customize Kubernetes resources without templates.
