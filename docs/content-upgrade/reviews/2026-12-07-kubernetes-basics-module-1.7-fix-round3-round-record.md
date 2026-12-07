# Kubernetes Basics 1.7 source verification, fix round 3

The source receipt covers all 155 claims in the English Namespaces and Labels lesson. All are supported, with zero omissions or unsupported premises. One unchanged-digest disagreement was resolved by blind adjudication. The combined verdicts have SHA-256 `477f573bef85cea327d3015a74a4f2d72e70b7daa9cf8243e44f6d7b364658dd`. The receipt has SHA-256 `ac6940aec13d8272293c87bf6a9e919488a7d02d40835863360c61d58e61b165`. [Source verdicts](2026-12-07-kubernetes-basics-module-1.7-fix-round3-source-verdicts.json) · [Source receipt](2026-12-07-kubernetes-basics-module-1.7-fix-round3-source-receipt.json)

## Frozen inputs and independent judgments

Repair PR #4404 merged as `0c53acac4f096f2a53f030bbe09956e3d8d0efd9`. The published page blob is `a0fd5e3022f4a7c53130420111c4ab935bbe55e6`, with SHA-256 `b36650403f24484ed2053c26445972197dad8d1849590fa39eeeac4221263c6a`. The canonical seed SHA-256 is `536d48a7f8fe2d4362d52f2915dfde45b8f2ff51c222e1ae6341f581ba6de196`. The parent seed SHA-256 is `19876c8a7210db3363ced09bc49fb94ccb75a41d0cbd562528803222ec7ee3d3`, and the prior verdicts SHA-256 is `9fc88a702ffd4076fecd21571a779022b2f73a099bd18ef0f6c771e0972cb9d7`. [Repair PR](https://github.com/kube-dojo/kube-dojo.github.io/pull/4404) · [Prior verdict](2026-12-07-kubernetes-basics-module-1.7-fix-round2-round-record.md)

Main's builder reproduced packet SHA-256 `5723ef24be1dbcf471d951331d021d51cf2438f567e13dbe86094039f1465d97`. It carried 134 judgments and reopened 21. The two batches had 12 and nine claims. Batch 1 checked lines 28–63 and 665–667 for omitted claims. Gemini 4 Neon High through native AGY verified both batches. The author was GPT-6.2 Sol through Codex. Both source batches and the adjudication used the local unpublished pin `4533b6442a350f1e6286bdf4f6a389961008e7c3`. [Fix-round procedure](../source-receipt-procedure.md#3-fix-round-re-verify-only-what-changed)

| Class | Claim | Final judgment |
| --- | --- | --- |
| Internal lesson navigation | `KB17-C141`, line 667 | Supported. The link text and route match Module 1.8 frontmatter. |
| RBAC scope before assessment | `KB17-C006`, line 30 | Supported. The captured RBAC guide establishes namespaced RoleBinding and cluster-wide ClusterRoleBinding grants. |
| Context and namespace scoping advice | `KB17-G001`, line 51 | Supported after blind adjudication. The captured multi-cluster tutorial starts with named contexts that have no namespace field, then adds a namespace preference. The adjudicator also verified the explicit command scoping premises. |

| Evidence | Task and nonce | Sealed reply SHA-256 |
| --- | --- | --- |
| Batch 1 | `turn-kd-34-kb17fix3-f3b01a1`, `7b67173f3789446f91b2382bfc7b4a9c` | `1ca2c11f9230c0d22f5de281596287bc83beb49e72b4322cf3d28bf6eb6e5a39` |
| Batch 2 | `turn-kd-34-kb17fix3-f3b02a1`, `b10694abb0f04ea9a0a8b404f47af542` | `9062c3eacea6bd4ab222e7fda956c4bbffa9e5306c40af11889b8e695ab60c5a` |
| Blind adjudication | `turn-kd-34-kb17fix3-f3g001adj2`, `0e04d66c0ac5421b8fdff4ffe47d5972` | `9815226fe4e46061e7fb41a9553fc3292f12885ba7ce4d0fe404b6040bc850d9` |

Batch 1 found the optional-namespace premise of `KB17-G001` unsupported. The claim digest stayed `sha256:8d40569550ad6ff0b88e6412a6d08314b2611645f1d8af527686b6606d407b31`, so the builder refused issuance with `verdict_flip`. Claude Opus 5.5 through native Claude adjudicated from the same captured sources. The first adjudication reply failed schema validation because it supplied `judgments` instead of `claims`. The retained second reply passed schema and literal evidence validation and supported the claim and all its premises.

## Receipt and ledger check

`verify_retained` replayed 121 external captures and re-derived four redaction spans in two captures with TruffleHog 3.99.0. The direct `check` exited 1 with `refused: live ledger needs exactly one page row`. Main at `9f378b5db69c3788c3c47db3d5cb9cb0dcfc0273` had zero active rows for this lesson and ledger SHA-256 `479a480ccb1c986149d4510e6482f92e1b10ced5e86b2de673c2723791ae4d2c`.

The same `check()` function received those ledger bytes with one in-memory row for the lesson. It returned `accepted: true`, `reasons: []`, and overlay digest `sha256:e1285b123b0b252a2b19933d628f17ff8f45f4c97687ca8077ff4b25f9c9d3d1`. The checker also refused a receipt copy with `KB17-C141` set to `CONTRADICTED`. The lead owns the live adoption row.

## Editorial, lab, and publication

The replacement Gemini 4 Neon High editorial approved the exact page at 35/40 for teaching and 21/25 for practice. Every dimension scored at least four. It approved all 13 guidance claims and reported zero material findings. Its sealed reply SHA-256 is `60564cd841afa442ee4d035b25c868dc0bfac519107d969a77952d43e5abbbcc`. The guidance approval record SHA-256 is `e8b0981317b0b18bd5ee046766889ebec46ad7ab5279919ac90cd9cedd6d2111`.

The main-push kind job passed 11 blocks and sealed 42 statements at `0c53acac4f096f2a53f030bbe09956e3d8d0efd9`. The sealed index binds the same page and lab proof SHA-256 `8edb737de2653887ee57f2dfb28cd3839751cc38785afc372b4af58ce89d26a9`. [Main lab run and job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47933393590/job/147027499010)

The live lesson returned HTTP 200 after Pages deployed the repair merge. The smoke recorder passed nine HTML checks at `2026-12-07T22:41:02.716522Z`, including the RBAC explanation and the Module 1.8 link. The HTML SHA-256 is `90a76980582bcf2cb02ab3726e7b2ec8593d9790d9b7449e45bca468ef84e12b`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47933393675) · [Deployed smoke](2026-12-07-kubernetes-basics-module-1.7-fix-round3-deployed-smoke.json)
