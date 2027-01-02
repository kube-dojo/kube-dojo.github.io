---
citations_verified: true
revision_pending: false
title: "Module 5.1: USE Method"
slug: linux/operations/performance/module-5.1-use-method
sidebar:
  order: 2
lab:
  id: linux-5.1-use-method
  url: https://killercoda.com/kubedojo/scenario/linux-5.1-use-method
  duration: "30 min"
  difficulty: advanced
  environment: ubuntu
---

> **Linux Performance** | Complexity: `[MEDIUM]`
>
> **Time to Complete**: 80–110 minutes (long-form read + hands-on exercise)

## Prerequisites

Before starting this module, you should know how to list processes, read systemd service state, and explain how cgroups limit containers. The USE Method does not replace those basics. It gives you a clear order for applying them when a Linux host, virtual machine, or Kubernetes node is slow.

Required (Linux host skills only):

- **Required**: [Module 1.2: Processes & Systemd](/linux/foundations/system-essentials/module-1.2-processes-systemd/)
- **Required**: [Module 2.2: cgroups](/linux/foundations/container-primitives/module-2.2-cgroups/)
- **Helpful**: Comfort reading command output in Bash on Ubuntu 24.04 LTS or Ubuntu 26.04 LTS with `sudo` access

Optional (Kubernetes cluster path):

- Basic Kubernetes familiarity (nodes, pods, `kubectl`) helps with the **Kubernetes Connection** section. That section is gated behind an explicit fork below.

A running Kubernetes cluster is **not** required for this module. The linked Killercoda scenario `linux-5.1-use-method` provides an Ubuntu host without a cluster and has its own built-in three-step exercise whose `Verify` buttons check different files. If you use that Killercoda terminal for the hands-on exercise on this page, validate your work with the inline **Check** blocks below rather than Killercoda's `Verify` button — or run the tasks on a disposable Ubuntu 24.04 or 26.04 virtual machine.

## Learning Outcomes

After this module, you will be able to:

- **Apply** the USE Method to classify utilization, saturation, and errors for CPU, memory, disk, and network resources. *(Host-only)*
- **Diagnose** Kubernetes node performance problems by mapping Linux metrics to `MemoryPressure`, `DiskPressure`, `PIDPressure`, throttling, and pod symptoms. *(Cluster path: needs `kubectl` access to a running cluster, or read the Kubernetes Connection section as a worked example — see the fork there.)*
- **Interpret** load average, run queue, swap activity, disk queue depth, packet drops, and CPU steal as operational evidence. *(Host-only)*
- **Implement** a repeatable USE checklist script that automates initial triage without hiding the reasoning. *(Host-only)*

## Why This Module Matters

When a service becomes slow, teams often lose the first twenty minutes deciding where to look. A slow request can be waiting for CPU, blocked behind disk writes, stalled on swap, retransmitting dropped packets, or waiting on application code. Guessing invites noisy changes such as restarting pods or raising CPU limits before anyone knows which resource is actually backed up.

The **USE Method** stops that guessing. For every key resource on the host, you ask three fixed questions: how busy is it, is work waiting, and are errors occurring? That short pass rules out whole subsystems in minutes and gives the team exact evidence to hand off.

In Kubernetes 1.37 clusters, this discipline is even more important because pod metrics hide host-level queues. A container can look modest in `kubectl top` while the node underneath is paging memory to disk (swapping), queueing disk I/O, or dropping network packets. Learning the host pass first lets you separate node bottlenecks from container limits and application bugs.

## The USE Method

