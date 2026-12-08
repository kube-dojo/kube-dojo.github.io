# Git Deep Dive 2 source verification round 1

The source receipt builder refused issuance with `material_omissions` (`retryable: false`). GPT-6.2 Sol supported 158 of 204 claims, found 43 unsupported and contradicted three. Eight guidance premises were negative. The whole-page census found 26 omissions. There were zero unreadable judgments. [Combined verdicts](2026-12-08-git-deep-dive-module-2-round1-source-verdicts.json)

## Frozen inputs

Preparation PR #4420 merged as `319405667f761f3a27ca3225fc0779356c1597be`. The runner re-read the inputs on `main` at `b53c1a503e3e6cba4514c5dfb00a71f9597fb088`, which still holds them unchanged. The English lesson has Git blob `7724a49baa634f010e2801f02e32e6d4beb4e502`, SHA-256 `b15755d360e8e12651d46ace88dad5f51571941ed657e36096f7bd3a75e80f8f` and 958 lines. The seed SHA-256 is `014eb30b6135fe9586ab4d6116d2d0394568b44a407a8359035644a693e8605c`. It contains 204 claims, including 11 guidance claims, against 62 external captures and four Git snapshots. No seed claim has `kind: "lab_run"`. The runner verified all 62 raw captures with `verify_retained`; no source carries a redaction. [Preparation PR](https://github.com/kube-dojo/kube-dojo.github.io/pull/4420) · [Canonical seed](../../citation-seeds/prerequisites-git-deep-dive-module-2-advanced-merging.json) · [Preparation record](2026-12-08-git-deep-dive-module-2-source-repair.md)

Main's builder reproduced packet SHA-256 `2c671664e145455dec4cdbbfaf497b779cade41f2c07dba21fc6f5e5c5dffcad`, equal to the preparation record. Seventeen reduced packets contain 12 claims each, in claim order, and match the preparation's batch plan. They share unpublished Git pin `a6c3f3dd40bcefc301e188508209d8c3718738f4`, whose parent is `b53c1a503e3e6cba4514c5dfb00a71f9597fb088`. Batch 1 checked the whole page for omitted material claims. Claude Opus 5.5 (Anthropic) authored the seed and the preparation; the verifier family (OpenAI) and the editorial family (Google) are both outside it. [Source receipt procedure](../source-receipt-procedure.md)

## Editorial, lab, and deployment

Gemini 4 Neon High approved the final page bytes in read-only task `turn-kd-35-gdd2prep-ed3` with 37/40 for the lesson, 22/25 for practice and all 11 guidance claims. The guidance approval record binds the page digest above. [Guidance editorial](2026-12-08-git-deep-dive-module-2-guidance-editorial.json) · [Final editorial](2026-12-08-git-deep-dive-module-2-source-repair.md#final-editorial)

The **Lab proofs on kind** run `47968943896`, job `147149896371`, attempt 1, concluded `success` on a push to `main` at `319405667f761f3a27ca3225fc0779356c1597be`. The runner downloaded artifact `16128351159`. Its ZIP SHA-256 `095b9561dea03f2846c037aac314bf4726f3dadbe8140a19d045a735c1d07937` equals the artifact digest GitHub reports. The Git Deep Dive 2 index names the page SHA-256 above, proof `scripts/labs/proofs/gdd-2-advanced-merging.json` with SHA-256 `801f5fc07ed61cb076df6e9bc124b20cc5a788bf0d35fef068de43ab210b6b4d`, checkout `319405667f761f3a27ca3225fc0779356c1597be` and Git 2.56.1. All 15 blocks report `PASS`. The record holds 94 statements and 56 verification statements; the three non-zero exits are the expected merge stops of the two-file conflict and both octopus attempts. This round used the run as lab execution evidence only; no claim cites it. [Lab run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47968943896)

The deployed page matched the frozen digest and returned HTTP 200 on Pages run `47983237525` at `2026-12-08T04:12:58Z`. Five HTML checks passed on deployed head `ac8e35d28f1a901c80177c1d98c5e35c8859ac4b`, which carries the page unchanged. The HTML SHA-256 is `e285b431122298d79f5cc7bfb26ac985e043ade3d109b9d8959753aee2008717`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47983237525) · [Deployed smoke](2026-12-08-git-deep-dive-module-2-round1-deployed-smoke.json)

## Validated batches

