---
title: "Part 1: Core Infrastructure, CNI, Services & DNS"
sidebar:
  order: 20
  label: "Part 1: Core Infrastructure"
---
Part 1 covers the first two domains of the CKNE curriculum: **Core Infrastructure and CNI** (15% of the exam) and **Service Networking and DNS** (25%). Together they are 40% of the exam, and the later domains build on them. An egress gateway, a network policy or a trace only makes sense once Pods have addresses, a working datapath and reachable Services.

It is for you if you can already administer a cluster at CKA level, which the CNCF curriculum assumes too, and want to know what happens underneath a Service when it breaks. After Part 1 you should be able to follow one request from a Pod, through DNS and a Service, to another Pod, and say at which step it stopped. New to the exam itself? Start with [Part 0: Exam Readiness](/k8s/ckne/part0-exam-readiness/), which covers the exam's hosts, rules and pacing.

## Modules

Take them in order: Module 1.2 lists Module 1.1 as a prerequisite.

| # | Module | Competencies | Time (estimate) | Status |
|---|--------|--------------|------|--------|
| 1.1 | [CNI Configuration, IPAM, Multus & Packet-Level Triage](module-1.1-cni-ipam-multus-and-packet-triage/) | Installing and configuring CNI plugins; managing IPAM and Pod CIDR allocation; Linux tools for packet-level issues; troubleshooting Pod connectivity; multi-interface Pods | 60-75 min reading, about 45 min lab | Published |
| 1.2 | [kube-proxy Replacement, CoreDNS, Endpoint Availability & Gateway API](module-1.2-kube-proxy-coredns-endpoints-and-gateway-api/) | L4 Services; kube-proxy and its alternatives; CoreDNS customization; Service troubleshooting; Pod endpoint availability; Gateway API | 60-75 min reading, about 45 min lab | Published |

The times are planning estimates from the module headers. They leave out cluster creation and image pulls.

Each module explains the mechanism first, asks you to predict what a change or a fault will do, and ends with a quiz and a hands-on lab. You run the lab on your own machine, on a Kubernetes cluster that kind builds from containers. On the exam you reach the task's host over SSH instead, so each module has a table that separates the lab's kind-only steps from what you would do on the exam. Each lab has also been run from start to finish on a hosted Linux runner.

## Are You Ready for Module 1.1?

Try these three without opening a lesson:

- Say who gives a Pod its IP address, and where a node keeps the CNI configuration that the container runtime loads.
- Explain why a request to a Service's ClusterIP can fail while a request to the Pod's own IP works.
- Find a Pod's network interface from the node it runs on.

If one of them stops you, read the lesson that covers it first. If all three are easy, start Module 1.1.

| Before | Refresh this | For |
|---|---|---|
| 1.1 | [CKA 3.7: CNI & Cluster Networking](/k8s/cka/part3-services-networking/module-3.7-cni/) | The CNI contract and the runtime's configuration directory |
| 1.1 | [CKA 3.8: Cluster Networking Data Path](/k8s/cka/part3-services-networking/module-3.8-cluster-networking-data-path/) | The path from DNS through Service translation to a Pod |
| 1.1 | [Linux 3.3: Network Namespaces & veth](/linux/foundations/networking/module-3.3-network-namespaces/) | The Linux objects a Pod's network is built from |
| 1.1 | [CKA 1.3: Helm](/k8s/cka/part1-cluster-architecture/module-1.3-helm/) | Installing a chart with your own values |
| 1.2 | [CKA 3.1: Services Deep-Dive](/k8s/cka/part3-services-networking/module-3.1-services/) | Service types, selectors and ports |
| 1.2 | [CKA 3.3: DNS & CoreDNS](/k8s/cka/part3-services-networking/module-3.3-dns/) | How a Service name resolves |
| 1.2 | [CKA 3.5: Gateway API](/k8s/cka/part3-services-networking/module-3.5-gateway-api/) | `Gateway` and `HTTPRoute` objects |

## When You Finish

You are ready to move on when you can do these from an empty terminal, with only the documentation the exam allows:

- [ ] Repair a node whose Pods are stuck in `ContainerCreating` because of its CNI configuration, and show the evidence that led you there.
- [ ] Give a Pod a second network interface and prove that traffic uses it.
- [ ] Decide from evidence whether a failing Service is a DNS, selector, endpoint or datapath problem.
- [ ] Route an HTTP path through a `Gateway` and explain its status conditions.

Then go on to [Part 2: Advanced Traffic Management](/k8s/ckne/part2-advanced-traffic/), or return to the [CKNE study map](/k8s/ckne/) to choose by domain.

## Sources

Checked on 2026-12-22. The exam runs Kubernetes {{exam-version ckne}}.

- [CNCF CKNE curriculum](https://github.com/cncf/curriculum/blob/main/ckne/README.md): the domain names and weights, the competencies, and "It assumes CKA-level Kubernetes administration skills."
- [Linux Foundation: Important Instructions: CKNE](https://docs.linuxfoundation.org/tc-docs/certification/important-instructions-ckne): the exam's Kubernetes version, and "An infobox at the start of each task provides you with instructions to ssh" into that task's host.
- [Linux Foundation: Resources Allowed](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed#certified-kubernetes-network-engineer-ckne): the documentation you may use.
