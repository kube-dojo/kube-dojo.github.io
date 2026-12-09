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

## Second repair after editorial 2

Appended 2026-12-09T00:17:13Z. Editorial 2 scored the 503-line page, SHA-256 `c114105173c616409a21af991405b796e712d96265c5c076ba33717f8e8b68d1`, at head `aa9079e175bd5b3746947b848e12e0e7e89eea92`. Verdict `NEEDS_CHANGES`. Module 25/40 (D4 was 4; D1, D2, D3, D5, D6, D7 and D8 were 3). Lab 16/25 (L1 was 4; L2 through L5 were 3). Citation Gate failed. The verbatim reply is [editorial 2](2026-12-09-modern-devops-module-1.2-editorial-2.md). The line-range table above is the map for that 503-line page. The seed built from the page after this repair is the census. The five outcome rows above are unchanged.

| Editorial 2 finding | Disposition | Effect on the stated outcomes |
| --- | --- | --- |
| M1. Argo CD fields and doc summaries woven through the body, with Flux only in the snapshot. | The body before the snapshot now teaches the OpenGitOps spine, this lesson's exercise, and labelled scenarios. The Argo CD v3.6.4 field facts, the five repository reasons, the diffing notes, the Flux interval note, and the source-controller peer link sit inside the snapshot. | Relocation, not a cut. Outcome 4 still names automated sync, prune and self-heal as facts to identify in the snapshot. |
| M2. kubectl, Docker, Deployment and ObjectMeta, Flux source-controller, Git setup, kind, and the nginx digest were not cited. Guidance G006, G015, G016 and G017 were unsound for that reason. | The setup paragraph, the task hints, the transfer question, and the Sources list now link those references. The task 2 hint states the diff exit statuses and `KUBECTL_EXTERNAL_DIFF`. | No outcome removed. The cited commands are the ones the exercise already ran. |
| M3. The first pause asked about `selfHeal` before it was taught, and quiz 4 repeated it. | The first pause now asks whether a live edit with no new stored declaration is drift, and the answer uses the glossary. Quiz 4 remains the one self-heal question, after the snapshot. | No outcome removed. Drift diagnosis stays outcome 2. |
| M4. Outcomes 1 and 5 were not shown as a comparison, quizzes 2 through 5 were doc recall, and Kustomize base, mutating webhook, and a secret-store pattern were thin. | The repository section says a repository that does not need the five separations is the case for keeping manifests with application source, and it labels a two-file staging and production scenario as this lesson's scenario. The secrets section adds the cited third-party store and Secrets Store CSI Driver pattern, and says this lesson does not configure that driver. Short glosses name a Kustomize base and a mutating webhook. Quizzes 2 through 5 point at the snapshot. They were not rewritten into essays. | Outcomes 1 and 5 keep their bullets. The comparison method is the five documented reasons plus the labelled scenario. |
| M5. `## Did You Know?` repeated the glossary, and the transfer replayed the staging and production replica counts. Tasks asked what, not why. Hints were exposed. | The section is removed. The glossary facts remain in the principles paragraph. The transfer now asks which file to edit so production runs a new image digest and staging keeps its digest. Task results say why a diff exit of 1 does not apply the file, and why an uncommitted edit makes revert refuse. Hints sit in collapsed details blocks. No stretch task was added. | No stated outcome removed. The cut removes a repeated glossary, not a practised skill. |
| N1. Quiz 1 answer read as advice. | The answer is now a description of the three readings. | No outcome removed. |
| N2. Mistake-row advice read as a product-default summary. | Rows for prune and for an unpinned base now point at the snapshot. | No outcome removed. |
| N3. Confirm whether the 120-second reconciliation timeout is on the cited auto-sync page. | The figure stays inside the snapshot table, which already cites that page. No new configuration document was added. | No outcome removed. |

The page after this repair has 534 lines and SHA-256 `d9378d16280500217c35efff3242e579e1944c325efd616b2e1349d85fecb513`. The five bash fences are the same bytes as the 503-line page. The lab proof binds this digest. Claim IDs are unchanged: 80 claims, 18 of them `author_guidance`. The seven batches above still apply.

## Third repair after editorial 3

Appended 2026-12-09T00:45:14Z. Turn-kd-38 ruling MD12-ED4. Editorial 3 scored the 534-line page, SHA-256 `d9378d16280500217c35efff3242e579e1944c325efd616b2e1349d85fecb513`, at head `0a66f09a6bf60c1727af504160fd7802933192fc`. Verdict `NEEDS_CHANGES`. Module 26/40 (D3 and D4 were 4; D1, D2, D5, D6, D7 and D8 were 3). Lab 17/25 (L1 and L5 were 4; L2, L3 and L4 were 3). Citation Gate passed. All 18 guidance rows were sound and not material. The verbatim reply is [editorial 3](2026-12-09-modern-devops-module-1.2-editorial-3.md). The page after this repair has 631 lines and SHA-256 `cfc2ec80087f0ca12ee90007554a03d141b14f588918dff6ed7400e255013518`. The five outcome bullets are unchanged. The baseline checked for restores is `e2784241a3257b2d5d6315298dd1786b1338ee7d`.

