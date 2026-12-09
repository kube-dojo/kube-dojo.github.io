# Git Deep Dive 9 fix-1 repair

This repair resolves the round-1 negatives of the English lesson [Hooks and Rerere](../../../src/content/docs/prerequisites/git-deep-dive/module-9-hooks-rerere.md). Round 1 refused the receipt with `material_omissions`: 177 supported, 61 unsupported and 0 contradicted claims of 238; 59 supported, 1 unsupported and 0 contradicted premises of 60; 9 omissions; 71 findings in 13 classes. Three flips (GDD9-108, GDD9-112, GDD9-118) were adjudicated unsupported. [Round 1 record](2026-12-08-git-deep-dive-module-9-round1-round-record.md) · [Round 1 verdicts](2026-12-08-git-deep-dive-module-9-round1-source-verdicts.json)

## Author

Grok 4.7 (`grok-4.7`, xAI) authored this repair in dispatch task `turn-kd-38-gdd9fix1` under issue #2278. The same family prepared the page, so the seed's author family stays xAI. The round-1 verifier identity stays Claude Opus 5.5 (`claude-opus-5-5`, Anthropic). The editorial seat, when the page bytes are judged, is Gemini 4 Neon High on AGY, outside both families.

## Inputs

| Input | Value |
| --- | --- |
| Parent page | blob `f5af40a6a8ab511f5e316b9869b567974b0902e7`, SHA-256 `e08ef965b91888ba145d67f9c721d0cf5e24af4fb015526185b40e71a9f10c5f`, 929 lines, 8720 words |
| Repaired page | blob `5888a461167f369be0a77fb8a1c88c5a6c139b3d`, SHA-256 `ce3ba35cac33735a2ed5c00e7b9716981faab911eaf45a348097f52204861bd3`, 924 lines, 8717 words |
| Parent seed | SHA-256 `0971c0ce57de008622ef638b9a8b058a6f4d483b2dd4adef5d9363d747bd737b`, 238 claims, 26 guidance, 23 sources |
| Prior verdict set | SHA-256 `34c1c4f06fa454af31b36722e402eb3aebf19097d61429e31025ed06ab9a500a` |
| Repair seed | SHA-256 `9406490c3e0c5175666a0bab9029f6362b8c8b9af14b703cf69891d2d2d7410e`, 225 claims, 26 guidance, 27 sources |

## Method

Each member was first tried as a seed-only fix. The page changed only where no captured source supports the sentence as written, and the new wording stays inside what that source states. No exercise bash block changed. Seven repeated instruction lines were deleted; the exercise introduction still tells the learner to write the commands before opening a hint or the solution. Label lines that remain on the page stay inside a neighboring claim span, so a removed inventory row is not an unseeded sentence.

New upstream captures, all on the existing allowlist:

