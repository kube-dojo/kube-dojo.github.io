---
title: "Part 1: Core Infrastructure, CNI, Services & DNS"
sidebar:
  order: 20
  label: "Part 1: Core Infrastructure"
---
Part 1 covers the first two domains of the CKNE curriculum: **Core Infrastructure and CNI** (15% of the exam) and **Service Networking and DNS** (25%). Together they are 40% of the exam, and every later domain builds on them. An egress gateway, a network policy or a trace only makes sense once Pods have addresses, a working datapath and reachable Services.

The exam runs Kubernetes {{exam-version ckne}}. The modules assume CKA-level administration skills, as the CNCF curriculum does. Where an existing KubeDojo lesson already teaches a topic, a module links to it and spends its own time on what the CKNE adds.

## Modules

| # | Module | Competencies | Time | Status |
|---|--------|--------------|------|--------|
| 1.1 | [CNI Configuration, IPAM, Multus & Packet-Level Triage](module-1.1-cni-ipam-multus-and-packet-triage/) | Installing and configuring CNI plugins; managing IPAM and Pod CIDR allocation; Linux tools for packet-level issues; troubleshooting Pod connectivity; multi-interface Pods | 60-75 min | Published |
| 1.2 | kube-proxy Replacement, CoreDNS, Endpoint Availability & Gateway API | L4 Services; kube-proxy and its alternatives; CoreDNS customization; Service troubleshooting; Pod endpoint availability; Gateway API | 60-75 min | In progress |

Until Module 1.2 is published, study Domain 2 from these existing lessons:

- [CKA 3.1: Services Deep-Dive](/k8s/cka/part3-services-networking/module-3.1-services/) for L4 Services.
- [CKA 3.8: Cluster Networking Data Path](/k8s/cka/part3-services-networking/module-3.8-cluster-networking-data-path/) for kube-proxy and how a Service is translated.
- [CKA 3.3: DNS & CoreDNS](/k8s/cka/part3-services-networking/module-3.3-dns/) for CoreDNS.
- [CKA 5.6: Service Troubleshooting](/k8s/cka/part5-troubleshooting/module-5.6-services/) for Service traffic.
- [CKA 3.2: Endpoints & EndpointSlices](/k8s/cka/part3-services-networking/module-3.2-endpoints/) and [CKAD 3.1: Application Probes](/k8s/ckad/part3-observability/module-3.1-probes/) for endpoint availability.
- [CKA 3.5: Gateway API](/k8s/cka/part3-services-networking/module-3.5-gateway-api/) for Gateway and HTTPRoute.

## Before you start

- [CKA 3.7: CNI & Cluster Networking](/k8s/cka/part3-services-networking/module-3.7-cni/) for the CNI contract and the runtime's configuration directory.
- [CKA 3.8: Cluster Networking Data Path](/k8s/cka/part3-services-networking/module-3.8-cluster-networking-data-path/) for the path from DNS through Service translation to a Pod.
- [Network Namespaces & veth Pairs](/linux/foundations/networking/module-3.3-network-namespaces/) for the Linux objects a Pod's network is built from.

Each module's lab runs on a local kind cluster and is proved end to end by the repository's lab harness. The exam itself gives you SSH access to real nodes, so each lab maps its kind-only steps to the exam's way of working.
