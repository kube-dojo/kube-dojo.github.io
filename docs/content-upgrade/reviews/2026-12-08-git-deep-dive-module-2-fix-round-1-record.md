# Git Deep Dive 2 source fix round 1

The source receipt builder refused issuance with `material_omissions` (`retryable: false`). GPT-6.2 Sol, the round 1 verifier, re-verified 189 of the 229 claims, and 40 judgments carried forward. Combined, 209 claims are supported, 16 unsupported and 4 contradicted, 12 guidance premises are negative, and the whole-page census found 9 omissions. That is 41 negatives in 6 classes, down from 80 in round 1. Of five verdict flips, a blind Gemini 4 Neon High adjudication decided one as SUPPORTED and four as UNSUPPORTED. [Combined verdicts](2026-12-08-git-deep-dive-module-2-fix-round-1-source-verdicts.json)

## Frozen inputs

The fix-1 repair landed in [PR #4472](https://github.com/kube-dojo/kube-dojo.github.io/pull/4472) as `bd11b145334daeee854e67c8221d62cdf2827006`. The English lesson has Git blob `47b70f2386a452cd3fc999a4c2eef9ec3c67ddc3`, SHA-256 `02fb345403699233373a6430dd481eb193cc0ad1b881d902ceda0bb601efbc99` and 961 lines. The canonical seed SHA-256 is `3d1e919714661124f07f9f1fa6da36e54425efdf8345e9d221c5f972ff654423`; it holds 229 claims, 35 of them guidance, against 83 sources. Claude Opus 5.5 (Anthropic) authored the seed and the repair. [Repair record](2026-12-08-git-deep-dive-module-2-fix-1-repair.md) · [Canonical seed](../../citation-seeds/prerequisites-git-deep-dive-module-2-advanced-merging.json)

Main's builder produced packet SHA-256 `a6992e17dcf27c2d572a115458b930a01a04ec7c120fc3c2bd53d9e164633954` from that seed. It used parent seed `014eb30b6135fe9586ab4d6116d2d0394568b44a407a8359035644a693e8605c`, prior verdicts `7dad63b4dc7bed16bd0111a213085bf62176588d00dc3dad6c797c7c6131a5e8` ([round 1 verdicts](2026-12-08-git-deep-dive-module-2-round1-source-verdicts.json)) and `--full-census`. That digest equals the scratch packet built before the merge. The packet carries 40 judgments and re-verifies 189 claims: 79 `affected`, 43 `source_changed`, 37 `touched`, 26 `added`, 2 `guidance_label_changed` and 2 `claim_class_changed`. The census scope is `page`, and GDD2-017 is removed. The 16 reduced packets, 15 of 12 claims and one of 9, shared the unpublished Git pin `a49f73ef608fae5d792bf74a933ba64b28233703`, whose parent is the merge commit. [Source receipt procedure](../source-receipt-procedure.md)

## Editorial, lab, and deployment

Gemini 4 Neon High approved these page bytes in read-only task `turn-kd-36-gdd2fix1-ed3`. It scored 37/40 for the lesson and 22/25 for practice, and approved all 35 guidance claims. The [guidance editorial record](2026-12-08-git-deep-dive-module-2-fix-1-guidance-editorial.json) binds the page digest above.

The **Lab proofs on kind** run `48019053279` concluded `success` on the push of the merge to `main`: job `147315251011`, attempt 1, at `bd11b145334daeee854e67c8221d62cdf2827006`. Its artifact `16148719964` (`sha256:49b55481ef3df7b7bc80adc9ea54a4f7bbac4844dad05eaecab0a805b2951545`) indexes the page SHA-256 above, proof `scripts/labs/proofs/gdd-2-advanced-merging.json` with SHA-256 `4ab1a2ffd6e260ac091602af9aba78692e4942319c9def5f3b30ea662bb1cfea`, and Git 2.56.1. All 15 blocks report `PASS`, with 87 statements and 57 verification statements. No claim cites the run. [Lab run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48019053279)

The deployed page matched the frozen digest and returned HTTP 200 from Pages run `48028785887` at `2026-12-08T09:44:03Z`. All five HTML checks passed on deployed head `8f4bfb597a9a07da986092444c79ae1cbd763978`, which carries the page unchanged. The checks cover the GitHub-scoped branch protection sentence, the conflict-free `cherry-pick -x` scope, the version note and the next-module link. The HTML SHA-256 is `acb525633625c02f94d05816f6017db7c69fa6582ae6b9141f647a7951a08e53`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48028785887) · [Deployed smoke](2026-12-08-git-deep-dive-module-2-fix-round-1-deployed-smoke.json)

