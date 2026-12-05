# Whole-page editorial review: prerequisites/zero-to-terminal/module-0.3-first-commands.md (call 5, repaired bytes)

Editorial layer for the page after source repair 2 ([record](2026-12-05-zero-to-terminal-module-0.3-fix2-source-repair.md)): blob `5feddb7ca22e906740c59a21a9bdc0282c1e60e3`, digest `sha256:758893ed1c71b8ffe34b2f2d9dfa94e10956a64772899125e21c527e962e69f3`. Call 4 ([record](2026-12-05-zero-to-terminal-module-0.3-editorial-call4.md)) reviewed blob `f18a0239`; the repair changed prose lines 324, 331, 354, 499 and 707, so this call scores the whole page again at the bytes that land.

## Provenance

- Grant: claude-cto `message_faf9db2efc1b419da385f465380033a8` (05:59Z) approved one editorial call at PR #4178 head `a0fd4134`, reviewer resolved excluding anthropic and openai, and said to run it at the new head if the head moved first. It moved (review round 1 fixes), so the call ran at head `4a4c156c037a7f43633fc375fa228d0e2d077ad0`.
- Review task: `cto-fa49-ztt03fix-opus-ed5`, run nonce `439b7dcd44404c09beb02f223b98fe36`, status `done`, 328.3 s, finished 2026-12-05T06:18:36Z. This is an editorial call, not the PR's review of record.
- Reviewer: `grok-4.7-high` (family xai, native Cursor CLI), effort high, read-only; the first seat `closeout_cli resolve-reviewer` returned with author `gpt-6.2-sol` on a branch whose commits are all anthropic.
- Authors: page `gpt-6.2-sol` (openai); repair 2 and the earlier Step 1 change `claude-opus-5-5` (anthropic). The reviewer is outside both families.
- Verdict: `APPROVE_WITH_NITS`. Module 33/40, lab 21/25, every dimension at least 4. No material findings, 2 nits. Call 4 nit 2 is resolved; call 4 nits 1 and 3 still apply.
- The reply below is verbatim, with no redaction. Its sha256 `41406ab0ac82f78101a2ae1ab14625c519075480db252b89a3a402e9cf3e9cfe` equals the dispatcher's `result_sha256`.

## Finding dispositions (author)

| Nit | Lines | Disposition |
|---|---|---|
| 1. Pipe reveal opens with concurrency | 402-407 | Carried (call 4 nit 1); not on the repaired lines. Owner claude-cto. |
| 2. `head -n 5` and one name per line in a pipe | 372-378 | Carried (call 4 nit 3); not on the repaired lines. Owner claude-cto. |

The page stays at the reviewed bytes so this verdict binds the final digest.

## Verbatim reply

**APPROVE_WITH_NITS**

## Identity and checks

Pinned head `4a4c156c037a7f43633fc375fa228d0e2d077ad0`. In this worktree, `git rev-parse HEAD` returned that SHA, `git status --short --branch` returned `## cursor/cto-fa49-ztt03fix-opus-ed5` and no dirty paths, `git hash-object` on the page returned blob `5feddb7ca22e906740c59a21a9bdc0282c1e60e3`, and `sha256sum` returned `758893ed1c71b8ffe34b2f2d9dfa94e10956a64772899125e21c527e962e69f3`. `date -u` at the second check was `Sat Dec  5 06:17:32 AM UTC 2026`. `wc -l` returned 777. All three identifiers match the pin.

`git diff 6fc08fce3821ab7df3ed9e131c1754737c7db47f..HEAD --` the page is five prose lines (324, 331, 354, 499, 707): 5 insertions and 5 deletions. No code block changed.

