---
revision_pending: false
title: "Module 2.1: Deployments Deep Dive"
slug: k8s/ckad/part2-deployment/module-2.1-deployments
sidebar:
  order: 1
lab:
  id: ckad-2.1-deployments
  url: https://killercoda.com/kubedojo/scenario/ckad-2.1-deployments
  duration: "45 min"
  difficulty: intermediate
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - Core CKAD skill with multiple operations
>
> **Time to Complete**: 45-55 minutes
>
> **Prerequisites**: Part 1 completed, understanding of Pods and ReplicaSets

---

## Learning Outcomes

After completing this module, you will be able to:
- **Implement** Deployment manifests and imperative commands that create, scale, and expose stateless applications.
- **Configure** rolling update strategies with `maxSurge`, `maxUnavailable`, `progressDeadlineSeconds`, and `revisionHistoryLimit`.
- **Diagnose** stalled rollouts by reading Deployment conditions, ReplicaSets, Pod events, and image pull failures.
- **Evaluate** when to pause, resume, rollback, restart, or recreate a Deployment during a release.

---

## Why This Module Matters

A **stateless application** does not depend on local data stored inside a specific Pod, so any identical replica can serve the next request. If you run bare Pods, a node failure kills them permanently. If you run a standalone ReplicaSet, you get self-healing replicas, but you still have no built-in way to roll out a new container image gradually or roll back when a release breaks.

A [Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/) solves that problem. A **controller** is a control loop that watches cluster state and works to make actual state match the desired state stored in the API. A Deployment does not create Pods directly; instead, it manages one or more [ReplicaSets](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/), each owning identical Pods built from one Pod template, while the scheduler places those Pods onto cluster Nodes.

That extra layer is what makes safe releases possible. When you update a container image, the Deployment creates a new ReplicaSet for the new template, gradually scales the new set up, and scales the old set down. If the new image cannot be pulled, healthy old Pods stay running while you inspect the stall and roll back to the previous ReplicaSet. You will reproduce and recover from that exact failure in the Challenge at the end of this module.

Lesson advice. As you read, keep the chain **Deployment → ReplicaSet → Pod → Service** in mind. Every command and every troubleshooting step in Kubernetes {{exam-version ckad}} maps to one link in that chain.

## The Deployment Control Loop