## Validated batches

The Codex route attested `gpt-6.2-sol` (OpenAI), the round 1 verifier identity, at high effort in read-only mode for every batch, pinned to the commit above, with at most two batches in flight. Each accepted reply passed the frozen packet binding, claim coverage, candidate, snapshot digest and literal quote checks.

| Batch | Attempt | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | a | `d25e6d12fe77416488ef1a88202e41f3` | 11 | 1 | 0 | 9 |
| 2 | b | `cdb900e8536847ec8db40cc637475e18` | 11 | 1 | 0 | 0 |
| 3 | a | `0546bb075723417cbc061e6b316a1aea` | 12 | 0 | 0 | 0 |
| 4 | a | `d7b54c94023d4f708dda4fb154d0e2e0` | 11 | 1 | 0 | 0 |
| 5 | a | `288c8677d9774d79b90515ffd42367a2` | 12 | 0 | 0 | 0 |
| 6 | a | `3174d36fe2ce48be8408f3893419c778` | 11 | 1 | 0 | 0 |
| 7 | a | `1a464b5ad33f4012924c74a14a8bd5a4` | 12 | 0 | 0 | 0 |
| 8 | a | `ca7e5be58d554e71a25977c954497bcd` | 10 | 1 | 1 | 0 |
| 9 | b | `eec8b51f82a44894a4c1d97ef93bec03` | 11 | 1 | 0 | 0 |
| 10 | b | `858d16219a5b4661b64549cc5ad92239` | 10 | 1 | 1 | 0 |
| 11 | a | `3b192964e1854471828a8eeab2b51bab` | 11 | 1 | 0 | 0 |
| 12 | a | `114bc7c005624df5b9bf170f74975a3e` | 12 | 0 | 0 | 0 |
| 13 | a | `828df2803037491d84e180a2a9970d29` | 10 | 2 | 0 | 0 |
| 14 | a | `a2a6565993d84120a44eb3ce8e87ade9` | 10 | 1 | 1 | 0 |
| 15 | a | `db8604cc4ec9493da69e5a6d818d9d0a` | 8 | 3 | 1 | 0 |
| 16 | a | `9555fcac968e456f875412b69e75199a` | 6 | 2 | 1 | 0 |

Three first attempts were rejected and are kept in the round archive. Batch 2 attempt a (nonce `73fac4f8548a4573943a112673f23842`) cited GDD2-026 with a snapshot digest that is not in the packet. Batch 9 attempt a (`7fa4c25b1c9a4a3f862e905f0be9ef87`) and batch 10 attempt a (`af5653bd73964dfa937b2ee6e7be5063`) exceeded the 24 KiB reply limit (`reply_too_long`). Their replacement attempts ran on the same pin and verifier identity; the prompt added one line asking for a reply under 20 KiB.

## Verdict flips and adjudication

Five re-verified claims kept their round 1 claim digest but changed verdict. Each was adjudicated blind, with one claim per packet, by Gemini 4 Neon High (Google) on AGY in read-only mode, pinned to the same commit. Google is outside the author's family and the verifier's.

| Claim | Round 1 (Sol) | Fix round 1 (Sol) | Adjudication | Task, run nonce |
| --- | --- | --- | --- | --- |
| GDD2-051 | SUPPORTED | UNSUPPORTED | UNSUPPORTED | `turn-kd-36-gdd2fix1-adj051`, `0d14e382683b44cc88a52a0ce76b479f` |
| GDD2-101 | SUPPORTED | CONTRADICTED | SUPPORTED | `turn-kd-36-gdd2fix1-adj101`, `9a872f46d88445d6908386f2b801f20b` |
| GDD2-140 | SUPPORTED | UNSUPPORTED | UNSUPPORTED | `turn-kd-36-gdd2fix1-adj140`, `56eab7b6a4ae4ef285c3198672bce1ad` |
| GDD2-158 | SUPPORTED | UNSUPPORTED | UNSUPPORTED | `turn-kd-36-gdd2fix1-adj158`, `a08eb2ff7f5743dca7752700e4a91dcd` |
| GDD2-162 | SUPPORTED | UNSUPPORTED | UNSUPPORTED | `turn-kd-36-gdd2fix1-adj162`, `77c47ff04152476db0aedc7f64ee51ec` |

## Receipt and ledger check

