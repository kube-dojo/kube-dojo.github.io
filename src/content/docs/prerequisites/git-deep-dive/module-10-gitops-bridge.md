---
title: "Module 10: Bridge to GitOps — The Infrastructure Source"
description: "Keep Kubernetes desired state in Git: Kustomize bases and overlays, tag-based promotion, drift diagnosis and repository controls, practised with Git and kubectl kustomize."
revision_pending: false
sidebar:
  order: 10
---

> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 80–110 minutes (planning estimate for reading, practice and quiz)
>
> **Prerequisites**: [Module 9: Automation and Customization — Hooks and Rerere](../module-9-hooks-rerere/) and [Kubernetes Basics](../../kubernetes-basics/)

---

## What You'll Be Able to Do

- Design an infrastructure repository that keeps shared intent in a Kustomize base and environment differences in overlays, and render each overlay before it reaches a cluster.
- Implement tag-based promotion: tag a tested commit, pin production to the tag, and cut a hotfix from the deployed tag instead of from `main`.
- Diagnose why a live object differs from the repository by checking the tracked revision, the rendered overlay, the controller's status and the owner of the field.
- Evaluate branch protection, required reviews, code owners and signatures as controls on who can change the desired state, and sign and verify a release tag.

## Why This Module Matters

**Hypothetical scenario.** A checkout service fails after a database migration. The Deployment in the infrastructure repository sets the new database variable, and the deployment job that applied it succeeded. Later, during another incident, an engineer edited the live Deployment by hand, replaced part of its configuration and removed the variable. The team's pipeline applies manifests only when a new commit triggers it, no commit has triggered it since the hand edit, and those runs are the team's only comparison of the cluster with the repository, so nothing has compared them since.

The repository and the live object now give different answers to "what should production run?" OpenGitOps describes GitOps as a set of principles for operating and managing software systems: the desired state is declared, versioned with a complete history, pulled by software agents and continuously reconciled. This module connects the Git skills of the previous nine modules to that operating model.

## From Push to Pull

In this lesson, a push pipeline means a CI job that holds cluster credentials, applies manifests to the cluster and then exits. The block below is an illustration of such a job's deploy step, not part of the exercise.

```bash
# Illustration: the deploy step of a push pipeline. The job already holds a kubeconfig.
kubectl apply -f deployment.yaml -n production
kubectl rollout status deployment/frontend -n production
```

`kubectl apply -f` applies a configuration to a resource from a file, and `kubectl rollout status` watches the rollout status of the Deployment. After the job ends, nothing in this pipeline compares the cluster with the repository until the next run.

The OpenGitOps project states four principles for the desired state of a GitOps-managed system (version 1.0.0):

1. **Declarative.** The desired state is expressed declaratively.
2. **Versioned and immutable.** The desired state is stored in a way that enforces immutability, versioning and retains a complete version history.
3. **Pulled automatically.** Software agents automatically pull the desired state declarations from the source.
4. **Continuously reconciled.** Software agents continuously observe actual system state and attempt to apply the desired state.

The OpenGitOps glossary defines drift as the actual state moving away from the desired state, and reconciliation as the process of making the actual state match the desired state. It names Git as the canonical example of the state store, the system that keeps immutable versions of the desired state.

In Kubernetes, Argo CD and Flux are two such software agents: controllers that run in a Kubernetes cluster and apply manifests from a Git repository. This lesson uses Argo CD as its worked example to make the steps concrete; the Landscape Snapshot below names the Flux equivalents. Argo CD's documentation says that with automated sync, a CI pipeline no longer needs direct access to the Argo CD API server to deploy: it commits and pushes the changed manifests to the tracked repository. The block below is an illustration of that pipeline step, not part of the exercise.

```bash
# Illustration: the deploy step of a GitOps pipeline. It changes Git, not the cluster.
sed -i 's/frontend:v1\.2\.0/frontend:v1.2.1/' deployment.yaml
git add deployment.yaml
git commit -m 'Bump frontend image to v1.2.1'
git push origin main
```

GNU `sed -i` edits the file in place, and the three Git commands record and publish the change. With automated sync, Argo CD then syncs the application when it detects that the manifests in Git differ from the live state.

**Pause and predict:** someone with cluster access deletes the production `frontend` Service by hand. What happens next under the push pipeline above, and what happens under Argo CD with automated sync and self-healing enabled?

<details>
<summary>Check your prediction</summary>

Under the push pipeline, the Service stays deleted until a later run applies its manifest again. Argo CD's documentation says that, by default, changes made to the live cluster do not trigger automated sync; with `selfHeal: true`, a sync is triggered when the live state deviates from the state defined in Git, so Argo CD applies the Service from Git again.

</details>

**Lesson advice.** Treat the controller as the only routine writer to the environments it manages. Its premises: Argo CD's documentation lists separation of access among its reasons for a separate configuration repository, and OpenGitOps says the state store should provide access control and auditing on changes to the desired state.

## Architecting the Infrastructure Repository

