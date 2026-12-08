# Git Deep Dive 4 final editorial (#2278)

Independent whole-page editorial on the final lesson bytes, with the guidance editorial record. Not a review of record and not a source verdict.

## Final editorial

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-36-gdd4prep-ed3`, run nonce `2f33665b489b40b68229d971fd88ffd9` |
| Pinned head | `46bacf4d84396af23d50e3c87cae9edaf4e9bc88` |
| Lesson | SHA-256 `4221ebe79af545a2e79686557d4569b0f6b956c16cb0c927e66b35bf448de39c`, 572 lines |
| Finished | 2026-12-08T07:33:13Z |
| Sealed reply SHA-256 | `35a2fc7c22435e3a804713f88cabba98d4b49fb2c85cca0b4074dee0ae713595` |
| Verdict | `PASS`; D1-D8 5, 4, 5, 4, 5, 4, 4, 5 (36/40); L1-L5 4, 4, 5, 4, 4 (21/25) |
| Guidance | all 20 `author_guidance` claims approved, none rejected ([record](2026-12-08-git-deep-dive-module-4-guidance-editorial.json)) |
| Carried nit | `--no-edit` is first used in the Task 5 solution; the task text asks for the default message. Not taken, to keep the bound bytes. |

The reply below is verbatim except that 27 local checkout links were shortened to `[redacted]/`.

---

VERDICT: PASS

Reviewed [module-4-undo-recovery.md]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md) at head `46bacf4d84396af23d50e3c87cae9edaf4e9bc88` (572 lines, SHA-256 `4221ebe79af545a2e79686557d4569b0f6b956c16cb0c927e66b35bf448de39c`), alongside [gdd-4-undo-recovery.json]([redacted]/scripts/labs/proofs/gdd-4-undo-recovery.json) (all 10 required Bash blocks match page SHA-256s), [prerequisites-git-deep-dive-module-4-undo-recovery.json]([redacted]/docs/citation-seeds/prerequisites-git-deep-dive-module-4-undo-recovery.json) (111 claims, 20 `author_guidance`, Git 2.56.1 manual captures checked), [2026-12-08-git-deep-dive-module-4-source-repair.md]([redacted]/docs/content-upgrade/reviews/2026-12-08-git-deep-dive-module-4-source-repair.md), [2026-12-08-git-deep-dive-module-4-baseline-editorial.md]([redacted]/docs/content-upgrade/reviews/2026-12-08-git-deep-dive-module-4-baseline-editorial.md), [quality-rubric.md]([redacted]/docs/quality-rubric.md), [review-contract.md]([redacted]/docs/review-contract.md), [module-quality.md]([redacted]/agents_extensions/claude/rules/module-quality.md), and [module-3-interactive-rebasing.md]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-3-interactive-rebasing.md).

## Score Tables

### Module Scores (floor: every D >= 4, sum >= 33/40)

| Dimension | Score | Reason |
| --- | --- | --- |
| D1 Learning Outcomes | 5/5 | Five measurable Level 3–4 outcomes with action verbs; every outcome is taught, practiced in the lab, and assessed in the quiz. |
| D2 Scaffolding & Structure | 4/5 | Coherent progression from the three-tree model through reflog, revert, restore, and cherry-pick, with worked examples and a clean link from Module 3; minor gap that `--no-edit` appears first in Task 5's solution. |
| D3 Active Learning | 5/5 | Five unspoiled in-body prediction prompts, seven scenario quiz questions, a five-task exercise with pre-run predictions, and a transfer check. |
| D4 Real-World Connection | 4/5 | Realistic labelled hypothetical reset mistake, shared-branch and faulty-merge consequences, and clearly separated `Lesson advice` operational habits. |
| D5 Assessment Alignment | 5/5 | Full constructive alignment across Sections 1–5, Quiz Q1–Q7, Tasks 1–5, and `- [ ]` success criteria, with explanatory feedback throughout. |
| D6 Cognitive Load | 4/5 | Tight 572-line scope with zero cross-section repetition, clean Mermaid/ASCII visuals, and a standout three-version `statefulset.yaml` comparison table. |
| D7 Engagement & Motivation | 4/5 | Clear, direct, authoritative prose with purposeful signposting and concrete worked examples rather than filler or analogies. |
| D8 Practitioner Depth (`[MEDIUM]`) | 5/5 | Explains commit-object and ancestry mechanics before commands, covers real edge cases (`--hard` deletions/overwrites, `gc.*` expiry defaults, faulty-merge re-merge, `restore --staged --worktree`, `cherry-pick -x`), and includes an actionable Decision Framework and Common Mistakes table. |
| **Sum** | **36/40** | **Passes** (5+4+5+4+5+4+4+5 = 36; all D >= 4). |

### Lab Scores (floor: every L >= 4, sum >= 21/25)

| Dimension | Score | Reason |
| --- | --- | --- |
| L1 Scenario-Based Design | 4/5 | Cohesive disposable-repo scenario practicing all five outcomes with isolated Git config (`mktemp -d`, `GIT_CONFIG_NOSYSTEM=1`, `GIT_CONFIG_GLOBAL=/dev/null`) and guarded Cleanup. |
| L2 Progressive Difficulty | 4/5 | Smooth ramp from guided soft/mixed reset observation (Task 1) to reflog rescue (Task 2), selective cherry-pick (Task 3), three-version restore (Task 4), and merge revert (Task 5). |
| L3 Understanding Over Memorization | 5/5 | Requires pre-run predictions (Tasks 1, 4, 5), checks index vs. working-tree state (`:statefulset.yaml`), proves why re-merging a reverted branch adds nothing, and tests reasoning in Transfer. |
| L4 Hint & Feedback Quality | 4/5 | Conceptual hints on Tasks 2–3 avoid spoiling commands, and every disclosure explains *why* outputs occur; Task 5 lacks a brief hint on `--no-edit`. |
| L5 Transfer Potential | 4/5 | Dedicated Transfer section generalizes mixed-reset index/working-tree interaction and rescue-branch comparison to a fresh scenario (prose-only rather than executable). |
| **Sum** | **21/25** | **Passes** (4+4+5+4+4 = 21; all L >= 4). |

## Handling of Prior Editorial Nits (from "Editorial correction before seeding")

1. **Mixed-reset added files:** **Acceptable.** [module-4-undo-recovery.md]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L75) now accurately distinguishes files the removed commit modified (unstaged modifications) from files it added (untracked, because the index no longer lists them).
2. **Repeated `Did You Know?` items 1–2:** **Acceptable.** [module-4-undo-recovery.md]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L278-L279) replaces the duplicated reflog-expiry and `ORIG_HEAD` bullets with `git restore --staged --worktree <path>` (confirmed in Git 2.56.1 `git-restore.adoc` and `builtin/checkout.c` L1973 to default `--source` to `HEAD` when `--staged` is given) and `git stash --include-untracked` (`-u`), both non-redundant and directly useful.
3. **Optional diagnostics in Task 2 and Task 3 hints:** **Acceptable.** Declining this optional nit keeps the hints conceptual ([L419]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L419), [L440]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L440)) without spoiling the solution commands, while both solutions verify the reflog subject and commit order.

## Baseline Finding Dispositions (F1–F11)

- **F1:** FIXED — Replaced broken reflog snippets with one placeholder-ID illustrative block ([L96-L102]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L96-L102)) matching Git 2.56.1 reflog prefixes, plus real reflog inspection in Task 2.
- **F2:** FIXED — Uses `git log --oneline --reverse <target>..<source>` ([L238]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L238), [L447]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L447)) and inspects `<merge>^1` / `<merge>^2` ([L161-L162]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L161-L162), [L506-L507]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L506-L507)).
- **F3:** FIXED — Reset modes (including removal of tracked files absent from target), `git restore --source` deleted-file recovery, `gc.*` defaults, commit-object ID reasoning, `cherry-pick -x`, and `v2.56.1` pins all match the captured Git 2.56.1 manuals.
- **F4:** FIXED — All prescriptive recommendations carry a visible `**Lesson advice.**` prefix or sit under the `Lesson advice` column header ([L286]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L286)), cleanly separated from cited Git behaviour.
- **F5:** FIXED — Fabricated terminal outputs with invented hashes are removed; conceptual blocks are explicitly marked illustrative and exercise outputs are backed by [gdd-4-undo-recovery.json]([redacted]/scripts/labs/proofs/gdd-4-undo-recovery.json).
- **F6:** FIXED — Setup uses `mktemp -d`, `GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null LC_ALL=C`, `readonly` path guards, and `git switch`; Task 2 creates and verifies `rescue/scaling` before resetting; guarded Cleanup ([L551-L554]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L551-L554)) removes only `$practice_root`.
- **F7:** FIXED — Added executable Tasks 1 (soft/mixed reset), 4 (three-version `git restore`), and 5 (merge revert and re-merge proof), covering all five outcomes.
- **F8:** FIXED — Replaced the unrelated SaaS deletion outage with a labelled `**Hypothetical scenario.**` grounded in an accidental `git reset --hard HEAD~3` ([L27]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L27)).
- **F9:** FIXED — Cut off-topic `kubectl`, loading-dock analogy, redundant `Patterns & Anti-Patterns` prose, and duplicate `Did You Know?` items while preserving every distinct habit under `Lesson advice`.
- **F10:** FIXED — Removed answer spoilers above the in-body predictions, replaced the redundant `restore --staged` prompt with a commit-after-restore prediction ([L183]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L183)), and dropped the duplicate cherry-pick prompt.
- **F11:** FIXED — Outcome 1 reworded, `slug:` added, `<span>` wrappers removed, `### Success Criteria` placed before `### Cleanup`, and all 10 `## Sources` entries are cited and version-pinned.

