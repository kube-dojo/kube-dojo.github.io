---
title: "Part 2: Advanced Traffic Management"
sidebar:
  order: 30
  label: "Part 2: Advanced Traffic"
---
Part 2 covers the third domain of the CKNE curriculum, **Advanced Traffic Management**, which is 20% of the exam. Part 1 made traffic work inside one cluster. This part is about directing it: to the right model server, out to other networks, through a controlled exit, and between clusters.

The exam runs Kubernetes {{exam-version ckne}}. The modules assume that you can already configure Services and read the status of a Gateway API route, as Part 1 teaches. Where an existing KubeDojo lesson already teaches a topic, a module links to it and spends its own time on what the CKNE adds.

## Modules

| # | Module | Competencies | Time (estimate) | Status |
|---|--------|--------------|------|--------|
| 2.1 | [Optimizing LLM Traffic on Kubernetes](module-2.1-optimizing-llm-traffic/) | Optimizing LLM traffic | 60-75 min reading, about 60 min lab | Published |
| 2.2 | Routing to Expose Networks & Cluster Egress Gateways | Implementing routing to expose networks; configuring egress gateways for cluster exit traffic | - | Unpublished |
| 2.3 | [Cross-Cluster Service Discovery & Load Balancing](module-2.3-cross-cluster-discovery-and-load-balancing/) | Implementing cross-cluster service discovery and load balancing | 60-75 min reading, about 60 min lab | Published |

Until Module 2.2 is published, the [Domain 3 study map](/k8s/ckne/#domain-3-advanced-traffic-management-20) lists the existing lessons for its competencies.

## Before you start

- [Module 1.2: kube-proxy Replacement, CoreDNS, Endpoint Availability & Gateway API](/k8s/ckne/part1-core-service-operations/module-1.2-kube-proxy-coredns-endpoints-and-gateway-api/) for `Gateway`, `HTTPRoute` and their status conditions.
- [CKA 3.5: Gateway API](/k8s/cka/part3-services-networking/module-3.5-gateway-api/) if those objects are new to you.

Each published module's lab runs on a local kind cluster and is proved end to end by the repository's lab harness. The labs use specific products to make an idea concrete, and each module separates that tooling from what the exam's competencies name.
