---
revision_pending: false
title: "Module 2.9: Workload Autoscaling"
slug: k8s/cka/part2-workloads-scheduling/module-2.9-autoscaling
sidebar:
  order: 10
lab:
  id: cka-2.9-autoscaling
  url: https://killercoda.com/kubedojo/scenario/cka-2.9-autoscaling
  duration: "40 min"
  difficulty: advanced
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - CKA exam topic
>
> **Time to Complete**: 30-40 minutes for reading; allow 25-35 minutes more for the hands-on exercise
>
> **Prerequisites**: [Module 2.2 (Deployments)](../module-2.2-deployments/), [Module 2.5 (Resource Management)](../module-2.5-resource-management/)

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Implement** a HorizontalPodAutoscaler for a Deployment using CPU, memory, and custom metric targets.
- **Diagnose** HPA failures by tracing metrics-server readiness, pod resource requests, current metric values, and autoscaling events.
- **Evaluate** the HPA replica calculation, stabilization behavior, and scaling velocity limits before changing production settings.
- **Compare** HPA, VPA, and node autoscaling so you choose the right control loop for workload demand, pod sizing, and cluster capacity.
- **Design** a cautious autoscaling rollout with observable success criteria, safe minimums, realistic maximums, and rollback steps.

---

## Why This Module Matters

Suppose a team runs a checkout API with a fixed replica count of three because three Pods passed the last load test. On a quiet morning, those Pods sit nearly idle and waste cluster capacity. During a sale, traffic jumps, CPU saturates, requests queue up, and users retry before anyone can edit the Deployment by hand.

Kubernetes answers that mismatch with autoscaling control loops. A **control loop** periodically reads live cluster state, compares it with a declared target, and updates an API object to move actual state toward that target. The [HorizontalPodAutoscaler (HPA)](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/) reads workload metrics, computes a desired replica count, and writes that count to the workload's `scale` subresource.

The [CKA exam](https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/) runs Kubernetes {{exam-version cka}}. Fast `kubectl autoscale` commands help under exam time limits, but you also need to know why an HPA shows `cpu: <unknown>/80%`, why missing CPU requests break utilization math, why scale-down waits after traffic drops, and why adding Pods cannot fix a saturated database or a full node pool.

A thermostat is a good starting picture: it reads room temperature, compares it with a setpoint, and adjusts heating. HPA reads a metric, compares it with a target, and adjusts replicas between `minReplicas` and `maxReplicas`. Unlike a thermostat, HPA also guards against missing samples, starting Pods, small noise (tolerance), rapid flapping (stabilization windows), and sudden bursts (rate limits). HPA never checks whether Nodes have room for the new Pods; the scheduler makes that decision separately ([HPA controller source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/horizontal.go)).

## Part 1: The Three Autoscaling Loops

Autoscaling becomes straightforward once you separate three layers of capacity:

1. **How many Pod replicas serve a workload?** [HorizontalPodAutoscaler (HPA)](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/) adjusts the replica count of any workload that exposes a `scale` subresource, such as a Deployment, ReplicaSet, or StatefulSet. It cannot scale objects without one, such as a DaemonSet. Horizontal scaling fits stateless services where another identical Pod adds capacity behind a Service.
2. **How much CPU and memory should each Pod request?** [VerticalPodAutoscaler (VPA)](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/vertical-pod-autoscale/) recommends or adjusts individual Pod CPU and memory requests (and optionally limits). VPA is installed separately as a Custom Resource Definition (CRD). Vertical scaling fits workloads that cannot simply add independent copies, such as a single-writer database, a non-clustered cache, or an undersized batch job.
3. **Does the cluster have enough Nodes to run those Pods?** A [Node autoscaler](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/node-autoscaling/) adds or removes cluster Nodes by talking to both the Kubernetes API and your infrastructure provider. It provisions Nodes when Pods stay `Pending` for lack of capacity or matching labels, and consolidates underutilized Nodes when their Pods can fit elsewhere.

Think of the three loops as nested boxes: Node autoscaling adjusts the shelf space, HPA adjusts how many Pod boxes serve the workload, and VPA adjusts the size of each Pod box.

```text
+---------------- Kubernetes Cluster Capacity ----------------+
|                                                              |
|  Node autoscaling: provision or consolidate cluster Nodes    |
|                                                              |
|    +---------------- Workload Replica Count ---------------+ |
|    |                                                        | |
|    |  HPA: adjust how many Pod replicas serve the workload | |
|    |                                                        | |
|    |    +-------------- Individual Pod Size --------------+ | |
|    |    |                                                | | |
|    |    |  VPA: recommend or resize CPU/memory requests  | | |
|    |    |                                                | | |
|    |    +------------------------------------------------+ | |
|    +--------------------------------------------------------+ |
|                                                              |
+--------------------------------------------------------------+
```

