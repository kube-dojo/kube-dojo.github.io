---
citations_verified: true
title: "Module 1.2: Server Sizing & Hardware Selection"
slug: on-premises/planning/module-1.2-server-sizing
sidebar:
  order: 3
---

> **Complexity**: `[COMPLEX]` | Time: 60 minutes
>
> **Prerequisites**: [Module 1.1: The Case for On-Premises K8s](../module-1.1-case-for-on-prem/), [Linux: Kernel Architecture](/linux/foundations/system-essentials/module-1.1-kernel-architecture/). For the two probes use a Linux test machine with Bash, `numactl` and the Flexible I/O Tester (`fio` 3.x) installed. Use an empty, writable scratch directory with at least 8 MiB free.

---

## What You'll Be Able to Do

After completing this module, you will be able to:

1. **Design** server configurations matched to specific workload profiles (CPU-bound, memory-bound, storage-bound, GPU-accelerated) and justify the CPU-to-RAM ratio you pick against the actual pod request distribution.
2. **Evaluate** candidate servers using measured latency, cost projections and growth assumptions. Identify stranded capacity when one resource runs out first.
3. **Size** a control plane and distinguish a slow etcd write path from a change of leader using storage measurements, heartbeat timing and leader history.
4. **Plan** a procurement order that sizes worker pools by workload profile, leaves N+2 failure headroom, and keeps the rack at sixty to seventy percent of its electrical and thermal budget so growth does not require a forklift upgrade.

---

## Why This Module Matters

**Hypothetical scenario.** A logistics company buys twelve servers with two 24-core CPUs each, two hardware threads per core, 256 GB of RAM and four SATA SSDs. For this first estimate, ignore system overhead and assume enough pod slots and IP addresses for 128 pods per worker. A vehicle tracking workload exposes two problems.

First, deployments stall during peak disk activity. The team sees slow etcd writes and API timeouts. Moving the write-ahead log (WAL) to an isolated drive reduces latency in a replay of the same load. A drive label alone would have missed the contention. To check for an election, the team still needs heartbeat and leadership evidence.

Second, the vehicle-tracking pods needed 2 GB of RAM each but only 0.5 vCPU — a 1:4 CPU-to-RAM ratio per pod. Their servers had a 1:2.7 ratio (96 vCPUs, 256 GB RAM), which is too CPU-heavy for this workload. They ran out of RAM with a third of CPU capacity unused. They had ordered compute-optimized servers for a memory-intensive workload, and the remaining CPU sat idle for the next three years while the procurement team explained to finance why they were buying additional RAM-heavy nodes when "the existing fleet has plenty of cores."

Changing hardware can be costly. A mismatch can require more nodes, more switch ports and extra rack space. Before you buy, compare the cost of adding memory with the cost of operating additional servers.

> **The Apartment Analogy**
>
> Buying servers is like signing a three-year lease. Check the room you have to expand. A server with empty memory slots may accommodate a growing cache, but a fully populated machine might require replacing every DIMM. Price both options against the same workload forecast.

---

## What You'll Learn

Start from pod requests and the failure scenarios your platform must survive. Then test the CPU, memory, storage and network assumptions behind your bill of materials. All prices, benchmark examples and procurement targets below are illustrative planning inputs. Replace them with quotes and measurements for your deployment.

- How to calculate CPU, memory, and storage requirements for Kubernetes nodes from real pod request data rather than vendor reference designs.
- How to test whether non-uniform memory access (NUMA) affects throughput.
- How etcd disk latency can affect the API server, and how to investigate a slowdown.
- Worker profiles for compute, memory, storage, accelerator and balanced workloads.
- GPU node considerations for ML and AI workloads, including PCIe lane budgets and power envelopes that catch teams off guard.
- How to avoid the most common hardware mistakes, including the ones that pass procurement review because they look professional on a spec sheet.

---

## Server Architecture for Kubernetes

In a two-socket NUMA server, each socket can access memory attached to the other, but remote access generally takes longer. Peripherals also have locality. Check where each NIC and drive attaches before assigning latency-sensitive work.

### Anatomy of a Modern Server

This simplified example groups PCIe devices together for readability. Actual servers wire slots to particular CPU root complexes, sometimes through PCIe switches. Consult the board diagram to trace each device to its socket.

```
┌─────────────────────────────────────────────────────────────┐
│                     2U RACK SERVER                           │
│                                                               │
│  ┌───────────────────┐    ┌───────────────────┐             │
│  │    CPU Socket 0    │    │    CPU Socket 1    │             │
│  │  (32 cores, 64 HT) │    │  (32 cores, 64 HT) │             │
│  │                    │    │                    │             │
│  │  L3 Cache: 48MB   │    │  L3 Cache: 48MB   │             │
│  └────────┬───────────┘    └────────┬───────────┘             │
│           │                         │                         │
│  ┌────────▼───────────┐    ┌────────▼───────────┐             │
│  │  NUMA Node 0       │    │  NUMA Node 1       │             │
│  │  RAM: 256GB DDR5  │    │  RAM: 256GB DDR5  │             │
│  │  (8x 32GB DIMMs)  │    │  (8x 32GB DIMMs)  │             │
│  └────────┬───────────┘    └────────┬───────────┘             │
│           │                         │                         │
│  ┌────────▼──────────────────────────▼───────────┐           │
│  │              PCIe Gen 5 Bus                    │           │
│  │  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐         │           │
│  │  │NVMe 0│ │NVMe 1│ │NVMe 2│ │NVMe 3│         │           │
│  │  │3.84TB│ │3.84TB│ │3.84TB│ │3.84TB│         │           │
│  │  └──────┘ └──────┘ └──────┘ └──────┘         │           │
│  │                                                │           │
│  │  ┌──────┐ ┌──────┐                            │           │
│  │  │NIC 0 │ │NIC 1 │  (25GbE or 100GbE)        │           │
│  │  └──────┘ └──────┘                            │           │
│  └────────────────────────────────────────────────┘           │
│                                                               │
│  BMC / IPMI / iDRAC / iLO  (out-of-band management)         │
│                                                               │
└─────────────────────────────────────────────────────────────┘
```

