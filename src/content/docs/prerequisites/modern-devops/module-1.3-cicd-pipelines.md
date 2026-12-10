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

- Apply the three stopping points: say which of continuous integration, continuous delivery, and continuous deployment has finished for a change, and which automatic path has not started.
- Apply checksum identity to one file: refuse a changed copy, store the original bytes, and promote those same bytes. Explain how Trivy's targets and findings differ from Cosign's signing and verification. Do not run either program, and do not start a cluster.
- Distinguish GitHub Actions, GitLab CI, Tekton, and Argo Workflows by the shape of a run: jobs that have no dependencies by default and run in parallel, and a job with a dependency waits for that job to complete; stages that define the order of execution, from a file at the project root; a Task that runs as a Pod; and a container step in a custom resource. State the uses Jenkins lists: building, tests, static analysis, and deployment.
- Compare Recreate and RollingUpdate, including a canary split across Deployments, Recreate's manual-delete exception, and a revision history limit of 0, and contrast that Pod replacement with OpenGitOps principle 3.
- Decide whether a tag or a digest is the identity to promote, and show a gate that refuses promotion when the checksum changes.

## Why This Module Matters

**Hypothetical scenario:** A pipeline checks one file. A later job runs a file that was rebuilt under the same name. The gate has to compare an identity, not the reused name.

Continuous integration can finish and still leave you with a file whose name lies. [Module 1.1: Infrastructure as Code](/prerequisites/modern-devops/module-1.1-infrastructure-as-code/) is where a declarative definition lives. [Module 1.2: GitOps](/prerequisites/modern-devops/module-1.2-gitops/) is where the OpenGitOps principles are taught. The contrast below is principle 3: agents pull desired state. It is not a retelling of that module. The exercise then rehearses the identity check on one local file, with Bash and the GNU long options named in the exercise. It does not install a CI product, push to a registry, or create a Deployment. A userland without those long options will not run the blocks as written.

## Three names

A tested artifact is the handoff. Continuous delivery and continuous deployment describe what happens after that handoff, and they stop in different places. You need the stopping point before you can decide whether a change is ready for an environment.

