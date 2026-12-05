# Whole-page editorial review: prerequisites/zero-to-terminal/module-0.3-first-commands.md (call 3, intermediate bytes)

Editorial layer for blob `39358afa071ba1c6b32bdce61e49e0f5b69a81b9`, digest `sha256:7bfd888f284559bb760836173ad9c9a888e6a4593fedd2f09bb2d78683b67ccd`: the candidate plus the self-contained exercise Step 1 (see the [source-repair record](2026-12-05-zero-to-terminal-module-0.3-source-repair.md)). These are not the final bytes: three of this call's nits were fixed afterwards, and call 4 ([record](2026-12-05-zero-to-terminal-module-0.3-editorial-call4.md)) scores the final bytes.

## Provenance

- Review task: `turn-kd-25-ztt0203-opus-03-ed3`, run nonce `9e31b7fc7e3a4edf93e3805f49502193`, status `done`, 625.0 s, finished 2026-12-05T03:17:35Z. This is an editorial call, not the PR's review of record.
- Reviewer: `grok-4.7-high` (family xai, native Cursor CLI), effort high, read-only. Resolver ranking as for call 2 (AGY `gemini-4-neon-high` first, Grok next eligible); the task's single AGY slot was held by a source-verifier batch.
- Authors: page `gpt-6.2-sol` (openai); Step 1 change `claude-opus-5-5` (anthropic). The reviewer is outside both families.
- Reviewed head: `6a17314bcdb0016fa8cde42501685de55b5602e7`.
- Verdict: `APPROVE_WITH_NITS`. Module 33/40, lab 21/25, every dimension at least 4. No material findings, 5 nits. All round-1 findings are resolved.
- The reply below is verbatim with one redaction: the absolute path of the review worktree on line 5 is replaced by `<review worktree>`. The unredacted reply's sha256 `f7409c8d2cb6c2d6cd75db5e314ba964aa728740a37dceb7cd9ce1b3d63f21aa` equals the dispatcher's `result_sha256`.

## Finding dispositions (author)

| Nit | Lines | Disposition |
|---|---|---|
| 1. Step 1 setup wording: "the walkthrough's setup command" differs from the walkthrough's two commands, and a renamed workspace was not carried forward | 495, 499-510 | Fixed at line 499: the command is described as the walkthrough's `cd ~` and `mkdir kubedojo-first-commands` in one step written from home, and a renamed workspace (from the walkthrough or from a collision) replaces the default name in every command below. The `ls -ld` check already follows the `mkdir`. |
| 2. Cleanup says the walkthrough's files are still there, which is false for a learner who skipped it | 748 | Fixed: "If you did the walkthrough, its other files are still inside `kubedojo-first-commands`." |
| 3. Transfer feedback does not say that `touch` creates an absent file | 697-707 | Carried; it predates this repair (call 2 nit 7). |
| 4. Checklist "You created an unused practice workspace" is false for walkthrough learners | 738 | Fixed: "You verified the practice workspace and its location before the restaurant commands." |
| 5. Pipe reveal answers with concurrency | 402-407 | Carried; it predates this repair (call 2 nit 3). |

Carried nits: owner claude-cto, who decides whether to open a follow-up.

## Verbatim reply

**APPROVE_WITH_NITS**

## Identity and checks

Worktree `<review worktree>`. `date -u` at the hash check: `Sat Dec  5 03:07:50 AM UTC 2026`.

`git rev-parse HEAD` returned `6a17314bcdb0016fa8cde42501685de55b5602e7`, the pinned head. `git status --short --branch` returned `## cursor/turn-kd-25-ztt0203-opus-03-ed3` and no dirty paths. `git hash-object` on the page returned `39358afa071ba1c6b32bdce61e49e0f5b69a81b9`. `sha256sum` returned `7bfd888f284559bb760836173ad9c9a888e6a4593fedd2f09bb2d78683b67ccd`. `wc -l` returned 777. Those match the pinned blob and SHA-256.

`git diff origin/main...HEAD --` the page is the five source-link replacements plus the exercise opening. `git diff 006717bcdddd4fdd9d1ff867e83c892c5c0c150f..HEAD --` the page is only that opening: lines 495–505 now offer the walkthrough workspace or `mkdir ~/kubedojo-first-commands`, with the collision rule.

