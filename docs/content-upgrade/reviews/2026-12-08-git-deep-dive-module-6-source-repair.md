# Git Deep Dive 6 source-round preparation (#2278)

## Baseline and scope

The 903-line English lesson at main `abae4b5db221f12c995d00c73e50c3db531e5e8c` has Git blob `c75f80bbb5b3d1ebbfe961b7d12fc055c6dc5f44` and SHA-256 `dd7b2bcb6961301069c74e952040500d929c5143a9a804def82b29daf1d3b361`. The canonical seed path is absent at that commit. GPT-6.2 Sol (OpenAI, Codex) is the author of this preparation. [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

The lesson follows Module 5, Worktrees and Stashing. Learners can read a commit log, inspect a patch and switch branches. Retain the five outcomes covering bisection, line attribution, choice of search, filtered audit trails and a reproducible investigation record. The lab works with Bash and Git in a disposable repository. The task ends at preparation for the first source round.

## Author omission census

| Surface | Audit |
| --- | --- |
| Frontmatter, banner and navigation | Bind title, order, description, route, time, prerequisites and revision flag to page-specific evidence. Link to the next lesson by title and route. |
| Mechanisms, examples and comparisons | Check the pinned Git manuals and source for behavior, command scope, output fields, status semantics and date handling. |
| Advice and assessment | Label advice in the page, seed it by claim ID and validate each material premise against its candidate. Check explanatory answers as well as examples and tables. |
| Exercise | Inventory each command and distinguish fixture instructions, upstream behavior and actual observations. Run the required path in an isolated repository. |
| Links and code literals | Capture each external destination, bind internal routes to exact files and run the main builder's packet check. |

## Baseline lab decision

The shared lab inventory found seven fenced blocks under Hands-On Exercise, six Bash blocks and one explanatory output block. Lab execution applies. A local replay of the setup, tip inspection and reference bisection in Bash with Git 2.53.0 exited zero. The reference preflight passed, the inspected patch changed the port declaration from 80 to 8080, the reported boundary matched the port line's attribution, and the original branch and tip checks passed. The two recovery blocks describe a separate active bisection and cannot follow the reference reset in a single linear run. The baseline left disposable files behind and printed its STOP trap even after success.

## Independent baseline editorial

Gemini 4 Neon High (Google, native AGY, high effort) returned `NEEDS_CHANGES` at checkpoint `fb58c44c9c4a98186db59e3bbc1aa65f2b37dca0`, with the main lesson bytes above. Task `turn-kd-36-gdd6prep-ed1`, nonce `916e7637ac2441f5b73db799809e4758`, reached `done` on 2026-12-08 at 10:43:52 UTC. Teaching scored 26/40 (D1–D8: 3, 3, 3, 4, 3, 3, 4, 3). The lab scored 18/25 (L1–L5: 4, 3, 4, 3, 4). The evidence archive retains the verbatim reply with sealed SHA-256 `7ed8bf74e7515b419c1112aa2920e0636f166656daa4dee6a48ee398f34a4a72`.

## Findings and cuts

| Finding and baseline lines | Repair and effect on outcomes |
| --- | --- |
| F1. Audit history and dates, L441–498, L592–595 | Keep author, path, date and patch queries. Teach history simplification, explicit release refs, first-parent integration diffs, committer-date bounds and both displayed dates. Replace simulated log output and truncated short dates with the worked integration example and a fixture audit. Task 5 and the transfer challenge now exercise the audit outcome. |
| F2. Unsafe classifiers, L135–243 | Replace the dry-run and integration-test templates, made-up output and production-process advice with the status contract, a local grep classifier and tests of both anchors and the error case. Preserve executable and signal statuses, explain an abort versus a skipped input, and keep the script under a disposable root outside the test checkout. Keep the outcome about repeatable bisection. |
| F3. Last tested checkout and replay, L37–134, L180–211, L800–827 | Keep the bisection diagram and make the good parent and bad candidate explicit. Teach reading the candidate, diagnosing skips and replaying corrected marks in the main narrative. Remove the separate executable recovery blocks that required an active session after the example had reset it. Task 3 retains the search log and tests the reported candidate and parent. |
| F4. Duplicated cards and gaps in practice, L90–99, L310–319, L369–378, L419–428, L499–564, L798–855 | Remove post-reveal directions, repeated cards and the duplicate patterns table and decision tree. Keep the decision table, three distinct in-body predictions and concise error recovery. Give each lab task a decision, two hints and a closed reference. The exercise adds actual search, advanced attribution and audit tasks. Transfer combines missing-input triage, a formatter and an integration-window merge. |
| F5. Search scope, L325–440, L572–575, L587–590, L597–600 | Keep count-versus-line matching, fixed strings, multi-pattern file matching and branch snapshots. Teach the merge and ref limits, directory scope and grep statuses. Replace the unbounded expansion of every commit with named trees. Remove the credential lifecycle and cluster-readiness detours. The search comparison outcome gains an exercised difference between unchanged counts and changed lines. |
| F6. Blame scope, L244–324, L577–580, L829–837 | Keep the range and whitespace examples, add same-file and cross-file thresholds and explain boundary markers and file-setting failures. Replace invented attribution output with a real copied and reformatted line. The author probe found that an empty `--ignore-revs-file` argument still fails if an earlier configured file is absent. The repair describes that order. Task 4 checks the formatter, copy and origin separately. |
| F7. Evidence persistence and cleanup, L602–715, L742–794, L856–871 | Replace the randomized 50-commit setup with seven neutral-subject fixture commits. Keep the local port text assertion. The fixture puts the classifier and reports outside the repository but inside one disposable directory. Task 5 saves the branch, anchors, boundary, classification statuses and blame line in addition to the bisect and audit logs. Cleanup removes only that directory after inspection. |
| Source, metadata and framing, L1–36, L873–903 | Keep the title, order, route, complexity, duration, description and prerequisites. Replace the long hypothetical outage with a release-check scenario and keep the distinction between text evidence and deployment records. Drop current-cluster claims, the Kubernetes validation detours and their links. Pin the Git references to the release tag. The next-module link uses the destination's title and route. |

The cuts remove duplicate scaffolding, simulated command output, the cluster-validation alternatives, exhaustive snapshot expansion and an unsafe active-bisect copy path. The five outcomes remain. Sections 1–2 and Task 3 cover boundary diagnosis. Section 3 and Task 4 cover line attribution. Sections 4–6 and Tasks 1 and 5 compare search strategies. Section 6 and Task 5 produce the audit trail. The third and fifth lab tasks and the transfer check require a reproducible investigation record.

## Final lesson metadata and fixture

The English title is “Module 6: The Digital Detective — Troubleshooting and Search”. Its sidebar order is 6 and its explicit slug is `prerequisites/git-deep-dive/module-6-troubleshooting`, the original file-derived route. The description is “Use Git search, blame, and bisection to investigate configuration changes and test a historical regression.” The revision marker is `revision_pending: false`. The complexity is `[MEDIUM]` because the work combines staged guidance with separate revision, attribution, snapshot and date queries. The 90–120 minute planning estimate allows time for reading, independent attempts before opening the lab references, and a concise audit entry. The estimate comes from the course plan, without a learner timing study. Module 5 is the preceding lesson.

The exercise uses Bash, Git and shell utilities. It creates a fresh `main` branch, records the author as `Lab Learner`, and tags the baseline `v1.0`. In order, the fixture adds a copy of the timeout setting, adds a legacy note, changes the port declaration from 80 to 8080, removes the legacy note, indents the copied setting, and adds a rollout note. The indentation commit's committer timestamp precedes its parent's timestamp. The experiment classifies the exact port declaration as text. It uses no cluster operations.

The hosted Git reference is 2.56.1, the release reported by the prior main-push lab job. [Hosted reference job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47989786320/job/147218977880)

## Lab and source-round boundary

Lab execution applies. The final inventory has eight blocks, seven required and one skipped interactive shell startup. The proof checks 52 learner statements, 43 state assertions and three cleanup preconditions. It checks the snapshots, the two distinct pickaxe results, positive and negative classifier cases, the first bad commit and its parent, branch and tip restoration, three different attribution outcomes, the audit entry and disposal of the practice root. The PR records the hosted workflow result. The next round can use observations from the main-push lab run.

The first cross-family review found one blocking terminal cleanup behavior (`GDD6-CLEANUP-TTY`). With the review head's Cleanup in a pseudo-terminal, GNU `rm` prompted 22 times about write-protected Git objects and left the directory behind (exit 1). The repaired block makes the guarded disposable tree writable before removing it. An interactive replay of the required blocks exited zero, emitted zero prompts and left no practice root. The Cleanup block is the lesson's only tree-removal command.

The review also identified one report-quality issue (`GDD6-RECORD-HARDCODED`). All five classroom checks now save the observed statuses and stop the reference on a mismatch. The report writes those captured results. The lab proof checks the good, bad, missing-file and boundary status fields in the saved file.

## First candidate editorial and repair

Gemini 4 Neon High (Google, native AGY, high effort) returned `NEEDS_CHANGES` for `cfdc98804728776c08d789ce8035991daaa0c1f3`. Task `turn-kd-36-gdd6prep-ed2`, nonce `9aa92180d8e540c9934cd2fcf872a095`, reached `done` on 2026-12-08 at 11:06:32 UTC. Teaching scored 31/40 (D1–D8: 4, 4, 3, 5, 3, 4, 4, 4). The lab scored 21/25 (L1–L5: 4, 5, 4, 4, 4). The reply approved 34 of 35 guidance rows. Its verbatim SHA-256 is `325c4d266dcc87f08a868034fb14262beca8cc6ba2ffaed80dfd7db46c75dfab`.

| Finding | Disposition |
| --- | --- |
| `ED-F1`. Equivalent quiz and prediction cases | Keep the three in-body predictions and specify that the copied line was present when its file was created. Replace the first four quiz questions with missing input versus interrupt, merge-only pickaxe, whole-file rename and cached-input preflight cases. Each requires a different decision from the in-body predictions. |
| `ED-F2`. Missing boundary confidence and attribution distinctions in transfer | Give the transfer case adjacent good, skipped and bad revisions on a linear segment. The answer names both possible boundaries, distinguishes whitespace from a known formatter commit that changes text, and checks the formatter patch before trusting attribution. |
| `ED-F3`. Whole-file rename assessment gap | Quiz question 3 asks the learner to trace unchanged contents across a rename and choose the single-path history query. The original outcome remains. |

The repair also defines `%H`, supplies both date placeholders in the decision table and removes the duplicate replay fact. The final editorial reviews the repaired text, exercise and guidance IDs.

The canonical seed covers exact quotes from the lesson. Labelled advice has stable claim IDs and premises from independent candidate sources. The lab-proof specification is excluded from candidate sources. The line census covers frontmatter, banners, lesson text, quiz answers, commands, source links and navigation. The evidence archive retains the proposal, captures, scratch packet and prepared batch plan. The first source batch checks the full-page omission census. Each batch contains at most twelve claims.
