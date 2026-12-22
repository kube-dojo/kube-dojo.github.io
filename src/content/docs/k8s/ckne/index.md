---
title: "CKNE - Certified Kubernetes Network Engineer"
sidebar:
  order: 1
  label: "CKNE"
---
> **Certified Kubernetes Network Engineer** - Design, secure and troubleshoot networking across Kubernetes clusters in a hands-on exam.

:::caution[Track in progress]
The CKNE lessons are still being written. This page already maps all 22 official competencies to KubeDojo lessons you can read today. **None of the linked lessons is accepted yet**: a lesson is accepted once its sources, its teaching and any lab have passed our separate reviews. Check commands and versions against the official documentation as you study.
:::

## Use This Page To

- **Decide** whether you are ready for CKNE or should build CKA-level skills first.
- **Plan** your study time from the five domain weights.
- **Choose** existing lessons for each competency, and see where KubeDojo still has a gap.
- **Schedule** CKNE around the Kubestronaut change on 15 February 2027.

## Are You Ready to Start?

The Linux Foundation sets no prerequisites, but it says CKNE "assumes CKA-level Kubernetes administration skills". Test yourself with one fault before you pick a route:

> A Pod can reach another Pod by IP address. It cannot reach the same workload through its Service name. Which checks would you run, and in what order?

<details>
<summary>Compare your answer</summary>

Pod-to-Pod traffic works, so start above the Pod network. Resolve the Service name first. If the name does not resolve, look at CoreDNS and the Pod's DNS settings. If it does resolve, check that the Service has ready endpoints, that its port and target port are right, and then how the node forwards Service traffic. A NetworkPolicy can also block the DNS query itself. The order matters because each check rules out one layer.

</details>

| Your starting point | Start here |
|---|---|
| You could not place the fault in a layer | [CKA Part 3: Services & Networking](/k8s/cka/part3-services-networking/), then [Module 5.5: Network Troubleshooting](/k8s/cka/part5-troubleshooting/module-5.5-networking/) |
| You know networks but are new to Kubernetes | [Kubernetes Basics](/prerequisites/kubernetes-basics/), then [CKA](/k8s/cka/) |
| You administer clusters but rarely read packets | [Network Namespaces & veth](/linux/foundations/networking/module-3.3-network-namespaces/) and [iptables & netfilter](/linux/foundations/networking/module-3.4-iptables-netfilter/) |
| You have CKA-level skills | [Part 0: Exam Readiness](/k8s/ckne/part0-exam-readiness/), then the study map below |

## Exam Snapshot

