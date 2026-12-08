# Git Deep Dive 2 source fix round 5

The source receipt passed. Of 229 claims, all 229 are supported: 209 carried from earlier rounds and 20 re-verified in this round. The whole-page omission census found no omission, so coverage is complete, and no judgment is unreadable. Three re-verified advice claims (GDD2-220, 221 and 233) flipped from SUPPORTED to CONTRADICTED at unchanged claim digests; a blind Gemini 4 Neon High adjudication decided all three SUPPORTED. [Source receipt](2026-12-08-git-deep-dive-module-2-fix-round-5-source-receipt.json) · [Combined verdicts](2026-12-08-git-deep-dive-module-2-fix-round-5-source-verdicts.json)

## Frozen inputs

The fix-5 repair landed in [PR #4533](https://github.com/kube-dojo/kube-dojo.github.io/pull/4533) as `994addafe136e6b24cd95b746affbac8fc87a82b`. The English lesson has Git blob `887c6f4012e2b0f47f7e5f045faff84fa6e1693b`, SHA-256 `0966e9139bf805c644048388c05095afe8588637841c7ca2ae900592f5aa6883` and 963 lines. The canonical seed SHA-256 is `637522f5b5c4e24cab67c724eda50d21db606eea954757c46d5d484474e35c36`. It holds 229 claims, 39 of them guidance, against 86 sources. Claude Opus 5.5 (Anthropic) authored the seed and the repair. [Repair record](2026-12-08-git-deep-dive-module-2-fix-5-repair.md) · [Canonical seed](../../citation-seeds/prerequisites-git-deep-dive-module-2-advanced-merging.json)

Main's builder produced packet SHA-256 `bfed6e0339e8046facf6e7b9b32bdf68c0643d5e85be392dc6a79e4563334c1a` from that seed, which equals the scratch packet built before the merge. It used parent seed `52b9b4615e040f15d6e7a00b0278550b4ae18b01a0a5f6526f8aa33f1da3770d` and prior verdicts `26f78841f52c18bb009603a2181561975845078e7308960c8e2f961d2d0c5b76` ([fix round 4 verdicts](2026-12-08-git-deep-dive-module-2-fix-round-4-source-verdicts.json)), without `--full-census`. The packet carries 209 judgments and re-verifies 20 claims: 14 `affected`, 5 `source_changed` (the Module 3 page's blob changed on `main` after the parent seed) and 1 `touched` (GDD2-107, the repaired row). No claim is removed. The census scope is `page`, because the prior set reported an omission ([procedure section 3](../source-receipt-procedure.md)). The 2 reduced packets, of 12 and 8 claims, shared the unpublished Git pin `f059d7c3bfabf3dde2edfd3f5f74d3ff1fbc4e55`, whose parent is the merge commit; batch 1 carried the whole-page census.

## Editorial, lab, and deployment

Gemini 4 Neon High approved these page bytes in read-only task `turn-kd-37-gdd2fix5-ed1`. It scored 36/40 for the lesson and 22/25 for practice, with every score at least 4, and approved all 39 guidance claims. The [guidance editorial record](2026-12-08-git-deep-dive-module-2-fix-5-guidance-editorial.json) binds the page digest above and names those 39 claims. Combined with the carried judgments, the verifier judged exactly those 39 claims as advice, so the record matches the verifier-confirmed advice set, and the receipt binds it.

No claim uses `lab_run` evidence. The **Lab proofs on kind** run `48157679540` concluded `success` on the push of the merge to `main`: job `147801405941`, attempt 1, at `994addafe136e6b24cd95b746affbac8fc87a82b`. Its artifact `16217520330` (`sha256:cc2bbe61c63831fadab1ec306086f47a032b2f4f05d10b12d2f5e58711878a60`) comes from the run whose check step bound proof `scripts/labs/proofs/gdd-2-advanced-merging.json` (SHA-256 `b9bf41a410df3698dd430b6ae756ace6f8a8ec950f0818b85486585d48037327`) to the page SHA-256 above, and whose report shows all 15 blocks `PASS` and 87 of 87 statements finished. [Lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48157679540/job/147801405941)

The deployed page matched the frozen digest and returned HTTP 200 from Pages run `48157679211` at `2026-12-08T21:04:02Z`. All three HTML checks passed on deployed head `994addafe136e6b24cd95b746affbac8fc87a82b`: the title, the repaired table cell and the next-module link. The HTML SHA-256 is `f26ea3e57b8929419c20c5acbb0c159b90616ee0f7b6b2ef0fe147fc7185b2cf`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48157679211) · [Deployed smoke](2026-12-08-git-deep-dive-module-2-fix-round-5-deployed-smoke.json)

## Validated batches

Both batches ran on the Codex route as `gpt-6.2-sol` (OpenAI), the verifier identity of round 1 and fix rounds 1 to 4, at high effort in read-only mode: each dispatch record names that model (the Codex wait records carry no separate resolved-model field), and `merge-batches` bound it as each batch's verifier identity. Both were pinned to the commit above and ran at once. Each attempt passed the frozen packet binding, claim coverage, candidate, snapshot digest and literal quote checks on its first try, for positive and negative citations alike. Every batch prompt asked for each digest to be read from the packet, never composed, and for a reply under 16 KiB with rationales of at most 80 words.

