# Modern DevOps 1.3 fix-3 scored editorial

Claude Opus 5.5 (Anthropic), read-only at high effort, returned REVISE on pin `4ee593691cd2121e8b611e4b5a4cbed2860c8e92`. The lesson scored 32/40. D7 is 3. The lab scored 21/25. All ten guidance claims were approved. The citation gate passed. Prediction clauses 1 through 5 passed. The floors are not met. This review is not an approval of these bytes.

The page is parked. This record is the scored editorial. The repair is not landed. The next round is not started. No further repair or editorial was run.

- Page blob `a9b9fe0270d62759fe3604a06662e334983c9c39`, SHA-256 `57fa6157345e9ca66e7111c836c2f9c84a99747014d10fc19540d96a4999f7b4`, 612 lines.
- Task `turn-kd-42-md13fix3d-ed1`, nonce `8e221c7e5bd24f98b32c42cac7bcb2c5`. Duration 292.412 seconds.
- Prompt SHA-256 `1143f9566165837aaa1b315d1324d97637bc531454b0aee6c956305427d6ff44`. Reply SHA-256 `4c53f6430834f0ae852d1bff6f87cbda85cca85158983fb0dc05bec6d5921f14`.
- Module scores: D1 4, D2 4, D3 5, D4 4, D5 4, D6 4, D7 3, D8 4, sum 32. Lab scores: L1 4, L2 4, L3 4, L4 5, L5 4, sum 21.
- The page author is Grok 4.7 (xAI). This reviewer is Anthropic, outside that family. The source verifier is the same model and family as this reviewer.

The closing lines, verbatim: "D7 is 3, so the module sums 32/40 and misses both module floors. The material repetitions are at lines 170/185–186, 196 against 184, 200 against 190, 88 against 126, and 419 against 424." The reply ends with `REVISE`.

Recorded 2026-12-10T05:01:57Z.

## Reply

I scored the pinned page. The verdict is **REVISE**. The citation gate, the lab (21/25), all five prediction clauses and all ten guidance claims pass. The module fails: D7 is 3, so the sum is 32/40. Five material repetitions remain, at lines 170/185–186, 196, 200, 88 and 419/424.

## Module: Module 1.3: CI/CD Pipelines
**File**: src/content/docs/prerequisites/modern-devops/module-1.3-cicd-pipelines.md
**Lines**: 612 (checked with `wc -l`)
**Track**: prerequisites / modern-devops, `[MEDIUM]`

**Byte check** (run in this worktree): `git rev-parse HEAD` gives `4ee593691cd2121e8b611e4b5a4cbed2860c8e92`. The page blob is `a9b9fe0270d62759fe3604a06662e334983c9c39`. `sha256sum` gives `57fa6157345e9ca66e7111c836c2f9c84a99747014d10fc19540d96a4999f7b4`. All three match the pin.

**Line mapping:** `git diff 685efd003 4ee593691` shows that only the four-line "Did You Know?" section moved lines. That confirms the census line shift.

### Module Scores (1-5)

**Pass threshold**: sum >= 33/40 AND every dimension >= 4

| Dimension | Score | Notes |
|-----------|-------|-------|
| D1 Learning Outcomes | 4 | Lines 19–23 use measurable verbs at Bloom level 3 and above: apply, distinguish, compare, decide. Line 20 also has a level-2 "explain" and an odd "do not run either program" constraint inside an outcome. Lines 20 and 23 overlap on the refusal gate. |
| D2 Scaffolding | 4 | Bridges at 33, 58, 82 and 135; it builds on Modules 1.1 and 1.2 (13, 29). Line 45 is an orphan pointer to Task 2, sitting in the CI section. |
| D3 Active Learning | 5 | Predict prompts at 47 and 145, a question at 58, and a prediction in every task (312, 355, 406). A stretch at 514, a transfer card at 566, and quiz scenarios. |
| D4 Real-World Connection | 4 | Concrete consequences: a moving tag (60), `imagePullPolicy: Always` (192), the gap after Recreate versus a manual delete (139), and no rollback when `revisionHistoryLimit` is 0 (156). All scenarios are hypothetical. |
| D5 Assessment Alignment | 4 | Every outcome is tested: Q1→19, Q2→20, Q4→21, Q3 and Q6→22, Q5→23. Q4's answer (228) restates its own prompt (226) word for word, so it is recall with no reasoning. |
| D6 Cognitive Load | 4 | Clear chunks, two diagrams, and worked hints before the commands. Line 21 is one overloaded sentence. |
| D7 Engagement | **3** | Clear and precise, but not well-paced. Patterns → Decision guide → Common Mistakes (164–200) still restates facts in adjacent sections; see the material findings. Line 88 also restates the table row below it. |
| D8 Practitioner Depth | 4 | Patterns (164), anti-patterns with consequences (188–200) and a decision guide (174–186) are all present. Patterns is thin: one pattern plus advice. |
| **Sum** | **32/40** | **Fails:** D7 is below 4 and the sum is below 33. |

