# Pods source verification repair 1

GPT-6.2 Sol (OpenAI, Codex) prepared the English lesson for a fix round under [#2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) and the [single-page diff exception](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627). The [first-round record](2026-12-07-kubernetes-basics-module-1.3-round1-round-record.md) reports 21 unsupported claims and seven unsupported premises.

The lesson declares its own route, sidebar order, revision flag and complexity. The 65–90 minute estimate allows 30–40 minutes for theory and quiz and 35–50 minutes for local setup, observation and cleanup. The browser exercise has its own 25-minute estimate. [Preparation record](2026-12-07-kubernetes-basics-module-1.3-source-repair.md)

The diagnosis table asks learners to check the pull error, image name, tag and credentials. The ConfigMap example names the environment reference that can fail before container startup. Upstream captures cover the waiting and termination reasons, the illustrative log, the term “naked Pod” and which containers count toward Pod QoS.

The lab asks learners to compare the forwarded response with their cluster name, read the worker's recorded termination and log, and check the messages from cleanup. The source candidates cover the node and kubeconfig names, Docker inspect identity, kubectl's forwarding output and the shell's shutdown and cleanup commands. The proof binds the revised page to the existing shell exercise. The next source verifier owns all claim and omission judgments.
