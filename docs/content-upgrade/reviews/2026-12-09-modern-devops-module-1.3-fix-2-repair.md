# Modern DevOps 1.3 fix-2 repair

The lead for turn-kd-41 ruled that this repair is not a child of the settled fix-round-1 task. That task still holds an unadjudicated verdict flip, so it cannot be a parent inventory. The open flip therefore has nothing to adjudicate. This seed was built with no `--parent-seed` and no `--prior-verdicts`. Nothing carries. The section-2 round that follows re-verifies every claim. Batch 1 owns the whole-page omission census.

The repaired page is [Module 1.3](../../../src/content/docs/prerequisites/modern-devops/module-1.3-cicd-pipelines.md). Its Git blob is `d1dfde8e9152019d4073b71a2f01bbb83c9048b6` and its SHA-256 is `38daa87cab88c9aa1409e8cf3b65690a584e4e43cd52f0513fe3d38e29fa2013`, committed at `2ca7225214c8480d028385ce375dd7a646fb4d25`. The [seed](../../citation-seeds/prerequisites-modern-devops-module-1.3-cicd-pipelines.json) proposes 290 claims, including nine labelled advice claims, against 28 source snapshots. Its SHA-256 is `6e46c217f6b09e6cfb64b85eefc53ee18ac7b5719a4d1dbbf0aa48b5e0b4f9d5`. All 21 external captures keep the snapshot digests from the fix-1 seed. The packet accepted those claims with no literal or cited-link waiver. The [lab proof](../../../scripts/labs/proofs/md-1.3-cicd-pipelines.json) binds the new page digest. Its SHA-256 is `68505e891761a6cead31aed6d808da07672ae626b42fc35e74211093efe7166c`. Its six Bash blocks are unchanged. Recorded 2026-12-09T22:48:41Z.

Grok 4.7 (xAI) authored the page repair and the seed. The source verifier remains Claude Opus 5.5 (Anthropic), outside the author family. The editorial seat is the same model and family as that verifier, and it is outside the author family. Prior judgments below are quoted from the [fix-round-1 record](2026-12-09-modern-devops-module-1.3-fix-round-1-round-record.md) and are not inputs to this seed.

The first editorial review of an earlier repair returned REVISE. The hand-copy summary stated the answer. The advice still chose a product with "use X when", and building and testing every pull request is not unique to GitHub Actions. The learning outcome, the matching question, its answer, and the success criterion still identified GitHub Actions by a runner or a container. That review is not a verdict on these bytes.

The second editorial review of the following bytes returned REVISE: blob `922fc7bbbca2a528f1edb541c55ca016225864f3`, SHA-256 `f6fcb854296b1034e4eea89895fe78fc12235c633f67284124b6a35557dc378f`, page commit `479aab245782a14e99c5e4773a3023a04d890e07`. That review is not a verdict on these bytes. The citation gate, the lab, and the prediction clauses passed, including the answer-neutral summary. One module dimension was below the floor. The finding is a sentence meant to tell two products apart that also describes the other product. The GitHub cue about jobs which can run in sequential order or in parallel also describes a GitLab stage pipeline.

The lead granted the replacement on the learning outcome, the lesson advice, the quiz prompt, the quiz answer, and the success criterion. GitHub Actions is identified by the pinned sentence that jobs have no dependencies by default and run in parallel, and that a job with a dependency waits for the dependent job to complete. GitLab CI is identified by stages that define the order of execution. That GitHub sentence is premise P1 of MD13-G001. The other recognition rules stay. The sentence that where a job runs does not separate GitHub Actions from GitLab CI stays. This seed still has no parent. The third editorial approved these bytes: lesson 33/40, lab 22/25, nine of nine advice claims, the citation gate and the prediction clauses passed, and there is no material finding. The record is the [fix-2 editorial](2026-12-09-modern-devops-module-1.3-fix-2-editorial.md). Six optional nits were declined, so the page bytes stayed unchanged.

## Class census

Class 1 is a claim about this lesson's own exercise, summary, or structure whose candidate cannot show that fact. Class 2 is a product choice whose criteria overlap. The comparison census below is the same overlap class applied to every comparison sentence, table cell, diagram label, and quiz option that names GitHub Actions, GitLab CI, Tekton, Argo Workflows, or Jenkins.

