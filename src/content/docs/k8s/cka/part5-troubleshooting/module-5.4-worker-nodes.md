---
title: "Module 5.4: Worker Node Failures"
slug: k8s/cka/part5-troubleshooting/module-5.4-worker-nodes
sidebar:
  order: 5
revision_pending: false
lab:
  id: cka-5.4-worker-nodes
  url: https://killercoda.com/kubedojo/scenario/cka-5.4-worker-nodes
  duration: "45-55 min"
  difficulty: advanced
  environment: kubernetes
---
:::caution[Use caution with commands]
Some commands on this page may delete resources or files you already have. We are fixing them. Until then, run the commands only in an environment you can afford to lose.
:::

> **Complexity**: `[MEDIUM]` - Critical for cluster operations
>
> **Time to Complete**: 45-55 minutes, an unmeasured planning estimate; lab cluster creation is excluded.
>
> **Prerequisites**: [Module 5.1 (Methodology)](../module-5.1-methodology/), [Module 1.1 (Control Plane Deep-Dive)](../../part1-cluster-architecture/module-1.1-control-plane/)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Lesson checked against Kubernetes 1.37 documentation, release notes and source on 2026-11-29; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

---

## What You'll Be Able to Do

- **Diagnose** a worker node that `kubectl get nodes` shows as `NotReady` by reading its `Ready` condition (`False` or `Unknown`), its reason and message, its Lease heartbeat, its taints, and node-local systemd and journal evidence.
- **Evaluate** `MemoryPressure`, `DiskPressure`, and `PIDPressure` conditions, the kubelet's eviction thresholds and ranking, and choose immediate containment steps that reduce cascading workload failures.
- **Debug** kubelet and container runtime integration failures with `journalctl`, `systemctl`, CRI socket checks, and `crictl` inspection.
- **Implement** safe node recovery procedures with cordon, drain, restart, reset, rejoin, and deletion workflows while respecting disruption constraints.
- **Design** a worker-node eviction and maintenance response that accounts for taint-based eviction timing, node-pressure thresholds, and graceful and non-graceful node shutdown.

## Why This Module Matters

Hypothetical scenario: a host-wide monitoring agent starts leaking memory after a routine rollout. At first only one worker node reports higher memory usage, but the DaemonSet runs everywhere, so the same failure pattern begins appearing across the node pool. The kubelet starts asserting `MemoryPressure`, new pods without a matching toleration stop landing on affected nodes, the kubelet evicts pods to protect the hosts, and evicted workloads move onto the remaining healthy nodes, increasing their pressure as well. The outage is not caused by a single broken application; it is caused by the node layer losing the capacity and control loops that every application depends on.

Worker nodes are the factory floor of a Kubernetes cluster. The control plane can schedule, observe, and reconcile, but the actual containers run on machines with finite memory, disks, network paths, process IDs, certificates, and local services. The kubelet acts like the floor supervisor, the container runtime is the heavy machinery, and node resources are the raw materials. If the supervisor is unable to report status, the machinery is unable to start containers, or the raw materials run out, the scheduler's best intentions do not matter until the node is recovered or isolated.

This module teaches a practical sequence for diagnosing worker node failures without guessing. You will start from the API server's view, move to the node's local operating system evidence, inspect kubelet and container runtime integration, evaluate resource pressure, distinguish network partitions from local crashes, and then choose a recovery path. The exam value is obvious because CKA troubleshooting tasks often present a node that is unhealthy for one concrete reason. The production value is larger: calm node diagnosis prevents a local failure from becoming a fleet-wide incident.

The habit you are building is evidence ordering. Kubernetes exposes many symptoms, and several of them can be true at the same time during a node incident. A pod may be `Pending` because the node is under pressure, because the scheduler is honoring a cordon, because the runtime is unavailable, or because the control plane has stopped trusting the node heartbeat. If you collect those signals in a stable order, the failure usually narrows quickly; if you jump straight to repair commands, you may change the system before you understand the fault.

## Reading Node Status Like an Operator

Kubernetes does not continuously log into worker nodes to see if they are alive. Instead, the kubelet on each node publishes two kinds of heartbeat to the API server. It renews a Lease object with the node's name in the `kube-node-lease` namespace every 10 seconds by default, and it updates the Node's `.status` when something changes or, failing that, every 5 minutes (`nodeStatusReportFrequency`). The node lifecycle controller in kube-controller-manager watches those heartbeats. If it hears nothing for `--node-monitor-grace-period`, 50 seconds by default, it sets the node's conditions to `Unknown` itself. That distinction matters because the control plane's view is always a report, not the node itself. A node can be running containers while the API server sees it as `Unknown`, and a node can be reachable by SSH while the kubelet is failing to authenticate or post status.

The first diagnostic question is therefore not "what is broken?" but "which observer says it is broken?" `kubectl get nodes` tells you what the API server currently believes. `kubectl describe node` shows conditions, recent events, addresses, capacity, allocatable resources, and taints. SSH, `systemctl`, `journalctl`, `df`, `free`, and `crictl` tell you what is happening locally. A good troubleshooter deliberately switches between those viewpoints instead of trusting one command as the whole truth.

Think of the node object as a dashboard fed by field reports. It is authoritative for scheduling decisions, but it is still a summary of messages that had to travel from the node to the API server. When the reporting path is damaged, the dashboard can be stale, incomplete, or conservative. That is why `Unknown` is not the same as "everything on the host has died," and why a reachable host is not automatically a healthy Kubernetes node.

```mermaid
graph TD
    A[Node conditions] --> B{Ready}
    B -->|True| C[kubelet healthy and posting status]
    B -->|False| D[kubelet is reporting a problem: read reason and message]
    B -->|Unknown| E[No heartbeat within the grace period: kubelet or path to API]
    A --> P[Pressure conditions]
    P --> F[MemoryPressure]
    P --> G[DiskPressure]
    P --> H[PIDPressure]
    F -.->|True| T[NoSchedule pressure taint, kubelet may evict locally]
    G -.->|True| T
    H -.->|True| T
    A --> N[NetworkUnavailable, set by some network providers]
```

The `Ready` condition summarizes whether the kubelet is healthy and the node can accept pods. Its three values mean different things. `True` means the kubelet is posting ready status. `False` means the kubelet is alive and reporting a problem, such as a container runtime that is down or a pod network that is not ready; the condition's reason and message name it. `Unknown` means the node controller has not heard from the kubelet within the grace period, so nobody on the node is reporting at all. Read it together with the pressure conditions, but do not expect them to flip it. `MemoryPressure=True`, `DiskPressure=True`, or `PIDPressure=True` means the kubelet has met an eviction threshold for memory, disk space or inodes, or process IDs. The node can stay `Ready` while under pressure: the control plane adds a matching `NoSchedule` taint (`node.kubernetes.io/memory-pressure`, `node.kubernetes.io/disk-pressure` or `node.kubernetes.io/pid-pressure`) and the kubelet may evict pods locally. The scheduler checks taints, not conditions, so it keeps every new pod without a matching toleration off the node, whatever its QoS class. DaemonSet pods get these tolerations from the DaemonSet controller. The optional `PodTolerationRestriction` admission plugin, which is not enabled by default (kubeadm enables only `NodeRestriction` beyond the defaults), would add the `node.kubernetes.io/memory-pressure` toleration to every pod whose QoS class is not `BestEffort`; that is the case the Taints and Tolerations page describes. QoS does matter at the kubelet's own admission check: under memory pressure alone the kubelet still admits a pod bound to the node unless it is `BestEffort` without the toleration, and under disk or PID pressure it rejects every pod that is not critical. `NetworkUnavailable=True` means the node's network is not correctly configured; it is set by a cloud route controller or by some network plugins, so on many clusters the condition is simply absent.

Events add time and texture to those conditions. A condition tells you the current or recently observed state, while events often reveal the transition path: image garbage collection failed, eviction thresholds were met, kubelet stopped posting status, or the scheduler avoided the node because of taints. In a timed exam, scan events for the newest repeated warning. In production, preserve those events in incident notes because they explain why a later repair worked and whether the same failure is likely to repeat.

`kubectl get nodes` compresses all of this into one STATUS column, and it hides the difference you most need. It prints `Ready` only when the `Ready` condition is `True`; for both `False` and `Unknown` it prints `NotReady`. It prints `Unknown` only when the node has no `Ready` condition at all, which is normal for a node that has just registered. `SchedulingDisabled` is not a condition either: it means the node is cordoned, which sets `spec.unschedulable`.

| STATUS column | `Ready` condition | What it tells you | Common causes |
|---------------|-------------------|-------------------|---------------|
| `Ready` | `True` (reason `KubeletReady`) | The kubelet is posting ready status | Normal operation |
| `NotReady` | `False` (reason `KubeletNotReady`) | The kubelet is alive and reports a problem; read the message | Container runtime down, pod network not ready, node shutting down |
| `NotReady` | `Unknown` (reason `NodeStatusUnknown`) | No heartbeat within the grace period | kubelet stopped or crashed, host down, network path to the API broken |
| `Unknown` | absent | The node has not reported a `Ready` condition yet | Node still registering |
| `...,SchedulingDisabled` | any | `spec.unschedulable` is set | `kubectl cordon` or `kubectl drain` |

Use the control plane view to classify the failure before touching the node. A `NotReady` node with `Ready=False` and a runtime message is different from one with `Ready=Unknown` that has stopped posting heartbeats. A `Ready,SchedulingDisabled` node may be healthy but deliberately cordoned. A node that is `Ready` but has repeated image pull or runtime events may have a local container runtime, registry, DNS, or disk problem that has not yet crossed the threshold into node-level failure.

```bash
# Quick status
kubectl get nodes

# Detailed conditions (and the Events at the end of the output)
kubectl describe node <node-name>

# Ready status and reason per node: tells False from Unknown
kubectl get nodes -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,REASON:.status.conditions[?(@.type=="Ready")].reason'

# Every condition of one node with its status and reason
kubectl get node <node-name> -o jsonpath='{range .status.conditions[*]}{.type}{"="}{.status}{" ("}{.reason}{")"}{"\n"}{end}'

# When did the kubelet last renew its Lease heartbeat?
kubectl get lease <node-name> -n kube-node-lease -o jsonpath='{.spec.renewTime}{"\n"}'
```

The node controller turns a `Ready` condition that stays `False` or `Unknown` into taints: `node.kubernetes.io/not-ready` for `False` and `node.kubernetes.io/unreachable` for `Unknown`, each with both `NoSchedule` and `NoExecute` effects. The important operational lesson is that Kubernetes intentionally delays some reactions because short network blips are common. Immediate eviction on every missed heartbeat would create more disruption than it solves.

**Pause and predict:** if a node becomes `Unknown`, do the containers that were already running on that machine immediately stop? Think about which component starts containers, which component reports status, and which component can still be alive when the API server loses contact with the node.

<details>
<summary>Answer</summary>

The answer is usually no. Existing containers may continue running if the node and runtime are alive, even while the control plane lacks confirmed status. The node controller marks the node's pods not ready, so Services stop routing to them, and the scheduler avoids placing new work there. Eviction may eventually replace pods elsewhere, but that is a control-plane decision. This is why node troubleshooting always separates application liveness, container runtime state, kubelet reporting, and API visibility.
</details>

Use this distinction to choose whether your next check belongs in the API, on the host, or in workload-level observations before you change recovery behavior.

This distinction also explains why application owners may report mixed symptoms. A client that bypasses Services and talks to a pod IP directly can still succeed while `kubectl get pods` shows the pod as not ready. A replacement pod can start elsewhere only after controller logic decides the old pod should no longer count. A `kubectl logs` command can fail, because the API server fetches logs from the kubelet on port 10250, while the container's log file still exists on the node. Worker-node troubleshooting is the practice of reconciling those perspectives without assuming they should all change at the same instant.

## Taints, Evictions, and Node Failure Timing

When a node is not ready or unreachable, Kubernetes does not simply flip a status label and hope people notice. The control plane adds taints that shape two behaviors: new pods should not be scheduled there, and existing pods may eventually be evicted if their tolerations expire. Unless a pod or its controller sets these tolerations itself, the `DefaultTolerationSeconds` admission plugin gives every pod a `NoExecute` toleration for `node.kubernetes.io/not-ready` and `node.kubernetes.io/unreachable` with `tolerationSeconds: 300`. That is why pods can appear to linger on an unhealthy node for the first five minutes of a failure, on top of the 50 seconds before the node is marked `Unknown`. DaemonSet pods get the same tolerations without `tolerationSeconds`, so they are never evicted for these two taints.

That delay is a feature, not negligence. Distributed systems experience transient packet loss, routing convergence, maintenance windows, cloud host pauses, and overloaded API paths. If Kubernetes immediately rescheduled every workload after a brief node heartbeat interruption, it would amplify noise into churn. The default behavior gives the node a chance to recover, then moves work only after the failure appears sustained enough to justify disruption.

Since Kubernetes v1.29, taint-based eviction has been handled by its own `taint-eviction-controller` in kube-controller-manager, separate from the node lifecycle controller that applies the taints. To disable it, add `-taint-eviction-controller` to the existing `--controllers` list, replacing a positive `taint-eviction-controller` entry if present. Keep the other entries, including `*` for the default controllers. With kubeadm's default list, use `--controllers=*,bootstrapsigner,tokencleaner,-taint-eviction-controller`. <!-- exam-version-literal: historical 1.29 --> For day-to-day troubleshooting, you do not usually tune this controller during an incident. You identify whether the observed pod delay is expected toleration behavior, a PodDisruptionBudget constraint on a drain, a zone-wide eviction throttle, or a sign that a controller is not running.