The combined verdicts have SHA-256 `200c4015c110704775b980d151ee31a4202cd8f009c3d2e18cc483fbea4512a4`. The receipt builder exited 1 with `{"status": "material_omissions", "retryable": false}` and wrote no receipt. Its inputs were the seed, the packet, the retained captures, the guidance editorial, the prior seed and verdicts, the 16 accepted batch attempts and the five adjudication attempts. Because the builder refuses before it replays captures, the runner called `verify_retained` separately, and all 78 external captures replayed. No source carries a redaction. No receipt exists, so receipt `check` has no candidate to evaluate. The runner gave `check` this round's committed verdicts in place of a receipt, with the retained captures. It exited 1 with `{"status": "claim_verdict", "retryable": false, "detail": "claim GDD2-013 is not SUPPORTED (UNSUPPORTED)"}`, because `check` validates the claim verdicts before it reads the ledger. The ledger's `pages` section on `main` has no row for this lesson. That is a separate obstacle: a future passing candidate would meet `live ledger needs exactly one page row` on a direct `check`.

## Finding classes

| Class | Meaning | Claims, premises and omissions |
| --- | --- | --- |
| Implied premise of labelled advice without a source | The verifier confirmed the advice label and judged one premise of the advice unsupported by the claim's candidates. Each such premise is one the author did not list: that a server-side dry run persists nothing, that a deployment process gives recovery procedures, that the validation steps apply to policy-as-code, which version is on disk at a `UD` stop, that syntax and behaviour need separate validation, that the illustrative `kubeconform` call accepts a trailing `-` with the 1.37.0 strict schemas, that short-lived review branches simplify integration, what an editor's "Accept Current Change" applies to, and that a required review covers every integration route. | `GDD2-066`, `GDD2-066.GDD2-066-I3`, `GDD2-093`, `GDD2-093.GDD2-093-P4`, `GDD2-107`, `GDD2-107.GDD2-107-I4`, `GDD2-128`, `GDD2-128.GDD2-128-I1`, `GDD2-209`, `GDD2-209.GDD2-209-P4`, `GDD2-213`, `GDD2-213.GDD2-213-P5`, `GDD2-216`, `GDD2-216.GDD2-216-P3`, `GDD2-219`, `GDD2-219.GDD2-219-P2`, `GDD2-223`, `GDD2-223.GDD2-223-P4` |
| Tool behaviour stated more absolutely than its source | A claim or an advice premise states a tool behaviour more absolutely than the captured source does. The strict Deployment schema also allows null values in `matchLabels` and the template labels. Git also reports conflicts outside text hunks, such as submodule conflicts. A clean three-way merge commits at once, so the decision table's "Validation Before Commit" cannot apply to it. | `GDD2-115`, `GDD2-115.GDD2-115-I3`, `GDD2-167`, `GDD2-221`, `GDD2-221.GDD2-221-P1`, `GDD2-228`, `GDD2-228.GDD2-228-P2` |
| Lesson prose with a part no candidate states | A factual sentence in the lesson prose has one part that none of its candidates establishes. The version note covers the octopus source and rerere configuration links, but its candidates hold only the strategy and merge-configuration pins. The marker labels are said to vary with the repository. The staging sentence states what staging does not establish for Kubernetes manifests and directs validation before the commit. The adjudicator kept that last one UNSUPPORTED after a verdict flip. | `GDD2-013`, `GDD2-027`, `GDD2-051` |
| Exercise step, hint or prerequisite beyond its candidates | A Hands-On Exercise hint, step or prerequisite says what commands do in this lab, but its candidates document the commands only in general. The unsupported parts are: that `git show :2:` prints the whole file, and the hint's broader claim that `UU` appears for each file both sides modified, where `git status` documents `UU` only for an unresolved conflict; that 1.37.0 schemas exist and that a renamed `configMapRef` refers to a missing ConfigMap; how the shell redirection writes the copy; that a last-head octopus conflict leaves an abortable merge in progress; and which commands the blocks run, with the variables and directory they share. GDD2-140, 158 and 162 kept UNSUPPORTED after adjudication. | `GDD2-140`, `GDD2-158`, `GDD2-162`, `GDD2-227` |
| Census: implied premise of labelled advice | The whole-page census found a labelled advice sentence that rests on a premise no seed premise lists. The premises are: Git messages can vary by version; a literal credential is readable by anyone who can read the manifest; `rerere` does not check a replayed resolution's correctness; small branches keep review focused. | `Omission 2`, `Omission 5`, `Omission 7`, `Omission 8` |
| Census: unseeded statement | The whole-page census found material content that no seed claim covers. Three factual sentences: what reading the graph helps with, that merge inputs and the strategy are separate, and that history does not establish the command or intent behind a lost change. One unlabelled advice sentence: inspect the index after a failed automatic merge. One behaviour the worked example relies on without stating it: Kustomize rewrites the Secret reference to the suffixed generated name. | `Omission 1`, `Omission 3`, `Omission 4`, `Omission 6`, `Omission 9` |

