# Whole-page editorial review: prerequisites/zero-to-terminal/module-0.3-first-commands.md (call 4, final bytes)

Editorial layer for the final repaired page: blob `f18a0239ef4aaf98c454444369d996bafaa5884d`, digest `sha256:68a605dc6b53ad9b872cb0169907571efb5a243fe92370bebd3be5edaf84ee1b`. Call 3 ([record](2026-12-05-zero-to-terminal-module-0.3-editorial-call3.md)) reviewed blob `39358afa`; three of its nits were fixed at lines 499, 738 and 748, which changed the bytes. This call scores the whole page again so the editorial layer binds the digest that lands.

## Provenance

- Review task: `turn-kd-25-ztt0203-opus-03-ed4b`, run nonce `5ee0ad5f8e9f4234a1c64405099a7367`, status `done`, 403.5 s, finished 2026-12-05T03:31:50Z. This is an editorial call, not the PR's review of record. (An earlier launch, `turn-kd-25-ztt0203-opus-03-ed4`, was killed during launch by the caller's tool time limit and recorded `crashed`; it produced no review.)
- Reviewer: `grok-4.7-high` (family xai, native Cursor CLI), effort high, read-only. Resolver ranking as for calls 2 and 3 (AGY `gemini-4-neon-high` first, Grok next eligible); the task's single AGY slot was held by a source-verifier batch.
- Authors: page `gpt-6.2-sol` (openai); Step 1 change and nit fixes `claude-opus-5-5` (anthropic). The reviewer is outside both families.
- Reviewed head: `3aa2bd99c0e6d4db46dd54146b878129c38caaea`. Any later head of this PR changes only review records, not the page bytes.
- Verdict: `APPROVE_WITH_NITS`. Module 33/40, lab 21/25, every dimension at least 4. No material findings, 3 nits. All round-1 findings are resolved; call 3's nits 1, 2 and 4 are resolved.
- The reply below is verbatim, with no redaction. Its sha256 `74f13e9be77b1efaa0993e9da912382178afd280387c60ce6b59793582a9c806` equals the dispatcher's `result_sha256`.

## Finding dispositions (author)

| Nit | Lines | Disposition |
|---|---|---|
| 1. Pipe reveal opens with concurrency | 402-407 | Carried (call 2 nit 3, call 3 nit 5). |
| 2. Transfer feedback should answer the yes/no first | 697-707 | Carried (call 2 nit 7, call 3 nit 3). |
| 3. `head -n 5` and one name per line in a pipe | 372-378 | Carried; reviewer knowledge, new in this call. |

The page stays at the reviewed bytes so this verdict binds the final digest. Carried nits: owner claude-cto, who decides whether to open a follow-up.

## Verbatim reply

**APPROVE_WITH_NITS**

## Identity and checks

Pinned head `3aa2bd99c0e6d4db46dd54146b878129c38caaea` matches this worktree. `git rev-parse HEAD` returned that SHA. `git status --short --branch` returned `## cursor/turn-kd-25-ztt0203-opus-03-ed4b` and no dirty paths. `git hash-object` on the page returned blob `f18a0239ef4aaf98c454444369d996bafaa5884d`. `sha256sum` returned `68a605dc6b53ad9b872cb0169907571efb5a243fe92370bebd3be5edaf84ee1b`. `date -u` at that check was `Sat Dec  5 03:25:46 AM UTC 2026`. All three identifiers match the pin.