The Codex route attested `gpt-6.2-sol` (OpenAI) at high effort in read-only mode for every batch, pinned to the commit above. Batches 1 to 10 ran two at a time. A batch 10 dispatch was deferred once by admission, so batches 11 to 17 ran one at a time. Each accepted reply passed the frozen packet binding, claim coverage, candidate, snapshot digest and literal quote checks.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | ---: | ---: | ---: | ---: |
| 1 | `2519024092aa45f49d4592a32097a18a` | 4 | 8 | 0 | 26 |
| 2 | `0c47a3482ded4bd784ccf6c0e3d37676` | 8 | 3 | 1 | 0 |
| 3 | `380990b863ac463e96393bc7b8276e78` | 11 | 1 | 0 | 0 |
| 4 | `26063d0a144741039f4651f1f149dbfe` | 11 | 1 | 0 | 0 |
| 5 | `c4f36f1a8927463683d240da91dcc8ed` | 12 | 0 | 0 | 0 |
| 6 | `1da4bb628e204e55b420db3b34ff8ae4` | 10 | 2 | 0 | 0 |
| 7 | `821d851bece7416bb7fcf8dffbb6021f` | 11 | 0 | 1 | 0 |
| 8 | `d09b47c16e3945b19e2732ab91f1512c` | 8 | 4 | 0 | 0 |
| 9 | `f2bc321099c44619a6ede2456332f659` | 10 | 2 | 0 | 0 |
| 10 | `feaa67b2b49e4084ae3744bad0c75a92` | 9 | 3 | 0 | 0 |
| 11 | `2b051569543548d78b8210ec342e4ecc` | 8 | 4 | 0 | 0 |
| 12 | `e270ad053a124129a029addf0745d9fd` | 6 | 6 | 0 | 0 |
| 13 | `37a490e2ee1b4c05b4e4bbf91803d70a` | 8 | 4 | 0 | 0 |
| 14 | `e4d48343e9b44737bc75a8c12c0294b1` | 9 | 2 | 1 | 0 |
| 15 | `4e28b75578024c678bece33d44b9e1d5` | 10 | 2 | 0 | 0 |
| 16 | `eb6ff5ed1cbd4c64bd9018fc52ae7313` | 11 | 1 | 0 | 0 |
| 17 | `e6b25719f14f429285c12f57f5c58b95` | 12 | 0 | 0 | 0 |

The first reply for batch 17 (nonce `b103f67f0d424b0a801536d4d6483294`) cited the Deployment capture for GDD2-199 with a snapshot digest that differed from the packet value by two characters. The runner rejected it and retained it in the round archive. The replacement reply passed validation on the same pin and verifier identity.

Of the 11 guidance claims, five were SUPPORTED as labelled advice with every premise supported: GDD2-038, 060, 087, 106 and 116. GDD2-021, GDD2-066, GDD2-102 and GDD2-114 were judged as labelled advice with a negative verdict. The verifier reclassified GDD2-093 and GDD2-095 as factual because the page labels those sentences **Tradeoff**, not lesson advice, and judged both UNSUPPORTED.

The combined verdicts have SHA-256 `7dad63b4dc7bed16bd0111a213085bf62176588d00dc3dad6c797c7c6131a5e8`. The receipt builder, given the seed, packet, retained captures, guidance editorial and the 17 accepted attempts, exited 1 with `{"status": "material_omissions", "retryable": false}` and wrote no receipt. Receipt `check` has no candidate to evaluate. The ledger's `pages` section on `main` has no row for this lesson; it has only a `work` row.

## Finding classes

