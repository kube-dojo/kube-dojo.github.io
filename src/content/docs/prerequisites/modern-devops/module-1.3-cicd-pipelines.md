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

---

## What You'll Be Able to Do

- Apply the CNCF glossary stopping points: say which of continuous integration, continuous delivery, and continuous deployment has finished for a change, and which automatic path has not started.
- Apply checksum identity to one file: refuse a changed copy, store the original bytes, and promote those same bytes. Explain how the pinned Trivy target list differs from the pinned Cosign signing sentence. The exercise does not run either program and does not start a cluster.
- Distinguish GitHub Actions, GitLab CI, Jenkins, Tekton, and Argo Workflows by the run structure each pinned page states.
- Compare Recreate, RollingUpdate, and the Deployment canary sentence, including the exceptions those sentences name, and contrast that Pod replacement with OpenGitOps principle 3.
- Decide whether a tag or a digest is the identity to promote, using the Kubernetes images page, and show a gate that refuses promotion when the checksum changes.

## Why This Module Matters

**Hypothetical scenario:** A pipeline checks one file. A later job runs a file that was rebuilt under the same name. The gate has to compare an identity, not the reused name.

[Module 1.1: Infrastructure as Code](/prerequisites/modern-devops/module-1.1-infrastructure-as-code/) is the Infrastructure as Code lesson. [Module 1.2: GitOps](/prerequisites/modern-devops/module-1.2-gitops/) states the four OpenGitOps v1.0.0 principles: declarative, versioned and immutable, pulled automatically, and continuously reconciled. This module uses those names and does not repeat those lessons. It follows the identity of the artifact a later manifest can name.

The exercise is a local Bash rehearsal on GNU coreutils long options from the Debian bookworm pages linked in the exercise, and on Bash as the man7 page documents it. It does not install a CI product, push to a registry, or create a Deployment. A userland without those long options will not run the blocks as written.

## Three names

A tested artifact is the handoff. Continuous delivery and continuous deployment describe what happens after that handoff, and they stop in different places.

