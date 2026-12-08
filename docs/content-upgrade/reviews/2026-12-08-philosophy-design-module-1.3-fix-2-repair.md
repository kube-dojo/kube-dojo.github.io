# Philosophy & Design 1.3 source repair for fix round 2

## Repair scope

GPT-6.2 Sol (OpenAI, Codex) repaired two claims in the English lesson for [#2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278). Fix round 1 supported 49 of 51 claims and identified one contradiction and one unsupported claim after adjudication. [Fix round 1 record](2026-12-08-philosophy-design-module-1.3-fix-round-1-round-record.md)

| Finding class | Class census and repair |
| --- | --- |
| Stale lesson title | Compared seven displayed lesson titles against linked frontmatter. `PD13-003` was the only mismatch. Its Module 1.1 label now matches `Module 1.1: Kubernetes Origins and Orchestration Tradeoffs` at the existing route. |
| Exam objective provenance and study advice | Checked the snapshot, exam outline rows, and Sources section against their seeded sources. `PD13-004` was the only provenance statement that exceeded its candidates. The table now credits the Linux Foundation outlines. The CKA capture says “Implement and configure a highly-available control plane,” the CKAD capture says “Use the Helm package manager to deploy existing packages,” and the CKS capture says “Implement Pod-to-Pod encryption (Cilium, Istio).” The recheck paragraph has a visible `Study advice` label and a distinct guidance claim, `PD13-G23`, with FAQ and CNCF curriculum repository evidence. |

## Exact inputs and packet plan

The lesson changed from SHA-256 `f3161c54439b112fed51dcaada8bb764408f2e83173f35abad29ad681e22e172` to `7d1a2ec54ddbe603bdbba0116d0364d9bc161d04afebbb1cca54aef762ef4ead`, Git blob `a1f3378370300c5206c1d66d9cc94b574087b56f`. The canonical seed changed from SHA-256 `05cb13854b21b366c8b02eeca9b9b6468beae5a33932defa54e713eef97bf089` to `73ee9d60fef5cfb7250eff526b3709731983f51d4c4707a9315fb7353951428a`. The former seed is the parent. The prior verdicts have SHA-256 `ba6575e81abc693347929ab8ff1a2a9c680a9c622f74c56897428f7c4fe85d8d`. [Canonical seed](../../citation-seeds/prerequisites-philosophy-design-module-1.3-what-we-dont-cover.json) · [Prior verdicts](2026-12-08-philosophy-design-module-1.3-fix-round-1-source-verdicts.json)

Main's builder, blob `12b396707ad4093f3030d8ea684670253619699c`, produced packet SHA-256 `107f7207517feec012bb06ddf8403fe2af5e4ddf9c7e9c0d97836ad0412d2d9d`. The command exited 0 with zero literal gaps, zero unwaived link gaps, and zero waivers. Zero judgments carried. The packet reopened all 52 claims, including one new guidance claim. The first-block edit reaches every page section, so the changed-context range spans lines 1–205.

| Batch | Claims | Claim span in seed order |
| --- | ---: | --- |
| 1 | 12 | `PD13-001` through `PD13-G03`. Owns the changed-context census on lines 1–205. |
| 2 | 12 | `PD13-G04` through `PD13-G10`. Includes the exam snapshot and new recheck guidance. |
| 3 | 12 | `PD13-G21` through `PD13-G13`. Includes the command explanations, related lessons, and first quiz response. |
| 4 | 12 | `PD13-G14` through `PD13-G17`. Includes the remaining quizzes and starter backlog. |
| 5 | 4 | `PD13-G18` through `PD13-017`. Includes the last hint, sample calendar, sources, and next lesson. |

## Editorial review and lab applicability

Gemini 4 Neon High (Google, native AGY) approved the exact page and seed at pin `a33276af4fae158340a9dd03ae9b28232261c8aa`. The editorial finished on `2026-12-08T03:47:20Z` and reported no findings. Teaching scored 35/40 (5, 4, 5, 4, 5, 4, 4, 4). Practice scored 23/25 (4, 5, 5, 4, 5). All 23 guidance decisions were approvals with labels verified against the page.

The sealed editorial reply SHA-256 is `19358e9f336a687621185bd9f94d895124cae29d1a63db1daeb2f9e3f46bacf0`. The guidance approval JSON has file SHA-256 `7e4d07657b26fb71f6c159ed8c266be3e2d92d5a7d5954d9473e64d7adaf1cd9` and canonical digest `sha256:17a5f646db94a2857cecc3078e13465bbc1e88854d3b836f97ed58ba1735eb54`. Both are retained in the repair evidence archive.

`lab_proof.py inventory` found zero runnable blocks on blob `a1f3378370300c5206c1d66d9cc94b574087b56f`. The scope section contains one Mermaid diagram. The worked example and written exercise contain zero fences. Proposed `lab_execution: not_applicable` binds these bytes.

`scripts/test_pipeline.py` passed 166 tests. `scripts/check_site_health.py` checked 8,225 links with zero errors and four warnings on files outside the repair. `git diff --check` passed. The PR's Astro job is the render and schema check.
