# Git Deep Dive 4 fix-2 final editorial (#2278)

Independent whole-page editorial on the repaired lesson, with the guidance editorial record. Not a review of record and not a source verdict. It judged the final lesson bytes (SHA-256 `866b6865cb05d5d22bb81b013f862c804d8d88217d72a0b12f71893080cb76f1`). The pinned head sits on a local side branch with the same page, seed and lab proof bytes as the pull request head, so the call did not spend the pull request's review-head budget. Both nits are optional and not taken: the Task 3 listing runs on the exercise's linear branch, where `--reverse` gives the order the solution states, and the Task 5 text already asks for the default message, which `--no-edit` keeps. Taking either would change bound page bytes. [Guidance record](2026-12-08-git-deep-dive-module-4-fix-2-guidance-editorial.json) · [Repair record](2026-12-08-git-deep-dive-module-4-fix-2-repair.md)

## Final editorial

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-36-gdd4fix2-ed1`, run nonce `e36d92dfb5e14c6ab53e9c75a6a818dd` |
| Pinned head | `5b3fda9bde83b33b24b3736e9044a492a1cac26d` on `claude/turn-kd-36-gdd4fix2-ed1` |
| Lesson SHA-256 | `866b6865cb05d5d22bb81b013f862c804d8d88217d72a0b12f71893080cb76f1` |
| Finished | 2026-12-08T11:58Z |
| Sealed reply SHA-256 | `35606456b72ca640821cce48e41987022aed43406686ff26b5c70b262079eeec` |
| Outcome | `PASS`; D1-D8 5, 5, 4, 4, 5, 4, 4, 5 (36/40); L1-L5 4, 4, 5, 4, 4 (21/25); all 20 guidance claims approved; no material finding |

The reply is verbatim except that 10 local checkout links were shortened to `[redacted]/`.

<details>
<summary>Verbatim reply of turn-kd-36-gdd4fix2-ed1</summary>

VERDICT: PASS

Verified [module-4-undo-recovery.md]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md) at HEAD `5b3fda9bd` (`agy/turn-kd-36-gdd4fix2-ed1`, 579 lines, SHA-256 `866b6865cb05d5d22bb81b013f862c804d8d88217d72a0b12f71893080cb76f1`) against [quality-rubric.md]([redacted]/docs/quality-rubric.md), [review-contract.md]([redacted]/docs/review-contract.md), [module-quality.md]([redacted]/agents_extensions/claude/rules/module-quality.md), [prerequisites-git-deep-dive-module-4-undo-recovery.json]([redacted]/docs/citation-seeds/prerequisites-git-deep-dive-module-4-undo-recovery.json) (112 claims, 20 `author_guidance`, matching `page_sha256`), and [gdd-4-undo-recovery.json]([redacted]/scripts/labs/proofs/gdd-4-undo-recovery.json) (matching `page_sha256` and all 10 required Bash block SHA-256s).

**Repaired lines & whole-page check (Git 2.56.1 accuracy, teaching soundness, alignment):**
- **L230 (`GDD4-050`) & L291 (`GDD4-064`):** Both changed lines accurately reflect Git 2.56.1 `git-cherry-pick.adoc` (L130–165, `--empty=stop` default for commits that were not initially empty and become empty) and `sequencer.c` (`is_index_unchanged` L827–867, `is_original_commit_empty` L1762–1780, `allow_empty` L1789–1820). Narrowing from "already in the current history" to a commit that changes files leaving the current branch's files unchanged removes the reverted-commit overgeneralization while staying clear and teachable at `[MEDIUM]` level.
- **Reflog formatter (`GDD4-085`, L439):** The page wording (`commit: Set HPA CPU threshold`) is accurate and now backed in the seed by `sequencer.c` `update_head_with_reflog` (L1261–1297).
- **Whole-page invariants:** All 20 `author_guidance` claims appear under visible `**Lesson advice.**` labels or the `Lesson advice` table column (L286–294) with no unlabelled advice, no emojis, safe `--local-env-vars` Setup isolation (L356–371) and guarded Cleanup (L558–561), and full teaching/practice/assessment coverage of all five stated outcomes.

## Score Tables

### Module Scores (floors: every D >= 4, sum >= 33/40)

| Dimension | Score | Reason |
| --- | --- | --- |
| D1 Learning Outcomes | 5/5 | Five measurable Level 3–4 action-verb outcomes (L19–23), each directly taught, practiced in Tasks 1–5, and assessed in Quiz Q1–Q7. |
| D2 Scaffolding & Structure | 5/5 | Clear progression from the three-tree model (`reset`) through `reflog`, `revert`, `restore`, and `cherry-pick` to the Decision Framework, bridging cleanly from Module 3. |
| D3 Active Learning | 4/5 | Five unspoiled in-body prediction prompts, seven scenario quiz items, five executable tasks with pre-run predictions, and a dedicated Transfer check. |
| D4 Real-World Connection | 4/5 | Grounded Kubernetes manifest context, explicitly labelled hypothetical scenario, clear local-vs-shared collaboration boundaries, and labelled `Lesson advice`. |
| D5 Assessment Alignment | 5/5 | Complete 1:1 constructive alignment across all five outcomes in body sections, explanatory quiz answers, executable Tasks 1–5, and `- [ ]` success criteria. |
| D6 Cognitive Load | 4/5 | Concise 579-line structure without bloat, two integrated Mermaid diagrams, the three-version `statefulset.yaml` table, and an aligned ASCII decision tree. |
| D7 Engagement & Motivation | 4/5 | Direct, authoritative, well-paced prose with high signal-to-noise and restrained, concrete examples. |
| D8 Practitioner Depth (`[MEDIUM]`) | 5/5 | Exact Git 2.56.1 mechanics (reset preconditions, `Reapply "` rule, empty cherry-pick default, `--topo-order --reverse`, `gc.*` expiry defaults, merge-revert reintroduction, ignored-file stash limits), tradeoffs, decision framework, and common mistakes. |
| **Sum** | **36/40** | **Pass** (`5 + 5 + 4 + 4 + 5 + 4 + 4 + 5 = 36`; every D >= 4). |

