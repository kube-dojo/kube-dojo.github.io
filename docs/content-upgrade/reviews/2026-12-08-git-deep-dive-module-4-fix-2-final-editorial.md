# Git Deep Dive 4 fix-2 final editorial (#2278)

Independent whole-page editorial on the repaired lesson, with the guidance editorial record. Not a review of record and not a source verdict. It judged the final lesson bytes (SHA-256 `a81493848a3a2d62f7597f1ccf5be662f2f9bcfb2439b53537b853ebfeca5c81`). The pinned head sits on a local side branch with the same page, seed and lab proof bytes as the pull request head, so the call did not spend the pull request's review-head budget. Both nits are optional and not taken: the Task 3 listing runs on the exercise's linear branch, where `--reverse` gives the order the solution states, and the Task 5 text already asks for the default message, which `--no-edit` keeps. Taking either would change bound page bytes.

This is the second editorial call of this repair. The first (task `turn-kd-36-gdd4fix2-ed1`, sealed reply SHA-256 `35606456b72ca640821cce48e41987022aed43406686ff26b5c70b262079eeec`) passed an earlier draft with the same scores and no material finding. The review of record then found that the draft's Common Mistakes row ignored a conflicting pick (a material finding), so lines 230 and 291 changed and this call judged the final bytes.

Erratum (outside the verbatim reply): the D3 reason says "five tasks with pre-run predictions (Tasks 1, 4, 5)". The lab has five executable tasks; Tasks 1, 4 and 5 ask for a prediction before the commands run, and Tasks 2 and 3 give a goal and a hint. The L3 reason counts them correctly. The other counts in the reply match the page: three Mermaid diagrams, 13 inline advice labels plus 7 advice-column rows, five pause-and-predict prompts, seven quiz questions and five success criteria.

[Guidance record](2026-12-08-git-deep-dive-module-4-fix-2-guidance-editorial.json) · [Repair record](2026-12-08-git-deep-dive-module-4-fix-2-repair.md)

