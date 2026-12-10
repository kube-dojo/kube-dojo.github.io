---
revision_pending: false
title: "Module 1.3: Helm - Kubernetes Package Manager"
slug: k8s/cka/part1-cluster-architecture/module-1.3-helm
sidebar:
  order: 4
lab:
  id: cka-1.3-helm
  url: https://killercoda.com/kubedojo/scenario/cka-1.3-helm
  duration: "40 min"
  difficulty: intermediate
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - Essential exam skill: the CKA curriculum asks you to use Helm to install cluster components
>
> **Time to Complete**: 40-50 minutes for the reading; allow about 40 minutes more for the hands-on exercise. Both are unmeasured planning estimates; lab cluster creation and image pulls are excluded.
>
> **Prerequisites**: Module 0.1 (working cluster), basic YAML knowledge
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Lesson checked on 2026-11-30 against Helm 4.3.2 (and Helm 3.22.1 for the differences), Helm's documentation and source, and the Kubernetes 1.37 documentation; the hands-on lab pins a Kubernetes 1.37 kind node image and the podinfo 6.17.0 chart by digest. <!-- exam-version-literal: historical 1.37 -->

**Short on time?** Daily Dojo practice for this module is not available yet; the [Daily Dojo hub](/daily/#cka-module-1.3) shows its status.

---

## What You'll Be Able to Do

After completing this module, you will be able to:

- **Diagnose** failed Helm deployments by analyzing release Secrets, rendered manifests, release status, and release history.
- **Implement** custom infrastructure configurations using Helm values files, `--set` overrides in the right precedence, and the chart's own values documentation.
- **Evaluate** the state of a cluster by tracking namespace-scoped releases, orphaned resources, and safe rollback targets, on Helm 4 or Helm 3.
- **Design** robust deployment workflows using the `helm upgrade --install` pattern with a pinned chart version, an explicit namespace, and a reviewed values file.

## Why This Module Matters

Hypothetical scenario: an on-call engineer is asked to publish a small web application during a maintenance window, but the application is not one Kubernetes object. It needs a Deployment, a Service, optional Ingress configuration, resource requests, labels for monitoring, and a rollback path if the new chart version behaves badly. Applying those files one by one can work in a lab, yet it creates a fragile production habit because each command becomes a separate chance to drift from the intended state.

Helm exists to make that kind of multi-object rollout behave like a single versioned release. Instead of treating each manifest as an isolated file, Helm packages templates, default values, dependencies, and metadata into a chart, then records each install, upgrade, rollback, and uninstall as release history stored inside the cluster. The operational advantage is not only convenience; it is the ability to ask, "What did we deploy, with which values, in which namespace, and how do we return to a known working revision?"

For the CKA exam and for real Kubernetes operations, the important skill is not memorizing every chart option. The CKA curriculum lists "Use Helm and Kustomize to install cluster components" under Cluster Architecture, Installation and Configuration, so a practice task might, for example, ask you to install a controller from a named repository at a pinned chart version into its own namespace. The skill behind those tasks is knowing how to inspect a chart, render what Helm will send to the API server, override values in a predictable order, diagnose why a release cannot be found, and choose a rollback or uninstall action that matches the situation. This module teaches Helm as a release-management tool first and a command-line shortcut second, because that framing is what keeps complex Kubernetes applications understandable under pressure.

## Part 1: Helm as Release Management, Not Just Packaging

Helm is often introduced as "the package manager for Kubernetes," and the analogy is useful as long as you do not stop there. A Linux package manager installs files onto a machine and tracks the package version; Helm renders Kubernetes manifests from templates, submits them to the API server, and tracks the release revision in Kubernetes Secrets. That release record matters because Kubernetes itself does not know that a Deployment, Service, ConfigMap, and Ingress were meant to travel together as one application unit.

The core vocabulary is small, but each term carries operational consequences. A chart is the reusable package, a release is one installed instance of that chart, a repository is an index of packaged charts, and values are the configuration inputs that make a generic chart fit a specific environment. When you debug a broken deployment, keep asking which layer you are looking at: chart defaults, user-supplied values, rendered manifests, Kubernetes resources, or Helm release history.

| Term | Definition |
|------|------------|
| **Chart** | A package of Kubernetes resource templates, default values, and metadata (like a .deb or .rpm) |
| **Release** | One named instance of a chart installed in one namespace, with its own revision history |
| **Repository** | An HTTP location with an `index.yaml` of packaged charts, or an OCI registry that stores charts as artifacts |
| **Values** | Configuration options that customize a chart's templates |

The following flow is the mental model you should carry into every Helm task. The CLI reads a chart and its values, renders ordinary Kubernetes YAML on your machine, sends that YAML to the API server using your current Kubernetes credentials, and stores a release record for future status, history, upgrade, and rollback operations. Nothing runs in the cluster on Helm's behalf; the stored release Secret is the memory that lets Helm reason about revisions.

```mermaid
flowchart TD
    User["You<br>helm install web podinfo/podinfo -f values.yaml"] --> HelmCLI["Helm CLI<br>(renders templates on your machine)"]
    Chart["Chart<br>(templates + default values)"] --> HelmCLI
    Values["Your values<br>-f files, --set flags"] --> HelmCLI
    HelmCLI -- "rendered manifests" --> API["Kubernetes API server<br>(creates resources with your credentials)"]
    HelmCLI -- "release record" --> Secret["Secret sh.helm.release.v1.web.v1<br>in the release namespace"]
```

Helm 3 removed Tiller, the in-cluster server component used by Helm 2. That architectural change is more than trivia: Helm now talks directly to the Kubernetes API using your kubeconfig and your RBAC permissions, so an install fails if your identity cannot create the target resources. On an exam, this helps you separate Helm problems from authorization problems; if rendering works locally but the API rejects the install, inspect permissions and target namespace instead of blaming the chart.

Helm 4, released in November 2025, keeps that client-only model. Its largest operational change is how it sends objects: a new Helm 4 release uses Kubernetes server-side apply, so the API server merges the fields and records Helm as their field manager, while upgrades and rollbacks keep the method the release already used. A few flags were also renamed. The snapshot in Part 2 lists the differences you are likely to meet.

```bash
# Helm 3 and Helm 4: a client binary, no in-cluster component
helm install web podinfo/podinfo

# Helm 2 (end of life) required Tiller running in the cluster
# Don't use this anymore
```

**Pause and predict:** if two engineers install the same `podinfo/podinfo` chart as releases named `web` and `admin` in the same namespace, do they share one release history or get two independent histories?

<details>
<summary>Check your prediction</summary>

They get two independent histories. The chart is the shared package, but each release name becomes its own tracked instance with its own release Secrets, so status, values, history, and rollback are evaluated per release.

</details>

Carry that chart-versus-release distinction into every later command, because repository operations concern reusable packages while release operations concern one named installation in one namespace.

## Part 2: Installing the CLI and Working with Repositories

Helm is a client-side binary, so installing Helm does not install a controller, admission webhook, or any other long-running component into the cluster. This is why the first troubleshooting question is usually local: does the CLI exist, which version is it, can it reach your Kubernetes API server, and does your kubeconfig point at the cluster and namespace you think it does? Once the CLI is installed, the cluster only sees standard Kubernetes API calls made with your current credentials.

The Helm project publishes two installation paths: binary releases for each platform, and an installer script. Package managers such as Homebrew, apt, dnf, Snap, Chocolatey, and Winget carry community-maintained packages; the Helm installation page describes them as not supported by the Helm project, so prefer the official release artifacts or your organization's approved package source for workstations. For exam practice, the key is simpler: verify `helm version`, then immediately verify `kubectl config current-context` so you know which cluster Helm will operate against.

```bash
# Official binary release with its published checksum (Linux amd64 shown;
# other platforms are listed on https://github.com/helm/helm/releases)
curl -fsSLO https://get.helm.sh/helm-v4.3.2-linux-amd64.tar.gz
curl -fsSLO https://get.helm.sh/helm-v4.3.2-linux-amd64.tar.gz.sha256sum
sha256sum -c helm-v4.3.2-linux-amd64.tar.gz.sha256sum   # prints: helm-v4.3.2-linux-amd64.tar.gz: OK
tar -xzf helm-v4.3.2-linux-amd64.tar.gz
./linux-amd64/helm version

# Installer script for the latest Helm 4 release
curl -fsSL -o get_helm.sh https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-4
chmod 700 get_helm.sh
./get_helm.sh

# macOS (community Homebrew formula)
brew install helm

# Verify the client and the cluster it will talk to
helm version
kubectl config current-context
```

### Which Helm You Are Running

> **Helm snapshot — as of 2026-11. Helm ships a new minor about every four months; verify against the Helm releases page and version skew policy before relying on specifics.** Helm 4.3.2, released 2026-11-13, is the current release, and Helm's version skew table lists Kubernetes 1.37 to 1.34 for Helm 4.3.x (and for Helm 3.22.x). Helm 3.22, released in September 2026, is the last Helm 3 minor: the Helm maintainers ended Helm 3 bug fixes with it and end security fixes on 10 February 2027. The Linux Foundation's CKA exam pages state the Kubernetes version but not a Helm version (checked 2026-11-30), so run `helm version` before your first Helm task and read the table below. Many older tutorials install Bitnami charts such as `bitnami/nginx`; Bitnami stopped publishing updated charts and most versioned free images to its public catalog in 2025 and warns that those charts no longer deploy out of the box without image overrides, so this lesson uses the podinfo chart instead. <!-- exam-version-literal: example 1.34 1.37 -->

| What you want | Helm 3.22 | Helm 4.3 |
|---------------|-----------|----------|
| `helm list` with no status flag | Shows deployed and failed releases only; add `-a`/`--all` for every status | Shows releases in every status; there is no `--all` flag (`Error: unknown flag: --all`) |
| Roll back automatically when an install or upgrade fails | `--atomic` | `--rollback-on-failure` (`--atomic` still works, with a deprecation warning) |
| Replace resources by deleting and recreating them | `--force` | `--force-replace` (`--force` still works, with a deprecation warning) |
| How objects are sent to the API server | Client-side three-way merge | Server-side apply for new releases (`--server-side`, default `true`); upgrades and rollbacks use `--server-side=auto`, the release's previous method |
| Wait for resources to become ready | `--wait` is on or off | `--wait` alone means the `watcher` strategy; omitting it means `hookOnly`; `--wait=legacy` keeps the Helm 3 checks |
| Simulate without changing the cluster | `--dry-run` or `--dry-run=client`; `helm rollback --dry-run` is a plain on/off flag | Write `--dry-run=client` or `--dry-run=server`; a bare `--dry-run` still means client but prints a deprecation warning |
| Post-process rendered manifests | `--post-renderer` takes a path to an executable | `--post-renderer` takes the name of a post-renderer plugin |
| Log in to an OCI registry | `helm registry login <host>` | `helm registry login <host>` with a host name and optional port only; no scheme, no path |

Every command this lesson teaches outside that table behaves the same on both lines. The habit that keeps you safe on an unknown exam terminal is to write the explicit forms that both accept: `--dry-run=client` rather than a bare `--dry-run`, an explicit status filter such as `--failed` or `--uninstalled` rather than `--all`, and a pinned `--version` on every install and upgrade.

A Helm repository is an HTTP location that exposes an `index.yaml` file pointing to packaged chart archives. Public repositories make popular workloads easy to discover, while private repositories let teams distribute internal platform charts with controlled versioning. ChartMuseum is one open-source option for hosting a private Helm repository, but OCI registries are also common because Helm can store charts in registry infrastructure many teams already operate.

```bash
# Add the podinfo demo chart repository (this lesson's running example)
helm repo add podinfo https://stefanprodan.github.io/podinfo

# Add another repository: Project Contour, the Ingress controller Module 3.4 installs
helm repo add contour https://projectcontour.github.io/helm-charts/

# Refresh the local copy of every repository index
helm repo update

# List configured repositories
helm repo list
```

Charts published to an OCI registry need no `helm repo add`: you name them with an `oci://` reference, and a digest pins the exact artifact. `helm install web oci://ghcr.io/stefanprodan/charts/podinfo --version 6.17.0` installs by tag, while `oci://ghcr.io/stefanprodan/charts/podinfo@sha256:<digest>` installs only the artifact with that digest; a digest that does not match is refused. For a private registry, log in first with `helm registry login <host>`. The `pull`, `show`, `template`, `install`, and `upgrade` commands all accept `oci://` references.

Repository configuration is local to your machine, which explains a frequent "works on my laptop" problem. If one terminal can search `podinfo/podinfo` and another cannot, the difference may be repository configuration or an out-of-date index rather than a Kubernetes cluster issue. Before blaming the cluster, run `helm repo list`, refresh with `helm repo update`, and confirm that the chart name includes the repository prefix you intended. Helm keeps that configuration, its cache, and its plugins under three directories you can move with `HELM_CONFIG_HOME`, `HELM_CACHE_HOME`, and `HELM_DATA_HOME`; `helm env` prints where they are, and the hands-on exercise uses them to keep its repositories out of yours.

## Part 3: Inspecting and Installing Charts Safely

Helm gives you several inspection commands because a chart is both a software artifact and a configuration surface. `helm show chart` answers metadata questions such as chart name and version, `helm show readme` explains intended usage, and `helm show values` exposes the configurable keys that the templates expect. In an exam environment with limited web access, these commands become your local documentation, especially when you need the exact nested value for a Service type or Ingress hostname; `--jsonpath` prints just the part you need.

```bash
# Search in Artifact Hub (online registry)
helm search hub podinfo

# Search in your added repositories
helm search repo podinfo

# Show all versions of a chart, newest first
helm search repo podinfo/podinfo --versions

# Get info about a specific chart version
helm show chart podinfo/podinfo --version 6.17.0
helm show readme podinfo/podinfo --version 6.17.0
helm show values podinfo/podinfo --version 6.17.0            # every configurable value
helm show values podinfo/podinfo --version 6.17.0 --jsonpath '{.service}{"\n"}'
```

An install needs two names: the release name you choose and the chart reference you install from. Treat the release name like an operational handle, not a throwaway label, because it appears in `helm list`, history, Secret names, and many rendered resource names; the podinfo chart, for example, names its Deployment and Service `<release>-podinfo`. A clear release name also reduces mistakes during rollback; `helm rollback web` is easier to reason about than a generated name that nobody recognizes during an incident.

```bash
# Basic install
helm install web podinfo/podinfo
#            ^^^ ^^^^^^^^^^^^^^^
#            |   chart reference (repository/chart)
#            release name

# Install in a specific namespace, creating it if needed
helm install web podinfo/podinfo -n web --create-namespace

# Install with custom values
helm install web podinfo/podinfo --set replicaCount=3

# Install with a values file
helm install web podinfo/podinfo -f myvalues.yaml

# Install a specific chart version
helm install web podinfo/podinfo --version 6.17.0

# Simulate the install on your machine (see what would be created)
helm install web podinfo/podinfo --dry-run=client

# Generate manifests only (don't install); --skip-tests drops the chart's test Pods
helm template web podinfo/podinfo --skip-tests > manifests.yaml
```

The safest workflow is to inspect before you install and render before you trust. A dry run asks Helm to process the chart and show the planned result, while `helm template` emits manifests without creating cluster resources. Those outputs are not busywork; they reveal names, labels, namespaces, resource requests, Service types, and Secrets before the API server accepts anything. `--dry-run=server` goes one step further and sends the rendered objects to the API server for validation without persisting them, which needs a working cluster connection.

Before running this, what output do you expect from `helm template web podinfo/podinfo` compared with `helm install web podinfo/podinfo --dry-run=client`?

<details>
<summary>Compare template output with a client dry run</summary>

The first is manifest-focused and easy to redirect into a file, while the second follows the install path and prints release-oriented information first: the release name, namespace, a `STATUS: pending-install`, `REVISION: 1`, and `DESCRIPTION: Dry run complete`, then the hooks and the manifest. Both include chart test hooks; only `helm template` can drop them, with `--skip-tests`. For podinfo, `helm template` without `--skip-tests` prints three extra test Pods that `helm install` itself never creates.

</details>

Once a release exists, inspection shifts from the chart artifact to the installed release. With the default storage driver, Helm stores each release revision as a Kubernetes Secret named `sh.helm.release.v1.<release-name>.v<revision>`, of type `helm.sh/release.v1`, in the namespace where the release was installed, labelled `owner=helm`, `name=<release-name>`, `status=<status>`, and `version=<revision>`. (The `HELM_DRIVER` environment variable can switch storage to ConfigMaps or SQL, which is rare.) If `helm list` seems empty but application resources exist, do not assume the resources are unmanaged until you have checked all namespaces and looked for Helm-owned Secrets.

```bash
# List releases in the current namespace (Helm 4: every status; Helm 3: deployed and failed)
helm list

# List releases in all namespaces
helm list -A

# List only releases in a given state (works on Helm 3 and Helm 4)
helm list --failed
helm list --pending
helm list --uninstalled

# Get status of a release
helm status web

# Get values used for a release
helm get values web

# Get all values (including chart defaults)
helm get values web --all

# Get the values or manifest of an earlier revision
helm get values web --revision 1

# Get the manifests that were installed
helm get manifest web
```

The distinction between `helm get values` and `helm get values --all` is worth practicing. The first prints `USER-SUPPLIED VALUES:` and shows values explicitly supplied for the release, which is often what you need when diagnosing a surprising override. The second prints `COMPUTED VALUES:` and merges those user-supplied values with chart defaults, which is often what you need when reconstructing the full configuration that produced the current manifests.

## Part 4: Customizing with Values and Understanding Precedence

Values are Helm's primary customization mechanism, and their power comes from predictability. A chart author defines default values, the operator supplies one or more values files, and the command line can supply final overrides with `--set`. This layered approach lets you keep stable environment configuration in version control while still making a small emergency adjustment without editing a committed file.

**Pause and predict:** You run `helm install my-app podinfo/podinfo --set replicaCount=3 -f values.yaml` where `values.yaml` contains `replicaCount: 5`. How many replicas will you get?

<details>
<summary>Check your prediction</summary>

Helm renders three replicas. Values passed with `--set` are merged over the files passed with `-f`, whatever order the flags appear in on the command line. Between several `-f` files, the rightmost file wins.

</details>

This precedence rule matters because Helm lets you layer stable environment files with temporary command-line adjustments during urgent work. That flexibility is powerful, but it creates an auditability tradeoff: the more configuration lives only in the command history, the harder it becomes to reconstruct intent from version control.

```bash
# Example: Multiple ways to set replicas
helm install web podinfo/podinfo \
  -f base-values.yaml \
  -f production-values.yaml \
  --set replicaCount=5  # This wins; between the two files, production-values.yaml wins
```

For quick experiments, `--set` is efficient and perfectly acceptable. It becomes uncomfortable when values are deeply nested, contain arrays, or need a specific type. Helm converts `--set` values that look like whole numbers, `true`, `false`, or `null`, so `--set build=1234` becomes the integer `1234`; use `--set-string` when the chart expects a string. Quotes do not help: in `--set 'tag="1234"'` the double quotes become part of the value. When a value affects production behavior, prefer a file because it can be reviewed, diffed, reverted in version control, and reused during future upgrades.

```bash
# Simple value
helm install web podinfo/podinfo --set replicaCount=3

# Nested value
helm install web podinfo/podinfo --set service.type=NodePort

# Multiple values
helm install web podinfo/podinfo \
  --set replicaCount=3 \
  --set service.type=NodePort \
  --set service.nodePort=30080

# Array values (the first host in a list of hosts)
helm install web podinfo/podinfo --set 'ingress.hosts[0].host=web.example.com'

# A value that looks like a number but must stay a string
helm install my-app ./mychart --set-string buildNumber=1234
```

Values files are the better default for repeatable infrastructure because they keep the release configuration close to the team's review process. A file also makes it easier to compare environments: base values can describe shared policy, while staging and production files can override only the differences. When you diagnose a production release, ask whether the current release was built from a file you can still find or from command-line overrides that only exist in shell history.

```yaml
# myvalues.yaml (keys from the podinfo 6.17.0 chart)
replicaCount: 3

service:
  type: NodePort
  nodePort: 30080

resources:
  requests:
    memory: "64Mi"
    cpu: "50m"
  limits:
    memory: "128Mi"

ingress:
  enabled: true
  className: contour
  hosts:
    - host: web.example.com
      paths:
        - path: /
          pathType: Prefix
```

```bash
# Use the values file
helm install web podinfo/podinfo --version 6.17.0 -f myvalues.yaml
```

When you inherit a chart, start with the default values file instead of guessing parameter names. Saving the default values locally gives you a searchable reference and a safe place to copy the subset you intend to override. Do not commit the entire default file as your environment configuration unless your team deliberately wants that maintenance burden, because a huge copied file can hide the few settings that actually matter.

```bash
# See all configurable options
helm show values podinfo/podinfo --version 6.17.0

# Save to file for reference
helm show values podinfo/podinfo --version 6.17.0 > podinfo-defaults.yaml
```

Which approach would you choose here and why: one long `helm upgrade` command with ten `--set` flags, or a reviewed `production-values.yaml` file plus one temporary `--set image.tag=...` override during a rollback rehearsal?

<details>
<summary>Compare a long --set command with a values file</summary>

The file-centered approach usually wins for team operations because it makes the stable configuration reviewable while keeping the emergency override visible and intentional.

</details>

## Part 5: Upgrades, Rollbacks, and Release History

Upgrades are where Helm starts to feel different from plain `kubectl apply`. Helm does not merely submit a new set of manifests; it records a new release revision that includes chart metadata, values, and rendered manifests. That revision history is why you can ask Helm for a timeline and roll back to a known earlier state without manually reconstructing every object from old YAML files.

Which values an upgrade uses depends on the flags you pass. The rule surprises many operators:

- **No `-f` and no `--set`:** Helm copies the previous release's user-supplied values.
- **Any `-f` or `--set`, and no reuse flag:** Helm starts again from the new chart's defaults plus only the values on this command line. Every custom value you do not repeat is dropped.
- **`--reuse-values`:** Helm merges your new values over the previous release's values. It also rebuilds the old release's merged values and uses them in place of the new chart's defaults, so a default that a newer chart version adds or changes is not picked up.
- **`--reset-then-reuse-values`:** Helm starts from the new chart's defaults, applies the previous release's user-supplied values, then your new values. Prefer it when the chart version changes.
- **`--reset-values`:** Helm uses only the new chart's defaults and this command line.

```bash
# Upgrade with new values (drops custom values you do not repeat)
helm upgrade web podinfo/podinfo --version 6.17.0 --set replicaCount=5

# Upgrade with a complete values file
helm upgrade web podinfo/podinfo --version 6.17.0 -f newvalues.yaml

# Upgrade to a new chart version, keeping your values and the new chart's defaults
helm upgrade web podinfo/podinfo --version <new-version> --reset-then-reuse-values

# Upgrade or install if the release does not exist
helm upgrade --install web podinfo/podinfo --version 6.17.0 -n web --create-namespace -f values.yaml

# Reuse values from the previous release + new values
helm upgrade web podinfo/podinfo --version 6.17.0 --reuse-values --set replicaCount=5
```

The `helm upgrade --install` pattern is valuable in CI/CD because it makes the command idempotent for a target release name. If the release does not exist, Helm prints `Release "web" does not exist. Installing it now.` and installs it; if it does exist, Helm upgrades it. That design reduces branching logic in deployment jobs, but it does not remove the need to pass the correct namespace, chart version, and values every time.

```bash
# View upgrade history
helm history web

# Output shape (times are examples):
# REVISION  UPDATED                   STATUS      CHART           APP VERSION  DESCRIPTION
# 1         Mon Nov 30 09:00:00 2026  superseded  podinfo-6.16.0  6.16.0       Install complete
# 2         Mon Nov 30 09:05:00 2026  superseded  podinfo-6.17.0  6.17.0       Upgrade complete
# 3         Mon Nov 30 09:07:00 2026  deployed    podinfo-6.16.0  6.16.0       Rollback to 1
```

Read the history before rolling back, especially in a namespace with multiple recent changes. Helm can roll back to the previous revision by default, or to a specific revision if you name one. Inspect the target first: `helm get values <release> --revision <n>` and `helm get manifest <release> --revision <n>` show exactly what you are about to restore. In a pressure situation, the safest sequence is status, history, inspect the target revision, rollback, status again, and then Kubernetes-level verification of Pods, Services, and events.

```bash
# Inspect the revision you intend to restore
helm get values web --revision 1
helm get manifest web --revision 1

# Rollback to the previous revision
helm rollback web

# Rollback to a specific revision
helm rollback web 1
```

A rollback creates another revision rather than erasing history. That can surprise learners who expect revision numbers to move backward, but it is a useful audit property: the cluster records that you performed a rollback action, with the description `Rollback to <n>`, and which revision became active afterward. When diagnosing later, `helm history` should show both the failed upgrade and the rollback that restored service. `helm upgrade` and `helm rollback` keep at most 10 revisions per release by default and delete the oldest beyond that; `--history-max` (or `HELM_MAX_HISTORY`) changes the limit, and `0` means no limit.

A rollback is also the way out of a stuck release. If an upgrade was interrupted, for example by a lost connection or a killed CI job, the release can stay in a `pending-upgrade` (or `pending-install`, `pending-rollback`) state, and the next `helm upgrade` fails with `another operation (install/upgrade/rollback) is in progress`. Check `helm history` for the last `deployed` revision and roll back to it; `helm rollback` does not refuse a pending release, and the rollback records a new revision that ends the pending state.

## Part 6: Uninstalling, Orphaned Resources, and Chart Anatomy

Uninstalling a Helm release asks Helm to delete the resources it manages for that release. The normal path also removes the release history, so the name is free for a new install. `--keep-history` deletes the resources but keeps the release records, marked `uninstalled`, so you can still read `helm history` and `helm status`, list the release with `helm list --uninstalled`, and roll back to a kept revision. A new `helm install` with the same name then needs `--replace`, which the CLI calls unsafe in production; running `helm uninstall` again without `--keep-history` purges the kept records. The operational question is whether you want the application gone completely, removed with history retained, or left running while you only inspect and clean up a failed release state.

```bash
# Uninstall a release (resources and history)
helm uninstall web

# Uninstall but keep history (history stays readable; a kept revision can be rolled back to)
helm uninstall web --keep-history

# Uninstall in a specific namespace
helm uninstall web -n web
```

Uninstall removes only what the release manifest lists. The namespace that `--create-namespace` made is not part of the release, so it stays. CRDs that a chart ships in its `crds/` directory are installed before the templates on first install, are never upgraded by Helm, and are never deleted by Helm, so removing a CRD (and with it every custom resource of that type) is a deliberate manual step. A resource annotated `helm.sh/resource-policy: keep` also survives uninstall, upgrade, and rollback, and from then on Helm no longer manages it.

Orphaned resources appear when Kubernetes objects remain but Helm no longer has usable release metadata for them, or when resources were created outside the release and happen to share similar names. This is why manually deleting `sh.helm.release` Secrets is dangerous: you are deleting Helm's memory, not necessarily the live application. If the Deployment still exists but `helm status` cannot find the release, compare namespaces, inspect `kubectl get secrets -l owner=helm -A`, and read the object's ownership metadata: Helm marks every object it creates with the label `app.kubernetes.io/managed-by: Helm` and the annotations `meta.helm.sh/release-name` and `meta.helm.sh/release-namespace`. An install refuses to take over an existing object whose metadata does not match the release, failing with `exists and cannot be imported into the current release: invalid ownership metadata`; `--take-ownership` skips that check when adopting the object is what you actually want.

While the CKA does not require you to become a chart author, chart anatomy helps you debug. A chart directory has metadata, defaults, optional dependencies, and templates that produce the Kubernetes manifests. The `templates/` directory is where most install failures originate, because bad values can render invalid YAML, invalid Kubernetes fields, or resources that your RBAC identity cannot create. `helm create <name>` scaffolds a chart with this layout, which is a fast way to explore it.

```text
mychart/
├── Chart.yaml          # Metadata: apiVersion v2, name, version, appVersion, optional kubeVersion
├── values.yaml         # Default configuration
├── values.schema.json  # Optional JSON Schema that validates values
├── charts/             # Dependencies (subcharts)
├── crds/               # Plain CRD YAML: installed first, never templated, upgraded or deleted
├── templates/          # Kubernetes manifest templates
│   ├── deployment.yaml
│   ├── service.yaml
│   ├── ingress.yaml
│   ├── _helpers.tpl    # Template helpers
│   ├── NOTES.txt       # Post-install message
│   └── tests/          # Test hook Pods run by `helm test`
└── README.md           # Documentation
```

**Pause and predict:** You delete the Kubernetes Secrets that store a Helm release's metadata, the ones labeled `owner=helm`. Can you still run `helm upgrade` or `helm rollback` on that release?

<details>
<summary>Check your prediction</summary>

The workloads keep running, but Helm can no longer see the release: `helm status` and `helm history` report `release: not found`, `helm rollback` has nothing to roll back to, and a plain `helm upgrade` fails because the release has no deployed revision. The live objects still carry Helm's ownership label and annotations for that name and namespace, so a new install of the same release name in the same namespace can adopt them again, but the old history is gone for good.

</details>

Treat stored release records as operational state that later Helm commands depend on, then carry that caution into the templates, values, and live objects in the rest of this section.

Templates use Go template syntax to substitute values and release metadata into Kubernetes manifests. The snippet below is intentionally small, but it shows the important pattern: `.Release.Name` comes from the chosen release, while `.Values.*` comes from the merged values hierarchy. A broken value can therefore create a broken Deployment even when the chart's default template is valid.

```yaml
# templates/deployment.yaml (simplified)
apiVersion: apps/v1
kind: Deployment
metadata:
  name: "{{ .Release.Name }}-podinfo"
spec:
  replicas: {{ .Values.replicaCount }}
  template:
    spec:
      containers:
      - name: podinfo
        image: "{{ .Values.image.repository }}:{{ .Values.image.tag }}"
```

Render before you install when the problem might be templating. `helm template` shows the YAML that Helm would generate, and `--debug --dry-run=client` adds context around the install path. If the rendered YAML is wrong, fix values or chart templates; if the rendered YAML is right but the install fails, investigate Kubernetes validation, admission policies, quotas, and RBAC, and `--dry-run=server` lets the API server check the objects without creating them.

```bash
# See what YAML would be generated
helm template web podinfo/podinfo -f myvalues.yaml --skip-tests

# Install with debug info, without touching the cluster
helm install web podinfo/podinfo --debug --dry-run=client
```

## Part 7: Exam-Ready Workflows and Operational Checks

The exam scenarios below are intentionally compact, but they represent the full rhythm you should practice: add a repository, update the index, inspect values if needed, install with explicit configuration, verify with Helm, and verify with Kubernetes. Helm tells you about the release; Kubernetes tells you whether the resulting objects are healthy. You need both views because a release can exist while Pods are still Pending or CrashLooping.

```bash
# Task: Install podinfo chart version 6.17.0 as release "web" in namespace "apps",
# with 3 replicas exposed on NodePort 30080

# Solution:
helm repo add podinfo https://stefanprodan.github.io/podinfo
helm repo update
helm show values podinfo/podinfo --version 6.17.0 --jsonpath '{.service}{"\n"}'   # find the keys

helm install web podinfo/podinfo --version 6.17.0 \
  -n apps --create-namespace \
  --set replicaCount=3 \
  --set service.type=NodePort \
  --set service.nodePort=30080
```

After the install, avoid the trap of treating a successful Helm command as proof that the application is ready. Without `--wait`, Helm returns once the API server accepts the objects. Run `helm status web -n apps`, then inspect the Deployment, Pods, and Service that were created. A CKA task may award credit for the installed object, but a production runbook should always include readiness checks because Helm can create resources that still need time or capacity to become healthy; `--wait --timeout 5m` makes Helm itself wait for readiness.

```bash
# Task: Upgrade the existing release to use 5 replicas, keeping its other settings

# Solution:
helm upgrade web podinfo/podinfo --version 6.17.0 -n apps --reuse-values --set replicaCount=5

# Verify:
kubectl get deployment -n apps
helm get values web -n apps
```

The `--reuse-values` flag is a deliberate choice in that upgrade command. It tells Helm to begin with the last release's values, then apply the new replica override, which is useful when the previous release carried important settings not repeated on the command line. If you do not want to inherit previous values, pass a complete values file instead so the upgrade is explicit; if the task also moves to a new chart version, `--reset-then-reuse-values` keeps your values and takes the new chart's defaults.

```bash
# Task: Roll back to the previous working version

# Solution:
helm history web -n apps
helm rollback web -n apps

# Verify:
helm status web -n apps
kubectl rollout status deployment/web-podinfo -n apps
```

When rolling back, verify both Helm and Kubernetes state. Helm status tells you the release revision and notes, while `kubectl rollout status deployment/<name>` and `kubectl get events` can reveal whether Pods are actually progressing. This two-level check prevents a false sense of safety after a rollback command returns successfully but the workload still cannot schedule, pull images, or pass readiness probes.

```bash
# Task: Save the manifests the chart would create to /tmp/web.yaml, without installing

# Solution:
helm template web podinfo/podinfo --version 6.17.0 -n apps --skip-tests > /tmp/web.yaml

# Task: Find every release in the cluster and remove the one named "web" in namespace "apps"
helm list -A
helm uninstall web -n apps
```

## Part 8: Troubleshooting Helm as a Layered System

Helm troubleshooting becomes much easier when you treat the system as layers rather than as one opaque command. The first layer is local configuration: your Helm version, repository index, chart cache, current working directory, kubeconfig, and default namespace. The second layer is rendering: chart templates combine with values to produce manifests. The third layer is the Kubernetes API, where validation, admission control, quotas, and RBAC decide whether the rendered resources are accepted.

This layered model prevents random command repetition. If `helm search repo podinfo` cannot find a chart, Kubernetes is not involved yet, so checking Pods wastes time. If `helm template` fails, the API server is not involved yet, so changing RBAC will not help. If rendering succeeds but install fails with a forbidden error, the chart may be fine, and the real issue may be the identity that Helm is using through kubeconfig.

Start every investigation by writing down four facts: release name, namespace, chart reference, and values source. Those facts sound basic, but they explain a large share of Helm confusion. A release named `web` in `default` is not the same release as `web` in `helm-lab`, and a chart reference such as `podinfo/podinfo` depends on local repository configuration that may not exist on a different workstation or exam terminal.

The next diagnostic question is whether Helm can still see the release record. `helm status` and `helm history` depend on release metadata, while Kubernetes resource commands only prove that objects exist. If `helm status web -n helm-lab` fails but `kubectl get deployment -n helm-lab` succeeds, you have not proven that Helm is broken; you have proven that Helm metadata and live Kubernetes objects no longer line up in the way you expected.

Exercise scenario: a release install was interrupted after some resources were created, and a later `helm install` reports that a resource already exists. The right response is not to delete the resource immediately. First inspect whether there is a failed or pending release with `helm list -n <namespace>` (on Helm 3, add `--all`), whether release Secrets exist, and whether the live resource carries the `app.kubernetes.io/managed-by: Helm` label and the `meta.helm.sh/release-name` and `meta.helm.sh/release-namespace` annotations that tie it to a release. Those checks tell you whether to uninstall, upgrade, adopt with `--take-ownership`, or remove an orphan.

Rendering diagnostics should come before live retries because rendering is cheap and reversible. When a template output contains a wrong image tag, wrong namespace, or wrong Service type, repeating `helm install` cannot fix the underlying values. Save rendered output when debugging a complex chart, compare it with the chart's default values, and confirm that each override appears in the generated manifest where you expected it to appear.

Kubernetes diagnostics begin after the API accepts the resources. A successful install can still create Pods that never become Ready, Services without endpoints, or Ingress objects that depend on a controller not present in the cluster. Helm is responsible for release lifecycle; it is not a replacement for Pod scheduling, image pull, readiness probe, or networking diagnosis. That is why every serious Helm workflow ends with Kubernetes-level verification.

Values diagnosis often comes down to identifying the source of a surprising field. If a rendered Deployment has five replicas, ask whether that number came from the chart default, a base values file, an environment values file, a `--set` flag, or `--reuse-values` during upgrade. Once you know the source, you can change the right artifact instead of editing a random generated manifest that Helm may overwrite later.

A useful habit is to compare three views of a release: `helm get values`, `helm get values --all`, and `helm get manifest`. The first view shows user-supplied intent, the second shows intent after defaults are included, and the third shows what Kubernetes received. If those views disagree with your mental model, slow down before upgrading again, because another upgrade may preserve or overwrite exactly the values you misunderstood.

Rollback diagnosis also benefits from separating Helm state from workload state. `helm rollback` changes the release to a previous rendered state, but it cannot guarantee that the cluster has enough capacity, that images are available, or that readiness probes will pass. After rollback, read the new history entry, inspect current manifests if needed, and check the resulting Deployment or StatefulSet rollout. Recovery is complete only when the application is healthy, not when the command exits.

Namespace diagnosis deserves special emphasis because Helm's namespace behavior is a common source of false negatives. The namespace flag affects where release metadata is stored and where namespaced resources are created unless templates override namespaces explicitly. In shared clusters, always include `-n` in status, history, upgrade, rollback, and uninstall commands. In exam conditions, this habit saves time because it removes a whole category of accidental default-namespace searches.

Repository diagnosis is different from release diagnosis. `helm repo update` refreshes local knowledge about available chart versions, but it does not modify any cluster resources. `helm search repo` can prove that your local index knows a chart, but it does not prove that an installed release uses that chart version. For an existing release, use `helm history` and `helm list` to see the chart version that was deployed, and `helm status` for the release state.

Chart version pinning is part of troubleshooting because unpinned upgrades can change more than the value you intended to adjust. A chart version may update templates, default values, resource names, container images, or hooks. When a change must be narrow, pin the chart version and change only the values you intend. When the chart version must change, render both old and new output so you can see the operational difference before the API server applies it.

Hooks add another layer that learners often overlook. Some charts define pre-install, post-install, pre-upgrade, post-upgrade, pre-rollback, post-rollback, pre-delete, or post-delete hooks that create Jobs or other temporary resources, plus test hooks that only `helm test` runs. If a Helm command appears stuck or failed even though the main Deployment looks reasonable, inspect the release notes, chart documentation, and namespace Jobs. A hook failure can affect release status even when the primary application objects look mostly correct.

Secrets and sensitive values require special caution during diagnosis. Helm release Secrets contain the rendered manifests and the supplied values, compressed and base64-encoded, which is encoding rather than encryption, and Kubernetes stores Secrets unencrypted in etcd unless encryption at rest is configured. Operational debugging should avoid copying real credentials into tickets, chat, or training notes. Use placeholder values in examples, limit access to namespaces containing sensitive releases, and prefer external secret patterns when production credentials must be supplied to an application.

The most reliable Helm runbooks state both the command and the observation that proves it worked. "Run rollback" is not a complete recovery step. "Run rollback to revision 2, confirm `helm status` reports deployed, confirm Pods are Ready, and confirm the Service has endpoints" is operationally useful because it connects Helm's release layer to Kubernetes health. That style of runbook is also good exam preparation because it makes verification automatic.

If you feel tempted to repair a release by editing live Kubernetes objects, ask what Helm will do on the next upgrade. Manual edits may be overwritten because Helm renders from chart templates and values, not from your emergency changes. On a release that uses server-side apply, the default for new Helm 4 releases, the next upgrade can instead fail with a field-manager conflict on the field you edited, because the API server records which manager owns each field; `--force-conflicts` lets Helm take the field back. `kubectl rollout undo` has the same problem: it rolls the Deployment back to an earlier ReplicaSet, but Helm's release record does not change, so the next upgrade reapplies the chart's values. Sometimes a temporary `kubectl` edit is justified during an incident, but the durable fix should be captured in chart values or templates so Helm and the live cluster converge again.

Finally, remember that Helm is a tool for managing desired Kubernetes objects, not a policy engine or dependency solver for every platform concern. It will not decide whether a NodePort is allowed by your platform policy, whether an image registry is trusted, or whether a namespace has enough quota. Those decisions live in Kubernetes admission, cluster policy, and platform design. Helm helps you package and track the release so those other systems can evaluate a clear manifest.

A strong diagnostic habit is to name the evidence you need before you run the command. If the question is "which values produced this release," `helm get values` is evidence. If the question is "which YAML did Kubernetes receive," `helm get manifest` is evidence. If the question is "why are Pods not ready," Kubernetes Pod descriptions and events are evidence. Matching the command to the question keeps troubleshooting focused.

Another useful distinction is planned state versus observed state. Helm stores planned state in release revisions and manifests, while Kubernetes reports observed state through object status, controller conditions, and events. When those disagree, do not choose one source blindly. Use Helm to understand what should have been created, then use Kubernetes to understand what actually happened after controllers, schedulers, admission plugins, and kubelets reacted to that plan.

Release naming conventions are part of reliability because a name becomes a diagnostic anchor. A release called `web` in namespace `helm-lab` tells a future operator less than `payments-api` in namespace `payments`, but both are better than a generated name nobody can connect to an application. In shared clusters, choose names that are short enough to type under pressure but specific enough to avoid accidental rollback of an unrelated workload.

Values review should include negative checks, not just confirmation that a desired field appears. If you intend to expose only a ClusterIP Service, verify that the rendered output does not create a NodePort, LoadBalancer, or Ingress by default. If you intend to avoid persistent storage in a disposable lab, search rendered manifests for PersistentVolumeClaim resources. Helm charts often include optional features, and values files are how you turn those features on or off deliberately.

Chart README files are helpful, but rendered manifests are the final local truth before the API server. Documentation can be outdated, default values can change between chart versions, and subcharts can introduce resources you did not expect. When the operational risk is high, read the README to understand intent, inspect values to understand configuration, and render the chart to understand concrete Kubernetes objects.

Subcharts deserve attention because a parent chart can deploy more than the application name suggests. A monitoring chart may install exporters, RBAC, ConfigMaps, Jobs, and Services from dependencies. If you only inspect the parent chart's top-level values, you may miss dependency-specific configuration. Use `helm show values` and chart documentation to find whether nested dependency values need to be overridden.

Cluster policy failures can look like Helm failures at first glance. A chart may render a privileged container, a forbidden hostPath, or a Service type disallowed by your platform. Helm reports that the install or upgrade failed, but the policy engine made the decision. The fix is not to retry Helm; the fix is to change values, choose a different chart setting, or request a policy exception through the platform process.

Resource quota failures follow a similar pattern. Helm can render a Deployment requesting more CPU or memory than the namespace quota allows, and the API server may reject or controllers may fail to progress. The chart is not necessarily bad, and Helm is not necessarily broken. Diagnose quota with Kubernetes namespace and event commands, then reduce requests in values or choose a namespace with appropriate capacity.

Image pull failures are another place where Helm and Kubernetes responsibilities meet. Helm may correctly deploy a manifest with the image tag you supplied, while Pods fail because registry credentials, image names, or network access are wrong. In that case, `helm history` shows which revision introduced the change, and `helm get values --revision <n>` (or `helm get manifest --revision <n>`) shows the tag that revision used. `kubectl describe pod` explains why the kubelet cannot pull it. The complete answer uses both tools.

Finally, make cleanup explicit in practice labs. A clean `helm uninstall web -n helm-lab` demonstrates lifecycle management and prevents later exercises from colliding with leftover resources. If you keep history, know why you kept it; if you remove history, know that rollback is no longer available. Good cleanup is not separate from Helm proficiency, because the same release metadata that helps rollback also determines what uninstall can remove.

The practical standard is simple: never leave a Helm action without knowing what evidence would convince another operator. A release name, namespace, chart version, values source, rendered manifest, and workload status form a complete story. When that story is complete, upgrades and rollbacks become controlled operations rather than guesses.

## Patterns & Anti-Patterns

Patterns and anti-patterns help you choose a Helm habit before the incident starts. The common thread is traceability: reliable Helm workflows make it obvious which chart version, values, namespace, and release name produced the live objects. Fragile workflows hide that information in ad hoc commands, deleted Secrets, or copied manifests that Helm can no longer manage.

| Pattern | When to Use | Why It Works | Scaling Consideration |
|---------|-------------|--------------|-----------------------|
| Versioned values files | Shared environments, reviewed production changes, and repeatable lab setups | The desired configuration lives in source control and can be reviewed before `helm upgrade` | Keep files small by overriding only meaningful differences from chart defaults |
| `helm upgrade --install` | CI/CD jobs that should create or update the same release idempotently | One command handles first deployment and later upgrades without branchy shell logic | Always pass namespace, chart version, and values explicitly so different runners behave the same way |
| Pinned chart version, and digest for OCI charts | Every install and upgrade you want to repeat | The same command renders the same templates and defaults next month | Record the version (and digest) next to the values file so reviews see chart changes |
| Render-before-change checks | Complex charts, risky overrides, and exam tasks with unfamiliar values | `helm template` and `--dry-run=client` reveal generated manifests before live resources are touched | Add manifest diffing or policy checks in mature pipelines so rendering catches more than syntax |
| Namespace-aware release inspection | Clusters with many teams or repeated release names | `helm list -A` and explicit `-n` flags prevent false "release not found" conclusions | Standardize release naming and labels so ownership remains visible across namespaces |

The opposite behaviors usually come from understandable pressure: a chart must be installed quickly, a value name is not obvious, or a failed release seems easier to delete manually than debug. Those shortcuts create future ambiguity. When in doubt, preserve Helm's release history and use Helm commands to manage releases instead of editing around Helm behind its back.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Copying `helm template` output into `kubectl apply` for long-term management | Kubernetes resources exist, but Helm has no release history for upgrade or rollback | Use `helm install` or `helm upgrade --install` for the managed release |
| Deleting `sh.helm.release` Secrets to "clean up" | Helm loses the metadata required for status, history, upgrade, and rollback | Use `helm uninstall`, `helm history`, and `--history-max` for retention |
| Relying on many unrecorded `--set` flags in production | The live configuration becomes hard to review and hard to reproduce | Put stable configuration in values files and reserve `--set` for narrow, documented overrides |
| Omitting namespace flags in shared clusters | Commands inspect or change the wrong release, especially when names repeat | Use explicit `-n <namespace>` or `helm list -A` before acting |
| Fixing a Helm-managed object with `kubectl edit` or `kubectl rollout undo` | The next upgrade overwrites the fix, or fails on a server-side apply conflict | Change the values file or chart and upgrade, then verify the rendered manifest |

## Decision Framework

Use this framework when you need to decide which Helm action fits the problem in front of you. The fastest command is not always the safest command; a minute spent identifying the release, namespace, values source, and desired end state can save a much longer cleanup. The goal is to choose an action that preserves traceability while moving the cluster toward the intended state.

| Situation | First Question | Preferred Helm Action | Verification |
|-----------|----------------|-----------------------|--------------|
| New application install | Do I know the chart, version, namespace, and required values? | `helm install` with explicit release name, `--version`, and values | `helm status`, then Kubernetes resource checks |
| Repeatable pipeline deploy | Should this create or update the same release? | `helm upgrade --install` with pinned chart version and values file | Release history plus rollout status |
| Small temporary override | Is the override easy to explain and safe to type? | `helm upgrade --version <current> --reuse-values --set key=value` | `helm get values` and rendered manifest review |
| New chart version | Do I want the new chart's defaults with my values? | `helm upgrade --version <new> --reset-then-reuse-values`, or a complete values file | Render old and new output, then release history and workload health |
| Production configuration change | Does the change need review and auditability? | `helm upgrade --version <current> -f production-values.yaml` | Git diff, `helm template`, release history, workload health |
| Suspected bad upgrade | Which revision was last known good? | `helm history`, `helm get values --revision`, then `helm rollback <release> <revision>` | Helm status, Pods, events, and application checks |
| Release stuck in `pending-*` | Which revision was last `deployed`? | `helm rollback <release> <revision>` | `helm history` shows a new `deployed` revision |
| Release not found | Am I in the right namespace, and does release metadata exist? | `helm list -A`, then inspect Helm-owned Secrets | Confirm whether resources are managed, orphaned, or absent |
| Application should be removed | Should history remain available? | `helm uninstall` or `helm uninstall --keep-history` | Helm list, Kubernetes resources, and remaining Secrets |

The same decision can be expressed as a simple flow. If the release does not exist and should exist, install it. If it exists and should change, upgrade it. If it changed badly, inspect history and roll back. If it should disappear, uninstall it. If Helm cannot find it while resources still exist, pause before deleting anything and determine whether the issue is namespace scope, missing release metadata, or unmanaged resources.

```text
+-----------------------------+
| Need to change an app?      |
+--------------+--------------+
               |
               v
+-----------------------------+
| Does Helm know the release? |
+------+----------------------+
       | yes
       v
+-----------------------------+      bad result      +-----------------------------+
| Upgrade with values or      |--------------------->| Inspect history and rollback |
| rollback from history       |                      +-----------------------------+
+--------------+--------------+
               |
               v
+-----------------------------+
| Verify Helm and Kubernetes  |
| state before closing task   |
+-----------------------------+

       | no
       v
+-----------------------------+
| Search all namespaces and   |
| Helm-owned release Secrets  |
+--------------+--------------+
               |
               v
+-----------------------------+
| Install, adopt carefully,   |
| or remove orphaned objects  |
+-----------------------------+
```

## Did You Know?

- Helm was created at Deis in 2015 and first shown at the inaugural KubeCon that November; it joined the CNCF as an incubating project in June 2018 and graduated in 2020.
- `helm upgrade` and `helm rollback` keep at most 10 revisions per release by default and delete the oldest beyond that, which keeps release Secrets from piling up in etcd; `--history-max` or `HELM_MAX_HISTORY` changes the limit, and `0` removes it.
- Helm templates use the Go template language plus about 50 add-on functions from the Sprig library, and Helm adds its own, such as `include`, `required`, `tpl`, `toYaml`, and `lookup`.
- Helm 3.0.0, released on 13 November 2019, removed the in-cluster Tiller component and made Helm a client that uses your Kubernetes RBAC directly; Helm 4.0.0 followed on 12 November 2025.

## Common Mistakes

| Mistake | Why | Fix |
|---------|----------------|---------------|
| Forgetting `-n namespace` | Helm releases are namespace-scoped, so the default namespace may not contain the release you want | Use `helm list -A` to find the release, then repeat status, upgrade, rollback, or uninstall with the explicit namespace |
| Upgrading with one `--set` and expecting the other custom values to stay | Any new `-f` or `--set` makes Helm drop the previous user-supplied values you do not repeat | Use `--reuse-values` (or `--reset-then-reuse-values` with a new chart version) for additive changes, or provide a complete values file |
| Using the wrong repository URL or stale index | Local repo configuration is separate from the cluster and may differ between terminals | Check `helm repo list`, run `helm repo update`, and use the repository-qualified chart name |
| Skipping dry-run and template output | The chart renders resources you did not expect, such as a different Service type or resource name | Run `helm template` or `helm install --debug --dry-run=client` before complex installs and risky upgrades |
| Treating Helm success as workload readiness | Helm can create Kubernetes objects before Pods are scheduled, ready, or serving traffic | Follow `helm status` with `kubectl get pods`, rollout status, events, and Service checks, or install with `--wait` |
| Manually deleting Helm release Secrets | It appears to clean up metadata, but it removes Helm's ability to manage history and rollback | Use `helm uninstall` for removal and inspect `owner=helm` Secrets only for diagnosis |
| Hardcoding passwords in values files | Values files are often committed to Git and release Secrets store the values and rendered configuration | Use external secret management patterns and placeholder examples, never real credentials |
| Applying rendered templates manually for managed apps | Helm loses lifecycle tracking, so future upgrades and rollbacks no longer match the live objects | Use `helm install` or `helm upgrade --install` unless you intentionally want unmanaged YAML |
| Typing Helm 3 habits into Helm 4 | `helm list --all` is an unknown flag, and `--atomic`, `--force`, and a bare `--dry-run` only work with deprecation warnings | Run `helm version` first; use list status filters, `--rollback-on-failure`, `--force-replace`, and `--dry-run=client` |
| Quoting a value inside `--set` to make it a string | The quotes become part of the value, so the chart receives `"1234"` with the quote characters | Use `--set-string key=1234`, or quote the value in a values file |

## Quiz

<details>
<summary>1. During a CKA practice task, you need to expose a chart through NodePort, but you do not know the exact values key for the Service type. The repository is already configured, and external web search is unavailable. What do you inspect before installing, and why?</summary>

Run `helm show values <repo>/<chart> --version <version>` and search the output for the Service configuration, or print just that branch with `--jsonpath '{.service}'`, then use the discovered keys in the install or values file. This works because chart values are the chart's local configuration contract; you do not need internet access once the chart metadata is available from the configured repository. Guessing `service.type` might work for many charts, but the node port key differs between charts (podinfo uses `service.nodePort`), so the exam-safe habit is to inspect the actual chart before acting. This directly tests whether you can implement custom infrastructure configuration from chart documentation rather than from memory.

</details>

<details>
<summary>2. A teammate says a release named <code>web</code> is missing because <code>helm list</code> shows nothing, but <code>kubectl get deploy -n apps</code> shows a Deployment named <code>web-podinfo</code>. What do you check next, and what conclusions are possible?</summary>

First run `helm list -A` or `helm list -n apps` because Helm releases are namespace-scoped and the current namespace may simply be wrong. Then inspect Helm-owned release Secrets with `kubectl get secrets -n apps -l owner=helm` to see whether release metadata still exists, and read the Deployment's `meta.helm.sh/release-name` annotation to see which release created it. If release metadata exists, use the correct namespace in future Helm commands; if it does not, the Deployment is orphaned from Helm's perspective. The fix depends on that diagnosis, so deleting resources before checking release metadata would be premature.

</details>

<details>
<summary>3. You upgraded a release and the application starts returning server errors. The release has several revisions in history, and you need the quickest safe recovery path. Which Helm commands do you run, and what do you verify afterward?</summary>

Run `helm history <release> -n <namespace>` to identify the last known good revision, check it with `helm get values <release> -n <namespace> --revision <revision>`, then run `helm rollback <release> <revision> -n <namespace>`, or omit the revision only if the previous revision is clearly the desired target. Afterward, run `helm status` to confirm the active release state and Kubernetes commands such as `kubectl get pods` or rollout status to verify that the workload is actually healthy. Helm rollback records a new revision with the description `Rollback to <revision>`, so the history shows the rollback action rather than erasing the failed upgrade. This answer evaluates release state and recovery, not just command recall.

</details>

<details>
<summary>4. A pipeline uses <code>helm upgrade --install web podinfo/podinfo</code> without a namespace, chart version, or values file. It works on one runner and deploys the wrong configuration on another. How would you redesign the deployment command?</summary>

Make the command explicit by including the namespace, creating it if appropriate, pinning the chart version, and passing a reviewed values file, for example `helm upgrade --install web podinfo/podinfo -n web --create-namespace --version 6.17.0 -f production-values.yaml`. The `upgrade --install` pattern is still useful because it keeps the pipeline idempotent, but idempotence does not mean the environment can be implicit. Different runners may have different default namespaces, repository indexes, Helm versions, or working directories, so the deployment command should state its assumptions. This design choice aligns the pipeline with repeatability and auditability.

</details>

<details>
<summary>5. A chart install fails before creating resources, and the error mentions invalid YAML near a templated field. What is your first debugging move, and what are you trying to separate?</summary>

Render the chart locally with `helm template <release> <chart> -f <values-file>` and, if needed, retry with `helm install --debug --dry-run=client` to see Helm's rendered output and debug context. You are separating template or values problems from Kubernetes API problems. If the rendered YAML is malformed, the issue is in the chart templates or supplied values; if the YAML renders cleanly but the API rejects it, then validation, admission, quota, or RBAC becomes more likely, and `--dry-run=server` lets the API server check the objects without creating them. This is why rendering is a safe first move before repeating a live install.

</details>

<details>
<summary>6. You need to increase replicas from three to five without losing the custom Service and Ingress settings from the previous release. Which upgrade style is safest, and what would be unsafe?</summary>

Use `helm upgrade <release> <chart> --version <same-version> --reuse-values --set replicaCount=5` if the desired change is only the replica count and the previous values are trusted. An unsafe approach would be running `helm upgrade <release> <chart> --set replicaCount=5` while assuming Helm reuses the old custom values: because a new value is supplied, Helm starts from the chart's defaults plus `replicaCount=5`, and the Service and Ingress settings fall back to the chart defaults. A complete values file is also safe if it declares every intended setting. The reasoning depends on values precedence and how Helm builds the configuration for each upgrade.

</details>

<details>
<summary>7. Someone suggests deleting <code>sh.helm.release.v1.web.v3</code> because the release history looks cluttered. What risk do you explain, and what should they do instead?</summary>

Explain that those Secrets are Helm's release records, so deleting them can break status, history, upgrade, and rollback behavior even while Kubernetes workloads keep running. The right cleanup path is to use Helm's own lifecycle commands, such as `helm uninstall` for removal or `--history-max` for history retention policy during future upgrades and rollbacks. If the goal is diagnosis, inspect the Secrets by label rather than deleting them. This protects Helm's ability to evaluate the cluster state later.

</details>

<details>
<summary>8. On an unfamiliar terminal, <code>helm list --all -n apps</code> fails with <code>Error: unknown flag: --all</code>, and a colleague's runbook uses <code>helm upgrade --atomic</code>. What does this tell you, and how do you proceed?</summary>

The terminal runs Helm 4. Confirm with `helm version`. Helm 4's `helm list` has no `--all` flag: a plain `helm list -n apps` already shows releases in every status, and a status filter such as `--failed` or `--pending` narrows it. `--atomic` still works on Helm 4 but prints a deprecation warning, because the flag is now `--rollback-on-failure`; `--force` likewise became `--force-replace`. Write the forms both lines accept where they exist, such as `--dry-run=client`, and translate the rest from the runbook rather than guessing.

</details>

## Hands-On Exercise

Exercise scenario: you are preparing a repeatable Helm workflow in a disposable cluster. The goal is not only to install a chart, but also to prove that you can inspect chart values, render manifests before applying them, recognize the upgrade that silently drops your values, recover with a rollback, upgrade narrowly without losing configuration, read Helm's release records, and uninstall with and without history. You work with the podinfo chart, a small demo web application, pinned to chart version 6.17.0 by its OCI digest, so the workflow renders the same objects on every run.

Tasks 4 to 9 run on the kind cluster the Setup block creates, with Helm v4.3.2 and the pinned podinfo 6.17.0 chart on Kubernetes 1.37. Each of those tasks states the expected result for that pinned Helm and Kubernetes behaviour. The cluster-free steps in Tasks 1 to 3 (repository, `helm show`, and `helm template` commands) were run with Helm v4.3.2 on 2026-11-30, and their expected output is copied from that run. Record what your run shows, and when it differs, treat the difference as the thing to explain. <!-- exam-version-literal: example 1.37 -->

### Setup

This exercise runs in a disposable single-node [kind](https://kind.sigs.k8s.io/) cluster that the Setup block creates for this run only. You need Docker with a running daemon, kind v0.33.0, and a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image. The block installs Helm v4.3.2 from `get.helm.sh` into the run directory after the published checksum matches, and `lh` uses that binary, so a Helm already on `PATH` is neither required nor changed. The archive is a Helm v4.3.2 file for `linux-amd64`, `linux-arm64`, `darwin-amd64`, or `darwin-arm64`. The install script stops with `No prebuilt binary for` an unsupported pair, and this block refuses any other reported operating system or processor by name before a directory is created. You also need network access to `get.helm.sh` (the Helm archive), `stefanprodan.github.io` (the chart repository) and `ghcr.io` (the chart and its image). Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block refuses to run if this shell already records a lab cluster, so a second Setup cannot overwrite the first run's names. It checks the `kubectl` client minor and stops outside that range. It also stops if the shell exports any `HELM_` variable, because variables such as `HELM_DRIVER`, `HELM_KUBETOKEN`, or `HELM_REPOSITORY_CONFIG` would change where Helm stores releases, which identity it uses, or which repositories it reads. It checks that Docker answers and records the ID of the Docker daemon that answered, writes it to a `docker-id` file in the run directory before creating the cluster, and so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. Each refusal prints its reason and leaves the block with a non-zero exit status, so a script or an `&&` chain that runs the exercise stops there instead of going on without a cluster. It reads the operating system name with the `-s` option of `uname`, and the hardware type with `uname -m`. The install script's supported list includes `darwin-amd64`, `darwin-arm64`, `linux-amd64`, and `linux-arm64`. It maps `x86_64` to `amd64` and `aarch64` to `arm64`, and it uses `arm64` when `uname -m` prints `arm64`, matching `darwin-arm64` and `linux-arm64`. It downloads one of `helm-v4.3.2-linux-amd64.tar.gz`, `helm-v4.3.2-linux-arm64.tar.gz`, `helm-v4.3.2-darwin-amd64.tar.gz`, or `helm-v4.3.2-darwin-arm64.tar.gz`. Those four names are files on the Helm v4.3.2 release. Any other reported operating system or processor is refused before `mktemp`, and the message prints both reported values. It prints the archive name it selected, makes a private directory with `mktemp -d`, and downloads that archive and its `.sha256sum` file from `get.helm.sh`. It checks that file with `sha256sum -c`. When `sha256sum` is not installed, it checks with `shasum -a 256` and `-c`. It stops if the download fails, neither checksum command is available, the checksum does not match, the archive cannot be unpacked, or the unpacked binary does not report `v4.3.2`. On each of those stops it removes the files this attempt created and then the run directory, and unsets the run directory, cluster, chart, operating-system, processor, and archive names, so the same shell can run Setup again. If that directory cannot be removed, the daemon id is written back and those names stay set. When the checks pass, it removes the archive and leaves the binary at `bin/helm` inside the run directory. It derives a per-run cluster name from that directory's random suffix, and creates the cluster with the Docker provider from the `kindest/node:v1.37.0` image pinned by digest (the digest the kind v0.33.0 release notes publish for that image, recorded in `docs/pins/kubernetes.yaml`), writing the cluster's kubeconfig only into the run's directory so your usual kubeconfig is not changed. It defines two helpers. `lk` runs `kubectl` with this run's kubeconfig, its context `kind-<cluster name>`, the `helm-lab` namespace, and a `kubectl` cache directory inside the run directory on every call. `lh` runs the run directory's `bin/helm` with the same kubeconfig, `--kube-context`, and `--namespace helm-lab`, with `HELM_CONFIG_HOME`, `HELM_CACHE_HOME`, and `HELM_DATA_HOME` pointing inside the run's directory, so the lab's repositories, cache, and registry settings never touch yours, and with `KUBECACHEDIR` set to the same run-local cache directory: Helm has no cache-directory flag of its own, and without the variable its Kubernetes client writes discovery and HTTP caches to `~/.kube/cache`, as `kubectl` does without `--cache-dir`.

```bash
lk() {
  command kubectl --kubeconfig "${HELMLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$HELMLAB_DIR/cache" \
    --context "kind-${HELMLAB_CLUSTER:?run the Setup block first}" --namespace helm-lab "$@"
}
lh() {
  HELM_CONFIG_HOME="${HELMLAB_DIR:?run the Setup block first}/helm/config" \
    HELM_CACHE_HOME="$HELMLAB_DIR/helm/cache" HELM_DATA_HOME="$HELMLAB_DIR/helm/data" \
    KUBECACHEDIR="$HELMLAB_DIR/cache" \
    command "${HELMLAB_DIR:?run the Setup block first}/bin/helm" --kubeconfig "$HELMLAB_DIR/kubeconfig" \
    --kube-context "kind-${HELMLAB_CLUSTER:?run the Setup block first}" --namespace helm-lab "$@"
}
helmlab_drop_incomplete() {
  case ${HELMLAB_DIR:-} in
    /tmp/cka-helm.????????) ;;
    *)
      echo 'Refusing to remove a run directory whose name does not match this lab.' >&2
      return 1 ;;
  esac
  kept_id=$(<"$HELMLAB_DIR/docker-id")
  rm -rf -- "$HELMLAB_DIR/bin"
  if [[ -n ${HELMLAB_OS:-} && -n ${HELMLAB_ARCH:-} ]]; then
    rm -rf -- "$HELMLAB_DIR/${HELMLAB_OS}-${HELMLAB_ARCH}"
  fi
  if [[ -n ${HELMLAB_HELM_ARCHIVE:-} ]]; then
    rm -f -- "$HELMLAB_DIR/$HELMLAB_HELM_ARCHIVE" "$HELMLAB_DIR/$HELMLAB_HELM_ARCHIVE.sha256sum"
  fi
  rm -f -- "$HELMLAB_DIR/kubeconfig" "$HELMLAB_DIR/docker-id" && rmdir -- "$HELMLAB_DIR" && unset HELMLAB_DIR HELMLAB_CLUSTER HELMLAB_CHART HELMLAB_OS HELMLAB_ARCH HELMLAB_HELM_ARCHIVE && echo 'This run directory was removed, so you can run Setup again.' >&2 || { printf '%s\n' "$kept_id" > "$HELMLAB_DIR/docker-id"; return 1; }
}
helmlab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${HELMLAB_CREATED:-} || -n ${HELMLAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${HELMLAB_CLUSTER:-unknown}'; run helmlab_cleanup first." >&2; false
elif [[ $(uname -s) != Linux && $(uname -s) != Darwin ]]; then
  echo "This Setup accepts Linux and macOS. This shell reported $(uname -s) $(uname -m)." >&2; false
elif [[ $(uname -m) != x86_64 && $(uname -m) != aarch64 && $(uname -m) != arm64 ]]; then
  echo "This Setup accepts x86_64, aarch64, and arm64. This shell reported $(uname -s) $(uname -m)." >&2; false
elif [[ -z $helmlab_minor || $helmlab_minor -lt 36 || $helmlab_minor -gt 38 ]]; then
  echo "kubectl client minor '${helmlab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif [[ -n $(compgen -e HELM_) ]]; then
  echo "This shell exports HELM_ variables ($(compgen -e HELM_ | paste -s -d ' ' -)); unset them first." >&2; false
elif ! docker info >/dev/null 2>&1; then
  echo 'This lab needs a running Docker daemon; start it first.' >&2; false
elif ! HELMLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $HELMLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset HELMLAB_DOCKER_ID; false
else
  case $(uname -s) in
    Linux) HELMLAB_OS=linux ;;
    Darwin) HELMLAB_OS=darwin ;;
    *) echo "This Setup accepts Linux and macOS. This shell reported $(uname -s) $(uname -m)." >&2; false ;;
  esac &&
  case $(uname -m) in
    x86_64) HELMLAB_ARCH=amd64 ;;
    aarch64|arm64) HELMLAB_ARCH=arm64 ;;
    *) echo "This Setup accepts x86_64, aarch64, and arm64. This shell reported $(uname -s) $(uname -m)." >&2; false ;;
  esac &&
  HELMLAB_HELM_ARCHIVE=helm-v4.3.2-${HELMLAB_OS}-${HELMLAB_ARCH}.tar.gz &&
  printf 'Selected Helm archive %s\n' "$HELMLAB_HELM_ARCHIVE" &&
  HELMLAB_DIR=$(mktemp -d /tmp/cka-helm.XXXXXXXX) &&
    HELMLAB_CLUSTER=cka-helm-$(printf %s "${HELMLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    HELMLAB_CHART=oci://ghcr.io/stefanprodan/charts/podinfo@sha256:258d0da545724b4eea8de5d5e724cd9a75aab3de79a87ba8d82ec402745cea58 &&
    printf '%s\n' "$HELMLAB_DOCKER_ID" > "$HELMLAB_DIR/docker-id" &&
    printf 'HELMLAB_DIR=%s\nHELMLAB_CLUSTER=%s\nHELMLAB_DOCKER_ID=%s\n' "$HELMLAB_DIR" "$HELMLAB_CLUSTER" "$HELMLAB_DOCKER_ID" &&
    { curl -fsSL -o "$HELMLAB_DIR/$HELMLAB_HELM_ARCHIVE" "https://get.helm.sh/$HELMLAB_HELM_ARCHIVE" &&
      curl -fsSL -o "$HELMLAB_DIR/$HELMLAB_HELM_ARCHIVE.sha256sum" "https://get.helm.sh/$HELMLAB_HELM_ARCHIVE.sha256sum" || {
        echo 'Could not download the Helm v4.3.2 archive from get.helm.sh; nothing installed.' >&2
        helmlab_drop_incomplete || true
        false; }; } &&
    { helmlab_sum_ok=0
      if command -v sha256sum >/dev/null 2>&1; then
        ( cd "$HELMLAB_DIR" && sha256sum -c "$HELMLAB_HELM_ARCHIVE.sha256sum" ) || helmlab_sum_ok=$?
      elif command -v shasum >/dev/null 2>&1; then
        ( cd "$HELMLAB_DIR" && shasum -a 256 -c "$HELMLAB_HELM_ARCHIVE.sha256sum" ) || helmlab_sum_ok=$?
      else
        helmlab_sum_ok=127
      fi
      if [[ $helmlab_sum_ok -eq 0 ]]; then
        unset helmlab_sum_ok
      elif [[ $helmlab_sum_ok -eq 127 ]]; then
        echo 'Neither sha256sum nor shasum is available, so the Helm archive was not checked; nothing installed.' >&2
        helmlab_drop_incomplete || true
        false
      else
        echo 'Helm archive checksum did not match the published SHA-256; nothing installed.' >&2
        helmlab_drop_incomplete || true
        false
      fi; } &&
    { tar -xzf "$HELMLAB_DIR/$HELMLAB_HELM_ARCHIVE" -C "$HELMLAB_DIR" "${HELMLAB_OS}-${HELMLAB_ARCH}/helm" &&
      mkdir -p "$HELMLAB_DIR/bin" &&
      mv "$HELMLAB_DIR/${HELMLAB_OS}-${HELMLAB_ARCH}/helm" "$HELMLAB_DIR/bin/helm" &&
      rm -rf -- "$HELMLAB_DIR/${HELMLAB_OS}-${HELMLAB_ARCH}" "$HELMLAB_DIR/$HELMLAB_HELM_ARCHIVE" "$HELMLAB_DIR/$HELMLAB_HELM_ARCHIVE.sha256sum" || {
        echo 'Could not unpack the Helm v4.3.2 archive; nothing installed.' >&2
        helmlab_drop_incomplete || true
        false; }; } &&
    { [[ $("$HELMLAB_DIR/bin/helm" version --template '{{.Version}}') == v4.3.2 ]] || {
        echo "Unpacked Helm did not report v4.3.2 for ${HELMLAB_OS}-${HELMLAB_ARCH}; refusing it." >&2
        helmlab_drop_incomplete || true
        false; }; } &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$HELMLAB_CLUSTER" \
      --kubeconfig "$HELMLAB_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    HELMLAB_CREATED=true &&
    lk version &&
    lh version --template '{{.Version}}{{"\n"}}' &&
    lh env | grep -E '^HELM_(CONFIG|CACHE|DATA)_HOME='
fi
```

Continue only when the block printed the `HELMLAB_DIR=...`, `HELMLAB_CLUSTER=...` and `HELMLAB_DOCKER_ID=...` lines, kind reported the cluster ready, `lk version` shows a server version of `v1.37.0`, `lh version` prints `v4.3.2`, and the three `HELM_..._HOME` lines all point under `$HELMLAB_DIR/helm`. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove this run's directory with this command, and run Setup again for a new name.

```bash
: "${HELMLAB_DIR:?run the Setup block first}"; kept_id=$(<"$HELMLAB_DIR/docker-id"); rm -rf -- "$HELMLAB_DIR/bin"; rm -f "$HELMLAB_DIR/docker-id" && rmdir "$HELMLAB_DIR" && unset HELMLAB_DIR HELMLAB_CLUSTER HELMLAB_CHART HELMLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$HELMLAB_DIR/docker-id"; false; }
```

For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$HELMLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails, so the cluster can survive a failed Setup. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `HELMLAB_CREATED=true` and then the Cleanup block below. If the listing succeeds and does not show the name, remove the run's files with this command.

```bash
: "${HELMLAB_DIR:?run the Setup block first}"; rm -f "$HELMLAB_DIR/kubeconfig"; kept_id=$(<"$HELMLAB_DIR/docker-id"); rm -rf -- "$HELMLAB_DIR/bin"; rm -f "$HELMLAB_DIR/docker-id" && rmdir "$HELMLAB_DIR" && unset HELMLAB_DIR HELMLAB_CLUSTER HELMLAB_CHART HELMLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$HELMLAB_DIR/docker-id"; false; }
```

`lk` and `lh` refuse to run when `HELMLAB_DIR` or `HELMLAB_CLUSTER` is unset, so a new terminal cannot silently fall back to another cluster or to your own Helm settings: Bash prints `HELMLAB_DIR: run the Setup block first` and runs nothing. Even with the variables pasted into another terminal, the lab kubeconfig contains only this run's cluster.

### Task 1: Find the Chart in a Repository

```bash
lh repo add podinfo https://stefanprodan.github.io/podinfo
lh repo update podinfo
lh repo list
lh search repo podinfo/podinfo --versions | head -n 4
lh search repo podinfo/podinfo --version 6.17.0
```

Expected results:

- `"podinfo" has been added to your repositories`, then `...Successfully got an update from the "podinfo" chart repository` and `Update Complete. ⎈Happy Helming!⎈`.
- `repo list` shows exactly one row, `podinfo` with `https://stefanprodan.github.io/podinfo`: the lab's Helm configuration starts empty, which proves your own repositories are not in use.
- `--versions` lists chart versions newest first with `NAME`, `CHART VERSION`, `APP VERSION`, and `DESCRIPTION` columns; on 2026-11-30 the newest was `6.17.0`, and later versions may appear above it.
- The pinned search prints one row: `podinfo/podinfo`, `6.17.0`, `6.17.0`, `Podinfo Helm chart for Kubernetes`.

### Task 2: Inspect the Pinned Chart Before Installing

The rest of the exercise installs from the chart's OCI artifact pinned by digest, held in `HELMLAB_CHART`. The repository package and the OCI artifact of the same version are separate archives, so the digest pins the OCI one.

```bash
printf 'HELMLAB_CHART=%s\n' "${HELMLAB_CHART:?run the Setup block first}"
lh show chart "$HELMLAB_CHART"
lh show values "$HELMLAB_CHART" --jsonpath '{.replicaCount} {.service.type} {.ui.color} [{.ui.message}]{"\n"}'
lh show values "$HELMLAB_CHART" >"$HELMLAB_DIR/podinfo-defaults.yaml"
grep -nE '^replicaCount:|^ui:|^  color:|^  message:|^service:|^  type:' "$HELMLAB_DIR/podinfo-defaults.yaml"
```

Expected results:

- Each `lh show` command first prints `Pulled: ghcr.io/stefanprodan/charts/podinfo@sha256:258d0da5...` and `Digest: sha256:258d0da5...` on standard error, so they do not end up in the saved file.
- `show chart` prints the chart's metadata, including `name: podinfo`, `version: 6.17.0`, `appVersion: 6.17.0`, and `kubeVersion: '>=1.23.0-0'`.
- The `--jsonpath` line prints `1 ClusterIP #34577c []`: by default one replica behind a ClusterIP Service, the default UI color, and an empty message.
- The `grep` prints `3:replicaCount: 1`, `17:ui:`, `18:  color: "#34577c"`, `19:  message: ""`, `32:service:`, and `36:  type: ClusterIP`.

<details>
<summary>Solution notes for Task 2</summary>

The keys you need for this exercise are `replicaCount`, `ui.color`, and `ui.message`, and you found them from the chart rather than from memory; the same file shows `service.type` and `service.nodePort` if a task asks you to expose the application. If you change one character of the digest in `HELMLAB_CHART`, the same commands fail with a `not found` error from the registry, which is the point of pinning by digest: only that exact artifact can be used.

</details>

### Task 3: Write a Values File and Render Before Installing

```bash
cat >"$HELMLAB_DIR/web-values.yaml" <<'EOF'
replicaCount: 2
ui:
  color: "#2e7d32"
  message: "release one"
EOF
lh template web "$HELMLAB_CHART" -f "$HELMLAB_DIR/web-values.yaml" --skip-tests >"$HELMLAB_DIR/rendered-web.yaml"
grep -nE '^kind:|^  name:|^  namespace:|^  replicas:|^  type:' "$HELMLAB_DIR/rendered-web.yaml"
grep -A1 -E 'PODINFO_UI_(COLOR|MESSAGE)' "$HELMLAB_DIR/rendered-web.yaml"

# Predict first: the same render with only --set replicaCount=3 and no values file
lh template web "$HELMLAB_CHART" --set replicaCount=3 --skip-tests >"$HELMLAB_DIR/rendered-set-only.yaml"
grep -nE '^  replicas:' "$HELMLAB_DIR/rendered-set-only.yaml"
grep -A1 -E 'PODINFO_UI_(COLOR|MESSAGE)' "$HELMLAB_DIR/rendered-set-only.yaml"
```

Expected results:

- The first `grep` prints a Service and then a Deployment: `4:kind: Service`, `6:  name: web-podinfo`, `7:  namespace: helm-lab`, `14:  type: ClusterIP`, then `30:kind: Deployment`, `32:  name: web-podinfo`, `33:  namespace: helm-lab`, and `40:  replicas: 2`.
- The second `grep` prints `- name: PODINFO_UI_MESSAGE` with `value: "release one"`, then `- name: PODINFO_UI_COLOR` with `value: "#2e7d32"`.
- The render without the values file has `40:  replicas: 3`, and its only UI variable is `PODINFO_UI_COLOR` with the chart's default `value: "#34577c"`: no message variable exists at all. Keep that in mind for Task 5.

<details>
<summary>Solution notes for Task 3</summary>

Nothing has touched the cluster yet; `helm template` rendered everything on your machine. `--skip-tests` drops the chart's three test Pods, which only `helm test` would create. The release name `web` became the resource prefix, and the namespace came from `lh`'s `--namespace helm-lab`. Rendering is where you prove each override landed in the field you expected.

</details>

### Task 4: Install and Verify Both Layers

```bash
lh install web "$HELMLAB_CHART" --create-namespace -f "$HELMLAB_DIR/web-values.yaml" --wait --timeout 3m
lh list
lk get deployment,service
lk get secrets -l owner=helm,name=web
```

Expected results:

- The install returns after the Deployment is ready, because `--wait` alone selects Helm 4's `watcher` strategy. It prints `NAME: web`, `NAMESPACE: helm-lab`, `STATUS: deployed`, `REVISION: 1`, and `DESCRIPTION: Install complete`, then the chart's `NOTES`.
- `lh list` shows one row: `web`, `helm-lab`, revision `1`, `deployed`, chart `podinfo-6.17.0`, app version `6.17.0`.
- `deployment.apps/web-podinfo` shows `READY` `2/2`, and `service/web-podinfo` has `TYPE` `ClusterIP` with `PORT(S)` `9898/TCP,9999/TCP`.
- One Secret, `sh.helm.release.v1.web.v1`, with `TYPE` `helm.sh/release.v1` and `DATA` `1`.

### Task 5: The Upgrade That Drops Your Values

Every check in Tasks 5 to 7 reads the same three fields from the Deployment: its replica count, the `PODINFO_UI_COLOR` value, and the `PODINFO_UI_MESSAGE` value in brackets, so an absent message shows as `[]`. Define the check once:

```bash
web_check() {
  lk get deployment web-podinfo -o jsonpath='{.spec.replicas} {.spec.template.spec.containers[0].env[?(@.name=="PODINFO_UI_COLOR")].value} [{.spec.template.spec.containers[0].env[?(@.name=="PODINFO_UI_MESSAGE")].value}]{"\n"}'
}
web_check
```

Expected result: `2 #2e7d32 [release one]`, the values from your file.

Before running the next block, predict the replica count, the color, and the message after an upgrade that passes only `--set replicaCount=3`.

```bash
lh upgrade web "$HELMLAB_CHART" --set replicaCount=3 --wait --timeout 3m
lh get values web
web_check
```

Expected results: the upgrade prints `Release "web" has been upgraded. Happy Helming!`, then `STATUS: deployed`, `REVISION: 2`, and `DESCRIPTION: Upgrade complete`. `lh get values web` prints `USER-SUPPLIED VALUES:` and only `replicaCount: 3`. The check prints `3 #34577c []`: three replicas, the chart's default color, and no message. This revision is broken on purpose: the color and the message from your values file are gone, because supplying a new value made Helm start again from the chart's defaults.

### Task 6: Read the History and Roll Back

Restore the values from revision 1 and prove the Deployment matches them again. Part 5 shows how `helm history` names that revision and how `helm rollback` records the restore as a new revision.

<details>
<summary>Commands for Task 6</summary>

```bash
lh history web
lh get values web --revision 1
lh rollback web 1 --wait --timeout 3m
lh history web
web_check
```

</details>

Expected results:

- The first history shows revision `1` `superseded` with `Install complete` and revision `2` `deployed` with `Upgrade complete`, both with chart `podinfo-6.17.0`.
- `get values --revision 1` prints `USER-SUPPLIED VALUES:` with `replicaCount: 2` and a `ui:` block holding the color `#2e7d32` and `message: release one`.
- The rollback prints `Rollback was a success! Happy Helming!`.
- The second history adds revision `3`, `deployed`, with the description `Rollback to 1`; revisions `1` and `2` are `superseded`.
- The check prints `2 #2e7d32 [release one]`: the restore is verified.

### Task 7: Upgrade Narrowly Without Losing Values

Set three replicas without losing the `ui` values from the restored release. Part 5 shows which flag keeps the previous user-supplied values when the chart version stays the same.

<details>
<summary>Commands for Task 7</summary>

```bash
lh upgrade web "$HELMLAB_CHART" --reuse-values --set replicaCount=3 --wait --timeout 3m
lh get values web
web_check
```

</details>

Expected results: `REVISION: 4` and `DESCRIPTION: Upgrade complete`. `lh get values web` prints `replicaCount: 3` together with the `ui` values from revision 3. The check prints `3 #2e7d32 [release one]`.

<details>
<summary>Solution notes for Tasks 5 to 7</summary>

Tasks 5 and 7 differ by one flag. Without a reuse flag, any new value makes Helm discard the previous user-supplied values, so revision 2 was built from chart defaults plus `replicaCount=3`. With `--reuse-values`, Helm merged the new value over revision 3's values. The rollback in Task 6 did not erase revision 2; it created revision 3 from revision 1's chart and values, which is why the history keeps the whole story. If this upgrade had also moved to a newer chart version, `--reset-then-reuse-values` would have kept your values and taken the new chart's defaults.

</details>

### Task 8: Read Helm's Release Records

```bash
lk get secrets -l owner=helm,name=web -L status,version
lk get secret sh.helm.release.v1.web.v4 -o jsonpath='{.type} {.metadata.labels.status} {.metadata.labels.version}{"\n"}'
```

Expected results: four Secrets, `sh.helm.release.v1.web.v1` to `sh.helm.release.v1.web.v4`, each with `TYPE` `helm.sh/release.v1` and `DATA` `1`. The `STATUS` column reads `superseded` for versions 1 to 3 and `deployed` for version 4, and the `VERSION` column reads `1` to `4`. The second command prints `helm.sh/release.v1 deployed 4`.

### Task 9: Uninstall, Keeping History, Then Purge

```bash
lh uninstall web --keep-history --wait --timeout 3m
lk get deployment,service
lh list --uninstalled
lh history web
lk get secrets -l owner=helm,name=web -L status
lh uninstall web
lk get secrets -l owner=helm,name=web
lk get namespace helm-lab
```

Expected results:

- The first uninstall prints `release "web" uninstalled`, and `lk get deployment,service` prints `No resources found in helm-lab namespace.`
- `lh list --uninstalled` shows `web` at revision `4` with status `uninstalled`, and `lh history web` still lists all four revisions, revision `4` now `uninstalled` with `Uninstallation complete`.
- All four Secrets remain; version 4's `STATUS` is `uninstalled`.
- The second `lh uninstall web` also prints `release "web" uninstalled`, this time purging the kept records, so the next `get secrets` prints `No resources found in helm-lab namespace.`
- The namespace `helm-lab` is still `Active`: `--create-namespace` created it outside the release, so uninstall does not remove it.

### Predict and transfer: release identity, values precedence and upgrade values

These cards practice the Implement, Evaluate and Diagnose outcomes: name the release Helm will change, the value the chart will receive, which upgrade flag keeps or drops configuration, and what a release Secret controls, before you run the command.

**Card A.** Release `web` exists in both `default` and `helm-lab`. The current namespace is `default`. Someone runs `helm rollback web` with no `-n`. What does `helm history web -n helm-lab` show afterward?

<details>
<summary>Check which release a bare rollback changes</summary>

Failure layer: treating a release name as cluster-wide. `helm rollback` with no `-n` uses the current namespace, so this command changes the release in `default` and leaves the `helm-lab` history as it was. Next action: pass `-n helm-lab` when that is the release you mean, and read `helm history web -n helm-lab` before you roll anything back.

</details>

**Card B.** A chart expects an image tag as a string. The install command includes `--set 'tag="1234"'`. What characters does the chart receive for `tag`?

<details>
<summary>Check what the quoted --set value contains</summary>

Failure layer: expecting shell quotes to set the value's type. In `--set 'tag="1234"'` the double quotes are part of the value, so the chart receives `"1234"` including the quote characters. Next action: use `--set-string tag=1234`, or quote `1234` in a values file, and render before you install.

</details>

**Card C.** An operator deletes the Secret `sh.helm.release.v1.web.v1` and expects the Deployment, Service, and Pods to disappear with it. Traffic still reaches the application. What did that deletion remove, and what is still running?

<details>
<summary>Check what deleting a release Secret removes</summary>

Failure layer: treating Helm release metadata as the live workload lifecycle controller. Deleting the Secret removes Helm's record of that revision. The Deployment, Service, and Pods stay, because their controllers do not read that Secret to decide whether to run. Next action: use `helm uninstall <release> -n <namespace>` for removal, and if metadata is already missing, inspect the remaining Kubernetes objects and their `meta.helm.sh/release-name` annotations before choosing adoption or manual cleanup.

</details>

**Card D.** A release was installed from chart `6.16.0` with custom `ui` values. The next command is `helm upgrade web podinfo/podinfo --version 6.17.0 --reuse-values`. The new chart adds a default the old chart did not have. Does the release pick up that new default?

<details>
<summary>Check whether --reuse-values takes a new chart default</summary>

Failure layer: combining `--reuse-values` with a chart version change and expecting the new chart's defaults. `--reuse-values` rebuilds the previous release's merged values and uses them in place of the new chart's defaults, so a default the new version adds is not applied. Next action: use `--reset-then-reuse-values` when the chart version changes, or pass a complete values file.

</details>

**Success Criteria**: You are done when you can support each claim with command output rather than memory.

- [ ] Explained the difference between the chart name, release name, namespace, and rendered Kubernetes resource names.
- [ ] Found the values keys for replica count, UI color, and message, and the Service keys, from the chart instead of guessing them.
- [ ] Rendered the release before installing and pointed to each override in the rendered manifest.
- [ ] Proved the install was created by Helm by showing release status, history, and Helm-owned Secrets.
- [ ] Explained, from `helm get values` before and after, why the Task 5 upgrade dropped your settings and the Task 7 upgrade kept them.
- [ ] Rolled the release back and verified the result with both Helm and Kubernetes commands.
- [ ] Uninstalled with `--keep-history`, read the kept history, and purged it.

### Cleanup

Remove only what Setup created: this run's kind cluster (which also removes the release and every exercise object) and the run's private directory with its kubeconfig, values and rendered files, the Helm binary the block installed, and Helm configuration and cache. The function refuses to run unless this session created the cluster and `HELMLAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `HELMLAB_DIR`, so a directory and a name restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by its per-run name with the Docker provider (the same provider Setup used, whatever `KIND_EXPERIMENTAL_PROVIDER` your shell sets) and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's files, its `kubectl` cache directory and the empty directory. It never touches another kind cluster, your usual kubeconfig, your own Helm settings, or your own `kubectl` cache.

```bash
helmlab_cleanup() {
  local clusters daemon recorded extra
  [[ ${HELMLAB_CREATED:-} == true && -n ${HELMLAB_CLUSTER:-} && -d ${HELMLAB_DIR:-} && -n ${HELMLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $HELMLAB_DIR =~ ^/tmp/cka-helm\.[[:alnum:]]{8}$ ||
    $HELMLAB_CLUSTER != "cka-helm-$(printf %s "${HELMLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$HELMLAB_DIR and $HELMLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$HELMLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$HELMLAB_DOCKER_ID" ]]; then
    echo "The daemon record $HELMLAB_DIR/docker-id is missing or differs from HELMLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run helmlab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$HELMLAB_CLUSTER" --kubeconfig "$HELMLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $HELMLAB_DIR until deletion of $HELMLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$HELMLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $HELMLAB_CLUSTER; run helmlab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$HELMLAB_DIR/helm" "$HELMLAB_DIR/cache" "$HELMLAB_DIR/bin" &&
    rm -f -- "$HELMLAB_DIR/kubeconfig" "$HELMLAB_DIR/podinfo-defaults.yaml" "$HELMLAB_DIR/web-values.yaml" \
      "$HELMLAB_DIR/rendered-web.yaml" "$HELMLAB_DIR/rendered-set-only.yaml" &&
    if ! extra=$(find "$HELMLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $HELMLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$HELMLAB_DIR/docker-id" && rmdir -- "$HELMLAB_DIR" || { printf '%s\n' "$recorded" > "$HELMLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $HELMLAB_CLUSTER and $HELMLAB_DIR."
  unset HELMLAB_CREATED HELMLAB_CLUSTER HELMLAB_DIR HELMLAB_DOCKER_ID HELMLAB_CHART helmlab_minor
  unset -f lk lh web_check
}
if ! helmlab_cleanup; then
  echo "helmlab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected result: kind prints `Deleting cluster "cka-helm-..."`, then the final line reads `Removed kind cluster cka-helm-<suffix> and /tmp/cka-helm.<suffix>.` There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. If you stopped after Task 5, deleting the cluster is the restore, because the broken release exists only inside this run's cluster. If `rmdir` reports that the directory is not empty, you saved other files there; move them out, leave the `docker-id` file in place, and run the Cleanup block again. If `kind get clusters` fails, the function keeps the run's directory and variables so you can run it again once kind works. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `rm -f "$HELMLAB_DIR/kubeconfig" "$HELMLAB_DIR/kubeconfig.lock"` and run the Cleanup block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, recover in a new one with the `HELMLAB_DIR=...`, `HELMLAB_CLUSTER=...` and `HELMLAB_DOCKER_ID=...` lines Setup printed (if you no longer have them, `ls -d /tmp/cka-helm.*` shows run directories, and each cluster name is `cka-helm-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `HELMLAB_DOCKER_ID=$(<"$HELMLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone). Set the variables to those values, confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `HELMLAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and it deletes the cluster through the run's own kubeconfig, so kind never touches your usual kubeconfig. Do this only for a run directory and cluster you know this exercise created.

## Sources

Helm behaviour was checked on 2026-11-30 against Helm v4.3.2 and v3.22.1: their official release binaries (downloaded from `get.helm.sh` and verified against the published SHA-256 checksums), whose `--help` text was compared flag by flag; the Helm documentation; and the Helm source at the `v4.3.2` tag. The podinfo chart's repository, `show`, and `template` output in Tasks 1 to 3 was produced with that Helm v4.3.2 binary on the same date. Kubernetes behaviour was checked against the current kubernetes.io pages, which document Kubernetes 1.37. Each entry names what it backs. <!-- exam-version-literal: example 1.37 -->

- [Helm v4.3.2 release](https://github.com/helm/helm/releases/tag/v4.3.2) and [Helm releases](https://github.com/helm/helm/releases) — the current release and its 2026-11-13 date, v4.3.0 (2026-09-09, Kubernetes client libraries bumped to 0.37), v3.22.0 and v3.22.1, and the `get.helm.sh` archives with `.sha256sum` files; [v3.0.0](https://github.com/helm/helm/releases/tag/v3.0.0) (2019-11-13) and [v4.0.0](https://github.com/helm/helm/releases/tag/v4.0.0) (2025-11-12) for the dates in Did You Know.
- [`config_flags.go` at v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/cli-runtime/pkg/genericclioptions/config_flags.go) and Helm's [`pkg/cli/environment.go`](https://github.com/helm/helm/blob/v4.3.2/pkg/cli/environment.go) — `kubectl` keeps discovery and HTTP caches under `--cache-dir`, defaulting to `$KUBECACHEDIR` or `~/.kube/cache`; Helm v4.3.2 (and v3.22.1) builds its Kubernetes client without a cache directory, so only `KUBECACHEDIR` moves Helm's cache. <!-- exam-version-literal: historical 1.37 -->
- [Helm Version Support Policy](https://helm.sh/docs/topics/version_skew/) and its [Helm 3 version](https://helm.sh/docs/v3/topics/version_skew/) — Kubernetes 1.37 to 1.34 for Helm 4.3.x and Helm 3.22.x, and the `n-3` compatibility rule. <!-- exam-version-literal: example 1.34 1.37 -->
- [Helm 4 Overview](https://helm.sh/docs/overview/) — server-side apply for new releases and the previous method on upgrade and rollback, `--atomic` renamed to `--rollback-on-failure` and `--force` to `--force-replace` with deprecated aliases, post-renderers as plugins, and `helm registry login` with the domain name only.
- [Helm 4 Released](https://helm.sh/blog/helm-4-released/) and [Helm v3 end of life](https://helm.sh/blog/helm-v3-end-of-life) — the Helm 4 release, the final Helm 3 feature release on 9 September 2026, and Helm 3 security fixes ending on 10 February 2027.
- [Installing Helm](https://helm.sh/docs/intro/install/) — binary releases, the `get-helm-4` installer script, and community packages that the Helm project does not support.
- [Using Helm](https://helm.sh/docs/intro/using_helm/) — `--set` merged over `--values` with higher precedence, the rightmost values file winning, `helm uninstall --keep-history`, and `helm list --uninstalled`.
- Command references for [helm install](https://helm.sh/docs/helm/helm_install/), [helm upgrade](https://helm.sh/docs/helm/helm_upgrade/), [helm rollback](https://helm.sh/docs/helm/helm_rollback/), [helm uninstall](https://helm.sh/docs/helm/helm_uninstall/), [helm list](https://helm.sh/docs/helm/helm_list/), [helm history](https://helm.sh/docs/helm/helm_history/), [helm template](https://helm.sh/docs/helm/helm_template/), [helm show values](https://helm.sh/docs/helm/helm_show_values/), [helm get values](https://helm.sh/docs/helm/helm_get_values/) and [helm get manifest](https://helm.sh/docs/helm/helm_get_manifest/) — every flag and default the lesson uses, including `--dry-run` modes, `--wait` strategies (`watcher` alone, `hookOnly` when omitted, `legacy`), `--server-side`, `--reuse-values`, `--reset-then-reuse-values`, `--reset-values`, `--history-max` (default 10), `--take-ownership`, `--replace`, `--skip-tests`, `--jsonpath`, and Helm 4's `helm list` showing every status. The Helm 3 columns of the snapshot table come from the same pages for Helm 3 ([for example `helm list`](https://helm.sh/docs/v3/helm/helm_list/)) and the v3.22.1 binary's help.
- [Developing Charts](https://helm.sh/docs/topics/charts/) — the chart layout, `apiVersion: v2`, `kubeVersion`, about 50 Sprig functions, and CRDs in `crds/` installed first and never templated, upgraded or deleted; [Custom Resource Definitions best practices](https://helm.sh/docs/chart_best_practices/custom_resource_definitions/) — "There is no support at this time for upgrading or deleting CRDs using Helm."
- [Chart Hooks](https://helm.sh/docs/topics/charts_hooks/) — the hook types, including `test`; [Chart Development Tips and Tricks](https://helm.sh/docs/howto/charts_tips_and_tricks/) — `helm.sh/resource-policy: keep` and the orphaned resource it leaves.
- [Built-in Objects](https://helm.sh/docs/chart_template_guide/builtin_objects/) and [Values Files](https://helm.sh/docs/chart_template_guide/values_files/) — `.Release.Name`, `.Release.Revision`, and `.Values`.
- [Advanced Helm Techniques: storage backends](https://helm.sh/docs/topics/advanced/) — release information stored in Secrets in the release namespace by default, and `HELM_DRIVER`.
- [Use OCI-based registries](https://helm.sh/docs/topics/registries/) — `oci://` references in `pull`, `show`, `template`, `install` and `upgrade`, installing by digest, and the host-only registry login.
- Helm source at v4.3.2: [`pkg/storage/storage.go`](https://github.com/helm/helm/blob/v4.3.2/pkg/storage/storage.go) (the `sh.helm.release.v1` key and history trimming) and [`pkg/storage/driver/secrets.go`](https://github.com/helm/helm/blob/v4.3.2/pkg/storage/driver/secrets.go) (Secret type `helm.sh/release.v1`, the `owner`, `name`, `status` and `version` labels, the single `release` data key); [`pkg/action/upgrade.go`](https://github.com/helm/helm/blob/v4.3.2/pkg/action/upgrade.go) (which values each upgrade uses, and the pending-release refusal, whose text is in [`pkg/action/action.go`](https://github.com/helm/helm/blob/v4.3.2/pkg/action/action.go)); [`pkg/action/rollback.go`](https://github.com/helm/helm/blob/v4.3.2/pkg/action/rollback.go) (a new revision described `Rollback to <n>`, the previous revision by default, no pending or uninstalled refusal); [`pkg/action/uninstall.go`](https://github.com/helm/helm/blob/v4.3.2/pkg/action/uninstall.go) (`Uninstallation complete`, kept history, and purging on a second uninstall); [`pkg/action/install.go`](https://github.com/helm/helm/blob/v4.3.2/pkg/action/install.go) (`Install complete`, name reuse only with `--replace`, and the namespace created outside the release); [`pkg/action/validate.go`](https://github.com/helm/helm/blob/v4.3.2/pkg/action/validate.go) (the ownership label and annotations and the `invalid ownership metadata` error); [`pkg/strvals/parser.go`](https://github.com/helm/helm/blob/v4.3.2/pkg/strvals/parser.go) (`--set` turning whole numbers, `true`, `false` and `null` into typed values and keeping quotes); and the command output strings in [`pkg/cmd/`](https://github.com/helm/helm/tree/v4.3.2/pkg/cmd).
- [podinfo chart README](https://github.com/stefanprodan/podinfo/blob/master/charts/podinfo/README.md), [podinfo 6.17.0 release](https://github.com/stefanprodan/podinfo/releases/tag/6.17.0), and the chart's [`values.yaml`](https://github.com/stefanprodan/podinfo/blob/6.17.0/charts/podinfo/values.yaml) and [`Chart.yaml`](https://github.com/stefanprodan/podinfo/blob/6.17.0/charts/podinfo/Chart.yaml) at 6.17.0 — the repository and OCI install commands, Cosign-signed charts on GitHub Container Registry, and the value keys and defaults the lab uses. The digest `sha256:258d0da5...` is the one `ghcr.io` returned for `ghcr.io/stefanprodan/charts/podinfo:6.17.0` on 2026-11-30, the same digest Helm printed on pull.
- [Bitnami catalog change announcement](https://github.com/bitnami/charts/issues/35164) (2025) — no new Bitnami images or charts published to Docker Hub after 28 August 2025, and existing charts not working out of the box without image overrides; the reason this lesson no longer uses `bitnami/nginx`.
- [CKA product page](https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/) — "Use Helm and Kustomize to install cluster components" under Cluster Architecture, Installation and Configuration (25%); [CKA and CKAD exam tips](https://docs.linuxfoundation.org/tc-docs/certification/tips-cka-and-ckad) and [CKA, CKAD and CKS FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks) — the exam's Kubernetes version and preinstalled tools, with no Helm version stated (checked 2026-11-30).
- [Helm at the CNCF](https://www.cncf.io/projects/helm/) and the [graduation announcement](https://www.cncf.io/announcements/2020/04/30/cloud-native-computing-foundation-announces-helm-graduation/) — created at Deis in 2015, introduced at the first KubeCon, accepted in June 2018, graduated in 2020.
- [Managing Workloads: Helm](https://kubernetes.io/docs/concepts/workloads/management/#external-tools) — Kubernetes' own description of Helm charts; [Recommended Labels](https://kubernetes.io/docs/concepts/overview/working-with-objects/common-labels/) — `app.kubernetes.io/managed-by` with the example value `Helm`.
- [Server-Side Apply](https://kubernetes.io/docs/reference/using-api/server-side-apply/) — field managers, conflicts when an apply changes a field another manager owns, and forcing.
- [Secrets](https://kubernetes.io/docs/concepts/configuration/secret/) — base64-encoded data, storage unencrypted in etcd by default, and custom Secret types; [Namespaces](https://kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/) — names unique within a namespace.
- [Service: type NodePort](https://kubernetes.io/docs/concepts/services-networking/service/#type-nodeport) — the default 30000-32767 range and choosing your own `nodePort`; [Deployments: rolling back](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/#rolling-back-a-deployment) — `kubectl rollout undo` and `revisionHistoryLimit`.
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` digest used by the lab (also in `docs/pins/kubernetes.yaml`); [Version Skew Policy: kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl within one minor of the API server, so 1.36 to 1.38 for the 1.37 lab cluster. <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- [KubeDojo lab: CKA 1.3 Helm](https://killercoda.com/kubedojo/scenario/cka-1.3-helm) — the hosted scenario linked from this module's metadata.

## Next Module

[Module 1.4: Kustomize](../module-1.4-kustomize/) - Template-free configuration management with overlays, and how it compares to Helm's templating approach.