| Change | Disposition | Effect on the stated outcomes |
| --- | --- | --- |
| Mis-pointed "Argo CD row" for pipeline access, the five reasons, allow-empty, and the self-heal timeout. | Those four pointers now name the automated-sync notes or the comparison table, which is where the fact is written. The rollback sentence still names the Argo CD row, because that limit is in the row. | No outcome removed. Outcome 3 still evaluates the access a pull-based sync removes. |
| Unlabelled imperative on the pipeline-access sentence. | The imperative is cut. The replacement is a pointer. Guidance G001 still carries the API-server limit. | No outcome removed. |
| Outcome 5 was a tautology, and the five reasons were repeated in the snapshot. | The repository section is now a five-row comparison built from the v3.6.4 best-practices page. Where that page states a contrast, the cell states it. The page does not state a benefit of keeping manifests in the application repository, and this lesson does not add one. The snapshot table of the same five reasons is now one pointer plus the kustomize and autoscaler sentences. | Outcome 5 is the comparison. Outcome 1 is still the separate manifest repository and the reviewed production commit. |
| Flux notes were four sentences beside a long Argo section. | The Flux paragraph now states the v1.10.2 example interval, the 60-second minimum, prune, the generation exception, and the prune annotation, and it shows that example as an illustration. It is not a ranking and not part of the exercise. | Outcome 4 still identifies automated sync, prune and self-heal in the snapshot, and now also the Flux prune fact. |
| Mutating webhook was named and then left undefined. | The sentence is the diffing page's own reason, plus the admission-controllers statement that MutatingAdmissionWebhook calls matching webhooks and each one may modify the object. | No outcome removed. Drift diagnosis (outcome 2) gains the definition the diffing page already pointed at. |
| Task 3 printed the revert-refusal answer on the visible prompt. Hints were two lines. The exercise only edited replicas. | The refusal answer is the third hint, inside the collapsed block. Each task has a concept hint, a mechanism hint, and an "if you see" hint. The stretch changes the image digest in the file, expects diff exit 1, checks that the live replica count stays 2, and restores the digest without apply. It does not assert diff exit 0 after the restore, because a matching apply can still exit 1 once the API adds defaults. | Outcomes 2 and 4 keep their practice. The stretch is another file-versus-live comparison. No stated outcome removed. |
| Baseline diagrams, the monorepo-advantage paragraph, the security-preference opener, SOPS, AppProject, the fabricated git log, the home-directory lab, and Did You Know. | Not restored. The baseline mermaid prose and the monorepo advantage are not in the pinned captures. Restoring them would add unsourced tool or layout claims. The picture added here restates only the v1.0.0 pull and reconcile wording. The two-file tree is this lesson's scenario, not a tree from the best-practices page. | No stated outcome removed. Outcome 1 is practised by the two-file scenario. Outcome 5 is practised by the sourced comparison. |

## Class census for this repair

| Class | Members found | Disposition |
| --- | --- | --- |
| Mis-pointed snapshot row | Pipeline access, five reasons, allow-empty, quiz 4 self-heal timeout. Rollback stays on the Argo CD row. | All four retargeted in this push. A later grep of "Argo CD row" finds only the rollback sentence. |
| Unlabelled imperative | The pipeline-access sentence's second clause. | Cut. No new advice label. |
| Visible predict answer | Revert refuses on an uncommitted edit. | Moved into the collapsed third hint. |
| Undefined term | Mutating webhook. | Defined from the diffing page and the admission-controllers page. |
| Comparison that states no contrast | The single-repo tautology and the duplicated reason table. | Replaced by the five-row table. No single-repo benefit added. |
| Uneven peer tools | Short Flux paragraph against the Argo notes. | Flux example facts and illustration added. No rank and no market share. |
| Two-line hints | Tasks 1, 2 and 3. | Three tiers on each, plus the stretch. |
| Replica-only exercise | Tasks 1, 2 and 3. | Stretch edits the digest only. Commands are sed, mv, grep, diff and a replica read already used in the lab. |

