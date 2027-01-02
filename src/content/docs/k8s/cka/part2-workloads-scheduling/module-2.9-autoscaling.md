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
> **Time to Complete**: 40-50 minutes for reading; allow 35-45 minutes more for the hands-on exercise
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

Hypothetical scenario: a team runs a checkout API with a fixed replica count of three because three Pods passed the last load test. On a quiet morning, those three Pods sit nearly idle and waste node capacity. During a sale, traffic jumps, CPU saturates, requests queue up, and users retry before anyone can edit the Deployment by hand.

Kubernetes answers that mismatch with autoscaling control loops. A **control loop** is a controller that periodically reads live cluster state, compares it with a declared goal, and updates an API object to move actual state toward the goal. The [HorizontalPodAutoscaler (HPA)](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/) reads workload metrics, computes a desired **replica** count (the number of Pod copies running for a workload), and writes that count to the workload's `scale` subresource (the API interface that exposes and updates a workload's replica count).

The [CKA exam](https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/) environment runs Kubernetes {{exam-version cka}}. **Lesson advice.** Speed with `kubectl autoscale` helps under exam time limits, but you also need to know why an HPA prints `cpu: <unknown>/80%`, why missing CPU requests break utilization math, why scale-down waits after load drops, and why adding Pods cannot fix a saturated database or a full node pool.

A thermostat is a useful starting analogy as long as you note its limits. A thermostat reads room temperature, compares it with a target, and turns heating on or off. HPA reads a metric, compares it with a target, and adjusts replicas between `minReplicas` and `maxReplicas`. Unlike a simple thermostat, HPA also handles missing samples, not-yet-ready Pods, tolerance bands, stabilization windows, and rate limits. HPA never checks whether nodes can fit the new Pods; the scheduler makes that decision separately ([HPA controller source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/horizontal.go)).

In this module you will trace how HPA calculates replicas on Kubernetes {{exam-version cka}}, compare HPA with Vertical Pod Autoscaler (VPA), in-place Pod resize, and node autoscaling, and run every step in a private practice cluster.

## Part 1: The Autoscaling Control Loops

Autoscaling becomes clear once you separate three different layers of capacity. First, how many Pod replicas should serve a workload? Second, how much CPU and memory should each individual Pod request? Third, does the cluster have enough Nodes to schedule every Pod?

A [HorizontalPodAutoscaler (HPA)](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/) changes the number of Pod replicas for a scalable workload such as a Deployment, ReplicaSet, or StatefulSet. It updates the target's `scale` subresource, so HPA cannot scale objects that do not expose one, such as a DaemonSet. Horizontal scaling fits stateless services where another identical Pod adds request capacity behind a Service.

A [VerticalPodAutoscaler (VPA)](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/vertical-pod-autoscale/) recommends or adjusts the CPU and memory requests (and optionally limits) of individual Pods. VPA is installed separately as a Custom Resource Definition (CRD) rather than built into the core Kubernetes API. Vertical scaling fits workloads that cannot easily add independent replicas, such as a single-writer database, a non-clustered cache, or a batch job whose Pods are undersized.

A [Node autoscaler](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/node-autoscaling/) adds or removes cluster Nodes by talking to both the Kubernetes API and the cloud or infrastructure provider. It watches for Pods that cannot schedule because existing Nodes lack capacity or matching labels, and it consolidates underutilized Nodes when their Pods can move elsewhere. HPA can raise a Deployment's desired replica count, while node autoscaling decides whether the cluster can provision room to run those Pods.

Think of the three loops as nested boxes. Node autoscaling adjusts the cluster shelf space. HPA adjusts how many Pod boxes serve the workload. VPA adjusts the size of each Pod box.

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

