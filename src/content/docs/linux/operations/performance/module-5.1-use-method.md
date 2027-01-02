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
> **Time to Complete**: 60–90 minutes (concepts + hands-on exercise)

## Prerequisites

Before starting this module, you should know how to list processes, read systemd service state, and explain how cgroups limit containers. The USE Method does not replace those basics; it gives you a clear order for applying them when a Linux host, virtual machine, or Kubernetes node is slow.

- **Required**: [Module 1.2: Processes & Systemd](/linux/foundations/system-essentials/module-1.2-processes-systemd/)
- **Required**: [Module 2.2: cgroups](/linux/foundations/container-primitives/module-2.2-cgroups/)
- **Helpful**: Comfort reading Bash output on Ubuntu 24.04 LTS or Ubuntu 26.04 LTS with `sudo` access
- **Optional (cluster path)**: Basic `kubectl` familiarity for the **Kubernetes Connection** section, which you can read as a worked example without a cluster

A running Kubernetes cluster is **not** required. Use a throwaway Ubuntu 24.04 LTS or Ubuntu 26.04 LTS virtual machine with `sudo` access for the hands-on exercise (Setup installs `sysstat` and `iftop`, and Task 1 runs brief CPU load). If you use the linked Killercoda Ubuntu terminal, validate your work with the **Check** commands on this page rather than Killercoda's `Verify` button.

## Learning Outcomes

After this module, you will be able to:

- **Apply** the USE Method to classify utilization, saturation, and errors for CPU, memory, disk, and network resources.
- **Diagnose** Kubernetes node performance problems by mapping Linux metrics to `MemoryPressure`, `DiskPressure`, `PIDPressure`, throttling, and pod symptoms.
- **Interpret** load average, run queue, swap activity, disk queue depth, packet drops, and CPU steal as operational evidence.
- **Implement** a repeatable USE checklist script that automates initial triage without hiding the reasoning.

## Why This Module Matters

When a service turns slow, teams often lose the first twenty minutes guessing where to look. A slow request might be waiting for a CPU core, stuck behind disk writes, stalled on memory reclaim, retransmitting dropped packets, or waiting on application code. Guessing leads to noisy changes — restarting pods or bumping CPU limits before anyone knows which resource is actually backed up.

The **USE Method** replaces guessing with a fixed first pass. For each core host resource — CPU, memory, disk, and network — you ask three questions: how busy is it, is work queuing, and are errors occurring? In minutes you either pinpoint a host bottleneck or gather concrete evidence to move up to the application layer.

In Kubernetes 1.37 clusters, this host pass matters even more because pod dashboards hide host-level queues. A container can look calm in `kubectl top` while the node underneath is swapping, queuing disk writes, or dropping packets — or the node can look calm while the container's own cgroup limit throttles its threads.

## The USE Method

