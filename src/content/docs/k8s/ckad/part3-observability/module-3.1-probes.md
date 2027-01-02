---
citations_verified: true
title: "Module 3.1: Application Probes"
slug: k8s/ckad/part3-observability/module-3.1-probes
sidebar:
  order: 1
lab:
  id: ckad-3.1-probes
  url: https://killercoda.com/kubedojo/scenario/ckad-3.1-probes
  duration: "30 min"
  difficulty: intermediate
  environment: kubernetes
---

> **Complexity**: `[MEDIUM]` - Critical exam topic with production consequences and multiple configuration trade-offs
>
> **Time to Complete**: 45-60 minutes
>
> **Prerequisites**: Basic Pod and Deployment manifests, basic Service routing, and comfort reading Pod events with `kubectl describe`

---

## Learning Outcomes

After completing this module, you will be able to demonstrate probe design and evaluation with enough confidence to pass CKAD exam questions and defend production incident triage decisions using kubelet behavior signals:

- **Design** liveness, readiness, and startup probe configurations that match an application's startup behavior, dependency model, and failure modes.
- **Compare** HTTP, TCP, exec, and gRPC probe mechanisms, then select the least risky check for a given workload.
- **Debug** restart loops, missing Service endpoints, and slow rollouts by reading probe events, Pod status, and EndpointSlice membership.
- **Evaluate** probe timing parameters so recovery is fast without causing false positives during normal startup, load, or garbage collection pauses.
- **Implement** runnable Kubernetes {{exam-version ckad}} manifests that combine startup, liveness, and readiness probes for exam-style and production-style scenarios.

---

## Why This Module Matters

