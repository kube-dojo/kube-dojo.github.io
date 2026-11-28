---
revision_pending: false
title: "Module 2.5: Choose and Use the Right Workload Resource"
slug: k8s/ckad/part2-deployment/module-2.5-workload-resources
sidebar:
  order: 5
---
> The CKAD exam environment runs Kubernetes {{exam-version ckad}}. This lesson was updated against the Kubernetes 1.37 API and `kubectl` references on 2026-11-28 (sources listed in the PR). <!-- exam-version-literal: example 1.37 -->
>
> **Complexity**: `[MEDIUM]` - Workload selection, StatefulSet and DaemonSet mechanics, and exam-speed CLI workflows
>
> **Time to Complete**: 45-55 minutes
>
> **Prerequisites**: [Module 1.2 (Jobs and CronJobs)](../../part1-design-build/module-1.2-jobs-cronjobs/), [Module 1.4 (Volumes)](../../part1-design-build/module-1.4-volumes/), [Module 2.1 (Deployments)](../module-2.1-deployments/), familiarity with Pods, labels, selectors, and Services

---

## Learning Outcomes

After completing this module, you will be able to:

- **Compare** the lifecycle, identity, storage, and scheduling guarantees of Deployment, ReplicaSet, StatefulSet, DaemonSet, Job, and CronJob controllers.
- **Select** the appropriate Kubernetes workload resource for a given application requirement and defend why alternative controllers fail that requirement.
- **Implement** StatefulSet and DaemonSet manifests, including governing Headless Services, per-Pod persistent storage claims, node selection, tolerations, and update strategies.
- **Construct** and expose workload resources rapidly with `kubectl create`, `kubectl expose`, and dry-run YAML templates while accounting for which workload types lack direct imperative generators.
- **Diagnose** workload placement, identity, and update failures using `kubectl describe`, `kubectl rollout`, `kubectl scale`, and EndpointSlice inspection.

---

## Why This Module Matters

Hypothetical scenario: an application team needs to ship three components on the same cluster before a release deadline. The first is a stateless checkout API that scales horizontally behind a Service. The second is a three-node Redis cluster where each replica must keep its own disk volume and predictable DNS name across restarts. The third is a log-forwarding agent that must run exactly once on every worker node, including any new nodes added next week. If an engineer puts all three in Deployments because Deployments are familiar, the checkout API succeeds, the Redis pods lose their per-replica storage bindings or collide on a shared claim, and the log forwarder leaves some nodes unmonitored while running two copies on others.

The CKAD curriculum explicitly tests this judgment under Application Design and Build: **choose and use the right workload resource (Deployment, DaemonSet, CronJob, etc.)**. Kubernetes runs every container inside a Pod, yet managing bare Pods directly gives you no automatic replacement after node failure, no rolling update mechanism, and no scheduling coordination across a fleet. Built-in workload controllers wrap Pod templates with distinct operational contracts. Choosing the right controller is an architectural decision before it is a YAML exercise: once you pick the wrong controller, you end up fighting Kubernetes instead of letting reconciliation work for you.

This module completes the workload picture without duplicating earlier deep dives. You already studied rolling updates and rollbacks in [Module 2.1: Deployments Deep Dive](../module-2.1-deployments/), release patterns in [Module 2.4: Deployment Strategies](../module-2.4-deployment-strategies/), and batch execution in [Module 1.2: Jobs and CronJobs](../../part1-design-build/module-1.2-jobs-cronjobs/). Here you will connect all six built-in workload controllers into one decision model, master **ReplicaSets**, **StatefulSets**, and **DaemonSets** in depth, and practice the exact `kubectl create` and `kubectl expose` workflows that save minutes under exam pressure.

---

## The Six Built-In Workload Controllers and Their Guarantees

Every built-in Kubernetes workload controller watches the API server and reconciles actual Pods toward a declared Pod template. What separates one controller from another is the invariant it promises to maintain. Before touching YAML, classify your workload along three axes: does it run continuously or run to completion, are its Pods interchangeable or individually identifiable, and should its count follow a fixed replica number or the set of matching cluster nodes?

| Workload Resource | API Version | Pod Lifecycle | Identity & Storage Guarantee | Scaling & Placement Model | Primary Use Case |
|-------------------|-------------|---------------|------------------------------|---------------------------|------------------|
| **Deployment** | `apps/v1` | Long-running (`Always`) | Interchangeable Pods; random name suffixes; shared or stateless storage | Declarative `spec.replicas` via managed ReplicaSets | Stateless web servers, APIs, microservices ([Module 2.1](../module-2.1-deployments/)) |
| **ReplicaSet** | `apps/v1` | Long-running (`Always`) | Interchangeable Pods; acquires matching unowned Pods via selector | Fixed `spec.replicas`; no built-in rollout history or rolling updates | Low-level replica enforcement managed by Deployments |
| **StatefulSet** | `apps/v1` | Long-running (`Always`) | Sticky ordinal identity (`name-0`, `name-1`), stable DNS via Headless Service, per-Pod PVCs via `volumeClaimTemplates` | Fixed `spec.replicas`; ordered (`OrderedReady`) or `Parallel` creation/deletion | Clustered databases, consensus stores, queues, stateful peers |
| **DaemonSet** | `apps/v1` | Long-running (`Always`) | One Pod per matching node; garbage-collected when node leaves | Automatic node tracking (`nodeSelector`, `nodeAffinity`, `tolerations`); no `spec.replicas` | Node log collectors, monitoring agents, CNI/storage node daemons |
| **Job** | `batch/v1` | Run to completion (`OnFailure` or `Never`) | Tracks successful Pod completions (`NonIndexed` or `Indexed`) | `completions` and `parallelism` until target completions succeed | One-off migrations, batch processing, ETL tasks ([Module 1.2](../../part1-design-build/module-1.2-jobs-cronjobs/)) |
| **CronJob** | `batch/v1` | Scheduled run to completion | Creates a `Job` object approximately once per scheduled time (can skip under `Forbid` or miss/duplicate under restarts; `concurrencyPolicy`, `timeZone`) | Time-driven schedule creating Jobs according to `jobTemplate` | Nightly backups, periodic reports, scheduled cleanup ([Module 1.2](../../part1-design-build/module-1.2-jobs-cronjobs/)) |

Notice how cleanly the six resources partition the design space. A **Deployment** and a **ReplicaSet** both run interchangeable long-lived Pods, which is why you almost always declare a Deployment and let it own ReplicaSets on your behalf. A **StatefulSet** also takes a `replicas` count, yet it breaks interchangeability by giving every Pod a sticky ordinal, a predictable DNS record, and its own PersistentVolumeClaim. A **DaemonSet** removes `replicas` completely because the cluster's node inventory decides how many Pods exist. Finally, **Job** and **CronJob** live in `batch/v1` instead of `apps/v1` because they expect containers to exit with code `0` rather than stay alive forever.

```text
                       +-----------------------------------+
                       |   Workload Requirements Intake    |
                       +-----------------+-----------------+
                                         |
                     +-------------------+-------------------+
                     |                                       |
              Run to completion                       Run continuously
                     |                                       |
          +----------+----------+             +--------------+--------------+
          |                     |             |                             |
       One-off             On schedule    One per node                N replicas
          |                     |             |                             |
     +----v----+           +----v----+   +----v-----+         +-------------+-------------+
     |   Job   |           | CronJob |   |DaemonSet |         |                           |
     |batch/v1 |           |batch/v1 |   | apps/v1  |   Interchangeable            Sticky identity
     +---------+           +---------+   +----------+         |                    & per-Pod PVCs
                                                              |                           |
                                                      +-------v-------+            +------v------+
                                                      |  Deployment   |            | StatefulSet |
                                                      | -> ReplicaSet |            |   apps/v1   |
                                                      |    apps/v1    |            +-------------+
                                                      +---------------+
```