Continuous integration is the practice of integrating code changes as regularly as possible, and it is a prerequisite for continuous delivery ([continuous integration](https://glossary.cncf.io/continuous-integration/index.md)). The process traditionally begins when code changes are committed to a source control system and ends with a tested artifact ready to be consumed by a CD system. CI software automatically checks that code changes merge cleanly whenever a developer commits a change. CI allows teams to turn every code commit into either a concrete failure or a viable release candidate. The cost of stopping there is that production has not moved. The gain is that a commit which fails the check is a concrete failure, not the artifact a later system deploys.

Continuous delivery automates deployment to an acceptance environment. Its practices include testing before deployment and a way to roll back when needed. Continuous integration comes first so that changes merge cleanly before testing and deployment. [CNCF continuous delivery](https://glossary.cncf.io/continuous-delivery/index.md)

Continuous deployment automates the release of finished software into production. A change that passes the pipeline's checks proceeds through the organization's environments from test to production on the automated path. [CNCF continuous deployment](https://glossary.cncf.io/continuous-deployment/index.md)

```text
commit --> CI checks --> tested artifact --> a CD system can consume it
```

Continuous integration ends with a tested artifact ready for a CD system. In the file exercise below, Task 2 adds a comparison before copying a candidate file.

**Pause and predict**: A merge produces a tested artifact. A person later copies a file onto a server by hand. Which stopping point has finished, and which automatic path has not started?

<details>
<summary>Which stopping point the hand copy reaches</summary>

Continuous integration has finished because the merge produced a tested artifact. The hand copy is manual even if the destination server is in production. In this scenario neither automated deployment path has started.

</details>

## Name the bytes before you promote them

Continuous integration hands a tested artifact to a CD system. In the opening scenario the rebuild reuses the filename. What value could the later job compare with a value recorded when CI tested the artifact?

Tags identify different versions of the same series of images, and digests are a unique identifier for a specific version ([Kubernetes images](https://kubernetes.io/docs/concepts/containers/images/)). A digest is a hash of the image's content and is immutable. A tag can be moved to point at a different image. A digest stays fixed. If you do not specify a tag, Kubernetes assumes the tag `latest`. Avoid `:latest` when deploying containers in production: it is harder to track which version of the image is running and more difficult to roll back properly. Specify a meaningful tag or a digest instead. A meaningful tag is readable and can still be moved later. A digest stays on the bytes. When a later environment has to prove it is running the bytes you promoted, the digest is the identity that still matches. Leaving the tag off selects `latest`, which makes rollback harder.

An OCI image consists of several different components, and a content descriptor describes the disposition of the targeted content ([OCI Content Descriptors](https://raw.githubusercontent.com/opencontainers/image-spec/v1.1.1/descriptor.md), spec v1.1.1). The `digest` property is required. Retrieved content should be verified against this digest when consumed via untrusted sources. That is a check on bytes you received, not a claim that the image is free of bugs.

**Lesson advice.** When a manifest names an image, do not rely on a tag that can move, and do not leave the tag off. Name a digest, or a tag you mean. The digest stays fixed, so it is the identity to promote when the bytes must not change.

### One file, in words

`sha256sum` computes a SHA-256 checksum for each file it reads. Its default output starts with the checksum, then a space, an input-mode character and the filename. [Debian sha256sum manual](https://manpages.debian.org/bookworm/coreutils/sha256sum.1.en.html)

In the exercise, record the checksum of `artifact.txt` with the line `login-service v1`. Task 2 writes `login-service v2` to the working file, computes its checksum and compares it with the recorded value. The copy runs only if the recorded value is present and the two values match. A mismatch takes the refusal branch.

```mermaid
flowchart LR
  file[File] --> sum[sha256sum checksum]
  sum --> gate{Same checksum?}
  gate -- No --> halt[checksum mismatch]
  gate -- Yes --> onward["cp copy files"]
```

In Task 2, the Yes edge runs `cp` and the No edge prints `promotion refused`.

The dated snapshot shows what the scanner reports about a target and what the signer verifies about signed content.

## Tool snapshot — as of 2026-12-09

**Snapshot as of 2026-12-09.** This changes fast; verify against the linked vendor docs before relying on specifics.

Two tables follow. The first is CI and workflow products and the shape of a run, or, for Jenkins, the uses it lists. The second is a scanner and a signer. A custom resource definition (CRD) is the Kubernetes extension Argo Workflows is implemented as. Infrastructure as Code (IaC) is the name of Module 1.1; Trivy uses IaC for misconfigurations among the things a scanner can find. SBOM and CVE are Trivy's labels for software dependencies in use and for known vulnerabilities.

Jenkins, at tag `jenkins-2.594`, automates a development workflow ([Jenkins README](https://raw.githubusercontent.com/jenkinsci/jenkins/jenkins-2.594/README.md)). Common uses are building projects, running tests to detect bugs and other issues as soon as they are introduced, static code analysis, and deployment.

| Project | Source | Arrangement or listed uses |
| --- | --- | --- |
| GitHub Actions | [understand-github-actions.md](https://raw.githubusercontent.com/github/docs/1786ead80137c817211938e68b02e3cf23b848dd/content/actions/get-started/understand-github-actions.md) at commit `1786ead80137c817211938e68b02e3cf23b848dd` | You can configure a job's dependencies with other jobs; by default, jobs have no dependencies and run in parallel. When a job takes a dependency on another job, it waits for the dependent job to complete before running. |
| GitLab CI | [Get started with GitLab CI/CD](https://docs.gitlab.com/ci/), captured 2026-12-09 | To use GitLab CI/CD, add a `.gitlab-ci.yml` file to the root of your project. Pipelines are made up of stages and jobs. Stages define the order of execution. Typical stages might be build, test, and deploy. Jobs specify the tasks to be performed in each stage. |
| Jenkins | [README](https://raw.githubusercontent.com/jenkinsci/jenkins/jenkins-2.594/README.md) at tag `jenkins-2.594` | Automate a development workflow. Common uses: building projects, running tests to detect bugs and other issues as soon as they are introduced, static code analysis, and deployment. |
| Tekton Pipelines | [pipelines.md](https://raw.githubusercontent.com/tektoncd/pipeline/v1.19.0/docs/pipelines.md) at `v1.19.0` | Each `Task` in a `Pipeline` executes as a `Pod` on your Kubernetes cluster. Required fields are `apiVersion`, `kind`, `metadata`, and `spec`. That `spec` must include `tasks`. The example `apiVersion` is `tekton.dev/v1beta1`. |
| Argo Workflows | [README](https://raw.githubusercontent.com/argoproj/argo-workflows/v4.1.7/README.md) at `v4.1.7` | Argo Workflows is implemented as a Kubernetes CRD (Custom Resource Definition). Define workflows where each step is a container. |

### Jobs and stages

GitLab stages define the order of execution. Typical stages might be build, test, and deploy. Jobs specify the tasks to be performed in each stage. GitHub Actions jobs have no dependencies by default and run in parallel. When a GitHub Actions job takes a dependency on another job, it waits for the dependent job to complete before running.

```mermaid
flowchart LR
  subgraph buildStage [Build]
    buildJob[Job]
  end
  subgraph testStage [Test]
    testJobA[Job]
    testJobB[Job]
  end
  subgraph deployStage [Deploy]
    deployJob[Job]
  end
  buildJob --> testJobA
  buildJob --> testJobB
  testJobA --> deployJob
  testJobB --> deployJob
```

**Lesson advice.** Recognize GitHub Actions by this rule: You can configure a job's dependencies with other jobs; by default, jobs have no dependencies and run in parallel. When a job takes a dependency on another job, it waits for the dependent job to complete before running. Recognize GitLab CI by a `.gitlab-ci.yml` file at the root of the project, a pipeline made up of stages and jobs, and stages that define the order of execution. Recognize Tekton by each Task in a Pipeline that executes as a Pod on your Kubernetes cluster. Recognize Argo Workflows by a Kubernetes custom resource whose steps are containers. Where a job runs does not separate GitHub Actions from GitLab CI. A GitHub Actions job runs inside its own virtual machine runner, or inside a container. GitLab runners can run on physical machines or virtual instances, and a GitLab runner can run the job locally or in the container.

### Scanning and signing

| Project | Source | Listed capabilities |
| --- | --- | --- |
| Trivy | [README](https://raw.githubusercontent.com/aquasecurity/trivy/v0.77.0/README.md) at `v0.77.0` | Trivy is a security scanner. Targets: container image, filesystem, git repository (remote), virtual machine image, and Kubernetes. Findings it lists: OS packages and software dependencies in use (SBOM), known vulnerabilities (CVEs), IaC issues and misconfigurations, sensitive information and secrets, and software licenses. |
| Cosign | [README](https://raw.githubusercontent.com/sigstore/cosign/v3.1.6/README.md) at `v3.1.6` | Cosign signs OCI containers and other artifacts using Sigstore. One listed capability is Container Signing, Verification and Storage in an OCI registry. |

For OCI content, compare the digest computed from retrieved bytes with the descriptor's digest. Trivy reports findings such as known vulnerabilities on a scan target. Cosign can verify a signature that binds an image digest. The exercise below compares two local SHA-256 values produced by `sha256sum`.

**Lesson advice.** Verify retrieved OCI content against its descriptor's digest. Use Trivy when you need findings such as known vulnerabilities or misconfigurations. Use Cosign to verify a signature that binds an image digest.

## How a Deployment replaces Pods

A pipeline can produce an artifact. The replacement strategy decides which Pods run during an update. Software agents automatically pull the desired state declarations from the source.

`.spec.strategy` specifies the strategy used to replace old Pods by new ones ([Deployment](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)). `.spec.strategy.type` can be `Recreate` or `RollingUpdate`. `RollingUpdate` is the default.

When `.spec.strategy.type` is `Recreate`, all existing Pods are killed before new ones are created. On an upgrade, all Pods of the old revision are terminated immediately, and successful removal is awaited before any Pod of the new revision is created. During that upgrade the old Pods are gone before the new ones exist, so the workload has a gap. That guarantee is for upgrades. If you manually delete a Pod, the lifecycle is controlled by the ReplicaSet and the replacement is created immediately, even if the old Pod is still Terminating. A hand delete can therefore show a new Pod while the old one is still terminating. The Deployment documentation names a StatefulSet for an "at most" guarantee for Pods.

**Lesson advice.** Choose Recreate when an upgrade must not run old and new Pods together, and accept the gap. Do not expect the same gap when a person deletes one Pod.

When `.spec.strategy.type` is `RollingUpdate`, the Deployment updates Pods in a rolling update fashion, gradually scaling down the old ReplicaSets and scaling up the new one. Old and new revisions exist together during the update. `maxUnavailable` and `maxSurge` are optional and bound that overlap. `maxUnavailable` is the maximum number of Pods that can be unavailable during the update. `maxSurge` is the maximum number of Pods that can be created over the desired number of Pods. With `maxUnavailable` at 30%, the old ReplicaSet scales down to 70% of desired Pods immediately, so availability stays at least at that 70%. With `maxSurge` at 30%, the new ReplicaSet scales up so the total of old and new Pods does not exceed 130% of desired Pods. A percentage for `maxUnavailable` is rounded down. A percentage for `maxSurge` is rounded up. The default of each field is 25%.

Both fields at 0 close both openings. With `maxUnavailable` at 0, no Pod may be unavailable, so the old ReplicaSet cannot shrink to make room. With `maxSurge` at 0, the new ReplicaSet cannot grow above the desired count, so it cannot start a Pod first. The `maxUnavailable` value cannot be 0 if `maxSurge` is 0, and the `maxSurge` value cannot be 0 if `maxUnavailable` is 0. A rolling update needs one of those two openings.

**Lesson advice.** Choose RollingUpdate when the workload should keep serving on the old Pods while new ones start, and spend the unavailable budget or the surge budget to make the overlap possible.

**Pause and predict:** A team wants new Pods to be running before any old Pod is removed. Which of `maxUnavailable` and `maxSurge` has to be above 0 to open that path, and which strategy type removes every old Pod before it creates a new one?

<details>
<summary>Which opening starts the new Pods first</summary>

`maxSurge` above 0 lets the new ReplicaSet create Pods over the desired count, so new Pods can exist before old ones are removed. `maxUnavailable` above 0 is the other opening: old Pods may become unavailable first, which removes capacity before the new Pods exist. Recreate kills all existing Pods before creating new ones on an upgrade. RollingUpdate is the type that can overlap the two revisions.

</details>

A canary rollout to a subset of users or servers is multiple Deployments, one for each release, which is the pattern the Deployment documentation describes.

By default, all of the Deployment's rollout history is kept so that you can roll back. You change that by modifying the revision history limit. `.spec.revisionHistoryLimit` is how many old ReplicaSets to retain. The default is 10. Setting the field to 0 cleans up the history of the Deployment, and that Deployment will not be able to roll back. Cleanup starts after the Deployment reaches a complete state. A rollout still creates a new ReplicaSet before Kubernetes removes the old one. A Deployment that never reaches a complete state can retain more ReplicaSets than the limit. A revision is created when the Pod template changes. Other updates, such as scaling the Deployment, do not create a revision. When you roll back to an earlier revision, the Pod template part is what is rolled back.

**Lesson advice.** Set the limit to 0 when you accept that you cannot roll the Pod template back. Leave the default when you still want that history.

The desired state of a managed system must be declarative, versioned and immutable, pulled automatically, and continuously reconciled. Principle 3 says that software agents automatically retrieve desired-state declarations from the source. [OpenGitOps principles v1.0.0](https://raw.githubusercontent.com/open-gitops/documents/v1.0.0/PRINCIPLES.md)

[Module 1.2: GitOps](/prerequisites/modern-devops/module-1.2-gitops/) teaches the principles as a set. Suppose a release job receives a manifest from someone and sends it to the cluster API. In a second setup, a software agent automatically reads the declaration from the source of truth and then applies it through the API. In the second setup the agent's read illustrates principle 3. Applying the declaration is a subsequent action.

**Lesson advice.** To assess principle 3, identify the software agent and the source it automatically reads. Use the Deployment strategy to explain how the new Pods replace the old Pods after a declaration is applied.

## Patterns

**Handoff at a tested artifact.** Continuous integration ends with a tested artifact and is a prerequisite for continuous delivery. Continuous delivery automates deployment to acceptance, and continuous deployment automates release to production.

**Lesson advice.** For a team that wants a person to decide what ships, put a manual approval before production. Decide where to rehearse rollback as part of the pipeline design.

**Lesson advice.** Promote an image by digest when a later environment must verify the image it receives. A tag can move to a different image, and an omitted tag selects `latest`, which is harder to track and roll back.

**Lesson advice.** Choose Recreate when an upgrade must keep revisions from running together and can tolerate the gap between them. Choose RollingUpdate when old Pods should keep serving while new Pods start. Use `maxUnavailable` and `maxSurge` to control the replacement. For principle 3, ask which software agent automatically reads the desired-state declaration from its source.

## Decision guide

| Decision | What you accept |
| --- | --- |
| Recreate on an upgrade | Old Pods are killed before new ones are created. The workload has a gap during the upgrade. The guarantee is for upgrades, not for a later hand delete. |
| Manual delete of one Pod | The ReplicaSet creates the replacement immediately, even while the old Pod is Terminating. You do not get the upgrade gap. An "at most" guarantee for Pods is the case where the Deployment documentation names a StatefulSet. |
| RollingUpdate with room to move | The default. Old and new revisions overlap. `maxUnavailable` lets Pods be unavailable. `maxSurge` lets Pods exist above the desired count. A percentage unavailable rounds down. A percentage surge rounds up. Each defaults to 25%. |
| Both `maxUnavailable` and `maxSurge` at 0 | Refused. The old set cannot shrink, and the new set cannot grow above the desired count, so neither opening a rolling update uses is available. |
| Canary across Deployments | One Deployment per release, with the canary serving a subset of users or servers. |
| OpenGitOps principle 3 | A software agent automatically pulls the desired-state declaration from its source. |
| `revisionHistoryLimit` set to 0 | History is cleaned up after the Deployment is complete, and that Deployment cannot roll back. A rollout still creates a new ReplicaSet before the old one is removed. Scaling does not create a revision. A rollback restores the Pod template. |
| Omitted image tag | Kubernetes assumes `latest`. Tracking and rollback get harder. The alternative is a meaningful tag or a digest. |
| A tag that a later push moves | The name can point at different bytes. A digest stays fixed. The digest is the identity that still matches when the bytes must not change. |

## Did You Know?

On the GNU userland used in this exercise, `sha256sum` defaults to text mode and binary mode gives the same checksum. [Debian sha256sum manual](https://manpages.debian.org/bookworm/coreutils/sha256sum.1.en.html)

## Common Mistakes

**Promoting the rebuilt file because the name matched.** In Task 2, the rebuilt file's checksum is compared with the value saved in Task 1. When the values differ, the branch that copies the working file is skipped.

**Lesson advice.** Compute the checksum of the file you intend to copy.

**Leaving the image tag off.** Kubernetes assumes `latest`. That tag makes the running version harder to track and harder to roll back.

**Lesson advice.** Name a digest, or a tag you mean, before the manifest ships.

**Expecting Recreate's gap on a hand delete.** The termination-before-creation behavior is for upgrades. A manual delete is controlled by the ReplicaSet, and the replacement is created immediately even while the old Pod is Terminating. You can have two Pods when you wanted at most one. The Deployment documentation names a StatefulSet for an "at most" guarantee for Pods.

**Setting `revisionHistoryLimit` to 0 and then expecting a rollback.** The history is cleaned up, and that Deployment will not be able to roll back. Cleanup waits until the Deployment is complete, but the result you accepted is still no rollback of the Pod template. Scaling does not create a revision you could return to either.

**Inferring a pull from an API call.** A job that receives a manifest from someone and submits it to the API has applied a supplied declaration.

**Lesson advice.** Check where the manifest came from. To identify the pull in principle 3, look for a software agent's automatic read from the desired-state source.

**Using a scan result for a file comparison.** This exercise compares the candidate file's SHA-256 with the value recorded when the original was stored.

**Lesson advice.** Read Trivy's report for the findings on its target. Use Cosign verification to check a signed image digest.

## Quiz

<details>
<summary>1. Every green commit is deployed automatically to production. Which stopping point is a step further, and which practice is still the prerequisite?</summary>

Continuous deployment automatically releases finished software to production. Continuous integration is the prerequisite, because changes have to merge cleanly before they are tested and deployed.

</details>

<details>
<summary>2. A rebuild keeps the filename and changes the bytes. What value does the file gate compare? What does each of Trivy and Cosign check in the tool snapshot?</summary>

The gate compares the candidate file's SHA-256 with the recorded checksum and refuses the copy if they differ. Trivy reports findings on the scan target, such as known vulnerabilities and misconfigurations. Cosign checks a signature that binds an image digest.

</details>

<details>
<summary>3. Old Pods should keep serving while new ones start, a second Deployment should serve a subset of users, and a colleague sets both maxUnavailable and maxSurge to 0. What applies, why does that pair fail, and why is this not principle 3?</summary>

RollingUpdate overlaps revisions by scaling the old ReplicaSet down and the new one up, which is how old Pods can keep serving. A canary here is multiple Deployments, one for each release, for a subset of users or servers. `maxUnavailable` at 0 means no Pod may be unavailable, so the old set cannot shrink. `maxSurge` at 0 means no Pod may be created above the desired count, so the new set cannot grow first. Each of those values cannot be 0 when the other is 0, so the pair closes both openings a rolling update uses. Principle 3 is software agents automatically pulling desired state from the source. A strategy type does not pull.

</details>

<details>
<summary>4. Match each run shape, and place the remaining use list. First: jobs that have no dependencies by default and run in parallel, and a job with a dependency waits for that job to complete. Second: stages and jobs from a file at the project root. Third: a Pipeline of Tasks, each Task running as a Pod. Fourth: a custom resource whose steps are containers. Fifth: building projects, running tests, static code analysis, and deployment.</summary>

First, GitHub Actions, because jobs have no dependencies by default and run in parallel, and a job with a dependency waits for that job to complete. Second, GitLab CI, because the run is stages and jobs from a file at the project root, and stages define the order of execution. Third, Tekton, because each Task in a Pipeline runs as a Pod. Fourth, Argo Workflows, because each step is a container in a custom resource. Fifth, Jenkins: those are the uses it lists, which are building, tests, static analysis, and deployment.

</details>

<details>
<summary>5. One manifest omits the image tag. Another pins a tag you mean, and you still need the bytes to stay put if that tag is moved later. What does Kubernetes assume in the first case, and which identity do you promote in the second?</summary>

If you do not specify a tag, Kubernetes assumes `latest`, which is harder to track and harder to roll back. A tag you mean is readable and can still be moved onto different bytes. The digest is the identity that stays fixed when the bytes must not change.

</details>

<details>
<summary>6. An upgrade used Recreate. Later someone deletes one Pod by hand. Separately, revisionHistoryLimit is 0. What happens in each case?</summary>

On the upgrade, old Pods are terminated and removed before any new Pod of the new revision is created. The hand delete does not keep that gap: the ReplicaSet creates the replacement immediately, even while the old Pod is Terminating. The Deployment documentation names a StatefulSet for an "at most" guarantee for Pods. Setting `revisionHistoryLimit` to 0 cleans up the history after the Deployment is complete, and that Deployment will not be able to roll back. A rollout still creates a new ReplicaSet before the old one is removed. Scaling would not have created a revision anyway.

</details>

## Hands-On Exercise

You are the gate for one file named `artifact.txt`. A later step may rebuild that file under the same name. Store the original bytes, refuse the rebuild, promote the stored bytes, and put them back if the promoted copy is overwritten. The file is a stand-in for an artifact. The checksum is the SHA256 checksum `sha256sum` prints. It is not an OCI image digest and it is not a signature.

**Lesson advice.** `sha256sum` prints a SHA256 checksum of the file it reads. Cosign signs an artifact and can store and check that signature in a registry. A checksum from `sha256sum` is not that signature. Do not call the checksum a Cosign signature.

### Shell and tools

Use Bash and GNU coreutils for the options documented below. Run every block in the shell where you ran Setup so the later blocks can use that shell's `LAB_DIR` and `digest`.

Commands for every block below:

- [bash(1)](https://man7.org/linux/man-pages/man1/bash.1.html) documents `cd`, `printf`, `test`, `if`, `false`, conditional expressions, command substitution, `&&` and output redirection with `>`. `false` returns a nonzero status.
- [mktemp(1)](https://manpages.debian.org/bookworm/coreutils/mktemp.1.en.html) on Debian bookworm, coreutils 9.1. `--directory` creates a directory. `--tmpdir=DIR` interprets the template relative to that directory.
- [mkdir(1)](https://manpages.debian.org/bookworm/coreutils/mkdir.1.en.html). `--parents` makes parent directories as needed.
- [sha256sum(1)](https://manpages.debian.org/bookworm/coreutils/sha256sum.1.en.html). It prints or checks SHA256 checksums. The default mode prints a line with the checksum, a space, a character indicating input mode, and the name. Text mode is the default. On GNU systems there is no difference between binary mode and text mode.
- [cut(1)](https://manpages.debian.org/bookworm/coreutils/cut.1.en.html). `--delimiter` sets the field delimiter and `--fields` selects fields.
- [cp(1)](https://manpages.debian.org/bookworm/coreutils/cp.1.en.html) copies a source to a destination.
- [rm(1)](https://manpages.debian.org/bookworm/coreutils/rm.1.en.html). `--recursive` removes directories and their contents.

Try the concept and approach hints before opening the command hint. Run the blocks in order and resolve any error before moving to the next task.

### Setup

Create a private directory under `/tmp`, enter it, and write one artifact line.

**If setup fails**, read the error and check that `/tmp` exists and is writable before retrying. Before Task 2, check that `LAB_DIR` names the current workspace and that `digest` is nonempty. If the workspace is missing or you opened a new shell, start with Setup and then run Task 1. If only `digest` is missing after you have changed the working file, start a fresh workspace to record the original bytes again.

**Before you run it.** Start in a Bash session you can use for the entire exercise.

<details>
<summary>Concept hint for setup</summary>

A private directory keeps the rehearsal off any repository you already have open. `mktemp` creates it. The artifact is one line of text so the later checksum has a file to read.

</details>

<details>
<summary>Approach hint for setup</summary>

Ask `mktemp` for a new `md13-ci.` directory under `/tmp`, change into it, clear any old `digest`, create `store` and `promoted`, and write `login-service v1` into `artifact.txt`. Print the directory path when these steps succeed.

</details>

<details>
<summary>Command hint for setup</summary>

```bash
LAB_DIR=$(mktemp --directory --tmpdir=/tmp md13-ci.XXXXXXXX) &&
  cd "$LAB_DIR" &&
  digest= &&
  mkdir --parents store promoted &&
  printf 'login-service v1\n' > artifact.txt &&
  printf '%s\n' "$LAB_DIR"
```

</details>

**Check your setup.** Compare the printed workspace path with `pwd`. Check for the line `login-service v1` in `artifact.txt` and for an empty `promoted` directory. Keep the path for cleanup.

### Task 1. Store the original bytes under the checksum

Record the checksum and store the original file under that checksum. Leave the promotion pointer for Task 3.

**If the checksum is empty**, check that `artifact.txt` contains the setup line and that `checksum.txt` has a checksum in its first field. Resolve the file or command error before rerunning Task 1.

**Before you run it.** Confirm `artifact.txt` contains the setup line and `store` is empty.

**Predict.** You checksum the original line and copy that file under the checksum. If you then change `artifact.txt` and leave the stored copy alone, which file still matches the checksum you recorded?

<details>
<summary>Which file keeps the recorded checksum</summary>

Check the stored copy. Task 1 copies the original into `store/$digest`. As long as that copy is unchanged, hashing it again uses the same input as when you recorded `digest`.

</details>

<details>
<summary>Concept hint for storing bytes</summary>

The checksum names the bytes `sha256sum` just read. The store keeps those bytes where a later step can copy them even after the working file changes.

</details>

<details>
<summary>Approach hint for storing bytes</summary>

Checksum `artifact.txt`, take the checksum field, make a directory under `store` with that name, and copy the original file there. Print a short confirmation and the checksum. Leave `promoted/current` absent.

</details>

<details>
<summary>Command hint for storing bytes</summary>

```bash
sha256sum artifact.txt > checksum.txt
digest=$(cut --delimiter=' ' --fields=1 checksum.txt)
mkdir --parents "store/$digest"
cp artifact.txt "store/$digest/artifact.txt"
printf '%s\n' "stored digest"
printf '%s\n' "$digest"
```

</details>

**Check your result.** Look for `stored digest` followed by the checksum. Confirm the file under `store/$digest` contains `login-service v1` and that `promoted/current` is absent. Here `digest` holds the bare SHA-256 checksum printed by `sha256sum`. An OCI digest includes an algorithm prefix.

### Task 2. Refuse a changed file

Change the working file and use the checksum comparison to decide whether to copy it.

**Predict.** You are about to change one line and checksum it again. Will the new checksum equal `digest`? If it does not, should the changed file be copied?

<details>
<summary>Whether the changed line is the stored bytes</summary>

Task 2 hashes the `login-service v2` line, including its newline. Task 1 hashed `login-service v1` with its newline. Compare the first field of `changed.txt` with `digest`. For these two inputs, expect different values and the refusal branch.

</details>

**If a promoted copy already exists**, check whether you ran Task 3 before repeating Task 2. Start a fresh workspace to demonstrate refusal with an empty `promoted` directory. If the new checksum equals `digest`, check the working line and the value in `changed.txt`. Follow the Setup recovery instructions if `digest` is empty.

**Before you run it.** Check that `store/$digest/artifact.txt` contains the original line and that `promoted` is empty. The block overwrites the working `artifact.txt`.

<details>
<summary>Concept hint for the gate</summary>

This gate uses the recorded checksum as its comparison value. The equal branch is where the file copy goes.

</details>

<details>
<summary>Approach hint for the gate</summary>

Rewrite `artifact.txt` to `login-service v2`, checksum it, and compare the new checksum with `digest`. Copy into `promoted` if `digest` is present and the values match. Otherwise print a refusal.

</details>

<details>
<summary>Command hint for the gate</summary>

```bash
printf 'login-service v2\n' > artifact.txt
sha256sum artifact.txt > changed.txt
changed=$(cut --delimiter=' ' --fields=1 changed.txt)
if test -n "$digest" && test "$digest" = "$changed"
then
  cp artifact.txt promoted/artifact.txt &&
  printf '%s\n' promoted
else
  printf '%s\n' "promotion refused"
fi
```

</details>

**Check your result.** With the clean starting state described above, look for `promotion refused`. Verify that `promoted/artifact.txt` is absent and that the stored file still contains `login-service v1`.

### Task 3. Promote the stored bytes

Copy the stored original into the promoted directory, and write `promoted/current` to the stored checksum when the copy matches.

**Predict.** Suppose you copy the working `artifact.txt` with the `login-service v2` line into `promoted`. In Task 2, which checksum did that line produce? What would Task 3 do if it computed that checksum again?

<details>
<summary>How the promotion block uses the comparison</summary>

The comparison uses `digest` from Task 1. If the promoted copy hashes to Task 2's different value, the equality test fails. The block takes the mismatch branch and skips writing `promoted/current`.

</details>

**If you see** `checksum mismatch`, first check for an error from `cp`, `sha256sum` or `cut`. Check that `digest` matches the first field in `checksum.txt` and the checksum of `store/$digest/artifact.txt`. If the saved file or checksum has changed, make a fresh workspace and run Setup and Task 1. If those values agree, check the copy's source and destination and rerun Task 3.

**Before you run it.** Verify that the store contains the original line, the working file contains the changed line, and `promoted/current` is absent.

**Lesson advice.** `sha256sum` prints a checksum of each file it reads. `cp` copies the source file to the destination, and that destination is a separate file from the working path you later overwrite. When the promoted file must match the checksum you recorded, copy the stored file and checksum that copy.

<details>
<summary>Concept hint for promotion</summary>

Copy from the store and check the promoted copy. Write the pointer only in the branch that confirms the new checksum equals `digest`.

</details>

<details>
<summary>Approach hint for promotion</summary>

Copy the stored file to `promoted/artifact.txt` and checksum that copy. When the checksum equals `digest`, write `digest` to `promoted/current` and print a confirmation. When it does not, print `checksum mismatch` and stop.

</details>

<details>
<summary>Command hint for promotion</summary>

```bash
if test -n "$digest" &&
   cp "store/$digest/artifact.txt" promoted/artifact.txt &&
   sha256sum promoted/artifact.txt > promoted.txt &&
   same=$(cut --delimiter=' ' --fields=1 promoted.txt) &&
   test "$same" = "$digest"
then
  printf '%s\n' "$digest" > promoted/current &&
  printf '%s\n' "promoted stored bytes"
else
  printf '%s\n' "checksum mismatch"
  false
fi
```

</details>

**Check your result.** Look for `promoted stored bytes`. Compare the promoted file's checksum with `digest`, then read `promoted/current` and compare its contents with that same value.

### Task 4. Restore the promoted bytes and the pointer

Overwrite the promoted file with the changed line, and write a wrong value into `promoted/current`. Then copy the stored bytes back and, when the checksum matches, write `digest` into the pointer again.

**If you see** `overwrite did not change checksum`, compare the contents of `promoted/artifact.txt`, the first field in `broken.txt` and the original checksum. The equality branch skips restore. For `missing checksum`, check `digest` and the first field of `broken.txt`. For `checksum mismatch`, use the Task 3 checks to identify a copy or checksum error or a changed stored file.

**Before you run it.** Confirm the promoted file and pointer both pass the Task 3 checks. This task overwrites both on purpose.

<details>
<summary>Concept hint for restore</summary>

A pointer file that holds a checksum does not contain the artifact bytes. Restoring the identity means copying the stored bytes back, checking the checksum, and writing the pointer after that check succeeds.

</details>

<details>
<summary>Approach hint for restore</summary>

Write `login-service v2` over `promoted/artifact.txt` and an incorrect value into `promoted/current`. Checksum the changed file. Skip the restore if either checksum is missing or the two values match. Otherwise, copy the stored file back and checksum it. Write `digest` to the pointer after a match. If the copy or checksum check fails, print `checksum mismatch`.

</details>

<details>
<summary>Command hint for restore</summary>

```bash
printf 'login-service v2\n' > promoted/artifact.txt
printf '%s\n' "not-the-stored-checksum" > promoted/current
sha256sum promoted/artifact.txt > broken.txt
broken=$(cut --delimiter=' ' --fields=1 broken.txt)
if test -z "$digest" || test -z "$broken"
then
  printf '%s\n' "missing checksum"
  false
elif test "$broken" = "$digest"
then
  printf '%s\n' "overwrite did not change checksum"
  false
elif cp "store/$digest/artifact.txt" promoted/artifact.txt &&
     sha256sum promoted/artifact.txt > restored.txt &&
     again=$(cut --delimiter=' ' --fields=1 restored.txt) &&
     test "$again" = "$digest"
then
  printf '%s\n' "$digest" > promoted/current &&
  printf '%s\n' "bytes restored"
else
  printf '%s\n' "checksum mismatch"
  false
fi
```

</details>

**Check your result.** Look for `bytes restored`. Check the promoted copy's checksum against `digest` and confirm that `promoted/current` again contains that value.

### Stretch. A second file reuses a name

Suppose a second file, `checkout.txt`, arrives and someone copies it over `artifact.txt` after you have already stored the login-service bytes. You still have `store/$digest`. What do you refuse to promote, and what do you record before `checkout.txt` itself can be promoted?

<details>
<summary>What the second name has to earn</summary>

Checksum the overwritten `artifact.txt` and compare the result with `digest`. If they differ, the existing gate refuses the copy. To promote the new file in this exercise, first compute its checksum and store it under that value.

</details>

### Cleanup

Remove the workspace created by Setup.

**If you see** `refusing cleanup`, compare `LAB_DIR` in this shell with the exact path printed during Setup. If you see an error from `rm`, read the error and check the path and its contents before retrying.

**Before you run it.** Check that `LAB_DIR` still names the directory printed during Setup. The removal branch leaves that directory by running `cd /` first.

<details>
<summary>Concept hint for cleanup</summary>

Setup creates a private directory. The cleanup block checks the parent path, the basename pattern and the directory type. Use the exact path from Setup to identify your own workspace.

</details>

<details>
<summary>Approach hint for cleanup</summary>

Check that the parent is `/tmp` and the basename matches `md13-ci.????????`. Require an existing directory and reject a symbolic link. If the checks pass, leave the workspace and remove it. Print `workspace removed` only after removal succeeds.

</details>

<details>
<summary>Command hint for cleanup</summary>

```bash
if [[ ${LAB_DIR%/*} == /tmp && ${LAB_DIR##*/} == md13-ci.???????? &&
      -d $LAB_DIR && ! -L $LAB_DIR ]]
then
  cd / &&
    rm --recursive -- "$LAB_DIR" &&
    printf '%s\n' "workspace removed"
else
  printf '%s\n' "refusing cleanup"
fi
```

</details>

**Check your result.** Look for `workspace removed`. Verify that the directory Setup printed is now absent.

### Transfer

**Hypothetical scenario.** A second environment receives a container image and has no shared workspace with the file exercise. The comparison value is the image digest.

Someone pushes a rebuild to the tag `login-service:1`. You can read the digest of the image the cluster is running, and you still have the digest you promoted yesterday. What do you compare, and what do you do if the two values differ?

<details>
<summary>How you check the running image</summary>

The comparison is the running image's digest and the digest you promoted. A tag can be moved and a digest stays fixed, so the tag `login-service:1` is not evidence that the cluster still has yesterday's bytes. If the digests differ, the running image is not the bytes you promoted. The exercise's stored file is the local stand-in for bytes named by a checksum. That checksum is not itself an image digest, and it is not a signature.

**Lesson advice.** Do not pull that tag again and treat it as the promoted image.

</details>

### Success criteria

- [ ] You can identify a tested CI artifact, an automated delivery to acceptance, and an automated deployment to production.
- [ ] You can say what a movable tag can do, that a digest stays fixed, and what Kubernetes assumes when the tag is omitted.
- [ ] You can explain what Trivy reports for a scan target, what Cosign verifies about signed content, and which two local checksums the exercise compares.
- [ ] You can match jobs that have no dependencies by default and run in parallel, and a job with a dependency that waits for that job to complete, to GitHub Actions; stages that define the order of execution, from a file at the project root, to GitLab CI; a Task that runs as a Pod to Tekton; and a container step in a custom resource to Argo Workflows. You can state the uses Jenkins lists.
- [ ] You can say what Recreate does on an upgrade, what a manual Pod delete does instead, why both RollingUpdate fields at 0 are refused, that a canary split is one Deployment per release for a subset of users or servers, and why none of those facts is OpenGitOps principle 3.
- [ ] Check for the original file under `store/$digest` after Task 1 and a refusal after Task 2. Check the promoted copy and pointer after Task 4, then confirm that cleanup removed the workspace.

## Sources

- [CNCF glossary: continuous integration](https://glossary.cncf.io/continuous-integration/index.md)
- [CNCF glossary: continuous delivery](https://glossary.cncf.io/continuous-delivery/index.md)
- [CNCF glossary: continuous deployment](https://glossary.cncf.io/continuous-deployment/index.md)
- [Kubernetes images](https://kubernetes.io/docs/concepts/containers/images/)
- [OCI image descriptor v1.1.1](https://raw.githubusercontent.com/opencontainers/image-spec/v1.1.1/descriptor.md)
- [Trivy v0.77.0 README](https://raw.githubusercontent.com/aquasecurity/trivy/v0.77.0/README.md)
- [Cosign v3.1.6 README](https://raw.githubusercontent.com/sigstore/cosign/v3.1.6/README.md)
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
