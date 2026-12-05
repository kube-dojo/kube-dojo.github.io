# Fix-round source verification 4: prerequisites/zero-to-terminal/module-0.2-what-is-a-terminal.md (receipt passes)

This is the section-3 fix round of the [source receipt procedure](../source-receipt-procedure.md) for Zero to Terminal 0.2 "What is a Terminal?" (#2278), run at the bytes #4192 landed. **Result: all 174 claims are SUPPORTED, with 0 UNSUPPORTED, 0 CONTRADICTED and no omissions. The receipt is built and its check passes.** This round does not accept the page: the lead records acceptance separately.

## Binding

- Page blob `184d4ab7c4f31903b87033afc2485cd665c06dfc`, SHA-256 `f7a7b0ab482fdd18d1fe50b26026dd1ba4dc3f49c563bb3677fc4ccbf0c5509a`, on main since `a2d6c313bb423a7e5c857946b2ec53dfb0781f84`.
- Seed `docs/citation-seeds/prerequisites-zero-to-terminal-module-0.2-what-is-a-terminal.json`, SHA-256 `5e97720d961cae9b2be07850db388b1a32a24294bbe4bfbf98c8a64a0023acd6`, 174 claims, 86 sources. Its parent is seed `5eb1c2aa…`, with that seed's complete set [`2026-12-05-zero-to-terminal-module-0.2-round3-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.2-round3-source-verdicts.json) (SHA-256 `bb6dce40…`).
- Packet SHA-256 `1146de50c22e5fb00a5a320a7a4ed381ebde1ddb8ab5f7961e5af3a7720d7640`. It equals the packet the repair built. The round re-verified 51 claims (33 `source_changed`, 16 `affected`, 2 `touched`) and carried 123. Two claims were removed (T02-089, T02-090). Census scope is `changed`, covering lines 35-76 and 281-323.
- Combined verdicts: [`2026-12-05-zero-to-terminal-module-0.2-fix4-round-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.2-fix4-round-source-verdicts.json), SHA-256 `67b926f76a9932b3d71c6fc4c1f13360fc01249bedad6fe6b7084b92d3536b44`.
- Receipt: [`2026-12-05-zero-to-terminal-module-0.2-source-acceptance.json`](2026-12-05-zero-to-terminal-module-0.2-source-acceptance.json), SHA-256 `0791b9f44b7d2941762683d5c089937a71845e48e5791d16764e3f626751122b`. `check` with the retained captures returns: `{"schema": "kubedojo.source_acceptance.v1", "accepted": true, "reasons": [], "raw_byte_verification": "performed against the retained captures, including redaction re-derivation"}`.
- Run identity: parent task `turn-kd-26-zttround`. The verifier for every batch was AGY `gemini-4-neon-high` (family google), read-only. It is outside both page author families (openai and anthropic). Every batch was pinned to `286c1867922d675f4a70d5cc23f57c998d8b2c5d` on the task's own branch, whose tree equals main `8777dab9c` (which carries #4192's bytes). At most three batches were in flight.

## Batches

| Batch | Task | Run nonce | Seconds | Result |
|---:|---|---|---:|---|
| 1 | `turn-kd-26-zttround-r02-b01` | `e02b7c82edb741db8abdd6684c5cdb89` | 385.5 | 12 S, 0 omissions |
| 2 | `turn-kd-26-zttround-r02-b02` | `3c8c4103279244c2a9a964d178614775` | 535.2 | 12 S |
| 3 | `turn-kd-26-zttround-r02-b03` | `d30b41c68f8245c7932cb541992b4334` | 455.8 | 12 S |
| 4 | `turn-kd-26-zttround-r02-b04` | `94f7cb72d0dc4af7908f3b2ef2d82fcf` | 771.8 | 12 S |
| 5 | `turn-kd-26-zttround-r02-b05` | `2a99d1627d7641ec99ff752c08b8cc84` | 211.3 | 3 S |

Every batch settled `done` on its first launch.

## Other evidence at the same bytes

- Editorial call 5 at the final bytes: [record](2026-12-05-zero-to-terminal-module-0.2-editorial-call5.md). `grok-4.7-high`, APPROVE_WITH_NITS, 34/40 and 21/25, 0 material findings.
- Lab: the **Lab proofs on kind** run 47500231466 (job 145612373690) passed at PR head `0222a309`, whose page blob `184d4ab7` equals main's.
- Deployed smoke: [`2026-12-05-zero-to-terminal-module-0.2-fix4-deployed-smoke.json`](2026-12-05-zero-to-terminal-module-0.2-fix4-deployed-smoke.json), committed here from the repair's archive. Pages deployment run 47501719184 at `a2d6c313`, HTTP 200, 6 of 6 checks, HTML SHA-256 `6834f7f2…`, page digest `f7a7b0ab…`.