### Lab Scores (1-5)

**Pass threshold**: sum >= 21/25 AND every dimension >= 4

| Dimension | Score | Notes |
|-----------|-------|-------|
| L1 Scenario-Based Design | 4 | A real "gate for one file" problem (248). Each step says what to achieve, and the commands are behind hints. |
| L2 Progressive Difficulty | 4 | Setup → store → refuse → promote → restore → stretch (514). |
| L3 Understanding Over Memorization | 4 | Each task asks for a prediction and explains why. Task 3 asks what would happen if the wrong file were copied (406). |
| L4 Hint & Feedback Quality | 5 | Concept, approach and command hints for every task. "If you see X" diagnostics at 308, 364, 415, 461 and 527. The advice at 419 gives away the concept hint at 424 (finding M5). |
| L5 Transfer Potential | 4 | The transfer card (564–575) carries the identity check over to container digests. The stretch (514) generalizes to a second file. |
| **Sum** | **21/25** | Pass |

### Prediction and transfer review

| Field | Evidence |
|-------|----------|
| Reviewed page revision and digest | Commit `4ee593691`, blob `a9b9fe02`, SHA-256 `57fa6157…7b4` |
| Card heading and opening outcome or task line | 564 "Transfer: tag or digest identity"; 566 "This card practises the outcome of deciding whether a tag or a digest is the identity to promote." |
| Card count and placement (record zero if there are no cards) | One card, after the Task 4, Stretch and Cleanup tasks, and before Success criteria (577) |

| Card | Prompt and reveal lines | Distinct inference, diagnosis, or action | Feedback and rendered disclosure | Disposition and destination of any preserved content |
|------|-------------------------|------------------------------------------|----------------------------------|----------------------------------------------------|
| Transfer: tag or digest identity | Prompt 566–568; reveal 570–575 | Diagnose a running image by comparing digests. Q5 (233–235) instead asks which identity to promote. | The `<details>` is closed and its summary (571) does not give the answer. The feedback explains that a tag can move while a digest stays fixed. | Kept. The checksum-versus-digest sentence that used to be at 573 is gone, and 248 and 349 still carry that content. |

| Clause | Result | Page lines and evidence |
|--------|--------|-------------------------|
| 1. Heading and outcome or task | Pass | The card heading is at 564 and its outcome sentence at 566, matching outcome 23. I read "name the outcome" for quiz answers as "open with the answer to the case". On that reading each opening sentence passes: 207 continuous deployment, 214 the SHA-256 comparison, 221 RollingUpdate, 228 GitHub Actions, 235 `latest`, 242 the gap on upgrade. |
| 2. Distinct reasoning and preserved content | Pass | The card is a verification diagnosis. Q5 is a choice of what to promote. Line 60 teaches the principle. No other card or prompt poses the same decision. |
| 3. Card and in-body prompt order, feedback and rendered disclosure | Pass | Prompts come before closed reveals: 47→49, 145→147, 312→314, 355→357, 406→408, 568→570. No summary gives away its answer. |
| 4. Count and placement | Pass | One card, placed after the tasks and before 577. |
| 5. Transition and scope copy | Pass | Line 29's scope sentences set a task boundary (no CI install, registry push or Deployment). Line 29's "It is not a retelling of that module" is borderline but points the learner to Module 1.2. |

