# Namespaces and Labels source repair, fix 3

The [fix-round-2 verdict](2026-12-07-kubernetes-basics-module-1.7-fix-round2-round-record.md) supported 154 of 155 claims and found one unsupported claim, `KB17-C141`. This repair keeps the Module 1.8 link and removes the promise about what the linked lesson teaches. GPT-6.2 Sol (OpenAI, Codex) prepared the repair under [#2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278).

| Class | Page and claim | Evidence and disposition |
| --- | --- | --- |
| Internal lesson coverage | Line 667, `KB17-C141` | Keep only the link. Module 1.8 blob `57e0917cb9642883eaadd3fffd0a5db286f646ab` has the title `title: "Module 1.8: YAML for Kubernetes"` and route `slug: prerequisites/kubernetes-basics/module-1.8-yaml-kubernetes` at lines 2–3. |
| Internal lesson coverage | Line 154, first sentence of `KB17-C036` | Keep the supported cross-reference. Module 1.5 says “The exercise uses EndpointSlices” at line 150 and demonstrates a backend inspection at line 158. The fresh source round rechecks the full claim because it also cites Module 1.7's changed blob. |
| Internal navigation | Line 12, `KB17-C004` | Keep the prerequisite and Setup links. They make no claim about another lesson's coverage. The fresh source round rechecks the claim because its Setup link cites Module 1.7's changed blob. |

## Seed and reduced packet

- The parent seed SHA-256 is `19876c8a7210db3363ced09bc49fb94ccb75a41d0cbd562528803222ec7ee3d3`. The [prior verdict set](2026-12-07-kubernetes-basics-module-1.7-fix-round2-source-verdicts.json) SHA-256 is `9fc88a702ffd4076fecd21571a779022b2f73a099bd18ef0f6c771e0972cb9d7`.
- The [reseeded inventory](../../citation-seeds/prerequisites-kubernetes-basics-module-1.7-namespaces-labels.json) SHA-256 is `507af4bcc932836508ece92944c0f0d174f51616961399a970e6a7d7bf27825e`. Main's source builder emitted scratch packet SHA-256 `da640ce5b356b7c30bb6b31ef09ac0828ec0825bf0e12f872fe5f14c41354838` and exited 0 with zero literal gaps, zero unwaived link gaps, and zero waivers.
- The packet carries 145 of 155 judgments and reopens 10. It reopens `KB17-C141` for changed wording and nine claims for a changed self-citation snapshot. One batch rechecks all 10 claims. Its omission census covers only changed-context lines 665–667. [Fix-round procedure](../source-receipt-procedure.md#3-fix-round-re-verify-only-what-changed)

## Lab and editorial bindings

The page SHA-256 is `b192bbc2b91f8343fea2e3c0bdcd51900dcf9a85861ab91f90eeb1ca141a6549`. The lab proof now binds that page digest and has SHA-256 `035cacb9977da3c26bf8f691faf92472dd8c8cba018ec0c0b379819f3ac90f72`. The local proof checker bound all 11 blocks. Although the 13 author guidance entries match their parent entries, the changed page digest requires fresh editorial approval and hosted lab proof.
