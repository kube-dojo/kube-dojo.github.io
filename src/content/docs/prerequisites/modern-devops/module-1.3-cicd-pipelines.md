---
title: "Module 1.3: CI/CD Pipelines"
slug: prerequisites/modern-devops/module-1.3-cicd-pipelines
revision_pending: false
sidebar:
  order: 4
---

> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 100–130 minutes (planning estimate for reading, setup, practice and cleanup).
>
> **Prerequisites**: [Module 1.1: Infrastructure as Code](/prerequisites/modern-devops/module-1.1-infrastructure-as-code/) and [Module 1.2: GitOps](/prerequisites/modern-devops/module-1.2-gitops/).

## What You'll Be Able to Do

- Differentiate continuous integration, continuous delivery, and continuous deployment by the descriptions on the CNCF glossary pages, including where each description stops.
- Rehearse one artifact: checksum it, refuse a changed copy, store the original bytes under that checksum, and promote those same bytes. Read the pinned Trivy and Cosign sentences for scanning and signing. This exercise does not run either program and does not start a cluster.
- Match GitHub Actions, GitLab CI, Jenkins, Tekton, and Argo Workflows to the operating sentence on each pinned page. This lesson does not rank those tools.
- Compare Recreate, RollingUpdate, and the Deployment page's canary sentence, and contrast that shape with the OpenGitOps pull principle. The continuous-delivery glossary names blue-green releases and this lesson does not define their traffic rules.
- Explain a moved tag versus a digest from the Kubernetes images page, and show a gate that refuses promotion when the checksum changes.

## Why This Module Matters

**Hypothetical scenario:** A pipeline checks one file. A later job runs a file that was rebuilt under the same name. Which identity should the gate compare, the name or the checksum?

[Module 1.1: Infrastructure as Code](/prerequisites/modern-devops/module-1.1-infrastructure-as-code/) is the Infrastructure as Code lesson. [Module 1.2: GitOps](/prerequisites/modern-devops/module-1.2-gitops/) states the four OpenGitOps v1.0.0 principles: declarative, versioned and immutable, pulled automatically, and continuously reconciled. This module does not repeat those lessons. It is about the identity of the artifact a later manifest can name.

The exercise below is a local Bash rehearsal. It does not install a CI product, push to a registry, or create a Deployment.

**Lesson advice.** Product sentences that can go stale live only in the dated snapshot.

## Three names