The eviction system also has throttles to avoid overwhelming the rest of the cluster during broad failures. kube-controller-manager taints nodes for eviction at `--node-eviction-rate` (0.1 nodes per second by default) while a zone is healthy. A zone counts as unhealthy when at least `--unhealthy-zone-threshold` (0.55) of its nodes, and at least three, are not ready. Then the rate drops to `--secondary-node-eviction-rate` (0.01), or to zero in a zone of `--large-cluster-size-threshold` (50) nodes or fewer. These defaults exist because mass node failure is different from single-node failure. If a whole zone goes dark, evicting everything at full speed can stampede the surviving nodes, trigger image pulls, overload storage, and turn recovery into a second outage.

The practical implication is that "why are pods still there?" is not a single question. They may still be there because the node toleration has not expired, because a custom toleration permits longer residence, because an eviction throttle slowed replacement, because the controller manager is unhealthy, or because the pod is managed by a controller that must create a replacement before traffic recovers. There is one more case: the API server cannot reach the kubelet on a partitioned node, so a pod the control plane has deleted may keep running there until the partition heals. Before changing flags or deleting pods, inspect taints, tolerations, controller ownership, and cluster capacity. These small checks prevent you from mistaking deliberate safety behavior for a stuck control plane.

| Failure signal | Kubernetes reaction | Why it matters during diagnosis |
|----------------|---------------------|---------------------------------|
| `Ready=False` | `node.kubernetes.io/not-ready` taint, `NoSchedule` and `NoExecute` | The kubelet is still reporting a problem, so read the condition's message and recent events. |
| `Ready=Unknown` | `node.kubernetes.io/unreachable` taint, `NoSchedule` and `NoExecute`; pods marked not ready | The control plane lacks trustworthy status, so test the node's reachability and node-local services. |
| Default `tolerationSeconds: 300` | Ordinary pods stay bound for 5 minutes after the taint appears | Delayed replacement is normal, not a scheduler bug. |
| Custom tolerations | Pods with a longer or unlimited toleration stay longer | Workloads that tolerate the taint can outlive the default window. |
| Node-pressure condition | `NoSchedule` pressure taint; the kubelet may evict locally | These evictions are emergency host protection, not voluntary disruption. |

Before running this, what output do you expect from a node that is reachable but under memory pressure? You should expect `Ready` to stay `True` while `MemoryPressure=True` is the decisive condition, and you should expect the `node.kubernetes.io/memory-pressure:NoSchedule` taint. If you only look at the STATUS column of `kubectl get nodes`, you miss the pressure signal that explains pending pods and local evictions.

The CKA exam tends to reward this timing awareness. A candidate who deletes pods immediately after seeing `Unknown` may create unnecessary noise, while a candidate who checks node conditions, taints, kubelet state, and pod tolerations can explain why workloads have or have not moved. In production, the same discipline prevents false conclusions such as "Kubernetes failed to reschedule" when Kubernetes is deliberately waiting for a toleration window or throttling evictions across an unhealthy zone.

Eviction timing also affects communication. If a service is degraded because one node is unreachable, telling the team "pods should move in about six minutes" may be accurate for ordinary pods, but it is incomplete for StatefulSets, local storage, custom tolerations, and capacity-constrained clusters. A better incident update names the mechanism: the node is tainted unreachable, ordinary pods have default tolerations, the controller is expected to create replacements after the window, and we are verifying spare capacity before forcing anything.

## Debugging kubelet and Runtime Integration

The kubelet is the most important Kubernetes process on a worker node because it turns desired pod state into local container actions and reports reality back to the API server. It registers the node, watches for assigned pods, asks the runtime to create or remove containers, mounts volumes, runs probes, reports pod status, and manages static pods. If kubelet is down, misconfigured, or unable to authenticate, the node becomes operationally detached even when the underlying operating system is still running.

```mermaid
flowchart TD
    K[kubelet] --> R[Registers node with API server]
    K --> L[Renews its Lease heartbeat]
    K --> W[Watches for pod assignments]
    K --> M[Manages container lifecycle via runtime]
    K --> S[Reports node and pod status]
    K --> H[Runs probes: liveness, readiness, startup]
    K --> V[Mounts volumes]
    K --> P[Runs static pods]
    K -.->|Stops| N[Ready becomes Unknown after the grace period]
    N -.->|Result| X[Pods marked not ready, evicted after their toleration]
```

The kubelet does not run containers directly. It talks to a Container Runtime Interface implementation such as containerd or CRI-O over a local socket, and that runtime uses an OCI runtime such as `runc` or `crun` to create Linux namespaces, cgroups, and processes. This layered design is useful because each layer has a narrow job, but it also means a worker-node failure can appear as a kubelet problem while the actual fault is a missing socket, a stopped runtime, corrupted runtime storage, or kernel-level resource exhaustion.

Use the layer model to read error messages. If kubelet reports authentication failure, the path between kubelet and the API server is suspect. If kubelet reports CRI connection failure, the runtime layer is suspect. If the runtime reports cgroup or mount errors, the operating system and kernel configuration are suspect. If the container starts but readiness probes fail, the workload or pod network may be the better focus. This prevents the common habit of restarting whichever component printed the most recent error.

```mermaid
flowchart TD
    K[kubelet] -->|CRI - gRPC via unix socket| C[containerd / CRI-O]
    C -->|OCI - JSON spec| R[runc / crun - low-level runtime]
    R -->|System calls| L[Linux kernel: cgroups, namespaces]
```

Start kubelet debugging from the node, not from another pod. SSH to the affected host, inspect the systemd unit, then read recent logs before restarting anything. A restart can temporarily clear symptoms and erase useful timing, especially when the real issue is configuration, certificate expiry, API reachability, or runtime socket failure. Your goal is to identify the first error in the chain, not just the loudest error repeated during a crash loop.

```bash
# SSH to the node first
ssh <node-name>

# Check kubelet service status
sudo systemctl status kubelet

# Show the unit file and every drop-in that changes it
systemctl cat kubelet

# Follow kubelet logs
sudo journalctl -u kubelet -f

# Recent kubelet errors
sudo journalctl -u kubelet --since "10 minutes ago" | grep -i error
```

Where SSH is not available, the node log query API, stable since Kubernetes 1.36, can return the kubelet's journal through the API server with `kubectl get --raw "/api/v1/nodes/<node-name>/proxy/logs/?query=kubelet"`. It only works when the kubelet is configured with `enableSystemLogQuery: true` (the default is `false`) and the caller may use `nodes/proxy`, a powerful permission; Module 5.7 covers it. <!-- exam-version-literal: historical 1.36 -->

| Issue | Symptom | Diagnosis | Fix |
|-------|---------|-----------|-----|
| kubelet stopped | Node `NotReady`, `Ready=Unknown` | `systemctl status kubelet` | `systemctl start kubelet`, then find out why it stopped |
| kubelet crash loop | Node flapping | `journalctl -u kubelet` | Fix the configuration error the log names |
| Invalid configuration | Fails to start | Error in logs | Fix `/var/lib/kubelet/config.yaml` or the drop-in that changed it |
| Swap enabled | Fails to start: "running with swap on is not supported" | `swapon --show`, `failSwapOn` in the kubelet config | Disable swap, or deliberately configure swap support |
| cgroup v1 host | Fails to start on cgroup v1 | `stat -fc %T /sys/fs/cgroup` prints `tmpfs` | Move the node to cgroup v2 (`failCgroupV1` defaults to `true`) |
| Removed flag after an upgrade | Fails to start after the kubelet binary changed | Flag error in logs | Remove the flag from the unit, drop-in or flags file |
| API unreachable | `Ready=Unknown` | Network timeout in logs | Check network, firewall, API endpoint |
| Client certificate problem | TLS or x509 errors | Cert errors in logs | Repair kubelet client certificate rotation |
| Container runtime down | `Ready=False`, "container runtime is down" | Runtime errors in logs | Fix the configured CRI runtime (containerd, CRI-O, or cri-dockerd for Docker Engine) |

Three of those start failures are deliberate kubelet defaults. `failSwapOn` defaults to `true`, so the kubelet refuses to start on a host with swap enabled unless it is configured for swap. `failCgroupV1` defaults to `true` since Kubernetes 1.35, when cgroup v1 was deprecated, so the kubelet does not start on a cgroup v1 host by default. And in Kubernetes 1.37 the kubelet fails to start if a removed cAdvisor flag such as `--containerd` is still set, which can bite a node whose old unit file survived an upgrade. <!-- exam-version-literal: historical 1.35 1.37 -->

If kubelet is simply stopped, starting it is reasonable, but verify that the service is enabled for the next boot and that the node returns to a healthy state. If it immediately fails again, stop treating the restart as the fix and move back to logs and configuration. Many kubelet failures are deterministic: a bad flag, missing file, wrong CRI endpoint, invalid certificate, or unreachable API server will reproduce every time.

```bash
# Start kubelet
sudo systemctl start kubelet

# Enable on boot
sudo systemctl enable kubelet

# Check status
sudo systemctl status kubelet
```

On a kubeadm node, kubelet configuration comes from several files, and each has its own reload rule. `/var/lib/kubelet/config.yaml` holds the cluster-wide `KubeletConfiguration` that kubeadm downloads from the `kubelet-config` ConfigMap. `/var/lib/kubelet/instance-config.yaml` holds per-node values; in Kubernetes 1.37 kubeadm writes the node's CRI socket there as `containerRuntimeEndpoint`, where older kubeadm releases passed a `--container-runtime-endpoint` flag. `/var/lib/kubelet/kubeadm-flags.env` holds the remaining flags kubeadm passes, and the systemd drop-in `10-kubeadm.conf` (in `/usr/lib/systemd/system/kubelet.service.d/` for the kubeadm packages) assembles the command line. A damaged YAML file can prevent startup. A changed systemd unit or drop-in is not used until `systemctl daemon-reload` runs. A stale runtime endpoint can point kubelet at the wrong socket after a runtime migration. These are boring details, but they are exactly where many node repairs succeed. <!-- exam-version-literal: example 1.37 -->

The kubelet also has its own drop-in mechanism, separate from systemd's: started with `--config-dir`, it reads every `*.conf` file in that directory in file-name order, each replacing the fields it sets. Flags on the command line still win over every file. Because the effective configuration can come from several files, read it from the running kubelet rather than reconstructing it: `kubectl get --raw "/api/v1/nodes/<node-name>/proxy/configz"` returns the configuration the kubelet is actually using.

```bash
# Check kubelet config file
sudo cat /var/lib/kubelet/config.yaml

# kubeadm per-node configuration and flags
sudo cat /var/lib/kubelet/instance-config.yaml
sudo cat /var/lib/kubelet/kubeadm-flags.env

# Unit file plus every systemd drop-in, wherever it lives
systemctl cat kubelet

# The configuration the running kubelet actually uses (from a workstation)
kubectl get --raw "/api/v1/nodes/<node-name>/proxy/configz" | jq '.kubeletconfig'

# After fixing a unit or drop-in, reload systemd, then restart
sudo systemctl daemon-reload
sudo systemctl restart kubelet
sudo systemctl status kubelet  # Verify service started
```

Certificate problems deserve special attention in kubeadm-style clusters. The kubelet authenticates to the API server with a client certificate, and kubeadm configures automatic rotation of it: `/etc/kubernetes/kubelet.conf` points at `/var/lib/kubelet/pki/kubelet-client-current.pem`, which the kubelet replaces before the certificate expires. An expired kubelet client certificate therefore usually means rotation failed, and the API server logs errors such as `x509: certificate has expired or is not yet valid`. The kubeadm troubleshooting guide documents the repair: back up and remove the broken kubelet credentials on the node, generate a new `kubelet.conf` for that node from a control plane node, restart the kubelet, and point `kubelet.conf` at the rotated certificate.

Do not confuse certificate expiry with generic network loss. A network failure usually produces connection timeouts, refused connections, or routing symptoms from many tools. A certificate failure often shows TLS handshake, authorization, or client certificate messages while basic connectivity to the API endpoint may still work. That difference matters because opening firewall ports will not fix an expired certificate, and rejoining a node is excessive if the only fault is a temporary route change.

```bash
# Which certificate files does the kubelet use?
sudo grep -i cert /etc/kubernetes/kubelet.conf /var/lib/kubelet/config.yaml

# Verify the rotated client certificate exists and when it expires
sudo ls -la /var/lib/kubelet/pki/
sudo openssl x509 -noout -enddate -in /var/lib/kubelet/pki/kubelet-client-current.pem

# If rotation failed, follow "Kubelet client certificate rotation fails"
# in the kubeadm troubleshooting guide rather than resetting the node.
```

The runtime side of the investigation begins with containerd or CRI-O service health, then moves to the socket and finally to direct CRI inspection. `crictl` is valuable because it talks to the local runtime rather than the Kubernetes API. When the API server is unreachable, or the kubelet is down so `kubectl logs` cannot reach it, `sudo crictl logs <container-id>` can still show what is happening on that host. The Kubernetes `crictl` guide says to download the `crictl` release that corresponds to your Kubernetes version.

```bash
# Check containerd (most common)
sudo systemctl status containerd
sudo crictl info

# Check container runtime socket
ls -la /run/containerd/containerd.sock

# List containers with crictl
sudo crictl ps

# List images
sudo crictl images
```

