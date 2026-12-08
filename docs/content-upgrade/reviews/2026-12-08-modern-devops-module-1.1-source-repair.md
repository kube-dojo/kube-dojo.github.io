# Modern DevOps 1.1 source-round preparation (#2278)

## Baseline and scope

The English page has 751 lines, Git blob `6c201627cf73724a8d6645b0a50b7c9c62b9663b` and SHA-256 `86a43811b7bb6c80fd1d2e15f9016e38446e7b7bbdc66259fe5142816f92888c` at main `ad55b21072c153020444cfc7be3bac52e3d6e35c`. The branch base `994addafe136e6b24cd95b746affbac8fc87a82b` carries the same page and source-receipt tooling. The canonical seed is absent. GPT-6.2 Sol (OpenAI, Codex) prepared the repair. [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

The learner can use a shell, read YAML and follow Git history. The lesson keeps the five outcomes: compare declarative and imperative work, design an environment-separated repository with reusable modules, apply and verify a Kubernetes declaration, investigate drift, and evaluate tools against a resource lifecycle. The preparation covers the English module only. The first independent source round is a subsequent task.

## Baseline lab decision

The shared lab inventory lists six required Bash blocks and 23 statements. The baseline uses the default namespace of the active context, relies on a directory that may already exist, and recursively deletes that directory. Its second apply relies on human interpretation of output to check for duplicates. The exercise requires lab proof. The final candidate will bind to a private kind cluster and verify identity, replica changes and drift explicitly.
