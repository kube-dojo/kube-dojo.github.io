# Git Deep Dive 5 source verification, fix round 1

Claude Opus 5.5 supported all 99 claims and all 137 guidance premises. The packet carried 44 judgments and reopened 55. The round found zero unsupported, contradicted or unreadable judgments, zero omissions and zero verdict flips. [Combined verdicts](2026-12-08-git-deep-dive-module-5-fix-round-1-source-verdicts.json) · [Source receipt](2026-12-08-git-deep-dive-module-5-fix-round-1-source-receipt.json)

## Landed inputs and lineage

The repair landed in #4488 at `699de88bc71b65558a5e2d496c9d68147b33817b`. The published lesson blob is `c179a1fac5cba222a1762ec45b25e45295b7d204` and its SHA-256 is `43c434ecdcd799e4ebe5a795e79d0b49918c3a75c1c1ce828c2b20a5b9d70eec`. The seed SHA-256 is `9f9db867433577bc626c3c8c169ae9895766a47a2abb6b936e95667236435e7e`. The parent seed SHA-256 is `7f6897351a74fac8faeec18f4f6c7cc84ac938ad1d1884e5ddc46cfcf38c7c17` and the prior verdicts SHA-256 is `da2a046b2b7605490240a0d7e263f2b62724e363d6c6a617ed91372444273b0a`. [Repair evidence](2026-12-08-git-deep-dive-module-5-fix1-repair.md) · [Round 1 record](2026-12-08-git-deep-dive-module-5-round1-round-record.md)

Main's builder reproduced the scratch packet byte for byte, SHA-256 `318606fa3f7536dfed7d1d5f892d7246650a9962aeb3a86f27692392bd90c198`. It found zero literal gaps, zero link gaps and zero waivers. The receipt replay checked all 37 retained upstream captures. The 42 sources also include five Git snapshots. The changed-context census covered lines 261–333 and 345–362.

## Independent batches

Every accepted batch used Claude Opus 5.5 (Anthropic, native Claude Code) at the unpublished packet pin `5b06506c945c8af059c0592447e036a1983f7bcf`. The stream attested the model for each run. Each reply passed the packet binding, scope, coverage, literal quote and snapshot digest checks. Batch 1 checked the two changed-context ranges for omissions. All ten prior negative claim IDs were supported on their revised evidence or wording, including GDD5-049, which cites the worktree reference and the expiration parser.

| Batch | Task | Run nonce | Supported |
| --- | --- | --- | ---: |
| 1 | `turn-kd-36-gdd5fix1-b01-a1` | `d1b7a73b899a416a8914f4c563bdccfe` | 12 |
| 2 | `turn-kd-36-gdd5fix1-b02-a1` | `9315e84429c740d39a8da215d5f4e5d3` | 12 |
| 3 | `turn-kd-36-gdd5fix1-b03-a1` | `a683eb16dc2b4021b8674ca5a60f153e` | 12 |
| 4 | `turn-kd-36-gdd5fix1-b04-a1` | `d72419e87caf48faba681dce9b574e33` | 12 |
| 5 | `turn-kd-36-gdd5fix1-b05-a1` | `e2618306c3d04048bbee63b79aad0a42` | 7 |

The combined verdicts SHA-256 is `c70bce7a2c6d097aeb4367e6bfb77d2fcaa18a58f9f0f955be98c2e960bfb9f9`. The builder accepted them and the editorial binding and issued the receipt at SHA-256 `1da77319c1d719814f18b2fc10de715d837dd1a287804bd604e94e83ce128ee0`.

## Ledger check

The direct `check` with retained captures exited 1 with `refused: live ledger needs exactly one page row`. The live ledger has zero rows for the lesson and SHA-256 `92cc42667043349ac4c431aba12ba33e1bf607a1909b57bed57833e2738608f0`. The existing `check()` function returned `accepted: true` and `reasons: []` for an in-memory copy containing exactly one row for this lesson. The overlay SHA-256 is `5610b238cad179151dbfd3d4e6cfd1109e5ee95e1eb5f8c4f211c5317c1628d1`. The same check refused a receipt copy with GDD5-001 marked `CONTRADICTED`. The Prerequisites lead owns the live adoption row.

## Editorial, lab, and deployment

Gemini 4 Neon High approved the landed lesson bytes with 35/40 for teaching, 22/25 for practice and 26/26 guidance approvals. Its reply SHA-256 is `934a83918499d3d3c3e3a99baad1d2fa28c292a62d445b75e208fef5a330b58f`. The guidance record SHA-256 is `225b26fccbee693f1c08363f82ae99d31c3d2f7c1be5ac843a060168a4ed6820`. [Editorial record](2026-12-08-git-deep-dive-module-5-fix1-repair.md#independent-editorial) · [Guidance record](2026-12-08-git-deep-dive-module-5-fix1-guidance-editorial.json)

The successful main-push lab ran on the repair merge. Its artifact binds the lesson and proof SHA-256 `ad52430cb41443901aeb58470393f539862aa4e02b2a16690d27573285716ed8`. The verified archive contains 147 observations across 12 passing blocks, including all 89 learner statements and the successful assertion that only `project` remained registered before cleanup. Artifact 16161813459 has SHA-256 `2846a2468007b75191ba4d0047553be3059297ef63bb90e261aa0b997a84c22d`. [Main-push lab run and job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48045053211/job/147403964716)

The live lesson returned HTTP 200 and passed all five exact text checks. Pages deployed `0dccd3ba5a42fc726f6e0eb59645873b2c7ffbd2` with identical lesson bytes. The smoke record SHA-256 is `f8ce6fa1aa6867ac8eb97b370f496e9dd6a3f30f9a7890cfd94f7a091692edaf`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48045865870) · [Deployed smoke](2026-12-08-git-deep-dive-module-5-fix-round-1-deployed-smoke.json)
