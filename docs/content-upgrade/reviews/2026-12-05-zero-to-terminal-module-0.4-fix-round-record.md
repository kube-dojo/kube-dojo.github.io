# Fix-round source verification: prerequisites/zero-to-terminal/module-0.4-files-and-directories.md (landed bytes, not accepted)

This is the section-3 fix round of the [source receipt procedure](../source-receipt-procedure.md) for Zero to Terminal 0.4 "Files and Directories", run at the bytes #4189 landed (#2278). The round is complete. Its verdict set refuses a receipt, so the page is **not** source-accepted. The combined verdicts, which carry the lineage record, are committed next to this record as [`2026-12-05-zero-to-terminal-module-0.4-fix-round-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.4-fix-round-source-verdicts.json). They are the complete prior set for the page's next fix round.

## Binding

- Page blob `0dd82f111f919dce8aa1172af1728acc48ca2224`, SHA-256 `c48737e29d5b068494229cf40eeacf37cb57400d6cd11bd707ed819ae242a746`, on main since `06b955685bb0afc5c379c00b14c25200f90ce32f`.
- Seed `docs/citation-seeds/prerequisites-zero-to-terminal-module-0.4-files-and-directories.json`, SHA-256 `65b86293d25c2918616d0628b1fb8c1151d63160aa287b23cf0686658ef8572a`, 154 claims, 45 sources. Its parent is seed `5afffd7e…`, with that seed's complete set [`2026-12-05-zero-to-terminal-module-0.4-round1-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.4-round1-source-verdicts.json) (SHA-256 `6cd7a766…`).
- Packet SHA-256 `9c21984d249fb01b5549f84b95ace33945628b366f53ed24984864e00653245c`. The round re-verified 149 claims and carried 5. ZTT04-147 was removed. The census scope is `page` because the parent round reported omissions.
- Combined verdict SHA-256 `65f1b258e528ad64136bca4c5d45d0594a08aa6dcd7c4b5fe32f8c02e95ebf7f`.
- Run identity: parent task `turn-kd-26-zttround`. Every batch used the verifier AGY `gemini-4-neon-high` (family google), read-only. That family is outside both page author families (openai and anthropic). At most three batches were in flight. The batches ran on three pins of the task's own branch. Each pin's tree equals a main commit after #4189. All three hold page blob `0dd82f11` and seed blob `e087f80e`:
  - `01d3deeb` (main `780fa9af9`), batches 1-2
  - `9521b866` (main `0605c7d4b`), batches 3-7
  - `286c1867` (main `8777dab9c`), batches 8-13

## Batches

| Batch | Task | Run nonce | Seconds | Result |
|---:|---|---|---:|---|
| 1 | `turn-kd-26-zttround-r04-b01` | `a334898dec294ddcb84546e34a96d9ca` | 363.7 | 12 S, 0 omissions (whole-page census) |
| 2 | `turn-kd-26-zttround-r04-b02` | `9192b19513f64bb288e4c7c4fcf148f1` | 322.0 | 12 S |
| 3 | `turn-kd-26-zttround-r04-b03` | `62dcecc871e444ef93a96a9ae5a331c6` | 253.6 | 12 S |
| 4 | `turn-kd-26-zttround-r04-b04` | `4c8550d4ec004a2dba83996924221010` | 264.3 | 12 S |
| 5 | `turn-kd-26-zttround-r04-b05` | `7934815f5c0b4d92b2ea2c7797a8fe5d` | 353.1 | 12 S |
| 6 | `turn-kd-26-zttround-r04-b06` | `d24f5eb370bb4712ab5f1c001437255c` | 401.7 | 12 S |
| 7 | `turn-kd-26-zttround-r04-b07` | `b1447d5e871f4ec5aa959c3c26bbe140` | 451.6 | 12 S |
| 8 | `turn-kd-26-zttround-r04-b08` | `9536a1992c6a4d9e87e005e509e78e4e` | 500.6 | 10 S, 2 U |
| 9 | `turn-kd-26-zttround-r04-b09` | `5a70cf2e15dc426abe2fae08a2937d7b` | 326.4 | 12 S |
| 10 | `turn-kd-26-zttround-r04-b10` | `1702c259794d44ec9758684788b6a790` | 410.6 | 12 S |
| 11 | `turn-kd-26-zttround-r04-b11` | `730abd93e4db4babafe33f140b1eebb6` | 374.5 | 12 S |
| 12 | `turn-kd-26-zttround-r04-b12` | `3d4a741d7d4246999048ceaef777723d` | 202.4 | 12 S |
| 13 | `turn-kd-26-zttround-r04-b13` | `7117baef684e4a72a16bb5751c9252ae` | 136.0 | 5 S |

