# Fix-round source verification: prerequisites/zero-to-terminal/module-0.5-editing-files.md (landed bytes, not accepted)

This is the section-3 fix round of the [source receipt procedure](../source-receipt-procedure.md) for Zero to Terminal 0.5 "Editing Files", run at the bytes #4198 landed (#2278). The round is complete. Its verdict set refuses a receipt, so the page is **not** source-accepted. The combined verdicts, which carry the lineage record, are committed next to this record as [`2026-12-05-zero-to-terminal-module-0.5-fix-round-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.5-fix-round-source-verdicts.json). They are the complete prior set for the page's next fix round.

## Binding

- Page blob `0acd3d610094b5acc72712d709906159cbe1f78b`, SHA-256 `18f5a4fd5010435e3ea311de561e3cc7be88f766ddd8da3cf605f29607676b3d`, on main since `fa0af3362b0d50b62a00cd03bf28c6547d73f02b`.
- Seed `docs/citation-seeds/prerequisites-zero-to-terminal-module-0.5-editing-files.json`, SHA-256 `a3f948f5b487373bf26dd574ae87a8c5c9a850f866f2b4bb9ddd463e28c84482`, 90 claims, 42 sources. Its parent is seed `fde77967…`, with that seed's complete set [`2026-12-05-zero-to-terminal-module-0.5-round1-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.5-round1-source-verdicts.json) (SHA-256 `428680da…`).
- Packet SHA-256 `99dc20104d699488033f6ef49c0ba1000f7f2880cec8e99b50f4763520477cdb`, identical to the packet the repair built. The packet was built before the link-coverage gate of #4205 and was kept under turn-kd-26's ruling. The round re-verified 75 claims (24 `source_changed`, 31 `affected`, 11 `touched`, 9 `added`) and carried 15. E05-008 and E05-014 were removed. The census scope is `page`.
- Combined verdict SHA-256 `0680cdaae01bee7862101647d83c4f3d2d21d3d8bed6d3ea7f0ca801261675e4`.
- Run identity: parent task `turn-kd-26-zttround`. Every batch used the verifier AGY `gemini-4-neon-high` (family google), read-only. Google is outside the seed author's family (openai) and the repairer's family (anthropic). At most three batches of this round were in flight at once. Batches 1-4 were pinned to `b7ebd947` (tree equal to main `bdf87dacc`) and batches 5-7 to `58fadb23` (tree equal to main `334c99bdb`). Both pins hold page blob `0acd3d61` and seed blob `4edf02de`.

## Batches

| Batch | Task | Run nonce | Seconds | Result |
|---:|---|---|---:|---|
| 1 | `turn-kd-26-zttround-r05f-b01` | `721baf68ac2049f389779f8ada115bdb` | 452.5 | 12 S, 0 omissions (whole-page census) |
| 2 | `turn-kd-26-zttround-r05f-b02` | `1b9454945cb946d3bfa51b67a648e2d2` | 264.6 | 12 S |
| 3 | `turn-kd-26-zttround-r05f-b03` | `09ff8e7dfb634e65951aa545e8540a1f` | 345.3 | 12 S |
| 4 | `turn-kd-26-zttround-r05f-b04` | `ba69921468274963a8ef7ea650c7e21d` | 488.1 | 11 S, 1 U |
| 5 | `turn-kd-26-zttround-r05f-b05` | `5d859949e355414db43ac0704b2e93d8` | 428.7 | 12 S |
| 6 | `turn-kd-26-zttround-r05f-b06` | `e234e88639a347ebb91594bdbca54c05` | 408.3 | 10 S, 2 U |
| 7 | `turn-kd-26-zttround-r05f-b07` | `72318e640d104dab8569d9941be644aa` | 266.3 | 2 S, 1 U |

Every batch settled `done` on its first launch.

## Result

90 claims: 86 SUPPORTED (71 new, 15 carried), 4 UNSUPPORTED, 0 CONTRADICTED. The whole-page census found no omissions, so all five round-1 omissions are resolved. The receipt builder refused: `{"status": "claim_verdict", "retryable": false, "detail": "claim E05-045 is not SUPPORTED (UNSUPPORTED)"}`. There is no verdict flip: E05-045 and E05-085 were already UNSUPPORTED in round 1, and E05-092 and E05-094 are new claims.

All four negatives belong to one class: **Bash's unterminated-quote diagnostic wording has no external source.** The admitted GNU Bash Reference Manual says only that Bash does not allow unbalanced quotes, that `$0` appears in error messages, and that syntax errors exit non-zero. It does not document the "unexpected EOF while looking for matching" message, which line Bash names, or that the opening quote sits above the named line. The other candidates are internal: the page itself and the lab proof manifest. The lab proof checks only substrings, and the verifier did not accept it as external evidence for Bash's behavior.

| Claim | Line | Statement |
|---|---:|---|
| E05-045 | 321 | For an unterminated quote, Bash can report an unexpected EOF (end of file) while looking for the matching quote |
| E05-085 | 648 | The error now names the script and a line, and reports an unexpected EOF while looking for a matching quote |
| E05-092 | 379 | If Bash then reports an unexpected EOF while looking for a matching quote, work back from the line it names |
| E05-094 | 633 | If Bash reports an unexpected EOF while looking for a matching quote, work back from the line it names |

## Disposition

This task does no repair. The negatives go to the lane driver (turn-kd-26). The smallest repair is either to add a capture that documents Bash's parser message, such as the Bash source (`parse.y`, the "unexpected EOF while looking for matching" string) from an allowlisted host, or to narrow the four lines so they describe what the learner observes in their own run without asserting Bash's wording. Reseed with this set's seed as the parent. No LEAD ACCEPT request and no Daily Dojo pack follow from this round.
