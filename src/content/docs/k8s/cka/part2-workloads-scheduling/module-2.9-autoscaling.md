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
> **Time to Complete**: 40-50 minutes
>
> **Prerequisites**: Module 2.2 (Deployments), Module 2.5 (Resource Management)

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

Hypothetical scenario: a team runs a checkout API with a fixed replica count of three because that number passed the last load test. On a quiet morning, the Deployment wastes node capacity because the application only needs one or two replicas, but during a promotion the same setting turns into a bottleneck. Requests queue up, CPU climbs, users retry, and the manual response is always late because humans are slower than a control loop that checks current demand continuously.

Autoscaling is Kubernetes' answer to that mismatch between static configuration and moving traffic. A Deployment's `replicas` field is useful when demand is predictable, but most real services face daily cycles, release spikes, batch backlogs, and noisy neighbors. The Horizontal Pod Autoscaler watches metrics, calculates a desired replica count, and updates the workload's scale subresource so the system can add or remove pods without an operator editing YAML every time traffic changes.

The CKA exam expects you to create and troubleshoot HorizontalPodAutoscalers quickly, but the operational skill goes deeper than remembering `kubectl autoscale`. You need to know why an HPA reports `<unknown>`, why missing CPU requests break utilization math, why scale-down often waits even after load stops, and why adding pods may not help a workload that is constrained by memory, a single-writer database, or an exhausted node group. This module teaches the control loops as engineering tools, not magic switches.

The thermostat analogy still helps, provided you do not stretch it too far. A thermostat reads the current temperature, compares it with a target, and turns heating or cooling on within practical limits. HPA reads a workload metric, compares it with a target, and changes replica count within `minReplicas` and `maxReplicas`, but it also has to account for missing data, not-yet-ready pods and stabilization windows. The scheduler can still leave every new Pod Pending.

You will build a small web Deployment, attach an HPA, generate load, watch the autoscaler react, and then use the same reasoning to compare HPA with Vertical Pod Autoscaler and node autoscaling. The goal is not to memorize every controller flag. The goal is to look at a scaling symptom, identify which control loop owns that layer, and make the smallest safe change that improves capacity without creating oscillation.

## Part 1: The Autoscaling Control Loops

Kubernetes autoscaling is easier to reason about when you separate three questions that often get mixed together. The first question is how many pod replicas a workload should run. The second question is how large each pod should be in terms of CPU and memory requests. The third question is whether the cluster has enough nodes to schedule the pods that controllers want to create. HPA, VPA, and node autoscaling each answer a different question.

Horizontal Pod Autoscaler changes the number of replicas for a scalable workload such as a Deployment, ReplicaSet, StatefulSet, or another target that exposes the scale subresource. It is best for horizontally scalable services where another pod is a useful unit of capacity. If a stateless web application has eight identical pods behind a Service, adding four more pods usually increases request-handling capacity, assuming the bottleneck is not a shared database or external dependency.

Vertical Pod Autoscaler changes or recommends CPU and memory requests for individual pods. It is best when the problem is pod sizing rather than replica count, especially for workloads that are hard to shard or where adding replicas changes application semantics. VPA can run in recommendation-only mode first, which is often the safest starting point because it tells you what it would change before it starts evicting or resizing anything.

Node autoscaling changes the number or shape of cluster nodes. It does not make an overloaded application faster by itself, and it does not decide how many replicas your Deployment should have. It reacts when pods can't be scheduled because the cluster lacks allocatable resources, then asks the infrastructure layer for more capacity within the configured limits. HPA can ask for more pods, but node autoscaling determines whether the cluster can make room for them.

Think of these loops as operating on nested boxes. HPA adjusts how many boxes of application work you have. VPA adjusts how big each application box should be. Node autoscaling adjusts how much shelf space the cluster has for all those boxes. The loops complement each other when each one owns a distinct problem, but they become unstable when two loops fight over the same signal.

```text
+---------------- Kubernetes Cluster Capacity ----------------+
|                                                              |
|  Node autoscaling: add or remove nodes when pods fit poorly  |
|                                                              |
|    +---------------- Workload Replica Count ---------------+ |
|    |                                                        | |
|    |  HPA: change how many pods serve the workload          | |
|    |                                                        | |
|    |    +-------------- Individual Pod Size --------------+ | |
|    |    |                                                | | |
|    |    |  VPA: recommend or change CPU/memory requests   | | |
|    |    |                                                | | |
|    |    +------------------------------------------------+ | |
|    +--------------------------------------------------------+ |
|                                                              |
+--------------------------------------------------------------+
```

The CKA usually focuses on HPA because it is part of day-to-day workload administration and has direct `kubectl` support. That exam focus should not tempt you to use HPA for every capacity issue. If the Service can't route traffic evenly, if the application stores local state, or if the bottleneck is a single upstream dependency, adding replicas may only spread the symptom around while increasing cost.

Before you configure autoscaling, write down the saturation signal you actually trust. CPU utilization is common because a resource metrics provider can report it, but it is not always the earliest or most accurate demand signal. Request rate, queue depth, outstanding work items, or packets per second can be better for some systems, but those custom metrics require an adapter that exposes the Kubernetes custom metrics or external metrics API.

**Pause and predict:** if an API is slow because every request waits on a saturated database connection pool, what do you expect an HPA based only on CPU to do? Formulate your operational prediction before opening the explanation.

<details>
<summary>Check your prediction</summary>

A CPU-only HPA may do very little if CPU stays low, or it may add pods that create even more database pressure. Good autoscaling starts with a metric that represents useful work, not merely a metric that happens to be easy to collect.

</details>

Write down which saturation signals reflect genuine user latency before you inspect how the horizontal controller reconciles resource consumption against declared targets.

## Part 2: Horizontal Pod Autoscaler Mechanics

HPA is a controller loop. At a regular sync interval, commonly described as every fifteen seconds by default for the controller manager flag, it reads the target workload, fetches metrics, calculates the desired replica count, applies policy and stabilization rules, and writes the new scale value if a change is needed. That loop is simple in outline, but each step has failure modes that show up directly in `kubectl get hpa` and `kubectl describe hpa`.

