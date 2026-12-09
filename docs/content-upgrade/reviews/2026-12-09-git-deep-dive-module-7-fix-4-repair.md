# Git Deep Dive 7 fix-4 repair (#2278)

This repair answers the six unsupported claims of [source fix round 3](2026-12-09-git-deep-dive-module-7-fix-round-3-record.md) (GDD7-079, GDD7-120, GDD7-137, GDD7-160, GDD7-162 and GDD7-166) and every other member of their three classes. Each member was first tried as a seed-only fix. The page changed in two places only: a diagram step and a cause clause that no source or run observation can support as written. No new outcome list was written. The stream lead granted this repair in the same task (ruling GDD7F3-A).

## Author

Claude Opus 5.5 (Anthropic) wrote the page edits, the lab-proof change and the seed in task `turn-kd-38-gdd7fix3` (commits carry `X-Agent: claude/turn-kd-38-gdd7fix3`). The author family is unchanged from the preparation and the earlier repairs, so the source verifier stays outside it.

## Inputs and outputs

| Item | Before (main `f1ec349d`) | After |
| --- | --- | --- |
| Lesson SHA-256 | `fffdf43fb25c65959eb03993edd67312227ec4f3d0758fb6d6f3b1e324a31f36` (698 lines, blob `8322adaadba101df79bf3b57f0c7eea1a1e592f3`) | `e055b3947ce23494b273f55d96abdce40aae2c0193558dea0d0394010b885577` (698 lines, blob `a764a0e80339266963a8bae16873730838f67d64`) |
| Seed SHA-256 | `d68b3df8c21df51b609ddb1d4686bb067dc85d95d9a1715d08590f8b3fcf9271` (181 claims) | `ba53ca29f7970adde09dadec65741b8d75084589b132caf62a89ff8aaac5c0de` (159 claims, 16 advice, 70 sources) |
| Lab proof SHA-256 | `91bc92902b39c45d28bd9c6b9dfc931811f8bb3c38fd6ef1866834f2e43f5e98` | `206c4613174c39ad7d1e23b1ae6b8768c3f9d2e9ab00b2841db793a5ed91d6c2` |

The seed was built by main's `build_source_receipt seed` with `--parent-seed` set to the fix-round-3 seed (`d68b3df8…`). No new capture was needed: `config/user.adoc` and `config/gpg.adoc` were already captured. As in the fix-2 and fix-3 repairs, the `lab_run` claims bound main-push run 48231697497, which tested the old page bytes, so this seed folds their text back into external claims, and fix round 4 binds them again from the first successful main-push **Lab proofs on kind** run that tests the merged bytes. That reseed rides in the round's record pull request (lead ruling GDD7F2-SCOPE; precedents #4542, #4560 and #4579).

## Scratch packet

Main's `build_source_receipt packet` with the fix-round-3 seed as `--prior-seed` and the [fix-round-3 verdicts](2026-12-09-git-deep-dive-module-7-fix-round-3-source-verdicts.json) (`52c597ca…`) as `--prior-verdicts` exited 0 (packet SHA-256 `1a8dd980d1d02b8c49e0417c0e6c67f75c88911c8b4ff44d9b461b9d8e111eed`), so the candidate coverage check found no literal or link gap and no waiver is used. Fix round 3 reported no omission, so the census scope is `changed`: lines 287 to 314 and 609 to 649. The removed IDs are the 22 folded `lab_run`-only claims (GDD7-145, 146 and 148 to 167). The packet carries 133 judgments and re-verifies 26 claims: 9 `affected`, 9 `source_changed` and 8 `touched`. The builder's plan has 3 batches (12, 12 and 2 claims); batch 1 owns the census. Fix round 4 rebuilds the packet after the `lab_run` reseed (182 claims in the dry run).

## Class table

Every member, the census additions and the disposition. "Seed-only" means the page sentence is unchanged and a candidate or run observation was added; "page edit" changes the sentence.

| Class | Member | Disposition | Change and effect on the taught outcomes |
| --- | --- | --- | --- |
| 1 Diagram step not established | GDD7-079 | Page edit | Node M is now "Integrate their changes" and leads to "Push with an explicit lease for the saved tip" (`M --> H`), instead of "Integrate their changes or agree with their author" leading back to the rebase step and, for a branch not rewritten, an ordinary push. The verifier found no source for proceeding on agreement alone, and integrating by cherry-pick leaves the remote tip outside your history, so only a lease push for the saved tip fits every integration. This is the path Task 3 practises. The diagram is kept and still covers the first push, the fast-forward, the rebase or merge and both push forms. |
| | Census | No change | The decision diagram has no other path that proceeds on agreement alone. The Section 4 example script's comment "After agreeing that this tip may be replaced" (line 208) is not a diagram path, and its claim keeps its supported verdict. |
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

## Editorial

One Gemini 4 Neon High call on AGY (`turn-kd-38-gdd7fix4-ed1`, pinned `000d773220e4fee43e25b63fe4fe48f921e82fef` on an unpushed side branch with this page, seed and proof) judged the final page bytes `e055b394…`: `PASS`, D 36/40 and L 22/25 (every score at least 4), all 16 guidance claims approved, the four labelled-line factual claims approved contingently, no finding. It found the diagram still a complete decision for publishing a branch and no lost teaching, and it ran the lab (10 of 10 blocks). [Editorial](2026-12-09-git-deep-dive-module-7-fix-4-editorial.md) · [Guidance record](2026-12-09-git-deep-dive-module-7-fix-4-guidance-editorial.json)

## Lab

The lab proof binds the page bytes above and appends block 7 verification 10 (`git ls-tree --name-only 'HEAD~1' -- NOTES.md` prints nothing); no Bash block and no other verification changed. The pull request records its **Lab proofs on kind** run on the final head. Pull request runs are ineligible as source evidence, so fix round 4 takes its `lab_run` observations from the main-push run that tests the merged bytes.
