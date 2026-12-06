# ZTT 0.10 source verification fix round 1

The source receipt builder issued a receipt for **What is the Cloud?**. The combined set records 89 supported, 0 unsupported, 0 contradicted, and 0 unreadable judgments across 89 claims. The page census found 0 omissions. [Combined verdicts](2026-12-06-zero-to-terminal-module-0.10-fix1-source-verdicts.json)

## Frozen inputs

- [Repair PR #4262](https://github.com/kube-dojo/kube-dojo.github.io/pull/4262) merged at `234487788406c155967dcc90aa5da09d009bdeb0`. The [lesson](../../../src/content/docs/prerequisites/zero-to-terminal/module-0.10-what-is-the-cloud.md) has blob `e47d47703b68e98543a34ec12c891dc79dabb30d` and SHA-256 `1d9d2ff4d9bb89655300621d9566e2f8037655d0d8b49d349fd3bf0013384eed`.
- The [seed](../../citation-seeds/prerequisites-zero-to-terminal-module-0.10-what-is-the-cloud.json) has SHA-256 `946a3570f00a01147119de30df66d4a8036660d12638cdd5ad20e71fa71b1328`. The parent seed has SHA-256 `41b56848ac3da3b1d48f9892e378e51f2252b82d64d2a0b64404c31244530ea3`. The [prior verdict set](2026-12-06-zero-to-terminal-module-0.10-round1-source-verdicts.json) has SHA-256 `accc48acba880c22e031800ac267fcbc4054ee7f569a0799c4b24f67e187a070`.
- Main reproduced the staged repair packet byte for byte with zero literal gaps, zero link gaps, and zero waivers. Packet SHA-256 is `b3b6d2b18c3bf66d7538ddd2a30adfb4ae06560a8a30a280d4ff3759ac553157`. The builder carried 18 supported judgments and scheduled 71 for reverification. All 70 retained web captures re-derived.

## Independent batches

All six batches used attested Gemini 4 Neon High (Google) on AGY and the same verifier identity. The route receipt supplies model attestation and omits the account identifier. At most two batches ran concurrently under the start order. They read the unpushed packet pin `f910b7326f0e9f68682b53db6620babde69df766` directly above main baseline `5ece3af68dd847563535bc0b33b5d65fa7d2330c`. The first batch checked the changed page ranges for omitted claims.

| Batch | Run nonce | Provider seconds | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `752379d6f6184fdc83051ad78c4a37a0` | 425.368 | 12 | 0 | 0 | 0 |
| 2 | `35581e9a25164dcda543e7694ad84725` | 558.983 | 12 | 0 | 0 | 0 |
| 3 | `d62a5085cf1e4757965d64a89705f80b` | 440.856 | 12 | 0 | 0 | 0 |
| 4 | `3726dae5a4a84f0e9fde0096197c9c2a` | 485.641 | 12 | 0 | 0 | 0 |
| 5 | `15e362b7993a4a5aa687d72f59655ee6` | 550.354 | 12 | 0 | 0 | 0 |
| 6 | `b3ea9c74c38d4a4eb563de6851a7ddc3` | 394.316 | 11 | 0 | 0 | 0 |

The combined verdict SHA-256 is `84065a6f36229ef4fde9f32ec98275286c3be8c367885735c574c8ec7b8ad60f`.

The builder accepted the full claim set. The canonical check accepted the receipt with SHA-256 `794406ff3d55d09f84552864f7610e8ad794e5d5832b894232d57d2d47ed6842`. [Source receipt](2026-12-06-zero-to-terminal-module-0.10-fix1-source-acceptance.json)

## Evidence at the lesson bytes

- Final editorial returned APPROVE on the same lesson bytes, scoring the lesson 33/40 and the lab 21/25. [Final-bytes repair record](2026-12-06-zero-to-terminal-module-0.10-fix1-source-repair.md)
- The hosted lab on the approved repair head passed all three required statements. Proof SHA-256 is `c7703720d2da96c55a4d3a7667b0c7a80fcf2dc0608f0dc482afdae501213369`. [Hosted lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47623826552/job/146000666615) · [Main lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47624692657)
- The [repair Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47624692647) succeeded. Canonical smoke matched the lesson bytes on the active deployment, returned HTTP 200, and found all five expected strings. Smoke SHA-256 is `3fef96f3a652d1a76c28975397073623a0090402d2e22b9f5c975b36314fb66e`. [Smoke record](2026-12-06-zero-to-terminal-module-0.10-fix1-deployed-smoke.json)
- The module verifier found no command-output arithmetic problems. Direct HTTP checks returned 200 for 38 of 52 source URLs. Thirteen NIST URLs returned 503 and the nano manual timed out on recheck. The retained captures re-derived for source verification.
