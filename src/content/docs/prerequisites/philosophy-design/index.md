---
title: "Philosophy & Design"
sidebar:
  order: 0
---

After hands-on work in [Cloud Native 101](/prerequisites/cloud-native-101/) and [Kubernetes Basics](/prerequisites/kubernetes-basics/), this section examines the history of container orchestration, Kubernetes design choices, and the learning priorities of this curriculum.

Start with Module 1.1 for historical context. Module 1.2 compares imperative commands with declarative management: the API records desired state, and controllers work to bring current state toward it. Use that model to reason about changes and troubleshooting; application recovery and scaling also depend on the controllers, configuration, and resources available.

Module 1.3 helps you plan study scope by goal and points to related lessons. Module 1.4 uses technologies the curriculum skips to practice checking lifecycle, operational fit, and ownership before you adopt or replace a tool. The value of a technology in your own environment requires its own assessment.

## Modules

| # | Module | Time | Description |
|---|--------|------|-------------|
| 1.1 | [Module 1.1: Kubernetes Origins and Orchestration Tradeoffs](module-1.1-why-kubernetes-won/) | 60–80 min | Historical context and orchestration tradeoffs |
| 1.2 | [Module 1.2: Declarative vs Imperative - The Philosophy](module-1.2-declarative-vs-imperative/) | 65–90 min | Desired state, reconciliation, and imperative changes |
| 1.3 | [Module 1.3: Plan Study Scope by Goal](module-1.3-what-we-dont-cover/) | 45–60 min | Match study activities to the chosen goal and explore related lessons |
| 1.4 | [Module 1.4: Dead Ends - Technologies We Skip](module-1.4-dead-ends/) | 80–110 min | Technologies we skip and how to evaluate them |

These are planning estimates copied from the four module headers, not measured learner completion times. Their arithmetic gives an aggregate range of **250–340 minutes (about 4 hours 10 minutes–5 hours 40 minutes)**; individual setup, reading, and practice time will vary.

The Kubernetes documentation explains [controllers](https://kubernetes.io/docs/concepts/architecture/controller/) and [self-healing](https://kubernetes.io/docs/concepts/architecture/self-healing/). Module 1.2 uses Deployments to show how controller reconciliation responds to replica changes and missing Pods. The [Horizontal Pod Autoscaling guide](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/) covers metrics-driven scaling.

## Continue Learning

After Module 1.4, continue to [Git Deep Dive](/prerequisites/git-deep-dive/) or return to the [Prerequisites hub](/prerequisites/) to choose another route.
