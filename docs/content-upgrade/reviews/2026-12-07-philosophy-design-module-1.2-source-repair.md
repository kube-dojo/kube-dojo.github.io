# Philosophy & Design 1.2 source preparation

The 750-line English lesson on main at `40b52993fb4451b91036c454f9f9cbf3bc4da08e` had blob `ff4ee5b52721921022bebe687ac0ce6a86702601` and SHA-256 `90448594fa4d4d32cbcca22bcff8616ddb1a469ea30382cf35f46d0595c9be7d`. GPT-6.2 Sol (OpenAI, Codex) prepared the repair under [#2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) and the [single-page diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627).

Readers arrive after Why Kubernetes Won. This lesson teaches how to compare command sequences and declarations, predict workload reconciliation, design a reviewed delivery path and diagnose drift when multiple writers disagree. The exercise uses a disposable cluster. A production rollout, application-specific recovery test and GitOps-controller installation are outside its scope.

The baseline lab inventory found nine Bash blocks with 22 statements. The old setup expected an existing context and could print a setup failure while exiting successfully. The Pod watch depended on a keyboard interrupt, and the final replica-count edit was manual. The page itself is unchanged in the baseline editorial checkpoint.

## Author omission census

| Surface | Evidence to bind |
| --- | --- |
| Frontmatter, banner and outcomes | Check the title, slug, sidebar order, declared prerequisites and planning estimate. |
| Teaching prose, diagrams and advice | Record each factual premise with a Kubernetes 1.37 reference or pinned implementation. Identify synthetic inputs and label advice. |
| Predictions, quiz and transfer | Cover the answer's mechanisms and concrete evidence, including statements inside closed feedback. |
| Lab | Cover setup identity, pinned tools, command options, resource fields, expected observations and cleanup. |
| Sources and navigation | Bind each external destination to a captured source and each internal link to the committed target. |
