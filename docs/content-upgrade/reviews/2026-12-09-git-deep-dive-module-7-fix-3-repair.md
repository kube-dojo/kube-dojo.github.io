# Git Deep Dive 7 fix-3 repair (#2278)

This repair answers the four unsupported claims of [source fix round 2](2026-12-09-git-deep-dive-module-7-fix-round-2-record.md) (GDD7-079, GDD7-129, GDD7-132 and GDD7-135) and every other member of their three classes on the page. Each member was first tried as a seed-only fix, by adding the candidate source or run observation that states it. The page changed only where no captured source supports the sentence as written; no new outcome list was written.

## Author

Claude Opus 5.5 (Anthropic) wrote the page edits, the lab-proof changes and the seed in task `turn-kd-38-gdd7fix3` (commits carry `X-Agent: claude/turn-kd-38-gdd7fix3`). The author family is unchanged from the preparation and the earlier repairs, so the source verifier stays outside it.

## Inputs and outputs

| Item | Before (main `72227a02`) | After |
| --- | --- | --- |
| Lesson SHA-256 | `97d4a9e535c9e79dff69cf482199e340268abc7c94599447e5351a2ea3b6c308` (700 lines, blob `277a90fb6045eb6243648e848edea80bc566b8f0`) | `fffdf43fb25c65959eb03993edd67312227ec4f3d0758fb6d6f3b1e324a31f36` (698 lines, blob `8322adaadba101df79bf3b57f0c7eea1a1e592f3`) |
| Seed SHA-256 | `c1c9b23f020b1f8d01e50606e39bb4add85b35f06020dad21f55d63db8e95ae9` (169 claims) | `f76fabe5bebdfa10d39d4fe7cee2e14fb96b3158279d7ae9f6474d7e4e30bec7` (159 claims, 16 advice, 70 sources) |
| Lab proof SHA-256 | `a80093d80bd1db394bcce48cb19403ab524efd5a4be4322e2c8f871867459b1f` | `91bc92902b39c45d28bd9c6b9dfc931811f8bb3c38fd6ef1866834f2e43f5e98` (after review round 3; `32dc71e16e38ded730283746d4d0954e12ffd8749d5ef88c3ba5bd8fb49e9828` after round 2, `44b967957f0321840005920de04fd3b7648357709d5d0eb409c125cdc4d0690b` after round 1, `4a98f4938e56947004759fe977162f5922bccbac9ff3ac020896c9f0b4dc3150` before) |

The seed was built by main's `build_source_receipt seed` with `--parent-seed` set to the fix-round-2 seed (`c1c9b23f…`). Two new captures were added at Git tag v2.56.1: `Documentation/gitcli.adoc` (snapshot `sha256:19829855b2982e1b59e75d08fce4ac4a096510a6fcd1735a1bef163d8bc6031d`) and `builtin/push.c` (snapshot `sha256:a6c0dc07673363a9c5753f054711ed5879b29b00517208fe3e0ef616a5263779`). Every other source reuses its retained capture.

The `lab_run` claims of the parent seed (GDD7-135, GDD7-145, GDD7-146 and GDD7-148 to GDD7-155) bound main-push run 48198123579, which tested the old page bytes, so they cannot bind these bytes. As in the fix-2 repair, this seed folds their text back into the external claims GDD7-111, GDD7-125, GDD7-134, GDD7-135 and GDD7-136. Fix round 3 binds them again, with the new `lab_run` claims below, from the first successful main-push **Lab proofs on kind** run that tests the merged bytes. That reseed rides in the round's record pull request, as in fix round 2 (lead ruling GDD7F2-SCOPE; precedents #4542 and #4560).

## Scratch packet

