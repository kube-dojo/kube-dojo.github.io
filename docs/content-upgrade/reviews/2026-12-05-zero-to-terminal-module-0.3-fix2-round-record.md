# Fix-round source verification 2: prerequisites/zero-to-terminal/module-0.3-first-commands.md (merged bytes, not accepted)

Section-3 fix round for Zero to Terminal 0.3 "First Terminal Commands" at the bytes #4178 merged (#2278). The round is complete and its verdict set refuses a receipt, so the page is **not** source-accepted. The combined verdicts (new and carried, with the lineage record) are committed next to this record as [`2026-12-05-zero-to-terminal-module-0.3-fix2-round-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.3-fix2-round-source-verdicts.json); they are the complete prior set for the page's next fix round.

## Binding

- Page blob `5feddb7ca22e906740c59a21a9bdc0282c1e60e3`, SHA-256 `758893ed1c71b8ffe34b2f2d9dfa94e10956a64772899125e21c527e962e69f3`, on main since `952228bcf52b701e04173d07b36c1152657dc707`.
- Seed `docs/citation-seeds/prerequisites-zero-to-terminal-module-0.3-first-commands.json`, SHA-256 `08d3d29372d7419db21bc9802cb7ad05d5c3a13a19cb62cb0449896b61ee1476`, 202 claims; parent = seed `8540a8f3…` with its complete set `2026-12-05-zero-to-terminal-module-0.3-fix-round-source-verdicts.json` (SHA-256 `1bbdc233…`).
- Packet SHA-256 `aa7ed77ce400ea6e2127745f02f19a754ea1d813b5a8a926071ace3c38d0d78b`: 57 claims re-verified (2 touched, 46 source_changed, 9 affected), 145 carried; census scope `changed` (lines 322-367, 497-518, 622-709).
- Combined verdict SHA-256 `40845a3ec72d41a64a5c9459e94117b7bc239305e6aeffbc686c595675e4e10f`.
- Run identity: parent task `cto-fa49-ztt03fix-opus`. Verifier for every batch: AGY `gemini-4-neon-high` (family google), read-only, pinned to `564e40ce393372b4fb0b02cff205175f5f5ba1ac` on the task's own branch, whose tree equals main `952228bc` (`79ca25c2…`). At most three batches in flight. Page author families: openai and anthropic.

## Batches

| Batch | Task | Run nonce | Seconds |
|---:|---|---|---:|
| 1 | `cto-fa49-ztt03fix-opus-r1-b01` | `145944f770104d2b862939bcb1869a96` | 473.8 |
| 2 | `cto-fa49-ztt03fix-opus-r1-b02` | `4ec450e7e773497a98efc34b9cc5cc09` | 325.0 |
| 3 | `cto-fa49-ztt03fix-opus-r1-b03r` | `b47ce442fdf34e7ca777c0452d9d2700` | 394.6 |
| 4 | `cto-fa49-ztt03fix-opus-r1-b04` | `4d0c73656d5846829e11465c4ee5c1c3` | 404.4 |
| 5 | `cto-fa49-ztt03fix-opus-r1-b05` | `c95a50b7f43d4f6db15c7a1e3b9b01c5` | 405.4 |

An earlier batch 3 launch, `cto-fa49-ztt03fix-opus-r1-b03` (nonce `7687f164820447058477165f5508dc98`), was killed during its spawn by the caller's tool time limit and recorded `crashed`; no verifier ran and it is not part of the combined set.

## Result

202 claims: 201 SUPPORTED (56 new, 145 carried), 1 UNSUPPORTED, no CONTRADICTED; batch 1's changed-range census reported no omissions. All five repaired claims (FC3-089, FC3-090, FC3-098, FC3-202, FC3-204) and the repaired transfer reveal (FC3-203) are SUPPORTED. The receipt builder refused: `{"status": "claim_verdict", "retryable": false, "detail": "claim FC3-016 is not SUPPORTED (UNSUPPORTED)"}`. FC3-016 is not a verdict flip: it is `source_changed` (the repair added the lab's `setup.sh`, `step1/verify.sh` and `intro.md` as candidates, at review round 1's request), so its claim digest changed.

| Claim | Line | Verifier's gap (summary) | Class |
|---|---|---|---|
| FC3-016 | 52 | The candidates support the prompt as an invitation to type, `$` for ordinary users and `#` for effective UID 0 (Bash `\$`), and the lab's `/root` home; but no candidate documents that prompts "often" end in `%`. `zshbuiltins(1)` covers only built-in commands and refers prompt expansion to `zshmisc(1)`. | Prompt-ending statement whose only zsh candidate is the built-ins page |

The parent round judged FC3-016 SUPPORTED with the three original candidates; this round's verifier read the same `zshbuiltins(1)` capture as not covering `%`.

## Disposition

No repair in this task (a round's negatives at the merged bytes go to the next turn). Smallest next repair: give FC3-016 a candidate that documents the zsh default prompt ending (the seed already holds the `zsh(1)` capture and the zsh `files.yo` source; `zshmisc(1)` is the page that documents prompt expansion), or narrow line 52 to `$` and `#`. Then reseed with this set's seed as parent and run a section-3 fix round (one claim, one batch, plus whatever the page edit's context reaches). No LEAD ACCEPT request and no Daily Dojo pack follow from this round.

Evidence that stays valid while the page keeps SHA-256 `758893ed…`: lab proof on main run `47490862675` (48 of 48 statements, proof SHA-256 `66a3fb48c0fc7213f017b486a87da19008c998077404bbe18f2ffd8eb842aafd`; PR run `47489688200` also passed); deployed smoke [`2026-12-05-zero-to-terminal-module-0.3-fix2-deployed-smoke.json`](2026-12-05-zero-to-terminal-module-0.3-fix2-deployed-smoke.json) (Pages deployment run `47490862712` at `952228bc`, HTTP 200, 3 of 3 checks); editorial call 5 [record](2026-12-05-zero-to-terminal-module-0.3-editorial-call5.md) (APPROVE_WITH_NITS, 33/40 and 21/25, two carried nits).