Claim IDs C001–C062 and G001–G018 are unchanged. G008 adds a Flux prune premise. New claims are MD12-C063 (stretch prompt and hints), MD12-C064 (stretch fence) and MD12-C065 (stretch result). Batches 1–6 above still apply. Batch 7 adds those three claims and has 11 claims: MD12-C056, MD12-G017, MD12-C057, MD12-C058, MD12-G018, MD12-C059, MD12-C060, MD12-C061, MD12-C063, MD12-C064, MD12-C065. 83 claims, 18 of them `author_guidance`.

The lab proof binds page SHA-256 `cfc2ec80087f0ca12ee90007554a03d141b14f588918dff6ed7400e255013518`. Setup, task 1, task 2, task 3 and cleanup keep their previous fence hashes. The stretch fence SHA-256 is `48555df304d1b0a034a9fc484f26d47fba7035ed78f2e5fa3c9292166fc7ce36`. Local kind was not rerun: the earlier probe found no docker, and this stretch adds no new program. The hosted lab check is the run.

## Fourth repair after editorial 4

Appended 2026-12-09T01:10:24Z. Turn-kd-38 ruling MD12-ED5. Editorial 4 scored the 631-line page, SHA-256 `cfc2ec80087f0ca12ee90007554a03d141b14f588918dff6ed7400e255013518`, at head `0d936d3c6823252fbc8d300b86303404534388f8`. Verdict `NEEDS_CHANGES`. Module 30/40 (D1, D2, D3, D4, D6 and D8 were 4; D5 and D7 were 3). Lab 17/25 (L1 and L5 were 4; L2, L3 and L4 were 3). Citation Gate passed. All 18 guidance rows were sound and not material. The verbatim reply is [editorial 4](2026-12-09-modern-devops-module-1.2-editorial-4.md). The probe before this commit found `origin/main` at `5891725288b3af9e9bc8f588d99f42c49211b75b`. The page blob on that main is still the baseline SHA-256 `24f4fd2fae7403dd2182fcc7619d5b507e4ecf43afa49b319277e25bb75fb51a`. This branch was not rebased. The page after this repair has 650 lines and 6575 words, SHA-256 `959a033c03c430fce184bb25ebf3d651219f4889e04c2119664bc082e1608c66`. The five outcome bullets are unchanged.

| Change | Disposition | Effect on the stated outcomes |
| --- | --- | --- |
| M1. The stretch checked `.spec.replicas` after an image-digest edit and stated a cause the edit does not produce. | The stretch now commits a replacement digest, expects `kubectl diff` exit 1, reads `.spec.template.spec.containers[0].image`, and restores the file with `git revert --no-edit HEAD`. It does not apply the edited file. The cause says `kubectl apply` applies a configuration from a file, and it names the image field the Deployment concept page names. A scratch Git repository reproduced the file class: the unapplied digest was present after the commit, revert restored the original digest, and the zero digest was gone. `docker version` exited 127 (`docker: command not found`), so the kubectl and diff checks were not run on this machine. | Outcome 2 still compares the Git file, a preview and the live object. Outcome 4 still rehearses reconciliation with Git and kubectl. The live field is the field the edit changes. |
| M2 / D7. Snapshot facts were repeated in the prose around the table. | The pull section is a two-sentence intro and a two-column table. The third column that restated the cited text is cut. The Argo prose that restated `enabled`, a null `enabled` value, one sync per commit SHA, the 5-second self-heal timeout, `--self-heal-timeout-seconds`, and the multi-source caveat is cut. A search of the page no longer finds those sentences. The pipeline-access sentence and the allow-empty refusal are in the Argo CD row, and quizzes 3 and 4 answer from that row. The Flux prose that restated the interval, prune, generation, and the example YAML values is cut. Those facts stay in the Flux row. The example YAML fence is unchanged. "This exercise does not use `git reset`" is cut from the rollback section and from the Task 3 hint. One statement remains, in the Common Mistakes row. The quiz 2 answer no longer repeats the sentence the advice row already states. | Outcomes 3 and 4 keep the pipeline-access sentence, prune, self-heal, and allow-empty in the Argo CD row. Outcome 4's Flux identification stays in the Flux row. The 5-second self-heal timeout, the null-enabled rule, and the multi-source caveat are no longer taught. They were not one of the five stated outcomes. |
| M3 / D5. Quiz 3 and Quiz 4 were snapshot lookups. | Quiz 3 is a job that stops calling the cluster API and commits and pushes instead. The answer uses the Argo row's pipeline-access sentence, the push row, and the limit that the row names the Argo CD API server. Quiz 4 is a removed manifest while prune is not true. The answer uses the default, `prune: true`, and `allowEmpty`. | Every outcome stays assessed. Quiz 3 assesses outcome 3. Quiz 4 assesses outcome 4's prune identification. |
| L2. The stretch was easier than Task 3. | The stretch stays after Task 3. It adds a commit, an unapplied digest, a diff, a live-image check, and `git revert`. | Outcome 4's rehearsal now includes a Git rollback of an unapplied image change. No outcome bullet changed. |
| L3. The lab blocks did not ask for a prediction or explain the result. | Setup, Task 1, Task 2, Task 3, and the stretch each have a one-line "Before you run it" prompt and a "What you should see and why" close. The closes name `kubectl apply`, `kubectl scale`, or `git revert`, and they name Drift, Apply, and Field Ownership or Rollback as a New Commit. They do not say a GitOps controller ran. This lab runs kubectl. Cleanup stays teardown: it has no prediction prompt and no three-tier hint. | No outcome removed. The prediction and the explanation use the commands the tasks already ran. |
| L4. The third hint tier was not shaped as "if you see …, then …" on every task. | Setup, Task 1, Task 2, Task 3, and the stretch each have three collapsed tiers. The third tier starts with "If you see" and states the then-clause. | No outcome removed. |

