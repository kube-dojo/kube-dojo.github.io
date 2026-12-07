# kubectl Basics source verification repair 1

This repair prepares the English lesson for a fix round under [#2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278). The [first-round record](2026-12-07-kubernetes-basics-module-1.2-round1-round-record.md) has 22 unsupported claims and nine unsupported premises. GPT-6.2 Sol (OpenAI, Codex) prepared the candidate using the [single-page diff exception](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627).

The frontmatter claim covers the literal fields declared by this lesson's committed Git blob, following CN15-001. The 75–105 minute planning estimate allows 30–40 minutes for reading and quiz and 45–65 minutes for setup and practice, as documented in the [preparation record](2026-12-07-kubernetes-basics-module-1.2-source-repair.md#finding-dispositions-and-outcome-coverage). The browser exercise has its own 30-minute estimate.

The repair narrows the namespace fallback to kubectl outside the cluster and the `-A` example to an all-namespaces request. It distinguishes a Pod's Events from a container's state and separates the rollout timeout from the image-pull diagnosis. The setup recovery paragraph gives directions for a name collision or interrupted setup. The nginx exercise asks learners to check the command's exit status after reading the version.

The lab's shell commands are the same as in the first round. The proof binds them to the new lesson digest. Source candidates for the commands use upstream tool and image sources, and the hosted lab separately checks that the exercise runs. The source verifier still owns the claim and omission judgments for this fix round.
