# YAML for Kubernetes source verification fix round 1

The source receipt builder refused a receipt with `claim_verdict`. Gemini 4 Neon High supported 126 of 127 current claims, including 42 carried judgments and 84 of the 85 reopened claims. It marked `KB18-096` unsupported. There were zero contradictions, unreadable judgments, unsupported guidance premises, omissions or adjudicable verdict flips. The negative concerns the source coverage of the landed lesson. Acceptance is withheld. [Combined verdicts](2026-12-07-kubernetes-basics-module-1.8-fix-round-1-source-verdicts.json)
## Inputs and lineage

The page prepared in [repair PR #4393](https://github.com/kube-dojo/kube-dojo.github.io/pull/4393) landed at `a6ec3635bba3c9be0a45b352d4fce970995438fa`. Its Git blob is `57e0917cb9642883eaadd3fffd0a5db286f646ab` and its SHA-256 is `9a3a79dda22a5a767a6b04c5fe23fd9575d20ea186d258bc5464dd7a60102089`. The seed SHA-256 is `472350340ec67d86c678eed284d893b6c7815f865b551bd87be7f7c709a33c3a`.

The parent seed SHA-256 is `0bc207ec6c0b788d2dba13c75fb7030c8f2e228e16c246818fd40401e732baf1`. The [prior verdict set](2026-12-07-kubernetes-basics-module-1.8-round1-source-verdicts.json) has SHA-256 `62cdc5ebc650cf93e93371ae0c59b2b612f02056bb876738180d82ad04dbbffa`. The main source builder reproduced packet `2ed065ed553290f65ac4d1ca0646ba881a881ef3e24dafc82ae40e9cc0f6ba71` with zero literal gaps, zero unwaived link gaps, and zero waivers. It carries 42 prior judgments and reopens 85. The changed-context census covers lines 229–236, 251–295 and 302–628. KB18-110 retired when its expected-output claim was removed. KB18-128 covers the Cleanup instruction added at line 588.

The eight reduced batches were pinned to unpublished commit `2cef6e9813de0173d93b107657e72e17492e1d21`. Batch 1 checked the changed-context ranges for omissions. Each reply was admitted only after validating the exact binding, model attestation and cited snapshot text. A separate raw-byte replay checked all 76 external captures and re-derived both redactions.

## Editorial

Gemini 4 Neon High on native AGY returned `APPROVE_WITH_NITS` on repair PR head `b48a820ba41b0c013cf96e91051fef3413abac6f`. It bound the same page, seed and proof digests as the repair merge. Teaching scores were 5, 5, 4, 4, 5, 4, 4, 4 (35/40). Practice scores were 5, 4, 5, 4, 5 (23/25). The editor approved all 15 guidance entries and reported four optional nits. Editorial report SHA-256 `27bffaefd7e7811ced247fae3e0fb11af7b310fbd426ed598b0fd1480b102148`. Guidance record SHA-256 `9f0dac276d0bb25b8ea60b49e147fc68cde85ebcd272fe8eb763bf3123977afd`. [Repair evidence](https://github.com/kube-dojo/kube-dojo.github.io/pull/4393)

## Hosted lab and publication

The main-push lab artifact bound the merged checkout, page digest and lab proof SHA-256 `e7f89507cd716a6d6c28b11ec9c62a941385efa001fb21f83a9f9aa79a5524a3`. Artifact 16100702270 verified eight required blocks, 32 exercise statements, nine verification statements and four expected rejections. Its archive SHA-256 is `25adc134b138a818cf163d777fd09a626642d943d7b673285b0b7c6787cf082f`. [Main-push lab run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47909654342/job/146943347561)

Pages served those bytes after push run 47909654413. The live route returned HTTP 200 and passed five exact text checks. HTML SHA-256 `a9886a7735029bbaf1d2b5a26969ccfa495006223b8817a0f828c0724fea24ab`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47909654413) · [Deployed smoke](2026-12-07-kubernetes-basics-module-1.8-fix-round-1-deployed-smoke.json)

## Validated batches

Each selected reply came from `gemini-4-neon-high` on native AGY, attested by its provider stream. Concurrency stayed at one. The runner validated each accepted packet binding and literal source quote before counting it.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | ---: | ---: | ---: | ---: |
| 1 | `9b0945aa4063407abf476498b0da2e28` | 12 | 0 | 0 | 0 |
| 2 | `0ae5a3846c7044cc9c2de78f8d04cedd` | 12 | 0 | 0 | 0 |
| 3 | `0d0155b7febc404fb5649229cc379a5b` | 12 | 0 | 0 | 0 |
| 4 | `f587924e706f41e29fa69295f52ba244` | 12 | 0 | 0 | 0 |
| 5 | `39648ce80406492192042daf29bf5ec4` | 12 | 0 | 0 | 0 |
| 6 | `e5ddd3288aab4f9398383bb56d1ba59a` | 11 | 1 | 0 | 0 |
| 7 | `da545c28d03a4e56b1a3847a2a1780ed` | 12 | 0 | 0 | 0 |
| 8 | `d3cdab86752a49579c4c981661c405f6` | 1 | 0 | 0 | 0 |

The combined verdicts have SHA-256 `ebdb207039e4ac44a25b10ca4915fb4e87096f869e17069456b271efc0b3c5d9`.

## Finding classes

| Class | Meaning | Claims, premises, and omissions |
| --- | --- | --- |
| Deployment selector schema | The admitted Deployment sources omit the LabelSelector matchLabels field. | `KB18-096` |

## Verifier findings

### KB18-096, UNSUPPORTED

Deployment selector schema. Page lines 509–526.

> While apps/v1/types.go, core/v1/types.go, and deployment-v1 support apiVersion apps/v1, kind Deployment, metadata, spec.replicas (*int32), spec.selector (*metav1.LabelSelector), spec.template (PodTemplateSpec), and spec.template.spec.containers[].{name,image}, none of KB18-096's four external candidates defines metav1.LabelSelector's fields or mentions spec.selector.matchLabels. Because the page snapshot cannot prove Kubernetes API schema fields, matchLabels is unsupported by this claim's candidate_source_refs.

## Disposition

`KB18-096` was reopened as `source_changed` after the reviewed-page candidate changed. The new unsupported judgment and the prior supported judgment bind different claim digests. The builder emitted no passing receipt and the lead acceptance gate stays pending.

The Prerequisites lead owns the next source repair. Its remaining evidence requirement is to admit the pinned `LabelSelector.MatchLabels` definition for `KB18-096` and re-verify the affected claim before rebuilding the receipt. [Kubernetes v1.37.0 LabelSelector definition](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/staging/src/k8s.io/apimachinery/pkg/apis/meta/v1/types.go)
