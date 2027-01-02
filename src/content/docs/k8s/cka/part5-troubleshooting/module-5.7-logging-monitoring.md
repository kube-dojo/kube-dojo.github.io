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

When a workload breaks in Kubernetes, the first question is not "where are the logs?" The useful question is "which layer can answer what failed right now?" A container that never started has no application logs, while a container that keeps crashing may hide its error inside the previous terminated instance.

Kubernetes splits observability across four layers because each component sees a different boundary:

- **Container logs** come from a container's standard output (`stdout`, normal messages) and standard error (`stderr`, error messages), which the **container runtime** (the node software that runs containers, such as containerd or CRI-O) writes to node files and the **kubelet** (the node agent) manages and serves through the Kubernetes API ([How nodes handle container logs](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/#how-nodes-handle-container-logs)).
- **Kubernetes Events** are short-lived API objects created by control-plane components and the kubelet to record lifecycle steps such as scheduling, image pulls, volume mounts, and probe failures ([Event API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/cluster-resources/event-v1/)).
- **Resource metrics** are recent sampled CPU and memory usage measurements exposed through the `metrics.k8s.io` API ([Resource Metrics Pipeline](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/#metrics-api)).
- **Node and control-plane system logs** live in the operating system journal (`journald` on systemd Linux nodes) or `/var/log/` on each node, and stay available even when the Kubernetes API server is down ([System Logs](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/system-logs/#log-location)).

**Lesson advice.** Move across these layers one hypothesis at a time. Start with the layer closest to the symptom instead of streaming noisy logs first.

## Container Logs: Current, Previous, and Multi-Container Evidence

Kubernetes expects containerized applications to write log messages to `stdout` and `stderr` rather than to private files inside the container filesystem ([Logging Architecture](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/)). The container runtime handles and redirects both streams ([How nodes handle container logs](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/#how-nodes-handle-container-logs)); by default, the **kubelet** directs the runtime to write log files under `/var/log/pods/` (configurable via `podLogsDir`, [Log location](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/#log-location-node)), creates legacy symlinks under `/var/log/containers/` for node log agents when the target log file exists ([`kuberuntime_container.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container.go#L300-L310)), and serves those logs when you run `kubectl logs`. If legacy symlinks are missing on a node, check the configured `podLogsDir` or inspect CRI logs directly with `crictl`. <!-- exam-version-literal: example 1.37 -->

```
┌────────────────────────────────────────────────────────────────────┐
│                     CONTAINER LOGGING FLOW                         │
│                                                                    │
│   Application process inside a container                           │
│     ├── stdout ──┐                                                 │
│     └── stderr ──┼──▶ Container runtime (containerd / CRI-O)       │
│                  │      writes log files under /var/log/pods/      │
│                  ▼      (kubelet adds /var/log/containers/ links)  │
│   Node filesystem                                                  │
│     Actual files: /var/log/pods/<ns>_<pod>_<uid>/<container>/      │
│     Symlinks:     /var/log/containers/<pod>_<ns>_<container>-...   │
│                  │                                                 │
│                  ▼                                                 │
│   kubelet API ◀── API server ◀── kubectl logs                      │
└────────────────────────────────────────────────────────────────────┘
```

Because each log file belongs to one container instance—not to a whole Pod or Deployment—your first `kubectl logs` command must target the right container and the right instance ([kubectl logs](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/)).

```bash
# Syntax examples — replace NAMESPACE, POD_NAME, and CONTAINER_NAME
# View logs from a single-container Pod
kubectl logs -n NAMESPACE POD_NAME

# View logs from one named container in a multi-container Pod
kubectl logs -n NAMESPACE POD_NAME -c CONTAINER_NAME

# Follow new log lines as they arrive (press Ctrl+C to stop)
kubectl logs -n NAMESPACE POD_NAME -f

# Show only the last 50 lines
kubectl logs -n NAMESPACE POD_NAME --tail=50

# Show logs newer than a relative duration (for example, 30m or 1h)
kubectl logs -n NAMESPACE POD_NAME --since=30m

# Show logs after an RFC3339 timestamp
kubectl logs -n NAMESPACE POD_NAME --since-time="2026-08-30T10:00:00Z"

# Prepend an RFC3339 timestamp to every line
kubectl logs -n NAMESPACE POD_NAME --tail=50 --timestamps
```

**Pause and predict:** A Pod has two containers. You run `kubectl logs POD_NAME` without `-c`. Which container's logs do you get, and what evidence stays hidden?

<details>
<summary>Reveal the container boundary</summary>

Logs belong to individual containers, not to the Pod as one merged stream. If the Pod carries the `kubectl.kubernetes.io/default-container` annotation naming a valid container, `kubectl` reads that container silently; otherwise it picks the first container in `.spec.containers` and prints a `Defaulted container "..." out of: ...` notice ([`podcmd.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/util/podcmd/podcmd.go#L64-L85)). Every other container's logs remain unread until you pass `-c CONTAINER_NAME` or `--all-containers=true`. <!-- exam-version-literal: example 1.37 -->

</details>

Starting in Kubernetes 1.36, `kubectl logs -f` waits for containers in `ContainerCreating` or `PodInitializing` to start (up to `--pod-running-timeout`, default `20s`) instead of failing immediately, and passing an invalid name to `-c` prints the list of valid container names for that Pod ([Kubernetes v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md), [`logs.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/logs/logs.go#L446-L464), [`podcmd.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/util/podcmd/podcmd.go#L71-L76)). <!-- exam-version-literal: historical 1.36 --> <!-- exam-version-literal: example 1.37 -->

### Multi-Container Pods and Init Containers

A Pod often includes more than one container: an application container, a helper **sidecar** (a secondary container that supports the main container, such as a proxy or log tailer), or an **init container** (a container that runs before regular application containers start). Inspect the container names first so you read the component that actually owns the symptom.

```bash
# List regular containers and init containers in a Pod
kubectl get pod -n NAMESPACE POD_NAME -o jsonpath='containers={.spec.containers[*].name} init={.spec.initContainers[*].name}{"\n"}'

# Read logs from one specific regular or init container
kubectl logs -n NAMESPACE POD_NAME -c CONTAINER_NAME
kubectl logs -n NAMESPACE POD_NAME -c INIT_CONTAINER

# Read logs from every container in the Pod, labeling each line with [pod/NAME/CONTAINER]
kubectl logs -n NAMESPACE POD_NAME --all-containers=true --prefix
```

### Previous Container Logs and CrashLoopBackOff

When a container crashes and kubelet restarts it repeatedly, the Pod enters `CrashLoopBackOff` (kubelet waits with an increasing backoff delay before starting the next attempt). Use `--previous` (`-p`) to target the last terminated container instance explicitly ([kubectl logs options](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/#options)).

```bash
# Read logs from the last terminated instance of the container
kubectl logs -n NAMESPACE POD_NAME --previous

# Target a specific container's previous instance
kubectl logs -n NAMESPACE POD_NAME -c CONTAINER_NAME --previous
```

Understanding how kubelet resolves log requests avoids a common surprise ([`validateContainerLogStatus`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L1547-L1595)): <!-- exam-version-literal: example 1.37 -->

- When the container is currently `Running` right after a restart, plain `kubectl logs` reads the new running instance (which may show only a startup banner), while `--previous` reads the instance that just crashed.
- When the container is currently `Waiting` in `CrashLoopBackOff` backoff (no running instance exists), plain `kubectl logs` falls back to returning that same last terminated instance—so plain logs and `--previous` can print identical lines during the backoff pause.
- If the container has never terminated yet, `--previous` fails with `previous terminated container ... not found`.
- Because kubelet retains only one exited container per container name by default (`--maximum-dead-containers-per-container=1`, [`options.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubelet/app/options/options.go#L143)), a container crashing rapidly in `CrashLoopBackOff` can briefly report `unable to retrieve container logs` if kubelet deletes an older exited instance just before status sync updates `LastTerminationState`. <!-- exam-version-literal: example 1.37 -->

The kubelet also rotates container log files on each node using `KubeletConfiguration` defaults of `containerLogMaxSize: "10Mi"` and `containerLogMaxFiles: 5` ([Log rotation](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/#log-rotation), [Kubelet Configuration v1beta1](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/#kubelet-config-k8s-io-v1beta1-KubeletConfiguration)). `kubectl logs` only returns the latest log file of the selected container instance—so `--previous` returns the previous instance's latest log file, not older rotated segments.

### Multi-Pod and Controller Log Selection

You can target a Deployment or select multiple Pods by label, but four `kubectl logs` defaults change what you see ([`logs.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/logs/logs.go#L162-L210), [lines 384–444](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/logs/logs.go#L384-L444)): <!-- exam-version-literal: example 1.37 -->

- **Deployments default to one Pod:** `kubectl logs deployment/DEPLOY_NAME` streams logs from one matching Pod; pass `--all-pods=true` to query every Pod matching the Deployment's label selector (which turns on `--prefix`, selects by label rather than owner references, and still reads only each Pod's default container unless you also pass `-c` or `--all-containers=true`—so verify Pod ownership or name Pods explicitly during rollout diagnosis, [`logsforobject.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/logsforobject.go#L64-L95)). <!-- exam-version-literal: example 1.37 -->
- **Label selectors default to `--tail=10`:** Unlike single-Pod `kubectl logs` (which defaults to `--tail=-1`, all lines), `kubectl logs -l app=APP_LABEL` shows only the last 10 lines per container stream unless you pass `--tail=-1` or a larger number.
- **Follow concurrency defaults to 5 streams:** With `-f` and more than one stream, `kubectl` fails before streaming if more than 5 streams match unless you raise `--max-log-requests`.
- **Unstarted Pods stop non-following queries:** Without `--ignore-errors=true`, a non-following multi-Pod query stops at the first container that cannot return logs (for example, a `Pending` Pod) before printing logs from later running Pods.

```bash
# Logs from all Pods in a Deployment (every line prefixed with [pod/NAME/CONTAINER])
kubectl logs -n NAMESPACE deployment/DEPLOY_NAME --all-pods=true

# Logs from all Pods matching a label without the default 10-line cap
kubectl logs -n NAMESPACE -l app=APP_LABEL --tail=-1 --prefix

# Keep printing running Pods even if one matching Pod is still Pending
kubectl logs -n NAMESPACE -l app=APP_LABEL --tail=-1 --prefix --ignore-errors=true

# Follow more than 5 matching streams concurrently
kubectl logs -n NAMESPACE -l app=APP_LABEL -f --max-log-requests=10 --prefix
```

### Sidecar Logging for File-Based Applications

Some legacy applications write only to a file such as `/var/log/app.log` instead of `stdout`. Because Kubernetes does not collect arbitrary files inside a container filesystem, `kubectl logs` returns nothing for that container.

When you cannot reconfigure the application to write to `/dev/stdout`, add a **streaming sidecar container** that shares an `emptyDir` volume (a temporary directory shared by containers in the same Pod for the Pod's lifetime) and streams the log file to its own `stdout` ([Streaming sidecar container](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/#streaming-sidecar-container)).

On Kubernetes {{exam-version cka}}, prefer a **native sidecar container**—an entry under `spec.initContainers` with `restartPolicy: Always`, which has been Stable since Kubernetes 1.33 ([Sidecar Containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/#sidecar-containers-and-pod-lifecycle)). A native sidecar starts before main containers begin and terminates after main containers stop, which improves capture of startup and shutdown logs (though lifecycle ordering alone does not guarantee `tail` has started reading or drained every late write before termination grace expires), and it works cleanly in batch Jobs without blocking Job completion. <!-- exam-version-literal: historical 1.33 -->

```yaml
# Preview manifest — replace LEGACY_APP (valid DNS subdomain), NAMESPACE (existing), and APP_IMAGE before applying.
# The sidecar shell command runs only inside the container's shared emptyDir volume, not on your host.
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

You then read the bridged stream with `kubectl logs -n NAMESPACE LEGACY_APP -c log-tailer`. In production, mount a dedicated app log subdirectory (such as `/var/log/app`, never overlaying the image's entire `/var/log`), align permissions with the application container's UID/group so a root sidecar does not create an unwritable file for a non-root app, and rotate or cap the file inside `emptyDir` because kubelet rotates only the sidecar's captured `stdout` stream—not the original file. Writing to a file and streaming it to `stdout` also roughly doubles node disk usage for those logs, so prefer direct `/dev/stdout` when you can reconfigure the app ([Streaming sidecar container](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/#streaming-sidecar-container)).

## Kubernetes Events, Pod Phases, and Sandbox Conditions

**Events** are Kubernetes API objects emitted by the scheduler, kubelet, controllers, and API server to report state transitions and failures. Events answer what Kubernetes observed from outside the container, which makes them the first place to look when a Pod is `Pending`, stuck in `ContainerCreating`, failing probes, or restarting before application code runs.

```
┌────────────────────────────────────────────────────────────────────┐
│                       KUBERNETES EVENTS                            │
│                                                                    │
│   Generated by: scheduler, kubelet, controllers, API server        │
│   Types:        Normal (routine progress), Warning (needs review)  │
│   Retention:    1 hour by default (--event-ttl=1h0m0s)             │
└────────────────────────────────────────────────────────────────────┘
```

The API server removes old Events after `--event-ttl`, which defaults to `1h0m0s` ([kube-apiserver options](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/#options)). Events are therefore a live diagnostic feed, not a durable incident archive.

### Use `kubectl events` for Reliable Time Ordering

Prefer `kubectl events` over `kubectl get events --sort-by='.lastTimestamp'` ([kubectl events](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_events/)). Modern Kubernetes components such as `kube-scheduler` emit `events.k8s.io/v1` Events that record `eventTime` (and `series.lastObservedTime` for repeated occurrences) while leaving the legacy `.lastTimestamp` field empty ([`events.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/events/events.go#L350-L374)). Sorting `kubectl get events` by `.lastTimestamp` puts Events with an empty `.lastTimestamp` first—so piping to `tail` can hide the newest `FailedScheduling` warning! `kubectl events` sorts properly across `eventTime`, `series.lastObservedTime`, and `lastTimestamp`. <!-- exam-version-literal: example 1.37 -->

```bash
# Chronologically sorted events in one namespace
kubectl events -n NAMESPACE

# Chronologically sorted events across all namespaces
kubectl events -A

# Only Warning events in a namespace
kubectl events -n NAMESPACE --types=Warning

# Events for one specific object
kubectl events -n NAMESPACE --for pod/POD_NAME

# Watch new events for one Pod as they happen
kubectl events -n NAMESPACE --for pod/POD_NAME -w
```

**Pause and predict:** A Pod was created three days ago and has been restarting every few minutes since. Which Events can you still see today, and which ones are likely gone?

<details>
<summary>Reveal the retention boundary</summary>

Recent recurring `BackOff` or `Unhealthy` Events can still be visible because kubelet keeps emitting them within the 1-hour `--event-ttl` window. The original `Scheduled` and initial `Pulled` Events from three days ago have already expired. Always check the `LAST SEEN` / age column so you do not mistake a recurring symptom for the initial trigger.

</details>

### Common Event Reasons vs. Container Termination State

Not every failure produces a Pod Event. In particular, an ordinary container memory kill sets `Reason: OOMKilled` (and exit code `137`) in the container's `State` / `Last State` inside `kubectl describe pod`—there is no standard Pod `OOMKilling` Event for every container OOM kill. On Linux nodes, kubelet's OOM watcher emits a `SystemOOM` Warning Event on the **Node** object only for a system-level OOM outside a Pod container ([`oom_watcher_linux.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/oom/oom_watcher_linux.go#L67-L94)). Likewise, kubelet emits a `Killing` Event when kubelet actively stops a container (such as during Pod deletion or after a failed liveness probe), not when an application exits on its own with a non-zero exit code ([`kuberuntime_container.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container.go#L882-L892)). <!-- exam-version-literal: example 1.37 -->

| Signal | Where You See It | Type / Field | What It Means |
|--------|------------------|--------------|---------------|
| `Scheduled` | Pod Events | Normal | Scheduler assigned the Pod to a node |
| `Pulled` / `Created` / `Started` | Pod Events | Normal | Kubelet ensured the image is available (`Pulled` is emitted both for downloads and local cache hits—read the Event message to tell them apart), created, and started a container |
| `Killing` | Pod Events | Normal | Kubelet actively stopped a container (termination or liveness failure) |
| `FailedScheduling` | Pod Events | Warning | No node satisfied CPU/memory requests, taints, affinity, or topology rules |
| `FailedMount` | Pod Events | Warning | Kubelet could not attach or mount a volume |
| `Unhealthy` | Pod Events | Warning | A startup, readiness, or liveness probe failed |
| `BackOff` | Pod Events | Warning | Container crashed repeatedly; kubelet is waiting before restarting it |
| `FailedCreate` | Controller Events | Warning | ReplicaSet or Job controller could not create a Pod (for example, ResourceQuota) |
| `Evicted` | Pod Events / Status | Warning | Kubelet evicted the Pod under node resource pressure |
| `SystemOOM` | Node Events | Warning | Linux OOM killer triggered a system-level OOM on the node |
| `OOMKilled` | `describe pod` (`State` / `Last State`) | Terminated reason (`Exit Code: 137`) | Kernel OOM killer terminated the container (container limit, Pod-level limit, or node-wide OOM; corroborate with Pod/node limits and events) |

### Pod Phase vs. Table `STATUS` vs. `PodReadyToStartContainers`

Do not confuse a Pod's **phase** (`.status.phase`) with the `STATUS` column printed by `kubectl get pods` ([Pod phase](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase)):

- `.status.phase` has only five values: `Pending`, `Running`, `Succeeded`, `Failed`, or `Unknown`.
- The `STATUS` column in `kubectl get pods` is a display summary that surfaces container waiting or termination reasons such as `CrashLoopBackOff`, `ImagePullBackOff`, or `CreateContainerConfigError`. A crashing Pod can show `STATUS: CrashLoopBackOff` while `.status.phase` is still `Running`, so `kubectl get pods --field-selector status.phase=CrashLoopBackOff` returns no matches ([`printers.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go#L967-L1108)). <!-- exam-version-literal: example 1.37 -->

When a Pod is stuck in `ContainerCreating`, check the **`PodReadyToStartContainers`** condition, which graduated to **Stable (GA)** in Kubernetes 1.37 ([PodReadyToStartContainers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-ready-to-start-containers), [Feature Gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/)). When `PodReadyToStartContainers` is `False`, kubelet sets `Reason: PodSandboxNotReady` and writes a sandbox state clue (such as no ready sandbox or missing sandbox IP) into `.status.conditions[].message` ([`status/generate.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/status/generate.go#L271-L291), [`kuberuntime/util/util.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/util/util.go#L31-L55)); check `FailedCreatePodSandBox` Events and kubelet/runtime logs for the underlying CRI or CNI error. <!-- exam-version-literal: historical 1.37 --> <!-- exam-version-literal: example 1.37 -->

**Important `kubectl describe pod` limitation:** `kubectl describe pod` prints only `Type` and `Status` in its `Conditions:` table and omits each condition's `Reason` and `Message` ([`describe.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/describe/describe.go#L859-L866)). To read the sandbox diagnostic message, query `.status.conditions` with JSONPath or `-o yaml`: <!-- exam-version-literal: example 1.37 -->

```bash
# Inspect state, container State/Last State, conditions (Type/Status), and Events together
kubectl describe pod -n NAMESPACE POD_NAME

# Read the full PodReadyToStartContainers condition, including Reason and Message
kubectl get pod -n NAMESPACE POD_NAME -o jsonpath='{.status.conditions[?(@.type=="PodReadyToStartContainers")]}{"\n"}'
```

## Resource Metrics: `kubectl top`, Metrics API, and Pressure Signals

`kubectl top` shows recent CPU and memory usage for nodes and Pods by querying the Kubernetes **`metrics.k8s.io`** API ([Resource Metrics Pipeline](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/#metrics-api)). In Kubernetes 1.37, the `metrics.k8s.io` API graduated from `v1beta1` to **Stable (`v1`)** with no schema changes (`NodeMetrics` and `PodMetrics`, [Kubernetes v1.37 release blog](https://kubernetes.io/blog/2026/08/26/kubernetes-v1-37-release/#the-metrics-k8s-io-api)). <!-- exam-version-literal: historical 1.37 --> <!-- exam-version-literal: example 1.37 -->

A Kubernetes 1.37 `kubectl top` client discovers the `metrics.k8s.io` group from the API server and supports both `v1` and `v1beta1` ([`top.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/top/top.go#L37-L41), [lines 90–102](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/top/top.go#L90-L102)). **Metrics Server** is the reference implementation that scrapes each kubelet's `/metrics/resource` endpoint and serves the Metrics API (for example, [Metrics Server v0.9.2](https://github.com/kubernetes-sigs/metrics-server/releases/tag/v0.9.2) registers `v1beta1.metrics.k8s.io`), though any compliant extension API server—such as Prometheus Adapter—can serve `metrics.k8s.io` ([Resource Metrics Pipeline](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/#metrics-server)). <!-- exam-version-literal: example 1.37 -->

```
┌────────────────────────────────────────────────────────────────────┐
│                    RESOURCE METRICS PIPELINE                       │
│                                                                    │
│   Node (kubelet + cAdvisor)                                        │
│     exposes /metrics/resource                                      │
│                  │                                                 │
│                  ▼                                                 │
│   Metrics API provider (Metrics Server or another adapter)         │
│     collects and aggregates node & container CPU/memory            │
│                  │                                                 │
│                  ▼                                                 │
│   API server (APIService: v1.metrics.k8s.io / v1beta1.metrics...)  │
│                  │                                                 │
│                  ▼                                                 │
│   kubectl top / HorizontalPodAutoscaler / VerticalPodAutoscaler    │
└────────────────────────────────────────────────────────────────────┘
```

### Diagnosing a Missing Metrics API

When `kubectl top` returns `error: Metrics API not available`, check the Metrics API registration and provider before modifying any application manifest:

```bash
# Check whether v1.metrics.k8s.io or v1beta1.metrics.k8s.io is registered and Available=True
kubectl get apiservices | grep metrics

# Check Metrics Server pods if Metrics Server is your provider
kubectl -n kube-system get pods -l k8s-app=metrics-server

# Query the registered Metrics API directly (use v1 or v1beta1 according to get apiservices)
kubectl get --raw "/apis/metrics.k8s.io/v1beta1/nodes/NODE_NAME"
kubectl get --raw "/apis/metrics.k8s.io/v1/nodes/NODE_NAME"
```

### Measuring Usage and Filtering by Node

Starting with a `kubectl` v1.37+ client, `kubectl top pod` honors `--field-selector` (such as `spec.nodeName=NODE_NAME`) by listing core `pods` in the requested scope and filtering the returned Pod metrics locally ([kubectl top pod](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_top/kubectl_top_pod/), [`top_pod.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/top/top_pod.go#L322-L350)). Because that local filter calls the core Pod API, you need RBAC `list` permission on core `pods` in the selected scope (cluster-wide when using `-A`) in addition to reading `metrics.k8s.io`. <!-- exam-version-literal: historical 1.37 --> <!-- exam-version-literal: example 1.37 -->

```bash
# Node CPU and memory usage
kubectl top nodes

# Pod usage in one namespace, sorted by CPU or memory
kubectl top pods -n NAMESPACE --sort-by=cpu
kubectl top pods -n NAMESPACE --sort-by=memory

# Per-container usage inside a Pod (essential for multi-container Pods)
kubectl top pod -n NAMESPACE POD_NAME --containers

# Top memory-using Pods on one specific node (v1.37+ kubectl + cluster-wide pods list RBAC)
kubectl top pods -A --field-selector "spec.nodeName=NODE_NAME" --sort-by=memory
```

### Interpreting `kubectl top` Without Over-Claiming Enforcement

`kubectl top` reports two specific quantities ([Measuring resource usage](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/#measuring-resource-usage)):

- **CPU (`m`, millicores):** average CPU usage over a recent measurement window (`100m` = 0.1 core, `1000m` = 1 core).
- **Memory (`Mi`, mebibytes; `Gi`, gibibytes):** cAdvisor's sampled **working set** estimate (active memory not easily reclaimed; it is an estimate rather than the Linux cgroup v2 memory controller's live `memory.current` / `memory.max` enforcement accounting, so corroborate memory enforcement with cgroup stats and OOM termination status).

Do **not** treat a single `kubectl top` sample as proof of enforcement ([Resource Management for Pods and Containers](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#requests-and-limits)):

- **Usage above requests is not a bug by itself:** CPU and memory requests govern scheduling. A container can legitimately burst above its request when the node has spare capacity. Under **node memory pressure**, kubelet's eviction ranking compares *memory* usage above *memory* requests—CPU usage above CPU requests does not determine memory eviction order ([`rankMemoryPressure`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go#L819-L821)). <!-- exam-version-literal: example 1.37 -->
- **Memory near a limit does not prove `OOMKilled`:** OOM kills are reactive. A container still running near its limit has not been killed. Confirm an OOM kill in `kubectl describe pod` (`Last State: Terminated`, `Reason: OOMKilled`, `Exit Code: 137`).
- **CPU near a limit does not prove throttling:** A sampled average cannot separate steady usage from bursty CFS (Completely Fair Scheduler) throttling. Confirm throttling from container cgroup CPU stats or cAdvisor Prometheus metrics ([`container_cpu_cfs_throttled_periods_total`](https://github.com/google/cadvisor/blob/master/docs/storage/prometheus.md)).

### Compare Apples to Apples in Multi-Container Pods

`kubectl top pod POD_NAME` sums CPU and memory across every container reported in the Pod's `PodMetrics` ([`metrics_printer.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/metricsutil/metrics_printer.go#L188-L202)). Never compare that summed Pod total against only `.spec.containers[0].resources.requests`—in a two-container Pod where each container requests `100m` and uses `80m`, comparing `160m` against `100m` falsely makes the Pod look under-requested! Compare per-container usage with `--containers` against every container's declared requests and limits, or compare the Pod total against the effective Pod request (including Pod-level `spec.resources` when configured, [Pod-level resource specification](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#pod-level-resource-specification)): <!-- exam-version-literal: example 1.37 -->

```bash
# Syntax examples — compare each regular and init/sidecar container's declared requests/limits...
kubectl get pod -n NAMESPACE POD_NAME -o jsonpath='{range .spec.containers[*]}{.name}{"\treq="}{.resources.requests}{"\tlim="}{.resources.limits}{"\n"}{end}{range .spec.initContainers[*]}{.name}{" (init)\treq="}{.resources.requests}{"\tlim="}{.resources.limits}{"\n"}{end}'

# ...against each container's live usage
kubectl top pod -n NAMESPACE POD_NAME --containers
```

## Node-Level and Control-Plane Logs

**Lesson advice.** Start with Kubernetes APIs (`kubectl events`, `kubectl describe`, `kubectl logs`, `kubectl top`) before touching nodes. Move to node-level logs when the kubelet, container runtime, or API server itself is the suspected fault.

### Querying Node System Logs via the Kubelet API (`NodeLogQuery`)

The **Node Log Query** feature graduated to **Stable (GA)** in Kubernetes 1.36 with its `NodeLogQuery` feature gate locked to `true` ([System Logs: Log query](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/system-logs/#log-query), [Kubernetes v1.36 release blog](https://kubernetes.io/blog/2026/04/22/kubernetes-v1-36-release/#node-log-query)). It lets authorized administrators read node service logs (such as `kubelet` or `containerd`) and files under `/var/log/` through the API server proxy without SSH access. <!-- exam-version-literal: historical 1.36 --> <!-- exam-version-literal: example 1.36 -->

Even though the feature gate is locked on, **service log queries remain opt-in per node** in `KubeletConfiguration` (`kubelet.config.k8s.io/v1beta1`, [Kubelet Configuration](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/#kubelet-config-k8s-io-v1beta1-KubeletConfiguration), [`defaults.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go#L279-L280)): <!-- exam-version-literal: example 1.37 -->

- `enableSystemLogHandler` defaults to `true` and serves `/logs/` on the kubelet server (requires `enableDebuggingHandlers: true`, also default `true`).
- `enableSystemLogQuery` defaults to `false` and must be set to `true` alongside `enableSystemLogHandler: true` before kubelet parses `?query=...`. With the defaults (`enableSystemLogHandler: true`, `enableSystemLogQuery: false`), kubelet ignores `?query=` and serves `/var/log/` via Go's `http.FileServer`, commonly returning an HTTP `200` HTML directory listing of `/var/log/` ([`kubelet.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go#L1885-L1918)). <!-- exam-version-literal: example 1.37 -->

> **Security boundary and HTTP status codes:**
> - **Two separate HTTP `403` authorization checks:** First, the API server checks whether *your caller* has RBAC permission on `nodes/proxy` (`get`) ([`proxy.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/node/rest/proxy.go#L60-L78)). Second, the kubelet checks whether the *API server's kubelet client identity* is authorized for `get` on `nodes/log` ([`auth.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/server/auth.go#L119-L126), [`server.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/server/server.go#L418-L427)). Always read the `403` response body to see which check denied the request. Granting even `get` on `nodes/proxy` allows invoking powerful kubelet APIs (including executing commands in any container on that node), and starting in Kubernetes 1.37 the kubelet logs its effective configuration at startup—so restrict both `nodes/proxy` and `nodes/log` strictly to trusted administrators ([System Logs](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/system-logs/#log-query), [Kubernetes v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md)). <!-- exam-version-literal: historical 1.37 --> <!-- exam-version-literal: example 1.37 -->
> - **HTTP `405` distinctions:** In Kubernetes 1.37, read-only kubelet server routes—including `/logs/` in `InstallSystemLogHandler`—enforce `GET` only (`GETOnlyRestfulFilter`), while the inner `NodeLogQuery` `journalServer` handler allows `GET` and `POST` and rejects other HTTP methods with `405 Method Not Allowed` ([`server.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/server/server.go#L708-L766), [lines 1060–1081](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/server/server.go#L1060-L1081), [`kubelet_server_journal.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_server_journal.go#L65-L71), [Kubernetes v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md)). A `405` with body `logs endpoint is disabled.` means `enableSystemLogHandler: false`; a `405` with body `Debug endpoints are disabled.` means `enableDebuggingHandlers: false`. <!-- exam-version-literal: historical 1.37 --> <!-- exam-version-literal: example 1.37 -->
> - **HTTP `406` (`Not Acceptable`):** Returned when a request mixes a URL path with `?query=` or supplies filter options (`tailLines`, `pattern`, `sinceTime`, `untilTime`, `boot`) on an explicit file query (`?query=./...` or any path containing `/`) ([`kubelet_server_journal.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_server_journal.go#L224-L270)). <!-- exam-version-literal: example 1.37 -->

On Linux nodes, kubelet checks `journald` first (`journalctl --field _SYSTEMD_UNIT`) and falls back to heuristic files under `/var/log/` (`/var/log/SERVICE_NAME`, `/var/log/SERVICE_NAME.log`, or `/var/log/SERVICE_NAME/SERVICE_NAME.log`) when the unit is absent from `journald` or the probe fails ([`kubelet_server_journal_linux.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_server_journal_linux.go#L34-L78), [`kubelet_server_journal.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_server_journal.go#L360-L392)). Filter options work only on native service loggers (`journald` on Linux); if a service falls back to file-backed logs while filter options are present, kubelet prints `try without specifying options`. Also note kubelet's 30-second query deadline ([`kubelet_server_journal.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_server_journal.go#L275-L284)): when a `pattern=` scan finishes with zero matches, `journalctl` prints `-- No entries --`, whereas completely empty output can mean the deadline cut off the scan rather than proving zero matches. <!-- exam-version-literal: example 1.37 -->

```bash
# Unfiltered kubelet service logs (works for journald or /var/log/ file fallback)
kubectl get --raw "/api/v1/nodes/NODE_NAME/proxy/logs/?query=kubelet"

# Last 50 lines of containerd logs (requires containerd in journald on Linux)
kubectl get --raw "/api/v1/nodes/NODE_NAME/proxy/logs/?query=containerd&tailLines=50"

# Regex filter on kubelet logs (validated with Go regexp/syntax Perl; PCRE2 in journalctl)
kubectl get --raw "/api/v1/nodes/NODE_NAME/proxy/logs/?query=kubelet&pattern=error&tailLines=50"

# RFC3339 time window (Linux kubelet strips the offset before passing --since/--until to journalctl)
kubectl get --raw "/api/v1/nodes/NODE_NAME/proxy/logs/?query=kubelet&sinceTime=2026-08-30T10:00:00Z&untilTime=2026-08-30T10:30:00Z"

# Read an explicit relative file under /var/log/ (must contain "/" without a leading "/"; adding filter options returns HTTP 406)
kubectl get --raw "/api/v1/nodes/NODE_NAME/proxy/logs/?query=./LOG_FILE"
```

| Parameter | Purpose and Limits (`v1.37.0`) |
|-----------|--------------------------------|
| `query` | Service name (up to 4 services) or relative file path under `/var/log/` containing a slash such as `./LOG_FILE` or `containers/FILE.log` (`v1.37.0` validates files with Go `os.Root.Stat`, which rejects a leading `/`; cannot combine files with services or filter options) |
| `pattern` | Regex filter on native service-logger output (validated with Go `regexp/syntax` Perl before passing `--grep=` to `journalctl`) |
| `sinceTime` | Inclusive RFC3339 start time (native service logger only; on Linux, kubelet strips the timezone offset when formatting for `journalctl --since=`, so `journalctl` reads wall-clock time in the node's local timezone) |
| `untilTime` | Inclusive RFC3339 end time (native service logger only; same Linux offset-stripping behavior as `sinceTime`) |
| `tailLines` | Last N lines from a native service log (maximum `100000`; omit to fetch the full log; on Linux, kubelet passes `journalctl --pager-end`, which selects the current boot when `boot` is omitted—pass `boot=-1` for the previous boot) |
| `boot` | Messages from a specific Linux boot offset (`<= 0`, where `0` is the current boot and `-1` is the previous boot) |

### Direct Node Access and Control-Plane Logs

When `enableSystemLogQuery` is disabled, `nodes/proxy` is not granted, or the API server is unreachable, inspect logs directly on the node ([System Logs](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/system-logs/#log-location), [Debugging Kubernetes Nodes with crictl](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/crictl/#get-a-container-s-logs)).

```
┌────────────────────────────────────────────────────────────────────┐
│                    DIRECT NODE LOG LOCATIONS                       │
│                                                                    │
│   Container logs (actual):   /var/log/pods/<ns>_<pod>_<uid>/       │
│   Container logs (symlinks): /var/log/containers/<pod>_...log      │
│   kubelet / runtime journal: journalctl -u kubelet                 │
│                              (or -u containerd / -u crio)          │
│   CRI runtime CLI:           crictl ps -a ; crictl logs ID         │
└────────────────────────────────────────────────────────────────────┘
```

These read-only syntax commands run on the node itself after SSH (do not edit or delete files in `/var/log/` during diagnosis):

```bash
# Syntax examples on a Linux node — replace placeholders with exact verified names/IDs
# Connect to the affected node
ssh NODE_NAME

# List /var/log/containers/ to identify the exact Pod, namespace, container, and container ID, then tail that one symlink
ls /var/log/containers/
tail -n 50 /var/log/containers/POD_NAME_NAMESPACE_CONTAINER_NAME-CONTAINER_ID.log

# Inspect containers through CRI when the API server is down
crictl ps -a
crictl logs --tail=50 CONTAINER_ID

# Inspect systemd journals for kubelet and container runtime (containerd or CRI-O)
journalctl -u kubelet --since "10 minutes ago" --no-pager
journalctl -u containerd --since "10 minutes ago" --no-pager
journalctl -u crio --since "10 minutes ago" --no-pager
```

Control-plane logs depend on how the cluster was installed. In kubeadm clusters, `kube-apiserver`, `kube-scheduler`, and `kube-controller-manager` run as **static pods** (Pods managed directly by the kubelet from `/etc/kubernetes/manifests/`) in `kube-system`—and `etcd` runs there too in stacked-etcd topologies (in external-etcd topologies, inspect `etcd` logs on the external etcd hosts, [High Availability Topologies](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/tools/kubeadm/ha-topology/)). When the API server is healthy you can read static-pod logs via `kubectl logs`; when it is down, SSH to the control-plane node and use `/var/log/containers/` or `crictl logs`. On clusters that run control-plane components as systemd services, use `journalctl -u SERVICE_NAME`.

```bash
# Static-pod control plane (kubeadm, while API server is reachable)
kubectl -n kube-system logs kube-apiserver-NODE_NAME --tail=50
kubectl -n kube-system logs kube-scheduler-NODE_NAME --tail=50
kubectl -n kube-system logs kube-controller-manager-NODE_NAME --tail=50
kubectl -n kube-system logs etcd-NODE_NAME --tail=50

# Systemd-managed control plane (directly on the control-plane node)
journalctl -u kube-apiserver --no-pager -n 50
journalctl -u kube-scheduler --no-pager -n 50
journalctl -u kube-controller-manager --no-pager -n 50
journalctl -u etcd --no-pager -n 50
```

## Correlating Logs, Events, and Metrics into a Workflow

**Lesson advice.** Use one consistent loop to narrow a failure without jumping straight to guesswork:

```
┌────────────────────────────────────────────────────────────────────┐
│                    OBSERVABILITY TRIAGE LOOP                       │
│                                                                    │
│  1. Inspect Pod table + node placement (or cluster-wide health)    │
│     kubectl get pods -n NAMESPACE -o wide                          │
│     kubectl get pods -A --field-selector \                         │
│       status.phase!=Running,status.phase!=Succeeded                │
│                                                                    │
│  2. Check chronological Events (and cluster-wide Warnings)         │
│     kubectl events -n NAMESPACE --for pod/POD_NAME                 │
│     kubectl events -A --types=Warning                              │
│                                                                    │
│  3. Check object state, Last State, and Pod conditions             │
│     kubectl describe pod -n NAMESPACE POD_NAME                     │
│     kubectl get pod -n NAMESPACE POD_NAME \                        │
│       -o jsonpath='{.status.conditions}'                           │
│                                                                    │
│  4. Read the right container log instance                          │
│     kubectl logs -n NAMESPACE POD_NAME -c CONTAINER_NAME           │
│     kubectl logs -n NAMESPACE POD_NAME -c CONTAINER_NAME --previous│
│                                                                    │
│  5. Check live resource metrics (per container / per node)         │
│     kubectl top nodes                                              │
│     kubectl top pod -n NAMESPACE POD_NAME --containers             │
│                                                                    │
│  6. Escalate to NodeLogQuery or node journals only if needed       │
└────────────────────────────────────────────────────────────────────┘
```

### Worked Rollout Example

Suppose a Deployment rollout stalls. `kubectl get pods -n NAMESPACE -o wide` shows one older Pod `Running` with `0` restarts and two newer Pods with `STATUS: CrashLoopBackOff` and rising restart counts. Notice three immediate clues:

1. **Scope:** Only pods from the new ReplicaSet are failing, so check their rollout change before blaming cluster infrastructure. Also check the `NODE` column—if every failing Pod landed on one node, inspect that node's conditions and kubelet logs.
2. **State before logs:** `kubectl describe pod -n NAMESPACE POD_NAME` shows `.status.phase` is `Running`, while the container's `State` is `Waiting (CrashLoopBackOff)` and `Last State` is `Terminated` (`Reason: Error` or `Reason: OOMKilled`). Events show `BackOff` (and `Unhealthy` if a liveness probe caused kubelet to emit `Killing`).
3. **Compare matching instances:** Run `kubectl logs -n NAMESPACE POD_NAME --previous` on each failing Pod of the new ReplicaSet—do not switch from `--previous` on one Pod to a plain `kubectl logs deployment/DEPLOY_NAME --tail=10` query, because a replica that just restarted may show only its startup banner while another shows the crash!

When previous logs point to an invalid ConfigMap or Secret value referenced as an environment variable (note: a *missing required* `valueFrom` key fails earlier with `CreateContainerConfigError` in Events and `describe pod` before application code starts, [ConfigMap restrictions](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#restrictions)), remember a critical Kubernetes rule: **updating a ConfigMap or Secret does not trigger a Deployment rollout** ([Updating a Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#updating-a-deployment), [Update environment variables via a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tutorials/configuration/updating-configuration-via-a-configmap/#rollout-configmap-env)). Existing Pods keep their old environment variables until you change `.spec.template` or—after verifying the target context, namespace, and Deployment—trigger a rollout (syntax: `kubectl --context CONTEXT rollout restart deployment/DEPLOY_NAME -n NAMESPACE`). That state-changing step replaces Pods according to the Deployment's rollout strategy ([Deployment strategy](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#strategy)), discarding Pod `emptyDir` data and taking Pods down together under `Recreate`. Afterwards, verify the fix by checking fresh Events, startup logs from the replacement Pods, and `Ready` status.

### Filtering and Time-Window Correlation

Narrow logs by time first (`--since` or `--since-time` with `--timestamps`) before filtering with `grep`. Searching only for `error` can drop context lines or miss messages logged as `fatal`, `exception`, `panic`, or `failed`:

```bash
# Narrow by time window, preserve timestamps, then search multiple failure keywords
kubectl logs -n NAMESPACE POD_NAME --since=10m --timestamps | grep -iE "error|fatal|exception|panic|failed"

# Count matching lines inside a time window
kubectl logs -n NAMESPACE POD_NAME --since=10m | grep -ci "error"

# Exclude routine noise while keeping non-INFO lines
kubectl logs -n NAMESPACE POD_NAME --since=10m | grep -v "INFO"
```

To correlate Events with container logs, inspect the Event timestamps (`eventTime`, `series.lastObservedTime`, or `lastTimestamp`) and pass an RFC3339 timestamp to `--since-time`:

```bash
kubectl events -n NAMESPACE --for pod/POD_NAME -o yaml
kubectl logs -n NAMESPACE POD_NAME --since-time="2026-08-30T10:30:00Z" --timestamps
```

## Patterns & Anti-Patterns

| Pattern | When to Use | Why It Works | Tradeoff / Limit |
|---------|-------------|--------------|------------------|
| Events-first triage (`kubectl events`) | Pods are `Pending`, `ContainerCreating`, failing probes, or restarting | Control-plane and kubelet clues appear before application code runs, sorted reliably across `eventTime` and `lastTimestamp` | Default `--event-ttl` is `1h0m0s`; export Events centrally for long retention |
| Previous-log crash analysis (`--previous`) | Containers restart quickly or enter `CrashLoopBackOff` | Explicitly targets the last terminated container instance even right after a restart | Returns only that instance's latest log file (not earlier rotated files); pair with `-c` |
| Per-container metric comparison (`--containers`) | Checking whether a multi-container Pod is over- or under-requested | Compares each container's usage with its own requests and limits | `kubectl top` is a sampled snapshot, not proof of `OOMKilled` or CFS throttling |
| Native sidecar streaming (`initContainers` + `restartPolicy: Always`) | Legacy app writes to a log file and cannot be changed immediately | Starts before the app and terminates after app shutdown, improving log capture and bridging file writes to `stdout` | Doubles node disk usage, does not guarantee draining every late write, and requires rotating the original file; prefer direct `/dev/stdout` when possible |
| `NodeLogQuery` via API proxy | Node service logs (`kubelet`, `containerd`) are needed while the API server is healthy and `enableSystemLogQuery: true` | Avoids SSH while keeping access auditable through the API server | Opt-in per node (`enableSystemLogQuery: false` by default); requires tightly restricted `nodes/proxy` and `nodes/log` RBAC |

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Following live logs before checking Events and `describe` | Misses scheduling, pull, mount, sandbox, and probe failures outside the app | Run `kubectl events`, `kubectl describe pod`, and check `PodReadyToStartContainers` first |
| Sorting Events with `--sort-by='.lastTimestamp'` and `tail` | `events.k8s.io/v1` Events (like `FailedScheduling`) have empty `lastTimestamp` and sort first | Use `kubectl events` (sorts across `eventTime`, `series.lastObservedTime`, and `lastTimestamp`) |
| Treating `kubectl top` near a limit as proof of `OOMKilled` or throttling | Misdiagnoses healthy high-utilization containers or misses real crashes | Check `Last State` (`Reason: OOMKilled`, `Exit Code: 137`) and cgroup throttling metrics |
| Comparing `kubectl top pod` total with `containers[0]` requests | Overstates usage relative to requests on multi-container Pods | Use `kubectl top pod ... --containers` and list every container's requests |
| Expecting a ConfigMap edit to restart Deployment Pods | Existing Pods keep stale environment variables indefinitely | After verifying context, namespace, and Deployment, trigger a rollout (syntax: `kubectl --context CONTEXT rollout restart deployment/DEPLOY_NAME -n NAMESPACE`, which replaces Pods per the rollout strategy) or update `.spec.template` |

## Decision Framework

| Symptom | First Evidence Source | Next Evidence Source | Common Fix Direction |
|---------|----------------------|----------------------|----------------------|
| Pod is `Pending` | `kubectl events --for pod/POD_NAME` and `describe pod` | Node allocatable resources, PVC status, taints, affinity | Fix requests, PVC binding, tolerations, or scheduling rules |
| Pod stuck in `ContainerCreating` | `kubectl events --for pod/POD_NAME` and `.status.conditions` (`PodReadyToStartContainers`) | CNI / volume mount details, then `NodeLogQuery` or node `kubelet` logs | Fix CNI, image pull credentials, ConfigMap/Secret/volume mounts |
| Pod shows `STATUS: CrashLoopBackOff` | `kubectl describe pod` (`Last State`, exit code) + `kubectl logs --previous` | `kubectl events --for pod/POD_NAME` (check `Unhealthy` / `Killing` vs self-exit) | Fix startup config, command, dependency, liveness probe, or memory limit |
| Pod is `Running` but not `Ready` | `kubectl events --for pod/POD_NAME` (look for `Unhealthy`) | Current logs with `--timestamps --since=` | Fix readiness endpoint, startup timing, or dependency reachability |
| `kubectl top` fails | `kubectl get apiservices \| grep metrics` | Metrics provider pod logs (for example, `metrics-server` in `kube-system`), kubelet TLS/RBAC | Install, repair, or authorize the `metrics.k8s.io` provider |
| Node shows `MemoryPressure` / `DiskPressure` / `PIDPressure` | `kubectl describe node NODE_NAME` | `kubectl top pods -A --field-selector "spec.nodeName=NODE_NAME" --sort-by=memory`, `NodeLogQuery` / `journalctl -u kubelet` | Right-size requests/limits, clean disk/images, or add capacity |

## Did You Know?

- **Container logs are node-local and rotated by kubelet:** Defaults of `containerLogMaxSize: "10Mi"` and `containerLogMaxFiles: 5` protect node disks, and `kubectl logs` only reads the latest log file of the selected container instance ([Log rotation](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/#log-rotation)).
- **Events expire after one hour by default:** `kube-apiserver` defaults to `--event-ttl=1h0m0s`, so delayed post-incident forensics require exporting Events to external storage ([kube-apiserver](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/#options)).
- **`metrics.k8s.io` graduated to Stable `v1` in Kubernetes 1.37:** A v1.37 `kubectl top` client supports both `v1` and `v1beta1`, while the installed metrics provider chooses which version it registers ([Kubernetes v1.37 release blog](https://kubernetes.io/blog/2026/08/26/kubernetes-v1-37-release/#the-metrics-k8s-io-api)). <!-- exam-version-literal: historical 1.37 --> <!-- exam-version-literal: example 1.37 -->
- **`NodeLogQuery` is GA since Kubernetes 1.36, yet opt-in per node:** `enableSystemLogHandler` defaults to `true`, while `enableSystemLogQuery` defaults to `false`, so default nodes ignore `?query=` and serve a `/var/log/` file listing until an administrator opts in ([Feature Gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/), [Kubelet Configuration (`v1beta1`)](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/#kubelet-config-k8s-io-v1beta1-KubeletConfiguration), [`defaults.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go#L279-L280), [`kubelet.go`, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go#L1885-L1918)). <!-- exam-version-literal: historical 1.36 --> <!-- exam-version-literal: example 1.37 -->
- **`PodReadyToStartContainers` graduated to Stable in Kubernetes 1.37:** Its `.status.conditions[].message` records kubelet's sandbox readiness clue directly in the API (pair with `FailedCreatePodSandBox` Events and kubelet/runtime logs for underlying CRI/CNI errors), but `kubectl describe pod` omits condition messages—read them with JSONPath or `-o yaml` ([Pod conditions](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-ready-to-start-containers)). <!-- exam-version-literal: historical 1.37 -->

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Forgetting `--previous` right after a restart | The newly started container instance hides the crash line from the terminated instance | Use `kubectl logs -n NAMESPACE POD_NAME -c CONTAINER_NAME --previous` and check `Last State` in `describe pod` |
| Looking for a Pod `OOMKilling` Event | Container OOM kills are recorded in container termination status, not as a standard Pod Event | Check `State` / `Last State` in `kubectl describe pod` for `Reason: OOMKilled` and `Exit Code: 137` |
| Relying on `kubectl describe pod` for `PodReadyToStartContainers` details | `describe pod` prints only `Type` and `Status` in `Conditions:` | Read `.status.conditions` with `kubectl get pod -o jsonpath` or `-o yaml` |
| Using `kubectl get events --sort-by='.lastTimestamp' \| tail` | `events.k8s.io/v1` Events (like `FailedScheduling`) leave `lastTimestamp` unset and sort first | Use `kubectl events` (chronologically sorts `eventTime`, `series.lastObservedTime`, and `lastTimestamp`) |
| Missing lines with `kubectl logs -l app=APP_LABEL` | Label-selector queries default to `--tail=10`, follow limit `5`, and stop on the first unstarted Pod | Pass `--tail=-1`, `--prefix`, `--max-log-requests`, and `--ignore-errors=true` as needed |
| Assuming `kubectl top` requires a Deployment named `metrics-server` | Metrics Server is the reference provider, not the only possible `metrics.k8s.io` extension server | Check `kubectl get apiservices \| grep metrics` for any available `v1` or `v1beta1` provider |
| Blaming caller `nodes/proxy` RBAC on every `NodeLogQuery` HTTP `403` | Kubelet performs a second authorization check for `nodes/log` on the API server's client identity | Read the `403` response body to tell API server `nodes/proxy` denial from kubelet `nodes/log` denial |
| Filtering logs with `grep error` before narrowing the time window | Drops surrounding context and misses `fatal`, `panic`, or `exception` lines | Narrow with `--since` / `--since-time` and `--timestamps` first, then search broad error keywords |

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

This exercise runs every workflow in a private, disposable single-node [kind](https://kind.sigs.k8s.io/) cluster running Kubernetes 1.37 (`kindest/node:v1.37.0` pinned by image digest, [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)). <!-- exam-version-literal: example 1.37 --> You will inspect live and timestamped container logs, filter streams deliberately, diagnose a crashing container with `--previous` and `Last State`, read chronological `kubectl events` and `PodReadyToStartContainers` conditions, query live `kubectl top` metrics (including Kubernetes 1.37 per-node `--field-selector` and `--containers`), bridge file logs with a native sidecar container, query `kubelet` and `containerd` logs via `NodeLogQuery`, run ten rapid practice drills, and clean up safely.

### Setup

You need Docker with a running daemon on **cgroup v2** ([Cgroups v1 deprecation](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/cgroups/#deprecation-of-cgroup-v1)), [kind v0.33.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), a `kubectl` client version `1.37` to `1.38` (within the [Version Skew Policy](https://kubernetes.io/releases/version-skew-policy/#kubectl) and supporting Kubernetes 1.37 `kubectl top pod --field-selector` in Task 5 and Drill 9), GNU `timeout`, `curl`, `sha256sum`, and internet access to pull the kind/busybox images and download Metrics Server `v0.9.2`. <!-- exam-version-literal: example 1.37 --> Open one fresh Bash shell and keep it open until Cleanup finishes.

Setup verifies every required tool before creating any directory or setting cluster variables. It creates a private directory under `/tmp` with `mktemp -d`, verifies the random cluster name does not collide with an existing kind cluster, records the Docker daemon ID in `docker-id`, writes a kind config enabling `enableSystemLogHandler: true` and `enableSystemLogQuery: true` on this disposable practice node only, creates the cluster with `--kubeconfig` inside the private directory, and **only after `kind create cluster` succeeds** records the node container ID in `cluster-node-id` and sets `LOGLAB_CREATED=$LOGLAB_CLUSTER`. Setup then creates namespace `logging-lab`, waits for its `default` ServiceAccount ([ServiceAccount controller](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-controller)), downloads [Metrics Server v0.9.2](https://github.com/kubernetes-sigs/metrics-server/releases/tag/v0.9.2) `components.yaml` and verifies its SHA-256 checksum, applies it with `--kubelet-insecure-tls` (strictly for this disposable test cluster), and sets `LOGLAB_READY=true` only after both `top nodes` and `top pods -n kube-system` return real metrics.

Every exercise command uses `loglab` (plus `loglab_watch` and `loglab_wait_match` defined once here). All three helpers refuse to run unless Setup succeeded (`LOGLAB_READY=true`), disable personal `kuberc` defaults (`KUBERC=off KUBECTL_KUBERC=false`), and pin `--kubeconfig`, `--cache-dir`, and `--context` to this practice cluster—so copying an exercise command into another terminal fails fast without touching your own cluster. Save the `LOGLAB_DIR=`, `LOGLAB_CLUSTER=`, and `LOGLAB_DOCKER_ID=` lines printed by Setup in case your shell closes before Cleanup.

```bash
loglab() {
  [[ ${LOGLAB_READY:-} == true ]] || { echo "Run Setup successfully first." >&2; return 1; }
  KUBERC=off KUBECTL_KUBERC=false command kubectl \
    --kubeconfig "${LOGLAB_DIR:?run Setup first}/kubeconfig" \
    --cache-dir "${LOGLAB_DIR:?run Setup first}/cache" \
    --context "kind-${LOGLAB_CLUSTER:?run Setup first}" "$@"
}
loglab_watch() {
  [[ ${LOGLAB_READY:-} == true ]] || { echo "Run Setup successfully first." >&2; return 1; }
  timeout --verbose "$1" env KUBERC=off KUBECTL_KUBERC=false kubectl \
    --kubeconfig "${LOGLAB_DIR:?run Setup first}/kubeconfig" \
    --cache-dir "${LOGLAB_DIR:?run Setup first}/cache" \
    --context "kind-${LOGLAB_CLUSTER:?run Setup first}" "${@:2}"
}
loglab_wait_match() {
  [[ ${LOGLAB_READY:-} == true ]] || { echo "Run Setup successfully first." >&2; return 1; }
  local limit=$1 pat=$2; shift 2
  local deadline=$((SECONDS + limit))
  until loglab "$@" 2>/dev/null | grep -Eq -- "$pat"; do
    (( SECONDS >= deadline )) && { echo "Timed out waiting for '$pat'." >&2; return 1; }
    sleep 1
  done
}
loglab_drop_incomplete() {
  local kept_id extra
  [[ -z ${LOGLAB_CREATED:-} && ! -e ${LOGLAB_DIR:?run Setup first}/cluster-node-id ]] || {
    echo "Use Cleanup for a created cluster." >&2; return 1
  }
  if [[ ! ${LOGLAB_DIR:-} =~ ^/tmp/cka-loglab\.[[:alnum:]]{8}$ ||
    ${LOGLAB_CLUSTER:-} != "cka-loglab-$(printf %s "${LOGLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "Refusing to remove a run directory that Setup did not create." >&2; return 1
  fi
  if ! kept_id=$(<"${LOGLAB_DIR:?run Setup first}/docker-id") || [[ -z $kept_id || $kept_id != "${LOGLAB_DOCKER_ID:-}" ]]; then
    echo "Missing or mismatched Docker daemon record; keeping the directory." >&2; return 1
  fi
  if [[ -d ${LOGLAB_DIR:?run Setup first}/cache ]]; then rm -r -- "${LOGLAB_DIR:?run Setup first}/cache" || return 1; fi
  rm -f -- "${LOGLAB_DIR:?run Setup first}/kubeconfig" "${LOGLAB_DIR:?run Setup first}/kubeconfig.lock" \
    "${LOGLAB_DIR:?run Setup first}/kind-config.yaml" "${LOGLAB_DIR:?run Setup first}/metrics-server.yaml" || return 1
  if ! extra=$(find "${LOGLAB_DIR:?run Setup first}" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
    echo "Kept $LOGLAB_DIR because it holds unexpected files (${extra:-unreadable})." >&2; return 1
  fi
  rm -f -- "${LOGLAB_DIR:?run Setup first}/docker-id" &&
    rmdir -- "${LOGLAB_DIR:?run Setup first}" || {
      printf '%s\n' "${kept_id:?run Setup first}" > "${LOGLAB_DIR:?run Setup first}/docker-id"; return 1
    }
  unset LOGLAB_READY LOGLAB_CREATED LOGLAB_DIR LOGLAB_CLUSTER LOGLAB_DOCKER_ID LOGLAB_NODE LOGLAB_NODE_ID loglab_minor loglab_kind_ver
  echo "Removed incomplete Setup directory; you can run Setup again." >&2
}
loglab_minor=$(KUBERC=off KUBECTL_KUBERC=false command kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
loglab_kind_ver=$(kind version 2>/dev/null | sed -n 's/^kind v\([0-9][0-9]*\.[0-9][0-9]*\.[0-9][0-9]*\).*/\1/p')
if [[ -n ${LOGLAB_CREATED:-} ]]; then
  echo "This shell already records lab cluster '${LOGLAB_CLUSTER:-unknown}'. Run the Cleanup block first." >&2
  false
elif [[ -n ${LOGLAB_DIR:-} ]]; then
  echo "This shell records an incomplete Setup in '$LOGLAB_DIR'. Run loglab_drop_incomplete before retrying Setup." >&2
  false
elif ! command -v kind >/dev/null 2>&1; then
  echo "This lab needs kind v0.33.0; install kind first." >&2
  false
elif [[ $loglab_kind_ver != 0.33.0 ]]; then
  echo "kind version '${loglab_kind_ver:-unknown}' is not 0.33.0; install kind v0.33.0 first." >&2
  false
elif [[ -z $loglab_minor || $loglab_minor -lt 37 || $loglab_minor -gt 38 ]]; then
  echo "kubectl client minor '${loglab_minor:-unknown}' is outside 1.37-1.38. Install a supported client first." >&2
  false
elif ! timeout --verbose 1 true >/dev/null 2>&1 || ! command -v curl >/dev/null 2>&1 || ! command -v sha256sum >/dev/null 2>&1 || ! docker info >/dev/null 2>&1; then
  echo "This lab needs a running Docker daemon, GNU timeout, curl, and sha256sum." >&2
  false
elif [[ $(docker info --format '{{.CgroupVersion}}' 2>/dev/null) != 2 ]]; then
  echo "This lab needs Docker on cgroup v2 (Kubernetes 1.37 kubelet refuses cgroup v1 by default)." >&2
  false
elif ! LOGLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $LOGLAB_DOCKER_ID ]]; then
  echo "Docker reported no daemon ID; Setup needs it so Cleanup refuses another daemon." >&2
  unset LOGLAB_DOCKER_ID
  false
elif ! loglab_clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters 2>/dev/null); then
  echo "Cannot list existing kind clusters; check Docker and kind, then retry Setup." >&2
  unset LOGLAB_DOCKER_ID loglab_clusters
  false
elif ! LOGLAB_DIR=$(mktemp -d /tmp/cka-loglab.XXXXXXXX); then
  unset LOGLAB_DIR LOGLAB_DOCKER_ID loglab_clusters
  false
else
  LOGLAB_CLUSTER=cka-loglab-$(printf %s "${LOGLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  if grep -Fxq -- "$LOGLAB_CLUSTER" <<<"$loglab_clusters" ||
     ! (set -C; test -d "${LOGLAB_DIR:?run Setup first}" && printf '%s\n' "${LOGLAB_DOCKER_ID:?run Setup first}" > "$LOGLAB_DIR/docker-id") ||
     ! (test -d "${LOGLAB_DIR:?run Setup first}" && cat > "${LOGLAB_DIR:?run Setup first}/kind-config.yaml" <<'YAML'
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
kubeadmConfigPatches:
- |
  kind: KubeletConfiguration
  apiVersion: kubelet.config.k8s.io/v1beta1
  enableSystemLogHandler: true
  enableSystemLogQuery: true
YAML
     )
  then
    echo "Could not initialize private directory $LOGLAB_DIR (or cluster name already exists); removing it." >&2
    if [[ -e ${LOGLAB_DIR:?run Setup first}/docker-id ]]; then
      loglab_drop_incomplete || true
    else
      rm -f -- "${LOGLAB_DIR:?run Setup first}/kind-config.yaml" && rmdir -- "${LOGLAB_DIR:?run Setup first}"
      unset LOGLAB_DIR LOGLAB_CLUSTER LOGLAB_DOCKER_ID
    fi
    unset loglab_clusters
    false
  else
    printf 'LOGLAB_DIR=%s\nLOGLAB_CLUSTER=%s\nLOGLAB_DOCKER_ID=%s\n' "$LOGLAB_DIR" "$LOGLAB_CLUSTER" "$LOGLAB_DOCKER_ID"
    if KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster \
         --name "${LOGLAB_CLUSTER:?run Setup first}" \
         --kubeconfig "${LOGLAB_DIR:?run Setup first}/kubeconfig" \
         --config "${LOGLAB_DIR:?run Setup first}/kind-config.yaml" \
         --wait 120s \
         --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
       LOGLAB_NODE=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get nodes --name "${LOGLAB_CLUSTER:?run Setup first}") &&
       [[ $LOGLAB_NODE == "$LOGLAB_CLUSTER-control-plane" ]] &&
       LOGLAB_NODE_ID=$(docker ps -aq --no-trunc --filter "label=io.x-k8s.kind.cluster=${LOGLAB_CLUSTER:?run Setup first}") &&
       LOGLAB_NODE_ID=$(printf '%s\n' "$LOGLAB_NODE_ID" | LC_ALL=C sort) &&
       [[ -n $LOGLAB_NODE_ID ]] &&
       printf '%s\n' "$LOGLAB_NODE_ID" > "${LOGLAB_DIR:?run Setup first}/cluster-node-id" &&
       LOGLAB_CREATED=$LOGLAB_CLUSTER &&
       KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${LOGLAB_DIR:?run Setup first}/kubeconfig" --cache-dir "${LOGLAB_DIR:?run Setup first}/cache" --context "kind-${LOGLAB_CLUSTER:?run Setup first}" create namespace logging-lab &&
       KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${LOGLAB_DIR:?run Setup first}/kubeconfig" --cache-dir "${LOGLAB_DIR:?run Setup first}/cache" --context "kind-${LOGLAB_CLUSTER:?run Setup first}" -n logging-lab wait --for=create serviceaccount/default --timeout=60s --request-timeout=5s &&
       curl -fsSL -o "${LOGLAB_DIR:?run Setup first}/metrics-server.yaml" https://github.com/kubernetes-sigs/metrics-server/releases/download/v0.9.2/components.yaml &&
       printf '2c8b89d78dadd8e0b73c8d00a684d5e5e067f622616ef0f6af9b0278638cf504  %s\n' "${LOGLAB_DIR:?run Setup first}/metrics-server.yaml" | sha256sum -c - &&
       KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${LOGLAB_DIR:?run Setup first}/kubeconfig" --cache-dir "${LOGLAB_DIR:?run Setup first}/cache" --context "kind-${LOGLAB_CLUSTER:?run Setup first}" apply -f "${LOGLAB_DIR:?run Setup first}/metrics-server.yaml" &&
       KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${LOGLAB_DIR:?run Setup first}/kubeconfig" --cache-dir "${LOGLAB_DIR:?run Setup first}/cache" --context "kind-${LOGLAB_CLUSTER:?run Setup first}" -n kube-system patch deployment metrics-server --type=json -p='[{"op":"add","path":"/spec/template/spec/containers/0/args/-","value":"--kubelet-insecure-tls"}]' &&
       KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${LOGLAB_DIR:?run Setup first}/kubeconfig" --cache-dir "${LOGLAB_DIR:?run Setup first}/cache" --context "kind-${LOGLAB_CLUSTER:?run Setup first}" -n kube-system rollout status deployment/metrics-server --timeout=180s &&
       for _ in $(seq 1 60); do
         KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${LOGLAB_DIR:?run Setup first}/kubeconfig" --cache-dir "${LOGLAB_DIR:?run Setup first}/cache" --context "kind-${LOGLAB_CLUSTER:?run Setup first}" top nodes >/dev/null 2>&1 &&
           KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${LOGLAB_DIR:?run Setup first}/kubeconfig" --cache-dir "${LOGLAB_DIR:?run Setup first}/cache" --context "kind-${LOGLAB_CLUSTER:?run Setup first}" top pods -n kube-system >/dev/null 2>&1 &&
           break
         sleep 2
       done &&
       KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${LOGLAB_DIR:?run Setup first}/kubeconfig" --cache-dir "${LOGLAB_DIR:?run Setup first}/cache" --context "kind-${LOGLAB_CLUSTER:?run Setup first}" top nodes >/dev/null &&
       KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${LOGLAB_DIR:?run Setup first}/kubeconfig" --cache-dir "${LOGLAB_DIR:?run Setup first}/cache" --context "kind-${LOGLAB_CLUSTER:?run Setup first}" top pods -n kube-system >/dev/null; then
      LOGLAB_READY=true
      unset loglab_clusters
      loglab version
      loglab top nodes
      printf 'Practice place ready: %s (node %s) in %s\n' "$LOGLAB_CLUSTER" "$LOGLAB_NODE" "$LOGLAB_DIR"
    else
      if [[ -n ${LOGLAB_CREATED:-} ]]; then
        echo "Setup failed after creating $LOGLAB_CREATED. Run the Cleanup block below, resolve the error above, and run Setup again." >&2
      else
        echo "Setup failed before creating a cluster. Run loglab_drop_incomplete, resolve the error above, and run Setup again." >&2
      fi
      unset loglab_clusters
      false
    fi
  fi
fi
```

**Recovering from a failed Setup:**
- **Pre-flight failed** (unsupported `kubectl` client, wrong/missing `kind`, stopped Docker, or missing `timeout`/`curl`/`sha256sum`): Setup created no cluster and no directory. Fix the tool and run Setup again.
- **Failed before `cluster-node-id` was written** (for example, `kind create cluster` failed): `LOGLAB_CREATED` and `LOGLAB_READY` remain unset. Run `loglab_drop_incomplete` to remove the incomplete directory (and check `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` before removing any partial cluster manually), fix the error, and run Setup again.
- **Failed after `cluster-node-id` was written** (for example, Metrics Server download or rollout failed): `LOGLAB_CREATED` is set and `LOGLAB_READY` remains unset so task commands refuse to run. Run the [Cleanup](#cleanup) block in this same shell to delete the partial cluster and temporary directory, fix the underlying issue, and run Setup again.

### Task 1: Create `log-generator` and Inspect Live, Tailed, and Timestamped Logs

**Goal:** Create a Pod named `log-generator` (container `logger`, label `app=log-demo`, image `busybox:1.36`) in `logging-lab` with CPU/memory requests (`50m`/`32Mi`) and limits (`100m`/`64Mi`) that prints an `INFO:` line to `stdout` every 2 seconds and an `ERROR:` line to `stderr` every 5th iteration (starting at iteration 0). Wait until it is `Ready`, inspect its current logs, follow the stream briefly for 5 seconds, read the last 5 lines, and read the last 5 lines with RFC3339 timestamps.

<details>
<summary>Hint</summary>

Write `INFO` lines to `stdout` and `ERROR` lines to `stderr` (`>&2`). Remember that `loglab logs` captures both streams together. Use `loglab_watch 5s -n logging-lab logs log-generator -f` to follow for 5 seconds—`timeout --verbose 5s` exits `124` when the 5-second follow window ends, which is expected.

</details>

<details>
<summary>Reference commands</summary>

```bash
loglab apply -f - <<'EOF' &&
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
      requests:
        cpu: 50m
        memory: 32Mi
      limits:
        cpu: 100m
        memory: 64Mi
    command:
    - sh
    - -c
    - |
      i=0
      while true; do
        echo "$(date -u '+%Y-%m-%d %H:%M:%S') INFO: Log message $i"
        if [ $((i % 5)) -eq 0 ]; then
          echo "$(date -u '+%Y-%m-%d %H:%M:%S') ERROR: Something went wrong at iteration $i" >&2
        fi
        i=$((i+1))
        sleep 2
      done
EOF
  loglab -n logging-lab wait --for=condition=Ready pod/log-generator --timeout=120s &&
  loglab_wait_match 30 "INFO: Log message 1" -n logging-lab logs log-generator &&
  loglab -n logging-lab logs log-generator &&
  loglab -n logging-lab logs log-generator --tail=5 &&
  loglab -n logging-lab logs log-generator --tail=5 --timestamps
```

Follow the live stream for 5 seconds (expect `timeout` to stop it with exit status `124`):

```bash
loglab_watch 5s -n logging-lab logs log-generator -f
```

</details>

**Check:** Inspect `log-generator`'s readiness, label, container name, recent `INFO`/`ERROR` lines, and RFC3339 timestamp prefix (note that `kubectl logs` merges `stdout` and `stderr`; the node's CRI log file tags each line `stdout` vs. `stderr`):

```bash
loglab -n logging-lab get pod log-generator -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,APP:.metadata.labels.app,CONTAINER:.spec.containers[*].name' &&
  loglab -n logging-lab logs log-generator --tail=7 &&
  loglab -n logging-lab logs log-generator --tail=1 --timestamps
```

Expected output (timestamps and iteration numbers will differ):

```text
NAME            READY   APP        CONTAINER
log-generator   True    log-demo   logger
2027-01-02 04:40:00 INFO: Log message 0
2027-01-02 04:40:00 ERROR: Something went wrong at iteration 0
2027-01-02 04:40:02 INFO: Log message 1
2027-01-02T04:40:02.000000000Z 2027-01-02 04:40:02 INFO: Log message 1
```

A wrong answer shows `READY` other than `True`, `APP` not `log-demo`, `CONTAINER` not `logger`, missing `ERROR: Something went wrong` lines, or a final line without a leading RFC3339 timestamp.

### Task 2: Filter, Count, and Time-Window Log Output

**Goal:** Using `log-generator` in `logging-lab`, filter for `ERROR` lines, count how many `ERROR` lines have appeared, exclude routine `INFO` lines, and read only lines from the last 30 seconds with timestamps.

<details>
<summary>Hint</summary>

Combine `loglab -n logging-lab logs log-generator` with `grep ERROR`, `grep -c ERROR`, `grep -v INFO`, and `--since=30s --timestamps`. Notice how `grep -v INFO` reveals only the `ERROR:` lines written to `stderr`, while `--since=30s` bounds the volume before searching.

</details>

<details>
<summary>Reference commands</summary>

```bash
loglab -n logging-lab logs log-generator | grep ERROR &&
  loglab -n logging-lab logs log-generator | grep -c ERROR &&
  loglab -n logging-lab logs log-generator | grep -v INFO &&
  loglab -n logging-lab logs log-generator --since=30s --timestamps
```

</details>

**Check:** Capture complete log output first so a failed `loglab` call cannot be masked by `grep` or `tail`, then show the `ERROR` count, non-`INFO` lines, and timestamped lines from the last 30 seconds:

```bash
task2_logs=$(loglab -n logging-lab logs log-generator) &&
  task2_recent=$(loglab -n logging-lab logs log-generator --since=30s --timestamps) &&
  printf '%s\n' "$task2_logs" | grep -c ERROR &&
  printf '%s\n' "$task2_logs" | grep -v INFO | tail -n 2 &&
  printf '%s\n' "$task2_recent" | tail -n 2
```

Expected output (counts and timestamps will differ):

```text
2
2027-01-02 04:40:00 ERROR: Something went wrong at iteration 0
2027-01-02 04:40:10 ERROR: Something went wrong at iteration 5
2027-01-02T04:40:10.000000000Z 2027-01-02 04:40:10 INFO: Log message 5
2027-01-02T04:40:10.000000000Z 2027-01-02 04:40:10 ERROR: Something went wrong at iteration 5
```

A wrong answer exits non-zero (count `0` or failed `loglab` call), includes `INFO:` or non-`ERROR:` lines in the second block, or returns empty output from `--since=30s`.

### Task 3: Diagnose a Crashing Container with `--previous` and `Last State`

**Goal:** Create a Pod named `crashy-pod` (container `crasher`, label `app=log-demo`, image `busybox:1.36`) in `logging-lab` backed by an `emptyDir` counter at `/state`. On attempts 1 and 2, it logs `Attempt N: starting up...`, pauses briefly, prints `FATAL: missing configuration (attempt N)` to `stderr`, and exits `1` (entering the 10-second restart backoff and recording a `Warning BackOff` Event after attempt 2 exits); on attempt 3 (after the 10-second backoff), it logs `Attempt 3: configuration loaded, running normally` and stays `Running` and `Ready` (used in Drill 3). Wait until kubelet records the UID-scoped `Warning BackOff` Event for `crashy-pod` so you can compare `get pod` `STATUS` (`Error` or `CrashLoopBackOff`) against `.status.phase` (`Running`), then wait for attempt 3 to become `Ready`, inspect `Last State` (`Reason: Error`, `Exit Code: 1`), and read `--previous` logs (attempt 2).

<details>
<summary>Hint</summary>

Attempt 2 restarts immediately with zero backoff after attempt 1 exits, so waiting only for `restartCount >= 1` still sees `STATUS: Running`. Waiting for `crashy-pod`'s UID-scoped `Warning BackOff` Event catches the 10-second backoff window right after attempt 2 exits—when `get pod` shows `0/1` `Error` (or `CrashLoopBackOff` after a status resync) while `.status.phase` stays `Running`. Waiting for attempt 3 (`Ready`) before running `--previous` avoids kubelet's `--maximum-dead-containers-per-container=1` window (where attempt 1's log may already be garbage-collected before `lastState` rotates to attempt 2) and guarantees `--previous` shows attempt 2. The `/state/count` script in the manifest runs strictly inside the container's `emptyDir` volume (never run that fragment on your host). If you want to replay the backoff window later, delete and recreate `crashy-pod` to reset its `emptyDir` counter.

</details>

<details>
<summary>Reference commands</summary>

```bash
loglab apply -f - <<'EOF' &&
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
      requests:
        cpu: 25m
        memory: 16Mi
      limits:
        cpu: 100m
        memory: 64Mi
    volumeMounts:
    - name: state
      mountPath: /state
    command:
    - sh
    - -c
    - |
      n=0
      [ -f /state/count ] && n=$(cat /state/count)
      n=$((n + 1))
      echo "$n" > /state/count
      if [ "$n" -le 2 ]; then
        echo "Attempt $n: starting up..."
        sleep "$n"
        echo "FATAL: missing configuration (attempt $n)" >&2
        exit 1
      fi
      echo "Attempt $n: configuration loaded, running normally"
      exec sleep 3600
  volumes:
  - name: state
    emptyDir: {}
EOF
  crashy_uid=$(loglab -n logging-lab get pod crashy-pod -o jsonpath='{.metadata.uid}') &&
  loglab_wait_match 90 "BackOff" -n logging-lab get events --field-selector "involvedObject.uid=${crashy_uid:?missing crashy-pod UID},type=Warning,reason=BackOff" &&
  loglab -n logging-lab get pod crashy-pod &&
  loglab -n logging-lab get pod crashy-pod -o jsonpath='phase={.status.phase} restarts={.status.containerStatuses[0].restartCount} terminated={.status.containerStatuses[0].state.terminated.reason} waiting={.status.containerStatuses[0].state.waiting.reason} lastReason={.status.containerStatuses[0].lastState.terminated.reason} exitCode={.status.containerStatuses[0].lastState.terminated.exitCode}{"\n"}' &&
  loglab -n logging-lab wait --for=condition=Ready pod/crashy-pod --timeout=45s &&
  loglab -n logging-lab logs crashy-pod --previous
```

</details>

**Check:** Show `crashy-pod`'s label, container name, `.status.phase`, restart count, `Last State` termination reason and exit code, and `--previous` crash logs:

```bash
loglab -n logging-lab get pod crashy-pod -o custom-columns='NAME:.metadata.name,APP:.metadata.labels.app,CONTAINER:.spec.containers[*].name,PHASE:.status.phase,RESTARTS:.status.containerStatuses[0].restartCount,LAST_REASON:.status.containerStatuses[0].lastState.terminated.reason,EXIT:.status.containerStatuses[0].lastState.terminated.exitCode' &&
  loglab -n logging-lab logs crashy-pod --previous
```

Expected output:

```text
NAME         APP        CONTAINER   PHASE     RESTARTS   LAST_REASON   EXIT
crashy-pod   log-demo   crasher     Running   2          Error         1
Attempt 2: starting up...
FATAL: missing configuration (attempt 2)
```

A wrong answer shows `APP` not `log-demo`, `CONTAINER` not `crasher`, `RESTARTS` `0`, `LAST_REASON` or `EXIT` missing/other than `Error`/`1`, or `--previous` failing or omitting `FATAL: missing configuration`.

### Task 4: Read Chronological Events with `kubectl events` and Inspect Pod Conditions

**Goal:** List all Events in `logging-lab` in chronological order using `kubectl events`, filter to `crashy-pod` Events, check Warning Events across `logging-lab` (wait until kubelet records a `BackOff` warning for `crashy-pod`), and inspect `PodReadyToStartContainers` via JSONPath (which exposes `reason` and `message` fields omitted by `kubectl describe pod`).

<details>
<summary>Hint</summary>

Use `loglab events -n logging-lab`, `loglab events -n logging-lab --for pod/crashy-pod`, and `loglab events -n logging-lab --types=Warning`. Notice that `crashy-pod` exits on its own with code `1`, so kubelet records `Started` and `BackOff` without emitting a `Killing` Event. Inspect `.status.conditions[?(@.type=="PodReadyToStartContainers")]` via `-o jsonpath`.

</details>

<details>
<summary>Reference commands</summary>

```bash
crashy_uid=$(loglab -n logging-lab get pod crashy-pod -o jsonpath='{.metadata.uid}') &&
  loglab_wait_match 90 "BackOff" -n logging-lab get events --field-selector "involvedObject.uid=${crashy_uid:?missing crashy-pod UID},type=Warning,reason=BackOff" &&
  loglab events -n logging-lab &&
  loglab events -n logging-lab --for pod/crashy-pod &&
  loglab events -n logging-lab --types=Warning &&
  loglab -n logging-lab get pod crashy-pod -o jsonpath='{.status.conditions[?(@.type=="PodReadyToStartContainers")]}{"\n"}'
```

</details>

**Check:** Show Warning `BackOff` Events scoped to the current `crashy-pod` UID (preventing matches from `ImagePullBackOff` or an earlier deleted Pod) and its full `PodReadyToStartContainers` condition:

```bash
crashy_uid=$(loglab -n logging-lab get pod crashy-pod -o jsonpath='{.metadata.uid}') &&
  loglab -n logging-lab get events --field-selector "involvedObject.uid=${crashy_uid:?missing crashy-pod UID},type=Warning,reason=BackOff" -o custom-columns='TYPE:.type,REASON:.reason,OBJECT:.involvedObject.name,MESSAGE:.message' &&
  loglab -n logging-lab get pod crashy-pod -o jsonpath='{.status.conditions[?(@.type=="PodReadyToStartContainers")]}{"\n"}'
```

Expected output (timestamps and UID will differ):

```text
TYPE      REASON    OBJECT       MESSAGE
Warning   BackOff   crashy-pod   Back-off restarting failed container crasher in pod crashy-pod_logging-lab(...)
{"lastProbeTime":null,"lastTransitionTime":"2027-01-02T04:40:15Z","observedGeneration":1,"status":"True","type":"PodReadyToStartContainers"}
```

A wrong answer prints only the `TYPE REASON OBJECT MESSAGE` header with no `Warning` `BackOff` row for container `crasher`, or shows `PodReadyToStartContainers` with `"status":"False"` or missing.

### Task 5: Verify the Metrics API and Compare Per-Container Usage with Requests

**Goal:** Confirm that the `metrics.k8s.io` APIService is registered and `Available=True`, wait until `log-generator` appears in `kubectl top pods -n logging-lab`, run Kubernetes {{exam-version cka}} per-node pod metric filtering (`--field-selector "spec.nodeName=${LOGLAB_NODE:?run Setup first}"`), and compare `log-generator`'s per-container usage (`--containers`) against its declared requests and limits.

<details>
<summary>Hint</summary>

Run `loglab get apiservices | grep metrics`, then `loglab top nodes`, `loglab top pods -n logging-lab --containers`, and `loglab top pods -A --field-selector "spec.nodeName=${LOGLAB_NODE:?run Setup first}" --sort-by=memory`. Metrics Server scrapes kubelets every 15 seconds, so newly created Pods can take one scrape interval to appear in `top pods`.

</details>

<details>
<summary>Reference commands</summary>

```bash
loglab get apiservices | grep metrics &&
  loglab top nodes &&
  loglab_wait_match 90 "logger" top pod -n logging-lab log-generator --containers &&
  loglab -n logging-lab get pod log-generator -o jsonpath='{range .spec.containers[*]}{.name}{"\treq="}{.resources.requests}{"\tlim="}{.resources.limits}{"\n"}{end}' &&
  loglab top pod -n logging-lab log-generator --containers &&
  loglab top pods -A --field-selector "spec.nodeName=${LOGLAB_NODE:?run Setup first}" --sort-by=memory
```

</details>

**Check:** Show `v1beta1.metrics.k8s.io` availability, per-container metrics for `log-generator`, and node-filtered Pod metrics:

```bash
loglab get apiservice v1beta1.metrics.k8s.io -o custom-columns='SERVICE:.metadata.name,AVAILABLE:.status.conditions[?(@.type=="Available")].status' &&
  loglab top pod -n logging-lab log-generator --containers &&
  loglab top pods -A --field-selector "spec.nodeName=${LOGLAB_NODE:?run Setup first}" --sort-by=memory
```

Expected output (CPU/memory values and cluster name will differ):

```text
SERVICE                   AVAILABLE
v1beta1.metrics.k8s.io    True
POD             NAME     CPU(cores)   MEMORY(bytes)
log-generator   logger   1m           2Mi
NAMESPACE     NAME                                               CPU(cores)   MEMORY(bytes)
kube-system   kube-apiserver-cka-loglab-xxxxxxxx-control-plane   45m          260Mi
logging-lab   log-generator                                      1m           2Mi
```

A wrong answer shows `AVAILABLE` other than `True`, omits container `logger`, fails on `--field-selector` (such as with an older `kubectl` client), or omits `log-generator` from the node-filtered list.

### Task 6: Bridge File-Based Logs with a Native Sidecar and Verify Multi-Container Selection

**Goal:** Create a Pod named `file-logger` (label `app=log-demo`, image `busybox:1.36`) in `logging-lab` with a main container (`main-app`) that writes lines only to `/var/log/app.log` on a shared `emptyDir` volume, and a Kubernetes **native sidecar container** (`spec.initContainers` named `log-tailer` with `restartPolicy: Always`) that tails `/var/log/app.log` to its own `stdout`. Wait until it is `Ready`, verify `main-app` has empty `kubectl logs`, read the file logs from `-c log-tailer`, inspect all containers with `--all-containers=true --prefix`, and confirm that passing an invalid `-c nonexistent` fails while printing the valid container names.

<details>
<summary>Hint</summary>

Put `log-tailer` under `spec.initContainers` with `restartPolicy: Always` and a container-only `command` that touches and tails `/var/log/app.log` inside the Pod's shared `emptyDir` volume (do not paste the container's `touch`/`tail` or `>> /var/log/app.log` fragments into your host shell). Because `log-tailer` is an init container, plain `loglab -n logging-lab logs file-logger` defaults to `main-app` (the first regular container), which prints nothing!

</details>

<details>
<summary>Reference commands</summary>

```bash
loglab apply -f - <<'EOF' &&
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
    command: ["sh", "-c", "touch /var/log/app.log && exec tail -n+1 -F /var/log/app.log"]
    volumeMounts:
    - name: shared-logs
      mountPath: /var/log
  containers:
  - name: main-app
    image: busybox:1.36
    command:
    - sh
    - -c
    - |
      i=0
      while true; do
        echo "$(date -u '+%Y-%m-%d %H:%M:%S') file log $i" >> /var/log/app.log
        i=$((i+1))
        sleep 2
      done
    volumeMounts:
    - name: shared-logs
      mountPath: /var/log
  volumes:
  - name: shared-logs
    emptyDir: {}
EOF
  loglab -n logging-lab wait --for=condition=Ready pod/file-logger --timeout=120s &&
  loglab_wait_match 30 "file log 0" -n logging-lab logs file-logger -c log-tailer &&
  loglab -n logging-lab get pod file-logger -o jsonpath='containers={.spec.containers[*].name} init={.spec.initContainers[*].name} initRestartPolicy={.spec.initContainers[0].restartPolicy}{"\n"}' &&
  loglab -n logging-lab logs file-logger -c log-tailer --tail=5 &&
  loglab -n logging-lab logs file-logger --all-containers=true --prefix --tail=5
```

Test Kubernetes 1.36+ invalid container name reporting (expect failure listing `main-app` and `log-tailer`): <!-- exam-version-literal: historical 1.36 -->

```bash
loglab -n logging-lab logs file-logger -c nonexistent
```

</details>

**Check:** Show `file-logger`'s native sidecar fields, confirm `main-app` has `0` stdout lines, and read the bridged `file log` stream from `-c log-tailer`:

```bash
loglab -n logging-lab get pod file-logger -o custom-columns='NAME:.metadata.name,APP:.metadata.labels.app,READY:.status.conditions[?(@.type=="Ready")].status,MAIN:.spec.containers[*].name,SIDECAR:.spec.initContainers[*].name,POLICY:.spec.initContainers[*].restartPolicy' &&
  printf 'main-app lines=%s\n' "$(loglab -n logging-lab logs file-logger -c main-app | wc -l)" &&
  loglab -n logging-lab logs file-logger -c log-tailer --tail=2
```

Expected output (timestamps and counters will differ):

```text
NAME          APP        READY   MAIN       SIDECAR      POLICY
file-logger   log-demo   True    main-app   log-tailer   Always
main-app lines=0
2027-01-02 04:40:30 file log 0
2027-01-02 04:40:32 file log 1
```

A wrong answer shows `APP` not `log-demo`, `SIDECAR` or `POLICY` as `<none>` (regular container instead of a native sidecar), `main-app lines` greater than `0`, or no `file log` lines from `log-tailer`.

### Task 7: Query Node System Logs via `NodeLogQuery`

**Goal:** Because Setup enabled `enableSystemLogQuery: true` on this disposable kind node, fetch the last 20 lines of `kubelet` logs through the API server proxy, filter `kubelet` logs with `pattern=`, fetch the last 10 lines of `containerd` logs, and confirm that kubelet rejects a filtered relative file query (`?query=./containers&tailLines=5`) with HTTP `406 NotAcceptable` (`cannot specify file with options`).

<details>
<summary>Hint</summary>

Use `loglab get --raw "/api/v1/nodes/${LOGLAB_NODE:?run Setup first}/proxy/logs/?query=kubelet&tailLines=20"` and `query=containerd&tailLines=10`. For `pattern=kubelet`, `journalctl --grep=` returns matching lines (or `-- No entries --` if the scan finishes with zero matches; completely empty output on a busy node is inconclusive because kubelet's 30-second query deadline can cut off the scan). On a default cluster where `enableSystemLogQuery` is `false`, these same URLs ignore `?query=` and return an HTML listing of `/var/log/`.

</details>

<details>
<summary>Reference commands</summary>

```bash
loglab get --raw "/api/v1/nodes/${LOGLAB_NODE:?run Setup first}/proxy/logs/?query=kubelet&tailLines=20" &&
  loglab get --raw "/api/v1/nodes/${LOGLAB_NODE:?run Setup first}/proxy/logs/?query=kubelet&pattern=kubelet&tailLines=10" &&
  loglab get --raw "/api/v1/nodes/${LOGLAB_NODE:?run Setup first}/proxy/logs/?query=containerd&tailLines=10"
```

Verify kubelet rejects filter options on a relative file query (`?query=./containers&tailLines=5`, expect HTTP `406 NotAcceptable` with `cannot specify file with options`):

```bash
loglab get --raw "/api/v1/nodes/${LOGLAB_NODE:?run Setup first}/proxy/logs/?query=./containers&tailLines=5"
```

</details>

**Check:** Show recent `kubelet` and `containerd` journal lines from `NodeLogQuery` and confirm that a filtered relative file query exits non-zero with HTTP `406 NotAcceptable`:

```bash
loglab get --raw "/api/v1/nodes/${LOGLAB_NODE:?run Setup first}/proxy/logs/?query=kubelet&tailLines=3" &&
  loglab get --raw "/api/v1/nodes/${LOGLAB_NODE:?run Setup first}/proxy/logs/?query=containerd&tailLines=3"
loglab get --raw "/api/v1/nodes/${LOGLAB_NODE:?run Setup first}/proxy/logs/?query=./containers&tailLines=5"
```

Expected output (timestamps, node name, and PIDs will differ; the final command exits non-zero):

```text
Jan 02 04:40:30.000000 cka-loglab-xxxxxxxx-control-plane kubelet[123]: ...
Jan 02 04:40:30.000000 cka-loglab-xxxxxxxx-control-plane containerd[100]: ...
Error from server (NotAcceptable): query: Invalid value: ["./containers"]: cannot specify file with options
```

A wrong answer prints an HTML `<pre>` directory listing, `try without specifying options`, or `log not found for ...` instead of `kubelet[...]` and `containerd[...]` journal entries, or fails to reject `?query=./containers&tailLines=5` with `NotAcceptable` and `cannot specify file with options`.

### Practice Drills

Run all ten rapid drills against your live `logging-lab` Pods to build exam speed with the exact `kubectl` flags.

#### Drill 1: Last 5 Log Lines (30 sec)

```bash
loglab -n logging-lab logs log-generator --tail=5
```

#### Drill 2: Logs with RFC3339 Timestamps (30 sec)

```bash
loglab -n logging-lab logs log-generator --tail=5 --timestamps
```

#### Drill 3: Current vs. Previous Container Logs After Recovery (30 sec)

```bash
loglab -n logging-lab wait --for=condition=Ready pod/crashy-pod --timeout=45s &&
  loglab -n logging-lab logs crashy-pod &&
  loglab -n logging-lab logs crashy-pod --previous
```

#### Drill 4: Multi-Container Discovery and Native Sidecar Logs (1 min)

```bash
loglab -n logging-lab get pod file-logger -o jsonpath='containers={.spec.containers[*].name} init={.spec.initContainers[*].name}{"\n"}' &&
  loglab -n logging-lab logs file-logger -c log-tailer --tail=5
```

#### Drill 5: Multi-Pod Label Selection with Prefix (1 min)

Use `--tail=2` here to inspect the latest lines from every matching container without drowning earlier Pods (pass `--tail=-1` instead of the default `10` when you need full multi-Pod history):

```bash
loglab -n logging-lab logs -l app=log-demo --all-containers=true --tail=2 --prefix --ignore-errors=true
```

#### Drill 6: Chronological Namespace Events (30 sec)

```bash
loglab events -n logging-lab
```

#### Drill 7: Warning Events Only (30 sec)

```bash
loglab events -n logging-lab --types=Warning
```

#### Drill 8: Node and Per-Container Pod Metrics (30 sec)

```bash
loglab top nodes &&
  loglab top pods -n logging-lab --containers
```

#### Drill 9: Per-Node Pod Metrics Sorted by Memory (30 sec)

```bash
loglab top pods -A --field-selector "spec.nodeName=${LOGLAB_NODE:?run Setup first}" --sort-by=memory
```

#### Drill 10: Node System Logs via `NodeLogQuery` (30 sec)

```bash
loglab get --raw "/api/v1/nodes/${LOGLAB_NODE:?run Setup first}/proxy/logs/?query=kubelet&tailLines=10"
```

### Prediction and Transfer Cards

#### Card A: Two-container logs

Claim: `kubectl logs POD_NAME` without `-c` on a two-container Pod returns one merged stream of both containers. Decide true or false before revealing.

<details>
<summary>Reveal Card A</summary>

**False.** `kubectl` returns only the default container's logs—using the `kubectl.kubernetes.io/default-container` annotation when present, or the first container in `.spec.containers` with a `Defaulted container` notice. Pass `-c CONTAINER_NAME` or `--all-containers=true --prefix` to inspect other containers.

</details>

#### Card B: Three-day-old Pod Events

Claim: `kubectl events` is still the best record of how a three-day-old Pod was originally scheduled. Decide true or false before revealing.

<details>
<summary>Reveal Card B</summary>

**False.** The default API server `--event-ttl` is one hour (`1h0m0s`). Recurring failure Events may still appear, while the original scheduling and creation Events have expired. Check Event ages and use exported logs or monitoring for multi-day history.

</details>

#### Card C: Failed rollout handoff

Claim: Current logs from the newest Pod in a Deployment are enough evidence to hand off a failed rollout. Decide true or false before revealing.

<details>
<summary>Reveal Card C</summary>

**False.** A reliable handoff includes `--previous` logs from each failing container in the new ReplicaSet, container `Last State` (reason and exit code), chronological `kubectl events`, node placement (`-o wide`), and the Deployment/ReplicaSet revision.

</details>

#### Card D: Metrics API provider vs. Metrics Server

Claim: `kubectl top` always fails unless a Deployment named `metrics-server` is running in `kube-system`. Decide true or false before revealing.

<details>
<summary>Reveal Card D</summary>

**False.** `kubectl top` queries the discovered `metrics.k8s.io` API (`v1` or `v1beta1`), not a specific Deployment name. Metrics Server is the reference implementation, but another extension API server (such as Prometheus Adapter) can serve `metrics.k8s.io` and make `kubectl top` succeed. Always check `kubectl get apiservices | grep metrics` first.

</details>

#### Card E: `NodeLogQuery` defaults

Claim: Because the `NodeLogQuery` feature gate is GA and locked to `true` since Kubernetes 1.36, any cluster administrator can fetch kubelet journal logs via `/api/v1/nodes/NODE_NAME/proxy/logs/?query=kubelet` on a default cluster without changing kubelet configuration. Decide true or false before revealing. <!-- exam-version-literal: historical 1.36 -->

<details>
<summary>Reveal Card E</summary>

**False.** `enableSystemLogQuery` still defaults to `false` in `KubeletConfiguration` while `enableSystemLogHandler` defaults to `true`. On a default node, kubelet ignores `?query=` and serves `/var/log/` via `http.FileServer` (commonly returning an HTTP `200` HTML directory listing) until `enableSystemLogQuery: true` is configured. Callers also require `nodes/proxy` RBAC, and the API server's kubelet client requires `nodes/log`.

</details>

### Success Criteria

- [ ] Inspected live, followed, tailed, and RFC3339-timestamped logs from `log-generator`.
- [ ] Filtered, counted, excluded routine `INFO` lines, and bounded queries with `--since=30s`.
- [ ] Retrieved `--previous` logs and `Last State` (`exitCode=1`) from `crashy-pod`, distinguishing `.status.phase` from table `STATUS`.
- [ ] Read chronological Events with `kubectl events` and inspected `PodReadyToStartContainers` via JSONPath.
- [ ] Verified `metrics.k8s.io` APIService availability, per-container `kubectl top --containers`, and Kubernetes {{exam-version cka}} per-node `--field-selector`.
- [ ] Bridged file-based logs using a native sidecar (`initContainers` + `restartPolicy: Always`) and verified Kubernetes 1.36+ invalid `-c` reporting. <!-- exam-version-literal: historical 1.36 -->
- [ ] Queried `kubelet` and `containerd` logs via `NodeLogQuery` and confirmed HTTP `406` on a filtered file query.
- [ ] Completed Drills 1–10 and verified Cleanup removed the disposable cluster and private directory.

### Cleanup

Cleanup deletes only this run's kind cluster (removing `logging-lab`, Metrics Server, and every exercise object—including any partial cluster left after Setup created the cluster) and removes the run's private directory under `/tmp`. It verifies that `LOGLAB_CREATED` matches `LOGLAB_CLUSTER` and the suffix of `LOGLAB_DIR`, reads the daemon ID in `docker-id` and the node container ID in `cluster-node-id`, and refuses to delete unless Docker answers from that exact daemon and the cluster's container IDs match `cluster-node-id`. Without that creation note it deletes nothing and says so. Copied alone into a new terminal—or run a second time after finishing—Cleanup prints `Already clean.` and touches nothing.

```bash
loglab_cleanup() {
  local clusters daemon recorded nodes live_nodes extra expected_cluster
  if [[ -z ${LOGLAB_READY:-} && -z ${LOGLAB_CREATED:-} && -z ${LOGLAB_CLUSTER:-} && -z ${LOGLAB_DIR:-} && -z ${LOGLAB_DOCKER_ID:-} ]]; then
    unset loglab_minor loglab_kind_ver LOGLAB_NODE LOGLAB_NODE_ID
    unset -f loglab loglab_watch loglab_wait_match loglab_drop_incomplete
    echo "Already clean."
    return 0
  fi
  [[ -n ${LOGLAB_CREATED:-} && -n ${LOGLAB_CLUSTER:-} && $LOGLAB_CREATED == "$LOGLAB_CLUSTER" && -d ${LOGLAB_DIR:-} && ! -L ${LOGLAB_DIR:-} && -n ${LOGLAB_DOCKER_ID:-} ]] || {
    echo "This session did not record a created lab cluster; nothing removed. If Setup stopped before cluster creation, run loglab_drop_incomplete." >&2
    return 1
  }
  expected_cluster=cka-loglab-$(printf %s "${LOGLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') || return
  if [[ ! $LOGLAB_DIR =~ ^/tmp/cka-loglab\.[[:alnum:]]{8}$ || $LOGLAB_CREATED != "$expected_cluster" ]]; then
    echo "$LOGLAB_DIR and $LOGLAB_CREATED are not a run directory and cluster name Setup made together; nothing removed." >&2
    return 1
  fi
  if ! recorded=$(<"${LOGLAB_DIR:?run Setup first}/docker-id") || [[ -z $recorded || $recorded != "$LOGLAB_DOCKER_ID" ]]; then
    echo "The daemon record $LOGLAB_DIR/docker-id is missing or differs from LOGLAB_DOCKER_ID; nothing removed." >&2
    return 1
  fi
  if ! nodes=$(<"${LOGLAB_DIR:?run Setup first}/cluster-node-id") || [[ -z $nodes ]]; then
    echo "Missing creation record $LOGLAB_DIR/cluster-node-id; refusing to delete $LOGLAB_CREATED." >&2
    return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); switch Docker back to it and run loglab_cleanup again." >&2
    return 1
  fi
  if ! live_nodes=$(docker ps -aq --no-trunc --filter "label=io.x-k8s.kind.cluster=${LOGLAB_CREATED:?this lesson created no cluster}"); then
    echo "Cannot inspect Docker containers for $LOGLAB_CREATED; nothing removed." >&2
    return 1
  fi
  live_nodes=$(printf '%s\n' "$live_nodes" | LC_ALL=C sort)
  if [[ -n $live_nodes && $live_nodes != "$nodes" ]]; then
    echo "Containers for $LOGLAB_CREATED do not match $LOGLAB_DIR/cluster-node-id; refusing to delete." >&2
    return 1
  fi
  if ! KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "${LOGLAB_CREATED:?this lesson created no cluster}" --kubeconfig "${LOGLAB_DIR:?run Setup first}/kubeconfig"; then
    if [[ -e ${LOGLAB_DIR:?run Setup first}/kubeconfig.lock ]] && clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters 2>/dev/null) && ! grep -qx -- "$LOGLAB_CREATED" <<<"$clusters"; then
      echo "Cluster $LOGLAB_CREATED is gone, but a stale $LOGLAB_DIR/kubeconfig.lock blocked kubeconfig cleanup. Confirm no kind process is running, remove $LOGLAB_DIR/kubeconfig.lock, and run loglab_cleanup again." >&2
    fi
    return 1
  fi
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $LOGLAB_DIR until deletion of $LOGLAB_CREATED is confirmed." >&2
    return 1
  fi
  if grep -qx -- "$LOGLAB_CREATED" <<<"$clusters"; then
    echo "kind still lists $LOGLAB_CREATED; run loglab_cleanup again." >&2
    return 1
  fi
  if [[ -d ${LOGLAB_DIR:?run Setup first}/cache ]]; then rm -r -- "${LOGLAB_DIR:?run Setup first}/cache" || return; fi
  rm -f -- "${LOGLAB_DIR:?run Setup first}/kubeconfig" "${LOGLAB_DIR:?run Setup first}/kubeconfig.lock" \
    "${LOGLAB_DIR:?run Setup first}/kind-config.yaml" "${LOGLAB_DIR:?run Setup first}/metrics-server.yaml" &&
    if ! extra=$(find "${LOGLAB_DIR:?run Setup first}" -mindepth 1 -maxdepth 1 ! -name docker-id ! -name cluster-node-id -print -quit) || [[ -n $extra ]]; then
      echo "Cluster is gone, but $LOGLAB_DIR holds extra files (${extra:-unreadable}); move them out and run Cleanup again." >&2
      return 1
    fi &&
    rm -f -- "${LOGLAB_DIR:?run Setup first}/docker-id" "${LOGLAB_DIR:?run Setup first}/cluster-node-id" &&
    rmdir -- "${LOGLAB_DIR:?run Setup first}" || {
      printf '%s\n' "${recorded:?run loglab_cleanup}" > "${LOGLAB_DIR:?run Setup first}/docker-id"
      printf '%s\n' "${nodes:?run loglab_cleanup}" > "${LOGLAB_DIR:?run Setup first}/cluster-node-id"
      false
    } || return
  echo "Removed kind cluster $LOGLAB_CREATED and $LOGLAB_DIR."
  unset LOGLAB_READY LOGLAB_CREATED LOGLAB_CLUSTER LOGLAB_DIR LOGLAB_DOCKER_ID LOGLAB_NODE LOGLAB_NODE_ID loglab_minor loglab_kind_ver
  unset -f loglab loglab_watch loglab_wait_match loglab_drop_incomplete
}
loglab_cleanup && loglab_cleanup
```

If you lose the Bash session before Cleanup finishes, open a new Bash shell and restore the `LOGLAB_DIR=`, `LOGLAB_CLUSTER=`, and `LOGLAB_DOCKER_ID=` lines Setup printed. If you did not save them, inspect `ls -d /tmp/cka-loglab.*`, set `LOGLAB_DIR=/tmp/cka-loglab.<suffix>` to your run directory, derive `LOGLAB_CLUSTER=cka-loglab-$(printf %s "${LOGLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')`, and read the recorded daemon ID from the run directory itself with `LOGLAB_DOCKER_ID=$(<"$LOGLAB_DIR/docker-id")` (never from whatever daemon Docker selects now; leave alone any directory without a `docker-id` file). Then check whether `"$LOGLAB_DIR/cluster-node-id"` exists:

- **If `$LOGLAB_DIR/cluster-node-id` exists:** set `LOGLAB_CREATED=$LOGLAB_CLUSTER` and run the Cleanup block above (it verifies `docker-id` and `cluster-node-id` against Docker before deleting `$LOGLAB_CREATED`, and also cleans up the leftover run directory safely if `$LOGLAB_CREATED` is already absent from `kind get clusters`).
- **If `$LOGLAB_DIR/cluster-node-id` is absent:** Setup stopped before confirming cluster creation; do not delete any cluster from this recovery path—remove only the incomplete directory after verifying `$LOGLAB_DIR/docker-id`.

## Learner check

> A Deployment rollout has two Pods showing `STATUS: CrashLoopBackOff` and one older Pod still `Running`. `kubectl top pods -n NAMESPACE` shows high memory on one surviving Pod, while `kubectl logs deployment/DEPLOY_NAME` prints only a single Pod's startup banner.

Which three commands give you the exact failure evidence across the rollout without mixing current and previous streams, and why can `kubectl top` alone not confirm `OOMKilled`?

## Sources

Kubernetes behavior was verified against the pinned Kubernetes 1.37 documentation (`v1-37.docs.kubernetes.io`), the Kubernetes `v1.37.0` source tree, the Kubernetes 1.36 and 1.37 changelogs, Metrics Server `v0.9.2`, and kind `v0.33.0`. <!-- exam-version-literal: historical 1.36 1.37 --> <!-- exam-version-literal: example 1.37 -->

- [Logging Architecture](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/) — `stdout`/`stderr` capture, `/var/log/pods/`, log rotation (`containerLogMaxSize`, `containerLogMaxFiles`), and streaming sidecar tradeoffs.
- [Sidecar Containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/) — native sidecars (`initContainers` with `restartPolicy: Always`, Stable since Kubernetes 1.33). <!-- exam-version-literal: historical 1.33 -->
- [System Logs (`NodeLogQuery`)](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/system-logs/) — `NodeLogQuery` GA, `nodes/proxy` security boundary, and Linux `journald`/file query syntax.
- [Feature Gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/) — `NodeLogQuery` (Stable 1.36), `PodReadyToStartContainersCondition` (Stable 1.37), `SidecarContainers` (Stable 1.33). <!-- exam-version-literal: historical 1.33 1.36 1.37 -->
- [kubectl logs](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/) and `v1.37.0` source ([`logs.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/logs/logs.go), [`podcmd.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/util/podcmd/podcmd.go), [`kubelet_pods.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go)) — default container selection, invalid `-c` listing, `-l` `--tail=10` default, `--max-log-requests=5`, `--ignore-errors`, `-f` retry behavior, and `validateContainerLogStatus`.
- [kubectl events](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_events/), [Event API (`v1`)](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/cluster-resources/event-v1/), [kube-apiserver](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/) (`--event-ttl=1h0m0s`), and [`events.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/events/events.go) — chronological event sorting across `eventTime`, `series.lastObservedTime`, and `lastTimestamp`.
- [Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/), [Init Containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/init-containers/), [`describe.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/describe/describe.go), [`status/generate.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/status/generate.go), [`kuberuntime/util/util.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/util/util.go), [`printers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go), [`oom_watcher_linux.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/oom/oom_watcher_linux.go), [`image_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/images/image_manager.go), and [`kuberuntime_container.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container.go) — Pod phase vs. `STATUS`, `PodReadyToStartContainers` condition message omission in `describe pod` and sandbox state clues, `SystemOOM` vs. `OOMKilled`, `Pulled` cache hits, `/var/log/containers/` symlinks, and `Killing` event behavior.
- [Resource Metrics Pipeline](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/), [Resource Management for Pods and Containers](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/), [kubectl top pod](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_top/kubectl_top_pod/), [cAdvisor Prometheus metrics](https://github.com/google/cadvisor/blob/master/docs/storage/prometheus.md), [`top.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/top/top.go), [`top_pod.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/top/top_pod.go), [`metrics_printer.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/metricsutil/metrics_printer.go), and [`eviction/helpers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/eviction/helpers.go) — `metrics.k8s.io` discovery, working set vs. OOMKilled, CFS throttling metrics, `--field-selector` RBAC, per-container summation, and `rankMemoryPressure`.
- [Kubelet Configuration (`v1beta1`)](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/), [`defaults.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go), [`kubelet.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go), [`server.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/server/server.go), [`auth.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/server/auth.go), [`proxy.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/node/rest/proxy.go), [`kubelet_server_journal.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_server_journal.go), and [`kubelet_server_journal_linux.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_server_journal_linux.go) — kubelet defaults, `/logs/` `GET`-only and `journalServer` `GET`/`POST` HTTP `405` enforcement, `nodes/proxy` vs. `nodes/log` `403` checks, HTTP `406` validation, 30s deadline, and Linux `journalctl` formatting.
- [Updating a Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#updating-a-deployment) and [Updating Configuration via a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tutorials/configuration/updating-configuration-via-a-configmap/#rollout-configmap-env) — ConfigMap/Secret env updates require a rollout.
- [Debugging Kubernetes Nodes with crictl](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/crictl/), [Debug Pods](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-pods/), and [ServiceAccount Admin](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/).
- [Metrics Server v0.9.2](https://github.com/kubernetes-sigs/metrics-server/releases/tag/v0.9.2), [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), and [Version Skew Policy](https://kubernetes.io/releases/version-skew-policy/#kubectl).
- [Kubernetes v1.36 Release Blog](https://kubernetes.io/blog/2026/04/22/kubernetes-v1-36-release/), [Kubernetes v1.37 Release Blog](https://kubernetes.io/blog/2026/08/26/kubernetes-v1-37-release/), [CHANGELOG-1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md), and [CHANGELOG-1.37](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md). <!-- exam-version-literal: example 1.36 1.37 -->

## Next Module

Continue to [Part 6: Mock Exams](/k8s/cka/part6-mock-exams/) to test these troubleshooting moves under exam-style time pressure.