When the runtime stops answering, the kubelet does not become `Unknown`, because it can still post status. Its runtime check fails, and once the runtime has not answered for 30 seconds the kubelet reports `Ready=False` with reason `KubeletNotReady` and a message that includes `container runtime is down`. That `False` plus message is the fingerprint that separates a runtime fault from a kubelet or network fault.

| Issue | Symptom | Diagnosis | Fix |
|-------|---------|-----------|-----|
| containerd stopped | `Ready=False`, "container runtime is down"; new pods stay `ContainerCreating` | `systemctl status containerd` | `systemctl start containerd` |
| Socket missing or wrong path | kubelet errors naming the socket | Compare the socket path with `containerRuntimeEndpoint` | Restart containerd or fix the endpoint |
| Disk full | Container create fails | `df -h`, `df -i` | Clean up disk |
| Image pull fails | `ImagePullBackOff` | Check registry access | Fix registry auth or reachability |
| Resource exhausted | Random container failures | Check cgroups and kernel logs | Increase resources |

If containerd has crashed, restart it, then check both runtime and kubelet logs. A runtime restart does not automatically fix disk exhaustion, corrupt images, registry DNS failures, or cgroup problems. Treat the restart as a test that tells you whether the runtime can come back cleanly. If it remains unhealthy, the error messages after the restart are often more useful than the stale errors before it.

```bash
# Start containerd
sudo systemctl start containerd

# Check status
sudo systemctl status containerd

# Check logs for issues
sudo journalctl -u containerd --since "10 minutes ago"
```

Configure `crictl` explicitly if the host does not already point it at the correct CRI socket. This avoids confusing failures where `crictl` is healthy but looking at the wrong endpoint. After configuration, inspect containers, logs, and metadata directly. In a node outage, this can confirm whether the application container is still running, whether it exited locally, or whether the kubelet only lost the ability to report its state.

```bash
# Configure crictl for containerd
cat <<EOF | sudo tee /etc/crictl.yaml
runtime-endpoint: unix:///run/containerd/containerd.sock
image-endpoint: unix:///run/containerd/containerd.sock
timeout: 10
debug: false
EOF

# List all containers (including stopped)
sudo crictl ps -a

# Get container logs
sudo crictl logs <container-id>

# Inspect container
sudo crictl inspect <container-id>
```

Worked example: suppose `kubectl describe node worker-a` shows `Ready=False` with the message `container runtime is down`, and SSH still works. `systemctl status kubelet` reports active, and `journalctl -u kubelet` repeatedly shows `Container runtime sanity check failed` with a connection error for `unix:///run/containerd/containerd.sock`. At that point, restarting kubelet first is a weak move because kubelet is only reporting that its dependency is missing. Check `systemctl status containerd`, verify the socket path, inspect containerd logs, and then restart or repair the runtime before returning to kubelet.

## Resource Pressure, Local Evictions, and Host Survival

Worker nodes are finite Linux machines. They can run out of memory, disk space, free inodes, process identifiers, or practical I/O capacity long before the cluster as a whole looks full. The kubelet watches several resource signals and asserts node-pressure conditions when thresholds are crossed. That behavior protects the host from total lockup, but it also means pods can be killed locally even when no human issued a drain and no PodDisruptionBudget allowed voluntary disruption.

Resource pressure is often the point where scheduling theory becomes hardware reality. A deployment may request modest resources, but the node also runs the kubelet, runtime, logging agents, CNI components, storage plugins, kernel work, and every DaemonSet placed on that host. Overcommitment can be reasonable when workloads are bursty, yet it becomes dangerous when many containers peak together or a host-level agent consumes resources outside normal pod expectations. During an incident, compare desired allocation with actual consumption so you know whether the fix belongs in workload sizing, node capacity, daemon behavior, or emergency cleanup.

```mermaid
mindmap
  root((Resource Pressure))
    Memory
      memory.available below threshold
      MemoryPressure and local eviction
      Check: free -m
    Disk
      nodefs, imagefs or containerfs space or inodes low
      DiskPressure, image and container GC first
      Check: df -h and df -i
    PID
      pid.available below threshold
      PIDPressure, unable to fork
      Check: pid_max and process count
```

Node-pressure eviction is different from control-plane eviction after node failure. Taint-based eviction handles pods on nodes the control plane considers unhealthy or unreachable. Node-pressure eviction is performed by the kubelet on the node to reclaim resources before the operating system collapses. Because this is emergency host protection, the kubelet does not respect PodDisruptionBudgets. For a soft threshold it caps the termination grace period at `evictionMaxPodGracePeriod`; for a hard threshold it uses a 0-second grace period and kills the pod immediately. That is surprising only if you treat all pod movement as the same kind of eviction.

This difference changes how you explain impact to a team. A planned drain is a voluntary disruption and gives controllers, disruption budgets, and graceful termination a chance to shape the move. A pressure eviction is a local survival decision made under stress, and its priority is keeping the host alive enough to continue managing critical processes. If a database pod was evicted by memory pressure, the right question is not only "why did Kubernetes move it?" but also "why was this node allowed to reach an emergency threshold with that workload mix?"

```bash
# Check node conditions
kubectl describe node <node> | grep -A 10 Conditions

# On the node - check memory
free -m
grep -E "MemTotal|MemFree|MemAvailable" /proc/meminfo

# Check disk space and inodes
df -h
df -i
sudo du -sh /var/lib/containerd/*  # Container storage
sudo du -sh /var/log/*             # Log storage

# Check PIDs
cat /proc/sys/kernel/pid_max
ps -e --no-headers | wc -l
```

The kubelet's default hard eviction thresholds on Linux are `memory.available<100Mi`, `nodefs.available<10%`, `imagefs.available<15%`, `nodefs.inodesFree<5%`, and `imagefs.inodesFree<5%`. They are kubelet configuration, not magic constants embedded in your applications, so inspect the effective kubelet configuration when the behavior does not match your expectations. Customizing thresholds can be valid for specialized nodes, but tuning them during an outage is risky unless you understand whether the host is truly near failure.

When you set `evictionHard`, the defaults apply only if you set none of its signals. Specify any one threshold and every default signal you left out is set to zero, which disables it, unless you list all of them or set the kubelet configuration field `mergeDefaultEvictionSettings: true` (added in Kubernetes v1.33; the default is `false`). A partial override can silently remove protections you assumed still applied. <!-- exam-version-literal: historical 1.33 -->

```yaml
# Listing every default signal keeps all five protections in place.
evictionHard:
  memory.available: "100Mi"
  nodefs.available: "10%"
  nodefs.inodesFree: "5%"
  imagefs.available: "15%"
  imagefs.inodesFree: "5%"
```

The lab cluster in this module shows the trap in practice. kind configures its nodes with `evictionHard` set to `0%` for `nodefs.available`, `nodefs.inodesFree`, and `imagefs.available`, because a kind node's disk is really the host's disk and kind does not want the kubelet reclaiming it. Because only three signals are listed and `mergeDefaultEvictionSettings` stays `false`, the default `memory.available<100Mi` and `imagefs.inodesFree<5%` thresholds do not apply either. That is a sensible choice for a laptop and a dangerous one to copy into production.

When a threshold is crossed, the kubelet sets the matching node condition, and the control plane adds the matching `NoSchedule` taint, so the scheduler stops assigning new pods that do not tolerate it, as described under node status above. The kubelet first tries to reclaim node-level resources. For disk pressure it garbage-collects dead pods and containers and deletes unused images. If that is not enough, it evicts pods. For memory and disk space, it ranks pods exceeding their request for the pressured resource (memory or ephemeral storage) first, then lower Pod Priority first, then larger usage minus request first. For inode and PID pressure, the documented rule is lower Priority first because neither resource has pod requests. The implementation also compares reported usage and handles missing stats.

**Pause and predict:** if a pod using an `emptyDir` volume is evicted because the node is under memory or disk pressure, what happens to data stored in that volume?

<details>
<summary>Answer</summary>

The important clue is in the name. `emptyDir` is local ephemeral storage tied to the pod's life on that node, so eviction can destroy local contents even if the replacement pod starts cleanly elsewhere.
</details>

When planning recovery, identify which state is durable, which controller recreates it, and what evidence you need before deciding whether the service is safe to restore.

Memory pressure troubleshooting starts by proving whether the pressure is container-driven, host-driven, or an accounting problem. Compare per-pod usage (`kubectl top pods`, which needs metrics-server) with OS-level process lists, then inspect the workload that changed recently. If a single pod is consuming far beyond its request, eviction or deletion may be a containment step. If the pressure is caused by host daemons, logging agents, kernel memory, or a DaemonSet, rescheduling the application pods will not fix the node pool because the culprit follows every node. Two recent kubelet changes help here. Since Kubernetes 1.36 the kubelet exposes Linux Pressure Stall Information (PSI) metrics for the node and each pod, which show contention before a threshold is hit. In Kubernetes 1.37 the kubelet subtracts hugepage-reserved memory from `memory.available` on nodes with hugepages (the `HugepageAwareEviction` feature gate, beta and on by default), so such nodes reach `MemoryPressure` earlier and more accurately than before. <!-- exam-version-literal: historical 1.36 1.37 -->

A pod is `Guaranteed` when positive CPU and memory requests each equal their limits (at the pod level if set, otherwise in every container), `BestEffort` when it has no CPU or memory requests or limits, and `Burstable` otherwise. QoS class can help you estimate memory eviction risk. Any memory use places a `BestEffort` pod above its zero request, alongside any `Burstable` pod that exceeds its memory request. Within that group, a lower-priority `Burstable` pod ranks ahead of a higher-priority `BestEffort` pod for eviction.

```bash
# Find memory-hungry processes
ps aux --sort=-%mem | head -20

# Find pods using most memory (needs metrics-server)
kubectl top pods -A --sort-by=memory

# Options:
# 1. Kill unnecessary processes
# 2. Evict low-priority pods
# 3. Add more memory to node
```

Disk pressure often requires faster action because a full root filesystem can break logs, image pulls, container creation, kubelet state writes, and even interactive repair commands. Start with filesystem utilization, then identify whether image storage, container writable layers, journald, application logs, or unrelated host files are responsible. Check whether kubelet garbage collection is working, and preserve evidence when the root cause is unclear.

Disk diagnosis should include both bytes and inodes. A filesystem can have free gigabytes but no available inodes, which means new small files still fail. Container image layers, unpacked files, log fragments, and application scratch data all contribute differently depending on the node image and runtime configuration. The kubelet distinguishes up to three filesystems: `nodefs` (the kubelet's root and pod volumes and logs), `imagefs` (the runtime's images), and an optional `containerfs` for container writable layers when the runtime splits it from `imagefs` (the `KubeletSeparateDiskGC` feature, beta and on by default since Kubernetes v1.31). Pressure on one of them triggers different reclaim behavior than pressure on another, and `containerfs` thresholds follow `nodefs` or `imagefs` automatically rather than being set by hand. Read the node's actual runtime layout before assuming every disk warning points to the same directory. <!-- exam-version-literal: historical 1.31 -->

```bash
# Find large files on the root filesystem only
sudo find / -xdev -type f -size +100M -exec ls -lh {} \;

# Clean up old logs
sudo journalctl --vacuum-time=3d

# List stopped containers for inspection only. The kubelet removes them.
sudo crictl ps -a --state exited
```

PID pressure is less visible than memory or disk pressure, but it can be just as severe. Linux needs a free process ID to start a shell, run a probe, fork a helper, or create a new application process. A fork-heavy bug can make a node look haunted because even simple commands fail intermittently. Check the actual `pid_max`, count processes, and identify the user or container family generating most of them before raising limits. Raising the limit buys time; it does not correct runaway process creation.

Treat emergency relief and permanent prevention as separate work items. Killing a runaway process, deleting a low-priority pod, freeing space from old system logs, or raising a temporary PID limit may restore enough room for the node to respond. Leave image and container cleanup to the kubelet because external tools can delete containers it still needs, including the last stopped container and its logs after a restart. The permanent fix may be a workload limit, a log rotation policy, a DaemonSet rollback, a larger node shape, or fewer pods per node. If you stop at relief, the same pressure condition will return when the workload pattern repeats.

```bash
# Check current PID limit
cat /proc/sys/kernel/pid_max

# A fixed value such as 65536 could lower the current limit. Leave it unchanged.

# Find processes by count per user
ps aux | awk '{print $1}' | sort | uniq -c | sort -rn | head
```

Which approach would you choose here and why: delete the largest pod, drain the node, or cordon the node and collect evidence first? The best answer depends on blast radius. If the node is minutes from lockup, containment comes first. If the cluster has enough spare capacity and the cause is not obvious, cordon plus evidence collection can prevent new workload placement while preserving data for diagnosis. If a known low-priority workload is the culprit, targeted eviction may restore the node without moving unrelated pods.

## Network, Shutdown, and Recovery Paths

A worker node can have healthy services and plenty of resources while still failing cluster duties because the network path is broken. The node must reach the API server for heartbeats and pod updates, DNS for name resolution, registries for image pulls, other nodes for pod networking, and sometimes cloud or storage endpoints for volumes. Node network failures are especially confusing because application traffic, SSH, and API reachability can fail independently.

Separate the network paths by purpose. API server reachability keeps kubelet status and pod assignment flowing. Registry reachability determines whether new images can be pulled. Cluster DNS affects workloads that need service discovery. Pod overlay or routing paths determine whether pods can talk across nodes. SSH only proves a management path exists. A node can pass one of these tests and fail another, so a single successful ping should never end a node network investigation.

