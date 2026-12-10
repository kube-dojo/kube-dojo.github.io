---
title: "What's New"
template: splash
sidebar:
  order: 2
  label: "What's New"
---

## Recent improvements

Explore recent improvements to practice and troubleshooting:

- **Daily Dojo is back, rebuilt.** [Daily Dojo](/daily/) offers 3–5 minute practice with three-option checks and spaced review for 46 lessons, listed in curriculum order and starting with [What is a Computer?](/prerequisites/zero-to-terminal/module-0.1-what-is-a-computer/). It covers Zero to Terminal (now including [Software and Packages](/prerequisites/zero-to-terminal/module-0.9-software-and-packages/)), Cloud Native 101 (now including [Docker Fundamentals](/prerequisites/cloud-native-101/module-1.2-docker-fundamentals/)), Kubernetes Basics (every lesson from [Your First Cluster](/prerequisites/kubernetes-basics/module-1.1-first-cluster/) to [YAML for Kubernetes](/prerequisites/kubernetes-basics/module-1.8-yaml-kubernetes/), now including a rebuilt pack for the rewritten [Services](/prerequisites/kubernetes-basics/module-1.5-services/) lesson, with the Your First Cluster, kubectl Basics and Deployments packs rewritten to speak to you directly), Philosophy & Design (now including [Kubernetes Origins and Orchestration Tradeoffs](/prerequisites/philosophy-design/module-1.1-why-kubernetes-won/), [Declarative vs Imperative](/prerequisites/philosophy-design/module-1.2-declarative-vs-imperative/) and [Plan Study Scope by Goal](/prerequisites/philosophy-design/module-1.3-what-we-dont-cover/)), Git Deep Dive (now including [Advanced Merging](/prerequisites/git-deep-dive/module-2-advanced-merging/), [Interactive Rebasing](/prerequisites/git-deep-dive/module-3-interactive-rebasing/), [Undo and Recovery](/prerequisites/git-deep-dive/module-4-undo-recovery/), [Worktrees and Stashing](/prerequisites/git-deep-dive/module-5-worktrees-stashing/), [Troubleshooting and Search](/prerequisites/git-deep-dive/module-6-troubleshooting/), [Remotes and PRs](/prerequisites/git-deep-dive/module-7-remotes-prs/), [Efficiency at Scale](/prerequisites/git-deep-dive/module-8-scale/), [Hooks and Rerere](/prerequisites/git-deep-dive/module-9-hooks-rerere/) and [Bridge to GitOps](/prerequisites/git-deep-dive/module-10-gitops-bridge/)), Modern DevOps (including [Infrastructure as Code](/prerequisites/modern-devops/module-1.1-infrastructure-as-code/), [GitOps](/prerequisites/modern-devops/module-1.2-gitops/), [Observability](/prerequisites/modern-devops/module-1.4-observability/), [Platform Engineering Concepts](/prerequisites/modern-devops/module-1.5-platform-engineering/) and [Security Practices (DevSecOps)](/prerequisites/modern-devops/module-1.6-devsecops/)) and CKA 2.1, 2.2 and 2.6; practice for other lessons returns as they are rebuilt. Your progress stays only in your browser, with no analytics.

- **Practice Ingress routing with a maintained controller.** The CKAD [Ingress](/k8s/ckad/part5-networking/module-5.2-ingress/) module covers the Ingress NGINX retirement and the frozen Ingress API, and its lab uses Traefik as a worked example on a dedicated kind cluster. Its `kubectl` and Helm commands that change cluster state name that cluster's context, so they cannot change another cluster by accident.

- **Edit, verify, and run a small script.** [Editing Files](/prerequisites/zero-to-terminal/module-0.5-editing-files/) uses an Ubuntu playground for Nano practice and separates saved text, execute permissions, and script errors.

- **Choose terminal commands by their effect.** [First Terminal Commands](/prerequisites/zero-to-terminal/module-0.3-first-commands/) practices file operations and pipeline troubleshooting. [Files and Directories](/prerequisites/zero-to-terminal/module-0.4-files-and-directories/) compares whole-file and partial reads, reveals a controlled dotfile, and distinguishes path failures from access failures in an Ubuntu playground.

- **Check computer resources and terminal commands.** [What is a Computer?](/prerequisites/zero-to-terminal/module-0.1-what-is-a-computer/) adds diagnosis hints before you recommend a change. [What is a Terminal?](/prerequisites/zero-to-terminal/module-0.2-what-is-a-terminal/) uses concrete interface choices and asks you to check what command output establishes.

For detailed past updates, see the [full changelog history on GitHub](https://github.com/kube-dojo/kube-dojo.github.io/blob/main/docs/changelog-history.md).
