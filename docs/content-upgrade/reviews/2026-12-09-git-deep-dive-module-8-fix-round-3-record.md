# Git Deep Dive 8 source fix round 3

GPT-6.2 Sol (OpenAI, Codex) re-verified 39 of 205 claims after the fix-3 repair; 166 carried from fix round 2. The four negatives of fix round 2 and the contradicted premise are resolved: GDD8-055, GDD8-G15 (with its premise P4), GDD8-169 and GDD8-181 are supported. Two unchanged claims that every earlier round supported, GDD8-163 and GDD8-165, were judged unsupported; both are verdict flips, and a blind Gemini 4 Neon High adjudication kept both unsupported. The combined set has 203 supported, 2 unsupported and 0 contradicted claims, and 78 of 78 premise judgments supported. The changed-range census reported no omission. The source receipt builder exited 1 with `claim_verdict` (`retryable: false`, first named claim GDD8-163), so the round produced no receipt for the ledger check. Fix round 2 had 4 claim negatives and 1 premise negative; this round has 2 claim negatives, no premise negative and no omission. [Combined verdicts](2026-12-09-git-deep-dive-module-8-fix-round-3-source-verdicts.json)

## Frozen inputs

Repair PR #4562 landed the page at `ce7b9d19cadc82883c20ad808d1afbe65c73dd24`: SHA-256 `a4fd8d0d16f87e3774bda13fbca7b032a67fe5cdf5254fa3b5d8e595f79b5649`, 669 lines. Claude Opus 5.5 (Anthropic) authored the repair and both seeds. [Repair record](2026-12-09-git-deep-dive-module-8-fix3-repair.md) · [Repair PR](https://github.com/kube-dojo/kube-dojo.github.io/pull/4562)

This round's seed (SHA-256 `8b48102aef7a83dfbeaf99dd08757354e776076d39c142592637df14e1b56068`, 205 claims, 16 guidance, 81 sources) differs from the repair PR's seed only in its lab evidence. The main-push run for the repair merge tested the landed page and proof: [run 48218281568](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48218281568/job/148011599967) (job 148011599967, checkout `ce7b9d19`, conclusion success, proof SHA-256 `555aa7b09172f74bfd7e98a76d3e6ce98740b15397cfe721d281b13d9452f6ad`). Its artifact 16245760249 (digest `sha256:59f4ff96d81a5dd77b0551e62c1ea09fb2bd3c6f331101b5d4d2e5c4f86cbed4`) is bound as `lab_run` stdout evidence for GDD8-169 (block 9, statements 1–4), GDD8-172 (block 9, statements 1, 3 and 4), GDD8-181 (block 7, statements 2–4), GDD8-182 (block 9, statements 3 and 4) and GDD8-191 (block 8, statement 9). Block 7 statement 2 printed `0` and block 9 statement 2 printed `gc finished`. The seed binds `page_commit` `ce7b9d19`, the tested checkout. Each bound statement keeps its whole hosted record, which the statement digest covers: the stderr of block 7 statement 3 names the hosted runner's temporary practice directory, as the same statement from run 48198123579 does in the fix-round-2 seed and as both runs' public logs do.

The parent seed is fix round 2's (SHA-256 `e985997918a5850087a6fed28358935ea9ccb92aeb03decd28481041851e4734`) and the prior set is fix round 2's verdicts (SHA-256 `d083288dad906a5aef4da34f1479231d07985c3d6c412f14d541c808ca313e82`).

Main's packet builder produced packet SHA-256 `bbad3a6c21f8d6faa4a6d5f40be0fb7d233a7bb5d43077ddfc7ce9672e695746`. The prior set records `coverage_complete: true` (fix round 2 reported no omission), so `lineage()` set `census_scope` to `changed`: batch 1 censused the changed context ranges, lines 92–143, 510–556 and 592–621. It carried 166 claims and re-verified 39: 28 affected, 8 source_changed and 3 touched (GDD8-055, GDD8-G15 and GDD8-171). GDD8-186 is source_changed because the next lesson's page blob changed on `main`; the title it cites did not. The 4 reduced batch packets sat in one unpublished commit, `b64abd835895f8a8b909ff0f7861a8a774973a03`, and `batch` reported no coverage gap. The page bytes did not change after the repair, so the fix-3 guidance editorial record and its approval of all 16 guidance claims bind this page (page SHA-256 equal). [Guidance editorial](2026-12-09-git-deep-dive-module-8-fix3-guidance-editorial.json)

## Validated batches

All accepted replies came from GPT-6.2 Sol (OpenAI) on Codex at high effort, read-only, pinned to the unpublished packet commit; the dispatch records name the model and Codex records no resolved model. At most two batches ran at once. The launcher read the 1-minute load before each launch, holds a launch at 16 or more, and logged the reading: 7.72, 7.64, 11.93 and 12.09 for batches 1–4, and 8.34 and 5.79 for the two adjudications below. The dispatcher's wait records carry no load reading (`admission.load1` is null). Every attempt was accepted on its first run.