The [continuous integration](https://glossary.cncf.io/continuous-integration/index.md) glossary page defines CI as the practice of integrating code changes as regularly as possible, and calls CI a prerequisite for continuous delivery. The process it describes traditionally begins when code changes are committed to a source control system and ends with a tested artifact ready to be consumed by a CD system. It also says CI software automatically checks that code changes merge cleanly whenever a developer commits a change, and that CI allows teams to turn every code commit into either a concrete failure or a viable release candidate.

The [continuous delivery](https://glossary.cncf.io/continuous-delivery/index.md) glossary page describes a set of practices in which code changes are automatically deployed into an acceptance environment (or, in the case of continuous deployment, into production). It includes procedures to ensure that software is adequately tested before deployment and provides a way to rollback changes if deemed necessary. It calls CI the first step towards continuous delivery, because changes have to merge cleanly before being tested and deployed. It says CD strategies create a fully automated path to production that tests and deploys the software using various deployment strategies such as canary or blue-green releases. That page names those strategies. It does not define their traffic rules.

The [continuous deployment](https://glossary.cncf.io/continuous-deployment/index.md) glossary page says continuous deployment goes a step further than continuous delivery by deploying finished software directly to production. It says the CI process tests if the changes to a given application are valid, and the CD process automatically deploys the code changes through an organization's environments from test to production.

```text
commit
  |
  v
CI checks ---- tested artifact ---- name the bytes
                     |                    |
                     |                    +-- changed bytes: refuse
                     |
                     +-- a CD system can consume the tested artifact
```

The diagram is the glossary handoff plus the checksum gate in the exercise. It is not a vendor pipeline and it does not run a scanner or a signer.

**Pause and predict**: A merge produces a tested artifact. A person later copies a file onto a server by hand. Which glossary description has finished, and which automatic path has not started?

<details>
<summary>Where the hand copy sits</summary>

The continuous-integration page says the CI process ends with a tested artifact ready for a CD system. The hand copy is not the continuous-delivery page's automatic deployment into an acceptance environment, and it is not continuous deployment's direct deploy of finished software to production.

</details>

## Name the bytes before you promote them

The glossary hands a tested artifact to a CD system. A rebuilt file can reuse the artifact's name. The images page and the OCI descriptor are how this lesson names bytes so a later environment can verify them.

The [Kubernetes images page](https://kubernetes.io/docs/concepts/containers/images/) says tags let you identify different versions of the same series of images. It says digests are a unique identifier for a specific version of an image, digests are hashes of the image's content and are immutable, and tags can be moved to point to different images, but digests are fixed. It says that if you do not specify a tag, Kubernetes assumes you mean the tag `latest`. It also says you should avoid using the `:latest` tag when deploying containers in production, because it is harder to track which version of the image is running and more difficult to roll back properly, and that you should instead specify a meaningful tag or a digest.

The [OCI image descriptor](https://raw.githubusercontent.com/opencontainers/image-spec/v1.1.1/descriptor.md) for spec v1.1.1 is titled OCI Content Descriptors. It says an OCI image consists of several different components, and that a content descriptor describes the disposition of the targeted content. It says the `digest` property is required, and that retrieved content should be verified against this digest when consumed via untrusted sources.

**Lesson advice.** When a manifest names an image, follow the images page: do not rely on a tag that can move, and do not leave the tag off. Name a digest, or a tag you mean, and treat the digest as the identity you can verify.

### One file, in words

Suppose the file is `notes.txt` and the line is `alpha`. `sha256sum` prints a checksum, a space, a character for the input mode, and the name. Field 1 of that line is the checksum. Store the original bytes under that checksum. Change the line and checksum the file again. The gate in the exercise copies into the promoted directory when the checksums are equal, and refuses when they are not. Copy the stored original, then checksum the copy. This paragraph does not print a checksum value. The exercise repeats the same steps on `artifact.txt`, and you run them.

Scanning a target and signing an artifact are product sentences. They live in the snapshot below so a version change edits the table. The digest rule in this section does not depend on which of those products you name.

## Tool snapshot — as of 2026-12-09

**Snapshot as of 2026-12-09.** This changes fast; verify against the linked vendor docs before relying on specifics.

Each cell is a sentence from that project's own page, captured for this lesson. The rows are peers. Each cell is that project's own model.

| Project | Pinned page | What a run is, on that page |
| --- | --- | --- |
| GitHub Actions | [understand-github-actions.md](https://raw.githubusercontent.com/github/docs/1786ead80137c817211938e68b02e3cf23b848dd/content/actions/get-started/understand-github-actions.md) at commit `1786ead80137c817211938e68b02e3cf23b848dd` | You can create workflows that build and test every pull request to your repository, or deploy merged pull requests to production. Your workflow contains one or more jobs which can run in sequential order or in parallel. Each job will run inside its own virtual machine runner, or inside a container. |
| GitLab CI | [Get started with GitLab CI/CD](https://docs.gitlab.com/ci/), captured 2026-12-09 | CI/CD is a continuous method of software development, where you continuously build, test, deploy, and monitor iterative code changes. To use GitLab CI/CD, add a `.gitlab-ci.yml` file to the root of your project. Pipelines are made up of stages and jobs. Stages define the order of execution. Typical stages might be build, test, and deploy. Jobs specify the tasks to be performed in each stage. GitLab creates a pipeline each time it’s triggered, for example, by a commit, a merge request, on a schedule, or when you manually run one. A runner then executes the pipeline’s jobs. |
| Jenkins | [README](https://raw.githubusercontent.com/jenkinsci/jenkins/jenkins-2.594/README.md) at tag `jenkins-2.594` | Jenkins is commonly used for: Building projects; Running tests to detect bugs and other issues as soon as they are introduced; Static code analysis; Deployment. |
| Tekton Pipelines | [pipelines.md](https://raw.githubusercontent.com/tektoncd/pipeline/v1.19.0/docs/pipelines.md) at `v1.19.0` | A `Pipeline` is a collection of `Tasks` that you define and arrange in a specific order of execution as part of your continuous integration flow. Each `Task` in a `Pipeline` executes as a `Pod` on your Kubernetes cluster. Required fields on that page are `apiVersion`, `kind`, `metadata`, and `spec`. That `spec` must include `tasks`. The example `apiVersion` on that page is `tekton.dev/v1beta1`. |
| Argo Workflows | [README](https://raw.githubusercontent.com/argoproj/argo-workflows/v4.1.7/README.md) at `v4.1.7` | Argo Workflows is an open source container-native workflow engine for orchestrating parallel jobs on Kubernetes. Argo Workflows is implemented as a Kubernetes CRD (Custom Resource Definition). Define workflows where each step is a container. |
| Trivy | [README](https://raw.githubusercontent.com/aquasecurity/trivy/v0.77.0/README.md) at `v0.77.0` | Trivy is a security scanner. Targets on that page: container image, filesystem, git repository (remote), virtual machine image, and Kubernetes. Scanners on that page: OS packages and software dependencies in use (SBOM), known vulnerabilities (CVEs), IaC issues and misconfigurations, sensitive information and secrets, and software licenses. |
| Cosign | [README](https://raw.githubusercontent.com/sigstore/cosign/v3.1.6/README.md) at `v3.1.6` | The README opens with signing OCI containers and other artifacts using Sigstore. One listed capability is Container Signing, Verification and Storage in an OCI registry. |
| SLSA | [v1.2 index](https://raw.githubusercontent.com/slsa-framework/slsa/v1.2/docs/spec/v1.2/index.md) | SLSA is a specification for describing and incrementally improving supply chain security, organized into a series of levels that describe increasing security guarantees. Version 1.2 defines several SLSA levels and tracks, as well as recommended attestation formats, including provenance. |

**Lesson advice.** Match each project to the page that describes that project. A workflow of jobs and runners is the GitHub Actions introduction. The GitLab page, the Jenkins README, the Tekton pipelines document, and the Argo README each describe that project's own model.

The Trivy row lists targets and scanners. The parenthetical SBOM is that README's name for software dependencies in use, and the parenthetical CVEs is its name for known vulnerabilities. The Cosign row is signing, verification, and storage in a registry. Those two rows are different roles.

**Lesson advice.** Read the Cosign row as Container Signing, Verification and Storage in an OCI registry. Read the Trivy row as a scanner's targets and scanners. The OCI descriptor's digest is the identity you verify retrieved content against.

## What the Deployment page says about replacement

A pipeline can produce an artifact. A Deployment is one Kubernetes object that replaces Pods. That replacement is a different decision from which CI product built the artifact, and it is a different sentence from OpenGitOps principle 3.

The [Deployment page](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) says `.spec.strategy` specifies the strategy used to replace old Pods by new ones. It says `.spec.strategy.type` can be `Recreate` or `RollingUpdate`, and that `RollingUpdate` is the default.

For Recreate, that page says all existing Pods are killed before new ones are created when `.spec.strategy.type` is `Recreate`. The same page says this will only guarantee Pod termination previous to creation for upgrades. If you upgrade a Deployment, all Pods of the old revision will be terminated immediately, and successful removal is awaited before any Pod of the new revision is created. If you manually delete a Pod, the lifecycle is controlled by the ReplicaSet and the replacement will be created immediately, even if the old Pod is still Terminating. If you need an at-most guarantee, that page says you should consider a StatefulSet.

For RollingUpdate, that page says the Deployment updates Pods in a rolling update fashion, gradually scaling down the old ReplicaSets and scaling up the new one, when `.spec.strategy.type` is `RollingUpdate`. It says `maxUnavailable` and `maxSurge` are optional. The value cannot be 0 if the other is 0. The default of each is 25%. A percentage for `maxUnavailable` is rounded down. A percentage for `maxSurge` is rounded up.

**Pause and predict:** What does the Deployment page refuse when both `maxUnavailable` and `maxSurge` are 0?

<details>
<summary>Both surge values at zero</summary>

The page says the value cannot be 0 if the other is 0. A RollingUpdate with both fields at 0 is the case that sentence refuses.

</details>

On canary, that page says that if you want to roll out releases to a subset of users or servers using the Deployment, you can create multiple Deployments, one for each release, following the canary pattern described in managing resources. The same page names the tutorial Deploy a Release Using a Canary Deployment. This lesson quotes the Deployment page's canary sentence and the tutorial's name. It does not quote the tutorial, and it does not add a traffic percentage. The continuous-delivery glossary names blue-green releases and does not define them on the Deployment page.

On rollback, that page says that by default all of the Deployment's rollout history is kept so that you can roll back, and that you can change that by modifying the revision history limit. It says you can set `.spec.revisionHistoryLimit` to specify how many old ReplicaSets to retain, and that the default is 10. It says that explicitly setting this field to 0 will result in cleaning up all the history of your Deployment, thus that Deployment will not be able to roll back. It also says a revision is created when the Pod template changes, and that other updates, such as scaling the Deployment, do not create a revision. When you roll back to an earlier revision, only the Deployment's Pod template part is rolled back.

The [OpenGitOps principles v1.0.0](https://raw.githubusercontent.com/open-gitops/documents/v1.0.0/PRINCIPLES.md) say the desired state of a managed system must be declarative, versioned and immutable, pulled automatically, and continuously reconciled. Principle 3 says software agents automatically pull the desired state declarations from the source. [Module 1.2: GitOps](/prerequisites/modern-devops/module-1.2-gitops/) is where those four principles are taught as a set.

**Lesson advice.** A job that applies a change by calling the cluster API from outside the cluster is not principle 3. Principle 3 names agents that pull. The principles document does not define the word push. The Deployment strategies above are about how a Deployment replaces Pods. They are not a definition of principle 3.

## Patterns

Three patterns reuse the sentences above. They are applications of those pages, not a ranking of products.

**Handoff at a tested artifact.** The continuous-integration page ends CI with a tested artifact ready for a CD system, and calls CI a prerequisite for continuous delivery. The continuous-delivery page then deploys automatically into an acceptance environment, or, for continuous deployment, into production. The pattern is to keep that order: a tested artifact first, then the automatic path the glossary you mean actually describes.

**Promote the bytes you named.** The images page says tags can move and digests are fixed. The OCI descriptor requires `digest` and says retrieved content should be verified against it. The pattern is to promote the bytes whose checksum you stored, which is what the exercise rehearses on one file. A rebuilt file that reused the name is a different checksum.

**Replace Pods and pull desired state as two sentences.** Recreate and RollingUpdate are `.spec.strategy.type` values on the Deployment page. Principle 3 is agents that pull desired state. The pattern is to pick the strategy sentence for Pod replacement, and to keep principle 3 for the pull, rather than treating a strategy type as the definition of principle 3.

## Decision guide

The same sources, collected as decisions. A row is a sentence you can point to. It is not a score.

| Decision | The cited sentence |
| --- | --- |
| Recreate on an upgrade | All existing Pods are killed before new ones are created. The Deployment page says this guarantee is for upgrades. |
| Manual delete of one Pod | The ReplicaSet creates the replacement immediately, even if the old Pod is still Terminating. An at-most guarantee is the page's reason to consider a StatefulSet. |
| RollingUpdate | The default. The Deployment gradually scales the old ReplicaSet down and the new one up. `maxUnavailable` and `maxSurge` cannot both be 0. Each defaults to 25%. An unavailable percentage rounds down. A surge percentage rounds up. |
| Canary with more than one Deployment | Multiple Deployments, one for each release, for a subset of users or servers. This lesson does not add a traffic percentage. |
| Blue-green | The continuous-delivery glossary names blue-green releases. That glossary sentence does not define their traffic rules. |
| OpenGitOps principle 3 | Software agents automatically pull the desired state declarations from the source. |
| `revisionHistoryLimit` set to 0 | The Deployment's history is cleaned up and that Deployment will not be able to roll back. Scaling does not create a revision. A rollback restores the Pod template. |
| Omitted image tag | Kubernetes assumes the tag `latest`. The images page says to avoid `:latest` in production and to specify a meaningful tag or a digest. |
| A tag that a later push moves | Tags can be moved to point to different images. Digests are fixed. |

## Did You Know?

The [sha256sum(1)](https://manpages.debian.org/bookworm/coreutils/sha256sum.1.en.html) page on Debian bookworm says text mode is the default, and that on GNU systems there is no difference between binary mode and text mode. The exercise uses the default. It does not pass `--binary`.

## Common Mistakes

Each mistake is a sentence from a page already quoted, applied to a decision that fails.

**Rebuilding under the same name and promoting the new file.** `sha256sum` prints a checksum of the file it reads. After the line changes, the exercise's gate sees unequal checksums and does not copy that file. The stored original is the copy that still has the recorded checksum.

**Leaving the image tag off.** The images page says Kubernetes assumes `latest`, and that `:latest` makes the running version harder to track and harder to roll back. The page's alternative is a meaningful tag or a digest.

**Expecting Recreate's termination-before-creation guarantee to cover a hand delete.** The Deployment page limits that guarantee to upgrades. A manual delete is controlled by the ReplicaSet, and the replacement is created immediately even while the old Pod is Terminating.

**Setting `revisionHistoryLimit` to 0 and then expecting a rollback.** The Deployment page says that setting cleans up the history, and that Deployment will not be able to roll back. Another update that does not create a revision is scaling.

**Calling an outside apply principle 3.** Principle 3 names software agents that pull desired state from the source. The principles document does not define push. A Deployment strategy type is Pod replacement, which the advice above keeps separate.

**Reading the Cosign row as a test of application logic.** The row lists Container Signing, Verification and Storage in an OCI registry. The Trivy row lists targets and scanners, including known vulnerabilities. Neither row is the glossary's CI process, which ends with a tested artifact.

## Quiz

<details>
<summary>1. Every green commit is deployed straight to production, with no separate acceptance environment. Which glossary page calls that a step further, and which practice is still the prerequisite?</summary>

The continuous-deployment page says it goes a step further than continuous delivery by deploying finished software directly to production. The continuous-integration page calls CI a prerequisite for continuous delivery, and the continuous-delivery page calls CI the first step. The hand-copy pause earlier in the lesson is a different case: there the automatic path has not started.

</details>

<details>
<summary>2. A rebuild keeps the file name and changes the bytes. Which copy is safe to promote, and how does the Trivy row differ from the Cosign row?</summary>

Promote the stored original, the bytes whose checksum you recorded. The rebuilt file is a different checksum, so the exercise's gate does not copy it. The Trivy row lists scanner targets and what those scanners look for, including known vulnerabilities. The Cosign row lists Container Signing, Verification and Storage in an OCI registry. Those are a scanner and a signer, not the CI process that ends in a tested artifact.

</details>

<details>
<summary>3. Old Pods should stay available while new ones start, and a second Deployment should serve a subset of users. Which sentences apply, and why is that not principle 3?</summary>

RollingUpdate is the default and gradually scales the old ReplicaSet down and the new one up. The canary sentence on the Deployment page is multiple Deployments, one for each release. Principle 3 says software agents automatically pull the desired state declarations from the source. A strategy type does not define that pull. The principles document does not define push.

</details>

<details>
<summary>4. Match each behavior to GitHub Actions, GitLab CI, Jenkins, Tekton, or Argo Workflows.</summary>

Workflows of jobs, each job on a runner or in a container: GitHub Actions. A `.gitlab-ci.yml` file at the project root, with stages and jobs, typical stages build, test, and deploy: GitLab CI. Common uses listed as building projects, running tests, static code analysis, and deployment: Jenkins. Each Task in a Pipeline executes as a Pod, and the example apiVersion is tekton.dev/v1beta1: Tekton. Parallel jobs on Kubernetes, implemented as a CRD, each step a container: Argo Workflows. The rows are peers. Matching a row is not a ranking.

</details>

<details>
<summary>5. One manifest omits the image tag, one uses a tag that a later push moves, and one pins a digest. What does the images page say about each?</summary>

If you do not specify a tag, Kubernetes assumes the tag latest. Tags can be moved to point to different images. Digests are fixed. The same page says to avoid the latest tag in production because it is harder to track which version is running and more difficult to roll back, and to specify a meaningful tag or a digest.

</details>

## Hands-On Exercise

This exercise uses Bash, `mktemp`, `mkdir`, `sha256sum`, `cut`, `cp`, and `rm`. The file is a stand-in for an artifact. The checksum is the SHA256 checksum the sha256sum page prints. It is not an OCI image digest and it is not a signature.

**Lesson advice.** The sha256sum page prints a checksum of the file it reads. The Cosign row describes signing, verification, and storage in a registry. Do not call this checksum a Cosign signature.

The blocks use GNU long options from the Debian bookworm pages below. Run every block in the same shell. A new shell does not keep `LAB_DIR` or `digest`.

Command pages for every block below:

- [Bash man page](https://man7.org/linux/man-pages/man1/bash.1.html) for `cd`, `printf`, `test`, `case`, and command substitution.
- [mktemp(1)](https://manpages.debian.org/bookworm/coreutils/mktemp.1.en.html) on Debian bookworm, coreutils 9.1. `--directory` creates a directory. `--tmpdir=DIR` interprets the template relative to that directory.
- [mkdir(1)](https://manpages.debian.org/bookworm/coreutils/mkdir.1.en.html). `--parents` makes parent directories as needed.
- [sha256sum(1)](https://manpages.debian.org/bookworm/coreutils/sha256sum.1.en.html). It prints or checks SHA256 checksums. The default mode prints a line with the checksum, a space, a character indicating input mode, and the name. Text mode is the default. On GNU systems that page says there is no difference between binary mode and text mode.
- [cut(1)](https://manpages.debian.org/bookworm/coreutils/cut.1.en.html). `--delimiter` sets the field delimiter and `--fields` selects fields.
- [cp(1)](https://manpages.debian.org/bookworm/coreutils/cp.1.en.html) copies a source to a destination.
- [rm(1)](https://manpages.debian.org/bookworm/coreutils/rm.1.en.html). `--recursive` removes directories and their contents. `--force` is the force option on that page.

Each task states what to achieve. The concept hint names the idea. The approach hint names the steps without every flag. The command hint is the block to run. Open that third hint when you want the commands.

### Setup

Create a private directory under `/tmp`, enter it, and write one artifact line.

**If you see** an error from `mktemp`, the shell could not create a directory under `/tmp`. If a later block says `digest` is unset, run this setup again in the shell you will use for the tasks.

**Before you run it.** The block sets the template directory to `/tmp` and creates `store` and `promoted` inside the new directory. It writes one line into `artifact.txt`.

**What you should see and why.** The script prints the workspace path. That path is the directory `mktemp` created. Later blocks use it.

<details>
<summary>Concept hint for setup</summary>

A private directory keeps the rehearsal off any repository you already have open. `mktemp` creates it. The artifact is one line of text so the later checksum has a file to read.

</details>

<details>
<summary>Approach hint for setup</summary>

Ask `mktemp` for a directory under `/tmp`, change into it, create `store` and `promoted`, and write `login-service v1` into `artifact.txt`. Print the directory path.

</details>

<details>
<summary>Command hint for setup</summary>

```bash
LAB_DIR=$(mktemp --directory --tmpdir=/tmp)
cd "$LAB_DIR"
mkdir --parents store promoted
printf 'login-service v1\n' > artifact.txt
printf '%s\n' "$LAB_DIR"
```

</details>

### Task 1. Store the original bytes under the checksum

Record the checksum and store the original file under that checksum. Write the checksum into `promoted/current`.

**If you see** an empty checksum, `sha256sum` did not write `checksum.txt` or `cut` did not select a field.

**Before you run it.** `sha256sum` writes the default line. `cut` with a space delimiter and field 1 selects the checksum, which is the first field on that line.

**What you should see and why.** The script prints `stored digest` and then the checksum. The file under `store` is still the original bytes. The word digest here is the exercise's name for that checksum. It is not an OCI image digest.

<details>
<summary>Concept hint for storing bytes</summary>

The checksum names the bytes `sha256sum` just read. The store keeps those bytes where a later step can copy them even after the working file changes.

</details>

<details>
<summary>Approach hint for storing bytes</summary>

Checksum `artifact.txt`, take field 1, make `store` under that name, copy the original file there, and write the same checksum to `promoted/current`.

</details>

<details>
<summary>Command hint for storing bytes</summary>

```bash
sha256sum artifact.txt > checksum.txt
digest=$(cut --delimiter=' ' --fields=1 checksum.txt)
mkdir --parents "store/$digest"
cp artifact.txt "store/$digest/artifact.txt"
printf '%s\n' "$digest" > promoted/current
printf '%s\n' "stored digest"
printf '%s\n' "$digest"
```

</details>

### Task 2. Refuse a changed file

Change the working file. The promoted directory must not receive that changed file.

**Predict.** You are about to change one line. Will the new checksum equal `digest`, and which message should the gate print?

<details>
<summary>Checksum prediction</summary>

`sha256sum` reads the file you name. The line changed, so the new field 1 is not `digest`. The unequal branch prints `promotion refused` and does not copy.

</details>

**If you see** the word `promoted` instead of `promotion refused`, the checksum did not change. Rewrite the file before you checksum it again. If `digest` is empty, run Setup and Task 1 again in this same shell. An empty `digest` can make the comparison fail and print `promotion refused` for the wrong reason.

**Before you run it.** The block rewrites `artifact.txt` and checksums it again. The `if` compares the two checksums. They differ, so the branch that copies the changed file does not run.

**What you should see and why.** The script prints `promotion refused`. `promoted/artifact.txt` is still absent. The stored original is untouched. Refusing the copy is the gate: unequal checksums are not a promotion.

<details>
<summary>Concept hint for the gate</summary>

A promotion copies bytes whose checksum matches the one you stored. A changed file is a different read for `sha256sum`.

</details>

<details>
<summary>Approach hint for the gate</summary>

Rewrite `artifact.txt` to `login-service v2`, checksum it to a second file, take field 1, and compare it with `digest`. Print `promotion refused` in the unequal branch. Do not copy in that branch.

</details>

<details>
<summary>Command hint for the gate</summary>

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

</details>

### Task 3. Promote the stored bytes

Copy the stored original into the promoted directory and check that the copy's checksum is `digest`.

**If you see** `test` fail, the promoted copy's checksum is not the stored checksum. Copy from `store/$digest/artifact.txt`, not from the changed `artifact.txt`.

**Before you run it.** The stored file is the original line. The working `artifact.txt` is the changed line from Task 2. The promotion copies the stored file.

**What you should see and why.** The script prints `promoted stored bytes`. The promoted file matches the stored file. The check is the checksum, not the file name.

<details>
<summary>Concept hint for promotion</summary>

The second directory should receive the bytes you stored, which are the bytes `digest` names.

</details>

<details>
<summary>Approach hint for promotion</summary>

Copy `store/$digest/artifact.txt` to `promoted/artifact.txt`, checksum that copy, test it against `digest`, and write `digest` to `promoted/current` again.

</details>

<details>
<summary>Command hint for promotion</summary>

```bash
cp "store/$digest/artifact.txt" promoted/artifact.txt
sha256sum promoted/artifact.txt > promoted.txt
same=$(cut --delimiter=' ' --fields=1 promoted.txt)
test "$same" = "$digest"
printf '%s\n' "$digest" > promoted/current
printf '%s\n' "promoted stored bytes"
```

</details>

### Task 4. Restore the promoted bytes

Overwrite the promoted file with the changed line, show that its checksum is not `digest`, then copy the stored bytes back and check them.

**If you see** `test` fail on the restored checksum, the copy did not come from `store/$digest/artifact.txt`.

**Before you run it.** Task 3 left the original bytes in `promoted/artifact.txt`. This task breaks that file on purpose, detects the mismatch, and restores both the bytes and the pointer.

**What you should see and why.** The script prints `bytes restored`. The promoted file matches the stored file again. Writing the pointer without copying the stored bytes would have left the changed line in place.

<details>
<summary>Concept hint for restore</summary>

A pointer file that holds a checksum does not contain the artifact bytes. Restoring the identity means copying the stored bytes back and checking the checksum.

</details>

<details>
<summary>Approach hint for restore</summary>

Write `login-service v2` over `promoted/artifact.txt`, checksum it, and test that the result differs from `digest`. Copy the stored file back, checksum it, test equality, and write `digest` to `promoted/current`.

</details>

<details>
<summary>Command hint for restore</summary>

```bash
printf 'login-service v2\n' > promoted/artifact.txt
sha256sum promoted/artifact.txt > broken.txt
broken=$(cut --delimiter=' ' --fields=1 broken.txt)
test "$broken" != "$digest"
cp "store/$digest/artifact.txt" promoted/artifact.txt
sha256sum promoted/artifact.txt > restored.txt
again=$(cut --delimiter=' ' --fields=1 restored.txt)
test "$again" = "$digest"
printf '%s\n' "$digest" > promoted/current
printf '%s\n' "bytes restored"
```

</details>

### Stretch. What the cleanup refuses

This stretch uses the cleanup rule before you run it. Suppose `LAB_DIR` were `/var/tmp/lab` instead of a directory under `/tmp`. What would the cleanup block print, and would `rm` run?

<details>
<summary>Why cleanup refuses some paths</summary>

The `case` branch that runs `rm` is `/tmp/*`. A path outside that pattern prints `refusing cleanup` and does not run `rm`. The workspace you created is under `/tmp`, so the real cleanup takes the other branch.

</details>

### Cleanup

Leave the workspace and remove it when the path is under `/tmp`.

**If you see** `refusing cleanup`, the workspace path did not match `/tmp/*`. The block does not remove it. Check `LAB_DIR` in this same shell.

**Before you run it.** The block changes to `/` first, so `rm` is not asked to delete the directory you are standing in.

**What you should see and why.** The script prints `workspace removed`. The directory `mktemp` created is gone.

<details>
<summary>Concept hint for cleanup</summary>

The rehearsal directory was private and temporary. Removing it is safe when you still know it is the directory under `/tmp` that `mktemp` created.

</details>

<details>
<summary>Approach hint for cleanup</summary>

Change to `/`. If `LAB_DIR` matches `/tmp/*`, remove it with `rm` and print `workspace removed`. Otherwise print `refusing cleanup`.

</details>

<details>
<summary>Command hint for cleanup</summary>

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

</details>

### Transfer

This practises the outcome on a moved tag versus a digest. The exercise stored bytes under a checksum. A second environment that verifies an image digest cannot see this directory.

Which name on the images page stays fixed when a later environment has to verify the bytes, and which file in this exercise is the stand-in for those bytes? What is that checksum not?

<details>
<summary>Digest, stand-in, and what the checksum is not</summary>

**Lesson advice.** `sha256sum` prints a checksum of the file it reads. The stored checksum still names the original bytes after the working file changes. Use the stored file when the promoted copy must match that checksum.

The images page says digests are fixed and tags can be moved. The name that stays fixed is the digest. `store/$digest/artifact.txt` is the stand-in for the bytes that checksum names. The checksum is not an OCI image digest and it is not a Cosign signature. A tag that moves would not give the second environment this check. The exercise never created an image or a signature.

</details>

### Success criteria

- [ ] You can point to the glossary sentence that ends CI at a tested artifact, the sentence that deploys automatically into an acceptance environment, and the sentence that deploys finished software directly to production.
- [ ] You can say what the images page says a movable tag can do, what a digest does not do, and what Kubernetes assumes when the tag is omitted.
- [ ] You can name the Trivy target list and scanner list this lesson quotes, and the Cosign capability it quotes, without claiming this exercise ran either tool.
- [ ] You can match GitHub Actions to jobs on runners, GitLab CI to stages in `.gitlab-ci.yml`, Jenkins to its use list, Tekton to a Task that executes as a Pod, and Argo Workflows to a container step.
- [ ] You can say what Recreate guarantees for an upgrade, what a manual Pod delete does instead, what RollingUpdate changes gradually, and why none of those sentences is OpenGitOps principle 3.
- [ ] The exercise printed `stored digest`, then `promotion refused`, then `promoted stored bytes`, then `bytes restored`, then `workspace removed`.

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