> **As of 2026-12-20.** Exam rules change. Recheck the [official instructions](https://docs.linuxfoundation.org/tc-docs/certification/important-instructions-ckne) before you book and again before exam day.

| Aspect | Details |
|---|---|
| **Format** | Online, proctored, performance-based tasks on a Linux remote desktop |
| **Tasks and time** | 15-20 tasks in 2 hours |
| **Passing score** | 67% or above |
| **Exam environment** | Kubernetes v{{exam-version ckne}} ([exam version policy](/k8s/releases/exam-version-policy/)) |
| **Prerequisites** | None required; CKA-level skills assumed |
| **Language** | English |
| **Validity** | 2 years |
| **Practice** | Two Killer.sh simulator attempts per exam registration, 36 hours of access each |
| **Price and retake terms** | See the [product page](https://training.linuxfoundation.org/certification/certified-kubernetes-network-engineer-ckne/) |

The exam does not move on the day Kubernetes releases a new minor version. The Linux Foundation aims to align it "within approximately 4 to 8 weeks of the K8s release date". Our [Release Radar](/k8s/releases/) already covers Kubernetes {{kubernetes-latest-stable}}, so the exam version may change while you study. Linked lessons may also have been written for an older version.

## Kubestronaut Timeline

| Date | Active certifications required for Kubestronaut |
|---|---|
| Through 14 February 2027 | KCNA, KCSA, CKA, CKAD and CKS |
| From 15 February 2027 | The same five, plus **CKNE** |

All required certifications must be active at the same time. If you will not hold the first five by 14 February 2027, include CKNE in your plan now. CNCF's program page says CKNE is also required for Golden Kubestronaut from the same date. The [Kubestronaut FAQ](https://www.cncf.io/training/kubestronaut/kubestronaut-faq/) covers renewals and expired certifications.

## Track Status

| Part | Covers | Exam weight | Status |
|---|---|---|---|
| [Part 0: Exam Readiness](/k8s/ckne/part0-exam-readiness/) | Exam strategy, environment and allowed documentation | - | Overview published; [Module 0.1](/k8s/ckne/part0-exam-readiness/module-0.1-exam-strategy-and-environment/) published, not yet accepted |
| [Part 1: Core Infrastructure, CNI, Services & DNS](/k8s/ckne/part1-core-service-operations/) | Domains 1 and 2 | 40% | Modules 1.1 and 1.2 published, not yet accepted |
| [Part 2: Advanced Traffic Management](/k8s/ckne/part2-advanced-traffic/) | Domain 3 | 20% | Modules 2.1, 2.2 and 2.3 published, not yet accepted |
| [Part 3: Network Security, Observability & Mock Exam](/k8s/ckne/part3-security-observability-mock/) | Domains 4 and 5, plus a timed rehearsal | 40% | Modules 3.1 and 3.2 published, not yet accepted; Module 3.3 unpublished |

Planned module numbers appear in the study map so that you can see where each topic will land. They become links when the modules are published.

## Plan Your Time by Weight

The two 25% domains, Service Networking and DNS, and Network Security and Policy, make up half of the exam. Start with Domains 1 and 2: Services, DNS and the Pod network sit under almost everything in Domains 3 to 5. With 40 hours to spend, the weights suggest about 6, 10, 8, 10 and 6 hours for Domains 1 to 5. Move hours towards the domain where you are slowest.

## Study Map

Competency names are quoted from the [CNCF curriculum](https://github.com/cncf/curriculum/blob/main/ckne/README.md). Every lesson in these tables is **not yet accepted**.

### Domain 1: Core Infrastructure and CNI (15%)

| Competency | Study today (not yet accepted) | CKNE module |
|---|---|---|
| Installing and Configuring CNI Plugins | [CNI & Cluster Networking](/k8s/cka/part3-services-networking/module-3.7-cni/), [Cilium](/platform/toolkits/infrastructure-networking/networking/module-5.1-cilium/) | [1.1](/k8s/ckne/part1-core-service-operations/module-1.1-cni-ipam-multus-and-packet-triage/), published, not yet accepted |
| Managing IPAM and Pod CIDR Allocation | [CNI & Cluster Networking](/k8s/cka/part3-services-networking/module-3.7-cni/), [Advanced Cilium](/k8s/cca/module-1.1-advanced-cilium/) | [1.1](/k8s/ckne/part1-core-service-operations/module-1.1-cni-ipam-multus-and-packet-triage/), published, not yet accepted |
| Using Linux Tools (iptables, ip, tcpdump) for Packet-level Issues | [Network Namespaces & veth](/linux/foundations/networking/module-3.3-network-namespaces/), [iptables & netfilter](/linux/foundations/networking/module-3.4-iptables-netfilter/), [Network Debugging](/linux/operations/troubleshooting/module-6.4-network-debugging/) | [1.1](/k8s/ckne/part1-core-service-operations/module-1.1-cni-ipam-multus-and-packet-triage/), published, not yet accepted |
| Troubleshooting Pod Connectivity (DNS, pod-to-pod) | [Network Troubleshooting](/k8s/cka/part5-troubleshooting/module-5.5-networking/), [Cluster Networking Data Path](/k8s/cka/part3-services-networking/module-3.8-cluster-networking-data-path/) | [1.1](/k8s/ckne/part1-core-service-operations/module-1.1-cni-ipam-multus-and-packet-triage/), published, not yet accepted |
| Configuring Multi-interface Pods | [Multus CNI](/platform/toolkits/infrastructure-networking/networking/module-5.8-multus/) | [1.1](/k8s/ckne/part1-core-service-operations/module-1.1-cni-ipam-multus-and-packet-triage/), published, not yet accepted |

### Domain 2: Service Networking and DNS (25%)

| Competency | Study today (not yet accepted) | CKNE module |
|---|---|---|
| Configuring L4 Services | [Services Deep-Dive](/k8s/cka/part3-services-networking/module-3.1-services/) | [1.2](/k8s/ckne/part1-core-service-operations/module-1.2-kube-proxy-coredns-endpoints-and-gateway-api/), published, not yet accepted |
| Understanding kube-proxy and CNI Alternatives | [Cluster Networking Data Path](/k8s/cka/part3-services-networking/module-3.8-cluster-networking-data-path/), [Cilium](/platform/toolkits/infrastructure-networking/networking/module-5.1-cilium/) | [1.2](/k8s/ckne/part1-core-service-operations/module-1.2-kube-proxy-coredns-endpoints-and-gateway-api/), published, not yet accepted |
| Customizing coreDNS for Services | [DNS & CoreDNS](/k8s/cka/part3-services-networking/module-3.3-dns/), [DNS Deep Dive](/platform/toolkits/infrastructure-networking/networking/module-5.3-dns-deep-dive/) | [1.2](/k8s/ckne/part1-core-service-operations/module-1.2-kube-proxy-coredns-endpoints-and-gateway-api/), published, not yet accepted |
| Troubleshooting Service Network Traffic | [Service Troubleshooting](/k8s/cka/part5-troubleshooting/module-5.6-services/) | [1.2](/k8s/ckne/part1-core-service-operations/module-1.2-kube-proxy-coredns-endpoints-and-gateway-api/), published, not yet accepted |
| Configuring Pod Endpoint Availability | [Endpoints & EndpointSlices](/k8s/cka/part3-services-networking/module-3.2-endpoints/), [Application Probes](/k8s/ckad/part3-observability/module-3.1-probes/) | [1.2](/k8s/ckne/part1-core-service-operations/module-1.2-kube-proxy-coredns-endpoints-and-gateway-api/), published, not yet accepted |
| Managing Traffic with the Gateway API (Gateway, HTTPRoutes) | [Gateway API](/k8s/cka/part3-services-networking/module-3.5-gateway-api/) | [1.2](/k8s/ckne/part1-core-service-operations/module-1.2-kube-proxy-coredns-endpoints-and-gateway-api/), published, not yet accepted |

### Domain 3: Advanced Traffic Management (20%)

| Competency | Study today (not yet accepted) | CKNE module |
|---|---|---|
| Optimizing LLM Traffic | [Serving LLMs at Scale](/platform/disciplines/data-ai/ai-infrastructure/module-1.5-llm-serving/) covers why long LLM requests change timeouts, retries and draining, and why model variants need explicit routes. Module 2.1 practises routing that reacts to inference load | [2.1](/k8s/ckne/part2-advanced-traffic/module-2.1-optimizing-llm-traffic/), published, not yet accepted |
| Implementing Routing to Expose Networks | [BGP & Routing for Kubernetes](/on-premises/networking/module-3.2-bgp-routing/), [MetalLB](/platform/toolkits/infrastructure-networking/networking/module-5.4-metallb/) | [2.2](/k8s/ckne/part2-advanced-traffic/module-2.2-external-routing-and-egress-gateways/), published, not yet accepted |
| Configuring Egress Gateways for Cluster Exit Traffic | Egress sections in [Advanced Cilium](/k8s/cca/module-1.1-advanced-cilium/) and [Istio Traffic Management](/k8s/ica/module-1.2-istio-traffic-management/) | [2.2](/k8s/ckne/part2-advanced-traffic/module-2.2-external-routing-and-egress-gateways/), published, not yet accepted |
| Implementing Cross Cluster Service Discovery and Load Balancing | [Multi-Cluster & Hybrid Networking](/platform/disciplines/reliability-security/networking/module-1.5-multi-cluster-networking/), [Advanced Cilium](/k8s/cca/module-1.1-advanced-cilium/), [Cross-Cluster & Cross-Region Networking](/cloud/advanced-operations/module-8.3-cross-cluster-networking/) | [2.3](/k8s/ckne/part2-advanced-traffic/module-2.3-cross-cluster-discovery-and-load-balancing/), published, not yet accepted |

### Domain 4: Network Security and Policy (25%)

| Competency | Study today (not yet accepted) | CKNE module |
|---|---|---|
| Securing Traffic with Network Policies | [CKA Network Policies](/k8s/cka/part3-services-networking/module-3.6-network-policies/), then [CKS Network Policies Deep Dive](/k8s/cks/part1-cluster-setup/module-1.1-network-policies/) | [3.1](/k8s/ckne/part3-security-observability-mock/module-3.1-gateway-tls-encryption-and-pod-authn-authz/), published, not yet accepted |
| Implementing Node and Pod Level Encryption | [Pod-to-Pod Encryption](/k8s/cks/part4-microservice-vulnerabilities/module-4.5-pod-to-pod-encryption/) | [3.1](/k8s/ckne/part3-security-observability-mock/module-3.1-gateway-tls-encryption-and-pod-authn-authz/), published, not yet accepted |
| Managing TLS Certificates for Gateway API | [Gateway API](/k8s/cka/part3-services-networking/module-3.5-gateway-api/) and [cert-manager](/platform/toolkits/infrastructure-networking/platforms/module-7.3-cert-manager/) | [3.1](/k8s/ckne/part3-security-observability-mock/module-3.1-gateway-tls-encryption-and-pod-authn-authz/), published, not yet accepted |
| Implementing Pod-level Authentication and Authorization | [Istio Security & Troubleshooting](/k8s/ica/module-1.3-istio-security-troubleshooting/), [SPIFFE/SPIRE](/platform/toolkits/security-quality/security-tools/module-4.8-spiffe-spire/) | [3.1](/k8s/ckne/part3-security-observability-mock/module-3.1-gateway-tls-encryption-and-pod-authn-authz/), published, not yet accepted |

### Domain 5: Observability (15%)

| Competency | Study today (not yet accepted) | CKNE module |
|---|---|---|
| Analyzing Network Health Using Metrics | [Prometheus](/platform/toolkits/observability-intelligence/observability/module-1.1-prometheus/), [PromQL Deep Dive](/k8s/pca/module-1.1-promql-deep-dive/), [Hubble](/platform/toolkits/observability-intelligence/observability/module-1.7-hubble/) | [3.2](/k8s/ckne/part3-security-observability-mock/module-3.2-network-metrics-tracing-and-traffic-auditing/), published, not yet accepted |
| Troubleshooting End-to-End Network Performance with Tracing | [Istio Observability](/k8s/ica/module-1.4-istio-observability/), [Distributed Tracing](/platform/toolkits/observability-intelligence/observability/module-1.5-tracing/) | [3.2](/k8s/ckne/part3-security-observability-mock/module-3.2-network-metrics-tracing-and-traffic-auditing/), published, not yet accepted |
| Auditing Traffic with Logs | [Hubble](/platform/toolkits/observability-intelligence/observability/module-1.7-hubble/) for flow records, [Istio Observability](/k8s/ica/module-1.4-istio-observability/) for Envoy access logs | [3.2](/k8s/ckne/part3-security-observability-mock/module-3.2-network-metrics-tracing-and-traffic-auditing/), published, not yet accepted |

The last competency is about network traffic. Kubernetes API server audit logs, which CKS teaches, record API requests and do not cover it.

## Exam Knowledge or Example Tool?

The competencies name some tools directly: `iptables`, `ip`, `tcpdump`, kube-proxy, CoreDNS and the Gateway API. Learn those well enough to use them without a lesson open.

The Linux Foundation also lists Istio, Cilium, Envoy, Gateway API, Hubble, Prometheus, Helm, Jaeger and cert-manager as "examples of what may be included". It adds that "you will NOT be tested on deep, tool-specific knowledge unless it is referenced in the domains and competencies". For those, learn what the tool does and how to find an answer in its documentation.

Other tools in the linked lessons, such as Multus and MetalLB, are KubeDojo's examples for a competency. The Linux Foundation does not name them on its CKNE list. Study the idea they show: a second Pod interface, or a Service address announced to the network.

## Labs You Can Run Now

These browser labs belong to the linked lessons. They were not built for CKNE, and dedicated CKNE labs are not published yet.

| Practise | Labs |
|---|---|
| Domain 1 | [CNI](https://killercoda.com/kubedojo/scenario/cka-3.7-cni), [network namespaces](https://killercoda.com/kubedojo/scenario/linux-3.3-network-namespaces), [iptables](https://killercoda.com/kubedojo/scenario/linux-3.4-iptables), [network debugging](https://killercoda.com/kubedojo/scenario/linux-6.4-network-debugging), [cluster network faults](https://killercoda.com/kubedojo/scenario/cka-5.5-networking) |
| Domain 2 | [Services](https://killercoda.com/kubedojo/scenario/cka-3.1-services), [endpoints](https://killercoda.com/kubedojo/scenario/cka-3.2-endpoints), [DNS](https://killercoda.com/kubedojo/scenario/cka-3.3-dns), [Gateway API](https://killercoda.com/kubedojo/scenario/cka-3.5-gateway-api), [Service faults](https://killercoda.com/kubedojo/scenario/cka-5.6-services) |
| Domain 4 | [CKA network policies](https://killercoda.com/kubedojo/scenario/cka-3.6-network-policies), [CKS network policies](https://killercoda.com/kubedojo/scenario/cks-1.1-network-policies) |

## Related Certifications

The Linux Foundation suggests earning CKA first or alongside CKNE, and says that pairing CKNE with CCA or ICA deepens networking and service mesh skills. See our [CKA](/k8s/cka/), [CCA](/k8s/cca/) and [ICA](/k8s/ica/) tracks.

## Sources

All pages were checked on 2026-12-20.

- [CNCF CKNE curriculum](https://github.com/cncf/curriculum/blob/main/ckne/README.md): domains, weights, competency names and "It assumes CKA-level Kubernetes administration skills."
- [Linux Foundation: Important Instructions: CKNE](https://docs.linuxfoundation.org/tc-docs/certification/important-instructions-ckne): "The exams consist of 15-20 performance-based tasks."; "Candidates have 2 hours to complete the CKNE exam."; "The CKNE environment is currently running Kubernetes v{{exam-version ckne}}"; "The CKNE exam environment will be aligned with the most recent K8s minor version within approximately 4 to 8 weeks of the K8s release date."; the featured tools list, introduced as "examples of what may be included in the CKNE exam".
- [Linux Foundation: Frequently Asked Questions: CKNE](https://docs.linuxfoundation.org/tc-docs/certification/frequently-asked-questions-ckne): "a score of 67% or above must be earned to pass"; "CKNE Certification is valid for 2 years."; "CKNE Exam tasks are available in English."; "you will receive access to an exam simulator, provided by Killer.sh"; "Candidates will have two simulation attempts (per exam registration). Each attempt grants 36 hours of access starting from the time of activation."
- [Linux Foundation: CKNE product page](https://training.linuxfoundation.org/certification/certified-kubernetes-network-engineer-ckne/): "There are no pre-requisites for this exam."; "This exam is an online, proctored, performance-based test that requires solving multiple tasks from within a Linux-based remote desktop"; "CKNE assumes CKA-level Kubernetes administration skills, so earning your CKA first, or alongside, builds a strong foundation. Pairing CKNE with CCA or ICA deepens your networking and service mesh specialization."
- [CNCF: Kubestronaut FAQ](https://www.cncf.io/training/kubestronaut/kubestronaut-faq/): "Starting February 15, 2027, CKNE will be added to the Kubestronaut eligibility requirement."
- [CNCF: Kubestronaut program](https://www.cncf.io/training/kubestronaut/): "will be required to earn Kubestronaut or Golden Kubestronaut status".