Kustomize builds Kubernetes manifests from a kustomization file; `kubectl` has supported kustomization files since Kubernetes 1.14, and `kubectl kustomize <dir>` prints the rendered resources. A **base** is a directory with a `kustomization.yaml` and a set of resources; an **overlay** is a directory with a `kustomization.yaml` that refers to other kustomization directories as its bases. Overlays let several environments share one base and state only how each differs.

The tree below is an illustrative layout for one application with three environments.

```text
infrastructure-repo/
└── applications/
    └── frontend/
        ├── base/                  <-- shared Deployment and Service
        │   ├── deployment.yaml
        │   ├── service.yaml
        │   └── kustomization.yaml
        └── overlays/              <-- one directory per environment
            ├── dev/
            │   └── kustomization.yaml
            ├── staging/
            │   ├── patch-env.yaml
            │   └── kustomization.yaml
            └── prod/
                ├── patch-production.yaml
                └── kustomization.yaml
```

The base Deployment sets one replica. The production overlay patches only the fields that differ: the replica count and the container's memory limit. The patch names the container `web`: in a strategic merge patch, Kubernetes merges the entries of a Pod's `containers` list by their `name` field.

```yaml
# applications/frontend/base/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: frontend
spec:
  replicas: 1
  selector:
    matchLabels:
      app: frontend
  template:
    metadata:
      labels:
        app: frontend
    spec:
      containers:
      - name: web
        image: registry.example.com/frontend:v1.2.0
        ports:
        - containerPort: 8080
```

```yaml
# applications/frontend/overlays/prod/patch-production.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: frontend
spec:
  replicas: 3
  template:
    spec:
      containers:
      - name: web
        resources:
          limits:
            memory: 512Mi
```

```yaml
# applications/frontend/overlays/prod/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources:
- ../../base
patches:
- path: patch-production.yaml
```

**Pause and predict:** what does the rendered production Deployment contain: how many replicas, which resource settings, and which image?

<details>
<summary>Check your prediction</summary>

Three replicas and the memory limit from the patch; the image and container port come from the base, because the patch does not set them. The exercise renders an overlay of the same shape with `kubectl kustomize`, so you can check this kind of prediction against real output.

</details>

**Lesson advice.** Keep environments as overlay directories on one branch rather than as one long-lived branch per environment, so that each environment's difference from the base is a patch in its own overlay directory. Its premises: an overlay refers to the shared base and states only its own patches, Argo CD tracks any Git reference (a branch, a tag or a commit) as an application's revision, and an Argo CD Application that deploys from a Git repository names the `path` in that repository that it deploys.

**Lesson advice.** Keep the manifests in a repository separate from application source code. Argo CD's best-practices page recommends this for five reasons: manifests can change without an application build, the configuration history is cleaner for audits, one deployed unit can combine services from several repositories, commit access can be separated, and a CI job that pushes manifest changes to its own repository can trigger an endless loop of builds and commits.

## Release Management and Promotion

Argo CD's tracking-strategy documentation describes the choice. If an application tracks a branch name, Argo CD continually compares the cluster with that branch. If it tracks a tag, it uses the manifests at that tag. To pin a version, for example in production, it recommends a tag or a commit SHA. The Application below pins production to a tag. It follows Argo CD's example Application spec and lives in the `argocd` namespace: Argo CD manages `Application` resources in its control plane's namespace, usually `argocd`, unless other namespaces are explicitly enabled.

```yaml
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: frontend-production
  namespace: argocd
spec:
  project: default
  source:
    repoURL: https://git.example.com/platform/infrastructure.git
    path: applications/frontend/overlays/prod
    targetRevision: v1.5.0
  destination:
    server: https://kubernetes.default.svc
    namespace: production
  syncPolicy:
    automated:
      prune: true
      selfHeal: true
```

The Application is itself a Kubernetes resource, so changing `targetRevision` changes that resource. Argo CD's cluster bootstrapping guide describes the "app of apps" pattern: one Argo CD app that consists only of other apps, so Application manifests can be kept and changed in Git too. The guide calls it an admin-only tool: only admins should have push access to the parent Application's source repository. The diagram below is an illustrative promotion flow: staging tracks `main`, and production's desired state changes only when its tracked tag changes.

```mermaid
sequenceDiagram
    participant Dev as Developer
    participant Git as Git repository
    participant Stg as Staging controller
    participant Prod as Production controller

    Dev->>Git: Merge a change to main
    Git-->>Stg: New commit on main
    Stg->>Stg: Apply main to staging
    Note over Dev,Stg: The team tests commit TESTED_SHA of main in staging
    Dev->>Git: git tag -a v1.5.0 TESTED_SHA, then git push origin v1.5.0
    Dev->>Git: Change the production Application to targetRevision v1.5.0
    Git-->>Prod: The parent application applies the changed Application
    Prod->>Prod: Apply v1.5.0 to production
```

`git tag -a` creates an annotated tag object, which records the tagger, the date and a message. A tag can be moved: `git tag -f` replaces an existing tag. The `git tag` manual's section "On Re-tagging" advises that once a tag has been pushed out, others have already seen it, and the sane fix is a new name rather than moving the tag. Argo CD's documentation describes redeploying by retagging as one way to use tag tracking; this lesson does not use it.

