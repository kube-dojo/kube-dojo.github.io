# Whole-page editorial review: prerequisites/zero-to-terminal/module-0.3-first-commands.md (call 2, repair candidate bytes)

Editorial layer for the 0.3 source-link repair candidate: blob `2f010d84f3406824c51989085e93b790c3c95a9a`, digest `sha256:bc465497ce6d00e3227f6adcaf26021c93e3892a7a5e3f9afed97c17a1300fe8`. These are not the final bytes: after this call the exercise's Step 1 was made runnable from a fresh home (see the [source-repair record](2026-12-05-zero-to-terminal-module-0.3-source-repair.md)), call 3 ([record](2026-12-05-zero-to-terminal-module-0.3-editorial-call3.md)) scored the bytes with that change, and call 4 ([record](2026-12-05-zero-to-terminal-module-0.3-editorial-call4.md)) scores the final bytes after three of call 3's nits were fixed. This record keeps call 2's findings and their dispositions.

## Provenance

- Review task: `turn-kd-25-ztt0203-opus-03-ed2`, run nonce `f58ca3cb1c17403db6ae8b0d81a3e308`, status `done`, 512.0 s, finished 2026-12-05T03:02:57Z. This is an editorial call, not the PR's review of record. claude-cto authorized call 2 on the pushed candidate.
- Reviewer: `grok-4.7-high` (family xai, native Cursor CLI), effort high, read-only. The installed resolver (`closeout_cli resolve-reviewer --author-model claude-opus-5-5 --subject-family openai --review-profile code --risk low`) ranked AGY `gemini-4-neon-high` first and Grok as the next eligible seat; the dispatching task's single AGY slot was held by a source-verifier batch, so the brief's capacity rule sent the call to Grok.
- Authors: page and the five reference replacements `gpt-6.2-sol` (openai, `turn-kd-24-ztt2-sol`); branch commit `claude-opus-5-5` (anthropic, `turn-kd-25-ztt0203-opus`). The reviewer is outside both families.
- Reviewed head: `006717bcdddd4fdd9d1ff867e83c892c5c0c150f`.
- Rubric: `docs/quality-rubric.md` (D1-D8, L1-L5) and `docs/review-contract.md`.
- Verdict: `APPROVE_WITH_NITS`. Module 33/40, lab 21/25, every dimension at least 4. No material findings, 7 nits. All round-1 findings (M1-M6 and the clause-5 transition) are resolved.
- The reply below is verbatim with one redaction: the absolute path of the review worktree on line 5 is replaced by `<review worktree>`. The unredacted reply's sha256 `23e961719ed605a689f7aeba7e59cfdf5088fb9b77aa878da34307ac490abf18` equals the dispatcher's `result_sha256`.

## Finding dispositions (author)

No material findings. The nits are wording, overlap and tier items; none blocks a stated outcome and none breaks a rubric floor.

| Nit | Lines (call-2 bytes) | Disposition |
|---|---|---|
| 1. Several analogies for the same commands | 80, 96, 370, 412 | Carried for the next content revision. |
| 2. `[MEDIUM]` tier label against a beginner lab | 14 | Carried; the reviewer itself routes it to a retier follow-up. |
| 3. Pipe concurrency sentence beyond the question asked | 407-408 | Carried for the next content revision. |
| 4. Opening a terminal and reading the prompt overlap module 0.2 | 39-41, 52-58 | Carried for the next content revision. |
| 5. zsh `history` sentence in the Ubuntu lesson | 400 | Carried for the next content revision. |
| 6. Quiz answer uses `ls -laR` before `-R` is explained | 490 | Carried for the next content revision. |
| 7. Transfer feedback does not start with an explicit "No" | 701 | Carried for the next content revision. |

All nits are carried. Owner: claude-cto, who decides whether to open a follow-up.

## Verbatim reply

**APPROVE_WITH_NITS**

## Identity and checks

Reviewed at 2026-12-05T02:54:54Z in `<review worktree>`.

