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

- **Apply** the three CI/CD stopping points to a release path: determine which of continuous integration, continuous delivery, and continuous deployment has finished for a change, and which automated path has not started.
- **Apply** SHA-256 checksum identity in a local file-promotion exercise — store original bytes, refuse a distinct mismatch file, promote verified bytes with a promotion marker, and restore after tampering — and **distinguish** what Trivy scans and reports from what Cosign signs and verifies.
- **Distinguish** GitHub Actions, GitLab CI, Jenkins, Tekton Pipelines, and Argo Workflows by their run shapes (job dependencies, root stage files, `Jenkinsfile` stages and steps on an agent, Tasks as Pods, and container steps in a custom resource), and state the workflow uses Jenkins lists.
- **Compare** Kubernetes `Recreate` and `RollingUpdate` Deployment strategies (including `maxUnavailable`/`maxSurge`, canary splits across Deployments, `Recreate`'s manual-delete exception, and `revisionHistoryLimit: 0`) and **contrast** Pod replacement with OpenGitOps principle 3.
- **Decide** whether a container image tag or an immutable digest is the identity to promote, and build a checksum gate that refuses promotion when a candidate's bytes differ from the recorded identity.

## Why This Module Matters

**Hypothetical scenario:** A build job tests a release artifact and passes. An hour later, a rebuild overwrites the artifact under the same name, and a downstream deployment job promotes that name without checking what is inside. The name still matches, so the untested bytes ship.

[Module 1.1: Infrastructure as Code](/prerequisites/modern-devops/module-1.1-infrastructure-as-code/) establishes declarative definitions, and [Module 1.2: GitOps](/prerequisites/modern-devops/module-1.2-gitops/) introduces the OpenGitOps principles. This module connects those foundations to the delivery pipeline that turns a commit into running Pods.

This module separates two layers deliberately:

- **Production-stage reasoning** (the core sections, tool snapshot, decision guide, quiz, and transfer card) covers CI/CD stopping points, OCI image tags versus digests, security scanning versus cryptographic signing, CI/CD tool run shapes, and Kubernetes Deployment rollout strategies versus OpenGitOps principle 3.
- **Executed local promotion exercise** (the Hands-On Exercise) rehearses content-addressed byte identity and a promotion gate on local files using Bash and GNU coreutils. It does not install a CI product, run Trivy or Cosign, push to a container registry, or start a Kubernetes cluster.

## The Three Stopping Points: CI, Delivery, and Deployment

Every automated delivery pipeline begins with a commit and can stop at one of three distinct boundaries. Naming the boundary accurately tells you what automation has already verified and where human action or further automation is still required.

```text
commit --> CI checks --> tested artifact --> CD (acceptance) --> Continuous Deployment (production)
```

- **Continuous integration (CI)** is the practice of integrating code changes as regularly as possible and is a prerequisite for continuous delivery ([CNCF continuous integration](https://glossary.cncf.io/continuous-integration/index.md)). CI traditionally starts when changes are committed to source control and ends with a tested artifact ready to be consumed by a CD system. CI software automatically checks that changes merge cleanly on every commit, turning each commit into either a concrete failure or a viable release candidate. Stopping at CI keeps production untouched while catching integration errors early.
- **Continuous delivery (CD)** automates deployment of code changes into an acceptance environment, with procedures to test software before deployment and a way to roll back when needed ([CNCF continuous delivery](https://glossary.cncf.io/continuous-delivery/index.md)). CI comes first so changes merge cleanly before testing and deployment. Continuous delivery stops short of automatic production release, leaving the final production promotion decision to a human or explicit release gate.
- **Continuous deployment** automates the release of finished software all the way into production ([CNCF continuous deployment](https://glossary.cncf.io/continuous-deployment/index.md)). A change that passes the pipeline's automated checks moves through environments from test to production without a manual promotion step.

**Pause and predict:** A pull request merges, automated tests pass, and CI publishes a tested artifact. Later that afternoon, an engineer manually copies that artifact onto a production server. Which stopping point has finished, and which automated paths have not started?

<details>
<summary>Which stopping point the manual copy reaches</summary>

Continuous integration has finished because the pipeline produced a tested artifact. Copying the file by hand is a manual release step, even though the destination is production, so neither continuous delivery (automated deployment to acceptance) nor continuous deployment (automated release to production) has started.

</details>

## Artifact Identity: Tags, Digests, Scanning, and Signing

Once CI hands off a tested artifact, downstream stages need a reliable way to prove they are promoting the exact bytes that passed earlier checks. Reusing a human-readable name cannot give that proof.

### Tags versus immutable digests

In Kubernetes, container image references use a tag, a digest, or both ([Kubernetes images](https://kubernetes.io/docs/concepts/containers/images/)). Tags identify different versions of the same series of images, whereas digests are hashes of the image's content and uniquely identify a specific version. Because a tag can be moved later to point at different image bytes while a digest stays fixed, a tag is a mutable label and a digest is an immutable content identifier. If you omit a tag, Kubernetes assumes `:latest`. Kubernetes advises avoiding `:latest` in production because it makes tracking the running version and rolling back properly harder; specify a meaningful tag or a digest instead.

At the container format layer, the [OCI Image Specification v1.1.1 Content Descriptors](https://raw.githubusercontent.com/opencontainers/image-spec/v1.1.1/descriptor.md) define a required `digest` property of the form `<alg>:<encoded>` (compliant implementations must support SHA-256). When content is consumed via untrusted sources, retrieved bytes should be verified by independently calculating the digest and confirming it matches the descriptor's `digest`.

### Three distinct verification checks

Production pipelines rely on three separate verification mechanisms that beginners often conflate:

1. **Byte-identity verification (digest or checksum comparison)** confirms that the bytes in hand hash to the exact value recorded earlier. It catches silent rebuilds or tampering, but it says nothing about software vulnerabilities or who built the artifact.
2. **Security scanning (such as Trivy)** inspects a target for known security issues at the time of the scan ([Trivy v0.77.0 README](https://raw.githubusercontent.com/aquasecurity/trivy/v0.77.0/README.md)). A clean scan does not prove that a later artifact contains the same bytes as an earlier build or that a trusted identity signed it.
3. **Cryptographic signing and verification (such as Cosign)** signs OCI containers and other artifacts using Sigstore and verifies those signatures against a signing key or certificate identity ([Cosign v3.1.7 README](https://raw.githubusercontent.com/sigstore/cosign/v3.1.7/README.md), [cosign verify](https://raw.githubusercontent.com/sigstore/cosign/v3.1.7/doc/cosign_verify.md)). Cosign cautions to sign images by digest (`@sha256:...`) rather than by tag (`:latest`), because signing a mutable tag risks signing unintended bytes. Signature verification confirms that the expected key or certificate identity signed that digest; it does not prove which builder or source produced the image, nor that the image is free of vulnerabilities or misconfigurations.

The diagram below illustrates the byte-identity promotion gate — the specific check you will rehearse on local files in the Hands-On Exercise:

```mermaid
flowchart LR
  candidate[Candidate file] --> hash[Compute SHA-256 checksum]
  hash --> gate{Equals recorded digest?}
  gate -- No --> refuse[Refuse promotion]
  gate -- Yes --> promote[Copy stored bytes and write promotion marker]
```

**Lesson advice.** Promote container images by immutable digest when a downstream environment must verify it runs the exact bytes tested earlier. Treat byte-identity checks, vulnerability scanning, and cryptographic signature verification as complementary gates — passing one never substitutes for the other two.

## Tool Snapshot — as of 2026-12-20

**Snapshot as of 2026-12-20.** CI/CD products, release versions, and feature sets change fast; verify against the linked upstream documentation before relying on specifics.

The durable pipeline spine — triggers, ordered work, byte identity, scanning, and signing — stays stable even as tools evolve. The two tables below isolate current upstream tool specifics as of this snapshot date.

### CI and workflow run shapes

| Project | Pinned upstream source | Run shape (and listed uses for Jenkins) |
| --- | --- | --- |
| GitHub Actions | [understand-github-actions.md](https://raw.githubusercontent.com/github/docs/92b5c4d58ad626ce9babb7aef4e37f687f76f1ca/content/actions/get-started/understand-github-actions.md) (commit `92b5c4d`) | An event triggers a workflow containing one or more jobs. By default, jobs have no dependencies and run in parallel; when a job takes a dependency on another job, it waits for that job to complete. Each job runs on its own virtual machine runner or inside a container. |
| GitLab CI | [Get started with GitLab CI/CD](https://docs.gitlab.com/ci/) (captured 2026-12-20) | Configured by a `.gitlab-ci.yml` file at the project root. Pipelines consist of stages and jobs: stages (such as `build`, `test`, `deploy`) define the order of execution, and jobs specify the tasks in each stage. Runners run on physical machines or virtual instances and execute jobs locally or in containers. |
| Jenkins | [Jenkins Pipeline Handbook](https://raw.githubusercontent.com/jenkins-infra/jenkins.io/9ce5a8e73c121d710981378662ea1cdc8c3904b7/content/doc/book/pipeline/index.adoc) (commit `9ce5a8e`); [Jenkins README](https://raw.githubusercontent.com/jenkinsci/jenkins/jenkins-2.595/README.md) (`jenkins-2.595`) | A `Jenkinsfile` checked into source control defines a `pipeline` (Declarative `pipeline` with `agent`, `stages`, `stage`, and `steps`, or Scripted `node` blocks) that runs named stages of individual steps on a Jenkins node/agent. Common uses listed in the README: building projects, running tests to detect bugs early, static code analysis, and deployment. |
| Tekton Pipelines | [pipelines.md](https://raw.githubusercontent.com/tektoncd/pipeline/v1.19.0/docs/pipelines.md) (`v1.19.0`) | A Kubernetes `Pipeline` resource (required fields: `apiVersion`, `kind`, `metadata`, and `spec` with `tasks`; documented example `apiVersion: tekton.dev/v1beta1`) arranges `Tasks` in execution order, and each `Task` executes as a `Pod` on the Kubernetes cluster. |
| Argo Workflows | [README.md](https://raw.githubusercontent.com/argoproj/argo-workflows/v4.1.8/README.md) (`v4.1.8`) | Implemented as a Kubernetes Custom Resource Definition (CRD) for container-native workflows where each step is a container, modeled as a sequence of tasks or a directed acyclic graph (DAG). |

```mermaid
flowchart LR
  subgraph gha [Dependency-ordered jobs]
    b1[build-linux] --> pkg[package]
    b2[build-arm64] --> pkg
  end
  subgraph stages [Stage-ordered pipeline]
    s1[Build stage] --> s2[Test stage]
    s2 --> s3[Deploy stage]
  end
```

**Lesson advice.** Do not distinguish GitHub Actions from GitLab CI by where a job executes: both can run jobs on virtual machines or inside containers. Identify any CI/CD tool by its unit of orchestration — default-parallel dependency graph, root stage file, `Jenkinsfile` pipeline on an agent, Tasks-as-Pods, or container CRD steps — rather than by runner hosting.

### Security scanning and cryptographic signing

| Project | Pinned upstream source | Documented targets, scanners, or capabilities |
| --- | --- | --- |
| Trivy | [README.md](https://raw.githubusercontent.com/aquasecurity/trivy/v0.77.0/README.md) (`v0.77.0`) | Security scanner with explicit targets — container image, filesystem, remote git repository, virtual machine image, and Kubernetes — and scanners that detect OS packages and software dependencies (SBOM), known vulnerabilities (CVEs), IaC issues and misconfigurations, sensitive information and secrets, and software licenses. |
| Cosign | [README.md](https://raw.githubusercontent.com/sigstore/cosign/v3.1.7/README.md) and [cosign_verify.md](https://raw.githubusercontent.com/sigstore/cosign/v3.1.7/doc/cosign_verify.md) (`v3.1.7`) | Signs OCI containers and other artifacts using Sigstore (default keyless signing via Fulcio CA and Rekor transparency log, encrypted keypairs, hardware/KMS, or bring-your-own PKI), and stores and verifies signatures in an OCI registry. `cosign verify` validates signatures and claims (such as `--certificate-identity` and `--certificate-oidc-issuer`, or `--key`). |

## Deployment Strategies and OpenGitOps Principle 3

Producing and verifying an artifact is only half of delivery. Once a manifest references the new image digest, Kubernetes must replace running Pods, and your delivery architecture determines how that manifest reaches the cluster in the first place.

### Recreate versus RollingUpdate

A Deployment's `.spec.strategy.type` controls how old Pods are replaced by new ones ([Kubernetes Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)). The two types are `Recreate` and `RollingUpdate` (`RollingUpdate` is the default).

- **Recreate** terminates all existing Pods immediately on an upgrade and awaits successful removal before creating any Pod of the new revision. That guarantees old and new revisions never overlap during an upgrade, at the cost of a service availability gap. **Critical exception:** this termination-before-creation guarantee applies only to upgrades. If someone manually deletes a Pod, the ReplicaSet controls its lifecycle and creates a replacement immediately, even while the deleted Pod is still `Terminating`. If your workload requires a strict "at most" Pod guarantee, consider a `StatefulSet` instead.
- **RollingUpdate** gradually scales down old ReplicaSets while scaling up the new one so both revisions overlap during the rollout. Two optional fields bound that overlap, and each defaults to `25%`:
  - `maxUnavailable` caps how many Pods can be unavailable during the update (percentages round **down**). At `30%`, the old ReplicaSet can scale down immediately to `70%` of desired Pods, keeping at least `70%` available.
  - `maxSurge` caps how many Pods can exist above the desired count (percentages round **up**). At `30%`, the new ReplicaSet can scale up immediately so old plus new non-terminating Pods do not exceed `130%` of desired Pods. Kubernetes does not count terminating Pods in that bound, so total Pods and resource consumption can temporarily exceed `replicas + maxSurge` until terminating Pods finish their termination grace period.
  - **Mutual-zero refusal:** `maxUnavailable` cannot be `0` when `maxSurge` is `0` (and vice versa). If neither old capacity can shrink nor new Pods can surge above the desired count, the rollout has no opening to replace even one Pod.

**Pause and predict:** A Deployment runs 10 desired Pods using `RollingUpdate` with `maxUnavailable: 30%` and `maxSurge: 30%`. At the start of a rollout, what is the minimum number of available Pods Kubernetes keeps, and what is the maximum total of old plus new Pods allowed during the update?

<details>
<summary>Availability floor and surge ceiling during the rollout</summary>

With `maxUnavailable` at `30%`, the old ReplicaSet can scale down immediately to `70%` of desired Pods, keeping at least `7` Pods available at all times. With `maxSurge` at `30%`, the new ReplicaSet can scale up immediately so old plus new non-terminating Pods do not exceed `130%` of desired Pods — at most `13` non-terminating Pods at once (terminating Pods are excluded from that bound and can temporarily push total Pods higher until their termination grace period expires). When a percentage does not yield a whole number, `maxUnavailable` rounds down and `maxSurge` rounds up.

</details>

### Canary splits and revision history

Kubernetes Deployments do not have a built-in traffic-percentage field for canaries. To roll a release out to a subset of users or servers using Deployments, create **multiple Deployments — one per release** — following the canary pattern ([Kubernetes Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)).

A Deployment stores its rollout history in its controlled ReplicaSets, bounded by `.spec.revisionHistoryLimit` (default `10`). A new revision is created only when the Pod template changes — scaling a Deployment does not create a revision — and rolling back restores an earlier Pod template. Setting `.spec.revisionHistoryLimit` to `0` instructs Kubernetes to clean up all old ReplicaSets with `0` replicas once the Deployment reaches a complete state, which leaves that Deployment unable to roll back. Even at `0`, a rollout still creates a new ReplicaSet before removing the old one, and a Deployment that never reaches a complete state (such as crash-looping Pods across repeated updates) can temporarily retain more ReplicaSets than the configured limit.

### Contrasting Pod replacement with OpenGitOps principle 3

[OpenGitOps Principles v1.0.0](https://raw.githubusercontent.com/open-gitops/documents/v1.0.0/PRINCIPLES.md) state that desired state must be declarative, versioned and immutable, pulled automatically, and continuously reconciled. **Principle 3 (Pulled Automatically)** requires that software agents automatically pull desired-state declarations from the source of truth.

Deployment strategy and principle 3 answer completely different questions:

- **OpenGitOps principle 3** asks *how the cluster obtains desired state*: does a software agent automatically read declarations from the versioned source, or did an external CI job push a manifest directly to the cluster API?
- **Deployment strategy** asks *how Kubernetes replaces Pods* after a declaration is applied: `Recreate`, `RollingUpdate`, or separate canary Deployments.

A CI pipeline pushing a `RollingUpdate` manifest to the cluster API still violates principle 3; an in-cluster agent pulling a `Recreate` manifest from Git satisfies principle 3.

## Patterns and Decision Guide

**Lesson advice.** Combine the mechanisms above into three durable pipeline practices:

1. **Record content identity once, gate every promotion against it.** Compute and store the artifact's digest at build time, keep scanning (Trivy) and signature verification (Cosign) as independent checks, and promote only bytes whose digest matches the recorded value.
2. **Choose the stopping point that matches your rollback confidence.** Automate through acceptance (continuous delivery) when a human release sign-off is required; advance to continuous deployment only when automated tests and rollback controls cover production risk.
3. **Decouple declaration delivery from Pod replacement.** Decide whether an agent pulls declarations (OpenGitOps principle 3) independently of how the Deployment trades availability against overlap during Pod replacement.

| Decision | When to choose it | Tradeoff you accept |
| --- | --- | --- |
| Stop at CI vs. Continuous Delivery vs. Continuous Deployment | Stop at CI for tested release candidates; use Delivery for automated acceptance with manual production sign-off; use Deployment for automated production releases. | Stopping earlier adds manual release overhead; full automation to production requires strong automated checks and rollback readiness. |
| Pin digest vs. meaningful tag | Pin an immutable digest when downstream stages must guarantee identical bytes; use a meaningful tag only when human readability suffices and tag movement is controlled. | Digests are less readable than tags (though both can be written together), whereas mutable tags can shift underneath a deployment. |
| `Recreate` vs. `RollingUpdate` vs. Canary Deployments | Choose `Recreate` when revisions must never coexist during an upgrade; `RollingUpdate` (default) to keep serving continuously; multiple Deployments to expose a canary to a subset of users or servers. | `Recreate` introduces an upgrade availability gap; `RollingUpdate` overlaps versions and needs nonzero `maxUnavailable` or `maxSurge`; canaries require managing one Deployment per release. |
| Agent pull (OpenGitOps principle 3) vs. CI push | Use an agent pull when the cluster should fetch versioned desired state from the source of truth automatically. | Requires operating and monitoring an in-cluster reconciliation agent instead of a one-shot CI apply step. |

## Did You Know?

On the GNU coreutils userland used in this module's exercise, `sha256sum` defaults to text mode and produces the exact same checksum as binary mode (`--binary`) ([Debian sha256sum(1)](https://manpages.debian.org/bookworm/coreutils/sha256sum.1.en.html)).

## Common Mistakes

| Mistake | What breaks | Fix |
| --- | --- | --- |
| Relying on a Trivy scan as byte identity or signature proof | A scan reports known issues (CVEs, misconfigurations, secrets) on a target at scan time; it proves neither byte equality with an earlier build nor who signed the image. | Pin and compare the OCI digest for byte identity, and run `cosign verify` to check cryptographic signatures. |
| Omitting the image tag in a production manifest | Kubernetes assumes `:latest`, making the running version harder to track and roll back. | Always specify an immutable digest or an intentional version tag. |
| Expecting `Recreate` to prevent overlap on a manual Pod delete | Termination-before-creation applies only to Deployment upgrades; on a manual delete, the ReplicaSet creates a replacement immediately while the old Pod is still `Terminating`. | Treat `Recreate` as an upgrade-only guarantee; consider a `StatefulSet` for an "at most" Pod count. |
| Setting `revisionHistoryLimit: 0` to tidy `kubectl get rs` | After the Deployment completes, Kubernetes deletes all old zero-replica ReplicaSets, leaving no stored Pod template history for rollback. | Keep a positive limit (default `10`) whenever in-cluster rollback must stay available. |
| Calling a CI runner's cluster apply "OpenGitOps pull" | Pushing a manifest from a CI job is still an external apply, not an automatic pull from the source of truth. | Verify OpenGitOps principle 3 by identifying the software agent that pulls declarations automatically from the source. |

## Quiz

<details>
<summary>1. A repository runs automated builds and tests on every merge and automatically deploys passing builds to a staging acceptance environment, while production releases wait for a release manager's approval. Which stopping point has finished, which automated path has not started, and why is CI still required?</summary>

Continuous delivery has finished because passing changes are automatically deployed to an acceptance environment with testing before deployment. Continuous deployment has not started because production release still waits for manual approval rather than proceeding automatically. Continuous integration remains the prerequisite because code changes must merge cleanly and produce a tested artifact before delivery can deploy them.

</details>

<details>
<summary>2. A pipeline scans an image tagged app:1.4 with Trivy and finds zero critical CVEs. An hour later, someone pushes a new build to app:1.4, and a release job deploys app:1.4 relying on the earlier Trivy report. Why is that report insufficient, what proves byte identity, and what would Cosign verify?</summary>

A Trivy scan reports findings (such as known vulnerabilities or misconfigurations) on a target at scan time; it does not guarantee that a mutable tag still points to the same bytes an hour later. Byte identity is proven by promoting and comparing the immutable OCI image digest (`@sha256:...`), which stays fixed even if a tag moves. Cosign adds cryptographic signature verification against a signing key or certificate identity and transparency log, confirming who signed that digest — which is still distinct from scanning for CVEs.

</details>

<details>
<summary>3. Match each CI/CD or workflow tool to its run shape, and explain why knowing a job runs in a container does not separate the first two tools: (a) two build jobs have no dependencies and run in parallel while a packaging job waits on both; (b) a single YAML file at the project root groups jobs into ordered build, test, and deploy stages; (c) a declarative pipeline-as-code file checked into source control allocates an agent and runs named stage blocks of steps; (d) a Kubernetes Pipeline resource executes each Task as a Pod; (e) a Kubernetes custom resource orchestrates container steps as a DAG.</summary>

(a) **GitHub Actions**: by default jobs have no dependencies and run in parallel, and a job with a dependency waits for that job to complete. (b) **GitLab CI**: a `.gitlab-ci.yml` file at the project root organizes jobs into stages that define the order of execution. (c) **Jenkins**: a `Jenkinsfile` models a pipeline of named `stage` blocks containing `steps` executed on a Jenkins node/agent (commonly used for building projects, running tests, static code analysis, and deployment). (d) **Tekton Pipelines**: each `Task` in a Kubernetes `Pipeline` executes as a `Pod`. (e) **Argo Workflows**: implemented as a Kubernetes CRD where each step is a container in a sequence or DAG. Execution environment does not separate GitHub Actions from GitLab CI because both can run jobs on virtual machines or inside containers.

</details>

<details>
<summary>4. A stateful legacy worker uses a Deployment with strategy type Recreate so v1 and v2 never run together during upgrades. Weeks later, an operator manually deletes a stuck Pod and sees two Pods briefly overlap while the old one is Terminating. Why did Recreate allow that overlap, and which controller addresses an at-most guarantee?</summary>

`Recreate` guarantees Pod termination before creation only during Deployment upgrades. On a manual Pod delete, the ReplicaSet owns the lifecycle and creates a replacement Pod immediately, even while the deleted Pod is still `Terminating`. When a workload requires an "at most" Pod guarantee outside upgrades, Kubernetes recommends considering a `StatefulSet`.

</details>

<details>
<summary>5. A team wants new Pods running before any old Pod is removed during a RollingUpdate, and sets both maxUnavailable and maxSurge to 0. Why does Kubernetes refuse that configuration, which setting opens the path they want, how would they run a canary for a subset of users with Deployments, and how does this relate to OpenGitOps principle 3?</summary>

Kubernetes forbids setting both `maxUnavailable` and `maxSurge` to `0` because the old ReplicaSet cannot shrink below desired capacity and the new ReplicaSet cannot surge above it, leaving no opening to swap Pods. To start new Pods before removing old ones, keep `maxUnavailable: 0` and set `maxSurge` greater than `0`. For a canary using Deployments, run multiple Deployments — one per release — serving a subset of users or servers. None of these strategy settings satisfies OpenGitOps principle 3, which is about software agents automatically pulling desired-state declarations from their source, not how a Deployment replaces Pods after a declaration is applied.

</details>

<details>
<summary>6. To keep manifests short and kubectl get rs tidy, an engineer omits image tags and sets revisionHistoryLimit to 0. When a broken build ships, what tag did Kubernetes assume, and why can the Deployment not roll back once the rollout completes?</summary>

Omitting the image tag causes Kubernetes to assume `:latest`, making it harder to track which version is running and roll back cleanly. Setting `.spec.revisionHistoryLimit` to `0` cleans up all old zero-replica ReplicaSets once the Deployment reaches a complete state; because Deployment revision history lives in those old ReplicaSets, the Deployment can no longer roll back to an earlier Pod template.

</details>

## Hands-On Exercise

**Exercise scope (local rehearsal vs. production):** In this exercise you build and test a local content-addressed promotion gate for a text file (`artifact.txt`) using Bash and GNU coreutils. You will store original bytes under their SHA-256 checksum, refuse a **distinct mismatch file** (`mismatch.txt`) without overwriting the original, promote the stored bytes with a **distinct promotion marker** (`promoted/promotion.marker`), and restore both the promoted file and marker after tampering.

This local rehearsal practices the byte-identity gate mechanism only. It does **not** run Trivy, Cosign, a CI server, a container registry, or a Kubernetes cluster. A bare checksum from `sha256sum` is not an OCI image digest (which carries an algorithm prefix like `sha256:`) and is not a cryptographic signature.

### Shell and tools

Use Bash and GNU coreutils so the long options below work as written. Run every block in the **same Bash shell** so `LAB_DIR` and `digest` carry across blocks.

Documented tools used in these blocks:

- [bash(1)](https://man7.org/linux/man-pages/man1/bash.1.html): `cd`, `printf`, `test`, `if`, `elif`, `false`, `[[ ... ]]`, command substitution, `&&`, `||`, and `>` redirection (`false` returns a nonzero exit status).
- [mktemp(1)](https://manpages.debian.org/bookworm/coreutils/mktemp.1.en.html): `--directory` creates a directory; `--tmpdir=DIR` places the template under `DIR`.
- [mkdir(1)](https://manpages.debian.org/bookworm/coreutils/mkdir.1.en.html): `--parents` creates parent directories as needed.
- [sha256sum(1)](https://manpages.debian.org/bookworm/coreutils/sha256sum.1.en.html): prints SHA-256 checksums (`<checksum>  <filename>` in default text mode; identical to binary mode on GNU systems).
- [cut(1)](https://manpages.debian.org/bookworm/coreutils/cut.1.en.html): `--delimiter` sets the field separator and `--fields` selects fields.
- [cp(1)](https://manpages.debian.org/bookworm/coreutils/cp.1.en.html): copies source files to destinations.
- [rm(1)](https://manpages.debian.org/bookworm/coreutils/rm.1.en.html): `--recursive` removes directories and their contents.

Try the concept and approach hints before opening each command hint, and resolve any error before moving to the next task.

### Setup

Create an isolated workspace under `/tmp`, initialize `store` and `promoted` directories, and write the tested release candidate `artifact.txt`.

**If setup fails**, verify `/tmp` exists and is writable. If you open a new shell mid-exercise and lose `LAB_DIR` or `digest`, start cleanly from Setup and Task 1.

**Before you run it.** Open one Bash session that you will keep for all tasks and Cleanup.

<details>
<summary>Concept hint for setup</summary>

An isolated temporary directory keeps practice artifacts out of any Git repository. Separate `store` and `promoted` directories distinguish archived build bytes from what is currently promoted.

</details>

<details>
<summary>Approach hint for setup</summary>

Create a new `md13-ci.` directory under `/tmp` with `mktemp`, change into it, clear any existing `digest` variable, create `store` and `promoted`, write `login-service v1` (with a trailing newline) to `artifact.txt`, and print `LAB_DIR`.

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

**Check your setup.** Confirm `pwd` matches the printed `LAB_DIR`, `artifact.txt` contains `login-service v1`, and `promoted` is empty.

### Task 1. Store the original bytes under their checksum

Compute the SHA-256 checksum of `artifact.txt`, save it in `expected.sha256`, and archive the original bytes under `store/$digest/artifact.txt`. Leave `promoted/` empty for now.

**Predict.** After storing `artifact.txt` inside `store/$digest/`, suppose a later job produces a different file with updated contents. Why does keeping the original under `store/$digest/` protect your ability to promote the tested release?

<details>
<summary>Why content-addressed storage preserves the tested release</summary>

Storing the bytes under their SHA-256 directory isolates the exact tested copy from any later candidate file. Hashing `store/$digest/artifact.txt` later reproduces the same `$digest` as long as the stored file is untouched.

</details>

**If `$digest` is empty**, confirm `artifact.txt` exists in `$LAB_DIR` and check `expected.sha256` before rerunning Task 1.

**Before you run it.** Confirm `artifact.txt` holds `login-service v1` and both `store` and `promoted` are empty.

<details>
<summary>Concept hint for storing bytes</summary>

Content-addressed storage names the archive path after the checksum of its bytes, binding the archive location directly to the file's content.

</details>

<details>
<summary>Approach hint for storing bytes</summary>

Run `sha256sum` on `artifact.txt` into `expected.sha256`, extract field 1 into `digest`, create `store/$digest`, copy `artifact.txt` there, and print `stored digest` followed by `$digest`.

</details>

<details>
<summary>Command hint for storing bytes</summary>

```bash
sha256sum artifact.txt > expected.sha256
digest=$(cut --delimiter=' ' --fields=1 expected.sha256)
mkdir --parents "store/$digest"
cp artifact.txt "store/$digest/artifact.txt"
printf '%s\n' "stored digest"
printf '%s\n' "$digest"
```

</details>

**Check your result.** Confirm `stored digest` and a 64-character hex checksum printed, `store/$digest/artifact.txt` holds `login-service v1`, and neither `promoted/artifact.txt` nor `promoted/promotion.marker` exists.

### Task 2. Refuse a distinct mismatch file

Create a **distinct mismatch file** (`mismatch.txt`) containing `login-service v2` so `artifact.txt` remains untouched. Compute `mismatch.txt`'s checksum and run a promotion gate that copies the file and writes `promoted/promotion.marker` only if the checksum matches `$digest`.

**Predict.** `mismatch.txt` contains `login-service v2` instead of `login-service v1`. Will its checksum match `$digest`, and should `promoted/promotion.marker` exist after this block runs?

<details>
<summary>What the gate should do with the mismatch file</summary>

No. Because `login-service v2` differs from `login-service v1`, `sha256sum` outputs a different checksum. The gate must take the refusal branch, print `promotion refused`, and leave both `promoted/artifact.txt` and `promoted/promotion.marker` absent while `artifact.txt` remains untouched.

</details>

**If `promoted/` is not empty**, you may have run Task 3 before Task 2; start a clean workspace from Setup and Task 1 to observe refusal on an empty `promoted/` directory. If `$digest` is empty, rerun Task 1 (because `artifact.txt` was never overwritten, Task 1 still has the original file).

**Before you run it.** Confirm `store/$digest/artifact.txt` holds `login-service v1` and `promoted/` is empty.

<details>
<summary>Concept hint for the refusal gate</summary>

A promotion gate tests candidate content equality against the recorded identity before touching the promotion directory or writing any promotion marker.

</details>

<details>
<summary>Approach hint for the refusal gate</summary>

Write `login-service v2` into `mismatch.txt`, hash it into `mismatch.sha256`, extract field 1 into `candidate`, and compare `$candidate` with `$digest`. Copy and write `promoted/promotion.marker` only when `$digest` is nonempty and equal to `$candidate`; otherwise print `promotion refused`.

</details>

<details>
<summary>Command hint for the refusal gate</summary>

```bash
printf 'login-service v2\n' > mismatch.txt
sha256sum mismatch.txt > mismatch.sha256
candidate=$(cut --delimiter=' ' --fields=1 mismatch.sha256)
if test -n "$digest" && test "$digest" = "$candidate"
then
  cp mismatch.txt promoted/artifact.txt &&
  printf '%s\n' "$digest" > promoted/promotion.marker &&
  printf '%s\n' "promoted"
else
  printf '%s\n' "promotion refused"
fi
```

</details>

**Check your result.** Confirm `promotion refused` printed, `promoted/artifact.txt` and `promoted/promotion.marker` are both absent, `mismatch.txt` holds `login-service v2`, and `artifact.txt` still holds `login-service v1`.

### Task 3. Promote the stored bytes and write the promotion marker

Copy the archived original from `store/$digest/artifact.txt` into `promoted/artifact.txt`, verify the promoted copy's checksum against `$digest`, and write `$digest` into the **distinct promotion marker** (`promoted/promotion.marker`) only when the verification succeeds.

**Predict.** If you accidentally copied `mismatch.txt` into `promoted/artifact.txt` before running the checksum check, what would the verification test do, and would `promoted/promotion.marker` be written?

<details>
<summary>How verification guards the promotion marker</summary>

Hashing `promoted/artifact.txt` would yield Task 2's mismatched checksum, failing `test "$promoted_sum" = "$digest"`. The block would print `checksum mismatch`, exit nonzero, and skip writing `promoted/promotion.marker`.

</details>

**If you see `checksum mismatch`**, check whether `cp`, `sha256sum`, or `cut` printed an error, and verify that `$digest` matches `expected.sha256` and the checksum of `store/$digest/artifact.txt`.

**Before you run it.** Confirm `store/$digest/artifact.txt` holds `login-service v1`, `mismatch.txt` exists separately, and `promoted/` is empty.

<details>
<summary>Concept hint for verified promotion</summary>

Pull bytes from the immutable store, verify the destination copy independently, and treat the promotion marker as an output that is written only after verification passes.

</details>

<details>
<summary>Approach hint for verified promotion</summary>

Check that `$digest` is nonempty, copy `store/$digest/artifact.txt` to `promoted/artifact.txt`, hash the promoted copy into `promoted.sha256`, extract `promoted_sum`, and confirm it equals `$digest`. Only in the `then` branch, write `$digest` to `promoted/promotion.marker` and print `promoted stored bytes`; otherwise print `checksum mismatch` and run `false`.

</details>

<details>
<summary>Command hint for verified promotion</summary>

```bash
if test -n "$digest" &&
   cp "store/$digest/artifact.txt" promoted/artifact.txt &&
   sha256sum promoted/artifact.txt > promoted.sha256 &&
   promoted_sum=$(cut --delimiter=' ' --fields=1 promoted.sha256) &&
   test "$promoted_sum" = "$digest"
then
  printf '%s\n' "$digest" > promoted/promotion.marker &&
  printf '%s\n' "promoted stored bytes"
else
  printf '%s\n' "checksum mismatch"
  false
fi
```

</details>

**Check your result.** Confirm `promoted stored bytes` printed, `promoted/artifact.txt` matches `store/$digest/artifact.txt`, and `promoted/promotion.marker` contains `$digest`.

### Task 4. Detect tampering and restore bytes and marker

Simulate post-promotion drift by overwriting `promoted/artifact.txt` with `login-service v2` and writing `stale-marker` into `promoted/promotion.marker`. Detect the mismatch against `$digest`, copy the stored bytes back, verify the restored copy, and rewrite `promoted/promotion.marker` to `$digest`.

**Predict.** Suppose someone overwrites `promoted/artifact.txt` with `login-service v2` and leaves `promoted/promotion.marker` alone so it still holds `$digest`. Does checking only the marker catch the tampering, or must you hash `promoted/artifact.txt`?

<details>
<summary>Why the marker alone cannot prove the bytes are intact</summary>

Reading `promoted/promotion.marker` alone misses the tampering because the marker is just a text record of what was promoted earlier. Only recomputing `sha256sum promoted/artifact.txt` and comparing it against `$digest` detects that the artifact bytes changed.

</details>

**If you see `overwrite did not change checksum`**, inspect `promoted/artifact.txt` and `tampered.sha256` to confirm the file was actually changed. For `missing checksum`, check `$digest` and `tampered.sha256`. For `checksum mismatch`, verify `store/$digest/artifact.txt` still matches `expected.sha256`.

**Before you run it.** Confirm Task 3 succeeded so `promoted/artifact.txt` and `promoted/promotion.marker` are in place before you intentionally corrupt them.

<details>
<summary>Concept hint for restore</summary>

A promotion marker records which digest was promoted, not the artifact bytes themselves. True recovery replaces the corrupted artifact from the content-addressed store, re-verifies its checksum, and updates the marker only after the restored bytes pass.

</details>

<details>
<summary>Approach hint for restore</summary>

Overwrite `promoted/artifact.txt` with `login-service v2` and `promoted/promotion.marker` with `stale-marker`. Hash `promoted/artifact.txt` into `tampered.sha256` and extract `tampered`. Fail if either checksum is empty or if they still match; otherwise restore from `store/$digest/artifact.txt`, hash into `restored.sha256`, verify equality with `$digest`, rewrite `promoted/promotion.marker`, and print `bytes restored`.

</details>

<details>
<summary>Command hint for restore</summary>

```bash
printf 'login-service v2\n' > promoted/artifact.txt
printf '%s\n' "stale-marker" > promoted/promotion.marker
sha256sum promoted/artifact.txt > tampered.sha256
tampered=$(cut --delimiter=' ' --fields=1 tampered.sha256)
if test -z "$digest" || test -z "$tampered"
then
  printf '%s\n' "missing checksum"
  false
elif test "$tampered" = "$digest"
then
  printf '%s\n' "overwrite did not change checksum"
  false
elif cp "store/$digest/artifact.txt" promoted/artifact.txt &&
     sha256sum promoted/artifact.txt > restored.sha256 &&
     restored=$(cut --delimiter=' ' --fields=1 restored.sha256) &&
     test "$restored" = "$digest"
then
  printf '%s\n' "$digest" > promoted/promotion.marker &&
  printf '%s\n' "bytes restored"
else
  printf '%s\n' "checksum mismatch"
  false
fi
```

</details>

**Check your result.** Confirm `bytes restored` printed, `promoted/artifact.txt` again matches `store/$digest/artifact.txt`, and `promoted/promotion.marker` again contains `$digest`.

### Stretch. Promote a second service artifact

Suppose a new service file, `checkout.txt`, arrives and someone tries to pass it through the gate while `$digest` still holds `login-service v1`'s checksum. What happens at the gate, and what must be recorded before `checkout.txt` can be promoted without disturbing `login-service`'s stored copy?

<details>
<summary>What a second artifact must earn before promotion</summary>

Because `checkout.txt` hashes to a different SHA-256 value than `$digest`, the existing gate refuses promotion. To promote `checkout.txt`, compute its own SHA-256 checksum, store its bytes under `store/<checkout-digest>/`, and verify against that recorded digest before writing a promotion marker for it — leaving `store/$digest/artifact.txt` intact.

</details>

### Cleanup

Remove the temporary workspace created in Setup after validating its parent path, name pattern, and directory type.

**If you see `refusing cleanup`**, verify `LAB_DIR` in your current shell matches the exact `/tmp/md13-ci.????????` path printed during Setup.

**Before you run it.** Confirm `LAB_DIR` still holds the Setup path; the block runs `cd /` before removing `$LAB_DIR`.

<details>
<summary>Concept hint for cleanup</summary>

Guarding `rm --recursive` against an unexpected path, empty variable, or symbolic link prevents accidental deletion outside the exercise workspace.

</details>

<details>
<summary>Approach hint for cleanup</summary>

Check that `${LAB_DIR%/*}` equals `/tmp`, `${LAB_DIR##*/}` matches `md13-ci.????????`, and `$LAB_DIR` is a real directory (not a symlink). Change to `/`, remove `$LAB_DIR` recursively, and print `workspace removed`; otherwise print `refusing cleanup` and exit nonzero.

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
  false
fi
```

</details>

**Check your result.** Confirm `workspace removed` printed and the directory Setup created no longer exists.

### Transfer: From local checksums to production image digests

This card practices the fifth learning outcome: deciding whether a container image tag or an immutable digest is the identity to promote.

**Hypothetical scenario:** A production cluster runs an image deployed using the tag `login-service:1`, with no shared filesystem to your local exercise. Overnight, someone pushes a rebuild to `login-service:1`. You have yesterday's promoted image digest (`sha256:...`) and can inspect the digest of the image currently running in the cluster. What must you verify about the two digests before comparing them, what do you do if matching-object digests still differ, and what extra checks would Trivy and Cosign perform beyond that digest comparison?

<details>
<summary>How to verify the running production image</summary>

First confirm both digests identify the same OCI object: a multi-platform [OCI image index](https://raw.githubusercontent.com/opencontainers/image-spec/v1.1.1/image-index.md) points to separate platform-specific image manifests, each with its own digest, so if promotion recorded an index digest, resolve it to the manifest digest for the Pod's platform before comparing. Once both digests refer to the same OCI object, compare the running image's digest (`sha256:...`) against yesterday's promoted digest. Because a tag can be moved while a digest stays fixed, seeing `login-service:1` proves nothing about the running bytes. If those same-object digests differ, the cluster is not running yesterday's promoted bytes — do not re-pull the mutable tag as a fix; roll out or pin the exact promoted digest instead. Unlike the local `sha256sum` rehearsal, an OCI image digest uses an algorithm prefix (`sha256:`), and digest equality alone still does not replace Trivy (scanning the image for CVEs, misconfigurations, or secrets) or Cosign (verifying that an expected key or certificate identity signed that digest). If the release signed only the index, Cosign won't find that signature at the platform manifest's digest, or vice versa (Cosign v3.1.7 README, “Storage Specification”).

</details>

### Success criteria

- [ ] You can classify a release path by stopping point (continuous integration, continuous delivery, or continuous deployment) and name which automated path has not started.
- [ ] You can explain why an immutable OCI digest replaces a movable tag (or omitted `:latest` tag) for promotion identity, and separate byte-identity checks from Trivy scanning and Cosign signature verification.
- [ ] You can distinguish GitHub Actions, GitLab CI, Jenkins, Tekton Pipelines, and Argo Workflows by their run shapes and state Jenkins's listed workflow uses.
- [ ] You can compare `Recreate` and `RollingUpdate` (including `maxUnavailable`/`maxSurge`, canary Deployments, `Recreate`'s manual-delete exception, and `revisionHistoryLimit: 0`) and contrast Pod replacement with OpenGitOps principle 3.
- [ ] Your local rehearsal stored `artifact.txt` under `store/$digest/`, refused `mismatch.txt` without overwriting `artifact.txt` or writing `promoted/promotion.marker`, promoted the verified bytes with `promoted/promotion.marker`, restored both after tampering, and removed `$LAB_DIR` cleanly.

## Sources

- [CNCF glossary: continuous integration](https://glossary.cncf.io/continuous-integration/index.md)
- [CNCF glossary: continuous delivery](https://glossary.cncf.io/continuous-delivery/index.md)
- [CNCF glossary: continuous deployment](https://glossary.cncf.io/continuous-deployment/index.md)
- [Kubernetes images](https://kubernetes.io/docs/concepts/containers/images/)
- [OCI image descriptor v1.1.1](https://raw.githubusercontent.com/opencontainers/image-spec/v1.1.1/descriptor.md)
- [OCI image index v1.1.1](https://raw.githubusercontent.com/opencontainers/image-spec/v1.1.1/image-index.md)
- [Trivy v0.77.0 README](https://raw.githubusercontent.com/aquasecurity/trivy/v0.77.0/README.md)
- [Cosign v3.1.7 README](https://raw.githubusercontent.com/sigstore/cosign/v3.1.7/README.md)
- [Cosign v3.1.7 cosign verify](https://raw.githubusercontent.com/sigstore/cosign/v3.1.7/doc/cosign_verify.md)
- [GitHub Actions introduction at 92b5c4d](https://raw.githubusercontent.com/github/docs/92b5c4d58ad626ce9babb7aef4e37f687f76f1ca/content/actions/get-started/understand-github-actions.md)
- [GitLab CI/CD getting started](https://docs.gitlab.com/ci/)
- [Jenkins Pipeline Handbook at 9ce5a8e](https://raw.githubusercontent.com/jenkins-infra/jenkins.io/9ce5a8e73c121d710981378662ea1cdc8c3904b7/content/doc/book/pipeline/index.adoc)
- [Jenkins README at jenkins-2.595](https://raw.githubusercontent.com/jenkinsci/jenkins/jenkins-2.595/README.md)
- [Tekton Pipelines v1.19.0](https://raw.githubusercontent.com/tektoncd/pipeline/v1.19.0/docs/pipelines.md)
- [Argo Workflows v4.1.8 README](https://raw.githubusercontent.com/argoproj/argo-workflows/v4.1.8/README.md)
- [Kubernetes Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)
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
