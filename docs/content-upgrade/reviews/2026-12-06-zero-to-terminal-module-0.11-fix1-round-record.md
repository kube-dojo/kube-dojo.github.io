# ZTT 0.11 source verification fix round 1

The source receipt builder refused a receipt for **Your First Server** after six batches and one adjudication. The combined verdicts contain 108 supported, 1 unsupported and 0 contradicted claims, with 0 omissions. The [combined verdicts](2026-12-06-zero-to-terminal-module-0.11-fix1-source-verdicts.json) are the prior set for the next repair under #2278.

## Frozen inputs

- [Repair #4250](https://github.com/kube-dojo/kube-dojo.github.io/pull/4250) landed at b75d8349e22fa335c6a1cbfa9d3e16f37265956a. The [English lesson](../../../src/content/docs/prerequisites/zero-to-terminal/module-0.11-your-first-server.md) has blob 600c10f82389c5b7cc6687f3dc7a9771c9c507cd and SHA-256 `25433e13347298f8dcfc1000370196a99073fa444dddb6bbc0c18b3e6a34bf7c`.
- The [canonical seed](../../citation-seeds/prerequisites-zero-to-terminal-module-0.11-your-first-server.json) has SHA-256 `3a189ec1d2a9c1a6f48c23e207a66d20a09e488439536b271e2efee34f2b1191`. It binds 109 claims and 55 snapshots, including 48 web captures. The [round 1 verdicts](2026-12-05-zero-to-terminal-module-0.11-round1-source-verdicts.json) have SHA-256 `708a6d8a5dbb9ccf25df89eb4c12e683e96cdaf1a56a4172adcce10aa508b71e`.
- The main builder reproduced packet SHA-256 `2f196361429a8a950d6e66c0f1bd4c15d65b2c5116a56495097c0ef8218b982e` byte for byte with zero literal gaps, zero link gaps and zero waivers. The packet carries 42 prior supported judgments and re-verifies 67 claims. The inventory drops S11-075, and batch 1 performs the whole-page omission check. All 48 retained web captures were rebuilt and the recorded source redaction was re-derived.
- Branch baseline `b75d8349e22fa335c6a1cbfa9d3e16f37265956a` bound all six source calls. The local source pin `fc52d6754d3acb9fb848e2ed284d81182a83125e` adds six batch packets. The separate local adjudication pin `1c05f9460909bb077bc63380bdea6f4480dbda97` adds the single adjudication packet to that same baseline.

## Independent batches and adjudication

All six batches used attested Claude Opus 5.5 (Anthropic), account a, through native Claude Code. The six provider replies were validated against their packet and nonce. The first-batch census reported no omission.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | ---: | ---: | ---: | ---: |
| 1 | 26e53e0bd5c0400a89f5f10d693b4a74 | 12 | 0 | 0 | 0 |
| 2 | fc877b56d7ec42e7986a6be334f566a9 | 12 | 0 | 0 | 0 |
| 3 | 1334de9ed9f742b39ec62799ae3e0c3a | 12 | 0 | 0 | 0 |
| 4 | 60ea1d7ccb9e4c75acd75e6e9f5c5389 | 12 | 0 | 0 | 0 |
| 5 | 11f057a793cc40ac8b959c82b4a7e17c | 11 | 1 | 0 | 0 |
| 6 | ecba52494fb947a3b60f0da9a4710b2b | 7 | 0 | 0 | 0 |

S11-110 at line 217 is supported. The retained curl manual describes the combined effect of silent mode and show-error mode on the progress meter and error messages. The revised claim concerns those options. [curl manual](https://curl.se/docs/manpage.html)

S11-093 at line 260 changed from SUPPORTED to UNSUPPORTED at the same claim digest. The new source batch found support for printing response headers with the body and flagged a gap for printing the status line. The receipt command identified that single flip. One blinded adjudication by Grok 4.7 High (xAI), attested through native Cursor, recorded **UNSUPPORTED**. Its nonce is `6c75b68889794cbdb52e4943cc8a57d9` and the reply SHA-256 is `100eef684e6faa89aff1beca58282dfe9803a5c99854471557b2418aa681607d`.

| Item | Page line | Verdict | Class | Adjudication finding |
| --- | ---: | --- | --- | --- |
| S11-093 | 260 | UNSUPPORTED | Command output | The curl manual establishes that the headers and body share the same output stream. RFC 9110 treats the status line as control data ahead of the headers. The retained candidates give no direct evidence that this curl flag prints the status line. |

The combined verdicts have SHA-256 `924d23cf752c891f91876e9a8a39bde236029c998a9b69c8ec6c2e4d1dde9234`. The builder refused a receipt after applying the adjudication. The next step is a separate repair for the classified gap.

## Evidence at the same page bytes

- The final editorial returned APPROVE_WITH_NITS, scoring the lesson 34/40 and the lab 21/25. Its reply SHA-256 is `e337ed6c89a7b11b55e119332bcb424a64b7808fbb0b5d88e40b832d3d79e0f4`. [Repair evidence](2026-12-05-zero-to-terminal-module-0.11-fix-round1-repair.md)
- The required lab passed 20 of 20 statements in nine blocks. Six optional blocks need an authorized cloud VM. The proof SHA-256 is `525260f87d142636d1df5e74d169cc4a85b50817dfdaad8a9cad9df5242bdb73`. [Repair PR lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47583331555/job/145872568820) · [Main lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47584800592/job/145877217133)
- Pages deployed the repair merge. The live smoke recorded HTTP 200 and five of five exact strings, including the revised progress-meter wording. Smoke SHA-256 `6ef9fd7f98edbeddcd5a157c6d0485d6260c074ef1a2c75e6123703fe373d192`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47584800593) · [Smoke record](2026-12-06-zero-to-terminal-module-0.11-fix1-deployed-smoke.json)