`git rev-parse HEAD` returned `006717bcdddd4fdd9d1ff867e83c892c5c0c150f` on `cursor/turn-kd-25-ztt0203-opus-03-ed2`. `git hash-object` returned blob `2f010d84f3406824c51989085e93b790c3c95a9a`. `sha256sum` returned `bc465497ce6d00e3227f6adcaf26021c93e3892a7a5e3f9afed97c17a1300fe8`. All three match the pin. The round-1 record names page digest `c3e6fc2b07a5762d667757f4bad5f5690974f3c5b51a33ef2454d0b4dcc1de83`, so these are different bytes. `origin/main` is `745784472c28c85013166519a89c8440703ec397`. `git diff origin/main...HEAD` for this page is five source-link replacements (10 lines) at the workspace `mkdir` sentence, the `rm -rf /` warning, and `## Sources`.

Read the whole 771-line page, `docs/quality-rubric.md`, `docs/review-contract.md`, `agents_extensions/claude/rules/module-quality.md`, `agents_extensions/claude/rules/durable-vendor-content.md`, the round-1 editorial record, the exercise replay for this blob, and the sibling scope of modules 0.2 and 0.4. Grep of the page found 22 `<details>` blocks and no `<details open`. The replay record says all 19 exercise blocks and both setup blocks passed on these bytes; this review did not re-execute them. Deployed disclosure rendering and whether each source supports each claim were not judged. The page teaches durable command behavior and labels its opening scenario as hypothetical.

Module 0.2 owns opening a terminal, the prompt, and the first information commands. Module 0.3 owns navigation, create/copy/move, safe removal, and pipes. Module 0.4 owns path choice, reading files, permissions, and dotfiles, and it practices `pwd`, `ls`, and `cd` again at that depth. Zero prediction cards. Clause 1 passes (cards are optional). Clause 2 passes: the copy-versus-move prompt is gone, and quiz 2 still carries that decision. Clause 3 passes in source: prompts sit before closed reveals, the listing prediction is before its command block, and the missing-path check does not state the sibling cause. Clause 4 passes. Clause 5 passes: the old “examples below show” transition is gone; the remaining scope lines say which environment or reference the learner is using.

## Module scores

Pass bar: every dimension at least 4 and total at least 33/40. Declared tier `[MEDIUM]`.

| Dimension | Score | Rationale |
|-----------|------:|-----------|
| D1 Learning Outcomes | 5 | Lines 26–29 use diagnose, compare, and evaluate, and the quiz plus steps 5–8 test each one. |
| D2 Scaffolding | 4 | Each section leads into the next and the worked commands precede the exercise; macOS path samples still sit beside the Ubuntu lab. |
| D3 Active Learning | 4 | Body predictions, goal-first exercise steps, and a scenario quiz are in place; the walkthrough is still mostly follow-along. |
| D4 Real-World Connection | 4 | The labeled setup-guide scenario, overwrite and `rm` consequences, and the alternatives section give bounded decisions. |
| D5 Assessment Alignment | 4 | Quiz answers explain why, and step 7 diagnoses a wrong directory; quiz 5 is close to recalling `pwd` and `cd ~`. |
| D6 Cognitive Load | 4 | Commands arrive one at a time, the symlink check is now taught, and overwrite stops sit on the risky commands. |
| D7 Engagement | 4 | The prose is direct and the safety warnings are specific; several analogies share the page. |
| D8 Practitioner Depth | 4 | The alternatives section, the mistakes table, and the two-phase cleanup pattern match the medium tier. |
| **Total** | **33/40** | Passes. |

## Lab scores

Pass bar: every dimension at least 4 and total at least 21/25. Scored on the in-page exercise, lines 493–752.

