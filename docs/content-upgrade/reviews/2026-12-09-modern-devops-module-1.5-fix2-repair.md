# Modern DevOps 1.5 source verification repair 2

This record repairs the one negative claim and the one negative premise of [fix round 1](2026-12-09-modern-devops-module-1.5-fix-round-1-record.md) under [#2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) and the [single-page diff exception](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627). The fix-round-1 verdicts are the prior set: [combined verdicts](2026-12-09-modern-devops-module-1.5-fix-round-1-source-verdicts.json), SHA-256 `274d5ac4288c11ad37f798e1ef51c74138058496d5020ec59ddac7b21215c2fa`.

## Author

Claude Opus 5.5 (Anthropic) wrote this repair, the same family that wrote the lesson, the parent seed and [repair 1](2026-12-09-modern-devops-module-1.5-fix1-repair.md). The lesson and seed commits carry the trailer `X-Agent: claude/turn-kd-40-md15fix2`. GPT-6.2 Sol (OpenAI), the verifier of round 1 and fix round 1, verifies fix round 2; the author never verifies it.

## Inputs and outputs

| Item | Before (fix round 1) | After (this repair) |
| --- | --- | --- |
| Lesson | blob `0795bd859d95b1bb02dc521eef6275904bec4592`, SHA-256 `00e85a667b000b7ff7708d77f356443e510a1f602e00dff971a6d5ad25a91f6c`, 584 lines | blob `96019e756726ec87a69dcccf0d2aec139d0b8124`, SHA-256 `098293edfa61f509ead64ed761d3ae2e71fe492c1535fa5a4d781560cb7ec4d1`, 584 lines |
| Seed | SHA-256 `b90cb45451aa7b602b3ce353a8ffcfa91671a11a15cfeb845391bac579f4bd39` | SHA-256 `4445f637ad4275c76af1f9db338ab688717b1ce48eb2164fd1b226e31852f44a`, `parent` = the fix-1 seed and page |

One line changed (line 339). The seed keeps all 140 claim IDs (42 advice), every premise and the same 14 sources; only MD15-G024's text changed. Main's `seed` with `--parent-seed` and main's `packet` with the fix-round-1 prior set exited 0, with no literal gap and no link gap, so no waiver is recorded. No external source was recaptured: the 6 retained captures are the fix-round-1 files, byte-identical. The TruffleHog 3.99.0 binary matched the Fleet workflow's pinned archive digest, and no captured text needed a redaction.

## Finding class and disposition

| Class | Members | Disposition |
| --- | --- | --- |
| Advice outcome no source states (round 1's class 1, re-exposed inside a rewritten advice sentence) | `MD15-G024`, `MD15-G024.I3` ("A golden path can have a high satisfaction score while its usage is falling.") | Cut "a good score can sit beside falling use, and" from Quiz 5's answer (line 339). The sentence now reads "A satisfaction survey such as NPS shows how users rate it, which is a different question: a low score does not say what to fix." It keeps the two clauses the verifier supported in fix round 1 (P5, the separate listing, and I2, a low score alone does not identify a fix). No premise changed. |

## Class-first census

Repair 1 rewrote 23 advice claims: G001, G002, G003, G004, G005, G009, G013, G014, G015, G016, G017, G019, G024, G025, G027, G028, G029, G031, G033, G037, G038, G039 and G042. Each was read clause by clause against the premise a verifier would add, including clauses the verifier had supported before the rewrite. The class is a clause that states an outcome, or a relation between two measures, that no premise or candidate states.

| Claim | Clauses that state an outcome or a relation between measures | Disposition |
| --- | --- | --- |
| G024 | "a good score can sit beside falling use" | Cut (member). The remaining clauses each restate what one measure shows and what it does not (I1, I2, I4, I5, I6 supported in fix round 1), or bind Goodhart's Law to its premise (P4). |
| G014 | Row 1: retention shows "whether to keep investing in it, but not why some leave"; "A low survey score flags a problem without locating it". Row 2: "A short wait alone does not show self-service". Row 3: "The number does not say which step slows it" | Kept. Each says what one measure does not show, the same form as G024's supported I2 and I4; investing is bound to P6 and self-service to P4. None relates two measures to each other. |
| G039 | Retention "and so whether to keep investing, though not why some leave"; latency "but not which step they wait in"; lead time "but not which step slows it"; "call the path self-service only when standard requests also complete without an operator" | Kept, for the same reasons (P7, P5, I1). |
| G038 | "rather than a count of portal visits, which none of its groups names"; "Do not rely on one survey alone" | Kept. The first is the supported I1; the second is P2's multiple-angles statement, not a relation between two measures. |
| G015 | "If a number becomes a target, pair it with a second measure from another group" | Kept. An action bound to P2 and P3, not an outcome. |
| G027 | "A mandate can raise usage, but ... the teams whose needs the new process does not meet still find it difficult" | Kept. Both halves are the maturity model's own example (P1, P2). |
| G037 | "would also need upkeep after launch, when the maturity model says most of the work ... happens" | Kept. Bound to P2. |
| G001–G005, G009, G013, G016, G017, G019, G025, G028, G029, G031, G033, G042 | No outcome or measure-relation clause; repair 1 cut their effect clauses | Kept. |

A search of the whole page for any other sentence relating satisfaction to use, or one measure to another (score, falling, beside, while, even when), found none outside line 339: the measurement table (line 254), the survey advice (line 262) and Task 6's answer (line 521) say only what each measure shows and does not show.

Because only line 339 changed, the census members other than G024 keep their exact bytes. In fix round 2 those in the changed block (G019, G020, G021, G022, G025, G026, G027, the Quiz section) are re-verified as `affected`; the others carry their fix-round-1 verdicts.

## Diagrams

The page keeps both Mermaid diagrams (lines 45 and 268), unchanged.

## Reseed and fix-round plan

The fix-round packet (main's `packet` with `--prior-seed` and `--prior-verdicts`) carries 94 verdicts and re-verifies 46 claims: 31 `source_changed` (they cite the page itself, or sibling module 1.2 or 1.6, whose blobs changed on main after the fix-1 seed), 13 `affected` (unchanged claims in the Quiz block), 1 `touched` (G024) and 1 `prior_disputed` (G011, adjudicated in fix round 1). The census scope is `changed`, over lines 303–360. The packet SHA-256 is `46f487845bb37276b2e360631e829c5113d0d6dd3bd58a3274db5ded350ea8de`. The builder's four reduced batches, in claim order, are:

| Batch | Claims | Count | Advice |
| --- | --- | ---: | ---: |
| 1 | MD15-C004 to MD15-C067 (and the changed-range census) | 12 | 1 |
| 2 | MD15-G019 to MD15-G024 | 12 | 5 |
| 3 | MD15-C075 to MD15-C083 | 12 | 3 |
| 4 | MD15-C084 to MD15-C095 | 10 | 0 |

The builder always gives the census to batch 1; batch 2 holds the changed line, so both prompts name the changed range.

## Lab

The repair adds no runnable block. Main's `lab_proof.py inventory` on blob `96019e75` finds one block in `## Hands-On Exercise`: the YAML catalog entry under Task 4 at line 457, `run: skip`, block SHA-256 `497ada250d4d9f00fd699d7c7d8e2befdae440d116c9b33885caf4ef20211387` (unchanged). The page has four fences, two `mermaid` (lines 45 and 268) and two `yaml` (lines 217 and 456), and no shell or console fence. No claim uses `lab_run` evidence. The lead decides `lab_execution: not_applicable` at acceptance.

## Editorial

Gemini 4 Neon High (task `turn-kd-40-md15fix2-ed1`, pinned head `d810fa856ab5a389d9d7fe586a793ca3a097c3db`) judged the final bytes: APPROVE, 35/40 for the lesson (D1 5, D2 4, D3 4, D4 4, D5 5, D6 4, D7 4, D8 5), 23/25 for the exercise (L1 5, L2 4, L3 5, L4 4, L5 5), 42 of 42 advice claims, the Citation Gate and clauses 1–5 passed, class check (h) found no other advice sentence relating two measures without a premise, and there is no material finding. Its six nits are declined so the approved bytes stay unchanged. The guidance JSON binds this editorial and the final page digest. [Editorial](2026-12-09-modern-devops-module-1.5-fix-2-editorial.md) · [Fix-2 guidance editorial](2026-12-09-modern-devops-module-1.5-fix-2-guidance-editorial.json)

## Verification before review

Main's `verify_module --skip-source-check` passed the lesson at tier T0 with no failed gate. Two gates returned `null`: live source reachability (`sources_all_reachable`), which the flag skips, and the multiple-choice practice gate (`practice_mcq_four_options_with_distractors`), which does not apply to this lesson. (Corrected in the fix-round-2 record PR after review finding F1 on PR #4609.) The packet built with exit 0 and no coverage gap.