**Lesson advice.** Never move a release tag that production tracks; release the fix under a new tag. Its premises: the `git tag` manual advises a new name for a wrong tag that has been pushed out, and a production Application that tracks a tag uses the manifests at that tag.

Semantic Versioning 2.0.0 gives tag names a shared meaning: given `MAJOR.MINOR.PATCH`, increment the major version for incompatible API changes, the minor version for backward compatible functionality and the patch version for backward compatible bug fixes. **Lesson advice.** Name infrastructure release tags with the same rule, treating a change that needs coordinated migration as a major release, so reviewers read the risk from the tag name.

**Pause and predict:** production runs `v1.5.0`. You need a security fix for the Ingress settings that does not depend on the upgrade, but `main` also carries a database upgrade that staging has not validated. Do you tag current `main`, or branch from `v1.5.0`?

<details>
<summary>Check your prediction</summary>

**Lesson advice.** Branch from `v1.5.0`, apply only the fix, tag the result `v1.5.1` and point production at it. A tag on current `main` would release the tree of `main`'s latest commit, which includes the database upgrade.

</details>

Argo CD's documentation notes that rollback cannot be performed against an application with automated sync enabled. **Lesson advice.** With automated sync, roll back by changing `targetRevision` in Git to an earlier release tag, and rehearse tagging, promotion and rollback on a low-risk service before you need them in an incident.

## Security and Compliance in the GitOps Pipeline

Once a controller applies whatever the tracked revision says, whoever can change that revision can change whatever the controller's Kubernetes permissions let it apply. On GitHub, a protected-branch rule can require pull request reviews before merging, require status checks to pass, require signed commits, and, in organization repositories, restrict who can push to the branch. By default, the rule does not apply to people with admin permissions or a custom role with the "bypass branch protections" permission; the setting "Do not allow bypassing the above settings" applies it to them too. The rule can also dismiss stale pull request approvals: when commits that change the pull request's diff are pushed, the approval is dismissed and the pull request cannot be merged until someone approves it again. A `CODEOWNERS` file assigns code owners to paths; with the matching branch protection setting, a pull request that changes those paths needs a code owner's approval. GitHub's documentation adds that protecting a repository fully needs an owner for the `CODEOWNERS` file itself. GitHub rulesets can target tags as well as branches, so a ruleset can protect release tags; a ruleset can also name users, such as repository administrators, who may bypass it. For a tag, a ruleset controls operations on the tag, such as who can delete or rename it. People with admin access to a repository can create, edit and delete its rulesets.

```text
# Illustrative CODEOWNERS file, kept at .github/CODEOWNERS
/applications/frontend/overlays/prod/  @example-org/release-team
/argocd/applications/production/       @example-org/release-team
/platform/                             @example-org/platform-team
/.github/CODEOWNERS                    @example-org/platform-team
```

Git names every object by a hash of its content, so a commit cannot change without getting a new name; branch and tag names, by contrast, are references that can be moved. The author line of a commit is not proof of identity: `git commit --author` overrides the commit author. A signed commit or tag carries a signature that `git verify-commit` or `git tag -v` checks. Git can sign with an SSH key:

```bash
# Illustration: sign every new commit in this repository with an SSH key.
git config --local gpg.format ssh
git config --local user.signingKey ~/.ssh/id_ed25519
git config --local commit.gpgSign true
```

`gpg.format ssh` selects SSH signing, and `user.signingKey` names the key: for SSH, the path to the private key, or to the public key when the key is loaded in `ssh-agent`. `commit.gpgSign true` signs every commit; it does not sign tags, which `git tag -s` (or `tag.gpgSign`) signs. To verify SSH signatures, Git reads the public keys you trust from the file that `gpg.ssh.allowedSignersFile` names; an entry can also trust an SSH certificate authority through the `cert-authority` option. When the file trusts neither the signer's key nor a certificate authority for it, `git verify-commit` and `git tag -v` fail. GitHub can mark commits and tags signed locally with GPG, SSH or S/MIME as verified. The exercise signs and verifies a release tag.

**Lesson advice.** If you can add only one control today, start with required pull request review when direct pushes to production paths are still possible, and add required signed commits when you need to check which trusted key signed each commit; a mature repository needs both. Its premises: required reviews stop a merge by the people the rule applies to until the required approvals exist, and a valid signature shows that a key you trust signed the commit, while the author line stays a field that `git commit --author` can set to anyone.

The diagram below illustrates who can change production in each model: on one side the push pipeline this lesson defines, on the other a repository protected with the controls above.

```mermaid
graph TD
    subgraph Push model
        Dev1[Developer] -->|git push| Repo1[(Git repository)]
        Repo1 -->|webhook| CI[CI server with cluster credentials]
        CI -->|kubectl apply| Cluster1((Cluster))
    end

    subgraph Pull model
        Dev2[Developer] -->|reviewed and signed change| Repo2[(Protected Git repository)]
        Agent[Controller in a cluster] -->|pulls| Repo2
        Agent -->|reconciles| Cluster2((Cluster))
    end
```

