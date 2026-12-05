# Source round 2: prerequisites/zero-to-terminal/module-0.2-what-is-a-terminal.md (merged bytes, not accepted)

Full independent source round for Zero to Terminal 0.2 at the bytes #4165 merged (#2278). The round is complete and its verdict set refuses a receipt, so the page is **not** source-accepted. The merged verdicts are committed next to this record as [`2026-12-05-zero-to-terminal-module-0.2-round2-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.2-round2-source-verdicts.json); they are the complete prior set for the page's next fix round (procedure section 3).

## Binding

- Page blob `8b6cca3fb3f0585d66c6857ef3a7750d3759d289`, SHA-256 `3007a6fb480abac6f3ff84adf36bd2246a66bee012f7e5e2b314ecb72d449785`, on main since `da39faedfc19b4e2625c66e79abbd362910295dd`.
- Seed `docs/citation-seeds/prerequisites-zero-to-terminal-module-0.2-what-is-a-terminal.json`, SHA-256 `e2de4795f47aa92a0def17e089d285415cc08c07ea50614ae160bc1b923fbe1e`, 153 claims, 89 sources, no parent (full round).
- Packet SHA-256 `5919792c99241de698f066dfe54dce003598b19979e37e357dff11ae6fc19c5c` (rebuilt from the committed seed; it matched the predecessor's packet byte for byte).
- Merged verdict SHA-256 `3076572480174a1a9c0d547a52bae2299a8ba9d829ed73ccd0fb926c71d37375`.
- Run identity: parent task `turn-kd-25-ztt0203-opus`. Verifier for every batch: AGY `gemini-4-neon-high` (family google), read-only, pinned to main `da39faedfc19b4e2625c66e79abbd362910295dd`. Page author family: openai (repair: anthropic).

## Batches

| Batch | Task | Run nonce | Seconds |
|---:|---|---|---:|
| 1 | `turn-kd-25-ztt0203-opus-r02-b01` | `c99b07417bd745c9860b4860d373ba2a` | 604.9 |
| 2 | `turn-kd-25-ztt0203-opus-r02-b02` | `f27167d962934fecb53376abf0d96a11` | 620.0 |
| 3 | `turn-kd-25-ztt0203-opus-r02-b03` | `94dba41336a44bd2bb0925ddb3c4b68b` | 358.1 |
| 4 | `turn-kd-25-ztt0203-opus-r02-b04` | `3917f8f080494c588dce425db5f4d10c` | 419.2 |
| 5 | `turn-kd-25-ztt0203-opus-r02-b05` | `11d243ab00a541149c8afd0aa4e795f4` | 316.4 |
| 6 | `turn-kd-25-ztt0203-opus-r02-b06` | `73468e2ae24c49f79665c2b64f711e48` | 364.3 |
| 7 | `turn-kd-25-ztt0203-opus-r02-b07` | `9cef23b9e48344f1986cbc6acdf6d49f` | 346.2 |
| 8 | `turn-kd-25-ztt0203-opus-r02-b08` | `b706018a656644c7b57a9f89b4a44f3c` | 551.3 |
| 9 | `turn-kd-25-ztt0203-opus-r02-b09` | `5a8839a13a9e475699de97db0e1971dd` | 503.2 |
| 10 | `turn-kd-25-ztt0203-opus-r02-b10` | `b08af6e7aff34f74bff2d57e252efe78` | 408.8 |
| 11 | `turn-kd-25-ztt0203-opus-r02-b11` | `9a36d7fa87754b9fb7f8d86883ad40d8` | 301.2 |
| 12 | `turn-kd-25-ztt0203-opus-r02-b12` | `c089d80c211640e295dad83711a23093` | 416.3 |
| 13 | `turn-kd-25-ztt0203-opus-r02-b13` | `f72814d67f164d5a889c42581ef64a6f` | 272.8 |

## Result

153 claims: 149 SUPPORTED, 3 UNSUPPORTED, 1 CONTRADICTED; 5 omissions from the whole-page census in batch 1. The receipt builder refused: `{"status": "material_omissions", "retryable": false}`.

| Item | Line | Verdict | Verifier's gap (summary) |
|---|---|---|---|
| T02-098 | 327 | UNSUPPORTED | No candidate documents that closing the terminal window can discard error messages before they are read. |
| T02-107 | 349 | UNSUPPORTED | No candidate supports using a GUI dashboard to notice that an application is unhealthy. |
| T02-168 | 349 | UNSUPPORTED | No candidate supports collecting application logs with terminal commands; the Grafana capture shows metric series, not diagnosis. |
| T02-172 | 641 | CONTRADICTED | The link label says "DEC VT100 User Guide: Operating Information"; the captured page is "Digital VT100 User Guide: Operator Information". |
| Omissions | 610, 612-615 | — | Five `## Sources` entries assert source content (Apple termios INTR/SIGINT, PSReadLine functions and continuation prompt, zsh prompt expansion, zsh history expansion inside double quotes) with no covering claim. |

The omission class is wider than the five lines reported: 30 `## Sources` lines of the page (610-637, 640, 642) have no covering claim in the seed. The next fix round should census the whole class.

## Disposition

No repair in this task (the 0.2 page and seed were frozen for it). The next turn repairs the four negatives and the Sources-coverage class, reseeds with this set's seed as parent, and runs a section-3 fix round. No LEAD ACCEPT request and no Daily Dojo pack follow from this round. The deployed smoke at these bytes (deployment run `47468515533`) and the lab proof (run `47468515446`) remain valid only while the page keeps SHA-256 `3007a6fb…`.