Main's `build_source_receipt packet` with the fix-round-2 seed as `--prior-seed` and the [fix-round-2 verdicts](2026-12-09-git-deep-dive-module-7-fix-round-2-source-verdicts.json) (`f16639c9…`) as `--prior-verdicts` exited 0 (packet SHA-256 `46d6f019998ecd13b2407005feaf67a082bf31f62a630c0b5d0a3c167fcb106b`), so the candidate coverage check found no literal or link gap and no waiver is used. Fix round 2 reported no omission, so the census scope is `changed`: lines 287 to 314 and 609 to 657. Removed IDs are the ten folded `lab_run` claims GDD7-145, GDD7-146 and GDD7-148 to GDD7-155. The packet carries 125 judgments and re-verifies 34 claims: 11 `guidance_label_changed` (GDD7-G06 to GDD7-G16, whose labelled lines moved up three lines), 8 `affected`, 7 `source_changed`, 5 `touched` and 3 `prior_disputed` (GDD7-129, GDD7-133 and GDD7-137). The builder's plan has 3 batches (12, 12 and 10 claims); batch 1 owns the census. Fix round 3 rebuilds the packet after the `lab_run` reseed: it adds the rebound and split run claims (181 claims in the dry run), so its plan grows to about five batches.

## Class table

Every member, the census additions and the disposition. "Seed-only" means the page sentence is unchanged and a candidate or run observation was added; "page edit" changes the sentence; "cut" removes it.

| Class | Member | Disposition | Change and effect on the taught outcomes |
| --- | --- | --- | --- |
| 1 Diagram step not established | GDD7-079 | Page edit | The "Open or update the pull request" node and its three edges (`H`, `I` and `D` to `J`) are removed, so the decision diagram ends at the push steps, and at the fast-forward when there are no local commits. The verifier rejected the pull-request edge; fix-2 review round 1 rejected an ff node that ended before the pull-request step while the push nodes reached it. With no pull-request node, every path ends at its own last step. Opening a pull request stays taught in Section 3 and in Task 2's result (GDD7-118). |
| | Census | No change | The page's three other diagrams (lines 36, 107 and 123) have no step that depends on an unstated precondition; their claims carry. |
| 2 Exercise result without a run record | GDD7-135 | Page edit, then run binding | "followed the project by fast-forward" is now "matched the project's `main` after Tasks 1 and 5". The proof adds a direct check after each task (fork `main` equals `upstream.git` `main`; fix round 3 cites them as state observations). The fast-forward of local `main` stays in Task 1's result (GDD7-149). |
| | GDD7-129 | Seed-only (fix round 3) | Split into run observations: the `git status --short` sentence binds the Task 4 status output, and the `%p` sentence binds the `git log -1` output. |
| | GDD7-133 (census: adjudicated SUPPORTED in fix round 2, re-verified as `prior_disputed`) | Seed-only (fix round 3) | Split: "no upstream" binds a new proof check after Task 3, "does not contain the branch tip" binds a new proof check after Task 4, the `-d` refusal and the zero `git diff --quiet` status bind the Task 5 output, `git branch -D` and the final `ls-remote` listing bind the Task 5 output; "checks it against `HEAD`" and "`main` has every file of the branch tip" stay external (`git-branch.adoc`, `builtin/branch.c`, `git-diff.adoc`, `diff-options.adoc`). |
| | GDD7-137 (census: adjudicated SUPPORTED in fix round 2) | Seed-only (fix round 3) | Split: the refused stale lease binds the Task 3 lease-push output; the successful retry and the teammate's change in a new commit bind the Task 3 state checks (fork branch equals `HEAD`, same `NOTES.md`, saved tip not an ancestor). |
| | GDD7-138 (census, re-verified as `affected`) | Seed-only (fix round 3) | Split: "`git branch -d` refused after the squash merge in Task 5" binds the Task 5 output; "and what the squash merge lost." stays external. |
| | GDD7-104, GDD7-107, GDD7-117 (census, carried) | Seed-only (fix round 3) | Setup's `git remote -v` result binds its output; Task 1's prediction check binds the state checks that `upstream/main` still names local `main` and differs from the maintainer's `main`, and that `ls-remote` prints the maintainer's `main` ("your record from the fetch in Setup" stays external); Task 2's result binds the `git log` output and the `git verify-commit` message. |
| | GDD7-121 (census, carried) | No change, residual | "The first `git log` prints nothing" has no run observation that survives the block (it amends `HEAD`), and the rest of the claim carries a supported verdict. It is not re-verified in fix round 3. Binding it would need an exercise change; residual for the Prerequisites lead. |
| 3 Solution block not fully sourced | GDD7-132 | Page edit and seed | `gitcli.adoc` says to give dashed options first and then arguments, so `git push origin --delete feat/web-tier` is now `git push --delete origin feat/web-tier` (the `git-push.adoc` synopsis form). Fix round 2's batch verifier also found that an unchecked `git diff --quiet` cannot confirm file equality before the deletions run, so both deletions now run only inside `if git diff --quiet main feat/web-tier; then ... fi`. Added `git-merge.adoc` (positional `<commit>`), `gitcli.adoc` and `builtin/branch.c` (`ret = 1` when `-d` refuses an unmerged branch). |
| | GDD7-131 (census) | Page edit and seed | The Task 5 hint uses the same `git push --delete origin <branch>` form; `gitcli.adoc` added. |
| | GDD7-110, GDD7-128 (census) | Seed-only | The Task 1 and Task 4 solution blocks also run `git merge` with a positional commit and had only `merge-options.adoc`; `git-merge.adoc` added. |
| | GDD7-120 (census) | Seed-only | The Task 3 block uses `git push` as an `if` condition; `builtin/push.c` added (`push_with_options` returns 1 after "failed to push some refs"). |

