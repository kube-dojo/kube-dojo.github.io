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

**Hypothetical scenario:** During a busy sale, healthy application pods are evicted from several nodes. The application code has not changed, the control plane answers, and the CPU graphs look ordinary, so the responders first read the deployment history and the network policies. The cause sits lower. An agent writes a debug log straight into a host directory under `/var/log`. The kubelet rotates the logs of containers, but it does not rotate files that a workload writes to the host itself. ([Kubernetes logging architecture](https://kubernetes.io/docs/concepts/cluster-administration/logging/)) The filesystem that holds `/var` fills up, the kubelet reports disk pressure, and evictions begin.

That kind of outage is hard to read until you know how Linux organizes the machine. The directory tree is an agreement between the kernel, the boot process, the service manager, the package manager, the container runtime, and the administrators. When `/etc` is treated like a scratchpad, configuration drift goes unnoticed. When `/var` is treated like an unlimited bucket, logs and runtime data can starve the node. When `/proc` and `/sys` are mistaken for ordinary directories, a careless write can change the running kernel.

This module teaches the hierarchy as an operational map rather than a memorization exercise. You will connect directory purpose to incident response, read virtual filesystems, reason about inodes and links, and trace how a Kubernetes 1.35 node depends on familiar Linux paths. Kubernetes examples use the short form `k`; define it once with `alias k=kubectl`.

## The Filesystem Hierarchy Standard as an Operations Contract

The [Filesystem Hierarchy Standard](https://refspecs.linuxfoundation.org/FHS_3.0/fhs/index.html) (FHS) gives Linux distributions a shared vocabulary for where software, configuration, runtime state, and variable data should live. It does not make every distribution identical, and modern systems add compatibility symlinks or distribution-specific directories, but it gives operators a reliable first guess under pressure. If a service is misconfigured, start near `/etc`; if disk usage is growing during normal operation, look under `/var`; if the question is about the live kernel or a running process, reach for `/proc` or `/sys` before assuming the answer is stored on disk.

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

The standard sorts files by two questions. Does the file change without an administrator's action (variable) or not (static)? Can one host store it for others to use (shareable) or not (unshareable)? Files that differ in either answer should live in different directories, so that they can sit on different filesystems. ([FHS 3.0, chapter 2](https://refspecs.linuxfoundation.org/FHS_3.0/fhs/index.html))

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

The file is a link into `/run`, so the next start of its owner replaces your edit. The address is not a DNS server on your network either. It is the local listener of `systemd-resolved`, which forwards the queries. `resolvectl status` shows the servers it really uses. ([`systemd-resolved(8)`](https://man7.org/linux/man-pages/man8/systemd-resolved.service.8.html)) `/etc` often holds only the interface, while another service owns the content.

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

The log names in the diagram are those of Debian and Ubuntu, where the `rsyslog` service writes them. Other distributions use other names, and some keep only the systemd journal. `journalctl` reads the journal on any machine that runs systemd.

The subdirectories differ in how you may repair them. State under `/var/lib` must survive restarts and needs a backup. Logs under `/var/log` can be rotated, shipped, and expired. A cache under `/var/cache` can be rebuilt. Temporary files under `/var/tmp` must survive a reboot, while the standard recommends that `/tmp` is emptied at boot. ([FHS 3.0, sections 3.18 and 5.15](https://refspecs.linuxfoundation.org/FHS_3.0/fhs/index.html))

Distributions carry out the `/tmp` rule in different ways. Ubuntu 24.04 keeps `/tmp` on disk and empties it at boot. Ubuntu 26.04 mounts a memory-backed `tmpfs` there. `findmnt /tmp` prints nothing in the first case and the mount in the second.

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
grep "model name" /proc/cpuinfo | head -1   # x86 only; ARM kernels print no model name
head -5 /proc/meminfo
cat /proc/loadavg
cut -d ' ' -f 1 /proc/uptime                # seconds since boot

# Your current shell ($$ is its PID)
tr '\0' ' ' < /proc/$$/cmdline; echo
ls -l /proc/$$/fd
grep -E "^(Name|State|Pid|PPid|Uid)" /proc/$$/status
```

`cmdline` separates the arguments with NUL bytes, so `tr` turns them into spaces. In `fd`, the numbers 0, 1, and 2 are standard input, output, and error; in a terminal all three point to a device such as `/dev/pts/0`. The four numbers after `Uid` are the real, effective, saved, and filesystem user ID.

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

Disk names depend on the hardware: `sda` for SATA and SCSI, `vda` for many virtual machines, `nvme0n1` for NVMe. Listing `/sys/block` is safer than guessing. In Kubernetes 1.35 the cgroup version decides which resource features work. ([Kubernetes: About cgroup v2](https://kubernetes.io/docs/concepts/architecture/cgroups/))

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

The worked diagnostic pattern is to start with the least invasive read-only interface. If a network interface appears down, inspect `/sys/class/net`, read counters in `/proc/net/dev`, and then check service logs under `/var/log` before writing a sysctl or restarting services.

**Pause and predict:** Which approach would you choose first on a production node: changing a kernel setting under `/proc/sys/net`, or collecting `/proc`, `/sys`, and log evidence?

<details>
<summary>Check your prediction</summary>

The evidence-first approach protects you from turning an unclear incident into a self-inflicted one. Collect the live kernel and log evidence before writing a sysctl or restarting services.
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

Inode pressure produces a distinctive failure mode. A filesystem can show gigabytes free in `df -h` while `touch newfile` fails because there are no free inodes left to describe new files. That usually happens in directories full of tiny files: session stores, package cache fragments, mail spools, extracted dependency trees, or application-generated scratch files.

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

A hard link cannot cross filesystem boundaries because an inode number has a meaning only inside one filesystem. The attempt fails with `Invalid cross-device link`. ([`link(2)`](https://man7.org/linux/man-pages/man2/link.2.html)) A different error, `Operation not permitted`, usually comes from a security setting: with `fs.protected_hardlinks` on, a user may not hard-link files of another owner unless they can read and write them. ([`proc_sys_fs(5)`](https://man7.org/linux/man-pages/man5/proc_sys_fs.5.html)) A symbolic link can cross those boundaries because it stores a path string, but that flexibility is also why it can become dangling. When a deployment process creates symlinks such as `current -> releases/2026-05-02`, it gains cheap rollback by moving a pointer, but it must also handle the case where the target is removed too early or mounted somewhere else inside a container namespace.

```bash
# Work in a new, empty directory
DEMO=$(mktemp -d)

echo "original content" > "$DEMO/original.txt"
ln "$DEMO/original.txt" "$DEMO/hardlink.txt"
ln -s original.txt "$DEMO/symlink.txt"
ls -li "$DEMO"

# Write through one name, read through the other
echo "modified via hardlink" >> "$DEMO/hardlink.txt"
cat "$DEMO/original.txt"

# Remove the first name
rm "$DEMO/original.txt"
cat "$DEMO/hardlink.txt"
cat "$DEMO/symlink.txt"

rm -r "$DEMO"
```

`ls -li` shows the same inode number and a link count of 2 for `original.txt` and `hardlink.txt`, and a different inode for the symbolic link. The first `cat` prints both lines. After `rm`, the hard link still prints both lines, while the last `cat` is meant to fail: `No such file or directory`.

Some programs do not change a file in place. `sed -i` and several editors write a new file and then give it the old name. The name then points to a new inode, and every other hard link keeps the old content. You will see that effect in the exercise.

Container filesystems make inode reasoning more relevant, not less. Image layers are read-only, and a running container usually receives a writable layer above them. When a process opens a file from an image layer for writing, the overlay filesystem first copies the whole file into the writable layer, whatever the size of the change. ([Kernel documentation: Overlay Filesystem](https://docs.kernel.org/filesystems/overlayfs.html)) This copy-on-write makes startup efficient, because containers share the unchanged files. It can also quietly consume host storage when an application keeps logs, caches, or a database in the container layer instead of a volume.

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

Mount options are as important as mount locations. A filesystem mounted read-only prevents writes regardless of directory permissions. Options such as `noexec`, `nosuid`, and `nodev` can reduce risk on temporary or user-controlled paths, while performance options such as `noatime` can reduce metadata writes for selected workloads. The right choice depends on the path's purpose, because an option that makes sense for `/tmp` can break software under `/var/lib` that needs to execute its own helpers. For example, `noexec` on `/var/lib/containerd` would stop every container from starting.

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

The six fields are the device, the mount point, the filesystem type, the options, a flag for the old `dump` tool, and the order of the boot-time check. Root gets `1` and other local filesystems get `2`; `0` means no check. ([`fstab(5)`](https://man7.org/linux/man-pages/man5/fstab.5.html)) XFS has `0` here because `fsck.xfs` checks nothing. ([`fsck.xfs(8)`](https://man7.org/linux/man-pages/man8/fsck.xfs.8.html)) `_netdev` makes systemd treat an entry as a network mount, and `nofail` lets the boot continue without it. ([`systemd.mount(5)`](https://man7.org/linux/man-pages/man5/systemd.mount.5.html))

Check a changed `fstab` while you still have a working system:

```bash
sudo findmnt --verify          # parses the file and checks every entry
sudo systemctl daemon-reload   # systemd reads fstab again
sudo mount -a                  # mounts what is declared and not yet mounted
```

Read every line marked `[E]`. A `[W]` that calls a swap file a regular file is harmless. A mistake that shows up here costs a minute. The same mistake at the next boot can leave the machine at an emergency prompt.

Memory-backed filesystems illustrate why the path name alone is not enough. A `tmpfs` behaves like a directory, but its contents live in memory (and in swap, when memory is short) and are gone after an unmount or a reboot. ([`tmpfs(5)`](https://man7.org/linux/man-pages/man5/tmpfs.5.html)) That suits scratch data and tests. It is dangerous for anything that must survive.

**Pause and predict:** What will `df -h /tmp/ramdisk` show after the mount, and what will `cat /tmp/ramdisk/test.txt` do after unmounting?

<details>
<summary>Check your prediction</summary>

After the mount, `df -h` shows a `tmpfs` of 100M with 0 used. After the unmount, the path is an ordinary empty directory again, so `cat` fails with `No such file or directory`. The file existed only in the `tmpfs`.
</details>

```bash
# Mount a tmpfs with a limit of 100 MiB
mkdir -p /tmp/ramdisk
sudo mount -t tmpfs -o size=100M tmpfs /tmp/ramdisk
df -h /tmp/ramdisk
findmnt /tmp/ramdisk

# Write, unmount, and look again; the last cat is meant to fail
echo "scratch note for the lab" > /tmp/ramdisk/test.txt
cat /tmp/ramdisk/test.txt
sudo umount /tmp/ramdisk
cat /tmp/ramdisk/test.txt

rmdir /tmp/ramdisk
```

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

These are the defaults of kubeadm and containerd. Managed services, hardened images, and custom configurations move some of them, so confirm that a path exists before you build on it. ([Kubernetes: files used by the kubelet](https://kubernetes.io/docs/reference/node/kubelet-files/), [kubeadm implementation details](https://kubernetes.io/docs/reference/setup-tools/kubeadm/implementation-details/), [containerd operations](https://github.com/containerd/containerd/blob/main/docs/ops.md))

```bash
# Is this a kubeadm-style Kubernetes node?
ls /etc/kubernetes/ 2>/dev/null || echo "Not a Kubernetes node, or a different layout"

# Pod directories are named after the pod UID; only root may read them
sudo ls /var/lib/kubelet/pods/ 2>/dev/null | head -5
```

Static pod manifests under `/etc/kubernetes/manifests` deserve special attention. The kubelet scans that directory and starts a pod for every manifest it finds, without asking the API server. That is how kubeadm starts the API server itself. The kubelet reads every file whose name does not start with a dot, whatever its extension, so a backup copy such as `kube-apiserver.yaml.bak` in the same directory counts as a second manifest. Keep backups somewhere else. ([Kubernetes: Static Pods](https://kubernetes.io/docs/tasks/configure-pod-container/static-pod/))

Logs are split in a similar way. An application writes to standard output, the container runtime stores that stream under `/var/log/pods`, and the kubelet rotates the files: by default at 10 MiB, with at most five files per container. `k logs` reads only the newest file, so older lines may still be on the node. ([Kubernetes logging architecture](https://kubernetes.io/docs/concepts/cluster-administration/logging/)) If lines are missing, check whether the application really writes to standard output, whether rotation has removed them, and whether it writes to a file inside its writable layer instead.

Volume debugging also crosses layers. A pod may declare a PersistentVolumeClaim, but kubelet still stages and mounts data below its data directory, and the container sees a namespace-specific mount inside the pod. If the application reports permission errors, do not stop at the YAML. Compare the pod specification, kubelet volume directories, mount options, filesystem type, ownership, and security context. That chain is how you connect a Kubernetes symptom to a Linux cause without guessing.

## Patterns & Anti-Patterns

### Pattern: Treat Path Purpose as Part of the Design

A reliable system has an explicit answer for where configuration, persistent state, logs, cache, runtime sockets, and temporary files live. Use `/etc` for host-level configuration, `/var/lib/<service>` for service-owned durable state, `/var/log` for logs, `/run` for runtime sockets and PID files, and temporary directories only for disposable work. This pattern works because it lets operating-system tools, backup jobs, security policies, and human responders reason from path purpose instead of reading application code during an outage.

### Pattern: Separate Growth Domains with Mounts and Monitoring

Put high-growth data such as logs, container runtime storage, and application state on filesystems whose capacity and inode usage can be monitored independently. This does not mean every server needs many partitions, but production nodes should make deliberate choices about `/var`, runtime data, and workload volumes. The benefit is containment: a verbose application fills its own filesystem, and the root filesystem keeps working. The price is that free space on one filesystem cannot help another, so each needs its own size estimate and alert.

### Pattern: Prefer Read-Only Observation Before Runtime Mutation

When investigating kernel or filesystem behavior, first read `/proc`, `/sys`, `findmnt`, `df`, `stat`, logs, and service configuration before writing tunables or restarting daemons. This pattern works because filesystem evidence is often transient, and changing the system too early destroys the state that would have explained the incident. After evidence collection, apply the smallest reversible change, document it, and then make persistence explicit through the correct configuration path rather than relying on an interactive command.

### Anti-Pattern: Using `/tmp` as an Accidental Database

Teams fall into this pattern because `/tmp` is writable, familiar, and easy to use during development. The failure arrives later when cleanup policies, reboots, container restarts, or memory-backed mounts remove data the application quietly depended on. The better alternative is to classify the data honestly: durable service data goes under `/var/lib` or a volume, cache goes under `/var/cache` or an explicit cache volume, and scratch data is the only thing that belongs in a temporary directory.

### Anti-Pattern: Editing Generated Files as Though They Were Source

Files such as resolver configuration, runtime socket links, generated unit fragments, and some Kubernetes node artifacts may be rendered by another service. A manual edit can appear to fix the problem until the owning service rewrites the file and the failure returns. The better alternative is to identify the owner with documentation, package metadata, symlinks, comments, and service configuration, then change the upstream source that renders the file.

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

**Pause and decide:** A thumbnail service has four kinds of files: a signing key, the original uploads, generated thumbnails, and a Unix socket. Where does each belong, and which one needs a backup?

<details>
<summary>Check your decision</summary>

- The signing key is configuration that must stay secret: `/etc/<service>`, readable only by the service account. Restore it from your secret store, not from a general backup.
- The uploads cannot be recreated: `/var/lib/<service>` or a dedicated volume. They need the backup, and they grow, so a separate filesystem contains the damage.
- The thumbnails can be generated again from the uploads: `/var/cache/<service>` with a size limit. Losing them costs CPU time, not data.
- The socket exists only while the service runs: `/run/<service>`.

If you put thumbnails and uploads in one directory, a cleanup during a full-disk incident becomes dangerous, because nobody can tell disposable files from originals.
</details>

## Did You Know?

- **The standard is older than most distributions**: its predecessor, FSSTND, was released on February 14, 1994. The name changed to FHS when the scope widened from Linux to other UNIX-like systems. ([FHS 3.0, section 7.2](https://refspecs.linuxfoundation.org/FHS_3.0/fhs/index.html))
- **Not quite everything is a file**: disks and terminals have entries in `/dev`, but network interfaces do not. You find them in `/sys/class/net`, and programs use them through sockets.
- **`/proc` is not stored on disk**: `/proc/meminfo` has a size of 0 in `ls -l`, because the kernel writes the content at the moment you read it.
- **`/dev/random` no longer blocks on a running system**: since Linux 5.6 it waits only early in the boot, until the kernel's random number generator is initialized. ([`random(4)`](https://man7.org/linux/man-pages/man4/random.4.html))

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Putting persistent data in `/tmp` | Development tests use writable scratch space, and nobody defines the data's required lifetime before deployment. | Move durable service data to `/var/lib/<service>` or an explicit volume, then keep only disposable scratch files in temporary paths. |
| Filling `/var` or `/var/log` partitions | Logs, runtime layers, package caches, or kubelet data grow during normal traffic until the filesystem has no room for critical writes. | Monitor `df -h` and `df -i`, configure log rotation, isolate high-growth paths where appropriate, and investigate the largest directories with `du`. |
| Modifying files in `/proc` or `/sys` without understanding | The paths look like ordinary files, so operators treat kernel runtime controls as harmless text files. | Prefer read-only inspection first, use documented `sysctl` or driver procedures for changes, and make persistent settings through supported configuration. |
| Confusing hard links with symbolic links | Both appear as names in a directory, but one shares an inode while the other stores a target path. | Use `ls -li`, `stat`, and `ls -l` to inspect inode numbers and link targets before cleanup, backup, or deployment changes. |
| Forgetting mount namespaces in containers | The same absolute path exists on the host and in the container, so teams assume both processes see the same filesystem. | Compare the host view, container view, and Kubernetes volume configuration, then pass required paths through explicit volumes or hostPath mounts. |
| Running out of inodes | Many tiny files consume inode records while block usage still looks healthy, making `df -h` misleading. | Check `df -i`, find directories with excessive file counts, clean the real source, and choose filesystem parameters that match the workload. |
| Editing generated configuration files | A rendered file appears to be the right target, but another service owns and rewrites it. | Identify the generator, change the upstream source, reload the owning service, and document the durable configuration path. |

## Quiz

<details>
<summary>A Kubernetes 1.35 node reports <code>DiskPressure</code> and evicts pods. A teammate runs <code>df -h /var</code>, sees 40 percent used, and calls the alert wrong. What do you check before you agree?</summary>

Run `df --output=target,pcent,ipcent` for `/var/lib/kubelet` and for the image store under `/var/lib/containerd`. The kubelet also watches inodes: by default it evicts when less than 5 percent of the inodes of the node filesystem are free, whatever the free space. ([Node-pressure eviction](https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)) The second possibility is a different filesystem: `findmnt -T` shows whether the image store is on the mount your teammate measured. If inodes are the cause, find the directory with the many small files with `sudo du --inodes -x --max-depth=2 /var | sort -n | tail`; a larger file limit or a deleted archive will not help.
</details>

<details>
<summary>A service fails after reboot because its cache directory was stored on a memory-backed mount. How do you evaluate the placement decision?</summary>

First classify the data by lifetime: if the service requires the data after reboot, it was not merely cache or scratch data and should not live on `tmpfs`. A memory-backed filesystem is appropriate for fast, disposable work, but it trades persistence for speed and consumes memory rather than disk. The durable alternative is a service-owned directory under `/var/lib/<service>` or an explicit persistent volume. If the data is truly rebuildable, update the service so it rebuilds the cache automatically and documents the expected cold-start behavior.
</details>

<details>
<summary>You delete a large log file, but <code>df -h</code> still shows the filesystem as full. What do you check next?</summary>

Check whether a running process still has the deleted file open, through `/proc/<pid>/fd` or with `sudo lsof +L1`, which lists open files without a name. Deleting a directory entry removes the name, but the inode and data blocks can remain allocated until the last open file descriptor closes. This is an inode and reference-counting issue, not a failure of `rm`. Restarting or signaling the owning process to reopen logs can release the space, but you should first identify the process and preserve any evidence needed for the incident.
</details>

<details>
<summary>Two administrators try to hard-link <code>/etc/app.conf</code> into <code>/var/lib/myapp</code>. The first gets <code>Invalid cross-device link</code>, the second, on another server, gets <code>Operation not permitted</code>. What does each error tell you, and what do you suggest instead?</summary>

The first error means that the two directories are on different filesystems, and an inode belongs to exactly one filesystem. `findmnt -T` on both paths confirms it, and no privilege changes it. The second error means that both paths are on one filesystem, but `fs.protected_hardlinks` refuses the link because an ordinary user neither owns the file nor may write to it. `sudo` would make it work, but a hard link is still the wrong design: the next editor or package update that replaces `/etc/app.conf` creates a new inode, and the copy in `/var/lib/myapp` silently keeps the old content. Let the service read the file in `/etc`, or use a symbolic link, which follows the name.
</details>

<details>
<summary>On a node, <code>/var/log/app/error.log</code> contains the errors you need. <code>kubectl exec</code> into the pod shows an empty <code>/var/log/app</code>. A teammate wants to restore the file into the container. What do you say?</summary>

Nothing is lost. The pod has its own mount namespace, so the same path can lead to a different filesystem. Look at `volumes` and `volumeMounts` in the pod specification, and run `findmnt -T /var/log/app` in the container if the image has it, or read `/proc/<pid>/root/var/log/app` from the node. A volume mounted at that path, such as an `emptyDir`, hides what the image has there and has nothing to do with the host directory. Copying the file would change nothing about the cause. If the container should see the host file, the pod specification must say so with a `hostPath` volume.
</details>

<details>
<summary>An application image starts small, but every running container slowly consumes host storage without writing to a mounted volume. Which filesystem mechanism explains this?</summary>

Copy-on-write container storage is the likely mechanism. When the process modifies files from read-only image layers, the runtime copies those files into the container's writable layer, which consumes host storage under the runtime data directory. This often happens when applications write logs, caches, package updates, or mutable state into the container filesystem. Investigate `/var/lib/containerd` or the configured runtime storage path, then move intentional persistence to a volume and disposable output to the expected logging stream.
</details>

<details>
<summary>You need to debug why a filesystem is mounted read-only during boot. Which evidence do you gather before changing configuration?</summary>

Compare what is declared with what happened. `findmnt -T <path>` shows the live options, and `/etc/fstab` shows the requested ones. If `fstab` asks for `ro`, somebody chose it. If it does not, the kernel probably switched the filesystem to read-only after an error; ext4 does that when it is mounted or formatted with `errors=remount-ro`. ([`mount(8)`](https://man7.org/linux/man-pages/man8/mount.8.html)) Read the kernel messages with `sudo journalctl -k -b` or `sudo dmesg`. Do not rely on files under `/var/log` alone, because a filesystem that turned read-only could not store the message about it. Remounting it writable, or editing `fstab`, before you know the cause can make the damage worse.
</details>

## Hands-On Exercise: Filesystem Deep Dive

**Objective**: Answer questions about a running machine from its filesystem, and repair failed writes from evidence.

**Environment**: A disposable Ubuntu 24.04 virtual machine where you may use `sudo`. Everything you create stays in `~/fs-lab`; Parts 4 to 6 mount filesystems inside that directory. To reset, run the cleanup block at the end, or delete the machine. Use one Bash session for all parts, because later blocks reuse variables from earlier ones.

Each part states a goal first. Try it before you open the hint, and write your answer down before you open the solution.

### Part 1: Read the Map

**Goal**: Find out, with commands, which directories directly under `/` are symbolic links, which are mount points, and which DNS servers this machine really asks.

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

You see `/bin`, `/lib`, and `/sbin` pointing into `/usr`, and mounts such as `/`, `/dev`, `/proc`, `/run`, and `/sys`. On a default Ubuntu installation the address in `/etc/resolv.conf` is `127.0.0.53`, a loopback address, so it cannot be a server on your network. `resolvectl dns` lists the real servers per network interface.
</details>

**Check**: `mountpoint /proc` answers `/proc is a mountpoint`. Test two directories from each of your lists with `mountpoint` and `readlink`.

### Part 2: Question a Running Process

This starts a small background program in a directory of its own:

```bash
mkdir -p ~/fs-lab/app
( cd ~/fs-lab/app && exec sleep 1801 > service.log 2>&1 ) &
APP_PID=$!
sleep 1
```

**Goal**: Use only files under `/proc` (no `ps`, no `lsof`) to answer: which command is it, in which state is it, in which directory does it run, and where does its output go?

<details>
<summary>Hint</summary>

Each answer is one entry in `/proc/$APP_PID/`. Two of the entries are ordinary text, one is a symbolic link, and one is a directory full of symbolic links.
</details>

<details>
<summary>Solution</summary>

```bash
tr '\0' ' ' < /proc/$APP_PID/cmdline; echo
grep -E '^(Name|State|PPid)' /proc/$APP_PID/status
readlink /proc/$APP_PID/cwd
ls -l /proc/$APP_PID/fd
```

The command is `sleep 1801` and its state is `S (sleeping)`. `cwd` points to the `app` directory, and descriptors 1 and 2 point to `service.log` in it. With these four reads you can find the log of a service whose documentation you do not have.
</details>

**Check**: Write a line into the log file you found, then read it through the descriptor: `cat /proc/$APP_PID/fd/1`.

### Part 3: Three Names, One Configuration File

```bash
mkdir -p ~/fs-lab/links
echo "port=80" > ~/fs-lab/links/app.conf
ln ~/fs-lab/links/app.conf ~/fs-lab/links/hard.conf
ln -s app.conf ~/fs-lab/links/soft.conf
ls -li ~/fs-lab/links
```

**Goal**: Predict what each of the three names shows after each step. Fill in this table on paper first, then run the steps one at a time and look at the files after each.

| Step | `app.conf` | `hard.conf` | `soft.conf` |
|---|---|---|---|
| 1. `echo "debug=on" >> ~/fs-lab/links/hard.conf` | | | |
| 2. `sed -i 's/port=80/port=8080/' ~/fs-lab/links/app.conf` | | | |
| 3. `rm ~/fs-lab/links/app.conf` | | | |

<details>
<summary>Hint</summary>

Steps 1 and 2 both change a file, but not in the same way. Compare the inode numbers with `ls -li` before and after each step.
</details>

<details>
<summary>Solution</summary>

```bash
# Step 1: append through the hard link
echo "debug=on" >> ~/fs-lab/links/hard.conf
ls -li ~/fs-lab/links; tail -n +1 ~/fs-lab/links/*.conf

# Step 2: replace the file behind the name app.conf
sed -i 's/port=80/port=8080/' ~/fs-lab/links/app.conf
ls -li ~/fs-lab/links; tail -n +1 ~/fs-lab/links/*.conf

# Step 3: remove the name app.conf; tail reports an error for soft.conf
rm ~/fs-lab/links/app.conf
tail -n +1 ~/fs-lab/links/*.conf
```

1. All three names show `port=80` and `debug=on`. There is one inode, and the write changed it.
2. `app.conf` and `soft.conf` show `port=8080`, while `hard.conf` still shows `port=80`. `sed -i` wrote a new file and gave it the name `app.conf`. The hard link stays with the old inode, whose link count drops to 1. The symbolic link follows the name, so it finds the new file.
3. `hard.conf` still works. `soft.conf` is broken: `No such file or directory`.

This is why a hard link is a poor way to share a configuration file, and why a backup made of hard links protects against deletion but not against a program that overwrites the file in place.
</details>

**Check**: `stat -c '%h %n' ~/fs-lab/links/hard.conf` prints a link count of `1`.

### Part 4: Diagnose Three Failed Writes

**Exercise scenario:** An application stores data in three directories: `north`, `south`, and `west`. Since this morning it logs `cannot save` for all three, and it does not log the reason. The setup gives each directory a different fault, in random order, so the names tell you nothing.

```bash
mkdir -p ~/fs-lab/{north,south,west}
order=($(shuf -e north south west))
FAULT1=~/fs-lab/${order[0]} FAULT2=~/fs-lab/${order[1]} FAULT3=~/fs-lab/${order[2]}

sudo mount -t tmpfs -o size=8M,mode=1777 tmpfs "$FAULT1"
sudo mount -t tmpfs -o size=8M,mode=1777,nr_inodes=200 tmpfs "$FAULT2"
sudo mount -t tmpfs -o size=8M,mode=1777 tmpfs "$FAULT3"
head -c 8M /dev/zero > "$FAULT1/archive.bin"
touch "$FAULT2"/session-{001..199}
echo "region=eu" > "$FAULT3/settings.conf"
sudo mount -o remount,ro "$FAULT3"
unset order FAULT1 FAULT2 FAULT3

# What the application does; like many programs, it hides the real error
try_write() {
  for d in north south west; do
    if { echo "probe" > ~/fs-lab/$d/new.txt; } 2>/dev/null; then echo "$d: saved"; else echo "$d: cannot save"; fi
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
for d in north south west; do
  df --output=target,pcent,ipcent ~/fs-lab/$d | tail -n 1
  findmnt -no OPTIONS -M ~/fs-lab/$d
  ls ~/fs-lab/$d | wc -l
done
```

The evidence decides, so your directory names will differ:

| Evidence | Cause | Repair |
|---|---|---|
| `Use%` is 100, `IUse%` is low | No free blocks | `archive.bin` must stay, so enlarge the filesystem |
| `IUse%` is 100, `Use%` is low, many small files | No free inodes | Delete the expired sessions |
| Both are low, the options start with `ro` | Read-only mount | Remount it writable, after you know why it was read-only |

The same decisions as commands, which read the evidence instead of a directory name:

```bash
for d in north south west; do
  dir=~/fs-lab/$d
  read -r space inodes < <(df --output=pcent,ipcent "$dir" | tail -n 1 | tr -d '%')
  if [[ $(findmnt -no OPTIONS -M "$dir") == ro,* ]]; then READ_ONLY=$dir
  elif (( inodes == 100 )); then NO_INODES=$dir
  elif (( space == 100 )); then NO_SPACE=$dir
  fi
done
echo "read-only: $READ_ONLY"; echo "no inodes: $NO_INODES"; echo "no space: $NO_SPACE"

sudo mount -o remount,size=16M "$NO_SPACE"
rm "$NO_INODES"/session-*
sudo mount -o remount,rw "$READ_ONLY"
```

Read the first word of the options, not any `ro` in the line: a healthy ext4 mount often lists `errors=remount-ro`. The two full filesystems return the same error text, `No space left on device`, so the message alone could not have told you which resource was missing. One more trace separates them: without free blocks, an empty `new.txt` appears, because creating the file worked and writing to it did not. On a real server, find out why a mount is read-only before you change it: the kernel log shows whether a disk error caused it.
</details>

**Check**: `try_write` prints `saved` three times, and `ls -l ~/fs-lab/*/archive.bin` still shows 8388608 bytes.

### Part 5: One Path, Two Views

Containers see their own mount tree. You can build that situation without a container:

```bash
mkdir -p ~/fs-lab/data
echo "order 1001" > ~/fs-lab/data/orders.txt
sudo -v
sudo unshare --mount sh -c "mount -t tmpfs tmpfs $HOME/fs-lab/data && exec sleep 1802" &
sleep 2
SERVICE_PID=$(pgrep -f -x 'sleep 1802')
```

The process `sleep 1802` stands for a service in a container. Its owner reports: "The directory `data` is empty. Somebody deleted the orders."

**Goal**: Prove, without stopping the process, that both the owner's observation and your view of the host are true, and that no data is lost. Show the mount that makes the difference.

<details>
<summary>Hint</summary>

`/proc/<pid>/root` shows the filesystem as that process sees it, and `/proc/<pid>/ns/mnt` identifies its mount namespace. `nsenter -t <pid> -m` runs a command inside that namespace.
</details>

<details>
<summary>Solution</summary>

```bash
# The host's view, then the process's view of the same path
ls ~/fs-lab/data
sudo ls -A "/proc/$SERVICE_PID/root$HOME/fs-lab/data" | wc -l

# Two different mount namespaces
sudo readlink /proc/$$/ns/mnt /proc/$SERVICE_PID/ns/mnt

# The mount that hides the file, visible only inside the namespace
sudo nsenter -t "$SERVICE_PID" -m findmnt "$HOME/fs-lab/data"
findmnt "$HOME/fs-lab/data" || echo "not a mount point on the host"
```

The host lists `orders.txt`, the process sees `0` entries, and the namespace numbers differ. Inside the namespace a `tmpfs` covers the directory. On the host there is no such mount, so the file was never touched. In Kubernetes the same thing happens when a volume is mounted over a directory that already has content. The repair is a change to the volume definition, not a restore from backup.
</details>

**Check**: `cat ~/fs-lab/data/orders.txt` on the host prints `order 1001`.

### Part 6: Where Does a Container's Write Go?

An overlay mount combines a read-only lower directory (the image) with a writable upper directory. Container runtimes use the same mechanism. Here `container` is the combined view:

```bash
COW=~/fs-lab/cow
mkdir -p "$COW"/{image,writable,work,container}
echo "log_level=info" > "$COW/image/app.conf"
head -c 5M /dev/zero > "$COW/image/model.bin"
sudo mount -t overlay overlay -o "lowerdir=$COW/image,upperdir=$COW/writable,workdir=$COW/work" "$COW/container"
ls "$COW/container"
du -sh --apparent-size "$COW/writable"
```

**Goal**: Predict the answers, then test them:

1. You append one byte to `container/model.bin`. How much does `writable` grow?
2. You delete `container/app.conf`. Does `image/app.conf` still exist, and what appears in `writable`?

<details>
<summary>Hint</summary>

The image layer is read-only, so neither change can happen there. Look at `writable` with `ls -l` and `du` after each step.
</details>

<details>
<summary>Solution</summary>

```bash
# One byte more in the container
printf 'x' >> "$COW/container/model.bin"
ls -l "$COW/image/model.bin" "$COW/writable/model.bin"

# A deletion in the container
rm "$COW/container/app.conf"
ls "$COW/container"
ls -l "$COW/image/app.conf" "$COW/writable/app.conf"
```

1. By 5 MiB. The whole file was copied up before the byte was added: `image/model.bin` still has 5242880 bytes, and `writable/model.bin` has 5242881.
2. The image is unchanged. `writable` now holds a character device `app.conf` with the numbers `0, 0`. This marker, called a whiteout, hides the name from the combined view.

So deleting a large image file in a running container frees no space, and a small change to a large file costs its full size. Data that changes belongs in a volume. ([Kernel documentation: Overlay Filesystem](https://docs.kernel.org/filesystems/overlayfs.html))
</details>

**Check**: `cat ~/fs-lab/cow/image/app.conf` still prints `log_level=info`.

### Clean Up

```bash
kill "$APP_PID"
sudo kill "$SERVICE_PID"
sudo umount ~/fs-lab/{north,south,west} ~/fs-lab/cow/container && sudo rm -r ~/fs-lab
```

If `umount` reports `target is busy`, a shell is still standing in one of the directories. Run `cd ~` there and repeat the last line. `findmnt | grep fs-lab` prints nothing when the machine is clean.

### Success Criteria

- [ ] Separated links, mount points, and ordinary directories under `/`, and named the DNS servers the machine really uses.
- [ ] Found a process's command, directory, and log file using only `/proc`.
- [ ] Explained why `sed -i` changed two of the three names in Part 3, and why the third kept the old content.
- [ ] Matched each failed write to its evidence, and repaired all three without deleting `archive.bin` or `settings.conf`.
- [ ] Proved with two namespace numbers and one mount that the orders were hidden, not deleted.
- [ ] Explained why a one-byte change cost 5 MiB in the writable layer.

## Sources

- [Filesystem Hierarchy Standard](https://refspecs.linuxfoundation.org/FHS_3.0/fhs/index.html) - The official documentation for the FHS.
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
- [Kubernetes documentation: Node-pressure eviction](https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/) - How kubelet reacts to node resource pressure.
- [Kubernetes documentation: Logging architecture](https://kubernetes.io/docs/concepts/cluster-administration/logging/) - How Kubernetes handles container and node logs.
- [Kubernetes documentation: Static Pods](https://kubernetes.io/docs/tasks/configure-pod-container/static-pod/) - How kubelet manages static pod manifests.
- [containerd documentation](https://github.com/containerd/containerd/tree/main/docs) - Runtime documentation for containerd behavior and configuration.

## Next Module

Next: [Module 1.4: Users & Permissions](../module-1.4-users-permissions/) shows how Linux decides who can read, write, execute, and administer the filesystem paths you inspected here.
