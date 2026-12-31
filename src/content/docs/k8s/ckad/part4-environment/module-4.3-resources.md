---
revision_pending: false
title: "Module 4.3: Resource Requirements and Limits"
slug: k8s/ckad/part4-environment/module-4.3-resources
sidebar:
  order: 3
lab:
  id: ckad-4.3-resources
  url: https://killercoda.com/kubedojo/scenario/ckad-4.3-resources
  duration: "30 min"
  difficulty: intermediate
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - CKAD competency "Understand requests, limits, quotas" (Application Environment, Configuration and Security)
>
> **Time to Complete**: 45-60 minutes — an unmeasured planning estimate for the reading and the exercise; lab cluster creation is excluded.
>
> **Prerequisites**: Pods and Deployments, and init and sidecar containers ([Module 1.3: Multi-Container Pods](../../part1-design-build/module-1.3-multi-container-pods/)); a basic idea of CPU time and memory
>
> **Exam environment**: The CKAD exam environment runs Kubernetes {{exam-version ckad}}. Lesson checked against the Kubernetes 1.37 documentation, release notes and source on 2026-12-02; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

---

## Learning Outcomes

These outcomes focus on decisions you can defend under CKAD pressure and in a real cluster. By the end, you should be able to read a resource specification, predict the scheduler and kubelet behavior it creates, and choose the next diagnostic command without guessing from symptoms alone.

- **Implement** CPU and memory requests and limits in Pod, Deployment, LimitRange, and ResourceQuota specifications, and resize a running Pod's CPU and memory in place.
- **Diagnose** Pending pods, OOMKilled restarts, and CPU throttling by correlating resource settings with Kubernetes status, conditions, and events.
- **Design** resource allocations that balance application performance, node capacity, QoS class, sidecar and init containers, and namespace policy.
- **Compare** requests, limits, LimitRanges, and ResourceQuotas so you can predict whether a workload is rejected, scheduled, slowed, killed, or evicted.

## Why This Module Matters

Hypothetical scenario: a release rolls out during a busy afternoon, and two different failures appear at the same time. One new pod stays Pending with an `Insufficient cpu` scheduling message, while another pod starts successfully and then restarts with `Reason: OOMKilled`. Both failures mention resources, but they happen at different phases of the Kubernetes control loop, so treating them as the same problem wastes time and can push the cluster further out of balance.

Resource requests and limits are the contract between your workload, the scheduler, and the node runtime. A request tells the scheduler how much capacity must be reserved before a pod can land on a node. A limit tells the kubelet and container runtime how much CPU or memory a running container may consume. The two fields sit next to each other in YAML, but they answer different operational questions: "Can this pod fit here?" and "What happens after it starts?"

The apartment lease analogy still works if you use it carefully. A request is like a guaranteed parking spot that the building manager reserves before you move in, while a limit is like a maximum occupancy rule enforced after you are already inside. For memory, crossing the occupancy rule gets the process killed, because memory cannot be taken back gradually. For CPU, crossing the rule slows the container, because CPU time can be divided into smaller slices.

The CKAD exam often tests this topic through small manifests and short failure descriptions rather than long theory questions. You may need to add resources to a pod quickly, explain why a namespace policy injected defaults, change a running pod's CPU without restarting it, or find why a pod cannot schedule even though a node still shows idle CPU at the operating system level. The mechanics in this module are the ones the exam's Kubernetes version uses; where a feature is still beta, the lesson says so in a dated snapshot.

## Requests, Limits, and the Scheduler's Promise

Requests and limits are easiest to learn when you separate the control plane decision from the node decision. The scheduler evaluates requests before the pod runs, using node allocatable capacity and the sum of the requests of pods already bound to that node. The kubelet and runtime enforce limits after the pod is running, using Linux cgroup controls for CPU and memory. That separation is why a pod can fail to schedule before it has used any resource at all, and why a scheduled pod can later be killed for exceeding memory.

| Term | Meaning | When Enforced |
|------|---------|---------------|
| **Request** | Capacity reserved for the container | Scheduling time (and eviction ranking) |
| **Limit** | Maximum the container may use | Runtime |

Think of a request as a reservation in the scheduler's ledger. If a pod requests `500m` CPU and `256Mi` memory, the scheduler looks for a node with at least that much unreserved allocatable capacity. It does not run your process, measure actual usage, or predict future spikes. It only decides whether the declared reservation can fit alongside the reservations that are already present on the node.

Think of a limit as a runtime boundary. A memory limit is a hard boundary because the container cannot keep allocating memory beyond it without being terminated. A CPU limit is a pacing boundary because the kernel throttles the container and lets it continue in the next period. That difference matters during incident response: memory limits produce restarts and state loss, while CPU throttling produces latency, slower batch work, and confusingly low throughput.

```text
┌─────────────────────────────────────────────────────────────┐
│                 Resource Request vs Limit                   │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Memory:                                                    │
│  ├── Request: 256Mi (reserved, used for scheduling)        │
│  ├── Actual usage can vary between 0 and Limit             │
│  └── Limit: 512Mi (hard cap, exceeding = OOMKill)          │
│                                                             │
│  CPU:                                                       │
│  ├── Request: 100m (reserved, used for scheduling)         │
│  ├── Can burst above request if node has spare capacity    │
│  └── Limit: 500m (throttled if exceeded, NOT killed)       │
│                                                             │
│  ┌────────────────────────────────────────────────────┐    │
│  │                                                    │    │
│  │  0        Request      Actual       Limit          │    │
│  │  |           |           |            |            │    │
│  │  ├───────────┼───────────┼────────────┤            │    │
│  │  │ reserved  │  burstable │  max      │            │    │
│  │  └───────────┴───────────┴────────────┘            │    │
│  │                                                    │    │
│  └────────────────────────────────────────────────────┘    │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

The scheduler uses requests rather than limits because scheduling needs a stable reservation model. If the scheduler used limits, clusters with conservative safety caps would appear full even when most applications normally use far less. If the scheduler used live usage, placement would become unstable because a quiet application could suddenly spike after a new pod arrived. Requests are the middle ground: they represent the amount you are willing to reserve even when the container is not currently using it.

This model also explains why over-requesting is expensive even when your applications are quiet. A cluster can have idle CPU at the node level while the scheduler refuses new pods because the request ledger is full. The node may look underused in a monitoring graph, but the scheduler is honoring the promises already made to running pods. In CKAD tasks, the fastest way to confirm this is to read the pod's scheduling message and then inspect the node's allocated resources section.

Pause and predict: a pod requests `100m` CPU and has a CPU limit of `500m`. The node has spare CPU right now. How much CPU can the container use, and what changes when neighbouring pods get busy?

<details>
<summary>Answer</summary>

While the node has spare CPU, the container can use up to its `500m` limit. When neighbours also want CPU, the kernel divides CPU time among the busy containers in proportion to their CPU weights, which the kubelet derives from their requests. The request is therefore a relative weight, not a fixed allowance: how many millicores the container actually gets depends on what its busy neighbours request and on the CPU available, and it never exceeds the `500m` limit. The request got the pod scheduled and sets its relative share under contention; it does not cap runtime consumption.

</details>

Memory behaves less forgivingly because the kernel cannot slow memory allocation the way it slows CPU execution. When a container's memory use reaches its limit and the kernel cannot reclaim enough of it, the kernel's OOM killer terminates the process, and Kubernetes reports the container's termination reason as `OOMKilled`. A different mechanism can hit first: if the whole node runs short of memory, the kubelet evicts pods to protect the node, even pods that are below their own limits. The exact symptom depends on whether the pressure is local to one container's limit or shared across the node.

## Writing Resource Specs That Kubernetes Can Admit

The resource stanza usually belongs under each container. This detail is common in exam mistakes because the pod has one scheduling result, but the resources are declared per container and then combined for scheduling. A pod with two regular containers that each request `100m` CPU has a scheduling request of `200m` CPU. Init and sidecar containers change that arithmetic, as the next section shows, and a newer `spec.resources` field can set a budget for the whole pod; for CKAD basics, the habit is still to put a stanza on every container.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: resource-demo
spec:
  containers:
  - name: app
    image: nginx
    resources:
      requests:
        memory: "256Mi"
        cpu: "100m"
      limits:
        memory: "512Mi"
        cpu: "500m"
```

This manifest says the container needs a reserved tenth of a CPU core and `256Mi` of memory to be scheduled. It may burst up to half a CPU core when runtime capacity allows, and it may allocate memory up to `512Mi` before the limit becomes fatal. The values are strings here because quoting resource quantities avoids YAML surprises and keeps the visual distinction clear. Kubernetes accepts unquoted resource quantities too, but quoted values are a reliable habit in examples and generated manifests.

CPU is measured in cores, and the `m` suffix means millicores. One full core is `1` or `1000m`, so `250m` means one quarter of a core. CPU requests and limits can be fractional because CPU time can be scheduled in slices; the Kubernetes documentation gives one millicore (`1m`) as the finest CPU precision, so write CPU in whole millicores. For human review, millicores are usually easier for small services because `100m` is more readable than `0.1`.

| Value | Meaning |
|-------|---------|
| `1` | 1 CPU core |
| `1000m` | 1000 millicores = 1 core |
| `500m` | 0.5 cores |
| `100m` | 0.1 cores (10%) |

Memory quantities can use binary suffixes such as `Mi` and `Gi`, or decimal suffixes such as `M` and `G`. Kubernetes accepts both, but they are not identical because binary units are based on powers of 1024 and decimal units are based on powers of 1000. Most Kubernetes examples use `Mi` and `Gi`, and that is the safer convention when you want the value to match how operators discuss memory on nodes. Watch the case too: `400m` of memory means 0.4 bytes, not 400 mebibytes; the API server stores the pod and only returns a warning that a fractional byte value is invalid.

| Value | Meaning |
|-------|---------|
| `128Mi` | 128 mebibytes (1024-based) |
| `1Gi` | 1 gibibyte = 1024 Mi |
| `128M` | 128 megabytes (1000-based) |
| `1G` | 1 gigabyte = 1000 M |

The API server checks the stanza before it stores the pod. A request larger than its matching limit is rejected with a validation error ending in `must be less than or equal to cpu limit` (or `memory limit`). A limit without a request is accepted and then defaulted: when a container sets a limit but no request for a resource, the API server copies the limit into the request. That rule is why a container with only `limits.cpu: 500m` and `limits.memory: 256Mi` is stored with identical requests, and it is one reason the object you read back can differ from the YAML you wrote.

