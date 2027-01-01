---
title: "Module 1.3: Filesystem Hierarchy"
slug: linux/foundations/system-essentials/module-1.3-filesystem-hierarchy
citations_verified: true
revision_pending: false
sidebar:
  order: 4
lab:
  id: "linux-1.3-filesystem-hierarchy"
  url: "https://killercoda.com/kubedojo/scenario/linux-1.3-filesystem-hierarchy"
  duration: "30 min"
  difficulty: "intermediate"
  environment: "ubuntu"
---

> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 80–110 minutes (long-form read + hands-on exercise)
>
> **Prerequisites**: [Module 1.1: Kernel & Architecture](../module-1.1-kernel-architecture/) and [Module 1.2: Processes & systemd](../module-1.2-processes-systemd/)
>
> **Environment**: The commands and outputs were checked on Ubuntu 24.04. Commands that mount something need `sudo`; run them on a disposable virtual machine.

## Learning Outcomes

Upon completing this module, you will be able to:

- **Diagnose** filesystem-related incidents by interpreting the operational roles of `/etc`, `/var`, `/proc`, `/sys`, and `/dev`.
- **Evaluate** file placement decisions for persistent data, runtime state, temporary files, logs, and security-sensitive configuration.
- **Implement** repeatable techniques for locating configuration files, logs, runtime data, inode pressure, and mount details across Linux distributions.
- **Compare** how hard links, symbolic links, open files, and copy-on-write layers behave when a file is changed, replaced, or deleted.
- **Debug** failed writes and "missing" files by collecting evidence about capacity, inodes, mount options, and mount namespaces, on a host and on a Kubernetes node.

## Why This Module Matters