| Class | Meaning | Claims, premises and omissions |
| --- | --- | --- |
| Module metadata without page-specific evidence | A frontmatter or banner value of this lesson (sidebar order, description, prerequisites, revision flag, complexity) cites repository files that describe the track, the workflow or the marker format, not the value this lesson sets. | `GDD2-002`, `GDD2-003`, `GDD2-004`, `GDD2-006`, `GDD2-007`, `GDD2-009` |
| Git release identity of the pinned commit | The captured Git files at commit `a018953688f1b10bddf91bff8747068f5f4746a4` carry no tag or release evidence that the commit is Git 2.56.0; the version note also states a check date that no candidate records. | `GDD2-013`, `GDD2-170`, `GDD2-172`, `GDD2-186` |
| Exercise steps and results without lab-run evidence | The claim states what this lesson's exercise sets, runs or prints: Task 1's fast-forward check, the `diff3` setting, the `AUTO_MERGE` diff, and the kubeconform results of Tasks 4 and 5. Its candidates document the tools in general (manuals, configuration pages, the kubeconform README and source) and do not establish that exercise-specific step or result. The main-push lab record runs each of these steps, but the seed binds no `lab_run` candidate. | `GDD2-017`, `GDD2-027`, `GDD2-150`, `GDD2-152`, `GDD2-159` |
| Kubeconform release download beyond the capture | The release-page snapshot does not retain the asset list or checksum file the download relies on, and the other candidates do not establish the rest of the setup: the `uname` output pairs, the archive member name, and changes confined to the practice directory. For GDD2-137 the verifier also reports a control-flow gap: `test` only returns a status, so with default Bash settings extraction can proceed after a failed comparison. | `GDD2-134`, `GDD2-136`, `GDD2-137` |
| Lab code block with an undocumented command or field | The block's Git steps are supported, but one shell command or manifest field it uses (`printf`, `cat`, the readiness probe fields) has no candidate that documents it. | `GDD2-142`, `GDD2-144`, `GDD2-147`, `GDD2-149` |
| Git behaviour contradicted by its candidate | The cited manual states a narrower or different behaviour than the lesson: `--ff-only` refusals have causes other than divergence, the `-x` trailer is documented for conflict-free picks, and the remerge diff header comes before the conflict line. | `GDD2-021`, `GDD2-021.GDD2-021-P3`, `GDD2-083`, `GDD2-157` |
| Git, YAML or validator behaviour beyond the cited candidates | The lesson states a tool behaviour that no candidate of that claim states: the graph shape after a fast-forward, missing markers in delete/modify conflicts, `git bisect` granularity, marker deletion breaking YAML, `git rm` as a resolution, omitted dependencies in a pick, the octopus stop states and the recorded-merge audit views, what a schema check accepts, and whether kubeconform reads a trailing `-` operand with strict schemas at the `1.37.0` pin (the illustrative render command, which the lab does not run). | `GDD2-022`, `GDD2-040`, `GDD2-064`, `GDD2-113`, `GDD2-121`, `GDD2-128`, `GDD2-132`, `GDD2-133`, `GDD2-167` |
| Operational generalizations and tradeoffs without a source | A general statement about integration practice goes beyond what its candidates say: what consumes merged text, what a clean merge can leave stale, how delayed integration grows divergence, whether passing checks can be a merge requirement, that tests and review can miss defects and deployment approval and recovery follow risk, whether conflicts remain under frequent integration and when incomplete work needs a release boundary, which rendering, policy and validation steps the two tables prescribe and what each verifies, which runtime check shows the Secret is consumable, the owner-only force-push rule, and whether trunk-based development fits a two-release maintenance scenario. | `GDD2-010`, `GDD2-011`, `GDD2-066`, `GDD2-066.GDD2-066-P4`, `GDD2-091`, `GDD2-092`, `GDD2-093`, `GDD2-095`, `GDD2-107`, `GDD2-115`, `GDD2-131` |
| Labelled advice with no candidate sources | The advice label is confirmed, but the claim has no candidate sources, so each material premise is unsupported. | `GDD2-102`, `GDD2-102.GDD2-102-P1`, `GDD2-102.GDD2-102-P2`, `GDD2-102.GDD2-102-P3`, `GDD2-114`, `GDD2-114.GDD2-114-P1`, `GDD2-114.GDD2-114-P2`, `GDD2-114.GDD2-114-P3` |
| Unlabelled advice or procedure | The whole-page census found a sentence that tells the learner what to do, with no lesson-advice label and no seed claim covering it. | `Omission 2`, `Omission 3`, `Omission 5`, `Omission 7`, `Omission 8`, `Omission 9`, `Omission 10`, `Omission 11`, `Omission 12`, `Omission 13`, `Omission 14`, `Omission 16`, `Omission 17`, `Omission 18`, `Omission 19`, `Omission 20`, `Omission 21`, `Omission 22`, `Omission 23`, `Omission 25` |
| Unseeded factual assertion | The whole-page census found a factual statement or a stated precondition that no seed claim or census entry covers: prerequisite scope, index behaviour, the limit of Git's decision, platform controls, environment and execution prerequisites (the tools, network access, and running every block in one shell in order), and what only a cluster can show. | `Omission 1`, `Omission 4`, `Omission 6`, `Omission 15`, `Omission 24`, `Omission 26` |

## Verifier rationales

Each rationale below is copied verbatim from the combined verdicts file.

