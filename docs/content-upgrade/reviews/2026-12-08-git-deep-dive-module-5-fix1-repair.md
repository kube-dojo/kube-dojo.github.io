# Git Deep Dive 5 repair after source round 1

Round 1 found 10 unsupported claims and six unsupported guidance premises. This repair binds missing upstream evidence and makes the exercise criteria depend on observations learners can reproduce. The lesson now asks learners to compare the stash and hotfix before replay and verify the remaining worktree registration before cleanup. [Round 1 record](2026-12-08-git-deep-dive-module-5-round1-round-record.md)

## Source inventory

| Finding class | Repair |
| --- | --- |
| Repository environment output format | GDD5-G14 and GDD5-073 bind Git 2.56.1's `--local-env-vars` loop, which prints each name followed by a newline. |
| Blob display semantics | GDD5-G17 now binds the Git show reference already used by the hotfix and recovered-branch inspection commands. |
| Prune expiration date syntax | GDD5-049 binds Git's expiration parser, which accepts `now` for both prune commands. |
| Stash conflict scenario evidence | GDD5-G22 asks learners to compare the two edits and check the unmerged path if Git reports a conflict. The stash implementation and merge-file reference establish the three-way merge and overlapping-edit rule. |
| Exercise success criteria evidence | GDD5-061 through GDD5-063 ask for recorded observations and bind the corresponding Git show, diff, worktree and stash references. |
| Repository state at cleanup | GDD5-G26 asks learners to verify the remaining registration and describes how the cleanup commands remove the repository and empty parent. The proof checks the sole registered checkout before cleanup and the absent root afterward. |
| Temporary directory name contract | GDD5-065 binds the GNU Coreutils 9.4 manual source for replacing every `X` in the final run of the temporary-directory template. |

The before and after lesson digests are `62020ce9e02d92e7c536b79bd8fa132f9ba1018a057102f8fd61f8b95f489ff8` and `43c434ecdcd799e4ebe5a795e79d0b49918c3a75c1c1ce828c2b20a5b9d70eec`. The revised blob is `c179a1fac5cba222a1762ec45b25e45295b7d204`. English wording changes occupy lines 300, 347–349 and 352.

The seed SHA-256 moves from `7f6897351a74fac8faeec18f4f6c7cc84ac938ad1d1884e5ddc46cfcf38c7c17` to `9f9db867433577bc626c3c8c169ae9895766a47a2abb6b936e95667236435e7e`. The builder used the old seed as its parent and round one's verdicts at `da2a046b2b7605490240a0d7e263f2b62724e363d6c6a617ed91372444273b0a` as the prior set. The scratch packet, SHA-256 `318606fa3f7536dfed7d1d5f892d7246650a9962aeb3a86f27692392bd90c198`, has zero literal gaps, zero link gaps and zero waivers. All 37 retained upstream captures replayed against the seed.

The packet carries 44 judgments and reopens 55 of 99 claims. Of the 55, 51 have a changed source or candidate binding and four have changed context. Only the ten prior negatives receive additional candidates. Existing claims that cite the lesson itself rebind to the revised blob. The fix round has five batches of 12, 12, 12, 12 and seven claims. Batch 1 owns the omission census for lines 261–333 and 345–362.

## Independent editorial

Gemini 4 Neon High (Google, native AGY) approved the lesson and seed at `122797aef8d8eb910d0c6e7e7cd941898e357f6d` in task `turn-kd-36-gdd5fix1-ed1`. Its sealed reply SHA-256 is `934a83918499d3d3c3e3a99baad1d2fa28c292a62d445b75e208fef5a330b58f`. Teaching scored 35/40 (D1–D8: 5, 4, 4, 4, 5, 4, 4, 5). Practice scored 22/25 (L1–L5: 4, 5, 5, 4, 4). The reviewer approved all 26 guidance IDs with no material findings. [Guidance record](2026-12-08-git-deep-dive-module-5-fix1-guidance-editorial.json)

The module verifier passed its command-output arithmetic check. It reported `structure_order_correct: false` because its template expects dedicated Did You Know and Common Mistakes sections. The editorial reviewer found the required teaching sequence coherent and confirmed that the lesson covers common pitfalls where learners encounter them.

## Lab and validation

All 12 Bash blocks retain their commands and line positions. The proof binds the revised page and checks that only `project` remains registered after Task 3. The shared lab runner passed 12 of 12 blocks and 89 of 89 learner statements using Git 2.53.0, Bash 5.3.9 and uutils `mktemp` 0.10.0. Proof SHA-256 `ad52430cb41443901aeb58470393f539862aa4e02b2a16690d27573285716ed8`.

The pipeline suite passed 166 tests and the receipt, source acceptance and lab-proof suites passed 178 tests. The hosted lab is tracked on the repair PR. The fix round records its own source judgments and any qualifying hosted proof and publication evidence.