| Concern | Push pipeline | Pull-based controller |
| :--- | :--- | :--- |
| **Cluster credentials** | The CI job holds credentials that can change the cluster. | The CI job changes Git. The controller, running in a cluster, holds the credentials it applies with, and it still needs read access to the repository. |
| **Drift** | A change made to the live cluster stays until a later run overwrites it. | With automated sync and self-healing (Argo CD) or interval reconciliation (Flux), the controller reapplies the desired state. |
| **Authorization** | The cluster credentials the CI job holds decide what it can change; on GitHub Actions, any user with write access to the repository has read access to all secrets configured in it. | Repository permissions and branch protection decide who can change the desired state; the controller's own Kubernetes permissions limit what it can apply. |

Kubernetes Secret values are encoded as base64 strings and stored unencrypted by default, and the Kubernetes documentation warns that base64 encoding is not an encryption method: a Secret manifest checked in to a source repository is available to everyone who can read it. Flux's documentation says that storing Secrets in Git in plain text or base64 is unsafe, and its Kustomization can decrypt files encrypted with SOPS, an editor of encrypted YAML, JSON and other files. **Lesson advice.** Never commit plaintext Secret manifests; commit files encrypted with a tool such as SOPS, and let a controller that can decrypt them, such as Flux's Kustomization, supply the values.

**Lesson advice.** After a change made directly to the live cluster, either commit the intended state to Git or let the controller restore the state Git declares (in Argo CD, with automated sync and self-healing enabled).

## Diagnosing State Drift and Reconciliation Failures

Not every difference is a fault. Argo CD's diffing documentation lists reasons an application can be `OutOfSync` even right after a successful sync, among them a sync with pruning disabled that leaves resources to delete, and a controller or mutating webhook that changes the object after it was submitted.

**Lesson advice.** Follow the path of intent, in this order:

1. Confirm which revision the controller tracks and that the revision contains the change you expect.
2. Render the overlay at that revision with `kubectl kustomize`, so a broken path or patch shows up before you read live objects.
3. Read the controller's own resource: the Argo CD Application records sync status and health, and the Flux Kustomization records conditions such as `Ready`.
4. Compare the live object with the rendered object only after the first three steps.

In Argo CD, a sync status of `OutOfSync` means the live state differs from the target state, and health describes whether the application is running correctly. A Flux Kustomization reports a `Ready` condition, and its `.spec.interval` sets how often the controller fetches the source, builds the Kustomization and applies it, correcting drift in the process.

Pruning and self-healing are separate settings. In Argo CD, automated sync does not delete resources that are no longer defined in Git unless `prune: true` is set, and live changes do not trigger a sync unless `selfHeal: true` is set. In Flux, `.spec.prune` is a required field that enables garbage collection of objects that were applied before but are missing from the current source revision.

Some fields are owned by another controller. The Kubernetes HorizontalPodAutoscaler documentation recommends removing `spec.replicas` from a Deployment's manifest when an HPA is enabled, because applying the manifest would otherwise reset the replica count. Argo CD's best-practices page gives the same advice. Argo CD's `ignoreDifferences` setting can ignore a field such as `/spec/replicas`, but by default only when it computes the diff: during a sync it still applies the desired state as-is, unless the `RespectIgnoreDifferences=true` sync option is set.

## Decision Framework

| Environment | Revision to track | Lesson advice |
| :--- | :--- | :--- |
| Development | A branch such as `main` | Fast feedback; automated sync. |
| Staging | `main`, or a release candidate tag | Test what production will receive. |
| Production | A release tag or a commit SHA | Explicit promotion, required review and a rehearsed rollback. |

**Lesson advice.** Decide which differences the controller should correct and which it should ignore: with automated sync and self-healing enabled, correct changed images and weakened limits; ignore fields that another controller owns, such as HPA replicas.

## Landscape Snapshot

> **Landscape snapshot — as of 2026-12. This changes fast; verify against the project pages before relying on specifics.**

| Item | Argo CD | Flux |
| :--- | :--- | :--- |
| Release checked for this lesson | v3.6.4 | kustomize-controller v1.10.2 |
| CNCF maturity | Graduated (as part of the Argo project) | Graduated |
| Resource that tracks a Git path | `Application` | `GitRepository` source plus `Kustomization` |
| Default change detection | Polls repositories at most every three minutes (120 seconds plus up to 60 seconds of jitter); webhooks remove the polling delay | Fetches Git at each `GitRepository`'s `.spec.interval`; each `Kustomization` reconciles at its own `.spec.interval` and when the source revision changes |

## Did You Know?

