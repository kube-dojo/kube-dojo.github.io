# Git Deep Dive 9 fix-2 repair

This repair resolves the Git Deep Dive 9 source fix round 1 negatives for [Hooks, Rerere, and Shared Policy](../../../src/content/docs/prerequisites/git-deep-dive/module-9-hooks-rerere.md). Fix round 1 refused `claim_verdict`: 215 supported, 9 unsupported and 1 contradicted of 225 claims; premises 59 supported, 0 unsupported and 1 contradicted of 60; 0 omissions. [Fix round 1 record](2026-12-09-git-deep-dive-module-9-fix-round-1-record.md) · [Fix round 1 verdicts](2026-12-09-git-deep-dive-module-9-fix-round-1-source-verdicts.json)

## Author

grok-4.7 (xAI) authored this repair in dispatch task `turn-kd-39-gdd9fix2` under issue #2278. The same model prepared the page and authored the parent seed, so the seed's author family stays xAI. The fix-round verifier stays Claude Opus 5.5 (Anthropic). A separate runner dispatches that round. This repair does not run verifier batches.

## Inputs

| Input | Value |
| --- | --- |
| Parent page | blob `5888a461167f369be0a77fb8a1c88c5a6c139b3d`, SHA-256 `ce3ba35cac33735a2ed5c00e7b9716981faab911eaf45a348097f52204861bd3`, 924 lines, 8669 body words |
| Repaired page | blob `a211c66fc21e5688279d3862b3ac1470b2658b63`, SHA-256 `6de51506fed629ada66b97bcb57c7a95eecce0cb5d110ff66baf9e7ce5354946`, 924 lines, 8748 body words, commit `c9fe3ba3e62d4a377980dceac639f9d4fa3ae568` |
| Parent seed | SHA-256 `9406490c3e0c5175666a0bab9029f6362b8c8b9af14b703cf69891d2d2d7410e`, 225 claims, 26 guidance |
| Prior verdict set | SHA-256 `d870ef7f57d1fdc751525186d8fbcf1fccda33a7be017d3d23cb5f4e9f2c0506` |
| Parent lab proof | SHA-256 `b22d1fae545e27dd61b9e68d89d8defe3d1bf39d5a58ef86f53ea1b8407437cb` |
| Rebound lab proof | SHA-256 `8f1ef1e127632c9a27359c3c82f0f176946a9baf541a2a4e00b327ef6e88ccf7` |

## Method

Each member was first tried as a seed-only fix, with the page unchanged: an already captured Git v2.56.1 manual, or the committed exercise as a git-object candidate. No source was recaptured. The page changed only where no source supports the sentence as written, and then the sentence was narrowed. Every page edit replaces text in place, so the page keeps 924 lines and the nine exercise blocks keep their line numbers and digests. Only the proof's `page_sha256` changed. `lab_proof.py check` exits 0 against that proof.

Each class was censused over the whole page and seed. No advice premise cites the lesson as its authority. A scratch run of the token check (`git show ":$file" | grep -F 'LAB_FORBIDDEN_TOKEN'`) reported a match for the small file and for the 204820-byte file, and the cleanup block's removal was followed by an absent directory. That scratch run is not a `lab_run` candidate.

## Finding classes and dispositions

| Class | Members | Disposition |
| --- | --- | --- |
| 1 Learning-outcome introduction | GDD9-004 | Seed only. The lead-in stays on line 20. Its standalone external claim is removed. `lineage()` refuses a removal whose text is still on the page unless another current claim contains that text (`removed claim {cid} is still on the page and no current claim covers it`). Internal claim GDD9-215 covers the same sentence and cites only the page. The five outcome bullets stay, with their own claims. |
| 2 Hook diagnosis conflates dispatch and input | GDD9-009 | Page, line 26. A hook that did not run is diagnosed by file name, hooks directory and the executable bit. Exit status, the working directory Git selected, and, for this lesson's pre-commit, the stage 0 blob, apply when a hook does run. Kind mixed: `githooks`, `revisions` (a missing stage number names a stage 0 entry) and the page. Census: GDD9-G06 (line 237) applied exit status and staged input to a hook that seems not to run; that sentence is narrowed the same way, and its premises stay. GDD9-G07 and checks 1–5 (lines 239–243) already separate the two cases and were not rewritten. |
| 3 Advice premise overstates event frequency | GDD9-G09, GDD9-G09.P1 | Seed only. Line 263 is unchanged. P1 now names the hooks the decision table compares, states that commit-msg is invoked by `git commit` and `git merge`, that reference-transaction can run more than once and is not in the table, that `git commit --no-verify` bypasses pre-commit and commit-msg while prepare-commit-msg is not suppressed, and that `git push --no-verify` bypasses pre-push. The page table is an added candidate, so the claim is mixed; `githooks`, `git-commit` and `git-push` stay. Census: no other premise says every hook runs once per event. |
| 4 Required Git manual missing | GDD9-093, GDD9-103 | Seed only. GDD9-093 adds `Documentation/config/core.adoc` (`core.hooksPath` set to `/dev/null`). GDD9-103 adds `Documentation/git-rev-parse.adoc` (`--show-toplevel`). Census: the other `/dev/null` claims already cite `core.adoc`. The other "work tree root" claims do not state `--show-toplevel`. GDD9-161 already cites `git-rev-parse`. |
| 5 Exercise-specific first-line check | GDD9-142 | Seed only. The claim becomes mixed: the page object carries the committed commit-msg hook's first-line read and the task text. `githooks` and `git-commit` stay for the hook interface and `--no-verify`. |
| 6 Wide-file result is an exercise expectation | GDD9-113, GDD9-119 | Page, lines 486 and 505. The small-token abort and the over-1048576-byte abort stay. A staged token in a file that stays under 1048576 bytes is something to check, not a promised abort. The prior main-push lab run cannot bind these bytes (see Lab evidence), so the wide-file result is not a `lab_run`. Census: GDD9-121 and GDD9-187 already say the wide file stays under the cap and do not state that it aborts. |
| 7 Cleanup ordering | GDD9-181 | Page, line 879. The sentence now matches the block at line 866: remove the temporary directory, then check that it is gone. The candidate is that exercise block on the page. Census: GDD9-175 and GDD9-177 say change directory and then remove; they do not say "after the last check". GDD9-191 is task order. |
| 8 Shared hooks path overstates file dispatch | GDD9-184 | Page, lines 884–886, last sentence. Git runs the hook file whose name is the event it looks up, and only when that file is executable. Census: GDD9-G05 (line 233) used the same "executable files it finds" wording; that sentence is narrowed the same way, and premise P4 now states the githooks placement rule and the git-hook rule that the default hook-name from the hookdir is the file Git runs for that event. |