Populate memory channels according to the board manual and check which expansion slots share bandwidth. Include the baseboard management controller (BMC) in standby power estimates.

### NUMA: Why CPU Topology Matters

Suppose a local DRAM access takes 80 ns and a remote one takes 180 ns. The ratio is 2.25 for those accesses. Cache hits, memory parallelism and the fraction of accesses going off-socket determine how much difference that makes to the application.

```
┌─────────────────────────────────────────────────────────────┐
│                    NUMA TOPOLOGY                              │
│                                                               │
│   NUMA Node 0                    NUMA Node 1                 │
│   ┌──────────────┐              ┌──────────────┐            │
│   │   CPU 0      │              │   CPU 1      │            │
│   │  32 cores    │◄── QPI/UPI ──►│  32 cores    │            │
│   └──────┬───────┘    (~100ns)   └──────┬───────┘            │
│          │                              │                    │
│   ┌──────▼───────┐              ┌──────▼───────┐            │
│   │ Local RAM    │              │ Local RAM    │            │
│   │ 256GB        │              │ 256GB        │            │
│   │ (~80ns)      │              │ (~80ns)      │            │
│   └──────────────┘              └──────────────┘            │
│                                                               │
│   Pod A on CPU 0 accessing:                                  │
│     Local RAM (Node 0):  ~80ns  ← Fast                      │
│     Remote RAM (Node 1): ~180ns ← 2.25x slower              │
│                                                               │
│   Measure application latency under both placements.         │
│                                                               │
└─────────────────────────────────────────────────────────────┘
```

A thread can migrate after it first touches a page. CPU placement and memory residency can therefore diverge. On Kubernetes, the kubelet can coordinate topology hints from participating resource managers.

> **Pause and predict**: You are running Redis (an in-memory database) on a dual-socket server. The Redis process is scheduled on CPU socket 0, but half of its allocated memory lands on NUMA node 1. What performance impact would you expect, and how would you verify it? Sketch the test you would run before reading the answer below.

Remote accesses may reduce throughput, but half the pages need not account for half the accesses. Compare throughput and p99 latency under identical traffic with local and split placement. Check the process's allowed CPUs and per-node memory residency during each run.

Inspect the node layout first. A single NUMA node means you cannot reproduce a cross-node comparison there. The commented policy settings are a sketch for a dedicated pool. Static Memory Manager also requires per-node `reservedMemory` consistent with kubelet, system and hard eviction reservations.

```bash
# Check NUMA topology on a node
numactl --hardware

# Kubernetes Topology Manager policies:
# - none: default, no NUMA alignment (fine for most workloads)
# - best-effort: try to align, don't fail if impossible
# - restricted: require a preferred topology hint
# - single-numa-node: require a preferred hint for one NUMA node

# Configure kubelet for NUMA-aware scheduling:
# /var/lib/kubelet/config.yaml
# topologyManagerPolicy: "single-numa-node"
# topologyManagerScope: "pod"
# cpuManagerPolicy: "static"
# memoryManagerPolicy: "Static"
```