- **The OpenGitOps principles are versioned.** The four principles in this lesson are version 1.0.0 of the OpenGitOps principles document, and its glossary says that Git is the canonical example of a state store, but any system that meets the criteria may be used.
- **"Continuous" does not mean instantaneous.** The OpenGitOps glossary says continuous reconciliation means that reconciliation continues to happen, not that it must be instantaneous.
- **Self-healing re-syncs the same commit.** Argo CD's automated sync attempts one sync per combination of commit and application parameters; with `selfHeal` set, it attempts the sync again after the self-heal timeout, 5 seconds by default.

## Common Mistakes

| Mistake | What goes wrong | Lesson advice |
| :--- | :--- | :--- |
| **Storing plaintext Secrets in Git** | Base64 is not encryption, so everyone who can read the manifest can read the value. | Commit encrypted values. |
| **Deploying `latest`** | The Kubernetes images documentation says it is harder to track which version of the image runs and to roll back. | Promote a specific tag or digest through a reviewed commit. |
| **One branch per environment** | Each environment's difference from the shared configuration can end up in its branch's history instead of in one overlay patch. | Use overlay directories on one branch. |
| **Leaving manual changes in place** | The live object no longer matches Git, and without self-healing, a change to the live cluster does not by itself trigger Argo CD's automated sync. | Commit the intended state to Git, or enable automated sync with self-healing so the controller restores it. |
| **Forgetting pruning** | Argo CD's automated sync does not delete resources that were removed from Git unless pruning is enabled. | Decide on pruning per application and test it on a non-production environment. |
| **Mixing application source and manifests** | A CI job that pushes manifest changes to the same repository can trigger an endless loop of builds and commits. | Keep manifests in their own repository. |
| **Cluster-admin credentials in CI "just for bootstrap"** | The CI job still holds credentials that can change the cluster, as in a push pipeline. | Install the controller once, then remove the CI job's write access. |
| **Pressing sync repeatedly** | Argo CD's automatic sync does not reattempt a sync if the previous attempt against the same commit and parameters failed; a `retry` policy, when configured, retries the failed sync operation with backoff. | Find the failed step on the path of intent first. |
| **Fighting the HPA** | Each apply of a manifest with `spec.replicas` scales the Deployment back to that value. | Remove `spec.replicas` from the manifest, following the HPA documentation's migration steps to avoid a one-time drop to the default of one replica; or, for a Deployment that already exists, ignore it in both the diff and the sync. |

## Quiz

<details>
<summary>1. A developer pushes the image <code>frontend:v3.0.0</code> to the registry, but production does not change. In a GitOps setup that tracks the infrastructure repository, what is missing?</summary>

A commit in the infrastructure repository that names the new image tag or digest. The controller applies the desired state from the tracked revision; a new image in a registry does not change that revision.

</details>

<details>
<summary>2. Your team needs more memory in staging only. The base Deployment holds the shared container definition. Where does the change go?</summary>

**Lesson advice.** Put it in a patch in the staging overlay, listed in the staging `kustomization.yaml`. A change to the base would reach every overlay that uses it and does not patch the same field, and a copied Deployment in staging would hide the one-line difference among repeated lines.

</details>

<details>
<summary>3. An Argo CD Application with automated sync tracks <code>v1.5.1</code> in production, and <code>v1.5.1</code> turns out to be faulty. How do you return production to <code>v1.5.0</code>?</summary>

**Lesson advice.** Change the production Application's `targetRevision` back to `v1.5.0` through a reviewed change in Git. Argo CD's rollback operation cannot be performed while automated sync is enabled, and moving the `v1.5.1` tag to the `v1.5.0` commit would give one tag name two meanings; release the corrected fix later under a new tag such as `v1.5.2`.

</details>

<details>
<summary>4. An Argo CD Application with automated sync is <code>OutOfSync</code>, and the live ConfigMap still has old values. What do you check before pressing sync?</summary>

**Lesson advice.** Check the tracked revision and whether it contains the ConfigMap change; the overlay rendered at that revision; the Application's sync status, health and the state of its last sync operation, with that operation's error message if it failed; and only then the live ConfigMap against the rendered object.

</details>

<details>
<summary>5. An HPA scales a Deployment from 5 to 50 replicas, and Git says <code>replicas: 5</code>. Why should the controller not reset it?</summary>

The HPA owns the replica count. Kubernetes recommends removing `spec.replicas` from the manifest when an HPA is enabled; otherwise each apply resets the replica count. If the field stays in Git, Argo CD needs both `ignoreDifferences` for `/spec/replicas` and the `RespectIgnoreDifferences=true` sync option, because by default a sync applies the desired state as-is.

</details>

<details>
<summary>6. On GitHub, compliance requires that no one can change production alone and that every deployed state maps to a reviewed commit. Which controls do you combine, and what gaps remain?</summary>

**Lesson advice.** Combine a protected-branch rule that requires pull request reviews, dismisses stale pull request approvals when new commits are pushed, requires status checks and signed commits, and does not allow bypassing; code owners for the production overlay, the production Application's manifest and the `CODEOWNERS` file itself, with code-owner review required; a tag ruleset with no bypass actors that protects release tags; and a production Application that tracks release tags that are never moved. These controls limit who can change production, but none of them checks that a new tag points to a reviewed commit, and people with admin access to the repository can still edit or delete rulesets.

