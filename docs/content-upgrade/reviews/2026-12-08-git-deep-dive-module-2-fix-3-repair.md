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
| Git behaviour stated more broadly than the Git manuals | GDD2-102 (P4) | "has diverged far enough to need a true merge" becomes "can fast-forward or needs a true merge". P1 restates the git-merge TRUE MERGE sentence: except in a fast-forward, which needs the current head to be an ancestor of the named commit, a merge commit ties the branches together. |
| | GDD2-214 (P3) | Seed only. P3 is conditional: with `rerere.autoUpdate` at its default of false, rerere writes a clean reuse to the working tree file and leaves the index alone. |
| | GDD2-221 (P1) | Seed only. P1 is the git-merge sentence that non-overlapping changes are incorporated in the result verbatim. It no longer says that every conflict-free merge creates a commit. |
| Factual sentence with a detail no candidate shows | GDD2-063 | Seed only. The Kustomize name-reference configuration above is added as a candidate. |
| | GDD2-227 | The tools list and the block-dependency sentence are cut. The claim keeps only the GitHub sources of the kubeconform archive and schemas, cited to the release assets and the README. The run-in-one-session direction is now labelled advice (GDD2-232). |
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
| Trunk-based premises | Every trunk-based sentence and premise was checked against the captured introduction: lines 370, 388, 409 and 421, Quiz 1 and Quiz 5. Only the three members above went beyond it. No feature-flag or small-change wording remains. |
| Git behaviour broader than the manuals; thresholds | The "fresh enough for a normal three-way merge" clause on line 434 implied the same threshold as GDD2-102. It is cut from GDD2-222, and GDD2-222-P2 (conflicts as hunks of lines) is narrowed to the git-merge wording about conflicting changes to the same area. Every other guidance premise was read for "every", "only", "always" and exceptions. |
| Advice without a visible label | Line 301's "so use it to bundle topic branches" becomes the octopus documentation's own statement (GDD2-073). Line 434's "Choosing a merge approach starts with the shape of the graph. First ask whether ..." becomes a conditional fact (GDD2-111). "Another pattern is layered validation" now has its own labelled line 411 (new guidance claim GDD2-233, with two premises that were supported in GDD2-107). The other imperatives are command how-tos, lab steps, prediction prompts or the Common Mistakes fix column, all with supported claims. |
| Unseeded sentences | A sentence-level census compared every prose sentence with the seeded claim texts. The remaining unseeded sentences are the brick analogy, the labelled hypothetical scenarios and worked examples, section lead-ins such as "Start with the following command:", and prediction, quiz and task prompts. Fix round 2's page census passed each of them. |
| Implied premises of labelled advice | All 41 guidance claims were rechecked. Besides the members above, GDD2-232 (one Bash session, blocks in order) cites the Bash manual for `cd` and for variables persisting until `unset`. |
| Technical premises inside hypothetical examples | Lines 291, 392 and 426 rest on supported claims (GDD2-065, 098 and 108). |
| Lab commands and fields without a candidate | Every claim spanning a lab block cites a manual for each command it runs. The 15 blocks did not change. |

## Cuts and the lesson outcomes

| Cut | Outcome still taught by |
| --- | --- |
| Small changes and feature flags (lines 388, 409, 421) | Outcome 4 (evaluate branching models): the three model sections, the worked decision and Quiz 1 and 5. |
| The `replicas` and larger-integration sentence | Outcome 3 (resolve and validate): the layered validation pattern and Task 4. |
| The prevalence sentence, the diagram direction and two section lead-ins | Outcome 2 (choose and explain merges): the fast-forward, three-way, octopus and decision-framework sections. |
| The lab's tools list | The commands stay visible in each block; the session direction is now labelled advice. |

## Reseed

The seed was rebuilt with main's builder from the parent seed above (`--parent-seed`), with the 80 retained captures plus the new one.

