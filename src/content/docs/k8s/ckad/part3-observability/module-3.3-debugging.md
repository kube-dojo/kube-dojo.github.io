---
revision_pending: false
title: "Module 3.3: Debugging in Kubernetes"
slug: k8s/ckad/part3-observability/module-3.3-debugging
sidebar:
  order: 3
lab:
  id: ckad-3.3-debugging
  url: https://killercoda.com/kubedojo/scenario/ckad-3.3-debugging
  duration: "45 min"
  difficulty: advanced
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - Critical exam skill requiring systematic approach
>
> **Time to Complete**: 45-55 minutes
>
> **Prerequisites**: [Module 3.1 (Probes)](../module-3.1-probes/), [Module 3.2 (Logging)](../module-3.2-logging/)

---

## What You'll Be Able to Do

After completing this module, you will be able to:

- **Diagnose** pod failures using status, events, logs, and describe output.
- **Debug** CrashLoopBackOff, ImagePullBackOff, Pending, and NotReady pod states under time pressure.
- **Troubleshoot** service and pod networking with endpoints, DNS checks, exec, and ephemeral debug containers.
- **Implement** a repeatable debugging workflow that moves from broad symptoms to specific evidence.

## Why This Module Matters

Picture yourself fifteen minutes into a CKAD task: the Deployment exists, the Service has a ClusterIP, and requests still fail. Random commands feel productive because every command prints something new, yet each failure belongs to one of five actors:

1. **The scheduler** decides whether a Pod fits on a node (CPU, memory, labels, taints, unbound volumes).
2. **The kubelet and container runtime** pull the image, mount volumes, resolve ConfigMaps and Secrets, and start the process.
3. **Your application process** runs inside the container, writes logs, and exits with a status code on error.
4. **The probe manager** checks startup, liveness, and readiness; it restarts unhealthy containers or marks unready Pods `Ready: false`.
5. **The EndpointSlice controller, CoreDNS, and kube-proxy** route a Service name and port to Ready backend Pods.

Reading the right actor's evidence in order turns guesswork into a small declarative fix in Kubernetes {{exam-version ckad}}.

## The Evidence Ladder: Read From Outside In

A reliable debugging workflow moves from **broad, read-only cluster state** toward **narrow, in-container inspection** ([Debug Pods](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-pods/)). Each rung either names the fault directly or tells you which rung to climb next.

```text
+-------------------------------------------------------------------+
|                     Kubernetes Evidence Ladder                    |
+-------------------------------------------------------------------+
|                                                                   |
|  1. STATUS        kubectl get pod POD -o wide                     |
|                   -> STATUS, READY, RESTARTS, IP, NODE            |
|                                                                   |
|  2. DESCRIBE &    kubectl describe pod POD                        |
|     EVENTS        kubectl get events --sort-by='.metadata.creationTimestamp'
|                   -> Conditions, Waiting/Last State, Events       |
|                                                                   |
|  3. LOGS          kubectl logs POD [--previous] [-c CONTAINER]    |
|                   -> Application stdout/stderr from current or    |
|                      previous crashed container instance          |
|                                                                   |
|  4. EXEC / DEBUG  kubectl exec POD -- CMD                         |
|                   kubectl debug POD --image=... --target=...      |
|                   -> Inside container: files, processes, sockets  |
|                                                                   |
|  5. SERVICE PATH  kubectl get endpointslices -l kubernetes.io/service-name=SVC
|                   -> Selector, Readiness, targetPort, DNS         |
|                                                                   |
+-------------------------------------------------------------------+
```

Use this ladder as a decision map, not a rigid checklist. If a Pod is unscheduled (`Pending` with `NODE` `<none>`), skip `logs` and `exec` and go straight to `describe`. If it is in `CrashLoopBackOff`, jump to `--previous` logs and `Last State`. If a Service has no ready endpoints, inspect selectors and readiness before testing packets.

Check **object ownership** at the same time: a Deployment owns a ReplicaSet, the ReplicaSet owns Pods, and a Service selects Pods by labels. Patching a Deployment-owned Pod directly is erased by the next rollout, so fix the Deployment template when the spec is wrong and replace standalone Pods only when no controller owns them.

### 1. Status: Classify the Layer First

Start with `kubectl get pod POD -o wide` ([kubectl get](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_get/)) after confirming your current namespace (`kubectl config view --minify -o jsonpath='{..namespace}'`). Five columns immediately narrow the layer:

- **`READY` (`0/1` vs `1/1`)**: counts ready containers in the Pod; confirm the Pod `Ready` condition in `kubectl describe pod` or `Ready: true` in the `EndpointSlice` to verify backend readiness.
- **`STATUS`**: routes to scheduling (`Pending`), image pull (`ErrImagePull` / `ImagePullBackOff`), config (`CreateContainerConfigError`), or crashes (`CrashLoopBackOff`, `OOMKilled`).
- **`RESTARTS`**: separates a startup stall from a repeating crash loop.
- **`NODE` and `IP`**: `<none>` on `NODE` means unscheduled; a missing `IP` points to CNI/sandbox setup.

```bash
kubectl get pod POD -o wide
kubectl get pods -n NAMESPACE
kubectl get pods -w
```

### 2. Describe and Events: Read What Kubernetes Tried to Do

`kubectl describe pod POD` ([kubectl describe](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_describe/)) joins the Pod's declared spec with the cluster's observed state in one screen: node assignment, `Conditions` (`PodScheduled`, `Initialized`, `ContainersReady`, `Ready`), each container's current `State` and `Last State`, mounted volumes, probes, and the `Events` table at the bottom.

Events are emitted by control-plane and node components (scheduler, kubelet, controller-manager), so they explain failures that never reach application logs. To see namespace-wide activity in chronological order, query events directly:

```bash
kubectl describe pod POD
kubectl get events --sort-by='.metadata.creationTimestamp'
kubectl get events --field-selector type=Warning
kubectl get events --field-selector involvedObject.name=POD
```