| Member | Prior judgment | Disposition |
| --- | --- | --- |
| MD13-C015 | UNSUPPORTED | Changed. The module and principle sentences stay MD13-C015. The exercise-scope sentences are the new claim MD13-C295, bound to this page and the pinned Bash and GNU manuals. |
| MD13-C030 | UNSUPPORTED | Changed. The summary is an answer-neutral page-structure label. Its only candidate is this page. |
| MD13-C001, C002, C003, C004, C005, C006, C014, C045, C081, C112, C124, C126, C128, C141, C143, C145, C159, C161, C163, C181, C183, C185, C201, C203, C205, C233, C238, C240, C242, C256 | SUPPORTED | Already free of the defect. Each is a label or heading the fix-1 repair record lists, and the text and candidate are unchanged. |
| MD13-G001 | CONTRADICTED | Changed. The advice recognizes GitHub Actions by the pinned dependency sentence, GitLab CI by stages that define the order of execution, Tekton by a Task that executes as a Pod, and Argo Workflows by a custom resource whose steps are containers. It says where a job runs does not separate GitHub Actions from GitLab CI. |
| MD13-G003 | SUPPORTED | Already free of the defect. Trivy findings and Cosign signature verification do not overlap. Premises P1–P3 and implied I1 were supported. |
| MD13-C011 | SUPPORTED | Changed for consistency with the repaired advice. The learning outcome uses the dependency rule and the stage rule. |
| MD13-C104 | SUPPORTED | Changed for consistency with the repaired advice. The quiz prompt's first item uses the dependency rule. |
| MD13-C105 | SUPPORTED | Changed for consistency with the repaired advice. The quiz answer uses the dependency rule, and it says GitLab stages define the order of execution. |
| MD13-C261 | SUPPORTED | Changed for consistency with the repaired advice. The success criterion matches GitHub Actions by the dependency rule and GitLab CI by stages that define the order of execution. |
| MD13-G002, G006, G007, G008, G009, C079, C080 | SUPPORTED | Not this class. Each is labelled advice about digests, principle 3, checksums, or Deployment strategy, and the prior judgment supported it. |

## Comparison census

Each row was checked against the retained captures for GitHub Actions, GitLab CI, Tekton, Argo Workflows, and Jenkins.

| Member | Where | Disposition |
| --- | --- | --- |
| MD13-C046 | GitHub Actions arrangement cell | Changed. The cell quoted building and testing every pull request, jobs in sequential order or in parallel, and a virtual-machine runner or a container. Those sentences also describe GitLab CI. The cell now quotes the pinned dependency sentences. |
| MD13-C047 | GitLab CI arrangement cell | Changed. The general build, test, deploy, and monitor sentence, a pipeline triggered by a commit or a merge request, and a runner that executes jobs also describe GitHub Actions. The cell keeps the `.gitlab-ci.yml` file at the project root and stages that define the order of execution. |
| MD13-C049 | Tekton arrangement cell | Changed. A specific order of execution also describes GitLab stages. The cell keeps each Task executing as a Pod, and the required fields. |
| MD13-C050 | Argo arrangement cell | Changed. Orchestrating parallel jobs also describes GitHub Actions jobs that run in parallel. The cell keeps the Kubernetes custom resource and steps that are containers. |
| MD13-C054 | Jobs and stages paragraph | Changed. The GitHub jobs cue is replaced by the dependency rule. The GitLab stage sentences stay. |

Checked, and not members of this class:

- The hand-copy summary is a stopping-point label. It does not name a CI product.
- The diagram labels are Build, Test, Deploy, and Job. They do not name a product. They illustrate GitLab's typical stages: build, test, and deploy.
- The Jenkins sentences state the uses that README lists. Static code analysis is on that page and not on the other four captures. The sentences do not claim those uses are unique.
- Trivy findings and Cosign signature verification do not overlap.
- The lesson advice still says where a job runs does not separate GitHub Actions from GitLab CI, and it states both products' runner sentences after that.

## MD13-C015 and MD13-C295

Fix round 1, verbatim:

> Principle 3, Module 1.2 teaching the principles (its 'The Four Principles' section) and Module 1.1 covering declarative configuration are supported. But the claim also asserts what this lesson's exercise does: Bash with named GNU long options, and no CI product install, registry push or Deployment. Only this page's snapshot could show that, and it is not among C015's candidates. No candidate supports those exercise-scope sentences or the userland sentence.

MD13-C015 keeps the supported prefix on line 29: continuous integration can finish and still leave a file whose name lies; Module 1.1 is where a declarative definition lives; Module 1.2 is where the OpenGitOps principles are taught; the contrast below is principle 3; it is not a retelling of that module. Its candidates remain Module 1.1, Module 1.2, the CNCF continuous-integration glossary, and OpenGitOps principles v1.0.0.