Brendan Gregg introduced the [USE Method](https://www.brendangregg.com/usemethod.html) as an emergency performance checklist: for every resource, check **Utilization**, **Saturation**, and **Errors**.

- **Utilization** is the share of time a resource was busy servicing work, or the share of a capacity resource (such as RAM) currently in use ([USE Method](https://www.brendangregg.com/usemethod.html)). High utilization alone is not a failure; a batch worker at 90% CPU may be running efficiently.
- **Saturation** is the degree to which a resource has extra work it cannot service immediately, usually visible as a queue ([USE Method](https://www.brendangregg.com/usemethod.html)). Queues turn demand into latency.
- **Errors** is the count of error events reported by the resource ([USE Method](https://www.brendangregg.com/usemethod.html)). A network interface can drop packets at 2% bandwidth, and a disk can log kernel I/O errors before throughput looks high.

| Category | What It Measures | Example Signal |
|---|---|---|
| **U**tilization | Time busy or capacity used | CPU active time, `MemAvailable`, disk `%util`, interface `rxkB/s` and `txkB/s` |
| **S**aturation | Extra work waiting in a queue | CPU run queue (`r`), active swap (`si`/`so`), rising disk `aqu-sz` and `r_await`/`w_await`, socket queues (`Recv-Q`/`Send-Q`) and TCP retransmits |
| **E**rrors | Faults, drops, or resets | Machine Check Exceptions (MCE), OOM kills, and disk I/O errors in `dmesg`; interface `errors`, `dropped`, and `missed` |

Separate raw evidence from interpretation. "CPU is high" is vague. "CPU utilization is 90%, host runnable tasks (`r`) are at core count with no single core pegged in `mpstat`, and `dmesg` shows no CPU hardware errors" tells the next engineer that CPU is busy rather than visibly backed up.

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
        I --> J["Isolate bottleneck or move up the stack"]
    end
```

The [Linux USE checklist](https://www.brendangregg.com/USEmethod/use-linux.html) maps these three categories to standard Linux tools on Ubuntu 24.04 LTS and Ubuntu 26.04 LTS (`procps`, `util-linux`, `iproute2`, `sysstat`, `iftop`, and `smartmontools` for physical drives):

| Resource | Utilization Tools | Saturation Tools | Errors Tools |
|---|---|---|---|
| CPU | `top -b -n 2 -d 1`, `mpstat -P ALL 1 2` | `uptime`, `/proc/loadavg`, `nproc --all`, `vmstat 1 3` (`r`) | `sudo dmesg` |
| Memory | `free -h`, `/proc/meminfo`, `ps aux --sort=-%mem` | `vmstat 1 3` (`si`/`so`), `swapon --show`, `/proc/pressure/memory` | `sudo dmesg` (OOM, ECC) |
| Disk I/O | `iostat -xz -y 1 2` (`%util`, `r/s`, `w/s`) | `iostat -xz -y 1 2` (`aqu-sz`, `r_await`, `w_await`), `vmstat 1 3` (`b`, `wa`) | `sudo dmesg`, `smartctl` (physical drives) |
| Network | `sar -n DEV 1 2`, `sudo iftop -t -s 2 -nN -i IFACE` | `ss -s`, `ss -tan` (`Recv-Q`/`Send-Q`), two `nstat` readings | `ip -s link`, `sar -n EDEV 1 2`, `sudo dmesg` |

Always include the interval and sample count on `mpstat`, `vmstat`, `iostat`, and `sar`. Bare `vmstat` and `iostat` report averages since boot, and bare [`sar(1)`](https://manpages.ubuntu.com/manpages/resolute/en/man1/sar.sysstat.1.html) tries to read a recorded daily file that may not exist on a fresh VM.

**Pause and predict:** Every utilization graph on your dashboard looks moderate, yet users see multi-second latency. Which USE category do you inspect next, and why?

<details>
<summary>Check your prediction</summary>

Inspect **saturation** first, then **errors**. Short bursts can build a CPU run queue, disk backlog, or socket queue without moving a one-minute utilization average, and packet drops or device faults can stall requests while utilization stays low.

</details>

USE is a default order, not a rigid script. If an alert fires for `DiskPressure=True`, check disk first, then finish the other three resources so a deeper fault does not stay hidden. And if all four sampled resources look clean during your observation window, that is still useful evidence: those host counters showed no bottleneck over the sampled window, so move to the next likely layer — application locks, database queries, DNS, upstream dependencies, or finer-grained sampling if short bursts could have fallen between samples.

## CPU Evidence

CPU is easy to misread because high utilization often means productive work. The question that explains latency is whether runnable tasks are waiting for a core.

### Utilization: `top` and `mpstat`

[`top(1)`](https://manpages.ubuntu.com/manpages/resolute/en/man1/top.1.html) splits CPU time across eight states. Request two batch samples (`-n 2 -d 1`) and read the second sample so you measure a live 1-second interval, with `LC_ALL=C` keeping labels and decimal points locale-safe. [`mpstat(1)`](https://manpages.ubuntu.com/manpages/resolute/en/man1/mpstat.1.html) with `-P ALL 1 2` breaks time down per core, catching a single-threaded bottleneck hidden inside a multi-core average.

```bash
LC_ALL=C top -b -n 2 -d 1 | awk '/^%Cpu/{line=$0} END{print line}'
mpstat -P ALL 1 2
```

Sample `%Cpu(s)` line (`procps-ng 4.0`):

```text
%Cpu(s):  0.0 us,  0.0 sy,  0.0 ni,100.0 id,  0.0 wa,  0.0 hi,  0.0 si,  0.0 st
```

- **`us` (`%usr`)**: un-niced user-space code (your applications).
- **`sy` (`%sys`)**: kernel-space code (syscalls, scheduling, network stack).
- **`ni` (`%nice`)**: user-space tasks whose priority was adjusted with `nice`.
- **`id` (`%idle`)**: idle CPU with no runnable work.
- **`wa` (`%iowait`)**: time a CPU sat idle while at least one task had an outstanding disk I/O request. Per the [Linux `/proc` documentation](https://docs.kernel.org/filesystems/proc.html), `iowait` is an approximate signal because a CPU runs other runnable tasks instead of literally waiting for I/O; pair high `wa` with `iostat` and `vmstat` rather than relying on it alone.
- **`hi` (`%irq`)** and **`si` (`%soft`)**: hardware and software interrupt handlers (often heavy network packet or storage rates).
- **`st` (`%steal`)**: involuntary wait time taken by a hypervisor running another guest vCPU. High `st` points to contention below your VM; raising a Kubernetes pod CPU limit will not fix it.

### Saturation: `uptime`, `/proc/loadavg`, `nproc`, and `vmstat`

[`uptime(1)`](https://man7.org/linux/man-pages/man1/uptime.1.html) and [`/proc/loadavg`](https://man7.org/linux/man-pages/man5/proc_loadavg.5.html) report 1-, 5-, and 15-minute **exponentially weighted** load averages (computed in [`kernel/sched/loadavg.c`](https://github.com/torvalds/linux/blob/master/kernel/sched/loadavg.c)). Because they decay exponentially, the 1-minute figure weights recent activity heavily while still retaining earlier load; it is not a simple arithmetic mean of the past 60 seconds. Crucially, Linux counts both **runnable** tasks (`R`) and tasks in **uninterruptible sleep** (`D`, commonly waiting on disk or NFS I/O).

Pair load average with [`vmstat(8)`](https://manpages.ubuntu.com/manpages/resolute/en/man8/vmstat.8.html) and [`nproc(1)`](https://man7.org/linux/man-pages/man1/nproc.1.html) to separate runnable tasks (`r`) from I/O-blocked tasks (`b`):

```bash
uptime
cat /proc/loadavg
nproc --all
vmstat 1 3
```

Sample `vmstat 1 3` output (`procps-ng 4.0`):

```text
procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu
 0  0      0 2978536  19852 728644    0    0 21157 10099 3228   17 32 15 48  3  1  0
 0  0      0 2986236  19852 728680    0    0     0     0  202   85  0  0 100  0  0  0
 0  0      0 2994460  19852 728680    0    0     0     0  282  129  0  0 100  0  0  0
```

Three rules prevent the classic mistakes when reading `vmstat`:

1. **Skip row 1's rate and CPU columns.** Per [`vmstat(8)`](https://manpages.ubuntu.com/manpages/resolute/en/man8/vmstat.8.html), the first data row reports rate and CPU averages since boot. Read rows 2 and 3 for live 1-second samples.
2. **Match CPU scope.** Plain `nproc` reports processing units available to the *calling process*, which cgroups or CPU affinity can restrict, whereas `vmstat` reports system-wide runnable tasks (`r`). Use `nproc --all` (or compare within the same cgroup/cpuset scope) when comparing `r` against available logical CPUs. Sustained `r` above available CPUs is strong evidence of CPU queuing — and even when `r` is at or below core count, check `mpstat -P ALL 1 2` because workloads pinned to a subset of cores can still queue on those cores.
3. **Separate `b` from `r` (and note `gu`).** High `b` with high `wa` points toward disk or swap waits rather than CPU shortage. Load average can still be high when `b` is `0` if tasks are in non-I/O uninterruptible waits. Column `gu` in `procps-ng 4.0` shows CPU time spent running KVM guest code.

### Errors: `dmesg`

The kernel ring buffer records hardware CPU faults such as **Machine Check Exceptions (MCE)** and thermal throttling. Ubuntu sets [`kernel.dmesg_restrict`](https://docs.kernel.org/admin-guide/sysctl/kernel.html#dmesg-restrict) to `1`, so [`dmesg(1)`](https://manpages.ubuntu.com/manpages/resolute/en/man1/dmesg.1.html) requires `sudo`:

```bash
sudo dmesg | grep -iE "mce|machine check|thermal.*throttl|temperature above threshold|cpu.*error" || echo "No CPU hardware errors matched"
```

Hardware CPU errors are uncommon, but when present they change your response immediately: stop tuning software and escalate to hardware or cloud support.

## Memory Evidence

Operators often misread memory in the opposite direction from CPU: seeing a tiny `free` number, they panic. Linux intentionally fills unused RAM with **page cache** and **buffers** to speed up file reads, and reclaims most of it on demand ([Linux memory management concepts](https://docs.kernel.org/admin-guide/mm/concepts.html)).

### Utilization: `free`, `/proc/meminfo`, and `ps`

[`free(1)`](https://manpages.ubuntu.com/manpages/resolute/en/man1/free.1.html) summarizes RAM and swap. Focus on **`available`** (`MemAvailable` in [`/proc/meminfo`](https://man7.org/linux/man-pages/man5/proc_meminfo.5.html)), which estimates how much memory can be allocated to new workloads without swapping. In `procps-ng 4.0+` (Ubuntu 24.04 and 26.04), `free` computes `used = total - available`, so reclaimable cache no longer inflates `used`. Rank top consumers by resident physical RAM (**RSS**) with `ps`:

```bash
free -h
grep -E "^(MemTotal|MemFree|MemAvailable|Buffers|Cached):" /proc/meminfo
ps aux --sort=-%mem | head -n 6
```

Sample `free -h` output (`procps-ng 4.0`):

```text
               total        used        free      shared  buff/cache   available
Mem:           3.8Gi       425Mi       2.9Gi       4.9Mi       733Mi       3.4Gi
Swap:             0B          0B          0B
```

### Saturation: `vmstat` (`si`/`so`), `swapon`, and PSI

Memory saturation begins when the kernel cannot satisfy allocations from free pages or cheap reclaim and starts paging to disk (**swapping**). In live rows of `vmstat 1 3`:

- **`si`**: memory swapped **in** from disk (**KiB/s**).
- **`so`**: memory swapped **out** to disk (**KiB/s**).

```bash
vmstat 1 3
swapon --show
```

[`swapon --show`](https://manpages.ubuntu.com/manpages/resolute/en/man8/swapon.8.html) lists active swap devices. Idle swap occupancy matters less than continuous nonzero `si`/`so` rates under load. Heavy paging also generates disk traffic that can raise `wa`, so correlate `si`/`so` with `iostat` before blaming storage alone. On hosts or Kubernetes nodes with swap disabled (`Swap: 0B`), `si` and `so` remain `0` even under severe pressure; check Linux [Pressure Stall Information (PSI)](https://docs.kernel.org/accounting/psi.html) (`/proc/pressure/memory`) or reclaim counters instead.

### Errors: OOM Killer and ECC Faults

When memory is exhausted and reclaim fails, the Linux **OOM killer** terminates a process to keep the host alive. Physical servers with ECC RAM can also log memory hardware faults to `dmesg`:

```bash
sudo dmesg | grep -iE "out of memory|oom-killer|killed process|ecc|memory.*error" || echo "No memory errors matched"
```

**Pause and predict:** `free -h` shows `100Mi` free and `8.0Gi` available, and live `vmstat 1 3` rows show `si=0` and `so=0`. Do these samples show memory saturation?

<details>
<summary>Check your prediction</summary>

No. Reclaimable page cache explains the small `free` column while `8.0Gi` remains `available`, and `si`/`so` show zero swap activity. Continue the USE pass — and if memory still looks suspect on a swap-disabled host, inspect `/proc/pressure/memory`.

</details>

## Disk Evidence

A host can sit at 80% idle CPU and still feel frozen if worker threads are waiting synchronously on database commits, log flushes, or image unpacks.

### Utilization and Saturation: `iostat`

[`iostat(1)`](https://manpages.ubuntu.com/manpages/resolute/en/man1/iostat.1.html) (`sysstat`) reports per-device throughput, latency, and outstanding I/O. Pass `-x` for extended metrics, `-y` to omit the since-boot first report, and `-z` to hide idle devices during interactive checks:

```bash
iostat -xz -y 1 2
```

Sample `iostat -x -y 1 1` output (`sysstat 12.7`):

```text
Device            r/s     rkB/s   rrqm/s  %rrqm r_await rareq-sz     w/s     wkB/s   wrqm/s  %wrqm w_await wareq-sz     d/s     dkB/s   drqm/s  %drqm d_await dareq-sz     f/s f_await  aqu-sz  %util
vda              0.00      0.00     0.00   0.00    0.00     0.00    2.00     16.00     2.00  50.00    0.50     8.00    0.00      0.00     0.00   0.00    0.00     0.00    2.00    0.00    0.00   0.00
```

Read these columns together:

- **`r/s` and `w/s`**: read and write I/O operations completed per second (IOPS).
- **`%util`**: percentage of elapsed time with at least one I/O request in flight. Per [`iostat(1)`](https://manpages.ubuntu.com/manpages/resolute/en/man1/iostat.1.html), `%util` near `100%` signals saturation on serial devices, **but on parallel devices such as modern NVMe SSDs and RAID arrays, `%util` alone does not reflect the performance ceiling**.
- **`aqu-sz`**: average number of **outstanding** I/O requests issued to the device — combining requests waiting in the queue **and** requests currently being serviced ([kernel block I/O stats](https://docs.kernel.org/admin-guide/iostats.html)). Because parallel devices handle multiple concurrent requests cleanly, interpret rising `aqu-sz` alongside rising `r_await`/`w_await` and the device's normal concurrency.
- **`r_await` and `w_await`**: average completion time in milliseconds for reads or writes (queue wait plus service time). Modern `sysstat` removed the legacy `svctm` column because block counters cannot reliably separate hardware service time from queuing on modern storage.

### Errors and Capacity: `dmesg`, `df`, `findmnt`, `lsblk`, and `smartctl`

Keep **I/O saturation** separate from **filesystem fullness**. A disk can be 99% full (`df -h`) or out of **inodes** (`df -i`) with zero I/O wait, or 10% full with a 150 ms write backlog.

```bash
sudo dmesg | grep -iE "i/o error|blk_update_request|ext4-fs error|xfs.*error" || echo "No disk errors matched"
df -h
df -i
findmnt /
lsblk -d -o PATH,TYPE,SIZE
```

On bare-metal or passthrough drives, [`smartctl(8)`](https://manpages.ubuntu.com/manpages/resolute/en/man8/smartctl.8.html) (`smartmontools`) checks hardware SMART health (`sudo smartctl -H /dev/DISK`, replacing `DISK` with a real drive such as `sda` or `nvme0n1`); virtualized KVM disks such as `/dev/vda` do not expose SMART registers.

> **Warning:** If `dmesg` or `smartctl` reports storage errors, protect data and drain workloads before tuning performance. Never run `fsck` on a mounted read-write filesystem (unmount it or boot into a rescue environment first), because repairing a live mounted filesystem can corrupt data.

## Network Evidence

A local network USE pass tells you whether packets are backing up or dropping on this host before you blame switches, firewalls, or remote services.

### Detecting the Sampled Interface

Modern Ubuntu hosts use predictable interface names such as `ens3`, `enp39s0`, or `enp0s3` rather than `eth0`. Inspect active links with `ip -br link` and check the IPv4 default route with [`ip-route(8)`](https://manpages.ubuntu.com/manpages/resolute/en/man8/ip-route.8.html):

```bash
ip -br link
IFACE=$(ip route show default | awk 'NR==1 {for (i=1; i<=NF; i++) if ($i=="dev") {print $(i+1); exit}}')
printf 'IPv4 default-route interface: %s\n' "${IFACE:-none}"
```

If a host has no IPv4 default route (for example IPv6-only or isolated lab hosts), fall back to the first `UP` non-loopback interface (or `lo`) and label it clearly as a fallback rather than a default route.

### Utilization: `sar -n DEV` and `iftop`

[`sar -n DEV 1 2`](https://manpages.ubuntu.com/manpages/resolute/en/man1/sar.sysstat.1.html) prints per-interface packet and byte rates every second:

- **`rxkB/s`** and **`txkB/s`**: **kibibytes per second** received and transmitted (not Mbps — multiply by 8 and divide by 1000 to approximate Mbps).
- **`%ifutil`**: interface utilization against reported link speed (for full-duplex links, the larger of receive or transmit rate; for half-duplex, their sum).

```bash
sar -n DEV 1 2
```

Sample `sar -n DEV 1 2` output (`sysstat 12.7`):

```text
01:06:40        IFACE   rxpck/s   txpck/s    rxkB/s    txkB/s   rxcmp/s   txcmp/s  rxmcst/s   %ifutil
01:06:41           lo      0.00      0.00      0.00      0.00      0.00      0.00      0.00      0.00
01:06:41         ens3      0.00      0.00      0.00      0.00      0.00      0.00      0.00      0.00
```

To see *which* remote hosts drive bandwidth right now, [`iftop(8)`](https://manpages.ubuntu.com/manpages/resolute/en/man8/iftop.8.html) prints a 2-second non-interactive snapshot without DNS/port lookups (`-nN`, requires `sudo`):

```bash
sudo iftop -t -s 2 -nN -i INTERFACE
```

### Saturation: `ss` and `nstat`

Network saturation appears as growing socket queues, listen-queue drops, and active TCP retransmissions even at low bandwidth. On Ubuntu 24.04 and 26.04, [`ss(8)`](https://manpages.ubuntu.com/manpages/resolute/en/man8/ss.8.html) and [`nstat(8)`](https://manpages.ubuntu.com/manpages/resolute/en/man8/nstat.8.html) ship in `iproute2` by default:

```bash
ss -s
ss -tan | head -n 15
nstat -asz TcpRetransSegs TcpExtListenDrops TcpExtListenOverflows
```

Read both `ss` outputs carefully:

- **`ss -s`** summarizes total sockets by state, which spots connection leaks or huge `TIME-WAIT` counts, **not** individual socket queue depth.
- **`ss -tan`** prints **`Recv-Q`** and **`Send-Q`** per socket ([`ss(8)`](https://man7.org/linux/man-pages/man8/ss.8.html)):
  - For **`LISTEN`** sockets, `Recv-Q` is the current accept queue (completed connections waiting for `accept()`) and `Send-Q` is the listen backlog limit.
  - For **`ESTAB`** sockets, `Recv-Q` is received bytes not yet read by the application and `Send-Q` is sent bytes not yet acknowledged by the peer.
- **`nstat -asz`** prints cumulative counters since boot (`-a`) including zeros (`-z`) without overwriting `nstat`'s delta history file (`-s`). A single cumulative reading cannot prove retransmits are happening *now*: take **two** readings several seconds apart (or run `nstat` twice without `-a` for a delta window) to confirm active growth.

### Errors: `ip -s link`, `sar -n EDEV`, and `dmesg`

[`ip -s link`](https://manpages.ubuntu.com/manpages/resolute/en/man8/ip-link.8.html) prints cumulative `RX` and `TX` error counters per interface. On `iproute2 6.x`, the `RX:` columns are `bytes`, `packets`, `errors`, `dropped`, `missed` (ring-buffer overflows), and `mcast` — and **the numeric counts sit on the line immediately below the `RX:` and `TX:` headers**. Take two snapshots (or run `sar -n EDEV 1 2`) to confirm counters are actively rising:

```bash
ip -s link show dev INTERFACE
sar -n EDEV 1 2
sudo dmesg | grep -iE "link is down|carrier|tx unit hang|rx.*drop|netdev watchdog" || echo "No network errors matched"
```

Sample `ip -s link` output (`iproute2 6.x`; interface name varies by host):

```text
2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc mq state UP mode DEFAULT group default qlen 1000
    link/ether 38:33:c5:d6:59:45 brd ff:ff:ff:ff:ff:ff
    RX:  bytes packets errors dropped  missed   mcast
     124749113   21132      0       0       0       0
    TX:  bytes packets errors dropped carrier collsns
       3882531   19695      0       0       0       0
```

## Kubernetes Connection

> **Host-only vs cluster fork:** The `kubectl` commands below need a Kubernetes 1.37 cluster. If you are on a host-only VM or Killercoda Ubuntu terminal, read this section as a worked example. If you have a cluster, replace `NODE_NAME` with one of your nodes.

Kubernetes runs containers on top of Linux, so every slow pod lives either at the **container cgroup layer** or the **node Linux layer**.

### Node Conditions as Routing Hints

In Kubernetes 1.37, the kubelet reports [Node Status conditions](https://kubernetes.io/docs/concepts/architecture/nodes/#node-status) driven by [node-pressure eviction signals](https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#eviction-signals):

```bash
kubectl describe node NODE_NAME | grep -A 6 "^Conditions:"
```

| Node Condition | What the Kubelet Watches | Linux USE Equivalent |
|---|---|---|
| `MemoryPressure` | Low `memory.available` on the node | Memory utilization near ceiling / reclaim and swap saturation |
| `DiskPressure` | Low free bytes or inodes on `nodefs` (root/kubelet), `imagefs` (images), or `containerfs` (split writable layer when configured) | Filesystem capacity exhaustion (`df -h`, `df -i`) — **not** `iostat %util` |
| `PIDPressure` | Low `pid.available` (too many tasks/threads consuming PIDs) | Process-table saturation (`ps -eLf \| wc -l`, `kernel.pid_max`) |

### What `kubectl top` Shows — and What It Hides

`kubectl top node` and `kubectl top pod --containers` query [Metrics Server](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/):

```bash
kubectl top node
kubectl top pod --containers
```

Per the [Kubernetes 1.37 resource metrics pipeline docs](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/), Metrics Server reports **CPU** as an **average usage rate** over the reported collection window (not an instantaneous spike) and **memory** as the **working-set** measurement at collection time (in-use memory that cannot easily be reclaimed). Neither command shows CPU run queues, cgroup throttling, swap rates, disk queues, or packet drops. When comparing `kubectl top` with live node commands, record timestamps because Metrics Server scrapes on a multi-second window.

### Requests, Limits, and Container-Layer Saturation

The kubelet translates container [requests and limits](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/#how-pods-with-resource-limits-are-run) into Linux cgroup v2 controls:

```yaml
resources:
  requests:
    cpu: "100m"      # Scheduling reservation (cgroup cpu.weight)
    memory: "128Mi"  # Scheduling reservation
  limits:
    cpu: "500m"      # CPU bandwidth quota (cgroup cpu.max -> throttling)
    memory: "512Mi"  # Hard memory cap (cgroup memory.max -> reclaim, then OOM kill)
```

- **CPU throttling** is container-layer **saturation**: the kernel pauses runnable threads until the next quota period and increments `nr_throttled` and `throttled_usec` in [`cpu.stat`](https://docs.kernel.org/admin-guide/cgroup-v2.html#cpu-interface-files). The host's `uptime` and `mpstat` can look idle while the pod is slow.
- **Memory limit pressure and OOM** produce container-layer **saturation** and **errors**: as usage nears `memory.max`, the kernel tries to reclaim memory inside the cgroup. If reclaim fails, the OOM killer fires and increments counters in [`memory.events`](https://docs.kernel.org/admin-guide/cgroup-v2.html#memory-interface-files). On Linux cgroup v2 in Kubernetes 1.37, [`singleProcessOOMKill`](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/) defaults to `false`, so the kubelet sets `memory.oom.group=1`: an OOM event terminates **all** processes in that container cgroup together (incrementing `oom_kill` and `oom_group_kill`), stopping the container with `OOMKilled` (exit code `137`). A child worker being killed while PID 1 stays `Running` only happens when a cluster explicitly configures `singleProcessOOMKill: true` (or on legacy cgroup v1).

Raising a pod's `limits.memory` without checking node-level `available` memory and reclaim activity can delay one pod's OOM while worsening node-level pressure for neighboring pods.

## Building a Repeatable USE Checklist Script

A good triage script prints the four USE sections with raw live numbers so another engineer can verify your conclusion — never hiding evidence behind opaque "OK/BAD" labels and never changing host state. Watch for two classic scripting mistakes:

1. **Printing `ip -s link` headers without the counter lines.** `grep -E "^[0-9]:|errors"` matches only the `RX:` header and discards the numeric row beneath it. Use `awk '/^[0-9]+:/{print; next} /RX:|TX:/{print; getline; print}'` to keep each counter line attached to its header.
2. **Omitting intervals on `vmstat`, `iostat`, or `sar`.** Without an interval and count, `vmstat` and `iostat` print since-boot averages and `sar` looks for a daily log file.

In **Task 5** below, you will build and test a short `use-check.sh` script that avoids both bugs.

## Patterns, Anti-Patterns, and Decision Framework

At cluster scale, do not let a fleet average hide one saturated node. Apply USE at the layer where the symptom lives — container + node for one slow pod, node for co-located slow pods, or shared dependencies when an entire pool slows down.

| Anti-Pattern | What Goes Wrong | Better Practice |
|---|---|---|
| Treating high utilization as failure | Healthy busy servers get restarted or over-provisioned | Check saturation and errors before changing capacity |
| Reading row 1 of `vmstat` or `iostat` | Since-boot averages hide live spikes or create false alarms | Use `vmstat 1 3` (read rows 2–3) and `iostat -xz -y 1 2` |
| Panicking over low `free` RAM | Page cache looks like missing memory | Read `available` (`MemAvailable`), `si`/`so`, PSI, and OOM logs |
| Ignoring `st` (steal time) on VMs | Teams raise pod CPU limits for hypervisor contention | Check `st` in `top`/`mpstat` and escalate host contention |
| Hardcoding `eth0` or ignoring `sar` units | Commands fail on `ens3`/`enp*` or misread KiB/s as Mbps | Detect the active interface dynamically; remember `sar -n DEV` prints KiB/s |
| Reading single cumulative network counters | Old boot-time errors look like live faults | Take two `ip -s link` / `nstat` readings or run `sar -n EDEV 1 2` |
| Equating `DiskPressure` with `iostat %util` | Teams tune I/O when a full filesystem evicts pods | Check `df -h` and `df -i` for `DiskPressure`; check `iostat` for I/O wait |
| Treating `kubectl top` as saturation proof | Average CPU / working-set RAM hides throttling and queues | Pair `kubectl top` with node conditions, `cpu.stat`, and Linux queue metrics |

| Symptom | First USE Check | Confirming Evidence | Better Next Move |
|---|---|---|---|
| High latency with load > CPU count | CPU saturation vs blocked tasks | Live `vmstat r >` CPUs (same scope), low `id`, or pegged cores in `mpstat -P ALL 1 2` | Inspect runnable processes or cgroup CPU throttling (`cpu.stat`) |
| High latency with high load and high `id` | Disk or memory saturation | Live `vmstat b > 0`, high `wa`, rising `aqu-sz` + `r_await`/`w_await`, or active `si`/`so` | Correlate swap and `iostat` before adding CPU |
| Node reports `MemoryPressure` | Memory utilization and saturation | Low `available`, active `si`/`so` or PSI stalls, OOM/eviction events | Inspect top RSS workloads, right-size requests/limits, drain pressured node |
| Node reports `DiskPressure` | Filesystem capacity | High usage in `df -h` or `df -i` on `nodefs`, `imagefs`, or `containerfs` | Clean up logs/images or expand storage |
| Intermittent timeouts or resets | Network errors and saturation | Rising `dropped`/`missed` in `ip -s link`, rising `TcpRetransSegs` across two `nstat` samples, nonzero `Recv-Q`/`Send-Q` in `ss -tan` | Inspect local interface, socket queues, and upstream hops |
| Sampled USE pass is clean | Next layer up | Low queues, healthy `available` RAM, no growing errors over the window | Move to app logs, traces, lock profiling, DB queries, or finer sampling |

## Quiz

Work through each scenario before opening the answer.

<details>
<summary>Question 1: On an 8-core host, <code>uptime</code> shows load averages <code>14.52, 12.21, 9.18</code>. What does this prove, and what do you run next?</summary>

It shows that the **one-minute exponentially weighted load average** (combining runnable `R` tasks and uninterruptible-sleep `D` tasks) is `14.52`, above the 8 cores. Because it is exponentially weighted, it retains earlier activity rather than proving a simple arithmetic average over the last 60 seconds, and it does not yet separate CPU contention from blocked I/O. Run `vmstat 1 3` (reading rows 2–3), `nproc --all`, and `mpstat -P ALL 1 2` to see whether runnable tasks (`r`) are queuing on CPUs or tasks are blocked on I/O (`b` and `wa`).

</details>

<details>
<summary>Question 2: Live <code>vmstat 1 3</code> rows show <code>si</code> above 4000 KiB/s, <code>so</code> above 5000 KiB/s, and <code>wa</code> at 55%. What is your leading diagnosis and next check?</summary>

```text
procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu
 2  1 204800 152432   1024 456789 4500 5200   120  4500 1500 2300 15 25  5 55  0  0
 3  1 209920 148112    900 455000 5100 6000   100  5100 1450 2400 12 30  3 55  0  0
```

**Memory saturation is the leading hypothesis.** Continuous high `si` and `so` (KiB/s swapped in and out) means the kernel is actively paging through storage, which plausibly contributes to the 55% `wa`. However, `vmstat` alone does not identify which I/O caused all the waits, so correlate swap rates with `iostat -xz -y 1 2` while inspecting top memory consumers (`ps aux --sort=-%mem`), OOM logs (`sudo dmesg`), and pod memory limits before tuning storage.

</details>

<details>
<summary>Question 3: Database writes are slow, and a live <code>iostat -xz -y 1 2</code> row shows <code>w_await</code> at 145.20 ms, <code>aqu-sz</code> at 50.12, and <code>%util</code> at 100.00. Classify this using USE.</summary>

```text
Device            r/s     rkB/s   rrqm/s  %rrqm r_await rareq-sz     w/s     wkB/s   wrqm/s  %wrqm w_await wareq-sz     d/s     dkB/s   drqm/s  %drqm d_await dareq-sz     f/s f_await  aqu-sz  %util
vda             12.00     48.00     0.00   0.00    2.50     4.00  345.00  14500.00    25.00   6.76  145.20    42.03    0.00      0.00     0.00   0.00    0.00     0.00    0.00    0.00   50.12 100.00
```

The device is **highly utilized** (`%util` at `100.00`) and shows strong **disk saturation**: `aqu-sz` averages roughly `50.12` **outstanding** I/O requests (waiting plus in service, consistent with `12 × 2.50 ms + 345 × 145.20 ms`) alongside a high `145.20 ms` `w_await`. Check `sudo dmesg` for storage errors, then investigate the write workload and storage tier.

</details>

<details>
<summary>Question 4: Two samples of <code>ip -s link show dev INTERFACE</code> taken 10 seconds apart show <code>RX dropped</code> rising from 1432 to 1590 while <code>errors</code> stays 0. What USE category is this, and what do you check next?</summary>

```text
2: ens3: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc pfifo_fast state UP mode DEFAULT group default qlen 1000
    link/ether 52:54:00:12:34:56 brd ff:ff:ff:ff:ff:ff
    RX:  bytes packets errors dropped  missed   mcast
     154321234  150432      0    1590       0       0
    TX:  bytes packets errors dropped carrier collsns
     987654321  854321      0       0       0       0
```

This is active **network error/drop evidence**, even with `errors=0`, because two samples proved the drop count is growing now. Next, take **two `nstat` readings** several seconds apart (or delta `nstat`) to check whether `TcpRetransSegs` or `TcpExtListenDrops` are climbing, inspect **`Recv-Q` and `Send-Q`** in `ss -tan` for per-socket queue backlogs, and run `sar -n EDEV 1 2`.

</details>

<details>
<summary>Question 5: Your USE pass shows normal load, plenty of <code>available</code> RAM, zero swap, low disk queues, and no growing network errors, yet the API takes 5 seconds per request. What do you conclude?</summary>

The four sampled host resources showed **no bottleneck during the observation window**. That narrows your search away from sustained host saturation toward application code, lock contention, slow database queries, DNS, external dependencies, or very short bursts that need finer-grained or per-CPU tracing.

</details>

<details>
<summary>Question 6: A Kubernetes pod is slow, <code>kubectl top pod</code> shows moderate CPU, and host load is low, yet the container's <code>cpu.stat</code> shows rapidly rising <code>nr_throttled</code> and <code>throttled_usec</code>. How do you classify this?</summary>

This is **CPU saturation at the container cgroup layer**, not host CPU saturation. `kubectl top pod` shows average CPU over its scrape window, while the container is hitting its `limits.cpu` quota (`cpu.max`) and pausing until the next period. Inspect the container's CPU limit and thread concurrency instead of adding cluster nodes.

</details>

<details>
<summary>Question 7: Why does <code>ip -s link show | grep -E "^[0-9]:|errors"</code> fail as a network error check in a script?</summary>

Because `ip -s link` prints column headers (`RX: bytes packets errors dropped missed mcast`) on one line and the numeric counters on the **next** line. That `grep` keeps only the headers and drops the numbers. Use `awk '/^[0-9]+:/{print; next} /RX:|TX:/{print; getline; print}'` to keep both lines together.

</details>

## Hands-On Exercise

All practice files stay inside `$HOME/kubedojo-lx51`. Open one Bash terminal and keep it open through **Clean Up** (in another terminal, re-run the `IFACE=...` lines from Setup first).

### Setup

Install `sysstat` and `iftop`, create the dedicated practice folder `$HOME/kubedojo-lx51`, and detect the interface you will sample:

```bash
sudo -v && sudo apt-get update && sudo apt-get install -y sysstat iftop
mkdir "$HOME/kubedojo-lx51"   # must not exist yet; otherwise run Clean Up first
IFACE=$(ip route show default | awk 'NR==1 {for (i=1; i<=NF; i++) if ($i=="dev") {print $(i+1); exit}}')
IFACE="${IFACE:-$(ip -o link show up | awk -F': ' '$2 != "lo" {sub(/@.*/, "", $2); print $2; exit}')}"
IFACE="${IFACE:-lo}"
printf 'Folder: %s\nSampled interface: %s\n' "$HOME/kubedojo-lx51" "$IFACE"
```

**Check:** confirm the folder exists and the sampled interface is visible:

```bash
ls -ld "$HOME/kubedojo-lx51" && ip -br link show dev "$IFACE"
```

This prints the new `$HOME/kubedojo-lx51` directory and the status line for `$IFACE`. A wrong result says `No such file or directory` or `Device ... does not exist`.

### Task 1: Measure CPU Utilization, Saturation, and Errors Under Load

**Goal:** Start three short CPU workers (each stops on its own after 8 seconds), capture live `mpstat -P ALL 1 2`, `uptime`, `nproc --all`, `vmstat 1 3`, and CPU errors from `sudo dmesg` into `$HOME/kubedojo-lx51/cpu-report.txt`, and wait for all three workers to finish.

<details>
<summary>Hint</summary>

Start the three 8-second workers in the background inside one subshell with `LC_ALL=C`, run `mpstat` and `vmstat` while they are active, then call `wait "${pids[@]}"` so no worker is left running.

</details>

<details>
<summary>Solution</summary>

```bash
(
  export LC_ALL=C
  pids=()
  for i in 1 2 3; do
    bash -c 'while (( SECONDS < 8 )); do :; done' &
    pids+=("$!")
    printf 'Worker %s PID %s\n' "$i" "$!"
  done
  echo "--- mpstat ---"
  mpstat -P ALL 1 2
  echo "--- loadavg & nproc ---"
  uptime
  nproc --all
  echo "--- vmstat ---"
  vmstat 1 3
  wait "${pids[@]}"
  echo "Workers finished: ${pids[*]}"
  echo "--- CPU errors ---"
  sudo dmesg | grep -iE "mce|machine check|thermal.*throttl|temperature above threshold|cpu.*error" || echo "No CPU hardware errors matched"
) | tee "$HOME/kubedojo-lx51/cpu-report.txt"
```

</details>

**Check:** inspect the `mpstat` rows, `vmstat` rows, finished worker PIDs, and CPU error verdict:

```bash
sed -n '/^--- mpstat ---$/,/^--- loadavg/p' "$HOME/kubedojo-lx51/cpu-report.txt"
grep -A 5 '^--- vmstat ---$' "$HOME/kubedojo-lx51/cpu-report.txt"
sed -n '/^Workers finished:/,$p' "$HOME/kubedojo-lx51/cpu-report.txt"
```

Sample output (PIDs, CPU count, and numbers vary by host):

```text
Average:     CPU    %usr   %nice    %sys %iowait    %irq   %soft  %steal  %guest  %gnice   %idle
Average:     all   76.15    0.00    0.25    1.75    0.00    0.00    0.00    0.00    0.00   21.85
--- vmstat ---
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu
 3  0      0 14132024  53568 1542192    0    0     0 20484 3876 1854 75  1 23  2  0  0
Workers finished: 31560 31561 31562
--- CPU errors ---
No CPU hardware errors matched
```

A wrong result omits numeric CPU utilization rows under `mpstat`, prints fewer than three `vmstat` data rows, lists fewer than three finished PIDs, or leaves `--- CPU errors ---` blank.

### Task 2: Separate Free Memory from Available Memory and Check Swap

**Goal:** Capture `free -h`, one `/proc/meminfo` snapshot (`meminfo.snap`), top 5 memory processes, live swap activity (`vmstat 1 3`), `swapon --show`, and kernel OOM history, then write `mem_total_kib`, `mem_free_kib`, `mem_avail_kib`, `swap_si_kib_s`, `swap_so_kib_s`, and `oom_status` to `$HOME/kubedojo-lx51/mem-report.txt`.

<details>
<summary>Hint</summary>

Extract `MemTotal`, `MemFree`, and `MemAvailable` from the same `meminfo.snap` file so the numbers match, and read `si` (field 7) and `so` (field 8) from the last line of `vmstat 1 3`.

</details>

<details>
<summary>Solution</summary>

```bash
(
  export LC_ALL=C
  free -h
  grep -E '^(MemTotal|MemFree|MemAvailable|Buffers|Cached):' /proc/meminfo | tee "$HOME/kubedojo-lx51/meminfo.snap"
  ps aux --sort=-%mem | head -n 6
  vm_out=$(vmstat 1 3)
  printf '%s\n' "$vm_out"
  swapon --show
  if sudo dmesg | grep -qiE "out of memory|oom-killer|killed process"; then oom="events_found"; else oom="none"; fi
  read -r si so < <(awk 'END {print $7, $8}' <<< "$vm_out")
  awk -v si="$si" -v so="$so" -v oom="$oom" '
    /^MemTotal:/ {t=$2} /^MemFree:/ {f=$2} /^MemAvailable:/ {a=$2}
    END {printf "mem_total_kib=%s\nmem_free_kib=%s\nmem_avail_kib=%s\nswap_si_kib_s=%s\nswap_so_kib_s=%s\noom_status=%s\n", t, f, a, si, so, oom}
  ' "$HOME/kubedojo-lx51/meminfo.snap" > "$HOME/kubedojo-lx51/mem-report.txt"
)
```

</details>

**Check:** compare `meminfo.snap` against `mem-report.txt`:

```bash
cat "$HOME/kubedojo-lx51/meminfo.snap"
cat "$HOME/kubedojo-lx51/mem-report.txt"
```

Sample output (KiB values match between both files):

```text
MemTotal:       16367500 kB
MemFree:        14191292 kB
MemAvailable:   15438908 kB
mem_total_kib=16367500
mem_free_kib=14191292
mem_avail_kib=15438908
swap_si_kib_s=0
swap_so_kib_s=0
oom_status=none
```

A wrong result swaps `mem_free_kib` and `mem_avail_kib` relative to `meminfo.snap`, disagrees with `MemTotal`, or leaves `swap_si_kib_s`, `swap_so_kib_s`, or `oom_status` blank.

### Task 3: Measure Disk I/O Under Practice Writes and Separate It from Capacity

**Goal:** Write a temporary 32 MiB file inside `$HOME/kubedojo-lx51` while `iostat -x -y 1 3` runs, remove the temporary file, and save live `iostat`, `df -h`, `df -i`, `findmnt /`, `lsblk`, and kernel disk errors to `$HOME/kubedojo-lx51/disk-report.txt`.

> **Warning:** Never point `dd of=...` at a raw block device such as `/dev/sda` or `/dev/vda`; that overwrites the disk. Write only to a regular file inside `$HOME/kubedojo-lx51`.

<details>
<summary>Hint</summary>

Start `iostat -x -y 1 3` in the background, wait 1 second, run `dd` with `conv=fdatasync` so writes flush to storage, wait for `iostat` to finish, then delete `io-probe.bin`. (If `findmnt -no FSTYPE -T "$HOME"` prints `tmpfs`, write the probe file under a disk-backed directory such as `/var/tmp` instead.)

</details>

<details>
<summary>Solution</summary>

```bash
(
  export LC_ALL=C
  iostat -x -y 1 3 > "$HOME/kubedojo-lx51/iostat.out" &
  io_pid=$!
  sleep 1
  dd if=/dev/zero of="$HOME/kubedojo-lx51/io-probe.bin" bs=1M count=32 conv=fdatasync status=none
  wait "$io_pid"
  rm -f "$HOME/kubedojo-lx51/io-probe.bin"
  {
    echo "=== Probe filesystem ==="
    findmnt -no TARGET,FSTYPE -T "$HOME/kubedojo-lx51"
    echo "=== iostat (live) ==="
    cat "$HOME/kubedojo-lx51/iostat.out"
    echo "=== Filesystem and inode capacity ==="
    df -h
    df -i
    echo "=== Root mount and block devices ==="
    findmnt /
    lsblk -d -o PATH,TYPE,SIZE
    echo "=== Disk kernel errors ==="
    sudo dmesg | grep -iE "i/o error|blk_update_request|ext4-fs error|xfs.*error" || echo "No disk errors matched"
  } > "$HOME/kubedojo-lx51/disk-report.txt"
)
```

</details>

**Check:** confirm `io-probe.bin` is gone and inspect the probe filesystem, live `iostat` device rows, capacity tables, and disk errors:

```bash
ls "$HOME/kubedojo-lx51"
sed -n '/^=== Probe filesystem ===$/,/^=== Filesystem and inode/p' "$HOME/kubedojo-lx51/disk-report.txt"
grep -iE '^(Filesystem|TARGET|PATH)|[[:space:]]/$|IUse%|=== Disk|No disk|error|blk_update_request' "$HOME/kubedojo-lx51/disk-report.txt"
```

Sample output (device names and sizes vary by host):

```text
=== Probe filesystem ===
/      ext4
Device            r/s     rkB/s   ... w_await wareq-sz ... aqu-sz  %util
nvme0n1          2.00     72.00   ...   57.21   240.42 ...  14.30  21.40
/dev/root        145G   60G   85G  42% /
=== Disk kernel errors ===
No disk errors matched
```

A wrong result still lists `io-probe.bin` in `$HOME/kubedojo-lx51`, shows `tmpfs` as the probe filesystem, omits numeric `iostat` rows or `/` capacity rows, or leaves `=== Disk kernel errors ===` blank.

### Task 4: Inspect Network Utilization, Socket Queues, Retransmits, and Drops

**Goal:** Using `$IFACE`, capture live throughput (`sar -n DEV 1 2`, `sudo iftop -t -s 2 -nN -i "$IFACE"`), socket summary and `Recv-Q`/`Send-Q` columns (`ss -s`, `ss -tan`), two `nstat -asz` readings separated by 2 seconds, interface error rates (`sar -n EDEV 1 2`), cumulative `RX`/`TX` counters (`ip -s link show dev "$IFACE"`), and kernel network errors into `$HOME/kubedojo-lx51/net-report.txt`.

<details>
<summary>Hint</summary>

Keep the `Recv-Q` and `Send-Q` columns from `ss -tan`, take two `nstat -asz` readings so you can see whether retransmits grow during the window, and verify `ip -s link` shows the numeric rows directly below `RX:` and `TX:`.

</details>

<details>
<summary>Solution</summary>

```bash
(
  export LC_ALL=C
  echo "=== Sampled interface ==="
  printf 'IFACE=%s\n' "$IFACE"
  echo "=== Bandwidth utilization (sar -n DEV) ==="
  sar -n DEV 1 2
  echo "=== Live host pairs (iftop) ==="
  sudo iftop -t -s 2 -nN -i "$IFACE"
  echo "=== Socket summary and queues (ss) ==="
  ss -s
  ss -tan | head -n 15
  echo "=== TCP retransmits & listen drops (two samples) ==="
  nstat -asz TcpRetransSegs TcpExtListenDrops TcpExtListenOverflows
  sleep 2
  nstat -asz TcpRetransSegs TcpExtListenDrops TcpExtListenOverflows
  echo "=== Interface error rates (sar -n EDEV) ==="
  sar -n EDEV 1 2
  echo "=== Interface counters (ip -s link) ==="
  ip -s link show dev "$IFACE"
  echo "=== Network kernel errors ==="
  sudo dmesg | grep -iE "link is down|carrier|tx unit hang|rx.*drop|netdev watchdog" || echo "No network errors matched"
) > "$HOME/kubedojo-lx51/net-report.txt"
```

</details>

**Check:** inspect `$IFACE`'s numeric `sar` rows, `iftop`, `ss` queue header, both `TcpRetransSegs` readings, numeric `RX:`/`TX:` counter rows, and kernel network errors:

```bash
grep -E "^(IFACE=|Total send and receive rate:|State|TCP:|TcpRetransSegs)|IFACE|[[:space:]]$IFACE[[:space:]]" "$HOME/kubedojo-lx51/net-report.txt"
sed -n '/^=== Interface counters (ip -s link) ===$/,$p' "$HOME/kubedojo-lx51/net-report.txt"
```

Sample output (interface name and counts vary by host):

```text
IFACE=eth0
Average:        IFACE   rxpck/s   txpck/s    rxkB/s    txkB/s ... %ifutil
Average:         eth0      5.50      7.00      0.50      5.64 ...    0.00
State     Recv-Q Send-Q       Local Address:Port             Peer Address:PortProcess
TcpRetransSegs                  0                  0.0
    RX:  bytes packets errors dropped  missed   mcast
     121650985   16394      0       0       0       0
=== Network kernel errors ===
No network errors matched
```

A wrong result omits numeric `sar` rows for `$IFACE`, shows only one `TcpRetransSegs` reading, drops `Recv-Q`/`Send-Q`, omits the numeric rows beneath `RX:`/`TX:`, or leaves `=== Network kernel errors ===` blank.

### Task 5: Build and Verify Your Repeatable USE Checklist Script

**Goal:** Write an executable script at `$HOME/kubedojo-lx51/use-check.sh` that checks for required tools upfront (exiting non-zero with `Missing required command:` before printing any section), prints live CPU, Memory, Disk, Network (labeling an IPv4 default route vs fallback accurately and keeping numeric `RX`/`TX` rows), and Recent Errors sections, and saves its output to `$HOME/kubedojo-lx51/use-check.out`.

<details>
<summary>Hint</summary>

Set `set -euo pipefail` and `export LC_ALL=C`, capture `kernel_log=$(sudo dmesg)` before filtering so a failed `sudo dmesg` still exits non-zero, and use `awk '/^[0-9]+:/{print; next} /RX:|TX:/{print; getline; print}'` on `ip -s link show`.

</details>

<details>
<summary>Solution</summary>

```bash
cat > "$HOME/kubedojo-lx51/use-check.sh" <<'SCRIPT'
#!/usr/bin/env bash
set -euo pipefail
export LC_ALL=C
for cmd in mpstat uptime free vmstat iostat df sar nstat ip sudo dmesg; do
  command -v "$cmd" >/dev/null 2>&1 || { printf 'Missing required command: %s\n' "$cmd" >&2; exit 1; }
done
echo "=== CPU ==="
mpstat 1 1 | awk '/^Average:/ || /%idle/'
uptime
vmstat 1 2 | awk 'END {printf "r=%s b=%s wa=%s%% st=%s%%\n", $1, $2, $16, $17}'
echo "=== Memory ==="
free -h
vmstat 1 2 | awk 'END {printf "si=%s KiB/s so=%s KiB/s\n", $7, $8}'
echo "=== Disk ==="
iostat -x -y 1 1
df -h /
echo "=== Network ==="
iface=$(ip route show default 2>/dev/null | awk 'NR==1 {for (i=1; i<=NF; i++) if ($i=="dev") {print $(i+1); exit}}')
if [[ -n $iface ]]; then printf 'Sampled interface (IPv4 default route): %s\n' "$iface"
else iface=$(ip -o link show up | awk -F': ' '$2 != "lo" {sub(/@.*/, "", $2); print $2; exit}'); printf 'Sampled interface (fallback, no IPv4 default route): %s\n' "${iface:-lo}"; fi
sar -n DEV 1 1 | awk '/^Average:/'
nstat -asz TcpRetransSegs TcpExtListenDrops TcpExtListenOverflows
ip -s link show | awk '/^[0-9]+:/{print; next} /RX:|TX:/{print; getline; print}'
echo "=== Recent Errors ==="
kernel_log=$(sudo dmesg)
printf '%s\n' "$kernel_log" | tail -n 50 | grep -iE "error|fail|oom|mce|drop" || echo "None in the last 50 kernel messages"
SCRIPT
chmod +x "$HOME/kubedojo-lx51/use-check.sh"
"$HOME/kubedojo-lx51/use-check.sh" | tee "$HOME/kubedojo-lx51/use-check.out"
```

</details>

**Check:** validate syntax, display `use-check.out`, and run the script with `PATH=/nonexistent` to confirm it exits non-zero before printing `=== CPU ===`:

```bash
bash -n "$HOME/kubedojo-lx51/use-check.sh" && cat "$HOME/kubedojo-lx51/use-check.out"
PATH=/nonexistent "$(command -v bash)" "$HOME/kubedojo-lx51/use-check.sh"
```

Sample output (command 1 prints all five USE sections with numeric `RX:`/`TX:` rows; command 2 exits non-zero with only the missing-command message):

```text
=== CPU ===
r=0 b=0 wa=2% st=0%
=== Network ===
Sampled interface (IPv4 default route): eth0
    RX:  bytes packets errors dropped  missed   mcast
     121651297   16400      0       0       0       0
=== Recent Errors ===
[    2.859540] faux_driver regulatory: Direct firmware load for regulatory.db failed with error -2
Missing required command: mpstat
```

A wrong result fails `bash -n`, drops numeric rows under `RX:`/`TX:`, labels a missing IPv4 default route as default, or prints `=== CPU ===` when `PATH=/nonexistent`.

### Challenge: Diagnose Four Frozen USE Transcripts

For each card below, state your **current diagnosis (or what remains undetermined)** and your **next command** before opening the answer.

**Card A: Moderate graphs, severe latency.** Every utilization graph over the last hour sits near the middle of its range, yet users see multi-second delays. No saturation or error counters have been checked yet.

<details>
<summary>Check your diagnosis</summary>

Failure layer: **undetermined** from moderate utilization and latency alone. Next action: check **saturation** and **errors** immediately (`vmstat 1 3`, `mpstat -P ALL 1 2`, `iostat -xz -y 1 2`, `ss -tan` `Recv-Q`/`Send-Q`, two `nstat` readings, `ip -s link`, and `sudo dmesg`).

</details>

**Card B: Almost no free memory.** `free -h` shows `100Mi` free and `8.0Gi` available; live `vmstat 1 3` rows show `si=0` and `so=0`.

<details>
<summary>Check your diagnosis</summary>

Failure layer: **no memory saturation shown by this transcript**. `8.0Gi` of `MemAvailable` shows reclaimable headroom despite low `free`, and swap rates are zero. Next action: continue the USE pass across other resources (and check `/proc/pressure/memory` if swap is disabled and memory still looks implicated).

</details>

**Card C: Disk looks busy while swap churns.** `wa` is high and `iostat` shows heavy disk writes; live `vmstat` samples show continuous nonzero `si` and `so`.

<details>
<summary>Check your diagnosis</summary>

Leading hypothesis: **memory pressure** driving swap traffic onto storage, though `vmstat` alone does not rule out a concurrent disk bottleneck. Next action: correlate swap rates with `iostat` device latency and inspect top memory consumers (`ps aux --sort=-%mem`) and memory limits before retuning storage.

</details>

**Card D: One container near its memory limit.** A container sits near `limits.memory`, while the node still has plenty of `available` RAM and `dmesg` shows no OOM kill yet.

<details>
<summary>Check your diagnosis</summary>

First hypothesis: **container cgroup memory pressure**, not confirmed failure yet — proximity to `memory.max` alone is not an OOM or stall event. Next action: check the container's `memory.events` (`high`, `max`, `oom`, `oom_kill`, `oom_group_kill`) and memory PSI before raising limits or adding node RAM.

</details>

### Clean Up

Remove your practice folder by its full name. Installed packages (`sysstat`, `iftop`) remain on the host.

```bash
rm -rf "$HOME/kubedojo-lx51"
```

## Next Module

[Module 5.2: CPU & Scheduling](/linux/operations/performance/module-5.2-cpu-scheduling/) dives deeper into run queues, Linux schedulers (CFS and EEVDF), CPU limits, and why Kubernetes CPU policy can create latency even when a node still has spare capacity.

## Sources

- [Brendan Gregg: The USE Method](https://www.brendangregg.com/usemethod.html)
- [Brendan Gregg: Linux Performance Checklist (USE Method)](https://www.brendangregg.com/USEmethod/use-linux.html)
- [Brendan Gregg: Systems Performance, 2nd Edition](https://www.brendangregg.com/systems-performance-2nd-edition-book.html)
- [Kubernetes 1.37: Node Status](https://kubernetes.io/docs/concepts/architecture/nodes/#node-status)
- [Kubernetes 1.37: Node-pressure Eviction](https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#eviction-signals)
- [Kubernetes 1.37: Resource Management for Pods and Containers](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/#how-pods-with-resource-limits-are-run)
- [Kubernetes 1.37: Resource Metrics Pipeline](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/)
- [Kubernetes 1.37: Kubelet Configuration (`singleProcessOOMKill`)](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/)
- [Linux Kernel Documentation: Memory Management Concepts](https://docs.kernel.org/admin-guide/mm/concepts.html)
- [Linux Kernel Documentation: Block I/O Statistics (`iostats.html`)](https://docs.kernel.org/admin-guide/iostats.html)
- [Linux Kernel Documentation: `/proc` Filesystem (`proc.html`)](https://docs.kernel.org/filesystems/proc.html)
- [Linux Kernel Documentation: Pressure Stall Information (PSI)](https://docs.kernel.org/accounting/psi.html)
- [Linux Kernel Documentation: Control Group v2](https://docs.kernel.org/admin-guide/cgroup-v2.html#cpu-interface-files)
- [Linux Kernel Documentation: `/proc/sys/kernel/` (`dmesg_restrict`)](https://docs.kernel.org/admin-guide/sysctl/kernel.html#dmesg-restrict)
- [Linux Kernel Source: `kernel/sched/loadavg.c`](https://github.com/torvalds/linux/blob/master/kernel/sched/loadavg.c)
- [`top(1)` manual page (Ubuntu 26.04)](https://manpages.ubuntu.com/manpages/resolute/en/man1/top.1.html)
- [`mpstat(1)` manual page (Ubuntu 26.04)](https://manpages.ubuntu.com/manpages/resolute/en/man1/mpstat.1.html)
- [`uptime(1)` manual page](https://man7.org/linux/man-pages/man1/uptime.1.html)
- [`proc_loadavg(5)` manual page](https://man7.org/linux/man-pages/man5/proc_loadavg.5.html)
- [`nproc(1)` manual page](https://man7.org/linux/man-pages/man1/nproc.1.html)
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
- [`ss(8)` manual page](https://man7.org/linux/man-pages/man8/ss.8.html)
- [`nstat(8)` manual page (Ubuntu 26.04)](https://manpages.ubuntu.com/manpages/resolute/en/man8/nstat.8.html)
- [`ip-link(8)` manual page (Ubuntu 26.04)](https://manpages.ubuntu.com/manpages/resolute/en/man8/ip-link.8.html)
- [`ip-route(8)` manual page (Ubuntu 26.04)](https://manpages.ubuntu.com/manpages/resolute/en/man8/ip-route.8.html)
- [`dmesg(1)` manual page (Ubuntu 26.04)](https://manpages.ubuntu.com/manpages/resolute/en/man1/dmesg.1.html)
