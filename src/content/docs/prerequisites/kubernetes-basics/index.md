---
title: "Kubernetes Basics"
sidebar:
  order: 0
---
This section teaches Kubernetes concepts and practical skills for people who know containers and want to learn Kubernetes. If you need that container foundation first, start with [Cloud Native 101](../cloud-native-101/). The hands-on exercises use Bash, a local Docker engine, kind and kubectl. Several exercises need Bash 4 or later and some also need curl, so have both ready before you start. [Module 1.1's tool setup](module-1.1-first-cluster/#set-up-the-tools-for-your-platform) covers Docker, kind and kubectl.

We will start by creating and inspecting a local practice cluster and learning how to interact with it using the standard command-line tool, kubectl. From there, we will explore the atomic units of Kubernetes, known as Pods. Deployments maintain the desired number of Pod replicas and manage rollouts, while Services provide a stable endpoint as backing Pods change.

Finally, you will separate application configuration from container images using ConfigMaps and Secrets, organize resources using Namespaces and Labels, and describe desired state using YAML manifests. Secrets require additional access controls and storage protections; creating a Secret alone does not secure sensitive data. By the end of this section, you will have practiced deploying, inspecting, updating, and cleaning up example workloads in a disposable cluster.

## Modules

| # | Module | Time | Description |
|---|--------|------|-------------|
| 1.1 | [Your First Cluster](module-1.1-first-cluster/) | 80–110 min | Setting up and exploring a local Kubernetes cluster |
| 1.2 | [kubectl Basics](module-1.2-kubectl-basics/) | 75–105 min | Essential commands for interacting with and querying clusters |
| 1.3 | [Pods - The Atomic Unit](module-1.3-pods/) | 65–90 min | Understanding and managing the smallest deployable objects |
| 1.4 | [Deployments - Managing Applications](module-1.4-deployments/) | 75–105 min | Maintaining replicas and managing rollouts |
| 1.5 | [Services - Stable Networking](module-1.5-services/) | 70–100 min | Providing stable networking and load balancing for dynamic Pods |
| 1.6 | [ConfigMaps and Secrets](module-1.6-configmaps-secrets/) | 60–90 min | Externalizing runtime configuration and handling sensitive values with Secrets |
| 1.7 | [Namespaces and Labels](module-1.7-namespaces-labels/) | 65–95 min | Organizing, grouping, and selecting resources within a cluster |
| 1.8 | [YAML for Kubernetes](module-1.8-yaml-kubernetes/) | 60–90 min | Writing, structuring, and understanding declarative cluster manifests |

These are planning estimates copied from the eight module headers, not measured learner completion times. Their arithmetic gives an aggregate range of **550–785 minutes (about 9 hours 10 minutes–13 hours 5 minutes)**; individual setup, reading, and practice time will vary.
