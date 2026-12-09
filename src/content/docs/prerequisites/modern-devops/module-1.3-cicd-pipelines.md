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
- Apply checksum identity to one file: refuse a changed copy, store the original bytes, and promote those same bytes. Explain how Trivy's targets and findings differ from Cosign's signing and verification. Do not run either program, and do not start a cluster.
- Distinguish GitHub Actions, GitLab CI, Tekton, and Argo Workflows by how each pinned page arranges a run, and distinguish Jenkins by the uses its pinned README lists.
- Compare Recreate and RollingUpdate, including a canary split across Deployments, Recreate's manual-delete exception, and a revision history limit of 0, and contrast that Pod replacement with OpenGitOps principle 3.
- Decide whether a tag or a digest is the identity to promote, using the Kubernetes images page, and show a gate that refuses promotion when the checksum changes.

## Why This Module Matters

**Hypothetical scenario:** A pipeline checks one file. A later job runs a file that was rebuilt under the same name. The gate has to compare an identity, not the reused name.

Continuous integration can finish and still leave you with a file whose name lies. [Module 1.1: Infrastructure as Code](/prerequisites/modern-devops/module-1.1-infrastructure-as-code/) is where a declarative definition lives. [Module 1.2: GitOps](/prerequisites/modern-devops/module-1.2-gitops/) is where the OpenGitOps principles are taught. The contrast below uses principle 3 from the v1.0.0 principles document, not a retelling of that module. The exercise then rehearses the identity check on one local file, with Bash and GNU coreutils long options from the Debian bookworm pages linked in the exercise. It does not install a CI product, push to a registry, or create a Deployment. A userland without those long options will not run the blocks as written.

## Three names

A tested artifact is the handoff. Continuous delivery and continuous deployment describe what happens after that handoff, and they stop in different places. You need the stopping point before you can decide whether a change is ready for an environment.