## New Findings

1. **NIT — `--no-edit` appears in Task 5's solution without prior mention ([L510]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L510), [L516]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L516)).**
   - Section 3 introduces `git revert -m 1 <merge>` but never mentions `--no-edit`. Learners working independently without `--no-edit` still succeed by saving the default message in their editor, so this is non-blocking.
   - **Fix (optional):** Mention `--no-edit` in one clause in Section 3 ([L144]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L144)) or in a short Task 5 hint before [L512]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L512).

## Guidance Editorial Record

All 20 `author_guidance` claims are sound, appropriately scoped for `[MEDIUM]` learners, and clearly marked under `Lesson advice`.

```json
{
  "approved_claim_ids": [
    "GDD4-009",
    "GDD4-020",
    "GDD4-027",
    "GDD4-034",
    "GDD4-046",
    "GDD4-052",
    "GDD4-054",
    "GDD4-055",
    "GDD4-061",
    "GDD4-062",
    "GDD4-063",
    "GDD4-064",
    "GDD4-065",
    "GDD4-066",
    "GDD4-067",
    "GDD4-070",
    "GDD4-071",
    "GDD4-072",
    "GDD4-074",
    "GDD4-097"
  ],
  "rejected": {}
}
```

---

## Superseded editorial on the previous head

Task `turn-kd-36-gdd4prep-ed2`, nonce `16cd0d2e613c474da3e35319096b0a72`, head `6e7f313d4cfe5f0c0e4124e054a98983a063b7f3`, lesson SHA-256 `4531989c07fa7aea4cbe36d1fe5321aef36c35ee79da5617a67be725f8f5a264`, finished 2026-12-08T07:18:54Z, sealed reply SHA-256 `f4ae075238bb66423e38ff0844e955baf28c363c89c24d24862cc0d14660d03b`. `PASS` with D 35/40 and L 21/25. Its nits 1 and 2 were fixed before reseeding, as the repair record states. Verbatim except that 9 local checkout links were shortened to `[redacted]/`.

