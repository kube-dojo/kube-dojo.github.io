# Source repair after round 1: prerequisites/zero-to-terminal/module-0.6-git-basics.md

This repair answers the refused first source round of Zero to Terminal 0.6 "Git Basics" ([round record](2026-12-05-zero-to-terminal-module-0.6-round1-source-round.md), [verdicts](2026-12-05-zero-to-terminal-module-0.6-round1-source-verdicts.json)) for #2278. It fixes or dispositions every round-1 negative and omission, censuses each class for siblings, and reseeds with the round-1 seed as parent. The page is **not** source-accepted: its section-3 fix round runs in a later task.

## Binding

- Parent seed SHA-256 `b2d9c1bfad3957af3868dd214a1539e57106529ce65be3679afbbba92378485a` (119 claims, 50 sources), round-1 verdicts SHA-256 `fe68cefa80d85ee98a5b3f3f34730004ded3019ec4bbfec71b80439595bc83ea` (105 SUPPORTED, 14 UNSUPPORTED, 3 omissions).
- Page before: blob `5d982343401343e1131d11ff1def64502feaa19e`, SHA-256 `0a4a814a194b52de1f40126dabfce0fa8cb133193aad846126cb5745d250f1d3`. Page after: blob `be28311245a0d0ca5c705a06bf4907de5cf02758`, SHA-256 `a049d7d31163579bf1902e212f9bd61372fd6ac87cd7d35e4825c57df91b1c68`.
- Lab proof `scripts/labs/proofs/ztt-0.6-git-basics.json`: blob `23f19b28a953a702a1ee48337361558c856e54a3`, SHA-256 `8212da6a651fe8a7c23bd24fe7bd8ee792ecc4f7d4f4c4b56fadcd4b477defd9`.
- New seed SHA-256 `20153a209c86359d5337c59c2556e6fc8934ccf5ed9ae9e625a65f101619556a`: 134 claims, 73 sources (69 external, none redacted), parent `b2d9c1bf`. Author `claude-opus-5-5` (anthropic). It was built after main `334c99bdb` (#4205, the link-coverage check) was combined into the branch, with the pinned scanner `trufflehog 3.99.0`.
- Scratch packet (not committed) SHA-256 `5206c97727051b1a0416587d05c44f04db700ecc07e94b913d80328e5d91040f`, built with `--prior-seed` (the parent) and `--prior-verdicts` (round 1). No verifier was called.

## What changed

| File | Change |
|---|---|
| Page, line 388 (G06-057) | "A plain pull's behavior depends on Git version and configuration." became "In Git 2.56, a plain pull is fast-forward only by default unless configuration such as `pull.rebase` or `pull.ff` chooses another method." The pinned `git-pull.adoc` says `git pull --ff-only` "is the default" and that `pull.rebase`, `pull.squash` or `pull.ff` set another behaviour. The v2.56.0 tag object names commit `a018953688f1b10bddf91bff8747068f5f4746a4`, which the manuals are pinned to. This is the planned page edit. |
| Page, line 476 (G06-082, review F1) | The Common Mistakes cause "Someone initialized a local repository and a hosting service created a separate first commit." became "The two histories started independently." (`merge-options.adoc`: `git merge` "refuses to merge histories that do not share a common ancestor" of "two projects that started their lives independently"). The fix cell gained "To add an existing local project to GitHub, create the new repository without a README, license or `.gitignore` file, as GitHub's import guide advises." (GitHub "Adding locally hosted code": "To avoid errors, do not initialize the new repository with README, license, or gitignore files."), claimed as G06-134. Round 1 of the review of record found that no candidate states the old cause. |
| Lab proof | The page SHA-256 binding moved to the new bytes; no block changed. Block 3 now also expects `[main (root-commit) ` and `] docs: add initial readme\n 1 file changed, 1 insertion(+)`. Block 23 now also expects the file headers and hunk header `--- a/deployment.yaml\n+++ b/deployment.yaml\n@@ -3,4 +3,4 @@` and the changed replica line as `-  replicas: 3\n+  replicas: 2\n`. `lab_proof.py check` binds all 25 blocks. A local `lab_proof.py run` passed every required block; mutating either new expectation failed the run at its block. |
| Seed | 22 parent claims changed candidates (G06-057 and G06-082 also follow the new page text) and 15 claims were added. 60 claims carry their round-1 verdicts. |

## Class census

Classes are named by input family; every member and its disposition is listed. "Candidate" counts and "cited" counts are separate: a cited source is one the round-1 judgment quoted.

### Class A: a raw `Documentation/*.adoc` capture whose `include::` content was not expanded

Census method: the regex `^include::` over the retained text of every external source of the parent seed. 20 of 46 external sources match:

| Source | Characters | `include::` lines | Candidate for |
|---|---:|---:|---:|
| `git-add.adoc` | 16586 | 3 | 14 claims |
| `git-branch.adoc` | 18175 | 3 | 1 claims |
| `git-clone.adoc` | 16868 | 5 | 7 claims |
| `git-commit-tree.adoc` | 2712 | 2 | 2 claims |
| `git-commit.adoc` | 21772 | 6 | 16 claims |
| `git-config.adoc` | 21576 | 1 | 7 claims |
| `git-diff.adoc` | 8474 | 4 | 16 claims |
| `git-fetch.adoc` | 11825 | 6 | 10 claims |
| `git-init.adoc` | 6227 | 4 | 6 claims |
| `git-log.adoc` | 6949 | 10 | 12 claims |
| `git-merge.adoc` | 15143 | 5 | 7 claims |
| `git-pull.adoc` | 7925 | 6 | 6 claims |
| `git-push.adoc` | 32210 | 4 | 11 claims |
| `git-rebase.adoc` | 47364 | 5 | 2 claims |
| `git-restore.adoc` | 7066 | 1 | 2 claims |
| `git-rev-parse.adoc` | 17036 | 1 | 2 claims |
| `git.adoc` | 47005 | 12 | 3 claims |
| `gitglossary.adoc` | 384 | 1 | 11 claims |
| `gitrepository-layout.adoc` | 11890 | 1 | 3 claims |
| `gitrevisions.adoc` | 824 | 1 | 2 claims |

`gitglossary.adoc` and `gitrevisions.adoc` are pure stubs: their only content is the include. The other 18 carry their own option text, and the includes add shared sections (options, formats, configuration).

85 claims have at least one of these files as a candidate. Each row gives the round-1 verdict, the stub candidates, the sources the round-1 judgment cited, and the disposition. Totals: 14 negatives repaired; 39 SUPPORTED claims carried; 26 SUPPORTED claims re-verified this round for another reason with candidates kept; 4 SUPPORTED claims re-verified with a pure stub replaced; 2 SUPPORTED claims re-verified with the cited page added for the link gate. No SUPPORTED judgment quotes an `include::` line; every one of its quotes is captured text, so no carried claim rests on uncaptured content. A SUPPORTED claim's candidates changed only when it re-verifies anyway (page context, lab proof or page self-citation), either to replace a pure stub or to add a page its line links (the link gate below).

| Claim | Line | Round 1 | Stub candidates | Round-1 judgment cited | Disposition |
|---|---:|---|---|---|---|
| G06-005 | 35 | SUPPORTED | git-commit-tree.adoc, git-commit.adoc, gitglossary.adoc | git-commit-tree.adoc, git-commit.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-006 | 35 | UNSUPPORTED | git-commit.adoc, git-fetch.adoc, git-log.adoc, git-push.adoc | git-commit.adoc, git-fetch.adoc, git-log.adoc, git-push.adoc | negative: added Pro Git: What is Git? |
| G06-007 | 55 | UNSUPPORTED | gitglossary.adoc | gitglossary.adoc | negative: added Pro Git: What is Git?, glossary-content.adoc; removed gitglossary.adoc |
| G06-009 | 57 | SUPPORTED | git-add.adoc, git-commit.adoc, gitglossary.adoc | git-add.adoc, git-commit.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-010 | 59 | SUPPORTED | gitrepository-layout.adoc | gitrepository-layout.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-011 | 59 | SUPPORTED | git-commit-tree.adoc, git-commit.adoc, gitglossary.adoc | git-commit-tree.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-012 | 59 | UNSUPPORTED | git-branch.adoc, gitglossary.adoc | git-branch.adoc, gitglossary.adoc | negative: added git-scm.com/docs/gitglossary, glossary-content.adoc; removed gitglossary.adoc |
| G06-013 | 66 | SUPPORTED | git-add.adoc, git-commit.adoc | git-add.adoc, git-commit.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-015 | 78 | SUPPORTED | git.adoc | git.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-016 | 84 | UNSUPPORTED | git-config.adoc | git-config.adoc | negative: added Pro Git: First-Time Git Setup, config/user.adoc |
| G06-017 | 84 | SUPPORTED | git-config.adoc | about-authentication-to-github, repository-roles-for-an-organization | carried; round-1 quotes are captured text, candidates kept |
| G06-018 | 86 | SUPPORTED | git-config.adoc | git-config.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-019 | 96 | SUPPORTED | git-config.adoc | Pro Git: First-Time Git Setup, git-config.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-020 | 96 | SUPPORTED | git-config.adoc | Pro Git: First-Time Git Setup, git-config.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-021 | 104 | SUPPORTED | git-init.adoc, gitrepository-layout.adoc | git-init.adoc, gitrepository-layout.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-022 | 111 | SUPPORTED | git-init.adoc | git-init.adoc, git-status.adoc, lab proof | re-verified (source_changed); round-1 quotes are captured text, candidates kept |
| G06-023 | 117 | SUPPORTED | gitglossary.adoc | git-status.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-024 | 119 | SUPPORTED | gitglossary.adoc | git-status.adoc, gitignore.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-027 | 152 | SUPPORTED | git-add.adoc | git-add.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-028 | 158 | UNSUPPORTED | git-add.adoc, git-commit.adoc | git-add.adoc, git-commit.adoc, git-status.adoc | negative: added Pro Git: Recording Changes, lab proof |
| G06-029 | 182 | UNSUPPORTED | git-commit.adoc | git-commit.adoc, lab proof | negative: added Pro Git: Recording Changes, github.com blob git-commit.adoc, sequencer.c |
| G06-031 | 208 | SUPPORTED | git-commit.adoc | git-commit.adoc, removing-sensitive-data-from-a-repository | carried; round-1 quotes are captured text, candidates kept |
| G06-033 | 225 | SUPPORTED | git-diff.adoc | git-diff.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-034 | 225 | SUPPORTED | git-diff.adoc | git-diff.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-035 | 246 | UNSUPPORTED | git-diff.adoc | diff-generate-patch.adoc | negative: added GNU diffutils: Detailed Unified Format, POSIX diff, lab proof |
| G06-039 | 267 | SUPPORTED | git-add.adoc, git-diff.adoc | git-add.adoc, git-diff.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-040 | 267 | SUPPORTED | git-diff.adoc | git-diff.adoc | re-verified (source_changed); round-1 quotes are captured text, candidates kept |
| G06-041 | 295 | SUPPORTED | git-restore.adoc | git-restore.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-043 | 299 | UNSUPPORTED | git-log.adoc | git-log.adoc | negative: added pretty-formats.adoc, pretty-options.adoc, rev-list-description.adoc |
| G06-044 | 323 | UNSUPPORTED | git-log.adoc, gitglossary.adoc, gitrevisions.adoc | gitglossary.adoc | negative: added glossary-content.adoc, pretty-options.adoc, revisions.adoc; removed gitglossary.adoc, gitrevisions.adoc |
| G06-045 | 325 | SUPPORTED | git-log.adoc | git-scm.com/docs/git-log | carried; round-1 quotes are captured text, candidates kept |
| G06-046 | 338 | SUPPORTED | git-log.adoc | git-log.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-047 | 338 | SUPPORTED | git-log.adoc | git-log.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-048 | 342 | SUPPORTED | git-clone.adoc, git-fetch.adoc, git-push.adoc | git-clone.adoc, git-fetch.adoc, git-push.adoc, git-remote.adoc | re-verified (affected); round-1 quotes are captured text, candidates kept |
| G06-049 | 357 | SUPPORTED | git-clone.adoc | git-clone.adoc, git-remote.adoc | re-verified (affected); round-1 quotes are captured text, candidates kept |
| G06-050 | 364 | SUPPORTED | git-clone.adoc | git-clone.adoc | re-verified (affected); round-1 quotes are captured text, candidates kept |
| G06-051 | 366 | SUPPORTED | git-fetch.adoc, git-pull.adoc, git-push.adoc | git-pull.adoc, git-push.adoc | re-verified (affected); round-1 quotes are captured text, candidates kept |
| G06-052 | 373 | SUPPORTED | git-pull.adoc | git-pull.adoc | re-verified (affected); round-1 quotes are captured text, candidates kept |
| G06-053 | 373 | SUPPORTED | git-fetch.adoc, gitglossary.adoc | git-fetch.adoc, git-scm.com/docs/git-fetch | re-verified (source_changed): pure stub gitglossary.adoc replaced by glossary-content.adoc |
| G06-054 | 384 | SUPPORTED | git-diff.adoc, git-log.adoc, gitrevisions.adoc | git-diff.adoc, git-log.adoc, git-merge-base.adoc | re-verified (source_changed): pure stub gitrevisions.adoc replaced by git-scm.com/docs/git-merge-base, revisions.adoc |
| G06-055 | 384 | SUPPORTED | git-fetch.adoc | git-fetch.adoc, git-status.adoc | re-verified (source_changed): cited page added for the link gate: git-scm.com/docs/git-merge-base |
| G06-056 | 386 | SUPPORTED | git-merge.adoc, git-push.adoc, gitglossary.adoc | git-merge.adoc, git-push.adoc | re-verified (source_changed): pure stub gitglossary.adoc replaced by git-scm.com/docs/gitglossary, glossary-content.adoc |
| G06-057 | 388 | UNSUPPORTED | git-pull.adoc, git-rebase.adoc | git-pull.adoc | negative: added git-scm.com/docs/git-pull, v2.56.0 tag object (GitHub API) |
| G06-058 | 390 | SUPPORTED | git-push.adoc | git-push.adoc | re-verified (source_changed): cited page added for the link gate: git-scm.com/docs/git-push |
| G06-059 | 392 | SUPPORTED | git-push.adoc | deployment, git-push.adoc | re-verified (affected); round-1 quotes are captured text, candidates kept |
| G06-062 | 402 | SUPPORTED | git-commit.adoc | removing-sensitive-data-from-a-repository | carried; round-1 quotes are captured text, candidates kept |
| G06-063 | 402 | SUPPORTED | git-commit.adoc | git-commit.adoc, git-rm.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-067 | 441 | SUPPORTED | git-add.adoc, git-diff.adoc | git-add.adoc, git-diff.adoc, git-status.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-069 | 444 | SUPPORTED | git-add.adoc | git-add.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-070 | 446 | SUPPORTED | git-merge.adoc, git-pull.adoc | git-merge.adoc, git-pull.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-072 | 455 | SUPPORTED | git-add.adoc, git-diff.adoc | git-add.adoc, git-diff.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-073 | 456 | SUPPORTED | git-diff.adoc, git-restore.adoc | git-diff.adoc, git-restore.adoc | re-verified (source_changed); round-1 quotes are captured text, candidates kept |
| G06-074 | 457 | SUPPORTED | git-commit.adoc | git-commit.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-075 | 458 | SUPPORTED | git-fetch.adoc | git-fetch.adoc, git-status.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-076 | 459 | SUPPORTED | git-fetch.adoc, git-push.adoc | GitHub: adding locally hosted code, git-fetch.adoc, git-push.adoc | re-verified (source_changed); round-1 quotes are captured text, candidates kept |
| G06-077 | 461 | SUPPORTED | git-clone.adoc, git-init.adoc | git-clone.adoc, git-init.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-082 | 476 | UNSUPPORTED | git-clone.adoc, git-merge.adoc | git-merge.adoc | negative: added merge-options.adoc |
| G06-083 | 477 | SUPPORTED | git-fetch.adoc, git-push.adoc | git-fetch.adoc, git-push.adoc | re-verified (affected); round-1 quotes are captured text, candidates kept |
| G06-084 | 479 | SUPPORTED | git-add.adoc, git-commit.adoc | git-add.adoc, git-commit.adoc, git-status.adoc | re-verified (affected); round-1 quotes are captured text, candidates kept |
| G06-086 | 488 | SUPPORTED | git-log.adoc | git-scm.com/docs/git-log | carried; round-1 quotes are captured text, candidates kept |
| G06-087 | 488 | SUPPORTED | git-diff.adoc | git-diff.adoc, git-status.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-088 | 495 | SUPPORTED | git-add.adoc, git-commit.adoc | git-add.adoc, git-commit.adoc, git-status.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-089 | 502 | SUPPORTED | git-diff.adoc | git-diff.adoc, removing-sensitive-data-from-a-repository | carried; round-1 quotes are captured text, candidates kept |
| G06-090 | 509 | SUPPORTED | git-config.adoc | Pro Git: First-Time Git Setup, about-authentication-to-github, repository-roles-for-an-organization | carried; round-1 quotes are captured text, candidates kept |
| G06-092 | 523 | UNSUPPORTED | git.adoc, gitrepository-layout.adoc | git.adoc | negative: added setup.c |
| G06-093 | 530 | SUPPORTED | git-add.adoc, git-commit.adoc, git-merge.adoc | git-merge.adoc, git-status.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-094 | 530 | UNSUPPORTED | git-rebase.adoc | git-rebase.adoc | negative: added wt-status.c |
| G06-095 | 554 | SUPPORTED | git-config.adoc, git-init.adoc, git-rev-parse.adoc | bash.html, coreutils.html, git-config.adoc, git-rev-parse.adoc, lab proof | re-verified (source_changed); round-1 quotes are captured text, candidates kept |
| G06-096 | 582 | SUPPORTED | git-init.adoc | git-init.adoc, git-status.adoc, lab proof | re-verified (source_changed); round-1 quotes are captured text, candidates kept |
| G06-097 | 613 | SUPPORTED | git-add.adoc, git-diff.adoc | git-diff.adoc, git-status.adoc, lab proof | re-verified (source_changed); round-1 quotes are captured text, candidates kept |
| G06-098 | 628 | SUPPORTED | git-add.adoc | git-add.adoc, git-status.adoc, lab proof | re-verified (source_changed); round-1 quotes are captured text, candidates kept |
| G06-099 | 668 | SUPPORTED | git-add.adoc, git-commit.adoc, git-diff.adoc | git-commit.adoc, lab proof | re-verified (source_changed); round-1 quotes are captured text, candidates kept |
| G06-100 | 712 | UNSUPPORTED | git-log.adoc | git-log.adoc, lab proof | negative: added pretty-formats.adoc, pretty-options.adoc |
| G06-103 | 807 | SUPPORTED | git-commit.adoc, git-diff.adoc | git-commit.adoc, git-diff.adoc, lab proof | re-verified (source_changed); round-1 quotes are captured text, candidates kept |
| G06-106 | 832 | SUPPORTED | git-clone.adoc, git-init.adoc, gitglossary.adoc | git-clone.adoc, lab proof | re-verified (source_changed): pure stub gitglossary.adoc replaced by glossary-content.adoc |
| G06-107 | 837 | SUPPORTED | git.adoc | git.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-108 | 848 | SUPPORTED | git-clone.adoc, git-push.adoc | git-clone.adoc, git-push.adoc, lab proof | re-verified (source_changed); round-1 quotes are captured text, candidates kept |
| G06-109 | 864 | SUPPORTED | git-push.adoc | git-push.adoc, lab proof | re-verified (source_changed); round-1 quotes are captured text, candidates kept |
| G06-110 | 883 | SUPPORTED | git-diff.adoc, git-fetch.adoc, git-log.adoc | git-fetch.adoc, lab proof | re-verified (source_changed); round-1 quotes are captured text, candidates kept |
| G06-111 | 898 | SUPPORTED | git-merge.adoc, git-pull.adoc | git-merge.adoc, git-pull.adoc, lab proof | re-verified (source_changed); round-1 quotes are captured text, candidates kept |
| G06-112 | 908 | SUPPORTED | git-log.adoc, git-merge.adoc, git-push.adoc | git-merge.adoc, lab proof | re-verified (source_changed); round-1 quotes are captured text, candidates kept |
| G06-113 | 919 | SUPPORTED | git-diff.adoc | git-diff.adoc, lab proof | re-verified (source_changed); round-1 quotes are captured text, candidates kept |
| G06-114 | 958 | SUPPORTED | git-log.adoc | git-status.adoc, lab proof | re-verified (source_changed); round-1 quotes are captured text, candidates kept |
| G06-115 | 967 | SUPPORTED | git-fetch.adoc, git-merge.adoc, git-pull.adoc | git-fetch.adoc, git-merge.adoc, git-pull.adoc | carried; round-1 quotes are captured text, candidates kept |
| G06-116 | 982 | SUPPORTED | git-rev-parse.adoc | bash.html, git-rev-parse.adoc, lab proof | re-verified (source_changed); round-1 quotes are captured text, candidates kept |

Six negatives belong to class A proper (the verifier named an uncaptured include as the gap): G06-007, G06-012, G06-016, G06-043, G06-044 and G06-100. Their repairs add the included files at the pinned commit (`glossary-content.adoc`, `config/user.adoc`, `rev-list-description.adoc`, `pretty-options.adoc`, `pretty-formats.adoc`, `revisions.adoc`) and, where a page link names it, the rendered git-scm.com page. The new sources were censused the same way: only `merge-options.adoc` has an include (`signoff-option.adoc`), and the claim that cites it (G06-082) relies on its `--allow-unrelated-histories` text, which is captured.

### Class B: behaviour or output that no candidate states

| Claim | Line | Gap | Added candidate and the statement it makes |
|---|---:|---|---|
| G06-006 | 35 | working offline | Pro Git "What is Git?": "there is very little you can't do if you're offline or off VPN … you can commit happily (to your local copy" and history browsing "reads it directly from your local database". |
| G06-028 | 158 | long-format status headings | Pro Git "Recording Changes": "You can tell that it's staged because it's under the "Changes to be committed" heading. If you commit at this point, the version of the file at the time you ran git add is what will be in the subsequent historical snapshot." The lab proof's block 3 expects `Untracked files:` and `Changes to be committed:`. |
| G06-029 | 182 | first-commit output | `sequencer.c` at the pinned commit prints `" (root-commit)"` for an initial commit; Pro Git "Recording Changes" explains the branch, checksum, files changed and line statistics in commit output; lab proof block 3 now expects `[main (root-commit) ` and `1 file changed, 1 insertion(+)`. The github.com page the line links is added for the link gate. |
| G06-035 | 246 | two-file `@@` header; removal before addition | POSIX `diff` unified format: `"@@ -%s +%s @@"` ranges, deleted lines `"-%s"`, added lines `"+%s"`, and "A deleted line shall never be written immediately after an added line." GNU diffutils "Detailed Unified Format": `@@ from-file-line-numbers to-file-line-numbers @@`, space for common lines, `+` added, `-` removed. Lab proof block 23 now expects Git's own headers, hunk header and `-`/`+` order. |
| G06-082 | 476 | cause of unrelated histories | No source states the old cause (a hosting service's separate first commit), so the page now gives the cause `merge-options.adoc` states: `git merge` "refuses to merge histories that do not share a common ancestor" of "two projects that started their lives independently". An earlier head of this PR offered three GitHub pages instead; review F1 showed they only imply the old cause. GitHub's import advice is kept as its own claim, G06-134. |
| G06-092 | 523 | "not a git repository" report | `setup.c` at the pinned commit: `not a git repository (or any of the parent directories): %s`. |
| G06-094 | 530 | status during a rebase | `wt-status.c` at the pinned commit: "You are currently rebasing" with hints such as `(fix conflicts and then run "git rebase --continue")`. |

Sibling check: every round-1 negative is in class A, B or C, and the 105 SUPPORTED judgments each quote captured text that the verifier found sufficient. The census of uncovered statements below found no further behaviour claim without a stating candidate.

**Review F1 census (a candidate that implies the claim instead of stating it).** After F1, every repaired negative and every new claim was checked against the seed text for a sentence that states it:

| Claims | Stating text |
|---|---|
| G06-006 | Pro Git "What is Git?": "you can commit happily (to your local copy" and "it simply reads it directly from your local database". |
| G06-007, G06-012 | `glossary-content.adoc`: the working tree is "The tree of actual checked out files"; a branch's most recent commit "is referred to as the tip of that branch"; `HEAD` is defined as the current branch, a reference to one of the heads except when detached. Pro Git "What is Git?" on the working tree placed on disk. |
| G06-016 | `config/user.adoc`: `user.name` and `user.email` "determine what ends up in the `author` and `committer` fields of commit objects"; Pro Git: "every Git commit uses this information". |
| G06-028 | Pro Git "Recording Changes" on the "Changes to be committed" heading and the version staged by `git add`. |
| G06-029 | `sequencer.c` prints `" (root-commit)"` for an initial commit; Pro Git on branch, checksum and line statistics; `git-commit.adoc`: "Suppress commit summary message". |
| G06-035 | POSIX `diff` and GNU diffutils unified format, and the lab proof's Git output. |
| G06-043, G06-044, G06-100 | `rev-list-description.adoc` ("reverse chronological order by default"), `pretty-options.adoc` (`medium` default; `--oneline`; `--abbrev-commit` "show a prefix that names the object uniquely"), `pretty-formats.adoc` (`medium` and `oneline` layouts), `glossary-content.adoc` (object name, "colloquially called SHA-1"), `revisions.adoc` ("a leading substring that is unique within the repository"). |
| G06-057 | `git-pull.adoc`: `--ff-only` "This is the default"; "set the configuration options `pull.rebase`, `pull.squash`, or `pull.ff`". |
| G06-082 | `merge-options.adoc`, quoted above (page narrowed). |
| G06-092, G06-094 | `setup.c`: `not a git repository (or any of the parent directories)`; `wt-status.c`: "You are currently rebasing" and its `git rebase --continue` hints. |
| G06-120, G06-121, G06-123, G06-126 | Tag object `"tag": "v2.56.0"` for commit `a018953688f1b10bddf91bff8747068f5f4746a4`; `GIT-VERSION-GEN`: `DEF_VER=v2.56.0`; `help.c`: `git version %s`. |
| G06-122, G06-129 | `git-init.adoc`: `--initial-branch=<branch-name>`; `git.adoc`: `--version` "Prints the Git suite version". |
| G06-124 | The page's own diff and POSIX: deleted lines `-`, added lines `+`. |
| G06-125 | `gitignore.adoc`: "An asterisk "`*`" matches anything except a slash" and "specifies intentionally untracked files that Git should ignore"; `git-status.adoc` shows untracked files. |
| G06-127 | `git-log.adoc`: "Shows the commit logs"; `rev-list-description.adoc`: commits "reachable by following the `parent` links". |
| G06-128, G06-132 | `git-push.adoc`: "Usually, `git push` will refuse to update a branch that is not an ancestor of the commit being pushed"; GitHub roles: "Read" to view, "Write" for "contributors who actively push". |
| G06-130 | `git-config.adoc`: `--get <name>` (listed as replaced by `git config get`); `config/user.adoc`. |
| G06-131 | Bash manual: `--noprofile`, `--norc`, and "A command invoked in this separate environment cannot affect the shell's execution environment." |
| G06-133 | `git-merge.adoc`: "Use `git commit` or `git merge --continue` to seal the deal". |
| G06-134 | GitHub "Adding locally hosted code": "To avoid errors, do not initialize the new repository with README, license, or gitignore files." |

No other member relied on an implication.

### Class C: page wording beyond its source

G06-057 (line 388) is the only member. The page now says what the pinned manual says, scoped to Git 2.56; its candidates add the v2.56.0 tag object and the rendered `git-scm.com/docs/git-pull` page that the line links. The rendered page reports "2.55.1 → 2.56.1 no changes" and carries the same default sentence. A search of the page for "pull" (lines 24, 352, 366, 373, 388, 446, 528, 892, 895 and 1006) found no other statement about a version-dependent or default pull.

### Omissions and their sibling classes

| Round-1 omission | Disposition |
|---|---|
| Line 72, "pinned to Git 2.56" | New claim G06-120 with the v2.56.0 tag object (`object.sha` `a018953688f1b10bddf91bff8747068f5f4746a4`, `"tag": "v2.56.0"`), `GIT-VERSION-GEN` (`DEF_VER=v2.56.0`) and the 2.56.0 release notes. |
| Lines 100-102, `git init --initial-branch=main` | New claim G06-122 with `git-init.adoc` (`--initial-branch=<branch-name>`: "Use <branch-name> for the initial branch in the newly created repository"). |
| Line 431, the prediction reveal | New claim G06-125 with `gitignore.adoc` and `git-status.adoc`. |

**Version-pin class** (every statement that names Git 2.56): line 72 (G06-120), line 81 example output `git version 2.56.0` (G06-121: `GIT-VERSION-GEN`, `help.c` prints `git version %s`, `git.adoc` `--version`), line 182 link text "Git 2.56 commit documentation" (G06-123), line 388 (G06-057), line 469 link text "Git 2.56 documentation" (G06-126). The two link-text claims cite the tag object, `GIT-VERSION-GEN` and the linked github.com page.

**Unclaimed command-flag class** (a flag on a fenced command line that no claim text names):

| Lines | Flags | Disposition |
|---|---|---|
| 75 | `--version` | New claim G06-129 (`git.adoc`). |
| 90, 93 | `--get` | New claim G06-130 (`git-config.adoc`, `config/user.adoc`). The pinned `git-config.adoc` lists `--get` among modes "Replaced by `git config get`"; see the owner follow-up below. |
| 101 | `--initial-branch` | New claim G06-122 (omission 2). |
| 234, 277 | `--git` | Patch header output `diff --git a/… b/…`; G06-035's candidate `diff-generate-patch.adoc` documents it. |
| 543 | `--noprofile`, `--norc` | New claim G06-131 (Bash manual: both options, and "A command invoked in this separate environment cannot affect the shell's execution environment."). |
| 564, 992 | `-P` | Lab blocks; G06-095 and G06-117 (Bash and coreutils manuals) and the lab proof. |
| 568, 840 | `--initial-branch`, `--bare` | Lab blocks; G06-095 and G06-106 (`git-init.adoc`, `glossary-content.adoc`) and the lab proof. |
| 569, 570, 987 | `--show-toplevel`, `--absolute-git-dir` | Lab blocks; G06-095 and G06-116 (`git-rev-parse.adoc`) and the lab proof. |
| 573, 574 | `--get` | Lab block; G06-095 (`git-config.adoc`) and the lab proof; same follow-up. |
| 756, 764, 822, 823, 954, 955 | `--short`, `--untracked-files`, `--ignored` | Lab blocks; G06-101, G06-102, G06-105, G06-114 (`git-status.adoc`) and the lab proof. |
| 879, 880, 902, 903, 905 | `--stat`, `--short`, `--branch`, `--graph` | Lab blocks; G06-110 and G06-112 and the lab proof. |
| 953 | `--format`, `--name-only` | Lab block; G06-114 and the lab proof. |
| 990 | `-L` | Lab block; G06-116 (Bash manual) and the lab proof. |

**Unclaimed reveal and quiz-answer class** (every sentence inside a `<details>` block that no claim covers):

| Line | Sentence (shortened) | Disposition |
|---:|---|---|
| 263 | "The image value changed from `nginx:1.14` to `nginx:1.24`." | New claim G06-124 (the page's own diff, POSIX and GNU unified format, and the linked Kubernetes page). |
| 431 | the four-sentence reveal | New claim G06-125 (omission 3). |
| 502 | "`git log` would not help because the risky content is not committed yet." | New claim G06-127 (`git-log.adoc`, `rev-list-description.adoc`). |
| 509 | "For example, GitHub repository roles distinguish read access from permission to push." | New claim G06-132 (GitHub repository roles). |
| 509 | "A successful local commit does not guarantee the remote will accept a push." | New claim G06-128 (`git-push.adoc`, GitHub roles and authentication). |
| 530 | "Inspect the staged resolution and complete the merge with `git commit` …" | New claim G06-133 (`git-merge.adoc`: "Use `git commit` or `git merge --continue` to seal the deal"; `git-commit.adoc`). |
| 111, 208, 263, 488, 502, 516, 523, 530, 554, 597, 734, 759, 787, 794, 807, 815, 837, 892, 898, 919, 926 | framing, advice, hedges and task instructions ("That prediction habit is more valuable …", "In a real review, check …", "A conflict is not guaranteed …", hints and "Paste the entire group …") | No Git fact beyond a neighbouring claim: line 523's history-and-metadata clause is in G06-092, line 892's divergence is the subject of G06-110 and G06-111, and line 597's new-file hint restates G06-028 and G06-097. |

### Link-coverage gate (#4203, on main since 11:19Z)

The packet now refuses a batched claim when a link in its page span names no candidate. The first rebuild on main's builder refused 13 batched claims. Each was fixed by adding the cited page, with no waiver: rendered `git-scm.com/docs/` pages for `gitglossary` (G06-012, G06-056), `git-merge-base` (G06-054, G06-055), `git-pull` (G06-057), `git-push` (G06-058) and `gitignore` (G06-064, G06-065); the github.com pages at the pinned commit for `git-commit.adoc` (G06-029, G06-123) and `object-format-disclaimer.adoc` (G06-126); and the already-captured installation guide (G06-120) and Kubernetes Deployment page (G06-124). Each rendered page reports its last change in a release from 2.43.0 to 2.56.0 and "no changes" through 2.56.1, so it shows the Git 2.56 text.

11 carried claims still have link gaps, which a fix round does not refuse because they are not batched: G06-010 and G06-011 (`gitglossary`), G06-025 (`../module-0.5-editing-files/`), G06-041 and G06-042 (`git-restore`, `git-rm`), G06-066 (`gitignore`), G06-070 (`git-merge.adoc#pre-merge-checks`), G06-078 (Pro Git `history.asc`), G06-079 (`README.md`), G06-080 and G06-081 (`object-format-disclaimer.adoc`). Adding their cited pages would re-open 11 SUPPORTED claims; they are left for the first round in which those claims re-verify.

## Material cuts and outcome effect

Two sentences were replaced. The G06-057 reword drops the unsourced statement that a plain pull depends on the Git version and states the Git 2.56 default and the settings that change it. Outcome 4 (choose when to pull, fetch or pause) keeps its teaching: the paragraph still names `--no-rebase`, `--rebase` and `--ff-only`, and Task 8 still tries `git pull --ff-only` before merging. The G06-082 change cuts the hosting-service example from the Common Mistakes cause. Its practical lesson stays, now as GitHub's own advice in the same row's fix cell, and outcome 3 (a safe local setup) is unaffected.

## Packet result (scratch, no verifier call)

`build_source_receipt packet` on main's builder passed: the literal and link checks found no gap on any batched claim, and no coverage waiver was used. Census scope `page` (round 1 had omissions), changed ranges lines 340-393 and 471-482. 60 claims carried; 74 re-verified in 7 batches (six of 12 and one of 2): 15 added, 9 `affected` by the edited sections (G06-048 to G06-052, G06-059, G06-083 to G06-085, all SUPPORTED in round 1), and 50 `source_changed` (the page self-citations, every claim that cites the lab proof, and the candidate repairs above). A shadow census, rerunning the literal check with the page, the lab proof and sibling pages stripped from every candidate list, found no literal that only our own files contain.

## Evidence after this commit

The lab run, review of record, editorial call and deployed smoke bind the final head; they are recorded in the pull request and the task's evidence archive, not here.

## Owner follow-ups (claude-cto)

- The page teaches `git config --get user.name` (lines 90, 93, 573, 574). The pinned `git-config.adoc` lists `--get` among modes "Replaced by `git config get`". G06-130 claims the walkthrough lines as written; changing the command is a page and lab edit outside this repair.
- The 11 carried link gaps above.
- The nine `affected` claims can flip in the fix round; flips need a second-family adjudication in the same task.
