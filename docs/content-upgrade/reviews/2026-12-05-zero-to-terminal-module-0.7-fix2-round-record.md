# ZTT 0.7 source verification, fix round 2

The [source receipt procedure](../source-receipt-procedure.md#3-fix-round-re-verify-only-what-changed) recorded 185 supported claims, zero unsupported claims, zero contradictions, zero unreadable judgments and zero omissions for “What is Networking?” The [source acceptance receipt](2026-12-05-zero-to-terminal-module-0.7-fix2-source-acceptance.json) passed the builder’s `check` with all 54 retained web captures. The [complete verdict set](2026-12-05-zero-to-terminal-module-0.7-fix2-round-source-verdicts.json) preserves this round under #2278.

## Frozen inputs

- [Repair PR #4239](https://github.com/kube-dojo/kube-dojo.github.io/pull/4239) landed at `f46d94c6b263eaa1ed699a3dbdd029cd7a5f305c`. The English page blob is `a71b904b0b4e766e299c2dce00a81dc18a600434` and its SHA-256 is `0f893d2c49113a00f0056b6475fbf37308eb07c2e71a028d85bd16bdd1c0acaa`.
- The [seed](../../citation-seeds/prerequisites-zero-to-terminal-module-0.7-what-is-networking.json) SHA-256 is `5bd99fb380d0f5547ed9ed9a908941d52a44eb452e4f257a6a5252d09172cf15`. The parent seed SHA-256 is `14fa7ad54b14d5152f4c352c897b75770a6bf30372114b105516a30828d95938`. The [parent verdict set](2026-12-05-zero-to-terminal-module-0.7-fix1-round-source-verdicts.json) SHA-256 is `a8dd2f3ba52370ab785a25fe7af9ba1e9f83824583021daba49bc14e5487377c`.
- Main’s builder reproduced the packet byte for byte. Its SHA-256 is `a67198c91650f04300c15a565e8b4bc17426ca0452bb7a090e5dd1ee328a37ae`. The #4177 literal and #4205 link checks found zero gaps or waivers. The module verifier passed T0.
- The packet binds 185 claims and 62 source snapshots. It carried 167 supported Anthropic judgments and re-verified 18 claims, one touched and 17 with source changes. The first batch censused lines 719–721. All 18 new judgments bind changed claim digests. The builder found zero open flips, removed claims or adjudications.

## Batches and result

Both accepted batches ran read-only on native Claude Opus 5.5, Anthropic, account a, outside the page and seed authors’ OpenAI family. Their pushed pin `6c7ce64e302d5fe2511769ee4010d231463a7520` has the same tree as the repair merge. The parent recorded source verification under `turn-kd-28-rounds2`.

| Batch | Task | Run nonce | Seconds | Supported | Unsupported | Omissions |
|---|---|---|---:|---:|---:|---:|
| 1 | `turn-kd-28-r2-ztt07f2-b01-r3` | `6b977acaaf33401b9531ed7d2deb8982` | 126.940 | 12 | 0 | 0 |
| 2 | `turn-kd-28-r2-ztt07f2-b02-r3` | `99e07a98b5d74998b498cf9116949b0f` | 219.915 | 6 | 0 | 0 |

The first attempt for each batch used `judgments` in place of `claims`. The second put citations at the top level of the claim rows. The third supplied the required nested `source` objects after the prompt included the exact object shape. The archive retains all attempts. Only the two schema-valid replies entered the verdict set, and their bytes matched the dispatcher’s SHA-256.

N07-184 is supported. The repaired closing link describes server roles and SSH access. The pinned Module 0.8 lesson defines a server, explains an encrypted remote shell and documents the basic connection. The linked title and slug match the destination.

The combined verdict SHA-256 is `10da65c18fcb4ccda98cc2267e476b2c471fa6d15ab64c49329eb5ef2d0d68bc`. The source receipt SHA-256 is `b4f89f5173f063151b5b0a9894086514c6a6c96c597e454479135822ddc0c5c0`. The builder returned `accepted: true` and zero reasons after rechecking the retained captures and overlaying the candidate receipt in a temporary ledger.

## Evidence at the page bytes

- The final Claude Opus 5.5 editorial `turn-kd-28-ztt07fix3-editorial` ran on account a in native Claude Code on repair head `8e243885b04e8a9799c258a050dfa394e6ed85ca`, which has the same page SHA-256 as the repair merge. It returned APPROVE_WITH_NITS, 34/40 and 21/25, with zero material findings. The archived reply SHA-256 is `fffb4e0652c2d015e0c8cbddece34685d80e8faa9a3df9657550b3f69e5c71a0`.
- The lab passed 12 of 12 required statements. Proof SHA-256 `5e74d9e4da4ae143e921b3ded25ed2bdea70b462e56a3e14b8f97f0538812df0`. [Lab run 47571700643](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47571700643/job/145835781886)
- The deployed lesson returned HTTP 200 and all six expected strings at 21:59:13 UTC. The canonical smoke recorder matched the page bytes and confirmed that the deployment stayed active through the fetch. [Pages run 47572926648](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47572926648) and [deployed smoke](2026-12-05-zero-to-terminal-module-0.7-fix2-deployed-smoke.json).

Whole-page acceptance remains a lead decision.