### GDD2-002, UNSUPPORTED

Module metadata without page-specific evidence.

> The track index gives the module's position in the curriculum table. It supplies no evidence for the module's configured sidebar order.

### GDD2-003, UNSUPPORTED

Module metadata without page-specific evidence.

> The track index establishes the three Git topics for Module 2. Its reference to Kubernetes manifests and infrastructure files describes examples across the track, leaving the Kubernetes infrastructure focus of this specific module unestablished.

### GDD2-004, UNSUPPORTED

Module metadata without page-specific evidence.

> The track index identifies Git Internals as the preceding module and lists prerequisites for the track as a whole. It supplies no module-level prerequisite designation for Module 2.

### GDD2-006, UNSUPPORTED

Module metadata without page-specific evidence.

> The captured Page completion plan at git-object://3ce6b07ea7e650e49aaab379f131f71461b9ff8a describes the general workflow. It supplies no revision status or disposition for this lesson at the pinned revision.

### GDD2-007, UNSUPPORTED

Module metadata without page-specific evidence.

> The rubric establishes the marker's syntax and recognizes MEDIUM as a valid tier. Its example supplies no tier assignment for this module.

### GDD2-009, UNSUPPORTED

Module metadata without page-specific evidence.

> The Git Deep Dive index at git-object://707e7a5160f652fbc96eb1f84101b0451f1fd293 establishes that Git Internals precedes this lesson. Its prerequisites section applies to the track, leaving the body banner's Module 2 requirement unverified.

### GDD2-010, UNSUPPORTED

Operational generalizations and tradeoffs without a source.

> Argo CD documents deployment automation consuming manifests at a tracked revision, and the Deployment reference documents controller reconciliation. The Deployment reference gives a specific API rejection rule, but neither source establishes the claimed role of admission policies and scanners in consuming merged text or how often merged text serves this full set of consumers.

### GDD2-011, UNSUPPORTED

Operational generalizations and tradeoffs without a source.

> The Kubernetes references establish the selector-to-label requirement and the dependency on a Secret generator. They document configuration behavior without establishing what a clean Git merge checks. The Git workflow manual discusses release and maintenance branch management but does not establish that a clean merge can leave assumptions that are stale for the target clusters.

### GDD2-013, UNSUPPORTED

Git release identity of the pinned commit.

> The captured GitHub merge-strategies.adoc and git-merge.adoc pages contain Git documentation at the pinned commit. Neither establishes that the commit is Git 2.56.0 or that the lesson was checked against that release’s manuals and implementation in December 2026.

### GDD2-017, UNSUPPORTED

Exercise steps and results without lab-run evidence.

> The git-merge manual documents fast-forward behavior and the git-log manual documents graph display. Neither establishes that the lesson’s Task 1 performs that merge in a practice repository and checks that main gains no merge commit.

### GDD2-021, CONTRADICTED

Git behaviour contradicted by its candidate.

> The option provides the proposed guardrail, but the git-merge manual contradicts the inference that a refusal alone diagnoses branch divergence.

### GDD2-021.GDD2-021-P3, CONTRADICTED

Git behaviour contradicted by its candidate.

> The git-merge manual documents refusals for unrelated histories and pre-merge stops for overlapping uncommitted changes. Either can prevent a fast-forward without the branches having diverged from a shared ancestor.

### GDD2-022, UNSUPPORTED

Git, YAML or validator behaviour beyond the cited candidates.

> The git-merge manual establishes that main moves to the existing feature tip without a new merge commit, so the two refs coincide. The git-log manual displays reachable history, which could already contain forks and merge commits. The prediction says only that main has not moved since the branch point, so neither candidate establishes that the whole graph is a single line.

### GDD2-027, UNSUPPORTED

Exercise steps and results without lab-run evidence.

> Git's merge manual and the pinned merge configuration document establish textual markers and the base section in diff3. The manual also illustrates side labels. Both candidates leave the exercise-specific claim that the lab sets merge.conflictStyle to diff3 unverified.

### GDD2-040, UNSUPPORTED

Git, YAML or validator behaviour beyond the cited candidates.

> Git-merge documents markers for conflicting text hunks. Git-status identifies unmerged deletions, and git-ls-files describes index entries. None establishes that a delete/modify conflict may leave the working file without inline markers.

### GDD2-064, UNSUPPORTED

Git, YAML or validator behaviour beyond the cited candidates.

