---
citations_verified: true
revision_pending: false
title: "Module 2.2: Control Groups (cgroups)"
slug: linux/foundations/container-primitives/module-2.2-cgroups
sidebar:
  order: 3
lab:
  id: "linux-2.2-cgroups"
  url: "https://killercoda.com/kubedojo/scenario/linux-2.2-cgroups"
  duration: "30-35 min"
  difficulty: "intermediate"
  environment: "ubuntu"
---
:::caution[Use caution with commands]
Some commands on this page may delete resources or files you already have. We are fixing them. Until then, run the commands only in an environment you can afford to lose.
:::


> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 80–110 minutes (long-form read + hands-on exercise)
>
> **Prerequisites**: See [Prerequisites](#prerequisites) below

## Prerequisites

You should know what a namespace hides from a process ([Module 2.1: Linux Namespaces](../module-2.1-namespaces/)) and how to start and inspect a systemd service. You do not need a Kubernetes cluster. One worked example uses a cluster and is marked as optional; [`kind`](https://kind.sigs.k8s.io/) is enough for it.

Use a Linux machine that you may break and rebuild, such as a virtual machine, with `sudo` rights, `python3` and at least 2 GB of memory. The commands need cgroup v2 and systemd, so an ordinary container is not enough. They were run on Ubuntu 24.04 LTS (systemd 255, kernel 7.0). Where a newer version behaves differently, the text says so.

## Learning Outcomes

After this module, you will be able to:

- **Trace** a process to its cgroup and find every limit that applies to it, from its own group up to the root.
- **Implement** memory, CPU and process limits, with systemd properties and with raw cgroup files, without working against systemd.
- **Diagnose** whether a workload was killed, slowed down or refused by a cgroup, and prove it with the kernel's own counters.
- **Compare** cgroup v1 and v2, and recognize a tool that still expects v1.
- **Evaluate** Kubernetes requests and limits by predicting what they do to a container and which one to change.

## Why This Module Matters

**Hypothetical scenario:** A checkout service becomes slow. The database is healthy, all Pods are `Running`, and the node uses only a third of its CPU time. The team suspects the network. On the same evening, a report job disappears in the middle of its work. Its log simply stops, without an error.

Both faults have the same source. The checkout service has a CPU limit, spends its budget in the first part of every tenth of a second, and is paused for the rest. The report job crossed its memory limit, and the kernel killed it. The kernel counted both events, in files that nobody opened.

Those files belong to control groups, or cgroups. Memory and CPU limits of containers, and resource settings of systemd services, end up there. In this module you learn to find the right file, to read what it says, and to change the right limit. A wrong guess is expensive here: more memory does not help a service that is paused, and more CPU does not help one that was killed.

## 1. What a Control Group Does

A namespace changes what a process can see. A [cgroup](https://man7.org/linux/man-pages/man7/cgroups.7.html) limits and counts what it can use. A container needs both. With namespaces alone, a process has a private view of the machine and can still take all of its memory.

Cgroups form a tree. Every process is in exactly one cgroup, and a child process starts in the cgroup of its parent. The tree is visible as directories below `/sys/fs/cgroup`. Each directory is one cgroup, and the files in it are its settings and counters.

```mermaid
graph TD
    Root["/ (root)"]

    Root --> System["system.slice<br>services"]
    Root --> User["user.slice<br>login sessions"]
    Root --> Kubepods["kubepods.slice<br>Pods, on a Kubernetes node"]

    System --> SSHD["ssh.service<br>memory.max = 512 MB"]
    System --> Docker["docker.service<br>memory.max = 2 GB"]

    User --> Dots["..."]

    Kubepods --> Burstable["kubepods-burstable.slice"]
    Kubepods --> PodXYZ["one slice for each<br>Guaranteed Pod"]

    Burstable --> PodABC["one slice for each<br>Burstable Pod"]
```

The diagram shows an example. The names come from systemd, which creates these groups at boot, and the two memory values are invented.

The kernel part that manages one kind of resource is called a controller. The important question about each controller is what a workload feels when it reaches the limit:

| Resource | Controller | Main files | What happens at the limit |
|----------|------------|------------|---------------------------|
| CPU time | `cpu` | `cpu.max`, `cpu.weight`, `cpu.stat` | The processes are **slowed down**: they wait for their next turn. |
| Memory | `memory` | `memory.max`, `memory.current`, `memory.events` | The kernel frees what it can. If that is not enough, a process is **killed**. |
| Processes and threads | `pids` | `pids.max`, `pids.current`, `pids.events` | A new process or thread is **refused**. Existing ones continue. |
| Disk I/O | `io` | `io.max`, `io.weight`, `io.stat` | Reads and writes are **slowed down**. |
| Which CPUs | `cpuset` | `cpuset.cpus` | The processes run only on the listed CPUs. |

Slowed down, killed, refused: these three words will guide every diagnosis below. This module practises the first three rows. An I/O limit works like a CPU quota, but [it is set for one device at a time](https://docs.kernel.org/admin-guide/cgroup-v2.html#io-interface-files), so its value depends on your disk.

### Worked Example: Find the Cgroup of a Process

You never have to guess the path. The kernel tells you:

```bash
cat /proc/self/cgroup
```

`self` is the process that reads the file, here `cat`. It has the same cgroup as your shell. In a login session on Ubuntu the line looks like this:

```text
0::/user.slice/user-1000.slice/session-3.scope
```

On cgroup v2 there is one line, and it starts with `0::`. The rest is the path below `/sys/fs/cgroup`. Put the two parts together and look into the directory:

```bash
CG=/sys/fs/cgroup$(cut -d: -f3- /proc/self/cgroup)
echo "$CG"
ls "$CG"
cat "$CG/memory.current" "$CG/pids.current"
```

The last command prints how many bytes of memory and how many processes and threads this group uses now.

Two properties of the tree cause most surprises:

- **A limit covers everything below it.** If a slice may use 1 GB, then all services in it share 1 GB, whatever their own files say. The effective limit of a process is the tightest one on the way from its group to the root. So a look at one directory is not enough: climb the tree.
- **A file exists only if the controller is switched on for that group.** The parent decides this [in its file `cgroup.subtree_control`](https://docs.kernel.org/admin-guide/cgroup-v2.html#controlling-controllers). If `cpu.max` is missing in a directory, that group has no CPU limit of its own. The root directory has no `memory.max` and no `cpu.max` at all, because the root cannot be limited.

> **Pause and predict:** A shell runs in a cgroup with a memory limit of 100 MB. It starts a program in the background, and then you close the shell. Does the limit still apply to the program?

<details>
<summary>Check your prediction</summary>

Yes, as long as the program runs. It got its cgroup when it was created, and it stays there until somebody moves it. A process that cannot write to the cgroup files cannot leave on its own. This differs from `ulimit` in the shell, which limits each process separately: ten children may then use ten times as much. A cgroup limits the sum. The program cannot escape by starting children or by losing its parent. That is why systemd can stop a service completely, with all processes that it ever started.
</details>

## 2. Version 1 and Version 2

This module teaches cgroup v2. You still need to recognize version 1, because old tools and old answers on the internet refer to its files.

In v1, each controller had a tree of its own. One process could be in one group for CPU and in another one for memory.

```mermaid
graph LR
    Root["/sys/fs/cgroup/"]

    Root --> CPU["cpu/ (CPU hierarchy)"]
    Root --> Memory["memory/ (Memory hierarchy)"]
    Root --> PIDs["pids/ (PIDs hierarchy)"]

    CPU --> CPUDocker["docker/"]
    CPUDocker --> CPUCont["container1/"]

    Memory --> MemDocker["docker/"]
    MemDocker --> MemCont["container1/"]

    PIDs --> PIDDocker["docker/"]
    PIDDocker --> PIDCont["container1/"]
```

In v2 there is one tree. A process has one path, and all files are in the same directory.

```mermaid
graph LR
    Root["/sys/fs/cgroup/"]

    Root --> Slice["system.slice/"]
    Slice --> Container["docker-1a2b3c.scope/ (one container)"]

    Container --> CPU["cpu.max (CPU limit)"]
    Container --> Mem["memory.max (memory limit)"]
    Container --> PIDs["pids.max (process limit)"]
```

One command tells you which version a machine uses:

```bash
stat -fc %T /sys/fs/cgroup
```

`cgroup2fs` means v2. `tmpfs` means v1, alone or mixed with v2.

| Question | v1 | v2 |
|----------|----|----|
| How many trees? | One for each controller | One |
| Current memory use | `memory.usage_in_bytes` | `memory.current` |
| Memory limit | `memory.limit_in_bytes` | `memory.max` |
| CPU quota | `cpu.cfs_quota_us` and `cpu.cfs_period_us` | `cpu.max` |
| CPU priority | `cpu.shares`, default 1024 | `cpu.weight`, default 100 |
| Pressure files in each group | No | `cpu.pressure`, `memory.pressure`, `io.pressure` |
| Devices, network priority | Controllers with files | [eBPF programs](https://docs.kernel.org/admin-guide/cgroup-v2.html#device-controller), no files |

> **Snapshot — as of 2026-12. Verify before you rely on it.** Kubernetes [deprecated cgroup v1 in version 1.35](https://kubernetes.io/docs/concepts/architecture/cgroups/#deprecation-of-cgroup-v1). Since then the kubelet does not start on a v1 node unless an administrator sets [`failCgroupV1: false`](https://kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/). systemd [removed its support for v1 in version 258](https://github.com/systemd/systemd/releases/tag/v258). Ubuntu 24.04 has version 255 and uses v2 by default. Ubuntu 26.04 has version 259, so v1 is no longer an option there.

The danger of an old tool is not always an error message. A script that hides errors and prints `0` for a missing file reports a healthy machine. So check what a monitoring agent reads before you upgrade a node, not after.

## 3. Setting Limits Without Fighting systemd

A limit is only a number in a file, so you could write it yourself. On a machine with systemd this is usually wrong. systemd creates the groups for services and sessions, and it assumes that [each group has a single writer](https://systemd.io/CGROUP_DELEGATION/). A value that you write into the group of a service can be overwritten, and it is gone after a restart of the service.

So ask systemd. Its [resource properties](https://man7.org/linux/man-pages/man5/systemd.resource-control.5.html) correspond to cgroup files:

| systemd property | cgroup file | Example |
|------------------|-------------|---------|
| `MemoryMax=512M` | `memory.max` | `536870912` |
| `MemorySwapMax=0` | `memory.swap.max` | `0` |
| `CPUQuota=50%` | `cpu.max` | `50000 100000` |
| `CPUWeight=300` | `cpu.weight` | `300` |
| `TasksMax=100` | `pids.max` | `100` |

For a permanent service, put them into its unit. `sudo systemctl edit myapp.service` opens an editor for a small additional file. After you save it, restart the service:

```ini
[Service]
MemoryMax=512M
CPUQuota=50%
TasksMax=100
```

For an experiment, [`systemd-run`](https://man7.org/linux/man-pages/man1/systemd-run.1.html) starts a command as a temporary service, and `-p` sets a property. Start one that only sleeps, and compare what systemd says with what the kernel enforces. If you repeat this example after an interruption, first run `sudo systemctl stop cg-demo.service`, because a service with this name may still exist with its last setting:

```bash
sudo systemd-run --unit=cg-demo -p MemoryMax=256M sleep 600
systemctl show cg-demo.service -p MemoryMax -p ControlGroup
cat /sys/fs/cgroup/system.slice/cg-demo.service/memory.max
```

Both show 268435456 bytes, which is 256 MB. This module counts like systemd, in steps of 1024: 1 MB is 1,048,576 bytes. Kubernetes writes the same amount as `1Mi`. Now change the limit while the service runs:

```bash
sudo systemctl set-property --runtime cg-demo.service MemoryMax=128M
cat /sys/fs/cgroup/system.slice/cg-demo.service/memory.max
```

The process was not restarted, and the kernel already uses the new value. This service is temporary, so the change disappears together with it:

```bash
sudo systemctl stop cg-demo.service
```

For a permanent service, `set-property` is useful in an incident, and it has a trap. **Without `--runtime`, it also [stores the change on disk](https://man7.org/linux/man-pages/man1/systemctl.1.html), and the change survives a reboot.** The unit file still shows the old number. `systemctl cat myapp.service` prints the unit together with all such additions, and `sudo systemctl revert myapp.service` removes them.

Container runtimes need groups of their own below a service. For this case systemd can hand over a part of the tree. The property is called `Delegate=yes`, and you use it in Task 5.

> **Pause and predict:** A service has `MemoryMax=2G`. Its slice has `MemoryMax=1G`. An engineer runs `systemctl set-property` and raises the service to 4 GB. What changes for the service?

<details>
<summary>Check your prediction</summary>

Nothing. The slice allowed 1 GB before, and it allows 1 GB now. The file of the service shows 4 GB, so a quick look even seems to confirm that the change worked. The service must share the 1 GB with everything else in the slice. The limit to change, or to respect, is the one of the slice.
</details>

## 4. Memory: Freed First, Then Killed

`memory.max` is the hard limit. When a group reaches it, the kernel does not kill at once. It [first tries to free memory of this group](https://docs.kernel.org/admin-guide/cgroup-v2.html#memory-interface-files). Only if that is not enough does the out-of-memory (OOM) killer end a process in the group.

```mermaid
flowchart LR
    subgraph Container_Memory ["Container memory (memory.max = 512 MB)"]
        direction LR
        U["Used: 400 MB"] --- A["Available: 112 MB"]
    end
    Container_Memory --> Reclaim["Usage reaches 512 MB:<br/>the kernel frees file cache<br/>and may use swap"]
    Reclaim -->|enough freed| Go["The workload continues"]
    Reclaim -->|not enough| OOM["OOM KILL"]

    style U fill:#ff9999,stroke:#333,stroke-width:2px,color:#111
    style A fill:#99ff99,stroke:#333,stroke-width:2px,color:#111
    style OOM fill:#ff4444,color:#111,stroke:#333,stroke-width:2px
```

What can the kernel free? That depends on the kind of memory, and `memory.stat` shows the kinds:

| Key in `memory.stat` | What it is | Can the kernel take it back? |
|----------------------|------------|------------------------------|
| `anon` | Data of the program: heap and stacks | Only by moving it to swap |
| `file` | Contents of files, kept in memory. **Includes `shmem`.** | Unchanged copies of files on a disk: yes, at once. Changed data: only after it is written to the disk |
| `shmem` | Shared memory and files on a `tmpfs`, such as `/dev/shm` | Only by moving it to swap |
| `kernel` | Memory that the kernel needs for this group | Partly |

So `memory.current` close to `memory.max` is not an alarm by itself. A program that reads large files fills its group with cache, and the kernel drops that cache when somebody needs the space. High `anon` near the limit is the dangerous case.

Swap matters too. If the machine has swap, a group at its memory limit can move data there, and it becomes slow instead of being killed. `memory.swap.max` limits this. In Kubernetes, containers [do not use swap by default](https://kubernetes.io/docs/concepts/cluster-administration/swap-memory-management/). The examples here set `MemorySwapMax=0` to get the same behavior on every machine. The test machine has swap, and without this setting the program below was not killed: it printed `done`.

### Worked Example: A Kill and Its Traces

This program asks for 256 MB in a group that may use 64 MB. `--wait` waits for the end, `--pipe` connects the output to your terminal, and `--collect` removes the service afterwards even if it failed:

```bash
sudo systemd-run --wait --pipe --collect -p MemoryMax=64M -p MemorySwapMax=0 \
  python3 -c 'data = b"x" * (256 << 20); print("done")'
```

`done` never appears. systemd reports the end of the service:

```text
Finished with result: oom-kill
Main processes terminated with: code=killed/status=KILL
Service runtime: 46ms
CPU time consumed: 43ms
Memory peak: 64.0M
Memory swap peak: 0B
```

The program could not catch this, write a last log line or clean up, because the kernel sends [`SIGKILL`](https://man7.org/linux/man-pages/man7/signal.7.html). A log that stops without an error is typical. The kernel, however, wrote down what it did:

```bash
sudo journalctl -k -g 'Memory cgroup out of memory' -n 1 --no-pager
```

```text
Dec 23 02:38:08 lab kernel: Memory cgroup out of memory: Killed process 18608 (python3) total-vm:280496kB, anon-rss:65308kB, ...
```

`Memory cgroup out of memory` means that a group reached its limit. The machine as a whole may have had plenty of free memory. Without the words `Memory cgroup`, the line means that the whole machine ran out.

The second trace is the file `memory.events` in the group. Its line `oom_kill` counts the processes that were killed. It counts every kill, [whichever limit caused it](https://docs.kernel.org/admin-guide/cgroup-v2.html#memory-interface-files): the limit of this group, the limit of a parent, or the end of the machine's memory. The counter tells you that a process of this group, or of a group below it, was killed. The kernel log tells you which limit was reached. For each kill it has one record that names both sides:

```bash
sudo journalctl -k -g 'oom-kill:' -n 1 --no-pager |
  grep -oE '(oom_memcg=[^,]*|global_oom),task_memcg=[^,]*,task=[^,]*,pid=[0-9]+'
```

```text
oom_memcg=/system.slice/run-u23.service,task_memcg=/system.slice/run-u23.service,task=python3,pid=18608
```

`task_memcg` is the group of the process that was killed, and the PID is the one from the line above. `oom_memcg` is the group whose limit was reached. Here both are the same. If `oom_memcg` is a parent, the limit of that parent decided. If the record says `global_oom` in its place, the whole machine ran out of memory.

This command prints only the last kill. In an incident there may be several, so give `journalctl` the time with `--since` and `--until`, leave out `-n 1`, and take the record whose `task_memcg` is the path of your workload. If there is none, you do not know the limit yet.

The counter disappears with the group, so read it while the service still exists. The log stays.

> **Pause and predict:** A Java service has a memory limit of 2 GB, and its heap is limited to 2 GB with `-Xmx2g`. It starts without a problem. Is the configuration safe?

<details>
<summary>Check your prediction</summary>

No. `-Xmx` limits [only the heap](https://docs.oracle.com/en/java/javase/21/docs/specs/man/java.html). Thread stacks, compiled code, buffers outside the heap and the kernel's memory for this process are charged to the group as well. At the start the heap is small, so nothing happens. Under load the heap grows toward its own limit, and the sum crosses 2 GB before the heap is full. The service may therefore run for days and die at the first peak. The question is not "does the heap fit?" but "does everything fit at the worst normal moment?" Measure it: `memory.peak` holds the highest use since the group was created.
</details>

A second limit, `memory.high`, [slows a group down instead of killing it](https://docs.kernel.org/admin-guide/cgroup-v2.html#memory-interface-files): above this value the kernel makes the processes wait while it frees memory. The kernel documentation recommends it when something watches the group and can react.

## 5. CPU: A Budget and a Priority

Two different files control CPU time, and people confuse them often.

**The quota, `cpu.max`,** is a hard budget for each period. `50000 100000` means that the group may use 50 ms of CPU time in every 100 ms. When the budget is gone, all processes of the group [wait until the next period starts](https://docs.kernel.org/scheduler/sched-bwc.html). They wait even if every CPU of the machine is idle.

```mermaid
flowchart LR
    subgraph CFS_Bandwidth ["One busy thread, cpu.max = 50000 100000"]
        direction LR
        Start["Time: 0 ms"] --> R["Running (50 ms)"]
        R --> T["Throttled (50 ms)"]
        T --> End["Time: 100 ms"]
    end
    CFS_Bandwidth --> Note["Next period: a new budget of 50 ms"]

    style R fill:#99ff99,stroke:#333,stroke-width:2px,color:#111
    style T fill:#ff9999,stroke:#333,stroke-width:2px,color:#111
```

The budget counts the CPU time of all threads together. With one busy thread, 50 ms last for half of the period. With four busy threads on four CPUs, the same 50 ms are gone after 12.5 ms, and the group stands still for 87.5 ms. A request that arrives in that pause waits, although the average CPU use looks harmless.

**The weight, `cpu.weight`,** is a priority. It takes effect only when processes compete for the same CPU. Then the time is divided in proportion to the weights of the groups at the same level of the tree. If nobody else wants the CPU, a group with a small weight can use all of it.

| | Quota (`cpu.max`) | Weight (`cpu.weight`) |
|---|---|---|
| Question it answers | How much at most? | Who first, when it is busy? |
| Effect on an idle machine | Still limits | None |
| Typical damage | Pauses, slow answers | Too little time next to a heavy neighbor |
| systemd | `CPUQuota=50%` | `CPUWeight=300` |
| Kubernetes | CPU limit | CPU request |

### Worked Example: Make Throttling Visible

`sha1sum /dev/zero` calculates without end and keeps one CPU busy. Let it run for five seconds with a budget of 20 % of one CPU, and read the counters of the group at the end:

```bash
sudo systemd-run --wait --pipe --collect -p CPUQuota=20% bash -c '
  timeout 5 sha1sum /dev/zero
  cd "/sys/fs/cgroup$(cut -d: -f3- /proc/self/cgroup)"
  cat cpu.max
  grep -E "usage_usec|nr_periods|nr_throttled|throttled_usec" cpu.stat'
```

On the test machine:

```text
20000 100000
usage_usec 988183
nr_periods 51
nr_throttled 49
throttled_usec 3918179
```

Read it from top to bottom. The group used about one second of CPU time in five seconds. There were about 50 periods of 100 ms, and the group was paused in nearly all of them. It spent about four seconds in pauses. Nothing failed, nothing was logged, and the program knows nothing about it.

`nr_throttled` alone is only a count since the group was created. Read it twice, a few seconds apart, and compare it with `nr_periods`. If the group was throttled in most of the new periods, and answers are slow at the same time, the quota is a likely cause.

The counter belongs to the group that has the quota. If the quota of a **parent** is used up, [the child must wait too](https://docs.kernel.org/scheduler/sched-bwc.html#hierarchical-considerations), even if it has no quota or has some budget left. Its own `nr_throttled` can stay at 0 all the time: on the test machine, a parent with a quota of 20 % was throttled in 60 of 60 periods, and its busy child counted none.

A counter of a parent shows only that the shared budget was used up, perhaps by a neighbor. Whether your service had to wait shows the file [`cpu.pressure`](https://docs.kernel.org/accounting/psi.html) in its own group: the number after `total=` grows while its processes want the CPU and do not get it. If it stands still while the service is slow, the service waits for something else. So before you exclude throttling, read `cpu.stat` in every directory up to the root, as you do for limits.

> **Pause and predict:** A batch job runs alone on a machine at night. You want it to finish early, but it must not disturb the web server during the day. Do you give it a quota or a weight?

<details>
<summary>Check your prediction</summary>

A weight, lower than the one of the web server. At night the job has no competition and uses all CPU time that it can get. During the day the web server gets the larger share whenever both want the CPU. A quota would also protect the web server, but it would slow the job down at night for no reason. A quota is right when the amount itself matters, for example when customers pay for a fixed share or when you want test results that do not depend on neighbors.
</details>

## 6. Processes: Refused, Not Killed

`pids.max` limits the number of processes and threads in a group. Its purpose is to contain programs that start more and more processes until the machine cannot start any. When the group is full, the system calls that create a process or thread [fail with `EAGAIN`](https://docs.kernel.org/admin-guide/cgroup-v2.html#pid-interface-files). Everything that already runs continues.

Here, a program tries to start six threads in a group that may hold five tasks. Its own main thread counts as the first one:

```bash
sudo systemd-run --wait --pipe --collect -p TasksMax=5 python3 -c '
import threading, time
try:
    for n in range(6):
        threading.Thread(target=time.sleep, args=(1,)).start()
except RuntimeError as error:
    print(n, "threads started, then:", error)
group = open("/proc/self/cgroup").read().strip().split("::")[1]
print(open("/sys/fs/cgroup" + group + "/pids.events").read())'
```

```text
4 threads started, then: can't start new thread
max 1
```

The message names no reason, and that is typical. Other programs print `Resource temporarily unavailable`, which is the text of `EAGAIN`. Some exit, some try again, and some continue without a worker that they need. The proof is in `pids.events`: the line `max` counts how often the limit refused something.

The same error can come from other limits, such as the [limit on processes for each user](https://man7.org/linux/man-pages/man2/fork.2.html). If `max` stays at 0 in the group and in its parents, look there.

## 7. From Kubernetes YAML to Cgroup Files

Kubernetes has no resource control of its own. The kubelet and the container runtime [translate requests and limits into cgroup files](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/#how-pods-with-resource-limits-are-run), and the kernel does the rest.

```yaml
resources:
  requests:        # used to choose a node
    memory: "64Mi"
    cpu: "250m"
  limits:          # enforced by the kernel
    memory: "128Mi"
    cpu: "500m"
```

| Setting | Used by the scheduler | cgroup file | What the container feels |
|---------|-----------------------|-------------|--------------------------|
| CPU request | Yes | `cpu.weight` | Its share when the node is busy |
| CPU limit | No | `cpu.max` | Pauses |
| Memory request | Yes | None by default | Nothing directly; it matters for eviction |
| Memory limit | No | `memory.max` | OOM kill |

CPU limits are easy to calculate, because `1000m` is one CPU:

| CPU limit | Meaning | `cpu.max` |
|-----------|---------|-----------|
| `100m` | 0.1 CPU | `10000 100000` |
| `500m` | half a CPU | `50000 100000` |
| `1` | one CPU | `100000 100000` |
| `2` | two CPUs | `200000 100000` |

> **Snapshot — as of 2026-12. Verify before you rely on it.**
>
> - **CPU request to weight:** the container runtime does this calculation, and [the formula changed in runc 1.3.2 and crun 1.23](https://kubernetes.io/blog/2026/01/30/new-cgroup-v1-to-v2-cpu-conversion-formula/). A request of one CPU became weight 39 before and becomes about 100 now. Compare nodes by the file, not by the YAML.
> - **Memory request:** the kubelet can also set `memory.high`, `memory.min` and `memory.low`. The feature is [enabled by default since Kubernetes 1.37](https://kubernetes.io/docs/concepts/workloads/pods/pod-qos/#memory-qos-with-cgroup-v2), but it changes nothing until an administrator configures it.
> - **Resources of the whole Pod:** a Pod can also set requests and limits once for all its containers, in `spec.resources`. This is [stable since Kubernetes 1.38](https://kubernetes.io/docs/concepts/workloads/pods/pod-qos/#guaranteed). The limit applies to the group of the Pod, so its containers share that amount, and these values then decide the quality of service class.
> - **Process limit:** the kubelet sets `pids.max` for each Pod from its own setting `podPidsLimit`. A [limit in the Pod itself](https://kubernetes.io/docs/concepts/policy/pid-limiting/#per-pod-pid-limits) is an alpha feature of version 1.38 and off by default.

On a node, the groups of the Pods form a tree of their own. With the systemd driver, which is [the recommended setting on machines with systemd](https://kubernetes.io/docs/setup/production-environment/container-runtimes/#cgroup-drivers), it looks like this:

```mermaid
graph TD
    Root["/sys/fs/cgroup/kubepods.slice/"]

    Root --> Burstable["kubepods-burstable.slice/ (Burstable Pods)"]
    Root --> BestEffort["kubepods-besteffort.slice/ (BestEffort Pods)"]
    Root --> Guaranteed["kubepods-pod&lt;uid&gt;.slice/ (each Guaranteed Pod, directly under kubepods)"]

    Burstable --> B_Pod["kubepods-burstable-pod&lt;uid&gt;.slice/ (one Pod)"]
    B_Pod --> B_Container["cri-containerd-&lt;id&gt;.scope/ (one container)"]

    BestEffort --> BE_Dots["..."]
    Guaranteed --> G_Dots["..."]
```

### Two Ways to Lose a Container

A container can disappear for two reasons that look alike in a dashboard:

- **OOM kill.** The kernel killed the container. In most cases it reached **its own** memory limit, but the limit of the Pod or the end of the node's memory can also be the cause. The kernel log of the node tells them apart, as in section 4. Kubernetes shows the reason `OOMKilled` and the exit code 137, which is 128 plus 9, the number of `SIGKILL`. On cgroup v2 the kernel [kills all processes of the container together](https://kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/), unless the kubelet is configured otherwise.
- **Eviction.** The **node** is short of memory. The kubelet ends whole Pods. It [looks first for Pods that use more than their request](https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#pod-selection-for-kubelet-eviction), then at their priority, then at how far they are above the request. The Pod has the status reason `Evicted`.

The repairs are different. A higher limit helps against a kill by that limit, and does nothing against an eviction. An honest request helps against an eviction, and does nothing for a container that is larger than its limit.

Kubernetes also puts every Pod into a [quality of service class](https://kubernetes.io/docs/concepts/workloads/pods/pod-qos/). `Guaranteed` means that every container has CPU and memory limits, and requests equal to them. `BestEffort` means that nothing is set. Everything else is `Burstable`. The class summarizes your settings; the kubelet does not use the class itself to order evictions, but use compared with the request.

### Optional Worked Example: Read the Files of a Pod

This part creates a cluster of its own, and it needs Docker, `kubectl` and `kind`. Do not use a cluster that already exists. Without these tools, read the output and continue with section 8.

```bash
kind create cluster --name kubedojo-cgroups --wait 120s
```

If `kind` answers that nodes already exist for this name, you probably stopped in the middle of an earlier attempt. Run the removal at the end of this example, and create the cluster again. All commands below name the cluster with `--context`, so they cannot reach another one.

Save this as `kubedojo-cgroups.yaml`:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: app
spec:
  containers:
    - name: app
      image: busybox:1.37
      command: ["sleep", "4242"]
      resources:
        requests: {cpu: 250m, memory: 64Mi}
        limits: {cpu: 500m, memory: 128Mi}
---
apiVersion: v1
kind: Pod
metadata:
  name: hungry
spec:
  restartPolicy: Never
  containers:
    - name: app
      image: busybox:1.37
      command: ["tail", "/dev/zero"]   # collects an endless line in memory
      resources:
        limits: {cpu: 500m, memory: 64Mi}
```

A container on a v2 node sees its own cgroup as `/sys/fs/cgroup`, so you can read the limits from inside:

```bash
kubectl --context kind-kubedojo-cgroups apply -f kubedojo-cgroups.yaml
kubectl --context kind-kubedojo-cgroups wait --for=condition=Ready pod/app --timeout=120s
kubectl --context kind-kubedojo-cgroups exec app -- sh -c 'cd /sys/fs/cgroup && head memory.max cpu.max cpu.weight'
```

```text
==> memory.max <==
134217728

==> cpu.max <==
50000 100000

==> cpu.weight <==
35
```

The second Pod shows the kill as Kubernetes reports it:

```bash
kubectl --context kind-kubedojo-cgroups wait --for=jsonpath='{.status.phase}'=Failed pod/hungry --timeout=120s
kubectl --context kind-kubedojo-cgroups get pod hungry \
  -o jsonpath='{.status.containerStatuses[0].state.terminated.reason} {.status.containerStatuses[0].state.terminated.exitCode} {.status.qosClass}{"\n"}'
```

It prints `OOMKilled 137 Guaranteed`. The class may surprise you: the manifest sets only limits, and Kubernetes copies a limit to the request if the request is missing.

A process in a container is an ordinary process on its node. So the method from section 1 also works there. With `kind`, the node is a container on your machine, and you can do it from your own shell:

```bash
PID=$(pgrep -x -f 'sleep 4242')
cat "/proc/$PID/cgroup"
```

The long path contains the slices from the diagram, with `kubelet` in front of the names, because `kind` puts its Pods below a group of their own. When you are done, or if you stopped somewhere in this example, remove the cluster and the file. Both commands also work a second time:

```bash
kind delete cluster --name kubedojo-cgroups
rm -f kubedojo-cgroups.yaml
```

## 8. Patterns, Anti-Patterns and Decisions

### Pattern: Symptom, Counter, Limit

Name the symptom first: killed, slowed down or refused. Read the counter that belongs to it. Change a limit only when the counter grows. This order takes a minute and prevents the usual reflex of raising everything.

### Pattern: Measure, Then Add a Reserve

For memory, load the service as on its worst normal day, read `memory.peak`, and add a reserve for the unknown. For CPU, compare `nr_throttled` with `nr_periods` during the same load. Repeat the measurement after a new version of the program or its runtime.

### Pattern: CPU Requests Everywhere, CPU Limits on Purpose

A request reserves a share and costs nothing on an idle node. A limit also acts on an idle node. Services that must answer quickly often work better without a CPU limit, if all their neighbors have honest requests. Keep limits where a fixed amount is the goal: for foreign code, for paid shares, for repeatable tests. The price of missing limits is that a service can become used to spare CPU time that is gone on a busier day.

### Anti-Pattern: A Limit Copied From a Template

A number that nobody measured is wrong in one of two directions. Too low, it pauses or kills a healthy service. Too high, it protects nobody. Write next to each limit where the number comes from.

### Anti-Pattern: An Alarm on Memory Use Alone

"90 % of the memory limit" is normal for a program that works with files. Such an alarm teaches people to ignore it. Watch `oom_kill` in `memory.events`, and `anon` plus `shmem` compared with the limit.

### Decision Framework

```mermaid
flowchart TD
    Symptom["A workload misbehaves"] --> Schedule{"Pod pending?"}
    Schedule -->|Yes| Request["Compare requests with free capacity"]
    Schedule -->|No| Killed{"Did it end<br/>without an error?"}
    Killed -->|"OOMKilled, or oom_kill grows"| Boundary{"What does the kernel's record<br/>of this kill say?"}
    Boundary -->|"oom_memcg"| MemFiles["The limit of that group, its own or a parent:<br/>memory.max, memory.peak, memory.stat"]
    Boundary -->|"global_oom"| NodeMem["Not a cgroup limit:<br/>find what filled the machine"]
    Killed -->|"Evicted"| QoS["Node was full:<br/>compare use with the memory request"]
    Killed -->|No| CPU{"Slow while nr_throttled grows<br/>in the group or in any parent?"}
    CPU -->|Yes| CPUFiles["Candidate: the quota of that group.<br/>Does cpu.pressure of the workload<br/>grow at the same time?"]
    CPUFiles -->|Yes| CPUFix["Decide about cpu.max of that group"]
    CPUFiles -->|No| Other
    CPU -->|"No, at no level"| Refused{"Cannot start<br/>processes or threads?"}
    Refused -->|"Yes, pids.events max grows"| Pids["Process limit: pids.max"]
    Refused -->|No| Other["Probably not a cgroup limit:<br/>application, network, disk"]
```

| Change | Choose it when | Price |
|--------|----------------|-------|
| Raise a memory limit | The kernel's record of the kill names the group of this limit, and the use is legitimate | Fewer workloads fit on a node; a leak is hidden for longer |
| Raise the memory request | The workload normally uses more than its request | The scheduler reserves more, so you may need more nodes |
| Remove or raise the CPU limit | Throttling, waiting in `cpu.pressure` and slow answers occur together | The workload can take spare CPU time from others |
| Keep the CPU limit | The amount itself matters | Pauses under load |
| Raise the process limit | `pids.events` grows, and the number of threads is intended | A runaway program does more damage before it stops |
| Change the program | `memory.stat` or a profile shows waste | Takes development time, but removes the cause |

## Did You Know?

- **One write ends a whole group.** Writing `1` to [`cgroup.kill`](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files) sends `SIGKILL` to every process in the group and below it, even if they start new processes at that moment.
- **The kernel measures waiting time.** The files `cpu.pressure`, `memory.pressure` and `io.pressure` show [how much time processes lost because a resource was short](https://docs.kernel.org/accounting/psi.html). They can show trouble before a counter for kills moves.
- **Memory does not move with a process.** If you move a process to another cgroup, the memory that it already uses [stays charged to the old one](https://docs.kernel.org/admin-guide/cgroup-v2.html#memory-ownership). Set limits before a program starts, not afterwards.
- **Version 1 grew without a plan.** The first cgroups appeared in Linux 2.6.24, and controllers were added [largely without coordination](https://man7.org/linux/man-pages/man7/cgroups.7.html). The memory, I/O and process controllers of v2 followed in Linux 4.5.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Reading only the group of the service | Its file shows a comfortable number | Climb to the root and take the tightest limit |
| Taking `memory.current` near the limit for a leak | The number includes file cache | Read `anon` and `shmem` in `memory.stat` |
| Raising the memory limit after every lost Pod | "Pod gone" looks like one problem | Tell `OOMKilled` from `Evicted`, and for a kill find its record in the kernel log |
| Blaming the network because the node is idle | A quota also acts on an idle machine | Compare `nr_throttled` with `nr_periods`, in the group and in its parents |
| Treating `Resource temporarily unavailable` as a lack of memory | The message is vague | Read `pids.events` |
| Using `set-property` without `--runtime` in an incident | It looks like a temporary change | Add `--runtime`, or put the setting into the unit and document it |
| Taking `dmesg: ... Operation not permitted` for "no kill was logged" | On Ubuntu, `dmesg` needs `sudo` | Use `sudo journalctl -k`, which also searches by text and time |
| Writing files directly into groups that systemd manages | It works at first | Use properties, or a service with `Delegate=yes` |

## Quiz

<details>
<summary>A database Pod has a memory request of 4Gi and a limit of 8Gi. It normally uses 6Gi. During a launch, the node reports memory pressure. A colleague wants to raise the limit to 12Gi "so that it survives". Does this help? What do you change?</summary>

It does not help. The Pod is 2Gi below its limit, so no OOM kill in its own group is near. The danger is eviction: the node is short of memory, and the kubelet looks first at Pods that use more than their request. This Pod is 2Gi above it. A higher limit would even allow the Pod to use more of the memory that is short. Raise the request to what the database really needs, at least 6Gi plus a reserve. The scheduler then places it on a node that has this memory. If the database is more important than its neighbors, a higher Pod priority helps in addition.
</details>

<details>
<summary>An API runs eight busy worker threads. Its Pod has <code>limits.cpu: "2"</code> on a node with 16 CPUs, of which 70 % are idle. Some answers take 80 ms longer than usual. Can the CPU limit cause this? Calculate it, and name the evidence that would refute you.</summary>

Yes. The limit allows 200 ms of CPU time in each period of 100 ms. Eight busy threads use 8 ms of CPU time in each millisecond, so the budget is gone after 25 ms. Then the whole group waits for up to 75 ms. A request that arrives in this pause gets its answer that much later. The idle CPUs do not help, because the budget belongs to the group and not to the machine. The evidence is `cpu.stat` of the container. If `nr_throttled` does not grow there while the slow answers occur, the limit of this container is not the cause; then read the groups above it, because a parent with a quota pauses it as well. If a parent counts pauses, `cpu.pressure` of the container shows whether it had to wait. If no level counts pauses, throttling is excluded. If the counter of the container grows with nearly every period, raise or remove the limit, or start fewer worker threads.
</details>

<details>
<summary>A systemd service has <code>MemoryMax=2G</code>. The kernel log shows that it was killed at about 1 GB, with the words <code>Memory cgroup out of memory</code>. The machine had 20 GB free. Where do you look?</summary>

One level higher. The words `Memory cgroup` say that the limit of a group was reached, not the end of the machine's memory. The group of the service allows 2 GB, so the limit belongs to a parent, probably its slice. Read the path with `systemctl show -p ControlGroup`, then `memory.max` in every directory up to the root. Also check what else runs in that slice, because all of its members share the limit: a neighbor may use most of it. The repair belongs to the slice or to the neighbor. Raising the 2 GB would change nothing.
</details>

<details>
<summary>After an upgrade to Ubuntu 26.04, a monitoring agent reports 0 bytes of memory for every container. It reads <code>/sys/fs/cgroup/memory/.../memory.usage_in_bytes</code>. The vendor suggests a boot parameter that brings back the old hierarchy. What happened, and what do you think of the suggestion?</summary>

The agent expects cgroup v1, where the memory controller had a tree of its own. The upgraded machine has only v2. The file does not exist, and the agent hides the error behind a zero. The suggestion does not work here: systemd removed its support for v1 in version 258, and Ubuntu 26.04 has a newer one. It would also be the wrong direction on a Kubernetes node, because a current kubelet refuses to start on v1 by default. The agent needs a version that reads `memory.current` from the single tree. Until then, treat its zeros as missing data, and make sure that no alarm depends on them.
</details>

<details>
<summary>A Java service logs <code>unable to create native thread</code>. The team doubles its memory limit, and the message stays. <code>memory.events</code> shows <code>oom_kill 0</code>. Which file do you read next? What do you conclude if its counter is 0 as well?</summary>

Read `pids.events` in the group of the service and in its parents. A thread counts like a process. When `pids.max` is reached, the kernel refuses the new thread with `EAGAIN`, and the runtime reports this in its own words. If `max` in that file grows, compare `pids.current` with `pids.max`, and find out whether the number of threads is intended before you raise the limit. If the counter is 0 everywhere, no cgroup refused the thread. The same error can come from the limit on processes for each user or from limits of the whole machine, so continue there. The memory limit was never involved.
</details>

<details>
<summary>The unit file of a service says <code>MemoryMax=2G</code>. Nobody changed it. After every reboot the service runs with 512 MB, and it is killed at noon. How can this be, how do you prove it, and how do you repair it?</summary>

Somebody probably used `systemctl set-property` in an earlier incident, without `--runtime`. That command changes the running service and also stores the value in a separate file, which survives a reboot. `systemctl cat` prints the unit file together with all such additions, and the last value wins. `systemctl show -p MemoryMax` shows what is in effect. `systemctl revert` removes the stored change. Before you do that, find out why it was made: the 512 MB may have protected something else on the machine. Then put the correct number into the unit itself, where the next reader looks for it.
</details>

<details>
<summary>A job runs with a memory limit of 1 GB and without swap. It downloads a file of 3 GB to <code>/tmp</code>, at about 10 MB per second. On the old server it works. On the new one, with the same limit and more memory, the kernel kills it after about a third of the file. On the new server, <code>/tmp</code> is a <code>tmpfs</code>. Explain it.</summary>

On the old server the file is on a disk. The kernel keeps the new data in memory as file cache, writes it to the disk, which is much faster than the download, and can then drop it. The group stays below 1 GB. On the new server the file exists only in memory. It is counted as `shmem`, and there is no disk copy, so the kernel cannot drop it. After about 1 GB the group reaches its limit, and a process is killed. `memory.stat` shows the difference: a high `shmem` value in place of ordinary file cache. The repair is a directory on a disk, such as `/var/tmp`, and not a higher limit.
</details>

## Hands-On Exercise

You take over a machine that runs services of several teams. Some of them stop, some are slow, and nobody can say for certain which limits apply. In six tasks you find the limits that really apply, set your own, and prove from the kernel's counters what happened. At the end you decide about three containers.

Try each task before you open the hint. For every statement about a service, write down the file that proves it.

**Environment:** a disposable Ubuntu 24.04 or 26.04 virtual machine with `sudo`, at least 2 GB of memory and 1 GB of free disk space. Do not use a shared or production machine. Work in one terminal session, because later tasks reuse a variable and functions.

If you stopped in the middle of an earlier attempt, run [Clean Up](#clean-up) first. Then start here:

```bash
stat -fc %T /sys/fs/cgroup
if [ -f "${CGLAB:-}/.kubedojo-lab" ]; then echo "CGLAB is already set: $CGLAB (run Clean Up first)" >&2; false
elif tmp=$(mktemp -d /var/tmp/cgroup-lab.XXXXXX) && chmod 755 "$tmp" && cd -- "$tmp" && : > .kubedojo-lab; then CGLAB=$tmp; CG=cglab${CGLAB##*.}; unset tmp; echo "Lab directory: $CGLAB"
else [ -z "${tmp:-}" ] || rmdir -- "$tmp" 2>/dev/null; unset tmp CGLAB CG; false; fi
```

The first line of the output must be `cgroup2fs`. All services of this lab have names that start with `cglab`, and they run below one slice, `cglab.slice`. They stop by themselves after two hours at the latest, or when you stop the slice.

If you lose the terminal, open a new one, set `CGLAB` to the printed path, change into that directory, and start the current task again from its beginning. If a command then says that a unit already exists, run Clean Up and the block above, and repeat the task.

### Task 1: How Much May This Service Use?

The web team says: "Our service may use 400 MB. We set it ourselves." You want to see that for yourself.

<details>
<summary>Setup: it chooses the limits at random and does not print them</summary>

```bash
[ -f "${CGLAB:?run Setup first}/.kubedojo-lab" ] && ( set -e; CGLAB=${CGLAB%/}; CG=cglab${CGLAB##*.}; cd -- "$CGLAB"
sudo systemd-run --quiet --unit="$CG-web" --slice="$CG-team-web.slice" \
  -p MemoryMax=400M -p MemorySwapMax=0 -p TasksMax=50 sleep 7200
set -- $(shuf -e "$CG-team.slice" "$CG-team-web.slice") $(shuf -n 1 -e 90M 110M 130M)
sudo systemctl set-property --runtime "$1" MemoryMax="$3"
sudo systemctl set-property --runtime "$2" MemoryMax=300M
set --
)
```
</details>

**Goal:** Write a shell function `limits_of` that takes a process ID and prints every `memory.max`, `cpu.max` and `pids.max` from the group of that process up to the root. Use it for the main process of `cglab-web.service`. How much memory can the service really use, and which directory decides it? Then prove your answer with an experiment.

<details>
<summary>Hint 1: the way up</summary>

Section 1 shows how to get from a process to its directory. The parent of a cgroup is the parent directory, and `dirname` prints it. Stop when you reach `/sys/fs/cgroup`. Not every file exists in every directory, so test before you read.
</details>

<details>
<summary>Hint 2: the experiment</summary>

`systemctl show -p MainPID --value` prints the process ID. For the experiment, start a second temporary service in the same slice; the path of the group contains its name. Give it the same limit of 400 MB, and let it ask for 200 MB.
</details>

<details>
<summary>Solution</summary>

```bash
limits_of() {
  local dir f
  dir=/sys/fs/cgroup$(cut -d: -f3- "/proc/$1/cgroup") || return 1
  dir=${dir%/}
  while [ "$dir" != /sys/fs/cgroup ]; do
    echo "${dir#/sys/fs/cgroup}"
    for f in memory.max cpu.max pids.max; do
      if [ -r "$dir/$f" ]; then echo "    $f = $(cat "$dir/$f")"; fi
    done
    dir=$(dirname "$dir")
  done
}

[ -f "${CGLAB:?run Setup first}/.kubedojo-lab" ] && limits_of "$(systemctl show -p MainPID --value "cglab${CGLAB##*.}-web.service")"
```

Your directory and your values can differ, because the setup chose them. An example:

```text
/cglab.slice/cglab-team.slice/cglab-team-web.slice/cglab-web.service
    memory.max = 419430400
    pids.max = 50
/cglab.slice/cglab-team.slice/cglab-team-web.slice
    memory.max = 314572800
    pids.max = max
/cglab.slice/cglab-team.slice
    memory.max = 115343360
    pids.max = max
/cglab.slice
    memory.max = max
    cpu.max = max 100000
    pids.max = max
```

Three groups have a memory limit, and the smallest number wins. In this example it is 115343360 bytes, or 110 MB, in `cglab-team.slice`. The 400 MB of the service and the 300 MB of the other slice never take effect. Everything else that runs below the deciding directory shares its limit. The experiment confirms it:

```bash
[ -f "${CGLAB:?run Setup first}/.kubedojo-lab" ] && CGLAB=${CGLAB%/} &&
sudo systemd-run --wait --collect --slice="cglab${CGLAB##*.}-team-web.slice" \
  -p MemoryMax=400M -p MemorySwapMax=0 python3 -c 'data = b"x" * (200 << 20)'
```

The result is `oom-kill`, although 200 MB is only half of the limit of that service.
</details>

**Check:** read the kernel's record of this kill, as in section 4. `task_memcg` must end with the name that `systemd-run` printed after `Running as unit`; then you have the right record.

```bash
sudo journalctl -k -g 'oom-kill:' -n 1 --no-pager |
  grep -oE '(oom_memcg=[^,]*|global_oom),task_memcg=[^,]*,task=[^,]*,pid=[0-9]+'
```

If `oom_memcg` is the directory that you named, your answer is proved. If it is another one, climb the tree again. If nothing is printed, the experiment did not reach a limit: check in which slice you started it, and that it asks for more memory than the limit that you found. Newer versions of systemd can do the climbing for you: from version 256, the property `EffectiveMemoryMax` shows the tightest limit.

### Task 2: Three Programs, One Limit

Each of three programs handles 200 MB. Each runs in a group of its own that may use 64 MB of memory and no swap:

- **A** reads a file of 200 MB from the disk.
- **B** keeps 200 MB of data in its memory.
- **C** writes a file of 200 MB to `/dev/shm`.

First create the file for A. The kernel keeps new files in memory, so the second and third command write it to the disk and drop the copy. Otherwise A would find the file in memory, and its own group would not grow:

```bash
[ -f "${CGLAB:?run Setup first}/.kubedojo-lab" ] && cd -- "$CGLAB" &&
head -c 200M /dev/zero > big.bin &&
sync big.bin &&
dd if=big.bin iflag=nocache count=0 status=none
```

This function starts a command with the limits:

```bash
limited() {
  [ -f "${CGLAB:?run Setup first}/.kubedojo-lab" ] && CGLAB=${CGLAB%/} && CG=cglab${CGLAB##*.} && cd -- "$CGLAB" &&
  sudo systemd-run --wait --pipe --collect --slice="$CG.slice" -p User="$(id -un)" \
    -p MemoryMax=64M -p MemorySwapMax=0 "$@"
}
```

**Goal:** Write down for each program whether it survives, and why. Then run all three with `limited`. For A, `sha1sum` reads a whole file. For C, use `dd if=/dev/zero of=/dev/shm/cglab.bin bs=1M count=200 status=none`; the clean-up removes this file.

<details>
<summary>Hint 1: the question to ask</summary>

Do not ask how much a program handles. Ask what the kernel can take back when the group is full.
</details>

<details>
<summary>Hint 2: sort the memory</summary>

The table in section 4 lists four kinds of memory. Decide for each program which kind its 200 MB belong to.
</details>

<details>
<summary>Hint 3: the file of C</summary>

`findmnt /dev/shm` prints the kind of filesystem. Compare it with `findmnt -T "$CGLAB"`.
</details>

<details>
<summary>Solution</summary>

A survives, B and C do not:

```bash
limited sha1sum "$CGLAB/big.bin"
limited python3 -c 'data = b"x" * (200 << 20)'
limited dd if=/dev/zero of="/dev/shm/${CG:?run Setup first}.bin" bs=1M count=200 status=none
```

A finishes with `success`. B and C end with `oom-kill`.

A fills its group too, but with file cache. Each page is an exact copy of data on the disk, so the kernel can drop it and use the space for the next one. B holds `anon` memory, and without swap there is no other place for it. C only writes a file, which sounds harmless. But `/dev/shm` is a `tmpfs`: its files exist only in memory and count as `shmem`.

Would C survive if it wrote to the disk? Do not rely on it. The kernel can drop new data only after the disk has it. On the test machine, `dd` wrote 200 MB to the disk as fast as it could, under the same limit, and it was killed in each of eight attempts. A program that wrote about 10 MB per second survived, because the disk could keep up. If a job must write large files quickly, give it more memory.
</details>

**Check:** compare each prediction with the line `Finished with result`. Then look at A more closely. This reads the file again, and prints the counters before the group disappears:

```bash
[ -f "${CGLAB:?run Setup first}/.kubedojo-lab" ] && dd if="$CGLAB/big.bin" iflag=nocache count=0 status=none
limited bash -c '
  sha1sum "$0"
  cd "/sys/fs/cgroup$(cut -d: -f3- /proc/self/cgroup)"
  grep -E "^(max|oom_kill) " memory.events
  grep -E "^(anon|file|shmem) " memory.stat' "$CGLAB/big.bin"
[ -f "${CGLAB:?run Setup first}/.kubedojo-lab" ] && CGLAB=${CGLAB%/} && rm -f "/dev/shm/cglab${CGLAB##*.}.bin"
```

<details>
<summary>What these numbers tell you</summary>

A reached its limit too. `max` is above 0: so often the group was about to cross it. `oom_kill` is 0, because the kernel could make room each time. `file` is far larger than `anon`. Do not use the line `Memory peak` for this: for programs that ran less than a second, the test machine printed values that were far too small. If `max` is 0, the file was still in memory or the limit is missing: define the function again, and repeat the whole block.

On Ubuntu 26.04 `/tmp` is a `tmpfs` as well. That is why this lab keeps its files in `/var/tmp`.
</details>

### Task 3: The Same 25 Percent, Twice

Two batch jobs calculate without end on the same CPU. `taskset -c 0` keeps them on CPU 0, so that they have to compete:

```bash
[ -f "${CGLAB:?run Setup first}/.kubedojo-lab" ] && CGLAB=${CGLAB%/} && CG=cglab${CGLAB##*.} &&
sudo systemd-run --quiet --unit="$CG-low" --slice="$CG.slice" -p RuntimeMaxSec=7200 \
  taskset -c 0 sha1sum /dev/zero &&
sudo systemd-run --quiet --unit="$CG-high" --slice="$CG.slice" -p RuntimeMaxSec=7200 \
  taskset -c 0 sha1sum /dev/zero &&
cpu_share() {
  local f=/sys/fs/cgroup/$CG.slice/${1/cglab-/$CG-}.service/cpu.stat a b
  a=$(awk '$1 == "usage_usec" { print $2 }' "$f")
  sleep 5
  b=$(awk '$1 == "usage_usec" { print $2 }' "$f")
  echo "$1: $(( (b - a) / 50000 ))% of one CPU"
}
```

To measure both jobs in the same five seconds, run `cpu_share cglab-low & cpu_share cglab-high & wait`.

**Goal:** Work without restarting the jobs, and measure after each step.

1. Change one property so that `high` gets three times as much CPU time as `low`.
2. Stop `high`. Predict the share of `low` before you measure it.
3. Limit `low` to 25 %, although nobody else wants the CPU.

In steps 1 and 3, `low` gets about 25 %. Which counter of the group tells the two situations apart?

<details>
<summary>Hint 1: two mechanisms</summary>

One step needs a priority and one needs a budget. The table in section 5 compares them. Ask for each step: should the setting still act when the other job is gone?
</details>

<details>
<summary>Hint 2: changing a running service</summary>

Section 3 shows the command, and its table shows the properties. The command has the form `sudo systemctl set-property --runtime SERVICE PROPERTY=VALUE`. A group without a setting has the weight 100.
</details>

<details>
<summary>Hint 3: if a share does not change</summary>

Check whether your setting arrived: `systemctl show SERVICE -p CPUWeight -p CPUQuotaPerSecUSec` prints both. If it did, check that both jobs run: `systemctl is-active cglab-low.service cglab-high.service`. For the last question, print `cpu.stat` of `low` after step 1 and after step 3, and compare the two line by line.
</details>

<details>
<summary>Solution</summary>

```bash
[ -f "${CGLAB:?run Setup first}/.kubedojo-lab" ] && ( set -e; CGLAB=${CGLAB%/}; CG=cglab${CGLAB##*.}
sudo systemctl set-property --runtime "$CG-high.service" CPUWeight=300
cpu_share cglab-low & cpu_share cglab-high & wait
sudo systemctl stop "$CG-high.service"
cpu_share cglab-low
sudo systemctl set-property --runtime "$CG-low.service" CPUQuota=25%
cpu_share cglab-low
)
```

On the test machine:

```text
cglab-high: 75% of one CPU
cglab-low: 25% of one CPU
cglab-low: 100% of one CPU
cglab-low: 25% of one CPU
```

With weights 100 and 300, the jobs share the CPU 1 to 3. When `high` is gone, `low` takes the whole CPU, because a weight never keeps a CPU idle. With the quota it falls back to 25 %, and the rest of the CPU time is not used by anybody.

The counter is `nr_throttled`. Only the quota pauses the group. In step 1, `low` waited for its turn like any other program, and the kernel does not count that as throttling. So the repairs differ too: a program that is slow because of a neighbor needs a higher weight, or fewer neighbors; a program that is slow because of its own quota needs another quota.
</details>

**Check:** find your counter in this list. It must be above 0 now. Then stop the job:

```bash
[ -f "${CGLAB:?run Setup first}/.kubedojo-lab" ] && CGLAB=${CGLAB%/} && grep -E '_usec|^nr_' "/sys/fs/cgroup/cglab${CGLAB##*.}.slice/cglab${CGLAB##*.}-low.service/cpu.stat"
[ -f "${CGLAB:?run Setup first}/.kubedojo-lab" ] && CGLAB=${CGLAB%/} && sudo systemctl stop "cglab${CGLAB##*.}-low.service"
```

If your counter is 0, or the shares are not what you expected, hint 3 shows how to find the reason.

### Task 4: Three Services That Never Become Ready

Three services run the same program. Each has to do one start-up job, and then it reports `ready`. None of them gets there. The setup gives each service a different fault, in random order.

<details>
<summary>Setup: copy it without studying it, because it contains the faults</summary>

```bash
[ -f "${CGLAB:?run Setup first}/.kubedojo-lab" ] && ( set -e; CGLAB=${CGLAB%/}; CG=cglab${CGLAB##*.}; cd -- "$CGLAB"
cat > service.py <<'EOF'
#!/usr/bin/env python3
import os
import subprocess
import sys
import threading
import time

LAB = os.path.dirname(os.path.abspath(__file__))
name = sys.argv[1]


def report(text):
    with open(f"{LAB}/.{name}.new", "w") as f:
        f.write(f"{name}: {text}\n")
    os.replace(f"{LAB}/.{name}.new", f"{LAB}/{name}.status")


def job():
    data = b"x" * (120 << 20)
    while time.process_time() < 1.0:
        pass
    threads = [threading.Thread(target=time.sleep, args=(0.5,)) for _ in range(20)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    return len(data)


if len(sys.argv) > 2:
    job()
    sys.exit(0)

report("not ready")
while True:
    try:
        done = subprocess.run([sys.executable, __file__, name, "job"],
                              stderr=subprocess.DEVNULL, timeout=6)
        ok = done.returncode == 0
    except (OSError, subprocess.TimeoutExpired):
        ok = False
    if ok:
        report("ready")
        time.sleep(7200)
        sys.exit(0)
    time.sleep(1)
EOF
chmod 755 service.py
set -- $(shuf -e 1 2 3)
for s in svc-a svc-b svc-c; do
  mem=400M cpu=200% tasks=100
  case $1 in 1) mem=64M ;; 2) cpu=5% ;; 3) tasks=8 ;; esac
  sudo systemd-run --quiet --unit="$CG-$s" --slice="$CG.slice" -p User="$(id -un)" \
    -p RuntimeMaxSec=7200 -p OOMPolicy=continue -p MemorySwapMax=0 \
    -p MemoryMax=$mem -p CPUQuota=$cpu -p TasksMax=$tasks "$CGLAB/service.py" "$s"
  shift
done
)
```
</details>

Give them some time and look at the symptom. All three must say `not ready`:

```bash
sleep 15
cat svc-a.status svc-b.status svc-c.status
```

**Goal:** For each service, decide whether it is killed, slowed down or refused, and name the counter that proves it. Then make all three ready. Change exactly one property for each service, only while it runs, and only the one that your evidence names. Treat `service.py` as a compiled program: do not read it.

<details>
<summary>Hint 1: three possibilities</summary>

The service only knows that its job did not finish. The kernel knows why, if a limit was the reason. The table in section 1 connects each of the words killed, slowed down and refused with a controller and with a file that counts events.
</details>

<details>
<summary>Hint 2: where to look</summary>

`systemctl show -p ControlGroup --value cglab-svc-a.service` prints the path of the group. Read all three files in that directory for each service, not only the one that you expect.
</details>

<details>
<summary>Hint 3: how to read it</summary>

You are looking for `oom_kill` in `memory.events`, `nr_throttled` in `cpu.stat` and `max` in `pids.events`. Here, no group above the services has a limit, so a counter of 0 excludes a cause. If you want to be sure, use `limits_of`.
</details>

<details>
<summary>Hint 4: if a reading is not clear</summary>

The services try again after a few seconds. Read the same file twice, with `sleep 10` between the two readings. The counter that grew belongs to a limit that acts now. If all three stay at 0, the service has not tried yet: check `systemctl is-active` and read again.

The table in section 3 shows which property belongs to which file. A new value must be clearly larger than the old one, which you can read in the group. If you change the right property by too little, the same counter grows again.
</details>

<details>
<summary>Solution</summary>

Collect the three counters for each service:

```bash
count() { awk -v key="$2" '$1 == key { print $2 }' "$1"; }

[ -f "${CGLAB:?run Setup first}/.kubedojo-lab" ] && CGLAB=${CGLAB%/} && CG=cglab${CGLAB##*.} &&
for s in svc-a svc-b svc-c; do
  d=/sys/fs/cgroup$(systemctl show -p ControlGroup --value "$CG-$s.service")
  echo "$s: killed=$(count "$d/memory.events" oom_kill)" \
    "throttled=$(count "$d/cpu.stat" nr_throttled)" \
    "refused=$(count "$d/pids.events" max)"
done
```

For example:

```text
svc-a: killed=15 throttled=0 refused=0
svc-b: killed=0 throttled=134 refused=0
svc-c: killed=0 throttled=0 refused=18
```

Your order differs, but in each line only one counter is above 0:

| Counter | What happened | Repair |
|---------|---------------|--------|
| `oom_kill` | The start-up job needs more memory than `memory.max` allows. The kernel kills it at each attempt. | `MemoryMax` |
| `nr_throttled` | The job gets so little CPU time that it runs into the time limit of the service. | `CPUQuota` |
| `max` in `pids.events` | The job starts threads, and the kernel refuses some of them. | `TasksMax` |

These commands change the property that the evidence names:

```bash
[ -f "${CGLAB:?run Setup first}/.kubedojo-lab" ] && CGLAB=${CGLAB%/} && CG=cglab${CGLAB##*.} &&
for s in svc-a svc-b svc-c; do
  cg=$(systemctl show -p ControlGroup --value "$CG-$s.service")
  [[ $cg == "/$CG.slice/$CG-$s.service" ]] || continue
  d=/sys/fs/cgroup$cg
  if [ "$(count "$d/memory.events" oom_kill)" -gt 0 ]; then
    fix=MemoryMax=400M; big=$d
  elif [ "$(count "$d/cpu.stat" nr_throttled)" -gt 0 ]; then
    fix=CPUQuota=100%
  else
    fix=TasksMax=100
  fi
  echo "$s: $fix"
  sudo systemctl set-property --runtime "$CG-$s.service" "$fix"
done
```

400 MB is a guess, because a group that was killed cannot show how much it needs. Now that the job can finish, measure it, and choose the final limit from the result plus a reserve.
</details>

**Check:** you must see `ready` three times.

```bash
sleep 15
cat svc-a.status svc-b.status svc-c.status
```

If a service still says `not ready`, use hint 4: the counter that still grows names the limit that is in the way.

To choose a final memory limit, read the highest use of the service that you gave more memory. `$big` is its directory if you used the solution; otherwise put in the path that you found:

```bash
cat "$big/memory.peak"
```

On the test machine this printed `138092544`, which is about 132 MB. A limit of 170 MB leaves a reserve of more than a quarter. 400 MB would also work, but it would hide a leak for longer.

### Task 5: Build a Group by Hand

A container runtime does not ask systemd for each file. It gets a part of the tree and builds its own groups there. Do the same. This service owns the part that you may use:

```bash
RAW=
[ -f "${CGLAB:?run Setup first}/.kubedojo-lab" ] && CGLAB=${CGLAB%/} && CG=cglab${CGLAB##*.} &&
sudo systemd-run --quiet --unit="$CG-raw" --slice="$CG.slice" -p Delegate=yes sleep 7200 &&
cg=$(systemctl show -p ControlGroup --value "$CG-raw.service") && [[ $cg == "/$CG.slice/$CG-raw.service" ]] &&
RAW=/sys/fs/cgroup$cg && echo "$RAW"
```

**Goal:** Below `$RAW`, create a group `batch` that allows 50 MB of memory, no swap, 5 processes and a fifth of one CPU, using only `mkdir`, `cat` and `tee`. Then run a command in it. One of your steps will fail with an error from the kernel. Explain the error, and solve it without stopping the service.

<details>
<summary>Hint 1: the files are missing</summary>

A new group has a `memory.max` only if its parent has switched the controller on for its children. The parent is `$RAW`, and the file is `cgroup.subtree_control`. You switch controllers on with `+cpu +memory +pids`.
</details>

<details>
<summary>Hint 2: Device or resource busy</summary>

`cat "$RAW/cgroup.procs"` lists the processes that are directly in `$RAW`. The kernel documentation calls the rule that you met the [no internal process constraint](https://docs.kernel.org/admin-guide/cgroup-v2.html#no-internal-process-constraint). Which other place could these processes have?
</details>

<details>
<summary>Solution</summary>

The direct way fails:

```bash
[ -f "${CGLAB:?run Setup first}/.kubedojo-lab" ] && [[ "${RAW:-}" == "/sys/fs/cgroup/cglab${CGLAB##*.}.slice/cglab${CGLAB##*.}-raw.service" ]] &&
echo "+cpu +memory +pids" | sudo tee "$RAW/cgroup.subtree_control"
```

The kernel answers `Device or resource busy`. In v2, a group can hold processes, or it can distribute resources such as memory to its children. It cannot do both. Otherwise the processes in the group would compete with the child groups, and no file could say how. The `sleep` of the service is in `$RAW`, so give it a group of its own first:

```bash
[ -f "${CGLAB:?run Setup first}/.kubedojo-lab" ] && [[ "${RAW:-}" == "/sys/fs/cgroup/cglab${CGLAB##*.}.slice/cglab${CGLAB##*.}-raw.service" ]] && ( set -eo pipefail
sudo mkdir "$RAW/main" "$RAW/batch"
cat "$RAW/cgroup.procs" | sudo tee "$RAW/main/cgroup.procs"
echo "+cpu +memory +pids" | sudo tee "$RAW/cgroup.subtree_control"
echo 50M | sudo tee "$RAW/batch/memory.max"
echo 0 | sudo tee "$RAW/batch/memory.swap.max"
echo 5 | sudo tee "$RAW/batch/pids.max"
echo "20000 100000" | sudo tee "$RAW/batch/cpu.max"
)
```

A process joins a group when its ID is written to `cgroup.procs`. This shell first moves itself and then becomes the command:

```bash
[ -f "${CGLAB:?run Setup first}/.kubedojo-lab" ] && [[ "${RAW:-}" == "/sys/fs/cgroup/cglab${CGLAB##*.}.slice/cglab${CGLAB##*.}-raw.service" ]] &&
sudo sh -c "echo \$\$ > '$RAW/batch/cgroup.procs' && exec cat /proc/self/cgroup"
```

It prints a path that ends in `/batch`. Container runtimes do these same steps, with more settings.
</details>

**Check:** this program must be killed by the limit of your group, and the counter must say so.

```bash
[ -f "${CGLAB:?run Setup first}/.kubedojo-lab" ] && [[ "${RAW:-}" == "/sys/fs/cgroup/cglab${CGLAB##*.}.slice/cglab${CGLAB##*.}-raw.service" ]] &&
sudo sh -c "echo \$\$ > '$RAW/batch/cgroup.procs' && exec python3 -c 'data = b\"x\" * (100 << 20)'"
grep '^oom_kill ' "$RAW/batch/memory.events"
```

You must see `Killed` and a counter above 0. If the program finishes quietly, read `memory.max` and `memory.swap.max` of the group: with swap allowed, the kernel moves the data there instead of killing. If `memory.max` does not exist, the controller is not switched on in `$RAW`. If the kernel answered `Operation not supported`, you switched on `+cpu` or `+pids` without `+memory` while the process was still in `$RAW`. That puts the group into another mode, which cannot hand out memory. Stop the service with `sudo systemctl stop cglab-raw.service` and start the task again.

Why did you not create the group directly below `/sys/fs/cgroup`? The kernel would allow it. But that directory belongs to systemd, which would not know your group and could change the settings that it depends on. `Delegate=yes` is the agreement that systemd leaves everything below `$RAW` alone.

### Task 6: Decide for Three Containers

The decision needs no commands. The node of these three containers has 16 GB of memory. The profiles are invented for this exercise, and they were taken during an ordinary busy hour:

```text
                          api            report          cache
CPU request / limit       250m / 500m    500m / none     100m / none
memory request / limit    256Mi / 512Mi  512Mi / 512Mi   1Gi / 4Gi
nr_periods, per minute    600            0               0
nr_throttled, per minute  410            0               0
memory.current            210Mi          505Mi           3.1Gi
memory.stat: anon         190Mi          110Mi           3.0Gi
memory.stat: file         12Mi           385Mi           40Mi
memory.stat: shmem        0              0               0
memory.events: oom_kill   0              0               0
Pods lost this week       0              0               2 (last: Evicted)
container image size      90 MB          1.2 GB          40 MB
```

**Goal:** First calculate `cpu.max` and `memory.max` for `api`. Then write down for each container: is it in trouble, which lines prove it, and what do you change? One of the three needs no change. Which lines do not matter?

<details>
<summary>Hint 1: a fixed order</summary>

Take the three words from section 1 and test each container for all of them: killed, slowed down, refused. Then add the fourth case, which does not come from the container's own cgroup: the node takes it away.
</details>

<details>
<summary>Hint 2: numbers that belong together</summary>

One number alone says little. Compare `nr_throttled` with `nr_periods`, `memory.current` with the limit **and** with the request, and `anon` with `file`.
</details>

<details>
<summary>Hint 3: before you raise anything</summary>

For each container, ask what would be different tomorrow if you doubled its memory limit. If the answer is "nothing", the limit is not the problem.
</details>

<details>
<summary>Solution</summary>

`api` has `cpu.max` = `50000 100000` and `memory.max` = `536870912`.

**api: slowed down.** It was throttled in 410 of 600 periods, which is about two of three. Its memory is harmless. If its answers are slow in the same hour, raise or remove the CPU limit, and check that the node has CPU time to spare. If nobody waits for the answers, the limit does its job, and you leave it.

**report: healthy.** `memory.current` is 98 % of the limit, and this looks alarming. But 385Mi of it is file cache of a disk, as `shmem` is 0, and the kernel can drop it. Only 110Mi is data of the program. Nothing was killed. An alarm on `memory.current` would wake somebody up for nothing. Raising the limit would only give it a larger cache.

**cache: in danger from the node.** It uses three times its request, and the last Pod was evicted. Its own limit is far away, so `oom_kill` is 0, and a higher limit would not help. The scheduler reserved 1Gi for a container that needs 3Gi. Raise the request to the real use plus a reserve, or configure the cache to be smaller.

The size of the image has nothing to do with these limits: it is disk space, not memory. No line tells you about `pids.max`, so you cannot exclude that a process was refused. That is worth writing down as well.
</details>

**Check:** compare your calculated values for `api` with a real group. systemd translates the same limits for you:

```bash
[ -f "${CGLAB:?run Setup first}/.kubedojo-lab" ] && CGLAB=${CGLAB%/} &&
sudo systemd-run --wait --pipe --collect --slice="cglab${CGLAB##*.}.slice" -p CPUQuota=50% -p MemoryMax=512M \
  bash -c 'cd "/sys/fs/cgroup$(cut -d: -f3- /proc/self/cgroup)" && cat cpu.max memory.max'
```

**Transfer:** Choose a service on a machine that you look after. Find its tightest memory limit with `limits_of`, read its three counters, and compare `memory.peak` with the limit. Would you keep the limit? Write down the number that you would choose, and the measurement behind it.

### Clean Up

Everything in this lab runs below `cglab.slice`, so one command stops it. These commands touch only what the lab created. You can run them at any time, also twice, and also after an interruption:

```bash
cd ~
if CGLAB=${CGLAB%/}; case $CGLAB in /var/tmp/cgroup-lab.*/*) false ;; /var/tmp/cgroup-lab.??????) [ ! -L "$CGLAB" ] && [ -f "$CGLAB/.kubedojo-lab" ] ;; *) false ;; esac; then
  CG=cglab${CGLAB##*.}
  sudo systemctl stop "$CG.slice"
  sudo systemctl revert "$CG-team.slice" "$CG-team-web.slice"
  sudo systemctl reset-failed "$CG*"
  rm -f "/dev/shm/$CG.bin"
  rm -rf --one-file-system -- "$CGLAB"
else echo "CGLAB is not set to a lab directory; look for old lab directories:"; ls -d /var/tmp/cgroup-lab.* 2>/dev/null || true; fi
```

`revert` removes the limits that Task 1 gave the two slices. If you work in a new terminal, the last command lists directories of this lab instead of deleting them. Set `CGLAB` to the one that you want to remove, and run the block again.

**Check:** nothing of the lab is left.

```bash
[ -n "${CGLAB:-}" ] && systemctl list-units --all --no-legend "cglab${CGLAB##*.}*"
[ -n "${CGLAB:-}" ] && CG=cglab${CGLAB##*.} && [ ! -e "/sys/fs/cgroup/$CG.slice" ] && [ ! -e "/dev/shm/$CG.bin" ] &&
  [ ! -e "$CGLAB" ] && echo "clean"
```

If the word `clean` is missing, the output names what is left: a unit, or a directory of an earlier attempt.

### Success Criteria

- [ ] Found the memory limit that decides with a function that climbs the tree, and proved it with the kernel log
- [ ] Predicted for three programs whether the kernel kills them, and explained the difference between a disk and a `tmpfs`
- [ ] Gave a job 25 % of a CPU in two ways, and told them apart with one counter
- [ ] Named the right counter for all three services, and repaired each with exactly one property
- [ ] Built a group by hand, and explained the error `Device or resource busy`
- [ ] Judged three containers with the lines that decide, and left the healthy one alone

## Sources

- [Kernel documentation: Control Group v2](https://docs.kernel.org/admin-guide/cgroup-v2.html)
- [Kernel documentation: Control Groups version 1](https://docs.kernel.org/admin-guide/cgroup-v1/index.html)
- [Kernel documentation: CFS Bandwidth Control](https://docs.kernel.org/scheduler/sched-bwc.html)
- [Kernel documentation: Pressure Stall Information](https://docs.kernel.org/accounting/psi.html)
- [`cgroups(7)`](https://man7.org/linux/man-pages/man7/cgroups.7.html), [`signal(7)`](https://man7.org/linux/man-pages/man7/signal.7.html), [`fork(2)`](https://man7.org/linux/man-pages/man2/fork.2.html), and [`tmpfs(5)`](https://man7.org/linux/man-pages/man5/tmpfs.5.html)
- [`systemd.resource-control(5)`](https://man7.org/linux/man-pages/man5/systemd.resource-control.5.html), [`systemd-run(1)`](https://man7.org/linux/man-pages/man1/systemd-run.1.html), and [`systemctl(1)`](https://man7.org/linux/man-pages/man1/systemctl.1.html)
- [systemd: Control Group APIs and Delegation](https://systemd.io/CGROUP_DELEGATION/)
- [systemd 258 release notes: support for cgroup v1 removed](https://github.com/systemd/systemd/releases/tag/v258)
- [Java 21: the `java` command, `-Xmx`](https://docs.oracle.com/en/java/javase/21/docs/specs/man/java.html)
- [Kubernetes: About cgroup v2](https://kubernetes.io/docs/concepts/architecture/cgroups/)
- [Kubernetes: Resource Management for Pods and Containers](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/)
- [Kubernetes: Pod Quality of Service Classes](https://kubernetes.io/docs/concepts/workloads/pods/pod-qos/)
- [Kubernetes: Node-pressure Eviction](https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)
- [Kubernetes: Process ID Limits and Reservations](https://kubernetes.io/docs/concepts/policy/pid-limiting/)
- [Kubernetes: Swap memory management](https://kubernetes.io/docs/concepts/cluster-administration/swap-memory-management/)
- [Kubernetes: Kubelet configuration, `failCgroupV1` and `singleProcessOOMKill`](https://kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/)
- [Kubernetes: Container runtimes, cgroup drivers](https://kubernetes.io/docs/setup/production-environment/container-runtimes/#cgroup-drivers)
- [Kubernetes blog: New conversion from cgroup v1 CPU shares to v2 CPU weight](https://kubernetes.io/blog/2026/01/30/new-cgroup-v1-to-v2-cpu-conversion-formula/)

## Next Module

[Module 2.3: Capabilities & Linux Security Modules](../module-2.3-capabilities-lsms/) shows how Linux narrows what a process may do, after namespaces have limited what it sees and cgroups what it uses.