**Citation gate: Pass.** There is a `## Sources` section (586–608), inline citations, a scenario labelled "Hypothetical", and a snapshot dated with pinned refs.
- I confirmed the two GitLab runner statements in line 120 live: `curl https://docs.gitlab.com/ci/` returned "These agents can run on physical machines or virtual instances" and "runs the job either locally or in the container".
- I could not re-fetch the GitHub runner statement or the Cosign premise: raw.githubusercontent.com returned HTTP 000 and the proxy refused. For those two I relied on the premises recorded in the seed: G001 P9 "Each job will run inside its own virtual machine **runner**, or inside a container", and G003 P3 "Cosign signatures protect the digests of objects".

### Key Strengths
- Every outcome is tested, and the lab has three hint tiers with error diagnostics per task.
- The safe cleanup guard (549–550) and the checksum-only promotion logic are sound.
- All of Editorial 3's specific lines were fixed: 254/256 is now one sentence at 248, the principle-3 echo at 174 is gone, the rollout-ReplicaSet sentence is gone from both the row and the quiz, the Jenkins pre-announcement is gone, and line 100 now names both rules.

### Key Weaknesses: material repetitions
- **M1, lines 170 / 185–186 against 60 and 64.** Line 170's second sentence restates line 60: a tag can move, an omitted tag means `latest`, and that is harder to track and roll back. Rows 185–186, fifteen lines later, restate the same facts again, and 185's last sentence repeats the advice at 64.
- **M2, line 196 against row 184.** The mistake card still states both facts of row 184: cleanup waits for a complete state, and there is no rollback. Its heading already names the no-rollback result. This is what remains of Editorial 3's 186/202 finding.
- **M3, line 200 against 190 (and 70).** The body of the "scan result" card restates 190's checksum comparison. It never says why a scan result is not identity evidence.
- **M4, line 88 against row 126 and line 82.** Line 88's last sentence states the Trivy row's findings before the table appears. Its "scanner and a signer" also repeats line 82. This is the same kind of repetition as the Jenkins line that was removed.
- **M5, line 419 against 424.** The last sentence of the lesson advice ("copy the stored file and checksum that copy") is repeated by the concept hint five lines later. Because the advice comes first, it gives away that hint.

### Action Required
- [x] Medium
- [x] Specific fixes needed: cut 170's second sentence or rows 185–186; give 196 a consequence that is not in the row; make 200 say why a Trivy result cannot stand in for a checksum; reduce 88 to its table-order sentence; remove the duplicate between 419 and 424.
- Nits, not blocking:
  - Line 86: the bold label and the sentence after it say the same thing.
  - Line 248: the advice repeats the clause just before it ("not a signature").
  - The GitHub Actions clause appears word for word at 21, 226, 228 and 582.
  - "the Deployment page names a StatefulSet" appears three times (139, 179, 242).

## Census rows

Line numbers below are pinned-page lines.

