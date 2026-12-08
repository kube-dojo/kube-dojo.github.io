# Git Deep Dive 4 source verification round 1

The source receipt builder returned `material_omissions`. The verifier supported 98 of 111 claims, marked 7 unsupported and 6 contradicted. Three advice premises had negative verdicts. The whole-page census found one omission. There were zero unreadable judgments. No receipt was written, so `check` had no receipt to evaluate. [Combined verdicts](2026-12-08-git-deep-dive-module-4-round1-source-verdicts.json)

## Frozen inputs and checks

Preparation PR #4474 landed at `1574503a0796b72f95ef02553543502eec556501`. The English lesson has Git blob `923e634cf9678a706182509363f2217bd7015012` and SHA-256 `cae5c1d6b036367ce12dcf29f6ca94c2fdb875983be4906960d43540461d5862`. Claude Opus 5.5 (Anthropic) prepared the lesson and the seed; the seed records no other author family. The seed contains 111 claims, including 20 advice entries with 59 author premises, with 47 upstream captures and five Git snapshots. No advice premise cites the lesson. The runner replayed all 47 retained upstream captures with the builder's `verify_retained`; it passed. [Preparation PR](https://github.com/kube-dojo/kube-dojo.github.io/pull/4474) · [Preparation record](2026-12-08-git-deep-dive-module-4-source-repair.md) · [Canonical seed](../../citation-seeds/prerequisites-git-deep-dive-module-4-undo-recovery.json)

The seed SHA-256 is `5d6fc08156f6a3f78e83a709f2806acf8f54ecbe26d878462a785ba16ac41b47`. Main's `build_source_receipt packet` reproduced SHA-256 `248629a679b0e9cef34467440ae619f329eaabb3dc3104a85682b648a17d4bb3`, equal to the preparation's scratch packet. The builder's fixed plan made ten reduced packets: nine of 12 claims and one of 3. All ten shared unpublished Git pin `4abe6db74c50f6e8abae33753e93549302e784c7`. The first packet included the whole-page census of the other 99 claims. [Source receipt procedure](../source-receipt-procedure.md)

Gemini 4 Neon High's final editorial review (task `turn-kd-36-gdd4prep-ed5`) approved the page bytes above. The reply recorded 36/40 for the lesson, 21/25 for the lab, and 20/20 guidance approvals. Its SHA-256 is `2f501f9814cd3b566cf6ed33f54075da731a3947a9e330574a49fa45409371c7`. The guidance editorial record has SHA-256 `ce7e73e36932340cb88b9b09e31ff74ea5f2bedfce9c815f048425c10d7811fe`. [Final editorial](2026-12-08-git-deep-dive-module-4-final-editorial.md) · [Guidance editorial record](2026-12-08-git-deep-dive-module-4-guidance-editorial.json)

No frozen claim uses `lab_run` evidence. Main-push lab run `48020056258`, job `147324038162`, concluded `failure` at `1574503a0796b72f95ef02553543502eec556501`. The Git Deep Dive 4 proof passed in that job: 10 of 10 blocks and 70 of 70 statements, with the page SHA-256 above and proof SHA-256 `87d867823253fbd21d989022a9a162ac63206c9fec840afd221c52ce5fc88f49`. The job failed on another page's block (Zero to Terminal 0.7, block 9, an external HTTP check), so the failed workflow published no artifact. No later successful main-push run binds these bytes yet. [Lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48020056258/job/147324038162)

The lesson returned HTTP 200 on the deployed head `8f4bfb597a9a07da986092444c79ae1cbd763978` at `2026-12-08T09:34:44.903481Z`. All five smoke checks passed against the active successful Pages deployment, whose head carried the frozen page bytes. The HTML SHA-256 is `60200d0efd069bb8c7de7b7f1b94b2dc27503f915e1e12f448c26d2ad61d9326`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48028785887) · [Deployed smoke](2026-12-08-git-deep-dive-module-4-round1-deployed-smoke.json)

## Validated batches

All batches used `gpt-6.2-sol` (OpenAI) through Codex at high effort, read-only, as attested by each dispatch record. The verifier family is outside the author's family. At most two batches ran at once. The first batch started at 08:47Z and the last finished at 09:32Z on 2026-12-08. The runner validated packet bindings, assigned claim IDs, the attested model and pin, and every cited source before counting each reply: candidate URI, snapshot digest equal to the packet, literal quote and locator, for positive and negative judgments and premises alike. Every batch passed on its first attempt.