Class census (`git grep` over page and seed): `git push origin --delete` (lines 619 and 639, both edited; no other option follows a non-option argument in a Git command on the page), `git merge` with a positional commit in a solution block (GDD7-110, 128 and 132), exit status used as an `if` condition (GDD7-120 and 132), diagram steps (4 diagrams), and every exercise result and success criterion (GDD7-104, 107, 111, 117, 121, 125, 129, 133, 134 to 138 and 145 to 155).

## Scratch tests

Every changed Git statement ran before the push. The whole lab ran with `scripts/labs/lab_proof.py run` against the new page and proof (Git 2.53): PASS, 10 of 10 blocks, 86 of 86 statements, every verification including the four new ones. The Task 5 compound printed `Deleted branch feat/web-tier` and ` - [deleted]         feat/web-tier`, and `ls-remote --heads origin` listed only `refs/heads/main`. Negative controls in a scratch repository: the no-upstream check fails after `git push -u`; the squash-ancestry check fails after a real merge and when the fork branch is missing; the fork-equals-project check fails when the project moved ahead; and with differing files the `if git diff --quiet` guard keeps the branch locally and on the fork.

## Review round 1 fix

The review of record (GPT-6.2 Sol, OpenAI, task `turn-kd-38-gdd7fix3-rv1`) returned CHANGES_REQUESTED at `95446e5a0fbd1843db26e3ba3b4c0349c54e234b` with one P2 finding, fixed in the next commit.

| Finding | Fix |
| --- | --- |
| F1 New lab verifications can pass when a Git read fails (block 3 verification 8, block 7 verification 9, block 9 verification 8) | Bash's `test` discards the exit status of a command substitution, so a failed `git rev-parse` (which can echo an unresolved name) or `git for-each-ref` (empty output) could still make the check pass. Class census over every verification in the proof found twelve more with the same flaw (an equality between two reads of the same name, `!=`, `test -z` of a Git read, or `!` before a Git command): block 1 v13, block 2 v4, block 3 v3, v4 and v7, block 5 v8, block 7 v6 and v7, block 8 v3 and v6, block 9 v4 and v5. All fifteen now assign each Git read with `&&` before the final `test` (resolving refs with `rev-parse --verify 'refs/heads/main^{commit}'`), or require exit status 1 from `merge-base --is-ancestor` and `rev-parse --verify -q`. Positions and meanings are unchanged. |

Checks: the local lab passes again (10 of 10 blocks, 86 of 86 statements, every verification 0). Failure injection ran each of the fifteen verifications with a `git` that exits 128, either printing its last argument or printing nothing: every new form exits non-zero; the old forms of all fifteen passed in at least one of those cases or, for block 7 v9, when `show-ref` succeeds and `for-each-ref` fails.

## Review round 2 fix

The second review (Gemini 4 Neon High, Google, task `turn-kd-38-gdd7fix3-rv2`) approved `44d1318bab418426974a8f39799fbe5bdc570c9d`, confirmed F1 fixed and raised one P3, fixed in the next commit rather than carried.

