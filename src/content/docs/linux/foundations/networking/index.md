---
title: "Networking"
sidebar:
  order: 0
---
> **Trace a connection from a Linux process to a Kubernetes Service.**

## Overview

Suppose a Pod on a Linux node can't reach a Kubernetes Service with a cluster IP. Can the application resolve the Service name? If so, can it connect to that IP and port?

You'll use Linux routes, network namespaces and packet filters to investigate those questions. How Pods connect on and across nodes depends on the node operating system and the cluster's networking implementation. The veth pairs and bridges in these lessons illustrate one Linux setup.

## Modules

| # | Module | Description | Time |
|---|--------|-------------|------|
| 3.1 | [Module 3.1: TCP/IP Essentials](module-3.1-tcp-ip-essentials/) | OSI model, TCP vs UDP, subnetting, routing | 80–110 min |
| 3.2 | [Module 3.2: DNS in Linux](module-3.2-dns-linux/) | resolv.conf, dig, DNS debugging | 80–110 min |
| 3.3 | [Module 3.3: Network Namespaces & veth](module-3.3-network-namespaces/) | veth pairs, bridges, pod networking | 140–170 min |
| 3.4 | [Module 3.4: iptables & netfilter](module-3.4-iptables-netfilter/) | Packet filtering, NAT, kube-proxy internals | 80–110 min |

These are planning estimates copied from the four module headers, not measured learner completion times. Their arithmetic gives an aggregate range of **380–500 minutes (about 6 hours 20 minutes–8 hours 20 minutes)**; individual setup, reading, and practice time will vary.

## Why This Section Matters

Use the symptom to choose what to inspect first.

- **The Service name fails to resolve.** Compare the application's lookup with a direct query to cluster DNS for the Service's full name. Check the Pod's DNS policy and the nameservers and search domains in its `/etc/resolv.conf`.
- **The name resolves, but the connection fails.** Check the route and identify what handles the Service's virtual IP. On Linux, kube-proxy can use modes such as `iptables` or `nftables`. Some clusters use a different Service proxy.
- **Traffic passes despite a NetworkPolicy.** Check whether the network plugin enforces NetworkPolicy and whether the policy selects the intended Pods. Without an implementation that enforces it, creating the policy has no effect.

## Prerequisites

- [System Essentials](../system-essentials/) — Review processes and the filesystem before inspecting a process's resolver configuration.
- [Container Primitives](../container-primitives/) — Review namespaces before tracing traffic between them.

## Key Takeaways

After completing this section, you'll understand:

1. How TCP/IP works and how to troubleshoot connectivity
2. How to distinguish Linux application name resolution from a direct query to Kubernetes cluster DNS
3. How Linux network namespaces isolate network stacks and how veth pairs connect them
4. How to read netfilter rules in the lesson's kube-proxy `iptables` example

## Related Sections

- **Previous**: [Container Primitives](../container-primitives/)
- **Next**: [Security/Hardening](../../security/hardening/)
- **Applies to**: Troubleshooting name resolution and connectivity from Pods on Linux nodes
