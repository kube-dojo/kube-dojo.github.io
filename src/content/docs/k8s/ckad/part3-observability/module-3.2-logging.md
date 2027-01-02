---
revision_pending: false
title: "Module 3.2: Container Logging"
slug: k8s/ckad/part3-observability/module-3.2-logging
sidebar:
  order: 2
lab:
  id: ckad-3.2-logging
  url: https://killercoda.com/kubedojo/scenario/ckad-3.2-logging
  duration: "30 min"
  difficulty: intermediate
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - Essential daily debugging skill for CKAD (Kubernetes {{exam-version ckad}})
>
> **Time to Complete**: 25-30 minutes
>
> **Prerequisites**: [Module 1.3 (Multi-Container Pods)](/k8s/ckad/part1-design-build/module-1.3-multi-container-pods/), basic familiarity with `stdout` and `stderr`

---

## Learning Outcomes

After completing this module, you will be able to:
- **Debug** container failures by choosing the right `kubectl logs` flags for current, previous, selected-container, and label-selected log streams
- **Implement** `stdout`/`stderr` and structured logging patterns that Kubernetes and cluster-level collectors can capture without scraping private container files
- **Diagnose** multi-container, init-container, and sidecar log access by inspecting container names and selecting one stream or all available streams
- **Evaluate** when `kubectl logs`, label selectors, exported excerpts, streaming sidecars, and centralized logging are the right tool for an observability question

## Why This Module Matters

Imagine deploying a small checkout service. The rollout looks green for a minute, and then one replica starts restarting while the other replica keeps answering requests. The Service endpoint list only tells you that one Pod dropped out, and `kubectl describe pod` may show only `Reason: Error` and `Exit Code: 1`. The clue that explains *why* the process died is almost always the last line the application wrote before exiting — which makes a precise `kubectl logs` command your fastest path from symptom to root cause.

Container logs sit closest to application behavior. Metrics tell you that the error rate climbed, traces show which hop slowed down, and Kubernetes events tell you that a container restarted, but logs carry the application's own error message. On the CKAD exam (Kubernetes {{exam-version ckad}}) and during live incidents, you need to pull the exact stream you care about without drowning your terminal in thousands of old lines, without reading the wrong container in a multi-container Pod, and without losing a crashed container's output after a restart.

> **The Flight Recorder Analogy**
>
> Container logs work like an aircraft flight recorder: they capture everything the application writes to `stdout` and `stderr`. Unlike a durable black box, however, Kubernetes keeps only recent local files on the node. If the log rotates past its size cap, the container restarts multiple times, or the Pod is deleted or evicted, older lines are gone unless a separate cluster-level backend already collected them.

## How Kubernetes Captures and Rotates Container Logs

The single most important logging rule in Kubernetes is also the simplest: **applications should write operational logs to `stdout` and `stderr`**, not to private files inside the container filesystem.

