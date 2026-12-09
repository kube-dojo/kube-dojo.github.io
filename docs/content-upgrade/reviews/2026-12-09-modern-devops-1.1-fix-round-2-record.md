# Modern DevOps 1.1 source fix round 2

The source receipt passed. The verifier supported all 131 claims and all 95 advice premises. The census reported zero omissions. There were zero verdict flips at an unchanged claim digest. [Combined verdicts](2026-12-09-modern-devops-1.1-fix-round-2-source-verdicts.json) · [Source receipt](2026-12-09-modern-devops-1.1-fix-round-2-source-receipt.json)

## Frozen inputs and lineage

The seed-only repair landed in [PR #4556](https://github.com/kube-dojo/kube-dojo.github.io/pull/4556) as `1e0f361410764581968ba6c56a3d23c0637e87ec`. The English page retains blob `ddb3ea7b3a8706f81728174e3ad9682de8bcaf82` and SHA-256 `d8f13b1ebd74e2d978e482719f6a52b83b4a80da5e131c0361b3f1d1c26c06f2`. GPT-6.2 Sol (OpenAI, Codex) prepared and repaired the seed. [Canonical seed](../../citation-seeds/prerequisites-modern-devops-module-1.1-infrastructure-as-code.json)

Main's builder rebuilt scratch packet SHA-256 `ae71893c45bbfea7a5f2eb93e3943d8ef498df73d8f162ff20f476c28d3ffe48` byte for byte from the landed seed SHA-256 `0bc803b90540d77c150a0bf889f89e6cf37d529e6096ea0d2cd4d558d9925def`. The parent seed SHA-256 is `d4df949b24340a0b384476b77caec6111975b837632f90a4a9041045ade60d59` and the prior verdicts SHA-256 is `a04044da402e5bd4176d14dbecb65219ec3830c3075a101c4f935e0440aed79c`. The builder found zero literal gaps, zero link gaps and zero waivers. It carried 129 judgments and reopened `MD11-G004` and `MD11-C063` for `source_changed`. The prior coverage was complete, so batch 1 owned the `changed` census with an empty changed-range list. [Prior verdicts](2026-12-09-modern-devops-1.1-fix-round-1-source-verdicts.json)

## Independent source verification

Claude Opus 5.5 (Anthropic, native Claude, high effort) supplied both round-2 judgments in one read-only batch. The dispatcher attested `claude-opus-5-5`, task `turn-kd-38-md11fix2-b01a` and nonce `babd40d27e634064bdf9d9c50706ac1f` at unpublished pin `cb4173faf1098c0a1779ed8b026c988b17b95864`, whose parent is the repair merge. The reduced packet SHA-256 is `bf8819bc15aec0ea6b130b85b21540b6f17dce2ffbfcc56f0e21bdf89910f9a0`. The first reply passed model and packet binding, claim coverage, digest, candidate, locator and literal quote checks. Both re-opened claims and all eight premises in this batch passed. The prompt reserved the declared `I1` identifier. The verifier kept it and assigned unique IDs to additional implied premises.

| Prior finding class | Reopened judgment | Disposition |
| --- | --- | --- |
| kind-generated node name | `MD11-C063` | Seed-only. The verifier cited kind v0.33.0 `config/types.go` line 120 for the role literal, alongside the pinned default and naming logic. |
| Sensitive values in Terraform state | `MD11-G004`, `MD11-G004.I1` | Seed-only. The verifier cited the retained manage-sensitive-data capture at line 43 for the declared premise on state files. |

The two repaired claim digests changed when their candidate evidence changed. The builder found zero unchanged-digest flips and required no adjudication. There are zero unsupported, contradicted or unreadable judgments in the combined verdicts, including its premises. Combined verdicts SHA-256 is `3a226f12be0bd9b3a0fed9228dff17fefdbafbe8473c12061b8adf618adaa6af`.

## Receipt and ledger check

`receipt` replayed 93 retained upstream captures, including redaction re-derivation, and wrote SHA-256 `836e91cd440458abbf4c442ea9ddabbc0f7f7f2d52c7f38c44f4c2afd2efec24`. The direct `check` against the ledger at the repair merge exited 1 with `refused: live ledger needs exactly one page row`. The ledger SHA-256 is `4c3b94760816040b40b7751a86550deefadaf37281deab38be71ba3b26ce9e66`. The unchanged `check()` function returned `accepted: true` and `reasons: []` with one lesson row in the in-memory ledger copy (SHA-256 `9b3d7a30938a1a336df98b96cc5d07265973a3c0216ec3d07c3a2f5f1a66460b`). It checked the retained raw bytes again. Setting `MD11-C063` to `CONTRADICTED` in a copy of the receipt was refused with `claim MD11-C063 is not SUPPORTED (CONTRADICTED)`. The tracked ledger remains byte-identical.

## Editorial, lab and deployment

The carried Gemini 4 Neon High editorial approves the identical English page at 35/40 for the lesson and 21/25 for practice, with every score at least 4. The guidance record SHA-256 `d6740fa747fc8eb74315fd95c45c45ee2edb12ad9856d2ec52deef7d1abd849d` names exactly the 24 advice claims in this receipt. [Editorial record](2026-12-09-modern-devops-1.1-fix-1-repair.md) · [Guidance editorial](2026-12-09-modern-devops-1.1-fix-1-guidance-editorial.json)

The proof SHA-256 remains `239cb33a9798d4089fbfc53ce7041fb3ffa1cda376d73f982159fdaf0de93a20`. The successful main-push lab at `1cc710d9471e428cba2b6d62df5b6f625fa5839d` binds the same page and proof. Its retained artifact passed 5/5 blocks, 32/32 exercise statements and 10/10 verification statements. Setup stdout included `Client Version: v1.37.3`. [Lab run 48196723548, job 147938329353](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48196723548/job/147938329353)

The live lesson returned HTTP 200 on 2026-12-09 at 01:52:10 UTC. All five HTML checks passed on deployed head `1e0f361410764581968ba6c56a3d23c0637e87ec`. The smoke record SHA-256 is `b902490fa4992c284bc93d47272f39a120a2f6e13799a873f52af753836739f7`. [Pages run 48207558708](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48207558708) · [Deployed smoke](2026-12-09-modern-devops-1.1-fix-round-2-deployed-smoke.json)

## Residual

The source receipt has no outstanding findings. The Prerequisites lead owns acceptance of this evidence. The ledger writer records the lesson after that decision.