Read the whole page, `docs/quality-rubric.md`, `docs/review-contract.md`, the call 4 record, sibling modules 0.2 and 0.4 (outcomes, terminal-opening and path sections, and 0.4's handoff back to 0.3), and `scripts/labs/proofs/ztt-0.3-first-commands.json` (its `page_sha256` is the digest above). `.claude/rules/` is not in this worktree; the same two rule files were read from `agents_extensions/claude/rules/module-quality.md` and `durable-vendor-content.md`. A search found 22 `<details>` openings and 22 `</details>` closings, and no `open` attribute.

Citation hygiene for scoring: the page has `## Sources`, the scenario at line 33 is labeled hypothetical, and there is no war story. Whether each source supports each claim was not judged. The exercise was not run. Deployed disclosure rendering was not fetched.

Prediction and transfer, this revision: zero cards, so card placement does not apply. In-body prompts keep the question before a closed reveal (lines 122, 326, 402, 558, 588, 631, and 697). The copy-versus-move decision is quiz item 2. Step 7 states the missing-path error and puts the sibling-path cause in the solution. Scope lines that remain set a safety or applicability boundary (existing workspace name, `rm -rf /`, symlink stop before cleanup).

Module 0.2 already teaches opening a terminal; this page restates that in one paragraph and adds the linked lab's `su - ubuntu` step. Module 0.4 recalls `pwd`, `ls`, and `cd`, then owns absolute versus relative choice, `cat`/`head`/`tail` as file readers, permission strings, and what a leading dot does not protect.

## Module scores

Declared tier `[MEDIUM]`. Pass threshold: each dimension at least 4, total at least 33. The five prose edits do not move any score.

| Dimension | Score | Rationale |
|-----------|-------|-----------|
| D1 Learning Outcomes | 4 | Lines 26–29 use apply and analyze verbs, and navigation, create/compare, safe delete, and pipes are each taught and checked. The pipe outcome is practiced as a given verification command in the exercise. |
| D2 Scaffolding | 4 | Navigation, creation, deletion, and pipes build in that order, with worked commands before the exercise and an explicit handoff from module 0.2. |
| D3 Active Learning | 5 | Predictions, goal-first steps, a three-hint diagnosis, a transfer question, and a scenario quiz sit through the page, with answers after the prompt in closed disclosures. |
| D4 Real-World Connection | 4 | The labeled setup scenario, overwrite checks, root-removal warning, and the Mac Trash contrast give concrete failure modes with stated limits. |
| D5 Assessment Alignment | 4 | Quiz items 1–4, 6, and 7 ask for a decision under stated conditions, and Step 7 asks for a diagnosis. Item 5 is closer to naming the two recovery commands. |
| D6 Cognitive Load | 4 | One command family is taught at a time, the tree is labeled, and the remaining stop lines sit on the commands that can overwrite or delete. |
| D7 Engagement | 4 | The pace is direct, and the kitchen table is labeled as an analogy beside the real command behavior. |
| D8 Practitioner Depth | 4 | On the `[MEDIUM]` scale, "When You'd Use This" and the mistakes table give when and why, with a two-phase cleanup pattern. |
| **Total** | **33/40** | Pass. |

## Lab scores

Scored on the in-page exercise (lines 493–758). Pass threshold: each dimension at least 4, total at least 21. The Step 1 and transfer-sentence edits do not move any score.

| Dimension | Score | Rationale |
|-----------|-------|-----------|
| L1 Scenario-Based Design | 4 | The restaurant task is concrete, and Steps 2, 5, and 6 ask for a result before showing a command. Steps 3 and 8 still give the commands up front. |
| L2 Progressive Difficulty | 5 | Setup and listing lead into move and copy, then a multi-command diagnosis, then a what-if from another directory. |
| L3 Understanding Over Memorization | 4 | Steps 4 and 5 ask for a prediction, Step 7 asks for a diagnosis, and the transfer question asks whether the same relative `touch` errors from `restaurant/`. |
| L4 Hint & Feedback Quality | 4 | Step 7's hints move from "relative paths start at `pwd`" to the sibling directories to `cd ..`, and the earlier steps' notes say why the command fits. |
| L5 Transfer Potential | 4 | The transfer challenge applies the relative path from `dining-room` and asks the counterfactual. The expected path is a single closed form. |
| **Total** | **21/25** | Pass. |

## Call 4 nits at these bytes

| Call 4 nit | At these bytes | Evidence |
|------------|----------------|----------|
| 1. Pipe reveal opens with concurrency (402–407) | Still applies | Line 402 asks "what text moves between the commands?" Line 406 still opens with "The commands can run concurrently." The text that moves is in the same paragraph, after that sentence. |
| 2. Transfer feedback should answer the yes/no first (697–707) | Resolved | Line 707 states "No, the original `touch` would not report the same error from `restaurant`" and then gives the child-path and timestamp reason. The sentence before "No" answers the path half of the same prompt. |
| 3. `head -n 5` and one name per line in a pipe (372–378) | Still applies | Line 378 still says "`head -n 5` keeps only the first five lines." The page does not say that `ls` in a pipe prints one name per line. Lines 104–106 still show a multi-column `ls` sample. |

## Material findings

None.

## Nits

1. Lines 402–407. The prompt asks "what text moves between the commands?" The reveal opens with "The commands can run concurrently." Smallest fix: open the reveal with the text that moves, `history`'s lines into `grep`, and drop the concurrency sentence.
2. Lines 372–378. "`head -n 5` keeps only the first five lines" is true of the pipe, and a terminal `ls` often prints several names on one line. Smallest fix: add that in a pipe, `ls` prints one name per line, so five lines are five names. Reviewer knowledge of usual `ls` formatting; source support was not judged.

## Verdict

Both rubrics pass (33/40 and 21/25) and the only open items are nits, so the verdict is APPROVE_WITH_NITS; the five prose edits do not change any score, call 4 nit 2 is resolved, and call 4 nits 1 and 3 still apply.