# Git Deep Dive 4 final editorial (#2278)

Independent whole-page editorials on the repaired lesson, with the guidance editorial record. Not a review of record and not a source verdict. The binding call is the first one below; it judged the final lesson bytes (SHA-256 `cae5c1d6b036367ce12dcf29f6ca94c2fdb875983be4906960d43540461d5862`). The pinned head sits on a side branch with the same page bytes as the pull request head, so the call did not spend the pull request's review-head budget (turn-kd-36 decision, 2026-12-08). The carried nit, `--no-edit` first appearing in the Task 5 solution, was not taken because the task text already asks for the default message. [Guidance record](2026-12-08-git-deep-dive-module-4-guidance-editorial.json)

## Final editorial

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-36-gdd4prep-ed5`, run nonce `25c2b8ee85474a7ea954fb5a721897d2` |
| Pinned head | `4b46ad2e491b97b6f834b06cf1fe9147775997ca` on `claude/turn-kd-36-gdd4prep-ed4` |
| Lesson SHA-256 | `cae5c1d6b036367ce12dcf29f6ca94c2fdb875983be4906960d43540461d5862` |
| Finished | 2026-12-08T08:06Z |
| Sealed reply SHA-256 | `2f501f9814cd3b566cf6ed33f54075da731a3947a9e330574a49fa45409371c7` |
| Outcome | `PASS`; D1-D8 5, 5, 4, 4, 5, 4, 4, 5 (36/40); L1-L5 4, 4, 5, 4, 4 (21/25); all 20 guidance claims approved |

The reply is verbatim except that 10 local checkout links were shortened to `[redacted]/`.

<details>
<summary>Verbatim reply of turn-kd-36-gdd4prep-ed5</summary>

VERDICT: PASS

Target verified: [module-4-undo-recovery.md]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md) (572 lines, SHA-256 `cae5c1d6b036367ce12dcf29f6ca94c2fdb875983be4906960d43540461d5862`; all 10 block hashes match [gdd-4-undo-recovery.json]([redacted]/scripts/labs/proofs/gdd-4-undo-recovery.json)). Checked against embedded Git 2.56.1 manuals/sources in [prerequisites-git-deep-dive-module-4-undo-recovery.json]([redacted]/docs/citation-seeds/prerequisites-git-deep-dive-module-4-undo-recovery.json), [quality-rubric.md]([redacted]/docs/quality-rubric.md), [review-contract.md]([redacted]/docs/review-contract.md), [module-quality.md]([redacted]/agents_extensions/claude/rules/module-quality.md), [2026-12-08-git-deep-dive-module-4-baseline-editorial.md]([redacted]/docs/content-upgrade/reviews/2026-12-08-git-deep-dive-module-4-baseline-editorial.md), [2026-12-08-git-deep-dive-module-4-source-repair.md]([redacted]/docs/content-upgrade/reviews/2026-12-08-git-deep-dive-module-4-source-repair.md), and [module-3-interactive-rebasing.md]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-3-interactive-rebasing.md). Note: `.claude/rules/module-quality.md` is absent in this worktree; checked its source at `agents_extensions/claude/rules/module-quality.md`.

**Targeted line confirmation (Git 2.56.1 accuracy & teaching soundness):**
- **L75 (mixed reset):** Accurate (`git-reset.adoc`, `git-status.adoc`, `git-add.adoc`) and sound to teach; correctly distinguishes modified vs. added files and notes that `git status` omits ignored untracked files unless forced with `git add --force`.
- **L88 (hard-reset advice) & L288 (Common Mistakes row 1):** Accurate (`git-status.adoc`, `git-stash.adoc`) and sound to teach; resolves the prior editorial's material defect by explicitly stating that `--include-untracked` skips ignored files and naming `git stash --all` (or copying outside the working tree on L88) for a valuable ignored file.
- **L279 (Did You Know item 2):** Accurate (`git-stash.adoc`: `-u`/`--include-untracked` stashes and cleans untracked files; `-a`/`--all` includes ignored files) and sound to teach.
- **L292 (Common Mistakes row 5):** Accurate (`git-commit.adoc`, `git-push.adoc`) and sound to teach; correctly instructs committing before pushing because `git push` sends commits, not uncommitted or untracked files.
- Also confirmed against Git 2.56.1 `builtin/checkout.c` (L1968–1973) that `git restore --staged --worktree <path>` (L278) defaults `--source` to `HEAD`, all 20 guidance claims sit under visible `Lesson advice` labels, all 10 lab blocks produce the described outputs, and Cleanup (L551–554) safely guards on `$practice_root/recovery/.git` after returning to `$practice_parent`.

## Score Tables

### Module Scores (floor: every D >= 4, sum >= 33/40)

| Dimension | Score | Reason |
| --- | --- | --- |
| D1 Learning Outcomes | 5/5 | Five measurable Level 3–4 action-verb outcomes (L19–23), each directly taught, practiced, and assessed with no overstatement. |
| D2 Scaffolding & Structure | 5/5 | Tight progression from three-tree model (`reset`) through `reflog`, `revert`, `restore`, and `cherry-pick` to Decision Framework, bridging cleanly from Module 3. |
| D3 Active Learning | 4/5 | Five non-spoiled in-body prediction prompts, seven scenario quiz questions, five executable lab tasks with predictions, and a transfer reasoning check. |
| D4 Real-World Connection | 4/5 | Cohesive K8s manifest framing, realistic accidental-reset opening, clear local-vs-shared collaboration boundaries, and labelled operational advice. |
| D5 Assessment Alignment | 5/5 | Every stated outcome maps 1-to-1 to teaching, an executable task (Tasks 1–5), and explanatory quiz items explaining why, not just what. |
| D6 Cognitive Load | 4/5 | Concise 572-line layout with bloat cut, two integrated Mermaid diagrams, the three-state `statefulset.yaml` table, and an aligned ASCII decision tree. |
| D7 Engagement & Motivation | 4/5 | Clear, respectful, well-paced prose with high signal-to-noise and accurate, restrained examples. |
| D8 Practitioner Depth (`[MEDIUM]`) | 5/5 | Exact Git 2.56.1 semantics (ignored-file edges, `gc.*` defaults, merge-revert reintroduction, `restore -SW`, `cherry-pick -x`), explicit tradeoffs, decision tree, and common mistakes. |
| **Sum** | **36/40** | **Pass** (every D >= 4, sum >= 33). |

### Lab Scores (floor: every L >= 4, sum >= 21/25)

| Dimension | Score | Reason |
| --- | --- | --- |
| L1 Scenario-Based Design | 4/5 | Cohesive recovery workflow in an isolated `mktemp -d` repo with guarded Cleanup; Tasks 2, 3, and 5 pose goals before solutions. |
| L2 Progressive Difficulty | 4/5 | Smooth progression from single-commit soft/mixed resets to hard-reset reflog rescue, selective cherry-pick, three-state restore, and merge revert. |
| L3 Understanding Over Memorization | 5/5 | Requires predicting short-status columns, verifying reflog subjects via a rescue branch, inspecting merge parents, and explaining why re-merging adds nothing. |
| L4 Hint & Feedback Quality | 4/5 | Non-spoiling hints on open tasks (Tasks 2–3), explanatory solution feedback across all five tasks, and explicit expected-state checks. |
| L5 Transfer Potential | 4/5 | Dedicated Transfer prompt (L527–536) tests applying mixed-reset index/working-tree behavior and rescue-branch choice to a new multi-edit situation. |
| **Sum** | **21/25** | **Pass** (every L >= 4, sum >= 21). |

## Baseline Finding Dispositions (F1–F11)

- **F1:** FIXED — Replaced broken/inconsistent reflog snippets with one labelled illustrative reflog with `<id-1>`–`<id-4>` placeholders (L96–102); real reflog output is verified in Task 2.
- **F2:** FIXED — Uses `git log --oneline --reverse <target>..<source>` (L238, L447) and inspects `<merge>^1` and `<merge>^2` (L161–162, L294, L506–507).
- **F3:** FIXED — Pinned all Git references to `v2.56.1`, stated exact `--hard` deletion/overwrite rules (L55, L86), taught deleted-file recovery with `git restore --source` (L198), documented `gc.*` expiry defaults once (L127), explained cherry-pick IDs via commit objects (L207), and added `-x` (L282) and `restore --staged --worktree` (L278).
- **F4:** FIXED — All 20 author recommendations sit under visible `**Lesson advice.**` markers or the `Lesson advice` column header, separated from upstream Git manual facts.
- **F5:** FIXED — Cut simulated outputs with invented hashes; all conceptual blocks are marked illustrative (L31, L60–233), and executed outputs are proven by the lab proof.
- **F6:** FIXED — Setup uses `mktemp -d`, `GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null LC_ALL=C`, `readonly`, and `git switch` (L356–378); Task 2 creates and checks `rescue/scaling` before resetting (L425–432); guarded Cleanup added (L550–555).
- **F7:** FIXED — All five outcomes now have executable practice across Tasks 1–5 (`--soft`/`--mixed`, `--hard` + reflog rescue, chronological cherry-pick, three-state `git restore`, and merge revert + re-merge).
- **F8:** FIXED — Replaced the unrelated SaaS outage with a labelled `**Hypothetical scenario.**` grounded in an accidental `git reset --hard HEAD~3` (L27).
- **F9:** FIXED — Cut the 3x three-tree repetition, loading-dock analogy, duplicate `restore --staged`, off-topic `kubectl`, ~150-line Patterns/Anti-Patterns duplication, and repeated Did You Know bullets without losing any outcome.
- **F10:** FIXED — Rewrote the soft-reset and restore prediction prompts so neither is spoiled above (L66–73, L183–190) and removed the duplicate cherry-pick prompt.
- **F11:** FIXED — Reworded Outcome 1 (L19), added `slug:` (L3), removed `<span>` wrappers (L299–341), placed `### Success Criteria` before `### Cleanup` (L538–555), and restricted `## Sources` to cited, pinned references (L557–568).

