---
title: "Cloud Native 101"
sidebar:
  order: 0
---

This section covers containers, Kubernetes, and cloud native architecture. You will learn to evaluate whether Kubernetes is justified for a workload and compare monolithic and microservice architectures.

Module 1.1 requires no prior container knowledge. You will learn to explain containers, Docker images, what Kubernetes adds, and when microservices are worth their cost.

We begin with containers and how they isolate processes. We then examine building Docker images and running containers, before learning to evaluate whether Kubernetes is justified for a workload. Finally, we will map out the broader Cloud Native Computing Foundation (CNCF) ecosystem and explore the trade-offs between monoliths and microservices when choosing application architecture.

## Modules

| Module | Title | Time | Description |
|--------|-------|------|-------------|
| 1.1 | [What Are Containers?](module-1.1-what-are-containers/) | 35–50 min | How containers address environment drift, how they differ from virtual machines, and how isolation, image references and storage work. |
| 1.2 | [Docker Fundamentals](module-1.2-docker-fundamentals/) | 90–120 min | Building, running, and managing containers with Docker. |
| 1.3 | [What Is Kubernetes?](module-1.3-what-is-kubernetes/) | 60–80 min | How cluster components handle a Deployment, what happens after a crash, Pod deletion or node loss, and when a workload needs orchestration. |
| 1.4 | [The Cloud Native Ecosystem](module-1.4-cloud-native-ecosystem/) | 45–60 min | Finding a project in the CNCF Landscape by the capability you need, checking its maturity and fit before adoption, and proposing a first Kubernetes stack. |
| 1.5 | [From Monolith to Microservices](module-1.5-monolith-to-microservices/) | 45–60 min | Comparing a modular monolith with independently deployable services and designing one service extraction with a reason, a data owner and a rollback decision. |

Start with a working terminal. Module 1.1's hands-on exercise uses a disposable Linux machine with Docker already set up, and module 1.2 needs a machine where you can install Docker. Module 1.3's hands-on exercise creates and deletes its own kind cluster. Use the [platform setup instructions](../kubernetes-basics/module-1.1-first-cluster/#set-up-the-tools-for-your-platform) for Docker and kind, and use the kubectl version in [Module 1.3's tool snapshot](module-1.3-what-is-kubernetes/#where-kubernetes-runs). Then continue to [Kubernetes Basics](../kubernetes-basics/) after Cloud Native 101.

These ranges are the Time to Complete values from the five module headers. Their arithmetic gives an aggregate range of **275–370 minutes (about 4 hours 35 minutes–6 hours 10 minutes)**.