> The Kustomize and Git manuals support rendering, staging and committing. The Kubeconform README documents stdin with no positional argument and a general version selector. It does not establish that the trailing positional `-` works or that the required strict schemas are available at the exact `1.37.0` pin.

### GDD2-066, UNSUPPORTED

Operational generalizations and tradeoffs without a source.

> The label is present and the assigned snapshots support the schema and live comparison premises. The runtime premise remains unverified.

### GDD2-066.GDD2-066-P4, UNSUPPORTED

Operational generalizations and tradeoffs without a source.

> The Kubeconform README covers schema validation and server-side validation limits. The kubectl diff reference covers live versus proposed configuration. Neither candidate establishes a runtime observation that verifies the workload can consume the Secret.

### GDD2-083, CONTRADICTED

Git behaviour contradicted by its candidate.

> The cherry-pick manual limits the documented -x trailer to conflict-free picks, so the lesson’s unqualified statement is contradicted for conflicting picks. The same manual supports -n and the possibility of conflicts.

### GDD2-091, UNSUPPORTED

Operational generalizations and tradeoffs without a source.

> Driessen explains release stabilization and back-merging fixes, and gitworkflows describes maintenance branches and periodic upward merges. Neither establishes the asserted increase in divergent work to reconcile when integration is delayed.

### GDD2-092, UNSUPPORTED

Operational generalizations and tradeoffs without a source.

> GitHub's guide establishes the branch, pull request feedback, default-branch merge, and configurable approval rules. It shows that checks can be configured to run and display failures, but it does not establish that passing those checks can be a configurable merge requirement.

### GDD2-093, UNSUPPORTED

Operational generalizations and tradeoffs without a source.

> The page labels the passage Tradeoff. GitHub's guide supports focused review branches and describes checks and feedback. It does not establish that tests and review can miss defects or connect deployment approval and recovery procedures to deployment risk.

### GDD2-095, UNSUPPORTED

Operational generalizations and tradeoffs without a source.

> The page labels the passage Tradeoff. The trunk-based development snapshot supports frequent integration, build health, and feature flags as a release-order tool. It does not establish that merge conflicts remain possible under frequent integration or that incomplete behavior requires a deliberate release boundary.

### GDD2-102, UNSUPPORTED

Labelled advice with no candidate sources.

> The label is present. The advice relies on premises about integration, validation and later investigation, and this claim has no assigned snapshots.

### GDD2-102.GDD2-102-P1, UNSUPPORTED

Labelled advice with no candidate sources.

> The packet assigns no candidate establishing how branch divergence affects an integration decision.

### GDD2-102.GDD2-102-P2, UNSUPPORTED

Labelled advice with no candidate sources.

> The packet assigns no candidate establishing the need for schema-aware validation of affected files.

### GDD2-102.GDD2-102-P3, UNSUPPORTED

Labelled advice with no candidate sources.

> The packet assigns no candidate establishing what different history shapes preserve for investigation.

### GDD2-107, UNSUPPORTED

Operational generalizations and tradeoffs without a source.

> The Kubeconform README establishes the schema-check boundary and additional server-side validation. The assigned snapshots do not establish what rendering produces or what reference inspection and runtime checks each verify in the layered-validation row. The Git snapshots support the merge comparisons and repository-local rerere reuse.

### GDD2-113, UNSUPPORTED

Git, YAML or validator behaviour beyond the cited candidates.

> GitHub and git-merge establish the integration-history changes, and git-rebase explains the effect of replacing commits that downstream work depends on. None of the three candidates establishes how git bisect selects revisions or that a regression on the integrated branch can only be isolated to the squash commit as a whole.

### GDD2-114, UNSUPPORTED

Labelled advice with no candidate sources.

> The label is present, and the advice relies on material differences in how the resulting history can be reviewed and used for diagnosis and rollback. The candidate list is empty.

### GDD2-114.GDD2-114-P1, UNSUPPORTED

Labelled advice with no candidate sources.

> This claim has no assigned candidate to verify the differences in retained history.

### GDD2-114.GDD2-114-P2, UNSUPPORTED

Labelled advice with no candidate sources.

> This claim has no assigned candidate to verify the review and debugging consequences of those boundaries.

### GDD2-114.GDD2-114-P3, UNSUPPORTED

Labelled advice with no candidate sources.

> This claim has no assigned candidate to verify the granularity of commit-based rollback.

### GDD2-115, UNSUPPORTED

Operational generalizations and tradeoffs without a source.

