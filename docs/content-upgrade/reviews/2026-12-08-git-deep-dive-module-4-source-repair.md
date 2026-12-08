# Git Deep Dive 4 source-round preparation (#2278)

## Baseline and scope

The 648-line English lesson `src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md` at `main` `0db996a1df29bfff9dabb706bbc6cc0ba1ad91b6` has Git blob `a10e6af0187fb09952af1388a21cd8457ac7629c` and SHA-256 `583d0c80c3927b1421713bf24fea9107ee7719d6abf7d3eed8e3ae86bcb97314`. It had no source receipt. The canonical seed from 2026-10 predates the current procedure and is replaced. This is one scoped repair under the standing diff allowance on #2278. [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627) · [Prior execution record (diagnostic lead only)](2026-12-04-git-deep-dive-undo-lab-execution.md)

Learners arrive from Module 3, Interactive Rebasing. The repair keeps the lesson's five outcomes, reworded so that each names an observable decision:

| Outcome | Taught in | Practised in |
| --- | --- | --- |
| Choose `git reset --soft`, `--mixed` or `--hard` by predicting what each mode leaves in the working tree and the index. | Section 1, quiz 1 | Task 1 (soft and mixed), Task 2 (hard) |
| Recover commits after an accidental hard reset by reading the reflog and preserving the old tip on a branch. | Section 2, quiz 4 and 6 | Task 2 |
| Choose `git revert` or `git reset` based on whether a commit has been shared, including the mainline choice for a merge. | Section 3, quiz 3 and 7 | Task 5 |
| Restore one file from the index or from a commit with `git restore`, and recognize the equivalent `git checkout` path form. | Section 4, quiz 2 | Task 4 |
| Copy selected commits to another branch with `git cherry-pick` in dependency order. | Section 5, quiz 5 | Task 3 |

## Independent baseline editorial

Gemini 4 Neon High (Google family, native AGY, high effort, read-only) returned `NEEDS_CHANGES` on checkpoint `93fc62e6186869f863531e27aab6a319982e19c9`, which kept the baseline lesson bytes. Task `turn-kd-36-gdd4prep-ed1`, nonce `009e86dd5c8c4ca1994c8460297fc7b3`, finished at 06:53:58 UTC on 2026-12-08. D1–D8 were 4, 3, 4, 3, 3, 3, 3, 3 (26/40). L1–L5 were 3, 3, 3, 3, 3 (15/25). The reply is recorded verbatim, with local checkout links shortened, and its sealed SHA-256 is `8c4d91a363fd97288d49b2daa9e6cdb368f4fd4ab53f070dc4669fe1652e1f4d`. [Baseline editorial](2026-12-08-git-deep-dive-module-4-baseline-editorial.md)

## Findings, cuts and outcome effects

