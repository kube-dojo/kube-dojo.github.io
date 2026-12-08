# Git Deep Dive 7 fix-2 repair (#2278)

This repair answers the 23 negative judgments of [source fix round 1](2026-12-08-git-deep-dive-module-7-fix-round-1-record.md) (14 unsupported claims, 3 contradicted claims and their negative premises) and every other member of their five classes on the page. Each member was first tried as a seed-only fix, by adding the candidate source that states it. The page changed only where a captured source contradicts the sentence or none can support it as written; those sentences are cut or narrowed to the Git manual's own wording, and no new outcome list was written.

## Author

Claude Opus 5.5 (Anthropic) wrote the page edits, the lab-proof rebinding and the seed in task `turn-kd-38-gdd7fix2` (commits carry `X-Agent: claude/turn-kd-38-gdd7fix2`). The author family is unchanged from the preparation and the fix-1 repair, so the source verifier stays outside it.

## Inputs and outputs

| Item | Before (main `2e4bb7eb`) | After |
| --- | --- | --- |
| Lesson SHA-256 | `b08586cd00651cc00979c840e9617b8aa5dabec87655b260854cde8fd52d48d7` (702 lines) | `45a3a70fa74b2a3b3919f50cb514d2ed7633ab40fee5eb50190af710725ed233` (699 lines, blob `920465fcde537e72d1fcf54147b2245cb0913684`) |
| Seed SHA-256 | `a54cd88c7751ae2e209b68b7ef75ba82cc59ab048e8a6f54dc2c194a27d4a3ff` (161 claims) | `08f8aeea06ab8f7417120e8874c4c393295b74db02647514cb90061d455d2ca7` (159 claims, 16 advice, 68 sources) |
| Lab proof SHA-256 | `36fd58b3afc7b23fb0985598ed9ca4eb1e24aac3bb178fdd6fdcad89a0e13e7d` | `1d5ae01c15170334f11f28d967ef86c4f10e4152b6f0793367f1cb8a75d250ca` |

The seed was built by main's `build_source_receipt seed` with `--parent-seed` set to the fix-round-1 seed (`a54cd88c…`). Two new captures were added at Git tag v2.56.1: `builtin/merge.c` (snapshot `sha256:b6f5b6637b298fab40c0db8c88f736f4855f781428ad35666fcfc6dc0ef03991`) and `Documentation/rev-list-options.adoc` (snapshot `sha256:8414be814954bad98c510c44a5bbf477c07072b185c0c079600fceedf5f5b371`). Every other source reuses its retained fix-round-1 capture.

The lab proof changes only its page digest and block line numbers: no Bash block, statement or check changed (the rebinding script asserts every block SHA-256 and statement count is unchanged).

The `lab_run` claims GDD7-145 and GDD7-146 bound the run at `ad55b210`, which tested the old page bytes, so they cannot bind these bytes. This seed folds their text back into GDD7-136 and GDD7-125. Fix round 2 adds them again, with the new `lab_run` claims below, from the first successful main-push **Lab proofs on kind** run that tests the merged bytes.

## Scratch packet

Main's `build_source_receipt packet` with the fix-round-1 seed as `--prior-seed` and the [fix-round-1 verdicts](2026-12-08-git-deep-dive-module-7-fix-round-1-source-verdicts.json) (`00f3299f…`) as `--prior-verdicts` exited 0 (packet SHA-256 `8d3c037efb26178e8ca57c1cc8e020ec067e0217ad352b6ef8d53aba6412778c`), so the candidate coverage check found no literal or link gap and no waiver is used. Census scope `changed`; changed ranges 186–246, 287–316, 335–378, 420–578 and 611–650; removed IDs GDD7-145 and GDD7-146 (their text is inside GDD7-136 and GDD7-125). It carries 75 judgments and re-verifies 84 claims: 48 `affected`, 14 `source_changed`, 8 `touched`, 10 `guidance_label_changed` (advice labels whose line moved) and 4 `prior_disputed` (GDD7-025, 129, 133 and 137, the adjudicated flips). The builder's plan has 7 batches of at most 12 claims; batch 1 owns the census. Fix round 2 rebuilds the packet after the `lab_run` reseed, so its counts will grow by the added claims.

## Class table

Every member, the census additions and the disposition. "Seed-only" means the page sentence is unchanged and a candidate was added; "page edit" narrows the sentence; "cut" removes it.