Before reading a stored pod's resources with JSONPath, predict the output: a request map, a limit map, both maps, or an empty `{}`. This small prediction step matters because Kubernetes may change a pod at creation time, through the limit-to-request copy above or through a LimitRange in the namespace. When the object you inspect differs from the YAML you wrote, defaulting and admission policy are the first places to look.

When you generate manifests in an exam or local lab, keep the resource stanza close to the container it controls. For a Deployment, the resource stanza sits under `spec.template.spec.containers[]`, not under the Deployment's top-level `spec`. That placement can feel nested, but it mirrors the object model: a Deployment creates ReplicaSets, ReplicaSets create Pods, and the pod template carries the container settings used by each replica. `kubectl set resources deployment/<name> --requests=cpu=100m --limits=memory=256Mi` edits that template from the command line and triggers a rollout.

Resource values should come from evidence when you have it and from conservative defaults when you do not. For a known service, use observed steady-state and peak usage, then set requests near the capacity you want reserved during normal operation. For a new service in a learning cluster, choose modest requests and limits that let the pod run without hiding obvious memory leaks. The important habit is to make the value intentional rather than leaving production pods in BestEffort by accident.

## Multi-Container Resource Math

Most beginner examples show one container per pod, but Kubernetes combines the resource requirements of the containers that run together. A logging agent, a proxy, or a local helper process consumes real node capacity even when the main application is the only thing users notice. The scheduler places the pod as one unit, so it needs enough allocatable capacity for the combined request. If you forget the helper container, the pod may run correctly in a quiet lab but fail placement or cause pressure when replicas increase.

The arithmetic is simple for regular app containers. If a pod has an `app` container requesting `200m` CPU and a `helper` container requesting `50m`, the pod asks the scheduler to reserve `250m` CPU. Memory requests add the same way, and limits describe the runtime ceilings for each container separately. This is why a small helper should still have resources: it may be small, but multiplying it across many replicas turns a forgotten request into a capacity planning error.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: multi-container-demo
spec:
  containers:
  - name: app
    image: nginx
    resources:
      requests:
        cpu: "200m"
        memory: "256Mi"
      limits:
        cpu: "500m"
        memory: "512Mi"
  - name: helper
    image: busybox
    command: ["sh", "-c", "sleep 3600"]
    resources:
      requests:
        cpu: "50m"
        memory: "64Mi"
      limits:
        cpu: "100m"
        memory: "128Mi"
```

For this pod, the steady scheduling reservation is `250m` CPU and `320Mi` memory. The two containers are limited independently, so the app can be OOMKilled without the helper exceeding its own memory limit, and the helper can be throttled without changing the app container's CPU limit. Pod status can summarize the outcome, but container status gives the precise reason for each container. During troubleshooting, always inspect the container name attached to a restart or last state.

Init containers add a wrinkle because they run before the app containers rather than alongside them, one at a time. Sidecar containers add another: a sidecar is an init container with `restartPolicy: Always`, which Kubernetes starts in init order and then keeps running for the life of the pod. The scheduler computes the pod's effective request per resource in three steps:

1. **Initialization phase.** For each regular init container, take its request and add the requests of every sidecar declared before it in `initContainers`, because those sidecars are already running while it works. The highest of these values is the effective init request.
2. **Running phase.** Add the requests of all sidecars and all app containers, because they all run at the same time.
3. **Pod.** The pod's effective request is the higher of the two phases, plus any pod overhead that a RuntimeClass declares.

Limits follow the same calculation. Suppose a pod declares a sidecar requesting `100m` CPU first, then a migration init container requesting `200m`, and one app container requesting `50m`. While the migration runs, the sidecar is already up, so the initialization phase needs `300m`; afterwards the sidecar and app need `150m`; the pod's effective request is `300m`. If the migration were declared before the sidecar, the initialization phase would need only `200m`. Declaration order matters for sidecars, and a sidecar's request never disappears from the running-phase sum the way a finished init container's does.

This distinction matters when a workload has a database migration, certificate generation step, or cache warmup before the main process starts. If a regular init container requests `1Gi` memory and the running-phase containers together request `320Mi`, the pod needs the larger startup reservation for memory placement. Lowering the app container request will not help the pod schedule if the init container remains the largest phase. You must inspect the whole pod spec, not only the container that stays running.

Which number would you use for a capacity estimate: the main container request, the sum of regular containers, or the init-container maximum? Write your answer before opening the explanation.

<details>
<summary>Answer</summary>

None of them alone. Compute both phases for each resource: the largest regular init container plus the sidecars declared before it, and the sum of every sidecar and app container. The scheduler reserves the larger of the two (plus RuntimeClass overhead), so that is the number a node must have free. Using the main container's request forgets the helpers; using only the running-phase sum forgets a heavy init step.

</details>

### Pod-Level Resources

Kubernetes can also take a budget for the whole pod in `spec.resources`, next to `containers` rather than inside one. Pod-level resources accept only `cpu`, `memory`, and huge pages. When a pod sets them, the pod-level request is what the scheduler reserves for that resource, the pod-level limit caps the whole pod, and containers that set no limit of their own can share that budget. The API server rejects a pod whose pod-level request is smaller than the containers' aggregate request, computed with the two-phase rule above (the higher of the initialization peak and the running-phase sum), with `must be greater than or equal to aggregate container requests`; it also rejects a container limit above the pod-level limit (`must be less than or equal to pod limits`). Pod-level values also decide the pod's QoS class when they include a CPU or memory request or limit. Windows pods do not support them.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: pod-budget-demo
spec:
  resources:            # one budget for the whole pod
    requests:
      cpu: "500m"
      memory: "256Mi"
    limits:
      cpu: "1"
      memory: "512Mi"
  containers:
  - name: app
    image: nginx
    resources:
      requests:
        cpu: "300m"     # container requests must fit inside the pod request
  - name: helper
    image: busybox
    command: ["sh", "-c", "sleep 3600"]
```

The feature is still beta in Kubernetes 1.37, so it belongs in the dated snapshot below rather than in your default habits. The CKAD curriculum names requests, limits, and quotas; per-container stanzas remain the form you will write most often, and they are what LimitRange defaults and most quota examples assume. <!-- exam-version-literal: example 1.37 -->

> **Feature snapshot — as of 2026-12, for Kubernetes 1.37.** Feature stages change between minors; check the feature-gate reference for your cluster's version before relying on a row. <!-- exam-version-literal: example 1.37 -->

| Capability | Field or command | Stage | Feature gate |
|------------|------------------|-------|--------------|
| In-place resize of container CPU and memory | `kubectl patch pod ... --subresource resize` | Stable since 1.35, always on <!-- exam-version-literal: historical 1.35 --> | `InPlacePodVerticalScaling` |
| In-place resize of running non-sidecar init containers | same subresource | Stable since 1.37 <!-- exam-version-literal: historical 1.37 --> | `InPlacePodVerticalScalingInitContainers` |
| Resize refused at admission when it exceeds the node's allocatable | `PodResizeValidator` admission plugin | On by default since 1.36 <!-- exam-version-literal: historical 1.36 --> | none (admission plugin) |
| Pod-level resources | `spec.resources` | Beta since 1.34, on by default <!-- exam-version-literal: historical 1.34 --> | `PodLevelResources` |
| In-place resize of pod-level resources | same subresource | Beta since 1.36, on by default <!-- exam-version-literal: historical 1.36 --> | `InPlacePodLevelResourcesVerticalScaling` |
| Sidecar containers | `initContainers[].restartPolicy: Always` | Always on since 1.33; gate removed in 1.37 <!-- exam-version-literal: historical 1.33 1.37 --> | `SidecarContainers` (removed) |

