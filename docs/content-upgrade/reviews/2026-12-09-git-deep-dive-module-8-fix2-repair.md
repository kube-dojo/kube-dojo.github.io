# Git Deep Dive 8 fix-2 repair

This repair resolves every finding of the Git Deep Dive 8 source fix round 1 for the English lesson [Efficiency at Scale — Sparse Checkout and LFS](../../../src/content/docs/prerequisites/git-deep-dive/module-8-scale.md). Fix round 1 refused the receipt with `material_omissions`: 8 unsupported claims, 1 contradicted claim, 1 contradicted advice premise and 2 material omissions. [Fix round 1 record](2026-12-08-git-deep-dive-module-8-fix-round-1-record.md) · [Fix round 1 verdicts](2026-12-08-git-deep-dive-module-8-fix-round-1-source-verdicts.json)

## Author

Claude Opus 5.5 (`claude-opus-5-5`, Anthropic) authored this repair in dispatch task `turn-kd-38-gdd8fix2` under issue #2278; its commits carry `X-Agent: claude/turn-kd-38-gdd8fix2`. The same model and family prepared the page and authored the parent seed, so the seed's author family stays Anthropic. The fix-round verifier (GPT-6.2 Sol, OpenAI) and the editorial reviewer (Gemini 4 Neon High, Google) are outside that family.

## Inputs

| Input | Value |
| --- | --- |
| Parent page | blob `64deb4e0cf2eacbd984d8ac271524af9d47d775e`, SHA-256 `56cb43f79532a84636638543940710765bf9f242843b7305731e700b21f3056a`, 669 lines |
| Parent seed | SHA-256 `2c12864926e6880133371bc0bd71775b0bd76a24d6f213849dc6ff3c6b5d19e2`, 205 claims, 16 guidance |
| Prior verdict set | SHA-256 `46adcdea80d2a5de32fc34585cf840744dfe401d05c7c849f5c00875a2c92083` |
| Parent lab proof | SHA-256 `ba56347b9664d76dae4196d28f49b342ce2b8fec15456ea2c4f01ca0a4ae3089` |

## Method

Each member was first tried as a seed-only fix, with the page unchanged: a captured upstream source or a main-push lab record that states the sentence. The page changed only where no source supports the sentence as written, and then the sentence was narrowed to the manual's own wording. Every page edit replaces one line in place, so the page keeps 669 lines and the lab proof keeps its blocks; only its page digest changed. Each class was censused over the whole page and seed. Every sentence of every claim the repair reopens was checked against its own candidates, and no advice premise cites the lesson.

Every changed Git and Git LFS statement was tested in scratch repositories with Git 2.53.0 and git-lfs 3.7.1, with global and system configuration ignored:

- In a blobless clone with one missing older blob, `git diff HEAD~1 HEAD` showed the change and the missing-object count went from 1 to 0.
- A clone of a repository whose `.gitattributes` sets `filter=lfs` for a pointer file checked out the pointer text when no `lfs` filter was configured, and also when the configured smudge command did not exist. With `filter.lfs.required=true` and a missing smudge command, the clone's checkout failed with exit status 128.
- In a clone whose `feature` branch existed only as `origin/feature`, `git lfs migrate import --everything --include="*.tgz"` left `origin/feature` unchanged and created no local `feature`. After `git branch feature origin/feature`, the same command rewrote `feature` to a pointer, and `origin/feature` stayed unchanged.
- In an ordinary clone of a parent with a submodule, `vendor/shared` was empty, `git status` printed `nothing to commit, working tree clean`, and `git submodule status` printed the recorded commit ID prefixed with `-`; after `git submodule update --init --recursive` the prefix was a space.

One new upstream capture is on the citation allowlist:

| Capture | What it adds |
| --- | --- |
| [git-subtree.sh at v2.56.1](https://raw.githubusercontent.com/git/git/v2.56.1/contrib/subtree/git-subtree.sh) | The `git subtree` implementation in Git's `contrib/subtree` directory at the tag, beside the manual already captured there. Snapshot digest `sha256:444416f46ec74b1c5cfed1df07ce89fe32f17b368950c86780079ded3a3577ae`. |

## Finding classes and dispositions

| Class (fix round 1) | Members | Disposition |
| --- | --- | --- |
| 1 Unseeded learner prompts reported as omissions | omissions at lines 231 and 633 | Seed: the advice claim GDD8-G04 now spans the line 231 prediction prompt and its answer (lines 231–236), and GDD8-176 spans the transfer challenge prompt and its self-check (lines 633–638). Page: line 633 drops "from this module" and "from the Decision Framework", which round 1 found stated only by the page itself (GDD8-175 in the round-1 record); the self-check still names the five weights. The character census leaves no page text outside a claim except headings and table header rows. |
| 2 Fetch condition not established | GDD8-055 | Page, line 127: "If the clone lacks that older version's blob, Git fetches it from the remote before showing the diff." The answer no longer infers which blobs a clone lacks from the checked-out files. Census: no other sentence infers a missing object from what was checked out; the Task 2 counts come from the lab. |
| 3 Git LFS client requirement | GDD8-077 | Page, line 190: "A checkout without one can leave the pointer text in place of the file, or fail if the configuration marks the `lfs` filter as required", the gitattributes manual's no-op passthru and `required` rules. Census: the other pointer sentences (lines 156, 199, 290, 309) state no checkout outcome without a client. |
| 4 Command evidence | GDD8-094, GDD8-189 | Seed only. GDD8-094 adds the `git-subtree.sh` capture. GDD8-189 adds the `git` manual (`-C <path>`: "Run as if git was started in '<path>'"). Census: every claim whose text runs `git -C` now cites the `git` manual; GDD8-146, 153, 157, 167 and 171 also add it. |
| 5 Migration scope for remote-only branches | GDD8-G08 (+I3) | Page, line 304: "make sure every branch to convert exists as a local branch, because `git lfs migrate import --everything` updates only local refs", the migrate manual's "after migration only local refs will be updated even when `--everything` is specified". New premise P4 states that scope. Census: line 192 and quiz 4 tell the learner to force-push the rewritten branches and claim no rewrite of branches that exist only on a remote. |
| 6 Empty submodule directory and clone outputs | GDD8-130, GDD8-181 | GDD8-130, page, line 322: the quiz 2 answer checks `git submodule status`, whose manual prefixes the commit ID with `-` for a submodule that is not initialized, then populates it; "from the parent's top level" is cut. GDD8-181, seed: binds the main-push lab records for Task 4's `ls -A` (exit status 0, no output) and `ls` (`policy.yaml`) after this repair lands. |
| 7 Lab results in `seed` without a lab record | GDD8-169, GDD8-182 | Seed: both bind the main-push lab records of Task 6 (`count-objects` before and after `git gc`, and `commit-graph present`) after this repair lands. |

Cuts and their effect on the stated outcomes: line 127 loses the inference "the clone has not downloaded it"; line 322 loses "from the parent's top level"; line 633 loses the page's own names for the five weights and the framework. Each outcome (lines 20–24) keeps its teaching, practice and assessment; quiz 2 now also teaches how to recognise a submodule that is not initialized.

## Lab evidence

The page changed, so the main-push lab run 48169708977 no longer binds these bytes, and a page repair cannot bind a run on `main`. This repair PR's seed therefore cites external candidates for GDD8-172 and GDD8-191, as the fix-1 repair seed did, and keeps GDD8-169, 181 and 182 on their manuals. After this PR lands, the next main-push "Lab proofs on kind" run tests the landed page and proof, and the fix round 2 seed binds its records as `lab_run` stdout evidence: GDD8-169 (block 9, statements 1–4), GDD8-172 (block 9, statements 1, 3 and 4), GDD8-181 (block 7, statements 2 and 4), GDD8-182 (block 9, statements 3 and 4) and GDD8-191 (block 8, statement 9). The exercise blocks are byte-identical to the parent's; `lab_proof.py check` binds the proof to the new page digest.

## Reseed and packet

`seed` ran with `--parent-seed` (the parent seed above) and main's builder: 205 claims, 16 guidance, 73 sources, seed SHA-256 `d364314fd46b89045d49c027663dc2b7f3c1474aff47adc0e0fc6798b766cf05`. Main's `packet` with the prior verdict set exited 0 with no coverage gap (scratch packet SHA-256 `11ff04d51aa8cccce4ed94f1e367178e82fa2ff47e938fe96e7dda4ee5324dd7`). It carries 119 claims and re-verifies 86: 63 affected, 11 source_changed, 7 touched and 5 prior_disputed. The prior set records `coverage_complete: false` (its two omissions), so the builder's `lineage()` sets `census_scope` to `page`: "census_scope="changed" if verdicts.get("coverage_complete") is True and not full_census and not policy_changed else "page"". Fix round 2 therefore censuses the whole page. Changed context ranges: lines 92–204, 300–349 and 631–641. GDD8-186 is source_changed because the next lesson's page blob changed on `main`; its title did not.

Fix round 2 batch plan: 8 batches of at most 12 claims in seed order; batch 1 holds the whole-page census. The round's seed rebinds the five lab claims, which moves GDD8-169, 181 and 182 from prior_disputed to source_changed without changing the count.

## Editorial

One Gemini 4 Neon High editorial call (Google, native AGY, task `turn-kd-38-gdd8fix2-ed1`) judged the final page bytes and approved them: D1–D8 37/40 and L1–L5 23/25, every dimension at least 4, all 16 guidance claims approved, no MATERIAL finding and two NITs, both declined. It also ran the exercise in a clean environment (10 of 10 blocks, 84 of 84 statements) and repeated the four scratch tests above. The guidance record approves the same 16 claim IDs the seed classes as guidance. [Final editorial](2026-12-09-git-deep-dive-module-8-fix2-final-editorial.md) · [Guidance record](2026-12-09-git-deep-dive-module-8-fix2-guidance-editorial.json)