## Class census for the editorial 4 repair

| Class | Members found | Disposition |
| --- | --- | --- |
| Wrong field after an image edit | The stretch previously read `.spec.replicas`. A later search finds `.spec.replicas` in the teaching sentence, the Task 1 mechanism hint, and the Task 1, Task 2, and Task 3 fences, where the edit is a replica change. The stretch reads `.spec.template.spec.containers[0].image`. | Fixed in this push. |
| Snapshot fact restated in prose | The pull table's third column, the Argo mechanism wall, and the Flux prose that repeated the row and the example. | Cut from prose. Facts the outcomes need stay in the dated rows. |
| Repeated "does not use reset" | The rollback section and the Task 3 hint. | Cut from both. The Common Mistakes row still says this lesson does not use reset. |
| Pointer to notes that no longer hold the fact | The pull-section pointer said "automated-sync notes". | It now says "Argo CD row", which is where the pipeline-access sentence is written. |
| Prediction prompt missing | Setup, Task 1, Task 2, Task 3, and the stretch. | One "Before you run it" line on each. Cleanup has none, by the teardown choice above. |
| Result explanation missing | The same five blocks. | One "What you should see and why" close on each. |
| Hint third tier not conditional | The same five blocks. | Each third tier is "If you see …, then …". |
| Quiz lookup | Quiz 3 and Quiz 4. | Rewritten as scenarios answerable from the teaching. |

Claim IDs are unchanged: 83 claims, 18 of them `author_guidance`. No new claim ID. Batches 1 through 6 in the table above still apply. Batch 7 stays 11 claims: MD12-C056, MD12-G017, MD12-C057, MD12-C058, MD12-G018, MD12-C059, MD12-C060, MD12-C061, MD12-C063, MD12-C064, MD12-C065.

The lab proof binds page SHA-256 `959a033c03c430fce184bb25ebf3d651219f4889e04c2119664bc082e1608c66`. Setup, Task 1, Task 2, Task 3, and cleanup keep fence hashes `7550bad688cee11605db53fffb3b406a9643e23bdbccdc1de4f565b30c69518d`, `13e61ac511aa68e0ebb7eaf67e1a6a756731db74ad3116a2a6fafdb82b705a73`, `1cb6769d01ff5735afaef5da30f1c22501d86d50c6a785729ff96775a030d40d`, `7d8c43444ee09afa4820460cb86004421435dc2a824be6a92204448912c80d68`, and `1233605cf9afbf3a412c2476dbb49b98ea901c33c745472fb7f89357737daa65`. The stretch fence SHA-256 is `fb15e342799e832ad2cef4d673eccafd74e5b8e6dc60c68c007b968b5b918633`, content line 506, 10 statements. `lab_proof.py check` exited 0 against this page before this record was appended. Appending this record does not change the page bytes. Local kind was not rerun. The hosted lab check is the run.


## Site-health summary markup

Appended 2026-12-09T01:41:02Z. PR #4557 run 48206500020, job 147971612217, failed the site health link check on this page only. The error was a Markdown code span inside a raw-HTML summary at the quiz 3 question. The class on this page is a backtick span inside `<summary>`. The only member is that question: two spans of `kubectl apply`. No other summary on this page contains a backtick, emphasis mark, or Markdown link. Both spans are now `<code>kubectl apply</code>`. The question's words are unchanged. The line count stays 650. The new page SHA-256 is `46770d951fb220a30f8a161bb0d813919dec17e4524aff257d6f7034510f1b53`. Fence bytes are unchanged, so the proof keeps the same fence hashes and line numbers and binds this digest. Outcomes are unchanged. This is not a cut of taught material.
