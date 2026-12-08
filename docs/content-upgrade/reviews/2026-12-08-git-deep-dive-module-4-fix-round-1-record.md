# Git Deep Dive 4 source fix round 1

The source receipt builder refused the round with `claim_verdict`: GDD4-050 is contradicted. The verifier supported 110 of 112 claims, marked 1 unsupported (GDD4-085) and 1 contradicted (GDD4-050), and found no omission in the whole-page census. All 48 judged advice premises were supported, and there were no verdict flips and no unreadable judgments. No receipt was written. [Combined verdicts](2026-12-08-git-deep-dive-module-4-fix-round-1-source-verdicts.json)

## Frozen inputs

The repair landed in [PR #4489](https://github.com/kube-dojo/kube-dojo.github.io/pull/4489) at `0dccd3ba5a42fc726f6e0eb59645873b2c7ffbd2`. The English lesson has Git blob `ad290c4d84c2e8567b0a21f36c1344ad1d768874` and SHA-256 `bb4f1896257715261c2d331afe429796c5bb1f917fbbf4ca178f20f549ee3cd6`. The canonical seed SHA-256 is `faa9200b3d42f72192c8104345d3cb7788976039b361bfdf1b52129a3afbe0d2`: 112 claims, 20 of them advice, with 49 upstream captures and five Git snapshots. Claude Opus 5.5 (Anthropic) prepared the page, the repair and the seed. [Repair record](2026-12-08-git-deep-dive-module-4-fix-1-repair.md) · [Canonical seed](../../citation-seeds/prerequisites-git-deep-dive-module-4-undo-recovery.json)

Main's `build_source_receipt packet` used the parent seed SHA-256 `5d6fc08156f6a3f78e83a709f2806acf8f54ecbe26d878462a785ba16ac41b47` and the round-1 verdicts SHA-256 `9550f2fd71b27cc9c1162f9e0da5ff9396aff766b18797a94f86eca0c13a6fd1`, with `--full-census`. The packet SHA-256 is `f07a38547017a9cc6d2c7121abeaf49006ee08a20d8d62091e0c55eb2ac9f9e2`. It carries 56 judgments and re-verifies 56 claims: 18 `source_changed`, 28 `affected`, 8 `touched`, 1 `added` (GDD4-112) and 1 `guidance_label_changed`. The census scope is the whole page. The builder's plan made five reduced packets of 12, 12, 12, 12 and 8 claims, all on unpublished Git pin `255e3d5a098e30345409d71fbc0360ddfb6a2353`; batch 1 carried the whole-page census. [Round 1 record](2026-12-08-git-deep-dive-module-4-round1-round-record.md) · [Source receipt procedure](../source-receipt-procedure.md)

Gemini 4 Neon High's final editorial (task `turn-kd-36-gdd4fix1-ed1`) approved these page bytes with 36/40 for the lesson, 21/25 for the lab and 20 of 20 guidance claims. [Final editorial](2026-12-08-git-deep-dive-module-4-fix-1-final-editorial.md) · [Guidance editorial record](2026-12-08-git-deep-dive-module-4-fix-1-guidance-editorial.json)

No claim uses `lab_run` evidence; the seed predates the landing. Main-push lab run `48045865711`, job `147414479365`, concluded `success` at `0dccd3ba5a42fc726f6e0eb59645873b2c7ffbd2`. The Git Deep Dive 4 proof passed 10 of 10 blocks and 72 of 72 statements with the page SHA-256 above and proof SHA-256 `a22ea8d0b28a754791174e24ddc66cad7a14ef4f3a2f3070690e7d7e359e45a5`, and the run published artifact `16163456122`. A next repair can cite that run's records for exercise output while the page and proof bytes stay unchanged. [Lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48045865711/job/147414479365)

The lesson returned HTTP 200 at `2026-12-08T11:34:52.914818Z` from the active successful Pages deployment at head `d5a58026dfd1eb99581f2481f42769cdde99ca69`, which carries the same page bytes. All five smoke checks passed, including the setup's `git rev-parse --local-env-vars`, the `--topo-order --reverse` listing, the repaired quiz 4 and soft-reset wording, and the next-module link. The HTML SHA-256 is `532ab722c675922ef179ad4cf5658c94d79454ece113e95853a173f58d151dff`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48049874231) · [Deployed smoke](2026-12-08-git-deep-dive-module-4-fix-round-1-deployed-smoke.json)

## Validated batches

All batches used `gpt-6.2-sol` (OpenAI) through Codex at high effort, read-only, the same verifier identity as round 1, as attested by each dispatch record. The verifier family is outside the author's family. At most two batches ran at once. The first batch started at 11:04Z and the last finished at 11:27Z on 2026-12-08. The runner validated packet bindings, assigned claim IDs, the attested model and pin, and every cited source before counting each reply: candidate URI, snapshot digest equal to the packet, literal quote and locator, for positive and negative judgments and premises alike. Every batch passed on its first attempt.

| Batch | Task | Run nonce | Seconds | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-36-gdd4fix1-f1b01a` | `9f3ab13b411c49f89b9bf1e4feb057b8` | 314 | 12 | 0 | 0 | 0 |
| 2 | `turn-kd-36-gdd4fix1-f1b02a` | `16dfdcd0e659494da6b31524d7550898` | 482 | 12 | 0 | 0 | 0 |
| 3 | `turn-kd-36-gdd4fix1-f1b03a` | `c8ad156b0bb14ddeb8e9c89ece4ad468` | 464 | 11 | 0 | 1 | 0 |
| 4 | `turn-kd-36-gdd4fix1-f1b04a` | `32715419a5194648b162370811b3ad17` | 551 | 11 | 1 | 0 | 0 |
| 5 | `turn-kd-36-gdd4fix1-f1b05a` | `34d52aad5ca8415f9415636eadc76de0` | 380 | 8 | 0 | 0 | 0 |

The combined verdicts have SHA-256 `b1b51d0f9ee4062ba21a62c27a44b07f94c9a510f0e78e28ce3d9095d3a7de56`. The 56 re-verified claims include 10 advice claims; the verifier judged their 48 premises (34 author, 14 implied) and supported all of them. The 10 carried advice claims keep their round-1 judgments.

The receipt step refused with `claim_verdict` (`claim GDD4-050 is not SUPPORTED (CONTRADICTED)`, not retryable) before it replays captures, so the runner replayed them with the builder's `verify_retained`: all 49 retained upstream captures passed. `check` given the combined verdicts stops at the same `claim_verdict` refusal before it reads the ledger, so no ledger row check applies. The Prerequisites lead owns the next source repair and the eventual ledger adoption.

## Finding classes

| Class | Meaning | Findings |
| --- | --- | --- |
| Missing evidence for a stated step or output | The candidates support most of the claim but lack evidence for the named command steps or printed results. | `GDD4-085` |
| Overgeneralized Git rule | The page states a behavior as universal; the captured source shows a case where it does not hold. | `GDD4-050` |

The census for the next repair: Common Mistakes row GDD4-064 (line 291, carried) states the same "already in the current history" condition as GDD4-050, and the illustrative reflog GDD4-023 and its explanation GDD4-024 (lines 97 and 104, carried) state `commit` reflog lines without citing `sequencer.c`, whose `update_head_with_reflog` writes the `<action>: <subject>` message.

## Verifier findings

Each rationale is copied verbatim from the combined verdicts.

### GDD4-050, CONTRADICTED

Overgeneralized Git rule. Page line 230.

> The default empty policy stops a replay that becomes empty. A change can remain in history after a revert and still produce a nonempty replay.

### GDD4-085, UNSUPPORTED

Missing evidence for a stated step or output. Page line 439.

> The commit caller passes an action and message to update_head_with_reflog, but the formatter is absent from the capture. The candidates do not establish the literal `commit: Set HPA CPU threshold` display.

## Repair record corrections

The review of record for PR #4489 carried two P3 findings in the [repair record](2026-12-08-git-deep-dive-module-4-fix-1-repair.md); this change corrects both. F1: its setup-isolation row listed GDD4-077, which round 1 supported, among the members; the row now lists GDD4-076 and names GDD4-077 as the co-edited setup block. F2: its census counted the two blockquote separator lines with the disclosure markup; it now counts 47 disclosure markup lines and 2 blockquote separators, and names the three `---` lines frontmatter and rule delimiters.
