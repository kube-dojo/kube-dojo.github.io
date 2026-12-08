# Git Deep Dive 4 fix-1 final editorial (#2278)

Independent whole-page editorial on the repaired lesson, with the guidance editorial record. Not a review of record and not a source verdict. It judged the final lesson bytes (SHA-256 `bb4f1896257715261c2d331afe429796c5bb1f917fbbf4ca178f20f549ee3cd6`). The pinned head sits on a local side branch with the same page, seed and lab proof bytes as the pull request head, so the call did not spend the pull request's review-head budget. Both nits are optional and not taken: the Task 3 listing runs on the exercise's linear branch, where `--reverse` gives the order the solution states, and the Task 5 text already asks for the default message, which `--no-edit` keeps. Taking either would change bound page bytes. [Guidance record](2026-12-08-git-deep-dive-module-4-fix-1-guidance-editorial.json) · [Repair record](2026-12-08-git-deep-dive-module-4-fix-1-repair.md)

## Final editorial

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-36-gdd4fix1-ed1`, run nonce `576ebbeb25af4206961587f281e6d468` |
| Pinned head | `a2582608d0eec3504ae8704d946b8b7a0f9608ab` on `claude/turn-kd-36-gdd4fix1-ed1` |
| Lesson SHA-256 | `bb4f1896257715261c2d331afe429796c5bb1f917fbbf4ca178f20f549ee3cd6` |
| Finished | 2026-12-08T10:41Z |
| Sealed reply SHA-256 | `eb5796359145bf5775a858f2597b0b20bd255d4a94a02750b4013d9a8e81f8ae` |
| Outcome | `PASS`; D1-D8 5, 5, 4, 4, 5, 4, 4, 5 (36/40); L1-L5 4, 4, 5, 4, 4 (21/25); all 20 guidance claims approved; no material finding |

The reply is verbatim except that 12 local checkout links were shortened to `[redacted]/` and 1 local directory name was replaced with "a temporary directory".

<details>
<summary>Verbatim reply of turn-kd-36-gdd4fix1-ed1</summary>

VERDICT: PASS

Verified [module-4-undo-recovery.md]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md) at HEAD `a2582608d0eec3504ae8704d946b8b7a0f9608ab` (579 lines, SHA-256 `bb4f1896257715261c2d331afe429796c5bb1f917fbbf4ca178f20f549ee3cd6`), matching both [prerequisites-git-deep-dive-module-4-undo-recovery.json]([redacted]/docs/citation-seeds/prerequisites-git-deep-dive-module-4-undo-recovery.json) (112 claims, 20 `author_guidance`) and all 10 required Bash block SHA-256s in [gdd-4-undo-recovery.json]([redacted]/scripts/labs/proofs/gdd-4-undo-recovery.json), against [quality-rubric.md]([redacted]/docs/quality-rubric.md), [review-contract.md]([redacted]/docs/review-contract.md), [module-quality.md]([redacted]/agents_extensions/claude/rules/module-quality.md), [2026-12-08-git-deep-dive-module-4-final-editorial.md]([redacted]/docs/content-upgrade/reviews/2026-12-08-git-deep-dive-module-4-final-editorial.md), and [2026-12-08-git-deep-dive-module-4-round1-round-record.md]([redacted]/docs/content-upgrade/reviews/2026-12-08-git-deep-dive-module-4-round1-round-record.md).

**Confirmation of repaired lines (Git 2.56.1 accuracy, teaching soundness, and outcome alignment):**
- **L31–33:** Cutting the framing paragraph preserves clarity (every snippet in sections 1–5 already carries `# Illustrative:` or placeholder labels, and L349 labels exercise files as practice data). Repaired `GDD4-009` (L33) gives sound general throwaway-repo advice without depending on the exercise setup.
- **L57, L66, L71 (soft reset & prediction):** Adding the "nothing staged" precondition accurately reflects `git-reset.adoc` (index preserved as-is) and sharpens the three-tree mental model without spoiling the prediction.
- **L75 (mixed reset):** Adding "Suppose they still hold the versions the removed commit recorded" makes the per-file modified/untracked outcomes exact while preserving the ignored-file edge case (`git status`, `git add --force`).
- **L144, L153 (revert subject):** Accurately matches Git 2.56.1 `sequencer.c` L5782–5798 (`Revert "<original subject>"`, body line starting `This reverts commit`, and `Reapply "` when the original starts with `Revert "` but not `Revert "Revert "`). Clear to teach and aligns with L280 (`Did You Know?` item 3).
- **L207 (cherry-pick):** Qualifying the different commit ID to when the current branch tip is not the original's parent matches `git-cherry-pick.adoc` and connects cleanly to the diagram below.
- **L238 (`GDD4-052`):** Updating the command to `git log --oneline --topo-order --reverse <target>..<source>` accurately reflects `rev-list-options.adoc` L897–900 & L921–924 (`--topo-order` shows no parent before all of its children; `--reverse` reverses the output so no commit appears before its parents).
- **L274 (`GDD4-055`):** Unchanged text, clearly labelled under `**Lesson advice.**`, sound operational habit for shared incident work.
- **L320 (Quiz 4):** Scoping to "On a branch with no merge commits" makes the two-missing-commits `git log` result from `HEAD~2` exact.
- **L353–370 (Setup):** Unsetting every variable listed by `git rev-parse --local-env-vars` before ignoring system/global config isolates the exercise from inherited `GIT_DIR`, `GIT_WORK_TREE`, `GIT_INDEX_FILE`, and repo-local config env vars. A read-only probe in a temporary directory (Git 2.53.0) confirmed `git rev-parse --local-env-vars` exits 0 outside a repository and even with bogus `GIT_DIR`/`GIT_WORK_TREE` set, listing all 15 variables and cleanly unsetting them; `### Cleanup` (L558–561) remains safely guarded by `test -d "$practice_root/recovery/.git"`.
- **Whole-page checks:** All 20 `author_guidance` claims sit under visible `**Lesson advice.**` markers or the `Lesson advice` column header (L286–294) with zero unlabelled advice and zero emojis; all five stated learning outcomes remain fully taught, practiced (Tasks 1–5), and assessed (Quiz Q1–Q7, Transfer).

