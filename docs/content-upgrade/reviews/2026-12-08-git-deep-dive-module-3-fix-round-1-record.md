# Interactive Rebasing source fix round 1

The source receipt passed for the repaired English lesson. All 121 claims were supported, with zero unsupported or contradicted claims, omissions, or verdict flips. [Combined verdicts](2026-12-08-git-deep-dive-module-3-fix-round-1-source-verdicts.json)

## Lesson and source inventory

The repair landed in [PR #4452](https://github.com/kube-dojo/kube-dojo.github.io/pull/4452) at `e99c2a27211c110d00ff4d6b1a3a471db96fbc88`. The English lesson blob is `69b0905542caf13c669ad9f08a5930634c7a3793`. Its SHA-256 is `259bfae303ce44d77f8e3e34ca231cb28249c40a736d41c6916ff0ed82547495`, and the canonical seed SHA-256 is `24911c5099bc847a98dc1cc90f9693a2fbadfd7122280535f29fdaed0701292e`. GPT-6.2 Sol authored the repair in Codex. [Canonical seed](../../citation-seeds/prerequisites-git-deep-dive-module-3-interactive-rebasing.json)

The packet binds the prior seed SHA-256 `c9bef48d6c5e1cc68f4173c3bebd850d98a7ba3d8b260269ab9639a6fafffade` and the prior verdicts SHA-256 `35821cbdaa13099c04ba1991316b45346761d48aa5b5fd099d89ee6e1f1a5155`. It carries 37 judgments and reopens 84 claims. Its SHA-256 is `48510aca6fbdf2afd00ca310156b962762daf7fee4efcb269ca95f00a6fff0cc`. All seven packets shared unpublished Git pin `4bf57c8ca262be7d053d2b71fc5c8d753eda1681`. The first batch repeated the whole-page census. [Round-one record](2026-12-08-git-deep-dive-module-3-round1-round-record.md)

## Validated source judgments

All accepted batches used Claude Opus 5.5 through native Claude Code, with the model attested by its provider stream. Each reply passed the packet-binding and literal quotation checks. One batch 4 reply used a quotation that did not match the retained source text. The runner excluded that reply and validated a new attempt on the same packet.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | ---: | ---: | ---: | ---: |
| 1 | `142f9b7595004796b79316a20f194b46` | 12 | 0 | 0 | 0 |
| 2 | `3984a3a0599f437686000bc2fe0200c8` | 12 | 0 | 0 | 0 |
| 3 | `08b5b8f1207347559fe56d15e518cb5e` | 12 | 0 | 0 | 0 |
| 4 | `a541a5fd136c41c1a9fcb3998ff33d15` | 12 | 0 | 0 | 0 |
| 5 | `0012206df779411692015f037e52b2ab` | 12 | 0 | 0 | 0 |
| 6 | `6cb40126f09c4b6786cf14769bcb0e77` | 12 | 0 | 0 | 0 |
| 7 | `ffc54d0798cb4ff286d9dcbb2401c931` | 12 | 0 | 0 | 0 |

The combined verdicts SHA-256 is `1c6ca6c2884f5050423d79663d5fcf312cc44ac99f4f21dc8499481ce2f37afa`.

All 84 factual premises across 27 guidance decisions passed source validation.

## Editorial and hosted evidence

Gemini 4 Neon High approved the repaired lesson at head `9e754116877a56f36c951763d009358867a26b5c`. It scored the lesson 36/40 and the lab 22/25 and approved 27 of 27 guidance entries. The editorial reply SHA-256 is `9f816e8c3d715300c1c0a62247c67fad9aa031b3bcbebb6f10786458f36be114`. The guidance record SHA-256 is `f23520728c0ac2569a19a829e4841f75cd6aa73b859faa959f1b2361ebcfc119`. [Repair PR and editorial evidence](https://github.com/kube-dojo/kube-dojo.github.io/pull/4452)

Main-push run `47989786320` succeeded at the repair merge. The sealed artifact `16137258302` matches the landed page and proof SHA-256 `392f7cae46a35eaa1d42f5841268c481aadaf57b89b6e6ec2855701e78e836d5`. The runner verified all 112 exercise statements and 56 verification statements across ten blocks on Git 2.56.1, including both expected conflicts. [Main lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47989786320/job/147218977880)

The deployed lesson returned HTTP 200 on the repair merge. All six HTML checks passed on the active Pages deployment, including the corrected commit-order hint and the next-module link. The HTML SHA-256 is `51f0b9df3056eace0bbfa77fd2f2b49b6cde7625d6775223a62a3f445bd66c8f`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47989786270) · [Deployed smoke](2026-12-08-git-deep-dive-module-3-fix-round-1-deployed-smoke.json)

## Receipt and ledger check

The source receipt SHA-256 is `93d9e58f5b94e9ac135fd5cddcc51eb2a7c6c80728527aec47394948153a846f`. The builder replayed all 47 retained upstream captures. [Source receipt](2026-12-08-git-deep-dive-module-3-fix-round-1-source-receipt.json)

The direct check exited 1 with `refused: live ledger needs exactly one page row`. Main at `c6fb7894d8dfa511f40554f205813c56294cd91b` had zero rows for the lesson and ledger SHA-256 `873698e60f91557900d1d896ea651d58ca32f6ab561010cb5c908317c2da936d`. The existing `check()` function received a copy of those ledger bytes with one in-memory row. It returned `accepted: true` and `reasons: []`. The overlay SHA-256 is `59978f29f2255c188689340bf226e2e8bbadb49a9718f36543eb7472a48fea06`. A receipt copy with `GDD3-001` set to `CONTRADICTED` was refused.

The Prerequisites lead owns the acceptance decision and the ledger row.