For CPU utilization targets, the crucial denominator is the pod's CPU request. Kubernetes can only say that a pod is at fifty percent CPU utilization if it knows the requested CPU amount. A pod using `100m` CPU against a `200m` request is at fifty percent utilization, while the same pod using `100m` against a `50m` request is at two hundred percent utilization. Without a request, that percentage is undefined.

This is why HPA belongs next to resource management in the CKA sequence. A Deployment without resource requests may still run, and the scheduler can still place it using best-effort rules, but a CPU utilization target needs a request. The autoscaler is not measuring "busy" in a human sense. It is comparing observed usage against declared intent, so your requests become part of the scaling contract.

The core formula is `desiredReplicas = ceil(currentReplicas * currentMetricValue / desiredMetricValue)`. If three pods are averaging ninety percent CPU and the target is fifty percent, the raw desired count is `ceil(3 * 90 / 50)`, which becomes six. The controller then clamps that value between `minReplicas` and `maxReplicas`, applies scaling behavior rules, and avoids tiny changes within its tolerance window.

```mermaid
flowchart TD
    Read["1. Read current metric values from metrics-server"] --> Calc["2. Calculate: desired = ceil(current * (actual / target))"]
    Calc -->|"Example: 3 pods at 90% CPU, target 50%<br>desired = ceil(3 * 90/50) = 6"| Clamp["3. Clamp to min/max range"]
    Clamp -->|"min: 2, max: 10 -> result: 6 (within range)"| Scale["4. Scale deployment to 6 replicas"]
    Scale -.->|"Wait 15s (Decision Loop)"| Read
```

The formula explains the shape of most HPA behavior, but it does not mean every metric bump immediately becomes a scale event. Kubernetes also has readiness handling, missing metric handling, scale-up and scale-down policies, and scale-down stabilization. Those guards exist because autoscaling is feedback control, and feedback control can oscillate if it reacts too aggressively to noisy measurements.

Scaling velocity is the part many learners notice only after a load test. HPA can limit how quickly it adds or removes pods, such as adding a bounded number of pods or a bounded percentage of the current replica count per policy period. In the `autoscaling/v2` API, the `behavior` field lets you customize scale-up and scale-down policies, including stabilization windows and policy selection.

Scale-down is deliberately conservative because removing pods too soon can create a loop where new pods start, metrics briefly improve, old load returns, and the workload scales up again. The default scale-down stabilization behavior keeps recent recommendations in mind so the controller does not immediately chase every temporary dip. For production services, this delay can be cheaper than flapping, especially when pods need warm caches, JIT compilation, or connection pools before they handle traffic well.

Custom metrics follow the same high-level idea but use a different metrics API. Instead of asking metrics-server for CPU or memory usage, HPA asks an adapter that serves `custom.metrics.k8s.io` or `external.metrics.k8s.io`. Prometheus Adapter is a common example because it can translate Prometheus queries into Kubernetes metrics API responses, but the important concept is the API boundary, not the brand of monitoring stack.

**Pause and predict:** you set `minReplicas: 2`, `maxReplicas: 10`, and an average CPU target of fifty percent. If four pods are averaging twenty-five percent CPU after a traffic drop, what raw replica count does the formula suggest, and why might the observed adjustment happen later than the math suggests? Formulate your prediction before opening the explanation.

<details>
<summary>Check your prediction</summary>

You should expect a raw recommendation of two, followed by controller behavior that may wait because stabilization is designed to avoid rapid downscaling.

</details>

Review how the control loop handles transient metric dips before you configure manifests and test reconciliation against live cluster metrics.

## Part 3: Creating an HPA Safely

The fastest exam path is imperative: create a Deployment, set resource requests, and run `kubectl autoscale`. The safest production path is usually declarative: write the HPA object, review it, apply it, and keep the configuration in version control. Both paths create the same kind of Kubernetes object, so you should be comfortable reading the YAML even if you create it with a command under exam pressure.

