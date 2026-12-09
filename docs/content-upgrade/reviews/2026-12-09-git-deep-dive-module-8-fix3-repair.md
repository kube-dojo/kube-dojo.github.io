# Git Deep Dive 8 fix-3 repair

This repair resolves every finding of the Git Deep Dive 8 source fix round 2 for the English lesson [Efficiency at Scale — Sparse Checkout and LFS](../../../src/content/docs/prerequisites/git-deep-dive/module-8-scale.md). Fix round 2 refused the receipt with `claim_verdict`: 4 unsupported claims and 1 contradicted advice premise, with no omission and no open flip. [Fix round 2 record](2026-12-09-git-deep-dive-module-8-fix-round-2-record.md) · [Fix round 2 verdicts](2026-12-09-git-deep-dive-module-8-fix-round-2-source-verdicts.json)

## Author

Claude Opus 5.5 (`claude-opus-5-5`, Anthropic) authored this repair in dispatch task `turn-kd-38-gdd8fix3` under issue #2278; its commits carry `X-Agent: claude/turn-kd-38-gdd8fix3`. The same model and family prepared the page and authored the parent seed, so the seed's author family stays Anthropic. The fix-round verifier (GPT-6.2 Sol, OpenAI) and the editorial reviewer (Gemini 4 Neon High, Google) are outside that family.

## Inputs

| Input | Value |
| --- | --- |
| Parent page | blob `03c33556aa5ca854444af89e4b8c292ff67d254a`, SHA-256 `fbd31d91aad462d634f13ff291fa6e882613a96af79689d61810b411524460cb`, 669 lines |
| Parent seed | SHA-256 `e985997918a5850087a6fed28358935ea9ccb92aeb03decd28481041851e4734`, 205 claims, 16 guidance |
| Prior verdict set | SHA-256 `d083288dad906a5aef4da34f1479231d07985c3d6c412f14d541c808ca313e82` |
| Parent lab proof | SHA-256 `4a2e344a6131f1b0d161193d884d934dd62883d5438aaf41d50e7bb762d478d8` |

## Method

Each member was first tried as a seed-only fix, with the page unchanged: a captured upstream source or a main-push lab record that states the sentence. The page changed only where no source supports the sentence as written. Every page edit replaces one line in place, so the page keeps 669 lines and the lab proof keeps its blocks and statement counts. Each class was censused over the whole page and seed. Every sentence of every claim the repair reopens was checked against its own candidates, and no advice premise cites the lesson.

Every changed Git statement and stated output was tested in scratch repositories with Git 2.53.0, with global and system configuration ignored:

- In a blobless clone made over a `file://` URL, `git diff HEAD~1 HEAD` on a path whose older blob was missing exited 128 with `could not fetch <object> from promisor remote` while the remote directory was moved away, and showed the diff with exit status 0 once it was back.
- In an ordinary clone of a parent with a submodule, `ls -A app-copy/vendor/shared | wc -l` printed `0`; after `git submodule update --init`, `ls` printed `policy.yaml`, and the update printed `Submodule path 'vendor/shared': checked out '<commit>'`.
- In the setup's `seed`, `git gc --quiet && echo 'gc finished'` printed `gc finished`; `count-objects -v` then printed `count: 0` and `packs: 1`, and the commit-graph file existed.

The full exercise runs on the hosted "Lab proofs on kind" job, whose runner has Git 2.56.1 and Git LFS.

## Finding classes and dispositions