> The Git candidates support the fast-forward, divergent two-parent merge, octopus strategy and selective replay mechanics. The Kubeconform README supports versioned schema and server validation, but it does not establish the rendering and policy-check steps in the manifest row. The captured Module 3 text supports cleaning up private commits and coordinating shared rewrites, but does not establish the table's owner-only force-push rule.

### GDD2-121, UNSUPPORTED

Git, YAML or validator behaviour beyond the cited candidates.

> The kubeconform README establishes strict validation and duplicate-key rejection. It does not explain how removing conflict markers can alter indentation or leave both copies of a key.

### GDD2-128, UNSUPPORTED

Git, YAML or validator behaviour beyond the cited candidates.

> The merge and add manuals establish staging the retained working-tree content and committing the resolution. The merge and add manuals list git-rm only as a cross-reference, and the status manual describes the conflict code. None establishes that `git rm network-policy.yaml` stages the proposed deletion as the resolution.

### GDD2-131, UNSUPPORTED

Operational generalizations and tradeoffs without a source.

> The trunk-based development snapshot establishes that teams can cut release branches from trunk. It does not establish that the approach supports the quiz scenario of maintaining two already-released versions and shipping security fixes to both while developing the next version.

### GDD2-132, UNSUPPORTED

Git, YAML or validator behaviour beyond the cited candidates.

> The cherry-pick manual demonstrates a conflict and explains that Git applies selected changes. Its conflict example concerns changed target code. It does not establish the separate claim that a selected change may rely on another source-branch commit omitted from the selection.

### GDD2-133, UNSUPPORTED

Git, YAML or validator behaviour beyond the cited candidates.

> The Kubeconform README establishes the manifest validation limit. The git-merge manual explains fast-forwards and conflict resolution, but does not establish that a last-head octopus conflict leaves a merge in progress while an earlier conflict restores the pre-merge state. It also does not document the recorded-merge audit views used here.

### GDD2-134, UNSUPPORTED

Kubeconform release download beyond the capture.

> The release snapshot omits the asset listing needed to verify the v0.8.0 download. The mktemp and tar manuals explain creation of the practice directory and selection of the extraction directory, but do not establish that every setup command confines its changes to that directory.

### GDD2-136, UNSUPPORTED

Kubeconform release download beyond the capture.

> The release snapshot does not retain the four Linux and macOS x86-64 and Arm64 archives or the CHECKSUMS asset. The uname manual explains system and machine identification and provides no evidence of release contents.

### GDD2-137, UNSUPPORTED

Kubeconform release download beyond the capture.

> The release snapshot does not establish the four asset names, the CHECKSUMS filename and record layout, or the archive member named kubeconform. The uname manual does not establish the exact four output pairs. Bash documents test as returning a status. With default Bash settings, extraction can proceed after a failed comparison.

### GDD2-142, UNSUPPORTED

Lab code block with an undocumented command or field.

> The checkout, add, commit, merge and log manuals establish the Git steps. None of those candidates establishes the shell operation that writes the heading and newline to README.md. The git-log manual mentions printf while describing its own formatting syntax.

### GDD2-144, UNSUPPORTED

Lab code block with an undocumented command or field.

> The Git and Bash manuals support branching from main, writing the files and committing the tracked edits. The Kubernetes candidates cover the Deployment and ConfigMap structure, but the Deployment guide mentions probe failures without establishing the container-level readinessProbe.httpGet fields or periodSeconds used by the hardening branch.

### GDD2-147, UNSUPPORTED

Lab code block with an undocumented command or field.

> gitrevisions and git-show establish the three staged blob reads, and the grep manual establishes the replica-line filter. The remaining command, cat deployment.yaml to print the working-tree file, is undocumented in those three candidates.

### GDD2-149, UNSUPPORTED

Lab code block with an undocumented command or field.

> Bash documents the quoted heredocs and redirections, and git-diff and gitrevisions establish the comparison. The Bash snapshot illustrates cat with a file operand. It leaves unsupported the no-operand cat behavior that copies heredoc input to both redirected files. The Deployment documentation provides no shell evidence.

### GDD2-150, UNSUPPORTED

Exercise steps and results without lab-run evidence.

> git-diff and gitrevisions establish the comparison and its baseline. Neither establishes the original diff3 block for this file, including the marker lines, the standard base line and the burst side line that the claim says are removed.

### GDD2-152, UNSUPPORTED

Exercise steps and results without lab-run evidence.