| Finding | Fix |
| --- | --- |
| F2 (P3) The round-1 fix said that verifications comparing two differently named reads already fail when a read fails; when both reads exit 128 with empty output, `test "" = ""` passes. | The sentence is removed. The nine verifications of that form (block 1 v10 and v11, block 2 v2 and v3, block 3 v2, block 5 v7, block 7 v2, block 8 v5, block 9 v3) and block 6 v3, which compared a read with `$expected` and so passed when both were empty, now use the same `&&` assignments (block 2 v3 uses `ls-remote --exit-code`; block 6 v3 also requires `$expected` to be non-empty). Every remaining verification compares a Git read with a fixed non-empty value, so a failed read cannot match it. |

Checks: the local lab passes (10 of 10 blocks, 86 of 86 statements, every verification 0). Failure injection on the ten rewritten verifications: every new form exits 128 with either injected `git`; every old form except block 6 v3 (whose `$expected` was set) passed when `git` printed nothing.

## Review round 3 fix

The third review (GPT-6.2 Sol, OpenAI, task `turn-kd-38-gdd7fix3-rv3`) returned CHANGES_REQUESTED at `ad12a20fd3824f9929aadbcee2d4bee2328d8dd7` with two P2 findings on pre-existing Task 5 verifications, fixed in the next commit with the rest of their class.

| Finding | Fix |
| --- | --- |
| GDD7-B9V5 Block 9 v5 cannot tell a missing branch from a broken ref (`rev-parse --verify -q` exits 1 for both) | It now runs `git show-ref --exists refs/heads/feat/web-tier` and accepts only exit 2, which `git-show-ref.adoc` (v2.56.1) reserves for a missing reference (0 exists, 1 other lookup error). |
| GDD7-B9V6 Block 9 v6 drops the exit status of `git ls-remote` inside a pipeline, so refs printed before a failed disconnect pass | It now assigns the listing with `&&` and then compares its second column. The same class covered every other verification that read Git inside `test` or a pipeline and compared the result with a fixed value: block 1 v2, v4 to v9 and v12, block 3 v5 and v6, block 5 v2 to v6, block 6 v2, v4 and v5, block 7 v3, v4 and v8, block 8 v2 and v4, block 9 v2 and v7 now assign each Git read with `&&` first. |

Checks: an audit of all 70 verifications finds every Git command either as an `&&`-chained assignment, as a whole command whose status the verification uses, or inside `{ git ...; test "$?" -eq N; }`, and none inside `test` or before a pipe (the audit flags the old forms). The local lab passes (10 of 10 blocks, 86 of 86 statements, every verification 0). Failure injection: all 27 rewritten verifications fail with a `git` that exits 128. Real Git: block 9 v5 passes for a missing branch and fails for a present branch and for a broken ref (the old form passed the broken ref). Block 9 v6 fails when `git` prints the expected listing and exits 141 (the old form passed) and passes when it exits 0.

## Editorial

One Gemini 4 Neon High call on AGY (`turn-kd-38-gdd7fix3-ed1`, pinned `51a69e3b480af1cc63ef4d5680a8c8c29d92553c` on an unpushed side branch) judged the final page bytes `fffdf43f…` and lab proof `4a98f493…`: `PASS`, D 36/40 and L 22/25 (every score at least 4), all 16 guidance claims approved, the four labelled-line factual claims approved contingently, no finding. It also ran the lab (10 of 10 blocks). Review rounds 1 to 3 then changed only verification commands in the lab proof (below); no page byte, Bash block or guidance claim changed, so the editorial still binds the page. Its pinned seed predates the seed-only class-3 census commit, which adds candidates to GDD7-110, GDD7-120 and GDD7-128 and changes no page line or guidance claim. [Editorial](2026-12-09-git-deep-dive-module-7-fix-3-editorial.md) · [Guidance record](2026-12-09-git-deep-dive-module-7-fix-3-guidance-editorial.json)

## Lab

The lab proof binds the page bytes above, changes only the Task 5 block (10 statements to 8) and adds four verifications at the end of their lists, so the existing verification numbers do not move: block 3 verification 8 and block 9 verification 8 (fork `main` equals `upstream.git` `main`), block 7 verification 9 (`feat/web-tier` exists and has no upstream) and block 8 verification 7 (the fork's branch tip is not an ancestor of the maintainer's `main`). The pull request records its **Lab proofs on kind** run on the final head. Pull request runs are ineligible as source evidence, so fix round 3 takes its `lab_run` observations from the main-push run that tests the merged bytes.