| Output | Value |
| --- | --- |
| Page | blob `3253316ad69884eb986725fb899182577fffb199`, SHA-256 `9b858f73eeabdb1dcc043214b74243126c595a9d60e597c4298c12dfab93c604`, 963 lines |
| Seed | SHA-256 `eeee10fe0b418be82a8d2244757d0c229856aaea30e194b684c0058ce0d9c39a`, 231 claims, 41 guidance, 86 sources |
| Lab proof | SHA-256 `82b667f78f0b992197e4efbac4547b45ae95671abea5df1080e5b2c3e4e002d2` (page digest and block lines rebound; block code digests unchanged) |

A scratch packet from main's builder (`--prior-seed` the parent seed, `--prior-verdicts` the fix round 2 set, no `--full-census`) exited 0. Its SHA-256 is `6729e7c0053bcfebaf3ad6086f781e003e731c01affa5f7b625be9464ca723b8`, and it has no candidate coverage gap and no waiver. It carries 111 judgments and re-verifies 120 claims: 85 `affected`, 22 `touched`, 8 `guidance_label_changed` (the label lines moved), 2 `source_changed` (GDD2-063 and 227), 2 `added` (GDD2-232 and 233) and 1 `prior_disputed` (GDD2-021, adjudicated in fix round 2). No claim is removed.

The census scope is `page` without `--full-census`. Procedure section 3 says the scope is `"page"` when the prior set reported omissions, and the builder sets it because the fix round 2 set has `coverage_complete: false`.

### Fix round 3 batch plan

The builder's plan is fixed: claim order, at most 12 claims per batch, 10 batches. Batch 1 owns the census, which covers every changed line.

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
| 10 | GDD2-219 to GDD2-233 |

## Editorial

Gemini 4 Neon High (Google) on AGY made one read-only call on the page bytes above: task `turn-kd-36-gdd2fix3-ed1`, run nonce `0896b032e61a44c29d82a5938941e3eb`, pinned head `f86bb6fd8904bbec3250872751e094e57aa232b7`, reply SHA-256 `0556f67559480cba189ec9876f39d798839674c5d61f5d16e7ceab95e75802e2`. The route attested `gemini-4-neon-high` at high effort.

It approved with D 36/40 (D1 5, D2 4, D3 5, D4 4, D5 5, D6 5, D7 4, D8 4) and L 22/25 (L1 4, L2 5, L3 5, L4 4, L5 4). Every score is at least 4, and it found no material finding. It approved all 41 guidance claims. It also approved all 33 contingent advice decisions on factual claims that share a line with an advice label: GDD2-013, 036, 037, 039, 047, 048, 049, 058, 059, 063, 065, 071, 072, 077, 078, 086, 088, 098, 103, 104, 105, 108, 110, 111, 113, 127, 130, 131, 132, 134, 167, 227 and 229.

The five nits stay as they are, because each fix would add claim surface or reopen bound bytes:

- **Advice-label density in lines 407-449.** The labels mark each advice sentence for the source verifier, so merging them would hide that boundary.
- **The transition into the audit of a recorded merge on line 293.** A new subheading would start a new block and reopen every claim under it.
- **The GitFlow Tradeoff bullet's form.** A parallel bullet for each model would add advice claims with new implied premises.
- **The reason for one Bash session and the `shasum` dependency on line 517.** The reason was the block-dependency sentence that the verifier could not source; each block shows the commands it runs.
- **An unsupported `kc_platform` still downloads before the digest check refuses it.** The block still fails closed, and the lab blocks stay unchanged so the proof's statement digests hold.

The [guidance editorial record](2026-12-08-git-deep-dive-module-2-fix-3-guidance-editorial.json) binds the page digest and names the 41 seeded guidance claim IDs.

## Lab

No lab block changed. The proof's `page_sha256` and block lines are rebound to the new page, and each block's code digest is unchanged. Main-push run `48049874214` binds the parent bytes only. Fix round 3 may cite only a successful main-push **Lab proofs on kind** run on the landed page and proof bytes.
