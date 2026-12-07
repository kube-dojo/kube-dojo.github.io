# Deployments source verification repair 1

GPT-6.2 Sol (OpenAI, Codex) prepared the English lesson for a fix round under [#2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) and its [single-page diff exception](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627). The [first-round record](2026-12-07-kubernetes-basics-module-1.4-round1-round-record.md) records 15 unsupported claims and eight unsupported premises.

The Bash 4 release announcement identifies case-changing expansion as a new feature. The setup uses `${suffix,,}` to lowercase the generated suffix. Kubernetes' object-management and Deployment documentation cover the two creation approaches. The kubelet reports failed pulls and failed probes in Events. The Kubernetes debugging guide shows `FailedScheduling` and demonstrates how to inspect application logs. The kubectl reference lists the Deployment and ReplicaSet short names.

The setup and cleanup claims use kind's Docker node naming and kubeconfig code, Docker's container inspect schema, and the shell and file utility manuals. The recovery advice asks learners to keep any printed names if setup stops before they have a node ID, and to check the original Docker endpoint if the daemon or node identity differs.

The scale, replacement, failed rollout, undo, and cleanup commands are identical to the first round. The lab proof binds the revised page. The source verifier owns the claim and omission judgments for the fix round.
