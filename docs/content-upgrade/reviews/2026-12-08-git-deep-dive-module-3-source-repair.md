# Git Deep Dive 3 source-round preparation (#2278)

## Baseline and scope

The 597-line English lesson at `a7ef14adbfb20bba11800013c888707134345ade` has Git blob `e0fe855fcef1adb85137328a0d9a922ff058e51b` and SHA-256 `e9c6747d02312f6be3ee5630439a3826b4c8cfd15d0db8e3e71adaa7310f48ed`. The 2026-12-08 UTC inventory found one required Bash block with 18 shell statements, all in setup. The exercise asks learners to perform an interactive rebase and inspect its result, so the repair needs executable proof beyond setup. The prior execution used different page bytes. [Prior execution](2026-12-04-git-deep-dive-rebase-lab-execution.md) · [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

Learners arrive after Advanced Merging and should be able to read a branch graph and stage a resolution. The repair preserves five outcomes: compose reviewable history, resolve repeated conflicts, handle a sensitive value safely, choose among merge and rebase forms, and transplant a dependent branch after a squash merge. The Git-only exercise uses synthetic files and a disposable local repository. No cluster or real credential is needed.

## Author omission census

| Surface | Audit |
| --- | --- |
| Frontmatter, banner and navigation | Compare declared title, route, order, availability, tier, time and prerequisites against committed Git evidence. Bind each lesson link to its destination. |
| Teaching, diagrams, tables and CLI examples | Cover the selected range, rewritten commits, todo actions, conflicts, configuration and working-tree transitions. Distinguish hypothetical inputs from facts. |
| Advice, quiz and feedback | Cover each factual premise of labelled advice. Check explanatory answers, including collapsed feedback. |
| Lab setup, tasks and verification | Cover the practice environment, fixture, commands, synthetic expectations and cleanup. Use upstream references for semantics and hosted execution for the separate lab gate. |
| Source destinations | Capture every external destination and match every internal destination to a Git object. |

## Independent baseline editorial

Gemini 4 Neon High (Google, native AGY, high effort) returned `NEEDS_CHANGES` on checkpoint `662053a87413132286740078cf15933caf4e0815`, which retained the baseline page bytes. Task `turn-kd-35-gdd3prep-ed1b`, nonce `ff8f5df596d24076be865d192ed43923`, finished at 01:19:07 UTC on 2026-12-08. D1–D8 were 3, 3, 3, 4, 3, 3, 4, 3 (26/40). L1–L5 were 3, 2, 3, 3, 3 (14/25). The handoff contains the verbatim reply with SHA-256 `57f350b4a750c091b37c2baff745d2ee3d78395a900791bd1b898f50d1230c67`.

## Findings and cuts

| Finding | Disposition and learning impact |
| --- | --- |
| M1. Kubernetes version and author instructions at baseline lines 27, 83 and 387. | Remove runtime versions and the author instruction from learner prose. The Git-only work keeps application configuration examples without requiring a cluster. |
| M2. Conflict and transplant outcomes absent from the lab, prescribed sequence, false-positive content check and a competing solution. | Keep six synthetic draft commits. Ask for a plan before a closed scripted solution. Verify both patch boundaries, equal final trees and every surviving snapshot for the dummy value. Add two real conflict stops, a transplant after deleting the old branch name, and a split and autosquash transfer. The former intermediate three-commit solution is removed. |
| M3. Repeated and broken transplant explanation, unclear edit stops and conflict stages, version-sensitive controls and incomplete setup. | Keep one graph and name the three transplant arguments. Teach detached HEAD, untracked files after a mixed reset, checkout stage selection, conflict continuation, skip, abort and editing the remaining plan. Pin the settings to Git 2.56.1, add the two prior modules as prerequisites, and run a post-commit check with autosquash. Keep one scoped explanation of merge and root behavior. The repeated diagrams, merge comparisons and general history advice are consolidated into the new graph, tables and tasks. |
| M4. Shared-history rewrite and credential cleanup lacked clear safety boundaries. | Keep explicit team coordination and teach the explicit expected-tip lease. Defer implicit lease variants because the shown form pins a value independently of background fetch. Put revocation or rotation before repository cleanup. Explain retained refs, reflogs and shared cleanup through the host's procedure. Omit remote-push practice and the previous repeated incident advice. |
| M5. Two immediate reveals and an ambiguous commit-ID question. | Make the commit-ID question count the reworded commit. Keep a second closed prediction for squash and fixup. Move pause diagnosis into the two-stop task and quiz. Keep the coordination decision under closed feedback in the transfer exercise. |
| M6. Three quiz cases repeated worked examples, one supplied an undeclared branch, and one preserved a draft message. | Use different assessment decisions about grouped changes, untracked files and a deleted old base. The lab sets both reviewed subjects and checks both messages. The quiz checks a shared-history integration decision and exposure response separately. |
| O1–O5. Inconsistent diagrams and loop label, malformed manifest, overlap and next-link copy. | Align graph identities and remove the duplicate replay diagram. Use configuration fragments as Git data. Keep integration choices in one table. Use the exact next title and route. An interactive transplant is possible, but the exercise keeps relocation and polishing as distinct decisions. |

Remove the old release-history factoids and numeric reflog-expiry aside. Keep the releasable guidance about options, local reachability and recovery. No stated outcome is removed. The exercise now checks the previous outcome gaps for iterative replay and transplant. Programmatic history filtering and actual remote updates stay outside the runnable work.

## Metadata and lab decision

GPT-6.2 Sol (OpenAI, Codex) prepared the repair. The title is “Module 3: History as a Choice — Interactive Rebasing,” the slug is `prerequisites/git-deep-dive/module-3-interactive-rebasing`, the sidebar order is 3, and `revision_pending` is false. `[MEDIUM]` reflects the sequence, conflict and boundary decisions. The 90–120 minute planning estimate allows 35–45 minutes for reading, 10–15 for the quiz and 45–60 for hands-on practice and cleanup. The hub's title, time and summary still apply.

The course index lists the Git Internals prerequisite. The seed scanner refused the embedded snapshot of the whole Git Internals page, so the prerequisite links through the accepted index and cites that entry. This preserves the prerequisite and the scanner gate. The accepted pages remain outside the repair.

Lab execution applies. The baseline invocation of the shared harness completed 18 of 18 setup statements and skipped the three text fences that display illustrative instruction lists. It exercised no replay. The revised lab uses a disposable Git repository, Bash editor scripts, and commit and tree checks. Its reference release is Git 2.56.1, the release recorded by recent hosted lab job 147027499010. Configuration claims use the upstream documentation for that release. The proof binds the runnable path and verifies post-state. The pull request records the hosted run ID and the page and proof digests. [Hosted reference job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47933393590/job/147027499010)

## Source-round boundary

The canonical seed replaces the October seed. The author census includes metadata, prose, code, advice premises, exercises, assessment, disclosure labels and link destinations. Advice is identified separately from factual premises. Upstream captures and exact Git objects support the proposal. The proof specification supplies the separate lab check. The next round repeats the whole-page omission census in batch 1 and judges no more than 12 claims per batch.

| Surface | Author census |
| --- | --- |
| Lines 1–24 | Frontmatter, complexity, planned time and both prerequisite entries have Git candidates. The outcome list states learning intentions. |
| Lines 25–226 | The Git object model, diagrams, decisions, controls, configuration and quiz answers have pinned Git documentation or upstream host documentation. The hypothetical cases fix the inputs to those claims. |
| Lines 227–535 | The proposal covers setup, editor scripts, shell actions and expected results, hints, transfer, success criteria and cleanup. The expected results also have separate executable checks. |
| Lines 536–548 | The proposal binds each source URL and the exact next title and route. |

The census assigns 269 lines to claims and accounts for the other 279 as markup, labels, blank lines, instructions or questions. It leaves no uncovered author statements across 548 lines. The proposal contains 115 claims, including 27 advice entries. Its line census has SHA-256 `52632c7f6676867dd8ddf0417b4f79251d1836d9a9bece4a0c356b252ed24b8f`.

## Interactive cleanup correction

The first review of record (`turn-kd-35-gdd3prep-cf1`, head `766147cc8f936fbbb9320a73f39b49687b024f7e`) found that cleanup succeeded in the harness while an interactive terminal prompted on read-only Git objects. This was the only cleanup command in the lesson. The fix adds owner write permission inside the same guarded disposable directory before removal. A standalone terminal control with three read-only Git objects prompted three times and returned 1 before the fix. With the new cleanup it returned 0, printed zero prompts and left no practice directory. The proof and seed were rebound to the revised page.

## Local checks

The local shared harness completed 112 of 112 statements in 10 required blocks with Git 2.53.0. Page SHA-256 `c87addd040a5edd589086a5ce612f46b0391876fcd39c97ad8b1e0b7dbecfc74`. Proof SHA-256 `8c9ce3b32aaa65e14c037b43dcfc86bf6dcb128dc3142095ee9369e6affebb3c`. A separate control kept the two final commits but dropped both configuration changes. The harness rejected it at Task 1 because the second commit lacked `configmap.yaml`.

The module verifier returned T0 with all seven source links reachable. The structural suite passed eight tests. The selected lab and source-receipt tests passed 19. The site health and hosted verification results are recorded on the pull request.
