# ZTT 0.6 source verification, fix round 6

The [source receipt procedure](../source-receipt-procedure.md#3-fix-round-re-verify-only-what-changed) recorded 139 supported claims, zero unsupported claims, zero contradictions, zero unreadable judgments and zero omissions for “Git Basics.” The [source acceptance receipt](2026-12-05-zero-to-terminal-module-0.6-fix6-source-acceptance.json) passed the builder’s `check` with all 82 retained captures. The [complete verdict set](2026-12-05-zero-to-terminal-module-0.6-fix6-round-source-verdicts.json) preserves this round under #2278.

## Frozen inputs

- [Repair PR #4238](https://github.com/kube-dojo/kube-dojo.github.io/pull/4238) landed at `e91f9339e263559bfc6fe5c4ca7c326d77757eed`. The English page blob is `d9d7b88b1bc2222c38358ce0ae58681a503da363` and its SHA-256 is `acbc83f0edf03385600a020a46e7713c51b42db0e927eb0205edfd3a2091da33`.
- The [seed](../../citation-seeds/prerequisites-zero-to-terminal-module-0.6-git-basics.json) SHA-256 is `dc807abc76607a038cbf563bcbddc440afc8bb8769615cf0b85927a032e878d6`. The parent seed SHA-256 is `6e69693687b00887b610850edbcef0e3833cad6c0db1258a4a85d7c3e539ef0e`. The [parent verdict set](2026-12-05-zero-to-terminal-module-0.6-fix5-round-source-verdicts.json) SHA-256 is `6b3870aac0e083516b9aa849c5b993b5815ad8e6ba221b15662533ce785815d4`.
- Main’s builder reproduced the packet byte for byte. Its SHA-256 is `0eb4b1d14a8d4bd956e12472c80dcd73d4430fd3fe0d6a84f6a900129be2902b`. The #4177 literal and #4205 link checks found zero gaps or waivers. The module verifier passed T0.
- The packet binds 139 claims and 86 source snapshots. It carried 137 supported judgments, 124 from Google and 13 from xAI, and re-verified G06-063 and G06-118. Both candidate sets changed, so both new judgments are bound to different claim digests. The census used changed ranges. There were zero changed ranges, recorded omissions, removed claims or adjudications.

## Batch and result

The verifier was `grok-4.7-high`, xAI, outside the seed author's Anthropic family. Native Cursor attested `Grok 4.7 256K High` through `cursor-stream-json`. The accepted dispatch was read-only under parent `turn-kd-28-rounds2`. Its pushed pin `3febe057469e0ec7de54675c4b4af1132678e0e5` has the same tree as the repair merge.

| Batch | Task | Run nonce | Seconds | Supported | Unsupported | Omissions |
|---|---|---|---:|---:|---:|---:|
| 1 | `turn-kd-28-r2-ztt06f6-b01-r2` | `49af68d0203742cc871617ef2e09ba75` | 407.327 | 2 | 0 | 0 |

The first attempt `turn-kd-28-r2-ztt06f6-b01`, nonce `798962d776244ef883db79f8a9531b2c`, settled `done` on a separate branch. The dispatcher withheld its reply with `review_not_of_parent_branch`. The retry used the identical commit and batch packet on the registered branch. The aggregate Cursor meter read 5.022% at 21:42:50 UTC before the first attempt and 4.836% at 21:57:15 UTC afterward. It read 4.703% at 22:06:54 UTC before the retry and 4.497% at 22:19:25 UTC afterward.

G06-063 is supported by the captured Git documentation on removing a path from the index, creating a child commit and preserving a file in earlier history unless that history is rewritten. G06-118 is supported by the link on line 1011 and the title and slug in the target Networking snapshot `6c5af883901f537358939f8c2c8e68fbe1ebd8c9`. The seed binds that snapshot as a Git object.

The combined verdict SHA-256 is `6d26a8f6339c45dafd9600f20980dfe4cbe4ffc93ec7ba5ee0426e14dc502b52`. The source receipt SHA-256 is `04207f39f11386acffcc79b4f56fdeecf5db386b708822e37ff3505257af177b`. The builder returned `accepted: true` and zero reasons after rechecking the retained captures and overlaying the candidate receipt in a temporary ledger.

## Evidence at the page bytes

- The final editorial returned APPROVE on the same page bytes, 33/40 and 21/25, with zero material findings. [Editorial record](2026-12-05-zero-to-terminal-module-0.6-editorial-call4.md)
- The lab passed 82 of 82 required statements. Proof SHA-256 `f3f3b051bcc919acf0fde2a75b48358c893f2d70d561cbc97102d3ff9684227c`. [Lab run 47536927814](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47536927814/job/145726331664)
- The deployed lesson returned HTTP 200 and all seven expected strings at 21:50:20 UTC. The canonical smoke recorder matched the page bytes to the deployed commit and confirmed that the deployment stayed active through the fetch. [Pages run 47572654588](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47572654588) and [deployed smoke](2026-12-05-zero-to-terminal-module-0.6-fix6-deployed-smoke.json).

Whole-page acceptance remains a lead decision.