## Verifier rationales

Each rationale below is copied verbatim from the combined verdicts file. An adjudicated claim shows the adjudicator's rationale, which replaced the batch verdict.

### GDD2-013, UNSUPPORTED

Lesson prose with a part no candidate states.

> The release page establishes the tag-to-commit mapping. The merge-strategies and merge-configuration captures establish those two pins. The GIT-VERSION-GEN capture establishes the version declared at that commit. The candidate set leaves the lesson's octopus implementation and rerere configuration destinations unverified.

### GDD2-027, UNSUPPORTED

Lesson prose with a part no candidate states.

> The configuration snapshot documents markers in working-tree files and the base text in diff3. The merge manual illustrates labels identifying the sides, but neither candidate establishes that the label text varies with the repository.

### GDD2-051, UNSUPPORTED

Lesson prose with a part no candidate states.

> Line 180 carries no Lesson advice label, so the claim is judged as factual. Only the final clause (finishing a resolved merge with `git commit` after `git add`) is established, by https://git-scm.com/docs/git-merge (HOW TO RESOLVE CONFLICTS). Neither candidate source establishes that Git staging fails to establish selector-to-label matching, reference existence, or workload behavior, nor the directive to validate the rendered configuration and its relationships before `git commit`. https://git-scm.com/docs/git-merge never mentions Kubernetes, selectors, labels, references, workloads, or manifest validation. https://github.com/yannh/kubeconform/blob/v0.8.0/Readme.md (Limits of Kubeconform validation) covers only Kubeconform's OpenAPI schema validation limits and unnamed server-side controller validations (#65, #122, #142), saying nothing about Git staging, selector/label matching, reference existence, workload behavior, rendered configurations, or cross-resource relationships.

### GDD2-066, UNSUPPORTED

Implied premise of labelled advice without a source.

> The label is present. The captured sources establish the live lookup and the use of server dry run for additional validation. They leave the implied non-persistence of the dry run unverified.

### GDD2-066.GDD2-066-I3, UNSUPPORTED

Implied premise of labelled advice without a source.

> The kubeconform README identifies the server validation gap without specifying persistence behavior. The kubectl diff reference describes a different command, and the Secret task contains no server dry-run documentation.

### GDD2-093, UNSUPPORTED

Implied premise of labelled advice without a source.

> The label is present. The candidates support focused branches and configurable pre-merge gates. Deployment recovery remains unestablished.

### GDD2-093.GDD2-093-P4, UNSUPPORTED

Implied premise of labelled advice without a source.

> GitHub flow documents how to revert the pull request. The branch protection snapshot documents pre-merge deployment gates. Neither establishes recovery for the deployed application.

### GDD2-107, UNSUPPORTED

Implied premise of labelled advice without a source.

> The policy-as-code case leaves Kubernetes validation applicability unverified.

### GDD2-107.GDD2-107-I4, UNSUPPORTED

Implied premise of labelled advice without a source.

> The Kustomize guide and kubeconform README cover Kubernetes resources. They do not establish which schemas or server checks cover the table's policy-as-code case.

### GDD2-115, CONTRADICTED

Tool behaviour stated more absolutely than its source.

> Git merge documents that a normal clean three-way merge commits immediately. Reviewing that commit cannot precede its creation.

### GDD2-115.GDD2-115-I3, CONTRADICTED

Tool behaviour stated more absolutely than its source.

> Git merge commits on success unless asked to pause.

### GDD2-128, UNSUPPORTED

Implied premise of labelled advice without a source.

> The candidates support both commands but do not establish which version is on disk at the UD stop.

### GDD2-128.GDD2-128-I1, UNSUPPORTED

Implied premise of labelled advice without a source.

> Git status and wt-status.c identify the deleted side. Git merge and git add do not specify the UD worktree contents.

### GDD2-140, UNSUPPORTED

Exercise step, hint or prerequisite beyond its candidates.