Before attaching any autoscaler, name the **saturation signal**—the metric that rises when the service runs out of capacity. CPU utilization is convenient when Metrics Server is installed, but CPU does not reflect every bottleneck. Queue depth, request rate, or active connections often climb earlier; those require a custom or external metrics adapter serving `custom.metrics.k8s.io` or `external.metrics.k8s.io` ([HPA metrics APIs](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#support-for-metrics-apis)).

**Pause and predict:** an API slows down because every request waits on a shared database that has reached its connection limit, while Pod CPU stays at 15%. What will a CPU-only HPA do?

<details>
<summary>Check your prediction</summary>

A CPU-only HPA will not scale out while CPU stays below target. Even if another trigger added Pods, more Pods would open more connections and worsen contention on an already saturated database. Diagnose the database connection limit or slow queries first instead of adding replicas against a saturated backend.

</details>

## Part 2: How Horizontal Pod Autoscaler Works

The HPA controller runs inside `kube-controller-manager` on a periodic sync loop whose interval defaults to `15s` (`--horizontal-pod-autoscaler-sync-period`) ([kube-controller-manager reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-controller-manager/)). On each sync, it reads `scaleTargetRef`, finds matching Pods through the target's `.spec.selector`, fetches metrics, computes a desired replica count, and updates the target's `scale` subresource when needed.

### Utilization Math and Resource Requests

**Utilization** is observed resource usage divided by the requested resource amount, expressed as a percentage. A Pod using `100m` CPU against a `200m` request is at `50%` utilization; the same `100m` against a `50m` request is at `200%`. Without a request, there is no denominator, so the controller cannot compute utilization and takes no scaling action for that metric ([HPA overview](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#how-does-a-horizontalpodautoscaler-work)).

On Kubernetes {{exam-version cka}}, three request rules determine that denominator ([replica calculator source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/replica_calculator.go)):

1. **Pod-wide `Resource` metric with Pod-level requests:** [Pod-level resource specification](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#pod-level-resource-specification) (`spec.resources.requests`) is Beta since Kubernetes 1.34 and enabled by default. When set, Pod-wide `Resource` utilization uses that Pod-level request as its denominator. <!-- exam-version-literal: historical 1.34 -->
2. **Pod-wide `Resource` metric without Pod-level requests:** the controller sums requests across all containers in the Pod (including restartable init containers). If any container lacks that request, Pod-wide utilization is undefined.
3. **`ContainerResource` metric (Stable since Kubernetes 1.30):** targets one named container (`container: app`) and uses only that container's request, ignoring low-CPU sidecars that would otherwise dilute Pod-wide utilization ([Container resource metrics](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#container-resource-metrics)). <!-- exam-version-literal: historical 1.30 -->

If you target a raw **`AverageValue`** (such as `500m` CPU or `200Mi` memory), HPA compares observed usage directly against that value and does not need a request denominator ([HPA algorithm](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#algorithm-details)).

**Pause and predict:** each Pod runs an `app` container (request `500m` CPU, using `450m`) beside a `log-sidecar` (request `500m` CPU, using `10m`). A Pod-wide CPU HPA targets `60%`. Will it scale out?

<details>
<summary>Check your prediction</summary>

No. Without Pod-level requests, HPA sums both containers: `(450m + 10m) / (500m + 500m) = 46%`, which stays below `60%` even though `app` is at `90%` of its own request. Switching to a `ContainerResource` metric for `container: app` measures `450m / 500m = 90%` and ignores the idle sidecar.

</details>

### The Replica Formula and Evaluation Order

For each metric, the core formula is ([HPA algorithm](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#algorithm-details)):

```text
desiredReplicas = ceil(currentReplicas * (currentMetricValue / desiredMetricValue))
```

With 3 ready Pods averaging `90%` CPU and a `50%` target, `ceil(3 * 90 / 50) = ceil(5.4) = 6` replicas. In Kubernetes {{exam-version cka}}, the controller runs six guards in order ([replica calculator](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/replica_calculator.go), [HPA controller](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/horizontal.go)):

1. **Filter Pods and startup readiness:** HPA ignores terminating Pods (those with a deletion timestamp) and failed Pods. For CPU metrics, Pods still starting up or whose latest sample predates readiness are set aside using `--horizontal-pod-autoscaler-cpu-initialization-period` (default `5m`) and `--horizontal-pod-autoscaler-initial-readiness-delay` (default `30s`) ([Pod readiness](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#pod-readiness-and-autoscaling-metrics)).
2. **Dampen missing and unready Pods:** when samples are missing for some Pods, HPA recomputes conservatively—assuming `0%` usage during scale-up and `100%` of request (or the target if above `100%`) during scale-down for `Utilization` targets (or `0` / the raw target for `AverageValue` and custom `Pods` metrics). Unready Pods are also treated as `0` during scale-up. If that conservative recalculation reverses direction, HPA skips scaling.
3. **Check tolerance:** **tolerance** is the dead-band ratio around `1.0` where HPA ignores minor fluctuations (cluster default `0.1`, or `10%`, via `--horizontal-pod-autoscaler-tolerance`). On Kubernetes {{exam-version cka}}, per-HPA tolerance (`behavior.scaleUp.tolerance` and `behavior.scaleDown.tolerance`) is stable (`HPAConfigurableTolerance`, locked enabled since 1.37) ([Tolerance](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#tolerance)). If the ratio sits inside tolerance, HPA keeps the current replica count before stabilization runs. <!-- exam-version-literal: historical 1.37 -->
4. **Pick the highest proposal across metrics:** with multiple metrics, HPA evaluates each and takes the largest proposed replica count. If any metric fails to fetch, HPA blocks scale-down while still allowing a healthy metric to scale up.
5. **Apply the stabilization window:** a **stabilization window** prevents **flapping** (rapidly adding and removing Pods as load bounces). For scale-down, HPA looks back over `stabilizationWindowSeconds` (default `300s`, cluster flag `--horizontal-pod-autoscaler-downscale-stabilization`) and keeps the **highest** recommendation in that rolling window. For scale-up, the default window is `0s` ([Default behavior](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#default-behavior)).
6. **Apply rate limits and clamp to bounds:** HPA caps how fast replicas can grow or shrink, clamps the result to `[minReplicas, maxReplicas]`, and writes the new count to the target's `scale` subresource. Notice one practical difference: when `spec.behavior` is **omitted** (as after `kubectl autoscale`), each scale-up step is capped at a total of `max(2 * currentReplicas, 4)` (so `2` replicas can jump to `4`), whereas when `spec.behavior` is **present**, API defaulting fills in the 15-second policies (`+4` Pods or `+100%`, so `2` replicas can jump to `6`) ([behavior defaults source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/autoscaling/v2/defaults.go)).

```mermaid
flowchart TD
    Read["1. Fetch metrics and filter ready Pods"] --> Ratio["2. Compute ratio and check tolerance (default 10% or per-HPA)"]
    Ratio -->|"Outside tolerance: e.g. ceil(3 * 90/50) = 6"| Multi["3. Take max across metrics (block scale-down if any metric fails)"]
    Multi --> Stab["4. Apply stabilization window (scaleUp 0s, scaleDown 300s rolling max)"]
    Stab --> Rate["5. Apply rate limits and clamp to minReplicas..maxReplicas"]
    Rate --> Scale["6. Update target /scale subresource"]
    Scale -.->|"Wait sync period (default 15s)"| Read
```

### Scaling to Zero vs. Manual Deactivation

On Kubernetes {{exam-version cka}}, [scaling to and from zero](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#scaling-to-and-from-zero) (`HPAScaleToZero`) is Beta and enabled by default. You can set `minReplicas: 0` **only** when the HPA uses at least one `Object` or `External` metric; the API server rejects `minReplicas: 0` for pure CPU or memory `Resource` metrics because resource usage cannot be measured with zero running Pods. While holding a workload at zero, HPA sets `ScaledToZero=True` so it wakes the workload automatically when external demand returns.

That differs from [implicit maintenance-mode deactivation](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#implicit-maintenance-mode-deactivation). If `minReplicas > 0` and an operator manually scales the Deployment to `0`, HPA pauses scaling and sets `ScalingActive=False` (`ScalingDisabled`) until an operator sets the target's replicas back above zero.

**Pause and predict:** an HPA has `minReplicas: 2`, `maxReplicas: 10`, and a `50%` CPU target. After traffic drops, 4 ready Pods average `25%` CPU. What raw count does the formula produce, and why can the Deployment stay at 4 replicas for several minutes?

<details>
<summary>Check your prediction</summary>

The formula gives `ceil(4 * 25 / 50) = 2`, well outside the `10%` tolerance band and inside `[2, 10]`. However, the default 300-second scale-down stabilization window keeps the highest recommendation recorded in the last 5 minutes, so the Deployment stays at 4 until earlier high recommendations age out of that rolling window. (Because the window is a rolling maximum—not a countdown tied to a load tool—replicas can also shrink while traffic is still running if utilization stays low long enough.)

</details>

## Part 3: Creating, Inspecting, and Testing an HPA

### The Resource Metrics Pipeline

The [resource metrics pipeline](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/) reads CPU and memory usage from Linux cgroups via `cAdvisor` inside each `kubelet` (`/metrics/resource`), aggregates them in [Metrics Server](https://github.com/kubernetes-sigs/metrics-server/blob/v0.8.1/README.md), and exposes them through the API aggregation layer under `metrics.k8s.io`.

Keep one Kubernetes {{exam-version cka}} detail in mind: `metrics.k8s.io/v1` graduated to stable in 1.37 and `kubectl top` can query `v1` (falling back to `v1beta1`), whereas the **HPA controller still queries namespaced `PodMetrics` on `metrics.k8s.io/v1beta1`** ([HPA metrics APIs](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#support-for-metrics-apis), [HPA resource client source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/metrics/client.go)). <!-- exam-version-literal: historical 1.37 --> When troubleshooting HPA, check the namespaced `v1beta1` endpoint HPA actually reads (`kubectl get --raw /apis/metrics.k8s.io/v1beta1/namespaces/NAMESPACE/pods`) alongside `kubectl top pods -l app=APP_NAME`. On a shared cluster, ask the cluster administrator to check Metrics Server and kubelet certificates rather than changing cluster-wide metrics flags.

### Imperative Creation vs. Declarative `autoscaling/v2` YAML

Under exam time limits, [`kubectl autoscale`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_autoscale/) creates an `autoscaling/v2` HPA directly (falling back to `autoscaling/v1` only for CPU utilization targets without a memory target) ([kubectl autoscale source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/autoscale/autoscale.go)). On Kubernetes {{exam-version cka}}, use `--cpu` and `--memory` rather than the deprecated `--cpu-percent`:

- Percentages like `--cpu=80%` or `--memory=70%` create `Utilization` targets.
- Quantities like `--cpu=500m` or `--memory=200Mi` create `AverageValue` targets.

To preview the YAML without creating an object, run:

```bash
kubectl autoscale deployment MY_APP --min=2 --max=10 --cpu=80% --dry-run=client -o yaml
```

Note that `kubectl autoscale` still queries the API server (or a manifest passed with `-f`) to confirm `MY_APP` exposes a `scale` subresource before printing the preview.

Declarative `autoscaling/v2` YAML unlocks `ContainerResource`, `Pods`, `Object`, and `External` metrics, plus the `behavior` block ([HPA v2 API reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/autoscaling/horizontal-pod-autoscaler-v2/)). Inside `behavior.scaleUp` and `behavior.scaleDown`, you can set `tolerance`, `stabilizationWindowSeconds`, `selectPolicy` (`Max`, `Min`, or `Disabled`), and `policies` of type `Pods` or `Percent` over `periodSeconds` (up to `1800s`); when `spec.behavior` is present, omitted scale-up policies default to `4` Pods or `100%` every `15s` (`selectPolicy: Max`), and omitted scale-down policies default to `100%` every `15s` ([Default behavior](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#default-behavior)):

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: MY_APP-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: MY_APP
  minReplicas: 2
  maxReplicas: 10
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 80
  - type: Resource
    resource:
      name: memory
      target:
        type: Utilization
        averageUtilization: 85
  - type: Pods
    pods:
      metric:
        name: packets-per-second
      target:
        type: AverageValue
        averageValue: 1k
  behavior:
    scaleUp:
      tolerance: 0.05
    scaleDown:
      stabilizationWindowSeconds: 120
```

Keep only **one** HPA per Pod selector. If two HPAs select the same workload's Pods, the controller sets `ScalingActive=False` (`AmbiguousSelector`) on both and stops metric-based scaling ([HPA controller source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/horizontal.go)).

### Migrating a Deployment Manifest to HPA

Once an HPA manages a Deployment, remove `spec.replicas` from the Deployment manifest in version control ([Migrating Deployments to HPA](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#migrating-deployments-and-statefulsets-to-horizontal-autoscaling)). Otherwise every `kubectl apply -f` resets the live replica count and fights the HPA. With Client-Side Apply, remove `spec.replicas` from `last-applied-configuration` first (`kubectl apply edit-last-applied deployment/MY_APP`) so removing the field from your file does not briefly drop the Deployment to `1` replica (or transfer field ownership under Server-Side Apply).

### Reading `kubectl get hpa`, `describe hpa`, and Load Tests

On Kubernetes {{exam-version cka}}, `kubectl get hpa` prints seven columns: `NAME`, `REFERENCE`, `TARGETS`, `MINPODS`, `MAXPODS`, `REPLICAS`, and `AGE` ([table printer source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go)). Resource targets carry a prefix such as `cpu: 0%/80%` or `cpu: <unknown>/80%`:

- Right after creation, `TARGETS` can show `cpu: <unknown>/80%` and `REPLICAS` `0` until the first sync finishes.
- A numeric percentage such as `cpu: 0%/80%` shows what HPA calculated at its **last successful reading**—it does not by itself prove the pipeline is healthy right now if the controller later stopped reconciling. Confirm current `Conditions` (`AbleToScale`, `ScalingActive`, `ScalingLimited`, `ScaledToZero`) and `Events` in `kubectl describe hpa` ([HPA controller source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/horizontal.go#L808-L818)).
- `kubectl describe hpa` prints a `Behavior:` section only when `spec.behavior` is explicitly set, and omits `tolerance`—read `behavior.scaleUp.tolerance` with `-o yaml` or JSONPath (Kubernetes stores `0.05` as `50m`) ([kubectl describe source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/describe/describe.go)).

A live load test exercises the full causal chain: a client Pod resolves the Service through CoreDNS and sends HTTP traffic to the Pods -> the Pods burn CPU -> `kubelet` exposes cgroup counters -> Metrics Server scrapes them -> HPA recalculates desired replicas and updates the Deployment's `/scale` subresource -> the Deployment controller updates its ReplicaSet -> the ReplicaSet controller creates Pods -> the scheduler binds them to Nodes ([ReplicaSet overview](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/#how-a-replicaset-works)).

If replicas stay flat during a load test, check three things before blaming HPA:

1. **Did traffic reach the Pods?** Probe DNS and HTTP explicitly instead of trusting a silent background loop.
2. **Did CPU cross the target plus tolerance?** A tiny static response may not push usage above `50%` of a generous CPU request—compare `kubectl top pods` before and during load.
3. **Is the workload already pinned at `MAXPODS`?** Consider this `kubectl get hpa` row while users report timeouts:

```text
NAME       REFERENCE        TARGETS         MINPODS   MAXPODS   REPLICAS   AGE
web-load   Deployment/web   cpu: 120%/50%   1         5         5          4m
```

Raising the target from `50%` to `80%` would make autoscaling *less* aggressive and cannot add capacity when `REPLICAS` already equals `MAXPODS=5`. Check whether `MAXPODS` is too low, whether any Pods are `Pending`, and whether a downstream database or API is causing the timeouts.

## Part 4: Vertical Scaling, In-Place Resize, and Node Autoscaling

### Requests vs. Limits

Keep the kernel difference between **requests** and **limits** clear before sizing Pods ([Resource Management](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#requests-and-limits)):

- **CPU request:** reserves scheduling capacity, sets cgroup CPU weight under contention, and serves as the HPA utilization denominator. Lowering a CPU request makes the *same* CPU usage appear as a *higher* utilization percentage.
- **CPU limit:** enforced by the kernel with **CPU throttling**. Raising requests without raising limits does not fix throttling.
- **Memory request:** reserves scheduling capacity; exceeding it raises Pod **eviction** risk when a Node runs low on memory.
- **Memory limit:** enforced reactively by the kernel with **out-of-memory (OOM) kills**.

### Vertical Pod Autoscaler (VPA)

[Vertical Pod Autoscaler](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/vertical-pod-autoscale/) (`autoscaling.k8s.io/v1` CRD, installed separately) uses three components: the **Recommender** (reads historical usage and OOM events to write `target`, `lowerBound`, and `upperBound` to `.status.recommendation`), the **Updater** (evicts or resizes Pods in place according to `updatePolicy.updateMode`, respecting [PodDisruptionBudgets](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/disruptions/#pod-disruption-budgets)), and the **Admission Controller** (a mutating webhook that injects recommended resources into newly created Pods).

| Update Mode | Behavior ([VPA update modes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/vertical-pod-autoscale/#update-modes)) |
|-------------|------------------------------------------------------------------------------------------------------------------------------------------|
| `Off` | Writes recommendations to `.status.recommendation` without changing Pods. Start here to audit before automating. |
| `Initial` | Applies recommendations only when Pods are created; running Pods are untouched. |
| `Recreate` | Evicts the Pod so its workload controller creates a replacement with the new resources. A standalone Pod has no controller to replace it. |
| `InPlaceOrRecreate` | Tries in-place Pod resize first and falls back to eviction/recreation if in-place resizing is not possible. |
| `InPlace` (Alpha in VPA 1.7.0) | Resizes Pods in place and retries deferred updates without ever falling back to eviction (requires the VPA `InPlace` feature gate). |

The legacy `Auto` mode is deprecated since VPA 1.4.0 (alias for `Recreate`). You can bound VPA with `spec.resourcePolicy.containerPolicies` (`minAllowed`, `maxAllowed`, `controlledResources`, and `controlledValues: RequestsAndLimits` or `RequestsOnly`). Illustrative VPA manifest (VPA is an external CRD not installed in the hands-on cluster):

```yaml
apiVersion: autoscaling.k8s.io/v1
kind: VerticalPodAutoscaler
metadata:
  name: MY_APP-vpa
spec:
  targetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: MY_APP
  updatePolicy:
    updateMode: "Off"
  resourcePolicy:
    containerPolicies:
    - containerName: "*"
      minAllowed: { cpu: 100m, memory: 128Mi }
      maxAllowed: { cpu: 2, memory: 2Gi }
      controlledValues: RequestsAndLimits
```

### In-Place Pod Resize

[In-place Pod resize](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/) (`InPlacePodVerticalScaling`) is **stable since Kubernetes 1.35** (locked enabled on Kubernetes {{exam-version cka}}). <!-- exam-version-literal: historical 1.35 --> You can adjust CPU and memory requests and limits on a running Pod through its `/resize` subresource:

```bash
kubectl patch pod MY_POD --subresource=resize --patch \
  '{"spec":{"containers":[{"name":"APP_CONTAINER","resources":{"requests":{"cpu":"150m"},"limits":{"cpu":"150m"}}}]}}'
```

Four rules matter in practice ([In-place resize limitations](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/#limitations)):

- **Desired vs. actual:** `spec.containers[*].resources` holds desired resources; `status.containerStatuses[*].resources` holds what kubelet has actually actuated.
- **Restart control:** each container's `resizePolicy` defaults to `restartPolicy: NotRequired`; set `RestartContainer` for resources (commonly memory) whose runtime cannot adapt live.
- **Status conditions:** kubelet reports `PodResizeInProgress` while applying, or `PodResizePending` with `Deferred` (temporarily short on free Node capacity; kubelet retries) or `Infeasible` (impossible on the Node). Requests exceeding a Node's total allocatable capacity are rejected at admission.
- **QoS immutability:** a Pod's original Quality of Service class (`Guaranteed`, `Burstable`, or `BestEffort`) cannot change during a resize—a `Guaranteed` Pod must keep `requests == limits` for both CPU and memory.

### Combining HPA and VPA Safely

Never let HPA and VPA act on the same CPU or memory signal. When VPA raises CPU requests, HPA's utilization denominator grows, making utilization look lower; HPA scales down, remaining Pods absorb more load, and the two loops oscillate. Keep VPA in `Off` mode for manual review, or let HPA scale on an independent traffic metric (requests per second or queue depth) while VPA manages CPU and memory.

### Node Autoscaling: Provisioning and Consolidation

[Node autoscaling](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/node-autoscaling/) reacts to **Pod resource requests and scheduling constraints** (affinity, taints, volumes)—not live CPU usage:

- **Provisioning:** adds Nodes when Pods stay `Pending` because existing Nodes cannot fit their requests or constraints.
- **Consolidation:** drains and removes underutilized Nodes when their Pods can move elsewhere (a Node running only DaemonSet and static Pods counts as empty).

Kubernetes SIG Autoscaling sponsors two implementations ([Autoscaler implementations](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/node-autoscaling/#autoscaler-implementations)): **Cluster Autoscaler** (scales pre-configured cloud Node groups) and **Karpenter** (provisions right-sized Nodes directly from `NodePool` constraints and manages Node lifecycle). Do not run VPA on DaemonSet Pods in clusters with Node autoscaling, because Node autoscalers must predict DaemonSet overhead on new Nodes ([Combining VPA and Node autoscaling](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/node-autoscaling/#vertical-workload-autoscaling)).

| Scenario | Recommended Loop | Why |
|----------|------------------|-----|
| Stateless web API under traffic bursts | HPA | Identical Pods behind a Service add horizontal capacity. |
| Single-writer database or non-clustered cache | VPA (start `Off`) | Extra independent Pods break state; right-sizing one Pod fits the workload. |
| Unknown Pod sizing before rollout | VPA (`Off` mode) | Produces `target`, `lowerBound`, and `upperBound` without disrupting Pods. |
| Running Pod needs more CPU with zero restart | In-place Pod resize (`NotRequired`), or opt-in VPA `InPlace` (Alpha) | Mutates `/resize` without recreating the Pod when capacity fits. |
| Pods stay `Pending` (`FailedScheduling`) after HPA scales up | Node autoscaling (Cluster Autoscaler or Karpenter) | Provisions Nodes when existing Nodes lack allocatable requests. |
| Both traffic spikes and shifting per-Pod memory | HPA on custom traffic metric + VPA on CPU/memory | Separates scaling signals so the two loops do not fight. |

## Part 5: Debugging, Anti-Patterns, and Rollout Planning

### Debugging Autoscaling Failures in Order

Autoscaling breaks at one link in the chain. Trace it in order:

1. **Read HPA `Conditions` before `Events`** (`kubectl describe hpa MY_HPA`): `AbleToScale` shows whether the controller can read and update the target, `ScalingActive` shows whether metrics are valid, and `ScalingLimited` shows whether a bound or policy capped the count.
2. **Trace `cpu: <unknown>/80%`:** query the namespaced `v1beta1` PodMetrics endpoint HPA reads (`kubectl get --raw /apis/metrics.k8s.io/v1beta1/namespaces/NAMESPACE/pods`), compare with `kubectl top pods -l app=APP_NAME`, verify Pod or container CPU requests exist, confirm Pods passed startup readiness, and check for a second HPA causing `AmbiguousSelector`.
3. **Trace scale-up without new Ready Pods:** check the Deployment's desired replicas. If Pods exist and stay `Pending`, run `kubectl describe pod` first—`FailedScheduling` points to Node capacity or scheduling constraints, whereas an already-scheduled `Pending` Pod points to image pull or container setup errors ([Pod phase](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase)). If **no new Pod appears at all**, describe the ReplicaSet for `FailedCreate` events (typically a [ResourceQuota](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/)). A [PodDisruptionBudget](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/disruptions/#pod-disruption-budgets) limits voluntary evictions and never blocks HPA scale-up.
4. **Trace a workload stuck at `maxReplicas`:** check live metrics, conditions, and events—an unreadable metric blocks scale-down when multiple metrics exist, and `AbleToScale=False` (`FailedUpdateScale`) leaves the previous count unchanged.
5. **Trace flapping:** look for noisy signals, tight targets, short scale-down stabilization windows, Pods reporting Ready before warmup finishes, or HPA and VPA both acting on CPU.
6. **Account for custom-metric and Node-provisioning lag:** a Prometheus chart does not prove `custom.metrics.k8s.io` serves that metric to HPA—check the adapter `APIService`, metric name, selector, and RBAC. When HPA scales past current Node capacity, HPA raises desired replicas -> Deployment updates ReplicaSet -> ReplicaSet creates Pods -> Pods wait `Pending` while the Node autoscaler provisions a VM -> kubelet joins -> scheduler binds Pods. Pre-scaling `minReplicas` removes that chain from predictable traffic events.

### Common Anti-Patterns

| Anti-Pattern | Why It Fails | Better Alternative |
|--------------|--------------|--------------------|
| Checking only `kubectl top` on Kubernetes {{exam-version cka}} | `kubectl top` can use `metrics.k8s.io/v1` while HPA reads `metrics.k8s.io/v1beta1` PodMetrics | Also query `/apis/metrics.k8s.io/v1beta1/namespaces/NAMESPACE/pods`. |
| Using deprecated `--cpu-percent` | Legacy flag predates `--cpu` and `--memory` | Use `--cpu=80%` (utilization) or `--cpu=500m` (average value). |
| CPU `Utilization` target without requests | Missing denominator leaves `cpu: <unknown>/80%` | Set Pod-level or per-container CPU requests, or use `AverageValue`. |
| Two HPAs selecting the same Pods | Sets `ScalingActive=False` (`AmbiguousSelector`) on both | Keep one `autoscaling/v2` HPA per workload selector with multiple metrics inside it. |
| Leaving `spec.replicas` in Git alongside HPA | `kubectl apply` resets replicas and fights HPA | Remove `spec.replicas` via `kubectl apply edit-last-applied` or Server-Side Apply ownership transfer. |
| HPA on CPU utilization + VPA updating CPU | VPA shifts HPA's denominator and causes oscillation | Keep VPA in `Off` mode or scale HPA on a custom workload metric. |
| Ignoring rollout surge in downstream budgets | At 8 desired replicas, default `25%` `maxSurge` permits 10 Pods during a rollout plus terminating Pods ([Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#max-surge)) | Budget downstream connections for `maxReplicas + surge + terminating Pods`. |
| Blaming PodDisruptionBudgets for stalled scale-up | PDBs only restrict voluntary evictions, never Pod creation | Check ReplicaSet `FailedCreate` events (ResourceQuota) and Pod scheduling/image events. |

### Decision Framework and Rollout Checklist

```text
Start with the symptom
        |
        v
Does adding identical Pods relieve the bottleneck?
        |
    +---+---+
    |       |
   Yes      No
    |       |
    v       v
Use HPA   Is each Pod undersized or mis-requested?
    |       |
    |   +---+---+
    |   |       |
    |  Yes      No
    |   |       |
    |   v       v
    |  Use VPA  Fix app, database, or architecture bottleneck
    |  (start Off)
    v
Can the scheduler place new Pods?
        |
    +---+---+
    |       |
   Yes      No
    |       |
    v       v
Tune HPA  Check Node autoscaling, ResourceQuota, and scheduling rules
```

Plan every production autoscaling rollout with four items before applying the manifest:

1. **Hypothesis and observable success criteria:** name the saturation metric that should climb under load, the expected replica change, and user-facing proof (latency, error rate, zero `Pending` Pods, stable downstream connections) that scaling helped.
2. **Blast-radius bounds:** set `minReplicas` for warm baseline availability and `maxReplicas` from load tests, Node pool limits, and downstream capacity (including `maxSurge` and terminating Pods).
3. **Readiness alignment:** align `startupProbe` and `readinessProbe` with warmup so new Pods neither take traffic nor skew CPU metrics before caches and pools are ready.
4. **Alerts and rollback:** alert on HPA pinned at `maxReplicas`, repeated metric fetch failures, or unschedulable Pods—not every normal rescale. Keep a tested rollback: delete the HPA and pin a safe replica count with `kubectl scale`, or patch `minReplicas` and `maxReplicas` to hold a floor while investigating.

## Quiz

<details>
<summary>Question 1: Your HPA shows <code>TARGETS: cpu: &lt;unknown&gt;/80%</code> for a Deployment under load. What sequence do you follow before changing the target percentage?</summary>

First query the namespaced `v1beta1` PodMetrics endpoint HPA reads (`kubectl get --raw /apis/metrics.k8s.io/v1beta1/namespaces/NAMESPACE/pods`) and compare with `kubectl top pods -l app=APP_NAME` (escalate metrics provider or kubelet-certificate errors on a shared cluster). Next check the Deployment's Pod template for Pod-level or per-container CPU requests, because utilization needs a denominator. Then inspect `kubectl describe hpa MY_HPA` for `Conditions` and `Events` (`AmbiguousSelector`, metric fetch errors, or Pods still inside startup readiness). Changing the target percentage never fixes missing metrics.

</details>

<details>
<summary>Question 2: A Deployment has 4 ready Pods averaging 90% CPU with a 50% target, <code>minReplicas: 2</code>, and <code>maxReplicas: 10</code>. What desired replica count does HPA calculate, and in what order are tolerance, stabilization, and rate limits applied?</summary>

The ratio `90 / 50 = 1.8` is outside the `10%` tolerance band, so the formula computes `ceil(4 * 1.8) = 8` replicas (within `[2, 10]`). In Kubernetes {{exam-version cka}}, HPA checks tolerance during metric evaluation first, then applies the stabilization window (`0s` default for scale-up), then applies rate limits (from `4` replicas, both the omitted-`behavior` cap and defaulted `behavior` policies allow reaching `8` in one step), and clamps to `[minReplicas, maxReplicas]`. Ready Pods can still lag due to the `15s` sync interval, scrape lag, and Pod startup.

</details>

<details>
<summary>Question 3: Your team wants autoscaling for a single-instance cache that cannot safely run independent replicas. Why is HPA the wrong first tool, and what would you try first?</summary>

HPA adds independent Pod replicas, which does not automatically create a coherent distributed cache and can split or corrupt state. Start with [Vertical Pod Autoscaler](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/vertical-pod-autoscale/) in `Off` mode so the Recommender observes usage across quiet and peak windows and reports `target`, `lowerBound`, and `upperBound` without disrupting the Pod. From there, choose manual right-sizing, in-place Pod resize, or VPA `InPlaceOrRecreate`.

</details>

<details>
<summary>Question 4: An API HPA scales to <code>maxReplicas</code> during a launch, users report timeouts, and several new Pods stay <code>Pending</code>. What do you check next?</summary>

Run `kubectl describe pod` on the `Pending` Pods first to read their events, because `Pending` covers both unscheduled Pods and already-scheduled Pods still pulling images or setting up containers ([Pod phase](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase)). If you see `FailedScheduling`, investigate Node allocatable capacity, scheduling constraints, and Node autoscaling limits (Cluster Autoscaler or Karpenter `NodePool`). If the Pods are already scheduled, fix the image pull or container setup error. Also check ReplicaSet events for `FailedCreate` (`ResourceQuota`) and verify whether a downstream database or API is saturated before raising `maxReplicas`.

</details>

<details>
<summary>Question 5: A colleague enables VPA <code>Recreate</code> mode on CPU while an existing HPA also targets CPU utilization, and replicas begin swinging up and down. Explain the feedback loop and how to fix it.</summary>

HPA computes CPU utilization as `usage / request`. When VPA raises CPU requests (evicting Pods so the workload controller creates replacements injected with larger requests), the same CPU usage becomes a smaller percentage and HPA scales down. Fewer Pods then absorb more load per Pod, driving utilization back up so HPA scales out again. Break the loop by switching VPA to `Off` mode or scaling HPA on an independent custom metric such as requests per second or queue depth.

</details>

<details>
<summary>Question 6: During a load test, <code>kubectl get hpa</code> shows <code>cpu: 5%/50%</code>, yet replicas never increase. What do you verify?</summary>

First run `kubectl describe hpa` to confirm `ScalingActive=True` and `AbleToScale=True`—a numeric percentage in `get hpa` reflects stored status from the last successful reading and does not by itself prove the controller is still reconciling cleanly. If conditions are healthy and `kubectl top pods` also shows low CPU, the load test is not pushing CPU past `50%` plus tolerance: verify the load generator actually reaches the Service over DNS and HTTP, and check whether the CPU request is high relative to lightweight static responses.

</details>

<details>
<summary>Question 7: A queue worker Deployment has 10% CPU usage while its message backlog grows rapidly. Should you scale on CPU, memory, or an external/custom metric, and why?</summary>

Scale on an `External` or custom metric such as queue depth or messages per worker, because I/O-bound workers leave CPU low while backlog grows. On Kubernetes {{exam-version cka}}, using an `External` or `Object` metric also lets you set `minReplicas: 0` (`HPAScaleToZero`) when the queue empties ([Scaling to and from zero](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#scaling-to-and-from-zero)).

</details>

## Hands-On Exercise

This exercise runs in a disposable single-node [kind](https://kind.sigs.k8s.io/) cluster on Kubernetes 1.37 (`kindest/node:v1.37.0` pinned by digest). <!-- exam-version-literal: example 1.37 --> You will verify Metrics Server, preview and create a CPU HPA, test a multi-metric `autoscaling/v2` HPA with per-HPA tolerance, observe real load-driven scaling and stabilization, resize a `Guaranteed` Pod in place with zero restarts, and finish with a rollout-and-rollback challenge.

### Setup

You need Docker, [kind v0.33.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), and `kubectl` (1.36–1.38). <!-- exam-version-literal: example 1.36 1.38 --> Run the commands below in one terminal. In another terminal, run the `export` line first.

```bash
kind get clusters            # kubedojo-cka29 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-cka29.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-cka29 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

Next, create namespace `hpa-lab` and install [Metrics Server v0.8.1](https://github.com/kubernetes-sigs/metrics-server/releases/tag/v0.8.1). **Warning:** `--kubelet-insecure-tls` disables kubelet certificate verification and is strictly for this disposable kind cluster—never add it to a shared or production cluster.

```bash
kubectl create namespace hpa-lab
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/download/v0.8.1/components.yaml
kubectl -n kube-system patch deployment metrics-server --type=json -p='[{"op":"add","path":"/spec/template/spec/containers/0/args/-","value":"--kubelet-insecure-tls"}]'
kubectl -n kube-system rollout status deployment/metrics-server --timeout=2m
```

Wait about 30 seconds after rollout so Metrics Server collects its first node sample before starting Task 1.

### Task 1: Verify Metrics Server and Preview an HPA Manifest

**Goal:** In namespace `hpa-lab`, create Deployment `web` (`nginx:alpine`, 2 replicas, requests `cpu=100m,memory=128Mi`, limits `cpu=200m,memory=256Mi`), wait for it to roll out, and print a dry-run `autoscaling/v2` HPA preview (`min=2`, `max=10`, `--cpu=80%`) without creating a live HPA yet.

<details>
<summary>Hint</summary>

Create `deployment/web` and set its resources *before* running `kubectl -n hpa-lab autoscale deployment web ... --dry-run=client -o yaml`, because `kubectl autoscale` checks the target's `scale` subresource even with `--dry-run=client`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n hpa-lab create deployment web --image=nginx:alpine --replicas=2
kubectl -n hpa-lab set resources deployment web --requests=cpu=100m,memory=128Mi --limits=cpu=200m,memory=256Mi
kubectl -n hpa-lab rollout status deployment/web --timeout=2m
kubectl -n hpa-lab autoscale deployment web --min=2 --max=10 --cpu=80% --dry-run=client -o yaml
```

</details>

**Check:**

```bash
kubectl top nodes
kubectl -n hpa-lab get deployment web -o wide
kubectl -n hpa-lab get hpa
```

You should see node CPU/memory usage from `kubectl top nodes`, `web` at `2/2` READY running `nginx:alpine`, and `No resources found in hpa-lab namespace.` (and your preview output above should show `apiVersion: autoscaling/v2`, `scaleTargetRef.apiVersion: apps/v1`, `minReplicas: 2`, `maxReplicas: 10`, and `averageUtilization: 80`). If `kubectl top nodes` reports `Metrics API not available`, wait 30 seconds and retry; if `get hpa` lists `web`, you omitted `--dry-run=client`.

### Task 2: Create a Live CPU HPA and Verify `v1beta1` PodMetrics

**Goal:** Attach a live CPU HPA named `web` to `Deployment/web` (`min=2`, `max=10`, `--cpu=80%`), wait for `ScalingActive`, and verify both `kubectl top pods` and the namespaced `metrics.k8s.io/v1beta1` PodMetrics endpoint that HPA queries.

<details>
<summary>Hint</summary>

Run `kubectl -n hpa-lab autoscale deployment web --min=2 --max=10 --cpu=80%`, wait with `kubectl -n hpa-lab wait --for=condition=ScalingActive hpa/web --timeout=2m`, and inspect `/apis/metrics.k8s.io/v1beta1/namespaces/hpa-lab/pods`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n hpa-lab autoscale deployment web --min=2 --max=10 --cpu=80%
kubectl -n hpa-lab wait --for=condition=ScalingActive hpa/web --timeout=2m
```

</details>

**Check:**

```bash
kubectl -n hpa-lab get hpa web
kubectl -n hpa-lab top pods -l app=web
kubectl get --raw /apis/metrics.k8s.io/v1beta1/namespaces/hpa-lab/pods | grep -o '"web-[^"]*"'
```

You should see `TARGETS` with a low numeric CPU percentage such as `cpu: 0%/80%`, `MINPODS` `2`, `MAXPODS` `10`, two `web-*` rows from `top pods`, and matching `web-*` pod names from the `v1beta1` PodMetrics JSON. If `TARGETS` stays `cpu: <unknown>/80%`, inspect `kubectl -n hpa-lab describe hpa web` for missing CPU requests or metrics errors.

### Task 3: Replace With a Multi-Metric `autoscaling/v2` HPA and Per-HPA Tolerance

**Goal:** Delete `hpa/web` first so two HPAs never select the same Pods. Apply a declarative `autoscaling/v2` HPA named `web-hpa` targeting `Deployment/web` (`minReplicas: 2`, `maxReplicas: 10`) with CPU `80%`, memory `85%`, and a custom `Pods` metric `packets-per-second` (`1k`), plus `behavior.scaleUp.tolerance: 0.05` and `behavior.scaleDown.stabilizationWindowSeconds: 120`.

Before opening the solution, predict what `kubectl describe hpa web-hpa` will report for `packets-per-second` when no custom metrics adapter is installed.

<details>
<summary>Hint</summary>

Deleting `hpa/web` avoids `AmbiguousSelector`. Without a custom metrics adapter, HPA still computes numeric CPU and memory readings while logging a `FailedGetPodsMetric` warning for `packets-per-second`. Because `kubectl describe hpa` omits `tolerance`, inspect it via JSONPath (Kubernetes stores `0.05` as `50m`).

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n hpa-lab delete hpa web
kubectl -n hpa-lab apply -f - <<'YAML'
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: web-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: web
  minReplicas: 2
  maxReplicas: 10
  metrics:
  - type: Resource
    resource:
      name: cpu
      target: { type: Utilization, averageUtilization: 80 }
  - type: Resource
    resource:
      name: memory
      target: { type: Utilization, averageUtilization: 85 }
  - type: Pods
    pods:
      metric: { name: packets-per-second }
      target: { type: AverageValue, averageValue: 1k }
  behavior:
    scaleUp: { tolerance: 0.05 }
    scaleDown: { stabilizationWindowSeconds: 120 }
YAML
```

</details>

**Check** (wait about 15–30 seconds for the first sync):

```bash
kubectl -n hpa-lab get hpa
kubectl -n hpa-lab describe hpa web-hpa
kubectl -n hpa-lab get hpa web-hpa -o jsonpath='tolerance={.spec.behavior.scaleUp.tolerance} stabilization={.spec.behavior.scaleDown.stabilizationWindowSeconds}{"\n"}'
```

You should see only `web-hpa` in `get hpa`, numeric CPU and memory readings plus a `FailedGetPodsMetric` warning for `packets-per-second` in `describe hpa`, and `tolerance=50m stabilization=120`. Seeing two HPAs or `AmbiguousSelector` means `hpa/web` was not deleted first.

### Task 4: Load Test `web` and Observe Scale-Up and Stabilization

**Goal:** Delete `hpa/web-hpa`, scale `Deployment/web` to `1` replica, expose port `80` as Service `web`, attach a fresh HPA `web-load` (`min=1`, `max=5`, `--cpu=50%`), and drive HTTP traffic with a `busybox:1.36.1` `load-generator` Pod until HPA scales above `1` replica. Then stop `load-generator` unconditionally and observe `ScaleDownStabilized` holding the higher replica count after CPU drops below `50%`.

To watch replicas change live in a second terminal, run the `export` line first, then run `kubectl -n hpa-lab get hpa web-load -w` (press `Ctrl-C` when done).

<details>
<summary>Hint</summary>

Using a fresh HPA name (`web-load`) keeps earlier recommendations out of the stabilization window. If CPU stays below `50%` on a fast host, verify traffic reaches `http://web` with `kubectl -n hpa-lab exec load-generator -- wget -qO- -T 5 http://web`; if needed, run a second generator `load-generator-2` and delete both (`kubectl -n hpa-lab delete pod load-generator load-generator-2 --ignore-not-found`) when stopping load.

</details>

<details>
<summary>Solution (part 1: expose <code>web</code> and start load)</summary>

```bash
kubectl -n hpa-lab delete hpa web-hpa
kubectl -n hpa-lab scale deployment web --replicas=1
kubectl -n hpa-lab expose deployment web --port=80
kubectl -n hpa-lab wait --for='jsonpath={.status.replicas}=1' deployment/web --timeout=1m
kubectl -n hpa-lab autoscale deployment web --name=web-load --min=1 --max=5 --cpu=50%
kubectl -n hpa-lab run load-generator --image=busybox:1.36.1 --restart=Never -- \
  sh -c 'while true; do wget -qO /dev/null -T 5 http://web; done'
kubectl -n hpa-lab wait --for=condition=Ready pod/load-generator --timeout=2m
```

</details>

**Check (during load, wait 45–90 seconds for metrics scrape and scale-up):**

```bash
kubectl -n hpa-lab get hpa web-load
kubectl -n hpa-lab get events --field-selector involvedObject.name=web-load,reason=SuccessfulRescale
```

You should see `REPLICAS` above `1` (between `2` and `5`) and a `SuccessfulRescale` event citing CPU utilization above target. If `REPLICAS` stays at `1` with low CPU (`0%`–`10%`), test `kubectl -n hpa-lab exec load-generator -- wget -qO- -T 5 http://web` to confirm traffic is reaching nginx.

<details>
<summary>Solution (part 2: stop load)</summary>

Always stop the load generator cleanly before observing scale-down behavior, even if you had to troubleshoot scale-up first:

```bash
kubectl -n hpa-lab delete pod load-generator load-generator-2 --ignore-not-found
```

</details>

**Check (after stopping load, wait 30–60 seconds and compare with your readings during load):**

```bash
kubectl -n hpa-lab get hpa web-load
kubectl -n hpa-lab describe hpa web-load
```

You should see `TARGETS` below `50%`, `REPLICAS` still above `1`, and `AbleToScale` reason `ScaleDownStabilized` holding the higher replica count during the 300-second rolling window. If `TARGETS` remains above `50%` a minute later, check `kubectl -n hpa-lab get pods` for any running load pod.

Remove the `web` resources before moving to Task 5:

```bash
kubectl -n hpa-lab delete hpa/web-load svc/web deployment/web
```

### Task 5: Resize a Running Pod In Place Without Restart

**Goal:** Create a `Guaranteed` QoS Pod named `resize-demo` (`nginx:alpine`, `cpu: 100m` and `memory: 64Mi` for both requests and limits, `resizePolicy` `cpu: NotRequired` and `memory: RestartContainer`). Record its baseline UID and resources, then patch CPU requests and limits to `150m` via `--subresource=resize` and confirm the **same** Pod actuated `150m` with `0` restarts.

<details>
<summary>Hint</summary>

A `Guaranteed` Pod cannot change QoS class during a resize, so patch both `requests.cpu` and `limits.cpu` to `"150m"` together. Check `status.containerStatuses[0].resources` (actual) rather than only `spec` (desired).

</details>

<details>
<summary>Solution (part 1: create <code>resize-demo</code> and note its baseline UID)</summary>

```bash
kubectl -n hpa-lab apply -f - <<'YAML'
apiVersion: v1
kind: Pod
metadata:
  name: resize-demo
spec:
  containers:
  - name: web
    image: nginx:alpine
    resizePolicy:
    - resourceName: cpu
      restartPolicy: NotRequired
    - resourceName: memory
      restartPolicy: RestartContainer
    resources:
      requests: { cpu: 100m, memory: 64Mi }
      limits: { cpu: 100m, memory: 64Mi }
YAML
kubectl -n hpa-lab wait --for=condition=Ready pod/resize-demo --timeout=2m
kubectl -n hpa-lab get pod resize-demo -o jsonpath='uid={.metadata.uid} qos={.status.qosClass} cpu={.status.containerStatuses[0].resources.requests.cpu} restarts={.status.containerStatuses[0].restartCount}{"\n"}'
```

</details>

<details>
<summary>Solution (part 2: resize CPU in place to <code>150m</code>)</summary>

```bash
kubectl -n hpa-lab patch pod resize-demo --subresource=resize \
  --patch '{"spec":{"containers":[{"name":"web","resources":{"requests":{"cpu":"150m"},"limits":{"cpu":"150m"}}}]}}'
kubectl -n hpa-lab wait --for='jsonpath={.status.containerStatuses[0].resources.requests.cpu}=150m' pod/resize-demo --timeout=1m
```

</details>

**Check:**

```bash
kubectl -n hpa-lab get pod resize-demo -o jsonpath='uid={.metadata.uid} qos={.status.qosClass} cpu={.status.containerStatuses[0].resources.requests.cpu}/{.status.containerStatuses[0].resources.limits.cpu} restarts={.status.containerStatuses[0].restartCount}{"\n"}'
kubectl -n hpa-lab get pod resize-demo
```

You should see the **same** `uid` as before the patch, `qos=Guaranteed`, `cpu=150m/150m`, and `restarts=0` (`RESTARTS` `0` in `get pod`). If the patch fails with a QoS immutability error, you updated only `requests.cpu` without matching `limits.cpu`; if `uid` changed or `restarts` is non-zero, the container restarted instead of resizing in place.

### Task 6: Challenge — Design, Scale, and Roll Back `challenge-web`

**Goal:** Before running any commands, write down your four-part rollout plan from Part 5 for `challenge-web`: saturation metric, bounds (`min=2`, `max=8`), observable success criteria, and rollback steps. Then deploy `challenge-web` in `hpa-lab` (`nginx:alpine`, 2 replicas so any increase comes from load rather than `minReplicas`, requests `cpu=50m,memory=64Mi`, limits `cpu=100m,memory=128Mi`), expose port `80`, attach HPA `challenge-web` (`min=2`, `max=8`, `--cpu=50%`), drive traffic using the same `busybox:1.36.1` `wget` pattern from Task 4 until HPA scales above `2` replicas, and finally execute your rollback by stopping traffic, deleting the HPA, and pinning `challenge-web` to `2` replicas.

<details>
<summary>Hint</summary>

Start `challenge-web` with `--replicas=2` to match `minReplicas: 2`. Reuse the Task 4 load pattern targeting `http://challenge-web`. For the rollback step, delete the HPA *before* running `kubectl -n hpa-lab scale deployment challenge-web --replicas=2`, otherwise the HPA will override your manual replica count on its next sync.

</details>

<details>
<summary>Solution (part 1: deploy, autoscale, and drive load)</summary>

```bash
kubectl -n hpa-lab create deployment challenge-web --image=nginx:alpine --replicas=2
kubectl -n hpa-lab set resources deployment challenge-web --requests=cpu=50m,memory=64Mi --limits=cpu=100m,memory=128Mi
kubectl -n hpa-lab expose deployment challenge-web --port=80
kubectl -n hpa-lab rollout status deployment/challenge-web --timeout=2m
kubectl -n hpa-lab autoscale deployment challenge-web --min=2 --max=8 --cpu=50%
kubectl -n hpa-lab wait --for=condition=ScalingActive hpa/challenge-web --timeout=2m
kubectl -n hpa-lab run challenge-load --image=busybox:1.36.1 --restart=Never -- \
  sh -c 'while true; do wget -qO /dev/null -T 5 http://challenge-web; done'
kubectl -n hpa-lab wait --for=condition=Ready pod/challenge-load --timeout=2m
```

</details>

**Check (scale-up, wait 45–90 seconds):**

```bash
kubectl -n hpa-lab get hpa challenge-web
kubectl -n hpa-lab get events --field-selector involvedObject.name=challenge-web,reason=SuccessfulRescale
```

You should see `REPLICAS` above `2` (between `3` and `8`) and a `SuccessfulRescale` event citing CPU utilization above target. If `TARGETS` shows `<unknown>/50%`, check CPU requests and `v1beta1` PodMetrics; if `TARGETS` stays low, verify `challenge-load` can reach `http://challenge-web`.

<details>
<summary>Solution (part 2: stop load and execute rollback)</summary>

```bash
kubectl -n hpa-lab delete pod challenge-load challenge-load-2 --ignore-not-found
kubectl -n hpa-lab delete hpa challenge-web
kubectl -n hpa-lab scale deployment challenge-web --replicas=2
```

</details>

**Check (rollback):**

```bash
kubectl -n hpa-lab get hpa
kubectl -n hpa-lab get deployment challenge-web
```

You should see `No resources found in hpa-lab namespace.` and `challenge-web` back at `2/2` READY under manual control. If `challenge-web` keeps scaling back up, you scaled the Deployment before deleting the HPA.

### Cleanup

Delete the practice cluster (which removes `hpa-lab`, Metrics Server, and every exercise object) and its private kubeconfig file without touching your default `~/.kube/config`:

```bash
kind delete cluster --name kubedojo-cka29
rm -f "$HOME/kubedojo-cka29.yaml"
```

## Sources

- [Certified Kubernetes Administrator (CKA)](https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/)
- [Horizontal Pod Autoscaling](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/) and [HorizontalPodAutoscaler v2 API Reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/autoscaling/horizontal-pod-autoscaler-v2/)
- [kubectl autoscale Reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_autoscale/) and [kube-controller-manager Reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-controller-manager/)
- [Vertical Pod Autoscaling](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/vertical-pod-autoscale/) and [Resize CPU and Memory Resources assigned to Containers](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/)
- [Resource Management for Pods and Containers](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/), [Resource Metrics Pipeline](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/), and [Node Autoscaling](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/node-autoscaling/)
- [Metrics Server v0.8.1](https://github.com/kubernetes-sigs/metrics-server/releases/tag/v0.8.1), [Metrics Server README](https://github.com/kubernetes-sigs/metrics-server/blob/v0.8.1/README.md), and [kind v0.33.0 Release Notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)
- [HPA Controller](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/horizontal.go), [Replica Calculator](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/replica_calculator.go), [Behavior Defaults](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/autoscaling/v2/defaults.go), [HPA Resource Client](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/metrics/client.go), [kubectl autoscale](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/autoscale/autoscale.go), [kubectl describe](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/describe/describe.go), and [Table Printer](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go)
- [Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/), [ReplicaSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/), [Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/), [Pod Disruptions](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/disruptions/), and [Resource Quotas](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/)

## Next Module

Return to [Part 2 Overview](/k8s/cka/part2-workloads-scheduling/). Next you will use the same workload reasoning to choose the right scheduling and capacity tools during exam-style troubleshooting.
