# Git Deep Dive 4 fix-1 repair

This repair resolves every negative of the Git Deep Dive 4 source round 1 for the English lesson [The Safety Net — Undo and Recovery](../../../src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md). Round 1 refused the receipt with `material_omissions`: 7 unsupported claims, 6 contradicted claims, 3 negative advice premises and 1 omission, 17 negatives in 9 classes. [Round 1 record](2026-12-08-git-deep-dive-module-4-round1-round-record.md) · [Round 1 verdicts](2026-12-08-git-deep-dive-module-4-round1-source-verdicts.json)

## Author

Claude Opus 5.5 (`claude-opus-5-5`, Anthropic) authored this repair in dispatch task `turn-kd-36-gdd4fix1` under issue #2278; its commits carry `X-Agent: claude/turn-kd-36-gdd4fix1`. The same model and family prepared the page and authored the parent seed, so the seed's author family stays Anthropic. Round 1's verifier (GPT-6.2 Sol, OpenAI) and the editorial reviewer (Gemini 4 Neon High, Google) are both outside that family.

## Inputs

| Input | Value |
| --- | --- |
| Parent page | blob `923e634cf9678a706182509363f2217bd7015012`, SHA-256 `cae5c1d6b036367ce12dcf29f6ca94c2fdb875983be4906960d43540461d5862`, 572 lines |
| Parent seed | SHA-256 `5d6fc08156f6a3f78e83a709f2806acf8f54ecbe26d878462a785ba16ac41b47`, 111 claims, 20 guidance |
| Prior verdict set | SHA-256 `9550f2fd71b27cc9c1162f9e0da5ff9396aff766b18797a94f86eca0c13a6fd1` |
| Parent lab proof | SHA-256 `87d867823253fbd21d989022a9a162ac63206c9fec840afd221c52ce5fc88f49` |

## Method

The repair fixed each finding class across the whole page and seed, not only the listed members. It preferred, in order, a seed-only fix (a captured upstream source that states the fact), a narrower sentence that states the condition the claim depends on, and a cut. No main-push lab run binds the repaired page bytes, so no claim cites `lab_run` evidence. The first page block (frontmatter and the lines before the first heading) is byte-identical to the parent. No advice premise cites the lesson.

Every changed sentence was tested in scratch repositories with Git 2.53.0 before seeding: 18 checks, each with a counterexample for the precondition the sentence now states. A soft reset with an extra staged edit gives a different tree. A mixed reset after the working tree was edited back shows no change. Reverting a `Revert "X"` commit gives `Reapply "X"`, and a `Revert "Revert "X""` subject stays `Revert`. A cherry-pick onto the original's own parent keeps that parent. With an inherited `GIT_DIR`, the parent setup committed into that other repository, and the repaired setup left it untouched.

Two upstream captures are new, both raw files at the `v2.56.1` tag on the citation allowlist:

