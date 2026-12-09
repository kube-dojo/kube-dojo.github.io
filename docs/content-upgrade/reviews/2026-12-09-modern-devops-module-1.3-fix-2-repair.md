# Modern DevOps 1.3 fix-2 repair

The lead for turn-kd-41 ruled that this repair is not a child of the settled fix-round-1 task. That task still holds an unadjudicated verdict flip, so it cannot be a parent inventory. The open flip therefore has nothing to adjudicate. This seed was built with no `--parent-seed` and no `--prior-verdicts`. Nothing carries. The section-2 round that follows re-verifies every claim. Batch 1 owns the whole-page omission census.

The repaired page is [Module 1.3](../../../src/content/docs/prerequisites/modern-devops/module-1.3-cicd-pipelines.md). Its Git blob is `618f2eeb85bd1bbdc07062f5143a786c30523d47` and its SHA-256 is `3e2afd10d4208a10a76a1c704944055d2ef83ab3bb695577e7b5508e0bd1514d`, committed at `66148266fc034283589f7b3cfc52231ea53146d9`. The [seed](../../citation-seeds/prerequisites-modern-devops-module-1.3-cicd-pipelines.json) proposes 290 claims, including nine labelled advice claims, against 28 source snapshots. All 21 external captures keep the snapshot digests from the fix-1 seed. The packet accepted those claims with no literal or cited-link waiver. The [lab proof](../../../scripts/labs/proofs/md-1.3-cicd-pipelines.json) binds the new page digest. Its six Bash blocks are unchanged.

Grok 4.7 (xAI) authored the page repair and the seed. The source verifier remains Claude Opus 5.5 (Anthropic), outside the author family. Prior judgments below are quoted from the [fix-round-1 record](2026-12-09-modern-devops-module-1.3-fix-round-1-round-record.md) and are not inputs to this seed.

## Class census

Class 1 is a claim about this lesson's own exercise, summary, or structure whose candidate cannot show that fact. Class 2 is a product choice whose criteria overlap.

| Member | Prior judgment | Disposition |
| --- | --- | --- |
| MD13-C015 | UNSUPPORTED | Changed. The module and principle sentences stay MD13-C015. The exercise-scope sentences are the new claim MD13-C295, bound to this page and the pinned Bash and GNU manuals. |
| MD13-C030 | UNSUPPORTED | Changed. The summary now states the stopping point, and its only candidates are the three CNCF glossaries. |
| MD13-C001, C002, C003, C004, C005, C006, C014, C045, C081, C112, C124, C126, C128, C141, C143, C145, C159, C161, C163, C181, C183, C185, C201, C203, C205, C233, C238, C240, C242, C256 | SUPPORTED | Already free of the defect. Each is a label or heading the fix-1 repair record lists, and the text and candidate are unchanged. |
| MD13-G001 | CONTRADICTED | Changed. The choice uses a requirement each pinned page states, and it says not to choose by a virtual-machine runner or a container. |
| MD13-G003 | SUPPORTED | Already free of the defect. Trivy findings and Cosign signature verification do not overlap. Premises P1–P3 and implied I1 were supported. |
| MD13-C011 | SUPPORTED | Already free of the defect. The learning outcome lists each product's documented shape. It is not a choice rule. |
| MD13-C104 | SUPPORTED | Already free of the defect. The quiz answer restates GitHub's own job sentence. |
| MD13-G002, G006, G007, G008, G009, C079, C080 | SUPPORTED | Not this class. Each is labelled advice about digests, principle 3, checksums, or Deployment strategy, and the prior judgment supported it. |

## MD13-C015 and MD13-C295

Fix round 1, verbatim:

> Principle 3, Module 1.2 teaching the principles (its 'The Four Principles' section) and Module 1.1 covering declarative configuration are supported. But the claim also asserts what this lesson's exercise does: Bash with named GNU long options, and no CI product install, registry push or Deployment. Only this page's snapshot could show that, and it is not among C015's candidates. No candidate supports those exercise-scope sentences or the userland sentence.