**Hypothetical scenario:** During a busy sale, healthy application pods are evicted from several nodes. The application code has not changed, the control plane answers, and the CPU graphs look ordinary, so the responders first read the deployment history and the network policies. The cause sits lower. An agent writes a debug log straight into a host directory under `/var/log`. The kubelet rotates the logs of containers, but it does not rotate files that a workload writes to the host itself. ([Kubernetes logging architecture](https://v1-35.docs.kubernetes.io/docs/concepts/cluster-administration/logging/)) The filesystem that holds `/var` fills up, the kubelet reports disk pressure, and evictions begin.

That kind of outage is hard to read until you know how Linux organizes the machine. The directory tree is an agreement between the kernel, the boot process, the service manager, the package manager, the container runtime, and the administrators. When `/etc` is treated like a scratchpad, configuration drift goes unnoticed. When `/var` is treated like an unlimited bucket, logs and runtime data can starve the node. When `/proc` and `/sys` are mistaken for ordinary directories, a careless write can change the running kernel.

This module teaches the hierarchy as an operational map rather than a memorization exercise. You will connect directory purpose to incident response, read virtual filesystems, reason about inodes and links, and trace how a Kubernetes 1.35 node depends on familiar Linux paths. Kubernetes examples use the short form `k`; define it once with `alias k=kubectl`.

## The Filesystem Hierarchy Standard as an Operations Contract

The [Filesystem Hierarchy Standard](https://specifications.freedesktop.org/fhs/latest/) (FHS) gives Linux distributions a shared vocabulary for where software, configuration, runtime state, and variable data should live. It does not make every distribution identical, and modern systems add compatibility symlinks or distribution-specific directories, but it gives operators a reliable first guess under pressure. If a service is misconfigured, start near `/etc`; if disk usage is growing during normal operation, look under `/var`; if the question is about the live kernel or a running process, reach for `/proc` or `/sys` before assuming the answer is stored on disk.

```mermaid
graph LR
    Root["/ (Root of everything)"] --> bin["bin/ (Essential command binaries)"]
    Root --> boot["boot/ (Boot loader files, kernel)"]
    Root --> dev["dev/ (Device files)"]
    Root --> etc["etc/ (System configuration)"]
    Root --> home["home/ (User home directories)"]
    Root --> lib["lib/ (Essential shared libraries)"]
    Root --> lib64["lib64/ (64-bit libraries)"]
    Root --> media["media/ (Removable media mount points)"]
    Root --> mnt["mnt/ (Temporary mount points)"]
    Root --> opt["opt/ (Optional/third-party software)"]
    Root --> proc["proc/ (Virtual: process information)"]
    Root --> root_dir["root/ (Root user's home directory)"]
    Root --> run["run/ (Runtime variable data)"]
    Root --> sbin["sbin/ (System binaries - admin)"]
    Root --> srv["srv/ (Service data)"]
    Root --> sys["sys/ (Virtual: kernel/device info)"]
    Root --> tmp["tmp/ (Temporary files)"]
    Root --> usr["usr/ (Secondary hierarchy)"]
    Root --> var["var/ (Variable data)"]

    usr --> usr_bin["bin/ (User commands)"]
    usr --> usr_lib["lib/ (Libraries)"]
    usr --> usr_local["local/ (Locally installed software)"]
    usr --> usr_share["share/ (Shared data)"]

    var --> var_log["log/ (Log files)"]
    var --> var_lib["lib/ (Persistent program data)"]
    var --> var_run["run/ (Runtime data -> /run)"]
```

The root directory `/` is the single visible tree, even when the machine is backed by many filesystems, memory-backed pseudo-filesystems, network mounts, and container overlays. That single tree is one reason Linux is pleasant to automate: a script can open `/etc/hosts`, a service can write `/var/lib/myapp/state.db`, and a diagnostic command can read `/proc/meminfo` without learning a new API for every storage device. The tradeoff is that the tree hides important boundaries, so you must learn which paths are persistent, which are generated by the kernel, and which are mount points that might have their own capacity and options.

The standard sorts files by two questions. Does the file change without an administrator's action (variable) or not (static)? Can one host store it for others to use (shareable) or not (unshareable)? Files that differ in either answer should live in different directories, so that they can sit on different filesystems. ([FHS 3.0, chapter 2](https://specifications.freedesktop.org/fhs/latest/filesystem.html))

| | Shareable | Unshareable |
|---|---|---|
| **Static** | `/usr`, `/opt` | `/etc`, `/boot` |
| **Variable** | `/var/mail`, `/var/spool/news` | `/var/run`, `/var/lock` |

**Pause and predict:** During normal operation, which top-level directories should change frequently and which should remain nearly static?

<details>
<summary>Check your prediction</summary>

A healthy server changes `/var`, `/run`, `/tmp`, application data, and the live trees `/proc` and `/sys`. It should not rewrite `/usr` outside package updates, and files in `/etc` should change only when somebody changes the configuration. That gives you a quick anomaly test before you run any specialized tool.
</details>

The visible path is not always the real location. Many distributions, Ubuntu among them, have merged `/bin`, `/sbin`, and `/lib` into `/usr` and keep the old paths as symbolic links so that older scripts still work:

```bash
ls -ld /bin /sbin /lib /var/run
```

```text
lrwxrwxrwx 1 root root 7 Apr 22  2024 /bin -> usr/bin
lrwxrwxrwx 1 root root 7 Apr 22  2024 /lib -> usr/lib
lrwxrwxrwx 1 root root 8 Apr 22  2024 /sbin -> usr/sbin
lrwxrwxrwx 1 root root 4 Sep  8 00:13 /var/run -> /run
```

The dates differ from machine to machine; the arrows are the point. When you investigate a path, use `ls -ld`, `readlink -f`, and `findmnt` to tell a directory, a symbolic link, and a mount point apart.

The hierarchy also helps you decide when a surprising file is actually suspicious. A binary under `/usr/bin` may be ordinary package content, while a new executable hidden under `/tmp` or a writable web directory deserves closer attention. A growing database under `/var/lib` may be expected, while the same database under `/etc` suggests a service is writing into configuration space. This is why experienced responders ask "what is the path telling me?" before they ask "what command should I run?"

## Configuration, Variable Data, and Live Kernel Views

The most common production filesystem investigations start with three questions: where is the desired configuration, where is the changing state, and what does the running kernel currently believe? `/etc`, `/var`, `/proc`, `/sys`, and `/dev` answer those questions from different angles. Learning them together matters because real incidents rarely stay in one directory; a kubelet problem might involve a file under `/etc/kubernetes`, state under `/var/lib/kubelet`, logs under `/var/log`, process details under `/proc`, and device information under `/sys`.

### `/etc` as Configuration Central

The `/etc` directory holds system-wide configuration, identity files, service defaults, boot-time mount declarations, and many node-level Kubernetes artifacts. It should be editable by administrators and configuration management, but it should not be a dumping ground for generated data. When `/etc` changes, the system's intended behavior changes, so every edit deserves a clear owner, a review path, and a rollback story. That is especially true on Kubernetes nodes, where certificates, kubelet configuration, and static pod manifests can affect cluster availability.

```mermaid
graph LR
    etc["/etc/"] --> passwd["passwd (User accounts)"]
    etc --> shadow["shadow (Password hashes)"]
    etc --> group["group (Groups)"]
    etc --> hosts["hosts (Static hostname mappings)"]
    etc --> resolv["resolv.conf (DNS resolver config)"]
    etc --> fstab["fstab (Filesystem mount table)"]
    etc --> crontab["crontab (System cron jobs)"]
    etc --> ssh["ssh/ (SSH configuration)"]
    ssh --> sshd_config["sshd_config (SSH server config)"]
    ssh --> ssh_config["ssh_config (SSH client config)"]
    etc --> systemd["systemd/ (systemd configuration)"]
    systemd --> system["system/ (System unit files)"]
    etc --> kubernetes["kubernetes/ (K8s node configuration)"]
    kubernetes --> manifests["manifests/ (Static pod manifests)"]
    kubernetes --> pki["pki/ (Certificates)"]
    kubernetes --> kubelet["kubelet.conf (Kubelet credentials for the API server)"]
    etc --> containerd["containerd/ (Container runtime config)"]
    containerd --> config_toml["config.toml"]
```

You do not need to memorize every file in `/etc`; you need a search pattern. Start with names that match the service, check what kind of file you found, and find out who owns it before you edit.

**Pause and predict:** What do you expect `file /etc/passwd /etc/hosts` to report, and which answer would make you slow down before editing?

<details>
<summary>Check your prediction</summary>

Both should be plain text (`ASCII text`). A symbolic link, a device, or binary data is not automatically wrong, but it changes your next move: inspect the link target, the owning package, and the service documentation before you replace anything.
</details>

```bash
# The first names in /etc
ls /etc | head -20

# What kind of files are these?
file /etc/passwd /etc/hosts

# Which package owns a configuration file? (Debian and Ubuntu)
dpkg -S /etc/sudoers

# Which files configure a service, and where are they?
systemctl cat systemd-journald | head -5
```

On Fedora and RHEL the package question is `rpm -qf /etc/sudoers`. A file that no package owns was created by an administrator, an installer, or another service. `systemctl cat` prints the path of every unit file and drop-in above its content, so it also shows overrides in `/etc/systemd/system`.

Name resolution on Ubuntu shows why the owner matters. `/etc/resolv.conf` looks like the list of DNS servers, but look at the file itself:

```bash
ls -l /etc/resolv.conf
grep nameserver /etc/resolv.conf
```

```text
lrwxrwxrwx 1 root root 39 Sep  8 00:13 /etc/resolv.conf -> ../run/systemd/resolve/stub-resolv.conf
nameserver 127.0.0.53
```

The file is a link into `/run`, so the next start of its owner replaces your edit. The address is not a DNS server on your network either. It is the local listener of `systemd-resolved`, which forwards the queries. `resolvectl status` shows the servers configured for each interface; the queried name and the routing domains decide which of them gets a query. ([`systemd-resolved(8)`](https://man7.org/linux/man-pages/man8/systemd-resolved.service.8.html)) `/etc` often holds only the interface, while another service owns the content.

### `/var` as the Place Where Systems Breathe

The `/var` directory contains data expected to change while the system runs: logs, caches, package databases, spool files, runtime-adjacent state, container runtime storage, kubelet state, and service data. That makes `/var` one of the first places to inspect when a machine becomes unhealthy after hours or days of normal traffic. It also makes `/var` a blast-radius boundary: isolating it on its own filesystem can prevent logs or container layers from consuming the entire root filesystem.

```mermaid
graph LR
    var["/var/"] --> log["log/ (Log files)"]
    log --> syslog["syslog (System log)"]
    log --> auth["auth.log (Authentication log)"]
    log --> kern["kern.log (Kernel log)"]
    log --> containers["containers/ (Container logs)"]
    log --> pods["pods/ (Pod logs - K8s)"]
    var --> lib["lib/ (Persistent application data)"]
    lib --> docker["docker/ (Docker data)"]
    lib --> containerd["containerd/ (containerd data)"]
    lib --> kubelet["kubelet/ (Kubelet data)"]
    kubelet --> pods_lib["pods/ (Pod volumes)"]
    lib --> etcd["etcd/ (etcd database)"]
    var --> run["run/ (Runtime data -> /run)"]
    var --> cache["cache/ (Application cache)"]
    var --> tmp["tmp/ (Temporary files)"]
```

The names `syslog`, `auth.log`, and `kern.log` are not part of the standard. On Ubuntu 24.04 they come from the `rsyslog` package, if it is installed. The package contains the rules as `/usr/share/rsyslog/50-default.conf` and puts them to work as `/etc/rsyslog.d/50-default.conf`. ([Ubuntu 24.04: files of `rsyslog`](https://packages.ubuntu.com/noble/amd64/rsyslog/filelist)) A system without `rsyslog` does not have these files; read the systemd journal with `journalctl` there.

The subdirectories differ in how you may repair them. State under `/var/lib` must survive restarts and needs a backup. Logs under `/var/log` can be rotated, shipped, and expired. A cache under `/var/cache` can be rebuilt. Temporary files under `/var/tmp` must survive a reboot, while the standard recommends that `/tmp` is emptied at boot. ([FHS 3.0, section 3.18](https://specifications.freedesktop.org/fhs/latest/tmp.html) and [section 5.15](https://specifications.freedesktop.org/fhs/latest/varTmp.html))

On many systemd machines `/tmp` is a memory-backed `tmpfs`, so a reboot empties it, and old files are also removed by age. ([systemd: Using /tmp/ and /var/tmp/ Safely](https://systemd.io/TEMPORARY_DIRECTORIES/)) Do not assume it: `findmnt /tmp` prints the mount if there is one, and nothing if `/tmp` is an ordinary directory on the disk.

```bash
# One level of /var, on this filesystem only, smallest first
sudo du -xh --max-depth=1 /var | sort -h

# Log files larger than 10 MiB
sudo find /var/log -type f -size +10M
```

`sudo` is part of the measurement. Without it, `du` and `find` skip every directory you may not read, and the totals come out too small. On the Ubuntu 24.04 test machine, `/var` measured 828M without `sudo` and 3.6G with it.

The security angle is easy to underestimate. Logs often contain usernames, internal hostnames, request paths, failed authentication attempts, error payloads, and sometimes accidental secrets from application exceptions.

**Pause and predict:** What would happen if a debug log under `/var/log` captured an authorization header or a customer identifier — and what would a real fix require beyond deleting one file?

<details>
<summary>Check your prediction</summary>

The fix is not merely deleting one file; you would tighten application logging, rotate and expire existing files, restrict permissions, and send the corrected stream to a controlled logging backend.
</details>

On a Kubernetes node, `/var` also holds the container images, the writable layers, the pod volumes, and the pod logs. If `k get pods` shows evictions but the application metrics explain nothing, look at `/var/log/pods`, `/var/lib/containerd`, and `/var/lib/kubelet` on the node. Do not clean up by hand there: the runtime and the kubelet own these files, and a volume directory may belong to a running pod.

### `/proc`, `/sys`, and `/dev` as Kernel Interfaces

`/proc` is a pseudo-filesystem generated by the kernel, not a directory full of ordinary disk files. It exposes process directories by PID, system-wide facts such as memory and load, network tables, mount information, and tunable parameters under `/proc/sys`. Reading from `/proc` is often the fastest way to answer "what is true right now?" because the kernel synthesizes the content when you ask. That freshness is powerful, but it also means the output can change between two commands during a busy incident.

```mermaid
graph LR
    proc["/proc/"] --> pid1["1/ (PID 1 - init/systemd)"]
    pid1 --> cmdline["cmdline (Command line)"]
    pid1 --> cwd["cwd (Current working directory)"]
    pid1 --> environ["environ (Environment variables)"]
    pid1 --> exe["exe (Executable symlink)"]
    pid1 --> fd["fd/ (File descriptors)"]
    pid1 --> maps["maps (Memory maps)"]
    pid1 --> status["status (Process status)"]
    pid1 --> ns["ns/ (Namespaces)"]
    proc --> cpuinfo["cpuinfo (CPU information)"]
    proc --> meminfo["meminfo (Memory information)"]
    proc --> loadavg["loadavg (Load average)"]
    proc --> uptime["uptime (System uptime)"]
    proc --> mounts["mounts (Mounted filesystems)"]
    proc --> net["net/ (Network information)"]
    net --> dev["dev (Network device stats)"]
    net --> tcp["tcp (TCP connections)"]
    net --> route["route (Routing table)"]
    proc --> sys["sys/ (Kernel parameters)"]
    sys --> kernel["kernel/"]
    sys --> sys_net["net/"]
    sys --> vm["vm/"]
```

The process directories under `/proc` are especially useful when a service wrapper obscures the real command. `/proc/<pid>/cmdline` shows the arguments used to start the process, `/proc/<pid>/fd` shows open file descriptors, `/proc/<pid>/cwd` shows the current working directory, and `/proc/<pid>/status` summarizes identity, memory, and state. Those files can explain why deleting a large log does not immediately free space: a process may still have the deleted file open. You can read these entries for your own processes; for the processes of other users, `cwd`, `exe`, and `fd` need `sudo`.

```bash
# System-wide facts
head -5 /proc/cpuinfo                       # the fields depend on the CPU architecture
head -5 /proc/meminfo
cat /proc/loadavg
cut -d ' ' -f 1 /proc/uptime                # seconds since boot

# Your current shell ($$ is its PID)
tr '\0' ' ' < /proc/$$/cmdline; echo
ls -l /proc/$$/fd
grep -E "^(Name|State|Pid|PPid|Uid)" /proc/$$/status
```

`cmdline` separates the arguments with NUL bytes, so `tr` turns them into spaces. In `fd`, the numbers 0, 1, and 2 are standard input, output, and error; in a terminal all three point to a device such as `/dev/pts/0`. The four numbers after `Uid` are the real, effective, saved, and filesystem user ID. A script should not expect a field such as `model name` in `cpuinfo`, because each architecture prints its own list. ([`proc_cpuinfo(5)`](https://man7.org/linux/man-pages/man5/proc_cpuinfo.5.html))

`/sys` exposes the kernel's device model in a more structured way than the older process-centered parts of `/proc`. It is where you inspect block devices, network interfaces, cgroup support, driver relationships, and selected kernel attributes. Many files under `/sys` are readable, and some are writable runtime controls. Treat writable entries with the same seriousness you would give to a production control-plane setting, because the apparent file write is actually a request to change kernel behavior.

```mermaid
graph LR
    sys["/sys/"] --> block["block/ (Block devices)"]
    block --> sda["sda/"]
    sda --> size["size (Size in 512-byte sectors)"]
    sda --> queue["queue/ (I/O scheduler settings)"]
    sys --> device_class["class/ (Device classes)"]
    device_class --> net["net/ (Network interfaces)"]
    device_class --> class_block["block/ (Block devices)"]
    sys --> devices["devices/ (Device hierarchy)"]
    sys --> fs["fs/ (Filesystem info)"]
    fs --> cgroup["cgroup/ (Cgroup information)"]
    sys --> kernel["kernel/ (Kernel configuration)"]
    kernel --> mm["mm/ (Memory management settings)"]
```

```bash
# Network interfaces
ls /sys/class/net

# Size of every block device, in sectors of 512 bytes
grep . /sys/block/*/size

# Which cgroup version does this machine use? cgroup2fs means version 2
stat -fc %T /sys/fs/cgroup
```

Every interface has a directory in `/sys/class/net`. Its file `operstate` holds the state of the link, such as `up` or `down`. ([Kernel: `sysfs-class-net`](https://www.kernel.org/doc/Documentation/ABI/testing/sysfs-class-net)) The counters for received and sent bytes are in `/proc/net/dev`. ([`proc_pid_net(5)`](https://man7.org/linux/man-pages/man5/proc_pid_net.5.html))

Disk names depend on the hardware: `sda` for SATA and SCSI, `vda` for many virtual machines, `nvme0n1` for NVMe. Listing `/sys/block` is safer than guessing. In Kubernetes 1.35 the cgroup version decides which resource features work. ([Kubernetes: About cgroup v2](https://v1-35.docs.kubernetes.io/docs/concepts/architecture/cgroups/))

`/dev` completes the picture by presenting device files and pseudo-devices as filesystem entries. These entries are not normal documents; they are interfaces to kernel device drivers or kernel services. Writing to `/dev/null` discards data, reading from `/dev/urandom` returns random bytes, and opening a block device such as `/dev/sda` talks to storage through the kernel. This unified file interface is elegant, but it is also why permissions on device files matter so much.

```mermaid
graph LR
    dev["/dev/"] --> null_dev["null (Discard all data)"]
    dev --> zero["zero (Endless stream of zero bytes)"]
    dev --> random["random (secure RNG; may block only during early boot before the pool is initialized)"]
    dev --> urandom["urandom (Non-blocking RNG)"]
    dev --> tty["tty (Current terminal)"]
    dev --> stdin["stdin (Standard input symlink)"]
    dev --> stdout["stdout (Standard output symlink)"]
    dev --> stderr["stderr (Standard error symlink)"]
    dev --> sda["sda (First SCSI/SATA disk)"]
    sda --> sda1["sda1 (First partition)"]
    sda --> sda2["sda2 (Second partition)"]
    dev --> loop0["loop0 (Loop device)"]
    dev --> pts["pts/ (Pseudo-terminals)"]
    pts --> pts0["0 (First pseudo-terminal slave)"]
```

```bash
# Discard output
echo "hello, world!" > /dev/null

# 16 random bytes in hexadecimal
head -c 16 /dev/urandom | od -An -tx1

# Read 1 MiB of zeros and count the bytes; nothing is written to disk
head -c 1M /dev/zero | wc -c
```

The last command prints `1048576`. `/dev/zero` never ends, so the reader decides how much to take.

**Pause and predict:** A backup script runs `cat backup.tar > <DEVICE>` as root, with `/dev/sdb1` as the device, and reports success. The machine has only NVMe disks. Where did the data go, and which command shows it?

<details>
<summary>Check your prediction</summary>

There was no device with that name, so the redirection created an ordinary file called `sdb1`. ([`open(2)`, `O_CREAT`](https://man7.org/linux/man-pages/man2/open.2.html)) `/dev` is a `devtmpfs`, which the kernel creates in memory at every boot, so the "backup" uses memory and is gone after a reboot. ([Linux 6.8: `DEVTMPFS`](https://github.com/torvalds/linux/blob/v6.8/drivers/base/Kconfig)) `ls -l /dev/sdb1` shows it: the line starts with `-` for a regular file, where a disk partition has `b` for a block device. `findmnt -T /dev/sdb1` names the filesystem. A script that writes to a device should first test it with `[ -b /dev/sdb1 ]`.
</details>

## Inodes, Links, and Container Layers

Filenames are convenient for humans, but the filesystem tracks file identity through inodes. An inode stores metadata such as owner, permissions, timestamps, size, link count, and pointers to data blocks; the filename lives in a directory entry that points to that inode. This separation explains behavior that surprises many beginners: two filenames can identify the same file, deleting a name may not delete the data, and a filesystem can run out of inode records even when disk blocks remain available.

```mermaid
graph TD
    inode_box[INODE] --> file_type["File type (regular, directory, etc.)"]
    inode_box --> permissions["Permissions (rwx)"]
    inode_box --> owner["Owner (UID)"]
    inode_box --> group["Group (GID)"]
    inode_box --> size[Size]
    inode_box --> timestamps["Timestamps (atime, mtime, ctime)"]
    inode_box --> hard_links[Number of hard links]
    inode_box --> data_pointers[Pointers to data blocks]
    inode_box -- "(NOT the filename!)" --> data_blocks["DATA BLOCKS<br>(actual file content)"]
```

Inode pressure produces a distinctive failure mode. A filesystem can show gigabytes free in `df -h` while `touch <NEW_FILE>` fails because there are no free inodes left to describe new files. That usually happens in directories full of tiny files: session stores, package cache fragments, mail spools, extracted dependency trees, or application-generated scratch files.

On ext4 the number of inodes is fixed by a ratio when the filesystem is created. You cannot change that ratio later; only a larger filesystem brings more inodes. ([`mke2fs(8)`](https://man7.org/linux/man-pages/man8/mke2fs.8.html))

**Pause and predict:** If inode usage is exhausted but space remains, would deleting one huge file solve the problem?

<details>
<summary>Check your prediction</summary>

No. The problem is the number of files, not the amount of data, and deleting one file returns one inode. You need to delete or combine many small files, or enlarge the filesystem.
</details>

```bash
# Space and inodes of the root filesystem, side by side
df --output=target,pcent,ipcent /

# The inode number is the first column
ls -li /etc/passwd

# All the metadata the inode holds
stat /etc/passwd
```

Illustrative output of `ls -li`:

```text
4818105 -rw-r--r-- 1 root root 1861 Sep  8 00:13 /etc/passwd
```

`4818105` is the inode number, and the `1` after the permissions is the number of hard links. The file name appears nowhere in the output of `stat` except as the path you typed: it belongs to the directory, not to the inode. ([`inode(7)`](https://man7.org/linux/man-pages/man7/inode.7.html))

Hard links and symbolic links are the practical reason every operator should understand inodes. A hard link is another directory entry pointing at the same inode, so both names refer to the same metadata and data blocks. A symbolic link is a separate file with its own inode whose content is a path to another location. That difference affects backups, cleanup scripts, container bind mounts, and recovery steps after accidental deletion.

```mermaid
graph TD
    subgraph Hard Link
        A[filename1] -- links to --> I1(INODE #12345)
        B[filename2] -- links to --> I1
        style I1 fill:#f9f,stroke:#333,stroke-width:2px,color:#111
    end

    subgraph Symbolic Link
        C[symlink] -- links to --> I3(INODE #54321)
        I3 -- "stores the path /path/to/target" --> T[target]
        T -- links to --> I2(INODE #67890)
        style I2 fill:#f9f,stroke:#333,stroke-width:2px,color:#111
        style I3 fill:#f9f,stroke:#333,stroke-width:2px,color:#111
    end

    I1 -- "Same inode, same data" --> S1[Delete one, other remains]
    I3 -- "Own inode, only a path" --> S2[Delete target, symlink breaks]
```

A hard link cannot leave its filesystem, because an inode number has a meaning only inside one filesystem. The attempt fails with `Invalid cross-device link`. Linux draws the line at the mount: even two mounts of the same filesystem, such as a bind mount and its source, give this error.

A different error, `Operation not permitted`, has several possible causes. The source may be a directory or carry the immutable or append-only attribute, or the filesystem may not support hard links. ([`link(2)`](https://man7.org/linux/man-pages/man2/link.2.html)) A security setting is another cause. With `fs.protected_hardlinks` set to 1, an unprivileged user may link another owner's file only if it is a regular file that they can read and write, without the set-user-ID bit and without set-group-ID together with group execution. ([`proc_sys_fs(5)`](https://man7.org/linux/man-pages/man5/proc_sys_fs.5.html)) The message does not say which cause applies, so check before you reach for `sudo`.

A symbolic link can cross those boundaries because it stores a path string, but that flexibility is also why it can become dangling. When a deployment process creates symlinks such as `current -> releases/2026-05-02`, it gains cheap rollback by moving a pointer, but it must also handle the case where the target is removed too early or mounted somewhere else inside a container namespace.

```bash
# Work in a new, empty directory
fs13_demo=$(mktemp -d /tmp/link-demo.XXXXXX)

echo "original content" > "${fs13_demo:?}/original.txt"
ln "${fs13_demo:?}/original.txt" "${fs13_demo:?}/hardlink.txt"
ln -s original.txt "${fs13_demo:?}/symlink.txt"
ls -li "$fs13_demo"

# Write through one name, read through the other
echo "modified via hardlink" >> "${fs13_demo:?}/hardlink.txt"
cat "$fs13_demo/original.txt"

# Remove the first name
rm "${fs13_demo:?}/original.txt"
cat "$fs13_demo/hardlink.txt"
cat "$fs13_demo/symlink.txt"

rm "${fs13_demo:?}"/{hardlink,symlink}.txt && rmdir "${fs13_demo:?}"
```

`ls -li` shows the same inode number and a link count of 2 for `original.txt` and `hardlink.txt`, and a different inode for the symbolic link. The first `cat` prints both lines. After `rm`, the hard link still prints both lines, while the last `cat` is meant to fail: `No such file or directory`. In a new terminal `fs13_demo` is empty, and the paths would begin at `/`. `${fs13_demo:?}` stops such a command with `parameter null or not set`; start again with the `mktemp` line then.

Some programs do not change a file in place. `sed -i` writes a temporary file and then renames it to the original name. ([GNU sed manual, `--in-place`](https://github.com/mirror/sed/blob/master/doc/sed.texi)) The name then points to a new inode, and every other hard link keeps the old content. You will see that effect in the exercise.

Container filesystems make inode reasoning more relevant, not less. Image layers are read-only, and a running container usually receives a writable layer above them. When a process opens a file from an image layer for writing, the overlay filesystem first copies the file up into the writable layer, all of its content and not only the part that changes. ([Kernel documentation: Overlay Filesystem](https://docs.kernel.org/filesystems/overlayfs.html)) This copy-on-write makes startup efficient, because containers share the unchanged files. It can also quietly consume host storage when an application keeps logs, caches, or a database in the container layer instead of a volume.

```mermaid
graph TD
    subgraph Image Layer 1 - base
        L1_bash["/usr/bin/bash"] --> inode1001("inode 1001")
    end
    subgraph Image Layer 2 - app
        L2_app["/app/myapp"] --> inode2001("inode 2001")
    end
    subgraph Container - overlay
        C_bash["/usr/bin/bash"] -. "references layer 1's inode (efficient!)" .-> inode1001
        C_app["/app/myapp"] -. "references layer 2's inode" .-> inode2001
        C_conf["/app/app.conf (changed)"] --> inode3001("copy in the writable layer (copy-on-write)")
        C_data["/app/data (created)"] --> inode3002("new file in the writable layer")
    end
```

The operational lesson is to separate identity from names. If a deleted file still consumes space, look for the process that has it open: the file exists until the last descriptor is closed. ([`unlink(2)`](https://man7.org/linux/man-pages/man2/unlink.2.html)) If a cleanup script removes a symlink target, expect the symlink to break even though the symlink file remains. If a container node slowly loses disk space after workloads start, inspect the runtime's writable layer directories under `/var/lib/containerd` or a distribution-specific equivalent before blaming the application volume.

Backups and migrations are another place where inode knowledge pays off. A backup tool that follows symlinks may copy the target data, while a tool that preserves symlinks records only the path relationship. A tool that preserves hard links can avoid duplicating data, while a naive copy can turn one inode with several names into several separate files that consume more space.

## Mount Points, Filesystem Types, and Persistence

Mounting is how Linux attaches different storage resources into the one visible directory tree. The resource can be a physical partition, a logical volume, a network filesystem, a memory-backed `tmpfs`, a bind mount, a container overlay, or a pseudo-filesystem such as `/proc`. A mount point is just the directory where that resource appears, but crossing a mount point can change capacity, inode accounting, permissions, filesystem semantics, and durability. If the directory already contained files, they stay on their own filesystem but are invisible until you unmount. ([`mount(8)`](https://man7.org/linux/man-pages/man8/mount.8.html)) A "lost" data directory is often only covered by a mount.

```mermaid
graph TD
    A["/ root<br>ext4 on /dev/sda1"]
    A --> B["/boot<br>ext4 on /dev/sda2"]
    A --> C["/home<br>xfs on /dev/sda3"]
    A --> D["/var<br>ext4 on /dev/sda4"]
    C --> E["/home/nfs<br>NFS"]
```

In the diagram, `/`, `/boot`, `/home`, and `/var` are visible as ordinary directories, but each may have its own filesystem underneath. That is why `df -h /var` can report a different capacity from `df -h /`, and why a full `/var` partition can break logging without filling the root filesystem. The same boundary explains why hard links cannot cross from `/home` to `/var` if those paths are backed by different filesystems, even though they appear in one tree.

```bash
# All mounts as a tree
findmnt

# Without pseudo-filesystems such as /proc and /sys
findmnt --real

# The mount that a path belongs to, even when the path is not a mount point
findmnt -T /var/log

# The same list as the kernel reports it, without a tool
head -10 /proc/mounts
```

`findmnt -T` answers the most useful question during an incident: which filesystem will this write go to, and with which options?

Mount options are as important as mount locations. A filesystem mounted read-only prevents writes regardless of directory permissions. Options such as `noexec`, `nosuid`, and `nodev` can reduce risk on temporary or user-controlled paths, while performance options such as `noatime` can reduce metadata writes for selected workloads. The right choice depends on the path's purpose, because an option that makes sense for `/tmp` can break software under `/var/lib` that needs to execute its own helpers. ([`mount(8)`](https://man7.org/linux/man-pages/man8/mount.8.html))

Persistent mounts are usually declared in `/etc/fstab`, which the boot process reads to attach filesystems automatically. A bad entry can slow or block boot, mount a filesystem in the wrong place, or silently apply options that change application behavior. Device names such as `/dev/sdb1` can change between boots, so use the UUID that `lsblk -f` shows.

This illustrative `/etc/fstab` declares the tree in the diagram, plus a data disk:

```text
# <device>                                 <mount point>  <type>  <options>               <dump> <fsck>
/dev/sda1                                  /              ext4    defaults                0      1
/dev/sda2                                  /boot          ext4    defaults                0      2
/dev/sda3                                  /home          xfs     defaults                0      0
/dev/sda4                                  /var           ext4    defaults                0      2
UUID=3e6be9de-8139-4c2f-9106-a43f08d823a6  /data          ext4    defaults,noatime        0      2
192.0.2.10:/export                         /home/nfs      nfs     defaults,_netdev,nofail 0      0
```

The six fields are the device, the mount point, the filesystem type, the options, a flag for the old `dump` tool, and the order of the boot-time check. Root gets `1` and other local filesystems get `2`; `0` means no check. ([`fstab(5)`](https://man7.org/linux/man-pages/man5/fstab.5.html)) XFS has `0` here because `fsck.xfs` checks nothing. ([`fsck.xfs(8)`](https://man7.org/linux/man-pages/man8/fsck.xfs.8.html)) `_netdev` makes systemd treat an entry as a network mount, and `nofail` lets the boot continue without it. ([`systemd.mount(5)`](https://www.freedesktop.org/software/systemd/man/latest/systemd.mount.html))

Check a changed `fstab` while you still have a working system:

```bash
sudo findmnt --verify   # reads the file and checks every entry; mounts nothing
```

The last line counts the parse errors, errors, and warnings. Run the check before your edit as well, because it can report entries that you did not touch: some cloud images declare an optional disk that is not attached, and the check marks it `[E]`. An `[E]` line for your own entry stops you here: correct the entry and check again. A `[W]` line needs a decision. That a swap file is not a device, for example, is harmless.

A clean check does not prove that the entry mounts, so mount it once while you still have a working system:

1. Choose a mount point that is an empty directory, and for which `mountpoint` answers `is not a mountpoint`. A mount hides the files that its directory already holds.
2. Keep the old file: `sudo cp /etc/fstab <BACKUP_FILE>`. Choose a name that does not exist yet, because `cp` replaces an older backup without a question.
3. Add the entry, run the check again, and run `sudo systemctl daemon-reload` so that systemd reads the new file.
4. Mount this one entry by its mount point, `sudo mount <MOUNT_POINT>`, and look at the result with `findmnt <MOUNT_POINT>`. Do not use the option `-a` instead, which mounts every entry that is not mounted yet.
5. If the mount fails, there is nothing to unmount: copy the old file back and reload systemd again. If it succeeds but the result is wrong, run `sudo umount <MOUNT_POINT>` first.

A mistake that shows up here costs a minute. The same mistake at the next boot can leave the machine at an emergency prompt.

Memory-backed filesystems illustrate why the path name alone is not enough. A `tmpfs` behaves like a directory, but its contents live in memory (and in swap, when memory is short) and are gone after an unmount or a reboot. ([`tmpfs(5)`](https://man7.org/linux/man-pages/man5/tmpfs.5.html)) That suits scratch data and tests. It is dangerous for anything that must survive.

**Pause and predict:** The next block mounts a `tmpfs` of 100 MiB on a new directory, writes a file, and unmounts it. What will `df -h` show after the mount, and what will the last `cat` do?

<details>
<summary>Check your prediction</summary>

After the mount, `df -h` shows a `tmpfs` of 100M with 0 used. After the unmount, the path is an ordinary empty directory again, so `cat` fails with `No such file or directory`. The file existed only in the `tmpfs`.
</details>

```bash
# Mount a tmpfs with a limit of 100 MiB on a new directory
fs13_ram=$(mktemp -d /tmp/ram-demo.XXXXXX)
sudo mount -t tmpfs -o size=100M tmpfs "${fs13_ram:?}"
df -h "$fs13_ram"
findmnt "$fs13_ram"

# Write, unmount, and look again; the last cat is meant to fail
echo "scratch note for the lab" > "${fs13_ram:?}/test.txt"
cat "$fs13_ram/test.txt"
[[ ${fs13_ram:?} == /tmp/ram-demo.?????? ]] && sudo umount "$fs13_ram"
cat "$fs13_ram/test.txt"

rmdir "${fs13_ram:?}"
```

If you stop halfway, repeat the `umount` line, and then run `rm -r --one-file-system "${fs13_ram:?}"` in the same terminal. That removes what is left.

Containers add another mount concept: namespaces. A process inside a container has its own view of the mount tree, so `/var/log` inside the container is not automatically the host's `/var/log`. Kubernetes volumes, hostPath mounts, projected secrets, ConfigMaps, and runtime overlay mounts are all ways of shaping that view. When a pod cannot see a host file, or when a host path appears empty inside a container, ask which namespace you are observing and whether the mount was actually passed into that namespace.

You can look at both views from the host. Every process has its own view under `/proc/<pid>/root`, and `sudo nsenter -t <pid> -m findmnt` prints the mount table that the process sees. ([`proc_pid_root(5)`](https://man7.org/linux/man-pages/man5/proc_pid_root.5.html), [`nsenter(1)`](https://man7.org/linux/man-pages/man1/nsenter.1.html)) Run `findmnt` on the host when you care about node storage, and look through the process when you care about what the application can reach. A common mistake is to fix permissions on the host path while the pod uses a different volume at the same path.

## Kubernetes Node Paths You Must Recognize

Kubernetes is portable at the API level, but a node is still a Linux machine with ordinary directories, device files, mounts, logs, and runtime state. The kubelet watches configuration, manages pod volumes, calls the container runtime, exposes logs, and enforces resource pressure decisions using host filesystem paths. When `k describe node` mentions disk pressure, or `k get pods` shows pods stuck during startup, the fastest path to the root cause often combines Kubernetes API evidence with direct Linux inspection.

| Path | Purpose |
|------|---------|
| `/etc/kubernetes/` | On kubeadm nodes: the kubeconfig files (`kubelet.conf`, and on control-plane nodes `admin.conf` and others) with which components reach the API server. |
| `/etc/kubernetes/manifests/` | Location for static pod manifests, which are managed by the Kubelet itself rather than the API server. |
| `/etc/kubernetes/pki/` | Stores PKI (Public Key Infrastructure) certificates and keys necessary for secure communication within the cluster. |
| `/var/lib/kubelet/` | The kubelet's data directory: its state, its certificates, plugin sockets, and on kubeadm nodes its configuration file `config.yaml`. |
| `/var/lib/kubelet/pods/` | Subdirectory where Kubelet stores data related to running pods, including mounted volumes and temporary files. |
| `/var/lib/containerd/` | Containerd's data directory, holding image layers, container metadata, and writable container layers. |
| `/var/log/pods/` | Directory where the container runtime writes the actual container log files; each pod has its own subdirectory. |
| `/var/log/containers/` | Per-container symlinks that point to the log files under `/var/log/pods/`, commonly consumed by node log agents. |
| `/run/containerd/` | Location for the containerd socket and runtime-specific data, typically transient. |

These are the defaults of kubeadm and containerd. Managed services, hardened images, and custom configurations move some of them, so confirm that a path exists before you build on it. ([Kubernetes: files used by the kubelet](https://v1-35.docs.kubernetes.io/docs/reference/node/kubelet-files/), [kubeadm implementation details](https://v1-35.docs.kubernetes.io/docs/reference/setup-tools/kubeadm/implementation-details/), [containerd operations](https://github.com/containerd/containerd/blob/main/docs/ops.md))

```bash
# Is this a kubeadm-style Kubernetes node?
ls /etc/kubernetes/ 2>/dev/null || echo "Not a Kubernetes node, or a different layout"

# Pod directories are named after the pod UID; only root may read them
sudo ls /var/lib/kubelet/pods/ 2>/dev/null | head -5
```

Static pod manifests under `/etc/kubernetes/manifests` deserve special attention. The kubelet scans that directory and starts a pod for every manifest it finds, without asking the API server. That is how kubeadm starts the API server itself. The kubelet reads every file whose name does not start with a dot, whatever its extension, so a backup copy such as `kube-apiserver.yaml.bak` in the same directory counts as a second manifest. Keep backups somewhere else. ([Kubernetes: Static Pods](https://v1-35.docs.kubernetes.io/docs/tasks/configure-pod-container/static-pod/))

Logs are split in a similar way. An application writes to standard output, the container runtime stores that stream under `/var/log/pods`, and the kubelet rotates the files: by default at 10 MiB, with at most five files per container. `k logs` reads only the newest file, so older lines may still be on the node. ([Kubernetes logging architecture](https://v1-35.docs.kubernetes.io/docs/concepts/cluster-administration/logging/)) If lines are missing, check whether the application really writes to standard output, whether rotation has removed them, and whether it writes to a file inside its writable layer instead.

Volume debugging also crosses layers. A pod may declare a PersistentVolumeClaim, but kubelet still stages and mounts data below its data directory, and the container sees a namespace-specific mount inside the pod. If the application reports permission errors, do not stop at the YAML. Compare the pod specification, kubelet volume directories, mount options, filesystem type, ownership, and security context. That chain is how you connect a Kubernetes symptom to a Linux cause without guessing.

## Patterns & Anti-Patterns

### Pattern: Treat Path Purpose as Part of the Design

A reliable system has an explicit answer for where configuration, persistent state, logs, cache, runtime sockets, and temporary files live. Use `/etc` for host-level configuration, `/var/lib/<service>` for service-owned durable state, `/var/log` for logs, `/run` for runtime sockets and PID files, and temporary directories only for disposable work. This pattern works because it lets operating-system tools, backup jobs, security policies, and human responders reason from path purpose instead of reading application code during an outage.

### Pattern: Separate Growth Domains with Mounts and Monitoring

Put high-growth data such as logs, container runtime storage, and application state on filesystems whose capacity and inode usage can be monitored independently. This does not mean every server needs many partitions, but production nodes should make deliberate choices about `/var`, runtime data, and workload volumes. The benefit is containment: a verbose application fills its own filesystem, and the root filesystem keeps working. The price is that free space on one filesystem cannot help another, so each needs its own size estimate and an alert for both `df -h` and `df -i`.

### Pattern: Prefer Read-Only Observation Before Runtime Mutation

When investigating kernel or filesystem behavior, first read `/proc`, `/sys`, `findmnt`, `df`, `stat`, logs, and service configuration before writing tunables or restarting daemons. This pattern works because filesystem evidence is often transient, and changing the system too early destroys the state that would have explained the incident. After evidence collection, apply the smallest reversible change through the documented `sysctl` or driver procedure, and write it to the matching configuration file, because a value written into `/proc/sys` is gone after a reboot.

### Anti-Pattern: Using `/tmp` as an Accidental Database

Teams fall into this pattern because `/tmp` is writable, familiar, and easy to use during development. The failure arrives later when cleanup policies, reboots, container restarts, or memory-backed mounts remove data the application quietly depended on. The better alternative is to classify the data honestly: durable service data goes under `/var/lib` or a volume, cache goes under `/var/cache` or an explicit cache volume, and scratch data is the only thing that belongs in a temporary directory.

### Anti-Pattern: Editing Generated Files as Though They Were Source

Files such as resolver configuration, runtime socket links, generated unit fragments, and some Kubernetes node artifacts may be rendered by another service. A manual edit can appear to fix the problem until the owning service rewrites the file and the failure returns. The better alternative is to identify the owner with documentation, package metadata, symlinks, comments, and service configuration, then change the source that renders the file and reload the owning service.

### Anti-Pattern: Debugging Containers from Only Inside the Container

A shell inside a container shows the container's mount namespace, not the full host. That view is valuable for application behavior, but it can hide host disk pressure, runtime layer growth, kubelet volume staging, and node-level logs. The better alternative is to compare three views: the Kubernetes API with `k`, the container's namespace, and the host filesystem paths that kubelet and the runtime actually manage. Disagreements between those views are often the clue.

## Decision Framework

When you decide where a file belongs, ask four questions in this order: how long must it live, who owns it, how will it grow, and how will you check the result?

| The data | Put it in | Owner | Growth and repair |
|---|---|---|---|
| Defines intended behavior | `/etc/<service>` | root or configuration management | Small; restore from version control |
| Must survive a reboot | `/var/lib/<service>` or a mounted volume | The service account | Grows with use; needs a backup |
| Can be rebuilt | `/var/cache/<service>` | The service account | Needs a limit; delete and rebuild |
| Records what happened | `/var/log/<service>`, or standard output in a container | Written by the service, read by operators | Needs rotation and an expiry date |
| Is needed only while the service runs | `/run/<service>` | The service account | Small; in memory, gone after a reboot |
| Is scratch work | `/tmp`, or `/var/tmp` if it must survive a reboot | The user who created it | May be deleted at any time |

Then prove the decision from the shell: `findmnt -T` for the filesystem and its options, `df --output=pcent,ipcent` for space and inodes, `stat` and `ls -li` for links, and `/proc/<pid>/fd` for files that are open but deleted.

Two choices come with a price. A `tmpfs` is fast, but its contents use memory, and memory is a resource that a Kubernetes node defends by evicting pods. `noexec` on an upload directory stops an attacker from starting an uploaded program directly, but it also stops legitimate helpers and does not stop `bash uploaded-script.sh`, because there the executed program is `bash`.

## Did You Know?

- **The standard is older than most distributions**: its predecessor, FSSTND, was released on February 14, 1994. The name changed to FHS when the scope widened from Linux to other UNIX-like systems. ([FHS 3.0, section 7.2](https://specifications.freedesktop.org/fhs/latest/backgroundOfTheFhs.html))
- **Not quite everything is a file**: disks and terminals have entries in `/dev`, but network interfaces do not. You find them in `/sys/class/net`, and programs use them through sockets.
- **`/proc` is not stored on disk**: `/proc/meminfo` has a size of 0 in `ls -l`, because the kernel writes the content at the moment you read it.
- **`/dev/random` no longer blocks on a running system**: since Linux 5.6 it waits only early in the boot, until the kernel's random number generator is initialized. ([`random(4)`](https://man7.org/linux/man-pages/man4/random.4.html))

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Answering `target is busy` with `umount -l` | The lazy option returns at once, so the problem looks solved. | The filesystem stays in use until the last process lets go of it. Find that process with `sudo fuser -vm <mount point>`, stop it or change its directory, and unmount normally. ([`umount(8)`](https://man7.org/linux/man-pages/man8/umount.8.html)) |
| Deleting a directory tree that still contains a mount | `rm -r` follows the visible tree and does not stop at a mount point. | Search the mount list first: `findmnt -rno TARGET \| grep -F <directory>`. Unmount what you find before you delete. `rm -r --one-file-system` is no substitute: it does not stop at a bind mount of the same filesystem. ([`rm(1)`](https://man7.org/linux/man-pages/man1/rm.1.html)) |
| Moving a symbolic link that has a relative target | The link looks intact in its new place. | A relative target is read from the directory of the link, so it now points somewhere else. Create the link again, and test it with `readlink -e`. ([`symlink(7)`](https://man7.org/linux/man-pages/man7/symlink.7.html)) |

## Quiz

<details>
<summary>A Kubernetes 1.35 node reports <code>DiskPressure</code> and evicts pods. A teammate runs <code>df -h /var</code>, sees 40 percent used, and calls the alert wrong. What do you check before you agree?</summary>

On the Kubernetes node described in the question, run `df --output=target,pcent,ipcent /var/lib/kubelet /var/lib/containerd`. Read this as a worked example if your standalone host has neither directory.

The first is the resource. The kubelet also watches inodes. By default it acts when less than 5 percent of the inodes are free on the node filesystem or on the image filesystem, however much space is left. The second is the filesystem. If the image store has a mount of its own, your teammate measured the wrong one.

At the threshold the kubelet first tries to reclaim: it removes dead containers and unused images. It evicts pods when that is not enough. So evictions tell you that the cleanup did not find enough to remove. ([Node-pressure eviction](https://v1-35.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/))

If the inodes of the image store are used up, look for the many small files on that filesystem. `du -x` does not cross into other mounts, so it must start at the affected one:

```bash
if AFFECTED=$(findmnt -no TARGET -T /var/lib/containerd) && [ -n "$AFFECTED" ]; then
    sudo du --inodes -x --max-depth=4 "$AFFECTED" | sort -n | tail
fi
```

The scan reads every directory on that filesystem, so it can take minutes. A scan that starts at `/var` would skip a separate mount at `/var/lib/containerd` without a word.
</details>

<details>
<summary>A service fails after reboot because its cache directory was stored on a memory-backed mount. How do you evaluate the placement decision?</summary>

First classify the data by lifetime: if the service requires the data after reboot, it was not merely cache or scratch data and should not live on `tmpfs`. A memory-backed filesystem is appropriate for fast, disposable work, but it trades persistence for speed and consumes memory rather than disk. The durable alternative is a service-owned directory under `/var/lib/<service>` or an explicit persistent volume. If the data is truly rebuildable, update the service so it rebuilds the cache automatically and documents the expected cold-start behavior.
</details>

<details>
<summary>A database keeps a deleted 60 GB trace file open on descriptor 14, and the filesystem is almost full. You may not restart the database before the weekend. How do you get the space back now, and what do you check first?</summary>

Let the database close the file. Look in its documentation for the command that stops the trace, rotates it, or reopens its files, and use that. The kernel frees the 60 GB when the last descriptor is closed, and no restart is needed. Before the command, `sudo ls -l /proc/<pid>/fd` shows the trace file with `(deleted)`. If the incident needs the content, copy it from `/proc/<pid>/fd/14` to another filesystem first. After the command, the entry must be gone from the list, and `df` must show the space.

You may find the advice to run `truncate` on `/proc/<pid>/fd/14`. Do not do that to a running database, even when its trace has stopped:

- **It can hit the wrong file.** The database may close descriptor 14 and reuse the number after you looked at it. Your check and your `truncate` are two separate lookups, and the second one can reach a data file.
- **The writer keeps its position.** Truncating does not move the file offset. ([`truncate(2)`](https://man7.org/linux/man-pages/man2/truncate.2.html)) A writer without `O_APPEND` continues at 60 GB, so the length jumps back at the next write. The gap before it is a hole without blocks.

If the database has no command to close the file, make room in another way, such as a larger filesystem, or ask for an earlier restart. Deleting more files treats the symptom and leaves the 60 GB allocated.
</details>

<details>
<summary>Two administrators try to hard-link <code>/etc/app.conf</code> into <code>/var/lib/myapp</code>. The first gets <code>Invalid cross-device link</code>, the second, on another server, gets <code>Operation not permitted</code>. What does each error establish, what evidence do you still need, and what do you suggest instead?</summary>

The first error establishes that the two paths are not on the same mount. Usually that means two filesystems, but two mounts of one filesystem give the same error. `findmnt -T` on both paths shows which case it is. No privilege changes it.

The second error establishes only that the kernel refused. Collect the evidence that separates the causes: `stat -c '%F %U %A' /etc/app.conf` for the type, owner, and mode, `lsattr /etc/app.conf` for the attributes `i` (immutable) and `a` (append-only), `sysctl fs.protected_hardlinks` for the policy, and `findmnt -T /var/lib/myapp` for the filesystem type. An immutable file refuses the link for root too, so "try it with `sudo`" is a guess and not a diagnosis.

In both cases the hard link is the wrong design. The next editor or package update that replaces `/etc/app.conf` creates a new inode, and the name in `/var/lib/myapp` silently keeps the old content. Let the service read the file in `/etc`, or use a symbolic link, which follows the name.
</details>

<details>
<summary>On a node, <code>/var/log/app/error.log</code> contains the errors you need. <code>kubectl exec</code> into the pod shows an empty <code>/var/log/app</code>. A teammate wants to restore the file into the container. What do you say?</summary>

The file is not lost: you have just read it on the node. The pod has its own mount namespace, so the same path can lead to a different directory, and the two listings show that it does here. Look at `volumes` and `volumeMounts` in the pod specification, and run `findmnt -T /var/log/app` in the container if the image has it, or read `/proc/<pid>/root/var/log/app` from the node. A volume mounted at that path, such as an `emptyDir`, hides what the image has there and has nothing to do with the host directory. Copying the file would change nothing about the cause. If the container should see the host file, the pod specification must say so with a `hostPath` volume.
</details>

<details>
<summary>You attach a new 200 GiB disk to a virtual machine. <code>df -h</code> does not list it, and a colleague wants to open a ticket with the cloud provider. Which evidence shows how far the disk got, and what is probably missing?</summary>

`df` lists mounted filesystems, not disks, so its silence proves nothing. Follow the disk through the trees. `grep . /sys/block/*/size` shows whether the kernel sees it: 200 GiB are 419430400 sectors of 512 bytes. `ls -l /dev/vdb`, with the name you found, shows the block device that programs open. If both exist, the provider did its part, and no ticket is needed.

What is missing is the rest of the chain. `sudo lsblk -f` shows whether the disk has a filesystem, `/proc/mounts` whether it is mounted, and `/etc/fstab` whether it will be mounted at the next boot. An empty `FSTYPE` column does not prove that the disk is empty, because raw data has no filesystem either. Compare the size and the serial number (`lsblk -o NAME,SIZE,SERIAL`) with the disk that you attached, and run `mkfs` only on a disk that you know is new. It destroys existing data. If `/sys/block` does not list the disk, the ticket is justified, and you can attach that evidence.
</details>

<details>
<summary>You need to debug why a filesystem is mounted read-only during boot. Which evidence do you gather before changing configuration?</summary>

Compare what is declared with what happened. `findmnt -T <path>` shows the live options, and `/etc/fstab` shows the requested ones. If `fstab` asks for `ro`, somebody chose it. If it does not, there are at least two candidates. The kernel may have switched the filesystem to read-only after an error; ext4 does that when it is mounted or formatted with `errors=remount-ro`. ([`ext4(5)`](https://man7.org/linux/man-pages/man5/ext4.5.html)) Or, for the root filesystem, the boot started it read-only, as `ro` in `/proc/cmdline` asks, and the later step that applies the `fstab` options did not run or failed. ([`systemd-remount-fs(8)`](https://man7.org/linux/man-pages/man8/systemd-remount-fs.service.8.html)) The kernel messages (`sudo journalctl -k -b` or `sudo dmesg`) and `systemctl status systemd-remount-fs` separate the two. Do not rely on files under `/var/log` alone, because a filesystem that turned read-only could not store the message about it. Remounting it writable, or editing `fstab`, before you know the cause can make the damage worse.
</details>

## Hands-On Exercise: Filesystem Deep Dive

**Objective**: Answer questions about a running machine from its filesystem, and repair failed writes from evidence.

**Environment**: A disposable Ubuntu 24.04 virtual machine where you may use `sudo`. Everything you create stays in one new directory below `/tmp`; some parts mount filesystems inside that directory. If a part is interrupted, run its first block again. Part 8 is the exception: for that one, or to reset everything, run Clean Up and then prepare the scenarios again. Open a new terminal for this exercise and close it after Clean Up. Use this one Bash session for all parts, because later blocks reuse variables from earlier ones.

Each part states a goal first. Try it before you open the hint, and write your answer down before you open the solution.

### Prepare the Scenarios

Create the directory for the lab first:

```bash
fs13_lab=${fs13_lab%/}
in13() { [[ ${fs13_lab:-} == /tmp/fs-lab.?????? && -f $fs13_lab/.kubedojo-13 ]] && cd -- "$fs13_lab" || { echo "Run Setup first." >&2; false; }; }
own13() { in13 && [[ ${1:-} == "$fs13_lab"/* ]] || { echo "Not inside the lab directory: '${1:-}'" >&2; false; }; }
in13 2> /dev/null || { fs13_lab=$(mktemp -d /tmp/fs-lab.XXXXXX) && mkdir "$fs13_lab/scenario" && : > "$fs13_lab/.kubedojo-13"; } &&
  export fs13_lab && export -f in13 own13 && echo "Lab directory: $fs13_lab"   # export: the scripts below need them too
```

This block is the Setup. Every run gets a new directory with a random name, and a second Setup in the same terminal keeps the directory that you have. Note the printed path. Later commands start with `in13`, which checks Setup and enters `$fs13_lab`. Before `sudo` unmounts or remounts something, `own13` also checks that the path lies in `$fs13_lab`. If a new terminal prints `in13: command not found`, set `fs13_lab` to the printed path and run Setup again; then repeat the current part as described above. Clean Up deletes `$fs13_lab` with everything in it. A reboot ends the lab too, because it can empty `/tmp`: start again with Setup.

Parts 3, 6, and 7 give you a problem to diagnose. Three small scripts create the problems, and this step only writes the scripts to `$fs13_lab/scenario`. Open the box, copy the block with the copy button, and paste it without reading it: the code contains the answers.

You should still know what the scripts do to your machine when you run them later. They write files below `$fs13_lab` and use `sudo` for two things: to mount small filesystems in memory, all inside `$fs13_lab`, and to start two background processes that end after two hours. systemd runs these two under names with the random ID of this run, `fslab-ID-worker` and `fslab-ID-service`, so it always knows their PIDs, even if a script is interrupted. Clean Up reverses everything.

<details>
<summary>Spoiler: the scenario scripts (copy now, read after Part 7)</summary>

```bash
in13 && cat > scenario/worker.sh <<'EOF'
#!/usr/bin/env bash
# Part 3: a program that keeps a deleted file open
set -euo pipefail
in13   # the lab directory
mkdir -p "${fs13_lab:?}/app"
sudo systemctl stop "fslab-${fs13_lab##*.}-worker" 2> /dev/null || true   # from an earlier run
head -c 20M /dev/zero > "${fs13_lab:?}/app/export.tmp"
sudo systemd-run --quiet --collect --unit="fslab-${fs13_lab##*.}-worker" -p Type=exec \
  --uid="$(id -un)" --working-directory="${fs13_lab:?}/app" \
  sh -c 'exec 9< "$1/export.tmp" > "$1/service.log" 2>&1; rm "$1/export.tmp"; exec sleep 7201' sh "${fs13_lab:?}/app"
sleep 1
EOF

in13 && cat > scenario/writes.sh <<'EOF'
#!/usr/bin/env bash
# Part 6: three directories, three faults, in random order
set -euo pipefail
in13   # the lab directory
mapfile -t fs13_dirs < <(shuf -e "${fs13_lab:?}"/{north,south,west})
mkdir -p "${fs13_dirs[@]}"
for fs13_dir in "${fs13_dirs[@]}"; do
  while own13 "$fs13_dir" && mountpoint -q "$fs13_dir"; do sudo umount "$fs13_dir"; done
done
sudo mount -t tmpfs -o size=8M,mode=1777 tmpfs "${fs13_dirs[0]:?}"
sudo mount -t tmpfs -o size=8M,mode=1777,nr_inodes=200 tmpfs "${fs13_dirs[1]:?}"
sudo mount -t tmpfs -o size=8M,mode=1777 tmpfs "${fs13_dirs[2]:?}"
head -c 8M /dev/zero > "${fs13_dirs[0]:?}/archive.bin"
touch "${fs13_dirs[1]:?}"/session-{001..199}
echo "region=eu" > "${fs13_dirs[2]:?}/settings.conf"
own13 "${fs13_dirs[2]}" && sudo mount -o remount,ro "${fs13_dirs[2]}"
EOF

in13 && cat > scenario/service.sh <<'EOF'
#!/usr/bin/env bash
# Part 7: a process with its own mount namespace
set -euo pipefail
in13   # the lab directory
mkdir -p "${fs13_lab:?}/data"
echo "order 1001" > "${fs13_lab:?}/data/orders.txt"
sudo systemctl stop "fslab-${fs13_lab##*.}-service" 2> /dev/null || true   # from an earlier run
sudo systemd-run --quiet --collect --unit="fslab-${fs13_lab##*.}-service" -p Type=exec \
  -p TemporaryFileSystem="${fs13_lab:?}/data" sleep 7202
EOF
```

</details>

**Check**: `ls "$fs13_lab/scenario"` lists `service.sh`, `worker.sh`, and `writes.sh`.

### Part 1: Read the Map

**Goal**: Find out, with commands, which directories directly under `/` are symbolic links, which are mount points, and which DNS servers are configured for this machine.

<details>
<summary>Hint</summary>

`find` can print links with their targets (`-type l -printf`). `findmnt` lists mount points. For DNS, check what kind of file `/etc/resolv.conf` is and whether the address in it belongs to this machine.
</details>

<details>
<summary>Solution</summary>

```bash
# Symbolic links directly under /
find / -maxdepth 1 -type l -printf '%p -> %l\n'

# Mount points directly under /
findmnt -rno TARGET,FSTYPE | grep -E '^/[^/]* '

# The resolver file, its content, and the servers behind it
ls -l /etc/resolv.conf
grep nameserver /etc/resolv.conf
resolvectl dns
```

You see `/bin`, `/lib`, and `/sbin` pointing into `/usr`, and mounts such as `/`, `/dev`, `/proc`, `/run`, and `/sys`. On a default Ubuntu installation the address in `/etc/resolv.conf` is `127.0.0.53`, a loopback address, so it cannot be a server on your network. `resolvectl dns` lists the configured servers per network interface. The list does not say which server answers a given query, because that depends on the queried name and the routing domains.
</details>

**Check**: `mountpoint /proc` answers `/proc is a mountpoint`. Test two directories from each of your lists with `mountpoint` and `readlink`.

### Part 2: Check Two Claims Against the Kernel

During an incident, two colleagues make a claim each:

1. "The network card is dead. Reboot the machine."
2. "Somebody deleted `/dev/null`, and a script created an ordinary file with that name. That file is filling the disk."

**Goal**: For each claim, decide whether `/proc`, `/sys`, or `/dev` holds the evidence. Then read files only, without `ip` or `ifconfig`, and say whether this machine confirms the claim, refutes it, or leaves it open. If it stays open, name the observation that would decide it.

Then judge the first claim for two other machines. These readings are constructed for the exercise. While they were taken, a neighbour sent one `ping` per second to each machine, through the card in question:

| | Machine A | Machine B |
|---|---|---|
| `operstate` | `up` | `up` |
| Received bytes, first reading | 48211907 | 7340812 |
| Received bytes, 5 seconds later | 48212397 | 7340812 |

<details>
<summary>Hint</summary>

A link state is one file per interface. Traffic is a counter, so one reading proves little. Before you read anything into a counter that stands still, ask whether any traffic was due. For the second claim, ask what type of file it is, not what it contains.
</details>

<details>
<summary>Solution</summary>

```bash
# Claim 1: the state of every interface, then the traffic counters twice
grep . /sys/class/net/*/operstate
cat /proc/net/dev; sleep 5; cat /proc/net/dev

# Claim 2: the file type and the device numbers
stat -c '%F, major %t, minor %T' /dev/null
```

1. `/sys` gives the state and `/proc` the traffic. What they prove depends on the readings:

   | Readings | Conclusion |
   |---|---|
   | `up`, received bytes rise | Refuted: the card receives data |
   | `up`, counters stand still | Open: a healthy card without traffic looks the same |
   | `down` | The interface cannot transfer data now, but an unplugged cable or an administrator who switched it off gives the same state |

   The second case needs traffic that must arrive through this card, such as a `ping` from a neighbour. Machines A and B had that. A received 490 bytes, five frames of 98 bytes, so its card works. B received nothing although five frames were due, so there is a fault between the neighbour and this counter. The counter does not say whether the cable, the switch, the card, or its driver is to blame.

   The loopback interface `lo` reports `unknown`, which is normal: its driver does not set a state. ([Kernel: operational states](https://docs.kernel.org/networking/operstates.html)) In no case do the readings call for a reboot, which would only destroy evidence.
2. `/dev/null` is a `character special file` with major 1 and minor 3, the numbers that the kernel reserves for it. ([Kernel: allocated devices](https://docs.kernel.org/admin-guide/devices.html)) That refutes the claim for this machine. An ordinary file would show `regular file` and a size that grows.
</details>

**Check**: `stat -c %F /etc/hosts` prints `regular file`, so you have seen both answers that the second test can give.

### Part 3: Question a Running Process

```bash
in13 && bash scenario/worker.sh
in13 && WORKER_PID=$(systemctl show --property=MainPID --value "fslab-${fs13_lab##*.}-worker")
```

You take over a program without documentation and know only its PID. An operator adds: "It had a temporary export file. I deleted the file, but the disk space did not come back."

**Goal**: Use only `/proc` (no `ps`, no `lsof`) to answer: which command is it, in which state is it, in which directory does it run, and where does its output go? Then prove where the operator's disk space is.

<details>
<summary>Hint</summary>

Each answer is an entry in `/proc/$WORKER_PID/`. Two of the entries are ordinary text, one is a symbolic link, and one is a directory full of symbolic links. `stat -L` follows such a link to the open file, even when the file has no name any more.
</details>

<details>
<summary>Solution</summary>

```bash
tr '\0' ' ' < /proc/$WORKER_PID/cmdline; echo
grep -E '^(Name|State|PPid)' /proc/$WORKER_PID/status
readlink /proc/$WORKER_PID/cwd
ls -l /proc/$WORKER_PID/fd

# The open file without a name: links, size, and allocated blocks of 512 bytes
stat -L -c '%h links, %s bytes, %b blocks' /proc/$WORKER_PID/fd/9
```

The command is `sleep 7201` and its state is `S (sleeping)`. `cwd` points to the `app` directory, and descriptors 1 and 2 point to `service.log` in it.

Descriptor 9 points to `export.tmp (deleted)`. The file has `0 links`, so no directory lists it, but it still has 20971520 bytes and its blocks. The operator removed a name, and the kernel frees the data only when the last descriptor is closed. ([`unlink(2)`](https://man7.org/linux/man-pages/man2/unlink.2.html)) Stopping the process does that; Clean Up will.
</details>

**Check**: Write a line into the log file you found, then read it through the descriptor: `cat /proc/$WORKER_PID/fd/1`.

### Part 4: Three Names, One Configuration File

```bash
in13 && mkdir -p links
in13 && rm -f links/{app,hard,soft}.conf   # lets you start this part again
in13 && echo "port=80" > links/app.conf
in13 && ln links/app.conf links/hard.conf
in13 && ln -s app.conf links/soft.conf
in13 && ls -li links
```

**Goal**: Predict what each of the three names shows after each step. Fill in this table on paper first, then run the steps one at a time and look at the files after each.

| Step | `app.conf` | `hard.conf` | `soft.conf` |
|---|---|---|---|
| 1. `in13 && echo "debug=on" >> links/hard.conf` | | | |
| 2. `in13 && sed -i 's/port=80/port=8080/' links/app.conf` | | | |
| 3. `in13 && rm links/app.conf` | | | |

<details>
<summary>Hint</summary>

Steps 1 and 2 both change a file, but not in the same way. Compare the inode numbers with `ls -li` before and after each step.
</details>

<details>
<summary>Solution</summary>

```bash
# Step 1: append through the hard link
in13 && echo "debug=on" >> links/hard.conf
in13 && ls -li links && tail -n +1 links/*.conf

# Step 2: replace the file behind the name app.conf
in13 && sed -i 's/port=80/port=8080/' links/app.conf
in13 && ls -li links && tail -n +1 links/*.conf

# Step 3: remove the name app.conf; tail reports an error for soft.conf
in13 && rm links/app.conf
in13 && tail -n +1 links/*.conf
```

1. All three names show `port=80` and `debug=on`. There is one inode, and the write changed it.
2. `app.conf` and `soft.conf` show `port=8080`, while `hard.conf` still shows `port=80`. `sed -i` wrote a temporary file and renamed it to `app.conf`. The hard link stays with the old inode, whose link count drops to 1. The symbolic link follows the name, so it finds the new file.
3. `hard.conf` still works. `soft.conf` is broken: `No such file or directory`.

This is why a hard link is a poor way to share a configuration file, and why a backup made of hard links protects against deletion but not against a program that overwrites the file in place.
</details>

**Check**: `in13 && stat -c '%h %n' links/hard.conf` prints a link count of `1`.

### Part 5: Place Four Files

A thumbnail service has four kinds of files: a signing key, the original uploads, generated thumbnails, and a Unix socket.

**Goal**: Choose a directory for each, and say which one needs a backup. Then prove from this machine which of your four directories loses its content at a reboot.

<details>
<summary>Hint</summary>

Use the four questions of the Decision Framework. For the proof, ask which filesystem type lies behind each path.
</details>

<details>
<summary>Solution</summary>

- The signing key is configuration that must stay secret: `/etc/<service>`, readable only by the service account. Restore it from your secret store, not from a general backup.
- The uploads cannot be recreated: `/var/lib/<service>` or a dedicated volume. They need the backup, and they grow, so a separate filesystem contains the damage.
- The thumbnails can be generated again from the uploads: `/var/cache/<service>` with a size limit. Losing them costs CPU time, not data.
- The socket exists only while the service runs: `/run/<service>`.

```bash
for path in /etc /var/lib /var/cache /run; do
  echo "$path is on: $(findmnt -no TARGET,FSTYPE -T "$path")"
done
```

`/run` is a `tmpfs`, so a reboot empties it. The others lie on a disk filesystem. If you put thumbnails and uploads in one directory, a cleanup during a full-disk incident becomes dangerous, because nobody can tell disposable files from originals.
</details>

**Check**: Every directory you chose appears in the Decision Framework table, in the row that matches the lifetime of the file.

### Part 6: Diagnose Three Failed Writes

**Exercise scenario:** An application stores data in three directories: `north`, `south`, and `west`. Since this morning it logs `cannot save` for all three, and it does not log the reason. The script draws the directories at random, so the names tell you nothing.

```bash
in13 && bash scenario/writes.sh

# What the application does; like many programs, it hides the real error
try_write() {
  in13 && for fs13_dir in "$fs13_lab"/{north,south,west}; do
    if { echo "probe" > "${fs13_dir:?}/new.txt"; } 2>/dev/null; then echo "${fs13_dir##*/}: saved"; else echo "${fs13_dir##*/}: cannot save"; fi
  done
}
try_write
```

**Goal**: For each directory, name the cause and the evidence that proves it. Then make all three writable again. You may delete files whose names start with `session-`, because those sessions have expired. Everything else must survive, and `chmod` is not needed.

Write one line per directory before you repair anything: directory, evidence, cause, repair.

<details>
<summary>Hint: which evidence to collect</summary>

Three things can refuse a new file even when the permissions are right: no free space, no free inodes, and a read-only mount. One `df` command can show the first two side by side (`--output=target,pcent,ipcent`). The mount options come from `findmnt`.
</details>

<details>
<summary>Hint: which repair fits which evidence</summary>

Deleting files helps only if they are the resource that ran out. Where nothing may be deleted, the filesystem has to grow; a `tmpfs` accepts a new limit with `mount -o remount,size=`. For a read-only mount, neither helps.
</details>

<details>
<summary>Worked solution</summary>

Collect the same evidence for all three directories:

```bash
in13 && for d in north south west; do
  df --output=target,pcent,ipcent "$fs13_lab/$d" | tail -n 1
  findmnt -no OPTIONS -M "$fs13_lab/$d"
  ls "$fs13_lab/$d" | head -n 3
done
```

The evidence decides, so your directory names will differ:

| Evidence | Cause | Repair |
|---|---|---|
| `Use%` is 100, `IUse%` is low | No free blocks | `archive.bin` must stay, so enlarge the filesystem |
| `IUse%` is 100, `Use%` is low, many small files | No free inodes | Delete the expired sessions |
| Both are low, the options start with `ro` | Read-only mount | Remount it writable, after you know why it was read-only |

The same decisions as commands. Each repair sits next to the evidence that calls for it, so it can only reach that directory:

```bash
in13 && for fs13_dir in "$fs13_lab"/{north,south,west}; do
  read -r space inodes < <(df --output=pcent,ipcent "$fs13_dir" | tail -n 1 | tr -d '%')
  if [[ $(findmnt -no OPTIONS -M "$fs13_dir") == ro,* ]]; then
    echo "${fs13_dir##*/}: read-only"
    own13 "$fs13_dir" && sudo mount -o remount,rw "$fs13_dir"
  elif (( inodes == 100 )); then
    echo "${fs13_dir##*/}: no free inodes"
    rm "${fs13_dir:?}"/session-*
  elif (( space == 100 )); then
    echo "${fs13_dir##*/}: no free blocks"
    own13 "$fs13_dir" && sudo mount -o remount,size=16M "$fs13_dir"
  fi
done
```

Read the first word of the options, not any `ro` in the line: a healthy ext4 mount often lists `errors=remount-ro`. The two full filesystems return the same error text, `No space left on device`, so the message alone could not have told you which resource was missing. One more trace separates them: without free blocks, an empty `new.txt` appears, because creating the file worked and writing to it did not. On a real server, find out why a mount is read-only before you change it: the kernel log shows whether a disk error caused it.
</details>

**Check**: `try_write` prints `saved` three times, and `ls -l "$fs13_lab"/*/archive.bin` still shows 8388608 bytes.

### Part 7: The Missing Orders

```bash
in13 && bash scenario/service.sh
in13 && SERVICE_PID=$(systemctl show --property=MainPID --value "fslab-${fs13_lab##*.}-service")
```

The process with this PID is an order service. Its owner reports: "My service finds no files in `$fs13_lab/data`. Somebody deleted the orders. Restore the backup."

**Goal**: Before anybody restores anything, find out whether data was lost. Look at the directory yourself, then look at it as the service does, without stopping the service. If the two views differ, show what causes the difference.

<details>
<summary>Hint</summary>

`/proc/<pid>/root` shows the filesystem as that process sees it, and `/proc/<pid>/ns/mnt` identifies its mount namespace. `nsenter -t <pid> -m` runs a command inside that namespace.
</details>

<details>
<summary>Solution</summary>

```bash
# Your view, then the service's view of the same path
ls -lA "$fs13_lab/data"
sudo ls -lA "/proc/$SERVICE_PID/root$fs13_lab/data"

# The mount namespaces: yours, then the service's
readlink /proc/$$/ns/mnt
sudo readlink "/proc/$SERVICE_PID/ns/mnt"

# What lies on the directory inside the namespace, and what on the host
sudo nsenter -t "$SERVICE_PID" -m findmnt "$fs13_lab/data"
mountpoint "$fs13_lab/data"
```

You see `orders.txt`. The service's view prints only `total 0`: the read worked and found nothing. That line matters, because an error message in its place would prove nothing about the content.

The two namespace numbers differ, so the two processes can have different mounts. Inside the namespace a `tmpfs` covers the directory. On the host, `mountpoint` answers that the directory `is not a mountpoint`. The owner described the service's view correctly, but the conclusion was wrong: `orders.txt` is still on the host. A restored backup would land in the same covered directory, and the service would still not see it. In Kubernetes the same thing happens when a volume is mounted over a directory that already has content. The repair is a change to the volume definition, not a restore from backup.
</details>

**Check**: `cat "$fs13_lab/data/orders.txt"` on the host prints `order 1001`.

### Part 8: Where Does a Container's Write Go?

An overlay mount combines a read-only lower directory (the image) with a writable upper directory. Container runtimes use the same mechanism. Here `container` is the combined view:

```bash
in13 && mkdir -p cow/{image,writable,work,container}
in13 && echo "log_level=info" > cow/image/app.conf
in13 && head -c 5M /dev/zero > cow/image/model.bin
in13 && sudo mount -t overlay overlay -o "lowerdir=$fs13_lab/cow/image,upperdir=$fs13_lab/cow/writable,workdir=$fs13_lab/cow/work" "$fs13_lab/cow/container"
in13 && ls cow/container && ls -lA cow/writable
```

**Goal**: Predict the answers, then test them:

1. You append one byte to `container/model.bin`. What appears in `writable`, and how long is it?
2. You delete `container/app.conf`. Does `image/app.conf` still exist, and what appears in `writable`?

<details>
<summary>Hint</summary>

The image layer is read-only, so neither change can happen there. Look at `writable` after each step. `stat` can print the length of a file (`%s`) and the blocks that the filesystem allocated for it (`%b`).
</details>

<details>
<summary>Solution</summary>

```bash
# One byte more in the container
in13 && printf 'x' >> cow/container/model.bin
in13 && stat -c '%s bytes, %b blocks: %n' cow/{image,writable}/model.bin

# A deletion in the container
in13 && rm cow/container/app.conf
in13 && ls cow/container
in13 && ls -l cow/{image,writable}/app.conf
```

1. A complete second file. It was copied up before the byte was added: `image/model.bin` still has 5242880 bytes, and `writable/model.bin` has 5242881.
2. The image is unchanged. `writable` now holds a marker that hides the name from the combined view, called a whiteout. On the test machine it is a character device `app.conf` with the numbers `0, 0`. The kernel also accepts an empty file with a special attribute as a whiteout. ([Kernel documentation: Overlay Filesystem](https://docs.kernel.org/filesystems/overlayfs.html))

Length and disk space are two measurements. The block counts show the space: on the ext4 filesystem of the test machine, the copy also allocated about 5 MiB. A filesystem that lets files share blocks, such as Btrfs, can store the same copy in less, because the kernel tries to clone the data before it copies it. ([Linux 6.8: `copy_up.c`](https://github.com/torvalds/linux/blob/v6.8/fs/overlayfs/copy_up.c))

So deleting an image file in a running container frees no space in the image, and a small change to a large file copies the whole file. Data that changes belongs in a volume.
</details>

**Check**: `cat "$fs13_lab/cow/image/app.conf"` still prints `log_level=info`.

### Part 9: Read a Node's Evidence

You do not need a cluster for this part. The output below is constructed for the exercise, with the default eviction thresholds of Kubernetes 1.35. It belongs to a node called `worker-2`. Only read it: on your machine, its process IDs and paths would be something else.

**Exercise scenario:** `worker-2` reports `DiskPressure` every night. A teammate has already read `kubectl logs` of all pods, found little output, and wants to lower the size at which the kubelet rotates container logs.

```text
$ df --output=target,pcent,ipcent /var/lib/kubelet /var/lib/containerd
Mounted on          Use% IUse%
/                    38%    7%
/var/lib/containerd  94%   11%

$ sudo du -sh /var/log/pods
18M     /var/log/pods

$ cd /var/lib/containerd/io.containerd.snapshotter.v1.overlayfs/snapshots
$ sudo du -xh --max-depth=1 . | sort -h | tail -n 3
212M    ./58
41G     ./112
43G     .

$ sudo du -sh 112/fs/app/cache
40G     112/fs/app/cache

$ sudo grep -lE '^overlay / .*upperdir=[^,]*/snapshots/112/fs' /proc/[0-9]*/mounts
/proc/48213/mounts

$ sudo cat /proc/48213/cmdline | tr '\0' ' '
/app/report-server --cache-dir=/app/cache

$ sudo ls -l /proc/48213/fd | grep /app/cache
l-wx------ 1 root root 64 Dec 14 02:10 9 -> /app/cache/render-0412.tmp

$ sudo du -sm 112/fs/app/cache; sudo timeout 60 strace -f -y -s 0 -e trace=write -o /tmp/writes.txt -p 48213; sudo du -sm 112/fs/app/cache
40612   112/fs/app/cache
strace: Process 48213 attached
strace: Process 48213 detached
41636   112/fs/app/cache

$ grep -m 1 '</app/cache/' /tmp/writes.txt
48213 write(9</app/cache/render-0412.tmp>, ""..., 1048576) = 1048576

$ grep -o 'cri-containerd-[0-9a-f]\{13\}' /proc/48213/cgroup
cri-containerd-9b1d4e7a30c52

$ sudo crictl ps --id 9b1d4e7a30c52 -o json | grep -E 'pod.name"|pod.namespace"'
        "io.kubernetes.pod.name":  "report-7d9c5",
        "io.kubernetes.pod.namespace":  "default",

$ kubectl get pod report-7d9c5 -o jsonpath='{.spec.volumes[*].name}'
kube-api-access-x7k2p
```

**Goal**: Write down, with one line of evidence each:

1. Which filesystem is under pressure, and is it short of space or of inodes?
2. Which directory grows, does it belong to a container log, a volume, or the writable layer, and which process of which pod writes there? Which line only suggests that it writes, and which one proves it?
3. Would the teammate's change help?
4. What do you change so that it does not come back, and what must nobody do on the node in the meantime?
5. What does this output not prove?

<details>
<summary>Hint</summary>

Snapshot `112/fs` is the `writable` directory of Part 8, seen on a real node. Follow the chain from the directory to the process, from the process to its container, and from the container to the pod. `strace` lists the system calls of a process while it runs; with `-y` it adds the file behind each descriptor. The last command lists the volumes of the pod; `kube-api-access-…` is the API token that Kubernetes mounts by itself.
</details>

<details>
<summary>Solution</summary>

1. The filesystem at `/var/lib/containerd`, and it is short of space: 94 percent of the blocks are used, but only 11 percent of the inodes. The default threshold for the image filesystem is less than 15 percent of free space. ([Node-pressure eviction](https://v1-35.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)) The root filesystem, which holds the kubelet's data, is healthy.
2. `/app/cache` holds about 41G. The sizes before and after the trace show that it grew by 1024 MiB in that minute. Its files lie in the `upperdir` of snapshot `112`, so they are in the writable layer; files on a volume would not be there. One process has that layer as its root, PID 48213. That it holds a file in `/app/cache` open for writing only suggests the writer, because a process can keep a file open and write nothing. The trace proves it: PID 48213 wrote 1 MiB to `/app/cache/render-0412.tmp`. ([`strace(1)`](https://man7.org/linux/man-pages/man1/strace.1.html)) A trace slows the process down, so keep it short. Its cgroup names the container, and the container runtime names the pod: `report-7d9c5`. The volume list agrees, because it shows no volume of the pod's own.
3. No. All pod logs together take 18M, and they lie on the other filesystem.
4. Start where the data is made: give the cache a maximum size in the application, so that it deletes old entries itself. Then move it out of the writable layer: to an `emptyDir` with a `sizeLimit` mounted at `/app/cache`, or to a PersistentVolumeClaim if the cache must survive the pod. On this node an `emptyDir` lies below `/var/lib/kubelet`, so it uses space on `/`, and the size must fit there.

   Add an `ephemeral-storage` limit as a second line of defence, not as a wall. The kubelet does not refuse the write that crosses the limit. It measures the usage from time to time and evicts the pod when it finds too much, and the same goes for `sizeLimit`. A fast writer can bring the node to `DiskPressure` first, and then other pods can be evicted too. The kubelet applies these limits only on a disk layout that it can measure. ([Local ephemeral storage](https://v1-35.docs.kubernetes.io/docs/concepts/storage/ephemeral-storage/)) Check that it reports the usage of this pod: `kubectl get --raw /api/v1/nodes/worker-2/proxy/stats/summary` has an `ephemeral-storage` entry for each pod.

   Nobody deletes files below `snapshots` by hand, because containerd owns them. Deleting the pod is the supported way to release its writable layer.
5. It shows one night. It does not prove that this pod caused the pressure on the nights before, or why the cache has no limit. It also does not prove how much of the cache, or of the growth in that minute, came from PID 48213: the trace shows that it writes there, not that nobody else does. Collect the same output on another night before you call the problem solved.
</details>

**Check**: Your lines name one mount point, one directory, one PID, one pod, and a limit that the application itself keeps. If a line has no evidence from the output, go back to it.

### Clean Up

You can run this block again at any time, also after an interrupted lab. In a new terminal, first set `fs13_lab` to the printed path:

```bash
cd ~

clean_up() {
  local fs13_unit fs13_dir fs13_mounts
  fs13_lab=${fs13_lab%/}
  # Accept only a directory that Setup made, or one that is already gone
  case ${fs13_lab:-} in /tmp/fs-lab.*/*) false ;; /tmp/fs-lab.??????) [ ! -L "$fs13_lab" ] && { [ ! -e "$fs13_lab" ] || [ -f "$fs13_lab/.kubedojo-13" ]; } ;; *) false ;; esac ||
    { echo "fs13_lab is not set to a lab directory; nothing was removed" >&2; return 1; }
  # Stop each background process by name, and go on only when it is gone
  for fs13_unit in "fslab-${fs13_lab##*.}-worker" "fslab-${fs13_lab##*.}-service"; do
    [ "$(systemctl is-active "$fs13_unit")" = inactive ] || sudo systemctl stop "${fs13_unit:?}" || return
    [ "$(systemctl is-active "$fs13_unit")" = inactive ] || return
  done
  # Unmount what is still mounted, however often it was mounted
  for fs13_dir in "$fs13_lab"/{north,south,west} "$fs13_lab/cow/container"; do
    while [[ $fs13_dir == /tmp/fs-lab.??????/* ]] && mountpoint -q "$fs13_dir"; do sudo umount "$fs13_dir" || break 2; done
  done
  # Delete the directory only when the mount list was read and no longer names it
  fs13_mounts=$(findmnt -rno TARGET) || return
  if grep -F "$fs13_lab/" <<< "$fs13_mounts"; then return 1; fi
  # The marker goes last, so that an interrupted deletion can be repeated
  [[ ${fs13_lab:-} != /tmp/fs-lab.?????? || ! -f $fs13_lab/.kubedojo-13 ]] || { sudo rm -rf --one-file-system -- "$fs13_lab"/* && rm -rf --one-file-system -- "$fs13_lab"; }
}

if clean_up; then echo "clean"; else echo "not finished: solve the problem shown above, then run the block again"; fi
```

The block ends with `clean` only when both processes have stopped and `$fs13_lab` is deleted. It stops at the first step that fails, for example when `sudo` does not accept your password, and a second run skips what is already done. If `umount` reports `target is busy`, another terminal or program still uses that directory. Run `cd ~` in that terminal, then run the whole block again.

### Success Criteria

- [ ] Separated links, mount points, and ordinary directories under `/`, and named the configured DNS servers.
- [ ] Judged both claims in Part 2, named the tree that held the evidence, and said when a counter that stands still proves nothing.
- [ ] Found a process's command, directory, and log file using only `/proc`, and showed where the deleted file's space is.
- [ ] Explained every row of your Part 4 table with inode numbers.
- [ ] Chose a place for all four files in Part 5, and proved which one does not survive a reboot.
- [ ] Matched each failed write to its evidence, and repaired all three without deleting `archive.bin` or `settings.conf`.
- [ ] Explained with evidence why the order service and the host disagreed.
- [ ] Told the length of the copied file in Part 8 from the space it uses.
- [ ] Traced the node's `DiskPressure` from the filesystem to a directory, a process, and a pod, and named what the evidence leaves open.

## Sources

- [Filesystem Hierarchy Standard](https://specifications.freedesktop.org/fhs/latest/) - The official documentation for the FHS.
- [The `/proc` Filesystem](https://www.kernel.org/doc/html/latest/filesystems/proc.html) - Kernel documentation on the `/proc` interface.
- [Linux manual page: inode](https://man7.org/linux/man-pages/man7/inode.7.html) - The metadata an inode holds.
- [Linux manual page: link](https://man7.org/linux/man-pages/man2/link.2.html) and [unlink](https://man7.org/linux/man-pages/man2/unlink.2.html) - Hard links, their limits, and deletion of open files.
- [Linux manual page: symlink](https://man7.org/linux/man-pages/man7/symlink.7.html) - How symbolic links are followed.
- [Linux manual page: mke2fs](https://man7.org/linux/man-pages/man8/mke2fs.8.html) - The inode ratio of ext4.
- [Linux manual page: proc](https://man7.org/linux/man-pages/man5/proc.5.html) and [proc_sys_fs](https://man7.org/linux/man-pages/man5/proc_sys_fs.5.html) - Reference for `/proc` and the hard-link protection.
- [Linux manual page: sysfs](https://man7.org/linux/man-pages/man5/sysfs.5.html) - Userspace reference for `/sys`.
- [Linux manual page: fstab](https://man7.org/linux/man-pages/man5/fstab.5.html) - Field definitions and behavior for persistent mounts.
- [Linux manual page: mount](https://man7.org/linux/man-pages/man8/mount.8.html) and [findmnt](https://man7.org/linux/man-pages/man8/findmnt.8.html) - Mount behavior, options, and inspection.
- [Linux manual page: tmpfs](https://man7.org/linux/man-pages/man5/tmpfs.5.html) - Size and inode limits of memory-backed filesystems.
- [Linux manual page: mount_namespaces](https://man7.org/linux/man-pages/man7/mount_namespaces.7.html) and [unshare](https://man7.org/linux/man-pages/man1/unshare.1.html) - Separate mount views for processes.
- [Kernel documentation: Overlay Filesystem](https://docs.kernel.org/filesystems/overlayfs.html) - Layers, copy-up, and whiteouts.
- [systemd: Using /tmp/ and /var/tmp/ Safely](https://systemd.io/TEMPORARY_DIRECTORIES/) - Lifetime and risks of temporary directories.
- [Kubernetes documentation: Node-pressure eviction](https://v1-35.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/) - How kubelet reacts to node resource pressure.
- [Kubernetes documentation: Local ephemeral storage](https://v1-35.docs.kubernetes.io/docs/concepts/storage/ephemeral-storage/) - Writable layers, `emptyDir`, and their limits.
- [Kubernetes documentation: Logging architecture](https://v1-35.docs.kubernetes.io/docs/concepts/cluster-administration/logging/) - How Kubernetes handles container and node logs.
- [Kubernetes documentation: Static Pods](https://v1-35.docs.kubernetes.io/docs/tasks/configure-pod-container/static-pod/) - How kubelet manages static pod manifests.
- [containerd documentation](https://github.com/containerd/containerd/tree/main/docs) - Runtime documentation for containerd behavior and configuration.

## Next Module

Next: [Module 1.4: Users & Permissions](../module-1.4-users-permissions/) shows how Linux decides who can read, write, execute, and administer the filesystem paths you inspected here.