### Lab Scores (floors: every L >= 4, sum >= 21/25)

| Dimension | Score | Reason |
| --- | --- | --- |
| L1 Scenario-Based Design | 4/5 | Cohesive disposable-repo workflow with full Git env/config isolation (`--local-env-vars` unset, `mktemp -d`), guarded Cleanup, and goal-framed Tasks 2, 3, and 5. |
| L2 Progressive Difficulty | 4/5 | Smooth progression from guided soft/mixed reset observation (Task 1) to reflog rescue (Task 2), selective cherry-pick (Task 3), three-version restore (Task 4), merge revert (Task 5), and Transfer. |
| L3 Understanding Over Memorization | 5/5 | Pre-run predictions on Tasks 1, 4, and 5, index vs. working-tree verification (`:statefulset.yaml`), reflog subject verification via rescue branch, merge-parent inspection, and re-merge proof. |
| L4 Hint & Feedback Quality | 4/5 | Conceptual hints on open tasks (Tasks 2–3) avoid spoiling commands, and all five solutions explain why each Git state and output occurs. |
| L5 Transfer Potential | 4/5 | Dedicated Transfer check (L534–543) generalizes mixed-reset index/working-tree interaction with concurrent edits and the rescue-branch comparison choice. |
| **Sum** | **21/25** | **Pass** (`4 + 4 + 5 + 4 + 4 = 21`; every L >= 4). |

## New Findings

No MATERIAL findings (and no new defects introduced by the two-line repair). Two optional carried NITs remain:

1. **NIT (optional, carried):** [module-4-undo-recovery.md#L454]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L454) (Task 3 solution) runs `git log --oneline --reverse main..feature-scaling` without `--topo-order`, and [L271]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L271) says `oldest commit first`, whereas [L238]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L238) teaches `git log --oneline --topo-order --reverse <target>..<source>`. On Task 3's strictly linear branch, `--reverse` yields the exact order stated. **Fix (optional):** add `--topo-order` at L454 and tighten L271 to "in dependency order" or "parent commits first".
2. **NIT (optional, carried):** [module-4-undo-recovery.md#L523]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L523) uses `git revert --no-edit -m 1 HEAD` in the Task 5 solution without mentioning `--no-edit` in Section 3 (L144) or Task 5 (L517). **Fix (optional):** note in L144 or L517 that `--no-edit` accepts the default commit message without opening an editor.

## Guidance Editorial Record

All 20 `author_guidance` claims—including repaired `GDD4-064` (L291)—are sound, safe, well-scoped teaching advice for a `[MEDIUM]` Git Deep Dive module.

```json
{"approved_claim_ids": ["GDD4-009", "GDD4-020", "GDD4-027", "GDD4-034", "GDD4-046", "GDD4-052", "GDD4-054", "GDD4-055", "GDD4-061", "GDD4-062", "GDD4-063", "GDD4-064", "GDD4-065", "GDD4-066", "GDD4-067", "GDD4-070", "GDD4-071", "GDD4-072", "GDD4-074", "GDD4-097"], "rejected": {}}
```

</details>
