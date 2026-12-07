# Kubernetes Basics 1.7 source verification, fix round 2

The independent verifier supported 154 of 155 claims. The readiness-filter claim `KB17-C036` is supported. The refreshed link claim `KB17-C141` is unsupported. There were zero contradictions, unreadable claims, unsupported guidance premises, material omissions, and verdict flips. The builder refused the receipt with `claim_verdict` for `KB17-C141`. It wrote no receipt for `check`. [Combined verdicts](2026-12-07-kubernetes-basics-module-1.7-fix-round2-source-verdicts.json)

## Frozen inputs and replay

Seed repair [#4396](https://github.com/kube-dojo/kube-dojo.github.io/pull/4396) merged as `4710947a27e9793375658ea1acbf16560912f38f`. The lesson has Git blob `293a6992bda70b3a9e2140f224c3fcbcdf894f10` and SHA-256 `b5fa672197e6d92d21e77d995c5f4cd30c75911871a81b60cd4efd8d79374b96` before and after the repair. The canonical seed changed from SHA-256 `fb8a31c1e7cd27a6e5681cf4be4fe8b2315ee88a9b9748063a48ce9864a7de6f` to `19876c8a7210db3363ced09bc49fb94ccb75a41d0cbd562528803222ec7ee3d3`. Round 2 used the former seed as its parent and the fix-round-1 verdict set at SHA-256 `f0bd0350c0eee4c6afdfedbd5d69666f7ae687bf08d7f6ceef513746d23921ef`. [Prior round](2026-12-07-kubernetes-basics-module-1.7-fix-round1-round-record.md)

Main's builder reproduced packet SHA-256 `dc3cf1281eeb043ba278ca565338622b59615572b79162ec42f0ff5edca8e1da`. The packet carries 153 judgments and reopens two claims with changed candidate evidence. Both reopened claims have new claim digests. The changed-range census is empty because the lesson bytes match round 1. The builder reported zero literal gaps and zero unwaived link gaps. [Source receipt procedure](../source-receipt-procedure.md#3-fix-round-re-verify-only-what-changed)

Gemini 4 Neon High through AGY verified the single reduced batch in read-only mode. Its model family is independent of the page and seed authors' OpenAI family. The validated task `turn-kd-34-kb17fix2-f2b01a1` used nonce `abc5c9e0783c48b7bcf8fc745d0ea9b3` and unpublished pin `163f64b7b7beb94e5292b6d10378598f424ab0ed`. The sealed reply SHA-256 is `2bcb3b1f2af4fa334b5bafa730518a9d7ed7533a4582f3e5fd88887a57b46a8b`. All supporting quotes and cited digests in the reply matched the packet. `verify_retained` replayed 121 upstream captures and re-derived four redaction spans across two captures. The combined verdicts have SHA-256 `9fc88a702ffd4076fecd21571a779022b2f73a099bd18ef0f6c771e0972cb9d7`.

## Claim dispositions

The class census matched the lesson's prerequisite and next-lesson links against the seed. The two reopened claims and the other internal lesson links have these dispositions.

| Class | Claim, line | Disposition | Residual owner |
| --- | --- | --- | --- |
| Template and shell syntax | `KB17-C036`, 154 | Supported. The pinned lab template requires both a nonempty address list and explicit readiness. Existing discovery API evidence covers omitted readiness. | None |
| Internal lesson links | `KB17-C004`, 12 | Carried. The prerequisite links to Modules 1.1, 1.4 and 1.5 keep their prior supported judgment. | None |
| Internal lesson coverage | `KB17-C141`, 667 | Unsupported. The new Module 1.8 blob attests the title and route. The verifier found insufficient evidence for the stated coverage. | Prerequisites workstream (#2278) |

The verifier's rationale for **KB17-C141 UNSUPPORTED** follows verbatim.

> The committed Module 1.8 snapshot (git-object://57e0917cb9642883eaadd3fffd0a5db286f646ab) confirms the exact title ("Module 1.8: YAML for Kubernetes", line 2) and route (slug: prerequisites/kubernetes-basics/module-1.8-yaml-kubernetes, line 3 -> /prerequisites/kubernetes-basics/module-1.8-yaml-kubernetes/), but fails to establish the stated coverage that it "explains how manifests describe the desired state you applied in this exercise." First, Module 1.8 never introduces, uses, or explains the "desired state" concept ("desired" does not appear anywhere in the target); instead, it covers YAML syntax, manifest anatomy (apiVersion, kind, metadata, and resource-specific payloads such as Deployment spec or ConfigMap data so documents become API objects), kubectl explain, common Pod/Deployment/Service/ConfigMap patterns, multi-resource files, and dry-run/diff validation, while deferring declarative APIs and controller reconciliation to the subsequent module (Why Kubernetes Won, line 666). Second, Module 1.7's exercise applied LimitRange and ResourceQuota manifests in addition to Deployment, Service, and Pod, whereas Module 1.8 never mentions LimitRange or ResourceQuota (and the claim's candidate list contains only Module 1.8).

The prior supported judgment bound a different Module 1.8 blob. The changed source digest makes this a fresh negative judgment outside the flip rule. The Prerequisites lead owns the next correction to the scope promised by the link.

## Editorial, lab, and deployment

Both seeds have the same lesson digest and the comparison of all 13 `author_guidance` entries was empty. The lesson 35/40 and lab 21/25 editorial scores and all 13 guidance approvals carry at those bytes. The guidance record SHA-256 is `b62466db8531f2b17c64049509b553146f8227a49f26b28920ba4c7c2585dcc8`. The sealed editorial reply SHA-256 is `300279065380026fe8697c97414536cc798fb3fe41a36cc4c0015da7508dbd04`. [Editorial record](https://github.com/kube-dojo/kube-dojo.github.io/pull/4385#issuecomment-7491735322)

The main-push lab ran on `7858433c9ee22f6daa972d66093b53c433ccacb3`. All 11 blocks passed and the retained artifact binds 42 statement digests. The lesson and proof at that commit match the repair merge. The artifact manifest SHA-256 is `e4d573ae2410b8ec3d4b35c29551e4026f056c8c7e9f55881d225a98fd832134`. [Main lab run and job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47891825079/job/146883824831)

The repair merge deployed successfully. The live lesson returned HTTP 200 and passed all seven HTML checks. Its HTML SHA-256 is `891fb14164a58f6ec8467eab48aee5b83e708f4a3c2f90fa2ceefecbc2caf021`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47915371364) · [Deployed smoke](2026-12-07-kubernetes-basics-module-1.7-fix-round2-deployed-smoke.json)