| Class (fix round 2) | Members | Disposition |
| --- | --- | --- |
| 1 Failure condition not established | GDD8-055 | Page, line 127. Seed-only was tried: the claim already cites the partial-clone design note, whose requirement is that "the origin remote or other promisor remotes be available for on-demand fetching of missing objects"; no candidate ties that requirement to network access when the clone uses a `file://` URL. The last sentence now states that requirement: "Partial clone requires that remote to be available for that fetch, so a job that needs the missing blob must still be able to reach the remote after the clone." Census: no other sentence states a failure that depends on network access; the exercise introduction (line 352) says only that every repository is local. |
| 2 Lab statement with an empty stream | GDD8-181, GDD8-169 | Page and proof. Seed-only was not possible: a `lab_run` stdout claim needs a quote from the recorded output, and both relied-on statements printed nothing. GDD8-181: Task 4's solution counts the pre-update listing, `ls -A app-copy/vendor/shared \| wc -l`, which prints `0`; its check (line 553) now says so. The success criterion (line 647) is unchanged. GDD8-169: Task 6's solution prints `gc finished` after `git gc --quiet` succeeds; the goal, check and success criterion are unchanged. The proof now expects `0` before the submodule update's `Submodule path` line in block 7 and `gc finished` before `count: 0` in block 9. Census: of the lab-bound claims, GDD8-172 (block 9, statements 1, 3 and 4), GDD8-182 (block 9, statements 3 and 4) and GDD8-191 (block 8, statement 9) rely only on statements that printed text in run 48198123579; GDD8-181 statement 3 printed the update's checkout line. The other statements that printed nothing (for example the setup commands, `cd`, `git clone -q`, `git commit -q` and Task 3's `git status --short`) back no `lab_run` claim; GDD8-162's "`git status --short` prints nothing" cites the Git LFS sources and the `git status` manual. |
| 3 Overgeneralized premise | GDD8-G15, GDD8-G15.P4 | Seed only. P4 drops "only with --objects", which `--objects-edge` contradicts, and states the manuals' own wording: "A commit object contains information about a revision, such as its parents, committer, author, date and the tree object of its top directory; git rev-list HEAD prints the list of commits reachable from the current branch, and git rev-list --objects HEAD also prints the blobs and trees they contain." (glossary `commit object`; the rev-list manual's first and sixth examples). Census: no other premise added in fix 2 or fix 3 states an exclusive condition; the remaining "all" and "only" wordings in premises restate the manuals (for example the migrate manual's "only local refs will be updated") and were supported in fix round 2. |

Cuts and their effect on the stated outcomes: line 127 loses "A job that must run without network access after the clone would fail at that point." The answer still teaches that a blobless clone depends on its remote for blobs it lacks, now in the partial-clone note's own terms. No other text was cut; Tasks 4 and 6 keep their goals, checks and success criteria.

## Lab evidence

The page changed, so main-push run 48198123579 no longer binds these bytes, and a page repair cannot bind a run on `main`. This repair PR's seed therefore cites external candidates for GDD8-169, 172, 181, 182 and 191, as the fix-2 repair seed did. `lab_proof.py check` binds the proof (SHA-256 `555aa7b09172f74bfd7e98a76d3e6ce98740b15397cfe721d281b13d9452f6ad`) to the new page digest; blocks 7 and 9 changed. After this PR lands, the next main-push "Lab proofs on kind" run tests the landed page and proof, and the fix round 3 seed binds its records as `lab_run` stdout evidence: GDD8-169 (block 9, statements 1–4), GDD8-172 (block 9, statements 1, 3 and 4), GDD8-181 (block 7, statements 2–4), GDD8-182 (block 9, statements 3 and 4) and GDD8-191 (block 8, statement 9), with `page_commit` equal to that run's checkout.

## Reseed and packet

`seed` ran with `--parent-seed` (the parent seed above) and main's builder: 205 claims, 16 guidance, 73 sources, seed SHA-256 `534caf29958040313ea88e017fc78f7a9f67511f3bc92d9a5dc8540bf1d2059b`. Main's `packet` with the prior verdict set exited 0 with no coverage gap (scratch packet SHA-256 `9c6145b540c9f5f79e5306c4c8d3a88a20695d5823a18566b0454c394a39e4c1`). It carries 166 claims and re-verifies 39: 28 affected, 8 source_changed and 3 touched (GDD8-055, GDD8-G15 and GDD8-171). The prior set records `coverage_complete: true` (fix round 2 reported no omission), so `lineage()` sets `census_scope` to `changed`. Changed context ranges: lines 92–143, 510–556 and 592–621. GDD8-186 is source_changed because the next lesson's page blob changed on `main`; its title did not.

Fix round 3 batch plan: 4 batches of at most 12 claims in seed order (12, 12, 12 and 3); batch 1 holds the census of the changed ranges. GDD8-055 is in batch 2, GDD8-G15, 167–172 and 191 in batch 3, GDD8-181, 182 and 186 in batch 4. The round's seed rebinds the five lab claims to the next main-push run.

## Editorial

One Gemini 4 Neon High editorial call (Google, native AGY, task `turn-kd-38-gdd8fix3-ed1`) judged the final page bytes and approved them: D1–D8 37/40 and L1–L5 23/25, every dimension at least 4, all 16 guidance claims approved, no MATERIAL finding and no NIT. It also ran the exercise in a clean environment (10 of 10 blocks, 84 of 84 statements; block 7 statement 2 printed `0` and block 9 statement 2 printed `gc finished`) and repeated the line 127 scratch test. The guidance record approves the same 16 claim IDs the seed classes as guidance. [Final editorial](2026-12-09-git-deep-dive-module-8-fix3-final-editorial.md) · [Guidance record](2026-12-09-git-deep-dive-module-8-fix3-guidance-editorial.json)