| Class | Member | Disposition | Change and effect on the taught outcomes |
| --- | --- | --- | --- |
| 1 Narrowed outcome still incomplete | GDD7-G02, G02.I1 | Seed-only | Added `builtin/merge.c` (`int i, ret = 0, head_subsumed;`, `finish_up_to_date();` then `goto done;`, `return ret;`) and premise P5 ("When git merge reports "Already up to date.", it exits with status 0."). Scratch check: `git merge --ff-only` on a branch that is ahead printed "Already up to date." with status 0 (Git 2.53). |
| | GDD7-G04, G04.I1, G04.I5 | Cut | The `git ls-remote --exit-code` existence check is cut (its pattern also matches `refs/tags/refs/heads/<branch>`, and a branch can reappear after the fetch). The advice now says "Fetch, save the tip of the remote-tracking branch again, inspect …, and bring any commits you lack into your branch. Then retry with that saved tip." Premise P4 is removed, P2 reads "Fetching updates the remote-tracking branches.", and the `git-ls-remote.adoc` candidate is dropped. The existence check stays taught in the common-mistake row (GDD7-G09), which lists the remote's references. |
| | GDD7-G04.I4 | Cut | "If the push is refused again, repeat the loop." is cut: hooks or receive settings can refuse any retry. The recovery steps stay. |
| | GDD7-079 | Page edit | The decision diagram fetches whenever `origin` has the branch (the no-fetch path used `origin/branch` without a fetch), and the `--ff-only` node ends instead of reaching the lease step without a saved tip. The first-push, rebase and lease paths are unchanged. |
| | GDD7-082 | Page edit | The `--ff-only` cell now "refuses when the two histories have diverged" (the wording of line 173, whose premise P1 was supported); it no longer says it refuses whenever no fast-forward is possible, which excluded "Already up to date." |
| | GDD7-085 | Page edit | The `range-diff` row shows its `<base> <old-tip> <new-tip>` operands (the form Section 5 teaches) and says it compares `<base>..<old-tip>` with `<base>..<new-tip>`; "changes nothing" had no source and is cut. |
| | GDD7-080 (census) | Page edit | The `ls-remote` effect "changes nothing locally" had no source; the cell now uses the manual's description, "Prints the remote's references and their commit IDs". The contrast with `git fetch` stays in the next row. |
| 2 Exercise step or result without a run record | GDD7-105, 111, 125, 134, 135, 136 | Seed-only, two steps | Now: command-reference candidates added (`git-push.adoc`, `git-fetch.adoc`, `revisions.adoc` for how `upstream/main` resolves, Pro Git's Remote Branches, `pretty-options.adoc` for `--oneline`, `merge-options.adoc`, `git-rev-parse.adoc`, GitHub's syncing-a-fork page). Fix round 2: `lab_run` stdout and state claims for each stated step or result, bound to the main-push run that tests these bytes. The run at `ad55b210` is not reusable because the page changed. |
| 3 Lesson navigation statements | GDD7-109 | Page edit | The Task 1 hint names the commands instead of "Section 2 shows … Section 3 shows …": "`git log <rev1>..<rev2>` lists the commits reachable from `<rev2>` but not from `<rev1>`. `git merge --ff-only` resolves the merge as a fast-forward when possible." |
| | GDD7-131 | Page edit | "Reuse the sync from Task 1." now lists the sync steps: fetch `upstream`, `git merge --ff-only upstream/main`, check `upstream/main..main` and push `main` to `origin`. |
| | GDD7-115 (census) | Page edit | "Section 6 lists the three settings" now names them: `gpg.format`, `user.signingKey` and `gpg.ssh.allowedSignersFile`, set with `git config` (`git-config.adoc` added). |
| | GDD7-122 (census) | Page edit | "follow the recovery loop from Section 4" is cut; the goal keeps its five steps. Section 4 no longer describes a loop. |
| 4 Option or revision syntax not defined | GDD7-G14, G14.I1 | Seed-only | Added `revisions.adoc` (`<rev>~[<n>]` follows only first parents; `<rev>~` equals `<rev>^`) and premise P6 ("HEAD~1 names the first parent of HEAD, which HEAD^ also names."). The page keeps `HEAD~1`. |
| | GDD7-128 | Seed-only | Added `rev-list-options.adoc` (`-<number>`: "Limit the output to the first _<number>_ commits that would be shown."). |
| 5 Implied reader or review premise | GDD7-G05, G05.I2 | Cut | "A reviewer can then read one change at a time." is cut; no captured source states it. The advice to give each commit one purpose and how to stage it stays. |
| | GDD7-089 | Page edit and seed | Question 1 drops "without changing anything locally". Added `remote.c` (the "Your branch is up to date with" message), `git-fetch.adoc` and Pro Git's Remote Branches (ahead and behind counts are only since the last fetch) for the premise that `git status` can say up to date after the remote moved. |

Class census (`git grep` over page and seed): "changes nothing" (3 rows, all edited), section or task cross-references (4 lines, all edited), `HEAD~` and `-<number>` forms (one each, both seeded), `ls-remote --exit-code` (only line 214, cut), "reviewer" (line 229 cut; lines 359 and 518 are scenario prompts, not reader premises), exercise step and result statements (fix round 2 binds them by run).

Every changed Git statement was run in a scratch repository with Git 2.53 before the first push: `--ff-only` when behind (fast-forward, status 0), ahead ("Already up to date.", status 0) and diverged (refused, status 128); `git ls-remote origin` prints commit IDs and reference names; `git range-diff <base> <old> <new>` compares the two ranges; `git log -1` prints one commit; `HEAD~1` and `HEAD^` name the same commit.

## Editorial

One Gemini 4 Neon High call on AGY (task `turn-kd-38-gdd7fix2-ed1`), pinned to an unpushed side branch at `b9235dccac3fb47a18565a63db17bbc74314af44`, judged the final page bytes `45a3a70f…`: `PASS`, D 36/40 and L 22/25 (every score at least 4), all 16 guidance claims approved, no finding on the lesson. Its one seed-only NIT (GDD7-079 bound to the Section 1 diagram) is fixed in commit `7b2e1c57bc4846c73875e2b0d81d12829c031054`, which changes only the seed; the scratch packet above was rebuilt after that fix. [Editorial](2026-12-08-git-deep-dive-module-7-fix-2-editorial.md) · [Guidance record](2026-12-08-git-deep-dive-module-7-fix-2-guidance-editorial.json)

## Lab

The lab proof binds the page bytes above. The pull request records its **Lab proofs on kind** run on the final head; that run cannot be cited in this file because it tests this file's commit. Pull request runs are ineligible as source evidence, so fix round 2 takes its `lab_run` observations from the main-push run that tests the merged bytes.
