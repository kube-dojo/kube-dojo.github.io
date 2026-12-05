# Fix-round source verification 4: prerequisites/zero-to-terminal/module-0.4-files-and-directories.md (receipt built)

This is the section-3 fix round of the [source receipt procedure](../source-receipt-procedure.md) for Zero to Terminal 0.4 "Files and Directories", run after the seed-only repair #4213 (#2278). **All 154 claims are SUPPORTED (4 re-verified, 150 carried), with no omissions and no verdict flip. The receipt is built, and the builder's `check` accepts it over the live ledger bytes with the retained captures.** This round does not accept the page: the lead records acceptance separately.

## Binding

- Page blob `dcb488241401d7f332aee993be53f1e7b3494660`, SHA-256 `5565e237148415a471a515c42e41f906ec1df25fbaa91b9846923210719db770`, unchanged on main since `bdf87dacca4be7eaf8bb60e75b47a9ec61898581`.
- Seed `docs/citation-seeds/prerequisites-zero-to-terminal-module-0.4-files-and-directories.json`, SHA-256 `32ad4488bdcd83a12af77f023aafee9f9f56516ade2abfd6dea6d0fc7660327a` (landed by #4213 as `455e603263cf1fd3141daf82ef2a31a51f457b79`), 154 claims, 45 sources. Its parent is seed `8696828d…` (the seed at `bdf87dacc`), whose complete set is [`2026-12-05-zero-to-terminal-module-0.4-fix3-round-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.4-fix3-round-source-verdicts.json) (SHA-256 `be4fd339…`).
- Packet SHA-256 `acd8eae91d1cbc905719c5c2b1cefb41bfdfc583ae05581f63ee2f4f14eaf29c`. It equals the repair's packet. Main's builder, with the literal check of #4177 and the link check of #4205, rebuilt it byte-identically at `455e6032` and again at `1fc3d90b`, and exited 0. The round re-verified 4 claims, all `source_changed`, and carried 150. No claim was removed. The census scope is `changed` with no changed ranges, because the page bytes did not change.
- Combined verdict SHA-256 `2c24597dd57e8f6d1d5fa5dad74cc8c373146bc81c5144bc1cc90b60f2f96b69`. Receipt [`2026-12-05-zero-to-terminal-module-0.4-source-acceptance.json`](2026-12-05-zero-to-terminal-module-0.4-source-acceptance.json), SHA-256 `d269aeff2dc1baf5870ae7e95640a654c89839c9be97a3359bd4030e41f30938`.
- Run identity: parent task `turn-kd-26-zttround2`. The verifier was AGY `gemini-4-neon-high` (family google), read-only, with the same prompt as the 0.6 round (SHA-256 `75bbd4e3…`). Google is outside the seed author's family (openai) and the repairer's family (anthropic).

## Batch attempts

| Attempt | Task | Run nonce | Pin | Seconds | Result | Used |
|---|---|---|---|---:|---|---|
| Batch 1 | `turn-kd-26-zttround2-r04-b01` | `672f44c7e64f4d14bcbd0069422972fb` | `25f2fd4e`, a local commit never pushed (tree equal to main `455e6032`) | 227.6 | `result_unavailable: head_moved` | no: `reply_unreadable` |
| Batch 1, rerun | `turn-kd-26-zttround2-r04-b01-r1` | `5d851632b6244e33a739c1027c836a75` | `4187350c` (tree equal to main `1fc3d90b`) | 275.2 | 4 S, 0 omissions | yes |

The first attempt settled `done`, but the dispatcher released no reply: it gives a verifier's reply to its parent only while the parent's worktree HEAD equals the verifier's pinned head, and this task's HEAD was then the head of #4215. A `reply_unreadable` attempt is retryable, so batch 1 was rerun from the identical batch packet (SHA-256 `47f94bef…`) with the same verifier and prompt, on a pin that was this task's HEAD and pushed branch tip until the reply was collected. The rerun reply's SHA-256 equals the dispatcher's `result_sha256` (`79820afb…`).

| Claim | Line | Reason | Prior verdict | Verdict |
|---|---:|---|---|---|
| ZTT04-001 | 2 | `source_changed` | SUPPORTED | SUPPORTED |
| ZTT04-003 | 6 | `source_changed` | SUPPORTED | SUPPORTED |
| ZTT04-ED3-200 | 202 | `source_changed` | UNSUPPORTED (adjudicated in fix round 3) | SUPPORTED |
| ZTT04-223 | 586 | `source_changed` | SUPPORTED | SUPPORTED |

ZTT04-ED3-200 is the one negative of fix round 3. The repair added candidates (`inode(7)` and two POSIX chapters) beside POSIX `ls`, so its claim digest changed; a verdict change at a new claim digest is not a flip.

## Receipt and check

`receipt` (with `--captures-dir` over the 40 retained captures of the repair's archive) exited 0. `check` with the same captures returned `accepted: true`, `reasons: []`, `raw_byte_verification`: "performed against the retained captures, including redaction re-derivation", over live ledger SHA-256 `6efd2f7e7a3cfec3e6e7b1ccd865224fa4ac56d7b145fa119e4c06a20cb50fd6`. A negative control (the same receipt with ZTT04-001 set to UNSUPPORTED) made `check` refuse: `{"status": "claim_verdict", "retryable": false, "detail": "claim ZTT04-001 is not SUPPORTED (UNSUPPORTED)"}`.

## Evidence for the lead

- Editorial: [`2026-12-05-zero-to-terminal-module-0.4-fix3-editorial.md`](2026-12-05-zero-to-terminal-module-0.4-fix3-editorial.md) on main binds page blob `dcb48824` (Neon, `APPROVE_WITH_NITS`, 33/40 and 21/25).
- Lab: **Lab proofs on kind** run 47511977352, success at `07c0f8fcec09ed445aec1e98489157d37ea2ee00` (the approved head of #4206, page blob `dcb48824`).
- Deployed smoke: [`2026-12-05-zero-to-terminal-module-0.4-fix4-deployed-smoke.json`](2026-12-05-zero-to-terminal-module-0.4-fix4-deployed-smoke.json), recorded by this task from Pages run 47524029371 (main `1fc3d90b`): HTTP 200, 4 of 4 checks, page digest `5565e237`. The earlier Pages run 47513089548 deployed `bdf87dacc`; its smoke record is not on main.

## Residual

ZTT04-001, ZTT04-003 and ZTT04-223 cite the Module 0.5 page as blob `0acd3d610094b5acc72712d709906159cbe1f78b`, its bytes before #4214. Main's 0.5 page is now `c6fb3328`. The receipt binds the cited blob and `check` accepts it at main `1fc3d90b`; the next 0.4 reseed rebinds the sibling and re-verifies those three claims. Owner: the next 0.4 page or seed change.