Pause and predict: suppose you accidentally deploy a one-off database schema migration script inside a Deployment with `replicas: 1`. The migration script runs, finishes its SQL statements, and exits with status `0`. What will the cluster do next? Because a Deployment expects long-running Pods with `restartPolicy: Always`, the kubelet restarts the container repeatedly (`CrashLoopBackOff` after rapid zero-exit restarts) and runs the migration over and over. A `Job` with `restartPolicy: Never` or `OnFailure` records the `0` exit as `Completed` and stops.

---

## Deployment and ReplicaSet: Stateless Replicas and Ownership

A **Deployment** is the default controller for stateless applications, and its full rollout, scaling, pause/resume, and rollback workflows are covered in [Module 2.1: Deployments Deep Dive](../module-2.1-deployments/) and [Module 2.4: Deployment Strategies](../module-2.4-deployment-strategies/). What matters when choosing workload resources is understanding the exact boundary between a Deployment and its underlying **ReplicaSet**.

A **ReplicaSet** (`apps/v1`) has a single responsibility: keep a specified number of identical Pods running at any given time. It links to its Pods through `metadata.ownerReferences` and discovers candidate Pods using `spec.selector`. If a bare Pod exists in the same namespace with no controller `ownerReference` and its labels match the ReplicaSet's selector, the ReplicaSet immediately adopts that Pod and counts it toward `spec.replicas`. Conversely, if you edit the container image inside a standalone ReplicaSet's `spec.template`, the ReplicaSet does **not** recreate existing Pods; the new template takes effect only when a Pod is deleted or scaled up.

That limitation explains why Kubernetes documentation recommends using a Deployment instead of managing ReplicaSets directly, unless you need custom update orchestration or do not want automated rollouts at all. A Deployment wraps ReplicaSets with declarative revision management: when you change `spec.template`, the Deployment creates a new ReplicaSet with a new `pod-template-hash` label and shifts replicas gradually between the old and new ReplicaSets.

```yaml
apiVersion: apps/v1
kind: ReplicaSet
metadata:
  name: frontend-rs
  labels:
    app: frontend
spec:
  replicas: 3
  selector:
    matchLabels:
      app: frontend
  template:
    metadata:
      labels:
        app: frontend
    spec:
      containers:
        - name: nginx
          image: nginx:1.27
          ports:
            - containerPort: 80
```

In CKAD exams, you will rarely author a bare ReplicaSet from scratch unless a prompt explicitly asks for one or asks you to inspect an existing ReplicaSet whose Pods are failing or orphaned. Still, knowing two ReplicaSet facts saves points: first, `spec.selector` supports both `matchLabels` and `matchExpressions` (unlike legacy `ReplicationController`, which Deployments and ReplicaSets replaced); second, if a bare ReplicaSet uses `matchExpressions`, `kubectl expose rs/<name>` will fail because Services only support equality-based `matchLabels` selectors.

---

## StatefulSet: Sticky Identity, Ordered Lifecycle, and Per-Pod Storage

A **StatefulSet** (`apps/v1`) manages Pods that run the same container image yet are **not interchangeable**. Where a Deployment treats `web-7c9f4b-x8p2k` and `web-7c9f4b-q4m9t` as disposable twins, a StatefulSet assigns every Pod a permanent identity that follows the Pod across rescheduling onto different nodes. According to the Kubernetes StatefulSet specification, StatefulSets provide four core guarantees:

1. **Stable, unique network identifiers**: each Pod receives a deterministic name `$(statefulset name)-$(ordinal)`, starting at `0` through `N-1` by default (configurable via `spec.ordinals.start`, stable since Kubernetes 1.31). The controller also attaches the `apps.kubernetes.io/pod-index` label carrying that ordinal. <!-- exam-version-literal: historical 1.31 -->
2. **Stable, persistent storage**: `spec.volumeClaimTemplates` creates a distinct `PersistentVolumeClaim` per ordinal (named `<template-name>-<statefulset-name>-<ordinal>`) and preserves that ordinal-to-PVC association across Pod restarts and rescheduling. Whether a replacement Pod can reschedule onto a *different* node after a node failure depends on the storage backend and the PersistentVolume's `nodeAffinity`: network-attached storage can reattach across nodes, whereas a local PV pins the Pod to the node that holds the disk. Dynamic provisioning also requires a compatible `StorageClass` provisioner or pre-provisioned matching PersistentVolumes.
3. **Ordered, graceful deployment and scaling**: under the default `podManagementPolicy: OrderedReady`, Pods start strictly in order (`0`, `1`, ..., `N-1`), waiting until each predecessor is `Running` and `Ready` (and available for `minReadySeconds` if configured) before starting the next. **Scaling down** proceeds in strict reverse order (`N-1` down to `0`). Deleting the StatefulSet object itself does **not** guarantee ordered Pod termination; when ordered graceful shutdown matters, scale `replicas` to `0` first before deleting the StatefulSet.
4. **Ordered, automated rolling updates**: under the default `updateStrategy.type: RollingUpdate`, Pods update in reverse ordinal order (`N-1` down to `0`).

### The Governing Headless Service

