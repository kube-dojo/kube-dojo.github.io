# Fix-round source verification 2: prerequisites/zero-to-terminal/module-0.6-git-basics.md (landed bytes, not accepted)

This record covers the second section-3 fix round of the [source receipt procedure](../source-receipt-procedure.md) for Zero to Terminal 0.6 "Git Basics" (#2278). It ran at the bytes that #4220 landed. The round is complete, and no verdict flip needed adjudication. One claim is UNSUPPORTED, so the receipt builder refuses and the page is **not** source-accepted. The combined verdicts are committed next to this record as [`2026-12-05-zero-to-terminal-module-0.6-fix2-round-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.6-fix2-round-source-verdicts.json). They carry the lineage and are the complete prior set for the page's next fix round.

## Binding

- Page blob `d9d7b88b1bc2222c38358ce0ae58681a503da363`, SHA-256 `acbc83f0edf03385600a020a46e7713c51b42db0e927eb0205edfd3a2091da33`, on main since `c2e1568bd978061a9c4884d1ee3d0a05bde74a2d`.
- Seed `docs/citation-seeds/prerequisites-zero-to-terminal-module-0.6-git-basics.json`, SHA-256 `3e314258c6650e9cd45bd8003c364def678ad1e714914b7809f4d8dd3eafe011`, 139 claims, 75 sources. Its parent is seed `20153a20…` (the seed at `19caf5820`). The parent's complete set is [`2026-12-05-zero-to-terminal-module-0.6-fix-round-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.6-fix-round-source-verdicts.json) (SHA-256 `283ab9b5…`).
- Packet SHA-256 `8af81d54b6968d38ccc94e0274632d65269f7e2cefeffb3ec188dd1c4b0ee9f4`. Main's builder, with the literal check of #4177 and the link check of #4205, rebuilt it and exited 0. The rebuilt packet is byte-identical to the repair's scratch packet.
  - The round re-verified 65 claims: 41 `source_changed`, 15 `affected`, 5 `added` and 4 `touched`. It carried 74. No claim was removed.
  - The census scope is `page`, because the parent set reported 3 omissions. The changed ranges are lines 70-114, 435-447, 471-482 and 722-770.
- Combined verdict SHA-256 `5ef0c74982cabceff490bb8a03c8d5507e82f76a014d083a2927deef1d15768c`.
- Run identity: parent task `turn-kd-27-rounds`.
  - Every batch used the verifier AGY `gemini-4-neon-high` (family google), read-only. All batches shared one prompt (SHA-256 `75bbd4e3…`), the same prompt as the earlier 0.6 rounds.
  - Google is outside the family (anthropic) of both the seed author and the repairer. At most three batches were in flight at once.
  - Every batch was pinned to `ed12c5cafab4c0f740076287b24cd9b88e34c2c1` on this task's branch. That commit is empty, and its tree equals main `c2e1568bd`.

## Batches

| Batch | Task | Run nonce | Seconds | Result |
|---|---|---|---:|---|
| 1 | `turn-kd-27-rounds-r1-b01` | `0aa14c484b2a4a5086c9c09208a6eca6` | 269.8 | 12 S, 0 omissions (whole-page census) |
| 2 | `turn-kd-27-rounds-r1-b02` | `89e089c7d27c4af494e26f2d07a0e5df` | 459.3 | 11 S, 1 U |
| 3 | `turn-kd-27-rounds-r1-b03` | `4ae8b10c8e86424f9a9857a25f4e18d6` | 404.0 | 12 S |
| 4 | `turn-kd-27-rounds-r1-b04` | `3dd56b1c2a6c4729916932b463ddfe17` | 307.5 | 12 S |
| 5 | `turn-kd-27-rounds-r1-b05` | `48c69f3464d642d5bd8f4f01e5f6b114` | 386.4 | 12 S |
| 6 | `turn-kd-27-rounds-r1-b06` | `b74bd888b72f4fbfa253d75a58b3a077` | 183.0 | 5 S |

Every batch settled `done` on its first launch. Each reply's SHA-256 equals the dispatcher's `result_sha256`.

**No verdict flip.** Only the 15 `affected` claims kept their claim digests, so only they could flip. All 15 stayed SUPPORTED: G06-015 to G06-021, G06-067, G06-069, G06-083, G06-085, G06-121, G06-122, G06-129 and G06-130. No adjudication was needed.

## Result

The page has 139 claims: 138 SUPPORTED (64 new, 74 carried), 1 UNSUPPORTED and 0 CONTRADICTED. The whole-page census reported no omissions.

The previous round's negatives are resolved:
- G06-022 (line 111), G06-055 (line 384) and G06-084 (line 479) were re-verified as `source_changed` and are SUPPORTED.
- The three omissions at lines 111, 469 and 724 did not recur.

The receipt builder, run with the 71 retained captures of the repair's archive, refused: `{"status": "claim_verdict", "retryable": false, "detail": "claim G06-068 is not SUPPORTED (UNSUPPORTED)"}`.

The builder stops at its first refusal, so a no-write probe used the builder's own functions to run the remaining checks:
- The packet rebuilds equal to the recorded one.
- The page, seed and packet digests match.
- `check_lineage` accepts every carry proof and finds no open flip.
- `validate_judgments` accepts all 138 SUPPORTED rows (candidate, digest, literal quote, locator).
- `verify_retained` rebuilt every external source from the retained raw captures.

The only blocker is G06-068.

| Item | Line | Gap | Class |
|---|---:|---|---|
| G06-068 | 443 | The "When It Appears" cell of the repository-root `.gitignore` row says "A project has generated files, logs, state files, or local credentials". #4220 rewrote the row's "Why It Matters" cell, so the claim is `touched`: its span text changed and its claim digest is new. A negative on it is therefore a new verdict, not a flip. The verifier quoted `gitignore.adoc` ("A project normally includes such `.gitignore` files in its repository, containing patterns for files generated as part of the project build."). Its rationale: the source "cites build-generated files for repository .gitignore files and assigns user-local workflow patterns to $GIT_COMMON_DIR/info/exclude, but never mentions logs, state files, or local credentials." | B. Categories the sole candidate does not state |

## Disposition

This task does no repair. The negative goes to the lane driver, turn-kd-27. The leads below name only text that the seed's existing captures contain. Whether that text supports a repaired claim is the next round's verifier's call.

- The claim's only candidate, `gitignore.adoc` (lines 33-35), states build-generated files.
- The captured Pro Git page "Git Basics - Recording Changes to the Repository" is already a candidate of G06-028, G06-029, G06-065, G06-138 and G06-139. Under "Ignoring Files" it says: "These are generally automatically generated files such as log files or files produced by your build system." It also says "You may also include a log, tmp, or pid directory; automatically generated documentation; and so on."
- The captured GitHub page "Removing sensitive data from a repository" is already a candidate of G06-031, G06-062, G06-063, G06-085 and G06-089. It says: "If the sensitive data is likely to be found in a file that should not be tracked by git, add that filename to .gitignore (and make sure to commit and push that change to .gitignore so other developers are protected)."
- No retained capture names state files. To keep "state files" in the cell, the repair needs a new capture that states it. The alternative is to narrow the cell to the categories the captures state.
- Adding candidates to G06-068 changes only the seed. A page edit inside lines 435-447 re-opens that block's claims and makes every claim that cites the page or the lab proof `source_changed`.

Reseed with this set's seed as parent. No LEAD ACCEPT request and no Daily Dojo pack follow from this round.

Residual, unchanged in kind from the previous record: 10 carried claims still have link gaps under #4205's check. They are G06-010, G06-011, G06-025, G06-041, G06-042, G06-066, G06-078, G06-079, G06-080 and G06-081, from a no-write run of the builder's `coverage_gaps` over this packet. G06-070 is no longer on that list. These claims are carried, so this round does not refuse them, but a change that re-opens them will.

The page's evidence at these bytes stays valid for a seed-only repair, because all three items bind page SHA-256 `acbc83f0…`:
- Editorial: [`2026-12-05-zero-to-terminal-module-0.6-editorial-call4.md`](2026-12-05-zero-to-terminal-module-0.6-editorial-call4.md), Neon `APPROVE`, 33/40 for the module and 21/25 for the lab.
- Lab: **Lab proofs on kind** run 47536927814, PASS on #4220's head `4dde4937`, with 82 of 82 statements and proof SHA-256 `f3f3b051…`. The post-landing run 47537756535 at `c2e1568bd` also succeeded.
- Deployed smoke: [`2026-12-05-zero-to-terminal-module-0.6-fix2-deployed-smoke.json`](2026-12-05-zero-to-terminal-module-0.6-fix2-deployed-smoke.json), from Pages run 47537756608 at main `c2e1568bd`. It recorded HTTP 200 and 7 of 7 checks.