1. Resolved: 33, 45, 58 and 166 no longer restate the artifact fact; 35 is the keeper; 42 and 52 are pointed.
2. Resolved: 37's sentence and 166 are cut; 207 is a pointed quiz answer.
3. Resolved: 166 is cut; 579 is a pointed criterion.
4. Resolved: 39 is the keeper; 207 and 579 are pointed.
5. Kept and acceptable: 19 is the outcome, 47 is the prompt.
6. Kept and acceptable: 27 is the keeper; 58 is now a question; 190, 212 and 248 are pointed.
7. **Still a material repetition:** 170's second sentence and row 186 restate line 60's "a tag can move" within 16 lines (M1).
8. **Still a material repetition:** 170 and row 185 each restate line 60's fact in full: omitted tag, then `latest`, then harder to track and roll back (M1).
9. Kept and acceptable at 60 and 64; the duplicate in row 185's last sentence falls under M1.
10. Kept and acceptable: 60 and the quiz answer at 235.
11. Kept and acceptable: 170's first sentence is the advice; 235 and 573 are pointed.
12. Kept and acceptable: outcome 23 and the transfer opening at 566.
13. Kept and acceptable: outcomes 20 and 23. This is a minor outcome overlap.
14. Kept and acceptable: 62 and the advice at 131.
15. Kept and acceptable: 68 is now one cited sentence; 259 is the reference; 419's premise is pointed.
16. Resolved: the output-format clause is cut from 68; 259 is the keeper.
17. Resolved: the "Did You Know?" section is gone.
18. Resolved: 29 and "Did You Know?" are cut; 252 is the keeper.
19. **Still a material repetition** at 200, whose body restates 190's comparison (M3). The other carriers are pointed.
20. Kept and acceptable: the reveal at 360 and the check at 400.
21. **Still a material repetition** at 88, whose remaining clause states row 126 before the table (M4).
22. Kept and acceptable: 127, 131, 214 and 581.
23. Resolved at 573. 248 and 349 are kept and acceptable; 349 adds the prefix fact.
24. Kept and acceptable: 20, 248 and 584.
25. Resolved: 86 no longer repeats the date (see the nit about its label).
26. Resolved: the CRD sentence is cut from 88; 96 is the keeper.
27. Kept and acceptable: 21, 92, 100, 120, 226, 228 and 582. See the verbatim-echo nit.
28. Kept and acceptable: 93, 100, 226, 228 and 582.
29. Kept and acceptable: 95, 226, 228 and 582.
30. Kept and acceptable: 96, 226, 228 and 582.
31. Kept and acceptable: 94, 226, 228 and 582.
32. Kept and acceptable: 137 and row 180.
33. Kept and acceptable: 139, 150, 172, 178, 242 and 583. Resolved at 194, which now gives a new consequence.
34. Kept and acceptable: 139, 178, 179, 242 and 583. Resolved at 194.
35. Kept and acceptable: 139, 179 and 242. Resolved at 194.
36. Kept and acceptable: 141, 150, 172, 180 and 221.
37. Resolved at row 180; the other carriers are pointed.
38. Resolved: row 180 no longer carries the rounding or default facts.
39. Kept and acceptable: 143, 181, 221 and 583.
40. Kept and acceptable: 154, 182, 221 and 583.
41. **Still a material repetition:** 196 restates row 184's cleanup and no-rollback (M2).
42. **Still a material repetition:** 196 restates row 184's "cleanup after complete" (M2).
43. Resolved: cut from row 184 and from quiz 242.
44. Resolved: cut from row 184 and from 242.
45. Resolved at row 184. 196's "Pod template" is covered by M2.
46. Resolved at 29 and 160. 162, 183 and 221 are kept and acceptable.
47. Resolved: 198 is now a one-line framing.
48. Kept and acceptable: 135, 162, 221 and 583.
49. Resolved: the pointer at 160 is cut; 29 is the keeper.
50. Kept and acceptable: 306, 317, 324, 331 and 349.
51. **Still a material repetition:** 419's last sentence is repeated by the concept hint at 424 (M5).
52. Kept and acceptable: 459, 468 and 475.
53. Kept and acceptable: 270, 364 and 415.
54. Kept and acceptable: 252, 270 and 272.
55. Kept and acceptable: 268, 277 and 284.
56. Kept and acceptable: 302, 527, 529 and 534. The roles differ: recovery, precondition and hint.
57. Kept and acceptable: 534 and 541.

## Guidance

| Claim ID | Line | Verdict | Reason |
|---|---|---|---|
| MD13-G001 | 120 | Approved | Labelled advice. The runner statements match the recorded GitHub and GitLab premises; I confirmed the GitLab ones live. |
| MD13-G002 | 64 | Approved | Labelled advice that follows from line 60's images-page premises. |
| MD13-G003 | 131 | Approved | Labelled. Supported by the descriptor at 62, the Trivy row at 126 and the Cosign premise that signatures protect digests. |
| MD13-G006 | 162 | Approved | Labelled. Follows from principle 3 (158) and the strategy section (135–143). |
| MD13-G007 | 248 | Approved | Labelled. Supported by "it is not a signature" in the same line and by row 127. It repeats that clause (nit). |
| MD13-G008 | 419 | Approved | Labelled. Supported by the `sha256sum` and `cp` premises. Its repetition is finding M5, not a support defect. |
| MD13-G009 | 168 | Approved | Labelled. Follows from where continuous delivery and continuous deployment stop and the rollback practice (37–39). |
| MD13-G018 | 156 | Approved | Labelled. Follows from "set to 0 … will not be able to roll back" in the same paragraph. |
| MD13-C079 | 170 | Approved | Labelled and supported by 60. Its second sentence is a repetition (M1), not unsupported. |
| MD13-C080 | 172 | Approved | Labelled and supported by 139–143. |

D7 is 3, so the module sums 32/40 and misses both module floors. The material repetitions are at lines 170/185–186, 196 against 184, 200 against 190, 88 against 126, and 419 against 424.

REVISE