| Dimension | Score | Rationale |
|-----------|------:|-----------|
| L1 Scenario-Based Design | 4 | The restaurant task is concrete, and the create, move, backup, and diagnostic steps say what to achieve with the commands in closed notes. |
| L2 Progressive Difficulty | 5 | Steps 1–4 warm up, 5–6 use one new action, step 7 combines navigation and `mv`, and the transfer question is the what-if. |
| L3 Understanding Over Memorization | 4 | The learner predicts two listings, explains the failed `touch`, and answers whether that `touch` fails from `restaurant/`. |
| L4 Hint & Feedback Quality | 4 | Step 7 offers a concept hint, a layout hint, then `cd ..`, before the full walkthrough. |
| L5 Transfer Potential | 4 | The transfer asks for the pantry path from `dining-room/` and for the same command from another directory. |
| **Total** | **21/25** | Passes. |

## Round 1 findings at these bytes

| Finding | At these bytes | Evidence |
|---------|----------------|----------|
| M1 Symbolic-link stop was untaught | Resolved | Line 227 defines a symbolic link and the `ls -ld` signs (`l` and `->`). Line 706 uses that check at cleanup. |
| M2 Repeated generic stops and the ownership caveat | Resolved | The workspace collision rule is stated at line 223. The later stops are the overwrite checks at lines 274, 292, 306, 314, 380, and 602. |
| M3 `ls -la` prompt gave away dot names | Resolved | Line 122 asks what will differ from `ls -l`. Line 130 says `` `ls -la` combines `-l` and `-a` `` and then names dot entries. |
| M4 Listing answer and touch cause were shown too early | Resolved | Line 552 asks for the prediction before the listings at 554–557; the names are in the closed note at 565–567. Line 625 expects `No such file or directory`. Line 663 explains that `kitchen` and `storage` are siblings. |
| M5 Copy-versus-move prompt had no deciding fact | Resolved | That prompt is gone. Quiz 2 at lines 458–460 states both tasks: the logo must remain, and the config must not leave a duplicate. Lines 325–331 ask about Trash versus `rm`. |
| M6 Prescriptive steps, one reveal, no transfer | Resolved | Steps 2, 5, and 6 state the goal and hide the commands (lines 513–529, 570–580, 600–614). Hints are at 633–649. The transfer challenge is at 691–702. |
| Clause 5 transition at the old pipe lead-in | Resolved | The pipes section opens at line 370 by defining `|`. |

## Material findings

None.

## Nits

1. Lines 80, 96, 370, and 412 use a building, a drawer, an assembly line, and a kitchen for the same commands. Smallest fix: keep the kitchen table at 412–424, which already says the examples above carry the real behavior, and delete the building sentence at 80, the drawer sentence at 96, and the assembly-line sentence at 370.
2. Line 14 is `` `[MEDIUM]` `` while line 11 sets the lab difficulty to `beginner`. The rubric treats a mismatched tier as its own follow-up, so D8 stays on the declared medium scale. Smallest fix: retier in that follow-up.
3. Lines 407–408 answer “what text moves between the commands?” and then add “The commands can run concurrently: the left command does not have to finish before the right starts reading.” Smallest fix: delete that concurrency sentence and keep the standard-output sentence.
4. Lines 39–41 and 52–58 repeat opening a terminal and reading the prompt, which module 0.2 already teaches. Lines 43–50 are the lab-only `su - ubuntu` step. Smallest fix: point lines 39–41 and 52–58 at module 0.2 and keep 43–50.
5. Line 400 adds a zsh `history` limit inside the Ubuntu lesson: “In zsh, plain `history` normally shows the last 16 entries.” Smallest fix: delete that zsh sentence.
6. Line 490 tells the learner to run `ls -laR restaurant-copy` in the quiz answer. Line 708 is where `-R` is explained. Smallest fix: in the quiz answer, say that `-R` lists subfolders.
7. Line 691 asks whether `touch storage/pantry/olive-oil.txt` would report the same error from `restaurant/`. Line 701 says it “would reach the pantry from `restaurant` and update `olive-oil.txt` now that it exists.” Smallest fix: start that feedback with “No,” then say `storage` is a child of `restaurant`, so `touch` updates the existing file.

## Verdict

Both rubric floors pass (33/40 and 21/25) and the only remaining items are nits, so the editorial verdict is APPROVE_WITH_NITS.