With [single-numa-node](https://kubernetes.io/docs/tasks/administer-cluster/topology-manager/), the kubelet can reject a scheduled Pod if the required resources cannot align on one NUMA node. Test admission as well as performance before adopting the policy.

---

## Control Plane Sizing

API writes depend on etcd. A storage stall can slow deployments even while the API server has spare CPU. Also check CPU saturation and the network between members before attributing an incident to disk.

### When etcd limits throughput

etcd uses Raft to agree on changes. Durable log writes and communication with a majority both take time. A slow sync can delay a write without interrupting leadership. Longer stalls can delay heartbeats enough for followers to start an election.

- **Disk latency**. The [etcd FAQ](https://etcd.io/docs/v3.6/faq/) recommends a 99th percentile (p99) below 10 ms for WAL fsync. Investigate higher values. Raft uses a separate election timer.
- **Throughput**. For heavily loaded clusters etcd recommends 500 sequential I/O operations per second. Check sync latency at the expected write rate.
- **Memory and CPU**. Measure database size, request volume, watch traffic and peak usage. The following example configurations favor NVMe. Choose the member count by failure tolerance.

```
┌─────────────────────────────────────────────────────────────┐
│               CONTROL PLANE SIZING GUIDE                     │
│                                                               │
│  Cluster Size    │ CP Nodes │ CPU/Node │ RAM/Node │ Storage  │
│  ────────────────┼──────────┼──────────┼──────────┼──────────│
│  < 10 nodes      │    3     │  4 cores │   8 GB   │ 50GB NVMe│
│  10-100 nodes    │    3     │  8 cores │  16 GB   │ 100GB NVMe│
│  100-500 nodes   │    3     │ 16 cores │  32 GB   │ 200GB NVMe│
│  500-2000 nodes  │    5     │ 32 cores │  64 GB   │ 500GB NVMe│
│  2000+ nodes     │    5     │ 64 cores │ 128 GB   │ 1TB NVMe │
│                                                               │
│  Verify WAL sync latency on the intended storage path.      │
│  With one voting etcd member per control-plane node,         │
│  3 voters tolerate 1 loss and 5 voters tolerate 2.           │
│                                                               │
└─────────────────────────────────────────────────────────────┘
```

A majority of three is two. If one member is down for maintenance, losing one more stops progress. A majority of five is three, leaving room for that second loss. More voters add replication work. Benchmark the trade-off at the expected load.

> **Stop and think**: Your team is debating whether to save $8,000 per control-plane node by using SATA SSDs instead of NVMe. The SATA SSDs have 80K IOPS and 2 ms p99 latency on a synthetic benchmark. Based on what you know about etcd's fsync requirements, would you approve this cost saving? What specific metric would you test before making the decision, and what is the failure mode if the test passes in isolation but fails under real cluster load?

The 2 ms figure may describe ordinary writes. Compare WAL sync p99 on the intended filesystem and controller for both candidates. Replay competing I/O in staging. If syncs stall under load, API writes may time out even though the isolated test passed.

For a first check, run this bounded sequential write in the empty test directory, never in a live data directory. It creates a 4 MiB file and requests a sync after each block. The rate cap keeps the demonstration small. It does not measure peak throughput or reproduce a complete etcd workload.

```bash
# Write only the disposable test file in the current directory.
fio --name=etcd-wal-test \
    --filename=./wal-test.bin --unlink=1 \
    --rw=write \
    --bs=4k --ioengine=sync \
    --fsync=1 --end_fsync=1 \
    --size=4m --rate_iops=200 --percentile_list=99 --disk_util=0

# Read the 99th percentile in the fsync section and check its units.
# A high result warrants investigation. It cannot predict an election.
```

Check that the job reports zero errors. In the sync percentiles, 10,000 microseconds (µs) equals 10 ms. Compare with the [actual etcd metrics](https://etcd.io/docs/v3.6/metrics/) under representative load. Inspect each member's `etcd_disk_wal_fsync_duration_seconds` histogram alongside peer round-trip times, late heartbeat warnings and increases in `etcd_server_leader_changes_seen_total`. Account for counter resets after restarts.

### Shared Control Planes: Multiple Clusters on Three Servers

Hosting multiple control planes can save hardware. Compare it with dedicated machines or separate VMs, accounting for shared failures and isolation requirements. The diagram shows one possible layout. Capacity depends on the combined workload.

```
┌─────────────────────────────────────────────────────────────┐
│          SHARED CONTROL PLANE ARCHITECTURE                   │
│                                                               │
│  Option A: vCluster (virtual clusters)                       │
│  ┌────────────────────────────────────────┐                  │
│  │  Host Cluster (3 physical nodes)       │                  │
│  │  ┌─────────┐ ┌─────────┐ ┌─────────┐  │                  │
│  │  │vCluster │ │vCluster │ │vCluster │  │                  │
│  │  │  Dev    │ │ Staging │ │  Prod   │  │                  │
│  │  └─────────┘ └─────────┘ └─────────┘  │                  │
│  │  Each vCluster: own API server, etcd   │                  │
│  │  Shares: worker nodes, networking      │                  │
│  └────────────────────────────────────────┘                  │
│                                                               │
│  Option B: Kamaji (hosted control planes)                    │
│  ┌────────────────────────────────────────┐                  │
│  │  Management Cluster (3 nodes)          │                  │
│  │  ┌──────────────────────────────────┐  │                  │
│  │  │  Kamaji Operator                 │  │                  │
│  │  │  ┌────────┐ ┌────────┐ ┌──────┐ │  │                  │
│  │  │  │ TCP 1  │ │ TCP 2  │ │TCP 3 │ │  │                  │
│  │  │  │(Dev CP)│ │(Stg CP)│ │(Prd) │ │  │                  │
│  │  │  └────────┘ └────────┘ └──────┘ │  │                  │
│  │  └──────────────────────────────────┘  │                  │
│  └────────────────────────────────────────┘                  │
│  Worker nodes join remote — no CP hardware per cluster       │
│                                                               │
│  Test shared capacity and failure isolation for all tenants.│
│                                                               │
└─────────────────────────────────────────────────────────────┘
```

With shared workers, vCluster runs tenant control planes on a host cluster. Storage and scheduling options depend on configuration. Kamaji runs tenant control planes in a management cluster, with separate workers connecting over the network. Test noisy neighbors and management-cluster outages before consolidating production tenants.

---

## Worker Node Sizing

### Workload Profiles

Classify workloads by the ratio of requested logical CPUs to memory, then check whether storage or accelerators set a tighter constraint. These example ratios express GB per CPU. In the sizing formula, count only application pods in the workload totals. Account for node agents separately.

| Profile | CPU:RAM Ratio | Example Workloads | Recommended Server |
|---------|--------------|--------------------|--------------------|
| **Compute-heavy** | 1:2 | CI/CD, compilation, encryption | High clock speed, fewer cores |
| **Balanced** | 1:4 | Web services, APIs, microservices | Standard dual-socket |
| **Memory-heavy** | 1:8 | Databases, caching, JVM apps | Max DIMM slots, lower-clock CPUs |
| **Storage-heavy** | N/A | Ceph OSDs, data pipelines | Many NVMe bays, high bandwidth |
| **GPU** | N/A | ML training, inference, rendering | PCIe Gen5 slots, high power |

The profile only tells you which server family to buy; the actual count comes from a sizing calculation that adds growth headroom and failure tolerance on top of the workload's steady-state requirement. The diagram below walks through that calculation step by step, ending with an explicit example so the arithmetic is concrete rather than implied.

### Sizing Formula

```
┌─────────────────────────────────────────────────────────────┐
│                WORKER NODE SIZING                            │
│                                                               │
│  Total cluster capacity needed:                              │
│    CPU = Sum of all pod CPU requests × 1.3 (30% headroom)   │
│    RAM = Sum of all pod RAM requests × 1.3 (30% headroom)   │
│                                                               │
│  Per-node calculation:                                       │
│    Start with reported allocatable CPU and RAM.              │
│    Subtract per-node agents to obtain usable_cpu, usable_ram.│
│                                                               │
│  Number of nodes:                                            │
│    nodes = ceil(max(CPU_needed / usable_cpu,                 │
│                     RAM_needed / usable_ram))                │
│                                                               │
│  Add N+1 or N+2 for failure tolerance:                       │
│    Production: at least N+2 (survive 2 node failures)        │
│    Non-prod: N+1 is acceptable                               │
│                                                               │
│  Example:                                                    │
│    Workload: 200 pods, avg 1 CPU + 2GB RAM each             │
│    Cluster needs: 200 CPU, 400GB RAM (+ 30% = 260 CPU, 520GB)│
│    Server: 32-core (64 vCPUs with SMT), 256GB RAM            │
│    After reservations and agents: 62 vCPUs, 252GB RAM       │
│    By CPU: ceil(260/62) = 5 nodes                            │
│    By RAM: ceil(520/252) = 3 nodes                           │
│    Bottleneck: CPU (5 nodes)                                 │
│    With N+2: 7 nodes                                         │
│                                                               │
└─────────────────────────────────────────────────────────────┘
```

Use 30% as a scenario assumption. Validate growth, fragmentation and surge capacity against actual workload traces. Round up the larger resource quotient, check individual pod fit and add one or two spare nodes to reach N+1 or N+2.

### CPU: Intel vs AMD

Compare the exact processor, board and memory population in each quote. Benchmark application latency and throughput at equal load, then compare measured wall power, available expansion slots and cost per useful unit of work. More cores help only when the workload can use them.

> **Pause and predict**: You have two server options at the same price: (A) a single-socket AMD EPYC 9654 with 96 cores and 384 GB RAM, or (B) a dual-socket Intel Xeon 6430 with 64 total cores and 512 GB RAM. Your workload is 200 Java microservices averaging 0.5 CPU and 2 GB RAM each. Which server gives you better pod density, and why?

Assume SMT is disabled and ignore reservations for a first estimate. CPU and memory both allow 192 pods on A. CPU caps B at 128, leaving 256 GB unused. At the default 110-pod limit both tie before system pods. With two threads per core, sufficient IPs and a higher pod limit, B could fit all 200 by raw resources while A runs out of RAM at 192. Check actual allocatable values and benchmark the CPUs before buying.

### How Many Pods Per Node?

The kubelet [defaults to 110 pods per node](https://kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/#kubelet-config-k8s-io-v1beta1-KubeletConfiguration). Check the configured ceiling, CPU, RAM and available pod IP addresses. The first exhausted resource limits placement.

```text
# Kubernetes default: 110 pods per node
# The kubelet enforces a configurable limit. Example flag:
# --max-pods=250

# Practical limits depend on:
# 1. CNI (some CNIs have per-node IP limits)
# 2. Available resources (CPU, RAM)
# 3. Pod density (many small pods vs few large pods)

# Calculate realistic pod density:
# If average pod = 0.5 CPU, 512Mi RAM
# Node = 64 logical CPUs, 256Gi RAM
# By CPU: 64 / 0.5 = 128 pods
# By RAM: 256Gi / 512Mi = 512 pods
# Before overhead, maxPods=110 binds if IPs are plentiful.
# Subtract system pods and recompute from usable CPU and RAM.
```

Check how your CNI allocates addresses. For example, Calico can allocate multiple blocks to a node. A single block's size need not be the per-node limit.

### Few Large Nodes or Many Small Ones?

Larger nodes may pack mixed workloads better and require fewer copies of node agents. Smaller nodes reduce the work displaced by one failure and let you grow in smaller increments.

Measure the requests of DaemonSets on each eligible node. For example, an agent stack requesting 3 CPUs consumes nearly 19% of 16 allocatable CPUs and under 5% of 64. Forty small nodes would run four times as many copies as ten large nodes.

Before raising `maxPods`, check kubelet and runtime performance, CNI IP capacity and API pressure during rollout and recovery. A higher pod limit cannot make up for a shortage of addresses or allocatable CPU.

Include licensing in the comparison. If a product charges by installed core or socket, even idle capacity can cost money. Check each supplier’s terms for minimums and whether standby machines require licenses.

> **Stop and think**: Your cluster runs 400 pods averaging 0.25 CPU and 1 GB RAM. Option A is eight nodes at 64 vCPU / 256 GB each; Option B is sixteen nodes at 32 vCPU / 128 GB each. Total capacity is identical. Which option tolerates a single node failure with less rescheduling pressure, and which option wastes more capacity to DaemonSet overhead? Sketch the DaemonSet tax before reading on.

With even placement, one failure displaces 25 pods on B versus 50 on A. B also runs twice as many copies of each all-node DaemonSet. Compare the remaining allocatable capacity after a failure, including agent requests and pod placement constraints.

---

## GPU and Accelerator Node Considerations

Check the GPU form factor, host CPU needs, PCIe switch topology and rack power against a supported system design. For example, [NVIDIA's eight-GPU DGX H100](https://docs.nvidia.com/dgx/dgxh100-user-guide/introduction-to-dgxh100.html) uses two Intel CPUs. A lane count alone cannot establish compatibility.

Budget host memory for data staging, preprocessing and checkpoints. For eight 80 GB GPUs, 640 GB is the aggregate device memory. Host memory is a separate resource. Profile peak usage with the intended batch size and data pipeline.

By default the [NVIDIA device plugin](https://github.com/NVIDIA/k8s-device-plugin) exposes whole GPUs. Supported devices can use MIG partitions or configured sharing such as time-slicing. Time-sliced workloads share GPU memory and a fault domain. Test isolation and recovery before counting shared slots as capacity.

For dedicated accelerator pools, combine taints with placement rules so eligible jobs reach the intended hardware. Choose the fabric from measurements of host-to-device transfers, storage throughput and cross-node communication.

---

## Compute Sizing: vCPU, Physical Cores, and Oversubscription

On bare metal, Kubernetes counts logical CPUs. With two threads per core, 64 physical cores supply 128 logical CPUs. Sibling threads share execution resources. Two CPU requests do not necessarily buy the throughput of two separate physical cores.

With the [static CPU Manager policy](https://kubernetes.io/docs/tasks/administer-cluster/cpu-management-policies/), eligible containers in Guaranteed Pods with integer CPU requests can get exclusive logical CPUs. Use `full-pcpus-only` for whole physical cores and request multiples of the threads per core. Topology Manager can coordinate placement with other resources.

The default scheduler checks requests against allocatable resources. It cannot place twice a node's CPU capacity in requests simply because usage is low. CPU limits can exceed capacity in aggregate. Under contention, requests affect CPU shares, and enforced CPU limits can throttle containers. Model simultaneous bursts before relying on spare cycles.

Measure throughput, p99 latency and power with simultaneous multithreading (SMT) enabled and disabled. Consider isolation requirements and performance when siblings are busy. Record the firmware setting per pool because changing it changes the logical CPU count.

---

## Memory Sizing: Working Set, Page Cache, and Eviction Headroom

Size memory from requests and measured peak usage. The scheduler checks requests, so limits can exceed physical RAM in aggregate. A container can hit its own limit or the node can come under pressure. These are different failure modes.

Leave room for the file cache when workloads depend on buffered reads. Clean cached pages can be reclaimed under pressure, but losing cache hits can raise latency. For applications that request [huge pages](https://kubernetes.io/docs/tasks/manage-hugepages/scheduling-hugepages/), preallocate them on the node. That memory is then unavailable to ordinary allocations.

The kubelet monitors signals such as `memory.available`. Soft thresholds have grace periods. Hard thresholds can lead to immediate eviction. [Node-pressure eviction](https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/) does not honor PodDisruptionBudgets.

Compare working sets, requests and peak usage over a full business cycle. High average RAM use with idle CPU calls for investigation. It does not tell you how much RAM the scheduler has promised or which limit binds during spikes.

---

## Reserved vs Allocatable: A Worked Example

**Capacity** is what the node reports. **Allocatable** accounts for kubelet and system reservations and hard eviction headroom. Ignoring those deductions can make an undersized fleet look adequate.

Consider a worker with 128 logical CPUs and 512 GiB of reported RAM. For the arithmetic, use these selected kubelet settings. This excerpt omits other eviction thresholds and is not a complete configuration.

```yaml
# /var/lib/kubelet/config.yaml (illustrative)
kubeReserved:
  cpu: "2"
  memory: "4Gi"
systemReserved:
  cpu: "2"
  memory: "4Gi"
evictionHard:
  memory.available: "500Mi"
  nodefs.available: "10%"
```

Assume reported memory capacity is 512 GiB. Reserving 4 CPUs and 8 GiB, then subtracting 500 MiB, leaves 124 logical CPUs and about 503.51 GiB allocatable. After DaemonSets request 3 CPUs and 6 GiB, plan on **121 CPUs and 497 GiB** for applications, rounding memory down.

For steady requests of **95 CPUs and 420 GiB**, 30% growth gives 123.5 CPUs and 546 GiB. Both exceed one node. RAM requires the larger fraction (546/497 versus 123.5/121). Two nodes cover growth by aggregate capacity, but losing one leaves only enough for today's load. Use three for N+1 at the growth target, subject to placement constraints.

Always run this arithmetic per node pool; GPU and control-plane SKUs use different reservation profiles. The upstream reference for reservation semantics is [Reserve compute resources on a node](https://kubernetes.io/docs/tasks/administer-cluster/reserve-compute-resources/) and the [Node allocatable](https://kubernetes.io/docs/concepts/architecture/nodes/#allocatable) documentation.

---

## Failure Domains, N+1 Headroom, and Disruption Budgets

For a worker pool, N is the number of nodes needed at the design load. N+1 and N+2 add capacity for one or two unavailable nodes respectively. Actual availability also depends on replica placement, disruption policy and stateful recovery.

Three replicas with required host anti-affinity need three available workers to run together. With one host down, a PodDisruptionBudget (PDB) requiring two healthy replicas can prevent voluntary eviction of a second replica. The PDB cannot create replacement capacity. Verify placement after losing a rack or power feed as well as an individual server.

Spread voting etcd members across independent failure domains. A fourth voter raises the majority from two to three without increasing single-failure tolerance. A fifth can tolerate two losses if the remaining three can communicate.

---

## Storage Selection

### Storage Tiers

The table uses illustrative prices and performance figures for shortlisting. IOPS and latency depend on the operation, queue depth, durability and load. These figures are neither WAL sync percentiles nor limits on what an interface can deliver.

| Tier | Technology | IOPS | Latency | Use Case | Cost/TB |
|------|-----------|------|---------|----------|---------|
| **Tier 0** | NVMe (PCIe Gen5) | 1M+ | <100us | etcd, databases | $150-300 |
| **Tier 1** | NVMe (PCIe Gen4) | 500K+ | <200us | Application data, Ceph OSD | $100-200 |
| **Tier 2** | SATA SSD | 50-100K | 1-5ms | Logs, bulk storage | $50-100 |
| **Tier 3** | HDD (SAS/SATA) | 100-200 | 5-15ms | Backups, cold data | $15-30 |

For etcd, compare measured WAL sync latency under load across candidates. A SATA SSD can qualify, and an NVMe drive sharing a congested path can miss the target. For other workloads, first ask what must happen before the client receives an acknowledgment. In Kafka, [`acks=all`](https://kafka.apache.org/41/configuration/producer-configs/#acks) waits for the in-sync replicas. The [flush policy](https://kafka.apache.org/41/operations/hardware-and-os/) separately controls forcing data to disk. The producer setting alone does not require an `fsync` per record.

### Networking

Compare the following example link speeds against peak traffic, cross-rack bandwidth and failover requirements. The use cases describe one deployment. Even a small cluster can require high bandwidth.

| Speed | Use Case | Cost per Port |
|-------|----------|---------------|
| 1GbE | Management/IPMI only | ~$20 |
| 10GbE | Small clusters (<20 nodes) | ~$50 |
| 25GbE | Standard production | ~$100 |
| 100GbE | High-throughput (storage, ML) | ~$300 |

Include replication and rebuild traffic in the test. Size for the bandwidth remaining after a link or switch fails. A single LACP group spanning two switches requires a compatible multi-chassis setup or a logical switch stack.

---

## Patterns & Anti-Patterns

| Pattern / Anti-Pattern | Description | Why It Happens / When to Use | Impact / Better Approach |
|--------------------------|-------------|------------------------------|---------------------------|
| **Pattern: Capacity buffer** | Leave space for growth and recovery. | Seasonal traffic or batch windows | Model node loss during the peak and allow for hardware lead time. |
| **Pattern: Profile-matched node pools** | Match server shapes to pod requests. | Different constraints across workloads | Can reduce stranded capacity at the cost of more SKUs. |
| **Pattern: Pre-delivery storage benchmark** | Measure sync latency with fio. | Before accepting a storage configuration | Follow up with etcd under representative load to check contention and tail latency. |
| **Pattern: NUMA-aware pools** | Coordinate CPU and memory placement. | Measured sensitivity to locality | Check admission failures as well as latency. |
| **Anti-Pattern: Peak-only sizing** | Buying only enough for peak demand | No allowance for failures | A node loss at peak can leave replacement pods pending. Include spare capacity. |
| **Anti-Pattern: Overconsolidation** | Relying on a few large machines | Rack-space savings | Losing a quarter of capacity at once can overload the remaining servers. Test recovery. |
| **Anti-Pattern: Buying by interface** | Accepting or rejecting a drive by its label | Vendor IOPS hide sync latency | Compare WAL p99, throughput and API latency during peak load. |
| **Anti-Pattern: Counting installed RAM** | Ignoring system and agent requests | Using hardware specifications alone | Check node allocatable and subtract agent requests before placing applications. |

---

## Decision Framework: How Many Nodes of What Size

Use this flow when translating pod requests into a purchase order. It assumes you already collected CPU and RAM **requests** (not limits) weighted by replica count.

```
START → Sum pod CPU/RAM requests × 1.3 growth headroom
      → Compute CPU:RAM ratio → pick matching worker SKU family
      → Subtract DaemonSet requests from node allocatable
      → Round up the larger of CPU and RAM requirements in nodes
      → Add N+2 (production) or N+1 (non-prod)
      → Check pod-density + CNI IPAM + max-pods ceiling per node
      → Verify placement, disruption budgets and failure domains
      → Test etcd storage under load and size the quorum for expected failures
      → Verify rack power + cooling at 65% of PDU budget → END
```

| Decision Factor | Favor Fewer, Larger Nodes | Favor More, Smaller Nodes | On-Prem Notes |
|-----------------|---------------------------|---------------------------|---------------|
| **DaemonSet / agent count** | Lower replica count of node agents | Higher overhead; more switch ports | CNI, observability, and security stacks tax small nodes harder |
| **Blast radius** | Single failure disrupts many pods | Failure displaces fewer workloads | Pair small nodes with strict PDBs and spare headroom |
| **Bin-packing efficiency** | Fewer scheduler boundaries | More fragmentation at scale | Re-run sizing if average pod < 0.25 CPU |
| **Licensing model** | May reduce per-socket fees if utilization high | Spreads per-socket licenses across more boxes | Oracle/Windows stacks may invert the economics |
| **Incremental growth** | Each addition is expensive | Add one node at a time | Leave 30–40% empty rack units and PDU headroom |
| **Pod density target** | Raise max-pods only with CNI + API headroom | Keep ≤110 unless measured otherwise | etcd/API watch load rises with object count, not just nodes |

---

## Did You Know?

- **Unused capacity has several causes.** A pod-count limit, an exhausted IP pool or a single scarce resource can strand CPU even on an otherwise empty node.
- **ECC and redundancy solve different problems.** Memory error correction can catch corruption before an application replicates bad data. Spare nodes maintain capacity if a machine goes offline.
- **Placement matters.** [Measurements of thread and memory placement](https://www.usenix.org/publications/login/oct15/lepers) illustrate why results depend on the application and hardware.

---

## Common Mistakes

| Mistake | Problem | Solution |
|---------|---------|----------|
| Assuming a slow sync proves an election | Write latency and leader loss have different evidence | Check heartbeat gaps and observed leader changes alongside disk and network latency |
| Wrong CPU:RAM ratio | Stranded resources (idle CPU or insufficient RAM) | Profile your workloads first, then buy hardware to match the ratio |
| Skipping NUMA planning | Remote access can raise latency | Compare placements under load before adopting a stricter policy |
| Ignoring drive durability | Write endurance or power-loss behavior may be inadequate | Verify power-loss protection and endurance against workload requirements |
| Uniform hardware | Every node identical regardless of workload needs | Different node pools: compute, memory, storage, GPU — each sized to its workload |
| Maxing out day one | No expansion room for growth, forklift upgrade in eighteen months | Fill 60-70% of rack capacity, leave room for the next generation |
| Ignoring power budget | Rack overload during peaks or failover | Check validated system power and redundant feed capacity with the facilities team |
| No spare nodes | Replacements may have nowhere to run | Model the simultaneous failures and maintenance your service must tolerate |

---

## Quiz

### Question 1
You are building a Kubernetes cluster for a real-time analytics platform. The workload consists of 50 pods, each requiring 4 vCPU and 32 GB RAM. What server configuration would you choose, and how many nodes would you provision for production?

<details>
<summary>Answer</summary>

Total CPU needed is 50 multiplied by 4, which equals 200 vCPU, plus a thirty-percent headroom giving 260 vCPU. Total RAM needed is 50 multiplied by 32 GB, which equals 1,600 GB, plus thirty percent giving 2,080 GB. The CPU-to-RAM ratio of the workload is 1:8, which is memory-heavy.

Assume 32 cores with two threads each and 512 GB of RAM. After all overhead, allow 62 CPUs and 508 GB for applications. Round up both 260/62 and 2,080/508 to five nodes. Each node fits 15 whole pods. Five fit 75, enough for the 65-pod growth target. Add two spare workers for seven total.

With the same CPU but only 252 GB usable, each node fits seven pods. You would need ten workers for 65 pods before adding spares. Whole-pod fit matters even when aggregate memory looks adequate.
</details>

### Question 2
During a rollout, writes through the Kubernetes API stall. The control-plane nodes use SATA SSDs and WAL sync latency spikes to 80 ms. Can you conclude that etcd elected a new leader? What would you check first?

<details>
<summary>Answer</summary>

No. A slow sync can delay a write. In a three-member cluster, the leader can count its own durable entry and one follower’s copy toward the majority. Several proposals can share a disk sync. A slow third member might have little effect.

Check the configured timers. [etcd defaults](https://etcd.io/docs/v3.6/tuning/) are a 100 ms heartbeat interval and a 1,000 ms election timeout. A follower that stops hearing from the leader for its election timeout can start an election. An 80 ms spike alone establishes neither that gap nor an election.

Compare API latency with WAL sync p99 on each member, heartbeat warnings, peer latency and CPU pressure. Check increases in the leader-change counter against member logs, including startup elections. Identify the old and new leader before attributing an outage to a transition. Replay the load with isolated storage to test for contention.
</details>

### Question 3
Your company has 3 servers with 128 cores and 512 GB of RAM each. You want to run 5 Kubernetes clusters (dev, staging, three production environments). How would you architect this?

<details>
<summary>Answer</summary>

Five dedicated three-machine control planes would need 15 machines. Three physical hosts could run separate VMs, or you could share control-plane infrastructure. In either case model the loss of one host before accepting production tenants.

With [vCluster](https://www.vcluster.com/docs/vcluster/configure/control-plane/components/backing-store/database/sqlite), choose storage for the required durability and availability, and budget for shared workers. With Kamaji, include [tenant workers](https://kamaji.clastix.io/concepts/tenant-worker-nodes/) as separate machines or VMs. Measure aggregate API, database and workload demand. If the isolation or failure budget cannot be met on three hosts, change the design or add capacity.
</details>

### Question 4
Your procurement team suggests buying four massive 256-core / 2 TB servers instead of sixteen 64-core / 512 GB servers to save on rack space, since both options provide roughly the same total capacity. What operational risk does the four-server architecture introduce for Kubernetes?

<details>
<summary>Answer</summary>

With even placement a host outage displaces about a quarter of the pods on four large nodes versus a sixteenth on sixteen small ones. Check how many replacements can actually fit.

For example, 400 application pods distributed evenly mean 100 replacements versus 25. Check pod-count and IP limits as well as available CPU and memory. A burst of image pulls and volume attachments may slow recovery.

Compare recovery times and spare capacity after losing a node. Large nodes may still be necessary for demanding workloads. Consider training checkpoints and inference replicas on different hosts.
</details>

### Question 5
Redis p99 latency triples as other tenants start on a dual-socket server. Its resident memory is evenly split across two NUMA nodes. Does this prove a placement problem, and how would you investigate?

<details>
<summary>Answer</summary>

No. Memory residency tells you where pages live, not which CPU accesses them or how often. Check thread placement, CPU contention and memory pressure. Compare latency and throughput under equivalent load with aligned and split placement.

If locality matters, test a dedicated pool with CPU Manager static, Memory Manager Static and pod-scope single-node topology alignment. Set the required reservations, use Guaranteed Pods with integer CPU requests and check that they fit one NUMA node. Validate the change on drained test nodes before rollout.
</details>

### Question 6
A finance team challenges your hardware proposal: "ECC RAM costs ten percent more. We're already buying redundant nodes for failure tolerance — why not save the money on memory and let Kubernetes reschedule any pod that hits a memory error?" Walk through why this trade-off does not work the way they expect, and what failure modes ECC actually prevents.

<details>
<summary>Answer</summary>

Redundancy can replace a failed machine. A memory error can instead change an application value that then gets written and replicated as legitimate data. Moving the workload cannot reconstruct the original value.

[Single-error correction, double-error detection](https://www.kernel.org/doc/html/v6.11/driver-api/edac.html) corrects a single bad bit and detects two in a protected codeword. Protection and reporting depend on the platform. Monitor corrected and uncorrectable errors, and keep application integrity checks and tested backups.
</details>

### Question 7
Your team operates a 60-node cluster on dual-socket Intel servers with 25 GbE bonded NICs and Tier-1 NVMe storage. A new internal customer wants to run an eight-GPU H100 training pool on the same physical fleet, sharing the existing top-of-rack switches and PDUs. List the three hardware constraints you must verify before agreeing, and explain what fails if you skip the check.

<details>
<summary>Answer</summary>

1. **Host connectivity.** Check form factor, slot width, PCIe switches, GPU interconnects and bandwidth shared with NICs and storage. A physically compatible card can still encounter a bottleneck on the path to host memory.
2. **Power and cooling.** Compare maximum system draw and heat output with available rack capacity, including a failed feed. Ask facilities to validate the design before installation. An overloaded rack can lose power or throttle.
3. **Network.** Benchmark collective communication across nodes with the actual model. If the 25 GbE fabric saturates, GPUs may wait on synchronization. Include storage traffic and test the required throughput during failover.
</details>

### Question 8
You inherit a cluster where every node is a 96-core / 384 GB server bought eighteen months ago. The CPU utilization across the fleet averages 22 percent and RAM utilization averages 78 percent. The CTO asks why utilization is so unbalanced and whether the next refresh should buy "the same servers but more of them." What is your answer and your recommendation?

<details>
<summary>Answer</summary>

The utilization gap suggests a mismatch but gives no request ratio. Confirm the CPU denominator and compare peak usage, memory pressure and scheduling failures. Sum requests once per running pod. If the profile needs 8 GB per logical CPU, evaluate candidate servers near that ratio after overhead. Compare measured latency at expected load and cost projections for growth and failure scenarios. Idle CPU percentage does not translate directly into a percentage of the purchase cost.
</details>

---

## Hands-On Exercise: Size a Kubernetes Cluster

**Task**: Given a workload profile, calculate the hardware requirements for an on-premises Kubernetes cluster.

### Scenario
Your company is deploying a microservices platform with the following workloads:

- 120 API pods at 0.5 CPU and 1 GB RAM each.
- 30 worker pods at 2 CPU and 4 GB RAM each.
- 10 database pods at 4 CPU and 16 GB RAM each.
- 5 cache pods at 1 CPU and 8 GB RAM each (Redis).
- 15 monitoring pods at 0.25 CPU and 512 MB each (Prometheus, Grafana, exporters).

Use decimal GB throughout. In the worksheet, “cores” are logical CPUs, including sibling threads. Allow 30% for growth and two simultaneous worker failures. The separate three-member control plane must tolerate one failure. Select a dedicated etcd drive by measured performance. NVMe is a candidate here.

### Steps

1. **Calculate total resource needs**. Sum each pod class's CPU and RAM requests, then add the thirty-percent headroom.

```text
# CPU calculation
API:       120 x 0.5  = 60 cores
Workers:    30 x 2.0  = 60 cores
Databases:  10 x 4.0  = 40 cores
Cache:       5 x 1.0  =  5 cores
Monitoring: 15 x 0.25 =  3.75 cores
                Total = 168.75 cores
       + 30% headroom = 219.375 (plan for 220)

# RAM calculation
API:       120 x 1GB   = 120 GB
Workers:    30 x 4GB   = 120 GB
Databases:  10 x 16GB  = 160 GB
Cache:       5 x 8GB   =  40 GB
Monitoring: 15 x 512MB =   7.68 GB
                 Total = 447.68 GB (581.984 GB with growth, rounded up below)
          + 30% headroom = 582 GB
```

2. **Choose a server configuration.** Compare the workload's ratio with a candidate from your supplier. Assume two hardware threads per core and that all system overhead, including DaemonSets, is included in the deductions.

```text
# CPU:RAM ratio of workload: 220:582 ≈ 1:2.65
# Choose: Dual 32-core servers with 256GB RAM
# Note: K8s sees 1 CPU = 1 hyperthread (vCPU), so dual 32-core with SMT = 128 vCPUs

# Per node available to applications:
# CPU: 128 vCPUs - 2 system = 126 vCPUs
# RAM: 256GB - 4GB system = 252GB

# By CPU: 220 / 126 = 2 nodes (rounded up)
# By RAM: 582 / 252 = 3 nodes (rounded up)
# Bottleneck: RAM → need 3 worker nodes

# With N+2: 5 worker nodes
# Plus 3 control plane nodes (dedicated, smaller)

# TOTAL: 8 servers
# - 3x CP: 8 cores, 32GB RAM, 200GB NVMe each
# - 5x Worker: dual 32-core (128 vCPUs), 256GB RAM, 2x 3.84TB NVMe each
```

3. **Compare costs.** Use these hypothetical quotes for equivalent service, including operations on both sides. Check current prices, performance and capacity before making a real decision.

```text
# Control plane servers: 3 x ~$6K = $18K
# Worker servers: 5 x ~$15K = $75K
# Networking (2 ToR + cabling): ~$20K
# Total hardware: ~$113K
#
# Assume a comparable cloud service costs $6,140/month:
# $6,140 x 36 months = $221,040
# On-prem 3-year TCO (incl ops): ~$113K + $150K ops = $263K
# Difference: about $42K more on premises over three years
```

Repeat the calculation for the workload you expect in three years. Include staffing, facilities, support, networking, storage and data transfer consistently. Record whether the quotes cover the same redundancy and growth assumptions.

### Success Criteria
- [ ] Total CPU and RAM calculated with 30% headroom from the per-pod-class breakdown
- [ ] CPU:RAM ratio identified and matched to a specific server SKU
- [ ] Node count includes N+2 redundancy and is justified against the binding dimension (CPU or RAM)
- [ ] Control-plane and worker nodes sized separately with different SKUs
- [ ] etcd drive choice justified by sync latency and throughput under load, with a plan to check heartbeat timing and leader changes separately
- [ ] Hardware cost estimated and compared to the equivalent cloud spend over a three-year horizon

---

## Next Module

Continue to [Module 1.3: Cluster Topology Planning](../module-1.3-cluster-topology/) to learn how to organize your clusters — how many, where, and what architecture pattern to use.

## Sources

- [Kubernetes Node Resource Managers](https://kubernetes.io/docs/concepts/policy/node-resource-managers/) — CPU, memory, and topology-aware allocation behavior that directly affects server-sizing decisions.
- [Reserve Compute Resources on a Node](https://kubernetes.io/docs/tasks/administer-cluster/reserve-compute-resources/) — Defines kube-reserved, system-reserved, and eviction thresholds used in allocatable capacity math.
- [Node Allocatable Resources](https://kubernetes.io/docs/concepts/architecture/nodes/#allocatable) — Explains capacity versus allocatable and what the scheduler actually consumes.
- [Configure the CPU Manager Policy](https://kubernetes.io/docs/tasks/administer-cluster/cpu-management-policies/) — Static versus none policies for whole-core pinning on latency-sensitive pools.
- [Control Topology Management Policies on a Node](https://kubernetes.io/docs/tasks/administer-cluster/topology-manager/) — NUMA alignment policies including `single-numa-node` for databases and caches.
- [Memory Manager System Configuration](https://kubernetes.io/docs/tasks/administer-cluster/memory-manager/) — Static memory pinning paired with Topology Manager on bare-metal pools.
- [Assign Memory Resources to Containers and Pods](https://kubernetes.io/docs/tasks/configure-pod-container/assign-memory-resource/) — Request/limit semantics and OOM behavior that drive RAM sizing.
- [Considerations for Large Clusters](https://kubernetes.io/docs/setup/best-practices/cluster-large/) — Pods-per-node defaults, scaling limits, and control-plane pressure at scale.
- [Pod Disruption Budgets](https://kubernetes.io/docs/concepts/workloads/pods/disruptions/#pod-disruption-budgets) — How `minAvailable` / `maxUnavailable` translate into minimum node headroom during maintenance.
- [etcd hardware](https://etcd.io/docs/v3.6/op-guide/hardware/), [tuning](https://etcd.io/docs/v3.6/tuning/) and [fio options](https://fio.readthedocs.io/en/latest/fio_doc.html) — storage performance, election timing and sync tests.
- [Kafka producer acknowledgments](https://kafka.apache.org/41/configuration/producer-configs/) and [disk flush policy](https://kafka.apache.org/41/operations/hardware-and-os/).
- [Dell PowerEdge for Kubernetes reference architecture](https://infohub.delltechnologies.com/en-us/l/dell-poweredge-for-kubernetes-2-0/kubernetes-node-sizing-considerations/) — Vendor-neutral node sizing patterns for worker and control-plane roles (verify SKU against your workload profile).
- [Thread and Memory Placement on NUMA Systems: Asymmetry Matters](https://www.usenix.org/publications/login/oct15/lepers) — Authoritative NUMA placement performance data for dual-socket sizing decisions.
