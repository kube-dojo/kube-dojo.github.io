# Git Deep Dive 9 source fix round 4

The source receipt passed the one-row overlay check across all 226 claims. Page acceptance remains with the stream lead.
The combined verdicts have 226 supported, 0 unsupported, 0 contradicted, 0 unreadable claims out of 226.
Premises have 66 supported, 0 unsupported, 0 contradicted, 0 unreadable across 66 judgments. Omissions: 0.

## Frozen inputs

- Repair PR [#4598](https://github.com/kube-dojo/kube-dojo.github.io/pull/4598) merged at `6d702eb4b9d99331cb719082ddcd5b71be5200a9`.
- Page digest `sha256:4af252692b3524288b06229299694619e8fcba2c45c210a1ee3653776f1046aa`. Seed digest `sha256:ec4599706662d360cab1653b02d58ecf0c8daf990d18ca3b7aa81c346214fd36`.
- Parent seed `sha256:5cce1dc84c25399a19df9c1822460ad8b645ff48215fa68c5a6600f22fc05a5d`. Prior set `sha256:52d4b36b1656f1814bae312cc43cac4cc62cf5c6e14bc83ad7a3fa0e2e3e0b0a`. Packet `sha256:7585531b2f81cb4acbff604b0c763a2279b26a0d42ae022093541815094ea90f`.
- Final verdicts SHA-256 `c2f85b82bb6c234bf62366c0076854d08553df26ce41792590774099ce51b370`. Claude Opus 5.5 (Anthropic) independently verified the source batches.
- The round carried 85 and reopened 141.
- The [final editorial](2026-12-09-git-deep-dive-module-9-fix-4-final-editorial.md) approved 35/40 for the lesson, 21/25 for the lab and 26/26 guidance claims.

## Batches and adjudications

| Batch | Task | Claims |
| --- | --- | --- |
| 1 | `turn-kd-40-gdd9fix4-b01-01` | 12 |
| 2 | `turn-kd-40-gdd9fix4-b02-01` | 12 |
| 3 | `turn-kd-40-gdd9fix4-b03-01` | 12 |
| 4 | `turn-kd-40-gdd9fix4-b04-01` | 12 |
| 5 | `turn-kd-40-gdd9fix4-b05-01` | 12 |
| 6 | `turn-kd-40-gdd9fix4-b06-01` | 12 |
| 7 | `turn-kd-40-gdd9fix4-b07-01` | 12 |
| 8 | `turn-kd-40-gdd9fix4-b08-01` | 12 |
| 9 | `turn-kd-40-gdd9fix4-b09-01` | 12 |
| 10 | `turn-kd-40-gdd9fix4-b10-01` | 12 |
| 11 | `turn-kd-40-gdd9fix4-b11-01` | 12 |
| 12 | `turn-kd-40-gdd9fix4-b12-01` | 9 |

Blind adjudications: 0.

## Rejected attempts

None.

## Hosted lab and publication

- Main-push job `148227052505` on checkout `6d702eb4b9d99331cb719082ddcd5b71be5200a9` passed all 9 blocks. Artifact `16272948597` binds 161 statement records to the page and proof digests. [Lab run 48280435320](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48280435320)
- Pages deployment served HTTP 200 with 6 matching smoke checks. Deployment head `6d702eb4b9d99331cb719082ddcd5b71be5200a9`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48280435030)

## Receipt check

The [receipt](2026-12-09-git-deep-dive-module-9-fix-round-4-source-receipt.json) has SHA-256 `88d50879f1c515c83c11204d8ce764feb49bb4aed544bd67536719f78d0d4f37`.

- Direct check refused `live ledger needs exactly one page row`.
- The unchanged check accepted the receipt using an in-memory copy of the live ledger with one page row. The tracked ledger digest remained unchanged.
- The same check refused the control: `claim GDD9-001 is not SUPPORTED (CONTRADICTED)`.
- Check evidence SHA-256 `017d3f6f237a2656843c380184bfacb1a08a607a04e2fff06dc3747eae671c1a`. Tracked ledger SHA-256 before and after `d9b20721bcf8f0885600944841a59f5d42dc896e8b94fe5b495c4653f53bb5dd`.

## Prior findings by class

| Class | Claim | Round-4 verdict | Repair |
| --- | --- | --- | --- |
| A | GDD9-009 | SUPPORTED | Git's show manual supplies the blob output rule. |
| A | GDD9-026 | SUPPORTED | The captured manual and exercise loop establish the output and byte check. |
| B | GDD9-086 | SUPPORTED | Tasks 3 and 4 establish the bypass, rename and permission examples. |
| C | GDD9-096 | SUPPORTED | The setup prose says each task has a Goal line. |
| A and B | GDD9-105 | SUPPORTED | The heading names the exercise hook and cites its implementation. |
| D | GDD9-174 | SUPPORTED | The rebase stops at the conflict. The unmerged index is a separate observation. |

## Findings

All reopened claims passed. The receipt contains the prior and current bindings for carried judgments.
