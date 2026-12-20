---
title: "Kubernetes Release Radar"
sidebar:
  order: 1
  label: "Release Radar"
---

**Track upstream Kubernetes minors without confusing them with your exam pin.**

**Supported now (2026-12-20)** — Kubernetes maintains release branches for **1.38, 1.37 and 1.36**. Check [Kubernetes releases](https://kubernetes.io/releases/) before upgrading. For exam practice, follow the [exam version policy](/k8s/releases/exam-version-policy/). CKA, CKAD and CKS stay on **1.37**.

## Start here

| Page | Use it when |
|------|-------------|
| [Exam version policy](/k8s/releases/exam-version-policy/) | You need the dual-track rules and per-exam verified versions |
| [Kubernetes 1.38 — The Lotus of the Heart](/k8s/releases/v1.38/) | Plan an upgrade, resize Pod resources or update kubectl scripts |
| [Kubernetes 1.37 — Garhwal](/k8s/releases/v1.37/) | Practise on the exam minor for CKA, CKAD, CKS, CKNE and CNPE |
| [Kubernetes 1.36 — Haru](/k8s/releases/v1.36/) | Check image volumes, admission policies and the gitRepo migration |
| [kind practice matrix](/k8s/releases/practice-kind-matrix/) | Find local lab images with verified digests |

## Archive

[Kubernetes 1.35 — Timbernetes](/k8s/releases/v1.35/) has left the three-branch window. We keep it for older labs and upgrade comparisons. [Upstream](https://kubernetes.io/releases/1.35/) lists its end of life as **2027-02-28**.

## How to read a release page

1. **Cert impact** — shows whether a minor matches or diverges from the verified per-exam pins in [Exam version policy](/k8s/releases/exam-version-policy/).
2. **Stable table** — learner/operator-visible GA items (not the full CHANGELOG).
3. **Removals** — break your clusters if ignored (example: `gitRepo` volumes disabled in 1.36).
4. **Practice** — prefer kind node images from the matrix; diff-only labs over full cert clones.
5. **Sources** — official release blog + releases page; treat third-party roundups as secondary.

## Agents

Machine pins live in [`docs/pins/kubernetes.yaml`](https://github.com/kube-dojo/kube-dojo.github.io/blob/main/docs/pins/kubernetes.yaml). Standing workflow: [`docs/release-maintenance/kubernetes-minor-release-playbook.md`](https://github.com/kube-dojo/kube-dojo.github.io/blob/main/docs/release-maintenance/kubernetes-minor-release-playbook.md). Workstream: GitHub **#2542** (X06 under epic #2272).
