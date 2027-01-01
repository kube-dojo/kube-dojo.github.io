---
citations_verified: true
revision_pending: false
title: "Module 1.1: Kernel & Architecture"
slug: linux/foundations/system-essentials/module-1.1-kernel-architecture
sidebar:
  order: 2
lab:
  id: "linux-1.1-kernel-architecture"
  url: "https://killercoda.com/kubedojo/scenario/linux-1.1-kernel-architecture"
  duration: "35 min"
  difficulty: "intermediate"
  environment: "ubuntu"
---
:::caution[Use caution with commands]
Some commands on this page may delete resources or files you already have. We are fixing them. Until then, run the commands only in an environment you can afford to lose.
:::


> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 140–170 minutes (long-form read + hands-on exercise)
>
> **Prerequisites**: See [Prerequisites](#prerequisites) below

## Prerequisites

You should be comfortable opening a terminal and running commands that inspect the local system. [Everyday Use](../../everyday-use/) covers that. You do not need kernel-development experience, and you do not compile anything here.

Use a Linux machine that you may break and rebuild, such as a virtual machine, with `sudo` rights. Parts of this module load kernel modules and read protected logs, and a container cannot do that. The commands were run on Ubuntu 24.04 LTS. Where Ubuntu 26.04 LTS behaves differently, the text says so. On other distributions the ideas are the same, but package names, log lines and the list of modules differ. Docker is useful for one optional comparison.

## Learning Outcomes

After this module, you will be able to:

- **Analyze** how the Linux kernel mediates between applications, hardware, and protected resources when a program reads files or opens sockets.
- **Trace** a Linux boot sequence from firmware through bootloader, kernel initialization, `initramfs`, PID 1, and user-space service startup.
- **Compare** monolithic, modular monolithic, and microkernel designs using concrete trade-offs around performance, fault isolation, driver behavior, and operational risk.
- **Diagnose** kernel-adjacent failures by choosing and interpreting tools such as `uname`, `/proc`, `dmesg`, `lsmod`, `modinfo`, `strace`, and `systemd-analyze`.
- **Evaluate** container and Kubernetes node compatibility by reasoning about shared host kernels, kernel modules, cgroups, namespaces, and kernel-version-dependent features.

## Why This Module Matters

**Hypothetical scenario:** A Kubernetes node reboots after a routine update, and Services stop working for the Pods on it. The kubelet runs, the container runtime runs, and nobody changed a manifest. The useful clues are lower in the stack: the node booted a different kernel, a module that the network path needs is not there, and the proxy that depends on it cannot start.

Linux problems often look like application problems, because every application depends on the kernel. A database that performs thousands of tiny reads becomes a system-call problem. An image that runs on one node and fails on another can be a kernel compatibility problem. The application symptom is real, but the evidence that explains it may live below the application.

This module teaches the kernel as an operating contract. You will learn where user space ends, where kernel space begins, how programs cross that boundary, and why containers are fast but not isolated like virtual machines. The goal is to recognize when the kernel is part of an incident, to collect the right evidence before you guess, and to explain the finding so that another engineer can check it.

## 1. The Kernel as the System Contract

The Linux kernel is the privileged program that makes the hardware-facing decisions on a running system. Applications do not write directly to disks, program network cards, or schedule themselves on CPU cores. They ask the kernel, and the kernel decides whether the request is valid, allowed, and possible.

That central authority matters because a host is shared. A shell, a web server, a container runtime, and the kubelet may all run at the same time. Without a kernel that enforces boundaries, one faulty process could overwrite another process's memory, take all CPU time, or corrupt the filesystem.

The kernel provides this authority through subsystems. The scheduler decides which runnable task gets a CPU. The memory manager maps virtual memory to physical memory and keeps processes apart. Filesystem code turns file operations into reads and writes on a device. The network stack turns socket calls into packets, routes, filters, and connection state. Drivers translate generic requests into actions for specific hardware.

```mermaid
flowchart TD
    Apps["User Applications<br/>(bash, nginx, kubelet, container processes)"]
    Libs["System Libraries<br/>(glibc, libssl, libcurl, runtime libraries)"]
    Syscalls{"System Calls<br/>(controlled entry into the kernel)"}

    subgraph Kernel ["LINUX KERNEL"]
        direction TB
        subgraph Subsystems ["Core Subsystems"]
            direction LR
            PS["Process<br/>Scheduler"]
            MM["Memory<br/>Manager"]
            FS["Filesystem<br/>Layer"]
            NS["Network<br/>Stack"]
        end
        Drivers["Device Drivers<br/>(disk, NIC, GPU, virtual devices)"]
        Subsystems --- Drivers
    end

    HW["HARDWARE<br/>(CPU, RAM, disk, network, devices)"]

    Apps --- Libs
    Libs --- Syscalls
    Syscalls --- Kernel
    Kernel --- HW
```

A useful question is "Who owns the resource?" The application owns its intent, such as "read this file" or "listen on this port." The kernel owns the authority to make that intent real. It checks permissions, coordinates hardware, and returns either a result or an error. When a program fails, this question keeps you from treating every error as a bug in the application.

Even a simple command shows the contract:

```bash
cat /etc/hostname
```

The process asks to open a file. The kernel checks permissions, finds the file, and hands its bytes to the process. If the command fails with `Permission denied`, the kernel refused the request. If it hangs because storage is unhealthy, the program looks stuck, but the cause lies in the kernel's I/O path.

> **Pause and predict:** A web server runs as an ordinary user and exits with `bind: permission denied` for port 80. A colleague checks the permissions of its configuration files. Is that the right place to look?

<details>
<summary>Check your prediction</summary>

No. The failed operation is `bind`, which belongs to the network stack, not to the filesystem. The kernel treats port numbers below 1024 as [privileged ports](https://man7.org/linux/man-pages/man7/ip.7.html): only a process with the `CAP_NET_BIND_SERVICE` capability may bind to them. The first number that is free for everyone is a kernel setting, which you can read with `sysctl net.ipv4.ip_unprivileged_port_start`. The simplest fix is usually a port above that limit. The name of the refused operation tells you which subsystem said no.
</details>

| User-Space Request | Kernel Subsystem Involved | Evidence to Collect | Practical Interpretation |
|---|---|---|---|
| Read or write a file | Filesystem and block I/O | `strace`, `mount`, file permissions | The process crosses into the kernel to access storage-backed data. |
| Open a TCP connection | Network stack and routing | `ss`, `ip route`, `strace` | The kernel owns sockets, ports, packet routing, and connection state. |
| Start a new process | Scheduler and memory manager | `ps`, `strace`, cgroup data | The kernel creates the task and its address space. |
| Allocate memory | Virtual memory manager | `/proc/<pid>/maps`, `free`, `vmstat` | The process receives virtual memory mappings, not raw physical RAM. |
| Use a device driver | Module loader and driver subsystem | `lsmod`, `modinfo`, `dmesg` | Kernel capabilities change when modules are loaded or absent. |
| Enforce a container limit | cgroups and namespaces | `/proc`, `/sys/fs/cgroup`, runtime logs | Container behavior depends on kernel isolation and accounting. |

Use the table as a diagnostic map. When a symptom appears, ask which resource is requested, which subsystem owns it, and what evidence would show whether the request was allowed, delayed, or denied.

## 2. Kernel Space, User Space, and System Calls

Linux separates execution into user space and kernel space because the two have different levels of trust. User-space programs are numerous, replaceable, and sometimes buggy. Kernel code is trusted with the whole system. The boundary is the reason why a crashing shell does not corrupt the disk, and why a container process cannot reprogram a network card.

| Kernel Space | User Space |
|---|---|
| Runs with high CPU privilege and can execute protected instructions. | Runs with restricted CPU privilege and must request protected operations. |
| Contains the kernel core, many drivers, and in-kernel subsystems. | Contains shells, services, libraries, tools, and containerized processes. |
| A severe fault can panic or destabilize the entire host. | A severe fault usually terminates only the offending process. |
| Owns hardware-facing decisions and global resource arbitration. | Owns application logic, user workflows, and service-specific behavior. |
| Exposes controlled entry points through system calls. | Uses libraries and runtime code that eventually invoke system calls. |

The CPU enforces this separation. On x86 processors, the kernel runs in ring 0 and user programs run in ring 3. A system call [takes the CPU from ring 3 to ring 0](https://docs.kernel.org/arch/x86/x86_64/fred.html), and the return goes back. Other CPU architectures use other names, but the principle is the same.

```mermaid
flowchart TD
    R3["Ring 3 / User Mode<br/>Applications, shells, services, containers"]
    R2["Ring 2<br/>(not used by Linux for normal application isolation)"]
    R1["Ring 1<br/>(not used by Linux for normal application isolation)"]
    R0["Ring 0 / Kernel Mode<br/>Linux kernel and privileged kernel code"]

    R3 --- R2
    R2 --- R1
    R1 --- R0
```

[System calls](https://man7.org/linux/man-pages/man2/syscalls.2.html) are the controlled bridge across that boundary. When a program calls a library function such as `read()` or `socket()`, the library places a number and the arguments in CPU registers and executes an instruction that enters the kernel. The kernel validates the request, does the work if it is allowed, and returns. The program sees a result or an error number.

```mermaid
sequenceDiagram
    participant U as User Space Process
    participant L as C Library / Runtime
    participant K as Kernel Space

    U->>L: 1. Program calls read(fd, buffer, size)
    L->>L: 2. Library places syscall number and arguments in registers
    L->>K: 3. CPU enters kernel mode through syscall instruction
    K->>K: 4. Kernel validates file descriptor, permissions, and buffer
    K->>K: 5. Filesystem and storage path provide bytes or an error
    K-->>L: 6. Kernel returns result and switches back to user mode
    L-->>U: 7. Program gets the byte count (data is in its buffer), or -1 and errno
```

Each crossing costs CPU time, and it buys safety: the kernel can stop invalid memory access, unauthorized reads, and unsafe hardware operations. Applications should not try to avoid the boundary. They should avoid crossing it wastefully, for example by reading a file one byte at a time.

### Worked Example: Use `strace` to See the Boundary

[`strace`](https://man7.org/linux/man-pages/man1/strace.1.html) prints the system calls of a program. Install it on your practice machine if it is missing:

```bash
sudo apt-get update && sudo apt-get install -y strace
```

A traced program runs more slowly than an untraced one, so think before you attach `strace` to a busy production process. Installing packages during an incident also changes the machine that you are trying to understand.

Start with a summary. `-c` counts calls instead of printing them:

```bash
strace -c ls /usr
```

Even this small command makes many calls. Most of them load the program and its libraries (`openat`, `mmap`, `close`). The names and counts depend on the distribution and the version of `ls`, so do not memorize them. Next, print only the calls that do the listing:

```bash
strace -e trace=openat,getdents64,write ls /usr
```

Read the output from the end. `openat` opens the directory `/usr`, `getdents64` reads its entries, and `write` sends the names to your terminal. (For an empty directory there would be no `write`, because there is nothing to print.) The lines above are the startup of the program.

Now follow one file. `-P` shows only the calls that touch a given path:

```bash
strace -P /etc/hostname cat /etc/hostname
```

On Ubuntu 24.04 the output looks like this. The host name was replaced:

```text
openat(AT_FDCWD, "/etc/hostname", O_RDONLY) = 3
fstat(3, {st_mode=S_IFREG|0644, st_size=15, ...}) = 0
fadvise64(3, 0, 0, POSIX_FADV_SEQUENTIAL) = 0
read(3, "linux-practice\n", 131072)     = 15
linux-practice
read(3, "", 131072)                     = 0
close(3)                                = 0
+++ exited with 0 +++
```

The number 3 is the file descriptor, the handle that the kernel gave to `cat`. The first `read` returns 15 bytes. The second returns 0, which means "end of file".

`cat` never touches the disk. It asks the kernel to open the file, to hand over the bytes, and to close it. On Ubuntu 26.04, `cat` comes from a different implementation and uses `splice` instead of `read`: the kernel moves the bytes, and the program never sees them. The request is the same, and only the system call differs. This is why you should look for the kind of request and not for one exact name.

> **Pause and predict:** Which command makes more system calls: `strace -c true` or `strace -c find /usr -maxdepth 1 -type f`? What does the difference tell you?

<details>
<summary>Check your prediction</summary>

`find` makes more. `true` does nothing, so its calls are only the cost of starting a program. `find` also opens a directory, reads its entries, and asks for file metadata. That is why a backup scanner or an image builder can load storage heavily although it reads little file content: it asks questions about many files.
</details>

| Diagnostic Goal | Command | What You Are Testing | How to Interpret the Result |
|---|---|---|---|
| Confirm kernel release | `uname -r` | Which running kernel serves all local processes | Compare features and known issues with this value, not with the distribution name. |
| See syscall categories | `strace -c <command>` | How often a command crosses into the kernel | Very high counts for little data suggest tiny repeated operations. |
| Inspect process mappings | `cat /proc/<pid>/maps` | How the kernel maps virtual memory for a process | Shows which libraries and files are mapped. |
| Review boot and driver messages | `sudo dmesg` | What the kernel reported about hardware and modules | Useful for storage, network, driver, and early boot failures. |
| See loaded modules | `lsmod` | Which loadable kernel parts are active | A built-in feature is not listed, so absence is not proof. |
| Time boot phases | `systemd-analyze` | How long kernel and user-space startup took | Separates kernel delays from service delays. |

## 3. Boot: From Firmware to a Usable System

A Linux system does not begin with `systemd`, SSH, or Kubernetes. It begins with firmware that finds a bootloader. The bootloader loads the kernel and usually an initial filesystem image, the `initramfs`. Only after the real root filesystem is mounted can services such as logging, networking, the container runtime, and the kubelet start.

This order matters because different failures happen at different stages. A machine at a `grub>` prompt has not started a kernel. A machine that prints `VFS: Unable to mount root fs` runs a kernel that cannot reach its root filesystem. A machine with a login prompt but no kubelet booted correctly and failed later. When you name the stage, you remove most of the search space.

```mermaid
flowchart TD
    A["Hardware Power On<br/>CPU begins firmware execution"] --> B["BIOS / UEFI<br/>hardware checks and boot device selection"]
    B --> C["Bootloader<br/>GRUB loads kernel image and initramfs"]
    C --> D["Kernel Initialization<br/>decompress kernel, initialize memory, probe drivers"]
    D --> E["initramfs<br/>its /init runs as PID 1, finds and mounts the real root filesystem"]
    E --> F["PID 1 continues as systemd<br/>started from the real root filesystem"]
    F --> G["User Space Ready<br/>services, login, kubelet, container runtime"]
```

The bootloader is small, but it knows where the kernel image is, which boot parameters to pass, and which `initramfs` to load. A broken bootloader entry can leave a machine unable to start although the disk holds a valid system.

The `initramfs` contains just enough tools and drivers to reach the real root filesystem. Encrypted disks, logical volumes, and network boot depend on it. If it lacks a driver that the root disk needs, the root filesystem is never mounted, and on a Kubernetes node the kubelet never gets a chance to report anything.

PID 1 is the first user-space process. If the machine boots with an `initramfs`, the kernel [runs the `/init` program from it as PID 1](https://docs.kernel.org/filesystems/ramfs-rootfs-initramfs.html). When the real root filesystem is ready, `/init` replaces itself with the init program found there, and the process ID stays 1. On most distributions that program is [`systemd`](https://man7.org/linux/man-pages/man7/bootup.7.html), which starts mounts, networking, logging, and services. Without an `initramfs`, the kernel mounts the root filesystem itself and starts `/sbin/init` directly.

After a successful boot, you can still inspect these stages:

```bash
uname -r
cat /proc/cmdline
sudo dmesg | head -n 30
systemd-analyze
systemd-analyze blame | head -n 15
```

Ubuntu needs `sudo` for `dmesg`. Without it, the command prints `dmesg: read kernel buffer failed: Operation not permitted`, because the setting [`kernel.dmesg_restrict`](https://docs.kernel.org/admin-guide/sysctl/kernel.html#dmesg-restrict) reserves the kernel log for privileged users. `sudo journalctl -k -b` shows the same messages from the journal.

`/proc/cmdline` shows the parameters that the kernel received for this boot. They can change cgroup behavior, console output, security modules, and CPU mitigations. Two nodes with the same packages and different parameters may behave differently. Treat boot parameters like infrastructure configuration: record the current state, test on one node, and keep a way back.

`systemd-analyze` splits the boot into phases. Firmware and bootloader times appear only when the machine reports them. Right after a start it may answer `Bootup is not yet finished`, because services are still starting. `systemctl list-jobs` shows what the boot waits for, and `systemctl is-system-running --wait` returns when it is done. [`blame` can mislead](https://man7.org/linux/man-pages/man1/systemd-analyze.1.html): units start in parallel, so the unit at the top did not necessarily delay the boot. `systemd-analyze critical-chain` shows the units that others waited for.

> **Pause and predict:** After a kernel update, a server shows its boot menu, prints kernel messages, and ends in `systemd` emergency mode. Which stages work, and where do you look next?

<details>
<summary>Check your prediction</summary>

Firmware, bootloader, and kernel work, and `systemd` is running, because emergency mode is a `systemd` target. The failure is in early user space: something that the boot requires could not be mounted or started. Read `journalctl -xb`, look for `Dependency failed`, and compare `/etc/fstab` with the disks that exist. Because the problem began with a kernel update, also check whether the new kernel has the module for that filesystem or disk. Service logs of the application are too early to matter: it was never started.
</details>

| Startup Symptom | Likely Stage | Useful Evidence | First Diagnostic Question |
|---|---|---|---|
| Machine never shows a boot menu | Firmware or boot device selection | Console, firmware settings, disk presence | Did firmware find a bootable device at all? |
| System drops to `grub>` prompt | Bootloader | GRUB config, kernel image path, boot partition | Can the bootloader find its configuration and kernel image? |
| Kernel panic before mounting root | Kernel or `initramfs` | Console output, `initramfs` contents, driver support | Can the kernel access the storage path for the root filesystem? |
| Emergency mode after root mount | Early user space | `journalctl -xb`, mount units, `/etc/fstab` | Did user space fail to mount or start a required dependency? |
| Login works but kubelet does not | Normal service startup | `systemctl status <UNIT_NAME>`, logs, runtime status | Did the OS boot, while the Kubernetes service path failed later? |
| Boot is slow but succeeds | Timing across stages | `systemd-analyze`, `dmesg` timestamps | Is the delay in the kernel, the `initramfs`, or service startup? |

## 4. Architecture Choices: Monolithic, Modular, and Microkernel Designs

Operating systems differ in where their services run. A monolithic kernel places the major services in kernel space. A microkernel keeps the privileged part very small and moves services such as drivers and filesystems into user space. [Linux is monolithic and modular](https://en.wikipedia.org/wiki/Linux_kernel): its services run in kernel space, and many of them can be loaded and removed at runtime.

In a monolithic design, the services call each other directly inside one privileged address space. That is fast, because no messages have to cross a protection boundary. The cost is the blast radius: a storage driver that corrupts kernel memory can take down the scheduler, the network stack, and every process.

In a microkernel design, a crashing driver can be handled more like a crashing service. The cost is that one operation may need several messages and several switches between protection domains. For heavy I/O or packet processing, that overhead can matter.

```mermaid
flowchart LR
    subgraph Mono ["Monolithic Kernel Model"]
        direction TB
        MApps["Applications<br/>user space"]
        MKernel["Kernel space<br/>scheduler + memory + filesystems + networking + drivers"]
        MHW["Hardware"]
        MApps --> MKernel --> MHW
    end

    subgraph Micro ["Microkernel Model"]
        direction TB
        UApps["Applications<br/>user space"]
        Servers["User-space services<br/>drivers + filesystems + network servers"]
        UKernel["Small kernel<br/>IPC + scheduling + basic memory"]
        UHW["Hardware"]
        UApps --> Servers --> UKernel --> UHW
    end
```

Neither design is always better. If a driver crashes often, isolation is valuable. If a system must move packets at a very high rate, fewer boundary crossings are valuable. If a platform must support many kinds of hardware, modularity is valuable.

| Architecture | Where Major OS Services Run | Strength | Cost | Operational Question |
|---|---|---|---|---|
| Monolithic kernel | Mostly kernel space | Fast internal calls and integrated subsystems | Large privileged codebase means larger blast radius | Can you manage kernel updates, driver quality, and host isolation well? |
| Microkernel | Minimal kernel plus user-space services | Stronger service isolation and restart boundaries | More messages and switches for some paths | Is fault isolation more important than raw I/O performance? |
| Modular monolithic kernel | Kernel space with loadable components | Balance of performance and runtime flexibility | Loaded module bugs still run with kernel privilege | Are required modules present, trusted, and version-compatible? |

### Four States of a Kernel Feature

Modules explain why the kernel release alone does not tell you what a machine can do. For any feature, ask which of four states applies on the running kernel:

| State | `lsmod` | `modinfo -F filename <name>` | Meaning |
|---|---|---|---|
| Built in | not listed | `(builtin)` | Always there; it cannot be loaded or removed. |
| Loaded | listed | path of a `.ko` file | Active now. |
| Available | not listed | path of a `.ko` file | On disk for this kernel; it can be loaded when needed. |
| Absent | not listed | an error | Not installed for this kernel, or not built at all. |

`lsmod` answers "is it loaded?" and nothing else. Three of the four states look the same in its output. [`modinfo`](https://man7.org/linux/man-pages/man8/modinfo.8.html) searches the module directory of the running kernel, `/lib/modules/$(uname -r)`, and separates the other three.

```bash
lsmod | head -n 20
modinfo overlay | head -n 5
modinfo -F filename ext4
```

On Ubuntu, `overlay` is a file below `/lib/modules`, and `ext4` prints `(builtin)`: the machine uses it for its disk although `lsmod` does not list it.

Loading a module changes the running kernel at once, and a loaded module runs with full kernel privilege. A faulty one can crash the machine. Treat it as a change, not as an observation. On a practice machine you can try it with `dummy`, a module for network interfaces that lead nowhere:

```bash
sudo modprobe dummy
lsmod | grep '^dummy'
sudo rmmod dummy
```

Two commands remove modules, and the difference matters. `rmmod` removes exactly one module. [`modprobe -r`](https://man7.org/linux/man-pages/man8/modprobe.8.html) also removes the modules that it depended on, if their use count is 0. The count does not cover every kind of use. While this page was tested on a machine with Docker, `lsmod` showed `bridge` with 0 users, although Docker's network interface `docker0` is a bridge. `sudo modprobe -r br_netfilter` then removed `bridge` as well, and every new container on Docker's default network failed with `adding interface ... to bridge docker0 failed: Device does not exist`. So a use count of 0 is no permission to remove a module on a machine that matters.

> **Pause and predict:** A node lacks a loaded module. You run `sudo modprobe` for it, and the fault is gone. Two weeks later it is back, right after a reboot. What happened, and where does the lasting repair belong?

<details>
<summary>Check your prediction</summary>

`modprobe` changed only the running kernel. After the reboot the module was not loaded again. A file in `/etc/modules-load.d/` that contains the module name [loads it at every boot](https://man7.org/linux/man-pages/man5/modules-load.d.5.html). If the node was built from an image, put that file into the image; otherwise the next new node has the same fault. Ask one more question first: which program needed the module, and why did it not load it itself?
</details>

## 5. Kubernetes-Relevant Kernel Capabilities

Kubernetes schedules Pods, but the kernel of the node keeps many of the promises. Container runtimes use namespaces for isolation, cgroups for limits, and OverlayFS for image layers. The network path uses packet filtering and connection tracking. This is why a cluster can fail in ways that no YAML file shows.

| Kernel Capability | Common Linux Mechanism | Kubernetes or Container Use | Failure Pattern |
|---|---|---|---|
| Filesystem layering | `overlay` / OverlayFS | Container image layers and the writable container layer | Containers fail to start with storage errors. |
| Bridge packet filtering | `br_netfilter` | Lets iptables rules see bridged Pod traffic; needed by some network plugins | Service or Pod traffic behaves inconsistently on one node. |
| Connection tracking | `nf_conntrack` | Service routing and address translation | Connections reset, or new ones fail when the table is full. |
| Service rules | iptables, `nftables`, or IPVS | kube-proxy modes | kube-proxy cannot start in the configured mode. |
| Resource control | cgroups v2 | Pod CPU, memory, and process limits | The kubelet refuses to start, or limits differ across nodes. |
| Process and network isolation | namespaces | Container PID, mount, network, IPC, and user isolation | Containers fail to start with the expected isolation. |
| Observability and policy hooks | eBPF | Network plugins, tracing, and security tools | Features of the tool are unavailable on older kernels. |

The exact list depends on the distribution, the runtime, and the network plugin. Connect the symptom to the feature instead of copying one checklist everywhere. This loop reports the state of a few modules:

```bash
for mod in overlay br_netfilter ip_vs nf_conntrack; do
  if lsmod | grep -q "^${mod} "; then
    echo "${mod}: loaded"
  else
    echo "${mod}: not loaded, file: $(modinfo -F filename "$mod" 2>/dev/null || echo none)"
  fi
done
```

"Not loaded" is not a fault by itself. Many modules are loaded only when something needs them.

Check the cgroup version by asking for the filesystem type of the mount point:

```bash
stat -fc %T /sys/fs/cgroup
```

`cgroup2fs` means cgroup v2. `tmpfs` means that the host still uses the older cgroup v1, alone or in a mix with v2. The difference decides whether a node can join a current cluster: [Kubernetes deprecated cgroup v1 in version 1.35](https://kubernetes.io/docs/concepts/architecture/cgroups/#deprecation-of-cgroup-v1), and from that version the kubelet does not start on a cgroup v1 node unless an administrator sets `failCgroupV1: false`.

Kernel logs show module loading, driver errors, and network warnings:

```bash
sudo dmesg | grep -Ei 'overlay|br_netfilter|conntrack|ip_vs|ipvs|cgroup' | tail -n 30
```

An empty result means that nothing matched in the kept part of the log. It does not prove that the features are missing.

### Worked Diagnosis: kube-proxy Does Not Start in IPVS Mode

kube-proxy can write its Service rules with iptables, `nftables`, or IPVS, a load balancer inside the kernel. Suppose a cluster sets the mode to `ipvs`, and on one node kube-proxy restarts again and again. Its log says `can't use the IPVS proxier`, followed by a reason.

kube-proxy does not switch to another mode. In Kubernetes 1.35 it [checks whether it can use IPVS and exits with an error](https://github.com/kubernetes/kubernetes/blob/release-1.35/cmd/kube-proxy/app/server_linux.go) if it cannot. Pods on the node keep running, but nobody updates the Service rules there. Another restart only repeats the check.

Read the whole message before you touch the node, because the check covers [more than one prerequisite](https://github.com/kubernetes/kubernetes/blob/release-1.35/pkg/proxy/ipvs/proxier.go). A message about the `ipset version` points to a user-space tool. A message such as `Ipvs not supported` points to the kernel.

Suppose the message points to the kernel. Then two parts must work: the base module `ip_vs`, and the scheduler that kube-proxy wants to use. The scheduler is a module of its own. Its name is in the field `ipvs.scheduler` of the kube-proxy configuration; if the field is empty, kube-proxy uses `rr`. The module name is `ip_vs_` plus that value. The commands below check the default, `ip_vs_rr`. If your configuration names another scheduler, put its module into **both** command blocks instead, for example `ip_vs_wrr` for `wrr`:

```bash
lsmod | grep '^ip_vs' || echo "no IPVS module is loaded"
modinfo -F filename ip_vs
modinfo -F filename ip_vs_rr
```

A path proves that the file is installed for the running kernel, not that the module loads. So load the scheduler in a controlled way and read the kernel's answer. `modprobe` loads `ip_vs` first, because the scheduler depends on it. This changes the running kernel; on a practice machine, a reboot takes the modules out again:

```bash
sudo modprobe ip_vs_rr
lsmod | grep '^ip_vs'
sudo dmesg | tail -n 5
```

If `modinfo` fails for one of the two, there is no file of that module for the running kernel. Compare the kernel and its packages with a healthy node.

The diagnosis is complete only when kube-proxy itself starts. If `ip_vs` and the module of the configured scheduler load and kube-proxy still exits, its new message names the next prerequisite.

> **Snapshot — as of 2026-12. Verify before you rely on it.** Kubernetes [deprecated IPVS mode in 1.35](https://kubernetes.io/docs/reference/networking/virtual-ips/#proxy-mode-ipvs), plans to disable it by default from 1.40 and to remove it in 1.43, and recommends `nftables` mode instead. `nftables` mode [needs kernel 5.13 or later and the `nft` tool in version 1.0.1 or later](https://kubernetes.io/docs/reference/node/kernel-version-requirements/).

> **Pause and predict:** A colleague sees that all Pods on the node are still `Running` and closes the alert. What have they not checked?

<details>
<summary>Check your prediction</summary>

They have checked that processes run, not that Service traffic is correct. kube-proxy is down, so the rules on this node are frozen in the state of its last run. When Pods behind a Service are replaced, this node keeps sending traffic to addresses that no longer exist. Check that kube-proxy runs, and test a Service from a Pod on that node after an endpoint has changed.
</details>

## 6. Containers Share the Host Kernel

A container image contains user-space files: the application, libraries, and perhaps a shell. It does not contain a running kernel. [A container is a process, and every container on a machine shares that machine's kernel.](https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-a-container/) A virtual machine boots a kernel of its own.

This explains why containers start quickly, and it explains their risk. The same kernel schedules all container processes, enforces their limits, and handles their sockets. If it lacks a feature, every container that needs the feature fails. If it has a severe vulnerability, the boundary between all containers on the node is at risk.

```mermaid
flowchart TD
    subgraph Host ["HOST SYSTEM"]
        direction TB

        subgraph Containers ["Containers as Isolated User-Space Processes"]
            direction LR
            C1["Container A<br/>App + Alpine user space"]
            C2["Container B<br/>App + Ubuntu user space"]
            C3["Container C<br/>App + RHEL-compatible user space"]
        end

        Kernel["SHARED HOST KERNEL<br/>one running Linux kernel serves all containers"]

        Containers --- Kernel
    end

    HW["HARDWARE<br/>CPU, memory, disk, network"]
    Host --- HW
```

If your `docker` command talks to a Docker Engine on this same Linux machine, compare the kernel release inside and outside:

```bash
echo "Host kernel: $(uname -r)"

docker run --rm alpine uname -r
docker run --rm ubuntu uname -r
```

All three lines show the same release, because `uname` asks the running kernel. The images only change the files around the process. The rule is: a container reports the kernel of the machine on which the Docker **engine** runs. [Docker Desktop](https://docs.docker.com/desktop/setup/install/linux/) runs the engine in a virtual machine, on Linux too, and a remote Docker context runs it on another host. In those cases the first line may differ from the other two. `docker context ls` marks the engine that your command uses.

| Runtime Model | Kernel Ownership | Isolation Boundary | Practical Consequence |
|---|---|---|---|
| Bare process | Host kernel | Normal process boundaries | Simplest, with no packaging boundary. |
| Linux container | Shared host kernel | Namespaces, cgroups, capabilities, seccomp, LSMs | Lightweight, but kernel bugs and missing features affect all containers. |
| Virtual machine | Guest kernel on a hypervisor | Hardware virtualization boundary | Stronger kernel separation, with more overhead. |
| Sandboxed container runtime | Extra kernel layer or lightweight VM, depending on technology | Runtime-specific isolation layer | Useful for untrusted workloads, with compatibility and performance trade-offs. |

An attacker who exploits a kernel vulnerability from a container attacks the component that isolates all the others. Running as non-root, dropping capabilities, and [seccomp, AppArmor, or SELinux](https://kubernetes.io/docs/concepts/security/linux-kernel-security-constraints/) make that harder. They do not give the container a kernel of its own, so patching the kernel of the node stays necessary.

```mermaid
flowchart TD
    Vuln["Vulnerability in Shared Host Kernel<br/>network, filesystem, eBPF, driver, or syscall path"]

    Host["Host compromise risk<br/>attacker reaches privileged kernel behavior"]
    Containers["All containers on node at risk<br/>shared enforcement boundary is weakened"]
    Pods["All Kubernetes pods on that node affected<br/>blast radius is node-scoped or worse"]
    Mitigations["Mitigations<br/>patching, node isolation, seccomp, LSMs, sandboxed runtimes"]

    Vuln --> Host
    Vuln --> Containers
    Vuln --> Pods
    Mitigations -. reduce risk .-> Vuln
```

Compatibility is the other consequence. An image may contain a program that expects a newer system call or a cgroup interface that the host kernel does not have. A different base image cannot fix that.

| Feature Area | Why the Kernel Matters | Example Operational Decision |
|---|---|---|
| cgroups | Current kubelets expect cgroup v2. | Move node pools to a distribution that uses v2 by default. |
| eBPF | Tools depend on what the kernel's verifier and helpers support. | Check the tool's requirements against the kernel of each node pool. |
| Filesystems | Image layers and volumes depend on kernel filesystems. | Confirm OverlayFS before you add a new node image. |
| Service rules | iptables, `nftables`, and IPVS are kernel features. | Choose the kube-proxy mode that every node supports. |
| Security controls | seccomp, AppArmor, and SELinux are enforced by the kernel. | Treat a disabled security module as platform risk. |

A version number is a good first filter, but it is not final proof. [Distributions such as RHEL, Ubuntu, and SUSE backport features](https://kubernetes.io/docs/reference/node/kernel-version-requirements/) to older kernels without changing the version. When a feature decides something important, test the feature on that kernel or read the vendor's statement for it.

In a cluster, `kubectl --context <CONTEXT> get nodes -o wide` shows the kernel version of every node. The distribution name in the same output is not enough: two nodes with the same name can run different kernels.

> **Pause and predict:** You want to switch kube-proxy to `nftables` mode, which needs kernel 5.13 or later. The cluster has two node pools, one with kernel 4.18 and one with 6.8. What do you check, and how do you roll out?

<details>
<summary>Check your prediction</summary>

Check the running kernel of every node, not the image name. The pool with 4.18 does not meet the requirement, so kube-proxy would not start there in this mode. A backport does not help in this case, because kube-proxy compares the version number itself. Upgrade or replace that pool first, or keep iptables mode until you have. Then try the new mode on a small part of the 6.8 pool and test Service traffic before you continue. An ordinary workload with a kernel requirement is easier: you can use node labels so that the scheduler places it only on nodes that qualify.
</details>

## Patterns & Anti-Patterns

### Pattern: Keep a Kernel Baseline for Every Node Pool

Write down the kernel release, the boot parameters, the cgroup version, and the required modules of each node pool. During an incident you can then ask "What is different on this node?" instead of "What is normal?" With a few nodes, a script and a text file are enough. With many nodes, collect the same facts automatically.

### Pattern: Start at the Boundary That Refused

Find the request that failed before you choose a tool. A refused `bind` points to ports and capabilities. A failed mount points to filesystem support and modules. A boot failure points to the last stage that worked. Collect one piece of evidence there, and move outward only when it tells you to.

### Pattern: Treat Kernel Changes as Platform Releases

A kernel update, a new boot parameter, or a different driver changes every workload on the host, including those that nobody redeployed. Update one node first, verify it, keep the previous kernel as a boot entry, and drain nodes before you reboot them. The cost is a slower rollout. The gain is that a bad kernel stops one node and not the fleet.

### Anti-Pattern: Restarting Kubernetes Components Without Host Evidence

Events and Pod logs are easy to reach, and host evidence needs more access. So teams restart the kubelet or kube-proxy several times while the missing kernel feature stays missing. Read `uname -r`, `modinfo`, the cgroup version, and the kernel log before the second restart.

### Anti-Pattern: Treating "Not in `lsmod`" as "Not Supported"

The feature may be built in, or it may be loaded on demand. A person who skips this check raises a false alarm, or loads and removes modules on a production host without need. Use the four states from section 4.

### Anti-Pattern: Treating Containers Like Small Virtual Machines

Containers have their own files, processes, and sometimes a shell, so they feel like machines. That view leads to wrong plans, such as choosing an old base image to get an old kernel. If a workload needs another kernel, use another node pool or a virtual machine.

## Decision Framework

Work through three questions in this order.

1. **Which layer last proved healthy?** For a boot problem, name the last stage that completed. For a running system, name the request that failed: file, socket, process, memory, or isolation.
2. **What evidence would prove me wrong?** If you suspect a missing module, `modinfo` can refute it. If you suspect a changed parameter, `/proc/cmdline` shows what the kernel received, whatever the configuration file says.
3. **What is the least disruptive next step?** Reading `/proc`, logs, and `modinfo` changes nothing. Loading a module, restarting a service, or rebooting does. Save the evidence first, because a reboot destroys part of it.

When the cause is known, decide where the correction belongs, so that the next node does not have the same fault.

| Decision Point | Prefer This When | Avoid This When | Evidence That Should Decide |
|---|---|---|---|
| Investigate the kernel first | The symptom involves boot, drivers, modules, cgroups, or low-level networking, or it appears on one node only. | An application error has a clear cause in its own configuration. | `uname -r`, `/proc/cmdline`, `modinfo`, cgroup version, kernel log. |
| Investigate Kubernetes first | The node matches its peers, and the symptom follows a change to a manifest or policy. | Only nodes with a different kernel show the symptom. | Events, controller logs, comparison across node pools. |
| Change the node image | Many nodes need the same correction. | One node was changed by hand, and the image is correct. | Image build records and node comparison. |
| Use scheduling constraints | Only some nodes can meet a legitimate requirement. | All nodes should support the workload, and the difference is an accident. | Node labels, kernel inventory, vendor requirements. |
| Use a VM or sandboxed runtime | The workload needs its own kernel or stronger separation. | The problem is ordinary packaging or configuration. | Threat model, compatibility needs, performance budget. |

## Did You Know?

- **Some "system calls" never enter the kernel.** The kernel maps a small library, the [vDSO](https://man7.org/linux/man-pages/man7/vdso.7.html), into every process. With it, reading the clock is an ordinary function call. This is why `strace` may show no call for a program that reads the time constantly.
- **The kernel remembers unusual modules.** Loading a proprietary or externally built module [taints the kernel](https://docs.kernel.org/admin-guide/tainted-kernels.html). `cat /proc/sys/kernel/tainted` prints `0` on an untainted machine. The flag stays until the next reboot, even if you remove the module.
- **If PID 1 exits, the machine stops.** The kernel panics with [`Attempted to kill init!`](https://github.com/torvalds/linux/blob/master/kernel/exit.c), because no process is left to run user space.
- **`/proc` holds no stored files.** It is [an interface to data structures inside the kernel](https://docs.kernel.org/filesystems/proc.html). `ls -l /proc/cmdline` shows size 0, and `cat` still prints text, because the kernel creates the content when you read it.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---|---|---|
| Treating the distribution name as the kernel version | Two nodes can run the same distribution and boot different kernels or parameters. | Check `uname -r` and `/proc/cmdline` on the running node. |
| Assuming a package update changed the running kernel | The new kernel is on disk, but the old one runs until the next reboot. | Compare `uname -r` with the newest directory in `/lib/modules`, and plan the reboot. |
| Reading an empty `dmesg` as "no problems" | Without `sudo` the command prints only an error, and a pipe to `grep` hides how little was searched. | Use `sudo dmesg` or `sudo journalctl -k -b`, and look at the unfiltered log once. |
| Removing a module because `lsmod` shows 0 users | The column looks like a safety check. | Test in a lab, drain the node first, and prefer `rmmod` to `modprobe -r`, which also removes dependencies. |
| Adding CPUs to a program with high system time | High CPU use looks like missing capacity. | Count the calls with `strace -c`, and reduce tiny reads and writes. |
| Running a service as root to get port 80 | It makes the error disappear. | Use a port of 1024 or higher, or grant only `CAP_NET_BIND_SERVICE`. |
| Believing that non-root containers make kernel patches optional | The controls are real, so they feel complete. | Patch the node: all its containers share the kernel. |

## Quiz

<details>
<summary>A team moves a legacy service from a virtual machine with an old distribution into a container image of the same distribution. The service checks <code>uname -r</code>, sees a much newer kernel than it expects, and refuses to start. A developer wants to try an even older base image. What do you tell them, and what are the real options?</summary>

An older image changes only user-space files. `uname` asks the running kernel, and that is the kernel of the host for every image. You can show it by running `uname -r` on the host and in the container. The real options are to change the service so that it accepts the host kernel, or to keep it in a virtual machine, which boots its own kernel. If the check is only a string comparison and the program works on newer kernels, the first option is the better one.
</details>

<details>
<summary>The kube-proxy configuration says <code>mode: ipvs</code>. On one of forty nodes kube-proxy restarts constantly. Its log ends with <code>can't use the IPVS proxier: Ipvs not supported</code>. Pods on that node run. The configuration names no scheduler. Which tools show whether the running kernel has the modules or only has not loaded them, and what does each result mean for the repair?</summary>

The end of the message points to the kernel; a message about the ipset version would have sent you elsewhere. Two modules are needed: `ip_vs`, and `ip_vs_rr` for the default scheduler. `lsmod | grep '^ip_vs'` shows which of them are loaded, and `modinfo -F filename` shows for each one whether there is a file for the running kernel on the disk. If both files exist, load the scheduler with `sudo modprobe ip_vs_rr`: an error now names the fault in the kernel, and success raises the question why nothing loaded it here. If only the scheduler is missing, a healthy `ip_vs` does not help, and kube-proxy fails all the same. If `modinfo` fails, the kernel and its module package do not match the other nodes, so compare `uname -r` and `/lib/modules` with a healthy node and repair the image or the packages. The proof of the repair is that kube-proxy starts and stays up. The running Pods prove nothing about Service rules. In the longer term the team should leave IPVS mode, because Kubernetes deprecated it.
</details>

<details>
<summary>A database host shows 70% CPU time in system mode. The application reports thousands of tiny file reads per second. The team wants to order more CPU cores. Which measurement do you take first, and what result would support or refute their plan?</summary>

Two short measurements, best on a safe copy of the workload. `strace -c` counts the calls, but it does not show how many bytes each one moves. A short trace with `strace -e trace=read,pread64` does: the number after `=` is the size of each read. Many calls that return a few bytes support the theory that tiny reads cause the load. To confirm it, run the same work with a larger buffer or a cache and compare the system time. If it falls, more cores would only have paid for waste. If the reads are few or large, the theory is wrong, and you look elsewhere. `strace` slows the process, so keep it brief and do not read exact times from it.
</details>

<details>
<summary>After a kernel update, a server stops at a <code>grub&gt;</code> prompt. A second server from the same update shows <code>VFS: Unable to mount root fs</code>. Did both fail at the same stage? What do you check on each?</summary>

No. The first server is still in the bootloader: no kernel has started, so check the GRUB configuration, the boot partition, and the path of the kernel image. The second server has started a kernel that cannot reach its root filesystem: check the `root=` parameter, whether the `initramfs` exists for the new kernel, and whether it contains the storage driver. On both, booting the previous kernel entry is the quickest way back to a running system. Kubelet logs help on neither, because user space never started.
</details>

<details>
<summary>A security team wants to postpone a kernel patch for a flaw in the network stack, because all workloads run as non-root containers with few capabilities. How do you evaluate the argument?</summary>

The controls reduce the ways in, but they do not remove the vulnerable code. All containers on the node use the same network stack, so a flaw there can be reachable from any container that may open a socket. Ask what an attacker needs to trigger the flaw, whether seccomp or a sysctl can block that path for now, and how fast you can drain and reboot nodes. A short delay with a real mitigation can be reasonable. "Non-root" alone is not that mitigation.
</details>

<details>
<summary>On a node with a custom minimal kernel, containers fail with a storage error that mentions overlay. <code>lsmod | grep overlay</code> prints nothing. An engineer concludes that the kernel does not support OverlayFS. Is that conclusion justified?</summary>

Not yet. An empty `lsmod` result fits three states: built in, available but not loaded, and absent. Run `modinfo -F filename overlay`. `(builtin)` means that the feature exists, and the error has another cause. A file path means that it can be loaded, and `sudo modprobe overlay` plus the kernel log shows whether that works. Only an error from `modinfo` supports the conclusion, and then the repair is a kernel with that module, not a different container image.
</details>

<details>
<summary>Your company builds an appliance that must forward packets at a high rate. It also needs a driver from another vendor that has crashed in tests. Compare a modular monolithic kernel with a microkernel for this product. Which trade-off do you put in the design review?</summary>

In a modular monolithic kernel such as Linux, the network stack and the drivers call each other directly, which suits the packet rate. The unreliable driver runs with full kernel privilege, so its crash can take down the whole appliance; the fact that it is a loadable module does not isolate it. In a microkernel design, the driver can run as a separate service that is restarted after a crash, but packets may need more messages and switches on their way. The review has to weigh the packet rate against the cost of a crash. A sensible question before the decision is whether the driver can be fixed, replaced, or moved to its own virtual machine.
</details>

<details>
<summary>A new node pool uses the same distribution name as the old one. The nodes boot, but the kubelet exits at once on each of them. On an old node <code>stat -fc %T /sys/fs/cgroup</code> prints <code>cgroup2fs</code>, on a new node <code>tmpfs</code>. The cluster runs Kubernetes 1.35. What happened, and where does the fix belong?</summary>

The new nodes use cgroup v1. From version 1.35 the kubelet refuses to start on such a node by default. Look for the reason in `/proc/cmdline`: with the systemd version of some distributions, a boot parameter can still select the old hierarchy although v2 is the default. The fix belongs in the node image, because every new node has the fault. Setting `failCgroupV1: false` would hide the difference and keep the pool on an interface that Kubernetes is going to remove.
</details>

## Hands-On Exercise

You take over a Linux host that should become a Kubernetes node. Nobody can tell you much about it. In six tasks you find out how it booted, what its kernel can provide, and why some programs on it are slow or do not start. At the end you decide which hosts may join a node pool.

Try each task before you open the hint. Keep notes: for every statement about the host, write down the command that proves it.

**Environment:** a disposable Ubuntu 24.04 or 26.04 virtual machine with `sudo`. If your virtualization offers snapshots, take one now: going back to it is the complete reset. A container or WSL is not enough, because the exercise reads the boot log and loads a kernel module. Do not use a shared or production machine. Work in one terminal session, because later tasks reuse files and functions.

```bash
unset -f in11 && if [ -f "${LAB:-}/.kubedojo-11" ]; then echo "LAB is already set: $LAB (run Clean Up first)" >&2; false
else sudo apt-get update && sudo apt-get install -y strace python3 && tmp=$(mktemp -d /tmp/kernel-lab.XXXXXX) &&
  { chmod 755 "$tmp" && cd -- "$tmp" && : > .kubedojo-11 || { cd ~; rm -rf --one-file-system -- "$tmp"; unset tmp; false; }; } &&
  LAB=$tmp && unset tmp && echo "Lab directory: $LAB" &&
  in11() { [ -f "${LAB:-}/.kubedojo-11" ] && cd -- "$LAB" || { echo "Run Setup first." >&2; false; }; }; fi
```

Every run gets a new directory of its own, so the clean-up at the end cannot delete anything else. Later blocks start with `in11`, which checks Setup and enters `$LAB`; if a new terminal prints `in11: command not found`, set `LAB` to the printed path and define `in11` from Setup again (or re-run Setup if the folder is gone). A new terminal also forgets the functions and variables of a task, so start that task again from its beginning. If you lose the terminal in Task 2 while `ip_vs` is loaded, reboot or go back to your snapshot first; otherwise you would record the changed state as the original one.

The lab directory is then gone as well: the snapshot is older than the directory, and a reboot can empty `/tmp`. After either one, run the setup above again from its first line, and then start with Task 2. If `cd "$LAB"` ever fails, do the same, so that no file of the lab ends up somewhere else.

### Task 1: Reconstruct the Boot

**Goal:** Write a timeline of this boot with one line of evidence for each answer. Which kernel started? Which parameters did it receive? Did it use an `initramfs`? When did `systemd` take over? Which phase took the longest?

<details>
<summary>Hint</summary>

The kernel log of the current boot has all of this: `sudo journalctl -k -b`. The kernel announces its version and its command line in the first lines. Later it names the first program that it starts "as init process". Section 3 tells you which path belongs to an `initramfs`.
</details>

<details>
<summary>Solution</summary>

```bash
( set -eo pipefail; in11
sudo journalctl -k -b -o short-monotonic --no-pager > boot.log
grep -m 1 'Linux version' boot.log
grep -m 1 -i 'command line:' boot.log
grep 'as init process' boot.log
grep 'running in system mode' boot.log | tail -n 1
if timeout 120 systemctl is-system-running --wait || [ $? -ne 124 ]; then
  systemd-analyze
else
  echo "still booting after two minutes; it waits for:"
  systemctl list-jobs
fi
)
```

This is the result on an Ubuntu 24.04 machine. Names and long lines are shortened:

```text
[    0.000000] lab kernel: Linux version 7.0.0-... (...) #19~24.04.1-Ubuntu SMP PREEMPT ...
[    0.000000] lab kernel: Command line: BOOT_IMAGE=/vmlinuz-7.0.0-... root=UUID=... ro console=tty1 ...
[    0.571178] lab kernel: Run /init as init process
[    5.017404] lab systemd[1]: systemd 255.4-1ubuntu8.19 running in system mode (+PAM ...)
Startup finished in 3.845s (kernel) + 21.590s (userspace) = 25.436s
graphical.target reached after 21.256s in userspace.
```

The `if` waits until the boot has finished, because `systemd-analyze` has no result before that. It prints `running`, or `degraded` if a unit failed during the boot; both mean that the boot is over. If two minutes are not enough, you see the pending jobs instead. Run the block again when they are done.

`Run /init as init process` means that the kernel started the program from the `initramfs`. `Run /sbin/init` means that it mounted the root filesystem itself. The line `running in system mode` marks the point where `systemd` runs as PID 1. In some distributions, such as Ubuntu 26.04, [`systemd` already works inside the `initramfs`](https://man7.org/linux/man-pages/man7/bootup.7.html). Then the last such line belongs to the real system, and `systemd-analyze` shows a separate `initrd` phase. In the sample there is none, so `kernel` includes the time in the `initramfs`: the kernel started `/init` after 0.57 seconds, and most of the other 3.3 seconds passed there.
</details>

**Check:** both lines must appear. They prove that your log belongs to the running system.

```bash
in11 && grep -qF "Linux version $(uname -r) " "$LAB/boot.log" && echo "kernel release matches"
in11 && grep -qF -- "$(cat /proc/cmdline)" "$LAB/boot.log" && echo "boot parameters match"
```

If a line is missing, look at the size of the file with `in11 && wc -l "$LAB/boot.log"`. An empty or very short file usually means that `sudo` was missing, or that you left out `-b` or `-k`. If only the first lines of the boot are missing, the journal has already removed them; `sudo dmesg` may still have them, and a reboot brings them back.

### Task 2: What Can This Kernel Provide?

**Goal:** Sort `ext4`, `overlay`, `br_netfilter`, `ip_vs` and the invented name `kubedojo_fs` into the four states: built in, loaded, available, absent. Write a shell function `module_state` that prints the state of one name, so that you can reuse it on other hosts. Then load `ip_vs`, find the kernel's own message about it, and unload it again if it was not loaded before.

<details>
<summary>Hint</summary>

One command cannot separate all four states. Start with `modinfo -F filename`: an error, the word `(builtin)`, or a path are three different answers. Only for a path do you need a second question, and `/proc/modules` or `lsmod` answers it.
</details>

<details>
<summary>Solution</summary>

```bash
module_state() {
  local file
  if ! file=$(modinfo -F filename "$1" 2>/dev/null); then
    echo "$1: absent"
  elif [ "$file" = "(builtin)" ]; then
    echo "$1: built in"
  elif grep -q "^$1 " /proc/modules; then
    echo "$1: loaded"
  else
    echo "$1: available"
  fi
}

for m in ext4 overlay br_netfilter ip_vs kubedojo_fs; do module_state "$m"; done
```

Now change the kernel and look at the evidence. The last command removes the module only if you loaded it. `rmmod` leaves the modules that `ip_vs` depends on in place, and a reboot removes them:

```bash
in11 && before=$(module_state ip_vs) && ( set -eo pipefail
sudo modprobe ip_vs
[ "$before" = "ip_vs: loaded" ] || trap 'rc=$?; sudo rmmod ip_vs || rc=$?; exit "$rc"' EXIT
module_state ip_vs
sudo dmesg | grep 'IPVS' | tail -n 4
)
```

On the test machine the kernel answered:

```text
IPVS: Registered protocols (TCP, UDP, SCTP, AH, ESP)
IPVS: Connection hash table configured (size=4096, memory=32Kbytes)
IPVS: ipvs loaded.
```

`overlay` and `br_netfilter` may be loaded or only available, depending on what ran on the machine. If you had asked only `lsmod`, then `ext4` and `kubedojo_fs` would have looked the same, although one holds your root filesystem and the other does not exist.
</details>

**Check:** the first command proves with a second source that the kernel supports `ext4`. The second one confirms that `ip_vs` is as it was.

```bash
grep -w ext4 /proc/filesystems
[ -n "$before" ] && now=$(module_state ip_vs) && [ "$now" = "$before" ] && echo "ip_vs is back in its earlier state"
```

The second command first makes sure that it has a recorded state to compare with. If its line is missing, run `echo "$before"`, `module_state ip_vs` and `lsmod | grep '^ip_vs'`. An empty first line or `command not found` means that you are in a new terminal: see the note at the start of the exercise. `rmmod: ERROR: Module ip_vs is in use` means that another module or program uses it now, for example a scheduler such as `ip_vs_rr`. Remove that one first.

### Task 3: Same Result, Different Cost

Two programs read the same file. Users say that one of them wastes a lot of CPU time. The setup decides at random which one that is.

<details>
<summary>Setup: copy it without studying it, because it contains the fault</summary>

```bash
( set -eo pipefail; in11
head -c 32768 /dev/zero > data.bin
set -- $(shuf -e 1 4096)
printf '#!/bin/sh\nexec dd if=%s/data.bin of=/dev/null bs=%s status=none\n' "$LAB" "$1" > reader-a
printf '#!/bin/sh\nexec dd if=%s/data.bin of=/dev/null bs=%s status=none\n' "$LAB" "$2" > reader-b
set --
chmod 755 reader-a reader-b
)
```
</details>

**Goal:** Find the wasteful program and explain what it does wrong. Then write `reader-fixed`, which reads the same file with fewer than 100 `read` calls. Treat `reader-a` and `reader-b` as compiled programs: do not open them.

<details>
<summary>Hint</summary>

You are looking for the number of boundary crossings, not for one special call. `strace -c` counts them. Compare the `calls` column for `read` in both summaries, and divide the file size (32768 bytes) by it.
</details>

<details>
<summary>Solution</summary>

```bash
( set -e; in11
for r in reader-a reader-b; do
  echo "== $r"
  strace -c -e trace=read,write "$LAB/$r"
done
)
```

One program needs more than 32768 `read` calls: one for every byte, plus a few to start. The other needs only a few. Both deliver the same data. The fix is a larger buffer, not a faster CPU:

```bash
in11 && printf '#!/bin/sh\nexec dd if=%s/data.bin of=/dev/null bs=64K status=none\n' "$LAB" > reader-fixed &&
chmod 755 reader-fixed
```

The same pattern hides in real programs that read or write without buffering, or that ask for the metadata of thousands of files one by one.
</details>

**Check:** the number must be below 100.

```bash
( set -eo pipefail; in11 && strace -c -e trace=read "$LAB/reader-fixed" 2>&1 | awk '$NF == "read" { print $4 }' )
```

A number above 32768 means that your version still reads single bytes. If nothing is printed, the program did not start: run `in11 && "$LAB/reader-fixed"` alone and read its error.

### Task 4: Three Services That Do Not Start

Three services run as the unprivileged user `nobody`. Each prints only `start failed`. The setup gives each service one of three faults, in random order.

Check `sysctl net.ipv4.ip_unprivileged_port_start` before starting. The port check in this task needs a VM that reserves port 80 for privileged processes. Some VM images set the threshold to `0`, which allows everyone to bind to port 80.

<details>
<summary>Setup: copy it without studying it, because it contains the faults</summary>

```bash
( set -eo pipefail; in11
cat > service.py <<'EOF'
#!/usr/bin/env python3
import os
import socket
import sys

LAB = os.path.dirname(os.path.abspath(__file__))
FAMILIES = {
    "inet": (socket.AF_INET, socket.SOCK_STREAM),
    "x25": (9, socket.SOCK_SEQPACKET),
}
name = sys.argv[1]
with open(f"{LAB}/.role-{name}") as f:
    role = f.read().strip()
with open(f"{LAB}/{name}.conf") as f:
    conf = dict(line.strip().split("=", 1) for line in f)
try:
    if role == "1":
        with socket.socket() as server:
            server.bind(("127.0.0.1", int(conf["port"])))
    elif role == "2":
        open(conf["data"]).close()
    else:
        with socket.socket(*FAMILIES[conf["transport"]]):
            pass
except OSError:
    print(f"{name}: start failed")
    sys.exit(1)
print(f"{name}: started")
EOF
echo "records" > data.db
set -- $(shuf -e 1 2 3)
for s in svc-a svc-b svc-c; do
  echo "$1" > .role-$s
  printf 'port=80\ndata=%s/data.db\ntransport=x25\n' "$LAB" > $s.conf
  shift
done
chmod 755 service.py
chmod 644 .role-* svc-*.conf
chmod 600 data.db
)
```
</details>

See the symptom. All three must fail before you start:

```bash
in11 && for s in svc-a svc-b svc-c; do sudo -u nobody "$LAB/service.py" "$s" || true; done
```

If one of them already prints `started`, your machine has another rule than a standard Ubuntu, for example a lower limit for privileged ports. Work on the other two.

**Goal:** For each service, name the system call that the kernel refused, the error, and the kernel rule behind it. Then make all three start. Change only what your evidence names, and do not run a service as root. All three configuration files are equal, so they do not tell you which setting matters. Do not read `service.py` or the `.role` files; on a real host you would have a compiled program.

<details>
<summary>Hint 1: how to get evidence</summary>

Run the service from `$LAB` under `strace` as the same user: `in11 && sudo -u nobody strace "$LAB/service.py" svc-a 2> "$LAB/svc-a.trace"`. If you traced it as root, the kernel would allow what it refuses to `nobody`, and the fault would disappear.
</details>

<details>
<summary>Hint 2: how to read it</summary>

Failed calls contain ` = -1 E`. A Python program makes many harmless failed calls while it looks for its files; they end in `ENOENT`. Ignore those, and read from the end: the last real failure stands just before the message `start failed`.
</details>

<details>
<summary>Solution</summary>

Collect the last failure of each service:

```bash
in11 && for s in svc-a svc-b svc-c; do
  sudo -u nobody strace "$LAB/service.py" $s 2> $s.trace
  echo "$s: $(grep ' = -1 E' $s.trace | grep -v ENOENT | tail -n 1)"
done
```

Your order differs, but you find these three:

| Refused call | Rule in the kernel | Confirm it with | Repair |
|---|---|---|---|
| `bind(... htons(80) ...)` = `EACCES` | Ports below the limit need `CAP_NET_BIND_SERVICE` | `sysctl net.ipv4.ip_unprivileged_port_start` | Use a higher port |
| `openat(... data.db ...)` = `EACCES` | File permissions: `nobody` may not read the file | `in11 && ls -l "$LAB/data.db"` | Let the service read this one file |
| `socket(AF_X25 ...)` = `EAFNOSUPPORT` | This protocol family is not available to the process: no module for it is loaded, and none was loaded on demand | `modinfo -F filename x25` and `modprobe --showconfig \| grep net.pf.9` | Use a transport that is available |

`EACCES` appears twice, with two different causes. The error alone is not a diagnosis; you need the call as well. The third case needs one more question, because `EAFNOSUPPORT` does not say why the family is missing. On Ubuntu, `modinfo` can find an `x25` module on the disk, and the second command prints `alias net_pf_9 off`. So the module may exist, and a rule stops its automatic loading. The rule stands in `/etc/modprobe.d/blacklist-rare-network.conf`, and its first lines give the reason: security flaws in rarely used protocols. The [`alias`](https://man7.org/linux/man-pages/man5/modprobe.d.5.html) maps protocol family 9 to `off`, a module that does not exist. If `modinfo` found no file, the module would not be installed at all. In both cases, the right repair for this service is another transport, and not a module that the distribution blocked on purpose.

These commands apply each repair to the service whose trace asks for it:

```bash
( set -e; in11
for s in svc-a svc-b svc-c; do
  case $(grep ' = -1 E' $s.trace | grep -v ENOENT | tail -n 1) in
    bind*)   sed -i 's/^port=.*/port=18080/' $s.conf ;;
    openat*) chmod o+r data.db ;;
    socket*) sed -i 's/^transport=.*/transport=inet/' $s.conf ;;
    *)       false ;;
  esac
done
)
```
</details>

**Check:** you must see `started` three times.

```bash
( set -e; in11; for s in svc-a svc-b svc-c; do sudo -u nobody "$LAB/service.py" "$s"; done )
```

If a service still fails, trace it again. The same refused call means that your change did not reach it: check the name of the file and its spelling. A different refused call is a new fault, for example `EADDRINUSE` if your new port is taken.

### Task 5: What Belongs to a Container, and What to the Host?

**Goal:** Start a process with a hostname of its own, without Docker, and predict before you run it: does the process see another hostname, another kernel release, or both? If you have Docker, repeat the comparison with two images.

<details>
<summary>Hint</summary>

A container is a process with its own namespaces. The one for the hostname is the [UTS namespace](https://man7.org/linux/man-pages/man7/uts_namespaces.7.html). `sudo unshare --uts` starts a command in a new one. Print `hostname` and `uname -r` inside and outside.
</details>

<details>
<summary>Solution</summary>

```bash
sudo unshare --uts sh -c 'hostname lab-box; echo "inside:  $(hostname) on kernel $(uname -r)"'
echo "outside: $(hostname) on kernel $(uname -r)"
```

The hostname differs and the kernel release does not. A namespace gives a process its own view of one resource. No namespace gives it another kernel. With a Docker engine on this machine, the files differ as well:

```bash
for image in alpine ubuntu; do
  docker run --rm $image sh -c '. /etc/os-release; echo "$PRETTY_NAME on kernel $(uname -r)"'
done
```
</details>

**Check:** the name `lab-box` must not have changed your machine, and this command must print `host unchanged`.

```bash
[ "$(hostname)" != "lab-box" ] && echo "host unchanged"
```

### Task 6: Decide Which Hosts May Join

The new node pool will run Kubernetes 1.35 with kube-proxy in `nftables` mode. The runtime stores image layers with OverlayFS. Two colleagues send you profiles of their hosts. The profiles are invented for this exercise:

```text
                              host-b                  host-c
uname -r                      4.18.0-553.el8.x86_64   6.8.0-45-generic
stat -fc %T /sys/fs/cgroup    tmpfs                   cgroup2fs
modinfo -F filename overlay   /lib/modules/...ko.xz   ERROR: Module overlay not found.
ls /lib/modules               4.18.0-553.el8.x86_64   6.8.0-51-generic
free disk space               410 GB                  12 GB
Pods wanted by the team       yes, urgently           yes
```

**Goal:** Write a script `node-check.sh` that screens your own host for the three kernel requirements. Then decide for host-b and host-c: does the host pass the screen or not, which lines decide it, and what is the next action? Finally, name two things that such a screen cannot prove. Which lines do not matter for the decision?

<details>
<summary>Hint</summary>

Sections 5 and 6 name the three requirements: a minimum kernel version, the cgroup version, and one filesystem. `sort -V` compares version numbers. For host-c, compare two lines of the profile with each other.
</details>

<details>
<summary>Solution</summary>

```bash
in11 && cat > node-check.sh <<'EOF' &&
#!/usr/bin/env bash
fail=0
check() {
  if "${@:2}"; then echo "pass  $1"; else echo "FAIL  $1"; fail=1; fi
}
kernel_at_least() {
  [ "$(printf '%s\n' "$1" "$(uname -r)" | sort -V | head -n 1)" = "$1" ]
}
cgroup_v2() { [ "$(stat -fc %T /sys/fs/cgroup)" = "cgroup2fs" ]; }
has_overlay() { modinfo -F filename overlay > /dev/null 2>&1; }

check "kernel 5.13 or later (nftables mode)" kernel_at_least 5.13
check "cgroup v2 (kubelet 1.35)" cgroup_v2
check "OverlayFS for this kernel" has_overlay
exit "$fail"
EOF
chmod 755 node-check.sh
```

**host-b: does not pass.** `tmpfs` means cgroup v1, so the kubelet 1.35 does not start by default. Kernel 4.18 is also below the 5.13 that `nftables` mode needs. Next action: rebuild the host with a current distribution release. Setting `failCgroupV1: false` would remove only the first obstacle.

**host-c: does not pass for now.** The version and the cgroup type are fine. But the running kernel is `6.8.0-45`, and the only module directory belongs to `6.8.0-51`. That is the observation. A likely explanation is an update without a reboot, after which the modules of the old kernel were removed. Confirm it before you act: compare the packages in `/boot` with `uname -r`, and read the package log. If it is true, the next action is a reboot into the installed kernel, and then the screen again. The fault is not in the version number.

The urgency of the team does not matter for compatibility. Free disk space matters for operation, but none of the three requirements depends on it.

**What the screen cannot prove.** It reads the kernel version, the cgroup type and the presence of a module file. kube-proxy also needs an `nft` tool in version 1.0.1 or later where it runs. The runtime needs a disk filesystem that [OverlayFS accepts as its upper layer](https://docs.kernel.org/filesystems/overlayfs.html). So a pass means "worth a trial", not "ready". The proof is a test node: kube-proxy stays up, a container starts, and a Service answers.
</details>

**Check:** on a current Ubuntu machine the script prints `pass` three times and exits with status 0.

```bash
in11 && "$LAB/node-check.sh" && echo "this host passes the first screen"
```

If a line says `FAIL`, run the command of that test by hand and read its output: `uname -r`, `stat -fc %T /sys/fs/cgroup`, or `modinfo -F filename overlay`. An error in the script itself looks different: Bash names the line.

**Transfer:** Choose a tool that you use and that needs a kernel feature, for example an eBPF network plugin or a VPN. Find its kernel requirement in its documentation, and add one `check` line for it.

### Clean Up

This removes the directory of this run and nothing else:

```bash
cd ~
if LAB=${LAB%/}; case $LAB in /tmp/kernel-lab.*/*) false ;; /tmp/kernel-lab.??????)
  [ ! -L "$LAB" ] && { [ ! -e "$LAB" ] || [ -f "$LAB/.kubedojo-11" ]; } ;; *) false ;; esac; then
  [ ! -e "$LAB" ] || rm -rf --one-file-system -- "$LAB" || { [ -d "$LAB" ] && : > "$LAB/.kubedojo-11"; echo "Still left: $LAB" >&2; false; }
else echo "LAB is not set to a lab directory; nothing was removed"; fi
```

Some things remain on the machine: the packages `strace` and `python3`, if they were not installed before, the modules that `ip_vs` brought along, and the images `alpine` and `ubuntu`, if you ran the Docker part. A reboot removes the modules. For a complete reset, go back to your snapshot or delete the virtual machine.

### Success Criteria

- [ ] Reconstructed the boot with one log line for each stage, and named the longest phase
- [ ] Sorted five names into the four module states, and unloaded `ip_vs` if it was not loaded before
- [ ] Found the wasteful program by counting system calls, and wrote a version with fewer than 100 reads
- [ ] Named the refused call, the error and the kernel rule for all three services, and started them without root
- [ ] Showed that a namespace changes the hostname and not the kernel release
- [ ] Judged each host with the evidence that decides it, named a next action, and named what the screen cannot prove

## Sources

- [Linux system calls, `syscalls(2)`](https://man7.org/linux/man-pages/man2/syscalls.2.html)
- [`strace(1)`](https://man7.org/linux/man-pages/man1/strace.1.html)
- [`vdso(7)`](https://man7.org/linux/man-pages/man7/vdso.7.html)
- [`ip(7)`: privileged ports](https://man7.org/linux/man-pages/man7/ip.7.html)
- [Kernel documentation: x86 event delivery and ring transitions](https://docs.kernel.org/arch/x86/x86_64/fred.html)
- [Kernel documentation: ramfs, rootfs and initramfs](https://docs.kernel.org/filesystems/ramfs-rootfs-initramfs.html)
- [Kernel documentation: boot parameters](https://docs.kernel.org/admin-guide/kernel-parameters.html)
- [Kernel documentation: `/proc/sys/kernel`, including `dmesg_restrict`](https://docs.kernel.org/admin-guide/sysctl/kernel.html)
- [Kernel documentation: the `/proc` filesystem](https://docs.kernel.org/filesystems/proc.html)
- [Kernel documentation: OverlayFS](https://docs.kernel.org/filesystems/overlayfs.html)
- [Kernel documentation: tainted kernels](https://docs.kernel.org/admin-guide/tainted-kernels.html)
- [`bootup(7)`: the boot process with systemd](https://man7.org/linux/man-pages/man7/bootup.7.html)
- [`systemd-analyze(1)`](https://man7.org/linux/man-pages/man1/systemd-analyze.1.html)
- [`lsmod(8)`](https://man7.org/linux/man-pages/man8/lsmod.8.html), [`modinfo(8)`](https://man7.org/linux/man-pages/man8/modinfo.8.html), [`modprobe(8)`](https://man7.org/linux/man-pages/man8/modprobe.8.html), [`modprobe.d(5)`](https://man7.org/linux/man-pages/man5/modprobe.d.5.html), and [`modules-load.d(5)`](https://man7.org/linux/man-pages/man5/modules-load.d.5.html)
- [`uts_namespaces(7)`](https://man7.org/linux/man-pages/man7/uts_namespaces.7.html)
- [Wikipedia: Linux kernel, on its monolithic and modular design](https://en.wikipedia.org/wiki/Linux_kernel)
- [Docker Desktop on Linux](https://docs.docker.com/desktop/setup/install/linux/)
- [Docker: What is a container?](https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-a-container/)
- [Kubernetes: Virtual IPs and Service proxies](https://kubernetes.io/docs/reference/networking/virtual-ips/)
- Kubernetes 1.35 source: [kube-proxy startup on Linux](https://github.com/kubernetes/kubernetes/blob/release-1.35/cmd/kube-proxy/app/server_linux.go) and [its IPVS checks](https://github.com/kubernetes/kubernetes/blob/release-1.35/pkg/proxy/ipvs/proxier.go)
- [Kubernetes: About cgroup v2](https://kubernetes.io/docs/concepts/architecture/cgroups/)
- [Kubernetes: Linux kernel version requirements](https://kubernetes.io/docs/reference/node/kernel-version-requirements/)
- [Kubernetes: Linux kernel security constraints](https://kubernetes.io/docs/concepts/security/linux-kernel-security-constraints/)

## Next Module

Continue to [Module 1.2: Processes & systemd](../module-1.2-processes-systemd/), where you will connect the kernel's process model to services, PID 1, supervision, and the way containers behave as isolated Linux processes.