## New Findings

1. **NIT (optional, previously deferred):** [module-4-undo-recovery.md]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L516) uses `git revert --no-edit -m 1 HEAD` in the Task 5 solution without introducing `--no-edit` in Section 3 (L144) or the Task 5 prompt (L510). Fix (optional): add a brief note in L144 or L510 that `--no-edit` accepts the default message without opening an editor.

## Guidance Editorial Record

```json
{"approved_claim_ids": ["GDD4-009", "GDD4-020", "GDD4-027", "GDD4-034", "GDD4-046", "GDD4-052", "GDD4-054", "GDD4-055", "GDD4-061", "GDD4-062", "GDD4-063", "GDD4-064", "GDD4-065", "GDD4-066", "GDD4-067", "GDD4-070", "GDD4-071", "GDD4-072", "GDD4-074", "GDD4-097"], "rejected": {}}
```

</details>

## Earlier call: turn-kd-36-gdd4prep-ed4

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-36-gdd4prep-ed4`, run nonce `081a7488e8164bcb91861781fbe0a092` |
| Pinned head | `50f30e7edf68a8683d056384961ba4a077a05d11` on `claude/turn-kd-36-gdd4prep-ed4` |
| Lesson SHA-256 | `85c87fcb8f62d9fb9bef58102df5f910bbc0b1ceedc2492c9c82ec66eb4913b1` |
| Finished | 2026-12-08T07:55:43Z |
| Sealed reply SHA-256 | `11400215b741a18830c7e94714ef3bbecbd4580000d6bd5ca21bb5d671aed32a` |
| Outcome | `NEEDS_CHANGES`; D 35/40, L 21/25; one material finding (lines 88 and 288: `--include-untracked` skips ignored files), fixed before the final call |

The reply is verbatim except that 33 local checkout links were shortened to `[redacted]/`.

<details>
<summary>Verbatim reply of turn-kd-36-gdd4prep-ed4</summary>

VERDICT: NEEDS_CHANGES

Target verified: [module-4-undo-recovery.md]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md) at HEAD `50f30e7edf68a8683d056384961ba4a077a05d11` (572 lines, SHA-256 `85c87fcb8f62d9fb9bef58102df5f910bbc0b1ceedc2492c9c82ec66eb4913b1`), checked against embedded Git 2.56.1 manuals in [prerequisites-git-deep-dive-module-4-undo-recovery.json]([redacted]/docs/citation-seeds/prerequisites-git-deep-dive-module-4-undo-recovery.json), [gdd-4-undo-recovery.json]([redacted]/scripts/labs/proofs/gdd-4-undo-recovery.json), [2026-12-08-git-deep-dive-module-4-source-repair.md]([redacted]/docs/content-upgrade/reviews/2026-12-08-git-deep-dive-module-4-source-repair.md), [2026-12-08-git-deep-dive-module-4-baseline-editorial.md]([redacted]/docs/content-upgrade/reviews/2026-12-08-git-deep-dive-module-4-baseline-editorial.md), [quality-rubric.md]([redacted]/docs/quality-rubric.md), [review-contract.md]([redacted]/docs/review-contract.md), [module-quality.md]([redacted]/agents_extensions/claude/rules/module-quality.md), and [module-3-interactive-rebasing.md]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-3-interactive-rebasing.md).

All rubric floors pass (D 35/40, L 21/25), all baseline findings F1–F11 are fixed, all advice carries a visible `Lesson advice` label, and the exercise commands, expected outputs, and guarded Cleanup are sound. Lines 75 and 279 are accurate for Git 2.56.1 and sound to teach; however, the recent class-census edit introduced one **MATERIAL** safety defect at lines 88 and 288 (rejecting `GDD4-020` and `GDD4-061`).

## Score Tables

### Module Scores (floor: every D >= 4, sum >= 33/40)

| Dimension | Score | Reason |
| --- | --- | --- |
| D1 Learning Outcomes | 5/5 | Five measurable Level 3–4 outcomes with action verbs and explicit decision criteria, each delivered across body, quiz, and lab. |
| D2 Scaffolding & Structure | 4/5 | Coherent progression from the three-tree model through all five commands into the Decision Framework and lab, building cleanly on Module 3. |
| D3 Active Learning | 4/5 | Four spoiler-free in-body predictions, seven scenario quiz items, five lab tasks with predictions, and a transfer reasoning check. |
| D4 Real-World Connection | 4/5 | Concrete collaboration, merge-revert, and recovery consequences with clear separation between upstream Git behavior and labelled `Lesson advice`. |
| D5 Assessment Alignment | 5/5 | Full constructive alignment across all five outcomes in sections, quiz (Q1–Q7), and executable tasks (Tasks 1–5) with explanatory feedback. |
| D6 Cognitive Load | 5/5 | Concise 572-line layout with tight chunking, integrated Mermaid/ASCII/table visuals, zero bloat, and worked examples before practice. |
| D7 Engagement & Motivation | 4/5 | Crisp, authoritative, respectful prose with high signal-to-noise ratio and restrained, accurate examples. |
| D8 Practitioner Depth (`[MEDIUM]`) | 4/5 | Strong practitioner mechanics (`gc.*` defaults, faulty-merge reintroduction, `restore --staged --worktree`, `cherry-pick -x`, `--cherry-mark`), marred by the ignored-file stash gap on L88/L288. |
| **Sum** | **35/40** | **Meets rubric floors** (5+4+4+4+5+5+4+4 = 35; every D >= 4). |

### Lab Scores (floor: every L >= 4, sum >= 21/25)

| Dimension | Score | Reason |
| --- | --- | --- |
| L1 Scenario-Based Design | 4/5 | Realistic isolated disposable-repo workflow (`mktemp -d`, clean Git env, guarded Cleanup) covering all five outcomes. |
| L2 Progressive Difficulty | 4/5 | Smooth ramp from guided reset observation (Task 1) to reflog rescue, selective cherry-pick, three-tree restore, merge revert, and transfer. |
| L3 Understanding Over Memorization | 5/5 | Requires before-you-run predictions (Tasks 1, 4, 5), reflog subject verification (Task 2), selective tree checks (Task 3), and multi-state transfer reasoning. |
| L4 Hint & Feedback Quality | 4/5 | Concise hints guide approach without giving away commands, and solutions explain why each Git state and output occurs. |
| L5 Transfer Potential | 4/5 | Transfer combines a mixed reset with both staged and working edits to one file plus a rescue-branch decision, with clear reasoning feedback. |
| **Sum** | **21/25** | **Meets rubric floors** (4+4+5+4+4 = 21; every L >= 4). |

## Baseline Finding Dispositions (F1–F11)

- F1: FIXED — Replaced with one placeholder reflog explicitly labelled illustrative ([L96–L104]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L96-L104)); real reflog output is verified in Task 2.
- F2: FIXED — Cherry-pick range now uses `<target>..<source>` with `--reverse` ([L238]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L238), [L447]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L447)) and merge-parent inspection checks `<merge>^1` and `<merge>^2` ([L161–L162]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L161-L162), [L506–L507]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L506-L507)).
- F3: FIXED — Reset modes, deleted-file `git restore --source`, `gc.*` expiry defaults, cherry-pick commit identity and `-x`, and `v2.56.1` pins are accurately stated ([L51–L55]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L51-L55), [L127]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L127), [L198–L207]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L198-L207), [L278–L282]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L278-L282)).
- F4: FIXED — Every prescriptive author recommendation now appears under `**Lesson advice.**` or the `Lesson advice` column ([L286–L294]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L286-L294)).
- F5: FIXED — Simulated command outputs with invented hashes were cut; conceptual blocks are labelled illustrative and exercise outputs are checked by [gdd-4-undo-recovery.json]([redacted]/scripts/labs/proofs/gdd-4-undo-recovery.json).
- F6: FIXED — Setup uses `mktemp -d`, isolated Git config, and `git switch` ([L355–L379]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L355-L379)); Task 2 creates and verifies `rescue/scaling` before resetting ([L424–L430]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L424-L430)); guarded `### Cleanup` added ([L546–L555]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L546-L555)).
- F7: FIXED — Executable practice now covers all five outcomes via Tasks 1–5 ([L383–L525]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L383-L525)).
- F8: FIXED — Off-topic SaaS outage replaced with a labelled hypothetical `git reset --hard HEAD~3` scenario ([L27]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L27)).
- F9: FIXED — Cut redundant analogies, duplicated snippets, `kubectl apply --dry-run`, bloated Patterns prose, and repeated Did You Know items (648 → 572 lines) with zero outcome loss.
- F10: FIXED — Removed in-body prediction spoilers and replaced duplicate prompts ([L66–L73]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L66-L73), [L183–L190]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L183-L190)).
- F11: FIXED — Outcome 1 reworded, `slug:` added, `<span>` wrappers removed, `### Success Criteria` placed before `### Cleanup`, and `## Sources` aligned to cited `v2.56.1` references.