## Score Tables

### Module Scores (floors: every D >= 4, sum >= 33/40)

| Dimension | Score | Reason |
| --- | --- | --- |
| D1 Learning Outcomes | 5/5 | Five measurable Level 3–4 action-verb outcomes (L19–23), each directly taught, practiced in Tasks 1–5, and assessed in Quiz Q1–Q7. |
| D2 Scaffolding & Structure | 5/5 | Coherent progression from the three-tree model (`reset`) through `reflog`, `revert`, `restore`, and `cherry-pick` to the Decision Framework, bridging cleanly from Module 3. |
| D3 Active Learning | 4/5 | Five unspoiled in-body prediction prompts, seven scenario quiz items, five executable tasks with pre-run predictions, and a transfer reasoning check. |
| D4 Real-World Connection | 4/5 | Grounded Kubernetes manifest framing, realistic labelled hypothetical scenario, clear local-vs-shared collaboration boundaries, and labelled `Lesson advice`. |
| D5 Assessment Alignment | 5/5 | Complete 1:1 constructive alignment across all five outcomes in body sections, explanatory quiz answers, executable Tasks 1–5, and `- [ ]` success criteria. |
| D6 Cognitive Load | 4/5 | Concise 579-line structure with zero bloat, two integrated Mermaid diagrams, the three-version `statefulset.yaml` table, and an aligned ASCII decision tree. |
| D7 Engagement & Motivation | 4/5 | Direct, authoritative, well-paced prose with high signal-to-noise and restrained, concrete examples. |
| D8 Practitioner Depth (`[MEDIUM]`) | 5/5 | Exact Git 2.56.1 mechanics (reset preconditions, `Reapply "` rule, `--topo-order --reverse`, `--local-env-vars` isolation, `gc.*` defaults, merge-revert reintroduction, ignored-file stash limits), tradeoffs, decision tree, and common mistakes. |
| **Sum** | **36/40** | **Pass** (5+5+4+4+5+4+4+5 = 36; every D >= 4). |

### Lab Scores (floors: every L >= 4, sum >= 21/25)

| Dimension | Score | Reason |
| --- | --- | --- |
| L1 Scenario-Based Design | 4/5 | Cohesive disposable-repo workflow with full Git env/config isolation (`--local-env-vars` unset, `mktemp -d`), guarded Cleanup, and goal-framed Tasks 2, 3, and 5. |
| L2 Progressive Difficulty | 4/5 | Smooth progression from guided soft/mixed reset observation (Task 1) to reflog rescue (Task 2), selective cherry-pick (Task 3), three-version restore (Task 4), merge revert (Task 5), and transfer. |
| L3 Understanding Over Memorization | 5/5 | Pre-run predictions on Tasks 1, 4, and 5, index vs. working-tree checks (`:statefulset.yaml`), reflog subject verification via rescue branch, merge-parent inspection, and re-merge proof. |
| L4 Hint & Feedback Quality | 4/5 | Conceptual hints on open tasks (Tasks 2–3) avoid spoiling commands, and all five solutions explain why each Git state and output occurs. |
| L5 Transfer Potential | 4/5 | Dedicated Transfer check (L534–543) generalizes mixed-reset index/working-tree interaction with concurrent edits and the rescue-branch comparison choice. |
| **Sum** | **21/25** | **Pass** (4+4+5+4+4 = 21; every L >= 4). |

## New Findings

No MATERIAL findings. Two optional NITs:

1. **NIT (optional):** [module-4-undo-recovery.md]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L454) (Task 3 solution) runs `git log --oneline --reverse main..feature-scaling` without `--topo-order`, and [L271]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L271) says `oldest commit first`, whereas repaired [L238]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L238) teaches `git log --oneline --topo-order --reverse <target>..<source>` ("after the commits it builds on"). Because Task 3's fixture is strictly linear, `--reverse` produces the expected order and passes the lab proof. **Fix (optional):** add `--topo-order` at L454 and optionally tighten L271 to "parent commits first" or "in dependency order".
2. **NIT (optional, carried from prior editorial):** [module-4-undo-recovery.md]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L523) uses `git revert --no-edit -m 1 HEAD` in the Task 5 solution without introducing `--no-edit` in Section 3 (L144) or Task 5 (L517). **Fix (optional):** add one clause at L144 or L517 noting that `--no-edit` accepts the default message without opening an editor.

## Guidance Editorial Record

All 20 `author_guidance` claims are sound, safe, well-scoped teaching advice for a `[MEDIUM]` Git Deep Dive module.

```json
{"approved_claim_ids": ["GDD4-009", "GDD4-020", "GDD4-027", "GDD4-034", "GDD4-046", "GDD4-052", "GDD4-054", "GDD4-055", "GDD4-061", "GDD4-062", "GDD4-063", "GDD4-064", "GDD4-065", "GDD4-066", "GDD4-067", "GDD4-070", "GDD4-071", "GDD4-072", "GDD4-074", "GDD4-097"], "rejected": {}}
```

</details>
