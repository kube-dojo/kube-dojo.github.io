# Git Deep Dive 4 fix-3 final editorial (#2278)

Independent whole-page editorial on the repaired lesson, with the guidance editorial record. Not a review of record and not a source verdict. It judged the final lesson bytes (SHA-256 `2c68ce15869401e9d0f1efc841d511abb498c803aa909149fa47681bdb7b3f14`). The pinned head sits on a local side branch with the same page and lab proof bytes as the pull request head, so the call did not spend the pull request's review-head budget. The seed changed after the call only in the candidate lists of GDD4-080 and 088 (review round 1); the page, its advice and the 20 guidance claims' premises are unchanged. The reply raised no finding.

The counts in the reply match the page: five pause-and-predict prompts (lines 66, 118, 148, 183 and 240), 13 inline advice labels plus 7 advice-column rows, three Mermaid diagrams, seven quiz questions and five success criteria. Its line 245 note cites `rev-list-options.adoc` for `-<number>`; the seed binds the three-commit limit to the log manual's `git log -3` example, and the reply's other sources for that line match the seed.

[Guidance record](2026-12-08-git-deep-dive-module-4-fix-3-guidance-editorial.json) · [Repair record](2026-12-08-git-deep-dive-module-4-fix-3-repair.md)

## Final editorial

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-37-gdd4fix3-ed1`, run nonce `92e3367af3be41e0b22dc732638438dc` |
| Pinned head | `44094b650c8085c3f70642522c714f5d3b5df32b` on `turn-kd-37-gdd4fix3-ed1` |
| Lesson SHA-256 | `2c68ce15869401e9d0f1efc841d511abb498c803aa909149fa47681bdb7b3f14` |
| Finished | 2026-12-08T13:41Z |
| Sealed reply SHA-256 | `c4db21010c5534c2abe174af3288544a518031a02331756e8d5353b5f70a3df2` |
| Outcome | `PASS`; D1-D8 5, 5, 4, 4, 5, 4, 4, 5 (36/40); L1-L5 4, 4, 5, 4, 4 (21/25); all 20 guidance claims approved; no finding |

The reply is verbatim except that 8 local checkout links were shortened to `[redacted]/`.

<details>
<summary>Verbatim reply of turn-kd-37-gdd4fix3-ed1</summary>

VERDICT: PASS

Verified [module-4-undo-recovery.md]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md) at pinned HEAD `44094b650c8085c3f70642522c714f5d3b5df32b` (579 lines, SHA-256 `2c68ce15869401e9d0f1efc841d511abb498c803aa909149fa47681bdb7b3f14`) against [quality-rubric.md]([redacted]/docs/quality-rubric.md), [review-contract.md]([redacted]/docs/review-contract.md), [module-quality.md]([redacted]/agents_extensions/claude/rules/module-quality.md), [prerequisites-git-deep-dive-module-4-undo-recovery.json]([redacted]/docs/citation-seeds/prerequisites-git-deep-dive-module-4-undo-recovery.json) (112 claims, 20 `author_guidance`, matching `page_sha256`), and [gdd-4-undo-recovery.json]([redacted]/scripts/labs/proofs/gdd-4-undo-recovery.json) (matching `page_sha256`, 10/10 Bash block line numbers and SHA-256 digests, 72 statements). Diffing against `5d316b68e` confirms only lines 230 and 245 changed.

**Assessment of the two repaired lines (Git 2.56.1 accuracy, teaching soundness, readability, and outcome alignment):**
- **[Line 230]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L230) (`GDD4-050`):** Accurately reflects the captured Git 2.56.1 manuals (`git-cherry-pick.adoc` items 1–4, `git-merge.adoc` TRUE MERGE item 4 & L200–201/L261, and `git-add.adoc` `--resolved` L198–204). Recording up to three versions in the index, scoping conflict markers to conflicting text edits, and noting that other unmerged paths (such as binary files and file deletions) can have no markers removes the earlier universal overstatement while staying concise and clear for a `[MEDIUM]` learner.
- **[Line 245]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L245) (`GDD4-053`):** Accurately reflects Git 2.56.1 `rev-list-description.adoc` (reverse chronological order by default), `rev-list-options.adoc` (`-<number>`), `pretty-options.adoc` (`--oneline` = `--pretty=oneline --abbrev-commit`), `pretty-formats.adoc` (`<hash> <title-line>`), and `git-cherry-pick.adoc`. Naming "its abbreviated ID and the picked commit's title line" matches the lesson's existing "ID" terminology (L71, L97, L104, L207) and stays compatible with default `--decorate=auto`.
- **Whole-page checks:** All 20 `author_guidance` claims appear visibly under `**Lesson advice.**` (13 inline markers) or the `Lesson advice` table column (L286, 7 rows at L288–294); zero unlabelled advice and zero emojis; `Setup` (`git rev-parse --local-env-vars` unset loop, `GIT_CONFIG_NOSYSTEM=1`, `GIT_CONFIG_GLOBAL=/dev/null`, `mktemp -d`) and `Cleanup` (`test -d "$practice_root/recovery/.git"` guard) remain safe; all five learning outcomes remain taught, practised, and assessed.

## Score Tables

### Module Scores (floors: every D >= 4, sum >= 33/40)

| Dimension | Score | Reason |
| --- | --- | --- |
| D1 Learning Outcomes | 5/5 | Five measurable Level 3–4 action-verb outcomes (L19–23), each directly taught (Sections 1–5), practised (Tasks 1–5), and assessed (Quiz Q1–Q7, Transfer). |
| D2 Scaffolding & Structure | 5/5 | Logical progression from the three-tree model (`reset`) through `reflog`, `revert`, `restore`, and `cherry-pick` to the Decision Framework, bridging from Module 3 (L13) with worked examples before practice. |
| D3 Active Learning | 4/5 | Five unspoiled in-body `Pause and predict:` prompts with closed `<details>` reveals (L66, L118, L148, L183, L240), seven scenario quiz questions (L299–345), five tasks (pre-run predictions on Tasks 1, 4, and 5; goal-and-hint prompts on Tasks 2 and 3), and one Transfer check (L534–543). |
| D4 Real-World Connection | 4/5 | Grounded Kubernetes manifest framing, explicitly labeled hypothetical scenarios (L27, L349), clear shared-vs-local history boundaries, and clearly labeled `Lesson advice`. |
| D5 Assessment Alignment | 5/5 | Full constructive alignment across all five outcomes in body sections, explanatory quiz answers (Q1–Q7), five executable tasks (10 Bash blocks, 72 statements), one Transfer check, and five `- [ ]` success criteria (L547–551). |
| D6 Cognitive Load | 4/5 | Concise 579-line structure with zero bloat, three integrated Mermaid diagrams (L39–47, L133–137, L209–222), two comparison tables (L51–55, L174–179), and an aligned ASCII decision tree (L253–272). |
| D7 Engagement & Motivation | 4/5 | Direct, authoritative, well-paced prose with precise examples, zero emojis, and no contrived filler. |
| D8 Practitioner Depth (`[MEDIUM]`) | 5/5 | Exact Git 2.56.1 mechanics (reset/ignored-file limits, `gc.*` reflog defaults, `Reapply "` rule, merge-revert re-merge behavior, scoped conflict-marker/unmerged-path rules and empty-pick stop, `--topo-order --reverse`, `--local-env-vars` isolation), decision tree, and seven common mistakes. |
| **Sum** | **36/40** | **Pass** (5+5+4+4+5+4+4+5 = 36; every D >= 4). |

