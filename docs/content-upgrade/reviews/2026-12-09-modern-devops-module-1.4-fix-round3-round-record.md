# Modern DevOps 1.4 Observability source fix round 3

The source receipt passed. The full verdict set records 79 supported, 0 unsupported, 0 contradicted claims out of 79. Guidance premises record 83 supported, 0 unsupported, 0 contradicted out of 83. The verifier reported 0 material omissions. The builder found 0 unresolved verdict flips. [Combined verdicts](2026-12-09-modern-devops-module-1.4-fix-round3-source-verdicts.json)

## Frozen inputs and independent verification

Repair [PR #4628](https://github.com/kube-dojo/kube-dojo.github.io/pull/4628) merged as `33e3e506d9c3a3b45f8c57e80bd106ccaa712cd7`. The lesson blob is `45c7771d6f6f72874706c2e27bda435b8e1aece9` and the page SHA-256 is `35c20371f2ae7cd1033f7bb85a9aed444eeffbee471a39658b92dca3782bb10e`. The seed SHA-256 is `f15fb932fd78d343a47bd235805e5bc5e21be5f863c164d3f752f940a06214c0`. The prior verdicts SHA-256 is `c9099ed299c0ad88b4b197784b3e60c8dbe2c411d8564dae746dff7f476f8228`. [Repair record](2026-12-09-modern-devops-module-1.4-fix3-repair.md)

The builder carried 67 judgments and assigned 12 claims to one whole-page census batch. Its full packet SHA-256 is `ffac1f6dbe65dde27afb2905ffe6604c20b78f2dfbacdb7b0a03d0366e67c385`. The batch pin is `42cc8df9f0b0947e6dd2ef23df73c3db2e597a14` and its packet SHA-256 is `a75865089630b898be8e8327b1bff78d6b5ac6eac88bafc4e4d3d8044fd87256`.

Claude Opus 5.5 (Anthropic, native Claude Code) verified the batch at high effort in read-only mode. GPT-6.2 Sol (OpenAI, Codex) authored the repair and seed. Task `turn-kd-41-md14fix3-f3-b01b` and nonce `3bce44258ebc4bd8921ac333c32bc2f3` produced sealed reply `dc71677c5d32b2551b5422c3ea750fa5f5d3d5070bcdfd7186254ef1a95acb20`. The validator checked all 59 supplied citations against each claim's captured candidates.

`turn-kd-41-md14fix3-f3-b01a` was rejected with `guidance_premise_evidence`. The reply used `citation` instead of `source`. A fresh attempt evaluated the same pin with an explicit field example.

## Class dispositions

| Class | Claim | Lineage | Verdict |
| --- | --- | --- | --- |
| Event table and pod phase | `MD14-C037` | `source_changed` | SUPPORTED |
| Event reason and message advice | `MD14-G009` | `source_changed` | SUPPORTED |
| Readiness diagnosis | `MD14-C043` | `source_changed` | SUPPORTED |
| Readiness Event advice | `MD14-G031` | `source_changed` | SUPPORTED |
| Readiness loop output | `MD14-C044` | `source_changed` | SUPPORTED |
| Transfer questions | `MD14-C045` | `source_changed` | SUPPORTED |
| Observed setup output | `MD14-C046` | `added` | SUPPORTED |
| Expected ConfigMap values | `MD14-C047` | `added` | SUPPORTED |
| Expected healthy rollout and pod phase | `MD14-C048` | `added` | SUPPORTED |
| Observed readiness loop output | `MD14-C049` | `added` | SUPPORTED |
| Observed deployment deletion and cleanup | `MD14-C050` | `added` | SUPPORTED |
| Checkout record and series identity | `MD14-C051` | `added` | SUPPORTED |

`MD14-C044` moved from supported in fix round 1 to unsupported when a candidate change reopened it in fix round 2. That transition changed the claim digest. The Event printer and JSONPath support address the two missing links. The former exercise recap in `MD14-C045` now assigns expected and observed criteria to `MD14-C046`–`MD14-C051`.

The repair review noted that `MD14-C047` and `MD14-C048` use documented command semantics and the committed exercise as candidates. The separately replayed `b2v1`–`b2v3`, `b3s3`, and `b3v1` confirm the exercise behavior. For `MD14-C049`, the successful exit of `b4s4` establishes `Running` through the condition on page lines 664–672. The observation's stdout establishes the printed status, access log and Event.

## Editorial, hosted lab and deployed smoke

The existing Claude Opus 5.5 editorial scored 34/40 for teaching and 21/25 for practice. Its 31 advice approvals bind the same lesson digest. The editorial and source verifier share the Anthropic family. [Editorial](2026-12-09-modern-devops-module-1.4-fix1-editorial.md) · [Guidance approval](2026-12-09-modern-devops-module-1.4-fix1-guidance.json)

The successful hosted main-push kind run `48383832874`, job `148588766789`, used checkout `a32acc966ccb249e8f3d30d9857560b058dade66` and proof SHA-256 `302bc6fb175ad4ddfff38ac3ae0b126c33ba367739554c6fa95af8dbbc33c37a`. All 33 observations replayed. Artifact 16325404599 binds the page and proof, and `b4s4` has SHA-256 `e6106a3f36d394fa712c437c57962e35cd6b7a7593d1b1306afc3570cd85de75`. [Hosted lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48383832874/job/148588766789)

The live lesson returned HTTP 200 and passed all five smoke assertions on deployed head `33e3e506d9c3a3b45f8c57e80bd106ccaa712cd7`. The HTML SHA-256 is `1ee0c98f6d871c99dc01d9456849d403b76e015304fa8038aa116d229f42bfbb`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48407916369) · [Smoke record](2026-12-09-modern-devops-module-1.4-fix-round3-deployed-smoke.json)

## Receipt and ledger check

The author independently replayed 74 retained external snapshots and rederived 1 recorded redaction.

`receipt` exited 0 and wrote the [source receipt](2026-12-09-modern-devops-module-1.4-fix-round3-source-receipt.json) with SHA-256 `982f2c27fb64ab10363585ff201463832004f5a2d25d7ff04702f3cef5aad7b8`. The direct check refused with `refused: live ledger needs exactly one page row`. The unchanged `check()` accepted a one-row in-memory overlay with zero reasons and raw-byte verification. The control changed `MD14-C049` to `CONTRADICTED` and was refused with `claim_verdict`. The tracked ledger SHA-256 before and after the check was `cc6ee0c7e34729224e5fdc35cbeef019c2d683356e65fd71e5f729afa5853095`.

The Prerequisites lead owns the acceptance decision under #2278.
