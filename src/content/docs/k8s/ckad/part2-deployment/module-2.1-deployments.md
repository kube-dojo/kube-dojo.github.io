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

A **stateless application** does not depend on local data stored inside a specific Pod, so any identical Pod replica can serve the next request. A [Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/) is the standard Kubernetes controller for managing stateless application releases. A **controller** is a control loop that watches cluster state and works to make actual state match the desired state stored in the API.

A Deployment does not create Pods directly. Instead, the Deployment creates and manages one or more [ReplicaSets](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/), and each ReplicaSet maintains a desired count of identical Pods built from a Pod template. The scheduler then places those Pods onto cluster Nodes.

That extra layer makes safe releases possible. When you update a container image, the Deployment creates a new ReplicaSet for the new template, gradually scales the new ReplicaSet up, and scales the old ReplicaSet down. If a new image cannot be pulled, healthy old Pods can remain serving while you inspect the stalled rollout and roll back to the previous ReplicaSet. You will reproduce and recover from that exact failure in Drill 6.

In this module you will work through the full Deployment lifecycle on Kubernetes {{exam-version ckad}}. Lesson advice. Focus on the cause-and-effect chain from Deployment to ReplicaSet to Pod to Service so you can inspect any stuck rollout under exam time pressure without guessing.

## The Deployment Control Loop