---

VERDICT: PASS

Target reviewed: [module-4-undo-recovery.md]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md) at head `6e7f313d4cfe5f0c0e4124e054a98983a063b7f3` (572 lines, SHA-256 `4531989c07fa7aea4cbe36d1fe5321aef36c35ee79da5617a67be725f8f5a264`), checked against [quality-rubric.md]([redacted]/docs/quality-rubric.md), [review-contract.md]([redacted]/docs/review-contract.md), [module-quality.md]([redacted]/agents_extensions/claude/rules/module-quality.md), [module-3-interactive-rebasing.md]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-3-interactive-rebasing.md), [2026-12-08-git-deep-dive-module-4-baseline-editorial.md]([redacted]/docs/content-upgrade/reviews/2026-12-08-git-deep-dive-module-4-baseline-editorial.md), [2026-12-08-git-deep-dive-module-4-source-repair.md]([redacted]/docs/content-upgrade/reviews/2026-12-08-git-deep-dive-module-4-source-repair.md), [gdd-4-undo-recovery.json]([redacted]/scripts/labs/proofs/gdd-4-undo-recovery.json), and the Git `v2.56.1` captures in [prerequisites-git-deep-dive-module-4-undo-recovery.json]([redacted]/docs/citation-seeds/prerequisites-git-deep-dive-module-4-undo-recovery.json).

