# Git Deep Dive 7 fix-5 repair (#2278)

This repair answers the one unsupported claim of [source fix round 4](2026-12-09-git-deep-dive-module-7-fix-round-4-record.md), GDD7-079, and every other member of its class. The page changed in two lines: the decision diagram's step before the lease push, and the Section 4 code comment before the lease push. Both now use the wording of Git's push manual for the expected value of an explicit lease. The diagram stays; no node or edge was removed.

## Author

Claude Opus 5.5 (Anthropic) wrote the page edits, the lab-proof rebind and the seed in task `turn-kd-39-gdd7fix5` (commits carry `X-Agent: claude/turn-kd-39-gdd7fix5`). The author family is unchanged from the preparation and the earlier repairs, so the source verifier stays outside it.

## Inputs and outputs

| Item | Before (main `97159df8`) | After |
| --- | --- | --- |
| Lesson SHA-256 | `51cc1aa5e697e2f1e9c14cf6243b12193fddea89ef88915339cabcbe6ec34af1` (698 lines, blob `567f52fc7424fe254d4c1586f4a18355c3691cee`) | `a8688649b65ee993eef21f494c098fcf35bb3d9d61b8f64489ed159374b1b77b` (698 lines, blob `398c459f3b83713b1a622b04caa8dc8019e3a6bc`) |
| Seed SHA-256 | `b143ce7fb5a63a55aa1e65d46f20a11aa54b4dce6c3f3a016bbdbb5ea69a8853` (182 claims, 27 `lab_run`) | `db77179c917af8931d8e62d4b808114637e05b5a48312f81eced3b4f3fecbfcf` (159 claims, 16 advice, 70 sources) |
| Lab proof SHA-256 | `db33e732a44585df8fc2be8e27bdf5e991302b420460e947f8782233dddf7b02` | `8e3b6244ee9b0593fe4f6cb94180195dbe3dac0c9d55aab6553eeb7bf717ad56` |