MD13-C295 is the rest of line 29. The exercise rehearses the identity check on one local file, with Bash and the GNU long options named in the exercise. It does not install a CI product, push to a registry, or create a Deployment. A userland without those long options will not run the blocks as written. Candidates are this page, the two module pages cited on the same line, and the pinned manuals for bash(1), sha256sum(1), cut(1), cp(1), mktemp(1), mkdir(1), and rm(1). A lab-proof specification cannot be a candidate. The historical main-push run 48390793769 checked the previous page bytes, so it is not a candidate for this page.

## MD13-C030

Fix round 1, verbatim:

> The only candidate is the author's repair record. It repeats the summary text at a stale 'Line 57' and names itself as the evidence. That is circular, and matching text is not support. It does not show what the details block contains. That would need the page snapshot, which is not a C030 candidate.

Line 50 now reads: Which stopping point the hand copy reaches. It does not say which stopping point has finished. The only candidate is this page, which is the page snapshot that shows the summary. The repair record is not a candidate. The hand-copy answer on the following line stays MD13-C031.

## MD13-G001

Fix round 1, verbatim:

> Line 122 is labelled lesson advice. Author premises P1-P4 are each supported by their pinned candidates. The implied premise I1, that the named run shapes distinguish the products, is contradicted: GitLab's own page says its runners run on physical or virtual machines and run jobs in containers, the shape the advice assigns to GitHub Actions. The rule needs a discriminating criterion or a scoped rewording.

The implied premise, verbatim:

> Implied by choosing the product by run shape: running jobs on a virtual-machine runner or in a container distinguishes GitHub Actions from GitLab CI.

Line 122 recognizes GitHub Actions by the pinned rule: you can configure a job's dependencies with other jobs; by default, jobs have no dependencies and run in parallel; when a job takes a dependency on another job, it waits for the dependent job to complete before running. It recognizes GitLab CI by a `.gitlab-ci.yml` file at the root of the project, a pipeline made up of stages and jobs, and stages that define the order of execution. It recognizes Tekton by each Task in a Pipeline that executes as a Pod on a Kubernetes cluster. It recognizes Argo Workflows by a Kubernetes custom resource whose steps are containers. It says where a job runs does not separate GitHub Actions from GitLab CI. It then states the GitHub job sentence and the GitLab runner sentences. The same dependency rule and the same stage rule are on lines 21, 102, 232, 234, and 590. The comparison table quotes the pinned GitHub dependency sentences and the GitLab stage sentences, and it no longer uses the overlapping arrangement sentences named in the comparison census.

Declared premises, each an exact substring of its pinned page:

| ID | Premise |
| --- | --- |
| P1 | You can configure a job's dependencies with other jobs; by default, jobs have no dependencies and run in parallel. When a job takes a dependency on another job, it waits for the dependent job to complete before running. |
| P2 | To use GitLab CI/CD, add a .gitlab-ci.yml file to the root of your project. |
| P3 | Pipelines are made up of stages and jobs: |
| P4 | Each `Task` in a `Pipeline` executes as a `Pod` on your Kubernetes cluster. |
| P5 | Argo Workflows is implemented as a Kubernetes CRD (Custom Resource Definition). |
| P6 | Define workflows where each step is a container. |
| P7 | Runners are the agents that run your jobs. These agents can run on physical machines or virtual instances. |
| P8 | The runner loads the image, clones your project, and runs the job either locally or in the container. |
| P9 | Each job will run inside its own virtual machine **runner**, or inside a container |
| P10 | Stages define the order of execution. |

P4 is one sentence in the Tekton page. The captured text breaks it after `` `Pipeline` ``. P1 has no bold markers. P9 keeps the GitHub page's bold markers. Learner prose does not.

Candidates: [Understanding GitHub Actions](https://raw.githubusercontent.com/github/docs/1786ead80137c817211938e68b02e3cf23b848dd/content/actions/get-started/understand-github-actions.md) at `1786ead80137c817211938e68b02e3cf23b848dd`, [GitLab CI/CD](https://docs.gitlab.com/ci/), [Tekton pipelines](https://raw.githubusercontent.com/tektoncd/pipeline/v1.19.0/docs/pipelines.md) at `v1.19.0`, and [Argo Workflows](https://raw.githubusercontent.com/argoproj/argo-workflows/v4.1.7/README.md) at `v4.1.7`.

## What this record does not do

The section-2 round has not started. No verdict in this file is a judgment of these bytes. The third editorial approved these bytes. Its record is separate, and it is not an input to the section-2 round.
