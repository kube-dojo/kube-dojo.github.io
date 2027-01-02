---
revision_pending: false
title: "Module 2.5: Choose and Use the Right Workload Resource"
slug: k8s/ckad/part2-deployment/module-2.5-workload-resources
sidebar:
  order: 5
---
> The CKAD exam environment runs Kubernetes {{exam-version ckad}}.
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
- **Select** the appropriate Kubernetes workload resource for a given application requirement and explain why alternative controllers fail that requirement.
- **Implement** StatefulSet and DaemonSet manifests, including governing Headless Services, per-Pod persistent storage claims, node selection, tolerations, and update strategies.
- **Construct** and expose workload resources rapidly with `kubectl create`, `kubectl expose`, and dry-run YAML templates while accounting for which workload types lack direct imperative generators.
- **Diagnose** workload placement, identity, and update failures using `kubectl describe`, `kubectl rollout`, `kubectl scale`, and EndpointSlice inspection.

---

## Why Workloads Need Controllers

Suppose a team has to ship three components on one cluster before a release deadline:

1. A stateless checkout API that scales horizontally behind a Service.
2. A three-node Redis cluster where each member keeps its own disk volume and a predictable DNS name across restarts.
3. A log-forwarding agent that must run exactly once on every worker node, including any new nodes added next week.

If someone puts all three into Deployments because Deployments are familiar, only the checkout API works cleanly. The Redis replicas either share one `ReadWriteOnce` claim and collide across nodes or lose their member identity after rescheduling, and the log forwarder leaves some nodes uncovered while running two copies on others.

Kubernetes runs every container inside a Pod, yet bare Pods give you no replacement after a node failure, no rolling updates, and no fleet coordination. Each built-in [workload controller](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/) wraps a Pod template in a specific reconciliation contract. Picking the right controller is an architectural choice before it is a YAML task: once you pick the wrong one, you spend your time fighting reconciliation instead of letting Kubernetes work for you.

You already studied rolling updates and rollbacks in [Module 2.1: Deployments Deep Dive](../module-2.1-deployments/), release patterns in [Module 2.4: Deployment Strategies](../module-2.4-deployment-strategies/), and batch workloads in [Module 1.2: Jobs and CronJobs](../../part1-design-build/module-1.2-jobs-cronjobs/). This module connects all six built-in controllers into one decision model, covers **ReplicaSets**, **StatefulSets**, and **DaemonSets** in detail, and drills the fast `kubectl` workflows you need on the CKAD exam.

---

## The Six Built-In Workload Controllers

Every built-in controller watches the API server and reconciles actual Pods toward a declared Pod template. Before writing YAML, ask three questions:

1. Does the work **run continuously** or **exit with code `0`** when finished?
2. Are the Pods **interchangeable** or does each Pod need a **sticky identity and its own disk**?
3. Does the Pod count follow a **fixed replica number** or the **set of matching cluster nodes**?

| Workload Resource | API Version | Pod Lifecycle | Identity & Storage | Scaling & Placement | Typical Use Case |
|-------------------|-------------|---------------|--------------------|---------------------|------------------|
| [**Deployment**](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/) | `apps/v1` | Long-running (`Always`) | Interchangeable Pods; random suffixes; stateless or shared storage | Declarative `spec.replicas` via managed ReplicaSets | Stateless web servers, APIs, microservices |
| [**ReplicaSet**](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/) | `apps/v1` | Long-running (`Always`) | Interchangeable Pods; adopts matching unowned Pods | Fixed `spec.replicas`; no rolling updates or history | Low-level replica enforcement managed by Deployments |
| [**StatefulSet**](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/) | `apps/v1` | Long-running (`Always`) | Sticky ordinal (`name-0`, `name-1`), stable DNS via Headless Service, per-Pod PVCs | Fixed `spec.replicas`; `OrderedReady` or `Parallel` lifecycle | Databases, consensus stores, queues, stateful peers |
| [**DaemonSet**](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/daemonset/) | `apps/v1` | Long-running (`Always`) | One Pod per eligible node; removed when node leaves | Automatic node tracking (`nodeSelector`, `nodeAffinity`, `tolerations`); no `spec.replicas` | Node log shippers, metrics exporters, CNI/storage agents |
| [**Job**](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/job/) | `batch/v1` | Run to completion (`OnFailure` or `Never`) | Tracks successful completions (`NonIndexed` or `Indexed`) | `completions` and `parallelism` until target succeeds | Migrations, one-off scripts, batch ETL |
| [**CronJob**](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/) | `batch/v1` | Scheduled run to completion | Creates one `Job` per schedule tick (approximate; governed by `concurrencyPolicy` and `timeZone`) | Time-driven schedule creating Jobs from `jobTemplate` | Nightly backups, periodic reports, scheduled cleanup |

```mermaid
flowchart TD
    A["Workload to deploy"] --> B{"Should Pods exit after finishing a task?"}
    B -- Yes --> C{"Runs once or on a schedule?"}
    C -- "Once" --> D["Job (batch/v1)"]
    C -- "Schedule" --> E["CronJob (batch/v1)"]
    B -- No --> F{"Must one Pod run on each matching node?"}
    F -- Yes --> G["DaemonSet (apps/v1)"]
    F -- No --> H{"Need sticky DNS, ordering, or per-Pod PVCs?"}
    H -- Yes --> I["StatefulSet (apps/v1) + Headless Service"]
    H -- No --> J{"Need rolling updates and rollbacks?"}
    J -- Yes --> K["Deployment (apps/v1)"]
    J -- No --> L["ReplicaSet (apps/v1) — rare"]
```

**Pause and predict:** Suppose you put a one-off database schema migration script into a Deployment with `replicas: 1`. The script finishes its SQL and exits with status `0`. What happens next? Because a Deployment requires `restartPolicy: Always`, kubelet restarts the container again and again (entering `CrashLoopBackOff` after rapid zero-exit restarts) and re-runs the migration repeatedly. A `Job` with `restartPolicy: Never` or `OnFailure` records exit `0` as `Completed` and stops.

