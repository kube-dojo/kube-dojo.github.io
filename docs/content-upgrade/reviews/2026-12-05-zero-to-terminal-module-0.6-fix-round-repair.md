# Fix-round repair: prerequisites/zero-to-terminal/module-0.6-git-basics.md (fix round 2 seed, not accepted)

This repair answers the refused fix round 1 of Zero to Terminal 0.6 "Git Basics" ([round record](2026-12-05-zero-to-terminal-module-0.6-fix-round-record.md), [verdicts](2026-12-05-zero-to-terminal-module-0.6-fix-round-source-verdicts.json)) for #2278. It fixes or dispositions the round's 3 UNSUPPORTED claims and 3 omissions, censuses each class for siblings, and reseeds with the fix-round-1 seed as parent. The page is **not** source-accepted: its fix round 2 runs in a later task.

## Binding

- Parent: seed SHA-256 `20153a209c86359d5337c59c2556e6fc8934ccf5ed9ae9e625a65f101619556a` (134 claims, 73 sources) at page blob `be28311245a0d0ca5c705a06bf4907de5cf02758` (SHA-256 `a049d7d31163579bf1902e212f9bd61372fd6ac87cd7d35e4825c57df91b1c68`). Its complete verdict set is SHA-256 `283ab9b5d8b1de1bef39e22df0f85eab75ee5cffdce13138e2d20d00ed120efc` (131 SUPPORTED, 3 UNSUPPORTED, 3 omissions).
- Page: blob `047af21c0c82d7e1e4159991d84a03fd831bfb02`, SHA-256 `ccc87fee8487b6c274a571eee811bc33bc86df1ca1907f783bf57d3a2b6a11b5`. Two lines changed (479 and 724); the line count is unchanged.
- Lab proof `scripts/labs/proofs/ztt-0.6-git-basics.json`: blob `87ef9a3cea36f83047769d25fff2e3a36424b04f`, SHA-256 `4159eda93e159871ce6d83abad925ae7cfdd4856bd57c9b392a1713988365479` (was `8212da6a651fe8a7c23bd24fe7bd8ee792ecc4f7d4f4c4b56fadcd4b477defd9`). It binds the new page digest, and block 2 also expects `On branch main` and `nothing to commit (create/copy files and use "git add" to track)`.
- Seed: SHA-256 `d263a5ec3798c572e7764a83f737d524db959954a441e0f8c3bc6a5ff0223b1c`, 140 claims, 74 sources (70 external), parent `20153a20`.
- Scratch packet, built with main's builder (literal check of #4177, link check of #4205) and `--prior-verdicts` set to the fix-round-1 verdicts: SHA-256 `e702627fd2257f7abbb8a36169fb74a20b141208b357d337edbeb83cb7ee3bd0`, exit 0, no verifier called.
  - Census scope `page`; changed ranges lines 471-482 and 722-770. No claim removed or requested; no coverage waiver.
  - 91 carried. 49 re-verified in 5 batches (12, 12, 12, 12, 1): 6 `added` (G06-135 to G06-140), 4 `affected` (G06-082, G06-083, G06-085, G06-134, all SUPPORTED, so they are the round's only possible verdict flips), 39 `source_changed` (the page self-citations G06-001 to G06-004, G06-118 and G06-124; the 31 claims citing the lab proof; G06-055 and G06-084). G06-004 also cites the 0.5 page, which changed on main.
  - Zero `candidate_coverage_gap` on batched claims. The only gaps are 13 link rows on the 11 carried claims named in fix round 1 (G06-010, 011, 025, 041, 042, 066, 070, 078, 079, 080, 081); none is batched.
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
| G06-022 | 111 | A | Candidate repair, page unchanged. The claim now covers the whole sentence, including the "nothing to commit" hint (the line 111 omission). Added candidate: the pinned `wt-status.c`. The lab proof's block 2 now checks both strings on every run. |
| Omission | 111 | A, C | Covered by the extended G06-022. |
| G06-055 | 384 | B | Candidate repair, page unchanged. Added candidate: Pro Git, "Git Branching - Remote Branches" (new capture). |
| G06-084 | 479 | D | Page edit (below). The adjudicated cause was false for any repository that has commits, so no candidate could support it. Added candidate: `wt-status.c`. |
| Omission | 469 | C | New claim G06-135 with Pro Git "What is Git?", `glossary-content.adoc` and the github.com page the line links. |
| Omission | 724 | C | Page edit: the clause is removed (below). |

**Page edit 1 (G06-084, line 479).** Before: "The working directory contains changes, but the staging area is empty when `git commit` runs. \| Run `git status`, stage the intended files with `git add`, inspect again, and retry the commit." After: "The changes are only in the working directory, and `git commit` without other arguments commits only staged changes. \| Run `git status`, stage the intended files with `git add`, and retry the commit." The cause now says what `git-add.adoc` says and also holds for a first commit. "Inspect again" is dropped because the adjudicator found no candidate that asks for it.

**Page edit 2 (omission, line 724).** Before: "Create and test the ignore rules; an exception permits staging that file but does not add or commit it automatically." After: "Create and test the ignore rules." The page changes anyway for G06-084, and the Task 6 block's claims (G06-101, G06-102) cite the lab proof, so they re-verify anyway: the removal re-opens no further claim and carries no verification risk. The checklist at line 728 still has the learner see the root `audit-trail.log` as untracked.

## Stating text for every new or changed claim

Each quote is literal text of a retained capture (whitespace as captured).

| Claim | Line | Claim text (shortened) | Stating text |
|---|---:|---|---|
| G06-022 | 111 | `git status` reports branch `main`, "No commits yet" and "nothing to commit (create/copy files and use \"git add\" to track)" | `wt-status.c`: `_("On branch ")`; `: _("No commits yet"));`; in the `s->is_initial` branch `_("nothing to commit (create/"` `"copy files and use \"git "` `"add\" to track)\n"`. `git-init.adoc`: `--initial-branch=<branch-name>`. Lab proof block 2: `"On branch main"`, `"No commits yet"`, `"nothing to commit (create/copy files and use \"git add\" to track)"`. |
| G06-096 | 582 | Status should show `main` and "No commits yet." | As G06-022 (`wt-status.c` added; the proof's block 2 checks both). |
| G06-055 | 384 | Ahead and behind counts use your local record of the remote, so fetch before relying on them. | Pro Git "Remote Branches": "It’s important to note that these numbers are only since the last time you fetched from each server. This command does not reach out to the servers, it’s telling you about what it has cached from these servers locally. If you want totally up to date ahead and behind numbers, you’ll need to fetch from all your remotes right before running this." |
| G06-084 | 479 | `git commit` without other arguments commits only staged changes; stage with `git add` and retry | `git-add.adoc`: "When you run `git commit` without any other arguments, it will only commit staged changes." `git-status.adoc`: "the second and third are what you _could_ commit by running `git add` before running `git commit`." `wt-status.c`: `_("no changes added to commit "` `"(use \"git add\" and/or "`. |
| G06-135 | 469 | Object identifiers are part of Git's integrity model. | Pro Git "What is Git?": "Git Has Integrity" / "Everything in Git is checksummed before it is stored and is then referred to by that checksum." `glossary-content.adoc`: "object identifier, object ID, oid:: Synonyms for <<def_object_name,object name>>." and "hash:: In Git's context, synonym for <<def_object_name,object name>>." |
| G06-136 | 323 | The long hexadecimal strings are commit identifiers. | `glossary-content.adoc`: "object name:: The unique identifier of an <<def_object,object>>.  The object name is usually represented by a 40 character hexadecimal string." `pretty-formats.adoc` (the default `medium` format): `commit <hash>`. |
| G06-137 | 225 | Here nothing is staged, so it also reflects the edit since the last commit | `git-diff.adoc` EXAMPLES: "<1> Changes in the working tree not yet staged for the next commit." "<2> Changes between the index and your last commit" "<3> Changes in the working tree since your last commit". With nothing staged, <2> is empty and <1> shows the same changes as <3>. |
| G06-138 | 138 | untracked because it exists on disk but is not part of the next snapshot | Pro Git "Recording Changes": "Untracked basically means that Git sees a file you didn’t have in the previous snapshot (commit), and which hasn’t yet been staged; Git won’t start including it in your commit snapshots until you explicitly tell it to do so." |
| G06-139 | 164 | under changes to be committed, which means it is staged | Pro Git "Recording Changes": "You can tell that it’s staged because it’s under the “Changes to be committed” heading." |
| G06-140 | 390 | Fetch and inspect both histories before choosing how to combine them. | `git-push.adoc`: "you would need to first fetch the history from the repository, create a history that contains changes done by both parties, and push the result back." The rendered `git-scm.com/docs/git-push` page is a candidate for the line's link. |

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

### B. Mechanism or advice about the local record of a remote that no candidate states

Members: every statement about remote-tracking refs, ahead and behind counts, or fetching before acting (page search for `fetch`, `record of the remote`, `remote-tracking`, `ahead`, `behind`).

| Line | Member | Disposition |
|---:|---|---|
| 373 | G06-053 | Carried SUPPORTED; quotes `glossary-content.adoc` (remote-tracking ref) and `git-fetch.adoc`. "First inspect your working state and the remote history" is advice restating G06-075. |
| 384 | G06-055 | Fixed (Pro Git). |
| 390 | "Fetch and inspect both histories …" | New claim G06-140 (`git-push.adoc`). |
| 458, 459 | G06-075 (carried), G06-076 (re-verifies) | SUPPORTED; quotes `git-fetch.adoc` (stores to the local `refs/remotes/origin/` namespace) and `git-push.adoc` (first fetch). |
| 477 | G06-083 | `affected` (flip candidate); its fix-round quote is `git-push.adoc`'s first-fetch sentence. |
| 864, 883, 908 | G06-109, G06-110, G06-112 | Re-verify (proof). G06-110 keeps `git-fetch.adoc`, which states the local `refs/remotes/origin/` copy. |
| 967 | G06-115 | Carried SUPPORTED; quotes `git-fetch.adoc`. |
| 24, 342, 388, 528, 870, 898, 962, 977 | Outcome, framing, question and checklist text | No mechanism claim beyond the members above. |

### C. Uninventoried statements

Method: a character census marked every page character that some claim's text covers and listed each uncovered run of three or more words (scratch tool `char_census.py`, archived). Fix round 1's census had looked only inside `<details>` blocks.

| Kind | Lines | Disposition |
|---|---|---|
| Git behaviour no claim stated | 111, 138, 164, 225, 323, 390, 469 | Claimed (G06-022, G06-138, G06-139, G06-137, G06-136, G06-140, G06-135). |
| Statement the round reported as omitted | 724 | Removed (page edit 2). |
| Restates a neighbouring claim | 55 (editor writes the folder), 59 (exercise branch `main`; G06-122), 72 (output may differ; G06-015), 84 (G06-016, G06-017), 86 second clause (lab block 2; G06-095), 158 last sentence (G06-028), 176 (G06-009, G06-011), 190, 196 (G06-030), 231, 274 (G06-033, G06-040), 307 (G06-043), 331 (G06-045), 357 (G06-049; G06-134's GitHub guide gives the Quick Setup URL), 390 first two sentences (G06-093), 398 last clause, 475 fix and 481 (G06-061, G06-063), 467 and 468 link sentences (G06-078 and G06-079 cite those sources), 523 second clause (G06-092), 530 last sentence (G06-093 "may"), 892 (G06-110, G06-111) | No new fact. |
| Advice and recommendations | 57, 96, 104, 117, 208, 248, 263, 295, 366, 373, 388, 392, 402, 461, 476 second fix sentence, 488, 502, 516, 523, 530, 898, 958 | Not factual claims. |
| Framing and pedagogy | 19-31, 35, 119, 212, 299, 301, 325, 338, 396, 404, 437, 441-446 rationale cells, 450, 463, 475/478/480 cause cells (scenarios) | Not factual claims. |
| Instructions, prompts, checklists, summaries and "See …" link sentences | Hands-On Exercise prose (536-999), Pause-and-predict prompts, `<summary>` lines, 1003-1011 | Not factual claims; lab statements are checked by the proof. |

### D. Cause or advice that the candidates do not state

Members: the Common Mistakes cause and fix cells (475-481) and every claimed advice step (G06-067, 072, 075, 076, 083, 088, 089, 109, 133).

| Member | Disposition |
|---|---|
| G06-084 (479) | Fixed (page edit 1). |
| G06-082, G06-134 (476), G06-083 (477), G06-085 (480) | `affected`; each fix-round quote states its text (`merge-options.adoc` "started their lives independently"; GitHub's import guide; `git-push.adoc` first-fetch; `git-rm.adoc` `--cached` leaves working tree files alone). |
| G06-067, G06-072, G06-075, G06-076, G06-089, G06-109 | SUPPORTED; each quote names the command whose documented behaviour the step uses. |
| G06-088 (495 "Inspect the staged patch and retry the commit"), G06-133 (530 "then verify the result before retrying the push") | The same advice shape as the dropped "inspect again". Both are SUPPORTED with recorded rationales (G06-088: `git status -v` or `git diff --cached` shows the staged patch; G06-133: `git-merge.adoc` and `git-commit.adoc`). Carried, not re-opened: an edit in the Quiz block would make its 13 claims flip candidates. A later re-verification could judge them as G06-084 was. |
| Unclaimed cells 475, 478, 480, 481 | Scenario premises and advice; their facts restate G06-061, G06-062, G06-063, G06-074 and G06-085. |

## Carried residuals

- **`git config --get` (lines 90, 93, 573, 574; lab block 2 `verify`).** Kept. The pinned `git-config.adoc` lists `--get` under DEPRECATED MODES ("Replaced by `git config get [--value=<pattern>] <name>`"), so Git 2.56 still documents and accepts it, and the lab passes. The pinned `Documentation/RelNotes/2.46.0.adoc` says: "The operation mode options (like "--get") the "git config" command uses have been deprecated and replaced with subcommands (like "git config get")." Git before 2.46 has no `git config get`, and lines 72 and 78 tell learners their installed version may differ, so `--get` is the form that runs on both. Owner follow-up: at the next content pass of the Configure section, add that Git 2.46 and later also accept `git config get` (that edit re-opens the section's claims). G06-130 stays carried SUPPORTED.
- **11 carried link gaps** (G06-010, 011, 025, 041, 042, 066, 070, 078, 079, 080, 081). None re-verifies in fix round 2, so the packet does not refuse them. Fix each when its claim next re-verifies.

## Lab and evidence

- Local: `lab_proof.py check` binds the proof; `lab_proof.py run` passed all 25 blocks (82 statements, 20 required blocks) on Git 2.53.0 with a scratch HOME. A copy with the two new expectations altered failed block 2 ("the block did not print …"), so both checks are live.
- The hosted run, the editorial call and the review of record are recorded on the PR.
- The evidence archive holds the 70 retained captures (pass as `--captures-dir` for the receipt), the proposals, the scratch packet, the census output and the tools.