```mermaid
flowchart LR
    Node -->|port 6443| API[API Server]
    Node -->|varies based on CNI| Nodes[Other Nodes]
    Node -->|port 53| DNS[DNS Servers]
    Node -->|port 443| Reg[Container Registry]
    style API stroke:#f66,stroke-width:2px
```

Begin network diagnosis from the affected node, then compare with a healthy node. If only one node is unable to reach the API server, suspect host firewall rules, routes, interface addressing, node security groups, or local DNS configuration. If many nodes fail at once, look for shared control-plane reachability, network policy mistakes, CNI failure, or infrastructure routing. A single command rarely proves the cause; you need the pattern across nodes and destinations.

```bash
# Check basic connectivity
ping <api-server-ip>

# Check API server reachability and readiness
# (/healthz is deprecated; -k skips certificate checks, so this proves reachability, not trust)
curl -k https://<api-server>:6443/livez
curl -k https://<api-server>:6443/readyz

# Check the node's resolver (cluster Service names resolve only from Pods, not the host)
cat /etc/resolv.conf
nslookup <registry-hostname>

# Check firewall
sudo iptables -L -n
sudo firewall-cmd --list-all  # If using firewalld

# Check network interfaces
ip addr
ip route
```

| Issue | Symptom | Diagnosis | Fix |
|-------|---------|-----------|-----|
| Firewall blocking | API unreachable, `Ready=Unknown` | `nc -vz <api-server> 6443` or `curl -vk https://<api-server>:6443/readyz` | Open firewall ports |
| DNS failure | Name resolution fails | `nslookup` | Fix `/etc/resolv.conf` or the upstream resolver |
| IP address change | Node `NotReady` | Compare the node's `InternalIP` with `ip addr` | Reconfigure or rejoin |
| CNI plugin issues | Pod networking fails, `Ready=False` with a network-not-ready message | Check CNI pods and `/etc/cni/net.d` | Restart CNI, fix config |
| MTU mismatch | Intermittent failures | Check MTU settings | Align MTU values |

**Worker node ports** (services listening on the node):

| Port | Protocol | Component | Used by |
|------|----------|-----------|---------|
| 10250 | TCP | kubelet API (logs, exec, metrics) | Self, control plane |
| 10256 | TCP | kube-proxy health check | Self, load balancers |
| 30000-32767 | TCP and UDP | NodePort Services (default range) | All |

Workers connect **to** the control plane on port 6443 (API server). That endpoint is not a listener on the worker itself. The reverse path matters too: `kubectl logs`, `exec`, and `port-forward` travel from the API server to the kubelet on port 10250, so a firewall that blocks it breaks those commands while the node stays `Ready`.

**Control plane reference** (for reachability checks from worker nodes):

| Port | Protocol | Component | Purpose |
|------|----------|-----------|---------|
| 6443 | TCP | API server | Kubernetes API |
| 10259 | TCP | kube-scheduler | Scheduler health and metrics (local only) |
| 10257 | TCP | kube-controller-manager | Controller health and metrics (local only) |
| 2379-2380 | TCP | etcd | Client and peer |

Recovery begins once you know whether the node is reachable, whether kubelet can run, and whether the workload should be moved. If the node is healthy enough to participate, cordon first to stop new assignments, drain when you need to clear existing workloads, perform maintenance, and then uncordon after validation. If the node is not reachable, you may need infrastructure console access, forced power recovery, out-of-service taints for storage detachment behavior, or eventual node deletion.

The safest recovery action is the one that matches the node's current ability to cooperate. A responsive node with a running kubelet can drain ordinary pods and report progress. A partially responsive node may need cordon plus targeted service repair before a drain will complete. A powered-off node is unable to evict anything locally, so the control plane and storage system must handle replacement and detachment according to their rules. Matching the action to node cooperation prevents commands from hanging and prevents accidental data-loss decisions.

```mermaid
flowchart TD
    A{Node NotReady?} -->|Yes| R{Ready condition?}
    R -->|False| B{Can SSH to node?}
    R -->|Unknown| B
    B -->|NO| D[Check physical/VM, cloud console]
    B -->|YES| C{kubelet running?}
    C -->|YES| E[Read the Ready message, logs, runtime, certs, API connectivity]
    C -->|NO| F[Read why it stopped, then start kubelet]
    E --> G{Still NotReady after fixes?}
    F --> G
    G -->|Yes| H[Drain and rejoin node]
```

Graceful node shutdown lets the kubelet notice that the operating system is shutting down and terminate pods in an orderly way. On Linux it is controlled by the `GracefulNodeShutdown` feature gate, beta and enabled by default since Kubernetes v1.21, and it relies on systemd inhibitor locks; on Windows the `WindowsGracefulNodeShutdown` gate is beta and enabled by default since v1.34. Enabled is not the same as active. Both `shutdownGracePeriod` and `shutdownGracePeriodCriticalPods` default to zero, which leaves the feature doing nothing, so read the actual kubelet configuration before assuming a reboot is graceful. When it is configured, the kubelet sets the node's `Ready` condition to `False` with reason `KubeletNotReady` and the message "node is shutting down", rejects new pods, and terminates regular pods before critical ones within those periods; the evicted pods show the message "Pod was terminated in response to imminent node shutdown." <!-- exam-version-literal: historical 1.21 1.34 -->

Non-graceful shutdown is a different story. If a VM disappears, or the shutdown is not seen by the kubelet's shutdown manager, StatefulSet pods can get stuck `Terminating`, blocking replacements with the same names and leaving volumes attached. The `node.kubernetes.io/out-of-service` recovery taint has been stable since Kubernetes 1.28. `NoSchedule` blocks new scheduling for pods without a matching toleration. `NoExecute` also makes the taint-eviction controller start deleting running pods that lack a matching toleration. With either effect, the Pod garbage collector force-deletes pods already terminating on a node that is not Ready, and their volumes can be detached. Add the taint only after confirming the node is powered off and will stay off during recovery. Remove it once the pods have moved and the node has recovered. Record why the normal graceful path was unavailable. <!-- exam-version-literal: historical 1.28 -->

```bash
# Only after confirming the node is powered off, not restarting:
kubectl taint nodes <node-name> node.kubernetes.io/out-of-service=nodeshutdown:NoExecute

# After the pods have moved and the node is recovered, remove it yourself:
kubectl taint nodes <node-name> node.kubernetes.io/out-of-service=nodeshutdown:NoExecute-
```

Kubernetes 1.37 also adds alpha Node lifecycle conditions such as `GracefulNodeShutdownInProgress`, `DrainInProgress`, and `MaintenanceInProgress` behind the `NodeLifecycleConditions` feature gate, which is off by default. Expect not to see them on a default or exam cluster; the `Ready` condition's reason and message and the taints above remain the signals to read. **Kubernetes 1.38 difference:** `kubectl` 1.38 can write the `DrainInProgress` and `Drained` conditions during `kubectl drain` and `kubectl uncordon`, but only if you set `KUBECTL_DRAIN_NODE_CONDITIONS=true` in its environment; it is off by default. <!-- exam-version-literal: historical 1.37 1.38 -->

Drain and cordon solve different problems. `cordon` prevents new pods from landing on the node, but it does not move existing pods. `drain` cordons the node and evicts eligible pods, while respecting PodDisruptionBudgets for voluntary disruptions and requiring explicit handling for DaemonSets and `emptyDir` data. In an exam, using the wrong one wastes time. In production, using the wrong one can either fail to clear the node or disrupt more workloads than intended.

```bash
# Drain node (evicts pods through the Eviction API, honoring PodDisruptionBudgets)
kubectl drain <node-name> --ignore-daemonsets --delete-emptydir-data

# Cordon only (prevent new pods)
kubectl cordon <node-name>

# Uncordon (allow scheduling again)
kubectl uncordon <node-name>
```

Before rebuilding a kubeadm worker, back up or migrate needed `emptyDir` and node-local volume data. Add `--delete-emptydir-data` to the drain only after confirming those `emptyDir` contents can be discarded. DaemonSet pods and the mirror pods for static pods remain bound during drain, and evicted pods can stay bound while `Terminating`.

1. **Control plane — drain the worker.** Substitute its actual name for `worker-1` and keep using this control-plane shell for the later steps. Save the original node details so you can restore your own labels and taints.

   ```bash
   NODE=worker-1
   kubectl get node "$NODE" -o yaml > "${NODE}-before-reset.yaml"
   kubectl drain "$NODE" --ignore-daemonsets --timeout=120s
   kubectl get pods -A --field-selector "spec.nodeName=$NODE"
   kubectl get pods -A -o wide
   ```

   Before continuing, confirm that needed local data is saved and replacement pods are healthy on other nodes. If the drain times out because the kubelet is stopped and evicted pods are still `Terminating`, continue after the same checks for workloads that can move now. Pods that need the old pod removed first, such as StatefulSet pods with the same name, can be replaced only after the old Node is deleted and Pod garbage collection removes the old pods. Resolve other drain failures, such as evictions blocked by a PodDisruptionBudget, before proceeding.

2. **Control plane — print and save the join command.** Keep the printed command for step 5.

   ```bash
   sudo kubeadm token create --print-join-command
   ```

3. **Worker — reset the node.** Before running reset, copy any custom static pod manifests from `/etc/kubernetes/manifests` to a safe location outside `/etc/kubernetes` for step 5. If the worker joined with a custom `--cri-socket`, pass the same flag and value to reset. Confirm the prompt on the worker. Reset stops the kubelet, unmounts its mounts, and removes Kubernetes-managed containers. Resolve any cleanup errors and confirm the kubelet and old workload containers are stopped before proceeding.

   ```bash
   sudo kubeadm reset
   ```

4. **Control plane — delete the old Node object.** This clears the old cordon and removes any lingering `Ready` status that would make kubeadm reject a same-name join. Wait for pods bound to the old node to disappear before reusing its name, so Pod garbage collection can see that the node is gone. If the wait times out, check which pods are still bound and resolve their deletion before joining.

   ```bash
   (
     kubectl delete node "$NODE" || exit $?
     SECONDS=0
     while true; do
       pods=$(kubectl get pods -A --field-selector "spec.nodeName=$NODE" --request-timeout=5s -o 'jsonpath={range .items[*]}{.metadata.namespace}/{.metadata.name}{"\n"}{end}') || exit $?
       [[ -z "$pods" ]] && exit 0
       if (( SECONDS >= 120 )); then
         printf 'Timed out waiting for pods bound to %s:\n%s\n' "$NODE" "$pods" >&2
         exit 1
       fi
       sleep 2
     done
   )
   ```

5. **Worker — rejoin the cluster.** Run the saved command as `sudo kubeadm join ...`, keeping the endpoint, token, and CA hash from step 2. If this worker originally joined with a custom `--node-name` or `--cri-socket`, use the same value again. Restore any custom static pod manifests you saved.

6. **Control plane — verify readiness and restore scheduling metadata.** The worker should show `Ready` without `SchedulingDisabled`.

   ```bash
   kubectl wait --for=create "node/$NODE" --timeout=120s
   kubectl wait --for=condition=Ready "node/$NODE" --timeout=120s
   kubectl get nodes
   ```

   Use the saved node details to restore your own labels with `kubectl label node "$NODE" key=value` and your own taints with `kubectl taint node "$NODE" key=value:Effect`, substituting your original values. Check that replacement pods, including any that waited for the old Node to be deleted, are healthy.

To decommission a reachable worker, use the same drain and verification steps above, then reset the worker before deleting its node object. If the host is already gone and a drain is impossible, review the impact on workloads and storage before deleting the node object. Stateful workloads and local persistent volumes may need operator action before their replacements can start safely.

```bash
# Delete the node after drain and reset
kubectl delete node <node-name>
kubectl get nodes  # Verify node is removed
```

After recovery, validate more than `Ready=True`. Check that expected labels, taints, runtime versions, CNI files, kubelet configuration, and node allocatable resources match the rest of the pool. Confirm DaemonSets have returned, storage plugins are healthy, and a small test pod can schedule and reach cluster DNS. Many node repairs fail at this last step because the machine rejoins but lacks a label or daemon required by production workloads.

## Patterns & Anti-Patterns

Worker node repair works best when the team has repeatable habits rather than heroic improvisation. The patterns below are useful because they preserve evidence, reduce blast radius, and align with how Kubernetes actually moves from observation to scheduling and eviction. They also scale from a single CKA lab node to a production pool with autoscaling, maintenance windows, and multiple workload priorities.

| Pattern | When to Use | Why It Works | Scaling Considerations |
|---------|-------------|--------------|------------------------|
| Control-plane view first | Any node alert or CKA troubleshooting task | It classifies the `Ready` value and reason, pressure, taints, events, and scheduling state before local changes | Automate snapshots of `kubectl get nodes`, conditions, and events during incidents. |
| Node-local evidence second | The API reports unhealthy status but the host may still be reachable | `systemctl`, `journalctl`, `crictl`, and OS metrics reveal causes hidden from the API | Standardize SSH access, log retention, and host diagnostics across node images. |
| Effective config over files | A threshold, endpoint or shutdown setting does not behave as expected | `configz` shows what the running kubelet merged from its files and flags | Compare `configz` across nodes in a pool to find drift. |
| Cordon before uncertain repair | You need time to inspect a node without receiving new pods | It reduces new workload placement while preserving existing evidence | Pair with alerts for long-cordoned nodes so maintenance state does not linger. |
| Drain before planned maintenance | You need to reboot, patch, reset, or remove a node | It uses Kubernetes eviction logic rather than killing workloads blindly | Check PodDisruptionBudgets and cluster spare capacity before draining many nodes. |
| Runtime-aware cleanup | Disk pressure is tied to images, stopped containers, or logs | The kubelet handles images and containers, and journald manages its own logs | Use image garbage collection settings and log rotation to prevent repeated pressure. |

