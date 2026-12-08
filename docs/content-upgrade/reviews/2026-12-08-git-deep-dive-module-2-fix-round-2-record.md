# Git Deep Dive 2 source fix round 2

The source receipt builder refused issuance with `material_omissions` (`retryable: false`). GPT-6.2 Sol, the verifier of round 1 and fix round 1, re-verified 143 of the 229 claims, and 86 judgments carried forward. Combined, 221 claims are supported, 5 unsupported and 3 contradicted, 8 guidance premises are negative, and the whole-page census found 7 omissions. That is 23 negatives in 6 classes, down from 41 in fix round 1. Of five verdict flips, a blind Gemini 4 Neon High adjudication decided two as SUPPORTED, two as UNSUPPORTED and one as CONTRADICTED. [Combined verdicts](2026-12-08-git-deep-dive-module-2-fix-round-2-source-verdicts.json)

## Frozen inputs

The fix-2 repair landed in [PR #4490](https://github.com/kube-dojo/kube-dojo.github.io/pull/4490) as `d5a58026dfd1eb99581f2481f42769cdde99ca69`. The English lesson has Git blob `8bdb854b2fd027d77779ac04d02beeb43c679188`, SHA-256 `59b112442f815263a9aeb8fc4cb10ac604708f49889ae696fcdd616810e2c66e` and 961 lines. The canonical seed SHA-256 is `2f14d1191f5a650a47b1caff7019cba3352dc46654545566d3253c73cc684982`. It holds 229 claims, 39 of them guidance, against 86 sources. Claude Opus 5.5 (Anthropic) authored the seed and the repair. [Repair record](2026-12-08-git-deep-dive-module-2-fix-2-repair.md) · [Canonical seed](../../citation-seeds/prerequisites-git-deep-dive-module-2-advanced-merging.json)

Main's builder produced packet SHA-256 `23eb1b3812b2930ac47bebc69245f2eb6e191f575be925d10d556bb4419d743f` from that seed. It used parent seed `3d1e919714661124f07f9f1fa6da36e54425efdf8345e9d221c5f972ff654423`, prior verdicts `200c4015c110704775b980d151ee31a4202cd8f009c3d2e18cc483fbea4512a4` ([fix round 1 verdicts](2026-12-08-git-deep-dive-module-2-fix-round-1-source-verdicts.json)) and `--full-census`. That digest equals the scratch packet built before the merge. The packet carries 86 judgments and re-verifies 143 claims: 104 `affected`, 23 `touched`, 10 `source_changed`, 4 `claim_class_changed`, 1 `prior_disputed` and 1 `added`. The census scope is `page`, and GDD2-051 is removed. The 12 reduced packets, 11 of 12 claims and one of 11, shared the unpublished Git pin `9fcae67db652bf35640d05ff5b46f6363feeef13`, whose parent is the merge commit. [Source receipt procedure](../source-receipt-procedure.md)

## Editorial, lab, and deployment

Gemini 4 Neon High approved these page bytes in read-only task `turn-kd-36-gdd2fix2-ed2`. It scored 37/40 for the lesson and 22/25 for practice, and approved all 39 guidance claims. The [guidance editorial record](2026-12-08-git-deep-dive-module-2-fix-2-guidance-editorial.json) binds the page digest above and names those 39 claims. In this round the verifier judged exactly those 39 claims as advice, so the record matches the verifier-confirmed advice set.

The **Lab proofs on kind** run `48049874214` concluded `success` on the push of the merge to `main`: job `147424570053`, attempt 1, at `d5a58026dfd1eb99581f2481f42769cdde99ca69`. Its artifact `16165480725` (`sha256:1ed0f9219d41136b59f2eccdf65f2646e2d425edf8bb38f37c96113fdfa5cb81`) indexes the page SHA-256 above, proof `scripts/labs/proofs/gdd-2-advanced-merging.json` with SHA-256 `b098823d6c267bb40af63fa54b562298eb29c600a879fd25d27f9fa86e2bf18f`, and Git 2.56.1. All 15 blocks report `PASS`, with 87 statements and 57 verification statements. No claim cites the run. [Lab run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48049874214)

The deployed page matched the frozen digest and returned HTTP 200 from Pages run `48062267390` at `2026-12-08T12:51:08Z`. All five HTML checks passed on deployed head `517a205cf82bb749df531f56155bed30ddb0022f`, which carries the page unchanged. The checks cover the title, GitHub flow's separate-branch tip, the hint's unmerged-path scope, the schema's string-or-null wording and the next-module link. The HTML SHA-256 is `d8dcfb7ded963f908cddea9058b8c70b160d42cb7c44022c44813a9a978e15f6`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48062267390) · [Deployed smoke](2026-12-08-git-deep-dive-module-2-fix-round-2-deployed-smoke.json)

## Validated batches

The Codex route attested `gpt-6.2-sol` (OpenAI), the verifier identity of round 1 and fix round 1, at high effort in read-only mode for every batch. Every batch was pinned to the commit above, with at most two in flight. Each first attempt passed the frozen packet binding, claim coverage, candidate, snapshot digest and literal quote checks, for positive and negative citations alike. No attempt was rejected.

| Batch | Attempt | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | a | `41a8736aa8a34a398e462ec0f24ee99e` | 11 | 0 | 1 | 7 |
| 2 | a | `b73e04913c0d45aead08a1a558c29c60` | 12 | 0 | 0 | 0 |
| 3 | a | `f5e2b1d0780244b8ab5b1110221bf632` | 12 | 0 | 0 | 0 |
| 4 | a | `9a7f7ca3bff748ce9d2967ecf285075a` | 12 | 0 | 0 | 0 |
| 5 | a | `b667d9aaf1df41d2b0cf5ce3f9f7ea81` | 11 | 1 | 0 | 0 |
| 6 | a | `f31b805c2c654d6c81c8cf4dceb59da0` | 10 | 1 | 1 | 0 |
| 7 | a | `e3b916faaaf8431a9c4f61a3bcedd544` | 10 | 2 | 0 | 0 |
| 8 | a | `fdd283da48a44ac59ddca6c86d82edd1` | 12 | 0 | 0 | 0 |
| 9 | a | `7a9b98af9e4842c39f1d7d997f5262f0` | 12 | 0 | 0 | 0 |
| 10 | a | `8fe4535191f44554b106fa8f298a4282` | 12 | 0 | 0 | 0 |
| 11 | a | `5087a3d5fc304aebbf9b35cd68e69aa2` | 10 | 1 | 1 | 0 |
| 12 | a | `a9266d1737c648bdaacbf3284ed4081f` | 9 | 1 | 1 | 0 |

## Verdict flips and adjudication

Five re-verified claims kept their fix round 1 claim digest but changed verdict. Each was adjudicated blind, with one claim per packet, by Gemini 4 Neon High (Google) on AGY in read-only mode, pinned to the same commit. Google is outside the author's family and the verifier's.

| Claim | Fix round 1 (Sol) | Fix round 2 (Sol) | Adjudication | Task, run nonce |
| --- | --- | --- | --- | --- |
| GDD2-021 | SUPPORTED | CONTRADICTED | SUPPORTED | `turn-kd-36-gdd2fix2-adj021`, `d176a3c95e6f4f7882fb56b9357b3a64` |
| GDD2-095 | SUPPORTED | UNSUPPORTED | UNSUPPORTED | `turn-kd-36-gdd2fix2-adj095`, `e38ec452ccae459a884bc7449b47b7f5` |
| GDD2-102 | SUPPORTED | CONTRADICTED | CONTRADICTED | `turn-kd-36-gdd2fix2-adj102`, `c3d25e06d01549dba1a167346625da01` |
| GDD2-113 | SUPPORTED | UNSUPPORTED | SUPPORTED | `turn-kd-36-gdd2fix2-adj113`, `876fd70708104b05be1595569b0c4f52` |
| GDD2-217 | SUPPORTED | UNSUPPORTED | UNSUPPORTED | `turn-kd-36-gdd2fix2-adj217`, `476f6f57018e4d3993ec6b00a5365f15` |

## Receipt and ledger check

The combined verdicts have SHA-256 `f52c5320765203ac94c6ed9225c4dfe528a9f7524f8c9e61383cea3c0cbe4353`. The receipt builder exited 1 with `{"status": "material_omissions", "retryable": false}` and wrote no receipt. Its inputs were the seed, the packet, the retained captures, the guidance editorial, the prior seed and verdicts, the 12 accepted batch attempts and the five adjudication attempts. The builder refuses before it replays captures, so the runner called `verify_retained` separately, and all 80 external captures replayed. No source carries a redaction. With no receipt, the runner gave `check` this round's committed verdicts and the retained captures. It exited 1 with `{"status": "claim_verdict", "retryable": false, "detail": "claim GDD2-063 is not SUPPORTED (UNSUPPORTED)"}`, because `check` validates the claim verdicts before it reads the ledger. The ledger's `pages` section on `main` has no row for this lesson. A future passing candidate would therefore still meet `live ledger needs exactly one page row` on a direct `check`.

## Finding classes

| Class | Meaning | Claims, premises and omissions |
| --- | --- | --- |
| Trunk-based development premise beyond the captured introduction | An advice claim rests on a trunk-based development premise that the only trunk-based capture, the trunkbaseddevelopment.com introduction, does not state. That page establishes frequent integration into one shared trunk. It does not establish that the integrated changes are small. It also does not establish that feature flags control what a release exposes or keep incomplete behaviour out of releases. GDD2-095 and GDD2-217 kept UNSUPPORTED after adjudication. | `GDD2-095`, `GDD2-095.GDD2-095-P1`, `GDD2-095.GDD2-095-P3`, `GDD2-095.GDD2-095-P4`, `GDD2-107`, `GDD2-107.GDD2-107-P6`, `GDD2-217`, `GDD2-217.GDD2-217-P1` |
| Git behaviour stated more broadly than the Git manuals | An advice sentence, or a premise of it, states Git behaviour more broadly than git-merge or the rerere configuration does. A conflict-free fast-forward creates no commit. With `rerere.autoUpdate` true, rerere stages a clean reuse. The phrase "diverged far enough to need a true merge" implies a threshold, but any divergence rules out a fast-forward. The adjudicator kept GDD2-102 CONTRADICTED after a verdict flip. | `GDD2-102`, `GDD2-102.GDD2-102-P4`, `GDD2-214`, `GDD2-214.GDD2-214-P3`, `GDD2-221`, `GDD2-221.GDD2-221-P1` |
| Factual sentence with a detail no candidate shows | A factual sentence states a detail that none of its candidates shows. The Kustomize task page shows generated-name replacement for a ConfigMap reference and a Secret volume, not for `secretKeyRef`. The tool manuals do not show which commands the lab blocks run or which variables and directory they share. The verifier did not accept the lesson page itself as that evidence. | `GDD2-063`, `GDD2-227` |
| Census: unseeded factual statement | The whole-page census found a factual sentence that no seed claim covers: a prevalence claim about platform development, the diagram's arrow direction, and the scope of manifest reconciliation in a larger integration. | `Omission 1`, `Omission 3`, `Omission 4` |
| Census: unlabelled advice | The whole-page census found advice without a visible label: inspect a committed merge from more than one perspective, weigh history shape against review shape, and write down each branch's intent before looking at the markers. | `Omission 2`, `Omission 5`, `Omission 7` |
| Census: implied premise of labelled advice | The whole-page census found a labelled advice sentence that rests on a premise no seed premise lists: that `git log --all --decorate` includes histories reachable from other refs and labels commits with ref names. | `Omission 6` |

Five negatives come from this repair's own changes: GDD2-063's new sentence, and the new premises GDD2-214-P3 and GDD2-221-P1 with their claims. GDD2-227 was already UNSUPPORTED in fix round 1 for the same evidence gap, and the lesson page the repair added as its candidate did not close it. The other 17 rest on wording or author premises that this repair did not change, and fix round 1 did not find these defects. It judged GDD2-095, 102 and 217 and every author premise involved SUPPORTED. GDD2-107 was negative then only for its policy-as-code premise. Its census did not flag the seven sentences.

## Verifier rationales

Each rationale below is copied verbatim from the combined verdicts file. An adjudicated claim shows the adjudicator's rationale, which replaced the batch verdict.

### GDD2-063, UNSUPPORTED

Factual sentence with a detail no candidate shows.

> The Kubernetes Kustomize guide establishes the hash suffix and illustrates a generated Secret used through a volume's secretName. It does not show or specify the rewrite of the env.valueFrom.secretKeyRef.name field used in the lesson.

### GDD2-095, UNSUPPORTED

Trunk-based development premise beyond the captured introduction.

> Line 388 is explicitly labeled “**Lesson advice.**” and gives prescriptive trunk-based development guidance, so verifier_class is author_guidance. While GDD2-095-P2 (keeping the shared build working) is supported by https://trunkbaseddevelopment.com/, three material premises are unsupported by the captured homepage: GDD2-095-P1 (the source establishes frequent trunk commits, not that changes are small), GDD2-095-P3 (the source mentions feature flags for hedging release order and points to uncaptured pages rather than establishing they control what a release exposes), and implied premise GDD2-095-P4 (the source never states that feature flags keep incomplete behavior out of releases). Because unresolved premises block acceptance, the top-level verdict is UNSUPPORTED.

### GDD2-095.GDD2-095-P1, UNSUPPORTED

Trunk-based development premise beyond the captured introduction.

> The captured homepage (https://trunkbaseddevelopment.com/) establishes frequent integration into the shared trunk (committing changes to trunk multiple times a day / at least once every 24 hours), but never states that the integrated changes are small; every use of “small” refers to team size or a minor comparison with GitHub-flow, and the page explicitly discusses more all-encompassing or longer-to-achieve changes.

### GDD2-095.GDD2-095-P3, UNSUPPORTED

Trunk-based development premise beyond the captured introduction.

> The captured homepage (https://trunkbaseddevelopment.com/) names feature flags as a technique for larger/more all-encompassing changes and for “hedging on the order of releases (and other good things - see concurrent development of consecutive releases)”, pointing to uncaptured subpages without establishing that feature flags control what a release exposes.

### GDD2-095.GDD2-095-P4, UNSUPPORTED

Trunk-based development premise beyond the captured introduction.

> Implied by the advice to “keep incomplete behavior out of releases with a deliberate mechanism such as a feature flag.” The captured homepage (https://trunkbaseddevelopment.com/) never mentions incomplete or unfinished behavior and does not state that feature flags keep incomplete behavior out of releases; it only mentions feature flags for larger changes and hedging on release order while referring to uncaptured pages.

### GDD2-102, CONTRADICTED

Git behaviour stated more broadly than the Git manuals.

> Line 407 is explicitly labeled as lesson advice (**Lesson advice.**) and the author-supplied premises P1-P3 are supported by git-merge, Kubeconform v0.8.0 README, and GitHub merge-methods documentation. However, the advice asserts "deciding whether the branch has diverged far enough to need a true merge", implying a divergence-distance threshold for needing a true merge; git-merge contradicts this (GDD2-102-P4) because any divergence beyond a fast-forwardable ancestry requires a true merge commit.

### GDD2-102.GDD2-102-P4, CONTRADICTED

Git behaviour stated more broadly than the Git manuals.

> Line 407 advises deciding whether the branch has "diverged far enough to need a true merge", implying a degree threshold. git-merge (FAST-FORWARD MERGE, TRUE MERGE, OPTIONS --ff) contradicts this: a fast-forward requires the current branch head to be an ancestor of the incoming commit, so any divergence at all makes a fast-forward impossible and requires a true merge.

### GDD2-107, UNSUPPORTED

Trunk-based development premise beyond the captured introduction.

> Feature-flag premise P6 lacks support.

### GDD2-107.GDD2-107-P6, UNSUPPORTED

Trunk-based development premise beyond the captured introduction.

> The Trunk Based Development introduction describes release sequencing. It does not show flags keeping unfinished behavior disabled.

### GDD2-214, CONTRADICTED

Git behaviour stated more broadly than the Git manuals.

> The advice says to stage if needed. The configuration contradicts P3’s categorical premise.

### GDD2-214.GDD2-214-P3, CONTRADICTED

Git behaviour stated more broadly than the Git manuals.

> Git’s rerere.autoUpdate configuration says clean reuse updates the index when the setting is true.

### GDD2-217, UNSUPPORTED

Trunk-based development premise beyond the captured introduction.

> Line 409 explicitly labels the recommendation with **Lesson advice.**, so it is author_guidance. While GDD2-217-P2 is supported by GitHub's protected branches documentation, GDD2-217-P1 is unsupported because the captured https://trunkbaseddevelopment.com/ page establishes frequent integration into a single shared trunk but does not establish that trunk-based development integrates small changes. Because an unresolved premise blocks acceptance, the overall verdict is UNSUPPORTED.

### GDD2-217.GDD2-217-P1, UNSUPPORTED

Trunk-based development premise beyond the captured introduction.

> The captured https://trunkbaseddevelopment.com/ introduction establishes that developers collaborate in a single branch called trunk and commit changes multiple times a day (at least once every 24 hours), using short-lived feature branches for review and CI when needed, but it never establishes that the changes are small. Every occurrence of small in the captured text refers to team size (e.g. small team, very small teams) or one small difference from GitHub-flow, and it also discusses more all-encompassing or longer-to-achieve changes handled with feature flags and branch by abstraction. The GitHub protected-branches candidate does not discuss trunk-based development.

### GDD2-221, CONTRADICTED

Git behaviour stated more broadly than the Git manuals.

> The Git and Kubernetes sources explain why a clean merge can leave invalid manifests. The Git merge manual contradicts the supplied premise that every conflict-free merge creates a commit.

### GDD2-221.GDD2-221-P1, CONTRADICTED

Git behaviour stated more broadly than the Git manuals.

> The Git merge manual gives a conflict-free fast-forward that creates no commit. The new-commit behavior applies to an ordinary true merge.

### GDD2-227, UNSUPPORTED

Factual sentence with a detail no candidate shows.

> The kubeconform README and release assets establish GitHub hosting. The Bash and command manuals explain the tools but cannot establish which commands the lab uses or which blocks depend on earlier variables and directories, and the git-object snapshot is the lesson itself.

### Omission 1, OMISSION

Census: unseeded factual statement.

> Lines 65-65: "Real-world platform development is rarely perfectly linear." This is a prevalence claim about platform development, separate from the seeded explanation of what Git does when histories diverge.

### Omission 2, OMISSION

Census: unlabelled advice.

> Lines 293-293: "Once the merge is committed, inspect its result from more than one perspective." This is an unlabelled instruction to audit the completed merge. The entries at this line cover the behavior of the diff views.

### Omission 3, OMISSION

Census: unseeded factual statement.

> Lines 301-301: "The diagram's arrows point from parent commits toward their child." The direction is needed to read the octopus merge's parent relationships. The seed at this line describes the strategy and leaves out the diagram convention.

### Omission 4, OMISSION

Census: unseeded factual statement.

> Lines 409-409: "For Kubernetes manifests, a small change might ask whether `replicas` should be three or five, while a larger integration may also require reconciling probes, selectors, container names and network policy labels." This adds a claim about the scope of manifest reconciliation beyond the seeded claims about divergence and branch protection.

### Omission 5, OMISSION

Census: unlabelled advice.

> Lines 434-434: "The next decision is whether history shape or review shape matters more." This gives an unlabelled criterion for choosing the integration method by weighing the preserved history against the shape of the review.

### Omission 6, OMISSION

Census: implied premise of labelled advice.

> Lines 447-447: "inspect the graph with `git log --oneline --graph --decorate --all`". This advice relies on the command including histories reachable from other refs and decorating commits with ref names. The recorded premise covers drawing a graph.

### Omission 7, OMISSION

Census: unlabelled advice.

> Lines 606-606: "Write down what each one wanted for replicas, the probe and `FEATURE_MODE` before you look at the markers." This unlabelled hint prescribes establishing branch intent before inspecting markers. The seed at this line covers clean hunks within a conflicted file.

## Residual

The lesson stays unaccepted. The next step is a fix-3 repair of these 23 negatives in the 6 classes above, with a fix round 3 on its landed bytes. turn-kd-36 decides its dispatch.
