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

The exercise below does not install Argo CD or Flux. It uses a local Git repository and `kubectl apply` so you can see a file, a preview and a live Deployment change on purpose. The dated snapshot records how the Argo CD v3.6.4 and Flux v1.10.2 documents describe the controller fields for the same ideas.

## The Four Principles

The [OpenGitOps principles v1.0.0](https://raw.githubusercontent.com/open-gitops/documents/v1.0.0/PRINCIPLES.md) require the desired state of a managed system to have these properties. The wording below stays inside that document and its [glossary](https://raw.githubusercontent.com/open-gitops/documents/v1.0.0/GLOSSARY.md).

| Principle | What v1.0.0 says |
| --- | --- |
| Declarative | Desired state is expressed declaratively. A declarative description states the desired operating state without specifying the procedures used to achieve it. |
| Versioned and immutable | Desired state is stored in a way that enforces immutability, versioning and a complete version history. |
| Pulled automatically | Software agents automatically pull desired-state declarations from the source. |
| Continuously reconciled | Software agents continuously observe actual system state and attempt to apply the desired state. |

The glossary says "continuous" means reconciliation continues to happen, not that it must be instantaneous. Drift is when actual state has moved, or is moving, away from desired state. Reconciliation is the process of ensuring actual state matches desired state. It is triggered by divergence: unintentional drift, or an intentional new declaration. The state store should provide access control and auditing. Desired state generally does not include persistent application data such as database contents. It often does include credentials for that data, or configuration for data-recovery tools.

**Pause and predict.** The Git file requests 2 replicas. Someone has set the live Deployment to 5. Automated sync is enabled, and self-heal is left at the default described in the Argo CD v3.6.4 automated sync page. Will that live edit, by itself, start an automated sync? Write your answer before you open the feedback.

<details><summary>Check your reasoning</summary>

That page says that, by default, changes made to the live cluster do not trigger automated sync. Setting `selfHeal` to true is what makes a live deviation start a sync. A new commit is a different event: an automated sync runs when the application is OutOfSync, once per commit SHA and parameters, unless `selfHeal` is true.

</details>

## Pull Delivery and Push Delivery

The [Argo CD v3.6.4 automated sync page](https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.4/docs/user-guide/auto_sync.md) states a benefit of automatic sync: CI/CD pipelines no longer need direct access to the Argo CD API server to perform the deployment. The pipeline makes a commit and pushes the manifest change. The agent pulls.

A push delivery is the other shape: a job calls the cluster API, or the Argo CD API, and sends the change itself. The exercise's `kubectl apply` is that kind of push. It uses the kubeconfig created for the private cluster. It does not pull on a timer.

**Lesson advice.** Read the cited benefit as a statement about pipeline access to the Argo CD API server. Do not treat it as a description of every credential a controller can hold. Decide which jobs may call an API and which jobs may commit without calling one.

On that same v3.6.4 page, `spec.syncPolicy.automated.enabled` set to true turns automated sync on, and false makes the controller skip automated sync even when `prune`, `selfHeal` and `allowEmpty` are set. A null `enabled` value is treated as enabled. With `enabled` false, those three fields can be set without turning automated sync on.

## Drift, Apply, and Field Ownership

The [Deployment concept page](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) says a Deployment provides declarative updates for Pods and ReplicaSets. You describe a desired state in a Deployment, and the Deployment controller changes the actual state to the desired state at a controlled rate. The `.spec.replicas` field is the desired count on the object. Status, including ready replicas, is a separate reading. The controller reconciles the object in the API. It does not read the Git file on your computer.

In this lesson, drift is the glossary's gap between the declaration you stored and the live object. The exercise manufactures it with `kubectl scale`, then uses `kubectl diff` and `kubectl apply` so you can see the file, the preview and the live spec as three different inputs.

The [Argo CD v3.6.4 diffing page](https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.4/docs/user-guide/diffing.md) says an application can be OutOfSync immediately after a successful sync. One reason it gives is that a controller or a mutating webhook altered the object after submit. For Horizontal Pod Autoscaler objects, that page says the HPA controller is known to reorder `spec.metrics`. The same page shows a sample that ignores `spec.replicas` for Deployments, and a narrower sample that also names one Deployment and namespace.

The [Argo CD v3.6.4 best-practices page](https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.4/docs/user-guide/best_practices.md) says that if you want the replica count managed by a Horizontal Pod Autoscaler, you would not want to track `replicas` in Git. Its example comments that field out.

**Pause and predict.** An autoscaler should own the replica count, and the Git manifest also sets `replicas`. What conflict appears the next time a reconciler applies that manifest? Write your answer before you open the feedback.

<details><summary>Check your reasoning</summary>

The manifest still declares a replica count, so an apply that sends that field submits the Git value. The best-practices page says not to track `replicas` in Git when the autoscaler should manage it. The diffing page shows an `ignoreDifferences` entry for `spec.replicas` when a reconciler should leave that path alone.

**Lesson advice.** Omit `replicas` from Git when another controller should own the count, or configure the reconciler to ignore that path. Do not describe either choice as "Git always wins."

</details>

Automated sync on the v3.6.4 page has two further defaults that bound this choice. By default it will not delete a resource that is no longer defined in Git. Prune becomes automatic when `prune` is true. Allow-empty is a separate safety switch: with prune, automated sync still refuses to empty the application unless `allowEmpty` is true. Automated sync attempts one synchronization per commit SHA and parameters unless `selfHeal` is true. With `selfHeal` true, it tries again after the self-heal timeout, 5 seconds by default, controlled by `--self-heal-timeout-seconds` on `argocd-application-controller`. Disabling self-heal does not guarantee that live changes in a multi-source application persist, because a change in another source can still trigger autosync.

## Repository Separation and Promotion

That best-practices page recommends a separate Git repository for Kubernetes manifests, so config stays apart from application source. It gives five reasons:

| Reason on that page | What it protects |
| --- | --- |
| A manifest change need not start an application build | A replica change can be committed without a CI build of the application. |
| A cleaner audit log | The config repository's history is not mixed with ordinary development commits. |
| One deployed unit from several source repositories | Manifests for components with different release cycles need not live in one component's source repository. |
| Separation of access | The people who commit application source need not be the people who can push production config. |
| Avoiding a build loop | Pushing manifest changes into the same repository that the pipeline commits back to can retrigger the pipeline. |

The same page says a remote Kustomize base that tracks a branch HEAD can change meaning without a new commit in your repository, because the upstream base moved. It shows a Git tag or commit ref as the form that keeps the rendered manifests stable.

**Hypothetical scenario:** Staging and production each apply their own file. Staging's file requests 2 replicas. Production's file requests 2 replicas as well. Promoting production to 1 replica means a reviewed commit that changes the production file. Staging's file stays at 2.

**Lesson advice.** Put production manifests in a repository whose commit access is separate from application source when the people who may change production are not the people who may change the application. Review the production commit before a reconciler, or a person, applies it.

## Secrets in a State Store

The [Kubernetes secrets good-practice page](https://kubernetes.io/docs/concepts/security/secrets-good-practices/) says that if you configure a Secret through a manifest, with the secret data encoded as base64, sharing that file or checking it into a source repository means the secret is available to everyone who can read the manifest. It also says base64 encoding is not an encryption method and provides no additional confidentiality over plain text. By default, Secret objects are stored unencrypted in etcd. Encryption at rest is a separate configuration.

The glossary notes that desired state often includes credentials, or configuration for data-recovery tools, even though it generally does not include database contents. Those two statements answer different questions: what a GitOps declaration may need to contain, and what Kubernetes says happens when the secret bytes sit in a manifest that other people can read.

**Lesson advice.** Do not commit a Secret manifest that carries the secret data. Keep the credential out of the Git file the reconciler pulls, and use a store whose access control you have actually configured.

## Rollback as a New Commit

The [Git 2.56.1 revert manual](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-revert.adoc) says `git revert` records new commits that reverse the changes earlier commits introduced, and that this requires a clean working tree. It points to `git reset`, particularly `--hard`, when the goal is to throw away uncommitted changes. This exercise does not use `git reset`.

Reverting a merge commit needs `-m` and a parent number. The manual says you otherwise do not know which side of the merge is the mainline. It also says reverting a merge declares that you will never want the tree changes brought in by the merge, and that this may or may not be what you want. The exercise reverts an ordinary non-merge commit, so the command does not pass `-m`.

The v3.6.4 automated sync page states a separate product limit, recorded in the snapshot: rollback cannot be performed against an application that has automated sync enabled.

## Tool Snapshot — as of 2026-12

**Lesson advice.** Verify these versions, fields and maturity dates against upstream before you rely on them. The rows are peers. Nothing here ranks a tool or claims a market share.

The OpenGitOps documents are pinned at tag v1.0.0. The Argo CD documents are pinned at tag v3.6.4. The Flux documents are the kustomize-controller and source-controller repositories at tag v1.10.2. The CNCF sentences were retrieved on 2026-12-08.

| Project | Pin | Dated fact from that pin |
| --- | --- | --- |
| OpenGitOps | documents v1.0.0 | Four required properties of desired state: declarative, versioned and immutable, pulled automatically, continuously reconciled. |
| Argo CD | docs at v3.6.4 | Automated sync pulls after a commit. By default it does not delete resources removed from Git and does not sync merely because the live object changed. `prune: true` and `selfHeal: true` change those two defaults. `timeout.reconciliation` in `argocd-cm` defaults to 120s with 60s of jitter. Rollback cannot be performed while automated sync is enabled. |
| Flux | kustomize-controller v1.10.2 | `.spec.interval` and `.spec.prune` are required. The documented example sets `interval: 10m` and `prune: true`, and says that example runs a server-side apply dry-run every ten minutes as specified by `.spec.interval`. The spec says the minimum interval should be 60 seconds. Prune true deletes previously applied objects that are missing from the current revision. The annotation `kustomize.toolkit.fluxcd.io/prune: disabled` disables prune for one resource. |
| CNCF project pages | retrieved 2026-12-08 | Argo was accepted on March 26, 2020 at Incubating and moved to Graduated on December 6, 2022. Flux was accepted on July 15, 2019, moved to Incubating on March 12, 2021, and moved to Graduated on November 30, 2022. |

Illustration from the v3.6.4 automated sync page. It is not part of the exercise.

```yaml
spec:
  syncPolicy:
    automated:
      prune: true
      selfHeal: true
```

Illustration from the v3.6.4 diffing page. It ignores `spec.replicas` for every Deployment in the application. The same page also shows a narrower entry that sets `name` and `namespace`. It is not part of the exercise.

```yaml
spec:
  ignoreDifferences:
    - group: apps
      kind: Deployment
      jsonPointers:
        - /spec/replicas
```

The Flux v1.10.2 example is the one whose interval is ten minutes. That page does not present 10m as a default for every Kustomization. A source change or a spec change is handled outside that interval.

## Did You Know?

- "Continuous" in the v1.0.0 glossary means reconciliation continues to happen, not that it must be instantaneous.
- Git is the canonical state-store example. Any other system that meets the glossary's criteria may be used.
- Desired state generally does not include database contents. It often includes credentials for that data, or configuration for data-recovery tools.

## Common Mistakes

| Mistake | Lesson advice |
| --- | --- |
| Treating a live replica count as the new desired state with no commit | **Lesson advice.** Compare the Git file, the preview and the live spec. Commit the live value when a review says the live change is the new target. |
| Tracking `replicas` in Git while expecting an autoscaler to own the count | **Lesson advice.** Leave `replicas` out of the manifest, or ignore that path, when the autoscaler should manage it. |
| Expecting automated sync to delete an object you removed from Git | **Lesson advice.** On the v3.6.4 page, deletion on automated sync is off until `prune` is true. Allow-empty is a further switch. |
| Checking a base64 Secret manifest into Git | **Lesson advice.** Base64 is not encryption. Do not commit the manifest that carries the secret data. |
| Using `git revert` to discard an uncommitted edit | **Lesson advice.** Revert requires a clean working tree and writes a new commit. The revert manual points to `git reset`, particularly `--hard`, for throwing away uncommitted changes. This lesson does not use reset. |
| Pointing a Kustomize base at a branch HEAD | **Lesson advice.** Pin a tag or commit. The best-practices page says an unpinned remote base can change meaning without a commit in your repository. |

## Quiz

<details><summary>1. The file requests 2 replicas and the live Deployment shows 5. What do you compare before you choose a repair?</summary>

Compare the Git file, a preview of what applying the file would change, and the live `.spec.replicas`. Ready replicas answer a different question: whether the Pods are up.

**Lesson advice.** If a review confirms that 5 was intentional, commit 5 and then apply that commit. If the file's 2 is still the target, apply the file and read the live value again.

</details>

<details><summary>2. Bumping the replica count keeps starting an application build, and application developers can push the production manifests. What does the v3.6.4 best-practices page say a separate config repository is for?</summary>

That page gives both as reasons for a separate manifest repository: you can change the manifests without triggering an application build, and the people who commit application source need not be the people who can push production config.

**Lesson advice.** Use the separate repository when those two risks are the ones you need to reduce. A separate repository does not, by itself, review the production commit.

</details>

<details><summary>3. A pipeline currently calls the Argo CD API to deploy. What access does the v3.6.4 automated sync page say that pipeline can give up?</summary>

The page says pipelines no longer need direct access to the Argo CD API server to perform the deployment. The pipeline commits and pushes. The statement is about that API. It does not list every credential a controller can hold.

</details>

<details><summary>4. Automated sync is enabled and `selfHeal` is not set to true. A person edits the live Deployment. What does the v3.6.4 page say happens next?</summary>

By default, changes made to the live cluster do not trigger automated sync. One synchronization is attempted per commit SHA and parameters unless `selfHeal` is true. With `selfHeal` true, another attempt follows the self-heal timeout, 5 seconds by default.

</details>

<details><summary>5. A Secret manifest encodes the password as base64. Why is checking that file into Git a problem?</summary>

The Kubernetes page says checking that manifest into a source repository means the secret is available to everyone who can read the manifest, and that base64 is not an encryption method.

**Lesson advice.** Do not commit the manifest that carries the secret data.

</details>

## Hands-On Exercise

**Hypothetical scenario:** Your team keeps the desired replica count of a small web Deployment in Git. First commit that count and apply it. Then change the live object without committing, and repair it from the file. Finally change the Git file, apply the new commit, and revert that commit. The web server does not read a config file. The image is pinned by digest so a moved tag cannot change what this lab pulls.

Predict the result before you open each solution. If a task fails, use its check to decide whether you are looking at the file, the preview or the live object.

### Setup

**Lab tool snapshot — as of 2026-12.** Use Bash, a local Docker Engine, [kind v0.33.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) and [kubectl v1.37.3](https://github.com/kubernetes/kubernetes/blob/v1.37.3/CHANGELOG/CHANGELOG-1.37.md). For kubectl, use the [download and checksum procedure](https://kubernetes.io/docs/tasks/tools/install-kubectl-linux/). The kind release publishes the node image digest. The lab pins the node and the web server image by digest. The [Kubernetes images page](https://kubernetes.io/docs/concepts/containers/images/) says tags can move and digests are fixed, and that you should avoid the `:latest` tag in production and specify a meaningful tag or a digest. Allow registry access for images your machine has yet to pull.

Start in a fresh Bash terminal and keep it open through cleanup. Setup clears Git's local environment variables before any other Git command, ignores your Git system and global config, and creates a private kind cluster, kubeconfig, namespace and Git repository. `gitops_kubectl` calls the full `kubectl` command with that kubeconfig, context and namespace. `gitops_git` runs Git in the lab repository. Setup records the Docker daemon and node identities to check before cleanup.

**Lesson advice.** If setup refuses a Docker endpoint, use a local Docker context and start again in a fresh terminal. If a later step fails, keep this terminal and the printed lab identifiers for cleanup.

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

</details>

### Task 1. Commit the desired count and apply it

Create `deployment.yaml` in the lab repository with 2 replicas, commit it, and apply it. Before you open the solution, write down the Deployment name, the selector and the template label you expect to match.

**Hint.** The selector and the Pod template label have to agree. The file's `replicas` value is the count you will commit.

**Next hint.** After apply, read `.spec.replicas` and `.status.readyReplicas` separately. The UID is the object identity you will check again later.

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

The checks require a non-empty UID, a desired count of 2, a ready count of 2 and the same count still in the file. The commit is the desired-state revision. The apply submits that file. The rollout and the ready count are the readiness check.

**Lesson advice.** If the rollout times out, inspect the Pod before you change the replica count. For an image pull error, check the image reference and registry access.

</details>

### Task 2. Change the live object, preview, and apply the file

Predict the live count and the file's count after you scale the Deployment to 5 without committing. Then predict what applying the unchanged file does to the UID.

**Hint.** `kubectl scale` changes the live object. It does not edit `deployment.yaml`.

**Next hint.** `kubectl diff` exits with 1 when it finds differences. A status greater than 1 means the comparison or the diff command failed.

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

The live spec is 5 while the file still says 2. The diff exits 1 and does not change the live spec. After apply, the live spec is 2 again and the UID is unchanged.

</details>

### Task 3. Commit a new count, apply it, and revert that commit

Change the file from 2 replicas to 1, commit, and apply. Then revert that commit and apply the restored file. Predict the live count after each apply. The revert needs a clean working tree, which the commit provides. This commit is not a merge, so the revert does not pass `-m`.

**Hint.** `git revert` writes a new commit. It does not delete the commit you are reverting.

**Next hint.** After the revert, the file should contain `replicas: 2` again. Apply that file and read the live spec.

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

The first apply in this task moves the live count to 1. The revert adds a commit that restores the file to 2. The second apply moves the live count back to 2. The UID stays the same because this task does not delete the Deployment.

</details>

### Cleanup

**Lesson advice.** Run cleanup in the setup terminal. If a guard reports a different Docker daemon or node, stop and recover the original context before retrying.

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
    rm -r -- "$GITOPS_REPO" || return 1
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

Suppose production should run 1 replica after a reviewed change, and staging should stay at 2. Using the two-file scenario from earlier in the lesson, name the file you would edit and the two live reads that would show you did not change staging.

<details><summary>Check your reasoning</summary>

**Lesson advice.** Edit the production file and leave the staging file at 2 replicas. After the approved production commit is applied, read `.spec.replicas` on the production Deployment and on the staging Deployment. The staging read is what shows the production commit did not land in the wrong environment.

</details>

### Success criteria

- [ ] The committed file requested 2 replicas, the Deployment became ready at 2, and the file still said 2.
- [ ] Scaling the live Deployment to 5 left the file at 2. The diff exited 1. Applying the file restored 2 and kept the same UID.
- [ ] A commit to 1 replica applied as 1. Reverting that commit and applying again restored 2 without changing the UID.
- [ ] Cleanup removed the private cluster, the repository and the temporary workspace.

## Sources

- [OpenGitOps principles v1.0.0](https://raw.githubusercontent.com/open-gitops/documents/v1.0.0/PRINCIPLES.md)
- [OpenGitOps glossary v1.0.0](https://raw.githubusercontent.com/open-gitops/documents/v1.0.0/GLOSSARY.md)
- [Argo CD v3.6.4 automated sync](https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.4/docs/user-guide/auto_sync.md)
- [Argo CD v3.6.4 best practices](https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.4/docs/user-guide/best_practices.md)
- [Argo CD v3.6.4 diffing](https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.4/docs/user-guide/diffing.md)
- [Flux kustomize-controller v1.10.2 Kustomization spec](https://raw.githubusercontent.com/fluxcd/kustomize-controller/v1.10.2/docs/spec/v1/kustomizations.md)
- [Argo CNCF project page](https://www.cncf.io/projects/argo/)
- [Flux CNCF project page](https://www.cncf.io/projects/flux/)
- [Kubernetes Deployment](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)
- [Kubernetes container images](https://kubernetes.io/docs/concepts/containers/images/)
- [Kubernetes Secret good practices](https://kubernetes.io/docs/concepts/security/secrets-good-practices/)
- [Git revert at v2.56.1](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-revert.adoc)
- [kind v0.33.0 release](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)
- [Kubernetes v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/v1.37.3/CHANGELOG/CHANGELOG-1.37.md)
- [Install kubectl on Linux](https://kubernetes.io/docs/tasks/tools/install-kubectl-linux/)

## Next Module

[Module 1.3: CI/CD Pipelines](../module-1.3-cicd-pipelines/)
