# Fix-round source verification: prerequisites/zero-to-terminal/module-0.3-first-commands.md (merged bytes, not accepted)

Section-3 fix round for Zero to Terminal 0.3 "First Terminal Commands" at the bytes #4170 merged (#2278). The round is complete and its verdict set refuses a receipt, so the page is **not** source-accepted. The combined verdicts (new and carried, with the lineage record) are committed next to this record as [`2026-12-05-zero-to-terminal-module-0.3-fix-round-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.3-fix-round-source-verdicts.json); they are the complete prior set for the page's next fix round.

## Binding

- Page blob `f18a0239ef4aaf98c454444369d996bafaa5884d`, SHA-256 `68a605dc6b53ad9b872cb0169907571efb5a243fe92370bebd3be5edaf84ee1b`, on main since `6e060de11623bfdcbf8c8d79bcd3fe2381cdb9fc`.
- Seed `docs/citation-seeds/prerequisites-zero-to-terminal-module-0.3-first-commands.json`, SHA-256 `8540a8f3a5fd00b8cd9d9ea9f199ee3544f173adcf3a1595eece51447cc594bc`, 202 claims; parent = round-1 seed `ced29189…` with its complete set `2026-12-04-zero-to-terminal-module-0.3-round1-source-verdicts.json`.
- Packet SHA-256 `de634378b033b5a9e3553880c1e779020286ca428de88f8263fb47835d55abc2`: 170 claims re-verified, 32 carried, whole-page omission census in batch 1.
- Merged verdict SHA-256 `1bbdc2331739eadf6cd636378b5f5365bf9878cdaf3162dbd53afb43daddf846`.
- Run identity: parent task `turn-kd-25-ztt0203-opus`. Verifier for every batch: AGY `gemini-4-neon-high` (family google), read-only, pinned to main `6e060de1`, at most three batches in flight. Page author families: openai and anthropic.

## Batches

| Batch | Task | Run nonce | Seconds |
|---:|---|---|---:|
| 1 | `turn-kd-25-ztt0203-opus-r03-b01` | `9fee164211ab4d6b9a90d9a4c6f98ae9` | 363.6 |
| 2 | `turn-kd-25-ztt0203-opus-r03-b02` | `d58bd317effa4cdeade15e75a39fc86a` | 215.8 |
| 3 | `turn-kd-25-ztt0203-opus-r03-b03` | `061435acb6234e0eaa6a27af6b4f0093` | 439.0 |
| 4 | `turn-kd-25-ztt0203-opus-r03-b04` | `6e86e7e66b614eb39a8c7f5f92a21b8a` | 349.2 |
| 5 | `turn-kd-25-ztt0203-opus-r03-b05` | `9774ce2dc98b45888dea3218442a20b9` | 303.7 |
| 6 | `turn-kd-25-ztt0203-opus-r03-b06` | `f4c3c690235a4c72a29ed6392a472d57` | 327.8 |
| 7 | `turn-kd-25-ztt0203-opus-r03-b07` | `f80398a3e9b246f9acd87ac1745090da` | 330.4 |
| 8 | `turn-kd-25-ztt0203-opus-r03-b08` | `96a2ab68e73c49a28b556265cf96ed16` | 278.0 |
| 9 | `turn-kd-25-ztt0203-opus-r03-b09` | `7ae94a554a8e4e63ba0d06b86ba2d042` | 368.5 |
| 10 | `turn-kd-25-ztt0203-opus-r03-b10` | `1aedfe16766f4672bb781be809b7d985` | 333.9 |
| 11 | `turn-kd-25-ztt0203-opus-r03-b11` | `b98c626626c942c98693b19ef5ecfe5e` | 304.4 |
| 12 | `turn-kd-25-ztt0203-opus-r03-b12` | `d24c0b8180094ab7829b21973bf642cc` | 371.7 |
| 13 | `turn-kd-25-ztt0203-opus-r03-b13` | `10191bca87654475b1b520ca10c785de` | 474.2 |
| 14 | `turn-kd-25-ztt0203-opus-r03-b14` | `3349518849844d328e10f09f32d7dec8` | 324.1 |
| 15 | `turn-kd-25-ztt0203-opus-r03-b15` | `9d3f573c5ae349b79a2533dc8c2f2017` | 205.9 |

## Result

202 claims: 197 SUPPORTED (165 new, 32 carried), 5 UNSUPPORTED, no CONTRADICTED; batch 1's whole-page census reported no omissions. The receipt builder refused: `{"status": "claim_verdict", "retryable": false, "detail": "claim FC3-089 is not SUPPORTED (UNSUPPORTED)"}`. None of the five is a verdict flip: FC3-089 and FC3-090 are `source_changed`, FC3-098 is `touched`, and FC3-202 and FC3-204 are `added` (new since the round-1 inventory), so none kept an unchanged claim digest.

| Claim | Line | Verifier's gap (summary) | Class |
|---|---|---|---|
| FC3-089 | 324 | Rewired to the Debian `rm(1)` page, the candidates no longer cover "a graphical desktop usually gives you a trash or recycle bin" beyond macOS (no Windows Recycle Bin source). | Desktop-trash claims lost support with the `rm` manual swap |
| FC3-090 | 331 | No candidate supports Windows Recycle Bin or "behavior depends on the application". | Same |
| FC3-098 | 354 | The Debian `rm(1)` page supports `--preserve-root` but not that GNU `rm` is what the Ubuntu lab uses. | Lab-environment attribution without a lab source |
| FC3-202 | 703-704 | `cd ~/...` needs tilde expansion; no candidate documents it, and the internal replay record binds an older page blob. | `~` path without a tilde-expansion candidate |
| FC3-204 | 499 | Same tilde gap, and "the walkthrough's `cd ~` and `mkdir kubedojo-first-commands` in one step" overstates equivalence: `mkdir ~/kubedojo-first-commands` does not change the working directory. | Same, plus an inaccurate equivalence |

Class census for the `~` class: the seed has 16 claims whose text contains `~`; the 14 whose candidates include the Bash manual or the POSIX Shell Command Language page are SUPPORTED (one carried), and the two without such a candidate (FC3-202, FC3-204) are the two failures.

## Disposition

No repair in this task (a round's negatives at the merged bytes go to the next turn). The next turn repairs the five claims (wording at line 499, tilde-expansion candidates for lines 499 and 703, a Windows desktop source or narrower desktop wording at 324 and 331, a lab-environment source or narrower wording at 354), reseeds with this set's seed as parent, and runs a section-3 fix round. No LEAD ACCEPT request and no Daily Dojo pack follow from this round. The lab proof (run `47478035063`, 48 of 48 statements, proof SHA-256 `46eb4ad8…`) and the deployed smoke (deployment run `47478035104`, HTTP 200, 5 of 5 checks) remain valid only while the page keeps SHA-256 `68a605dc…`.
