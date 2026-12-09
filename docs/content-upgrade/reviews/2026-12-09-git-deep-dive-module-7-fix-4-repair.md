# Git Deep Dive 7 fix-4 repair (#2278)

This repair answers the six unsupported claims of [source fix round 3](2026-12-09-git-deep-dive-module-7-fix-round-3-record.md) (GDD7-079, GDD7-120, GDD7-137, GDD7-160, GDD7-162 and GDD7-166) and every other member of their three classes. Each member was first tried as a seed-only fix. The page changed in two places only: a diagram step and a cause clause that no source or run observation can support as written. No new outcome list was written. The stream lead granted this repair in the same task (ruling GDD7F3-A).

## Author

Claude Opus 5.5 (Anthropic) wrote the page edits, the lab-proof change and the seed in task `turn-kd-38-gdd7fix3` (commits carry `X-Agent: claude/turn-kd-38-gdd7fix3`). The author family is unchanged from the preparation and the earlier repairs, so the source verifier stays outside it.

## Inputs and outputs

| Item | Before (main `f1ec349d`) | After |
| --- | --- | --- |
| Lesson SHA-256 | `fffdf43fb25c65959eb03993edd67312227ec4f3d0758fb6d6f3b1e324a31f36` (698 lines, blob `8322adaadba101df79bf3b57f0c7eea1a1e592f3`) | `51cc1aa5e697e2f1e9c14cf6243b12193fddea89ef88915339cabcbe6ec34af1` (698 lines, blob `567f52fc7424fe254d4c1586f4a18355c3691cee`) |
| Seed SHA-256 | `d68b3df8c21df51b609ddb1d4686bb067dc85d95d9a1715d08590f8b3fcf9271` (181 claims) | `46098a80322267031a3441c9bfa563b342756912ddb0bba5076e581b219ca486` (159 claims, 16 advice, 70 sources) |
| Lab proof SHA-256 | `91bc92902b39c45d28bd9c6b9dfc931811f8bb3c38fd6ef1866834f2e43f5e98` | `db33e732a44585df8fc2be8e27bdf5e991302b420460e947f8782233dddf7b02` |