Start with the [practice cluster](#your-practice-place). A successful `kubectl top nodes` confirms node samples. On Kubernetes {{exam-version cka}}, `top` can use `metrics.k8s.io/v1` while the HPA still reads `v1beta1`. Check the API version and the target Pods' samples before blaming the HPA. On a shared cluster, ask the administrator to check the provider and kubelet certificates.

Next create a small workload and give it resource requests. The requests are not only scheduling hints; they are part of the utilization calculation. A low CPU request makes a small amount of CPU look like high utilization, while an inflated request can hide real demand. This is why HPA tuning and resource request tuning should be reviewed together rather than owned by completely separate people.

A new HPA may show `cpu: <unknown>/80%` while it waits for a usable sample. Idle nginx can report `0%`. If the value stays unknown, check requests, Pod readiness, the target reference and HPA events.

Declarative HPA manifests are worth practicing because they expose features that the simple `kubectl autoscale` command can't express. The `autoscaling/v2` API supports multiple metrics, including CPU, memory, pod metrics, object metrics, and external metrics. When multiple metrics are configured, HPA calculates a desired replica count for each metric and chooses the highest recommendation, which protects capacity when one signal sees demand before another.

In the [worked example](#create-and-inspect-an-hpa), CPU and memory are resource metrics. The `packets-per-second` Pod metric needs a custom adapter. Without it, a valid CPU recommendation can still scale up. If both resource metrics recommend fewer replicas, the missing metric blocks scale-down. Check the custom metrics API before relying on it in production.

Monitoring HPA is a combination of status, events, and the target workload. `kubectl get hpa` gives the compact view, `kubectl describe hpa` explains conditions and events, and `kubectl get deployment` shows whether the replica change propagated to the Deployment controller. When a new replica is pending, you then move to scheduler and node-capacity checks rather than staring only at the HPA.

The CKA exam often rewards a disciplined troubleshooting sequence. First confirm the autoscaler exists and points to the intended Deployment. Then confirm metrics are available with `kubectl top`. Then check resource requests on the pod template. Then inspect HPA conditions and events. Finally, if HPA recommends more replicas but pods stay Pending, inspect the scheduler events and node capacity because you have moved from workload autoscaling to cluster capacity.

## Part 4: Load Testing and Interpreting the Result

Try the [load test](#test-web-under-load) with nginx and a BusyBox loop. Predict what happens if each response costs too little CPU to reach the target.

`TARGETS` compares current and desired values. `MINPODS` and `MAXPODS` show the limits. `REPLICAS` shows `status.currentReplicas`, the target's desired count read before the controller writes a new one. It can lag a rescale. Compare it with the Deployment's Ready count.

The success of this test depends on more than the autoscaler object. The Deployment must be ready, the Service name must resolve from the load generator pod, metrics-server must scrape kubelets successfully, and the pod template must contain CPU requests. A failure in any one of those pieces can look like "HPA did not work" unless you trace the full path from load generation to metrics to replica update.

The controller keeps the highest recent recommendation in its rolling scale-down window. Traffic can continue while utilization falls. If the count never rose above the minimum, there is nothing to scale down.

Exercise scenario: suppose your watch shows `web-load   Deployment/web   cpu: 120%/50%   1   5   5   4m`, and users still report timeouts. Raising the CPU target would make scaling less aggressive. Check node capacity, upstream bottlenecks, application logs and whether the maximum was too low for the event.

Another common interpretation error is assuming that more replicas always mean lower latency. If your pods spend most of their time waiting on a shared database, more pods may increase connection pressure and worsen the incident. If your pods are CPU-bound and stateless, more replicas may help quickly. Autoscaling is powerful only when the scaling unit matches the bottleneck.

## Part 5: Vertical Pod Autoscaler and In-Place Resize

Vertical Pod Autoscaler addresses a different operational pain: choosing CPU and memory requests for pods. For the same usage, a smaller request raises the utilization percentage HPA observes while the target stays fixed. Exceeding a memory request increases eviction risk under node memory pressure. A low CPU limit can cause throttling, and exceeding a memory limit can trigger an OOM kill. Too-large requests waste allocatable capacity and can prevent scheduling even when nodes have idle real usage. VPA observes historical usage and recommends or applies better request values.

VPA is especially useful when the workload can't be scaled horizontally in a meaningful way. A single-writer database, a cache that is not configured as a cluster, or a batch job with fixed parallelism may need a larger pod rather than more pods. For those workloads, HPA may create additional replicas that the application can't use safely, while VPA can improve the resource envelope of the existing pods.

The safe way to introduce VPA is to start with recommendations. In recommendation-only mode, VPA tells you target, lower bound, and upper bound values without changing running pods. That mode is valuable because it separates learning from action. You can compare recommendations with current requests, understand peak windows, and decide whether automatic updates would be disruptive.

Kubernetes {{exam-version cka}} supports in-place Pod resize. VPA can use update modes that attempt to resize resources without always forcing a pod restart when the platform and workload support it, falling back to recreation when needed. You still need to treat automatic resizing carefully because not every application responds well to changed CPU or memory limits at runtime.

```yaml
apiVersion: autoscaling.k8s.io/v1
kind: VerticalPodAutoscaler
metadata:
  name: web-vpa
spec:
  targetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: web
  updatePolicy:
    updateMode: "Off"  # Options: Off, Initial, Recreate, InPlaceOrRecreate
```

The example above is intentionally small because VPA details vary by installation and policy. The key fields are `targetRef`, which tells VPA which workload to analyze, and `updatePolicy`, which controls whether recommendations are merely reported or applied. In cautious environments, `Off` is a strong first choice because it produces evidence before it changes workload behavior.

| Scenario | Use |
|----------|-----|
| Stateless web apps | HPA (add more pods) |
| Databases, caches | VPA (bigger pods - can't easily add replicas) |
| Unknown resource needs | VPA in recommend mode first |
| Batch jobs | VPA (right-size the job pods) |
| Nodes out of capacity | Node autoscaling (adds more nodes) |
| Combine both | HPA on custom metrics + VPA on resources |

The table is simple, but the reasoning is what matters. Stateless web apps usually benefit from additional identical pods because Services and load balancers can spread traffic. Databases and caches need application-aware replication, so blindly adding pods can break consistency or do nothing useful. Batch jobs can often benefit from right-sized pods because each job pod needs enough resources to finish efficiently without wasting node capacity.

| Mode | Behavior |
|------|----------|
| `Off` | VPA only recommends and does not change pods, which is safest for auditing. |
| `Initial` | VPA sets resources only when pods are created, leaving already-running pods alone. |
| `Recreate` | VPA evicts and recreates pods with new resources when it applies updates. |
| `InPlaceOrRecreate` | VPA attempts in-place resource updates when possible and falls back to recreate when needed. |

HPA and VPA can be combined, but only if you avoid having both controllers fight over the same resource metric. If HPA scales on CPU utilization and VPA changes CPU requests, then VPA changes the denominator of HPA's calculation. The result can be an unstable loop where VPA increases requests, HPA sees lower utilization and scales down, then fewer pods push utilization back up.

The safer pattern is to let HPA scale on a traffic or work metric while VPA handles CPU and memory right-sizing. For example, an API can scale replicas based on requests per second or queue depth, while VPA recommends CPU and memory requests using observed resource usage. That separation gives each controller a clean signal and prevents one controller's action from invalidating the other controller's measurement.

Which approach would you choose here and why: a single-replica Redis cache that can't be clustered this week needs more memory during peak hours, but a stateless frontend needs more capacity only during traffic bursts? The Redis workload points toward VPA recommendations and careful pod sizing, while the frontend points toward HPA because adding replicas is a meaningful way to serve more requests.

## Part 6: Debugging Autoscaling Failures

Autoscaling failures are usually chain failures, so debugging works best when you follow the chain. Start at the HPA object, then the metrics API, then the target workload's pod template, then the controller events, then the scheduler. Jumping straight to controller flags is rarely necessary for CKA tasks and often wastes time when the issue is a missing CPU request or an absent metrics-server installation.

The first symptom is often `TARGETS: cpu: <unknown>/80%`. That does not mean the HPA object is invalid. It means the controller can't currently compute the metric value for the target. The cause may be a missing resource metrics provider, a failed kubelet scrape, missing pod resource requests, pods not ready long enough to be considered, or a custom metrics adapter that does not expose the named metric.

If the HPA recommends more replicas, check the Deployment's desired count. If it changed, inspect Pending Pods for image pulls, affinity or node capacity. If no Pod appeared, check ReplicaSet events for `FailedCreate`. Quota can reject creation before a Pod exists. A PodDisruptionBudget limits voluntary evictions and leaves new Pod creation alone.

The third symptom is oscillation. If replicas swing up and down during ordinary traffic, examine whether the metric is noisy, the target is too low, scale-down stabilization is too short, startup readiness is misleading, or HPA and VPA are both touching CPU. You may need to smooth the metric at the monitoring layer, use a custom metric closer to actual work, or adjust `behavior` so the controller changes capacity more gradually.

At `maxReplicas`, check current metrics and events before assuming sustained demand. A missing metric can block a decrease, and `FailedRescale` can leave the old count in place. If demand is real, compare the target, requests, application bottlenecks and upstream rate limits.

When describing an HPA, look at Conditions before Events. Conditions summarize whether the HPA can scale, whether it can read metrics, and whether scaling is limited by configuration. Events then give the time-ordered story of rescale operations or metric retrieval failures. Together, they tell you whether to repair metrics, adjust bounds, or debug the workload itself.

For custom metrics, include the adapter in the debugging path. A Prometheus graph proving that a metric exists is not the same as the Kubernetes custom metrics API serving that metric to HPA. You need the adapter's API resource to be discoverable and the metric name, target selector, and permissions to line up with the HPA specification.

For cluster capacity, remember that HPA and node autoscaling are asynchronous loops. HPA may create unschedulable pods, then node autoscaling may need time to provision nodes, and then the scheduler needs to bind the pods. During that window, application capacity may lag behind demand. For known events, pre-scaling `minReplicas` can be more reliable than waiting for a fully reactive chain.

## Patterns & Anti-Patterns

Good autoscaling patterns make the control loop boring. They use metrics that reflect useful work, set bounds that match tested capacity, and provide enough observability for an operator to explain each scale decision. Bad patterns usually come from treating HPA as a magic cost switch, turning it on without requests, or combining controllers without deciding which signal each controller owns.

| Pattern | When to Use | Why It Works | Scaling Considerations |
|---------|-------------|--------------|------------------------|
| CPU HPA with explicit requests | Stateless services where CPU tracks demand | A resource metrics provider supplies usage and requests supply the denominator | Review requests regularly because changing requests changes utilization math. |
| Custom-metric HPA | Queues, gateways, packet processors, or APIs where CPU lags demand | The metric represents work waiting or arriving, so scaling can happen before CPU saturates | Requires a reliable adapter and metric naming discipline. |
| Recommendation-first VPA | Unknown resource needs or workloads sensitive to restarts | Operators can compare recommendations with current requests before automation changes pods | Collect data across peak and quiet periods before trusting automatic updates. |
| Pre-scale for known events | Predictable promotions, launches, migrations, or batch windows | Raising `minReplicas` before demand avoids reactive lag and cold-start pain | Restore normal minimums after the event and document the reason for the temporary change. |

The strongest pattern is to document what each autoscaler is allowed to optimize. For a stateless API, HPA might own request concurrency, VPA might only recommend CPU and memory, and node autoscaling might own unschedulable pods. That division gives responders a shared model during incidents, which matters more than a clever metric when time is short.

| Anti-Pattern | Why It Fails | Better Alternative |
|--------------|--------------|--------------------|
| CPU utilization without a request | The percentage has no denominator | Set a Pod CPU request or requests on each container. A CPU `AverageValue` target uses absolute usage. |
| HPA and VPA both controlling CPU | VPA changes the request denominator while HPA reacts to utilization | Use HPA on custom workload metrics and VPA for CPU or memory recommendations. |
| Tiny `maxReplicas` for critical services | HPA reaches the ceiling during real demand and can't add capacity | Size max values from load tests and node autoscaling limits. |
| Very low CPU target | The workload scales aggressively and may waste capacity or flap | Start with a moderate target and tune from observed latency and utilization. |
| Ignoring Pending pods | HPA appears to scale, but the scheduler can't place new replicas | Check events, quotas, node capacity, affinity, and node autoscaling settings. |
| Treating scale-down delay as a bug | Stabilization is mistaken for controller failure | Explain and tune scale-down behavior rather than forcing immediate churn. |

The most expensive anti-pattern is using autoscaling to hide missing performance work. If every traffic increase requires doubling replicas, the service may have inefficient code, database queries, cache misses, or an external dependency bottleneck. HPA can keep the service alive while you investigate, but it should not become the permanent answer to a problem that belongs in application design.

## Decision Framework

Use this framework when you decide which autoscaling mechanism to apply. Start by identifying the bottleneck, then choose the controller that changes the right layer. If you can't name the bottleneck, do not start by adding automation. Start by collecting metrics and setting resource requests so the system can make meaningful decisions.

```text
Start with the symptom
        |
        v
Is more identical application capacity useful?
        |
    +---+---+
    |       |
   Yes      No
    |       |
    v       v
Use HPA   Is each pod too small or badly requested?
    |       |
    |   +---+---+
    |   |       |
    |  Yes      No
    |   |       |
    |   v       v
    |  Use VPA  Debug app, dependency, or architecture
    |
    v
Can new pods schedule?
        |
    +---+---+
    |       |
   Yes      No
    |       |
    v       v
Tune HPA  Check node autoscaling, quota, and scheduling constraints
```

A decision framework is not a replacement for measurement. It keeps you from making category mistakes. HPA changes replica count, VPA changes pod size, and node autoscaling changes cluster capacity. If the symptom is latency but the cause is a database lock, none of those controllers is the primary fix, although they may reduce impact while you address the root cause.

| Question | If Yes | If No |
|----------|--------|-------|
| Can the workload safely run more identical pods? | Consider HPA. | Consider VPA, application changes, or architecture changes. |
| Does CPU or memory utilization reflect real demand? | Resource metrics may be enough. | Use custom or external metrics closer to work. |
| Are resource requests realistic? | HPA percentages are meaningful. | Fix requests or start with VPA recommendations. |
| Can the cluster schedule new replicas? | HPA changes can become running capacity. | Review node autoscaling, quotas, and scheduling rules. |
| Is demand predictable ahead of time? | Pre-scale `minReplicas` for the event. | Use reactive scaling with conservative bounds and alerts. |

When you are under exam pressure, the framework becomes a checklist. Create the workload, set requests, create the HPA, verify metrics, generate or observe load, and inspect status. When you are in production, add rollout controls: alerts for maxed-out HPAs, dashboards that show current versus target metrics, and runbooks that explain when to raise bounds or disable automation.

Design the rollout before you apply the YAML. A cautious autoscaling rollout has a hypothesis, a blast-radius limit, and a rollback path. The hypothesis says which signal should rise when demand rises, which controller should react, and what success looks like after the reaction. The blast-radius limit says how far the controller may go on its first production day. The rollback path says how you will freeze or remove automation if the signal is wrong.

For a new CPU-based HPA, the first production version should usually have a conservative `maxReplicas` that fits tested node capacity and downstream limits. That maximum is not only a cost guard. It protects databases, queues, caches, and third-party APIs from a sudden fan-out of clients. If you later raise the maximum, do it because load tests, saturation metrics, and dependency owners agree that the larger replica count is useful capacity.

Minimum replicas deserve the same discipline. A minimum that is too low saves money during quiet periods but can produce cold-start pain when traffic returns, especially for applications that warm caches or establish expensive connections. A minimum that is too high hides real demand patterns and can make VPA recommendations less representative. Treat `minReplicas` as an availability and warm-capacity setting, not as a decorative default.

Success criteria should be observable from outside the autoscaler. "The HPA exists" is not success, and "the replica count changed" is only partial success. Better criteria include target metrics becoming readable, latency staying within the service objective during a planned load step, Pending pods staying near zero, downstream error rates staying stable, and scale-down happening without repeated oscillation after the test ends.

Rollbacks should be simple enough to execute during pressure. You can delete the HPA and set a fixed replica count, patch `minReplicas` and `maxReplicas` to hold a safe range, or temporarily change a behavior policy if the issue is scale-down churn. The right rollback depends on what failed, so write it next to the rollout plan rather than inventing it while an incident is unfolding.

For custom metrics, add an adapter verification step to the rollout. It is not enough for Prometheus to show a graph, because HPA reads through the Kubernetes metrics API. You want to prove that the metric name, label selectors, namespace, and permissions work from the autoscaler's point of view. If that path is untested, the first traffic spike becomes your integration test.

For VPA, design the first rollout as observation unless the workload is disposable. Recommendation mode lets you compare suggested requests with current requests, peak usage, and scheduling constraints. It also gives application owners time to decide whether automatic resizing or eviction is acceptable. A controller that changes pod resources is powerful, but a recommendation that prevents a bad request from being committed is already valuable.

For node autoscaling, include infrastructure limits in the same document as HPA limits. If HPA may ask for twenty pods but the node group can only fit twelve, your apparent workload policy and your real capacity policy disagree. That disagreement causes confusing incidents because one controller says "scale up" while another layer lacks the budget, quota, or instance type capacity to honor the request.

Alerting should describe saturation, not merely object existence. Useful alerts include HPA at maximum for several evaluation periods, current metric far above target, repeated failures to fetch metrics, and a growing count of unschedulable pods for an autoscaled workload. Less useful alerts page someone every time the replica count changes, which can train operators to ignore normal controller behavior.

The best rollout review question is: "What will convince us this autoscaler is helping?" If the answer is only lower cost, you may be missing resilience and latency goals. If the answer is only more replicas, you may be ignoring dependency pressure. A good answer names user-facing behavior, controller behavior, and resource behavior together, because autoscaling is successful only when all three improve or remain within agreed limits.

During an exam, you will not write a full production rollout plan, but the same thinking makes you faster. You know to set requests before HPA, verify metrics before tuning targets, read events before guessing, and clean up objects after the lab. The command sequence becomes easier to remember because it follows the causal path that the controller itself follows.

During production work, that causal path becomes a change-management habit. You start with a small safe range, observe the controller, and widen the range only after the evidence supports it. You also record why the target metric was chosen, because the person on call next month needs to know whether CPU was a proxy for work or the real limiting resource.

Budget for rollouts as well as steady traffic. At eight desired replicas and ten connections per Pod, steady demand can reach eighty connections. The default 25% surge permits ten Pods and a hundred connections during an update. Terminating Pods, migrations and other clients can add more.

Also compare the HPA target with the application's readiness behavior. If a pod becomes Ready before it has loaded configuration, warmed caches, or established upstream connections, the Service may send traffic to a pod that is technically ready but not useful yet. That creates noisy metrics and can make scale-up look less effective. Readiness probes, startup probes, and autoscaling settings should tell the same story about when a pod is actually able to serve.

Finally, review cleanup and ownership as part of the design. An HPA left behind after a temporary event can keep resetting a Deployment that another operator is trying to stabilize manually. A VPA left in an automatic mode can change requests after a release and confuse capacity comparisons. Naming, labels, runbook links, and explicit expiration notes are small details, but they prevent autoscaling objects from becoming surprising background actors.

## Did You Know?

- HPA's default controller sync period is commonly documented as 15 seconds, controlled by the controller manager's `--horizontal-pod-autoscaler-sync-period` flag.
- On Kubernetes {{exam-version cka}}, a Pod-wide `Resource` metric uses the Pod-level request when set, otherwise it sums container requests. `ContainerResource` uses the named container's request.
- The `autoscaling/v2` API can evaluate multiple metrics for one HPA and uses the largest desired replica recommendation when metrics are available.
- Kubernetes {{exam-version cka}} includes stable in-place Pod resize support, which changes how resource resizing can be handled by tools such as VPA.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Missing resource Metrics API | The HPA cannot read CPU or memory samples | Check the API provider, then run `kubectl top nodes` and `kubectl top pods -l app=web` in the practice cluster. |
| No CPU requests for a utilization target | CPU utilization needs a request value as the denominator, so HPA can't calculate a percentage. | Set realistic CPU requests on the Deployment pod template before using CPU utilization targets. |
| Min and max replicas are the same | The HPA is valid, but the allowed range leaves no room for scaling decisions. | Set a minimum for baseline availability and a tested maximum for peak capacity. |
| CPU target is unrealistically low | The controller interprets ordinary traffic as overload and may scale too aggressively. | Start with a moderate target, then tune from latency, saturation, and cost data. |
| HPA and VPA both act on CPU | VPA changes CPU requests while HPA uses those requests in utilization math. | Use VPA for recommendations or use HPA on custom workload metrics instead of CPU. |
| Forgetting scale-down stabilization | Operators expect replicas to drop immediately after load stops and misread delay as failure. | Check HPA behavior and events, then tune stabilization only when you have evidence. |
| Ignoring node capacity | HPA increases desired replicas, but new pods stay Pending because the cluster has no room. | Inspect pod events, quotas, node allocatable resources, and node autoscaling limits. |

## Quiz

<details>
<summary>Question 1: Your HPA shows <code>TARGETS: cpu: &lt;unknown&gt;/80%</code> for a Deployment that is under load. What sequence do you follow before changing the target percentage?</summary>

First verify the resource metrics pipeline with `kubectl top nodes` and `kubectl top pods -l app=web` for the target Pods. Then inspect the Deployment pod template for CPU requests, because CPU utilization can't be computed without requests. Next describe the HPA to read conditions and events, which may identify missing metrics, target reference problems, or pods not ready long enough to count. Changing the target percentage does not fix missing data; it only changes the desired threshold after the controller can read metrics.
</details>

<details>
<summary>Question 2: A Deployment has four replicas averaging 90 percent CPU with a target of 50 percent, <code>minReplicas: 2</code>, and <code>maxReplicas: 10</code>. What desired replica count should you expect, and what could still delay the visible result?</summary>

The raw calculation is `ceil(4 * 90 / 50)`, so the desired count is eight, which falls within the configured bounds. The visible result can still be delayed by the controller sync interval, metrics freshness, scaling policies, and the Deployment controller creating pods. If new pods can't schedule, the HPA may have updated the scale target while actual running capacity remains lower. That is why you check both HPA status and pod events.
</details>

<details>
<summary>Question 3: Your team wants autoscaling for a single-instance cache that can't safely run independent replicas. Why is HPA the wrong first tool, and what would you try first?</summary>

HPA is the wrong first tool because it adds replicas, and extra independent cache pods do not automatically create a coherent cache cluster. If the application is wired to one cache endpoint or depends on local state, more pods can be useless or harmful. VPA in recommendation mode is a safer first step because it observes resource usage and suggests CPU or memory requests without changing runtime behavior. After reviewing recommendations, you can decide whether an automatic update mode is acceptable.
</details>

<details>
<summary>Question 4: An API HPA scales to its maximum during a launch, but users still see timeouts and several new pods are Pending. What do you check next?</summary>

Once HPA reaches `maxReplicas`, it can't ask for more pods unless you raise the bound, so you first verify whether the maximum was sized from a realistic load test. Pending pods shift the investigation to scheduling and cluster capacity: describe the pods, inspect events, check quotas, review node allocatable resources, and confirm node autoscaling limits. You should also check application and dependency saturation because more replicas might not solve an upstream bottleneck. The immediate response may combine raising `maxReplicas`, increasing node capacity, and protecting dependencies with rate limits.
</details>

<details>
<summary>Question 5: A colleague enables VPA automatic updates on CPU while an existing HPA also targets CPU utilization. During testing, replica count becomes unstable. Explain the feedback loop.</summary>

The instability happens because VPA changes CPU requests, and HPA uses CPU requests as the denominator for utilization. If VPA raises requests, the same real CPU usage appears as lower utilization, so HPA may scale down. With fewer pods, per-pod load rises again, and HPA may scale back up while VPA keeps adjusting requests. The better design is to keep VPA in recommendation mode or make HPA scale on an independent custom metric such as request rate or queue depth.
</details>

<details>
<summary>Question 6: Your load test shows no scale-up, but <code>kubectl top pods</code> works and the HPA target is visible. The nginx pods use very little CPU while the BusyBox loop is running. What does this tell you?</summary>

It tells you that the test may not be generating the metric pressure you expected. A simple nginx response can be too cheap to push CPU above the configured target, especially with a high CPU request or fast local networking. You can still use the test to practice HPA inspection, but you should not conclude that HPA is broken solely because replicas did not increase. For a stronger test, use an application endpoint that burns CPU or scale on a metric closer to the work you care about.
</details>

<details>
<summary>Question 7: A queue worker Deployment has low CPU but a growing backlog. Should you scale on CPU, memory, or a custom metric, and why?</summary>

A custom metric such as queue depth or messages per worker is the better signal because it represents work waiting to be processed. CPU can stay low when workers are blocked on I/O, rate limits, or external systems, so CPU-based HPA may react late or not at all. Memory is usually even less direct for backlog-driven scaling unless memory usage tracks queued work inside each pod. The custom metric requires an adapter, but it gives the autoscaler a signal that matches the operational goal.
</details>

## Hands-On Exercise

### Your practice place

Use Bash 4 or later with Docker, kind v0.33.0, kubectl {{exam-version cka}} and GNU `timeout` in one fresh shell. Check the version with `echo "$BASH_VERSION"` before starting. Bash 3.2 doesn’t support the `${hpa_name,,}` syntax used in setup and cleanup. The private kubeconfig and cache point plain `kubectl` at a new cluster. Metrics Server needs cluster-wide access, and `--kubelet-insecure-tls` skips kubelet certificate verification only for this practice cluster. Save the folder from the ready line before continuing.

```bash
if [[ -n ${hpa_dir:-} ]]; then
  echo "Practice place already exists: $hpa_dir"
elif ! hpa_dir=$(mktemp -d /tmp/cka29-XXXXXXXX); then false
else
  export KUBECONFIG=$hpa_dir/config KUBECACHEDIR=$hpa_dir/cache KIND_EXPERIMENTAL_PROVIDER=docker
  hpa_name=${hpa_dir##*/}; hpa_name=${hpa_name,,}
  if ! hpa_daemon=$(docker info --format '{{.ID}}') || [[ -z $hpa_daemon ]] || ! clusters=$(kind get clusters) || grep -Fxq "$hpa_name" <<< "$clusters"; then
    echo "Docker unavailable or cluster name taken" >&2
    rm -r -- "$hpa_dir" && unset hpa_dir
    false
  elif printf '%s\n' "$hpa_daemon" > "$hpa_dir/daemon" &&
    kind create cluster --name "$hpa_name" --kubeconfig "$KUBECONFIG" --wait 120s --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    [[ $(kubectl config current-context) == "kind-$hpa_name" ]] &&
    kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/download/v0.8.1/components.yaml &&
    kubectl patch deployment metrics-server -n kube-system --type=json -p='[{"op":"add","path":"/spec/template/spec/containers/0/args/-","value":"--kubelet-insecure-tls"}]' &&
    kubectl rollout status deployment/metrics-server -n kube-system --timeout=120s &&
    timeout 120s bash -c 'until kubectl top nodes; do sleep 2; done'; then
    echo "Practice place ready: $hpa_name in $hpa_dir"
  else
    echo "Setup failed" >&2
    if [[ $(docker info --format '{{.ID}}') != "$hpa_daemon" ]]; then echo "Restore the original Docker daemon for cleanup" >&2
    else kind delete cluster --name "$hpa_name" --kubeconfig "$KUBECONFIG" && rm -r -- "$hpa_dir" && unset hpa_dir; fi
    false
  fi
fi
```

**Is my practice place active?** If the check fails, use Cleanup before starting again.

```bash
[[ -n ${hpa_dir:-} && $KUBECONFIG == "$hpa_dir/config" && $(kubectl config current-context) == "kind-$hpa_name" ]] && kubectl top nodes
```

### Create and inspect an HPA

Create the CPU target from Part 3. Wait for a usable metric, then compare the HPA percentage with the selected Pods' usage and requests.

```bash
kubectl create deployment web --image=nginx:alpine --replicas=2
kubectl set resources deployment web --requests=cpu=100m,memory=128Mi --limits=cpu=200m,memory=256Mi
kubectl rollout status deployment/web --timeout=120s
kubectl autoscale deployment web --min=2 --max=10 --cpu=80%
kubectl wait --for=condition=ScalingActive hpa/web --timeout=120s
kubectl get hpa web
kubectl top pods -l app=web
```

Predict what `kubectl describe hpa web-hpa` will show without a custom adapter. Delete the CPU-only HPA before creating the manifest so only one HPA controls the selector.

```bash
kubectl delete hpa web
kubectl create -f - <<'YAML'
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
YAML
kubectl wait --for='jsonpath={.status.currentMetrics[?(@.resource.name=="cpu")].resource.current.averageUtilization}' hpa/web-hpa --timeout=120s
kubectl describe hpa web-hpa
```

Look for current CPU and memory values and a `FailedGetPodsMetric` warning. The compact table can hide the third metric.

### Test web under load

Replace the multi-metric HPA with `web-load`. A fresh HPA name keeps the earlier controller recommendations out of this test. Start at one replica with a 50% target.

```bash
kubectl delete hpa web-hpa
kubectl scale deployment web --replicas=1
kubectl expose deployment web --port=80
kubectl rollout status deployment/web --timeout=120s
kubectl autoscale deployment web --name=web-load --min=1 --max=5 --cpu=50%
kubectl wait --for=condition=ScalingActive hpa/web-load --timeout=120s
kubectl run load-generator --image=busybox:1.36.1 --restart=Never --command -- \
  timeout 600 sh -c 'while true; do timeout 8 wget -qO /dev/null -T 5 http://web; done'
kubectl wait --for=condition=Ready pod/load-generator --timeout=120s
```

Each watch ends after 45 seconds. Expect a timeout message even if the HPA never changes. Compare the rows with events for this HPA's UID.

```bash
timeout --verbose 45s kubectl get hpa web-load -w
kubectl get events --field-selector "involvedObject.uid=$(kubectl get hpa web-load -o jsonpath='{.metadata.uid}'),reason=SuccessfulRescale"
kubectl delete pod load-generator
timeout --verbose 45s kubectl get hpa web-load -w
```

### Challenge: Auto-Scale a Web Application

In this exercise you will create a Deployment, attach an HPA, generate load, and verify the autoscaling path from metrics to replica changes. Work slowly enough to observe each stage. The point is not merely to make the replica number change, but to prove that you can explain why it changed or why it did not change in your cluster.

#### Tasks

- [ ] Design a cautious autoscaling rollout. Predict when to add capacity, choose a success measure and plan a rollback.
- [ ] Deploy `challenge-web` with CPU and memory requests and test Service DNS and HTTP.
- [ ] Set a minimum of two, a maximum of eight and a CPU target of fifty percent.
- [ ] Compare the baseline with sustained load. Record a condition or event and the corresponding CPU reading.
- [ ] Stop load and explain any delay before cleanup.

Start at two replicas so the first change cannot be a correction to the minimum. A new Service can take a moment after rollout while the EndpointSlice controller publishes ready endpoints, cluster DNS serves the name, and `kube-proxy` updates node rules, so retry the probe with a per-request timeout before creating the HPA.

```bash
kubectl create deployment challenge-web --image=nginx:alpine --replicas=2
kubectl set resources deployment challenge-web --requests=cpu=50m,memory=64Mi --limits=cpu=100m,memory=128Mi
kubectl expose deployment challenge-web --port=80
kubectl rollout status deployment/challenge-web --timeout=120s
kubectl run probe --image=busybox:1.36.1 --restart=OnFailure --command -- \
  sh -c 'timeout 8 wget -qO- -T 5 http://challenge-web || { rc=$?; echo "probe failed (exit $rc)" >&2; exit "$rc"; }'
if ! kubectl wait --for=jsonpath='{.status.phase}'=Succeeded pod/probe --timeout=60s; then
  kubectl get pod probe -o wide
  kubectl logs probe --previous 2>/dev/null || kubectl logs probe
  false
fi
kubectl logs probe
kubectl autoscale deployment challenge-web --min=2 --max=8 --cpu=50%
kubectl wait --for=condition=ScalingActive hpa/challenge-web --timeout=120s
kubectl get hpa challenge-web
kubectl top pods -l app=challenge-web
```

Generate load and verify that the generator can still reach nginx. Compare the watch with your baseline.

```bash
kubectl run load --image=busybox:1.36.1 --restart=Never --command -- \
  timeout 600 sh -c 'while true; do timeout 8 wget -qO /dev/null -T 5 http://challenge-web; done'
kubectl wait --for=condition=Ready pod/load --timeout=120s
for attempt in 1 2 3; do
  kubectl exec load -- timeout 8 wget -qO- -T 5 http://challenge-web && break
  [[ $attempt -lt 3 ]] || false
done
timeout --verbose 45s kubectl get hpa challenge-web -w
kubectl describe hpa challenge-web
kubectl delete pod load
timeout --verbose 45s kubectl get hpa challenge-web -w
```

<details>
<summary>Solution guidance</summary>

For `cpu: <unknown>/50%`, check the target Pods' samples, requests and HPA conditions. If the generator reaches nginx and CPU stays below target, `ValidMetricFound` can accompany an unchanged count. If the desired count rises but Pods stay Pending, inspect scheduling events. If no Pod appears, inspect the ReplicaSet for quota errors.
</details>

**Card A: A CPU-only HPA scales out when the database pool is saturated and CPU stays low.** An operator expects replicas to multiply when backend connection queues fill up, even though thread contention keeps processor utilization well below the target threshold.

<details>
<summary>Check your prediction</summary>

Failure layer: metric selection and saturation domain mismatch. A CPU-only HPA does not scale out when the database is saturated and CPU stays low because the horizontal controller only evaluates processor usage against declared resource requests. When application worker threads spend their time blocked waiting on database connections or lock acquisition, processor usage remains low, so the autoscaler sees no reason to add pods. Do not recommend a queue-length scaler as the next action here, because adding more replicas against an already saturated database will create additional connections and intensify backend exhaustion. Next action: diagnose the database limit, pool contention, or slow queries before choosing a scaling metric or backpressure policy.

</details>

**Card B: The HPA applies the raw replica formula immediately during a traffic spike.** An administrator expects replica counts to change at the exact moment a traffic spike shifts the calculated target ratio.

<details>
<summary>Check your prediction</summary>

On Kubernetes {{exam-version cka}}, scale-up stabilization defaults to zero. Controller syncs (every 15 seconds by default), sample lag, the default 10% tolerance, bounds and rate policies can still delay a change. Read current and target values, conditions and event ages in `kubectl describe hpa`. The default policies apply even when no behavior section appears. Event ages cannot tell you when the controller synced or the metric was sampled.

</details>

**Card C: minReplicas is ignored once current CPU is under the target.** A developer assumes a completely idle service can scale down to zero pods even when minReplicas is set to two.

<details>
<summary>Check your prediction</summary>

For an active HPA, `minReplicas: 2` prevents CPU-driven scale-down to zero. If an operator manually sets the Deployment to zero, look for `ScalingActive=False` with reason `ScalingDisabled`. Set the target above zero to reactivate scaling.

</details>

**Card D: Scale-down completes in the same minute the formula drops.** An engineer terminates synthetic traffic and expects the deployment to contract immediately during the very same sync cycle.

<details>
<summary>Check your prediction</summary>

Check the HPA's events and recent readings. The default 300-second window keeps the highest recent recommendation. A low reading can reduce replicas immediately if no higher recommendation remains. A later high reading can extend the delay.

</details>

**Success Criteria:**

- [ ] `kubectl get hpa challenge-web` shows bounds 2 and 8 and a numeric CPU value against 50%.
- [ ] The HTTP probe and generator reach nginx. Compare CPU and replicas during load with your two-replica baseline.
- [ ] Explain any change using a condition or event. If replicas stay at two, check CPU, requests and HTTP before diagnosing a fault.
- [ ] Explain whether recent recommendations permit a decrease, even while traffic continues.
- [ ] Both cleanup passes succeed.

### Cleanup

If the shell closed, set `hpa_dir` in fresh Bash to your exact saved folder before running both passes.

```bash
for pass in 1 2; do
  if [[ -z ${hpa_dir:-} ]]; then
    echo "Already clean"
  elif [[ $hpa_dir != /tmp/cka29-???????? || ! -s $hpa_dir/daemon ]]; then
    echo "Check your saved folder" >&2
    false
  elif ! hpa_daemon=$(cat "$hpa_dir/daemon") || [[ -z $hpa_daemon ||
          $(docker info --format '{{.ID}}') != "$hpa_daemon" ]]; then
    echo "Check the original Docker daemon" >&2
    false
  elif hpa_name=${hpa_dir##*/} && hpa_name=${hpa_name,,} &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$hpa_name" --kubeconfig "$hpa_dir/config" &&
    rm -r -- "$hpa_dir"; then
    unset hpa_dir
    echo "Practice place removed"
  else
    echo "Cleanup failed" >&2
    false
  fi
done
```

## Sources

- [Certified Kubernetes Administrator (CKA)](https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/)
- [Horizontal Pod Autoscaling](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/)
- [Vertical Pod Autoscaling](https://kubernetes.io/docs/concepts/workloads/autoscaling/vertical-pod-autoscale/)
- [In-place Pod resize](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/)
- [Metrics Server v0.8.1](https://github.com/kubernetes-sigs/metrics-server/releases/tag/v0.8.1) and [kubelet certificate requirements](https://github.com/kubernetes-sigs/metrics-server/blob/v0.8.1/README.md)
- [kind v0.33.0 node image](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)
- [Resource metrics pipeline](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/)
- [Prometheus Adapter for Kubernetes Metrics APIs](https://github.com/kubernetes-sigs/prometheus-adapter)
- [Resource Management for Pods and Containers](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/)
- [Node Autoscaling](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/node-autoscaling/)
- [HorizontalPodAutoscaler API reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/autoscaling/horizontal-pod-autoscaler-v2/)
- [kubectl autoscale reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_autoscale/)
- [HPA controller](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/horizontal.go) and [replica calculator](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/replica_calculator.go) for metric failures, request selection and stabilization.
- [HPA resource client](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/metrics/client.go), [kubectl top](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/top/top_node.go) and [table printer](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go) for API versions and status columns.
- [Deployment rollouts](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/), [Pod disruptions](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/disruptions/) and [resource quotas](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/)
- [Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/), [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/), [DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/), and [Pod restartPolicy](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#restart-policy)

## Next Module

Return to [Part 2 Overview](/k8s/cka/part2-workloads-scheduling/). Next you will use the same workload reasoning to choose the right scheduling and capacity tools during exam-style troubleshooting.