Every batch settled `done` on its first launch.

## Result

All 154 claims were judged: 152 SUPPORTED (147 new, 5 carried), 2 UNSUPPORTED, 0 CONTRADICTED. The whole-page census in batch 1 reported no omissions. The repair resolved all 20 round-1 negatives and all 9 round-1 omissions. The receipt builder refused: `{"status": "claim_verdict", "retryable": false, "detail": "claim ZTT04-R-424 is not SUPPORTED (UNSUPPORTED)"}`. Neither negative is a verdict flip. Round 1 judged both SUPPORTED, but both are `source_changed` here, so their claim digests changed.

| Claim | Lines | Verifier's gap (summary) | Class |
|---|---|---|---|
| ZTT04-R-424 | 321-323 | Quiz 4 answer: the owner triplet applies to Amina, and the middle triplet applies to non-owners in the file's group. `path_resolution(7)` says the owner bits apply when the EUID equals the owner. It says the group bits apply when the group matches, but it has no explicit "otherwise" clause. POSIX `V1_chap04` 4.7 refers to the file classes without their Chapter 3 definitions, which exclude the owner from the file group class. `ls` and `open(2)` do not state the precedence. | Permission precedence, owner before group: no admitted candidate states that the owner is excluded from the group class |
| ZTT04-R-350 | 347 | The exercise setup links the Killercoda Ubuntu playground as a place to use Bash. `su(1)` supports the `su - ubuntu` step. The only candidate that mentions the playground URL is the sibling lesson 0.5, which is not external evidence for a third-party service. | Third-party playground link with no external source |

## Disposition

This task does no repair; the negatives go to the lane driver, turn-kd-26. The smallest repairs are below.

- **ZTT04-R-424:** add the POSIX Base Definitions Chapter 3 capture. Its definitions of "file group class" and "file other class" exclude the owner. Then re-verify. Alternatively, rephrase the answer around `path_resolution(7)`'s ordered checks.
- **ZTT04-R-350:** cite a capture of the playground's own page. Alternatively, drop the third-party playground from the claim and keep "a Linux terminal where Bash runs as an ordinary user". Killercoda is not a factual source for this lane.

Reseed with this set's seed as parent. No LEAD ACCEPT request and no Daily Dojo pack follow from this round.

Evidence that stays valid while the page keeps SHA-256 `c48737e2…`:

- Editorial: the [repair editorial](2026-12-05-zero-to-terminal-module-0.4-round1-repair-editorial.md), `claude-opus-5-5`, APPROVE_WITH_NITS, 33/40 and 21/25, 0 material findings.
- Lab: Lab proofs on kind run 47495563736 at PR head `fa1515be`, whose page blob `0dd82f11` equals main's. 41 of 41 statements in 11 blocks, proof SHA-256 `2897b4fd96fc844db82c67396da1fc3a8a5d449b019ce317c0bfc45ce91fc2d5`.
- Smoke: Pages run 47496790822 at `06b95568`, HTTP 200, 4 of 4 checks. The repair's archive has the record; it is not committed.
