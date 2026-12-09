# Modern DevOps 1.5 source verification repair 3

This record repairs the negatives of [fix round 2](2026-12-09-modern-devops-module-1.5-fix-round-2-record.md) under [#2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) and the [single-page diff exception](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627): two negative claims (MD15-G024, MD15-C093) and two negative premises (MD15-G024.P1, MD15-G024.I5). The fix-round-2 verdicts are the prior set: [combined verdicts](2026-12-09-modern-devops-module-1.5-fix-round-2-source-verdicts.json), SHA-256 `63893b065eeffb2c2954c15b0c17724db78d3eb0a49d6290ec9b6ae4b0d0daee`.

## Author

Claude Opus 5.5 (Anthropic) wrote this repair, the same family that wrote the lesson, the parent seed and repairs [1](2026-12-09-modern-devops-module-1.5-fix1-repair.md) and [2](2026-12-09-modern-devops-module-1.5-fix2-repair.md). The lesson and seed commits carry the trailer `X-Agent: claude/turn-kd-40-md15fix3`. GPT-6.2 Sol (OpenAI), the verifier of every earlier round, verifies fix round 3; the author never verifies it.

## Inputs and outputs

| Item | Before (fix round 2) | After (this repair) |
| --- | --- | --- |
| Lesson | blob `96019e756726ec87a69dcccf0d2aec139d0b8124`, SHA-256 `098293edfa61f509ead64ed761d3ae2e71fe492c1535fa5a4d781560cb7ec4d1`, 584 lines | blob `f38a9635d8f7c8e805a399a3a93b7ce8a6f5a71c`, SHA-256 `69aefb58ba1d5551cbaef46be937674af45ab97e75b3f7c1054af2ffb828a413`, 584 lines |
| Seed | SHA-256 `4445f637ad4275c76af1f9db338ab688717b1ce48eb2164fd1b226e31852f44a` | SHA-256 `ae26b1979cca2d485768b571cbf79400dc0ea2adeccc68b597f3da1fe18e77e5`, `parent` = the fix-2 seed and page |

Three lines changed (331, 339 and 521). The seed keeps all 140 claim IDs (42 advice) and the same 14 sources. The claim texts of MD15-G022, MD15-G024 and MD15-G039 follow the page; G024 and G039 changed premises (below); MD15-C093 changed kind and candidates. Main's `seed` with `--parent-seed` and main's `packet` with the fix-round-2 prior set exited 0, with no literal gap and no link gap, so no waiver is recorded. No external source was recaptured: the 6 retained captures are the fix-round-2 files, byte-identical. The TruffleHog 3.99.0 binary matched the Fleet workflow's pinned archive digest, and no captured text needed a redaction.

## Finding classes and dispositions

| Class | Members | Disposition |
| --- | --- | --- |
| 1 Premise overstates its candidate | `MD15-G024.P1` | Seed only. P1 now reads "The white paper's user satisfaction and productivity group lists active users and retention, and Net Promoter Score or other surveys that measure user satisfaction with a product.", the white paper's group heading and list items. |
| 2 Measure credited beyond its source | `MD15-G024`, `MD15-G024.I5` (line 339); `MD15-G039` (line 521) | Page. Line 339 now says "Lead time for changes, one of the DORA metrics, shows whether delivery got faster, but not which step changed it." It names one metric instead of "a DORA metric such as", because the other DORA metrics (change failure rate, time to restore) do not measure speed. Line 521 now says lead time "shows whether delivery is getting faster but not which step slows it". Both claims add one premise (G024 P7, G039 P8): "The white paper says the ultimate objective of internal platforms is to deliver business value to customers faster." The maturity model's example says build times and lead time alone do not give a complete picture of software delivery, so neither line now draws an overall-delivery conclusion from lead time. |
| 3 Attribution with no external candidate | `MD15-C093` | Seed only. Kind `internal` to `mixed`; the lesson and the repair-1 record stay as Git candidates, and the white paper and the maturity model, both already captured, are added. |
| 4 Scenario word beyond the setup (adjudicated SUPPORTED) | `MD15-G022` (line 331) | Page. "the copied scripts" now reads "the teams' own scripts", matching Quiz 4's setup ("each keep their own deployment scripts"). Line 331 is in the changed Quiz block, so G022 is re-verified in fix round 3 whether or not it changes; the edit removes the one clause the verifier rejected in fix round 2 and reopens no other claim. |

## Class-first census

Class 2 covers every sentence that says what a measure, survey or metric shows, tells or proves. Each was read clause by clause against its claim's own candidates (the white paper's measurement section and the maturity model's measurement aspect).

| Line | Claim | Clause | Disposition |
| --- | --- | --- | --- |
| 254 | G014 row 1 | Active use and retention: "whether teams keep returning to a path, and so whether to keep investing in it, but not why some leave"; "A low survey score flags a problem without locating it" | Kept. Retention is "user growth/churn" in the white paper; investing is bound to P6 (the as-product investment example); a survey measures satisfaction, which is not a cause. Supported in every round. |
| 255 | G014 row 2 | Latency: "Whether requests take long enough to investigate"; "A short wait alone does not show self-service" | Kept. The white paper's efficiency group measures reducing common work; self-service is bound to P4. |
| 256 | G014 row 3 | The four DORA metrics: "Whether delivery on the path is improving" | Kept. The row uses together the four metrics the white paper recommends tracking in its "Product and feature delivery" section to assess delivery on the path; the maturity model's incompleteness example is about build times and lead time alone. Unchanged, so G014 carries its fix-round-2 verdict. (Corrected in the fix-round-3 record PR after review finding F1 on PR #4616: the white paper attaches "the objectives of the platform are being met" to measuring impact on product and feature releases, not to the four readings.) |
| 258, 260 | C060, C061 | The ultimate measure of success; changing survey questions negates tracking progress | Kept. Factual sentences that quote their source. |
| 262 | G015 | "measuring from multiple angles gives a more holistic picture" | Kept. The maturity model's highest measurement level. |
| 339 | G024 | Lead time "shows whether delivery improved" | Narrowed (member). The other clauses (retention, survey, latency, visit count, Goodhart) were each supported as I1–I4, I6 and P4 in fix round 2. |
| 515 | G038 | "a count of portal visits, which none of its groups names"; "Do not rely on one survey alone" | Kept. Supported as I1 and P2. |
| 521 | G039 | Lead time "shows whether delivery is improving" | Narrowed (member). Retention, survey and latency clauses match line 254–255's supported wording. |
| 561 | G043 | "The count shows how many services started from the template, not whether teams kept it or delivered faster" | Kept. Already a speed conclusion, supported in every round. |

Class 1 covers every author premise that names a white-paper group or a maturity-model level. G014 P1 and P2 and G039 P6 use the white paper's group names ("user satisfaction and productivity", "organizational efficiency"); G014 P6 and G039 P7 name the as-product investment level (the model's "Level 3, Scalable — As product"). Every other level a premise names is either a numbered position (first adoption, first investment, next investment, highest measurement) or the model's own level title (dedicated team, extrinsic push, custom processes, standard tooling, self-service solutions, centrally tracked, centrally enabled). Only G024 P1 named a group the paper does not use; it is the member. While touching line 521, Task 6's feedback label "Product delivery" became the white paper's group name "Product and feature delivery".