Read whole: the page; `docs/quality-rubric.md`; `docs/review-contract.md`; `agents_extensions/claude/rules/module-quality.md` and `durable-vendor-content.md` (this worktree has no `.claude/rules/` copies); sibling outcome and handoff sections in `module-0.2-what-is-a-terminal.md` and `module-0.4-files-and-directories.md`; the round-1 editorial record; `scripts/labs/proofs/ztt-0.3-first-commands.json` (page SHA-256 matches; its first exercise block is the new `mkdir`). A grep for `<details` returned 22, and a grep for `open` on those tags returned none. The lab was not executed, and deployed disclosure rendering was not fetched. Source support of each citation was not judged. Call 2’s seven nit texts are not in this worktree or this task’s artifact directory.

## Module scores

Pass bar: each dimension at least 4, total at least 33/40. Citation hygiene for scoring is met: there is a `## Sources` section, the scenario at line 33 and the exercise at line 495 are labeled as imaginary, and there is no war story. This is not the source-support gate.

| Dimension | Score | Rationale |
|-----------|-------|-----------|
| D1 Learning Outcomes | 4 | Lines 26–29 are measurable navigate, create, delete, and combine outcomes, and each is taught and then used in the quiz or exercise. The pipe outcome is one worked pipeline plus quiz 6 and the cleanup filter, so this stays at 4. |
| D2 Scaffolding | 4 | Navigation, creation, deletion, and pipes each hand off in a bridge sentence; the worked session precedes the exercise. Module 0.2 is a short opening recap with a Unix-shell limit; permission columns and what a leading dot protects are left for module 0.4. |
| D3 Active Learning | 4 | Predictions sit before `ls -la`, the Trash comparison, and the pipe, and exercise steps 2, 5, 6, and 7 ask for a result before the closed solution. The walkthrough still shows the command it is teaching, which is the right worked-example order and keeps this at 4. |
| D4 Real-World Connection | 5 | Wrong-directory, overwrite, `rm`, `--preserve-root`, and `clear` consequences run through the lesson, and lines 426–434 give a decision by problem type with a terminal-versus-graphical tradeoff. |
| D5 Assessment Alignment | 4 | Quiz items 1–4 and 6–7 are scenarios with explained answers, and step 7 is a diagnosis. Item 5 still asks which two commands restore context, so the quiz is not at the top band. |
| D6 Cognitive Load | 4 | One command family at a time, a reference table, and the exercise after the worked session. Lines 225–227 teach symlink detection at the stop rule that needs it. Two operating-system samples and the repeated per-command checks keep this at 4. |
| D7 Engagement | 4 | The prose is direct, and the kitchen table states that the command sections carry the real behavior. Several analogies carry the pace, so this stays at 4. |
| D8 Practitioner Depth (`[MEDIUM]`) | 4 | Why comes before the command, lines 426–434 are a decision guide, and the mistakes table gives a cause and a fix. A reader can choose `cp` versus `mv` and when not to run `rm`; that is this tier’s 4. |
| **Total** | **33/40** | |

The exercise reseed does not move a module score. It gives a learner who skipped the walkthrough a real first command, which removes a stall and leaves D6 at 4. Call 2’s nits were non-material at the previous bytes. The wording issues still visible here, including those carried from round 1, also leave every dimension where it is.

Prediction and transfer clauses at these bytes: there is no card section (zero cards). In-body prompts at lines 122, 326, 402, 558, 588, and 697 each precede their own closed `<details>`. The old copy-versus-move prompt is gone; quiz item 2 is the committed case, and the pipe prompt is a different question from quiz item 6. The round-1 transition sentence is gone. Scope lines at 39–41, 134, 182, and 426–434 tell the learner which environment or tool applies. Deployed rendering of those disclosures is unverified.

## Lab scores

Pass bar: each dimension at least 4, total at least 21/25. Scored on the in-page exercise, lines 493–758.

| Dimension | Score | Rationale |
|-----------|-------|-----------|
| L1 Scenario-Based Design | 4 | The restaurant tree is a concrete job. Steps 2, 5, 6, and 7 state the result and hide the commands. Steps 1, 3, and 8 still give the exact commands. |
| L2 Progressive Difficulty | 5 | Setup and naming, then move and backup, then a four-command diagnosis, then a what-if from `dining-room`, then cleanup. |
| L3 Understanding Over Memorization | 4 | Steps 4 and 5 ask for a prediction, step 7 asks for a diagnosis, and line 697 asks whether the same `touch` would fail from another directory. Steps 1, 3, and 8 are still execution. |
| L4 Hint & Feedback Quality | 4 | Step 7 hints move from “relative to `pwd`,” to “`kitchen` and `storage` are siblings,” to `cd ..`, then a full walkthrough. The other steps have solution notes, not hints keyed to a specific error. |
| L5 Transfer Potential | 4 | The transfer task uses a new starting directory and asks the learner to check with `ls`. The matching commands are in the next disclosure, so this is a guided transfer rather than a second open problem. |
| **Total** | **21/25** | |

