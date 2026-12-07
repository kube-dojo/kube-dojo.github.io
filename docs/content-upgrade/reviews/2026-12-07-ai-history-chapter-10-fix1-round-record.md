# AI History Chapter 10 source verification, fix round 1

The source verifier supported all 53 claims in **The Imitation Game**. It reported zero unsupported, contradicted or unreadable claims, zero omissions and zero verdict flips. The receipt builder accepted the full set. The acceptance check passed with a path-only Chapter 10 row in memory. The live ledger has no row for this chapter at the checked commit.

## Reviewed bytes

The chapter at repair merge `f4827a0d0f60d39d2dd8ad6e07328188dd40b44d` has blob `5602e1b1547aae2cd8c44d4a0104ec3cabffd94e` and SHA-256 `eff1c38deb9e76c044733a3fa643d31604de0e038fcd49b40142a3597289bbbc`. The [canonical seed](../../citation-seeds/ai-history-ch-10-the-imitation-game.json) has SHA-256 `92f2e5aff497c4c27a8e676cec5de01c6bd731b44d62d3cf8350fca5726f04c6`. The final chess passages explain what the operator does and cite Stanford Encyclopedia §2.2. [Repair PR](https://github.com/kube-dojo/kube-dojo.github.io/pull/4370) [Recorded approval](https://github.com/kube-dojo/kube-dojo.github.io/pull/4370#issuecomment-7490976081)

Main's packet builder matched the reviewed packet at SHA-256 `04e8ca1721a2fb4c522f5793965938a9db18f7a594a05b92819502ce8448f791`. The parent seed has SHA-256 `b2571228805bb08db9f417915a3d3c3ceb539535b45490c57dbe15937cd00417`. All 50 prior claims reopened, three were added and zero carried. Batch 1 checked all 115 page lines for omitted claims. [Prior verdict set](2026-12-07-ai-history-chapter-10-round1-source-verdicts.json)

## Independent verification

Five sequential read-only calls used Gemini 4 Neon High through AGY on the same unpublished pin `3cf05c8c42de06b435211f1a907e29cc07f2a605`. Every wait record returned `done`, attested `gemini-4-neon-high` via `agy-stream-json` and recorded removal of its worktree. The runner validated each reply's packet fields, snapshot digests and literal quotes.

| Batch | Task | Run nonce | Started UTC | Finished UTC | Duration (s) | Supported | Unsupported | Contradicted | Unreadable | Omissions | Sealed reply SHA-256 |
| ---: | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 1 | `turn-kd-34-aih10land-b1a1` | `4a662ad04b04466dbd6ea94010a3a471` | 2026-12-07T17:52:08.310208+00:00 | 2026-12-07T17:59:36.619730+00:00 | 439.741 | 12 | 0 | 0 | 0 | 0 | `a08253a14719024f6b389c3bbb2ee680af7632f8bd679b9d22228c506e552816` |
| 2 | `turn-kd-34-aih10land-b2a1` | `2bf1f8da9ba540a0bb5d03c133880385` | 2026-12-07T18:00:58.873972+00:00 | 2026-12-07T18:06:45.897181+00:00 | 335.444 | 12 | 0 | 0 | 0 | 0 | `fd69e37e1dbb5a03555788a1d45e57f8aa139822f50c792373e2e363e3a69a1c` |
| 3 | `turn-kd-34-aih10land-b3a1` | `d0fe59ee7a3847df9a78c79131ce93cf` | 2026-12-07T18:08:01.842546+00:00 | 2026-12-07T18:22:22.293405+00:00 | 851.009 | 12 | 0 | 0 | 0 | 0 | `4844cf79fee72d64c010ecb5580639922b59ea297a04a49b1e4ff97a0a0087b2` |
| 4 | `turn-kd-34-aih10land-b4a1` | `d12062532be74494b7fb1353ba0c3924` | 2026-12-07T18:23:32.771243+00:00 | 2026-12-07T18:34:22.798466+00:00 | 641.328 | 12 | 0 | 0 | 0 | 0 | `535e446a89f41f3b818ae4d24335440336c25b241cedcc01abc9274f221fd060` |
| 5 | `turn-kd-34-aih10land-b5a1` | `f2cd286806dd401d8f685dc5e502393f` | 2026-12-07T18:35:37.535501+00:00 | 2026-12-07T18:39:12.040538+00:00 | 205.238 | 5 | 0 | 0 | 0 | 0 | `d043a38c69f09a15fc93476f7fe86ce41de94837c280f1a2414af00b69c47aae` |

The two original paper-machine claims, `CH10-010` and `CH10-017`, and the Sources entry `CH10-035` are all supported. The verifier confirmed the advice label for `CH10-033` and supported all three declared premises. The exact-page editorial scored 26/30 with every dimension at least 4/5 and zero material findings. It independently approved `CH10-033` on these bytes. The editorial reply SHA-256 is `7df0f55d3aeaf8aaddf2ec75a9f75176fab8c8df1e2d73afc97b224b1b949b3b`. The guidance record SHA-256 is `71dcc18857ebdacfad6c6a91d2bf68b27b819d5f14a19344b773cbe68df6f9ee`.

## Receipt and ledger check

The [verdict set](2026-12-07-ai-history-chapter-10-fix1-source-verdicts.json) has SHA-256 `c2b60f1b5d1c3d02e97733667275c6f6d847fd01c5a988fd85dead0a07841d31`. The [source acceptance receipt](2026-12-07-ai-history-chapter-10-fix1-source-acceptance.json) has SHA-256 `00f21044749d0726613ff4ca257d083aa4ecffaff3b728467f651322739f58f5`. The receipt covers 53 of 53 claim IDs and retains all five verifier bindings. `verify_retained` replayed all 14 captures successfully. The verification used TruffleHog 3.99.0, matched to the Fleet workflow pin.

The direct `check` exited 1 with `refused: live ledger needs exactly one page row`. Main at `7858433c9ee22f6daa972d66093b53c433ccacb3` has zero Chapter 10 rows and ledger SHA-256 `dadf66f1ba137270f3f03d535b070cec3e176304815469d4d073fcb5fde1794e`. The same `check()` function accepted the receipt with the retained captures and one in-memory row containing only the chapter path. It reported an empty reasons list and overlay digest `sha256:3ff0cf424d3e6fb4d93fb4bcdd95f85515652645153ee1ee310b380ad8282b13`. A scratch copy of the receipt with `CH10-001` set to `CONTRADICTED` was refused. The lead owns the live row and its direct check. [First-adoption check precedent](2026-12-07-kubernetes-basics-module-1.2-fix3-round-record.md)

The overlay probe used `.venv/bin/python -` with `KUBEDOJO_TRUFFLEHOG` set to the pinned scanner. It called `scripts.quality.build_source_receipt.check(root, seed, candidate, captures)` for the receipt and the negative control. The probe supplied the single row by intercepting reads of the ledger file and verified that the file's bytes were identical before and after. The negative control returned `claim CH10-001 is not SUPPORTED (CONTRADICTED)`.

## Live page

The [deployed smoke](2026-12-07-ai-history-chapter-10-fix1-deployed-smoke.json) matched the reviewed page digest. The public route returned HTTP 200 and passed all five checks, including the revised chess sentence and the paper-machine source link. Chapter 10 is a historical narrative with no lab. [Pages run 47883894327](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47883894327) [Live chapter](https://kube-dojo.github.io/ai-history/ch-10-the-imitation-game/)

Refs #2289. [Standing reviewed line-budget exception](https://github.com/kube-dojo/kube-dojo.github.io/issues/2289#issuecomment-7479976992)