The [continuous integration](https://glossary.cncf.io/continuous-integration/index.md) glossary page defines CI as the practice of integrating code changes as regularly as possible, and calls CI a prerequisite for continuous delivery. The process it describes traditionally begins when code changes are committed to a source control system and ends with a tested artifact ready to be consumed by a CD system. It also says CI software automatically checks that code changes merge cleanly whenever a developer commits a change, and that CI allows teams to turn every code commit into either a concrete failure or a viable release candidate. The cost of stopping there is that production has not moved. The gain is that a commit which fails the check is a concrete failure, not the artifact a later system deploys.

The [continuous delivery](https://glossary.cncf.io/continuous-delivery/index.md) glossary page describes a set of practices in which code changes are automatically deployed into an acceptance environment (or, in the case of continuous deployment, into production). It includes procedures to ensure that software is adequately tested before deployment and provides a way to rollback changes if deemed necessary. It calls CI the first step towards continuous delivery, because changes have to merge cleanly before being tested and deployed. It says CD strategies create a fully automatic path to production that tests and deploys the software using various deployment strategies such as canary or blue-green releases. That page names those strategies. It does not describe how traffic moves between them, so you cannot choose a percentage from that sentence. Choosing delivery rather than deployment keeps an acceptance environment on the path. Choosing deployment, as the next page defines it, removes that stop.

The [continuous deployment](https://glossary.cncf.io/continuous-deployment/index.md) glossary page says continuous deployment goes a step further than continuous delivery by deploying finished software directly to production. It says the CI process tests if the changes to a given application are valid, and the CD process automatically deploys the code changes through an organization's environments from test to production. The tradeoff against delivery is the missing acceptance stop: a change that passed the tests goes to production on the automatic path.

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

Continuous integration ends at a tested artifact. A checksum gate then refuses changed bytes. A continuous-delivery system is what can consume the artifact that passed.

**Pause and predict**: A merge produces a tested artifact. A person later copies a file onto a server by hand. Which glossary description has finished, and which automatic path has not started?

<details>
<summary>Where the hand copy sits</summary>

The continuous-integration page says the CI process ends with a tested artifact ready for a CD system, so that description has finished. The hand copy is not the continuous-delivery page's automatic deployment into an acceptance environment, and it is not continuous deployment's direct deploy of finished software to production. The automatic path has not started.

</details>

## Name the bytes before you promote them

The glossary hands a tested artifact to a CD system. A rebuilt file can reuse the artifact's name, so the next decision is which identity a later environment can check.

The [Kubernetes images page](https://kubernetes.io/docs/concepts/containers/images/) says tags let you identify different versions of the same series of images. It says digests are a unique identifier for a specific version of an image, digests are hashes of the image's content and are immutable, and tags can be moved to point to different images, but digests are fixed. It says that if you do not specify a tag, Kubernetes assumes you mean the tag `latest`. It also says you should avoid using the `:latest` tag when deploying containers in production, because it is harder to track which version of the image is running and more difficult to roll back properly, and that you should instead specify a meaningful tag or a digest. A meaningful tag is readable and can still be moved later. A digest stays on the bytes. When a later environment has to prove it is running the bytes you promoted, the digest is the identity that still matches. Leaving the tag off selects `latest`, which the same page treats as the choice that makes rollback harder.

The [OCI image descriptor](https://raw.githubusercontent.com/opencontainers/image-spec/v1.1.1/descriptor.md) for spec v1.1.1 is titled OCI Content Descriptors. An OCI image, in that document, consists of several different components, and a content descriptor describes the disposition of the targeted content. The `digest` property is required. Retrieved content should be verified against this digest when consumed via untrusted sources. That is a check on bytes you received, not a claim that the image is free of bugs.

**Lesson advice.** When a manifest names an image, follow the images page: do not rely on a tag that can move, and do not leave the tag off. Name a digest, or a tag you mean. The digest stays fixed, so it is the identity to promote when the bytes must not change.

### One file, in words

The same identity check works on a file before you touch a registry. Suppose the file is `notes.txt` and the line is `alpha`. [sha256sum(1)](https://manpages.debian.org/bookworm/coreutils/sha256sum.1.en.html) prints a checksum, a space, a character for the input mode, and the name. Field 1 of that line is the checksum. Store the original bytes under that checksum. Change the line and checksum the file again. [sha256sum(1)](https://manpages.debian.org/bookworm/coreutils/sha256sum.1.en.html) checksums the file it reads, so the new line is a different input and the first field changes. Equal checksums mean the bytes you stored. Unequal checksums mean the copy forward does not run. The exercise repeats those steps on `artifact.txt`.

A scanner and a signer answer different questions, and neither question is "are these the bytes I stored?" The dated snapshot below is where those product facts live, because a version change belongs in that table.

## Tool snapshot — as of 2026-12-09

**Snapshot as of 2026-12-09.** This changes fast; verify against the linked vendor docs before relying on specifics.

Two tables follow. The first is CI and workflow products: how each pinned page describes that product's work. The second is a scanner and a signer. A custom resource definition (CRD) is the Kubernetes extension the Argo README names. Infrastructure as Code (IaC) is the name of Module 1.1; the Trivy README uses IaC for misconfigurations among the things a scanner can find. SBOM and CVE are the labels that README puts on software dependencies in use and on known vulnerabilities.

Jenkins is the product whose pinned page does not describe a run. The [Jenkins README](https://raw.githubusercontent.com/jenkinsci/jenkins/jenkins-2.594/README.md) at tag `jenkins-2.594` says to use Jenkins to automate a development workflow, and says Jenkins is commonly used for building projects, running tests to detect bugs and other issues as soon as they are introduced, static code analysis, and deployment. It does not describe a workflow of jobs, a stage list, or a Pod. Distinguish Jenkins by that use list. Distinguish the other four by the arrangement in the table.

| Project | Pinned page | What that page states about the work |
| --- | --- | --- |
| GitHub Actions | [understand-github-actions.md](https://raw.githubusercontent.com/github/docs/1786ead80137c817211938e68b02e3cf23b848dd/content/actions/get-started/understand-github-actions.md) at commit `1786ead80137c817211938e68b02e3cf23b848dd` | You can create workflows that build and test every pull request to your repository, or deploy merged pull requests to production. Your workflow contains one or more jobs which can run in sequential order or in parallel. Each job will run inside its own virtual machine runner, or inside a container. |
| GitLab CI | [Get started with GitLab CI/CD](https://docs.gitlab.com/ci/), captured 2026-12-09 | CI/CD is a continuous method of software development, where you continuously build, test, deploy, and monitor iterative code changes. To use GitLab CI/CD, add a `.gitlab-ci.yml` file to the root of your project. Pipelines are made up of stages and jobs. Stages define the order of execution. Typical stages might be build, test, and deploy. Jobs specify the tasks to be performed in each stage. GitLab creates a pipeline each time it is triggered, for example by a commit, a merge request, a schedule, or a manual run. A runner then executes the pipeline's jobs. |
| Jenkins | [README](https://raw.githubusercontent.com/jenkinsci/jenkins/jenkins-2.594/README.md) at tag `jenkins-2.594` | Automate a development workflow. Common uses: building projects, running tests to detect bugs and other issues as soon as they are introduced, static code analysis, and deployment. |
| Tekton Pipelines | [pipelines.md](https://raw.githubusercontent.com/tektoncd/pipeline/v1.19.0/docs/pipelines.md) at `v1.19.0` | A `Pipeline` is a collection of `Tasks` that you define and arrange in a specific order of execution as part of your continuous integration flow. Each `Task` in a `Pipeline` executes as a `Pod` on your Kubernetes cluster. Required fields on that page are `apiVersion`, `kind`, `metadata`, and `spec`. That `spec` must include `tasks`. The example `apiVersion` on that page is `tekton.dev/v1beta1`. |
| Argo Workflows | [README](https://raw.githubusercontent.com/argoproj/argo-workflows/v4.1.7/README.md) at `v4.1.7` | Argo Workflows is an open source container-native workflow engine for orchestrating parallel jobs on Kubernetes. Argo Workflows is implemented as a Kubernetes CRD (Custom Resource Definition). Define workflows where each step is a container. |

| Project | Pinned page | What that page states about checking or signing |
| --- | --- | --- |
| Trivy | [README](https://raw.githubusercontent.com/aquasecurity/trivy/v0.77.0/README.md) at `v0.77.0` | Trivy is a security scanner. Targets: container image, filesystem, git repository (remote), virtual machine image, and Kubernetes. Findings it lists: OS packages and software dependencies in use (SBOM), known vulnerabilities (CVEs), IaC issues and misconfigurations, sensitive information and secrets, and software licenses. |
| Cosign | [README](https://raw.githubusercontent.com/sigstore/cosign/v3.1.6/README.md) at `v3.1.6` | The README opens with signing OCI containers and other artifacts using Sigstore. One listed capability is Container Signing, Verification and Storage in an OCI registry. |

**Lesson advice.** Pick the product whose page matches the shape of the work. Use GitHub Actions when the run is workflows of jobs on a virtual-machine runner or in a container. Use GitLab CI when the run is stages and jobs from a file at the project root. Use Jenkins when the work is that README's list: building, tests, static analysis, or deployment. Use Tekton when each step should be a Task that runs as a Pod. Use Argo Workflows when each step should be a container in a custom resource. Do not describe one project with another project's page.

A digest check tells you the bytes you received are the bytes you named. A Trivy scan tells you what that scanner found on a target. Cosign tells you an artifact was signed and that the signature can be checked and stored in a registry. A scan does not sign the artifact. A signature does not answer the digest check.

**Lesson advice.** Verify retrieved content against its digest. Use a scanner when you need the findings Trivy lists, such as known vulnerabilities or misconfigurations. Use Cosign when you need a signature stored and checked in a registry. Keep those jobs separate from the checksum that names a file.

## What the Deployment page says about replacement

A pipeline can produce an artifact. Replacing Pods is a different decision: who is running during the update, and who fetches the desired state.

The [Deployment page](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) says `.spec.strategy` specifies the strategy used to replace old Pods by new ones. It says `.spec.strategy.type` can be `Recreate` or `RollingUpdate`, and that `RollingUpdate` is the default.

For Recreate, that page says all existing Pods are killed before new ones are created when `.spec.strategy.type` is `Recreate`. On an upgrade, all Pods of the old revision are terminated immediately, and successful removal is awaited before any Pod of the new revision is created. During that upgrade the old Pods are gone before the new ones exist, so the workload has a gap. The same page limits that guarantee to upgrades. If you manually delete a Pod, the lifecycle is controlled by the ReplicaSet and the replacement is created immediately, even if the old Pod is still Terminating. A hand delete can therefore show a new Pod while the old one is still terminating. If you need an at-most guarantee, that page says you should consider a StatefulSet. Choose Recreate when an upgrade must not run old and new Pods together, and accept the gap. Do not expect the same gap when a person deletes one Pod.

For RollingUpdate, that page says the Deployment updates Pods in a rolling update fashion, gradually scaling down the old ReplicaSets and scaling up the new one, when `.spec.strategy.type` is `RollingUpdate`. Old and new revisions exist together during the update. `maxUnavailable` and `maxSurge` are optional and bound that overlap. `maxUnavailable` is the maximum number of Pods that can be unavailable during the update. `maxSurge` is the maximum number of Pods that can be created over the desired number of Pods. The page's 30% example for `maxUnavailable` scales the old ReplicaSet down to 70% of desired Pods immediately, so availability stays at least at that 70%. The page's 30% example for `maxSurge` scales the new ReplicaSet up so the total of old and new Pods does not exceed 130% of desired Pods. A percentage for `maxUnavailable` is rounded down. A percentage for `maxSurge` is rounded up. The default of each field is 25%.

Both fields at 0 close both openings. With `maxUnavailable` at 0, no Pod may be unavailable, so the old ReplicaSet cannot shrink to make room. With `maxSurge` at 0, the new ReplicaSet cannot grow above the desired count, so it cannot start a Pod first. The Deployment page states both directions: the `maxUnavailable` value cannot be 0 if `maxSurge` is 0, and the `maxSurge` value cannot be 0 if `maxUnavailable` is 0. A rolling update needs one of those two openings. Choose RollingUpdate when the workload should keep serving on the old Pods while new ones start, and spend the unavailable budget or the surge budget to make the overlap possible.

**Pause and predict:** A team wants new Pods to be running before any old Pod is removed. Which of `maxUnavailable` and `maxSurge` has to be above 0 to open that path, and which strategy type removes every old Pod before it creates a new one?

<details>
<summary>Which opening starts the new Pods first</summary>

`maxSurge` above 0 lets the new ReplicaSet create Pods over the desired count, so new Pods can exist before old ones are removed. `maxUnavailable` above 0 is the other opening: old Pods may become unavailable first, which removes capacity before the new Pods exist. Recreate kills all existing Pods before creating new ones on an upgrade. RollingUpdate is the type that can overlap the two revisions.

</details>

On canary, that page says that if you want to roll out releases to a subset of users or servers using the Deployment, you can create multiple Deployments, one for each release, following the canary pattern described in managing resources. The mechanism you can take from that sentence is one Deployment per release, aimed at a subset of users or servers. The sentence does not state a traffic percentage, so the split size is not something you can read off it. The continuous-delivery glossary names blue-green releases and does not describe their traffic either. A canary split across Deployments is a choice you can point at. Blue-green, on the pages quoted here, is a name without a traffic rule.

On rollback, that page says that by default all of the Deployment's rollout history is kept so that you can roll back, and that you can change that by modifying the revision history limit. It says you can set `.spec.revisionHistoryLimit` to specify how many old ReplicaSets to retain, and that the default is 10. Setting the field to 0 cleans up the history of the Deployment, and that Deployment will not be able to roll back. Cleanup starts after the Deployment reaches a complete state. A rollout still creates a new ReplicaSet before Kubernetes removes the old one. A Deployment that never reaches a complete state can retain more ReplicaSets than the limit. A revision is created when the Pod template changes. Other updates, such as scaling the Deployment, do not create a revision. When you roll back to an earlier revision, the Pod template part is what is rolled back. Set the limit to 0 when you accept that you cannot roll the Pod template back. Leave the default when you still want that history.

The [OpenGitOps principles v1.0.0](https://raw.githubusercontent.com/open-gitops/documents/v1.0.0/PRINCIPLES.md) say the desired state of a managed system must be declarative, versioned and immutable, pulled automatically, and continuously reconciled. Principle 3 says software agents automatically pull the desired state declarations from the source. [Module 1.2: GitOps](/prerequisites/modern-devops/module-1.2-gitops/) teaches the principles as a set. A strategy type says how a Deployment replaces Pods. Principle 3 says an agent pulls desired state. An API call fired from outside the cluster does not become a pull just because Pods were replaced.

**Lesson advice.** A job that applies a change by calling the cluster API from outside the cluster is not principle 3. Principle 3 names agents that pull. The principles document does not define the word push. Recreate and RollingUpdate describe how a Deployment replaces Pods. They do not define principle 3.

## Patterns

**Handoff at a tested artifact.** Stop the automatic path at a tested artifact when a failed merge must not reach an environment. Continuous integration ends there and is a prerequisite for continuous delivery. Continuous delivery then deploys into an acceptance environment. Continuous deployment goes on to production and does not keep that acceptance stop. Pay for the stop when you want a place to roll back before production. Skip it when the tests themselves are the gate you accept for production.

**Promote the identity that cannot move.** Promote a digest when a later environment must prove it has the same bytes. A tag can be moved onto different bytes under a name people can read. An omitted tag selects `latest`, which is harder to track and harder to roll back. The file exercise is the same choice with a checksum: copy the stored bytes whose checksum you recorded, and refuse the rebuilt file that reused the name.

**Separate the overlap from the pull.** Choose Recreate when an upgrade must not run two revisions together, and accept the gap while old Pods are gone and new ones do not yet exist. Choose RollingUpdate when old Pods should keep serving, and spend `maxUnavailable` or `maxSurge` so the overlap can start. Neither choice is principle 3. Principle 3 is an agent pulling desired state. Use it when the cluster should fetch declarations. A choice about which Pods die first is still the strategy type, not the pull.

## Decision guide

| Decision | What you accept |
| --- | --- |
| Recreate on an upgrade | Old Pods are killed before new ones are created. The workload has a gap during the upgrade. The guarantee is for upgrades, not for a later hand delete. |
| Manual delete of one Pod | The ReplicaSet creates the replacement immediately, even while the old Pod is Terminating. You do not get the upgrade gap. An at-most guarantee is the page's reason to consider a StatefulSet. |
| RollingUpdate with room to move | The default. Old and new revisions overlap. `maxUnavailable` lets Pods be unavailable. `maxSurge` lets Pods exist above the desired count. A percentage unavailable rounds down. A percentage surge rounds up. Each defaults to 25%. |
| Both `maxUnavailable` and `maxSurge` at 0 | Refused. The old set cannot shrink, and the new set cannot grow above the desired count, so neither opening a rolling update uses is available. |
| Canary across Deployments | One Deployment per release, for a subset of users or servers. You do not get a traffic percentage from that sentence. |
| Blue-green | The continuous-delivery glossary names blue-green releases. You do not get a traffic rule from that sentence. |
| OpenGitOps principle 3 | Agents pull desired state from the source. A strategy type does not do that pull. An outside API call is not the pull either. |
| `revisionHistoryLimit` set to 0 | History is cleaned up after the Deployment is complete, and that Deployment cannot roll back. A rollout still creates a new ReplicaSet before the old one is removed. Scaling does not create a revision. A rollback restores the Pod template. |
| Omitted image tag | Kubernetes assumes `latest`. Tracking and rollback get harder. The alternative on the images page is a meaningful tag or a digest. |
| A tag that a later push moves | The name can point at different bytes. A digest stays fixed. Promote the digest when the bytes must not change. |

## Did You Know?

The [sha256sum(1)](https://manpages.debian.org/bookworm/coreutils/sha256sum.1.en.html) page on Debian bookworm says text mode is the default, and that on GNU systems there is no difference between binary mode and text mode. The exercise uses the default and does not pass `--binary`. On a non-GNU userland the same flag can change the checksum, which is why the blocks stay on the default.

## Common Mistakes

**Promoting the rebuilt file because the name matched.** The name is not the checksum. `sha256sum` reads the file you give it. After the line changes, that checksum is not the one you stored, and the gate's copy does not run. The file under the stored checksum is the one that still matches.

**Leaving the image tag off.** Kubernetes assumes `latest`. The images page says that tag makes the running version harder to track and harder to roll back. Name a digest, or a tag you mean, before the manifest ships.

**Expecting Recreate's gap on a hand delete.** The termination-before-creation behavior is for upgrades. A manual delete is controlled by the ReplicaSet, and the replacement is created immediately even while the old Pod is Terminating. You can have two Pods when you wanted at most one. The Deployment page points at a StatefulSet for an at-most guarantee.

**Setting `revisionHistoryLimit` to 0 and then expecting a rollback.** The history is cleaned up, and that Deployment will not be able to roll back. Cleanup waits until the Deployment is complete, but the result you accepted is still no rollback of the Pod template. Scaling does not create a revision you could return to either.

**Calling an outside apply a pull.** Principle 3 names software agents that pull desired state from the source. A job that calls the cluster API from outside does not pull. Recreate and RollingUpdate still mean how Pods are replaced, even if that job used one of them.

**Treating a scan as a signature, or a signature as a test.** Trivy reports findings on a target, including known vulnerabilities and misconfigurations. Cosign signs an artifact and can store and check that signature in a registry. A green scan does not mean the bytes match a stored checksum. A signature does not mean the glossary's CI process produced a tested artifact.

## Quiz

<details>
<summary>1. Every green commit is deployed straight to production, with no separate acceptance environment. Which glossary page calls that a step further, and which practice is still the prerequisite?</summary>

The continuous-deployment page calls that a step further than continuous delivery, because finished software goes directly to production. The continuous-integration page calls CI a prerequisite for continuous delivery, and the continuous-delivery page calls CI the first step, because a change has to merge cleanly before it is tested and deployed. The hand-copy case is different: there the automatic path has not started, so neither delivery nor deployment has finished.

</details>

<details>
<summary>2. A rebuild keeps the filename and changes the bytes. A scanner report is clean, and a signature exists in a registry. Which bytes do you promote, and what do the scan and the signature fail to prove?</summary>

Promote the stored original, the bytes whose checksum you recorded. The rebuilt file is a different input to `sha256sum`, so the gate does not copy it. Trivy lists targets and findings, including known vulnerabilities and Infrastructure as Code misconfigurations. Cosign lists signing, verification, and storage in a registry. A clean scan is not a signature, a signature is not a passing test, and neither one is the checksum of the file you stored.

</details>

<details>
<summary>3. Old Pods should keep serving while new ones start, a second Deployment should serve a subset of users, and a colleague sets both maxUnavailable and maxSurge to 0. What applies, why does that pair fail, and why is this not principle 3?</summary>

RollingUpdate overlaps revisions by scaling the old ReplicaSet down and the new one up, which is how old Pods can keep serving. The canary sentence is multiple Deployments, one for each release, for a subset of users or servers. `maxUnavailable` at 0 means no Pod may be unavailable, so the old set cannot shrink. `maxSurge` at 0 means no Pod may be created above the desired count, so the new set cannot grow first. The Deployment page says each of those values cannot be 0 when the other is 0, so the pair closes both openings a rolling update uses. Principle 3 says software agents automatically pull desired state from the source. A strategy type does not pull, and the principles document does not define push.

</details>

<details>
<summary>4. Match each description to GitHub Actions, GitLab CI, Jenkins, Tekton, or Argo Workflows. First: workflows of jobs, each job on a virtual-machine runner or in a container. Second: a CI file at the project root, with stages and jobs. Third: common uses of building projects, running tests, static code analysis, and deployment. Fourth: a Pipeline of Tasks, each Task running as a Pod. Fifth: a custom resource whose steps are containers.</summary>

First, GitHub Actions. Second, GitLab CI. Third, Jenkins, from the use list on its README, not from a run structure that README does not state. Fourth, Tekton. Fifth, Argo Workflows.

</details>

<details>
<summary>5. One manifest omits the image tag. Another pins a tag you mean, and you still need the bytes to stay put if that tag is moved later. What does Kubernetes assume in the first case, and which identity do you promote in the second?</summary>

If you do not specify a tag, Kubernetes assumes `latest`, which the images page says is harder to track and harder to roll back. A tag you mean is readable and can still be moved onto different bytes. Promote the digest when the bytes must not change, because digests are fixed.

</details>

<details>
<summary>6. An upgrade used Recreate. Later someone deletes one Pod by hand. Separately, revisionHistoryLimit is 0. What happens in each case?</summary>

On the upgrade, old Pods are terminated and removed before any new Pod of the new revision is created. The hand delete does not keep that gap: the ReplicaSet creates the replacement immediately, even while the old Pod is Terminating. The page points at a StatefulSet when you need an at-most guarantee. Setting `revisionHistoryLimit` to 0 cleans up the history after the Deployment is complete, and that Deployment will not be able to roll back. A rollout still creates a new ReplicaSet before the old one is removed. Scaling would not have created a revision anyway.

</details>

## Hands-On Exercise

You are the gate for one file named `artifact.txt`. A later step may rebuild that file under the same name. Store the original bytes, refuse the rebuild, promote the stored bytes, and put them back if the promoted copy is overwritten. The file is a stand-in for an artifact. The checksum is the SHA256 checksum `sha256sum` prints. It is not an OCI image digest and it is not a signature.

**Lesson advice.** `sha256sum` prints a SHA256 checksum of the file it reads. The Cosign README describes signing, verification, and storage in a registry, and it does not describe a sha256sum checksum as a signature. Do not call that checksum a Cosign signature.

The blocks use GNU long options from the Debian bookworm pages below. Run every block in the same shell. A new shell does not keep `LAB_DIR` or `digest`.

Command pages for every block below:

- [Bash man page](https://man7.org/linux/man-pages/man1/bash.1.html) for `cd`, `printf`, `test`, `if`, `exit`, `case`, and command substitution.
- [mktemp(1)](https://manpages.debian.org/bookworm/coreutils/mktemp.1.en.html) on Debian bookworm, coreutils 9.1. `--directory` creates a directory. `--tmpdir=DIR` interprets the template relative to that directory.
- [mkdir(1)](https://manpages.debian.org/bookworm/coreutils/mkdir.1.en.html). `--parents` makes parent directories as needed.
- [sha256sum(1)](https://manpages.debian.org/bookworm/coreutils/sha256sum.1.en.html). It prints or checks SHA256 checksums. The default mode prints a line with the checksum, a space, a character indicating input mode, and the name. Text mode is the default. On GNU systems that page says there is no difference between binary mode and text mode.
- [cut(1)](https://manpages.debian.org/bookworm/coreutils/cut.1.en.html). `--delimiter` sets the field delimiter and `--fields` selects fields.
- [cp(1)](https://manpages.debian.org/bookworm/coreutils/cp.1.en.html) copies a source to a destination.
- [rm(1)](https://manpages.debian.org/bookworm/coreutils/rm.1.en.html). `--recursive` removes directories and their contents. `--force` is the force option on that page.

Each task states what to achieve. The concept hint names the idea. The approach hint names the steps without every flag. The command hint is the block to run. Open that third hint when you want the commands. A failing check prints `checksum mismatch` and stops. It does not continue into the success line.

### Setup

Create a private directory under `/tmp`, enter it, and write one artifact line.

**If you see** an error from `mktemp`, the shell could not create a directory under `/tmp`. If a later block says `digest` is unset, run this setup again in the shell you will use for the tasks.

**Before you run it.** You need a new directory under `/tmp`, with `store` and `promoted` inside it, and one line in `artifact.txt`. Nothing is promoted yet.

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

**What you should see and why.** The block prints the workspace path. That path is the directory `mktemp` created. Later blocks use it. `promoted` exists and is empty.

### Task 1. Store the original bytes under the checksum

Record the checksum and store the original file under that checksum. Do not write a promotion pointer yet. Promotion has not happened.

**If you see** an empty checksum, `sha256sum` did not write `checksum.txt` or `cut` did not select a field.

**Before you run it.** `artifact.txt` is still the original line. `store` has no checksum directory.

**Predict.** You checksum the original line and copy that file under the checksum. If you then change `artifact.txt` and leave the stored copy alone, which file still matches the checksum you recorded?

<details>
<summary>Which file keeps the recorded checksum</summary>

The stored copy does. `sha256sum` checksums the file it reads. The stored copy is the original line. The working file, once changed, is a different input.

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

**What you should see and why.** The block prints `stored digest` and then the checksum. The file under `store` is the original bytes. `promoted/current` does not exist yet. The word digest here is the exercise's name for that checksum. It is not an OCI image digest.

### Task 2. Refuse a changed file

Change the working file. The promoted directory must not receive that changed file.

**Predict.** You are about to change one line and checksum it again. Will the new checksum equal `digest`? If it does not, should the changed file be copied?

<details>
<summary>Whether the changed line is the stored bytes</summary>

The new checksum will not equal `digest`. `sha256sum` reads the file you name, and the line changed, so the first field is a different input. The changed file is not copied.

</details>

**If you see** a copy appear under `promoted`, the checksum did not change. Rewrite the file before you checksum it again. If `digest` is empty, run Setup and Task 1 again in this same shell. An empty `digest` can make the comparison fail for the wrong reason.

**Before you run it.** Task 1 left the original bytes under `store/$digest`. The working `artifact.txt` is the file you are about to overwrite.

<details>
<summary>Concept hint for the gate</summary>

A promotion copies bytes whose checksum matches the one you stored. A changed file is a different input, so its checksum is not that identity.

</details>

<details>
<summary>Approach hint for the gate</summary>

Rewrite `artifact.txt` to `login-service v2`, checksum it, and compare the new checksum with `digest`. Copy into `promoted` in the equal branch. In the unequal branch, print a refusal and do not copy.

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

**What you should see and why.** The block prints `promotion refused`. `promoted/artifact.txt` is still absent. The stored original is untouched. Refusing the copy is the gate: unequal checksums are not a promotion. The success line of this block is the refusal. The copy line does not run.

### Task 3. Promote the stored bytes

Copy the stored original into the promoted directory, and write `promoted/current` to the stored checksum when the copy matches.

**Predict.** The working `artifact.txt` is the changed line from Task 2. What fails if you copy that working file into `promoted` instead of the stored file?

<details>
<summary>What a copy of the changed line fails</summary>

The promoted checksum will not equal `digest`, because the working file is the changed line. The success branch does not run, and `promoted/current` stays unwritten.

</details>

**If you see** `checksum mismatch`, the copy did not come from `store/$digest/artifact.txt`. Copy the stored file, not the changed working file.

**Before you run it.** The stored file is the original line. The working `artifact.txt` is the changed line. `promoted/current` is still absent.

**Lesson advice.** `sha256sum` prints a checksum of each file it reads. `cp` copies the source file to the destination, and that destination is a separate file from the working path you later overwrite. When the promoted file must match the checksum you recorded, copy the stored file and checksum that copy.

<details>
<summary>Concept hint for promotion</summary>

The promoted directory should receive the bytes you stored, which are the bytes `digest` names. The pointer file is written after that check succeeds, not before.

</details>

<details>
<summary>Approach hint for promotion</summary>

Copy the stored file to `promoted/artifact.txt` and checksum that copy. When the checksum equals `digest`, write `digest` to `promoted/current` and print a confirmation. When it does not, print `checksum mismatch` and stop.

</details>

<details>
<summary>Command hint for promotion</summary>

```bash
cp "store/$digest/artifact.txt" promoted/artifact.txt
sha256sum promoted/artifact.txt > promoted.txt
same=$(cut --delimiter=' ' --fields=1 promoted.txt)
if test "$same" = "$digest"
then
  printf '%s\n' "$digest" > promoted/current
  printf '%s\n' "promoted stored bytes"
else
  printf '%s\n' "checksum mismatch"
  exit 1
fi
```

</details>

**What you should see and why.** The block prints `promoted stored bytes`. The promoted file matches the stored file. `promoted/current` contains `digest`. The check is the checksum, not the file name. A mismatch does not print the success line.

### Task 4. Restore the promoted bytes and the pointer

Overwrite the promoted file with the changed line, and write a wrong value into `promoted/current`. Then copy the stored bytes back and, when the checksum matches, write `digest` into the pointer again.

**If you see** `checksum mismatch`, the copy did not come from `store/$digest/artifact.txt`, or the file you checksummed was still the changed line.

**Before you run it.** Task 3 left the original bytes in `promoted/artifact.txt` and left `digest` in `promoted/current`. This task breaks both on purpose.

<details>
<summary>Concept hint for restore</summary>

A pointer file that holds a checksum does not contain the artifact bytes. Restoring the identity means copying the stored bytes back, checking the checksum, and writing the pointer after that check succeeds.

</details>

<details>
<summary>Approach hint for restore</summary>

Write `login-service v2` over `promoted/artifact.txt` and write a value that is not `digest` into `promoted/current`. Checksum the broken file. If that checksum equals `digest`, stop. Otherwise copy the stored file back, checksum it, and write `digest` to `promoted/current` when the checksum matches. On a mismatch, print `checksum mismatch` and stop.

</details>

<details>
<summary>Command hint for restore</summary>

```bash
printf 'login-service v2\n' > promoted/artifact.txt
printf '%s\n' "not-the-stored-checksum" > promoted/current
sha256sum promoted/artifact.txt > broken.txt
broken=$(cut --delimiter=' ' --fields=1 broken.txt)
if test "$broken" = "$digest"
then
  printf '%s\n' "checksum mismatch"
  exit 1
fi
cp "store/$digest/artifact.txt" promoted/artifact.txt
sha256sum promoted/artifact.txt > restored.txt
again=$(cut --delimiter=' ' --fields=1 restored.txt)
if test "$again" = "$digest"
then
  printf '%s\n' "$digest" > promoted/current
  printf '%s\n' "bytes restored"
else
  printf '%s\n' "checksum mismatch"
  exit 1
fi
```

</details>

**What you should see and why.** The block prints `bytes restored`. The promoted file matches the stored file again. `promoted/current` is `digest` again. Writing the pointer without copying the stored bytes would have left the changed line in place, and the success line would not have run.

### Stretch. A second file reuses a name

Suppose a second file, `checkout.txt`, arrives and someone copies it over `artifact.txt` after you have already stored the login-service bytes. You still have `store/$digest`. What do you refuse to promote, and what do you record before `checkout.txt` itself can be promoted?

<details>
<summary>What the second name has to earn</summary>

Refuse the overwritten `artifact.txt`. Its checksum is no longer `digest`, so it is not the stored login-service bytes. Before `checkout.txt` can be promoted, checksum that file and store those bytes under the new checksum. A reused name is not a promotion. The same gate you just ran is the gate for the second file.

</details>

### Cleanup

Leave the workspace and remove it when the path is under `/tmp`.

**If you see** `refusing cleanup`, the workspace path did not match `/tmp/*`. The block does not remove it. Check `LAB_DIR` in this same shell. A path such as `/var/tmp/lab` takes that refusing branch and does not run `rm`.

**Before you run it.** The block changes to `/` first, so `rm` is not asked to delete the directory you are standing in. The `case` branch that runs `rm` is `/tmp/*`.

<details>
<summary>Concept hint for cleanup</summary>

The rehearsal directory was private and temporary. Removing it is safe when you still know it is the directory under `/tmp` that `mktemp` created. Any other path is left alone.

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

**What you should see and why.** The block prints `workspace removed`. The directory `mktemp` created is gone. The refusing branch is for a path outside `/tmp/*`, which this workspace is not.

### Transfer

This practises the outcome on a moved tag versus a digest. The exercise stored bytes under a checksum. A second environment that verifies an image digest cannot see this directory.

Someone pushes a rebuild to the tag `login-service:1`. You can read the digest of the image the cluster is running, and you still have the digest you promoted yesterday. What do you compare, and what do you do if the two values differ?

<details>
<summary>How you check the running image</summary>

Compare the running image's digest with the digest you promoted. The images page says tags can be moved and digests are fixed, so the tag `login-service:1` is not evidence that the cluster still has yesterday's bytes. If the digests differ, the running image is not the bytes you promoted. Do not pull that tag again and treat it as the promoted image. The exercise's stored file is the local stand-in for bytes named by a checksum. That checksum is not itself an image digest, and it is not a signature.

</details>

### Success criteria

- [ ] You can point to the glossary sentence that ends CI at a tested artifact, the sentence that deploys automatically into an acceptance environment, and the sentence that deploys finished software directly to production.
- [ ] You can say what a movable tag can do, what a digest does not do, and what Kubernetes assumes when the tag is omitted.
- [ ] You can name Trivy's targets and findings and Cosign's signing capability, and you can say why neither one proves a stored checksum, without having run either tool.
- [ ] You can match GitHub Actions to jobs on runners, GitLab CI to stages in a file at the project root, Jenkins to its use list, Tekton to a Task that executes as a Pod, and Argo Workflows to a container step.
- [ ] You can say what Recreate does on an upgrade, what a manual Pod delete does instead, why both RollingUpdate fields at 0 are refused, what a canary split across Deployments does not tell you, and why none of those facts is OpenGitOps principle 3.
- [ ] The original bytes are stored under the checksum, the changed working file was not copied into the promoted directory, the promoted file matches the stored checksum, `promoted/current` names that checksum, and the workspace directory is gone.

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
