# Git Deep Dive 7 source-round preparation (#2278)

## Baseline and scope

The 833-line English lesson at main `6e0438171fad746b946889f1ea39c895befde6d8` has Git blob `700fbcf0e00b06a2e92d3d235bfa6dc60e29573d` and SHA-256 `09b11a67c265ce9e0f1565b78e25626eca014842e84229003a368f03e8d9ecca`. The canonical seed path is absent at that commit. Claude Opus 5.5 (Anthropic, Claude Code) is the author of this preparation. [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

The lesson follows Module 6 of Git Deep Dive. The repair keeps its five outcomes: remote-tracking diagnosis, the fork-and-pull workflow, explicit leases and their recovery, atomic commits in a pull request, and conventional and signed commits. Outcome 4 is narrowed, as the cut table records. The task ends at preparation for the first source round.

## Baseline lab decision

The shared lab inventory finds 18 fenced blocks under Hands-On Exercise: 15 Bash blocks and three output blocks in the Solutions. The exercise asks the learner to run commands, so lab execution applies. A local replay of the 15 Bash blocks with Git 2.53.0 in a temporary directory exited zero. The baseline sets no Git identity, does not isolate the learner's global settings, writes into the current directory and has no cleanup. Its sample `git log` output uses letters outside hexadecimal as commit IDs. No block checks the state that the success criteria list.

## Independent baseline editorial

Gemini 4 Neon High (Google, native AGY, high effort) returned `NEEDS_CHANGES` on the main bytes. Teaching scored 24/40 and the lab 13/25. The verbatim reply, provenance and digest are in [the baseline editorial record](2026-12-08-git-deep-dive-module-7-baseline-editorial.md).

| Finding | Disposition |
| --- | --- |
| 1. Fast-forward diagram drew a new commit | Fixed. The diagram moves `main` to the existing commit `C`. |
| 2. `git pull` default on diverged branches | Fixed. Section 2 teaches the four documented modes, the fast-forward-only default and the failure on divergence. The sequence diagram, Common Mistakes and quiz follow it. |
| 3. SSH signing without verification | Fixed. The configuration names a private key, adds `gpg.ssh.allowedSignersFile`, and teaches `git verify-commit` and `%G?`. The 2.34 release note is cited. The verified badge is scoped to GitHub. Task 2 signs and verifies two commits. |
| 4. Conventional Commits errors | Fixed. `!` follows the type or scope, other types have no implicit version effect, footer tokens use `-`, the Angular date claim is cut and the lab footer is `Refs: #1`. |
| 5. Lease precision | Fixed. A form table, the background-fetch warning from `git-push`, `--force` wording from `git-push` and `--force-if-includes` are added. The decision diagram names the saved remote tip. |
| 6. Simulated output | Fixed. Sample `remote -v`, `add -p` and log blocks with invalid IDs are removed. The page describes output and each lab task states what to check. |
| 7. Lab isolation and cleanup | Fixed. The setup uses a temporary directory, isolates configuration, sets local identities, creates bare repositories with `-b main` and has a Cleanup block. The maintainer pushes a real upstream change before the fork sync. The feature branch is deleted on the fork. |
| 8. Checkpoints and outcome coverage | Fixed. Each task has a check. Task 3 produces a real lease refusal and recovery, Task 2 signs commits, Task 5 checks the squashed content before deletion. `git add -p` stays in Section 5 because the lab cannot answer an interactive prompt. |
| 9. Prediction cards | Fixed. Cards A–E and all post-reveal instruction lines are removed. Four in-body predictions remain, and the lab tasks ask for predictions before their blocks. |
| 10. Kubernetes detours | Fixed. `kubectl` dry runs, the Kubernetes version claims, cert-manager and Helm are cut. Practice files are labelled as text, not manifests. |
| 11. Unscoped forge claims, unlabelled advice, sources | Fixed. GitHub statements say GitHub. Section 7's review etiquette and the pattern tables are cut. Advice carries a "Lesson advice" label. Did You Know items are sourced. Sources point at the Git 2.56.1 tag and current GitHub pages. |
| 12. Atomic commits versus squash merge | Fixed. Section 5 states what a squash merge keeps and loses on GitHub and in Git, and the lab squash-merges. |
| 13. Repetition | Fixed. The patterns and anti-patterns tables and their paragraphs are cut. One decision diagram and one table remain. |
| 14. NIT refspec, prune and fork sync | Fixed. The `+` and `--prune` wording follows the manuals, and the fork sync uses `git merge --ff-only`. |
| 15. NIT diagram markers and `checkout` | Fixed. The markers are removed, and `git switch` replaces `git checkout`. |

## Cuts and outcome effect

| Baseline lines | Change | Effect on outcomes |
| --- | --- | --- |
| L1–14 | Title punctuation follows the course index. The description is rewritten. The Kubernetes prerequisite is cut. | None. |
| L28–34 | The ConfigMap scenario becomes a forced-push scenario, labelled hypothetical. | Motivates outcome 3. |
| L36–104 | Diagram, refspec and remote listing kept. `git ls-remote` added. Sample output and the transition line cut. | Outcome 1 gains a direct remote query. |
| L106–171 | Pull default corrected, mode table added, `kubectl` detour and the global `pull.rebase` advice cut. | Outcome 1 kept. |
| L173–227 | Fork model scoped to GitHub. Sync uses `--ff-only`. Unsourced security-boundary and stale-fork paragraphs cut. | Outcome 2 kept. |
| L229–268 | Lease teaching kept and corrected. The "social signal" paragraph cut. | Outcome 3 kept and practised in Task 3. |
| L270–342 | ConfigMap and Deployment examples, sample `add -p` output and the mentoring paragraph cut. `range-diff` and the squash tradeoff added. | Outcome 4 narrowed. The baseline outcome asked learners to isolate Kubernetes manifest changes, review evidence and rollback boundaries. The repaired outcome keeps commit design, staging by purpose and the revert granularity that a squash merge loses. Kubernetes manifest examples and the review-evidence objective are no longer taught. |
| L344–386 | Conventional Commits corrected. Signing configuration and verification fixed. | Outcome 5 kept and practised in Task 2. |
| L388–414 | Section 7 on review as a production control cut: anti-pattern table, tone script and test-locally advice. | Review etiquette and the review-evidence practice of baseline outcome 4 are no longer taught. This is part of the outcome 4 narrowing above. |
| L416–466 | Patterns, anti-patterns and the decision table cut as duplicates. The decision diagram is kept and corrected, and a new command table added. | None. |
| L468–473 | Four Did You Know items replaced by three sourced items. | None. |
| L475–486 | Eight Common Mistakes rows become seven. The secret-commit and web-diff rows are cut. | None. |
| L488–536 | Eight quiz questions become six, each distinct from the in-body predictions. | All five outcomes remain assessed. |
| L538–814 | The exercise is rewritten as nine blocks plus Cleanup. Each task states a goal and offers a hint, a collapsed solution and a check. Cards A–E and the Solutions block are cut. | Outcomes 1–5 are each practised. |
| L816–833 | Sources pinned to the 2.56.1 tag and current GitHub pages. The next-module line is a title-and-route link. | None. |

## Final lesson metadata and exercise

The metadata values and their basis are fixed in [the metadata record](2026-12-08-git-deep-dive-module-7-metadata.md), which the seed cites for frontmatter and banner claims. The page title now matches the course index row for Module 7. The course index itself is unchanged.

The exercise uses Bash, Git and `ssh-keygen` in one temporary directory. The setup creates two bare repositories, `upstream.git` for the project and `fork.git` for the fork, a maintainer repository and the learner's clone of the fork. Task 1 compares `upstream/main` with `git ls-remote` before fetching, then syncs the fork by fast-forward. Task 2 creates a practice SSH key and an allowed signers file and makes two signed commits. Task 3 saves the remote tip, lets a teammate push to the branch, shows the refused lease and recovers with a cherry-pick and a new lease. Task 4 squash-merges as the maintainer. Task 5 syncs, shows that `git branch -d` refuses, confirms with `git diff --quiet` that `main` has the branch tip's files and deletes the branch locally and on the fork. Cleanup removes the directory.

## Lab decision and proof

Lab execution applies. The final inventory has ten required Bash blocks and 85 statements. The task solutions sit inside collapsed disclosures, which the harness runs like any other block. `scripts/labs/proofs/gdd-7-remotes-prs.json` checks the bare repositories and remote URLs, the stale and fresh tips in Task 1, the fork sync with no local-only commits, the practice key and allowed signers line, the two signed single-path commits, the refused lease and the teammate's commit on the fork, the `NGG` signature sequence after recovery, the teammate's notes carried into a new commit, the one-parent squash commit, its footer and its tree matching the branch tip, the refused `-d`, the deleted fork branch and the removal of the practice directory. A local run with Git 2.53.0 and OpenSSH 10.2 passed all 85 statements. The PR records the hosted run. The next round can use observations from the main-push lab run.

## Final editorial and repair

Gemini 4 Neon High (Google, native AGY, high effort) reviewed head `a521913dfa7b87f3102e913f5d0a80be60772ce1` (page SHA-256 `586489ade0c43010ec4ffddc90088993aa62734304fc263304056eb90232cdfa`) as task `turn-kd-36-gdd7prep-ed2`, nonce `f815414a3cac45f8995a72b9e4ad254f`, finished 2026-12-08 at 12:29 UTC. It returned `NEEDS_CHANGES`. Teaching scored 35/40 (D1–D8: 5, 4, 4, 4, 5, 5, 4, 4) and the lab 18/25 (L1–L5: 3, 4, 4, 3, 4). It ran all nine blocks with Git 2.53.0 and OpenSSH 10.2, matched every check, approved 14 of 15 guidance claims and found baseline findings 1–7, 9–10 and 12–15 resolved. The reply's SHA-256 is `f09908a00dbd2938561e998c32b9e78d89db81f20df4a5246a3212104dce7e3c`.

| Finding | Disposition |
| --- | --- |
| ED2-1 (material). The fork advice in the push prediction had no label. | Fixed. The sentence carries a "Lesson advice" label. |
| ED2-2 (material). Lab tasks gave copy-paste solutions with hints after them, and the transfer challenge had no self-check. | Fixed. Each task states a goal, then a hint, a collapsed solution and a check. Fixture steps stay open. The transfer challenge has a labelled self-check. |
| ED2-3 (nit). Quiz question 3 did not say that `expected` was saved again. | Fixed. |
| ED2-4 (nit). Decision diagram wording and the position of the saved tip. | Fixed. The tip is saved before the rebase, and the push node uses the saved tip. |
| ED2-5 (nit). Setup does not unset repository variables such as `GIT_DIR`. | Declined. The setup asks for a fresh Bash session, and an unset loop would add setup claims without changing the exercise. |

Gemini 4 Neon High then reviewed head `c0d4adb9c1d1ad3e53e1b2b408aed206dc51de2a` (page SHA-256 `ef9568d4978835c6ee34a677c319560549ea7ccd7d823b07869dd574a05ccd37`) as task `turn-kd-36-gdd7prep-ed3`, nonce `4adc91faf3424d06ae840e230e7d3d7e`, finished 2026-12-08 at 12:40 UTC. It returned `APPROVE`. Teaching scored 36/40 (D1–D8: 5, 4, 5, 4, 5, 5, 4, 4) and the lab 22/25 (L1–L5: 4, 4, 5, 4, 5). It ran all ten blocks and the lab proof (83 of 83 statements), approved all 16 guidance claims and raised three nits. The reply's SHA-256 is `cd5bfd81445f258153fd5c9f35d23e0f304e44d1034e0575539fadc7dc5e68ca`.

| Finding | Disposition |
| --- | --- |
| ED3-1 (nit). Decision diagram routes every path through the pushed-branch steps. | Declined. The diagram's questions already separate the paths, and its nodes say "your pushed branch". |
| ED3-2 (nit). `git branch -d` checks the upstream branch when one is set. | Fixed as a class, with the lead's approval of one more editorial call. git-branch(1) at v2.56.1 checks a branch against its upstream when one is set and against `HEAD` otherwise. A scratch repository confirmed both cases with Git 2.53.0: without an upstream, `-d` refused a squash-merged branch with exit 1. With an upstream at the branch tip, it deleted the branch with a warning. Every sentence about what `-d` or `-D` checks was found with `git grep`. The squash sentence in Section 5, the Common Mistakes row and the Task 5 check now state the rule or the lab's no-upstream condition. The Task 5 goal and the success criterion only ask for a prediction or an explanation. |
| ED3-3 (nit). "the hints" where each task has one hint. | Fixed. |

Gemini 4 Neon High confirmed the changed bytes at head `da3831a4bef6e6300b5281aa09ddc7061e04159d` (page SHA-256 `7207508ef5132477d55def0e41c697f1956743d81ffe633359f1ac7e0ff51cfa`) as task `turn-kd-36-gdd7prep-ed4`. It returned `APPROVE` with teaching at 36/40 and the lab at 22/25, approved all 16 guidance claims, ran all ten blocks and found no other sentence that states the `-d` check without the upstream rule. Its one nit, adding the `git-branch` reference to the Sources list, is declined: the lead allowed no further editorial call, and the claims that teach `-d` cite that reference. Its reply's SHA-256 is `98a64599a0b6e588e8fce9354481b0b23abfa5c243b4df0db3d68dcbdd8a29dd`; the evidence archive retains it.

## Review of record, round 1

GPT-6.2 Sol (OpenAI, native Codex, high effort) reviewed head `fc7403bb0c046eb48a3296da2b33a5a900da032f` as task `turn-kd-36-gdd7prep-rv1` and returned `CHANGES_REQUESTED` with six P2 findings and one P3 note. The verdict is recorded on the PR. Each finding was reproduced in a scratch repository before the fix, and each class was searched with `git grep` across the page.

| Finding | Disposition |
| --- | --- |
| F1. The transfer self-check and the decision diagram allowed a lease push that drops a teammate's change. | Fixed. The self-check requires bringing in missing teammate changes or agreeing first, and says what the lease does not check. The diagram adds that decision before the rebase. |
| F2. `git merge --ff-only` exits successfully when `main` is only ahead, so the sync could publish an accidental commit. | Fixed. The advice explains "Already up to date." and adds `git log --oneline upstream/main..main` before the push in Section 3 and in Tasks 1 and 5. The Common Mistakes row and the guidance premises match. The proof checks that the list is empty. |
| F3. Task 5 checked one file before deleting the branch. | Fixed. Task 5 runs `git diff --quiet main feat/web-tier` before the deletions, and the proof also compares the squash commit's tree with the fork branch's tree. |
| F4. The page said `origin/main` reflects only the last fetch. A successful push also updates it. | Fixed in every sentence and diagram that stated the rule: Section 1's opening and its diagram, the commit prediction, the `ls-remote` comparison, the decision table, the Common Mistakes row and quiz question 1. They now cite the push transport code at the 2.56.1 tag and Pro Git. |
| F5. The cherry-pick keeps the teammate's change in a new commit, not the original commit. | Fixed in the Task 3 check, quiz question 3 and the success criterion. The proof compares the notes file with the saved tip's file and checks that the saved tip is not an ancestor. |
| F6. The cut table understated how outcome 4 narrowed. | Fixed in the scope summary and the cut table. |
| F7 (P3). The metadata said four repositories. | Fixed. The exercise uses five, counting the teammate clone. |

With the lead's approval, Gemini 4 Neon High confirmed the fixed bytes at local head `b6fc53defb7df477846022aacece0f01b4ef0956` (page SHA-256 `132b53586374e5371e74fbb04093dcaa6ce013cf0cba936aab81ee497983f791`) as task `turn-kd-36-gdd7prep-ed5`, nonce `98393fa9b0e84cc8bcc9450f193c73f9`. It returned `APPROVE` with teaching at 36/40 and the lab at 22/25, found F1–F7 resolved and approved all 16 guidance claims. Its reply's SHA-256 is `268ebf9496b940144e64e111a11f1b41d51187cd6278a36b43d53705fdec5c88`. Its one nit was a missed member of the F4 class: the decision table's lease-push row did not say that a successful push also updates the remote-tracking branch. The row now says so, and a second census of every statement about what fetch, pull and push do to remote-tracking refs found no other member. The lead approved one last confirmation call at those bytes.

The last confirmation call, task `turn-kd-36-gdd7prep-ed6` at local head `c21775a69b7364f0333fc1cba2111167e8b47d51` (page SHA-256 `9abe769579517d1e205044fe49e885b18d13a7f94ed28f729d75214081b528f5`), returned `APPROVE` (D1-D8 5, 4, 5, 4, 5, 5, 4, 4 (36/40); L1-L5 4, 4, 5, 4, 5 (22/25)) and approved all 16 guidance claims. The verbatim reply is in [the final editorial record](2026-12-08-git-deep-dive-module-7-final-editorial.md), and [the guidance editorial record](2026-12-08-git-deep-dive-module-7-guidance-editorial.json) lists the approved claim IDs for this page digest. Any further editorial finding goes to the round runner as a recorded residual.

## Seed and source-round hand-off

The canonical seed binds the final page bytes. It holds 160 claims, 16 of them labelled `author_guidance` with 43 premises, and 64 sources: 60 captured upstream sources and 4 repository files. Git behaviour is cited from the Documentation and source files at tag `v2.56.1`, GitHub behaviour from GitHub's current documentation, Conventional Commits from the 1.0.0 specification and shell tools from their man pages. No lab-proof file is a candidate. The packet from main's builder exits 0 with no literal or link gap and no waiver. Every guidance premise was replayed against a captured quote with `validate_positive_evidence` before seeding.

The author omission census covers every line of the final page: frontmatter, banner, prose, tables, diagrams, quiz summaries and answers, commands, success criteria, sources and the next-module link. Every non-blank line outside headings, table header rows, fences and disclosure labels lies inside a claim, and a character-level pass finds no text outside a claim span on those lines. The evidence archive retains the census table.

The round plan has 14 batches of at most 12 claims each, in claim order. Batch 1 also checks the whole-page omission census.
