# Git Deep Dive 2 source-round preparation (#2278)

## Baseline and author

The 890-line lesson on main at `a7ef14adbfb20bba11800013c888707134345ade` had SHA-256 `5915334161660ef0281f02c363559d2391bbd6128694c4bc97386b3d49a9bace`. Diagnostic checkpoint `945b777499279395d67c309c5554332b9b1e8c2a` added only a baseline lab proof. Claude Opus 5.5 (Anthropic, Claude Code) prepared the repair as dispatch task `turn-kd-35-gdd2prep`; its commits carry `X-Agent: claude/turn-kd-35-gdd2prep`. Earlier page history has OpenAI and Anthropic authors. [Shared prerequisites card](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) · [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

The title, route `prerequisites/git-deep-dive/module-2-advanced-merging`, sidebar order 2, `[MEDIUM]` level and the 100–130 minute planning estimate are unchanged and match the accepted hub. The learner has finished Zero to Terminal, Cloud Native 101, Kubernetes Basics and Git Deep Dive Module 1. The behaviour descriptions follow Git 2.56.0, stated once in a dated version note. The hosted lab ran Git 2.56.1.

| Outcome | Teaching, practice and assessment |
| --- | --- |
| Diagnose a conflict from the merge base, each side's change and the index stages | Merge-base and criss-cross teaching, the worked diagnosis and stage table, Task 3 (merge base, `UU` codes, stages 1–3, `diff3` markers), quiz question 3 (delete/modify stages). |
| Choose and explain fast-forward, three-way and octopus merges | Fast-forward and three-way sections with closed predictions, Task 1 (fast-forward), the octopus prediction and Task 6 (both octopus failure states), decision table. |
| Resolve a multi-file conflict and validate schema and references | Hypothetical two-file Kustomize conflict, Task 4 (both files conflict; resolve, `git diff AUTO_MERGE`, `git diff --check`, kubeconform, reference comparison), Task 5 broken-reference control, transfer challenge. |
| Evaluate GitFlow, GitHub flow and trunk-based development | Peer sections with primary sources, Argo CD tracking, the worked decision, dated platform snapshot, quiz questions 1 and 5. |
| Audit a completed merge and explain version effects on strategy names | Combined, separate and remerge diff teaching, Task 5 (all three views), quiz question 4, the `recursive`/`ort` version note. |

## Independent baseline editorial

Gemini 4 Neon High (Google, native AGY, high effort) returned `NEEDS_CHANGES` in read-only task `turn-kd-35-gdd2prep-ed1`, nonce `3431584051f844d4a35d75326bb6075f`, pinned to `945b777499279395d67c309c5554332b9b1e8c2a`. It started 00:58:00 UTC and settled 01:04:44 UTC on 2026-12-08. The sealed result SHA-256 is `f09b3b10bc6164814a6daf09b3e297a685f1500de49d8c74285b741c4034f0e9`; the full reply is in the handoff archive and on the pull request. D1–D8 were 3, 3, 3, 3, 3, 3, 2, 3 (23/40). L1–L5 were 2, 3, 3, 3, 3 (14/25).

| Finding (baseline lines) | Disposition and effect on outcomes |
| --- | --- |
| ED-01 exercise conflicted in one file; outcomes 1 and 5 overlapped (19–25, 635–789) | Both exercise files now conflict (replicas and `FEATURE_MODE`) while the probe hunk still merges cleanly. Outcome 1 owns conflict diagnosis; outcome 5 owns merge audit and version effects. |
| ED-02 off-topic database failover opener (28) | Cut with its source. No outcome taught it. |
| ED-03 interactive-rebase list and `--onto` (454–469) | Cut; one sentence points to Module 3. Squash, cherry-pick, pull with rebase and merge filters stay with explanations. No stated outcome lost. |
| ED-04 post-reveal instructions (90, 123, 169, 450) | Response instructions moved into each prompt before its disclosure. |
| ED-05 self-answering and dangling prompts (452, 540, 841–848) | The octopus question gets a closed answer; the dangling prompt is cut; the boundary check moves into Task 5 with its explanation inside the disclosure. |
| ED-06 cards A–D duplicated earlier predictions (805–839) | Retired. Each concept stays in its in-theory prediction or Task 6. |
| ED-07 duplicated assessment (509, 592–620, 852) | Quiz 2 now asks `-s ours` versus `-X ours`, quiz 3 a delete/modify stage diagnosis, quiz 5 a two-supported-versions decision; the transfer challenge has a closed answer. |
| ED-08 duplicate Predict and Observe lab (314–416) | Cut. Its clean-merge observation lives in Task 3 (the probe hunk) and Task 6 (clean topic heads). |
| ED-09 repeated caveats, internal jargon, repeated Did You Know items | Each boundary is taught once in context; "recorded run" and first-person text removed; Did You Know holds three new facts. |
| ED-10 no marker block, unlabeled fragments, unexplained criss-cross and `AUTO_MERGE` | Added a `diff3` marker example, filename labels, a criss-cross explanation and `git diff AUTO_MERGE` in Task 4. |
| ED-11 `git merge-base main …` in the exercise (742) | Now `git merge-base HEAD feature/scale-api`, checked against `main`. |
| ED-12 remerge-diff version history (294) | Version history removed; the sentence states the documented behaviour. |
| ED-13 private "recorded run" claims and GitLab rollout chronology (381, 446, 517) | Replaced by the octopus strategy source and the exercise tasks; chronology cut. |
| ED-14 vendor methods outside a dated snapshot (511–518) | Durable method spine in prose; GitHub and GitLab in an `as of 2026-12` snapshot. |
| ED-15 YAML saved by hand (333–352, 675–788) | Every file is written by a heredoc. |
| ED-16 setup hidden in solutions, no checklist (629–850) | Visible Setup, task checklist, three hints, per-task solutions, success checklist, Cleanup. |
| ED-17 missing kubeconform install, Perl, editor stall, no cleanup | Checksum-checked kubeconform v0.8.0 download for Linux and macOS; no Perl; `--no-edit`; Cleanup removes the practice directory. |
| ED-18 unchecked outputs (747–802) | Tasks 3–5 print and explain stages, markers, validation, references and all three diff views; the lab proof checks each stated result. |
| ED-19 nit: overlapping mistakes rows | Rows rewritten as distinct YAML-structure and semantic mistakes. |
| ED-20 nit: `cd … \|\| exit`, outcome heading | `exit` removed; heading matches Module 1. |

## Cuts

The cuts remove the database incident, the second Deployment lab, interactive-rebase detail, the GitLab chronology, cards A–D, repeated caveats, the Redis-specific example and its two Redis sources, the old Git 2.35 and 2.36 release references and the `AUTO_MERGE`-without-use sentence. The Redis scenario becomes a placeholder cache service, so high-availability and authentication caveats about Redis are no longer needed. No stated outcome is removed; each outcome's practice is listed above.

## Lab decision

`scripts/labs/lab_proof.py inventory` on the baseline found seven required shell blocks and four YAML blocks the learner saved by hand. A local baseline run failed at block 4 (`git add configmap.yaml deployment.yaml`, exit 128) because no statement wrote the files; kubeconform was also absent. The exercise asks the learner to run commands, so the lab applies.

The repaired exercise has 15 required shell blocks and 94 statements, three expected failures (the two-file conflict and both octopus attempts) and checks after every block. `scripts/labs/proofs/gdd-2-advanced-merging.json` binds page SHA-256 `b15755d360e8e12651d46ace88dad5f51571941ed657e36096f7bd3a75e80f8f`; the proof SHA-256 is `801f5fc07ed61cb076df6e9bc124b20cc5a788bf0d35fef068de43ab210b6b4d`. The first hosted run on an earlier page revision passed every block with Git 2.56.1 ([run 47960660794](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47960660794)). The run on the final bytes is recorded in the pull request.

## Omission census

The author accounted for all 958 lines. Claims cover 500 lines; 221 are blank. The other 237 are 34 headings, 63 disclosure-markup lines, 44 fence delimiters, 50 Mermaid diagram lines, five frontmatter or banner rule lines, four table header or rule lines, five learning outcomes (scope declarations), nine prediction or reflection prompts, seven scenario stipulations or fragment labels, six task checklist items, seven success criteria and three procedure lines (resolution steps 3 and 4 and the stipulated release-owner decision in Task 4). The census lists zero uncovered factual statements.

| Repaired lines | Census focus |
| --- | --- |
| 1–25 | Title, sidebar, description, prerequisites, next route, level and estimate bind to the hub, Module 3, the rubric and the completion plan. Outcomes are scope declarations. |
| 29–171 | Fast-forward, three-way, marker, merge-base and strategy claims bind to the Git manual pages, the Git 2.56.0 merge-strategies and configuration documents, and the merge source. |
| 172–300 | Index stages, `AUTO_MERGE`, conflict shapes, the Kustomize fragments, rendering and schema limits, diff views, mergetool and rerere bind to Git, Kubernetes, Kustomize and kubeconform documentation. Scenario lines are stipulations. |
| 301–446 | Octopus behaviour binds to the octopus strategy source and merge source; branching models to the GitFlow author, GitHub flow, trunk-based development and Git workflows; GitOps lines to Argo CD; the snapshot to GitHub and GitLab. |
| 447–507 | Did You Know, mistakes and quiz answers bind their factual premises to the same references. |
| 509–915 | Every command block binds to the reference of each tool it runs (Git, kubeconform, curl, tar, shasum, awk, sed, grep, mktemp, uname, dirname, mv, rm, Bash); each stated result binds to the Git or kubeconform source that prints it. |
| 917–958 | Each source-list line binds to its capture; the next-module line names Module 3's exact title and route. |

## Frozen inventory

The main builder produced the canonical seed and a scratch packet at page commit `e035b82330f3b5a6c2065c0a4811a7a0dd202a1c` (blob `7724a49baa634f010e2801f02e32e6d4beb4e502`). The seed holds 204 claims, including 11 labelled advice claims (GDD2-021, 038, 060, 066, 087, 093, 095, 102, 106, 114 and 116), and 66 sources: 62 external captures and four repository objects. The packet reported zero uncovered literals and links with zero waivers. Seed SHA-256 `014eb30b6135fe9586ab4d6116d2d0394568b44a407a8359035644a693e8605c`; packet SHA-256 `2c671664e145455dec4cdbbfaf497b779cade41f2c07dba21fc6f5e5c5dffcad`. No lab-proof file is a candidate. The round plans 17 batches of at most 12 claims in claim order; batch 1 also carries the whole-page omission census.

## Final editorial

Gemini 4 Neon High (Google, native AGY, high effort) reviewed head `b30c21d15dac3214acf392adb62acb8f737e8e56` in read-only task `turn-kd-35-gdd2prep-ed2`, nonce `0130d4f45a754719946d54e98897e6e8`, settled 01:44:31 UTC on 2026-12-08, sealed result SHA-256 `265f1c86e2932ebad535e45a5d5c0e78ddae22b6c72836ac7b9f8bd5ec74476a`. It found ED-01 to ED-20 resolved. D1–D8 were 4, 5, 5, 4, 4, 5, 4, 4 (35/40); L1–L5 were 4, 5, 5, 4, 4 (22/25). It returned `NEEDS_CHANGES` for one material finding and four nits, approved ten advice claims and rejected GDD2-021.

| Finding | Disposition |
| --- | --- |
| ED2-01 (material) line 54 inverted fast-forward ancestry and what `--ff-only` prevents | Rewritten: the deployment branch stays an ancestor of the release branch, and a refused fast-forward prevents an automatic merge commit. Class census over every ancestor, descendant and pointer-move sentence found no other member. |
| ED2-02 octopus state said "staged in the working tree" | Now "staged in the index and written to the working tree"; no other index or working-tree conflation on the page. |
| ED2-03 outcome 5 version explanation not assessed | Success criterion added for the `recursive`/`ort` check on the learner's own version. |
| ED2-04 `AUTO_MERGE` diff omitted the base line | Sentence names the removed base line; the lab proof checks it. |
| ED2-05 one advice label used a colon | Normalized. |

The repeat call on the fixed bytes, read-only task `turn-kd-35-gdd2prep-ed3` (same seat), nonce `a47a9013f64b42fc81940aed5b14a65c`, pinned to `ee4271e658518c9147b32f1c207d9fce43b8affc`, settled 01:51:58 UTC on 2026-12-08 with sealed result SHA-256 `fc0b16066fb1f480886dc589bd1db45d402cfaa90010169e7edbce239ed6c7de`. It returned `APPROVE` for page SHA-256 `b15755d360e8e12651d46ace88dad5f51571941ed657e36096f7bd3a75e80f8f`: ED-01 to ED-20 and ED2-01 to ED2-05 resolved, no findings or nits. D1–D8 were 5, 5, 5, 4, 5, 5, 4, 4 (37/40); L1–L5 were 4, 5, 5, 4, 4 (22/25). It approved all 11 labelled advice claims; `2026-12-08-git-deep-dive-module-2-guidance-editorial.json` records them for the receipt. Later commits change only evidence files, not the page.

## Hub and follow-up

The hub's title, route and 100–130 minute estimate for Module 2 still match. Its description, "FF vs 3-way merges, conflict resolution, branching strategies", still fits. No hub edit is needed. The Prerequisites lead owns the lab ruling and the first independent source round.
