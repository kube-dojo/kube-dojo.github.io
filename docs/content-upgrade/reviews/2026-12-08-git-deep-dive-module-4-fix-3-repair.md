# Git Deep Dive 4 fix-3 repair

This repair resolves both negatives of the Git Deep Dive 4 source fix round 2 for the English lesson [The Safety Net — Undo and Recovery](../../../src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md). Fix round 2 refused the receipt with `claim_verdict`: GDD4-050 contradicted and GDD4-053 unsupported (a flip a blind adjudication decided), in 2 classes, with no omission. [Fix round 2 record](2026-12-08-git-deep-dive-module-4-fix-round-2-record.md) · [Fix round 2 verdicts](2026-12-08-git-deep-dive-module-4-fix-round-2-source-verdicts.json)

## Author

Claude Opus 5.5 (`claude-opus-5-5`, Anthropic) authored this repair in dispatch task `turn-kd-37-gdd4fix3` under issue #2278; its commits carry `X-Agent: claude/turn-kd-37-gdd4fix3`. The same model and family prepared the page and authored the parent seed, so the seed's author family stays Anthropic. The fix-round verifier (GPT-6.2 Sol, OpenAI) and the editorial reviewer (Gemini 4 Neon High, Google) are both outside that family.

## Inputs

| Input | Value |
| --- | --- |
| Parent page | blob `42f845bff2a3b2d3bf0081413bbfd32a71631195`, SHA-256 `a81493848a3a2d62f7597f1ccf5be662f2f9bcfb2439b53537b853ebfeca5c81`, 579 lines |
| Parent seed | SHA-256 `5b45608b31083a773c05d14059f449b6655ac326ec08cc69dbc6bd922fa3ec2c`, 112 claims, 20 guidance |
| Prior verdict set | SHA-256 `984f4a3b2352c93c05f7a1ef3353256e167f50e3c99c64f10c83e2f305fcf2ba` |
| Parent lab proof | SHA-256 `d6a6d3ee6260fa775169dc022bb4e72c9be7928b0b31fddf2d163129798b0300` |

## Method

The repair fixed each finding class across the whole page and seed. It preferred a seed-only fix and otherwise a narrower sentence that states only what a captured source says. Two page lines changed, both in section 5; the first page block is byte-identical to the parent. No claim cites `lab_run` evidence. No advice premise cites the lesson. Before reseeding, every sentence of every claim the repair reopens was checked against its own candidates, not only the sentence the verifier named.

This is the third repair of the conflict sentence, so each clause it keeps is bound to a literal sentence in a captured Git 2.56.1 manual. A script confirmed that each quote below occurs in its capture.

| Clause kept on line 230 | Source | Captured sentence |
| --- | --- | --- |
| cherry-pick stops | cherry-pick manual | "When it is not obvious how to apply a change, the following happens:" |
| the branch stays at the last commit it made | cherry-pick manual | "The current branch and `HEAD` pointer stay at the last commit successfully made." |
| `CHERRY_PICK_HEAD` names the commit being applied | cherry-pick manual | "The `CHERRY_PICK_HEAD` ref is set to point at the commit that introduced the change that is difficult to apply" |
| clean paths are updated | cherry-pick manual | "Paths in which the change applied cleanly are updated both in the index file and in your working tree." |
| for each conflicting path, the index records up to three versions | cherry-pick manual | "For conflicting paths, the index file records up to three versions" |
| where text edits conflict, the working tree file shows the conflicting area between conflict markers | cherry-pick manual; merge manual | "The working tree files will include a description of the conflict bracketed by the usual conflict markers"; "When both sides made changes to the same area, however, Git cannot randomly pick one side over the other, and asks you to resolve it by leaving what both sides did to that area."; "conflict markers for textual conflicts" |
| other unmerged paths, such as binary files and file deletions, can have no markers | add manual | "Unmerged paths without conflict markers (including binary files and file deletions)" |