</details>

## Hands-On Exercise

**Hypothetical scenario.** You keep the manifests of a `catalog-api` service in an infrastructure repository. You build a base and two overlays, render them as a controller would, release `v1.0.0`, let an unvalidated change land on `main`, and ship a signed hotfix tag from the release tag. Everything runs locally: you render manifests with `kubectl kustomize`, which needs no cluster. The image name is practice data and is never pulled.

You need Bash, Git, OpenSSH's `ssh-keygen` and `kubectl` 1.37. The setup ends with `kubectl version --client`, which prints the client version without contacting a cluster.

### Setup

Open a fresh Bash session and run each block in that same session, in order. Stop if a command fails. The setup removes the session's aliases and any shell functions named `git`, `kubectl` or `ssh-keygen`, clears Git's repository variables and the variables that change how `cd`, `git init` and Git's diffs behave, makes Git ignore your global and system settings and attribute files, and works in a new temporary directory. These changes last until you close the session. It creates the repository `infra` on a `main` branch with a local identity.

```bash
unalias -a
unset -f git kubectl ssh-keygen
git_local_env=$(git rev-parse --local-env-vars) || exit
while IFS= read -r variable; do
  unset "$variable" || exit
done <<< "$git_local_env"
unset CDPATH GIT_EXTERNAL_DIFF GIT_DIFF_OPTS GIT_TEMPLATE_DIR
export GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null GIT_ATTR_NOSYSTEM=1 LC_ALL=C
lab_parent=$(pwd -P) || exit
lab_root=$(mktemp -d) || exit
export XDG_CONFIG_HOME="$lab_root/xdg-config"
git init -q -b main "$lab_root/infra"
cd -- "$lab_root/infra" || exit
git config user.name 'Lab Learner'
git config user.email learner@example.invalid
kubectl version --client
```

### Task 1. Define the base

Your goal: create `catalog-api/base` with a Deployment of one replica, the image `registry.example.com/catalog-api:1.4.0` and container port 8080, plus a `kustomization.yaml` that lists the Deployment as a resource. Render the base and show its replica and image lines. Write your plan before you open the hint or solution.

<details>
<summary>Hint</summary>

A base needs only its resources and a `kustomization.yaml` with a `resources` list. `kubectl kustomize <dir>` prints the rendered YAML.

</details>

<details>
<summary>Solution for Task 1</summary>

```bash
mkdir -p catalog-api/base catalog-api/overlays/staging catalog-api/overlays/prod
cat > catalog-api/base/deployment.yaml <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: catalog-api
spec:
  replicas: 1
  selector:
    matchLabels:
      app: catalog-api
  template:
    metadata:
      labels:
        app: catalog-api
    spec:
      containers:
      - name: api
        image: registry.example.com/catalog-api:1.4.0
        ports:
        - containerPort: 8080
EOF
cat > catalog-api/base/kustomization.yaml <<'EOF'
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources:
- deployment.yaml
EOF
kubectl kustomize catalog-api/base | grep -E 'replicas|image'
```

</details>

<details>
<summary>Check your result</summary>

The last command prints `replicas: 1` and `- image: registry.example.com/catalog-api:1.4.0`.

</details>

### Task 2. Add the staging and production overlays

Your goal: the staging overlay adds the environment variable `ENV_NAME=staging` to the `api` container; the production overlay sets three replicas and a CPU limit of `500m`. Neither overlay copies the base Deployment. Render both overlays into files outside the repository and check that staging has the variable and one replica, and that production has three replicas, the CPU limit and no variable. Predict each render before you run it.

<details>
<summary>Hint</summary>

Each overlay's `kustomization.yaml` lists `../../base` under `resources` and its patch file under `patches`. A patch names the Deployment and the container and sets only the fields that change.

</details>

<details>
<summary>Solution for Task 2</summary>

```bash
cat > catalog-api/overlays/staging/patch-env.yaml <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: catalog-api
spec:
  template:
    spec:
      containers:
      - name: api
        env:
        - name: ENV_NAME
          value: staging
EOF
cat > catalog-api/overlays/staging/kustomization.yaml <<'EOF'
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources:
- ../../base
patches:
- path: patch-env.yaml
EOF
cat > catalog-api/overlays/prod/patch-production.yaml <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: catalog-api
spec:
  replicas: 3
  template:
    spec:
      containers:
      - name: api
        resources:
          limits:
            cpu: 500m
EOF
cat > catalog-api/overlays/prod/kustomization.yaml <<'EOF'
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources:
- ../../base
patches:
- path: patch-production.yaml
EOF
kubectl kustomize catalog-api/overlays/staging > "$lab_root/staging.yaml"
kubectl kustomize catalog-api/overlays/prod > "$lab_root/prod.yaml"
grep -E 'replicas|ENV_NAME|value:' "$lab_root/staging.yaml"
grep -E 'replicas|cpu' "$lab_root/prod.yaml"
grep -c ENV_NAME "$lab_root/prod.yaml" || true
```

