---
title: "Networking"
sidebar:
  order: 0
---
> **Find where a Linux connection fails, from the host route to the firewall.**

## Overview

An application can't reach a server by name. Which route would Linux use for the server's IP address? Does the application resolve the name to that address? If the connection works from the host but fails inside a network namespace, what changes when you run the same checks there?

Work through Modules 3.1–3.4 in order on Linux. You can complete the host exercises without a live Kubernetes cluster or prior Kubernetes vocabulary. Save the optional Service examples for after you've traced the Linux packet path.

## Prerequisites

- **Host skills.** Be comfortable using a Linux shell and inspecting processes. Review [System Essentials](../system-essentials/) if needed. Before 3.3, complete Module 2.1 on Linux namespaces in [Container Primitives](../container-primitives/).
- **Practice environment.** Use a disposable Linux lab or VM. The basic route and DNS lookups in 3.1 and 3.2 need no `sudo`. The packet capture in 3.1 and optional DNS cache flush in 3.2 use `sudo`.
- **Privileged labs.** You'll need `sudo` for 3.3 and 3.4. The 3.3 walkthrough uses a disposable Ubuntu 24.04 VM and changes host forwarding. The firewall rules in 3.4 can interrupt remote access.

## Modules

| # | Module | What to check | Time |
|---|--------|-------------|------|
| 3.1 | [Module 3.1: TCP/IP Essentials](module-3.1-tcp-ip-essentials/) | List host addresses with `ip -br addr`. Use `ip route get` to identify the source address and outgoing interface for a destination. | 80–110 min |
| 3.2 | [Module 3.2: DNS in Linux](module-3.2-dns-linux/) | Compare the system lookup (`getent hosts`) with a direct DNS query (`dig`). If they disagree, check the host's lookup order and local overrides. | 80–110 min |
| 3.3 | [Module 3.3: Network Namespaces & veth](module-3.3-network-namespaces/) | Check the route inside the namespace. Trace the veth pair and verify that the host end belongs to the expected bridge. | 140–170 min |
| 3.4 | [Module 3.4: iptables & netfilter](module-3.4-iptables-netfilter/) | Read `iptables` rules and counters to see which rules match traffic. Trace how NAT changes the destination. | 80–110 min |

These are planning estimates copied from the four module headers, not measured learner completion times. Their arithmetic gives an aggregate range of **380–500 minutes (about 6 hours 20 minutes–8 hours 20 minutes)**; individual setup, reading, and practice time will vary.

## Why This Section Matters

Suppose the route inside the namespace looks right, but a ping to a peer on the same subnet fails. A veth interface can be up even if its host end never joined the bridge. Use `bridge link` as shown in 3.3 to check membership before changing firewall rules.

### Optional Kubernetes Service troubleshooting

Read these as worked examples or use `kubectl` with a running cluster for the live checks. Pod networking varies by cluster. The lab's veth pairs and bridge illustrate one Linux setup.

- **A Pod can't resolve the Service name.** Return to 3.2, Task 4, to query cluster DNS from a Pod and inspect its `/etc/resolv.conf`.
- **The name resolves, but the connection fails.** In 3.4, Part 4, look for the Service's ClusterIP in the node's NAT rules. This example needs access to a Linux node where kube-proxy uses `iptables`. Other Service implementations may have different rules.

## Key Takeaways

A route tells you where Linux would send a packet. A DNS lookup can tell you which address to try. Neither proves that the packet crossed the bridge or passed a filter. Check the route where the application runs, then follow the links and look for matching rule counters.

## Related Sections

- **Previous**: [Container Primitives](../container-primitives/)
- **Next**: [Security/Hardening](../../security/hardening/)
- **Applies to**: Troubleshooting Linux hosts, network namespaces and, optionally, Pods on Linux nodes