The anti-patterns are tempting because they feel fast. Restarting every service may temporarily hide a symptom. Deleting a node object may make a red status disappear. Raising PID or disk thresholds may delay an alert. Those actions are not inherently forbidden, but they become dangerous when they happen before classification, containment, and evidence collection.

Patterns also need boundaries. A drain is excellent for planned maintenance, but it may hang or cause excess disruption if the cluster lacks spare capacity or has strict disruption budgets. Runtime cleanup is helpful for disk pressure, but it is not a substitute for fixing log growth or image churn. Cordon is useful while investigating, but a forgotten cordon silently reduces cluster capacity. The best operators pair every pattern with a verification step that proves the node and the cluster returned to the intended state.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Restarting kubelet before reading logs | You lose timing clues and may chase a dependency failure as a kubelet failure | Capture `systemctl status` and recent `journalctl` output first. |
| Reading only the STATUS column | `NotReady` hides whether `Ready` is `False` or `Unknown`, and pressure never shows there | Read the `Ready` condition's status, reason and message, and the pressure conditions. |
| Treating `cordon` as workload evacuation | Existing pods keep running and maintenance remains blocked | Use `drain` when the goal is to clear workloads from the node. |
| Deleting a `NotReady` node immediately | You remove API state without understanding storage, workload, or recovery impact | Drain when possible, investigate reachability, then delete only when replacement is intended. |
| Overriding one `evictionHard` signal | Every unlisted default threshold is set to zero | List all signals or set `mergeDefaultEvictionSettings: true`, then check `configz`. |
| Cleaning runtime storage with `rm -rf` | You can corrupt runtime state or remove evidence needed for root cause | Let the kubelet reclaim unused images and containers, and manage system logs with journald. |
| Assuming all pod movement respects PodDisruptionBudgets | Node-pressure evictions are local emergency actions and do not respect them | Distinguish node-pressure eviction from `kubectl drain` and controller replacement. |

## Decision Framework

The fastest safe response comes from asking four questions in order. First, can the API server still see recent node status? Second, can you reach the host by SSH or infrastructure console? Third, are kubelet and the container runtime healthy locally? Fourth, is the node safe to keep in service, or should it be isolated and repaired? This sequence avoids jumping from symptom to destructive action.

Use the framework as a decision tree, not a checklist to finish mechanically. If `kubectl describe node` already shows `DiskPressure=True` and image garbage collection failures, you do not need to spend ten minutes proving that kubelet exists before checking disk. If SSH is dead and the cloud console shows the instance powered off, local `journalctl` commands are impossible until the host returns. The value of the framework is that it keeps your next command tied to the strongest current signal.

```mermaid
flowchart TD
    A[Node alert or failed workload] --> B[Check kubectl get nodes and describe node]
    B --> C{Ready condition?}
    C -->|True with pressure| D[Inspect resources and workload placement]
    C -->|False| E[SSH and read the message: runtime, network, shutdown]
    C -->|Unknown| F[Test host reachability and API network path]
    D --> G{Immediate host risk?}
    E --> H{Service or config repair clear?}
    F --> I{Node reachable outside API?}
    G -->|Yes| J[Cordon, contain culprit, drain if needed]
    G -->|No| K[Collect evidence and tune workload requests]
    H -->|Yes| L[Repair service, verify Ready, uncordon]
    H -->|No| M[Drain, reset, rejoin, or replace]
    I -->|Yes| E
    I -->|No| N[Use console, out-of-service handling, or delete after impact review]
```

| Situation | First Move | Next Check | Avoid |
|-----------|------------|------------|-------|
| `Ready=Unknown` and SSH fails | Check infrastructure console or VM health | Network path to API server and node power state | Restarting workloads from the API without knowing where they run. |
| `Ready=Unknown` but SSH works | Check whether kubelet is running, then API reachability from the node | kubelet journal, certificates, firewall, routes | Assuming the host is down because the API says `Unknown`. |
| `Ready=False` | Read the condition message, then inspect the named dependency | Container runtime, CNI, shutdown state | Restarting kubelet when the message names the runtime. |
| `MemoryPressure=True` | Compare top memory users with their requests | Pod Priority, usage minus request, DaemonSets, host daemons | Increasing eviction thresholds during active pressure. |
| `DiskPressure=True` | Check filesystem, inodes, image storage, logs | Kubelet garbage collection, log rotation, container writable layers | Random deletion under `/var/lib/containerd`. |
| Planned reboot | Cordon, drain, reboot, validate, uncordon | PodDisruptionBudgets, DaemonSet behavior, shutdown grace settings | Using cordon alone and assuming pods moved. |
| Irrecoverable host | Drain if possible, delete node, replace capacity | Stateful storage, out-of-service taint, local volume impact | Leaving stale nodes indefinitely. |

For CKA practice, keep the framework compact in your head: API view, node access, kubelet, runtime, resources, network, safe isolation, recovery. In real operations, add communication and blast-radius controls around the same sequence. Tell application owners when a drain might be delayed by PodDisruptionBudgets. Watch cluster capacity before moving pods. Confirm that DaemonSets and node labels return after replacement, because a recovered node that lacks the right labels or taints can be just as disruptive as a failed one.

Finally, decide what evidence proves completion. For a kubelet repair, completion is not merely `systemctl restart kubelet`; it is the node returning to `Ready=True`, pressure conditions staying false, the not-ready or unreachable taints gone, and recent kubelet logs showing stable status updates. For a drain, completion is not the command returning; it is workload replacement, no unintended pods left behind, and the node clearly marked for maintenance. For a replacement, completion includes new node capacity, correct labels, healthy DaemonSets, and no stale node objects confusing future responders.

## Did You Know?

- **`NotReady` hides two different failures**: `kubectl get nodes` prints `NotReady` for both `Ready=False` (the kubelet is reporting a problem) and `Ready=Unknown` (nothing has reported for 50 seconds), so the STATUS column alone cannot tell a stopped runtime from a stopped kubelet.
- **Default pod toleration window**: ordinary pods receive a default `tolerationSeconds: 300` for the `node.kubernetes.io/not-ready` and `node.kubernetes.io/unreachable` `NoExecute` taints, so failover after a node partition is intentionally delayed.
- **Lease heartbeats reduce API load**: each kubelet renews a small Lease object in `kube-node-lease` every 10 seconds and rewrites its full Node status only on change or every 5 minutes.
- **Node-pressure evictions are not voluntary disruptions**: kubelet eviction under memory, disk, or PID pressure does not respect PodDisruptionBudgets, and at a hard threshold it uses a 0-second grace period.
- **Graceful shutdown needs real configuration**: the feature is enabled by default on Linux, but `shutdownGracePeriod` and `shutdownGracePeriodCriticalPods` default to zero, so it does nothing until an operator sets them.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Not checking kubelet first | The API view is easier to reach, so engineers keep running `kubectl` while the node agent is down. | SSH to the node and run `sudo systemctl status kubelet` plus recent `journalctl` before restarting. |
| Treating `NotReady` as one failure | The STATUS column prints `NotReady` for both `Ready=False` and `Ready=Unknown`. | Read the `Ready` condition's status, reason, and message with `kubectl describe node` or JSONPath. |
| Ignoring node conditions | `kubectl get nodes` compresses a lot of state into one status column, hiding pressure details. | Inspect `MemoryPressure`, `DiskPressure`, `PIDPressure`, `NetworkUnavailable`, taints, and recent events. |
| Deleting a node before drain | Removing the API object feels like cleanup, but it does not safely evict reachable workloads. | Use `kubectl drain` when the node can participate, then delete only when replacement is intended. |
| Forgetting DaemonSet pods during drain | DaemonSet pods are managed differently and are not evicted like ordinary replicated pods. | Use `--ignore-daemonsets` and verify that node-level agents tolerate the maintenance workflow. |
| Blaming kubelet for runtime failures | Kubelet logs report CRI errors, so the dependency failure looks like a kubelet failure. | Check `systemctl status containerd`, the CRI socket, and `sudo crictl info` before restarting kubelet repeatedly. |
| Ignoring disk and inode usage | Memory alerts are obvious, while full filesystems and inodes surface as unrelated image or log failures. | Run `df -h` and `df -i`, check kubelet garbage collection, and vacuum old journald logs if they are the source of pressure. |
| Restarting without `daemon-reload` | Edited systemd units and drop-ins are not loaded automatically, so the old kubelet flags remain active. | Run `sudo systemctl daemon-reload` before restarting kubelet after changing unit files or drop-ins. |
| Skipping CNI and route checks | A node that answers SSH can still fail pod networking or API reachability. | Compare routes, firewall rules, DNS, CNI pods, MTU, and API server connectivity against a healthy node. |

## Quiz

<details>
<summary>Question 1: A worker node shows <code>NotReady</code>, its <code>Ready</code> condition is <code>Unknown</code> with reason <code>NodeStatusUnknown</code>, and the application team says some clients are still reaching pods on that node by pod IP. What should you conclude first?</summary>

1. All containers on the node have definitely stopped.
2. The control plane has lost reliable heartbeat visibility, but local containers may still be running.
3. The scheduler is broken because it has not instantly replaced every pod.
4. The node must be deleted before any other check.

**Answer:** Option 2 is the correct first conclusion. `Unknown` means the node controller has not received a heartbeat within the grace period, not that every process on the host has stopped. Option 1 confuses API visibility with runtime state. Option 3 ignores default tolerations and eviction timing. Option 4 is unsafe because deletion removes API state before you know whether the host is reachable, recoverable, or holding sensitive workload and storage state.
</details>

<details>
<summary>Question 2: During a CKA task, <code>kubectl describe node worker-2</code> shows <code>MemoryPressure=True</code>, and a newly created <code>BestEffort</code> pod remains pending. What should you investigate and why?</summary>

1. Investigate memory usage, pod requests, the `node.kubernetes.io/memory-pressure` taint, and kubelet eviction events.
2. Delete the kube-system namespace because the scheduler is stuck.
3. Assume the pod image is invalid because pending pods always mean image pull failure.
4. Restart the API server because node pressure is stored in etcd.

**Answer:** Option 1 is correct. With `MemoryPressure=True` the control plane taints the node `node.kubernetes.io/memory-pressure:NoSchedule`, and the scheduler keeps off every new pod that lacks a matching toleration. On a default cluster nothing adds that toleration to an ordinary pod (DaemonSet pods get it from their controller; only the optional `PodTolerationRestriction` admission plugin would add it to non-`BestEffort` pods), so the scheduler keeps the new pod off worker-2. It stays `Pending` only because no other node can take it either, and its `FailedScheduling` event then lists each node's reason, including worker-2's untolerated `node.kubernetes.io/memory-pressure` taint. The kubelet may also be evicting pods to protect the host, ranking them by usage over requests and Priority, so requests matter during root cause analysis. Option 2 is destructive and unrelated. Option 3 confuses `Pending` scheduling failure with image pull states. Option 4 treats the control plane as the cause even though the condition is reported by the node.
</details>

<details>
<summary>Question 3: A node's <code>Ready</code> condition is <code>False</code> with the message <code>container runtime is down</code>, and kubelet logs repeatedly show connection errors for <code>unix:///run/containerd/containerd.sock</code>. Which action gives the strongest next signal?</summary>

1. Restart kubelet immediately and ignore the runtime logs.
2. Check `systemctl status containerd`, verify the socket path, and inspect containerd logs.
3. Delete all pods scheduled to the node from the API server.
4. Increase `pid_max` because socket errors always mean PID pressure.

**Answer:** Option 2 is correct because kubelet is alive (the condition is `False`, not `Unknown`) and is reporting that its CRI dependency is unreachable. Verifying containerd service state and socket existence tests the dependency directly. Option 1 may reproduce the same error without fixing anything. Option 3 disrupts workloads without explaining why the node is unable to create or inspect containers. Option 4 is speculation unless process exhaustion is also visible in OS metrics.
</details>

<details>
<summary>Question 4: You need to patch a healthy worker node and want existing workloads to move away before rebooting. Which command sequence is appropriate?</summary>

1. `kubectl cordon`, reboot immediately, then hope controllers replace pods.
2. `kubectl drain <node> --ignore-daemonsets --delete-emptydir-data`, patch, reboot, validate, then `kubectl uncordon`.
3. `kubectl delete node`, patch, and expect the same node object to return automatically.
4. Restart containerd because maintenance is a runtime problem.

**Answer:** Option 2 is correct because draining evicts eligible pods through the Eviction API and cordons the node as part of the maintenance flow. `--ignore-daemonsets` acknowledges that DaemonSet pods are not evicted like ordinary pods, and `--delete-emptydir-data` explicitly accepts ephemeral local data loss. Option 1 only prevents new scheduling and leaves old pods behind. Option 3 removes cluster state rather than preparing for planned maintenance. Option 4 does not address workload evacuation.
</details>

<details>
<summary>Question 5: The API server answers your other requests, but <code>kubectl logs</code> fails for a pod on a damaged worker with an error naming port 10250. SSH to the worker works. How can you inspect local container logs?</summary>

1. Use `sudo crictl ps` to find the container and `sudo crictl logs <container-id>` on the node.
2. Run `kubectl logs` repeatedly until the timeout clears.
3. Delete the pod and inspect the replacement instead.
4. Query etcd directly for the container stdout file.