MD13-C015 keeps the supported prefix on line 29: continuous integration can finish and still leave a file whose name lies; Module 1.1 is where a declarative definition lives; Module 1.2 is where the OpenGitOps principles are taught; the contrast below is principle 3; it is not a retelling of that module. Its candidates remain Module 1.1, Module 1.2, the CNCF continuous-integration glossary, and OpenGitOps principles v1.0.0.

MD13-C295 is the rest of line 29. The exercise rehearses the identity check on one local file, with Bash and the GNU long options named in the exercise. It does not install a CI product, push to a registry, or create a Deployment. A userland without those long options will not run the blocks as written. Candidates are this page, the two module pages cited on the same line, and the pinned manuals for bash(1), sha256sum(1), cut(1), cp(1), mktemp(1), mkdir(1), and rm(1). A lab-proof specification cannot be a candidate. The historical main-push run 48390793769 checked the previous page bytes, so it is not a candidate for this page.

## MD13-C030

Fix round 1, verbatim:

> The only candidate is the author's repair record. It repeats the summary text at a stale 'Line 57' and names itself as the evidence. That is circular, and matching text is not support. It does not show what the details block contains. That would need the page snapshot, which is not a C030 candidate.

Line 50 now reads: CI ends at a tested artifact, before continuous delivery or continuous deployment. The candidates are only [continuous integration](https://glossary.cncf.io/continuous-integration/index.md), [continuous delivery](https://glossary.cncf.io/continuous-delivery/index.md), and [continuous deployment](https://glossary.cncf.io/continuous-deployment/index.md). The repair record and this page are not candidates. The hand-copy answer on the following line stays MD13-C031.

## MD13-G001

Fix round 1, verbatim:

> Line 122 is labelled lesson advice. Author premises P1-P4 are each supported by their pinned candidates. The implied premise I1, that the named run shapes distinguish the products, is contradicted: GitLab's own page says its runners run on physical or virtual machines and run jobs in containers, the shape the advice assigns to GitHub Actions. The rule needs a discriminating criterion or a scoped rewording.

The implied premise, verbatim:

> Implied by choosing the product by run shape: running jobs on a virtual-machine runner or in a container distinguishes GitHub Actions from GitLab CI.

Line 122 no longer chooses by that shape. It says to use GitHub Actions for workflows that build and test every pull request to the repository, or deploy merged pull requests to production. It says to use GitLab CI when the project adds a `.gitlab-ci.yml` file at the root and the pipeline is stages and jobs. It says to use Tekton when each Task in a Pipeline executes as a Pod on a Kubernetes cluster. It says to use Argo Workflows when each step is a container in a Kubernetes CRD. It says not to choose by a virtual-machine runner or a container, because GitLab runners can run on physical machines or virtual instances and a GitLab runner can run the job locally or in the container.

Declared premises, each copied from the pinned page:

| ID | Premise |
| --- | --- |
| P1 | You can create workflows that build and test every pull request to your repository, or deploy merged pull requests to production. |
| P2 | To use GitLab CI/CD, add a .gitlab-ci.yml file to the root of your project. |
| P3 | Pipelines are made up of stages and jobs. |
| P4 | Each Task in a Pipeline executes as a Pod on your Kubernetes cluster. |
| P5 | Argo Workflows is implemented as a Kubernetes CRD (Custom Resource Definition). |
| P6 | Define workflows where each step is a container. |
| P7 | Runners are the agents that run your jobs. These agents can run on physical machines or virtual instances. |
| P8 | The runner loads the image, clones your project, and runs the job either locally or in the container. |

Candidates: [Understanding GitHub Actions](https://raw.githubusercontent.com/github/docs/1786ead80137c817211938e68b02e3cf23b848dd/content/actions/get-started/understand-github-actions.md) at `1786ead80137c817211938e68b02e3cf23b848dd`, [GitLab CI/CD](https://docs.gitlab.com/ci/), [Tekton pipelines](https://raw.githubusercontent.com/tektoncd/pipeline/v1.19.0/docs/pipelines.md) at `v1.19.0`, and [Argo Workflows](https://raw.githubusercontent.com/argoproj/argo-workflows/v4.1.7/README.md) at `v4.1.7`.

## What this record does not do

The section-2 round has not started. No verdict in this file is a judgment of the repaired bytes. The editorial review of the changed page is recorded separately when it is done.