</details>

<details>
<summary>Check your result</summary>

The staging render shows `replicas: 1`, `name: ENV_NAME` and `value: staging`. The production render shows `replicas: 3` and `cpu: 500m`, and the count of `ENV_NAME` lines in it is `0`. `grep -c` exits with status 1 when it finds no line, so `|| true` keeps that expected result from stopping the block.

</details>

### Task 3. Release v1.0.0

Your goal: commit the base and overlays on `main`, create the annotated tag `v1.0.0` on that commit, and show that the tag is a tag object that points at `HEAD`.

<details>
<summary>Hint</summary>

`git tag -a` creates a tag object; `git cat-file -t` prints an object's type, and `<tag>^{commit}` names the commit a tag points at.

</details>

<details>
<summary>Solution for Task 3</summary>

```bash
git add catalog-api
git commit -q -m 'Add catalog-api base and overlays'
git tag -a v1.0.0 -m 'catalog-api 1.0.0'
git cat-file -t v1.0.0
test "$(git rev-parse 'v1.0.0^{commit}')" = "$(git rev-parse HEAD)" && echo 'v1.0.0 points at HEAD'
```

</details>

<details>
<summary>Check your result</summary>

`git cat-file -t` prints `tag`, and the last command prints `v1.0.0 points at HEAD`.

</details>

### Task 4. Compare main with the release

An unvalidated image change now lands on `main`: the base `kustomization.yaml` gains an `images` entry that sets the tag `1.5.0`. Your goal: commit it, then render production at `v1.0.0` and at `main` and compare the two renders. Predict which lines differ before you run the comparison.

<details>
<summary>Hint</summary>

`git worktree add --detach <path> <tag>` checks out the tag in a separate directory without moving `main`. `diff` exits with status 0 when the inputs are the same, 1 when they differ and 2 on trouble.

</details>

<details>
<summary>Solution for Task 4</summary>

```bash
cat > catalog-api/base/kustomization.yaml <<'EOF'
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources:
- deployment.yaml
images:
- name: registry.example.com/catalog-api
  newTag: 1.5.0
EOF
git commit -q -am 'Move catalog-api to image 1.5.0'
git worktree add -q --detach "$lab_root/release" v1.0.0
kubectl kustomize "$lab_root/release/catalog-api/overlays/prod" > "$lab_root/prod-v1.0.0.yaml"
kubectl kustomize catalog-api/overlays/prod > "$lab_root/prod-main.yaml"
diff "$lab_root/prod-v1.0.0.yaml" "$lab_root/prod-main.yaml" || test $? -eq 1
```

</details>

<details>
<summary>Check your result</summary>

`diff` prints one change: the line `- image: registry.example.com/catalog-api:1.4.0` from the release, marked `<`, and the same line with `1.5.0` from `main`, marked `>`. A controller that tracks `v1.0.0` keeps applying the first render; one that tracks `main` applies the second.

</details>

### Task 5. Ship a hotfix from the release tag

Production needs a memory limit of `512Mi` now, without the image change on `main`. Your goal: create the branch `hotfix-1.0.1` from `v1.0.0`, add the limit to the production patch and commit. Then create a practice SSH key, sign the tag `v1.0.1` with it and verify the signature. Show that `v1.0.1` is one commit after `v1.0.0`, does not contain `main`, and still renders image `1.4.0`.

<details>
<summary>Hint</summary>

`git switch -c <branch> <start-point>` creates a branch at a tag. `ssh-keygen -t ed25519 -N '' -f <file>` creates a key pair without a passphrase. An allowed-signers line is a principal followed by the key type and key from the `.pub` file. `git tag -s` signs a tag, and `git tag -v` verifies it. `git rev-list --count A..B` counts the commits reachable from `B` but not from `A`, and `git merge-base --is-ancestor X Y` exits with status 0 only when `X` is an ancestor of `Y`.

</details>

<details>
<summary>Solution for Task 5</summary>

```bash
git switch -q -c hotfix-1.0.1 v1.0.0
cat > catalog-api/overlays/prod/patch-production.yaml <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: catalog-api
spec:
  replicas: 3
  template:
    spec:
      containers:
      - name: api
        resources:
          limits:
            cpu: 500m
            memory: 512Mi
EOF
git commit -q -am 'Add a memory limit to production'
ssh-keygen -q -t ed25519 -N '' -C learner@example.invalid -f "$lab_root/signing-key"
printf 'learner@example.invalid %s\n' "$(cut -d ' ' -f 1,2 "$lab_root/signing-key.pub")" > "$lab_root/allowed-signers"
git config gpg.format ssh
git config user.signingKey "$lab_root/signing-key"
git config gpg.ssh.allowedSignersFile "$lab_root/allowed-signers"
git tag -s v1.0.1 -m 'catalog-api 1.0.1'
git tag -v v1.0.1
git rev-list --count v1.0.0..v1.0.1
git merge-base --is-ancestor main v1.0.1 || echo 'main is not in v1.0.1'
kubectl kustomize catalog-api/overlays/prod | grep -E 'image|memory'
```