A Deployment continuously compares the desired state in its `spec` with the observed state in its `status` ([Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/)). Each time you update the Pod template on an unpaused Deployment, the controller creates a new ReplicaSet—or reuses a retained ReplicaSet whose template already matches ([sync.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/sync.go#L140-L232)). If you delete a single Pod, its owning ReplicaSet creates a replacement to restore the desired count ([ReplicaSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/#how-a-replicaset-works)).

An **owner reference** (`metadata.ownerReferences`) links each child object back to the controller that manages it: follow a Pod's owner reference to its ReplicaSet, and the ReplicaSet's owner reference to its Deployment. During a rolling update with several active ReplicaSets, scaling the Deployment distributes the new desired count proportionally across the active sets ([proportional scaling](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#proportional-scaling)).

Think of the Deployment as a release manager, each ReplicaSet as a production line for one version, and the Pods as units coming off that line. A rollback scales an older production line back up rather than editing running Pods in place. The diagram below abbreviates Pod names; [generated Pod names](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/#writing-a-replicaset-manifest) use their ReplicaSet's `.metadata.name` as part of their basis.

```text
+---------------- Deployment: web-app ----------------+
| desired replicas: 3                                  |
| rollout strategy: RollingUpdate                      |
| Pod template: app=web, image=nginx:1.30.9-alpine     |
+--------------------------+---------------------------+
                           |
                           v
+---------------- ReplicaSet: web-app-6d8f9b6b4f ------+
| selector: app=web,pod-template-hash=6d8f9b6b4f       |
| creates and replaces Pods until desired count is met |
+---------------+----------------+---------------------+
                |                |
                v                v
        +-------------+  +-------------+  +-------------+
        | Pod web-1   |  | Pod web-2   |  | Pod web-3   |
        | 1.30.9      |  | 1.30.9      |  | 1.30.9      |
        +-------------+  +-------------+  +-------------+
```

A **label** is a key-value pair attached to an object, and a **selector** queries objects by their labels ([Labels and Selectors](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/labels/)). In a Deployment, `spec.selector` must match `spec.template.metadata.labels` ([selector](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#selector)) and is immutable after creation in `apps/v1` ([label selector updates](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#label-selector-updates)). A Deployment claims matching ReplicaSets that have no other controller owner and ignores ReplicaSets already owned by another controller ([deployment_controller.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/deployment_controller.go#L521-L548), [controller_ref_manager.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/controller_ref_manager.go#L69-L75)); changing a selector could orphan owned ReplicaSets or adopt unrelated orphaned ones.

When creating a new ReplicaSet, the Deployment controller automatically adds a `pod-template-hash` label to that ReplicaSet and to its Pods ([sync.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/sync.go#L148-L217), [pod-template-hash label](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#pod-template-hash-label)). That hash keeps sibling ReplicaSets from selecting each other's Pods. Do not set `pod-template-hash` yourself, and remember that a standalone ReplicaSet adopted by a Deployment gains an owner reference without automatically receiving `pod-template-hash` ([controller_ref_manager.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/controller_ref_manager.go#L346-L358)), so confirm ownership through `metadata.ownerReferences`.

Kubernetes tracks object edits with **generations**. On a Deployment, `metadata.generation` increments when you edit `spec` or top-level `metadata.annotations` ([strategy.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/apps/deployment/strategy.go#L117-L123)), and the controller records the newest generation it has processed in `status.observedGeneration` ([types.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/apps/v1/types.go#L529-L533)). When `metadata.generation` is higher than `status.observedGeneration`, the controller has not yet finished reconciling your edit.

Here is a complete Deployment manifest. Top-level `metadata` describes the Deployment itself; under `spec`, `replicas` sets the desired Pod count, `selector` identifies managed Pods, and `template` holds the nested Pod specification whose changes trigger rollouts (unless the Deployment is [paused](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#paused)).

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web-app
  labels:
    app: web
spec:
  replicas: 3
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
      - name: nginx
        image: nginx:1.30.9-alpine
        ports:
        - containerPort: 80
        resources:
          requests:
            memory: "64Mi"
            cpu: "250m"
          limits:
            memory: "128Mi"
            cpu: "500m"
```

Resource **requests** tell the scheduler how much CPU and memory a Pod needs before placement ([requests and limits](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#requests-and-limits)). Resource **limits** bound container usage: exceeding CPU throttles the container, whereas exceeding memory can trigger an out-of-memory kill ([how pods with resource limits are run](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#how-pods-with-resource-limits-are-run)).

| Field | Purpose | Default in Kubernetes {{exam-version ckad}} |
|-------|---------|----------------------------------------------|
| `spec.replicas` | Desired number of non-terminating Pod copies | `1` ([defaults.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/apps/v1/defaults.go#L38-L43)) |
| `spec.selector` | Immutable label selector matching `spec.template.metadata.labels` | Required, non-empty ([validation.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/apps/validation/validation.go#L637-L645)) |
| `spec.template` | Pod template copied into each new ReplicaSet | Required ([pod template](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#pod-template)) |
| `spec.strategy` | Rules for replacing old Pods with new Pods | `RollingUpdate`, `maxSurge: 25%`, `maxUnavailable: 25%` ([defaults.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/apps/v1/defaults.go#L44-L64)) |

Pause and predict. A Deployment manifest sets `spec.selector.matchLabels` to `app: web` and `spec.template.metadata.labels` to `app: api`. What happens when you submit it to the API server?

<details>
<summary>Check your prediction</summary>

The API server rejects the Deployment during validation because `spec.selector` does not match `spec.template.metadata.labels` ([validation.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/apps/validation/validation.go#L647-L651)).

</details>

## Creating, Inspecting, and Scaling Deployments

Kubernetes supports two workflows for creating Deployments (the inline patterns below use uppercase placeholders like `DEPLOYMENT` and `IMAGE`):
- **Imperative:** `kubectl create deployment DEPLOYMENT --image=IMAGE --replicas=N` asks `kubectl` to create the object directly ([kubectl create deployment](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_deployment/)). By default, it sets both `spec.selector.matchLabels` and `spec.template.metadata.labels` to `app=DEPLOYMENT` ([create_deployment.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_deployment.go#L211-L214)).
- **Declarative:** write the desired manifest in YAML and apply it with `kubectl apply -f FILE` ([declarative config](https://v1-37.docs.kubernetes.io/docs/tasks/manage-kubernetes-objects/declarative-config/)).

You can bridge both styles with `kubectl create deployment DEPLOYMENT --image=IMAGE --replicas=N --dry-run=client -o yaml`. Because `--dry-run=client` prints the YAML locally without contacting the API server, you can inspect or edit it before applying. Lesson advice. Use imperative commands for single-field tasks and `--dry-run=client -o yaml` whenever you need strategy settings, probes, or resource limits.

After creating a Deployment, inspect all three layers separately:
1. **Deployment:** `kubectl get deployment DEPLOYMENT` checks desired vs Ready counts.
2. **ReplicaSets:** `kubectl get rs -l app=NAME` shows which Pod templates are active.
3. **Pods and Events:** `kubectl get pods -l app=NAME` and `kubectl describe pod POD_NAME` confirm containers started and became Ready. Remember that `-l app=NAME` matches every Pod in the namespace carrying that label, so check `spec.selector` and owner references when workloads share labels.

**Scaling** updates `spec.replicas` (for example, `kubectl scale deployment DEPLOYMENT --replicas=N`; [kubectl scale](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_scale/)). Because scaling does not change `spec.template`, it does **not** create a new rollout revision ([scaling a Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#scaling-a-deployment)). Scaling to `0` stops all Pods while keeping the Deployment object.

Watch out for **HorizontalPodAutoscaler (HPA)** interactions when scaling manually. An HPA adjusts `spec.replicas` automatically from metrics. If an HPA has a positive `minReplicas` and you manually scale the target Deployment to `0`, the HPA disables itself ([implicit maintenance mode deactivation](https://v1-37.docs.kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/#implicit-maintenance-mode-deactivation)). In Kubernetes {{exam-version ckad}}, raising `minReplicas` alone leaves that HPA disabled; you must scale the Deployment to at least `1` replica to reactivate it ([horizontal.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/horizontal.go#L810-L822), [horizontal.go#L1038-L1044](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/horizontal.go#L1038-L1044)).

Exposing a Deployment with `kubectl expose deployment DEPLOYMENT --port=80` creates a **Service** that gives clients a stable DNS name and IP address across Pod replacements ([kubectl expose](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_expose/#synopsis)). Automatic selector conversion requires non-empty `spec.selector.matchLabels` and **no** `spec.selector.matchExpressions`; even a single-value `In` expression is rejected ([mapbasedselectorforobject.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/mapbasedselectorforobject.go#L70-L80)).

Finally, remember that a **Namespace** can enforce a **ResourceQuota** limiting total CPU, memory, or object counts ([Resource Quotas](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/)). If a Deployment exists but creates zero Pods, check its ReplicaSet events for quota or admission rejections before blaming the container image.

Pause and predict. A Deployment has three desired replicas, two Ready Pods, and one Pod stuck pulling an image. What does the `READY` column of `kubectl get deployment DEPLOYMENT` show, and how do you find the pull error?

<details>
<summary>Check your prediction</summary>

Expect `2/3` in the `READY` column. List Pods with `kubectl get pods` to find the non-Ready Pod, then run `kubectl describe pod POD_NAME` and read its Events to see the exact image pull failure.

</details>

## Rolling Updates and Strategy Math

A **rolling update** replaces Pods incrementally by scaling up the new ReplicaSet while scaling down older ReplicaSets ([updating a Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#updating-a-deployment)). If you start a second update before the first finishes (**rollover**), several older ReplicaSets can scale down together ([rollover](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#rollover-aka-multiple-updates-in-flight)).

```mermaid
graph TD
    subgraph Deployment ["Deployment (Controller)"]
        D[web-app]
    end

    subgraph RS_New ["New ReplicaSet (1.31.11)"]
        RS2[ReplicaSet 2]
        P4((Pod 4<br/>1.31.11))
        P5((Pod 5<br/>1.31.11))
    end

    subgraph RS_Old ["Old ReplicaSet (1.30.9)"]
        RS1[ReplicaSet 1]
        P1((Pod 1<br/>1.30.9))
        P2((Pod 2<br/>Terminating))
    end

    D -- "Scales up" --> RS2
    D -- "Scales down" --> RS1

    RS2 --> P4
    RS2 --> P5
    RS1 --> P1
    RS1 -.-> P2

    classDef deploy fill:#326ce5,stroke:#fff,stroke-width:2px,color:#fff;
    classDef rs fill:#2b3a42,stroke:#fff,stroke-width:2px,color:#fff;
    classDef pod fill:#68a063,stroke:#fff,stroke-width:2px,color:#111;
    classDef terminating fill:#e53935,stroke:#fff,stroke-width:2px,color:#fff,stroke-dasharray: 5 5;

    class D deploy;
    class RS1,RS2 rs;
    class P1,P4,P5 pod;
    class P2 terminating;
```

Two fields under `spec.strategy.rollingUpdate` govern replacement pace ([RollingUpdate Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#rolling-update-deployment)):

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
```

| Field | What It Controls | Default | Percentage Rounding |
|-------|------------------|---------|---------------------|
| `maxSurge` | Extra desired replicas allowed above `spec.replicas` across all ReplicaSets | `25%` | Rounds **up** ([deployment_util.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/util/deployment_util.go#L883-L887)) |
| `maxUnavailable` | Desired Pods allowed to be unavailable during the update | `25%` | Rounds **down** ([deployment_util.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/util/deployment_util.go#L888-L891)) |

Work through a concrete example with `spec.replicas: 4`, `maxSurge: 1`, and `maxUnavailable: 0`:
- Maximum desired replicas across all ReplicaSets: `4 + 1 = 5`.
- Minimum required available replicas: `4 - 0 = 4`.
- Starting from 4 available old Pods, the controller creates 1 new surge Pod (reaching 5 desired) and cannot scale down any healthy old Pod until a replacement becomes available.
- Unhealthy old Pods can still be scaled down, and runtime crashes can still drop availability below 4.
- Terminating Pods do not count against ReplicaSet desired counts, so `kubectl get pods` can briefly display more than 5 Pods while old Pods shut down ([updating a Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#updating-a-deployment)).

Setting both `maxSurge` and `maxUnavailable` to `0` (or `0%`) is rejected by API validation ([validation.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/apps/validation/validation.go#L593-L596)). If a small replica count causes percentages to round both values to `0` (for example, 1 replica with `maxSurge: 0` and `maxUnavailable: 25%`), the controller allows `1` unavailable replica so the rollout can move forward ([deployment_util.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/util/deployment_util.go#L893-L900)). Lesson advice. Use explicit integers on small Deployments (1 to 4 replicas) so your capacity budget is unmistakable.

### Readiness, Availability, and Traffic

A newly created Pod is not immediately **available**. A **readiness probe** checks whether a container can actually serve requests and controls the Pod's `Ready` condition ([container probes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#container-probes)). Without a readiness probe, Kubernetes marks a container Ready as soon as it starts even while it is still warming caches or opening database connections, so a strict rollout budget protects users only when readiness reflects real serving health.

`spec.minReadySeconds` (default `0`) sets how many seconds a newly Ready Pod must stay Ready without a container crash before the Deployment controller counts it as **available** ([minReadySeconds](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#min-ready-seconds)). Service routing uses **[EndpointSlice](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions)** (the object that tracks a Service's backend Pod IP addresses and readiness) independently of `minReadySeconds`, though EndpointSlice updates and node proxy rules still take time to propagate.

### Updating Images, Change-Cause, and Pausing

To update a container image imperatively, name the container explicitly: `kubectl set image deployment/DEPLOYMENT CONTAINER=IMAGE` ([kubectl set image](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_image/)). Using `'*'` matches all containers, including init containers ([set_image.go#L248-L249](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/set/set_image.go#L248-L249), [set_image.go#L309-L312](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/set/set_image.go#L309-L312)). Setting an image to the value already in `spec.template` triggers no rollout.

You can record why a revision was created in the `kubernetes.io/change-cause` annotation (`kubectl annotate deployment DEPLOYMENT kubernetes.io/change-cause="REASON" --overwrite`; [checking rollout history](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#checking-rollout-history-of-a-deployment)). Because the Deployment controller copies Deployment annotations onto both the current matching ReplicaSet during sync and every new ReplicaSet it creates ([sync.go#L159-L168](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/sync.go#L159-L168), [sync.go#L225-L227](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/sync.go#L225-L227), [deployment_util.go#L314-L330](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/util/deployment_util.go#L314-L330)), timing matters:
- Leaving an old `change-cause` on the Deployment copies that old reason onto the next revision.
- Overwriting `change-cause` on an unpaused Deployment *before* changing `spec.template`—or after a failed or no-op edit—rewrites the **current** revision's cause.
- Keep history accurate by setting the annotation in the same manifest or patch as the template edit, annotating while paused after editing the template (Task 3), or chaining `&&` after confirming the template edit succeeded (Task 2).

When you want to batch several template edits (such as a resource limit, an image change, and a new `change-cause`) into one revision, pause first with `kubectl rollout pause deployment/DEPLOYMENT`, apply the edits, and finish with `kubectl rollout resume deployment/DEPLOYMENT` ([pausing and resuming](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#pausing-and-resuming-a-deployment)). Existing Pods keep running while paused. Note that pausing blocks new ReplicaSet creation—not scaling ([deployment_controller.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/deployment_controller.go#L628-L630), [sync.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/sync.go#L55-L62))—and an intermediate edit while paused that happens to match a retained ReplicaSet can renumber that set (and scaling up from `0` while paused can activate a matching retained set; [sync.go#L307-L315](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/sync.go#L307-L315), [deployment_util.go#L364-L370](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/util/deployment_util.go#L364-L370)). Also run `rollout resume` only when paused; on an unpaused Deployment it exits with an `is not paused` error ([objectresumer.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/objectresumer.go#L40-L44)).

### `Recreate` vs `RollingUpdate` (and When to Use a StatefulSet)

The alternative strategy is `Recreate`, which terminates **all** existing Pods owned by the Deployment before creating new ones ([Recreate Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#recreate-deployment)).

> **Warning (service downtime):** `Recreate` takes every Pod down before starting replacements, causing an outage if no other backends serve traffic. In addition, `Recreate` only governs controller rollouts—manually deleting a Pod can still overlap the terminating Pod with its replacement—so enforce single-writer locking in the application or storage layer.

For a **new** Deployment, declare `spec.strategy.type: Recreate` without a `rollingUpdate` block. For an **existing** `RollingUpdate` Deployment, patching only `strategy.type: Recreate` fails API validation (``Forbidden: may not be specified when strategy `type` is 'Recreate'``; [validation.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/apps/validation/validation.go#L603-L609), [kubectl patch](https://v1-37.docs.kubernetes.io/docs/tasks/manage-kubernetes-objects/update-api-object-kubectl-patch/#use-strategic-merge-patch-to-update-a-deployment-using-the-retainkeys-strategy)) because `spec.strategy.rollingUpdate` is still populated. Remove `rollingUpdate` in the same patch (`"rollingUpdate": null` in a merge patch) or delete it in YAML. You will run that exact switch in Task 5.

For ordinary web APIs, stay on `RollingUpdate` with readiness probes and backward-compatible releases: if version 2 writes data that version 1 cannot read, overlapping Pods can break users even when every Pod is Ready, so make schema and protocol changes backward-compatible before rolling out. And if a workload needs stable network identities or per-Pod persistent storage, use a [StatefulSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/) rather than a Deployment.

Pause and predict. A five-replica Deployment uses `maxSurge: 2` and `maxUnavailable: 0`. All five available replicas consume the cluster's remaining CPU so no new Pod can be scheduled. What happens when you start a rolling update?

<details>
<summary>Check your prediction</summary>

The controller creates two surge Pods, and both stay `Pending` because no Node has room for them. Because `maxUnavailable` is `0`, the controller will not scale down any of the five available old Pods. Add cluster capacity or decide whether allowing one unavailable replica is acceptable before changing the strategy.

</details>

## Monitoring, Rollbacks, and Stalled Rollouts

Run `kubectl rollout status deployment/DEPLOYMENT --timeout=60s` to watch a rollout until it finishes ([kubectl rollout](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/)). It exits `0` once `observedGeneration >= generation`, all desired replicas are updated, old replicas are scaled down, and all updated replicas are available ([rollout_status.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/rollout_status.go#L75-L92)). It exits non-zero when your `--timeout` expires or when the Deployment exceeds `progressDeadlineSeconds`.

Know what the `status` counters and conditions report ([types.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/apps/v1/types.go#L533-L590), [deployment status](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#deployment-status)):
- `updatedReplicas`, `readyReplicas`, and `availableReplicas` exclude terminating Pods: `updatedReplicas` counts Pods matching the desired template (even if `Pending`), `readyReplicas` counts `Ready=True` Pods across all ReplicaSets, and `availableReplicas` counts Pods Ready for at least `minReadySeconds`.
- `terminatingReplicas` counts terminating Pods when `DeploymentReplicaSetTerminatingReplicas` is enabled (Beta and enabled by default in Kubernetes {{exam-version ckad}}; [terminating Pods](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#terminating-pods)).

| Condition | Meaning | Key Reasons ([deployment_util.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/util/deployment_util.go#L67-L101)) |
|-----------|---------|------------------------------------------------------------------------------------------------------------------------------------------------------|
| `Available` | Whether minimum available replicas are met | `MinimumReplicasAvailable`, `MinimumReplicasUnavailable` |
| `Progressing` | Whether the rollout is advancing or complete | `ReplicaSetUpdated`, `NewReplicaSetAvailable`, `DeploymentPaused`, `ProgressDeadlineExceeded` |
| `ReplicaFailure` | Added when a Pod fails creation or deletion (for example, quota or admission rejection) | ReplicaSet creation/deletion failure reason |

`spec.progressDeadlineSeconds` defaults to `600` seconds ([defaults.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/apps/v1/defaults.go#L69-L72)) and must be strictly greater than `minReadySeconds` ([validation.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/apps/validation/validation.go#L663-L667)). If a rollout makes no progress within that window, the controller sets `Progressing=False` with reason `ProgressDeadlineExceeded` and keeps retrying—it does **not** roll back automatically ([failed Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#failed-deployment)). The timer pauses while the Deployment is paused.

### Diagnosing a Stalled Rollout

Lesson advice. Inspect layers top-down so you locate the real fault quickly instead of guessing:
1. **Deployment:** inspect conditions (`kubectl get deployment DEPLOYMENT -o jsonpath='{range .status.conditions[*]}{.type}{" "}{.status}{" "}{.reason}{"\n"}{end}'`) and `kubectl describe deployment DEPLOYMENT`.
2. **ReplicaSets:** run `kubectl get rs -l app=NAME` and `kubectl rollout history deployment/DEPLOYMENT`. If a new ReplicaSet stays at `0` Pods, inspect its events for quota or admission rejections.
3. **Pods:** run `kubectl get pods -l app=NAME` to spot `Pending`, `ImagePullBackOff`, or `CrashLoopBackOff`:
   - `Pending`: the cluster accepted the Pod, but one or more containers are not yet set up and ready to run ([Pod phase](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase))—which covers both waiting to be scheduled (insufficient CPU/memory, unsatisfied node selector, unbound PVC) and Node-side container setup or image pulls. Check `PodScheduled` or `.spec.nodeName` and Events before blaming scheduling.
   - `ImagePullBackOff`: the node cannot pull the image (wrong tag, unreachable registry, or missing pull credentials).
   - `CrashLoopBackOff`: a container keeps exiting and restarting with backoff ([container restarts](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#container-restarts)); inspect `kubectl logs POD_NAME --previous`, exit codes, and probes (under `restartPolicy: Always`, even exit `0` triggers restarts).
4. **Events:** run `kubectl describe pod POD_NAME`—or `kubectl describe pods -l app=NAME --show-events=true`, because `kubectl describe` hides Events by default when multiple objects match ([describe.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/describe/describe.go#L103-L104)). Read Events from earliest warning forward, noting they are best-effort records ([Event v1](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/event-v1/)).
5. **Service traffic:** after recovery, check backend addresses in EndpointSlices (`kubectl get endpointslices -l kubernetes.io/service-name=SERVICE`; the older `Endpoints` API is deprecated) and send a real HTTP request from a client Pod ([debug Service](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/#does-the-service-have-any-endpointslices)).

When deciding how to react during a release problem, check first whether current user traffic is healthy:

```text
Release problem observed
        |
        v
Is current traffic healthy enough to investigate?
        |
   +----+----+
   |         |
  yes        no
   |         |
   v         v
Pause or inspect     Is previous template known good?
conditions/events            |
   |                     +----+----+
   v                     |         |
Patch forward;          yes         no
resume only if paused    |          |
                         v          v
                 Rollout undo     Inspect Pods/events
                 and verify       before more changes
```

### Rollbacks, Revision History, and Rolling Restarts

A **rollback** (`kubectl rollout undo deployment/DEPLOYMENT`) restores a Pod template from a retained ReplicaSet ([rolling back a Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#rolling-back-a-deployment)). Without `--to-revision`, `kubectl` picks the second-highest retained revision ([rollback.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/rollback.go#L229-L256)). It skips if the chosen revision already matches the current template ([rollback.go#L130-L133](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/rollback.go#L130-L133)), and it fails if the Deployment is paused ([rollback.go#L126-L128](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/rollback.go#L126-L128)). When a rollback reuses an older ReplicaSet, the controller assigns it a **new, higher revision number** and removes its old number from `kubectl rollout history`—always re-read history before passing `--to-revision`.

`spec.revisionHistoryLimit` controls how many old ReplicaSets are retained (default `10`; [defaults.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/apps/v1/defaults.go#L65-L68), [clean up policy](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#clean-up-policy)). Excess old ReplicaSets are deleted once a rollout finishes; setting `revisionHistoryLimit: 0` deletes all old ReplicaSets and removes rollback history.

> **Warning (data and schema compatibility):** Never roll back blindly without checking the fault first. Rolling back will not fix a ResourceQuota or full cluster, and if the newer release already migrated an external database schema, reverting the Pod template alone can break or corrupt application data.

A **rolling restart** (`kubectl rollout restart deployment/DEPLOYMENT`) replaces all Pods using the configured strategy without changing the image reference. It works by setting the `kubectl.kubernetes.io/restartedAt` annotation on `spec.template.metadata.annotations` ([objectrestarter.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/objectrestarter.go#L44-L52)), and like rollback it is rejected while paused. Use it when an app only reads configuration at startup (such as ConfigMap environment variables or `subPath` mounts); ordinary mounted ConfigMap volumes update automatically inside running Pods without a restart ([mounted ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)).

Pause and predict. Someone updates a Deployment to `registry.invalid/nginx:broken`, which cannot be pulled. What happens to the new and old Pods, and how do you restore the previous working release?

<details>
<summary>Check your prediction</summary>

The new ReplicaSet creates Pods that fail image pulls (`ImagePullBackOff`) and never become Ready, while healthy old Pods remain running within `maxUnavailable`. Confirm Deployment conditions, Pod events, and rollout history, then run `kubectl rollout undo deployment/DEPLOYMENT` if the previous revision is safe, wait for `kubectl rollout status`, and test the Service.

</details>

## Labels, Selectors, and Command Reference

A Deployment contains **two** `metadata.labels` sections with completely different effects:
1. Top-level `metadata.labels` labels only the Deployment object itself. `kubectl label deployment DEPLOYMENT KEY=VALUE` does **not** label Pods and does **not** trigger a rollout.
2. `spec.template.metadata.labels` sets the labels on created Pods and **does** trigger a rollout on an unpaused Deployment.

Every entry in `spec.selector.matchLabels` must also appear in `spec.template.metadata.labels`, though the template may carry extra labels (such as `version: v1`):

```yaml
spec:
  selector:
    matchLabels:
      app: web
      tier: frontend
  template:
    metadata:
      labels:
        app: web
        tier: frontend
        version: v1
```

Lesson advice. Point Services at stable identity labels (`app`, `tier`) rather than release labels (`version`), otherwise rolling out `version=v2` empties the Service's EndpointSlices. And never rely on editing a running Pod for permanent fixes—the next Pod created from `spec.template` will discard your manual change.

### Command Reference

All commands below use uppercase placeholders (`DEPLOYMENT`, `CONTAINER`, `IMAGE`, `N`, `REVISION`, `KEY=VALUE`).

| Goal | Command |
|------|---------|
| Create imperatively | `kubectl create deployment DEPLOYMENT --image=IMAGE --replicas=N` |
| Preview YAML without creating | `kubectl create deployment DEPLOYMENT --image=IMAGE --replicas=N --dry-run=client -o yaml` |
| Scale replicas | `kubectl scale deployment DEPLOYMENT --replicas=N` |
| Update container image | `kubectl set image deployment/DEPLOYMENT CONTAINER=IMAGE` |
| Record change cause | `kubectl annotate deployment DEPLOYMENT kubernetes.io/change-cause="REASON" --overwrite` |
| Update container resources | `kubectl set resources deployment/DEPLOYMENT -c CONTAINER --limits=cpu=200m,memory=512Mi` |
| Watch rollout completion | `kubectl rollout status deployment/DEPLOYMENT --timeout=120s` |
| Inspect Deployment conditions | `kubectl get deployment DEPLOYMENT -o jsonpath='{range .status.conditions[*]}{.type}{" "}{.status}{" "}{.reason}{"\n"}{end}'` |
| List / inspect rollout revisions | `kubectl rollout history deployment/DEPLOYMENT [--revision=REVISION]` |
| Roll back (previous or specific) | `kubectl rollout undo deployment/DEPLOYMENT [--to-revision=REVISION]` |
| Pause / resume rollout | `kubectl rollout pause deployment/DEPLOYMENT` / `kubectl rollout resume deployment/DEPLOYMENT` |
| Rolling restart | `kubectl rollout restart deployment/DEPLOYMENT` |
| Switch existing Deployment to `Recreate` | `kubectl patch deployment DEPLOYMENT --type=merge -p '{"spec":{"strategy":{"type":"Recreate","rollingUpdate":null}}}'` |
| Label Deployment metadata only | `kubectl label deployment DEPLOYMENT KEY=VALUE` |
| Add Pod-template label (triggers rollout) | `kubectl patch deployment DEPLOYMENT -p '{"spec":{"template":{"metadata":{"labels":{"KEY":"VALUE"}}}}}'` |
| Expose via ClusterIP Service | `kubectl expose deployment DEPLOYMENT --port=80` |

## Quiz

<details>
<summary>1. Your team updates <code>deployment/DEPLOYMENT</code> from <code>IMAGE:v1</code> to <code>IMAGE:v2</code>, and <code>kubectl rollout status</code> reports a progress deadline failure. New Pods show <code>ImagePullBackOff</code> while old Pods stay Ready. What do you check first, and how do you recover if <code>IMAGE:v1</code> is known good?</summary>

Confirm the Deployment conditions (`Progressing=False`, `ProgressDeadlineExceeded`) and inspect the new Pods' Events to verify the pull error. Kubernetes takes no automatic rollback action on a stalled Deployment ([failed Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#failed-deployment)). If `IMAGE:v1` is known good, run `kubectl rollout undo deployment/DEPLOYMENT`, wait for `kubectl rollout status`, test a request through the Service, and fix the image reference before trying again.

</details>

<details>
<summary>2. You need to change both the image and memory limit of <code>deployment/DEPLOYMENT</code> in one rollout revision without copying an old <code>change-cause</code> annotation. What sequence should you use?</summary>

Run `kubectl rollout pause deployment/DEPLOYMENT`, apply the resource limit first (so no intermediate edit matches and renumbers a retained ReplicaSet), apply the image change, overwrite `kubernetes.io/change-cause`, and then run `kubectl rollout resume deployment/DEPLOYMENT`. Verify with `kubectl rollout status` and `kubectl rollout history deployment/DEPLOYMENT --revision=REVISION`.

</details>

<details>
<summary>3. A four-replica Deployment uses <code>maxSurge: 1</code> and <code>maxUnavailable: 0</code>. During an update, what limits apply to desired replicas and scale-down, and why can the rollout still stall?</summary>

The controller budgets at most `4 + 1 = 5` desired replicas across ReplicaSets, though terminating Pods can make the visible Pod count higher. Starting from four available Pods, the controller cannot scale down a healthy old Pod until a replacement becomes available (`Ready` for `minReadySeconds`). If no Node can schedule the surge Pod—or if the new Pod fails readiness—the rollout stalls.

</details>

<details>
<summary>4. You manually scaled <code>deployment/DEPLOYMENT</code> to zero while a HorizontalPodAutoscaler with <code>minReplicas: 2</code> targeted it. Later you raise the HPA <code>minReplicas</code> to 3, but replicas stay at 0. Why?</summary>

Manually scaling a Deployment to `0` disables an HPA that has a positive `minReplicas`. On Kubernetes {{exam-version ckad}}, changing `minReplicas` alone leaves the HPA disabled ([horizontal.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/horizontal.go#L810-L822)). Scale the target Deployment to at least `1` replica (`kubectl scale deployment DEPLOYMENT --replicas=1`) to reactivate the HPA.

</details>

<details>
<summary>5. You run <code>kubectl label deployment DEPLOYMENT environment=production</code>, but a Service selecting <code>environment=production</code> still has no backend endpoints in its EndpointSlices. What went wrong?</summary>

Services select **Pod** labels, not Deployment top-level metadata labels; Kubernetes can still publish an empty EndpointSlice with no backend addresses when zero Pods match ([reconciler.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/reconciler.go#L265-L278)). Move the label into `spec.template.metadata.labels` so the Deployment rolls out Pods carrying `environment=production`, then inspect the EndpointSlices' backend addresses.

</details>

<details>
<summary>6. A rollback to revision 2 succeeds, and revision 2 disappears while a newer revision number appears in <code>kubectl rollout history</code>. Did the rollback fail?</summary>

No. When the Deployment controller reuses an older ReplicaSet, it assigns that ReplicaSet the next highest revision number and removes the old number from history. Verify the restored image and Pod readiness on the active revision.

</details>

<details>
<summary>7. You want to switch an existing default <code>RollingUpdate</code> Deployment to <code>Recreate</code> because two versions cannot overlap. Why does patching only <code>strategy.type: Recreate</code> fail?</summary>

An existing `RollingUpdate` Deployment already has `spec.strategy.rollingUpdate` populated, and the API rejects `strategy.type: Recreate` whenever `rollingUpdate` is present ([validation.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/apps/validation/validation.go#L603-L609)). Set `strategy.type: Recreate` and remove `spec.strategy.rollingUpdate` (`"rollingUpdate": null` in a merge patch), plan for downtime, and enforce single-writer safety outside the Deployment strategy.

</details>

## Hands-On Exercise

<!-- exam-version-literal: example 1.36 1.38 --> Requirements: a Bash shell, Docker, kind v0.33.0, [`kubectl` 1.36–1.38](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl), and Docker Hub access. The hosted Killercoda lab has its own instructions.

Work through Setup, the five tasks, the Challenge, and Cleanup in order. Try each Goal yourself before opening its Hint or Solution, then run Check. In another terminal, run the export line first.

### Setup

```bash
kind get clusters            # kubedojo-ckad21 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-ckad21.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-ckad21 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

### Task 1: Preview YAML, Create, and Scale

**Goal:** Preview a 1-replica `api` Deployment (`nginx:1.30.9-alpine`) with `--dry-run=client -o yaml` without creating it on the cluster. Then create `webapp` with 2 replicas of `nginx:1.30.9-alpine`, wait for it to roll out, scale it to 5 replicas, and confirm scaling leaves rollout history at revision 1.

<details>
<summary>Hint</summary>

Use `kubectl create deployment api --image=nginx:1.30.9-alpine --replicas=1 --dry-run=client -o yaml` for the preview, `kubectl create deployment webapp --image=nginx:1.30.9-alpine --replicas=2`, `kubectl rollout status deployment/webapp --timeout=120s`, and `kubectl scale deployment webapp --replicas=5`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create deployment api --image=nginx:1.30.9-alpine --replicas=1 --dry-run=client -o yaml
kubectl create deployment webapp --image=nginx:1.30.9-alpine --replicas=2
kubectl rollout status deployment/webapp --timeout=120s
kubectl scale deployment webapp --replicas=5
kubectl rollout status deployment/webapp --timeout=120s
```

</details>

**Check:**

```bash
kubectl get deployments
kubectl get rs -l app=webapp
kubectl rollout history deployment/webapp
```

You should see only `webapp` (not `api`) at `5/5` READY, one ReplicaSet with `5` desired and `5` ready Pods, and a single revision `1` in rollout history. If `api` appears, READY is not `5/5`, or a revision `2` was created, `--dry-run=client` was omitted, scaling did not finish, or the Pod template was edited.

### Task 2: Rolling Updates, Change-Cause, and Rollback

**Goal:** Update `webapp` to `nginx:1.31.11-alpine` with `kubernetes.io/change-cause="Update nginx to 1.31.11-alpine"`, wait for the rollout, then update to `nginx:1.31.11` with `kubernetes.io/change-cause="Update nginx to 1.31.11"` and wait. Next, inspect history, roll back once to the previous revision (renumbering revision 2 to 4), and roll back explicitly to revision 1 (renumbering revision 1 to 5).

<details>
<summary>Hint</summary>

Chain `kubectl set image` and `kubectl annotate ... --overwrite` with `&&` so a failed image edit does not overwrite the old revision's cause, and wait with `kubectl rollout status` after each step. Run `kubectl rollout undo deployment/webapp`, wait, then run `kubectl rollout undo deployment/webapp --to-revision=1`.

</details>

<details>
<summary>Solution</summary>

Roll out the two new versions and inspect revisions 1 through 3:

```bash
kubectl set image deployment/webapp nginx=nginx:1.31.11-alpine &&
  kubectl annotate deployment webapp kubernetes.io/change-cause="Update nginx to 1.31.11-alpine" --overwrite
kubectl rollout status deployment/webapp --timeout=120s
kubectl set image deployment/webapp nginx=nginx:1.31.11 &&
  kubectl annotate deployment webapp kubernetes.io/change-cause="Update nginx to 1.31.11" --overwrite
kubectl rollout status deployment/webapp --timeout=120s
kubectl rollout history deployment/webapp
```

Roll back once to the previous template, then explicitly to revision 1:

```bash
kubectl rollout undo deployment/webapp
kubectl rollout status deployment/webapp --timeout=120s
kubectl rollout undo deployment/webapp --to-revision=1
kubectl rollout status deployment/webapp --timeout=120s
```

</details>

**Check:**

```bash
kubectl get deployment webapp -o wide
kubectl rollout history deployment/webapp
kubectl rollout history deployment/webapp --revision=5
```

You should see `webapp` at `5/5` READY running `nginx:1.30.9-alpine`, rollout history listing revisions `3`, `4`, and `5` (revisions `1` and `2` disappeared as their ReplicaSets were renumbered to `5` and `4`), and revision `5` showing `Image: nginx:1.30.9-alpine`. If revision `3` still shows the `1.31.11-alpine` cause or the active image is not `nginx:1.30.9-alpine`, the annotation was not overwritten or the second rollback targeted the wrong revision.

### Task 3: Pause, Batch Edits, and Resume

**Goal:** Pause `webapp` and batch three edits into a single revision (revision 6): a `128Mi` memory limit, image `nginx:1.31.11-alpine`, and `kubernetes.io/change-cause="Batch 1.31.11-alpine and 128Mi limit"`. Confirm history stays at revisions `3`, `4`, `5` while paused, then resume and wait for revision 6.

<details>
<summary>Hint</summary>

Set the memory limit (`kubectl set resources deployment/webapp -c nginx --limits=memory=128Mi`) **before** changing the image so the intermediate template does not match a retained ReplicaSet while paused. Overwrite `change-cause`, check `kubectl rollout history`, then run `kubectl rollout resume deployment/webapp`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl rollout pause deployment/webapp
kubectl set resources deployment/webapp -c nginx --limits=memory=128Mi
kubectl set image deployment/webapp nginx=nginx:1.31.11-alpine
kubectl annotate deployment webapp kubernetes.io/change-cause="Batch 1.31.11-alpine and 128Mi limit" --overwrite
kubectl rollout history deployment/webapp
kubectl rollout resume deployment/webapp
kubectl rollout status deployment/webapp --timeout=120s
```

</details>

**Check:**

```bash
kubectl rollout history deployment/webapp
kubectl rollout history deployment/webapp --revision=6
```

You should see revisions `3`, `4`, `5`, and `6` (with `Batch 1.31.11-alpine and 128Mi limit` on revision `6`), and revision `6` showing both `Image: nginx:1.31.11-alpine` and `memory: 128Mi`. If history jumps to revision `7` or omits `memory: 128Mi`, `webapp` was not paused before editing or the resource change ran after resuming.

### Task 4: Metadata Labels, Template Labels, and Rolling Restart

**Goal:** Add `environment=practice` to `webapp`'s top-level Deployment metadata and verify no Pods receive it. Next, patch `release=r7` into `spec.template.metadata.labels` (creating revision 7), then run a rolling restart without changing the image (creating revision 8 with `kubectl.kubernetes.io/restartedAt`).

<details>
<summary>Hint</summary>

Use `kubectl label deployment webapp environment=practice`, `kubectl patch deployment webapp -p '{"spec":{"template":{"metadata":{"labels":{"release":"r7"}}}}}'`, and `kubectl rollout restart deployment/webapp`, waiting with `kubectl rollout status` after each template edit.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl label deployment webapp environment=practice
kubectl get pods -l environment=practice
kubectl patch deployment webapp -p '{"spec":{"template":{"metadata":{"labels":{"release":"r7"}}}}}'
kubectl rollout status deployment/webapp --timeout=120s
kubectl rollout restart deployment/webapp
kubectl rollout status deployment/webapp --timeout=120s
```

</details>

**Check:**

```bash
kubectl get pods -l environment=practice
kubectl get pods -l app=webapp,release=r7
kubectl rollout history deployment/webapp --revision=8
```

You should see `No resources found in default namespace.` for `environment=practice`, five `1/1` Running Pods matching `app=webapp,release=r7`, and revision `8` showing the `kubectl.kubernetes.io/restartedAt` annotation with `nginx:1.31.11-alpine`. If `release=r7` matches zero Pods or revision `8` lacks `restartedAt`, the patch missed `spec.template.metadata.labels` or the restart did not complete.

### Task 5: Rolling Update Budget, History Limit, and `Recreate`

**Goal:** Apply a 4-replica `web-budget` Deployment (`nginx:1.30.9-alpine`) with `maxSurge: 1`, `maxUnavailable: 0`, `minReadySeconds: 5`, and `revisionHistoryLimit: 3`. Patch its container to `nginx:1.31.11-alpine` with a [required ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#restrictions) referenced via `envFrom` (`configMapRef.name: web-cfg`) so the single surge Pod waits while all 4 old Pods remain available. Inspect both ReplicaSets, create ConfigMap `web-cfg` to finish the rollout, then switch `web-budget` cleanly to `Recreate` (removing `spec.strategy.rollingUpdate`) and update its image to `nginx:1.31.11`.

<details>
<summary>Hint</summary>

Apply the Deployment with `kubectl apply -f -`, patch `spec.template` to add label `release: next`, image `nginx:1.31.11-alpine`, and `envFrom: [{configMapRef: {name: web-cfg}}]`, wait with `kubectl wait --for=create pod -l app=web-budget,release=next --timeout=60s`, and inspect `kubectl get rs -l app=web-budget`. Create `web-cfg` with `kubectl create configmap web-cfg --from-literal=RELEASE=next`, wait for rollout completion, then patch `--type=merge -p '{"spec":{"strategy":{"type":"Recreate","rollingUpdate":null}}}'` before running `kubectl set image`.

</details>

<details>
<summary>Solution</summary>

Create `web-budget`, start the ConfigMap-gated update, and observe the `4` old Ready / `1` new unready ReplicaSets:

```bash
kubectl apply -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web-budget
spec:
  replicas: 4
  minReadySeconds: 5
  revisionHistoryLimit: 3
  strategy:
    type: RollingUpdate
    rollingUpdate: {maxSurge: 1, maxUnavailable: 0}
  selector: {matchLabels: {app: web-budget}}
  template:
    metadata: {labels: {app: web-budget}}
    spec:
      containers:
      - name: nginx
        image: nginx:1.30.9-alpine
EOF
kubectl rollout status deployment/web-budget --timeout=120s
kubectl patch deployment web-budget -p '{"spec":{"template":{"metadata":{"labels":{"release":"next"}},"spec":{"containers":[{"name":"nginx","image":"nginx:1.31.11-alpine","envFrom":[{"configMapRef":{"name":"web-cfg"}}]}]}}}}'
kubectl wait --for=create pod -l app=web-budget,release=next --timeout=60s
kubectl get rs -l app=web-budget
```

Unblock the rollout by creating `web-cfg`, switch cleanly to `Recreate`, and release `nginx:1.31.11`:

```bash
kubectl create configmap web-cfg --from-literal=RELEASE=next
kubectl rollout status deployment/web-budget --timeout=120s
kubectl patch deployment web-budget --type=merge -p '{"spec":{"strategy":{"type":"Recreate","rollingUpdate":null}}}'
kubectl set image deployment/web-budget nginx=nginx:1.31.11
kubectl rollout status deployment/web-budget --timeout=120s
```

</details>

**Check:**

```bash
kubectl get deployment web-budget -o jsonpath='{.spec.strategy.type} {.spec.revisionHistoryLimit} {.spec.template.spec.containers[0].image}{"\n"}'
kubectl get deployment web-budget
kubectl rollout history deployment/web-budget
```

You should see `Recreate 3 nginx:1.31.11`, `web-budget` at `4/4` READY, and revisions `1`, `2`, and `3` in rollout history. If the strategy still prints `RollingUpdate` or your patch returned ``may not be specified when strategy `type` is 'Recreate'``, `spec.strategy.rollingUpdate` was not removed in the patch.

### Challenge: Expose, Diagnose a Stalled Release, and Recover

**Goal:** Create a 3-replica `shop` Deployment (`nginx:1.30.9-alpine`), expose it on port 80, start a `client` Pod (`nginx:1.30.9-alpine`, `--restart=Never`), and verify EndpointSlices and HTTP responses from `http://shop/`. Next, patch `shop` with `progressDeadlineSeconds: 25` and image `registry.invalid/nginx:broken`, watch `kubectl rollout status` fail after the progress deadline, and diagnose the stall top-down (Deployment conditions, ReplicaSets, Pods, and `--show-events=true` pull events). Finally, roll `shop` back and confirm `3/3` Ready Pods and HTTP recovery.

<details>
<summary>Hint</summary>

Use `kubectl expose deployment shop --port=80` and `kubectl run client --image=nginx:1.30.9-alpine --restart=Never`. Pass `--show-events=true` to `kubectl describe pods -l app=shop` so Events appear for every matching Pod, then recover with `kubectl rollout undo deployment/shop`.

</details>

<details>
<summary>Solution</summary>

Deploy `shop`, expose it, and start the `client` Pod:

```bash
kubectl create deployment shop --image=nginx:1.30.9-alpine --replicas=3
kubectl rollout status deployment/shop --timeout=120s
kubectl expose deployment shop --port=80
kubectl run client --image=nginx:1.30.9-alpine --restart=Never
kubectl wait pod/client --for=condition=Ready --timeout=120s
```

Verify live traffic, push the broken release, and diagnose the stalled rollout (expect `kubectl rollout status` to exit non-zero after 25 seconds with `exceeded its progress deadline`):

```bash
kubectl get endpointslices -l kubernetes.io/service-name=shop
kubectl exec client -- wget -T 5 -qO- http://shop/ | grep -m1 "Welcome to nginx!"
kubectl patch deployment shop -p '{"spec":{"progressDeadlineSeconds":25,"template":{"spec":{"containers":[{"name":"nginx","image":"registry.invalid/nginx:broken"}]}}}}'
kubectl rollout status deployment/shop --timeout=90s
kubectl get deployment shop -o jsonpath='{range .status.conditions[*]}{.type}{" "}{.status}{" "}{.reason}{"\n"}{end}'
kubectl get rs,pods -l app=shop
kubectl describe pods -l app=shop --show-events=true
```

Roll back to the working release:

```bash
kubectl rollout undo deployment/shop
kubectl rollout status deployment/shop --timeout=120s
```

</details>

**Check:**

```bash
kubectl get deployment shop -o wide
kubectl get endpointslices -l kubernetes.io/service-name=shop
kubectl exec client -- wget -T 5 -qO- http://shop/ | grep -m1 "Welcome to nginx!"
```

You should see `shop` at `3/3` READY running `nginx:1.30.9-alpine`, three backend addresses in the `shop` EndpointSlice, and `<title>Welcome to nginx!</title>` from `wget`. If `shop` still lists `registry.invalid/nginx:broken`, shows fewer than `3/3` READY, or `wget` fails, the rollback did not complete or the Service has no ready backends.

### Cleanup

```bash
kind delete cluster --name kubedojo-ckad21
rm -f "$HOME/kubedojo-ckad21.yaml"
```

## Learner check

After Task 4, explain why `kubectl rollout restart deployment/DEPLOYMENT` replaces Pods even though the image reference stayed the same, and describe what you check first if the restart stalls halfway.

<details>
<summary>Check your reasoning</summary>

`kubectl rollout restart` sets the `kubectl.kubernetes.io/restartedAt` annotation inside `spec.template.metadata.annotations`, which changes the Pod template and triggers a rollout under the Deployment's strategy. If it stalls halfway, check Deployment conditions (`Progressing`, `Available`), compare old and new ReplicaSets, and inspect non-Ready Pods and their Events for scheduling, quota, or readiness failures.

</details>

## Sources

- **Workloads & API:** [Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/), [ReplicaSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/), [StatefulSets](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/), [Labels and Selectors](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/labels/), [Resources](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/), [Resource Quotas](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/), [HPA maintenance mode](https://v1-37.docs.kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/#implicit-maintenance-mode-deactivation), [Event v1](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/event-v1/).
- **Operations & `kubectl`:** [Declarative config](https://v1-37.docs.kubernetes.io/docs/tasks/manage-kubernetes-objects/declarative-config/), [kubectl patch](https://v1-37.docs.kubernetes.io/docs/tasks/manage-kubernetes-objects/update-api-object-kubectl-patch/), [ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/) ([auto-updates](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)), [`create deployment`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_deployment/), [`expose`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_expose/), [`scale`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_scale/), [`set image`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_image/), [`rollout`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/), [Version skew](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl).
- **Lifecycle & Networking:** [Pod phase & restarts](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase), [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions), [Debug Services](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/#does-the-service-have-any-endpointslices).
- **Upstream controllers:** [`apps/v1/types.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/apps/v1/types.go#L529-L590), [`defaults.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/apps/v1/defaults.go#L38-L73), [`validation.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/apps/validation/validation.go#L588-L667), [`strategy.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/apps/deployment/strategy.go#L110-L124), [`deployment_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/deployment_controller.go#L521-L548) ([pause](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/deployment_controller.go#L628-L630)), [`controller_ref_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/controller_ref_manager.go#L69-L75) ([adoption](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/controller_ref_manager.go#L346-L358)), [`sync.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/sync.go#L55-L62) ([RS/annotations](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/sync.go#L140-L232), [paused scaling](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/sync.go#L307-L315)), [`deployment_util.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/util/deployment_util.go#L67-L101) ([annotations](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/util/deployment_util.go#L314-L330), [matching RS](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/util/deployment_util.go#L364-L370), [rounding](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/util/deployment_util.go#L883-L900)), [`horizontal.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/horizontal.go#L810-L822) ([`#L1038-L1044`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/horizontal.go#L1038-L1044)), [`endpointslice/reconciler.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/reconciler.go#L265-L278).
- **Upstream `kubectl`:** [`create_deployment.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_deployment.go#L211-L214), [`mapbasedselectorforobject.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/mapbasedselectorforobject.go#L70-L80), [`set_image.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/set/set_image.go#L248-L249) ([wildcard](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/set/set_image.go#L309-L312)), [`describe.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/describe/describe.go#L103-L104), [`rollout_status.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/rollout_status.go#L75-L92), [`rollback.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/rollback.go#L126-L133) ([selection](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/rollback.go#L229-L256)), [`objectresumer.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/objectresumer.go#L40-L44), [`objectrestarter.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/objectrestarter.go#L44-L52).

## Next Module

[Module 2.2: Helm Package Manager](../module-2.2-helm/) - Deploy and manage applications with Helm charts.