## Focus Check on Lines 75, 88, 279, and 288

- **[L75]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L75):** Accurate for Git 2.56.1 (`git-reset.adoc`, `git-status.adoc`, `git-add.adoc`) and sound to teach.
- **[L279]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L279):** Accurate for Git 2.56.1 (`git-stash.adoc` L168–L180: `-u`/`--include-untracked` stashes and cleans untracked files; `-a`/`--all` stashes and cleans ignored and untracked files) and sound to teach.
- **[L88]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L88) and [L288]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L288):** Unsafe as written — see Finding 1 below.

## New Findings

1. **MATERIAL — Destructive-command safety gap: L88 and L288 pair `git status --ignored` directly with `git stash --include-untracked`, which does not save ignored files ([L88]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L88), [L288]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md#L288)).**
   - **Problem:** Line 88 tells learners to run `git status --ignored` because plain `git status` hides ignored files, then immediately advises: *"Keep anything valuable with `git stash --include-untracked`, which also saves untracked files, or commit it on a branch."* Line 288 repeats this pairing: *"Inspect `git status`, `git status --ignored` and `git diff` first, and keep anything you need with `git stash --include-untracked` or a commit."* In Git 2.56.1 (`git-stash.adoc` L168–L180), `git stash --include-untracked` skips ignored files (as L279 itself notes, ignored files require `--all`), and normal staging/committing also skips ignored files unless `git add --force` is used. Because L75 just grouped ignored files under untracked files, a learner who finds a valuable ignored file with `git status --ignored` and follows L88/L288 verbatim will run `git stash --include-untracked`, receive no warning that the ignored file was left behind, and risk having `git reset --hard <target>` overwrite and permanently destroy that file if `<target>` contains that path.
   - **Fix:** Explicitly state in both L88 and L288 that `--include-untracked` skips ignored files, and tell learners how to protect valuable ignored files before a hard reset — for example, at L88: *"Keep valuable tracked and non-ignored untracked work with `git stash --include-untracked` or by committing it on a branch; `--include-untracked` skips ignored files, so save any valuable ignored file with `git stash --all` or copy it outside the working tree first."* Mirror the same qualification in L288 (and update the premises of `GDD4-020` and `GDD4-061` accordingly).

