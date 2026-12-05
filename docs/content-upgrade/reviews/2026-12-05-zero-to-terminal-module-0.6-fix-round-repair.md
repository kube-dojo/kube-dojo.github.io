# Fix-round repair: prerequisites/zero-to-terminal/module-0.6-git-basics.md (fix round 2 seed, not accepted)

This repair answers the refused fix round 1 of Zero to Terminal 0.6 "Git Basics" ([round record](2026-12-05-zero-to-terminal-module-0.6-fix-round-record.md), [verdicts](2026-12-05-zero-to-terminal-module-0.6-fix-round-source-verdicts.json)) for #2278. It fixes or dispositions the round's 3 UNSUPPORTED claims and 3 omissions, censuses each class for siblings, and reseeds with the fix-round-1 seed as parent. The page is **not** source-accepted: its fix round 2 runs in a later task.

## Binding

- Parent: seed SHA-256 `20153a209c86359d5337c59c2556e6fc8934ccf5ed9ae9e625a65f101619556a` (134 claims, 73 sources) at page blob `be28311245a0d0ca5c705a06bf4907de5cf02758` (SHA-256 `a049d7d31163579bf1902e212f9bd61372fd6ac87cd7d35e4825c57df91b1c68`). Its complete verdict set is SHA-256 `283ab9b5d8b1de1bef39e22df0f85eab75ee5cffdce13138e2d20d00ed120efc` (131 SUPPORTED, 3 UNSUPPORTED, 3 omissions).
- Page: blob `d9d7b88b1bc2222c38358ce0ae58681a503da363`, SHA-256 `acbc83f0edf03385600a020a46e7713c51b42db0e927eb0205edfd3a2091da33`. Six lines changed (72, 111, 443, 476, 479, 724); the line count is unchanged.
- Lab proof `scripts/labs/proofs/ztt-0.6-git-basics.json`: blob `13e1c711cbfff8cee85f93f1e950fdf1fb7faa66`, SHA-256 `f3f3b051bcc919acf0fde2a75b48358c893f2d70d561cbc97102d3ff9684227c` (was `8212da6a651fe8a7c23bd24fe7bd8ee792ecc4f7d4f4c4b56fadcd4b477defd9`). It binds the new page digest, and block 2 also expects `On branch main` and `nothing to commit (create/copy files and use "git add" to track)`.
- Seed: SHA-256 `3e314258c6650e9cd45bd8003c364def678ad1e714914b7809f4d8dd3eafe011`, 139 claims, 75 sources (71 external), parent `20153a20`.
- Scratch packet, built with main's builder (literal check of #4177, link check of #4205) and `--prior-verdicts` set to the fix-round-1 verdicts: SHA-256 `8af81d54b6968d38ccc94e0274632d65269f7e2cefeffb3ec188dd1c4b0ee9f4`, exit 0, no verifier called.
  - Census scope `page`; changed ranges lines 70-114, 435-447, 471-482 and 722-770. No claim removed or requested; no coverage waiver.
  - 74 carried. 65 re-verified in 6 batches (five of 12, one of 5): 5 `added` (G06-135, G06-136, G06-138, G06-139, G06-141); 15 `affected`, all SUPPORTED, so they are the round's only possible verdict flips (G06-015 to G06-021, G06-121, G06-122, G06-129 and G06-130 in the edited Configure section; G06-067 and G06-069 in the patterns table; G06-083 and G06-085 in Common Mistakes); 41 `source_changed` (the page self-citations G06-001 to G06-004, G06-118 and G06-124; the 31 claims citing the lab proof; G06-055, G06-070, G06-082 and G06-084); 4 `touched` (G06-014 and G06-120 on line 72, G06-068 on line 443, G06-134 on line 476). G06-004 also cites the 0.5 page, which changed on main.
  - Zero `candidate_coverage_gap` on batched claims. The only gaps are 12 link rows on 10 carried claims (G06-010, 011, 025, 041, 042, 066, 078, 079, 080, 081); none is batched. G06-070's gap, named in fix round 1, is closed: the line 443 edit re-opens it, so it now cites the github.com `git-merge.adoc` page its line links.
  - Shadow census (the literal check rerun with the page, the lab proof and sibling pages stripped from every candidate list): 0 literal gaps.

Rebuild the packet from the worktree root with the parent seed from main `df45ac5079dbfb2e77d4eefe7fc1f3d45487f35a`:

```bash
git show df45ac5079dbfb2e77d4eefe7fc1f3d45487f35a:docs/citation-seeds/prerequisites-zero-to-terminal-module-0.6-git-basics.json > "$TMP/parent-seed.json"
python3 -B -m scripts.quality.build_source_receipt packet \
  --seed docs/citation-seeds/prerequisites-zero-to-terminal-module-0.6-git-basics.json \
  --prior-seed "$TMP/parent-seed.json" \
  --prior-verdicts docs/content-upgrade/reviews/2026-12-05-zero-to-terminal-module-0.6-fix-round-source-verdicts.json \
  --output "$TMP/packet.json"
```

## The six items

| Item | Line | Class | Disposition |
|---|---:|---|---|
| G06-022 | 111 | A | Page edits 3 and 5 (review F1, F6) and candidate repair. The claim covers the whole sentence, including the "nothing to commit" hint (the line 111 omission). Added candidate: the pinned `wt-status.c`. The lab proof's block 2 checks both strings on every run. |
| Omission | 111 | A, C | Covered by G06-022. |
| G06-055 | 384 | B | Candidate repair, page unchanged. Added candidate: Pro Git, "Git Branching - Remote Branches" (new capture). |
| G06-084 | 479 | D | Page edit 1. The adjudicated cause was false for any repository that has commits, so no candidate could support it. Added candidate: `wt-status.c`. |
| Omission | 469 | C | New claim G06-135 with Pro Git "What is Git?", `glossary-content.adoc` and the github.com page the line links. |
| Omission | 724 | C | Page edit 2: the clause is removed. |

**Page edit 1 (G06-084, line 479).** Before: "The working directory contains changes, but the staging area is empty when `git commit` runs. \| Run `git status`, stage the intended files with `git add`, inspect again, and retry the commit." After: "The changes are only in the working directory, and `git commit` without other arguments commits only staged changes. \| Run `git status`, stage the intended files with `git add`, and retry the commit." The cause now says what `git-add.adoc` says and also holds for a first commit. "Inspect again" is dropped because the adjudicator found no candidate that asks for it.

**Page edit 2 (omission, line 724).** Before: "Create and test the ignore rules; an exception permits staging that file but does not add or commit it automatically." After: "Create and test the ignore rules." The Task 6 block's claims (G06-101, G06-102) cite the lab proof and re-verify anyway, so the removal re-opens no further claim. The checklist at line 728 still has the learner see the root `audit-trail.log` as untracked.

**Page edit 3 (G06-022, line 111, review F1 and F6).** Before: "In a brand-new repository with no tracked files and no commits, `git status` reports …". After: "In the empty folder you initialized on `main`, with no files and no commits yet, `git status` with default settings and English messages reports …". `wt-status.c` prints the hint only inside `if (s->hints)`, and `status.short` or a non-English locale changes the output; the lab's Task 1 setup pins the defaults (`GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1 LC_ALL=C`), so block 2's expectations show the default output. `wt-status.c` also prints the "nothing to commit (create/copy files …)" hint only when there are no untracked files either; with an untracked file it prints "nothing added to commit but untracked files present". The sentence now names the state the line 106 prompt sets up and lab block 2 checks (`test -z "$(git status --porcelain --untracked-files=all)"`). This edit makes the Configure section (lines 70-114) changed context, so 11 of its other claims re-verify as `affected`; line 72's two claims (G06-014, G06-120) re-verify as `touched` after page edit 5.

**Page edit 4 (line 476, editorial nit ED-N1).** "GitHub's import guide" is now an inline link to the captured GitHub page, as the fix-round-1 editorial suggested. G06-134's text follows the page, and G06-082, on the same line, gains that page as a candidate for the link check.

**Page edit 5 (line 72, review F6 class).** Before: "Your installed version may format output differently." After: "Your installed version, settings or language may change the output you see." The caveat that opens the lesson's command examples now names every cause of different output that review F6 found, so it covers the walkthrough's example output (lines 106-338) as well. The sentence is unclaimed; line 72's two claims (G06-014, G06-120) keep their text.

**Page edit 6 (G06-141, line 443, review F7).** Before: "Shared ignore policy prevents common local noise from appearing for every contributor." After: "A committed `.gitignore` shares its rules through every clone, so matching untracked files stay out of each contributor's normal `git status` output." Ignore rules do not apply to tracked files, so the old cell overclaimed. The edit re-opens the patterns table (lines 435-447): G06-067 and G06-069 re-verify as `affected`, G06-068 as `touched`, and G06-070 gains the github.com `git-merge.adoc` page its line links.