A team ships a new checkout service on Friday afternoon. The container starts, the Pod enters `Running`, and the rollout looks healthy, so Kubernetes sends customer traffic to the new Pods. A few minutes later, requests fail because the process is alive while the application is still loading its pricing cache. Kubernetes did exactly what it was told: without a readiness probe, it treated a started container as ready to serve ([Probe results](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#probe-results)).

Probes are the contract between your application and the kubelet. Periodically, the kubelet runs a diagnostic inside a container or sends a network request to it, then reacts to the result: restarting a stuck container, removing an unready Pod from Service traffic, or giving a slow-booting container time to initialize before normal checks begin ([Liveness, Readiness, and Startup Probes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/)). Without probes, Kubernetes only observes process exit; it cannot tell the difference between a healthy server and a deadlocked process.

The [CKAD exam](https://training.linuxfoundation.org/certification/certified-kubernetes-application-developer-ckad/) tests probes on Kubernetes {{exam-version ckad}} because they sit at the boundary between YAML fluency and operational judgment. You need to write valid probe fields quickly, and you need to know which failure restarts a container and which failure stops Service traffic.

> **The Hospital Monitoring Analogy**
>
> A **startup probe** tells the monitoring system, "Do not apply normal alarm rules while the patient is still waking from surgery." A **liveness probe** asks, "Has the vital process stopped so emergency intervention is needed?" A **readiness probe** asks, "Can this patient safely receive visitors right now?" Each question has a different consequence, and using one answer for all three creates noisy alarms or missed failures.

---

## The Mental Model: Three Questions, Three Actions

A probe is a diagnostic paired with a Kubernetes action. Before writing YAML, ask what Kubernetes will do when the check fails, because the same `/healthz` URL is safe in one probe and destructive in another.

```text
+------------------------------------------------------------------------------+
|                       Kubernetes Probe Decision Map                          |
+------------------------------------------------------------------------------+
|                                                                              |
|  startupProbe                                                                |
|  Question: Has the application finished starting?                            |
|  Success:  Runs once; enables livenessProbe and readinessProbe.              |
|  Failure:  Once failureThreshold is reached, kubelet kills the container     |
|            (subject to the Pod's restartPolicy).                             |
|                                                                              |
|  livenessProbe                                                               |
|  Question: Is this container healthy enough to keep running?                 |
|  Success:  Leave the container running.                                      |
|  Failure:  Kill the container (subject to the Pod's restartPolicy).          |
|                                                                              |
|  readinessProbe                                                              |
|  Question: Should this Pod receive Service traffic right now?                |
|  Success:  Mark the container ready; include the Pod in Service endpoints.   |
|  Failure:  Mark the container not ready; stop routing Service traffic to it  |
|            without restarting the container.                                 |
|                                                                              |
+------------------------------------------------------------------------------+
```

Every probe execution produces one of three results: `Success`, `Failure`, or `Unknown` (the diagnostic itself failed, so kubelet takes no action and tries again) ([Probe results](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#probe-results)). Two defaults surprise beginners:

- **No probe configured:** If you omit a probe, kubelet treats that check as `Success` as soon as the container starts.
- **Readiness before the first check:** Once a `readinessProbe` is defined, kubelet treats the container as `Failure` (Not Ready) during `initialDelaySeconds` until the probe succeeds, so the Pod receives no Service traffic until it proves ready ([Probe results](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#probe-results)).

The core operational split is simple: **liveness and startup probes control container lifetime** (killing the container, which follows `restartPolicy` and can lead to `CrashLoopBackOff` on repeated failures), while **readiness probes control traffic routing** through Pod `Ready` conditions and Service `EndpointSlices` ([Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#container-restarts), [Pod Conditions](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-condition/#lifecycle-pod-conditions)).

> **Active Learning Prompt**
>
> A Pod is `Running` with `0` restarts, yet its Service routes no traffic to it. Which probe family should you inspect first, and why would restart count alone mislead you?
>
> <details>
> <summary>Check your reasoning</summary>
>
> Inspect **readiness** (and the Service selector). Readiness controls the Pod's `Ready` condition and `EndpointSlice` readiness without restarting the container, so restart count stays `0` while traffic is blocked.
>
> </details>

---

## Probe Types in Context

### Startup Probe: Protect Slow Boot Without Weakening Liveness

Use a `startupProbe` when a container has a slow or unpredictable initialization phase, such as compiling templates, loading a large model, or warming a cold JVM ([Startup probe](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#startup-probe)). While a startup probe is configured, kubelet disables both `livenessProbe` and `readinessProbe` (including their `initialDelaySeconds`) until the startup probe succeeds once. After that single success, the startup probe does not run again for that container instance, and liveness and readiness take over.

Before startup probes existed, teams set a huge `initialDelaySeconds` on `livenessProbe`, which delayed detection of real failures after startup. A startup probe separates the two budgets: generous time to boot, fast detection afterward. If the startup probe never succeeds and hits `failureThreshold`, kubelet kills the container according to `restartPolicy`.

### Liveness Probe: Recover From Deadlocks

Use a `livenessProbe` when a process can get stuck in an unrecoverable state while still running—for example, a deadlocked worker pool—where a fresh container clears the fault ([Liveness probe](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#liveness-probe)). If your application already exits cleanly on fatal errors, you may not need a liveness probe at all; the kubelet already restarts exited containers according to `restartPolicy` (`Always` or `OnFailure`).

> **Warning: Killing a container can lose unsaved state and amplify outages**
>
> When a `livenessProbe` or `startupProbe` exceeds `failureThreshold`, kubelet kills the container. Any in-memory state or files written only to the container's writable layer are lost permanently. Never wire a liveness probe to a shared external dependency (such as a database or third-party API): if that dependency slows down or drops, Kubernetes will restart healthy application Pods across the cluster, destroying warm caches and piling reconnection traffic onto the struggling dependency ([Liveness probe](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#liveness-probe)).

Liveness and readiness probes run independently—liveness does **not** wait for readiness to succeed. If your app needs time before liveness starts checking, use `startupProbe` or `initialDelaySeconds`.

### Readiness Probe: Gate Traffic Without Killing the Container

Use a `readinessProbe` to keep traffic away from a container that is alive but unable to answer requests right now—during cache warmup, temporary overload, maintenance, or loss of a required backend dependency ([Readiness probe](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#readiness-probe)). Readiness runs for the entire lifecycle of the container. When it fails `failureThreshold` times, kubelet sets the Pod's `Ready` condition to `False`, and the EndpointSlice controller marks the Pod's endpoint `ready: false` and `serving: false` in matching `EndpointSlices`, so `kube-proxy` stops sending new traffic to it while leaving the container running ([EndpointSlices Conditions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions)).

You do **not** need a readiness probe solely to drain requests when a Pod is deleted: on deletion, the EndpointSlice controller automatically sets `terminating: true` and `ready: false` on the Pod's endpoint ([Readiness probe](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#readiness-probe)).

### Combining All Three and Designing Endpoints

Putting startup, liveness, and readiness probes on the same container lets each lifecycle phase have its own contract:

```text
+------------------------------------------------------------------------------+
|                         Endpoint Design Boundary                             |
+------------------------------------------------------------------------------+
|                                                                              |
|  /startupz   Has boot finished enough for normal probes to run?              |
|              Failure -> keep waiting, then kill when startup budget expires. |
|                                                                              |
|  /livez      Is this process making local forward progress?                  |
|              Avoid external dependencies; failure -> restart container.      |
|                                                                              |
|  /readyz     Can this replica answer user requests right now?                |
|              May check critical dependencies with tight timeouts;            |
|              failure -> mark EndpointSlice not ready, keep container alive.  |
|                                                                              |
+------------------------------------------------------------------------------+
```

Separating `/livez` and `/readyz` from day one—even if they start identical—lets you later add a database check to `/readyz` without accidentally triggering restarts during a database blip. Alternatively, if you reuse one lightweight endpoint for both readiness and liveness, give `livenessProbe` a higher `failureThreshold` so the Pod is marked not ready and drained before kubelet kills it ([When should you use a liveness probe?](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#when-should-you-use-a-liveness-probe)).

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: webapp-probes
  labels:
    app: webapp-probes
spec:
  containers:
  - name: app
    image: nginx:1.27-alpine
    ports:
    - name: http
      containerPort: 80
    startupProbe:
      httpGet:
        path: /
        port: http
      periodSeconds: 5
      failureThreshold: 24
    livenessProbe:
      httpGet:
        path: /
        port: http
      periodSeconds: 10
      failureThreshold: 3
    readinessProbe:
      httpGet:
        path: /
        port: http
      periodSeconds: 5
      failureThreshold: 2
```

Notice that all three probes sit inside the specific container entry under `spec.containers[*]`, never at Pod `spec` level, and `httpGet.port` can reference the container's named port `http` ([Use a named port](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/#use-a-named-port)).

---

## Probe Mechanisms

Every probe on Kubernetes {{exam-version ckad}} must define exactly one of four check mechanisms ([Check mechanisms](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#check-mechanisms)). Pick the cheapest mechanism that accurately answers the operational question.

| Mechanism | Best Fit | Success Condition | Key Caveat |
|---|---|---|---|
| `httpGet` | Web servers and HTTP APIs | Final HTTP status `200`–`399` | Stops reading body after 10 KiB; cross-host redirects succeed with a warning |
| `tcpSocket` | Non-HTTP TCP daemons (Redis, databases) | TCP connection opens | Open port does not prove protocol health; immediate close still counts as healthy |
| `exec` | Local file checks or CLI clients (`pg_isready`, `redis-cli`) | Command exits `0` | Forks processes on every check (CPU overhead); binary must exist in the image |
| `grpc` | Services implementing the standard gRPC Health Checking Protocol | Response status is `SERVING` | Numeric `port` only (no named port, no custom `host`) |

### HTTP GET (`httpGet`)

The kubelet sends an HTTP (or HTTPS) `GET` request to the Pod IP on the configured `port` (number `1`–`65535` or named port) and `path` (defaults to `/`) ([HTTP probes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#http-probes)). Status codes `200` through `399` succeed; any other status, timeout, or connection error fails. Keep four details in mind:

- **Default headers:** Kubelet sends `Host`, `User-Agent` (defaulting to `kube-probe/<kubelet-minor>`), and `Accept: */*`. Use `httpHeaders` to set virtual-host `Host` headers or custom headers rather than overriding `httpGet.host` (setting `httpGet.host` or `tcpSocket.host` is also disallowed by the `Baseline` Pod Security Standard since Kubernetes v1.34) ([Pod Security Standards](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/#baseline)). <!-- exam-version-literal: historical 1.34 -->
- **HTTPS verification:** When `scheme: HTTPS` is set, kubelet skips TLS certificate verification.
- **10 KiB response cap:** Kubelet stops reading the HTTP response body after 10 KiB and closes the connection, which can log `connection reset by peer` or `broken pipe` in apps that return large pages. Always keep health responses tiny.
- **Redirects:** Kubelet follows redirects to the **same host** (including HTTP to HTTPS) and judges the final response status; after 11 or more redirects, it marks the probe successful and emits a `ProbeWarning` event. For a redirect to a **different host**, kubelet does not follow it—it marks the probe successful immediately and emits a `ProbeWarning` event ([Redirect handling](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#http-probes-redirects)).

```yaml
livenessProbe:
  httpGet:
    path: /healthz
    port: 8080
    httpHeaders:
    - name: X-Probe
      value: kubelet
  periodSeconds: 10
  timeoutSeconds: 2
```

### TCP Socket (`tcpSocket`)

The kubelet opens a TCP connection from the **node** to the Pod IP on the specified port (number or named port) ([TCP probes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#tcp-probes)). Because the connection originates on the node rather than inside the Pod, a Kubernetes Service DNS name cannot be used in `host`. If the container accepts the connection and immediately closes it, kubelet still counts the probe as healthy. Use `tcpSocket` for non-HTTP listeners like Redis when a connection check is sufficient; remember it does not prove the service can execute commands.

```yaml
livenessProbe:
  tcpSocket:
    port: 6379
  initialDelaySeconds: 10
  periodSeconds: 10
```

### Exec (`exec`)

The kubelet runs a command inside the container and succeeds if the exit status is `0` ([Check mechanisms](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#check-mechanisms)). Unlike network probes, every `exec` check forks processes inside the container, which adds noticeable node CPU overhead at high Pod density or short intervals. Also treat the command as part of your image contract: a probe calling `sh`, `cat`, or `curl` will fail immediately if you switch to a minimal or distroless image that omits those binaries.

```yaml
livenessProbe:
  exec:
    command:
    - test
    - -f
    - /tmp/healthy
  periodSeconds: 5
  timeoutSeconds: 2
```

### gRPC (`grpc`)

Stable since Kubernetes v1.27, `grpc` probes call the standard gRPC Health Checking Protocol and succeed when the server returns `SERVING` ([gRPC probes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#grpc-probes)). <!-- exam-version-literal: historical 1.27 --> You can set the optional `service` field (for example, `liveness` or `readiness`) to distinguish probe types on one port. Unlike `httpGet` and `tcpSocket`, `grpc` probes require a numeric `port`—named ports and custom `host` values are not supported.

```yaml
livenessProbe:
  grpc:
    port: 50051
    service: liveness
  initialDelaySeconds: 10
```

> **Kubernetes 1.38 difference.** The exam cluster runs Kubernetes {{exam-version ckad}}. On 1.37, both new options below are Alpha and off by default. <!-- exam-version-literal: historical 1.37 1.38 -->
>
> - **gRPC over TLS:** `mode: TLS` under `grpc` makes the probe connect with TLS without verifying the certificate (`GRPCContainerProbeTLS`). In 1.38 the option is Beta and on by default; you still have to set the field ([changelog](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L443)). <!-- exam-version-literal: historical 1.38 -->
> - **HTTP/2 without TLS (h2c):** `protocol: HTTP2` under `httpGet` probes over cleartext HTTP/2 (`H2CContainerProbe`, requires `scheme: HTTP` and no `host`). In 1.38 the option is Beta and on by default; you still have to set the field ([changelog](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L444)). <!-- exam-version-literal: historical 1.38 -->
> - **Refused gRPC connections:** On 1.37 the kubelet retries until `timeoutSeconds` ends and reports `timeout: failed to connect service`. On 1.38 a refused connection fails immediately with `error: failed to connect service`, while an unresponsive server still times out with `timeout: health rpc did not complete within <timeout>` ([changelog](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L746)). `failureThreshold` still counts consecutive failed attempts. <!-- exam-version-literal: historical 1.37 1.38 -->

---

## Timing Parameters and Probe-Level Termination

Valid YAML still fails in production when timing thresholds fight normal application pauses or slow cold starts. Tune every parameter from observed startup and latency behavior ([Configuration fields](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#configure-probes)).

| Field | Default | Min | Meaning and Rule |
|---|---|---|---|
| `initialDelaySeconds` | `0` | `0` | Seconds after container start (or after `startupProbe` succeeds) before probing begins. |
| `periodSeconds` | `10` | `1` | Seconds between probes. While a container is not Ready, kubelet may run `readinessProbe` faster to speed up readiness. |
| `timeoutSeconds` | `1` | `1` | Seconds before a single attempt times out. Keep endpoints fast, and raise this if legitimate checks exceed 1s under load. |
| `successThreshold` | `1` | `1` | Consecutive successes needed to flip from failed to healthy. **Must be `1` for liveness and startup probes**; higher values are allowed only on `readinessProbe` to reduce endpoint flapping. |
| `failureThreshold` | `3` | `1` | Consecutive failures before kubelet acts (kills container for startup/liveness; marks not Ready for readiness). |
| `terminationGracePeriodSeconds` | Pod value (`30`) | `1` | Probe-level grace period override (stable since v1.28) between triggering shutdown and forcing stop on a failed liveness/startup probe. **Rejected by the API server on `readinessProbe`** ([Probe-level `terminationGracePeriodSeconds`](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#probe-level-terminationgraceperiodseconds)). <!-- exam-version-literal: historical 1.28 --> |

### Sizing Your Startup and Failure Budgets

The maximum window before Kubernetes acts on consecutive failures is approximately `initialDelaySeconds + (failureThreshold * periodSeconds)` (the official docs use `failureThreshold * periodSeconds` as the startup budget ceiling, plus execution time and scheduling jitter) ([Protect slow starting containers](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/#define-startup-probes)). Because attempt 1 fires after `initialDelaySeconds`, three consecutive failures with `initialDelaySeconds: 10`, `periodSeconds: 10`, and `failureThreshold: 3` trigger action roughly 30 to 40 seconds after start, depending on timeout and timer alignment.

```text
container starts
     |
     +-- initialDelaySeconds
     |
     +-- attempt 1 fails
     |       wait periodSeconds
     +-- attempt 2 fails
     |       wait periodSeconds
     +-- attempt 3 fails  (failureThreshold = 3 reached)
     |
     +-- kubelet acts:
           startup / liveness -> kill container (honors probe/Pod terminationGracePeriodSeconds)
           readiness          -> set Ready=False and update EndpointSlice (no restart)
```

> **Worked Calculation: Cold-Start Java API**
>
> A Java API boots in 35 seconds on a warm node and up to 90 seconds on a cold node. With no `startupProbe` and a `livenessProbe` of `initialDelaySeconds: 15`, `periodSeconds: 10`, `failureThreshold: 3`, the failure budget is at most `15 + (3 * 10) = 45` seconds—so cold starts get killed mid-boot. Adding a `startupProbe` with `periodSeconds: 5` and `failureThreshold: 24` gives up to `120` seconds to boot while keeping the post-startup `livenessProbe` fast.

Probe-level `terminationGracePeriodSeconds` solves a common production dilemma: your Pod may need `terminationGracePeriodSeconds: 300` for graceful shutdown during rolling updates, yet when a deadlocked container fails its `livenessProbe`, waiting five minutes delays recovery. Setting `terminationGracePeriodSeconds: 15` on `livenessProbe` overrides the Pod-level value for probe-triggered restarts only.

---

## Debugging Probes, Restarts, and Service Endpoints

Follow the observable symptom straight to the resource that changed, instead of guessing.

### 1. Container Probe Fields Are Immutable on Running Pods

On a running standalone Pod, container probe fields (`livenessProbe`, `readinessProbe`, `startupProbe`) **cannot be updated in place**—the API server only allows in-place updates to a short list of fields such as container images, `activeDeadlineSeconds`, `terminationGracePeriodSeconds`, and adding `tolerations` ([Pod update and replacement](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/#pod-update-and-replacement)). To fix a probe on a standalone Pod, delete and recreate the Pod. On a Deployment, edit the Pod template so the controller rolls out replacement Pods.

### 2. Triage Liveness and Startup Restarts

When `RESTARTS` climbs or the Pod enters `CrashLoopBackOff`:

```bash
kubectl get pod POD_NAME
kubectl describe pod POD_NAME
```

Read two sections in `kubectl describe pod`:
- The container's `Startup`, `Liveness`, and `Readiness` lines confirm the exact path, port, command, and thresholds Kubernetes admitted.
- The `Events` table shows `Warning Unhealthy` with the exact probe error (HTTP status code, `connection refused`, timeout, or non-zero exec exit) followed by `Normal Killing` (`Container ... failed liveness probe, will be restarted`).

Remember that time-based checks require time-based verification: after fixing a liveness probe with `periodSeconds: 10` and `failureThreshold: 3`, checking two seconds after creation proves nothing—wait past multiple probe periods and verify `RESTARTS` stays `0`.

### 3. Distinguish Readiness Failures From Selector Mismatches

When a Service fails to route traffic while Pods show `Running`, inspect three layers in order:

```bash
kubectl get pod -l app=APP_NAME --show-labels
kubectl describe endpointslices -l kubernetes.io/service-name=SVC_NAME
kubectl get svc SVC_NAME -o yaml
```

Use `EndpointSlices` (the stable discovery API; the legacy `v1` `Endpoints` API has been deprecated since Kubernetes v1.33) ([EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/)). <!-- exam-version-literal: historical 1.33 --> Compare what `describe endpointslices` prints:
- **`Endpoints: <none>`** while Pods are `1/1 Running`: the Service `spec.selector` does not match the Pod labels (or the Service is in a different namespace). Editing probes will not fix this.
- **Pod IP listed with `Ready: false`** while the Pod shows `0/1 Running` and `RESTARTS 0`: the selector matches, and the `readinessProbe` is failing (or a custom `readinessGate` is `False`). Run `kubectl describe pod` to read the `Unhealthy` readiness event.

### Common Mistakes

| Mistake | Symptom | Fix |
|---|---|---|
| Putting downstream dependencies in `livenessProbe` | Cascading restarts across all Pods during a database or API outage | Check local process health in `livenessProbe`; move required dependencies to `readinessProbe` |
| Aggressive `livenessProbe` without `startupProbe` | Slow-starting Pods restart repeatedly before finishing boot | Add a `startupProbe` sized to worst-case cold start; keep `livenessProbe` for steady state |
| Blaming probes when `EndpointSlice` has `Endpoints: <none>` | Pods are `1/1 Running`, zero restarts, Service has no backends | Compare `kubectl get svc -o yaml` selector with `kubectl get pods --show-labels` |
| Using `exec` with binaries missing from the image | Immediate `Unhealthy` exec failures on minimal/distroless images | Use a binary verified in the image, or switch to `httpGet` / `grpc` |
| Setting `successThreshold > 1` on liveness/startup, or `terminationGracePeriodSeconds` on readiness | API server rejects the manifest at admission | Keep `successThreshold: 1` on liveness/startup; use probe-level `terminationGracePeriodSeconds` only on liveness/startup |
| Indenting probes under `spec:` instead of `spec.containers[*]:` | Schema validation error on `kubectl apply` | Place `startupProbe`, `livenessProbe`, and `readinessProbe` inside each container entry |

---

## Quiz

1. **A Java API starts in 20 seconds on warm nodes and up to 2 minutes on cold nodes. Its current `livenessProbe` starts after 30 seconds and restarts the container after 3 failures, causing rollout restart loops. How should you redesign the probes?**

   <details>
   <summary>Answer</summary>

   Add a `startupProbe` sized to the cold-start worst case—for example, `periodSeconds: 5` and `failureThreshold: 30` (up to 150 seconds)—and keep `livenessProbe` tuned for steady-state deadlocks. Kubelet disables liveness and readiness until the startup probe succeeds once, avoiding both premature boot kills and sluggish post-startup failure detection ([Startup probe](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#startup-probe)).

   </details>

2. **A Service intermittently drops traffic, yet all selected Pods stay `Running` with `0` restarts. What should you inspect first, and what failure do you expect?**

   <details>
   <summary>Answer</summary>

   Inspect `kubectl get pods --show-labels`, `kubectl describe endpointslices -l kubernetes.io/service-name=<svc>`, and `kubectl describe pod <pod>`. Zero restarts point away from liveness; if labels match the Service selector, expect `Ready: false` in the `EndpointSlice` and `Warning Unhealthy` readiness probe events on the Pod (for example, a flaky dependency check or tight `timeoutSeconds`).

   </details>

3. **A team points both `livenessProbe` and `readinessProbe` at `/healthz`, which checks the database, queue, and a third-party billing API. When the billing API slows down, Kubernetes restarts every Pod. How do you reduce the blast radius?**

   <details>
   <summary>Answer</summary>

   Split the endpoints: point `livenessProbe` at `/livez` checking only local process progress so downstream outages never trigger restarts, and keep traffic-critical dependency checks with tight timeouts in `/readyz` for `readinessProbe` so affected Pods stop receiving traffic without killing their containers.

   </details>

4. **An exam task asks for a liveness probe on a Redis Pod verifying port `6379` accepts connections, with no HTTP endpoint available. Which mechanism fits, and what is its limitation?**

   <details>
   <summary>Answer</summary>

   Use a `tcpSocket` liveness probe on port `6379`. It matches the requirement and requires no client binary inside the image. Its limitation is that an open TCP port does not prove Redis can execute commands (and kubelet counts even an immediate connection close as healthy).

   </details>

5. **An `exec` liveness probe (`command: ["cat", "/tmp/healthy"]`) works on `busybox` but fails immediately after migrating to a distroless image, with no application errors in logs. What happened, and how do you fix it?**

   <details>
   <summary>Answer</summary>

   The distroless image does not contain `cat`. Confirm the `Unhealthy` exec error in `kubectl describe pod`, then switch to an application-exposed `httpGet` or `grpc` probe (or a purpose-built health binary bundled in the image).

   </details>

6. **New Pods become ready for a few seconds, drop out of Service endpoints, and return repeatedly because a cache check occasionally exceeds the 1-second default `timeoutSeconds`. What should you adjust before scaling replicas?**

   <details>
   <summary>Answer</summary>

   First optimize the readiness endpoint so it is fast and cheap. Then tune `timeoutSeconds` to match realistic p99 latency and consider raising `failureThreshold` or `successThreshold` (allowed `> 1` on `readinessProbe`) to stop rapid endpoint flapping. Adding replicas masks the symptom without fixing the noisy readiness signal.

   </details>

7. **A Pod manifest puts `livenessProbe` under `spec:` beside `containers:` and fails `kubectl apply`. Why does Kubernetes require probes at the container level?**

   <details>
   <summary>Answer</summary>

   Move `livenessProbe` inside the specific container entry under `spec.containers[*]`. Each container in a Pod can expose different ports, run different binaries, and fail independently, so kubelet needs per-container probe definitions to know which container to probe and restart.

   </details>

---

## Hands-On Exercise

You will practise all three probe types, HTTP/exec/TCP mechanisms, `EndpointSlice` readiness behavior, and diagnosing real probe and selector failures in an isolated local `kind` cluster.

### Setup

Create a dedicated practice cluster so none of these commands touch any existing kubeconfig context. In another terminal, run the export line first.

```bash
kind get clusters            # kubedojo-ckad31 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-ckad31.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-ckad31 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

`kubectl get nodes` should list `kubedojo-ckad31-control-plane` in `Ready` status.

---

### Task 1: Protect a Slow-Starting App With a Startup Probe

**Goal:** Deploy Pod `slow-web` using `nginx:1.27-alpine` that sleeps 8 seconds before starting `nginx`. Protect that startup window with a `startupProbe` targeting named port `http` (`80`), paired with an aggressive `livenessProbe` (`periodSeconds: 2`, `failureThreshold: 2`) and `readinessProbe`, and verify it reaches `Ready` with `0` restarts.

<details>
<summary>Hint</summary>

Give `startupProbe` at least 20–30 seconds of budget (`periodSeconds: 2`, `failureThreshold: 15`), and reference `port: http` across all three `httpGet` blocks. Use `exec nginx -g 'daemon off;'` after `sleep 8`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: { name: slow-web }
spec:
  containers:
  - name: web
    image: nginx:1.27-alpine
    command: ["sh", "-c", "sleep 8 && exec nginx -g 'daemon off;'"]
    ports: [{ name: http, containerPort: 80 }]
    startupProbe: { httpGet: { path: /, port: http }, periodSeconds: 2, failureThreshold: 15 }
    livenessProbe: { httpGet: { path: /, port: http }, periodSeconds: 2, failureThreshold: 2 }
    readinessProbe: { httpGet: { path: /, port: http }, periodSeconds: 2, failureThreshold: 2 }
EOF
kubectl wait --for=condition=Ready pod/slow-web --timeout=90s
```

</details>

**Check:**

```bash
kubectl get pod slow-web
kubectl describe pod slow-web | grep -E "Startup|Liveness|Readiness"
```

`kubectl get pod` shows `slow-web` as `1/1 Running` with `0` restarts, and `describe` prints `Startup`, `Liveness`, and `Readiness` all configured with `http-get http://:http/`. If `startupProbe` is missing or too short, `RESTARTS` climbs above `0` before `nginx` finishes starting.

---

### Task 2: Observe Readiness Updating EndpointSlices Without Restarting

**Goal:** Deploy Pod `ready-demo` (`nginx:1.27-alpine`, label `app: ready-demo`) that creates `/usr/share/nginx/html/ready.html` before starting `nginx`, with `livenessProbe` on `/` and `readinessProbe` on `/ready.html`. Expose it as Service `ready-demo`, wait until ready, then delete `/usr/share/nginx/html/ready.html` and wait for `Ready=false`.

<details>
<summary>Hint</summary>

Use `kubectl expose pod ready-demo --port=80 --target-port=80`, delete `/usr/share/nginx/html/ready.html` with `kubectl exec`, and wait for `--for=condition=Ready=false`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: { name: ready-demo, labels: { app: ready-demo } }
spec:
  containers:
  - name: web
    image: nginx:1.27-alpine
    command: ["sh", "-c", "echo ok > /usr/share/nginx/html/ready.html && exec nginx -g 'daemon off;'"]
    ports: [{ containerPort: 80 }]
    livenessProbe: { httpGet: { path: /, port: 80 }, periodSeconds: 5 }
    readinessProbe: { httpGet: { path: /ready.html, port: 80 }, periodSeconds: 2, failureThreshold: 2 }
EOF
kubectl expose pod ready-demo --port=80 --target-port=80
kubectl wait --for=condition=Ready pod/ready-demo --timeout=90s
kubectl exec ready-demo -- rm /usr/share/nginx/html/ready.html
kubectl wait --for=condition=Ready=false pod/ready-demo --timeout=30s
```

</details>

**Check:**

```bash
kubectl get pod ready-demo
kubectl describe endpointslices -l kubernetes.io/service-name=ready-demo
```

`kubectl get pod` shows `ready-demo` as `0/1 Running` with `0` restarts, and `describe endpointslices` lists `ready-demo`'s IP with `Ready: false`. If `RESTARTS` is greater than `0`, `livenessProbe` was pointing at `/ready.html` instead of `/`.

---

### Task 3: Trigger and Verify an Exec Liveness Restart

**Goal:** Deploy Pod `exec-live` (`busybox:1.36`) that creates `/tmp/healthy` and sleeps, with an `exec` liveness probe testing `/tmp/healthy` and probe-level `terminationGracePeriodSeconds: 1`. Remove `/tmp/healthy`, wait for the container to restart once, and confirm it returns to `Ready`.

<details>
<summary>Hint</summary>

Use `command: ["test", "-f", "/tmp/healthy"]` under `livenessProbe.exec`, delete `/tmp/healthy` with `kubectl exec`, and wait on `--for=jsonpath='{.status.containerStatuses[0].restartCount}'=1`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: { name: exec-live }
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ["sh", "-c", "touch /tmp/healthy && sleep 3600"]
    livenessProbe:
      exec: { command: ["test", "-f", "/tmp/healthy"] }
      periodSeconds: 2
      failureThreshold: 2
      terminationGracePeriodSeconds: 1
EOF
kubectl wait --for=condition=Ready pod/exec-live --timeout=90s
kubectl exec exec-live -- rm /tmp/healthy
kubectl wait --for=jsonpath='{.status.containerStatuses[0].restartCount}'=1 pod/exec-live --timeout=60s
kubectl wait --for=condition=Ready pod/exec-live --timeout=60s
```

</details>

**Check:**

```bash
kubectl get pod exec-live
kubectl describe pod exec-live | grep -E "Restart Count|Unhealthy|Killing"
```

`kubectl get pod` shows `exec-live` back at `1/1 Running` with `1` restart, and `describe` shows `Restart Count: 1`, `Unhealthy` (`Liveness probe failed`), and `Killing` events. If `RESTARTS` stays `0`, `/tmp/healthy` was not removed or the exec probe checks a different path.

---

### Task 4: Probe a Non-HTTP Service With a TCP Socket Check

**Goal:** Deploy Pod `redis-tcp` running `redis:7-alpine` with named port `redis` (`6379`) and both `readinessProbe` and `livenessProbe` using `tcpSocket` on port `redis`.

<details>
<summary>Hint</summary>

Define `ports: [{ name: redis, containerPort: 6379 }]` and point both `tcpSocket` blocks at `port: redis`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: { name: redis-tcp }
spec:
  containers:
  - name: redis
    image: redis:7-alpine
    ports: [{ name: redis, containerPort: 6379 }]
    readinessProbe: { tcpSocket: { port: redis }, periodSeconds: 3 }
    livenessProbe: { tcpSocket: { port: redis }, periodSeconds: 5 }
EOF
kubectl wait --for=condition=Ready pod/redis-tcp --timeout=90s
```

</details>

**Check:**

```bash
kubectl get pod redis-tcp
kubectl describe pod redis-tcp | grep -E "Liveness|Readiness"
```

`kubectl get pod` shows `redis-tcp` as `1/1 Running` with `0` restarts, and `describe` reports `tcp-socket :redis` for both probes. A wrong port number or mismatched port name leaves the Pod `0/1` with `connection refused` events.

---

### Task 5: Require Consecutive Readiness Successes Across a Deployment

**Goal:** Deploy a 2-replica Deployment `web-ready` (`nginx:1.27-alpine`) whose HTTP readiness probe sets `successThreshold: 2` (`periodSeconds: 2`, `failureThreshold: 2`). Expose it as Service `web-ready` and confirm both Pods become ready backends in the EndpointSlice.

<details>
<summary>Hint</summary>

`successThreshold` greater than `1` is valid only on `readinessProbe`. Expose the Deployment on port `80` and wait for `kubectl rollout status deployment/web-ready`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata: { name: web-ready }
spec:
  replicas: 2
  selector: { matchLabels: { app: web-ready } }
  template:
    metadata: { labels: { app: web-ready } }
    spec:
      containers:
      - name: web
        image: nginx:1.27-alpine
        ports: [{ containerPort: 80 }]
        readinessProbe: { httpGet: { path: /, port: 80 }, periodSeconds: 2, successThreshold: 2, failureThreshold: 2 }
EOF
kubectl expose deployment web-ready --port=80 --target-port=80
kubectl rollout status deployment/web-ready --timeout=90s
```

</details>

**Check:**

```bash
kubectl get pods -l app=web-ready
kubectl describe endpointslices -l kubernetes.io/service-name=web-ready
```

Both `web-ready` Pods show `1/1 Running`, and the EndpointSlice lists two Pod IPs with `Ready: true`. Fewer than two `Ready: true` endpoints (or a hanging rollout) means a replica failed readiness or the Service selector does not match.

---

### Challenge: Diagnose and Repair a Restart Loop and an Empty Service

Deploy the two broken workloads below—one has a failing probe and the other has a Service routing issue—then diagnose both from cluster signals and repair them.

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: { name: checkout-api }
spec:
  containers:
  - name: app
    image: nginx:1.27-alpine
    livenessProbe: { httpGet: { path: /missing, port: 80 }, periodSeconds: 2, failureThreshold: 2, terminationGracePeriodSeconds: 1 }
---
apiVersion: v1
kind: Pod
metadata: { name: catalog-api, labels: { app: catalog } }
spec:
  containers:
  - name: app
    image: nginx:1.27-alpine
    readinessProbe: { httpGet: { path: /, port: 80 }, periodSeconds: 2 }
---
apiVersion: v1
kind: Service
metadata: { name: catalog-svc }
spec:
  selector: { app: catalogg }
  ports: [{ port: 80, targetPort: 80 }]
EOF
kubectl wait --for=jsonpath='{.status.containerStatuses[0].restartCount}'=1 pod/checkout-api --timeout=60s
kubectl wait --for=condition=Ready pod/catalog-api --timeout=60s
```

**Inspect the symptoms:**

```bash
kubectl describe pod checkout-api | grep -E "Restart Count|Unhealthy|Killing"
kubectl get pod catalog-api --show-labels
kubectl describe endpointslices -l kubernetes.io/service-name=catalog-svc
```

Notice `checkout-api` restarts with HTTP `404` `Unhealthy` events, whereas `catalog-api` is `1/1 Running` with label `app=catalog` while `catalog-svc` shows `Endpoints: <none>` because its selector is `app=catalogg`.

<details>
<summary>Hint</summary>

Container probe fields on a running Pod are immutable—delete and recreate `checkout-api` with `path: /`. Fix `catalog-svc` in place with `kubectl patch service`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl delete pod checkout-api
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: { name: checkout-api }
spec:
  containers:
  - name: app
    image: nginx:1.27-alpine
    livenessProbe: { httpGet: { path: /, port: 80 }, periodSeconds: 3, failureThreshold: 3 }
EOF
kubectl patch service catalog-svc -p '{"spec":{"selector":{"app":"catalog"}}}'
kubectl wait --for=condition=Ready pod/checkout-api --timeout=60s
```

</details>

**Check:**

```bash
kubectl get pod checkout-api catalog-api
kubectl describe endpointslices -l kubernetes.io/service-name=catalog-svc
```

Both Pods show `1/1 Running` with `0` restarts, and `catalog-svc`'s EndpointSlice lists `catalog-api`'s IP with `Ready: true`. Any restart on `checkout-api` means its liveness path is still wrong; `Endpoints: <none>` on `catalog-svc` means the selector still does not match `app=catalog`.

---

### Cleanup

Delete the practice cluster and its kubeconfig file when you finish.

```bash
kind delete cluster --name kubedojo-ckad31
rm -f "$HOME/kubedojo-ckad31.yaml"
```

---

## Sources

- [Liveness, Readiness, and Startup Probes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/) — Canonical Kubernetes {{exam-version ckad}} reference for probe types, check mechanisms, defaults, redirects, response size limits, and probe-level `terminationGracePeriodSeconds`.
- [Configure Liveness, Readiness and Startup Probes](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/) — Task guide for `httpGet`, `tcpSocket`, `exec`, `grpc`, named ports, and startup probe budgets.
- [Pod Conditions](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-condition/) — Documents `ContainersReady`, `Ready`, and `readinessGates`.
- [Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/) — Documents `restartPolicy`, container restarts, and `CrashLoopBackOff`.
- [Pods: Pod update and replacement](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/#pod-update-and-replacement) — Lists which Pod spec fields are mutable in place, confirming container probes require recreating standalone Pods.
- [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/) — Explains `ready`, `serving`, and `terminating` endpoint conditions and the deprecation of `v1` `Endpoints`.
- [Pod Security Standards](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/#baseline) — Documents `Baseline` restrictions including probe `host` fields.
- [Certified Kubernetes Application Developer (CKAD)](https://training.linuxfoundation.org/certification/certified-kubernetes-application-developer-ckad/) — Official CKAD exam overview and domain coverage.
- [gRPC prober, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/probe/grpc/grpc.go) and [v1.38.0](https://github.com/kubernetes/kubernetes/blob/v1.38.0/pkg/probe/grpc/grpc.go), and [v1.37.0 feature gates](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go) — Source references behind the Kubernetes 1.38 difference callout (`GRPCContainerProbeTLS`, `H2CContainerProbe`, and refused gRPC error messages). <!-- exam-version-literal: example 1.37 1.38 -->

## Next Module

Move next to [Module 3.2: Container Logging](../module-3.2-logging/) to continue with practical log collection patterns once probe behavior and endpoint routing are stable.
