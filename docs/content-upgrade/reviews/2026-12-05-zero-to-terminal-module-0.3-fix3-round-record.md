# Fix-round source verification 3: prerequisites/zero-to-terminal/module-0.3-first-commands.md (receipt passes)

This is the section-3 fix round of the [source receipt procedure](../source-receipt-procedure.md) for Zero to Terminal 0.3 "First Terminal Commands" (#2278). It ran after #4190 gave FC3-016 its zsh prompt sources. The page bytes did not change. **Result: 202 of 202 claims are SUPPORTED, with 0 UNSUPPORTED, 0 CONTRADICTED and no omissions. The receipt is built and its check passes.** This round does not accept the page: the lead records acceptance separately.

## Binding

- Page blob `5feddb7ca22e906740c59a21a9bdc0282c1e60e3`, SHA-256 `758893ed1c71b8ffe34b2f2d9dfa94e10956a64772899125e21c527e962e69f3`. It has been unchanged on main since `952228bcf52b701e04173d07b36c1152657dc707` (`git diff` on the page prints nothing).
- Seed `docs/citation-seeds/prerequisites-zero-to-terminal-module-0.3-first-commands.json`, SHA-256 `9d3188cf278b653d5d9beac1000a73601ad51ea8a8a2350cd06004efc3235e40`, 202 claims, 63 sources. Its parent is seed `08d3d293…`, with that seed's complete set [`2026-12-05-zero-to-terminal-module-0.3-fix2-round-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.3-fix2-round-source-verdicts.json) (SHA-256 `40845a3e…`).
- Packet SHA-256 `56b757c27417c654098dd1942bc0e83fea9e8b2b51df8bab2c5a2a4ce64bcaff`. It equals the packet the repair built. The round re-verified 4 claims, all `source_changed`: FC3-016 for its new zsh sources, and FC3-002, FC3-005 and FC3-191 because sibling pages 0.2 and 0.4 changed on main. 198 claims were carried. Census scope is `changed`, with no changed ranges.
- Combined verdicts: [`2026-12-05-zero-to-terminal-module-0.3-fix3-round-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.3-fix3-round-source-verdicts.json), SHA-256 `2dadc8a1a75e671ee72fe2a7ea5791450634eb9100524febcde74f336f3e77b5`.
- Receipt: [`2026-12-05-zero-to-terminal-module-0.3-source-acceptance.json`](2026-12-05-zero-to-terminal-module-0.3-source-acceptance.json), SHA-256 `7c59e8b4be3ffb80a10afdaf9bb94d503b4ae8bb47020fab7a475a68454621e0`. `check` with the retained captures returns: `{"schema": "kubedojo.source_acceptance.v1", "accepted": true, "reasons": [], "raw_byte_verification": "performed against the retained captures, including redaction re-derivation"}`.
- Run identity: parent task `turn-kd-26-zttround`. The verifier was AGY `gemini-4-neon-high` (family google), read-only. It is outside both page author families (openai and anthropic). It was pinned to `9521b8660d92340bcdb3d8e839799b2dd49d81ff` on the task's own branch, whose tree equals main `0605c7d4b`.

## Batch

| Batch | Task | Run nonce | Seconds | Result |
|---:|---|---|---:|---|
| 1 | `turn-kd-26-zttround-r03-b01` | `fd092e7b2e974a668786bc8b1a19795d` | 274.7 | 4 S, 0 omissions |

The batch settled `done` on its first launch. FC3-016 is now supported by the zsh prompt-expansion sources (`zshmisc(1)`, `zshparam(1)`), which #4190 added.

## Other evidence at the same bytes

- Editorial call 5 at the final bytes: [record](2026-12-05-zero-to-terminal-module-0.3-editorial-call5.md). `grok-4.7-high`, APPROVE_WITH_NITS, 33/40 and 21/25. Two nits are carried.
- Lab: **Lab proofs on kind** run 47490862675 on main at `952228bc`, 48 of 48 statements, proof SHA-256 `66a3fb48c0fc7213f017b486a87da19008c998077404bbe18f2ffd8eb842aafd`.
- Deployed smoke: [`2026-12-05-zero-to-terminal-module-0.3-fix2-deployed-smoke.json`](2026-12-05-zero-to-terminal-module-0.3-fix2-deployed-smoke.json). Pages deployment run 47490862712 at `952228bc`, HTTP 200, 3 of 3 checks, page digest `758893ed…`.