**Answer:** Option 1 is correct. The API server fetches logs from the kubelet on port 10250, so a stopped kubelet or a blocked port breaks `kubectl logs`, while `crictl` talks directly to the node-local CRI endpoint. Option 2 wastes time if the failure path is kubelet, runtime, or node networking. Option 3 destroys useful local evidence and may not reproduce the same failure. Option 4 misunderstands where container logs live; etcd stores cluster state, not normal container stdout files.
</details>

<details>
<summary>Question 6: A node has <code>DiskPressure=True</code>, image pulls are failing, and <code>/var/log</code> is very large. Which remediation is safest as an initial step?</summary>

1. Remove random directories under `/var/lib/containerd` with `rm -rf`.
2. Vacuum old journald logs, let the kubelet reclaim unused images, and verify free space and inodes.
3. Raise every eviction threshold so Kubernetes stops complaining.
4. Delete the node object before checking the filesystem.

**Answer:** Option 2 is correct because it uses runtime-aware and log-aware cleanup before touching fragile runtime internals. It also confirms whether capacity and inode pressure actually improve. Option 1 risks corrupting runtime metadata or removing evidence. Option 3 hides the symptom while the host remains close to failure. Option 4 is an API cleanup action, not a disk repair.
</details>

<details>
<summary>Question 7: From a worker, <code>curl -k https://&lt;api-server&gt;:6443/livez</code> times out, while kubelet and containerd are active locally. What should you compare next?</summary>

1. Routes, firewall rules, DNS, interface addresses, and API reachability against a healthy node.
2. Only application pod logs, because the node services are healthy.
3. The scheduler logs first, because scheduling always controls node heartbeats.
4. The NodePort range, because API server health uses NodePort.

**Answer:** Option 1 is correct because a healthy local kubelet still needs a network path to the API server to renew its Lease, report status, and receive pod updates. Comparing against a healthy node exposes host-specific routing, firewall, DNS, or address differences. Option 2 ignores the node-level control path. Option 3 starts too high in the stack. Option 4 confuses Kubernetes Service NodePorts with the API server's secure port.
</details>

<details>
<summary>Question 8: To make a node evict earlier, an operator sets only <code>evictionHard: {memory.available: "500Mi"}</code> in the kubelet configuration and leaves <code>mergeDefaultEvictionSettings</code> unset. Weeks later the node's disk fills to 100% with no <code>DiskPressure</code>. Why?</summary>

1. `DiskPressure` only appears after a node reboot.
2. Setting one `evictionHard` signal set every unlisted default signal, including the disk ones, to zero.
3. The kubelet ignores `evictionHard` unless it is passed as a command-line flag.
4. Disk thresholds apply only to `Guaranteed` pods.

**Answer:** Option 2 is correct. The defaults apply only when no `evictionHard` signal is set; once one is set, the unlisted signals become zero, which disables `nodefs.available`, `nodefs.inodesFree`, `imagefs.available`, and `imagefs.inodesFree`. List every signal you want, or set `mergeDefaultEvictionSettings: true`, and confirm the result in the kubelet's `configz` output. Option 1 is false: conditions are evaluated continuously. Option 3 is false: the configuration file is the supported place for it. Option 4 confuses node thresholds with pod QoS.
</details>

## Hands-On Exercise: Node Troubleshooting Simulation

### Scenario

Exercise scenario: you are on call for a small cluster with one control plane node and one worker. You will record a healthy baseline, then break the worker twice in controlled ways (stop its kubelet, then stop its container runtime), and read how each failure looks from the API and from inside the node. You finish by reading the worker's effective kubelet configuration and practicing cordon, drain, and uncordon. Every failure is one you cause and reverse yourself, inside a cluster created for this run.

### Setup

This exercise runs in a disposable two-node [kind](https://kind.sigs.k8s.io/) cluster that the Setup block creates for this run only. You need Docker with a running daemon (node commands run with `docker exec` inside the kind node container, never on your own machine), kind v0.33.0, `jq`, and a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image. Use a host with cgroup v2: the 1.37 kubelet does not start on cgroup v1 by default (`failCgroupV1`), and kind v0.33.0's kubelet configuration template does not change that. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block first refuses to run if this shell already records a lab cluster, so a second Setup cannot overwrite the first run's names. It checks the `kubectl` client minor and stops outside 1.36 to 1.38, checks that `jq` is installed and Docker answers, and records the ID of the Docker daemon that answered, so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. Each refusal prints its reason and leaves the block with a non-zero exit status, so a script or an `&&` chain that runs the exercise stops there instead of going on without a cluster. It makes a private, empty directory with `mktemp -d` and derives a per-run cluster name from that directory's random suffix, so two runs never share a name. It writes a two-node kind configuration into that directory and creates the cluster with the Docker provider from the `kindest/node:v1.37.0` image pinned by digest (the digest the kind v0.33.0 release notes publish for that image, recorded in `docs/pins/kubernetes.yaml`), writing the cluster's kubeconfig only into the run's directory so your usual kubeconfig is not changed. It then checks that the container `<cluster>-worker` carries this cluster's kind labels with the `worker` role before recording its name. It defines two helpers: `lab` runs `kubectl` with this run's kubeconfig, its context `kind-<cluster name>`, and a `kubectl` cache directory inside the run directory on every call, so discovery and HTTP caches for this cluster never land in your home directory, and `lab_node` runs a command inside this run's verified worker container. <!-- exam-version-literal: example 1.36 1.38 -->

```bash
lab() {
  command kubectl --kubeconfig "${LAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$LAB_DIR/cache" \
    --context "kind-${LAB_CLUSTER:?run the Setup block first}" "$@"
}
lab_node() {
  docker exec "${LAB_WORKER:?run the Setup block first}" "$@"
}
lab_wait_for_taint() {
  local taints deadline=$((SECONDS + 30))
  while (( SECONDS < deadline )); do
    if taints=$(lab get node "$LAB_WORKER" --request-timeout=2s -o jsonpath='{range .spec.taints[*]}{.key}{":"}{.effect}{"\n"}{end}') &&
      grep -Fxq -- "$1:NoExecute" <<<"$taints"; then
      printf '%s\n' "$taints"
      return
    fi
    sleep 1
  done
  printf 'Timed out waiting for %s:NoExecute on %s.\n' "$1" "$LAB_WORKER" >&2
  return 1
}
lab_must_fail() {  # usage: lab_must_fail '<text the error must contain>' <command...>
  local out
  if out=$("${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* || ( $1 == no && $out == *[[:space:]]* ) || ( $1 == no && $out != *no ) ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
lab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${LAB_CREATED:-} || -n ${LAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${LAB_CLUSTER:-unknown}'; run lab_cleanup first." >&2; false
elif [[ -z $lab_minor || $lab_minor -lt 36 || $lab_minor -gt 38 ]]; then
  echo "kubectl client minor '${lab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! command -v jq >/dev/null || ! docker info >/dev/null 2>&1; then
  echo 'This lab needs jq and a running Docker daemon; install or start them first.' >&2; false
elif ! LAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $LAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset LAB_DOCKER_ID; false
else
  LAB_DIR=$(mktemp -d /tmp/cka-nodes.XXXXXXXX) &&
    LAB_CLUSTER=cka-nodes-$(printf %s "${LAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$LAB_DOCKER_ID" > "$LAB_DIR/docker-id" &&
    printf 'LAB_DIR=%s\nLAB_CLUSTER=%s\nLAB_DOCKER_ID=%s\n' "$LAB_DIR" "$LAB_CLUSTER" "$LAB_DOCKER_ID" &&
    printf '%s\n' 'kind: Cluster' 'apiVersion: kind.x-k8s.io/v1alpha4' 'nodes:' \
      '- role: control-plane' '- role: worker' >"$LAB_DIR/kind.yaml" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$LAB_CLUSTER" \
      --kubeconfig "$LAB_DIR/kubeconfig" --config "$LAB_DIR/kind.yaml" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    LAB_CREATED=true &&
    [[ $(docker inspect --format '{{ index .Config.Labels "io.x-k8s.kind.cluster" }}/{{ index .Config.Labels "io.x-k8s.kind.role" }}' "$LAB_CLUSTER-worker") == "$LAB_CLUSTER/worker" ]] &&
    LAB_WORKER=$LAB_CLUSTER-worker &&
    printf 'LAB_WORKER=%s\n' "$LAB_WORKER" &&
    lab version
fi
```

Continue only when the block printed the `LAB_DIR=...`, `LAB_CLUSTER=...`, `LAB_DOCKER_ID=...` and `LAB_WORKER=...` lines, kind reported the cluster ready, and `lab version` shows a server version of `v1.37.0`. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the run's files with `rm -f "$LAB_DIR/kind.yaml"; kept_id=$(<"$LAB_DIR/docker-id"); rm -f "$LAB_DIR/docker-id" && rmdir "$LAB_DIR" && unset LAB_DIR LAB_CLUSTER LAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$LAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$LAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails, so the cluster can survive a failed Setup. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `LAB_CREATED=true` and then the Cleanup block below. If the listing succeeds and does not show the name, remove the run's files with `rm -f "$LAB_DIR/kubeconfig" "$LAB_DIR/kind.yaml"; kept_id=$(<"$LAB_DIR/docker-id"); rm -f "$LAB_DIR/docker-id" && rmdir "$LAB_DIR" && unset LAB_DIR LAB_CLUSTER LAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$LAB_DIR/docker-id"; false; }`. If no `LAB_WORKER=` line appeared after the cluster was created, the worker check failed: do not run node commands, and run the Cleanup block.

`lab` and `lab_node` refuse to run when their variables are unset, so a new terminal cannot silently fall back to another cluster or container: Bash prints `LAB_DIR: run the Setup block first` (or the same for `LAB_WORKER`) and runs nothing. Even with the variables pasted into another terminal, the lab kubeconfig contains only this run's cluster.

### Task 1: Record a Healthy Baseline

Begin from the control plane view. Wait for both nodes, read every condition of the worker, its taints, and its Lease heartbeat, then start a small workload on it so later failures have something to affect. The control plane node carries the `node-role.kubernetes.io/control-plane:NoSchedule` taint, so ordinary pods land only on the worker. The `busybox:1.37` image tag is a BusyBox release, not a Kubernetes version.

```bash
lab wait --for=condition=Ready node --all --timeout=180s
lab get nodes -o wide
lab get node "$LAB_WORKER" -o jsonpath='{range .status.conditions[*]}{.type}{"="}{.status}{" ("}{.reason}{")"}{"\n"}{end}'
lab get node "$LAB_WORKER" -o jsonpath='{.spec.taints}{"\n"}'
lab get lease "$LAB_WORKER" -n kube-node-lease -o jsonpath='{.spec.renewTime}{"\n"}'; date -u +%Y-%m-%dT%H:%M:%SZ
lab create deployment web --image=busybox:1.37 --replicas=2 -- sleep 3600
lab rollout status deployment/web --timeout=180s
lab get pods -l app=web -o wide
```

Expected results: both nodes `Ready` with VERSION `v1.37.0`. The worker's conditions read `MemoryPressure=False (KubeletHasSufficientMemory)`, `DiskPressure=False (KubeletHasNoDiskPressure)`, `PIDPressure=False (KubeletHasSufficientPID)`, and `Ready=True (KubeletReady)`; a `NetworkUnavailable` line appears only if the network plugin sets that condition. The taints line is empty. The Lease `renewTime` is within about 10 seconds of the UTC time printed after it. The rollout completes and both `web` pods are `Running`, `1/1` ready, on the worker.

- [ ] Recorded the four conditions with their reasons and the empty taint list.
- [ ] Compared the Lease renewal time with the current time.
- [ ] Confirmed both `web` pods run on the worker.

### Task 2: Stop the kubelet and Watch the Heartbeat Expire

Stop only the worker's kubelet inside its kind node container. Before running the block, predict what `lab get nodes` will print and whether the `web` containers will keep running. Run the restart at the end of the block within five minutes of the stop: past the default 300-second toleration, the taint-eviction-controller deletes the pods and the Deployment's replacements stay `Pending`, because the only other node carries the control-plane taint.

```bash
lab_node systemctl stop kubelet; date -u +%H:%M:%S
lab wait --for=condition=Ready=Unknown node/"$LAB_WORKER" --timeout=180s; date -u +%H:%M:%S
lab get nodes
lab get node "$LAB_WORKER" -o jsonpath='{range .status.conditions[*]}{.type}{"="}{.status}{" ("}{.reason}{")"}{"\n"}{end}'
lab get pods -l app=web -o jsonpath='{range .items[*]}{.metadata.name}{" "}{.status.conditions[?(@.type=="Ready")].status}{"\n"}{end}'
lab_must_fail '10250' lab logs deployment/web
lab_must_fail inactive lab_node systemctl is-active kubelet
lab_node journalctl -u kubelet --no-pager -n 5
lab_node crictl ps --label io.kubernetes.pod.namespace=default
lab_wait_for_taint node.kubernetes.io/unreachable
```

The final check waits for the `NoExecute` taint because it can arrive after the `Ready` condition changes. If it times out, it reports the missing taint and returns a non-zero status.

Expected results: `lab wait` returns about 40 to 60 seconds after the stop (the 50-second grace period counted from the last Lease renewal). `lab get nodes` shows the worker as `NotReady`, not `Unknown`. `Ready`, `MemoryPressure`, `DiskPressure`, and `PIDPressure` are now `Unknown` with reason `NodeStatusUnknown`; the node controller leaves `NetworkUnavailable`, if present, alone. The taints are `node.kubernetes.io/unreachable:NoSchedule` and `node.kubernetes.io/unreachable:NoExecute`. The `web` pods now report `Ready` condition `False`, because the node controller marked them not ready (the `READY` column still counts the last kubelet-reported container readiness). `lab logs` fails with an error from the server that names the worker's address and port 10250, because the API server fetches logs from the kubelet. Inside the node, `systemctl is-active` prints `inactive`, the journal ends with systemd stopping the kubelet, and `crictl ps` still lists two `Running` busybox containers: the runtime never stopped. The failing `lab logs` and the `inactive` check each run through `lab_must_fail`, which passes only when the command fails and its output contains the text the task names (`10250` for the log fetch, `inactive` for systemd), and which keeps that command inside an `if`, so the expected failure is the normal path and does not end a shell that has `errexit` set; an `UNEXPECTED:` line means the kubelet still answered, or the command failed for another reason, so stop and explain it.

Now restore the kubelet and confirm recovery:

```bash
lab_node systemctl start kubelet
lab wait --for=condition=Ready node/"$LAB_WORKER" --timeout=180s
lab get node "$LAB_WORKER" -o jsonpath='{.spec.taints}{"\n"}'
lab get pods -l app=web -o jsonpath='{range .items[*]}{.metadata.name}{" "}{.status.conditions[?(@.type=="Ready")].status}{"\n"}{end}'
```

Expected results: the worker returns to `Ready=True` within a minute. The taint line is empty again; if it still shows the `node.kubernetes.io/unreachable` taints, wait a few seconds and repeat that command, because the node controller removes them on its next pass. The same two `web` pods (same names) report `Ready` condition `True` again.

- [ ] Recorded how long the node took to become `Unknown`, and that `kubectl get nodes` showed `NotReady`.
- [ ] Captured the `node.kubernetes.io/unreachable` taints and the `web` pods reporting `Ready` condition `False`.
- [ ] Showed with `crictl` that the containers kept running while the kubelet was down.
- [ ] Confirmed `Ready=True`, no taints, and the original pods after the restart.

### Task 3: Stop the Container Runtime and Read the Fingerprint

This time leave the kubelet running and stop containerd inside the worker container. Predict whether the `Ready` condition becomes `Unknown` or `False`, and which component will explain the failure. Restore containerd within five minutes for the same toleration reason as Task 2.

```bash
lab_node systemctl stop containerd
lab_must_fail '/run/containerd/containerd.sock' lab_node crictl info
lab wait --for=condition=Ready=False node/"$LAB_WORKER" --timeout=180s
lab get node "$LAB_WORKER" -o jsonpath='{range .status.conditions[?(@.type=="Ready")]}{.status}{" "}{.reason}{": "}{.message}{"\n"}{end}'
lab_node systemctl is-active kubelet
lab_node journalctl -u kubelet --no-pager --since "3 min ago" | grep -m 3 'sanity check failed'
lab_wait_for_taint node.kubernetes.io/not-ready
```

Expected results: `crictl info` runs through `lab_must_fail` and fails with a connection error for `/run/containerd/containerd.sock` and a non-zero exit status; an `UNEXPECTED:` line means containerd still answered, or the command failed without naming that socket. Within about a minute the `Ready` condition becomes `False` (not `Unknown`, because the kubelet is still posting status) with reason `KubeletNotReady` and a message that includes `container runtime is down`. The taints are `node.kubernetes.io/not-ready:NoSchedule` and `node.kubernetes.io/not-ready:NoExecute`. `systemctl is-active kubelet` prints `active`, and the kubelet journal shows `Container runtime sanity check failed` lines that name the containerd socket.

Now restore containerd:

```bash
lab_node systemctl start containerd
lab wait --for=condition=Ready node/"$LAB_WORKER" --timeout=180s
lab_node crictl ps --label io.kubernetes.pod.namespace=default
lab get pods -l app=web -o wide
```

Expected results: the worker returns to `Ready=True`. `crictl ps` lists the two busybox containers, which should be the same containers as in Task 2: the kind node's containerd unit uses `KillMode=process`, so stopping containerd leaves the container shims and their processes running. If your container IDs or ages changed, record that instead. The `web` pods are `1/1` ready.

- [ ] Recorded that `crictl` failed while containerd was stopped.
- [ ] Captured `Ready=False`, reason `KubeletNotReady`, and the `container runtime is down` message.
- [ ] Explained why this failure shows `False` with `node.kubernetes.io/not-ready` taints while Task 2 showed `Unknown` with `node.kubernetes.io/unreachable` taints.

### Task 4: Read the Effective kubelet Configuration and Resource Evidence

The node may be healthy at the service level while its thresholds or shutdown settings are not what you assume. Read how systemd starts the kubelet, what the running kubelet actually uses, and the node's disk, inode, and PID headroom. The `configz` request goes through the API server's node proxy, which the lab's administrator credentials allow.

```bash
lab_node systemctl cat kubelet
lab get --raw "/api/v1/nodes/$LAB_WORKER/proxy/configz" | jq '.kubeletconfig | {containerRuntimeEndpoint, failSwapOn, failCgroupV1, evictionHard, mergeDefaultEvictionSettings, shutdownGracePeriod, shutdownGracePeriodCriticalPods, nodeStatusUpdateFrequency, nodeStatusReportFrequency}'
lab_node sh -c 'df -h /var/lib/containerd; df -i /var/lib/containerd; cat /proc/sys/kernel/pid_max; ls /proc | grep -c "^[0-9]"'
lab describe node "$LAB_WORKER" | sed -n '/^Allocated resources:/,/^Events:/p'
```

Expected results: `systemctl cat kubelet` prints the kubelet unit followed by its drop-in files from `kubelet.service.d`, which pass `--config=/var/lib/kubelet/config.yaml` and the kubeadm flags. The `configz` summary shows `containerRuntimeEndpoint` `unix:///run/containerd/containerd.sock`, `failSwapOn` `false` and `failCgroupV1` `true`, and `evictionHard` with exactly three entries, `imagefs.available`, `nodefs.available`, and `nodefs.inodesFree`, each `0%`, plus `mergeDefaultEvictionSettings` `false`. Those are kind's own settings. Because only three signals are listed and merging is off, this kubelet has no `memory.available` threshold at all. `shutdownGracePeriod` and `shutdownGracePeriodCriticalPods` are `0s` (or `null`), so graceful node shutdown is inactive on this node. `nodeStatusUpdateFrequency` is `10s` and `nodeStatusReportFrequency` is `5m0s`. The `df` output describes the disk that backs Docker on your machine (or in Docker's VM), which is why kind disables disk-based eviction. `Allocated resources` lists the requests of the DaemonSet pods on the worker; the `web` pods add nothing because they request nothing.