## Score Tables

### Module Scores (floor: every D >= 4, sum >= 33/40)

| Dimension | Score | Reason |
| --- | --- | --- |
| D1 Learning Outcomes | 5/5 | Five measurable Level 3–5 outcomes with clear action verbs, each delivered across body, quiz, and lab. |
| D2 Scaffolding & Structure | 4/5 | Coherent five-tool progression building on Module 3 with consistent `git restore`/`git switch` usage and worked examples before practice. |
| D3 Active Learning | 5/5 | Five non-spoiled in-body predictions, seven scenario quiz questions, five predict/decide lab tasks, and a novel transfer scenario. |
| D4 Real-World Connection | 4/5 | Grounded K8s manifest workflows, explicitly labelled hypotheticals, clear local-vs-shared collaboration boundaries, and labelled advice throughout. |
| D5 Assessment Alignment | 5/5 | Exact 1:1 alignment from all five outcomes to teaching sections, quiz items, executable lab tasks, and success criteria, with explanatory feedback. |
| D6 Cognitive Load | 4/5 | Baseline bloat excised; clean chunking, integrated Mermaid diagrams, compact comparison tables, and one decision tree (minor 2-bullet DYK recap). |
| D7 Engagement & Motivation | 4/5 | Crisp, authoritative, well-paced prose with concrete edge cases (`Reapply "`, `cherry-pick -x`, merge-revert reintroduction, three-version restore). |
| D8 Practitioner Depth (`[MEDIUM]`) | 4/5 | Teaches mechanisms before syntax (three trees, commit identity, GC/reflog expiry, merge parents), backed by Decision Framework, Common Mistakes, and pinned Git 2.56.1 semantics. |
| **Sum** | **35/40** | **Pass** (every D >= 4; 5+4+5+4+5+4+4+4 = 35 >= 33). |

### Lab Scores (floor: every L >= 4, sum >= 21/25)

| Dimension | Score | Reason |
| --- | --- | --- |
| L1 Scenario-Based Design | 4/5 | Cohesive disposable-repo recovery scenario with isolated config, guarded cleanup, and tasks stating goals rather than copy-paste steps. |
| L2 Progressive Difficulty | 4/5 | Smooth progression from soft/mixed observation to hard-reset recovery, selective cherry-pick, three-version restore, merge revert, and transfer. |
| L3 Understanding Over Memorization | 5/5 | Predict-before-run checks across Tasks 1, 4, and 5, semantic state verification (`:file`, `main:deployment.yaml`, re-merge behavior), and a sharp multi-edit transfer problem. |
| L4 Hint & Feedback Quality | 4/5 | Hints teach approach without spoiling commands and every task explains why observed Git state follows from the underlying model. |
| L5 Transfer Potential | 4/5 | All five outcomes are practiced directly and the Transfer section tests reasoning on a novel combined staged/unstaged reset and rescue-branch scenario. |
| **Sum** | **21/25** | **Pass** (every L >= 4; 4+4+5+4+4 = 21 >= 21). |

## Baseline Finding Dispositions (F1–F11)