## Guidance Editorial Record

```json
{
  "approved_claim_ids": [
    "GDD4-009",
    "GDD4-027",
    "GDD4-034",
    "GDD4-046",
    "GDD4-052",
    "GDD4-054",
    "GDD4-055",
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
  "rejected": {
    "GDD4-020": "Pairs `git status --ignored` directly with saving 'anything valuable' using `git stash --include-untracked` or a commit without warning that `--include-untracked` skips ignored files (and `git add` skips them without `--force`), creating a data-loss trap before `git reset --hard`; specify `--all` or copying valuable ignored files outside the working tree.",
    "GDD4-061": "Same safety defect as GDD4-020: pairs `git status --ignored` directly with keeping 'anything you need' via `git stash --include-untracked` or a commit, even though `--include-untracked` leaves ignored files unstashed where `git reset --hard` can overwrite them."
  }
}
```

</details>

## Earlier call: turn-kd-36-gdd4prep-ed3

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-36-gdd4prep-ed3`, run nonce `2f33665b489b40b68229d971fd88ffd9` |
| Pinned head | `46bacf4d84396af23d50e3c87cae9edaf4e9bc88` on `claude/turn-kd-36-gdd4prep` |
| Lesson SHA-256 | `4221ebe79af545a2e79686557d4569b0f6b956c16cb0c927e66b35bf448de39c` |
| Finished | 2026-12-08T07:33:13Z |
| Sealed reply SHA-256 | `35a2fc7c22435e3a804713f88cabba98d4b49fb2c85cca0b4074dee0ae713595` |
| Outcome | `PASS`; D 36/40, L 21/25; superseded because the review of record then changed line 75 |

The reply is verbatim except that 27 local checkout links were shortened to `[redacted]/`.

<details>
<summary>Verbatim reply of turn-kd-36-gdd4prep-ed3</summary>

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

</details>

## Earlier call: turn-kd-36-gdd4prep-ed2

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-36-gdd4prep-ed2`, run nonce `16cd0d2e613c474da3e35319096b0a72` |
| Pinned head | `6e7f313d4cfe5f0c0e4124e054a98983a063b7f3` on `claude/turn-kd-36-gdd4prep` |
| Lesson SHA-256 | `4531989c07fa7aea4cbe36d1fe5321aef36c35ee79da5617a67be725f8f5a264` |
| Finished | 2026-12-08T07:18:54Z |
| Sealed reply SHA-256 | `f4ae075238bb66423e38ff0844e955baf28c363c89c24d24862cc0d14660d03b` |
| Outcome | `PASS`; D 35/40, L 21/25; nits 1 and 2 fixed before reseeding |

The reply is verbatim except that 9 local checkout links were shortened to `[redacted]/`.

<details>
<summary>Verbatim reply of turn-kd-36-gdd4prep-ed2</summary>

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

</details>