A StatefulSet requires `spec.serviceName`, which names the **Headless Service** (`clusterIP: None`) that governs the network domain for its Pods. You must create that Headless Service (matching `spec.serviceName` and the StatefulSet's Pod labels) so Kubernetes DNS publishes individual A/AAAA records for each Pod. The governing domain is `$(service name).$(namespace).svc.cluster.local`, and each Pod gets a stable DNS name of the form:

```text
$(podname).$(service name).$(namespace).svc.cluster.local
```

By default, Kubernetes DNS publishes a per-Pod record only after that Pod becomes **Ready**. For clustered databases or consensus systems whose members must resolve peer DNS names during initial bootstrap *before* passing readiness probes, set `spec.publishNotReadyAddresses: true` on the governing Headless Service.

For example, a StatefulSet named `cache` in namespace `store` with `serviceName: cache-headless` and `replicas: 3` creates three predictable peer addresses:

```text
+-------------------------------------------------------------------+
| Headless Service: cache-headless (clusterIP: None)                |
| Domain: cache-headless.store.svc.cluster.local                    |
+---------------+-------------------+-------------------+-----------+
                |                   |                   |
                v                   v                   v
      +-------------------+ +-------------------+ +-------------------+
      | Pod: cache-0      | | Pod: cache-1      | | Pod: cache-2      |
      | DNS: cache-0.     | | DNS: cache-1.     | | DNS: cache-2.     |
      | cache-headless... | | cache-headless... | | cache-headless... |
      +---------+---------+ +---------+---------+ +---------+---------+
                |                     |                     |
                v                     v                     v
      +-------------------+ +-------------------+ +-------------------+
      | PVC: data-cache-0 | | PVC: data-cache-1 | | PVC: data-cache-2 |
      +-------------------+ +-------------------+ +-------------------+
```

Without a Headless Service, `cache-0` cannot reliably reach `cache-1` by stable DNS name because a normal `ClusterIP` Service load-balances across all ready Pods rather than addressing one specific ordinal. You can still add a second normal `ClusterIP` Service alongside the Headless Service if external clients want load-balanced read traffic across all replicas.

### Complete StatefulSet Manifest

The manifest below pairs a Headless Service with a three-replica StatefulSet that provisions per-Pod storage, sets explicit PVC retention behavior, and configures a rolling update partition.

```yaml
apiVersion: v1
kind: Service
metadata:
  name: cache-headless
  labels:
    app: cache
spec:
  clusterIP: None
  ports:
    - name: http
      port: 80
      targetPort: 80
  selector:
    app: cache
---
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: cache
spec:
  serviceName: cache-headless
  replicas: 3
  podManagementPolicy: OrderedReady
  selector:
    matchLabels:
      app: cache
  updateStrategy:
    type: RollingUpdate
    rollingUpdate:
      partition: 0
      maxUnavailable: 1
  persistentVolumeClaimRetentionPolicy:
    whenDeleted: Retain
    whenScaled: Retain
  template:
    metadata:
      labels:
        app: cache
    spec:
      terminationGracePeriodSeconds: 10
      containers:
        - name: web
          image: nginx:1.27
          ports:
            - name: http
              containerPort: 80
          volumeMounts:
            - name: data
              mountPath: /usr/share/nginx/html
  volumeClaimTemplates:
    - metadata:
        name: data
      spec:
        accessModes:
          - ReadWriteOnce
        resources:
          requests:
            storage: 1Gi
```

### Ordering, Updates, and PVC Retention Details

Four StatefulSet knobs appear frequently in practitioner work and exam troubleshooting:

- **`podManagementPolicy`**: defaults to `OrderedReady`. Setting `Parallel` launches or terminates all Pods simultaneously without waiting for predecessors to become `Running` and `Ready`, while still preserving unique ordinals, stable DNS names, and per-Pod PVCs.
- **`updateStrategy`**: defaults to `RollingUpdate` (reverse ordinal order). Setting `updateStrategy.rollingUpdate.partition: N` updates only Pods with ordinal `>= spec.ordinals.start + N` and leaves lower ordinals untouched (with the default `start: 0`, that simplifies to ordinals `>= N`, so `partition: 2` on a 3-replica set updates only `cache-2`; with `start: 5`, `replicas: 3`, and `partition: 2`, only ordinal `7` updates). Setting `updateStrategy.type: OnDelete` preserves existing Pods when `spec.template` changes instead of automatically recreating them; ordinary replica reconciliation still creates missing replicas and replaces deleted or terminated Pods, and those replacement Pods use the updated template. Note that a third `Recreate` strategy for StatefulSets was introduced as **Alpha** (`StatefulSetRecreateStrategy`, disabled by default) in Kubernetes 1.37 and is not available on default exam clusters. <!-- exam-version-literal: historical 1.37 -->
- **`updateStrategy.rollingUpdate.maxUnavailable`**: defaults to `1`. The `MaxUnavailableStatefulSet` feature gate is **Beta and enabled by default in Kubernetes 1.37**, allowing values greater than `1` (an integer or percentage rounded up, never `0`) to update multiple StatefulSet Pods concurrently ("bursting") when your application tolerates out-of-order readiness during updates. <!-- exam-version-literal: historical 1.37 -->
- **`persistentVolumeClaimRetentionPolicy`** (Stable since Kubernetes 1.32): by default (`whenDeleted: Retain`, `whenScaled: Retain`), scaling down or deleting a StatefulSet leaves PVCs intact to protect data. Setting `whenDeleted: Delete` or `whenScaled: Delete` instructs the controller to remove those PVCs automatically. In Kubernetes 1.37, `kubectl describe statefulset` displays `Service Name`, `Pod Management Policy`, and `Persistent Volume Claim Retention Policy` directly in its summary output, making verification faster. <!-- exam-version-literal: historical 1.32 1.37 -->

Pause and predict: a 3-replica StatefulSet uses `podManagementPolicy: OrderedReady` and `updateStrategy.type: RollingUpdate`. You push a broken image tag that fails to pull, and `cache-2` enters `ImagePullBackOff`. What happens to `cache-1` and `cache-0`? The controller stops and refuses to update `cache-1` or `cache-0` because `cache-2` never reaches `Running` and `Ready`. Worse, even after you revert the image in the StatefulSet spec, a broken Pod in `OrderedReady` mode can require manually deleting the wedged Pod (`kubectl delete pod cache-2`) so the controller recreates it from the corrected template.

---

## DaemonSet: One Pod per Matching Node

A **DaemonSet** (`apps/v1`) ensures that every eligible node in the cluster runs one copy of a Pod. When a new node joins the cluster, the DaemonSet controller schedules a Pod onto it; when a node is removed, its DaemonSet Pod is garbage-collected. Deleting the DaemonSet removes all Pods it created unless you pass `--cascade=orphan` to `kubectl delete`, in which case a newly created DaemonSet with the same selector can adopt those orphaned Pods.

Typical DaemonSet workloads provide node-local infrastructure: log shippers reading `/var/log`, node metrics exporters, storage node plugins, or CNI networking helpers. Because a DaemonSet binds Pods to nodes rather than serving a desired replica count, its `spec` has **no `replicas` field**, and `kubectl scale` cannot scale a DaemonSet. Like Deployments and StatefulSets, its Pod template must use `restartPolicy: Always` (or omit it, which defaults to `Always`), and `spec.selector` is immutable after creation and must match `spec.template.metadata.labels`.

### Targeting a Subset of Nodes and Handling Taints

DaemonSet node eligibility is determined jointly by node selectors/affinity and **untolerated taints**. The DaemonSet controller automatically adds tolerations for built-in node-condition taints (such as `node.kubernetes.io/not-ready`, `node.kubernetes.io/unreachable`, `node.kubernetes.io/disk-pressure`, `node.kubernetes.io/memory-pressure`, `node.kubernetes.io/pid-pressure`, and `node.kubernetes.io/unschedulable`), while still respecting custom taints and the control-plane `NoSchedule` taint unless explicitly tolerated. Two mechanisms refine placement:

1. **Subset placement**: set `spec.template.spec.nodeSelector` or `spec.template.spec.affinity.nodeAffinity` to restrict the DaemonSet to nodes carrying specific labels (such as `disktype=ssd` or `accelerator=gpu`). When you add or remove that label on an eligible node, the DaemonSet controller adds or deletes the Pod on that node automatically.
2. **Control-plane and custom tainted nodes**: control-plane nodes typically carry the `node-role.kubernetes.io/control-plane:NoSchedule` taint. If a DaemonSet must also run on control-plane nodes, add a matching toleration inside `spec.template.spec.tolerations`.

```yaml
apiVersion: apps/v1
kind: DaemonSet
metadata:
  name: node-log-agent
  namespace: kube-system
  labels:
    app: node-log-agent
spec:
  selector:
    matchLabels:
      app: node-log-agent
  updateStrategy:
    type: RollingUpdate
    rollingUpdate:
      maxUnavailable: 1
      maxSurge: 0
  template:
    metadata:
      labels:
        app: node-log-agent
    spec:
      nodeSelector:
        node-logging: "enabled"
      tolerations:
        - key: node-role.kubernetes.io/control-plane
          operator: Exists
          effect: NoSchedule
      containers:
        - name: collector
          image: busybox:1.37
          command: ["sh", "-c", "while true; do date; sleep 30; done"]
          resources:
            requests:
              cpu: "50m"
              memory: "64Mi"
            limits:
              cpu: "100m"
              memory: "128Mi"
          volumeMounts:
            - name: varlog
              mountPath: /var/log
              readOnly: true
      volumes:
        - name: varlog
          hostPath:
            path: /var/log
```

### DaemonSet Updates and Communication Patterns

DaemonSets support two `spec.updateStrategy.type` values: `RollingUpdate` (default) and `OnDelete`. Under `RollingUpdate`, `maxUnavailable` defaults to `1` and `maxSurge` defaults to `0` (they cannot both be `0`). Setting `maxSurge` greater than `0` lets Kubernetes start a replacement Pod on a node before stopping the old Pod—only possible if the Pod does not claim an exclusive `hostPort` on that node.

Clients reach DaemonSet Pods through three Kubernetes-documented patterns:
- **`hostPort`**: each DaemonSet Pod binds a known port on its host node's IP (compatible with `maxSurge: 0` only during updates).
- **Headless Service (`clusterIP: None`)**: a Service matching the DaemonSet's Pod selector lets clients discover every Daemon Pod address via DNS or `EndpointSlice` objects.
- **ClusterIP Service (default `Cluster` vs explicit `internalTrafficPolicy: Local`)**: a default `ClusterIP` Service (`internalTrafficPolicy: Cluster`) load-balances across ready DaemonSet Pods on any node in the cluster. To restrict cluster-internal traffic to the DaemonSet Pod on the **same node**, set `spec.internalTrafficPolicy: Local` explicitly—keeping in mind that for clients on a node with no ready local DaemonSet Pod, the Service behaves as if it has zero endpoints rather than falling back to another node.

---

## Jobs and CronJobs: Where Batch Workloads Fit

When work has a clear finish line—migrating a database table, generating a nightly invoice batch, or pruning expired cache files—a long-running controller (`Deployment`, `StatefulSet`, `DaemonSet`) is the wrong abstraction. Use `batch/v1` controllers instead:

- **Job**: runs one or more Pods to successful completion (`exit 0`), enforcing `restartPolicy: OnFailure` or `Never`. Configure `completions` (total successful Pods needed), `parallelism` (concurrent Pods allowed), `completionMode: NonIndexed` (default) or `Indexed` (giving each Pod a distinct `0..completions-1` index in `JOB_COMPLETION_INDEX`), and `backoffLimit` (defaults to `6`, unless `backoffLimitPerIndex` is specified on an `Indexed` Job, in which case `backoffLimit` defaults to `2147483647`). Since Kubernetes 1.36, `MutablePodResourcesForSuspendedJobs` and `MutableSchedulingDirectivesForSuspendedJobs` are Beta and enabled by default, allowing resource requests/limits and scheduling directives to be updated while a Job is suspended. <!-- exam-version-literal: historical 1.36 -->
- **CronJob**: wraps a `jobTemplate` in a standard five-field cron schedule (`spec.schedule`), optional IANA `spec.timeZone` (displayed in `kubectl describe cronjob` since Kubernetes 1.36), and `spec.concurrencyPolicy` (`Allow` default, `Forbid`, or `Replace`). <!-- exam-version-literal: historical 1.36 -->

For complete retry semantics, `activeDeadlineSeconds`, `ttlSecondsAfterFinished`, `podFailurePolicy`, and hands-on batch troubleshooting, see [Module 1.2: Jobs and CronJobs](../../part1-design-build/module-1.2-jobs-cronjobs/). When choosing between Job and CronJob on the exam, check whether the task runs once now (Job) or repeats on a time cadence (CronJob)—and remember you can manually trigger an immediate run from an existing CronJob with `kubectl create job manual-run --from=cronjob/<name>`.

---

## Exam-Speed CLI Patterns: `kubectl create`, `kubectl expose`, `rollout`, and `scale`

Under CKAD time limits, knowing which workload controllers have native `kubectl create` and `kubectl expose` support prevents wasted minutes guessing invalid subcommands. Every command below is verified against the Kubernetes 1.37 `kubectl` reference. <!-- exam-version-literal: example 1.37 -->

| Resource | `kubectl create <type>`? | `kubectl expose <type>`? | `kubectl rollout`? | `kubectl scale`? | Fast Exam Authoring Pattern |
|----------|--------------------------|--------------------------|--------------------|------------------|-----------------------------|
| **Deployment** | Yes (`kubectl create deployment`) | Yes (`deploy`, `matchLabels` only) | Yes | Yes | `kubectl create deployment web --image=nginx:1.27 --replicas=3 --port=80` |
| **ReplicaSet** | **No** | Yes (`rs`, `matchLabels` only) | **No** | Yes | Generate Deployment YAML with `--dry-run=client -o yaml`, change `kind: ReplicaSet`, remove `strategy:` |
| **StatefulSet** | **No** | **No** | Yes | Yes | Generate Deployment YAML + Headless Service (`kubectl create service clusterip ... --clusterip=None`), change `kind: StatefulSet`, add `serviceName:` and `volumeClaimTemplates:` |
| **DaemonSet** | **No** | **No** | Yes | **No** | Generate Deployment YAML with `--dry-run=client -o yaml`, change `kind: DaemonSet`, delete `replicas:` and `strategy:` |
| **Job** | Yes (`kubectl create job`) | **No** | **No** | **No** | `kubectl create job report --image=busybox:1.37 -- sh -c "echo done"` (or `--from=cronjob/<name>`) |
| **CronJob** | Yes (`kubectl create cronjob`) | **No** | **No** | **No** | `kubectl create cronjob nightly --image=busybox:1.37 --schedule="0 2 * * *" --restart=OnFailure -- date` |

### Generating DaemonSet and StatefulSet Manifests Quickly

Because `kubectl create daemonset` and `kubectl create statefulset` do not exist, the fastest reliable CKAD workflow is to scaffold a Deployment with `--dry-run=client -o yaml` and transform only the few fields that differ:

```bash
# 1. Scaffold a DaemonSet from a Deployment template
kubectl create deployment log-agent --image=busybox:1.37 \
  --dry-run=client -o yaml > daemonset.yaml
# Edit daemonset.yaml:
# - Change kind: Deployment -> kind: DaemonSet
# - Remove spec.replicas and spec.strategy
# - Add nodeSelector / tolerations / volumeMounts if required
kubectl apply -f daemonset.yaml

# 2. Scaffold a Headless Service + StatefulSet
kubectl create service clusterip db-headless --clusterip=None --tcp=80:80 \
  --dry-run=client -o yaml > headless-svc.yaml
kubectl create deployment db --image=nginx:1.27 --replicas=3 --port=80 \
  --dry-run=client -o yaml > statefulset.yaml
# Edit headless-svc.yaml: ensure spec.selector matches StatefulSet pod labels (e.g., app: db)
# Edit statefulset.yaml:
# - Change kind: Deployment -> kind: StatefulSet
# - Remove spec.strategy
# - Add spec.serviceName: db-headless and spec.volumeClaimTemplates if persistent storage is needed
kubectl apply -f headless-svc.yaml
kubectl apply -f statefulset.yaml
```

### Exposing Workloads Correctly

`kubectl expose` accepts only five resource types: `pod (po)`, `service (svc)`, `replicationcontroller (rc)`, `deployment (deploy)`, and `replicaset (rs)`—and for Deployments and ReplicaSets, only when `spec.selector` uses `matchLabels` without `matchExpressions`.

```bash
# Supported: expose a Deployment or ReplicaSet
kubectl expose deployment web --port=80 --target-port=80 --name=web-svc
kubectl expose replicaset frontend-rs --port=80 --target-port=80 --name=frontend-svc

# Supported headless Service creation for StatefulSet or DaemonSet (using create service clusterip)
kubectl create service clusterip cache-headless --clusterip=None --tcp=80:80 \
  --dry-run=client -o yaml > cache-svc.yaml
# Update selector in cache-svc.yaml to match the StatefulSet or DaemonSet Pod labels, then apply:
kubectl apply -f cache-svc.yaml

# Verify ready endpoints using EndpointSlices (preferred over deprecated core/v1 Endpoints)
kubectl get endpointslices -l kubernetes.io/service-name=web-svc
```

Do not memorize obscure YAML indentation under exam stress. Use `kubectl explain statefulset.spec --recursive | head -n 40` or `kubectl explain daemonset.spec.updateStrategy` whenever you need to confirm a field's exact spelling or nesting.

---

## Patterns & Anti-Patterns

Matching a workload to the right controller eliminates entire classes of operational failure. Use the pattern table as concrete if-then rules when reviewing application specs.

| Pattern | When to Use | Why It Works | Scaling & Operational Consideration |
|---------|-------------|--------------|-------------------------------------|
| **Deployment + ClusterIP Service** | Stateless HTTP APIs, workers, and frontends where any Pod can handle any request | Decouples rollout history (`ReplicaSet` revisions) from replica scaling and enables fast `rollout undo` | Horizontal scaling adds/removes interchangeable Pods; pair with readiness probes and PDBs |
| **StatefulSet + Headless Service + `volumeClaimTemplates`** | Distributed databases, brokers, or caches needing per-Pod disk and stable peer DNS | Locks ordinal `N` to DNS record `name-N.svc...` and PVC `vol-name-N` across rescheduling | Scaling down leaves PVCs intact by default (`Retain`); verify `OrderedReady` vs `Parallel` and `maxUnavailable` |
| **DaemonSet + `nodeSelector` / `tolerations`** | Node-local log agents, metrics collectors, CNI/CSI daemons | Tracks node additions and removals automatically without manual replica math | Avoid `maxSurge > 0` when Pods bind an exclusive `hostPort`; verify taints on control-plane nodes |
| **Job / CronJob with explicit `restartPolicy`** | Migrations, report generators, scheduled maintenance | Treats exit code `0` as success and stops instead of restarting containers indefinitely | Make batch tasks idempotent because at-least-once execution can still launch duplicate Pods on node failures |

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| **Using a Deployment with a single `ReadWriteOnce` PVC and `replicas > 1`** | Multiple Pods cannot mount the same `RWO` volume across different nodes, leaving extra replicas stuck in `ContainerCreating` or colliding on data | Use a **StatefulSet** with `volumeClaimTemplates` so each replica gets its own PVC, or use a `ReadWriteMany` volume if shared stateless files are intended |
| **Using a Deployment with `podAntiAffinity` to imitate a DaemonSet** | Replica count does not adjust automatically when nodes join or leave, and taints/node counts easily drift | Use a **DaemonSet** with `nodeSelector` or `nodeAffinity` |
| **Running a one-off script in a Deployment or bare Pod with `restartPolicy: Always`** | When the script finishes with exit code `0`, kubelet keeps restarting it (`CrashLoopBackOff`) | Use a **Job** (`batch/v1`) with `restartPolicy: Never` or `OnFailure` |
| **Authoring a bare ReplicaSet for an application that needs rolling updates** | Editing the ReplicaSet's `spec.template` does not roll existing Pods; updates require manual Pod deletion | Wrap the workload in a **Deployment** so Kubernetes manages ReplicaSet revisions automatically |
| **Creating a StatefulSet without its governing Headless Service** | Pods still start, but per-Pod DNS records (`pod-0.svc.ns.svc.cluster.local`) do not resolve, breaking peer discovery | Create the Headless Service (`clusterIP: None`) matching `spec.serviceName` and Pod labels |
| **Running `kubectl expose statefulset/...` or `kubectl create daemonset ...`** | Both commands fail immediately because `kubectl` does not implement them | Use `kubectl create service clusterip ... --clusterip=None` (or YAML) for Services and `--dry-run=client -o yaml` from a Deployment for DaemonSet/StatefulSet manifests |

---

## Decision Framework

When an exam prompt or design review describes an application, walk through four questions in order before choosing a manifest `kind`.

```mermaid
flowchart TD
    A["Workload to deploy"] --> B{"Should Pods exit after finishing a task?"}
    B -- Yes --> C{"Runs once or on a schedule?"}
    C -- "Once" --> D["Job (batch/v1)"]
    C -- "Schedule" --> E["CronJob (batch/v1)"]
    B -- No --> F{"Must exactly one Pod run on each matching node?"}
    F -- Yes --> G["DaemonSet (apps/v1)"]
    F -- No --> H{"Need sticky DNS, ordered lifecycle, or per-Pod PVCs?"}
    H -- Yes --> I["StatefulSet (apps/v1) + Headless Service"]
    H -- No --> J{"Need declarative rolling updates and rollbacks?"}
    J -- Yes --> K["Deployment (apps/v1)"]
    J -- No --> L["ReplicaSet (apps/v1) — rare, custom orchestration only"]
```

| Prompt Signal | Right Resource | Critical Spec Fields to Check | Key Verification Command |
|---------------|----------------|-------------------------------|--------------------------|
| "Stateless web app", "rolling update", "rollback to revision 1" | **Deployment** | `replicas`, `selector.matchLabels`, `strategy` | `kubectl rollout status deploy/<name>` |
| "Maintain N pods without Deployment wrapper" (explicitly asked) | **ReplicaSet** | `replicas`, `selector` | `kubectl get rs <name>` |
| "Predictable pod names (`app-0`, `app-1`)", "each pod gets its own PVC", "ordered startup" | **StatefulSet** | `serviceName`, `volumeClaimTemplates`, `podManagementPolicy`, `updateStrategy` | `kubectl describe sts/<name>` and `kubectl get pvc` |
| "Run on every node", "log collector on nodes labeled `env=prod`", "also run on control plane" | **DaemonSet** | `nodeSelector` / `nodeAffinity`, `tolerations`, `updateStrategy` (no `replicas`) | `kubectl get ds/<name>` (`DESIRED` vs `READY`) and `kubectl get pods -o wide` |
| "Run once until 3 completions succeed", "schema migration" | **Job** | `completions`, `parallelism`, `backoffLimit`, `restartPolicy: Never\|OnFailure` | `kubectl get job/<name>` (`COMPLETIONS`) |
| "Run every 5 minutes", "do not overlap runs", "use UTC timezone" | **CronJob** | `schedule`, `timeZone`, `concurrencyPolicy`, `jobTemplate` | `kubectl describe cj/<name>` |

Which approach would you choose here and why: a team wants a stateless metrics scraper that polls an external SaaS API approximately once every 15 minutes and writes results to object storage; the controller should skip a scheduled run whenever the previous Job is still active. Because the task runs to completion on a schedule rather than serving traffic continuously, choose a **CronJob** (`batch/v1`) with `spec.schedule: "*/15 * * * *"` and `spec.concurrencyPolicy: Forbid`. A Deployment would restart the container in a loop after exit `0`, and a DaemonSet would duplicate external API calls on every cluster node. Because CronJob scheduling is approximate (missed runs, skipped ticks under `Forbid`, or occasional concurrent Jobs on stale controller observations can occur), the scraper itself should also be idempotent or use application-level mutual exclusion if strict single-writer execution is required.

---

## Did You Know?

- **StatefulSet `maxUnavailable` rolling updates are Beta and enabled by default in Kubernetes 1.37 (`MaxUnavailableStatefulSet`).** Prior to this default, StatefulSet `RollingUpdate` always replaced one Pod at a time unless operators enabled the feature gate explicitly; now workloads that tolerate parallel replacement can set `updateStrategy.rollingUpdate.maxUnavailable` above `1`. <!-- exam-version-literal: historical 1.37 -->
- **In Kubernetes 1.37, `kubectl describe statefulset` prints `Service Name`, `Pod Management Policy`, and `Persistent Volume Claim Retention Policy` directly.** Previously you had to inspect raw YAML (`-o yaml`) to verify those three settings during troubleshooting. <!-- exam-version-literal: historical 1.37 -->
- **DaemonSets have no `spec.replicas` field and cannot be scaled with `kubectl scale`.** The controller computes `status.desiredNumberScheduled` dynamically from the nodes matching `nodeSelector`, `nodeAffinity`, and `tolerations`.
- **`kubectl create service clusterip` sets the default selector to `app=<service-name>`**, not the selector of your StatefulSet or DaemonSet unless their names happen to match. Always generate YAML with `--dry-run=client -o yaml` and verify `spec.selector` before applying.

---

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Leaving `replicas:` or `strategy:` inside a DaemonSet YAML converted from a Deployment | `kubectl create deployment --dry-run=client -o yaml` outputs Deployment-specific fields that are invalid in `DaemonSet.spec` | Delete `spec.replicas` and replace `spec.strategy` with `spec.updateStrategy` (or omit it for the `RollingUpdate` default) before `kubectl apply` |
| Forgetting to create the Headless Service named by `StatefulSet.spec.serviceName` | The API server accepts a StatefulSet even if the Service does not exist yet, so failure appears only when Pods try DNS peer discovery | Create the `Service` with `clusterIP: None` and a matching selector before or alongside the StatefulSet, then verify with `kubectl get endpointslices` |
| Expecting `kubectl delete sts <name>` to delete its PVCs automatically | `persistentVolumeClaimRetentionPolicy` defaults to `Retain` for both `whenDeleted` and `whenScaled` to prevent accidental data loss | Delete leftover PVCs explicitly (`kubectl delete pvc -l app=<name>`) or set `persistentVolumeClaimRetentionPolicy` to `Delete` when ephemeral lifecycle is intended |
| DaemonSet showing `DESIRED: 0` or missing control-plane nodes | `nodeSelector` labels do not match any node, or the control-plane node's `NoSchedule` taint blocks scheduling | Inspect `kubectl get nodes --show-labels` and `kubectl describe node <name> \| grep -A3 Taints`, then fix `nodeSelector` or add the required toleration |
| Editing a standalone ReplicaSet's image and wondering why running Pods still run the old image | A ReplicaSet only ensures Pod count; it never performs rolling replacement when `spec.template` changes | Use a **Deployment** when you need declarative updates, or delete Pods manually if a task explicitly restricts you to a bare ReplicaSet |
| Attempting `kubectl expose statefulset/...` or `kubectl expose daemonset/...` | `kubectl expose` only supports `pod`, `service`, `replicationcontroller`, `deployment`, and `replicaset` | Create the Service declaratively or with `kubectl create service clusterip ... --dry-run=client -o yaml` and match the Pod template labels |
| Omitting or setting `restartPolicy: Always` in hand-authored Job/CronJob YAML | While `kubectl create cronjob` defaults `restartPolicy` to `OnFailure` when `--restart` is omitted, a hand-authored or Deployment-converted Pod template defaults `restartPolicy` to `Always`, which Job and CronJob validation rejects | Explicitly set `restartPolicy: OnFailure` or `Never` in every hand-authored Job or CronJob `jobTemplate.spec.template.spec` |

---

## Quiz

<details>
<summary>1. A distributed key-value store runs three replicas on network-attached storage. Each replica needs its own persistent disk that stays bound to the same member across Pod restarts and rescheduling, and peers must discover each other at fixed DNS names (`kv-0`, `kv-1`, `kv-2`), even during initial bootstrap. Which workload resource and companion Service do you deploy, and why does a Deployment fail here?</summary>

Deploy a **StatefulSet** (`apps/v1`) paired with a **Headless Service** (`clusterIP: None`) referenced by `spec.serviceName` (with `publishNotReadyAddresses: true` if peers need DNS discovery before passing readiness probes), and declare the per-Pod storage inside `spec.volumeClaimTemplates`. The StatefulSet preserves the ordinal-to-PVC association (`data-kv-N` to `kv-N`), while the network-attached storage backend allows cross-node reattachment (unlike a node-pinned local PV). A Deployment fails because its Pods are interchangeable with random suffixes, share any PVC declared in `spec.template.spec.volumes` (causing `ReadWriteOnce` mount conflicts across nodes), and do not receive stable per-ordinal DNS records.

</details>

<details>
<summary>2. You need a security audit collector running on every worker node and on the control-plane node, including nodes added later by a cluster autoscaler. Which workload resource fits, and which spec block is required so the control-plane node is included?</summary>

Use a **DaemonSet** (`apps/v1`), which automatically schedules one Pod on every eligible node (matching selectors and without untolerated taints) and adds Pods as new nodes join. While the DaemonSet controller automatically adds tolerations for built-in node-condition taints (such as `not-ready`, `unreachable`, and pressure taints), control-plane nodes normally carry `node-role.kubernetes.io/control-plane:NoSchedule`, which is not tolerated by default. Include a matching entry in `spec.template.spec.tolerations` (`key: node-role.kubernetes.io/control-plane`, `operator: Exists`, `effect: NoSchedule`) so the DaemonSet schedules on control-plane nodes as well.

</details>

<details>
<summary>3. During a CKAD task, you are asked to create a StatefulSet named `db` and expose its Pods via a Headless Service named `db-svc`. You run `kubectl create statefulset db ...` and `kubectl expose sts db ...`. Why do both commands fail, and what is the fastest valid workflow?</summary>

Both commands fail because `kubectl` has no `create statefulset` subcommand and `kubectl expose` only supports `pod`, `service`, `replicationcontroller`, `deployment`, and `replicaset`. The fastest valid workflow is to generate a Deployment template with `kubectl create deployment db --image=... --replicas=... --dry-run=client -o yaml > sts.yaml`, change `kind:` to `StatefulSet`, remove `strategy:`, add `serviceName: db-svc` (and `volumeClaimTemplates:` if needed), and generate the Headless Service with `kubectl create service clusterip db-svc --clusterip=None --tcp=... --dry-run=client -o yaml > svc.yaml` while verifying its `spec.selector` matches the StatefulSet's Pod labels.

</details>

<details>
<summary>4. A 4-replica StatefulSet using the default start ordinal (`spec.ordinals.start: 0`, Pods `web-0` through `web-3`) has `updateStrategy.type: RollingUpdate` and `updateStrategy.rollingUpdate.partition: 3`. You update the container image from `v1` to `v2`. Which Pods are updated, and how do you complete the rollout after verifying `v2`?</summary>

Only `web-3` is updated to `v2` because with the default zero-based start ordinal, a partitioned rolling update applies only to Pods whose ordinal is greater than or equal to `spec.ordinals.start + partition` (`0 + 3 = 3`). Pods `web-0`, `web-1`, and `web-2` stay on `v1`, letting you canary-test `v2` on one stateful member. Once `web-3` is verified healthy, patch `spec.updateStrategy.rollingUpdate.partition` down to `0` so the controller updates `web-2`, `web-1`, and `web-0` in reverse ordinal order.

</details>

<details>
<summary>5. A team sets `updateStrategy.rollingUpdate.maxSurge: 1` on a DaemonSet whose containers bind `hostPort: 9100`. Why does the rolling update stall on every node?</summary>

`maxSurge: 1` tells the DaemonSet controller to launch the new Pod on a node before terminating the existing Pod on that same node. Because two Pods on one node cannot bind the same `hostPort` (`9100`), the replacement Pod cannot start while the old Pod still holds the port. For DaemonSets that use `hostPort`, keep `maxSurge: 0` and use `maxUnavailable: 1` (or higher) so the old Pod terminates before the replacement binds the port.

</details>

<details>
<summary>6. You scale a StatefulSet from 3 replicas down to 1 replica and then delete the StatefulSet, yet `kubectl get pvc` still shows three bound PVCs (`data-app-0`, `data-app-1`, `data-app-2`). Is this a bug, and how can you control this behavior declaratively?</summary>

This is expected default behavior, not a bug. To protect stateful data from accidental deletion during scale-down or object removal, StatefulSets default to retaining PVCs created from `volumeClaimTemplates`. You can control this declaratively with `spec.persistentVolumeClaimRetentionPolicy` (Stable since Kubernetes 1.32), setting `whenDeleted` and/or `whenScaled` to `Delete` or `Retain`, or remove unneeded PVCs manually with `kubectl delete pvc`. <!-- exam-version-literal: historical 1.32 -->

</details>

<details>
<summary>7. A developer updates `spec.template.spec.containers[0].image` on a standalone ReplicaSet from `nginx:1.26` to `nginx:1.27`, waits two minutes, and sees all three running Pods still on `nginx:1.26`. What explains this behavior, and which controller should replace the standalone ReplicaSet?</summary><!-- exam-version-literal: example 1.26 1.27 -->

A ReplicaSet reconciles Pod count, not Pod template revisions; existing Pods are left untouched until they are deleted or scaled down and replaced. Replacing the standalone ReplicaSet with a **Deployment** solves the problem because the Deployment creates a new ReplicaSet whenever `spec.template` changes and performs a controlled rolling update with rollback history.

</details>

---

## Hands-On Exercise

Exercise scenario: practice choosing, authoring, exposing, and verifying workload resources on a **disposable** Kubernetes cluster (for example, created with `kind create cluster --image kindest/node:v1.37.0`). Create a fresh unique namespace for this run and pass `-n "$NS"` explicitly on every command so your existing kubeconfig context and any pre-existing namespaces remain untouched.

> **Verification note**: All outputs shown in the solution notes below are **expected/illustrative** based on the Kubernetes 1.37 API and `kubectl` references; verify live output against your own cluster. <!-- exam-version-literal: example 1.37 -->

### Setup: Create a Unique Namespace for This Run

Proceed to Task 1 **only** if `kubectl create namespace "$NS"` succeeds (ensuring this run owns the namespace before later cleanup).

```bash
export NS="ckad-workloads-$(date +%s)"
kubectl create namespace "$NS"
```

### Task 1: Deploy a Node-Local DaemonSet on Eligible Labeled Nodes

**Time target**: 6 minutes

Inspect your cluster's nodes and their taints, pick an **eligible** node (an untainted worker node, or a single-node `kind` control-plane node that has no `NoSchedule` taint—if your only node carries `node-role.kubernetes.io/control-plane:NoSchedule`, add a matching toleration to the Pod template). Label that node with a lab-specific label `ckad-workloads-lab=true`.

Create a DaemonSet named `disk-watcher` in `"$NS"` running `busybox:1.37` with command `sh -c "while true; do df -h /; sleep 60; done"`. Target only nodes labeled `ckad-workloads-lab=true`, and configure `updateStrategy.type: RollingUpdate` with `maxUnavailable: 1`. Wait for the DaemonSet rollout to complete, then inspect `DESIRED` vs `READY` and the scheduled node name.

<details>
<summary>Solution and Verification for Task 1</summary>

1. Inspect nodes and taints, then choose an eligible node and apply the lab-specific label:

```bash
kubectl get nodes -o custom-columns=NAME:.metadata.name,TAINTS:.spec.taints
# Replace <eligible-node> with an untainted node from the list above
export TARGET_NODE="<eligible-node>"
kubectl label node "$TARGET_NODE" ckad-workloads-lab=true
```

2. Create the DaemonSet in `"$NS"`:

```bash
cat <<'EOF' | kubectl apply -n "$NS" -f -
apiVersion: apps/v1
kind: DaemonSet
metadata:
  name: disk-watcher
spec:
  selector:
    matchLabels:
      app: disk-watcher
  updateStrategy:
    type: RollingUpdate
    rollingUpdate:
      maxUnavailable: 1
  template:
    metadata:
      labels:
        app: disk-watcher
    spec:
      nodeSelector:
        ckad-workloads-lab: "true"
      containers:
        - name: watcher
          image: busybox:1.37
          command: ["sh", "-c", "while true; do df -h /; sleep 60; done"]
EOF
```

3. Wait for rollout reconciliation, then verify DaemonSet status and node placement:

```bash
kubectl rollout status daemonset/disk-watcher -n "$NS" --timeout=60s
kubectl get daemonset disk-watcher -n "$NS"
kubectl get pods -n "$NS" -l app=disk-watcher -o wide
```

Expected/illustrative result: `DESIRED`, `CURRENT`, and `READY` equal the number of **eligible** nodes (matching `ckad-workloads-lab=true` and without untolerated taints—1 when you labeled one eligible node), and `NODE` matches `"$TARGET_NODE"`. If you labeled a node carrying an untolerated `NoSchedule` taint, `DESIRED` stays `0` until you add a matching toleration or choose an eligible node.

</details>

### Task 2: Deploy a StatefulSet with a Governing Headless Service and Per-Pod PVCs

**Time target**: 8 minutes

**Storage prerequisite**: Task 2 requires a default dynamic `StorageClass` provisioner (included by default in `kind`) or two pre-provisioned `ReadWriteOnce` PersistentVolumes of at least `100Mi`.

Create a Headless Service named `state-svc` (port `80`) and a 2-replica StatefulSet named `state-app` in `"$NS"` running `nginx:1.27` with `serviceName: state-svc`. Mount a `100Mi` `ReadWriteOnce` PVC template named `www` at `/usr/share/nginx/html`, and set `persistentVolumeClaimRetentionPolicy` to `whenDeleted: Delete` and `whenScaled: Retain`. Wait for rollout completion, then verify ordered Pod creation (`state-app-0`, `state-app-1`), PVC naming, EndpointSlices, and the Kubernetes 1.37 `kubectl describe statefulset` summary headings. <!-- exam-version-literal: historical 1.37 -->

<details>
<summary>Solution and Verification for Task 2</summary>

```bash
cat <<'EOF' | kubectl apply -n "$NS" -f -
apiVersion: v1
kind: Service
metadata:
  name: state-svc
spec:
  clusterIP: None
  ports:
    - name: http
      port: 80
      targetPort: 80
  selector:
    app: state-app
---
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: state-app
spec:
  serviceName: state-svc
  replicas: 2
  selector:
    matchLabels:
      app: state-app
  persistentVolumeClaimRetentionPolicy:
    whenDeleted: Delete
    whenScaled: Retain
  template:
    metadata:
      labels:
        app: state-app
    spec:
      containers:
        - name: nginx
          image: nginx:1.27
          ports:
            - name: http
              containerPort: 80
          volumeMounts:
            - name: www
              mountPath: /usr/share/nginx/html
  volumeClaimTemplates:
    - metadata:
        name: www
      spec:
        accessModes:
          - ReadWriteOnce
        resources:
          requests:
            storage: 100Mi
EOF
```

Wait for ordered rollout completion, then verify Pods, PVCs, EndpointSlices, and describe output:

```bash
kubectl rollout status statefulset/state-app -n "$NS" --timeout=120s
kubectl get pods -n "$NS" -l app=state-app
kubectl get pvc -n "$NS"
kubectl get endpointslices -n "$NS" -l kubernetes.io/service-name=state-svc
kubectl describe statefulset state-app -n "$NS"
```

Expected/illustrative result: Pods are named `state-app-0` and `state-app-1`; PVCs are named `www-state-app-0` and `www-state-app-1`; `kubectl describe statefulset state-app -n "$NS"` displays `Service Name: state-svc`, `Pod Management Policy: OrderedReady`, and `Persistent Volume Claim Retention Policy:` (`When Deleted: Delete`, `When Scaled: Retain`); and the EndpointSlice lists both Pod IPs with their hostnames (`state-app-0` and `state-app-1`).

</details>

### Task 3: Stage and Verify a Canary Update on the StatefulSet with `partition`

**Time target**: 5 minutes

Patch `state-app` in `"$NS"` so `spec.updateStrategy.rollingUpdate.partition` is `1`, then update the container image to `nginx:1.27-alpine`. Wait for the partitioned rollout to complete and **verify the canary checkpoint** (`state-app-1` Ready on `nginx:1.27-alpine`, `state-app-0` still on `nginx:1.27`) **before** promoting by setting `partition` back to `0`.

<details>
<summary>Solution and Verification for Task 3</summary>

1. Stage the canary with `partition: 1`, update the image, wait for the partitioned rollout to settle, and inspect the checkpoint before promoting:

```bash
# Set partition to 1 before updating the image
kubectl patch statefulset state-app -n "$NS" \
  -p '{"spec":{"updateStrategy":{"type":"RollingUpdate","rollingUpdate":{"partition":1}}}}'

# Update the image and wait for partitioned rollout completion (ordinal >= 1)
kubectl set image statefulset/state-app -n "$NS" nginx=nginx:1.27-alpine
kubectl rollout status statefulset/state-app -n "$NS" --timeout=120s

# Checkpoint: confirm state-app-1 is Running/Ready on nginx:1.27-alpine while state-app-0 stays on nginx:1.27
kubectl get pods -n "$NS" -l app=state-app \
  -o 'custom-columns=NAME:.metadata.name,READY:.status.containerStatuses[0].ready,IMAGE:.spec.containers[0].image'
```

2. Only after the checkpoint confirms `state-app-1` is healthy on the new image, promote to all ordinals:

```bash
kubectl patch statefulset state-app -n "$NS" \
  -p '{"spec":{"updateStrategy":{"type":"RollingUpdate","rollingUpdate":{"partition":0}}}}'
kubectl rollout status statefulset/state-app -n "$NS" --timeout=120s
kubectl get pods -n "$NS" -l app=state-app \
  -o 'custom-columns=NAME:.metadata.name,READY:.status.containerStatuses[0].ready,IMAGE:.spec.containers[0].image'
```

Expected/illustrative result: at the checkpoint (`partition: 1`), `state-app-1` reports `true` and `nginx:1.27-alpine` while `state-app-0` remains `true` and `nginx:1.27`. After setting `partition: 0` and waiting for `kubectl rollout status`, both Pods run `nginx:1.27-alpine`.

</details>

### Task 4: Imperative Deployment and CronJob-to-Job Trigger Drill

**Time target**: 5 minutes

Without writing YAML from scratch (inside `"$NS"`):
1. Create a 2-replica Deployment named `web-stateless` running `nginx:1.27` on port `80`, expose it as a `ClusterIP` Service named `web-stateless-svc`, wait for the Deployment rollout to finish, and verify its EndpointSlice.
2. Create a CronJob named `heartbeat` running `busybox:1.37` every 5 minutes (`*/5 * * * *`) with `--restart=OnFailure` executing `date`, and immediately trigger a one-off Job named `heartbeat-now` from that CronJob.

<details>
<summary>Solution and Verification for Task 4</summary>

```bash
# 1. Stateless Deployment + Service via imperative commands
kubectl create deployment web-stateless -n "$NS" --image=nginx:1.27 --replicas=2 --port=80
kubectl expose deployment web-stateless -n "$NS" --name=web-stateless-svc --port=80 --target-port=80
kubectl rollout status deployment/web-stateless -n "$NS" --timeout=60s
kubectl get deploy web-stateless -n "$NS"
kubectl get endpointslices -n "$NS" -l kubernetes.io/service-name=web-stateless-svc

# 2. Scheduled CronJob + immediate manual Job run
kubectl create cronjob heartbeat -n "$NS" --image=busybox:1.37 --schedule="*/5 * * * *" --restart=OnFailure -- date
kubectl create job heartbeat-now -n "$NS" --from=cronjob/heartbeat
kubectl wait --for=condition=complete job/heartbeat-now -n "$NS" --timeout=60s
kubectl logs job/heartbeat-now -n "$NS"
```

Expected/illustrative result: after `kubectl rollout status` completes, the `web-stateless-svc` EndpointSlice lists two ready Pod addresses; `heartbeat-now` reaches `1/1` completions and prints the UTC timestamp from `date`.

</details>

### Task 5: Cleanup

Delete only the unique namespace created in Setup and remove the lab-specific node label only if you added it in Task 1 (your kubeconfig context namespace was never changed).

```bash
# Remove the lab label only if Task 1 added it to TARGET_NODE
kubectl label node "$TARGET_NODE" ckad-workloads-lab-

# Delete only the unique namespace created by Setup
kubectl delete namespace "$NS"
```

### Success Criteria

- [ ] You created a node-targeted DaemonSet with `nodeSelector` on an eligible node, waited for rollout, and verified `DESIRED` vs `READY` placement.
- [ ] You deployed a StatefulSet paired with a Headless Service and `volumeClaimTemplates`, waited for rollout, and verified deterministic Pod/PVC naming and `kubectl describe statefulset` output.
- [ ] You staged a StatefulSet update with `partition: 1`, verified the canary checkpoint after `kubectl rollout status`, and only then promoted with `partition: 0`.
- [ ] You created and exposed a Deployment imperatively, waited for rollout before checking EndpointSlices, and triggered a manual Job from a CronJob with `--from=cronjob/<name>`.
- [ ] You explained why `kubectl create` and `kubectl expose` work for Deployments but require dry-run scaffolding or `kubectl create service clusterip --clusterip=None` for StatefulSets and DaemonSets.
- [ ] You deleted only the unique namespace created for this run and removed the lab-specific node label cleanly.

---

## Learner Check

> Choosing a workload controller is choosing a reconciliation contract: Deployments optimize for interchangeable stateless rollouts, StatefulSets bind sticky ordinals to DNS and PVCs, DaemonSets track the node fleet, and Jobs/CronJobs track finite completions.

Before moving to the cumulative quiz, state in one sentence per controller what fails if you substitute a Deployment for a StatefulSet, a DaemonSet, or a Job. A complete answer names per-Pod PVC/DNS identity for StatefulSet, automatic one-per-node placement for DaemonSet, and exit-code-0 completion semantics for Job.

---

## Sources

- [Kubernetes Documentation: Workload Management](https://kubernetes.io/docs/concepts/workloads/controllers/)
- [Kubernetes Documentation: Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)
- [Kubernetes Documentation: ReplicaSet](https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/)
- [Kubernetes Documentation: StatefulSets](https://kubernetes.io/docs/concepts/workloads/controllers/statefulset/)
- [Kubernetes Documentation: DaemonSet](https://kubernetes.io/docs/concepts/workloads/controllers/daemonset/)
- [Kubernetes Documentation: Jobs](https://kubernetes.io/docs/concepts/workloads/controllers/job/)
- [Kubernetes Documentation: CronJob](https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/)
- [Kubernetes Documentation: DNS for Services and Pods](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/)
- [Kubernetes Documentation: Service Internal Traffic Policy](https://kubernetes.io/docs/concepts/services-networking/service-traffic-policy/)
- [Kubernetes Documentation: Persistent Volumes](https://kubernetes.io/docs/concepts/storage/persistent-volumes/)
- [Kubernetes API Reference: StatefulSet v1 apps](https://kubernetes.io/docs/reference/kubernetes-api/workload-resources/stateful-set-v1/)
- [Kubernetes API Reference: DaemonSet v1 apps](https://kubernetes.io/docs/reference/kubernetes-api/workload-resources/daemon-set-v1/)
- [Kubernetes API Reference: Job v1 batch](https://kubernetes.io/docs/reference/kubernetes-api/workload-resources/job-v1/)
- [Kubernetes Reference: kubectl create](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/)
- [Kubernetes Reference: kubectl create deployment](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_deployment/)
- [Kubernetes Reference: kubectl create service clusterip](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_service_clusterip/)
- [Kubernetes Reference: kubectl expose](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_expose/)
- [Kubernetes Reference: kubectl rollout](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/)
- [Kubernetes Reference: kubectl rollout status](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_status/)
- [Kubernetes Reference: kubectl scale](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_scale/)
- [Kubernetes Reference: kubectl set image](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_image/)
- [Kubernetes Reference: kubectl wait](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_wait/)
- [Kubernetes Reference: kubectl patch](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_patch/)
- [Kubernetes Reference: kubectl label](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_label/)
- [Kubernetes Reference: kubectl explain](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_explain/)
- [Kubernetes Reference: Feature Gates](https://kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/)

## Next Module

[Part 2 Cumulative Quiz](../part2-cumulative-quiz/) - Test your Application Deployment knowledge across Deployments, Helm, Kustomize, release strategies, and choosing the right workload resource.
