# Kubernetes Basics 1.6 ConfigMaps and Secrets source verification fix round 1

The source receipt builder accepted all 111 claims. Gemini 4 Neon High supported all 42 reopened claims, and the builder carried 69 independent judgments from round 1. The round has zero unsupported or contradicted claims, unreadable judgments, negative guidance premises, material omissions and verdict flips. [Combined verdicts](2026-12-07-kubernetes-basics-module-1.6-fix1-source-verdicts.json) · [Source acceptance receipt](2026-12-07-kubernetes-basics-module-1.6-fix1-source-acceptance.json)

## Frozen inputs

The English ConfigMaps and Secrets page has Git blob `88a5fc80246b854537ab6c18a138c246b747de4e` and SHA-256 `2bf3d7fd36a4c493362ebb6bd1a9a43f6e53600fa1ada0c7efa16c61ff0d1b62`. The page, seed and lab proof match the files at repair merge `af54c1d55812b3a25f9fce69bdb03fee320153bb`. The canonical seed has SHA-256 `ba6dcb252237604081b7b20d0009197e50f2e8fd93458aa11abc35860e7f89d4`. The parent seed has SHA-256 `d1a1b83e7e51c858f31a4b8627a3345c28801137fd4ef09cc6a858b3a90b3ea6`. [Repair PR #4375](https://github.com/kube-dojo/kube-dojo.github.io/pull/4375) · [Canonical seed](../../citation-seeds/prerequisites-kubernetes-basics-module-1.6-configmaps-secrets.json) · [Round 1 verdicts](2026-12-07-kubernetes-basics-module-1.6-round1-source-verdicts.json)

Main's source receipt builder reproduced packet SHA-256 `c50c3d15f738229e98df2343391adce448b5afb77fddbb46d617292943318402`. It carried 69 judgments and reopened 42 of 111 claims. Source snapshots changed for 23 claims, context changed for 18 and wording or scope changed for one. The reopened set includes all 14 original negative claims, including the three guidance claims that had four unsupported premises. Batch 1 checked lines 99–161 and 299–355 for omissions. All four reduced packets used unpublished Git pin `92fda1e9e378c8ab286de465053fccb4caffa72a`. Capture replay verified 97 external snapshots and re-derived both recorded redactions. The local module verifier reported T0 with zero gate failures in its offline mode. [Source receipt procedure](../source-receipt-procedure.md)

The Neon editorial reply for head `d6f69af29c537295d13a0ee2ddfb0814483abd5b` binds the same page SHA-256 as the landed page. It approved the lesson at 34/40, the lab at 21/25 and 25 of 25 guidance claims. Its SHA-256 is `4a585f36c501c52a4d5e65b210323d6dfa7cff0fa041f876d7686f997c2b2489`. The guidance editorial record has SHA-256 `92f93fa1d7aa9aa43344234f04753ee51434358de5b2fb9681251a6fb21de01d` and binds the same page SHA-256. The page author and repairer were GPT-6.2 Sol (OpenAI, Codex). The editorial and source judgments are from Gemini 4 Neon High (Google, native AGY). [Repair record](2026-12-07-kubernetes-basics-module-1.6-fix1-repair.md)

The main-push lab artifact binds the repair merge, the page SHA-256 and proof SHA-256 `b61b205000662854b4cfc1b720c9f38bc5f1ae17a03df519dde64ee6b1365c25`. Its manifest and lesson index verified all 77 statement digests. All nine blocks and 77 statements passed. The source seed uses external and Git snapshots for its claims. [Main lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47871562983/job/146812110252)

## Validated batches

Every reply was attested as `gemini-4-neon-high` through native AGY. Concurrency stayed at one. Each reply matched the packet and its claim IDs. Positive evidence used literal quotes from the assigned snapshots.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | ---: | ---: | ---: | ---: |
| 1 | `6c0be4fce0f04426ae22a34b7a184034` | 12 | 0 | 0 | 0 |
| 2 | `d2a67baa4994402d8accab4d42473009` | 12 | 0 | 0 | 0 |
| 3 | `07f2ddd685f846248bdcefb147c9b21c` | 12 | 0 | 0 | 0 |
| 4 | `dd34a32375f2438bbe7ed2cfb64d28c3` | 6 | 0 | 0 | 0 |

## Round 1 findings

The fix round supported all claims in the seven original finding classes. The combined verdicts retain each current judgment and the guidance premise evidence.

| Original class | Claims re-verified |
| --- | --- |
| Mounted Secret refresh and application reload | KB16-026, KB16-027, KB16-034, KB16-048 |
| Secret access permissions | KB16-035 |
| Immutable Secret lifecycle | KB16-042 |
| Tool version check | KB16-061 |
| kind and Docker identity | KB16-065, KB16-066, KB16-067, KB16-089, KB16-090 |
| Command in the pinned BusyBox image | KB16-071 |
| Evidence for lab output | KB16-072 |

## Receipt and ledger check

The combined verdicts have SHA-256 `24a00fb78bab3bfa9f95da920b88049274ef68271b4e6e51257baac7af11a695`. The receipt has SHA-256 `b09fba8e600d4fd96f9959fae1490a9631b8ee99db245d7299c87659f899564e` and binds all 25 guidance approvals to the landed page.

The direct CLI `check` returned `refused: live ledger needs exactly one page row`. The ledger at main `8f1de8abd46a6253934b57620cdd7c3f6503dc26` has SHA-256 `d302a704c2fdded8a6c47969bbc38e67bc2e84715fdb54199dcd5abdbe8115f7` and zero active rows for this lesson. The unchanged `check()` function returned `accepted: true` and `reasons: []` with one in-memory row containing the lesson path and with the retained captures. The overlay digest is `sha256:dd9f9690bf41bd2425f94ce7d24e20568d7766807f9902ffa74fff6e15c535a6`. A scratch receipt with `KB16-001` set to `CONTRADICTED` was refused with `claim_verdict`. The lead owns the live row and the direct check during adoption. [Services check precedent](2026-12-07-kubernetes-basics-module-1.5-fix-round-1-record.md#receipt-and-ledger-check)

## Deployed smoke

The successful Pages workflow deployed `a6ec3635bba3c9be0a45b352d4fce970995438fa`. The smoke recorder matched the deployed Git page bytes, received HTTP 200 and found both requested anchors and all three repaired passages. The smoke record has SHA-256 `c5c2d548a6c0d7d3500ffc12d11af6b631d79751800a668e15d83ac83b841df0`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47909654413) · [Deployed smoke](2026-12-07-kubernetes-basics-module-1.6-fix1-deployed-smoke.json)
