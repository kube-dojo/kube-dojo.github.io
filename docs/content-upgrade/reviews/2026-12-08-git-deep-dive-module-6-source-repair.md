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