> Factual claim (in Hint 2, not labeled as lesson advice). None of the three candidate sources establishes that `git show :2:<file>` and `git show :3:<file>` print each side's whole file: https://git-scm.com/docs/gitrevisions states only that `git-show[1]` can take revision parameters denoting blobs and that `:2:<path>` and `:3:<path>` name the stage 2 and stage 3 index blob objects during a merge, without documenting what `git show` outputs for a blob (git-show documentation is absent from candidate_source_refs). In addition, https://git-scm.com/docs/git-status defines `UU` as `unmerged, both modified` only when a merge conflict has occurred and has not yet been resolved, rather than for every file both sides modified. Only `git ls-files -u` listing unmerged stages is fully established by https://git-scm.com/docs/git-ls-files.

### GDD2-158, UNSUPPORTED

Exercise step, hint or prerequisite beyond its candidates.

> The three candidate sources document the basic CLI syntax and flags used (sed script/file operands and s/regexp/replacement/ in sed.1.html; kubeconform -strict, -kubernetes-version string, -summary and file operands in kubeconform v0.8.0 Readme.md; grep -n and pattern/file operands in grep.1.html), but they do not establish all of the claim in page context. Specifically: (1) kubeconform v0.8.0 Readme.md only documents the -kubernetes-version option with example 1.18.0 and references the external yannh/kubernetes-json-schema registry for recent versions; none of the candidate sources establishes that Kubernetes version 1.37.0 exists or has schemas available in that registry so that the runnable command kubeconform -strict -kubernetes-version 1.37.0 -summary will validate against 1.37.0; (2) none of the three candidate sources (sed.1.html, kubeconform Readme.md, grep.1.html) establishes the Kubernetes Deployment/ConfigMap reference semantics (that rewriting name: api-settings to name: absent-settings in deployment.yaml produces a Deployment referencing a ConfigMap) or the Bash output redirection (>) used to write the copy outside the repository.

### GDD2-162, UNSUPPORTED

Exercise step, hint or prerequisite beyond its candidates.

> The candidate sources document the individual commands (git rev-parse resolving a branch ref in git-rev-parse, git status --short in git-status, multi-head octopus merges and git merge --abort for an in-progress conflict resolution in git-merge), but none of the three candidates establishes the claim in context: that running an octopus merge with the conflicting branch listed last (git merge feature/ingress feature/autoscaling feature/log-level) leaves an in-progress conflict state that can be inspected and then aborted with git merge --abort. In git-merge, the octopus strategy section states only that octopus refuses a complex merge that needs manual resolution and does not document branch-order-dependent behavior where a last-head conflict leaves an abortable merge in progress (unlike an earlier-head conflict).

### GDD2-167, CONTRADICTED

Tool behaviour stated more absolutely than its source.

> The strict Deployment schema allows null as well as string values in both maps, so the stated schema typing is too narrow. The schema has no cross-field comparison, and the Deployment docs confirm API rejection for a mismatch, apps/v1 selector immutability, and the need to recreate the Deployment to change its selector.

### GDD2-209, UNSUPPORTED

Implied premise of labelled advice without a source.

> The step is labeled and the editing workflow is supported. The assigned sources leave the factual premise for separate syntax and behavior validation unverified.

### GDD2-209.GDD2-209-P4, UNSUPPORTED

Implied premise of labelled advice without a source.

> The git-merge and git-add snapshots establish text resolution and staging. Neither addresses the relationship between the resolved file's syntax and its behavior.

### GDD2-213, UNSUPPORTED

Implied premise of labelled advice without a source.

> The sequence is documented. The exact illustrative validator invocation remains unverified.

### GDD2-213.GDD2-213-P5, UNSUPPORTED

Implied premise of labelled advice without a source.

> The Kubeconform README shows piping without a trailing dash and gives a URL template without confirming 1.37.0 strict schemas.

### GDD2-216, UNSUPPORTED

Implied premise of labelled advice without a source.

> The pin and maintenance workflow are documented. The short-lived review-branch benefit remains unverified.

### GDD2-216.GDD2-216-P3, UNSUPPORTED

Implied premise of labelled advice without a source.

> gitworkflows discusses small changes, GitFlow recommends a simpler flow for continuous delivery, and Argo CD describes revision selection. None ties review-branch duration to simpler integration.

### GDD2-219, UNSUPPORTED

Implied premise of labelled advice without a source.

> The Git checkout risk is documented. The named editor shortcut’s scope is unverified.