</details>

<details>
<summary>Check your result</summary>

`git tag -v` prints the tag and reports a good `git` signature for `learner@example.invalid`. `git rev-list --count` prints `1`, the next command prints `main is not in v1.0.1`, and the render shows `- image: registry.example.com/catalog-api:1.4.0` and `memory: 512Mi`. **Lesson advice.** Move production to this tag by a reviewed change to its tracked revision.

</details>

### Cleanup

```bash
cd -- "$lab_parent" || exit
rm -rf -- "$lab_root"
test ! -e "$lab_root" && echo 'practice directory removed'
```

### Transfer challenge

Without running anything, suppose your exercise repository is published at `https://git.example.com/platform/catalog-infra.git`. Write a production Argo CD Application, modelled on the one in this lesson, that deploys that repository's `catalog-api/overlays/prod` path at `v1.0.1`, and list the repository controls that should approve the Application's change before it merges.

### Success Criteria

- [ ] The base holds the only copy of the container image and port, and each overlay contains only its patch and `kustomization.yaml`.
- [ ] The staging render has `ENV_NAME` and one replica; the production render has three replicas, the CPU limit and no `ENV_NAME`.
- [ ] `v1.0.0` is an annotated tag on the commit that added the base and overlays.
- [ ] The production renders at `v1.0.0` and at `main` differ only in the image tag.
- [ ] `v1.0.1` is a signed tag that `git tag -v` verifies; it is one commit after `v1.0.0`, does not contain `main`, and renders image `1.4.0` with the memory limit.
- [ ] The practice directory is removed.

## Sources

- [OpenGitOps principles v1.0.0](https://raw.githubusercontent.com/open-gitops/documents/v1.0.0/PRINCIPLES.md)
- [OpenGitOps glossary v1.0.0](https://raw.githubusercontent.com/open-gitops/documents/v1.0.0/GLOSSARY.md)
- [Argo CD v3.6.4: overview](https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.4/docs/index.md)
- [Argo CD v3.6.4: core concepts](https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.4/docs/core_concepts.md)
- [Argo CD v3.6.4: automated sync policy](https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.4/docs/user-guide/auto_sync.md)
- [Argo CD v3.6.4: tracking and deployment strategies](https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.4/docs/user-guide/tracking_strategies.md)
- [Argo CD v3.6.4: example Application spec](https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.4/docs/operator-manual/application.yaml)
- [Argo CD v3.6.4: Applications in any namespace](https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.4/docs/operator-manual/app-any-namespace.md)
- [Argo CD v3.6.4: cluster bootstrapping](https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.4/docs/operator-manual/cluster-bootstrapping.md)
- [Argo CD v3.6.4: diffing customization](https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.4/docs/user-guide/diffing.md)
- [Argo CD v3.6.4: sync options](https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.4/docs/user-guide/sync-options.md)
- [Argo CD v3.6.4: best practices](https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.4/docs/user-guide/best_practices.md)
- [Argo CD v3.6.4: webhook configuration](https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.4/docs/operator-manual/webhook.md)
- [Flux kustomize-controller v1.10.2: Kustomization](https://raw.githubusercontent.com/fluxcd/kustomize-controller/v1.10.2/docs/spec/v1/kustomizations.md)
- [Flux source-controller v1.10.2: GitRepository](https://raw.githubusercontent.com/fluxcd/source-controller/v1.10.2/docs/spec/v1/gitrepositories.md)
- [Kubernetes: declarative management of objects using Kustomize](https://kubernetes.io/docs/tasks/manage-kubernetes-objects/kustomization/)
- [Kubernetes: update API objects in place using kubectl patch](https://kubernetes.io/docs/tasks/manage-kubernetes-objects/update-api-object-kubectl-patch/)
- [Kubernetes: horizontal Pod autoscaling](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/)
- [Kubernetes: images](https://kubernetes.io/docs/concepts/containers/images/)
- [Kubernetes: good practices for Kubernetes Secrets](https://kubernetes.io/docs/concepts/security/secrets-good-practices/)
- [Git 2.56.1: tag](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-tag.adoc)
- [Git 2.56.1: glossary](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/glossary-content.adoc)
- [Git 2.56.1: gpg configuration](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/config/gpg.adoc)
- [Semantic Versioning 2.0.0](https://raw.githubusercontent.com/semver/semver/v2.0.0/semver.md)
- [SOPS v3.13.3 README](https://raw.githubusercontent.com/getsops/sops/v3.13.3/README.rst)
- [GitHub: about protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
- [GitHub: about code owners](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners)
- [GitHub: about rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets)
- [GitHub: about commit signature verification](https://docs.github.com/en/authentication/managing-commit-signature-verification/about-commit-signature-verification)
- [CNCF: Argo project](https://www.cncf.io/projects/argo/)
- [CNCF: Flux project](https://www.cncf.io/projects/flux/)

## Next Module

[Module 1.1: Infrastructure as Code](../../modern-devops/module-1.1-infrastructure-as-code/)
