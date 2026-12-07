# Kubernetes Basics 1.4 source verification, fix round 1

Gemini 4 Neon High supported all 40 reopened claims. The fix round carries 47 supported judgments, for 87 supported claims in all. It found zero unsupported, contradicted or unreadable claims, zero unsupported guidance premises, zero material omissions and zero verdict flips. The source receipt was built and accepted by the builder's in-memory ledger check. Adoption awaits the lead's active ledger row. [Combined verdicts](2026-12-07-kubernetes-basics-module-1.4-fix1-source-verdicts.json) · [Source receipt](2026-12-07-kubernetes-basics-module-1.4-fix1-source-acceptance.json)

## Frozen inputs

The English Deployments lesson from repair [#4357](https://github.com/kube-dojo/kube-dojo.github.io/pull/4357) has Git blob `caede7181980c81b7994b9041e9db619fb55da98` and SHA-256 `6fc626cba3644ee395ff0ef491c67679f26d21f0d8efd88cf77a5d2993c246c4` at merge `0685cd4199c9b961438cb467bac7b413afb9035a`. Its canonical seed SHA-256 is `d0a454b93c0347bbcbdb89dca087c84223ce295afb5d81f7c54e757e114bf298`. The parent seed SHA-256 is `99e57c5b80918f815b4452a84e213015102d67a11923ee71346404a68fbcd396`. [Repair record](2026-12-07-kubernetes-basics-module-1.4-fix1-repair.md) · [Canonical seed](../../citation-seeds/prerequisites-kubernetes-basics-module-1.4-deployments.json)

The first-round verdict set from [#4354](https://github.com/kube-dojo/kube-dojo.github.io/pull/4354) has SHA-256 `76884021755d2ad5b2c96ae639dc7497dade1b3dc9fb10b7996d17ac0fc4fb84`. Main's builder at `21c56270711f09d60e18df77a70bbdfd1fd833e3` reproduced the staged packet byte for byte, SHA-256 `8224c565813521db3438dd9d1f947847e483b13f006210718810708bf79bb51e`. The plan reopened 35 claims for changed sources and five for changed context, including all 15 prior negatives. It removed no claims. Batch 1 checked the omission census across lines 174–229 and 414–457. The receipt replayed 71 retained upstream captures against 83 source snapshots and re-derived the recorded redactions with TruffleHog 3.99.0. The optional Killercoda link waiver remains in the seed. [First-round record](2026-12-07-kubernetes-basics-module-1.4-round1-round-record.md) · [Fix-round procedure](../source-receipt-procedure.md#3-fix-round-re-verify-only-what-changed)

## Validated batches

AGY attested `gemini-4-neon-high` on all four accepted replies. The reduced packets shared unpublished Git pin `32c0f153ade0e6e027e18844d9bb2c23a34ed735`. Concurrency peaked at two. Batch 2's first attempt reached its 20-minute deadline without a reply, then the same packet validated on a new attempt.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `87841fbd7cb742b6a987f3fc85e0bbf8` | 12 | 0 | 0 | 0 | 0 |
| 2 | `554f2ad788b442edb5d290f17a964e24` | 12 | 0 | 0 | 0 | 0 |
| 3 | `901b37d7943944719f68e38a7d50a9b6` | 12 | 0 | 0 | 0 | 0 |
| 4 | `72320d3f150a48cab48b14a361201c88` | 4 | 0 | 0 | 0 | 0 |

| Finding class | Meaning | Claims |
| --- | --- | --- |
| Negative judgment | The verifier found missing support, contradiction or unreadable evidence. | None |
| Material omission | The changed text makes a material claim outside the inventory. | None |
| Verdict flip | An unchanged claim digest has a changed verdict polarity. | None |

## Receipt and ledger check

The combined verdicts have SHA-256 `ca3a9c478e841976b4da9eafb9d5734bef57933c16f4262bc45a5bb1f3de15ea`. The source receipt has SHA-256 `a7d6c38b785d0996eaae30bbfc71d62101f96b1f04739d6249e1d32014d47eac`. It binds the guidance editorial record `turn-kd-33-kb14fix1-ed1`, which approved all 24 guidance claims on the final page bytes. The exact-byte editorial review scored teaching 34/40 and practice 21/25. [Repair PR](https://github.com/kube-dojo/kube-dojo.github.io/pull/4357)

The CLI `check` with retained captures returned `refused: live ledger needs exactly one page row`. Main at `5acfbbcb7ef37aaaf3f4f077c158a448f8da75fc` has zero active rows for this lesson. Its ledger SHA-256 is `e6d882c078c5a324d65ba77a94fa13dcf44c86d1118363c8ae9a5616810be2af`. The builder's unchanged `check()` function received those bytes with one in-memory row containing only the lesson's path. It returned `accepted: true`, `reasons: []` and overlay digest `sha256:e29d81613dc35a98034991b85d258709c89919d00174a84d3436f7cdb31a7c11`. A copy with `KB14-001` set to `CONTRADICTED` was refused. The lead owns the real row and can run the direct CLI check during adoption. [Prior example of the same check](2026-12-05-cka-module-2.2-fix3-round-record.md#check)

## Lab and deployed smoke

The repair's main push lab run [47833410562](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47833410562) was cancelled before a job ran. Main push run [47834728865](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47834728865) and job [146685294950](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47834728865/job/146685294950) passed on descendant `21c56270711f09d60e18df77a70bbdfd1fd833e3`. The page and proof have an empty Git diff against the repair merge. Artifact `16066044301` binds seven passing blocks and 71 statement records to those file bytes. The proof SHA-256 is `7966f530e5b43567d19f5b72adb9a9200e5216d50e2c7697d07cf52169fb7646`. The source seed contains zero `lab_run` claims.

Pages run [47834728949](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47834728949) deployed the same page bytes. The live route returned HTTP 200 and passed all seven exact-string checks, including the two repaired passages. The smoke record SHA-256 is `24d9780d03c9efced8df20013c6b3f9f5dcb18b4b4f68b404e8f2f6579d0fb5e`. [Deployed smoke record](2026-12-07-kubernetes-basics-module-1.4-fix1-deployed-smoke.json)