| Batch | Task | Run nonce | Seconds | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-37-gdd2fix5-b01a` | `c0a9f1f3d0a142a7949b585435c1b88f` | 331 | 12 | 0 | 0 | 0 |
| 2 | `turn-kd-37-gdd2fix5-b02a` | `a5df14b571d2479ca07b66da081814b6` | 433 | 5 | 0 | 3 | 0 |

## Verdict flips and adjudication

Three re-verified advice claims kept their fix round 4 claim digest but changed verdict, and the receipt builder refused with `verdict_flip` until each was adjudicated. Each was adjudicated blind, with one claim per packet built by `batch --adjudicate`, by Gemini 4 Neon High (Google) on AGY in read-only mode, one at a time and pinned to the same commit. Google is outside the author's family (Anthropic) and the verifier's (OpenAI). The route attested `gemini-4-neon-high` each time, and each reply passed the packet binding, candidate, digest and literal quote checks.

| Claim | Fix round 4 | Fix round 5 (Sol) | Adjudication | Task, run nonce |
| --- | --- | --- | --- | --- |
| GDD2-220 | SUPPORTED | CONTRADICTED | SUPPORTED | `turn-kd-37-gdd2fix5-adj220`, `c3db12e5d378485f8a17bd23322763ec` |
| GDD2-221 | SUPPORTED | CONTRADICTED | SUPPORTED | `turn-kd-37-gdd2fix5-adj221`, `d8bf4eb8aa834d3789bd79c5559d86e7` |
| GDD2-233 | SUPPORTED | CONTRADICTED | SUPPORTED | `turn-kd-37-gdd2fix5-adj233`, `4477e5e649c442a9af16dff47edb9881` |

The batch rationales below are copied verbatim from the batch 2 reply; the adjudications replaced them.

- **GDD2-220**: The propagation advice holds. Git's documented cherry-pick backport contradicts the mandatory merge premise.
  - GDD2-220-P1 (CONTRADICTED): A fix needed on maint from the next-release branch is cherry-picked.
- **GDD2-221**: The selector example holds. Configured normalization contradicts the verbatim premise.
  - GDD2-221-P1 (CONTRADICTED): merge.renormalize can change bytes without a strategy option or custom driver.
- **GDD2-233**: The validation layers hold. Configured normalization contradicts the verbatim premise.
  - GDD2-233-P3 (CONTRADICTED): Git's config/merge.adoc documents input canonicalization through merge.renormalize without a custom driver or strategy option.

Each adjudication judged every author premise SUPPORTED with a literal quote: GDD2-220-P1 from the GitFlow post's instruction to merge release-branch fixes back into `develop`, and GDD2-221-P1 and GDD2-233-P3 from the git-merge manual's statement that non-overlapping changes are incorporated in the final result verbatim. Both of Sol's objections remain worth a note for a later repair, although neither failed the page: `gitworkflows` says a fix applied to `master` that `maint` also needs is cherry-picked downwards, and the merge configuration reference says that with `merge.renormalize` Git can convert the data recorded in commits to a canonical form before a three-way content merge.

## Receipt and ledger check

`merge-batches` wrote combined verdicts with SHA-256 `38bfa77a9519860b316bfc24e1839d62602f6fa3992a76993a26f386cc2d714a` from the 2 batch attempts and the 3 adjudication attempts. `receipt`, given the seed, the packet, the retained captures, the guidance editorial record, the prior seed and verdicts and those 5 attempts, replayed all 81 retained upstream captures (the seed has no redacted source) and wrote the receipt with SHA-256 `c280af5feb5b4c17d98a82d5514b570db4205756353460630d68102c93e07626`. The direct `check` with retained captures exited 1 with `refused: live ledger needs exactly one page row`: main at `994addafe136e6b24cd95b746affbac8fc87a82b` has no row for this lesson, and its ledger SHA-256 is `440762346c839526a2583a5c368ef796d92ef12bb2cf4a0d0ea15b7956a1036d`. The unchanged `check()` function, given those ledger bytes with one in-memory row for the lesson path (overlay SHA-256 `870d1d8974ddbb633cefb5f91956029ddca786012bc44c236568867d24d51180`), returned `accepted: true` and `reasons: []`, with raw-byte verification performed against the retained captures, including redaction re-derivation. A negative control, the same receipt with GDD2-001 set to CONTRADICTED, was refused: `claim GDD2-001 is not SUPPORTED (CONTRADICTED)`. No ledger row was committed; the ledger writer records the row later.

## Finding classes

None. The round has no negative judgment, no negative premise and no omission after adjudication.

## Residual

None for the source receipt. The lesson's acceptance row in the ledger is the ledger writer's step after the lead accepts this receipt.
