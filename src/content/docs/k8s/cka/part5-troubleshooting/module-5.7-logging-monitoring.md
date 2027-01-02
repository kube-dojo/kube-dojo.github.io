---
revision_pending: false
title: "Module 5.7: Logging & Monitoring"
slug: k8s/cka/part5-troubleshooting/module-5.7-logging-monitoring
sidebar:
  order: 8
lab:
  id: cka-5.7-logging-monitoring
  url: https://killercoda.com/kubedojo/scenario/cka-5.7-logging-monitoring
  duration: "35 min"
  difficulty: intermediate
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - Essential observability skills
>
> **Time to Complete**: 45-60 minutes
>
> **Prerequisites**: Module 5.1 (Methodology), Modules 5.2-5.6 (troubleshooting specifics)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}.

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Debug** container log investigations using `kubectl logs` with container selection, previous logs, follow mode, timestamps, label selectors, and error handling.
- **Evaluate** Kubernetes Events, Pod phases, container states, and `PodReadyToStartContainers` sandbox conditions before short event retention expires.
- **Implement** sidecar-based logging—including Kubernetes native sidecar containers—for applications that write log files instead of `stdout` and `stderr`.
- **Monitor** resource usage with `kubectl top` by explaining how the `metrics.k8s.io` API (Stable `v1` in Kubernetes 1.37) exposes kubelet metrics through Metrics Server or another metrics provider, and by distinguishing usage snapshots from kernel enforcement. <!-- exam-version-literal: historical 1.37 -->
- **Correlate** kubelet API node log queries (`NodeLogQuery`), direct node-level logs, container logs, Events, and metrics to choose the next diagnostic command during a Kubernetes troubleshooting session.

## Why This Module Matters

Imagine a Deployment rollout stalls in production: one older Pod is still `Running`, two new Pods cycle between `Running` and `CrashLoopBackOff`, and the application team insists the health endpoint passed in staging. Staring at one live log stream rarely solves that fast. A container that never started has no application logs at all, while a container that keeps restarting may hide the fatal error inside the instance that died five seconds ago.

The useful question is not "where are the logs?" It is **"which layer can answer what failed right now?"** Kubernetes separates observability into four layers because each component sees a different boundary:

```text
┌──────────────────────────────────────────────────────────────────────┐
│                   FOUR OBSERVABILITY LAYERS                          │
│                                                                      │
│  1. Container logs    Inside the app (stdout/stderr via kubelet)     │
│  2. Events & status   Outside the app (scheduler, kubelet, probes)   │
│  3. Resource metrics  Recent CPU & memory usage (metrics.k8s.io)     │
│  4. Node & CP logs    Host services (kubelet, containerd, apiserver) │
└──────────────────────────────────────────────────────────────────────┘
```