---

## Deployment and ReplicaSet: Stateless Replicas

A **Deployment** is the default controller for stateless applications. Its rollout, pause/resume, and rollback workflows live in [Module 2.1](../module-2.1-deployments/). Here, what matters is the exact boundary between a Deployment and the [ReplicaSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/) it manages.

A **ReplicaSet** (`apps/v1`) has one job: keep `spec.replicas` Pods matching `spec.selector` running at all times. It tracks Pods through `metadata.ownerReferences`. If a bare Pod with no controller `ownerReference` exists in the same namespace and matches the selector, the ReplicaSet adopts it immediately and counts it toward `spec.replicas`.

Crucially, **a ReplicaSet does not perform rolling updates**. If you change the container image inside a standalone ReplicaSet's `spec.template`, existing Pods keep running the old image until you delete them or scale up new ones. A Deployment adds revision management on top: every change to `spec.template` creates a new ReplicaSet with a fresh `pod-template-hash` label and shifts replicas gradually from old to new.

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

You rarely write a standalone ReplicaSet unless an exam prompt explicitly asks for one or asks you to inspect an existing one. Two ReplicaSet details are worth keeping in mind: `spec.selector` supports both `matchLabels` and `matchExpressions`, and `kubectl expose rs/<name>` works **only** when the selector uses `matchLabels` alone (because Services only support equality-based selectors).

---

## StatefulSet: Sticky Identity, Ordering, and Per-Pod Storage

A [StatefulSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/) (`apps/v1`) manages Pods that run the same container image yet are **not interchangeable**. While a Deployment treats `web-7c9f4b-x8p2k` and `web-7c9f4b-q4m9t` as disposable twins, a StatefulSet gives each replica a permanent identity that follows it across restarts and rescheduling:

1. **Stable network identity:** Pods are named `<statefulset>-<ordinal>`, starting at `0` by default (or `spec.ordinals.start`, stable since Kubernetes 1.31). The controller also stamps each Pod with the `apps.kubernetes.io/pod-index` label holding its ordinal. <!-- exam-version-literal: historical 1.31 -->
2. **Per-Pod persistent storage:** `spec.volumeClaimTemplates` creates one `PersistentVolumeClaim` per ordinal—named `<template>-<statefulset>-<ordinal>`—so `cache-1` always reattaches to `data-cache-1`. Whether a rescheduled Pod can move to a *different* node after a node failure depends on the storage backend: network-attached volumes can reattach across nodes, whereas local PVs pin the Pod to the node holding that disk.
3. **Ordered creation and scaling:** Under the default `podManagementPolicy: OrderedReady`, Pods start one by one (`0`, `1`, ..., `N-1`), waiting until each predecessor is `Running` and `Ready` before creating the next. Scaling down runs in reverse (`N-1` down to `0`). Deleting the StatefulSet object itself does **not** guarantee ordered Pod termination; scale `replicas` to `0` first when graceful ordered shutdown matters.
4. **Ordered rolling updates:** Under the default `updateStrategy.type: RollingUpdate`, Pods update in reverse ordinal order (`N-1` down to `0`).

### The Governing Headless Service

