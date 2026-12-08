# Git Deep Dive 4 source fix round 2

The source receipt builder refused the round with `claim_verdict`: GDD4-050 is contradicted. Of 112 claims, 110 are supported, 1 is unsupported (GDD4-053) and 1 is contradicted (GDD4-050), and the whole-page census found no omission. GDD4-053 flipped from supported at an unchanged claim digest; a blind second-family adjudication decided it unsupported. All 31 judged premises of the 8 re-verified advice claims were supported, and there were no unreadable judgments. No receipt was written. [Combined verdicts](2026-12-08-git-deep-dive-module-4-fix-round-2-source-verdicts.json)

## Frozen inputs

The repair landed in [PR #4496](https://github.com/kube-dojo/kube-dojo.github.io/pull/4496) at `517a205cf82bb749df531f56155bed30ddb0022f`. The English lesson has Git blob `42f845bff2a3b2d3bf0081413bbfd32a71631195` and SHA-256 `a81493848a3a2d62f7597f1ccf5be662f2f9bcfb2439b53537b853ebfeca5c81`. The canonical seed SHA-256 is `5b45608b31083a773c05d14059f449b6655ac326ec08cc69dbc6bd922fa3ec2c`: 112 claims, 20 of them advice, with 49 upstream captures and five Git snapshots. Claude Opus 5.5 (Anthropic) prepared the page, the repair and the seed. [Repair record](2026-12-08-git-deep-dive-module-4-fix-2-repair.md) · [Canonical seed](../../citation-seeds/prerequisites-git-deep-dive-module-4-undo-recovery.json)

Main's `build_source_receipt packet` used the parent seed SHA-256 `faa9200b3d42f72192c8104345d3cb7788976039b361bfdf1b52129a3afbe0d2` and the fix-round-1 verdicts SHA-256 `b1b51d0f9ee4062ba21a62c27a44b07f94c9a510f0e78e28ce3d9095d3a7de56`, with `--full-census`. The packet SHA-256 is `e11464c67108c3c5bcde36a1626faee07404d59cdb8e87773c35241977cb6fcc`. It carries 83 judgments and re-verifies 29 claims: 16 `source_changed`, 12 `affected` and 1 `touched`. The census scope is the whole page. The builder's plan made three reduced packets of 12, 12 and 5 claims, all on unpublished Git pin `f8b92b1d39ee9b92c24a09c63c6ea60fa71d16d9`; batch 1 carried the whole-page census. [Fix round 1 record](2026-12-08-git-deep-dive-module-4-fix-round-1-record.md) · [Source receipt procedure](../source-receipt-procedure.md)

Gemini 4 Neon High's final editorial (task `turn-kd-36-gdd4fix2-ed2`) approved these page bytes with 36/40 for the lesson, 21/25 for the lab and 20 of 20 guidance claims. [Final editorial](2026-12-08-git-deep-dive-module-4-fix-2-final-editorial.md) · [Guidance editorial record](2026-12-08-git-deep-dive-module-4-fix-2-guidance-editorial.json)

No claim uses `lab_run` evidence; the seed predates the landing. Main-push lab run `48062267609`, job `147463119009`, concluded `success` at `517a205cf82bb749df531f56155bed30ddb0022f`. The Git Deep Dive 4 proof passed 10 of 10 blocks and 72 of 72 statements with the page SHA-256 above and proof SHA-256 `d6a6d3ee6260fa775169dc022bb4e72c9be7928b0b31fddf2d163129798b0300`, and the run published artifact `16170610556`. A next repair can cite that run's records for exercise output while the page and proof bytes stay unchanged. [Lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48062267609/job/147463119009)

The lesson returned HTTP 200 at `2026-12-08T13:01:34.075359+00:00` from the active successful Pages deployment at head `517a205cf82bb749df531f56155bed30ddb0022f`, which carries the same page bytes. All five smoke checks passed: both repaired cherry-pick lines, the setup's `git rev-parse --local-env-vars` and the next-module link. The HTML SHA-256 is `24f51d9fc2d7021947094829137e4f1b5a44797928eb4a1f851cac65feb02008`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48062267390) · [Deployed smoke](2026-12-08-git-deep-dive-module-4-fix-round-2-deployed-smoke.json)

## Validated batches

All batches used `gpt-6.2-sol` (OpenAI) through Codex at high effort, read-only, the same verifier identity as round 1 and fix round 1, as attested by each dispatch record. The verifier family is outside the author's family. At most two batches ran at once. The first batch started at 12:43Z and the last finished at 12:58Z on 2026-12-08. The runner validated packet bindings, assigned claim IDs, the attested model and pin, and every cited source before counting each reply: candidate URI, snapshot digest equal to the packet, literal quote and locator, for positive and negative judgments and premises alike. Every batch passed on its first attempt.

| Batch | Task | Run nonce | Seconds | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-36-gdd4fix2-f2b01a` | `5a2889ebdaf94d3ba4b3a7a45ff8542d` | 529 | 10 | 1 | 1 | 0 |
| 2 | `turn-kd-36-gdd4fix2-f2b02a` | `fc5db5a372fe4bc09c58fa55448a04cd` | 515 | 12 | 0 | 0 | 0 |
| 3 | `turn-kd-36-gdd4fix2-f2b03a` | `448a212b48114f75a3fcbd7cdf14f6df` | 209 | 5 | 0 | 0 | 0 |

GDD4-053 was supported in fix round 1 at the same claim digest (task `turn-kd-36-gdd4fix1-f1b03a`), so its batch 1 verdict is a flip. The receipt refused it with `verdict_flip` until one adjudication decided it. `gemini-4-neon-high` (Google) on AGY, read-only, judged it blind from the builder's adjudication packet (task `turn-kd-36-gdd4fix2-f2adj053a`, run nonce `b5a91352237445358da07b2f35f586b9`, 167 seconds, same pin). The adjudicator's family is outside both the author's and the verifier's. The runner validated its packet bindings, attested model and every citation the same way; its decision, unsupported, replaces the batch verdict.

The combined verdicts have SHA-256 `984f4a3b2352c93c05f7a1ef3353256e167f50e3c99c64f10c83e2f305fcf2ba`; they record the adjudication. With it, the receipt step refused with `claim_verdict` (`claim GDD4-050 is not SUPPORTED (CONTRADICTED)`, not retryable) before it replays captures, so the runner replayed them with the builder's `verify_retained`: all 49 retained upstream captures passed. `check` given the combined verdicts stops at the same `claim_verdict` refusal before it reads the ledger, so no ledger row check applies. The Prerequisites lead owns the next source repair and the eventual ledger adoption.

## Finding classes

| Class | Meaning | Findings |
| --- | --- | --- |
| Missing evidence for a stated step or output | The candidates support part of the claim but lack the source for a stated output: the order and text `git log --oneline` prints. | `GDD4-053` |
| Overgeneralized Git rule | The page states a behavior as universal; the captured source shows a case where it does not hold. | `GDD4-050` |

The census for the next repair: no other page line says what a conflicted path contains. The cherry-pick manual itself says the working tree files carry conflict markers, so GDD4-050 needs narrower page wording rather than a new source: for example, that Git inserts conflict markers where text edits conflict and that other unmerged paths can have none. Limiting the sentence to text files is not enough, because a modify/delete conflict on a text file leaves the file unmerged without markers (scratch test with Git 2.53.0: status `DU`, no marker). GDD4-053 needs the order and `--oneline` text sources: the pretty-format and pretty-option manuals are already captured, and the adjudicator names the log manual's unexpanded includes, of which `rev-list-description.adoc` is not yet captured. GDD4-078 and 082 (supported this round) and GDD4-043 (carried) also state what `git log` lists and cite the log manual without the pretty-format manual.

## Verifier findings

Each rationale is copied verbatim from the combined verdicts.

### GDD4-050, CONTRADICTED

Overgeneralized Git rule. Page line 230. Batch 1 verifier.

> The claim covers all conflicting paths. The add manual explicitly includes unmerged binary files and deletions among paths without conflict markers.

### GDD4-053, UNSUPPORTED

Missing evidence for a stated step or output. Page line 245. Batch 1 verifier, then the blind adjudication, whose decision replaced the batch verdict; the adjudicator's rationale is quoted, followed by the batch verifier's.

> Factual prediction answering what `git log --oneline -3` on `main` shows after a clean cherry-pick of one commit from `feature-x` onto `main`. The captured `git-cherry-pick.adoc` supports that cherry-pick applies only the change of the named commit without traversing history (`--no-walk`), records a new commit on the current branch, and implies reuse of the original commit message via `-x` and `-r`; `git-log.adoc` supports defaulting to `HEAD` and `-3` limiting output to 3 commits. However, two material parts of the claim in its page context are missing from the captured sources because `git-log.adoc` leaves its AsciiDoc includes (`rev-list-description.adoc`, `rev-list-options.adoc`, and `pretty-formats.adoc`) unexpanded: (1) neither captured source states that `git log` prints commits in reverse chronological order with the newest commit (`HEAD`) at the top followed by the earlier commits on `main`; and (2) neither captured source mentions `--oneline` or defines what commit-message content `git log --oneline` displays.

Batch 1 verifier (`UNSUPPORTED`):

> The captured log manual supports the three-entry limit. Its pretty-format include leaves the `--oneline` display of the original message unverified.