## Final editorial

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-36-gdd4fix2-ed2`, run nonce `0f9c88a9216b4f87befab72c9ccbe5db` |
| Pinned head | `39162ac468bc9fa7f14d2096294caad265ac24ad` on `claude/turn-kd-36-gdd4fix2-ed2` |
| Lesson SHA-256 | `a81493848a3a2d62f7597f1ccf5be662f2f9bcfb2439b53537b853ebfeca5c81` |
| Finished | 2026-12-08T12:21Z |
| Sealed reply SHA-256 | `748f9f0f4d604efef30bcf2a718b82a9d3997f50ccd60b47dbc67a90720b82e6` |
| Outcome | `PASS`; D1-D8 5, 5, 4, 4, 5, 4, 4, 5 (36/40); L1-L5 4, 4, 5, 4, 4 (21/25); all 20 guidance claims approved; no material finding |

The reply is verbatim except that 10 local checkout links were shortened to `[redacted]/`.

<details>
<summary>Verbatim reply of turn-kd-36-gdd4fix2-ed2</summary>

VERDICT: PASS

Verified [module-4-undo-recovery.md]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md) at pinned HEAD `39162ac468bc9fa7f14d2096294caad265ac24ad` (579 lines, SHA-256 `a81493848a3a2d62f7597f1ccf5be662f2f9bcfb2439b53537b853ebfeca5c81`), against [quality-rubric.md]([redacted]/docs/quality-rubric.md), [review-contract.md]([redacted]/docs/review-contract.md), [module-quality.md]([redacted]/agents_extensions/claude/rules/module-quality.md), [prerequisites-git-deep-dive-module-4-undo-recovery.json]([redacted]/docs/citation-seeds/prerequisites-git-deep-dive-module-4-undo-recovery.json) (112 claims, 20 `author_guidance`, matching `page_sha256`), and [gdd-4-undo-recovery.json]([redacted]/scripts/labs/proofs/gdd-4-undo-recovery.json) (matching `page_sha256` and all 10 Bash block SHA-256s / 72 statements). Diffing against fix-round-1 (`0dccd3ba5a42fc726f6e0eb59645873b2c7ffbd2`) confirms only lines 230 and 291 changed.

**Verification of the two repaired lines (Git 2.56.1 accuracy, teaching soundness, and outcome alignment):**
- **Line 230** (`GDD4-050`): *"If a commit that changes files applies cleanly but leaves the current branch's files unchanged, the pick stops by default so you can examine it."* Accurate against the captured Git 2.56.1 sources in the seed: in `sequencer.c` `do_pick_commit` (L2517–2548), a non-clean merge (`res != 0`) reports a conflict and jumps to `leave` before `allow_empty` (L1789–1820) is called; only on a clean apply does `allow_empty` inspect `is_index_unchanged(r)` and `is_original_commit_empty(commit)` and return `0` (default `--empty=stop`, matching `git-cherry-pick.adoc` L130–166), halting without `ALLOW_EMPTY` so the user can examine the pick. Both counterexamples—re-picking after a revert (leaves files changed) and picking a duplicate change beside a later neighboring edit (conflicts instead of applying cleanly)—are cleanly excluded.
- **Line 291** (`GDD4-064`): *"Cherry-picking a change the target already made in another commit | If the commit applies cleanly and leaves the files unchanged, the pick stops by default."* Matches the same Git 2.56.1 precondition, pairs accurately with the unchanged `--left-right --cherry-mark` advice column, and keeps all five learning outcomes taught, practiced, and assessed.
- **Whole-page checks:** All 20 `author_guidance` claims sit visibly under `**Lesson advice.**` (13 markers) or the `Lesson advice` table column header (L286, 7 rows); zero unlabelled advice and zero emojis; `Setup` (`git rev-parse --local-env-vars` unset loop, `mktemp -d`, `GIT_CONFIG_NOSYSTEM=1`, `GIT_CONFIG_GLOBAL=/dev/null`) and `Cleanup` (`test -d "$practice_root/recovery/.git"` guard) remain safe; all 10 exercise Bash blocks match the proof hashes and expected outputs (including L439's `commit: Set HPA CPU threshold`, confirmed against `sequencer.c` `update_head_with_reflog` L1261–1297).

## Score Tables

### Module Scores (floors: every D >= 4, sum >= 33/40)

| Dimension | Score | Reason |
| --- | --- | --- |
| D1 Learning Outcomes | 5/5 | Five measurable Level 3–4 action-verb outcomes (L19–23), each directly taught (Sections 1–5), practiced (Tasks 1–5), and assessed (Quiz Q1–Q7, Transfer). |
| D2 Scaffolding & Structure | 5/5 | Coherent progression from the three-tree model (`reset`) through `reflog`, `revert`, `restore`, and `cherry-pick` to the Decision Framework, bridging from Module 3 (L13) with worked examples before practice. |
| D3 Active Learning | 4/5 | Five unspoiled in-body `Pause and predict:` prompts with closed `<details>` reveals (L66, L118, L148, L183, L240), seven scenario quiz questions (L299–345), five tasks with pre-run predictions (Tasks 1, 4, 5), and a Transfer check (L534–543). |
| D4 Real-World Connection | 4/5 | Grounded Kubernetes manifest framing, explicitly labeled hypothetical scenarios (L27, L349), clear local-vs-shared history boundaries, and clearly labeled `Lesson advice`. |
| D5 Assessment Alignment | 5/5 | Complete 1:1 constructive alignment across all five outcomes in body sections, explanatory quiz answers (Q1–Q7), executable Tasks 1–5 (10 Bash blocks, 72 statements), and five `- [ ]` success criteria (L547–551). |
| D6 Cognitive Load | 4/5 | Concise 579-line structure with zero bloat, three integrated Mermaid diagrams (L39–47, L133–137, L209–222), two comparison tables (L51–55, L174–179), and an aligned ASCII decision tree (L253–272). |
| D7 Engagement & Motivation | 4/5 | Direct, authoritative, well-paced prose with concrete examples, zero emojis, and no contrived filler. |
| D8 Practitioner Depth (`[MEDIUM]`) | 5/5 | Exact Git 2.56.1 mechanics (reset preconditions, `gc.*` defaults, `Reapply "` rule, merge-revert re-merge behavior, clean-apply empty cherry-pick stop, `--topo-order --reverse`, `--local-env-vars` isolation, ignored-file stash limits), decision tree, and seven common mistakes. |
| **Sum** | **36/40** | **Pass** (5+5+4+4+5+4+4+5 = 36; every D >= 4). |

