# Git Deep Dive 2 fix-4 repair

This repair resolves every negative of the Git Deep Dive 2 source fix round 3 for the English lesson [Advanced Merging](../../../src/content/docs/prerequisites/git-deep-dive/module-2-advanced-merging.md). Fix round 3 refused the receipt with `claim_verdict`: 4 unsupported claims and 2 negative guidance premises, 6 negatives in 3 classes, with no omission. It also narrows one supported premise, GDD2-021-P1, that a review of the fix-3 repair found too broad. [Fix round 3 record](2026-12-08-git-deep-dive-module-2-fix-round-3-record.md) · [Fix round 3 verdicts](2026-12-08-git-deep-dive-module-2-fix-round-3-source-verdicts.json)

## Author

Claude Opus 5.5 (`claude-opus-5-5`, Anthropic) authored this repair in dispatch task `turn-kd-37-gdd2fix4` under issue #2278; its commits carry `X-Agent: claude/turn-kd-37-gdd2fix4`. The same model and family prepared the page, wrote the earlier repairs and authored the parent seed, so the seed's author family stays Anthropic. The source verifier of every earlier round (GPT-6.2 Sol, OpenAI) and the editorial reviewer (Gemini 4 Neon High, Google) are both outside that family.

## Inputs

| Input | Value |
| --- | --- |
| Parent page | blob `a2ebf7e1b72cff656ca743551346bcd4948e0f15`, SHA-256 `b33975dd3ca2921a549e87059872edc1743d8c02abbf767336f5fb50f7b467d2`, 963 lines |
| Parent seed | SHA-256 `1e90ed9b5460f85572df623ac7d86b3edd5456b2685070941ab637f5195df9e2`, 229 claims, 39 guidance, 86 sources |
| Prior verdict set | SHA-256 `39f3c18c33924fd3cd9741bf9af899640a758dfb86770f28c69b8d84f488d99f`, coverage complete |

## Method

Four repairs have shown that this verifier rejects any premise that no captured sentence states, and that it reads a Git statement against every exception its candidates document. So the order of preference was a cut, a narrower sentence in the source's own words, and a seed-only binding to a sentence the verifier already accepted for another claim. Every changed or new premise was matched to a literal sentence in a retained capture before seeding.

Each changed Git statement was tested with Git 2.53.0 in a scratch repository, with global and system configuration disabled:

- With `merge.conflictStyle=zdiff3`, a line that matched on both sides at the start of the conflict region moved out of the region, while a matching line in its middle stayed inside. `diff3` kept both inside.
- `git merge --ff-only` printed `Already up to date.` and exited 0 both when the incoming commit was an ancestor of `HEAD` and when it was `HEAD` itself. With diverged branches it printed `fatal: Not possible to fast-forward, aborting.` and exited 128.
- With `rerere.enabled` and a recorded resolution, the merge stopped with `Resolved 'k' using previous resolution.`; the file held the resolved text with no conflict markers. With `rerere.autoUpdate` unset, `git status --short` showed `UU` and `git ls-files -u` listed stages 1, 2 and 3; with it set to true, the path was staged and no unmerged entry remained.
- With a custom low-level merge driver set through a `merge` attribute (review round 1, F1): a driver whose command is `true` let a merge succeed while keeping only the current version, so a non-overlapping incoming edit was dropped; a driver whose command is `false` stopped the merge with `CONFLICT (content)` and `UU`, and left the file without markers. Without the attribute, the same non-overlapping edits were both kept.
- `git show --diff-merges=separate --stat HEAD` on a two-parent merge printed one commit header ending in `(from <parent>)` for each parent (review round 1, F2).

The first page block (frontmatter and introduction) is byte-identical. No lab block changed, and no line was added or removed, so the page keeps 963 lines and every line number matches the fix round 3 record. External sources reuse the retained fix-round-3 captures byte for byte; no new capture was needed.

## Finding classes and dispositions