| Clause kept on line 245 | Source | Captured sentence |
| --- | --- | --- |
| the new commit appears first, then the two earlier commits | rev-list description; revision list options | "The output is given in reverse chronological order by default."; "By default, the commits are shown in reverse chronological order." |
| with its abbreviated ID and the picked commit's title line | pretty-options; pretty-formats; cherry-pick manual | "This is a shorthand for `--pretty=oneline --abbrev-commit` used together."; "<hash> <title-line>"; "append a line that says "(cherry picked from commit ...)" to the original commit message" |
| three commits | log manual | "Limits the number of commits to show to 3." |
| only the named commits are copied | cherry-pick manual | "Given one or more existing commits, apply the change each one introduces, recording a new commit for each." |

The sentences were tested in scratch repositories with Git 2.53.0. A text conflict on one line stopped with status `UU`, index stages 1, 2 and 3 and two marker lines, set `CHERRY_PICK_HEAD`, and `--abort` left a clean tree. A modify/delete conflict on a text file gave `DU` (stages 1 and 3) and a delete/modify conflict `UD` (stages 1 and 2), both with no marker and, for `DU`, a working file without markers. A binary conflict gave `UU` with no marker. A clean pick followed by `git log --oneline -3` printed the new commit first, with an abbreviated ID and the picked commit's subject, then the two earlier `main` commits.

## Finding classes and dispositions

