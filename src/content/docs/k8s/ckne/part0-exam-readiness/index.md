---
title: "Part 0: Exam Readiness"
sidebar:
  order: 10
  label: "Part 0: Exam Readiness"
---

Part 0 prepares you for the way CKNE works before you study its topics. You will plan your time, practise moving between exam hosts, and learn where the allowed documentation holds the answers you need.

## Modules

| Module | Description | Status |
|---|---|---|
| [Module 0.1: CKNE Exam Strategy, Environment & Allowed Docs](/k8s/ckne/part0-exam-readiness/module-0.1-exam-strategy-and-environment/) | Fault triage by network layer, the host workflow, pacing and documentation lookup, with a local triage drill | Published, not yet accepted |

Module 0.1 builds on two CKA lessons, [Module 0.5: Exam Strategy - Three-Pass Method](/k8s/cka/part0-environment/module-0.5-exam-strategy/) for pacing and [Module 0.4: kubernetes.io Navigation](/k8s/cka/part0-environment/module-0.4-k8s-docs/) for searching the Kubernetes documentation. Both were written for CKA and are not yet accepted, so use the rules below where the two exams differ.

## CKNE Exam Rules at a Glance

> **As of 2026-12-20.** Recheck the [official instructions](https://docs.linuxfoundation.org/tc-docs/certification/important-instructions-ckne) before exam day.

- **You work on designated hosts.** Each task tells you which host to reach with `ssh`. Finish the task, then `exit` to the base system before you start the next one. Nested SSH is not supported.
- **The base system has no task tools.** `kubectl` with its `k` alias, `yq`, `curl`, `wget` and `man` are on the SSH hosts.
- **The allowed documentation differs from the CKA's, and you read it only in the exam's own browser.** Open the allowed sites in the browser inside the exam's remote desktop, never in a browser on your own computer: no other applications or browser windows may run. The allowed sites are the [Kubernetes documentation](https://kubernetes.io/docs/) and [blog](https://kubernetes.io/blog/), the [Cilium documentation](https://docs.cilium.io/), the [Istio documentation](https://istio.io/latest/docs/), and the links in each task's Quick Reference box. Unlike the CKA list, it has no Helm or Gateway API site. Do not open external search results. The host model above is the same one the CKA and CKAD instructions describe.
- **Time is short.** You have 2 hours for 15-20 tasks, which is 6 to 8 minutes per task on average.

## Readiness Checklist

Start Part 1 when you can do each of these without a lesson open:

- [ ] Say which layer a fault belongs to: Pod network, Service, DNS, policy or gateway.
- [ ] Reach a node, become root, and show its interfaces, routes and `iptables` rules.
- [ ] Create a Deployment, a Service and a NetworkPolicy, then prove which traffic is allowed.
- [ ] Find a working example in the Kubernetes, Cilium and Istio documentation in about a minute each.
- [ ] Stop working on a stuck task, note where you were, and move on.

The one-minute lookup is our practice target, not an exam rule. If the second or third item is hard, return to [CKA Part 3](/k8s/cka/part3-services-networking/) first. Go back to the [CKNE study map](/k8s/ckne/) to choose lessons by domain.

## Sources

The CKNE pages were checked on 2026-12-20 and the CKA comparison on 2026-12-21.

- [Linux Foundation: Important Instructions: CKNE](https://docs.linuxfoundation.org/tc-docs/certification/important-instructions-ckne): "You must complete each task in this exam on a designated host."; "Once you have completed a task, exit the SSH session to return to the base system (hostname base)."; "Nested ssh is not supported"; "all SSH hosts have the following additional command-line tools pre-installed and pre-configured", listed as "kubectl with k alias and Bash autocompletion", "yq for YAML processing", "curl and wget for testing web services" and "man and man pages for further documentation"; "The base system (hostname base) does not have any of the above tools pre-installed"; "Candidates are not allowed to have other applications or browser windows running except the one on which the Exam is being shown."; "The exams consist of 15-20 performance-based tasks."; "Candidates have 2 hours to complete the CKNE exam."
- [Linux Foundation: Resources Allowed](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed#certified-kubernetes-network-engineer-ckne): "Use the browser within the VM to access the following"; the CKNE documentation list; "Task-specific documentation provided in the Quick Reference box"; "you must not open external search results". Its CKA and CKAD section lists "Helm Documentation https://helm.sh/docs" and "CKA only: Gateway API Documentation https://gateway-api.sigs.k8s.io".
- [Linux Foundation: Important Instructions: CKA and CKAD](https://docs.linuxfoundation.org/tc-docs/certification/tips-cka-and-ckad): the same designated-host model, "Nested ssh is not supported" and the bare base system.
