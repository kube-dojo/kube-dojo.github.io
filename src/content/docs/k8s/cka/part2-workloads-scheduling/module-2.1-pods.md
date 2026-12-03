---
revision_pending: false
title: "Module 2.1: Pods Deep-Dive"
slug: k8s/cka/part2-workloads-scheduling/module-2.1-pods
sidebar:
  order: 2
lab:
  id: cka-2.1-pods
  url: https://killercoda.com/kubedojo/scenario/cka-2.1-pods
  duration: "40 min"
  difficulty: intermediate
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - Foundation for all workloads
>
> **Time to Complete**: 40-50 minutes for the reading; allow about 45 minutes more for the hands-on exercise. Both are unmeasured planning estimates; lab cluster creation and image pulls are excluded.
>
> **Prerequisites**: Module 1.1 (Control Plane), Module 0.2 (Shell Mastery)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Lesson checked against the Kubernetes 1.37 documentation, release notes and source on 2026-12-02; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

**Short on time?** Practice this module in 3–5 minute bite-size lessons with [Daily Dojo](/daily/#cka-module-2.1) (8 units, browser-only progress, no analytics).

---

## What You'll Be Able to Do

After this module, you will be able to:
- **Implement** pods imperatively and declaratively with resource requests, probes, and security contexts
- **Diagnose** pod failures systematically across `Pending`, `ImagePullBackOff`, `CrashLoopBackOff`, readiness failures, and `OOMKilled`
- **Configure** liveness, readiness, and startup probes for applications with different startup and dependency behavior
- **Design** multi-container pods that use init containers, native sidecars, shared volumes, and shared networking appropriately
- **Evaluate** restart policies, lifecycle phases, and termination behavior when choosing how a workload should recover

---

## Why This Module Matters

Hypothetical scenario: your team deploys a small API behind a Service, the Deployment reports that the rollout completed, but users still receive intermittent connection failures. `kubectl get pods` shows some pods as `Running`, some as `CrashLoopBackOff`, and one as `Running` with `0/1` readiness. The fix is not to memorize one command; the fix is to read the pod as a bundle of scheduling decisions, container states, probes, events, logs, networking, and termination rules until the evidence points at the actual fault.

Pods are the atomic unit of deployment in Kubernetes. Every container you run lives inside a pod, and every Deployment, StatefulSet, DaemonSet, and Job creates pods as the execution objects that land on nodes. If pods feel vague, higher-level workloads become misleading because the controller may look healthy while the pod underneath is unscheduled, pulling the wrong image, failing a probe, running without traffic, or restarting faster than the application can write useful logs.

This module treats pods as an operational object rather than a YAML shape to copy. You will create pods quickly, convert imperative commands into manifests, add security and resource boundaries, reason about the lifecycle from init containers through graceful termination, and debug the common failure modes you will see in the CKA exam and in ordinary cluster work. By the end, `kubectl get pod`, `kubectl describe pod`, `kubectl logs`, and `kubectl exec` should feel like a connected workflow instead of four unrelated commands.

Think of a pod like an apartment. Containers are roommates sharing the apartment: they share the same address, the same network namespace, and optionally the same storage, but each still has its own process and filesystem view. When the apartment is removed, the roommates leave together; when one roommate listens on a port, another roommate cannot claim the same port inside that same apartment because the network address is shared.

---

## Pod Fundamentals: What Kubernetes Actually Schedules

A pod is the smallest deployable unit in Kubernetes, but that definition becomes useful only when you connect it to scheduling and failure behavior. The scheduler does not place an individual Linux process on a node; it places a pod spec, and the kubelet on that node asks the container runtime to create the containers described in that spec. That means node capacity, image pull permissions, init-container success, probes, restart rules, and termination policy all meet at the pod boundary.

The practical result is that a pod is both a wrapper around containers and a contract with the cluster. The spec says what should exist, the status says what happened when Kubernetes tried to make it exist, and the Events section explains the recent control-plane and kubelet decisions. A strong pod debugging habit starts by reading those three layers separately instead of treating the visible `STATUS` column as the whole story.

```
┌────────────────────────────────────────────────────────────────┐
│                           Pod                                   │
│                                                                 │
│   ┌─────────────────┐    ┌─────────────────┐                   │
│   │   Container 1   │    │   Container 2   │                   │
│   │   (main app)    │    │   (sidecar)     │                   │
│   │                 │    │                 │                   │
│   │   Port 8080     │    │   Port 9090     │                   │
│   └─────────────────┘    └─────────────────┘                   │
│            │                      │                             │
│            └──────────┬───────────┘                             │
│                       │                                         │
│              Shared Network Namespace                           │
│              • Same IP address                                  │
│              • localhost communication                          │
│              • Shared ports (can't conflict)                    │
│                                                                 │
│              Shared Volumes (optional)                          │
│              • Mount same volume                                │
│              • Share data between containers                    │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

The shared network namespace is the feature that most often surprises new operators. Two containers in the same pod communicate through `localhost`.

**Pause and predict:** two containers in the same pod both try to listen on port `8080`. What do you expect the second container to log, and how would the result differ if those containers were in separate pods? Make the prediction before reading on, because this is the exact mental model that prevents many confusing sidecar failures.

<details>
<summary>Check your prediction</summary>

All containers in a single pod share one network namespace and one pod IP. If a main application listens on port `8080`, the second container in that same pod fails to bind port `8080` (logging `address already in use`), so a helper in that same pod must use another port. Conversely, two separate pods receive different pod IP addresses, which means another pod can safely bind port `8080` without any port conflict.

</details>

The table below compares container and pod boundaries, because the shared runtime resources decide which problems belong to one container and which belong to the whole pod.

| Aspect | Container | Pod |
|--------|-----------|-----|
| Unit | Single process | Group of containers |
| Network | Shares the pod's network namespace | One network namespace for all its containers |
| IP Address | None of its own (uses the pod's) | One per pod |
| Storage | Own filesystem | Can share volumes |
| Lifecycle | Managed by pod | Managed by Kubernetes |

Pods exist because some containers are too tightly coupled to run as separate workloads. A log shipper that tails files from the main application, a service-mesh proxy that must sit beside the application, and an init container that prepares configuration before startup are all examples where scheduling and lifecycle coupling are useful. The tradeoff is that coupling also removes independent scaling, so a helper that needs its own rollout cadence or replica count should usually become a separate workload.

The pod is ephemeral by design, so you should not treat its name, IP, or local filesystem as stable infrastructure. A replacement pod may run on a different node with a different IP, and an `emptyDir` volume disappears when the pod is removed. Controllers and Services provide stable behavior above pods, but when a pod is failing, you still diagnose the pod itself because it is the object that exposes the direct evidence.

There is another subtle reason pods are the right level of abstraction: they let Kubernetes make placement decisions using the combined shape of the containers that must run together. If a main container needs `200m` CPU and a sidecar needs `50m`, the pod's scheduling footprint is the sum of those requests. That prevents Kubernetes from placing a helper somewhere the main application cannot run, and it also means an oversized sidecar can block the whole pod from scheduling even when the application itself looks small. Init containers change that arithmetic because they run before the app containers; [CKAD Module 4.3](../../../ckad/part4-environment/module-4.3-resources/) walks through the full calculation.

The pod boundary also determines how Kubernetes reports readiness. A pod is `Ready` only when every app container and every native sidecar is ready, so a quiet helper can keep the whole pod out of Service endpoints. That is usually desirable when the helper is essential, such as a proxy sidecar, but it is surprising when the helper is optional. If readiness should not depend on a helper, review whether that helper belongs in the same pod or whether its probe should be configured differently.

You should also separate pod identity from application identity. A pod name is a useful debugging handle, but it is not a durable address for clients, and a pod IP is not a stable endpoint to embed in configuration. Labels, selectors, and Services form the stable application-facing layer above pods. This module stays at pod level because you need that foundation before the next module shows how Deployments and ReplicaSets keep replacement pods aligned with a desired replica count.

---

## Creating Pods Quickly Without Losing Control

The fastest reliable workflow is to generate a correct starting point and then edit the fields that matter. During the CKA exam, `kubectl run` with `--dry-run=client -o yaml` gives you valid Kubernetes structure without forcing you to remember every field from scratch. In production-style work, the same habit helps you avoid typo-driven debugging because you start with an object shape produced by Kubernetes tooling and then review the resulting manifest before applying it.

```bash
# Create a simple pod (kubectl run creates a bare Pod; --restart defaults to Always)
kubectl run nginx --image=nginx:1.30

# Create pod and declare its container port
kubectl run nginx --image=nginx:1.30 --port=80

# Create pod with labels
kubectl run nginx --image=nginx:1.30 --labels="app=web,env=prod"

# Create pod with environment variables
kubectl run nginx --image=nginx:1.30 --env="ENV=production"

# Generate YAML without creating (essential for exam!)
kubectl run nginx --image=nginx:1.30 --dry-run=client -o yaml > pod.yaml
```

Imperative commands are excellent for speed, but they are not a substitute for understanding the manifest. A generated pod with no resource requests may schedule in a lightly used test cluster and fail to fit in a constrained cluster, while a pod using `nginx` without a tag can pull a different image later than the one you practiced with. Treat imperative creation as a template generator and verification tool, not as permission to stop thinking about the spec. The image tags in this module (`nginx:1.30`, the nginx stable branch, and `busybox:1.38.0`) are application versions checked on Docker Hub on 2026-12-02, not Kubernetes versions; the durable habit is to pin a tag, or a digest when you need the exact bytes, whatever the current release is.

```yaml
# pod.yaml
apiVersion: v1
kind: Pod
metadata:
  name: nginx
  labels:
    app: nginx
    env: production
spec:
  containers:
  - name: nginx
    image: nginx:1.30
    ports:
    - containerPort: 80
    resources:
      requests:
        memory: "64Mi"
        cpu: "100m"
      limits:
        memory: "128Mi"
        cpu: "200m"
```

The declarative manifest shows the operational contract more clearly than the command. Labels make the pod selectable by Services and other tools, the image tag makes runtime behavior more repeatable, and the resource requests tell the scheduler what capacity must be available before the pod can land. Limits add a guardrail after the pod starts, but they do not replace requests because scheduling decisions are made before the container consumes memory or CPU.

```bash
# Apply the pod
kubectl apply -f pod.yaml
```

When you operate a pod, use commands that reveal different layers of state. `kubectl get` answers whether Kubernetes has a current object and what high-level status it reports, `kubectl describe` combines selected spec fields with status and events, and `kubectl get -o yaml` shows the full API object. Deletion is also part of the lifecycle; a normal delete gives the workload time to shut down, while a forced delete is a troubleshooting tool that can hide application shutdown bugs if used casually.

```bash
# List pods
kubectl get pods
kubectl get pods -o wide        # Adds IP, NODE, NOMINATED NODE and READINESS GATES
kubectl get pods --show-labels  # Show labels

# Describe pod (detailed info)
kubectl describe pod nginx

# Get pod YAML
kubectl get pod nginx -o yaml

# Delete pod (graceful: waits for the termination grace period)
kubectl delete pod nginx

# Force deletion: the API server removes the object without waiting for the kubelet
kubectl delete pod nginx --grace-period=0 --force

# Watch pods
kubectl get pods -w
```

Most of a running pod's spec is immutable. A normal update may change only container and init-container images, `activeDeadlineSeconds`, additions to `tolerations`, and `terminationGracePeriodSeconds` in one narrow case; anything else, such as a new environment variable, is refused with `spec: Forbidden: pod updates may not change fields other than ...`. Labels and annotations live in `metadata` and can change freely. CPU and memory are the exception with their own path: since Kubernetes 1.35 you can resize a running pod's container requests and limits in place through the pod's `resize` subresource (`kubectl patch pod <pod> --subresource resize ...`), and CKAD Module 4.3 covers the rules. For any other spec change, edit the manifest and replace the pod. On the exam, `kubectl edit pod` on an immutable field saves your edit to a temporary file (`A copy of your changes has been stored to "/tmp/..."`), and `kubectl replace --force -f <that file>` deletes the pod and creates it again with your change. <!-- exam-version-literal: historical 1.35 -->

Security context is another field that belongs in the first pod lesson because it changes what the container is allowed to do once it starts. A pod can define defaults such as `runAsUser` and `fsGroup`, while an individual container can tighten settings such as privilege escalation and writable root filesystems. These settings do not make a vulnerable image safe by themselves, but they reduce the damage a process can do when the image or application misbehaves.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: sec-ctx-demo
spec:
  securityContext:
    runAsUser: 1000
    fsGroup: 2000
  containers:
  - name: myapp
    image: busybox:1.38.0
    command: [ "sh", "-c", "sleep 1h" ]
    securityContext:
      allowPrivilegeEscalation: false
      readOnlyRootFilesystem: true
```

Before running this, what output do you expect from `kubectl describe pod sec-ctx-demo` if the image starts successfully but the application tries to write under `/`? The important reasoning step is to separate container startup from application behavior: Kubernetes may start the container correctly, yet the process can still fail because the security context intentionally denies an unsafe filesystem write.

Resource settings deserve the same careful reading as security settings. A request is a scheduling promise: Kubernetes tries to place the pod only on a node that can satisfy the requested CPU and memory. A limit is a runtime boundary: the container may be throttled for CPU or killed for memory if it exceeds the configured ceiling. Many confusing pod failures start when teams set limits without understanding normal peak memory, then interpret `CrashLoopBackOff` as an application bug even though the prior state says `OOMKilled`.

For exam work, get comfortable generating YAML, editing only the required fields, and then validating the object shape before applying it. `kubectl apply --dry-run=server` is useful when available because it asks the API server to validate the object without persisting it, while `kubectl diff` can show what would change for an existing object. Those commands are not magic, but they slow down the exact class of mistakes that come from hurried indentation and wrong field placement.

The right amount of pod YAML depends on the task. A one-off debug pod can be intentionally small because it is disposable and created to answer a narrow question. A workload pod that represents a real service should include labels, a pinned image, resources, probes, and a security posture that matches the environment. The difference is not ceremony; it is whether a future operator can infer intent from the manifest instead of reverse-engineering it from cluster behavior.

---

## Lifecycle, Status, and Termination

Pod lifecycle language is precise, but `kubectl get pods` compresses several layers into one table. A pod phase such as `Pending` or `Running` describes the broad lifecycle state, while container states such as `Waiting`, `Running`, and `Terminated` describe the individual containers inside the pod. The visible `STATUS` column may show a waiting reason like `ImagePullBackOff` or `CrashLoopBackOff`, or an init progress string such as `Init:0/2`, so always confirm details with `describe` or the pod's `status` when the status is part of a diagnosis.

| Phase | Description |
|-------|-------------|
| **Pending** | Pod accepted, but one or more containers are not set up and running yet: waiting to be scheduled, pulling images, or running init containers |
| **Running** | Pod bound to a node, all containers created, at least one still running or starting or restarting |
| **Succeeded** | All containers terminated in success and will not be restarted |
| **Failed** | All containers terminated, and at least one terminated in failure (non-zero exit, or killed by the system) and will not be restarted |
| **Unknown** | Pod state cannot be obtained, usually because the node stopped reporting |

| State | Description |
|-------|-------------|
| **Waiting** | Not running yet: pulling the image, applying Secret data, or backing off before a restart (the reason says which) |
| **Running** | Executing without issues |
| **Terminated** | Finished execution (successfully or failed), with an exit code and reason |

The phase table is useful, but the transition path matters more during troubleshooting. `Pending` before scheduling usually points to resources, node selectors, affinity, taints, or missing scheduling capacity. `Pending` after scheduling can still involve image pulls, volume mounts, or init containers, and `Running` does not prove readiness because a container can be alive while a readiness probe keeps it out of Service endpoints. A crashing container does not send the pod back to `Pending`: with a restart policy that restarts it, the phase stays `Running` while the `STATUS` column shows `CrashLoopBackOff`.

```
┌────────────────────────────────────────────────────────────────┐
│                      Pod Lifecycle                              │
│                                                                 │
│   Pod created                                                   │
│       │                                                         │
│       ▼                                                         │
│   ┌─────────┐   not scheduled yet, pulling images,              │
│   │ Pending │   or init containers still running                │
│   └────┬────┘                                                   │
│        │ init done, app containers created                      │
│        ▼                                                        │
│   ┌─────────┐   container exits and its restart policy          │
│   │ Running │◄──restarts it (STATUS may show CrashLoopBackOff)  │
│   └────┬────┘                                                   │
│        │ all app containers terminated, none restarted          │
│        ├────────────────────────┐                               │
│        ▼                        ▼                               │
│   ┌───────────┐           ┌──────────┐                          │
│   │ Succeeded │           │  Failed  │                          │
│   │ (all ok)  │           │(≥1 fail) │                          │
│   └───────────┘           └──────────┘                          │
│                                                                 │
│   Unknown: the node stopped reporting the pod's state           │
└────────────────────────────────────────────────────────────────┘
```

Pod conditions add a second, finer view that the phase hides. `PodScheduled` says whether the scheduler bound the pod, `PodReadyToStartContainers` (stable in Kubernetes 1.37) says the sandbox and its network are set up, `Initialized` says every init container has completed or, for a native sidecar, started, `ContainersReady` says every container is ready, and `Ready` says the pod may receive Service traffic. When a condition is `False`, its `reason` and `message` usually name the blocker, for example `ContainersNotReady` with `containers with unready status: [web]`. <!-- exam-version-literal: historical 1.37 -->

The quickest status checks should become muscle memory because they answer different questions. A normal `get` tells you the aggregate readiness and restart count, `describe` shows events and selected lifecycle details, and JSONPath lets you extract exactly the field you need when the output table is too compressed. During an exam, those commands also save time because you can decide whether to inspect scheduling, image pulls, probes, or application logs next.

```bash
# Quick status (illustrative output)
kubectl get pod nginx
# NAME    READY   STATUS    RESTARTS   AGE
# nginx   1/1     Running   0          5m

# Pod conditions, one per line
kubectl get pod nginx -o jsonpath='{range .status.conditions[*]}{.type}={.status} {.reason}{"\n"}{end}'

# Container states
kubectl get pod nginx -o jsonpath='{.status.containerStatuses[0].state}'

# Check why a pod is pending
kubectl describe pod nginx | grep -A5 "Events:"
```

Termination is part of lifecycle, not an afterthought. When you delete a pod, the API server records a deletion timestamp and grace period, and `kubectl get pods` shows the pod as `Terminating`. The kubelet then runs each container's `preStop` hook, if it has one, and sends the container its stop signal: the image's `STOPSIGNAL`, or `SIGTERM` when the image sets none. At the same time the pod's EndpointSlice entries are marked terminating and not ready, so Services stop sending it new connections. When the grace period runs out, the kubelet sends `SIGKILL`. The `preStop` hook counts against the same grace period; if it is still running when the period expires, the kubelet grants one extra 2 seconds. The default grace period is 30 seconds, which is generous enough for many small services but still short enough that applications should handle their stop signal intentionally.

Native sidecars (init containers with `restartPolicy: Always`, covered below) change the shutdown order. The kubelet keeps them running until every app container has stopped, then stops them in the reverse of their order in the spec. They share the same grace period, so if the app containers use all of it, the sidecars get their stop signal and `SIGKILL` almost together; a non-zero exit code from a sidecar during pod shutdown is therefore normal.

You can override the grace period during deletion with `kubectl delete pod nginx --grace-period=5`, but that should be a deliberate choice. Short grace periods are useful for stuck test pods and urgent cleanup, while normal application pods need enough time to stop accepting work, finish in-flight requests, flush logs, and close connections. A forced deletion (`--grace-period=0 --force`) is different again: the API server deletes the object without waiting for the kubelet to confirm that the containers stopped, so they can keep running on the node for a while. If users see errors during rollouts, a too-short or ignored termination path is just as plausible as a bad image or a broken readiness probe.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: restart-demo
spec:
  restartPolicy: OnFailure   # Only restart if container fails
  containers:
  - name: worker
    image: busybox:1.38.0
    command: ["sh", "-c", "exit 1"]  # Will be restarted
```

**Pause and predict:** a pod with `restartPolicy: Always` has a container that exits with code `0`, while another pod with `restartPolicy: OnFailure` exits with the same code. Which one restarts, and what would you expect to see in `RESTARTS` after a few minutes? Answering this correctly shows that you are reading policy, exit code, and workload intent together.

<details>
<summary>Check your prediction</summary>

Restart policy controls what kubelet does after a container terminates, and it should match the workload shape. A pod configured with `restartPolicy: Always` restarts on exit `0` because it treats any container termination as an interruption. Conversely, `restartPolicy: OnFailure` does not restart on exit `0` because exit code `0` signals successful completion. Over time, `RESTARTS` climbs only for the `Always` pod, while the `OnFailure` pod remains stopped in `Completed` status with zero restarts.

| Policy | Behavior | Use Case |
|--------|----------|----------|
| `Always` (default) | Restart on any termination | Long-running services |
| `OnFailure` | Restart only on non-zero exit | Jobs that should retry on failure |
| `Never` | Never restart | One-time scripts, debugging |

For managed workloads, remember that controllers may create replacement pods even when an individual pod has a policy that does not restart a completed container.

</details>

Restart behaviour is no longer only a pod-level choice. With container restart rules, beta and on by default since Kubernetes 1.35, an app container or a regular init container can set its own `restartPolicy` (`Always`, `OnFailure` or `Never`) and add `restartPolicyRules` that match exit codes; a container without its own policy follows the pod's. Native sidecars always use `restartPolicy: Always` and ignore the pod-level field. So when a container restarts differently from what the pod's `restartPolicy` predicts, read the container's own fields before looking for a fault elsewhere ([CKA Module 5.2](../../part5-troubleshooting/module-5.2-application-failures/) covers the rules in depth). <!-- exam-version-literal: historical 1.35 -->

> **Feature-state snapshot — as of 2026-12, checked against the Kubernetes v1.37.0 feature gates, the 1.35 to 1.37 changelogs and the v1.37.0 kubectl source. Feature states change between releases; verify against the documentation for your cluster's version before relying on specifics.** <!-- exam-version-literal: historical 1.35 1.37 -->

| Pod behaviour | How you use it | State in Kubernetes 1.37 <!-- exam-version-literal: example 1.37 --> |
|---|---|---|
| Native sidecar containers | `initContainers[].restartPolicy: Always` | Stable; the `SidecarContainers` gate, always on since 1.33, was removed in 1.37 <!-- exam-version-literal: historical 1.33 1.37 --> |
| Container-level restart policy and rules | `containers[].restartPolicy`, `restartPolicyRules` | Beta, on by default since 1.35 (`ContainerRestartRules`) <!-- exam-version-literal: historical 1.35 --> |
| In-place resize of container CPU and memory | `kubectl patch pod ... --subresource resize` | Stable since 1.35 <!-- exam-version-literal: historical 1.35 --> |
| In-place resize of running non-sidecar init containers | same subresource | Stable in 1.37 <!-- exam-version-literal: historical 1.37 --> |
| In-place resize of pod-level resources | same subresource | Beta, on by default since 1.36 <!-- exam-version-literal: historical 1.36 --> |
| Resize progress conditions | `PodResizePending` (reason `Deferred` or `Infeasible`), `PodResizeInProgress` | Reported by the kubelet while a resize is waiting or being applied |
| `PodReadyToStartContainers` condition | `status.conditions` | Stable in 1.37 <!-- exam-version-literal: historical 1.37 --> |
| Ephemeral debug containers | `kubectl debug` | Stable; `--profile` defaults to `general` since kubectl 1.36, and `legacy` is deprecated with removal planned for 1.39 <!-- exam-version-literal: historical 1.36 1.39 --> |
| Custom stop signal per container | `lifecycle.stopSignal` | Alpha, off by default (`ContainerStopSignals`); rely on the image's `STOPSIGNAL` |

The commands below inspect container restart counts and termination states, so you can see how the kubelet records each container's exit history.

```bash
# Check restart count (illustrative output: RESTARTS shows how long ago the last restart was)
kubectl get pods
# NAME    READY   STATUS    RESTARTS      AGE
# nginx   1/1     Running   3 (45s ago)   10m

# Describe shows restart details
kubectl describe pod nginx | grep -A5 "Last State"
```

Lifecycle diagnosis becomes easier when you distinguish "the pod object exists" from "the workload is serving." A pod can exist in the API before it has a node, be assigned to a node before its image is available, start a container before the app has loaded configuration, and report `Running` before readiness allows traffic. Each stage has a different owner: scheduler, kubelet, container runtime, image registry, application process, and probe configuration all leave evidence in different places.

The `RESTARTS` column is a counter, not a root cause. A restart count of `0` can still hide a pod that never scheduled, and a high restart count does not tell you whether the cause is a bad command, a missing file, a failed liveness probe, or memory pressure. Pair the counter with `Last State`, exit code, Events, and previous logs. When those sources agree, you can fix the cause instead of treating the restart itself as the problem.

Graceful termination is also part of availability design. During deletion or rollout, an application that stops accepting new work quickly and finishes in-flight work cleanly can disappear from endpoints with little user impact. An application that ignores its stop signal or keeps advertising readiness while shutting down can create errors even though the pod eventually exits successfully. For that reason, readiness behavior and termination handling should be tested together, not only during emergency cleanup.

---

## Debugging Pods from Symptom to Evidence

Pod debugging is a narrowing process. Start with the visible symptom, choose the command that exposes the next layer, and avoid changing the object until you understand why it failed. If you patch an image, delete a pod, or widen a resource limit too early, you may erase the evidence that would have distinguished a registry problem from a scheduling problem or an application crash from a probe-induced restart.

```
Pod Problem
    │
    ├── kubectl get pods (check STATUS)
    │       │
    │       ├── Pending → kubectl describe (check Events)
    │       │               └── Insufficient resources, taints, unbound volumes, etc.
    │       │
    │       ├── ErrImagePull / ImagePullBackOff → kubectl describe (pull events)
    │       │               └── Wrong name or tag, registry auth, network
    │       │
    │       ├── CrashLoopBackOff → kubectl logs --previous (check app errors)
    │       │                        └── Application crash, missing config, etc.
    │       │
    │       └── Running but not working → kubectl exec (check inside)
    │                                       └── Network issues, wrong config, etc.
    │
    └── kubectl describe pod (always useful)
```

The Events section is where Kubernetes tells you what it tried to do recently. A scheduling failure may mention insufficient CPU, untolerated taints, node affinity mismatch, or volume attachment trouble. An image failure may show pull attempts, authentication errors, or a missing tag. Events are not permanent logs (by default the API server keeps them for one hour), so they are best used early, then paired with pod status and application logs.

```bash
# The trinity of debugging
kubectl get pod nginx              # What's the status?
kubectl describe pod nginx         # What's happening? (events)
kubectl logs nginx                 # What does the app say?

# Deeper investigation
kubectl exec -it nginx -- /bin/sh  # Get inside
kubectl events --for pod/nginx     # Events for one object, most recent last
kubectl events --types=Warning     # Only warnings in the namespace
kubectl top pod nginx              # Resource usage (if metrics-server)
```

Logs answer a different question from events: what did the application or container entrypoint say? For a restarting pod, the most important flag is often `--previous`, because the current container instance may be too new to contain the crash output. In multi-container pods, always specify `-c` when ambiguity matters; otherwise `kubectl logs` picks the container named in the `kubectl.kubernetes.io/default-container` annotation, or the first app container, and you may inspect the quiet helper while the main application is failing.

```bash
# Current logs
kubectl logs nginx

# Follow logs (like tail -f)
kubectl logs nginx -f

# Last 100 lines
kubectl logs nginx --tail=100

# Logs from last hour
kubectl logs nginx --since=1h

# Logs from specific container (multi-container pod)
kubectl logs nginx -c sidecar

# Previous container logs (after crash)
kubectl logs nginx --previous
```

`kubectl exec` is for inspecting a running container, not for proving the pod is healthy. It helps when the pod is running but behavior is wrong: the config file is not mounted, DNS resolution fails, a process environment variable is missing, or a sidecar cannot reach the main app over `localhost`. It needs the command to exist in the image: minimal images may have no shell, and many images lack tools such as `ps` or `curl`.

```bash
# Run a command
kubectl exec nginx -- ls /

# Interactive shell (/bin/sh works on most images; many images lack bash)
kubectl exec -it nginx -- /bin/sh

# Specific container in multi-container pod
kubectl exec -it nginx -c sidecar -- /bin/sh

# Run commands without shell
kubectl exec nginx -- cat /etc/nginx/nginx.conf
kubectl exec nginx -- env
```

If the container is crashing too quickly to exec into it, or its image has no shell, do not race the restart loop. Use logs, previous logs, and events first. For a running container whose image lacks tools, `kubectl debug` adds an ephemeral debug container to the running pod, for example `kubectl debug -it nginx --image=busybox:1.38.0 --target=nginx`; `--target` shares the target container's process namespace when the runtime supports it, so you can see its processes. `kubectl debug` can also copy a pod with changes (`--copy-to`) or open a shell on a node. Its `--profile` flag decides which security settings the debug container gets, and it defaults to `general`. Troubleshooting modules later in the CKA track use these in depth.

| Symptom | Cause | Solution |
|---------|-------|----------|
| `ErrImagePull` / `ImagePullBackOff` | Wrong image name or tag, or no registry access | Fix the image reference, check registry auth and pull events |
| `CrashLoopBackOff` | Container keeps exiting and being restarted | Check `logs --previous` and the last exit code |
| `Pending` with `FailedScheduling` events | No node has enough requested resources | Lower requests or add capacity |
| `Pending` (scheduling) | Taints, affinity rules | Check node taints and pod tolerations |
| `Init:CrashLoopBackOff` or `Init:Error` | An init container fails | Read that init container's logs with `-c` |
| `Running` but not ready | Readiness probe failing | Check probe configuration and app |
| `OOMKilled` | Out of memory | Measure usage, then raise the memory limit or fix the leak |

Hypothetical scenario: a pod shows `Running` but the Service sends no traffic to it, and the application log looks normal. The tempting move is to exec into the container and test the application manually, but the first useful clue is usually the `READY` column and the readiness-probe events in `kubectl describe pod`. A container can be alive and still excluded from endpoints because readiness is a routing signal, not a process-aliveness signal.

Which approach would you choose here and why: increasing the liveness probe timeout, removing the readiness probe, or checking the readiness endpoint dependency path first? The best answer depends on evidence, but you should be suspicious of probes that call external dependencies from liveness. A database outage should usually stop new traffic through readiness, not force the application into repeated restarts.

A useful debugging sequence is to ask, "Could this command possibly answer my current question?" If the pod is unscheduled, `kubectl exec` cannot help because there is no container to enter. If the image cannot be pulled, application logs cannot help because the process never started. If the pod is running but not ready, logs may help, but the probe events and endpoint state are usually more direct. This small discipline saves time under exam pressure and prevents destructive guesswork in real clusters.

When events mention insufficient resources, do not immediately delete random pods to make room. First inspect the requested resources on the failing pod and the allocatable capacity on candidate nodes, because the scheduler uses requests rather than current usage for placement. A node can look quiet in a momentary metrics view and still be unavailable for scheduling if its requested capacity is already committed. That distinction becomes important when teams over-request memory or copy limits into requests without measuring.

When logs are empty, widen your thinking rather than assuming the logging system failed. The container may be exiting before the application initializes logging, the entrypoint may be wrong, the image may lack the expected shell, the application may write its log to a file instead of standard output, or a security context may block a filesystem write needed during startup. `describe` can show command, image, state, and events, while `get pod -o yaml` exposes the resolved spec. Together they often reveal a mismatch between the manifest you intended and the container that actually ran.

For multi-container pods, always name the container you are inspecting when the symptom involves a specific process. A sidecar can be healthy while the main app crashes, and the main app can be healthy while a proxy sidecar blocks traffic. The `READY` count includes native sidecars as well as app containers, but the per-container status in `describe` tells you which one is waiting, terminated, or restarting. That per-container view is the difference between a fast fix and a misleading aggregate status.

---

## Multi-Container Pods, Init Containers, and Shared Volumes

Multi-container pods are powerful because they make tight coupling explicit. Containers in the same pod are scheduled together, share the pod IP, can communicate over `localhost`, and can mount the same volumes. That is ideal for helpers that are meaningless without the main application, but it is a poor fit for independently scalable services because the pod is the scaling unit.

```
┌────────────────────────────────────────────────────────────────┐
│                Multi-Container Patterns                         │
│                                                                 │
│   Sidecar                    Ambassador             Adapter     │
│   ┌──────────────────┐       ┌──────────────────┐  ┌─────────┐ │
│   │ ┌────┐  ┌────┐   │       │ ┌────┐  ┌────┐   │  │┌────┐   │ │
│   │ │Main│  │Log │   │       │ │Main│  │Proxy│  │  ││Main│   │ │
│   │ │App │──│Ship│   │       │ │App │──│     │──┼──││App │   │ │
│   │ └────┘  └────┘   │       │ └────┘  └────┘   │  │└──┬─┘   │ │
│   │   Main + Helper  │       │   Proxy outbound │  │   │     │ │
│   └──────────────────┘       └──────────────────┘  │┌──▼──┐  │ │
│                                                    ││Adapt│  │ │
│   Examples:                  Examples:             ││Log  │  │ │
│   - Log collectors           - Service mesh proxy  │└─────┘  │ │
│   - Config reloaders         - Database proxy      │Transform│ │
│   - Git sync                 - Auth proxy          └─────────┘ │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

The sidecar pattern keeps a helper beside the main application for the lifetime of the pod. A log shipper that tails application logs from a shared volume is the classic example, but the same pattern appears in proxies, certificate refreshers, and config reloaders. The design works when the helper and main app should be created, moved, restarted, and deleted as one unit.

Kubernetes has a built-in form of this pattern, the native sidecar: an init container with `restartPolicy: Always`. It differs from simply listing the helper as a second entry under `containers` in three ways that matter in practice:

- **Start order.** Init containers start one at a time in spec order. A native sidecar counts as started once its process is running, or once its `startupProbe` succeeds if it has one, and only then does the kubelet start the next init container and, after all of them, the app containers. Two regular app containers start with no ordering guarantee, so a log shipper or proxy may come up after the application has already written or sent its first data.
- **Readiness.** A native sidecar's `readinessProbe` counts toward the pod's `Ready` condition, just like an app container's. Regular init containers cannot have probes at all.
- **Shutdown and completion.** On deletion the kubelet stops the app containers first and the native sidecars afterwards, in reverse spec order, so a log shipper can read the last lines. A native sidecar also never keeps a finished pod `Running`: when every app container of a Job's pod completes, the sidecars are stopped and the pod completes, which a second regular container would prevent.

A native sidecar restarts whenever it exits, whatever the pod's `restartPolicy` says, and it can be restarted without restarting the application containers. Use a regular second container only when start and stop order do not matter.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: web-with-sidecar
spec:
  initContainers:
  # Native sidecar: starts before the app container and stops after it
  - name: log-shipper
    image: busybox:1.38.0
    restartPolicy: Always
    command: ["sh", "-c", "tail -F /var/log/nginx/access.log"]
    volumeMounts:
    - name: logs
      mountPath: /var/log/nginx

  containers:
  # Main application container
  - name: web
    image: nginx:1.30
    ports:
    - containerPort: 80
    volumeMounts:
    - name: logs
      mountPath: /var/log/nginx

  volumes:
  - name: logs
    emptyDir: {}
```

The shared `emptyDir` volume in this pod is created when the pod is assigned to a node and removed when the pod is gone. That makes it useful for transient coordination between containers, such as generated files, rendered configuration, or logs being consumed by a sidecar. Mounting it over `/var/log/nginx` also hides what the image put there: the official nginx image links its log files to standard output, and the empty volume replaces those links, so nginx writes real files the sidecar can read (and `kubectl logs -c web` no longer shows access lines). It is not durable storage, so if you need data to survive pod replacement, you should move to a PersistentVolume-backed pattern in a later storage module.

Regular init containers solve a different problem: ordered startup. They run before app containers, they run sequentially, and each one must complete successfully before the next init container or any regular container starts. This is the right tool for preparing files, waiting for a dependency, or performing a one-time setup step that should not remain running beside the application.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: init-demo
spec:
  # Init containers run first, in order
  initContainers:
  - name: wait-for-db
    image: busybox:1.38.0
    command: ['sh', '-c', 'until nc -z db-service 5432; do echo waiting for db; sleep 2; done']

  - name: init-config
    image: busybox:1.38.0
    command: ['sh', '-c', 'echo "config initialized" > /config/ready']
    volumeMounts:
    - name: config
      mountPath: /config

  # App containers start after all init containers succeed
  containers:
  - name: app
    image: registry.example.com/myapp:2.4.1   # placeholder for your application image
    volumeMounts:
    - name: config
      mountPath: /config

  volumes:
  - name: config
    emptyDir: {}
```

| Use Case | Example |
|----------|---------|
| Wait for dependency | Wait for database to be ready |
| Setup configuration | Clone git repo, generate config |
| Database migrations | Run migrations before app starts |
| Register with service | Register instance with external system |
| Download assets | Fetch static files from object storage |

Stop and think: your web application needs a configuration file generated from a template before the app starts, and it also needs a log-shipping helper for the whole runtime. Which container pattern handles each requirement, and can both patterns appear in the same pod? The answer is yes: use a regular init container for the completed setup work and a native sidecar for the long-running helper. If the sidecar is listed after the setup container in `initContainers`, it starts only after the setup has finished.

When an init container fails, app containers do not start. With `restartPolicy: Always` or `OnFailure`, the kubelet restarts the failing init container with a growing back-off, and `kubectl get pods` shows a status such as `Init:Error` or `Init:CrashLoopBackOff` until the init step succeeds or you change the spec; with `restartPolicy: Never`, a failed init container fails the whole pod. That makes init containers a useful guardrail for preconditions, but it also means a fragile dependency check can prevent otherwise healthy application code from even starting.

Init containers should do work that is safe to repeat. Because Kubernetes may retry them after failure, an init container that runs a migration, writes external state, or registers with a remote system should be idempotent or guarded by the external system. A simple file-rendering init container is naturally repeatable; a database migration may need application-level migration tooling that records applied versions. If the setup step cannot tolerate retries, it probably needs a more explicit Job or release process.

Sidecars have the opposite lifetime problem. They continue running beside the main application, so they must be cheap enough to exist per pod replica and reliable enough not to hold the pod hostage. A log shipper that consumes too much memory can cause the pod to be killed even if the main application is efficient, and a proxy sidecar with a failing readiness check can remove the application from traffic. The helper is part of the workload footprint, not a free accessory.

Shared volumes are a coordination tool, not a synchronization protocol. If one container writes a file and another reads it, you still need to reason about timing, partial writes, permissions, and cleanup. Init containers avoid many timing issues because they complete before app containers start, while sidecars require the main application to handle files changing during runtime. That distinction is why the same `emptyDir` volume can be safe in an init pattern and fragile in a long-running producer-consumer pattern.

When you choose between one pod with two containers and two pods with a Service, ask who owns failure. If the helper failing means the application instance is useless, keep them together and let the pod represent that shared fate. If the helper can fail independently, scale independently, or serve multiple application instances, split it out. Kubernetes gives you both tools, and the better design is the one whose failure boundary matches the real system.

---

## Probes, Readiness, and Runtime Health

Kubernetes cannot automatically know whether your process is useful just because it is running. A web server process may be alive but deadlocked, an API may be serving only errors while a cache warms, and a slow legacy application may need a long startup window before normal health checks make sense. Probes let you describe those distinctions so kubelet can restart truly unhealthy containers and Services can route traffic only to ready pods.

| Probe | Purpose | Action on Failure | When to Use |
|-------|---------|-------------------|-------------|
| **Startup** | Checks if the application has started successfully | Kubelet stops the container; its restart policy decides whether it starts again | For slow-starting legacy applications that need extra time to initialize without failing liveness checks. |
| **Liveness** | Checks if the application is healthy and running | Kubelet stops the container; its restart policy decides whether it starts again | To recover from deadlocks or application crashes where the process is running but unresponsive. |
| **Readiness** | Checks if the application is ready to accept traffic | Pod's `Ready` condition becomes `False`; Services stop sending it new traffic; nothing is restarted | When the app is running but temporarily unable to serve traffic (e.g., loading large caches, database connection dropped). |

The most important probe distinction is the consequence of failure. Liveness failure stops the container, so it should detect conditions that a restart can plausibly fix, such as a stuck process. Readiness failure removes the pod from normal Service traffic, so it should detect whether the application can accept traffic right now. Startup failure protects slow starters by disabling liveness and readiness checks until startup succeeds or the startup budget is exhausted.

Probes can use HTTP, TCP, gRPC, or command execution, and the mechanism should match the signal you actually need. An HTTP readiness endpoint can check whether the application has loaded config and opened required pools, while a TCP socket probe only proves that something accepts connections on a port. A gRPC probe calls the standard gRPC health-checking service in the application. An exec probe is flexible, but it runs inside the container and can become expensive or brittle if it shells out to slow commands every few seconds.

Every probe has timing fields with API defaults that apply when you leave them out. Read them together, because they define the real failure budget:

| Field | Default | Meaning |
|-------|---------|---------|
| `initialDelaySeconds` | `0` | Wait after the container starts before the first check |
| `periodSeconds` | `10` | Time between checks |
| `timeoutSeconds` | `1` | How long one check may take before it counts as failed |
| `successThreshold` | `1` | Consecutive successes to count as passing again (must be `1` for liveness and startup) |
| `failureThreshold` | `3` | Consecutive failures before the probe is considered failed |

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: probe-demo
spec:
  containers:
  - name: myapp
    image: nginx:1.30
    ports:
    - containerPort: 80

    # 1. Startup Probe: allow up to 300 seconds (30 * 10) for slow start
    startupProbe:
      httpGet:
        path: /
        port: 80
      failureThreshold: 30
      periodSeconds: 10

    # 2. Liveness Probe: Restart if deadlocked
    livenessProbe:
      exec:
        command:
        - cat
        - /usr/share/nginx/html/index.html
      initialDelaySeconds: 5
      periodSeconds: 5

    # 3. Readiness Probe: Stop sending traffic if backend disconnected
    readinessProbe:
      tcpSocket:
        port: 80
      initialDelaySeconds: 5
      periodSeconds: 10
```

**Pause and predict:** if a pod's liveness probe passes but its readiness probe fails, what will `kubectl get pods` show in the `READY` and `STATUS` columns, and will the pod be restarted? Make your prediction before checking the result below.

<details>
<summary>Check your prediction</summary>

STATUS stays `Running`, READY is not full (for example `0/1`), and a readiness failure does not restart the container. The kubelet leaves the container running and sets the pod's `Ready` condition to `False`; the pod's EndpointSlice entries report it as not ready, so Services stop sending it traffic until the probe succeeds again.

</details>

Probe configuration is a balancing act, not a checkbox. Timeouts that are too short can restart healthy but temporarily slow applications, while thresholds that are too lenient can leave dead pods receiving traffic or stuck containers running too long. When debugging a probe issue, read the endpoint behavior, the timeout, the failure threshold, and the period together because those four values define the real failure budget: with the defaults, a liveness probe acts only after three consecutive failed checks, ten seconds apart, each allowed one second.

Hypothetical scenario: during a load test, the database slows down and the application health endpoint waits on a database query. If that endpoint is used for liveness with a one-second timeout, Kubernetes may restart the application repeatedly, adding more cold starts and making the database pressure worse. A better design usually keeps liveness focused on internal process health and uses readiness to stop new traffic when dependencies are temporarily unavailable.

Startup probes are especially useful for applications that have a long but legitimate initialization path. Without a startup probe, liveness may begin judging the container before the application has loaded indexes, warmed caches, or completed startup migrations. With a startup probe, kubelet gives the application a separate startup budget before liveness becomes active. That does not mean the app can start forever; it means the startup failure budget is explicit and separate from normal runtime health.

Readiness should be conservative enough to protect users but not so broad that every dependency blip drains all capacity. A readiness endpoint that checks database connectivity may be appropriate for a request path that always needs the database, while a service with degraded-but-useful behavior might expose a readiness check based on local queue capacity or critical configuration. The pod lesson is that Kubernetes will follow the signal you provide, so the endpoint has to represent the traffic decision you actually want.

Liveness should be cheap, local, and meaningful. If the probe command forks a heavy process every few seconds, the health check itself can become load. If the probe tests only that a TCP port is open, it may miss application deadlock. The best liveness signal is one that answers, "Is this process stuck in a way a restart is likely to repair?" rather than "Can every downstream dependency answer right now?"

When a probe fails, inspect both the Kubernetes event and the endpoint manually from the same perspective if possible. An HTTP endpoint that works from your laptop may fail from kubelet because it binds only to localhost inside the container (the kubelet probes the pod IP), requires a Host header, uses the wrong path, or responds slower than the configured timeout. The `Unhealthy` event tells you that kubelet judged a check failed; manual testing helps explain why the application behaved that way under the probe configuration.

---

## Pod Networking and Direct Inspection

Kubernetes gives every pod its own IP address, and containers inside the pod share that IP. This model is simpler than host-port thinking because pods can communicate with other pods directly, while containers in the same pod use `localhost` for intra-pod traffic. The tradeoff is that pod IPs are ephemeral, so direct pod-to-pod access is useful for debugging but Services are the stable abstraction for normal traffic.

```
┌────────────────────────────────────────────────────────────────┐
│                     Pod Networking                              │
│                                                                 │
│   Every pod gets a unique IP address                           │
│   Containers in pod share that IP                              │
│   Pods can communicate with all other pods (no NAT)            │
│                                                                 │
│   ┌───────────────────────┐    ┌───────────────────────┐       │
│   │ Pod A (10.244.1.5)    │    │ Pod B (10.244.2.8)    │       │
│   │ ┌─────┐    ┌─────┐    │    │ ┌─────┐              │       │
│   │ │ C1  │    │ C2  │    │    │ │ C1  │              │       │
│   │ │:80  │    │:9090│    │    │ │:8080│              │       │
│   │ └──┬──┘    └──┬──┘    │    │ └──┬──┘              │       │
│   │    │          │       │    │    │                 │       │
│   │    └────┬─────┘       │    │    │                 │       │
│   │         │ localhost   │    │    │                 │       │
│   └─────────┼─────────────┘    └────┼─────────────────┘       │
│             │                       │                          │
│             └───────────────────────┘                          │
│                Can reach each other directly                   │
│                10.244.1.5:80 ←→ 10.244.2.8:8080               │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

When you test networking, be clear about which path you are testing. A sidecar calling `localhost:80` tests intra-pod communication, a separate debug pod calling a pod IP tests pod-network reachability, and a client using a Service name tests selector, endpoint, and kube-proxy or data-plane behavior. Those are different questions, so do not let one successful request convince you that the whole path is healthy.

```bash
# Containers in same pod communicate via localhost
# Container 1 (nginx on port 80)
# Container 2 can reach it at localhost:80

# Example: request the main app from a busybox sidecar (busybox has wget, not curl)
kubectl exec pod-name -c sidecar -- wget -qO- http://localhost:80/
```

```bash
# Get pod IP (illustrative output)
kubectl get pod nginx -o wide
# NAME    READY   STATUS    RESTARTS   AGE   IP           NODE       NOMINATED NODE   READINESS GATES
# nginx   1/1     Running   0          5m    10.244.1.5   worker-1   <none>           <none>

# Get IP with jsonpath
kubectl get pod nginx -o jsonpath='{.status.podIP}'

# Get all pod IPs
kubectl get pods -o custom-columns='NAME:.metadata.name,IP:.status.podIP'
```

Direct inspection is especially useful when readiness is failing. If the application responds from inside the pod but not through the Service, inspect labels, selectors, endpoints, and readiness. If it fails from inside the pod, inspect the process, port, local config, and sidecar interaction before blaming cluster networking. The clean diagnostic habit is to move one hop at a time instead of testing the longest path first.

The pod network model also explains why host networking assumptions can be misleading. A container port in the pod spec documents what the container intends to expose, but it does not by itself publish that port outside the pod or create a Service. A Service selects pods by labels and sends traffic to matching ready endpoints, while a direct pod IP bypasses that selector logic. If direct pod access works but Service access fails, your next question should be about labels, selectors, readiness, and endpoint generation rather than the application listener.

DNS troubleshooting follows the same path-by-path method. A pod can fail to resolve a Service name because CoreDNS is unavailable, because the query uses the wrong namespace, or because the Service does not exist. A direct pod IP test skips DNS entirely, so it is useful for isolating name resolution from raw connectivity. In early pod debugging, you are not expected to master every network plugin detail, but you are expected to avoid mixing DNS, Service selection, readiness, and pod-local process checks into one vague "network issue."

Security context and networking can intersect in small ways. A non-root container may be unable to bind a privileged port, and a read-only root filesystem may block an application from writing a generated config file needed before it listens. Those failures can look like network failures from outside because the port never opens. When a pod does not accept traffic, inspect the process logs and container state before assuming the cluster network dropped packets.

---

## Patterns & Anti-Patterns

Good pod design starts with honest coupling. If containers must share a lifecycle, share files through a transient volume, or communicate over `localhost` as one logical unit, a pod-level pattern is appropriate. If they need independent scaling, independent deployment, or separate ownership, forcing them into one pod creates operational friction that will show up later during rollouts and incidents.

| Pattern | When to Use It | Why It Works | Scaling Consideration |
|---------|----------------|--------------|-----------------------|
| Generate YAML with `--dry-run=client -o yaml` | You need a fast, valid starting manifest | Kubernetes tooling creates the object skeleton and reduces syntax mistakes | Review and commit the final YAML when the object matters beyond a quick task |
| Native sidecar for tightly coupled helpers | A helper must live beside one app instance and start before it | Shared network and volumes make coordination simple; start and stop order are guaranteed | The sidecar scales only when the main app scales |
| Init container for ordered setup | Setup must complete before the app starts | Init containers run sequentially and gate app startup | Slow or fragile init work delays pod readiness |
| Readiness for traffic control | The app is alive but not ready for requests | Service endpoints exclude unready pods without restarting them | Bad readiness checks can remove too much capacity |
| Resource requests and limits | You need predictable scheduling and containment | Requests guide scheduling; limits cap consumption | Limits that are too tight can cause `OOMKilled` or throttling |

Anti-patterns usually come from treating a pod as a small virtual machine. A pod can contain multiple containers, but it is still meant to represent one deployable unit, not a collection of unrelated services. The better alternative is almost always to split independent concerns into separate workloads and connect them through Services, queues, or storage interfaces that match their real lifecycle.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Putting unrelated services in one pod | They cannot scale, roll out, or fail independently | Use separate Deployments and connect through a Service |
| Using `latest` tags | A recreated pod may run a different image than the one tested | Pin a versioned tag or immutable digest |
| Checking databases in liveness probes | Dependency slowness causes restarts that amplify outages | Use readiness for dependency availability and liveness for process health |
| Omitting resource requests | Scheduler cannot reserve realistic capacity | Set CPU and memory requests based on measured behavior |
| A log shipper or proxy as a second regular container | No start order: it may miss the app's first output or traffic, and it keeps a finished Job pod running | Make it a native sidecar (`initContainers` with `restartPolicy: Always`) |
| Debugging only with `kubectl exec` | Crash loops and scheduling failures may have no running shell to inspect | Start with `get`, `describe`, events, and logs, then exec or `kubectl debug` when the container is stable |

The pattern tables are not rules to apply blindly; they are prompts for operational fit. A small learning pod can be created imperatively and deleted minutes later, while a production workload should be expressed in version-controlled manifests or higher-level workload objects. Similarly, a sidecar is elegant when the helper is bound to exactly one application instance, and awkward when the helper becomes a shared service in disguise.

---

## Decision Framework

Use this framework when you are deciding what to do with a pod problem or pod design. The first question is whether you are creating, debugging, or modeling coupling, because those paths use different evidence. Creation work starts from spec quality, debugging starts from status and events, and coupling decisions start from lifecycle and scaling.

```
Need a pod?
    │
    ├── Quick exam or throwaway test?
    │       └── Use kubectl run, then generate YAML if fields need editing.
    │
    ├── Repeatable workload definition?
    │       └── Write or generate YAML, pin images, add labels, resources, and probes.
    │
    ├── Pod is not starting?
    │       └── Read STATUS, describe Events, then inspect image, scheduling, and init state.
    │
    ├── Pod starts but receives no traffic?
    │       └── Check READY, readiness probe events, labels, selectors, and endpoints.
    │
    ├── Need to change a running pod's spec?
    │       └── Image or CPU/memory? Update or resize. Anything else? Replace the pod.
    │
    └── Helper container needed?
            ├── Runs before app and exits? Use an init container.
            └── Runs beside app for its lifetime? Use a native sidecar.
```

| Decision | Choose This | When the Evidence Shows | Watch Out For |
|----------|-------------|-------------------------|---------------|
| Imperative command | `kubectl run` | You need speed or a generated starting point | Missing fields must still be reviewed |
| Declarative pod YAML | `kubectl apply -f` | You need repeatability and exact spec control | Standalone pods are rarely the final production controller |
| Init container | `initContainers` | Setup must complete before app startup | Dependency waits can block the whole pod |
| Native sidecar | `initContainers` with `restartPolicy: Always` | Helper must share lifecycle, network, or files, and start before the app | No independent scaling for the helper |
| Readiness probe | `readinessProbe` | Traffic should pause without a restart | Probe must reflect request-serving ability |
| Liveness probe | `livenessProbe` | Restart is likely to repair the process | External dependency checks can cause restart storms |

For exam tasks, this framework turns into a time-saving order of operations. Generate the smallest valid object, apply it, observe the status, and then use the most specific command that answers the next question. For real operations, the same order prevents guesswork because every change is tied to evidence: events for scheduling and image pulls, logs for application crashes, probes for readiness and restart behavior, and exec for live in-container inspection.

---

## Did You Know?

- Kubernetes gives a pod a single IP address shared by all containers in that pod, which is why two containers in the same pod cannot both bind the same port on that IP.
- The default pod termination grace period is 30 seconds, and a `preStop` hook spends part of it, so an application that ignores its stop signal may look fine during normal operation and still cause errors during rollout or deletion.
- Regular init containers run to completion before app containers start, and they cannot have liveness, readiness, or startup probes because their job is to finish. A native sidecar is the exception: it is an init container that keeps running, and it may have all three probes.
- A probe's defaults are a 10-second period, a 1-second timeout and a failure threshold of 3, so a probe you write without timing fields acts only after three consecutive failed checks, about 20 seconds after the first failure.

---

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Using `latest` tag | It feels convenient during testing, but a later pod recreation may pull a different image. | Pin a version tag such as `nginx:1.30` or use an immutable image digest for critical workloads. |
| No resource requests | The pod may run in a quiet lab, so the missing scheduling signal is easy to miss. | Set CPU and memory requests that reflect measured minimum needs, then add limits deliberately. |
| Ignoring `kubectl describe` events | Operators jump straight to logs even when the container never started. | Read Events for scheduling, image pull, mount, and probe failures before changing the spec. |
| Forgetting `--previous` on crash loops | The current restarted container may not contain the crash message yet. | Use `kubectl logs POD --previous` and inspect `Last State` in `describe`. |
| Checking dependencies in liveness | Teams reuse a broad `/health` endpoint for every probe. | Keep liveness focused on internal process health and put dependency readiness in readiness checks. |
| Forgetting `-c` in multi-container pods | `kubectl logs` or `exec` falls back to the default container, which may be the wrong one. | Specify `-c container-name` whenever the pod has more than one container. |
| Editing a running pod's env, ports or volumes | Most of the pod spec is immutable, so the update is refused with `pod updates may not change fields other than ...`. | Change the manifest and replace the pod (`kubectl replace --force -f`), or change the controller's template. |
| Treating pod IPs as stable | Direct pod IP tests work once, which can hide the replacement behavior. | Use pod IPs for debugging and Services for stable application traffic. |
| Using forced deletion as a normal habit | It clears stuck pods quickly but skips the shutdown path you need to validate, and the containers may still be running. | Prefer normal deletion, and reserve `--grace-period=0 --force` for deliberate cleanup cases. |

---

## Quiz

<details>
<summary>1. Your pod is <code>Pending</code> for several minutes, and <code>kubectl logs</code> returns an error because no container has started. What do you check first, and why?</summary>

Start with `kubectl describe pod <name>` (or `kubectl events --for pod/<name>`) and read the Events because a `Pending` pod may not have a running container to produce logs. Events can show insufficient CPU or memory, node affinity mismatch, untolerated taints, volume problems, or image pull messages. If scheduling failed, application logs are irrelevant because kubelet never started the container. If the pod was scheduled and is waiting on an image pull or init work, the same describe output points you to that layer next.

</details>

<details>
<summary>2. A pod shows <code>CrashLoopBackOff</code> with many restarts after a new image rollout. Which commands give the fastest useful evidence, and what are you looking for?</summary>

Run `kubectl logs <pod> --previous` first because the previous container instance often contains the crash message that disappeared when the container restarted. Then run `kubectl describe pod <pod>` and inspect `Last State`, exit code, restart count, and Events. Exit code `137` means the container was killed with `SIGKILL`, and with reason `OOMKilled` it points to memory, while ordinary non-zero exits usually point back to the application command, configuration, or dependencies. You should avoid deleting the pod before collecting that evidence because replacement can reset the most useful context.

</details>

<details>
<summary>3. Your application needs a generated config file before startup and a log shipper during runtime that must see the very first log line. How should you structure the pod, and what failure behavior should you expect?</summary>

Use two entries under `initContainers`: first a regular init container that writes the configuration into a shared volume, then the log shipper with `restartPolicy: Always`, which makes it a native sidecar. The app container goes under `containers`. The kubelet runs the config writer to completion, then starts the sidecar, and starts the app only after the sidecar has started, so the shipper is already reading when the first line is written. If the config writer fails, nothing after it starts and the pod shows an `Init:` status while the kubelet retries it. On deletion the app stops first and the sidecar last, so the shipper can read the final lines.

</details>

<details>
<summary>4. A pod is <code>Running</code> but shows <code>0/1</code> in the <code>READY</code> column, and users cannot reach it through the Service. What is the most likely pod-level area to inspect?</summary>

Inspect the readiness probe and the Service endpoint path before assuming the process is dead. A `Running` pod with `0/1` readiness means the container can be alive while Kubernetes considers it not ready for traffic. `kubectl describe pod` should show `Unhealthy` readiness events and a `Ready` condition of `False`, and endpoint inspection can confirm whether the pod is marked not ready for the Service. Liveness is different: if liveness were failing repeatedly, you would expect restarts rather than only a readiness count problem.

</details>

<details>
<summary>5. During a database slowdown, pods repeatedly restart because <code>/health</code> checks the database and is configured as a liveness probe. Why does this make the outage worse, and how would you redesign the probes?</summary>

The liveness probe tells kubelet to stop the container when the endpoint fails or times out `failureThreshold` times in a row, so database slowness turns into application restarts. Those restarts drop in-flight work, create cold starts, and can add more load to the dependency when each pod reconnects. Move dependency-sensitive checks into readiness so the pod stops receiving new traffic without being killed. Keep liveness focused on conditions a restart can repair, such as an internal deadlock or a process that cannot answer a cheap local check.

</details>

<details>
<summary>6. A sidecar cannot connect to the main container on <code>localhost:8080</code>, and both containers are in the same pod. What pod facts guide your diagnosis?</summary>

Containers in the same pod share a network namespace, so `localhost:8080` should reach the main container if the main process is actually listening on that port. Check whether the main application bound to a different port, bound only after startup work, or crashed after the sidecar began trying to connect; a native sidecar starts before the app containers, so it must retry until the app listens. Also confirm there is no port conflict because two containers in the same pod cannot both bind the same port on the shared pod IP. `kubectl logs -c`, `kubectl exec -c`, and `kubectl describe pod` together separate app behavior from pod-level networking assumptions.

</details>

<details>
<summary>7. You generated a pod manifest with <code>kubectl run --dry-run=client -o yaml</code>, edited it, and now it fails with <code>ImagePullBackOff</code>. What should you inspect before changing unrelated fields?</summary>

Inspect the image name, tag, registry path, and image pull events in `kubectl describe pod`. `ImagePullBackOff` means Kubernetes tried to pull the image, failed (the tag does not exist, the registry is unavailable, or authentication is missing), and is now waiting before the next attempt. Resource requests, probes, and security context may still matter later, but they do not explain a failed image pull before the container starts. Fix the image reference or registry access first (`kubectl set image` may change a running pod's image), then wait for the pod to move into the next lifecycle stage.

</details>

<details>
<summary>8. You run <code>kubectl edit pod web</code> to add an environment variable, and kubectl refuses with <code>pod updates may not change fields other than</code>. What happened, and what is the fastest correct fix on the exam?</summary>

Most of a pod's spec is immutable after creation; only images, `activeDeadlineSeconds`, added tolerations and a narrow `terminationGracePeriodSeconds` case may change through a normal update, and CPU and memory change only through the `resize` subresource. An environment variable is none of these, so the API server refused the update with `spec: Forbidden`. `kubectl edit` kept your change in a temporary file and printed its path; run `kubectl replace --force -f <that file>`, which deletes the pod and creates it again with the new spec. For a pod that a Deployment owns, change the Deployment's template instead, because the controller would recreate the pod from the old template.

</details>

---

## Hands-On Exercise

Exercise scenario: in a kind cluster that this exercise creates and deletes, you build a pod with a regular init container, a native log-reading sidecar and an nginx web container, then prove from the pod's own status that the init container finished before the sidecar and the web container started, watch a readiness probe hold the pod out of service without restarting anything, prove that the sidecar reads the web container's access log through a shared volume, watch the API server refuse a change to an immutable field, and delete the pod while a `preStop` hook spends part of its grace period. Short troubleshooting drills on the same cluster follow.

This exercise was NOT EXECUTED for this revision of the lesson. Each task states the expected result, derived from the Kubernetes 1.37 and kind v0.33.0 behaviour cited in Sources, not from a recorded run: record what your cluster actually shows, and when it differs, treat the difference as the thing to explain. <!-- exam-version-literal: example 1.37 -->

Read each task as a miniature troubleshooting lab, not just a typing exercise. Predict the output before you run each block, and after each command ask which component (API server, scheduler, kubelet, or application) produced the answer.

### Setup

You need Docker with a running daemon on a cgroup v2 host, kind v0.33.0, a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image, and network access to Docker Hub for the two application images. The Kubernetes 1.37 kubelet refuses to start on cgroup v1 by default, so the block checks the cgroup version Docker reports. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block first refuses to run if this shell already records a lab cluster, so a second Setup cannot overwrite the first run's names. It checks the `kubectl` client minor and stops outside 1.36 to 1.38, checks that Docker answers and reports cgroup version 2, and records the ID of the Docker daemon that answered, so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. Each failed check prints why and ends the block with a non-zero status. It makes a private, empty directory with `mktemp -d`, derives a per-run cluster name from that directory's random suffix, so two runs never share a name, and writes the daemon ID into a `docker-id` file in that directory before it creates anything, so the record survives a lost shell. It creates the cluster with the Docker provider from the `kindest/node:v1.37.0` image pinned by digest (the digest the kind v0.33.0 release notes publish for that image, recorded in `docs/pins/kubernetes.yaml`) and writes the cluster's kubeconfig only into the run's directory, so your usual kubeconfig is not changed. It then creates the `pod-lab` namespace and waits for its `default` ServiceAccount, which the controller manager creates a moment after the namespace: until it exists, the API server refuses any Pod in the namespace with `error looking up service account pod-lab/default`. <!-- exam-version-literal: example 1.36 1.38 -->

The block defines two functions. `podlab` runs `kubectl` with this run's kubeconfig, its context `kind-<cluster name>`, the `pod-lab` namespace, a `kubectl` cache directory inside the run directory, and a 30-second limit on each API request, so discovery and HTTP caches for this cluster never land in your home directory and no request can hang a block; `wait` and `delete` keep their own `--timeout` deadlines. `podlab_must_fail` runs a `podlab` command that the task expects to fail, inside an `if`: it passes only when the command fails and its error contains the text the task names, and otherwise prints an `UNEXPECTED:` line and returns a non-zero status.

The lab uses two application images, each pinned by tag and by its Docker Hub index digest as checked on 2026-12-02: `nginx:1.30.8`, the current release of the nginx stable branch, because it serves files over HTTP and writes an access log, and `busybox:1.38.0`, because it is small and has the `sh`, `tail`, `wget`, `grep` and `timeout` commands the tasks need. Both tags are application versions, not Kubernetes versions. Every command run inside a container goes through `timeout 20`, so a stuck command ends with a non-zero status instead of hanging the session.

```bash
podlab() {
  command kubectl --kubeconfig "${PODLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$PODLAB_DIR/cache" --request-timeout=30s \
    --context "kind-${PODLAB_CLUSTER:?run the Setup block first}" --namespace pod-lab "$@"
}
podlab_must_fail() {  # usage: podlab_must_fail '<text the error must contain>' <podlab arguments...>
  local out
  if out=$(podlab "${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
PODLAB_NGINX=nginx:1.30.8@sha256:755983e0e0e568e4c86297cc91485d7a6f9fb73e42d8a19cdba3eac9e8b8cfc9
PODLAB_BUSYBOX=busybox:1.38.0@sha256:a46257e06c82ad85242d0d38077d0a52d9896389ca60a1a59d3463db586e5fa4
podlab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${PODLAB_CREATED:-} || -n ${PODLAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${PODLAB_CLUSTER:-unknown}'; run podlab_cleanup first." >&2
  false
elif [[ -z $podlab_minor || $podlab_minor -lt 36 || $podlab_minor -gt 38 ]]; then
  echo "kubectl client minor '${podlab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2
  false
elif ! podlab_cgroup=$(docker info --format '{{.CgroupVersion}}' 2>/dev/null); then
  echo 'This lab needs a running Docker daemon; start it first.' >&2
  false
elif [[ $podlab_cgroup != 2 ]]; then
  echo "Docker reports cgroup version '${podlab_cgroup}'; the Kubernetes 1.37 kubelet needs a cgroup v2 host." >&2
  false
elif ! PODLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $PODLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset PODLAB_DOCKER_ID
  false
else
  PODLAB_DIR=$(mktemp -d /tmp/cka-podlab.XXXXXXXX) &&
    PODLAB_CLUSTER=cka-podlab-$(printf %s "${PODLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$PODLAB_DOCKER_ID" > "$PODLAB_DIR/docker-id" &&
    printf 'PODLAB_DIR=%s\nPODLAB_CLUSTER=%s\nPODLAB_DOCKER_ID=%s\n' "$PODLAB_DIR" "$PODLAB_CLUSTER" "$PODLAB_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$PODLAB_CLUSTER" \
      --kubeconfig "$PODLAB_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    PODLAB_CREATED=true &&
    command kubectl --kubeconfig "$PODLAB_DIR/kubeconfig" --cache-dir "$PODLAB_DIR/cache" --request-timeout=30s \
      --context "kind-$PODLAB_CLUSTER" create namespace pod-lab &&
    podlab wait --for=create serviceaccount/default --timeout=60s &&
    podlab version
fi
```

Continue only when the block printed the `PODLAB_DIR=...`, `PODLAB_CLUSTER=...` and `PODLAB_DOCKER_ID=...` lines, kind reported the cluster ready, `namespace/pod-lab created` and `serviceaccount/default condition met` appeared, and `podlab version` shows a server version of `v1.37.0`. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the run directory with `kept_id=$(<"$PODLAB_DIR/docker-id"); rm -f "$PODLAB_DIR/docker-id" && rmdir "$PODLAB_DIR" && unset PODLAB_DIR PODLAB_CLUSTER PODLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$PODLAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$PODLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails, so the cluster can survive a failed Setup. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `PODLAB_CREATED=true` and then the Cleanup block below. If the listing succeeds and does not show the name, remove the run's directory with `rm -rf "$PODLAB_DIR/cache"; rm -f "$PODLAB_DIR/kubeconfig"; kept_id=$(<"$PODLAB_DIR/docker-id"); rm -f "$PODLAB_DIR/docker-id" && rmdir "$PODLAB_DIR" && unset PODLAB_DIR PODLAB_CLUSTER PODLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$PODLAB_DIR/docker-id"; false; }`.

`podlab` refuses to run when `PODLAB_DIR` or `PODLAB_CLUSTER` is unset, so a new terminal cannot silently fall back to another cluster: Bash prints `PODLAB_DIR: run the Setup block first` and runs nothing. Even with the variables pasted into another terminal, the lab kubeconfig contains only this run's cluster.

Every command this exercise expects the API server to refuse runs through `podlab_must_fail`, which keeps the command inside an `if`, so the refusal is the normal path and does not end a shell that has `errexit` set. Each task block chains its steps with `&&`, so a failed step stops the block with a non-zero status before any later check can run. An `UNEXPECTED:` line, or a block that stops early, means something was accepted, refused for another reason, or did not answer: stop and explain the difference before going on. Log lines are hints; every claim the tasks make is proved from the pod's status or from a command run in a container.

### Task 1: Create the Pod and Prove the Start Order

Create `webapp`: a regular init container `init-setup` writes the page nginx will serve, a native sidecar `log-reader` follows nginx's access log, and the `web` container runs nginx with a readiness probe for a page that does not exist yet and a five-second `preStop` sleep inside a 20-second grace period. Two `emptyDir` volumes carry the page and the log. The sidecar's shell traps the stop signal so that it exits promptly at shutdown instead of waiting for `SIGKILL`. Predict the `READY` column before you run it.

```bash
podlab apply -f - <<EOF &&
apiVersion: v1
kind: Pod
metadata:
  name: webapp
  labels:
    app: webapp
spec:
  terminationGracePeriodSeconds: 20
  initContainers:
  - name: init-setup
    image: $PODLAB_BUSYBOX
    command: ['sh', '-c', 'echo "Init complete" > /shared/index.html']
    volumeMounts:
    - name: shared
      mountPath: /shared
  - name: log-reader
    image: $PODLAB_BUSYBOX
    restartPolicy: Always
    command: ['sh', '-c', 'trap "exit 0" TERM; tail -F /logs/access.log & wait']
    volumeMounts:
    - name: logs
      mountPath: /logs
  containers:
  - name: web
    image: $PODLAB_NGINX
    ports:
    - containerPort: 80
    readinessProbe:
      httpGet:
        path: /ready.html
        port: 80
      periodSeconds: 2
    lifecycle:
      preStop:
        sleep:
          seconds: 5
    volumeMounts:
    - name: shared
      mountPath: /usr/share/nginx/html
    - name: logs
      mountPath: /var/log/nginx
  volumes:
  - name: shared
    emptyDir: {}
  - name: logs
    emptyDir: {}
EOF
  podlab wait pod/webapp --for=jsonpath='{.status.containerStatuses[0].started}'=true --timeout=180s &&
  podlab get pod webapp &&
  podlab get pod webapp -o jsonpath='{range .status.initContainerStatuses[*]}init {.name}: exit={.state.terminated.exitCode} reason={.state.terminated.reason} running-since={.state.running.startedAt}{"\n"}{end}{range .status.containerStatuses[*]}app {.name}: started={.started} ready={.ready} restarts={.restartCount}{"\n"}{end}'
```

Expected results: `pod/webapp created`, then `pod/webapp condition met` once the `web` container has started (the first run pulls both images, so it can take a minute). `get pod` prints one row: `webapp` with READY `1/2`, STATUS `Running`, RESTARTS `0`. The `2` counts the sidecar and the web container; the `1` is the sidecar, which has no readiness probe and so is ready once it runs, while `web` is not ready because `/ready.html` returns 404. The JSONPath lines read `init init-setup: exit=0 reason=Completed running-since=`, `init log-reader: exit= reason= running-since=<timestamp>` and `app web: started=true ready=false restarts=0`: the regular init container has terminated, the sidecar is still running. If the wait times out, run `podlab describe pod webapp` and read the Events: an image pull failure stops this task before anything else matters.

Now prove the order from the timestamps the kubelet recorded, not from logs. The block reads when `init-setup` finished, when `log-reader` started and when `web` started, refuses if any is missing, and checks that each step began no earlier than the one before it. The timestamps have one-second resolution, so two of them can be equal.

```bash
podlab_init_done=$(podlab get pod webapp -o jsonpath='{.status.initContainerStatuses[?(@.name=="init-setup")].state.terminated.finishedAt}') &&
  podlab_sidecar_start=$(podlab get pod webapp -o jsonpath='{.status.initContainerStatuses[?(@.name=="log-reader")].state.running.startedAt}') &&
  podlab_web_start=$(podlab get pod webapp -o jsonpath='{.status.containerStatuses[?(@.name=="web")].state.running.startedAt}') &&
  if [[ -z $podlab_init_done || -z $podlab_sidecar_start || -z $podlab_web_start ]]; then
    echo "UNEXPECTED: a timestamp is missing (init done '$podlab_init_done', sidecar '$podlab_sidecar_start', web '$podlab_web_start')." >&2
    false
  elif [[ $podlab_sidecar_start < $podlab_init_done || $podlab_web_start < $podlab_sidecar_start ]]; then
    echo "UNEXPECTED: order init $podlab_init_done, sidecar $podlab_sidecar_start, web $podlab_web_start" >&2
    false
  else
    echo "Order proven: init-setup finished $podlab_init_done, log-reader started $podlab_sidecar_start, web started $podlab_web_start"
  fi
```

Expected result: one line that starts `Order proven:` with three UTC timestamps in non-decreasing order. The timestamps are RFC 3339 strings in one format, so comparing them as text compares them as times.

- [ ] Explained why READY says `1/2` and which container the `1` is.
- [ ] Explained why the sidecar could not have started before `init-setup` finished.

### Task 2: Read the Readiness Effect From the Pod's Conditions

`web` is running but not ready. Read the conditions, prove that the readiness failure restarted nothing, then create the page the probe asks for and watch the pod become ready. Predict the value of `restartCount` at the end.

```bash
podlab get pod webapp -o jsonpath='{range .status.conditions[*]}{.type}={.status} {.reason}{"\n"}{end}' &&
  podlab_msg=$(podlab get pod webapp -o jsonpath='{.status.conditions[?(@.type=="ContainersReady")].message}') &&
  if [[ $podlab_msg != 'containers with unready status: [web]' ]]; then
    echo "UNEXPECTED: ContainersReady message is '$podlab_msg'." >&2
    false
  else
    echo "Not ready because of: $podlab_msg"
  fi &&
  podlab exec webapp -c web -- timeout 20 sh -c 'echo ok > /usr/share/nginx/html/ready.html' &&
  podlab wait pod/webapp --for=condition=Ready --timeout=60s &&
  podlab wait pod/webapp --for=jsonpath='{.status.containerStatuses[0].restartCount}'=0 --timeout=10s &&
  podlab get pod webapp
```

Expected results: the condition list shows `PodReadyToStartContainers=True`, `Initialized=True`, `Ready=False ContainersNotReady`, `ContainersReady=False ContainersNotReady` and `PodScheduled=True` (the order of the lines may differ). The check prints `Not ready because of: containers with unready status: [web]`: the sidecar is not named, because it is ready. After the page exists, the next probe gets HTTP 200, `wait` prints `pod/webapp condition met` twice, and `get pod` shows READY `2/2`, STATUS `Running`, RESTARTS `0`. The readiness failures never restarted `web`; they only kept the pod's `Ready` condition `False`. `podlab events --for pod/webapp` lists the `Unhealthy` readiness events with the 404, as a hint of what the kubelet saw.

- [ ] Named the condition and the reason that kept the pod out of service.
- [ ] Explained why `restartCount` stayed `0`.

### Task 3: Prove the Sidecar Reads the Web Container's Log

Send one request over the pod's `localhost` from the sidecar and one over the pod network from a separate client pod, then count both requests in the log file from inside the sidecar. Predict whether `kubectl logs webapp -c web` shows the requests.

```bash
podlab exec webapp -c log-reader -- timeout 20 wget -qO- http://127.0.0.1/ &&
  podlab_ip=$(podlab get pod webapp -o jsonpath='{.status.podIP}') &&
  [[ -n $podlab_ip ]] &&
  podlab run client --image="$PODLAB_BUSYBOX" --restart=Never --command -- wget -qO- -T 10 "http://$podlab_ip/" &&
  podlab wait pod/client --for=jsonpath='{.status.phase}'=Succeeded --timeout=120s &&
  podlab logs client &&
  podlab exec webapp -c web -- timeout 20 sh -c 'test -f /var/log/nginx/access.log && ! test -L /var/log/nginx/access.log && echo "access.log is a regular file"' &&
  podlab exec webapp -c log-reader -- timeout 20 grep -c '"GET / HTTP/1.1" 200' /logs/access.log &&
  podlab delete pod client --timeout=60s
```

Expected results: the sidecar's request prints `Init complete`, the page `init-setup` wrote. `pod/client created`, then `condition met` when the client pod reaches `Succeeded`, which means its `wget` exited `0`; `logs client` prints `Init complete` again. The `web` container reports `access.log is a regular file`: the `emptyDir` mounted over `/var/log/nginx` hid the image's links to standard output. The `grep -c` in the sidecar prints `2`, one line per request, and exits non-zero if it finds none, which would stop the block. The probe requests are in the same file with the path `/ready.html`, so they do not match. Finally `pod "client" deleted from pod-lab namespace`. `podlab logs webapp -c log-reader --tail=5` shows the same lines as `tail` printed them, a hint only; `podlab logs webapp -c web` shows nginx's startup messages but no request lines, because nginx now writes them to the file.

- [ ] Named the network path each of the two requests tested.
- [ ] Explained why the web container's own logs no longer show the requests.

### Task 4: Watch the API Server Refuse an Immutable Change

Try to add an environment variable to the running `web` container with a JSON patch, prove nothing changed, then make two changes that are allowed: a label and the image. Predict which component refuses the patch and whether the label succeeds.

```bash
podlab_must_fail 'spec: Forbidden: pod updates may not change fields other than' \
    patch pod webapp --type=json -p '[{"op":"add","path":"/spec/containers/0/env","value":[{"name":"MODE","value":"debug"}]}]' &&
  if ! podlab_env=$(podlab get pod webapp -o jsonpath='{.spec.containers[0].env}'); then
    echo 'UNEXPECTED: reading the pod failed, so nothing is proven.' >&2
    false
  elif [[ -n $podlab_env ]]; then
    echo "UNEXPECTED: env was stored: $podlab_env" >&2
    false
  else
    echo 'The refused patch stored nothing.'
  fi &&
  podlab label pod webapp tier=frontend &&
  podlab get pod webapp -L tier
```

Expected results: `Failed as expected:` followed by `The Pod "webapp" is invalid: spec: Forbidden: pod updates may not change fields other than` and the list of updatable fields (container and init-container images, `activeDeadlineSeconds`, additions to `tolerations`, and the `terminationGracePeriodSeconds` case), then a diff of the change it refused. The next line reads `The refused patch stored nothing.` The label is metadata, so `pod/webapp labeled` follows, and `get pod -L tier` shows a TIER column with `frontend`. Task 6 changes an image in place, the other kind of allowed update.

- [ ] Explained why the label succeeded and the environment variable did not.
- [ ] Named the two ways to give a running workload a new environment variable.

### Task 5: Delete the Pod and Watch the Grace Period

Delete `webapp` without waiting, read the grace period the API server recorded, watch the pod report `Terminating`, and time how long it takes to disappear. The `preStop` sleep must finish before nginx gets its stop signal, and then the sidecar stops last. Predict the shortest possible time.

```bash
podlab_start=$SECONDS &&
  podlab delete pod webapp --wait=false &&
  podlab wait pod/webapp --for=jsonpath='{.metadata.deletionGracePeriodSeconds}'=20 --timeout=5s &&
  podlab get pod webapp &&
  podlab wait --for=delete pod/webapp --timeout=90s &&
  podlab_elapsed=$((SECONDS - podlab_start)) &&
  if ((podlab_elapsed < 5)); then
    echo "UNEXPECTED: the pod was gone after ${podlab_elapsed}s, before the 5-second preStop sleep could finish." >&2
    false
  else
    echo "webapp was deleted after ${podlab_elapsed}s, inside its 20-second grace period."
  fi
```

Expected results: `pod "webapp" deleted from pod-lab namespace` right away, because `--wait=false` returns once the API server has recorded the deletion; then `condition met`, because the pod still exists with `deletionGracePeriodSeconds` `20`. `get pod` shows STATUS `Terminating`. The `wait --for=delete` prints `pod/webapp condition met` once the kubelet has stopped every container and the object is gone, and the last line reports at least 5 seconds, usually well under 20: the `preStop` sleep held `web` for 5 seconds, nginx then received its image's stop signal, `SIGQUIT`, and shut down gracefully with no open connections, and the trapped sidecar exited as soon as it got its signal. Without the `trap`, the sidecar's shell would ignore the signal as process 1 of its container and be killed only at the end of the 20 seconds.

- [ ] Explained what `--wait=false` changes and what it does not.
- [ ] Explained why the sidecar stopped after `web` and not before.

### Task 6: Troubleshooting Drills on the Same Cluster

Three short drills reuse the evidence habits from Tasks 1 to 5. Each block deletes the pods it created as its last step.

Drill A: a crash loop. Predict the exit code and what `--previous` shows.

```bash
podlab run failing --image="$PODLAB_BUSYBOX" --command -- sh -c 'echo "config file missing"; exit 1' &&
  podlab wait pod/failing --for=jsonpath='{.status.containerStatuses[0].lastState.terminated.exitCode}'=1 --timeout=120s &&
  podlab get pod failing &&
  podlab logs failing --previous &&
  podlab delete pod failing --timeout=60s
```

Expected results: `pod/failing created`, then `condition met` once the container has exited with code `1` and been restarted at least once. `get pod` shows RESTARTS of at least `1` with the time since the last restart, and STATUS `Error`, `CrashLoopBackOff` or briefly `Running`, depending on where the back-off is. `logs --previous` prints `config file missing`, the output of the instance that exited; the exit code came from the pod status. `podlab describe pod failing` would show the same in `Last State`. The delete prints `pod "failing" deleted from pod-lab namespace`.

Drill B: a bad image tag, fixed in place. Predict whether `set image` is allowed on a bare pod.

```bash
podlab run broken --image=nginx:1.30.8-does-not-exist &&
  podlab wait pod/broken --for=jsonpath='{.status.containerStatuses[0].state.waiting.reason}'=ImagePullBackOff --timeout=180s &&
  podlab get pod broken &&
  podlab set image pod/broken broken="$PODLAB_NGINX" &&
  podlab wait pod/broken --for=condition=Ready --timeout=180s &&
  podlab get pod broken &&
  podlab delete pod broken --timeout=60s
```

Expected results: `pod/broken created`, then `condition met` once the waiting reason reaches `ImagePullBackOff` (it alternates with `ErrImagePull` between attempts), and `get pod` shows READY `0/1` with one of those two statuses. `podlab describe pod broken` shows the `Failed` pull events with the registry's answer. `set image` prints `pod/broken image updated`, because the image is one of the fields a pod update may change, and the pod becomes ready: `get pod` shows READY `1/1` and STATUS `Running`. The delete prints `pod "broken" deleted from pod-lab namespace`.

Drill C: generate, review and apply a manifest. Predict the `restartPolicy` the generated YAML contains.

```bash
podlab run quick --image="$PODLAB_NGINX" --labels=app=web,env=test --port=80 --env=MODE=drill \
    --dry-run=client -o yaml > "$PODLAB_DIR/quick.yaml" &&
  grep -nE 'restartPolicy|containerPort|MODE' "$PODLAB_DIR/quick.yaml" &&
  podlab apply -f "$PODLAB_DIR/quick.yaml" &&
  podlab wait pod/quick --for=condition=Ready --timeout=120s &&
  podlab get pod quick --show-labels &&
  podlab delete -f "$PODLAB_DIR/quick.yaml" --timeout=60s &&
  rm -f -- "$PODLAB_DIR/quick.yaml"
```

Expected results: nothing is created by the first command; `grep` prints the lines with `containerPort: 80`, `name: MODE` and `restartPolicy: Always`, the default of `kubectl run`. The apply prints `pod/quick created`, the wait prints `condition met`, and `get pod --show-labels` shows LABELS `app=web,env=test`. The delete prints `pod "quick" deleted from pod-lab namespace`, and the manifest is removed from the run directory.

- [ ] Proved the exit code from the pod status before reading the previous logs.
- [ ] Explained why `set image` worked when the environment patch in Task 4 did not.

### Success Criteria

- [ ] Can create pods with imperative commands and generate YAML with `--dry-run=client -o yaml`
- [ ] Can explain pod lifecycle phases, conditions and restart-policy behavior from observed status
- [ ] Can debug with `kubectl get`, `describe`, `logs`, `events` and `exec` in the right order
- [ ] Can create multi-container pods with init containers, native sidecars, and shared volumes, and prove their start order
- [ ] Can choose readiness, liveness, and startup probes based on failure consequences
- [ ] Removed the lab cluster and its run directory with the ownership-checked cleanup

### Cleanup

Remove only what Setup created: this run's kind cluster (which also removes every exercise object) and the run's private directory. The function refuses to run unless this session created the cluster, `PODLAB_DIR` has the `/tmp/cka-podlab.XXXXXXXX` shape Setup's `mktemp` gives it, and the run directory still holds the `docker-id` record Setup wrote, with the same ID as `PODLAB_DOCKER_ID`. It derives the cluster name from that directory, as Setup did, and refuses a `PODLAB_CLUSTER` that names any other cluster, so it can never delete another run's cluster. It then refuses, keeping everything, unless Docker still answers from that daemon, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by its per-run name with the Docker provider and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's `kubectl` cache directory, kubeconfig, and any manifest Drill C left behind. It removes the daemon record and the directory last, and only when nothing else is left in the directory, so a rerun still finds the record. It never touches another kind cluster, your usual kubeconfig, or your own `kubectl` cache.

```bash
podlab_cleanup() {
  local clusters cluster daemon recorded extra
  [[ ${PODLAB_CREATED:-} == true && ${PODLAB_DIR:-} =~ ^/tmp/cka-podlab\.[[:alnum:]]{8}$ && -d $PODLAB_DIR && -n ${PODLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  cluster=cka-podlab-$(printf %s "${PODLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  if [[ -n ${PODLAB_CLUSTER:-} && $PODLAB_CLUSTER != "$cluster" ]]; then
    echo "PODLAB_CLUSTER '$PODLAB_CLUSTER' does not belong to $PODLAB_DIR (expected '$cluster'); nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$PODLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$PODLAB_DOCKER_ID" ]]; then
    echo "The daemon record $PODLAB_DIR/docker-id is missing or differs from PODLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run podlab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$cluster" --kubeconfig "$PODLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $PODLAB_DIR until deletion of $cluster is confirmed." >&2; return 1
  fi
  if grep -qx -- "$cluster" <<<"$clusters"; then
    echo "kind still lists $cluster; run podlab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$PODLAB_DIR/cache" && rm -f -- "$PODLAB_DIR/kubeconfig" "$PODLAB_DIR/kubeconfig.lock" "$PODLAB_DIR/quick.yaml" || return
  if ! extra=$(find "$PODLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
    echo "Cluster $cluster is gone, but $PODLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run podlab_cleanup again." >&2; return 1
  fi
  rm -f -- "$PODLAB_DIR/docker-id" && rmdir -- "$PODLAB_DIR" || { printf '%s\n' "$recorded" > "$PODLAB_DIR/docker-id"; return 1; }
  echo "Removed kind cluster $cluster and $PODLAB_DIR."
  unset PODLAB_CREATED PODLAB_CLUSTER PODLAB_DIR PODLAB_DOCKER_ID PODLAB_NGINX PODLAB_BUSYBOX podlab_minor podlab_cgroup \
    podlab_init_done podlab_sidecar_start podlab_web_start podlab_msg podlab_ip podlab_env podlab_start podlab_elapsed
  unset -f podlab podlab_must_fail
}
podlab_cleanup
```

Expected result: kind prints `Deleting cluster "cka-podlab-..."`, then the final line reads `Removed kind cluster cka-podlab-<suffix> and /tmp/cka-podlab.<suffix>.` There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. If Cleanup reports that the run directory holds files this lab did not create, you saved other files there: move them out of the run directory, keep this shell and its variables, and run the Cleanup block again; the daemon record is still in place, the cluster is already gone, kind treats deleting it again as a no-op, and the block re-checks the listing before it removes the record and the empty directory and clears the variables. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `rm -f "$PODLAB_DIR/kubeconfig" "$PODLAB_DIR/kubeconfig.lock"` and run the Cleanup block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If any other step fails, fix the cause it reports and run the Cleanup block again. If you lose the Bash session, recover in a new one with the `PODLAB_DIR=...` line Setup printed (if you no longer have it, `ls -d /tmp/cka-podlab.*` shows run directories, and each cluster name is `cka-podlab-` plus its directory's suffix in lower case), and take the daemon ID from the run's own record with `PODLAB_DOCKER_ID=$(<"$PODLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone. Confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `PODLAB_CREATED=true` and the Cleanup block. You do not set `PODLAB_CLUSTER`: Cleanup derives the cluster name from the run directory, and if `PODLAB_CLUSTER` holds any other name it refuses and removes nothing; an empty or unset value means no name was supplied. It deletes the cluster through the run's own kubeconfig with `KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$cluster" --kubeconfig "$PODLAB_DIR/kubeconfig"`, so kind never touches your usual kubeconfig. Do this only for a run directory and cluster you know this exercise created.

### Prediction Cards

Each card states a common misconception. Decide why it is wrong before you open the answer.

**Card A: Two containers in one pod can both bind port 8080, because each container has its own IP.** An engineer places two web services inside the same pod manifest and configures both processes to listen on port 8080. The team assumes each container receives an independent network namespace and unique IP address, allowing identical ports to coexist without socket collisions.

<details>
<summary>Check your prediction</summary>

Failure layer: Pod network namespace boundary versus independent container networking conflation. Next action: understand that containers in the same pod share a single network namespace and one pod IP, so they communicate over localhost and cannot bind the same port; the second container fails with a bind error such as `address already in use`; two different pods can both listen on port 8080 because each pod receives its own distinct IP address; configure co-located containers in the same pod to use distinct port numbers, or separate the workloads into distinct pods if they must each bind port 8080.

</details>

**Card B: `restartPolicy: OnFailure` restarts a container that exits 0, because the pod is supposed to keep running.** An operator writes a batch processing pod with `restartPolicy: OnFailure` and notices that the worker process exits cleanly after completing its calculation. The engineer expects kubelet to restart the container immediately to keep the pod running continuously alongside long-lived services.

<details>
<summary>Check your prediction</summary>

Failure layer: Pod restart policy semantics versus process exit code evaluation conflation. Next action: understand that exit code 0 indicates clean, successful completion, so `restartPolicy: OnFailure` leaves the container stopped and transitions the pod to `Completed` without incrementing `RESTARTS`; kubelet restarts containers on exit code 0 only when the effective policy is `Always`; `OnFailure` restarts containers only on non-zero exit codes; a container's own `restartPolicy` or `restartPolicyRules`, when set, overrides the pod's policy for that container; choose `restartPolicy: Always` for long-running daemons that must continuously run, and use `OnFailure` or `Never` for run-to-completion batch tasks.

</details>

**Card C: A failing readiness probe restarts the container, because the pod is not ready.** A developer observes that an application pod fails its readiness check when an external database connection temporarily drops. The developer assumes that kubelet will kill and recreate the unhealthy container to restore normal serving capacity across the cluster.

<details>
<summary>Check your prediction</summary>

Failure layer: confusing a readiness failure with a container restart. Next action: a failing readiness probe does not restart the container. STATUS stays `Running` and READY is not full, such as `0/1`, while the pod's EndpointSlice entries report it as not ready, so Services stop sending it traffic. A liveness or startup failure can kill the container. Whether it starts again still follows the restart policy, and `Never` does not restart.

</details>

**Card D: A pod IP is a stable address, so other applications should call it directly.** A platform team discovers that backend microservices can reach each other directly using internal pod IP addresses. They hardcode these specific IP values into upstream client configuration files to bypass service discovery abstractions and avoid extra routing hops.

<details>
<summary>Check your prediction</summary>

Failure layer: treating a pod IP as a durable client address. Next action: use the pod IP only as a short-lived debugging handle. A container restart inside the same pod keeps that IP. Deleting the pod and creating a replacement assigns a new IP. Point clients at a Service.

</details>

---

## Sources

Each entry names what it backs. Kubernetes behaviour was checked on 2026-12-02 against the current kubernetes.io pages (which serve the Kubernetes 1.37 documentation), the v1.37.0 source tag, and the 1.35 to 1.37 changelogs; where the documentation and the v1.37.0 source disagree, the lesson follows the source. kind behaviour was checked against the kind v0.33.0 release notes, and the nginx and busybox tags and digests against Docker Hub, on the same date. <!-- exam-version-literal: historical 1.35 1.37 -->

- [Pods](https://kubernetes.io/docs/concepts/workloads/pods/) — pods as the smallest deployable unit, one or more containers sharing network and storage, and pods created by workload controllers.
- [Pod Lifecycle](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/) — the phase definitions, container states, pod conditions, restart policy and the container-level `restartPolicy` and `restartPolicyRules`, and native sidecars ignoring the pod-level policy.
- [Termination of Pods](https://kubernetes.io/docs/concepts/workloads/pods/pod-termination/) — the termination sequence, the `preStop` hook spending the grace period with a one-off 2-second extension, the image `STOPSIGNAL` or the runtime default `SIGTERM`, terminating endpoints reported as not ready, the 30-second default, forced deletion, and shutdown with sidecars; `ContainerStopSignals` and `lifecycle.stopSignal`.
- [Sidecar Containers](https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/) — a native sidecar as an init container with `restartPolicy: Always`; the next init container starts once the sidecar has started or its startup probe succeeded; its readiness probe counts toward the pod's readiness; it stops after the app containers, in reverse spec order, and does not keep a Job's pod from completing; non-zero sidecar exit codes during shutdown are normal.
- [Init Containers](https://kubernetes.io/docs/concepts/workloads/pods/init-containers/) — init containers run in order and must each complete before the next starts and before app containers start, regular init containers take no probes, and a failed init container is retried or fails the pod according to `restartPolicy`.
- [Liveness, Readiness, and Startup Probes](https://kubernetes.io/docs/concepts/workloads/pods/probes/) and [Configure Liveness, Readiness and Startup Probes](https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/) — probe types and mechanisms (HTTP, TCP, gRPC, exec), what each failure does, the startup probe disabling the others, and the probe timing fields.
- [Probe defaults, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go) — `SetDefaults_Probe` (`timeoutSeconds` 1, `periodSeconds` 10, `successThreshold` 1, `failureThreshold` 3) and the default `terminationGracePeriodSeconds` from `DefaultTerminationGracePeriodSeconds`. <!-- exam-version-literal: example 1.37 -->
- [Pod update validation, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go) — `updatablePodSpecFields` and the `pod updates may not change fields other than` refusal in `ValidatePodUpdate`, and `validateSleepAction`, which keeps a `sleep` hook within the grace period. <!-- exam-version-literal: example 1.37 -->
- [Pod status generation, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/status/generate.go) and [pod condition types, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/types.go) — native sidecars counted in `ContainersReady`, the `ContainersNotReady` reason with `containers with unready status: [...]`, and the condition names `PodScheduled`, `PodReadyToStartContainers`, `Initialized`, `ContainersReady`, `Ready`, `PodResizePending` and `PodResizeInProgress`. <!-- exam-version-literal: example 1.37 -->
- [Pod table printer, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go) — the `kubectl get pods` columns, native sidecars counted in READY, the `Init:` statuses, `Terminating`, the `RESTARTS` value with the time since the last restart, and the `-o wide` columns. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 feature gates](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go) — `InPlacePodVerticalScaling` GA since 1.35, `InPlacePodVerticalScalingInitContainers` GA in 1.37, `ContainerRestartRules` beta and on since 1.35, `PodReadyToStartContainersCondition` GA in 1.37, `ContainerStopSignals` alpha, and no `SidecarContainers` gate. <!-- exam-version-literal: historical 1.35 1.37 --> <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) and [v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) — the `kubectl debug` default profile changed from `legacy` to `general` with `legacy` planned for removal in 1.39 (#135874, 1.36); `InPlacePodLevelResourcesVerticalScaling`, in-place resize of pod-level resources, promoted to beta and on by default (#137684, 1.36); `PodReadyToStartContainers` promoted to GA (#140488, 1.37); the `SidecarContainers` gate, always on since 1.33, removed (#137755, 1.37). The [v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md) promotes `ContainerRestartRules` to beta. <!-- exam-version-literal: historical 1.33 1.35 1.36 1.37 1.39 -->
- [kubectl debug, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/debug/debug.go), [kubectl run, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/run/run.go), [kubectl delete, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/delete/delete.go) and [kubectl edit, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/util/editor/editoptions.go) — `--profile` defaulting to `general`; `--restart` defaulting to `Always`; the `"<name>" deleted from <namespace> namespace` output; and `A copy of your changes has been stored to`. <!-- exam-version-literal: example 1.37 -->
- [Resize CPU and Memory Resources assigned to Containers](https://kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/) — the `resize` subresource, the resize conditions, and its limits.
- [Debug Running Pods](https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/) — `describe`, logs, `exec`, ephemeral debug containers with `kubectl debug`, `--target`, and `--copy-to`.
- [Container Lifecycle Hooks](https://kubernetes.io/docs/concepts/containers/container-lifecycle-hooks/) — the `preStop` hook and its `exec`, `httpGet` and `sleep` handlers.
- [Configure a Security Context for a Pod or Container](https://kubernetes.io/docs/tasks/configure-pod-container/security-context/) — `runAsUser`, `fsGroup`, `allowPrivilegeEscalation` and `readOnlyRootFilesystem` as used in the example.
- [Images](https://kubernetes.io/docs/concepts/containers/images/) — image references with tags and digests, `ErrImagePull` and `ImagePullBackOff`.
- [Volumes: emptyDir](https://kubernetes.io/docs/concepts/storage/volumes/#emptydir) — an `emptyDir` is created when the pod is assigned to a node and deleted with the pod.
- [kubectl run](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_run/), [kubectl events](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_events/), [kubectl logs](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/), [kubectl wait](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_wait/) and [kubectl replace](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_replace/) — the flags the lesson and the lab use, including `--dry-run=client`, `--for`, `--types`, `--previous`, `-c`, `--for=jsonpath` and `--force`.
- [kube-apiserver](https://kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/) — `--event-ttl` defaults to one hour.
- [Version Skew Policy: kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl is supported within one minor version of `kube-apiserver`, so 1.36 to 1.38 for the 1.37 lab cluster. <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` digest used by the lab (also in `docs/pins/kubernetes.yaml`) and "You *must* use the `@sha256` digest".
- [nginx on Docker Hub](https://hub.docker.com/_/nginx) and [busybox on Docker Hub](https://hub.docker.com/_/busybox) — the `nginx:1.30.8` (stable branch) and `busybox:1.38.0` tags and their index digests, checked on 2026-12-02. The [nginx stable Debian Dockerfile](https://github.com/nginx/docker-nginx/blob/master/stable/debian/Dockerfile) (`NGINX_VERSION 1.30.8`) links `/var/log/nginx/access.log` and `error.log` to standard output and standard error and sets `STOPSIGNAL SIGQUIT`; [BusyBox wget](https://github.com/mirror/busybox/blob/master/networking/wget.c) sends its requests as `HTTP/1.1`.

## Next Module

[Module 2.2: Deployments & ReplicaSets](../module-2.2-deployments/) - Rolling updates, rollbacks, and scaling.