Brendan Gregg created the [USE Method](https://www.brendangregg.com/usemethod.html) as an emergency checklist for system performance analysis. Instead of opening random tools, you list every relevant resource and check three categories for each one: **Utilization**, **Saturation**, and **Errors**.

- **Utilization** is the average time a resource was busy servicing work, or the share of a capacity resource (such as RAM) currently in use ([USE Method definitions](https://www.brendangregg.com/usemethod.html)). High utilization is not automatically bad. A batch server at 90% CPU may be doing useful work efficiently.
- **Saturation** is the degree to which a resource has extra work it cannot service right now, usually visible as a queue ([USE Method definitions](https://www.brendangregg.com/usemethod.html)). Queues turn demand into latency. Saturation is the boundary between "busy" and "backed up."
- **Errors** is the count of error events reported by the resource ([USE Method definitions](https://www.brendangregg.com/usemethod.html)). A network card can sit at low utilization while dropping packets, and a disk can log I/O errors before throughput looks high. Check errors as part of the pass, because a clean queue does not prove healthy hardware or drivers.

| Category | What It Measures | Example Signal |
|---|---|---|
| **U**tilization | Time busy or capacity used | CPU active time, available memory, disk `%util`, interface `rxkB/s` and `txkB/s` |
| **S**aturation | Extra work waiting in a queue | CPU run queue (`r`), active swap (`si`/`so`), disk queue length (`aqu-sz`), TCP retransmits |
| **E**rrors | Faults, drops, or resets | Kernel Machine Check Exceptions (MCE), Out-Of-Memory (OOM) kills, and disk I/O errors in `dmesg`; interface `errors`, `dropped`, and `missed` |

Lesson advice. Separate raw evidence from interpretation. "CPU is high" is incomplete. "CPU utilization is high, run queue `r` is at or below core count, and `dmesg` shows no CPU errors" tells the next engineer that the CPU is busy but not queueing work.

```mermaid
flowchart LR
    subgraph Without Method
        direction TB
        A["Service is slow"] --> B["Guess the database"]
        B --> C["Restart pods"]
        C --> D["Still slow, no proof"]
    end

    subgraph With USE Method
        direction TB
        F["CPU: U, S, E"] --> G["Memory: U, S, E"]
        G --> H["Disk: U, S, E"]
        H --> I["Network: U, S, E"]
        I --> J["Bound the bottleneck or rule out host"]
    end
```

The [Linux USE checklist](https://www.brendangregg.com/USEmethod/use-linux.html) maps those three categories to standard Linux tools. The table below lists the tools available on Ubuntu 24.04 LTS and Ubuntu 26.04 LTS (using `iproute2`, `procps`, `util-linux`, `sysstat`, `iftop`, and `smartmontools` for physical drives).

| Resource | Utilization Tools | Saturation Tools | Errors Tools |
|---|---|---|---|
| CPU | `top`, `mpstat -P ALL` | `uptime`, `/proc/loadavg`, `vmstat` (`r`) | `sudo dmesg` |
| Memory | `free -h`, `/proc/meminfo`, `ps` | `vmstat` (`si`/`so`), `swapon --show` | `sudo dmesg` (OOM, Error Correcting Code (ECC)) |
| Disk I/O | `iostat -xz -y` (`%util`, `r/s`, `w/s`) | `iostat -xz -y` (`aqu-sz`, `r_await`, `w_await`), `vmstat` (`b`, `wa`) | `sudo dmesg`, `smartctl` (physical drives) |
| Network | `sar -n DEV`, `sudo iftop` | `ss -s`, `nstat -asz` (`TcpRetransSegs`) | `ip -s link`, `sar -n EDEV`, `sudo dmesg` |

**Pause and predict:** Every utilization graph on a dashboard looks moderate, yet users see multi-second latency. Which USE category do you inspect next, and why?

<details>
<summary>Check your prediction</summary>

Inspect **saturation** first, then **errors**. Short bursts can fill a CPU run queue, disk queue, or socket buffer without raising a one-minute utilization average. Packet drops or device faults can also stall requests while utilization stays low.

</details>

Lesson advice. USE is a disciplined default order, not a rigid rule that forbids judgment. If an alert says `DiskPressure=True`, inspect disk first, then finish the remaining resources. Completing the full pass prevents you from stopping at a secondary symptom while a deeper fault stays hidden.

A clean USE pass is a success, not a failure. If CPU, memory, disk, and network show no utilization ceiling, no queuing, and no errors, you have ruled out host-level bottlenecks. Move up the stack to application locks, database query plans, DNS resolution, or remote dependencies.

## CPU Evidence

CPU is easy to misread because high utilization often means healthy throughput. A build job or compression worker should keep cores busy. The operational question is whether runnable tasks are waiting for a core.

### Utilization: `top` and `mpstat`

[`top(1)`](https://manpages.ubuntu.com/manpages/resolute/en/man1/top.1.html) summarizes CPU time across eight states. Request two batch samples (`-n 2 -d 1`) and read the second sample so you measure a full 1-second interval rather than `top`'s short startup refresh (or a since-boot average on older `top` versions). Prefixing `LC_ALL=C` forces standard English labels and `.` decimal separators so column parsing stays locale-safe. [`mpstat(1)`](https://manpages.ubuntu.com/manpages/resolute/en/man1/mpstat.1.html) (from the `sysstat` package) breaks CPU time down per core with `-P ALL`, which catches a single-threaded bottleneck that hides inside a multi-core average.

```bash
# Second sample gives live 1-second overall CPU breakdown
LC_ALL=C top -b -n 2 -d 1 | awk '/^%Cpu/{line=$0} END{print line}'

# Per-CPU breakdown (1-second interval, 2 samples; read the last sample)
mpstat -P ALL 1 2
```

Real `%Cpu(s)` line from Ubuntu 26.04 LTS (`procps-ng 4.0`):

```text
%Cpu(s):  0.0 us,  0.0 sy,  0.0 ni,100.0 id,  0.0 wa,  0.0 hi,  0.0 si,  0.0 st
```

Per [`top(1)`](https://manpages.ubuntu.com/manpages/resolute/en/man1/top.1.html) and [`mpstat(1)`](https://manpages.ubuntu.com/manpages/resolute/en/man1/mpstat.1.html), each field has a specific meaning:

- **`us` (`%usr`)**: time running un-niced user-space code (your applications).
- **`sy` (`%sys`)**: time running kernel-space code (system calls, scheduling, network stack).
- **`ni` (`%nice`)**: time running user-space processes whose scheduling priority was adjusted with `nice`.
- **`id` (`%idle`)**: time spent in the kernel idle handler with no runnable work.
- **`wa` (`%iowait`)**: time the CPU was idle while the system had an outstanding disk I/O request. High `wa` points toward storage or swap waits, not a need for faster CPUs.
- **`hi` (`%irq`)** and **`si` (`%soft`)**: time servicing hardware interrupts and software interrupts (often heavy packet or block device rates).
- **`st` (`%steal`)**: involuntary wait time stolen from a virtual machine while the hypervisor runs another virtual CPU. High `st` means contention below your guest OS; raising a Kubernetes pod CPU limit will not cure it.

### Saturation: `uptime`, `/proc/loadavg`, `nproc`, and `vmstat`

[`uptime(1)`](https://man7.org/linux/man-pages/man1/uptime.1.html) prints the 1-, 5-, and 15-minute load averages. On Linux, [`proc_loadavg(5)`](https://man7.org/linux/man-pages/man5/proc_loadavg.5.html) defines load average as the number of tasks in state `R` (**runnable**, running or waiting for CPU) **plus** tasks in state `D` (**uninterruptible sleep**, usually waiting for disk or NFS I/O).

Because Linux includes blocked I/O tasks in load average, a load above your core count (`nproc`) does not automatically prove CPU saturation. Pair load average with [`vmstat(8)`](https://manpages.ubuntu.com/manpages/resolute/en/man8/vmstat.8.html), which separates runnable tasks (`r`) from tasks blocked waiting for I/O (`b`).

```bash
uptime
cat /proc/loadavg
nproc
vmstat 1 3
```

Real `vmstat 1 3` output from Ubuntu 26.04 LTS (`procps-ng 4.0`):

```text
procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu
 0  0      0 2978536  19852 728644    0    0 21157 10099 3228   17 32 15 48  3  1  0
 0  0      0 2986236  19852 728680    0    0     0     0  202   85  0  0 100  0  0  0
 0  0      0 2994460  19852 728680    0    0     0     0  282  129  0  0 100  0  0  0
```

Notice two crucial details from [`vmstat(8)`](https://manpages.ubuntu.com/manpages/resolute/en/man8/vmstat.8.html):

1. **In the first data row, rate and CPU columns are averages since boot** (while process and memory columns are instantaneous). Skip row 1 and read rows 2 and 3 to see live 1-second activity.
2. **Look at `r`, `b`, and `gu`.** Column `r` is runnable tasks; sustained `r` greater than `nproc` proves CPU queuing. Column `b` is processes blocked waiting for I/O to complete; high `b` with high `wa` points to disk or swap pressure. Because `/proc/loadavg` counts contributing tasks in uninterruptible sleep (state `D`) — including non-I/O kernel waits — load average can stay high even when `b` is `0`. Column `gu` (present in `procps-ng 4.0` on Ubuntu 24.04 and 26.04) is CPU time spent running KVM guest code.

### Errors: `dmesg`

The kernel ring buffer records hardware faults such as **Machine Check Exceptions (MCE)** (hardware-reported CPU or bus errors) and thermal throttling events. On Ubuntu, [`kernel.dmesg_restrict`](https://docs.kernel.org/admin-guide/sysctl/kernel.html#dmesg-restrict) defaults to `1`, so reading [`dmesg(1)`](https://manpages.ubuntu.com/manpages/resolute/en/man1/dmesg.1.html) requires `sudo` (the Linux capability `CAP_SYSLOG`).

```bash
if kernel_log=$(sudo dmesg); then
  grep -iE "mce|machine check|thermal.*throttl|temperature above threshold|cpu.*error" <<< "$kernel_log" || echo "No CPU hardware errors matched"
else
  echo "Kernel log unavailable" >&2
fi
```

Hardware CPU errors are rare compared with saturation, but finding one changes your escalation path: stop tuning software and escalate to hardware or cloud infrastructure support.

## Memory Evidence

Memory is often misread in the opposite direction from CPU. New operators see a small `free` number and assume the host is almost out of RAM. Linux intentionally fills unused RAM with **page cache** (recently read file contents) and **buffers** (block metadata) so future reads come from memory instead of disk ([Linux kernel memory management concepts](https://docs.kernel.org/admin-guide/mm/concepts.html)). The kernel can reclaim most of that cache whenever applications need memory.

### Utilization: `free`, `/proc/meminfo`, and `ps`

[`free(1)`](https://manpages.ubuntu.com/manpages/resolute/en/man1/free.1.html) summarizes RAM and swap. Look at **`available`** (`MemAvailable` in [`/proc/meminfo`](https://man7.org/linux/man-pages/man5/proc_meminfo.5.html)), which estimates how much memory is available for starting new applications without swapping. On Ubuntu 24.04 and 26.04 (`procps-ng 4.0+`), `free` calculates `used` as `total - available`. Use `ps aux --sort=-%mem` to rank processes by resident memory (**RSS**, Resident Set Size — the physical RAM currently held by each process).

```bash
free -h
grep -E "^(MemTotal|MemFree|MemAvailable|Buffers|Cached):" /proc/meminfo
ps aux --sort=-%mem | head -n 6
```

Real `free -h` output from Ubuntu 26.04 LTS (`procps-ng 4.0`):

```text
               total        used        free      shared  buff/cache   available
Mem:           3.8Gi       425Mi       2.9Gi       4.9Mi       733Mi       3.4Gi
Swap:             0B          0B          0B
```

Notice that `3.8Gi - 3.4Gi` is roughly `425Mi`, matching `free(1)`'s `used = total - available` formula.

### Saturation: `vmstat` (`si`/`so`) and `swapon`

Memory saturation happens when the kernel cannot satisfy demand from free pages or cheap cache reclaim and starts paging memory to and from disk (**swapping**). Check the `si` and `so` columns of live [`vmstat(8)`](https://manpages.ubuntu.com/manpages/resolute/en/man8/vmstat.8.html) rows:

- **`si`**: memory swapped **in** from disk, in **KiB/s** (not pages).
- **`so`**: memory swapped **out** to disk, in **KiB/s**.

```bash
vmstat 1 3
swapon --show
```

[`swapon --show`](https://manpages.ubuntu.com/manpages/resolute/en/man8/swapon.8.html) prints configured swap devices and how much swap is occupied. Static swap usage sitting idle is less alarming than continuous nonzero `si` and `so` rates under load. Heavy swap churn also drives up disk I/O and CPU `wa`, which can make a memory bottleneck look like a disk problem unless you check `si` and `so`. On hosts or Kubernetes nodes with swap disabled (`Swap: 0B`), `si` and `so` stay `0` even under memory pressure; saturation then appears as reclaim and allocation stalls, which you can inspect via Linux [Pressure Stall Information (PSI)](https://docs.kernel.org/accounting/psi.html) (`/proc/pressure/memory`) or reclaim counters.

### Errors: OOM Killer and Hardware Memory Faults

When memory is exhausted and reclaim fails, the Linux **OOM (Out-Of-Memory) killer** terminates a process to keep the kernel alive. Server hardware with **ECC (Error Correcting Code)** RAM can also report correctable or uncorrectable memory errors to the kernel log.

```bash
if kernel_log=$(sudo dmesg); then
  grep -iE "out of memory|oom-killer|killed process|ecc|memory.*error" <<< "$kernel_log" || echo "No memory errors matched"
else
  echo "Kernel log unavailable" >&2
fi
```

**Pause and predict:** `free -h` shows `100Mi` free and `8.0Gi` available, while live `vmstat 1 3` rows show `si=0` and `so=0`. Is the host experiencing memory saturation?

<details>
<summary>Check your prediction</summary>

These samples do not show memory saturation: reclaimable page cache explains the low `free` value, `available` is healthy, and `si`/`so` show no swap activity. Low `free` memory alone is weak evidence of a bottleneck, so continue the USE pass; if memory still looks implicated on a host with swap disabled, inspect `/proc/pressure/memory` (PSI) or reclaim stalls over the symptom window.

</details>

## Disk Evidence

Disk I/O delays requests whenever an application waits synchronously for reads, database commits, log flushes, or container image extraction. A host can have 80% idle CPU and still feel frozen if every worker thread is blocked waiting on storage.

### Utilization and Saturation: `iostat`

[`iostat(1)`](https://manpages.ubuntu.com/manpages/resolute/en/man1/iostat.1.html) (from `sysstat`) reports block device utilization and queue depth. Pass `-x` for extended metrics and `-y` to omit the first since-boot report. Adding `-z` hides devices with zero activity during the interval.

```bash
# Live 1-second extended disk statistics (2 samples, skipping since-boot row)
iostat -xz -y 1 2
```

Real `iostat -x -y 1 1` output from Ubuntu 26.04 LTS (`sysstat 12.7`):

```text
Device            r/s     rkB/s   rrqm/s  %rrqm r_await rareq-sz     w/s     wkB/s   wrqm/s  %wrqm w_await wareq-sz     d/s     dkB/s   drqm/s  %drqm d_await dareq-sz     f/s f_await  aqu-sz  %util
vda              0.00      0.00     0.00   0.00    0.00     0.00    2.00     16.00     2.00  50.00    0.50     8.00    0.00      0.00     0.00   0.00    0.00     0.00    2.00    0.00    0.00   0.00
```

Per [`iostat(1)`](https://manpages.ubuntu.com/manpages/resolute/en/man1/iostat.1.html), focus on these columns:

- **`r/s` and `w/s`**: read and write requests completed per second (**IOPS**, I/O operations per second).
- **`%util`**: percentage of elapsed time during which at least one I/O request was in flight to the device. Per `iostat(1)`, `%util` near `100%` signals saturation on serial devices, **but for parallel devices such as modern NVMe SSDs and RAID arrays, `%util` alone does not reflect the performance limit**.
- **`aqu-sz`** (formerly `avgqu-sz`): average queue length of requests issued to the device. Growing `aqu-sz` is direct saturation evidence.
- **`r_await` and `w_await`**: average time in milliseconds for read or write requests to complete, including both time spent waiting in the queue and time spent servicing the request.

Note that older tutorials mention a `svctm` column. Modern `sysstat` (including Ubuntu 24.04 and 26.04) removed `svctm` because block-layer counters cannot reliably separate hardware service time from queuing on modern devices.

### Errors and Capacity: `dmesg`, `df`, `findmnt`, `lsblk`, and `smartctl`

Keep **I/O saturation** separate from **filesystem fullness**. A disk can be 99% full (`df -h`) with zero I/O wait, or 10% full with a 100 ms write queue. Check kernel I/O errors first, then check mounted filesystem space with [`df(1)`](https://manpages.ubuntu.com/manpages/resolute/en/man1/df.1.html) (`df -h`), free **inodes** (file-metadata entries, which can run out even when free gigabytes remain) with `df -i`, root mount options with [`findmnt(8)`](https://manpages.ubuntu.com/manpages/resolute/en/man8/findmnt.8.html), and block devices with [`lsblk(8)`](https://manpages.ubuntu.com/manpages/resolute/en/man8/lsblk.8.html).

```bash
if kernel_log=$(sudo dmesg); then
  grep -iE "i/o error|blk_update_request|ext4-fs error|xfs.*error" <<< "$kernel_log" || echo "No disk errors matched"
else
  echo "Kernel log unavailable" >&2
fi
df -h
df -i
findmnt /
lsblk -d -o PATH,TYPE,SIZE
```

On bare-metal servers or cloud hosts with physical/passthrough drives, [`smartctl(8)`](https://manpages.ubuntu.com/manpages/resolute/en/man8/smartctl.8.html) (from the `smartmontools` package) reads **SMART** (Self-Monitoring, Analysis, and Reporting Technology) health and error logs directly from the drive. Virtualized disks such as KVM `virtio` (`/dev/vda`) do not expose SMART registers, so `smartctl` will report `Unable to detect device type` on most VMs. Syntax (physical or passthrough drive only; replace `DISK` with a real drive name such as `sda` or `nvme0n1`):

```bash
# Syntax — physical or passthrough drive only (replace DISK with a real drive name)
sudo smartctl -H /dev/DISK
```

Lesson advice. If `dmesg` or `smartctl` reports storage errors, prioritize protecting data and draining workloads off the node before attempting performance tuning. Do not run filesystem repair (`fsck`) on a mounted read-write filesystem (unmount the volume or use a maintenance rescue environment instead).

## Network Evidence

A packet can stall inside the local network interface, inside kernel socket queues, or outside the host at a switch, firewall, load balancer, or remote service. A local network USE pass tells you whether your own host is busy, queuing, or dropping packets before you blame the wider network.

### Detecting Your Interface (Avoid Hardcoding `eth0`)

Ubuntu 24.04 and 26.04 use predictable network interface names such as `ens3`, `enp0s3`, or `ens5`. Hardcoding `eth0` fails with `Device "eth0" does not exist` on most VMs and bare-metal servers. Detect the default-route interface from the routing table instead, or list active interfaces with `ip -br link`:

```bash
ip -br link
IFACE=$(ip route show default | awk 'NR==1 {for (i=1; i<=NF; i++) if ($i=="dev") {print $(i+1); exit}}')
printf 'Default interface: %s\n' "${IFACE:-none}"
```

### Utilization: `sar -n DEV` and `iftop`

[`sar -n DEV`](https://manpages.ubuntu.com/manpages/resolute/en/man1/sar.sysstat.1.html) (from `sysstat`) prints per-interface packet and byte rates every second. Check the exact units from `sar(1)`:

- **`rxkB/s`** and **`txkB/s`**: **kibibytes** received and transmitted per second (not megabits per second — multiply by 8 and divide by 1000 to approximate Mbps).
- **`%ifutil`**: interface utilization percentage calculated against the driver's reported link speed (for full-duplex links, the larger of receive or transmit rate divided by link speed; for half-duplex links, their sum).

```bash
sar -n DEV 1 2
```

Real `sar -n DEV 1 2` output from Ubuntu 26.04 LTS (`sysstat 12.7`):

```text
01:06:40        IFACE   rxpck/s   txpck/s    rxkB/s    txkB/s   rxcmp/s   txcmp/s  rxmcst/s   %ifutil
01:06:41           lo      0.00      0.00      0.00      0.00      0.00      0.00      0.00      0.00
01:06:41         ens3      0.00      0.00      0.00      0.00      0.00      0.00      0.00      0.00
```

When you need to see *which* remote hosts are driving bandwidth right now, [`iftop(8)`](https://manpages.ubuntu.com/manpages/resolute/en/man8/iftop.8.html) (from the `iftop` package) listens on an interface, breaks traffic down by host pair, and accepts `-i INTERFACE`, `-nN` (skip DNS and port lookups so `iftop` does not generate extra DNS traffic), and `-t` (non-interactive text output). It requires `sudo` (the Linux capability `CAP_NET_RAW`). On Ubuntu 24.04 and 26.04 (`iftop 1.0~pre4`), adding `-s 2` (documented in `iftop -h`) prints one 2-second text snapshot and exits. Syntax (replace `INTERFACE` with your detected interface name):

```bash
# Syntax — replace INTERFACE with your detected interface name
sudo iftop -t -s 2 -nN -i INTERFACE
```

### Saturation: `ss` and `nstat`

Network saturation shows up as growing socket queues, listen-queue drops, and TCP segment retransmissions even when total bandwidth is low. On Ubuntu 24.04 and 26.04, [`ss(8)`](https://manpages.ubuntu.com/manpages/resolute/en/man8/ss.8.html) and [`nstat(8)`](https://manpages.ubuntu.com/manpages/resolute/en/man8/nstat.8.html) ship in `iproute2` by default (unlike legacy `netstat -s`, which requires installing `net-tools`).

```bash
# Socket summary and TCP state counts
ss -s
ss -tan | awk 'NR>1 {print $1}' | sort | uniq -c | sort -rn

# Cumulative TCP retransmit and listen-queue drop counters (-a absolute, -s no history update, -z include zeros)
nstat -asz TcpRetransSegs TcpExtListenDrops TcpExtListenOverflows
```

Per [`nstat(8)`](https://manpages.ubuntu.com/manpages/resolute/en/man8/nstat.8.html), running `nstat` without `-a` shows the **change since your previous `nstat` call**, which is ideal for spotting active retransmit growth over a 5-second window. Passing `-a` prints cumulative totals since boot, `-s` (`--noupdate`) leaves the saved delta history file untouched so a concurrent delta window is not overwritten, and `-z` ensures zero counters are still displayed.

### Errors: `ip -s link`, `sar -n EDEV`, and `dmesg`

[`ip -s link`](https://manpages.ubuntu.com/manpages/resolute/en/man8/ip-link.8.html) prints cumulative receive (`RX`) and transmit (`TX`) error counters per interface. On Ubuntu 24.04 and 26.04 (`iproute2 6.x`), the `RX` row columns are `bytes`, `packets`, `errors`, `dropped`, `missed` (hardware ring-buffer overflows, labeled `overrun` in older tools), and `mcast`. The numeric counters appear on the line **immediately below** the `RX:` and `TX:` headers. Syntax (replace `INTERFACE` with your detected interface name):

```bash
# Syntax — replace INTERFACE with your detected interface name
ip -s link show dev INTERFACE
sar -n EDEV 1 2
if kernel_log=$(sudo dmesg); then
  grep -iE "link is down|carrier|tx unit hang|rx.*drop|netdev watchdog" <<< "$kernel_log" || echo "No network errors matched"
else
  echo "Kernel log unavailable" >&2
fi
```

Real `ip -s link` output from Ubuntu 24.04 LTS (`iproute2 6.x`; the interface name varies by host, such as `eth0` on Azure VMs or `ens3` on KVM):

```text
2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc mq state UP mode DEFAULT group default qlen 1000
    link/ether 38:33:c5:d6:59:45 brd ff:ff:ff:ff:ff:ff
    alias Network Device
    RX:  bytes packets errors dropped  missed   mcast
     124749113   21132      0       0       0       0
    TX:  bytes packets errors dropped carrier collsns
       3882531   19695      0       0       0       0
```

Lesson advice. A single snapshot of `ip -s link` or `nstat -asz` shows cumulative totals since boot, which may include an old event from weeks ago. Take two samples several seconds apart (or inspect `sar -n EDEV 1 2` and `nstat` deltas) to verify whether errors or drops are growing right now.

## Kubernetes Connection

> **Host-only vs cluster fork:** This section uses `kubectl` and needs a running Kubernetes 1.37 cluster. Pick your path before running anything:
>
> - **Killercoda lab / local Linux host:** The linked lab `linux-5.1-use-method` is an Ubuntu host without a cluster. Read this section as a worked example — nothing here is required for the hands-on exercise.
> - **Optional cluster path:** If you have a local [`kind`](https://kind.sigs.k8s.io/) cluster or another cluster with `kubectl` access, replace `NODE_NAME` with one of your nodes and run the read-only commands below.

Kubernetes schedules and isolates workloads on top of Linux, so every node problem still obeys Linux USE rules. A container can be CPU-throttled by its cgroup quota while the node has idle cores, or a node can evict pods for `DiskPressure` while `iostat` shows zero I/O wait.

### Node Conditions as Routing Hints

In Kubernetes 1.37, the kubelet reports [Node Status conditions](https://kubernetes.io/docs/concepts/architecture/nodes/#node-status) driven by [node-pressure eviction signals](https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#node-conditions):

```bash
# Syntax — optional cluster path (replace NODE_NAME with a node from: kubectl get nodes)
alias k=kubectl
k describe node NODE_NAME | grep -A 6 "^Conditions:"
```

| Node Condition | What the Kubelet Watches ([Eviction Signals](https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#eviction-signals)) | Linux USE Equivalent |
|---|---|---|
| `MemoryPressure` | Low `memory.available` on the node | Memory utilization near ceiling / reclaim and swap saturation |
| `DiskPressure` | Low free bytes or free inodes on `nodefs` (root/kubelet filesystem), `imagefs` (container image storage), or `containerfs` (container writable-layer filesystem when configured separately on a supported runtime) | Filesystem capacity exhaustion (`df -h`, `df -i`) — **not** `iostat %util` |
| `PIDPressure` | Low `pid.available` (too many tasks/threads — including sleeping ones — consuming PIDs) | Process-table saturation (`ps -eLf \| wc -l`, `kernel.pid_max`) |

### `kubectl top` Shows Utilization, Not Saturation

`kubectl top node` and `kubectl top pod --containers` query the [Metrics Server](https://kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/#metrics-server) API:

```bash
# Optional cluster path (requires Metrics Server)
k top node
k top pod --containers
```

These commands show point-in-time CPU and memory **utilization**. They do **not** show run-queue depth, CPU throttling, swap rates, disk queue length, or packet drops.

### Requests, Limits, and Container-Layer Saturation

The kubelet translates container [requests and limits](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/#how-pods-with-resource-limits-are-run) into Linux cgroup v2 controls:

```yaml
# Illustrative container resource block (not applied in the host-only lab)
resources:
  requests:
    cpu: "100m"      # Scheduling reservation (maps to cgroup cpu.weight)
    memory: "128Mi"  # Scheduling reservation
  limits:
    cpu: "500m"      # CPU bandwidth quota by default (cgroup cpu.max -> throttling)
    memory: "512Mi"  # Hard memory cap (cgroup memory.max -> reclaim, then OOM kill)
```

- **CPU limit throttling** is container-layer **saturation**: the kernel pauses runnable threads until the next quota period and increments `nr_throttled` and `throttled_usec` in [`cpu.stat`](https://docs.kernel.org/admin-guide/cgroup-v2.html#cpu-interface-files). The node's own `uptime` and `mpstat` can look completely calm while the pod is slow.
- **Memory limit pressure and OOM** produce container-layer **saturation** and **errors**: as usage approaches `memory.max`, the kernel first tries to reclaim memory inside the cgroup. If reclaim cannot keep usage below the cap, the OOM killer terminates a process in the cgroup and increments the process-kill counter `oom_kill` in [`memory.events`](https://docs.kernel.org/admin-guide/cgroup-v2.html#memory-interface-files). If that victim is the container's main process (PID 1), the container stops (commonly exit code `137`, `OOMKilled`); if it is a child worker process, `oom_kill` rises while the container stays `Running`.

Lesson advice. Raising a container's `limits.memory` without checking node-level `available` memory and swap or reclaim activity can delay one pod's OOM kills while making node-level reclaim worse for unrelated pods on the same node. When comparing pod dashboards with CLI commands on a node, record timestamps. Metrics Server scrapes on a multi-second window, kubelet node conditions have transition periods to prevent flapping, and `vmstat 1 3` shows the exact second you ran it.

## Building a Repeatable USE Checklist Script

A good triage script automates data collection while keeping the USE categories and raw numbers visible so another engineer can check your conclusion. Avoid hiding evidence behind opaque "OK/BAD" words, and avoid commands that change host state.

Two common bugs break beginner USE scripts:

1. **Printing `ip -s link` headers without the counter lines.** Filtering with `grep -E "^[0-9]:|errors"` matches the `RX: bytes packets errors ...` label line and discards the numeric line beneath it. Use `awk` to print each `RX:` or `TX:` line **and** the line that follows it (`getline; print`).
2. **Reading since-boot averages as live state.** Running `iostat -x` without `-y 1 1` or `vmstat` without an interval prints averages since boot instead of what is happening right now.

Lesson advice. Compare your script's output against manual commands periodically, because package upgrades or locale changes can shift column positions in `awk` one-liners without throwing an error.

In **Task 5** of the Hands-On Exercise below, you will build, run, and verify a complete `use-check.sh` script that checks for required tools first, detects your active interface dynamically, prints live samples for all four resources, and displays the real `RX`/`TX` counter rows.

## Patterns & Anti-Patterns

Lesson advice. At cluster or fleet scale, avoid letting a cluster-wide average hide a single saturated node: a pool dashboard can look calm while one host is queuing disk writes or swapping heavily. Apply USE at the layer where the symptom lives — the container and its node if one pod is slow, the node if co-located pods are slow, or shared capacity and upstream hops if an entire pool is slow.

| Pattern | When to Use It | Why It Works |
|---|---|---|
| Resource-by-resource first pass | Any unclear latency or timeout report | Prevents guessing and rules out healthy subsystems quickly |
| Saturation before scaling | Utilization looks high or moderate while latency spikes | Queues (`r`, `si`/`so`, `aqu-sz`, retransmits) explain latency better than busyness alone |
| Delta sampling | Checking cumulative counters (`ip -s link`, `nstat`) | Separates historical counters from active growth during the incident |
| Recording non-findings | Handing off an incident to another team | Proves which resources were checked and found clean |

| Anti-Pattern | What Goes Wrong | Better Alternative |
|---|---|---|
| Treating high utilization as failure | Healthy batch or busy services get restarted or over-provisioned | Check saturation and errors before changing capacity |
| Reading row 1 of `vmstat` or `iostat` | Since-boot averages hide live spikes or create false alarms | Use `vmstat 1 3` (skip row 1) and `iostat -xz -y 1 2` |
| Panicking over low `free` memory | Page cache looks like "missing" RAM | Read `available` (`MemAvailable`), `si`/`so`, and OOM logs |
| Ignoring `st` (steal time) on VMs | Teams raise pod CPU limits for a hypervisor contention problem | Check `st` in `top`/`mpstat` and escalate host contention |
| Hardcoding `eth0` in runbooks | Commands fail on Ubuntu hosts with `ens3` or `enp0s3` | Detect the active interface from `ip route show default` |
| Equating `DiskPressure` with `iostat %util` | Teams tune I/O when a full filesystem (`df -h`) is evicting pods | Check `df -h` and `df -i` for `DiskPressure`; check `iostat` for I/O wait |

## Decision Framework

Lesson advice. Start with the symptom that matches the alert, collect the confirming USE evidence, and then verify the same counters after any change so you prove the queue actually shrank.

| Symptom | First USE Check | Evidence That Confirms It | Better Next Move |
|---|---|---|---|
| High latency with load > `nproc` | CPU saturation vs blocked tasks | Live `vmstat r > nproc` and low `id` | Inspect runnable processes or cgroup CPU throttling (`cpu.stat`) |
| High latency with high load and high `id` | Disk or memory saturation | Live `vmstat b > 0`, high `wa`, high `aqu-sz`/`w_await`, or nonzero `si`/`so` | Inspect storage queue or memory reclaim before adding CPU |
| Node reports `MemoryPressure` | Memory utilization and saturation | Low `available`, active `si`/`so`, OOM or eviction events | Inspect top resident memory (RSS) workloads, right-size requests/limits, drain pressured node |
| Node reports `DiskPressure` | Filesystem capacity | High usage in `df -h` or `df -i` on `nodefs`, `imagefs`, or `containerfs` | Clean up logs/images or expand volume (not an I/O queue fix) |
| Intermittent timeouts or resets | Network errors and saturation | Rising `dropped`/`missed` in `ip -s link`, rising `TcpRetransSegs` in `nstat` | Inspect local interface, socket queues, and upstream hops |
| Full USE pass is clean | Application or dependency layer | Low queues, healthy available RAM, zero growing errors | Move to application logs, traces, lock profiling, or DB query plans |

## Did You Know?

- **The USE Method dates to 2012–2013** — Brendan Gregg published the [USE Method](https://www.brendangregg.com/usemethod.html) and the [Linux Performance Checklist](https://www.brendangregg.com/USEmethod/use-linux.html) to turn ad-hoc server debugging into a repeatable first pass.
- **Linux load average includes uninterruptible sleep (`D`)** — Per [`proc_loadavg(5)`](https://man7.org/linux/man-pages/man5/proc_loadavg.5.html), tasks blocked on disk I/O count toward load average, so high load with high idle CPU often means storage pressure, not CPU shortage.
- **Modern `free` defines `used` from `available`** — In `procps-ng 4.0` on Ubuntu 24.04 and 26.04, [`free(1)`](https://manpages.ubuntu.com/manpages/resolute/en/man1/free.1.html) computes `used = total - available`, so reclaimable cache no longer inflates `used`.
- **`iostat` removed `svctm`** — Modern `sysstat` dropped `svctm` and explicitly notes in [`iostat(1)`](https://manpages.ubuntu.com/manpages/resolute/en/man1/iostat.1.html) that `%util` alone does not define saturation for parallel SSDs or RAID arrays.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---|---|---|
| Focusing only on utilization | Utilization graphs are the default on dashboards | Pair utilization with saturation and errors |
| Reading line 1 of `vmstat` or `iostat` | Line 1 prints immediately and looks like live data | Skip line 1 of `vmstat`, and pass `-y` to `iostat` |
| Confusing `free` with `available` memory | The word "free" sounds like total spare memory | Read `available` (`MemAvailable`), `si`/`so`, and `dmesg` OOM lines |
| Ignoring errors during a pass | Error counters live in `dmesg` and `ip -s link`, not CPU graphs | Check kernel errors and interface drops on every pass |
| Assuming `eth0` exists | Older examples hardcode `eth0` | Read the active interface from `ip route show default` or `ip -br link` |
| Misreading `sar -n DEV` units as Mbps | Network speeds are usually quoted in Mbps | Remember `sar -n DEV` prints kibibytes per second (`rxkB/s`, `txkB/s`) and `%ifutil` |
| Treating `kubectl top` as saturation proof | `kubectl top` is fast and familiar | Pair `kubectl top` with node conditions, `cpu.stat`, and Linux queue metrics |

## Quiz

Work through each scenario before opening the answer.

<details>
<summary>Question 1: On an 8-core host, <code>uptime</code> shows load averages <code>14.52, 12.21, 9.18</code>. What does this prove, and what do you run next?</summary>

It proves that an average of roughly 14.5 tasks were either runnable (`R`) or in uninterruptible sleep (`D`) over the last minute, which exceeds the 8 cores. It does **not** yet prove CPU saturation by itself. Run `vmstat 1 3` (skipping row 1) and `mpstat -P ALL 1 2` to check whether runnable tasks (`r`) are above 8 with low idle time (CPU saturation), or whether I/O-blocked tasks (`b`) and `%iowait` (`wa`) are high (disk or swap saturation).

</details>

<details>
<summary>Question 2: Live <code>vmstat 1 3</code> rows show <code>si</code> above 4000 KiB/s, <code>so</code> above 5000 KiB/s, and <code>wa</code> at 55%. Diagnose the primary bottleneck.</summary>

Illustrative memory-saturation transcript (Ubuntu 24.04/26.04 `vmstat` columns):

```text
procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu
 2  1 204800 152432   1024 456789 4500 5200   120  4500 1500 2300 15 25  5 55  0  0
 3  1 209920 148112    900 455000 5100 6000   100  5100 1450 2400 12 30  3 55  0  0
```

This is **memory saturation**. Continuous high `si` and `so` (KiB/s swapped in and out) means the kernel is actively paging memory through storage. That paging drives the high `wa` (iowait) value, making disk look busy as a secondary effect. Inspect top memory consumers (`ps aux --sort=-%mem`), OOM logs (`sudo dmesg`), and pod memory limits before tuning storage.

</details>

<details>
<summary>Question 3: Database writes are slow, and a live <code>iostat -xz -y 1 2</code> row shows <code>w_await</code> at 145.20 ms, <code>aqu-sz</code> at 45.30, and <code>%util</code> at 100.00. Classify this using USE.</summary>

Illustrative disk-saturation transcript (Ubuntu 24.04/26.04 `sysstat 12` columns):

```text
Device            r/s     rkB/s   rrqm/s  %rrqm r_await rareq-sz     w/s     wkB/s   wrqm/s  %wrqm w_await wareq-sz     d/s     dkB/s   drqm/s  %drqm d_await dareq-sz     f/s f_await  aqu-sz  %util
vda             12.00     48.00     0.00   0.00    2.50     4.00  345.00  14500.00    25.00   6.76  145.20    42.03    0.00      0.00     0.00   0.00    0.00     0.00    0.00    0.00   45.30 100.00
```

The storage device is both **highly utilized** (`%util` at `100.00`) and **saturated**. The decisive saturation signals are `aqu-sz` at `45.30` (over 45 requests queued on average) and `w_await` at `145.20` ms (writes waiting and completing slowly). Check `sudo dmesg` for disk errors, then investigate the write source and storage tier.

</details>

<details>
<summary>Question 4: CPU, memory, and disk are clean, but clients see intermittent stalls. Two samples of <code>ip -s link show dev INTERFACE</code> taken 10 seconds apart show <code>RX dropped</code> increasing from 1432 to 1590 while <code>errors</code> stays 0. What USE category is this?</summary>

Illustrative packet-drop transcript (Ubuntu 24.04/26.04 `iproute2 6` columns):

```text
2: ens3: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc pfifo_fast state UP mode DEFAULT group default qlen 1000
    link/ether 52:54:00:12:34:56 brd ff:ff:ff:ff:ff:ff
    RX:  bytes packets errors dropped  missed   mcast
     154321234  150432      0    1590       0       0
    TX:  bytes packets errors dropped carrier collsns
     987654321  854321      0       0       0       0
```

This is active **network error/drop evidence**, even though the `errors` column is `0`. Taking two samples proved the drop counter is actively growing during the incident rather than sitting stale since boot. Check `nstat -asz TcpRetransSegs TcpExtListenDrops`, `sar -n EDEV 1 2`, and `ss -s` next to see how those drops affect TCP retransmits and socket queues.

</details>

<details>
<summary>Question 5: Your full USE checklist finds normal CPU load, plenty of available memory, zero swap activity, low disk queue depth, and zero growing network errors. The API still takes 5 seconds per request. What is your conclusion?</summary>

Host-level Linux resources are not the bottleneck. A clean USE pass narrows the boundary to application code, lock contention, slow database queries, DNS lookups, or an external service. Move to application logs, distributed traces, or profiling instead of tuning kernel parameters or resizing nodes.

</details>

<details>
<summary>Question 6: A Kubernetes pod is slow, <code>k top pod</code> shows moderate CPU, and host load is low, yet the container's <code>cpu.stat</code> shows rapidly rising <code>nr_throttled</code> and <code>throttled_usec</code>. How do you classify this?</summary>

This is **CPU saturation at the container cgroup layer**, not host CPU saturation. The node still has spare CPU, but the container is hitting its configured `limits.cpu` quota (`cpu.max`) and waiting for the next quota period. Inspect the workload's CPU limit and concurrency pattern rather than adding cluster nodes.

</details>

<details>
<summary>Question 7: Why did <code>ip -s link show | grep -E "^[0-9]:|errors"</code> fail as a network error check in an automated USE script?</summary>

Because `ip -s link` prints the column names (`RX: bytes packets errors dropped missed mcast`) on one line and the numeric counters on the **next** line. That `grep` matched only the header line and threw away the numbers. Printing the following line too (for example with `awk '/^[0-9]+:/{print; next} /RX:|TX:/{print; getline; print}'`) preserves the real counters.

</details>

## Hands-On Exercise

Practice a complete USE pass on a disposable Ubuntu 24.04 or Ubuntu 26.04 VM with `sudo` access. Avoid shared or production systems: Task 1 keeps three CPU cores busy for 8 seconds, and Setup installs `sysstat` and `iftop` system-wide (they remain installed after Clean Up). Aside from those packages, exercise files stay inside a private practice directory under `/tmp` created with `mktemp -d` (plus a temporary disk-backed probe directory under `/var/tmp` during Task 3 if `/tmp` is `tmpfs`), start short-lived practice workers that clean up after themselves, and leave your existing files untouched.

All tasks below are host-only and need no Kubernetes cluster. If you have a cluster, use the optional fork in **Kubernetes Connection** above. Open one fresh Bash terminal for this exercise and keep it open through **Clean Up**.

### Setup

First, make sure `sudo` works and install `sysstat` (which provides `iostat`, `mpstat`, and `sar`) and `iftop` if they are not already present. Both packages remain installed on the host after Clean Up:

```bash
sudo -v && sudo apt-get update && sudo apt-get install -y sysstat iftop
```

Next, define `use_guard` and `use_setup`, then run `use_setup`. Notice what `use_setup` checks **before** creating any folder or setting any variable:

- It refuses if `USE_LAB` is already set in this terminal and clears `USE_READY` so further task writes stay blocked while leaving the prior directory intact for inspection or **Clean Up**. (Recovery: run **Clean Up** first, or open a new terminal.)
- It checks the required diagnostic commands — including `iostat`, `mpstat`, `sar` (`sysstat`), `iftop`, `swapon`, and `stdbuf` — before touching `/tmp`. (Recovery: run the `apt-get install` command above, then run `use_setup` again.)
- It checks and refreshes `sudo` credentials with `sudo -v` before creating any folder. (Recovery: run `sudo -v`, then run `use_setup` again.)
- It creates a private practice directory `/tmp/use-lab.XXXXXXXX`, writes a Cleanup marker (`.kubedojo-use51`), detects and verifies your active network interface (`USE_IFACE`), and writes a ready marker (`.ready`) plus `USE_READY=1` only after that final check passes. If initialization fails or receives `INT`/`TERM`, a trap and failure branch remove the partial directory and leave `USE_LAB` and `USE_READY` unset.

```bash
use_guard() {
  if [[ ${USE_READY:-0} != 1 || ${USE_LAB:-} != /tmp/use-lab.???????? || ! -d "$USE_LAB" || -L "$USE_LAB" || ! -f "$USE_LAB/.kubedojo-use51" || ! -f "$USE_LAB/.ready" ]]; then
    echo "STOP: run Setup in this terminal before running exercise commands." >&2
    return 1
  fi
}

use_setup() {
  local cmd missing=() dir iface
  unset USE_READY
  if [[ -n ${USE_LAB:-} ]]; then
    echo "STOP: USE_LAB is already set ($USE_LAB). Run Clean Up first or open a new terminal." >&2
    return 1
  fi
  for cmd in top free vmstat ps uptime nproc swapon iostat mpstat sar iftop ip ss nstat df lsblk findmnt dmesg sudo stdbuf; do
    if ! command -v "$cmd" >/dev/null 2>&1; then
      missing+=("$cmd")
    fi
  done
  if (( ${#missing[@]} > 0 )); then
    echo "STOP: missing required commands: ${missing[*]}" >&2
    echo "Recovery: sudo apt-get update && sudo apt-get install -y sysstat iftop iproute2 procps util-linux && use_setup" >&2
    return 1
  fi
  if ! sudo -v; then
    echo "STOP: sudo access is required for dmesg and iftop. Recovery: authenticate with sudo -v, then run use_setup." >&2
    return 1
  fi
  iface=$(ip route show default 2>/dev/null | awk 'NR==1 {for (i=1; i<=NF; i++) if ($i=="dev") {print $(i+1); exit}}')
  if [[ -z $iface ]]; then
    iface=$(ip -o link show up | awk -F': ' '$2 != "lo" {sub(/@.*/, "", $2); print $2; exit}')
  fi
  if [[ -z $iface ]]; then
    iface="lo"
  fi
  dir=$(mktemp -d /tmp/use-lab.XXXXXXXX) || return 1
  trap '[[ ${dir:-} == /tmp/use-lab.???????? && -d "$dir" && ! -L "$dir" ]] && rm -rf -- "${dir:?}"; trap - INT TERM' INT TERM
  if ! (
    [[ ${dir:-} == /tmp/use-lab.???????? && -d "$dir" && ! -L "$dir" ]] && printf 'linux-5.1-use-method\n' > "${dir:?run use_setup}/.kubedojo-use51" &&
    ip link show dev "$iface" >/dev/null &&
    [[ ${dir:-} == /tmp/use-lab.???????? && -d "$dir" && ! -L "$dir" ]] && printf 'ready\n' > "${dir:?run use_setup}/.ready"
  ); then
    trap - INT TERM
    [[ ${dir:-} == /tmp/use-lab.???????? && -d "$dir" && ! -L "$dir" ]] && rm -rf -- "${dir:?run use_setup}"
    echo "STOP: failed to initialize practice directory. Recovery: check /tmp space, network interface, and permissions, then run use_setup." >&2
    return 1
  fi
  trap - INT TERM
  USE_LAB="$dir"
  USE_IFACE="$iface"
  USE_READY=1
  printf 'Lab directory: %s\nDetected interface: %s\n' "$USE_LAB" "$USE_IFACE"
}

use_setup
```

**Check:** confirm the practice directory, ready marker, and detected interface are ready:

```bash
use_guard && [[ -n ${USE_IFACE:-} ]] && ip link show dev "$USE_IFACE" >/dev/null && printf 'Setup ready: dir=%s iface=%s\n' "$USE_LAB" "$USE_IFACE"
```

### Task 1: Measure CPU Utilization, Saturation, and Errors Under Controlled Load

**Goal:** Run this only on a disposable VM or idle machine you control — avoid shared or production systems. Start three short-lived CPU practice workers (each exits on its own after 8 seconds so they stay active through `top`, `mpstat`, and `vmstat`), wait until all three processes exist in `/proc` before sampling (do not use a blind sleep), capture live `top`, `mpstat`, `uptime`, `/proc/loadavg`, `nproc`, `vmstat`, and `sudo dmesg` evidence into `$USE_LAB/cpu-report.txt`, confirm all three workers finished with zero remaining exercise jobs, and record your findings.

<details>
<summary>Hint</summary>

Run the load inside a dedicated `bash -euo pipefail <<'CPU'` subshell with an `EXIT` trap that waits for all children and prints `jobs -lr` and `jobs -ls`. Wait until `/proc/$pid` exists for all three PIDs before running `top -b -n 2 -d 1 -p ...`. Remember to check `r` and `b` in the live rows of `vmstat 1 3`, not row 1.

</details>

<details>
<summary>Solution</summary>

```bash
use_guard && (
  set -euo pipefail
  export LC_ALL=C
  use_guard && rm -f -- "${USE_LAB:?run Setup first}/cpu-report.txt" "${USE_LAB:?run Setup first}/cpu-report.tmp" || false
  trap 'use_guard && rm -f -- "${USE_LAB:?run Setup first}/cpu-report.tmp" || true' EXIT
  bash -euo pipefail <<'CPU' | tee "${USE_LAB:?run Setup first}/cpu-report.tmp"
export LC_ALL=C
cleanup() {
    trap '' INT TERM HUP
    wait
    echo "Remaining exercise jobs:"
    jobs -lr
    jobs -ls
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
trap 'exit 129' HUP

pids=()
for i in 1 2 3; do
    bash -c 'while (( SECONDS < 8 )); do :; done' &
    pids+=("$!")
    printf 'Worker %s PID %s\n' "$i" "$!"
done

# Wait until all three workers exist in /proc (readiness check, not a fixed sleep)
for pid in "${pids[@]}"; do
    for _ in $(seq 50); do
        [[ -d "/proc/$pid" ]] && break
        sleep 0.05
    done
    [[ -d "/proc/$pid" ]] || { echo "Worker $pid did not start" >&2; exit 1; }
done

echo "--- top (2 samples) ---"
top -b -n 2 -d 1 -p "${pids[0]},${pids[1]},${pids[2]}"

mapfile -t active < <(jobs -rp)
if (( ${#active[@]} != 3 )); then
    echo "Incomplete CPU sample: expected 3 active workers, saw ${#active[@]}" >&2
    exit 1
fi

echo "--- mpstat ---"
mpstat -P ALL 1 2
echo "--- loadavg & nproc ---"
uptime
cat /proc/loadavg
nproc
echo "--- vmstat ---"
vmstat 1 3

for pid in "${pids[@]}"; do
    wait "$pid"
    printf 'Finished PID %s\n' "$pid"
done

echo "--- CPU errors ---"
if kernel_log=$(sudo dmesg 2>/dev/null); then
    matches=$(grep -iE "mce|machine check|thermal.*throttl|temperature above threshold|cpu.*error" <<< "$kernel_log" | tail -n 10 || true)
    if [[ -n $matches ]]; then
        printf '%s\n' "$matches"
    else
        echo "No CPU hardware errors matched"
    fi
else
    echo "Kernel log unavailable" >&2
    exit 1
fi
CPU
  use_guard && mv -f -- "${USE_LAB:?run Setup first}/cpu-report.tmp" "${USE_LAB:?run Setup first}/cpu-report.txt" || false
)
```

</details>

**Check:** inspect `$USE_LAB/cpu-report.txt` for the three started and finished worker PIDs, `mpstat` `%idle`/`%steal`, the three `vmstat` data rows (one since-boot row plus two live rows), the CPU error verdict, and an empty `Remaining exercise jobs:` section:

```bash
use_guard && grep -E '^(Worker [123] PID|Finished PID)|%idle' "${USE_LAB:?run Setup first}/cpu-report.txt"
use_guard && grep -A 5 '^--- vmstat ---$' "${USE_LAB:?run Setup first}/cpu-report.txt"
use_guard && sed -n '/^--- CPU errors ---$/,$p' "${USE_LAB:?run Setup first}/cpu-report.txt"
```

Expected output (excerpt from the hosted Ubuntu 24.04 run; PIDs and numbers vary by host):

```text
Worker 1 PID 30411
Worker 2 PID 30412
Worker 3 PID 30413
03:51:42     CPU    %usr   %nice    %sys %iowait    %irq   %soft  %steal  %guest  %gnice   %idle
03:51:43     CPU    %usr   %nice    %sys %iowait    %irq   %soft  %steal  %guest  %gnice   %idle
Average:     CPU    %usr   %nice    %sys %iowait    %irq   %soft  %steal  %guest  %gnice   %idle
Finished PID 30411
Finished PID 30412
Finished PID 30413
--- vmstat ---
procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu
 3  0      0 13818920  53956 1534696    0    0 11038 32558 2873   13 14  7 62 17  0  0
 3  0      0 13831328  53956 1534788    0    0     0     0 3201 1512 75  0 25  0  0  0
 3  0      0 13846268  53956 1534788    0    0     0     0 3190 1466 75  0 25  0  0  0
--- CPU errors ---
No CPU hardware errors matched
Remaining exercise jobs:
```

A wrong result fails to find `cpu-report.txt`, has fewer than three matching `Worker`/`Finished PID` pairs, omits `%idle`/`%steal`, shows fewer than three numeric `vmstat` rows (for example `vmstat 1 2` prints only one live row after the since-boot row), leaves `--- CPU errors ---` blank, or lists leftover jobs under `Remaining exercise jobs:`.

### Task 2: Separate Free Memory from Available Memory and Check Swap Saturation

**Goal:** Collect memory utilization (`free -h`, a labeled `/proc/meminfo` snapshot saved to `$USE_LAB/meminfo.snap`, top 5 processes by `%mem`), live swap activity (`vmstat 1 3`, `swapon --show`), and OOM error history (`sudo dmesg`). Write a structured summary to `$USE_LAB/mem-report.txt` containing `mem_total_kib=`, `mem_free_kib=`, `mem_avail_kib=`, `swap_si_kib_s=`, `swap_so_kib_s=`, and `oom_status=`.

<details>
<summary>Hint</summary>

Save the `MemTotal`, `MemFree`, `MemAvailable`, `Buffers`, and `Cached` lines from one `/proc/meminfo` read into `$USE_LAB/meminfo.snap`, then extract `mem_total_kib`, `mem_free_kib`, and `mem_avail_kib` from that snapshot so all three come from the same instant. Take `si` (field 7) and `so` (field 8) from the **last** line of `vmstat 1 3` so you skip the since-boot average on line 1.

</details>

<details>
<summary>Solution</summary>

```bash
use_guard && (
  set -euo pipefail
  export LC_ALL=C
  use_guard && rm -f -- "${USE_LAB:?run Setup first}/mem-report.txt" "${USE_LAB:?run Setup first}/meminfo.snap" || false
  free -h
  use_guard && grep -E "^(MemTotal|MemFree|MemAvailable|Buffers|Cached):" /proc/meminfo > "${USE_LAB:?run Setup first}/meminfo.snap" || false
  cat "${USE_LAB:?run Setup first}/meminfo.snap"
  vm_out=$(vmstat 1 3)
  printf '%s\n' "$vm_out"
  swapon --show
  ps aux --sort=-%mem | awk 'NR<=6'

  mem_total=$(awk '/^MemTotal:/ {print $2}' "${USE_LAB:?run Setup first}/meminfo.snap")
  mem_free=$(awk '/^MemFree:/ {print $2}' "${USE_LAB:?run Setup first}/meminfo.snap")
  mem_avail=$(awk '/^MemAvailable:/ {print $2}' "${USE_LAB:?run Setup first}/meminfo.snap")
  read -r si so < <(awk 'END {print $7, $8}' <<< "$vm_out")
  if kernel_log=$(sudo dmesg 2>/dev/null); then
    if grep -qiE "out of memory|oom-killer|killed process" <<< "$kernel_log"; then
      oom_status="events_found"
    else
      oom_status="none"
    fi
  else
    echo "Kernel log unavailable" >&2
    exit 1
  fi

  cat > "${USE_LAB:?run Setup first}/mem-report.txt" <<EOF
mem_total_kib=$mem_total
mem_free_kib=$mem_free
mem_avail_kib=$mem_avail
swap_si_kib_s=$si
swap_so_kib_s=$so
oom_status=$oom_status
EOF
  cat "${USE_LAB:?run Setup first}/mem-report.txt"
)
```

</details>

**Check:** compare `$USE_LAB/meminfo.snap` directly against `$USE_LAB/mem-report.txt`:

```bash
use_guard && cat "${USE_LAB:?run Setup first}/meminfo.snap"
use_guard && cat "${USE_LAB:?run Setup first}/mem-report.txt"
```

Expected output (from the hosted Ubuntu 24.04 run; KiB counts match between the two files, and `mem_avail_kib` may be `0` under severe memory pressure):

```text
MemTotal:       16078396 kB
MemFree:        13868684 kB
MemAvailable:   15118376 kB
Buffers:           53956 kB
Cached:          1475892 kB
mem_total_kib=16078396
mem_free_kib=13868684
mem_avail_kib=15118376
swap_si_kib_s=0
swap_so_kib_s=0
oom_status=none
```

A wrong result fails to open `meminfo.snap` or `mem-report.txt` (including after a failed re-run), swaps `mem_free_kib` and `mem_avail_kib` relative to `meminfo.snap`, disagrees with `MemTotal`, or leaves `swap_si_kib_s`, `swap_so_kib_s`, or `oom_status` (`none` or `events_found`) blank or invalid.

### Task 3: Measure Disk I/O Under Practice Writes and Separate It from Capacity

**Goal:** Write a bounded 32 MiB practice file (`io-probe.bin`) with `conv=excl,fdatasync` while sampling live extended disk metrics (`iostat -x -y 1 3`), remove the probe file afterward, then record `iostat`, `df -h`, `df -i`, `findmnt /`, `lsblk`, and kernel disk error output in `$USE_LAB/disk-report.txt`. On Ubuntu 26.04 LTS, `/tmp` is mounted on `tmpfs` (RAM) by default, so writes inside `/tmp` do not hit a block device; when `findmnt -no FSTYPE -T "$USE_LAB"` is `tmpfs`, place the temporary probe in a private guarded directory under `/var/tmp` (`/var/tmp/use-lab-io.XXXXXXXX`) and stop with an error if `/var/tmp` is also `tmpfs`.

<details>
<summary>Hint</summary>

Inside a subshell with `export LC_ALL=C`, define a cleanup trap on `EXIT`, `INT`, `TERM`, and `HUP` that checks the guarded probe path before deleting `io-probe.bin` (and any temporary `/var/tmp/use-lab-io.????????` directory). Start `stdbuf -oL iostat -x -y 1 3` and wait until its first `Device` table appears in `$USE_LAB/iostat.out` so you know `iostat` has read its baseline before running `dd` with `conv=excl,fdatasync`. Omit `-z` so block devices still appear if no other disk is busy.

</details>

<details>
<summary>Solution</summary>

```bash
use_guard && (
  set -euo pipefail
  export LC_ALL=C
  use_guard && rm -f -- "${USE_LAB:?run Setup first}/disk-report.txt" "${USE_LAB:?run Setup first}/disk-report.tmp" "${USE_LAB:?run Setup first}/iostat.out" || false
  lab_fs=$(findmnt -no FSTYPE -T "${USE_LAB:?run Setup first}")
  if [[ $lab_fs == tmpfs ]]; then
    if [[ $(findmnt -no FSTYPE -T /var/tmp) == tmpfs ]]; then
      echo "STOP: both $USE_LAB and /var/tmp are on tmpfs; need a disk-backed directory to measure block writes." >&2
      exit 1
    fi
    probe_dir=$(mktemp -d /var/tmp/use-lab-io.XXXXXXXX)
    [[ ${probe_dir:-} == /var/tmp/use-lab-io.???????? && -d "$probe_dir" && ! -L "$probe_dir" ]] && printf 'linux-5.1-use-method\n' > "${probe_dir:?run Task 3 as a whole}/.kubedojo-use51" || false
  else
    probe_dir="$USE_LAB"
  fi
  probe="$probe_dir/io-probe.bin"
  probe_fs=$(findmnt -no TARGET,FSTYPE -T "$probe_dir")
  cleanup_probe() {
    trap '' INT TERM HUP
    [[ -n ${io_pid:-} ]] && kill "$io_pid" 2>/dev/null || true
    wait 2>/dev/null || true
    [[ ${probe:-} == /tmp/use-lab.????????/io-probe.bin || ${probe:-} == /var/tmp/use-lab-io.????????/io-probe.bin ]] && [[ -f "${probe%/*}/.kubedojo-use51" && ! -L "${probe%/*}" ]] && rm -f -- "${probe:?}" || true
    [[ ${probe_dir:-} == /var/tmp/use-lab-io.???????? && -d "$probe_dir" && ! -L "$probe_dir" && -f "$probe_dir/.kubedojo-use51" ]] && rm -rf -- "${probe_dir:?}" || true
    use_guard && rm -f -- "${USE_LAB:?run Setup first}/disk-report.tmp" || true
  }
  trap cleanup_probe EXIT
  trap 'exit 130' INT
  trap 'exit 143' TERM
  trap 'exit 129' HUP

  stdbuf -oL iostat -x -y 1 3 > "${USE_LAB:?run Setup first}/iostat.out" &
  io_pid=$!
  # Wait until iostat emits its first live Device table (baseline already read) before generating writes
  for _ in $(seq 60); do
    grep -q '^Device' "${USE_LAB:?run Setup first}/iostat.out" 2>/dev/null && break
    sleep 0.05
  done
  grep -q '^Device' "${USE_LAB:?run Setup first}/iostat.out" || { echo "iostat did not emit its first live sample" >&2; exit 1; }
  [[ ${probe:-} == /tmp/use-lab.????????/io-probe.bin || ${probe:-} == /var/tmp/use-lab-io.????????/io-probe.bin ]] && [[ -f "${probe%/*}/.kubedojo-use51" && ! -L "${probe%/*}" ]] && dd if=/dev/zero of="${probe:?run Task 3 as a whole}" bs=1M count=32 conv=excl,fdatasync status=none || false
  wait "$io_pid"
  unset io_pid
  [[ ${probe:-} == /tmp/use-lab.????????/io-probe.bin || ${probe:-} == /var/tmp/use-lab-io.????????/io-probe.bin ]] && [[ -f "${probe%/*}/.kubedojo-use51" && ! -L "${probe%/*}" ]] && rm -f -- "${probe:?run Task 3 as a whole}" || false
  [[ ! -e "$probe" ]]
  if [[ ${probe_dir:-} == /var/tmp/use-lab-io.???????? ]]; then
    [[ ${probe_dir:-} == /var/tmp/use-lab-io.???????? && -d "$probe_dir" && ! -L "$probe_dir" && -f "$probe_dir/.kubedojo-use51" ]] && rm -rf -- "${probe_dir:?run Task 3 as a whole}" || false
    [[ ! -e "$probe_dir" ]]
  fi

  {
    echo "=== Probe location and filesystem ==="
    printf 'Probe path: %s\n' "$probe"
    printf '%s\n' "$probe_fs"
    echo "=== iostat (live) ==="
    cat "${USE_LAB:?run Setup first}/iostat.out"
    echo "=== Filesystem capacity (df -h) ==="
    df -h
    echo "=== Inode capacity (df -i) ==="
    df -i
    echo "=== Root mount (findmnt /) ==="
    findmnt /
    echo "=== Block devices (lsblk) ==="
    lsblk -d -o PATH,TYPE,SIZE
    echo "=== Disk kernel errors ==="
    if kernel_log=$(sudo dmesg 2>/dev/null); then
      matches=$(grep -iE "i/o error|blk_update_request|ext4-fs error|xfs.*error" <<< "$kernel_log" | tail -n 10 || true)
      if [[ -n $matches ]]; then
        printf '%s\n' "$matches"
      else
        echo "No disk errors matched"
      fi
    else
      echo "Kernel log unavailable" >&2
      exit 1
    fi
  } | tee "${USE_LAB:?run Setup first}/disk-report.tmp"
  use_guard && mv -f -- "${USE_LAB:?run Setup first}/disk-report.tmp" "${USE_LAB:?run Setup first}/disk-report.txt" || false
)
```

</details>

**Check:** confirm `io-probe.bin` is gone and inspect the probe filesystem, live `iostat` device rows, capacity headers (`df -h`, `df -i`, `findmnt /`, `lsblk`), and kernel disk error verdict in `$USE_LAB/disk-report.txt`:

```bash
use_guard && test ! -e "${USE_LAB:?run Setup first}/io-probe.bin" && sed -n '/^=== Probe location/,/^=== Filesystem capacity/p' "${USE_LAB:?run Setup first}/disk-report.txt"
use_guard && grep -E '^(Filesystem|TARGET|PATH)|[[:space:]]/$|IUse%' "${USE_LAB:?run Setup first}/disk-report.txt"
use_guard && sed -n '/^=== Disk kernel errors ===$/,$p' "${USE_LAB:?run Setup first}/disk-report.txt"
```

Expected output (excerpt from the hosted Ubuntu 24.04 run; device names and sizes vary by host, and `iostat` shows numeric device rows under `Device ... aqu-sz %util`):

```text
=== Probe location and filesystem ===
Probe path: /tmp/use-lab.LhNrI2JX/io-probe.bin
/      ext4
=== iostat (live) ===
...
Device            r/s     rkB/s   rrqm/s  %rrqm r_await rareq-sz     w/s     wkB/s   wrqm/s  %wrqm w_await wareq-sz     d/s     dkB/s   drqm/s  %drqm d_await dareq-sz     f/s f_await  aqu-sz  %util
dm-0            18.00     72.00     0.00   0.00    0.78     4.00 8272.00  33088.00     0.00   0.00    0.13     4.00    0.00      0.00     0.00   0.00    0.00     0.00    0.00    0.00    1.06   0.60
nvme1n1          0.00      0.00     0.00   0.00    0.00     0.00  261.00  33092.00  8012.00  96.85    0.63   126.79    0.00      0.00     0.00   0.00    0.00     0.00    0.00    0.00    0.16   0.50
...
Filesystem            Size  Used Avail Use% Mounted on
/dev/mapper/cow-root  145G   57G   89G  39% /
Filesystem             Inodes   IUsed    IFree IUse% Mounted on
/dev/mapper/cow-root 19529728 1122834 18406894    6% /
TARGET SOURCE               FSTYPE OPTIONS
PATH         TYPE   SIZE
=== Disk kernel errors ===
No disk errors matched
```

A wrong result leaves `io-probe.bin` behind, records a `tmpfs` probe filesystem, prints an `iostat` header with no numeric device rows, omits `/` or `IUse%` or `TARGET`/`FSTYPE`/`PATH`, or prints nothing beneath `=== Disk kernel errors ===`.

### Task 4: Inspect Network Utilization, Queues, Retransmits, and Interface Counters

**Goal:** Use your dynamically detected interface `$USE_IFACE` (do not hardcode `eth0`) to collect live throughput (`sar -n DEV 1 2`, `sudo iftop -t -s 2 -nN -i "$USE_IFACE"`), socket and TCP retransmit metrics (`ss -s`, `ss -tan`, `nstat -asz TcpRetransSegs TcpExtListenDrops TcpExtListenOverflows`), and interface error counters (`ip -s link show dev "$USE_IFACE"` and `sar -n EDEV 1 2`), plus kernel network error messages (`sudo dmesg`), saving all evidence to `$USE_LAB/net-report.txt`.

<details>
<summary>Hint</summary>

`sar -n DEV 1 2` prints `rxkB/s`, `txkB/s`, and `%ifutil` (kibibytes per second, not Mbps). `ip -s link show dev "$USE_IFACE"` prints `RX:` and `TX:` headers with their numeric counter rows directly below them. Pass `-s` to `nstat -asz` so cumulative counters do not overwrite the delta history file.

</details>

<details>
<summary>Solution</summary>

```bash
use_guard && (
  set -euo pipefail
  export LC_ALL=C
  use_guard && rm -f -- "${USE_LAB:?run Setup first}/net-report.txt" "${USE_LAB:?run Setup first}/net-report.tmp" || false
  trap 'use_guard && rm -f -- "${USE_LAB:?run Setup first}/net-report.tmp" || true' EXIT
  {
    echo "=== Detected interface ==="
    printf 'IFACE=%s\n' "$USE_IFACE"
    echo "=== Bandwidth utilization (sar -n DEV) ==="
    sar -n DEV 1 2
    echo "=== Live host pairs (iftop) ==="
    sudo iftop -t -s 2 -nN -i "$USE_IFACE"
    echo "=== Socket summary (ss -s) ==="
    ss -s
    echo "=== TCP socket states (ss -tan) ==="
    ss -tan | awk 'NR>1 {print $1}' | sort | uniq -c | sort -rn
    echo "=== TCP retransmits & listen drops (nstat -asz) ==="
    nstat -asz TcpRetransSegs TcpExtListenDrops TcpExtListenOverflows
    echo "=== Interface error rates (sar -n EDEV) ==="
    sar -n EDEV 1 2
    echo "=== Interface counters (ip -s link) ==="
    ip -s link show dev "$USE_IFACE"
    echo "=== Network kernel errors ==="
    if kernel_log=$(sudo dmesg 2>/dev/null); then
      matches=$(grep -iE "link is down|carrier|tx unit hang|rx.*drop|netdev watchdog" <<< "$kernel_log" | tail -n 10 || true)
      if [[ -n $matches ]]; then
        printf '%s\n' "$matches"
      else
        echo "No network errors matched"
      fi
    else
      echo "Kernel log unavailable" >&2
      exit 1
    fi
  } | tee "${USE_LAB:?run Setup first}/net-report.tmp"
  use_guard && mv -f -- "${USE_LAB:?run Setup first}/net-report.tmp" "${USE_LAB:?run Setup first}/net-report.txt" || false
)
```

</details>

**Check:** inspect `$USE_LAB/net-report.txt` for `$USE_IFACE`, `sar` (`rxkB/s`, `txkB/s`, `%ifutil`, `rxerr/s`), `iftop` summary, `ss -s`, `nstat` `TcpRetransSegs`, numeric `RX:`/`TX:` counter rows, and the network kernel error verdict:

```bash
use_guard && grep -E '^(IFACE=|Total send and receive rate:|TCP:|TcpRetransSegs)|rxkB/s|rxerr/s' "${USE_LAB:?run Setup first}/net-report.txt"
use_guard && sed -n '/^=== Interface counters (ip -s link) ===$/,$p' "${USE_LAB:?run Setup first}/net-report.txt"
```

Expected output (from the hosted Ubuntu 24.04 run; interface name and counters vary by host):

```text
IFACE=enp39s0
03:52:00        IFACE   rxpck/s   txpck/s    rxkB/s    txkB/s   rxcmp/s   txcmp/s  rxmcst/s   %ifutil
03:52:01        IFACE   rxpck/s   txpck/s    rxkB/s    txkB/s   rxcmp/s   txcmp/s  rxmcst/s   %ifutil
Average:        IFACE   rxpck/s   txpck/s    rxkB/s    txkB/s   rxcmp/s   txcmp/s  rxmcst/s   %ifutil
Total send and receive rate:                             0b         0b         0b
TCP:   15 (estab 8, closed 3, orphaned 0, timewait 3)
TcpRetransSegs                  0                  0.0
03:52:08        IFACE   rxerr/s   txerr/s    coll/s  rxdrop/s  txdrop/s  txcarr/s  rxfram/s  rxfifo/s  txfifo/s
03:52:09        IFACE   rxerr/s   txerr/s    coll/s  rxdrop/s  txdrop/s  txcarr/s  rxfram/s  rxfifo/s  txfifo/s
Average:        IFACE   rxerr/s   txerr/s    coll/s  rxdrop/s  txdrop/s  txcarr/s  rxfram/s  rxfifo/s  txfifo/s
=== Interface counters (ip -s link) ===
2: enp39s0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 9001 qdisc mq state UP mode DEFAULT group default qlen 1000
    ...
    RX:  bytes packets errors dropped  missed   mcast
     125182784   87444      0       0       0       0
    TX:  bytes packets errors dropped carrier collsns
       1279278    7196      0       0       0       0
=== Network kernel errors ===
No network errors matched
```

A wrong result prints a hardcoded or mismatched interface on `IFACE=`, drops `rxkB/s`/`txkB/s`/`%ifutil` or `TcpRetransSegs`, shows `RX:`/`TX:` headers without the numeric rows directly beneath them, or leaves `=== Network kernel errors ===` blank.

### Task 5: Build and Verify Your Repeatable USE Checklist Script

**Goal:** Write an executable script at `$USE_LAB/use-check.sh` that:

1. Checks that its required commands (`mpstat`, `uptime`, `free`, `vmstat`, `iostat`, `df`, `sar`, `nstat`, `ip`, `sudo`, `dmesg`) exist and exits non-zero with `Missing required command:` before printing any section if any is missing.
2. Prints labeled **CPU**, **Memory**, **Disk**, **Network**, and **Recent Errors** sections covering utilization, saturation, and errors using live samples (skipping since-boot averages) and `nstat -asz` (preserving delta history).
3. Detects your active default-route interface dynamically (`Default interface: ...`) and prints **both** the `RX:`/`TX:` headers **and** the numeric counter rows underneath them for every interface (fixing the header-only `grep` mistake).
4. Runs cleanly and writes its output to `$USE_LAB/use-check.out`.

<details>
<summary>Hint</summary>

Set `export LC_ALL=C` at the top so column headers and decimal separators stay consistent. For `sar -n DEV 1 1`, filter with `awk '/^Average:/'` to print one clean header and interface rows. For `ip -s link show`, use `awk '/^[0-9]+:/{print; next} /RX:|TX:/{print; getline; print}'` so each counter row stays attached to its header.

</details>

<details>
<summary>Solution</summary>

```bash
use_guard && cat > "${USE_LAB:?run Setup first}/use-check.sh" <<'SCRIPT'
#!/usr/bin/env bash
set -euo pipefail
export LC_ALL=C

for cmd in mpstat uptime free vmstat iostat df sar nstat ip sudo dmesg; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    printf 'Missing required command: %s\n' "$cmd" >&2
    exit 1
  fi
done

echo "=== CPU ==="
echo "Utilization (live 1s):"
mpstat 1 1 | awk '/^Average:/ || /%idle/'
echo "Saturation (load & live run queue):"
uptime
vmstat 1 2 | awk 'END {printf "r=%s b=%s wa=%s%% st=%s%%\n", $1, $2, $16, $17}'
echo ""

echo "=== Memory ==="
echo "Utilization:"
free -h
echo "Saturation (live swap KiB/s):"
vmstat 1 2 | awk 'END {printf "si=%s KiB/s so=%s KiB/s\n", $7, $8}'
echo ""

echo "=== Disk ==="
echo "Utilization & Saturation (live 1s):"
iostat -x -y 1 1
echo "Filesystem Capacity:"
df -h /
echo ""

echo "=== Network ==="
iface=$(ip route show default 2>/dev/null | awk 'NR==1 {for (i=1; i<=NF; i++) if ($i=="dev") {print $(i+1); exit}}')
if [[ -z $iface ]]; then
  iface=$(ip -o link show up | awk -F': ' '$2 != "lo" {sub(/@.*/, "", $2); print $2; exit}')
fi
if [[ -z $iface ]]; then
  iface="lo"
fi
printf 'Default interface: %s\n' "$iface"
echo "Utilization (live 1s, KiB/s and %ifutil):"
sar -n DEV 1 1 | awk '/^Average:/'
echo "Saturation (TCP retransmits & listen drops):"
nstat -asz TcpRetransSegs TcpExtListenDrops TcpExtListenOverflows
echo "Interface Counters (headers + numeric rows):"
ip -s link show | awk '/^[0-9]+:/{print; next} /RX:|TX:/{print; getline; print}'
echo ""

echo "=== Recent Errors ==="
if kernel_log=$(sudo dmesg 2>/dev/null); then
  matches=$(printf '%s\n' "$kernel_log" | tail -n 50 | grep -iE "error|fail|oom|mce|drop" || true)
  if [[ -n $matches ]]; then
    printf '%s\n' "$matches"
  else
    echo "None in the last 50 kernel messages"
  fi
else
  echo "Kernel log unavailable" >&2
  exit 1
fi
SCRIPT
use_guard && (
  set -euo pipefail
  use_guard && rm -f -- "${USE_LAB:?run Setup first}/use-check.out" "${USE_LAB:?run Setup first}/use-check.out.tmp" || false
  trap 'use_guard && rm -f -- "${USE_LAB:?run Setup first}/use-check.out.tmp" || true' EXIT
  chmod +x "${USE_LAB:?run Setup first}/use-check.sh"
  "${USE_LAB:?run Setup first}/use-check.sh" | tee "${USE_LAB:?run Setup first}/use-check.out.tmp"
  use_guard && mv -f -- "${USE_LAB:?run Setup first}/use-check.out.tmp" "${USE_LAB:?run Setup first}/use-check.out" || false
)
```

</details>

**Check:** check syntax and executable bit on `$USE_LAB/use-check.sh`, display `$USE_LAB/use-check.out`, and run `use-check.sh` with `PATH=/nonexistent` to confirm it fails upfront before printing `=== CPU ===`:

```bash
use_guard && bash -n "${USE_LAB:?run Setup first}/use-check.sh" && test -x "${USE_LAB:?run Setup first}/use-check.sh" && cat "${USE_LAB:?run Setup first}/use-check.out"
use_guard && PATH=/nonexistent "$(command -v bash)" "${USE_LAB:?run Setup first}/use-check.sh"
```

Expected output (excerpt from the hosted Ubuntu 24.04 run; command 1 prints all five USE sections with `Default interface: <your interface>`, numeric `RX:`/`TX:` rows, and matching kernel lines or `None in the last 50 kernel messages`; command 2 exits non-zero with only the missing-tool error):

```text
=== CPU ===
...
r=0 b=0 wa=0% st=0%

=== Memory ===
...
si=0 KiB/s so=0 KiB/s

=== Disk ===
...
=== Network ===
Default interface: enp39s0
...
TcpRetransSegs                  0                  0.0
...
    RX:  bytes packets errors dropped  missed   mcast
     125183502   87456      0       0       0       0
    TX:  bytes packets errors dropped carrier collsns
       1293340    7210      0       0       0       0

=== Recent Errors ===
[   13.129062] faux_driver regulatory: Direct firmware load for regulatory.db failed with error -2
[   13.129067] cfg80211: failed to load regulatory.db
Missing required command: mpstat
```

A wrong result fails `bash -n`, shows an empty or hardcoded `Default interface:` instead of `$USE_IFACE`, drops the numeric rows beneath `RX:`/`TX:`, prints `Kernel log unavailable` under `=== Recent Errors ===`, or prints `=== CPU ===` before `Missing required command:` when `PATH=/nonexistent`.

### Task 6: Classify Four Frozen USE Transcripts

A utilization number, a memory column, a disk wait, and a container limit can each look like the bottleneck and still be the wrong layer. For each card below, name the **failure layer** and the **next action** before opening the reveal.

**Card A: Moderate graphs, severe latency.** Every utilization graph for the last hour sits near the middle of its range. Users still report multi-second delays. You have not checked saturation or error counters yet.

<details>
<summary>Check your prediction</summary>

Failure layer: **saturation** (and **errors** if counters are rising), not the moderate utilization average. Next action: sample run queue (`vmstat 1 3`), disk queue (`iostat -xz -y 1 2`), and drop/retransmit counters (`ip -s link`, `nstat`) over a short window instead of scaling the busiest-looking average.

</details>

**Card B: Almost no free memory.** `free -h` shows `100Mi` free and `8.0Gi` available. Live `vmstat 1 3` rows show `si=0` and `so=0`.

<details>
<summary>Check your prediction</summary>

Failure layer: **no memory saturation shown by this transcript**. `MemAvailable` (`8.0Gi`) shows ample reclaimable headroom despite low `free`, and `si=0`/`so=0` show no swap activity. Next action: do not treat low `free` alone as a bottleneck — continue the USE pass, and if memory still looks implicated (especially on a host with swap disabled), inspect `/proc/pressure/memory` (PSI) or reclaim evidence over the symptom window.

</details>

**Card C: Disk looks busy while swap churns.** `wa` is high and `iostat` shows heavy disk writes. The same live `vmstat` samples show continuous nonzero `si` and `so`.

<details>
<summary>Check your prediction</summary>

Failure layer: **memory saturation** spilling into storage traffic, not a standalone disk bottleneck. Next action: record swap activity beside disk queue depth and inspect memory consumers and limits before retuning storage.

</details>

**Card D: One container, two memory stories.** A container is near its `limits.memory` cap. The node still reports plenty of `available` memory. No OOM line is in `dmesg` yet.

<details>
<summary>Check your prediction</summary>

Failure layer: the **container cgroup limit**, not node memory. Next action: name the container layer in your incident note and inspect the pod's memory limit and allocation pattern rather than adding node RAM.

</details>

### Clean Up

This block removes only this terminal's marked practice directory under `/tmp/use-lab.????????` and clears `USE_LAB`, `USE_IFACE`, and `USE_READY`. Copied alone into a new terminal, it touches nothing. Installed packages (`sysstat`, `iftop`) remain installed on the system.

```bash
if [[ ${USE_LAB:-} == /tmp/use-lab.???????? && -d "$USE_LAB" && ! -L "$USE_LAB" && -f "$USE_LAB/.kubedojo-use51" ]]; then
  [[ ${USE_LAB:-} == /tmp/use-lab.???????? && -d "$USE_LAB" && ! -L "$USE_LAB" && -f "$USE_LAB/.kubedojo-use51" ]] && rm -rf -- "${USE_LAB:?run Setup first}" && [[ ! -e "$USE_LAB" ]] && unset USE_LAB USE_IFACE USE_READY && echo "Clean up complete."
else
  echo "Nothing to clean up in this terminal (USE_LAB is unset or already removed)."
fi
```

### Success Criteria

You can complete every criterion in Bash on an Ubuntu 24.04 or 26.04 host without a Kubernetes cluster.

- [ ] Checked all required tools (`sysstat` and `iftop` included) and initialized a guarded practice directory under `/tmp`
- [ ] Measured CPU utilization, saturation, and kernel errors under 3 bounded practice workers and confirmed zero remaining exercise jobs
- [ ] Separated `MemFree` from `MemAvailable` against one `/proc/meminfo` snapshot and verified live swap rates (`si`/`so`) and OOM history
- [ ] Measured live disk utilization and queue depth (`iostat -x -y`), removed the temporary probe file, and separated I/O from filesystem capacity (`df -h`, `df -i`)
- [ ] Inspected network utilization (`sar -n DEV`, `iftop`), retransmits (`nstat`), socket states (`ss`), and numeric `RX`/`TX` counter rows (`ip -s link`) using a dynamically detected interface
- [ ] Built and verified `$USE_LAB/use-check.sh`, including numeric interface counter rows and missing-tool failure handling
- [ ] Classified all four frozen USE-layer cards by failure layer and next action, and named which resource on your host looked healthiest, which showed the most activity or risk, and your next USE action
- [ ] Ran Clean Up and confirmed the practice directory was removed cleanly

## Next Module

[Module 5.2: CPU & Scheduling](/linux/operations/performance/module-5.2-cpu-scheduling/) dives deeper into run queues, Linux schedulers (CFS and EEVDF), CPU limits, and why Kubernetes CPU policy can create latency even when a node still has spare capacity.

## Sources

- [Brendan Gregg: The USE Method](https://www.brendangregg.com/usemethod.html)
- [Brendan Gregg: Linux Performance Checklist (USE Method)](https://www.brendangregg.com/USEmethod/use-linux.html)
- [Brendan Gregg: Systems Performance, 2nd Edition](https://www.brendangregg.com/systems-performance-2nd-edition-book.html)
- [Kubernetes: Node Status](https://kubernetes.io/docs/concepts/architecture/nodes/#node-status)
- [Kubernetes: Node-pressure Eviction](https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#node-conditions)
- [Kubernetes: Resource Management for Pods and Containers](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/#how-pods-with-resource-limits-are-run)
- [Kubernetes: Resource Metrics Pipeline](https://kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/#metrics-server)
- [Linux Kernel Documentation: Memory Management Concepts](https://docs.kernel.org/admin-guide/mm/concepts.html)
- [Linux Kernel Documentation: Pressure Stall Information (PSI)](https://docs.kernel.org/accounting/psi.html)
- [Linux Kernel Documentation: Control Group v2](https://docs.kernel.org/admin-guide/cgroup-v2.html#cpu-interface-files)
- [Linux Kernel Documentation: `/proc/sys/kernel/` (`dmesg_restrict`)](https://docs.kernel.org/admin-guide/sysctl/kernel.html#dmesg-restrict)
- [GNU Bash Reference Manual](https://www.gnu.org/software/bash/manual/bash.html) — See [Special Parameters](https://www.gnu.org/software/bash/manual/bash.html#Special-Parameters) (`$!`), [Bash Variables](https://www.gnu.org/software/bash/manual/bash.html#Bash-Variables) (`SECONDS`), [Bourne Shell Builtins](https://www.gnu.org/software/bash/manual/bash.html#Bourne-Shell-Builtins) (`trap`), and [Job Control Builtins](https://www.gnu.org/software/bash/manual/bash.html#Job-Control-Builtins) (`wait`, `jobs`).
- [`top(1)` manual page (Ubuntu 26.04)](https://manpages.ubuntu.com/manpages/resolute/en/man1/top.1.html)
- [`mpstat(1)` manual page (Ubuntu 26.04)](https://manpages.ubuntu.com/manpages/resolute/en/man1/mpstat.1.html)
- [`uptime(1)` manual page](https://man7.org/linux/man-pages/man1/uptime.1.html)
- [`proc_loadavg(5)` manual page](https://man7.org/linux/man-pages/man5/proc_loadavg.5.html)
- [`free(1)` manual page (Ubuntu 26.04)](https://manpages.ubuntu.com/manpages/resolute/en/man1/free.1.html)
- [`proc_meminfo(5)` manual page](https://man7.org/linux/man-pages/man5/proc_meminfo.5.html)
- [`vmstat(8)` manual page (Ubuntu 26.04)](https://manpages.ubuntu.com/manpages/resolute/en/man8/vmstat.8.html)
- [`swapon(8)` manual page (Ubuntu 26.04)](https://manpages.ubuntu.com/manpages/resolute/en/man8/swapon.8.html)
- [`iostat(1)` manual page (Ubuntu 26.04)](https://manpages.ubuntu.com/manpages/resolute/en/man1/iostat.1.html)
- [`df(1)` manual page (Ubuntu 26.04)](https://manpages.ubuntu.com/manpages/resolute/en/man1/df.1.html)
- [`findmnt(8)` manual page (Ubuntu 26.04)](https://manpages.ubuntu.com/manpages/resolute/en/man8/findmnt.8.html)
- [`lsblk(8)` manual page (Ubuntu 26.04)](https://manpages.ubuntu.com/manpages/resolute/en/man8/lsblk.8.html)
- [`smartctl(8)` manual page (Ubuntu 26.04)](https://manpages.ubuntu.com/manpages/resolute/en/man8/smartctl.8.html)
- [`sar(1)` manual page (Ubuntu 26.04)](https://manpages.ubuntu.com/manpages/resolute/en/man1/sar.sysstat.1.html)
- [`iftop(8)` manual page (Ubuntu 26.04)](https://manpages.ubuntu.com/manpages/resolute/en/man8/iftop.8.html)
- [`ss(8)` manual page (Ubuntu 26.04)](https://manpages.ubuntu.com/manpages/resolute/en/man8/ss.8.html)
- [`nstat(8)` manual page (Ubuntu 26.04)](https://manpages.ubuntu.com/manpages/resolute/en/man8/nstat.8.html)
- [`ip-link(8)` manual page (Ubuntu 26.04)](https://manpages.ubuntu.com/manpages/resolute/en/man8/ip-link.8.html)
- [`dmesg(1)` manual page (Ubuntu 26.04)](https://manpages.ubuntu.com/manpages/resolute/en/man1/dmesg.1.html)
