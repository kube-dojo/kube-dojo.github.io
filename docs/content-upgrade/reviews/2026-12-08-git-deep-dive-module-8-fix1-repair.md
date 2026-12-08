# Git Deep Dive 8 fix-1 repair

This repair resolves every negative of the Git Deep Dive 8 source round 1 for the English lesson [Efficiency at Scale — Sparse Checkout and LFS](../../../src/content/docs/prerequisites/git-deep-dive/module-8-scale.md). Round 1 refused the receipt with `claim_verdict`: 21 unsupported claims, 11 contradicted claims and 10 negative advice premises, 42 negatives in 14 classes, with no omission. [Round 1 record](2026-12-08-git-deep-dive-module-8-round1-round-record.md) · [Round 1 verdicts](2026-12-08-git-deep-dive-module-8-round1-source-verdicts.json)

## Author

Claude Opus 5.5 (`claude-opus-5-5`, Anthropic) authored this repair in dispatch task `turn-kd-38-gdd8fix1` under issue #2278; its commits carry `X-Agent: claude/turn-kd-38-gdd8fix1`. The same model and family prepared the page and authored the parent seed, so the seed's author family stays Anthropic. Round 1's verifier (GPT-6.2 Sol, OpenAI) and the editorial reviewer (Gemini 4 Neon High, Google) are both outside that family.

## Inputs

| Input | Value |
| --- | --- |
| Parent page | blob `1973a193fdff46f20af7046d99e58f4752fe5b16`, SHA-256 `9513f2e804ee3d83cd1321fbca6ebd78ade1cdfbeddcacd700641d484b8201dd`, 633 lines |
| Parent seed | SHA-256 `4720c0e8a0d3e3668ef5a58e51ad9a84144ca5a32520434b4e611e9ce62c5111`, 202 claims, 16 guidance |
| Prior verdict set | SHA-256 `854f2fac4e33fc9c2f4babfab49578dd54d4fd2933044523ca9329c33ad3fec8` |
| Parent lab proof | SHA-256 `def8e80299481112db99f7fbc96de7cc86a1a46fdc621694c881014d45ff060f` |

## Method

The repair fixed each finding class across the whole page and seed, not only the listed members. It preferred, in order, a seed-only fix (a captured upstream source that states the fact), a narrower sentence that states only what a captured source says, and a cut. The first page block (frontmatter and the lines before the first heading) is byte-identical to the parent, so the description claim GDD8-002 keeps its text: the exercise now practises every technique the description names (see class 10). No advice premise cites the lesson. Before reseeding, every sentence of every claim the repair reopens was checked against its own candidates, and every flag, environment variable and dotted configuration key a claim states was matched against its candidate texts (no gap).

Every changed Git and Git LFS statement was tested in scratch repositories with Git 2.53.0 and git-lfs 3.7.1. An empty file tracked by Git LFS was stored as an empty blob, and a change between two non-empty versions showed a new `oid` line, plus a `size` line only when the byte count changed. A clone of an LFS repository without an LFS driver checked out the pointer text, and a file added without a `filter=lfs` attribute was stored as a 300-byte blob, while `filter=lfs` in `.git/info/attributes` alone produced a pointer. An ordinary clone left the submodule directory empty; `git submodule init` followed by `git submodule update`, `git submodule update --init` and `git clone --recurse-submodules` each populated it. After the parent recorded an unpushed submodule commit, `push.recurseSubmodules=check` aborted the push; `on-demand` pushed the submodule from a branch and aborted from a detached `HEAD`. `git maintenance run --task=prefetch` wrote `refs/prefetch/` refs for `origin` and none for a remote with `skipFetchAll`. A depth-one clone had no `v1` tag and could not resolve `v1..main`. A blobless sparse clone with the cone set to one directory left exactly the two out-of-cone blobs missing. `git subtree add --prefix=vendor/shared --squash <repo> main` created a squash commit and a merge commit (3 commits with the first one), and a plain clone contained `policy.yaml` with no `.gitmodules`.

One new upstream capture is on the citation allowlist:

