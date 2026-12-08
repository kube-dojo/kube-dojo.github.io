# Modern DevOps 1.2 source-round preparation (#2278)

Recorded 2026-12-08T23:50:34Z. Grok 4.7 (xAI, native Grok CLI, high effort) prepared this repair as dispatch task `turn-kd-38-md12prep`. Commits carry `X-Agent: grok/turn-kd-38-md12prep`. The round verifier will sit outside xAI. The baseline editorial reviewer is Gemini 4 Neon High (Google). [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

## Baseline

The English page on the pinned main bytes has 776 lines and SHA-256 `24f4fd2fae7403dd2182fcc7619d5b507e4ecf43afa49b319277e25bb75fb51a`. No canonical seed existed. The empty branch pin is `17d10f7971fd9abbd45b36429010c449a29bf8a5`, and that commit still carries those page bytes. The preparation does not rewrite for a word quota. It keeps the GitOps spine and replaces unsourced or unsafe material.

## Baseline editorial

Gemini 4 Neon High returned `NEEDS_CHANGES` on that pin. Module 24/40, every D 3/5. Lab 10/25, every L 2/5. Citation Gate failed. The [baseline reply](2026-12-08-modern-devops-module-1.2-baseline-editorial.md) is the verbatim result with filesystem locations redacted. Sealed reply SHA-256 `ba72a4659d16e5a4211eb6ff0701fb3db0797b704ff6ac06db3eeb4b809f2218`. Finished `2026-12-08T23:22:11.072422+00:00`.

| Baseline finding | Disposition |
| --- | --- |
| M1. Unsourced Cloudflare story, timings, history, and a broken sources entry. | Cut the story, the timings, and the undated microsurvey line. Principles, drift, sync, secrets, and revert now quote captured upstream pages. |
| M2. Vendor facts and a subjective comparison outside one dated snapshot. | One "Tool Snapshot — as of 2026-12" table. Argo CD and Flux are peers. No market-share or leadership claim. |
| M3. Home-directory writes, the active context, and an unguarded `rm -r`. | Private kind cluster, private kubeconfig, namespace `gitops-lab`, and cleanup that refuses a mismatched daemon, node, or path. |
| M4. Outcomes 2 and 4 not practised. Spoiled script, no Git, no `kubectl diff`. | Three tasks: commit and apply, scale then diff then apply, commit then revert then apply. Each has a prediction before the solution. |
| M5. Broken prompts and duplicate cards. | Zero cards. The rubric allows zero. In-body prompts, the quiz, the exercise predictions, and a transfer remain. |
| M6. Fabricated Git output and malformed YAML. | No invented hashes or command output. The two YAML fences are labelled illustrations, not exercise steps. |
| M7. Uncited CRDs, flags, and expected kubectl fields. | AppProject, ImageUpdateAutomation, and SOPS are cut. Flags and fields in the repaired page are in the captured command references. |
| M8. Overbroad always, never, and only. | "Git always wins" remains only as a phrase the lesson says not to use. Revert's "never" is the manual's merge-revert warning, and the exercise does not revert a merge. |
| M9. Stale Kubernetes 1.35+ pin and an unlabelled time estimate. | The 1.35+ requirement is removed. The 80–110 minute range is labelled a planning estimate. The lab pins kind v0.33.0, a v1.37.0 node image, and kubectl v1.37.3. |
| M10. Unlabelled advice and a meta-authoring leak. | The leak is cut. Every advice sentence begins with `**Lesson advice.**` |
| M11. Repeated sections and unexplained App-of-apps, SOPS, CRDs, and MCP. | Those names are cut. The mistakes table is one table. |
| M12. Next-module paraphrase. | The line is the title and the route only: Module 1.3: CI/CD Pipelines. |

## Cuts and outcome effect

The repaired page is 503 lines. The five outcomes stay. Two are narrower than the baseline wording, and the record says so.

| Baseline material | Change | Effect on the stated outcomes |
| --- | --- | --- |
| Cloudflare opener, meta-authoring leak, mermaid diagram | Cut | No outcome removed. The incident is now a labelled hypothetical: live 5 replicas, file 2. |
| Unsourced 30-second to 5-minute timings and a "rollback under 5 minutes" claim | Cut | No outcome removed. |
| Four-layer vendor tour, comparison table, Weaveworks 2017 and Intuit 2018 origin stories | Cut | Tool evaluation remains the dated peer snapshot. |
| AppProject and other CRD examples, ImageUpdateAutomation, SOPS, App-of-apps, MCP | Cut | Outcome 1 no longer promises a multi-tenant AppProject example. Production separation remains the documented access reason. Outcome 4 no longer promises installing Argo CD or Flux. The baseline exercise did not install either controller. The repaired exercise rehearses reconciliation with Git and kubectl, and the snapshot identifies automated sync, prune, and self-heal. |
| Fabricated `git log` hashes and home-directory lab with `rm -r` of a home path | Replaced by the private-cluster exercise | Outcomes 2 and 4 are now practised. |
| Cards A–D | Retired | Assessment remains the quiz, the predictions, and the transfer. |
| Next-module paraphrase of Module 1.3 | Title and route only | No outcome removed. |
| Kubernetes 1.35+ as a GitOps requirement | Cut | Outcome 3 keeps the pipeline-access comparison and drops the version pin. |

## Repaired outcomes

| Outcome | Where it is taught and checked |
| --- | --- |
| Design a separate manifest repository and promote an environment by a reviewed commit | The five reasons from the Argo CD v3.6.4 best-practices page, the two-file hypothetical, quiz 2, and the transfer. |
| Diagnose drift from the file, a preview, and the live object | The Deployment page's desired count, Task 2's scale, diff, and apply, and quiz 1. |
| Evaluate the pipeline access a pull-based automated sync removes | The v3.6.4 sentence that a pipeline no longer needs direct access to the Argo CD API server, with advice that this is not every credential, and quiz 3. |
| Rehearse reconciliation with Git and kubectl, and identify automated sync, prune, and self-heal | Tasks 1–3 and the dated snapshot. Quiz 4. |
| Compare one repository with a separate manifest repository | The same five reasons and quiz 2. |

## Page metadata

| Field | Value |
| --- | --- |
| title | Module 1.2: GitOps |
| slug | prerequisites/modern-devops/module-1.2-gitops |
| revision_pending | false |
| sidebar order | 3 |
| Complexity | `[MEDIUM]` |
| Time | 80–110 minutes (planning estimate for reading, setup, practice and cleanup) |
| Prerequisites | Module 1.1: Infrastructure as Code, Git Basics, and Kubernetes Basics, including YAML for Kubernetes |

The hub row still reads GitOps, 80–110 min, "Explore Git-based desired state and reconciliation." This repair does not edit the hub. The banner now labels that same range as a planning estimate.

Frontmatter on the repaired page:

```
title: "Module 1.2: GitOps"
slug: prerequisites/modern-devops/module-1.2-gitops
revision_pending: false
sidebar:
  order: 3
```

## Lab decision

The exercise asks the learner to run commands. A lab proof applies. `scripts/labs/lab_proof.py check` binds `scripts/labs/proofs/md-1.2-gitops.json` to the repaired page. The hosted "Lab proofs on kind" run is the execution evidence. A local run was not possible in this workspace because `docker` was not installed. The proof timeout is 720 seconds: cluster create plus four rollout waits.

Setup clears Git's local environment with `git rev-parse --local-env-vars` before any other Git command, then sets `GIT_CONFIG_NOSYSTEM=1`, `GIT_CONFIG_GLOBAL=/dev/null`, and `LC_ALL=C`. `GIT_ATTR_NOSYSTEM` is not set. No captured Git 2.56.1 page used for this lesson documents that variable. The exercise reverts one ordinary commit with `git revert --no-edit` and does not pass `-m`.

Scratch checks before this record: a disposable repository accepted init, local user identity, `commit.gpgSign false`, `core.hooksPath /dev/null`, and `git revert --no-edit`. A stubbed cleanup refused a symlink repository, a changed node id, and a workspace name that did not match, and it removed a lab directory when the temporary directory was a symlink with a trailing slash. Those stubs did not run kind.

## Omission census

Eighty claims cover every material statement. Eighteen are `author_guidance`. The lines outside those claims are frontmatter delimiters, the blank blockquote markers between banner fields, headings, disclosure wrappers, and blank lines. The census lists zero uncovered statements. No lab-proof file is a candidate. Guidance premises cite upstream pages, not this lesson.

| Lines | Coverage |
| --- | --- |
| 2–6, 9, 11, 13, 17–21 | Publication metadata and outcomes. Repair record, hub, and the linked prerequisite pages. |
| 25, 29, 44, 72, 98, 162–163, 211–213, 219, 329, 362, 400, 468, 478–481 | Stipulated scenarios, the exercise's own checks, and the success criteria. The page is the candidate. |
| 27, 33–42, 156–158 | OpenGitOps v1.0.0 principles and glossary. |
| 48, 54–56, 60, 82, 116, 127, 131–139, 189–197 | Argo CD v3.6.4 automated sync. |
| 64, 175 | Kubernetes Deployment concept page. |
| 66, 294, 337–341, and the exercise fences | kubectl apply, diff, scale, rollout status, get, and delete references, plus the Deployment API and apps/v1 types for the fields the fences read. |
| 68, 76, 141–150 | Argo CD v3.6.4 diffing. |
| 70, 86–96, 181–183 | Argo CD v3.6.4 best practices. |
| 104–106, 201–203 | Kubernetes secrets good practices, with the glossary where the sentence compares the two. |
| 112–114, 367–372 | Git 2.56.1 revert. |
| 120–122, 126–129, 152 | Dated snapshot rows. OpenGitOps, Argo CD, Flux kustomize-controller v1.10.2, Flux source-controller v1.10.2, and the two CNCF project pages. |
| 217, 225–284, 408–464 | Lab tool snapshot and the setup and cleanup fences. kind v0.33.0 quick start and release, kubectl v1.37.3 changelog, install-kubectl, container images, Docker context inspect, info, and inspect, and the Git config pages for the setup keys. |
| 298–327, 345–360, 376–398 | Task fences. The nginx 1.30.8-alpine tag API is a candidate for the pinned image digest. |
| 485–499 | Sources list. Each destination is a captured URL. |
| 503 | Next module title and route. The Module 1.3 page is the candidate. |
| 58, 78, 100, 108, 120, 164–169, 177, 185, 205, 221, 331, 406, 472 | Lesson advice. Each sentence is its own `author_guidance` claim. Premises are factual sentences from the captures named above. |

## Round batches

Seven batches, at most twelve claims. Batch 1 also carries this whole-page census.

| Batch | Claims |
| --- | --- |
| 1 | MD12-C001, MD12-C002, MD12-C003, MD12-C004, MD12-C005, MD12-C006, MD12-C007, MD12-C008, MD12-C009, MD12-C010, MD12-C011, MD12-C012 |
| 2 | MD12-C013, MD12-G001, MD12-C014, MD12-C015, MD12-C016, MD12-C017, MD12-C018, MD12-C019, MD12-C020, MD12-G002, MD12-C021, MD12-C022 |
| 3 | MD12-C023, MD12-C024, MD12-G003, MD12-C025, MD12-C026, MD12-G004, MD12-C027, MD12-C028, MD12-G005, MD12-C029, MD12-C062, MD12-C030 |
| 4 | MD12-C031, MD12-C032, MD12-C033, MD12-C034, MD12-C035, MD12-C036, MD12-C037, MD12-C038, MD12-G006, MD12-G007, MD12-G008, MD12-G009 |
| 5 | MD12-G010, MD12-G011, MD12-C039, MD12-G012, MD12-C040, MD12-G013, MD12-C041, MD12-C042, MD12-C043, MD12-G014, MD12-C044, MD12-C045 |
| 6 | MD12-C046, MD12-G015, MD12-C047, MD12-C048, MD12-C049, MD12-C050, MD12-G016, MD12-C051, MD12-C052, MD12-C053, MD12-C054, MD12-C055 |
| 7 | MD12-C056, MD12-G017, MD12-C057, MD12-C058, MD12-G018, MD12-C059, MD12-C060, MD12-C061 |

## Author

```
identity: grok-4.7
family: xai
evidence_ref: docs/content-upgrade/reviews/2026-12-08-modern-devops-module-1.2-source-repair.md
```