| Batch | Task | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-38-gdd8fix3-b01a` | `3efe22a5f3f44aa69bfd25df141b3fb2` | 12 | 0 | 0 | 0 |
| 2 | `turn-kd-38-gdd8fix3-b02a` | `c991c0c7f149404bbd2a65468516caa2` | 12 | 0 | 0 | 0 |
| 3 | `turn-kd-38-gdd8fix3-b03a` | `084f0f32b60a49bebc59db785602c1eb` | 10 | 2 | 0 | 0 |
| 4 | `turn-kd-38-gdd8fix3-b04a` | `976c45bb53f045e78c2ca4121bf5ccb3` | 3 | 0 | 0 | 0 |

Each accepted reply passed the packet binding, coverage, model and literal quotation checks, including the citations on negative judgments and the lab-record locators. `merge-batches` accepted the OpenAI verifier as independent of the Anthropic author.

## Adjudication

The builder's parent-set flip guard named two open flips in the batch verdicts: GDD8-163 and GDD8-165 kept their claim digests (reason `affected`) and changed from the prior set's SUPPORTED to UNSUPPORTED. Round 1's Sol batches (tasks `turn-kd-37-gdd8rounds1-b15a` and `turn-kd-37-gdd8rounds1-b16a`) supported both, and fix rounds 1 and 2 carried those verdicts. Each was adjudicated once, blind, from a `batch --adjudicate` packet holding only that claim, by Gemini 4 Neon High (Google, native AGY, high effort, read-only), outside the author's and the verifier's families, pinned to the same packet commit:

| Claim | Task | Run nonce | Decision |
| --- | --- | --- | --- |
| GDD8-163 | `turn-kd-38-gdd8fix3-adj163a` | `a471acc80dbe47fd9dfc8afa7390ffc3` | UNSUPPORTED |
| GDD8-165 | `turn-kd-38-gdd8fix3-adj165a` | `4d247154c448461da72fae2fa37390d5` | UNSUPPORTED |

Both replies passed the packet binding, attested model and literal quotation checks. The combined verdicts with both adjudications have SHA-256 `d2d89d067487da2d530ad4367358fd3b9388bf0f155997bd475112971ccb7067`; the flip guard then reports no open flip. The receipt refusal comes before the capture replay, so a separate run of the builder's `verify_retained` replayed the retained captures: it rebuilt all 69 external sources without error.

## Finding classes

| Class | Meaning | Claims |
| --- | --- | --- |
| Unchanged exercise claim without a source for its premise | A Task 4 sentence that earlier rounds supported states a fact none of its candidates states: that `-c` applies a setting to one command and that `git submodule add` and `update` count as commands that fetch without user input (GDD8-163), and that an ordinary clone leaves the submodule directory present and empty (GDD8-165). The page text is correct; the claims' candidate lists are incomplete. | `GDD8-163`, `GDD8-165` |

Proposed seed-only repair (page unchanged): GDD8-163 adds the `git` manual (`-c <name>=<value>`: "Pass a configuration parameter to the command"), already captured, and `git-submodule.sh` at v2.56.1, whose lines 27–30 set `GIT_PROTOCOL_FROM_USER=0` for every `git submodule` command ("Tell the rest of git that any URLs we get don't come directly from the user"), plus the `git init` manual for the repository creation the sentence describes. GDD8-165 becomes a `lab_run` stdout claim on block 7, statements 2–4 (`0`, the submodule checkout line and `policy.yaml`), the statements the Task 4 success criterion GDD8-181 already cites.

## Verifier findings

Each rationale below is the adjudicator's text, which replaced the batch verdict, copied verbatim, followed by the batch verifier's rationale.

### GDD8-163, UNSUPPORTED

Unchanged exercise claim without a source for its premise. Page line 512.

> protocol.adoc confirms that `file` covers local paths, defaults to `user`, and `always` allows a protocol, and RelNotes/2.30.6.adoc notes the `protocol.file.allow` default change. However, no captured source documents `git -c` setting a config option for one command, nor that `git submodule add` or non-recursive `git submodule update` is blocked by `user`: protocol.adoc cites only recursive submodule initialization, git-submodule.adoc omits protocol policies, and RelNotes/2.30.6.adoc lists only test commit subjects.

Batch 3 (Sol):

> The assigned sources establish the local-path default and explain its role in submodule initialization. They leave the scope of Git’s `-c` option and the repository and policy-file creation steps undocumented.

### GDD8-165, UNSUPPORTED

Unchanged exercise claim without a source for its premise. Page line 529.

> In Task 4 context, this factual exercise goal assumes that an ordinary `git clone` of `app` leaves the submodule path `vendor/shared` present as an empty directory before populating it. Although `git-clone.adoc` documents `--recurse-submodules` and `git-submodule.adoc` documents `git submodule update --init` cloning missing submodules and updating their working tree, neither captured source states that a plain `git clone` without `--recurse-submodules` creates or leaves a submodule directory empty.

Batch 3 (Sol):

> The assigned manuals support cloning the parent and populating the submodule in a second step. They leave open whether the first step creates the empty `vendor/shared` directory that the task asks the learner to show.

## Deployed smoke

The active Pages deployment at `7ae4f55f7e6383402081968a563da7c0f05e32a7`, which contains the repair merge, served the repaired lesson with HTTP 200. All 5 expected strings were present, including the narrowed line 127 answer, the Task 4 check's `wc -l` count and the Task 6 `gc finished` line. The smoke record SHA-256 is `505cb6fee879dded1ba5d43415929bd4273c9f78333463cdf173e3aa8a7c07c5`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48221839853) · [Deployed smoke](2026-12-09-git-deep-dive-module-8-fix-round-3-deployed-smoke.json)

The Prerequisites lead owns the next source repair and any later ledger adoption.
