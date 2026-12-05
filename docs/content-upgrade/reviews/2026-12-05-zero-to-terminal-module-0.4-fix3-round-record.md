# Fix-round source verification 3: prerequisites/zero-to-terminal/module-0.4-files-and-directories.md (landed bytes, not accepted)

This is the section-3 fix round of the [source receipt procedure](../source-receipt-procedure.md) for Zero to Terminal 0.4 "Files and Directories", run at the bytes #4206 landed (#2278). The round is complete, including one second-family adjudication. Its verdict set refuses a receipt, so the page is **not** source-accepted. The combined verdicts are committed next to this record as [`2026-12-05-zero-to-terminal-module-0.4-fix3-round-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.4-fix3-round-source-verdicts.json). They carry the lineage and the adjudication, and they are the complete prior set for the page's next fix round.

## Binding

- Page blob `dcb488241401d7f332aee993be53f1e7b3494660`, SHA-256 `5565e237148415a471a515c42e41f906ec1df25fbaa91b9846923210719db770`, on main since `bdf87dacca4be7eaf8bb60e75b47a9ec61898581`.
- Seed `docs/citation-seeds/prerequisites-zero-to-terminal-module-0.4-files-and-directories.json`, SHA-256 `8696828dde9b4a80fccafd6368f1359eb7c0d88ce6f597950a82072671a3fa9b`, 154 claims, 45 sources. Its parent is seed `65b86293…`, whose complete set is [`2026-12-05-zero-to-terminal-module-0.4-fix-round-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.4-fix-round-source-verdicts.json) (SHA-256 `65f1b258…`).
- Packet SHA-256 `fd6aeaefd3ce905d455686b0ef969b7a700031032ecdfc9b530aed601c6745b6`. It equals the repair's packet. Main's builder, with the link-coverage check of #4205, rebuilt it byte-identically and exited 0. The round re-verified 34 claims (14 `source_changed`, 20 `affected`) and carried 120. The census scope is `changed`, covering lines 200-258 and 345-358.
- Combined verdict SHA-256 `be4fd3398a27b4c29503e8f405215dc7e0156e3105087f0893c5651794a75993`.
- Run identity: parent task `turn-kd-26-zttround`. The batch verifier was AGY `gemini-4-neon-high` (family google), read-only. Batch 1 was pinned to `b7ebd947` (tree equal to main `bdf87dacc`). Batches 2-3 and the adjudication were pinned to `58fadb23` (tree equal to main `334c99bdb`). Both pins hold page blob `dcb48824` and seed blob `96e1ad8b`.

## Batches and adjudication

| Step | Task | Run nonce | Seconds | Result |
|---|---|---|---:|---|
| Batch 1 | `turn-kd-26-zttround-r04f3-b01` | `ae26e5ee64a248059f42aa9bd28f0e5f` | 489.8 | 11 S, 1 U, 0 omissions |
| Batch 2 | `turn-kd-26-zttround-r04f3-b02` | `b159acd9170c44c795c7366891065ac5` | 401.2 | 12 S |
| Batch 3 | `turn-kd-26-zttround-r04f3-b03` | `cfb98ac27b69434e9022aab191d9babd` | 412.0 | 10 S |
| Adjudication of ZTT04-ED3-200 | `turn-kd-26-zttround-r04f3-adj200` | `248b006e539048738c073be2570f649a` | 196.5 | UNSUPPORTED |

Every step settled `done` on its first launch.

**The verdict flip.** ZTT04-ED3-200 (line 202) was `affected`, so its claim digest was unchanged. In the previous round, batch `turn-kd-26-zttround-r04-b05` judged it SUPPORTED. This round's batch 1 judged it UNSUPPORTED. The receipt therefore refused with `verdict_flip`. Section 3 requires an adjudicator from a family other than the seed author (openai) and the flipping verifier (google). The repairer's family (anthropic) was excluded as well. The adjudicator was `grok-4.7-high` (family xai) on Cursor, read-only. It received the builder's single-claim adjudication packet inline in its prompt and was told nothing of either earlier verdict. Its decision was UNSUPPORTED, and it replaces the batch verdict.

## Result

The round judged all 154 claims: 153 SUPPORTED and 1 UNSUPPORTED, with 0 CONTRADICTED and no omissions in the changed-range census. Both earlier negatives, ZTT04-R-424 (owner precedence) and ZTT04-R-350 (playground link), are now SUPPORTED. The receipt builder refused: `{"status": "claim_verdict", "retryable": false, "detail": "claim ZTT04-ED3-200 is not SUPPORTED (UNSUPPORTED)"}`.

| Claim | Line | Verifier's gap (summary) | Class |
|---|---:|---|---|
| ZTT04-ED3-200 | 202 | "After the mode, `ls -l` displays the number of hard links, then the owner and group." POSIX `ls` STDOUT names the second field only `<number of links>`. It never defines that field as a hard-link count; its one mention of "hard links" concerns the block total. Its only candidate is POSIX `ls`. The `total` line and the owner and group order are supported. | "Hard links" wording without a source that defines the link count |

## Disposition

This task does no repair. The negative goes to the lane driver, turn-kd-26. Either of two smallest repairs would work:

- Add a candidate that defines the field as the hard-link count, such as `inode(7)` (`st_nlink`) or the GNU coreutils `ls` "What information is listed" node, both on allowlisted hosts.
- Narrow line 202 to "the number of links".

Reseed with this set's seed as parent. No LEAD ACCEPT request and no Daily Dojo pack follow from this round.