### Lab Scores (floors: every L >= 4, sum >= 21/25)

| Dimension | Score | Reason |
| --- | --- | --- |
| L1 Scenario-Based Design | 4/5 | Cohesive disposable-repo workflow with full Git env/config isolation (`--local-env-vars` unset, `mktemp -d`), guarded Cleanup (L558–561), and goal-framed Tasks 2, 3, and 5. |
| L2 Progressive Difficulty | 4/5 | Smooth progression from guided soft/mixed reset observation (Task 1) to reflog rescue (Task 2), selective cherry-pick (Task 3), three-version restore (Task 4), merge revert and re-merge proof (Task 5), and Transfer (L534–543). |
| L3 Understanding Over Memorization | 5/5 | Pre-run predictions on Tasks 1, 4, and 5, index vs. working-tree verification (`:statefulset.yaml`), reflog subject confirmation via rescue branch, merge-parent inspection, and re-merge proof. |
| L4 Hint & Feedback Quality | 4/5 | Conceptual hints on open Tasks 2 and 3 (L426, L447) avoid spoiling commands, and all five solutions explain why each Git state and output occurs. |
| L5 Transfer Potential | 4/5 | Dedicated Transfer check (L534–543) generalizes mixed-reset index/working-tree interaction under concurrent edits and the rescue-branch-before-reset choice. |
| **Sum** | **21/25** | **Pass** (4+4+5+4+4 = 21; every L >= 4). |

## New Findings

No MATERIAL findings. Two optional NITs on unchanged lines (carried from prior editorial):

1. **NIT (optional):** [module-4-undo-recovery.md]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L454) (Task 3 solution) runs `git log --oneline --reverse main..feature-scaling` without `--topo-order`, and [L271]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L271) says `oldest commit first`, whereas [L238]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L238) teaches `--topo-order --reverse`. Because Task 3's fixture is linear, output is exact as written. **Fix (optional):** add `--topo-order` at L454 and tighten L271 to "parent commits first" or "in dependency order".
2. **NIT (optional):** [module-4-undo-recovery.md]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L523) (Task 5 solution) uses `git revert --no-edit -m 1 HEAD` without introducing `--no-edit` in Section 3 (L144) or Task 5 (L517). **Fix (optional):** add a brief clause at L144 or L517 noting that `--no-edit` keeps the default commit message without opening an editor.

## Guidance Editorial Record

All 20 `author_guidance` claims—including repaired `GDD4-064` (L291)—are sound, safe, and appropriately scoped teaching advice for a `[MEDIUM]` Git Deep Dive module.

```json
{"approved_claim_ids": ["GDD4-009", "GDD4-020", "GDD4-027", "GDD4-034", "GDD4-046", "GDD4-052", "GDD4-054", "GDD4-055", "GDD4-061", "GDD4-062", "GDD4-063", "GDD4-064", "GDD4-065", "GDD4-066", "GDD4-067", "GDD4-070", "GDD4-071", "GDD4-072", "GDD4-074", "GDD4-097"], "rejected": {}}
```

</details>
