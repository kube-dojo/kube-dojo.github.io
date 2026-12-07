# Software and Packages source fix round 2

The source receipt passed for all 204 claims. Gemini 4 Neon High (Google, AGY) reviewed 37 claims whose candidate sources changed in the seed repair. The builder carried 167 supported judgments with their lineage proofs. Batch 1 checked the whole page for omitted material claims. The combined verdicts contain 204 supported, zero unsupported, zero contradicted, zero unreadable, zero omissions and zero verdict flips. [Seed repair #4334](https://github.com/kube-dojo/kube-dojo.github.io/pull/4334), [prior round #4332](https://github.com/kube-dojo/kube-dojo.github.io/pull/4332)

| Class from the prior round | What the verifier checked | Claims and result |
| --- | --- | --- |
| APT package availability | Distribution-specific evidence that the packages in the exercise are available from the relevant archives. | S09-205 and S09-208 supported. |
| Ubuntu applicability of APT instructions | Ubuntu evidence for the install command and its package in the exercise. | S09-205 supported. |

The seed repair's [whole-page census](2026-12-07-zero-to-terminal-module-0.9-fix8-source-repair.md#whole-page-census) names the related page spans and dispositions. The packet uses the two existing Killercoda link waivers for S09-128 and S09-176.

## Evidence bindings

| Input or record | SHA-256 |
| --- | --- |
| Lesson, Git blob `00b807cfcf944b9fd5d7f5237bbbcff10aade83e` | `37b753f5d696db674b1c2f91ecd51b4f999febdddf86ce4dcde4a17384649b71` |
| Seed | `0d86df0c8463963e4cc3fc8d7df978dc08021ccdfbbeeb125b5282b3b543947b` |
| Prior verdicts | `61bae66695151d9fdd1f0593e7454efcd62bc390ebfcb0a94dd0173433c74d77` |
| Rebuilt packet | `88cb50ea5443297e1ef42e1e4be5231e5a29111566a08c916b7d890bdf397fbb` |
| [Combined verdicts](2026-12-07-zero-to-terminal-module-0.9-fix2-source-verdicts.json) | `1cd495395dc26e8844291d82c236b1a46137514f5e17fc34ba3a617906c95daa` |
| [Source receipt](2026-12-07-zero-to-terminal-module-0.9-fix2-source-acceptance.json) | `1539161e6fb6339171b6abe7460144dd6171126340b2e68620d0fcbe92926880` |
| [Deployed smoke](2026-12-07-zero-to-terminal-module-0.9-fix2-source-deployed-smoke.json) | `a90db9f5135c33429adc212c7c248059ccb7f4f18bce634ee209b7fbe7c7b64f` |

Four validated batches contained 12, 12, 12 and 1 claim, with at most two in flight. Batch 2's first attempt ended with `process deadline exceeded`. Its replacement used the same packet and attested model. The runner verified all four reply digests, packet bindings and literal source quotes. The local pin was `97ea5bbe3e21144b2a8e888c04bf2e58d53e1258`, based on main at `aa3d378ec75855c8c761f8402c97b32b679f139e`.

`build_source_receipt check` returned `accepted: true` with an empty reasons list. It replayed all 76 raw captures and reproduced both redactions. The page digest also binds the editorial confirmation on #4322 (34/40 lesson, 22/25 lab) and the successful hosted lab on `7787652148b73e93657ed41c56c0dfef7beb213e` (job `146395009568`, 19 of 19 statements). The live page returned HTTP 200 and passed all six checks after Pages run `47770855921`. [Editorial confirmation](https://github.com/kube-dojo/kube-dojo.github.io/pull/4322), [Hosted lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47748284486/job/146395009568), [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47770855921)

The lead owns the page acceptance decision.
