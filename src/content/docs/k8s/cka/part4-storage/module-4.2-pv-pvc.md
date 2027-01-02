---
title: "Module 4.2: PersistentVolumes & PersistentVolumeClaims"
slug: k8s/cka/part4-storage/module-4.2-pv-pvc
revision_pending: false
sidebar:
  order: 3
lab:
  id: cka-4.2-pv-pvc
  url: https://killercoda.com/kubedojo/scenario/cka-4.2-pv-pvc
  duration: "40 min"
  difficulty: intermediate
  environment: kubernetes
---

> **Complexity**: `[MEDIUM]` - Core storage abstraction
>
> **Time to Complete**: 40-50 minutes
>
> **Prerequisites**: [Module 4.1 (Volumes)](../module-4.1-volumes/), [Module 1.2 (CSI)](../../part1-cluster-architecture/module-1.2-extension-interfaces/)

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Design** storage architectures that decouple storage provisioning from application consumption.
- **Diagnose** volume binding and mounting failures by analyzing access modes, capacity, selectors, namespace scope, Pod scheduling, and StorageClass configuration.
- **Implement** static provisioning with PersistentVolumes and PersistentVolumeClaims, then consume the claim from a Pod across Pod replacement.
- **Evaluate** reclaim policies, finalizers, and the `Unused` PVC condition to choose safer data retention and recovery behavior for production workloads.
- **Compare** filesystem and block volume modes, single-node and multi-node access modes, and static and dynamic provisioning tradeoffs on Kubernetes {{exam-version cka}}.

## Why This Module Matters

Imagine a team moving a reporting service from a single virtual machine into Kubernetes. The container writes reports to `/data` using an `emptyDir` volume—a temporary directory tied to one Pod's lifetime. When a node drains and Kubernetes recreates the Pod on another node, the old Pod disappears and every report vanishes with it.

