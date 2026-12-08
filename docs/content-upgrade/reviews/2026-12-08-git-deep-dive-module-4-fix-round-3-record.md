# Git Deep Dive 4 source fix round 3

The source receipt passed. Of 112 claims, all 112 are supported: 92 carried from earlier rounds and 20 re-verified in this round, all supported, with no omission in the changed-context census, no flip and no unreadable judgment. All 7 judged premises of the one re-verified advice claim (GDD4-052) were supported. [Source receipt](2026-12-08-git-deep-dive-module-4-fix-round-3-source-receipt.json) · [Combined verdicts](2026-12-08-git-deep-dive-module-4-fix-round-3-source-verdicts.json)

## Frozen inputs

The repair landed in [PR #4507](https://github.com/kube-dojo/kube-dojo.github.io/pull/4507) at `7f00b1dab3149c0cd0f17bd67574e2d136047f0b`. The English lesson has Git blob `6218931a26b581b440d60452818b2d0b9e250bf2` and SHA-256 `750e38ed5f70238ccdb8e773adbed91efc6c0603481daa267fb0be035e78f485`. The canonical seed SHA-256 is `90855d166088bef82c2c33eb443a3657d94c797870dc3658a9af44b7c5d0fae5`: 112 claims, 20 of them advice, with 50 upstream captures. Claude Opus 5.5 (Anthropic) prepared the page, the repair and the seed. [Repair record](2026-12-08-git-deep-dive-module-4-fix-3-repair.md) · [Canonical seed](../../citation-seeds/prerequisites-git-deep-dive-module-4-undo-recovery.json)

Main's `build_source_receipt packet` used the parent seed SHA-256 `5b45608b31083a773c05d14059f449b6655ac326ec08cc69dbc6bd922fa3ec2c` and the fix-round-2 verdicts SHA-256 `984f4a3b2352c93c05f7a1ef3353256e167f50e3c99c64f10c83e2f305fcf2ba`. The packet SHA-256 is `2d3ebb177f716fbecec7822fd4295b2c90a3ccc7547c5a039eb284e6894f825a`. It carries 92 judgments and re-verifies 20 claims: 15 `source_changed` and 5 `affected`. Fix round 2 reported no omission, so the census scope is `changed`: lines 205 to 248, section 5, where both repaired lines sit. The builder's plan made two reduced packets of 12 and 8 claims, both on unpublished Git pin `d85810b0366a7fcdba19a14a63c882f23495650f`; batch 1 carried the changed-context census. [Fix round 2 record](2026-12-08-git-deep-dive-module-4-fix-round-2-record.md) · [Source receipt procedure](../source-receipt-procedure.md)

Gemini 4 Neon High's final editorial (task `turn-kd-37-gdd4fix3-ed2`) approved these page bytes with 36/40 for the lesson, 21/25 for the lab and 20 of 20 guidance claims; the receipt binds that guidance editorial record. [Final editorial](2026-12-08-git-deep-dive-module-4-fix-3-final-editorial.md) · [Guidance editorial record](2026-12-08-git-deep-dive-module-4-fix-3-guidance-editorial.json)

No claim uses `lab_run` evidence. Main-push lab run `48084748993`, job `147542134829`, concluded `success` at `7f00b1dab3149c0cd0f17bd67574e2d136047f0b`. The Git Deep Dive 4 proof passed 10 of 10 blocks and 72 of 72 statements at the landed page bytes and proof SHA-256 `770b7d0eadf94c116166b4d9b113492ffc596b602d92472d8eeaad11ed7c19d6`. [Lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48084748993/job/147542134829)

The lesson returned HTTP 200 at `2026-12-08T15:00:08.716641+00:00` from the active successful Pages deployment at head `7f00b1dab3149c0cd0f17bd67574e2d136047f0b`. All five smoke checks passed: both clauses of the repaired conflict sentence, the repaired `git log --oneline` answer, the setup's `git rev-parse --local-env-vars` and the next-module link. The HTML SHA-256 is `98ce4ec8a77fde706537da33a929ae3592a43e9c770cc5ba134865a4adfd5a0a`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48084749090) · [Deployed smoke](2026-12-08-git-deep-dive-module-4-fix-round-3-deployed-smoke.json)

## Validated batches

Both batches used `gpt-6.2-sol` (OpenAI) through Codex at high effort, read-only, the same verifier identity as round 1 and fix rounds 1 and 2, as attested by each dispatch record. The verifier family is outside the author's family. Both ran at once. The first batch started at 14:47Z and the last finished at 14:57Z on 2026-12-08. The runner validated packet bindings, assigned claim IDs, the attested model and pin, and every cited source before counting each reply: candidate URI, snapshot digest equal to the packet, literal quote and locator, for judgments and premises alike. Every batch passed on its first attempt.

| Batch | Task | Run nonce | Seconds | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-37-gdd4fix3-f3b01a` | `f1d39ce2668248a183e843c49f55036b` | 565 | 12 | 0 | 0 | 0 |
| 2 | `turn-kd-37-gdd4fix3-f3b02a` | `90fbe8a15d764376be3a43eeea099449` | 449 | 8 | 0 | 0 | 0 |

Every re-verified claim whose claim digest is unchanged kept its earlier verdict, so there is no flip to adjudicate. GDD4-050 and GDD4-053, the two fix-round-2 negatives, changed wording or candidates and were judged afresh: both are supported.

## Receipt and ledger check

`merge-batches` wrote combined verdicts with SHA-256 `4e0c94326f809abd6d3312af9bee6ee23b5638e98c198db506d2380b8cd1a32f`. `receipt`, given the retained captures and the guidance editorial record, replayed all 50 retained upstream captures (the seed has no redacted source) and wrote the receipt with SHA-256 `a039eea5cd8eaaaa8c83e47463ea5c6553a2fd53c7f4a0416a4c22d1371ebe77`. The direct `check` with retained captures exited 1 with `refused: live ledger needs exactly one page row`: main at `7f00b1dab3149c0cd0f17bd67574e2d136047f0b` has no row for this lesson, and its ledger SHA-256 is `138dd5a3f15401cc36c60df0b363d9a137b95a671aba050a7eebfefee6f27982`. The unchanged `check()` function, given those ledger bytes with one in-memory row for the lesson path (overlay SHA-256 `32a027f530357a42ed1daac2914ace699ecd27d5333ac4ac12f2f3f9ff6b28ec`), returned `accepted: true` and `reasons: []`, with raw-byte verification against the retained captures. The same check refused a receipt copy with GDD4-001 set to `CONTRADICTED` (`claim_verdict`). No ledger row is committed; the Prerequisites lead owns the live adoption row. [Precedent for the overlay check](2026-12-07-kubernetes-basics-module-1.8-fix-round-2-record.md#receipt-and-ledger-check)

## Finding classes

None. The round has no negative judgment, no negative premise and no omission.
