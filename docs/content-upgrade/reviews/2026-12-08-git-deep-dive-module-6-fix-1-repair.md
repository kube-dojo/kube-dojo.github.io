# Git Deep Dive 6 source repair 1 (#2278)

The first source round found 18 unsupported claims and zero omissions among 138 claims. The repair keeps all five learning outcomes and resolves the source gaps across the lesson and lab. [Round 1 findings](2026-12-08-git-deep-dive-module-6-round1-round-record.md)

The repair cuts the unsupported single-transition assertion in Section 1. Quiz 1 now asks about a test returning 130 and keeps the decision between skipping one revision and aborting the run. Task 3 compares the candidate and parent with the measured anchor outcomes and checks restoration against the recorded branch and tip. Setup captures the formatter's commit immediately after it is created, so Task 4 can compare the same three attribution approaches using an explicit revision. The missing ignore-file paragraph describes the ordered reads and limits the failure example to a missing configured file.

The seed binds the complete line-range and revision manuals, the tree-ish glossary, the date input documentation, and the matching Git v2.56.1 implementation where the manuals leave details implicit. Setup already clears the three inherited repository selectors before its first Git command. The proof now checks that clearing, the selected index, the formatter patch and the boundary statuses.

## Frozen inputs and packet

| Artifact | SHA-256 |
| --- | --- |
| Parent page | `2ba7e857441d1173b49b6a18e62b7c68ba2e64474add6acdd1b82e02d8aae1ad` |
| Parent seed | `e74419003f8e97f4ecf9bc18fbf63108f81f2a665ab929cbbc38f62204b1bf22` |
| Prior verdicts | `ba5d91e6e8ec55c80d2b6b01bf7600687eaa8508f5db50839102261745f78ce9` |
| Repaired page | `d77d2c54286b7fcbd97bcf4e45b7e3881d906d83d17d260be65042235b34d7e8` |
| Repaired seed | `75df4b83d93a7832e8e9b0b695f0c637cd40b2852cb158b6b4c01df3be80cabb` |
| Rebound proof | `4e6249573c975a6cb12bda91c2f1bb4354c3a7a56cee901503830dd8996e1b2e` |
| Scratch packet | `c18c1fedfc0d809debe150aa5c99fd81e712aa5c7d45a9247250036c789ae0e7` |

GPT-6.2 Sol (OpenAI, Codex) prepared the source repair. The main builder accepted the 138 claims and 62 sources without a link or literal gap or waiver. The seed binds the parent and the packet uses its round 1 verdicts. The packet carries 63 judgments and sends 75 to seven batches, six of 12 and one of three. Batch 1 owns the omission census for the builder's changed ranges. All 18 prior negative claims are reopened. [Source receipt procedure](../source-receipt-procedure.md)

## Final editorial

Gemini 4 Neon High (Google, native AGY) returned PASS at `27cbc91dbe9421cc49958a4f6cd331270a1caa8f`. The repaired page, seed and proof have the digests above. Teaching scored 36/40 (D1–D8: 5, 4, 4, 5, 5, 4, 4, 5) and the lab scored 22/25 (L1–L5: 4, 5, 4, 4, 5). The reviewer approved 35 of 35 guidance claims, with zero material findings. The sealed reply SHA-256 is `0d32855a7904f225ab3e45642320514db8c617413816ea6662aeb0dfe976a8ba`. [Guidance editorial record](2026-12-08-git-deep-dive-module-6-fix-1-guidance-editorial.json)

The reviewer independently replayed the seven required local lab blocks, exercised a skip and an abort in a separate bisection fixture, traced attribution through a copy and an indentation change, and checked cleanup in a pseudo-terminal. The assessment marked the formatter variable's signposting and the wording “preflight statuses” as optional.

Task 3 keeps the boundary diagnosis and log. Task 4 and quiz 3 cover copy, formatting and rename attribution. Tasks 1 and 5 compare snapshot, diff and filtered-history queries. Task 5 audits author and committer dates, paths and patches and saves the observed evidence. The transfer exercise connects the boundary and audit outcomes to a new case.

## Local verification

The shared proof passed all seven required blocks on Git 2.53.0, with 52 learner statements, 48 state assertion entries and three cleanup preconditions. A separate inherited-environment control kept the other repository's head fixed and created no alternate index there. Additional scratch checks exercised grep ref and directory scope, fatal versus no-match statuses, blame ranges and ignore files, literal commas and equivalent date bounds in a non-UTC timezone. The pipeline suite passed 166 tests.