Cuts and their effect on the stated outcomes: no outcome bullet was removed. Line 26 no longer treats exit status, staged content or repository selection as the diagnosis of a hook that did not run; checks 4 and 5 still teach those for a hook that runs. Line 233 and the self-check no longer say Git runs every executable file in a directory. Line 237 no longer applies all five checks to a hook that seems not to run. Lines 486 and 505 no longer promise that the under-cap wide file aborts. Line 879 no longer says the directory is removed after the last check; it says removal and then the absence check, which is what the block does.

## Lab evidence

The page changed, so main-push run 48208665987 (job 147978972622, artifact 16241480121), which passed at `b778bb04` for the parent page and proof, does not bind these bytes. A pull-request run is not a seed `lab_run`. The exercise fences are byte-identical to the parent's. After this repair lands, the next main-push "Lab proofs on kind" run tests the landed page and proof. The prose no longer states the under-cap wide file as a guaranteed abort, so that run's block 3 output (`check: wide token rejected`) is not a candidate for GDD9-113 or GDD9-119. The proof still expects the solution script's own lines, including block 3's wide-token and large-blob lines and block 9's `check: lab directory removed`.

## Reseed and packet

`seed` ran with `--parent-seed` (SHA-256 `9406490c3e0c5175666a0bab9029f6362b8c8b9af14b703cf69891d2d2d7410e`) and main's builder. The new seed has 225 claims, 26 guidance and 27 sources. Its parent record is that seed digest and page digest `sha256:ce3ba35cac33735a2ed5c00e7b9716981faab911eaf45a348097f52204861bd3`. External snapshot digests are unchanged. No `--full-census` flag was passed.

`packet` with the prior verdict set exited 0. The scratch packet has no literal gap and no unwaived link gap. It carries 125 claims and re-verifies 100: 70 `source_changed`, 25 `affected`, 2 `touched` (GDD9-G05, GDD9-G06), 2 `prior_disputed` (GDD9-131 and GDD9-132, restored by the round-1 adjudication and left unchanged here) and 1 `added` (GDD9-215). Removed: GDD9-004, covered by GDD9-215.

The prior set has `coverage_complete: true`, the guidance policy is unchanged, and `--full-census` was not passed, so `lineage()` sets `census_scope` to `changed`: `census_scope="changed" if verdicts.get("coverage_complete") is True and not full_census and not policy_changed else "page"`. Changed ranges, which are the enclosing blocks of the edited lines, are 18–29, 197–246, 484–548 and 848–900. Batch 1 owns that census.

GDD9-002 is `source_changed` because the Module 8 page blob on this head differs from the blob in the parent seed. GDD9-212 is `source_changed` for the same reason on the Module 10 page. This repair does not edit those pages.

Fix round 2 batch plan, at most 12 claims, seed order of the re-verified set:

| Batch | Claims |
| --- | --- |
| 1 | GDD9-002, GDD9-215, GDD9-005, GDD9-006, GDD9-007, GDD9-008, GDD9-009, GDD9-010, GDD9-024, GDD9-026, GDD9-027, GDD9-029 |
| 2 | GDD9-030, GDD9-031, GDD9-032, GDD9-033, GDD9-034, GDD9-035, GDD9-038, GDD9-048, GDD9-050, GDD9-056, GDD9-057, GDD9-058 |
| 3 | GDD9-059, GDD9-060, GDD9-061, GDD9-062, GDD9-063, GDD9-064, GDD9-065, GDD9-066, GDD9-067, GDD9-068, GDD9-069, GDD9-G05 |
| 4 | GDD9-G06, GDD9-070, GDD9-071, GDD9-072, GDD9-073, GDD9-074, GDD9-G07, GDD9-G09, GDD9-083, GDD9-093, GDD9-096, GDD9-099 |
| 5 | GDD9-101, GDD9-102, GDD9-103, GDD9-104, GDD9-107, GDD9-108, GDD9-110, GDD9-112, GDD9-113, GDD9-114, GDD9-115, GDD9-117 |
| 6 | GDD9-118, GDD9-119, GDD9-121, GDD9-130, GDD9-131, GDD9-132, GDD9-135, GDD9-139, GDD9-142, GDD9-143, GDD9-144, GDD9-145 |
| 7 | GDD9-146, GDD9-148, GDD9-149, GDD9-151, GDD9-152, GDD9-158, GDD9-159, GDD9-161, GDD9-170, GDD9-172, GDD9-174, GDD9-175 |
| 8 | GDD9-177, GDD9-179, GDD9-180, GDD9-181, GDD9-182, GDD9-184, GDD9-185, GDD9-186, GDD9-187, GDD9-188, GDD9-189, GDD9-190 |
| 9 | GDD9-191, GDD9-192, GDD9-193, GDD9-212 |
