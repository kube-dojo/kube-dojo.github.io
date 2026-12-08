# Git Deep Dive 5 source-round preparation (#2278)

## Baseline and scope

The English lesson at main `3016878e0376bbd9a45f2e6f3086c1210f383573` has 672 lines, Git blob `2a52e5539d60b213ffcae3c94a4691a788e80cd1`, and SHA-256 `09ce2ec23eacd7ff5ebabad0ae7bd4cfbbc64161ea560d95ec28cd21441153be`. The branch base `0db996a1df29bfff9dabb706bbc6cc0ba1ad91b6` has the same lesson, old seed and receipt-builder bytes. The repair author is GPT-6.2 Sol (OpenAI, Codex). [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

The task preserves five outcomes. Learners use parallel Git checkouts, diagnose missing or moved worktrees, choose among stash, worktree and clone, recover staged and untracked changes, and verify unfinished edits after a simulated hotfix. The exercise works on local files in disposable repositories.

The title stays “Module 5: Multi-Tasking Mastery - Worktrees and Stashing” and the sidebar order stays 5. The prerequisite is Git Deep Dive 4, “Module 4: The Safety Net — Undo and Recovery.” The frontmatter keeps `revision_pending: false`, the banner stays `[MEDIUM]` and 80–110 minutes remains an unmeasured planning estimate for reading and local practice. The new next link uses the exact title of Module 6, “Module 6: The Digital Detective — Troubleshooting and Search.”

## Author omission census

| Surface | Audit |
| --- | --- |
| Frontmatter, banner and navigation | Bind the route, title, sidebar order, availability, tier, time and prerequisites to exact page or course evidence. Keep only the next lesson's title and route. |
| Mechanisms, examples and comparisons | Check shared Git state, checkout-local state, plain branch switching, clone boundaries, stash selection, staged and untracked files, conflict retention, and worktree lifecycle against the relevant Git release. |
| Advice and assessment | Give lesson advice a visible label and a claim ID. Check each premise against evidence outside the reviewed page. Review every closed answer, including quiz feedback. |
| Exercise setup, steps and expectations | Distinguish the authored fixture and learner instructions from upstream semantics and tool observations. Run every learner command and test the resulting state in a disposable repository. |
| Links and code literals | Capture each external destination, match internal destinations to Git objects and replay the candidate check with main's builder. |

## Baseline lab inventory

The shared lab inventory found nine required Bash blocks with 25 shell statements in the hands-on exercise. The exercise creates and removes a hotfix worktree. It inspects the stash list without saving or restoring a stash. The separate stash practice and prose-only moved-worktree challenge are outside the executable coverage of the original exercise inventory.

## Independent baseline editorial

Gemini 4 Neon High (Google, native AGY, high effort) reviewed the baseline page at checkpoint `6992c497adb9c78e1ddc02501045375b651e4be2`. Task `turn-kd-36-gdd5prep-ed1`, nonce `c8be8d8fe33f49a79a51e48bc6f8c058`, completed at 07:03:28 UTC on 2026-12-08. It returned `NEEDS_CHANGES`. It scored every D dimension 3 (24/40) and every L dimension 3 (15/25). The verbatim reply is retained with SHA-256 `574f394d0c231305dfe0f1e0d5de737f6297a3f49ce46f232a9484870ecd3dc8`.

## Findings and cuts

| Class and baseline members | Disposition and learning impact |
| --- | --- |
| M1, M2 and M9. Duplicate cards, answer exposure and hidden verification, L54–61, L105–112, L256–265, L333–340, L504–632 | Remove the four duplicate cards and the repeated post-solution prediction. Keep two distinct closed predictions. The lab gives each task a decision before its hint and solution, checks the hotfix and recovered branch outside the solution, and closes with a new runbook scenario and feedback. |
| M3. Unpractised worktree lifecycle, L267–292, L388–391, L504–562 and L625–632 | Teach lifecycle commands with a state-to-command table. The lab compares a moved checkout with a deleted one, checks the repaired path and lock reason, removes a clean linked checkout and prunes a stale registration. Preserve the refusal to remove dirty checkouts. Force overrides are outside the practice scope. |
| M4. Stash selection, staged restoration, ignored files and conflict recovery, L77–84, L105–140, L142–196 and L384 | Keep the distinction between tracked, untracked, ignored and staged state. Replace the single-entry practice with two stashes and actual selection of the older one. Check ignored-file behavior, restore staging, deliberately exercise the conflict, preserve the failed replay for inspection, and recover the newer stash in a clean linked checkout. |
| M5. Unguarded examples and unsourced output and version claims, L69–140, L238–292 and L419 | Use inline command references in the teaching and keep runnable shell fences in the disposable exercise. Remove fabricated example hashes, incidental history trivia and generic version-test claims. The release tag identifies the reference revision. The hosted lab supplies the runner's version and output. |
| M6. Repetitive Kubernetes stories, L30–32, L293–308, L436–500 and L660–663 | Retain the interruption and one runtime-resource decision. Replace Deployment YAML with the single image value learners need to inspect. Webhooks, CRDs, probes, resource requests, cluster setup and Kubernetes links were incidental to all five outcomes. |
| M7. Unsafe or incomplete teardown, L192–196 and L634 | The exercise uses a named temporary parent, aborts unsafe directory changes, restricts the recursive removal to its fixed fixture child, and restores the original directory before removing the empty parent. The proof checks the old root is gone. |
| M8. Unexplained per-worktree config and missing workflow design, L26, L331, L384 and L502–583 | Explain the config extension and clean linked-checkout recovery before learners need them. The transfer task asks for a runbook with a Git base, workspace checks and a port decision. It assesses the original interruption-design outcome directly. |
| Repeated diagram and assessments, L212–234 and L373–415 | Combine the architecture diagrams into one shared-versus-private diagram beside the administrative pointer explanation. The shorter quiz keeps the independent refs, portable checkout and clean recovery decisions. Lab checkpoints cover the removed quiz cases about untracked files, stash selection, base images and runtime boundaries. |
| Candidate gaps from the Module 2 round, including advice, metadata, versions, shell semantics, links and runtime observations | Bind metadata to the exact page and named course records. Label advice visibly and cite each technical premise with outside evidence. Cover Bash, Git and file utilities used in the exercise. Treat the fixture as authored input, with execution judged separately by the proof. Keep only the title and route in next-module copy. |
| Formal review F1. Inherited path selection before lab setup, first repair L144–166 | Bash could resolve the bare `cd project` through `CDPATH`. The author census checked each other directory transition and found it already used an absolute or dot-relative path. A second control showed that an inherited `GIT_DIR` could also redirect `git init`. Setup now clears Git's documented repository-local environment variables in the practice shell and enters `./project` explicitly. The control repository kept its commit, config, branch and clean files through the full replay. |

## Lab decision

Lab execution applies. The shared harness binds each Bash fence in the hands-on exercise to the exact page. The exercise uses Git and Bash in disposable repositories. The separate job gate uses the existing hosted Lab proofs on kind workflow.

The local run passed all 89 statements in 12 required blocks with no skips on Git 2.53.0 and Bash 5.3.9. The control supplied `CDPATH`, `GIT_DIR`, `GIT_WORK_TREE` and `GIT_INDEX_FILE` for a separate disposable repository. The proof checks the practice worktree and Git directory, the distinct branch snapshots, the worktree registration and lock, indexed and ignored state, the expected stash-pop failure, the recovered commit and cleanup. Page SHA-256 `62020ce9e02d92e7c536b79bd8fa132f9ba1018a057102f8fd61f8b95f489ff8`. Proof SHA-256 `9f36c428428ac9efa363ef04a140a182316599640687cc35e6edf6a0d55e13d5`.

## Final author coverage

| Page lines | Coverage |
| --- | --- |
| 1–28 | Frontmatter, banner, prerequisites, five outcome promises and the hypothetical incident. |
| 29–95 | Git state, the checkout diagram, lifecycle commands, stash flags, staged replay, both prediction reveals and interruption patterns. |
| 96–134 | The decision rows, worktree configuration, runtime boundary and all three quiz answers. |
| 135–215 | The authored fixture, repository environment and setup commands, and hotfix task, including both hints and the outside-solution inspection. |
| 216–332 | Move, lock and prune, both stash entries, restoration of the older staged change, the failed replay and separate recovery. All learner commands have upstream syntax and semantic candidates. The hosted lab owns the execution evidence. |
| 333–375 | The runbook prompt and feedback, success criteria, cleanup, Git release and reference links, and exact next-lesson route. |

The line ledger accounts for all 375 lines with zero uncovered material statements. The author proposal contains 99 claims, including 26 visibly labelled guidance rows. The independent source verifier checks semantic support and omissions in the separate source round.

## Independent final editorial

Gemini 4 Neon High (Google, native AGY, high effort) approved lesson revision `b72d8cc48f876d9d0ac139f77a7f0e42057d6406` in task `turn-kd-36-gdd5prep-ed3`. The sealed reply has SHA-256 `3537a9e0be20a96e38f064d438144551aa12df1a06da78c98c20353b4377b1e1`. It binds the 375-line page digest above and the reviewed seed SHA-256 `fdaf20d6b8b3cc92d779f28cc6b3318999ad700216a47df01ad5ea7c9fd07b98`. The seed now points to this updated record. The lesson bytes and guidance text are identical to the reviewed inputs.

The lesson scored 35/40 (D1–D8: 5, 4, 4, 4, 5, 4, 4, 5) and the lab scored 22/25 (L1–L5: 4, 5, 5, 4, 4). The reviewer verified all five outcome mappings and all five prediction and transfer clauses. No material findings remained. Two optional notes cover inconsistent bold punctuation in the advice labels and a more explicit outcome cue for the transfer prompt. Both are deferred.

The reviewer matched all 26 `author_guidance` entries to the page and seed by ID, line and text and approved every entry.

| Approved claims | Page lines | Guidance |
| --- | --- | --- |
| GDD5-G01, GDD5-G02 | 60, 74 | Diagnose missing worktrees before cleanup and inspect ignored files before saving them. |
| GDD5-G03, GDD5-G04, GDD5-G05 | 91, 93, 95 | Isolate the hotfix, inspect a stash before dropping it, and recover in a clean checkout. |
| GDD5-G06, GDD5-G07, GDD5-G08, GDD5-G09, GDD5-G10, GDD5-G11 | 99, 103, 104, 105, 106, 110 | Choose the workspace boundary and account for shared Git state and local ports. |
| GDD5-G12, GDD5-G13 | 124, 131 | Lock a portable worktree and recover a stash on its original base without disturbing unrelated staging. |
| GDD5-G14, GDD5-G15, GDD5-G16, GDD5-G17 | 139, 180, 187, 208 | Use a fresh Bash session, choose and check the hotfix base, and inspect any unexpected worktree state. |
| GDD5-G18, GDD5-G19 | 224, 255 | Distinguish a moved checkout from a stale record and inspect the planned prune. |
| GDD5-G20, GDD5-G21, GDD5-G22, GDD5-G23, GDD5-G24 | 268, 292, 300, 308, 325 | Diagnose stash selection, staging, conflicts and recovery with observable state. |
| GDD5-G25, GDD5-G26 | 341, 352 | Verify both checkouts in the transfer runbook and remove only the disposable practice fixture. |