> The supplied manifests contain the matching name, and git-diff documents the conditions that trigger warnings. The kubeconform README explains schema selection and text.go formats the valid count. Both leave the claimed count of two unverified because they supply neither the strict 1.37.0 schemas nor validation results for these manifests.

### GDD2-157, CONTRADICTED

Git behaviour contradicted by its candidate.

> The git-show manual specifies patch output for --remerge-diff and places the diff --git header first. The conflict message is an additional per-path header. The comparison with the recorded resolution can show the conflict-marker lines being removed.

### GDD2-159, UNSUPPORTED

Exercise steps and results without lab-run evidence.

> The Kubeconform README describes schema validation but supplies neither the strict Kubernetes 1.37.0 Deployment schema for this field nor a validation result for the modified manifest. The ConfigMap documentation explains the name-based reference and thus the local mismatch. It does not establish that the exact manifest passes the pinned validation command.

### GDD2-167, UNSUPPORTED

Git, YAML or validator behaviour beyond the cited candidates.

> The Deployment documentation establishes API rejection of a selector/template mismatch and confirms that an apps/v1 selector cannot be changed in place. The Kubeconform README describes general limits. Neither capture establishes that this specific matching rule is absent from the schema, so neither establishes that the lesson’s schema check accepts the mismatched labels.

### GDD2-170, UNSUPPORTED

Git release identity of the pinned commit.

> Git's merge-strategies.adoc snapshot contains the strategy documentation at the pinned commit. It provides no tag or release information tying that commit to Git 2.56.0.

### GDD2-172, UNSUPPORTED

Git release identity of the pinned commit.

> Git's git-merge-octopus.sh snapshot contains the octopus implementation at the pinned commit. It provides no tag or release information tying that commit to Git 2.56.0.

### GDD2-186, UNSUPPORTED

Git release identity of the pinned commit.

> The merge.adoc, rerere.adoc and gc.adoc snapshots cover the three advertised configuration topics at commit a018953688f1b10bddf91bff8747068f5f4746a4. None establishes that this commit corresponds to Git 2.56.0.

### Omission 1, OMISSION

Unseeded factual assertion.

> Lines 15-15: “This module assumes you can read a commit graph, create branches, and commit small changes, but it does not assume you have already handled a production-grade Kubernetes merge conflict under pressure.” This sets the learner's required starting skills and the experience the lesson does not require, beyond the Module 1 prerequisite in GDD2-009.

### Omission 2, OMISSION

Unlabelled advice or procedure.

> Lines 160-160: “Review the resulting tree in either case.” This recommends reviewing the tree after either form of `ours`. The seed describes the flags' different effects and omits the review instruction, which is repeated on line 477.

### Omission 3, OMISSION

Unlabelled advice or procedure.

> Lines 168-168: “Read the lines within the markers. Work out what the `HEAD` version was trying to accomplish and what the incoming branch was attempting to do.” This tells the learner to diagnose the intent of both changes before resolving a text conflict, beyond locating and identifying the markers.

### Omission 4, OMISSION

Unseeded factual assertion.

> Lines 176-176: “This makes the index useful even when a working-tree file has already been edited.” This relies on the unmerged index entries remaining available after an unstaged edit to the file.

### Omission 5, OMISSION

Unlabelled advice or procedure.

> Lines 178-178: “Compare each side against the base to understand what changed.” This recommends a two-sided comparison for conflict diagnosis beyond retrieving the stored versions.

### Omission 6, OMISSION

Unseeded factual assertion.

> Lines 178-178: “Choosing a value is a product decision that Git cannot make from capacity needs.” This establishes the limit of Git's ability to decide which replica count meets an operational requirement.

### Omission 7, OMISSION

Unlabelled advice or procedure.

> Lines 180-180: “A missing stage is evidence about the conflict shape, so check `git ls-files -u` before trying to show it.” The seed describes which stages may be missing and omits the instruction to inspect stage availability before requesting a stage.

### Omission 8, OMISSION

Unlabelled advice or procedure.

> Lines 180-180: “Instead, edit deliberately and inspect the resulting diff.” This recommends a manual edit and diff inspection when whole-file `--ours` can discard unrelated incoming changes.

### Omission 9, OMISSION

Unlabelled advice or procedure.

> Lines 186-186: “do not store real secrets this way.” This is security guidance against storing real credentials as plaintext like the example's dummy literal.

### Omission 10, OMISSION

Unlabelled advice or procedure.

