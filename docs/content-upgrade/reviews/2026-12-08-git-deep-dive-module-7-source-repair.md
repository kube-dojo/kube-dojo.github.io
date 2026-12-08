# Git Deep Dive 7 source-round preparation (#2278)

## Baseline and scope

The 833-line English lesson at main `6e0438171fad746b946889f1ea39c895befde6d8` has Git blob `700fbcf0e00b06a2e92d3d235bfa6dc60e29573d` and SHA-256 `09b11a67c265ce9e0f1565b78e25626eca014842e84229003a368f03e8d9ecca`. The canonical seed path is absent at that commit. Claude Opus 5.5 (Anthropic, Claude Code) is the author of this preparation. [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

## Baseline lab decision

The shared lab inventory finds 18 fenced blocks under Hands-On Exercise: 15 Bash blocks and three output blocks in the Solutions. The exercise asks the learner to run commands, so lab execution applies. A local replay of the 15 Bash blocks with Git 2.53.0 in a temporary directory exited zero. The baseline sets no Git identity, does not isolate the learner's global settings, writes into the current directory and has no cleanup. Its sample `git log` output uses letters outside hexadecimal as commit IDs. No block checks the state that the success criteria list.