### GDD2-219.GDD2-219-P2, UNSUPPORTED

Implied premise of labelled advice without a source.

> git-checkout and git-merge do not document the editor action’s file scope.

### GDD2-221, CONTRADICTED

Tool behaviour stated more absolutely than its source.

> The selector example supports the advice. Git documents a conflict outside text hunks.

### GDD2-221.GDD2-221-P1, CONTRADICTED

Tool behaviour stated more absolutely than its source.

> git-merge documents ort conflicts over submodule commit ancestry.

### GDD2-223, UNSUPPORTED

Implied premise of labelled advice without a source.

> The Git manuals support the local checks and the shared-history concern. They establish no review requirement covering every integration route in this scenario.

### GDD2-223.GDD2-223-P4, UNSUPPORTED

Implied premise of labelled advice without a source.

> The status, rebase and pull manuals document Git behavior. They contain no governing review policy for the team's integration routes.

### GDD2-227, UNSUPPORTED

Exercise step, hint or prerequisite beyond its candidates.

> The GitHub snapshots establish the archive and default schema locations. The Bash and utility manuals describe generic shell and command behavior and leave the lab's command list and cross-block variable and directory dependencies unverified.

### GDD2-228, CONTRADICTED

Tool behaviour stated more absolutely than its source.

> Comparing the selector with the template labels addresses the API rule. The retained strict schema contradicts the premise that the maps are typed with string values alone.

### GDD2-228.GDD2-228-P2, CONTRADICTED

Tool behaviour stated more absolutely than its source.

> The retained schema explicitly allows null at both map-value paths alongside strings. Both map properties also allow null.

### Omission 1, OMISSION

Census: unseeded statement.

> Lines 35-35: "Understanding that graph helps you select an integration method and investigate a conflict." The practical link between reading the graph and investigating a conflict is separate from the selected claim about how Git finds the merge inputs.

### Omission 2, OMISSION

Census: implied premise of labelled advice.

> Lines 37-37: "Record your own `git --version` before comparing messages or strategy names." For the advice about messages, the implied premise is that diagnostic output can vary by Git version. The listed premises cover version reporting and the strategy alias change.

### Omission 3, OMISSION

Census: unseeded statement.

> Lines 154-154: "Identifying the merge inputs is separate from choosing how Git combines them." This distinguishes ancestry-based selection of merge inputs from the strategy's job of combining them. The seeded strategy description covers the latter operation.

### Omission 4, OMISSION

Census: unseeded statement.

> Lines 162-162: "When Git cannot combine changes automatically, inspect the index and decide how to resolve them." This unlabelled advice makes index inspection part of deciding how to resolve a failed automatic merge, before the lesson splits into conflict types.

### Omission 5, OMISSION

Census: implied premise of labelled advice.

> Lines 184-184: "the password is a dummy value shown in plaintext. **Lesson advice.** Do not store real secrets this way." The advice assumes that a real credential entered as a literal would be visible to anyone who can read the source manifest. The listed premise covers generation from literals.

### Omission 6, OMISSION

Census: unseeded statement.

> Lines 264-283: "Kustomize appends a content hash suffix to generated Secret names, so compare the rendered Secret name with the Deployment's reference rather than the names in these fragments." The worked resolution uses the unsuffixed name in `secretKeyRef`. Its intended linkage depends on Kustomize rewriting the recognized reference to the generated name, a behavior distinct from adding the suffix.

### Omission 7, OMISSION

Census: implied premise of labelled advice.

> Lines 297-297: "Reuse is not validation: inspect the result, stage the resolved files if needed, and complete the merge." The advice depends on `rerere` leaving the semantic correctness of the replayed resolution unverified. The listed premises describe replay and optional staging.

### Omission 8, OMISSION

Census: implied premise of labelled advice.

> Lines 367-367: "Keep each review branch small so the change stays focused". This gives a causal reason for the advice about review scope. The listed premises cover pull requests and branch protection, and the separate short-lived-branch claim covers accumulated divergence.

### Omission 9, OMISSION

Census: unseeded statement.

> Lines 493-493: "the history alone does not establish the command or the intent." This limits what a reviewer can infer about the mechanism of a lost change. The seeded investigation steps explain which diffs to inspect and leave this limit on identifying the command unstated.

## Residual

The lesson stays unaccepted. The next step is a fix-2 repair of these 41 negatives in the six classes above, with a fix round 2 on its landed bytes. turn-kd-36 decides its dispatch.