| Class (fix round 3) | Member | Disposition |
| --- | --- | --- |
| Configuration behaviour stated without its documented scope | GDD2-070 | Line 295 now says `zdiff3` "removes matching lines on the two sides from the conflict region when those lines appear near its beginning or end", the qualifier both candidates state. |
| Implied premise of labelled advice without a candidate that states it | GDD2-107 (P7) | The unsourced caveat is cut: the table's Why It Works cell for short-lived review branches on line 421 becomes "Limits accumulated divergence." The overlap point stays taught on line 409 (GDD2-103, supported with the git-merge candidate). |
| | GDD2-233 (P3) | Seed only. The git-merge manual and the merge configuration reference are added as candidates, and new premise P3 is the git-merge sentence that non-overlapping changes are incorporated in the result verbatim, scoped to a three-way merge of a text file with the default strategy, no strategy options and no custom low-level merge driver. GDD2-221-P1 (supported in fix rounds 2 and 3) gets the same wording and candidate. That is the Git half of the pattern. No opinion source is added. |
| Effect on other users stated beyond the candidates | GDD2-113 | The consequence clause is cut. Line 436 now ends "but the replayed commits get new SHAs.", which GitHub's merge-methods page states and the dated snapshot on line 402 already says. |
| Premise narrower than a reviewed fact (review round 2 of PR #4508) | GDD2-021-P1 | Seed only. P1 now gives both manual sentences in Git's order: if all named commits are already ancestors of `HEAD`, `git merge` exits early with "Already up to date."; otherwise `--ff-only` fast-forwards when possible and, when not, refuses and exits non-zero. |

## Class census

Each class was checked over the whole page and seed, including every guidance premise, not only its listed members.

| Class | Census result |
| --- | --- |
| Configuration behaviour without its documented scope | Every sentence and premise that states configuration or default behaviour was read against its candidates: lines 37, 50, 104, 116, 126, 156, 162, 248, 293, 295, 297, 301 and 454, the lab setup on line 521, and premises GDD2-214-P2/P3 and GDD2-218-P1. Two more members were found and fixed. Line 104 said Git writes markers into the file on every text conflict, and line 162 introduced the marker-based workflow for every text conflict. Neither holds when `rerere` cleanly reapplies a recorded resolution (git-rerere: "the result is written out to your working tree file") or when a custom low-level merge driver handles the path (review round 1, F1). Line 104 now says Git "can write markers into the file" (GDD2-027), and line 162 scopes the workflow to "a text conflict that Git leaves with conflict markers" (GDD2-040). The verbatim-merge premises GDD2-221-P1 and GDD2-233-P3 now also exclude a custom low-level merge driver, the term of the captured merge configuration reference, which both claims gain as a candidate. The other statements keep their documented scope: `rerere.enabled` with the `rr-cache` fallback, `rerere.autoUpdate`, the annotated-tag `--no-ff` default, the histogram default for `ort`, the `includeSelectors` default and the `gc.rerere*` periods. |
| Implied premise of labelled advice without a candidate | All 39 guidance claims and their premises were reread for a premise their candidates do not state. GDD2-103 and GDD2-221 already rest the overlap and verbatim-merge premises on the git-merge candidate; GDD2-233 now does the same. No advice label was added, so no new implied premise was created. |
| Effect on other users beyond the candidates | Every "anyone", "everyone", "others", "collaborators" and "shared" statement was checked. Line 343 (GDD2-079), the decision table's force-push validation on line 447 (GDD2-115-P6) and Quiz 1's labelled advice on line 474 (GDD2-223-P2) are about rewriting a branch others share, and each has the git-rebase candidate, which says that rewriting a branch that others have based work on forces anyone downstream of it to fix their history. Only GDD2-113 stated a consequence for other people of GitHub's rebase and merge, which its candidates do not establish. |
| Fast-forward and `--ff-only` premises | Every fast-forward statement and premise was checked for the "Already up to date." outcome: line 50 (GDD2-019 and 020) teaches it, GDD2-021-P2 states only a necessary condition, GDD2-115-P1 is conditional on a possible fast-forward, and line 43 (GDD2-015) and line 434 (GDD2-111) use the manual's own FAST-FORWARD MERGE condition. Only GDD2-021-P1 stated a refusal for every case that cannot fast-forward. |

## Reseed

The seed was rebuilt with main's builder from the parent seed above (`--parent-seed`) and the 81 retained fix-round-3 captures. The pinned TruffleHog 3.99.0 refused one intermediate wording of line 104 (`GitHubOauth2` on a pinned Git commit hash in an unrelated source URL, whose position shifted with the claim text); the final seed passes the scan with no redaction.

| Output | Value |
| --- | --- |
| Page | blob `14923f263a472a8cd4c119b2b46088d503f43335`, SHA-256 `52ecbe130c48111ae1632b8004e5e317d7f929bfcefe985bbf140840387698c0`, 963 lines |
| Seed | SHA-256 `52b9b4615e040f15d6e7a00b0278550b4ae18b01a0a5f6526f8aa33f1da3770d`, 229 claims, 39 guidance, 86 sources |
| Lab proof | SHA-256 `0653f1fc2b7f642e6cea312fed2710ecd5e6844a93149f97e82e12e29d52c2c9` (page digest rebound and two `verify` checks added to block 10; block lines and code digests unchanged) |

A scratch packet from main's builder (`--prior-seed` the parent seed, `--prior-verdicts` the fix round 3 set, no `--full-census`) exited 0. Its SHA-256 is `05cf7f31e62b22f66653883b0c124790ffbc6d14c1aa0bf14e78b9757e40fb60`, and it has no candidate coverage gap and no waiver. It carries 161 judgments and re-verifies 68 claims: 58 `affected`, 8 `touched` (GDD2-021, 027, 040, 069, 070, 107, 113 and 114) and 2 `source_changed` (GDD2-221 and 233). No claim is removed.

The census scope is `changed`, because the fix round 3 set is coverage-complete. Its `changed_ranges` are lines 63-117, 160-298 and 405-450, which hold every edited line and the workflow steps on lines 164-168 that line 162 scopes, so `--full-census` is not needed.

### Fix round 4 batch plan

The builder's plan is fixed: claim order, at most 12 claims per batch, 6 batches (five of 12 claims and one of 8). Batch 1 owns the census of the changed ranges.

| Batch | Claims |
| --- | --- |
| 1 | GDD2-021 to GDD2-043 |
| 2 | GDD2-044 to GDD2-056 |
| 3 | GDD2-057 to GDD2-068 |
| 4 | GDD2-069 to GDD2-109 |
| 5 | GDD2-110 to GDD2-212 |
| 6 | GDD2-213 to GDD2-233 (8 claims) |

## Editorial

Gemini 4 Neon High (Google) on AGY made two read-only calls. The route attested `gemini-4-neon-high` at high effort both times.

| Call | Task, run nonce | Pinned head | Page SHA-256 | Reply SHA-256 | Result |
| --- | --- | --- | --- | --- | --- |
| 1 | `turn-kd-37-gdd2fix4-ed1`, `ef8fac15d15d4989bcb5a37e8b3a3d36` | `dc1ccb9659d6005a95665f20939028827a254b43` | `b2c32c43...` (superseded) | `ebab88104e4d2c61738bd998746bbf0f5a95e1b92756975e12bb7f2064332fa2` | APPROVE; D 35/40 (D1 5, D2 4, D3 5, D4 4, D5 5, D6 4, D7 4, D8 4), L 22/25; 39 of 39 guidance claims and 31 of 31 contingent decisions approved; one nit |
| 2 (review round 1) | `turn-kd-37-gdd2fix4-ed2`, `db56199510b3425ea8689d18b368b5f6` | `979cbf5f78e2102aae4d9ab8b644896ae89f4920` | `52ecbe130c48111ae1632b8004e5e317d7f929bfcefe985bbf140840387698c0` | `018b68294980ae58547470a780a2f3996459289d3b6568f27d9fa6794d0b55c2` | APPROVE; D 36/40 (D1 5, D2 4, D3 5, D4 4, D5 5, D6 5, D7 4, D8 4), L 22/25 (L1 4, L2 5, L3 5, L4 4, L5 4); 39 of 39 guidance claims and 31 of 31 contingent decisions approved; no finding |

Every score in both calls is at least 4, and neither call found a material finding. Call 1's nit (lines 104 and 162 named `rerere` before line 297 explains it) no longer applies, because the review round 1 fix removed both `rerere` mentions; call 2 restored D6 to 5. Call 2 binds the final bytes. Its 31 contingent advice decisions on factual claims that share a line with an advice label are GDD2-013, 036, 037, 039, 047, 048, 049, 058, 059, 063, 065, 071, 072, 077, 078, 086, 088, 098, 103, 104, 105, 108, 110, 111, 113, 127, 130, 131, 132, 167 and 229. The fix-3 calls' six nits are unchanged by this repair and stay for the reasons given in the [fix-3 repair record](2026-12-08-git-deep-dive-module-2-fix-3-repair.md#editorial).

The [guidance editorial record](2026-12-08-git-deep-dive-module-2-fix-4-guidance-editorial.json) comes from call 2. It binds the final page digest and names the same 39 guidance claim IDs as the fix round 3 record, which equal the set that the fix round 3 verifier judged as advice.

## Lab

The page changed outside the Hands-On Exercise, so the lab proof rebinds its page digest. No exercise statement or code block changed. Review round 1 (F2) found that block 10 checked the separate view's per-parent output only through one `(from ` substring, which a single parent comparison would satisfy. Two `verify` commands now require one `(from <parent>)` header for `HEAD^1` and one for `HEAD^2` in `git show --diff-merges=separate --stat HEAD`, the page's own command. The hosted **Lab proofs on kind** run on the pull request head is the pre-merge check; the fix round uses only the run on the push of the merge to `main`.

## Review fixes

Review round 1 (GPT-6.2 Sol, task `turn-kd-37-gdd2fix4-rv1`, head `9f2fb2fb`) requested changes for two P2 findings, both fixed:

| Finding | Fix |
| --- | --- |
| F1: GDD2-233-P3 promised verbatim preservation of non-overlapping edits for every default-strategy merge without strategy options, but a `merge` attribute can select a custom driver that drops such an edit; the same driver distinction breaks the marker wording on lines 104 and 162, because a driver can report a conflict and leave no markers | GDD2-233-P3 and GDD2-221-P1 (same wording, class census) exclude a custom low-level merge driver and gain the merge configuration reference as a candidate. Line 104 says Git "can write markers into the file", and line 162 scopes the workflow to "a text conflict that Git leaves with conflict markers"; the `rerere` clause and the git-rerere candidates are gone. Scratch-tested as described under Method |
| F2: block 10 of the lab proof checked only one `(from ` occurrence for the separate view | Two `verify` commands check the header for each parent (see Lab) |

The census for F1's class (a statement that names its conditions or exceptions and so claims to be complete) covered every premise and sentence that lists the conditions of a merge outcome: GDD2-214-P3 (conditional on `rerere.autoUpdate`, as the rerere manual words it), GDD2-021-P1 (both git-merge sentences) and the two premises above. Other merge-outcome sentences state the default behaviour that the lab shows, or use "can", and none of them names its own exceptions.