A StatefulSet requires `spec.serviceName`, which names the [Headless Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#headless-services) (`clusterIP: None`) that owns its Pods' DNS subdomain. You create that Service yourself with a selector matching the StatefulSet's Pod labels. [Kubernetes DNS](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/) then publishes an individual A/AAAA record for every Pod:

```text
<pod>.<service>.<namespace>.svc.<cluster-domain>
```

With the common default `<cluster-domain>` of `cluster.local`, a StatefulSet named `cache` in namespace `store` with `serviceName: cache-headless` and `replicas: 3` yields three stable peer addresses:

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

By default, DNS publishes a Pod's record only once the Pod is **Ready**. For databases or consensus peers that must resolve each other *during initial bootstrap* before passing readiness probes, set `spec.publishNotReadyAddresses: true` on the Headless Service. If external clients also want load-balanced traffic across all replicas, add a second ordinary `ClusterIP` Service alongside the Headless Service.

### Complete StatefulSet Manifest

This manifest pairs a Headless Service with a three-replica StatefulSet. Omitting `storageClassName` in `volumeClaimTemplates` uses the cluster's default `StorageClass` (set `storageClassName` explicitly for a named class, or `""` for classless static PVs).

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

### Update Controls and PVC Retention

Four StatefulSet settings govern rollouts and storage cleanup (see the [StatefulSet v1 API reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/workload-resources/stateful-set-v1/)):

- **`podManagementPolicy`:** Defaults to `OrderedReady`. Setting `Parallel` creates or deletes all Pods concurrently without waiting for predecessors to become ready, while keeping sticky ordinals, DNS names, and per-Pod PVCs.
- **`updateStrategy` (`RollingUpdate` vs `OnDelete`):** Under `RollingUpdate`, setting `rollingUpdate.partition: N` updates only Pods with ordinal `>= spec.ordinals.start + N` and leaves lower ordinals on the old revision (with the default `start: 0`, `partition: 2` on a 3-replica set updates only `cache-2` as a canary). Under `OnDelete`, changing `spec.template` leaves running Pods alone until you delete them manually, and newly created or replaced Pods use the new template. A third `Recreate` strategy is **Alpha** and disabled by default in Kubernetes 1.37 (`StatefulSetRecreateStrategy` [feature gate](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/)); in **Kubernetes 1.38**, `Recreate` is Beta and enabled by default, terminating all old Pods before creating new ones ([1.38 changelog](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L360)). <!-- exam-version-literal: historical 1.37 1.38 -->
- **`updateStrategy.rollingUpdate.maxUnavailable`:** Defaults to `1` (never `0`). `MaxUnavailableStatefulSet` is Beta and enabled by default in Kubernetes 1.37. Raising `maxUnavailable` above `1` lets the controller delete multiple Pods during a `RollingUpdate`, though under `OrderedReady` replacements still start one at a time; pair `maxUnavailable > 1` with `podManagementPolicy: Parallel` when concurrent recreation is safe. Note one Kubernetes 1.37 detail for percentages: the v1.37.0 controller scales percentage values against all `replicas`, counts all unavailable Pods in `0..replicas-1`, and rounds **down** with a floor of `1` (even though the 1.37 API comment says "rounding up"). In Kubernetes 1.38, percentages scale against the active update range (`replicas - partition`), only Pods in that range consume the budget, and the API comment agrees on rounding down with minimum `1` ([1.38 changelog](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L324)). <!-- exam-version-literal: historical 1.37 1.38 -->
- **`persistentVolumeClaimRetentionPolicy`** (Stable since Kubernetes 1.32): Defaults to `whenDeleted: Retain` and `whenScaled: Retain`, so scaling down or deleting a StatefulSet leaves PVCs intact. Setting either field to `Delete` instructs the controller to delete those PVCs automatically. With a Kubernetes 1.37 `kubectl` client, `kubectl describe statefulset <name>` prints `Service Name`, `Pod Management Policy`, and `Persistent Volume Claim Retention Policy` directly (on older clients, inspect `kubectl get statefulset <name> -o yaml`). <!-- exam-version-literal: historical 1.32 1.37 -->

> **Warning — Data loss risk:** Setting `persistentVolumeClaimRetentionPolicy` to `whenDeleted: Delete` or `whenScaled: Delete` causes Kubernetes to remove the matching PVCs automatically when you delete or scale down the StatefulSet. When the backing PersistentVolume's `reclaimPolicy` is `Delete` (the default for most dynamic `StorageClass` provisioners), deleting a PVC permanently destroys the underlying volume data. Keep `Retain` unless ephemeral storage lifecycle is intentional, and confirm backups before running `kubectl delete pvc`.

**Pause and predict:** A 3-replica StatefulSet uses `OrderedReady` and `RollingUpdate`. You push a typo in the image tag so `cache-2` enters `ImagePullBackOff`. What happens to `cache-1` and `cache-0`? The controller halts and never touches `cache-1` or `cache-0` because `cache-2` never reaches `Running` and `Ready`. Even after you fix the image in the StatefulSet spec, a wedged Pod in `OrderedReady` mode can require deleting `cache-2` (`kubectl delete pod cache-2`) so the controller recreates it from the repaired template.

---

## DaemonSet: One Pod per Matching Node

A [DaemonSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/daemonset/) (`apps/v1`) ensures every eligible node runs one copy of a Pod. Typical uses are node-local infrastructure: log collectors reading `/var/log`, node metrics exporters, storage plugins, or CNI agents. Because the cluster's node inventory decides how many Pods exist, a DaemonSet has **no `spec.replicas` field** and cannot be scaled with `kubectl scale`. Its Pod template requires `restartPolicy: Always` (the default), and `spec.selector` is immutable after creation.

### Placement, Taints, and Status Counters

DaemonSet placement happens in two stages:

1. **Eligibility:** The DaemonSet controller checks each node against `nodeSelector`/`nodeAffinity` and untolerated taints. For every eligible node, it creates a Pod pinned to that host via `spec.affinity.nodeAffinity`.
2. **Binding:** The default scheduler binds that Pod to the target node. If the node lacks CPU or memory and [preemption](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/) is disallowed or cannot free enough space, the DaemonSet Pod stays `Pending`.

Read the three main `kubectl get daemonset` columns against those two stages:

- **`DESIRED`** (`status.desiredNumberScheduled`): Eligible nodes that *should* run a DaemonSet Pod.
- **`CURRENT`** (`status.currentNumberScheduled`): Eligible nodes with a DaemonSet Pod mapped to them (including a `Pending` Pod targeted to that node).
- **`READY`** (`status.numberReady`): Eligible nodes whose DaemonSet Pod is running and `Ready`.

The DaemonSet controller automatically adds tolerations for built-in node-condition taints: `node.kubernetes.io/not-ready` (`NoExecute`), `node.kubernetes.io/unreachable` (`NoExecute`), `node.kubernetes.io/disk-pressure`, `node.kubernetes.io/memory-pressure`, `node.kubernetes.io/pid-pressure`, `node.kubernetes.io/unschedulable` (`NoSchedule`), and—when `hostNetwork: true`—`node.kubernetes.io/network-unavailable` (`NoSchedule`). Custom taints and the control-plane `node-role.kubernetes.io/control-plane:NoSchedule` taint are **not** tolerated automatically; add explicit entries under `spec.template.spec.tolerations` if the DaemonSet must run there. Restrict a DaemonSet to a subset of nodes with `nodeSelector` or `nodeAffinity`—adding or removing that label on a node adds or removes its Pod automatically.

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
          image: busybox:1.36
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

### Updates and Traffic Patterns

DaemonSets support `RollingUpdate` (default) and `OnDelete` ([DaemonSet v1 API reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/workload-resources/daemon-set-v1/)). Under `RollingUpdate`, `maxUnavailable` defaults to `1` and `maxSurge` defaults to `0` (they cannot both be `0`). Setting `maxSurge > 0` starts a replacement Pod on a node before stopping the old one, which only works when the Pod does not claim an exclusive `hostPort`.

Clients reach DaemonSet Pods in three ways: via `hostPort` on each node's IP (requires `maxSurge: 0`), via a Headless Service (`clusterIP: None`) for discovering every node's Pod via DNS or [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/), or via a `ClusterIP` Service. A normal `ClusterIP` Service (`internalTrafficPolicy: Cluster`) load-balances across all nodes; setting [`spec.internalTrafficPolicy: Local`](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service-traffic-policy/) routes only to a DaemonSet Pod on the **same node** and drops traffic on nodes that have no ready (or terminating-but-still-serving) local endpoint.

---

## Jobs and CronJobs: Finite and Scheduled Work

When work has a clear finish line—running a schema migration, generating a report, or pruning old data—use `batch/v1` controllers instead of long-running `apps/v1` controllers (covered in depth in [Module 1.2: Jobs and CronJobs](../../part1-design-build/module-1.2-jobs-cronjobs/)):

- **[Job](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/job/):** Runs Pods to successful exit (`0`) with `restartPolicy: OnFailure` or `Never`. Key fields are `completions`, `parallelism`, `completionMode` (`NonIndexed` default, or `Indexed` setting `JOB_COMPLETION_INDEX`), and `backoffLimit` (defaults to `6`, or `2147483647` when `backoffLimitPerIndex` is set on an `Indexed` Job).
- **[CronJob](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/):** Wraps a `jobTemplate` in a five-field cron `schedule`, optional IANA `timeZone`, and `concurrencyPolicy` (`Allow` default, `Forbid`, or `Replace`). To trigger an immediate run from an existing CronJob without waiting for the clock, run `kubectl create job manual-run --from=cronjob/<name>`.

---

## Fast `kubectl` Workflows for the Exam

Knowing which workload types have native `kubectl` subcommands saves minutes on the CKAD. Every entry below is verified against the Kubernetes 1.37 [`kubectl` reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/). <!-- exam-version-literal: example 1.37 -->

| Resource | [`kubectl create`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/) | [`kubectl expose`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_expose/) | [`kubectl rollout`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/) | [`kubectl scale`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_scale/) | Fast Authoring Pattern |
|----------|----------------|----------------|-----------------|---------------|------------------------|
| **Deployment** | Yes | Yes (`matchLabels` only) | Yes | Yes | `kubectl create deployment web --image=nginx:1.27 --replicas=3 --port=80` |
| **ReplicaSet** | **No** | Yes (`matchLabels` only) | **No** | Yes | Scaffold Deployment with `--dry-run=client -o yaml`, change `kind: ReplicaSet`, delete `strategy:` |
| **StatefulSet** | **No** | **No** | Yes | Yes | Scaffold Deployment + Headless Service (`create service clusterip --clusterip=None`), change `kind: StatefulSet`, delete `strategy:`, add `serviceName:` and `volumeClaimTemplates:` |
| **DaemonSet** | **No** | **No** | Yes | **No** | Scaffold Deployment with `--dry-run=client -o yaml`, change `kind: DaemonSet`, delete `replicas:` and `strategy:` |
| **Job** | Yes | **No** | **No** | **No** | `kubectl create job report --image=busybox:1.36 -- sh -c "echo done"` (or `--from=cronjob/<name>`) |
| **CronJob** | Yes | **No** | **No** | **No** | `kubectl create cronjob nightly --image=busybox:1.36 --schedule="0 2 * * *" --restart=OnFailure -- date` |

### Scaffolding DaemonSets, StatefulSets, and Services

Because `kubectl create daemonset` and `kubectl create statefulset` do not exist, scaffold a Deployment with `--dry-run=client -o yaml` and edit only the few fields that differ:

```bash
# 1. Scaffold a DaemonSet (BusyBox needs a long-running command under restartPolicy: Always)
kubectl create deployment log-agent --image=busybox:1.36 \
  --dry-run=client -o yaml -- sh -c "while true; do date; sleep 30; done" > daemonset.yaml
# Change kind to DaemonSet; remove spec.replicas and spec.strategy; add nodeSelector/tolerations if needed.

# 2. Scaffold a Headless Service + StatefulSet
kubectl create service clusterip db-headless --clusterip=None --tcp=80:80 \
  --dry-run=client -o yaml > headless-svc.yaml
kubectl create deployment db --image=nginx:1.27 --replicas=3 --port=80 \
  --dry-run=client -o yaml > statefulset.yaml
# In headless-svc.yaml: fix spec.selector (create service defaults to app=<service-name>, here app: db-headless -> app: db).
# In statefulset.yaml: change kind to StatefulSet, remove spec.strategy, add serviceName: db-headless.
```

`kubectl expose` accepts only five resource types: `pod (po)`, `service (svc)`, `replicationcontroller (rc)`, `deployment (deploy)`, and `replicaset (rs)`. For StatefulSets and DaemonSets, generate the Service with `kubectl create service clusterip ... --clusterip=None --dry-run=client -o yaml` (or YAML) and verify `spec.selector` matches the Pod template labels.

When checking service endpoints, inspect `EndpointSlices` rather than the `core/v1` `Endpoints` API (deprecated since Kubernetes 1.33). The default `kubectl get endpointslices` table omits `conditions.ready` and per-Pod `hostname`, so pass `-o yaml` or `jsonpath`: <!-- exam-version-literal: historical 1.33 -->

```bash
# Inspect addresses, readiness, and StatefulSet per-Pod hostnames on a governing Headless Service
kubectl get endpointslices -l kubernetes.io/service-name=cache-headless -o yaml
```

Whenever you forget a field's exact spelling or nesting under exam pressure, ask the API server with [`kubectl explain`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_explain/)—for example, `kubectl explain statefulset.spec --recursive | head -n 40` or `kubectl explain daemonset.spec.updateStrategy`.

---

## Choosing the Right Resource and Avoiding Traps

Use this quick lookup when an exam prompt or design review describes an application:

| Prompt Signal | Right Resource | Critical Fields | First Check |
|---------------|----------------|-----------------|-------------|
| "Stateless web app", "rolling update", "rollback to revision 1" | **Deployment** | `replicas`, `selector.matchLabels`, `strategy` | `kubectl rollout status deploy/<name>` |
| "Maintain N Pods without a Deployment" (explicitly asked) | **ReplicaSet** | `replicas`, `selector` | `kubectl get rs <name>` |
| "Predictable names (`app-0`, `app-1`)", "per-Pod PVC", "ordered startup" | **StatefulSet** | `serviceName`, `volumeClaimTemplates`, `podManagementPolicy`, `updateStrategy` | `kubectl describe sts/<name>` and `kubectl get pvc` |
| "Run on every node", "nodes labeled `env=prod`", "include control plane" | **DaemonSet** | `nodeSelector` / `nodeAffinity`, `tolerations`, `updateStrategy` (no `replicas`) | `kubectl get ds/<name>` and `kubectl get pods -o wide` |
| "Run once until 3 completions succeed", "schema migration" | **Job** | `completions`, `parallelism`, `backoffLimit`, `restartPolicy: Never\|OnFailure` | `kubectl get job/<name>` |
| "Run every 5 minutes", "do not overlap runs", "use UTC timezone" | **CronJob** | `schedule`, `timeZone`, `concurrencyPolicy`, `jobTemplate` | `kubectl describe cj/<name>` |

**Which approach would you choose and why?** A team needs a stateless metrics scraper that polls an external SaaS API every 15 minutes, writes results to object storage, and skips a scheduled tick if the previous run is still active. Choose a **CronJob** (`batch/v1`) with `schedule: "*/15 * * * *"` and `concurrencyPolicy: Forbid`. A Deployment would restart the container in a loop after exit `0`, and a DaemonSet would duplicate external API calls on every cluster node. Because CronJob scheduling is approximate (missed runs or occasional overlaps on controller restarts can occur), keep the scraper idempotent or guard writes at the application layer if strict single-writer execution is required.

### Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Using a Deployment with one `ReadWriteOnce` PVC and `replicas > 1` | Extra replicas on other nodes cannot mount the same `RWO` volume (`ContainerCreating`) or collide on shared data | Use a **StatefulSet** with `volumeClaimTemplates` for per-Pod PVCs, or `ReadWriteMany` if shared files are intended |
| Leaving `replicas:` or `strategy:` in a DaemonSet converted from a Deployment | `kubectl create deployment --dry-run=client -o yaml` emits Deployment-only fields rejected by `DaemonSet` validation | Delete `spec.replicas` and replace `spec.strategy` with `spec.updateStrategy` (or omit it for the default) |
| Forgetting the Headless Service named by `StatefulSet.spec.serviceName` (or keeping `create service`'s default selector) | The API server accepts the StatefulSet anyway, so peer DNS only breaks at runtime | Create a `Service` with `clusterIP: None` and verify `spec.selector` matches the StatefulSet's Pod labels |
| DaemonSet showing `DESIRED: 0` or skipping control-plane nodes | `nodeSelector` matches no node, or an untolerated `NoSchedule` taint blocks eligibility | Check `kubectl get nodes --show-labels` and `kubectl describe node <name> \| grep -A3 Taints`, then fix selector or tolerations |
| Expecting `kubectl delete sts <name>` to remove PVCs automatically | `persistentVolumeClaimRetentionPolicy` defaults to `Retain` to protect data | Set `whenDeleted: Delete` only when ephemeral lifecycle is intended, or delete unwanted PVCs explicitly |
| Omitting `restartPolicy` in hand-authored Job/CronJob YAML | While `kubectl create cronjob` defaults `--restart` to `OnFailure`, raw YAML defaults Pod `restartPolicy` to `Always`, which Job validation rejects | Explicitly set `restartPolicy: OnFailure` or `Never` in every hand-authored Job or CronJob template |

---

## Quiz

<details>
<summary>1. A distributed key-value store runs three replicas on network-attached storage. Each replica needs its own persistent disk across restarts and rescheduling, and peers must resolve each other by fixed DNS names (<code>kv-0</code>, <code>kv-1</code>, <code>kv-2</code>) even during initial bootstrap. Which workload resource and Service do you deploy, and why does a Deployment fail?</summary>

Deploy a **StatefulSet** (`apps/v1`) with `spec.volumeClaimTemplates`, paired with a **Headless Service** (`clusterIP: None`) referenced by `spec.serviceName` and configured with `publishNotReadyAddresses: true` so peer DNS resolves before readiness probes pass. The StatefulSet preserves each ordinal-to-PVC mapping (`data-kv-N` to `kv-N`), and network-attached storage allows reattachment across nodes. A Deployment fails because its Pods get random suffixes, share any PVC declared in `spec.template.spec.volumes` (causing `ReadWriteOnce` mount conflicts across nodes), and lack stable per-ordinal DNS names.

</details>

<details>
<summary>2. You need a security audit collector on every worker node and on the control-plane node, including nodes added later by an autoscaler. Which workload resource fits, and what extra spec block is required for the control-plane node?</summary>

Use a **DaemonSet** (`apps/v1`), which automatically tracks node additions and creates a Pod pinned to each eligible node. Although the DaemonSet controller adds tolerations for built-in node-condition taints, it does not tolerate `node-role.kubernetes.io/control-plane:NoSchedule`. Add a matching toleration (`key: node-role.kubernetes.io/control-plane`, `operator: Exists`, `effect: NoSchedule`) under `spec.template.spec.tolerations`.

</details>

<details>
<summary>3. During a CKAD task, you run <code>kubectl create statefulset db ...</code> and <code>kubectl expose sts db ...</code> and both fail. Why, and what is the fastest valid workflow?</summary>

`kubectl` has no `create statefulset` subcommand, and `kubectl expose` only supports `pod`, `service`, `replicationcontroller`, `deployment`, and `replicaset`. Scaffold the StatefulSet from `kubectl create deployment db --image=... --replicas=... --dry-run=client -o yaml > sts.yaml` (change `kind` to `StatefulSet`, remove `strategy`, add `serviceName` and `volumeClaimTemplates`), and scaffold the Headless Service with `kubectl create service clusterip db-svc --clusterip=None --tcp=... --dry-run=client -o yaml > svc.yaml`, fixing `spec.selector` so it matches the StatefulSet's Pod labels.

</details>

<details>
<summary>4. A 4-replica StatefulSet with default <code>spec.ordinals.start: 0</code> (<code>web-0</code> through <code>web-3</code>) has <code>updateStrategy.type: RollingUpdate</code> and <code>partition: 3</code>. You update the image from <code>v1</code> to <code>v2</code>. Which Pods update, and how do you finish the rollout?</summary>

Only `web-3` updates to `v2`, because a partitioned rolling update touches only Pods with ordinal `>= spec.ordinals.start + partition` (`0 + 3 = 3`). `web-0`, `web-1`, and `web-2` stay on `v1` while you verify the canary. Once `web-3` is healthy, patch `partition` to `0` so `web-2`, `web-1`, and `web-0` update in reverse ordinal order.

</details>

<details>
<summary>5. A team sets <code>updateStrategy.rollingUpdate.maxSurge: 1</code> on a DaemonSet whose containers bind <code>hostPort: 9100</code>. Why does the rolling update stall on every node?</summary>

`maxSurge: 1` starts the replacement Pod on a node before terminating the existing Pod on that node. Because two Pods on the same node cannot bind `hostPort: 9100` simultaneously, the new Pod cannot start. Keep `maxSurge: 0` and use `maxUnavailable: 1` (or higher) so the old Pod terminates first.

</details>

<details>
<summary>6. You scale a StatefulSet from 3 replicas down to 1 and then delete the StatefulSet, yet <code>kubectl get pvc</code> still shows three bound PVCs (<code>data-app-0</code>, <code>data-app-1</code>, <code>data-app-2</code>). Is this a bug, and how can you control it declaratively?</summary>

No—retaining PVCs on scale-down and deletion is the default to prevent accidental data loss. Control it declaratively with `spec.persistentVolumeClaimRetentionPolicy` (Stable since Kubernetes 1.32) by setting `whenDeleted` and/or `whenScaled` to `Delete` or `Retain`, or remove unwanted PVCs manually with `kubectl delete pvc`. <!-- exam-version-literal: historical 1.32 -->

</details>

<details>
<summary>7. A developer changes <code>spec.template.spec.containers[0].image</code> on a standalone ReplicaSet from <code>nginx:1.26</code> to <code>nginx:1.27</code>, waits two minutes, and sees all three running Pods still on <code>nginx:1.26</code>. Why, and which controller should replace it?</summary><!-- exam-version-literal: example 1.26 1.27 -->

A ReplicaSet reconciles Pod count only; it never recreates running Pods when `spec.template` changes. Existing Pods stay on `nginx:1.26` until they are deleted or replaced. Wrap the workload in a **Deployment** so Kubernetes manages ReplicaSet revisions and performs controlled rolling updates with rollback history.

</details>

---

## Hands-On Exercise

You will practise all six workload controllers on a private Kubernetes {{exam-version ckad}} `kind` cluster using plain `kubectl`: a node-targeted DaemonSet, a StatefulSet with Headless Service and per-Pod PVCs, a partitioned canary rollout, sticky PVC retention across scale-down and scale-up, imperative Deployment/CronJob/Job commands, and standalone ReplicaSet update behavior.

**Requirements:** Docker, `kind` (v0.33.0 or newer, [kind Quick Start](https://kind.sigs.k8s.io/docs/user/quick-start/)), and `kubectl` within one minor version of Kubernetes {{exam-version ckad}} ([Version Skew Policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl)). Try each task yourself before opening the Solution.

### Setup

Create a dedicated practice cluster with its own kubeconfig file. In another terminal, run the export line first.

```bash
kind get clusters            # kubedojo-ckad25 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-ckad25.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-ckad25 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

### Task 1: Deploy a node-targeted DaemonSet

**Goal:** Create namespace `workloads-lab` and set it as your current namespace. Label node `kubedojo-ckad25-control-plane` with `disk-watch=enabled`, then deploy DaemonSet `disk-watcher` running `busybox:1.36` (`while true; do df -h /; sleep 60; done`) targeting `disk-watch: "enabled"` with `RollingUpdate` (`maxUnavailable: 1`). Wait for the rollout to finish.

<details>
<summary>Hint</summary>

A single-node `kind` cluster removes the control-plane `NoSchedule` taint by default, so matching `nodeSelector: { disk-watch: "enabled" }` makes `kubedojo-ckad25-control-plane` eligible without an extra toleration.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create namespace workloads-lab
kubectl config set-context --current --namespace=workloads-lab
kubectl label node kubedojo-ckad25-control-plane disk-watch=enabled
kubectl apply -f - <<'EOF'
apiVersion: apps/v1
kind: DaemonSet
metadata: { name: disk-watcher }
spec:
  selector: { matchLabels: { app: disk-watcher } }
  updateStrategy: { type: RollingUpdate, rollingUpdate: { maxUnavailable: 1 } }
  template:
    metadata: { labels: { app: disk-watcher } }
    spec:
      nodeSelector: { disk-watch: "enabled" }
      containers:
      - name: watcher
        image: busybox:1.36
        command: ["sh", "-c", "while true; do df -h /; sleep 60; done"]
EOF
kubectl rollout status daemonset/disk-watcher --timeout=90s
```

</details>

**Check:**

```bash
kubectl get daemonset disk-watcher
kubectl get pods -l app=disk-watcher -o wide
```

Expect `DESIRED`, `CURRENT`, and `READY` all equal to `1`, and one `Running` Pod scheduled on `kubedojo-ckad25-control-plane`. A wrong result shows `DESIRED: 0` (the node label does not match `nodeSelector`) or `READY: 0` (the container exited or failed to pull).

### Task 2: Deploy a StatefulSet with a Headless Service and per-Pod PVCs

**Goal:** Create Headless Service `state-svc` (`clusterIP: None`, port `80`) and a 2-replica StatefulSet `state-app` running `nginx:1.27` with `serviceName: state-svc`, a `100Mi` `ReadWriteOnce` `volumeClaimTemplates` entry named `www` mounted at `/usr/share/nginx/html`, and `persistentVolumeClaimRetentionPolicy` set to `whenDeleted: Delete` and `whenScaled: Retain`. Wait for ordered rollout completion.

<details>
<summary>Hint</summary>

Omit `storageClassName` in `volumeClaimTemplates` so `kind`'s default `standard` StorageClass provisions the PVCs dynamically. Make sure `state-svc`'s `spec.selector` matches `app: state-app`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Service
metadata: { name: state-svc }
spec: { clusterIP: None, selector: { app: state-app }, ports: [{ name: http, port: 80 }] }
---
apiVersion: apps/v1
kind: StatefulSet
metadata: { name: state-app }
spec:
  serviceName: state-svc
  replicas: 2
  selector: { matchLabels: { app: state-app } }
  persistentVolumeClaimRetentionPolicy: { whenDeleted: Delete, whenScaled: Retain }
  template:
    metadata: { labels: { app: state-app } }
    spec:
      containers:
      - name: nginx
        image: nginx:1.27
        ports: [{ containerPort: 80 }]
        volumeMounts: [{ name: www, mountPath: /usr/share/nginx/html }]
  volumeClaimTemplates:
  - metadata: { name: www }
    spec: { accessModes: [ReadWriteOnce], resources: { requests: { storage: 100Mi } } }
EOF
kubectl rollout status statefulset/state-app --timeout=120s
```

</details>

**Check:**

```bash
kubectl get pods -l app=state-app && kubectl get pvc
kubectl get endpointslices -l kubernetes.io/service-name=state-svc -o jsonpath='{range .items[*].endpoints[*]}host={.hostname} ready={.conditions.ready}{"\n"}{end}'
kubectl describe statefulset state-app | grep -E 'Service Name|Pod Management|WhenDeleted|WhenScaled'
```

Expect Pods `state-app-0` and `state-app-1` (`1/1 Running`), `Bound` PVCs `www-state-app-0` and `www-state-app-1`, EndpointSlice lines `host=state-app-0 ready=true` and `host=state-app-1 ready=true`, and `Service Name: state-svc`, `Pod Management Policy: OrderedReady`, `WhenDeleted: Delete`, `WhenScaled: Retain`. A wrong result shows empty EndpointSlice output (mismatched selector on `state-svc`) or `Pending` PVCs.

### Task 3: Stage a StatefulSet canary update with `partition`

**Goal:** Patch `state-app` so `spec.updateStrategy.rollingUpdate.partition` is `1`, then update container `nginx` to `nginx:1.27-alpine` and wait for the partitioned rollout to settle. Confirm only `state-app-1` moved to the new image.

<details>
<summary>Hint</summary>

Set `partition: 1` *before* running `kubectl set image`; otherwise the controller begins rolling both ordinals immediately.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl patch statefulset state-app -p '{"spec":{"updateStrategy":{"type":"RollingUpdate","rollingUpdate":{"partition":1}}}}'
kubectl set image statefulset/state-app nginx=nginx:1.27-alpine
kubectl rollout status statefulset/state-app --timeout=120s
```

</details>

**Check:**

```bash
kubectl get pods -l app=state-app -o custom-columns=NAME:.metadata.name,READY:.status.containerStatuses[0].ready,IMAGE:.spec.containers[0].image
```

Expect `state-app-0` `true` on `nginx:1.27` and `state-app-1` `true` on `nginx:1.27-alpine`. A wrong result shows both Pods on `nginx:1.27-alpine` (the image changed before `partition: 1` took effect) or `state-app-1` not `true`.

### Task 4: Promote the rollout and verify sticky PVC retention

**Goal:** Promote `state-app` by setting `partition` back to `0` and wait for rollout completion. Write `ordinal-1-data` to `/usr/share/nginx/html/ordinal.txt` inside `state-app-1`, scale `state-app` down to `1`, wait for `state-app-1` to delete, verify `www-state-app-1` is retained, then scale back up to `2` and confirm `state-app-1` still reads `ordinal-1-data`.

<details>
<summary>Hint</summary>

`whenScaled: Retain` keeps `www-state-app-1` bound while `state-app-1` is gone, so scaling back to `2` reattaches the same claim to the recreated `state-app-1` Pod.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl patch statefulset state-app -p '{"spec":{"updateStrategy":{"rollingUpdate":{"partition":0}}}}'
kubectl rollout status statefulset/state-app --timeout=120s
kubectl exec state-app-1 -- sh -c 'echo ordinal-1-data > /usr/share/nginx/html/ordinal.txt'
kubectl scale statefulset state-app --replicas=1
kubectl wait --for=delete pod/state-app-1 --timeout=60s
kubectl get pvc www-state-app-1
kubectl scale statefulset state-app --replicas=2
kubectl rollout status statefulset/state-app --timeout=120s
```

</details>

**Check:**

```bash
kubectl get pods -l app=state-app -o custom-columns=NAME:.metadata.name,READY:.status.containerStatuses[0].ready,IMAGE:.spec.containers[0].image
kubectl exec state-app-1 -- cat /usr/share/nginx/html/ordinal.txt
```

Expect both Pods `true` on `nginx:1.27-alpine` and `ordinal-1-data` printed from `state-app-1` (matching the `Bound` PVC `www-state-app-1` observed while scaled down). A wrong result prints `No such file or directory` (the PVC was recreated or deleted on scale-down) or shows `state-app-0` still on `nginx:1.27`.

### Task 5: Imperative Deployment, `kubectl expose`, and CronJob-to-Job trigger

**Goal:** Using imperative `kubectl` commands only, create a 2-replica Deployment `web-stateless` (`nginx:1.27-alpine`, port `80`), expose it as ClusterIP Service `web-stateless-svc`, create CronJob `heartbeat` (`busybox:1.36`, schedule `*/5 * * * *`, `--restart=OnFailure`, running `date`), and immediately trigger a one-off Job `heartbeat-now` from `cronjob/heartbeat`.

<details>
<summary>Hint</summary>

Use `kubectl create deployment`, `kubectl expose deployment`, `kubectl create cronjob`, and `kubectl create job heartbeat-now --from=cronjob/heartbeat`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create deployment web-stateless --image=nginx:1.27-alpine --replicas=2 --port=80
kubectl expose deployment web-stateless --name=web-stateless-svc --port=80 --target-port=80
kubectl rollout status deployment/web-stateless --timeout=90s
kubectl create cronjob heartbeat --image=busybox:1.36 --schedule="*/5 * * * *" --restart=OnFailure -- date
kubectl create job heartbeat-now --from=cronjob/heartbeat
kubectl wait --for=condition=complete job/heartbeat-now --timeout=60s
```

</details>

**Check:**

```bash
kubectl get deploy web-stateless && kubectl get endpointslices -l kubernetes.io/service-name=web-stateless-svc -o jsonpath='{range .items[*].endpoints[*]}ready={.conditions.ready} ip={.addresses[*]}{"\n"}{end}'
kubectl get job heartbeat-now && kubectl logs job/heartbeat-now
```

Expect `web-stateless` at `2/2`, two EndpointSlice lines with `ready=true` and Pod IPs, `heartbeat-now` at `1/1` completions, and a UTC timestamp from `date`. A wrong result shows fewer than two ready endpoints or `0/1` completions on `heartbeat-now`.

### Challenge: Prove why Deployments replace standalone ReplicaSets

**Goal:** Create a 2-replica standalone `ReplicaSet` named `legacy-rs` running `nginx:1.27`. Update its template image to `nginx:1.27-alpine` with `kubectl set image`, inspect the running Pods to confirm neither rolled automatically, then delete one Pod and wait for the replacement to become Ready so you can compare both Pods side by side.

<details>
<summary>Hint</summary>

After `kubectl set image replicaset/legacy-rs nginx=nginx:1.27-alpine`, existing Pods keep `nginx:1.27`. Deleting one Pod forces the ReplicaSet to create one replacement from the updated template while the surviving Pod stays on the old image.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: apps/v1
kind: ReplicaSet
metadata: { name: legacy-rs }
spec:
  replicas: 2
  selector: { matchLabels: { app: legacy-rs } }
  template:
    metadata: { labels: { app: legacy-rs } }
    spec:
      containers:
      - { name: nginx, image: nginx:1.27 }
EOF
kubectl wait --for=jsonpath='{.status.readyReplicas}'=2 replicaset/legacy-rs --timeout=90s
kubectl set image replicaset/legacy-rs nginx=nginx:1.27-alpine
kubectl get pods -l app=legacy-rs -o custom-columns=NAME:.metadata.name,IMAGE:.spec.containers[0].image
kubectl delete pod "$(kubectl get pods -l app=legacy-rs -o jsonpath='{.items[0].metadata.name}')"
kubectl wait --for=jsonpath='{.status.readyReplicas}'=2 replicaset/legacy-rs --timeout=90s
```

</details>

**Check:**

```bash
kubectl get pods -l app=legacy-rs -o custom-columns=NAME:.metadata.name,READY:.status.containerStatuses[0].ready,IMAGE:.spec.containers[0].image
```

Expect two `true` Pods—one still running `nginx:1.27` and one replacement running `nginx:1.27-alpine`—confirming that a ReplicaSet never rolls existing Pods on template changes. A wrong result shows both Pods on `nginx:1.27` (the template update failed or no Pod was deleted) or both on `nginx:1.27-alpine` (a Deployment was created instead of a bare ReplicaSet).

### Cleanup

```bash
kind delete cluster --name kubedojo-ckad25
rm -f "$HOME/kubedojo-ckad25.yaml"
```

---

## Learner Check

> Choosing a workload controller is choosing a reconciliation contract: Deployments roll interchangeable stateless Pods, StatefulSets bind sticky ordinals to DNS and PVCs, DaemonSets track matching nodes, and Jobs/CronJobs track finite completions.

Before moving to the cumulative quiz, state in one sentence per controller what fails if you substitute a Deployment for a StatefulSet, a DaemonSet, or a Job. A complete answer names per-Pod PVC and DNS identity for StatefulSet, automatic one-per-node placement for DaemonSet, and exit-code-0 completion semantics for Job.

---

## Sources

- [Kubernetes v1.37: Workload Management](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: ReplicaSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: StatefulSets](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: DaemonSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/daemonset/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Jobs](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/job/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: CronJob](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Service and Headless Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#headless-services) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Service Internal Traffic Policy](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service-traffic-policy/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Pod Priority and Preemption](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 API Reference: StatefulSet v1 apps](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/workload-resources/stateful-set-v1/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 API Reference: DaemonSet v1 apps](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/workload-resources/daemon-set-v1/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Feature Gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 Reference: kubectl create, expose, rollout, scale, explain](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.38 Changelog (StatefulSet Recreate and maxUnavailable)](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L324) <!-- exam-version-literal: example 1.38 -->
- [kind Documentation: Quick Start](https://kind.sigs.k8s.io/docs/user/quick-start/)

## Next Module

[Part 2 Cumulative Quiz](../part2-cumulative-quiz/) - Test your Application Deployment knowledge across Deployments, Helm, Kustomize, release strategies, and choosing the right workload resource.