The reseed keeps L1 at 4: step 1 is supposed to be a setup command, and the later steps were already a mix of goals and given commands. It does not add a new decision, so it does not raise another lab dimension.

## Round 1 findings at these bytes

| Round-1 finding | At these bytes | Evidence |
|-----------------|----------------|----------|
| M1 Symbolic-link stop rule with no way to detect one | Resolved | Lines 225–227 define a symbolic link and say `ls -ld` shows a leading `l` and `name -> target`. Line 712 repeats that check before cleanup. |
| M2 Repeated collision and ownership wording | Resolved | The workspace collision rule is stated at line 223. Line 499 points back to it for the exercise. A grep for an ownership sentence returns none. Overwrite stops remain at the `mv` and `>` commands (lines 306 and 380). |
| M3 `ls -la` prompt gave away dot names | Resolved | Line 122 asks what will differ from `ls -l`. Dot names, and the fact that `-la` keeps `-l` and adds `-a`, are in the closed reveal at lines 131–132. |
| M4 Prediction and diagnosis revealed in the prompt | Resolved | Line 558 asks for the prediction before the listing. The names are in the closed block at lines 566–573. Line 631 expects a missing-path error only. The sibling-path cause is in the solution at line 669. |
| M5 Copy-versus-move prompt had no deciding fact and no committed answer | Resolved | That prompt is not in the page. Quiz item 2 at lines 457–461 states both jobs and answers `cp` for the logo and `mv` for the config. |
| M6 Exercise steps were copy-paste, with one full reveal and no transfer | Resolved | Steps 2, 5, and 6 state the goal and put commands in closed details. Step 7 has three hints at lines 640–655 and no “unguided” command list. Lines 697–707 are the transfer task. |
| Clause 5 transition sentence that only announced the next examples | Resolved | That sentence is not in the page. The pipe is defined at line 370. |

These round-1 failures are what moved D6 and the lab floors. They are fixed at these bytes, which is why those scores now clear. Carried notes that still do not change a score: the pipe reveal at lines 406–407 still mentions concurrency; the building, drawer, kitchen, and assembly-line analogies remain; the body marker is `[MEDIUM]` while the lab difficulty in frontmatter is `beginner`. The rubric treats that marker mismatch as a separate follow-up, not a rescore.

## Material findings

None.

## Nits

1. Lines 495 and 499–510, beside the walkthrough at lines 215–220. The exercise says to check an existing path with `ls -ld` before changing it, then tells a learner who skipped the walkthrough to run `mkdir` first and calls `mkdir ~/kubedojo-first-commands` “the walkthrough’s setup command.” The walkthrough command is `cd ~` followed by `mkdir kubedojo-first-commands`. A learner who checks the missing path first can treat “No such file or directory” as a stop, and a learner who had to rename the workspace can skip `mkdir` and then `cd` into the default path the walkthrough said not to reuse. Smallest fix: create the directory first, then run `ls -ld`; say this is the home-relative form of the walkthrough setup; add that a substituted walkthrough name replaces `kubedojo-first-commands` in every command below.

2. Lines 748–749. Skippers are now a supported path, but cleanup states “The walkthrough’s other files still live inside `kubedojo-first-commands`.” After `rm -r restaurant`, a skipper’s directory has no walkthrough files. Smallest fix: “If you did the walkthrough, its other files are still in this directory.”

3. Lines 697–707. The question asks whether `touch storage/pantry/olive-oil.txt` would report the same error from `restaurant/`. The reveal says the touch would update `olive-oil.txt` now that it exists. From `restaurant/`, `storage/pantry` is a real path whether or not the file is there, so `touch` would create a missing file rather than error. Smallest fix: say it would not error because `storage` is beside `dining-room`’s parent, and that `touch` creates the file if it is absent and updates it if the move already put it there.

4. Line 738. The checklist says “You created an unused practice workspace.” A learner who finished the walkthrough already has files in that directory. Smallest fix: “You verified the practice workspace before the restaurant commands.”

5. Lines 402–407. The prompt asks what text moves between `history` and `grep`. The reveal answers with concurrency and standard input. Smallest fix: say `history`’s lines move to `grep`, which keeps the matching lines.

## Verdict

Both rubrics pass, at 33/40 and 21/25, and there is no material finding, so this is APPROVE_WITH_NITS.