---
title: "Module 1.2: GitOps"
slug: prerequisites/modern-devops/module-1.2-gitops
revision_pending: false
sidebar:
  order: 3
---

> **Complexity**: `[MEDIUM]` — Desired state, drift and reconciliation.
>
> **Time to Complete**: 80–110 minutes (planning estimate for reading, setup, practice and cleanup).
>
> **Prerequisites**: [Module 1.1: Infrastructure as Code](/prerequisites/modern-devops/module-1.1-infrastructure-as-code/), [Git Basics](/prerequisites/zero-to-terminal/module-0.6-git-basics/), and [Kubernetes Basics](/prerequisites/kubernetes-basics/), including [YAML for Kubernetes](/prerequisites/kubernetes-basics/module-1.8-yaml-kubernetes/).

## What You'll Be Able to Do

- **Design** a manifest repository that stays separate from application source, and promote an environment by a reviewed commit.
- **Diagnose** drift by comparing the Git file, a preview and the live object.
- **Evaluate** the pipeline access a pull-based automated sync removes, and the access a pipeline keeps when it pushes a change to the API.
- **Rehearse** reconciliation with Git and `kubectl`, and identify automated sync, prune and self-heal in the dated tool snapshot.
- **Compare** keeping manifests in the application repository with keeping them in a separate repository.

## Why This Module Matters

**Hypothetical scenario:** During an incident, someone raises a Deployment's replica count in the cluster. The next person sees 5 replicas live and 2 in the Git file. Which value should the next reconciliation use, and what would show that the live change was intentional?

GitOps, in the OpenGitOps principles v1.0.0, is a set of principles for operating and managing software systems. The desired state of a system managed this way has to be declarative, versioned and immutable, pulled automatically and continuously reconciled. The glossary's state store is the place that keeps immutable versions of those declarations. Git is the canonical example. Another system that meets the same criteria may be used.

The exercise below does not install Argo CD or Flux. It uses a local Git repository and `kubectl apply` so you can see a file, a preview and a live Deployment change on purpose. Dated product versions appear with the example that uses them: Argo CD v3.6.4 in Repository Separation and Promotion and in the snapshot, Git 2.56.1 in Rollback as a New Commit, and the maturity dates in the snapshot. The OpenGitOps wording is the framework for those examples. The exercise follows the snapshot.

## The Four Principles