**Lesson advice.** Before you attach any autoscaler, name the **saturation signal** (the metric that rises when the service is running out of capacity). CPU utilization is convenient when a resource metrics provider is installed, but CPU does not reflect every bottleneck. Queue depth, request rate, or active connections often track demand earlier; those require a custom or external metrics adapter that serves `custom.metrics.k8s.io` or `external.metrics.k8s.io` ([HPA metrics APIs](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#support-for-metrics-apis)).

**Pause and predict:** an API is slow because every request waits on a full database connection pool, while Pod CPU stays at 15%. What do you expect a CPU-only HPA to do? Formulate your prediction before opening the explanation.

<details>
<summary>Check your prediction</summary>

A CPU-only HPA will not scale out while CPU stays below target, and even if another trigger added Pods, more Pods would open more connections and worsen database contention. **Lesson advice.** Diagnose the database connection limit or slow queries first instead of adding replicas against a saturated backend.

</details>

## Part 2: Horizontal Pod Autoscaler Mechanics

The HPA controller runs inside `kube-controller-manager` as an intermittent control loop ([HPA overview](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#how-does-a-horizontalpodautoscaler-work)). The `--horizontal-pod-autoscaler-sync-period` flag controls how often it runs and defaults to `15s` ([kube-controller-manager reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-controller-manager/)). On each sync, the controller reads `scaleTargetRef`, finds matching Pods through the target's `.spec.selector`, fetches metrics, computes a desired replica count, and updates the target's `scale` subresource if needed.

### How Utilization Math Uses Resource Requests

**Utilization** is observed resource usage divided by the requested resource amount, expressed as a percentage. A Pod using `100m` CPU against a `200m` request is at `50%` utilization. The same `100m` usage against a `50m` request is at `200%` utilization. Without a request, the denominator is missing, so the controller cannot compute utilization and takes no scaling action for that metric ([HPA concept](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#how-does-a-horizontalpodautoscaler-work)).

On Kubernetes {{exam-version cka}}, three request rules determine that denominator:

1. **Pod-wide `Resource` utilization with Pod-level requests:** [Pod-level resource specification](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#pod-level-resource-specification) (`spec.resources.requests`) is Beta since Kubernetes 1.34 and enabled by default. When a Pod sets a Pod-level request, a Pod-wide `Resource` metric uses that Pod-level request as its denominator ([replica calculator source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/replica_calculator.go)). <!-- exam-version-literal: historical 1.34 -->
2. **Pod-wide `Resource` utilization without Pod-level requests:** the controller sums the container requests across the Pod's containers (including restartable init containers). If any container lacks the requested resource, Pod-wide utilization is undefined.
3. **`ContainerResource` utilization (Stable since Kubernetes 1.30):** targets one named container (`container: APP_CONTAINER`) and uses only that container's request, ignoring sidecars whose low usage would dilute Pod-wide utilization ([Container resource metrics](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#container-resource-metrics)). <!-- exam-version-literal: historical 1.30 -->

If you instead target a raw **`AverageValue`** (such as `500m` CPU or `200Mi` memory), HPA compares observed usage directly with the raw target value and does not need a request denominator ([HPA algorithm](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#algorithm-details)).

### The Algorithm and Exact Evaluation Order

For each configured metric, the core ratio formula is ([HPA algorithm](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#algorithm-details)):

```text
desiredReplicas = ceil(currentReplicas * (currentMetricValue / desiredMetricValue))
```

With 3 ready Pods averaging `90%` CPU and a `50%` target, `ceil(3 * 90 / 50)` produces `ceil(5.4) = 6` replicas. In Kubernetes {{exam-version cka}}, the controller applies guards in a specific order ([replica calculator](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/replica_calculator.go) and [HPA controller](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/horizontal.go)):

1. **Filter Pods and handle startup readiness:** for per-Pod resource metrics, HPA ignores terminating Pods (those with a deletion timestamp) and discards failed Pods. For CPU metrics, Pods that are still initializing or whose latest sample predates readiness are set aside using two cluster-wide flags: `--horizontal-pod-autoscaler-cpu-initialization-period` (default `5m`) and `--horizontal-pod-autoscaler-initial-readiness-delay` (default `30s`) ([Pod readiness and autoscaling metrics](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#pod-readiness-and-autoscaling-metrics)).
2. **Dampen missing and unready Pods:** if metrics are missing for some Pods, HPA recomputes conservatively—for `Utilization` targets, assuming `0%` usage during a scale-up and `100%` of request (or the target if above `100%`) during a scale-down; for raw per-Pod targets (`AverageValue` resource targets and custom `Pods` metrics), assuming `0` during a scale-up and the raw target value during a scale-down. Unready Pods are also assumed at `0` during scale-up. If this reverses the scaling direction, HPA skips scaling.
3. **Check tolerance during metric evaluation:** **tolerance** is the dead-band ratio around `1.0` inside which HPA ignores small metric fluctuations. The cluster-wide default is `0.1` (`10%`) via `--horizontal-pod-autoscaler-tolerance`. On Kubernetes {{exam-version cka}}, **configurable per-HPA tolerance** (`behavior.scaleUp.tolerance` and `behavior.scaleDown.tolerance`) is stable (`HPAConfigurableTolerance`, locked on since 1.37) ([Tolerance](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#tolerance)). If the ratio is within tolerance, the metric calculator immediately returns the current replica count before stabilization runs. <!-- exam-version-literal: historical 1.37 -->
4. **Pick the largest recommendation across multiple metrics:** when an HPA lists several metrics, the controller evaluates each metric and chooses the highest proposed replica count. If any metric cannot be fetched and the remaining valid metrics recommend scaling down, HPA blocks scale-down; a valid metric can still trigger scale-up ([HPA algorithm](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#algorithm-details)).
5. **Apply the stabilization window:** a **stabilization window** prevents **flapping** (also called thrashing—rapidly adding and removing Pods as metrics bounce). For scale-down, the controller looks back over `stabilizationWindowSeconds` (default `300s`, controlled cluster-wide by `--horizontal-pod-autoscaler-downscale-stabilization`) and keeps the **highest** recommendation recorded in that rolling window. For scale-up, the default stabilization window is `0s` ([Default behavior](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#default-behavior)).
6. **Apply scaling velocity limits and clamp to bounds:** when `spec.behavior` is present, API defaulting fills in the 15-second velocity policies (`policies` of type `Pods` or `Percent` over `periodSeconds`, max `1800s`, chosen by `selectPolicy`: `Max`, `Min`, or `Disabled`): scale-up allows adding at most `4` Pods or `100%` of current replicas every `15s` (`selectPolicy: Max`), and scale-down allows removing up to `100%` every `15s` ([Default behavior](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#default-behavior), [behavior defaults source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/autoscaling/v2/defaults.go)). When `spec.behavior` is omitted (such as after `kubectl autoscale`), API defaulting does not populate those policies; the controller still applies the cluster-wide `300s` downscale stabilization window, applies no policy-window scale-down cap, and caps each scale-up step at a total of `max(2 * currentReplicas, 4)` replicas (for example, `4` total from `2` replicas, whereas a defaulted `behavior` block can add `4` to reach `6`) ([HPA controller source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/horizontal.go)). Finally, the controller clamps the result between `minReplicas` and `maxReplicas` and updates the target's `scale` subresource.

```mermaid
flowchart TD
    Read["1. Fetch metrics and filter ready Pods"] --> Ratio["2. Compute ratio and check tolerance (default 10% or per-HPA)"]
    Ratio -->|"Outside tolerance: e.g. ceil(3 * 90/50) = 6"| Multi["3. Take max across metrics (block scale-down if any metric fails)"]
    Multi --> Stab["4. Apply stabilization window (scaleUp 0s, scaleDown 300s rolling max)"]
    Stab --> Rate["5. Apply rate policies and clamp to minReplicas..maxReplicas"]
    Rate --> Scale["6. Update target /scale subresource"]
    Scale -.->|"Wait sync period (default 15s)"| Read
```

### Scaling to Zero vs. Manual Deactivation

On Kubernetes {{exam-version cka}}, [scaling to and from zero](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#scaling-to-and-from-zero) (`HPAScaleToZero`) is Beta and enabled by default. You can set `spec.minReplicas: 0` only when the HPA defines at least one `Object` or `External` metric; the API server rejects `minReplicas: 0` for pure CPU or memory `Resource` metrics because resource usage can only be measured on running Pods. While HPA holds a workload at zero, it sets the `ScaledToZero` condition to `True` so it knows to scale back up when external demand returns.

That differs from [implicit maintenance-mode deactivation](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#implicit-maintenance-mode-deactivation). If `minReplicas` is greater than `0` and an operator manually sets the Deployment's `spec.replicas` to `0`, HPA pauses scaling and sets `ScalingActive=False` with reason `ScalingDisabled` until an operator sets the target's desired replicas back above zero; raising `minReplicas` above `0` wakes a zero-replica workload only when the HPA itself scaled it to zero (`ScaledToZero=True`) ([HPA controller source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/horizontal.go)).

**Pause and predict:** an HPA has `minReplicas: 2`, `maxReplicas: 10`, and a `50%` average CPU target. After a traffic drop, 4 ready Pods average `25%` CPU. What raw replica count does the formula produce, and why can the live Deployment stay at 4 replicas for several minutes? Formulate your prediction before opening the explanation.

<details>
<summary>Check your prediction</summary>

The formula computes `ceil(4 * 25 / 50) = 2`, which is outside the 10% tolerance band (`0.5` is far below `0.9`) and within `[2, 10]`. However, the default 300-second scale-down stabilization window keeps the highest recommendation recorded over the last 5 minutes, so the Deployment stays at 4 replicas until higher recommendations age out of that rolling window.

</details>

## Part 3: Creating, Inspecting, and Migrating an HPA

### The Resource Metrics Pipeline

The [resource metrics pipeline](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/) moves CPU and memory readings from Linux cgroups through `cAdvisor` inside each `kubelet` (`/metrics/resource`), into [Metrics Server](https://github.com/kubernetes-sigs/metrics-server/blob/v0.8.1/README.md), and out through the API aggregation layer as the `metrics.k8s.io` API.

Notice an important Kubernetes {{exam-version cka}} version detail: the `metrics.k8s.io/v1` API graduated to stable in 1.37 and `kubectl top` can query `v1` (falling back to `v1beta1`), whereas the **HPA controller still queries namespaced `PodMetrics` on `metrics.k8s.io/v1beta1`** ([HPA metrics APIs](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#support-for-metrics-apis) and [HPA resource client source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/metrics/client.go)). <!-- exam-version-literal: historical 1.37 --> A passing `kubectl top nodes` confirms node samples, so when troubleshooting HPA, query the namespaced `v1beta1` PodMetrics path HPA reads (general syntax: `kubectl get --raw /apis/metrics.k8s.io/v1beta1/namespaces/NAMESPACE/pods`) alongside `kubectl top pods -l app=APP_NAME` for comparison. On a shared cluster, ask the cluster administrator to inspect the metrics provider and kubelet certificates rather than changing cluster-wide metrics flags yourself.

### Imperative Creation vs. Declarative `autoscaling/v2` YAML

Under exam time pressure, [`kubectl autoscale`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_autoscale/) creates an `autoscaling/v2` HPA directly (falling back to `autoscaling/v1` only if `v2` fails). On Kubernetes {{exam-version cka}}, use `--cpu` and `--memory` rather than the deprecated `--cpu-percent` flag ([kubectl autoscale source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/autoscale/autoscale.go)):

- Percentage values such as `--cpu=80%` or `--memory=70%` create `Utilization` targets.
- Quantity values such as `--cpu=500m` or `--memory=200Mi` create `AverageValue` targets.

To preview the generated YAML without creating an object, use the general `--dry-run=client -o yaml` syntax below (replace `MY_APP`). Note that `kubectl autoscale` still queries the API server (or a manifest passed with `-f`) to confirm that `MY_APP` exposes the `scale` subresource before printing the preview:

```bash
kubectl autoscale deployment MY_APP --min=2 --max=10 --cpu=80% --dry-run=client -o yaml
```

Declarative `autoscaling/v2` YAML exposes features `kubectl autoscale` cannot set, including `ContainerResource`, `Pods`, `Object`, and `External` metrics, plus the `behavior` block ([HPA v2 API reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/autoscaling/horizontal-pod-autoscaler-v2/)). The preview manifest below uses `MY_APP` as a placeholder name:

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

Keep only **one** HPA per Pod selector. If two HPAs select the same Deployment's Pods, the controller sets `ScalingActive=False` with reason `AmbiguousSelector` on both HPAs and stops metric-based scaling ([HPA controller source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/horizontal.go)).

### Migrating a Deployment Manifest to HPA

When a Deployment is managed by an HPA, remove `spec.replicas` from the Deployment manifest stored in version control ([Migrating Deployments to HPA](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#migrating-deployments-and-statefulsets-to-horizontal-autoscaling)). If `spec.replicas` stays in the file, every subsequent `kubectl apply -f` resets the live replica count back to the static number and fights the HPA.

Removing `spec.replicas` carelessly from a file used with Client-Side Apply can briefly drop the Deployment to its default of `1` replica. To avoid that drop, first remove `spec.replicas` from the `last-applied-configuration` annotation using `kubectl apply edit-last-applied deployment/MY_APP`, then remove `spec.replicas` from your manifest file (or transfer field ownership when using Server-Side Apply).

### Reading `kubectl get hpa` and `kubectl describe hpa`

On Kubernetes {{exam-version cka}}, `kubectl get hpa` prints seven columns: `NAME`, `REFERENCE`, `TARGETS`, `MINPODS`, `MAXPODS`, `REPLICAS`, and `AGE` ([table printer source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go)). Resource targets always carry a resource prefix such as `cpu: 0%/80%` or `cpu: <unknown>/80%`.

- Immediately after creation, `TARGETS` can show `cpu: <unknown>/80%` and `REPLICAS` can show `0` until the first controller sync completes.
- Idle Pods with valid samples report a low numeric percentage such as `cpu: 0%/80%` or a few percent—any numeric percentage means metrics are working, whereas `<unknown>` means the controller could not compute utilization.
- `REPLICAS` displays `status.currentReplicas`, the target count read at the start of the controller's sync cycle; compare it with the Deployment's `READY` column to see whether new Pods are running yet.
- `kubectl describe hpa` shows all configured metrics (the compact table truncates when many metrics exist), `Conditions` (`AbleToScale`, `ScalingActive`, `ScalingLimited`, and `ScaledToZero` when applicable), and `Events`.

## Part 4: Load Testing and Interpreting the Result

A live load test verifies the full causal chain: a client Pod resolves the Service through CoreDNS, sends HTTP traffic to the backing Pods, those Pods burn CPU, `kubelet` exposes updated cgroup counters, Metrics Server scrapes them, HPA recalculates desired replicas, the Deployment controller creates Pods, and the scheduler binds them to Nodes.

Because so many components participate, a flat replica count does not automatically mean HPA is broken. **Lesson advice.** Check three facts before blaming the autoscaler:

1. **Did traffic actually reach the workload?** A background loop that silently ignores `wget` failures can run forever while the Deployment receives zero requests. Probe DNS and HTTP first with retries and a timeout.
2. **Did CPU usage cross the target plus tolerance?** A lightweight static nginx response can burn too little CPU to exceed `50%` of a large CPU request. Compare `kubectl top pods -l app=APP_NAME` before and during load.
3. **Did the scale-down stabilization window hold the higher count?** After load stops, CPU usage is averaged over a metrics sample window, so early post-load readings can still reflect recent traffic before falling below target ([measuring resource usage](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/#measuring-resource-usage)). Wait for fresh samples that reflect the stopped traffic before interpreting the stabilization window, while replicas stay elevated until higher recommendations expire from the rolling 300-second window.

Exercise scenario: suppose your HPA watch prints this row while users still report timeouts:

```text
NAME       REFERENCE        TARGETS         MINPODS   MAXPODS   REPLICAS   AGE
web-load   Deployment/web   cpu: 120%/50%   1         5         5          4m
```

Raising the CPU target from `50%` to `80%` would make autoscaling *less* aggressive and would not add capacity because the HPA is already pinned at `MAXPODS=5`. **Lesson advice.** Check whether `MAXPODS` is too low for the traffic event, check whether any Pods are `Pending` due to node capacity, inspect application logs, and verify whether a downstream database or external API is causing the timeouts.

## Part 5: Vertical Pod Autoscaler, In-Place Resize, and Node Autoscaling

### Requests vs. Limits: Why Sizing Matters

Before sizing Pods vertically, keep the kernel enforcement difference between **requests** and **limits** clear ([Resource Management](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#requests-and-limits)):

- **CPU request:** reserves scheduling capacity, sets Linux cgroup CPU weighting under contention, and acts as the HPA utilization denominator. A smaller CPU request makes the *same* actual CPU usage appear as a *higher* utilization percentage.
- **CPU limit:** enforced by the kernel with **CPU throttling** (pausing execution until the next scheduling slice). Raising requests without raising limits does not fix throttling.
- **Memory request:** reserves scheduling capacity. Exceeding a memory request increases the risk of Pod **eviction** when the node runs low on memory.
- **Memory limit:** enforced reactively by the Linux kernel with **out-of-memory (OOM) kills** when a container tries to allocate past its limit.

### Vertical Pod Autoscaler (VPA)

[Vertical Pod Autoscaler](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/vertical-pod-autoscale/) (`autoscaling.k8s.io/v1` CRD, installed separately) automates right-sizing through three cooperating components:

1. **Recommender:** reads historical CPU/memory usage from the Metrics API and OOM events, then writes `target`, `lowerBound`, and `upperBound` recommendations to `.status.recommendation`.
2. **Updater:** compares live Pod requests with recommendations and either evicts Pods or applies in-place resizes according to `updatePolicy.updateMode` (respecting [PodDisruptionBudgets](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/disruptions/#pod-disruption-budgets), which limit how many Pods can be voluntarily evicted at once).
3. **Admission Controller:** a mutating webhook that intercepts new Pod creation (whether initial deploy or replacement after eviction) and injects the recommended resources.

| Update Mode | Behavior ([VPA update modes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/vertical-pod-autoscale/#update-modes)) |
|-------------|------------------------------------------------------------------------------------------------------------------------------------------|
| `Off` | Recommends values in `.status.recommendation` without modifying Pods. **Lesson advice.** Start here to audit before automating. |
| `Initial` | Applies recommendations only when a Pod is created; running Pods are left untouched. |
| `Recreate` | Updater evicts the Pod; the workload controller creates a replacement Pod, and the VPA admission webhook injects the new resources. A standalone Pod has no controller to replace it. |
| `InPlaceOrRecreate` | Attempts in-place Pod resize first and falls back to eviction and recreation when an in-place change is not possible. |
| `InPlace` (Alpha in VPA 1.7.0) | Resizes Pods in-place and retries deferred updates without ever falling back to eviction; requires the VPA `InPlace` feature gate. |

The legacy `Auto` mode is deprecated since VPA 1.4.0 and behaves as an alias for `Recreate`. You can also constrain VPA with `spec.resourcePolicy.containerPolicies` (`minAllowed`, `maxAllowed`, `controlledResources`, and `controlledValues: RequestsAndLimits` or `RequestsOnly`).

The illustrative VPA manifest below uses `MY_APP` as a placeholder (VPA is an external CRD not installed in the vanilla kind cluster of the hands-on exercise):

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
    updateMode: "Off"  # Off, Initial, Recreate, InPlaceOrRecreate, or alpha InPlace
  resourcePolicy:
    containerPolicies:
    - containerName: "*"
      minAllowed:
        cpu: 100m
        memory: 128Mi
      maxAllowed:
        cpu: 2
        memory: 2Gi
      controlledValues: RequestsAndLimits
```

### In-Place Pod Resize

[In-place Pod resize](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/) (`InPlacePodVerticalScaling`) is **stable since Kubernetes 1.35** (locked enabled on Kubernetes {{exam-version cka}}). <!-- exam-version-literal: historical 1.35 --> You can mutate CPU and memory requests and limits on a running Pod by targeting its `/resize` subresource (general syntax—replace `MY_POD` and `APP_CONTAINER`):

```bash
kubectl patch pod MY_POD --subresource=resize --patch \
  '{"spec":{"containers":[{"name":"APP_CONTAINER","resources":{"requests":{"cpu":"150m"},"limits":{"cpu":"150m"}}}]}}'
```

Key rules to know for Kubernetes {{exam-version cka}} ([In-place resize limitations](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/#limitations)):

- **Desired vs. actual:** `spec.containers[*].resources` holds desired resources; `status.containerStatuses[*].resources` holds the resources currently actuated by the kubelet.
- **Restart control:** each container's `resizePolicy` defaults to `restartPolicy: NotRequired`; set `RestartContainer` for resources (commonly memory) whose runtime cannot adapt dynamically.
- **Status conditions:** kubelet reports `PodResizeInProgress` while actuating and `PodResizePending` with `reason: Deferred` (node temporarily short on free capacity; kubelet retries) or `reason: Infeasible` (impossible on the node). Requests exceeding a node's total allocatable capacity are rejected outright at admission.
- **QoS immutability:** a Pod's original Quality of Service class (`Guaranteed`, `Burstable`, or `BestEffort`) cannot change during a resize. For example, a `Guaranteed` Pod must keep `requests == limits` for both CPU and memory after resizing.

### Combining HPA and VPA Safely

Do not let HPA and VPA fight over the same CPU or memory signal. If HPA scales on CPU utilization while VPA updates CPU requests, VPA changes HPA's denominator: raising CPU requests makes utilization look lower, HPA scales down, remaining Pods absorb more load, and the two loops oscillate. **Lesson advice.** Either keep VPA in `Off` mode for manual review, or let HPA scale on an independent traffic metric (requests per second or queue depth) while VPA manages CPU and memory requests.

### Node Autoscaling: Provisioning and Consolidation

[Node autoscaling](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/node-autoscaling/) reacts to **Pod resource requests and scheduling constraints** (affinity, taints, volumes)—not live CPU usage:

- **Provisioning** (formerly scale-up): adds Nodes when Pods stay `Pending` because existing Nodes cannot fit their requests or constraints.
- **Consolidation** (formerly scale-down): drains and removes underutilized Nodes when their Pods can fit on existing or replacement Nodes. A Node running only DaemonSet and static Pods counts as empty.

Kubernetes SIG Autoscaling sponsors two Node autoscaler implementations ([Autoscaler implementations](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/node-autoscaling/#autoscaler-implementations)):

- **Cluster Autoscaler:** scales pre-configured cloud Node groups (such as VM auto-scaling groups) and integrates with many cloud providers.
- **Karpenter:** dynamically auto-provisions right-sized Nodes directly from `NodePool` constraints and also manages node lifecycle (such as expiration and upgrades).

Official caution: do not run VPA on DaemonSet Pods in clusters with Node autoscaling, because Node autoscalers must predict DaemonSet resource overhead on new Nodes ([Combining VPA and Node autoscaling](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/node-autoscaling/#vertical-workload-autoscaling)).

| Scenario | Recommended Loop | Why |
|----------|------------------|-----|
| Stateless web API under traffic bursts | HPA | Identical Pods behind a Service add horizontal capacity. |
| Single-writer database or non-clustered cache | VPA (start in `Off`) | Extra independent Pods break state; right-sizing one Pod fits the workload. |
| Unknown Pod sizing before rollout | VPA (`Off` mode) | Produces `target`, `lowerBound`, and `upperBound` without disrupting running Pods. |
| Running Pod needs more CPU with zero restart | In-place Pod resize (`NotRequired`), or opt-in VPA `InPlace` (Alpha) | Mutates `/resize` without recreating the Pod when capacity fits; VPA `InPlace` (requires the VPA `InPlace` feature gate) retries deferred updates instead of falling back to eviction. |
| Pods stay `Pending` after HPA scales up | Node autoscaling (Cluster Autoscaler or Karpenter) | Adds cluster Nodes when existing Nodes lack allocatable requests. |
| Both traffic spikes and shifting per-Pod memory | HPA on custom traffic metric + VPA on CPU/memory | Separates the scaling signals so the two loops do not fight. |

## Part 6: Debugging Autoscaling Failures

**Lesson advice.** Autoscaling failures almost always break at one link in a chain. Follow the chain in order instead of guessing controller flags:

1. **Read HPA `Conditions` before `Events`** (`kubectl describe hpa MY_HPA`). Conditions summarize whether the controller can read and update the target (`AbleToScale`), whether metrics are valid (`ScalingActive`), and whether a bound or policy capped the result (`ScalingLimited`). Events give the time-ordered history (`SuccessfulRescale`, `FailedGetResourceMetric`, `FailedGetPodsMetric`, `FailedComputeMetricsReplicas`, `FailedRescale`).
2. **Trace `TARGETS: cpu: <unknown>/80%`:** query the namespaced `v1beta1` PodMetrics endpoint that HPA actually reads (general syntax: `kubectl get --raw /apis/metrics.k8s.io/v1beta1/namespaces/NAMESPACE/pods`, or `.../pods/POD_NAME` for one target Pod), compare with `kubectl top pods -l app=APP_NAME` (and `/apis/metrics.k8s.io/v1beta1/nodes` to separate node vs. Pod metric issues), verify Pod or container CPU requests exist, confirm Pods have passed startup readiness, and check for a second HPA triggering `AmbiguousSelector`. On a shared cluster, ask the cluster administrator to inspect the metrics provider and kubelet certificates.
3. **Trace HPA scaling up without new Ready Pods:** inspect the Deployment's desired replica count. If Pods exist but stay `Pending`, run `kubectl describe pod` for insufficient CPU/memory, image pull errors, or affinity rules. If **no new Pod appears at all**, describe the ReplicaSet for `FailedCreate` events—a [ResourceQuota](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/) rejects Pod creation at admission before any Pod object exists. A [PodDisruptionBudget](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/disruptions/#pod-disruption-budgets) restricts voluntary evictions through the Eviction API and never blocks HPA scale-up.
4. **Trace a Deployment stuck at `maxReplicas`:** do not assume sustained high load from the replica count alone. An unreadable metric blocks scale-down when multiple metrics exist, and a scale update error (`AbleToScale=False`, reason `FailedUpdateScale` / event `FailedRescale`) leaves the previous count unchanged ([HPA controller source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/horizontal.go)). Verify live metric readings, conditions, and events first.
5. **Trace oscillation (flapping):** inspect noisy metrics, overly tight targets, short scale-down stabilization windows, Pods reporting Ready before warmup finishes, or HPA and VPA both acting on CPU. Smooth the signal, configure `startupProbe` / `readinessProbe`, or tune `behavior` (`stabilizationWindowSeconds`, `tolerance`, and `policies`).
6. **Trace custom-metric failures:** a graph in Prometheus does not prove the Kubernetes `custom.metrics.k8s.io` API serves that metric to HPA. Verify the adapter's `APIService` availability, metric name, label selector, and RBAC permissions.
7. **Account for asynchronous HPA + Node autoscaling lag:** HPA creates `Pending` Pods, then the Node autoscaler provisions a VM, then kubelet joins, then the scheduler binds the Pods. For predictable events, pre-scaling `minReplicas` removes that reactive chain from the critical path.

## Patterns & Anti-Patterns

**Lesson advice.** Reliable autoscaling makes the control loop predictable: pick a metric tied to real work, give every autoscaler one clear job, and bound its blast radius.

| Pattern | When to Use | Why It Works | Scaling Considerations |
|---------|-------------|--------------|------------------------|
| CPU HPA with explicit requests | Stateless services where CPU tracks request load | A resource metrics provider supplies usage and requests provide the denominator | Review requests and HPA targets together because request edits change utilization math. |
| `ContainerResource` HPA | Multi-container Pods with sidecars | Isolates the main application container from low-CPU sidecars | Update HPA to track both old and new container names during a container rename rollout. |
| Custom-metric HPA | Queue workers or I/O-bound gateways where CPU lags demand | Scales on backlog or request rate before CPU saturates | Verify the `custom.metrics.k8s.io` or `external.metrics.k8s.io` adapter before launch. |
| Recommendation-first VPA (`Off`) | Unknown sizing or restart-sensitive services | Produces empirical bounds without evicting running Pods | Collect data across quiet and peak windows before enabling `InPlaceOrRecreate` or `Recreate`. |
| Pre-scale `minReplicas` for planned events | Launches, migrations, or promotions | Eliminates cold-start and Node-provisioning lag | Document the temporary minimum and restore the baseline afterward. |

**Lesson advice.**

| Anti-Pattern | Why It Fails | Better Alternative |
|--------------|--------------|--------------------|
| CPU `Utilization` target without requests | Utilization percentage has no denominator (`<unknown>`) | Set a Pod-level CPU request or requests on every container, or use an `AverageValue` target. |
| Leaving `spec.replicas` in Git alongside HPA | `kubectl apply` resets replicas and fights HPA | Remove `spec.replicas` safely using `kubectl apply edit-last-applied` or Server-Side Apply ownership transfer. |
| Two HPAs selecting the same Pods | Triggers `ScalingActive=False` (`AmbiguousSelector`) on both | Keep one HPA per workload selector; combine multiple metrics inside one `autoscaling/v2` HPA. |
| HPA on CPU utilization + VPA updating CPU | VPA changes HPA's denominator and causes oscillation | Keep VPA in `Off` mode or scale HPA on a custom workload metric. |
| Ignoring rollout surge in downstream budgets | At 8 desired replicas, default `25%` `maxSurge` permits 10 Pods during a rollout plus terminating Pods ([Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#max-surge)) | Budget database connections for `maxReplicas + surge + terminating Pods`. |
| Treating scale-down delay as a controller bug | Default 300s rolling stabilization window is intentional | Inspect `ScaleDownStabilized` and events before shortening `stabilizationWindowSeconds`. |

## Decision Framework

**Lesson advice.** Use this framework to choose the right control loop before writing YAML. If you cannot name the bottleneck, collect metrics and set realistic requests before adding automation.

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

**Lesson advice.**

| Question | If Yes | If No |
|----------|--------|-------|
| Can the workload safely serve across more identical Pods? | Consider HPA. | Consider VPA, in-place resize, or architecture changes. |
| Does CPU or memory usage track real demand? | Resource metrics (`Resource` or `ContainerResource`) may suffice. | Use custom (`Pods`/`Object`) or `External` metrics. |
| Are requests set and realistic? | Utilization targets are meaningful. | Add requests or run VPA in `Off` mode first. |
| Can Nodes schedule up to `maxReplicas` (plus rollout surge)? | HPA increases become running capacity. | Align `maxReplicas` with Node autoscaling limits and quotas. |
| Is a traffic spike predictable? | Pre-scale `minReplicas` ahead of time. | Rely on reactive HPA with tested `behavior` limits and alerts. |

**Lesson advice.** Plan every production autoscaling rollout with four items before you apply the manifest:

1. **Hypothesis and observable success criteria:** name the metric that should rise under load, the expected replica change, and user-facing metrics (latency, error rate, zero `Pending` Pods, stable downstream connection count) that prove scaling helped.
2. **Blast-radius bounds:** set `minReplicas` for warm baseline availability and `maxReplicas` from load tests, Node pool limits, and downstream dependency budgets. Remember that a rolling update with Kubernetes' default `25%` `maxSurge` allows up to 10 Pods when desired replicas is 8, plus terminating Pods ([Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#max-surge)).
3. **Readiness alignment:** align `startupProbe` and `readinessProbe` with application warmup so new Pods do not receive traffic or skew CPU metrics before caches and connection pools are ready.
4. **Alerts and rollback:** alert on HPA pinned at `maxReplicas`, repeated metric fetch failures, or unschedulable Pods—not on every normal rescale. Keep a tested rollback: delete the HPA and set a fixed replica count (`kubectl scale`), or patch `minReplicas` and `maxReplicas` to hold a safe floor while you investigate.

## Did You Know?

- On Kubernetes {{exam-version cka}}, per-HPA tolerance (`behavior.scaleUp.tolerance` and `behavior.scaleDown.tolerance`) is stable, overriding the cluster-wide `10%` default (`--horizontal-pod-autoscaler-tolerance`) while the default sync period remains `15s` ([HPA tolerance](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#tolerance)).
- For a Pod-wide `Resource` metric on Kubernetes {{exam-version cka}}, HPA uses the Pod-level request (`spec.resources.requests`) when set, and otherwise sums container requests; `ContainerResource` uses only the named container's request ([replica calculator source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/replica_calculator.go)).
- On Kubernetes {{exam-version cka}}, `HPAScaleToZero` is Beta and enabled by default, allowing `minReplicas: 0` for `Object` and `External` metrics (never CPU or memory `Resource` metrics) and recording `ScaledToZero=True` while scaled to zero ([Scaling to and from zero](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#scaling-to-and-from-zero)).
- In-place Pod resize (`/resize` subresource) is stable since Kubernetes 1.35 and lets you adjust CPU or memory requests and limits on running Pods without recreating them, subject to QoS immutability and container `resizePolicy` ([In-place Pod resize](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/)). <!-- exam-version-literal: historical 1.35 -->

## Common Mistakes

**Lesson advice.**

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Checking only `kubectl top` on Kubernetes {{exam-version cka}} | `kubectl top` can use `metrics.k8s.io/v1` while HPA still reads `metrics.k8s.io/v1beta1` PodMetrics | Query `kubectl get --raw /apis/metrics.k8s.io/v1beta1/namespaces/NAMESPACE/pods` alongside `kubectl top pods -l app=APP_NAME`. |
| Using deprecated `--cpu-percent` | Older tutorials taught `--cpu-percent` before `--cpu` and `--memory` | Use `--cpu=80%` (utilization) or `--cpu=500m` (average value) with `kubectl autoscale`. |
| Missing CPU requests with a `Utilization` target | Utilization has no denominator, so HPA shows `cpu: <unknown>/80%` | Set Pod-level or container CPU requests, or target `AverageValue`. |
| Attaching two HPAs to one Deployment | Applying a second named HPA without deleting the first | Keep one HPA per selector; check `describe hpa` for `AmbiguousSelector`. |
| Leaving `spec.replicas` in Git manifests | `kubectl apply` overwrites HPA's chosen replica count | Remove `spec.replicas` using `kubectl apply edit-last-applied` or Server-Side Apply ownership transfer. |
| Pairing CPU-utilization HPA with automatic VPA on CPU | VPA changes HPA's request denominator and creates oscillation | Use VPA in `Off` mode or scale HPA on a custom workload metric. |
| Blaming PodDisruptionBudgets for stalled scale-up | PDBs restrict voluntary evictions, never new Pod creation | Inspect ReplicaSet `FailedCreate` events (for ResourceQuota) and Pending Pod scheduling events. |

## Quiz

<details>
<summary>Question 1: Your HPA shows <code>TARGETS: cpu: &lt;unknown&gt;/80%</code> for a Deployment under load. What sequence do you follow before changing the target percentage?</summary>

First verify the namespaced `v1beta1` PodMetrics endpoint that HPA actually queries (general syntax: `kubectl get --raw /apis/metrics.k8s.io/v1beta1/namespaces/NAMESPACE/pods`) and compare with `kubectl top pods -l app=APP_NAME` (on a shared cluster, escalate provider or kubelet-certificate errors to the cluster administrator). Next inspect the Deployment's Pod template for CPU requests (Pod-level or per container), because utilization percentages cannot be computed without requests. Then run `kubectl describe hpa MY_HPA` to read `Conditions` and `Events` for errors such as `AmbiguousSelector`, missing metrics, or Pods still inside their startup readiness period. **Lesson advice.** Changing the target percentage never fixes missing metric data.

</details>

<details>
<summary>Question 2: A Deployment has 4 ready Pods averaging 90% CPU with a 50% target, <code>minReplicas: 2</code>, and <code>maxReplicas: 10</code>. What desired replica count does HPA calculate, and in what order are tolerance, stabilization, and rate policies applied?</summary>

The ratio is `90 / 50 = 1.8`, which is outside the default `10%` tolerance band, so the metric calculator returns `ceil(4 * 1.8) = 8` replicas (within `[2, 10]`). In Kubernetes {{exam-version cka}}, tolerance is checked first during metric evaluation; then the controller applies the stabilization window (default `0s` for scale-up); then it applies scaling velocity limits—either the legacy `max(2 * current, 4)` cap when `spec.behavior` is omitted or the defaulted `4` Pods / `100%` per `15s` policies when `spec.behavior` is present (either path allows `4` to `8` in one step)—and clamps to `[minReplicas, maxReplicas]`. The visible Ready count can still lag behind due to the 15-second sync interval, metric scrape lag, and Pod startup or scheduling time.

</details>

<details>
<summary>Question 3: Your team wants autoscaling for a single-instance cache that cannot safely run independent replicas. Why is HPA the wrong first tool, and what would you try first?</summary>

HPA scales horizontally by adding Pod replicas, which does not automatically form a coherent distributed cache and can split or corrupt local state. [Vertical Pod Autoscaler](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/vertical-pod-autoscale/) in `Off` mode is the safer first tool because the Recommender observes historical CPU and memory usage and reports `target`, `lowerBound`, and `upperBound` recommendations without disrupting the running Pod. **Lesson advice.** After reviewing recommendations across peak and quiet periods, you can decide between manual right-sizing, in-place Pod resize, or VPA `InPlaceOrRecreate`.

</details>

<details>
<summary>Question 4: An API HPA scales to <code>maxReplicas</code> during a launch, users report timeouts, and several new Pods stay <code>Pending</code>. What do you check next?</summary>

Once HPA hits `maxReplicas`, it cannot request more Pods unless you raise the bound. Because new Pods are `Pending`, the bottleneck has moved from HPA to scheduling and cluster capacity: run `kubectl describe pod` on a Pending Pod to inspect `FailedScheduling` events, check Node allocatable resources, check Node autoscaling limits (Cluster Autoscaler node groups or Karpenter `NodePool` limits), and check ReplicaSet events if any Pods failed to create due to a `ResourceQuota`. **Lesson advice.** Also verify whether a downstream database or external service is saturated before raising `maxReplicas` further.

</details>

<details>
<summary>Question 5: A colleague enables VPA <code>Recreate</code> mode on CPU while an existing HPA also targets CPU utilization. Replica count begins swinging up and down. Explain the feedback loop and how to fix it.</summary>

HPA computes CPU utilization as `usage / request`. When VPA raises CPU requests (by evicting Pods so the workload controller creates replacements and the VPA admission webhook injects larger requests), the same real CPU usage becomes a smaller utilization percentage, causing HPA to scale down. Fewer Pods then absorb more load per Pod, pushing utilization back up so HPA scales out again. **Lesson advice.** Break the loop by switching VPA to `Off` mode for recommendations, or by moving HPA to an independent custom metric such as requests per second or queue depth.

</details>

<details>
<summary>Question 6: During a load test, <code>kubectl top pods -l app=APP_NAME</code> works and HPA shows <code>cpu: 5%/50%</code>, but replicas never increase. What does this tell you?</summary>

A numeric reading like `cpu: 5%/50%` proves the Metrics API and HPA calculation are working; the load test is simply not generating enough CPU pressure to exceed `50%` plus tolerance. Verify that the load generator actually reaches the Service over DNS and HTTP (rather than failing silently), and check whether the CPU request is high relative to how much CPU a single static HTTP response consumes. **Lesson advice.** Do not diagnose an HPA controller fault when `ScalingActive=True` and measured CPU is genuinely below target.

</details>

<details>
<summary>Question 7: A queue worker Deployment has low CPU usage (10%) while its message backlog grows rapidly. Should you scale on CPU, memory, or an external/custom metric, and why?</summary>

Scale on an `External` or custom metric such as queue depth or messages per worker, because that metric directly measures work waiting to be processed. Workers blocked on I/O, external APIs, or rate limits can leave CPU low even while backlog grows, so CPU-based HPA reacts too late. On Kubernetes {{exam-version cka}}, scaling on an `External` or `Object` metric also unlocks `minReplicas: 0` (`HPAScaleToZero`) when the queue is empty ([Scaling to and from zero](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#scaling-to-and-from-zero)).

</details>

## Hands-On Exercise

This exercise runs every workflow in a private, disposable single-node [kind](https://kind.sigs.k8s.io/) cluster running Kubernetes 1.37 (`kindest/node:v1.37.0` pinned by image digest). <!-- exam-version-literal: example 1.37 --> You will verify `metrics.k8s.io/v1beta1`, preview an imperative HPA manifest, create a live CPU HPA, test a multi-metric `autoscaling/v2` HPA with Kubernetes 1.37 `behavior.scaleUp.tolerance`, observe real load-driven scaling and stabilization, perform an in-place Pod CPU resize with zero restarts, and finish with an end-to-end challenge.

### Setup

You need Docker, [kind v0.33.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), a `kubectl` client within one minor version of `1.37` (1.36 to 1.38), and GNU `timeout`. <!-- exam-version-literal: example 1.36 1.38 --> Open one fresh Bash shell and keep it open until Cleanup finishes.

Setup creates an isolated directory under `/tmp` with `mktemp -d`, checks that `docker` resolves directly to the executable `kind` uses (not a shell alias or function), records the Docker daemon ID in `docker-id` before creating the cluster, reserves a run-owned Docker bridge network (`KIND_EXPERIMENTAL_DOCKER_NETWORK`, which causes `kind` to print an experimental-network warning while keeping Setup away from pre-existing Docker networks), writes a private kubeconfig inside that directory, and defines the `hpalab` and `hpalab_watch` helper functions. Every exercise command uses `hpalab` (or `hpalab_watch` for timed `-w` watches), which refuses to run until Setup completes (`HPALAB_READY=true`), disables user [`kuberc`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/kuberc/#disable-kuberc) defaults per command with `KUBERC=off`, and pins `--kubeconfig`, `--cache-dir`, and `--context` to this practice cluster—so a command copied alone into another terminal can never touch your own cluster. Setup installs [Metrics Server v0.8.1](https://github.com/kubernetes-sigs/metrics-server/releases/tag/v0.8.1) inside this private cluster with `--kubelet-insecure-tls` (strictly for this disposable test cluster, never for a shared or production cluster) and waits until both `/apis/metrics.k8s.io/v1beta1/nodes` and `top nodes` return real samples. Save the `HPALAB_DIR=` and `HPALAB_CLUSTER=` lines printed by Setup in case your shell closes before Cleanup.

```bash
hpalab() {
  [[ ${HPALAB_READY:-} == true ]] || { echo "Run Setup successfully first." >&2; return 1; }
  KUBERC=off command kubectl --kubeconfig "${HPALAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "${HPALAB_DIR:?run the Setup block first}/cache" \
    --context "kind-${HPALAB_CLUSTER:?run the Setup block first}" "$@"
}
hpalab_watch() {
  [[ ${HPALAB_READY:-} == true ]] || { echo "Run Setup successfully first." >&2; return 1; }
  KUBERC=off command timeout --verbose "$1" kubectl --kubeconfig "${HPALAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "${HPALAB_DIR:?run the Setup block first}/cache" \
    --context "kind-${HPALAB_CLUSTER:?run the Setup block first}" "${@:2}"
}
hpalab_minor=$(KUBERC=off command kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${HPALAB_READY:-} || -n ${HPALAB_CREATED:-} || -n ${HPALAB_DIR:-} || -n ${HPALAB_CLUSTER:-} ]]; then
  echo "This shell already records lab cluster '${HPALAB_CLUSTER:-unknown}'. Run the Cleanup block first." >&2
  false
elif [[ -z $hpalab_minor || $hpalab_minor -lt 36 || $hpalab_minor -gt 38 ]]; then
  echo "kubectl client minor '${hpalab_minor:-unknown}' is outside 1.36-1.38. Install a supported client first." >&2
  false
elif [[ $(type -t docker 2>/dev/null) != file ]]; then
  echo "docker is missing or overridden by a shell alias or function; run Setup where docker resolves directly to the executable kind uses." >&2
  false
elif ! command -v kind >/dev/null || ! command timeout --verbose 1 true >/dev/null 2>&1 || ! command docker info >/dev/null 2>&1; then
  echo "This lab needs Docker, kind, and GNU timeout." >&2
  false
elif ! HPALAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $HPALAB_DOCKER_ID ]]; then
  echo "Docker reported no daemon ID; Setup needs it so Cleanup refuses another daemon." >&2
  unset HPALAB_DOCKER_ID
  false
elif ! hpalab_clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker command kind get clusters 2>/dev/null) ||
     ! hpalab_nets=$(command docker network ls --format '{{.Name}}' 2>/dev/null); then
  echo "Cannot list existing kind clusters or Docker networks; check Docker and kind, then retry Setup." >&2
  unset HPALAB_DOCKER_ID hpalab_clusters hpalab_nets
  false
elif ! HPALAB_DIR=$(mktemp -d /tmp/cka-hpalab.XXXXXXXX); then
  unset HPALAB_DIR HPALAB_DOCKER_ID hpalab_clusters hpalab_nets
  false
else
  HPALAB_CLUSTER=cka-hpalab-$(printf %s "${HPALAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  if grep -Fxq -- "$HPALAB_CLUSTER" <<<"$hpalab_clusters" ||
     grep -Fxq -- "$HPALAB_CLUSTER" <<<"$hpalab_nets" ||
     ! (set -C; : "${HPALAB_DIR:?run Setup}"; printf '%s\n' "${HPALAB_DOCKER_ID:?run Setup}" > "$HPALAB_DIR/docker-id"); then
    echo "Could not reserve private run directory, cluster name, or Docker network $HPALAB_CLUSTER; retry Setup." >&2
    rmdir -- "${HPALAB_DIR:?run Setup}" 2>/dev/null || true
    unset HPALAB_DIR HPALAB_CLUSTER HPALAB_DOCKER_ID hpalab_clusters hpalab_nets
    false
  else
    unset hpalab_clusters hpalab_nets HPALAB_RESIZE_UID
    HPALAB_CREATED=true
    _hpalab_ctl() {
      KUBERC=off command kubectl --kubeconfig "${HPALAB_DIR:?run Setup}/kubeconfig" \
        --cache-dir "${HPALAB_DIR:?run Setup}/cache" \
        --context "kind-${HPALAB_CLUSTER:?run Setup}" "$@"
    }
    printf 'HPALAB_DIR=%s\nHPALAB_CLUSTER=%s\nHPALAB_DOCKER_ID=%s\n' "$HPALAB_DIR" "$HPALAB_CLUSTER" "$HPALAB_DOCKER_ID" &&
      KIND_EXPERIMENTAL_PROVIDER=docker KIND_EXPERIMENTAL_DOCKER_NETWORK="${HPALAB_CLUSTER:?run Setup}" \
        command kind create cluster --name "${HPALAB_CLUSTER:?run Setup}" \
        --kubeconfig "${HPALAB_DIR:?run Setup}/kubeconfig" --wait 120s \
        --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
      _hpalab_ctl create namespace hpa-lab &&
      _hpalab_ctl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/download/v0.8.1/components.yaml &&
      _hpalab_ctl patch deployment metrics-server -n kube-system --type=json \
        -p='[{"op":"add","path":"/spec/template/spec/containers/0/args/-","value":"--kubelet-insecure-tls"}]' &&
      _hpalab_ctl rollout status deployment/metrics-server -n kube-system --timeout=120s &&
      for _i in $(seq 1 60); do
        if _hpalab_ctl get --raw /apis/metrics.k8s.io/v1beta1/nodes 2>/dev/null | grep -q '"usage"' &&
           _hpalab_ctl top nodes >/dev/null 2>&1; then
          break
        fi
        sleep 2
      done &&
      _hpalab_ctl get --raw /apis/metrics.k8s.io/v1beta1/nodes | grep -q '"usage"' &&
      hpalab_top=$(_hpalab_ctl top nodes) && [[ $hpalab_top == *"CPU(cores)"* ]] && printf '%s\n' "$hpalab_top" &&
      _hpalab_ctl version &&
      HPALAB_READY=true &&
      unset hpalab_top && unset -f _hpalab_ctl &&
      printf 'Practice place ready: %s in %s\n' "$HPALAB_CLUSTER" "$HPALAB_DIR" ||
      { unset hpalab_top; unset -f _hpalab_ctl; echo "Setup failed. Run the Cleanup block, then run Setup again." >&2; false; }
  fi
fi
```

**Lesson advice.** Continue only after Setup prints `Server Version: v1.37.0`, a node CPU/memory row from `top nodes`, and `Practice place ready:`. If Setup fails at any point, run the [Cleanup](#cleanup) block once to remove any partial cluster and temporary folder on the recorded Docker daemon, then run Setup again.

### Task 1: Verify the Metrics API and Preview an HPA Manifest

**Goal:** In namespace `hpa-lab`, verify that `/apis/metrics.k8s.io/v1beta1/nodes` (the API version HPA reads) and `top nodes` both return usage samples. Create Deployment `web` using `nginx:alpine` with 2 replicas, requests `cpu=100m,memory=128Mi`, and limits `cpu=200m,memory=256Mi`, wait for its rollout, and save a client-side HPA preview (`min=2`, `max=10`, `--cpu=80%`) to `$HPALAB_DIR/web-hpa-preview.yaml` without creating a live HPA yet.

<details>
<summary>Hint</summary>

Use `hpalab get --raw /apis/metrics.k8s.io/v1beta1/nodes` and `hpalab top nodes` to check the metrics pipeline. Create `deployment/web` and wait for its rollout *before* running `hpalab -n hpa-lab autoscale deployment web ... --dry-run=client -o yaml`, because `kubectl autoscale` validates the target workload's `scale` subresource even in client dry-run mode.

</details>

<details>
<summary>Reference commands</summary>

```bash
hpalab get --raw /apis/metrics.k8s.io/v1beta1/nodes | grep -q '"usage"' &&
  hpalab top nodes &&
  hpalab -n hpa-lab create deployment web --image=nginx:alpine --replicas=2 &&
  hpalab -n hpa-lab set resources deployment web --requests=cpu=100m,memory=128Mi --limits=cpu=200m,memory=256Mi &&
  hpalab -n hpa-lab rollout status deployment/web --timeout=120s &&
  hpalab -n hpa-lab autoscale deployment web --min=2 --max=10 --cpu=80% --dry-run=client -o yaml > "${HPALAB_DIR:?run Setup}/web-hpa-preview.yaml" &&
  cat "${HPALAB_DIR:?run Setup}/web-hpa-preview.yaml"
```

</details>

**Check:** confirms the `v1beta1` metrics endpoint, `Deployment/web` requests and readiness, the exact `autoscaling/v2` CPU preview fields (`scaleTargetRef`, bounds `2/10`, single `cpu` `Utilization` `80%` metric), and that no live HPA `web` exists yet.

```bash
hpalab get --raw /apis/metrics.k8s.io/v1beta1/nodes | grep -q '"usage"' &&
  top_out=$(hpalab top nodes) && [[ $top_out == *"CPU(cores)"* ]] &&
  web_state=$(hpalab -n hpa-lab get deployment web -o jsonpath='{.status.readyReplicas}|{.spec.template.spec.containers[0].resources.requests.cpu}|{.spec.template.spec.containers[0].resources.requests.memory}|{.spec.template.spec.containers[0].resources.limits.cpu}|{.spec.template.spec.containers[0].resources.limits.memory}') &&
  [[ $web_state == "2|100m|128Mi|200m|256Mi" ]] &&
  preview_spec=$(hpalab -n hpa-lab create --dry-run=client -f "${HPALAB_DIR:?run Setup}/web-hpa-preview.yaml" -o jsonpath='{.apiVersion}|{.kind}|{.metadata.name}|{.spec.scaleTargetRef.kind}|{.spec.scaleTargetRef.name}|{.spec.minReplicas}|{.spec.maxReplicas}|{range .spec.metrics[*]}{.type}:{.resource.name}:{.resource.target.type}:{.resource.target.averageUtilization};{end}') &&
  [[ $preview_spec == "autoscaling/v2|HorizontalPodAutoscaler|web|Deployment|web|2|10|Resource:cpu:Utilization:80;" ]] &&
  live_hpa=$(hpalab -n hpa-lab get hpa web --ignore-not-found -o name) &&
  [[ -z $live_hpa ]] &&
  printf 'Task 1 check passed: metrics v1beta1 active, Deployment web ready, exact HPA preview saved.\n'
```

### Task 2: Create a Live CPU HPA and Verify Numeric Metrics

**Goal:** Attach a live HPA named `web` to `Deployment/web` in `hpa-lab` with `min=2`, `max=10`, and `--cpu=80%`. Wait until `ScalingActive=True`, then verify the namespaced `v1beta1` PodMetrics endpoint HPA actually queries (`/apis/metrics.k8s.io/v1beta1/namespaces/hpa-lab/pods`) and compare `get hpa web` with `top pods -l app=web`.

<details>
<summary>Hint</summary>

Run `hpalab -n hpa-lab autoscale deployment web --min=2 --max=10 --cpu=80%`, wait with `hpalab -n hpa-lab wait --for=condition=ScalingActive hpa/web --timeout=120s`, check `hpalab get --raw /apis/metrics.k8s.io/v1beta1/namespaces/hpa-lab/pods`, and inspect `get hpa web` alongside `top pods -l app=web`. Idle nginx should report a low numeric percentage such as `cpu: 0%/80%` or a few percent (a valid numeric reading, not `<unknown>`).

</details>

<details>
<summary>Reference commands</summary>

```bash
hpalab -n hpa-lab autoscale deployment web --min=2 --max=10 --cpu=80% &&
  hpalab -n hpa-lab wait --for=condition=ScalingActive hpa/web --timeout=120s &&
  hpalab get --raw /apis/metrics.k8s.io/v1beta1/namespaces/hpa-lab/pods | grep -q '"web-' &&
  hpalab -n hpa-lab get hpa web &&
  hpalab -n hpa-lab top pods -l app=web
```

</details>

**Check:** confirms `hpa/web` targets `Deployment/web` on `cpu` with bounds `2/10`, target `80%`, `AbleToScale=True`, `ScalingActive=True`, a numeric current CPU percentage, `v1beta1` PodMetrics samples for `web` in `hpa-lab`, and `top pods` rows for `web`.

```bash
hpa_spec=$(hpalab -n hpa-lab get hpa web -o jsonpath='{.spec.scaleTargetRef.name}/{.spec.metrics[0].resource.name}/{.spec.minReplicas}/{.spec.maxReplicas}/{.spec.metrics[0].resource.target.averageUtilization}') &&
  hpa_conds=$(hpalab -n hpa-lab get hpa web -o jsonpath='{.status.conditions[?(@.type=="AbleToScale")].status}/{.status.conditions[?(@.type=="ScalingActive")].status}') &&
  hpa_cpu=$(hpalab -n hpa-lab get hpa web -o jsonpath='{.status.currentMetrics[?(@.resource.name=="cpu")].resource.current.averageUtilization}') &&
  pod_v1b1=$(hpalab get --raw /apis/metrics.k8s.io/v1beta1/namespaces/hpa-lab/pods) &&
  pod_top=$(hpalab -n hpa-lab top pods -l app=web) &&
  [[ $hpa_spec == "web/cpu/2/10/80" && $hpa_conds == "True/True" && $hpa_cpu =~ ^[0-9]+$ && $pod_v1b1 == *'"web-'* && $pod_v1b1 == *'"usage"'* && $pod_top == *"web-"* ]] &&
  printf 'Task 2 check passed: hpa/web active with numeric CPU (%s%%) and v1beta1 PodMetrics.\n' "$hpa_cpu"
```

### Task 3: Replace with a Multi-Metric `autoscaling/v2` HPA and Per-HPA Tolerance

**Goal:** Delete `hpa/web` first so two HPAs never select the same Pods. Create a declarative `autoscaling/v2` HPA named `web-hpa` in `hpa-lab` targeting `Deployment/web` (`minReplicas: 2`, `maxReplicas: 10`) with three metrics—CPU utilization `80%`, memory utilization `85%`, and a custom `Pods` metric `packets-per-second` (`AverageValue: 1k`)—plus a `behavior` section setting `scaleUp.tolerance: 0.05` and `scaleDown.stabilizationWindowSeconds: 120`. Wait for CPU utilization to populate and describe `web-hpa`.

Before opening the commands, predict what `kubectl describe hpa web-hpa` will report for the third metric when no custom metrics adapter is installed.

<details>
<summary>Hint</summary>

Deleting `hpa/web` first avoids `AmbiguousSelector`. Without a custom metrics adapter, HPA still computes numeric CPU and memory values while emitting a `FailedGetPodsMetric` warning for `packets-per-second`. Wait on `jsonpath={.status.currentMetrics[?(@.resource.name=="cpu")].resource.current.averageUtilization}`. Note that `kubectl describe hpa` omits `tolerance` from its `Behavior:` section; inspect `behavior.scaleUp.tolerance` with JSONPath or `-o yaml`, where Kubernetes returns `50m` because it stores `0.05` as a `Quantity`.

</details>

<details>
<summary>Reference commands</summary>

```bash
hpalab -n hpa-lab delete hpa web &&
  hpalab -n hpa-lab create -f - <<'YAML' &&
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
YAML
  hpalab -n hpa-lab wait --for='jsonpath={.status.currentMetrics[?(@.resource.name=="cpu")].resource.current.averageUtilization}' hpa/web-hpa --timeout=120s &&
  hpalab -n hpa-lab describe hpa web-hpa
```

</details>

**Check:** confirms `web-hpa` is the sole HPA in `hpa-lab`, targets `Deployment/web` with bounds `2/10` and targets `80%` CPU / `85%` memory / `1k` `packets-per-second`, reports numeric CPU and memory percentages, sets Kubernetes {{exam-version cka}} `behavior` fields (`tolerance` and `stabilizationWindowSeconds`), and shows `FailedGetPodsMetric` for `packets-per-second` in `describe`.

```bash
hpa_names=$(hpalab -n hpa-lab get hpa -o name) &&
  w_spec=$(hpalab -n hpa-lab get hpa web-hpa -o jsonpath='{.spec.scaleTargetRef.name}/{.spec.minReplicas}/{.spec.maxReplicas}/{.spec.metrics[?(@.resource.name=="cpu")].resource.target.averageUtilization}/{.spec.metrics[?(@.resource.name=="memory")].resource.target.averageUtilization}/{.spec.metrics[?(@.type=="Pods")].pods.metric.name}/{.spec.metrics[?(@.type=="Pods")].pods.target.averageValue}') &&
  res_vals=$(hpalab -n hpa-lab get hpa web-hpa -o jsonpath='{.status.currentMetrics[?(@.resource.name=="cpu")].resource.current.averageUtilization}/{.status.currentMetrics[?(@.resource.name=="memory")].resource.current.averageUtilization}') &&
  tol=$(hpalab -n hpa-lab get hpa web-hpa -o jsonpath='{.spec.behavior.scaleUp.tolerance}') &&
  stab=$(hpalab -n hpa-lab get hpa web-hpa -o jsonpath='{.spec.behavior.scaleDown.stabilizationWindowSeconds}') &&
  desc=$(hpalab -n hpa-lab describe hpa web-hpa) &&
  [[ $hpa_names == "horizontalpodautoscaler.autoscaling/web-hpa" && $w_spec == "web/2/10/80/85/packets-per-second/1k" && $res_vals =~ ^[0-9]+/[0-9]+$ && ($tol == "50m" || $tol == "0.05") && $stab == "120" && $desc == *"FailedGetPodsMetric"* && $desc == *"packets-per-second"* ]] &&
  printf 'Task 3 check passed: web-hpa bounds 2/10, targets 80%%/85%%/1k, numeric CPU/memory (%s), tolerance=%s, stabilization=%ss, and expected FailedGetPodsMetric.\n' "$res_vals" "$tol" "$stab"
```

### Task 4: Load Test `web`, Observe Stabilization, and Clean Up `web`

**Goal:** Delete `hpa/web-hpa`, scale `Deployment/web` to 1 replica, expose it as Service `web` on port 80, verify Service DNS and HTTP with a retrying `probe` Pod (`busybox:1.36.1`), and attach a fresh HPA named `web-load` (`min=1`, `max=5`, `--cpu=50%`). Start a `load-generator` Pod (`busybox:1.36.1`) sending requests to `http://web`, watch `web-load` for 45 seconds until HPA scales above the 1-replica baseline, and inspect `SuccessfulRescale` events for its UID. Then stop `load-generator`, watch 45 seconds more until fresh post-load CPU falls below target while `ScaleDownStabilized` holds the higher replica count, and finally delete `hpa/web-load`, `svc/web`, `pod/probe`, and `deployment/web` so `hpa-lab` is clean for Task 5.

<details>
<summary>Hint</summary>

Using a fresh HPA name (`web-load`) keeps earlier recommendations out of this test. A newly created Service can take a few seconds before CoreDNS and kube-proxy propagate endpoints, so retry the `probe` Pod's `wget -T 5 http://web` call. Each `hpalab_watch 45s ... -w` runs `timeout --verbose 45s` and exits 124 after 45 seconds—that timeout is expected. If one BusyBox loop keeps CPU below `50%` on a fast host, start one extra bounded generator (`hpalab -n hpa-lab run load-generator-2 --image=busybox:1.36.1 --restart=Never --command -- sh -c 'while true; do wget -qO /dev/null -T 5 http://web; done'`), watch 45 seconds more, and delete both load Pods when stopping load.

</details>

<details>
<summary>Reference commands (part 1: start load and observe scale-up)</summary>

First replace `web-hpa` with `web-load`, verify `http://web`, start `load-generator`, watch for 45 seconds (expect timeout exit 124), wait up to 60 seconds more if needed for scale-up above 1 replica, and inspect `SuccessfulRescale` events:

```bash
hpalab -n hpa-lab delete hpa web-hpa &&
  hpalab -n hpa-lab scale deployment web --replicas=1 &&
  hpalab -n hpa-lab expose deployment web --port=80 &&
  hpalab -n hpa-lab rollout status deployment/web --timeout=120s &&
  hpalab -n hpa-lab run probe --image=busybox:1.36.1 --restart=Never --command -- \
    sh -c 'for i in 1 2 3 4 5 6; do wget -qO- -T 5 http://web && exit 0; sleep 2; done; exit 1' &&
  (hpalab -n hpa-lab wait --for=jsonpath='{.status.phase}'=Succeeded pod/probe --timeout=60s || { hpalab -n hpa-lab logs probe; false; }) &&
  hpalab -n hpa-lab logs probe | grep 'Welcome to nginx!' &&
  hpalab -n hpa-lab autoscale deployment web --name=web-load --min=1 --max=5 --cpu=50% &&
  hpalab -n hpa-lab wait --for=condition=ScalingActive hpa/web-load --timeout=120s &&
  hpalab -n hpa-lab run load-generator --image=busybox:1.36.1 --restart=Never --command -- \
    sh -c 'while true; do wget -qO /dev/null -T 5 http://web; done' &&
  hpalab -n hpa-lab wait --for=condition=Ready pod/load-generator --timeout=120s
hpalab_watch 45s -n hpa-lab get hpa web-load -w
for _i in $(seq 1 12); do
  t4_d=$(hpalab -n hpa-lab get hpa web-load -o jsonpath='{.status.desiredReplicas}') &&
    t4_r=$(hpalab -n hpa-lab get deployment web -o jsonpath='{.status.readyReplicas}') &&
    [[ $t4_d =~ ^[0-9]+$ && $t4_r =~ ^[0-9]+$ && $t4_d -gt 1 && $t4_r -gt 1 ]] && break
  sleep 5
done &&
  [[ ${t4_d:-} =~ ^[0-9]+$ && ${t4_r:-} =~ ^[0-9]+$ && $t4_d -gt 1 && $t4_r -gt 1 ]] &&
  t4_uid=$(hpalab -n hpa-lab get hpa web-load -o jsonpath='{.metadata.uid}') &&
  hpalab -n hpa-lab get events --field-selector "involvedObject.uid=${t4_uid},reason=SuccessfulRescale"
```

</details>

**Check (scale-up under load):** confirms `web-load` is the sole HPA (`web/cpu/1/5/50`, `AbleToScale=True`, `ScalingActive=True`, numeric CPU), Service `web` exists, `probe` succeeded, `load-generator` is `Running`, both HPA `desiredReplicas` and Deployment `readyReplicas` scaled above the 1-replica baseline, and a `SuccessfulRescale` event (`above target`) exists for `web-load`'s UID.

```bash
t4_hpas=$(hpalab -n hpa-lab get hpa -o name) &&
  t4_spec=$(hpalab -n hpa-lab get hpa web-load -o jsonpath='{.spec.scaleTargetRef.name}/{.spec.metrics[0].resource.name}/{.spec.minReplicas}/{.spec.maxReplicas}/{.spec.metrics[0].resource.target.averageUtilization}') &&
  t4_conds=$(hpalab -n hpa-lab get hpa web-load -o jsonpath='{.status.conditions[?(@.type=="AbleToScale")].status}/{.status.conditions[?(@.type=="ScalingActive")].status}') &&
  t4_cpu=$(hpalab -n hpa-lab get hpa web-load -o jsonpath='{.status.currentMetrics[?(@.resource.name=="cpu")].resource.current.averageUtilization}') &&
  t4_desired=$(hpalab -n hpa-lab get hpa web-load -o jsonpath='{.status.desiredReplicas}') &&
  t4_ready=$(hpalab -n hpa-lab get deployment web -o jsonpath='{.status.readyReplicas}') &&
  t4_uid=$(hpalab -n hpa-lab get hpa web-load -o jsonpath='{.metadata.uid}') &&
  t4_rescale=$(hpalab -n hpa-lab get events --field-selector "involvedObject.uid=${t4_uid},reason=SuccessfulRescale" -o jsonpath='{.items[*].message}') &&
  t4_probe=$(hpalab -n hpa-lab get pod probe -o jsonpath='{.status.phase}') &&
  t4_load=$(hpalab -n hpa-lab get pod load-generator -o jsonpath='{.status.phase}') &&
  hpalab -n hpa-lab get svc web >/dev/null &&
  [[ $t4_hpas == "horizontalpodautoscaler.autoscaling/web-load" && $t4_spec == "web/cpu/1/5/50" && $t4_conds == "True/True" && $t4_cpu =~ ^[0-9]+$ && $t4_desired =~ ^[0-9]+$ && $t4_ready =~ ^[0-9]+$ && $t4_desired -gt 1 && $t4_ready -gt 1 && $t4_rescale == *"above target"* && $t4_probe == "Succeeded" && $t4_load == "Running" ]] &&
  printf 'Task 4 load check passed: web-load scaled above baseline (desired=%s, ready=%s, cpu=%s%%) with SuccessfulRescale.\n' "$t4_desired" "$t4_ready" "$t4_cpu"
```

<details>
<summary>Reference commands (part 2: stop load and observe stabilization)</summary>

Next delete `load-generator`, watch 45 seconds after load stops (expect timeout exit 124), and wait until fresh post-load samples trigger `ScaleDownStabilized`:

```bash
hpalab -n hpa-lab delete pod load-generator --wait=true --timeout=60s
hpalab_watch 45s -n hpa-lab get hpa web-load -w
hpalab -n hpa-lab wait --for='jsonpath={.status.conditions[?(@.type=="AbleToScale")].reason}=ScaleDownStabilized' hpa/web-load --timeout=90s &&
  hpalab -n hpa-lab get hpa web-load
```

</details>

**Check (post-load stabilization):** confirms `load-generator` is gone, fresh CPU fell below the `50%` target, `AbleToScale` reports `True/ScaleDownStabilized`, and `web-load` still holds more than 1 desired and ready replica after its `SuccessfulRescale`.

```bash
t4_left=$(hpalab -n hpa-lab get pod load-generator --ignore-not-found -o name) &&
  t4_spec=$(hpalab -n hpa-lab get hpa web-load -o jsonpath='{.spec.scaleTargetRef.name}/{.spec.metrics[0].resource.name}/{.spec.minReplicas}/{.spec.maxReplicas}/{.spec.metrics[0].resource.target.averageUtilization}') &&
  t4_conds=$(hpalab -n hpa-lab get hpa web-load -o jsonpath='{.status.conditions[?(@.type=="AbleToScale")].status}/{.status.conditions[?(@.type=="AbleToScale")].reason}/{.status.conditions[?(@.type=="ScalingActive")].status}') &&
  t4_cpu=$(hpalab -n hpa-lab get hpa web-load -o jsonpath='{.status.currentMetrics[?(@.resource.name=="cpu")].resource.current.averageUtilization}') &&
  t4_desired=$(hpalab -n hpa-lab get hpa web-load -o jsonpath='{.status.desiredReplicas}') &&
  t4_ready=$(hpalab -n hpa-lab get deployment web -o jsonpath='{.status.readyReplicas}') &&
  t4_uid=$(hpalab -n hpa-lab get hpa web-load -o jsonpath='{.metadata.uid}') &&
  t4_rescale=$(hpalab -n hpa-lab get events --field-selector "involvedObject.uid=${t4_uid},reason=SuccessfulRescale" -o jsonpath='{.items[*].message}') &&
  [[ -z $t4_left && $t4_spec == "web/cpu/1/5/50" && $t4_conds == "True/ScaleDownStabilized/True" && $t4_cpu =~ ^[0-9]+$ && $t4_cpu -lt 50 && $t4_desired =~ ^[0-9]+$ && $t4_ready =~ ^[0-9]+$ && $t4_desired -gt 1 && $t4_ready -gt 1 && $t4_rescale == *"above target"* ]] &&
  printf 'Task 4 stabilization check passed: CPU fell below target (%s%%) while ScaleDownStabilized held %s ready replicas.\n' "$t4_cpu" "$t4_ready"
```

<details>
<summary>Reference commands (part 3: clean up web resources)</summary>

Clean up the `web` workload before Task 5:

```bash
hpalab -n hpa-lab delete hpa web-load &&
  hpalab -n hpa-lab delete svc web &&
  hpalab -n hpa-lab delete pod probe &&
  hpalab -n hpa-lab delete deployment web --wait=true --timeout=60s
```

</details>

**Check (after cleanup):** confirms `load-generator`, `probe`, `hpa/web-hpa`, `hpa/web-load`, `svc/web`, and `deployment/web` are all removed from `hpa-lab`.

```bash
leftover=$(hpalab -n hpa-lab get deployment/web svc/web hpa/web-hpa hpa/web-load pod/load-generator pod/probe --ignore-not-found -o name) &&
  [[ -z $leftover ]] &&
  printf 'Task 4 cleanup check passed: web resources removed from hpa-lab.\n'
```

### Task 5: Resize a Running Pod In-Place Without Restart

**Goal:** Create a `Guaranteed` QoS Pod named `resize-demo` in `hpa-lab` using `nginx:alpine` with `cpu: 100m` and `memory: 64Mi` for both requests and limits, and `resizePolicy` setting `cpu` to `NotRequired` and `memory` to `RestartContainer`. Wait until it is `Ready`, verify the `100m` baseline and record its Pod UID, then raise both its CPU request and CPU limit in-place to `150m` via `--subresource=resize` and prove the **same** Pod actuated `150m` with `0` restarts.

<details>
<summary>Hint</summary>

Run the baseline Check right after `resize-demo` becomes `Ready` so `HPALAB_RESIZE_UID` captures its live UID at `100m` CPU. A `Guaranteed` Pod must keep `requests == limits` for both CPU and memory after resizing, so patch both `requests.cpu` and `limits.cpu` together with `hpalab -n hpa-lab patch pod resize-demo --subresource=resize --patch '...'`. Because `cpu` uses `restartPolicy: NotRequired`, `restartCount` should remain `0` and the Pod UID should stay unchanged.

</details>

<details>
<summary>Reference commands (part 1: create resize-demo at 100m CPU)</summary>

```bash
hpalab -n hpa-lab create -f - <<'YAML' &&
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
      requests:
        cpu: 100m
        memory: 64Mi
      limits:
        cpu: 100m
        memory: 64Mi
YAML
  hpalab -n hpa-lab wait --for=condition=Ready pod/resize-demo --timeout=120s
```

</details>

**Check (baseline, before resize):** read-only check confirming `resize-demo` is running with actuated `100m` CPU, `64Mi` memory, `Guaranteed` QoS, `0` restarts, and the expected `resizePolicy`, and recording its live UID in `HPALAB_RESIZE_UID` so the post-resize check can verify the same Pod changed in place.

```bash
resize_base=$(hpalab -n hpa-lab get pod resize-demo -o jsonpath='{.metadata.uid}|{.status.qosClass}|{.status.containerStatuses[0].resources.requests.cpu}|{.status.containerStatuses[0].resources.limits.cpu}|{.status.containerStatuses[0].resources.requests.memory}|{.status.containerStatuses[0].resources.limits.memory}|{.status.containerStatuses[0].restartCount}') &&
  resize_pol=$(hpalab -n hpa-lab get pod resize-demo -o jsonpath='{.spec.containers[0].resizePolicy[?(@.resourceName=="cpu")].restartPolicy}|{.spec.containers[0].resizePolicy[?(@.resourceName=="memory")].restartPolicy}') &&
  resize_uid=${resize_base%%|*} &&
  resize_rest=${resize_base#*|} &&
  [[ -n $resize_uid && $resize_rest == "Guaranteed|100m|100m|64Mi|64Mi|0" && $resize_pol == "NotRequired|RestartContainer" ]] &&
  HPALAB_RESIZE_UID=$resize_uid &&
  printf 'Task 5 baseline check passed: resize-demo (%s) running at 100m CPU (64Mi memory, Guaranteed, 0 restarts).\n' "$HPALAB_RESIZE_UID"
```

<details>
<summary>Reference commands (part 2: resize in-place to 150m CPU)</summary>

```bash
hpalab -n hpa-lab patch pod resize-demo --subresource=resize \
  --patch '{"spec":{"containers":[{"name":"web","resources":{"requests":{"cpu":"150m"},"limits":{"cpu":"150m"}}}]}}' &&
  hpalab -n hpa-lab wait --for='jsonpath={.status.containerStatuses[0].resources.requests.cpu}=150m' pod/resize-demo --timeout=60s &&
  hpalab -n hpa-lab get pod resize-demo -o jsonpath='uid={.metadata.uid} qos={.status.qosClass} cpu_req={.status.containerStatuses[0].resources.requests.cpu} cpu_lim={.status.containerStatuses[0].resources.limits.cpu} restarts={.status.containerStatuses[0].restartCount}{"\n"}'
```

</details>

**Check (after resize):** read-only check confirming the **same** Pod UID captured in `HPALAB_RESIZE_UID` now reports actuated `150m` CPU and `64Mi` memory requests and limits with `restartCount=0`, `Guaranteed` QoS, and the expected `resizePolicy` (`resize-demo` stays available for inspection until Cleanup).

```bash
resize_state=$(hpalab -n hpa-lab get pod resize-demo -o jsonpath='{.metadata.uid}|{.status.qosClass}|{.status.containerStatuses[0].resources.requests.cpu}|{.status.containerStatuses[0].resources.limits.cpu}|{.status.containerStatuses[0].resources.requests.memory}|{.status.containerStatuses[0].resources.limits.memory}|{.status.containerStatuses[0].restartCount}') &&
  resize_pol=$(hpalab -n hpa-lab get pod resize-demo -o jsonpath='{.spec.containers[0].resizePolicy[?(@.resourceName=="cpu")].restartPolicy}|{.spec.containers[0].resizePolicy[?(@.resourceName=="memory")].restartPolicy}') &&
  [[ -n ${HPALAB_RESIZE_UID:-} && $resize_state == "${HPALAB_RESIZE_UID}|Guaranteed|150m|150m|64Mi|64Mi|0" && $resize_pol == "NotRequired|RestartContainer" ]] &&
  printf 'Task 5 check passed: same Pod %s resized in-place from 100m to 150m CPU (64Mi memory, Guaranteed, 0 restarts).\n' "$HPALAB_RESIZE_UID"
```

### Task 6: Challenge — Auto-Scale `challenge-web` End to End

**Goal:** Design a cautious autoscaling rollout (observable success measure + rollback path), then deploy `challenge-web` in `hpa-lab` starting at 2 replicas (`nginx:alpine`, requests `cpu=50m,memory=64Mi`, limits `cpu=100m,memory=128Mi`). Starting at 2 replicas ensures any replica increase comes from load rather than a `minReplicas` correction. Expose port 80, verify DNS and HTTP reachability with a retrying `challenge-probe` Pod (`busybox:1.36.1`), attach HPA `challenge-web` (`min=2`, `max=8`, `--cpu=50%`), verify the 2-replica baseline (`AbleToScale=True`, `ScalingActive=True`, numeric CPU), then run a `load` Pod (`busybox:1.36.1`), verify `load` reaches nginx, watch until HPA scales above the 2-replica baseline, compare the load readings against baseline using `describe hpa challenge-web` (`Conditions` and `SuccessfulRescale` events), delete `load`, and watch until fresh post-load CPU falls below target while `ScaleDownStabilized` holds the higher count.

<details>
<summary>Hint</summary>

Start `challenge-web` with `--replicas=2` to match `minReplicas: 2`. Verify `http://challenge-web` with a retrying `challenge-probe` Pod before creating the HPA, wait for `condition=ScalingActive` before generating load, and test `hpalab -n hpa-lab exec load -- wget -qO- http://challenge-web` so you prove the generator can reach nginx. If one BusyBox loop keeps CPU below `50%` on a fast host, start one extra bounded generator (`hpalab -n hpa-lab run load-2 --image=busybox:1.36.1 --restart=Never --command -- sh -c 'while true; do wget -qO /dev/null -T 5 http://challenge-web; done'`), watch 45 seconds more, and delete both load Pods when stopping load. For `cpu: <unknown>/50%`, inspect `v1beta1` PodMetrics, requests, and HPA conditions; if desired replicas rise while Pods stay `Pending`, inspect scheduling events; if no Pod appears, inspect the ReplicaSet for quota errors.

</details>

<details>
<summary>Reference commands (part 1: baseline and HPA)</summary>

Baseline deployment, Service reachability probe, and HPA creation:

```bash
hpalab -n hpa-lab create deployment challenge-web --image=nginx:alpine --replicas=2 &&
  hpalab -n hpa-lab set resources deployment challenge-web --requests=cpu=50m,memory=64Mi --limits=cpu=100m,memory=128Mi &&
  hpalab -n hpa-lab expose deployment challenge-web --port=80 &&
  hpalab -n hpa-lab rollout status deployment/challenge-web --timeout=120s &&
  hpalab -n hpa-lab run challenge-probe --image=busybox:1.36.1 --restart=Never --command -- \
    sh -c 'for i in 1 2 3 4 5 6; do wget -qO- -T 5 http://challenge-web && exit 0; sleep 2; done; exit 1' &&
  (hpalab -n hpa-lab wait --for=jsonpath='{.status.phase}'=Succeeded pod/challenge-probe --timeout=60s || { hpalab -n hpa-lab logs challenge-probe; false; }) &&
  hpalab -n hpa-lab logs challenge-probe | grep 'Welcome to nginx!' &&
  hpalab -n hpa-lab autoscale deployment challenge-web --min=2 --max=8 --cpu=50% &&
  hpalab -n hpa-lab wait --for=condition=ScalingActive hpa/challenge-web --timeout=120s &&
  hpalab -n hpa-lab get hpa challenge-web &&
  hpalab -n hpa-lab top pods -l app=challenge-web
```

</details>

**Check (baseline, before load):** confirms `challenge-web` has 2 ready replicas with the expected requests and limits, Service `challenge-web` exists, `challenge-probe` succeeded, and `hpa/challenge-web` targets `Deployment/challenge-web` on `cpu` (`2/8`, `50%`, `AbleToScale=True`, `ScalingActive=True`, numeric CPU).

```bash
c_base=$(hpalab -n hpa-lab get deployment challenge-web -o jsonpath='{.status.readyReplicas}|{.spec.template.spec.containers[0].resources.requests.cpu}|{.spec.template.spec.containers[0].resources.requests.memory}|{.spec.template.spec.containers[0].resources.limits.cpu}|{.spec.template.spec.containers[0].resources.limits.memory}') &&
  c_spec=$(hpalab -n hpa-lab get hpa challenge-web -o jsonpath='{.spec.scaleTargetRef.name}/{.spec.metrics[0].resource.name}/{.spec.minReplicas}/{.spec.maxReplicas}/{.spec.metrics[0].resource.target.averageUtilization}') &&
  c_conds=$(hpalab -n hpa-lab get hpa challenge-web -o jsonpath='{.status.conditions[?(@.type=="AbleToScale")].status}/{.status.conditions[?(@.type=="ScalingActive")].status}') &&
  c_cpu=$(hpalab -n hpa-lab get hpa challenge-web -o jsonpath='{.status.currentMetrics[?(@.resource.name=="cpu")].resource.current.averageUtilization}') &&
  c_probe=$(hpalab -n hpa-lab get pod challenge-probe -o jsonpath='{.status.phase}') &&
  hpalab -n hpa-lab get svc challenge-web >/dev/null &&
  [[ $c_base == "2|50m|64Mi|100m|128Mi" && $c_spec == "challenge-web/cpu/2/8/50" && $c_conds == "True/True" && $c_cpu =~ ^[0-9]+$ && $c_probe == "Succeeded" ]] &&
  printf 'Task 6 baseline check passed: challenge-web ready at 2 replicas (cpu=%s%%), challenge-probe succeeded.\n' "$c_cpu"
```

<details>
<summary>Reference commands (part 2: generate load, watch scale-up, and inspect describe)</summary>

Generate load, verify connectivity, watch for 45 seconds (expect timeout exit 124), wait up to 60 seconds more if needed for scale-up above the 2-replica baseline, and inspect `describe`:

```bash
hpalab -n hpa-lab run load --image=busybox:1.36.1 --restart=Never --command -- \
  sh -c 'while true; do wget -qO /dev/null -T 5 http://challenge-web; done' &&
  hpalab -n hpa-lab wait --for=condition=Ready pod/load --timeout=120s &&
  hpalab -n hpa-lab exec load -- wget -qO- http://challenge-web
hpalab_watch 45s -n hpa-lab get hpa challenge-web -w
for _i in $(seq 1 12); do
  c_d=$(hpalab -n hpa-lab get hpa challenge-web -o jsonpath='{.status.desiredReplicas}') &&
    c_r=$(hpalab -n hpa-lab get deployment challenge-web -o jsonpath='{.status.readyReplicas}') &&
    [[ $c_d =~ ^[0-9]+$ && $c_r =~ ^[0-9]+$ && $c_d -gt 2 && $c_r -gt 2 ]] && break
  sleep 5
done &&
  [[ ${c_d:-} =~ ^[0-9]+$ && ${c_r:-} =~ ^[0-9]+$ && $c_d -gt 2 && $c_r -gt 2 ]] &&
  hpalab -n hpa-lab describe hpa challenge-web
```

</details>

**Check (scale-up under load):** confirms `load` is `Running`, `hpa/challenge-web` remains active with `challenge-web/cpu/2/8/50` and numeric CPU, both HPA `desiredReplicas` and Deployment `readyReplicas` grew above the 2-replica baseline, and a `SuccessfulRescale` event (`above target`) exists for `challenge-web`'s UID.

```bash
c_load=$(hpalab -n hpa-lab get pod load -o jsonpath='{.status.phase}') &&
  c_spec=$(hpalab -n hpa-lab get hpa challenge-web -o jsonpath='{.spec.scaleTargetRef.name}/{.spec.metrics[0].resource.name}/{.spec.minReplicas}/{.spec.maxReplicas}/{.spec.metrics[0].resource.target.averageUtilization}') &&
  c_conds=$(hpalab -n hpa-lab get hpa challenge-web -o jsonpath='{.status.conditions[?(@.type=="AbleToScale")].status}/{.status.conditions[?(@.type=="ScalingActive")].status}') &&
  c_cpu=$(hpalab -n hpa-lab get hpa challenge-web -o jsonpath='{.status.currentMetrics[?(@.resource.name=="cpu")].resource.current.averageUtilization}') &&
  c_desired=$(hpalab -n hpa-lab get hpa challenge-web -o jsonpath='{.status.desiredReplicas}') &&
  c_ready=$(hpalab -n hpa-lab get deployment challenge-web -o jsonpath='{.status.readyReplicas}') &&
  c_uid=$(hpalab -n hpa-lab get hpa challenge-web -o jsonpath='{.metadata.uid}') &&
  c_rescale=$(hpalab -n hpa-lab get events --field-selector "involvedObject.uid=${c_uid},reason=SuccessfulRescale" -o jsonpath='{.items[*].message}') &&
  [[ $c_load == "Running" && $c_spec == "challenge-web/cpu/2/8/50" && $c_conds == "True/True" && $c_cpu =~ ^[0-9]+$ && $c_desired =~ ^[0-9]+$ && $c_ready =~ ^[0-9]+$ && $c_desired -gt 2 && $c_ready -gt 2 && $c_rescale == *"above target"* ]] &&
  printf 'Task 6 load check passed: challenge-web scaled above baseline (desired=%s, ready=%s, cpu=%s%%) with SuccessfulRescale.\n' "$c_desired" "$c_ready" "$c_cpu"
```

<details>
<summary>Reference commands (part 3: stop load and watch stabilization)</summary>

Stop `load`, watch 45 seconds of stabilization (expect timeout exit 124), wait until fresh post-load samples trigger `ScaleDownStabilized`, and inspect `describe`:

```bash
hpalab -n hpa-lab delete pod load --wait=true --timeout=60s
hpalab_watch 45s -n hpa-lab get hpa challenge-web -w
hpalab -n hpa-lab wait --for='jsonpath={.status.conditions[?(@.type=="AbleToScale")].reason}=ScaleDownStabilized' hpa/challenge-web --timeout=90s &&
  hpalab -n hpa-lab describe hpa challenge-web
```

</details>

**Check (post-load stabilization):** confirms `load` is removed, `challenge-probe` succeeded, Service `challenge-web` exists, `hpa/challenge-web` (`challenge-web/cpu/2/8/50`) reports `ScalingActive=True` and `AbleToScale` `True/ScaleDownStabilized`, fresh CPU fell below the `50%` target, and the higher replica count (`> 2` desired and ready) is still held after its `SuccessfulRescale`.

```bash
c_spec=$(hpalab -n hpa-lab get hpa challenge-web -o jsonpath='{.spec.scaleTargetRef.name}/{.spec.metrics[0].resource.name}/{.spec.minReplicas}/{.spec.maxReplicas}/{.spec.metrics[0].resource.target.averageUtilization}') &&
  c_conds=$(hpalab -n hpa-lab get hpa challenge-web -o jsonpath='{.status.conditions[?(@.type=="AbleToScale")].status}/{.status.conditions[?(@.type=="AbleToScale")].reason}/{.status.conditions[?(@.type=="ScalingActive")].status}') &&
  c_cpu=$(hpalab -n hpa-lab get hpa challenge-web -o jsonpath='{.status.currentMetrics[?(@.resource.name=="cpu")].resource.current.averageUtilization}') &&
  c_desired=$(hpalab -n hpa-lab get hpa challenge-web -o jsonpath='{.status.desiredReplicas}') &&
  c_ready=$(hpalab -n hpa-lab get deployment challenge-web -o jsonpath='{.status.readyReplicas}') &&
  c_uid=$(hpalab -n hpa-lab get hpa challenge-web -o jsonpath='{.metadata.uid}') &&
  c_rescale=$(hpalab -n hpa-lab get events --field-selector "involvedObject.uid=${c_uid},reason=SuccessfulRescale" -o jsonpath='{.items[*].message}') &&
  c_probe=$(hpalab -n hpa-lab get pod challenge-probe -o jsonpath='{.status.phase}') &&
  c_load=$(hpalab -n hpa-lab get pod load --ignore-not-found -o name) &&
  hpalab -n hpa-lab get svc challenge-web >/dev/null &&
  [[ $c_spec == "challenge-web/cpu/2/8/50" && $c_conds == "True/ScaleDownStabilized/True" && $c_cpu =~ ^[0-9]+$ && $c_cpu -lt 50 && $c_desired =~ ^[0-9]+$ && $c_ready =~ ^[0-9]+$ && $c_desired -gt 2 && $c_ready -gt 2 && $c_rescale == *"above target"* && $c_probe == "Succeeded" && -z $c_load ]] &&
  printf 'Task 6 post-load check passed: CPU fell below target (%s%%) while ScaleDownStabilized held %s ready replicas.\n' "$c_cpu" "$c_ready"
```

### Prediction and transfer cards

These cards practice the outcomes *Evaluate the HPA replica calculation, stabilization behavior, and scaling velocity limits* and *Diagnose HPA failures*: predict the outcome and first diagnostic check for each case before opening the feedback.

**Card A: A multi-container Pod hides a hot application container.** Each Pod in a Deployment runs an `app` container (request `500m` CPU, using `450m`) and a `log-sidecar` container (request `500m` CPU, using `10m`). A Pod-wide `Resource` CPU HPA targets `60%`. Predict what CPU utilization HPA computes, whether it scales out, and which metric type fixes the blind spot.

<details>
<summary>Feedback for Card A</summary>

For a Pod-wide `Resource` metric without Pod-level requests, HPA sums container usage (`450m + 10m = 460m`) and divides by summed container requests (`500m + 500m = 1000m`), producing `46%`—well below the `60%` target, so the HPA will not scale out even though `app` is at `90%` of its own request. Switching to a `ContainerResource` metric targeting `container: app` measures `app` alone (`450m / 500m = 90%`) and ignores the idle sidecar ([Container resource metrics](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#container-resource-metrics)).

</details>

**Card B: The HPA applies the raw replica formula immediately during a traffic spike.** An administrator expects replica counts to change at the exact moment a traffic spike pushes usage slightly over target, and opens `kubectl describe hpa` looking for controller sync timestamps and default rate policies. Predict what can still delay scaling and what `describe` actually shows.

<details>
<summary>Feedback for Card B</summary>

On Kubernetes {{exam-version cka}}, scale-up stabilization defaults to `0s`, but the sync period (default `15s`), metric scrape lag, tolerance (default `10%` or per-HPA `behavior.scaleUp.tolerance`), bounds, and scale-up rate limits can still delay or limit a rescale. `kubectl describe hpa` prints current and target values, conditions, and event ages; it does not print controller sync timestamps or metric sample timestamps, and it prints a `Behavior:` section only when `spec.behavior` is explicitly set ([HPA describe source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/describe/describe.go)). When `spec.behavior` is omitted (such as after `kubectl autoscale`), API defaulting does not populate the 15-second `Pods`/`Percent` policies—the controller instead caps each scale-up step at a total of `max(2 * currentReplicas, 4)` replicas (for example, `4` total from `2` replicas, rather than adding `4` to reach `6` under a defaulted `behavior` block) ([behavior defaults source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/autoscaling/v2/defaults.go), [HPA controller source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/horizontal.go)).

</details>

**Card C: Manual scale-to-zero vs. HPA scale-to-zero.** An operator manually runs `kubectl scale deployment MY_APP --replicas=0` on a Deployment controlled by a CPU HPA with `minReplicas: 2`. Separately, a queue consumer uses an `External` metric HPA with `minReplicas: 0` and drains its queue to zero. Predict the HPA condition and behavior in each case.

<details>
<summary>Feedback for Card C</summary>

For `MY_APP`, `minReplicas: 2` prevents CPU-driven scale-down to zero, while manually setting the Deployment to `0` triggers implicit maintenance-mode deactivation: HPA sets `ScalingActive=False` with reason `ScalingDisabled` and stops adjusting replicas until an operator scales `MY_APP` back above zero. For the queue consumer on Kubernetes {{exam-version cka}}, `HPAScaleToZero` (Beta, enabled by default) allows `minReplicas: 0` with `External` or `Object` metrics, scales the Deployment to `0`, sets `ScaledToZero=True`, and automatically scales back up when messages arrive ([Scaling to and from zero](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#scaling-to-and-from-zero)).

</details>

**Card D: Scale-down finishes in the same minute the load generator stops.** An engineer terminates synthetic traffic and assumes the Deployment will shrink on the very next 15-second sync—and also assumes replicas can never shrink while the load generator is still running. Predict what actually happens.

<details>
<summary>Feedback for Card D</summary>

The default 300-second scale-down stabilization window is a rolling maximum of past recommendations, not a countdown timer started when traffic stops. Replicas can decrease on the first low reading if no higher recommendation remains in the window, or wait longer if a recent high reading is still inside it. HPA also has no awareness of whether a load generator Pod is running—it can scale down while traffic continues if measured utilization drops low enough and older recommendations expire ([HPA stabilization](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#stabilization-window)).

</details>

**Success Criteria:**

- [ ] Verified `/apis/metrics.k8s.io/v1beta1/nodes`, `top nodes`, and generated a dry-run `autoscaling/v2` preview with exact target and bounds before creating a live HPA.
- [ ] Created a live CPU HPA, verified namespaced `v1beta1` PodMetrics alongside `top pods`, and replaced it with a multi-metric HPA using Kubernetes {{exam-version cka}} `behavior.scaleUp.tolerance`, observing `FailedGetPodsMetric` without `AmbiguousSelector`.
- [ ] Proved Service reachability, observed load-driven scale-up (`SuccessfulRescale`) and post-load `ScaleDownStabilized`, and cleaned up `web` resources before the challenge.
- [ ] Verified `resize-demo`'s `100m` baseline UID and resized that same `Guaranteed` Pod in-place via `--subresource=resize` to `150m` with `0` container restarts.
- [ ] Designed a cautious autoscaling rollout for `challenge-web` with observable success criteria, safe minimums, realistic maximums, and rollback steps; compared load and post-load readings against the 2-replica baseline using HPA conditions and events (`SuccessfulRescale`, `ScaleDownStabilized`); and verified Cleanup removed the practice cluster, its run-owned Docker network, and temporary directory.

### Cleanup

Cleanup deletes this run's kind cluster (removing `hpa-lab`, Metrics Server, and every exercise object—including any partial cluster left by a failed Setup), removes only the run-owned Docker bridge network this run created, and removes the run's private directory under `/tmp`. It verifies that `HPALAB_CLUSTER` matches the suffix of `HPALAB_DIR`, reads the daemon ID recorded in `docker-id`, and refuses to delete unless `command docker info --format '{{.ID}}'` still answers from that exact Docker daemon. It deletes using `--kubeconfig`, verifies `command kind get clusters` and `command docker network ls` succeed and no longer list this run's cluster or network, and writes `docker-id` back if removing the directory fails. Running Cleanup again after it finishes (or after a pre-flight Setup check fails before creating a cluster) prints `Already clean.` and exits `0`.

```bash
hpalab_cleanup() {
  local clusters nets daemon recorded extra expected_cluster cleanup_dir
  if [[ -z ${HPALAB_READY:-} && -z ${HPALAB_CREATED:-} && -z ${HPALAB_CLUSTER:-} && -z ${HPALAB_DIR:-} && -z ${HPALAB_DOCKER_ID:-} ]]; then
    unset hpalab_minor HPALAB_RESIZE_UID
    unset -f hpalab hpalab_watch
    echo "Already clean."
    return 0
  fi
  [[ ${HPALAB_CREATED:-} == true && -n ${HPALAB_CLUSTER:-} && -d ${HPALAB_DIR:-} && ! -L ${HPALAB_DIR:-} && -n ${HPALAB_DOCKER_ID:-} ]] || {
    echo 'This session does not hold a valid lab cluster record; nothing removed.' >&2
    return 1
  }
  expected_cluster=cka-hpalab-$(printf %s "${HPALAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') || return
  if [[ ! $HPALAB_DIR =~ ^/tmp/cka-hpalab\.[[:alnum:]]{8}$ || $HPALAB_CLUSTER != "$expected_cluster" ]]; then
    echo "$HPALAB_DIR and $HPALAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2
    return 1
  fi
  if ! recorded=$(<"$HPALAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$HPALAB_DOCKER_ID" ]]; then
    echo "The daemon record $HPALAB_DIR/docker-id is missing or differs from HPALAB_DOCKER_ID; nothing removed." >&2
    return 1
  fi
  if ! daemon=$(command docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); switch Docker back to it and run hpalab_cleanup again." >&2
    return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker command kind delete cluster --name "${HPALAB_CLUSTER:?run hpalab_cleanup}" --kubeconfig "${HPALAB_DIR:?run Setup}/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker command kind get clusters); then
    echo "Cannot list kind clusters; kept $HPALAB_DIR until deletion of $HPALAB_CLUSTER is confirmed." >&2
    return 1
  fi
  if grep -qx -- "$HPALAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $HPALAB_CLUSTER; run hpalab_cleanup again." >&2
    return 1
  fi
  if ! nets=$(command docker network ls --format '{{.Name}}'); then
    echo "Cannot list Docker networks; kept $HPALAB_DIR until removal of network $HPALAB_CLUSTER is confirmed." >&2
    return 1
  fi
  if grep -Fxq -- "$HPALAB_CLUSTER" <<<"$nets"; then
    command docker network rm -- "${HPALAB_CLUSTER:?run hpalab_cleanup}" >/dev/null || return
    if ! nets=$(command docker network ls --format '{{.Name}}') || grep -Fxq -- "$HPALAB_CLUSTER" <<<"$nets"; then
      echo "Docker still lists network $HPALAB_CLUSTER; run hpalab_cleanup again." >&2
      return 1
    fi
  fi
  cleanup_dir=$HPALAB_DIR
  if [[ -d ${cleanup_dir:?run hpalab_cleanup}/cache ]]; then rm -r -- "${cleanup_dir:?run hpalab_cleanup}/cache" || return; fi
  if [[ -f ${cleanup_dir:?run hpalab_cleanup}/kubeconfig ]]; then rm -- "${cleanup_dir:?run hpalab_cleanup}/kubeconfig" || return; fi
  if [[ -f ${cleanup_dir:?run hpalab_cleanup}/kubeconfig.lock ]]; then rm -- "${cleanup_dir:?run hpalab_cleanup}/kubeconfig.lock" || return; fi
  if [[ -f ${cleanup_dir:?run hpalab_cleanup}/web-hpa-preview.yaml ]]; then rm -- "${cleanup_dir:?run hpalab_cleanup}/web-hpa-preview.yaml" || return; fi
  if ! extra=$(find "$HPALAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print) || [[ -n $extra ]]; then
    echo "Unexpected files remain in $HPALAB_DIR; inspect before retrying Cleanup." >&2
    return 1
  fi
  rm -- "${cleanup_dir:?run hpalab_cleanup}/docker-id" && rmdir -- "${cleanup_dir:?run hpalab_cleanup}" ||
    { (set -C; : "${cleanup_dir:?run hpalab_cleanup}"; printf '%s\n' "$recorded" > "${cleanup_dir:?run hpalab_cleanup}/docker-id"); return 1; }
  printf 'Removed kind cluster %s and %s.\n' "$HPALAB_CLUSTER" "$HPALAB_DIR"
  unset HPALAB_READY HPALAB_CREATED HPALAB_CLUSTER HPALAB_DIR HPALAB_DOCKER_ID HPALAB_RESIZE_UID hpalab_minor
  unset -f hpalab hpalab_watch
}
hpalab_cleanup
```

Expected: kind prints `Deleting cluster "cka-hpalab-..."` followed by `Removed kind cluster cka-hpalab-... and /tmp/cka-hpalab....`. Running the Cleanup block a second time prints `Already clean.`.

If you lose the Bash session before Cleanup finishes, open a fresh Bash shell, restore `HPALAB_DIR` and `HPALAB_CLUSTER` from Setup's output, and read `HPALAB_DOCKER_ID=$(<"$HPALAB_DIR/docker-id")`. Then set `HPALAB_CREATED=true` and run the Cleanup block above. Cleanup checks that `$HPALAB_CLUSTER` matches `$HPALAB_DIR` and that Docker still answers from the daemon recorded in `$HPALAB_DIR/docker-id` before deleting anything.

## Sources

- [Certified Kubernetes Administrator (CKA)](https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/) — CKA exam overview and environment.
- [Horizontal Pod Autoscaling](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/) — HPA algorithm, `ContainerResource`, configurable tolerance (stable in 1.37), `HPAScaleToZero` (beta in 1.37), default behavior, implicit deactivation, and `spec.replicas` migration. <!-- exam-version-literal: example 1.37 -->
- [HorizontalPodAutoscaler v2 API Reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/autoscaling/horizontal-pod-autoscaler-v2/) — `autoscaling/v2` metrics, `behavior`, and `tolerance` Quantity schema.
- [kubectl autoscale Reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_autoscale/) and [kuberc User Preferences](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/kuberc/#disable-kuberc) — `--cpu` and `--memory` utilization/quantity flags, `--dry-run=client`, and `KUBERC=off`.
- [kube-controller-manager Reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-controller-manager/) — default HPA sync period (`15s`), tolerance (`0.1`), downscale stabilization (`5m0s`), CPU initialization period (`5m0s`), and initial readiness delay (`30s`).
- [Vertical Pod Autoscaling](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/vertical-pod-autoscale/) — VPA CRD, Recommender/Updater/Admission Controller architecture, update modes (`Off`, `Initial`, `Recreate`, `InPlaceOrRecreate`, alpha `InPlace`, deprecated `Auto`), and `resourcePolicy`.
- [Resize CPU and Memory Resources assigned to Containers](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/) — stable in-place Pod resize (`/resize` subresource, `resizePolicy`, `PodResizeInProgress`, `PodResizePending`, and QoS immutability).
- [Resource Management for Pods and Containers](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/) — CPU throttling vs. memory OOM kill vs. eviction and Pod-level resource specification.
- [Resource Metrics Pipeline](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/) — cAdvisor, kubelet `/metrics/resource`, Metrics Server, sample-window CPU averaging, and `metrics.k8s.io/v1` graduation to stable in 1.37. <!-- exam-version-literal: example 1.37 -->
- [Node Autoscaling](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/node-autoscaling/) — Node provisioning, consolidation, Cluster Autoscaler vs. Karpenter, and VPA/DaemonSet caution.
- [Metrics Server v0.8.1](https://github.com/kubernetes-sigs/metrics-server/releases/tag/v0.8.1) and [Metrics Server README](https://github.com/kubernetes-sigs/metrics-server/blob/v0.8.1/README.md) — release manifest and testing-only `--kubelet-insecure-tls` flag.
- [kind v0.33.0 Release Notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — pinned `kindest/node:v1.37.0` digest.
- [Prometheus Adapter for Kubernetes Metrics APIs](https://github.com/kubernetes-sigs/prometheus-adapter) — example custom/external metrics adapter.
- [Kubernetes v1.37.0 HPA Controller](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/horizontal.go), [Replica Calculator](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/replica_calculator.go), and [Behavior Defaults](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/autoscaling/v2/defaults.go) — tolerance-before-stabilization order, `AmbiguousSelector`, `FailedRescale`, `FailedUpdateScale`, `ScalingDisabled`, `ScaleDownStabilized`, omitted-behavior legacy cap vs. defaulted velocity policies, missing-sample fallbacks, and Pod-level vs. container request selection. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 HPA Resource Client](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/metrics/client.go), [kubectl autoscale](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/autoscale/autoscale.go), [kubectl describe](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/describe/describe.go), [kubectl top](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/top/top_node.go), and [Table Printer](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go) — `metrics.k8s.io/v1beta1` client, `--cpu-percent` deprecation, conditional `Behavior:` output (omitting `tolerance`), and `cpu:` table formatting. <!-- exam-version-literal: example 1.37 -->
- [Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/), [Pod Disruptions](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/disruptions/), and [Resource Quotas](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/) — `25%` default `maxSurge`, PDB eviction scope, and admission-time quota rejections.

## Next Module

Return to [Part 2 Overview](/k8s/cka/part2-workloads-scheduling/). Next you will use the same workload reasoning to choose the right scheduling and capacity tools during exam-style troubleshooting.
