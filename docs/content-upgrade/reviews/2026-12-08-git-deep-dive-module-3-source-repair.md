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