## Stating text for every new or changed claim

Each quote is a literal excerpt of a retained capture. Where a passage spans lines, line breaks are shown as spaces; `/` separates non-adjacent excerpts.

| Claim | Line | Claim text (shortened) | Stating text |
|---|---:|---|---|
| G06-022 | 111 | In the empty folder you initialized on `main`, with no files and no commits yet, `git status` with default settings and English messages reports branch `main`, "No commits yet" and "nothing to commit (create/copy files and use \"git add\" to track)" | `wt-status.c`: `_("On branch ")` / `: _("No commits yet"));` / in the `s->is_initial` branch, under `if (s->hints)`, `_("nothing to commit (create/"` `"copy files and use \"git "` `"add\" to track)\n"`, reached only after the `s->untracked.nr` branch. `git-init.adoc`: `--initial-branch=<branch-name>`. Lab proof block 2, run after the page's setup exports `GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1 LC_ALL=C`: `"On branch main"`, `"No commits yet"`, `"nothing to commit (create/copy files and use \"git add\" to track)"`, and `test -z "$(git status --porcelain --untracked-files=all)"`. |
| G06-096 | 582 | Status should show `main` and "No commits yet." | As G06-022 (`wt-status.c` added; the proof's block 2 checks both). |
| G06-055 | 384 | Ahead and behind counts use your local record of the remote, so fetch before relying on them. | Pro Git "Remote Branches": "It’s important to note that these numbers are only since the last time you fetched from each server. This command does not reach out to the servers, it’s telling you about what it has cached from these servers locally. If you want totally up to date ahead and behind numbers, you’ll need to fetch from all your remotes right before running this." |
| G06-084 | 479 | `git commit` without other arguments commits only staged changes; stage with `git add` and retry | `git-add.adoc`: "When you run `git commit` without any other arguments, it will only commit staged changes." `git-status.adoc`: "the second and third are what you _could_ commit by running `git add` before running `git commit`." `wt-status.c`: `_("no changes added to commit "` `"(use \"git add\" and/or "`. |
| G06-082, G06-134 | 476 | the row's cause; GitHub's import advice, now linked | Unchanged statements (fix-round-1 quotes: `merge-options.adoc`, "projects that started their lives independently"; GitHub: "To avoid errors, do not initialize the new repository with README, license, or gitignore files."). The GitHub page is the link's target. |
| G06-135 | 469 | Object identifiers are part of Git's integrity model. | Pro Git "What is Git?": "Git Has Integrity" / "Everything in Git is checksummed before it is stored and is then referred to by that checksum." `glossary-content.adoc`: "object identifier, object ID, oid:: Synonyms for <<def_object_name,object name>>." / "hash:: In Git's context, synonym for <<def_object_name,object name>>." |
| G06-136 | 323 | The long hexadecimal strings are commit identifiers. | `glossary-content.adoc`: "object name:: The unique identifier of an <<def_object,object>>.  The object name is usually represented by a 40 character hexadecimal string." `pretty-formats.adoc` (the default `medium` format): `commit <hash>`. |
| G06-138 | 138 | untracked because it exists on disk but is not part of the next snapshot | Pro Git "Recording Changes": "Untracked basically means that Git sees a file you didn’t have in the previous snapshot (commit), and which hasn’t yet been staged; Git won’t start including it in your commit snapshots until you explicitly tell it to do so." |
| G06-139 | 164 | under changes to be committed, which means it is staged | Pro Git "Recording Changes": "You can tell that it’s staged because it’s under the “Changes to be committed” heading." |
| G06-070 | 446 | Integration can fail or require a conflict decision. | Unchanged statement and quote (`git-merge.adoc`); the github.com page of the same file is added for the line's "Git's pre-merge checks" link. |
| G06-141 | 443 | A committed `.gitignore` shares its rules through every clone, so matching untracked files stay out of each contributor's normal `git status` output. | `gitignore.adoc`: "Patterns which should be version-controlled and distributed to other repositories via clone (i.e., files that all developers will want to ignore) should go into a `.gitignore` file." / "A `gitignore` file specifies intentionally untracked files that Git should ignore." `git-status.adoc`: "paths in the working tree that are not tracked by Git (and are not ignored by linkgit:gitignore[5])". |

## Class census

### A. Git output wording without a source that states it

Members: every statement that gives Git's output wording.

| Members | Disposition |
|---|---|
| G06-022 (111), G06-096 (582) | `wt-status.c` added; lab proof block 2 checks "On branch main", "No commits yet" and the "nothing to commit" hint. |
| G06-028 (158), G06-029 (182), G06-097 (613), G06-098 (628), G06-099 (668), G06-100 (712), G06-101 (759), G06-102 (767), G06-103 (807), G06-105 (826), G06-109 (864), G06-110 (883), G06-111 (898), G06-114 (958), G06-117 (999) | The lab proof checks each quoted string (`expect_output`, `expect_failures` or `verify`), for example `[main (root-commit) `, `[rejected]` and `fetch first`, `[ahead 1, behind 1]`, `Not possible to fast-forward`, `Practice workspace removed.`. All re-verify because they cite the proof. |
| G06-121 (81), G06-092 (523), G06-094 (530), G06-064 (424) | A pinned source holds the string: `help.c` (`git version %s`), `setup.c`, `wt-status.c`, `git-status.adoc` (`??`, `!!`). Unchanged. |
| G06-138 (138), G06-139 (164) | New claims; Pro Git states both headings' meaning. |
| Illustrative outputs (fenced lines 141-149, 167-173, 199-200) | Unclaimed examples. Each line's text is in the pinned `wt-status.c`: `On branch `, `No commits yet`, `Untracked files`, `to include in what will be committed`, `nothing added to commit but` / `untracked files present (use`, `Changes to be committed`, `to unstage`, `new file:`, `nothing to commit, working tree`. G06-029 covers the commit output at 185-187. |
| Quiz 2 question (493): "Git said nothing was added to commit" | A paraphrase inside a question; `wt-status.c` prints "no changes added to commit". |

**Review F6 class** (Git output that holds only with default settings and English messages, stated without that condition): G06-022 quotes a status hint that `advice.statusHints` turns off, so its sentence now names the condition (page edit 3). The lab's statements run after the Task 1 setup exports `GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1 LC_ALL=C`, which pins default settings and untranslated messages. Every other statement of Git output on the page describes default English output under the lesson's opening caveat, which now names version, settings and language (page edit 5): the read-only walkthrough (line 98) and its descriptions (G06-023, G06-024, G06-028, G06-029, G06-030, G06-138, G06-139 and the fenced examples, lines 106-338), the Common Mistakes message "updates were rejected" (477), and the quiz answers that name Git's messages or hints (G06-092 at 523, G06-093 and G06-094 at 530).

**Review F1 class** (an output claim whose stated condition admits a state in which Git prints something else): G06-022 was the only member and is fixed. The others state a condition that matches what Git checks: G06-096 ("No commits yet" depends only on there being no commit), G06-138 (the new, unignored `namespace.yaml`), G06-139 (after `git add`), G06-030 (its own conditions on untracked-file reporting), G06-125 (the reveal's stated ignore rules) and the lab claims, whose states the proof's `verify` lines pin.

### B. Mechanism or advice about the local record of a remote that no candidate states

Members: every statement about remote-tracking refs, ahead and behind counts, or fetching before acting (page search for `fetch`, `record of the remote`, `remote-tracking`, `ahead`, `behind`).

| Line | Member | Disposition |
|---:|---|---|
| 373 | G06-053 | Carried SUPPORTED; quotes `glossary-content.adoc` (remote-tracking ref) and `git-fetch.adoc`. "First inspect your working state and the remote history" is advice restating G06-075. |
| 384 | G06-055 | Fixed (Pro Git). |
| 390 | "Fetch and inspect both histories before choosing how to combine them." | Advice, not claimed (review F3: `git-push.adoc` states the fetch-first half, not the inspection step). |
| 458, 459 | G06-075 (carried), G06-076 (re-verifies) | SUPPORTED; quotes `git-fetch.adoc` (stores to the local `refs/remotes/origin/` namespace) and `git-push.adoc` (first fetch). |
| 477 | G06-083 | `affected` (flip candidate); its fix-round quote is `git-push.adoc`'s first-fetch sentence. |
| 864, 883, 908 | G06-109, G06-110, G06-112 | Re-verify (proof). G06-110 keeps `git-fetch.adoc`, which states the local `refs/remotes/origin/` copy. |
| 967 | G06-115 | Carried SUPPORTED; quotes `git-fetch.adoc`. |
| 24, 342, 388, 528, 870, 898, 962, 977 | Outcome, framing, question and checklist text | No mechanism claim beyond the members above. |

### C. Uninventoried statements

Method: a character census marked every page character that some claim's text covers and listed each uncovered run of three or more words (scratch tool `char_census.py`, archived). Fix round 1's census had looked only inside `<details>` blocks.

| Kind | Lines | Disposition |
|---|---|---|
| Git behaviour no claim stated | 111, 138, 164, 323, 443, 469 | Claimed (G06-022, G06-138, G06-139, G06-136, G06-141, G06-135). |
| Statement the round reported as omitted | 724 | Removed (page edit 2). |
| Restates a neighbouring claim | 55 (editor writes the folder), 59 (exercise branch `main`; G06-122), 72 caveat (G06-015; page edit 5), 84 (G06-016, G06-017), 86 second clause (lab block 2; G06-095), 158 last sentence (G06-028), 176 (G06-009, G06-011), 190, 196 (G06-030), 225 "Here nothing is staged …" (G06-033 and G06-034 on the same line; review F2), 231, 274 (G06-033, G06-040), 307 (G06-043), 331 (G06-045), 357 (G06-049; G06-134's GitHub guide gives the Quick Setup URL), 390 first two sentences (G06-093), 398 last clause, 475 fix and 481 (G06-061, G06-063), 467 and 468 link sentences (G06-078 and G06-079 cite those sources), 523 second clause (G06-092), 530 last sentence (G06-093 "may"), 892 (G06-110, G06-111) | No new fact. |
| Advice and recommendations | 57, 96, 104, 117, 208, 248, 263, 295, 366, 373, 388, 390 last sentence, 392, 402, 461, 476 second fix sentence, 488, 502, 516, 523, 530, 898, 958 | Not factual claims. |
| Practice rationale (patterns table) | 441 ("You catch accidental edits …"), 442 ("Reviewers can understand and revert one logical change …"), 445 ("Incident review becomes slower …") | Benefits of a working habit, not Git behaviour. The table's Git-behaviour cells are claimed: 443 (G06-141, review F4 and F7), 444 (G06-069), 446 (G06-070). |
| Framing and pedagogy | 19-31, 35, 119, 212, 299, 301, 325, 338, 396, 404, 437, 450, 463, 475/478/480 cause cells (scenarios) | Not factual claims. |
| Instructions, prompts, checklists, summaries and "See …" link sentences | Hands-On Exercise prose (536-999), Pause-and-predict prompts, `<summary>` lines, 1003-1011 | Not factual claims; lab statements are checked by the proof. |

**Review F7 class** (an ignore-rule statement that omits that rules apply only to untracked files): line 443 was the only member and now states the condition (page edit 6). These statements state the condition themselves: G06-060 and G06-061 (398), G06-064 (424), G06-125 (431), G06-085 (480), the 481 row and G06-091 (516). The lab statements G06-101 (759), G06-102 (767), G06-104 (815) and G06-105 (826) concern dummy files the exercise has just created, which are untracked, and the proof's `verify` lines pin that state.

### D. Cause or advice that the candidates do not state

Members: the Common Mistakes cause and fix cells (475-481) and every claimed advice step (G06-067, 072, 075, 076, 083, 088, 089, 109, 133).

| Member | Disposition |
|---|---|
| G06-084 (479) | Fixed (page edit 1). |
| G06-082, G06-134 (476), G06-083 (477), G06-085 (480) | Re-verify; each fix-round quote states its text (`merge-options.adoc` "started their lives independently"; GitHub's import guide; `git-push.adoc` first-fetch; `git-rm.adoc` `--cached` leaves working tree files alone). |
| G06-067, G06-072, G06-075, G06-076, G06-089, G06-109 | SUPPORTED; each quote names the command whose documented behaviour the step uses. |
| G06-088 (495 "Inspect the staged patch and retry the commit"), G06-133 (530 "then verify the result before retrying the push") | The same advice shape as the dropped "inspect again". Both are SUPPORTED with recorded rationales (G06-088: `git status -v` or `git diff --cached` shows the staged patch; G06-133: `git-merge.adoc` and `git-commit.adoc`). Carried, not re-opened: an edit in the Quiz block would make its 13 claims flip candidates. A later re-verification could judge them as G06-084 was. |
| Unclaimed cells 475, 478, 480, 481 | Scenario premises and advice; their facts restate G06-061, G06-062, G06-063, G06-074 and G06-085. |

## Review of record, round 1

`gpt-6.2-sol` (openai, Codex) at `7968c4c975f071a72c016f5396fe9b1701bd56a9`: CHANGES_REQUESTED. It rebuilt the packet byte for byte and confirmed the counts, the coverage result and the lab binding.

| Finding | Disposition |
|---|---|
| F1 (P2), G06-022: the hint also needs no untracked files | Fixed: page edit 3 and the class census above. |
| F2 (P2), G06-137 (line 225) was derived from three documented comparisons, not stated | Fixed: G06-137 removed. The clause stays on the page as a consequence of G06-033 and G06-034 on the same line, as the finding's fix text notes; an edit to line 225 would re-open lines 115-296 and make its 17 carried claims flip candidates. |
| F3 (P2), G06-140 (line 390): no candidate states the inspection step | Fixed: G06-140 removed; the sentence is recorded as advice (class B). |
| F4 (P2), line 443's sharing rationale was unclaimed | Fixed: new claim G06-141 (`gitignore.adoc`); the table's other rationale cells are censused above. |
| F5 (P3), the stating-text table promised captured whitespace | Fixed: the table now says line breaks are shown as spaces. |

Round 2, `gpt-6.2-sol` (openai, Codex) at `a6db8f296aa5b0067a0534b23ee34b75a61f0de7`: CHANGES_REQUESTED. It confirmed F1, F2, F3 and F5 resolved and rebuilt the packet byte for byte.

| Finding | Disposition |
|---|---|
| F6 (P2), G06-022: the hint also depends on settings (`advice.statusHints`, `status.short`) | Fixed: page edits 3 and 5 and the F6 class census above. |
| F7 (P2), G06-141 overclaimed: ignore rules do not hide tracked files | Fixed: page edit 6 and the F7 class census above. |

Round 3, `gemini-4-neon-high` (google, AGY) at `d5d176e2889b58591682bb529725c16f883ab31d`: APPROVED. It confirmed F6 and F7 resolved with no unaddressed sibling, rebuilt the packet byte for byte and found the page, proof and seed digests as recorded. Its two P3 follow-ups concerned this record's prose and are fixed in the record-only commit that adds the editorial record: F8 (page edit 3 now gives the 11 `affected` and 2 `touched` Configure claims) and F9 (the F7 class paragraph sits after the class C table and separates statements that state the condition from lab statements about new untracked files).

The single editorial call ran at the approved head after round 3: `gemini-4-neon-high` returned APPROVE with no findings and confirmed ED-N1 resolved ([record](2026-12-05-zero-to-terminal-module-0.6-editorial-call4.md)).

## Carried residuals

- **`git config --get` (lines 90, 93, 573, 574; lab block 2 `verify`).** Kept. The pinned `git-config.adoc` lists `--get` under DEPRECATED MODES ("Replaced by `git config get [--value=<pattern>] <name>`"), so Git 2.56 still documents and accepts it, and the lab passes. The pinned `Documentation/RelNotes/2.46.0.adoc` says: "The operation mode options (like "--get") the "git config" command uses have been deprecated and replaced with subcommands (like "git config get")." Git before 2.46 has no `git config get`, and lines 72 and 78 tell learners their installed version may differ, so `--get` is the form that runs on both. Owner follow-up: at a later content pass of the Configure section, add that Git 2.46 and later also accept `git config get`. G06-130 re-verifies unchanged (`affected`).
- **10 carried link gaps** (G06-010, 011, 025, 041, 042, 066, 078, 079, 080, 081; G06-070's gap is closed). None re-verifies in fix round 2, so the packet does not refuse them. Fix each when its claim next re-verifies.

## Lab and evidence

- Local: `lab_proof.py check` binds the proof; `lab_proof.py run` passed all 25 blocks (82 statements, 20 required blocks) on Git 2.53.0 with a scratch HOME. A copy with the two new block 2 expectations altered failed block 2 ("the block did not print …"), so both checks are live.
- Hosted "Lab proofs on kind" at the page bytes this record binds: run 47535176635 PASS (page `acbc83f0…`, proof `f3f3b051…`, 25 blocks, 82 of 82 statements).
- The editorial call 4 record binds the same page bytes. The review of record and deployed smoke are recorded on the PR.
- The evidence archive holds the 71 retained captures (pass as `--captures-dir` for the receipt), the proposals, the scratch packet, the census output and the tools.