| Capture | What it adds |
| --- | --- |
| [Git command list](https://raw.githubusercontent.com/git/git/v2.56.1/command-list.txt) | "All supported commands, builtin or external, must be described in here", and it points to the `git` manual's GIT COMMANDS section; `git subtree` is not in it. Snapshot digest `sha256:daa7a7fa2fb22ab5d48639a6ba8036db8707db8faaeaec21960aab3ea595a436`. |

## Finding classes and dispositions

| Class (round 1) | Members | Disposition |
| --- | --- | --- |
| 1 Overgeneralized Git rule | GDD8-014, 076, 089, G04 (+P2, I2), 120, 128, 132 | Page. Line 28: each archive version "with new content" adds an object (GDD8-014 adds the partial clone notes). Line 190: GDD8-076 now quotes the gitattributes manual (attributes "of interest to all users" belong in `.gitattributes`) and says only that a clone where no attributes file sets `filter=lfs` stores the file as an ordinary blob. Line 209: an ordinary clone does not populate the submodule; `--recurse-submodules` and `git submodule update --init` each populate it, and `--recursive` adds nested submodules. GDD8-G04: every clone and job "that needs its files must populate it, for example with" either command; premise P2 no longer says "unless". Line 263: prefetch runs for each remote "that `remote.<name>.skipFetchAll` does not exclude". Quiz 1: the checkout "requests" blobs only for the cone. Quiz 3: the answer cites `ls-tree` from the top level and adds the manual's note that a merge can write paths outside the cone, for example to show a conflict. Class census: line 34 now starts "By default"; GDD8-056 says later checkouts "request" cone blobs (the discarded b05a attempt's objection); GDD8-055 states the fetch only when the `HEAD~5` blob is not among the checked-out blobs (its other discarded objection); the common-mistake row GDD8-G13 limits the consequence to clones "that have no `filter=lfs` rule for those paths"; the decision framework's premise GDD8-G07.P1 no longer says paths outside the cone are never in the working tree, and P6 no longer says a submodule "needs" `update --init`. GDD8-024 adds the clone manual and the partial clone notes for ".git: all commits and paths". |
| 2 Overgeneralized Git LFS rule | GDD8-077, 084 | Page. Line 190: a clone needs "a Git LFS client, typically the `git-lfs` command-line tool" (the specification's wording); without one, a checkout leaves the pointer text. Line 199: the patch shows a new `oid` line for "a change from one non-empty version to another". Class census: the pointer format sentence (GDD8-063) and the clean-filter sentence (GDD8-067) now say "non-empty", because the specification passes empty files through unchanged; the decision framework row now asks for "a Git LFS client on every clone and runner that needs the content", and premise GDD8-G07.P5 says a Git LFS client restores the content. |
| 3 Universal wording not established | GDD8-036, 101 | Page. Line 94 now quotes the partial clone notes ("Git downloads the complete contents and history of the repository" during clone and fetch) and cuts "Automated jobs often need less". The table row says the submodule is "Not populated" after an ordinary clone instead of naming an empty directory. |
| 4 History rewrite and retained blobs | GDD8-133, 134 | Page. Quiz 4 asks whether a fresh full clone still downloads the earlier versions and how to convert them; the answer starts "Yes" and ends with the migrate manual's force-push step "to take with care" instead of new clones for everyone. Both cite the migrate and clone manuals and the partial clone notes. Class census: the common-mistake row GDD8-G08 now says "check the result" and "tell everyone that the history changed" (new premise P3: the migrate manual's advice to validate before pushing). |
| 5 Maintenance scheduling manual conflict | GDD8-118 | Page. `git maintenance start` "sets up background maintenance with the system scheduler", and the manual's cron example runs `--schedule=hourly`, `--schedule=daily` and `--schedule=weekly` on each repository in `maintenance.repo`. Nothing states the start entry's `--scheduled` wording, which Git refuses. |
| 6 Submodule gitlink workflow | GDD8-091 | Page. The parent records the new commit with `git add` and `git commit` (the gitsubmodules workflow) before the parent-only push refers to a commit no submodule remote has; `check` aborts, and `on-demand` pushes the changed submodules "or aborts if it cannot" (git-push). Class census: the common-mistake row GDD8-G09 names the same sequence; its premises P2 and P3 follow the manual's wording, and it adds gitsubmodules. |
| 7 Command and option evidence missing | GDD8-094, 099 | Seed and page. GDD8-094 adds the Git command list capture. The illustrative `git subtree add` puts `--prefix` and `--squash` before the repository and branch, as the manual's example does. |
| 8 Subtree pull provenance | GDD8-G05 (+I2) | Page. The advice now ends at naming "someone who moves the submodule commit or pulls the subtree"; the upstream-commit check is cut. |
| 9 Advice premises outside captured sources | GDD8-G03 (+I2, I3, I5), G07 (+I5), G12 (+I1, I2) | Page. The artifact registry, pull request display and producing-build sentences are cut from GDD8-G03, which now says to decide LFS file types first "so that converting them later does not require rewriting history" (premise P1, migrate). The decision framework row drops the artifact registry. The access-control row now says to keep files a reader must not see out of every repository that reader can clone. |
| 10 Lesson scope and outcome statements | GDD8-002, 017, 018 | Page. New Task 5 includes `shared` as a subtree with `git subtree add --squash`, clones it and counts the commits, so the exercise practises every technique the unchanged description names. GDD8-017 drops "Each Git feature in this module addresses one of them"; GDD8-018 ("The module teaches you to name the weight first") is cut and leaves the inventory with its text. |
| 11 Learner prompts and headings | GDD8-104, 175, 177 | Page. As in Git Deep Dive 4 and 6, prompts and headings are not seeded: the two prompts are reworded without new facts and leave the inventory, and "Success Criteria" is now a `###` heading. |
| 12 Quiz scenario inputs | GDD8-G15 (+I2) | Page. Quiz 5 states the inputs: the job lists the commits between the previous release tag and the newest commit on `main`, and the tag points far back in history. The answer says a depth-one clone lacks the tagged commit and the other listed commits. |
| 13 Version history and replacement claims | GDD8-032 | Page. Cut "Older guides start with" and the replacement clause; the line quotes only the manual's deprecation entry. |
| 14 Missing evidence for a stated step or output | GDD8-159, 169, 172 | Seed and page. GDD8-159 adds the cat-file manual. GDD8-169 drops the loose-object storage sentence and states the goal only. GDD8-172 needs observed output; the page changed, so the round-1 main-push lab records cannot bind it, and the fix round binds the main-push lab run for the landed page and proof bytes. |