| Class (fix round 2) | Members | Disposition |
| --- | --- | --- |
| Overgeneralized Git rule | GDD4-050 (line 230) | Page. "conflicting paths contain conflict markers" became "For each conflicting path, the index records up to three versions. Where text edits conflict, the working tree file shows the conflicting area between conflict markers; other unmerged paths, such as binary files and file deletions, can have no markers." Limiting the old sentence to text files would not have been enough, because a modify/delete conflict on a text file has no markers. The line now also links the merge and add manuals, and GDD4-050 adds the merge manual as a candidate (it already cited the add manual). Class census: `git grep -n -i -E 'conflict marker\|unmerged'` on the page finds only line 230 for conflict markers and the Question 6 summary at line 334, which uses "unmerged commits" for branch history, not for paths. No other line says what a conflicted or unmerged path contains. |
| Missing evidence for a stated step or output | GDD4-053 (line 245); GDD4-035, 078, 080, 082, 085, 088, 094 and 096 | Page and seed. Line 245 now names what `--oneline` prints: "The new commit appears first, with its abbreviated ID and the picked commit's title line, then the two commits that were already at the top of `main`." GDD4-053 adds the pretty-options, pretty-formats, revision list options and the newly captured Git 2.56.1 `rev-list-description.adoc`, the log manual include that states the default order. Members, each bound only where its judgment rests on what `git log` prints: GDD4-035 (what `git log --oneline` shows at the top after a revert, and that the bad commit stays below) adds log, pretty-options, pretty-formats and rev-list description; GDD4-078 (three `--oneline` subjects, oldest first) adds pretty-options, pretty-formats and rev-list description; GDD4-080 (line 408, "The log still lists the same three subjects." after Task 1 reruns the Setup's `git log --oneline --reverse main..HEAD`) adds log, pretty-options, pretty-formats, revision list options, revisions and rev-list description; GDD4-082 (`git log --oneline` shows only one subject) and GDD4-094 (a subject shown by Task 5's `--oneline` command) add log where missing, pretty-options and pretty-formats; GDD4-088 (Task 3's subjects, two of them "on top of" the base) adds those three and rev-list description; GDD4-085 (`--oneline -1` shows that subject) adds pretty-formats; GDD4-096 (the `--format=%s` subject) adds log and pretty-formats. GDD4-035 is the only member these additions reopen; the others already reopen because they cite this page. Not bound: GDD4-043 states which commits `git log -- <path>` selects and what `--name-status` marks, not an order or line format; the advice GDD4-052 and the code-block claims state commands, not their printed text; GDD4-024, 063, 071 and 073 describe reflog entries and GDD4-086 is a hint, none of them printed `git log` text. The review of record's first round found GDD4-080, which the first census missed because its log sentence follows two `git status` sentences; the census was then rerun over every prose claim that says a command lists, shows or prints something. |

## Reseed

Main's builder rebuilt the seed from the parent seed with `--parent-seed`; the 112 claim IDs are unchanged and no claim is new. The seed now has 55 sources: the new rev-list description capture joins the existing captures. The census assigns 300 of the 579 lines to claims and the rest to blank lines (162), disclosure markup and blockquote separators (49), headings (23), fence delimiters (21), questions (11), exercise instructions (8), frontmatter and rule delimiters (3) and the advice-column header (2), with no uncovered author line. Premise replay with `source_acceptance.validate_positive_evidence` accepted one captured quote for each of the 64 premises of the 20 guidance claims. The new seed SHA-256 is `fcb9b42f717869490dd6cfad7fab8ea0543f471afb17ccb359ae36433b9ee925`.

A scratch `packet` against the prior verdict set exited 0; the builder's coverage check found no literal or link gap and no waiver. It carries 92 judgments and re-verifies 20 claims: 15 `source_changed` and 5 `affected`. The `source_changed` claims are GDD4-035 and 053 (new candidates), GDD4-050 (new candidate and new wording) and twelve claims that cite this page, whose blob changed (GDD4-005, 075, 078, 080, 082, 085, 088, 090, 092, 094, 096 and 098; 078, 080, 082, 085, 088, 094 and 096 also gain candidates). The `affected` claims share section 5 with the changed lines (GDD4-047 to 049, 051 and 052). Fix round 2 reported no omission and the change cannot alter text outside its context, so the census scope is `changed`, lines 205 to 248 (procedure section 3). The builder's plan is two batches in claim order: batch 1 holds GDD4-005, 035, 047 to 053, 075, 078 and 080 and carries the changed-context census; batch 2 holds GDD4-082, 085, 088, 090, 092, 094, 096 and 098.

## Editorial

Gemini 4 Neon High reviewed the repaired page read-only on AGY at the final page and lab proof bytes (task `turn-kd-37-gdd4fix3-ed1`, pinned head `44094b650c8085c3f70642522c714f5d3b5df32b` on a local side branch). The seed changed after that call only in the candidate lists of GDD4-080 and 088 (review round 1); the page, its advice and the guidance premises the editorial judged are unchanged. The floors are every D at least 4 with a sum of at least 33/40, and every L at least 4 with a sum of at least 21/25. It returned `PASS` with D 36/40 (5, 5, 4, 4, 5, 4, 4, 5) and L 21/25 (4, 4, 5, 4, 4), confirmed both changed lines against the Git 2.56.1 cherry-pick, merge, add, rev-list, pretty-options and pretty-formats manuals, raised no finding and approved all 20 guidance claims. The [final editorial](2026-12-08-git-deep-dive-module-4-fix-3-final-editorial.md) holds the verbatim reply. The [guidance editorial record](2026-12-08-git-deep-dive-module-4-fix-3-guidance-editorial.json) lists the 20 approved guidance claim IDs for the final page digest `sha256:2c68ce15869401e9d0f1efc841d511abb498c803aa909149fa47681bdb7b3f14`.

## Lab

The lab proof binds the repaired page (SHA-256 `2c68ce15869401e9d0f1efc841d511abb498c803aa909149fa47681bdb7b3f14`). No exercise statement changed, so only `page_sha256` changed, and the proof SHA-256 is now `8bdfb703dc85c26e300b4a8841c4dc469efa6ae4836f730f99a8709d8b681736`. The shared harness ran it locally: 10 of 10 blocks passed. The hosted "Lab proofs on kind" run on the pull request head is recorded on the pull request; the fix round uses `lab_run` evidence only from a successful main-push run of the landed bytes.