| Capture | What it adds |
| --- | --- |
| [git-rev-parse manual](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-rev-parse.adoc) | `--local-env-vars` lists the `GIT_*` variables local to the repository, such as `GIT_DIR` and `GIT_WORK_TREE`. |
| [rev-parse source](https://raw.githubusercontent.com/git/git/v2.56.1/builtin/rev-parse.c) | It prints one variable name per line, which the setup's `read` loop relies on. |

## Finding classes and dispositions

| Class (round 1) | Members | Disposition |
| --- | --- | --- |
| Unstated index or working-tree precondition | GDD4-014, 016, 017 | Page. Line 57 says the soft reset leaves the index unchanged and that, with nothing staged before the reset, the removed commit's changes show as staged. The prediction at line 66 now states that nothing is staged and that the last commit changed files; its answer (71) derives the same tree from that. Line 75 states that the per-file mixed-reset outcomes assume the working tree still holds the removed commit's versions. GDD4-014 also cites the status manual for "show as staged". Class census: the Quiz 1 answer and the Transfer answer describe the index and working tree without depending on an unstated earlier state, and the Task 1 outputs come from the exercise's own clean history. |
| Overgeneralized Git rule | GDD4-033, 047 | Page. Line 144 states the default subject and the `This reverts commit` body line, and the `Reapply "` case from the sequencer source: an original subject that starts with `Revert "` but not `Revert "Revert "`. The prediction answer at line 153 (GDD4-035) says a reverted revert can give `Reapply "`. Line 207 limits the different parent, and so the different ID, to a branch tip that is not the original's parent, and says cherry-pick records a commit for each commit it applies. Class census: Did You Know item 3 describes reverting a revert, which the sequencer rule covers; Task 5's subject comes from a merge subject; the other universal statements were supported in round 1 and are unchanged. |
| Setup isolation from the inherited Git environment | GDD4-076 | Page, seed and lab proof. The setup first unsets every variable that `git rev-parse --local-env-vars` lists, reading one name per line, and stops with a message if the listing fails. Line 353 says so and names `GIT_DIR` and `GIT_WORK_TREE`. GDD4-076 and the co-edited setup block GDD4-077, which round 1 supported, both add the new captures. The same class exists on Git Deep Dive 3, Git Deep Dive 8 and Zero to Terminal 0.6; this repair does not edit those pages. |
| Missing evidence for a stated step or output | GDD4-050, 085, 090 | Seed only. GDD4-050 adds the sequencer source, whose cherry-pick conflict hint says to mark resolved paths with `git add/rm` and then run `git cherry-pick --continue`, and the add manual. GDD4-085 adds the branch, log, pretty-options, revision-list, reset and `cat` sources for creating the branch at the reflog entry, printing its subject and restoring `hpa.yaml`. GDD4-090 adds `cat` and Bash for printing the working file that `printf` wrote. Class census: every other exercise-output claim already cites a source for each command it states. |
| Lesson framing or exercise setup without outside evidence | GDD4-008, 009.I1 | Page. The paragraph that called the section 1 to 5 commands illustrations and the YAML snippets incomplete practice data is cut; line 31 keeps the reference-release sentence, which the preparation record states. The advice at line 33 no longer depends on the exercise setup (next row). Every section 1 to 5 code block still opens with an `# Illustrative:` comment. |
| Incomplete support for labelled advice | GDD4-009, 052, 055 | GDD4-009 (page): "Try a destructive command such as `git reset --hard`, which can discard uncommitted work, only in a throwaway repository that holds no work you need", with a second premise that a hard reset changes the branch, index and working tree of the repository where it runs. GDD4-052: next two rows. GDD4-055 (seed only): it now cites the revert, reset, rebase and Git overview manuals, with three premises (revert records a reversing commit; reset moves the tip and changes the history; rewriting a shared branch forces others to fix theirs). |
| Log ordering guarantee | GDD4-052.I2 | Page. The advice at line 238 says to apply each commit after the commits it builds on, and lists them with `git log --oneline --topo-order --reverse <target>..<source>`, with no commit shown before its parents. Its premise P3 is now only the range, and a new P5 quotes `--topo-order` and `--reverse`. Class census: the exercise's own `--reverse` listings run on a linear branch and state "oldest first", which round 1 supported. |
| Advice premise with no candidate | GDD4-055.I1 | Seed only, as above. |
| Unseeded quiz result | Omission 1 | Page and seed. Question 4 (line 320) now states a branch with no merge commits and says the branch's last two commits are missing. The question is a new claim, GDD4-112, citing the reset, revisions, log and revision-list manuals. Class census: the other questions and predictions set up a scenario without stating a Git result. |

Premise replay: `source_acceptance.validate_positive_evidence` accepted one captured quote for each of the 64 premises of the 20 guidance claims, with no failure.

## Cuts and the lesson outcomes

| Cut | Outcome effect |
| --- | --- |
| The sentences calling the section 1 to 5 commands illustrations, their names examples and hashes placeholders, and the YAML snippets practice data needing no cluster | None. Each code block still says it is illustrative, the reflog example says its IDs are placeholders, and no outcome taught or assessed the framing. |
| The advice's reference to the exercise's disposable repository | None. The exercise intro and setup still say the files live in a temporary directory. |

All five outcomes keep their teaching and practice: reset modes (section 1, quiz 1, Task 1), reflog recovery (section 2, quiz 4 and 6, Task 2), revert or reset (section 3, quiz 3 and 7, Task 5), restore (section 4, quiz 2, Task 4) and cherry-pick in dependency order (section 5, quiz 5, Task 3).

## Reseed

Main's builder rebuilt the seed from the parent seed with `--parent-seed`; claim IDs are stable and GDD4-112 is new. The repaired page has 579 lines; the census assigns 300 lines to claims and the rest to blank lines (162), disclosure markup (47), blockquote separator lines (2), headings (23), fence delimiters (21), questions (11), exercise instructions (8), frontmatter and rule delimiters (3) and the advice-column header (2), with no uncovered author line. The Module 5 page changed on main after the parent seed, so the next-module claim GDD4-111 cites its current blob.

A scratch `packet` against the prior verdict set with `--full-census` exited 0 with no literal or link gap. It carries 56 claims and re-verifies 56: 18 `source_changed`, 28 `affected`, 8 `touched`, 1 `added` and 1 `guidance_label_changed`. Round 1 reported an omission, so the census scope is the whole page. The builder's fixed plan is five batches of 12, 12, 12, 12 and 8 claims; batch 1 carries the whole-page census.

## Editorial

Gemini 4 Neon High reviewed the repaired page once, read-only on AGY, at the final page, seed and lab proof bytes (task `turn-kd-36-gdd4fix1-ed1`, pinned head `a2582608d0eec3504ae8704d946b8b7a0f9608ab` on a local side branch). The floors are every D at least 4 with a sum of at least 33/40, and every L at least 4 with a sum of at least 21/25. It returned `PASS` with D 36/40 (5, 5, 4, 4, 5, 4, 4, 5) and L 21/25 (4, 4, 5, 4, 4), confirmed each changed line against the Git 2.56.1 sources, raised no material finding and approved all 20 guidance claims. Its two optional nits are not taken; the [final editorial](2026-12-08-git-deep-dive-module-4-fix-1-final-editorial.md) gives the reasons and the verbatim reply. The [guidance editorial record](2026-12-08-git-deep-dive-module-4-fix-1-guidance-editorial.json) lists the 20 approved guidance claim IDs for the final page digest `sha256:bb4f1896257715261c2d331afe429796c5bb1f917fbbf4ca178f20f549ee3cd6`.

## Lab

The lab proof binds the repaired page. Only block 1, the setup, changed: 20 statements now, with two new `verify` checks that no `GIT_DIR`, `GIT_WORK_TREE` or `GIT_INDEX_FILE` survives and that Git's repository is the practice repository. The shared harness ran 72 of 72 statements locally, once in a plain environment and once with `GIT_DIR` exported to an unrelated repository, which stayed untouched. The hosted "Lab proofs on kind" run on the pull request head is recorded on the pull request; the fix round uses `lab_run` evidence only from a successful main-push run of the landed bytes.