The [continuous integration](https://glossary.cncf.io/continuous-integration/index.md) glossary page says CI is the practice of integrating code changes as regularly as possible, and that CI is a prerequisite for continuous delivery. It says the CI process traditionally begins when code changes are committed to a source control system and ends with a tested artifact ready to be consumed by a CD system. It also says CI software automatically checks that code changes merge cleanly whenever a developer commits a change, and that CI allows teams to turn every code commit into either a concrete failure or a viable release candidate.

The [continuous delivery](https://glossary.cncf.io/continuous-delivery/index.md) glossary page says continuous delivery is a set of practices in which code changes are automatically deployed into an acceptance environment (or, in the case of continuous deployment, into production). It says CD includes procedures to ensure that software is adequately tested before deployment and provides a way to rollback changes if deemed necessary. It says CI is the first step towards continuous delivery, because changes have to merge cleanly before being tested and deployed. It says CD strategies create a fully automated path to production that tests and deploys the software using various deployment strategies such as canary or blue-green releases. That page names those strategies. It does not define their traffic rules.

The [continuous deployment](https://glossary.cncf.io/continuous-deployment/index.md) glossary page says continuous deployment goes a step further than continuous delivery by deploying finished software directly to production. It says the CI process tests if the changes to a given application are valid, and the CD process automatically deploys the code changes through an organization's environments from test to production.

**Pause and predict**: A merge produces a tested artifact. A person later copies a file onto a server by hand. Which glossary description has finished, and which automatic path has not started?

<details>
<summary>Answer</summary>

The continuous-integration page says the CI process ends with a tested artifact ready for a CD system. The hand copy is not the continuous-delivery page's automatic deployment into an acceptance environment.

</details>

## One checksum, then a decision

The [Kubernetes images page](https://kubernetes.io/docs/concepts/containers/images/) says tags let you identify different versions of the same series of images. It says digests are a unique identifier for a specific version of an image, digests are hashes of the image's content and are immutable, and tags can be moved to point to different images, but digests are fixed. It says that if you do not specify a tag, Kubernetes assumes you mean the tag `latest`. It also says you should avoid using the `:latest` tag when deploying containers in production, because it is harder to track which version of the image is running and more difficult to roll back properly, and that you should instead specify a meaningful tag or a digest.

The [OCI image descriptor](https://raw.githubusercontent.com/opencontainers/image-spec/v1.1.1/descriptor.md) for spec v1.1.1 says a content descriptor includes a content identifier, the digest. It says the `digest` property is required, and that retrieved content should be verified against this digest when consumed via untrusted sources.

**Lesson advice.** When a manifest names an image, follow the images page: do not rely on a tag that can move, and do not leave the tag off. Name a digest, or a tag you mean, and treat the digest as the identity you can verify.

The [Trivy v0.77.0 README](https://raw.githubusercontent.com/aquasecurity/trivy/v0.77.0/README.md) lists what that scanner can take as a target and what it can look for. Targets on that page: container image, filesystem, git repository (remote), virtual machine image, and Kubernetes. Scanners on that page: OS packages and software dependencies in use (SBOM), known vulnerabilities (CVEs), IaC issues and misconfigurations, sensitive information and secrets, and software licenses. This lesson does not run Trivy and does not invent a vulnerability table.

The [Cosign v3.1.6 README](https://raw.githubusercontent.com/sigstore/cosign/v3.1.6/README.md) opens by describing signing OCI containers and other artifacts using Sigstore. One capability it lists is container signing, verification, and storage in an OCI registry. This lesson does not run Cosign and does not invent a signature command.

**Lesson advice.** Give the bytes an identity and store that identity before you describe a signature on them. Read the Cosign sentence as signing, verification, and storage in a registry. Do not read it as a test that the application logic is correct.

The [SLSA v1.2 index](https://raw.githubusercontent.com/slsa-framework/slsa/v1.2/docs/spec/v1.2/index.md) says SLSA is a specification for describing and incrementally improving supply chain security, organized into a series of levels that describe increasing security guarantees. It says version 1.2 defines several SLSA levels and tracks, as well as recommended attestation formats, including provenance.

**Lesson advice.** Stop at those sentences. Do not add a SLSA level number this page does not quote.

## Tool snapshot — as of 2026-12-09

Each cell is a sentence from that project's own page, captured for this lesson. The pages are peers. Nothing in this table is a ranking.

| Project | Pinned page | What that page says |
| --- | --- | --- |
| GitHub Actions | [understand-github-actions.md](https://raw.githubusercontent.com/github/docs/1786ead80137c817211938e68b02e3cf23b848dd/content/actions/get-started/understand-github-actions.md) at commit `1786ead80137c817211938e68b02e3cf23b848dd` | You can create workflows that build and test every pull request to your repository, or deploy merged pull requests to production. Your workflow contains one or more jobs which can run in sequential order or in parallel. Each job will run inside its own virtual machine runner, or inside a container. That file wraps the words jobs and runner in Markdown bold. |
| GitLab CI | [Get started with GitLab CI/CD](https://docs.gitlab.com/ci/), captured 2026-12-09 | CI/CD is a continuous method of software development, where you continuously build, test, deploy, and monitor iterative code changes. To use GitLab CI/CD, add a `.gitlab-ci.yml` file to the root of your project. Pipelines are made up of stages and jobs. Stages define the order of execution. Typical stages might be build, test, and deploy. Jobs specify the tasks to be performed in each stage. GitLab creates a pipeline each time it's triggered, for example, by a commit, a merge request, on a schedule, or when you manually run one. A runner then executes the pipeline's jobs. The captured page uses a typographic apostrophe in "it's". |
| Jenkins | [README](https://raw.githubusercontent.com/jenkinsci/jenkins/jenkins-2.594/README.md) at tag `jenkins-2.594` | Jenkins is commonly used for: Building projects; Running tests to detect bugs and other issues as soon as they are introduced; Static code analysis; Deployment. |
| Tekton Pipelines | [pipelines.md](https://raw.githubusercontent.com/tektoncd/pipeline/v1.19.0/docs/pipelines.md) at `v1.19.0` | A `Pipeline` is a collection of `Tasks` that you define and arrange in a specific order of execution as part of your continuous integration flow. Each `Task` in a `Pipeline` executes as a `Pod` on your Kubernetes cluster. Required fields on that page are `apiVersion`, `kind`, `metadata`, and `spec`. That `spec` must include `tasks`. The example `apiVersion` on that page is `tekton.dev/v1beta1`. |
| Argo Workflows | [README](https://raw.githubusercontent.com/argoproj/argo-workflows/v4.1.7/README.md) at `v4.1.7` | Argo Workflows is an open source container-native workflow engine for orchestrating parallel jobs on Kubernetes. Argo Workflows is implemented as a Kubernetes CRD (Custom Resource Definition). Define workflows where each step is a container. |

**Lesson advice.** Match a platform to a sentence you can quote from its own page. Do not add a strength, a weakness, or a market position this table does not contain.

**Pause and predict**: A platform team wants each CI task to run as a Pod on the cluster. Which row states that execution model?

<details>
<summary>Answer</summary>

The Tekton v1.19.0 row. That page says each Task in a Pipeline executes as a Pod on your Kubernetes cluster.

</details>

## What the Deployment page says about replacement

The [Deployment page](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) says `.spec.strategy` specifies the strategy used to replace old Pods by new ones. It says `.spec.strategy.type` can be `Recreate` or `RollingUpdate`, and that `RollingUpdate` is the default.

For Recreate, that page says all existing Pods are killed before new ones are created when `.spec.strategy.type` is `Recreate`. The same page says this will only guarantee Pod termination previous to creation for upgrades. If you upgrade a Deployment, all Pods of the old revision will be terminated immediately, and successful removal is awaited before any Pod of the new revision is created. If you manually delete a Pod, the lifecycle is controlled by the ReplicaSet and the replacement will be created immediately, even if the old Pod is still Terminating. If you need an at-most guarantee, that page says you should consider a StatefulSet.

For RollingUpdate, that page says the Deployment updates Pods in a rolling update fashion, gradually scaling down the old ReplicaSets and scaling up the new one, when `.spec.strategy.type` is `RollingUpdate`. It says `maxUnavailable` and `maxSurge` are optional. The value cannot be 0 if the other is 0. The default of each is 25%. A percentage for `maxUnavailable` is rounded down. A percentage for `maxSurge` is rounded up.

On canary, that page says that if you want to roll out releases to a subset of users or servers using the Deployment, you can create multiple Deployments, one for each release, following the canary pattern described in managing resources. This lesson does not add a traffic percentage to that sentence. The continuous-delivery glossary names blue-green releases and does not define them on the page quoted above.

On rollback, that page says that by default all of the Deployment's rollout history is kept so that you can roll back, and that you can change that by modifying the revision history limit. It says you can set `.spec.revisionHistoryLimit` to specify how many old ReplicaSets to retain, and that the default is 10. It says that explicitly setting this field to 0 will result in cleaning up all the history of your Deployment, thus that Deployment will not be able to roll back. It also says a revision is created when the Pod template changes, and that other updates, such as scaling the Deployment, do not create a revision. When you roll back to an earlier revision, only the Deployment's Pod template part is rolled back.

The [OpenGitOps principles v1.0.0](https://raw.githubusercontent.com/open-gitops/documents/v1.0.0/PRINCIPLES.md) say the desired state of a managed system must be declarative, versioned and immutable, pulled automatically, and continuously reconciled. Principle 3 says software agents automatically pull the desired state declarations from the source. [Module 1.2: GitOps](/prerequisites/modern-devops/module-1.2-gitops/) is where those four principles are taught as a set.

**Lesson advice.** A job that applies a change by calling the cluster API from outside the cluster is not principle 3. Principle 3 names agents that pull. The principles document does not define the word push. The Deployment strategies above are about how a Deployment replaces Pods. They are not a definition of principle 3.

## Quiz

<details>
<summary>1. A tested artifact exists. In this scenario, production changes when someone copies a file onto a host by hand. Which two glossary descriptions match those two moments?</summary>

The tested artifact is the end of the continuous-integration description. The hand copy is not the continuous-delivery description's automatic deployment into an acceptance environment, and it is not continuous deployment's direct deploy of finished software to production.

</details>

<details>
<summary>2. The file you are about to promote has a different checksum from the file you stored. What does this lesson's gate print, and which bytes stay in the store?</summary>

The gate prints `promotion refused` and does not copy the changed file. The stored bytes remain the original file.

</details>

<details>
<summary>3. Someone deletes one Pod by hand during a Recreate upgrade and expects the Deployment page's termination-before-creation guarantee to cover that delete. What does the page say instead?</summary>

The guarantee is for upgrades. A manual delete is controlled by the ReplicaSet, and the replacement is created immediately even if the old Pod is still Terminating. An at-most guarantee is the page's reason to consider a StatefulSet.

</details>

<details>
<summary>4. A workflow must run each task as a Pod, and a second system must orchestrate parallel container steps. Which two snapshot rows match, and what does this lesson refuse to add?</summary>

Tekton v1.19.0 says each Task executes as a Pod. Argo Workflows v4.1.7 says it orchestrates parallel jobs on Kubernetes and that each step is a container. This lesson does not add a ranking.

</details>

<details>
<summary>5. A manifest omits the image tag. A second manifest uses a tag that a later push moves. A third pins a digest. What does the images page say about each?</summary>

If you do not specify a tag, Kubernetes assumes the tag `latest`. Tags can be moved. Digests are fixed. The same page says to avoid `:latest` in production and to specify a meaningful tag or a digest.

</details>

## Hands-On Exercise

This exercise uses Bash, `mktemp`, `mkdir`, `sha256sum`, `cut`, `cp`, and `rm` on your machine. It does not use Docker, a cluster, a registry, Trivy, or Cosign. The file is a stand-in for an artifact. The checksum is the SHA256 checksum those coreutils pages describe. It is not an OCI image digest and it is not a signature.

**Lesson advice.** Use the rehearsal to see identity, a refusing gate, a store, and a promotion of the same bytes. Do not call the file an image, and do not call the checksum a Cosign signature.

Command pages for every block below:

- [Bash man page](https://man7.org/linux/man-pages/man1/bash.1.html) for `cd`, `printf`, `test`, `case`, command substitution, and `$(< file)`.
- [mktemp(1)](https://manpages.debian.org/bookworm/coreutils/mktemp.1.en.html) on Debian bookworm, coreutils 9.1. `--directory` creates a directory. `--tmpdir=DIR` interprets the template relative to that directory.
- [mkdir(1)](https://manpages.debian.org/bookworm/coreutils/mkdir.1.en.html). `--parents` makes parent directories as needed.
- [sha256sum(1)](https://manpages.debian.org/bookworm/coreutils/sha256sum.1.en.html). It prints or checks SHA256 checksums. The default mode prints a line with the checksum, a space, a character indicating input mode, and the name. Text mode is the default. On GNU systems that page says there is no difference between binary mode and text mode.
- [cut(1)](https://manpages.debian.org/bookworm/coreutils/cut.1.en.html). `--delimiter` sets the field delimiter and `--fields` selects fields.
- [cp(1)](https://manpages.debian.org/bookworm/coreutils/cp.1.en.html) copies a source to a destination.
- [rm(1)](https://manpages.debian.org/bookworm/coreutils/rm.1.en.html). `--recursive` removes directories and their contents. `--force` is the force option on that page.

### Setup

**If you see** an error from `mktemp`, the shell could not create a directory under `/tmp`.

**Before you run it.** The block sets the template directory to `/tmp` and creates `store` and `promoted` inside the new directory. It writes one line into `artifact.txt`.

**What you should see and why.** The script prints the workspace path. That path is the directory `mktemp` created. Later blocks use it.

```bash
LAB_DIR=$(mktemp --directory --tmpdir=/tmp)
cd "$LAB_DIR"
mkdir --parents store promoted
printf 'login-service v1\n' > artifact.txt
printf '%s\n' "$LAB_DIR"
```

### Task 1. Store the original bytes under the checksum

**If you see** an empty checksum, `sha256sum` did not write `checksum.txt` or `cut` did not select a field.

**Before you run it.** `sha256sum` writes the default line. `cut` with a space delimiter and field 1 selects the checksum, which is the first field on that line. The block copies the original file into `store` under that checksum and writes the checksum into `promoted/current`.

**What you should see and why.** The script prints `stored digest` and then the checksum. The file under `store` is still the original bytes.

```bash
sha256sum artifact.txt > checksum.txt
digest=$(cut --delimiter=' ' --fields=1 checksum.txt)
mkdir --parents "store/$digest"
cp artifact.txt "store/$digest/artifact.txt"
printf '%s\n' "$digest" > promoted/current
printf '%s\n' "stored digest"
printf '%s\n' "$digest"
```

### Task 2. Refuse a changed file

**If you see** the word `promoted` instead of `promotion refused`, the checksum did not change. The file would still be the original line.

**Before you run it.** The block rewrites `artifact.txt` and checksums it again. The `if` compares the two checksums. They differ, so the branch that copies the changed file does not run.

**What you should see and why.** The script prints `promotion refused`. `promoted/artifact.txt` is still absent. The stored original is untouched.

```bash
printf 'login-service v2\n' > artifact.txt
sha256sum artifact.txt > changed.txt
changed=$(cut --delimiter=' ' --fields=1 changed.txt)
if test "$digest" = "$changed"
then
  cp artifact.txt promoted/artifact.txt
  printf '%s\n' promoted
else
  printf '%s\n' "promotion refused"
fi
```

### Task 3. Promote the stored bytes

**If you see** `test` fail, the promoted copy's checksum is not the stored checksum.

**Before you run it.** The block copies the stored original into `promoted/artifact.txt`, checksums that copy, and compares it with the stored checksum. It then writes that same checksum back to `promoted/current`.

**What you should see and why.** The script prints `promoted stored bytes`. The promoted file matches the stored file. The changed `artifact.txt` from Task 2 is not the file that was copied.

```bash
cp "store/$digest/artifact.txt" promoted/artifact.txt
sha256sum promoted/artifact.txt > promoted.txt
same=$(cut --delimiter=' ' --fields=1 promoted.txt)
test "$same" = "$digest"
printf '%s\n' "$digest" > promoted/current
printf '%s\n' "promoted stored bytes"
```

### Task 4. Put the pointer back

**If you see** `test` fail, `promoted/current` does not contain the stored checksum.

**Before you run it.** The block writes the word `other` into the pointer file, then writes the stored checksum again. `$(< promoted/current)` is the Bash command substitution that reads a file.

**What you should see and why.** The script prints `pointer restored`. The pointer file names the stored checksum, which is the identity Task 1 recorded.

```bash
printf '%s\n' other > promoted/current
printf '%s\n' "$digest" > promoted/current
restored=$(< promoted/current)
test "$restored" = "$digest"
printf '%s\n' "pointer restored"
```

### Cleanup

**If you see** `refusing cleanup`, the workspace path did not start with `/tmp/`. The block does not remove it.

**Before you run it.** The block leaves the workspace directory first. `rm --recursive --force` runs only when the path matches `/tmp/`.

**What you should see and why.** The script prints `workspace removed`. The directory `mktemp` created is gone.

```bash
cd /
case "$LAB_DIR" in
  /tmp/*)
    rm --recursive --force "$LAB_DIR"
    printf '%s\n' "workspace removed"
    ;;
  *)
    printf '%s\n' "refusing cleanup"
    ;;
esac
```

### Transfer

A second environment should keep the bytes it already runs. Production should receive the stored checksum, not the changed file from Task 2. Name the directory you would copy from, and name the check that shows the changed file was not the one promoted.

**Lesson advice.** Copy from `store` under the original checksum. The check is the promoted file's checksum against that stored checksum. Leaving the changed `artifact.txt` in place is not a promotion.

### Success criteria

- You can point to the glossary sentence that ends CI at a tested artifact, the sentence that deploys automatically into an acceptance environment, and the sentence that deploys finished software directly to production.
- You can say what the images page says a movable tag can do, what a digest does not do, and what Kubernetes assumes when the tag is omitted.
- You can name the Trivy target list and scanner list this lesson quotes, and the Cosign capability it quotes, without claiming this exercise ran either tool.
- You can match one snapshot row to "each Task executes as a Pod" and another to "each step is a container".
- You can say what Recreate guarantees for an upgrade, and what the same page says a manual Pod delete does instead.
- The exercise printed `promotion refused`, then promoted the stored bytes, then restored the pointer, then removed the workspace.

## Sources

- [CNCF glossary: continuous integration](https://glossary.cncf.io/continuous-integration/index.md)
- [CNCF glossary: continuous delivery](https://glossary.cncf.io/continuous-delivery/index.md)
- [CNCF glossary: continuous deployment](https://glossary.cncf.io/continuous-deployment/index.md)
- [Kubernetes images](https://kubernetes.io/docs/concepts/containers/images/)
- [OCI image descriptor v1.1.1](https://raw.githubusercontent.com/opencontainers/image-spec/v1.1.1/descriptor.md)
- [Trivy v0.77.0 README](https://raw.githubusercontent.com/aquasecurity/trivy/v0.77.0/README.md)
- [Cosign v3.1.6 README](https://raw.githubusercontent.com/sigstore/cosign/v3.1.6/README.md)
- [SLSA v1.2 index](https://raw.githubusercontent.com/slsa-framework/slsa/v1.2/docs/spec/v1.2/index.md)
- [GitHub Actions introduction at 1786ead](https://raw.githubusercontent.com/github/docs/1786ead80137c817211938e68b02e3cf23b848dd/content/actions/get-started/understand-github-actions.md)
- [GitLab CI/CD getting started](https://docs.gitlab.com/ci/)
- [Jenkins README at jenkins-2.594](https://raw.githubusercontent.com/jenkinsci/jenkins/jenkins-2.594/README.md)
- [Tekton Pipelines v1.19.0](https://raw.githubusercontent.com/tektoncd/pipeline/v1.19.0/docs/pipelines.md)
- [Argo Workflows v4.1.7 README](https://raw.githubusercontent.com/argoproj/argo-workflows/v4.1.7/README.md)
- [Kubernetes Deployment](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)
- [OpenGitOps principles v1.0.0](https://raw.githubusercontent.com/open-gitops/documents/v1.0.0/PRINCIPLES.md)
- [Bash man page](https://man7.org/linux/man-pages/man1/bash.1.html)
- [mktemp(1) Debian bookworm](https://manpages.debian.org/bookworm/coreutils/mktemp.1.en.html)
- [mkdir(1) Debian bookworm](https://manpages.debian.org/bookworm/coreutils/mkdir.1.en.html)
- [sha256sum(1) Debian bookworm](https://manpages.debian.org/bookworm/coreutils/sha256sum.1.en.html)
- [cut(1) Debian bookworm](https://manpages.debian.org/bookworm/coreutils/cut.1.en.html)
- [cp(1) Debian bookworm](https://manpages.debian.org/bookworm/coreutils/cp.1.en.html)
- [rm(1) Debian bookworm](https://manpages.debian.org/bookworm/coreutils/rm.1.en.html)

## Next Module

Next: [Module 1.4: Observability Fundamentals](/prerequisites/modern-devops/module-1.4-observability/).