The seed was built by main's `build_source_receipt seed` with `--parent-seed` set to the fix-round-3 seed (`d68b3df8…`). No new capture was needed: `config/user.adoc` and `config/gpg.adoc` were already captured. As in the fix-2 and fix-3 repairs, the `lab_run` claims bound main-push run 48231697497, which tested the old page bytes, so this seed folds their text back into external claims, and fix round 4 binds them again from the first successful main-push **Lab proofs on kind** run that tests the merged bytes. That reseed rides in the round's record pull request (lead ruling GDD7F2-SCOPE; precedents #4542, #4560 and #4579).

## Scratch packet

Main's `build_source_receipt packet` with the fix-round-3 seed as `--prior-seed` and the [fix-round-3 verdicts](2026-12-09-git-deep-dive-module-7-fix-round-3-source-verdicts.json) (`52c597ca…`) as `--prior-verdicts` exited 0 (packet SHA-256 `7c1bc5b1286f6749913aa1df204fd1256e7c53c187f049dc11d23aa46fd5e21a`), so the candidate coverage check found no literal or link gap and no waiver is used. Fix round 3 reported no omission, so the census scope is `changed`: lines 287 to 314 and 609 to 649. The 22 removed IDs are GDD7-145, 146 and 148 to 167: 21 `lab_run` claims, whose text the external claims GDD7-107, 111, 117, 125, 129, 133, 134, 136, 137 and 138 hold again (except GDD7-160, whose text this repair removes from the page), and the external claim GDD7-163 ("so `main` has every file of the branch tip,"), whose text and candidates (`git-diff.adoc`, `diff-options.adoc`) GDD7-133 holds. The packet carries 133 judgments and re-verifies 26 claims: 9 `affected`, 9 `source_changed` and 8 `touched`. The builder's plan has 3 batches (12, 12 and 2 claims); batch 1 owns the census. Fix round 4 rebuilds the packet after the `lab_run` reseed (182 claims in the dry run).

## Class table

Every member, the census additions and the disposition. "Seed-only" means the page sentence is unchanged and a candidate or run observation was added; "page edit" changes the sentence.

| Class | Member | Disposition | Change and effect on the taught outcomes |
| --- | --- | --- | --- |
| 1 Diagram step not established | GDD7-079 | Page edit | Final diagram: node M is "Integrate their changes" (no longer "or agree with their author", which the verifier found unsupported as an alternative to integrating), and after review rounds 1 and 2 (F1 and F3, below) "Integrate their changes" and "Rebase unshared commits or merge" both lead to "Is the saved tip an ancestor of your branch tip?": yes leads to the ordinary push, no leads through "Agree with collaborators before replacing the saved tip" to "Push with an explicit lease for the saved tip". It replaces "Was the pushed branch rewritten?", so the push form follows from ancestry. Task 3 practises the no path (its run check shows the saved tip is not an ancestor after the cherry-pick). The diagram is kept and still covers the first push, the fast-forward, the rebase or merge and both push forms. |
| | Census | No change | The decision diagram has no other path that proceeds on agreement alone, and its other branches (first push, fast-forward) replace nothing. Every prose sentence that names a push form keys it to ancestry or to a rewrite that removes the saved tip from your history: Section 4 (line 188, an ordinary push is refused when the remote branch is not an ancestor; line 208, rewrite after agreeing, then the lease push), the decision table's "Replace a rewritten branch" row, the `--force` common mistake, the refused-lease recovery advice and its Common Mistakes row (lines 214 and 328: retry with the newly saved tip, which succeeds as a fast-forward after a merge), the Quiz 3 answer (cherry-pick, then the lease push) and the Transfer advice GDD7-G16 (rebase, then the lease push). |
| 2 Exercise block not fully sourced | GDD7-120 | Seed-only | `config/gpg.adoc` added (`gpg.format`, the SSH signing settings that `git commit -S` uses); `config/user.adoc` was already a candidate. |
| | GDD7-124 (census) | Seed-only | The Task 3 solution's cherry-pick makes a commit and `%G?` reports signature status: `config/user.adoc` and `config/gpg.adoc` added. |
| | GDD7-106, GDD7-128 (census) | Seed-only | The Task 1 and Task 4 blocks make maintainer commits with the identity set in Setup: `config/user.adoc` added. |
| | GDD7-103, GDD7-116 (census) | No change | Both already cite `config/user.adoc` and `git-config.adoc` (and GDD7-116 `config/gpg.adoc`). No exercise uses `git pull` or relies on a default-branch setting (`git init -b main` names the branch). |
| 3 Run observation narrower than its claim | GDD7-160 | Page edit, then run binding | Line 646 drops "You pushed `feat/web-tier` without `-u`, so": the run shows the missing upstream, not its cause. The claim becomes "`feat/web-tier` has no upstream," bound to the Task 3 no-upstream check; "so `git branch -d` checks it against `HEAD`." stays external (GDD7-133). Section 5 (line 245) still teaches that a branch with no upstream is checked against `HEAD`. |
| | GDD7-162 | Seed-only (fix round 4) | Split: "`git diff --quiet` exits with status 0," binds the Task 5 compound's stdout (the deletion ran); new GDD7-168 "so `-d` refuses." binds the Task 5 refusal's stderr, which names the reason (`error: the branch 'feat/web-tier' is not fully merged`). |
| | GDD7-137 | Seed-only (fix round 4) | Cites a new proof check after Task 3 (the commit before `HEAD` has no `NOTES.md`) besides the successful retry, the matching `NOTES.md` and the saved tip outside `HEAD`'s history, so the state shows that the new commit introduced the change. |
| | GDD7-166 | Seed-only (fix round 4) | Rebound to the lease push's stderr, which shows `(stale info)`, instead of the script's stdout message. |
| | Census | No change | Of the 26 `lab_run` claims, only GDD7-160 and GDD7-162 carried a cause or purpose word (so, because, since, caused, introduced, due to, which means); both are fixed above. GDD7-163 ("so `main` has every file of the branch tip,") is an external claim cited to `git-diff.adoc` and `diff-options.adoc` and was supported. |

## Scratch tests

The whole lab ran with `scripts/labs/lab_proof.py run` against the new page and proof (Git 2.53): PASS, 10 of 10 blocks, 86 of 86 statements, every verification 0, including the new block 7 verification 10. Controls in a scratch repository: that check passes when the commit before `HEAD` lacks `NOTES.md`, fails when it has one, and fails when `git` exits 128 with or without output. The audit of all 71 verifications still finds no Git command inside `test` or before a pipe. The decision diagram's changed edge was checked against Task 3's run: Task 3 integrates the teammate's commit by cherry-pick and then pushes with the saved tip as the lease (block 7 statements 4 and 5).

## Review round 1 fixes

The review of record (GPT-6.2 Sol, OpenAI, task `turn-kd-38-gdd7fix4-rv1`) returned CHANGES_REQUESTED at `73a4207fce50502b7e3f0c7b992fd2c3bc3db19a` with two P2 findings, fixed in the next commits.

| Finding | Fix |
| --- | --- |
| F1 The `M --> H` edge sends learners from integrating a teammate's changes straight to a lease push; after a cherry-pick that push can replace history a collaborator built on | The page now routes both replacement paths through "Agree with collaborators before replacing the saved tip" (`G` Yes to `N`, then `M --> N --> H`). Both supporting manuals are already candidates of GDD7-079: `git-push.adoc` (the lease value is a version "you've seen and are willing to overwrite") and `git-rebase.adoc` ("Rebasing (or any other form of rewriting) a branch that others have based work on is a bad idea"). The diagram keeps its line count; the installed Mermaid package parses it as `flowchart-v2`. |
| F2 The record called all 22 removed IDs `lab_run` claims; GDD7-163 was external | The scratch-packet paragraph now names the 21 `lab_run` removals and the external GDD7-163, whose text and candidates GDD7-133 holds. |

After the fix the local lab passes again (10 of 10 blocks, 86 of 86 statements), the proof binds the new page bytes, and the scratch packet keeps its counts (133 carried, 26 re-verified, 3 batches).

## Review round 2 fixes

The second review (GPT-6.2 Sol, task `turn-kd-38-gdd7fix4-rv2`) returned CHANGES_REQUESTED at `b787fd2eb86f2eaa5e40df707dc4379baaf57ac2`: F1 and F2 confirmed fixed, one new P2 and one P3.

| Finding | Fix |
| --- | --- |
| F3 After integrating by merge the saved tip stays an ancestor and an ordinary push is enough, yet the diagram sent every integration through agreement and the lease | Sol's smallest fix: "Integrate their changes" and "Rebase unshared commits or merge" both lead to "Is the saved tip an ancestor of your branch tip?" (yes: ordinary push; no: agreement, then the lease push). `git-push.adoc` (already a candidate) refuses an ordinary push when the remote ref is not an ancestor of the pushed commit. Scratch test (Git 2.53): after a merge, `git merge-base --is-ancestor` exits 0 and the ordinary push is accepted; after a cherry-pick it exits 1, the ordinary push is refused and the lease push is accepted. The diagram keeps its line count and the installed Mermaid package parses it. |
| F4 (P3) The editorial table's finish time (06:33Z) disagreed with the review brief (06:32Z) | No change: the dispatcher's wait record gives `finished_at` 2026-12-09T06:33:02Z, so the table is right and the brief's 06:32Z was the author's typo. |

After the fix the local lab passes again (10 of 10 blocks, 86 of 86 statements), the proof binds the new page bytes, and the scratch packet keeps its counts (133 carried, 26 re-verified, 3 batches).

## Review round 3 fixes

The third review (Gemini 4 Neon High, Google, task `turn-kd-38-gdd7fix4-rv3`) returned CHANGES_REQUESTED at `21d25847e93f368218eda136f68e66bc9755fa92`: F1 to F4 confirmed, the page edits verified with scratch tests of every diagram path, and two record findings, fixed in the next commit (records only; no page, seed or proof byte changed).

| Finding | Fix |
| --- | --- |
| F5 The records reported one optional NIT from the third editorial; its reply has two (the second on line 665, GDD7-G16) | The editorial and repair records now name both NITs and the reason each is declined. |
| F6 (P3) The class-1 row described the superseded round-1 edge in the present tense | The row now states only the final diagram, and the push-form census names the refused-lease recovery advice (lines 214 and 328). |

## Editorial

Three Gemini 4 Neon High calls on AGY, each pinned to an unpushed side branch; the stream lead granted the third (ruling GDD7F4-ED3). The first (`turn-kd-38-gdd7fix4-ed1`, page `e055b394…`) and second (`turn-kd-38-gdd7fix4-ed2`, page `ef39403c…`) passed with no finding. Review round 2 changed the diagram again, so the third (`turn-kd-38-gdd7fix4-ed3`, pinned `65fd09aabfa41f9fa3f90af1850a8f5d5ac443f1`, the same page, seed and proof bytes as the pull request head) judged the final bytes `51cc1aa5…`: `PASS`, D 36/40 and L 22/25 (every score at least 4), all 16 guidance claims approved, the four labelled-line factual claims approved contingently. Its two optional NITs on unchanged lines are declined, with the reasons in the editorial record: lines 214 and 328 (after a merge an ordinary push would also do; a scratch test shows the lease push with the saved tip then succeeds as a fast-forward, `git merge-base --is-ancestor` 0, push `b85ed46..364db1d`, exit 0), and line 665 (GDD7-G16 keeps "or agree with the teammate first"; it is labelled advice with supported premises, and agreeing before replacing is the diagram's agreement step). Editing those lines would reopen supported claims. [Editorial](2026-12-09-git-deep-dive-module-7-fix-4-editorial.md) · [Guidance record](2026-12-09-git-deep-dive-module-7-fix-4-guidance-editorial.json)

## Lab

The lab proof binds the page bytes above and appends block 7 verification 10 (`git ls-tree --name-only 'HEAD~1' -- NOTES.md` prints nothing); no Bash block and no other verification changed. The pull request records its **Lab proofs on kind** run on the final head. Pull request runs are ineligible as source evidence, so fix round 4 takes its `lab_run` observations from the main-push run that tests the merged bytes.
