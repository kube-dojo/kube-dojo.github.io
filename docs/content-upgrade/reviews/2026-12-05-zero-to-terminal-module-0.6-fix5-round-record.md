# Fix-round source verification 5: prerequisites/zero-to-terminal/module-0.6-git-basics.md (landed bytes, not accepted)

This is the fifth section-3 fix round of the [source receipt procedure](../source-receipt-procedure.md) for Zero to Terminal 0.6 "Git Basics" (#2278). It ran at the seed #4235 landed. The page bytes have not changed since #4220. The round is complete, and no flip was possible. One claim is UNSUPPORTED, so the receipt builder refuses and the page is **not** source-accepted. The combined verdicts are committed next to this record as [`2026-12-05-zero-to-terminal-module-0.6-fix5-round-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.6-fix5-round-source-verdicts.json). They are the complete prior set for the next fix round.

## Binding

- Page blob `d9d7b88b1bc2222c38358ce0ae58681a503da363`, SHA-256 `acbc83f0edf03385600a020a46e7713c51b42db0e927eb0205edfd3a2091da33`.
- Seed `docs/citation-seeds/prerequisites-zero-to-terminal-module-0.6-git-basics.json`, SHA-256 `6e69693687b00887b610850edbcef0e3833cad6c0db1258a4a85d7c3e539ef0e`, at main `4da5edf5b`. It has 139 claims and 85 sources.
  - Its parent is seed `edebb826…`, whose complete set is [`2026-12-05-zero-to-terminal-module-0.6-fix4-round-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.6-fix4-round-source-verdicts.json) (SHA-256 `ed2c017b…`).
- Packet SHA-256 `acf227dc0431d913d59dad3d5793703d425467e5f4752ec89a280cceb6c51e4a`. Main's builder, with the literal and link checks, rebuilt it byte-identically and exited 0. It equals the repair's packet.
  - 2 claims were re-verified, both `source_changed`: G06-063 and G06-073.
  - 137 were carried. The census scope is `changed`, with no ranges.
- Combined verdict SHA-256 `6b3870aac0e083516b9aa849c5b993b5815ad8e6ba221b15662533ce785815d4`.
- Seat: `grok-4.7-high` (xai), native Cursor, read-only, as in fix rounds 3 and 4. The dispatcher attested it as "Grok 4.7 256K High". The Cursor meter (`weekly_remaining_pct`) read 5.97 at both the start and the finish.
- Run identity: parent task `turn-kd-27-rounds`.
  - The batch was pinned to `c992c856b40e993819a8d2a895c2fc7434d94b24`, a local, unpushed commit. It is the pushed commit `db7914f3912eeda0a258915cf33500799f3aef46` (tree equal to main `b2abf7cee`) plus `verifier-inputs/ztt06-fix5/b01.json`.
  - `build_source_receipt batch --packet <packet> --parent-task turn-kd-27-rounds --batch 1 --output <new file>` reproduces that file, SHA-256 `b8e23af5703c7d3f56fd84e40ee11b11e575756da55309359b76b49cae2137e8`.

## Batch

| Batch | Task | Run nonce | Seconds | Result |
|---|---|---|---:|---|
| 1 | `turn-kd-27-rounds-r6-b01` | `62b17fc85fa5447a8104e96a99cdf158` | 481.4 | 1 S, 1 U, 0 omissions |

The batch settled `done` on its first launch. The reply's SHA-256 equals the dispatcher's `result_sha256`.

## Result

139 claims: 138 SUPPORTED (1 new, 137 carried) and 1 UNSUPPORTED. There are no omissions.

G06-073 (line 456) is now SUPPORTED. Its verdict quotes `git-diff.adoc` and the `gittutorial` capture.

`receipt`, run with the 81 retained captures of the repair's archive, refused: `{"status": "claim_verdict", "retryable": false, "detail": "claim G06-063 is not SUPPORTED (UNSUPPORTED)"}`. A no-write probe with the builder's own functions passed every other check:
- The packet rebuilds equal.
- The digests match.
- `check_lineage` passes, with no open flip.
- `validate_judgments` accepts the 138 SUPPORTED rows.
- `verify_retained` passes.

| Item | Line | Gap | Class |
|---|---:|---|---|
| G06-063 | 402 | "Untracking a file with `git rm --cached` and committing the removal leaves earlier commits intact." The repair added Pro Git "Git Internals - Maintenance and Data Recovery". The verifier quoted it: "removing the file from the previous commit didn’t remove it from your history." It added `git-rm.adoc` and Pro Git "Recording Changes" as further sources. Its judgment: "The maintenance chapter says a later removal commit leaves the file in earlier history, but the commands it shows are git rm without --cached, then commit. The --cached passages only say that option drops the path from the index and keeps the working-tree file; they do not state that committing that removal leaves earlier commits intact." | B. A consequence the verifier found unstated for the `--cached` form |

## Disposition

This task does no repair. The negative goes to the lane driver, turn-kd-28. The verifier's judgment above is the only account of the gap. The verifier accepted the history consequence for a plain `git rm` followed by a commit. What remains is whether a source ties that consequence to `git rm --cached`, or whether the sentence should be narrowed to what the candidates state.

Reseed with this set's seed as parent. No LEAD ACCEPT request and no Daily Dojo pack follow from this round.

Page evidence at these bytes is unchanged; each item binds page SHA-256 `acbc83f0…`:
- Editorial: [`2026-12-05-zero-to-terminal-module-0.6-editorial-call4.md`](2026-12-05-zero-to-terminal-module-0.6-editorial-call4.md), `APPROVE`, 33/40 and 21/25.
- Lab: **Lab proofs on kind** run 47536927814, PASS, 82 of 82 statements.
- Deployed smoke: [`2026-12-05-zero-to-terminal-module-0.6-fix2-deployed-smoke.json`](2026-12-05-zero-to-terminal-module-0.6-fix2-deployed-smoke.json). It was re-checked at main `cd61097da` (Pages run 47554192093, HTTP 200, 7 of 7).