## Cuts and their effect on the outcomes

| Cut | Effect |
| --- | --- |
| "Each Git feature in this module addresses one of them" and "The module teaches you to name the weight first and then choose the tool" (line 30) | None on the outcomes: the weight-to-tool mapping stays, and the advice at line 279 and the Decision Framework still teach naming the weight first. |
| "Older guides start with `git sparse-checkout init`" and the replacement clause (line 77) | None: the deprecation quote stays, and the page teaches `clone --sparse` and `set`. |
| "Automated jobs often need less" (line 94) | None: the next paragraphs teach the two clone shapes for jobs. |
| Artifact registry, pull request display and checksum advice (GDD8-G03, decision framework row) | Outcome 3 (configure LFS, explain what a clone needs) is unchanged; the pointer diff stays taught in the Pause and predict at line 194. The page no longer recommends a registry for rebuildable outputs. |
| Upstream-commit check (GDD8-G05) | Outcome 4 is unchanged; the ownership advice stays. |
| `seed` loose-object storage sentence (GDD8-169) | None: the task still shows the counts before and after `git gc`. |

Added: Task 5 (subtree) and its success criterion, which give outcome 4 (evaluate submodules and subtrees) a hands-on step for each mechanism.

## Seed and packet

The repaired page is blob `64deb4e0cf2eacbd984d8ac271524af9d47d775e`, SHA-256 `56cb43f79532a84636638543940710765bf9f242843b7305731e700b21f3056a`, 669 lines. The reseed with `--parent-seed` gives 204 claims (16 guidance): GDD8-018, 104, 175 and 177 leave with their text, and GDD8-187 to GDD8-192 are the Task 5 claims and its success criterion. Main's builder, given the round-1 verdicts as the prior set, builds the packet with exit 0 and a `changed` census scope over lines 26–293, 300–349, 557–621 and 631–651. It carries 50 claims and re-verifies 154: 6 added, 49 touched, 86 affected, 12 source_changed and 1 prior_disputed. GDD8-007 is source_changed because Module 7 changed on main. Fix round 1 runs 13 batches of at most 12 claims; batch 1 holds the changed-line census. `batch` reports no coverage gap.

## Lab proof

The proof binds the repaired page and adds block 8 (Task 5) with checks that the clone has `policy.yaml` and no `.gitmodules`, that `app-subtree` has 3 commits including one merge, and that the imported blob equals `shared`'s. A local run with Git 2.53.0 passed 10 of 10 blocks and 84 of 84 statements.

## Editorial

Gemini 4 Neon High (Google) approved the final page bytes in one call: D 37/40, L 23/25, all 16 guidance claims approved, its own lab run 10 of 10 blocks and 84 of 84 statements, and three NITs, each declined with its reason in the [final editorial](2026-12-08-git-deep-dive-module-8-fix1-final-editorial.md). The [guidance record](2026-12-08-git-deep-dive-module-8-fix1-guidance-editorial.json) binds page SHA-256 `56cb43f79532a84636638543940710765bf9f242843b7305731e700b21f3056a`.
