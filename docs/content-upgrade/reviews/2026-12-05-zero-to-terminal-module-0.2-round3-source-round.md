# Source round 3 (section-3 fix round): prerequisites/zero-to-terminal/module-0.2-what-is-a-terminal.md (landed bytes, not accepted)

Fix round for Zero to Terminal 0.2 at the bytes #4181 landed (#2278), with the round-2 set as the prior set (procedure section 3). The round is complete, every verdict flip is adjudicated, and the combined set refuses a receipt, so the page is **not** source-accepted. The combined verdicts are committed next to this record as [`2026-12-05-zero-to-terminal-module-0.2-round3-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.2-round3-source-verdicts.json); they are the complete prior set for the page's next fix round.

## Binding

- Page blob `f2f3c2fa1f3edf48891f51d223aea3da28f7adf0`, SHA-256 `7930d30a4abc5827e84ec0a4962dfcabed0209a7c030c7bff1a3951133990638`, on main since `bbf172a0269d53e48c58531dd30acf43541934f2`.
- Seed `docs/citation-seeds/prerequisites-zero-to-terminal-module-0.2-what-is-a-terminal.json`, `sha256:5eb1c2aaa493219517d3c2403b1ff57d7ee7f10e8cb7b42c4f22c638548cdc72`, 176 claims, 86 sources; parent seed `sha256:e2de4795…`.
- Prior set: [`2026-12-05-zero-to-terminal-module-0.2-round2-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.2-round2-source-verdicts.json).
- Packet `sha256:dfb2c9f93807d6a02e752fb864729f88f4ceb7b768574ad0491fc5fabb51809f`: census scope `page`, removed IDs T02-086, T02-098, T02-120, T02-168, T02-173, 136 claims re-verified, 40 carried.
- Run identity: parent task `cto-fa49-ztt02fix-opus`. Verifier for every batch: AGY `gemini-4-neon-high` (family google), read-only, pinned to `dbd6dc2306c6f3c4545153c08ad5e0c30a3fc19d` on the task's own branch, whose tree equals main `bbf172a0`. Seed author family: openai (repair: anthropic).

## Batches

| Batch | Task | Run nonce | Claims | Seconds |
|---:|---|---|---:|---:|
| 1 | `cto-fa49-ztt02fix-opus-r03-b01` | `7b066b9605b144d7bae25da8a17ec0a6` | 12 | 426.7 |
| 2 | `cto-fa49-ztt02fix-opus-r03-b02` | `60ebfa85173f41199e3e84638d6d6513` | 12 | 442.6 |
| 3 | `cto-fa49-ztt02fix-opus-r03-b03` | `7114b210d66245c48fcb956e41cdc750` | 12 | 361.4 |
| 4 | `cto-fa49-ztt02fix-opus-r03-b04` | `37362dee5a814301a606f9457322d642` | 12 | 423.4 |
| 5 | `cto-fa49-ztt02fix-opus-r03-b05` | `9351774fa3a14cdab658e16166881c7d` | 12 | 425.1 |
| 6 | `cto-fa49-ztt02fix-opus-r03-b06` | `5af1788f683449cba68bb59b9b2e75a7` | 12 | 495.9 |
| 7 | `cto-fa49-ztt02fix-opus-r03-b07` | `b20ea53598ae46068f0840b40f3c2e68` | 12 | 352.5 |
| 8 | `cto-fa49-ztt02fix-opus-r03-b08` | `104f84277fd5443d9d5b32f3fd71f237` | 12 | 341.2 |
| 9 | `cto-fa49-ztt02fix-opus-r03-b09` | `449e2c26bf584eacaec0c7b65ac94a5c` | 12 | 498.9 |
| 10 | `cto-fa49-ztt02fix-opus-r03-b10` | `612bd749173448fe8e9239a5b827a0f6` | 12 | 185.5 |
| 11 | `cto-fa49-ztt02fix-opus-r03-b11` | `1d8509fb2a6741e39bca7823924e9126` | 12 | 228.3 |
| 12 | `cto-fa49-ztt02fix-opus-r03-b12` | `43eef73640e741cb9753fe01f6486c43` | 4 | 98.0 |

## Result

176 claims: 172 SUPPORTED, 4 UNSUPPORTED, 0 CONTRADICTED, 0 UNREADABLE; 0 omissions from the whole-page census in batch 1. All four round-2 negatives and the 30-line Sources omission class are closed: the rewritten and new claims are SUPPORTED.

| Claim | Line | Verdict | Gap |
|---|---:|---|---|
| T02-014 | 57 | UNSUPPORTED (adjudicated) | GUI row of the strengths table. The adjudication (the recorded verdict) found all four strengths, including "drag-and-drop work", the repetition weakness and the beginner signal supported, and no admitted source for two weaknesses: "documenting every click" and "remote text-only servers". The batch-2 pass, kept in the task archive and not in the combined set, had also flagged "drag-and-drop work". |
| T02-015 | 58 | UNSUPPORTED (adjudicated) | Terminal row of the strengths table. The adjudication found every facet supported, including "visual editing" as a weakness, except one strength: "repeatable troubleshooting". The batch-2 pass had also flagged "visual editing". |
| T02-089 | 301 | UNSUPPORTED | Recovery paragraph (touched by editorial nit 7, so re-verified on its own). No admitted source says an error's first line names the command, sorts errors into spelling, permissions, missing files or incomplete input, or recommends keeping the message visible instead of clearing the screen. |
| T02-090 | 305 | UNSUPPORTED (adjudicated) | "Prefer a reversible next step" paragraph. Its four practice rules (ask before acting, copy a message before clearing, wait for the prompt before pressing more keys, prefer reversible steps) are advice that no admitted source states; the sources document only prompt and shell mechanics. |

## Verdict flips and adjudication

Claims whose claim digest did not change but whose verdict changed from round 2 were adjudicated one claim each (procedure section 3, step 6) by `grok-4.7-high` (xai, native Cursor, read-only). The adjudicator is outside the seed author's family (openai), the flipping verifier's (google) and the repair author's (anthropic). It read only the builder's adjudication packet, which carries no earlier judgment; the packets were placed in a local, unpushed commit `4c3bd60a` on the task branch so a non-AGY route could read them.

| Claim | Line | Round 2 | Round 3 batch | Adjudication | Adjudicator |
|---|---:|---|---|---|---|
| T02-014 | 57 | SUPPORTED | UNSUPPORTED | UNSUPPORTED | `grok-4.7-high` (xai), `cto-fa49-ztt02fix-opus-r03-adj014` |
| T02-015 | 58 | SUPPORTED | UNSUPPORTED | UNSUPPORTED | `grok-4.7-high` (xai), `cto-fa49-ztt02fix-opus-r03-adj015` |
| T02-090 | 305 | SUPPORTED | UNSUPPORTED | UNSUPPORTED | `grok-4.7-high` (xai), `cto-fa49-ztt02fix-opus-r03-adj090` |

## Receipt

`merge-batches` combined all 12 batch attempts and the 3 adjudication attempts without refusal (176 claims, coverage complete, run complete). The receipt builder, given the same attempts with the prior seed and prior verdicts, refused: `{"status": "claim_verdict", "retryable": false, "detail": "claim T02-014 is not SUPPORTED (UNSUPPORTED)"}`. It did not refuse with `verdict_flip`: the adjudication records satisfy the lineage checks, so this combined set is usable as the next fix round's prior set. No receipt file was written.

## Defect class for the next repair

All four negatives are learner-advice or compound comparison statements whose admitted sources document mechanisms, not the recommended practice or every listed facet: the strengths table rows (57, 58) and two recovery-advice paragraphs (301, 305). The same class likely covers other advice sentences with no claim of their own or with mechanism-only candidates, for example lines 201, 303, 309, 313-316, 318 and 322-324. The next repair should census that class over the whole page, then either cite a source that states the practice or narrow each sentence to what its sources state.

## Disposition

Per the brief, no second repair starts in this task. The next turn repairs the remaining negatives and runs a section-3 fix round with this combined set as its prior set. No LEAD ACCEPT request and no Daily Dojo pack follow from this round. Evidence at these bytes that stays valid while the page keeps SHA-256 `7930d30a…`: editorial call 4 ([record](2026-12-05-zero-to-terminal-module-0.2-editorial-call4.md), APPROVE_WITH_NITS 34/40 and 21/25), the lab proof (PR #4181 run 47487861927, "Lab proofs on kind", passed) and the deployed smoke ([record](2026-12-05-zero-to-terminal-module-0.2-round3-deployed-smoke.json), HTTP 200, 5 of 5 checks, Pages run 47488847904).
