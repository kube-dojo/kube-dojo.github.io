# YAML for Kubernetes source verification, fix round 2

Gemini 4 Neon High supported all 127 claims in the English lesson. The packet carried 124 supported judgments and reopened three claims for new candidate evidence. The verifier returned zero unsupported or contradicted claims, unreadable judgments, unsupported guidance premises, omissions or verdict flips. [Combined verdicts](2026-12-07-kubernetes-basics-module-1.8-fix-round-2-source-verdicts.json) · [Source receipt](2026-12-07-kubernetes-basics-module-1.8-fix-round-2-source-receipt.json)

## Inputs and lineage

The seed repair merged as `acd9673de857a5596fef9bceb0923d0e774f0dfd`. The lesson blob is `57e0917cb9642883eaadd3fffd0a5db286f646ab` and its SHA-256 is `9a3a79dda22a5a767a6b04c5fe23fd9575d20ea186d258bc5464dd7a60102089` in both rounds. The seed SHA-256 changed from `472350340ec67d86c678eed284d893b6c7815f865b551bd87be7f7c709a33c3a` to `e4ddcd10ba3a3d7502d7aef9b3dff73efd7b956b34cd5b1ba9951f8c795d723d`. This round uses the former seed as its parent and the fix-round-1 verdicts at SHA-256 `ebdb207039e4ac44a25b10ca4915fb4e87096f869e17069456b271efc0b3c5d9` as its prior set. [Seed repair PR #4406](https://github.com/kube-dojo/kube-dojo.github.io/pull/4406) · [Fix round 1 record](2026-12-07-kubernetes-basics-module-1.8-fix-round-1-record.md)

The main builder reproduced packet SHA-256 `be3bcc3ca22327699d0265c9f47c12810987c88b4be6a1c3568408441ee5741a` with zero literal gaps, link gaps or waivers. The changed-range census is empty. The combined verdicts have SHA-256 `c6ba702a32eb3e24e2f80bbcee4755da6a6999b8254ff6a90fab0ba7bc0dc68f`.

| Reopened claim | Source evidence and disposition |
| --- | --- |
| `KB18-081` | Supported. Kubernetes v1.37.0 defines `LabelSelector.matchLabels` as a string map. The starter example retains its deliberate API-version and replica-type errors. |
| `KB18-084` | Supported. The pinned apps API defines `DeploymentSpec.Replicas` as `*int32`. The added core API capture defines `PodSpec.Containers` as `[]Container`. |
| `KB18-096` | Supported. The added `LabelSelector` definition establishes the `matchLabels` field in the complete Deployment bundle. |

## Verifier and retained sources

One Gemini 4 Neon High run on AGY verified the reduced batch at unpublished pin `c7a978826cd57306a931c589136412c4d76e8be7`. The builder validated the packet identity, model attestation, snapshot digests and literal source quotations before counting the judgments. The task was `turn-kd-34-kb18fix2-b01-a1`, nonce `a5aeff8c707840509a396b8ec622c670`. Its reply SHA-256 is `9809da5520775441b88a75e01192ce09dbf496553a6b5b422b49e4908bf1f634`.

The retained-source replay checked 77 external captures and re-derived four redaction spans across two snapshots with TruffleHog 3.99.0. The Deployment selector’s prior negative judgment and current supported judgment bind different claim digests.

## Editorial, lab, and deployment

The before and after lesson digests match, and the diff across all 15 `author_guidance` entries is empty. The teaching score of 35/40, practice score of 23/25 and 15 guidance approvals carry at this page digest. The editorial reply SHA-256 is `27bffaefd7e7811ced247fae3e0fb11af7b310fbd426ed598b0fd1480b102148`. The guidance record SHA-256 is `9f0dac276d0bb25b8ea60b49e147fc68cde85ebcd272fe8eb763bf3123977afd`. [Editorial review](https://github.com/kube-dojo/kube-dojo.github.io/pull/4393)

The successful main-push lab ran on lesson merge commit `a6ec3635bba3c9be0a45b352d4fce970995438fa` with identical lesson and proof bytes. The proof SHA-256 is `e7f89507cd716a6d6c28b11ec9c62a941385efa001fb21f83a9f9aa79a5524a3`. Artifact 16100702270 verified eight blocks, 32 exercise statements, nine verification statements and four expected rejections. [Main lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47909654342/job/146943347561)

The live lesson returned HTTP 200 and passed all five text checks at `2026-12-07T22:24:41.318198+00:00`. The successful Pages run deployed commit `84098b92b3969652d554911aa95114d87ac87512` with the same lesson bytes. The served HTML SHA-256 is `a9886a7735029bbaf1d2b5a26969ccfa495006223b8817a0f828c0724fea24ab`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47932286965) · [Deployed smoke](2026-12-07-kubernetes-basics-module-1.8-fix-round-2-deployed-smoke.json)

## Receipt and ledger check

The receipt builder accepted the 127 judgments and the carried editorial. The receipt SHA-256 is `21cf1e251dff74f2acec9d4b6be899f9ed4bfafbf15ba3c27b40a0be0b3e7a9b`. The deployed smoke record SHA-256 is `5b01924bf933660269228167f2f79f2fd42f725b7b372f2c04bdc19963850b9a`.

The direct `check` with retained captures exited 1 with `refused: live ledger needs exactly one page row`. Main at `0c53acac4f096f2a53f030bbe09956e3d8d0efd9` has zero rows for the lesson and ledger SHA-256 `479a480ccb1c986149d4510e6482f92e1b10ced5e86b2de673c2723791ae4d2c`. The existing `check()` function returned `accepted: true` and `reasons: []` when given an in-memory copy with one row for the lesson. The overlay SHA-256 is `72874de1084a4adfce1dab18db84551d1103f4454a43d8172268c3e22d552df8`. The same check refused a receipt copy with KB18-001 marked `CONTRADICTED`. The Prerequisites lead owns the live adoption row. [Precedent for the overlay check](2026-12-07-kubernetes-basics-module-1.2-fix3-round-record.md#verifier-and-replay)