:::caution[Kubernetes 1.38 difference]
The CKAD exam environment runs Kubernetes {{exam-version ckad}}, so the table above is what an exam cluster shows. In Kubernetes 1.38, [pod-level resources](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L476) and [in-place resize of pod-level resources](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L474) are Stable and always on. On cgroup v2 nodes whose kubelet sets `swapBehavior: LimitedSwap`, 1.38 also changes swap: a pod whose pod-level memory request equals its pod-level memory limit gets no swap, even if one of its containers requests less memory than its limit ([1.38 changelog](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L432), [1.38 release blog](https://kubernetes.io/blog/2026/12/16/kubernetes-v1-38-release/#pod-level-resources-swap)). On 1.37 the kubelet [decides swap per container](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container_linux.go#L303-L328), so that container can still get some. <!-- exam-version-literal: historical 1.37 1.38 -->
:::

Extended resources and huge pages follow the same general theme: declare what must be reserved before the pod runs, and expect Kubernetes to schedule from that declaration rather than live usage. CKAD resource questions usually stay with CPU and memory, but the underlying lesson transfers. Kubernetes cannot protect shared capacity with guesses hidden inside an application. The pod spec has to state the reservation clearly enough for admission, scheduling, and node enforcement to do their jobs.

## Runtime Enforcement: OOMKills, Throttling, and QoS

Runtime symptoms become much clearer when you remember that CPU and memory have different failure modes. CPU is compressible because the kernel can give a container fewer time slices and let it continue. Memory is not compressible in the same practical sense because an allocation either succeeds or it does not. Kubernetes reflects that difference in pod status, container last state, and node events. The kubelet enforces both through Linux control groups, and since Kubernetes 1.35 the kubelet refuses to start on a cgroup v1 host unless an administrator sets `failCgroupV1: false`, so the nodes you meet run cgroup v2. <!-- exam-version-literal: historical 1.35 -->

```text
Container memory use reaches its limit → kernel OOM kill → reason OOMKilled → restart per restartPolicy
```

`OOMKilled` means the kernel's OOM killer ended the container's process. Usually the container reached its own memory limit, but when the whole node runs out of memory before the kubelet can evict anything, the kernel picks a victim by OOM score, and that container can be one without any limit. So correlate the reason with the container's memory use against its limit and with the node's `MemoryPressure` condition and eviction events before you change a limit. The `Last State` field is especially useful because a restarted container may currently look healthy while its previous termination reason tells the real story. Exit code `137` (128 + SIGKILL) usually accompanies it, but a code alone is not proof, because any forced kill produces `137`; read the termination `reason`. In CKAD troubleshooting, you do not need a full observability stack to identify this symptom: the container's last state, restart count, and events prove that memory enforcement is involved.

```bash
# Check if a container was OOMKilled (the reason, not just exit code 137)
kubectl get pod my-pod -o jsonpath='{.status.containerStatuses[0].lastState.terminated.reason}'
kubectl describe pod my-pod | grep -A5 "Last State"
```

If the limit is too low, raising it may be correct, but it should not be the only thought. A memory limit protects the node from a runaway process, so increasing it without evidence can move the failure from one container to the whole node. First compare the limit with real usage, application runtime overhead, startup spikes, and cache behavior. Then decide whether the application needs more memory, a lower cache ceiling, fewer concurrent workers, or a different request-to-limit ratio.

```text
Container CPU use reaches its limit → throttled for the rest of the period (slowed down, NOT killed)
```

CPU throttling is quieter than an OOMKill because the container keeps running. The application may report slow responses, delayed readiness, missed timeouts, or low throughput, while Kubernetes still shows the pod as healthy. `kubectl top` can reveal current usage when Metrics Server is installed, but throttling itself is better confirmed through runtime or application metrics such as the cgroup's throttled-time counters. On the exam, the main distinction is that CPU limits slow work, while memory limits can terminate work.

Kubernetes assigns a Quality of Service class to each pod from its resource settings and records it in `status.qosClass`. QoS does not replace requests, limits, or quotas, and the class never changes for the life of the pod. It sets each container's out-of-memory score on the node, so under node-wide memory shortage the kernel prefers to kill BestEffort containers and protects Guaranteed ones, and it is a good predictor of which pods the kubelet evicts first.

| QoS Class | Condition (pod without pod-level resources) | Node-pressure exposure |
|-----------|-----------|------------------------|
| **Guaranteed** | Every container has a CPU and a memory request and limit, and each request equals its limit | Lowest |
| **Burstable** | Not Guaranteed, and at least one container has a CPU or memory request or limit | Medium |
| **BestEffort** | No container has any CPU or memory request or limit | Highest |

When a pod sets pod-level CPU or memory in `spec.resources`, those values decide the class instead: equal, non-zero pod-level CPU and memory requests and limits make the pod Guaranteed even if a container declares nothing, and any pod-level CPU or memory request or limit rules out BestEffort.

The kubelet's own eviction ranking under node pressure does not read the class directly. It ranks pods by whether their usage exceeds their requests, then by pod priority, then by how far usage exceeds requests. BestEffort pods have a request of zero, so any usage exceeds it; a Guaranteed pod's usage cannot exceed its request because the limit equals it. That is why the class predicts eviction order so well, and why raising a request, not only a limit, improves a pod's standing during pressure.

A Guaranteed pod is useful when predictability matters more than burst flexibility. The request equals the limit for CPU and memory on every container, so Kubernetes knows the pod's reserved amount and maximum amount are the same. This can be appropriate for tightly sized infrastructure components or workloads that must be protected during memory pressure. The tradeoff is that the scheduler reserves the full amount up front, which can reduce packing efficiency.

```yaml
resources:
  requests:
    memory: "256Mi"
    cpu: "100m"
  limits:
    memory: "256Mi"    # Same as request
    cpu: "100m"        # Same as request
```

Burstable pods are common for application workloads because they reserve a realistic baseline while allowing controlled headroom. A web service might request enough CPU and memory for normal traffic, then allow extra CPU or memory for short spikes. This is efficient when the cluster has many services whose peaks do not happen at the same time. It becomes risky when limits are set so high that simultaneous bursts can pressure the node.

```yaml
resources:
  requests:
    memory: "256Mi"
    cpu: "100m"
  limits:
    memory: "512Mi"    # Higher than request
    cpu: "500m"        # Higher than request
```

BestEffort pods are acceptable for disposable experiments, but they are a poor default for production. They can run when spare capacity exists, yet they have no reservation and are first in line when the node runs short of memory. A BestEffort pod can also make capacity planning misleading because it consumes real CPU and memory without appearing in the scheduler's request ledger. For CKAD work, assume that important pods should have at least requests.

```yaml
resources: {}  # No resources defined
```

Stop and think: a single-container pod sets `limits.cpu: 200m` and `limits.memory: 128Mi` and no requests. Which QoS class does it get?

<details>
<summary>Answer</summary>

Guaranteed. The API server copies each limit into the missing request when it stores the pod, so the stored container has requests equal to limits for both CPU and memory. If the pod had set only a memory limit, the copied memory request would still leave CPU unset, and the pod would be Burstable. A LimitRange can change the stored values too, so inspect the created pod (`kubectl get pod NAME -o jsonpath='{.status.qosClass}'`) when the class matters.

</details>

## Resizing a Running Pod In Place

Before in-place resize, the only way to change a container's CPU or memory was to change the spec and replace the pod. Since Kubernetes 1.35 in-place resize is stable: you change a running pod's CPU and memory requests and limits through the pod's `resize` subresource, and the kubelet applies the new values to the running container, usually without a restart. It needs a `kubectl` client of at least 1.32 for the `--subresource resize` flag. <!-- exam-version-literal: historical 1.35 1.32 -->

```bash
# Raise the CPU request and limit of container "app" in a running pod
kubectl patch pod my-pod --subresource resize --patch \
  '{"spec":{"containers":[{"name":"app","resources":{"requests":{"cpu":"200m"},"limits":{"cpu":"400m"}}}]}}'

# Desired values (spec) versus the values the running container has now (status)
kubectl get pod my-pod -o jsonpath='{.spec.containers[0].resources}{"\n"}{.status.containerStatuses[0].resources}{"\n"}'
```

`spec.containers[].resources` now holds the desired values, and `status.containerStatuses[].resources` reports what the running container is actually configured with; read status to prove a resize took effect. While the kubelet works, the pod can show a `PodResizeInProgress` condition. A `PodResizePending` condition means the kubelet cannot apply the change yet: reason `Deferred` means it might fit later (for example after another pod leaves) and the kubelet will retry, and reason `Infeasible` means this node can never satisfy it. Since Kubernetes 1.36 a resize whose requests exceed the node's allocatable is refused when you submit it, by the `PodResizeValidator` admission plugin, with a `Forbidden` error that reads `node didn't have enough allocatable resources` and names the resource. <!-- exam-version-literal: historical 1.36 -->

Each container can set a `resizePolicy` per resource: `NotRequired` (the default) applies the change to the running container, and `RestartContainer` restarts that container to apply it, which suits applications that size heaps or thread pools only at startup. The rules that matter most in practice:

- Only CPU and memory can be resized, and requests and limits cannot be removed once set.
- The QoS class cannot change. Resizing a Burstable pod so that every request equals its limit is rejected with `Pod QOS Class may not change as a result of resizing`; a Guaranteed pod must keep requests equal to limits.
- Namespace policy still applies: a resize that breaks a LimitRange minimum or maximum, or would push the namespace past a ResourceQuota, is refused at admission like a new pod would be.
- Lowering a memory limit below what the container is using is not forced: the kubelet makes a best-effort check, and the resize stays in progress instead of OOM-killing the container.
- Windows pods, and pods managed by the kubelet's static CPU or Memory Manager policies, cannot be resized in place.
- Resize changes one pod. Pods created by a Deployment keep the template's values, so the next rollout or replacement pod returns to the template; change the template (for example with `kubectl set resources`) when the new size should last.

## Scheduling, Namespace Policy, and Capacity Signals

Scheduling failures are often easier to solve than runtime failures because the scheduler leaves direct evidence on the pod. A Pending pod whose `PodScheduled` condition is `False` with reason `Unschedulable` has not failed inside a container; it has failed the placement test. The test compares the pod's effective requests against node allocatable capacity that is not already reserved by other pods. That is why lowering a limit alone does not make a Pending pod schedule if the request is still too large.

```bash
# Check why a pod is Pending: the condition message and the FailedScheduling event carry the same text
kubectl get pod my-pod -o jsonpath='{.status.conditions[?(@.type=="PodScheduled")].message}{"\n"}'
kubectl describe pod my-pod

# The message starts with a per-node summary, for example:
# 0/3 nodes are available: 3 Insufficient cpu.
# or
# 0/3 nodes are available: 3 Insufficient memory.
# and then reports what preemption found.
```

Node capacity has several layers, and the distinction matters during troubleshooting. Capacity is the raw amount reported by the node, while allocatable is what Kubernetes considers available for pods after reserving resources for the system and kubelet. The node's allocated resources section sums the requests and limits of the pods bound to it. The scheduler cares about allocatable minus requested resources, not current operating system idleness.

```bash
# Node capacity and allocatable
kubectl describe node NODE_NAME | grep -A6 Capacity
kubectl describe node NODE_NAME | grep -A6 Allocatable

# Already allocated
kubectl describe node NODE_NAME | grep -A10 "Allocated resources"
```

Exercise scenario: a pod requests two CPU cores, each node has four cores, and every node still shows idle CPU in a dashboard. The pod can still remain Pending if existing pods have already reserved the schedulable CPU through requests. In that situation, increasing the pod's limit does nothing, and lowering the pod's request only helps if the lower value remains honest for the workload. The durable fixes are right-sizing requests, moving or scaling other workloads, or adding capacity.

LimitRange is an admission policy object for a namespace. It can set default requests and limits for containers that omit them, and it can reject containers that fall outside configured minimum or maximum values or a maximum limit-to-request ratio. The LimitRanger admission plugin applies it when a pod is created, and records what it filled in with a `kubernetes.io/limit-ranger` annotation on the pod. This is useful when a namespace hosts many small workloads and you want every pod to enter the scheduler with a baseline resource contract. It is not a replacement for application-specific sizing because defaults are only safe guesses.

```yaml
apiVersion: v1
kind: LimitRange
metadata:
  name: cpu-memory-limits
spec:
  limits:
  - default:          # Default limits if not specified
      cpu: "500m"
      memory: "512Mi"
    defaultRequest:   # Default requests if not specified
      cpu: "100m"
      memory: "256Mi"
    max:              # Maximum allowed
      cpu: "2"
      memory: "2Gi"
    min:              # Minimum allowed
      cpu: "50m"
      memory: "64Mi"
    type: Container
```

```bash
# View LimitRange objects in a namespace
kubectl get limitrange -n NAMESPACE
kubectl describe limitrange cpu-memory-limits -n NAMESPACE
```

A LimitRange changes admission behavior before scheduling starts. Creating or editing one never rewrites pods that already exist; it applies to pods created afterwards and to later in-place resize requests, which the LimitRanger and ResourceQuota admission plugins both check. If a pod omits resources and the namespace has defaults, the API server stores a pod spec that includes values the author did not write. If a container asks for more than the maximum, admission refuses the pod with `Forbidden` and a message such as `maximum memory usage per Container is 2Gi, but limit is 4Gi`. A LimitRange does not check that its own defaults are consistent with what a pod sets: a default limit lower than an explicit request produces a pod the API server rejects as invalid. This gives you a clean troubleshooting order: admission and validation errors appear when you create the object, scheduling errors appear after the object exists and remains Pending.

ResourceQuota is also namespace-scoped, but it controls the total budget consumed by objects in that namespace. A quota can cap total requested CPU, requested memory, CPU limits, memory limits, pod count, and many other resources. When a quota tracks CPU or memory, every container of a new pod that uses only container-level resources must state that resource (directly or through LimitRange defaults), or quota admission refuses the pod with a `must specify` error; a pod that sets pod-level resources skips that per-container check and is counted by its effective usage. LimitRange defaults and ResourceQuota often work together because defaults give the quota something to count. Quotas can also be narrowed with scopes such as `BestEffort`, `NotBestEffort`, `Terminating`, `NotTerminating`, and `PriorityClass`, so one quota can, for example, count only long-running pods.

```yaml
apiVersion: v1
kind: ResourceQuota
metadata:
  name: compute-quota
spec:
  hard:
    requests.cpu: "4"
    requests.memory: "8Gi"
    limits.cpu: "8"
    limits.memory: "16Gi"
    pods: "10"
```

```bash
# View quota usage in a namespace
kubectl get resourcequota -n NAMESPACE
kubectl describe resourcequota compute-quota -n NAMESPACE
```

Quota failures are admission failures, not scheduler failures. If a namespace has already used most of its `requests.memory` budget, a new pod is refused with a `Forbidden` error that starts `exceeded quota: compute-quota` and lists what was requested, used, and limited, even when nodes have plenty of free memory. For a Deployment, the Deployment itself is created and only its ReplicaSet fails to create pods, so look for `FailedCreate` events on the ReplicaSet. That protects the namespace boundary and keeps one team or exercise from consuming more than its assigned share. The fix is to reduce the new pod's request, delete or resize other namespace workloads, or raise the quota through the normal administrative path.

The quick reference below keeps the common inspection commands in one place. Use them after you know which phase you are debugging: object admission, scheduler placement, or runtime enforcement. A command that shows node allocation will not explain a rejected ResourceQuota, and a quota command will not explain an OOMKilled container. Matching the command to the phase is the skill this module is trying to build.

```bash
# Check pod resources: desired (spec) and applied (status)
kubectl get pod POD -o jsonpath='{.spec.containers[*].resources}'
kubectl get pod POD -o jsonpath='{.status.containerStatuses[*].resources}'

# Check node capacity and allocation
kubectl describe node NODE | grep -A10 "Allocated"

# Check QoS class
kubectl get pod POD -o jsonpath='{.status.qosClass}'

# Check current usage when Metrics Server is available
kubectl top pod POD
```

## Worked Example: Tuning a Small Web Pod

Start with a small web Deployment that has a realistic baseline and a modest burst allowance. The Deployment uses two replicas so the scheduler must place two pod reservations, not just one. Each replica requests `50m` CPU and `64Mi` memory, so the total requested footprint is `100m` CPU and `128Mi` memory across the Deployment. Each replica can burst to `100m` CPU and `128Mi` memory before the limit applies.

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: resource-web
spec:
  replicas: 2
  selector:
    matchLabels:
      app: resource-web
  template:
    metadata:
      labels:
        app: resource-web
    spec:
      containers:
      - name: nginx
        image: nginx
        resources:
          requests:
            cpu: "50m"
            memory: "64Mi"
          limits:
            cpu: "100m"
            memory: "128Mi"
```

This example is intentionally small because it teaches the arithmetic without requiring a large cluster. If you apply it to a single-node learning environment, the request footprint should be easy to fit. If the pod remains Pending, the resource request is only one possible cause; node selectors, taints, and other constraints also appear in the scheduling message, while image pull problems and namespace policy show up elsewhere. The first diagnostic command should still be `kubectl describe pod` because it reports the conditions and events closest to the object.

```bash
kubectl apply -f resource-web.yaml
kubectl get deploy resource-web
kubectl get pods -l app=resource-web
kubectl get pod -l app=resource-web -o jsonpath='{range .items[*]}{.metadata.name}{" "}{.status.qosClass}{"\n"}{end}'
```

Suppose both pods run and report Burstable QoS. That result follows directly from the manifest because requests are lower than limits for both CPU and memory. If you change each limit to equal its matching request, new pods become Guaranteed, but they also lose burst headroom. If you remove the resource stanza entirely, they become BestEffort unless a LimitRange injects defaults.

Now suppose the Deployment needs to handle short traffic bursts without frequent CPU throttling. Raising the CPU limit from `100m` to `250m` may help latency if the node has spare capacity, but it does not change scheduling because the CPU request remains `50m` per replica. Raising the CPU request changes scheduling and reservation, which improves the pod's share during contention but may reduce how many pods fit. The right edit depends on whether the problem is runtime burst capacity or scheduler reservation. For a quick experiment you could resize one running replica in place, but the lasting fix is a template change, which rolls out new pods.

Memory tuning has a different risk profile. Raising the memory limit can reduce OOMKilled restarts when the application genuinely needs more memory, but it also increases the maximum memory the node may need to absorb during bursts. Raising the memory request reserves more schedulable capacity and improves eviction standing because the kubelet compares usage against requests during pressure. For stateful or cache-heavy processes, the request should usually reflect a real operating baseline rather than the smallest value that lets the pod start.

Which approach would you choose here and why: raise only the limit, raise only the request, raise both, or investigate the application first? A defensible answer names the symptom. Unschedulable Pending pods point toward requests and capacity, OOMKilled restarts point toward the memory limit, application behavior, or node-wide memory shortage, and slow-but-running pods point toward CPU throttling, insufficient CPU request under contention, or application-level bottlenecks.

The final check is to inspect the stored object, not only the file you edited. Defaulting and admission can add values, controllers template pods from a Deployment, and humans can apply a different file than the one under review. `kubectl get` with JSONPath is concise, while `kubectl describe` is better when you need events and node allocation context. In exam conditions, use the shortest command that proves the specific claim you need to make.

## Patterns & Anti-Patterns

Resource management has a few repeatable patterns that scale beyond a single manifest. They are not moral rules; they are ways to make scheduler placement, runtime behavior, and namespace governance predictable. A good pattern names when it applies and what tradeoff it accepts. A bad pattern usually starts from a reasonable shortcut and becomes harmful when traffic, replicas, or neighboring workloads change.

| Pattern | When to Use | Why It Works | Scaling Consideration |
|---------|-------------|--------------|-----------------------|
| Baseline request with measured burst limit | Stateless services with variable traffic | Scheduler reserves normal demand while runtime allows short spikes | Revisit after load tests and production measurements |
| Guaranteed resources for critical fixed-size pods | Infrastructure or latency-sensitive components with stable usage | Lowest OOM score and no usage above request, so the strongest protection under pressure | Packing efficiency drops because burst sharing is reduced |
| Namespace defaults plus quota | Shared training, team, or tenant namespaces | Every pod has countable resources and the namespace has a budget | Defaults must be reviewed so tiny labs do not inherit oversized reservations |
| Separate diagnosis by phase | Any Pending, rejected, slow, or restarting pod | Admission, scheduling, and runtime failures leave different evidence | Run the phase-specific command before changing YAML |
| Resize in place, then fix the template | A running pod needs more CPU or memory now | The resize subresource changes the pod without a restart; the template change makes it last | Controller-created pods revert to the template on replacement |

The strongest pattern for CKAD is phase-based troubleshooting. If creation fails, inspect admission policy such as LimitRange and ResourceQuota. If the object exists but stays Pending, check the `PodScheduled` condition first: `False` with reason `Unschedulable` sends you to the scheduling message and node allocated resources, while a scheduled pod that is still Pending is waiting on its containers (image pulls, volumes), so read their waiting reasons and events instead. If the pod runs and then restarts or slows down, inspect container state, limits, and live usage where available. This order keeps you from changing a limit when the request is the actual blocker.

| Anti-pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| No resources on production pods | Pods become BestEffort unless defaults apply and capacity planning becomes misleading | Set at least CPU and memory requests for important workloads |
| Requests copied from limits without thought | The scheduler reserves peak capacity and the cluster appears full early | Set requests from normal demand and limits from safe burst or protection boundaries |
| Tiny memory limits for runtime-heavy apps | Containers restart during startup, garbage collection, or cache warmup | Measure process memory, include runtime overhead, and add deliberate headroom |
| Giant CPU limits as a performance fix | Throttling may move around and noisy workloads can affect neighbors | Measure throttling, tune requests, and scale replicas or code paths when needed |
| Forgetting sidecar requests | The running-phase sum is larger than the app container alone, so pods fail to fit at scale | Give every sidecar a request and count it in both phases of the pod's effective request |

Teams fall into these anti-patterns because resource YAML looks simple. The hard part is not syntax; it is deciding which number represents a reservation, which number represents a safety boundary, and which symptom proves the current number is wrong. For CKAD, you need to be fast with syntax, but the exam still rewards the same mental model used in production. Describe the pod, identify the phase, then edit the field that affects that phase.

One more practical pattern is to make resource changes observable. A pull request that changes requests or limits should explain the symptom it addresses, the expected scheduling impact, and the expected runtime impact. In a lab, you can write that reasoning in a note beside the command. In a real repository, it belongs in review context so future maintainers know whether a value was measured, inherited, or chosen as a safe starting point.

## Decision Framework

Use this framework when a resource problem appears and you need to choose the next move quickly. The goal is not to memorize every possible Kubernetes event. The goal is to classify the failure phase, then choose the object and field that can actually influence that phase. A Pending pod is not fixed by a larger memory limit unless the request also changes, and an OOMKilled pod is not fixed by a smaller CPU request unless the real issue is elsewhere.

```text
Resource symptom appears
        |
        v
Was the object rejected by the API server?
        |-- yes --> Read the error: validation (request > limit) or
        |           admission (LimitRange, ResourceQuota, resize vs allocatable)
        no
        v
Is the pod Pending with PodScheduled=False (Unschedulable)?
        |-- yes --> Check requests, node allocatable capacity, and the scheduling message
        |           (Pending but scheduled: read container waiting reasons and events)
        |
        no
        v
Does the container restart with OOMKilled?
        |-- yes --> Check memory limit, memory usage, runtime overhead, leaks,
        |           and whether the node itself ran out of memory
        |
        no
        v
Is the pod Running but slow under load?
        |-- yes --> Check CPU limits, CPU requests under contention, and app metrics
        |
        no
        v
Inspect QoS, eviction events, and neighboring workload pressure
```

The framework also helps you decide between changing a request and changing a limit. A request change affects scheduling, the CPU share under contention, and eviction ranking. A limit change affects runtime enforcement and the maximum burst or memory boundary. Changing both is appropriate when the workload's true baseline and safe maximum have both changed. Changing neither is appropriate when the symptom points to a selector, image, probe, or application bug instead.

| Symptom | First Evidence to Check | Field or Object Most Likely Involved | Why |
|---------|-------------------------|--------------------------------------|-----|
| Pod rejected at creation | API error from `kubectl apply` | LimitRange, ResourceQuota, or an invalid request and limit pair | Validation and admission run before scheduling |
| Resize refused | API error from `kubectl patch --subresource resize` | QoS class change, removed fields, node allocatable, LimitRange, or ResourceQuota | Resize validation and the `PodResizeValidator`, LimitRanger, and ResourceQuota admission plugins check the change |
| Pod remains Pending with `PodScheduled=False` (`Unschedulable`) | `PodScheduled` condition message and events | CPU or memory requests (effective, including init and sidecars) | Scheduler fits requests against allocatable capacity |
| Container restarts as OOMKilled | Container last state `reason`, then usage against the limit and node pressure | Memory limit, application memory behavior, or node-wide memory shortage | The kernel enforces the limit as a hard cap and also OOM-kills by score when the node runs out |
| Pod is Running but slow | Usage, latency, throttling metrics | CPU limit, CPU request, or replica count | CPU pressure slows work rather than killing it |
| Pod evicted during pressure | Pod status and node events | Usage above requests, then pod priority | The kubelet ranks eviction candidates by usage over requests and priority |

When you size a new application, start by asking what failure you are trying to prevent. A memory limit prevents one container from consuming unbounded memory, but it can create restarts if set below real peaks. A CPU limit protects neighbors from unbounded CPU use, but it can create latency if set below demand. A request prevents the scheduler from overcommitting declared baseline capacity, but it can strand usable node resources if set above realistic need.

For a small stateless web service, a common first pass is a modest CPU request, a higher CPU limit, a memory request near normal usage, and a memory limit that includes startup and peak headroom. For a batch job, you may choose a larger request so the job gets enough CPU during contention and finishes predictably. For a critical control component, you may set requests equal to limits to get Guaranteed QoS. The design choice follows the workload's tolerance for latency, restart, eviction, and inefficient packing.

For namespace policy, decide whether you need defaults, ceilings, or budgets. LimitRange supplies defaults and per-container minimum or maximum values. ResourceQuota supplies namespace-wide totals and object count budgets. Defaults without quotas can still allow too many pods to consume the cluster, while quotas without defaults reject pods that omit the counted resources. Using both gives you a namespace that admits ordinary pods consistently while still enforcing a total budget.

The final decision rule is to avoid changing resource values blindly during an incident. If the pod is Pending, prove the requested resource is the constraint. If the container is OOMKilled, prove whether the limit is below observed peak or the application is allocating unexpectedly. If the service is slow, prove whether CPU throttling is happening before raising limits. Fast diagnosis is not the same as random YAML editing; it is a short path from symptom to mechanism.

## Did You Know?

- **CPU is compressible, memory is not.** If you exceed CPU limits, you're throttled. If you exceed memory limits, you're killed.
- **Requests affect scheduling, limits affect runtime.** A pod with 1Gi memory request won't schedule on a node with only 512Mi of unreserved allocatable memory, even if the container only uses 100Mi.
- **Kubernetes doesn't prevent memory overcommit.** Limits can add up to more than the node has; if pods burst to their limits at the same time, the node can run short of memory and start evicting or OOM-killing workloads.
- **A limit with no request is not BestEffort.** The API server copies the limit into the missing request, so a container with only CPU and memory limits is stored with equal requests, and a pod whose containers are all like that is Guaranteed.
- **The `cpu: 0.1` syntax** is equivalent to `cpu: 100m` because Kubernetes expresses fractional CPU in millicores, where `1000m` equals one core.

## Common Mistakes

Most resource mistakes come from confusing a field's syntax with its operational meaning. The table below keeps the failure, cause, and repair in the same row so you can map each mistake to the phase where it appears. When you practice, say the phase out loud before choosing the fix; that habit prevents a surprising number of wrong edits.

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| No resources set | BestEffort pods are easy to create and may work in empty clusters | Set at least CPU and memory requests for important pods |
| Request greater than limit | The author treats both fields as independent notes instead of an ordered envelope | Keep each request less than or equal to its matching limit; the API server rejects the pod otherwise |
| Memory limit too low | Runtime overhead, startup spikes, or cache growth were not included | Profile the app, inspect the OOMKilled reason, and raise the limit only with evidence |
| CPU limit too low | The pod remains Running, so throttling looks like an application slowdown | Check usage and throttling signals, then tune limits, requests, or replicas |
| Request same as node capacity | The pod leaves no allocatable room for system reservations or other pods | Leave node headroom and size requests against allocatable capacity |
| Quota without default requests | Pods that omit a counted resource are refused by quota admission | Pair ResourceQuota with LimitRange defaults in shared namespaces |
| Editing a Deployment but inspecting an old Pod | Controllers create replacement pods, and old pods keep old specs until recreated | Roll out the updated template and inspect the new pod's stored resources |
| Resizing a Deployment's pod and expecting it to last | Resize changes one pod; the template still holds the old values | Update the template (`kubectl set resources` or an edit) for a lasting change |
| Reading `spec` to prove a resize worked | `spec` holds the desired values even when the kubelet has not applied them | Read `status.containerStatuses[].resources` and the pod's resize conditions |

## Quiz

Use these scenarios to test whether you can identify the phase before naming the fix. Each answer explains the reasoning because resource troubleshooting is mostly about connecting a symptom to the Kubernetes component that produced it. If you can do that consistently, the YAML edits become straightforward.

<details>
<summary>Question 1: A pod keeps restarting, and <code>kubectl describe</code> shows <code>Last State: Terminated, Reason: OOMKilled</code>. The container has <code>limits.memory: 128Mi</code>, and the developer says the app usually uses about 80MB. What do you check before changing the manifest?</summary>

Check the container's actual memory usage, startup behavior, runtime overhead, and any caches or temporary allocations that are not included in the developer's estimate. The OOMKilled reason points to the kernel's OOM killer, so the memory limit is directly relevant; first confirm the container's usage reached the limit rather than the node running out of memory, and remember that raising the limit blindly can move pressure to the node. Compare observed peaks with the limit, then decide whether to raise the limit, reduce application memory use, or change concurrency. The key is that requests affect scheduling, while this symptom comes from a runtime memory boundary.

</details>

<details>
<summary>Question 2: A pod stays Pending with <code>0/3 nodes are available: 3 Insufficient cpu.</code> The pod requests two CPU cores, and each node has four cores but already runs several workloads. What are your practical options?</summary>

The scheduler cannot find a node with two unreserved allocatable CPU cores, so you need to change the request or the available capacity. You can reduce the request if evidence shows the workload does not need two reserved cores, move or scale down other workloads, or add node capacity. Changing only the CPU limit will not fix this Pending state because the scheduler fits requests. Inspect `kubectl describe node` allocated resources to see how much CPU is already reserved, and remember that init and sidecar containers count toward the pod's effective request.

</details>

<details>
<summary>Question 3: A Deployment has five replicas with no resource requests or limits. During node memory pressure, these pods are evicted before neighboring services. Why did Kubernetes treat them as easier eviction candidates?</summary>

Pods with no requests and no limits are BestEffort unless namespace defaults changed the stored spec. The kubelet ranks eviction candidates first by whether their usage exceeds their requests, then by priority, then by how far usage exceeds requests. A BestEffort pod's request is zero, so any usage exceeds it, and it also carries the highest out-of-memory score. The fix is to set realistic requests, and for critical workloads consider whether Guaranteed or carefully sized Burstable QoS is appropriate.

</details>

<details>
<summary>Question 4: A namespace has a LimitRange with default CPU and memory values. A developer creates a pod without resources, then sees requests and limits on the stored pod. What happened, and why can this help with ResourceQuota?</summary>

The LimitRanger admission plugin applied namespace defaults to the container before the object was stored, and recorded that in the pod's `kubernetes.io/limit-ranger` annotation. That means the manifest the developer wrote is not the entire story; the stored pod includes policy-driven resource values. This helps ResourceQuota because a quota on a compute resource refuses pods that do not state it, and the defaults supply the values it counts. The right diagnostic commands are `kubectl get pod ... -o jsonpath` for the stored resources and `kubectl describe limitrange` for the namespace defaults.

</details>

<details>
<summary>Question 5: A service is Running and never restarts, but latency rises sharply under load after a CPU limit was lowered. The pod request stayed the same. Which resource mechanism is most suspicious?</summary>

CPU throttling is the first resource mechanism to investigate because CPU limits slow a container rather than killing it. The unchanged request means scheduling reservation did not change, so the pod can still land on the same nodes. Lowering the limit reduced the maximum CPU time the container can consume during bursts, which can show up as latency or lower throughput. Confirm with CPU usage and throttling metrics if available, then decide whether to raise the limit, adjust replicas, or tune the application.

</details>

<details>
<summary>Question 6: A new pod is rejected immediately with an error that starts <code>exceeded quota</code>, but the cluster has nodes with free memory. Why is the scheduler not the component to debug first?</summary>

The object was rejected during admission, so the scheduler never received a pod to place. ResourceQuota is namespace-scoped and refuses a pod when adding its requests or limits would exceed the namespace budget; the error lists what was requested, used, and limited. Free node memory does not override a namespace quota because quotas protect allocation boundaries before scheduling. Inspect `kubectl describe resourcequota`, then reduce the pod request, remove other namespace workloads, or request a quota change.

</details>

<details>
<summary>Question 7: A running Burstable pod needs more CPU without a restart. You patch it with <code>--subresource resize</code> so that its CPU and memory requests both equal their limits, and the API server refuses. Why, and what resize would succeed?</summary>

Making every request equal its limit would turn the pod Guaranteed, and an in-place resize may not change the QoS class, so validation refuses it with `Pod QOS Class may not change as a result of resizing`. Raise the CPU request and limit while keeping at least one request below its limit (for example the memory request), and the pod stays Burstable. After the patch, read `status.containerStatuses[0].resources` to confirm the running container got the new values; if the pod belongs to a Deployment, also update the template so replacement pods match.

</details>

<details>
<summary>Question 8: A pod has a sidecar requesting <code>100m</code> CPU declared first in <code>initContainers</code>, then a migration init container requesting <code>400m</code>, and one app container requesting <code>200m</code>. What CPU does the scheduler reserve?</summary>

`500m`. While the migration runs, the sidecar declared before it is already running, so the initialization phase needs `400m + 100m = 500m`. After initialization, the sidecar and the app run together and need `300m`. The scheduler reserves the higher of the two phases, plus any RuntimeClass overhead. If the migration were declared before the sidecar, the initialization phase would need only `400m`, and the pod would reserve `400m`.

</details>

## Hands-On Exercise

Exercise scenario: create pods in each QoS class and read what the API server stored, drive a container into an OOM kill and prove it from its status, leave an oversized pod Pending and read the scheduler's message, resize a running pod in place and watch the API server refuse a QoS change, and then let a LimitRange and a ResourceQuota fill in and refuse pods in a policy namespace. Everything happens inside a kind cluster that this exercise creates and deletes.

This exercise was NOT EXECUTED for this revision of the lesson. Each task states the expected result, derived from the Kubernetes 1.37 and kind v0.33.0 behaviour cited in Sources, not from a recorded run: record what your cluster actually shows, and when it differs, treat the difference as the thing to explain. <!-- exam-version-literal: example 1.37 -->

### Success Criteria

- [ ] Explain the stored requests, limits, and `status.qosClass` of a Burstable, a Guaranteed (limits only), and a BestEffort pod.
- [ ] Prove an OOM kill from the container's `lastState.terminated.reason`, not from the exit code alone.
- [ ] Read the scheduler's `Insufficient cpu` message from a Pending pod and relate it to the node's allocatable CPU.
- [ ] Resize a running container's CPU in place, confirm it from the container status, and explain the two resizes the API server refuses.
- [ ] Show LimitRange defaults applied at admission, a LimitRange maximum refusal, and a ResourceQuota refusal.
- [ ] Remove the lab cluster and its run directory with the ownership-checked cleanup.

### Setup

You need Docker with a running daemon on a cgroup v2 host, kind v0.33.0, and a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image. The Kubernetes 1.37 kubelet refuses to start on cgroup v1 by default, so the block checks the cgroup version Docker reports. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block first refuses to run if this shell already records a lab cluster, so a second Setup cannot overwrite the first run's names. It checks the `kubectl` client minor and stops outside 1.36 to 1.38, checks that Docker answers and reports cgroup version 2, and records the ID of the Docker daemon that answered, so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. Each refusal prints its reason and leaves the block with a non-zero exit status, so a script or an `&&` chain that runs the exercise stops there instead of going on without a cluster. It makes a private, empty directory with `mktemp -d` and derives a per-run cluster name from that directory's random suffix, so two runs never share a name. It creates the cluster with the Docker provider from the `kindest/node:v1.37.0` image pinned by digest (the digest the kind v0.33.0 release notes publish for that image, recorded in `docs/pins/kubernetes.yaml`) and writes the cluster's kubeconfig only into the run's directory, so your usual kubeconfig is not changed. It then creates two namespaces: `res-lab` for Tasks 1 to 4 and `res-policy` for Task 5. <!-- exam-version-literal: example 1.36 1.38 -->

The block defines `reslab`, which runs `kubectl` with this run's kubeconfig, its context `kind-<cluster name>`, and a `kubectl` cache directory inside the run directory on every call, so discovery and HTTP caches for this cluster never land in your home directory; every task names its namespace with `--namespace`. Every lab Pod uses the `busybox:1.37.0` image pinned by its Docker Hub index digest, because it is small and its `sleep` and `dd` commands are all the tasks need; that tag is a BusyBox release, not a Kubernetes version. kind does not install Metrics Server, so this exercise does not use `kubectl top`.

```bash
reslab() {
  command kubectl --kubeconfig "${RESLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$RESLAB_DIR/cache" \
    --context "kind-${RESLAB_CLUSTER:?run the Setup block first}" "$@"
}
reslab_must_fail() {  # usage: reslab_must_fail '<text the error must contain>' <command...>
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
reslab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${RESLAB_CREATED:-} || -n ${RESLAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${RESLAB_CLUSTER:-unknown}'; run reslab_cleanup first." >&2; false
elif [[ -z $reslab_minor || $reslab_minor -lt 36 || $reslab_minor -gt 38 ]]; then
  echo "kubectl client minor '${reslab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! reslab_cgroup=$(docker info --format '{{.CgroupVersion}}' 2>/dev/null); then
  echo 'This lab needs a running Docker daemon; start it first.' >&2; false
elif [[ $reslab_cgroup != 2 ]]; then
  echo "Docker reports cgroup version '${reslab_cgroup}'; the Kubernetes 1.37 kubelet needs a cgroup v2 host." >&2; false
elif ! RESLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $RESLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset RESLAB_DOCKER_ID; false
else
  RESLAB_DIR=$(mktemp -d /tmp/ckad-reslab.XXXXXXXX) &&
    RESLAB_CLUSTER=ckad-reslab-$(printf %s "${RESLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$RESLAB_DOCKER_ID" > "$RESLAB_DIR/docker-id" &&
    printf 'RESLAB_DIR=%s\nRESLAB_CLUSTER=%s\nRESLAB_DOCKER_ID=%s\n' "$RESLAB_DIR" "$RESLAB_CLUSTER" "$RESLAB_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$RESLAB_CLUSTER" \
      --kubeconfig "$RESLAB_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    RESLAB_CREATED=true &&
    reslab create namespace res-lab &&
    reslab create namespace res-policy &&
    reslab wait --for=create serviceaccount/default --timeout=30s --request-timeout=5s --namespace res-lab &&
    reslab wait --for=create serviceaccount/default --timeout=30s --request-timeout=5s --namespace res-policy &&
    reslab version
fi
```

Continue only when the block printed the `RESLAB_DIR=...`, `RESLAB_CLUSTER=...` and `RESLAB_DOCKER_ID=...` lines, kind reported the cluster ready, `namespace/res-lab created`, `namespace/res-policy created` and then two `serviceaccount/default condition met` lines appeared, and `reslab version` shows a server version of `v1.37.0`. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the empty directory with `kept_id=$(<"$RESLAB_DIR/docker-id"); rm -f "$RESLAB_DIR/docker-id" && rmdir "$RESLAB_DIR" && unset RESLAB_DIR RESLAB_CLUSTER RESLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$RESLAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$RESLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails, so the cluster can survive a failed Setup. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `RESLAB_CREATED=true` and then the Cleanup block below. If the listing succeeds and does not show the name, remove the run's directory with `rm -f "$RESLAB_DIR/kubeconfig"; kept_id=$(<"$RESLAB_DIR/docker-id"); rm -f "$RESLAB_DIR/docker-id" && rmdir "$RESLAB_DIR" && unset RESLAB_DIR RESLAB_CLUSTER RESLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$RESLAB_DIR/docker-id"; false; }`.

Setup waits up to 30 seconds each for the `default` ServiceAccount in `res-lab` and then in `res-policy`. A [controller](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-controller) creates that account shortly after the namespace, and [Pod admission](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-admission-controller) rejects a Pod while the account is missing. If a wait fails, do not start Task 1. Run `reslab get serviceaccount default --namespace <name> --request-timeout=5s` for each namespace to see whether the account is still missing or the API reports an access or connection problem. Then run [Cleanup](#cleanup) in this shell, resolve any access or connection problem, and run Setup again.

`reslab` refuses to run when `RESLAB_DIR` or `RESLAB_CLUSTER` is unset, so a new terminal cannot silently fall back to another cluster: Bash prints `RESLAB_DIR: run the Setup block first` and runs nothing. Even with the variables pasted into another terminal, the lab kubeconfig contains only this run's cluster. The single kind node is named `<cluster name>-control-plane`, and kind removes the control-plane scheduling taint from a one-node cluster, so lab pods run on it.

### Task 1: Read the Stored Resources and QoS Class

Create three pods in `res-lab`: `burstable` with requests below its limits, `guaranteed` with CPU and memory limits but no requests, and `besteffort` with no resources. Before running the block, predict the QoS class of each pod and the requests the API server stores for `guaranteed`.

```bash
reslab apply --namespace res-lab -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: burstable
spec:
  terminationGracePeriodSeconds: 5
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
    resources:
      requests:
        cpu: 50m
        memory: 32Mi
      limits:
        cpu: 100m
        memory: 64Mi
---
apiVersion: v1
kind: Pod
metadata:
  name: guaranteed
spec:
  terminationGracePeriodSeconds: 5
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
    resources:
      limits:
        cpu: 100m
        memory: 64Mi
---
apiVersion: v1
kind: Pod
metadata:
  name: besteffort
spec:
  terminationGracePeriodSeconds: 5
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
EOF
reslab wait --namespace res-lab --for=condition=Ready pod/burstable pod/guaranteed pod/besteffort --timeout=180s &&
  reslab get pods --namespace res-lab \
    -o jsonpath='{range .items[*]}{.metadata.name}{" "}{.status.qosClass}{" "}{.spec.containers[0].resources}{"\n"}{end}'
```

Expected results: three `pod/<name> created` lines, then `condition met` for each pod once the image is pulled. The last command prints one line per pod, in name order:

```text
besteffort BestEffort {}
burstable Burstable {"limits":{"cpu":"100m","memory":"64Mi"},"requests":{"cpu":"50m","memory":"32Mi"}}
guaranteed Guaranteed {"limits":{"cpu":"100m","memory":"64Mi"},"requests":{"cpu":"100m","memory":"64Mi"}}
```

`guaranteed` has requests you never wrote: the API server copied each limit into the missing request, which made every request equal its limit. If the `wait` times out, read `reslab describe pod --namespace res-lab <name>` for an image pull or scheduling problem before going on.

- [ ] Predicted all three classes before reading them.
- [ ] Explained why `guaranteed` is Guaranteed without a `requests` block in its manifest.

### Task 2: Prove an OOM Kill From the Container's Status

Create a pod whose container waits five seconds and then runs `dd` with a 64 MiB block size. `dd` allocates a buffer the size of one block and fills it from `/dev/zero`, so the process needs about 64 MiB while its memory limit is `20Mi`. The Kubernetes node end-to-end tests use the same BusyBox `dd` technique to trigger OOM kills. Predict the termination reason and whether the pod's QoS class is Burstable or Guaranteed.

```bash
reslab apply --namespace res-lab -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: memory-hog
spec:
  terminationGracePeriodSeconds: 5
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sh', '-c', 'sleep 5 && dd if=/dev/zero of=/dev/null bs=64M']
    resources:
      limits:
        memory: 20Mi
EOF
reslab wait --namespace res-lab pod/memory-hog --timeout=180s \
  --for=jsonpath='{.status.containerStatuses[0].lastState.terminated.reason}'=OOMKilled &&
  reslab get pod memory-hog --namespace res-lab -o jsonpath='{.status.containerStatuses[0].lastState.terminated.reason}{" exit="}{.status.containerStatuses[0].lastState.terminated.exitCode}{" restarts="}{.status.containerStatuses[0].restartCount}{" qos="}{.status.qosClass}{"\n"}'
```

Expected results: `pod/memory-hog created`, then `pod/memory-hog condition met` once the container has been killed and restarted at least once (usually within a minute), and a line such as `OOMKilled exit=137 restarts=1 qos=Burstable`; the restart count grows while the pod keeps crashing. The wait reads the container's previous termination from the pod's status and gives up after 180 seconds with a non-zero exit status, so the second command runs only when the reason really is `OOMKilled`. The pod is Burstable because the copied memory request equals the limit but CPU has neither. `reslab get pod memory-hog --namespace res-lab` meanwhile shows a status such as `OOMKilled` or `CrashLoopBackOff`; treat that column as a hint and the `reason` field as the proof. Delete the pod when you have recorded the result:

```bash
reslab delete pod memory-hog --namespace res-lab
```

Expected result: `pod "memory-hog" deleted from res-lab namespace`.

- [ ] Recorded the `reason`, exit code, and restart count from the container's last state.
- [ ] Explained why exit code `137` alone would not prove an OOM kill.

### Task 3: Read the Scheduler's Message for an Oversized Request

Create a pod that requests 1000 CPU cores, far more than a laptop node has, and read why it stays Pending. Predict the first words of the message before running the block.

```bash
reslab apply --namespace res-lab -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: too-big
spec:
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
    resources:
      requests:
        cpu: "1000"
        memory: 32Mi
EOF
reslab wait --namespace res-lab --for=condition=PodScheduled=false pod/too-big --timeout=120s &&
  reslab get pod too-big --namespace res-lab \
    -o jsonpath='{.status.phase}{" "}{.status.conditions[?(@.type=="PodScheduled")].reason}{": "}{.status.conditions[?(@.type=="PodScheduled")].message}{"\n"}'
reslab get node "$RESLAB_CLUSTER-control-plane" -o jsonpath='allocatable cpu={.status.allocatable.cpu} memory={.status.allocatable.memory}{"\n"}'
reslab describe node "$RESLAB_CLUSTER-control-plane" | grep -A8 'Allocated resources'
```

Expected results: `pod/too-big created` and `pod/too-big condition met`. The next line starts with `Pending Unschedulable: 0/1 nodes are available: 1 Insufficient cpu.` and continues with what preemption found; the `FailedScheduling` event in `reslab describe pod too-big --namespace res-lab` carries the same message. The node line prints the node's allocatable CPU (the number of CPUs Docker gives the node) and memory, and the `Allocated resources` section lists the CPU and memory requests and limits of the pods already on the node, including the `50m` and `100m` CPU requests from Task 1 and the system pods. A request larger than allocatable can never fit, however idle the node is. Delete the pod to clear the exercise object. Kubernetes 1.37 also accepts an in-place resize of a pod that has not been scheduled yet, so outside this exercise a smaller CPU request submitted through `--subresource resize` would let the scheduler retry the same pod instead of replacing it: <!-- exam-version-literal: historical 1.37 -->

```bash
reslab delete pod too-big --namespace res-lab
```

Expected result: `pod "too-big" deleted from res-lab namespace`.

- [ ] Recorded the `Unschedulable` message and the node's allocatable CPU.
- [ ] Explained why raising a limit could not make this pod schedule.

### Task 4: Resize a Running Pod In Place

Raise the CPU request and limit of the running `burstable` pod through its `resize` subresource, then confirm the change from the container's status. Then try two resizes the API server should refuse: one that would make the pod Guaranteed, and one larger than the node. Predict the restart count after the first resize.

```bash
reslab patch pod burstable --namespace res-lab --subresource resize --patch \
  '{"spec":{"containers":[{"name":"app","resources":{"requests":{"cpu":"80m"},"limits":{"cpu":"200m"}}}]}}' &&
  reslab wait --namespace res-lab pod/burstable --timeout=120s \
    --for=jsonpath='{.status.containerStatuses[0].resources.limits.cpu}'=200m &&
  reslab get pod burstable --namespace res-lab -o jsonpath='spec={.spec.containers[0].resources.limits.cpu} status={.status.containerStatuses[0].resources.limits.cpu} restarts={.status.containerStatuses[0].restartCount} qos={.status.qosClass}{"\n"}'
```

Expected results: `pod/burstable patched`, then `pod/burstable condition met` once the kubelet has applied the new CPU values to the running container, then `spec=200m status=200m restarts=0 qos=Burstable`. The container kept running: the default `resizePolicy` for CPU is `NotRequired`. If the wait times out, run `reslab get pod burstable --namespace res-lab -o jsonpath='{.status.conditions}'` and look for a `PodResizePending` or `PodResizeInProgress` condition and its message.

Now the two refusals:

```bash
reslab_must_fail 'Pod QOS Class may not change as a result of resizing' \
  reslab patch pod burstable --namespace res-lab --subresource resize --patch \
  '{"spec":{"containers":[{"name":"app","resources":{"requests":{"cpu":"200m","memory":"64Mi"}}}]}}'
reslab_must_fail "node didn't have enough allocatable resources" \
  reslab patch pod burstable --namespace res-lab --subresource resize --patch \
  '{"spec":{"containers":[{"name":"app","resources":{"requests":{"cpu":"1000"},"limits":{"cpu":"1000"}}}]}}'
reslab get pod burstable --namespace res-lab -o jsonpath='{.spec.containers[0].resources}{"\n"}'
```

Each expected refusal runs through `reslab_must_fail`, which requires the message named below, so a refusal is the normal path and does not end a shell that has `errexit` set; an `UNEXPECTED:` line means the API server accepted something it should have refused, so stop and explain it. Expected results: the first patch fails with an error that names the `Pod "burstable"` as invalid and contains `Pod QOS Class may not change as a result of resizing`, because requests equal to limits for both CPU and memory would make the pod Guaranteed. The second fails with `Error from server (Forbidden)` and a message containing `node didn't have enough allocatable resources: cpu, requested: 1000000, allocatable:` followed by your node's allocatable CPU in millicores; the `PodResizeValidator` admission plugin compares the resized pod's requests with the node. The last command still prints `{"limits":{"cpu":"200m","memory":"64Mi"},"requests":{"cpu":"80m","memory":"32Mi"}}`: neither refused patch changed the pod.

- [ ] Confirmed the new CPU limit from `status`, not only from `spec`, with a restart count of 0.
- [ ] Explained which rule refused each of the two later patches.

### Task 5: Let a LimitRange and a ResourceQuota Decide

In `res-policy`, create a LimitRange that sets container defaults and a `128Mi` memory maximum, and a ResourceQuota that allows `48Mi` of memory requests in total. Then create three pods: one without resources, one whose memory limit exceeds the maximum, and a second pod without resources. Predict which pods the API server admits and the stored resources of the first.

```bash
reslab apply --namespace res-policy -f - <<'EOF'
apiVersion: v1
kind: LimitRange
metadata:
  name: container-defaults
spec:
  limits:
  - type: Container
    default:
      cpu: 200m
      memory: 64Mi
    defaultRequest:
      cpu: 100m
      memory: 32Mi
    max:
      memory: 128Mi
---
apiVersion: v1
kind: ResourceQuota
metadata:
  name: compute-quota
spec:
  hard:
    requests.memory: 48Mi
    pods: "5"
EOF
reslab wait --namespace res-policy resourcequota/compute-quota --timeout=60s --for=jsonpath='{.status.hard.pods}'=5 &&
  reslab run defaulted --namespace res-policy --restart=Never \
    --image=busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec -- sleep 3600 &&
  reslab get pod defaulted --namespace res-policy \
    -o jsonpath='{.spec.containers[0].resources}{"\n"}{.status.qosClass}{"\n"}{.metadata.annotations}{"\n"}'
```

Expected results: `limitrange/container-defaults created`, `resourcequota/compute-quota created`, and `resourcequota/compute-quota condition met` once the quota controller has recorded the quota's limits (until then, quota admission refuses pods because the quota's status is unknown). Then `pod/defaulted created` and three lines: `{"limits":{"cpu":"200m","memory":"64Mi"},"requests":{"cpu":"100m","memory":"32Mi"}}`, `Burstable`, and an annotations map whose `kubernetes.io/limit-ranger` value starts with `LimitRanger plugin set:` and names the CPU and memory requests and limits it set for container `defaulted`.

```bash
if out=$(reslab apply --namespace res-policy -f - 2>&1 <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: too-large
spec:
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
    resources:
      limits:
        memory: 256Mi
EOF
); then
  printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
elif [[ $out != *'maximum memory usage per Container is 128Mi, but limit is 256Mi'* ]]; then
  printf 'UNEXPECTED: the command failed without "%s":\n%s\n' 'maximum memory usage per Container is 128Mi, but limit is 256Mi' "$out" >&2
else
  printf 'Failed as expected: %s\n' "$out"
fi
reslab_must_fail 'exceeded quota: compute-quota' \
  reslab run defaulted-2 --namespace res-policy --restart=Never \
  --image=busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec -- sleep 3600
reslab describe resourcequota compute-quota --namespace res-policy
reslab get pods --namespace res-policy
```

As in Task 4, each expected refusal runs through `reslab_must_fail` or the same message test, and an `UNEXPECTED:` line means the API server admitted the pod. Expected results: `too-large` is refused with `Error from server (Forbidden)` and a message containing `pods "too-large" is forbidden: maximum memory usage per Container is 128Mi, but limit is 256Mi`. `defaulted-2` is refused with a message containing `exceeded quota: compute-quota, requested: requests.memory=32Mi, used: requests.memory=32Mi, limited: requests.memory=48Mi`: the LimitRange gave it the same `32Mi` request as `defaulted`, and two of them would need `64Mi`. The quota description shows `pods` used `1` of `5` and `requests.memory` used `32Mi` of `48Mi`, and `get pods` lists only `defaulted`. Neither refused pod reached the scheduler.

- [ ] Matched each refusal to the admission plugin that produced it.
- [ ] Explained why the quota could count `defaulted` even though its command named no resources.

### Cleanup

Remove only what Setup created: this run's kind cluster (which also removes every exercise object) and the run's private directory. The function refuses to run unless this session created the cluster and `RESLAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `RESLAB_DIR`, so a directory and a name restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by its per-run name with the Docker provider and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's `kubectl` cache directory, the kubeconfig, and the now empty directory. It never touches another kind cluster, your usual kubeconfig, or your own `kubectl` cache.

```bash
reslab_cleanup() {
  local clusters daemon recorded extra
  [[ ${RESLAB_CREATED:-} == true && -n ${RESLAB_CLUSTER:-} && -d ${RESLAB_DIR:-} && -n ${RESLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $RESLAB_DIR =~ ^/tmp/ckad-reslab\.[[:alnum:]]{8}$ ||
    $RESLAB_CLUSTER != "ckad-reslab-$(printf %s "${RESLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$RESLAB_DIR and $RESLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$RESLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$RESLAB_DOCKER_ID" ]]; then
    echo "The daemon record $RESLAB_DIR/docker-id is missing or differs from RESLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run reslab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$RESLAB_CLUSTER" --kubeconfig "$RESLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $RESLAB_DIR until deletion of $RESLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$RESLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $RESLAB_CLUSTER; run reslab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$RESLAB_DIR/cache" && rm -f -- "$RESLAB_DIR/kubeconfig" && if ! extra=$(find "$RESLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $RESLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$RESLAB_DIR/docker-id" && rmdir -- "$RESLAB_DIR" || { printf '%s\n' "$recorded" > "$RESLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $RESLAB_CLUSTER and $RESLAB_DIR."
  unset RESLAB_CREATED RESLAB_CLUSTER RESLAB_DIR RESLAB_DOCKER_ID reslab_minor reslab_cgroup
  unset -f reslab reslab_must_fail
}
if ! reslab_cleanup; then
  echo "reslab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected result: kind prints `Deleting cluster "ckad-reslab-..."`, then the final line reads `Removed kind cluster ckad-reslab-<suffix> and /tmp/ckad-reslab.<suffix>.` There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. If `rmdir` reports that the directory is not empty, you saved other files there: move them out of the run directory, keep this shell and its variables, and run the Cleanup block again; the cluster is already gone, kind treats deleting it again as a no-op, and the block re-checks the listing before it removes the empty directory and clears the variables. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `rm -f "$RESLAB_DIR/kubeconfig" "$RESLAB_DIR/kubeconfig.lock"` and run the Cleanup block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, recover in a new one with the `RESLAB_DIR=...`, `RESLAB_CLUSTER=...` and `RESLAB_DOCKER_ID=...` lines Setup printed (if you no longer have them, `ls -d /tmp/ckad-reslab.*` shows run directories, and each cluster name is `ckad-reslab-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `RESLAB_DOCKER_ID=$(<"$RESLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone). Set the variables to those values, confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `RESLAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and it deletes the cluster through the run's own kubeconfig with `KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$RESLAB_CLUSTER" --kubeconfig "$RESLAB_DIR/kubeconfig"`, so kind never touches your usual kubeconfig. Do this only for a run directory and cluster you know this exercise created.

## Sources

Each entry names what it backs. Kubernetes behaviour was checked on 2026-12-02 against the current kubernetes.io pages (which serve the Kubernetes 1.37 documentation), the v1.37.0 source tag, and the 1.35 to 1.37 changelogs; where the documentation and the v1.37.0 source disagree, the lesson follows the source and says so. kind behaviour was checked against the kind v0.33.0 release notes and source, and the BusyBox image digest against Docker Hub, on the same date. <!-- exam-version-literal: historical 1.35 1.37 -->

- [CKAD Curriculum v1.37 (CNCF)](https://github.com/cncf/curriculum/blob/main/CKAD_Curriculum_v1.37.pdf) — "Understand requests, limits, quotas" under Application Environment, Configuration and Security. <!-- exam-version-literal: example 1.37 -->
- [Resource Management for Pods and Containers](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/) — requests for scheduling, CPU limits enforced by throttling and memory limits by OOM kills, CPU and memory units, a limit copied into a missing request, and pod-level resources (beta, on by default) for `cpu`, `memory` and huge pages.
- [Pod Defaults, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go) — `SetDefaults_Pod` copying each container's limits into missing requests. <!-- exam-version-literal: example 1.37 -->
- [Effective Pod requests and limits](https://kubernetes.io/docs/concepts/resource-management/effective-pod-requests-limits/), [Sidecar Containers](https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/) and [Init Containers](https://kubernetes.io/docs/concepts/workloads/pods/init-containers/) — the initialization and running phases, sidecars declared before an init container counted with it, pod overhead, and sidecar containers stable since 1.33. <!-- exam-version-literal: historical 1.33 -->
- [Assign Pod-level CPU and memory resources](https://kubernetes.io/docs/tasks/configure-pod-container/assign-pod-level-resources/) and [core API validation, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go) — pod-level requests taking precedence, the aggregate-request and per-container-limit checks with their messages, no Windows support, the resize rules (QoS class fixed, CPU and memory only, no removal) and `Pod QOS Class may not change as a result of resizing`. The task page still calls in-place resize of pod-level resources alpha; the v1.37.0 feature gates make it beta and on by default. <!-- exam-version-literal: example 1.37 -->
- [Resize CPU and Memory Resources assigned to Containers](https://kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/) — `kubectl patch --subresource resize` (client 1.32 or later), `resizePolicy` with `NotRequired` and `RestartContainer`, the `PodResizePending` (`Deferred`, `Infeasible`) and `PodResizeInProgress` conditions, `status.containerStatuses[].resources`, best-effort memory limit decreases, and the Windows and static CPU and Memory Manager exclusions. The page still describes a resize beyond node capacity as `Infeasible`; since 1.36 the [PodResizeValidator admission plugin, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/podresize/admission.go), on by default in the [API server's default plugin list, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubeapiserver/options/plugins.go), refuses it with `node didn't have enough allocatable resources`. <!-- exam-version-literal: historical 1.32 1.36 --> <!-- exam-version-literal: example 1.37 -->
- [Kubernetes feature gates, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go) — `InPlacePodVerticalScaling` GA in 1.35, `InPlacePodVerticalScalingInitContainers` GA in 1.37, `PodLevelResources` beta since 1.34, `InPlacePodLevelResourcesVerticalScaling` beta and on by default since 1.36. <!-- exam-version-literal: historical 1.34 1.35 1.36 1.37 -->
- [Kubernetes v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md), [v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) and [v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) — in-place resize GA and `failCgroupV1` defaulting to true (1.35); resizes beyond allocatable failing in admission and pod-level resize beta (1.36); `SidecarContainers` gate removed, init-container resize GA, and empty pod-level resources no longer affecting QoS (1.37). <!-- exam-version-literal: historical 1.35 1.36 1.37 -->
- [Kubelet configuration defaults, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go) — `failCgroupV1` defaulting to true; [kind v0.33.0 kubeadm configuration](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/kubeadm/config.go) does not override it. <!-- exam-version-literal: example 1.37 -->
- [Pod Quality of Service Classes](https://kubernetes.io/docs/concepts/workloads/pods/pod-qos/) — the Guaranteed, Burstable and BestEffort criteria, pod-level resources in QoS, and the class fixed for the pod's lifetime.
- [Node-pressure Eviction](https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/) — the kubelet's ranking by usage above requests, then priority, then usage relative to requests; QoS not used directly; and the `oom_score_adj` values per QoS class.
- [Limit Ranges](https://kubernetes.io/docs/concepts/policy/limit-range/) and [LimitRanger admission plugin, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/limitranger/admission.go) — defaults applied at admission to new pods only, no consistency check of defaults, the `must be less than or equal to cpu limit` conflict, the `maximum ... usage per Container is ..., but limit is ...` message, and the `kubernetes.io/limit-ranger` annotation. <!-- exam-version-literal: example 1.37 -->
- [Resource Quotas](https://kubernetes.io/docs/concepts/policy/resource-quotas/) and [quota admission controller, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/admission/plugin/resourcequota/controller.go) — compute quotas requiring requests or limits, the scopes, `403 Forbidden` refusals, Deployments that are created while their pods are refused, and the `exceeded quota: ..., requested: ..., used: ..., limited: ...` and `status unknown for quota` messages. <!-- exam-version-literal: example 1.37 -->
- [API reference: LimitRange v1](https://kubernetes.io/docs/reference/kubernetes-api/policy-resources/limit-range-v1/) and [ResourceQuota v1](https://kubernetes.io/docs/reference/kubernetes-api/policy-resources/resource-quota-v1/) — the object fields; both URLs loaded directly on 2026-12-02.
- [Scheduler framework types, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/types.go) and [NodeResourcesFit plugin, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/noderesources/fit.go) — the `0/N nodes are available:` message with per-node `Insufficient cpu` and `Insufficient memory` reasons followed by the preemption result. <!-- exam-version-literal: example 1.37 -->
- [Node OOM killer end-to-end test, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/test/e2e_node/oomkiller_linux_test.go) — the BusyBox `dd if=/dev/zero of=/dev/null bs=20M` container under a `15Mi` limit and the `OOMKilled` reason check the Task 2 pod follows. <!-- exam-version-literal: example 1.37 -->
- [Assign CPU Resources to Containers and Pods](https://kubernetes.io/docs/tasks/configure-pod-container/assign-cpu-resource/), [Assign Memory Resources to Containers and Pods](https://kubernetes.io/docs/tasks/configure-pod-container/assign-memory-resource/) and [Configure Default Memory Requests and Limits for a Namespace](https://kubernetes.io/docs/tasks/administer-cluster/manage-resources/memory-default-namespace/) — the task-level walkthroughs behind the exercise.
- [kubectl reference: describe](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_describe/), [top](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_top/), [set resources](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_resources/) and [patch](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_patch/) — the commands' flags, including `--subresource`.
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` digest used by the lab (also in `docs/pins/kubernetes.yaml`) and "You *must* use the `@sha256` digest".
- [busybox on Docker Hub](https://hub.docker.com/_/busybox) — the `busybox:1.37.0` tag; its index digest `sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec` was read from the registry on 2026-12-02 and pins every lab Pod.
- [Version Skew Policy: kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl is supported within one minor version of `kube-apiserver`, so 1.36 to 1.38 for the 1.37 lab cluster. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

## Next Module

[Module 4.4: SecurityContexts](../module-4.4-securitycontext/) - Next, you will configure pod and container security settings, then connect those controls to the runtime boundaries that resource settings introduced here.
