---
revision_pending: false
title: "Module 4.4: Volume Snapshots & Cloning"
slug: k8s/cka/part4-storage/module-4.4-snapshots
sidebar:
  order: 5
lab:
  id: cka-4.4-snapshots
  url: https://killercoda.com/kubedojo/scenario/cka-4.4-snapshots
  duration: "30 min"
  difficulty: advanced
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - Data protection and cloning
>
> **Time to Complete**: 30-40 minutes
>
> **Prerequisites**: [Module 4.2 (PV & PVC)](../module-4.2-pv-pvc/), [Module 4.3 (StorageClasses)](../module-4.3-storageclasses/)

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Create** VolumeSnapshots and restore PersistentVolumeClaims (PVCs) from snapshots for backup and recovery.
- **Configure** VolumeSnapshotClasses and compare how they relate to StorageClasses, Container Storage Interface (CSI) drivers, and deletion policies.
- **Implement** a snapshot-based backup and validation strategy for stateful workloads.
- **Debug** snapshot and clone failures by inspecting CSI driver support, snapshot controller behavior, restore size, volume mode, and PVC events.

---

## Why This Module Matters

Imagine your team is about to run a database migration that rewrites several tables, and the runbook says "restore from backup if anything goes wrong." That sentence only protects you if the backup captured the right moment, can be restored into a real PVC, and was tested before the maintenance window.

Kubernetes gives you two API-level storage tools for this work:

- **[Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#introduction)** capture a point-in-time copy of a PVC's contents without provisioning a full new volume up front. You can restore from that snapshot later, even after the live data has been overwritten or corrupted.
- **[CSI Volume Cloning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-pvc-datasource/#introduction)** creates a new PVC directly as a duplicate of an existing PVC in one step, without creating a reusable snapshot object in between.

Think of a `VolumeSnapshot` as taking a photograph of a disk at one moment. A `VolumeSnapshotClass` chooses the CSI driver and what happens when the snapshot is deleted. Restoring a PVC prints a fresh working volume from that photograph. A clone is like photocopying the current disk directly—fast when the source is healthy and you want a copy right now, but useless if the source is already damaged and you need yesterday's state.

Both features follow the same model you learned for PersistentVolumes (PVs), PVCs, and StorageClasses: you declare desired state in Kubernetes API objects, controllers reconcile those objects, and an out-of-tree CSI driver does the actual storage work. Neither feature is automatically available on every cluster—both depend on CSI driver capabilities, installed controllers, and application consistency choices that you should check before an incident.

---

## How Volume Snapshots Work

In Kubernetes {{exam-version cka}}, the snapshot API mirrors the PV, PVC, and StorageClass model ([Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#introduction)):

- **`VolumeSnapshotClass`** (cluster-scoped): created by an administrator to name the CSI driver, deletion policy, and driver-specific parameters.
- **`VolumeSnapshot`** (namespaced): created by an application team or backup tool to request a point-in-time snapshot of a PVC (or bind to a pre-existing backend snapshot).
- **`VolumeSnapshotContent`** (cluster-scoped): represents the real snapshot on the storage backend, bound one-to-one with a `VolumeSnapshot`.

```text
┌──────────────────────────────────────────────────────────────────────┐
│                    Snapshot Architecture                              │
│                                                                       │
│   VolumeSnapshotClass         VolumeSnapshot        VolumeSnapshot   │
│   (cluster-scoped)            (namespaced)          Content          │
│   ┌─────────────────┐         ┌─────────────┐      (cluster-scoped)  │
│   │ Defines HOW     │         │ Request to  │      ┌─────────────┐  │
│   │ snapshots are   │         │ snapshot a  │      │ Actual      │  │
│   │ created         │◄────────│ specific PVC│─────►│ snapshot    │  │
│   │                 │         │             │      │ reference   │  │
│   │ - driver        │         │ - source    │      │             │  │
│   │ - deletionPolicy│         │ - class     │      │ - driver    │  │
│   └─────────────────┘         └─────────────┘      │ - handle    │  │
│                                                     └─────────────┘  │
│                                                                       │
│   Admin creates               User creates          Controller or    │
│   (per driver/policy)         (when needed)         admin creates    │
└──────────────────────────────────────────────────────────────────────┘
```

| Live Storage Resource | Snapshot Equivalent | Scope |
|---|---|---|
| `StorageClass` | `VolumeSnapshotClass` | Cluster-scoped |
| `PersistentVolume` | `VolumeSnapshotContent` | Cluster-scoped |
| `PersistentVolumeClaim` | `VolumeSnapshot` | Namespaced |

Unlike PVs and PVCs, the snapshot API types (`snapshot.storage.k8s.io/v1`, GA since Kubernetes 1.20) are **CustomResourceDefinitions (CRDs)** installed onto the cluster rather than built into the core API ([Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#introduction)). <!-- exam-version-literal: historical 1.20 --> Snapshots work only with out-of-tree CSI drivers, not deprecated in-tree volume plugins ([Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#volume-snapshot-and-restore-volume-from-snapshot-support)).

Four components cooperate to create dynamic snapshots ([Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#introduction)):

1. **Snapshot CRDs** (`volumesnapshotclasses`, `volumesnapshotcontents`, and `volumesnapshots` under `snapshot.storage.k8s.io`). In `external-snapshotter` `v8.2.0+`, the `VolumeSnapshot` and `VolumeSnapshotContent` CRDs enforce field rules directly in the API server via CEL (`x-kubernetes-validations`), replacing the standalone validating webhook removed in `v8.2.0` ([external-snapshotter `v8.2.0`](https://github.com/kubernetes-csi/external-snapshotter/releases/tag/v8.2.0)).
2. **Common snapshot controller** (`snapshot-controller`, a Deployment usually in `kube-system`): watches `VolumeSnapshot` and `VolumeSnapshotContent` objects and handles Kubernetes lifecycle and binding.
3. **`csi-snapshotter` sidecar**: runs alongside the CSI driver, watches `VolumeSnapshotContent` objects, and calls the driver's `CreateSnapshot` and `DeleteSnapshot` RPCs.
4. **Snapshot-capable CSI driver**: implements those CSI snapshot calls against the storage backend. A cluster can provision PVCs through a CSI driver and still fail to snapshot them if the driver does not implement snapshot support or has no `csi-snapshotter` sidecar.

Check whether a cluster has these pieces before writing snapshot manifests:

```bash
# Check snapshot CRDs, snapshot controller, and installed CSI drivers
kubectl get crd | grep snapshot
kubectl get pods -A | grep snapshot
kubectl get csidriver
```

**Pause and predict:** If `kubectl get crd | grep snapshot` returns nothing, will creating a `VolumeSnapshot` fail immediately at submission time, or will Kubernetes store the object and leave it unready?

<details>
<summary>Reveal the prediction</summary>

Submission fails immediately and no object is stored because the API server does not recognize the `VolumeSnapshot` kind ([Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#introduction)). If the CRDs are present without a running `snapshot-controller`, the API server accepts and stores the `VolumeSnapshot`, but nothing reconciles it so it stays unready.

</details>

---

## Configuring VolumeSnapshotClasses

A `VolumeSnapshotClass` tells Kubernetes which CSI driver takes the snapshot and what should happen to the backend snapshot when the `VolumeSnapshot` object is deleted ([Volume Snapshot Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshot-classes/#the-volumesnapshotclass-resource)). It has two required fields (`driver` and `deletionPolicy`) and an optional driver-specific `parameters` map.

```yaml
apiVersion: snapshot.storage.k8s.io/v1
kind: VolumeSnapshotClass
metadata:
  name: csi-snapclass
  annotations:
    snapshot.storage.kubernetes.io/is-default-class: "true" # Optional default for this driver
driver: hostpath.csi.k8s.io                                 # Required: must match the PV's CSI driver
deletionPolicy: Delete                                      # Required: Delete or Retain
parameters: {}                                              # Optional: driver-specific key/value pairs
```

### Default Classes Are Matched per CSI Driver

When a `VolumeSnapshot` omits `spec.volumeSnapshotClassName`, the controller checks the source PV's CSI driver and picks the `VolumeSnapshotClass` for that driver annotated with `snapshot.storage.kubernetes.io/is-default-class: "true"` ([Volume Snapshot Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshot-classes/#volumesnapshotclass-dependencies); [`SetDefaultSnapshotClass` in external-snapshotter `v8.7.1`](https://github.com/kubernetes-csi/external-snapshotter/blob/v8.7.1/pkg/common-controller/snapshot_controller.go#L1466-L1505)).

Because defaults are scoped by driver, a cluster with two CSI drivers can have one default class for each driver. However, marking two classes as default for the **same** CSI driver breaks automatic selection: any `VolumeSnapshot` that omits `volumeSnapshotClassName` fails because Kubernetes cannot choose between them.

### Deletion Policy (`Delete` vs `Retain`)

The required `deletionPolicy` field controls what happens to the bound `VolumeSnapshotContent` and backend storage snapshot when someone deletes the `VolumeSnapshot` ([Volume Snapshot Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshot-classes/#deletionpolicy)):

| `deletionPolicy` | When `VolumeSnapshot` Is Deleted | Best For |
|---|---|---|
| `Delete` | Deletes the `VolumeSnapshotContent` and asks the CSI driver to delete the backend snapshot | Disposable test snapshots and automated rolling retention |
| `Retain` | Keeps both the `VolumeSnapshotContent` and the backend snapshot for manual recovery or external governance | Long-term or compliance recovery points that must survive namespace deletion |

> **Warning — Data loss risk:** For dynamic snapshots, Kubernetes copies `deletionPolicy` from the `VolumeSnapshotClass` onto the `VolumeSnapshotContent` at creation time, and deletion follows the **bound `VolumeSnapshotContent.spec.deletionPolicy`** ([`external-snapshotter` `v8.7.1`](https://github.com/kubernetes-csi/external-snapshotter/blob/v8.7.1/pkg/common-controller/snapshot_controller.go)). Editing the `VolumeSnapshotClass` to `Retain` later does **not** protect snapshots already created under `Delete`. Before deleting an important `VolumeSnapshot` or its namespace, inspect the bound `VolumeSnapshotContent` and confirm `spec.deletionPolicy: Retain` (or patch it to `Retain` first) if the underlying backup must survive.

### Matching Provider Drivers and Parameters

The `driver` field must match the CSI driver backing your PV, and `parameters` are opaque strings interpreted only by that driver ([Volume Snapshot Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshot-classes/#parameters)). Always read installed driver names from the cluster (`kubectl get storageclass` and `kubectl get csidriver`) instead of guessing from memory or copying parameters across clouds:

- **AWS EBS CSI** (`ebs.csi.aws.com`): supports AWS-specific parameters such as snapshot tags ([AWS EBS CSI parameters](https://github.com/kubernetes-sigs/aws-ebs-csi-driver/blob/master/docs/parameters.md)).
- **Google Compute Engine PD CSI** (`pd.csi.storage.gke.io`): supports options such as `storage-locations` ([GCP PD CSI example](https://github.com/kubernetes-sigs/gcp-compute-persistent-disk-csi-driver/blob/master/examples/kubernetes/snapshot/volumesnapshotclass-storage-locations.yaml)).
- **Azure Disk CSI** (`disk.csi.azure.com`): supports `incremental: "true"` or `"false"` ([Azure Disk CSI parameters](https://github.com/kubernetes-sigs/azuredisk-csi-driver/blob/master/docs/driver-parameters.md)).

---

## Creating and Reading VolumeSnapshots

Kubernetes supports two snapshot modes ([Volume Snapshots lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#provisioning-volume-snapshot)):

- **Dynamic provisioning** (the everyday workflow): a user creates a `VolumeSnapshot` pointing to `spec.source.persistentVolumeClaimName` in the same namespace, and the controller creates a bound `VolumeSnapshotContent` automatically.
- **Pre-provisioned (static) provisioning**: an administrator creates a `VolumeSnapshotContent` referencing an existing backend snapshot (`spec.source.snapshotHandle`) and naming the target `VolumeSnapshot` (`spec.volumeSnapshotRef`), and the user creates a `VolumeSnapshot` referencing `spec.source.volumeSnapshotContentName` ([Volume Snapshot Contents](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#volume-snapshot-contents)).

```yaml
# Dynamic VolumeSnapshot referencing an existing Bound PVC in the same namespace
apiVersion: snapshot.storage.k8s.io/v1
kind: VolumeSnapshot
metadata:
  name: data-snapshot
  namespace: production
spec:
  volumeSnapshotClassName: csi-snapclass   # Optional when one default class exists for the PV's CSI driver
  source:
    persistentVolumeClaimName: data-pvc
```

### Dynamic Snapshot Creation Order

Knowing which controller acts first prevents a common debugging trap ([Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#introduction); [common controller `createSnapshotContent`](https://github.com/kubernetes-csi/external-snapshotter/blob/v8.7.1/pkg/common-controller/snapshot_controller.go#L722-L796); [sidecar `createSnapshotWrapper`](https://github.com/kubernetes-csi/external-snapshotter/blob/v8.7.1/pkg/sidecar-controller/snapshot_controller.go#L334-L343)):

```text
┌──────────────────────────────────────────────────────────────────────┐
│                Dynamic Snapshot Creation Order                        │
│                                                                       │
│   1. User creates VolumeSnapshot (namespaced)                        │
│          │                                                           │
│          ▼                                                           │
│   2. Common snapshot-controller (control plane)                      │
│      - Resolves explicit or default VolumeSnapshotClass              │
│      - Verifies source PVC is Bound on a CSI PV                      │
│      - Adds snapshot-source protection finalizer to the PVC          │
│      - Creates VolumeSnapshotContent FIRST (readyToUse still false)  │
│          │                                                           │
│          ▼                                                           │
│   3. csi-snapshotter sidecar (with the CSI driver)                   │
│      - Watches the new VolumeSnapshotContent                         │
│      - Calls CSI CreateSnapshot on the storage driver                │
│      - Writes snapshotHandle, restoreSize, creationTime, readyToUse  │
│          │                                                           │
│          ▼                                                           │
│   4. Common snapshot-controller syncs status to VolumeSnapshot       │
│      - Sets restoreSize, creationTime, and readyToUse: true          │
│      - Removes the source-protection finalizer from the PVC          │
│                                                                       │
└──────────────────────────────────────────────────────────────────────┘
```

Two practical facts follow directly from this sequence:

1. **Content existence is not completion.** Because `snapshot-controller` creates `VolumeSnapshotContent` (and can populate `boundVolumeSnapshotContentName`) **before** `csi-snapshotter` finishes calling `CreateSnapshot`, seeing a `VolumeSnapshotContent` does not prove the backend snapshot succeeded. Wait for `VolumeSnapshot.status.readyToUse: true` before changing or deleting source data.
2. **PVC as Snapshot Source Protection.** While a dynamic snapshot is in progress, Kubernetes places a **finalizer** on the source PVC ([PVC as Snapshot Source Protection](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#persistent-volume-claim-as-snapshot-source-protection)). If someone deletes the PVC mid-snapshot, it stays in `Terminating` until the snapshot becomes ready or is aborted.

### Reading Snapshot Status and `restoreSize`

```bash
kubectl get volumesnapshot -n <NAMESPACE>
kubectl describe volumesnapshot <SNAPSHOT_NAME> -n <NAMESPACE>
kubectl get volumesnapshotcontent
```

Key fields under `VolumeSnapshot.status` ([`VolumeSnapshotStatus` in external-snapshotter `v8.7.1`](https://github.com/kubernetes-csi/external-snapshotter/blob/v8.7.1/client/apis/volumesnapshot/v1/types.go#L156-L197)):

- `boundVolumeSnapshotContentName`: the cluster-scoped `VolumeSnapshotContent` paired with this snapshot.
- `readyToUse`: `true` once the backend snapshot is usable as a restore source; `false` or absent while in progress or failed.
- `restoreSize`: the minimum PVC capacity required to restore this snapshot (reported by the CSI driver). A restore PVC requesting less than `restoreSize` fails provisioning.
- `error`: the last creation error observed by the controller, cleared once creation succeeds.

**Pause and predict:** You snapshot a `50Gi` PVC that holds only `2Gi` of written files, and `.status.restoreSize` reports `50Gi`. Can you restore it into a `2Gi` PVC, or do you need at least `50Gi`?

<details>
<summary>Reveal the prediction</summary>

You need at least `50Gi`. The CSI provisioner compares the restore PVC's `spec.resources.requests.storage` against `.status.restoreSize`—the volume capacity reported by the storage driver—not the bytes currently occupied inside the filesystem ([`getSnapshotSource` in external-provisioner `v6.4.1`](https://github.com/kubernetes-csi/external-provisioner/blob/v6.4.1/pkg/controller/controller.go#L1346-L1359)).

</details>

### Special Snapshot Controls

Two narrower controls appear in Kubernetes {{exam-version cka}} documentation:

- **Volume mode conversion protection**: `VolumeSnapshotContent` records `spec.sourceVolumeMode` (`Filesystem` or `Block`). When conversion protection is enabled, restoring a snapshot into a PVC with a different `volumeMode` is blocked unless an administrator adds `snapshot.storage.kubernetes.io/allow-volume-mode-change: "true"` to the `VolumeSnapshotContent` ([Converting the volume mode of a Snapshot](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#convert-volume-mode)).
- **Volume Snapshot Topology**: Kubernetes {{exam-version cka}} documents `VolumeSnapshotTopology` for zone-restricted snapshots (`allowedTopologies` on `VolumeSnapshotClass`) ([Volume Snapshot Topology](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#volume-snapshot-topology)); availability depends on the installed `external-snapshotter` and `external-provisioner` versions supporting that feature.

---

## Restoring a PVC from a Snapshot

Restoring a snapshot never rewinds an existing PVC in place. Instead, you create a **new** PVC whose `spec.dataSource` (or `spec.dataSourceRef`) names the `VolumeSnapshot` ([Create a PVC from a Volume Snapshot](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#create-persistent-volume-claim-from-volume-snapshot)). That design lets you mount the restored PVC in an isolated Pod and inspect the recovered files before switching production workloads over.

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: restored-data
  namespace: production
spec:
  accessModes:
    - ReadWriteOnce
  storageClassName: csi-hostpath-sc         # Must use the same CSI driver as the snapshot
  resources:
    requests:
      storage: 10Gi                         # Must be >= VolumeSnapshot .status.restoreSize
  dataSource:
    name: data-snapshot
    kind: VolumeSnapshot
    apiGroup: snapshot.storage.k8s.io
```

### Restore Rules and `Pending` PVC Immutability

Before provisioning a volume from a snapshot, the CSI provisioner verifies ([`getSnapshotSource` in external-provisioner `v6.4.1`](https://github.com/kubernetes-csi/external-provisioner/blob/v6.4.1/pkg/controller/controller.go#L1289-L1365)):

1. The `VolumeSnapshot` exists, is bound, and reports `status.readyToUse: true`.
2. The destination `StorageClass` provisioner matches `VolumeSnapshotContent.spec.driver`.
3. `spec.resources.requests.storage` is at least `.status.restoreSize` (when reported). Requesting *more* than `restoreSize` works only if the CSI driver supports expanding on restore.
4. If the destination `StorageClass` uses `volumeBindingMode: WaitForFirstConsumer`, a healthy restore PVC stays `Pending` until a Pod referencing it is scheduled onto a node (bypassing the scheduler with `spec.nodeName` does not trigger delayed binding) ([Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)).
5. **Avoid stray `Available` PVs**: the PV controller looks for a matching `Available` PV before invoking the CSI provisioner ([`pv_controller.go` in Kubernetes `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L332-L405)). Use a dynamic CSI StorageClass with no eligible `Available` PVs and verify the restored contents before cutover.

**Why you cannot patch a `Pending` restore PVC:** If a restore PVC requests less than `restoreSize` and stays `Pending` with a `ProvisioningFailed` event, trying to patch `spec.resources.requests.storage` fails with `spec is immutable`. Kubernetes {{exam-version cka}} allows storage-request edits **only on `Bound` PVCs** ([`ValidatePersistentVolumeClaimUpdate` in Kubernetes `release-1.37`](https://github.com/kubernetes/kubernetes/blob/release-1.37/pkg/apis/core/validation/validation.go#L2595-L2598)). Read `.status.restoreSize`, delete the `Pending` PVC, and create a new one with enough storage.

### `dataSource` vs `dataSourceRef` and Cross-Namespace Restore

For same-namespace `VolumeSnapshot` and `PersistentVolumeClaim` sources, `spec.dataSource` and `spec.dataSourceRef` mirror each other ([Volume Populators and Data Sources](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-populators-and-data-sources/#data-source-references)), with three differences worth knowing:

1. **Silent drop on bad `dataSource`**: when `dataSourceRef` is omitted, `dataSource` accepts only same-namespace `PersistentVolumeClaim` and `VolumeSnapshot` (`apiGroup: snapshot.storage.k8s.io`) and **silently drops** any other value—including a mistyped `apiGroup`—which lets Kubernetes provision a brand-new empty volume instead of failing ([`EnforceDataSourceBackwardsCompatibility` in Kubernetes `release-1.37`](https://github.com/kubernetes/kubernetes/blob/release-1.37/pkg/api/persistentvolumeclaim/util.go#L66-L89)). `dataSourceRef` rejects invalid core kinds instead.
2. **Custom volume populators**: `dataSourceRef` supports custom data-source CRDs via `AnyVolumeDataSource` (stable and enabled by default since Kubernetes 1.33) ([Feature Gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/#feature-gates-for-graduated-or-deprecated-features)). <!-- exam-version-literal: historical 1.33 -->
3. **Cross-namespace restore (alpha)**: setting `dataSourceRef.namespace` uses the **alpha** `CrossNamespaceVolumeDataSource` feature gate (alpha since v1.26, off by default in Kubernetes {{exam-version cka}}) ([Feature Gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/#feature-gates-for-alpha-or-beta-features); [Cross namespace data sources](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-populators-and-data-sources/#cross-namespace-data-sources)). <!-- exam-version-literal: historical 1.26 --> Enabling it requires turning the gate on in `kube-apiserver`, `kube-controller-manager`, and `csi-provisioner`, granting `csi-provisioner` RBAC on `referencegrants.gateway.networking.k8s.io` with a Gateway API CRD serving the version it watches (`v1beta1` in `external-provisioner` `v6.4.1`, [`csi-provisioner.go`](https://github.com/kubernetes-csi/external-provisioner/blob/v6.4.1/cmd/csi-provisioner/csi-provisioner.go#L384-L389)), and creating a [`ReferenceGrant`](https://gateway-api.sigs.k8s.io/reference/api-types/referencegrant/) in the **source** namespace.

**Silent empty-volume trap:** If `dataSourceRef.namespace` is set while `CrossNamespaceVolumeDataSource` is disabled on `kube-apiserver`, [`DropDisabledFields`](https://github.com/kubernetes/kubernetes/blob/release-1.37/pkg/api/persistentvolumeclaim/util.go#L41-L46) silently drops the entire `spec.dataSourceRef` field—so the PVC can bind as an **empty** volume with no error! (If only `csi-provisioner` has the gate off, the provisioner rejects provisioning with an event ([`external-provisioner`](https://github.com/kubernetes-csi/external-provisioner/blob/v6.4.1/pkg/controller/controller.go#L2109-L2112)).) Always confirm the stored data source on a newly created restore PVC:

```yaml
# Source-namespace ReferenceGrant + cross-namespace restore PVC (alpha feature gate required)
apiVersion: gateway.networking.k8s.io/v1beta1
kind: ReferenceGrant
metadata:
  name: allow-dr-restore
  namespace: production
spec:
  from:
    - group: ""
      kind: PersistentVolumeClaim
      namespace: dr-test
  to:
    - group: snapshot.storage.k8s.io
      kind: VolumeSnapshot
      name: data-snapshot         # Omit name only if granting every snapshot in production
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: dr-restore
  namespace: dr-test
spec:
  accessModes: [ReadWriteOnce]
  storageClassName: csi-hostpath-sc
  resources:
    requests:
      storage: 10Gi
  dataSourceRef:
    apiGroup: snapshot.storage.k8s.io
    kind: VolumeSnapshot
    name: data-snapshot
    namespace: production
```

```bash
# Confirm the API server kept dataSourceRef rather than dropping it
kubectl get pvc <PVC_NAME> -n <NAMESPACE> -o jsonpath='{.spec.dataSourceRef}{"\n"}'
```

---

## Volume Cloning and Consistent Backups

CSI Volume Cloning creates a new PVC directly as a duplicate of an existing PVC by setting `spec.dataSource.kind: PersistentVolumeClaim` ([CSI Volume Cloning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-pvc-datasource/#introduction)). There is no intermediate snapshot object: the clone copies the source PVC's state at that moment.

```text
┌──────────────────────────────────────────────────────────────────────┐
│               Snapshot Restore vs Direct Clone                        │
│                                                                       │
│   SNAPSHOT RESTORE                  DIRECT CLONE                      │
│   ────────────────                  ────────────                      │
│   PVC → VolumeSnapshot → New PVC    PVC → New PVC                     │
│                                                                       │
│   Two-step process                  One-step process                  │
│   Reusable point-in-time copy       Immediate copy of current state   │
│   Supports Delete/Retain policy     No snapshot inventory object      │
│   Recoverable after source change   Copies current (even bad) data    │
│                                                                       │
└──────────────────────────────────────────────────────────────────────┘
```

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: cloned-data
  namespace: production
spec:
  accessModes:
    - ReadWriteOnce
  storageClassName: csi-hostpath-sc         # Same or another StorageClass on the same CSI driver
  resources:
    requests:
      storage: 10Gi                         # Must be >= actual allocated source PV capacity
  dataSource:
    kind: PersistentVolumeClaim             # Core API group: omit apiGroup or set apiGroup: ""
    name: source-pvc
```

### CSI Cloning Requirements

All cloning rules come from [CSI Volume Cloning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-pvc-datasource/#introduction) and [`getPVCSource` in external-provisioner `v6.4.1`](https://github.com/kubernetes-csi/external-provisioner/blob/v6.4.1/pkg/controller/controller.go#L1198-L1285):

- **Dynamic CSI driver with clone support**: works only for CSI drivers that implement volume cloning under dynamic provisioning.
- **`Bound`, non-terminating source**: the provisioner requires the source PVC to be `Bound` and not deleting. Whether live cloning of a mounted PVC is allowed or consistent depends on the CSI driver and workload—stop or quiesce writers when your driver or app needs a quiet source.
- **Same namespace by default**: cross-namespace cloning requires the same alpha `CrossNamespaceVolumeDataSource` + `ReferenceGrant` path as snapshots.
- **Same CSI driver**: the destination can use the same or a different `StorageClass`, provided both map to the same CSI driver.
- **Matching `volumeMode`**: source and clone must have the exact same `volumeMode` (`Filesystem` or `Block`). Because omitted `volumeMode` defaults to `Filesystem` ([Volume Mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#volume-mode)), cloning a `Block` PVC without setting `volumeMode: Block` fails provisioning.
- **Capacity**: request at least the actual allocated source PV capacity (not just the source PVC request) ([Provisioning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-pvc-datasource/#provisioning)).
- **Independent after binding**: once bound, editing or deleting the source PVC does not affect the clone, and vice versa ([Usage](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-pvc-datasource/#usage)).

### Application Consistency and Backup Strategy

Kubernetes snapshots do not pause applications or flush database buffers. An atomic storage-backend snapshot is at best **crash-consistent** (similar to sudden power loss, where a journaled database attempts recovery while unflushed state can still be lost), and non-atomic filesystem copies are not even crash-consistent during active writes.

For production databases, build a strategy around your recovery point objective (RPO) and recovery time objective (RTO):

- **Database-aware capture**: use logical or hot physical backups (for example MySQL [`mysqldump --single-transaction`](https://dev.mysql.com/doc/refman/8.4/en/mysqldump.html) for InnoDB, Percona XtraBackup, or snapshotting a paused read replica) or pre/post-snapshot hooks that quiesce and flush writes while the snapshot is cut.
- **Automated restore drills**: schedule a validation job that restores the latest `readyToUse: true` snapshot into a temporary PVC, boots the workload or runs integrity queries, records the result, and cleans up the temporary PVC.
- **Quota, labeling, and RBAC**: verify namespace [`ResourceQuota`](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/#quota-for-storage) storage headroom so a restore is not blocked during an outage, label scheduled snapshots (`app`, `source-pvc`, `backup-type`) for retention and alerting, and restrict RBAC on `volumesnapshots` and `volumesnapshotcontents` just like the source PVCs.

| Goal | Snapshot | Direct Clone | Application-Native Backup |
|---|---|---|---|
| Historical point-in-time recovery | Yes | No (copies current state) | Yes (supports transaction-log replay) |
| Fast same-namespace copy of healthy data | Extra snapshot object | Yes (one step) | Usually slower |
| Cross-cluster or long-term archive | Only with `Retain` + backend replication/governance | No | Standard choice |
| Transaction-consistent database backup | Needs quiesce hooks or paused replica | Needs stopped/quiesced source | Built for logical consistency |

---

## Debugging Snapshot and Clone Failures

Work layer by layer so each command isolates the failing contract: API CRDs, `VolumeSnapshot` status and events, `VolumeSnapshotContent` status, destination PVC events, and finally controller/sidecar logs.

```bash
kubectl get volumesnapshot -A
kubectl describe volumesnapshot <SNAPSHOT_NAME> -n <NAMESPACE>
kubectl get volumesnapshotcontent
kubectl events --for pvc/<PVC_NAME> -n <NAMESPACE>
kubectl logs -n <CONTROLLER_NAMESPACE> deploy/snapshot-controller --all-pods=true
```

| Symptom | Likely Layer | What to Check and Fix |
|---|---|---|
| `the server doesn't have a resource type "volumesnapshot"` | CRDs | Install the `snapshot.storage.k8s.io` CRDs. |
| `VolumeSnapshot` stays `readyToUse: false`, no `VolumeSnapshotContent` | `snapshot-controller` / class / PVC | Inspect `describe volumesnapshot` and `snapshot-controller` logs (`--all-pods=true`): verify source PVC is `Bound` on a CSI PV, a matching class exists, and there are not two defaults for the same driver. |
| `VolumeSnapshotContent` exists, `readyToUse` stays `false` | `csi-snapshotter` / CSI driver | Check `VolumeSnapshotContent` `.status.error`, `csi-snapshotter` sidecar logs, and backend storage permissions. |
| Restore PVC stays `Pending` with size error | `restoreSize` contract | Read `.status.restoreSize`, delete the `Pending` PVC, and recreate it with `storage >= restoreSize`. |
| Restore PVC stays `Pending` on `WaitForFirstConsumer` | Binding mode / scheduling | Create a consuming Pod (without hard-coding `spec.nodeName`) and inspect Pod + PVC events. |
| Restore PVC binds empty or with wrong data | Dropped data source or static PV match | Inspect stored `spec.dataSource`/`spec.dataSourceRef` and confirm dynamic provisioning rather than static binding to an `Available` PV. |
| Clone PVC stays `Pending` or fails | Clone rules | Confirm same namespace, `Bound` source PVC, matching `volumeMode`, `storage >=` source PV capacity, same CSI driver, and driver clone support. |

---

## Quiz

<details>
<summary>Question 1: Your production PostgreSQL PVC was just corrupted by a bad migration, and you have a ready VolumeSnapshot taken an hour earlier. Should you clone the PVC or restore from the snapshot?</summary>

Restore from the snapshot. A direct clone copies the source PVC's current (already corrupted) state. Creating a new PVC with `spec.dataSource.kind: VolumeSnapshot` on a dynamic CSI StorageClass lets you mount the pre-migration data in an isolated Pod, verify it, and then switch the application over.

</details>

<details>
<summary>Question 2: A VolumeSnapshot was accepted by the API server, yet stays at <code>readyToUse: false</code> with no bound VolumeSnapshotContent. <code>kubectl get volumesnapshotclass</code> returns no resources, even though AWS EBS PVCs work normally. What does this tell you?</summary>

Because the `VolumeSnapshot` object was created, the snapshot CRDs are installed. Normal PVC provisioning through `ebs.csi.aws.com` does not mean a `VolumeSnapshotClass` exists or that `snapshot-controller` and `csi-snapshotter` are running. Verify both controllers are healthy and create a `VolumeSnapshotClass` with `driver: ebs.csi.aws.com`.

</details>

<details>
<summary>Question 3: You see a <code>VolumeSnapshotContent</code> object bound to your <code>VolumeSnapshot</code>, so you immediately start a destructive schema migration on the source PVC. Why is that unsafe?</summary>

In dynamic provisioning, the common `snapshot-controller` creates `VolumeSnapshotContent` **before** the `csi-snapshotter` sidecar finishes calling `CreateSnapshot` on the CSI driver. Existence of the content object does not prove the backend snapshot succeeded—always wait for `VolumeSnapshot.status.readyToUse: true`.

</details>

<details>
<summary>Question 4: A snapshot of a <code>100Gi</code> PVC holds only <code>5Gi</code> of files, and <code>.status.restoreSize</code> is <code>100Gi</code>. A restore PVC requesting <code>10Gi</code> stays <code>Pending</code>. How do you fix it?</summary>

Delete the `Pending` PVC and recreate it requesting at least `100Gi`. Provisioning checks `.status.restoreSize` rather than used filesystem bytes, and Kubernetes {{exam-version cka}} rejects patching `spec.resources.requests.storage` while a PVC is `Pending` (only `Bound` PVCs can be resized). You do not need to retake the snapshot.

</details>

<details>
<summary>Question 5: On a default Kubernetes {{exam-version cka}} cluster, a teammate submits a restore PVC with <code>spec.dataSourceRef.namespace: production</code> from namespace <code>staging</code>. The PVC immediately reaches <code>Bound</code>, yet the restored volume is completely empty. What happened?</summary>

`CrossNamespaceVolumeDataSource` is an alpha feature gate and is disabled by default. When it is off on `kube-apiserver`, `DropDisabledFields` silently strips the entire `spec.dataSourceRef` field, so Kubernetes provisions an ordinary empty PVC instead of failing. Cross-namespace restore requires enabling the gate on `kube-apiserver`, `kube-controller-manager`, and `csi-provisioner`, installing the Gateway API `ReferenceGrant` CRD, granting `csi-provisioner` RBAC on `ReferenceGrant`, and creating a `ReferenceGrant` in `production`.

</details>

<details>
<summary>Question 6: You want monthly database snapshots to survive namespace deletion while short-lived test snapshots clean up automatically. You also realize an existing monthly snapshot was taken with a <code>Delete</code> class. How do you protect both future and existing snapshots?</summary>

Create two `VolumeSnapshotClass` objects for the same CSI driver (making at most one default): one with `deletionPolicy: Retain` for monthly recovery points and one with `deletionPolicy: Delete` for test snapshots. Because changing a class does not modify already-created snapshots, also inspect and patch `spec.deletionPolicy: Retain` directly on the existing snapshot's bound `VolumeSnapshotContent` before deleting the `VolumeSnapshot` or its namespace.

</details>

---

## Hands-On Exercise

In this exercise you will spin up a disposable Kubernetes {{exam-version cka}} cluster on [`kind`](https://kind.sigs.k8s.io/) with [`external-snapshotter`](https://github.com/kubernetes-csi/external-snapshotter/releases/tag/v8.7.1) (`v8.7.1`) and [`csi-driver-host-path`](https://github.com/kubernetes-csi/csi-driver-host-path/releases/tag/v1.19.0) (`v1.19.0`), then practice snapshots, restores, direct cloning, restore failure diagnosis, and `Delete` vs `Retain` policies using ordinary `kubectl` commands.

### Setup

You need Docker running, `kind`, `kubectl`, and internet access; expect about two minutes on first run while images pull. In another terminal, run the export line first.

```bash
kind get clusters            # kubedojo-cka44 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-cka44.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-cka44 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

Now install the snapshot CRDs, `snapshot-controller`, the `hostpath.csi.k8s.io` CSI driver with `csi-hostpath-sc`, and switch your context to a `snapshot-lab` namespace:

```bash
SNAP=https://raw.githubusercontent.com/kubernetes-csi/external-snapshotter/v8.7.1
HP=https://raw.githubusercontent.com/kubernetes-csi/csi-driver-host-path/v1.19.0
kubectl apply \
  -f "$SNAP/client/config/crd/snapshot.storage.k8s.io_volumesnapshotclasses.yaml" \
  -f "$SNAP/client/config/crd/snapshot.storage.k8s.io_volumesnapshotcontents.yaml" \
  -f "$SNAP/client/config/crd/snapshot.storage.k8s.io_volumesnapshots.yaml" \
  -f "$SNAP/deploy/kubernetes/snapshot-controller/rbac-snapshot-controller.yaml" \
  -f "$SNAP/deploy/kubernetes/snapshot-controller/setup-snapshot-controller.yaml" \
  -f "$SNAP/deploy/kubernetes/csi-snapshotter/rbac-csi-snapshotter.yaml" \
  -f https://raw.githubusercontent.com/kubernetes-csi/external-attacher/v4.13.0/deploy/kubernetes/rbac.yaml \
  -f https://raw.githubusercontent.com/kubernetes-csi/external-provisioner/v6.4.0/deploy/kubernetes/rbac.yaml \
  -f https://raw.githubusercontent.com/kubernetes-csi/external-resizer/v2.3.0/deploy/kubernetes/rbac.yaml \
  -f "$HP/deploy/kubernetes-1.35/hostpath/csi-hostpath-driverinfo.yaml" \
  -f "$HP/deploy/kubernetes-1.35/hostpath/csi-hostpath-plugin.yaml" \
  -f "$HP/examples/csi-storageclass.yaml"
kubectl rollout status deployment/snapshot-controller -n kube-system --timeout=180s
kubectl rollout status statefulset/csi-hostpathplugin -n default --timeout=180s
kubectl create namespace snapshot-lab && kubectl config set-context --current --namespace=snapshot-lab
```

---

### Task 1: Create a Default VolumeSnapshotClass

**Goal:** Verify the three snapshot CRDs and the `hostpath.csi.k8s.io` CSI driver are installed, then create a default `VolumeSnapshotClass` named `csi-hostpath-snapclass` using `driver: hostpath.csi.k8s.io` and `deletionPolicy: Delete`.

<details>
<summary>Hint</summary>

Check `kubectl get crd | grep snapshot` and `kubectl get csidriver`, then annotate the `VolumeSnapshotClass` with `snapshot.storage.kubernetes.io/is-default-class: "true"`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl get crd | grep snapshot
kubectl get csidriver hostpath.csi.k8s.io
kubectl apply -f - <<'EOF'
apiVersion: snapshot.storage.k8s.io/v1
kind: VolumeSnapshotClass
metadata:
  name: csi-hostpath-snapclass
  annotations:
    snapshot.storage.kubernetes.io/is-default-class: "true"
driver: hostpath.csi.k8s.io
deletionPolicy: Delete
EOF
```

</details>

**Check:**

```bash
kubectl get volumesnapshotclass csi-hostpath-snapclass \
  -o custom-columns='NAME:.metadata.name,DRIVER:.driver,POLICY:.deletionPolicy,DEFAULT:.metadata.annotations.snapshot\.storage\.kubernetes\.io/is-default-class'
```

Shows `csi-hostpath-snapclass` with `DRIVER` set to `hostpath.csi.k8s.io`, `POLICY` set to `Delete`, and `DEFAULT` set to `true`. A wrong result returns `NotFound`, shows a different driver or policy, or shows anything other than `true` under `DEFAULT` (`false`, `True`, or `<none>` does not set a default class).

---

### Task 2: Write Data to a PVC and Take a VolumeSnapshot

**Goal:** Create a `1Gi` `ReadWriteOnce` PVC named `source-data` (`storageClassName: csi-hostpath-sc`) and a Pod named `data-writer` (`busybox:1.38.0`) mounting it at `/data`. Write `original-v1` to `/data/record.txt`, then create a `VolumeSnapshot` named `source-snapshot` referencing `source-data` while omitting `volumeSnapshotClassName` so Kubernetes picks your default class automatically. Wait until `status.readyToUse` is `true`.

<details>
<summary>Hint</summary>

Run `sleep 3600` in `data-writer` (so a restart will not rewrite `/data/record.txt`), seed the file with `kubectl exec`, and wait on `volumesnapshot/source-snapshot` using `--for=jsonpath='{.status.readyToUse}'=true`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: source-data
spec:
  accessModes: [ReadWriteOnce]
  storageClassName: csi-hostpath-sc
  resources: {requests: {storage: 1Gi}}
---
apiVersion: v1
kind: Pod
metadata:
  name: data-writer
spec:
  containers:
    - name: writer
      image: busybox:1.38.0
      command: ["sleep", "3600"]
      volumeMounts: [{name: data, mountPath: /data}]
  volumes:
    - {name: data, persistentVolumeClaim: {claimName: source-data}}
EOF
kubectl wait --for=condition=Ready pod/data-writer --timeout=120s
kubectl exec data-writer -- sh -c 'echo original-v1 > /data/record.txt'
```

```bash
kubectl apply -f - <<'EOF'
apiVersion: snapshot.storage.k8s.io/v1
kind: VolumeSnapshot
metadata:
  name: source-snapshot
spec:
  source:
    persistentVolumeClaimName: source-data
EOF
kubectl wait --for=jsonpath='{.status.readyToUse}'=true volumesnapshot/source-snapshot --timeout=120s
```

</details>

**Check:**

```bash
kubectl get volumesnapshot source-snapshot
kubectl exec data-writer -- cat /data/record.txt
```

Shows `source-snapshot` with `READYTOUSE` `true`, `SOURCEPVC` `source-data`, `RESTORESIZE` `1Gi`, `SNAPSHOTCLASS` `csi-hostpath-snapclass`, a `snapcontent-...` name, and prints `original-v1`. A wrong result shows `READYTOUSE` `false` or blank, an empty class or content column, or file contents other than `original-v1`.

---

### Task 3: Corrupt the Source and Restore Clean Data

**Goal:** Overwrite `/data/record.txt` in `data-writer` with `corrupted-v2`. Read `.status.restoreSize` from `source-snapshot`, create a restore PVC named `restored-data` (`storageClassName: csi-hostpath-sc`) using that size and `dataSource` pointing to `source-snapshot`, mount it at `/data` in a Pod named `data-reader` (`busybox:1.38.0`), and verify `data-reader` still sees `original-v1`.

<details>
<summary>Hint</summary>

Read the size with `RESTORE_SIZE=$(kubectl get volumesnapshot source-snapshot -o jsonpath='{.status.restoreSize}')` and set `spec.dataSource` to `kind: VolumeSnapshot` with `apiGroup: snapshot.storage.k8s.io`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl exec data-writer -- sh -c 'echo corrupted-v2 > /data/record.txt'
RESTORE_SIZE=$(kubectl get volumesnapshot source-snapshot -o jsonpath='{.status.restoreSize}')
kubectl apply -f - <<EOF
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: restored-data
spec:
  accessModes: [ReadWriteOnce]
  storageClassName: csi-hostpath-sc
  resources: {requests: {storage: $RESTORE_SIZE}}
  dataSource:
    name: source-snapshot
    kind: VolumeSnapshot
    apiGroup: snapshot.storage.k8s.io
---
apiVersion: v1
kind: Pod
metadata:
  name: data-reader
spec:
  containers:
    - name: reader
      image: busybox:1.38.0
      command: ["sleep", "3600"]
      volumeMounts: [{name: data, mountPath: /data}]
  volumes:
    - {name: data, persistentVolumeClaim: {claimName: restored-data}}
EOF
kubectl wait --for=condition=Ready pod/data-reader --timeout=120s
```

</details>

**Check:**

```bash
kubectl get pvc source-data restored-data
kubectl exec data-writer -- cat /data/record.txt
kubectl exec data-reader -- cat /data/record.txt
```

Shows both `source-data` and `restored-data` as `Bound`, followed by `corrupted-v2` from `data-writer` and `original-v1` from `data-reader`. A wrong result leaves `restored-data` `Pending`, or prints `corrupted-v2` or a missing-file error from `data-reader`.

---

### Task 4: Clone a PVC Directly and Prove Independence

**Goal:** Delete `data-reader` so no Pod is reading `restored-data`, clone `restored-data` into a new `1Gi` PVC named `cloned-data` (`storageClassName: csi-hostpath-sc`), mount `cloned-data` at `/data` in a Pod named `clone-reader` (`busybox:1.38.0`), then delete `restored-data` and confirm `clone-reader` still reads `original-v1`.

<details>
<summary>Hint</summary>

`PersistentVolumeClaim` belongs to the core API group, so omit `apiGroup` under `spec.dataSource`. Wait for `pod/clone-reader` to be `Ready` before deleting `pvc/restored-data`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl delete pod data-reader --ignore-not-found --wait=true --timeout=60s
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: cloned-data
spec:
  accessModes: [ReadWriteOnce]
  storageClassName: csi-hostpath-sc
  resources: {requests: {storage: 1Gi}}
  dataSource:
    kind: PersistentVolumeClaim
    name: restored-data
---
apiVersion: v1
kind: Pod
metadata:
  name: clone-reader
spec:
  containers:
    - name: reader
      image: busybox:1.38.0
      command: ["sleep", "3600"]
      volumeMounts: [{name: data, mountPath: /data}]
  volumes:
    - {name: data, persistentVolumeClaim: {claimName: cloned-data}}
EOF
kubectl wait --for=condition=Ready pod/clone-reader --timeout=120s
kubectl delete pvc restored-data --wait=true --timeout=60s
```

</details>

**Check:**

```bash
kubectl get pvc
kubectl exec clone-reader -- cat /data/record.txt
```

Shows `cloned-data` and `source-data` as `Bound` (with `restored-data` gone) and prints `original-v1`. A wrong result still lists `restored-data`, shows `cloned-data` `Pending`, or fails to read `original-v1`.

---

### Task 5: Diagnose a Too-Small Restore PVC and Pending Immutability

**Goal:** Create a `512Mi` restore PVC named `too-small-restore` from `source-snapshot` (whose `restoreSize` is `1Gi`), inspect its `ProvisioningFailed` event, verify that `kubectl patch` cannot resize a `Pending` PVC (it is expected to fail with `spec is immutable`), and then delete `too-small-restore`.

<details>
<summary>Hint</summary>

Check the provisioning failure with `kubectl events --for pvc/too-small-restore`, attempt a merge patch on `spec.resources.requests.storage` to observe the API refusal, and then delete `too-small-restore`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: too-small-restore
spec:
  accessModes: [ReadWriteOnce]
  storageClassName: csi-hostpath-sc
  resources: {requests: {storage: 512Mi}}
  dataSource:
    name: source-snapshot
    kind: VolumeSnapshot
    apiGroup: snapshot.storage.k8s.io
EOF
```

```bash
kubectl events --for pvc/too-small-restore
kubectl patch pvc too-small-restore --type=merge -p '{"spec":{"resources":{"requests":{"storage":"1Gi"}}}}'
kubectl delete pvc too-small-restore --timeout=60s
```

</details>

**Check:**

```bash
kubectl get pvc
```

The second block above shows a `Warning` `ProvisioningFailed` event (`less than the size`), rejects `kubectl patch` with `spec is immutable`, and deletes `too-small-restore`; `kubectl get pvc` then lists only `cloned-data` and `source-data`. A wrong result still lists `too-small-restore` or lets `kubectl patch` succeed on a `Pending` claim.

---

### Challenge: Protect a Snapshot With `Retain` and Compare It Against `Delete`

**Goal:** Create a second `VolumeSnapshotClass` named `csi-hostpath-retain` (`driver: hostpath.csi.k8s.io`, `deletionPolicy: Retain`, **not** annotated as default). Take a `VolumeSnapshot` named `retained-snapshot` from `source-data` using `csi-hostpath-retain`, wait for `readyToUse=true`, then delete **both** `source-snapshot` and `retained-snapshot` and verify that only the `Retain`-policy `VolumeSnapshotContent` remains.

<details>
<summary>Hint</summary>

Omit the `is-default-class` annotation on `csi-hostpath-retain` so you do not create two default classes for `hostpath.csi.k8s.io`, and set `spec.volumeSnapshotClassName: csi-hostpath-retain` on `retained-snapshot`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: snapshot.storage.k8s.io/v1
kind: VolumeSnapshotClass
metadata:
  name: csi-hostpath-retain
driver: hostpath.csi.k8s.io
deletionPolicy: Retain
---
apiVersion: snapshot.storage.k8s.io/v1
kind: VolumeSnapshot
metadata:
  name: retained-snapshot
spec:
  volumeSnapshotClassName: csi-hostpath-retain
  source:
    persistentVolumeClaimName: source-data
EOF
kubectl wait --for=jsonpath='{.status.readyToUse}'=true volumesnapshot/retained-snapshot --timeout=120s
kubectl delete volumesnapshot source-snapshot retained-snapshot --wait=true --timeout=60s
```

</details>

**Check:**

```bash
kubectl get volumesnapshot
kubectl get volumesnapshotcontent
```

Prints `No resources found in snapshot-lab namespace.` for `VolumeSnapshot` and lists a single surviving `VolumeSnapshotContent` whose `DELETIONPOLICY` is `Retain`, `VOLUMESNAPSHOTCLASS` is `csi-hostpath-retain`, and `READYTOUSE` is `true` (give the controller a moment if the `Delete`-policy content is still finishing removal). A wrong result still lists either `VolumeSnapshot`, still shows a `Delete`-policy content, or shows no surviving `Retain` content.

---

### Cleanup

```bash
kind delete cluster --name kubedojo-cka44
rm -f "$HOME/kubedojo-cka44.yaml"
```

---

## Sources

- [Kubernetes `v1.37`: Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/)
- [Kubernetes `v1.37`: Volume Snapshot Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshot-classes/)
- [Kubernetes `v1.37`: CSI Volume Cloning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-pvc-datasource/)
- [Kubernetes `v1.37`: Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/)
- [Kubernetes `v1.37`: Volume Populators and Data Sources](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-populators-and-data-sources/)
- [Kubernetes `v1.37`: Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/)
- [Kubernetes `v1.37`: Feature Gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/)
- [Kubernetes `v1.37`: Resource Quotas](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/)
- [Kubernetes `release-1.37`: PVC update validation (`ValidatePersistentVolumeClaimUpdate`)](https://github.com/kubernetes/kubernetes/blob/release-1.37/pkg/apis/core/validation/validation.go#L2566-L2605)
- [Kubernetes `release-1.37`: PVC `DropDisabledFields` and `EnforceDataSourceBackwardsCompatibility`](https://github.com/kubernetes/kubernetes/blob/release-1.37/pkg/api/persistentvolumeclaim/util.go#L41-L89)
- [Kubernetes `v1.37.0`: PV controller static binding order (`pv_controller.go`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L332-L405)
- [Gateway API: `ReferenceGrant`](https://gateway-api.sigs.k8s.io/reference/api-types/referencegrant/)
- [CSI `external-snapshotter` `v8.7.1`](https://github.com/kubernetes-csi/external-snapshotter/releases/tag/v8.7.1) and [`v8.2.0` validating webhook removal](https://github.com/kubernetes-csi/external-snapshotter/releases/tag/v8.2.0)
- [CSI `external-provisioner` `v6.4.1` (`getPVCSource`, `getSnapshotSource`, `CrossNamespaceVolumeDataSource`)](https://github.com/kubernetes-csi/external-provisioner/blob/v6.4.1/pkg/controller/controller.go)
- [CSI `csi-driver-host-path` `v1.19.0`](https://github.com/kubernetes-csi/csi-driver-host-path/releases/tag/v1.19.0)
- [AWS EBS CSI Driver parameters](https://github.com/kubernetes-sigs/aws-ebs-csi-driver/blob/master/docs/parameters.md)
- [GCP Compute Persistent Disk CSI Driver snapshot locations example](https://github.com/kubernetes-sigs/gcp-compute-persistent-disk-csi-driver/blob/master/examples/kubernetes/snapshot/volumesnapshotclass-storage-locations.yaml)
- [Azure Disk CSI Driver parameters](https://github.com/kubernetes-sigs/azuredisk-csi-driver/blob/master/docs/driver-parameters.md)
- [MySQL 8.4 Reference Manual: `mysqldump`](https://dev.mysql.com/doc/refman/8.4/en/mysqldump.html)

## Next Module

Continue to [Module 4.5: Storage Troubleshooting](../module-4.5-troubleshooting/) to learn how to diagnose and fix common storage problems.
