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

Hypothetical scenario: a team migrates a reporting service from a single virtual machine into Kubernetes. The container writes reports to `/data` using an `emptyDir` volume (a temporary directory tied to one Pod's lifetime). When a node drains and Kubernetes recreates the Pod on another node, the old Pod sandbox disappears and every report vanishes with it.

Storage has a different lifecycle from compute. Pods are meant to be replaced during rollouts, node maintenance, or crashes, whereas database files, uploaded documents, and audit logs must outlive any single Pod. The [Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#introduction) subsystem solves this by separating **how storage is provided** from **how storage is consumed** using two API objects:

- A **PersistentVolume (PV)** is a cluster-scoped storage resource provisioned by an administrator or dynamically by a provisioner.
- A **PersistentVolumeClaim (PVC)** is a namespaced request for storage created by a workload owner.

Think of storage like renting an apartment. The PersistentVolume is the apartment: it has a size, rules, and an owner even when nobody lives there. The PersistentVolumeClaim is the rental application: it states the minimum space, access rules, and class of apartment the tenant needs. The Pod is the tenant who moves in after the application is approved.

Lesson advice. On the CKA exam, the YAML is short, and the hard part is tracing the exact matching rules between StorageClass, PV, PVC, and Pod without assuming Kubernetes will guess a field you omitted.

## The PV/PVC Contract

A [PersistentVolume](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#introduction) is a **cluster-scoped** object (it does not belong to any namespace). It describes real storage backed by a volume plugin such as the Container Storage Interface (CSI, the standard out-of-tree plugin interface for external storage drivers), Network File System (NFS), Fibre Channel (FC), iSCSI, a node-local disk (`local`), or single-node testing `hostPath`. Its lifecycle is independent of any single Pod that mounts it.

A [PersistentVolumeClaim](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#persistentvolumeclaims) is a **namespaced** object. A workload owner declares how much storage the application needs (`resources.requests.storage`), which access modes it requires (`accessModes`), whether it expects a filesystem or a raw block device (`volumeMode`), which StorageClass it wants (`storageClassName`), and optional label selectors (`selector`) or a specific PV name (`volumeName`).

[Binding](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#binding) between a PVC and a PV is an exclusive one-to-one mapping recorded through the PV's `spec.claimRef` field and the PVC's `spec.volumeName` field. A claim requests a minimum capacity, so a 50Gi claim can bind to a 100Gi PV when no smaller matching PV is available. Once bound, that entire 100Gi PV belongs to that one claim; Kubernetes never splits the remaining 50Gi for another claim. For ordinary unbound matching without `volumeName`, the controller checks pre-bound matches first, then tries compatible access-mode sets with **fewer advertised modes** first ([`index.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/index.go#L150-L168)), and picks the smallest matching PV within that set ([`FindMatchingVolume`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/component-helpers/storage/volume/pv_helpers.go#L186-L327)).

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

The responsibility split stays clear across the object chain:

| Concern | Typical Owner | API Resource |
|---------|---------------|--------------|
| What storage capacity and backend exist | Cluster administrator or dynamic provisioner | `PersistentVolume` (cluster-scoped) |
| Storage tiers, provisioner driver, and default lifecycle policy | Cluster administrator | `StorageClass` (cluster-scoped) |
| How much storage and which access mode an app needs | Workload owner | `PersistentVolumeClaim` (namespaced) |
| Where the storage is mounted inside containers | Workload owner | `Pod` (namespaced) |

Keep the four objects in order when reading a storage setup: a `StorageClass` defines policy and dynamic provisioning, a `PersistentVolume` represents the backing capacity, a `PersistentVolumeClaim` reserves one PV in a namespace, and a `Pod` mounts the PVC by name.

```text
+-------------------+      +-------------------+      +-------------------+
| StorageClass      | ---> | PersistentVolume  | ---> | Backend storage   |
| driver + policy   |      | capacity + modes  |      | CSI, NFS, local   |
+-------------------+      +-------------------+      +-------------------+
          ^                         ^
          |                         |
+-------------------+      +-------------------+
| PersistentVolume  | ---> | Pod volume mount  |
| Claim (namespaced)|      | container path    |
+-------------------+      +-------------------+
```

**Pause and predict:** a PVC named `reports` exists in the `frontend` namespace and is already `Bound` to a cluster-scoped PV. A Pod in the `backend` namespace references `claimName: reports`. With the default scheduler, which component rejects the Pod first and what happens to the Pod?

<details>
<summary>Reveal the prediction</summary>

With the default `kube-scheduler` profile, the `VolumeRestrictions` plugin runs before `VolumeBinding` ([`default_plugins.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/apis/config/v1/default_plugins.go#L44-L46)), looks up `reports` inside the Pod's own namespace (`backend`) during `PreFilter`, and rejects scheduling first with `persistentvolumeclaim "reports" not found` ([`volume_restrictions.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumerestrictions/volume_restrictions.go#L261-L268); `VolumeBinding` enforces the same lookup at [`volume_binding.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumebinding/volume_binding.go#L304-L359)). The Pod stays `Pending` before a kubelet ever tries to mount it. (If a Pod bypasses `kube-scheduler` by setting `spec.nodeName` directly, or uses a custom scheduler profile without those volume plugins, the kubelet encounters the missing PVC during volume setup instead.) A Pod cannot reference a PV directly; its PVC must live in the same namespace as the Pod ([Claims As Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#claims-as-volumes)).

</details>

## Defining Volumes, Claims, and Binding Rules

### PersistentVolume fields and volume plugins

A [PersistentVolume specification](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#persistent-volumes) combines contract fields (`capacity`, `volumeMode`, `accessModes`, `persistentVolumeReclaimPolicy`, `storageClassName`, optional `mountOptions` and `nodeAffinity`) with exactly one backend volume source. The example manifest below illustrates an NFS-backed PV (replace `nfs-server.example.com` and `/exports/data` with a reachable NFS export if adapting it):

```yaml
# Example manifest (not run in kind; requires a reachable NFS server)
apiVersion: v1
kind: PersistentVolume
metadata:
  name: pv-nfs-data
  labels:
    type: nfs
    environment: production
spec:
  capacity:
    storage: 100Gi                      # Total volume capacity
  volumeMode: Filesystem                # Filesystem (default) or Block
  accessModes:
    - ReadWriteMany                     # Modes advertised by this PV
  persistentVolumeReclaimPolicy: Retain # Retain, Delete, or deprecated Recycle
  storageClassName: manual              # Exact match with PVC (or "" for no class)
  mountOptions:
    - hard
    - nfsvers=4.1
  nfs:                                  # Backend-specific section
    path: /exports/data
    server: nfs-server.example.com
```

Three rules apply to `mountOptions` ([Mount Options](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#mount-options), [StorageClass Mount Options](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#mount-options)):

- In Kubernetes {{exam-version cka}}, `mountOptions` are supported for `csi` (including CSI-migrated volume types), `iscsi`, `nfs`, `fc` ([`fc.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/fc/fc.go#L152)), and `local` ([`local.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/local/local.go#L586)).
- Kubernetes does not validate individual option syntax when you create a PV or StorageClass, so an invalid mount option fails when a Pod mounts the volume; however, if a `StorageClass`'s volume plugin does not support `mountOptions` at all, dynamic provisioning itself fails.
- Helper tools on the node (such as `/sbin/mount.nfs` for NFS) may be required to mount the volume.

### Volume modes (`Filesystem` vs `Block`)

[`volumeMode`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#volume-mode) (stable since Kubernetes v1.18) controls the interface presented to a container, not durability: <!-- exam-version-literal: historical 1.18 -->

- `Filesystem` (the default when omitted) mounts a directory inside the container via `volumeMounts`. If a block device is empty, Kubernetes formats a filesystem on it before the first mount. For filesystem volumes, `resources.requests.storage` is the outer allocated size; usable space can be slightly smaller due to filesystem metadata overhead (especially on XFS).
- `Block` ([Raw Block Volume Support](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#raw-block-volume-support)) exposes a raw block device without a filesystem layer via `volumeDevices` (`devicePath`) instead of `volumeMounts`. It is supported by `csi` (including supported migrated types), `fc`, `iscsi`, and `local` volumes for workloads such as databases that manage raw devices directly.

A PV and PVC must have compatible `volumeMode` values to bind: an omitted `volumeMode` defaults to `Filesystem`, so `Filesystem` and omitted bind with each other, whereas `Block` binds only with `Block` ([Binding Block Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#binding-block-volumes), [`CheckVolumeModeMismatches`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/component-helpers/storage/volume/pv_helpers.go#L331-L343)).

### Access modes

[Access modes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes) describe how nodes or Pods may mount a volume:

| Mode | CLI Abbreviation | Meaning |
|------|------------------|---------|
| `ReadWriteOnce` | `RWO` | Read-write by a **single node**; multiple Pods on that **same node** can still read and write the volume when the backend allows it. |
| `ReadOnlyMany` | `ROX` | Read-only by **many nodes**. |
| `ReadWriteMany` | `RWX` | Read-write by **many nodes**. |
| `ReadWriteOncePod` | `RWOP` | Read-write by a **single Pod** across the whole cluster; stable since v1.29 and supported for CSI volumes only. <!-- exam-version-literal: historical 1.29 --> |

Keep four Kubernetes {{exam-version cka}} access-mode rules in mind:

1. **Requested-mode containment:** for ordinary matching (and naming an unreserved PV), the PV must list every access mode requested by the PVC ([`CheckAccessModes`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/component-helpers/storage/volume/pv_helpers.go#L346-L359)). A PV advertising `[ReadWriteOnce, ReadWriteMany]` satisfies a PVC requesting `[ReadWriteOnce]`, whereas a PV advertising only `[ReadWriteMany]` will **not** bind to a PVC requesting `[ReadWriteOnce]`. (When a PV's `spec.claimRef` and a PVC's `spec.volumeName` already point mutually to each other, the controller completes that pre-bound link without rerunning `checkVolumeSatisfyClaim`; [`pv_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L454-L462).)
2. **One active mode at a time:** a volume can be mounted using only one access mode at a time even if the PV lists several ([Access Modes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes)).
3. **Not a filesystem permission lock:** `RWO`, `ROX`, and `RWX` are used for PV/PVC matching and attachment constraints; they do not enforce write protection inside the storage backend once mounted (for example, declaring `ReadOnlyMany` on a PV does not make an NFS export read-only by itself). `ReadWriteOncePod` is enforced to a single Pod, and API validation forbids combining `ReadWriteOncePod` with any other access mode on the same PV or PVC ([PV validation](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L2011-L2025), [PVC validation](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L2501-L2515)).
4. **Backend support varies:** in Kubernetes {{exam-version cka}}, supported [PersistentVolume plugins](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#types-of-persistent-volumes) are `csi` (modes depend on the CSI driver; cloud block storage such as AWS EBS, Azure Disk, and Compute Engine PD now runs through CSI drivers rather than removed in-tree plugins), `nfs` (`RWO`, `ROX`, `RWX`), `iscsi` and `fc` (`RWO`, `ROX`), `local` (node-local disk), and single-node test-only `hostPath` (`RWO`). Deprecated `flexVolume` remains available without CSI migration.

### `hostPath` vs `local` PersistentVolumes

A [`hostPath`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#types-of-persistent-volumes) PV maps a path on a node's filesystem. The official documentation warns that `hostPath` is **for single-node testing only and will not work reliably across a multi-node cluster** unless Pods are explicitly pinned to the same node.

```yaml
# Example manifest for single-node testing (not for production multi-node clusters)
apiVersion: v1
kind: PersistentVolume
metadata:
  name: pv-hostpath
spec:
  capacity:
    storage: 10Gi
  accessModes:
    - ReadWriteOnce
  persistentVolumeReclaimPolicy: Retain
  storageClassName: manual
  hostPath:
    path: /mnt/data
    type: DirectoryOrCreate
```

Notice two critical warnings for `hostPath`:

- When its claim is deleted, `Retain` leaves the PV `Released` and the files on the node. The administrator must verify data ownership before cleaning or reusing the path.
- The built-in test-only `hostPath` deleter rejects any path that does not match `/tmp/.+` ([`host_path.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/hostpath/host_path.go#L351-L360)). Choosing `Delete` on `/mnt/data` leaves reclamation `Failed`.

When you need node-local storage on a multi-node cluster, use a [`local` PV](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#local) paired with a `StorageClass` whose `volumeBindingMode` is `WaitForFirstConsumer` (and `provisioner: kubernetes.io/no-provisioner`, since `local` volumes do not support dynamic provisioning in Kubernetes {{exam-version cka}}). The API server rejects any `local` PV created without `spec.nodeAffinity` (`Local volume requires node affinity`, [`validation.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L2221-L2225)). Changing an existing `spec.nodeAffinity` topology constraint generally requires enabling the alpha `MutablePVNodeAffinity` feature gate (disabled by default in Kubernetes {{exam-version cka}}; with the gate disabled, the API still permits setting `spec.nodeAffinity` when previously unset and supported beta-to-GA topology label substitutions, [Updates to node affinity](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#updates-to-node-affinity), [`validation.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L2314-L2319)).

```yaml
# Example manifest (verify worker-node-1 label and disk mount before applying)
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

Before applying a `local` PV, verify that the target node actually carries the hostname label and has `/mnt/disks/ssd1` mounted; the scheduler trusts the label and cannot verify where you physically attached the disk.

### PersistentVolume phases

A [PersistentVolume phase](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#phase) tells you where the PV stands in its lifecycle:

- **`Available`**: free and not yet bound to a claim (a brand-new PV starts transiently as `Pending` with `status.lastPhaseTransitionTime` recorded before the controller marks it `Available`; [Phase transition timestamp](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#phase-transition-timestamp)).
- **`Bound`**: exclusively linked to one PVC.
- **`Released`**: its PVC was deleted, so the PV remembers the old `claimRef` and still holds the previous data until reclaimed.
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

A PVC specifies the requirements a candidate PV must satisfy ([PersistentVolumeClaims](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#persistentvolumeclaims)):

```yaml
# Example manifest matching pv-nfs-data above
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: data-claim
  namespace: production
spec:
  accessModes:
    - ReadWriteMany          # Every listed mode must exist on the PV
  volumeMode: Filesystem
  resources:
    requests:
      storage: 50Gi          # Minimum capacity required
  storageClassName: manual   # Must match PV's storageClassName
  selector:                  # Optional label filter (static binding only)
    matchLabels:
      type: nfs
      environment: production
```

Compare `data-claim` with `pv-nfs-data`: both specify `storageClassName: manual` and `volumeMode: Filesystem`, the `type` and `environment` labels match, `ReadWriteMany` is listed on the PV, and 100Gi satisfies the 50Gi minimum.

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

You can narrow static binding in two **alternative** ways. Because binding is one-to-one, only **one** claim wins when a single candidate PV exists (apply order alone does not guarantee the winner). If the selector claim binds first, the named claim stays `Pending` with `FailedBinding` (`volume "<name>" already bound to a different claim`, [`pv_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L466-L476)); if the named claim wins first, the selector-only claim stays `Pending` with `no persistent volumes available for this claim and no storage class is set`.

Suppose an administrator creates two static PVs (`pv-fast-ssd-a` and `pv-fast-ssd-b`) with `storageClassName: ""` and labels `type: ssd`, `speed: fast`, and `region: us-east`:

```yaml
# Example static PV with labels for manual binding
apiVersion: v1
kind: PersistentVolume
metadata:
  name: pv-fast-ssd-a
  labels:
    type: ssd
    speed: fast
    region: us-east
spec:
  capacity:
    storage: 100Gi
  accessModes:
    - ReadWriteOnce
  storageClassName: ""       # Empty string = no class (manual binding)
  hostPath:
    path: /tmp/ssd-a
```

**Option A — Label selector (`spec.selector`):** filters available PVs by `matchLabels` and `matchExpressions` (valid operators: `In`, `NotIn`, `Exists`, `DoesNotExist`), ANDing every requirement together ([Selector](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#selector)). Note that a PVC with a non-empty `selector` cannot trigger dynamic provisioning ([Class](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#class-1)).

```yaml
# Alternative A: bind by label selector (only matches an unbound PV with all labels)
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
  storageClassName: ""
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
```

**Option B — Direct binding (`spec.volumeName`):** asks for one specific PV by name (useful when rebinding to a known retained volume). Look carefully at how Kubernetes {{exam-version cka}} evaluates `volumeName`: when the named PV has no `claimRef`, the controller runs [`checkVolumeSatisfyClaim`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L260-L303) ([named-volume branch](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L411-L453)), which checks deletion timestamp, capacity, `storageClassName`, `volumeAttributesClassName` (optional [`VolumeAttributesClass`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-attributes-classes/) for mutable CSI parameters such as IOPS or throughput), `volumeMode`, and `accessModes` — and **bypasses `spec.selector` and `nodeAffinity` during binding** ([Reserving a PersistentVolume](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#reserving-a-persistentvolume)). To prevent other PVCs from grabbing a PV before your claim arrives, pre-bind the PV by setting `spec.claimRef` (`name` and `namespace`, without `uid`) on the PV as well.

```yaml
# Alternative B: direct binding to a separate available PV by name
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

## StorageClasses, Dynamic Provisioning, Expansion, and Data Sources

With static provisioning, an administrator creates PVs ahead of time. With [dynamic provisioning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/dynamic-provisioning/#background), a PVC names a [StorageClass](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#storageclass-objects) (or inherits the cluster default), and that class's `provisioner` creates a matching PV automatically.

Key `StorageClass` fields that govern PV/PVC behavior:

- `provisioner`: required driver name (for example, a CSI driver or `rancher.io/local-path` on `kind`).
- `reclaimPolicy`: `Delete` (default when omitted) or `Retain`; dynamically created PVs inherit this policy ([Reclaim policy](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#reclaim-policy)).
- `volumeBindingMode`: controls **when** binding and provisioning occur ([Volume binding mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)):
  - `Immediate` (default): binds or provisions as soon as the PVC is created, before any Pod is scheduled.
  - `WaitForFirstConsumer`: delays ordinary binding and dynamic provisioning until `kube-scheduler` picks a candidate node for a consuming Pod and completes binding during scheduling (`PreBind`, before the Pod is bound to that node), so node selectors, affinity, taints, and topology zones guide placement (explicitly pre-bound PV/PVC pairs are an exception and can bind without waiting for a Pod). **Important:** do not set `spec.nodeName` on a Pod using a `WaitForFirstConsumer` PVC — setting `nodeName` bypasses `kube-scheduler`, so the PVC remains `Pending`. Use `nodeSelector` on `kubernetes.io/hostname` instead.
- `allowVolumeExpansion`: when `true`, users can grow a bound PVC by increasing `spec.resources.requests.storage`.

### Omitted `storageClassName` vs `storageClassName: ""`

This distinction is one of the most tested CKA storage rules ([Class](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#class-1), [`setdefault/admission.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/storage/storageclass/setdefault/admission.go#L86-L120)):

- **`storageClassName` omitted (`nil`):** if the `DefaultStorageClass` admission plugin is enabled and a StorageClass has annotation `storageclass.kubernetes.io/is-default-class: "true"`, Kubernetes assigns that default class (if multiple defaults exist, the newest default is chosen). Since Kubernetes v1.28 ([Retroactive default StorageClass assignment](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#retroactive-default-storageclass-assignment)), if no default existed when the PVC was created, the control plane retroactively assigns the new default once one is added for eligible **unbound** PVCs that have `storageClassName` unset, no `volumeName`, and no matching classless PV (claims already bound to a classless PV keep their binding). <!-- exam-version-literal: historical 1.28 -->
- **`storageClassName: ""` (explicit empty string):** explicitly requests a PV with **no** class (`storageClassName: ""` or unset on the PV), disables dynamic provisioning for that claim, and is **not** overwritten by the default StorageClass or retroactive assignment.

Before creating a PVC that names a specific StorageClass such as `standard`, inspect the cluster's installed classes first so you do not request a class that does not exist (which produces a `ProvisioningFailed` event):

```bash
# Read-only syntax: list available StorageClasses and check which is marked (default)
kubectl get storageclass
```

On `kind` v0.33.0 with Kubernetes 1.37, the preinstalled default StorageClass is `standard` (`provisioner: rancher.io/local-path`, `volumeBindingMode: WaitForFirstConsumer`, `reclaimPolicy: Delete`, [kind `const_storage.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/build/nodeimage/const_storage.go#L165-L173)), so a new PVC in that class stays `Pending` until a Pod references it and gets scheduled. You will run that full workflow live in the Hands-On Exercise below. <!-- exam-version-literal: example 1.37 -->

### Expanding PVCs and recovering from failed expansion

[PVC expansion](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#expanding-persistent-volumes-claims) (stable since v1.24) lets you request more storage on a bound PVC when its `StorageClass` has `allowVolumeExpansion: true` and the CSI driver supports expansion. <!-- exam-version-literal: historical 1.24 -->

- In Kubernetes's Linux resize helper ([`resizefs_linux.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/mount-utils/resizefs_linux.go#L58-L67)), filesystem resizing supports **XFS, Ext3, Ext4, and Btrfs** (exact filesystem and online-resizing support depends on your CSI driver), and finishes only while a Pod uses the PVC in ReadWrite mode (either on Pod startup or online while the Pod is running, [Resizing a volume containing a file system](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#resizing-a-volume-containing-a-file-system)).
- **Do not edit the PV's `spec.capacity.storage` directly** before resizing the PVC: if both sizes already match, Kubernetes assumes the backing storage was resized externally and skips resizing the volume.
- **No shrinking:** Kubernetes does not support reducing a PVC below its current `.status.capacity`. However, if an expansion fails (for example, requesting more space than the backend allows), Kubernetes {{exam-version cka}} supports [recovering from failed expansion](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#recovering-from-failure-when-expanding-volumes) (stable since v1.34 per [Feature Gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/)) by editing `.spec.resources.requests.storage` down to a smaller value that is still greater than `.status.capacity`. <!-- exam-version-literal: historical 1.34 -->

### Snapshots, cloning, and volume populators

- **[Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#introduction)** (stable since v1.20 per [Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#volume-snapshot-and-restore-volume-from-snapshot-support)) use CustomResourceDefinitions (`VolumeSnapshot`, `VolumeSnapshotContent`, `VolumeSnapshotClass`) and work **only with CSI drivers** plus the snapshot controller and `csi-snapshotter` sidecar. A new PVC can restore from a snapshot using `spec.dataSource` (`apiGroup: snapshot.storage.k8s.io`, `kind: VolumeSnapshot`). While a snapshot is being taken from a PVC, snapshot-source protection postpones deleting that PVC until the snapshot is `readyToUse` or aborted ([PVC as Snapshot Source Protection](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#persistent-volume-claim-as-snapshot-source-protection)). <!-- exam-version-literal: historical 1.20 -->
- **[CSI Volume Cloning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-pvc-datasource/#introduction)** creates a duplicate volume by setting `spec.dataSource` to an existing bound PVC (`kind: PersistentVolumeClaim`) in the **same namespace**, with the **same `volumeMode`**, and a requested storage size equal to or larger than the source volume capacity. Cloning works only for CSI drivers with dynamic provisioning, and the destination PVC may use the same or a different StorageClass.
- **[Volume populators and cross-namespace data sources](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-populators-and-data-sources/):** `spec.dataSourceRef` allows custom resource populators (`AnyVolumeDataSource`, stable since v1.33 per [Feature Gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/#AnyVolumeDataSource)). [Cross-namespace data sources](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-populators-and-data-sources/#cross-namespace-data-sources) (`CrossNamespaceVolumeDataSource`, alpha since v1.26 per [Feature Gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/#CrossNamespaceVolumeDataSource)) remain **alpha and disabled by default** in Kubernetes {{exam-version cka}}, requiring the feature gate and a Gateway API `ReferenceGrant`, so do not assume it is enabled by default. <!-- exam-version-literal: historical 1.26 1.33 -->

## Consuming Claims from Pods and Workloads

A Pod consumes a PVC by naming it under `spec.volumes[].persistentVolumeClaim.claimName` and mounting it into a container via `volumeMounts` (for `Filesystem`) or `volumeDevices` (for `Block`) ([Claims As Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#claims-as-volumes)).

```yaml
# Example Pod manifest consuming a PVC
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
      # readOnly: true  # Optional Pod-level read-only mount
```

Adding `readOnly: true` on the Pod's `persistentVolumeClaim` volume source mounts the filesystem read-only for that Pod even if the underlying PV/PVC uses `ReadWriteOnce` or `ReadWriteMany`.

### Multi-replica workloads: Deployment vs StatefulSet

Multiple Pods can reference the same PVC **within the same namespace** ([A Note on Namespaces](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#a-note-on-namespaces)), but whether multi-replica scheduling succeeds depends on node placement and access mode:

- With `ReadWriteOnce` (`RWO`), the access mode models single-node read-write access (multiple Pods on that **same node** can share the volume when the backend supports it). On a single-attach CSI block disk, scheduling a second replica onto a different node triggers a multi-attach error; note that `RWO` alone does not enforce cross-node fencing on non-attachable backends such as NFS (and node-pinned `local` PVs prevent cross-node scheduling rather than failing at attach).
- With `ReadWriteMany` (`RWX`), replicas spread across **multiple nodes** can mount and read/write the same shared filesystem concurrently.
- With a **[StatefulSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/#volume-claim-templates)** (`volumeClaimTemplates`), each replica receives its own dedicated PVC (for example `data-db-0`, `data-db-1`), which is the standard pattern for clustered databases and brokers that need independent per-replica disks.

```yaml
# Example Deployment sharing one PVC across replicas on multiple nodes
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web-app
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
      - name: web
        image: nginx:1.30
        volumeMounts:
        - name: shared-data
          mountPath: /data
      volumes:
      - name: shared-data
        persistentVolumeClaim:
          claimName: shared-pvc # Needs RWX when replicas spread across multiple nodes (RWO allows same-node sharing only)
```

**Pause and predict:** you create a three-replica Deployment mounting one `ReadWriteOnce` single-attach CSI block PVC. Replica 1 runs on `node-1` and replica 2 schedules onto `node-2`. What happens to replica 2, and would switching the PVC to `ReadWriteOncePod` allow replica 2 to attach?

<details>
<summary>Reveal the prediction</summary>

Replica 2 fails to attach the single-attach `RWO` block volume on `node-2` because the disk is already attached to `node-1` (unlike non-attachable backends such as NFS, where `RWO` does not provide cross-node fencing). Switching to `ReadWriteOncePod` makes sharing **stricter**, not looser: `RWOP` limits read-write access to a single Pod across the entire cluster, even on the same node. To run writers across multiple nodes, use an `RWX` backend or give each replica its own PVC via a StatefulSet.

</details>

## Diagnosing Pending Claims and Mount Failures

Lesson advice. Separate storage failures into three layers — **binding**, **scheduling**, and **mounting** — and preserve the object events before editing manifests, because events can roll over once controllers retry.

1. **Inspect the PVC first** (`kubectl describe pvc PVC_NAME -n NAMESPACE_NAME` — syntax):
   - If the PVC is `Pending` and events show **`WaitForFirstConsumer`** or **`WaitForPodScheduled`** ([`emitEventForUnboundDelayBindingClaim`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L307-L328)), **do not wait for the PVC to bind before checking the Pod**. Create a consuming Pod if none exists, or immediately run `kubectl describe pod POD_NAME -n NAMESPACE_NAME` (syntax) to check why `kube-scheduler` could not place it (for example `FailedScheduling` due to node selector, taint, insufficient capacity, or a Pod that mistakenly set `spec.nodeName` and bypassed the scheduler).
   - If the PVC is `Pending` with **`FailedBinding`** or **`VolumeMismatch`**, compare `storageClassName` (including defaulted vs `""`), `accessModes` (requested-mode containment), `volumeMode`, `resources.requests.storage`, `selector` (for ordinary binding), and `volumeName` (checking whether the named PV is already bound or `Released`).
   - If the PVC is `Pending` with **`ProvisioningFailed`**, verify that `storageClassName` matches an installed `StorageClass` (`kubectl get storageclass`) and inspect the provisioner controller logs for driver, credential, quota, or parameter errors.
2. **Inspect candidate PVs** (`kubectl get pv` and `kubectl describe pv PV_NAME` — syntax):
   - Check `STATUS` (`Available`, `Bound`, `Released`, `Failed`), `CLAIM`, `STORAGECLASS`, `ACCESS MODES`, `VOLUME MODE`, `CAPACITY`, and `Node Affinity`.
   - Remember that a `Released` PV still holds its old `claimRef` and will not bind to a new claim until an administrator decides how to handle the retained data and reclaims or re-creates the PV.
3. **Inspect the Pod** (`kubectl describe pod POD_NAME -n NAMESPACE_NAME` — syntax):
   - If the Pod is `Pending` with `persistentvolumeclaim "PVC_NAME" not found`, you have a **namespace or claim-name mismatch**: check `kubectl get pvc -A` (syntax) to see which namespace actually holds the claim.
   - If the PVC is `Bound` and the Pod is `Pending`, check node affinity and topology constraints (for example, a `local` PV whose node is offline or cordoned).
   - If the Pod is stuck in `ContainerCreating`, read the `FailedAttachVolume` or `FailedMount` events: multi-attach errors point to an `RWO` volume already attached to another node, whereas permission, invalid `mountOptions`, or missing helper binaries (such as `/sbin/mount.nfs`) point to node/backend configuration.

Lesson advice. On the exam, state the failure in one concrete sentence before editing YAML (for example, "the PVC is Pending because it asks for `RWX` while the only `manual` PV offers `RWO`") so every change directly targets a verified field.

## Reclaim Policy, Protection, and Recovery

A PV's [reclaim policy](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#reclaiming) decides what happens after its PVC is deleted:

| Policy | Behavior After PVC Deletion | Typical Use |
|--------|-----------------------------|-------------|
| `Retain` | PV moves to `Released`; PV object and backend data remain for manual administrator action. | Production data, migrations, manual recovery. |
| `Delete` | PV object and backing storage asset are deleted automatically (for plugins that support `Delete`). Default for dynamically provisioned PVs unless the `StorageClass` specifies `Retain`. | Disposable data or automated CSI lifecycle. |
| `Recycle` | **Deprecated.** Basic scrub (deletes all contents of the mounted volume including dotfiles and checks that it is empty) then makes PV `Available`. In Kubernetes {{exam-version cka}}, only `nfs` and `hostPath` support `Recycle` ([Reclaim Policy](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#reclaim-policy)). | Legacy only; use dynamic provisioning instead. |

```mermaid
flowchart TD
    A[PVC Deleted] --> B[PV transitions to Released]
    B --> C{Reclaim Policy}
    C -->|Retain| D[Data kept on backend.<br>PV stays Released until admin acts.]
    C -->|Delete| E[Backing storage and PV deleted<br>after finalizers complete.]
```

### Protection finalizers and `Unused` PVC tracking

Kubernetes {{exam-version cka}} guards active storage with three mechanisms:

1. **[Storage Object in Use Protection](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#storage-object-in-use-protection):**
   - Finalizer `kubernetes.io/pvc-protection` postpones removing a deleted PVC (leaving it `Terminating`) while any scheduled Pod references it ([`podUsesPVCForDeletion`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/pvcprotection/pvc_protection_controller.go#L457-L471)).
   - Finalizer `kubernetes.io/pv-protection` postpones removing a deleted PV while it is still `Bound` to a PVC.
2. **[PersistentVolume deletion protection finalizers](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#persistentvolume-deletion-protection-finalizer)** (stable since v1.33): `external-provisioner.volume.kubernetes.io/finalizer` (for CSI volumes) and `kubernetes.io/pv-controller` (for dynamically provisioned in-tree volumes; skipped for statically provisioned in-tree volumes) ensure a PV with reclaim policy `Delete` is removed only after backend storage cleanup finishes, regardless of whether the PV or PVC is deleted first. <!-- exam-version-literal: historical 1.33 -->
3. **[`Unused` PVC tracking](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#unused-pvc-tracking)** (beta and **enabled by default** in Kubernetes v1.37): for **`Bound` PVCs without a `deletionTimestamp`**, the PVC protection controller asynchronously maintains an `Unused` condition ([`pvc_protection_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/pvcprotection/pvc_protection_controller.go#L271-L281)) — `status: "True"` (`reason: NoPodsUsingPVC`) when no active Pod references it, and `status: "False"` (`reason: PodUsingPVC`) when at least one active Pod (including a `Pending` Pod, excluding `Succeeded`/`Failed` Pods and terminating Pods with no running containers) references it. Because the condition updates asynchronously and skips unbound or terminating PVCs, treat an absent or stale condition as an observation rather than a lock, and query `lastTransitionTime` to find long-unused PVCs safely. <!-- exam-version-literal: historical 1.37 -->

Lesson advice. Do not strip finalizers from a `Terminating` PV or PVC just to make it disappear; find the Pod or storage controller that is still holding the finalizer first, or you can orphan backend disks or corrupt live writes.

### Recovering a `Retain` volume

When a PVC bound to a `Retain` PV is deleted, the PV enters `Released` with `spec.claimRef` still holding the old PVC's `name`, `namespace`, and **`uid`**. Creating a new PVC with the same name will not bind automatically because its UID differs ([`pv_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L643-L662)).

Before making a `Released` PV reusable, **decide whether you are recovering the old data or scrubbing it**. If you clear `claimRef` without cleaning the backend, the next matching PVC can read the previous tenant's files.

Two supported administrator procedures exist:

- **Recreate the PV (recommended in [Retain](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#retain)):** delete the old PV object (the external storage asset stays intact), inspect or clean the backing storage, then create a new PV pointing to the same storage asset (and optionally pre-bind with `claimRef` or bind with `volumeName`).
- **Update `claimRef` in place while keeping the PV reserved** (used in [Change the Access Mode of a PersistentVolume to ReadWriteOncePod](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/change-pv-access-mode-readwriteoncepod/#migrating-existing-persistentvolumes) and [Reserving a PersistentVolume](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#reserving-a-persistentvolume)): clear `spec.claimRef.uid` (and `resourceVersion`) while keeping `name` and `namespace` pointing to the intended recovery PVC. The controller transitions the PV back to `Available` **pre-bound** to that claim ([`pv_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L587-L596)), so no other pending PVC can bind to it first. Clearing `spec.claimRef` completely (`{"spec":{"claimRef":null}}`) leaves the PV unreserved and is safe only after scrubbing the backing data or on an isolated single-tenant cluster.

Before running either patch below without `--dry-run=client`, verify your active cluster with `kubectl config current-context` (read-only syntax).

```bash
# Preview syntax only (replace PV_NAME, RECOVERY_PVC, and NAMESPACE_NAME; --dry-run=client makes no change)
kubectl patch pv PV_NAME --type=merge -p '{"spec":{"claimRef":{"name":"RECOVERY_PVC","namespace":"NAMESPACE_NAME","uid":null,"resourceVersion":null}}}' --dry-run=client -o yaml
```

To change a bound dynamically provisioned PV from `Delete` to `Retain` before deleting its PVC ([Change the Reclaim Policy of a PersistentVolume](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/change-pv-reclaim-policy/#changing-the-reclaim-policy-of-a-persistentvolume)):

```bash
# Preview syntax only (replace PV_NAME; verify kubectl config current-context before dropping --dry-run=client)
kubectl patch pv PV_NAME --type=merge -p '{"spec":{"persistentVolumeReclaimPolicy":"Retain"}}' --dry-run=client -o yaml
```

## Patterns & Anti-Patterns

Lesson advice. Match the storage abstraction to the workload's failure domain and writer count instead of treating PVCs as interchangeable shared folders.

| Pattern | When to Use It | Why It Works |
|---------|----------------|--------------|
| Dynamic provisioning with a named `StorageClass` | Most CSI-backed application storage | Creates right-sized PVs on demand and applies consistent reclaim and expansion policies. |
| Static `Retain` PV with `volumeName` or pre-bound `claimRef` | Importing existing data or controlled recovery | Preserves backing data across PVC deletion and binds deterministically. |
| `WaitForFirstConsumer` binding mode | Local PVs and zonal CSI block disks | Delays binding/provisioning until scheduling constraints pick a compatible node or zone. |
| `RWX` backend or `StatefulSet` `volumeClaimTemplates` | Multi-replica workloads across nodes | Matches storage semantics to either shared files (`RWX`) or per-replica state (`StatefulSet`). |

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| One `RWO` block PVC in a multi-node `Deployment` | Multi-attach errors when replicas schedule on different nodes | Use `RWX` storage for shared files, or a `StatefulSet` with `volumeClaimTemplates` for per-replica disks. |
| Omitting `storageClassName` when targeting a no-class manual PV | `DefaultStorageClass` admission (or retroactive defaulting) assigns the default class | Set `storageClassName: ""` on both the no-class PV and the PVC. |
| Leaving `Delete` reclaim policy on irreplaceable data | Deleting the PVC removes the backing storage once protection finalizers clear | Use a `Retain` `StorageClass` for future provisioning (a StorageClass's `reclaimPolicy` is immutable and never changes existing PVs); for an existing claim, patch and verify `Retain` on its bound PV in the verified cluster context before deleting the PVC. |
| Setting `spec.nodeName` on a Pod with a `WaitForFirstConsumer` PVC | Bypasses `kube-scheduler`; the PVC stays `Pending` | Use `nodeSelector` (`kubernetes.io/hostname`) so the scheduler runs volume binding. |
| Creating a `local` PV without `spec.nodeAffinity` | API server rejects the object with `Local volume requires node affinity` | Verify the target node's hostname label and include `spec.nodeAffinity`. |

## Decision Framework

Lesson advice. Answer four questions before writing storage YAML: should Kubernetes create new storage or attach existing storage, must data survive accidental PVC deletion, how many nodes/Pods write at once, and does node/zone topology restrict attachment?

| Decision Point | Choose | When |
|----------------|--------|------|
| Provisioning model | Dynamic `StorageClass` | The cluster can create backing storage per claim. |
| Provisioning model | Static `PV` | Storage already exists or must be curated manually. |
| Reclaim policy | `Retain` | Data must survive accidental PVC deletion. |
| Reclaim policy | `Delete` | Data is disposable or fully managed by automated lifecycle. |
| Access mode | `RWO` or `RWOP` | One node (`RWO`) or strictly one Pod (`RWOP`, CSI only) writes. |
| Access mode | `RWX` | Multiple nodes must read and write the same filesystem. |
| Binding mode | `WaitForFirstConsumer` | Storage is node-local or zone-constrained. |
| Volume mode | `Block` | The application manages a raw block device directly via `volumeDevices`. |

## Did You Know?

- **Fact 1:** In-tree `awsElasticBlockStore` and `azureDisk` volume plugins were deprecated in Kubernetes v1.19 ([AWS EBS](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#aws-ebs), [Azure Disk](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#azure-disk)) and removed in v1.27 (`gcePersistentDisk` was removed in v1.28; `portworxVolume` in v1.36); Kubernetes redirects their operations to CSI drivers ([Types of Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#types-of-persistent-volumes)). <!-- exam-version-literal: historical 1.19 1.27 1.28 1.36 -->
- **Fact 2:** Online/in-use PVC expansion has been stable since Kubernetes v1.24 for supported CSI drivers (Kubernetes's Linux resize helper supports XFS, Ext3, Ext4, and Btrfs; driver support varies), and recovering from a failed expansion by lowering the request above `.status.capacity` reached stable in v1.34 ([Feature Gates](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/)); shrinking below `.status.capacity` remains unsupported ([Expanding Persistent Volumes Claims](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#expanding-persistent-volumes-claims)). <!-- exam-version-literal: historical 1.24 1.34 -->
- **Fact 3:** PersistentVolume deletion-protection finalizers reached stable status in Kubernetes v1.33, ensuring `Delete` reclaim PVs (CSI volumes and dynamically provisioned in-tree volumes) are removed only after backend storage deletion completes ([PV deletion protection finalizer](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#persistentvolume-deletion-protection-finalizer)). <!-- exam-version-literal: historical 1.33 -->
- **Fact 4:** In Kubernetes v1.37, `Unused` PVC tracking is Beta and enabled by default, automatically recording when no non-terminal Pod references a PVC ([Unused PVC tracking](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#unused-pvc-tracking)). <!-- exam-version-literal: historical 1.37 -->

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| PVC stays `Pending` even though an `Available` PV exists | `storageClassName`, `accessModes` (requested-mode containment), `volumeMode`, capacity, or `selector` does not match | Run `kubectl describe pvc PVC_NAME` (syntax) and compare every matching field against `kubectl describe pv PV_NAME`. |
| Waiting for a `WaitForFirstConsumer` PVC to bind before checking the Pod | Delayed binding waits for a Pod to be scheduled; an unschedulable Pod or `spec.nodeName` stalls binding | Check PVC events for `WaitForFirstConsumer` / `WaitForPodScheduled`, then inspect the Pod's scheduling events and remove `spec.nodeName`. |
| Manual no-class PV ignored by a PVC | Omitting `storageClassName` lets `DefaultStorageClass` assign the default class | Set `storageClassName: ""` explicitly on both the PV and the PVC. |
| Multi-replica `Deployment` fails on a second node with one `RWO` PVC | On a single-attach block backend, `RWO` permits one node at a time, not concurrent multi-node attachment | Use `RWX` storage for shared files, or switch to a `StatefulSet` with `volumeClaimTemplates`. |
| Valuable data disappears when a dynamic PVC is deleted | Dynamic PVs inherit `reclaimPolicy: Delete` from the `StorageClass` by default | Use a `Retain` `StorageClass` for future claims (a StorageClass's `reclaimPolicy` is immutable and never alters existing PVs); for an existing claim, patch and verify `Retain` on its bound PV before deleting the PVC. |
| `Released` PV will not bind to a recreated PVC with the same name | The PV's stale `claimRef` still holds the deleted PVC's `uid` | Verify whether to keep or scrub backend data, then recreate the PV or update `claimRef` to the recovery claim with `uid` cleared and bind with `volumeName`. |
| Pod stays `Pending` with `persistentvolumeclaim "..." not found` | PVCs are namespaced; `kube-scheduler`'s `VolumeRestrictions` (and `VolumeBinding`) plugins look only in the Pod's namespace | Create the Pod in the PVC's namespace or create a matching PVC in the Pod's namespace. |

## Misconception Checks

### Card A — A Pod in another namespace can mount a PVC by using the same claim name.

<details>
<summary>Reveal the failure layer and next action</summary>

**False. Failure layer:** namespace scope in `kube-scheduler`'s `VolumeRestrictions` `PreFilter` (which runs before `VolumeBinding` in the default profile). PersistentVolumeClaims are namespaced objects; a Pod can reference only a PVC in its own namespace. **Next action:** check `kubectl get pvc -A` (syntax) and either place the Pod in the PVC's namespace or create a PVC in the Pod's namespace.

</details>

### Card B — `ReadWriteOnce` lets replicas mount the volume simultaneously on different nodes.

<details>
<summary>Reveal the failure layer and next action</summary>

**False. Failure layer:** single-node attachment semantics of `ReadWriteOnce` on single-attach block backends. `RWO` models read-write mounting by a **single node** at a time (multiple Pods on that same node may share it when the backend supports it, while a second node hits multi-attach errors on single-attach CSI disks; note that non-attachable backends such as NFS are not fenced across nodes by `RWO` alone). **Next action:** use an `RWX`-capable backend for multi-node shared access, or use a `StatefulSet` with per-replica PVCs.

</details>

### Card C — `ReadWriteOncePod` is how three replicas share one volume.

<details>
<summary>Reveal the failure layer and next action</summary>

**False. Failure layer:** single-Pod exclusivity of `ReadWriteOncePod` (`RWOP`, CSI only). `RWOP` restricts read-write access to **one single Pod across the entire cluster**, which is stricter than `RWO`. **Next action:** use `ReadWriteMany` for shared multi-Pod access or supply each replica with its own PVC via a `StatefulSet`.

</details>

### Card D — A Pod mounts a PersistentVolume directly by PV name, so the PVC namespace does not matter.

<details>
<summary>Reveal the failure layer and next action</summary>

**False. Failure layer:** PV/PVC indirection contract. A Pod's `spec.volumes[].persistentVolumeClaim` field references a namespaced PVC name, never a cluster-scoped PV name. **Next action:** create a PVC in the Pod's namespace that binds to the target PV, then reference that PVC name in the Pod spec.

</details>

## Learner Check

> On `kind` v0.33.0 (Kubernetes 1.37), the default `standard` StorageClass sets `volumeBindingMode: WaitForFirstConsumer`, so a new PVC stays `Pending` until a Pod references it and is scheduled. <!-- exam-version-literal: example 1.37 -->

Before you delete a `Pending` PVC on a cluster using `WaitForFirstConsumer`, what two checks should you perform so delayed binding can finish?

<details>
<summary>Reveal the answer</summary>

1. Verify that a **consuming Pod** referencing the PVC exists in the **same namespace** (and does not bypass `kube-scheduler` with `spec.nodeName`).
2. Inspect that Pod's **scheduling events** (`kubectl describe pod POD_NAME -n NAMESPACE_NAME`, syntax) and verify a compatible **node** (and storage provisioner or matching static PV) exists so the scheduler can place the Pod and trigger binding.

</details>

## Quiz

<details>
<summary>Question 1: A developer creates a PVC in <code>frontend</code>, then mounts the same claim name from a Pod in <code>backend</code>. The PV is cluster-scoped and already bound. Which component rejects the Pod first, and what should you change?</summary>

With the default scheduler profile, `kube-scheduler`'s `VolumeRestrictions` plugin (which runs before `VolumeBinding`) looks up the PVC inside the Pod's own namespace (`backend`) during `PreFilter` and rejects scheduling with `persistentvolumeclaim "<name>" not found`. The cluster-scoped PV cannot be mounted directly across namespaces. Create the Pod in `frontend`, or create a separate PVC in `backend` bound to its own PV.

</details>

<details>
<summary>Question 2: A claim requests 20Gi from three static PVs sized 10Gi, 50Gi, and 100Gi, all with the same class and RWO mode. Which PV does it bind to, and can another claim use the remaining space?</summary>

It binds to the **50Gi** PV because among otherwise equivalent unbound PVs with the same compatible access-mode set, Kubernetes picks the smallest PV whose capacity is at least the requested 20Gi (`FindMatchingVolume`; across different mode sets, it checks fewer advertised modes first and pre-bound PVs take precedence). No other claim can use the remaining 30Gi: PV/PVC binding is strictly one-to-one, so the entire 50Gi PV is reserved for that single claim.

</details>

<details>
<summary>Question 3: A PV advertises only <code>ReadWriteMany</code>, and a PVC with the same class and smaller size requests <code>ReadWriteOnce</code>. Does the claim bind?</summary>

No. Kubernetes checks that the PV explicitly lists **every** access mode requested by the PVC (`CheckAccessModes`). Because `ReadWriteOnce` is not listed in the PV's `spec.accessModes`, the claim stays `Pending` even though `ReadWriteMany` sounds broader.

</details>

<details>
<summary>Question 4: A production PVC is deleted, and its PV shows <code>Released</code> with <code>persistentVolumeReclaimPolicy: Retain</code>. A new claim with the same name remains <code>Pending</code>. What blocks recovery?</summary>

The retained PV's `spec.claimRef` still contains the old PVC's `uid`, so Kubernetes does not bind it to a newly created PVC even with the same name. First verify whether the backend data should be recovered or scrubbed. To recover safely on a shared cluster, either delete and recreate the PV around the same backing storage or update `spec.claimRef` to the recovery claim with `uid` cleared (preserving reservation so no other PVC grabs it first; clearing `spec.claimRef` to `null` is safe only after scrubbing data or on an isolated cluster), then bind the new PVC with `volumeName`.

</details>

<details>
<summary>Question 5: A cluster has a default StorageClass. An administrator creates a manual PV with <code>storageClassName: ""</code>, but a developer's PVC omits <code>storageClassName</code> and triggers dynamic provisioning. Why?</summary>

Omitting `storageClassName` (`nil`) lets the `DefaultStorageClass` admission plugin (or retroactive defaulting) assign the cluster's default StorageClass. Setting `storageClassName: ""` explicitly requests a no-class PV and disables default class assignment. Set `storageClassName: ""` on the PVC to bind to the manual no-class PV.

</details>

<details>
<summary>Question 6: You submit a <code>local</code> PV for <code>/mnt/disks/ssd1</code> without <code>spec.nodeAffinity</code>. When does it fail, how do you target <code>worker-node-1</code>, and why can NFS work without it?</summary>

The API server rejects the create request during validation with `Local volume requires node affinity` (`validation.go`). An NFS export is reachable over the network from multiple nodes, whereas a `local` disk exists on one specific node. Verify that `worker-node-1` carries the hostname label and add `spec.nodeAffinity` before creating the PV:

```yaml
# Snippet under spec of a local PersistentVolume
nodeAffinity:
  required:
    nodeSelectorTerms:
    - matchExpressions:
      - key: kubernetes.io/hostname
        operator: In
        values:
        - worker-node-1
```

Changing an existing `spec.nodeAffinity` topology constraint generally requires the alpha `MutablePVNodeAffinity` feature gate (disabled by default in Kubernetes {{exam-version cka}}; with the gate disabled, the API still permits setting `spec.nodeAffinity` when previously unset and supported beta-to-GA topology label substitutions). If that node goes offline, Pods using the bound claim stay `Pending` until the node or disk is restored.

</details>

<details>
<summary>Question 7: A team creates a PVC with <code>dataSource</code> referencing a <code>VolumeSnapshot</code>, but the claim remains <code>Pending</code>. The StorageClass uses a legacy non-CSI plugin. What should you investigate first?</summary>

Verify whether the StorageClass uses a **CSI driver** that supports snapshots and whether the VolumeSnapshot CRDs, snapshot controller, and `csi-snapshotter` sidecar are installed. VolumeSnapshots work only with out-of-tree CSI drivers, not legacy plugins.

</details>

<details>
<summary>Question 8: An administrator tries to shrink a 500Gi bound PVC to 100Gi to save cost. Why does Kubernetes refuse, and when is reducing <code>spec.resources.requests.storage</code> allowed?</summary>

Kubernetes does not support shrinking a PVC below its current `.status.capacity` because contracting a live filesystem risks data corruption. To reduce size, provision a smaller PVC, migrate and verify the data, and retire the old volume. The intended use case for lowering `.spec.resources.requests.storage` in Kubernetes {{exam-version cka}} is recovering from a **failed expansion**, and API validation allows lowering the requested size on a bound PVC (including while an expansion is still in progress) whenever the new request remains **strictly greater than** `.status.capacity`, without shrinking the underlying volume ([`validation.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L2596-L2623)).

</details>

## Hands-On Exercise

Exercise scenario: create a private two-node `kind` cluster (`control-plane` + `worker`) running Kubernetes 1.37, then prove static PV/PVC binding, multi-node-safe data persistence across Pod replacement, Kubernetes 1.37 `Unused` PVC tracking, Storage Object in Use Protection, `Retain` recovery from `Released`, dynamic provisioning with `WaitForFirstConsumer`, and four CKA exam edge cases (`local` PV validation, cross-namespace scheduling failure, exact access-mode matching, and `volumeName` selector bypass). <!-- exam-version-literal: example 1.37 -->

Every cluster command in Tasks 1–6 runs against your private cluster via the `pvl` helper (which sets `KUBERC=off` so your personal `kuberc` defaults and aliases never interfere), and Setup and Cleanup use `--kubeconfig "${PVL_DIR:?...}/kubeconfig"` so they never modify your existing kubeconfig, other `kind` clusters, or files outside a `mktemp -d` folder under `/tmp`. Note: `kind` still uses your active Docker daemon, creates or reuses Docker's shared `kind` network (which can prune duplicate `kind` networks), and caches the `kindest/node` image after Cleanup; use a dedicated Docker daemon if existing Docker networks and image caches must remain untouched. All Hands-On Exercise workloads use `busybox:1.36`.

### Setup

You need Bash, a running Docker daemon (every `kind` command uses `KIND_EXPERIMENTAL_PROVIDER=docker`), `kind` v0.33.0 or newer, and a `kubectl` client from 1.36 to 1.38 (within the one-minor [Version Skew Policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl) for Kubernetes 1.37). Use one Bash terminal for the entire exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

Setup checks every required tool (`docker`, `kind` version, `kubectl` version, live Docker daemon ID, and `kind get clusters`) **before** creating a directory or setting any run variables. It uses two flags: `PVL_CREATED` is set to this run's cluster name **only after** `kind create cluster` succeeds (so Cleanup's delete line refuses to run after any failed or refused Setup), and `PVL_READY=true` is set **only** after the final Setup check succeeds (both nodes `Ready`, `local-path-provisioner` `Available`, `standard` StorageClass verified with `WaitForFirstConsumer`, namespaces `pv-lab` and `pv-other` created, and server version verified as `v1.37.0`). The `pvl` helper and wait helpers refuse to run unless `PVL_READY` equals `true`, so tasks cannot run on a half-built cluster.

```bash
pvl() {
  [[ ${PVL_READY:-} == true ]] || { echo "Setup did not finish; fix Setup before running tasks" >&2; return 1; }
  KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${PVL_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "${PVL_DIR:?run the Setup block first}/cache" \
    --context "kind-${PVL_CREATED:?this lesson created no cluster}" --namespace pv-lab "$@"
}
pvl_wait_pv_phase() {  # usage: pvl_wait_pv_phase <pv-name> <expected-phase>
  [[ ${PVL_READY:-} == true ]] || { echo "Setup did not finish; fix Setup before running tasks" >&2; return 1; }
  local phase="" attempt
  for attempt in {1..30}; do
    phase=$(pvl get pv "$1" -o jsonpath='{.status.phase}' 2>/dev/null || true)
    if [[ $phase == "$2" ]]; then
      echo "pv/$1 phase=$2"
      return 0
    fi
    sleep 1
  done
  echo "FAIL: pv/$1 phase is '${phase:-missing}', expected '$2'" >&2
  return 1
}
pvl_wait_pvc_phase() {  # usage: pvl_wait_pvc_phase <pvc-name> <expected-phase> [namespace]
  [[ ${PVL_READY:-} == true ]] || { echo "Setup did not finish; fix Setup before running tasks" >&2; return 1; }
  local ns=${3:-pv-lab} phase="" attempt
  for attempt in {1..45}; do
    phase=$(pvl -n "$ns" get pvc "$1" -o jsonpath='{.status.phase}' 2>/dev/null || true)
    if [[ $phase == "$2" ]]; then
      echo "pvc/$ns/$1 phase=$2"
      return 0
    fi
    sleep 1
  done
  echo "FAIL: pvc/$ns/$1 phase is '${phase:-missing}', expected '$2'" >&2
  return 1
}
pvl_must_fail() {  # usage: pvl_must_fail '<text the error must contain>' <command...>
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
pvl_reset_failed_setup() {  # remove an incomplete Setup directory when no cluster was created
  local cluster kept_id daemon clusters extra
  if [[ -n ${PVL_CREATED:-} ]]; then
    echo "PVL_CREATED is set ($PVL_CREATED); run the Cleanup block instead of pvl_reset_failed_setup." >&2
    return 1
  fi
  if [[ ! ${PVL_DIR:-} =~ ^/tmp/cka-pvl\.[[:alnum:]]{8}$ || ! -d ${PVL_DIR:-} ]]; then
    echo "No incomplete Setup directory to reset; nothing removed." >&2
    return 1
  fi
  cluster="cka-pvl-$(printf %s "${PVL_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')"
  if ! kept_id=$(<"$PVL_DIR/docker-id") || [[ -z $kept_id || $kept_id != "${PVL_DOCKER_ID:-}" ]]; then
    echo "The daemon record $PVL_DIR/docker-id is missing or differs from PVL_DOCKER_ID; nothing removed." >&2
    return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$kept_id" ]]; then
    echo "Docker is not answering from the daemon Setup used ($kept_id); nothing removed." >&2
    return 1
  fi
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters 2>/dev/null); then
    echo "Cannot list kind clusters; kept $PVL_DIR until you verify no cluster exists." >&2
    return 1
  fi
  if grep -qx -- "$cluster" <<<"$clusters"; then
    echo "kind lists $cluster; verify its containers belong to this run before setting PVL_CREATED=$cluster for Cleanup (if another process created it, do not delete it)." >&2
    return 1
  fi
  rm -rf -- "${PVL_DIR:?run the Setup block first}/cache" &&
    rm -f -- "${PVL_DIR:?run the Setup block first}/kubeconfig" "${PVL_DIR:?run the Setup block first}/kubeconfig.lock" "${PVL_DIR:?run the Setup block first}/kind-config.yaml" &&
    if ! extra=$(find "${PVL_DIR:?run the Setup block first}" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
      echo "Kept $PVL_DIR because unexpected files exist (${extra:-unreadable})." >&2
      return 1
    fi &&
    : "${PVL_DIR:?run the Setup block first}" && rm -f -- "$PVL_DIR/docker-id" && rmdir -- "${PVL_DIR:?run the Setup block first}" || { : "${PVL_DIR:?run the Setup block first}" && printf '%s\n' "$kept_id" > "$PVL_DIR/docker-id"; return 1; } &&
    unset PVL_DIR PVL_DOCKER_ID PVL_CP PVL_WORKER PVL_READY &&
    echo "Reset incomplete Setup directory."
}
pvl_setup() {
  local kver kmaj kmin minor clusters dir cluster tool
  if [[ -n ${PVL_CREATED:-} || -n ${PVL_DIR:-} ]]; then
    echo "This shell already records lab state (${PVL_CREATED:-$PVL_DIR}); run Cleanup (or pvl_reset_failed_setup if Setup failed before cluster creation) before retrying Setup." >&2
    return 1
  fi
  for tool in docker kind kubectl; do
    if ! command -v "$tool" >/dev/null 2>&1; then
      echo "Missing required tool '$tool'; install it and retry Setup." >&2
      return 1
    fi
  done
  kver=$(command kind version 2>/dev/null | sed -n 's/^kind v\([0-9][0-9]*\)\.\([0-9][0-9]*\)\..*/\1 \2/p')
  read -r kmaj kmin <<<"$kver"
  if [[ -z $kmaj || ( $kmaj -eq 0 && $kmin -lt 33 ) ]]; then
    echo "kind version '${kver:-unknown}' is older than v0.33.0; install kind v0.33.0 or newer and retry Setup." >&2
    return 1
  fi
  minor=$(KUBERC=off KUBECTL_KUBERC=false command kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
  if [[ -z $minor || $minor -lt 36 || $minor -gt 38 ]]; then
    echo "kubectl client minor '${minor:-unknown}' is outside 1.36-1.38; install a supported client and retry Setup." >&2
    return 1
  fi
  if ! PVL_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $PVL_DOCKER_ID ]]; then
    unset PVL_DOCKER_ID
    echo "Docker is not answering or returned no daemon ID; start Docker and retry Setup." >&2
    return 1
  fi
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters 2>/dev/null); then
    unset PVL_DOCKER_ID
    echo "kind could not list clusters on Docker; verify kind and Docker, then retry Setup." >&2
    return 1
  fi
  dir=$(mktemp -d /tmp/cka-pvl.XXXXXXXX) || { unset PVL_DOCKER_ID; return 1; }
  cluster=cka-pvl-$(printf %s "${dir##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  if grep -qx -- "$cluster" <<<"$clusters"; then
    rmdir -- "${dir:?}" 2>/dev/null || true
    unset PVL_DOCKER_ID
    echo "Cluster name '$cluster' already exists; retry Setup for a fresh name." >&2
    return 1
  fi
  PVL_DIR=$dir
  if ! { : "${PVL_DIR:?run the Setup block first}" && printf '%s\n' "${PVL_DOCKER_ID:?run the Setup block first}" > "$PVL_DIR/docker-id" &&
    printf '%s\n' 'kind: Cluster' 'apiVersion: kind.x-k8s.io/v1alpha4' 'nodes:' '- role: control-plane' '- role: worker' > "${PVL_DIR:?run the Setup block first}/kind-config.yaml"; }; then
    rm -f -- "${PVL_DIR:?run the Setup block first}/docker-id" "${PVL_DIR:?run the Setup block first}/kind-config.yaml" 2>/dev/null || true
    rmdir -- "${PVL_DIR:?run the Setup block first}" 2>/dev/null || true
    unset PVL_DIR PVL_DOCKER_ID
    return 1
  fi
  printf 'PVL_DIR=%s\nPVL_DOCKER_ID=%s\n' "$PVL_DIR" "$PVL_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "${cluster:?run the Setup block first}" \
      --config "${PVL_DIR:?run the Setup block first}/kind-config.yaml" --kubeconfig "${PVL_DIR:?run the Setup block first}/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    PVL_CREATED=$cluster &&
    printf 'PVL_CREATED=%s\n' "$PVL_CREATED" &&
    PVL_CP=$PVL_CREATED-control-plane &&
    PVL_WORKER=$PVL_CREATED-worker &&
    KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${PVL_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${PVL_DIR:?run the Setup block first}/cache" \
      --context "kind-${PVL_CREATED:?this lesson created no cluster}" wait --for=condition=Ready "node/$PVL_CP" "node/$PVL_WORKER" --timeout=180s &&
    KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${PVL_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${PVL_DIR:?run the Setup block first}/cache" \
      --context "kind-${PVL_CREATED:?this lesson created no cluster}" -n local-path-storage wait --for=condition=Available deployment/local-path-provisioner --timeout=180s &&
    [[ $(KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${PVL_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${PVL_DIR:?run the Setup block first}/cache" \
      --context "kind-${PVL_CREATED:?this lesson created no cluster}" get storageclass standard -o jsonpath='{.volumeBindingMode}') == WaitForFirstConsumer ]] &&
    KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${PVL_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${PVL_DIR:?run the Setup block first}/cache" \
      --context "kind-${PVL_CREATED:?this lesson created no cluster}" create namespace pv-lab &&
    KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${PVL_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${PVL_DIR:?run the Setup block first}/cache" \
      --context "kind-${PVL_CREATED:?this lesson created no cluster}" create namespace pv-other &&
    [[ $(KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${PVL_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${PVL_DIR:?run the Setup block first}/cache" \
      --context "kind-${PVL_CREATED:?this lesson created no cluster}" version -o jsonpath='{.serverVersion.gitVersion}') == v1.37.0 ]] &&
    PVL_READY=true &&
    pvl version &&
    echo "Practice cluster ready ($PVL_CREATED on worker $PVL_WORKER)"
}
pvl_setup
```

Continue only when you see `Server Version: v1.37.0` and `Practice cluster ready (...)`.

**If Setup fails, use one short recovery path before retrying:**
- **A pre-check failed** (`Missing required tool`, `kind version`, `kubectl client minor`, `Docker is not answering`, or `kind could not list clusters`): Setup created no folder and set no variables. Fix the tool and rerun the Setup block.
- **Cluster creation failed before `PVL_CREATED` was set:** run `pvl_reset_failed_setup`. It verifies the recorded Docker daemon ID and checks `kind get clusters`; if no partial cluster exists, it removes `$PVL_DIR` (preserving `$PVL_DIR/docker-id` if `rmdir` fails) and clears the session variables so you can rerun Setup. If `kind` refused because another process already created that cluster name, do **not** delete that cluster — open a fresh shell and rerun Setup for a new random name. Only if you confirm with `docker ps -a --filter label=io.x-k8s.kind.cluster=<name>` that partial containers belong to this failed run should you set `PVL_CREATED` to that name, run the **Cleanup** block below, and then rerun Setup.
- **A post-create wait failed after `PVL_CREATED` was set:** run the **Cleanup** block below, then rerun Setup.

---

### Task 1: Create a Node-Pinned Static PersistentVolume

**Goal:** Create a cluster-scoped `PersistentVolume` named `lab-pv` with:
- capacity `1Gi`
- `accessModes: [ReadWriteOnce]`
- `persistentVolumeReclaimPolicy: Retain`
- `storageClassName: manual`
- label `lab: storage`
- `hostPath` at `/tmp/lab-pv-data` with `type: DirectoryOrCreate`
- `spec.nodeAffinity` pinning the PV to your worker node (`$PVL_WORKER`), because `hostPath` is node-local and a multi-node cluster must land every Pod consuming this PV on the same node.

<details>
<summary>Hint</summary>

Use `pvl apply -f -` with a YAML heredoc. Put `kubernetes.io/hostname` with `operator: In` and value `$PVL_WORKER` under `spec.nodeAffinity.required.nodeSelectorTerms[].matchExpressions`, then wait for `lab-pv` to reach `Available` with `pvl_wait_pv_phase lab-pv Available`.

</details>

<details>
<summary>Show solution</summary>

```bash
pvl apply -f - <<EOF &&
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
          - ${PVL_WORKER:?run the Setup block first}
EOF
pvl_wait_pv_phase lab-pv Available &&
pvl get pv lab-pv
```

</details>

**Check Task 1:**

```bash
pvl_wait_pv_phase lab-pv Available &&
pvl get pv lab-pv -o jsonpath='{.metadata.name} phase={.status.phase} cap={.spec.capacity.storage} modes={.spec.accessModes[*]} reclaim={.spec.persistentVolumeReclaimPolicy} class={.spec.storageClassName} label={.metadata.labels.lab} path={.spec.hostPath.path}/{.spec.hostPath.type} affinity={.spec.nodeAffinity.required.nodeSelectorTerms[0].matchExpressions[0].key}:{.spec.nodeAffinity.required.nodeSelectorTerms[0].matchExpressions[0].operator}:{.spec.nodeAffinity.required.nodeSelectorTerms[0].matchExpressions[0].values[*]}{"\n"}'
```

Expected output (with your run's worker node name in place of `<PVL_WORKER>`):
`pv/lab-pv phase=Available` followed by `lab-pv phase=Available cap=1Gi modes=ReadWriteOnce reclaim=Retain class=manual label=storage path=/tmp/lab-pv-data/DirectoryOrCreate affinity=kubernetes.io/hostname:In:<PVL_WORKER>`.
A wrong solution exits non-zero (missing `lab-pv` or wrong phase) or shows a different value such as `reclaim=Delete`, `label=other`, `affinity=kubernetes.io/hostname:NotIn:...`, or more than one node in `affinity`.

---

### Task 2: Bind a Smaller PVC via Label Selector

**Goal:** In namespace `pv-lab`, create a `PersistentVolumeClaim` named `lab-pvc` requesting `500Mi` with `ReadWriteOnce`, `storageClassName: manual`, and `selector.matchLabels: {lab: storage}`. Verify that `lab-pvc` binds to `lab-pv` and receives the full `1Gi` capacity of `lab-pv` (proving one-to-one exclusivity).

<details>
<summary>Hint</summary>

Create the PVC with `pvl apply -f -` (which targets namespace `pv-lab`), wait for `Bound` with `pvl_wait_pvc_phase lab-pvc Bound`, and inspect both `pvl get pvc lab-pvc` and `pvl get pv lab-pv`.

</details>

<details>
<summary>Show solution</summary>

```bash
pvl apply -f - <<'EOF' &&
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
pvl_wait_pvc_phase lab-pvc Bound &&
pvl get pvc lab-pvc &&
pvl get pv lab-pv
```

</details>

**Check Task 2:**

```bash
pvl_wait_pvc_phase lab-pvc Bound &&
pvl get pvc lab-pvc -o jsonpath='{.metadata.namespace}/{.metadata.name} phase={.status.phase} req={.spec.resources.requests.storage} cap={.status.capacity.storage} vol={.spec.volumeName} selector={.spec.selector.matchLabels.lab}{"\n"}' &&
pvl get pv lab-pv -o jsonpath='{.metadata.name} phase={.status.phase} claim={.spec.claimRef.namespace}/{.spec.claimRef.name}{"\n"}'
```

Expected output:
`pvc/pv-lab/lab-pvc phase=Bound`, then `pv-lab/lab-pvc phase=Bound req=500Mi cap=1Gi vol=lab-pv selector=storage`, then `lab-pv phase=Bound claim=pv-lab/lab-pvc`.
A wrong solution times out waiting for `Bound` (for example a PVC in the wrong namespace or with a mismatched selector) or prints a different request, missing `selector=storage`, or another `claim`.

---

### Task 3: Persist Data Across Pod Replacement and Inspect `Unused` Tracking

**Goal:**
1. Create Pod `storage-pod` (`busybox:1.36`) in `pv-lab` mounting `lab-pvc` at `/data`, writing a line formatted `written-by-storage-pod: <UTC timestamp>` to `/data/timestamp.txt`, and sleeping.
2. Confirm the file was written, delete `storage-pod`, and wait for its deletion to finish.
3. Create a replacement Pod `storage-pod-v2` (`busybox:1.36`) mounting `lab-pvc` at `/data` that reads `/data/timestamp.txt` (without writing to it) and prints it to stdout before sleeping.
4. Confirm `storage-pod-v2` lands on `$PVL_WORKER`, reads back the original file, and that Kubernetes {{exam-version cka}}'s `Unused` condition on `lab-pvc` reports `False` (`PodUsingPVC`).

<details>
<summary>Hint</summary>

Quote the heredoc (`<<'EOF'`) so `$(date -u +%Y-%m-%dT%H:%M:%SZ)` runs inside the container rather than your host shell. Wait for `storage-pod` to be `Ready` and for `/data/timestamp.txt` to be non-empty before deleting `storage-pod`.

</details>

<details>
<summary>Show solution</summary>

```bash
pvl apply -f - <<'EOF' &&
apiVersion: v1
kind: Pod
metadata:
  name: storage-pod
spec:
  containers:
  - name: writer
    image: busybox:1.36
    command: ['sh', '-c', 'echo "written-by-storage-pod: $(date -u +%Y-%m-%dT%H:%M:%SZ)" > /data/timestamp.txt && sleep 3600']
    volumeMounts:
    - name: storage
      mountPath: /data
  volumes:
  - name: storage
    persistentVolumeClaim:
      claimName: lab-pvc
EOF
pvl wait --for=condition=Ready pod/storage-pod --timeout=120s &&
PVL_T3_LINE=$(pvl exec storage-pod -- sh -c 'for i in $(seq 1 15); do [ -s /data/timestamp.txt ] && cat /data/timestamp.txt && exit 0; sleep 1; done; exit 1') &&
[[ $PVL_T3_LINE =~ ^written-by-storage-pod:\ [0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$ ]] &&
printf '%s\n' "$PVL_T3_LINE" &&
pvl delete pod storage-pod --wait=true &&
pvl apply -f - <<'EOF' &&
apiVersion: v1
kind: Pod
metadata:
  name: storage-pod-v2
spec:
  containers:
  - name: reader
    image: busybox:1.36
    command: ['sh', '-c', 'cat /data/timestamp.txt && sleep 3600']
    volumeMounts:
    - name: storage
      mountPath: /data
  volumes:
  - name: storage
    persistentVolumeClaim:
      claimName: lab-pvc
EOF
pvl wait --for=condition=Ready pod/storage-pod-v2 --timeout=120s &&
for attempt in {1..15}; do
  [[ $(pvl get pvc lab-pvc -o jsonpath='{.status.conditions[?(@.type=="Unused")].status}/{.status.conditions[?(@.type=="Unused")].reason}' 2>/dev/null || true) == False/PodUsingPVC ]] && break
  sleep 1
done &&
pvl logs storage-pod-v2 &&
pvl get pvc lab-pvc -o jsonpath='Unused={.status.conditions[?(@.type=="Unused")].status} reason={.status.conditions[?(@.type=="Unused")].reason}{"\n"}'
```

</details>

**Check Task 3:**

```bash
pvl get pods -o custom-columns='POD:.metadata.name,PHASE:.status.phase,NODE:.spec.nodeName,CLAIM:.spec.volumes[0].persistentVolumeClaim.claimName,CMD:.spec.containers[0].command[*]' &&
pvl get pvc lab-pvc -o jsonpath='pvc={.metadata.name} Unused={.status.conditions[?(@.type=="Unused")].status}/{.status.conditions[?(@.type=="Unused")].reason}{"\n"}' &&
pvl logs storage-pod-v2 && pvl exec storage-pod-v2 -- cat /data/timestamp.txt
```

Expected output (with your run's worker node and UTC timestamp):
one Pod row `storage-pod-v2   Running   <PVL_WORKER>   lab-pvc   sh -c cat /data/timestamp.txt && sleep 3600`, then `pvc=lab-pvc Unused=False/PodUsingPVC`, then two identical lines starting with `written-by-storage-pod: `.
A wrong solution still lists `storage-pod`, prints a wrong `CLAIM` or `NODE`, shows `Unused=True/...`, fails on `cat /data/timestamp.txt`, or prints mismatched log and file lines.

---

### Task 4: Observe PVC Protection, `Released` Phase, and Safe Recovery

**Goal:**
1. Trigger deletion of `lab-pvc` while `storage-pod-v2` is still running (`--wait=false`), proving `kubernetes.io/pvc-protection` keeps `lab-pvc` in `Terminating` (with a `deletionTimestamp`) until the Pod is removed.
2. Delete `storage-pod-v2` and wait for `lab-pvc` to disappear; confirm `lab-pv` moves to `Released` (because its reclaim policy is `Retain`) and keeps its stale `claimRef`.
3. Update `spec.claimRef` on `lab-pv` to reserve it specifically for `pv-lab/lab-pvc-recovered` while clearing `uid` and `resourceVersion` (keeping it reserved so no other pending PVC can grab the retained data first), confirm `lab-pv` returns to `Available`, bind `lab-pvc-recovered` directly to `lab-pv` using `volumeName: lab-pv`, mount `lab-pvc-recovered` in Pod `verify-recovery` (`busybox:1.36`), and verify the original `/data/timestamp.txt` survived.

<details>
<summary>Hint</summary>

Delete `lab-pvc` with `--wait=false` and inspect `.metadata.deletionTimestamp` and `.metadata.finalizers`. After deleting `storage-pod-v2`, wait for `pvl wait --for=delete pvc/lab-pvc`, wait for `pvl_wait_pv_phase lab-pv Released`, then patch `lab-pv` with `{"spec":{"claimRef":{"name":"lab-pvc-recovered","namespace":"pv-lab","uid":null,"resourceVersion":null}}}`.

</details>

<details>
<summary>Show solution</summary>

```bash
pvl delete pvc lab-pvc --wait=false &&
for attempt in {1..15}; do
  [[ -n $(pvl get pvc lab-pvc -o jsonpath='{.metadata.deletionTimestamp}' 2>/dev/null || true) ]] && break
  sleep 1
done &&
[[ -n $(pvl get pvc lab-pvc -o jsonpath='{.metadata.deletionTimestamp}') && $(pvl get pvc lab-pvc -o jsonpath='{.metadata.finalizers[*]}') == *kubernetes.io/pvc-protection* ]] &&
PVL_T4_OLD_UID=$(pvl get pvc lab-pvc -o jsonpath='{.metadata.uid}') &&
pvl get pvc lab-pvc -o jsonpath='Protected PVC: finalizers={.metadata.finalizers} deletionTimestamp={.metadata.deletionTimestamp}{"\n"}' &&
pvl delete pod storage-pod-v2 --wait=true &&
pvl wait --for=delete pvc/lab-pvc --timeout=60s &&
pvl_wait_pv_phase lab-pv Released &&
[[ $(pvl get pv lab-pv -o jsonpath='{.spec.claimRef.uid}') == "$PVL_T4_OLD_UID" ]] &&
pvl get pv lab-pv &&
pvl patch pv lab-pv --type=merge -p '{"spec":{"claimRef":{"name":"lab-pvc-recovered","namespace":"pv-lab","uid":null,"resourceVersion":null}}}' &&
pvl_wait_pv_phase lab-pv Available &&
pvl apply -f - <<'EOF' &&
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
    command: ['sh', '-c', 'cat /data/timestamp.txt && sleep 3600']
    volumeMounts:
    - name: storage
      mountPath: /data
  volumes:
  - name: storage
    persistentVolumeClaim:
      claimName: lab-pvc-recovered
EOF
pvl_wait_pvc_phase lab-pvc-recovered Bound &&
pvl wait --for=condition=Ready pod/verify-recovery --timeout=120s &&
pvl logs verify-recovery
```

</details>

**Check Task 4:**

```bash
pvl get pvc,pod -o custom-columns='KIND:.kind,NAME:.metadata.name,PHASE:.status.phase,VOL:.spec.volumeName,CLAIM:.spec.volumes[0].persistentVolumeClaim.claimName' &&
pvl get pv lab-pv -o jsonpath='pv={.metadata.name} phase={.status.phase} claim={.spec.claimRef.namespace}/{.spec.claimRef.name}{"\n"}' &&
pvl logs verify-recovery && pvl exec verify-recovery -- cat /data/timestamp.txt
```

Expected output (with your original UTC timestamp):
two rows in `pv-lab` — `PersistentVolumeClaim   lab-pvc-recovered   Bound     lab-pv   <none>` and `Pod   verify-recovery   Running   <none>   lab-pvc-recovered` — followed by `pv=lab-pv phase=Bound claim=pv-lab/lab-pvc-recovered` and two identical lines starting with `written-by-storage-pod: `.
A wrong solution still lists `lab-pvc` or `storage-pod-v2`, shows `CLAIM` as `<none>` (mounting `hostPath` directly instead of `lab-pvc-recovered`), leaves `lab-pv` in `Released`, or fails to read `/data/timestamp.txt`.

---

### Task 5: Dynamic Provisioning with `WaitForFirstConsumer`

**Goal:**
1. Inspect the cluster's `standard` StorageClass and confirm it is marked default and uses `WaitForFirstConsumer`.
2. Create a PVC named `dyn-pvc` requesting `100Mi` with `ReadWriteOnce` and **omit `storageClassName`**, proving that `DefaultStorageClass` admission assigns `standard` and that `dyn-pvc` stays `Pending` with a `WaitForFirstConsumer` event until a Pod consumes it.
3. Create Pod `dyn-pod` (`busybox:1.36`) mounting `dyn-pvc` at `/work` and writing `dynamic-ok` to `/work/check.txt`; confirm `dyn-pvc` binds to a dynamically provisioned PV whose reclaim policy is `Delete`.

<details>
<summary>Hint</summary>

Check `pvl get storageclass`. After creating `dyn-pvc` without `storageClassName`, inspect `pvl describe pvc dyn-pvc` to see `WaitForFirstConsumer` before creating `dyn-pod`.

</details>

<details>
<summary>Show solution</summary>

```bash
pvl get storageclass &&
pvl apply -f - <<'EOF' &&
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
for attempt in {1..15}; do
  pvl describe pvc dyn-pvc | grep -q WaitForFirstConsumer && break
  sleep 1
done &&
[[ $(pvl get pvc dyn-pvc -o jsonpath='{.spec.storageClassName}/{.status.phase}') == standard/Pending ]] &&
pvl describe pvc dyn-pvc | grep WaitForFirstConsumer &&
pvl apply -f - <<'EOF' &&
apiVersion: v1
kind: Pod
metadata:
  name: dyn-pod
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ['sh', '-c', 'echo dynamic-ok > /work/check.txt && sleep 3600']
    volumeMounts:
    - name: work
      mountPath: /work
  volumes:
  - name: work
    persistentVolumeClaim:
      claimName: dyn-pvc
EOF
pvl_wait_pvc_phase dyn-pvc Bound &&
pvl wait --for=condition=Ready pod/dyn-pod --timeout=120s &&
pvl exec dyn-pod -- sh -c 'for i in $(seq 1 15); do [ -s /work/check.txt ] && cat /work/check.txt && exit 0; sleep 1; done; exit 1' &&
pvl get pv "$(pvl get pvc dyn-pvc -o jsonpath='{.spec.volumeName}')"
```

</details>

**Check Task 5:**

```bash
pvl_wait_pvc_phase dyn-pvc Bound &&
pvl get pv "$(pvl get pvc dyn-pvc -o jsonpath='{.spec.volumeName}')" -o jsonpath='pv={.metadata.name} class={.spec.storageClassName} reclaim={.spec.persistentVolumeReclaimPolicy} claim={.spec.claimRef.namespace}/{.spec.claimRef.name} phase={.status.phase}{"\n"}' &&
pvl get pod dyn-pod -o jsonpath='pod={.metadata.name} mount={.spec.containers[0].volumeMounts[0].name}:{.spec.containers[0].volumeMounts[0].mountPath} vol={.spec.volumes[0].name}:{.spec.volumes[0].persistentVolumeClaim.claimName}{"\n"}' && pvl exec dyn-pod -- cat /work/check.txt
```

Expected output (with the dynamically generated `pvc-...` PV name):
`pvc/pv-lab/dyn-pvc phase=Bound`, then `pv=pvc-<id> class=standard reclaim=Delete claim=pv-lab/dyn-pvc phase=Bound`, then `pod=dyn-pod mount=work:/work vol=work:dyn-pvc` and `dynamic-ok`.
A wrong solution times out waiting for `Bound`, shows a non-`standard` class or `Retain` reclaim policy, shows `/work` backed by a different volume/claim, or prints something other than `dynamic-ok` (or fails when `/work/check.txt` is missing).

---

### Task 6: CKA Speed Drills — Four Storage Edge Cases Live

**Goal:** Prove four high-frequency CKA exam rules directly on your Kubernetes 1.37 cluster: <!-- exam-version-literal: example 1.37 -->
1. **`local` PV requires `nodeAffinity`:** confirm the API server rejects a `local` PV without `spec.nodeAffinity` (`Local volume requires node affinity`), then create a valid `local` PV named `local-pv-drill` with `spec.nodeAffinity` targeting `$PVL_WORKER`. (`local-pv-drill` tests API validation and the `Available` phase only, without mounting it in a Pod, so `/tmp/local-drill` does not need to be pre-created on `$PVL_WORKER`.)
2. **Cross-namespace PVC lookup fails at scheduling:** create Pod `cross-ns-pod` in namespace `pv-other` referencing `claimName: dyn-pvc` (which exists only in `pv-lab`), and confirm `kube-scheduler` records `FailedScheduling` with `persistentvolumeclaim "dyn-pvc" not found`.
3. **Requested-mode containment:** create no-class PV `mode-pv` (`storageClassName: ""`, `accessModes: [ReadWriteMany]`, label `drill: mode-mismatch`) and PVC `rwo-mismatch-pvc` (`storageClassName: ""`, `accessModes: [ReadWriteOnce]`, `selector.matchLabels: {drill: mode-mismatch}`); confirm `rwo-mismatch-pvc` stays `Pending` even though `mode-pv` is `Available` and larger (the `drill: mode-mismatch` selector ensures `rwo-mismatch-pvc` cannot accidentally bind to `named-pv` regardless of apply order).
4. **`volumeName` bypasses `selector` and `storageClassName: ""` avoids defaulting:** create no-class PV `named-pv` (`storageClassName: ""`, `accessModes: [ReadWriteOnce]`, label `tier: silver`) and PVC `named-pvc` (`storageClassName: ""`, `accessModes: [ReadWriteOnce]`, `volumeName: named-pv`, `selector.matchLabels: {tier: gold}`); confirm `named-pvc` keeps `storageClassName: ""` and binds to `named-pv` despite the non-matching `tier: gold` selector.

<details>
<summary>Hint</summary>

Use `pvl_must_fail 'Local volume requires node affinity'` around a `pvl create -f -` heredoc for the invalid `local` PV. For the cross-namespace Pod, pass `-n pv-other` to `pvl`, then poll `pvl -n pv-other describe pod cross-ns-pod` for `persistentvolumeclaim "dyn-pvc" not found`.

</details>

<details>
<summary>Show solution</summary>

```bash
pvl_must_fail 'Local volume requires node affinity' pvl create -f - <<'EOF' &&
apiVersion: v1
kind: PersistentVolume
metadata:
  name: local-pv-invalid
spec:
  capacity:
    storage: 1Gi
  accessModes:
    - ReadWriteOnce
  storageClassName: local-storage
  local:
    path: /tmp/local-drill
EOF
pvl apply -f - <<EOF &&
apiVersion: v1
kind: PersistentVolume
metadata:
  name: local-pv-drill
spec:
  capacity:
    storage: 1Gi
  accessModes:
    - ReadWriteOnce
  persistentVolumeReclaimPolicy: Retain
  storageClassName: local-storage
  local:
    path: /tmp/local-drill
  nodeAffinity:
    required:
      nodeSelectorTerms:
      - matchExpressions:
        - key: kubernetes.io/hostname
          operator: In
          values:
          - ${PVL_WORKER:?run the Setup block first}
---
apiVersion: v1
kind: PersistentVolume
metadata:
  name: mode-pv
  labels:
    drill: mode-mismatch
spec:
  capacity:
    storage: 2Gi
  accessModes:
    - ReadWriteMany
  persistentVolumeReclaimPolicy: Retain
  storageClassName: ""
  hostPath:
    path: /tmp/mode-pv-data
    type: DirectoryOrCreate
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: rwo-mismatch-pvc
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 1Gi
  storageClassName: ""
  selector:
    matchLabels:
      drill: mode-mismatch
---
apiVersion: v1
kind: PersistentVolume
metadata:
  name: named-pv
  labels:
    tier: silver
spec:
  capacity:
    storage: 2Gi
  accessModes:
    - ReadWriteOnce
  persistentVolumeReclaimPolicy: Retain
  storageClassName: ""
  hostPath:
    path: /tmp/named-pv-data
    type: DirectoryOrCreate
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: named-pvc
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 1Gi
  storageClassName: ""
  volumeName: named-pv
  selector:
    matchLabels:
      tier: gold
EOF
pvl -n pv-other apply -f - <<'EOF' &&
apiVersion: v1
kind: Pod
metadata:
  name: cross-ns-pod
  namespace: pv-other
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ['sleep', '3600']
    volumeMounts:
    - name: data
      mountPath: /data
  volumes:
  - name: data
    persistentVolumeClaim:
      claimName: dyn-pvc
EOF
pvl_wait_pv_phase local-pv-drill Available &&
pvl_wait_pv_phase mode-pv Available &&
pvl_wait_pvc_phase named-pvc Bound &&
for attempt in {1..20}; do
  pvl -n pv-other describe pod cross-ns-pod | grep -q 'persistentvolumeclaim "dyn-pvc" not found' && break
  sleep 1
done &&
pvl -n pv-other describe pod cross-ns-pod | grep 'persistentvolumeclaim "dyn-pvc" not found' &&
pvl get pvc rwo-mismatch-pvc named-pvc
```

</details>

**Check Task 6:**

```bash
pvl get pv local-pv-drill mode-pv named-pv -o custom-columns='NAME:.metadata.name,PHASE:.status.phase,CAP:.spec.capacity.storage,MODES:.spec.accessModes[*],CLASS:.spec.storageClassName,LOCAL:.spec.local.path,AFFINITY:.spec.nodeAffinity.required.nodeSelectorTerms[0].matchExpressions[0].key,OP:.spec.nodeAffinity.required.nodeSelectorTerms[0].matchExpressions[0].operator,NODE:.spec.nodeAffinity.required.nodeSelectorTerms[0].matchExpressions[0].values[*],TIER:.metadata.labels.tier' &&
pvl get pvc rwo-mismatch-pvc named-pvc -o custom-columns='NAME:.metadata.name,PHASE:.status.phase,REQ:.spec.resources.requests.storage,MODES:.spec.accessModes[*],CLASS:.spec.storageClassName,VOL:.spec.volumeName,SEL_DRILL:.spec.selector.matchLabels.drill,SEL_TIER:.spec.selector.matchLabels.tier' &&
pvl -n pv-other get events --field-selector involvedObject.name=cross-ns-pod,reason=FailedScheduling -o custom-columns='POD:.involvedObject.name,REASON:.reason,MESSAGE:.message'
```

Expected output (with your run's worker node name in place of `<PVL_WORKER>`):
- PVs: `local-pv-drill` (`Available`, `1Gi`, `ReadWriteOnce`, `local-storage`, `LOCAL=/tmp/local-drill`, `AFFINITY=kubernetes.io/hostname`, `OP=In`, `NODE=<PVL_WORKER>`), `mode-pv` (`Available`, `2Gi`, `ReadWriteMany`, `CLASS=<none>`), and `named-pv` (`Bound`, `2Gi`, `ReadWriteOnce`, `CLASS=<none>`, `TIER=silver`).
- PVCs: `rwo-mismatch-pvc` (`Pending`, `1Gi`, `ReadWriteOnce`, `CLASS=<none>`, `SEL_DRILL=mode-mismatch`) and `named-pvc` (`Bound`, `1Gi`, `ReadWriteOnce`, `CLASS=<none>`, `VOL=named-pv`, `SEL_TIER=gold`).
- Events: `cross-ns-pod`, `FailedScheduling`, `... persistentvolumeclaim "dyn-pvc" not found`.
A wrong solution shows `<none>` in `LOCAL` (used `hostPath`), `OP=NotIn`, more than one node in `NODE`, a non-empty `CLASS` on `rwo-mismatch-pvc` or `named-pvc`, `TIER=gold` on `named-pv`, or no `FailedScheduling` event with `persistentvolumeclaim "dyn-pvc" not found`.

---

**Success Criteria:**

- [ ] `lab-pv` created as `Available`, `Retain`, `manual`, and pinned to `$PVL_WORKER`.
- [ ] `lab-pvc` requested `500Mi` with `selector.matchLabels: {lab: storage}` and bound exclusively to the `1Gi` `lab-pv`.
- [ ] Data written by `storage-pod` persisted in `storage-pod-v2`, and Kubernetes {{exam-version cka}}'s `Unused` PVC condition reported `False` (`PodUsingPVC`).
- [ ] `kubernetes.io/pvc-protection` held `lab-pvc` in `Terminating` until `storage-pod-v2` was deleted, `lab-pv` moved to `Released`, and updating `claimRef` to `lab-pvc-recovered` with `uid` cleared allowed `lab-pvc-recovered` to rebind and read back the original file.
- [ ] `dyn-pvc` defaulted to `standard`, waited on `WaitForFirstConsumer`, and bound dynamically to a `Delete`-policy PV once `dyn-pod` scheduled.
- [ ] All four Task 6 edge cases passed, and Cleanup removed only this run's kind cluster and temp directory.

### Cleanup

Remove only what Setup created: this run's `kind` cluster (named in `PVL_CREATED`, which Setup sets only after `kind create cluster` succeeds) and the run's private `/tmp/cka-pvl.*` directory. Copied alone into a new terminal or after a refused Setup, both Cleanup and its delete line refuse and touch nothing. Before deleting, Cleanup verifies `PVL_CREATED` matches the name derived from `PVL_DIR` and that Docker still answers from Setup's recorded daemon ID, and passes `--kubeconfig "${PVL_DIR:?...}/kubeconfig"` so your usual kubeconfig is never touched.

```bash
pvl_cleanup() {
  local clusters daemon recorded extra
  [[ -n ${PVL_CREATED:-} && -d ${PVL_DIR:-} && -n ${PVL_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2
    return 1
  }
  if [[ ! $PVL_DIR =~ ^/tmp/cka-pvl\.[[:alnum:]]{8}$ ||
    $PVL_CREATED != "cka-pvl-$(printf %s "${PVL_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$PVL_DIR and $PVL_CREATED are not a run directory and cluster name Setup made together; nothing removed." >&2
    return 1
  fi
  if ! recorded=$(<"$PVL_DIR/docker-id") || [[ -z $recorded || $recorded != "$PVL_DOCKER_ID" ]]; then
    echo "The daemon record $PVL_DIR/docker-id is missing or differs from PVL_DOCKER_ID; nothing removed." >&2
    return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run pvl_cleanup again." >&2
    return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "${PVL_CREATED:?this lesson created no cluster}" --kubeconfig "${PVL_DIR:?run the Setup block first}/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || grep -qx -- "$PVL_CREATED" <<<"$clusters"; then
    echo "Could not confirm deletion of $PVL_CREATED; kept $PVL_DIR. Run pvl_cleanup again." >&2
    return 1
  fi
  rm -rf -- "${PVL_DIR:?run the Setup block first}/cache" &&
    rm -f -- "${PVL_DIR:?run the Setup block first}/kubeconfig" "${PVL_DIR:?run the Setup block first}/kubeconfig.lock" "${PVL_DIR:?run the Setup block first}/kind-config.yaml" &&
    if ! extra=$(find "${PVL_DIR:?run the Setup block first}" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
      echo "Cluster is gone, but $PVL_DIR holds extra files (${extra:-unreadable}); move them out and run Cleanup again." >&2
      return 1
    fi &&
    : "${PVL_DIR:?run the Setup block first}" && rm -f -- "$PVL_DIR/docker-id" && rmdir -- "${PVL_DIR:?run the Setup block first}" || { : "${PVL_DIR:?run the Setup block first}" && printf '%s\n' "$recorded" > "$PVL_DIR/docker-id"; return 1; }
  echo "Removed kind cluster $PVL_CREATED and $PVL_DIR."
  unset PVL_CREATED PVL_READY PVL_DIR PVL_DOCKER_ID PVL_CP PVL_WORKER PVL_T3_LINE PVL_T4_OLD_UID
  unset -f pvl pvl_wait_pv_phase pvl_wait_pvc_phase pvl_must_fail pvl_reset_failed_setup pvl_setup pvl_cleanup
}
pvl_cleanup
```

Expected result: `Removed kind cluster cka-pvl-<suffix> and /tmp/cka-pvl.<suffix>.` Running the block a second time prints `This session did not create a lab cluster; nothing removed.` and exits non-zero.

If you lose the Bash session before Cleanup, open a new Bash shell, set `PVL_DIR` to the `/tmp/cka-pvl.<suffix>` directory Setup printed (or find it with `ls -d /tmp/cka-pvl.*`), derive `PVL_CREATED=cka-pvl-$(printf %s "${PVL_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')`, read the original daemon ID from Setup's file with `PVL_DOCKER_ID=$(<"$PVL_DIR/docker-id")` (never from whatever daemon Docker selects now; a directory without that record was not created by Setup), check `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` (if `$PVL_CREATED` is still listed, verify with `docker ps -a --filter label=io.x-k8s.kind.cluster="$PVL_CREATED"` that it belongs to this run; if the cluster was already deleted and only `$PVL_DIR` remains, Cleanup will still clean `$PVL_DIR` idempotently), and run the Cleanup block above. If `kind` reports `failed to update kubeconfig`, remove only `"${PVL_DIR:?run the Setup block first}/kubeconfig"` and `"${PVL_DIR:?run the Setup block first}/kubeconfig.lock"` and rerun Cleanup. Do this only for a run directory and cluster you know this exercise created.

## Sources

Every Kubernetes behavior on this page was checked against the Kubernetes v1.37 documentation snapshot (`v1-37.docs.kubernetes.io`), the Kubernetes `v1.37.0` source tree, and `kind` v0.33.0. <!-- exam-version-literal: example 1.37 -->

- [Persistent Volumes (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/) — PV/PVC contract, lifecycle, binding, access modes, volume modes, `Storage Object in Use Protection`, PV deletion-protection finalizers (stable v1.33), `Retain`/`Delete`/`Recycle`, `Reserving a PersistentVolume`, PVC expansion (stable v1.24) and failed-expansion recovery, Volume Snapshots (stable v1.20), `hostPath` single-node limitation, `MutablePVNodeAffinity` (alpha v1.35), `Retroactive default StorageClass assignment` (stable v1.28), and `Unused` PVC tracking (beta default-on v1.37). <!-- exam-version-literal: example 1.37 --> <!-- exam-version-literal: historical 1.20 1.24 1.28 1.33 1.35 1.37 -->
- [Feature Gates (v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/) — graduation and default states for `AnyVolumeDataSource` (stable v1.33), failed-expansion recovery (stable v1.34), `CrossNamespaceVolumeDataSource` (alpha v1.26, disabled by default), and `MutablePVNodeAffinity` (alpha v1.35, disabled by default). <!-- exam-version-literal: example 1.37 --> <!-- exam-version-literal: historical 1.26 1.33 1.34 1.35 -->
- [Storage Classes (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/) — `provisioner`, `reclaimPolicy`, `allowVolumeExpansion`, `mountOptions`, `volumeBindingMode` (`Immediate` vs `WaitForFirstConsumer`, including the `spec.nodeName` scheduler-bypass warning), `local` StorageClass (`kubernetes.io/no-provisioner`), and AWS EBS / Azure Disk v1.19 deprecation history. <!-- exam-version-literal: example 1.37 --> <!-- exam-version-literal: historical 1.19 -->
- [Volume Attributes Classes (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-attributes-classes/) — mutable CSI storage parameters (`volumeAttributesClassName`). <!-- exam-version-literal: example 1.37 -->
- [Dynamic Volume Provisioning (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/storage/dynamic-provisioning/) — `storageClassName`, default StorageClass annotation, and topology awareness. <!-- exam-version-literal: example 1.37 -->
- [Volume Snapshots (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/) — CSI CRDs (`VolumeSnapshot`, `VolumeSnapshotContent`, `VolumeSnapshotClass`), snapshot controller, and PVC snapshot-source protection. <!-- exam-version-literal: example 1.37 -->
- [CSI Volume Cloning (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-pvc-datasource/) — same-namespace, same-`volumeMode`, CSI-only dynamic cloning via `dataSource`. <!-- exam-version-literal: example 1.37 -->
- [Volume Populators and Data Sources (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-populators-and-data-sources/) — `dataSourceRef` (`AnyVolumeDataSource`) and `CrossNamespaceVolumeDataSource` (alpha, disabled by default) with `ReferenceGrant`. <!-- exam-version-literal: example 1.37 -->
- [StatefulSets (v1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/#volume-claim-templates) — per-replica PVCs via `volumeClaimTemplates`. <!-- exam-version-literal: example 1.37 -->
- [Change the Reclaim Policy of a PersistentVolume (v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/change-pv-reclaim-policy/) and [Change the Access Mode to ReadWriteOncePod (v1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/change-pv-access-mode-readwriteoncepod/) — patching `persistentVolumeReclaimPolicy`, clearing `claimRef.uid`, and migrating `RWO` to `RWOP`. <!-- exam-version-literal: example 1.37 -->
- [Version Skew Policy: kubectl (v1.37)](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl) and [kubectl kuberc (v1.37)](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/kuberc/) — supported `kubectl` client skew (1.36–1.38 for a 1.37 API server) and `KUBERC=off` / `KUBECTL_KUBERC=false` isolation. <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- Kubernetes `v1.37.0` source: [`index.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/index.go#L150-L168) (fewer-access-mode-first ordering), [`pv_helpers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/component-helpers/storage/volume/pv_helpers.go#L186-L359) (`FindMatchingVolume`, `CheckVolumeModeMismatches`, `CheckAccessModes`), [`pv_controller.go` L260–L476](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L260-L476) (`checkVolumeSatisfyClaim`, `emitEventForUnboundDelayBindingClaim`, named-volume and mutual-prebound binding, `FailedBinding`) and [L587–L662](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L587-L662) (pre-bound `claimRef` reservation and `Released` UID check), [`default_plugins.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/apis/config/v1/default_plugins.go#L44-L46), [`volume_restrictions.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumerestrictions/volume_restrictions.go#L261-L268), and [`volume_binding.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumebinding/volume_binding.go#L304-L359) (scheduler `PreFilter` missing-PVC checks), [`host_path.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/hostpath/host_path.go#L351-L360) (`/tmp/.+` deleter guard), [`fc.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/fc/fc.go#L152) and [`local.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/local/local.go#L586) (`mountOptions`), [`resizefs_linux.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/mount-utils/resizefs_linux.go#L58-L67) (Linux filesystem resize helper), [`validation.go` L2011–L2025](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L2011-L2025) (PV `RWOP` exclusivity), [L2221–L2319](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L2221-L2319) (`local` `nodeAffinity` requirement and mutability rules), [L2501–L2515](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L2501-L2515) (PVC `RWOP` exclusivity), and [L2596–L2623](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L2596-L2623) (PVC lower-request validation above `.status.capacity`), [`pvc_protection_controller.go` L271–L281](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/pvcprotection/pvc_protection_controller.go#L271-L281) and [L457–L486](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/pvcprotection/pvc_protection_controller.go#L457-L486) (deletion vs `Unused` condition checks), and [`setdefault/admission.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/storage/storageclass/setdefault/admission.go#L86-L120) (`DefaultStorageClass` admission).
- [`kind` v0.33.0 `const_storage.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/build/nodeimage/const_storage.go#L165-L173) — default `standard` StorageClass (`rancher.io/local-path`, `WaitForFirstConsumer`, `Delete`).

## Next Module

Continue to [Module 4.3: StorageClasses & Dynamic Provisioning](../module-4.3-storageclasses/) to learn how to move past manual volume matching and configure automated, policy-driven dynamic provisioning across cloud and local storage backends.