The seed was built by main's `build_source_receipt seed` with `--parent-seed` set to the fix-round-4 seed (`b143ce7f…`) and the retained captures of fix round 4; no new capture was needed. The `lab_run` claims of the parent seed bind main-push run 48252899360, which tested the old page bytes, so this seed folds their text back into external claims, exactly as the fix-4 repair seed did (the repair proposal is the fix-4 one with the two edited claim texts). Fix round 5 binds them again from the first successful main-push **Lab proofs on kind** run that tests the merged bytes; that reseed rides in the round's record pull request (lead ruling GDD7F2-SCOPE; precedents #4542, #4560, #4579 and #4589).

## Scratch packet

Main's `build_source_receipt packet` with the fix-round-4 seed as `--prior-seed` and the [fix-round-4 verdicts](2026-12-09-git-deep-dive-module-7-fix-round-4-source-verdicts.json) (`0efc5792…`) as `--prior-verdicts` exited 0 (packet SHA-256 `ca2046d8a1e1e24c421505d80ec955c4290bd45580218ab16ace05079f6fb2e7`), so the candidate coverage check found no literal or link gap and no waiver is used. Fix round 4 reported no omission, so the census scope is `changed`: lines 186 to 226 (Section 4) and 287 to 314 (Decision Framework). The packet carries 126 judgments and re-verifies 33 claims: 18 `affected`, 9 `touched`, 5 `source_changed` and 1 `prior_disputed` (GDD7-130, the fix-round-4 flip). The 23 removed IDs are the 22 the fix-4 repair seed also removed (GDD7-145, 146 and 148 to 167) plus GDD7-168: 22 `lab_run` claims and the external GDD7-163. Each removed claim's text is contained in a claim of this seed that spans the same line (GDD7-107, 111, 117, 125, 129, 133, 134, 136, 137 or 138). The builder's plan has 3 batches (12, 12 and 9 claims). Fix round 5 rebuilds the packet after the `lab_run` reseed.

## Class table

One class: a page step or instruction that states a social or process rule (agree, consult, ask, coordinate, notify, review, permission) as part of the procedure. The census read every line of the page for that vocabulary (agree, consult, ask, coordinate, notify, tell, warn, discuss, review, approve, permission, collaborator, teammate, maintainer, confirm, others, someone, nobody, willing, request) and checked each hit against its claim's fix-round-4 verdict.

| Member | Line | Disposition | Evidence |
| --- | --- | --- | --- |
| GDD7-079, diagram node N | 303 | Page edit | "Agree with collaborators before replacing the saved tip" becomes "Confirm you have seen the saved tip and are willing to overwrite it". `git-push.adoc` (a candidate of GDD7-079), under `--force-with-lease=<refname>:<expect>`: "create a `base` tag for versions of the upstream code that you've seen and are willing to overwrite, then rewrite history, and finally force push changes to `master` if the remote version is still at `base`". The step stays between "Is the saved tip an ancestor of your branch tip?" (no) and "Push with an explicit lease for the saved tip", so the review-of-record finding F1 of #4580 (a deliberate step before replacing the saved tip) still holds. |
| GDD7-058, Section 4 code comment | 208 | Page edit | "# After agreeing that this tip may be replaced, rewrite your branch, then:" becomes "# Once you have seen this tip and are willing to overwrite it, rewrite your branch, then:", the same manual sentence. Fix round 4 supported GDD7-058 with five quotes, one each from `git-fetch.adoc`, `git-rev-parse.adoc`, `revisions.adoc`, `pretty-options.adoc` and `git-push.adoc` (`--force-with-lease=master:base master:master`); its rationale covers the fetch, the saved ID, the two logs and the explicit-lease push, and does not address the comment's agreement step. The preceding comment line ("Inspect this exact saved tip and compare it with your branch") is the "seen" part. |
| GDD7-G16, Transfer advice | 665 | No change | Labelled `**Lesson advice.**`; "bring their changes into your branch or agree with the teammate first" is the author's recommendation, classed `author_guidance`. Fix round 4 supported it with six supported premises, and the fix-4 guidance editorial approved it. |
| GDD7-051, branch protection | 184 | No change | GitHub's "About protected branches" lists "Require pull request reviews before merging" (fix-round-4 quote). |
| GDD7-044, fork permission | 154 | No change | GitHub's "About pull requests" (fix-round-4 quote): "You do not need permission from the upstream …". |
| GDD7-118, open a pull request | 510 | No change | GitHub's "About pull requests": "Creating a pull request from a fork" (fix-round-4 quote). |
| GDD7-G03 (line 180), GDD7-G09 (line 328) | 180, 328 | No change | Labelled advice, supported with supported premises in fix round 4. The other "confirm" hit, the Common Mistakes advice at line 331, is a `git diff --quiet` check, not a social step. |
| Scenario text | 28, 336, 357, 379, 516 | No change | Hypothetical scenario and task or quiz set-ups ("a teammate says", "A reviewer asks"); they describe events and state no rule. |

## GDD7-121

The lead asked whether "The first `git log` prints nothing" (line 543) can bind to a main-push `lab_run` observation. The hosted record of run 48252899360 has the statement: block 6 statement 3 (`git log --oneline HEAD.."$expected"`) exited 0 with an empty stdout (SHA-256 `e3b0c442…`). It cannot be bound: `scripts/quality/source_acceptance.py` `lab_judgment` requires a non-empty quote from the selected stream, and block 6's five verifications run after the amend, when that range is no longer empty. GDD7-121 stays external and carried; fix round 4 supported it with `revisions.adoc` ("empty range that is both reachable and unreachable from HEAD.") and `git-push.adoc` and `transport.c` for the refusal.

## Lab

The lab proof binds the new page bytes; no Bash block, statement count or verification changed (the rebind script asserts each block's heading, SHA-256 and statement count). `scripts/labs/lab_proof.py run` against the new page and proof: PASS, 10 of 10 blocks. The installed Mermaid package parses the edited diagram as `flowchart-v2`. The pull request records its **Lab proofs on kind** run on the final head.

## Editorial

One Gemini 4 Neon High call on AGY (task `turn-kd-39-gdd7fix5-ed1`, pinned `900b7b332061118a6e570ccabe4b87ecc3633b76`, the same page, seed and proof bytes as the pull request head) judged the final bytes `a8688649…`: `PASS`, D 36/40 and L 22/25 (every score at least 4), all 16 guidance claims approved, the four labelled-line factual claims approved contingently, no finding. [Editorial](2026-12-09-git-deep-dive-module-7-fix-5-editorial.md) · [Guidance record](2026-12-09-git-deep-dive-module-7-fix-5-guidance-editorial.json)
