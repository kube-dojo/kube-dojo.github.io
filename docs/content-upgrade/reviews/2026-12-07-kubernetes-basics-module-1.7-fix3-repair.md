# Namespaces and Labels source repair, fix 3

The [fix-round-2 verdict](2026-12-07-kubernetes-basics-module-1.7-fix-round2-round-record.md) supported 154 of 155 claims and found one unsupported claim, `KB17-C141`. This repair keeps the Module 1.8 link and removes the promise about what the linked lesson teaches. The first editorial review found `KB17-ED-001`, a gap in the teaching before Quiz 1. The repair adds the ClusterRoleBinding mechanism on line 30. GPT-6.2 Sol (OpenAI, Codex) prepared the repair under [#2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278).

| Class | Page and claim | Evidence and disposition |
| --- | --- | --- |
| Internal lesson coverage | Line 667, `KB17-C141` | Keep only the link. Module 1.8 blob `57e0917cb9642883eaadd3fffd0a5db286f646ab` has the title `title: "Module 1.8: YAML for Kubernetes"` and route `slug: prerequisites/kubernetes-basics/module-1.8-yaml-kubernetes` at lines 2–3. |
| Internal lesson coverage | Line 154, first sentence of `KB17-C036` | Keep the supported cross-reference. Module 1.5 says “The exercise uses EndpointSlices” at line 150 and demonstrates a backend inspection at line 158. The fresh source round rechecks the full claim because it also cites Module 1.7's changed blob. |
| Internal navigation | Line 12, `KB17-C004` | Keep the prerequisite and Setup links. They make no claim about another lesson's coverage. The fresh source round rechecks the claim because its Setup link cites Module 1.7's changed blob. |
| Quiz concepts taught before assessment | Quiz 1, lines 222–226, `KB17-ED-001` | Introduce ClusterRoleBinding at line 30, `KB17-C006`. The retained RBAC capture says a ClusterRoleBinding “grants that access cluster-wide.” [Kubernetes RBAC](https://kubernetes.io/docs/reference/access-authn-authz/rbac/#rolebinding-and-clusterrolebinding) |
| Quiz concepts taught before assessment | Quiz 2, lines 231–235 | Lines 42–51 and 86–108 teach namespace scope, equality, set membership and absent label keys. |
| Quiz concepts taught before assessment | Quiz 3, lines 240–242 | Lines 160–179 teach annotation placement, label selection and tool-owned prefixes. |
| Quiz concepts taught before assessment | Quiz 4, lines 247–249 | Lines 181–195 teach CPU defaults, admission and the distinction between new and existing Pods. |

## Seed and reduced packet

- The parent seed SHA-256 is `19876c8a7210db3363ced09bc49fb94ccb75a41d0cbd562528803222ec7ee3d3`. The [prior verdict set](2026-12-07-kubernetes-basics-module-1.7-fix-round2-source-verdicts.json) SHA-256 is `9fc88a702ffd4076fecd21571a779022b2f73a099bd18ef0f6c771e0972cb9d7`.
- The [reseeded inventory](../../citation-seeds/prerequisites-kubernetes-basics-module-1.7-namespaces-labels.json) SHA-256 is `536d48a7f8fe2d4362d52f2915dfde45b8f2ff51c222e1ae6341f581ba6de196`. Main's source builder emitted scratch packet SHA-256 `5723ef24be1dbcf471d951331d021d51cf2438f567e13dbe86094039f1465d97` and exited 0 with zero literal gaps, zero unwaived link gaps, and zero waivers.
- The packet carries 134 of 155 judgments and reopens 21. It reopens two for wording, nine for the updated own-page snapshot, and ten for changed context. Two batches of 12 and nine recheck those claims. Batch 1 censuses lines 28–63 and 665–667 for omissions. [Fix-round procedure](../source-receipt-procedure.md#3-fix-round-re-verify-only-what-changed)

## Lab and editorial bindings

The page SHA-256 is `b36650403f24484ed2053c26445972197dad8d1849590fa39eeeac4221263c6a`. The lab proof now binds that page digest and has SHA-256 `8edb737de2653887ee57f2dfb28cd3839751cc38785afc372b4af58ce89d26a9`. The local proof checker bound all 11 blocks. The 13 guidance entries match the parent entries. The replacement editorial and hosted lab proof each need to bind the new page digest.