Read the whole page (777 lines), `docs/quality-rubric.md`, `docs/review-contract.md`, the round-1 record, sibling modules 0.2 and 0.4 (outcomes, navigation handoff, and 0.4's path section), and `scripts/labs/proofs/ztt-0.3-first-commands.json` as the exercise block map. `.claude/rules/` is not in this worktree; the same two rule files were read from `agents_extensions/claude/rules/module-quality.md` and `durable-vendor-content.md`. Diffs read: `origin/main...HEAD` (source-link replacements plus the exercise opening), `006717bcdddd4fdd9d1ff867e83c892c5c0c150f..HEAD` (exercise opening through cleanup wording), and `6a17314bcdb0016fa8cde42501685de55b5602e7..HEAD` (only lines 499, 738, and 748).

Citation hygiene for scoring: the page has `## Sources`, the scenario at line 33 is labeled hypothetical, and there is no war story. Whether each source supports each claim was not judged. The exercise was not run. Deployed disclosure rendering was not fetched. In the source, every `<details>` block is closed: a search found no `open` attribute.

Prediction and transfer, this revision: zero cards, so card placement does not apply. In-body prompts keep the question before a closed reveal (lines 122, 326, 402, 558, 588, 631, and 697). The copy-versus-move decision lives in quiz item 2 with both conditions stated. Step 7 states the missing-path error and puts the sibling-path cause in the solution. The old pipe-section transition sentence is gone. Scope lines that remain set a safety or applicability boundary.

## Module scores

Declared tier `[MEDIUM]`. Pass threshold: each dimension at least 4, total at least 33. The line 499, 738, and 748 edits do not move any score.

| Dimension | Score | Rationale |
|-----------|-------|-----------|
| D1 Learning Outcomes | 4 | Lines 26–29 use apply and analyze verbs, and each outcome is taught and practiced. The pipe outcome is practiced more fully in the walkthrough than in the exercise. |
| D2 Scaffolding | 4 | Navigation, creation, deletion, and pipes build in that order, with worked commands before the exercise and an explicit handoff from module 0.2. |
| D3 Active Learning | 5 | Predictions, goal-first steps, a three-hint diagnosis, a transfer question, and a scenario quiz sit through the page, with answers after the prompt in closed disclosures. |
| D4 Real-World Connection | 4 | The labeled setup scenario, overwrite checks, root-removal warning, and terminal-versus-graphical tradeoffs give concrete failure modes. |
| D5 Assessment Alignment | 4 | Quiz items 1–4, 6, and 7 ask for a decision under stated conditions, and Step 7 asks for a diagnosis. Item 5 is closer to naming the two recovery commands. |
| D6 Cognitive Load | 4 | One command family is taught at a time, the tree is labeled, and the remaining stop lines sit on the commands that can overwrite or delete. |
| D7 Engagement | 4 | The pace is direct and the kitchen table is labeled as an analogy beside the real command behavior. |
| D8 Practitioner Depth | 4 | On the `[MEDIUM]` scale, "When You'd Use This" and the mistakes table give when and why, with a two-phase cleanup pattern. |
| **Total** | **33/40** | Pass. |

## Lab scores

Scored on the in-page exercise (lines 493–758). Pass threshold: each dimension at least 4, total at least 21. The three edited lines do not move any score.

| Dimension | Score | Rationale |
|-----------|-------|-----------|
| L1 Scenario-Based Design | 4 | The restaurant task is concrete, and Steps 2, 5, and 6 ask for a result before showing a command. Steps 3 and 8 still give the commands up front. |
| L2 Progressive Difficulty | 5 | Setup and listing lead into move and copy, then a multi-command diagnosis, then a what-if from another directory. |
| L3 Understanding Over Memorization | 4 | Steps 4 and 5 ask for a prediction, Step 7 asks for a diagnosis, and the transfer question asks whether the same relative `touch` errors from `restaurant/`. |
| L4 Hint & Feedback Quality | 4 | Step 7's hints move from "relative paths start at `pwd`" to the sibling directories to `cd ..`, and the earlier steps' notes say why the command fits. |
| L5 Transfer Potential | 4 | The transfer challenge applies the relative path from `dining-room` and asks the counterfactual. The expected path is a single closed form. |
| **Total** | **21/25** | Pass. |

## Round 1 findings at these bytes

| Round-1 finding | At these bytes | Evidence |
|-----------------|----------------|----------|
| M1 Symbolic-link stop with no way to detect one | Resolved | Lines 227–228 define a symbolic link and the `ls -ld` cue (`l` and `name -> target`). Line 712 uses that same cue before `rm -r`. |
| M2 Repeated collision and ownership wording | Resolved | The workspace rule is stated at line 223. Line 499 points back to that rule. Overwrite checks stay next to `cp` (274, 292), `mv` (306, 314), and `>` (380–384). |
| M3 `ls -la` prompt gave away dot names | Resolved | Line 122 asks what will differ from `ls -l`. The dot-name explanation and the `-l` plus `-a` reading are in the closed reveal at lines 131–132. |
| M4 Listing prediction and Step 7 cause shown too early | Resolved | Line 558 asks for the prediction before the listings at 560–564; the names are in the closed reveal at 571–573. Line 631 states the missing-path error. The sibling-directory cause is in the solution at 669. |
| M5 Copy-versus-move prompt had no deciding condition | Resolved | That prompt is gone. Quiz item 2 at 457–461 requires the logo to remain and the config to move, and the answer commits to `cp` and `mv`. |
| M6 Exercise steps were all typed out, with one full reveal and no transfer | Resolved | Steps 2, 5, and 6 state the goal and hide one command sequence (521–535, 576–586, 606–620). Step 7 has three hints (639–655) before the solution. The transfer challenge is at 697–707. |
| Clause 5 transition sentence that only announced the next examples | Resolved | The pipe section (369–408) defines the pipe and goes into the three pipelines. That announcement sentence is not in the page. |

## Material findings

None.

## Nits

Call 3 nits 1, 2, and 4 are resolved by the three lines that differ from `6a17314b`. Line 499 now says to substitute a renamed workspace in every command below, and it identifies `mkdir ~/kubedojo-first-commands` as the home-path form of the walkthrough's `cd ~` and `mkdir kubedojo-first-commands`. Line 738 now says the learner verified the workspace and its location. Line 748 now conditions the leftover walkthrough files on having done the walkthrough. Nits 3 and 5 are unchanged.

1. Lines 402–407. The prompt asks "what text moves between the commands?" The reveal opens with "The commands can run concurrently." Smallest fix: open the reveal with the text that moves, `history`'s lines into `grep`, and drop the concurrency sentence.
2. Lines 697–707. The reveal shows `ls ../storage/pantry/sugar.txt`, then says the original `touch` "would reach the pantry from `restaurant` and update `olive-oil.txt` now that it exists," and closes with "You can answer this by tracing the path." Smallest fix: answer the yes/no first, in the form "No. From `restaurant`, `storage` is a child, so the path reaches the pantry file. Because that file is already there, `touch` updates its timestamps and does not report a missing path."
3. Lines 372–378. "`head -n 5` keeps only the first five lines" is true of the pipe, and a terminal `ls` often prints several names on one line. Smallest fix: add that in a pipe, `ls` prints one name per line, so five lines are five names. Reviewer knowledge of usual `ls` formatting; source support was not judged.

## Verdict

Both rubrics pass (33/40 and 21/25) and the only open items are nits, so the verdict is APPROVE_WITH_NITS; the three edits resolve call 3 nits 1, 2, and 4 without changing any score, and call 3 nits 3 and 5 remain.