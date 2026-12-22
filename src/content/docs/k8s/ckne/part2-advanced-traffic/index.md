---
title: "Part 2: Advanced Traffic Management"
sidebar:
  order: 30
  label: "Part 2: Advanced Traffic"
---
Part 2 covers the third domain of the CKNE curriculum, **Advanced Traffic Management** (20% of the exam). Part 1 stayed inside one cluster. This part works at its edges: how outside networks reach your Services, which address your Pods leave from, how clusters find each other, and how to route requests to models whose load a plain load balancer cannot see.

The exam runs Kubernetes {{exam-version ckne}}. The modules assume the skills from [Part 1](/k8s/ckne/part1-core-service-operations/). Where an existing KubeDojo lesson already teaches a topic, a module links to it and spends its own time on what the CKNE adds.

## Modules

| # | Module | Competencies | Time | Status |
|---|--------|--------------|------|--------|
| 2.1 | Optimizing LLM Traffic on Kubernetes | Optimizing LLM traffic | - | Unpublished |
| 2.2 | [Routing to Expose Networks & Cluster Egress Gateways](module-2.2-external-routing-and-egress-gateways/) | Implementing routing to expose networks; configuring egress gateways for cluster exit traffic | 60-75 min | Published |
| 2.3 | Cross-Cluster Service Discovery & Load Balancing | Implementing cross-cluster service discovery and load balancing | - | Unpublished |

Until Modules 2.1 and 2.3 are published, the [study map on the track hub](/k8s/ckne/#domain-3-advanced-traffic-management-20) lists existing lessons for their competencies.

## Before you start

- [Module 1.2: kube-proxy Replacement, CoreDNS, Endpoint Availability & Gateway API](/k8s/ckne/part1-core-service-operations/module-1.2-kube-proxy-coredns-endpoints-and-gateway-api/) for Service translation and `externalTrafficPolicy` on one node.
- [BGP & Routing for Kubernetes](/on-premises/networking/module-3.2-bgp-routing/) for BGP sessions, AS numbers and route selection.
- [Istio Traffic Management](/k8s/ica/module-1.2-istio-traffic-management/) for `VirtualService`, `DestinationRule` and `ServiceEntry`.

The Module 2.2 lab runs on a local kind cluster and is proved end to end by the repository's lab harness.
