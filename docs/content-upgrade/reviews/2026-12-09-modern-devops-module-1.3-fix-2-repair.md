# Modern DevOps 1.3 fix-2 repair

The lead for turn-kd-41 ruled that this repair is not a child of the settled fix-round-1 task. That task still holds an unadjudicated verdict flip, so it cannot be a parent inventory. The open flip therefore has nothing to adjudicate. This seed was built with no `--parent-seed` and no `--prior-verdicts`. Nothing carries. The section-2 round that follows re-verifies every claim. Batch 1 owns the whole-page omission census.

The repaired page is [Module 1.3](../../../src/content/docs/prerequisites/modern-devops/module-1.3-cicd-pipelines.md). Its Git blob is `922fc7bbbca2a528f1edb541c55ca016225864f3` and its SHA-256 is `f6fcb854296b1034e4eea89895fe78fc12235c633f67284124b6a35557dc378f`, committed at `479aab245782a14e99c5e4773a3023a04d890e07`. The [seed](../../citation-seeds/prerequisites-modern-devops-module-1.3-cicd-pipelines.json) proposes 290 claims, including nine labelled advice claims, against 28 source snapshots. All 21 external captures keep the snapshot digests from the fix-1 seed. The packet accepted those claims with no literal or cited-link waiver. The [lab proof](../../../scripts/labs/proofs/md-1.3-cicd-pipelines.json) binds the new page digest. Its six Bash blocks are unchanged. Recorded 2026-12-09T22:21:42Z.

Grok 4.7 (xAI) authored the page repair and the seed. The source verifier remains Claude Opus 5.5 (Anthropic), outside the author family. The editorial seat is the same model and family as that verifier, and it is outside the author family. Prior judgments below are quoted from the [fix-round-1 record](2026-12-09-modern-devops-module-1.3-fix-round-1-round-record.md) and are not inputs to this seed.

The first editorial review of the earlier repair returned REVISE. That review is not a verdict on these bytes. Three findings set this rewrite. The hand-copy summary stated the answer. The advice still chose a product with "use X when", and building and testing every pull request is not unique to GitHub Actions. The learning outcome, the matching question, its answer, and the success criterion still identified GitHub Actions by a runner or a container. The comparison-table quotation of the GitHub page is unchanged.

## Class census

Class 1 is a claim about this lesson's own exercise, summary, or structure whose candidate cannot show that fact. Class 2 is a product choice whose criteria overlap.

| Member | Prior judgment | Disposition |
| --- | --- | --- |
| MD13-C015 | UNSUPPORTED | Changed. The module and principle sentences stay MD13-C015. The exercise-scope sentences are the new claim MD13-C295, bound to this page and the pinned Bash and GNU manuals. |
| MD13-C030 | UNSUPPORTED | Changed. The summary is an answer-neutral page-structure label. Its only candidate is this page. |
| MD13-C001, C002, C003, C004, C005, C006, C014, C045, C081, C112, C124, C126, C128, C141, C143, C145, C159, C161, C163, C181, C183, C185, C201, C203, C205, C233, C238, C240, C242, C256 | SUPPORTED | Already free of the defect. Each is a label or heading the fix-1 repair record lists, and the text and candidate are unchanged. |
| MD13-G001 | CONTRADICTED | Changed. The advice recognizes each product by a sentence on its pinned page, and it says where a job runs does not separate GitHub Actions from GitLab CI. |
| MD13-G003 | SUPPORTED | Already free of the defect. Trivy findings and Cosign signature verification do not overlap. Premises P1–P3 and implied I1 were supported. |
| MD13-C011 | SUPPORTED | Changed for consistency with the repaired advice. The learning outcome names GitHub Actions by a workflow of jobs that can run in sequential order or in parallel. |
| MD13-C104 | SUPPORTED | Changed for consistency with the repaired advice. The quiz prompt's first item uses that same jobs sentence. |
| MD13-C105 | SUPPORTED | Changed for consistency with the repaired advice. The quiz answer's first sentence uses that same jobs sentence. |
| MD13-C261 | SUPPORTED | Changed for consistency with the repaired advice. The success criterion matches GitHub Actions by that same jobs sentence. |
| MD13-G002, G006, G007, G008, G009, C079, C080 | SUPPORTED | Not this class. Each is labelled advice about digests, principle 3, checksums, or Deployment strategy, and the prior judgment supported it. |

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

Line 122 no longer chooses a product. It says to recognize GitHub Actions by a workflow that contains one or more jobs which can run in sequential order or in parallel. That wording is the pinned GitHub sentence, including "which can run", rather than a shorter paraphrase. It says to recognize GitLab CI by a `.gitlab-ci.yml` file at the root of the project and a pipeline made up of stages and jobs. It says to recognize Tekton by each Task in a Pipeline that executes as a Pod on a Kubernetes cluster. It says to recognize Argo Workflows by a Kubernetes custom resource whose steps are containers. It says where a job runs does not separate GitHub Actions from GitLab CI. It then states the GitHub job sentence and the GitLab runner sentences. The same GitHub jobs sentence replaces the runner-or-container clause on lines 21, 232, 234, and 590. The comparison table still quotes the GitHub page, including the sentence about a virtual machine runner or a container.

Declared premises, each an exact substring of its pinned page:

| ID | Premise |
| --- | --- |
| P1 | Your workflow contains one or more **jobs** which can run in sequential order or in parallel. |
| P2 | To use GitLab CI/CD, add a .gitlab-ci.yml file to the root of your project. |
| P3 | Pipelines are made up of stages and jobs: |
| P4 | Each `Task` in a `Pipeline` executes as a `Pod` on your Kubernetes cluster. |
| P5 | Argo Workflows is implemented as a Kubernetes CRD (Custom Resource Definition). |
| P6 | Define workflows where each step is a container. |
| P7 | Runners are the agents that run your jobs. These agents can run on physical machines or virtual instances. |
| P8 | The runner loads the image, clones your project, and runs the job either locally or in the container. |
| P9 | Each job will run inside its own virtual machine **runner**, or inside a container |

P4 is one sentence in the Tekton page. The captured text breaks it after `` `Pipeline` ``. P1 and P9 keep the GitHub page's bold markers. Learner prose does not.

Candidates: [Understanding GitHub Actions](https://raw.githubusercontent.com/github/docs/1786ead80137c817211938e68b02e3cf23b848dd/content/actions/get-started/understand-github-actions.md) at `1786ead80137c817211938e68b02e3cf23b848dd`, [GitLab CI/CD](https://docs.gitlab.com/ci/), [Tekton pipelines](https://raw.githubusercontent.com/tektoncd/pipeline/v1.19.0/docs/pipelines.md) at `v1.19.0`, and [Argo Workflows](https://raw.githubusercontent.com/argoproj/argo-workflows/v4.1.7/README.md) at `v4.1.7`.

## What this record does not do

The section-2 round has not started. No verdict in this file is a judgment of the repaired bytes. The editorial review of these bytes is recorded separately when it is done.