A Deployment continuously compares the desired state in its `spec` with the observed state in its `status` ([Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/)). Each time you update the Pod template on an unpaused Deployment, the controller either creates a new ReplicaSet or reuses a retained ReplicaSet whose template already matches ([sync.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/sync.go#L140-L232)). If you delete a single Pod, its owning ReplicaSet creates a replacement to restore the desired replica count ([ReplicaSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/#how-a-replicaset-works)).

An **owner reference** (`metadata.ownerReferences`) links a child object back to the controller that manages it. For a Pod managed by a Deployment, follow the Pod's owner reference to its ReplicaSet, and follow the ReplicaSet's owner reference to the Deployment. During a rolling update with several active ReplicaSets, scaling the Deployment distributes the new desired count proportionally across the active sets ([proportional scaling](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#proportional-scaling)).

Think of the Deployment as a release manager, each ReplicaSet as a production line for one version, and the Pods as units coming off that line. A rollback scales an older ReplicaSet back up instead of editing running Pods in place. The diagram below abbreviates Pod names; [generated Pod names](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/#writing-a-replicaset-manifest) use their ReplicaSet's `.metadata.name` as part of their basis.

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
        | v1.30.9     |  | v1.30.9     |  | v1.30.9     |
        +-------------+  +-------------+  +-------------+
```

A **label** is a key-value pair attached to a Kubernetes object, and a **selector** is a query that matches objects by their labels ([Labels and Selectors](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/labels/)). In a Deployment, `spec.selector` must match the labels in `spec.template.metadata.labels` ([selector](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#selector)). Kubernetes treats `spec.selector` as immutable after creation in `apps/v1` ([label selector updates](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#label-selector-updates)). A Deployment claims ReplicaSets, and it ignores ReplicaSets already owned by a different controller ([deployment_controller.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/deployment_controller.go#L521-L548), [controller_ref_manager.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/controller_ref_manager.go#L69-L75)). Changing a Deployment's selector could orphan ReplicaSets it owns or adopt matching orphaned ReplicaSets.

Kubernetes tracks object versions with **generations**. On a Deployment, `metadata.generation` increments when you change `spec` or top-level `metadata.annotations` ([strategy.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/apps/deployment/strategy.go#L117-L123)). The controller writes the newest generation it has processed into `status.observedGeneration` ([types.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/apps/v1/types.go#L529-L533)). If `metadata.generation` is higher than `status.observedGeneration`, the controller has not yet finished reconciling your latest edit.

When creating a new ReplicaSet, the Deployment controller automatically adds a `pod-template-hash` label to that ReplicaSet and to the Pods it creates ([sync.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/sync.go#L148-L217), [pod-template-hash label](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#pod-template-hash-label)). That hash prevents sibling ReplicaSets created by the Deployment from selecting each other's Pods. A matching standalone ReplicaSet adopted by a Deployment receives an owner reference without automatically gaining `pod-template-hash` ([controller_ref_manager.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/controller_ref_manager.go#L346-L358)), so inspect `metadata.ownerReferences` to confirm ownership. Do not set `pod-template-hash` yourself, and do not confuse it with a rollout revision number.

Below is a complete standalone Deployment manifest. Metadata at the top describes the Deployment object itself. Under `spec`, `replicas` sets the desired Pod count (default `1` if omitted; [defaults.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/apps/v1/defaults.go#L38-L43)), `selector` defines which Pods belong to this Deployment, and `template` holds the nested Pod specification. Changing `spec.template` triggers a new rollout unless the Deployment is [paused](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#paused).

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

Resource **requests** tell the scheduler how much CPU and memory a Pod needs before it can be placed on a Node ([requests and limits](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#requests-and-limits)). Resource **limits** bound container usage: CPU limits throttle the container, whereas memory exceeding its limit can trigger an out-of-memory kill ([how pods with resource limits are run](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#how-pods-with-resource-limits-are-run)). Lesson advice. Include requests and limits in production manifests so a rollout does not stall unexpectedly on scheduling capacity or destabilize a Node.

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

Kubernetes supports two workflows for creating Deployments (inline `kubectl` patterns below show general syntax with uppercase placeholders; use `lab` instead of `kubectl` inside the Hands-On Exercise). An **imperative** command asks `kubectl` to create or modify an object directly, such as `kubectl create deployment DEPLOYMENT --image=IMAGE --replicas=N` ([kubectl create deployment](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_deployment/)). A **declarative** workflow writes the desired object in a YAML file and applies it with `kubectl apply -f FILE` ([declarative config](https://v1-37.docs.kubernetes.io/docs/tasks/manage-kubernetes-objects/declarative-config/)).

You can bridge both styles with a client-side preview: `kubectl create deployment DEPLOYMENT --image=IMAGE --replicas=N --dry-run=client -o yaml`. Because `--dry-run=client` prints the manifest locally without contacting the API server, you can redirect it to a file, add strategy or resource fields, and apply it cleanly. By default, `kubectl create deployment NAME` sets both `spec.selector.matchLabels` and `spec.template.metadata.labels` to `app=NAME` ([create_deployment.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_deployment.go#L211-L214)). Lesson advice. Use imperative commands for fast single-field tasks and `--dry-run=client -o yaml` whenever a task needs resources, probes, or strategy settings.

After creating a Deployment, inspect three layers separately:
1. Check the Deployment itself (`kubectl get deployment DEPLOYMENT`) to confirm the desired and Ready counts.
2. Check its ReplicaSets (`kubectl get rs -l app=NAME`) to see which Pod templates are active.
3. Check the Pods (`kubectl get pods -l app=NAME`) and their events (`kubectl describe pod POD_NAME`) to verify that containers actually started and became Ready.

Remember that `-l app=NAME` matches every Pod in the namespace carrying that label. Confirm the Deployment's `spec.selector` and the Pods' owner references before assuming every matched Pod belongs to that Deployment.

**Scaling** changes `spec.replicas` (for example with `kubectl scale deployment DEPLOYMENT --replicas=N`; [kubectl scale](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_scale/)). Because scaling does not alter `spec.template`, it does not create a new rollout revision ([scaling a Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#scaling-a-deployment)). Scaling to `0` stops all Pods while keeping the Deployment definition intact.

Another controller can overwrite a manual replica count. A **HorizontalPodAutoscaler (HPA)** automatically adjusts `spec.replicas` based on metrics. If an HPA has a positive `minReplicas` and you manually scale the target Deployment to `0`, the HPA disables scaling ([implicit maintenance mode deactivation](https://v1-37.docs.kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/#implicit-maintenance-mode-deactivation)). In Kubernetes {{exam-version ckad}}, changing `minReplicas` alone leaves a manually zeroed target disabled; you must scale the target Deployment to at least `1` replica to reactivate the HPA ([horizontal.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/horizontal.go#L810-L822), [horizontal.go#L1038-L1044](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/horizontal.go#L1038-L1044)).

Exposing a Deployment creates a **Service**, which gives clients a stable network name and IP address across Pod replacements. Running `kubectl expose deployment DEPLOYMENT --port=80` copies the Deployment's selector into the new Service ([kubectl expose](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_expose/#synopsis)). Automatic selector conversion requires non-empty `spec.selector.matchLabels` and **no** `spec.selector.matchExpressions`; even a single-value `In` expression is rejected by `kubectl expose` ([mapbasedselectorforobject.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/mapbasedselectorforobject.go#L70-L80)).

A **Namespace** isolates object names and acts as a boundary for access rules and resource limits. A **ResourceQuota** restricts total CPU, memory, or object counts in a namespace ([Resource Quotas](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/)). If a Deployment exists but creates zero Pods, inspect ReplicaSet events for quota or admission rejections before blaming the container image. Lesson advice. Practice in a dedicated disposable namespace so cleanup is safe and selectors do not catch unrelated workloads in other namespaces.

Pause and predict. A Deployment has three desired replicas, two Ready Pods, and one Pod stuck waiting for an image pull. What does the `READY` column of `kubectl get deployment DEPLOYMENT` show, and how do you find the pull error?

<details>
<summary>Check your prediction</summary>

Expect `2/3` in the `READY` column. List Pods with `kubectl get pods` to identify the non-Ready Pod, then run `kubectl describe pod POD_NAME` and read its Events to see the exact image pull failure.

</details>

## Rolling Updates and Strategy Math

A **rolling update** replaces Pods incrementally by scaling up the ReplicaSet for the new template while scaling down older ReplicaSets ([updating a Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#updating-a-deployment)). A simple update transitions between two ReplicaSets. If you trigger a second update before the first finishes (**rollover**), several older ReplicaSets can be scaling down at the same time ([rollover](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#rollover-aka-multiple-updates-in-flight)).

```mermaid
graph TD
    subgraph Deployment ["Deployment (Controller)"]
        D[web-app]
    end

    subgraph RS_New ["New ReplicaSet (v1.31.11)"]
        RS2[ReplicaSet 2]
        P4((Pod 4<br/>v1.31.11))
        P5((Pod 5<br/>v1.31.11))
    end

    subgraph RS_Old ["Old ReplicaSet (v1.30.9)"]
        RS1[ReplicaSet 1]
        P1((Pod 1<br/>v1.30.9))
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

| Field | What It Controls | Default | Rounding for Percentages |
|-------|------------------|---------|--------------------------|
| `maxSurge` | Extra desired replicas allowed above `spec.replicas` across all ReplicaSets | `25%` | Rounds **up** ([deployment_util.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/util/deployment_util.go#L883-L887)) |
| `maxUnavailable` | Desired Pods allowed to be unavailable during the update | `25%` | Rounds **down** ([deployment_util.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/util/deployment_util.go#L888-L891)) |

Work through a concrete example with `spec.replicas: 4`, `maxSurge: 1`, and `maxUnavailable: 0`:
- Maximum desired replicas across all ReplicaSets: `4 + 1 = 5`.
- Minimum required available replicas: `4 - 0 = 4`.
- Starting from 4 available old Pods, the controller creates 1 new Pod (reaching 5 desired replicas) and cannot scale down any healthy old Pod until a replacement becomes available.
- Unhealthy old Pods can still be scaled down, and a runtime failure can still drop availability below 4.
- Terminating Pods are not counted against the ReplicaSet desired count, so the visible Pod count in `kubectl get pods` can briefly exceed 5 while old Pods shut down ([updating a Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#updating-a-deployment)).

Setting both `maxSurge` and `maxUnavailable` to `0` (or `0%`) is rejected by API validation ([validation.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/apps/validation/validation.go#L593-L596)). If a small replica count causes percentages to resolve to `0` for both (for example, 1 replica with `maxSurge: 0` and `maxUnavailable: 25%`), the controller automatically allows `1` unavailable replica so the rollout can proceed ([deployment_util.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/util/deployment_util.go#L893-L900)). Lesson advice. Use explicit integers instead of percentages on small Deployments (1 to 4 replicas) when you want an exact, obvious budget.

A Pod being created is not the same as a Pod being **available**. A **readiness probe** tells Kubernetes whether a container is ready to serve requests, which controls the Pod's `Ready` condition ([container probes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#container-probes)). Without a readiness probe, Kubernetes can mark a container Ready as soon as it starts even while the application is still loading caches or opening downstream connections, so a rollout budget protects users only when readiness reflects real serving ability. `spec.minReadySeconds` (default `0`) sets how many seconds a newly Ready Pod must stay Ready without a container crash before the Deployment controller counts it as **available** ([minReadySeconds](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#min-ready-seconds)). Service routing uses **[EndpointSlice](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions)** readiness independently of `minReadySeconds`, though EndpointSlice updates and node proxy rules still take time to propagate.

To update a container image imperatively, name the container explicitly: `kubectl set image deployment/DEPLOYMENT CONTAINER=IMAGE` ([kubectl set image](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_image/)). Using `'*'` matches all containers, including init containers ([set_image.go#L248-L249](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/set/set_image.go#L248-L249), [set_image.go#L309-L312](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/set/set_image.go#L309-L312)). Setting an image to the value already in `spec.template` makes no template change and triggers no rollout.

You can record why a revision was created in the `kubernetes.io/change-cause` annotation on the Deployment (`kubectl annotate deployment DEPLOYMENT kubernetes.io/change-cause="REASON" --overwrite`; [checking rollout history](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#checking-rollout-history-of-a-deployment)). Important: the Deployment controller copies Deployment annotations (including `kubernetes.io/change-cause`) onto both the current matching ReplicaSet during sync and every new ReplicaSet it creates ([sync.go#L159-L168](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/sync.go#L159-L168), [sync.go#L225-L227](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/sync.go#L225-L227), [deployment_util.go#L314-L330](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/util/deployment_util.go#L314-L330)). If you leave an old `kubernetes.io/change-cause` on the Deployment, the next ReplicaSet inherits it—but overwriting it on an unpaused Deployment *before* editing `spec.template`, or after a failed or no-op edit, rewrites the current revision's cause instead. To keep history accurate, prefer applying the annotation together with the template edit in one manifest or patch so the change and its reason stay together. You can also remove the old annotation (`kubernetes.io/change-cause-`), annotate while paused after editing `spec.template` (Task 4), or chain `&&` to overwrite it only after verifying that the template edit succeeded (Tasks 2 and 5).

When you need to combine several template edits (such as an image change, a resource limit, and a new `change-cause` annotation) into a single rollout revision, pause the Deployment first with `kubectl rollout pause deployment/DEPLOYMENT`, apply the edits, and run `kubectl rollout resume deployment/DEPLOYMENT` ([pausing and resuming](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#pausing-and-resuming-a-deployment)). Existing Pods keep running while paused.

Pausing has two subtle rules in Kubernetes {{exam-version ckad}}:
- Pausing blocks creation of a new ReplicaSet, **not** scaling ([deployment_controller.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/deployment_controller.go#L628-L630), [sync.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/sync.go#L55-L62)). If a paused Deployment is scaled to `0`, editing its template to match a retained ReplicaSet and scaling back up can activate that retained set before you resume ([sync.go#L307-L315](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/sync.go#L307-L315), [deployment_util.go#L364-L370](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/util/deployment_util.go#L364-L370)).
- If an intermediate edit while paused matches a retained ReplicaSet's template, the controller can still renumber that retained ReplicaSet. You will prevent that in Task 4 by setting the memory limit before changing the image.

`RollingUpdate` is the default strategy. The alternative is `Recreate`, which terminates all existing Pods owned by the Deployment before creating new ones ([Recreate Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#recreate-deployment)). Expect a service outage during a `Recreate` rollout if no other backends serve traffic. Note that `Recreate` only governs controller rollouts: manually deleting a Pod can still overlap the terminating Pod with its replacement, so enforce single-writer locking inside the application or storage layer.

For a **new** Deployment, declare `strategy.type: Recreate` without a `rollingUpdate` block:

```yaml
spec:
  strategy:
    type: Recreate
```

For an **existing** Deployment that currently uses `RollingUpdate`, changing only `strategy.type` to `Recreate` fails validation because `spec.strategy.rollingUpdate` is still present (``Forbidden: may not be specified when strategy `type` is 'Recreate'``; [validation.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/apps/validation/validation.go#L603-L609), [kubectl patch docs](https://v1-37.docs.kubernetes.io/docs/tasks/manage-kubernetes-objects/update-api-object-kubectl-patch/#use-strategic-merge-patch-to-update-a-deployment-using-the-retainkeys-strategy)). You must set `strategy.type` to `Recreate` **and** remove `spec.strategy.rollingUpdate` (for example, by setting `"rollingUpdate": null` in a merge patch or deleting the `rollingUpdate` field in YAML). You will run that exact patch in Drill 2.

Lesson advice. Choose `Recreate` only when two application versions cannot safely run side by side. For web APIs, prefer `RollingUpdate` with readiness probes and backward-compatible releases—if version 2 writes data that version 1 cannot read, overlapping Pods can break users even when every Pod stays Ready, so plan database or protocol migrations so old and new versions can overlap first.

Do not confuse Deployments with **StatefulSets**, which give Pods stable network identities and persistent per-Pod storage for stateful systems ([StatefulSets](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/)). In Kubernetes {{exam-version ckad}}, StatefulSet `maxUnavailable` (`MaxUnavailableStatefulSet`) is Beta and enabled by default ([kube_features.go#L1839-L1843](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go#L1839-L1843)). It defaults to `1` and disallows `0`; note that although the documentation and API comment mention rounding up, the Kubernetes {{exam-version ckad}} StatefulSet controller rounds percentages **down** to at least `1` ([stateful_set_utils.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/statefulset/stateful_set_utils.go#L694-L709), [maximum unavailable pods](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/#maximum-unavailable-pods)). Lesson advice. Use an integer for StatefulSet `maxUnavailable` when you need an exact count, and pick StatefulSet only when stable identity or per-Pod storage is required.

```yaml
# StatefulSet spec fragment (not Deployment)
updateStrategy:
  type: RollingUpdate
  rollingUpdate:
    maxUnavailable: 2
```

Pause and predict. A five-replica Deployment uses `maxSurge: 2` and `maxUnavailable: 0`. All five available replicas fill the cluster's remaining CPU capacity so no new Pod can be scheduled. What happens when you start a rolling update?

<details>
<summary>Check your prediction</summary>

The controller creates two surge Pods, and both stay `Pending` because no Node has room for them. Because `maxUnavailable` is `0`, the controller will not scale down any of the five available old Pods. Lesson advice. Add cluster capacity or evaluate whether allowing one unavailable replica is acceptable before changing the strategy.

</details>

## Monitoring, Conditions, and Stalled Rollouts

Run `kubectl rollout status deployment/DEPLOYMENT --timeout=60s` to watch a rollout until it finishes ([kubectl rollout](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/)). The command exits `0` once `observedGeneration >= generation`, all desired replicas are updated, old replicas are scaled down, and all updated replicas are available ([rollout_status.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/rollout_status.go#L75-L92)). It exits non-zero either when your `--timeout` client timer expires or when the Deployment exceeds `progressDeadlineSeconds`.

Understand the replica counters in `status` ([types.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/apps/v1/types.go#L533-L560)):
- `updatedReplicas`, `readyReplicas`, and `availableReplicas` all exclude terminating Pods.
- `updatedReplicas` counts Pods matching the desired template, even if they are still `Pending`.
- `readyReplicas` counts Pods with `Ready=True` across all ReplicaSets.
- `availableReplicas` counts Ready Pods that have stayed Ready for at least `minReadySeconds`.
- `terminatingReplicas` counts terminating Pods when the `DeploymentReplicaSetTerminatingReplicas` feature gate is enabled (Beta and enabled by default in Kubernetes {{exam-version ckad}}; [terminating Pods](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#terminating-pods)).

Deployment **conditions** summarize controller health ([deployment status](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#deployment-status), [types.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/apps/v1/types.go#L575-L590)):

| Condition | Meaning | Key Reasons ([deployment_util.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/util/deployment_util.go#L67-L101)) |
|-----------|---------|------------------------------------------------------------------------------------------------------------------------------------------------------|
| `Available` | Whether minimum available replicas are met | `MinimumReplicasAvailable`, `MinimumReplicasUnavailable` |
| `Progressing` | Whether the rollout is making progress or complete | `ReplicaSetUpdated`, `NewReplicaSetAvailable`, `DeploymentPaused`, `ProgressDeadlineExceeded` |
| `ReplicaFailure` | Added when a Pod fails to be created or deleted (such as a quota or admission failure) | ReplicaSet creation/deletion failure reason |

`spec.progressDeadlineSeconds` defaults to `600` seconds ([defaults.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/apps/v1/defaults.go#L69-L72)) and must be strictly greater than `minReadySeconds` ([validation.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/apps/validation/validation.go#L663-L667)). If a rollout makes no progress within that window, the controller sets `Progressing=False` with reason `ProgressDeadlineExceeded` and keeps retrying—it does **not** roll back automatically ([failed Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#failed-deployment)). The progress timer is suspended while the Deployment is paused.

```yaml
spec:
  progressDeadlineSeconds: 600
```

When a rollout stalls, follow one consistent top-down diagnostic path. Lesson advice. Check layers in order—Deployment, ReplicaSet, Pod, Events—so you locate the root cause quickly instead of guessing:
1. **Deployment**: inspect conditions (`kubectl get deployment DEPLOYMENT -o jsonpath='{range .status.conditions[*]}{.type}{" "}{.status}{" "}{.reason}{"\n"}{end}'`) and `kubectl describe deployment DEPLOYMENT`.
2. **ReplicaSets**: run `kubectl get rs -l app=NAME` and `kubectl rollout history deployment/DEPLOYMENT` to see which revision owns which Pods. If a new ReplicaSet stays at `0` current Pods, check ReplicaSet events for quota or admission rejections.
3. **Pods**: run `kubectl get pods -l app=NAME` to see `Pending`, `ImagePullBackOff`, or `CrashLoopBackOff`.
4. **Events and Logs**: run `kubectl describe pod POD_NAME` (or `kubectl describe pods -l app=NAME --show-events=true`, because `kubectl describe` hides Events by default when multiple objects match; [describe.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/describe/describe.go#L103-L104)). Read Events from earliest warning forward, and remember that Events are best-effort records ([Event v1](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/event-v1/)).

Know what the three common Pod states indicate:
- `Pending`: the cluster accepted the Pod, but one or more containers have not been set up and made ready to run ([Pod phase](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase)). That covers both waiting to be scheduled (for example, insufficient CPU/memory, unsatisfied node selector, or an unbound PersistentVolumeClaim) and Node-side container setup after placement (such as pulling images). Check the `PodScheduled` condition or `.spec.nodeName` and Pod Events before attributing the stall to scheduling.
- `ImagePullBackOff`: the node cannot pull the container image (wrong image tag, unreachable registry, or missing pull credentials).
- `CrashLoopBackOff`: a container keeps exiting and restarting with exponential backoff ([container restarts](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#container-restarts)); inspect `kubectl logs POD_NAME --previous`, exit codes, and probes. Under `restartPolicy: Always`, even exit code `0` triggers restarts.

After fixing a Deployment that sits behind a Service, verify traffic end to end. Check the Service's EndpointSlices to verify backend addresses are populated (`kubectl get endpointslices -l kubernetes.io/service-name=SERVICE`; the older `Endpoints` API is deprecated) and test DNS plus an HTTP request from a client Pod ([debug Service](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/#does-the-service-have-any-endpointslices)).

Pause and predict. Someone updates a Deployment to `registry.invalid/nginx:broken`, which cannot be pulled. What happens to the new and old Pods, and how do you restore the previous working release?

<details>
<summary>Check your prediction</summary>

The new ReplicaSet creates Pods that fail image pulls (`ImagePullBackOff`) and never become Ready. Healthy old Pods remain running within the `maxUnavailable` budget. Inspect Deployment conditions, Pod events, and rollout history, then run `kubectl rollout undo deployment/DEPLOYMENT` if the previous revision is safe, watch `kubectl rollout status deployment/DEPLOYMENT`, and test the Service.

</details>

## Rollbacks, Restarts, and Revision History

A **rollback** (`kubectl rollout undo deployment/DEPLOYMENT`) restores an earlier Pod template from a retained ReplicaSet ([rolling back a Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#rolling-back-a-deployment)). Without `--to-revision`, `kubectl` selects the second-highest retained revision number ([rollback.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/rollback.go#L229-L256)). If the requested revision's template already matches the Deployment's current template, `kubectl` skips the rollback ([rollback.go#L130-L133](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/rollback.go#L130-L133)). You cannot roll back a paused Deployment; resume it first ([rollback.go#L126-L128](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/rollback.go#L126-L128)).

When a rollback reuses an older ReplicaSet, the controller assigns that ReplicaSet a **new, higher revision number**, and its old revision number disappears from `kubectl rollout history`. Always re-read `kubectl rollout history deployment/DEPLOYMENT` before specifying `--to-revision=REVISION`.

`spec.revisionHistoryLimit` controls how many old ReplicaSets the controller retains for rollback ([clean up policy](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#clean-up-policy)). It defaults to `10` ([defaults.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/apps/v1/defaults.go#L65-L68)). Once a rollout completes, excess old ReplicaSets are deleted; setting `revisionHistoryLimit: 0` deletes all old ReplicaSets after cleanup and removes rollback history.

```yaml
spec:
  revisionHistoryLimit: 5
```

A **rolling restart** (`kubectl rollout restart deployment/DEPLOYMENT`) replaces all Pods using the Deployment's configured strategy without changing the image reference. It works by writing a `kubectl.kubernetes.io/restartedAt` timestamp annotation into `spec.template.metadata.annotations`, which modifies the Pod template and starts a new rollout ([objectrestarter.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/objectrestarter.go#L44-L52)). Like rollback, restart is rejected if the Deployment is paused.

Restart is useful when an application only reads configuration at startup—for example, values injected from a ConfigMap via environment variables or a `subPath` volume mount. By contrast, an ordinary mounted ConfigMap volume updates automatically inside running Pods without a restart ([mounted ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)).

Lesson advice. Do not roll back automatically without checking the cause first. If a rollout stalled because of a ResourceQuota or full Nodes, rolling back will not fix the capacity issue; if a new release already changed an external database schema, rolling back the Pod template alone can break compatibility.

## Labels, Selectors, and Template Ownership

A Deployment has **two** separate `metadata.labels` sections, and editing them has completely different effects:
1. Top-level `metadata.labels` labels only the Deployment object itself. Changing it with `kubectl label deployment DEPLOYMENT KEY=VALUE` does **not** change Pod labels and does **not** trigger a rollout.
2. Template `spec.template.metadata.labels` sets the labels on created Pods. Changing it modifies the Pod template and triggers a rollout on an unpaused Deployment.

Every entry in `spec.selector.matchLabels` must also appear in `spec.template.metadata.labels`. You may add extra labels to `spec.template.metadata.labels` (such as `version: v1`) without adding them to `spec.selector`:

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

Lesson advice. Point Services at stable identity labels (like `app` and `tier`) rather than release labels (like `version`). If a Service selects `version=v1` and you roll out `version=v2`, the Service loses all endpoints until you update its selector too. Also never rely on editing a running Pod directly for permanent fixes: the next Pod the ReplicaSet creates will come from `spec.template` and discard your manual edit.

### Command Reference

The table below shows general `kubectl` syntax using uppercase placeholders (`DEPLOYMENT`, `CONTAINER`, `IMAGE`, `N`, `REVISION`, `KEY=VALUE`). Do **not** substitute practice names into plain `kubectl` inside the lab shell—Setup leaves your default kubeconfig untouched, so plain `kubectl` targets your active cluster instead of the lab. Inside the Hands-On Exercise, replace `kubectl` with `lab` (for example, `lab scale deployment webapp --replicas=5` or `lab rollout restart deployment/webapp`) so commands only target the private kind cluster and `ckad-deployments` namespace.

| Goal | General `kubectl` Syntax (use `lab` in the exercise) |
|------|-----------------|
| Create imperatively | `kubectl create deployment DEPLOYMENT --image=IMAGE --replicas=N` |
| Preview YAML without creating | `kubectl create deployment DEPLOYMENT --image=IMAGE --replicas=N --dry-run=client -o yaml` |
| Scale replicas | `kubectl scale deployment DEPLOYMENT --replicas=N` |
| Update container image | `kubectl set image deployment/DEPLOYMENT CONTAINER=IMAGE` |
| Record change cause | `kubectl annotate deployment DEPLOYMENT kubernetes.io/change-cause="REASON" --overwrite` |
| Update container resources | `kubectl set resources deployment/DEPLOYMENT -c CONTAINER --limits=cpu=200m,memory=512Mi` |
| Watch rollout completion | `kubectl rollout status deployment/DEPLOYMENT --timeout=120s` |
| Inspect Deployment conditions | `kubectl get deployment DEPLOYMENT -o jsonpath='{range .status.conditions[*]}{.type}{" "}{.status}{" "}{.reason}{"\n"}{end}'` |
| List rollout revisions | `kubectl rollout history deployment/DEPLOYMENT` |
| Inspect one revision | `kubectl rollout history deployment/DEPLOYMENT --revision=REVISION` |
| Roll back to previous revision | `kubectl rollout undo deployment/DEPLOYMENT` |
| Roll back to specific revision | `kubectl rollout undo deployment/DEPLOYMENT --to-revision=REVISION` |
| Pause / resume rollout | `kubectl rollout pause deployment/DEPLOYMENT` / `kubectl rollout resume deployment/DEPLOYMENT` |
| Rolling restart | `kubectl rollout restart deployment/DEPLOYMENT` |
| Switch existing Deployment to `Recreate` | `kubectl patch deployment DEPLOYMENT --type=merge -p '{"spec":{"strategy":{"type":"Recreate","rollingUpdate":null}}}'` |
| Label Deployment metadata only | `kubectl label deployment DEPLOYMENT KEY=VALUE` |
| Add Pod-template label (triggers rollout) | `kubectl patch deployment DEPLOYMENT -p '{"spec":{"template":{"metadata":{"labels":{"KEY":"VALUE"}}}}}'` |
| Expose via ClusterIP Service | `kubectl expose deployment DEPLOYMENT --port=80` |

## Patterns & Anti-Patterns

Lesson advice. Reliable Deployment operations come from predictable triggers, explicit capacity budgets, stable selectors, and end-to-end verification.

| Pattern | When to Use | Why It Helps |
|---------|-------------|--------------|
| Generate YAML with `--dry-run=client -o yaml`, then apply | The Deployment needs strategy, resources, probes, or labels | Gives valid structure quickly while keeping repeatable declarative config |
| Use small integers for `maxSurge` and `maxUnavailable` on 1–4 replicas | Small user-facing services with spare capacity | Avoids percentage rounding surprises and makes availability budgets explicit |
| Update `kubernetes.io/change-cause` on every release | Shared Deployments where rollbacks happen under pressure | Prevents a new ReplicaSet from inheriting an older release's cause |
| Diagnose top-down (Deployment → ReplicaSet → Pod → Events) | Any slow or stuck rollout | Separates controller, quota, scheduling, image pull, and app crashes cleanly |

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Editing running Pods for permanent fixes | Replacement Pods revert to `spec.template` | Update the Deployment template and verify the rollout |
| Using `Recreate` on ordinary web services | Terminates all Pods before creating replacements, causing downtime | Keep `RollingUpdate` and make versions backward-compatible |
| Ignoring `HorizontalPodAutoscaler` when scaling | HPA overwrites manual replica counts (or stays disabled after scaling to `0`) | Check for an HPA targeting the Deployment before scaling |
| Changing only `strategy.type: Recreate` on an existing Deployment | API rejects it while `spec.strategy.rollingUpdate` remains set | Set `strategy.type: Recreate` and remove `spec.strategy.rollingUpdate` |

## Decision Framework

Lesson advice. Map every operational request to the exact Kubernetes field it changes before typing a command. Commands in the table show general `kubectl` syntax with uppercase placeholders; use `lab` instead of `kubectl` inside the Hands-On Exercise.

| Situation | Primary Action | Follow-Up Check | Main Risk |
|-----------|----------------|-----------------|-----------|
| Need more or fewer identical Pods | `kubectl scale deployment DEPLOYMENT --replicas=N` | `kubectl get deployment DEPLOYMENT` and Pod readiness | An HPA may overwrite the count |
| Need a new container image | `kubectl set image deployment/DEPLOYMENT CONTAINER=IMAGE` | `kubectl rollout status deployment/DEPLOYMENT` | Wrong container name or bad image tag |
| Need several template edits in one revision | Pause, apply edits, update `change-cause`, resume | Compare `rollout history` before and after resume | Leaving the Deployment paused blocks future rollouts |
| Rollout is stalled | Inspect conditions, ReplicaSets, Pods, and `--show-events=true` | Choose patch forward or undo | Guessing from status without checking root cause |
| Previous template is safer | `kubectl rollout undo deployment/DEPLOYMENT` | Status, image, Pods, and Service request | Old template may be incompatible with new external state |
| Same template needs fresh Pods | `kubectl rollout restart deployment/DEPLOYMENT` | Status, new ReplicaSet, and Pod ages | Restart still requires capacity and readiness |
| Two versions cannot overlap during upgrade | Set `strategy.type: Recreate` and remove `strategy.rollingUpdate` | Plan for expected service gap | Downtime if no other backends serve traffic |

Lesson advice. During a live release problem, first check whether user traffic is currently healthy:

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

Note the healthy branch: run `kubectl rollout resume deployment/DEPLOYMENT` **only if you paused** the Deployment, because `kubectl rollout resume` returns an `is not paused` error on an unpaused Deployment ([objectresumer.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/objectresumer.go#L40-L44)).

## Did You Know?

- `kubectl rollout restart` writes the `kubectl.kubernetes.io/restartedAt` annotation into `spec.template.metadata.annotations` and rolls out using the Deployment's configured strategy—with `Recreate`, expect downtime ([objectrestarter.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/objectrestarter.go#L44-L52)).
- The default `revisionHistoryLimit` is **10** old ReplicaSets retained for rollback ([defaults.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/apps/v1/defaults.go#L65-L68)).
- The default Deployment strategy is `RollingUpdate` with `maxSurge: 25%` (rounded up) and `maxUnavailable: 25%` (rounded down) ([defaults.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/apps/v1/defaults.go#L44-L64), [deployment_util.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/util/deployment_util.go#L883-L891)).
- On Kubernetes {{exam-version ckad}}, `progressDeadlineSeconds` defaults to **600** seconds; exceeding it marks `Progressing=False` (`ProgressDeadlineExceeded`) without rolling back automatically ([defaults.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/apps/v1/defaults.go#L69-L72), [failed Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#failed-deployment)).

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Selector does not match template labels | Labels are treated as notes instead of controller wiring | Include every `spec.selector.matchLabels` entry in `spec.template.metadata.labels` |
| Changing only `strategy.type: Recreate` on a `RollingUpdate` Deployment | `spec.strategy.rollingUpdate` stays populated on the live object | Remove `spec.strategy.rollingUpdate` in the same patch or edit |
| Setting `maxUnavailable: 0` without spare cluster capacity | The controller needs room for surge Pods before removing healthy old Pods | Add capacity or allow bounded unavailability after checking risk |
| Forgetting to update `kubernetes.io/change-cause` | The controller copies Deployment annotations onto the matching ReplicaSet and each new ReplicaSet | Prefer applying it with the template change in one manifest or patch; otherwise remove `kubernetes.io/change-cause-`, annotate while paused after editing the template, or chain `&&` only after verifying the template edit succeeded |
| Labeling only Deployment metadata | `kubectl label deployment` edits top-level metadata, not Pods | Patch `spec.template.metadata.labels` when Pods need the label |
| Running `kubectl describe pods -l ...` without `--show-events=true` | `kubectl describe` hides Events by default when multiple objects match | Pass `--show-events=true` or describe one specific Pod by name |
| Rolling back without checking Service EndpointSlices | The Deployment can be Ready while a Service selector matches no Pods | Inspect EndpointSlices and send a real request through the Service |

## Quiz

<details>
<summary>1. Your team updates <code>deployment/DEPLOYMENT</code> from <code>IMAGE:v1</code> to <code>IMAGE:v2</code>, and <code>kubectl rollout status</code> reports a progress deadline failure. New Pods show <code>ImagePullBackOff</code>, while old Pods stay Ready. What do you check first, and how do you recover if <code>IMAGE:v1</code> is known good?</summary>

Confirm the Deployment conditions (`Progressing=False`, `ProgressDeadlineExceeded`), then inspect the new Pods' Events to verify the pull error. Kubernetes takes no automatic rollback action on a stalled Deployment—it only reports `Progressing=False` with reason `ProgressDeadlineExceeded` ([failed Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#failed-deployment)). If `IMAGE:v1` is known good, run `kubectl rollout undo deployment/DEPLOYMENT` and wait for `kubectl rollout status deployment/DEPLOYMENT`. Finally, test a request through the Service and fix the image reference before trying again.

</details>

<details>
<summary>2. You need to change both the image and memory limit of <code>deployment/DEPLOYMENT</code> in one rollout revision without copying an old <code>change-cause</code> annotation. What sequence should you use?</summary>

Run `kubectl rollout pause deployment/DEPLOYMENT`, apply the resource limit first (so no intermediate edit accidentally matches and renumbers a retained ReplicaSet), apply the image change, update `kubernetes.io/change-cause` with `--overwrite`, and then run `kubectl rollout resume deployment/DEPLOYMENT`. Verify completion with `kubectl rollout status` and inspect the new revision with `kubectl rollout history deployment/DEPLOYMENT --revision=REVISION`.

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

Services select **Pod** labels, not Deployment top-level metadata labels; Kubernetes can still publish an empty EndpointSlice with no backend addresses when zero Pods match ([reconciler.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/reconciler.go#L265-L278)). Move the label into `spec.template.metadata.labels` so the Deployment rolls out Pods carrying `environment=production`, then verify the new Pods and inspect the EndpointSlices' backend addresses.

</details>

<details>
<summary>6. A rollback to revision 2 succeeds, and revision 2 disappears while a newer revision number appears in <code>kubectl rollout history</code>. Did the rollback fail?</summary>

No. When the Deployment controller reuses an older ReplicaSet, it assigns that ReplicaSet the next highest revision number and removes the old number from history. Verify the restored image and Pod readiness on the active revision.

</details>

<details>
<summary>7. You want to switch an existing default <code>RollingUpdate</code> Deployment to <code>Recreate</code> because two versions cannot overlap. Why does patching only <code>strategy.type: Recreate</code> fail?</summary>

An existing `RollingUpdate` Deployment already has `spec.strategy.rollingUpdate` populated, and the API rejects `strategy.type: Recreate` whenever `rollingUpdate` is present ([validation.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/apps/validation/validation.go#L603-L609)). Set `strategy.type: Recreate` and remove `spec.strategy.rollingUpdate` (for example, `"rollingUpdate": null` in a merge patch). Plan for downtime during upgrades and enforce single-writer safety outside the Deployment strategy.

</details>

## Hands-On Exercise

<!-- exam-version-literal: example 1.36 1.38 --> Use a fresh Bash shell (4.2 or later), Docker, kind v0.33.0, [`kubectl` 1.36–1.38](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl), and Docker Hub access. Setup creates a private Kubernetes {{exam-version ckad}} kind cluster and the `ckad-deployments` namespace without touching your existing kubeconfig or clusters. The hosted Killercoda lab has its own instructions.

Work through the Tasks and Drills in order in one shell. For each exercise, read the Goal, try it yourself (open the Hint if needed), compare with the hidden Solution, and run the visible Check block. Every Check block fails with an error message when your state is wrong and passes when your work matches the goal. Finish with Cleanup.

### Setup

Run this block once to create your isolated cluster and define the lab helpers. Using `lab` instead of plain `kubectl` guarantees commands only talk to your private cluster and refuse to run unless Setup finished cleanly:

- `lab_ready` / `lab ARGS...` — checks that Setup finished cleanly and runs `kubectl` against this lab's kubeconfig, context, and `ckad-deployments` namespace.
- `ready DEPLOYMENT` — waits up to 120 seconds for `DEPLOYMENT` to finish rolling out.
- `read_history DEPLOYMENT` — reads `rollout history`; requires a successful command and at least one numbered revision (if a read fails, stop and retry before continuing).
- `compare_history BEFORE AFTER` — prints both history snapshots and fails if either is empty or if they differ.
- `checkpoint STEP` — verifies an intermediate goal before the next command erases its evidence and binds it to the live Deployment's UID.
- `wait_http POD SERVICE EXPECTED` — polls `http://SERVICE/` from `POD` up to 15 times until the response contains `EXPECTED`.
- `start_lab` / `cleanup_lab` — create or remove this shell's private kind cluster and temporary directory.

```bash
_lab_kubectl() {
  [[ -n ${dep_dir:-} && -n ${dep_name:-} && -n ${dep_node:-} && -f $dep_dir/config ]] || { echo "Run Setup first." >&2; return 1; }
  command kubectl --kubeconfig "${dep_dir:?Run Setup first.}/config" --cache-dir "${dep_dir:?Run Setup first.}/cache" \
    --context "kind-${dep_name:?Run Setup first.}" -n ckad-deployments "$@"
}
lab_ready() {
  [[ ${dep_ready:-0} == 1 && ${dep_dir:-} =~ ^/tmp/ckad-dep\.[[:alnum:]]{8}$ && -n ${dep_name:-} && -n ${dep_node:-} && -f $dep_dir/config ]] || { echo "Run Setup first." >&2; return 1; }
}
lab() {
  lab_ready || return 1
  _lab_kubectl "$@"
}
ready() { lab rollout status "deployment/$1" --timeout=120s; }
read_history() {
  local rows
  if ! rows=$(lab rollout history "deployment/$1") || ! grep -Eq '^[0-9]+[[:space:]]' <<<"$rows"; then
    echo "Cannot verify history for $1. Stop and retry the read." >&2
    return 1
  fi
  printf '%s\n' "$rows"
}
compare_history() {
  if [[ -z $1 || -z $2 ]]; then
    echo "Missing history. Comparison skipped." >&2
    return 1
  fi
  printf '%s\n' "$1" "$2"
  if [[ $1 != "$2" ]]; then
    echo "History changed. Inspect the revisions." >&2
    return 1
  fi
  echo "History unchanged."
}
checkpoint() {
  lab_ready || return 1
  local uid got hist ru cm rs cond
  case "${1:-}" in
    task1-api)
      uid=$(lab get deploy api -o jsonpath='{.metadata.uid}') || return 1
      got=$(lab get deploy api -o jsonpath='{.status.updatedReplicas}/{.status.readyReplicas}/{.status.availableReplicas}/{.spec.template.spec.containers[0].image}/{.metadata.annotations.deployment\.kubernetes\.io/revision}') || return 1
      [[ -n $uid && $got == "1/1/1/nginx:1.30.9-alpine/1" ]] || { echo "FAIL: checkpoint task1-api expected 1/1/1/nginx:1.30.9-alpine/1, got $got" >&2; return 1; }
      dep_marks[task1-api]=$uid
      ;;
    task1-webapp2)
      uid=$(lab get deploy webapp -o jsonpath='{.metadata.uid}') || return 1
      got=$(lab get deploy webapp -o jsonpath='{.status.updatedReplicas}/{.status.readyReplicas}/{.status.availableReplicas}/{.spec.template.spec.containers[0].image}/{.metadata.annotations.deployment\.kubernetes\.io/revision}') || return 1
      [[ -n $uid && $got == "2/2/2/nginx:1.30.9-alpine/1" ]] || { echo "FAIL: checkpoint task1-webapp2 expected 2/2/2/nginx:1.30.9-alpine/1, got $got" >&2; return 1; }
      dep_marks[task1-webapp2]=$uid
      ;;
    task4-paused)
      uid=$(lab get deploy webapp -o jsonpath='{.metadata.uid}') || return 1
      got=$(lab get deploy webapp -o jsonpath='{.spec.paused}/{.spec.template.spec.containers[0].image}/{.spec.template.spec.containers[0].resources.limits.memory}/{.metadata.annotations.kubernetes\.io/change-cause}') || return 1
      hist=$(lab rollout history deployment/webapp | awk '/^[0-9]+[[:space:]]/ {print $1}' | paste -sd,) || return 1
      [[ -n $uid && $got == "true/nginx:1.31.11-alpine/128Mi/Batch 1.31.11-alpine and 128Mi limit" && $hist == "3,4,5" ]] || { echo "FAIL: checkpoint task4-paused got $got (history $hist)" >&2; return 1; }
      dep_marks[task4-paused]=$uid
      ;;
    drill1-3)
      uid=$(lab get deploy drill1 -o jsonpath='{.metadata.uid}') || return 1
      got=$(lab get deploy drill1 -o jsonpath='{.status.updatedReplicas}/{.status.readyReplicas}/{.status.availableReplicas}/{.spec.template.spec.containers[0].image}/{.metadata.annotations.deployment\.kubernetes\.io/revision}') || return 1
      [[ -n $uid && $got == "3/3/3/nginx:1.30.9-alpine/1" ]] || { echo "FAIL: checkpoint drill1-3 expected 3/3/3/nginx:1.30.9-alpine/1, got $got" >&2; return 1; }
      dep_marks[drill1-3]=$uid
      ;;
    drill2-recreate)
      uid=$(lab get deploy drill2 -o jsonpath='{.metadata.uid}') || return 1
      got=$(lab get deploy drill2 -o jsonpath='{.spec.strategy.type}/{.status.updatedReplicas}/{.status.readyReplicas}/{.status.availableReplicas}/{.spec.template.spec.containers[0].image}/{.metadata.annotations.deployment\.kubernetes\.io/revision}') || return 1
      ru=$(lab get deploy drill2 -o jsonpath='{.spec.strategy.rollingUpdate}') || return 1
      [[ -n $uid && $got == "Recreate/1/1/1/nginx:1.30.9-alpine/1" && -z $ru ]] || { echo "FAIL: checkpoint drill2-recreate expected Recreate/1/1/1/nginx:1.30.9-alpine/1 with no rollingUpdate, got $got (rollingUpdate=$ru)" >&2; return 1; }
      dep_marks[drill2-recreate]=$uid
      ;;
    drill4-surge)
      uid=$(lab get deploy drill4 -o jsonpath='{.metadata.uid}') || return 1
      cm=$(lab get configmap drill4 --ignore-not-found -o name) || return 1
      [[ -z $cm ]] || { echo "FAIL: checkpoint drill4-surge requires configmap drill4 to be absent first" >&2; return 1; }
      got=$(lab get deploy drill4 -o jsonpath='{.spec.strategy.rollingUpdate.maxSurge}/{.spec.strategy.rollingUpdate.maxUnavailable}/{.spec.minReadySeconds}/{.spec.template.spec.containers[0].image}/{.metadata.annotations.deployment\.kubernetes\.io/revision}') || return 1
      [[ -n $uid && $got == "1/0/5/nginx:1.31.11-alpine/2" ]] || { echo "FAIL: checkpoint drill4-surge got $got" >&2; return 1; }
      rs=$(lab get rs -l app=drill4 -o 'custom-columns=SET:.metadata.name,DESIRED:.spec.replicas,AVAILABLE:.status.availableReplicas,IMAGE:.spec.template.spec.containers[0].image') || return 1
      awk '$4 == "nginx:1.30.9-alpine" && $2 == 4 && $3 == 4 {old++} $4 == "nginx:1.31.11-alpine" && $2 == 1 && ($3 == "<none>" || $3 == 0) {new++} END {exit !(NR == 3 && old == 1 && new == 1)}' <<<"$rs" || { echo "FAIL: checkpoint drill4-surge expected 4 old available and 1 new unavailable:" >&2; printf '%s\n' "$rs" >&2; return 1; }
      dep_marks[drill4-surge]=$uid
      ;;
    drill5-paused)
      uid=$(lab get deploy drill5 -o jsonpath='{.metadata.uid}') || return 1
      got=$(lab get deploy drill5 -o jsonpath='{.spec.paused}/{.spec.template.spec.containers[0].image}/{.spec.template.spec.containers[0].resources.requests.cpu}') || return 1
      hist=$(lab rollout history deployment/drill5 | awk '/^[0-9]+[[:space:]]/ {print $1}' | paste -sd,) || return 1
      [[ -n $uid && $got == "true/nginx:1.31.11-alpine/100m" && $hist == "1" ]] || { echo "FAIL: checkpoint drill5-paused got $got (history $hist)" >&2; return 1; }
      dep_marks[drill5-paused]=$uid
      ;;
    drill6-deadline)
      uid=$(lab get deploy production -o jsonpath='{.metadata.uid}') || return 1
      got=$(lab get deploy production -o jsonpath='{.spec.progressDeadlineSeconds}/{.spec.template.spec.containers[0].image}/{.metadata.annotations.deployment\.kubernetes\.io/revision}') || return 1
      cond=$(lab get deploy production -o jsonpath='{.status.conditions[?(@.type=="Progressing")].status}/{.status.conditions[?(@.type=="Progressing")].reason}') || return 1
      [[ -n $uid && $got == "25/registry.invalid/nginx:broken/2" && $cond == "False/ProgressDeadlineExceeded" ]] || { echo "FAIL: checkpoint drill6-deadline got $got ($cond)" >&2; return 1; }
      dep_marks[drill6-deadline]=$uid
      ;;
    *)
      echo "FAIL: unknown checkpoint '${1:-}'" >&2; return 1
      ;;
  esac
  echo "CHECKPOINT OK: $1"
}
wait_http() {
  local pod=$1 service=$2 expected=$3 attempt body=""
  for attempt in $(seq 1 15); do
    if body=$(lab exec "$pod" -- wget -T 5 -qO- "http://$service/" 2>&1) && grep -Fq "$expected" <<<"$body"; then
      printf '%s\n' "$body" | grep -Fm1 "$expected"
      return 0
    fi
    sleep 2
  done
  echo "FAIL: $service did not return '$expected' after 15 attempts (last: $body)" >&2
  return 1
}
start_lab() {
  [[ ! -v dep_dir ]] || { echo "Lab recorded in this shell. Run cleanup_lab first." >&2; return 1; }
  unset dep_ready dep_marks
  dep_daemon=$(docker info --format '{{.ID}}') && [[ -n $dep_daemon ]] || { unset dep_daemon; echo "Cannot identify Docker daemon." >&2; return 1; }
  dep_dir=$(mktemp -d /tmp/ckad-dep.XXXXXXXX) || { unset dep_dir dep_daemon; echo "Cannot create private directory." >&2; return 1; }
  dep_name=dep-$(printf %s "${dep_dir##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  unset dep_node
  local existing
  if ! existing=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    rmdir -- "${dep_dir:?Run start_lab instead.}" 2>/dev/null || true
    unset dep_dir dep_name dep_daemon dep_node
    echo "Cannot list kind clusters. Run cleanup_lab && start_lab." >&2
    return 1
  fi
  if grep -Fxq "$dep_name" <<<"$existing" || docker container inspect "$dep_name-control-plane" >/dev/null 2>&1; then
    rmdir -- "${dep_dir:?Run start_lab instead.}" 2>/dev/null || true
    unset dep_dir dep_name dep_daemon dep_node
    echo "Cluster name $dep_name already exists. Run cleanup_lab && start_lab." >&2
    return 1
  fi
  if ! KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "${dep_name:?Run start_lab instead.}" --kubeconfig "${dep_dir:?Run start_lab instead.}/config" --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5; then
    dep_node=$(docker inspect --format '{{.Id}}' "$dep_name-control-plane" 2>/dev/null) || unset dep_node
    echo "Start failed. Run cleanup_lab && start_lab." >&2
    return 1
  fi
  dep_node=$(docker inspect --format '{{.Id}}' "$dep_name-control-plane") && [[ -n $dep_node ]] || { unset dep_node; echo "Cannot identify node. See recovery below." >&2; return 1; }
  _lab_kubectl wait --for=condition=Ready node --all --timeout=180s &&
    _lab_kubectl create namespace ckad-deployments &&
    _lab_kubectl wait --for=create serviceaccount/default --timeout=60s &&
    _lab_kubectl version || { echo "Namespace or API check failed. Run cleanup_lab && start_lab." >&2; return 1; }
  declare -gA dep_marks=()
  dep_ready=1
}
cleanup_lab() {
  [[ -v dep_dir ]] || { echo "Nothing left to clean up."; return 0; }
  local names cluster
  if [[ ! $dep_dir =~ ^/tmp/ckad-dep\.[[:alnum:]]{8}$ ]]; then
    echo "Unexpected lab directory. Nothing removed." >&2; return 1
  fi
  cluster=dep-$(printf %s "${dep_dir##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  [[ $dep_name == "$cluster" ]] || { echo "Cluster name changed. Nothing removed." >&2; return 1; }
  if [[ -z $dep_daemon || $(docker info --format '{{.ID}}') != "$dep_daemon" ]]; then
    echo "Reconnect to the original Docker daemon." >&2; return 1
  fi
  names=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || { echo "Cannot list clusters. Retry cleanup." >&2; return 1; }
  if grep -Fxq "$dep_name" <<<"$names"; then
    [[ -n ${dep_node:-} && $(docker inspect --format '{{.Id}}' "$dep_name-control-plane") == "$dep_node" ]] || { echo "No matching node ID. Nothing removed. See recovery below." >&2; return 1; }
    unset dep_ready
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "${cluster:?Run cleanup_lab instead.}" --kubeconfig "${dep_dir:?Run cleanup_lab instead.}/config" || { echo "Deletion failed. Retry cleanup." >&2; return 1; }
    names=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) && ! grep -Fxq "$cluster" <<<"$names" || { echo "Cannot confirm deletion. Retry cleanup." >&2; return 1; }
  fi
  local file
  for file in config config.lock cache api.yaml; do
    [[ ! -e ${dep_dir:?Run cleanup_lab instead.}/${file:?Run cleanup_lab instead.} ]] || rm -r -- "${dep_dir:?Run cleanup_lab instead.}/${file:?Run cleanup_lab instead.}" || { echo "Cannot remove lab file $file." >&2; return 1; }
  done
  rmdir -- "${dep_dir:?Run cleanup_lab instead.}" || { echo "Check for other files, move them out and retry." >&2; return 1; }
  echo "Cleaned up $dep_name"
  unset dep_dir dep_name dep_daemon dep_node dep_ready dep_marks
}
start_lab
```

If Setup fails, resolve the underlying issue first (for example, check Docker using the [Docker Engine troubleshooting guide](https://docs.docker.com/engine/daemon/troubleshoot/) or restore network access) and run `cleanup_lab && start_lab` in this shell. In the rare case where Docker disconnects right after cluster creation before the node ID is recorded, inspect `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` on the original daemon, leave any name collision alone, confirm the node belongs to this run, set `dep_node=$(docker inspect --format '{{.Id}}' "${dep_name:?Run Setup first.}-control-plane")`, and run `cleanup_lab && start_lab`.

### Task 1: Create, Preview YAML, and Scale

**Goal:** Generate a declarative Deployment manifest for `api` (`nginx:1.30.9-alpine`, 1 replica) into `"$dep_dir/api.yaml"` using `--dry-run=client -o yaml`, apply it, wait until Ready, run `checkpoint task1-api`, and remove `api`. Then create `webapp` imperatively with 2 replicas of `nginx:1.30.9-alpine`, wait until Ready, run `checkpoint task1-webapp2`, scale it to 5 replicas, and prove that scaling leaves rollout history unchanged at revision 1.

<details>
<summary>Hint</summary>

Guard the file redirect with `lab_ready && lab create deployment api --image=nginx:1.30.9-alpine --replicas=1 --dry-run=client -o yaml > "${dep_dir:?Run Setup first.}/api.yaml"` so Setup failure cannot truncate an existing file, then run `lab apply -f "${dep_dir:?Run Setup first.}/api.yaml"`, `ready api`, `checkpoint task1-api`, and delete `api`. For `webapp`, create 2 replicas, run `ready webapp && checkpoint task1-webapp2`, record `before=$(read_history webapp)` before `lab scale deployment webapp --replicas=5`, wait with `ready webapp`, then compare with `after=$(read_history webapp)` and `compare_history "$before" "$after"`.

</details>

<details>
<summary>Task 1 solution</summary>

```bash
lab_ready && lab create deployment api --image=nginx:1.30.9-alpine --replicas=1 --dry-run=client -o yaml > "${dep_dir:?Run Setup first.}/api.yaml" &&
lab apply -f "${dep_dir:?Run Setup first.}/api.yaml" &&
ready api &&
checkpoint task1-api &&
lab delete deployment api --cascade=foreground &&
lab create deployment webapp --image=nginx:1.30.9-alpine --replicas=2 &&
ready webapp &&
checkpoint task1-webapp2 &&
lab get deployment webapp &&
before=$(read_history webapp) &&
lab scale deployment webapp --replicas=5 &&
ready webapp &&
lab get deployment webapp &&
lab get pods -l app=webapp &&
after=$(read_history webapp) &&
compare_history "$before" "$after"
```

</details>

**Check Task 1:**

```bash
check_task1() {
  local spec deps uid got hist
  lab_ready || return 1
  [[ -s $dep_dir/api.yaml ]] || { echo "FAIL: missing $dep_dir/api.yaml" >&2; return 1; }
  spec=$(lab create --dry-run=client -f "$dep_dir/api.yaml" -o jsonpath='{.kind}/{.metadata.name}/{.spec.replicas}/{.spec.template.spec.containers[0].image}') || { echo "FAIL: cannot parse $dep_dir/api.yaml" >&2; return 1; }
  [[ $spec == "Deployment/api/1/nginx:1.30.9-alpine" ]] || { echo "FAIL: expected api.yaml Deployment/api/1/nginx:1.30.9-alpine, got $spec" >&2; return 1; }
  [[ -n ${dep_marks[task1-api]:-} ]] || { echo "FAIL: run checkpoint task1-api after api is Ready and before deleting it" >&2; return 1; }
  deps=$(lab get deployment -o name | sort) || return 1
  [[ $deps == "deployment.apps/webapp" ]] || { echo "FAIL: expected only deployment.apps/webapp, got '${deps:-none}'" >&2; return 1; }
  uid=$(lab get deploy webapp -o jsonpath='{.metadata.uid}') || return 1
  [[ -n $uid && ${dep_marks[task1-webapp2]:-} == "$uid" ]] || { echo "FAIL: run checkpoint task1-webapp2 when webapp has 2 Ready replicas before scaling" >&2; return 1; }
  got=$(lab get deploy webapp -o jsonpath='{.status.updatedReplicas}/{.status.readyReplicas}/{.status.availableReplicas}/{.spec.template.spec.containers[0].image}/{.metadata.annotations.deployment\.kubernetes\.io/revision}') || return 1
  [[ $got == "5/5/5/nginx:1.30.9-alpine/1" ]] || { echo "FAIL: expected 5/5/5/nginx:1.30.9-alpine/1, got $got" >&2; return 1; }
  hist=$(lab rollout history deployment/webapp | awk '/^[0-9]+[[:space:]]/ {print $1}' | paste -sd,) || return 1
  [[ $hist == "1" ]] || { echo "FAIL: expected history 1, got $hist" >&2; return 1; }
  echo "PASS: Task 1 ($got; history $hist)"
}
check_task1
```

### Task 2: Rolling Update and Change-Cause Annotations

**Goal:** Update `webapp` to `nginx:1.31.11-alpine` with `kubernetes.io/change-cause="Update nginx to 1.31.11-alpine"`, wait for completion, then update to `nginx:1.31.11` with `kubernetes.io/change-cause="Update nginx to 1.31.11"`. Inspect revisions 1, 2, and 3 to match each revision to its image and cause.

<details>
<summary>Hint</summary>

Chain `lab set image deployment/webapp nginx=IMAGE && lab annotate deployment webapp kubernetes.io/change-cause="REASON" --overwrite && ready webapp`, and verify the image actually changed before annotating—a wrong container name or no-op edit leaves the prior ReplicaSet matched and causes a separate `annotate` command to overwrite the old revision's reason. (In production, prefer a single manifest or patch so the template change and `change-cause` stay together.) Remember to overwrite the annotation on the second update so revision 3 does not inherit revision 2's cause.

</details>

<details>
<summary>Task 2 solution</summary>

```bash
lab set image deployment/webapp nginx=nginx:1.31.11-alpine &&
lab annotate deployment webapp kubernetes.io/change-cause="Update nginx to 1.31.11-alpine" --overwrite &&
ready webapp &&
lab rollout history deployment/webapp &&
lab set image deployment/webapp nginx=nginx:1.31.11 &&
lab annotate deployment webapp kubernetes.io/change-cause="Update nginx to 1.31.11" --overwrite &&
ready webapp &&
lab rollout history deployment/webapp &&
lab rollout history deployment/webapp --revision=1 &&
lab rollout history deployment/webapp --revision=2 &&
lab rollout history deployment/webapp --revision=3
```

</details>

**Check Task 2:**

```bash
check_task2() {
  local got hist cause2 cause3 r1 r2 r3
  got=$(lab get deploy webapp -o jsonpath='{.status.updatedReplicas}/{.status.readyReplicas}/{.status.availableReplicas}/{.spec.template.spec.containers[0].image}/{.metadata.annotations.deployment\.kubernetes\.io/revision}') || return 1
  [[ $got == "5/5/5/nginx:1.31.11/3" ]] || { echo "FAIL: expected 5/5/5/nginx:1.31.11/3, got $got" >&2; return 1; }
  hist=$(lab rollout history deployment/webapp | awk '/^[0-9]+[[:space:]]/ {print $1}' | paste -sd,) || return 1
  [[ $hist == "1,2,3" ]] || { echo "FAIL: expected history 1,2,3, got $hist" >&2; return 1; }
  r1=$(lab rollout history deployment/webapp --revision=1 -o jsonpath='{.spec.template.spec.containers[0].image}') || return 1
  r2=$(lab rollout history deployment/webapp --revision=2 -o jsonpath='{.spec.template.spec.containers[0].image}') || return 1
  r3=$(lab rollout history deployment/webapp --revision=3 -o jsonpath='{.spec.template.spec.containers[0].image}') || return 1
  cause2=$(lab rollout history deployment/webapp --revision=2 -o jsonpath='{.metadata.annotations.kubernetes\.io/change-cause}') || return 1
  cause3=$(lab rollout history deployment/webapp --revision=3 -o jsonpath='{.metadata.annotations.kubernetes\.io/change-cause}') || return 1
  [[ $r1 == "nginx:1.30.9-alpine" && $r2 == "nginx:1.31.11-alpine" && $r3 == "nginx:1.31.11" ]] || { echo "FAIL: unexpected revision images ($r1, $r2, $r3)" >&2; return 1; }
  [[ $cause2 == "Update nginx to 1.31.11-alpine" ]] || { echo "FAIL: expected revision 2 change-cause 'Update nginx to 1.31.11-alpine', got '$cause2'" >&2; return 1; }
  [[ $cause3 == "Update nginx to 1.31.11" ]] || { echo "FAIL: expected revision 3 change-cause 'Update nginx to 1.31.11', got '$cause3'" >&2; return 1; }
  echo "PASS: Task 2 ($got; cause: $cause3)"
}
check_task2
```

### Task 3: Rollback

**Goal:** Roll `webapp` back to its previous template (creating revision 4), inspect the restored image and history, then roll back explicitly to revision 1 (creating revision 5) and inspect history again.

<details>
<summary>Hint</summary>

Run `lab rollout undo deployment/webapp` first, wait with `ready webapp`, inspect `lab rollout history deployment/webapp`, then run `lab rollout undo deployment/webapp --to-revision=1` and wait with `ready webapp`.

</details>

<details>
<summary>Task 3 solution</summary>

```bash
lab rollout undo deployment/webapp &&
ready webapp &&
lab describe deployment webapp | grep Image &&
lab rollout history deployment/webapp &&
lab rollout history deployment/webapp --revision=1 &&
lab rollout undo deployment/webapp --to-revision=1 &&
ready webapp &&
lab describe deployment webapp | grep Image &&
lab rollout history deployment/webapp
```

</details>

**Check Task 3:**

```bash
check_task3() {
  local got hist r4 r5
  got=$(lab get deploy webapp -o jsonpath='{.status.updatedReplicas}/{.status.readyReplicas}/{.status.availableReplicas}/{.spec.template.spec.containers[0].image}/{.metadata.annotations.deployment\.kubernetes\.io/revision}') || return 1
  [[ $got == "5/5/5/nginx:1.30.9-alpine/5" ]] || { echo "FAIL: expected 5/5/5/nginx:1.30.9-alpine/5, got $got" >&2; return 1; }
  hist=$(lab rollout history deployment/webapp | awk '/^[0-9]+[[:space:]]/ {print $1}' | paste -sd,) || return 1
  [[ $hist == "3,4,5" ]] || { echo "FAIL: expected history 3,4,5, got $hist" >&2; return 1; }
  r4=$(lab rollout history deployment/webapp --revision=4 -o jsonpath='{.spec.template.spec.containers[0].image}') || return 1
  r5=$(lab rollout history deployment/webapp --revision=5 -o jsonpath='{.spec.template.spec.containers[0].image}') || return 1
  [[ $r4 == "nginx:1.31.11-alpine" && $r5 == "nginx:1.30.9-alpine" ]] || { echo "FAIL: unexpected images r4=$r4 r5=$r5" >&2; return 1; }
  echo "PASS: Task 3 ($got; history $hist)"
}
check_task3
```

### Task 4: Pause, Batch Changes, and Update Change-Cause

**Goal:** Pause `webapp` and batch three edits into a single revision (revision 6): a memory limit of `128Mi`, an image update to `nginx:1.31.11-alpine`, and `kubernetes.io/change-cause="Batch 1.31.11-alpine and 128Mi limit"`. Prove history does not change while paused and run `checkpoint task4-paused`, then resume and verify revision 6 carries all three updates.

<details>
<summary>Hint</summary>

Set the memory limit (`lab set resources deployment/webapp -c nginx --limits=memory=128Mi`) **before** changing the image so the intermediate template does not match a retained ReplicaSet and renumber it while paused. Update `kubernetes.io/change-cause` with `--overwrite` and run `checkpoint task4-paused` before `lab rollout resume deployment/webapp`, then wait with `ready webapp`.

</details>

<details>
<summary>Task 4 solution</summary>

```bash
before=$(read_history webapp) &&
lab rollout pause deployment/webapp &&
lab set resources deployment/webapp -c nginx --limits=memory=128Mi &&
lab set image deployment/webapp nginx=nginx:1.31.11-alpine &&
lab annotate deployment webapp kubernetes.io/change-cause="Batch 1.31.11-alpine and 128Mi limit" --overwrite &&
paused=$(read_history webapp) &&
compare_history "$before" "$paused" &&
checkpoint task4-paused &&
lab rollout resume deployment/webapp &&
ready webapp &&
lab rollout history deployment/webapp &&
lab rollout history deployment/webapp --revision=6
```

</details>

**Check Task 4:**

```bash
check_task4() {
  local uid got hist mem cause is_paused
  uid=$(lab get deploy webapp -o jsonpath='{.metadata.uid}') || return 1
  [[ -n $uid && ${dep_marks[task4-paused]:-} == "$uid" ]] || { echo "FAIL: run checkpoint task4-paused while webapp is paused with all batched edits before resuming" >&2; return 1; }
  is_paused=$(lab get deploy webapp -o jsonpath='{.spec.paused}') || return 1
  [[ -z $is_paused || $is_paused == "false" ]] || { echo "FAIL: webapp is still paused" >&2; return 1; }
  got=$(lab get deploy webapp -o jsonpath='{.status.updatedReplicas}/{.status.readyReplicas}/{.status.availableReplicas}/{.spec.template.spec.containers[0].image}/{.metadata.annotations.deployment\.kubernetes\.io/revision}') || return 1
  [[ $got == "5/5/5/nginx:1.31.11-alpine/6" ]] || { echo "FAIL: expected 5/5/5/nginx:1.31.11-alpine/6, got $got" >&2; return 1; }
  hist=$(lab rollout history deployment/webapp | awk '/^[0-9]+[[:space:]]/ {print $1}' | paste -sd,) || return 1
  [[ $hist == "3,4,5,6" ]] || { echo "FAIL: expected history 3,4,5,6, got $hist" >&2; return 1; }
  mem=$(lab rollout history deployment/webapp --revision=6 -o jsonpath='{.spec.template.spec.containers[0].resources.limits.memory}') || return 1
  cause=$(lab rollout history deployment/webapp --revision=6 -o jsonpath='{.metadata.annotations.kubernetes\.io/change-cause}') || return 1
  [[ $mem == "128Mi" ]] || { echo "FAIL: expected memory limit 128Mi, got $mem" >&2; return 1; }
  [[ $cause == "Batch 1.31.11-alpine and 128Mi limit" ]] || { echo "FAIL: expected updated change-cause on revision 6, got '$cause'" >&2; return 1; }
  echo "PASS: Task 4 ($got; mem=$mem; cause: $cause)"
}
check_task4
```

### Task 5: Template Labels vs Metadata Labels, and Rolling Restart

**Goal:** Add `environment=practice` to the `webapp` Deployment's top-level metadata (confirming no Pod gets it and revision stays `6`). Next, patch `release=r7` into `spec.template.metadata.labels` and wait for the rollout to finish (creating revision `7` on Pods). Finally, run a rolling restart without changing the image reference and wait for completion (creating revision `8` with `kubectl.kubernetes.io/restartedAt`).

<details>
<summary>Hint</summary>

Use `lab label deployment webapp environment=practice` for Deployment metadata, chain `lab patch deployment webapp -p '{"spec":{"template":{"metadata":{"labels":{"release":"r7"}}}}}' && lab annotate ... && ready webapp` for Pod labels, and chain `lab rollout restart deployment/webapp && lab annotate ... && ready webapp` for the restart. Wait with `ready webapp` after each template edit so revisions 7 and 8 stay separate.

</details>

<details>
<summary>Task 5 solution</summary>

```bash
before=$(read_history webapp) &&
lab label deployment webapp environment=practice &&
after=$(read_history webapp) &&
compare_history "$before" "$after" &&
lab get pods -l environment=practice &&
lab patch deployment webapp -p '{"spec":{"template":{"metadata":{"labels":{"release":"r7"}}}}}' &&
lab annotate deployment webapp kubernetes.io/change-cause="Add release=r7 template label" --overwrite &&
ready webapp &&
lab get pods -l app=webapp,release=r7 &&
lab rollout restart deployment/webapp &&
lab annotate deployment webapp kubernetes.io/change-cause="Rolling restart webapp" --overwrite &&
ready webapp &&
lab get rs -l app=webapp &&
lab get pods -l app=webapp,release=r7 &&
lab rollout history deployment/webapp --revision=8
```

</details>

**Check Task 5:**

```bash
check_task5() {
  local got hist dlabel env_pods active_rel active_ready restarted
  dlabel=$(lab get deploy webapp -o jsonpath='{.metadata.labels.environment}') || return 1
  [[ $dlabel == "practice" ]] || { echo "FAIL: Deployment metadata label environment=practice missing" >&2; return 1; }
  env_pods=$(lab get pods -l environment=practice -o name) || return 1
  [[ -z $env_pods ]] || { echo "FAIL: metadata-only label should not appear on Pods" >&2; return 1; }
  active_rel=$(lab get rs -l app=webapp -o jsonpath='{.items[?(@.spec.replicas==5)].spec.template.metadata.labels.release}') || return 1
  active_ready=$(lab get rs -l app=webapp -o jsonpath='{.items[?(@.spec.replicas==5)].status.readyReplicas}') || return 1
  [[ $active_rel == "r7" && $active_ready == "5" ]] || { echo "FAIL: expected active RS with release=r7 and 5 ready Pods, got release=$active_rel ready=$active_ready" >&2; return 1; }
  got=$(lab get deploy webapp -o jsonpath='{.status.updatedReplicas}/{.status.readyReplicas}/{.status.availableReplicas}/{.spec.template.spec.containers[0].image}/{.metadata.annotations.deployment\.kubernetes\.io/revision}') || return 1
  [[ $got == "5/5/5/nginx:1.31.11-alpine/8" ]] || { echo "FAIL: expected 5/5/5/nginx:1.31.11-alpine/8, got $got" >&2; return 1; }
  hist=$(lab rollout history deployment/webapp | awk '/^[0-9]+[[:space:]]/ {print $1}' | paste -sd,) || return 1
  [[ $hist == "3,4,5,6,7,8" ]] || { echo "FAIL: expected history 3,4,5,6,7,8, got $hist" >&2; return 1; }
  restarted=$(lab get deploy webapp -o jsonpath='{.spec.template.metadata.annotations.kubectl\.kubernetes\.io/restartedAt}') || return 1
  [[ -n $restarted ]] || { echo "FAIL: missing kubectl.kubernetes.io/restartedAt annotation" >&2; return 1; }
  echo "PASS: Task 5 ($got; history $hist; release=$active_rel; restartedAt=$restarted)"
}
check_task5
```

### Task 6: Cleanup `webapp`

**Goal:** Delete `webapp` using [foreground cascading deletion](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/garbage-collection/#foreground-deletion) (`--cascade=foreground`, which waits for blocking dependents—those with `blockOwnerDeletion: true`, such as this lab Deployment's controller-owned ReplicaSets and Pods—before removing the owner) and confirm that no Deployment, ReplicaSet, or Pod matching `app=webapp` remains while `ckad-deployments` stays Active.

<details>
<summary>Hint</summary>

Run `lab delete deployment webapp --cascade=foreground --ignore-not-found` and inspect `lab get deployments,rs,pods -l app=webapp`.

</details>

<details>
<summary>Task 6 solution</summary>

```bash
lab delete deployment webapp --cascade=foreground --ignore-not-found &&
lab get deployments,rs,pods -l app=webapp
```

</details>

**Check Task 6:**

```bash
check_task6() {
  local left ns
  left=$(lab get deployments,rs,pods -l app=webapp -o name) || return 1
  [[ -z $left ]] || { echo "FAIL: resources still exist: $left" >&2; return 1; }
  ns=$(lab get ns ckad-deployments -o jsonpath='{.status.phase}') || return 1
  [[ $ns == "Active" ]] || { echo "FAIL: namespace phase is $ns" >&2; return 1; }
  echo "PASS: Task 6 (webapp removed, namespace Active)"
}
check_task6
```

### Timed Practice Drills

Use the same cluster and namespace. Solve each drill before opening its solution. Run each required `checkpoint` before the transition that erases intermediate evidence, then run the visible Check block—if the Check fails, your drill resources remain in place so you can fix the mistake; once the Check passes, it removes the drill resources automatically.

### Drill 1: Basic Deployment and Scaling (Target: 2 minutes)

**Goal:** Create `drill1` with 3 replicas of `nginx:1.30.9-alpine`, wait for Ready, run `checkpoint drill1-3`, then scale to 5 replicas and wait for Ready.

<details>
<summary>Hint</summary>

Use `lab create deployment drill1 --image=nginx:1.30.9-alpine --replicas=3`, `ready drill1`, `checkpoint drill1-3`, `lab scale deployment drill1 --replicas=5`, and `ready drill1`.

</details>

<details>
<summary>Drill 1 solution</summary>

```bash
lab create deployment drill1 --image=nginx:1.30.9-alpine --replicas=3 &&
ready drill1 &&
checkpoint drill1-3 &&
lab get deployment drill1 &&
lab scale deployment drill1 --replicas=5 &&
ready drill1 &&
lab get deployment drill1
```

</details>

**Check Drill 1:**

```bash
check_drill1() {
  local uid got
  uid=$(lab get deploy drill1 -o jsonpath='{.metadata.uid}') || return 1
  [[ -n $uid && ${dep_marks[drill1-3]:-} == "$uid" ]] || { echo "FAIL: run checkpoint drill1-3 when drill1 has 3 Ready replicas before scaling" >&2; return 1; }
  got=$(lab get deploy drill1 -o jsonpath='{.status.updatedReplicas}/{.status.readyReplicas}/{.status.availableReplicas}/{.spec.template.spec.containers[0].image}/{.metadata.annotations.deployment\.kubernetes\.io/revision}') || return 1
  [[ $got == "5/5/5/nginx:1.30.9-alpine/1" ]] || { echo "FAIL: expected 5/5/5/nginx:1.30.9-alpine/1, got $got" >&2; return 1; }
  echo "PASS: Drill 1 ($got)"
}
check_drill1 && lab delete deployment drill1 --cascade=foreground && unset 'dep_marks[drill1-3]'
```

### Drill 2: Switch to `Recreate` and Update the Image (Target: 3 minutes)

**Goal:** Create `drill2` with `nginx:1.30.9-alpine`, switch its strategy from `RollingUpdate` to `Recreate` cleanly (removing `spec.strategy.rollingUpdate`), run `checkpoint drill2-recreate` to verify `Recreate` is active before the release, and then update the image to `nginx:1.31.11-alpine` under `Recreate`.

<details>
<summary>Hint</summary>

Create `drill2` and wait with `ready drill2`. A merge patch setting only `strategy.type` to `Recreate` fails because `rollingUpdate` is still set; switch strategy first with `lab patch deployment drill2 --type=merge -p '{"spec":{"strategy":{"type":"Recreate","rollingUpdate":null}}}'`, verify with `checkpoint drill2-recreate`, then run `lab set image deployment/drill2 nginx=nginx:1.31.11-alpine` and `ready drill2`.

</details>

<details>
<summary>Drill 2 solution</summary>

```bash
lab create deployment drill2 --image=nginx:1.30.9-alpine &&
ready drill2 &&
lab patch deployment drill2 --type=merge -p '{"spec":{"strategy":{"type":"Recreate","rollingUpdate":null}}}' &&
checkpoint drill2-recreate &&
lab set image deployment/drill2 nginx=nginx:1.31.11-alpine &&
ready drill2 &&
lab get deployment drill2 -o jsonpath='{.spec.strategy.type}{" "}{.spec.template.spec.containers[0].image}{"\n"}'
```

</details>

**Check Drill 2:**

```bash
check_drill2() {
  local uid r1 got ru
  uid=$(lab get deploy drill2 -o jsonpath='{.metadata.uid}') || return 1
  [[ -n $uid && ${dep_marks[drill2-recreate]:-} == "$uid" ]] || { echo "FAIL: run checkpoint drill2-recreate after switching to Recreate and before updating the image" >&2; return 1; }
  r1=$(lab rollout history deployment/drill2 --revision=1 -o jsonpath='{.spec.template.spec.containers[0].image}') || return 1
  [[ $r1 == "nginx:1.30.9-alpine" ]] || { echo "FAIL: expected revision 1 image nginx:1.30.9-alpine, got $r1" >&2; return 1; }
  got=$(lab get deploy drill2 -o jsonpath='{.spec.strategy.type}/{.status.updatedReplicas}/{.status.readyReplicas}/{.status.availableReplicas}/{.spec.template.spec.containers[0].image}/{.metadata.annotations.deployment\.kubernetes\.io/revision}') || return 1
  ru=$(lab get deploy drill2 -o jsonpath='{.spec.strategy.rollingUpdate}') || return 1
  [[ $got == "Recreate/1/1/1/nginx:1.31.11-alpine/2" && -z $ru ]] || { echo "FAIL: expected Recreate/1/1/1/nginx:1.31.11-alpine/2 with no rollingUpdate, got $got (rollingUpdate=$ru)" >&2; return 1; }
  echo "PASS: Drill 2 ($got)"
}
check_drill2 && lab delete deployment drill2 --cascade=foreground && unset 'dep_marks[drill2-recreate]'
```

### Drill 3: Rollback to a Specific Revision (Target: 3 minutes)

**Goal:** Create `drill3` with `nginx:1.30.9-alpine`, update to `nginx:1.31.11-alpine`, update to `nginx:1.31.11`, then inspect history and restore revision 1 explicitly.

<details>
<summary>Hint</summary>

Wait with `ready drill3` after creating `drill3` and after each `lab set image` so revisions 1, 2, and 3 stay distinct. Use `lab rollout history deployment/drill3 --revision=1` to confirm the original image, then run `lab rollout undo deployment/drill3 --to-revision=1` and wait with `ready drill3`.

</details>

<details>
<summary>Drill 3 solution</summary>

```bash
lab create deployment drill3 --image=nginx:1.30.9-alpine &&
ready drill3 &&
lab set image deployment/drill3 nginx=nginx:1.31.11-alpine &&
ready drill3 &&
lab set image deployment/drill3 nginx=nginx:1.31.11 &&
ready drill3 &&
lab rollout history deployment/drill3 &&
lab rollout history deployment/drill3 --revision=1 &&
lab rollout undo deployment/drill3 --to-revision=1 &&
ready drill3 &&
lab describe deployment drill3 | grep Image
```

</details>

**Check Drill 3:**

```bash
check_drill3() {
  local got hist r2 r3 r4
  got=$(lab get deploy drill3 -o jsonpath='{.status.updatedReplicas}/{.status.readyReplicas}/{.status.availableReplicas}/{.spec.template.spec.containers[0].image}/{.metadata.annotations.deployment\.kubernetes\.io/revision}') || return 1
  [[ $got == "1/1/1/nginx:1.30.9-alpine/4" ]] || { echo "FAIL: expected 1/1/1/nginx:1.30.9-alpine/4, got $got" >&2; return 1; }
  hist=$(lab rollout history deployment/drill3 | awk '/^[0-9]+[[:space:]]/ {print $1}' | paste -sd,) || return 1
  [[ $hist == "2,3,4" ]] || { echo "FAIL: expected history 2,3,4, got $hist" >&2; return 1; }
  r2=$(lab rollout history deployment/drill3 --revision=2 -o jsonpath='{.spec.template.spec.containers[0].image}') || return 1
  r3=$(lab rollout history deployment/drill3 --revision=3 -o jsonpath='{.spec.template.spec.containers[0].image}') || return 1
  r4=$(lab rollout history deployment/drill3 --revision=4 -o jsonpath='{.spec.template.spec.containers[0].image}') || return 1
  [[ $r2 == "nginx:1.31.11-alpine" && $r3 == "nginx:1.31.11" && $r4 == "nginx:1.30.9-alpine" ]] || { echo "FAIL: unexpected revision images ($r2, $r3, $r4)" >&2; return 1; }
  echo "PASS: Drill 3 ($got)"
}
check_drill3 && lab delete deployment drill3 --cascade=foreground
```

### Drill 4: Rolling Update Strategy Math (Target: 4 minutes)

**Goal:** Deploy 4 replicas of `drill4` (`nginx:1.30.9-alpine`) with `maxSurge: 1`, `maxUnavailable: 0`, and `minReadySeconds: 5`. Start an update to `nginx:1.31.11-alpine` that references a [required ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#restrictions) named `drill4` so the first surge Pod waits while you observe both ReplicaSets (4 old available, 1 new desired / 0 available) and run `checkpoint drill4-surge`. Then create the ConfigMap and watch the rollout finish.

<details>
<summary>Hint</summary>

Apply a declarative manifest for `drill4` and wait with `ready drill4`, patch `spec.template` to add label `release: next`, image `nginx:1.31.11-alpine`, and `envFrom: [{configMapRef: {name: drill4}}]`, wait for the new Pod to be created (`lab wait --for=create pod -l app=drill4,release=next --timeout=60s`), inspect `lab get rs -l app=drill4` and run `checkpoint drill4-surge` before creating the ConfigMap, then run `lab create configmap drill4 --from-literal=RELEASE=next` and `ready drill4`.

</details>

<details>
<summary>Drill 4 solution</summary>

```bash
lab apply -f - <<'EOF' &&
apiVersion: apps/v1
kind: Deployment
metadata:
  name: drill4
spec:
  minReadySeconds: 5
  replicas: 4
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
  selector:
    matchLabels:
      app: drill4
  template:
    metadata:
      labels:
        app: drill4
    spec:
      containers:
      - name: nginx
        image: nginx:1.30.9-alpine
EOF
ready drill4 &&
lab patch deployment drill4 -p '
spec:
  template:
    metadata:
      labels:
        release: next
    spec:
      containers:
      - name: nginx
        image: nginx:1.31.11-alpine
        envFrom:
        - configMapRef:
            name: drill4' &&
lab wait --for=create pod -l app=drill4,release=next --timeout=60s &&
lab get rs -l app=drill4 -o 'custom-columns=SET:.metadata.name,DESIRED:.spec.replicas,AVAILABLE:.status.availableReplicas,IMAGE:.spec.template.spec.containers[0].image' &&
lab get deployment drill4 &&
checkpoint drill4-surge &&
lab create configmap drill4 --from-literal=RELEASE=next &&
ready drill4 &&
lab get deployment drill4
```

</details>

**Check Drill 4:**

```bash
check_drill4() {
  local uid r1 got cm_ref
  uid=$(lab get deploy drill4 -o jsonpath='{.metadata.uid}') || return 1
  [[ -n $uid && ${dep_marks[drill4-surge]:-} == "$uid" ]] || { echo "FAIL: run checkpoint drill4-surge before creating configmap drill4" >&2; return 1; }
  r1=$(lab rollout history deployment/drill4 --revision=1 -o jsonpath='{.spec.template.spec.containers[0].image}') || return 1
  [[ $r1 == "nginx:1.30.9-alpine" ]] || { echo "FAIL: expected revision 1 image nginx:1.30.9-alpine, got $r1" >&2; return 1; }
  got=$(lab get deploy drill4 -o jsonpath='{.status.updatedReplicas}/{.status.readyReplicas}/{.status.availableReplicas}/{.spec.strategy.rollingUpdate.maxSurge}/{.spec.strategy.rollingUpdate.maxUnavailable}/{.spec.minReadySeconds}/{.spec.template.spec.containers[0].image}/{.metadata.annotations.deployment\.kubernetes\.io/revision}') || return 1
  [[ $got == "4/4/4/1/0/5/nginx:1.31.11-alpine/2" ]] || { echo "FAIL: expected 4/4/4/1/0/5/nginx:1.31.11-alpine/2, got $got" >&2; return 1; }
  cm_ref=$(lab get deploy drill4 -o jsonpath='{.spec.template.spec.containers[0].envFrom[*].configMapRef.name}') || return 1
  [[ " $cm_ref " == *" drill4 "* ]] || { echo "FAIL: deployment drill4 does not reference configmap drill4 (envFrom=$cm_ref)" >&2; return 1; }
  lab get configmap drill4 -o name >/dev/null || { echo "FAIL: configmap drill4 missing" >&2; return 1; }
  echo "PASS: Drill 4 ($got; cm=$cm_ref)"
}
check_drill4 && lab delete deployment/drill4 configmap/drill4 --cascade=foreground && unset 'dep_marks[drill4-surge]'
```

### Drill 5: Pause and Resume (Target: 3 minutes)

**Goal:** Create `drill5` with `nginx:1.30.9-alpine`, pause it, batch an image update to `nginx:1.31.11-alpine` and a CPU request of `100m`, prove history stays at revision 1 while paused and run `checkpoint drill5-paused`, then resume and verify revision 2 holds both changes.

<details>
<summary>Hint</summary>

Create `drill5` and wait with `ready drill5`, record `before=$(read_history drill5)`, run `lab rollout pause deployment/drill5`, apply `lab set image` and `lab set resources ... --requests=cpu=100m`, verify `.spec.paused` is `true`, `compare_history "$before" "$paused"`, and `checkpoint drill5-paused`, then `lab rollout resume deployment/drill5` and `ready drill5`.

</details>

<details>
<summary>Drill 5 solution</summary>

```bash
lab create deployment drill5 --image=nginx:1.30.9-alpine &&
ready drill5 &&
before=$(read_history drill5) &&
lab rollout pause deployment/drill5 &&
lab set image deployment/drill5 nginx=nginx:1.31.11-alpine &&
lab set resources deployment/drill5 -c nginx --requests=cpu=100m &&
lab get deployment drill5 -o jsonpath='{.spec.paused}{"\n"}' &&
paused=$(read_history drill5) &&
compare_history "$before" "$paused" &&
checkpoint drill5-paused &&
lab rollout resume deployment/drill5 &&
ready drill5 &&
lab rollout history deployment/drill5 &&
lab rollout history deployment/drill5 --revision=2
```

</details>

**Check Drill 5:**

```bash
check_drill5() {
  local uid r1 got hist cpu is_paused
  uid=$(lab get deploy drill5 -o jsonpath='{.metadata.uid}') || return 1
  [[ -n $uid && ${dep_marks[drill5-paused]:-} == "$uid" ]] || { echo "FAIL: run checkpoint drill5-paused while drill5 is paused with both edits before resuming" >&2; return 1; }
  is_paused=$(lab get deploy drill5 -o jsonpath='{.spec.paused}') || return 1
  [[ -z $is_paused || $is_paused == "false" ]] || { echo "FAIL: drill5 is still paused" >&2; return 1; }
  r1=$(lab rollout history deployment/drill5 --revision=1 -o jsonpath='{.spec.template.spec.containers[0].image}') || return 1
  [[ $r1 == "nginx:1.30.9-alpine" ]] || { echo "FAIL: expected revision 1 image nginx:1.30.9-alpine, got $r1" >&2; return 1; }
  got=$(lab get deploy drill5 -o jsonpath='{.status.updatedReplicas}/{.status.readyReplicas}/{.status.availableReplicas}/{.spec.template.spec.containers[0].image}/{.metadata.annotations.deployment\.kubernetes\.io/revision}') || return 1
  cpu=$(lab rollout history deployment/drill5 --revision=2 -o jsonpath='{.spec.template.spec.containers[0].resources.requests.cpu}') || return 1
  hist=$(lab rollout history deployment/drill5 | awk '/^[0-9]+[[:space:]]/ {print $1}' | paste -sd,) || return 1
  [[ $got == "1/1/1/nginx:1.31.11-alpine/2" && $cpu == "100m" && $hist == "1,2" ]] || { echo "FAIL: got $got cpu=$cpu hist=$hist" >&2; return 1; }
  echo "PASS: Drill 5 ($got; cpu=$cpu)"
}
check_drill5 && lab delete deployment drill5 --cascade=foreground && unset 'dep_marks[drill5-paused]'
```

### Drill 6: Complete Production Scenario (Target: 6 minutes)

**Goal:** Create `production` with 3 replicas of `nginx:1.30.9-alpine` and expose it on port 80. Verify EndpointSlices and HTTP through a `client` Pod (`wait_http`). Then patch `progressDeadlineSeconds: 25` and image `registry.invalid/nginx:broken`, confirm `ready production` fails with `exceeded its progress deadline`, inspect conditions (`Progressing False ProgressDeadlineExceeded`) and `--show-events=true` pull events, run `checkpoint drill6-deadline`, roll back, and verify HTTP again.

<details>
<summary>Hint</summary>

Use `lab expose deployment production --port=80`, start `client` (`lab run client --image=nginx:1.30.9-alpine --restart=Never`), wait for `pod/client` Ready, and use `wait_http client production 'Welcome to nginx!'` (which retries while DNS and EndpointSlices propagate). Pass `--show-events=true` to `lab describe pods -l app=production` so Events appear for all matching Pods, and run `checkpoint drill6-deadline` after `ProgressDeadlineExceeded` appears and before `lab rollout undo`.

</details>

<details>
<summary>Drill 6 solution</summary>

```bash
lab create deployment production --image=nginx:1.30.9-alpine --replicas=3 &&
ready production &&
lab expose deployment production --port=80 &&
lab run client --image=nginx:1.30.9-alpine --restart=Never &&
lab wait pod/client --for=condition=Ready --timeout=120s &&
lab get endpointslices -l kubernetes.io/service-name=production &&
wait_http client production 'Welcome to nginx!' &&
lab patch deployment production -p '{"spec":{"progressDeadlineSeconds":25,"template":{"spec":{"containers":[{"name":"nginx","image":"registry.invalid/nginx:broken"}]}}}}' &&
if result=$(ready production 2>&1) || [[ $result != *'exceeded its progress deadline'* ]]; then
  echo "Unexpected rollout result: $result" >&2
  false
else
  echo "$result"
fi &&
lab get deployment production -o jsonpath='{range .status.conditions[*]}{.type}{" "}{.status}{" "}{.reason}{"\n"}{end}' &&
lab get rs -l app=production &&
lab get pods -l app=production &&
lab describe pods -l app=production --show-events=true &&
checkpoint drill6-deadline &&
lab rollout history deployment/production &&
lab rollout undo deployment/production &&
ready production &&
lab describe deployment production | grep Image &&
lab get deployment production &&
lab get endpointslices -l kubernetes.io/service-name=production &&
wait_http client production 'Welcome to nginx!'
```

</details>

**Check Drill 6:**

```bash
check_drill6() {
  local uid got cond rev2
  uid=$(lab get deploy production -o jsonpath='{.metadata.uid}') || return 1
  [[ -n $uid && ${dep_marks[drill6-deadline]:-} == "$uid" ]] || { echo "FAIL: run checkpoint drill6-deadline after observing ProgressDeadlineExceeded and before rolling back" >&2; return 1; }
  got=$(lab get deploy production -o jsonpath='{.status.updatedReplicas}/{.status.readyReplicas}/{.status.availableReplicas}/{.spec.template.spec.containers[0].image}/{.spec.progressDeadlineSeconds}/{.metadata.annotations.deployment\.kubernetes\.io/revision}') || return 1
  [[ $got == "3/3/3/nginx:1.30.9-alpine/25/3" ]] || { echo "FAIL: expected 3/3/3/nginx:1.30.9-alpine/25/3, got $got" >&2; return 1; }
  rev2=$(lab rollout history deployment/production --revision=2 -o jsonpath='{.spec.template.spec.containers[0].image}') || return 1
  [[ $rev2 == "registry.invalid/nginx:broken" ]] || { echo "FAIL: expected revision 2 image registry.invalid/nginx:broken, got $rev2" >&2; return 1; }
  cond=$(lab get deploy production -o jsonpath='{.status.conditions[?(@.type=="Progressing")].reason}') || return 1
  [[ $cond == "NewReplicaSetAvailable" ]] || { echo "FAIL: expected Progressing reason NewReplicaSetAvailable, got $cond" >&2; return 1; }
  wait_http client production 'Welcome to nginx!' >/dev/null || return 1
  echo "PASS: Drill 6 ($got; $cond; HTTP ok)"
}
check_drill6 && lab delete pod/client service/production deployment/production --cascade=foreground && unset 'dep_marks[drill6-deadline]'
```

### Cleanup

Remove your private kind cluster and temporary directory, then call `cleanup_lab` a second time to confirm nothing remains.

<details>
<summary>Cleanup solution</summary>

```bash
cleanup_lab &&
cleanup_lab
```

</details>

### Success Criteria

- [ ] Implement a Deployment manifest or command that creates a stateless application with the intended replica count.
- [ ] Scale a Deployment up and verify the Deployment and Pods show the desired count without adding a rollout revision.
- [ ] Configure a rolling update with `maxSurge`, `maxUnavailable`, and `minReadySeconds`, and switch an existing Deployment to `Recreate` cleanly.
- [ ] Diagnose a stalled rollout by reading Deployment conditions, ReplicaSets, Pod status, and `--show-events=true` events.
- [ ] Evaluate when to pause, resume, rollback, restart, or recreate a Deployment during a release.
- [ ] Clean up the private kind cluster and temporary directory created during Setup.

## Learner check

After Task 5, explain why `kubectl rollout restart deployment/DEPLOYMENT` replaces Pods even though the image reference stayed the same, and describe what you check first if the restart stalls halfway.

<details>
<summary>Check your reasoning</summary>

`kubectl rollout restart` sets the `kubectl.kubernetes.io/restartedAt` annotation inside `spec.template.metadata.annotations`, which changes the Pod template and triggers a rollout under the Deployment's strategy. If it stalls halfway, check Deployment conditions (`Progressing`, `Available`), compare old and new ReplicaSets, and inspect non-Ready Pods and their Events for scheduling, quota, or readiness failures.

</details>

## Sources

- [Kubernetes Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/)
- [Kubernetes ReplicaSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/)
- [Kubernetes StatefulSets](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/)
- [Declarative Management of Kubernetes Objects](https://v1-37.docs.kubernetes.io/docs/tasks/manage-kubernetes-objects/declarative-config/)
- [Update API Objects in Place Using kubectl patch](https://v1-37.docs.kubernetes.io/docs/tasks/manage-kubernetes-objects/update-api-object-kubectl-patch/)
- [Configure a Pod to Use a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/)
- [kubectl create deployment reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_deployment/)
- [kubectl expose reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_expose/)
- [kubectl scale reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_scale/)
- [kubectl set image reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_image/)
- [kubectl rollout reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/)
- [Labels and Selectors](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/labels/)
- [Resource Management for Pods and Containers](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/)
- [HorizontalPodAutoscaler maintenance mode](https://v1-37.docs.kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/#implicit-maintenance-mode-deactivation)
- [Debug Services and EndpointSlices](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/#does-the-service-have-any-endpointslices)
- [EndpointSlices and Conditions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions)
- [Garbage Collection — Foreground cascading deletion](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/garbage-collection/#foreground-deletion)
- [Kubernetes Version Skew Policy (`kubectl`)](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl)
- [Resource Quotas](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/)
- [Pod Lifecycle, Phases, and Container Restarts](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase)
- [ConfigMap Automatic Updates](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)
- [Event v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/event-v1/)
- [Docker Engine Troubleshooting](https://docs.docker.com/engine/daemon/troubleshoot/)
- [Deployment API types (`staging/src/k8s.io/api/apps/v1/types.go`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/apps/v1/types.go#L529-L590)
- [Deployment defaults (`pkg/apis/apps/v1/defaults.go`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/apps/v1/defaults.go#L38-L73)
- [Deployment validation (`pkg/apis/apps/validation/validation.go`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/apps/validation/validation.go#L588-L667)
- [Deployment strategy generation (`pkg/registry/apps/deployment/strategy.go`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/apps/deployment/strategy.go#L110-L124)
- [Deployment controller ownership (`pkg/controller/deployment/deployment_controller.go#L521-L548`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/deployment_controller.go#L521-L548) and [pause handling (`#L628-L630`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/deployment_controller.go#L628-L630)
- [ControllerRefManager ownership (`pkg/controller/controller_ref_manager.go#L69-L75`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/controller_ref_manager.go#L69-L75) and [adoption (`#L346-L358`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/controller_ref_manager.go#L346-L358)
- [EndpointSlice reconciler (`staging/src/k8s.io/endpointslice/reconciler.go#L265-L278`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/reconciler.go#L265-L278)
- [Deployment sync (`pkg/controller/deployment/sync.go#L55-L62`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/sync.go#L55-L62), [new ReplicaSet & annotation copy (`#L140-L232`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/sync.go#L140-L232), and [paused scaling (`#L307-L315`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/sync.go#L307-L315)
- [Deployment utils (`pkg/controller/deployment/util/deployment_util.go#L67-L101`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/util/deployment_util.go#L67-L101), [annotation copy (`#L314-L330`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/util/deployment_util.go#L314-L330), [matching RS (`#L364-L370`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/util/deployment_util.go#L364-L370), and [surge/unavailable rounding (`#L883-L900`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/util/deployment_util.go#L883-L900)
- [HPA zero-replica handling (`pkg/controller/podautoscaler/horizontal.go#L810-L822`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/horizontal.go#L810-L822) and [`#L1038-L1044`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/podautoscaler/horizontal.go#L1038-L1044)
- [StatefulSet maxUnavailable (`pkg/controller/statefulset/stateful_set_utils.go`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/statefulset/stateful_set_utils.go#L694-L709)
- [Kubernetes feature gates (`pkg/features/kube_features.go#L1839-L1843`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go#L1839-L1843)
- [kubectl create deployment (`create_deployment.go`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_deployment.go#L211-L214)
- [kubectl expose selector conversion (`mapbasedselectorforobject.go`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/mapbasedselectorforobject.go#L70-L80)
- [kubectl set image (`set_image.go#L248-L249`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/set/set_image.go#L248-L249) and [wildcard match (`#L309-L312`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/set/set_image.go#L309-L312)
- [kubectl describe show-events (`describe.go`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/describe/describe.go#L103-L104)
- [kubectl rollout status (`rollout_status.go`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/rollout_status.go#L75-L92)
- [kubectl rollout undo (`rollback.go#L126-L133`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/rollback.go#L126-L133) and [previous revision selection (`#L229-L256`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/rollback.go#L229-L256)
- [kubectl rollout resume (`objectresumer.go`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/objectresumer.go#L40-L44)
- [kubectl rollout restart (`objectrestarter.go`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/objectrestarter.go#L44-L52)

## Next Module

[Module 2.2: Helm Package Manager](../module-2.2-helm/) - Deploy and manage applications with Helm charts.
