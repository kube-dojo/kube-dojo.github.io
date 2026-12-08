# Philosophy & Design 1.3 source verification, fix round 2

Claude Opus 5.5 supported all 52 claims in the English lesson, including 23 guidance claims and their 36 factual premises. The round found zero unsupported, contradicted, or unreadable claims, zero omissions, and zero verdict flips. The builder issued a source receipt. [Combined verdicts](2026-12-08-philosophy-design-module-1.3-fix-round-2-source-verdicts.json) · [Source receipt](2026-12-08-philosophy-design-module-1.3-fix-round-2-source-receipt.json)

## Landed inputs and repairs

The repair merged as `333cf00033722cac2a18885dabc4be3b954ee060`. The lesson blob is `a1f3378370300c5206c1d66d9cc94b574087b56f` and its SHA-256 is `7d1a2ec54ddbe603bdbba0116d0364d9bc161d04afebbb1cca54aef762ef4ead`. The canonical seed SHA-256 is `73ee9d60fef5cfb7250eff526b3709731983f51d4c4707a9315fb7353951428a`. The prior seed at `05cb13854b21b366c8b02eeca9b9b6468beae5a33932defa54e713eef97bf089` and fix-round-1 verdicts at `ba6575e81abc693347929ab8ff1a2a9c680a9c622f74c56897428f7c4fe85d8d` establish the lineage. [Repair PR #4446](https://github.com/kube-dojo/kube-dojo.github.io/pull/4446) · [Repair record](2026-12-08-philosophy-design-module-1.3-fix-2-repair.md)

Main's builder reproduced packet SHA-256 `107f7207517feec012bb06ddf8403fe2af5e4ddf9c7e9c0d97836ad0412d2d9d` with zero literal gaps, zero unwaived link gaps, and zero waivers. Zero judgments carried. The packet reopened 52 claims, including one new guidance claim. Batch 1 checked the full 205-line changed-context range for omissions.

| Claim | Fix-round-2 judgment |
| --- | --- |
| `PD13-003` | Supported. Both prerequisite labels and routes match their target frontmatter. |
| `PD13-004` | Supported. The FAQ lists the three exam environments, and the Linux Foundation outlines contain the selected objectives in the table. |
| `PD13-G23` | Supported. The recheck paragraph has a visible `Study advice` label. The FAQ and CNCF curriculum repository support both declared premises and the implied premise about version changes. |

## Verifier and replay

All five batches ran on Claude Opus 5.5 (Anthropic, native Claude Code) at unpublished pin `02e22af4a788286e10143303d6e78d9c6c5dfbdc`. This is the same verifier identity as fix round 1. Each counted reply passed dispatcher attestation, packet binding, claim coverage, and literal quote and digest checks. The receipt replay checked 21 retained external captures. TruffleHog 3.99.0 scanned the captured text during reseeding, and the seed records zero redactions.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | ---: | ---: | ---: | ---: |
| 1 | `0ee98b97468e4fd4ad571754b99fd09f` | 12 | 0 | 0 | 0 |
| 2 | `6b1a8aaa04f047c0b13ebe5462eac3a3` | 12 | 0 | 0 | 0 |
| 3 | `85194a0c4dfd4ec491bac7475f0d1bce` | 12 | 0 | 0 | 0 |
| 4 | `7b770310bf914d3698c9c844b74d53e7` | 12 | 0 | 0 | 0 |
| 5 | `6475664d348646d9a078c75c961eab1c` | 4 | 0 | 0 | 0 |

The combined verdicts have SHA-256 `069532a1cbd1c2c3162352a774439d6fc6aad069079ebc28dd4f562d7e542256`. The receipt has SHA-256 `feb7dd50e37fd260cfeacaedf61f81f635d207b4ef21eba7381cc1be7901b2d7`.

## Editorial, lab, and deployed smoke

Gemini 4 Neon High approved the exact lesson at 35/40 for teaching, 23/25 for practice, and 23/23 guidance claims. Its sealed reply SHA-256 is `19358e9f336a687621185bd9f94d895124cae29d1a63db1daeb2f9e3f46bacf0`. The guidance record SHA-256 is `7e4d07657b26fb71f6c159ed8c266be3e2d92d5a7d5954d9473e64d7adaf1cd9`. The lab inventory found zero runnable blocks on the same blob. The sole fence is a Mermaid diagram, and the exercise produces a written study plan. [Editorial and lab evidence](2026-12-08-philosophy-design-module-1.3-fix-2-repair.md#editorial-review-and-lab-applicability)

The live lesson returned HTTP 200 on `2026-12-08T04:10:38Z` and passed all five exact HTML checks. Pages run `47983237525` deployed `ac8e35d28f1a901c80177c1d98c5e35c8859ac4b`, which contains the exact repaired lesson bytes. The smoke record SHA-256 is `4f6587d49d14945e1d7a69922d7240e99a05db2e80950f728eb7bdbeee6c7157`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47983237525) · [Deployed smoke](2026-12-08-philosophy-design-module-1.3-fix-round-2-deployed-smoke.json)

## Receipt and ledger check

Main at `16a376e783f1aa30be43d7473bfa967598d1e626` has zero active rows for this lesson. The ledger SHA-256 is `8fb93345f36d008994410cf2d28e53a848427bc056a141d2a54a25f835d4c0f6`. The direct `check` with retained captures exited 1 with `refused: live ledger needs exactly one page row`. The same `check()` function returned `accepted: true` and `reasons: []` with one lesson row in an in-memory copy. The overlay SHA-256 is `49c470cdf5478d26b473ecd7b31541defaf91cf7fe114f65f7b15337d532067f`. The function refused a receipt copy with `PD13-001` marked `CONTRADICTED`. The Prerequisites lead owns the canonical adoption row. [Ledger check precedent](2026-12-07-kubernetes-basics-module-1.8-fix-round-2-record.md#receipt-and-ledger-check)
