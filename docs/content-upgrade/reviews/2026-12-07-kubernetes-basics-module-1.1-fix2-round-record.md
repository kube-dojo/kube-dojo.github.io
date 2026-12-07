# Kubernetes Basics 1.1 source verification, fix round 2

Gemini 4 Neon High supported all five reopened claims for **Your First Cluster**. The round carries 82 supported judgments and records 87 supported claims in all, with zero unsupported, contradicted or unreadable claims, zero unsupported guidance premises, zero material omissions and zero verdict flips. The source receipt passed the CLI check with retained captures. The lead owns adoption. [Combined verdicts](2026-12-07-kubernetes-basics-module-1.1-fix2-source-verdicts.json) · [Source receipt](2026-12-07-kubernetes-basics-module-1.1-fix2-source-acceptance.json)

## Frozen inputs

The English lesson has Git blob `e7f2a4030d56c718dc03afb2c4a618e9b9e1cb2e` and SHA-256 `9afc932edf54164e50472dabae1872b3f245f55a321a5fee48c2fb3e03686aee` at repair merge `e8d9b68403e3b51863db9152fd38a914f621759b`. The repair changed the seed and evidence. The page and lab proof bytes match the prior reviewed revision. The canonical seed SHA-256 is `be98cb7792cc9113ebdef913300ef6b470791a50cdc8d02a15ad96efb22c9abb`. The parent seed SHA-256 is `85a5d43caa693716b402e331342b51ced6aca11c21644af66dc4762742524a77`. [Repair PR #4358](https://github.com/kube-dojo/kube-dojo.github.io/pull/4358) · [Canonical seed](../../citation-seeds/prerequisites-kubernetes-basics-module-1.1-first-cluster.json)

The fix-round-1 verdict set SHA-256 is `b936eb2f9bfab0b4bb3ccc034e9044f28c0696aaadc44360ca28bd7052c0b6f9`. Main's builder at `277cf169185d30c7e0d7d285234cc501b72cd596` reproduced packet SHA-256 `6f6644171f9a0253bba6f0fefe2f8d2048bffab782ee57eb72bdedc95e59eaec` byte for byte. It reopened `KB11-001`, `KB11-044`, `KB11-050`, `KB11-085` and `KB11-086` for changed sources. These are all five prior negatives. The unchanged page produced an empty set of changed ranges for the omission census. The receipt replayed 86 retained upstream captures against 96 frozen source snapshots, including recorded redactions. [Prior verdicts](2026-12-07-kubernetes-basics-module-1.1-fix1-source-verdicts.json) · [Fix-round procedure](../source-receipt-procedure.md#3-fix-round-re-verify-only-what-changed)

## Validated batch

AGY attested `gemini-4-neon-high` on batch 1 at unpublished Git pin `f8c72094af814ad46090c07a878f12d5b48a6f97`. The round ran one batch at a time.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `5832cc8d19014d509d1eeb97cd0e23a9` | 5 | 0 | 0 | 0 | 0 |

| Finding class | Meaning | Claims |
| --- | --- | --- |
| Negative judgment | The verifier found missing support, contradiction or unreadable evidence. | None |
| Material omission | The changed text makes a material claim outside the inventory. | None |
| Verdict flip | An unchanged claim digest has a changed verdict polarity. | None |

## Receipt and ledger check

The combined verdicts have SHA-256 `80270b598aedd983eb10275420bd035365ea7853e568a9cd6d0add0cf846379b`. The source receipt has SHA-256 `1191f16179dc1289d0ebad472d56b3a5ab8180fa81a565f325b863026568b9b5`. The `check` command with retained captures returned `accepted: true`, `reasons: []` and live ledger digest `sha256:e6d882c078c5a324d65ba77a94fa13dcf44c86d1118363c8ae9a5616810be2af`. The receipt binds editorial approval `turn-kd-33-kb11fix2-ed1` on the final lesson bytes, with teaching 37/40, practice 23/25 and 41 guidance claims approved. The source verdicts support all 132 guidance premises. [Repair PR and editorial evidence](https://github.com/kube-dojo/kube-dojo.github.io/pull/4358)

## Lab and deployed smoke

Main push run [47815432123](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47815432123) and job [146616309597](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47815432123/job/146616309597) passed on `ad1bdf0bffd7ade9b4472c15acfb9c5df76fff68`. The page and proof Git diff between that run and the seed-only repair merge is empty. The proof SHA-256 is `da66a7f72851e42a7540e000556ab79145cca5d786a9fcb5a8a325286d8684b2`. Artifact `16058987088` binds eight passing blocks and 76 observation records, comprising 57 exercise statements and 19 verification commands. The source seed contains zero `lab_run` claims.

Pages run [47842379276](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47842379276) succeeded on `5acfbbcb7ef37aaaf3f4f077c158a448f8da75fc`. The live route returned HTTP 200 and passed all seven exact-string checks, including the hosted scenario link. The deployed smoke record SHA-256 is `ce80bd40d68262765b29676a3576fc26ae3ba7a142bf9a0e1d11646ad78e28b8`. [Deployed smoke record](2026-12-07-kubernetes-basics-module-1.1-fix2-deployed-smoke.json)
