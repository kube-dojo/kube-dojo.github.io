# Fix-round source verification 2: prerequisites/zero-to-terminal/module-0.5-editing-files.md (receipt built)

This is the section-3 fix round of the [source receipt procedure](../source-receipt-procedure.md) for Zero to Terminal 0.5 "Editing Files", run at the bytes #4214 landed (#2278). **All 88 claims are SUPPORTED (40 re-verified, 48 carried), with no omissions and no verdict flip. The receipt is built, and the builder's `check` accepts it over the live ledger bytes with the retained captures.** This round does not accept the page: the lead records acceptance separately.

## Binding

- Page blob `c6fb3328b0541814a6da2f722fe49388d452cb6c`, SHA-256 `03ce7a8673c8144a0043bf24e08e72c3e0b6431657605fd1b035a99b18e62dac`, on main since `a326c5112c12f815024455c6be5f07f8727496f1`.
- Seed `docs/citation-seeds/prerequisites-zero-to-terminal-module-0.5-editing-files.json`, SHA-256 `e087437bfc1c9c0a3afe5422f6203e92961f962ea1758af7cc4da9159b31f5df`, 88 claims, 43 sources. Its parent is seed `a3f948f5…` (the seed at `a326c5112^`), whose complete set is [`2026-12-05-zero-to-terminal-module-0.5-fix-round-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.5-fix-round-source-verdicts.json) (SHA-256 `0680cdaa…`).
- Packet SHA-256 `8924292faf30895bd5857aa2120f0aaea48acba856030ec0871fde9dfdd2ab0b`. It equals the repair's packet. Main's builder, with the literal check of #4177 and the link check of #4205, rebuilt it byte-identically and exited 0. The round re-verified 40 claims (20 `source_changed`, 18 `affected`, 2 `touched`) and carried 48. E05-092 and E05-094 were removed. The census scope is `changed`, covering lines 247-326, 360-417 and 602-674.
- Combined verdict SHA-256 `3d1e879927180f082392e62525bd0beee0b94b47adc2c1da3739dc18c44381c4`. Receipt [`2026-12-05-zero-to-terminal-module-0.5-source-acceptance.json`](2026-12-05-zero-to-terminal-module-0.5-source-acceptance.json), SHA-256 `291d64c554d32a2aa2078f9ccd87ebd8373aeffc27d9f8ae6f99d8550c84f7c9`.
- Run identity: parent task `turn-kd-26-zttround2`. Every batch used the verifier AGY `gemini-4-neon-high` (family google), read-only, with the same prompt as the 0.6 and 0.4 rounds (SHA-256 `75bbd4e3…`). Google is outside the seed author's family (openai) and the repairer's family (anthropic). At most three of this round's batches were in flight at once. Every batch was pinned to `4187350c3f38bbcc317f71dfa960beac146516ae` on this task's branch, whose tree equals main `1fc3d90b`; it holds page blob `c6fb3328`. This task's worktree HEAD stayed on that pin until every reply was collected.

## Batches

| Batch | Task | Run nonce | Seconds | Result |
|---|---|---|---:|---|
| 1 | `turn-kd-26-zttround2-r05-b01` | `04b60c97b2f84e929f33f31253f69b5f` | 488.6 | 12 S, 0 omissions (changed-range census) |
| 2 | `turn-kd-26-zttround2-r05-b02` | `1333e5b056344f3897b34e954391f5f9` | 363.0 | 12 S |
| 3 | `turn-kd-26-zttround2-r05-b03` | `d270d7990a8f41109cf0cad060dda486` | 451.0 | 12 S |
| 4 | `turn-kd-26-zttround2-r05-b04` | `0384f8757f6b4b2f967f2cbdbad4bf5b` | 143.6 | 4 S |

Every batch settled `done` on its first launch, and each reply's SHA-256 equals the dispatcher's `result_sha256`.

## Result

88 claims: 88 SUPPORTED (40 new, 48 carried), 0 UNSUPPORTED, 0 CONTRADICTED, no omissions. The previous round's four negatives are resolved: E05-045 (line 321) and E05-085 (line 648) were re-verified as `source_changed` and are SUPPORTED; E05-092 and E05-094 were removed, and the packet accepted the removal. A verdict change at a new claim digest is not a flip, and the 18 `affected` claims all stayed SUPPORTED, so no adjudication was needed.

`receipt` (with `--captures-dir` over the 36 retained captures of the repair's archive) exited 0. `check` with the same captures returned `accepted: true`, `reasons: []`, `raw_byte_verification`: "performed against the retained captures, including redaction re-derivation", over live ledger SHA-256 `6efd2f7e7a3cfec3e6e7b1ccd865224fa4ac56d7b145fa119e4c06a20cb50fd6`. A negative control (the same receipt with E05-001 set to UNSUPPORTED) made `check` refuse: `{"status": "claim_verdict", "retryable": false, "detail": "claim E05-001 is not SUPPORTED (UNSUPPORTED)"}`.

## Evidence for the lead

- Editorial: [`2026-12-05-zero-to-terminal-module-0.5-fix1-editorial.md`](2026-12-05-zero-to-terminal-module-0.5-fix1-editorial.md) on main binds page blob `c6fb3328` (Neon, `APPROVE_WITH_NITS`, 33/40 and 21/25, 0 material).
- Lab: **Lab proofs on kind** run 47520567312, success at `692b2b4b055d3ee5bc1707f26c08637de377e163` (PASS, 23 blocks with 16 required, 25 of 25 statements, page SHA-256 `03ce7a86…`, proof SHA-256 `cb07bce18b31a920b2d35676941f23f4dce77bc7e45ce09f65480391303e77d7`); the post-merge run 47523399660 at `a326c511` also succeeded.
- Deployed smoke: [`2026-12-05-zero-to-terminal-module-0.5-fix1-deployed-smoke.json`](2026-12-05-zero-to-terminal-module-0.5-fix1-deployed-smoke.json), copied unchanged from the repair's archive: Pages run 47523399588 (main `a326c511`), HTTP 200, 5 of 5 checks, page digest `03ce7a86`.