## Diagrams

The page keeps both Mermaid diagrams (lines 45 and 268), unchanged.

## Reseed and fix-round plan

The scratch fix-round packet (main's `packet` with `--prior-seed` and `--prior-verdicts`, census scope `changed`) carries 95 verdicts and re-verifies 45 claims: 29 `source_changed` (they cite the page itself or a sibling page), 13 `affected` (unchanged claims in the Quiz and Task 6 blocks), 3 `touched` (G022, G024, G039) and no `prior_disputed`. The changed ranges are lines 303–360 and 503–524. The packet SHA-256 is `a25309792eebb4609b895f39aacb31e925909c63b15b117a46fd1d4027a334a5`. G014, G043 and the other measurement-section claims carry. The builder's four reduced batches, in claim order, are:

| Batch | Claims | Count | Advice |
| --- | --- | ---: | ---: |
| 1 | MD15-C005 to MD15-C068 (and the changed-range census) | 12 | 1 |
| 2 | MD15-C069 to MD15-C076 (holds lines 331 and 339) | 12 | 4 |
| 3 | MD15-G025 to MD15-C086 | 12 | 3 |
| 4 | MD15-C087 to MD15-C093 (holds line 521) | 9 | 2 |

The builder gives the census to batch 1; batches 2 and 4 hold the changed lines, so those three prompts name the changed ranges.

## Lab

The repair adds no runnable block. Main's `lab_proof.py inventory` on blob `f38a9635` finds one block in `## Hands-On Exercise`: the YAML catalog entry under Task 4 at line 457, `run: skip`, block SHA-256 `497ada250d4d9f00fd699d7c7d8e2befdae440d116c9b33885caf4ef20211387` (unchanged). The page has four fences, two `mermaid` (lines 45 and 268) and two `yaml` (lines 217 and 456), and no shell or console fence. No claim uses `lab_run` evidence. The lead decides `lab_execution: not_applicable` at acceptance.

## Editorial

Gemini 4 Neon High (task `turn-kd-40-md15fix3-ed1`, pinned head `748e7fefaa78228e1e8a9e5b29917e59bcf12619`) judged the final bytes: APPROVE, 35/40 for the lesson (D1 5, D2 4, D3 4, D4 4, D5 5, D6 4, D7 4, D8 5), 23/25 for the exercise (L1 5, L2 4, L3 5, L4 4, L5 5), 42 of 42 advice claims, the Citation Gate and clauses 1–5 passed, and there is no material finding. Its class check (i) found no other advice sentence that credits one measure with a broader conclusion than its source, and judged line 256's four-metric row within the white paper's statement; class check (ii) found no premise that misnames a white-paper group or a maturity-model level. Its six nits are declined so the approved bytes stay unchanged. The guidance JSON binds this editorial and the final page digest. [Editorial](2026-12-09-modern-devops-module-1.5-fix-3-editorial.md) · [Fix-3 guidance editorial](2026-12-09-modern-devops-module-1.5-fix-3-guidance-editorial.json)

## Verification before review

Main's `verify_module --skip-source-check` passed the lesson at tier T0 with no failed gate. Two gates returned `null`: live source reachability (`sources_all_reachable`), which the flag skips, and the multiple-choice practice gate (`practice_mcq_four_options_with_distractors`), which does not apply to this lesson. The scratch packet built with exit 0 and no coverage gap.