| Capture | Attached to |
| --- | --- |
| [git-diff.adoc at v2.56.1](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-diff.adoc) | GDD9-025, GDD9-G02, GDD9-187, GDD9-190 |
| [git-checkout.adoc at v2.56.1](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-checkout.adoc) | GDD9-161 |
| [git-rev-parse.adoc at v2.56.1](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-rev-parse.adoc) | GDD9-096, GDD9-161 |
| [chmod(1)](https://man7.org/linux/man-pages/man1/chmod.1.html) | GDD9-139 |
| [rerere.c at v2.56.1](https://raw.githubusercontent.com/git/git/v2.56.1/rerere.c) | GDD9-G04 (punctuation premise) |

The repaired page blob replaces the parent page blob on claims about this lesson's own words. The Module 8 and Module 10 blobs move with those pages' current objects; this repair does not edit those pages. Guidance claims do not cite this lesson as a premise.

## Finding classes and dispositions

| Class | Members | Disposition |
| --- | --- | --- |
| 1 Omissions: hook order and pre-push layout | O01, O02 | O01 is a page edit: new claim GDD9-213 (lines 59–67) states the drawing's `git commit` order and cites `githooks`. O02 is seed-only: new claim GDD9-214 is the existing line `<local-ref> SP <local-object-name> SP <remote-ref> SP <remote-object-name> LF` and cites `githooks`. |
| 2 Omissions: advice premises | O03–O09 | Seed-only. The advice sentences are unchanged. New premises: GDD9-G02 P3 (also `git-diff`), GDD9-G05 P4, GDD9-G07 P5, GDD9-G10 P2, GDD9-G13 P2, GDD9-G17 P3, GDD9-G22 P2. |
| 3 Lesson scope and attribution | GDD9-010, 038, 102, 180 | GDD9-010 page edit: the opening no longer says the facts below are the Git 2.56.1 manuals; it cites this lesson only. GDD9-038 seed-only: the sentence is unchanged and now cites this lesson beside `git-push`, because it is about this exercise. GDD9-102 and GDD9-180 page edit: "the complete check" becomes "the check", and each cites this lesson rather than `githooks`. |
| 4 Command behavior | GDD9-025, 027, 055, 057, 093, 101, 117, 125, 139, 143, 161, 164, 166, 186, 192 | Seed-only: 025 (`git-diff`), 027 (`githooks` and this lesson), 055 (`git-rerere`), 093 (`git-hook`), 125 (`git-reset`), 161 (`git-checkout` and `git-rev-parse`), 164 and 166 (`git-rerere`). GDD9-117 keeps the hint-label line after GDD9-116 was cut; the hint body is unchanged. Page edits: 057 names the mechanisms the `git-hook` manual documents; 101 says the setup runs `chmod +x` before `git init`; 139 says `chmod +x` adds the execute bit except where the process umask blocks it (`chmod(1)`); 143 retitles the hint "A commit with the same tree"; 186 and 192 are checks, not a report that a hosted run already printed the line. |
| 5 Exercise hook behavior | GDD9-029, 030, 032, 033, 107, 113, 115, 118, 144, 151, 152, 190 | Seed-only, citing the committed exercise. GDD9-032 and GDD9-033 also cite Conventional Commits 1.0.0. GDD9-190 also cites `git-diff` and `revisions`. GDD9-151 keeps the prediction-label line after GDD9-150 was cut; the prediction body is unchanged. |
| 6 Nonfactual inventory rows | GDD9-047, 111, 116, 120, 129, 138, 147, 150, 160, 169, 173, 175, 178, 183 | Cut, and the line deleted, for the repeated instruction "Write the commands before you open the solution": 111, 120, 129, 138, 147, 160, 173. The introduction still says to write the commands first. Cut as an inventory row, line kept inside a neighboring claim: 047, 116 (inside 117), 150 (inside 151), 169, 178 (inside 179), 183 (inside 184). GDD9-175 is a page edit, not a cut: the cleanup goal names the block that changes to `/` and then removes the setup directory. |
| 7 Rerere wording and punctuation | GDD9-056, GDD9-G04 | GDD9-056 page edit: "This lesson checks these English lines from `rerere.c`", not a claim that Git 2.56.1 prints them. GDD9-G04 seed-only: premise P3 states which of those lines include a period, and cites `rerere.c`. |
| 8 Exercise observation without a bound run | GDD9-065, 159 | Page edit. Both drop the claim that `git hook run` did not execute a configured command on the exercise Git. GDD9-159 is now "This exercise does not run `git hook`." |
| 9 Whole-blob search and pipeline status | GDD9-026, 119, 121, 187 | Page edit. GDD9-026 no longer says the hook reads the whole blob. GDD9-119 says a file under the cap that is accepted means the token check did not report a match. GDD9-121 states the hook's `$file` token line, that a failing check prints `COMMIT ABORTED: Quality gates failed.`, that the wide file stays under 1048576 bytes so the size check does not name it, and that the large-file exercise file is 2097152 bytes. GDD9-187 is a check of those aborts and of `--no-verify`, and says the size check does not apply to the wide file. |
| 10 Rebase diagnostic scope | GDD9-171, 172 | GDD9-171 cut: the heading "If continue will not finish" is deleted. GDD9-172 page edit: "If the rebase has not finished, inspect unmerged paths." The hint title is "Inspect unmerged paths". |
| 11 Global configuration write | GDD9-096, 099 | Page edit, with `git-rev-parse` on GDD9-096. The setup unsets each name from `git rev-parse --local-env-vars` (the manual lists names, not values). When `GIT_CONFIG_GLOBAL` is set, Git does not read `$HOME/.gitconfig` or `$XDG_CONFIG_HOME/git/config`. `git config --global` writes `~/.gitconfig`, or the XDG file when that file exists and `~/.gitconfig` does not. The exercise sets `GIT_CONFIG_GLOBAL` and checks `git config --global --show-origin`. |
| 12 Alias example | GDD9-108, 112 | Page edit. The exercise records the manual's example `st = status` and does not run it. The alias manual ignores aliases that hide existing Git commands, except deprecated commands. Equivalence is stated for `git last`, not for that example. |
| 13 Cleanup steps | GDD9-176, 177 | GDD9-176 cut: the old hint title is deleted. GDD9-177 page edit: the cleanup block changes to `/` and then removes the directory the setup created. |

Cuts and their effect on the stated outcomes: the learner still writes the commands before opening a hint, still isolates configuration, still runs the hook and rerere checks, and still removes the temporary directory. Success criteria ask for those checks instead of reporting a hosted observation. The hook-order sentence makes the diagram explicit. The rerere list is what this lesson checks.

## Reseed and packet

`seed` ran with `--parent-seed` (the parent seed above): 225 claims, 26 guidance, 27 sources, seed SHA-256 `9406490c3e0c5175666a0bab9029f6362b8c8b9af14b703cf69891d2d2d7410e`. Main's `packet` with `--prior-seed` and `--prior-verdicts` (the round-1 verdicts above) exited 0 with no unwaived coverage gap. The scratch packet SHA-256 is `0d7eb3e767acf6cbc4e486c2ad9d65bf8eaadfe4c45026ed81a1dfff89b2a719`. It carries 53 claims and re-verifies 172: 74 `source_changed`, 73 `affected`, 17 `guidance_label_changed`, 6 `touched` and 2 `added` (GDD9-213 and GDD9-214). Removed claim ids: GDD9-047, 111, 116, 120, 129, 138, 147, 150, 160, 169, 171, 173, 176, 178, 183. The 17 `guidance_label_changed` rows are Lesson advice labels whose recorded line no longer matches after the line shift; those sentences were not rewritten.

The prior set records `coverage_complete: false`, so `lineage()` sets the census to the whole page:

`census_scope="changed" if verdicts.get("coverage_complete") is True and not full_census and not policy_changed else "page"`

Changed context ranges: lines 18–29, 40–110, 161–234 and 334–900.

### Fix round 1 batch plan

Fifteen batches of at most 12 re-verified claims, in seed order. Batch 1 holds changed lines and owns the whole-page census (`census_scope` is `page`).

| Batch | n | Claims | Lines inside a changed range |
| --- | --- | --- | --- |
| 1 | 12 | GDD9-002, 004, 005, 006, 007, 008, 009, 010, 014, 015, 016, 017 | 11 |
| 2 | 12 | GDD9-018, 019, 020, 021, 022, 023, 024, 025, 026, 027, GDD9-G02, GDD9-029 | 11 |
| 3 | 12 | GDD9-030, 031, 032, 033, 034, 035, GDD9-G03, GDD9-038, 042, 043, 044, 045 | 4 |
| 4 | 12 | GDD9-046, 048, 049, 050, 051, 052, 053, 054, 055, 056, GDD9-G04, GDD9-057 | 12 |
| 5 | 12 | GDD9-058, 059, 060, 061, 062, 063, 064, 065, 066, 067, 068, 069 | 12 |
| 6 | 12 | GDD9-G05, G06, G07, G08, G09, G10, G11, G12, G13, G14, G15, G16 | 1 |
| 7 | 12 | GDD9-G17, G18, G19, G20, G21, G22, G23, G24, G25, G26, GDD9-083, GDD9-093 | 0 |
| 8 | 12 | GDD9-095, 096, 097, 098, 099, 100, 101, 102, 103, 104, 105, 106 | 12 |
| 9 | 12 | GDD9-107, 108, 109, 110, 112, 113, 114, 115, 117, 118, 119, 121 | 12 |
| 10 | 12 | GDD9-122, 123, 124, 125, 126, 127, 128, 130, 131, 132, 133, 134 | 12 |
| 11 | 12 | GDD9-135, 136, 137, 139, 140, 141, 142, 143, 144, 145, 146, 148 | 12 |
| 12 | 12 | GDD9-149, 151, 152, 153, 154, 155, 156, 157, 158, 159, 161, 162 | 12 |
| 13 | 12 | GDD9-163, 164, 165, 166, 167, 168, 170, 172, 174, 175, 177, 179 | 12 |
| 14 | 12 | GDD9-180, 181, 182, 184, 185, 186, 187, 188, 189, 190, 191, 192 | 12 |
| 15 | 4 | GDD9-193, 212, 213, 214 | 2 |

## Editorial

One Gemini 4 Neon High call (Google, native AGY, task `turn-kd-38-gdd9fix1-ed1`) judged the repaired page and approved it: D1–D8 36/40 and L1–L5 22/25, every dimension at least 4, all 26 guidance claims approved, no MATERIAL finding and four NITs, all declined so the page bytes stay final. [Final editorial](2026-12-09-git-deep-dive-module-9-fix-1-final-editorial.md) · [Guidance record](2026-12-09-git-deep-dive-module-9-fix-1-guidance-editorial.json)

## Lab proof

The page changed, so the proof's `page_sha256` is `ce3ba35cac33735a2ed5c00e7b9716981faab911eaf45a348097f52204861bd3`. The nine bash bodies are unchanged, so their statement counts and body digests are unchanged. Fence lines are 361, 472, 513, 578, 618, 667, 720, 801 and 869. `lab_proof check` binds that proof to this page. The hosted "Lab proofs on kind" run is the check on this pull request's head.
