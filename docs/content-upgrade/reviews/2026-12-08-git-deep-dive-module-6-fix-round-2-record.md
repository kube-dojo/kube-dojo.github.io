# Git Deep Dive 6 source fix round 2 (#2278)

The source receipt passed. Claude Opus 5.5 supported all nine reopened claims and found zero omissions in the whole-page census. The combined verdicts support all 139 claims, including 130 carried judgments and all 107 advice premises. There were zero unsupported, contradicted or unreadable judgments and zero verdict flips. [Source receipt](2026-12-08-git-deep-dive-module-6-fix-round-2-source-receipt.json) · [Combined verdicts](2026-12-08-git-deep-dive-module-6-fix-round-2-source-verdicts.json)

## Frozen inputs

The seed-only repair landed in PR #4521 at `a6fb035074928527da799fc161b0a249df329260`. GPT-6.2 Sol (OpenAI, Codex) prepared and repaired the English lesson. The lesson retains Git blob `bcd4710e50c609884dba6f9f445c9432328530ca` and SHA-256 `d77d2c54286b7fcbd97bcf4e45b7e3881d906d83d17d260be65042235b34d7e8`. The repaired seed SHA-256 is `1e689382994bf402e100e16cf0cdb9b6c71823bfe712311620ae762ae9ec1723`. [Landed repair and class census](https://github.com/kube-dojo/kube-dojo.github.io/pull/4521) · [Canonical seed](../../citation-seeds/prerequisites-git-deep-dive-module-6-troubleshooting.json)

Main's builder used parent seed SHA-256 `75df4b83d93a7832e8e9b0b695f0c637cd40b2852cb158b6b4c01df3be80cabb` and prior verdict SHA-256 `29a4b49e152aa06bf4ace5b1c58519fb4136d1236b3874016fe4a1915307928c`. It reproduced packet SHA-256 `d2c03387d3e04afb8b1dc052a67f0d886de3c7aafff296adf3a48b0da474f66c` from the landed bytes. The prior omission triggered the whole-page census. Eight claims reopened because their candidate sources changed, including the updated snapshot behind the next-module link. One claim was added at line 113. [Fix round 1](2026-12-08-git-deep-dive-module-6-fix-round-1-record.md)

## Validated source batch

Claude Opus 5.5 (Anthropic, native Claude Code) supplied the verdicts at high effort, using the same verifier identity as round 1 and fix round 1. The reduced packet SHA-256 was `317e8eb03e486028d110e78205036bda72db7a73926323d54ca608c7d78ce704`, held at unpublished commit `35c17c4d65644c952210062f84070542172c16c1`. Validation checked the attested model and pin, reply and packet digests, exact claim membership and every cited snapshot digest and literal quote before counting the reply.

| Batch | Task | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-37-gdd6fix2-b01a` | `fc66bc3790f849d0bee19d046ac1c1d7` | 9 | 0 | 0 | 0 |

| Prior gap | Verified disposition |
| --- | --- |
| BRE start anchor, GDD6-075 | The captured regex manual defines the start anchor used to indent the fixture lines. GDD6-074 also has direct evidence for both anchors in the fixture edits. |
| BRE end anchor and pickaxe dialect, GDD6-077 | The regex manual defines the end anchor and the extended-regex quantifier. Git v2.56.1 compiles both pickaxe regex modes with `REG_EXTENDED`. The source batch also confirmed the relevant examples and predictions. |
| Plain blame attribution, line 113 | GDD6-104 binds the last-modifier behavior from the Git blame manual and the implementation's opt-in whitespace handling. An independent scratch Git control attributed the reindented line to the reindent commit. |

## Receipt and ledger check

`merge-batches` wrote verdict SHA-256 `d17021df3b4193ccd0fa9d03cbb1a056415a18ae443552d276c68e9bc8b4593a`. `receipt` replayed 59 retained upstream captures and wrote receipt SHA-256 `cbb691fecb811002456d5b237d0e7e2e498dc84ddff0fa0ee8d4e2de4f58fd56`. [Source receipt procedure](../source-receipt-procedure.md)

The direct `check` exited 1 with `refused: live ledger needs exactly one page row`. Main at the repair merge held zero matching rows in ledger SHA-256 `4042a2efd94279e67befcdd1a9c42e56da2f7a16e2619877c7f7f5b0155a52e7`. The existing `check()` returned `accepted: true` and `reasons: []` with that ledger's in-memory copy containing a single row for this lesson. The overlay SHA-256 was `aea314ef31d1ab4a75868743884dced8e97a14378a80939eef276b5ffdc890be`. The same check refused a receipt copy with GDD6-104 marked `CONTRADICTED` with reason `claim_verdict`. The Prerequisites lead owns the live adoption row. [Ledger check precedent](2026-12-07-kubernetes-basics-module-1.8-fix-round-2-record.md#receipt-and-ledger-check)

## Editorial, lab and deployment

Gemini 4 Neon High's final editorial carries on identical lesson bytes and 35 identical guidance records. It scored 36/40 for the lesson and 22/25 for the lab, with every dimension at least four. The guidance editorial SHA-256 is `c1021c4a65f01038f8616e3e2e8755580d919e7518011e47204993f7450a3539`. [Final editorial](2026-12-08-git-deep-dive-module-6-fix-1-repair.md#final-editorial) · [Guidance editorial](2026-12-08-git-deep-dive-module-6-fix-1-guidance-editorial.json)

The successful main-push lab ran at `d8294995cd270b00025f10ff7146a9a20de43faa` on Git 2.56.1 with the same page and proof bytes. The proof SHA-256 is `4e6249573c975a6cb12bda91c2f1bb4354c3a7a56cee901503830dd8996e1b2e`. Seven required blocks, 52 learner statements and 48 state assertion entries passed. The source receipt uses upstream sources for its Git claims. [Hosted lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48081495310/job/147530465572)

The Pages deployment at the repair merge succeeded. The live lesson returned HTTP 200 at `2026-12-08T17:33:39.578553+00:00` and passed all five checks. Its HTML SHA-256 is `c4db23a0d010c96ff63f3396fc2c41cbdbfb4c6d1bbb6cbfe5ec95022c17590f`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48118244592) · [Deployed smoke](2026-12-08-git-deep-dive-module-6-fix-round-2-deployed-smoke.json)