- **Container logs** capture a container's standard output (`stdout`) and standard error (`stderr`). The **container runtime** (such as containerd or CRI-O) writes both streams to node files, and the **kubelet** rotates them and serves them through the API when you run `kubectl logs` ([How nodes handle container logs](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/#how-nodes-handle-container-logs)).
- **Kubernetes Events** are short-lived API objects emitted by the scheduler, kubelet, controllers, and API server to record lifecycle transitions such as scheduling, image pulls, volume mounts, and probe failures ([Event API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/cluster-resources/event-v1/)).
- **Resource metrics** are recent sampled CPU and memory measurements served through the `metrics.k8s.io` API for `kubectl top` and autoscalers ([Resource Metrics Pipeline](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/#metrics-api)).
- **Node and control-plane system logs** live in `journald` or `/var/log/` on each node and remain readable even when the Kubernetes API server is down ([System Logs](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/system-logs/#log-location)).

**Lesson advice.** Test one hypothesis at a time and start at the layer closest to the symptom instead of streaming noisy logs first.

## Container Logs: Current, Previous, and Multi-Container Evidence

Containerized applications in Kubernetes are expected to write logs to `stdout` and `stderr` instead of private files inside the container filesystem ([Logging Architecture](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/)). By default, the kubelet directs the container runtime to store those streams under `/var/log/pods/<ns>_<pod>_<uid>/<container>/` (configurable via `podLogsDir`, [Log location](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/#log-location-node)), creates legacy symlinks under `/var/log/containers/` when the target log file exists ([`kuberuntime_container.go`, `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container.go#L300-L310)), and proxies them back when you run `kubectl logs`.

```text
┌────────────────────────────────────────────────────────────────┐
│                    CONTAINER LOGGING FLOW                      │
│                                                                │
│   Container (stdout & stderr)                                  │
│        │                                                       │
│        ▼                                                       │
│   Container runtime writes /var/log/pods/<ns>_<pod>_<uid>/...  │
│        │                   (symlinked in /var/log/containers/) │
│        ▼                                                       │
│   kubelet rotates & serves logs ──▶ API server ──▶ kubectl logs│
└────────────────────────────────────────────────────────────────┘
```

Because each log file belongs to **one container instance**—never a whole Pod or Deployment—your first `kubectl logs` command must target the right container and the right instance ([kubectl logs](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/)).

```bash
# Everyday kubectl logs commands — replace NAMESPACE, POD_NAME, and CONTAINER_NAME
kubectl logs -n NAMESPACE POD_NAME                          # single-container Pod
kubectl logs -n NAMESPACE POD_NAME -c CONTAINER_NAME        # one named container
kubectl logs -n NAMESPACE POD_NAME -f                       # follow live stream (Ctrl+C to stop)
kubectl logs -n NAMESPACE POD_NAME --tail=50 --timestamps   # last 50 lines with RFC3339 timestamps
kubectl logs -n NAMESPACE POD_NAME --since=30m              # relative duration (e.g., 30m, 1h)
kubectl logs -n NAMESPACE POD_NAME --since-time="2026-08-30T10:00:00Z"
```

**Pause and predict:** A Pod has two containers. You run `kubectl logs POD_NAME` without `-c`. Which container's logs do you get, and what stays hidden?

<details>
<summary>Reveal the container boundary</summary>

Logs belong to individual containers, not to the Pod as one merged stream. If the Pod has the `kubectl.kubernetes.io/default-container` annotation naming a valid container, `kubectl` reads that container silently; otherwise it picks the first container in `.spec.containers` and prints `Defaulted container "..." out of: ...` ([`podcmd.go`, `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/util/podcmd/podcmd.go#L64-L85)). Every other container stays unread until you pass `-c CONTAINER_NAME` or `--all-containers=true`.

</details>

Since Kubernetes 1.36, `kubectl logs -f` waits for containers in `ContainerCreating` or `PodInitializing` to start (up to `--pod-running-timeout`, default `20s`) instead of failing immediately, and an invalid `-c` name prints the Pod's valid container names ([Kubernetes v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md), [`logs.go`, `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/logs/logs.go#L446-L464), [`podcmd.go`, `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/util/podcmd/podcmd.go#L71-L76)). <!-- exam-version-literal: historical 1.36 -->

### Multi-Container Pods and Init Containers

Production Pods often pair the application with a **sidecar** (such as a proxy or log tailer) or an **init container** (which runs before main containers start). List all container names first so you read the component that owns the symptom:

```bash
kubectl get pod -n NAMESPACE POD_NAME -o jsonpath='containers={.spec.containers[*].name} init={.spec.initContainers[*].name}{"\n"}'
kubectl logs -n NAMESPACE POD_NAME -c CONTAINER_NAME        # regular or init container
kubectl logs -n NAMESPACE POD_NAME --all-containers=true --prefix
```

### Previous Container Logs, `CrashLoopBackOff`, and Rotation

When a container crashes and kubelet restarts it repeatedly, the Pod enters `CrashLoopBackOff` (an increasing backoff delay before the next restart). Use `--previous` (`-p`) to read the last terminated instance ([kubectl logs options](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/#options)):

```bash
kubectl logs -n NAMESPACE POD_NAME --previous
kubectl logs -n NAMESPACE POD_NAME -c CONTAINER_NAME --previous
```

Kubelet resolves `--previous` as follows ([`validateContainerLogStatus`, `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L1547-L1595)):

- **Container is `Running` right after a restart:** plain `kubectl logs` reads the new running instance (often just a startup banner), while `--previous` reads the instance that crashed.
- **Container is `Waiting` in backoff:** no running instance exists, so plain `kubectl logs` falls back to that same last terminated instance—both commands can print identical lines during the pause.
- **Container has never terminated:** `--previous` fails with `previous terminated container ... not found`.
- **Rapid crashes:** kubelet keeps only one dead instance per container name by default (`MaxPerPodContainerCount: 1`, [`options.go`, `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubelet/app/options/options.go#L143)), so a container crashing rapidly can briefly fail log retrieval if kubelet removes the older dead container right before status updates.

Kubelet rotates node-local container logs with defaults `containerLogMaxSize: "10Mi"` and `containerLogMaxFiles: 5` ([Log rotation](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/#log-rotation), [Kubelet Configuration `v1beta1`](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/#kubelet-config-k8s-io-v1beta1-KubeletConfiguration)). `kubectl logs` returns only the latest log file of the chosen instance—not older rotated files—so node-local logs are never a durable archive.

### Multi-Pod and Controller Log Selection

Querying a Deployment or label selector is convenient, but four defaults change what you see ([`logs.go`, `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/logs/logs.go#L162-L210), [lines 384–444](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/logs/logs.go#L384-L444)):

- **Deployments pick one Pod:** `kubectl logs deployment/DEPLOY_NAME` reads only one matching Pod; pass `--all-pods=true` for every matching Pod (which enables `--prefix`, matches by label selector rather than owner references, and still reads only each Pod's default container unless you add `-c` or `--all-containers=true`, [`logsforobject.go`, `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/logsforobject.go#L64-L95)).
- **Label selectors default to `--tail=10`:** single-Pod `kubectl logs` shows all lines (`--tail=-1`), whereas `-l app=APP_LABEL` shows only the last 10 lines per container unless you pass `--tail=-1` or a larger number.
- **Follow concurrency defaults to 5 streams:** `-f` fails if more than 5 streams match unless you raise `--max-log-requests`.
- **Unstarted Pods halt non-following queries:** without `--ignore-errors=true`, a non-following multi-Pod query stops at the first container that cannot return logs (such as a `Pending` Pod).

```bash
kubectl logs -n NAMESPACE deployment/DEPLOY_NAME --all-pods=true
kubectl logs -n NAMESPACE -l app=APP_LABEL --tail=-1 --prefix --ignore-errors=true
kubectl logs -n NAMESPACE -l app=APP_LABEL -f --max-log-requests=10 --prefix
```

### Streaming Sidecars for File-Based Applications

If a legacy app writes only to a file like `/var/log/app/app.log`, `kubectl logs` prints nothing because Kubernetes does not collect arbitrary files inside a container. When you cannot reconfigure the app to write to `/dev/stdout`, add a **streaming sidecar container** sharing an `emptyDir` volume that tails the file to its own `stdout` ([Streaming sidecar container](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/#streaming-sidecar-container)).

On Kubernetes {{exam-version cka}}, prefer a **native sidecar container**—an entry under `spec.initContainers` with `restartPolicy: Always`, Stable since Kubernetes 1.33 ([Sidecar Containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/#sidecar-containers-and-pod-lifecycle)). It starts before main containers begin, stops after main containers exit (improving startup and shutdown capture, though not guaranteeing every late write drains before termination grace expires), and lets batch Jobs complete cleanly. <!-- exam-version-literal: historical 1.33 -->

```yaml
# Reference manifest — replace LEGACY_APP, NAMESPACE, and APP_IMAGE before applying
apiVersion: v1
kind: Pod
metadata:
  name: LEGACY_APP
  namespace: NAMESPACE
spec:
  initContainers:
  - name: log-tailer
    image: busybox:1.36
    restartPolicy: Always
    command: ["/bin/sh", "-c", "touch /var/log/app/app.log && exec tail -n+1 -F /var/log/app/app.log"]
    volumeMounts:
    - name: shared-logs
      mountPath: /var/log/app
  containers:
  - name: main-app
    image: APP_IMAGE
    volumeMounts:
    - name: shared-logs
      mountPath: /var/log/app
  volumes:
  - name: shared-logs
    emptyDir: {}
```

Read the bridged stream with `kubectl logs -n NAMESPACE LEGACY_APP -c log-tailer`. Mount a dedicated log subdirectory (never overlay the image's entire `/var/log`), match container UID/group permissions so a root sidecar does not lock out a non-root app, and rotate the shared file yourself—kubelet rotates only the sidecar's `stdout` stream, so writing both a file and `stdout` roughly doubles node disk usage ([Streaming sidecar container](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/#streaming-sidecar-container)).

## Kubernetes Events, Pod Phases, and Sandbox Conditions

**Events** are short-lived API objects (`Normal` for routine steps, `Warning` for failures) recording what Kubernetes saw from *outside* your application. Check Events first whenever a Pod is `Pending`, stuck in `ContainerCreating`, failing probes, or crashing before application code runs.

The API server deletes old Events after `--event-ttl`, which defaults to `1h0m0s` ([kube-apiserver options](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/#options)). Export Events to external storage if you need multi-day incident history.

### Use `kubectl events` Instead of Sorting by `.lastTimestamp`

Prefer `kubectl events` over `kubectl get events --sort-by='.lastTimestamp'` ([kubectl events](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_events/)). Components such as `kube-scheduler` emit `events.k8s.io/v1` Events that populate `eventTime` (and `series.lastObservedTime`) while leaving `.lastTimestamp` empty. Sorting by `.lastTimestamp` pushes empty-timestamp Events to the top, so piping to `tail` can hide the newest `FailedScheduling` warning. `kubectl events` sorts chronologically across `series.lastObservedTime`, `lastTimestamp`, and `eventTime` ([`events.go`, `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/events/events.go#L350-L374)).

```bash
kubectl events -n NAMESPACE                    # chronological events in one namespace
kubectl events -A --types=Warning              # Warning events across all namespaces
kubectl events -n NAMESPACE --for pod/POD_NAME # events for one Pod (add -w to watch)
```

**Pause and predict:** A Pod was created three days ago and has been restarting every few minutes since. Which Events can you still see today, and which are gone?

<details>
<summary>Reveal the retention boundary</summary>

Recurring `BackOff` or `Unhealthy` Events can still appear because kubelet keeps emitting them within the 1-hour `--event-ttl` window, while the original `Scheduled` and initial `Pulled` Events from three days ago have expired. Always check Event ages so you do not mistake a recurring symptom for the original trigger.

</details>

### Key Signals: Events vs. Container Termination State

Not every failure emits a Pod Event. Two distinctions save hours of confusion:

- **Container memory kills live in `describe pod`, not a Pod `OOMKilling` Event.** When the Linux OOM killer terminates a container, kubelet records `Reason: OOMKilled` and `Exit Code: 137` in the container's `State` / `Last State`. On Linux, kubelet emits a `SystemOOM` Warning Event on the **Node** object only for a system-level OOM outside a Pod container ([`oom_watcher_linux.go`, `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/oom/oom_watcher_linux.go#L67-L94)).
- **`Killing` means kubelet stopped the container** (during Pod deletion or a failed liveness probe), not that the app exited on its own with a non-zero exit code ([`kuberuntime_container.go`, `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container.go#L882-L892)).

| Signal | Where You See It | Type / Field | What It Means |
|--------|------------------|--------------|---------------|
| `Scheduled` | Pod Events | Normal | Scheduler assigned the Pod to a node |
| `Pulled` / `Created` / `Started` | Pod Events | Normal | Kubelet confirmed the image (`Pulled` fires for both downloads and local cache hits—read the message), created, and started a container |
| `Killing` | Pod Events | Normal | Kubelet actively stopped a container (termination or liveness failure) |
| `FailedScheduling` | Pod Events | Warning | No node met requests, taints, affinity, or topology constraints |
| `FailedMount` | Pod Events | Warning | Kubelet could not attach or mount a volume |
| `Unhealthy` | Pod Events | Warning | A startup, readiness, or liveness probe failed |
| `BackOff` | Pod Events | Warning | Container crashed repeatedly; kubelet is backing off restarts |
| `FailedCreate` | Controller Events | Warning | ReplicaSet or Job could not create a Pod (e.g., ResourceQuota) |
| `Evicted` | Pod Events / Status | Warning | Kubelet evicted the Pod under node resource pressure |
| `SystemOOM` | Node Events | Warning | Linux OOM killer triggered a system-level OOM on the node |
| `OOMKilled` | `describe pod` (`State` / `Last State`) | Terminated (`Exit Code: 137`) | Kernel OOM killer terminated the container (container limit, Pod-level limit, or node OOM) |

### Pod Phase vs. Table `STATUS` vs. `PodReadyToStartContainers`

A Pod's **phase** (`.status.phase`) has only five values: `Pending`, `Running`, `Succeeded`, `Failed`, or `Unknown` ([Pod phase](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase)). The `STATUS` column in `kubectl get pods` is a display summary that surfaces container states like `CrashLoopBackOff`, `ImagePullBackOff`, or `CreateContainerConfigError` ([`printers.go`, `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go#L967-L1108)). A crashing Pod can print `STATUS: CrashLoopBackOff` while `.status.phase` is still `Running`—so `--field-selector status.phase=CrashLoopBackOff` matches nothing.

When a Pod stalls in `ContainerCreating`, inspect the **`PodReadyToStartContainers`** condition, which graduated to **Stable (GA)** in Kubernetes 1.37 ([PodReadyToStartContainers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-ready-to-start-containers), [Feature Gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/)). When `False`, kubelet sets `Reason: PodSandboxNotReady` and writes a sandbox clue (such as missing sandbox or missing IP) in `.status.conditions[].message` ([`status/generate.go`, `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/status/generate.go#L271-L291)). Pair that with `FailedCreatePodSandBox` Events and runtime logs for underlying CNI/CRI failures. <!-- exam-version-literal: historical 1.37 -->

Because `kubectl describe pod` prints only `Type` and `Status` in `Conditions:` and omits each condition's `Reason` and `Message` ([`describe.go`, `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/describe/describe.go#L859-L866)), read the full condition with JSONPath or `-o yaml`:

```bash
kubectl describe pod -n NAMESPACE POD_NAME
kubectl get pod -n NAMESPACE POD_NAME -o jsonpath='{.status.conditions[?(@.type=="PodReadyToStartContainers")]}{"\n"}'
```

## Resource Metrics: `kubectl top` and the Metrics API

`kubectl top` displays recent CPU and memory usage for nodes and Pods by querying the **`metrics.k8s.io`** API ([Resource Metrics Pipeline](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/#metrics-api)). In Kubernetes 1.37, `metrics.k8s.io` graduated from `v1beta1` to **Stable (`v1`)** with no schema changes ([Kubernetes v1.37 release blog](https://kubernetes.io/blog/2026/08/26/kubernetes-v1-37-release/#the-metrics-k8s-io-api)). A v1.37 `kubectl top` client discovers the API group automatically and supports both `v1` and `v1beta1` ([`top.go`, `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/top/top.go#L37-L41), [lines 90–102](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/top/top.go#L90-L102)). <!-- exam-version-literal: historical 1.37 --> <!-- exam-version-literal: example 1.37 -->

```text
┌────────────────────────────────────────────────────────────────┐
│                   RESOURCE METRICS PIPELINE                    │
│                                                                │
│  Node kubelet (/metrics/resource)                              │
│       │                                                        │
│       ▼                                                        │
│  Metrics provider (Metrics Server or another metrics.k8s.io    │
│  adapter) registers APIService (v1 or v1beta1.metrics.k8s.io)  │
│       │                                                        │
│       ▼                                                        │
│  API server ──▶ kubectl top / HPA / VPA                        │
└────────────────────────────────────────────────────────────────┘
```

**Metrics Server** is the reference provider—it scrapes each kubelet's `/metrics/resource` endpoint and serves `metrics.k8s.io` via an `APIService` (for instance, [Metrics Server v0.9.2](https://github.com/kubernetes-sigs/metrics-server/releases/tag/v0.9.2) registers `v1beta1.metrics.k8s.io`)—but any compliant extension API server such as Prometheus Adapter can serve `metrics.k8s.io` ([Metrics Server](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/#metrics-server)). When `kubectl top` returns `error: Metrics API not available`, check the `APIService` first before assuming a Deployment named `metrics-server` must exist:

```bash
kubectl get apiservices | grep metrics                       # check v1 or v1beta1 Available=True
kubectl -n kube-system get pods -l k8s-app=metrics-server    # if Metrics Server is your provider
kubectl get --raw "/apis/metrics.k8s.io/v1beta1/nodes/NODE_NAME" # or /v1/ per get apiservices
```

### Measuring Usage and Filtering by Node

Starting with a `kubectl` v1.37+ client, `kubectl top pod` honors `--field-selector` (such as `spec.nodeName=NODE_NAME`) by listing core `pods` in the requested scope and filtering the returned Pod metrics locally ([kubectl top pod](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_top/kubectl_top_pod/), [`top_pod.go`, `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/top/top_pod.go#L322-L350)). Because of that core Pod list call, `--field-selector` requires RBAC `list` permission on core `pods` (cluster-wide with `-A`) in addition to reading `metrics.k8s.io`. <!-- exam-version-literal: historical 1.37 -->

```bash
kubectl top nodes
kubectl top pods -n NAMESPACE --sort-by=memory               # or --sort-by=cpu
kubectl top pod -n NAMESPACE POD_NAME --containers           # per-container breakdown
kubectl top pods -A --field-selector "spec.nodeName=NODE_NAME" --sort-by=memory
```

### Reading `kubectl top` Without Over-Claiming Enforcement

`kubectl top` reports two sampled figures ([Measuring resource usage](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/#measuring-resource-usage)):

- **CPU (`m`, millicores):** recent average CPU usage (`100m` = 0.1 core, `1000m` = 1 core).
- **Memory (`Mi`, `Gi`):** cAdvisor's sampled **working set** estimate (active memory not easily reclaimed—an estimate rather than the Linux cgroup v2 `memory.current` / `memory.max` enforcement counter).

Keep four boundaries in mind ([Resource Management](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#requests-and-limits)):

- **Usage above requests is normal when spare capacity exists:** requests govern scheduling. Under **node memory pressure**, kubelet ranks Pods for eviction by *memory* usage above *memory* requests, then priority—CPU usage above CPU requests does not drive memory eviction ([`rankMemoryPressure`, `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go#L816-L821)).
- **Memory near a limit does not prove `OOMKilled`:** confirm an OOM kill in `kubectl describe pod` (`State` or `Last State`: `Reason: OOMKilled`, `Exit Code: 137`).
- **CPU near a limit does not prove throttling:** a sampled average hides bursty CFS throttling; confirm throttling via cgroup CPU stats or cAdvisor Prometheus metrics ([`container_cpu_cfs_throttled_periods_total`](https://github.com/google/cadvisor/blob/master/docs/storage/prometheus.md)).
- **Compare per container on multi-container Pods:** `kubectl top pod POD_NAME` sums every container in `PodMetrics` ([`metrics_printer.go`, `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/metricsutil/metrics_printer.go#L188-L202)). Never compare that summed Pod total against only `.spec.containers[0].resources.requests`; compare `--containers` against every container's requests and limits (plus Pod-level `spec.resources` when configured, [Pod-level resources](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#pod-level-resource-specification)):

```bash
kubectl get pod -n NAMESPACE POD_NAME -o jsonpath='{range .spec.containers[*]}{.name}{"\treq="}{.resources.requests}{"\tlim="}{.resources.limits}{"\n"}{end}{range .spec.initContainers[*]}{.name}{" (init)\treq="}{.resources.requests}{"\tlim="}{.resources.limits}{"\n"}{end}'
kubectl top pod -n NAMESPACE POD_NAME --containers
```

## Node-Level and Control-Plane Logs

**Lesson advice.** Start with Kubernetes APIs (`kubectl events`, `describe`, `logs`, `top`). Escalate to node logs only when the kubelet, container runtime, or API server itself is the suspect.

### Querying Node Logs via the Kubelet API (`NodeLogQuery`)

**Node Log Query** graduated to **Stable (GA)** in Kubernetes 1.36 with its `NodeLogQuery` feature gate locked to `true` ([System Logs: Log query](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/system-logs/#log-query), [Kubernetes v1.36 release blog](https://kubernetes.io/blog/2026/04/22/kubernetes-v1-36-release/#node-log-query)). It lets authorized administrators read node service logs (`kubelet`, `containerd`) and files under `/var/log/` through the API server proxy without SSH. <!-- exam-version-literal: historical 1.36 --> <!-- exam-version-literal: example 1.36 -->

Even with the feature gate locked on, **service log queries are opt-in per node** in `KubeletConfiguration` ([Kubelet Configuration](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/#kubelet-config-k8s-io-v1beta1-KubeletConfiguration), [`defaults.go`, `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go#L279-L280)):

- `enableSystemLogHandler` defaults to `true` (serves `/logs/` when `enableDebuggingHandlers` is `true`, also default `true`).
- `enableSystemLogQuery` defaults to `false`. Until a node enables `enableSystemLogQuery: true`, kubelet ignores `?query=` and serves `/var/log/` as static files—commonly returning an HTTP `200` HTML directory listing ([`kubelet.go`, `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go#L1885-L1918)).

Three HTTP status codes matter when diagnosing `NodeLogQuery`:

- **HTTP `403`:** Two separate checks exist—the API server checks your caller's `nodes/proxy` (`get`) RBAC ([`proxy.go`, `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/node/rest/proxy.go#L60-L78)), and kubelet checks the API server's kubelet client identity for `nodes/log` (`get`) ([`auth.go`, `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/server/auth.go#L119-L126)). Read the `403` body to see which check failed. Restrict both permissions tightly: even `get` on `nodes/proxy` allows powerful kubelet actions including container exec, and starting in Kubernetes 1.37 kubelet logs its effective configuration at startup ([Kubernetes v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md)). <!-- exam-version-literal: historical 1.37 -->
- **HTTP `405`:** In Kubernetes 1.37, `/logs/` accepts only `GET` requests (rejecting other HTTP methods), and returns `405` with `logs endpoint is disabled.` when `enableSystemLogHandler: false` or `Debug endpoints are disabled.` when `enableDebuggingHandlers: false` ([`server.go`, `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/server/server.go#L708-L766)). <!-- exam-version-literal: historical 1.37 -->
- **HTTP `406` (`Not Acceptable`):** Returned if you combine a URL path with `?query=` or pass filter options (`tailLines`, `pattern`, `sinceTime`, `untilTime`, `boot`) on a file query (`?query=./...` or any path containing `/`, [`kubelet_server_journal.go`, `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_server_journal.go#L224-L270)).

On Linux nodes, kubelet checks `journald` first and falls back to `/var/log/` heuristic files (`/var/log/SERVICE`, `.log`, or `SERVICE/SERVICE.log`) if the unit is absent from `journald` ([`kubelet_server_journal_linux.go`, `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_server_journal_linux.go#L34-L78)). Filter options work only on native service loggers (`journald`); if a filtered service query falls back to files, kubelet prints `try without specifying options`. Kubelet also enforces a 30-second query deadline: zero matches prints `-- No entries --`, whereas completely empty output can mean the deadline cut off the scan.

```bash
kubectl get --raw "/api/v1/nodes/NODE_NAME/proxy/logs/?query=kubelet"
kubectl get --raw "/api/v1/nodes/NODE_NAME/proxy/logs/?query=containerd&tailLines=50"
kubectl get --raw "/api/v1/nodes/NODE_NAME/proxy/logs/?query=kubelet&pattern=error&tailLines=50"
kubectl get --raw "/api/v1/nodes/NODE_NAME/proxy/logs/?query=kubelet&sinceTime=2026-08-30T10:00:00Z&untilTime=2026-08-30T10:30:00Z"
kubectl get --raw "/api/v1/nodes/NODE_NAME/proxy/logs/?query=./LOG_FILE" # relative file under /var/log/ (no filters)
```

| Parameter | Purpose and Limits (`v1.37.0`) |
|-----------|--------------------------------|
| `query` | Up to 4 service names, or one relative file path under `/var/log/` containing `/` (such as `./LOG_FILE` or `containers/FILE.log`; leading `/` is rejected; no filter options on files) |
| `pattern` | Perl-style regex filter on native service-logger output |
| `sinceTime` / `untilTime` | Inclusive RFC3339 time bounds (native logger only; Linux kubelet strips the timezone offset before calling `journalctl`, so timestamps are read in the node's local timezone) |
| `tailLines` | Last N lines from a native service log (max `100000`; omitting `boot` selects the current boot—pass `boot=-1` for the previous boot) |
| `boot` | Linux boot offset (`<= 0`; `0` is current boot, `-1` is previous boot) |

### Direct Node Access and Control-Plane Logs

When `enableSystemLogQuery` is disabled, `nodes/proxy` is unavailable, or the API server is down, inspect logs directly on the node via `/var/log/containers/`, `crictl`, or `journalctl` ([System Logs](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/system-logs/#log-location), [Debugging with `crictl`](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/crictl/#get-a-container-s-logs)).

> **Warning:** Never edit or delete files under `/var/log/pods/` or `/var/log/containers/` during diagnosis. Deleting active log files destroys incident evidence and interferes with kubelet log rotation.

```bash
ssh NODE_NAME
ls /var/log/containers/ && tail -n 50 /var/log/containers/POD_NAME_NAMESPACE_CONTAINER_NAME-CONTAINER_ID.log
crictl ps -a && crictl logs --tail=50 CONTAINER_ID
journalctl -u kubelet --since "10 minutes ago" --no-pager
journalctl -u containerd --since "10 minutes ago" --no-pager   # or -u crio
```

In `kubeadm` clusters, `kube-apiserver`, `kube-scheduler`, and `kube-controller-manager` run as **static pods** in `kube-system` (along with `etcd` in stacked-etcd topologies; inspect `etcd` on external etcd hosts in external-etcd topologies, [HA Topologies](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/tools/kubeadm/ha-topology/)). Read them with `kubectl -n kube-system logs` while the API server is up, or `/var/log/containers/` and `crictl logs` on the control-plane node when it is down. On clusters running control-plane components as systemd services, use `journalctl -u kube-apiserver`.

```bash
kubectl -n kube-system logs kube-apiserver-NODE_NAME --tail=50   # kubeadm static pod
journalctl -u kube-apiserver --no-pager -n 50                    # systemd-managed control plane
```

## Putting It Together: The Stalled Rollout Story

Let's walk through the stalled rollout from the start of the module (`namespace: payments`) using one repeatable correlation loop:

```text
┌────────────────────────────────────────────────────────────────┐
│                  OBSERVABILITY DECISION LOOP                   │
│                                                                │
│  Pod started? ──no──▶ kubectl events + describe + conditions   │
│       │yes                                                     │
│       ▼                                                        │
│  Restarted?   ──yes─▶ describe (Last State) + logs --previous  │
│       │no                                                      │
│       ▼                                                        │
│  Current logs (--since / --timestamps) + Events (Unhealthy?)   │
│       │                                                        │
│       ▼                                                        │
│  Pressure suspected? ▶ kubectl top --containers / --field-sel. │
│  Node/API suspected? ▶ NodeLogQuery or node journalctl/crictl  │
└────────────────────────────────────────────────────────────────┘
```

1. **Check placement and scope first:** `kubectl get pods -n payments -o wide` shows one older Pod `Running` (`0` restarts) and two new Pods showing `STATUS: CrashLoopBackOff` with rising restarts. Because only the new ReplicaSet is failing, suspect the rollout change—unless the `NODE` column shows every failing Pod landed on one unhealthy node, in which case inspect that node first.
2. **Read Events and container state before logs:** `kubectl events -n payments --for pod/POD_NAME` and `kubectl describe pod -n payments POD_NAME` show `.status.phase` is `Running`, `State` is `Waiting (CrashLoopBackOff)`, and `Last State` is `Terminated` (`Reason: Error` or `Reason: OOMKilled`). If Events also show `Unhealthy` and `Killing`, a failing liveness probe caused the restart; if only `BackOff` appears, the app exited on its own.
3. **Compare matching instances across failing Pods:** Run `kubectl logs -n payments POD_NAME --previous` on each failing new Pod. Do not fall back to bare `kubectl logs deployment/DEPLOY_NAME` (which reads only one Pod's current instance and may show only a startup banner).
4. **Apply the ConfigMap/Secret rollout rule:** If previous logs show an invalid ConfigMap or Secret value read as an environment variable (note: a *missing required* `valueFrom` key fails earlier with `CreateContainerConfigError`, [ConfigMap restrictions](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#restrictions)), remember that **editing a ConfigMap or Secret does not restart existing Deployment Pods** ([Updating a Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#updating-a-deployment), [Rollout ConfigMap env](https://v1-37.docs.kubernetes.io/docs/tutorials/configuration/updating-configuration-via-a-configmap/#rollout-configmap-env)). Update `.spec.template` or run `kubectl rollout restart deployment/DEPLOY_NAME -n payments`.

> **Warning:** `kubectl rollout restart` replaces Pods according to the Deployment's rollout strategy ([Deployment strategy](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#strategy)). Replacing Pods discards any data stored in Pod `emptyDir` volumes and takes all replicas down together under `Recreate`. Verify the target context, namespace, and Deployment before running it.

5. **Correlate by time window before grepping:** Narrow by `--since` or `--since-time` with `--timestamps` before filtering, and match broad error terms so you do not miss `fatal`, `panic`, or `exception`:

```bash
kubectl logs -n NAMESPACE POD_NAME --since=10m --timestamps | grep -iE "error|fatal|exception|panic|failed"
kubectl events -n NAMESPACE --for pod/POD_NAME -o yaml          # copy RFC3339 timestamp for --since-time
kubectl logs -n NAMESPACE POD_NAME --since-time="2026-08-30T10:30:00Z" --timestamps
```

### Quick Triage Reference

| Symptom | First Command | Next Command | Common Fix Direction |
|---------|---------------|--------------|----------------------|
| Pod is `Pending` | `kubectl events --for pod/POD_NAME` + `describe pod` | Node allocatable capacity, PVC status, taints/affinity | Fix requests, PVC binding, tolerations, or affinity |
| Pod stuck in `ContainerCreating` | `kubectl events --for pod/POD_NAME` + `.status.conditions` (`PodReadyToStartContainers`) | CNI / mount messages, then `NodeLogQuery` or node `kubelet` logs | Fix CNI, image pull secret, ConfigMap/Secret, or volume mount |
| `STATUS: CrashLoopBackOff` | `kubectl describe pod` (`Last State`, exit code) + `kubectl logs --previous` | `kubectl events --for pod/POD_NAME` (`Unhealthy`/`Killing` vs self-exit) | Fix startup config, command, dependency, liveness probe, or memory limit |
| `Running` but not `Ready` | `kubectl events --for pod/POD_NAME` (`Unhealthy`) | Current logs with `--timestamps --since=` | Fix readiness endpoint, startup timing, or dependency |
| `kubectl top` fails | `kubectl get apiservices \| grep metrics` | Metrics provider pods/logs, kubelet TLS/RBAC | Install, repair, or authorize the `metrics.k8s.io` provider |
| Node pressure (`MemoryPressure`, `DiskPressure`, `PIDPressure`) | `kubectl describe node NODE_NAME` | `kubectl top pods -A --field-selector "spec.nodeName=NODE_NAME" --sort-by=memory`, node `kubelet` logs | Right-size requests/limits, free disk, or add capacity |

## Quiz

<details>
<summary>Question 1: A Deployment rolls out a new image and a Pod enters <code>CrashLoopBackOff</code>. Plain <code>kubectl logs -n NAMESPACE POD_NAME</code> shows only a startup banner because the container just restarted. What do you check next, and why?</summary>

Run `kubectl logs -n NAMESPACE POD_NAME --previous` (adding `-c CONTAINER_NAME` for multi-container Pods) and inspect `Last State` in `kubectl describe pod -n NAMESPACE POD_NAME`. When the container is currently `Running` right after a restart, plain `kubectl logs` reads the new instance, while `--previous` reads the last terminated instance where the fatal error was written. Correlate that error with `kubectl events -n NAMESPACE --for pod/POD_NAME` to distinguish an application crash from a liveness probe kill or `OOMKilled` termination.

</details>

<details>
<summary>Question 2: A Pod stays in <code>Pending</code>, and a teammate runs <code>kubectl logs</code> to see why the app failed. What should you do instead?</summary>

Run `kubectl events -n NAMESPACE --for pod/POD_NAME` and `kubectl describe pod -n NAMESPACE POD_NAME`. An **unscheduled** `Pending` Pod has not started any container, so there are no container logs to read and control-plane Events reveal `FailedScheduling` reasons such as insufficient CPU or memory, taints, node affinity mismatches, or unbound PVCs. If the Pod **is** already scheduled while still `Pending`, an init container (or an already-started container) may be running or failing—check `kubectl logs -n NAMESPACE POD_NAME -c INIT_CONTAINER` as well ([Init Containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/init-containers/#detailed-behavior)).

</details>

<details>
<summary>Question 3: <code>kubectl top pods -n NAMESPACE</code> fails with <code>error: Metrics API not available</code>, even though your kubeconfig and RBAC are valid. What do you check first?</summary>

Run `kubectl get apiservices | grep metrics` to see whether any extension API server registers and serves `v1.metrics.k8s.io` or `v1beta1.metrics.k8s.io` as `Available=True`. `kubectl top` discovers the `metrics.k8s.io` API group (Stable `v1` in Kubernetes 1.37; v1.37 `kubectl top` supports both `v1` and `v1beta1`) from the API server. Metrics Server is the most common provider, though another compliant adapter (such as Prometheus Adapter) can also serve `metrics.k8s.io`. If the APIService is missing or `False`, inspect the metrics provider's pods, logs, and kubelet scraping connectivity before touching workload manifests. <!-- exam-version-literal: historical 1.37 --> <!-- exam-version-literal: example 1.37 -->

</details>

<details>
<summary>Question 4: A two-container Pod has a main container and a native sidecar container. Running <code>kubectl logs -n NAMESPACE POD_NAME</code> shows empty output. Why, and how do you inspect both streams?</summary>

Without `-c`, `kubectl logs` reads only the container named by the `kubectl.kubernetes.io/default-container` annotation or, if absent, the first container in `.spec.containers`—ignoring init/sidecar containers and other regular containers. List all containers (`.spec.containers[*].name` and `.spec.initContainers[*].name`), then target the sidecar with `-c CONTAINER_NAME` or read every container at once with `--all-containers=true --prefix`.

</details>

<details>
<summary>Question 5: A batch Job failed two days ago, and <code>kubectl events -n NAMESPACE</code> returns nothing. Does that prove Kubernetes emitted no Events?</summary>

No. The API server defaults to `--event-ttl=1h0m0s`, so Events older than one hour are garbage-collected unless the cluster changes that flag or exports Events to external storage. For a two-day-old failure, inspect the Job and Pod status/termination state, any persisted application logs, and external monitoring or log aggregation.

</details>

<details>
<summary>Question 6: A Pod has two containers requesting <code>100m</code> CPU each. <code>kubectl top pod -n NAMESPACE POD_NAME</code> reports <code>160m</code> CPU and memory near one container's limit, with <code>0</code> restarts. Can you conclude the Pod is under-requested and was <code>OOMKilled</code>?</summary>

No on both counts. First, `kubectl top pod` sums every container reported in `PodMetrics`, so `160m` is below the Pod's combined `200m` CPU request; use `kubectl top pod -n NAMESPACE POD_NAME --containers` to compare each container against its own requests and limits. Second, a `kubectl top` working-set sample near a limit does not prove an OOM kill, and `0` restarts proves neither the absence nor the presence of one (a container can be OOM-killed on its first run before any restart or under `restartPolicy: Never` while another container stays running); inspect both current `State: Terminated` and `Last State: Terminated` for `Reason: OOMKilled` and `Exit Code: 137` in `kubectl describe pod` ([Restart policy](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#restart-policy)).

</details>

<details>
<summary>Question 7: The Kubernetes API server is down, and you have SSH access to a node running a critical Pod. Where can you inspect container logs, and what caution applies?</summary>

On the node, inspect the symlinks in `/var/log/containers/` (pointing to actual files in `/var/log/pods/`) or query the container runtime directly with `crictl ps -a` and `crictl logs --tail=50 CONTAINER_ID`. Those node-local files and CRI streams stay readable when the API server (and both `kubectl logs` and `NodeLogQuery`) are unreachable. Never edit or delete files under `/var/log/pods/` or `/var/log/containers/` during diagnosis, because that destroys evidence and interferes with kubelet log rotation.

</details>

<details>
<summary>Question 8: On a default Kubernetes {{exam-version cka}} cluster, running <code>kubectl get --raw "/api/v1/nodes/NODE_NAME/proxy/logs/?query=kubelet"</code> returns an HTML directory listing of <code>/var/log/</code> instead of kubelet logs. Why? And if another cluster returns HTTP <code>403</code>, what two authorization checks must you distinguish?</summary>

Although `NodeLogQuery` is GA and locked to `true` since Kubernetes 1.36, `enableSystemLogQuery` defaults to `false` in `KubeletConfiguration` while `enableSystemLogHandler` defaults to `true`. With those defaults, kubelet ignores `?query=` and serves `/var/log/` through `http.FileServer`, returning an HTTP `200` HTML listing. Enable `enableSystemLogQuery: true` only when needed for debugging. On HTTP `403`, read the response body to distinguish two separate checks: the API server denying the caller's `nodes/proxy` (`get`) RBAC permission versus the kubelet denying the API server's client identity for `nodes/log` (`get`). Restrict both `nodes/proxy` and `nodes/log` tightly because `nodes/proxy` grants broad kubelet API access and kubelet logs its effective configuration at startup in Kubernetes 1.37. <!-- exam-version-literal: historical 1.36 1.37 -->

</details>

## Hands-On Exercise: Log and Metric Analysis

Practice container logs, crash diagnosis, chronological Events, live `kubectl top` metrics, native sidecar log bridging, and `NodeLogQuery` in a disposable practice cluster.

### Setup

This setup creates one disposable [kind](https://kind.sigs.k8s.io/) cluster (`kubedojo-cka57`) running Kubernetes 1.37 with `NodeLogQuery` enabled and [Metrics Server v0.9.2](https://github.com/kubernetes-sigs/metrics-server/releases/tag/v0.9.2) installed. <!-- exam-version-literal: example 1.37 --> You need Docker on cgroup v2 ([Cgroups v1 deprecation](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/cgroups/#deprecation-of-cgroup-v1)), [kind v0.33.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), `kubectl` `1.37`–`1.38` ([Version Skew Policy](https://kubernetes.io/releases/version-skew-policy/#kubectl)), and internet access. Setup takes about 1–2 minutes and is ready when `kubectl get nodes` shows `Ready` and the `metrics-server` rollout completes.

```bash
kind get clusters            # kubedojo-cka57 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-cka57.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-cka57 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m --config - <<'EOF'
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
kubeadmConfigPatches:
- |
  kind: KubeletConfiguration
  apiVersion: kubelet.config.k8s.io/v1beta1
  enableSystemLogHandler: true
  enableSystemLogQuery: true
EOF
kubectl get nodes
kubectl create namespace logging-lab
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/download/v0.9.2/components.yaml
kubectl -n kube-system patch deployment metrics-server --type=json -p='[{"op":"add","path":"/spec/template/spec/containers/0/args/-","value":"--kubelet-insecure-tls"}]'
kubectl -n kube-system rollout status deployment/metrics-server --timeout=180s
```

In another terminal, run the export line first.

### Task 1: Read, Filter, and Timestamp Container Logs

**Goal:** Create a Pod named `log-generator` (container `logger`, label `app=log-demo`, image `busybox:1.36`) in `logging-lab` with CPU/memory requests (`50m`/`32Mi`) and limits (`100m`/`64Mi`) that prints an `INFO:` line to `stdout` every 2 seconds and an `ERROR:` line to `stderr` every 5th iteration (starting at iteration 0). Wait until it is `Ready`, inspect its tailed and timestamped logs, filter and count `ERROR` lines, exclude `INFO` lines, and query only the last 30 seconds.

<details>
<summary>Hint</summary>

Write `INFO:` lines to `stdout` and `ERROR:` lines to `stderr` (`>&2`). `kubectl logs` prints both streams together; combine `--tail=5 --timestamps`, `grep ERROR`, `grep -c ERROR`, `grep -v INFO`, and `--since=30s`. You can also try `kubectl -n logging-lab logs log-generator -f` and press `Ctrl+C` to stop following.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: log-generator
  namespace: logging-lab
  labels:
    app: log-demo
spec:
  containers:
  - name: logger
    image: busybox:1.36
    resources:
      requests: { cpu: 50m, memory: 32Mi }
      limits: { cpu: 100m, memory: 64Mi }
    readinessProbe:
      exec: { command: ["test", "-f", "/tmp/ready"] }
      periodSeconds: 1
    command: ["sh", "-c", "i=0; while true; do echo \"$(date -u '+%Y-%m-%d %H:%M:%S') INFO: Log message $i\"; [ $((i % 5)) -eq 0 ] && echo \"$(date -u '+%Y-%m-%d %H:%M:%S') ERROR: Something went wrong at iteration $i\" >&2; touch /tmp/ready; i=$((i+1)); sleep 2; done"]
EOF
kubectl -n logging-lab wait --for=condition=Ready pod/log-generator --timeout=120s
kubectl -n logging-lab logs log-generator --tail=5 --timestamps
kubectl -n logging-lab logs log-generator | grep ERROR
kubectl -n logging-lab logs log-generator | grep -v INFO
kubectl -n logging-lab logs log-generator --since=30s --timestamps
```

</details>

**Check:** Show `log-generator`'s readiness, label, container name, `ERROR` count, and recent RFC3339-timestamped lines:

```bash
kubectl -n logging-lab get pod log-generator -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,APP:.metadata.labels.app,CONTAINER:.spec.containers[*].name'
kubectl -n logging-lab logs log-generator | grep -c ERROR
kubectl -n logging-lab logs log-generator --since=30s --timestamps | tail -n 2
```

Expected output (counts, timestamps, and iteration numbers will differ):

```text
NAME            READY   APP        CONTAINER
log-generator   True    log-demo   logger
1
2027-01-02T07:54:39.295044102Z 2027-01-02 07:54:39 INFO: Log message 0
2027-01-02T07:54:39.356065505Z 2027-01-02 07:54:39 ERROR: Something went wrong at iteration 0
```

A wrong result shows `READY` other than `True`, `APP` not `log-demo`, `CONTAINER` not `logger`, an `ERROR` count of `0` (exiting non-zero), or lines without a leading RFC3339 timestamp.

### Task 2: Diagnose a Crashing Container with `--previous` and `Last State`

**Goal:** Create a Pod named `crashy-pod` (container `crasher`, label `app=log-demo`, image `busybox:1.36`) in `logging-lab` using an `emptyDir` counter at `/state`. On attempts 1 and 2, it logs `Attempt N: starting up...`, prints `FATAL: missing configuration (attempt N)` to `stderr`, and exits `1` (triggering a 10-second backoff and a `Warning BackOff` Event after attempt 2). On attempt 3, it touches `/state/ready`, logs `Attempt 3: configuration loaded, running normally`, and becomes `Ready` via its readiness probe. Wait for attempt 3 to become `Ready`, inspect `Last State`, and compare current logs with `--previous` logs.

<details>
<summary>Hint</summary>

During the 10-second backoff after attempt 2 exits, `kubectl -n logging-lab get pod crashy-pod` shows `0/1` `Error` or `CrashLoopBackOff` while `.status.phase` stays `Running`. The readiness probe holds `Ready=False` until attempt 3 recovers (~15 seconds), so `kubectl wait --for=condition=Ready` waits through both crashes and guarantees `--previous` reads attempt 2.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: crashy-pod
  namespace: logging-lab
  labels:
    app: log-demo
spec:
  containers:
  - name: crasher
    image: busybox:1.36
    resources:
      requests: { cpu: 25m, memory: 16Mi }
      limits: { cpu: 100m, memory: 64Mi }
    readinessProbe:
      exec: { command: ["test", "-f", "/state/ready"] }
      periodSeconds: 2
    volumeMounts: [{ name: state, mountPath: /state }]
    command: ["sh", "-c", "n=0; [ -f /state/count ] && n=$(cat /state/count); n=$((n+1)); echo $n > /state/count; if [ $n -le 2 ]; then echo \"Attempt $n: starting up...\"; sleep $n; echo \"FATAL: missing configuration (attempt $n)\" >&2; exit 1; fi; touch /state/ready; echo \"Attempt $n: configuration loaded, running normally\"; exec sleep 3600"]
  volumes:
  - name: state
    emptyDir: {}
EOF
kubectl -n logging-lab wait --for=condition=Ready pod/crashy-pod --timeout=60s
kubectl -n logging-lab logs crashy-pod
kubectl -n logging-lab logs crashy-pod --previous
```

</details>

**Check:** Show `crashy-pod`'s `.status.phase`, restart count, `Last State` termination reason and exit code, and `--previous` crash logs:

```bash
kubectl -n logging-lab get pod crashy-pod -o custom-columns='NAME:.metadata.name,APP:.metadata.labels.app,CONTAINER:.spec.containers[*].name,PHASE:.status.phase,RESTARTS:.status.containerStatuses[0].restartCount,LAST_REASON:.status.containerStatuses[0].lastState.terminated.reason,EXIT:.status.containerStatuses[0].lastState.terminated.exitCode'
kubectl -n logging-lab logs crashy-pod --previous
```

Expected output:

```text
NAME         APP        CONTAINER   PHASE     RESTARTS   LAST_REASON   EXIT
crashy-pod   log-demo   crasher     Running   2          Error         1
Attempt 2: starting up...
FATAL: missing configuration (attempt 2)
```

A wrong result shows `APP` not `log-demo`, `RESTARTS` `0`, `LAST_REASON` or `EXIT` missing or other than `Error`/`1`, or `--previous` failing or omitting `FATAL: missing configuration`.

### Task 3: Read Chronological Events and `PodReadyToStartContainers`

**Goal:** List all Events in `logging-lab` chronologically with `kubectl events`, filter to `crashy-pod` and Warning Events, and read the full `PodReadyToStartContainers` condition via JSONPath (which includes `reason` and `message` fields that `kubectl describe pod` omits).

<details>
<summary>Hint</summary>

Because `crashy-pod` exited on its own with code `1`, kubelet recorded `Started` and `BackOff` (plus `Unhealthy` warnings from its readiness probe before attempt 3 created `/state/ready`) without emitting a `Killing` Event. Use `kubectl events -n logging-lab --for pod/crashy-pod` and query `.status.conditions[?(@.type=="PodReadyToStartContainers")]`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl events -n logging-lab
kubectl events -n logging-lab --for pod/crashy-pod
kubectl events -n logging-lab --types=Warning
kubectl -n logging-lab get pod crashy-pod -o jsonpath='{.status.conditions[?(@.type=="PodReadyToStartContainers")]}{"\n"}'
```

</details>

**Check:** Show Warning Events for `crashy-pod` and its full `PodReadyToStartContainers` condition:

```bash
kubectl events -n logging-lab --for pod/crashy-pod --types=Warning
kubectl -n logging-lab get pod crashy-pod -o jsonpath='{.status.conditions[?(@.type=="PodReadyToStartContainers")]}{"\n"}'
```

Expected output (age, timestamp, and UID will differ):

```text
LAST SEEN           TYPE      REASON      OBJECT           MESSAGE
16s (x4 over 18s)   Warning   Unhealthy   Pod/crashy-pod   Readiness probe failed:
14s                 Warning   BackOff     Pod/crashy-pod   Back-off restarting failed container crasher in pod crashy-pod_logging-lab(0d9bcba9-fd60-428a-8691-4757abe5e97c)
{"lastProbeTime":null,"lastTransitionTime":"2027-01-02T07:54:41Z","observedGeneration":1,"status":"True","type":"PodReadyToStartContainers"}
```

A wrong result omits the `Warning` `BackOff` row for container `crasher` or shows `PodReadyToStartContainers` as `"status":"False"` or missing.

### Task 4: Verify the Metrics API and Compare Per-Container Usage

**Goal:** Confirm that the `metrics.k8s.io` `APIService` is `Available=True`, check node metrics, compare `log-generator`'s per-container usage (`--containers`) with its declared requests and limits, and filter Pod metrics to `kubedojo-cka57-control-plane` with `--field-selector`.

<details>
<summary>Hint</summary>

Metrics Server scrapes kubelets every 15 seconds; if `kubectl top` prints `metrics not available yet`, wait 15 seconds and run the command again.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl get apiservices | grep metrics
kubectl top nodes
kubectl -n logging-lab get pod log-generator -o jsonpath='{range .spec.containers[*]}{.name}{"\treq="}{.resources.requests}{"\tlim="}{.resources.limits}{"\n"}{end}'
kubectl top pod -n logging-lab log-generator --containers
kubectl top pods -A --field-selector "spec.nodeName=kubedojo-cka57-control-plane" --sort-by=memory
```

</details>

**Check:** Show `v1beta1.metrics.k8s.io` availability, per-container metrics for `log-generator`, and node-filtered Pod metrics:

```bash
kubectl get apiservice v1beta1.metrics.k8s.io -o custom-columns='SERVICE:.metadata.name,AVAILABLE:.status.conditions[?(@.type=="Available")].status'
kubectl top pod -n logging-lab log-generator --containers
kubectl top pods -A --field-selector "spec.nodeName=kubedojo-cka57-control-plane" --sort-by=memory
```

Expected output (CPU and memory values will differ):

```text
SERVICE                  AVAILABLE
v1beta1.metrics.k8s.io   True
POD             NAME     CPU(cores)   MEMORY(bytes)
log-generator   logger   12m          0Mi
NAMESPACE     NAME                                             CPU(cores)   MEMORY(bytes)
kube-system   kube-apiserver-kubedojo-cka57-control-plane      67m          208Mi
logging-lab   log-generator                                    12m          0Mi
```

A wrong result shows `AVAILABLE` other than `True`, omits container `logger`, fails on `--field-selector`, or omits `log-generator` from the node-filtered list.

### Task 5: Bridge File-Based Logs with a Native Sidecar

**Goal:** Create a Pod named `file-logger` (label `app=log-demo`, image `busybox:1.36`) in `logging-lab` whose `main-app` container writes only to `/var/log/app/app.log` on a shared `emptyDir` volume, paired with a native sidecar (`spec.initContainers`, name `log-tailer`, `restartPolicy: Always`) that tails `/var/log/app/app.log` to `stdout`. Read the bridged stream from `-c log-tailer`, inspect all containers with `--all-containers=true --prefix`, and confirm that passing an invalid `-c nonexistent` lists both valid container names.

<details>
<summary>Hint</summary>

Put `log-tailer` under `spec.initContainers` with `restartPolicy: Always`. Plain `kubectl -n logging-lab logs file-logger` defaults to `main-app` and prints nothing because `main-app` writes only to a file.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: file-logger
  namespace: logging-lab
  labels:
    app: log-demo
spec:
  initContainers:
  - name: log-tailer
    image: busybox:1.36
    restartPolicy: Always
    command: ["sh", "-c", "touch /var/log/app/app.log && exec tail -n+1 -F /var/log/app/app.log"]
    volumeMounts: [{ name: shared-logs, mountPath: /var/log/app }]
  containers:
  - name: main-app
    image: busybox:1.36
    readinessProbe:
      exec: { command: ["grep", "-q", "file log 0", "/var/log/app/app.log"] }
      periodSeconds: 1
    command: ["sh", "-c", "i=0; while true; do echo \"$(date -u '+%Y-%m-%d %H:%M:%S') file log $i\" >> /var/log/app/app.log; i=$((i+1)); sleep 2; done"]
    volumeMounts: [{ name: shared-logs, mountPath: /var/log/app }]
  volumes:
  - name: shared-logs
    emptyDir: {}
EOF
kubectl -n logging-lab wait --for=condition=Ready pod/file-logger --timeout=120s
kubectl -n logging-lab logs file-logger -c log-tailer --tail=5
kubectl -n logging-lab logs file-logger --all-containers=true --prefix --tail=5
```

Confirm Kubernetes 1.36+ invalid `-c` reporting (expected to fail while listing `main-app` and `log-tailer`): <!-- exam-version-literal: historical 1.36 -->

```bash
kubectl -n logging-lab logs file-logger -c nonexistent
```

</details>

**Check:** Show `file-logger`'s native sidecar fields, confirm `main-app` has `0` stdout lines, and read the bridged `file log` stream from `-c log-tailer` (wait 2 seconds and retry if `log-tailer` has not printed yet):

```bash
kubectl -n logging-lab get pod file-logger -o custom-columns='NAME:.metadata.name,APP:.metadata.labels.app,READY:.status.conditions[?(@.type=="Ready")].status,MAIN:.spec.containers[*].name,SIDECAR:.spec.initContainers[*].name,POLICY:.spec.initContainers[*].restartPolicy'
kubectl -n logging-lab logs file-logger -c main-app | wc -l
kubectl -n logging-lab logs file-logger -c log-tailer --tail=2
```

Expected output (timestamps and counters will differ):

```text
NAME          APP        READY   MAIN       SIDECAR      POLICY
file-logger   log-demo   True    main-app   log-tailer   Always
0
2027-01-02 07:55:02 file log 0
```

A wrong result shows `APP` not `log-demo`, `SIDECAR` or `POLICY` as `<none>` (regular container instead of a native sidecar), `main-app` line count greater than `0`, or no `file log` lines from `log-tailer`.

### Challenge: Node Log Queries and Multi-Pod Log Correlation

**Goal:** Query `kubelet` and `containerd` journal logs on `kubedojo-cka57-control-plane` through `NodeLogQuery`, confirm kubelet rejects filter options on a relative file query (`?query=./containers&tailLines=5`) with HTTP `406 NotAcceptable`, and pull the latest 2 lines from every container across all `app=log-demo` Pods in one prefixed command.

<details>
<summary>Hint</summary>

Query `/api/v1/nodes/kubedojo-cka57-control-plane/proxy/logs/?query=...` for `kubelet`, `containerd`, and `./containers&tailLines=5`. For multi-Pod correlation, combine `-l app=log-demo --all-containers=true --tail=2 --prefix --ignore-errors=true`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl get --raw "/api/v1/nodes/kubedojo-cka57-control-plane/proxy/logs/?query=kubelet&tailLines=20"
kubectl get --raw "/api/v1/nodes/kubedojo-cka57-control-plane/proxy/logs/?query=kubelet&pattern=kubelet&tailLines=10"
kubectl get --raw "/api/v1/nodes/kubedojo-cka57-control-plane/proxy/logs/?query=containerd&tailLines=10"
kubectl -n logging-lab logs -l app=log-demo --all-containers=true --tail=2 --prefix --ignore-errors=true
```

Verify kubelet rejects filter options on a file query (expected to exit non-zero with HTTP `406 NotAcceptable`):

```bash
kubectl get --raw "/api/v1/nodes/kubedojo-cka57-control-plane/proxy/logs/?query=./containers&tailLines=5"
```

</details>

**Check:** Show recent `kubelet` journal lines, prefixed logs across all three `app=log-demo` Pods, and HTTP `406 NotAcceptable` on a filtered file query:

```bash
kubectl get --raw "/api/v1/nodes/kubedojo-cka57-control-plane/proxy/logs/?query=kubelet&tailLines=3"
kubectl -n logging-lab logs -l app=log-demo --all-containers=true --tail=2 --prefix --ignore-errors=true
kubectl get --raw "/api/v1/nodes/kubedojo-cka57-control-plane/proxy/logs/?query=./containers&tailLines=5"
```

Expected output (timestamps, PIDs, and line counts will differ; the final command exits non-zero):

```text
Jan 02 07:55:04.832008 kubedojo-cka57-control-plane kubelet[742]: I0102 07:55:04.831472     742 server.go:177] "Pod update broadcasted" ...
[pod/crashy-pod/crasher] Attempt 3: configuration loaded, running normally
[pod/file-logger/log-tailer] 2027-01-02 07:55:02 file log 0
[pod/log-generator/logger] 2027-01-02 07:55:05 INFO: Log message 13
Error from server (NotAcceptable): query: Invalid value: ["./containers"]: cannot specify file with options
```

A wrong result prints an HTML `<pre>` directory listing or `try without specifying options` instead of `kubelet[...]` journal entries, misses any of the three `app=log-demo` Pods, or fails to return `NotAcceptable` with `cannot specify file with options`.

### Cleanup

```bash
kind delete cluster --name kubedojo-cka57
rm -f "$HOME/kubedojo-cka57.yaml"
```

Cleanup deletes the `kubedojo-cka57` cluster and its kubeconfig file; close this terminal when finished.

## Learner Check

> A Deployment rollout has two Pods showing `STATUS: CrashLoopBackOff` and one older Pod still `Running`. `kubectl top pods -n NAMESPACE` shows high memory on one surviving Pod, while `kubectl logs deployment/DEPLOY_NAME` prints only a single Pod's startup banner.

Which three commands give you the exact failure evidence across the rollout without mixing current and previous streams, and why can `kubectl top` alone not confirm `OOMKilled`?

## Sources

Kubernetes behavior was verified against the Kubernetes 1.37 documentation (`v1-37.docs.kubernetes.io`), the Kubernetes `v1.37.0` source tree, the Kubernetes 1.36 and 1.37 changelogs, Metrics Server `v0.9.2`, and kind `v0.33.0`. <!-- exam-version-literal: historical 1.36 1.37 --> <!-- exam-version-literal: example 1.37 -->

- [Logging Architecture](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/) — `stdout`/`stderr` capture, `/var/log/pods/`, log rotation (`containerLogMaxSize`, `containerLogMaxFiles`), and streaming sidecar tradeoffs.
- [Sidecar Containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/) — native sidecars (`initContainers` with `restartPolicy: Always`, Stable since Kubernetes 1.33). <!-- exam-version-literal: historical 1.33 -->
- [System Logs (`NodeLogQuery`)](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/system-logs/) — `NodeLogQuery` GA, `nodes/proxy` security boundary, and Linux `journald`/file query syntax.
- [Feature Gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/) — `NodeLogQuery` (Stable 1.36), `PodReadyToStartContainersCondition` (Stable 1.37), `SidecarContainers` (Stable 1.33). <!-- exam-version-literal: historical 1.33 1.36 1.37 -->
- [kubectl logs](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/) and `v1.37.0` source ([`logs.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/logs/logs.go), [`podcmd.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/util/podcmd/podcmd.go), [`kubelet_pods.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go), [`logsforobject.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/logsforobject.go)) — default container selection, invalid `-c` listing, `-l` `--tail=10` default, `--max-log-requests=5`, `--ignore-errors`, `-f` waiting, and `validateContainerLogStatus`.
- [kubectl events](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_events/), [Event API (`v1`)](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/cluster-resources/event-v1/), [kube-apiserver](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/) (`--event-ttl=1h0m0s`), and [`events.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/events/events.go) — chronological event sorting across `series.lastObservedTime`, `lastTimestamp`, and `eventTime`.
- [Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/), [Init Containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/init-containers/), [`describe.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/describe/describe.go), [`status/generate.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/status/generate.go), [`printers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go), [`oom_watcher_linux.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/oom/oom_watcher_linux.go), and [`kuberuntime_container.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container.go) — Pod phase vs. `STATUS`, `PodReadyToStartContainers` condition messages, `SystemOOM` vs. `OOMKilled`, `/var/log/containers/` symlinks, and `Killing` event behavior.
- [Resource Metrics Pipeline](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/), [Resource Management for Pods and Containers](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/), [kubectl top pod](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_top/kubectl_top_pod/), [cAdvisor Prometheus metrics](https://github.com/google/cadvisor/blob/master/docs/storage/prometheus.md), [`top.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/top/top.go), [`top_pod.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/top/top_pod.go), [`metrics_printer.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/metricsutil/metrics_printer.go), and [`eviction/helpers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go) — `metrics.k8s.io` discovery, working set vs. `OOMKilled`, CFS throttling metrics, `--field-selector` RBAC, per-container summation, and `rankMemoryPressure`.
- [Kubelet Configuration (`v1beta1`)](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/), [`defaults.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go), [`kubelet.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go), [`server.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/server/server.go), [`auth.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/server/auth.go), [`proxy.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/node/rest/proxy.go), [`kubelet_server_journal.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_server_journal.go), and [`kubelet_server_journal_linux.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_server_journal_linux.go) — kubelet defaults, `/logs/` `GET`-only HTTP `405`, `nodes/proxy` vs. `nodes/log` `403`, HTTP `406`, 30s deadline, and Linux `journalctl` behavior.
- [Updating a Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#updating-a-deployment), [Updating Configuration via a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tutorials/configuration/updating-configuration-via-a-configmap/#rollout-configmap-env), [ConfigMap Restrictions](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#restrictions), [Debugging Kubernetes Nodes with `crictl`](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/crictl/), and [High Availability Topologies](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/tools/kubeadm/ha-topology/).
- [Metrics Server v0.9.2](https://github.com/kubernetes-sigs/metrics-server/releases/tag/v0.9.2), [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), [Cgroups v1 deprecation](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/cgroups/#deprecation-of-cgroup-v1), and [Version Skew Policy](https://kubernetes.io/releases/version-skew-policy/#kubectl).
- [Kubernetes v1.36 Release Blog](https://kubernetes.io/blog/2026/04/22/kubernetes-v1-36-release/), [Kubernetes v1.37 Release Blog](https://kubernetes.io/blog/2026/08/26/kubernetes-v1-37-release/), [CHANGELOG-1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md), and [CHANGELOG-1.37](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md). <!-- exam-version-literal: example 1.36 1.37 -->

## Next Module

Continue to [Part 6: Mock Exams](/k8s/cka/part6-mock-exams/) to test these troubleshooting moves under exam-style time pressure.