- [ ] Located the kubelet's unit and drop-ins with `systemctl cat`.
- [ ] Explained why this node has no `memory.available` eviction threshold.
- [ ] Recorded whether graceful node shutdown would do anything on this node.

### Task 5: Cordon, Drain, and Uncordon Safely

You have decided the worker needs maintenance. Cordon it and prove the scheduler avoids it, then drain it and observe what happens to replicated pods when no other node can take them, and finally return it to service so the cluster is not left in maintenance mode.

```bash
lab cordon "$LAB_WORKER"
lab get node "$LAB_WORKER"
lab run probe --image=busybox:1.37 --restart=Never -- sleep 600
lab get pod probe -o wide
lab get events --field-selector involvedObject.name=probe,reason=FailedScheduling
lab drain "$LAB_WORKER" --ignore-daemonsets --delete-emptydir-data --timeout=180s
lab get pods -o wide
lab uncordon "$LAB_WORKER"
lab wait --for=condition=PodScheduled pod/probe --timeout=120s
lab rollout status deployment/web --timeout=180s
lab get pods -o wide
lab delete pod probe --wait=true
```

Expected results: the worker's STATUS reads `Ready,SchedulingDisabled`. The `probe` pod stays `Pending` with no node, and its `FailedScheduling` event (it may take a few seconds to appear; repeat the command) says that no node is available, naming one node as unschedulable and one with the untolerated control-plane taint. The drain warns that it is ignoring the DaemonSet-managed pods in `kube-system`, evicts both `web` pods (and any other evictable pods on the worker), and reports the node drained. The two replacement `web` pods are `Pending`, because the worker is cordoned and the control plane is tainted. After `uncordon`, `probe` is scheduled to the worker, the rollout completes, and every pod in the `default` namespace runs on the worker. The last command deletes `probe`: it is a bare Pod with no controller, so leaving it would make any later `kubectl drain` without `--force`, including Drill 7's preview, stop with an error about Pods that declare no controller.

- [ ] Showed `SchedulingDisabled` and a `Pending` pod with its `FailedScheduling` reason.
- [ ] Drained the worker and explained why the replacement pods stayed `Pending`.
- [ ] Uncordoned the worker, confirmed every pod scheduled, and deleted the bare `probe` Pod.

**Success Criteria**: You can explain, from your own recorded output, how a stopped kubelet and a stopped container runtime differ in the `Ready` condition, the taints, and the node-local evidence, and why an `Unknown` node does not prove that its workloads have stopped.

- [ ] Recorded a healthy baseline: conditions with reasons, taints, Lease heartbeat.
- [ ] Reproduced `Ready=Unknown` by stopping the kubelet, and showed the containers kept running.
- [ ] Reproduced `Ready=False` with `container runtime is down` by stopping containerd.
- [ ] Read the effective kubelet configuration and explained its eviction thresholds.
- [ ] Cordoned, drained, and uncordoned the worker, leaving no node in `SchedulingDisabled`.

### Practice Drills

These short drills build command recall after you understand the reasoning. Run them against the lab cluster before Cleanup, and say what signal each command is supposed to prove before you execute it.

#### Drill 1: Node Status Check

```bash
# Task: List all nodes with their status
lab get nodes
```

#### Drill 2: Ready Status and Reason

```bash
# Task: Show each node's Ready status and reason, which tells False from Unknown
lab get nodes -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,REASON:.status.conditions[?(@.type=="Ready")].reason'
```

#### Drill 3: kubelet Status

```bash
# Task: Check if kubelet is running (inside the worker node)
lab_node systemctl status kubelet --no-pager
```

#### Drill 4: kubelet Logs

```bash
# Task: View last 20 lines of kubelet logs
lab_node journalctl -u kubelet --no-pager -n 20
```

#### Drill 5: Container Runtime Status

```bash
# Task: Check containerd and list containers
lab_node systemctl status containerd --no-pager
lab_node crictl ps
```

#### Drill 6: Node Taints and Allocated Resources

```bash
# Task: Show the worker's taints and its allocated requests
lab get node "$LAB_WORKER" -o jsonpath='{.spec.taints}{"\n"}'
lab describe node "$LAB_WORKER" | sed -n '/^Allocated resources:/,/^Events:/p'
```

#### Drill 7: Drain Preview

```bash
# Task: Show what a drain would evict, without changing anything
# (a bare Pod on the node would need --force; Task 5 removed probe for this reason)
lab drain "$LAB_WORKER" --ignore-daemonsets --delete-emptydir-data --dry-run=client
```

#### Drill 8: Disk Usage

```bash
# Task: Check disk space and inodes for the runtime's storage on the node
lab_node df -h /var/lib/containerd
lab_node df -i /var/lib/containerd
```

### Cleanup

