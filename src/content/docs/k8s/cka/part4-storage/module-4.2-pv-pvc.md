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

[Binding](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#binding) between a PVC and a PV is an exclusive one-to-one link recorded in the PV's `spec.claimRef` and the PVC's `spec.volumeName`. A claim requests a minimum capacity, so a 50Gi claim can bind to a 100Gi PV when no smaller match exists. Once bound, the entire 100Gi PV belongs to that single claim; Kubernetes never splits the remaining 50Gi for another claim. For ordinary immediate matching without `volumeName`, the controller tries compatible access-mode sets with **fewer advertised modes** first ([`index.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/index.go#L74-L107), [L150–L175](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/index.go#L150-L175)) and, **within each access-mode set**, prefers an eligible pre-bound volume or otherwise selects the smallest matching available PV ([`FindMatchingVolume`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/component-helpers/storage/volume/pv_helpers.go#L268-L324))—so an available single-mode PV can still win ahead of a pre-bound PV that advertises extra modes unless the PVC also sets `volumeName`.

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

**Pause and predict:** A PVC named `reports` lives in the `frontend` namespace and is already `Bound` to a cluster-scoped PV. A Pod in the `backend` namespace references `claimName: reports`. With the default scheduler, which component rejects the Pod first and what happens to it?

<details>
<summary>Reveal the prediction</summary>

With the default `kube-scheduler` profile, the `VolumeRestrictions` plugin runs before `VolumeBinding` ([`default_plugins.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/apis/config/v1/default_plugins.go#L44-L46)), looks up `reports` inside the Pod's own namespace (`backend`) during `PreFilter`, and rejects scheduling with `persistentvolumeclaim "reports" not found` ([`volume_restrictions.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumerestrictions/volume_restrictions.go#L261-L268); `VolumeBinding` enforces the same lookup at [`volume_binding.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumebinding/volume_binding.go#L304-L359)). The Pod stays `Pending` before a kubelet ever tries to mount it. (Only if a Pod bypasses `kube-scheduler` via `spec.nodeName` does the kubelet hit the missing PVC instead.) A Pod never mounts a PV directly; its PVC must be in the same namespace as the Pod ([Claims As Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#claims-as-volumes)).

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
  accessModes: [ReadWriteMany]
  persistentVolumeReclaimPolicy: Retain # Retain, Delete, or deprecated Recycle
  storageClassName: manual              # Exact match with PVC (or "" for no class)
  mountOptions: [hard, nfsvers=4.1]
  nfs:
    path: /exports/data
    server: nfs-server.example.com
```

In Kubernetes {{exam-version cka}}, [`mountOptions`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#mount-options) are supported for `csi` (including CSI-migrated volume types), `iscsi`, `nfs`, `fc` ([`fc.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/fc/fc.go#L152)), and `local` ([`local.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/local/local.go#L586)). Kubernetes does not validate option syntax at creation time, so a bad mount option fails when a Pod mounts the volume—whereas specifying `mountOptions` on a `StorageClass` whose plugin does not support them fails dynamic provisioning ([StorageClass Mount Options](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#mount-options)). Nodes may also need helper tools such as `/sbin/mount.nfs`.

### Volume modes (`Filesystem` vs `Block`)

[`volumeMode`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#volume-mode) (stable since v1.18) controls the interface presented to a container, not durability: <!-- exam-version-literal: historical 1.18 -->

- **`Filesystem`** (default when omitted) mounts a directory via `volumeMounts`. If a block device is empty, Kubernetes formats a filesystem before the first mount; usable space can be slightly smaller than `resources.requests.storage` because of filesystem metadata overhead.
- **`Block`** ([Raw Block Volume Support](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#raw-block-volume-support)) exposes a raw block device without a filesystem via `volumeDevices` (`devicePath`). It is supported by `csi` (including migrated types), `fc`, `iscsi`, and `local` volumes for workloads such as databases that manage raw storage directly.

PV and PVC `volumeMode` values must agree: omitted defaults to `Filesystem` and binds with `Filesystem`, while `Block` binds only with `Block` ([Binding Block Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#binding-block-volumes), [`CheckVolumeModeMismatches`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/component-helpers/storage/volume/pv_helpers.go#L331-L343)).

### Access modes

[Access modes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes) describe how nodes or Pods may mount a volume:

| Mode | Short | Meaning |
|------|-------|---------|
| `ReadWriteOnce` | `RWO` | Read-write by a **single node**; multiple Pods on that **same node** can still share the volume when the backend allows it. |
| `ReadOnlyMany` | `ROX` | Read-only by **many nodes**. |
| `ReadWriteMany` | `RWX` | Read-write by **many nodes**. |
| `ReadWriteOncePod` | `RWOP` | Read-write by a **single Pod** across the entire cluster; stable since v1.29 and supported for CSI volumes only. <!-- exam-version-literal: historical 1.29 --> |

Four access-mode rules matter in practice on Kubernetes {{exam-version cka}}:

1. **Requested-mode containment:** for ordinary matching (and naming an unreserved PV), the PV must list every mode requested by the PVC ([`CheckAccessModes`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/component-helpers/storage/volume/pv_helpers.go#L346-L359)). A PV advertising `[ReadWriteOnce, ReadWriteMany]` satisfies a PVC asking for `[ReadWriteOnce]`, whereas a PV advertising only `[ReadWriteMany]` will **not** bind to a PVC asking for `[ReadWriteOnce]`. (When a PV's `claimRef` and a PVC's `volumeName` already point to each other, the controller completes that pre-bound link without rerunning `checkVolumeSatisfyClaim`; [`pv_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L454-L462).)
2. **One active mode at a time:** a volume mounts using only one access mode at a time even if the PV advertises several.
3. **Contract, not a filesystem permission lock:** `RWO`, `ROX`, and `RWX` govern matching and attachment, not permissions inside the backend (declaring `ROX` does not make an NFS export read-only by itself). `ReadWriteOncePod` is enforced to one Pod, and API validation forbids combining `RWOP` with any other mode on a PV or PVC ([PV validation](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L2011-L2025), [PVC validation](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L2501-L2515)).
4. **Backend support varies:** supported [PersistentVolume plugins](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#types-of-persistent-volumes) are `csi` (modes depend on the CSI driver; in-tree `awsElasticBlockStore` and `azureDisk` were deprecated in v1.19 and removed in v1.27, `gcePersistentDisk` in v1.28, and `portworxVolume` in v1.36, with cloud block storage now running through CSI), `nfs` (`RWO`, `ROX`, `RWX`), `iscsi` and `fc` (`RWO`, `ROX`), `local` (node-local disk), single-node test-only `hostPath` (`RWO`), and deprecated `flexVolume`. <!-- exam-version-literal: historical 1.19 1.27 1.28 1.36 -->

### `hostPath` vs `local` PersistentVolumes

A [`hostPath`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#types-of-persistent-volumes) PV maps a directory on a node's filesystem. It is **for single-node testing only**—on a multi-node cluster, a recreated Pod can land on a different node unless pinned with `nodeAffinity`. Two caveats apply: `Retain` leaves files on the node for manual cleanup, and the built-in test-only `hostPath` deleter rejects any path outside `/tmp/.+` ([`host_path.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/hostpath/host_path.go#L351-L360)), so `Delete` on `/mnt/data` leaves reclamation `Failed`.

For real node-local disks on a multi-node cluster, use a [`local` PV](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#local) paired with a `StorageClass` using `volumeBindingMode: WaitForFirstConsumer` and `provisioner: kubernetes.io/no-provisioner` (`local` volumes do not support dynamic provisioning). The API server rejects any `local` PV without `spec.nodeAffinity` (`Local volume requires node affinity`, [`validation.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L2221-L2225)). Changing an existing `spec.nodeAffinity` topology constraint requires the alpha `MutablePVNodeAffinity` feature gate (disabled by default in Kubernetes {{exam-version cka}}, except when setting a previously unset `nodeAffinity` or migrating beta-to-GA topology labels; [Updates to node affinity](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#updates-to-node-affinity), [`validation.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L2314-L2319)).

```yaml
# Example local PersistentVolume (verify the node hostname label and disk mount first)
apiVersion: v1
kind: PersistentVolume
metadata:
  name: pv-local
spec:
  capacity:
    storage: 200Gi
  accessModes: [ReadWriteOnce]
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
          values: [worker-node-1]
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
  accessModes: [ReadWriteMany]          # Every listed mode must exist on the PV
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

You can target specific static PVs in two **alternative** ways. Because binding is one-to-one, if two PVCs compete for one PV the winner is not guaranteed by apply order: a losing named claim stays `Pending` with `FailedBinding` (`volume "<name>" already bound to a different claim`, [`pv_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L466-L476)), while a losing selector-only claim reports `no persistent volumes available for this claim and no storage class is set`.

- **Label selector (`spec.selector`):** filters available PVs by `matchLabels` and `matchExpressions` (`In`, `NotIn`, `Exists`, `DoesNotExist`), ANDing every condition ([Selector](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#selector)). A PVC with a non-empty `selector` cannot trigger dynamic provisioning ([Class](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#class-1)).
- **Direct binding (`spec.volumeName`):** requests one PV by name (common when rebinding to a known retained volume). When the named PV has no `claimRef`, the controller runs [`checkVolumeSatisfyClaim`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L260-L303) ([named-volume branch](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L411-L453)), checking deletion timestamp, capacity, `storageClassName`, `volumeAttributesClassName` (optional [`VolumeAttributesClass`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-attributes-classes/) for mutable CSI parameters like IOPS), `volumeMode`, and `accessModes`—and **bypasses `spec.selector` and `nodeAffinity` during binding**. To stop another PVC from claiming the PV before yours arrives, also pre-bind the PV with `spec.claimRef` (`name` and `namespace`, without `uid`; [Reserving a PersistentVolume](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#reserving-a-persistentvolume)).

```yaml
# Option A: bind by label selector (for a PV labeled type=ssd, speed=fast, region=us-east)
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: fast-storage-claim
spec:
  accessModes: [ReadWriteOnce]
  resources: {requests: {storage: 50Gi}}
  storageClassName: ""       # Empty string = no class (manual binding)
  selector:
    matchLabels: {type: ssd, speed: fast}
    matchExpressions: [{key: region, operator: In, values: [us-east, us-west]}]
---
# Option B: bind directly to a separate available PV by name
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: specific-pv-claim
spec:
  accessModes: [ReadWriteOnce]
  resources: {requests: {storage: 10Gi}}
  storageClassName: ""
  volumeName: pv-fast-ssd-b
```

## StorageClasses, Dynamic Provisioning, Expansion, and Data Sources

With [dynamic provisioning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/dynamic-provisioning/#background), a PVC names a [StorageClass](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#storageclass-objects) (or inherits the cluster default), and that class's `provisioner` creates a matching PV on demand.

Four `StorageClass` fields control PV/PVC lifecycle:

- **`provisioner`**: required driver name (for example a CSI driver, or `rancher.io/local-path` on `kind`).
- **`reclaimPolicy`**: `Delete` (default when omitted) or `Retain`; dynamically created PVs inherit this policy ([Reclaim policy](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#reclaim-policy)). A StorageClass's `reclaimPolicy` is immutable and applies only to newly created PVs.
- **`volumeBindingMode`**: controls **when** binding and provisioning happen ([Volume binding mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)):
  - `Immediate` (default) binds or provisions as soon as the PVC is created.
  - `WaitForFirstConsumer` delays ordinary binding and provisioning until `kube-scheduler` picks a node for a consuming Pod and binds the volume during `PreBind` (explicitly pre-bound PV/PVC pairs can still bind without a Pod). **Never set `spec.nodeName` on a Pod using a `WaitForFirstConsumer` PVC**—`nodeName` bypasses `kube-scheduler`, leaving the PVC `Pending` forever. Use `nodeSelector` (`kubernetes.io/hostname`) instead.
- **`allowVolumeExpansion`**: when `true`, users can grow a bound PVC by raising `spec.resources.requests.storage`.

### Omitted `storageClassName` vs `storageClassName: ""`

This distinction is a classic CKA trap ([Class](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#class-1), [`setdefault/admission.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/storage/storageclass/setdefault/admission.go#L86-L120)):

- **Omitted (`nil`):** if `DefaultStorageClass` admission is enabled and a StorageClass carries `storageclass.kubernetes.io/is-default-class: "true"`, Kubernetes assigns that default class (picking the newest if several defaults exist). Since v1.28 ([Retroactive default StorageClass assignment](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#retroactive-default-storageclass-assignment)), adding a default class later also retroactively assigns it to eligible **unbound** PVCs that have `storageClassName` unset, no `volumeName`, and no matching classless PV. <!-- exam-version-literal: historical 1.28 -->
- **Explicit empty string (`storageClassName: ""`):** requests a PV with **no** class, disables dynamic provisioning for that claim, and is never overwritten by the default StorageClass.

Run `kubectl get storageclass` before creating a PVC to see which classes exist and which one is marked `(default)`. On `kind` v0.33.0 with Kubernetes 1.37, the default class is `standard` (`rancher.io/local-path`, `WaitForFirstConsumer`, `Delete`, [kind `const_storage.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/build/nodeimage/const_storage.go#L165-L173)). <!-- exam-version-literal: example 1.37 -->

### Expanding PVCs and recovering from failed expansion

[PVC expansion](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#expanding-persistent-volumes-claims) (stable since v1.24) grows a bound PVC when its StorageClass sets `allowVolumeExpansion: true` and the CSI driver supports it. Kubernetes's Linux resize helper supports **XFS, Ext3, Ext4, and Btrfs** ([`resizefs_linux.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/mount-utils/resizefs_linux.go#L58-L67); exact filesystem and online-resizing support depends on the CSI driver), and filesystem expansion finishes while a Pod uses the PVC in ReadWrite mode ([Resizing a volume containing a file system](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#resizing-a-volume-containing-a-file-system)). Do not edit the PV's `spec.capacity.storage` directly before resizing the PVC, or Kubernetes assumes the volume was already resized externally and skips resizing. Shrinking below `.status.capacity` is unsupported; however, in Kubernetes {{exam-version cka}} you can [recover from a failed expansion](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#recovering-from-failure-when-expanding-volumes) (stable since v1.34 per [Feature Gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/)) by lowering `.spec.resources.requests.storage` to a value still **greater than** `.status.capacity` ([`validation.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L2596-L2623)). <!-- exam-version-literal: historical 1.24 1.34 -->

### Snapshots, cloning, and volume populators

- **[Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#introduction)** (stable since v1.20 per [Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#volume-snapshot-and-restore-volume-from-snapshot-support)) use CRDs (`VolumeSnapshot`, `VolumeSnapshotContent`, `VolumeSnapshotClass`) and work **only with CSI drivers** plus the snapshot controller and `csi-snapshotter`. A new PVC restores from a snapshot via `spec.dataSource`; while a snapshot is in progress, snapshot-source protection postpones deleting the source PVC until the snapshot completes or aborts ([PVC as Snapshot Source Protection](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#persistent-volume-claim-as-snapshot-source-protection)). <!-- exam-version-literal: historical 1.20 -->
- **[CSI Volume Cloning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-pvc-datasource/#introduction)** duplicates an existing bound PVC via `spec.dataSource` (`kind: PersistentVolumeClaim`) in the **same namespace**, with the **same `volumeMode`**, and a size at least as large as the source capacity (CSI dynamic provisioning only; the destination may use a different StorageClass).
- **[Volume populators and cross-namespace data sources](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-populators-and-data-sources/):** `spec.dataSourceRef` supports custom populators (`AnyVolumeDataSource`, stable since v1.33 per [Feature Gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/#AnyVolumeDataSource)). [Cross-namespace data sources](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-populators-and-data-sources/#cross-namespace-data-sources) (`CrossNamespaceVolumeDataSource`, alpha since v1.26 per [Feature Gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/#CrossNamespaceVolumeDataSource)) remain **alpha and disabled by default** in Kubernetes {{exam-version cka}}, requiring the feature gate and a Gateway API `ReferenceGrant`. <!-- exam-version-literal: historical 1.26 1.33 -->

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
   - **`WaitForFirstConsumer` / `WaitForPodScheduled`** ([`emitEventForUnboundDelayBindingClaim`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L307-L328)): do not wait for the PVC to bind before checking the Pod. Create a consuming Pod or inspect its scheduling events immediately (and remove `spec.nodeName` if set).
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

1. **[Storage Object in Use Protection](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#storage-object-in-use-protection):** `kubernetes.io/pvc-protection` holds a deleted PVC in `Terminating` while any scheduled Pod uses it ([`podUsesPVCForDeletion`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/pvcprotection/pvc_protection_controller.go#L457-L471)), and `kubernetes.io/pv-protection` holds a deleted PV while it is still `Bound`.
2. **[PV deletion-protection finalizers](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#persistentvolume-deletion-protection-finalizer)** (stable since v1.33): `external-provisioner.volume.kubernetes.io/finalizer` (CSI) and `kubernetes.io/pv-controller` (dynamically provisioned in-tree; skipped for static in-tree) ensure a `Delete`-policy PV is removed only after backend deletion finishes, whether the PV or PVC is deleted first. <!-- exam-version-literal: historical 1.33 -->
3. **[`Unused` PVC tracking](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#unused-pvc-tracking)** (beta and enabled by default in Kubernetes v1.37): for **`Bound` PVCs without a `deletionTimestamp`**, the PVC protection controller asynchronously sets an `Unused` condition ([`pvc_protection_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/pvcprotection/pvc_protection_controller.go#L271-L281))—`True` (`NoPodsUsingPVC`) when no active Pod references it, and `False` (`PodUsingPVC`) when any active Pod (including `Pending`, excluding `Succeeded`/`Failed` and terminating Pods with no running containers) references it. Because it updates asynchronously and skips unbound or terminating PVCs, treat `Unused` and `lastTransitionTime` as an observation for cleanup audits rather than a lock. <!-- exam-version-literal: historical 1.37 -->

### Recovering a `Retain` volume

When a PVC bound to a `Retain` PV is deleted, the PV enters `Released` with `spec.claimRef` still holding the old PVC's `name`, `namespace`, and **`uid`**. A new PVC with the same name will not bind because its UID differs ([`pv_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L643-L662)).

:::caution[Data Loss and Data Exposure Warning]
- **Before deleting a PVC with valuable data**, check its bound PV's `persistentVolumeReclaimPolicy`: dynamically provisioned PVs default to `Delete`, and editing a `StorageClass` cannot change existing PVs—patch and verify `Retain` on the bound PV first.
- **Never strip `pvc-protection` or `pv-protection` finalizers blindly** on a `Terminating` object; find the Pod or storage controller holding the finalizer first, or you can orphan backend disks or corrupt active writes.
- **Never leave a `Retain` PV unreserved while old data remains on a shared cluster:** if you recreate the PV without `spec.claimRef` or clear `spec.claimRef` to `null` before scrubbing the backing storage, an unrelated pending PVC in another namespace can bind and read the previous tenant's files.
:::

Two supported administrator procedures recover a `Released` PV:

- **Recreate the PV (recommended in [Retain](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#retain)):** delete the old PV object (the backing storage stays intact), inspect or scrub the storage, and create a new PV pointing to it. Whenever retained data remains on a shared cluster, include `spec.claimRef` (`name` and `namespace`, without `uid`) in the recreated PV manifest so no other pending claim can take it before your recovery PVC binds ([Reserving a PersistentVolume](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#reserving-a-persistentvolume)); leave `spec.claimRef` unset for general reuse only after scrubbing the backing storage.
- **Update `claimRef` in place while keeping the reservation** ([Migrate to RWOP](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/change-pv-access-mode-readwriteoncepod/#migrating-existing-persistentvolumes), [Reserving a PersistentVolume](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#reserving-a-persistentvolume)): clear `spec.claimRef.uid` and `resourceVersion` while setting `name` and `namespace` to the intended recovery PVC. The controller returns the PV to `Available` **pre-bound** to that claim ([`pv_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L587-L596)). Clearing `spec.claimRef` completely (`null`) is safe only after scrubbing the backing data or on an isolated single-tenant cluster.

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
<summary>Question 1: A developer creates a PVC in <code>frontend</code>, then mounts the same claim name from a Pod in <code>backend</code>. The PV is cluster-scoped and already bound. Which component rejects the Pod first, and what should you change?</summary>

With the default scheduler profile, `kube-scheduler`'s `VolumeRestrictions` plugin (ahead of `VolumeBinding`) looks up the PVC inside the Pod's own namespace (`backend`) during `PreFilter` and rejects scheduling with `persistentvolumeclaim "<name>" not found`. A cluster-scoped PV cannot be mounted directly across namespaces. Create the Pod in `frontend`, or create a separate PVC in `backend` bound to its own PV.

</details>

<details>
<summary>Question 2: A claim requests 20Gi from three static PVs sized 10Gi, 50Gi, and 100Gi, all with the same class and RWO mode. Which PV does it bind to, and can another claim use the remaining space?</summary>

It binds to the **50Gi** PV because among equivalent unbound PVs in the same compatible access-mode set, Kubernetes picks the smallest PV whose capacity is at least 20Gi (`FindMatchingVolume`; across different mode sets, the immediate-binding controller tries compatible sets with fewer advertised modes first, and within each set prefers an eligible pre-bound PV before the smallest matching available PV). No other claim can use the remaining 30Gi: PV/PVC binding is strictly one-to-one.

</details>

<details>
<summary>Question 3: A PV advertises only <code>ReadWriteMany</code>, and a PVC with the same class and smaller size requests <code>ReadWriteOnce</code>. Does the claim bind?</summary>

No. Kubernetes requires the PV to list **every** access mode requested by the PVC (`CheckAccessModes`). Because `ReadWriteOnce` is not listed in the PV's `spec.accessModes`, the claim stays `Pending` even though `ReadWriteMany` sounds broader.

</details>

<details>
<summary>Question 4: A production PVC is deleted, and its PV shows <code>Released</code> with <code>persistentVolumeReclaimPolicy: Retain</code>. A new claim with the same name remains <code>Pending</code>. What blocks recovery?</summary>

The retained PV's `spec.claimRef` still holds the old PVC's `uid`, so Kubernetes will not bind it to a newly created PVC even with the same name. First decide whether to recover or scrub the backend data. To recover retained data safely on a shared cluster, either delete and recreate the PV with `spec.claimRef` set to the intended recovery PVC's `namespace` and `name` (without `uid`), or update `spec.claimRef` in place to that claim with `uid` cleared, then bind the recovery PVC with `volumeName`. Leaving `spec.claimRef` unset for ordinary unclaimed reuse is safe only after scrubbing the backing storage or on an isolated cluster.

</details>

<details>
<summary>Question 5: A cluster has a default StorageClass. An administrator creates a manual PV with <code>storageClassName: ""</code>, but a developer's PVC omits <code>storageClassName</code> and triggers dynamic provisioning. Why?</summary>

Omitting `storageClassName` (`nil`) lets `DefaultStorageClass` admission (or retroactive defaulting) assign the default StorageClass. Setting `storageClassName: ""` explicitly requests a no-class PV and disables defaulting. Add `storageClassName: ""` to the PVC to bind to the manual no-class PV.

</details>

<details>
<summary>Question 6: You submit a <code>local</code> PV for <code>/mnt/disks/ssd1</code> without <code>spec.nodeAffinity</code>. When does it fail, how do you target <code>worker-node-1</code>, and why can NFS work without it?</summary>

The API server rejects the create request immediately with `Local volume requires node affinity` (`validation.go`). NFS is reachable over the network from multiple nodes, whereas a `local` disk exists on one node. Verify that `worker-node-1` carries the hostname label and add `spec.nodeAffinity`:

```yaml
# Under spec of a local PersistentVolume
nodeAffinity:
  required:
    nodeSelectorTerms:
    - matchExpressions:
      - key: kubernetes.io/hostname
        operator: In
        values: [worker-node-1]
```

Changing an existing `spec.nodeAffinity` topology constraint requires the alpha `MutablePVNodeAffinity` feature gate (disabled by default in Kubernetes {{exam-version cka}}, except when setting an unset field or substituting beta-to-GA topology labels). If that node goes offline, Pods using the bound claim stay `Pending` until the node or disk returns.

</details>

<details>
<summary>Question 7: A team creates a PVC with <code>dataSource</code> referencing a <code>VolumeSnapshot</code>, but the claim stays <code>Pending</code>. The StorageClass uses a legacy non-CSI plugin. What should you check first?</summary>

Check whether the StorageClass uses a **CSI driver** that supports snapshots and whether the VolumeSnapshot CRDs, snapshot controller, and `csi-snapshotter` sidecar are installed. VolumeSnapshots work only with CSI drivers, not legacy plugins.

</details>

<details>
<summary>Question 8: An administrator tries to shrink a 500Gi bound PVC to 100Gi. Why does Kubernetes refuse, and when is lowering <code>spec.resources.requests.storage</code> allowed?</summary>

Kubernetes does not support shrinking a PVC below its current `.status.capacity` because contracting a live filesystem risks data corruption. To move to a smaller disk, provision a smaller PVC, migrate and verify the data, and retire the old volume. Lowering `.spec.resources.requests.storage` is intended for recovering from a **failed expansion**, and API validation allows lowering the request on a bound PVC whenever the new request remains **strictly greater than** `.status.capacity`, without shrinking the underlying volume ([`validation.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L2596-L2623)).

</details>

## Hands-On Exercise

In this exercise, you create a disposable `kind` cluster (`kubedojo-cka42`) running Kubernetes 1.37 and practice static PV/PVC binding, data persistence across Pod replacement, `Unused` PVC tracking, PVC protection and safe `Retain` recovery, dynamic provisioning with `WaitForFirstConsumer`, and four common CKA storage edge cases. <!-- exam-version-literal: example 1.37 -->

### Setup

You need a disposable Docker environment (with no duplicate `kind` Docker networks, which `kind` prunes before creating a cluster), `kind` v0.33.0+, and `kubectl` 1.36–1.38 ([Version Skew Policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl) for Kubernetes 1.37). <!-- exam-version-literal: example 1.36 1.37 1.38 -->

```bash
kind get clusters            # kubedojo-cka42 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-cka42.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-cka42 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

In another terminal, run the export line first. You should see `kubedojo-cka42-control-plane` in `Ready` status.

---

### Task 1: Create a Node-Pinned Static PersistentVolume

**Goal:** Create namespace `pv-lab` and a cluster-scoped `PersistentVolume` named `lab-pv` with `1Gi` capacity, `ReadWriteOnce`, `Retain` reclaim policy, `storageClassName: manual`, label `lab: storage`, `hostPath` `/tmp/lab-pv-data` (`DirectoryOrCreate`), and `spec.nodeAffinity` pinning it to `kubedojo-cka42-control-plane` (so every Pod using this `hostPath` volume lands on the same node, even on a multi-node cluster).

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
metadata: {name: lab-pv, labels: {lab: storage}}
spec:
  capacity: {storage: 1Gi}
  accessModes: [ReadWriteOnce]
  persistentVolumeReclaimPolicy: Retain
  storageClassName: manual
  hostPath: {path: /tmp/lab-pv-data, type: DirectoryOrCreate}
  nodeAffinity:
    required:
      nodeSelectorTerms:
      - matchExpressions: [{key: kubernetes.io/hostname, operator: In, values: [kubedojo-cka42-control-plane]}]
EOF
```

</details>

**Check Task 1:**

```bash
kubectl get pv lab-pv -o jsonpath='{.metadata.name} phase={.status.phase} cap={.spec.capacity.storage} modes={.spec.accessModes[*]} reclaim={.spec.persistentVolumeReclaimPolicy} class={.spec.storageClassName} label={.metadata.labels.lab} path={.spec.hostPath.path}/{.spec.hostPath.type} affinity={.spec.nodeAffinity.required}{"\n"}'
```

Expected output:
`lab-pv phase=Available cap=1Gi modes=ReadWriteOnce reclaim=Retain class=manual label=storage path=/tmp/lab-pv-data/DirectoryOrCreate affinity={"nodeSelectorTerms":[{"matchExpressions":[{"key":"kubernetes.io/hostname","operator":"In","values":["kubedojo-cka42-control-plane"]}]}]}` (only that single expression matching only `kubedojo-cka42-control-plane`).
A wrong result exits non-zero (missing `lab-pv`) or shows a different field such as `reclaim=Delete`, `label=other`, `NotIn`, extra expressions/terms, or another node in `affinity`.

---

### Task 2: Bind a Smaller PVC via Label Selector

**Goal:** In `pv-lab`, create a `PersistentVolumeClaim` named `lab-pvc` requesting `500Mi` with `ReadWriteOnce`, `storageClassName: manual`, and `selector.matchLabels: {lab: storage}`. Confirm `lab-pvc` binds exclusively to `lab-pv` and receives the full `1Gi` capacity.

<details>
<summary>Hint</summary>

Apply `lab-pvc` in `-n pv-lab`, then inspect both `kubectl -n pv-lab get pvc lab-pvc` and `kubectl get pv lab-pv`.

</details>

<details>
<summary>Show solution</summary>

```bash
kubectl -n pv-lab apply -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata: {name: lab-pvc}
spec:
  accessModes: [ReadWriteOnce]
  resources: {requests: {storage: 500Mi}}
  storageClassName: manual
  selector: {matchLabels: {lab: storage}}
EOF
```

</details>

**Check Task 2:**

```bash
kubectl -n pv-lab get pvc lab-pvc -o jsonpath='{.metadata.namespace}/{.metadata.name} phase={.status.phase} req={.spec.resources.requests.storage} cap={.status.capacity.storage} vol={.spec.volumeName} selector={.spec.selector.matchLabels.lab}{"\n"}'
kubectl get pv lab-pv -o jsonpath='{.metadata.name} phase={.status.phase} claim={.spec.claimRef.namespace}/{.spec.claimRef.name}{"\n"}'
```

Expected output:
`pv-lab/lab-pvc phase=Bound req=500Mi cap=1Gi vol=lab-pv selector=storage` followed by `lab-pv phase=Bound claim=pv-lab/lab-pvc`.
A wrong result stays `Pending` (for example a wrong namespace, class, or selector) or prints a different request, missing `selector=storage`, or another `claim`.

---

### Task 3: Persist Data Across Pod Replacement

**Goal:** Run a one-shot Pod `storage-pod` (`busybox:1.36`) in `pv-lab` mounting `lab-pvc` at `/data` that writes `written-by-storage-pod: <UTC timestamp>` to `/data/timestamp.txt` and prints it to stdout. Save that exact line in `TS`, delete `storage-pod`, then create Pod `storage-pod-v2` mounting `lab-pvc` at `/data` that reads `/data/timestamp.txt` without rewriting it and sleeps. Confirm `storage-pod-v2` reads back the exact line in `TS` and that `lab-pvc` reports `Unused=False/PodUsingPVC`.

<details>
<summary>Hint</summary>

Give `storage-pod` `restartPolicy: Never` and `tee /data/timestamp.txt`, wait for `Succeeded`, capture `TS=$(kubectl -n pv-lab logs storage-pod)`, delete `storage-pod`, and start `storage-pod-v2` with `cat /data/timestamp.txt && sleep 3600`.

</details>

<details>
<summary>Show solution</summary>

```bash
kubectl -n pv-lab apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: {name: storage-pod}
spec:
  restartPolicy: Never
  containers: [{name: writer, image: busybox:1.36, command: ['sh', '-c', 'echo "written-by-storage-pod: $(date -u +%Y-%m-%dT%H:%M:%SZ)" | tee /data/timestamp.txt'], volumeMounts: [{name: storage, mountPath: /data}]}]
  volumes: [{name: storage, persistentVolumeClaim: {claimName: lab-pvc}}]
EOF
kubectl -n pv-lab wait --for=jsonpath='{.status.phase}'=Succeeded pod/storage-pod --timeout=120s
TS=$(kubectl -n pv-lab logs storage-pod) && echo "$TS"
kubectl -n pv-lab delete pod storage-pod
kubectl -n pv-lab apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: {name: storage-pod-v2}
spec:
  containers: [{name: reader, image: busybox:1.36, command: ['sh', '-c', 'cat /data/timestamp.txt && sleep 3600'], volumeMounts: [{name: storage, mountPath: /data}]}]
  volumes: [{name: storage, persistentVolumeClaim: {claimName: lab-pvc}}]
EOF
kubectl -n pv-lab wait --for=condition=Ready pod/storage-pod-v2 --timeout=120s
```

</details>

**Check Task 3:**

```bash
kubectl -n pv-lab get pods -o custom-columns='POD:.metadata.name,PHASE:.status.phase,NODE:.spec.nodeName,CLAIM:.spec.volumes[0].persistentVolumeClaim.claimName,CMD:.spec.containers[0].command[*]'
kubectl -n pv-lab get pvc lab-pvc -o jsonpath='pvc={.metadata.name} Unused={.status.conditions[?(@.type=="Unused")].status}/{.status.conditions[?(@.type=="Unused")].reason}{"\n"}'
echo "original: $TS" && kubectl -n pv-lab logs storage-pod-v2 && kubectl -n pv-lab exec storage-pod-v2 -- cat /data/timestamp.txt
```

Expected output (with your captured UTC timestamp):
one row `storage-pod-v2   Running   kubedojo-cka42-control-plane   lab-pvc   sh -c cat /data/timestamp.txt && sleep 3600`, then `pvc=lab-pvc Unused=False/PodUsingPVC`, then `original: <TS>` followed by two lines (`logs` and `cat`) identical to `<TS>` (starting with `written-by-storage-pod: `).
A wrong result still lists `storage-pod`, prints a wrong `CLAIM`, shows `Unused=True/...`, fails when `/data/timestamp.txt` is missing, or prints a blank `original:` or reader lines that differ from `original:`.

---

### Task 4: Observe PVC Protection and Safely Recover a `Retain` Volume

**Goal:** Start deleting `lab-pvc` with `--wait=false` while `storage-pod-v2` is running and confirm `kubernetes.io/pvc-protection` holds it with a `deletionTimestamp`. Delete `storage-pod-v2`, wait for `lab-pvc` to disappear and `lab-pv` to move to `Released`, then patch `lab-pv`'s `spec.claimRef` in place to reserve it for `pv-lab/lab-pvc-recovered` with `uid` and `resourceVersion` cleared. Bind `lab-pvc-recovered` using `volumeName: lab-pv`, mount it in Pod `verify-recovery`, and confirm `/data/timestamp.txt` still matches `TS`.

<details>
<summary>Hint</summary>

After `kubectl -n pv-lab delete pvc lab-pvc --wait=false` and deleting `storage-pod-v2`, wait for `lab-pvc` deletion and `lab-pv` `Released`, then patch `lab-pv` with `{"spec":{"claimRef":{"name":"lab-pvc-recovered","namespace":"pv-lab","uid":null,"resourceVersion":null}}}`.

</details>

<details>
<summary>Show solution</summary>

```bash
kubectl -n pv-lab delete pvc lab-pvc --wait=false
kubectl -n pv-lab get pvc lab-pvc -o jsonpath='finalizers={.metadata.finalizers} deletionTimestamp={.metadata.deletionTimestamp}{"\n"}'
kubectl -n pv-lab delete pod storage-pod-v2
kubectl -n pv-lab wait --for=delete pvc/lab-pvc --timeout=60s
kubectl wait --for=jsonpath='{.status.phase}'=Released pv/lab-pv --timeout=60s
kubectl patch pv lab-pv --type=merge -p '{"spec":{"claimRef":{"name":"lab-pvc-recovered","namespace":"pv-lab","uid":null,"resourceVersion":null}}}'
kubectl wait --for=jsonpath='{.status.phase}'=Available pv/lab-pv --timeout=60s
kubectl -n pv-lab apply -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata: {name: lab-pvc-recovered}
spec: {accessModes: [ReadWriteOnce], resources: {requests: {storage: 500Mi}}, storageClassName: manual, volumeName: lab-pv}
---
apiVersion: v1
kind: Pod
metadata: {name: verify-recovery}
spec:
  containers: [{name: reader, image: busybox:1.36, command: ['sh', '-c', 'cat /data/timestamp.txt && sleep 3600'], volumeMounts: [{name: storage, mountPath: /data}]}]
  volumes: [{name: storage, persistentVolumeClaim: {claimName: lab-pvc-recovered}}]
EOF
kubectl -n pv-lab wait --for=condition=Ready pod/verify-recovery --timeout=120s
```

</details>

**Check Task 4:**

```bash
kubectl -n pv-lab get pvc,pod -o custom-columns='KIND:.kind,NAME:.metadata.name,PHASE:.status.phase,VOL:.spec.volumeName,CLAIM:.spec.volumes[0].persistentVolumeClaim.claimName'
kubectl get pv lab-pv -o jsonpath='pv={.metadata.name} phase={.status.phase} claim={.spec.claimRef.namespace}/{.spec.claimRef.name}{"\n"}'
echo "original: $TS" && kubectl -n pv-lab logs verify-recovery && kubectl -n pv-lab exec verify-recovery -- cat /data/timestamp.txt
```

Expected output (with your captured UTC timestamp):
two rows in `pv-lab` (`PersistentVolumeClaim   lab-pvc-recovered   Bound     lab-pv   <none>` and `Pod   verify-recovery   Running   <none>   lab-pvc-recovered`), then `pv=lab-pv phase=Bound claim=pv-lab/lab-pvc-recovered`, then `original: <TS>` and two lines matching `<TS>` identically.
A wrong result still lists `lab-pvc` or `storage-pod-v2`, shows `CLAIM` as `<none>` (direct `hostPath` mount), leaves `lab-pv` in `Released`, fails when `/data/timestamp.txt` is missing, or shows reader lines that differ from `original:`.

---

### Task 5: Dynamic Provisioning with `WaitForFirstConsumer`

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
metadata: {name: dyn-pvc}
spec: {accessModes: [ReadWriteOnce], resources: {requests: {storage: 100Mi}}}
EOF
kubectl -n pv-lab get pvc dyn-pvc
kubectl -n pv-lab apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: {name: dyn-pod}
spec:
  containers: [{name: app, image: busybox:1.36, command: ['sh', '-c', 'echo dynamic-ok > /work/check.txt && sleep 3600'], volumeMounts: [{name: work, mountPath: /work}]}]
  volumes: [{name: work, persistentVolumeClaim: {claimName: dyn-pvc}}]
EOF
kubectl -n pv-lab wait --for=condition=Ready pod/dyn-pod --timeout=120s
```

</details>

**Check Task 5:**

```bash
kubectl -n pv-lab get pvc dyn-pvc -o jsonpath='pvc={.metadata.namespace}/{.metadata.name} phase={.status.phase} req={.spec.resources.requests.storage} modes={.spec.accessModes[*]} class={.spec.storageClassName} vol={.spec.volumeName}{"\n"}'
kubectl get pv "$(kubectl -n pv-lab get pvc dyn-pvc -o jsonpath='{.spec.volumeName}')" -o jsonpath='pv={.metadata.name} cap={.spec.capacity.storage} class={.spec.storageClassName} reclaim={.spec.persistentVolumeReclaimPolicy} claim={.spec.claimRef.namespace}/{.spec.claimRef.name} phase={.status.phase}{"\n"}'
kubectl -n pv-lab get pod dyn-pod -o jsonpath='pod={.metadata.name} mount={.spec.containers[0].volumeMounts[0].name}:{.spec.containers[0].volumeMounts[0].mountPath} vol={.spec.volumes[0].name}:{.spec.volumes[0].persistentVolumeClaim.claimName}{"\n"}' && kubectl -n pv-lab exec dyn-pod -- cat /work/check.txt
```

Expected output (with the generated `pvc-...` PV name):
`pvc=pv-lab/dyn-pvc phase=Bound req=100Mi modes=ReadWriteOnce class=standard vol=pvc-<id>`, then `pv=pvc-<id> cap=100Mi class=standard reclaim=Delete claim=pv-lab/dyn-pvc phase=Bound`, then `pod=dyn-pod mount=work:/work vol=work:dyn-pvc`, and `dynamic-ok`.
A wrong result shows a different request or mode (such as `req=500Mi`), a non-`standard` class or `Retain` reclaim policy, `/work` backed by another claim, or output other than `dynamic-ok`.

---

### Challenge: Prove Four CKA Storage Edge Cases Live

**Goal:** Prove four frequently tested CKA storage rules on your cluster:
1. **`local` PV validation:** submit a `local` PV (`local-pv-invalid`) without `spec.nodeAffinity` to see the API server reject it (`Local volume requires node affinity`), then create a valid `local` PV (`local-pv-drill`) with `spec.nodeAffinity` targeting `kubedojo-cka42-control-plane` (API validation and `Available` phase only, without mounting `/tmp/local-drill`).
2. **Cross-namespace PVC lookup:** create namespace `pv-other` and Pod `cross-ns-pod` in `pv-other` referencing `claimName: dyn-pvc` (which exists only in `pv-lab`), and observe `kube-scheduler`'s `FailedScheduling` event (`persistentvolumeclaim "dyn-pvc" not found`).
3. **Requested-mode containment:** create no-class PV `mode-pv` (`storageClassName: ""`, `[ReadWriteMany]`, label `drill: mode-mismatch`) and PVC `rwo-mismatch-pvc` (`storageClassName: ""`, `[ReadWriteOnce]`, selector `drill: mode-mismatch`); confirm `rwo-mismatch-pvc` stays `Pending`.
4. **`volumeName` bypasses `selector`:** create no-class PV `named-pv` (`storageClassName: ""`, `[ReadWriteOnce]`, label `tier: silver`) and PVC `named-pvc` (`storageClassName: ""`, `[ReadWriteOnce]`, `volumeName: named-pv`, selector `tier: gold`); confirm `named-pvc` keeps `storageClassName: ""` and binds to `named-pv`.

<details>
<summary>Hint</summary>

Test `local-pv-invalid` first with `kubectl create -f -`, then create namespace `pv-other` and apply all six valid objects (`local-pv-drill`, `mode-pv`, `rwo-mismatch-pvc`, `named-pv`, `named-pvc`, and `cross-ns-pod`).

</details>

<details>
<summary>Show solution</summary>

First confirm the API server rejects a `local` PV without `spec.nodeAffinity`:

```bash
kubectl create -f - <<'EOF'   # Expected error: Local volume requires node affinity
apiVersion: v1
kind: PersistentVolume
metadata: {name: local-pv-invalid}
spec: {capacity: {storage: 1Gi}, accessModes: [ReadWriteOnce], storageClassName: local-storage, local: {path: /tmp/local-drill}}
EOF
```

Now create the five static PV/PVC objects proving `local` affinity, requested-mode containment, and `volumeName` selector bypass:

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: PersistentVolume
metadata: {name: local-pv-drill}
spec: {capacity: {storage: 1Gi}, accessModes: [ReadWriteOnce], persistentVolumeReclaimPolicy: Retain, storageClassName: local-storage, local: {path: /tmp/local-drill}, nodeAffinity: {required: {nodeSelectorTerms: [{matchExpressions: [{key: kubernetes.io/hostname, operator: In, values: [kubedojo-cka42-control-plane]}]}]}}}
---
apiVersion: v1
kind: PersistentVolume
metadata: {name: mode-pv, labels: {drill: mode-mismatch}}
spec: {capacity: {storage: 2Gi}, accessModes: [ReadWriteMany], persistentVolumeReclaimPolicy: Retain, storageClassName: "", hostPath: {path: /tmp/mode-pv-data, type: DirectoryOrCreate}}
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata: {name: rwo-mismatch-pvc, namespace: pv-lab}
spec: {accessModes: [ReadWriteOnce], resources: {requests: {storage: 1Gi}}, storageClassName: "", selector: {matchLabels: {drill: mode-mismatch}}}
---
apiVersion: v1
kind: PersistentVolume
metadata: {name: named-pv, labels: {tier: silver}}
spec: {capacity: {storage: 2Gi}, accessModes: [ReadWriteOnce], persistentVolumeReclaimPolicy: Retain, storageClassName: "", hostPath: {path: /tmp/named-pv-data, type: DirectoryOrCreate}}
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata: {name: named-pvc, namespace: pv-lab}
spec: {accessModes: [ReadWriteOnce], resources: {requests: {storage: 1Gi}}, storageClassName: "", volumeName: named-pv, selector: {matchLabels: {tier: gold}}}
EOF
```

Finally, create namespace `pv-other` and the cross-namespace Pod referencing `dyn-pvc`:

```bash
kubectl create namespace pv-other
kubectl -n pv-other apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: {name: cross-ns-pod}
spec: {containers: [{name: app, image: busybox:1.36, command: [sleep, "3600"], volumeMounts: [{name: data, mountPath: /data}]}], volumes: [{name: data, persistentVolumeClaim: {claimName: dyn-pvc}}]}
EOF
```

</details>

**Check Challenge:**

```bash
kubectl get pv local-pv-drill mode-pv named-pv -o jsonpath='{range .items[*]}{.metadata.name} phase={.status.phase} cap={.spec.capacity.storage} modes={.spec.accessModes[*]} class={.spec.storageClassName} drill={.metadata.labels.drill} tier={.metadata.labels.tier} local={.spec.local.path} affinity={.spec.nodeAffinity.required}{"\n"}{end}'
kubectl -n pv-lab get pvc rwo-mismatch-pvc named-pvc -o custom-columns='NAME:.metadata.name,PHASE:.status.phase,REQ:.spec.resources.requests.storage,MODES:.spec.accessModes[*],CLASS:.spec.storageClassName,VOL:.spec.volumeName,SEL_DRILL:.spec.selector.matchLabels.drill,SEL_TIER:.spec.selector.matchLabels.tier'
kubectl -n pv-other get pod cross-ns-pod -o jsonpath='pod={.metadata.namespace}/{.metadata.name} phase={.status.phase} claim={.spec.volumes[0].persistentVolumeClaim.claimName} uid={.metadata.uid}{"\n"}' && kubectl -n pv-other get events --field-selector "involvedObject.uid=$(kubectl -n pv-other get pod cross-ns-pod -o jsonpath='{.metadata.uid}'),reason=FailedScheduling" -o custom-columns='POD:.involvedObject.name,UID:.involvedObject.uid,REASON:.reason,MESSAGE:.message'
```

Expected output (with the current Pod UID in place of `<POD_UID>`):
- PVs: `local-pv-drill phase=Available cap=1Gi modes=ReadWriteOnce class=local-storage drill= tier= local=/tmp/local-drill affinity={"nodeSelectorTerms":[{"matchExpressions":[{"key":"kubernetes.io/hostname","operator":"In","values":["kubedojo-cka42-control-plane"]}]}]}` (only that single expression), `mode-pv phase=Available cap=2Gi modes=ReadWriteMany class= drill=mode-mismatch tier= local= affinity=`, and `named-pv phase=Bound cap=2Gi modes=ReadWriteOnce class= drill= tier=silver local= affinity=`.
- PVCs: `rwo-mismatch-pvc` (`Pending`, `1Gi`, `ReadWriteOnce`, blank `CLASS`, `SEL_DRILL=mode-mismatch`) and `named-pvc` (`Bound`, `1Gi`, `ReadWriteOnce`, blank `CLASS`, `VOL=named-pv`, `SEL_TIER=gold`).
- Pod & Events: `pod=pv-other/cross-ns-pod phase=Pending claim=dyn-pvc uid=<POD_UID>`, followed by a `FailedScheduling` event with the same `<POD_UID>` containing `persistentvolumeclaim "dyn-pvc" not found`.
A wrong result exits non-zero (missing `cross-ns-pod`), shows blank `local=`, extra terms or a different node in `affinity`, missing `drill=mode-mismatch` on `mode-pv`, a non-empty `CLASS` on `rwo-mismatch-pvc` or `named-pvc`, `tier=gold` on `named-pv`, or no `FailedScheduling` event matching `<POD_UID>`.

---

### Cleanup

```bash
kind delete cluster --name kubedojo-cka42
rm -f "$HOME/kubedojo-cka42.yaml"
```

## Sources

Checked against Kubernetes v1.37 docs (`v1-37.docs.kubernetes.io`), Kubernetes `v1.37.0` source, and `kind` v0.33.0: <!-- exam-version-literal: example 1.37 -->

- Docs: [Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/), [Feature Gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/), [Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/), [Volume Attributes Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-attributes-classes/), [Dynamic Provisioning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/dynamic-provisioning/), [Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/), [CSI Volume Cloning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-pvc-datasource/), [Volume Populators](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-populators-and-data-sources/), [StatefulSets](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/#volume-claim-templates), [Change Reclaim Policy](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/change-pv-reclaim-policy/), [Migrate to RWOP](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/change-pv-access-mode-readwriteoncepod/), [kubectl Version Skew](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl).
- Kubernetes `v1.37.0` source: [`index.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/index.go#L74-L175), [`pv_helpers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/component-helpers/storage/volume/pv_helpers.go#L186-L359), [`pv_controller.go` L260–L476](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L260-L476) & [L587–L662](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L587-L662), [`default_plugins.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/apis/config/v1/default_plugins.go#L44-L46), [`volume_restrictions.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumerestrictions/volume_restrictions.go#L261-L268), [`volume_binding.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumebinding/volume_binding.go#L304-L359), [`host_path.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/hostpath/host_path.go#L351-L360), [`fc.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/fc/fc.go#L152), [`local.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/local/local.go#L586), [`resizefs_linux.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/mount-utils/resizefs_linux.go#L58-L67), [`validation.go` L2011–L2025](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L2011-L2025) / [L2221–L2319](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L2221-L2319) / [L2501–L2515](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L2501-L2515) / [L2596–L2623](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L2596-L2623), [`pvc_protection_controller.go` L271–L281](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/pvcprotection/pvc_protection_controller.go#L271-L281) & [L457–L486](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/pvcprotection/pvc_protection_controller.go#L457-L486), [`setdefault/admission.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/storage/storageclass/setdefault/admission.go#L86-L120).
- [`kind` v0.33.0 `const_storage.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/build/nodeimage/const_storage.go#L165-L173).

## Next Module

Continue to [Module 4.3: StorageClasses & Dynamic Provisioning](../module-4.3-storageclasses/) to learn how to move past manual volume matching and configure automated, policy-driven dynamic provisioning across cloud and local storage backends.