Storage has a different lifecycle from compute. Pods are meant to be replaced during rollouts, node maintenance, or crashes, whereas database files, uploaded documents, and audit logs must outlive any single Pod. The [Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#introduction) subsystem solves this by separating **how storage is provided** from **how storage is consumed**:

- A **PersistentVolume (PV)** is a cluster-scoped storage resource provided by an administrator or created dynamically by a provisioner.
- A **PersistentVolumeClaim (PVC)** is a namespaced request for storage created by a workload owner.

Think of storage like renting an apartment. The PersistentVolume is the apartment: it has a size, rules, and an owner even when nobody lives there. The PersistentVolumeClaim is the rental application: it states the minimum space, access rules, and class of apartment the tenant needs. The Pod is the tenant who moves in after the application is approved.

On the CKA exam, the YAML is short; the hard part is tracing the exact matching rules between StorageClass, PV, PVC, and Pod instead of assuming Kubernetes will guess a field you left out.

## The PV/PVC Contract

A [PersistentVolume](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#introduction) is **cluster-scoped** (it does not belong to any namespace). It describes real storage backed by a volume plugin such as the Container Storage Interface (CSI, the standard out-of-tree interface for external storage drivers), NFS, Fibre Channel (`fc`), iSCSI, a node-local disk (`local`), or single-node test-only `hostPath`. Its lifecycle is independent of any Pod that mounts it.

A [PersistentVolumeClaim](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#persistentvolumeclaims) is **namespaced**. A workload owner declares how much storage the application needs (`resources.requests.storage`), which access modes it requires (`accessModes`), whether it expects a filesystem or a raw block device (`volumeMode`), which StorageClass it wants (`storageClassName`), and optional label selectors (`selector`) or a specific PV name (`volumeName`).

[Binding](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#binding) between a PVC and a PV is an exclusive one-to-one link recorded in the PV's `spec.claimRef` and the PVC's `spec.volumeName`. A claim requests a minimum capacity, so a 50Gi claim can bind to a 100Gi PV when no smaller match exists; among equivalent available PVs that satisfy the claim, Kubernetes picks the smallest sufficient PV. Once bound, the entire 100Gi PV belongs to that single claim; Kubernetes never splits the remaining 50Gi for another claim.

```mermaid
flowchart TD
    subgraph Admin[Cluster Admin or Provisioner]
        A1[Provides Storage Capacity]
    end
    subgraph Dev[Workload Owner]
        D1[Requests Storage]
    end

    A1 -->|Creates| PV[PersistentVolume<br>100Gi NFS - Cluster-Scoped]
    D1 -->|Creates| PVC[PersistentVolumeClaim<br>50Gi RWX - Namespaced]

    PV <-->|Exclusive 1-to-1 Binding| PVC

    PV -->|Backend Storage| NFS[NFS Server]
    PVC -->|Referenced by Name| Pod[Pod<br>/data]
```

Keep the four storage objects in order:

| Concern | Typical Owner | API Resource |
|---------|---------------|--------------|
| Storage tiers, provisioner driver, and default lifecycle policy | Cluster administrator | `StorageClass` (cluster-scoped) |
| Backing storage capacity and backend details | Cluster administrator or dynamic provisioner | `PersistentVolume` (cluster-scoped) |
| Storage request and access rules in one namespace | Workload owner | `PersistentVolumeClaim` (namespaced) |
| Where the volume is mounted inside containers | Workload owner | `Pod` (namespaced) |

**Pause and predict:** A PVC named `reports` lives in the `frontend` namespace and is already `Bound` to a cluster-scoped PV. A Pod in the `backend` namespace references `claimName: reports`. What happens to the Pod?

<details>
<summary>Reveal the prediction</summary>

`kube-scheduler` looks up `reports` inside the Pod's own namespace (`backend`), fails to find it, and leaves the Pod `Pending` with a `FailedScheduling` event (`persistentvolumeclaim "reports" not found`). A Pod never mounts a cluster-scoped PV directly; its PVC must live in the same namespace as the Pod ([Claims As Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#claims-as-volumes)). To fix this, run the Pod in `frontend` or create a separate PVC in `backend` bound to its own PV.

</details>

## Defining Volumes, Claims, and Binding Rules

### PersistentVolume fields and volume plugins

A [PersistentVolume](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#persistent-volumes) pairs contract fields (`capacity`, `volumeMode`, `accessModes`, `persistentVolumeReclaimPolicy`, `storageClassName`, optional `mountOptions` and `nodeAffinity`) with one backend volume source:

```yaml
# Example NFS-backed PersistentVolume (requires a reachable NFS server)
apiVersion: v1
kind: PersistentVolume
metadata:
  name: pv-nfs-data
  labels:
    type: nfs
    environment: production
spec:
  capacity:
    storage: 100Gi
  volumeMode: Filesystem                # Filesystem (default) or Block
  accessModes:
  - ReadWriteMany
  persistentVolumeReclaimPolicy: Retain # Retain, Delete, or deprecated Recycle
  storageClassName: manual              # Exact match with PVC (or "" for no class)
  mountOptions:
  - hard
  - nfsvers=4.1
  nfs:
    path: /exports/data
    server: nfs-server.example.com
```

In Kubernetes {{exam-version cka}}, [`mountOptions`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#mount-options) are supported for `csi` (including CSI-migrated volume types), `iscsi`, `nfs`, `fc`, and `local`. Kubernetes does not validate option syntax at creation time, so a bad mount option fails when a Pod mounts the volume—whereas specifying `mountOptions` on a `StorageClass` whose plugin does not support them fails dynamic provisioning ([StorageClass Mount Options](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#mount-options)). Nodes may also need helper tools such as `/sbin/mount.nfs`.

### Volume modes (`Filesystem` vs `Block`)

[`volumeMode`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#volume-mode) controls the interface presented to a container, not durability:

- **`Filesystem`** (default when omitted) mounts a directory via `volumeMounts`. If a block device is empty, Kubernetes formats a filesystem before the first mount; usable space can be slightly smaller than `resources.requests.storage` because of filesystem metadata overhead.
- **`Block`** ([Raw Block Volume Support](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#raw-block-volume-support)) exposes a raw block device without a filesystem via `volumeDevices` (`devicePath`). It is supported by `csi` (including migrated types), `fc`, `iscsi`, and `local` volumes for workloads such as databases that manage raw storage directly.

PV and PVC `volumeMode` values must agree: omitted defaults to `Filesystem` and binds with `Filesystem`, while `Block` binds only with `Block` ([Binding Block Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#binding-block-volumes)).

### Access modes

[Access modes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes) describe how nodes or Pods may mount a volume:

| Mode | Short | Meaning |
|------|-------|---------|
| `ReadWriteOnce` | `RWO` | Read-write by a **single node**; multiple Pods on that **same node** can still share the volume when the backend allows it. |
| `ReadOnlyMany` | `ROX` | Read-only by **many nodes**. |
| `ReadWriteMany` | `RWX` | Read-write by **many nodes**. |
| `ReadWriteOncePod` | `RWOP` | Read-write by a **single Pod** across the entire cluster; supported for CSI volumes only. |

Four access-mode rules matter in practice on Kubernetes {{exam-version cka}}:

1. **Requested-mode containment:** the PV must list every access mode requested by the PVC. A PV advertising `[ReadWriteOnce, ReadWriteMany]` satisfies a PVC asking for `[ReadWriteOnce]`, whereas a PV advertising only `[ReadWriteMany]` will **not** bind to a PVC asking for `[ReadWriteOnce]`.
2. **One active mode at a time:** a volume mounts using only one access mode at a time even if the PV advertises several.
3. **Contract, not a filesystem permission lock:** `RWO`, `ROX`, and `RWX` govern matching and attachment, not permissions inside the backend (declaring `ROX` does not make an NFS export read-only by itself). `ReadWriteOncePod` is enforced to one Pod, and API validation forbids combining `RWOP` with any other mode on a PV or PVC.
4. **Backend support varies:** supported [PersistentVolume plugins](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#types-of-persistent-volumes) are `csi` (modes depend on the CSI driver; migrated cloud block disks now run through CSI), `nfs` (`RWO`, `ROX`, `RWX`), `iscsi` and `fc` (`RWO`, `ROX`), `local` (node-local disk), single-node test-only `hostPath` (`RWO`), and deprecated `flexVolume`.

### `hostPath` vs `local` PersistentVolumes

A [`hostPath`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#types-of-persistent-volumes) PV maps a directory on a node's filesystem. It is **for single-node testing only**—on a multi-node cluster, a recreated Pod can land on a different node unless pinned with `nodeAffinity`. Two caveats apply: `Retain` leaves files on the node for manual cleanup, and the built-in test-only `hostPath` deleter rejects any path outside `/tmp/.+`, so `Delete` on `/mnt/data` leaves reclamation `Failed`.

For real node-local disks on a multi-node cluster, use a [`local` PV](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#local) paired with a `StorageClass` using `volumeBindingMode: WaitForFirstConsumer` and `provisioner: kubernetes.io/no-provisioner` (`local` volumes do not support dynamic provisioning). The API server rejects any `local` PV without `spec.nodeAffinity` (`Local volume requires node affinity`), so set `nodeAffinity` when creating the PV ([Updates to node affinity](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#updates-to-node-affinity)).

```yaml
# Example local PersistentVolume (verify the node hostname label and disk mount first)
apiVersion: v1
kind: PersistentVolume
metadata:
  name: pv-local
spec:
  capacity:
    storage: 200Gi
  accessModes:
  - ReadWriteOnce
  persistentVolumeReclaimPolicy: Retain
  storageClassName: local-storage
  local:
    path: /mnt/disks/ssd1
  nodeAffinity: # Required by API validation for local volumes
    required:
      nodeSelectorTerms:
      - matchExpressions:
        - key: kubernetes.io/hostname
          operator: In
          values:
          - worker-node-1
```

The scheduler trusts `nodeAffinity` and cannot check whether `/mnt/disks/ssd1` is actually mounted on `worker-node-1`, so always verify the node label and mount first.

### PersistentVolume phases

A [PersistentVolume phase](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#phase) shows where the volume stands in its lifecycle (with `status.lastPhaseTransitionTime` recording each transition; [Phase transition timestamp](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#phase-transition-timestamp)):

- **`Available`**: free and ready to bind (a brand-new PV starts briefly as `Pending` before becoming `Available`).
- **`Bound`**: exclusively linked to one PVC.
- **`Released`**: its PVC was deleted; the PV still remembers the old `claimRef` and holds the previous data until reclaimed.
- **`Failed`**: automated reclamation (`Delete` or `Recycle`) did not complete.

```mermaid
flowchart LR
    C[PV Created] --> A[Available]
    A -->|PVC Matched & Bound| B[Bound]
    B -->|PVC Deleted| R[Released]
    R -->|Retain / Delete / Recycle| REC[Reclaim Outcome]

    classDef phase fill:#f9f,color:#111,stroke:#333,stroke-width:2px;
    class A,B,R,REC phase;
```

### PersistentVolumeClaim matching rules

A PVC lists the requirements a candidate PV must satisfy ([PersistentVolumeClaims](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#persistentvolumeclaims)):

```yaml
# Example PVC matching pv-nfs-data above
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: data-claim
  namespace: production
spec:
  accessModes:
  - ReadWriteMany                       # Every listed mode must exist on the PV
  volumeMode: Filesystem
  resources:
    requests:
      storage: 50Gi                     # Minimum capacity required
  storageClassName: manual              # Must match the PV's storageClassName
  selector:                             # Static binding only
    matchLabels:
      type: nfs
      environment: production
```

```mermaid
flowchart LR
    subgraph Request[PVC Request]
        R1[50Gi RWO manual]
        R2[50Gi RWX manual]
        R3[50Gi RWO manual]
        R4[50Gi RWO manual]
    end
    subgraph Available[Available PV]
        A1[100Gi RWO manual]
        A2[100Gi RWO manual]
        A3[100Gi RWO fast]
        A4[30Gi RWO manual]
    end
    subgraph Match[Outcome]
        M1[Binds: size, class, mode OK]
        M2[Pending: access mode mismatch]
        M3[Pending: StorageClass mismatch]
        M4[Pending: capacity too small]
    end

    R1 -.-> A1 -.-> M1
    R2 -.-> A2 -.-> M2
    R3 -.-> A3 -.-> M3
    R4 -.-> A4 -.-> M4
```

### Selectors vs direct binding (`volumeName`)

You can target specific static PVs in two **alternative** ways. Because binding is one-to-one, if two PVCs compete for one PV the winner is not guaranteed by apply order: a losing named claim stays `Pending` with `FailedBinding` (`volume "<name>" already bound to a different claim`), while a losing selector-only claim with no storage class reports `no persistent volumes available for this claim and no storage class is set`.

- **Label selector (`spec.selector`):** filters available PVs by `matchLabels` and `matchExpressions` (`In`, `NotIn`, `Exists`, `DoesNotExist`), ANDing every condition ([Selector](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#selector)). A PVC with a non-empty `selector` cannot trigger dynamic provisioning ([Class](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#class-1)).
- **Direct binding (`spec.volumeName`):** requests one PV by name (common when rebinding to a known retained volume). When the named PV has no `claimRef`, Kubernetes still verifies capacity, `storageClassName`, `volumeAttributesClassName` (optional [`VolumeAttributesClass`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-attributes-classes/) for mutable CSI parameters like IOPS), `volumeMode`, and `accessModes`, while **bypassing `spec.selector` and `nodeAffinity` during binding**. To stop another PVC from claiming the PV before yours arrives, also pre-bind the PV with `spec.claimRef` (`name` and `namespace`, without `uid`; [Reserving a PersistentVolume](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#reserving-a-persistentvolume)).

```yaml
# Option A: bind by label selector (for a PV labeled type=ssd, speed=fast, region=us-east)
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: fast-storage-claim
spec:
  accessModes:
  - ReadWriteOnce
  resources:
    requests:
      storage: 50Gi
  storageClassName: ""       # Empty string = no class (manual binding)
  selector:
    matchLabels:
      type: ssd
      speed: fast
    matchExpressions:
    - key: region
      operator: In
      values:
      - us-east
      - us-west
---
# Option B: bind directly to a separate available PV by name
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: specific-pv-claim
spec:
  accessModes:
  - ReadWriteOnce
  resources:
    requests:
      storage: 10Gi
  storageClassName: ""
  volumeName: pv-fast-ssd-b
```

## StorageClasses, Dynamic Provisioning, Expansion, and Snapshots

With [dynamic provisioning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/dynamic-provisioning/#background), a PVC names a [StorageClass](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#storageclass-objects) (or inherits the cluster default), and that class's `provisioner` creates a matching PV on demand.

Four `StorageClass` fields control PV/PVC lifecycle:

- **`provisioner`**: required driver name (for example a CSI driver, or `rancher.io/local-path` on `kind`).
- **`reclaimPolicy`**: `Delete` (default when omitted) or `Retain`; dynamically created PVs inherit this policy ([Reclaim policy](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#reclaim-policy)). A StorageClass's `reclaimPolicy` is immutable and applies only to newly created PVs.
- **`volumeBindingMode`**: controls **when** binding and provisioning happen ([Volume binding mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)):
  - `Immediate` (default) binds or provisions as soon as the PVC is created.
  - `WaitForFirstConsumer` delays ordinary binding and provisioning until `kube-scheduler` picks a node for a consuming Pod (explicitly pre-bound PV/PVC pairs can still bind without a Pod). **Never set `spec.nodeName` on a Pod using a `WaitForFirstConsumer` PVC**—`nodeName` bypasses `kube-scheduler`, leaving the PVC `Pending` forever. Use `nodeSelector` (`kubernetes.io/hostname`) instead.
- **`allowVolumeExpansion`**: when `true`, users can grow a bound PVC by raising `spec.resources.requests.storage`.

### Omitted `storageClassName` vs `storageClassName: ""`

This distinction is a classic CKA trap ([Class](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#class-1)):

- **Omitted (`nil`):** if `DefaultStorageClass` admission is enabled and a StorageClass carries `storageclass.kubernetes.io/is-default-class: "true"`, Kubernetes assigns that default class (picking the newest if several defaults exist). Adding a default class later also [retroactively assigns it](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#retroactive-default-storageclass-assignment) to eligible **unbound** PVCs that have `storageClassName` unset, no `volumeName`, and no matching classless PV.
- **Explicit empty string (`storageClassName: ""`):** requests a PV with **no** class, disables dynamic provisioning for that claim, and is never overwritten by the default StorageClass.

Once `storageClassName` is assigned on a PVC, it is **immutable**—you cannot edit it to `""` afterward. Run `kubectl get storageclass` before creating a PVC to see which classes exist and which one is marked `(default)`. On `kind` v0.33.0 with Kubernetes {{exam-version cka}}, the default class is `standard` (`rancher.io/local-path`, `WaitForFirstConsumer`, `Delete`).

### Expanding PVCs and recovering from failed expansion

[PVC expansion](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#expanding-persistent-volumes-claims) grows a bound PVC when its StorageClass sets `allowVolumeExpansion: true` and the CSI driver supports it. Kubernetes's Linux resize helper supports **XFS, Ext3, Ext4, and Btrfs** (exact filesystem and online-resizing support depends on the CSI driver), and filesystem expansion finishes while a Pod uses the PVC in ReadWrite mode ([Resizing a volume containing a file system](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#resizing-a-volume-containing-a-file-system)). Do not edit the PV's `spec.capacity.storage` directly before resizing the PVC, or Kubernetes assumes the volume was already resized externally and skips resizing. Shrinking below `.status.capacity` is unsupported; however, you can [recover from a failed expansion](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#recovering-from-failure-when-expanding-volumes) by lowering `.spec.resources.requests.storage` to a value still **greater than** `.status.capacity`.

### Snapshots and cloning

- **[Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#introduction)** use CRDs (`VolumeSnapshot`, `VolumeSnapshotContent`, `VolumeSnapshotClass`) and work **only with CSI drivers** plus the snapshot controller and `csi-snapshotter`. A new PVC restores from a snapshot via `spec.dataSource`; while a snapshot is in progress, snapshot-source protection postpones deleting the source PVC until the snapshot completes or aborts ([PVC as Snapshot Source Protection](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#persistent-volume-claim-as-snapshot-source-protection)).
- **[CSI Volume Cloning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-pvc-datasource/#introduction)** duplicates an existing **bound, unused** PVC via `spec.dataSource` (`kind: PersistentVolumeClaim`) in the **same namespace**, with the **same `volumeMode`**, and a size at least as large as the source capacity (CSI dynamic provisioning only; the destination may use a different StorageClass).

## Consuming Claims from Pods and Workloads

A Pod references a PVC under `spec.volumes[].persistentVolumeClaim.claimName` and mounts it via `volumeMounts` (`Filesystem`) or `volumeDevices` (`Block`) ([Claims As Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#claims-as-volumes)). Setting `readOnly: true` on the PVC volume source mounts the filesystem read-only for that Pod even if the PV/PVC uses `RWO` or `RWX`.

```yaml
# Example Pod consuming a PVC
apiVersion: v1
kind: Pod
metadata:
  name: app-with-storage
spec:
  containers:
  - name: app
    image: nginx:1.30
    volumeMounts:
    - name: data
      mountPath: /usr/share/nginx/html
  volumes:
  - name: data
    persistentVolumeClaim:
      claimName: my-claim
      # readOnly: true
```

### Multi-replica workloads: Deployment vs StatefulSet

Multiple Pods in the **same namespace** can reference the same PVC ([A Note on Namespaces](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#a-note-on-namespaces)), so match the workload controller to the storage backend:

- **`ReadWriteOnce` (`RWO`)**: multiple Pods on the **same node** can share the volume when the backend supports it. On a single-attach CSI block disk, a replica scheduled onto a second node fails with a multi-attach error (note that non-attachable backends such as NFS are not fenced across nodes by `RWO` alone, and node-pinned `local` PVs block cross-node scheduling).
- **`ReadWriteMany` (`RWX`)**: replicas across **multiple nodes** can mount and read/write the same shared filesystem concurrently (for example a `Deployment` mounting one `shared-pvc`).
- **[`StatefulSet`](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/#volume-claim-templates) (`volumeClaimTemplates`)**: creates one dedicated PVC per replica (`data-db-0`, `data-db-1`), which is the right model for clustered databases and message brokers.

**Pause and predict:** You deploy three replicas mounting one `ReadWriteOnce` single-attach CSI block PVC. Replica 1 runs on `node-1` and replica 2 schedules onto `node-2`. What happens to replica 2, and would switching to `ReadWriteOncePod` let it attach?

<details>
<summary>Reveal the prediction</summary>

Replica 2 fails to attach the single-attach `RWO` block disk on `node-2` because it is already attached to `node-1`. Switching to `ReadWriteOncePod` makes access **stricter**, not looser: `RWOP` allows only one Pod across the entire cluster, even on the same node. To run writers across multiple nodes, use an `RWX` backend or give each replica its own PVC with a `StatefulSet`.

</details>

## Diagnosing Pending Claims and Mount Failures

Separate storage failures into three layers—**binding**, **scheduling**, and **mounting**—and inspect events before editing manifests:

1. **Binding (`kubectl describe pvc <name> -n <ns>`):**
   - **`WaitForFirstConsumer` / `WaitForPodScheduled`**: do not wait for the PVC to bind before checking the Pod. Create a consuming Pod or inspect its scheduling events immediately (if `spec.nodeName` is set, remove it from the Pod manifest or workload template and replace the Pod).
   - **`FailedBinding` / `VolumeMismatch`**: compare `storageClassName` (omitted vs `""`), `accessModes` (requested-mode containment), `volumeMode`, `resources.requests.storage`, `selector`, and `volumeName` against `kubectl get pv` and `kubectl describe pv <name>`. Remember a `Released` PV keeps its old `claimRef` and will not bind automatically.
   - **`ProvisioningFailed`**: check `kubectl get storageclass` and the provisioner controller logs for missing classes, bad parameters, quota, or driver errors.
2. **Scheduling (`kubectl describe pod <name> -n <ns>`):**
   - **`persistentvolumeclaim "<name>" not found`**: namespace or claim-name mismatch—run `kubectl get pvc -A` to find where the claim lives.
   - **PVC `Bound` but Pod `Pending`**: check node affinity, topology zones, taints, or cordoned nodes (especially for `local` PVs).
3. **Mounting (`ContainerCreating` with `FailedAttachVolume` / `FailedMount`):**
   - Multi-attach errors point to an `RWO` block disk already attached to another node; mount errors point to invalid `mountOptions`, backend permissions, or missing node helpers such as `/sbin/mount.nfs`.

## Reclaim Policy, Protection, and Recovery

A PV's [reclaim policy](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#reclaiming) decides what happens after its PVC is deleted:

| Policy | After PVC Deletion | Typical Use |
|--------|--------------------|-------------|
| `Retain` | PV moves to `Released`; PV object and backend data stay intact for manual action. | Production data, migrations, manual recovery. |
| `Delete` | PV object and backing storage are deleted automatically (default for dynamic PVs unless the StorageClass sets `Retain`). | Disposable data or automated CSI lifecycle. |
| `Recycle` | **Deprecated.** Scrubs all mounted contents (including dotfiles), verifies emptiness, and marks PV `Available`. Only `nfs` and `hostPath` support it in Kubernetes {{exam-version cka}} ([Reclaim Policy](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#reclaim-policy)). | Legacy only; use dynamic provisioning. |

```mermaid
flowchart TD
    A[PVC Deleted] --> B[PV transitions to Released]
    B --> C{Reclaim Policy}
    C -->|Retain| D[Data kept on backend.<br>PV stays Released until admin acts.]
    C -->|Delete| E[Backing storage and PV deleted<br>after finalizers complete.]
```

### Protection finalizers and `Unused` PVC tracking

Kubernetes {{exam-version cka}} protects active storage with three mechanisms:

1. **[Storage Object in Use Protection](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#storage-object-in-use-protection):** `kubernetes.io/pvc-protection` holds a deleted PVC in `Terminating` while any scheduled Pod uses it, and `kubernetes.io/pv-protection` holds a deleted PV while it is still `Bound`.
2. **[PV deletion-protection finalizers](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#persistentvolume-deletion-protection-finalizer):** `external-provisioner.volume.kubernetes.io/finalizer` (CSI) and `kubernetes.io/pv-controller` (dynamically provisioned in-tree) ensure a `Delete`-policy PV is removed only after backend deletion finishes, whether the PV or PVC is deleted first.
3. **[`Unused` PVC tracking](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#unused-pvc-tracking)** (beta and enabled by default in Kubernetes {{exam-version cka}}): for **`Bound` PVCs without a `deletionTimestamp`**, the PVC protection controller asynchronously sets an `Unused` condition—`True` (`NoPodsUsingPVC`) when no active Pod references it, and `False` (`PodUsingPVC`) when any active Pod (including `Pending`, excluding `Succeeded`/`Failed` and terminating Pods with no running containers) references it. Because it updates asynchronously and skips unbound or terminating PVCs, treat `Unused` and `lastTransitionTime` as an observation for cleanup audits rather than a lock.

### Recovering a `Retain` volume

When a PVC bound to a `Retain` PV is deleted, the PV enters `Released` with `spec.claimRef` still holding the old PVC's `name`, `namespace`, and **`uid`**. A new PVC with the same name will not bind because its UID differs.

:::caution[Data Loss and Data Exposure Warning]
- **Before deleting a PVC with valuable data**, check its bound PV's `persistentVolumeReclaimPolicy`: dynamically provisioned PVs default to `Delete`, and editing a `StorageClass` cannot change existing PVs—patch and verify `Retain` on the bound PV first.
- **Never strip `pvc-protection` or `pv-protection` finalizers blindly** on a `Terminating` object; find the Pod or storage controller holding the finalizer first, or you can orphan backend disks or corrupt active writes.
- **Never leave a `Retain` PV unreserved while old data remains on a shared cluster:** if you recreate the PV without `spec.claimRef` or clear `spec.claimRef` to `null` before scrubbing the backing storage, an unrelated pending PVC in another namespace can bind and read the previous tenant's files.
:::

Two supported administrator procedures recover a `Released` PV:

- **Recreate the PV (recommended in [Retain](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#retain)):** delete the old PV object (the backing storage stays intact), inspect or scrub the storage, and create a new PV pointing to it. Whenever retained data remains on a shared cluster, include `spec.claimRef` (`name` and `namespace`, without `uid`) in the recreated PV manifest so no other pending claim can take it before your recovery PVC binds ([Reserving a PersistentVolume](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#reserving-a-persistentvolume)); leave `spec.claimRef` unset for general reuse only after scrubbing the backing storage.
- **Update `claimRef` in place while keeping the reservation** ([Migrate to RWOP](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/change-pv-access-mode-readwriteoncepod/#migrating-existing-persistentvolumes), [Reserving a PersistentVolume](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#reserving-a-persistentvolume)): clear `spec.claimRef.uid` and `resourceVersion` while setting `name` and `namespace` to the intended recovery PVC. The controller returns the PV to `Available` **pre-bound** to that claim. Clearing `spec.claimRef` completely (`null`) is safe only after scrubbing the backing data or on an isolated single-tenant cluster.

```bash
# Preview syntax (--dry-run=client makes no change): reserve in place, or switch a bound PV to Retain
kubectl patch pv PV_NAME --type=merge -p '{"spec":{"claimRef":{"name":"RECOVERY_PVC","namespace":"NAMESPACE_NAME","uid":null,"resourceVersion":null}}}' --dry-run=client -o yaml
kubectl patch pv PV_NAME --type=merge -p '{"spec":{"persistentVolumeReclaimPolicy":"Retain"}}' --dry-run=client -o yaml
```

## Decision Framework

| Decision | Choose | When |
|----------|--------|------|
| Provisioning | Dynamic `StorageClass` | The cluster can create backing storage per claim. |
| Provisioning | Static `PV` (with `storageClassName: ""` or a manual class) | Storage already exists or must be curated manually. |
| Reclaim policy | `Retain` | Data must survive accidental PVC deletion. |
| Reclaim policy | `Delete` | Data is disposable or managed by automated lifecycle. |
| Access mode | `RWO` or `RWOP` | One node (`RWO`) or strictly one Pod (`RWOP`, CSI only) writes. |
| Access mode | `RWX` or `StatefulSet` | Multiple nodes share one filesystem (`RWX`) or each replica needs its own disk (`StatefulSet`). |
| Binding mode | `WaitForFirstConsumer` | Storage is node-local or zone-constrained. |
| Volume mode | `Block` | The application manages a raw block device directly via `volumeDevices`. |

## Quiz

<details>
<summary>Question 1: A claim requests 20Gi from three static PVs sized 10Gi, 50Gi, and 100Gi, all with the same class and RWO mode. Which PV does it bind to, and can another claim use the remaining space?</summary>

It binds to the **50Gi** PV because among equivalent unbound PVs that satisfy the claim, Kubernetes picks the smallest PV whose capacity is at least 20Gi. No other claim can use the remaining 30Gi: PV/PVC binding is strictly one-to-one.

</details>

<details>
<summary>Question 2: A PV advertises only <code>ReadWriteMany</code>, and a PVC with the same class and smaller size requests <code>ReadWriteOnce</code>. Does the claim bind?</summary>

No. Kubernetes requires the PV to list **every** access mode requested by the PVC. Because `ReadWriteOnce` is not listed in the PV's `spec.accessModes`, the claim stays `Pending` even though `ReadWriteMany` sounds broader.

</details>

<details>
<summary>Question 3: A production PVC is deleted, and its PV shows <code>Released</code> with <code>persistentVolumeReclaimPolicy: Retain</code>. A new claim with the same name remains <code>Pending</code>. What blocks recovery?</summary>

The retained PV's `spec.claimRef` still holds the old PVC's `uid`, so Kubernetes will not bind it to a newly created PVC even with the same name. First decide whether to recover or scrub the backend data. To recover retained data safely on a shared cluster, either delete and recreate the PV with `spec.claimRef` set to the intended recovery PVC's `namespace` and `name` (without `uid`), or update `spec.claimRef` in place to that claim with `uid` cleared, then bind the recovery PVC with `volumeName`. Leaving `spec.claimRef` unset for ordinary unclaimed reuse is safe only after scrubbing the backing storage or on an isolated cluster.

</details>

<details>
<summary>Question 4: A cluster has a default StorageClass. An administrator creates a manual PV with <code>storageClassName: ""</code>, but a developer's PVC omits <code>storageClassName</code> and triggers dynamic provisioning. Why, and how do you bind to the manual PV?</summary>

Omitting `storageClassName` (`nil`) lets `DefaultStorageClass` admission (or retroactive defaulting) assign the default StorageClass. Because `spec.storageClassName` is immutable once assigned, Kubernetes rejects editing the existing PVC to `""`. Instead, set `storageClassName: ""` in a new PVC manifest before creating it to bind to the manual no-class PV—and preserve or migrate any data on an existing dynamically bound claim before deleting it, since dynamic PVs usually default to `Delete`.

</details>

<details>
<summary>Question 5: You submit a <code>local</code> PV for <code>/mnt/disks/ssd1</code> without <code>spec.nodeAffinity</code>. When does it fail, how do you target <code>worker-node-1</code>, and why can NFS work without it?</summary>

The API server rejects the create request immediately with `Local volume requires node affinity`. NFS is reachable over the network from multiple nodes, whereas a `local` disk exists on one node. Verify that `worker-node-1` carries the hostname label and disk mount, then create the PV with `spec.nodeAffinity`:

```yaml
# Under spec of a local PersistentVolume
nodeAffinity:
  required:
    nodeSelectorTerms:
    - matchExpressions:
      - key: kubernetes.io/hostname
        operator: In
        values:
        - worker-node-1
```

If that node goes offline, existing Pods on the lost node can be marked `Failed`, and replacement Pods using the bound claim remain `Pending` until a schedulable node satisfies the PV's `nodeAffinity`.

</details>

<details>
<summary>Question 6: A team creates a PVC with <code>dataSource</code> referencing a <code>VolumeSnapshot</code>, but the claim stays <code>Pending</code>. The StorageClass uses a legacy non-CSI plugin. What should you check first?</summary>

Check whether the StorageClass uses a **CSI driver** that supports snapshots and whether the VolumeSnapshot CRDs, snapshot controller, and `csi-snapshotter` sidecar are installed. VolumeSnapshots work only with CSI drivers, not legacy plugins.

</details>

<details>
<summary>Question 7: An administrator tries to shrink a 500Gi bound PVC to 100Gi. Why does Kubernetes refuse, and when is lowering <code>spec.resources.requests.storage</code> allowed?</summary>

Kubernetes does not support shrinking a PVC below its current `.status.capacity` because contracting a live filesystem risks data corruption. To move to a smaller disk, provision a smaller PVC, migrate and verify the data, and retire the old volume. Lowering `.spec.resources.requests.storage` is intended for recovering from a **failed expansion**, and Kubernetes allows lowering the request on a bound PVC whenever the new request remains **strictly greater than** `.status.capacity`, without shrinking the underlying volume.

</details>

## Hands-On Exercise

In this exercise, you create a disposable `kind` cluster (`kubedojo-cka42`) running Kubernetes {{exam-version cka}} and practice static PV/PVC binding, data persistence across Pod replacement, `Unused` PVC tracking, PVC deletion protection, safe `Retain` recovery, dynamic provisioning with `WaitForFirstConsumer`, and cross-namespace PVC diagnosis.

### Setup

You need a disposable Docker environment, `kind` v0.33.0+, and `kubectl` within one minor version of Kubernetes {{exam-version cka}} ([Version Skew Policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl)).

```bash
kind get clusters            # kubedojo-cka42 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-cka42.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-cka42 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

In another terminal, run the export line first. You should see `kubedojo-cka42-control-plane` in `Ready` status.

---

### Task 1: Create a Node-Pinned Static PersistentVolume

**Goal:** Create namespace `pv-lab` and a cluster-scoped `PersistentVolume` named `lab-pv` with `1Gi` capacity, `ReadWriteOnce`, `Retain` reclaim policy, `storageClassName: manual`, label `lab: storage`, `hostPath` `/tmp/lab-pv-data` (`DirectoryOrCreate`), and `spec.nodeAffinity` pinning it to `kubedojo-cka42-control-plane`.

<details>
<summary>Hint</summary>

Create `pv-lab` with `kubectl create namespace pv-lab`, then apply `lab-pv` with `spec.nodeAffinity.required.nodeSelectorTerms[].matchExpressions` matching `kubernetes.io/hostname` `In` `[kubedojo-cka42-control-plane]`.

</details>

<details>
<summary>Show solution</summary>

```bash
kubectl create namespace pv-lab
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: PersistentVolume
metadata:
  name: lab-pv
  labels:
    lab: storage
spec:
  capacity:
    storage: 1Gi
  accessModes:
  - ReadWriteOnce
  persistentVolumeReclaimPolicy: Retain
  storageClassName: manual
  hostPath:
    path: /tmp/lab-pv-data
    type: DirectoryOrCreate
  nodeAffinity:
    required:
      nodeSelectorTerms:
      - matchExpressions:
        - key: kubernetes.io/hostname
          operator: In
          values:
          - kubedojo-cka42-control-plane
EOF
```

</details>

**Check Task 1:**

```bash
kubectl get namespace pv-lab
kubectl get pv lab-pv
kubectl describe pv lab-pv
```

Expected output:
`pv-lab` is `Active`; `lab-pv` shows `CAPACITY 1Gi`, `ACCESS MODES RWO`, `RECLAIM POLICY Retain`, `STATUS Available`, and `STORAGECLASS manual` (if it briefly shows `Pending`, wait a moment and rerun); `describe pv` shows `Labels: lab=storage`, `Source` `HostPath` `/tmp/lab-pv-data` (`DirectoryOrCreate`), and `Node Affinity` requiring `kubernetes.io/hostname` in `[kubedojo-cka42-control-plane]`.
A wrong result reports `NotFound` for `pv-lab` or `lab-pv`, shows a different reclaim policy, label, or path, or requires a different node in `Node Affinity`.

---

### Task 2: Bind a Smaller PVC via Label Selector

**Goal:** In `pv-lab`, create a `PersistentVolumeClaim` named `lab-pvc` requesting `500Mi` with `ReadWriteOnce`, `storageClassName: manual`, and `selector.matchLabels: {lab: storage}`. Confirm `lab-pvc` binds exclusively to `lab-pv` and receives the full `1Gi` capacity.

<details>
<summary>Hint</summary>

Apply `lab-pvc` with `-n pv-lab`, then inspect both `lab-pvc` and `lab-pv`.

</details>

<details>
<summary>Show solution</summary>

```bash
kubectl -n pv-lab apply -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: lab-pvc
spec:
  accessModes:
  - ReadWriteOnce
  resources:
    requests:
      storage: 500Mi
  storageClassName: manual
  selector:
    matchLabels:
      lab: storage
EOF
```

</details>

**Check Task 2:**

```bash
kubectl -n pv-lab get pvc lab-pvc
kubectl get pv lab-pv
```

Expected output:
`lab-pvc` shows `STATUS Bound`, `VOLUME lab-pv`, `CAPACITY 1Gi`, `ACCESS MODES RWO`, and `STORAGECLASS manual`; `lab-pv` shows `STATUS Bound` and `CLAIM pv-lab/lab-pvc`.
A wrong result leaves `lab-pvc` `Pending` (wrong class, mode, size, or selector) or returns `NotFound` in `pv-lab` while `kubectl get pv lab-pv` shows `lab-pv` bound to a claim in another namespace under `CLAIM`.

---

### Task 3: Persist Data Across Pod Replacement

**Goal:** Run a one-shot Pod `storage-pod` (`busybox:1.36`) in `pv-lab` mounting `lab-pvc` at `/data` that writes `written-by-storage-pod: <UTC timestamp>` to `/data/timestamp.txt` and prints it to stdout. Save that line in `TS` (stay in this terminal through Task 5, or copy `TS` before switching terminals), delete `storage-pod`, then create Pod `storage-pod-v2` mounting `lab-pvc` at `/data` that reads `/data/timestamp.txt` without overwriting it and stays running. Confirm `storage-pod-v2` reads back the exact line in `TS` and `lab-pvc` reports `Unused` `False`.

<details>
<summary>Hint</summary>

Give `storage-pod` `restartPolicy: Never` and `tee /data/timestamp.txt`, wait for `Succeeded`, capture `TS=$(kubectl -n pv-lab logs storage-pod)`, delete `storage-pod`, and start `storage-pod-v2` with a command that prints `/data/timestamp.txt` and sleeps.

</details>

<details>
<summary>Show solution</summary>

```bash
kubectl -n pv-lab apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: storage-pod
spec:
  restartPolicy: Never
  containers:
  - name: writer
    image: busybox:1.36
    command:
    - sh
    - -c
    - 'echo "written-by-storage-pod: $(date -u +%Y-%m-%dT%H:%M:%SZ)" | tee /data/timestamp.txt'
    volumeMounts:
    - name: storage
      mountPath: /data
  volumes:
  - name: storage
    persistentVolumeClaim:
      claimName: lab-pvc
EOF
kubectl -n pv-lab wait --for=jsonpath='{.status.phase}'=Succeeded pod/storage-pod --timeout=120s
TS=$(kubectl -n pv-lab logs storage-pod) && echo "$TS"
kubectl -n pv-lab delete pod storage-pod
kubectl -n pv-lab apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: storage-pod-v2
spec:
  containers:
  - name: reader
    image: busybox:1.36
    command:
    - sh
    - -c
    - 'cat /data/timestamp.txt && sleep 3600'
    volumeMounts:
    - name: storage
      mountPath: /data
  volumes:
  - name: storage
    persistentVolumeClaim:
      claimName: lab-pvc
EOF
kubectl -n pv-lab wait --for=condition=Ready pod/storage-pod-v2 --timeout=120s
```

</details>

**Check Task 3:**

```bash
kubectl -n pv-lab get pods -o wide
kubectl -n pv-lab describe pvc lab-pvc
echo "original: $TS" && kubectl -n pv-lab logs storage-pod-v2 && kubectl -n pv-lab exec storage-pod-v2 -- cat /data/timestamp.txt
```

Expected output (with your captured UTC timestamp):
only `storage-pod-v2` appears as `Running` on `kubedojo-cka42-control-plane`; `describe pvc lab-pvc` shows `Used By: storage-pod-v2` and, under `Conditions`, `Unused` with status `False` and reason `PodUsingPVC` (because `Unused` updates asynchronously, wait a few seconds and rerun if it briefly shows `True`); the third command prints `original: <TS>` followed by two matching lines (`logs` and `/data/timestamp.txt`). Any equivalent reader command (for example using `args` or a different sleep duration) is valid as long as `storage-pod-v2` stays `Running` and reads `/data/timestamp.txt` without overwriting it.
A wrong result still lists `storage-pod`, shows `Used By: <none>` or `Unused` staying `True` after waiting, fails when `/data/timestamp.txt` is missing, or prints a blank `original:` or reader lines that differ from `original:`.

---

### Task 4: Observe PVC Protection Hold Deletion

**Goal:** Request deletion of `lab-pvc` with `--wait=false` while `storage-pod-v2` is still running, and confirm `kubernetes.io/pvc-protection` holds `lab-pvc` in `Terminating` rather than deleting it.

<details>
<summary>Hint</summary>

Run `kubectl -n pv-lab delete pvc lab-pvc --wait=false`, then inspect `lab-pvc` before deleting `storage-pod-v2`.

</details>

<details>
<summary>Show solution</summary>

```bash
kubectl -n pv-lab delete pvc lab-pvc --wait=false
```

</details>

**Check Task 4:**

```bash
kubectl -n pv-lab get pvc lab-pvc
kubectl -n pv-lab describe pvc lab-pvc
```

Expected output:
`get pvc` shows `lab-pvc` with `STATUS Terminating`; `describe pvc` shows `Finalizers: [kubernetes.io/pvc-protection]`, `Status: Terminating`, and `Used By: storage-pod-v2`.
A wrong result reports `NotFound` (no running Pod held the claim) or still shows `STATUS Bound` (deletion was not requested).

---

### Task 5: Recover a `Released` `Retain` Volume Safely

**Goal:** Delete `storage-pod-v2` so `lab-pvc` finishes deleting and `lab-pv` moves to `Released`. Patch `lab-pv`'s `spec.claimRef` in place to reserve it for `pv-lab/lab-pvc-recovered` with `uid` and `resourceVersion` cleared, bind `lab-pvc-recovered` using `volumeName: lab-pv`, mount it in Pod `verify-recovery`, and confirm `/data/timestamp.txt` still matches `TS`.

<details>
<summary>Hint</summary>

Delete `storage-pod-v2`, wait for `lab-pvc` to disappear and `lab-pv` to reach `Released`, patch `lab-pv` with `{"spec":{"claimRef":{"name":"lab-pvc-recovered","namespace":"pv-lab","uid":null,"resourceVersion":null}}}`, then apply `lab-pvc-recovered` and `verify-recovery`.

</details>

<details>
<summary>Show solution</summary>

```bash
kubectl -n pv-lab delete pod storage-pod-v2
kubectl -n pv-lab wait --for=delete pvc/lab-pvc --timeout=60s
kubectl wait --for=jsonpath='{.status.phase}'=Released pv/lab-pv --timeout=60s
kubectl patch pv lab-pv --type=merge -p '{"spec":{"claimRef":{"name":"lab-pvc-recovered","namespace":"pv-lab","uid":null,"resourceVersion":null}}}'
kubectl wait --for=jsonpath='{.status.phase}'=Available pv/lab-pv --timeout=60s
kubectl -n pv-lab apply -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: lab-pvc-recovered
spec:
  accessModes:
  - ReadWriteOnce
  resources:
    requests:
      storage: 500Mi
  storageClassName: manual
  volumeName: lab-pv
---
apiVersion: v1
kind: Pod
metadata:
  name: verify-recovery
spec:
  containers:
  - name: reader
    image: busybox:1.36
    command:
    - sh
    - -c
    - 'cat /data/timestamp.txt && sleep 3600'
    volumeMounts:
    - name: storage
      mountPath: /data
  volumes:
  - name: storage
    persistentVolumeClaim:
      claimName: lab-pvc-recovered
EOF
kubectl -n pv-lab wait --for=condition=Ready pod/verify-recovery --timeout=120s
```

</details>

**Check Task 5:**

```bash
kubectl -n pv-lab get pvc,pod
kubectl get pv lab-pv
echo "original: $TS" && kubectl -n pv-lab logs verify-recovery && kubectl -n pv-lab exec verify-recovery -- cat /data/timestamp.txt
```

Expected output (with your captured UTC timestamp):
`pv-lab` lists only `persistentvolumeclaim/lab-pvc-recovered` (`Bound`, `VOLUME lab-pv`) and `pod/verify-recovery` (`Running`); `lab-pv` shows `STATUS Bound` and `CLAIM pv-lab/lab-pvc-recovered`; the third command prints `original: <TS>` followed by two matching lines (`logs` and `/data/timestamp.txt`).
A wrong result still lists `lab-pvc` or `storage-pod-v2`, leaves `lab-pv` in `Released`, fails when `/data/timestamp.txt` is missing, or prints reader lines that differ from `original:`.

---

### Task 6: Dynamic Provisioning with `WaitForFirstConsumer`

**Goal:** Inspect the cluster's default `standard` StorageClass (`WaitForFirstConsumer`, `Delete`). Create PVC `dyn-pvc` in `pv-lab` requesting `100Mi` with `ReadWriteOnce` and **omit `storageClassName`** so `DefaultStorageClass` assigns `standard` while `dyn-pvc` waits in `Pending`. Then create Pod `dyn-pod` (`busybox:1.36`) mounting `dyn-pvc` at `/work` and writing `dynamic-ok` to `/work/check.txt`, and verify the dynamically provisioned `Delete`-policy PV binds.

<details>
<summary>Hint</summary>

Run `kubectl get storageclass`, apply `dyn-pvc` without `storageClassName` (check `kubectl -n pv-lab describe pvc dyn-pvc` to see `WaitForFirstConsumer`), then apply `dyn-pod` and wait until it is `Ready`.

</details>

<details>
<summary>Show solution</summary>

```bash
kubectl get storageclass
kubectl -n pv-lab apply -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: dyn-pvc
spec:
  accessModes:
  - ReadWriteOnce
  resources:
    requests:
      storage: 100Mi
EOF
kubectl -n pv-lab get pvc dyn-pvc
kubectl -n pv-lab apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: dyn-pod
spec:
  containers:
  - name: app
    image: busybox:1.36
    command:
    - sh
    - -c
    - 'echo dynamic-ok > /work/check.txt && sleep 3600'
    volumeMounts:
    - name: work
      mountPath: /work
  volumes:
  - name: work
    persistentVolumeClaim:
      claimName: dyn-pvc
EOF
kubectl -n pv-lab wait --for=condition=Ready pod/dyn-pod --timeout=120s
```

</details>

**Check Task 6:**

```bash
kubectl -n pv-lab get pvc dyn-pvc
kubectl get pv
kubectl -n pv-lab exec dyn-pod -- cat /work/check.txt
```

Expected output:
`dyn-pvc` shows `STATUS Bound`, `VOLUME pvc-<id>`, `CAPACITY 100Mi`, `ACCESS MODES RWO`, and `STORAGECLASS standard`; `kubectl get pv` lists that `pvc-<id>` PV with `CAPACITY 100Mi`, `RECLAIM POLICY Delete`, `STATUS Bound`, `CLAIM pv-lab/dyn-pvc`, and `STORAGECLASS standard`; `cat /work/check.txt` prints `dynamic-ok`. (Any matching internal volume and mount name linking `dyn-pvc` to `/work` in `dyn-pod` is valid—`work` in the solution is an example.)
A wrong result leaves `dyn-pvc` `Pending` (for example `dyn-pod` did not mount `dyn-pvc`), shows a different size or class, shows `Retain` instead of `Delete`, or prints something other than `dynamic-ok`.

---

### Challenge: Diagnose a Cross-Namespace PVC Failure

**Goal:** Create namespace `pv-other` and Pod `cross-ns-pod` in `pv-other` referencing `claimName: dyn-pvc` (which exists only in `pv-lab`). Confirm `cross-ns-pod` stays `Pending` and find `kube-scheduler`'s `FailedScheduling` event showing that PVCs are namespaced.

<details>
<summary>Hint</summary>

Create namespace `pv-other`, apply `cross-ns-pod` with `-n pv-other` referencing `claimName: dyn-pvc`, then run `kubectl -n pv-other describe pod cross-ns-pod` and check the `Events` section.

</details>

<details>
<summary>Show solution</summary>

```bash
kubectl create namespace pv-other
kubectl -n pv-other apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: cross-ns-pod
spec:
  containers:
  - name: app
    image: busybox:1.36
    command:
    - sleep
    - "3600"
    volumeMounts:
    - name: data
      mountPath: /data
  volumes:
  - name: data
    persistentVolumeClaim:
      claimName: dyn-pvc
EOF
```

</details>

**Check Challenge:**

```bash
kubectl -n pv-other get pod cross-ns-pod
kubectl -n pv-other describe pod cross-ns-pod
```

Expected output:
`get pod` shows `cross-ns-pod` in `Pending` status; `describe pod` shows a `PersistentVolumeClaim` volume with `ClaimName: dyn-pvc` and a `FailedScheduling` event containing `persistentvolumeclaim "dyn-pvc" not found` (if `Events` is still empty right after creation, wait a few seconds and rerun).
A wrong result reports `NotFound`, shows a different `ClaimName`, shows `Running` (the Pod was created in `pv-lab` instead of `pv-other`), or shows no `FailedScheduling` event for `dyn-pvc` after waiting.

---

### Cleanup

```bash
kind delete cluster --name kubedojo-cka42
rm -f "$HOME/kubedojo-cka42.yaml"
```

## Sources

Checked against Kubernetes v1.37 docs (`v1-37.docs.kubernetes.io`), Kubernetes `v1.37.0` source, and `kind` v0.33.0: <!-- exam-version-literal: example 1.37 -->

- Docs: [Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/), [Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/), [Volume Attributes Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-attributes-classes/), [Dynamic Provisioning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/dynamic-provisioning/), [Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/), [CSI Volume Cloning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-pvc-datasource/), [Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase), [StatefulSets](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/#volume-claim-templates), [Change Reclaim Policy](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/change-pv-reclaim-policy/), [Migrate to RWOP](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/change-pv-access-mode-readwriteoncepod/), [kubectl Version Skew](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl).
- Kubernetes `v1.37.0` source: [`pv_helpers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/component-helpers/storage/volume/pv_helpers.go#L186-L359), [`pv_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L260-L476), [`host_path.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/hostpath/host_path.go#L351-L360), [`fc.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/fc/fc.go#L152), [`local.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/local/local.go#L586), [`resizefs_linux.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/mount-utils/resizefs_linux.go#L58-L67), [`validation.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L2011-L2623), [`pvc_protection_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/pvcprotection/pvc_protection_controller.go#L271-L486), [`setdefault/admission.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/storage/storageclass/setdefault/admission.go#L86-L120).
- [`kind` v0.33.0 `const_storage.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/build/nodeimage/const_storage.go#L165-L173).

## Next Module

Continue to [Module 4.3: StorageClasses & Dynamic Provisioning](../module-4.3-storageclasses/) to learn how to move past manual volume matching and configure automated, policy-driven dynamic provisioning across cloud and local storage backends.
