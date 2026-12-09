# Git Deep Dive 9 fix-round-4 repair

[Fix-round-3 record](2026-12-09-git-deep-dive-module-9-fix-round-3-record.md)

## Author

GPT-6.2 Sol (OpenAI, Codex) authored this repair under #2278.
Claude Opus 5.5 (Anthropic) independently verifies the landed lesson.

## Inputs and checks

| Input | SHA-256 or identity |
| --- | --- |
| Previous page | `e729d7590c04cd1ab9dd690996baf0949ddc1d8a26a78bc8c94f2ba886941a0b` |
| Parent seed | `5cce1dc84c25399a19df9c1822460ad8b645ff48215fa68c5a6600f22fc05a5d` |
| Prior verdicts | `52d4b36b1656f1814bae312cc43cac4cc62cf5c6e14bc83ad7a3fa0e2e3e0b0a` |
| Revised page | `4af252692b3524288b06229299694619e8fcba2c45c210a1ee3653776f1046aa` |
| Revised page blob | `8a3944b424598f2e98e698d97ba8e68c8fa82103` |
| Revised seed | `ec4599706662d360cab1653b02d58ecf0c8daf990d18ca3b7aa81c346214fd36` |
| Revised lab proof | `c12f477cbdc377c480429c11b89c6882036a00cafbb2dc796dc9b405e2087039` |
| Scratch packet | `7585531b2f81cb4acbff604b0c763a2279b26a0d42ae022093541815094ea90f` |

The page edits are on lines 139, 242, 291, 292, 338, 448, 450, 570, 687 and 846.
All fourteen fenced blocks, including the diagram and nine lab blocks, match
the prior page byte for byte. The proof checker found all nine required blocks.
A disposable Git repository confirmed that the staged-path filter omits a
worktree-only edit and that `git show` emits the staged bytes after `git add`.
The module verifier returned T0 with all 18 source links reachable.

## Clause census

The census covers all 226 seed entries and the page. A claim can belong to
several classes. Committed lesson evidence for an exercise claim points to
the commands or structure that establish it. Guidance premises use independent
sources.

| Class | Members and dispositions |
| --- | --- |
| A. Staged selection, index syntax and blob output | GDD9-005, -009, -026, -073, -075, -083, -085, -095, -105, -106, -110, -113, -115, -119, -121, -122, -130, -131, -137 and -187 gain the Git 2.56.1 `git-show` capture and the revisions rule where missing. GDD9-005, -025, -026, -073, -106, -149, -151, -161, -187 and -190 check selection separately against the diff manual and the exercise loop. GDD9-073 uses the script's variable name. GDD9-106 limits the read to selected staged paths. GDD9-151 describes the absence of a staged path in the empty-commit example. |
| B. Exercise-specific claims | GDD9-001, -005, -085, -086, -098, -105, -126, -141, -163 and -164 gain the committed exercise as a candidate. GDD9-086 uses the Task 3 bypass and the Task 4 rename and permission tests. GDD9-105 names the exercise hook and points to its implementation. GDD9-G03 and -G23 drop exercise-only clauses from guidance. GDD9-G24 describes the specification's scope field. Applicable earlier clauses retain their assigned command blocks. |
| C. Lesson structure | GDD9-096 says each task has a Goal line. Tasks 6 and 7 place other material first. GDD9-041 and -088 gain the committed section for their statement about scope. GDD9-065, -094, -102, -159, -168, -175, -180, -181 and -184 retain their structural evidence in committed examples or sections. GDD9-213 uses the diagram context and the manual for the hook order. |
| D. Causal Git claims | GDD9-174 attributes the stop to the merge conflict, following the rebase manual, and describes the unmerged path as a separate observation. GDD9-128 removes the inference from a failed commit to the command-line option and makes a successful test commit the precondition for resetting it. GDD9-151 cites staged-path selection for why the unstaged edit is skipped. GDD9-149, -161, -168 and -192 gain the additional commit, diff or rerere configuration rule needed by their conditions. |

## Reduced verifier plan

The same builder as main created the seed with its parent and admitted the
packet with exit 0. No literal or unwaived link gap. The inventory has 226
claims, including 26 guidance entries, across 30 candidate snapshots. The
packet carries 85 claims and reopens 141. Batch 1 owns the omission census for
lines 111–140, 235–246, 284–295 and 334–900.

| Batch | Claim IDs |
| --- | --- |
| 1 | GDD9-001, -215, -005, -006, -009, -010, -024, -025, -026, -027, -G02, -028 |
| 2 | GDD9-029, -030, -031, -032, -033, -034, -035, -G03, -038, -041, -048, -049 |
| 3 | GDD9-050, -056, -057, -060, -065, -066, -067, -068, -069, -G06, -070, -071 |
| 4 | GDD9-072, -073, -074, -G07, -075, -G20, -G21, -G22, -G23, -G24, -G25, -G26 |
| 5 | GDD9-083, -085, -086, -088, -092, -093, -094, -095, -096, -097, -098, -099 |
| 6 | GDD9-100, -101, -102, -103, -104, -105, -106, -107, -108, -109, -110, -112 |
| 7 | GDD9-113, -114, -115, -117, -118, -119, -121, -122, -123, -124, -125, -126 |
| 8 | GDD9-127, -128, -130, -131, -132, -133, -134, -135, -136, -137, -139, -140 |
| 9 | GDD9-141, -142, -143, -144, -145, -146, -148, -149, -151, -152, -153, -154 |
| 10 | GDD9-155, -156, -157, -158, -159, -161, -162, -163, -164, -165, -166, -167 |
| 11 | GDD9-168, -170, -172, -174, -175, -177, -179, -216, -180, -181, -182, -184 |
| 12 | GDD9-185, -186, -187, -188, -189, -190, -191, -192, -193 |