| Batch | Task | Run nonce | Seconds | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-36-gdd4rounds1-b01a` | `1411f08b6fbc4135a92f895408e8bc1f` | 362 | 10 | 2 | 0 | 1 |
| 2 | `turn-kd-36-gdd4rounds1-b02a` | `eb3e10e7890e46e9b359760f1e572c38` | 523 | 9 | 0 | 3 | 0 |
| 3 | `turn-kd-36-gdd4rounds1-b03a` | `f572ffe7ac87423f9437f6decd2eb140` | 446 | 11 | 0 | 1 | 0 |
| 4 | `turn-kd-36-gdd4rounds1-b04a` | `f85a84a7c3c04ee6b926afc0ae8cddf0` | 416 | 11 | 0 | 1 | 0 |
| 5 | `turn-kd-36-gdd4rounds1-b05a` | `c981f121610b46c0807902ceaac2206d` | 467 | 9 | 3 | 0 | 0 |
| 6 | `turn-kd-36-gdd4rounds1-b06a` | `2703350cb6c84747be2d99ec66b6c994` | 679 | 12 | 0 | 0 | 0 |
| 7 | `turn-kd-36-gdd4rounds1-b07a` | `e858dbd6d5d44c2bbd333a639c278d15` | 632 | 11 | 0 | 1 | 0 |
| 8 | `turn-kd-36-gdd4rounds1-b08a` | `9709568e81a04515b39e4f9d2e66af7e` | 479 | 10 | 2 | 0 | 0 |
| 9 | `turn-kd-36-gdd4rounds1-b09a` | `a006e8f8598f44fcbf1d2c115422ce9f` | 283 | 12 | 0 | 0 | 0 |
| 10 | `turn-kd-36-gdd4rounds1-b10a` | `115c1e11122743a2a49f0bb5bd4ef403` | 129 | 3 | 0 | 0 | 0 |

The combined verdicts have SHA-256 `9550f2fd71b27cc9c1162f9e0da5ff9396aff766b18797a94f86eca0c13a6fd1`. All 20 advice claims were confirmed as labelled advice; the verifier judged 91 premises (59 author, 32 implied) and supported 88. The builder left no receipt for the ledger check. The Prerequisites lead owns the next source repair and the eventual ledger adoption.

## Finding classes

| Class | Meaning | Findings |
| --- | --- | --- |
| Advice premise with no candidate | The advice claim has no captured candidate, so an implied technical premise of its example has no evidence. | `GDD4-055.I1` |
| Incomplete support for labelled advice | Labelled advice has at least one unsupported premise, which blocks acceptance; the premise entries name each gap. | `GDD4-009`, `GDD4-052`, `GDD4-055` |
| Lesson framing or exercise setup without outside evidence | The captured candidates establish at most part of a statement about the lesson's own examples or exercise setup; the rest has no outside evidence. | `GDD4-008`, `GDD4-009.I1` |
| Log ordering guarantee | The advice relies on a plain reversed log for parent-first order; the captured manual gives that ancestry guarantee only under ordering options such as `--topo-order`. | `GDD4-052.I2` |
| Missing evidence for a stated step or output | The candidates support most of the claim but lack evidence for the named command steps or printed results. | `GDD4-050`, `GDD4-085`, `GDD4-090` |
| Overgeneralized Git rule | The page states a behavior as universal; the captured source shows a case where it does not hold. | `GDD4-033`, `GDD4-047` |
| Setup isolation from inherited Git environment | The setup claims an isolated practice repository but leaves an inherited `GIT_DIR` in place, so Git can use repository metadata outside the new directory. | `GDD4-076` |
| Unseeded quiz result | A quiz answer teaches a specific Git result that no seed claim covers, and the result depends on an unstated history shape. | `Omission 1` |
| Unstated index or working-tree precondition | The page states a reset outcome without the condition it depends on: an index matching the removed commit (soft reset) or a working tree still holding the removed commit's changes (mixed reset). | `GDD4-014`, `GDD4-016`, `GDD4-017` |

## Verifier findings

Each rationale is copied verbatim from the combined verdicts.

### Omission 1, OMISSION

Unseeded quiz result.

> Line 320, "Two commits are missing from <code>git log</code>.": the quiz teaches a specific two-commit log result from a reset to HEAD~2. That count depends on the history shape, and the claim for the answer covers finding the old tip without inventorying this result or its condition.

### GDD4-008, UNSUPPORTED

Lesson framing or exercise setup without outside evidence. Page line 31.

> The repair record documents the illustrative reflog and names the reference release. The candidates do not establish that all commands, names and hashes in sections 1–5 are illustrative or that the YAML fragments are incomplete practice data requiring no cluster.

### GDD4-009, UNSUPPORTED

Incomplete support for labelled advice. Page line 33.

> The label identifies lesson advice. The manuals establish the risk and scope of a hard reset, but neither establishes that this exercise sets up a separate disposable repository.

### GDD4-009.I1, UNSUPPORTED

Lesson framing or exercise setup without outside evidence. Page line 33. Premise: The hands-on setup creates and enters a separate disposable Git repository for the exercise.

> The two candidate manuals describe Git operations. Neither documents this lesson’s setup.

### GDD4-014, CONTRADICTED

Unstated index or working-tree precondition. Page line 57.

> The one-commit explanation assumes that the index matches old HEAD. Soft reset preserves the existing index even when it differs from old HEAD, so the removed commit’s changes need not all appear staged. The manual’s five-commit example explicitly requires no staged changes.

### GDD4-016, CONTRADICTED

Unstated index or working-tree precondition. Page line 71.

> The new commit records the preserved index. Staging nothing after the reset does not establish that the index matched the removed commit before the reset, so the new tree can differ.

### GDD4-017, CONTRADICTED

Unstated index or working-tree precondition. Page line 75.

> The per-file outcomes require that the working tree still contain the removed commit’s changes. A path already edited back to its parent version has no unstaged difference. An added path already deleted from disk cannot appear as untracked.

### GDD4-033, CONTRADICTED

Overgeneralized Git rule. Page line 144.

> The stated subject rule is too broad. With default formatting, reverting a commit whose subject begins with an ordinary Revert prefix produces a Reapply subject. The code still names the reverted commit in the message body.

### GDD4-047, CONTRADICTED

Overgeneralized Git rule. Page line 207.

> The manual supports replaying one change per successful pick from a clean working tree. It explicitly allows the starting HEAD to equal the picked commit's parent. A plain replay from that HEAD has the same parent as the original. The claim that the parent always changes, and that this guarantees a different ID, overgeneralizes the divergent-branch example.

### GDD4-050, UNSUPPORTED

Missing evidence for a stated step or output. Page line 230.

> The candidates cover the default conflict state, continuation after resolution, abort, and the default stop for a redundant pick. Evidence for staging the resolved files before continuing is missing from this claim’s candidates.

### GDD4-052, UNSUPPORTED

Incomplete support for labelled advice. Page line 238.

> The labelled passage uses an oldest-first list to teach dependency order. The sources establish chronological reversal. A guarantee of parent-first order for plain --reverse is missing.

### GDD4-052.I2, UNSUPPORTED

Log ordering guarantee. Page line 238. Premise: Reversing the ordinary chronological log guarantees that commits appear before the commits that depend on them.

> This option reverses the selected output. The manual gives the ancestry guarantee under order options such as --topo-order.

### GDD4-055, UNSUPPORTED

Incomplete support for labelled advice. Page line 274.

> The coordination practice is labelled advice. Its shared-main example relies on Git behavior for which this claim has no candidates.

### GDD4-055.I1, UNSUPPORTED

Advice premise with no candidate. Page line 274. Premise: Reverting a bad commit on shared main adds a reversal commit while resetting main to omit it would move its tip back and rewrite the published history.

> No captured candidates cover the technical reason for the example's command choice.

### GDD4-076, CONTRADICTED

Setup isolation from inherited Git environment. Page line 353.

> The configuration-file bypasses do not isolate the repository location. A fresh Bash session can inherit GIT_DIR, which the setup leaves in place, and Git can then use repository metadata outside the new directory.

### GDD4-085, UNSUPPORTED

Missing evidence for a stated step or output. Page line 432.

> The revision manual establishes the prior reflog value. The candidates lack independent evidence that `git branch rescue/scaling 'HEAD@{1}'` creates the branch at that entry and that `git log --oneline -1 rescue/scaling` prints that tip's subject.

### GDD4-090, UNSUPPORTED

Missing evidence for a stated step or output. Page line 474.

> The revision and show manuals cover the two Git reads. The exercise supplies the replica values. The candidates lack independent evidence that `cat statefulset.yaml` prints the working-tree value `replicas: 3`.