Prefer `--sort-by='.metadata.creationTimestamp'` over `--sort-by='.lastTimestamp'`. Core `v1` `lastTimestamp` is optional and newer `events.k8s.io/v1` events use `eventTime` (keeping `deprecatedLastTimestamp` only for compatibility), so sorting by `.lastTimestamp` can place events out of order. Sorting by `.metadata.creationTimestamp` orders Event objects reliably by first creation, though repeated occurrences of an older event can still be newer.

Events are not permanent audit logs. By default, `kube-apiserver` retains events for one hour (`--event-ttl=1h0m0s`, [kube-apiserver options](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/)), and deleting a Pod does not preserve its container logs. Capture `describe`, events, and logs **before** deleting or replacing a failing Pod.

### 3. Logs and Termination Messages: Read What the Process Reported

Once `describe` confirms the container actually started, read its logs ([kubectl logs](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/)):

```bash
kubectl logs POD
kubectl logs POD --previous
kubectl logs POD -c CONTAINER
kubectl logs -f POD --tail=50
```

Two rules keep log reading fast and accurate:

1. **Always pass `-c CONTAINER` on multi-container Pods** (including Pods with init containers or sidecars) so you inspect the failing container instead of the first container by default.
2. **Use `--previous` for restarted containers.** While a container is waiting between restarts, ordinary `kubectl logs` can still show the last terminated attempt; once a new instance is `Running`, ordinary logs show only the new attempt, and `--previous` explicitly selects the previous terminated instance once available. When logs are unavailable, read `State` or `Last State` in `kubectl describe pod POD`.

Kubernetes also captures a short **termination message** from each container when it exits ([Determine the Reason for Pod Failure](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/determine-reason-pod-failure/)). By default (`terminationMessagePolicy: File`), the kubelet reads `/dev/termination-log` (`terminationMessagePath`). If you set `terminationMessagePolicy: FallbackToLogsOnError` in the container spec and `/dev/termination-log` is empty on a non-zero exit, Kubernetes automatically copies the final chunk of container logs — up to **2048 bytes or 80 lines**, whichever is smaller — into `.status.containerStatuses[].state.terminated.message` for a currently terminated container (`State` in `kubectl describe pod`) or `.status.containerStatuses[].lastState.terminated.message` after a restart (`Last State`).

Combine application testimony (`logs`) with platform truth (`describe`): if the app logs `config file not found`, check `Mounts` and `Volumes` in `describe` to confirm whether Kubernetes actually mounted the ConfigMap at that path.

## Decode Pod States and Container Exit Evidence

A Pod's high-level `status.phase` is only one of five values — `Pending`, `Running`, `Succeeded`, `Failed`, or `Unknown` ([Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)). The more descriptive words you see in `kubectl get pods` (such as `ImagePullBackOff`, `CreateContainerConfigError`, or `CrashLoopBackOff`) come from container `waiting` or `terminated` reasons. Treat each status as a routing signal to a specific layer:

| Observed Status | Responsible Layer | First Command | Typical Root Causes |
| --- | --- | --- | --- |
| `Pending` | Scheduler or storage / volume mount | `kubectl describe pod POD` | Insufficient CPU/memory, `nodeSelector`/affinity/taint mismatch, unbound PVC, `FailedMount` |
| `ErrImagePull` / `ImagePullBackOff` | Kubelet / container runtime | `kubectl describe pod POD` (Events) | Bad image name or tag, missing `imagePullSecrets`, registry unreachable |
| `CreateContainerConfigError` | Kubelet | `kubectl describe pod POD` (Events) | Missing ConfigMap/Secret or missing key referenced in `env` / `envFrom` |
| `CrashLoopBackOff` | Application or liveness/startup probe | `kubectl logs POD --previous` and `describe` (`Last State`) | App bug, bad command/args, `OOMKilled` (exit `137`), failing liveness or startup probe |
| `Running` (`0/1` Ready) | Readiness/startup probe or app startup | `kubectl describe pod POD` (Probes & Events) | Wrong readiness path/port, app still starting, missing dependency |

### Pending

A `Pending` Pod has been accepted by the API server, but at least one container has not been created and started yet ([Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)). Main-container logs do not exist yet for unscheduled Pods or containers that have never started, so read `Conditions` and `Events` in `kubectl describe pod POD` first (if an init container is running or failed, inspect it with `kubectl logs POD -c INIT_CONTAINER`):

- **Unscheduled (`PodScheduled: False`, `FailedScheduling`):** Compare the event message against node capacity (`kubectl describe node`), node labels (`kubectl get nodes --show-labels`), taints, or PersistentVolumeClaim status (`kubectl get pvc`). A message like `0/1 nodes are available: 1 Insufficient memory` will never clear by restarting the Pod; you must lower the request, adjust placement rules, or add capacity.
- **Scheduled but blocked on volumes (`FailedMount`):** If `NODE` is already assigned and the Pod stays `Pending`, check Events for `FailedMount` — commonly a missing ConfigMap or Secret referenced as a volume without `optional: true`.

Most fields of a Pod's `spec` (such as `nodeSelector`) are immutable after creation, so fixing them on a standalone Pod means deleting and recreating it from the corrected manifest; for a Deployment-owned Pod, patch the Deployment template.

> **Note on in-place resource resize:** Kubernetes {{exam-version ckad}} supports resizing container CPU and memory requests/limits in place via `kubectl patch pod POD --subresource resize ...` when the Pod's QoS class does not change (GA in Kubernetes 1.35; [Resize CPU and Memory Resources assigned to Containers](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/)). <!-- exam-version-literal: historical 1.35 --> For a Deployment-managed workload, update the Deployment template so new Pods keep the change.

### ImagePullBackOff, ErrImagePull, and CreateContainerConfigError

Image pull failures happen before your process ever runs. `ErrImagePull` is the immediate failure from the container runtime, and `ImagePullBackOff` means the kubelet is waiting between retries so it does not flood the registry. Read the exact registry error in `kubectl describe pod POD` Events:

- **Not found / manifest unknown:** wrong image name or tag in the Pod spec.
- **Unauthorized / authentication required:** private registry missing `imagePullSecrets` on the Pod or its ServiceAccount.

Unlike most Pod fields, `spec.containers[*].image` **is mutable** on a standalone Pod, so `kubectl set image pod/POD CONTAINER=NEW_IMAGE` repairs a standalone Pod's image typo in place without deleting the Pod. When a Deployment owns the Pod, always run `kubectl set image deployment/DEPLOY CONTAINER=NEW_IMAGE` so the controller template stays in sync.

`CreateContainerConfigError` looks similar in `kubectl get pods` because the container never starts, but its cause is configuration lookup rather than the registry: a required ConfigMap, Secret, or specific key referenced in `env` or `envFrom` is missing in the Pod's namespace. Once you create the missing ConfigMap or Secret (or fix the name/key), the kubelet automatically retries and starts the container.

### CrashLoopBackOff

`CrashLoopBackOff` is a waiting state, not a root cause. It means the container started, exited, and the kubelet is restarting it with an **exponential back-off delay**: 10 seconds, 20 seconds, 40 seconds, doubling up to a **5-minute (300-second) cap** ([Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)). After a container runs continuously without crashing for **10 minutes**, the kubelet resets the back-off timer (the Pod's `RESTARTS` counter itself keeps its historical count).

To diagnose a crash loop, read **three** pieces of evidence together:

1. **Previous logs:** `kubectl logs POD --previous -c CONTAINER` shows what the failing attempt printed right before exiting.
2. **`Last State` in `kubectl describe pod POD`:** shows the exact `Reason` (`Error`, `OOMKilled`, `Completed`), `Exit Code`, and termination `Message`.
3. **Probe events in `describe`:** `Warning Unhealthy` followed by `Killing` means a probe terminated the container — read the event message to identify whether the startup probe or liveness probe failed, even if the application logs look clean.

Common container exit codes narrow the cause immediately:

| Exit Code | Meaning | What to Check Next |
| --- | --- | --- |
| `0` | Process exited cleanly | Wrong `command`/`args` for a long-running Pod (a server exited instead of staying in the foreground), or use a `Job` instead of a `Deployment` |
| `1` | General application error | `kubectl logs POD --previous` for stack trace, bad config, or missing file |
| `126` / `127` | Command not executable / not found | Typo in `command` path, missing binary in image, or missing execute permission |
| `137` | `128 + 9` (`SIGKILL`) | Check `Last State` `Reason`: if `OOMKilled`, compare memory usage, container limits, and node memory pressure ([Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#node-out-of-memory-behavior)) before raising limits or fixing a memory leak; otherwise check external kills or grace-period expiration |
| `143` | `128 + 15` (`SIGTERM`) | Graceful stop signal — check liveness/startup probe kills, Pod eviction, or rollout termination |

### Running but Not Ready

A Pod whose `STATUS` is `Running` and `READY` is `0/1` has a running container that is not yet ready — it may still be waiting for its startup probe or first readiness probe, or failing its readiness probe ([Configure Liveness, Readiness and Startup Probes](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/)). Readiness is a traffic contract, not a process-liveness contract: the kubelet does **not** restart the container, and by default the EndpointSlice controller marks the endpoint `Ready: false` so ordinary Services exclude it from traffic.

Inspect the probe definitions and Events with `kubectl describe pod POD` before attributing a failure, verify the path, port, and scheme match what the container serves, and confirm the endpoint's `Ready` condition becomes `true` in `kubectl describe endpointslices` after fixing the fault.

## Inspect Inside the Pod: `kubectl exec` and `kubectl debug`

When status, events, and logs confirm the container is running and you need to test a specific hypothesis about the runtime environment — Is the ConfigMap file mounted? Which port is the server listening on? Does `/etc/resolv.conf` point to cluster DNS? — step inside the Pod's namespaces.

> **Warning — Live Pod inspection can mutate workloads and shared storage:** `kubectl exec` runs inside the live container with its mounted volumes and network namespace; writing files or stopping processes there can corrupt persistent data or drop traffic. Ephemeral containers from `kubectl debug` start with their own filesystem (without the target's volume mounts), share the Pod's network namespace, and **cannot be removed or modified** without recreating the Pod ([Ephemeral Containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/ephemeral-containers/)). `kubectl debug --copy-to` clones volumes, containers, and init containers by default, so it can write concurrently to shared persistent storage alongside the live workload ([kubectl debug source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/debug/debug.go)). Deleting a standalone Pod also deletes its local logs permanently. Keep inspection read-only, avoid `--copy-to` on live Pods with writable persistent volumes unless storage is isolated, and apply durable fixes to the owning manifest.

### Using `kubectl exec`

Use `kubectl exec` ([Get a Shell to a Running Container](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/get-shell-running-container/)) to verify one concrete fact at a time, never to hand-edit files inside a container:

```bash
# Single read-only checks
kubectl exec POD -c CONTAINER -- ls -la /etc/config
kubectl exec POD -c CONTAINER -- ps
kubectl exec POD -c CONTAINER -- cat /etc/resolv.conf

# Listening sockets (netstat on BusyBox/Alpine; ss on Debian/Ubuntu)
kubectl exec POD -c CONTAINER -- netstat -tln
kubectl exec POD -c CONTAINER -- ss -tln

# Interactive shell
kubectl exec -it POD -c CONTAINER -- sh
```

If `kubectl exec POD -- sh` fails with `executable file not found in $PATH`, that does not mean the application is broken — many production images are minimal or distroless and omit shells and network tools on purpose. Keep the production image minimal and attach diagnostic tools temporarily with `kubectl debug`.

### Ephemeral Debug Containers (`kubectl debug`)

Ephemeral containers (stable since Kubernetes v1.25; [Ephemeral Containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/ephemeral-containers/)) <!-- exam-version-literal: historical 1.25 --> let you attach a temporary troubleshooting container to a running Pod without restarting the workload or rebuilding its image. Because they are meant strictly for diagnosis, ephemeral containers cannot define `ports`, probes (`livenessProbe`, `readinessProbe`, `startupProbe`), `lifecycle`, or `resources`, are not automatically restarted by the kubelet, and require RBAC permission on the `pods/ephemeralcontainers` subresource (typically `update` or `patch`).

In Kubernetes {{exam-version ckad}}, four `kubectl debug` concepts matter most ([Debug Running Pods](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/), [kubectl debug](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_debug/)):

1. **Process and filesystem inspection (`--target`):** Passing `--target=CONTAINER` requests sharing the target container's **PID namespace** on runtimes that support it (in addition to the Pod's network namespace). Running `ps` shows the application's processes. Because the ephemeral container starts with its **own** root filesystem (for example BusyBox), you read the target container's files through `/proc/<pid>/root/` (for example `/proc/1/root/etc/nginx/nginx.conf`), not at `/` directly.
2. **Debugging profiles (`--profile`):** Starting in Kubernetes v1.36, **`general`** is the default `--profile` (`legacy` is deprecated; [kubectl debug](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_debug/)). <!-- exam-version-literal: historical 1.36 --> For Pod debugging, `general` grants `SYS_PTRACE` so you can inspect target processes and `/proc/<pid>/root` (use `--profile=baseline` or `--profile=restricted` in namespaces enforcing Pod Security Admission).
3. **Reading ephemeral container output:** You can run interactively with `-it`, or non-interactively with `--attach=false --container=NAME -- CMD` and read output later with `kubectl logs POD -c NAME` (just like any regular container).
4. **Copying a crashing Pod (`--copy-to`):** When a Pod crashes too fast to inspect live, `--copy-to=DEBUG_POD` creates a standalone copy where you can override the container command so it stays alive for inspection. Remember that a copied Pod gets its **own** network namespace (so it cannot inspect the original Pod's listening sockets) and copies volumes by default.

```bash
# Attach a debug container sharing the target's PID and network namespaces
kubectl debug POD -it --image=busybox:1.36 --target=app

# Non-interactive diagnostic command (read output via kubectl logs POD -c debugger)
kubectl debug POD --image=busybox:1.36 --target=app --container=debugger --attach=false -- \
  sh -c 'ps; head -n 5 /proc/1/root/etc/nginx/nginx.conf'

# Copy a crashing Pod and override its command so it stays alive for inspection
kubectl debug POD -it --copy-to=debug-copy --container=app -- sh
```

When you only need a namespace-level DNS or HTTP comparison — or when cluster RBAC blocks `pods/ephemeralcontainers` — use a temporary one-off Pod in the same namespace instead (keep in mind that NetworkPolicies can also select Pod labels, so test from the failing client itself when diagnosing policy or short-name issues; [kubectl run](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_run/)):

```bash
kubectl run diag --image=busybox:1.36 --rm -i --restart=Never -- \
  wget -qO- --timeout=5 http://SERVICE.NAMESPACE.svc.cluster.local
```

Always include `--restart=Never` with `--rm` so Kubernetes creates a one-shot Pod and deletes it when the command exits, and never attach labels to a diagnostic Pod that match a live Service's selector.

## Trace Services From Selector to EndpointSlice to DNS

Service outages are relationship problems before they are packet problems ([Debug Services](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/)). Think of a Service as a four-link chain:

1. **Selector:** Do the Service's `spec.selector` labels match the target Pods' `metadata.labels`?
2. **Readiness:** Are the matched Pods `Ready` so the EndpointSlice controller publishes their IPs as ready backends?
3. **Port mapping:** Does the Service's `targetPort` match the port the container process is actually listening on?
4. **Client path:** Can a client in the failing namespace resolve the Service DNS name and reach the Service IP (no DNS scope error or blocking `NetworkPolicy`)?

Check the links in that exact order and fix the first broken link before testing deeper layers.

### 1. Check `EndpointSlices` First

In Kubernetes {{exam-version ckad}}, **`discovery.k8s.io/v1` `EndpointSlice`** is the standard API for Service backends ([EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/)). The legacy core `v1 Endpoints` API was deprecated in Kubernetes v1.33, so `kubectl get endpoints` emits `Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice`. <!-- exam-version-literal: historical 1.33 --> Filter EndpointSlices by the automatic `kubernetes.io/service-name` label:

```bash
kubectl get svc SERVICE -o wide
kubectl get endpointslices -l kubernetes.io/service-name=SERVICE
kubectl describe endpointslices -l kubernetes.io/service-name=SERVICE
```

Look at two fields right away:

- **`ENDPOINTS` / `Addresses`:** `kubectl get endpointslices` lists matching Pod addresses regardless of readiness and prints `<unset>` when the list is empty (for example, on a selector mismatch). A Service with zero endpoints still gets a valid ClusterIP — a ClusterIP proves the Service object exists, not that any backend can answer.
- **`PORTS` and `Conditions.Ready`:** `kubectl describe endpointslices` shows whether each endpoint IP has `Ready: true` or `Ready: false` and which backend port (`targetPort`) traffic will be sent to.

If `ENDPOINTS` shows `<unset>`, compare the Service's selector with actual Pod labels; if addresses are listed, inspect `Ready` in `kubectl describe endpointslices` and Pod readiness:

```bash
kubectl describe svc SERVICE | grep Selector
kubectl get pods --show-labels
```

### 2. Test DNS and Connectivity From the Right Namespace

Once the `EndpointSlice` lists ready Pod IPs and the expected `targetPort`, prefer testing the failing client's actual hostname from that client itself. When the client lacks tools, a temporary Pod in the same namespace gives a namespace-level comparison (remember that NetworkPolicies can select Pod labels as well as namespaces, and an absolute FQDN does not test short-name search-domain resolution):

```bash
# DNS check (absolute FQDN with trailing dot and -type=A)
kubectl run dns-check --image=busybox:1.36 --rm -i --restart=Never -- \
  nslookup -type=A SERVICE.NAMESPACE.svc.cluster.local.

# HTTP check against the Service
kubectl run http-check --image=busybox:1.36 --rm -i --restart=Never -- \
  wget -qO- --timeout=5 http://SERVICE.NAMESPACE.svc.cluster.local
```

The trailing dot makes the name absolute (skipping `/etc/resolv.conf` search-domain expansion), and `-type=A` requests the IPv4 ClusterIP cleanly.

If DNS resolves to the Service's ClusterIP and the `EndpointSlice` lists ready Pod IPs on the right port, yet `wget` returns `Connection refused`, the container is not listening on `targetPort` (or is bound only to `127.0.0.1` instead of `0.0.0.0`). If `wget` times out instead of refusing immediately, check `NetworkPolicy` rules and Pod readiness.

## Worked Exam Scenarios

What each walkthrough **skips** is what saves time under CKAD pressure:

- **Pod won't start (unscheduled `Pending` or `ImagePullBackOff`):** skip main-container `logs` and `exec`. Run `kubectl get pod broken-pod -o wide` and `kubectl describe pod broken-pod`. Fix `FailedScheduling` via requests or placement rules; fix `ErrImagePull`/`ImagePullBackOff` via image reference or `imagePullSecrets`.
- **Pod keeps crashing (`CrashLoopBackOff`):** skip Service checks first. Run `kubectl logs crashing-pod --previous` and `kubectl describe pod crashing-pod` (`Last State` and probe events). For `OOMKilled` (`137`), compare usage, limits, and node pressure; for `Unhealthy` + `Killing`, read the event message to fix the failing startup or liveness probe; for exit `1`, fix config or `command`/`args`.
- **Service is unreachable:** skip `exec` until backends exist. Run `kubectl get endpointslices -l kubernetes.io/service-name=myservice` and `kubectl describe endpointslices -l kubernetes.io/service-name=myservice`. `<unset>` with mismatched labels -> patch the Service selector; listed IPs with `Ready: false` -> fix `readinessProbe`; `Ready: true` with `Connection refused` -> check `targetPort` against the container's listening port.

## Quiz

<details>
<summary>Question 1: A Pod is stuck in <code>Pending</code>, and <code>kubectl describe pod</code> shows <code>0/1 nodes are available: 1 Insufficient cpu</code>. Why are container logs useless here, and what is the smallest fix?</summary>

No container has been scheduled or created yet, so there is no container runtime instance or log stream to read. Deleting and recreating the same manifest will produce the same `FailedScheduling` decision. The smallest fix is to lower the Pod's CPU request (or the Deployment template's CPU request) to fit available node capacity, or free/add cluster capacity.

</details>

<details>
<summary>Question 2: Pod <code>api-server</code> is in <code>CrashLoopBackOff</code> with <code>RESTARTS: 4</code>. <code>kubectl logs api-server</code> prints only a startup banner. What two commands give you the real failure evidence?</summary>

Run `kubectl logs api-server --previous` to read stdout/stderr from the terminated attempt, and `kubectl describe pod api-server` to inspect `Last State` (`Reason`, `Exit Code`, and termination `Message`) alongside any `Unhealthy` / `Killing` probe events. Read the event message to distinguish a failing liveness probe from a failing startup probe, and for `Exit Code: 137` with `Reason: OOMKilled`, compare memory usage, container limits, and node memory pressure before deciding whether to increase memory limits or fix an application leak.

</details>

<details>
<summary>Question 3: Why does sorting namespace events with <code>--sort-by='.metadata.creationTimestamp'</code> beat <code>--sort-by='.lastTimestamp'</code> on Kubernetes {{exam-version ckad}}?</summary>

Core `v1` `lastTimestamp` is optional and newer `events.k8s.io/v1` events populate `eventTime` (with `deprecatedLastTimestamp` only for compatibility), so sorting by `.lastTimestamp` can place events out of order. Sorting by `.metadata.creationTimestamp` orders Event objects reliably by first creation — note that a recurring event's latest occurrence can still be newer than a freshly created object, and events expire after one hour by default (`--event-ttl=1h0m0s`).

</details>

<details>
<summary>Question 4: Users cannot reach Service <code>orders-svc</code>. Its Pods are <code>Running</code>, and you run <code>kubectl get endpointslices -l kubernetes.io/service-name=orders-svc</code>. What is the difference between seeing <code>&lt;unset&gt;</code> under <code>ENDPOINTS</code> versus seeing Pod IPs listed there?</summary>

`<unset>` means the `EndpointSlice` has no endpoints at all, which points first to a selector mismatch between `orders-svc`'s `spec.selector` and the Pods' `metadata.labels` (`kubectl describe svc orders-svc` vs `kubectl get pods --show-labels`). Because `kubectl get endpointslices` lists matching Pod IPs regardless of readiness, seeing Pod IPs means the selector matches — run `kubectl describe endpointslices` to check whether each endpoint's `Ready` condition is `true` or `false` (pointing to a failing readiness probe or unsatisfied readiness gate) and confirm the backend port.

</details>

<details>
<summary>Question 5: You need to inspect a distroless container named <code>app</code> inside a running Pod without restarting it. You run <code>kubectl debug mypod -it --image=busybox:1.36 --target=app</code>. Why can you see <code>app</code>'s processes with <code>ps</code>, yet <code>ls /etc/nginx</code> shows "No such file or directory"?</summary><!-- exam-version-literal: example 1.36 -->

`--target=app` requests sharing the `app` container's PID namespace on supporting runtimes (and the Pod's network namespace), so `ps` lists `app`'s processes. However, the ephemeral container runs with its own root filesystem (`busybox:1.36`), not `app`'s filesystem. To inspect `app`'s files, look under `/proc/<pid>/root/` (for example `/proc/1/root/etc/nginx`), which Kubernetes {{exam-version ckad}}'s default `--profile=general` (`SYS_PTRACE`) allows. Remember also that ephemeral containers remain in `spec.ephemeralContainers` until the Pod is recreated.

</details>

<details>
<summary>Question 6: A Deployment's Pod is stuck in <code>CreateContainerConfigError</code>, and its Service points to <code>targetPort: 8080</code> while the container listens on port <code>80</code>. In what order should you fix these two faults, and how do you verify each layer?</summary>

Follow the evidence ladder from the workload outward. First inspect `kubectl describe pod` Events to find the missing ConfigMap or Secret causing `CreateContainerConfigError`, create it, and verify the Deployment rolls out to `1/1 Running` (`kubectl rollout status`). Next inspect the Service's `EndpointSlice` (`kubectl get endpointslices -l kubernetes.io/service-name=...`), see port `8080`, patch the Service `targetPort` to `80`, and confirm an in-cluster HTTP request to the Service succeeds.

</details>

## Hands-On Exercise

Practise the full debugging workflow on a private Kubernetes {{exam-version ckad}} `kind` cluster using plain `kubectl`.

**Requirements:** Docker, `kind` (v0.33.0+, [kind Quick Start](https://kind.sigs.k8s.io/docs/user/quick-start/)), and `kubectl` within one minor of Kubernetes {{exam-version ckad}} ([Version Skew Policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl)). Predict each failure layer before opening the Solution. After patching a Service, wait a few seconds for the `EndpointSlice` and Service proxy to converge and re-run a Check once before diagnosing a persistent failure.

### Setup

Create a dedicated practice cluster with its own kubeconfig file. In another terminal, run the export line first.

```bash
kind get clusters            # kubedojo-ckad33 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-ckad33.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-ckad33 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

### Task 1: Diagnose and fix `Pending` and `ImagePullBackOff` pods

Create namespace `debug-lab`, switch your context to it, and deploy two failing Pods:

```bash
kubectl create namespace debug-lab
kubectl config set-context --current --namespace=debug-lab
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: { name: broken-img }
spec: { containers: [{ name: app, image: nginx:does-not-exist-ckad33 }] }
---
apiVersion: v1
kind: Pod
metadata: { name: broken-mem }
spec: { containers: [{ name: app, image: nginx:1.27-alpine, resources: { requests: { memory: 999Gi } } }] }
EOF
```

**Goal:** Classify both Pods with `kubectl get pods -o wide` and sorted Warning events (confirming why logs cannot help yet). Repair `broken-img` in place to `nginx:1.27-alpine`, replace `broken-mem` with a `64Mi` memory request, and wait until both Pods are `Ready`.

<details>
<summary>Hint</summary>

`spec.containers[*].image` is mutable on a standalone Pod (`kubectl set image`). In this task you replace `broken-mem` with a corrected `64Mi` manifest (in-place `--subresource resize` also works when the Pod's QoS class stays the same).

</details>

<details>
<summary>Solution</summary>

```bash
kubectl get pods -o wide
kubectl get events --sort-by='.metadata.creationTimestamp' --field-selector type=Warning
kubectl set image pod/broken-img app=nginx:1.27-alpine
kubectl delete pod broken-mem
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: { name: broken-mem }
spec: { containers: [{ name: app, image: nginx:1.27-alpine, resources: { requests: { memory: 64Mi } } }] }
EOF
kubectl wait --for=condition=Ready pod/broken-img pod/broken-mem --timeout=120s
```

</details>

**Check:**

```bash
kubectl get pod broken-img broken-mem -o wide
kubectl get pod broken-img broken-mem -o jsonpath='{range .items[*]}{.metadata.name} image={.spec.containers[0].image} mem={.spec.containers[0].resources.requests.memory}{"\n"}{end}'
```

Expect both Pods `1/1 Running` with a node and IP assigned, `broken-img image=nginx:1.27-alpine mem=`, and `broken-mem image=nginx:1.27-alpine mem=64Mi`. A wrong result leaves either Pod `Pending` or `ImagePullBackOff`, or shows `0/1` ready.

### Task 2: Debug `CrashLoopBackOff` with previous logs and `Last State`

Deploy a Pod that runs for 15 seconds before exiting with a missing-configuration error and recording its final log lines as its termination message:

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: { name: crash-app }
spec:
  containers:
  - { name: app, image: busybox:1.36, terminationMessagePolicy: FallbackToLogsOnError, command: [sh, -c, 'echo "Starting app..."; sleep 15; echo "FATAL: missing /etc/app/config.yaml"; exit 1'] }
EOF
```

**Goal:** Wait for `crash-app` to restart at least once, read its failure from both `kubectl logs --previous` and `Last State` in `kubectl describe pod`, then create ConfigMap `app-cfg` (`config.yaml=mode=prod`), replace `crash-app` so it mounts `app-cfg` at `/etc/app` and stays running after verifying `/etc/app/config.yaml`, and wait until it is `Ready`.

<details>
<summary>Hint</summary>

`FallbackToLogsOnError` copies the final error line into `Last State` `Message` alongside `Exit Code: 1`. Mount `app-cfg` read-only at `/etc/app` and check for `mode=prod` in `/etc/app/config.yaml` before `sleep 3600`.

</details>

<details>
<summary>Solution</summary>

Wait until `RESTARTS` reaches at least `1` (watch with `kubectl get pod crash-app -w`, or wait for the first terminated attempt with `kubectl wait` below) before reading `--previous` logs and replacing the Pod:

```bash
kubectl wait --for=jsonpath='{.status.containerStatuses[0].lastState.terminated.reason}' pod/crash-app --timeout=120s
kubectl logs crash-app --previous
kubectl describe pod crash-app | grep -A8 "Last State"
kubectl create configmap app-cfg --from-literal=config.yaml='mode=prod'
kubectl delete pod crash-app
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: { name: crash-app }
spec:
  containers:
  - { name: app, image: busybox:1.36, command: [sh, -c, 'grep -qx "mode=prod" /etc/app/config.yaml && echo "Config loaded" && sleep 3600'], volumeMounts: [{ name: cfg, mountPath: /etc/app, readOnly: true }] }
  volumes: [{ name: cfg, configMap: { name: app-cfg } }]
EOF
kubectl wait --for=condition=Ready pod/crash-app --timeout=120s
```

</details>

**Check:**

```bash
kubectl get pod crash-app
kubectl exec crash-app -- cat /etc/app/config.yaml
kubectl get pod crash-app -o jsonpath='{.spec.volumes[0].configMap.name}{"\n"}'
```

Expect `crash-app` in `1/1 Running` with `0` restarts, `/etc/app/config.yaml` printing `mode=prod`, and volume source `app-cfg` (if you used the solution command, `kubectl logs crash-app` also prints `Config loaded`). A wrong result shows `CrashLoopBackOff`, a non-zero restart count, missing `mode=prod`, or no `app-cfg` volume.

### Task 3: Inspect with `kubectl exec` and attach an ephemeral `kubectl debug` container

**Goal:** Start Pod `web-target` (`nginx:1.27-alpine`, port `80`), verify NGINX directly with `kubectl exec`, then attach a non-interactive ephemeral container named `debugger` (`busybox:1.36`, `--target=web-target`) that proves shared PID namespace (`ps`), target filesystem inspection via `/proc/1/root/etc/nginx/nginx.conf`, and shared Pod network namespace (`wget` against `127.0.0.1`).

<details>
<summary>Hint</summary>

Use `kubectl debug web-target --image=busybox:1.36 --target=web-target --container=debugger --attach=false -- sh -c '...'` and inspect its output with `kubectl logs web-target -c debugger`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl run web-target --image=nginx:1.27-alpine --port=80
kubectl wait --for=condition=Ready pod/web-target --timeout=120s
kubectl exec web-target -- nginx -v
kubectl debug web-target --image=busybox:1.36 --target=web-target --container=debugger --attach=false -- sh -c 'ps; head -n 3 /proc/1/root/etc/nginx/nginx.conf; wget -qO- http://127.0.0.1 | grep "<title>"'
```

</details>

**Check:**

```bash
kubectl logs web-target -c debugger
kubectl get pod web-target -o jsonpath='{.spec.ephemeralContainers[0].name} -> {.spec.ephemeralContainers[0].targetContainerName}{"\n"}'
```

Expect `debugger` logs showing `nginx: master process`, `user  nginx;` from `/proc/1/root/etc/nginx/nginx.conf`, and `<title>Welcome to nginx!</title>`, plus `debugger -> web-target`. A wrong result prints `Permission denied` or `No such file` on `/proc/1/root`, or leaves `ephemeralContainers` empty. (If `debugger` is still starting on a slow pull, wait a second and re-run `kubectl logs`.)

### Task 4: Fix a Service selector mismatch with `EndpointSlices` and DNS

Deploy a healthy backend Pod and a Service whose selector does not match it:

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: { name: api-backend, labels: { app: api-backend } }
spec: { containers: [{ name: nginx, image: nginx:1.27-alpine, ports: [{ containerPort: 80 }] }] }
---
apiVersion: v1
kind: Service
metadata: { name: api-svc }
spec: { selector: { app: api-wrong }, ports: [{ port: 80, targetPort: 80 }] }
EOF
kubectl wait --for=condition=Ready pod/api-backend --timeout=120s
```

**Goal:** Confirm `api-svc` has no endpoints using `EndpointSlices`, compare Pod labels against the Service selector, patch `api-svc` to select `app: api-backend`, and verify DNS resolution and HTTP connectivity from `crash-app` inside `debug-lab`.

<details>
<summary>Hint</summary>

Query `kubectl get endpointslices -l kubernetes.io/service-name=api-svc` instead of the deprecated `v1 Endpoints` API, and use `nslookup -type=A api-svc.debug-lab.svc.cluster.local.` with BusyBox.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl get endpointslices -l kubernetes.io/service-name=api-svc
kubectl get pod api-backend --show-labels
kubectl get svc api-svc -o wide
kubectl patch svc api-svc -p '{"spec":{"selector":{"app":"api-backend"}}}'
```

</details>

**Check:**

```bash
kubectl get endpointslices -l kubernetes.io/service-name=api-svc
kubectl exec crash-app -- nslookup -type=A api-svc.debug-lab.svc.cluster.local.
kubectl exec crash-app -- sh -c 'wget -qO- --timeout=5 http://api-svc.debug-lab.svc.cluster.local | grep "<title>"'
```

Expect `api-svc`'s `EndpointSlice` to list `api-backend`'s Pod IP, `nslookup` to return `api-svc`'s ClusterIP, and `wget` to print `<title>Welcome to nginx!</title>`. A wrong result keeps showing `<unset>` in `ENDPOINTS` or times out on `wget`.

### Task 5: Fix a `Running` but `NotReady` Deployment

Deploy a two-replica Deployment with a broken readiness probe path and its Service:

```bash
kubectl apply -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata: { name: web-app }
spec:
  replicas: 2
  selector: { matchLabels: { app: web-app } }
  template:
    metadata: { labels: { app: web-app } }
    spec: { containers: [{ name: nginx, image: nginx:1.27-alpine, readinessProbe: { httpGet: { path: /missing-health, port: 80 }, periodSeconds: 2, failureThreshold: 1 } }] }
---
apiVersion: v1
kind: Service
metadata: { name: web-app-svc }
spec: { selector: { app: web-app }, ports: [{ port: 80, targetPort: 80 }] }
EOF
```

**Goal:** Confirm both Pods are `Running` yet `0/1` Ready, inspect the `Readiness` probe and `Unhealthy` events, patch Deployment `web-app` so its readiness probe requests `/`, and wait for the rollout to finish.

<details>
<summary>Hint</summary>

Patch `/spec/template/spec/containers/0/readinessProbe/httpGet/path` on the **Deployment**, not on individual Pods, so the ReplicaSet replaces the Pods cleanly.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl get pods -l app=web-app
kubectl describe pod -l app=web-app | grep "Readiness:"
kubectl get events --field-selector reason=Unhealthy --sort-by='.metadata.creationTimestamp'
kubectl patch deployment web-app --type='json' -p='[{"op":"replace","path":"/spec/template/spec/containers/0/readinessProbe/httpGet/path","value":"/"}]'
kubectl rollout status deployment/web-app --timeout=120s
```

</details>

**Check:**

```bash
kubectl get deploy web-app -o jsonpath='{.spec.template.spec.containers[0].readinessProbe.httpGet.path}{"\n"}'
kubectl describe endpointslices -l kubernetes.io/service-name=web-app-svc
```

Expect `/` for the Deployment readiness probe path and two endpoints with `Ready: true` on port `80` in `web-app-svc`'s `EndpointSlice` (old terminating Pods may briefly appear with `Ready: false` until they finish shutting down). A wrong result still shows `/missing-health` or leaves fewer than two `Ready: true` endpoints.

### Challenge: Triage an unreachable Deployment with two layered faults

Deploy `checkout` and `checkout-svc`, which fail for two independent reasons:

```bash
kubectl apply -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata: { name: checkout }
spec:
  replicas: 1
  selector: { matchLabels: { app: checkout } }
  template:
    metadata: { labels: { app: checkout } }
    spec: { containers: [{ name: nginx, image: nginx:1.27-alpine, env: [{ name: APP_MODE, valueFrom: { configMapKeyRef: { name: checkout-cfg, key: mode } } }] }] }
---
apiVersion: v1
kind: Service
metadata: { name: checkout-svc }
spec: { selector: { app: checkout }, ports: [{ port: 80, targetPort: 8080 }] }
EOF
```

**Goal:** Follow the evidence ladder from the Pod outward until `http://checkout-svc.debug-lab.svc.cluster.local` serves NGINX's welcome page. Fix the workload startup fault first, confirm the Deployment becomes `1/1 Running`, then inspect and repair the Service fault.

<details>
<summary>Hint</summary>

`kubectl describe pod -l app=checkout` reveals a `CreateContainerConfigError` for a missing ConfigMap. Once `checkout` is `1/1 Running`, compare `checkout-svc`'s `targetPort` with the port NGINX actually listens on (`80`).

</details>

<details>
<summary>Solution</summary>

```bash
kubectl get pods -l app=checkout
kubectl describe pod -l app=checkout | grep -E "Reason:|Message:|Warning"
kubectl create configmap checkout-cfg --from-literal=mode=prod
kubectl rollout status deployment/checkout --timeout=120s
kubectl describe svc checkout-svc
kubectl patch svc checkout-svc -p '{"spec":{"ports":[{"port":80,"targetPort":80}]}}'
```

</details>

**Check:**

```bash
kubectl get endpointslices -l kubernetes.io/service-name=checkout-svc
kubectl exec crash-app -- sh -c 'wget -qO- --timeout=5 http://checkout-svc.debug-lab.svc.cluster.local | grep "<title>"'
```

Expect `checkout-svc`'s `EndpointSlice` to show port `80` with the `checkout` Pod IP, and `wget` to print `<title>Welcome to nginx!</title>`. A wrong result keeps showing port `8080` in the `EndpointSlice`, `Connection refused`, or a Pod still waiting in `CreateContainerConfigError`.

### Cleanup

Remove the practice cluster and its kubeconfig file when you finish:

```bash
kind delete cluster --name kubedojo-ckad33
rm -f "$HOME/kubedojo-ckad33.yaml"
```

## Sources

- [Debug Pods (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-pods/) — outside-in workflow for Pending, CrashLoopBackOff, and ImagePullBackOff pods. <!-- exam-version-literal: example 1.37 -->
- [Debug Running Pods (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/) — `kubectl logs`, `kubectl exec`, ephemeral containers (`--target`), `--copy-to`, and debugging profiles. <!-- exam-version-literal: example 1.37 -->
- [Ephemeral Containers (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/ephemeral-containers/) — immutability, disallowed fields (`ports`, probes, `resources`), and `pods/ephemeralcontainers` RBAC. <!-- exam-version-literal: example 1.37 -->
- [Pod Lifecycle (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/) — Pod phases, container states, and CrashLoopBackOff exponential back-off (10s to 5m cap, 10m reset). <!-- exam-version-literal: example 1.37 -->
- [Determine the Reason for Pod Failure (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/determine-reason-pod-failure/) — `terminationMessagePath` (`/dev/termination-log`) and `FallbackToLogsOnError` (2048 bytes / 80 lines). <!-- exam-version-literal: example 1.37 -->
- [Debug Services (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/) and [EndpointSlices (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/) — Service selector, EndpointSlice inspection, and `v1 Endpoints` deprecation. <!-- exam-version-literal: example 1.37 -->
- [Configure Liveness, Readiness and Startup Probes (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/) — readiness gating versus liveness restarts. <!-- exam-version-literal: example 1.37 -->
- [Resize CPU and Memory Resources assigned to Containers (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/) — in-place resize via `--subresource resize`. <!-- exam-version-literal: example 1.37 -->
- [kubectl Reference: `debug`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_debug/), [`logs`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/), [`describe`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_describe/), [`get`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_get/), [`run`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_run/), and [kube-apiserver `--event-ttl`](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/) (Kubernetes v1.37). <!-- exam-version-literal: example 1.37 -->
- [Kubernetes `v1.37.0` `kubectl debug` source (`debug.go`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/debug/debug.go) — `--copy-to` volume/container cloning and `--profile` defaults.
- [Node-pressure Eviction (Kubernetes v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#node-out-of-memory-behavior) — node-wide OOM behavior versus container memory limits. <!-- exam-version-literal: example 1.37 -->
- [kind `v0.33.0` Release Notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) and [kind Quick Start](https://kind.sigs.k8s.io/docs/user/quick-start/) — pinned node image digest for `v1.37.0`.

## Next Module

[Module 3.4: Monitoring Applications](../module-3.4-monitoring/) — monitor application health and resource usage across your cluster.