| Finding | Disposition and learning impact |
| --- | --- |
| F1. Reflog examples without hashes or with inconsistent decorations. | Replace with one placeholder reflog labelled illustrative. Real reflog lines come from Task 2, where the learner reads them. No outcome removed. |
| F2. Wrong `git log` range for selecting commits and an insufficient merge-parent check. | Use `<target>..<source>` with `--reverse` and inspect `<merge>^1` and `<merge>^2`. Outcomes 3 and 5 sharpened. |
| F3. Imprecise reset, restore, reflog and cherry-pick semantics; unpinned references. | State the reset modes from the Git 2.56.1 manual in one table, including removal of tracked files absent from the target. Recover a deleted file with `git restore --source`. Give the `gc.reflogExpire`, `gc.reflogExpireUnreachable` and `gc.pruneExpire` defaults once. Explain the new cherry-pick ID through the commit object and add `-x`. Pin every Git reference to the `v2.56.1` tag. |
| F4. Unlabelled advice and practice claims. | Every recommendation now opens with **Lesson advice.**, including the Common Mistakes column. Statements of Git behaviour stay separate and cite the manual. |
| F5. Illustrative output presented as real output. | Cut the simulated `git status`, `git log` and reset outputs with invented hashes. The executed exercise now shows the outputs, and its proof checks them. |
| F6. Unsafe setup, no Cleanup, a solution that contradicted its task. | The setup uses `mktemp -d`, ignores global and system configuration and uses `git switch`. Task 2 preserves the old tip on `rescue/scaling` and confirms its subject before moving the branch. A guarded Cleanup removes only the practice directory. |
| F7. Three outcomes without practice. | Add Task 1 (soft and mixed reset), Task 4 (three versions of one file) and Task 5 (revert a merge, then show that merging again adds nothing). |
| F8. The opening outage was not a Git failure. | Cut the incident. A labelled hypothetical reset mistake opens the lesson. No outcome depended on it. |
| F9. Repetition and off-topic content. | Cut the loading-dock analogy (Pro Git's role table replaces it), the duplicated `restore --staged` snippet, the `kubectl apply --dry-run` example and its Sources entry, the Patterns and Anti-Patterns section, the cost-of-being-wrong paragraphs, the release backport paragraph, the stretch test and the repeated Did You Know items. The distinct habits from the cut section (rescue branch, revert on shared branches, inspect before a hard reset, oldest commit first, reflog is not a backup) remain as labelled advice in sections 2–5 and in Common Mistakes. No outcome removed. |
| F10. Predictions answered just above them. | Remove the sentence that answered the soft-reset prediction. Replace the `restore --staged` prediction, which the table answers, with a commit-after-restore prediction. Drop the duplicate cherry-pick prediction. |
| F11. Metadata and Sources hygiene. | Reword outcome 1, add the slug, remove the `<span>` wrappers, move Success Criteria before Cleanup and list only cited, pinned references. |

The opening incident, the analogies, the cut sections and the Kubernetes validation command were taught material, and none was a stated outcome. The repaired lesson is 572 lines.

## Editorial correction before seeding

The first final-bytes editorial (Gemini 4 Neon High, task `turn-kd-36-gdd4prep-ed2`, nonce `16cd0d2e613c474da3e35319096b0a72`, head `6e7f313d4cfe5f0c0e4124e054a98983a063b7f3`, sealed reply SHA-256 `f4ae075238bb66423e38ff0844e955baf28c363c89c24d24862cc0d14660d03b`) returned `PASS` with D 35/40 and L 21/25, approved all 20 guidance claims and raised three nits. Two are fixed here. The mixed-reset paragraph now says that files the removed commit added become untracked, not modified. The first two Did You Know items, which repeated the reflog defaults and `ORIG_HEAD`, are replaced with `git restore --staged --worktree` and `git stash --include-untracked`. The third nit, optional diagnostics in the Task 2 and Task 3 hints, is not taken: the solutions already confirm the reflog subject and name the commits in order. The editorial is repeated at the final bytes.

The second round of the review of record (GPT-6.2 Sol, task `turn-kd-36-gdd4prep-rv2`, head `2425f297ef5a16e210b4d4566501a52cb720b3d7`) found that the corrected sentence said every added file shows as untracked. An added file that matches an ignore rule is untracked but hidden from `git status`, so bulk staging can leave it out. The sentence now says that `git status` lists such files unless an ignore rule matches them and that `git add --force` stages an ignored file. A scratch repository with Git 2.53.0 confirmed both: after a mixed reset of a commit that force-added an ignored file, `git status --short` omitted it and `git add --force` staged it again. A census of every statement about what `git status` or another listing shows found three more members, all advice about protecting work before a hard reset. The hard-reset advice and the matching Common Mistakes row now add `git status --ignored` and `git stash --include-untracked`, and the stash item in Did You Know says that ignored files need `--all`. A confirmation editorial on those bytes (task `turn-kd-36-gdd4prep-ed4`) found that the advice then paired `git status --ignored` with `git stash --include-untracked`, which does not save ignored files. Both places now say that `--include-untracked` skips ignored files and name `git stash --all` for a valuable ignored file; a scratch repository confirmed that `--include-untracked` left an ignored file in place and `--all` stashed it. A further census covered every sentence that pairs an inspection command with a save, stash, clean or restore command and checked which file classes each covers. One more member needed a change: the Common Mistakes advice to push work now says to commit it first, because a push sends commits, not uncommitted or untracked files. The reflog, rescue-branch, restore and transfer pairings act on commits or tracked paths only, and the Cleanup removes the whole practice directory. The other members are correct as written: the soft-reset and restore statements describe index entries, which `git status` lists whatever the ignore rules, and the exercise outputs come from a fixture without ignore rules.

## Metadata and lab decision

Claude Opus 5.5 (Anthropic) prepared the repair. The title is unchanged and matches the course index. The added slug `prerequisites/git-deep-dive/module-4-undo-recovery` equals the route the file path already produced, so links do not change. The sidebar order is 4, between Module 3 (order 3) and Module 5 (order 5). `revision_pending` is false because this pull request completes the revision. `[MEDIUM]` reflects five commands with different collaboration consequences and the merge-parent decision, the same tier as Modules 3 and 5. The 100–130 minute planning estimate, which the course index also lists, allows 40–50 minutes for reading, 10–15 for the quiz, 45–60 for the five tasks and 5 for cleanup. It is not measured learner time.

The prerequisite is the preceding Module 3. The lesson also expects learners to stage a file, make a commit, switch branches and read `git log --oneline`, because the exercise uses those commands from its first block without explaining them.

Lab execution applies. The baseline inventory found four required Bash blocks with 33 statements that created a repository in the current directory and had no cleanup. The repaired exercise has ten required Bash blocks with 70 statements: Setup, Tasks 1–5 and Cleanup. Git 2.56.1 is the reference release: it is the Git release on the hosted runner of the latest main-push lab job, 147218977880 in run 47989786320, at the time of the repair. [Hosted reference job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47989786320/job/147218977880)

The proof `scripts/labs/proofs/gdd-4-undo-recovery.json` checks the state after each block: branch, subjects, reflog subjects, file contents, index entries, the merge parents, the revert subject and a clean status. The local shared harness completed 70 of 70 statements with Git 2.53.0 on page SHA-256 `cae5c1d6b036367ce12dcf29f6ca94c2fdb875983be4906960d43540461d5862` and proof SHA-256 `87d867823253fbd21d989022a9a162ac63206c9fec840afd221c52ce5fc88f49`. A control that also cherry-picked the replica commit failed at Task 3 when the proof checked the subjects on `main`. The pull request records the hosted run.

## Source-round boundary

The canonical seed replaces the October seed. Every Git reference is captured at the `v2.56.1` tag, with Pro Git only for concepts and the man7.org pages for shell commands. Advice is seeded as `author_guidance`, and its factual premises are listed and sourced outside the lesson. No lab-proof file is a candidate. The proposal has 111 claims, including 20 guidance claims with 54 premises.

| Lines | Author census |
| --- | --- |
| 1–24 | Frontmatter, complexity, time, prerequisites and outcomes cite this record, the course index and Module 3. |
| 25–275 | The hypothetical, the Git model, reset, reflog, revert, restore and cherry-pick, the diagrams, examples, predictions and the decision tree cite the pinned manuals, Git source files for message strings, and Pro Git. |
| 276–346 | Did You Know, Common Mistakes and quiz answers cite the pinned manuals; the advice column and advice answers are guidance claims. |
| 347–556 | Setup, the five tasks, hints, solutions, the transfer answer, success criteria and Cleanup cite the manuals, the shell man pages and the exercise fixture. |
| 557–572 | Each source line cites its capture, and the next-module line cites Module 5. |

The census assigns 292 of 572 lines to claims. The other 280 are blank lines (162), disclosure markup (49), headings (23), fence delimiters (21), questions (12), exercise instructions (8), frontmatter delimiters (3) and the advice-column table header (2). No author statement is uncovered. The line census has SHA-256 `38dcbb00b1fa8e2df12237acd25b9ccc6668a4ebb1c36e46adbbcff212b6e35d`. The round repeats the whole-page omission census in batch 1 and judges at most 12 claims per batch.

Exercise outputs in this seed cite the Git manuals and the exercise fixture. After this pull request lands, the main-push run of the lab workflow produces `lab_run` records for the same blocks.
