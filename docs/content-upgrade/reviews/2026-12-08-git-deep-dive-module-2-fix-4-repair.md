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

The first page block (frontmatter and introduction) is byte-identical. No lab block changed, and no line was added or removed, so the page keeps 963 lines and every line number matches the fix round 3 record. External sources reuse the retained fix-round-3 captures byte for byte; no new capture was needed.

## Finding classes and dispositions

| Class (fix round 3) | Member | Disposition |
| --- | --- | --- |
| Configuration behaviour stated without its documented scope | GDD2-070 | Line 295 now says `zdiff3` "removes matching lines on the two sides from the conflict region when those lines appear near its beginning or end", the qualifier both candidates state. |
| Implied premise of labelled advice without a candidate that states it | GDD2-107 (P7) | The unsourced caveat is cut: the table's Why It Works cell for short-lived review branches on line 421 becomes "Limits accumulated divergence." The overlap point stays taught on line 409 (GDD2-103, supported with the git-merge candidate). |
| | GDD2-233 (P3) | Seed only. The git-merge manual is added as a candidate, and new premise P3 is its sentence that non-overlapping changes are incorporated in the result verbatim, scoped as GDD2-221-P1 is (supported in fix rounds 2 and 3). That is the Git half of the pattern. No opinion source is added. |
| Effect on other users stated beyond the candidates | GDD2-113 | The consequence clause is cut. Line 436 now ends "but the replayed commits get new SHAs.", which GitHub's merge-methods page states and the dated snapshot on line 402 already says. |
| Premise narrower than a reviewed fact (review round 2 of PR #4508) | GDD2-021-P1 | Seed only. P1 now gives both manual sentences in Git's order: if all named commits are already ancestors of `HEAD`, `git merge` exits early with "Already up to date."; otherwise `--ff-only` fast-forwards when possible and, when not, refuses and exits non-zero. |

## Class census

Each class was checked over the whole page and seed, including every guidance premise, not only its listed members.

| Class | Census result |
| --- | --- |
| Configuration behaviour without its documented scope | Every sentence and premise that states configuration or default behaviour was read against its candidates: lines 37, 50, 104, 116, 126, 156, 162, 248, 293, 295, 297, 301 and 454, the lab setup on line 521, and premises GDD2-214-P2/P3 and GDD2-218-P1. Two more members were found and fixed. Line 104 said Git writes markers into the file on every text conflict, and line 162 introduced the marker-based workflow for every text conflict; with `rerere.enabled`, a cleanly reapplied resolution leaves no markers (git-rerere: "the result is written out to your working tree file"). Line 104 now adds "if `rerere` reapplies a recorded resolution cleanly, the file holds the resolved result instead" (GDD2-027), and line 162 scopes the workflow to "a text conflict without a reused `rerere` resolution" (GDD2-040); both claims gain the git-rerere candidate. The other statements keep their documented scope: `rerere.enabled` with the `rr-cache` fallback, `rerere.autoUpdate`, the annotated-tag `--no-ff` default, the histogram default for `ort`, the `includeSelectors` default and the `gc.rerere*` periods. |
| Implied premise of labelled advice without a candidate | All 39 guidance claims and their premises were reread for a premise their candidates do not state. GDD2-103 and GDD2-221 already rest the overlap and verbatim-merge premises on the git-merge candidate; GDD2-233 now does the same. No advice label was added, so no new implied premise was created. |
| Effect on other users beyond the candidates | Every "anyone", "everyone", "others", "collaborators" and "shared" statement was checked. Line 343 (GDD2-079), the decision table's force-push validation on line 447 (GDD2-115-P6) and Quiz 1's labelled advice on line 474 (GDD2-223-P2) are about rewriting a branch others share, and each has the git-rebase candidate, which says that rewriting a branch that others have based work on forces anyone downstream of it to fix their history. Only GDD2-113 stated a consequence for other people of GitHub's rebase and merge, which its candidates do not establish. |
| Fast-forward and `--ff-only` premises | Every fast-forward statement and premise was checked for the "Already up to date." outcome: line 50 (GDD2-019 and 020) teaches it, GDD2-021-P2 states only a necessary condition, GDD2-115-P1 is conditional on a possible fast-forward, and line 43 (GDD2-015) and line 434 (GDD2-111) use the manual's own FAST-FORWARD MERGE condition. Only GDD2-021-P1 stated a refusal for every case that cannot fast-forward. |

## Reseed

The seed was rebuilt with main's builder from the parent seed above (`--parent-seed`) and the 81 retained fix-round-3 captures. The pinned TruffleHog 3.99.0 refused one intermediate wording of line 104 (`GitHubOauth2` on a pinned Git commit hash in an unrelated source URL, whose position shifted with the claim text); the final wording passes the scan with no redaction.

| Output | Value |
| --- | --- |
| Page | blob `8f9ea9de5fe5f7d42e880941a1ebd12071888d27`, SHA-256 `b2c32c43e015a26112cce97718f48fe4ede60477a750b3288099c967ada5a5db`, 963 lines |
| Seed | SHA-256 `5d514efa43b39aa0886ecd8dafef49c26911d6dbe5d659298082e89bdb8ad270`, 229 claims, 39 guidance, 86 sources |
| Lab proof | SHA-256 `b54f896fc181833cfaaf2c442820ac522c422e988c625d36f3c75c3a2f03795c` (page digest rebound; block lines and code digests unchanged) |

A scratch packet from main's builder (`--prior-seed` the parent seed, `--prior-verdicts` the fix round 3 set, no `--full-census`) exited 0. Its SHA-256 is `cb85b44a809941588154ad3a1e9a761d14fd20d957380cc97c1765fd4b265d8c`, and it has no candidate coverage gap and no waiver. It carries 161 judgments and re-verifies 68 claims: 59 `affected`, 6 `touched` (GDD2-021, 069, 070, 107, 113 and 114) and 3 `source_changed` (GDD2-027, 040 and 233). No claim is removed.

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

Pending: one Gemini 4 Neon High editorial call at the final bytes.

## Lab

The page changed outside the Hands-On Exercise, so the lab proof only rebinds its page digest. No exercise statement changed. The hosted **Lab proofs on kind** run on the pull request head is the pre-merge check; the fix round uses only the run on the push of the merge to `main`.
