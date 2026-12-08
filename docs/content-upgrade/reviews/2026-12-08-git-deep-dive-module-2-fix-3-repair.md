# Git Deep Dive 2 fix-3 repair

This repair resolves every negative of the Git Deep Dive 2 source fix round 2 for the English lesson [Advanced Merging](../../../src/content/docs/prerequisites/git-deep-dive/module-2-advanced-merging.md). Fix round 2 refused the receipt with `material_omissions`: 5 unsupported claims, 3 contradicted claims, 8 negative guidance premises and 7 omissions, 23 negatives in 6 classes. [Fix round 2 record](2026-12-08-git-deep-dive-module-2-fix-round-2-record.md) · [Fix round 2 verdicts](2026-12-08-git-deep-dive-module-2-fix-round-2-source-verdicts.json)

## Author

Claude Opus 5.5 (`claude-opus-5-5`, Anthropic) authored this repair in dispatch task `turn-kd-36-gdd2fix3` under issue #2278; its commits carry `X-Agent: claude/turn-kd-36-gdd2fix3`. The same model and family prepared the page, wrote the fix-1 and fix-2 repairs and authored the parent seed, so the seed's author family stays Anthropic. The fix round 2 verifier (GPT-6.2 Sol, OpenAI) and the editorial reviewer (Gemini 4 Neon High, Google) are both outside that family.

## Inputs

| Input | Value |
| --- | --- |
| Parent page | blob `8bdb854b2fd027d77779ac04d02beeb43c679188`, SHA-256 `59b112442f815263a9aeb8fc4cb10ac604708f49889ae696fcdd616810e2c66e`, 961 lines |
| Parent seed | SHA-256 `2f14d1191f5a650a47b1caff7019cba3352dc46654545566d3253c73cc684982`, 229 claims, 39 guidance, 86 sources |
| Prior verdict set | SHA-256 `f52c5320765203ac94c6ed9225c4dfe528a9f7524f8c9e61383cea3c0cbe4353` |

## Method

Fix round 2 showed that this verifier rejects new premises for trunk-based development that go beyond the captured introduction, and that it reads any Git statement against every exception in its candidates. So the order of preference was a cut, a narrower sentence restating the source's own words, and a seed-only fix. Every new or changed premise was matched to a literal sentence in a retained capture before seeding. The rerere premise was also tested in a scratch repository: with `rerere.autoUpdate` unset, a reused resolution was written to the file and the path kept its three unmerged index entries.

The first page block (frontmatter and introduction) is byte-identical. No lab block changed. One paragraph split (parent line 411, now lines 411-413) moves the later lines down by two, so the page has 963 lines. Line numbers in the tables below refer to the repaired page; the fix round 2 record uses parent line numbers.

External sources reuse the retained fix-round-2 captures, byte for byte, so a claim whose wording and candidates did not change keeps its source binding. One new upstream capture:

| Capture | What it adds |
| --- | --- |
| [Kustomize name-reference configuration, `api/v0.21.1`](https://raw.githubusercontent.com/kubernetes-sigs/kustomize/api/v0.21.1/api/internal/konfig/builtinpluginconsts/namereference.go) | The Secret entry lists `spec/template/spec/containers/env/valueFrom/secretKeyRef/name` for `kind: Deployment`, so the generated name replaces a Deployment's `secretKeyRef` name. Kubernetes v1.37.0's kubectl requires `sigs.k8s.io/kustomize/api v0.21.1`. |

## Finding classes and dispositions

| Class (fix round 2) | Member | Disposition |
| --- | --- | --- |
| Trunk-based development premise beyond the captured introduction | GDD2-095 (P1, P3, P4) | The bullet is cut to "Commit to the shared trunk frequently and keep the shared build working." The small-change and feature-flag clauses are gone. P1 restates the introduction: commits to the one shared trunk multiple times a day, at least once every 24 hours. P2 is unchanged and P3 is removed. |
| | GDD2-107 (P6) | The table's Scaling Consideration cell becomes "Use a build server to check commits on review branches and after they land in the trunk." P6 restates the introduction's build-server sentence. |
| | GDD2-217 (P1) | "small, frequent integration" becomes "frequent integration into a protected trunk". P1 is the same restatement as GDD2-095-P1. |
| Git behaviour stated more broadly than the Git manuals | GDD2-102 (P4) | The clause "deciding whether the branch has diverged far enough to need a true merge" is cut (review round 2), so the advice names only schema validation and history shape. P1 is removed; P2 and P3 are unchanged. |
| | GDD2-214 (P3) | Seed only. P3 is conditional: with `rerere.autoUpdate` at its default of false, rerere writes a clean reuse to the working tree file and leaves the index alone. |
| | GDD2-221 (P1) | Seed only. P1 is the git-merge sentence that non-overlapping changes are incorporated in the result verbatim, scoped to a three-way merge of a text file with the default strategy and no strategy options (review round 2). It no longer says that every conflict-free merge creates a commit. |
| Factual sentence with a detail no candidate shows | GDD2-063 | Seed only. The Kustomize name-reference configuration above is added as a candidate. |
| | GDD2-227 | The tools list and the block-dependency sentence are cut. The claim keeps only the GitHub sources of the kubeconform archive and schemas, cited to the release assets and the README. The run-in-one-session direction is now a procedural instruction that opens the Setup step on line 521 (GDD2-135), not advice. |
| Census: unseeded factual statement | Omission 1 | "Real-world platform development is rarely perfectly linear." is cut. |
| | Omission 3 | The diagram-direction sentence is cut. |
| | Omission 4 | The `replicas` and larger-integration sentence is cut. |
| Census: unlabelled advice | Omission 2 | "Once the merge is committed, inspect its result from more than one perspective." is cut. |
| | Omission 5 | "The next decision is whether history shape or review shape matters more." is cut. |
| | Omission 7 | Hint 1 becomes a question: what did each branch want for replicas, the probe and `FEATURE_MODE`? |
| Census: implied premise of labelled advice | Omission 6 | Seed only. GDD2-116 gains P6 from the git-log manual: `--all` lists commits from all refs and `HEAD`, and `--decorate` prints ref names. |

## Class census

Each class was checked over the whole page and seed, not only its listed members.

| Class | Census result |
| --- | --- |
| Trunk-based premises | Every trunk-based sentence and premise was checked against the captured introduction: lines 370, 388, 409 and 421, and Quiz 1. Only the three members above went beyond it. Quiz 5's cherry-pick direction on line 502 (GDD2-131) rests on the separate retained Branch for Release capture, not on the introduction. No feature-flag or small-change wording remains. |
| Git behaviour broader than the manuals; thresholds | The "fresh enough for a normal three-way merge" clause on line 434 implied the same threshold as GDD2-102. After review round 2, the whole GDD2-222 advice sentence ("If the graph has diverged, ask whether ... line-based resolution") is cut and the claim is removed, because its conflict premise also failed for identical edits. Every other guidance premise was read for "every", "only", "always" and exceptions, including the already-up-to-date case (none remains that offers only fast-forward or true merge) and the `ours` strategy (221-P1 is scoped to the default strategy). |
| Advice without a visible label | Line 301's "so use it to bundle topic branches" becomes the octopus documentation's own statement (GDD2-073). Line 434's "Choosing a merge approach starts with the shape of the graph. First ask whether ..." becomes a conditional fact (GDD2-111). "Another pattern is layered validation" now has its own labelled line 411 (new guidance claim GDD2-233, with two premises that were supported in GDD2-107). The other imperatives are command how-tos, lab steps, prediction prompts or the Common Mistakes fix column, all with supported claims. |
| Unseeded sentences | A sentence-level census compared every prose sentence with the seeded claim texts. The remaining unseeded sentences are the brick analogy, the labelled hypothetical scenarios and worked examples, section lead-ins such as "Start with the following command:", and prediction, quiz and task prompts. Fix round 2's page census passed each of them. |
| Implied premises of labelled advice | All 39 guidance claims were rechecked. A labelled one-session direction (first planned as guidance GDD2-232) was dropped in review round 2: its premise that these blocks share state has no candidate outside the lesson, so the direction is a Setup step instruction instead. |
| Technical premises inside hypothetical examples | Lines 291, 392 and 426 rest on supported claims (GDD2-065, 098 and 108). |
| Lab commands and fields without a candidate | Every claim spanning a lab block cites a manual for each command it runs. The 15 blocks did not change. |

## Cuts and the lesson outcomes

| Cut | Outcome still taught by |
| --- | --- |
| Small changes and feature flags (lines 388, 409, 421) | Outcome 4 (evaluate branching models): the three model sections, the worked decision and Quiz 1 and 5. |
| The `replicas` and larger-integration sentence | Outcome 3 (resolve and validate): the layered validation pattern and Task 4. |
| The prevalence sentence, the diagram direction and two section lead-ins | Outcome 2 (choose and explain merges): the fast-forward, three-way, octopus and decision-framework sections. |
| The merge-decision clause on line 407 and the line-based-resolution advice on line 434 | Outcome 2: the fast-forward section, the decision framework's first sentence and its table. |
| The lab's tools list | The commands stay visible in each block; the Setup step now opens with the one-session direction. |

## Reseed

The seed was rebuilt with main's builder from the parent seed above (`--parent-seed`), with the 80 retained captures plus the new one.

| Output | Value |
| --- | --- |
| Page | blob `a2ebf7e1b72cff656ca743551346bcd4948e0f15`, SHA-256 `b33975dd3ca2921a549e87059872edc1743d8c02abbf767336f5fb50f7b467d2`, 963 lines |
| Seed | SHA-256 `1e90ed9b5460f85572df623ac7d86b3edd5456b2685070941ab637f5195df9e2`, 229 claims, 39 guidance, 86 sources |
| Lab proof | SHA-256 `afa8361b85165a328de5c4d281350778848423800a188bd38852eafe63243a36` (page digest and block lines rebound; block code digests unchanged) |

A scratch packet from main's builder (`--prior-seed` the parent seed, `--prior-verdicts` the fix round 2 set, no `--full-census`) exited 0. Its SHA-256 is `03d0c40265b89addfb04b00d5e39fe9f9d3e0edc19c5c640f926d9d8d91dc300`, and it has no candidate coverage gap and no waiver. It carries 111 judgments and re-verifies 118 claims: 84 `affected`, 22 `touched`, 8 `guidance_label_changed` (GDD2-125, 128, 219, 223, 224, 225, 226 and 228, whose label lines moved), 2 `source_changed` (GDD2-063 and 227), 1 `added` (GDD2-233) and 1 `prior_disputed` (GDD2-021, adjudicated in fix round 2). GDD2-222 is removed.

The census scope is `page` without `--full-census`. Procedure section 3 says the scope is `"page"` when the prior set reported omissions, and the builder sets it because the fix round 2 set has `coverage_complete: false`.

### Fix round 3 batch plan

The builder's plan is fixed: claim order, at most 12 claims per batch, 10 batches (nine of 12 claims and one of 10). Batch 1 owns the census, which covers the whole page and so every changed line.

| Batch | Claims |
| --- | --- |
| 1 | GDD2-021 to GDD2-047 |
| 2 | GDD2-048 to GDD2-060 |
| 3 | GDD2-061 to GDD2-072 |
| 4 | GDD2-073 to GDD2-102 |
| 5 | GDD2-103 to GDD2-114 |
| 6 | GDD2-115 to GDD2-140 |
| 7 | GDD2-141 to GDD2-152 |
| 8 | GDD2-153 to GDD2-164 |
| 9 | GDD2-165 to GDD2-218 |
| 10 | GDD2-219 to GDD2-233 (10 claims) |

## Review fixes

Review round 1 (Gemini 4 Neon High, task `turn-kd-36-gdd2fix3-rv1`, head `3fed4174`) requested changes for F1 (P2): this record named the wrong split line and mixed parent and repaired line numbers. The record now uses repaired-page lines throughout.

Review round 2 (GPT-6.2 Sol, task `turn-kd-36-gdd2fix3-rv2`, head `db33a3ae`) requested changes for four P2 findings and one P3, all fixed at the page and seed:

| Finding | Fix |
| --- | --- |
| GDD2-102-P1 offered only a fast-forward or a true merge, but git-merge also exits "Already up to date." when the incoming tip is already contained | The clause is cut from line 407 and P1 is removed. |
| GDD2-221-P1 applied verbatim preservation of independent edits to every merge, but `-s ours` discards them | P1 is scoped to a three-way merge of a text file with the default strategy and no strategy options. |
| GDD2-222-P2 said that both sides changing the same area makes Git ask for a resolution, but identical edits merge cleanly (line 90 teaches this) | The GDD2-222 advice sentence is cut and the claim removed. |
| GDD2-232's one-session advice rested on an unsourced premise that these blocks share state | The labelled advice is cut; the direction opens the Setup step instead (GDD2-135). |
| P3: the trunk-based census row credited Quiz 5 to the introduction | The row now names the Branch for Release capture behind GDD2-131. |

## Editorial

Gemini 4 Neon High (Google) on AGY made two read-only calls. The route attested `gemini-4-neon-high` at high effort both times.

| Call | Task, run nonce | Pinned head | Page SHA-256 | Reply SHA-256 | Result |
| --- | --- | --- | --- | --- | --- |
| 1 | `turn-kd-36-gdd2fix3-ed1`, `0896b032e61a44c29d82a5938941e3eb` | `f86bb6fd8904bbec3250872751e094e57aa232b7` | `9b858f73...` (superseded) | `0556f67559480cba189ec9876f39d798839674c5d61f5d16e7ceab95e75802e2` | APPROVE; 41 of 41 then-seeded guidance claims and 33 of 33 contingent decisions approved; five nits |
| 2 (review round 2) | `turn-kd-36-gdd2fix3-ed2`, `649e32cce87a4f36ad48641e558d5d05` | `aaeb3224ff7cb09d74d9596130b54dcaa5b2640c` | `b33975dd3ca2921a549e87059872edc1743d8c02abbf767336f5fb50f7b467d2` | `552d93e4fb28c924152dd95c37d3472faa838d0f65d924ae5d93ddf7a1b6664a` | APPROVE; 39 of 39 guidance claims and 31 of 31 contingent decisions approved; six nits |

Both calls scored D 36/40 (D1 5, D2 4, D3 5, D4 4, D5 5, D6 5, D7 4, D8 4) and L 22/25 (L1 4, L2 5, L3 5, L4 4, L5 4). Every score is at least 4, and neither call found a material finding. Call 2 binds the final bytes. Its 31 contingent advice decisions on factual claims that share a line with an advice label are GDD2-013, 036, 037, 039, 047, 048, 049, 058, 059, 063, 065, 071, 072, 077, 078, 086, 088, 098, 103, 104, 105, 108, 110, 111, 113, 127, 130, 131, 132, 167 and 229.

Call 2's six nits stay as they are, because each fix would add claim surface or reopen bound bytes:

- **Advice-label density in lines 407-449, and line 411 as a one-sentence paragraph.** The labels mark each advice sentence for the source verifier; line 411 stands alone so that the factual claims on line 413 do not share a line that opens with a label.
- **The transition into the audit of a recorded merge on line 293.** A new subheading would start a new block and reopen every claim under it.
- **Line 434 moves from fast-forward ancestry to stale branches.** The diverged-history case stays in the decision table on lines 440-447; a new bridging sentence would be a new claim.
- **The GitFlow Tradeoff bullet's form.** A parallel bullet for each model would add advice claims with new implied premises.
- **Line 521 gives no reason for one Bash session; an unsupported `kc_platform` still downloads before the digest check refuses it; `shasum` may be missing on minimal systems.** A stated reason is the block-dependency premise that the verifier could not source. The block still fails closed, and the lab blocks stay unchanged so the proof's statement digests hold.
- **The octopus diagram's arrow direction on lines 301-316.** The direction sentence was the census omission cut in this repair; restating it would need a source for the diagram convention.

The [guidance editorial record](2026-12-08-git-deep-dive-module-2-fix-3-guidance-editorial.json) comes from call 2. It binds the final page digest and names the 39 seeded guidance claim IDs.

## Lab

No lab block changed. The proof's `page_sha256` and block lines are rebound to the new page, and each block's code digest is unchanged. Main-push run `48049874214` binds the parent bytes only. Fix round 3 may cite only a successful main-push **Lab proofs on kind** run on the landed page and proof bytes.