Remove only what Setup created: this run's kind cluster (which also removes every exercise object) and the run's private directory with its kubeconfig and kind configuration. The function refuses to run unless this session created the cluster and `LAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `LAB_DIR`, so a directory and a name restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. Otherwise it deletes the cluster by its per-run name with the Docker provider (the same provider Setup used, whatever `KIND_EXPERIMENTAL_PROVIDER` your shell sets) and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's `kubectl` cache directory, the two files and the empty directory. It never touches another kind cluster, another container, your usual kubeconfig, or your own `kubectl` cache.

```bash
lab_cleanup() {
  local clusters daemon recorded extra
  [[ ${LAB_CREATED:-} == true && -n ${LAB_CLUSTER:-} && -d ${LAB_DIR:-} && -n ${LAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $LAB_DIR =~ ^/tmp/cka-nodes\.[[:alnum:]]{8}$ ||
    $LAB_CLUSTER != "cka-nodes-$(printf %s "${LAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$LAB_DIR and $LAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$LAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$LAB_DOCKER_ID" ]]; then
    echo "The daemon record $LAB_DIR/docker-id is missing or differs from LAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run lab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$LAB_CLUSTER" --kubeconfig "$LAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $LAB_DIR until deletion of $LAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$LAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $LAB_CLUSTER; run lab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$LAB_DIR/cache" && rm -f -- "$LAB_DIR/kubeconfig" "$LAB_DIR/kind.yaml" && if ! extra=$(find "$LAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $LAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$LAB_DIR/docker-id" && rmdir -- "$LAB_DIR" || { printf '%s\n' "$recorded" > "$LAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $LAB_CLUSTER and $LAB_DIR."
  unset LAB_CREATED LAB_CLUSTER LAB_DIR LAB_DOCKER_ID LAB_WORKER lab_minor
  unset -f lab lab_node lab_wait_for_taint lab_must_fail
}
if ! lab_cleanup; then
  echo "lab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
  false
fi
```

Expected result: the final line reads `Removed kind cluster cka-nodes-<suffix> and /tmp/cka-nodes.<suffix>.` There is no automatic EXIT cleanup: interrupting diagnosis must not silently delete the exercise. If `rmdir` reports that the directory is not empty, you saved other files there; move them out, leave the `docker-id` file in place, and run the Cleanup block again. If `kind get clusters` fails, the function keeps the run's directory and variables so you can run it again once kind works. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `rm -f "$LAB_DIR/kubeconfig" "$LAB_DIR/kubeconfig.lock"` and run the Cleanup block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, recover in a new one with the `LAB_DIR=...`, `LAB_CLUSTER=...` and `LAB_DOCKER_ID=...` lines Setup printed (if you no longer have them, `ls -d /tmp/cka-nodes.*` shows run directories, and each cluster name is `cka-nodes-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `LAB_DOCKER_ID=$(<"$LAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone). Set the variables to those values, confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `LAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and it deletes the cluster through the run's own kubeconfig, so kind never touches your usual kubeconfig. Do this only for a run directory and cluster you know this exercise created.

### Card A: An Unknown node means every container on it has already stopped.

<details>
<summary>Reveal</summary>

False. A missing heartbeat leaves the control plane without current confirmation; processes can keep running when the host and runtime remain alive, as `crictl ps` showed in Task 2.
</details>

### Card B: Evicting a pod deletes emptyDir data only when the replacement pod starts on the same node.

<details>
<summary>Reveal</summary>

False. The volume belongs to the original pod on its original host, and eviction can remove its local contents before a replacement is scheduled elsewhere.
</details>

### Card C: BestEffort pods are protected from eviction because they have no requests.

<details>
<summary>Reveal</summary>

False. The kubelet does not rank by QoS class. For memory pressure, pods above their memory requests rank first, with lower Priority first and larger usage minus request breaking ties. Any memory use puts a `BestEffort` pod in the above-request group, where it is ranked alongside other pods in that group.
</details>

### Card D: Kubernetes evicts pods on the first missed heartbeat so that node blips stay short.

<details>
<summary>Reveal</summary>

False. The node is marked `Unknown` only after the 50-second grace period, and the default 300-second toleration delays eviction further, so brief interruptions do not cause unnecessary workload churn.
</details>

## Learner check

> Workers connect **to** the control plane on port 6443 (API server). That endpoint is not a listener on the worker itself.

You are SSH'd onto a worker and need to confirm outbound API reachability before blaming kubelet. Which port and command pair tests the path the kubelet uses, and why is checking 10259 on the worker misleading? Then explain which failure you would expect if the opposite path, from the API server to the worker's port 10250, were blocked while 6443 stayed open.

## Sources

Each entry names what it backs. Kubernetes behaviour was checked against Kubernetes 1.37 sources on 2026-11-29: the current kubernetes.io pages (which document 1.37), the v1.37.0 source tag, and the 1.33, 1.35, 1.36 and 1.37 changelogs. The marked 1.38 differences were checked on 2026-12-22 against the v1.38.0 source tag and the 1.38 changelog. <!-- exam-version-literal: example 1.33 1.35 1.36 1.37 1.38 -->

- [Node Status](https://kubernetes.io/docs/reference/node/node-status/) — the meaning of `Ready` `True`/`False`/`Unknown` and the other conditions, `SchedulingDisabled` as `spec.unschedulable`, the 50-second `node-monitor-grace-period`, condition-to-taint mapping, Lease renewal every 10 seconds and status updates every 5 minutes.
- [Nodes](https://kubernetes.io/docs/concepts/architecture/nodes/) and [Leases](https://kubernetes.io/docs/concepts/architecture/leases/) — node heartbeats through Lease objects in `kube-node-lease`.
- [kube-controller-manager reference](https://kubernetes.io/docs/reference/command-line-tools-reference/kube-controller-manager/) — `--node-monitor-grace-period` 50s, `--node-eviction-rate` 0.1, `--secondary-node-eviction-rate` 0.01, `--unhealthy-zone-threshold` 0.55, `--large-cluster-size-threshold` 50, and the `--controllers` list.
- [Admission Control: DefaultTolerationSeconds](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#defaulttolerationseconds) and [PodTolerationRestriction](https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#podtolerationrestriction) — the default-on plugin that adds the `node.kubernetes.io/not-ready` and `node.kubernetes.io/unreachable` `NoExecute` tolerations, and the alpha, opt-in plugin.
- [Default kube-apiserver admission plugins, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubeapiserver/options/plugins.go), [PodTolerationRestriction plugin, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/podtolerationrestriction/admission.go) and [kubeadm control-plane manifests, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/controlplane/manifests.go) — `DefaultTolerationSeconds` is on by default and `PodTolerationRestriction`, which adds the `node.kubernetes.io/memory-pressure` toleration for non-BestEffort pods, is not; kubeadm sets `--enable-admission-plugins=NodeRestriction`. <!-- exam-version-literal: example 1.37 -->
- [kubelet eviction manager admission, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/eviction_manager.go) — under memory pressure alone the kubelet admits non-BestEffort pods and BestEffort pods that tolerate the taint; other pressure conditions reject all non-critical pods. <!-- exam-version-literal: example 1.37 -->
- [Taints and Tolerations](https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/) — built-in node taints, the default 300-second `node.kubernetes.io/not-ready`/`node.kubernetes.io/unreachable` tolerations, DaemonSet tolerations, the separate `taint-eviction-controller` since 1.29, and taint nodes by condition; the scheduler checks taints, not conditions. Its note that the control plane adds the `node.kubernetes.io/memory-pressure` toleration to non-BestEffort pods describes the optional `PodTolerationRestriction` plugin (see the admission sources below). <!-- exam-version-literal: historical 1.29 -->
- [Node-pressure Eviction](https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/) — eviction signals, default hard thresholds, zeroing of unlisted signals and `MergeDefaultEvictionSettings`, `nodefs`/`imagefs`/`containerfs`, reclaim order, pod ranking (not by QoS class), PodDisruptionBudgets not respected, 0-second grace at hard thresholds, and `HugepageAwareEviction`.
- [Pod Quality of Service Classes](https://kubernetes.io/docs/concepts/workloads/pods/pod-qos/) — the `Guaranteed`, `Burstable` and `BestEffort` definitions.
- [Node Shutdowns](https://kubernetes.io/docs/concepts/cluster-administration/node-shutdown/) — graceful node shutdown gates and states, zero default grace periods, the "node is shutting down" condition (the docs call it a reason; the kubelet sets it as the `Ready` message with reason `KubeletNotReady`, see the kubelet node status setters below), priority-based shutdown, and non-graceful shutdown with the `node.kubernetes.io/out-of-service` taint (stable since 1.28). <!-- exam-version-literal: historical 1.28 -->
- [Set Kubelet Parameters Via A Configuration File](https://kubernetes.io/docs/tasks/administer-cluster/kubelet-config-file/) — the kubelet `--config-dir` drop-in directory, its merge order, and reading the effective configuration through `configz`.
- [Configuring each kubelet in your cluster using kubeadm](https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/kubelet-integration/) — `/var/lib/kubelet/config.yaml`, `instance-config.yaml`, `kubeadm-flags.env`, and the `10-kubeadm.conf` drop-in.
- [Troubleshooting kubeadm](https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/troubleshooting-kubeadm/) — kubelet client certificate rotation through `kubelet-client-current.pem` and the repair when rotation fails.
- [Certificate Management with kubeadm](https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-certs/) — `kubelet.conf` is not renewed by `kubeadm certs` because the kubelet rotates its own client certificate.
- [Swap memory management](https://kubernetes.io/docs/concepts/cluster-administration/swap-memory-management/) — `failSwapOn` and the `NoSwap` and `LimitedSwap` behaviours.
- [About cgroup v2](https://kubernetes.io/docs/concepts/architecture/cgroups/) — cgroup v1 deprecated since 1.35 and `failCgroupV1`. <!-- exam-version-literal: historical 1.35 -->
- [System Logs: Log query](https://kubernetes.io/docs/concepts/cluster-administration/system-logs/#log-query) — the node log query endpoint and its kubelet settings.
- [Debugging Kubernetes nodes with crictl](https://kubernetes.io/docs/tasks/debug/debug-cluster/crictl/) — `crictl` endpoints, `/etc/crictl.yaml`, and matching the cri-tools version to Kubernetes.
- [Troubleshooting Clusters](https://kubernetes.io/docs/tasks/debug/debug-cluster/) — node-level debugging workflow.
- [Kubernetes API health endpoints](https://kubernetes.io/docs/reference/using-api/health-checks/) — `/livez` and `/readyz`, and `/healthz` deprecated.
- [Ports and Protocols](https://kubernetes.io/docs/reference/networking/ports-and-protocols/) — control plane and worker ports, including 10250 for the kubelet API and 10256 for kube-proxy.
- [kubectl drain](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_drain/), [Safely Drain a Node](https://kubernetes.io/docs/tasks/administer-cluster/safely-drain-node/) and [API-initiated Eviction](https://kubernetes.io/docs/concepts/scheduling-eviction/api-eviction/) — drain flags, Eviction API use and PodDisruptionBudgets.
- [Kubernetes version skew policy, kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl is supported within one minor of the API server, so 1.36 to 1.38 for a 1.37 cluster. <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- [kubectl node printer, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go) — `printNode` prints `Ready` only for `True`, `NotReady` otherwise, `Unknown` only with no `Ready` condition, and appends `SchedulingDisabled` for `spec.unschedulable`. <!-- exam-version-literal: example 1.37 -->
- [Node lifecycle controller, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/nodelifecycle/node_lifecycle_controller.go) and [its defaults](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/nodelifecycle/config/v1alpha1/defaults.go) — reason `NodeStatusUnknown` with "Kubelet stopped posting node status.", pods marked not ready, and the 50-second grace period. <!-- exam-version-literal: example 1.37 -->
- [kubelet runtime state, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/runtime.go) and [kubelet, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go) — "container runtime is down" after the 30-second runtime threshold and "Container runtime sanity check failed". <!-- exam-version-literal: example 1.37 -->
- [kubelet node status setters, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/nodestatus/setters.go) and [kubelet node shutdown manager, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/nodeshutdown/nodeshutdown_manager_linux.go) — `Ready` reasons `KubeletReady` and `KubeletNotReady` (the message carries the errors, including "node is shutting down"), and the pressure condition reasons. <!-- exam-version-literal: example 1.37 -->
- [kubelet configuration defaults, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go), [kubelet configuration types, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubelet/config/v1beta1/types.go) and [default hard eviction thresholds, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/defaults_linux.go) — status and Lease intervals, `failSwapOn`, `failCgroupV1`, `mergeDefaultEvictionSettings` default `false`, the zero shutdown grace periods, and the five default thresholds. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes feature gates, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go) — states of `GracefulNodeShutdown`, `WindowsGracefulNodeShutdown`, `GracefulNodeShutdownBasedOnPodPriority`, `KubeletSeparateDiskGC`, `NodeLogQuery`, `KubeletPSI`, `HugepageAwareEviction`, `NodeLifecycleConditions` and `SeparateTaintEvictionController`. <!-- exam-version-literal: example 1.37 -->
- [kubelet swap check, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/cm/container_manager_linux.go) — "running with swap on is not supported". <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) — removed cAdvisor kubelet flags now fail kubelet startup (#139870); `HugepageAwareEviction` (#138127); alpha Node lifecycle conditions (#139993); kubeadm `NodeLocalCRISocket` gate removed after GA (#138645). <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.38 changelog](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L431) — `kubectl drain` and `kubectl uncordon` writing the `DrainInProgress` and `Drained` Node conditions (#143313). The opt-in is in the v1.38.0 source: [`drain.go`](https://github.com/kubernetes/kubernetes/blob/v1.38.0/staging/src/k8s.io/kubectl/pkg/cmd/drain/drain.go#L294-L297) reports conditions only when `KUBECTL_DRAIN_NODE_CONDITIONS` is enabled, and [`helpers.go`](https://github.com/kubernetes/kubernetes/blob/v1.38.0/staging/src/k8s.io/kubectl/pkg/cmd/util/helpers.go#L435-L446) treats it as off unless it is `true`. <!-- exam-version-literal: historical 1.38 -->
- [Kubernetes v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) — `NodeLogQuery` GA (#137544); `KubeletPSI` GA (#136548); kubeadm `NodeLocalCRISocket` GA (#135742). <!-- exam-version-literal: example 1.36 -->
- [Kubernetes v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md) — `failCgroupV1` defaults to `true` (#134298). <!-- exam-version-literal: example 1.35 -->
- [Kubernetes v1.34 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.34.md) — kubeadm writes `containerRuntimeEndpoint` to `/var/lib/kubelet/instance-config.yaml` and drops the `--container-runtime-endpoint` flag (#131981). <!-- exam-version-literal: example 1.34 -->
- [Kubernetes v1.33 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.33.md) — the `MergeDefaultEvictionSettings` kubelet configuration field. <!-- exam-version-literal: example 1.33 -->
- [kind v0.33.0 release](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` image digest used by the lab.
- [kind kubeadm configuration, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/kubeadm/config.go) — kind's kubelet settings: `failSwapOn: false` and `evictionHard` at `0%` for `nodefs.available`, `nodefs.inodesFree` and `imagefs.available`.
- [kind node containerd unit, v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/base/files/etc/systemd/system/containerd.service) — `KillMode=process`, which keeps container shims running when containerd stops.
- [kind cluster configuration](https://kind.sigs.k8s.io/docs/user/configuration/) — the multi-node `nodes:` list with `control-plane` and `worker` roles.

## Next Module

Continue to [Module 5.5: Network Troubleshooting](../module-5.5-networking/) to learn how to diagnose and fix pod-to-pod, pod-to-service, and external connectivity issues that plague distributed systems.