Here is the path every line travels in a cluster, as described in the [Kubernetes Logging Architecture](https://kubernetes.io/docs/concepts/cluster-administration/logging/):

```text
Application process
     │
     ▼  writes to stdout / stderr
Container runtime (CRI log format)
     │
     ▼  managed & rotated by kubelet
/var/log/pods/<namespace>_<pod>_<uid>/<container>/0.log
  (symlinked from /var/log/containers/)
     │
     ▼  served through API server -> kubelet
kubectl logs
```

Because the container runtime captures `stdout` and `stderr` automatically, your application does not need to know where node log files live, and you do not need SSH access to the node to debug a Pod. Each container in a Pod gets its own stream under `/var/log/pods/`.

Pause and predict: suppose an application writes every error message to `/var/log/app.log` inside its own container filesystem and prints nothing to `stdout` or `stderr`. What will `kubectl logs` show? Nothing — even while the application is running and `/var/log/app.log` is growing. When a log stream is empty, always separate two possibilities: either the process has had no work to report (a quiet web server with no traffic), or it is writing somewhere `kubectl logs` does not read.

### Local Retention and Rotation Limits

`kubectl logs` is a live troubleshooting tool, not a durable log store. The kubelet enforces strict local limits on every node (documented in [Logging Architecture](https://kubernetes.io/docs/concepts/cluster-administration/logging/) and the [Kubelet Configuration (v1beta1) reference](https://kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/)):

- **Rotation size and count:** The kubelet rotates container logs once a file reaches `containerLogMaxSize` (default `10Mi`) and keeps at most `containerLogMaxFiles` files per container (default `5`), checking every `containerLogMonitorInterval` (default `10s`) with `containerLogMaxWorkers` (default `1`).
- **Latest file only:** `kubectl logs` returns **only the contents of the latest active log file** — never older rotated files. If a container writes 40 MiB and the kubelet rotates at `10Mi`, `kubectl logs` can return at most the current 10 MiB file.
- **One previous instance:** By default, when a container restarts, the kubelet keeps **one** terminated container with its logs. Earlier crashes are overwritten by newer restarts.
- **Pod lifecycle:** If a Pod is deleted or evicted from the node, all of its containers and their node-local logs are removed with it.

Kubernetes provides no native storage backend for cluster-level logs. Production clusters run a separate logging pipeline — most commonly a **node-level logging agent** (a DaemonSet such as Fluent Bit or Fluentd reading `/var/log/containers/` or `/var/log/pods/`) that ships logs to an external backend such as Loki, Elasticsearch, or a cloud logging service.

## Reading Logs from One Pod

When a Pod has a single container, `kubectl logs POD` fetches its entire current active log file. That default (`--tail=-1`) is convenient for a brand-new Pod, but on a long-running service it can dump megabytes into your terminal and scroll the actual error off screen. Start with a bounded window, then widen only if the clue is missing.

```bash
# Last 50 lines (safe first command on a noisy Pod)
kubectl logs checkout-abc12 --tail=50

# Lines from the last 15 minutes, with kubelet UTC timestamps
kubectl logs checkout-abc12 --since=15m --timestamps

# Lines after a fixed RFC3339 timestamp (cannot be combined with --since)
kubectl logs checkout-abc12 --since-time=2026-08-30T10:00:00Z

# Bound by byte size instead of line count
kubectl logs checkout-abc12 --limit-bytes=4096

# Stream live lines as they arrive (Ctrl+C to stop)
kubectl logs checkout-abc12 -f --tail=20
```

Each flag in the [`kubectl logs` reference](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/) answers a specific debugging question:

- **`--tail=N`** limits output to the last `N` lines of the active log file. It is the safest first flag when you do not know how noisy a container is.
- **`--since` vs `--since-time`** filter by time window. Use `--since=15m` right after an alert fires; use `--since-time` (RFC3339 format) when correlating against a fixed rollout or ticket timestamp. You can pass only one of the two in a single command.
- **`--timestamps`** asks the kubelet to prepend its RFC3339 UTC timestamp to every line. Even if the application prints its own date format, kubelet timestamps let you align log lines directly with `kubectl describe pod` events and probe failures.
- **`-f` (`--follow`)** switches from asking "what already happened?" to "what happens next?". Pair `-f` with `--tail=20` so you see recent context without replaying the entire log file first. On a long-running container, press `Ctrl+C` to stop streaming; on a container that exits, `-f` returns automatically when the stream closes.

### Reading a Crashed Container with `--previous`

When a container crashes and Kubernetes restarts it, plain `kubectl logs POD` reads the **new** running instance, which may show only a clean startup banner while it waits to fail again. Pass `--previous` (`-p`) to ask the kubelet for the last terminated container instance instead:

```bash
kubectl logs checkout-abc12 --previous
kubectl logs checkout-abc12 -p -c api
```

Two lifecycle details explain the errors learners often hit with `--previous`:

1. **Before the first restart (`RESTARTS: 0`):** No previous terminated instance exists yet, so `--previous` returns an error (`previous terminated container ... not found`). Read the current logs instead, or wait until `RESTARTS` is at least `1`.
2. **During `CrashLoopBackOff`:** When a container is waiting to restart, `kubectl logs POD` without `--previous` falls back to the last terminated instance, whereas `--previous` reads it explicitly. On some container runtimes (such as `containerd`), querying `--previous` during a brief restart transition can print `unable to retrieve container logs` — check `kubectl get pod POD` and rerun once `STATUS` shows `Running` again, or inspect `Last State` (reason and exit code) in `kubectl describe pod POD`.

> **Warning — Capture logs before deleting or replacing a crashing Pod**
>
> Deleting a crashing Pod, draining its node, or triggering a rollout that replaces it destroys the container's local node log files and its single `--previous` instance. If your cluster does not already forward logs to a durable backend, run `kubectl logs POD --previous` (and redirect any needed excerpt to a file) *before* deleting or recreating the Pod. Treat saved excerpts from production pods with the same care as secrets: container logs can accidentally contain tokens, headers, or user data.

## Multi-Container Pods, Init Containers, and Sidecars

Real Pods often hold more than one container: an init container that validates configuration before startup, a main application container, and a sidecar container that proxies traffic or forwards logs. Every container has its own `stdout` and `stderr` stream.

### What Happens When You Omit `-c`

In Kubernetes {{exam-version ckad}}, running `kubectl logs my-pod` on a multi-container Pod without `-c` does **not** fail with an error. Instead, `kubectl` checks the Pod for the [`kubectl.kubernetes.io/default-container`](https://kubernetes.io/docs/reference/labels-annotations-taints/) annotation. If that annotation is absent, `kubectl` silently falls back to the **first container in `spec.containers`** and prints a single notice to `stderr`:

```text
Defaulted container "app" out of: app, sidecar, init-config (init)
```

That notice is easy to overlook when you are piping output or rushing during an exam. If the actual error was written by `sidecar` or `init-config`, omitting `-c` shows you the wrong container's logs and makes a broken Pod look quiet.

List the container names first whenever you are unsure, then pick the exact stream you want:

```bash
# List regular containers and init containers
kubectl get pod my-pod -o jsonpath='containers={.spec.containers[*].name} init={.spec.initContainers[*].name}{"\n"}'

# Read one named container (works for regular, init, and sidecar containers)
kubectl logs my-pod -c sidecar
kubectl logs my-pod -c init-config

# Survey every container in the Pod (init, regular, and ephemeral) with source prefixes
kubectl logs my-pod --all-containers=true --prefix
```

Note that `--all-containers=true` includes init containers, regular containers, and ephemeral debug containers, and cannot be combined with `-c`. Use `--all-containers=true --prefix` for a quick survey, then switch to `-c NAME` for clean, focused reading. If you own a Pod manifest where one container is almost always the debugging target (for instance, a web app paired with a mesh proxy), add `kubectl.kubernetes.io/default-container: "<name>"` under `metadata.annotations` so bare `kubectl logs` targets it cleanly.

### Init Containers vs Native Sidecar Containers

- **Regular init containers** run to completion before any application container starts ([Init Containers](https://kubernetes.io/docs/concepts/workloads/pods/init-containers/)). You can read their logs with `kubectl logs POD -c INIT_NAME` both while they are failing (when the app container has not even started yet) and after they finish.
- **Native sidecar containers** are declared under `spec.initContainers` with `restartPolicy: Always` — a pattern that became beta by default in Kubernetes v1.29 and graduated to stable in Kubernetes v1.33 ([Sidecar Containers](https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/)). <!-- exam-version-literal: historical 1.29 1.33 --> They start before regular containers and stay running alongside them for the life of the Pod. Just like regular containers, you read them by name with `-c`.

### Bridging File-Only Legacy Apps with a Streaming Sidecar

When you inherit a legacy application that can only write to a file such as `/var/log/billing/app.log` and cannot yet be reconfigured for `stdout`, Kubernetes documents the [streaming sidecar container](https://kubernetes.io/docs/concepts/cluster-administration/logging/#streaming-sidecar-container) pattern. Both containers mount a shared `emptyDir` volume; the application writes to the file, and a lightweight native sidecar tails that file to its own `stdout` so the kubelet and node logging agents can capture it:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: billing-legacy
spec:
  initContainers:
  - name: tail-logs
    image: busybox:1.36
    restartPolicy: Always
    command: ['sh', '-c', 'touch /var/log/billing/app.log && tail -n +1 -f /var/log/billing/app.log']
    volumeMounts:
    - name: varlog
      mountPath: /var/log/billing
  containers:
  - name: billing
    image: busybox:1.36
    command: ['sh', '-c', 'while true; do echo "invoice written" >> /var/log/billing/app.log; sleep 5; done']
    volumeMounts:
    - name: varlog
      mountPath: /var/log/billing
  volumes:
  - name: varlog
    emptyDir: {}
```

Notice `touch` before `tail -n +1 -f`: because a native sidecar starts *before* the main container, creating an empty file first prevents `tail` from crashing before `billing` writes its first line. Treat a streaming sidecar as a temporary bridge — it duplicates disk writes (inside the `emptyDir` and again in the kubelet's container log file) and adds a container to manage. Updating the application to write directly to `stdout`/`stderr` is always cleaner when you control the code.

## Reading Logs Across Replicas and Workloads

Production services run behind Deployments, ReplicaSets, or Jobs with generated Pod names. Copying one Pod name at a time is slow and can mislead you when one replica is healthy and another is failing.

Kubernetes gives you two workload-level ways to read across replicas:

```bash
# 1. Label selector: check which Pods match, then read with prefixes
kubectl get pods -l app=checkout --show-labels
kubectl logs -l app=checkout --prefix --tail=50 --timestamps

# Follow across matching Pods (raise --max-log-requests if more than 5 streams match)
kubectl logs -l app=checkout -f --prefix --max-log-requests=10

# 2. Workload resource directly
kubectl logs deploy/checkout                  # selects ONE Pod
kubectl logs deploy/checkout --all-pods=true  # reads ALL Pods (enables --prefix automatically)
```

Keep three exact `kubectl logs` rules in mind so multi-Pod commands never surprise you ([`kubectl logs` reference](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/)):

1. **Selectors default to `--tail=10`:** Unlike a single Pod (where `--tail` defaults to `-1`, all lines), `kubectl logs -l ...` defaults to **10 lines per container**. If an older error is 25 lines back, you will miss it unless you pass `--tail=-1` or a larger `--tail=N`.
2. **`--max-log-requests` applies to `-f` and fails loudly:** When you **follow (`-f`)** more than one log stream, `kubectl` caps concurrent streams at `--max-log-requests` (default `5`). If your selector matches more than 5 streams (for example, 8 replicas, or 3 replicas with 2 containers each under `--all-containers=true`), `kubectl logs -f` exits with an error telling you to increase `--max-log-requests` — it does not silently watch only part of the fleet. Non-`-f` snapshot queries fetch matching streams sequentially and are not blocked by this limit.
3. **`deploy/NAME` defaults to one Pod:** `kubectl logs deploy/checkout` picks a single Pod from the Deployment. Add `--all-pods=true` when you want every Pod in the Deployment; `--all-pods=true` automatically turns on `--prefix` so each line shows `[pod/<name>/<container>]`.

You cannot combine a label selector (`-l`) with an explicit Pod name in the same command.

## Filtering, Exporting, and Structured Logs

`kubectl logs` intentionally leaves text search and parsing to shell tools and central backends. You can pipe a bounded snapshot into `grep` or redirect it into a file for a ticket:

```bash
# Bound first, then filter with context lines (-B/-A) so you do not lose the lead-in
kubectl logs checkout-abc12 --timestamps --tail=200 | grep -i -C 2 error

# Export a timestamped excerpt before taking disruptive action
kubectl logs checkout-abc12 --timestamps --previous > checkout-crash.log
```

Piping straight into `grep -i error` without context (`-C 2` or reading a short snapshot first) often hides the line right before the failure — such as the target host, config path, or request ID that caused the error.

### Structured Logging for Machines and Humans

Plain-text logs are easy to read in a tiny lab, but brittle to parse at scale. Emitting one JSON object per line to `stdout`/`stderr` gives both humans and log collectors (Fluent Bit, Fluentd, Loki) consistent fields without fragile regular expressions:

**Unstructured:**
```text
2026-08-30 14:22:01 ERROR Connection failed to db-svc:5432 req=9f3a1
```

**Structured (JSON lines):**
```json
{"timestamp":"2026-08-30T14:22:01Z","level":"error","service":"checkout","request_id":"9f3a1","dependency":"db-svc:5432","message":"Connection failed"}
```

Good structured logs depend on discipline, not just braces: keep field names consistent across services, include a `request_id` so one user request can be traced across replicas, choose accurate severity levels (`info`, `warn`, `error`) so alerts stay sharp, and never serialize secrets or raw personal data into log fields.

## Choosing the Right Tool — and Walking Through an Incident

Match the logging tool to the lifecycle and scope of the question you are asking:

| Question | Start With | Add When Needed | Escalate Beyond `kubectl logs` When |
|---|---|---|---|
| What is this one container doing right now? | `kubectl logs POD --tail=50` | `-c CONTAINER`, `--timestamps`, `-f` | The output already rotated past `containerLogMaxSize` |
| Why did this container just restart? | `kubectl logs POD --previous` | `-c CONTAINER`, redirect to file | Multiple restarts overwrote the earlier failure |
| Are all replicas hitting the same error? | `kubectl logs -l app=NAME --prefix --since=30m` | `--tail=50`, `--timestamps`, `--max-log-requests` (with `-f`) | You need cross-service correlation or high-volume search |
| Why won't my app container even start? | `kubectl logs POD -c INIT_NAME` | `--previous` if the init container restarted | Events show scheduling/image/mount failure (`kubectl describe pod`) |
| How do I expose a legacy app's private log file? | Change app to log to `stdout`/`stderr` | Shared `emptyDir` + native streaming sidecar | The sidecar becomes permanent operational debt |
| What happened during yesterday's outage? | Central logging backend | Filter by `service`, `level`, `request_id`, time range | Retention or missing structured fields block the query |

### Worked Walkthrough: The Checkout Incident

Return to the checkout service from the start of the module: two replicas, one restarting, one healthy. Instead of guessing flags, follow five short steps:

1. **Scope the workload:** Run `kubectl get pods -l app=checkout` to confirm which Pods belong to the service and spot the replica with `RESTARTS > 0`.
2. **List container names:** If `READY` shows `1/2` or you see init containers, inspect `spec.containers` and `spec.initContainers` so you never rely on `kubectl`'s default-container fallback by accident.
3. **Inspect the crash before replacing anything:** Run `kubectl logs <restarting-pod> -c api --previous --timestamps` and save the relevant error lines if you need to share them.
4. **Check whether the failure is fleet-wide:** Run `kubectl logs -l app=checkout -c api --prefix --since=15m --tail=50` to see if the healthy replica is logging retries or warnings too.
5. **Preserve the command scope in your handoff:** When sharing an excerpt with teammates, note which Pod, container, and instance (`current` vs `--previous`) it came from so nobody chases the wrong component.

## Common Mistakes

| Mistake | Why It Misleads You | How to Avoid It |
|---|---|---|
| Omitting `-c` on a multi-container Pod | `kubectl logs` does not fail — it prints a stderr notice and silently reads the first container in `spec.containers`, hiding sidecar or init-container errors | Check container names and pass `-c NAME`, or use `--all-containers=true --prefix` for a quick survey |
| Assuming `-l` returns all log lines | With a label selector, `--tail` defaults to `10` lines per container, silently cutting off older errors | Pass `--tail=-1` or an explicit `--tail=N` when querying by label |
| Reading current logs after a restart | The restarted container may print only a clean startup message while the crash reason sits in the terminated instance | Check `RESTARTS` and use `kubectl logs POD --previous` |
| Deleting a crashing Pod before reading logs | Local container logs and the single `--previous` instance disappear when the Pod is deleted | Capture `--previous` logs before deleting or rolling out a replacement |
| Writing application logs only to a container file | The runtime captures `stdout` and `stderr`, not private files inside the container | Configure the app to log to `stdout`/`stderr`, or add a temporary streaming sidecar |
| Expecting `kubectl logs` to show rotated history | `kubectl logs` reads only the latest active log file (default cap `10Mi`), not rotated files | Ship logs to a cluster-level backend for retention and post-incident analysis |

## Quiz

<details><summary>Question 1: Your <code>checkout</code> Pod has restarted twice. <code>kubectl logs checkout</code> prints only a clean startup line from the new container, and you need the error that caused the last exit. What command do you run, and what limit does it have?</summary>

Run `kubectl logs checkout --previous` (adding `-c CONTAINER` if the Pod has multiple containers). Plain `kubectl logs` reads the currently running instance, while `--previous` fetches the immediately prior terminated container from the kubelet. By default, the kubelet keeps only **one** terminated container with its logs, so `--previous` cannot reach back across several older crashes — that requires a cluster-level logging backend.

</details>

<details><summary>Question 2: A Pod named <code>web</code> has two containers in <code>spec.containers</code>: <code>proxy</code> first, then <code>app</code>. You run <code>kubectl logs web</code> without <code>-c</code>. What happens in Kubernetes {{exam-version ckad}}, and how do you inspect <code>app</code> cleanly?</summary>

`kubectl logs web` does **not** return an error. Unless the Pod carries a `kubectl.kubernetes.io/default-container` annotation, `kubectl` defaults to the first container (`proxy`), prints `Defaulted container "proxy" out of: proxy, app` to `stderr`, and outputs `proxy`'s logs. To inspect `app`, run `kubectl logs web -c app`. If `app` is the container your team inspects most often, add the annotation `kubectl.kubernetes.io/default-container: "app"` to the Pod template.

</details>

<details><summary>Question 3: A Deployment has 8 replicas labeled <code>app=checkout</code>. First you run <code>kubectl logs -l app=checkout</code> and notice older lines are missing; then you add <code>-f</code> and the command fails immediately. Explain both behaviors.</summary>

First, when you pass `-l`, `kubectl logs` changes the default `--tail` from `-1` (all lines) to `10` lines per container — pass `--tail=-1` or a larger `--tail=N` to see more history. Second, when following (`-f`) multiple streams, `kubectl` enforces `--max-log-requests` (default `5`) and exits with an error when 8 streams exceed that limit; add `--max-log-requests=8` (or higher) alongside `-f --prefix`.

</details>

<details><summary>Question 4: A legacy service writes every error to <code>/var/log/app.log</code> inside its container, so <code>kubectl logs</code> is empty even though the file is growing. Why does that happen, and what are the two fixes?</summary>

The container runtime and kubelet capture only `stdout` and `stderr`, not arbitrary files inside the container filesystem. The preferred fix is to reconfigure the application to write structured events directly to `stdout` and `stderr`. If you cannot modify the application right away, mount a shared `emptyDir` volume and add a native streaming sidecar (`initContainers` with `restartPolicy: Always`) that tails `/var/log/app.log` to its own `stdout`.

</details>

<details><summary>Question 5: A Pod with an init container named <code>init-db</code> and an app container named <code>api</code> is stuck in <code>Init:CrashLoopBackOff</code>. Why is <code>kubectl logs pod-name -c api</code> unhelpful, and what should you run instead?</summary>

Regular init containers must complete before any regular application container starts, so `api` has not started and has no logs. Inspect the init container's stream with `kubectl logs pod-name -c init-db` (and add `--previous` if `init-db` has restarted and you want the last terminated attempt).

</details>

<details><summary>Question 6: A chatty container wrote 35 MiB of logs since yesterday on a node with default kubelet log rotation. Why does <code>kubectl logs</code> show only the last few megabytes, and why should you not rely on deleting the Pod or exporting local files as an audit trail?</summary>

With default kubelet settings (`containerLogMaxSize: 10Mi`, `containerLogMaxFiles: 5`), the kubelet rotates logs at 10 MiB, and `kubectl logs` returns **only the latest active log file** — not the rotated files. Deleting the Pod removes all of its local container logs from the node, and ad hoc local text files lack centralized retention, search, and access controls. Historical analysis requires a cluster-level logging backend.

</details>

## Hands-On Exercise

In this lab you create a throwaway `kind` practice cluster running Kubernetes {{exam-version ckad}} and practise the exact `kubectl logs` workflows you will use on the CKAD exam and in daily operations. Read the goal and try each task before opening the hidden solution.

### Setup

```bash
kind get clusters            # kubedojo-ckad32 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-ckad32.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-ckad32 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

In another terminal, run the export line first.

### Task 1: Read, tail, and timestamp a single-container Pod

**Goal:** Start a Pod named `log-demo` using `busybox:1.36` that prints `entry-1`, `entry-2`, and so on once per second. Once it has written a few lines, inspect only the last 3 lines, first plain and then with kubelet timestamps.

**Hint:** `kubectl run` can create a single-container Pod in one line with `--command -- sh -c '...'`. Use `--tail=3` and `--timestamps` when reading its logs.

<details><summary>Solution</summary>

```bash
kubectl run log-demo --image=busybox:1.36 --command -- sh -c 'i=1; while true; do echo "entry-$i"; i=$((i+1)); sleep 1; done'
```

</details>

**Check:** Wait a few seconds for `log-demo` to enter `Running` and print several lines, then run:

```bash
kubectl logs log-demo --tail=3
kubectl logs log-demo --timestamps --tail=3
```

You should see three consecutive `entry-N` lines, followed by three lines each beginning with an RFC3339 UTC timestamp (`...Z entry-N`). If the output is empty or returns a `ContainerCreating` error, the Pod is still starting; if the second command lacks leading timestamps, `--timestamps` was omitted.

### Task 2: Inspect a multi-container Pod and its init container

**Goal:** Create a Pod named `multi-log` with an init container `init-config` (prints `init: config loaded`), a first regular container `app` (prints `app: listening on 8080` and sleeps), and a second regular container `sidecar` (prints `sidecar: heartbeat` every 2 seconds). Read the init container, read the sidecar, and survey all three containers with source prefixes.

**Hint:** Use `-c` to name an init container or a regular container, and combine `--all-containers=true` with `--prefix` to see which container emitted each line.

<details><summary>Solution</summary>

```bash
cat <<'EOF' | kubectl apply -f -
apiVersion: v1
kind: Pod
metadata:
  name: multi-log
spec:
  initContainers:
  - name: init-config
    image: busybox:1.36
    command: ['sh', '-c', 'echo "init: config loaded"']
  containers:
  - name: app
    image: busybox:1.36
    command: ['sh', '-c', 'echo "app: listening on 8080"; sleep 3600']
  - name: sidecar
    image: busybox:1.36
    command: ['sh', '-c', 'while true; do echo "sidecar: heartbeat"; sleep 2; done']
EOF
```

</details>

**Check:** Once `multi-log` shows `2/2` Ready, run:

```bash
kubectl logs multi-log -c init-config
kubectl logs multi-log -c sidecar --tail=2
kubectl logs multi-log --all-containers=true --prefix --tail=2
```

You should see `init: config loaded`, two `sidecar: heartbeat` lines, and prefixed output (`[pod/multi-log/init-config]`, `[pod/multi-log/app]`, `[pod/multi-log/sidecar]`) covering all three containers. If you see `Defaulted container "app" out of: ...` with only `app`'s message, `-c` was omitted; if you see `container ... is not valid`, a container name does not match the Pod spec.

### Task 3: Capture logs from a crashed container with `--previous`

**Goal:** Create a Pod named `crasher` using `busybox:1.36` that prints `starting checkout` and `ERROR: payment config missing`, sleeps 20 seconds, and exits with status `1`. Wait for the first restart, confirm `RESTARTS` is at least `1`, and read the logs from the previous terminated instance.

**Hint:** `kubectl run` creates a Pod with `restartPolicy: Always`, so Kubernetes restarts the container automatically after `exit 1`. Read the terminated attempt with `--previous`.

<details><summary>Solution</summary>

```bash
kubectl run crasher --image=busybox:1.36 --command -- sh -c 'echo "starting checkout"; echo "ERROR: payment config missing"; sleep 20; exit 1'
```

</details>

**Check:** Wait about 20 seconds until `kubectl get pod crasher` shows `RESTARTS` of `1` (or higher) and `STATUS` `Running`, then run:

```bash
kubectl get pod crasher
kubectl logs crasher --previous
```

You should see `RESTARTS` at `1` (or more) with `STATUS` `Running`, and `--previous` should print both `starting checkout` and `ERROR: payment config missing`. If `--previous` returns `previous terminated container "crasher" in pod "crasher" not found`, the first 20-second run has not exited yet; if it prints `unable to retrieve container logs`, wait a few seconds for `STATUS` to return to `Running` and rerun.

### Task 4: Read logs across Deployment replicas with selectors and `--all-pods`

**Goal:** Create a Deployment named `web-log` with `2` replicas labeled `app=web-log` where each container prints 15 lines (`host=<hostname> line=1` through `line=15`) and then sleeps. Read all 15 lines from both replicas using `-l` with `--prefix`, and then read the last 2 lines from both replicas via `deploy/web-log --all-pods=true`.

**Hint:** Remember that `-l` defaults to `--tail=10` per container; pass `--tail=-1` to fetch all 15 lines from each Pod.

<details><summary>Solution</summary>

```bash
cat <<'EOF' | kubectl apply -f -
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web-log
spec:
  replicas: 2
  selector:
    matchLabels:
      app: web-log
  template:
    metadata:
      labels:
        app: web-log
    spec:
      containers:
      - name: worker
        image: busybox:1.36
        command: ['sh', '-c', 'i=1; while [ "$i" -le 15 ]; do echo "host=$(hostname) line=$i"; i=$((i+1)); done; sleep 3600']
EOF
```

</details>

**Check:** Once both replicas of `web-log` are Ready, run:

```bash
kubectl logs -l app=web-log --prefix --tail=-1
kubectl logs deploy/web-log --all-pods=true --tail=2
```

The first command should print 30 prefixed lines (`line=1` through `line=15` for each of the two Pods); the second should print 4 prefixed lines (`line=14` and `line=15` from both Pods) with `[pod/web-log-.../worker]` added automatically. If lines `1` through `5` are missing from the selector output, `--tail=-1` was omitted; if `deploy/web-log` shows only one Pod's hostname, `--all-pods=true` was omitted.

### Task 5: Bridge a file-only legacy app with a streaming sidecar

**Goal:** Create a Pod named `legacy-app` with a shared `emptyDir` volume mounted at `/var/log/legacy`. The main container `app` appends `order processed` every 2 seconds to `/var/log/legacy/app.log` without writing to `stdout`. A native sidecar `log-streamer` (under `spec.initContainers` with `restartPolicy: Always`) runs `touch` and `tail -n +1 -f` on that file so Kubernetes captures its lines.

**Hint:** Mount the same `emptyDir` volume in both `log-streamer` and `app`, and initialize the file with `touch` before `tail` because the native sidecar starts before `app`.

<details><summary>Solution</summary>

```bash
cat <<'EOF' | kubectl apply -f -
apiVersion: v1
kind: Pod
metadata:
  name: legacy-app
spec:
  initContainers:
  - name: log-streamer
    image: busybox:1.36
    restartPolicy: Always
    command: ['sh', '-c', 'touch /var/log/legacy/app.log && tail -n +1 -f /var/log/legacy/app.log']
    volumeMounts:
    - name: logs
      mountPath: /var/log/legacy
  containers:
  - name: app
    image: busybox:1.36
    command: ['sh', '-c', 'while true; do echo "order processed" >> /var/log/legacy/app.log; sleep 2; done']
    volumeMounts:
    - name: logs
      mountPath: /var/log/legacy
  volumes:
  - name: logs
    emptyDir: {}
EOF
```

</details>

**Check:** Once `legacy-app` is Ready and has run for a few seconds, run:

```bash
kubectl logs legacy-app -c app
kubectl logs legacy-app -c log-streamer --tail=3
```

`kubectl logs legacy-app -c app` should return no output (because `app` writes only to a file), while `kubectl logs legacy-app -c log-streamer --tail=3` should print three `order processed` lines. If `log-streamer` is empty or crashing, check that both containers share the same `emptyDir` mount path and that `touch` runs before `tail`.

### Challenge: Triage a broken two-replica checkout rollout

**Goal:** Deploy a two-replica Deployment named `checkout` (label `app=checkout`) where each Pod has an init container `init-db` that prints `{"level":"info","msg":"db reachable"}` and a main container `api` that prints `{"level":"error","service":"checkout","msg":"timeout"}`, sleeps 20 seconds, and exits with status `1`. After the first restart, verify the init containers across both replicas, inspect timestamped current logs across both replicas, and save the previous crashed instance's logs from one replica to `checkout-crash.log` before confirming the error line is captured.

**Hint:** Combine `-l app=checkout`, `-c`, `--prefix`, `--timestamps`, and `--previous` (targeting one Pod name via `jsonpath='{.items[0].metadata.name}'`), redirecting the previous output to `checkout-crash.log`.

<details><summary>Solution</summary>

```bash
cat <<'EOF' | kubectl apply -f -
apiVersion: apps/v1
kind: Deployment
metadata:
  name: checkout
spec:
  replicas: 2
  selector:
    matchLabels:
      app: checkout
  template:
    metadata:
      labels:
        app: checkout
    spec:
      initContainers:
      - name: init-db
        image: busybox:1.36
        command: ['sh', '-c', 'echo "{\"level\":\"info\",\"msg\":\"db reachable\"}"']
      containers:
      - name: api
        image: busybox:1.36
        command: ['sh', '-c', 'echo "{\"level\":\"error\",\"service\":\"checkout\",\"msg\":\"timeout\"}"; sleep 20; exit 1']
EOF
```

</details>

**Check:** Wait about 20 seconds until `kubectl get pods -l app=checkout` shows both Pods with `RESTARTS` at least `1` and `STATUS` `Running`, then run:

```bash
kubectl logs -l app=checkout -c init-db --prefix
kubectl logs -l app=checkout -c api --timestamps --prefix --tail=5
kubectl logs "$(kubectl get pods -l app=checkout -o jsonpath='{.items[0].metadata.name}')" -c api --previous > checkout-crash.log && grep '"level":"error"' checkout-crash.log
```

You should see `db reachable` prefixed for both replicas' `init-db` containers, timestamped prefixed JSON error lines for both `api` containers, and the saved `"level":"error"` line printed from `checkout-crash.log`. If the third command fails with `previous terminated container "api" ... not found` or `grep` prints nothing, the Pods have not completed their first 20-second crash cycle yet.

### Cleanup

```bash
kind delete cluster --name kubedojo-ckad32
rm -f "$HOME/kubedojo-ckad32.yaml"
```

## Sources

- [Kubernetes Logging Architecture](https://kubernetes.io/docs/concepts/cluster-administration/logging/)
- [`kubectl logs` reference](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/)
- [Kubelet Configuration (v1beta1) reference](https://kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/)
- [Well-Known Labels, Annotations and Taints (`kubectl.kubernetes.io/default-container`)](https://kubernetes.io/docs/reference/labels-annotations-taints/)
- [Kubernetes Init Containers](https://kubernetes.io/docs/concepts/workloads/pods/init-containers/)
- [Kubernetes Sidecar Containers](https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/)
- [Debug Running Pods](https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/)
- [Kubernetes Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)
- [Kubernetes Labels and Selectors](https://kubernetes.io/docs/concepts/overview/working-with-objects/labels/)

## Next Module

[Module 3.3: Debugging in Kubernetes](../module-3.3-debugging/) - Troubleshoot pods, containers, and cluster issues.
