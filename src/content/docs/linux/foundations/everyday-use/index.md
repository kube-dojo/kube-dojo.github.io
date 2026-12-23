---
title: "Everyday Use"
sidebar:
  order: 0
  label: "Linux Everyday Use"
---
**The practical Linux skills you need before going deep.**

You can open a terminal and run basic commands. These five modules teach you to **investigate** with them: find the right line in a log, see why a command does not start, find out which process uses the memory, read what a service reported, and test a network connection step by step.

Each module explains the idea behind the tools first and ends with an exercise on your own machine. How the kernel does all this comes later, in System Essentials.

---

## Modules

| # | Module | Time | What You'll Learn |
|---|--------|------|-------------------|
| 0.1 | [The CLI Power User (Search & Streams)](module-0.1-cli-power-user/) | 70–100 min | Wildcards, redirects, pipes, `find`, `grep`, `xargs`, counting with `cut`, `sort`, `uniq` and `awk` |
| 0.2 | [Environment & Permissions (Who You Are & Where You Are)](module-0.2-environment-permissions/) | 80–110 min | $PATH, .bashrc, chmod, chown, sudo |
| 0.3 | [Process & Resource Survival Guide](module-0.3-processes-resources/) | 90–120 min | ps, top, kill, background jobs, disk usage |
| 0.4 | [Services & Logs Demystified](module-0.4-services-logs/) | 80–110 min | systemctl, journalctl, daemons |
| 0.5 | [Everyday Networking Tools](module-0.5-networking-tools/) | 70–100 min | ping, curl, ss, dig, traceroute |

These are planning estimates copied from the five module headers, not measured learner completion times. Their arithmetic gives an aggregate range of **390–540 minutes (about 6 hours 30 minutes–9 hours)**; individual setup, reading, and practice time will vary.

---

## Prerequisites

- [Zero to Terminal](../../../prerequisites/zero-to-terminal/) — the whole track
- A Linux system you may change, with an ordinary user account that can use `sudo`: a virtual machine, or [WSL](https://learn.microsoft.com/en-us/windows/wsl/install) on Windows

## Which Module First?

Take them in order. Module 0.1 teaches the pipes and `grep` searches that all later modules use. Module 0.3 requires 0.1, Module 0.4 requires 0.3, and Module 0.5 requires 0.2 and 0.4.

If you already work in a shell every day, try the exercises of 0.1 and 0.2 first. If you can solve them without the hints, start with 0.3.

## What's Next

Continue with [System Essentials](../system-essentials/). It goes below the commands: how the kernel, processes and the filesystem work. Its Module 1.4 takes the permissions from Module 0.2 further.

## Sources

Each module lists the sources for its own claims. These references cover the tools in this section:

- [Linux man-pages online](https://man7.org/linux/man-pages/index.html): the manual page for almost every command used here. On your own machine, `man find` shows the version that is installed.
- [GNU Bash Manual](https://www.gnu.org/software/bash/manual/): wildcards, redirection, pipes, startup files and aliases.
- [systemd manual pages](https://www.freedesktop.org/software/systemd/man/latest/): `systemctl` and `journalctl`.
