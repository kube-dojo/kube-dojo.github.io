# Git Deep Dive 5 source-round preparation (#2278)

## Baseline and scope

The English lesson at main `3016878e0376bbd9a45f2e6f3086c1210f383573` has 672 lines, Git blob `2a52e5539d60b213ffcae3c94a4691a788e80cd1`, and SHA-256 `09ce2ec23eacd7ff5ebabad0ae7bd4cfbbc64161ea560d95ec28cd21441153be`. The branch base `0db996a1df29bfff9dabb706bbc6cc0ba1ad91b6` has the same lesson, old seed and receipt-builder bytes. The repair author is GPT-6.2 Sol (OpenAI, Codex). [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

The task preserves five outcomes. Learners use parallel Git checkouts, diagnose missing or moved worktrees, choose among stash, worktree and clone, recover staged and untracked changes, and verify unfinished edits after a simulated hotfix. The exercise works on local files in disposable repositories.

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
