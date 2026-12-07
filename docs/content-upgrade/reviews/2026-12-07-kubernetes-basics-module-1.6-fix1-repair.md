# ConfigMaps and Secrets source verification repair 1

GPT-6.2 Sol (OpenAI, Codex) prepared the English lesson for a fix round under [#2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) and its [single-page diff exception](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627). The [first-round record](2026-12-07-kubernetes-basics-module-1.6-round1-round-record.md) identifies 14 unsupported claims and four unsupported premises.

The Kubernetes Secret concept now supplies explicit evidence for mounted file updates, sync and cache timing, the `subPath` exception, and immutable Secret replacement. The lesson keeps the file-delivery and application-reload distinction in its advice and exercise. The authorization table covers Secret reads and workload creation. Task 1 asks learners to check the comparison results and record the log level they see.

The setup and cleanup claims reuse the pinned kind naming, Docker provider and kubeconfig sources, Moby's inspect response and ID generator, and the shell and file utility manuals. The official BusyBox publishing metadata and builder link the lab's Linux amd64 image to the default applets, and the BusyBox 1.36.1 source describes `printenv`.

The lab commands are identical to the first round. The proof binds the revised page. The source verifier owns the claim and omission judgments for the fix round.
