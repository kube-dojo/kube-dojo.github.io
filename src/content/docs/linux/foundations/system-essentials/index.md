---
title: "System Essentials"
sidebar:
  order: 0
---
> **How a Linux system is built: the kernel, the processes it runs, the files it holds, and the rules about who may do what.**

## Overview

In [Everyday Use](../everyday-use/) you learned to work on a Linux machine. This section explains what happens underneath. You need that when a command fails for a reason that its error message does not explain, and it is the base for containers and Kubernetes nodes later on.

## Modules

Take the modules in order. Each one uses ideas from the one before it.

| # | Module | Description | Time |
|---|--------|-------------|------|
| 1.1 | [Module 1.1: Kernel & Architecture](module-1.1-kernel-architecture/) | Kernel space and user space, system calls, the boot sequence, kernel modules, why containers share a kernel | 140–170 min |
| 1.2 | [Module 1.2: Processes & systemd](module-1.2-processes-systemd/) | PIDs, process lifecycle, signals, systemctl, units | 90–120 min |
| 1.3 | [Module 1.3: Filesystem Hierarchy](module-1.3-filesystem-hierarchy/) | /etc, /var, /proc, /sys, inodes, mount points | 80–110 min |
| 1.4 | [Module 1.4: Users & Permissions](module-1.4-users-permissions/) | UIDs, groups, rwx, setuid, sudo, least privilege | 80–110 min |

The times are planning estimates from the four module headers, not measured completion times. Together they give **390–510 minutes (about 6 hours 30 minutes–8 hours 30 minutes)**.

## Which Module Answers Your Question?

| You see this | Start with |
|---|---|
| A machine does not boot, or a container works on one node and not on another | [1.1](module-1.1-kernel-architecture/) |
| A process hangs, does not stop, or does not come back after a reboot | [1.2](module-1.2-processes-systemd/) |
| You do not know where a program keeps its configuration, data, or logs | [1.3](module-1.3-filesystem-hierarchy/) |
| `Permission denied` for a file or directory | [1.4](module-1.4-users-permissions/) |

## Prerequisites

- [Everyday Use](../everyday-use/) — Shell commands, navigation, process tools, and daily workflows
- A Linux machine that you may break and rebuild, with `sudo`. A virtual machine is the best choice: Modules 1.1 and 1.2 read the boot log, load a kernel module, and create services.

## Key Takeaways

After this section, you can explain:

1. What the kernel does for every program, and why containers share it
2. How processes start and stop, and how systemd manages them
3. Where Linux keeps configuration, data, and live system state
4. How users and permissions limit what a process may do

## Related Sections

- **Next**: [Container Primitives](../container-primitives/) — Apply these concepts to containerization