### Lab Scores (floors: every L >= 4, sum >= 21/25)

| Dimension | Score | Reason |
| --- | --- | --- |
| L1 Scenario-Based Design | 4/5 | Cohesive disposable-repo workflow with full Git env/config isolation (`--local-env-vars` unset, `mktemp -d`), guarded Cleanup (L558–561), and goal-framed Tasks 2, 3, and 5. |
| L2 Progressive Difficulty | 4/5 | Smooth progression from guided soft/mixed reset observation (Task 1) to reflog rescue (Task 2), selective cherry-pick (Task 3), three-version restore (Task 4), merge revert and re-merge proof (Task 5), and Transfer (L534–543). |
| L3 Understanding Over Memorization | 5/5 | Pre-run predictions on Tasks 1, 4, and 5, index vs. working-tree verification (`:statefulset.yaml`), reflog confirmation via rescue branch, merge-parent inspection, and re-merge proof. |
| L4 Hint & Feedback Quality | 4/5 | Conceptual hints on open Tasks 2 and 3 (L426, L447) avoid spoiling commands, and all five solutions explain why each Git state and output occurs. |
| L5 Transfer Potential | 4/5 | Dedicated Transfer check (L534–543) generalizes mixed-reset index/working-tree interaction under concurrent edits and the rescue-branch-before-reset choice. |
| **Sum** | **21/25** | **Pass** (4+4+5+4+4 = 21; every L >= 4). |

## New Findings

none

## Guidance Editorial Record

All 20 `author_guidance` claims are sound, safe, visibly labeled under `Lesson advice`, and appropriately scoped for a `[MEDIUM]` Git Deep Dive module.

```json
{"approved_claim_ids": ["GDD4-009", "GDD4-020", "GDD4-027", "GDD4-034", "GDD4-046", "GDD4-052", "GDD4-054", "GDD4-055", "GDD4-061", "GDD4-062", "GDD4-063", "GDD4-064", "GDD4-065", "GDD4-066", "GDD4-067", "GDD4-070", "GDD4-071", "GDD4-072", "GDD4-074", "GDD4-097"], "rejected": {}}
```

</details>
