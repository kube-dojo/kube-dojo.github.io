---
title: "LFCS Learning Path"
sidebar:
  order: 1
  label: "LFCS"
---
> **Linux Foundation Certified System Administrator** - Performance-based Linux sysadmin certification

## About LFCS

The LFCS is a **performance-based (hands-on) exam** that validates practical Linux system administration skills. It has no Kubernetes tasks, but it does go beyond the classic basics: the official list includes container engines, virtual machines with libvirt, SELinux, Git and SSL certificates.

| Aspect | Details |
|--------|---------|
| **Format** | Performance-based (hands-on CLI tasks) |
| **Tasks and time** | 17-20 tasks in 2 hours |
| **Passing Score** | 67% |
| **Cost** | $445 (includes one free retake) |
| **Validity** | 2 years |
| **Distribution** | Independent of distribution-specific tasks; you no longer choose a platform |
| **Allowed during the exam** | Man pages, documents installed by the distribution such as `/usr/share`, and the distribution's own packages |
| **Practice** | Two Killer.sh simulator attempts per exam registration, 36 hours of access each |

Checked on 2026-12-23 against the [Linux Foundation LFCS page](https://training.linuxfoundation.org/certification/linux-foundation-certified-sysadmin-lfcs/) and the [LFCS exam instructions](https://docs.linuxfoundation.org/tc-docs/certification/instructions-lfcs-and-lfce). Check them again before you book.

> **Important**: This is NOT a Kubernetes certification. It lives under `docs/k8s/` for organizational purposes alongside other Linux Foundation certs, but most of the content is in our [Linux Deep Dive Track](../../linux/).

---

## Why LFCS?

- **Foundation for everything** — Solid Linux skills make Kubernetes, DevOps, and SRE work dramatically easier
- **Performance-based** — Like CKA/CKAD/CKS, you prove skills by doing, not by picking answers
- **Career differentiator** — Many "DevOps engineers" can't troubleshoot a Linux box. You won't be one of them
- **Gateway cert** — Builds confidence for CKA/CKAD hands-on exam format

---

## Exam-Prep Modules

| # | Module |
|---|--------|
| 1.1 | [LFCS Exam Strategy and Workflow](./module-1.1-exam-strategy-and-workflow/) |
| 1.2 | [LFCS Essential Commands Practice](./module-1.2-essential-commands-practice/) |
| 1.3 | [LFCS Running Systems and Networking Practice](./module-1.3-running-systems-and-networking-practice/) |
| 1.4 | [LFCS Storage, Services, and Users Practice](./module-1.4-storage-services-and-users-practice/) |
| 1.5 | [LFCS Full Mock Exam](./module-1.5-full-mock-exam/) |

---

## LFCS Domains & KubeDojo Coverage

| Domain | Weight |
|--------|--------|
| Operations Deployment | 25% |
| Networking | 25% |
| Storage | 20% |
| Essential Commands | 20% |
| Users and Groups | 10% |

The tables below list every official competency and say how well KubeDojo prepares you for it:

- **Taught**: a page explains it and has you practice it or shows the commands.
- **Partly**: a page covers some of it. The note says what is missing.
- **Not taught yet**: use the resource in [Topics to study elsewhere](#topics-to-study-elsewhere).

### Operations Deployment (25%)

| Official competency | Where to study | Status |
|---------------------|----------------|--------|
| Configure kernel parameters, persistent and non-persistent | [4.1 Kernel Hardening](../../linux/security/hardening/module-4.1-kernel-hardening/) | Taught |
| Diagnose, identify, manage, and troubleshoot processes and services | [1.2 Processes & systemd](../../linux/foundations/system-essentials/module-1.2-processes-systemd/), [LFCS 1.3](./module-1.3-running-systems-and-networking-practice/) | Taught |
| Manage or schedule jobs for executing commands | [8.4 Scheduling & Backups](../../linux/operations/module-8.4-scheduling-backups/), [LFCS 1.3](./module-1.3-running-systems-and-networking-practice/) | Taught |
| Search for, install, validate, and maintain software packages or repositories | [8.3 Package & User Management](../../linux/operations/module-8.3-package-user-management/) | Taught |
| Recover from hardware, operating system, or filesystem failures | [1.2 Processes & systemd](../../linux/foundations/system-essentials/module-1.2-processes-systemd/) (rescue mode, GRUB2), [8.1 Storage Management](../../linux/operations/module-8.1-storage-management/) (RAID, missing mounts) | Partly: no filesystem repair exercise |
| Manage Virtual Machines (libvirt) | - | Not taught yet |
| Configure container engines, create and manage containers | [Docker Fundamentals](../../prerequisites/cloud-native-101/module-1.2-docker-fundamentals/) | Partly: no engine configuration |
| Create and enforce MAC using SELinux | [4.3 SELinux](../../linux/security/hardening/module-4.3-selinux/) | Taught; no LFCS exercise yet |

### Networking (25%)

| Official competency | Where to study | Status |
|---------------------|----------------|--------|
| Configure IPv4 and IPv6 networking and hostname resolution | [3.1 TCP/IP Essentials](../../linux/foundations/networking/module-3.1-tcp-ip-essentials/), [3.2 DNS in Linux](../../linux/foundations/networking/module-3.2-dns-linux/), [8.2 Network Administration](../../linux/operations/module-8.2-network-administration/) | Taught |
| Set and synchronize system time using time servers | [8.2 Network Administration](../../linux/operations/module-8.2-network-administration/) | Taught |
| Monitor and troubleshoot networking | [6.4 Network Debugging](../../linux/operations/troubleshooting/module-6.4-network-debugging/) | Taught |
| Configure the OpenSSH server and client | [8.2 Network Administration](../../linux/operations/module-8.2-network-administration/), [LFCS 1.3](./module-1.3-running-systems-and-networking-practice/) (client) | Taught |
| Configure packet filtering, port redirection, and NAT | [3.4 iptables & netfilter](../../linux/foundations/networking/module-3.4-iptables-netfilter/), [8.2 Network Administration](../../linux/operations/module-8.2-network-administration/) | Taught |
| Configure static routing | [LFCS 1.3](./module-1.3-running-systems-and-networking-practice/) | Taught |
| Configure bridge and bonding devices | [8.2 Network Administration](../../linux/operations/module-8.2-network-administration/) | Taught |
| Implement reverse proxies and load balancers | [Load balancing for bare metal](../../on-premises/networking/module-3.3-load-balancing/) (HAProxy) | Partly: written for clusters, not for a single Linux host |

### Storage (20%)

| Official competency | Where to study | Status |
|---------------------|----------------|--------|
| Configure and manage LVM storage | [8.1 Storage Management](../../linux/operations/module-8.1-storage-management/), [LFCS 1.4](./module-1.4-storage-services-and-users-practice/) | Taught |
| Manage and configure the virtual file system | [1.3 Filesystem Hierarchy](../../linux/foundations/system-essentials/module-1.3-filesystem-hierarchy/) | Taught |
| Create, manage, and troubleshoot filesystems | [8.1 Storage Management](../../linux/operations/module-8.1-storage-management/) | Taught |
| Use remote filesystems and network block devices | [8.1 Storage Management](../../linux/operations/module-8.1-storage-management/) (NFS) | Partly: no network block devices |
| Configure and manage swap space | [8.1 Storage Management](../../linux/operations/module-8.1-storage-management/) | Taught |
| Configure filesystem automounters | [8.1 Storage Management](../../linux/operations/module-8.1-storage-management/) | Taught |
| Monitor storage performance | [5.4 I/O Performance](../../linux/operations/performance/module-5.4-io-performance/) | Taught |

### Essential Commands (20%)

| Official competency | Where to study | Status |
|---------------------|----------------|--------|
| Basic Git Operations | [Git Basics](../../prerequisites/zero-to-terminal/module-0.6-git-basics/) | Taught |
| Create, configure, and troubleshoot services | [1.2 Processes & systemd](../../linux/foundations/system-essentials/module-1.2-processes-systemd/), [LFCS 1.4](./module-1.4-storage-services-and-users-practice/) | Taught |
| Monitor and troubleshoot system performance and services | [5.1 The USE Method](../../linux/operations/performance/module-5.1-use-method/), [6.1 Systematic Troubleshooting](../../linux/operations/troubleshooting/module-6.1-systematic-troubleshooting/) | Taught |
| Determine application and service specific constraints | [2.2 Control Groups](../../linux/foundations/container-primitives/module-2.2-cgroups/), [LFCS 1.4](./module-1.4-storage-services-and-users-practice/) (resource limits) | Taught |
| Troubleshoot diskspace issues | [8.1 Storage Management](../../linux/operations/module-8.1-storage-management/) | Taught |
| Work with SSL certificates | [DNS & Certificate Infrastructure](../../on-premises/networking/module-3.4-dns-certs/) | Partly: written for clusters, not for a single Linux host |

These competencies assume that you are quick with files, text and archives. Drill those in [LFCS 1.2](./module-1.2-essential-commands-practice/).

### Users and Groups (10%)

| Official competency | Where to study | Status |
|---------------------|----------------|--------|
| Create and manage local user and group accounts | [8.3 Package & User Management](../../linux/operations/module-8.3-package-user-management/), [1.4 Users & Permissions](../../linux/foundations/system-essentials/module-1.4-users-permissions/) | Taught |
| Manage personal and system-wide environment profiles | [0.2 Environment & Permissions](../../linux/foundations/everyday-use/module-0.2-environment-permissions/) | Partly: personal profiles only; practice a file in `/etc/profile.d/` yourself |
| Configure user resource limits | [LFCS 1.4](./module-1.4-storage-services-and-users-practice/) | Taught |
| Configure and manage ACLs | [1.4 Users & Permissions](../../linux/foundations/system-essentials/module-1.4-users-permissions/) | Taught |
| Configure the system to use LDAP user and group accounts | - | Not taught yet |

### Topics to study elsewhere

The exam lists these topics, and KubeDojo does not prepare you for them well enough yet. Practice each one before exam day:

| Topic | Practice until you can | Start with |
|-------|------------------------|------------|
| Virtual machines with libvirt | define, start, stop and autostart a guest with `virsh` | [Ubuntu Server: libvirt](https://ubuntu.com/server/docs/how-to/virtualisation/libvirt/), [`virsh` manual](https://libvirt.org/manpages/virsh.html) |
| Container engines | run, inspect and remove containers, and change an engine setting | [Podman](https://docs.podman.io/en/latest/), [Docker daemon configuration](https://docs.docker.com/engine/daemon/) |
| Network block devices | attach a remote block device and mount a filesystem from it | [`nbd-client` manual](https://manpages.ubuntu.com/manpages/noble/en/man8/nbd-client.8.html) |
| Reverse proxies and load balancers | send one address to two backends and see both answer | [nginx load balancing](https://nginx.org/en/docs/http/load_balancing.html), [HAProxy](https://docs.haproxy.org/) |
| SSL certificates | create a key and a certificate, then read its names and dates | [`openssl req` manual](https://docs.openssl.org/master/man1/openssl-req/) |
| LDAP accounts | look up an LDAP user with `getent passwd` | [Ubuntu Server: SSSD with LDAP](https://ubuntu.com/server/docs/how-to/sssd/with-ldap/) |

---

## Recommended Study Order

If you are specifically preparing for LFCS, follow this sequence through our Linux track:

### Phase 1: Foundations (Week 1-2)
1. [1.1 Kernel Architecture](../../linux/foundations/system-essentials/module-1.1-kernel-architecture/)
2. [1.2 Processes & systemd](../../linux/foundations/system-essentials/module-1.2-processes-systemd/)
3. [1.3 Filesystem Hierarchy](../../linux/foundations/system-essentials/module-1.3-filesystem-hierarchy/)
4. [1.4 Users & Permissions](../../linux/foundations/system-essentials/module-1.4-users-permissions/)

### Phase 2: Networking Basics (Week 2-3)
5. [3.1 TCP/IP Essentials](../../linux/foundations/networking/module-3.1-tcp-ip-essentials/)
6. [3.2 DNS in Linux](../../linux/foundations/networking/module-3.2-dns-linux/)
7. [3.4 iptables & netfilter](../../linux/foundations/networking/module-3.4-iptables-netfilter/)

### Phase 3: Operations (Week 3-4)
8. [7.1 Bash Fundamentals](../../linux/operations/shell-scripting/module-7.1-bash-fundamentals/)
9. [7.2 Text Processing](../../linux/operations/shell-scripting/module-7.2-text-processing/)
10. [6.1 Systematic Troubleshooting](../../linux/operations/troubleshooting/module-6.1-systematic-troubleshooting/)
11. [6.2 Log Analysis](../../linux/operations/troubleshooting/module-6.2-log-analysis/)

### Phase 4: LFCS-Specific (Week 4-5)
12. [**8.1 Storage Management**](../../linux/operations/module-8.1-storage-management/) — LVM, NFS, filesystems
13. [**8.2 Network Administration**](../../linux/operations/module-8.2-network-administration/) — Firewall, NAT, bonding

`8.1` and `8.2` matter here because they are the closest thing to LFCS-dedicated bridge modules inside the broader Linux track. They take topics that appear across Linux operations generally and package them in a way that maps much more directly to exam tasks such as filesystem setup, boot persistence, firewall rules, routing, and network service configuration.

### Phase 5: Performance & Polish (Week 5-6)
14. [5.1 The USE Method](../../linux/operations/performance/module-5.1-use-method/)
15. [5.4 I/O Performance](../../linux/operations/performance/module-5.4-io-performance/)
16. [6.3 Process Debugging](../../linux/operations/troubleshooting/module-6.3-process-debugging/)

### Phase 6: Newer Exam Topics (Week 6-7)
17. [4.3 SELinux](../../linux/security/hardening/module-4.3-selinux/) — on a RHEL-family VM
18. [8.3 Package & User Management](../../linux/operations/module-8.3-package-user-management/)
19. [Topics to study elsewhere](#topics-to-study-elsewhere) — libvirt, container engines, network block devices, proxies, certificates, LDAP

---

## Exam Tips

### It's Performance-Based
Just like CKA/CKAD, you get a terminal and must complete tasks. No multiple choice. Practice by actually running commands, not by reading about them.

### Time Management
- **2 hours** for all tasks
- Use the Three-Pass Strategy:
  - **Pass 1**: Quick wins — file creation, user management, basic commands
  - **Pass 2**: Medium tasks — filesystem, systemd, networking config
  - **Pass 3**: Complex tasks — LVM, NFS, firewall rules

### Key Differences from CKA/CKAD
| Aspect | LFCS | CKA/CKAD |
|--------|------|----------|
| Topic | Linux system administration | Kubernetes |
| kubectl needed | No | Yes |
| Pass score | 67% | 66% |
| Duration | 2 hours | 2 hours |

### Practice Environment
- Use virtual machines, not containers: boot, storage, SELinux and libvirt tasks need a full system
- Practice on Ubuntu and on one RHEL-family system. The exam instructions name `apt`, `dpkg`, `dnf` and `yum`
- Vagrant + VirtualBox or Multipass are great options
- Practice in a terminal with man pages only, because you cannot look anything up on the web

---

## Resources

- [LFCS Exam Curriculum (Linux Foundation)](https://training.linuxfoundation.org/certification/linux-foundation-certified-sysadmin-lfcs/)
- [Ubuntu Server documentation](https://ubuntu.com/server/docs/)
- [KubeDojo Linux Track](../../linux/) — Our primary content source