> Lines 285-285: “For a complete repository, render and validate before staging”. This specifies pre-staging validation for the real workflow, beyond the recorded recommendation to compare names in rendered output.

### Omission 11, OMISSION

Unlabelled advice or procedure.

> Lines 299-299: “Reuse is not validation: inspect the result, stage the resolved files if needed, and complete the merge.” The seed covers inspecting reused resolutions and the option that controls staging. It leaves out the instruction to stage a reused resolution when needed and finish the merge.

### Omission 12, OMISSION

Unlabelled advice or procedure.

> Lines 339-339: “Create a dedicated integration branch from `release` and merge each topic into it one at a time, resolving and validating after each merge.” This gives a specific recovery procedure after the failed octopus, beyond aborting it or isolating only the conflicting branch.

### Omission 13, OMISSION

Unlabelled advice or procedure.

> Lines 339-339: “The combined result still needs review and validation before it replaces `release`.” This adds an integration-wide gate beyond verifying the individual merges.

### Omission 14, OMISSION

Unlabelled advice or procedure.

> Lines 394-394: “Name who promotes the revision, which checks gate promotion and how fixes reach both branches.” This recommends explicit promotion ownership, validation gates and fix routing for the pinned-production and tracked-QA setup. The seed covers only the behavior of the production pin in this worked decision.

### Omission 15, OMISSION

Unseeded factual assertion.

> Lines 398-398: “Enabling a method does not itself enforce release cadence, testing or deployment approval.” This distinguishes the hosting platform's merge-method controls from release and deployment controls.

### Omission 16, OMISSION

Unlabelled advice or procedure.

> Lines 411-411: “One useful pattern is small, frequent integration against a protected trunk.” The census covers small, frequent integration and reduced divergence. It leaves out the recommendation to protect the trunk.

### Omission 17, OMISSION

Unlabelled advice or procedure.

> Lines 424-424: “The first anti-pattern is choosing an editor shortcut such as "Accept Current Change" for a whole file under release pressure.” This advises against a specific resolution shortcut under pressure. The seed records the loss of incoming changes without recording the recommendation.

### Omission 18, OMISSION

Unlabelled advice or procedure.

> Lines 426-426: “The second anti-pattern is leaving a release branch without an owner or a fix-propagation policy.” The census records the risk of missing fixes but leaves out the explicit ownership and policy recommendation, also applied on line 498.

### Omission 19, OMISSION

Unlabelled advice or procedure.

> Lines 432-432: “If the graph has diverged, ask whether the branch is fresh enough for a normal three-way merge and whether the files are simple enough for line-based resolution.” This adds file suitability for line-based resolution to the criteria for choosing how to integrate divergent branches.

### Omission 20, OMISSION

Unlabelled advice or procedure.

> Lines 470-470: “Check which branch you are on, whether the worktree is clean and whether anyone shares the commits you would rewrite.” This calls for identifying the current branch and checking who shares the specific commits before rebasing, beyond the general advice to keep a clean worktree and coordinate shared rewrites.

### Omission 21, OMISSION

Unlabelled advice or procedure.

> Lines 470-470: “A shared branch may instead need a merge.” This presents a merge as the alternative to replaying shared history in the rejected-push case.

### Omission 22, OMISSION

Unlabelled advice or procedure.

> Lines 484-484: “then decide with the incoming branch's author whether the policy should stay.” This recommends a joint decision about whether to retain or delete the network policy, beyond interpreting the stages or staging a resolution.

### Omission 23, OMISSION

Unlabelled advice or procedure.

> Lines 498-498: “either way, keep review and validation gates on every branch.” This extends both gates to maintained release branches under either branching model.

### Omission 24, OMISSION

Unseeded factual assertion.

> Lines 513-513: “You need Bash, Git, `curl`, `tar`, `shasum` and network access to GitHub. Run every block in one shell, in order; later blocks use variables and the directory that earlier blocks set.” These are environment and execution prerequisites beyond the captured claim that the setup downloads kubeconform locally.

### Omission 25, OMISSION

Unlabelled advice or procedure.

> Lines 530-530: “On another platform, install kubeconform v0.8.0 from its release page instead.” This directs learners on platforms outside the scripted cases to a separate installation path and pins its version.

### Omission 26, OMISSION

Unseeded factual assertion.

> Lines 913-913: “Whether the change applies and Pods become ready is a question only the target cluster answers.” This asserts that target-specific acceptance and readiness require evidence from the intended cluster, beyond the census entry on schema checking and selector immutability.
