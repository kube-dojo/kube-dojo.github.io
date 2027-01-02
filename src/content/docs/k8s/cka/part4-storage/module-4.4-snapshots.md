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
> **Prerequisites**: Module 4.2 (PV & PVC), Module 4.3 (StorageClasses)

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Create** VolumeSnapshots and restore PersistentVolumeClaims (PVCs) from snapshots for backup and recovery.
- **Configure** VolumeSnapshotClasses and compare how they relate to StorageClasses, Container Storage Interface (CSI) drivers, and deletion policies.
- **Implement** a snapshot-based backup and validation strategy for stateful workloads.
- **Debug** snapshot and clone failures by inspecting CSI driver support, snapshot controller behavior, restore size, volume mode, and PVC events.

---

## Why This Module Matters

Kubernetes [Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#introduction) let you capture a point-in-time copy of a volume's contents without provisioning a full new volume up front—for example, taking a backup of a database volume before applying edit or delete changes. [CSI Volume Cloning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-pvc-datasource/#introduction) creates a new PVC directly as a duplicate of an existing PVC without creating an intermediate snapshot object.

Both workflows extend the storage model you learned in Modules 4.2 and 4.3 for PersistentVolumes (PVs), PersistentVolumeClaims (PVCs), and StorageClasses: you declare desired state in Kubernetes API objects, controllers reconcile those objects, and an out-of-tree CSI driver performs the underlying storage work. Neither feature is built into every cluster automatically. Both depend on CSI driver capabilities, installed controllers, and workload consistency choices that you need to verify before an incident.

Think of a `VolumeSnapshot` as taking a photograph of a disk at one moment. A `VolumeSnapshotClass` defines the driver and deletion policy for that photograph. Restoring a PVC prints a new working volume from that photograph. A clone photocopies the current disk directly—useful when the source data is healthy and you want a quick copy in the same namespace, but useless if the source is already corrupted and you need an earlier state.

---

## Snapshot Architecture and Readiness

In Kubernetes {{exam-version cka}}, the Volume Snapshot API mirrors the PV, PVC, and StorageClass model ([Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#introduction)):

- A **VolumeSnapshotClass** is cluster-scoped and typically created by a cluster administrator. It names the CSI driver and deletion policy used to create snapshots.
- A **VolumeSnapshot** is namespaced and created by an application user or backup tool. It requests a point-in-time snapshot of a PVC (or binds to a pre-provisioned snapshot).
- A **VolumeSnapshotContent** is cluster-scoped and represents the actual snapshot on the storage system, bound one-to-one with a `VolumeSnapshot`.

```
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

Unlike PVs and PVCs, the snapshot API types (`snapshot.storage.k8s.io/v1`, stable since Kubernetes 1.20) are **CustomResourceDefinitions (CRDs)**—API extensions added to the cluster rather than built into the core Kubernetes API ([Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#introduction)). <!-- exam-version-literal: historical 1.20 --> VolumeSnapshot support is available only for out-of-tree CSI drivers, not deprecated in-tree volume plugins ([Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#volume-snapshot-and-restore-volume-from-snapshot-support)).

Four pieces work together for dynamic snapshots ([Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#introduction)):

1. **Snapshot CRDs** (`volumesnapshotclasses`, `volumesnapshotcontents`, and `volumesnapshots` under `snapshot.storage.k8s.io`). The Kubernetes distribution or cluster administrator installs these CRDs along with an optional validating webhook server that enforces stricter validation on snapshot objects.
2. **Snapshot controller** (`snapshot-controller`, a control-plane Deployment typically in `kube-system`). It watches `VolumeSnapshot` and `VolumeSnapshotContent` objects and creates or deletes `VolumeSnapshotContent` objects.
3. **`csi-snapshotter` sidecar** (a helper container deployed alongside the CSI driver). It watches `VolumeSnapshotContent` objects and issues `CreateSnapshot` and `DeleteSnapshot` calls to the CSI driver.
4. **Snapshot-capable CSI driver** (a storage plugin implementing the CSI `CreateSnapshot` and `DeleteSnapshot` operations). A cluster can dynamically provision PVCs through a CSI driver and still fail to take snapshots if the driver does not implement snapshot support or lacks the `csi-snapshotter` sidecar.

Read-only inspection syntax to check whether a cluster has these pieces before writing snapshot manifests:

```bash
# Syntax: check whether snapshot CRDs are installed
kubectl get crd | grep snapshot
# Expected names include:
# volumesnapshotclasses.snapshot.storage.k8s.io
# volumesnapshotcontents.snapshot.storage.k8s.io
# volumesnapshots.snapshot.storage.k8s.io

# Syntax: check for snapshot controller and CSI snapshotter Pods
kubectl get pods -A | grep snapshot
```

**Pause and predict:** If `kubectl get crd | grep snapshot` returns nothing, will creating a `VolumeSnapshot` fail at submission time, or will Kubernetes store the object and leave it unready?

<details>
<summary>Reveal the prediction</summary>

Without the snapshot CRDs, the API server does not recognize the `VolumeSnapshot` resource type, so submission fails and no object is stored ([Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#introduction)). If the CRDs are installed without a running snapshot controller, the API server stores the object, but nothing reconciles it so it remains unready.

</details>

Lesson advice. Keep these layers separate during CKA troubleshooting: API recognition (CRDs), common controller reconciliation (`snapshot-controller`), sidecar and driver execution (`csi-snapshotter` and CSI driver), backend permissions, and source PVC state. Checking the right layer first avoids blind manifest edits.

---

## VolumeSnapshotClass and Driver Contracts

A `VolumeSnapshotClass` defines how dynamic snapshots are created for a specific CSI driver ([Volume Snapshot Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshot-classes/#the-volumesnapshotclass-resource)). Each class has two required fields (`driver` and `deletionPolicy`) and an optional driver-specific `parameters` map. Once created, a `VolumeSnapshotClass` cannot be updated in place; to change its fields, delete and recreate it.

```yaml
# Manifest shape — preview with: kubectl apply --dry-run=client -o yaml -f <FILE>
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

### Default VolumeSnapshotClass Rules

You can mark a `VolumeSnapshotClass` as default with the annotation `snapshot.storage.kubernetes.io/is-default-class: "true"` ([Volume Snapshot Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshot-classes/#volumesnapshotclass-dependencies)). When a `VolumeSnapshot` omits `spec.volumeSnapshotClassName`, the snapshot controller inspects the source PV's CSI driver and selects the default `VolumeSnapshotClass` whose `driver` matches that PV ([`SetDefaultSnapshotClass` in external-snapshotter `v8.7.1`](https://github.com/kubernetes-csi/external-snapshotter/blob/v8.7.1/pkg/common-controller/snapshot_controller.go#L1466-L1505)).

Because defaults are matched per CSI driver, a cluster with multiple CSI drivers can have one default `VolumeSnapshotClass` for each driver. However, if two or more default `VolumeSnapshotClass` objects share the **same** CSI driver, snapshot creation without an explicit class fails because Kubernetes cannot choose between them ([Volume Snapshot Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshot-classes/#volumesnapshotclass-dependencies)).

### DeletionPolicy

The required `deletionPolicy` field controls what happens to the bound `VolumeSnapshotContent` and the underlying backend snapshot when a user deletes the `VolumeSnapshot` object ([Volume Snapshot Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshot-classes/#deletionpolicy)):

| `deletionPolicy` | Behavior When `VolumeSnapshot` Is Deleted | Typical Use |
|---|---|---|
| `Delete` | Deletes the `VolumeSnapshotContent` and triggers backend snapshot deletion through the CSI driver | Short-lived test snapshots or automated rolling backups managed by Kubernetes |
| `Retain` | Keeps both the `VolumeSnapshotContent` and the underlying backend snapshot for manual recovery or external lifecycle management | Long-term or compliance recovery points that should survive namespace or snapshot-request deletion |

### Provider Examples Are Shape References, Not Portable YAML

The `driver` field must match the CSI driver that backs the source PV, and `parameters` are opaque to Kubernetes and interpreted by that driver ([Volume Snapshot Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshot-classes/#parameters)). Copying parameters from one provider to another can pass YAML validation and still fail during snapshot creation.

- **AWS EBS CSI** ([aws-ebs-csi-driver snapshot class example](https://github.com/kubernetes-sigs/aws-ebs-csi-driver/blob/master/examples/kubernetes/snapshot/manifests/classes/snapshotclass.yaml)): uses `driver: ebs.csi.aws.com` and optional AWS-specific parameters such as snapshot tags ([AWS EBS CSI parameters](https://github.com/kubernetes-sigs/aws-ebs-csi-driver/blob/master/docs/parameters.md)).
- **Google Compute Engine PD CSI** ([gcp-compute-persistent-disk-csi-driver storage-locations example](https://github.com/kubernetes-sigs/gcp-compute-persistent-disk-csi-driver/blob/master/examples/kubernetes/snapshot/volumesnapshotclass-storage-locations.yaml)): uses `driver: pd.csi.storage.gke.io` and optional parameters such as `storage-locations: us-east2`.
- **Azure Disk CSI** ([azuredisk-csi-driver parameters](https://github.com/kubernetes-sigs/azuredisk-csi-driver/blob/master/docs/driver-parameters.md)): uses `driver: disk.csi.azure.com` and supports `incremental: "true"` (default `"true"` on Azure Public Cloud) or `"false"`.

```yaml
# Provider shape example (GCP Persistent Disk CSI) — do not apply on a cluster without pd.csi.storage.gke.io
apiVersion: snapshot.storage.k8s.io/v1
kind: VolumeSnapshotClass
metadata:
  name: gcp-snapclass
driver: pd.csi.storage.gke.io
deletionPolicy: Delete
parameters:
  storage-locations: us-east2
```

Lesson advice. In an exam or unfamiliar cluster, inspect existing StorageClasses (`kubectl get storageclass`) and CSIDriver objects (`kubectl get csidriver`) to read the exact installed driver name instead of guessing from memory.

---

## Creating and Reading VolumeSnapshots

Kubernetes supports two snapshot provisioning modes ([Volume Snapshots lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#provisioning-volume-snapshot)):

1. **Dynamic provisioning**: A user creates a `VolumeSnapshot` referencing `spec.source.persistentVolumeClaimName` in the same namespace. The snapshot controller creates a matching `VolumeSnapshotContent` whose `spec.source.volumeHandle` points to the PV's CSI volume handle.
2. **Pre-provisioned (static) provisioning**: A cluster administrator creates a `VolumeSnapshotContent` pointing to an existing backend snapshot via `spec.source.snapshotHandle` and names the target `VolumeSnapshot` (`name` and `namespace`) in `spec.volumeSnapshotRef`. A user then creates a `VolumeSnapshot` referencing `spec.source.volumeSnapshotContentName` ([Volume Snapshot Contents](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#volume-snapshot-contents)).

```yaml
# Dynamic VolumeSnapshot manifest shape
apiVersion: snapshot.storage.k8s.io/v1
kind: VolumeSnapshot
metadata:
  name: data-snapshot
  namespace: production
spec:
  volumeSnapshotClassName: csi-snapclass   # Optional if a single default class exists for the PV's CSI driver
  source:
    persistentVolumeClaimName: data-pvc    # Existing Bound PVC in the same namespace
```

```yaml
# Pre-provisioned VolumeSnapshot manifest shape (binds to admin-created VolumeSnapshotContent)
apiVersion: snapshot.storage.k8s.io/v1
kind: VolumeSnapshot
metadata:
  name: imported-snapshot
  namespace: production
spec:
  source:
    volumeSnapshotContentName: existing-snapcontent
```

### Exact Dynamic Snapshot Creation Order

Understanding which controller acts first is critical when debugging a stuck snapshot ([Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#introduction); [common controller `createSnapshotContent`](https://github.com/kubernetes-csi/external-snapshotter/blob/v8.7.1/pkg/common-controller/snapshot_controller.go#L724-L796); [sidecar `createSnapshotWrapper`](https://github.com/kubernetes-csi/external-snapshotter/blob/v8.7.1/pkg/sidecar-controller/snapshot_controller.go#L334-L343)):

```
┌──────────────────────────────────────────────────────────────────────┐
│                Dynamic Snapshot Creation Order                        │
│                                                                       │
│   1. User creates VolumeSnapshot (namespaced)                        │
│          │                                                           │
│          ▼                                                           │
│   2. Snapshot controller (control plane)                             │
│      - Validates PVC is Bound and backed by a CSI PV                 │
│      - Adds PVC-as-snapshot-source protection finalizer to PVC       │
│      - Resolves explicit or default VolumeSnapshotClass              │
│      - Creates VolumeSnapshotContent FIRST (cluster-scoped)          │
│          │                                                           │
│          ▼                                                           │
│   3. csi-snapshotter sidecar (with CSI driver)                       │
│      - Watches new VolumeSnapshotContent                             │
│      - Calls CSI CreateSnapshot on the storage driver                │
│      - Updates VolumeSnapshotContent.status (handle, restoreSize,    │
│        creationTime, readyToUse)                                     │
│          │                                                           │
│          ▼                                                           │
│   4. Snapshot controller syncs status back to VolumeSnapshot         │
│      - Sets boundVolumeSnapshotContentName, restoreSize,             │
│        creationTime, and readyToUse=true                             │
│      - Removes PVC-as-snapshot-source protection finalizer           │
│                                                                       │
└──────────────────────────────────────────────────────────────────────┘
```

Because the common snapshot controller creates `VolumeSnapshotContent` **before** the `csi-snapshotter` sidecar calls `CreateSnapshot`, seeing a `VolumeSnapshotContent` object does **not** prove the storage backend has created the snapshot yet. Check `.status.snapshotHandle` on the `VolumeSnapshotContent` and `.status.readyToUse` plus `.status.error` on both objects.

### PVC as Snapshot Source Protection

While a dynamic snapshot is being taken from a PVC, Kubernetes treats that PVC as in use and places a **finalizer** (a deletion-blocking marker in `metadata.finalizers`) on it ([PVC as Snapshot Source Protection](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#persistent-volume-claim-as-snapshot-source-protection)). If someone deletes the source PVC while snapshot creation is still in progress, the PVC stays in `Terminating` and is not removed until the snapshot becomes `readyToUse` or is aborted.

### Reading Status and `restoreSize`

Read-only syntax to inspect snapshots and their bound contents:

```bash
# Syntax: list snapshots in a namespace
kubectl get volumesnapshot -n <NAMESPACE>

# Syntax: inspect status, events, and any controller error
kubectl describe volumesnapshot <SNAPSHOT_NAME> -n <NAMESPACE>

# Syntax: list cluster-scoped VolumeSnapshotContent objects
kubectl get volumesnapshotcontent
```

Key fields under `VolumeSnapshot.status` ([`VolumeSnapshotStatus` in external-snapshotter `v8.7.1`](https://github.com/kubernetes-csi/external-snapshotter/blob/v8.7.1/client/apis/volumesnapshot/v1/types.go#L156-L197)):

- `boundVolumeSnapshotContentName`: The cluster-scoped `VolumeSnapshotContent` bound to this `VolumeSnapshot`.
- `readyToUse`: `true` when the snapshot is usable as a restore source; `false` or absent while creation is in progress or failed.
- `restoreSize`: The minimum volume capacity required to create a new PVC from this snapshot (populated from the CSI driver's `size_bytes`). If specified, a restore PVC requesting less than `restoreSize` fails provisioning.
- `error`: The last observed error during snapshot creation, cleared once creation succeeds.

**Pause and predict:** You snapshot a `50Gi` PVC that holds only `2Gi` of written files, and `.status.restoreSize` reports `50Gi`. Can a restore PVC request `2Gi`, or does it need at least `50Gi`?

<details>
<summary>Reveal the prediction</summary>

It needs at least `50Gi`. The restore contract compares `spec.resources.requests.storage` against `.status.restoreSize`—the volume capacity reported by the CSI driver—not the bytes currently written inside the filesystem ([`getSnapshotSource` in external-provisioner `v6.4.1`](https://github.com/kubernetes-csi/external-provisioner/blob/v6.4.1/pkg/controller/controller.go#L1346-L1359)).

</details>

### Volume Mode Protection and Snapshot Topology

Two additional snapshot controls appear in Kubernetes {{exam-version cka}} documentation:

- **Volume mode conversion protection**: A `VolumeSnapshotContent` records `spec.sourceVolumeMode` (`Filesystem` or `Block`). When volume-mode conversion prevention is enabled on the controller and provisioner, restoring a snapshot into a PVC with a different `volumeMode` is blocked unless an administrator adds the annotation `snapshot.storage.kubernetes.io/allow-volume-mode-change: "true"` to the `VolumeSnapshotContent` ([Converting the volume mode of a Snapshot](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#convert-volume-mode)).
- **Volume Snapshot Topology**: In multi-zone clusters where storage is zone-local, an alpha CSI sidecar feature (`VolumeSnapshotTopology` on `csi-snapshotter` and `external-provisioner`) lets a `VolumeSnapshotClass` specify `allowedTopologies` and records accessible topology on `VolumeSnapshotContent.spec.nodeAffinity` so restored volumes are placed where the snapshot is reachable ([Volume Snapshot Topology](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#volume-snapshot-topology)).

---

## Restoring PVCs from Snapshots

Restoring a snapshot creates a **new** PVC whose `spec.dataSource` (or `spec.dataSourceRef`) points to the `VolumeSnapshot` ([Create a PVC from a Volume Snapshot](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#create-persistent-volume-claim-from-volume-snapshot)). Kubernetes does not roll an existing PVC backward in place. Lesson advice. Creating a separate restore PVC lets you mount and validate the recovered data in an isolated Pod before switching production workloads.

```yaml
# Same-namespace restore PVC manifest shape
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: restored-data
  namespace: production
spec:
  accessModes:
    - ReadWriteOnce
  storageClassName: csi-hostpath-sc         # Must use a StorageClass backed by the snapshot's CSI driver
  resources:
    requests:
      storage: 10Gi                         # Must be >= VolumeSnapshot .status.restoreSize (when reported)
  dataSource:
    name: data-snapshot
    kind: VolumeSnapshot
    apiGroup: snapshot.storage.k8s.io
```

### Restore Contract and Pending-PVC Immutability

The CSI provisioner checks several conditions before provisioning a volume from a snapshot ([`getSnapshotSource` in external-provisioner `v6.4.1`](https://github.com/kubernetes-csi/external-provisioner/blob/v6.4.1/pkg/controller/controller.go#L1289-L1365)):

1. The referenced `VolumeSnapshot` exists, is bound to a `VolumeSnapshotContent`, and reports `status.readyToUse: true` with a valid `snapshotHandle`.
2. The destination `StorageClass` provisioner matches `VolumeSnapshotContent.spec.driver`.
3. If `VolumeSnapshot.status.restoreSize` is set, the PVC's `spec.resources.requests.storage` is greater than or equal to `restoreSize`. Requesting larger than `restoreSize` requires the CSI driver to support expanding the volume during restore.
4. If the destination `StorageClass` uses `volumeBindingMode: WaitForFirstConsumer`, the restore PVC remains `Pending` until a Pod mounts it and the scheduler picks a node ([Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)).

**Important rule for fixing a too-small restore PVC:** If a restore PVC stays `Pending` because its storage request is smaller than `restoreSize`, you **cannot** resize it by patching `spec.resources.requests.storage`. Kubernetes {{exam-version cka}} exempts storage requests from PVC spec immutability **only for `Bound` claims** ([`ValidatePersistentVolumeClaimUpdate` in Kubernetes `release-1.37`](https://github.com/kubernetes/kubernetes/blob/release-1.37/pkg/apis/core/validation/validation.go#L2595-L2598)). Delete the `Pending` PVC and create a new one with at least `restoreSize`. You will prove this exact API refusal live in Task 3 of the Hands-On Exercise.

### `dataSource` vs `dataSourceRef` and Cross-Namespace Restore

For same-namespace `VolumeSnapshot` and `PersistentVolumeClaim` sources, `spec.dataSource` and `spec.dataSourceRef` behave almost identically and the API server mirrors one to the other ([Volume Populators and Data Sources](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-populators-and-data-sources/#data-source-references)). Three differences matter in Kubernetes {{exam-version cka}}:

1. `dataSource` accepts only `VolumeSnapshot` and `PersistentVolumeClaim` objects in the same namespace and silently ignores invalid core objects; `dataSourceRef` rejects invalid values with a validation error.
2. `dataSourceRef` supports custom volume populators (controllers that pre-fill a new PVC from a custom data source object) via `AnyVolumeDataSource` (stable and enabled by default since Kubernetes 1.33) ([Feature Gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/#feature-gates-for-graduated-or-deprecated-features)). <!-- exam-version-literal: historical 1.33 -->
3. Cross-namespace restore uses `dataSourceRef.namespace` and requires the **alpha** `CrossNamespaceVolumeDataSource` feature gate (alpha since v1.26, default `false` in Kubernetes {{exam-version cka}}) ([Feature Gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/#feature-gates-for-alpha-or-beta-features); [Cross namespace data sources](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-populators-and-data-sources/#cross-namespace-data-sources)). <!-- exam-version-literal: historical 1.26 -->

To enable cross-namespace restore, an administrator needs **all** of the following ([Cross namespace data sources](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-populators-and-data-sources/#cross-namespace-data-sources)):

- `CrossNamespaceVolumeDataSource=true` enabled on `kube-apiserver`, `kube-controller-manager`, **and** the `csi-provisioner` sidecar (`AnyVolumeDataSource` is already stable and enabled in Kubernetes {{exam-version cka}}).
- RBAC permissions (`get`, `list`, `watch`) on `referencegrants.gateway.networking.k8s.io` granted to the `csi-provisioner` ServiceAccount so the provisioner can read `ReferenceGrant` objects.
- The Gateway API [`ReferenceGrant`](https://gateway-api.sigs.k8s.io/reference/api-types/referencegrant/) CRD installed in the cluster.
- A `ReferenceGrant` in the **source** namespace permitting PVCs from the destination namespace to reference that `VolumeSnapshot` (setting `to[].name` scopes permission to one named snapshot; omitting `to[].name` permits all `VolumeSnapshot` objects in that source namespace).

**Critical failure trap (silent empty volume):** When `dataSourceRef.namespace` is set and `CrossNamespaceVolumeDataSource` is **disabled** on `kube-apiserver`, the API server's [`DropDisabledFields`](https://github.com/kubernetes/kubernetes/blob/release-1.37/pkg/api/persistentvolumeclaim/util.go#L41-L46) silently drops the entire `spec.dataSourceRef` field when you create the PVC. The PVC can then bind as a brand-new **empty** volume instead of failing! Conversely, if the API server gate is enabled while `csi-provisioner`'s gate is disabled, the provisioner rejects the PVC with an error event ([`external-provisioner` `dataSource`](https://github.com/kubernetes-csi/external-provisioner/blob/v6.4.1/pkg/controller/controller.go#L2109-L2112)). Always inspect the stored PVC's `spec.dataSourceRef` after creating a cross-namespace restore claim to confirm the reference was preserved:

```yaml
# Example 1: ReferenceGrant in source namespace "production" (requires Gateway API ReferenceGrant CRD)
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
      name: data-snapshot         # Omit name only if you intentionally grant all snapshots in production
---
# Example 2: Destination PVC in "dr-test" (requires CrossNamespaceVolumeDataSource on API server, controller-manager, and csi-provisioner)
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: dr-restore
  namespace: dr-test
spec:
  accessModes:
    - ReadWriteOnce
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
# Syntax: verify the API server kept dataSourceRef instead of stripping it
kubectl get pvc <PVC_NAME> -n <NAMESPACE> -o jsonpath='{.spec.dataSourceRef}{"\n"}'
```

---

## Volume Cloning and Application-Consistent Backups

CSI Volume Cloning creates a new PVC directly as a duplicate of an existing PVC by setting `spec.dataSource.kind: PersistentVolumeClaim` ([CSI Volume Cloning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-pvc-datasource/#introduction)). Unlike a snapshot, cloning produces no intermediate `VolumeSnapshot` object and captures the source PVC's state at clone time rather than a historical recovery point.

```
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
# Same-namespace PVC clone manifest shape
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: cloned-data
  namespace: production
spec:
  accessModes:
    - ReadWriteOnce
  storageClassName: csi-hostpath-sc         # Same or another StorageClass backed by the same CSI driver
  resources:
    requests:
      storage: 10Gi                         # Must be >= source PVC requested storage
  dataSource:
    kind: PersistentVolumeClaim             # Core API resource: omit apiGroup or set apiGroup: ""
    name: source-pvc
```

### CSI Volume Cloning Rules

Every condition below comes directly from [CSI Volume Cloning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-pvc-datasource/#introduction) and [`getPVCSource` in external-provisioner `v6.4.1`](https://github.com/kubernetes-csi/external-provisioner/blob/v6.4.1/pkg/controller/controller.go#L1198-L1285):

1. **CSI dynamic provisioner with clone support**: Cloning is available only for CSI drivers using dynamic provisioning that implement volume cloning.
2. **Bound, available source**: The source PVC must be in `Bound` phase, not being deleted, and **available (not in use)** during cloning.
3. **Same namespace (by default)**: Source and destination PVCs must be in the same namespace unless the alpha `CrossNamespaceVolumeDataSource` path (`dataSourceRef` + `ReferenceGrant`) is enabled.
4. **StorageClass compatibility**: The destination can use the same or a different `StorageClass` (or omit `storageClassName` to use the cluster default), provided the destination StorageClass's provisioner is the **same CSI driver** that backs the source PV.
5. **Matching `volumeMode`**: Source and destination PVCs must share the exact same `volumeMode` (`Filesystem` or `Block`). Because Kubernetes defaults an omitted `volumeMode` to `Filesystem` ([Persistent Volumes: Volume Mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#volume-mode)), cloning a `Block` PVC without setting `volumeMode: Block` on the destination fails provisioning.
6. **Capacity**: The destination `spec.resources.requests.storage` must be equal to or larger than the source PVC's requested storage.
7. **Post-clone independence**: Once bound, the cloned PVC is a completely independent volume. Modifying or deleting the source PVC does not affect the clone, and modifying or deleting the clone does not affect the source ([CSI Volume Cloning: Usage](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-pvc-datasource/#usage)).

### Application-Consistent Backups and Validation Strategy

Kubernetes snapshots capture storage-level state without pausing your application or flushing database buffers. A snapshot taken while a database is accepting writes is typically **crash-consistent** (comparable to sudden power loss): the filesystem or database engine may recover by replaying its journal, or it may lose uncommitted/unflushed state.

Lesson advice. Match the capture method to your workload's recovery point objective (RPO, maximum acceptable data loss) and recovery time objective (RTO, maximum acceptable downtime):

- **Logical or database-aware tools**: For MySQL, prefer logical backups such as [`mysqldump --single-transaction`](https://dev.mysql.com/doc/refman/8.4/en/mysqldump.html) (consistent snapshot for InnoDB tables without locking out readers), physical hot-backup tools such as Percona XtraBackup, or snapshotting a paused read replica rather than holding a manual global `FLUSH TABLES WITH READ LOCK` lock against live traffic.
- **Pre/post snapshot hooks**: Backup orchestrators can quiesce (pause and flush) application writes right before creating the `VolumeSnapshot` and unfreeze writes once the snapshot is cut.
- **Restore validation jobs**: Treat an untested snapshot as unproven. Schedule a validation job that restores the newest `readyToUse: true` snapshot into a temporary PVC, starts the workload or runs integrity queries against it, records pass/fail status, and deletes the temporary claim.
- **Quota and capacity planning**: Check namespace [`ResourceQuota`](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/#quota-for-storage) storage limits and StorageClass capacity in advance. A recovery namespace with a `20Gi` storage quota cannot restore a `100Gi` database snapshot during an outage.
- **Labels, retention, and alerting**: Label automated snapshots (for example `backup-type`, `source-pvc`, `app`, and owner) so retention jobs and humans can select them cleanly. Alert on snapshots stuck at `readyToUse: false`, validation restores stuck in `Pending`, and missing scheduled runs (silent schedule stops).
- **Security boundaries**: Snapshots hold the same sensitive data as the original PVC. Restrict RBAC permissions on `volumesnapshots` and `volumesnapshotcontents`, and require explicit `ReferenceGrant` objects if cross-namespace restores are enabled.

---

## Debugging Snapshot and Clone Failures

Lesson advice. Diagnose snapshot and clone failures layer by layer—API discovery, `VolumeSnapshot` status/events, `VolumeSnapshotContent` status, destination PVC events, and only then controller/sidecar logs. Each object reports on its own contract: `VolumeSnapshot` reports snapshot creation/binding, `PersistentVolumeClaim` reports restore/clone provisioning and topology, and `Pod` reports scheduling and volume mounting.

Read-only diagnostic syntax:

```bash
# Syntax: inspect CSI drivers and StorageClasses
kubectl get csidriver
kubectl get storageclass

# Syntax: inspect snapshots, contents, and events
kubectl get volumesnapshot -A
kubectl describe volumesnapshot <SNAPSHOT_NAME> -n <NAMESPACE>
kubectl get volumesnapshotcontent

# Syntax: inspect restore or clone PVC events and controller logs
kubectl events --for pvc/<PVC_NAME> -n <NAMESPACE>
kubectl logs -n kube-system deploy/snapshot-controller
```

| Symptom | Likely Layer | What to Check and Do |
|---|---|---|
| `the server doesn't have a resource type "volumesnapshot"` | API CRDs | Snapshot CRDs are not installed; install CRDs from `external-snapshotter`. |
| `VolumeSnapshot` stays `readyToUse: false`, no `VolumeSnapshotContent` created | Common controller or class/PVC validation | Check `kubectl describe volumesnapshot` and `snapshot-controller` logs: verify source PVC is `Bound` on a CSI PV, a matching `VolumeSnapshotClass` exists, and there are not two default classes for the same CSI driver. |
| `VolumeSnapshotContent` exists, `readyToUse` stays `false` | `csi-snapshotter` sidecar or CSI driver | Common controller created content, but the sidecar/driver has not completed `CreateSnapshot`. Check `VolumeSnapshotContent` status/error, `csi-snapshotter` logs, and backend IAM/permissions. |
| Restore PVC stays `Pending` with size error | Restore size contract | Read `.status.restoreSize` on the `VolumeSnapshot`. Delete the `Pending` PVC (cannot be patched while `Pending`) and recreate it with `storage >= restoreSize`. |
| Restore PVC stays `Pending` with `WaitForFirstConsumer` | Binding mode / scheduling | The snapshot may be healthy; create a consuming Pod and check Pod + PVC events together. |
| Cross-namespace restore PVC binds as an **empty** volume | Alpha feature gate off on API server | Check `spec.dataSourceRef` on the stored PVC: when `dataSourceRef.namespace` is set and `CrossNamespaceVolumeDataSource` is disabled, `kube-apiserver` drops the entire `spec.dataSourceRef` field. Enable the gate on `kube-apiserver`, `kube-controller-manager`, and `csi-provisioner` (with RBAC on `referencegrants`), and add a `ReferenceGrant`. |
| Clone PVC stays `Pending` or fails provisioning | Clone constraints | Verify same namespace, source PVC is `Bound` and unused, matching `volumeMode` (`Filesystem` vs `Block`), `storage >= source`, same CSI driver, and driver clone support. |
| Deleting a `VolumeSnapshot` deleted or kept backend data unexpectedly | `deletionPolicy` | Inspect `VolumeSnapshotClass.deletionPolicy` (`Delete` vs `Retain`) and align it with your retention plan. |

---

## Patterns, Anti-Patterns, and Decision Framework

| Decision Question | Prefer Snapshot | Prefer Clone | Prefer Application-Native Backup |
|---|---|---|---|
| Need a historical point-in-time recovery target? | Yes—captures a named recovery point | No—copies current source state only | Yes—especially for logical or point-in-time transaction logs |
| Need a quick same-namespace copy of healthy data? | Works, but adds snapshot objects | Yes—one-step copy when CSI driver supports cloning | Usually slower |
| Need recovery across namespaces or clusters? | Possible with `CrossNamespaceVolumeDataSource` + `ReferenceGrant` (same cluster) or backend replication | Normal cloning is same-namespace | Often cleanest across clusters and security boundaries |
| Need transaction-consistent database state? | Only when paired with quiescing, hooks, or a paused replica | Only when source is stopped/quiesced | Best for database-native logical consistency |
| Need long-term retention independent of Kubernetes namespace lifecycle? | Use `Retain` plus external backend inventory/governance | Not a retention mechanism | Standard for off-cluster compliance archives |

### Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---|---|---|
| Assuming any PVC can be snapshotted | Teams see PVCs binding and assume snapshot support is built in | Verify CSI driver snapshot support, CRDs, `snapshot-controller`, and `csi-snapshotter` before relying on snapshots |
| Patching a `Pending` restore PVC to fix a size error | Operators expect volume expansion to work on any PVC | Delete and recreate the `Pending` PVC with `storage >= .status.restoreSize`; Kubernetes allows storage request edits only on `Bound` claims |
| Using clones as backups | A clone looks like a copy, so teams skip snapshots | Use `VolumeSnapshot` for named historical recovery points; a clone copies already-corrupted data |
| Omitting `volumeMode: Block` when cloning a Block PVC | Omitted `volumeMode` defaults to `Filesystem` | Set `volumeMode` on the clone PVC to match the source PVC |
| Trusting a `Bound` cross-namespace restore PVC without checking `spec.dataSourceRef` | With `CrossNamespaceVolumeDataSource` disabled and `dataSourceRef.namespace` set, the API server silently drops the entire `spec.dataSourceRef` field | Inspect `spec.dataSourceRef` on the created PVC and verify all three gates, `csi-provisioner` RBAC on `referencegrants`, and the `ReferenceGrant` |
| Assuming `VolumeSnapshotContent` existence means the backend snapshot succeeded | Common controller creates content before the sidecar calls `CreateSnapshot` | Wait for `VolumeSnapshot.status.readyToUse: true` before modifying or deleting the source |
| Treating `Delete` and `Retain` classes interchangeably | Cleanup jobs or namespace deletion trigger the class policy automatically | Separate disposable `Delete` classes from protected `Retain` classes, and track retained `VolumeSnapshotContent` inventory |

---

## Did You Know?

- Volume Snapshot APIs (`snapshot.storage.k8s.io/v1`) reached GA in Kubernetes 1.20; the common `snapshot-controller` and the per-driver `csi-snapshotter` sidecar are separate components because one manages Kubernetes API objects while the other calls the CSI driver ([Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#introduction)). <!-- exam-version-literal: historical 1.20 -->
- A cluster can have multiple default `VolumeSnapshotClass` objects—at most one per CSI driver—marked with `snapshot.storage.kubernetes.io/is-default-class: "true"`; two defaults for the same driver cause snapshot creation without an explicit class name to fail ([Volume Snapshot Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshot-classes/#volumesnapshotclass-dependencies)).
- Deleting a PVC while a snapshot is actively being taken does not remove the PVC immediately; the snapshot source protection finalizer postpones deletion until the snapshot becomes `readyToUse` or is aborted ([PVC as Snapshot Source Protection](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#persistent-volume-claim-as-snapshot-source-protection)).
- Cross-namespace `dataSourceRef.namespace` remains alpha in Kubernetes {{exam-version cka}} (introduced in v1.26) and requires `CrossNamespaceVolumeDataSource=true` on `kube-apiserver`, `kube-controller-manager`, and `csi-provisioner`, plus a Gateway API `ReferenceGrant` in the source namespace ([Feature Gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/#feature-gates-for-alpha-or-beta-features); [Cross namespace data sources](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-populators-and-data-sources/#cross-namespace-data-sources)). <!-- exam-version-literal: historical 1.26 -->

---

## Misconception Checks

### Card A — Without snapshot CRDs, a VolumeSnapshot object is created and stays unready.

<details>
<summary>Reveal the failure layer and next action</summary>

**False. Failure layer:** Without the snapshot CRDs, the API server does not recognize `VolumeSnapshot`, so creation fails at submission time and no object is stored. An unready object appears when the CRDs exist and snapshot creation is still in progress or the snapshot controller, `csi-snapshotter` sidecar, or CSI driver cannot finish reconciliation. **Next action:** Check `kubectl get crd | grep snapshot`; install CRDs if absent, or inspect `VolumeSnapshot` events and controller logs if the object exists.

</details>

### Card B — If a VolumeSnapshotContent object exists, the storage backend has already created the snapshot.

<details>
<summary>Reveal the failure layer and next action</summary>

**False. Failure layer:** In dynamic provisioning, the common `snapshot-controller` creates the `VolumeSnapshotContent` first; the `csi-snapshotter` sidecar watches that content and then calls `CreateSnapshot` on the CSI driver. **Next action:** Check `VolumeSnapshot.status.readyToUse` and `VolumeSnapshotContent.status.snapshotHandle` (plus `.status.error`) rather than assuming content existence means completion.

</details>

### Card C — A Pending restore PVC whose storage request is smaller than restoreSize can be fixed by patching its storage request.

<details>
<summary>Reveal the failure layer and next action</summary>

**False. Failure layer:** Kubernetes {{exam-version cka}} allows updating `spec.resources.requests.storage` only on `Bound` PVCs; patching a `Pending` PVC is rejected as an immutable spec update. **Next action:** Read `.status.restoreSize` on the `VolumeSnapshot`, delete the `Pending` PVC, and create a new PVC requesting at least `restoreSize`.

</details>

### Card D — A 50Gi snapshot that holds 2Gi of written files can be restored into a 2Gi PVC.

<details>
<summary>Reveal the failure layer and next action</summary>

**False. Failure layer:** `.status.restoreSize` reports the volume size required by the snapshot restore path (typically the snapshotted volume capacity), not the bytes currently used inside the filesystem. **Next action:** Read `.status.restoreSize` and request at least that capacity on the restore PVC.

</details>

---

## Quiz

<details>
<summary>Question 1: Your production PostgreSQL database has corrupted data after a bad migration. You have a VolumeSnapshot from one hour before the migration and the original PVC is still running with corrupted data. Should you clone the PVC or restore from the snapshot?</summary>

Restore from the snapshot. A clone copies the source PVC's current state, which is already corrupted. The `VolumeSnapshot` represents the pre-migration point in time, so creating a new PVC with `dataSource.kind: VolumeSnapshot` gives you a clean recovery volume. Lesson advice. Restore into a separate PVC first, validate the database in an isolated Pod, and then switch the application over.

</details>

<details>
<summary>Question 2: A developer creates a VolumeSnapshot, but it stays at <code>readyToUse: false</code>. <code>kubectl get volumesnapshotclass</code> returns no resources, and the cluster uses the AWS EBS CSI driver for normal PVCs. What is missing?</summary>

The snapshot layer is incomplete. Normal PVC provisioning through `ebs.csi.aws.com` does not prove that the snapshot controller, the `csi-snapshotter` sidecar, or a matching `VolumeSnapshotClass` is configured. Since the `VolumeSnapshot` object was accepted, the CRDs exist, but you still need to verify `snapshot-controller` and `csi-snapshotter` are running and create a `VolumeSnapshotClass` with `driver: ebs.csi.aws.com`.

</details>

<details>
<summary>Question 3: You need a staging namespace with production-like data. A direct clone from the production PVC fails, but a production VolumeSnapshot exists. Why did the clone fail, and what must be in place for cross-namespace snapshot restore?</summary>

Standard CSI volume cloning requires source and destination PVCs to be in the same namespace. Cross-namespace snapshot restore uses `spec.dataSourceRef` with `namespace:` and requires the alpha `CrossNamespaceVolumeDataSource` feature gate enabled on `kube-apiserver`, `kube-controller-manager`, and `csi-provisioner` (plus `csi-provisioner` RBAC on `referencegrants.gateway.networking.k8s.io`), the Gateway API `ReferenceGrant` CRD installed, and a `ReferenceGrant` in the source namespace permitting the destination namespace's PVC. After creating the restore PVC, check its stored `spec.dataSourceRef`: if the API server gate is off, Kubernetes drops the entire `spec.dataSourceRef` field and can bind an empty volume.

</details>

<details>
<summary>Question 4: A snapshot of a <code>100Gi</code> PVC contains only <code>5Gi</code> of files, and <code>.status.restoreSize</code> is <code>100Gi</code>. A restore PVC requests <code>10Gi</code> and stays <code>Pending</code>. How do you fix it?</summary>

Delete the `Pending` restore PVC and recreate it requesting at least `100Gi`. The provisioner rejects requests smaller than `.status.restoreSize` regardless of filesystem usage, and Kubernetes {{exam-version cka}} forbids patching `spec.resources.requests.storage` on a `Pending` PVC (only `Bound` PVCs allow storage request edits). You do not need to recreate the `VolumeSnapshot`.

</details>

<details>
<summary>Question 5: A team takes hourly snapshots of a MySQL PVC while writes are active. After restore, MySQL reports recovery errors. What went wrong, and how should the strategy change?</summary>

Storage-level snapshots taken during live writes are crash-consistent, not automatically application-consistent. Kubernetes does not flush MySQL buffers or pause transactions for you. Use database-aware backups such as `mysqldump --single-transaction` or Percona XtraBackup, take snapshots from a paused replica, or run pre/post-snapshot application hooks. Lesson advice. Add scheduled restore validation jobs that boot MySQL against a restored temporary PVC and run verification queries so unhealthy backups are caught before an incident.

</details>

<details>
<summary>Question 6: A restore PVC is <code>Pending</code>. The snapshot shows <code>readyToUse: true</code>, the size matches <code>restoreSize</code>, and PVC events say the provisioner is waiting for a first consumer. Is the snapshot broken?</summary>

Not necessarily. A StorageClass with `volumeBindingMode: WaitForFirstConsumer` delays provisioning and binding until a Pod mounts the PVC and is scheduled onto a node. Create or inspect the consuming Pod and check Pod and PVC events together before assuming a snapshot failure.

</details>

<details>
<summary>Question 7: You want monthly database recovery points to survive namespace deletion, while short-lived test snapshots clean up automatically. How should you configure VolumeSnapshotClasses?</summary>

Create two `VolumeSnapshotClass` objects for the same CSI driver (making at most one the default): a protected class with `deletionPolicy: Retain` for monthly recovery points and a disposable class with `deletionPolicy: Delete` for test snapshots. Label snapshots clearly (such as `backup-type` and `source-pvc`), and maintain an inventory process for retained `VolumeSnapshotContent` objects and backend snapshots because deleting a `Retain` `VolumeSnapshot` leaves both behind.

</details>

---

## Hands-On Exercise

In this exercise, you will build a disposable Kubernetes {{exam-version cka}} practice cluster on [`kind`](https://kind.sigs.k8s.io/) (Kubernetes in Docker) with the official [`external-snapshotter`](https://github.com/kubernetes-csi/external-snapshotter/releases/tag/v8.7.1) `v8.7.1` CRDs and controller plus [`csi-driver-host-path`](https://github.com/kubernetes-csi/csi-driver-host-path/releases/tag/v1.19.0) `v1.19.0` (`hostpath.csi.k8s.io`). Every lab `kubectl` command runs inside that private cluster with `KUBERC=off` and never touches your existing kubeconfig, clusters, or home directory.

### Setup

You need Bash, Docker with a running daemon, `kind` (`v0.33.0`), a `kubectl` client from 1.36 to 1.38 (within one minor version of the Kubernetes 1.37 node image), and outbound internet access to `raw.githubusercontent.com` and container registries. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The Setup block checks every required tool, verifies the `kubectl` client minor and Docker daemon, and stops cleanly before creating any directory or variable if a prerequisite is missing. It creates a private `/tmp/cka-snaplab.XXXXXXXX` folder, writes the Docker daemon ID to `docker-id` before calling `kind create cluster`, spins up a pinned `kindest/node:v1.37.0` cluster using a private kubeconfig and cache inside that folder, records the created node container ID(s) in `cluster-node-id`, installs the `external-snapshotter` `v8.7.1` CRDs and controller plus `csi-driver-host-path` `v1.19.0` (`hostpath.csi.k8s.io` and `csi-hostpath-sc`), and creates the `snapshot-lab` namespace.

Setup sets two separate state variables: `SNAPLAB_CREATED=$SNAPLAB_CLUSTER` only **after** `kind create cluster` succeeds and `cluster-node-id` is recorded (so Cleanup's delete command can never delete a cluster unless this run created it), and `SNAPLAB_READY=true` only after the final readiness check passes. The helper functions `snaplab` (scoped to namespace `snapshot-lab`) and `snaplab_cluster` (cluster-scoped) pass `KUBERC=off KUBECTL_KUBERC=false` so personal `kuberc` defaults or aliases never alter lab calls, and refuse to run until `SNAPLAB_READY=true`. Pods use `busybox:1.38.0` (a BusyBox release tag, not a Kubernetes version).

```bash
snaplab_raw() {
  KUBERC=off KUBECTL_KUBERC=false command kubectl \
    --kubeconfig "${SNAPLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "${SNAPLAB_DIR:?run the Setup block first}/cache" \
    --context "kind-${SNAPLAB_CLUSTER:?run the Setup block first}" "$@"
}
snaplab_cluster() {
  [[ ${SNAPLAB_READY:-} == true ]] || { echo 'Run the Setup block until it prints Setup ready.' >&2; return 2; }
  snaplab_raw "$@"
}
snaplab() {
  snaplab_cluster --namespace snapshot-lab "$@"
}
snaplab_must_fail() { # usage: snaplab_must_fail '<expected text>' <command...>
  local out
  if out=$("${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
snaplab_drop_incomplete() {
  local kept_id extra
  [[ -z ${SNAPLAB_CREATED:-} && ! -e ${SNAPLAB_DIR:?run the Setup block first}/cluster-node-id ]] || {
    echo 'Use Cleanup for a created cluster.' >&2
    return 1
  }
  if [[ ! ${SNAPLAB_DIR:-} =~ ^/tmp/cka-snaplab\.[[:alnum:]]{8}$ ||
    ${SNAPLAB_CLUSTER:-} != "cka-snaplab-$(printf %s "${SNAPLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo 'Refusing to remove a run directory that Setup did not create.' >&2
    return 1
  fi
  if ! kept_id=$(<"${SNAPLAB_DIR:?run the Setup block first}/docker-id") || [[ -z $kept_id || $kept_id != "${SNAPLAB_DOCKER_ID:-}" ]]; then
    echo 'Missing or mismatched Docker daemon record; keeping the directory.' >&2
    return 1
  fi
  rm -rf -- "${SNAPLAB_DIR:?run the Setup block first}/cache" &&
    rm -f -- "${SNAPLAB_DIR:?run the Setup block first}/kubeconfig" "${SNAPLAB_DIR:?run the Setup block first}/kubeconfig.lock" || return 1
  if ! extra=$(find "${SNAPLAB_DIR:?run the Setup block first}" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
    echo "Kept $SNAPLAB_DIR because it holds unexpected files (${extra:-unreadable})." >&2
    return 1
  fi
  rm -f -- "${SNAPLAB_DIR:?run the Setup block first}/docker-id" &&
    rmdir -- "${SNAPLAB_DIR:?run the Setup block first}" &&
    unset SNAPLAB_READY SNAPLAB_DIR SNAPLAB_CLUSTER SNAPLAB_DOCKER_ID SNAPLAB_NODE_ID || {
      printf '%s\n' "$kept_id" > "${SNAPLAB_DIR:?run the Setup block first}/docker-id"
      return 1
    }
  echo 'Removed incomplete Setup directory; you can run snaplab_setup again.' >&2
}
snaplab_setup() {
  local minor tool
  if [[ -n ${SNAPLAB_CREATED:-} ]]; then
    echo "This shell already records lab cluster '$SNAPLAB_CREATED'; run Cleanup first." >&2
    return 1
  fi
  if [[ -n ${SNAPLAB_DIR:-} ]]; then
    echo "This shell records an incomplete Setup in '$SNAPLAB_DIR'; run snaplab_drop_incomplete (or Cleanup if the cluster exists) before running Setup again." >&2
    return 1
  fi
  for tool in docker kind kubectl; do
    if ! command -v "$tool" >/dev/null 2>&1; then
      echo "Missing required tool: $tool. Install it and run Setup again." >&2
      return 1
    fi
  done
  minor=$(KUBERC=off KUBECTL_KUBERC=false command kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
  if [[ -z $minor || $minor -lt 36 || $minor -gt 38 ]]; then
    echo "kubectl client minor '${minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2
    return 1
  fi
  if ! docker info >/dev/null 2>&1; then
    echo 'This lab needs a running Docker daemon; start it first.' >&2
    return 1
  fi
  if ! SNAPLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $SNAPLAB_DOCKER_ID ]]; then
    echo 'Docker reported no daemon ID; Cleanup needs it to verify the daemon.' >&2
    unset SNAPLAB_DOCKER_ID
    return 1
  fi

  SNAPLAB_DIR=$(mktemp -d /tmp/cka-snaplab.XXXXXXXX) || return 1
  SNAPLAB_CLUSTER=cka-snaplab-$(printf %s "${SNAPLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  if ! { test -d "${SNAPLAB_DIR:?run the Setup block first}" && printf '%s\n' "$SNAPLAB_DOCKER_ID" > "$SNAPLAB_DIR/docker-id"; }; then
    rmdir -- "${SNAPLAB_DIR:?run the Setup block first}" 2>/dev/null || true
    unset SNAPLAB_DIR SNAPLAB_CLUSTER SNAPLAB_DOCKER_ID
    return 1
  fi
  printf 'SNAPLAB_DIR=%s\nSNAPLAB_CLUSTER=%s\nSNAPLAB_DOCKER_ID=%s\n' \
    "$SNAPLAB_DIR" "$SNAPLAB_CLUSTER" "$SNAPLAB_DOCKER_ID"

  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "${SNAPLAB_CLUSTER:?run the Setup block first}" \
    --kubeconfig "${SNAPLAB_DIR:?run the Setup block first}/kubeconfig" \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 || return 1
  SNAPLAB_NODE_ID=$(docker ps -aq --no-trunc --filter "label=io.x-k8s.kind.cluster=${SNAPLAB_CLUSTER:?run the Setup block first}" | LC_ALL=C sort) &&
  [[ -n $SNAPLAB_NODE_ID ]] &&
  printf '%s\n' "$SNAPLAB_NODE_ID" > "${SNAPLAB_DIR:?run the Setup block first}/cluster-node-id" || return 1
  SNAPLAB_CREATED=$SNAPLAB_CLUSTER

  local snap_base=https://raw.githubusercontent.com/kubernetes-csi/external-snapshotter/v8.7.1
  local hp_base=https://raw.githubusercontent.com/kubernetes-csi/csi-driver-host-path/v1.19.0
  snaplab_raw apply \
    -f "$snap_base/client/config/crd/snapshot.storage.k8s.io_volumesnapshotclasses.yaml" \
    -f "$snap_base/client/config/crd/snapshot.storage.k8s.io_volumesnapshotcontents.yaml" \
    -f "$snap_base/client/config/crd/snapshot.storage.k8s.io_volumesnapshots.yaml" &&
  snaplab_raw wait --for=condition=Established \
    crd/volumesnapshotclasses.snapshot.storage.k8s.io \
    crd/volumesnapshotcontents.snapshot.storage.k8s.io \
    crd/volumesnapshots.snapshot.storage.k8s.io --timeout=60s &&
  snaplab_raw apply \
    -f "$snap_base/deploy/kubernetes/snapshot-controller/rbac-snapshot-controller.yaml" \
    -f "$snap_base/deploy/kubernetes/snapshot-controller/setup-snapshot-controller.yaml" &&
  snaplab_raw apply \
    -f https://raw.githubusercontent.com/kubernetes-csi/external-attacher/v4.13.0/deploy/kubernetes/rbac.yaml \
    -f https://raw.githubusercontent.com/kubernetes-csi/external-provisioner/v6.4.0/deploy/kubernetes/rbac.yaml \
    -f https://raw.githubusercontent.com/kubernetes-csi/external-resizer/v2.3.0/deploy/kubernetes/rbac.yaml \
    -f "$snap_base/deploy/kubernetes/csi-snapshotter/rbac-csi-snapshotter.yaml" &&
  snaplab_raw apply \
    -f "$hp_base/deploy/kubernetes-1.35/hostpath/csi-hostpath-driverinfo.yaml" \
    -f "$hp_base/deploy/kubernetes-1.35/hostpath/csi-hostpath-plugin.yaml" \
    -f "$hp_base/examples/csi-storageclass.yaml" &&
  snaplab_raw rollout status deployment/snapshot-controller -n kube-system --timeout=180s &&
  snaplab_raw rollout status statefulset/csi-hostpathplugin -n default --timeout=180s &&
  snaplab_raw get csidriver hostpath.csi.k8s.io &&
  snaplab_raw get storageclass csi-hostpath-sc &&
  snaplab_raw create namespace snapshot-lab &&
  snaplab_raw wait --for=create serviceaccount/default -n snapshot-lab --timeout=30s &&
  snaplab_raw get volumesnapshotclass >/dev/null &&
  snaplab_raw version &&
  SNAPLAB_READY=true &&
  echo "Setup ready: $SNAPLAB_CLUSTER in $SNAPLAB_DIR"
}
snaplab_setup
```

**Recovery from a failed Setup:** Continue to Task 1 only when Setup prints `Setup ready:`.

- **Preflight refusal (before `SNAPLAB_DIR` is printed):** No directory or cluster was created. Fix the missing tool, `kubectl` version, or stopped Docker daemon and run `snaplab_setup` again.
- **Name collision or failed `kind create cluster` (no cluster created):** `cluster-node-id` was not written and `SNAPLAB_CREATED` is unset. Confirm `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` succeeds and does not list `$SNAPLAB_CLUSTER` (or leave any pre-existing colliding cluster untouched), run `snaplab_drop_incomplete`, and run `snaplab_setup` again for a new random name.
- **Failure after `kind create cluster` succeeded (`cluster-node-id` and `SNAPLAB_CREATED` were recorded before manifest apply or rollout failed):** Run [Cleanup](#cleanup) and then run `snaplab_setup` again.
- **Partial failure inside `kind create cluster` (`cluster-node-id` is absent, yet `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists `$SNAPLAB_CLUSTER`):** Do **not** run Cleanup against it; verify container ownership separately (for example, by container creation time) before removing any cluster, then run `snaplab_drop_incomplete` and run `snaplab_setup` again.

---

### Task 1: Verify Snapshot Infrastructure and Create a Default VolumeSnapshotClass

**Goal:** Confirm that the three snapshot CRDs, `snapshot-controller`, `csi-hostpathplugin`, and `hostpath.csi.k8s.io` are ready, then create a `VolumeSnapshotClass` named `csi-hostpath-snapclass` using `driver: hostpath.csi.k8s.io`, `deletionPolicy: Delete`, and the default-class annotation `snapshot.storage.kubernetes.io/is-default-class: "true"`.

<details>
<summary>Hint</summary>

Inspect the installed CRDs with `snaplab_cluster get crd` and the StorageClass provisioner with `snaplab_cluster get sc csi-hostpath-sc -o jsonpath='{.provisioner}'`. Match `driver` to that provisioner name and set the annotation `snapshot.storage.kubernetes.io/is-default-class: "true"`.

</details>

<details>
<summary>Solution</summary>

```bash
snaplab_cluster get crd \
  volumesnapshotclasses.snapshot.storage.k8s.io \
  volumesnapshotcontents.snapshot.storage.k8s.io \
  volumesnapshots.snapshot.storage.k8s.io &&
snaplab_cluster get csidriver hostpath.csi.k8s.io &&
cat <<'EOF' | snaplab_cluster apply -f -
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

**Check:** Show controller readiness, the CSI hostpath plugin, and your default `VolumeSnapshotClass`:

```bash
snaplab_cluster get deploy snapshot-controller -n kube-system -o custom-columns='CONTROLLER:.metadata.name,AVAILABLE:.status.availableReplicas' &&
  snaplab_cluster get sts csi-hostpathplugin -n default -o custom-columns='PLUGIN:.metadata.name,READY:.status.readyReplicas' &&
  snaplab_cluster get volumesnapshotclass csi-hostpath-snapclass -o custom-columns='NAME:.metadata.name,DRIVER:.driver,POLICY:.deletionPolicy,DEFAULT:.metadata.annotations.snapshot\.storage\.kubernetes\.io/is-default-class'
```

Expected output:

```text
CONTROLLER            AVAILABLE
snapshot-controller   2
PLUGIN               READY
csi-hostpathplugin   1
NAME                     DRIVER                POLICY   DEFAULT
csi-hostpath-snapclass   hostpath.csi.k8s.io   Delete   true
```

A wrong answer fails with `NotFound` or shows `AVAILABLE`/`READY` below `1`, a `DRIVER` other than `hostpath.csi.k8s.io`, a `POLICY` other than `Delete`, or `<none>` under `DEFAULT`.

---

### Task 2: Create a Source PVC, Write Data, and Capture a Ready VolumeSnapshot

**Goal:** In namespace `snapshot-lab`, create a `1Gi` `ReadWriteOnce` PVC named `source-data` using `storageClassName: csi-hostpath-sc`. Mount it at `/data` in a Pod named `data-writer` (`busybox:1.38.0`) that writes `original-v1` to `/data/record.txt`. After confirming `/data/record.txt` contains `original-v1`, create a `VolumeSnapshot` named `source-snapshot` referencing `source-data` and **omitting** `spec.volumeSnapshotClassName` so the controller selects your default class for `hostpath.csi.k8s.io` automatically. Wait until `status.readyToUse` is `true` before moving on.

<details>
<summary>Hint</summary>

Wait for `pod/data-writer` to reach `condition=Ready` and confirm `cat /data/record.txt` prints `original-v1` before creating the `VolumeSnapshot`. Use `snaplab wait --for=jsonpath='{.status.readyToUse}'=true volumesnapshot/source-snapshot --timeout=120s` so you never move to Task 3 while the snapshot is unready.

</details>

<details>
<summary>Solution</summary>

```bash
cat <<'EOF' | snaplab apply -f - &&
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: source-data
spec:
  accessModes:
    - ReadWriteOnce
  storageClassName: csi-hostpath-sc
  resources:
    requests:
      storage: 1Gi
---
apiVersion: v1
kind: Pod
metadata:
  name: data-writer
spec:
  containers:
    - name: writer
      image: busybox:1.38.0
      command: ['sh', '-c', 'printf "original-v1\n" > /data/record.txt && sleep 3600']
      volumeMounts:
        - name: data
          mountPath: /data
  volumes:
    - name: data
      persistentVolumeClaim:
        claimName: source-data
EOF
snaplab wait --for=condition=Ready pod/data-writer --timeout=120s &&
snaplab exec data-writer -- cat /data/record.txt &&
cat <<'EOF' | snaplab apply -f - &&
apiVersion: snapshot.storage.k8s.io/v1
kind: VolumeSnapshot
metadata:
  name: source-snapshot
spec:
  source:
    persistentVolumeClaimName: source-data
EOF
snaplab wait --for=jsonpath='{.status.readyToUse}'=true volumesnapshot/source-snapshot --timeout=120s &&
snaplab get volumesnapshot source-snapshot &&
snaplab_cluster get volumesnapshotcontent
```

</details>

**Check:** Show the snapshot status, `data-writer`'s PVC mount at `/data`, and the file written before the snapshot:

```bash
snaplab get volumesnapshot source-snapshot -o custom-columns='SNAPSHOT:.metadata.name,SOURCE_PVC:.spec.source.persistentVolumeClaimName,CLASS:.spec.volumeSnapshotClassName,READY:.status.readyToUse,RESTORESIZE:.status.restoreSize,CONTENT:.status.boundVolumeSnapshotContentName' &&
  snaplab get pod data-writer -o custom-columns='POD:.metadata.name,STATUS:.status.phase,CLAIM:.spec.volumes[*].persistentVolumeClaim.claimName,MOUNT:.spec.containers[*].volumeMounts[*].mountPath' &&
  snaplab exec data-writer -- cat /data/record.txt
```

Expected output:

```text
SNAPSHOT          SOURCE_PVC    CLASS                    READY   RESTORESIZE   CONTENT
source-snapshot   source-data   csi-hostpath-snapclass   true    1Gi           snapcontent-<uid>
POD           STATUS    CLAIM         MOUNT
data-writer   Running   source-data   /data,/var/run/secrets/kubernetes.io/serviceaccount
original-v1
```

A wrong answer shows `READY` as `false` or `<none>`, a `SOURCE_PVC` other than `source-data` or missing `CLASS`/`CONTENT`, an empty `CLAIM` or wrong `MOUNT` on `data-writer`, or file contents other than `original-v1`.

---

### Task 3: Corrupt the Source, Prove Restore Size & Immutability Rules, and Restore Clean Data

**Goal:**
1. Overwrite `/data/record.txt` inside `data-writer` with `corrupted-v2` and verify the corruption.
2. Create a `512Mi` restore PVC named `too-small-restore` from `source-snapshot`, wait for the provisioner's `ProvisioningFailed` event reporting that the requested size is smaller than the snapshot size, prove that patching `spec.resources.requests.storage` on that `Pending` PVC is rejected by the API server, and delete `too-small-restore`.
3. Read `.status.restoreSize` from `source-snapshot`, create a restore PVC named `restored-data` requesting that size (`storageClassName: csi-hostpath-sc`), mount it at `/data` in a Pod named `data-reader` (`busybox:1.38.0`), and verify `/data/record.txt` in `data-reader` still contains `original-v1`.

<details>
<summary>Hint</summary>

Read the required restore size with `RESTORE_SIZE=$(snaplab get volumesnapshot source-snapshot -o jsonpath='{.status.restoreSize}')`. For the negative check, wait for a `Warning` event on `pvc/too-small-restore` with reason `ProvisioningFailed`, test `snaplab patch pvc too-small-restore ...` through `snaplab_must_fail`, and then delete `too-small-restore` before creating `restored-data`.

</details>

<details>
<summary>Solution</summary>

```bash
snaplab exec data-writer -- sh -c 'printf "corrupted-v2\n" > /data/record.txt && cat /data/record.txt' &&
cat <<'EOF' | snaplab apply -f - &&
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: too-small-restore
spec:
  accessModes:
    - ReadWriteOnce
  storageClassName: csi-hostpath-sc
  resources:
    requests:
      storage: 512Mi
  dataSource:
    name: source-snapshot
    kind: VolumeSnapshot
    apiGroup: snapshot.storage.k8s.io
EOF
(
  for _ in $(seq 1 30); do
    ev=$(snaplab get events \
      --field-selector involvedObject.kind=PersistentVolumeClaim,involvedObject.name=too-small-restore,reason=ProvisioningFailed \
      -o jsonpath='{.items[*].message}' 2>/dev/null || true)
    if [[ $ev == *"less than the size"* ]]; then
      printf 'Observed ProvisioningFailed: %s\n' "$ev"
      exit 0
    fi
    sleep 2
  done
  echo 'Timed out waiting for ProvisioningFailed size error.' >&2
  exit 1
) &&
snaplab_must_fail 'spec is immutable' \
  snaplab patch pvc too-small-restore --type=merge -p '{"spec":{"resources":{"requests":{"storage":"1Gi"}}}}' &&
snaplab delete pvc too-small-restore &&
RESTORE_SIZE=$(snaplab get volumesnapshot source-snapshot -o jsonpath='{.status.restoreSize}') &&
[[ -n $RESTORE_SIZE ]] &&
cat <<EOF | snaplab apply -f - &&
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: restored-data
spec:
  accessModes:
    - ReadWriteOnce
  storageClassName: csi-hostpath-sc
  resources:
    requests:
      storage: ${RESTORE_SIZE:?}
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
      command: ['sh', '-c', 'cat /data/record.txt && sleep 3600']
      volumeMounts:
        - name: data
          mountPath: /data
  volumes:
    - name: data
      persistentVolumeClaim:
        claimName: restored-data
EOF
snaplab wait --for=condition=Ready pod/data-reader --timeout=120s &&
snaplab exec data-reader -- cat /data/record.txt
```

</details>

**Check:** Show all PVCs in `snapshot-lab`, `data-reader`'s PVC mount, and the files inside `data-writer` and `data-reader`:

```bash
snaplab get pvc -o custom-columns='PVC:.metadata.name,STATUS:.status.phase,DATASOURCE:.spec.dataSource.kind,SOURCE:.spec.dataSource.name' &&
  snaplab get pod data-reader -o custom-columns='POD:.metadata.name,CLAIM:.spec.volumes[*].persistentVolumeClaim.claimName,MOUNT:.spec.containers[*].volumeMounts[*].mountPath' &&
  snaplab exec data-writer -- cat /data/record.txt &&
  snaplab exec data-reader -- cat /data/record.txt
```

Expected output:

```text
PVC             STATUS   DATASOURCE       SOURCE
restored-data   Bound    VolumeSnapshot   source-snapshot
source-data     Bound    <none>           <none>
POD           CLAIM           MOUNT
data-reader   restored-data   /data,/var/run/secrets/kubernetes.io/serviceaccount
corrupted-v2
original-v1
```

A wrong answer still lists `too-small-restore`, shows `restored-data` as `Pending` or without `VolumeSnapshot`/`source-snapshot`, shows `data-reader` without claim `restored-data` at `/data`, or prints `corrupted-v2` from `data-reader`.

---

### Task 4: Clone a PVC Directly and Prove Clone Independence

**Goal:**
1. Delete `data-reader` so `restored-data` is `Bound` and unused (as required by Kubernetes {{exam-version cka}} CSI Volume Cloning).
2. Create a cloned PVC named `cloned-data` in `snapshot-lab` (`storageClassName: csi-hostpath-sc`, `storage: 1Gi`) with `dataSource.kind: PersistentVolumeClaim` and `dataSource.name: restored-data`.
3. Mount `cloned-data` in a Pod named `clone-reader` (`busybox:1.38.0`) and verify `/data/record.txt` equals `original-v1`.
4. Delete `restored-data` and verify `cloned-data` stays `Bound` and `clone-reader` still reads `original-v1` (proving the clone is independent of its source).

<details>
<summary>Hint</summary>

Delete `pod/data-reader` with `--wait=true` before creating `cloned-data`. Remember that `PersistentVolumeClaim` is in the core API group, so omit `apiGroup` (or leave it empty) under `dataSource`.

</details>

<details>
<summary>Solution</summary>

```bash
snaplab delete pod data-reader --wait=true &&
cat <<'EOF' | snaplab apply -f - &&
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: cloned-data
spec:
  accessModes:
    - ReadWriteOnce
  storageClassName: csi-hostpath-sc
  resources:
    requests:
      storage: 1Gi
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
      command: ['sh', '-c', 'cat /data/record.txt && sleep 3600']
      volumeMounts:
        - name: data
          mountPath: /data
  volumes:
    - name: data
      persistentVolumeClaim:
        claimName: cloned-data
EOF
snaplab wait --for=condition=Ready pod/clone-reader --timeout=120s &&
snaplab exec clone-reader -- cat /data/record.txt &&
snaplab delete pvc restored-data --wait=true &&
snaplab get pvc cloned-data &&
snaplab exec clone-reader -- cat /data/record.txt
```

</details>

**Check:** Show the remaining PVCs, `clone-reader`'s PVC mount, and the file still served after deleting `restored-data`:

```bash
snaplab get pvc -o custom-columns='PVC:.metadata.name,STATUS:.status.phase,DATASOURCE:.spec.dataSource.kind,SOURCE:.spec.dataSource.name' &&
  snaplab get pod clone-reader -o custom-columns='POD:.metadata.name,CLAIM:.spec.volumes[*].persistentVolumeClaim.claimName,MOUNT:.spec.containers[*].volumeMounts[*].mountPath' &&
  snaplab exec clone-reader -- cat /data/record.txt
```

Expected output:

```text
PVC           STATUS   DATASOURCE              SOURCE
cloned-data   Bound    PersistentVolumeClaim   restored-data
source-data   Bound    <none>                  <none>
POD            CLAIM         MOUNT
clone-reader   cloned-data   /data,/var/run/secrets/kubernetes.io/serviceaccount
original-v1
```

A wrong answer still lists `restored-data`, shows `cloned-data` as `Pending` or without `PersistentVolumeClaim`/`restored-data`, shows `clone-reader` without claim `cloned-data` at `/data`, or prints anything other than `original-v1`.

---

### Task 5: Compare `Delete` vs `Retain` Snapshot Deletion Policies

**Goal:**
1. Create a second `VolumeSnapshotClass` named `csi-hostpath-retain` (`driver: hostpath.csi.k8s.io`, `deletionPolicy: Retain`, **not** annotated as default).
2. Create a `VolumeSnapshot` named `retained-snapshot` from `source-data` explicitly referencing `volumeSnapshotClassName: csi-hostpath-retain` and wait for `readyToUse=true`.
3. Record the `boundVolumeSnapshotContentName` of `source-snapshot` (`DELETE_VSC`) and `retained-snapshot` (`RETAIN_VSC`).
4. Delete both `VolumeSnapshot` objects, confirm `DELETE_VSC` disappears automatically, and confirm `RETAIN_VSC` remains in the cluster with `spec.deletionPolicy: Retain`.

<details>
<summary>Hint</summary>

Do **not** mark `csi-hostpath-retain` as a default class—remember that two defaults for the same CSI driver break default selection. After deleting `source-snapshot` and `retained-snapshot`, wait for `volumesnapshotcontent/$DELETE_VSC` to be deleted, then inspect `volumesnapshotcontent/$RETAIN_VSC`.

</details>

<details>
<summary>Solution</summary>

```bash
cat <<'EOF' | snaplab_cluster apply -f - &&
apiVersion: snapshot.storage.k8s.io/v1
kind: VolumeSnapshotClass
metadata:
  name: csi-hostpath-retain
driver: hostpath.csi.k8s.io
deletionPolicy: Retain
EOF
cat <<'EOF' | snaplab apply -f - &&
apiVersion: snapshot.storage.k8s.io/v1
kind: VolumeSnapshot
metadata:
  name: retained-snapshot
spec:
  volumeSnapshotClassName: csi-hostpath-retain
  source:
    persistentVolumeClaimName: source-data
EOF
snaplab wait --for=jsonpath='{.status.readyToUse}'=true volumesnapshot/retained-snapshot --timeout=120s &&
DELETE_VSC=$(snaplab get volumesnapshot source-snapshot -o jsonpath='{.status.boundVolumeSnapshotContentName}') &&
RETAIN_VSC=$(snaplab get volumesnapshot retained-snapshot -o jsonpath='{.status.boundVolumeSnapshotContentName}') &&
[[ -n $DELETE_VSC && -n $RETAIN_VSC ]] &&
snaplab delete volumesnapshot source-snapshot retained-snapshot --wait=true &&
snaplab_cluster wait --for=delete "volumesnapshotcontent/$DELETE_VSC" --timeout=60s &&
snaplab_cluster get volumesnapshotcontent "$RETAIN_VSC"
```

</details>

**Check:** Show the `csi-hostpath-retain` class (confirming it is not default), confirm no `VolumeSnapshot` objects remain in `snapshot-lab`, and confirm only the `Retain`-policy `VolumeSnapshotContent` survived:

```bash
snaplab_cluster get volumesnapshotclass csi-hostpath-retain -o custom-columns='NAME:.metadata.name,DRIVER:.driver,POLICY:.deletionPolicy,DEFAULT:.metadata.annotations.snapshot\.storage\.kubernetes\.io/is-default-class' &&
  snaplab get volumesnapshot &&
  snaplab_cluster get volumesnapshotcontent -o custom-columns='NAME:.metadata.name,CLASS:.spec.volumeSnapshotClassName,POLICY:.spec.deletionPolicy,READY:.status.readyToUse'
```

Expected output:

```text
NAME                  DRIVER                POLICY   DEFAULT
csi-hostpath-retain   hostpath.csi.k8s.io   Retain   <none>
No resources found in snapshot-lab namespace.
NAME                                               CLASS                 POLICY   READY
snapcontent-<uid>                                  csi-hostpath-retain   Retain   true
```

A wrong answer shows `DEFAULT` as `true` on `csi-hostpath-retain`, still lists `source-snapshot` or `retained-snapshot`, still shows a `Delete`-policy `VolumeSnapshotContent`, or shows no surviving `Retain`-policy content.

---

### Practice Drills

Run these short drills inside your lab cluster to practice exam-speed API discovery and observe how Kubernetes {{exam-version cka}} handles a cross-namespace `dataSourceRef` when the alpha `CrossNamespaceVolumeDataSource` gate is disabled (the default).

```bash
# Drill 1: Discover all snapshot API resources in the cluster
snaplab_cluster api-resources | grep -i snapshot

# Drill 2: Prove DropDisabledFields drops the entire spec.dataSourceRef when dataSourceRef.namespace is set on a default 1.37 cluster (server dry-run)
DROPPED_REF=$(cat <<'EOF' | snaplab create --dry-run=server -f - -o jsonpath='{.spec.dataSourceRef}'
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: cross-ns-dryrun
spec:
  accessModes:
    - ReadWriteOnce
  storageClassName: csi-hostpath-sc
  resources:
    requests:
      storage: 1Gi
  dataSourceRef:
    apiGroup: snapshot.storage.k8s.io
    kind: VolumeSnapshot
    name: some-snapshot
    namespace: other-namespace
EOF
) &&
[[ -z $DROPPED_REF ]] &&
echo "Observed: spec.dataSourceRef was stripped to empty by DropDisabledFields (alpha gate off)."
```

**Success Criteria:**

- [ ] `csi-hostpath-snapclass` is created as the default `VolumeSnapshotClass` for `hostpath.csi.k8s.io` (`Delete`).
- [ ] `source-snapshot` reaches `readyToUse: true` via automatic default class selection and reports `.status.restoreSize`.
- [ ] A `512Mi` restore PVC fails with `ProvisioningFailed`, patching that `Pending` PVC is rejected by the API server, and recreating `restored-data` at `restoreSize` recovers `original-v1` while `source-data` holds `corrupted-v2`.
- [ ] `cloned-data` clones `restored-data` directly and keeps serving `original-v1` after `restored-data` is deleted.
- [ ] Deleting `source-snapshot` removes its `VolumeSnapshotContent` automatically, while deleting `retained-snapshot` leaves its `Retain`-policy `VolumeSnapshotContent` intact.
- [ ] Server dry-run confirms the entire `spec.dataSourceRef` field is silently stripped when `dataSourceRef.namespace` is set and `CrossNamespaceVolumeDataSource` is disabled.

---

### Cleanup

Remove only what Setup created: this run's `kind` cluster (which removes every cluster resource, including any retained `VolumeSnapshotContent`) and the private `/tmp/cka-snaplab.*` directory. Cleanup deletes only `$SNAPLAB_CREATED` (set only after `kind create cluster` succeeded), after checking that it matches `$SNAPLAB_DIR`, Docker still answers from `$SNAPLAB_DIR/docker-id`, and the cluster's node container ID(s) match `$SNAPLAB_DIR/cluster-node-id`. Copied alone into a new terminal or after a refused Setup, even the delete line alone refuses to run and deletes nothing.

```bash
snaplab_cleanup() {
  local clusters daemon recorded nodes live_nodes extra
  [[ -n ${SNAPLAB_CREATED:-} && -d ${SNAPLAB_DIR:-} && -n ${SNAPLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2
    return 1
  }
  if [[ ! $SNAPLAB_DIR =~ ^/tmp/cka-snaplab\.[[:alnum:]]{8}$ ||
    $SNAPLAB_CREATED != "cka-snaplab-$(printf %s "${SNAPLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$SNAPLAB_DIR and $SNAPLAB_CREATED are not a run directory and cluster name Setup made together; nothing removed." >&2
    return 1
  fi
  if ! recorded=$(<"${SNAPLAB_DIR:?run the Setup block first}/docker-id") || [[ -z $recorded || $recorded != "$SNAPLAB_DOCKER_ID" ]]; then
    echo "The daemon record $SNAPLAB_DIR/docker-id is missing or differs from SNAPLAB_DOCKER_ID; nothing removed." >&2
    return 1
  fi
  if ! nodes=$(<"${SNAPLAB_DIR:?run the Setup block first}/cluster-node-id") || [[ -z $nodes ]]; then
    echo "Missing creation record $SNAPLAB_DIR/cluster-node-id; refusing to delete $SNAPLAB_CREATED." >&2
    return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run snaplab_cleanup again." >&2
    return 1
  fi
  if ! live_nodes=$(docker ps -aq --no-trunc --filter "label=io.x-k8s.kind.cluster=${SNAPLAB_CREATED:?this lesson created no cluster}"); then
    echo "Cannot inspect Docker containers for $SNAPLAB_CREATED; nothing removed." >&2
    return 1
  fi
  live_nodes=$(printf '%s\n' "$live_nodes" | LC_ALL=C sort)
  if [[ -n $live_nodes && $live_nodes != "$nodes" ]]; then
    echo "Containers for $SNAPLAB_CREATED ($live_nodes) do not match the creation record ($nodes); refusing to delete." >&2
    return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "${SNAPLAB_CREATED:?this lesson created no cluster}" --kubeconfig "${SNAPLAB_DIR:?run the Setup block first}/kubeconfig" || return 1
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || grep -qx -- "$SNAPLAB_CREATED" <<<"$clusters"; then
    echo "Could not confirm deletion of $SNAPLAB_CREATED; kept $SNAPLAB_DIR." >&2
    return 1
  fi
  rm -rf -- "${SNAPLAB_DIR:?run the Setup block first}/cache" && rm -f -- "${SNAPLAB_DIR:?run the Setup block first}/kubeconfig" "${SNAPLAB_DIR:?run the Setup block first}/kubeconfig.lock" && if ! extra=$(find "${SNAPLAB_DIR:?run the Setup block first}" -mindepth 1 -maxdepth 1 ! -name docker-id ! -name cluster-node-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $SNAPLAB_DIR holds unexpected files (${extra:-unreadable}); move them out and run Cleanup again." >&2; return 1; fi && rm -f -- "${SNAPLAB_DIR:?run the Setup block first}/docker-id" "${SNAPLAB_DIR:?run the Setup block first}/cluster-node-id" && rmdir -- "${SNAPLAB_DIR:?run the Setup block first}" || { printf '%s\n' "$recorded" > "${SNAPLAB_DIR:?run the Setup block first}/docker-id"; printf '%s\n' "$nodes" > "${SNAPLAB_DIR:?run the Setup block first}/cluster-node-id"; false; } || return 1
  echo "Removed kind cluster $SNAPLAB_CREATED and $SNAPLAB_DIR."
  unset SNAPLAB_CREATED SNAPLAB_READY SNAPLAB_CLUSTER SNAPLAB_DIR SNAPLAB_DOCKER_ID SNAPLAB_NODE_ID RESTORE_SIZE DELETE_VSC RETAIN_VSC DROPPED_REF
}
if ! snaplab_cleanup; then
  echo 'snaplab_cleanup stopped before finishing; fix the reason above and run Cleanup again.' >&2
  false
fi
```

Expected result: `kind` prints `Deleting cluster "cka-snaplab-..."` and the final line prints `Removed kind cluster cka-snaplab-<suffix> and /tmp/cka-snaplab.<suffix>.` If `kind` reports `failed to update kubeconfig`, remove the stale kubeconfig and lock with `rm -f -- "${SNAPLAB_DIR:?run the Setup block first}/kubeconfig" "${SNAPLAB_DIR:?run the Setup block first}/kubeconfig.lock"` and run Cleanup again. If you lose the Bash session before running Cleanup, recover in a new shell by setting `SNAPLAB_DIR` to the folder Setup printed (without a trailing slash; or list `/tmp/cka-snaplab.*`) and reading the daemon ID from Setup's own file with `SNAPLAB_DOCKER_ID=$(<"$SNAPLAB_DIR/docker-id")`—never from whatever daemon Docker selects now. Check whether `$SNAPLAB_DIR/cluster-node-id` exists:

- **If `$SNAPLAB_DIR/cluster-node-id` is present** (Setup recorded the node container ID(s) it created), set `SNAPLAB_CREATED=cka-snaplab-$(printf %s "${SNAPLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')` and run the Cleanup block above; `snaplab_cleanup` verifies both `$SNAPLAB_DIR/docker-id` and `$SNAPLAB_DIR/cluster-node-id` against Docker before deleting `$SNAPLAB_CREATED`.
- **If `$SNAPLAB_DIR/cluster-node-id` is absent** (Setup failed before confirming creation, such as on a name collision), do **not** set `SNAPLAB_CREATED` or run `kind delete cluster` because any listed cluster may already have existed. Verify cluster ownership separately and remove only the incomplete private directory on the recorded daemon.

---

## Learner Check

> Cross-namespace restore uses `spec.dataSourceRef.namespace` and requires the alpha `CrossNamespaceVolumeDataSource` feature gate on `kube-apiserver`, `kube-controller-manager`, and `csi-provisioner`, plus the Gateway API `ReferenceGrant` CRD and a `ReferenceGrant` in the source namespace.

Before restoring a snapshot into another namespace, which object must exist in the source namespace, which three components need the `CrossNamespaceVolumeDataSource` feature gate, and what happens silently if that gate is still disabled on `kube-apiserver`?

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
- [Kubernetes `release-1.37` PVC update validation (`ValidatePersistentVolumeClaimUpdate`)](https://github.com/kubernetes/kubernetes/blob/release-1.37/pkg/apis/core/validation/validation.go#L2565-L2605)
- [Kubernetes `release-1.37` PVC `DropDisabledFields`](https://github.com/kubernetes/kubernetes/blob/release-1.37/pkg/api/persistentvolumeclaim/util.go#L35-L55)
- [Gateway API: `ReferenceGrant`](https://gateway-api.sigs.k8s.io/reference/api-types/referencegrant/)
- [CSI `external-snapshotter` `v8.7.1`](https://github.com/kubernetes-csi/external-snapshotter/releases/tag/v8.7.1)
- [CSI `external-provisioner` `v6.4.1` (`getPVCSource`, `getSnapshotSource`, `dataSource`)](https://github.com/kubernetes-csi/external-provisioner/blob/v6.4.1/pkg/controller/controller.go)
- [CSI `csi-driver-host-path` `v1.19.0`](https://github.com/kubernetes-csi/csi-driver-host-path/releases/tag/v1.19.0)
- [AWS EBS CSI Driver snapshot class example & parameters](https://github.com/kubernetes-sigs/aws-ebs-csi-driver/blob/master/docs/parameters.md)
- [GCP Compute Persistent Disk CSI Driver snapshot storage-locations example](https://github.com/kubernetes-sigs/gcp-compute-persistent-disk-csi-driver/blob/master/examples/kubernetes/snapshot/volumesnapshotclass-storage-locations.yaml)
- [Azure Disk CSI Driver parameters](https://github.com/kubernetes-sigs/azuredisk-csi-driver/blob/master/docs/driver-parameters.md)
- [MySQL 8.4 Reference Manual: `mysqldump`](https://dev.mysql.com/doc/refman/8.4/en/mysqldump.html)

## Next Module

Continue to [Module 4.5: Storage Troubleshooting](../module-4.5-troubleshooting/) to learn how to diagnose and fix common storage problems.
