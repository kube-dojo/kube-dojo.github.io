---
title: "CKAD Curriculum"
sidebar:
  order: 1
  label: "CKAD"
---
> **Certified Kubernetes Application Developer** - Demonstrate your ability to design, build, and deploy cloud-native applications on Kubernetes

:::caution[Lesson version notice]
The exam now runs **Kubernetes 1.37**. These lessons were written for **Kubernetes 1.35** and are being updated module by module. Until a module states that it has been updated for 1.37, check the [Kubernetes 1.37 Release Radar](/k8s/releases/v1.37/) and [Kubernetes 1.36](/k8s/releases/v1.36/) pages for changes.
:::

> **Release Radar:** Track upstream Kubernetes minor releases and current exam versions on the [Release Radar](/k8s/releases/).

## About CKAD

The CKAD is a **hands-on, performance-based exam** that validates your ability to design, build, configure, and expose cloud-native applications for Kubernetes.

| Aspect | Details |
|--------|---------|
| **Format** | Performance-based (hands-on) |
| **Duration** | 2 hours |
| **Questions** | 15-20 tasks |
| **Passing Score** | 66% |
| **Validity** | 2 years |
| **Exam Environment** | Kubernetes v1.37 ([Exam version policy](/k8s/releases/exam-version-policy/)) |

## Curriculum Structure

| Part | Topic | Weight | Modules |
|------|-------|--------|---------|
| Part 0 | Environment | - | 2 |
| Part 1 | Application Design and Build | 20% | 4 |
| Part 2 | Application Deployment | 20% | 5 |
| Part 3 | Application Observability and Maintenance | 15% | 5 |
| Part 4 | Application Environment, Configuration, Security | 25% | 7 |
| Part 5 | Services and Networking | 20% | 3 |
| **Total** | | **100%** | **26** |

## Module Overview

### Part 0: Environment (2 modules)
- 0.1 CKAD Overview - Exam format and domains
- 0.2 Developer Workflow - Setting up your environment
- Part 0 Cumulative Quiz

### Part 1: Application Design and Build (4 modules)
- 1.1 Container Images - Building and managing images
- 1.2 Jobs and CronJobs - Batch workloads
- 1.3 Multi-Container Pods - Sidecar, init containers
- 1.4 Volumes - Storage for applications
- Part 1 Cumulative Quiz

### Part 2: Application Deployment (5 modules)
- 2.1 Deployments - Rolling updates, rollbacks
- 2.2 Helm - Package management
- 2.3 Kustomize - Configuration customization
- 2.4 Deployment Strategies - Blue-green, canary
- [2.5 Choose and Use the Right Workload Resource](part2-deployment/module-2.5-workload-resources/) - Deployment, ReplicaSet, StatefulSet, DaemonSet, Job, CronJob
- Part 2 Cumulative Quiz

### Part 3: Application Observability and Maintenance (5 modules)
- 3.1 Probes - Liveness, readiness, startup
- 3.2 Logging - Container log management
- 3.3 Debugging - Troubleshooting applications
- 3.4 Monitoring - Metrics and alerts
- 3.5 API Deprecations - Handling version changes
- Part 3 Cumulative Quiz

### Part 4: Application Environment (7 modules)
- 4.1 ConfigMaps - Application configuration
- 4.2 Secrets - Sensitive data management
- 4.3 Resources - Requests and limits
- 4.4 Security Context - Container security settings
- 4.5 Service Accounts - Pod identity
- 4.6 CRDs - Custom Resource Definitions
- [4.7 Auth & Admission](/k8s/ckad/part4-environment/module-4.7-auth-and-admission/) - Request pipeline, RBAC, PSA, and ValidatingAdmissionPolicy
- Part 4 Cumulative Quiz

### Part 5: Services and Networking (3 modules)
- 5.1 Services - Exposing applications
- 5.2 Ingress - HTTP routing
- 5.3 Network Policies - Traffic control
- Part 5 Cumulative Quiz

## How to Use This Curriculum

1. **Set up your environment** - Complete Part 0 first
2. **Follow the order** - Modules build on each other
3. **Practice hands-on** - This is a practical exam
4. **Use the three-pass strategy** - Quick wins first
5. **Time yourself** - Build exam speed

## Start Learning

Begin with Part 0 to understand the exam format and set up your development environment.

Good luck on your CKAD journey!
