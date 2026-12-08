# Git Deep Dive 8 source-round preparation (#2278)

## Baseline and scope

The 654-line English lesson at main `df3567543` has SHA-256 `8c2b5fb363610a161e57285896e01127e77d5ec0d67aa8eb32ff163a6ca90955`. The canonical seed path is absent at that commit. Claude Opus 5.5 (Anthropic, Claude Code) is the author of this preparation. [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

## Baseline lab decision

The shared lab inventory finds eight Bash blocks under Hands-On Exercise: the monorepo setup, the separate clone comparison and six task solutions. The exercise asks the learner to run commands, so lab execution applies. A local replay of the eight blocks with Git 2.53.0 and git-lfs 3.7.1 in a temporary directory exited zero only after the replay supplied a Git identity. The setup writes into the current directory, sets no identity, uses the deprecated `git sparse-checkout init`, has no cleanup and checks none of the states the success criteria list.