The [OpenGitOps principles v1.0.0](https://raw.githubusercontent.com/open-gitops/documents/v1.0.0/PRINCIPLES.md) require the desired state of a managed system to have these properties. The wording below stays inside that document and its [glossary](https://raw.githubusercontent.com/open-gitops/documents/v1.0.0/GLOSSARY.md).

| Principle | What v1.0.0 says |
| --- | --- |
| Declarative | Desired state is expressed declaratively. A declarative description states the desired operating state without specifying the procedures used to achieve it. |
| Versioned and immutable | Desired state is stored in a way that enforces immutability, versioning and a complete version history. |
| Pulled automatically | Software agents automatically pull desired-state declarations from the source. |
| Continuously reconciled | Software agents continuously observe actual system state and attempt to apply the desired state. |

The picture below restates two of those properties: agents pull a declaration from the state store, then observe actual state and attempt to apply desired state. It is a picture of the v1.0.0 wording, not a diagram of a vendor controller.

```mermaid
flowchart LR
  store[State store]
  agent[Software agent]
  live[Live system]
  store -->|pull the declaration| agent
  agent -->|attempt to apply desired state| live
  live -->|observe actual state| agent
```

The glossary says "continuous" means reconciliation continues to happen, not that it must be instantaneous. Drift is when actual state has moved, or is moving, away from desired state. Reconciliation is the process of ensuring actual state matches desired state. It is triggered by divergence: unintentional drift, or an intentional new declaration. The state store should provide access control and auditing. Desired state generally does not include persistent application data such as database contents. It often does include credentials for that data, or configuration for data-recovery tools.

**Pause and predict.** The Git file requests 2 replicas. Someone has set the live Deployment to 5 and has not stored a new declaration. Using the glossary above, is that live edit drift, a new desired-state declaration, or both? Write your answer before you open the feedback.

<details><summary>Check your reasoning</summary>

Drift is actual state that has moved away from desired state. An intentional new declaration is a new version in the state store. The live edit, with no new stored declaration, is drift. It becomes the desired state when someone stores that count as a new declaration. The snapshot, later, is where one product's defaults say whether a live edit starts a sync by itself.

</details>

## Pull Delivery and Push Delivery

OpenGitOps v1.0.0 says software agents pull desired-state declarations from the source. This lesson uses the word push for a job that calls the cluster API. The table says who makes that call.

| Shape | Who calls the cluster API for that step |
| --- | --- |
| Pull | The person or the pipeline does not. The new version in the state store is the commit. |
| Push | The job does. This lesson's `kubectl apply` is that call. The v1.0.0 principles do not define the word push. |

The access a pipeline can give up is stated in the snapshot's Argo CD row, for the Argo CD API server.

## Drift, Apply, and Field Ownership

The [Deployment concept page](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) says a Deployment provides declarative updates for Pods and ReplicaSets. You describe a desired state in a Deployment, and the Deployment controller changes the actual state to the desired state at a controlled rate. The `.spec.replicas` field is the desired count on the object. Status, including ready replicas, is a separate reading. The controller reconciles the object in the API. It does not read the Git file on your computer.

In this lesson, drift is the glossary's name for actual state that has moved, or is moving, away from desired state. The exercise manufactures it with `kubectl scale`, then uses `kubectl diff` and `kubectl apply` so you can see the file, the preview and the live spec as three different inputs.

**Pause and predict.** An autoscaler should own the replica count, and the Git manifest also sets `replicas`. What conflict appears the next time someone applies that manifest? Write your answer before you open the feedback.

<details><summary>Check your reasoning</summary>

The manifest still declares a replica count, so an apply that sends that field submits the Git value as the Deployment's desired count. The snapshot records the warning not to track `replicas` in Git when a Horizontal Pod Autoscaler should manage the count, and a sample that ignores `spec.replicas`.

**Lesson advice.** Omit `replicas` from Git when another controller should own the count. Do not describe that choice as "Git always wins."

</details>

## Repository Separation and Promotion

A manifest repository stores the declarations you apply. An application repository stores the source a pipeline builds. The [Argo CD v3.6.4 best-practices page](https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.4/docs/user-guide/best_practices.md), recorded in the dated snapshot, gives five reasons for a separate repository that holds the Kubernetes manifests. Each row states that page's contrast. That page does not state a benefit of keeping the manifests in the application repository.

| Documented property | Separate manifest repository | Contrast the same page states |
| --- | --- | --- |
| Application build | You can modify the manifests without triggering an entire CI build. The page's example is bumping the number of replicas in a Deployment spec. | The contrast is triggering an entire CI build. |
| Audit history | A repository that holds configuration has a cleaner Git history. | The noise comes from check-ins due to normal development activity. |
| One deployed unit | Services built from multiple Git repositories can be deployed as a single unit. The page's examples are ELK, and Kafka with ZooKeeper. | It may not make sense to store the manifests in one component's source repository. |
| Commit access | Separate repositories let commit access to the source-code repository differ from commit access to the config repository. | The people developing the application may not be the people who can or should push to production. |
| Pipeline retrigger | A separate repository to push config changes to prevents the loop named in the next cell. | Pushing manifest changes to the same Git repository can trigger an infinite loop of build jobs and Git commit triggers. |

**Hypothetical scenario:** Staging and production each apply their own file. Staging's file requests 2 replicas. Production's file requests 2 replicas as well. Promoting production to 1 replica means a reviewed commit that changes the production file. Staging's file stays at 2. In this lesson's scenario the two files live in the manifest repository, one for staging and one for production. That layout is the scenario, not a tree copied from the best-practices page.

```text
manifest repository
  staging file: 2 replicas
  production file: 2 replicas, then a reviewed commit that sets production to 1
```

**Lesson advice.** Put production manifests in a repository whose commit access is separate from application source when the people who may change production are not the people who may change the application. Review the production commit before a reconciler, or a person, applies it.

## Secrets in a State Store

The [Kubernetes secrets good-practice page](https://kubernetes.io/docs/concepts/security/secrets-good-practices/) says that if you configure a Secret through a manifest, with the secret data encoded as base64, sharing that file or checking it into a source repository means the secret is available to everyone who can read the manifest. It also says base64 encoding is not an encryption method and provides no additional confidentiality over plain text. By default, Secret objects are stored unencrypted in etcd. Encryption at rest is a separate configuration. The same page says you can keep confidential data in a third-party secrets store outside the cluster and configure Pods to access that information. It names the Secrets Store CSI Driver as a DaemonSet that lets the kubelet mount those secrets into Pods you authorize. This lesson does not configure that driver.

The glossary notes that desired state often includes credentials, or configuration for data-recovery tools, even though it generally does not include database contents. Those two statements answer different questions: what a GitOps declaration may need to contain, and what Kubernetes says happens when the secret bytes sit in a manifest that other people can read.

**Lesson advice.** Do not commit a Secret manifest that carries the secret data. Keep the credential out of the Git file the reconciler pulls, and use a store whose access control you have actually configured.

## Rollback as a New Commit

The [Git 2.56.1 revert manual](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-revert.adoc) says `git revert` records new commits that reverse the changes earlier commits introduced, and that this requires a clean working tree. It points to `git reset`, particularly `--hard`, when the goal is to throw away uncommitted changes.

Reverting a merge commit needs `-m` and a parent number. The manual says you otherwise do not know which side of the merge is the mainline. It also says reverting a merge declares that you will never want the tree changes brought in by the merge, and that this may or may not be what you want. The exercise reverts an ordinary non-merge commit, so the command does not pass `-m`.

The snapshot's Argo CD row records the rollback limit that applies while automatic sync is enabled.

## Tool Snapshot — as of 2026-12

**Lesson advice.** Verify these versions, fields and maturity dates against upstream before you rely on them. The rows are peers. Nothing here ranks a tool or claims a market share.

The OpenGitOps documents are pinned at tag v1.0.0. The Argo CD documents are pinned at tag v3.6.4. The Flux documents are the kustomize-controller and source-controller repositories at tag v1.10.2. The CNCF sentences were retrieved on 2026-12-08.

| Project | Pin | Dated fact from that pin |
| --- | --- | --- |
| OpenGitOps | documents v1.0.0 | Four required properties of desired state: declarative, versioned and immutable, pulled automatically, continuously reconciled. |
| Argo CD | docs at v3.6.4 | Automated sync pulls after a commit. By default it does not delete resources removed from Git and does not sync merely because the live object changed. `prune: true` and `selfHeal: true` change those two defaults. With prune, automated sync still refuses to empty the application unless `allowEmpty` is true. `timeout.reconciliation` in `argocd-cm` defaults to 120s with 60s of jitter. Rollback cannot be performed while automated sync is enabled. CI/CD pipelines no longer need direct access to the Argo CD API server to perform the deployment: the pipeline makes a commit and pushes the manifest change, and the agent pulls. |
| Flux | kustomize-controller v1.10.2 | `.spec.interval` and `.spec.prune` are required. The documented example sets `interval: 10m` and `prune: true`, and says that example runs a server-side apply dry-run every ten minutes as specified by `.spec.interval`. The spec says the minimum interval should be 60 seconds. When the Git revision changes, the manifests are reconciled automatically. A change to `.metadata.generation`, or a change to the source revision, is handled outside that interval. Prune true deletes previously applied objects that are missing from the current revision. The annotation `kustomize.toolkit.fluxcd.io/prune: disabled` disables prune for one resource. |
| CNCF project pages | retrieved 2026-12-08 | Argo was accepted on March 26, 2020 at Incubating and moved to Graduated on December 6, 2022. Flux was accepted on July 15, 2019, moved to Incubating on March 12, 2021, and moved to Graduated on November 30, 2022. |

Read the Argo CD row for automated sync, prune, self-heal, the rollback limit, and the access a pipeline can give up. The illustrations below quote fields from those pages. The combined automated block is a lesson adaptation: `prune: true` and `selfHeal: true` appear in separate samples on the automated sync page.

**Lesson advice.** Read the pipeline-access sentence in that row as a statement about the Argo CD API server. Do not treat it as a description of every credential a controller can hold. Decide which jobs may call an API and which jobs may commit without calling one.

The [Argo CD v3.6.4 best-practices page](https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.4/docs/user-guide/best_practices.md) recommends a separate Git repository for Kubernetes manifests, so config stays apart from application source. The five reasons are the comparison table in Repository Separation and Promotion.

The same page says a remote Kustomize base that tracks a branch HEAD can change meaning without a new commit in your repository, because the upstream base moved. A Kustomize base, in that example, is the upstream manifests the kustomization points at. The page shows a Git tag or commit ref as the form that keeps the rendered manifests stable. It also says that if you want the replica count managed by a Horizontal Pod Autoscaler, you would not want to track `replicas` in Git.

The [Argo CD v3.6.4 diffing page](https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.4/docs/user-guide/diffing.md) says an application can be OutOfSync immediately after a successful sync. One reason it gives is that a controller or [mutating webhook](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#mutatingadmissionwebhook) is altering the object after it was submitted to Kubernetes so it differs from the one in Git. The [admission controllers page](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#mutatingadmissionwebhook) says the MutatingAdmissionWebhook controller calls any mutating webhooks which match the request, and that each matching webhook may modify the object. For Horizontal Pod Autoscaler objects, the Argo CD v3.6.4 diffing page says the HPA controller is known to reorder `spec.metrics`. That diffing page shows a sample that ignores `spec.replicas` for Deployments, and a narrower sample that also names one Deployment and namespace.

Lesson adaptation of the v3.6.4 automated sync page. `prune: true` and `selfHeal: true` are separate samples on that page, placed together here. It is not part of the exercise.

```yaml
spec:
  syncPolicy:
    automated:
      prune: true
      selfHeal: true
```

Illustration from the v3.6.4 diffing page. This entry sets no name and no namespace, so the page's sample applies to Deployments in the application. The same page also shows a narrower entry that sets `name` and `namespace`. It is not part of the exercise.

```yaml
spec:
  ignoreDifferences:
    - group: apps
      kind: Deployment
      jsonPointers:
        - /spec/replicas
```

Read the Flux row for the interval, the prune behavior and the example's timing. The [source-controller GitRepository spec](https://raw.githubusercontent.com/fluxcd/source-controller/v1.10.2/docs/spec/v1/gitrepositories.md) at the same tag is the peer document for the Git source. It is not a ranking.

Illustration from that v1.10.2 example. It is not a default for every Kustomization, it is not part of the exercise, and this lesson does not clone the example repository.

```yaml
apiVersion: source.toolkit.fluxcd.io/v1
kind: GitRepository
metadata:
  name: podinfo
  namespace: default
spec:
  interval: 5m
  url: https://github.com/stefanprodan/podinfo
  ref:
    branch: master
---
apiVersion: kustomize.toolkit.fluxcd.io/v1
kind: Kustomization
metadata:
  name: podinfo
  namespace: default
spec:
  interval: 10m
  targetNamespace: default
  sourceRef:
    kind: GitRepository
    name: podinfo
  path: "./kustomize"
  prune: true
  timeout: 1m
```

## Common Mistakes

| Mistake | Lesson advice |
| --- | --- |
| Treating a live replica count as the new desired state with no commit | **Lesson advice.** Compare the Git file, the preview and the live spec. Commit the live value when a review says the live change is the new target. |
| Tracking `replicas` in Git while expecting an autoscaler to own the count | **Lesson advice.** Leave `replicas` out of the manifest when the autoscaler should manage it. |
| Expecting a removed Git file to delete the live object | **Lesson advice.** Read the Argo CD row before you remove a file. That row states the prune default and the allow-empty switch. The Flux row states that prune true deletes previously applied objects that are missing from the current revision. |
| Checking a base64 Secret manifest into Git | **Lesson advice.** Base64 is not encryption. Do not commit the manifest that carries the secret data. |
| Using `git revert` to discard an uncommitted edit | **Lesson advice.** Revert requires a clean working tree and writes a new commit. The revert manual points to `git reset`, particularly `--hard`, for throwing away uncommitted changes. This lesson does not use reset. |
| Pointing a remote base at a branch HEAD | **Lesson advice.** Pin a tag or commit. The snapshot records why a branch HEAD can change the rendered manifests without a commit in your repository. |

## Quiz

<details><summary>1. The file requests 2 replicas and the live Deployment shows 5. What do you compare before you choose a repair?</summary>

The three readings are the Git file, a preview of what applying the file would change, and the live `.spec.replicas`. Ready replicas answer a different question: whether the Pods are up.

**Lesson advice.** If a review confirms that 5 was intentional, commit 5 and then apply that commit. If the file's 2 is still the target, apply the file and read the live value again.

</details>

<details><summary>2. Bumping the replica count keeps starting an application build, and application developers can push the production manifests. Which two comparison-table rows apply, and what does a separate repository still not do?</summary>

The application-build row is the manifest change that need not start an entire CI build. The commit-access row is the separation between who can push production config and who develops the application.

**Lesson advice.** Use the separate repository when those two risks are the ones you need to reduce. A separate repository does not, by itself, review the production commit.

</details>

<details><summary>3. A deployment job calls the cluster API, the same shape as this lesson's <code>kubectl apply</code>. The team changes that job so it commits the manifest and pushes, and it no longer calls the API. What access does the Argo CD row say that job can give up, and what does <code>kubectl apply</code> in this exercise still do?</summary>

The row says CI/CD pipelines no longer need direct access to the Argo CD API server to perform the deployment: the pipeline commits and the agent pulls. `kubectl apply` still calls the cluster API. That is the push row in Pull Delivery and Push Delivery. The row names the Argo CD API server. It does not list every credential a controller can hold.

</details>

<details><summary>4. The Git manifest for a Deployment is removed, and the live Deployment is still in the cluster. Automated sync is enabled, and prune has not been set to true. Does the Argo CD row's default delete that live object, and which setting would make the deletion part of the sync?</summary>

The row says that by default automated sync does not delete resources removed from Git. `prune: true` changes that default. With prune, the same row says automated sync still refuses to empty the application unless `allowEmpty` is true.

</details>

<details><summary>5. A teammate wants to commit a Secret manifest because the password is base64. What goes wrong, and what pattern keeps the confidential data outside the Git file?</summary>

Checking that manifest into a source repository means the secret is available to everyone who can read the manifest, and base64 is not an encryption method. The cited page says a third-party secrets store can keep the confidential data outside the cluster, with Pods configured to access it.

**Lesson advice.** Do not commit the manifest that carries the secret data.

</details>

## Hands-On Exercise

**Hypothetical scenario:** Your team keeps the desired replica count of a small web Deployment in Git. First commit that count and apply it. Then change the live object without committing, and repair it from the file. Then change the Git file, apply the new commit, and revert that commit. The stretch commits a different image digest, does not apply that digest, and reverts that commit. The lab mounts no custom configuration file. The image is pinned by digest. The [Kubernetes images page](https://kubernetes.io/docs/concepts/containers/images/) says tags can move and digests are fixed, so a moved tag cannot change what this lab pulls.

Predict the result before you open each solution. If a task fails, use its check to decide whether you are looking at the file, the preview or the live object.

### Setup

**Lab tool snapshot — as of 2026-12.** Use Bash, a local Docker Engine, [kind v0.33.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) and [kubectl v1.37.3](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.4/CHANGELOG/CHANGELOG-1.37.md). For kubectl, use the [download and checksum procedure](https://kubernetes.io/docs/tasks/tools/install-kubectl-linux/). The kind release publishes the node image digest. The lab pins the node and the web server image by digest. The [Kubernetes images page](https://kubernetes.io/docs/concepts/containers/images/) says tags can move and digests are fixed, and that you should avoid the `:latest` tag in production and specify a meaningful tag or a digest. Allow registry access for images your machine has yet to pull.

Start in a fresh Bash terminal and keep it open through cleanup. Setup clears Git's local environment variables before any other Git command, ignores your Git system and global config, and creates a private kind cluster, kubeconfig, namespace and Git repository. `gitops_kubectl` calls the full `kubectl` command with that kubeconfig, context and namespace. `gitops_git` runs Git in the lab repository. Setup records the Docker info ID and the node container ID to check before cleanup. The commands are the documented [git](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git.adoc), [git rev-parse](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-rev-parse.adoc), [git config](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-config.adoc), [git init](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-init.adoc), [Docker context inspect](https://docs.docker.com/reference/cli/docker/context/inspect/), [Docker info](https://docs.docker.com/reference/cli/docker/system/info/), [Docker inspect](https://docs.docker.com/reference/cli/docker/inspect/), [kubectl version](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_version/), [namespace creation](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_namespace/), and [kind quick start](https://kind.sigs.k8s.io/docs/user/quick-start/).

**Lesson advice.** If setup says to unset `DOCKER_HOST`, open a fresh Bash terminal first, run `unset DOCKER_HOST` in that terminal, and run setup in that same terminal. The [Docker CLI reference](https://docs.docker.com/reference/cli/docker/) documents `DOCKER_HOST` as the daemon socket to connect to. The [Bash manual](https://man7.org/linux/man-pages/man1/bash.1.html) says that on invocation the shell creates a parameter for each name in the environment it receives, and that `unset` removes pairs from the environment inherited by commands that shell executes. If setup says to select a local Unix-socket context, stay in that same terminal and run `unset DOCKER_CONTEXT` before you select a context. The Docker CLI reference says `DOCKER_CONTEXT` overrides `DOCKER_HOST` and the default context set with `docker context use`. The [docker context use](https://docs.docker.com/reference/cli/docker/context/use/) page says `unset DOCKER_CONTEXT` stops that override, and that `docker context use` updates the CLI config so the change applies to shells and sessions that share that config. Then run `docker context inspect` and read the endpoint host before setup. [Docker context inspect](https://docs.docker.com/reference/cli/docker/context/inspect/) prints that host, and the Docker CLI reference describes a `unix://` value as a Unix socket. Run setup in that same terminal when the host starts with `unix://`. If it does not, run `docker context use` for a context whose inspect host does, inspect again, and then run setup. If a later step fails, keep this terminal: the lab identifiers are shell parameters of that shell and are not marked for export. The Bash manual says that on invocation the shell creates a parameter for each name in the environment it receives, and that only parameters marked for export are passed in that environment.

Before you run it: what will these commands create, and why?

<details><summary>Hints, in order</summary>

**Concept.** Setup builds a private cluster and a Git repository for this terminal. Later tasks apply a file from that repository.

**Mechanism.** The kind quick start is the cluster create. `git init` creates the repository. `gitops_kubectl` is the wrapper that points kubectl at that cluster and the `gitops-lab` namespace.

**If you see** "Unset DOCKER_HOST before this lab.", then open a fresh Bash terminal, run `unset DOCKER_HOST` in that terminal, and run setup there. **If you see** "Select a local Unix-socket Docker context.", then in that same terminal run `unset DOCKER_CONTEXT`, run `docker context use` for a context whose `docker context inspect --format '{{.Endpoints.docker.Host}}'` value starts with `unix://`, confirm that value, and run setup there. If you see "Cluster name in use", then stop. Cleanup is how this lab removes the cluster it created.

</details>

<details><summary>Setup commands</summary>

```bash
unalias -a
unset -f git kubectl kind docker
gitops_local_docker() {
  local endpoint
  [[ ! ${DOCKER_HOST+x} ]] || { echo 'Unset DOCKER_HOST before this lab.' >&2; return 1; }
  endpoint=$(docker context inspect --format '{{.Endpoints.docker.Host}}') || return 1
  [[ $endpoint == unix://* ]] || { echo 'Select a local Unix-socket Docker context.' >&2; return 1; }
}

gitops_kubectl() {
  [[ -n ${GITOPS_NODE:-} && -s $GITOPS_CONFIG ]] || { echo 'Complete Setup first.' >&2; return 1; }
  command kubectl --kubeconfig "$GITOPS_CONFIG" --context "kind-$GITOPS_CLUSTER" --namespace gitops-lab "$@"
}

gitops_git() {
  git -C "${GITOPS_REPO:?Complete Setup first}" "$@"
}

gitops_setup() {
  local clusters client temp_root git_local_env variable
  [[ -z ${GITOPS_DIR:-} ]] || { echo 'Use Cleanup before repeating Setup.' >&2; return 1; }
  git_local_env=$(git rev-parse --local-env-vars) || return 1
  while IFS= read -r variable; do
    unset "$variable" || return 1
  done <<< "$git_local_env"
  unset CDPATH || return 1
  export GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null LC_ALL=C
  gitops_local_docker || return 1
  GITOPS_DOCKER_ID=$(docker info --format '{{.ID}}') && [[ -n $GITOPS_DOCKER_ID ]] || return 1
  kind version | grep -E '^kind v0\.33\.0([[:space:]]|$)' || return 1
  client=$(command kubectl version --client) || return 1
  grep -Fx 'Client Version: v1.37.3' <<<"$client" || return 1
  temp_root=$(CDPATH='' cd -P -- "${TMPDIR:-/tmp}" >/dev/null && pwd -P) || return 1
  GITOPS_DIR=$(mktemp -d "${temp_root%/}/dojo-gitops.XXXXXXXX") || return 1
  printf 'gitops-lab\n' > "$GITOPS_DIR/.gitops-lab" || return 1
  GITOPS_CLUSTER=dojo-gitops-$(printf '%s' "${GITOPS_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') || return 1
  GITOPS_CONFIG=$GITOPS_DIR/kubeconfig
  GITOPS_REPO=$GITOPS_DIR/repo
  printf 'Lab cluster: %s\nLab workspace: %s\nRepository: %s\n' "$GITOPS_CLUSTER" "$GITOPS_DIR" "$GITOPS_REPO"
  git init -q -b main "$GITOPS_REPO" || return 1
  git -C "$GITOPS_REPO" config --local user.name 'Lab Learner' || return 1
  git -C "$GITOPS_REPO" config --local user.email 'learner@example.invalid' || return 1
  git -C "$GITOPS_REPO" config --local commit.gpgSign false || return 1
  git -C "$GITOPS_REPO" config --local core.hooksPath /dev/null || return 1
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$GITOPS_CLUSTER" <<<"$clusters"; then
    echo 'Cluster name in use. Stop here.' >&2
    return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$GITOPS_CLUSTER" \
    --kubeconfig "$GITOPS_CONFIG" --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 || return 1
  GITOPS_NODE=$(docker inspect --type container --format '{{.Id}}' "$GITOPS_CLUSTER-control-plane") || return 1
  [[ $GITOPS_NODE =~ ^[0-9a-f]{64}$ ]] || return 1
  gitops_kubectl create namespace gitops-lab
}

gitops_setup
```

**What you should see and why.** Setup prints the cluster name, the workspace and the repository. Cleanup later checks those identifiers. The kind quick start is the cluster create this lab runs, and `git init` is the repository.

</details>

### Task 1. Commit the desired count and apply it

Create `deployment.yaml` in the lab repository with 2 replicas, commit it, and apply it. Before you open the solution, write down the Deployment name, the selector and the template label you expect to match.

Before you run it: what will `kubectl apply` submit to the API, and why?

<details><summary>Hints, in order</summary>

**Concept.** The selector and the Pod template label have to agree. The file's `replicas` value is the count you will commit. The Deployment name in the solution is `gitops-demo`.

**Mechanism.** After apply, read `.spec.replicas` and `.status.readyReplicas` separately. The [Deployment API](https://kubernetes.io/docs/reference/kubernetes-api/apps/deployment-v1/) treats the desired count and the ready count as different fields. The UID is the object identity you will check again later.

**If you see** a ready count that is not yet 2, then the ready count can lag the desired count. If you see the file without `replicas: 2`, then the committed declaration is not the count this task applies. The file does not change when the live object changes and the file was not edited.

</details>

<details><summary>Solution and verification</summary>

```bash
cat > "${GITOPS_REPO:?Complete Setup first}/deployment.yaml" <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: gitops-demo
spec:
  replicas: 2
  selector:
    matchLabels:
      app: gitops-demo
  template:
    metadata:
      labels:
        app: gitops-demo
    spec:
      containers:
      - name: web
        image: nginx:1.30.8-alpine@sha256:8eb04fe3b385090e9aa02961f77398ad09b6bf33ab07f6669a5bb7acce22c0d3
EOF
gitops_git add -- deployment.yaml
gitops_git commit -m 'Set the replica count to 2'
gitops_kubectl apply -f "$GITOPS_REPO/deployment.yaml"
gitops_kubectl rollout status deployment/gitops-demo --timeout=120s
gitops_uid=$(gitops_kubectl get deployment gitops-demo -o jsonpath='{.metadata.uid}')
test -n "$gitops_uid"
test "$(gitops_kubectl get deployment gitops-demo -o jsonpath='{.spec.replicas}')" = 2
test "$(gitops_kubectl get deployment gitops-demo -o jsonpath='{.status.readyReplicas}')" = 2
grep -Fx '  replicas: 2' "${GITOPS_REPO:?Complete Setup first}/deployment.yaml"
```

**What you should see and why.** The checks require a non-empty UID, a desired count of 2, a ready count of 2 and the same count still in the file. The commit is the desired-state revision. [`kubectl apply`](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_apply/) applies that file to the API. The rollout and the ready count are the readiness check. Drift, Apply, and Field Ownership is the section that separates these readings: a ready count can lag the desired count, and the file does not change when the live object changes and the file was not edited.

**Lesson advice.** If the rollout times out, inspect the Pod before you change the replica count. For an image pull error, check the image reference and registry access.

</details>

### Task 2. Change the live object, preview, and apply the file

Predict the live count and the file's count after you scale the Deployment to 5 without committing. Then predict what applying the unchanged file does to the UID.

Before you run it: what will `kubectl scale` change, and what will `kubectl apply` put back, and why?

<details><summary>Hints, in order</summary>

**Concept.** [`kubectl scale`](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_scale/) changes the live object. It does not edit `deployment.yaml`.

**Mechanism.** The [`kubectl diff`](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_diff/) reference says exit status 1 means differences were found. A status greater than 1 means kubectl or the diff command failed. `KUBECTL_EXTERNAL_DIFF`, when set, is expected to follow that convention. This task clears it for the preview.

**If you see** exit status 1, then the preview found differences and did not apply the file, so the live count can stay 5 until the apply in the solution. If you see exit status 0, then the live object already matched the file. If you see a status greater than 1, then the preview command failed.

</details>

<details><summary>Solution and verification</summary>

```bash
gitops_kubectl scale deployment gitops-demo --replicas=5
test "$(gitops_kubectl get deployment gitops-demo -o jsonpath='{.spec.replicas}')" = 5
grep -Fx '  replicas: 2' "${GITOPS_REPO:?Complete Setup first}/deployment.yaml"
if KUBECTL_EXTERNAL_DIFF='' gitops_kubectl diff -f "$GITOPS_REPO/deployment.yaml"; then
  false
else
  test "$?" -eq 1
fi
test "$(gitops_kubectl get deployment gitops-demo -o jsonpath='{.spec.replicas}')" = 5
gitops_kubectl apply -f "$GITOPS_REPO/deployment.yaml"
gitops_kubectl rollout status deployment/gitops-demo --timeout=120s
test "$(gitops_kubectl get deployment gitops-demo -o jsonpath='{.metadata.uid}')" = "$gitops_uid"
test "$(gitops_kubectl get deployment gitops-demo -o jsonpath='{.spec.replicas}')" = 2
test "$(gitops_kubectl get deployment gitops-demo -o jsonpath='{.status.readyReplicas}')" = 2
```

**What you should see and why.** The live spec is 5 while the file still says 2. The diff exits 1 because differences were found, and that exit does not apply the file, so the live count stays 5 until `kubectl apply`. After apply, the live spec is 2 again. The UID check compares the object with the UID Task 1 stored. This task does not delete the Deployment. Drift, Apply, and Field Ownership is the section that treats the file, the preview and the live spec as three inputs.

</details>

### Task 3. Commit a new count, apply it, and revert that commit

Change the file from 2 replicas to 1, commit, and apply. Then revert that commit and apply the restored file. Predict the live count after each apply. This commit is not a merge, so the revert does not pass `-m`. What would make revert refuse?

Before you run it: what will each `kubectl apply` set the live count to, and why?

<details><summary>Hints, in order</summary>

**Concept.** `git revert` writes a new commit. It does not delete the commit you are reverting.

**Mechanism.** After the revert, the file should contain `replicas: 2` again. Apply that file and read the live spec.

**If you see** revert refuse, then an uncommitted edit left the working tree dirty. The manual requires a clean working tree. The commit in this solution is what makes the tree clean before revert.

</details>

<details><summary>Solution and verification</summary>

```bash
sed 's/replicas: 2/replicas: 1/' "${GITOPS_REPO:?Complete Setup first}/deployment.yaml" > "$GITOPS_REPO/edit.yaml"
mv -- "${GITOPS_REPO:?Complete Setup first}/edit.yaml" "$GITOPS_REPO/deployment.yaml"
gitops_git add -- deployment.yaml
gitops_git commit -m 'Request one replica'
grep -Fx '  replicas: 1' "${GITOPS_REPO:?Complete Setup first}/deployment.yaml"
if KUBECTL_EXTERNAL_DIFF='' gitops_kubectl diff -f "$GITOPS_REPO/deployment.yaml"; then
  false
else
  test "$?" -eq 1
fi
gitops_kubectl apply -f "$GITOPS_REPO/deployment.yaml"
gitops_kubectl rollout status deployment/gitops-demo --timeout=120s
test "$(gitops_kubectl get deployment gitops-demo -o jsonpath='{.spec.replicas}')" = 1
test "$(gitops_kubectl get deployment gitops-demo -o jsonpath='{.status.readyReplicas}')" = 1
gitops_git revert --no-edit HEAD
grep -Fx '  replicas: 2' "${GITOPS_REPO:?Complete Setup first}/deployment.yaml"
gitops_kubectl apply -f "$GITOPS_REPO/deployment.yaml"
gitops_kubectl rollout status deployment/gitops-demo --timeout=120s
test "$(gitops_kubectl get deployment gitops-demo -o jsonpath='{.metadata.uid}')" = "$gitops_uid"
test "$(gitops_kubectl get deployment gitops-demo -o jsonpath='{.spec.replicas}')" = 2
test "$(gitops_kubectl get deployment gitops-demo -o jsonpath='{.status.readyReplicas}')" = 2
```

**What you should see and why.** The first apply in this task moves the live count to 1. [`git revert`](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-revert.adoc) records a new commit that reverses the changes the reverted commit introduced, and the file check after that commit reads `replicas: 2`. The second apply moves the live count back to 2. Restoring the tracked file and applying that file are separate steps. The UID check compares the live `.metadata.uid` with the UID stored before this task. [ObjectMeta](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.3/staging/src/k8s.io/apimachinery/pkg/apis/meta/v1/types.go) says `uid` is typically generated by the server on successful creation of a resource and is not allowed to change on PUT operations. That comment speaks of PUT. This task uses `kubectl apply`. The comparison is the check this task runs. The comment does not call apply a PUT. Rollback as a New Commit is the section that says `git revert` records a new commit and needs a clean working tree.

</details>

### Stretch. Commit an image digest, leave it unapplied, and revert that commit

Task 3 commits a replica change, applies it, and reverts it. This stretch is the next case: commit a different container image, prove the live image did not change, and roll the Git file back with `git revert`. The replacement digest is not an image this lesson runs. Do not apply the file while it names that digest.

Before you run it: what will the live container image do if you do not apply the edited file, and why?

<details><summary>Hints, in order</summary>

**Concept.** A commit stores the file in Git. It does not submit the file to the API. [`kubectl apply`](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_apply/) is the command that applies a configuration from a file.

**Mechanism.** The [Deployment page](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) names `.spec.template.spec.containers[0].image` as the container image you change. [`kubectl diff`](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_diff/) exit status 1 means differences were found, and that exit does not apply the file. `git revert` then writes a new commit that restores the file.

**If you see** the live image equal the unapplied digest, then a command applied the edited file. If you see revert refuse, then the working tree was not clean.

</details>

<details><summary>Solution and verification</summary>

```bash
sed 's/8eb04fe3b385090e9aa02961f77398ad09b6bf33ab07f6669a5bb7acce22c0d3/0000000000000000000000000000000000000000000000000000000000000000/' "${GITOPS_REPO:?Complete Setup first}/deployment.yaml" > "$GITOPS_REPO/edit.yaml"
mv -- "${GITOPS_REPO:?Complete Setup first}/edit.yaml" "$GITOPS_REPO/deployment.yaml"
gitops_git add -- deployment.yaml
gitops_git commit -m 'Point the image at an unapplied digest'
grep -F 'sha256:0000000000000000000000000000000000000000000000000000000000000000' "${GITOPS_REPO:?Complete Setup first}/deployment.yaml"
if KUBECTL_EXTERNAL_DIFF='' gitops_kubectl diff -f "$GITOPS_REPO/deployment.yaml"; then
  false
else
  test "$?" -eq 1
fi
test "$(gitops_kubectl get deployment gitops-demo -o jsonpath='{.spec.template.spec.containers[0].image}')" = 'nginx:1.30.8-alpine@sha256:8eb04fe3b385090e9aa02961f77398ad09b6bf33ab07f6669a5bb7acce22c0d3'
gitops_git revert --no-edit HEAD
grep -F 'sha256:8eb04fe3b385090e9aa02961f77398ad09b6bf33ab07f6669a5bb7acce22c0d3' "${GITOPS_REPO:?Complete Setup first}/deployment.yaml"
test "$(gitops_kubectl get deployment gitops-demo -o jsonpath='{.spec.template.spec.containers[0].image}')" = 'nginx:1.30.8-alpine@sha256:8eb04fe3b385090e9aa02961f77398ad09b6bf33ab07f6669a5bb7acce22c0d3'
```

**What you should see and why.** The diff exits 1 because the committed file's digest differs from the live object, and that exit does not apply the file. The live image stays on the digest Task 1 applied, because this stretch does not run `kubectl apply`, and `kubectl apply` applies a configuration from a file. The field you read is `.spec.template.spec.containers[0].image`, the container image the Deployment page names. `git revert` then restores that digest in the file, which is the rollback in Rollback as a New Commit. The second image check is still the Task 1 digest.

</details>

### Cleanup

**Lesson advice.** Run cleanup in the setup terminal, because the lab identifiers are shell parameters of that shell and are not marked for export. The [Bash manual](https://man7.org/linux/man-pages/man1/bash.1.html) says that on invocation the shell creates a parameter for each name in the environment it receives, and that only parameters marked for export are passed in that environment. If a guard reports a different `docker info` ID or node container ID, stop and recover the original context before retrying.

Git writes [loose objects as read-only files](https://raw.githubusercontent.com/git/git/v2.56.1/odb/source-loose.c). In the setup terminal, [`rm -r`](https://www.gnu.org/software/coreutils/manual/html_node/rm-invocation.html) can prompt before removing those files. After verifying the repository path, cleanup reads `rm -r`'s input from `/dev/null` so it can remove the repository without those prompts.

```bash
gitops_cleanup() {
  local clusters node expected temp_root repo_phys
  if [[ ! ${GITOPS_DIR##*/} =~ ^dojo-gitops\.[[:alnum:]]{8}$ || -z ${GITOPS_DOCKER_ID:-} ]]; then
    echo 'No lab workspace recorded.' >&2
    return 1
  fi
  [[ -f $GITOPS_DIR/.gitops-lab ]] || { echo 'Lab sentinel missing.' >&2; return 1; }
  grep -Fx 'gitops-lab' "$GITOPS_DIR/.gitops-lab" || { echo 'Lab sentinel does not match.' >&2; return 1; }
  temp_root=$(CDPATH='' cd -P -- "${TMPDIR:-/tmp}" >/dev/null && pwd -P) || return 1
  if [[ $GITOPS_DIR != "${temp_root%/}"/dojo-gitops.???????? ]]; then
    echo 'Lab workspace does not match the temporary directory used for Setup.' >&2
    return 1
  fi
  expected=dojo-gitops-$(printf '%s' "${GITOPS_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') || return 1
  if [[ $GITOPS_CLUSTER != "$expected" || $GITOPS_CONFIG != "$GITOPS_DIR/kubeconfig" || $GITOPS_REPO != "$GITOPS_DIR/repo" ]]; then
    echo 'Lab cluster, kubeconfig or repository does not match the setup workspace.' >&2
    return 1
  fi
  gitops_local_docker || return 1
  if [[ $(docker info --format '{{.ID}}') != "$GITOPS_DOCKER_ID" ]]; then
    echo 'Docker daemon changed or could not be read.' >&2
    return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$GITOPS_CLUSTER" <<<"$clusters"; then
    node=$(docker inspect --type container --format '{{.Id}}' "$GITOPS_CLUSTER-control-plane") || return 1
    [[ -n ${GITOPS_NODE:-} && $node == "$GITOPS_NODE" ]] || { echo 'Lab node changed.' >&2; return 1; }
    if [[ -f $GITOPS_REPO/deployment.yaml ]]; then
      gitops_kubectl delete --ignore-not-found -f "$GITOPS_REPO/deployment.yaml" || return 1
    fi
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$GITOPS_CLUSTER" --kubeconfig "$GITOPS_CONFIG" || return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$GITOPS_CLUSTER" <<<"$clusters"; then
    echo 'Lab cluster is still present.' >&2
    return 1
  fi
  if [[ -d $GITOPS_REPO ]]; then
    repo_phys=$(CDPATH='' cd -P -- "$GITOPS_REPO" >/dev/null && pwd -P) || return 1
    if [[ $repo_phys != "$GITOPS_DIR/repo" || $repo_phys == "$temp_root" || $repo_phys == / ]]; then
      echo 'Refusing to remove this repository path.' >&2
      return 1
    fi
    rm -r -- "$GITOPS_REPO" </dev/null || return 1
  fi
  if [[ -f $GITOPS_CONFIG ]]; then
    rm -- "$GITOPS_CONFIG" || return 1
  fi
  rm -- "$GITOPS_DIR/.gitops-lab" || return 1
  rmdir -- "$GITOPS_DIR" || return 1
  printf 'Lab cluster and workspace removed: %s\n' "$GITOPS_CLUSTER"
  unset GITOPS_CLUSTER GITOPS_DIR GITOPS_CONFIG GITOPS_REPO GITOPS_NODE GITOPS_DOCKER_ID gitops_uid
}

gitops_cleanup
```

### Transfer

Suppose production should run a new image digest after a reviewed change, and staging should keep the digest it already runs. The [images page](https://kubernetes.io/docs/concepts/containers/images/) says a tag can move and a digest is fixed. Using the two-file scenario from earlier in the lesson, name the file you would edit and the two live image readings that would show you did not change staging.

<details><summary>Check your reasoning</summary>

**Lesson advice.** Edit the production file and leave the staging file on its current digest. After the approved production commit is applied, read the container image on the production Deployment and on the staging Deployment. The staging read is what shows the production commit did not land in the wrong environment.

</details>

### Success criteria

- [ ] The committed file requested 2 replicas, the Deployment became ready at 2, and the file still said 2.
- [ ] Scaling the live Deployment to 5 left the file at 2. The diff exited 1. Applying the file restored 2 and kept the same UID.
- [ ] A commit to 1 replica applied as 1. Reverting that commit and applying again restored 2 without changing the UID.
- [ ] The stretch committed an image digest that this lesson does not apply, the diff exited 1, the live container image stayed on the Task 1 digest, and `git revert` put the original digest back in the file.
- [ ] Cleanup removed the private cluster, the repository and the temporary workspace.

## Sources

- [OpenGitOps principles v1.0.0](https://raw.githubusercontent.com/open-gitops/documents/v1.0.0/PRINCIPLES.md)
- [OpenGitOps glossary v1.0.0](https://raw.githubusercontent.com/open-gitops/documents/v1.0.0/GLOSSARY.md)
- [Argo CD v3.6.4 automated sync](https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.4/docs/user-guide/auto_sync.md)
- [Argo CD v3.6.4 best practices](https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.4/docs/user-guide/best_practices.md)
- [Argo CD v3.6.4 diffing](https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.4/docs/user-guide/diffing.md)
- [Kubernetes admission controllers](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#mutatingadmissionwebhook)
- [Flux kustomize-controller v1.10.2 Kustomization spec](https://raw.githubusercontent.com/fluxcd/kustomize-controller/v1.10.2/docs/spec/v1/kustomizations.md)
- [Argo CNCF project page](https://www.cncf.io/projects/argo/)
- [Flux CNCF project page](https://www.cncf.io/projects/flux/)
- [Kubernetes Deployment](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)
- [Kubernetes container images](https://kubernetes.io/docs/concepts/containers/images/)
- [Kubernetes Secret good practices](https://kubernetes.io/docs/concepts/security/secrets-good-practices/)
- [Git revert at v2.56.1](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-revert.adoc)
- [kind v0.33.0 release](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)
- [Kubernetes v1.37 changelog (v1.37.3 section, pinned at v1.37.4)](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.4/CHANGELOG/CHANGELOG-1.37.md)
- [Install kubectl on Linux](https://kubernetes.io/docs/tasks/tools/install-kubectl-linux/)
- [Flux source-controller v1.10.2 GitRepository](https://raw.githubusercontent.com/fluxcd/source-controller/v1.10.2/docs/spec/v1/gitrepositories.md)
- [kind quick start](https://kind.sigs.k8s.io/docs/user/quick-start/)
- [kubectl apply](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_apply/)
- [kubectl diff](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_diff/)
- [kubectl get](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_get/)
- [kubectl scale](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_scale/)
- [kubectl rollout status](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_status/)
- [kubectl delete](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_delete/)
- [kubectl create namespace](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_namespace/)
- [kubectl version](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_version/)
- [Deployment API](https://kubernetes.io/docs/reference/kubernetes-api/apps/deployment-v1/)
- [Docker context inspect](https://docs.docker.com/reference/cli/docker/context/inspect/)
- [Docker info](https://docs.docker.com/reference/cli/docker/system/info/)
- [Docker inspect](https://docs.docker.com/reference/cli/docker/inspect/)
- [Docker CLI](https://docs.docker.com/reference/cli/docker/)
- [Docker context use](https://docs.docker.com/reference/cli/docker/context/use/)
- [Bash manual](https://man7.org/linux/man-pages/man1/bash.1.html)
- [git rev-parse at v2.56.1](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-rev-parse.adoc)
- [git config at v2.56.1](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-config.adoc)
- [git init at v2.56.1](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-init.adoc)
- [git at v2.56.1](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git.adoc)
- [git add at v2.56.1](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-add.adoc)
- [git commit at v2.56.1](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-commit.adoc)
- [git config core at v2.56.1](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/config/core.adoc)
- [git config commit at v2.56.1](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/config/commit.adoc)
- [git config user at v2.56.1](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/config/user.adoc)
- [nginx 1.30.8-alpine tag record](https://hub.docker.com/v2/repositories/library/nginx/tags/1.30.8-alpine)

## Next Module

[Module 1.3: CI/CD Pipelines](../module-1.3-cicd-pipelines/)