- **F1:** FIXED — Replaced broken/inconsistent reflog blocks with one labelled placeholder illustration (L96–102) and live reflog inspection in Task 2.
- **F2:** FIXED — Uses `<target>..<source>` with `--reverse` (L238, L447) and inspects `<merge>^1` / `<merge>^2` (L161–162, L294, L506–507).
- **F3:** FIXED — Accurate Git 2.56.1 semantics for `--hard` removals/overwrites, `git restore --source` deleted-file recovery, `gc.*` expiry keys/defaults, commit-object cherry-pick IDs + `-x`, and `v2.56.1` pinned references.
- **F4:** FIXED — All prescriptive recommendations carry visible `**Lesson advice.**` labels or sit under the `Lesson advice` column header; manual recommendations cite Git docs explicitly.
- **F5:** FIXED — Fabricated `# Output:` blocks with invented hashes removed; conceptual snippet explicitly labelled illustrative and real outputs verified in the exercise.
- **F6:** FIXED — Setup uses `mktemp -d`, `GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null LC_ALL=C`, `readonly` vars, and `git switch`; Task 2 creates and verifies `rescue/scaling`; Cleanup is guarded by `test -d "$practice_root/recovery/.git"`.
- **F7:** FIXED — Added executable Task 1 (`--soft`/`--mixed`), Task 4 (`restore` three versions), and Task 5 (merge revert + re-merge), covering all five outcomes.
- **F8:** FIXED — Replaced unrelated Atlassian SaaS outage with a labelled hypothetical `git reset --hard HEAD~3` scenario (L27).
- **F9:** FIXED — Cut the loading-dock repetition, duplicate `restore --staged` snippet, off-topic `kubectl` block, and ~150 lines of redundant Patterns/Decision prose; 3 of 5 `Did You Know?` bullets are now new (remaining 2-bullet recap noted as NIT #1).
- **F10:** FIXED — Removed the soft-reset spoiler, replaced the table-spoiled `restore --staged` prompt with a commit-after-restore prediction (L183), dropped the duplicate cherry-pick prompt, and kept quiz items distinct.
- **F11:** FIXED — Reworded Outcome 1, added `slug:`, removed `<span>` wrappers in Quiz, promoted `### Success Criteria` before `### Cleanup`, and aligned `## Sources` strictly with cited `v2.56.1` references.

## New Findings

No MATERIAL findings. All Git statements checked stay within the captured Git 2.56.1 manuals/sources, all operational advice sits under a visible `Lesson advice` label, all 10 exercise Bash blocks match their claimed outputs and proof checks, and Cleanup is safely guarded.

1. **NIT — Two `Did You Know?` items repeat facts already taught in the body (L278–279 vs L49, L127).**
   - Item 1 (L278) repeats `gc.reflogExpire` (90 days) and `gc.reflogExpireUnreachable` (30 days) already given at L127 (contrary to the repair record's note on F3 to give those defaults once), and item 2 (L279) repeats `ORIG_HEAD` already stated at L49.
   - **Fix:** Drop or replace items 1–2 with fresh Git 2.56.1 facts serving the outcomes (e.g., `git restore --source=HEAD --staged --worktree <path>` restoring both index and working tree in one step, or `git stash -u` when untracked files exist before a reset).

2. **NIT — Mixed reset prose omits newly added files becoming untracked (L75).**
   - L75 says *"the changes from the removed commit show as unstaged modifications."* A file newly added by the removed commit is removed from the index and shows as untracked (`??`), not modified (` M`), though `git add` stages both.
   - **Fix:** Append *"or, for files the removed commit added, as untracked files"* (consistent with Module 3 L110).

3. **NIT — Task 2 and Task 3 hints omit common-mistake diagnostics (L419, L440).**
   - Neither hint addresses what happens if a learner switches branches before using `HEAD@{1}` in Task 2 (shifting reflog indices) or cherry-picks `feature-scaling` before `feature-scaling~1` in Task 3 (failing because `hpa.yaml` does not yet exist on `main`).
   - **Fix:** Optionally add one diagnostic sentence to each hint or solution explanation.

## Guidance Editorial Record

All 20 `author_guidance` claims are sound, safe, well-scoped teaching advice for a `[MEDIUM]` Git Deep Dive lesson.

```json
{
  "approved_claim_ids": [
    "GDD4-009",
    "GDD4-020",
    "GDD4-027",
    "GDD4-034",
    "GDD4-046",
    "GDD4-052",
    "GDD4-054",
    "GDD4-055",
    "GDD4-061",
    "GDD4-062",
    "GDD4-063",
    "GDD4-064",
    "GDD4-065",
    "GDD4-066",
    "GDD4-067",
    "GDD4-070",
    "GDD4-071",
    "GDD4-072",
    "GDD4-074",
    "GDD4-097"
  ],
  "rejected": {}
}
```
