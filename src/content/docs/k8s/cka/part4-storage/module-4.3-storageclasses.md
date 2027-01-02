---
revision_pending: false
title: "Module 4.3: StorageClasses & Dynamic Provisioning"
slug: k8s/cka/part4-storage/module-4.3-storageclasses
sidebar:
  order: 4
lab:
  id: cka-4.3-storageclasses
  url: https://killercoda.com/kubedojo/scenario/cka-4.3-storageclasses
  duration: "35 min"
  difficulty: intermediate
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - Automation of storage provisioning
>
> **Time to Complete**: 35-45 minutes
>
> **Prerequisites**: [Module 4.2 (PV & PVC)](../module-4.2-pv-pvc/), [Module 1.2 (CSI)](../../part1-cluster-architecture/module-1.2-extension-interfaces/)

---

## What You'll Be Able to Do

After this module, you will be able to make and verify the following storage decisions in a Kubernetes {{exam-version cka}} cluster:

- **Design** StorageClasses for dynamic provisioning across local, AWS, GCP, and Azure-style clusters.
- **Configure** default behavior, explicit opt-out behavior, reclaim policies, binding modes, parameters, and expansion settings.
- **Evaluate** `Immediate` versus `WaitForFirstConsumer` binding for zonal, local, and networked storage backends.
- **Diagnose** pending PVCs, zone scheduling conflicts, failed expansion, invalid parameters, and provisioner-controller failures.

---

## Why StorageClasses Exist

Imagine release week on a cluster with two availability zones and several teams launching new databases. With the **static provisioning** you practiced in Module 4.2, an administrator has to create a disk outside Kubernetes and write a `PersistentVolume` (`PV`) manifest before each `PersistentVolumeClaim` (`PVC`) can bind ([Persistent Volumes — Provisioning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#provisioning)). Every new database becomes a ticket queue.

**Dynamic volume provisioning** turns storage into self-service ([Dynamic Volume Provisioning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/dynamic-provisioning/)). Think of static provisioning like ordering custom furniture: somebody measures, builds the shelf, and only then can you use it. Dynamic provisioning is closer to a vending machine with labeled buttons. An administrator defines a **`StorageClass`** once—a cluster-scoped template describing a storage tier such as general-purpose disks or high-IOPS SSDs ([Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/)). The StorageClass is the machine configuration, the PVC is the button a developer presses, the **provisioner** is the mechanism behind the panel, and the PV is the volume that drops out ready to mount.

```text
+----------------------------------------------------------------------+
|               Static vs Dynamic Provisioning                         |
|                                                                      |
|   STATIC (Manual)                   DYNAMIC (Automatic)              |
|   ---------------                   -------------------              |
|                                                                      |
|   1. Admin creates PV               1. Admin creates StorageClass    |
|      |                                 |                             |
|      v                                 v                             |
|   2. User creates PVC               2. User creates PVC              |
|      |                                 |                             |
|      v                                 v                             |
|   3. Control plane binds            3. Provisioner creates PV        |
|      PVC to existing PV                |                             |
|                                        v                             |
|                                     4. Control plane binds PVC to PV |
+----------------------------------------------------------------------+
```

Kubernetes itself does not contain code to create every cloud disk or local folder. Each StorageClass sets a `provisioner` name, and a matching external controller—in modern clusters, almost always a **Container Storage Interface (`CSI`)** driver paired with its `external-provisioner` sidecar—watches for PVCs requesting that class and calls the storage backend to create the volume ([Storage Classes — Provisioner](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#provisioner), [CSI external-provisioner](https://kubernetes-csi.github.io/docs/external-provisioner.html)).

---

## Inside a StorageClass

A `StorageClass` uses the stable `storage.k8s.io/v1` API, is cluster-scoped (so PVCs in any namespace can reference it by name), and must use a valid DNS subdomain name ([Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/), [Enabling Dynamic Provisioning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/dynamic-provisioning/#enabling-dynamic-provisioning)).

```yaml
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: fast-ssd
  annotations:
    storageclass.kubernetes.io/is-default-class: "false"
provisioner: ebs.csi.aws.com             # Required; immutable
parameters:                              # Optional; immutable; values are strings
  type: gp3
  csi.storage.k8s.io/fstype: ext4
reclaimPolicy: Delete                    # Optional; default Delete; immutable
volumeBindingMode: WaitForFirstConsumer  # Optional; default Immediate; immutable
allowVolumeExpansion: true               # Optional; default unset (false); mutable
mountOptions:                            # Optional; copied to new PVs
  - discard
```

Every field has a fixed default and mutability rule in Kubernetes {{exam-version cka}} ([StorageClass defaults](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/storage/v1/defaults.go), [StorageClass validation](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/storage/validation/validation.go)):

| Field | Default if omitted | Mutable? | What it controls |
|---|---|---|---|
| `provisioner` | None (required) | No | Which storage plugin or CSI driver creates PVs for this class ([Provisioner](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#provisioner)). |
| `parameters` | Empty map | No | Provisioner-specific key/value strings, up to 512 keys and 256 KiB total ([Parameters](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#parameters)). |
| `reclaimPolicy` | `Delete` | No | `Delete` or `Retain`, copied onto each dynamically created PV ([Reclaim policy](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#reclaim-policy)). |
| `volumeBindingMode` | `Immediate` | No | `Immediate` or `WaitForFirstConsumer`; decides when binding and provisioning run ([Volume binding mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)). |
| `allowVolumeExpansion` | Unset (`false`) | Yes | Allows bound PVCs of this class to request more space when the driver supports resize ([Volume expansion](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#allow-volume-expansion)). |
| `mountOptions` | Empty list | Yes | Mount flags copied onto newly created PVs ([Mount options](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#mount-options)). |
| `allowedTopologies` | Unset | Yes | Restricts topology labels (such as zones) where volumes may be provisioned ([Allowed topologies](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#allowed-topologies)). |

Because `provisioner`, `parameters`, `reclaimPolicy`, and `volumeBindingMode` are immutable, Kubernetes rejects any in-place patch to those fields. When you need a different binding mode, reclaim policy, or parameter set, create a new StorageClass named for the workload guarantee it offers (such as `db-retain` or `local-dev`) rather than trying to edit the old one.

### Common Provisioner Strings

| Provisioner | Environment | Storage Type | Notes |
|---|---|---|---|
| `ebs.csi.aws.com` | AWS | Amazon EBS (CSI) | Standard AWS block driver ([AWS EBS CSI Parameters](https://github.com/kubernetes-sigs/aws-ebs-csi-driver/blob/master/docs/parameters.md)). |
| `pd.csi.storage.gke.io` | GCP / GKE | Persistent Disk (CSI) | Standard GCP block driver ([GKE Persistent Disk CSI](https://cloud.google.com/kubernetes-engine/docs/how-to/persistent-volumes/gce-pd-csi-driver)). |
| `disk.csi.azure.com` | Azure / AKS | Azure Managed Disk (CSI) | Standard Azure block driver ([Azure Disk CSI Parameters](https://github.com/kubernetes-sigs/azuredisk-csi-driver/blob/master/docs/driver-parameters.md)). |
| `rancher.io/local-path` | `kind` and local clusters | Node-local directory | Runs in namespace `local-path-storage` ([Rancher local-path-provisioner](https://github.com/rancher/local-path-provisioner)). |
| `k8s.io/minikube-hostpath` | `minikube` | Node `hostPath` (non-CSI) | Built-in dynamic hostPath provisioner ([minikube Persistent Volumes](https://minikube.sigs.k8s.io/docs/handbook/persistent_volumes/), [storageclass.yaml](https://github.com/kubernetes/minikube/blob/master/deploy/addons/storageclass/storageclass.yaml)). |
| `kubernetes.io/no-provisioner` | Static `local` PVs | Pre-created `local` volumes | Paired with `WaitForFirstConsumer` to delay binding without dynamic provisioning ([Storage Classes — Local](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#local)). |

Older guides still show in-tree provisioner names such as `kubernetes.io/aws-ebs` and `kubernetes.io/azure-disk`. Kubernetes removed those in-tree drivers in v1.27, so Kubernetes {{exam-version cka}} clusters use out-of-tree CSI drivers instead ([AWS EBS](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#aws-ebs), [Azure Disk](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#azure-disk)). <!-- exam-version-literal: historical 1.27 --> Never guess a provisioner string on an exam—run `kubectl get storageclass` and `kubectl get pods -A` first. A single-character mismatch leaves every PVC waiting forever.

**Pause and predict:** a PVC requests `storageClassName: fast-ssd` (using `volumeBindingMode: WaitForFirstConsumer`). No Pod references it yet, and no controller watches `ebs.csi.aws.com`. Which PVC event appears first, and when does `ExternalProvisioning` appear?

<details>
<summary>Reveal the prediction</summary>

The PVC stays `Pending` and first records `WaitForFirstConsumer` (`waiting for first consumer to be created before binding`), even with no provisioner running ([pv_controller.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go)). Only after a Pod uses the PVC and the scheduler picks a candidate node does the controller emit `ExternalProvisioning` waiting for `ebs.csi.aws.com`.

</details>

---

## Defaults, Opt-Outs, and Binding Modes

### Default StorageClass Rules

When the `DefaultStorageClass` admission plugin is enabled (the standard cluster default), marking a StorageClass with `storageclass.kubernetes.io/is-default-class: "true"` makes it the fallback for PVCs that omit `storageClassName` ([Defaulting Behavior](https://v1-37.docs.kubernetes.io/docs/concepts/storage/dynamic-provisioning/#defaulting-behavior), [Admission Controllers](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#which-plugins-are-enabled-by-default)). Kubernetes {{exam-version cka}} also still honors the legacy beta annotation `storageclass.beta.kubernetes.io/is-default-class: "true"` ([storageclass.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/util/storageclass.go)).

Three default behaviors catch administrators off guard:

1. **Multiple defaults**: If more than one StorageClass carries a `"true"` default annotation, Kubernetes picks the **most recently created** one (breaking identical timestamps alphabetically by name) ([Default StorageClass](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#default-storageclass), [storageclass.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/util/storageclass.go)).
2. **Hidden duplicates in `kubectl get storageclass`**: Kubernetes {{exam-version cka}} prints `(default)` only on the single effective default, even when an older class still has `is-default-class: "true"` ([printers.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go)). Always inspect both default annotations across every class.
3. **Retroactive default assignment**: Since Kubernetes v1.28, an omitted-class PVC created when no default exists stays classless until a default is marked, at which point the control plane assigns the new default retroactively ([Retroactive default StorageClass assignment](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#retroactive-default-storageclass-assignment)). <!-- exam-version-literal: historical 1.28 --> The controller still checks for a matching available classless static PV first, so coordinate claim creation during a defaultless window if classless static PVs exist ([pv_controller.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go)).

When switching the cluster default, clear **both** the stable and legacy beta annotations on the outgoing class so an old beta `"true"` cannot keep it active ([Change the default StorageClass](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/change-default-storage-class/#changing-the-default-storageclass)):

```bash
# Syntax preview only: replace placeholders before applying in a lab or maintenance window
kubectl patch storageclass 'OLD-DEFAULT-CLASS' --dry-run=client -o yaml \
  -p '{"metadata":{"annotations":{"storageclass.kubernetes.io/is-default-class":"false","storageclass.beta.kubernetes.io/is-default-class":"false"}}}'
kubectl patch storageclass 'NEW-DEFAULT-CLASS' --dry-run=client -o yaml \
  -p '{"metadata":{"annotations":{"storageclass.kubernetes.io/is-default-class":"true"}}}'

# Audit both default annotations across every StorageClass
kubectl get storageclass -o custom-columns='NAME:.metadata.name,DEFAULT:.metadata.annotations.storageclass\.kubernetes\.io/is-default-class,BETA_DEFAULT:.metadata.annotations.storageclass\.beta\.kubernetes\.io/is-default-class'
```

### Explicit Opt-Out and Static PV Binding

Omitting `storageClassName` and setting `storageClassName: ""` mean different things when the legacy `volume.beta.kubernetes.io/storage-class` annotation is absent ([Persistent Volumes — Class](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#class-1)):

| PVC `spec.storageClassName` | Kubernetes behavior (without the legacy beta annotation) |
|---|---|
| Omitted | Receives the default StorageClass (or waits for retroactive default assignment). |
| `""` (empty string) | Requests no StorageClass; binds only to classless static PVs; never updated retroactively. |
| `CLASS-NAME` | Requests PVs or dynamic provisioning for `CLASS-NAME`. |

If present, the legacy annotation `volume.beta.kubernetes.io/storage-class` wins over `spec.storageClassName` in all three rows (including suppressing default assignment), so write new manifests without it ([helpers.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/component-helpers/storage/volume/helpers.go#L37-L49), [setdefault/admission.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/storage/storageclass/setdefault/admission.go)).

To bind a PVC to a **static PV**, match the static PV's `storageClassName` (`""` only when the PV itself has no class). To target one specific PV, also set `spec.volumeName` on the PVC and `spec.claimRef` on the PV ([Reserving a PersistentVolume](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#reserving-a-persistentvolume)). Finally, a PVC with a non-empty `spec.selector` cannot be dynamically provisioned; it only matches pre-existing PVs whose labels satisfy the selector ([Persistent Volumes — Class](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#class-1)).

### Volume Binding Modes: `Immediate` vs `WaitForFirstConsumer`

`volumeBindingMode` decides **when** Kubernetes binds or provisions a PV ([Volume binding mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)):

- **`Immediate`** (default when omitted): Binds or provisions as soon as the PVC is created, before any Pod is scheduled.
- **`WaitForFirstConsumer`**: Leaves the PVC `Pending` until a Pod references it. `kube-scheduler` chooses a node that satisfies the Pod's constraints (selectors, affinity, taints, resources), triggers provisioning in that node's topology during `PreBind`, and binds the Pod once the volume is bound ([binder.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumebinding/binder.go)).

```text
+----------------------------------------------------------------------+
|                    Volume Binding Modes                              |
|                                                                      |
|   IMMEDIATE                         WAITFORFIRSTCONSUMER             |
|   ---------                         --------------------             |
|                                                                      |
|   1. PVC created                    1. PVC created (Pending)         |
|      |                                 |                             |
|      v                                 v                             |
|   2. PV provisioned immediately     2. Pod created; scheduler picks  |
|      (arbitrary zone)                  candidate node                |
|      |                                 |                             |
|      v                                 v                             |
|   3. Pod scheduled later            3. PV provisioned in that node's |
|      (if PV nodeAffinity conflicts     zone/topology (PreBind)       |
|       with Pod rules: Pod Pending)     |                             |
|                                        v                             |
|                                     4. Pod bound to candidate node   |
+----------------------------------------------------------------------+
```

Under `Immediate`, a zonal cloud driver writes the disk's zone (for example, `us-east-1a`) into `pv.spec.nodeAffinity` ([Persistent Volumes — Node Affinity](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#node-affinity)). If a Pod's `nodeSelector` requires `us-east-1b`, the PVC is `Bound` while the Pod stays `Pending` with `FailedScheduling` (`node(s) didn't match PersistentVolume's node affinity`).

Use `WaitForFirstConsumer` for zonal block storage (EBS, GCE PD, Azure Disk), `local` volumes, and `rancher.io/local-path`. Reserve `Immediate` for zone-less network storage such as NFS.

One trap with `WaitForFirstConsumer`: never set `spec.nodeName` on a Pod using an unbound delayed-binding PVC. `spec.nodeName` bypasses `kube-scheduler`, so the volume binding plugin never runs and the PVC stays `Pending`; use `nodeSelector` on `kubernetes.io/hostname` instead ([Volume binding mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)).

**Pause and predict:** a StorageClass uses `Immediate` for zonal cloud disks. A PVC binds to a PV in `us-east-1a`, and a Pod requires `us-east-1b`. What status do the PVC and Pod show, and how do you fix future claims versus this existing one?

<details>
<summary>Reveal the prediction</summary>

The PVC is `Bound`, while the Pod stays `Pending` with `FailedScheduling`. For future claims, create a new StorageClass with `WaitForFirstConsumer` (`volumeBindingMode` is immutable). For the existing claim, either allow the Pod to run in `us-east-1a` or create a new PVC in `us-east-1b` and migrate the data.

</details>

### Reclaim Policy and Protecting Existing Data

`reclaimPolicy` defaults to `Delete` and can be `Delete` or `Retain` ([Reclaim policy](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#reclaim-policy)). Each dynamically created PV copies that value at creation time; deleting or replacing the StorageClass never changes `persistentVolumeReclaimPolicy` on PVs that already exist.

- With **`Delete`**, deleting the PVC also deletes the PV and the underlying storage volume ([Reclaiming](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#reclaiming)).
- With **`Retain`**, deleting the PVC moves the PV to `Released` and preserves the backing disk for manual recovery.

To protect an existing dynamically provisioned PV before removing its claim, look up `.spec.volumeName` on the PVC and patch that PV directly:

```bash
# Syntax preview only: replace CLAIM-NAME with your PVC name
pv=$(kubectl get pvc 'CLAIM-NAME' -o jsonpath='{.spec.volumeName}') &&
  kubectl patch pv "$pv" --dry-run=client -o yaml \
    -p '{"spec":{"persistentVolumeReclaimPolicy":"Retain"}}'
```

---

## Volume Expansion and Parameters

CSI volume expansion has been stable since Kubernetes v1.24 ([Expanding Persistent Volumes Claims](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#expanding-persistent-volumes-claims)). <!-- exam-version-literal: historical 1.24 --> Growing a PVC requires three conditions:

1. The PVC is already `Bound` ([resize admission.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/storage/persistentvolume/resize/admission.go)).
2. Its live StorageClass currently has `allowVolumeExpansion: true`. Because `allowVolumeExpansion` is mutable, you can patch it on an existing StorageClass and immediately resize already-bound PVCs ([StorageClass validation](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/storage/validation/validation.go)).
3. The CSI driver and volume type support expansion (for filesystem volumes: XFS, Ext3, and Ext4) ([Resizing a volume containing a file system](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#resizing-a-volume-containing-a-file-system)).

Increase `.spec.resources.requests.storage` on the PVC—**never** edit `.spec.capacity` on the PV manually, or the control plane assumes the disk already grew and skips expansion:

```bash
# Syntax preview only: replace CLAIM-NAME with your bound PVC name
kubectl patch pvc 'CLAIM-NAME' --dry-run=client -o yaml \
  -p '{"spec":{"resources":{"requests":{"storage":"20Gi"}}}}'
```

Expansion runs in two phases: the CSI `external-resizer` expands the backend disk, and then kubelet plus the CSI node plugin expands the filesystem when a Pod uses the PVC read-write ([CSI external-resizer](https://kubernetes-csi.github.io/docs/external-resizer.html), [Resizing an in-use PVC](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#resizing-an-in-use-persistentvolumeclaim)). Read `kubectl describe pvc` carefully before declaring a resize finished:

- **`Resizing=True` alone**: Backend controller resize is still in progress.
- **`FileSystemResizePending=True`** (sometimes shown alongside `Resizing=True`): The backend disk already grew; the node is waiting to expand the filesystem when a Pod mounts or restarts with the claim ([resize_util.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/util/resize_util.go)).
- **Quota vs real growth**: `.status.allocatedResources.storage` tracks quota and recovery accounting and can update before the backend disk finishes growing ([core/v1/types.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/types.go)). Confirm backend growth via `.status.allocatedResourceStatuses` and the bound PV's `.spec.capacity.storage`, and confirm filesystem growth via PVC `.status.capacity.storage`, cleared resize conditions, and `df -h` inside the Pod.

Kubernetes never shrinks a PVC below `.status.capacity`. If an oversized expansion fails (for example, exceeding backend quota), Kubernetes {{exam-version cka}} lets you lower `.spec.resources.requests.storage` to a smaller target still **greater than `.status.capacity`** so the resizer retries ([Recovering from Failure when Expanding Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#recovering-from-failure-when-expanding-volumes)). If that does not help either, stop there and ask the administrator of the storage; do not delete the claim.

Two related details in Kubernetes {{exam-version cka}}:

- **`VolumeAttributesClass`**: `kubectl get pvc` includes a `VOLUMEATTRIBUTESCLASS` column (showing `<unset>` by default) for modifying mutable CSI volume properties such as IOPS or throughput without recreating the volume ([Volume Attributes Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-attributes-classes/), [printers.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go)).
- **CSI parameters and `mountOptions`**: Prefer `csi.storage.k8s.io/fstype` (intercepted by `external-provisioner`) over legacy unprefixed `fsType`, which is deprecated in AWS EBS CSI ([AWS EBS CSI controller.go](https://github.com/kubernetes-sigs/aws-ebs-csi-driver/blob/master/pkg/driver/controller.go)) and rejected with `InvalidArgument` in GCP PD CSI ([GCP PD CSI parameters.go](https://github.com/kubernetes-sigs/gcp-compute-persistent-disk-csi-driver/blob/master/pkg/parameters/parameters.go), [controller.go](https://github.com/kubernetes-sigs/gcp-compute-persistent-disk-csi-driver/blob/master/pkg/gce-pd-csi-driver/controller.go)). `mountOptions` are not validated on the StorageClass or PV; an invalid option fails provisioning or Pod startup ([Mount options](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#mount-options)).

---

## Cloud and Local Provisioners in Practice

### AWS EBS CSI (`ebs.csi.aws.com`)

EBS volumes live in one Availability Zone by default, so pair `ebs.csi.aws.com` with `WaitForFirstConsumer` (and optional `allowedTopologies` on `topology.kubernetes.io/zone`) ([AWS EBS CSI Parameters](https://github.com/kubernetes-sigs/aws-ebs-csi-driver/blob/master/docs/parameters.md#volume-availability-zone-and-topologies)). For `gp3`, omit `iopsPerGB` unless every claim meets the 3,000 IOPS minimum or `allowAutoIOPSPerGBIncrease: "true"` is set ([Restrictions](https://github.com/kubernetes-sigs/aws-ebs-csi-driver/blob/master/docs/parameters.md#restrictions)).

```yaml
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: ebs-db-retain
provisioner: ebs.csi.aws.com
parameters:
  type: gp3
  encrypted: "true"
  csi.storage.k8s.io/fstype: ext4
reclaimPolicy: Retain
volumeBindingMode: WaitForFirstConsumer
allowVolumeExpansion: true
```

### GCP Persistent Disk CSI (`pd.csi.storage.gke.io`)

`pd.csi.storage.gke.io` supports zonal disks and two-zone `regional-pd` replication, and requires `csi.storage.k8s.io/fstype` rather than unprefixed `fsType` ([GKE Persistent Disk CSI](https://cloud.google.com/kubernetes-engine/docs/how-to/persistent-volumes/gce-pd-csi-driver)).

```yaml
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: gcp-ssd-regional
provisioner: pd.csi.storage.gke.io
parameters:
  type: pd-ssd
  replication-type: regional-pd
  csi.storage.k8s.io/fstype: ext4
reclaimPolicy: Delete
volumeBindingMode: WaitForFirstConsumer
allowVolumeExpansion: true
```

### Azure Disk CSI (`disk.csi.azure.com`)

`disk.csi.azure.com` provisions Azure Managed Disks; leave `kind` omitted (it defaults to managed disks and the driver overrides legacy values) ([Azure Disk CSI Parameters](https://github.com/kubernetes-sigs/azuredisk-csi-driver/blob/master/docs/driver-parameters.md#dynamic-provisioning), [azure_disk_utils.go](https://github.com/kubernetes-sigs/azuredisk-csi-driver/blob/master/pkg/azureutils/azure_disk_utils.go)).

```yaml
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: azure-managed-premium
provisioner: disk.csi.azure.com
parameters:
  skuName: Premium_LRS
  cachingMode: ReadOnly
  csi.storage.k8s.io/fstype: ext4
reclaimPolicy: Delete
volumeBindingMode: WaitForFirstConsumer
allowVolumeExpansion: true
```

### Local Clusters (`kind`, `minikube`, and Static `local` PVs)

- **`kind` (`rancher.io/local-path`)**: Runs in namespace `local-path-storage` and creates node-local directories ([Rancher local-path-provisioner](https://github.com/rancher/local-path-provisioner#installation)). It **requires** `WaitForFirstConsumer`—omitting it defaults to `Immediate` and fails every PVC with `configuration error, no node was specified` ([provisioner.go](https://github.com/rancher/local-path-provisioner/blob/master/provisioner.go)). It ignores capacity limits, Kubernetes does not expand `hostPath` or `local` volumes, and data lives on one node (lost if that node fails) ([Volume Types — local](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#local)).
- **`minikube` (`k8s.io/minikube-hostpath`)**: Uses a built-in non-CSI `hostPath` provisioner with `Immediate` binding on its default `standard` class ([minikube Persistent Volumes](https://minikube.sigs.k8s.io/docs/handbook/persistent_volumes/)).
- **Static `local` PVs (`kubernetes.io/no-provisioner`)**: Pair `provisioner: kubernetes.io/no-provisioner` with `volumeBindingMode: WaitForFirstConsumer` so pre-created `local` PVs bind only after the scheduler picks their node ([Storage Classes — Local](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#local)).

---

## Troubleshooting a Pending PVC

`Pending` is a symptom, not a root cause. Walk the four layers in order and change one thing at a time:

```text
+-------+     +--------------+     +------------------+     +------------+
| 1.PVC | --> | 2.Storage    | --> | 3.Pod /          | --> | 4.CSI /    |
| event |     |   Class      |     |   Scheduler      |     |   Driver   |
+-------+     +--------------+     +------------------+     +------------+
```

1. **PVC events**: Check `storageClassName` and `kubectl describe pvc` for `WaitForFirstConsumer`, `ExternalProvisioning`, `ProvisioningFailed`, or `FailedBinding`.
2. **StorageClass**: Confirm the class exists, its `provisioner` matches a running controller, and no hidden duplicate default won admission.
3. **Consuming Pod**: For `WaitForFirstConsumer`, confirm a Pod references the PVC, check `kubectl describe pod` for `FailedScheduling` zone conflicts, and verify `spec.nodeName` was not set.
4. **Provisioner Pods across all namespaces**: Provisioners often run outside `kube-system` (such as `local-path-storage`). For multi-replica CSI controllers using leader election (such as AWS EBS CSI's `ebs-csi-controller`), pass `--all-pods=true` to `kubectl logs` so you do not inspect only a standby replica ([AWS EBS CSI controller.yaml](https://github.com/kubernetes-sigs/aws-ebs-csi-driver/blob/master/deploy/kubernetes/base/controller.yaml)).

```bash
# Read-only diagnosis template (replace placeholders in capitals)
kubectl get pvc 'CLAIM-NAME'
kubectl describe pvc 'CLAIM-NAME'
kubectl get storageclass 'STORAGECLASS-NAME' -o yaml
kubectl describe pod 'POD-NAME'
kubectl get pods -A
kubectl logs -n 'PROVISIONER-NS' deploy/'PROVISIONER-DEPLOY' -c 'CONTAINER-NAME' --all-pods=true
```

Prefer `kubectl describe pvc` and `kubectl describe pod` over `kubectl get events --sort-by=.lastTimestamp`: newer Kubernetes event producers write `eventTime` and `series.lastObservedTime` rather than legacy `lastTimestamp`, so sorting by `.lastTimestamp` can misorder events or fail ([event_recorder.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/client-go/tools/events/event_recorder.go), [sorter.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/get/sorter.go)).

### Common Pitfalls

| Pitfall | Why It Breaks | Fix |
|---|---|---|
| Trusting `(default)` alone in `kubectl get storageclass` | Prints `(default)` only on the newest default, hiding older defaults | Audit both `storageclass.kubernetes.io/is-default-class` and `storageclass.beta.kubernetes.io/is-default-class` across all classes. |
| Patching `volumeBindingMode` or `reclaimPolicy` on a StorageClass | Both fields are immutable | Create a new StorageClass for future PVCs; patch existing PVs directly to change `persistentVolumeReclaimPolicy`. |
| Setting `spec.nodeName` with a `WaitForFirstConsumer` PVC | Bypasses `kube-scheduler`, so volume binding never runs | Use `nodeSelector` (`kubernetes.io/hostname`) instead. |
| Assuming `Pending` proves `WaitForFirstConsumer` | Missing classes and failed provisioners also stay `Pending` | Confirm the `WaitForFirstConsumer` event in `kubectl describe pvc`. |
| Trying to shrink a PVC below `.status.capacity` | Kubernetes never shrinks allocated capacity | Migrate data to a smaller PVC; lower `.spec.resources.requests.storage` only to retry a failed expansion above `.status.capacity`. |

---

## Quiz

<details>
<summary>Q1: A cluster has a default StorageClass named <code>gp3-standard</code>. A developer omits <code>storageClassName</code> on a PVC expecting it to bind to a classless static PV, but Kubernetes dynamically provisions a new PV instead. Why, and how should the PVC be written?</summary>

When `storageClassName` is omitted, `DefaultStorageClass` assigns `gp3-standard` and triggers dynamic provisioning ([Persistent Volumes — Class](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#class-1)). To bind only to a classless static PV, set `storageClassName: ""` on the PVC with no legacy `volume.beta.kubernetes.io/storage-class` annotation.

</details>

<details>
<summary>Q2: A StorageClass uses <code>volumeBindingMode: Immediate</code> for zonal EBS volumes. A PVC binds to a PV in <code>us-east-1a</code>, and a Pod with <code>nodeSelector</code> requiring <code>us-east-1b</code> stays Pending. What is the exact failure mechanism, and how do you prevent it for future claims?</summary>

`Immediate` provisioned the PV before scheduling and wrote `us-east-1a` into `pv.spec.nodeAffinity`. Because `kube-scheduler` enforces PV node affinity, no node satisfies both `us-east-1a` and `us-east-1b`, leaving the Pod `Pending` with `FailedScheduling` ([binder.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumebinding/binder.go)). Prevent this for future claims with `volumeBindingMode: WaitForFirstConsumer`.

</details>

<details>
<summary>Q3: A database PVC is resized from <code>50Gi</code> to <code>100Gi</code>, and <code>kubectl describe pvc</code> shows <code>Resizing=True</code> and <code>FileSystemResizePending=True</code>. What stage is the resize in, and should you delete the PVC?</summary>

Do not delete the PVC. `FileSystemResizePending=True` means the backend disk resize already finished and the node is waiting to expand the filesystem when a Pod mounts or restarts with the claim ([resize_util.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/util/resize_util.go)). If an expansion fails because the request exceeded quota, try lowering `.spec.resources.requests.storage` to a smaller target still above `.status.capacity`. If that does not help either, stop there and ask the administrator of the storage; do not delete the claim.

</details>

<details>
<summary>Q4: A PVC without <code>storageClassName</code> used the wrong StorageClass even though <code>kubectl get storageclass</code> only prints <code>(default)</code> on one row. How could two defaults exist, and how do you fix it?</summary>

Kubernetes {{exam-version cka}} displays `(default)` only on the single newest default, hiding any older class still marked `"true"` ([printers.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go)). Check both `storageclass.kubernetes.io/is-default-class` and `storageclass.beta.kubernetes.io/is-default-class` across every class, patch the unwanted class(es) to `"false"` on both annotations, and keep exactly one `"true"`.

</details>

<details>
<summary>Q5: A production StorageClass had <code>reclaimPolicy: Delete</code> and <code>allowVolumeExpansion</code> omitted. Can you patch <code>reclaimPolicy</code> to protect existing PVs, and can you enable expansion on already-bound PVCs without recreating them?</summary>

You cannot patch `reclaimPolicy` on the StorageClass (it is immutable, and a new class affects only future PVs); patch `spec.persistentVolumeReclaimPolicy: Retain` directly on each existing PV. By contrast, `allowVolumeExpansion` **is** mutable, and resize admission checks the live StorageClass, so patching `allowVolumeExpansion: true` on the existing StorageClass lets you expand already-bound PVCs if the driver supports it ([StorageClass validation](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/storage/validation/validation.go), [resize admission.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/storage/persistentvolume/resize/admission.go)).

</details>

<details>
<summary>Q6: A PVC references a <code>WaitForFirstConsumer</code> StorageClass and stays <code>Pending</code> after a developer creates a Pod with <code>spec.nodeName: worker-1</code>. Why?</summary>

Setting `spec.nodeName` bypasses `kube-scheduler`, so the volume binding plugin never triggers binding or provisioning ([Volume binding mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)). Replace `spec.nodeName` with `nodeSelector: { kubernetes.io/hostname: worker-1 }`.

</details>

---

## Hands-On Exercise: Dynamic Provisioning

Practice dynamic provisioning, delayed binding, default/opt-out rules, PV retention, and failure diagnosis in a disposable single-node Kubernetes {{exam-version cka}} `kind` cluster using its built-in `rancher.io/local-path` provisioner. Cloud CSI StorageClasses (AWS, GCP, Azure) cannot run locally in `kind`.

### Setup

```bash
kind get clusters            # kubedojo-cka43 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-cka43.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-cka43 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

In another terminal, run the export line first.

### Task 1: Inspect the Cluster Provisioner and Create `fast-local`

**Goal:** Inspect the cluster's existing StorageClasses and provisioner Pod, then create a StorageClass named `fast-local` using `rancher.io/local-path`, `reclaimPolicy: Delete`, `volumeBindingMode: WaitForFirstConsumer`, and `allowVolumeExpansion: true`. (The API server accepts `allowVolumeExpansion: true` without checking whether `rancher.io/local-path` supports resizing.)

**Hint:** Run `kubectl get storageclass` and `kubectl -n local-path-storage get pods` before creating `fast-local`.

<details>
<summary>Show solution</summary>

```bash
kubectl get storageclass
kubectl -n local-path-storage get pods
kubectl create -f - <<'EOF'
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata: { name: fast-local }
provisioner: rancher.io/local-path
reclaimPolicy: Delete
volumeBindingMode: WaitForFirstConsumer
allowVolumeExpansion: true
EOF
```

</details>

**Check:**

```bash
kubectl get storageclass fast-local
```

Shows `fast-local` with `rancher.io/local-path`, `Delete`, `WaitForFirstConsumer`, and `true`:

```text
NAME         PROVISIONER             RECLAIMPOLICY   VOLUMEBINDINGMODE      ALLOWVOLUMEEXPANSION   AGE
fast-local   rancher.io/local-path   Delete          WaitForFirstConsumer   true                   0s
```

A wrong result is missing `fast-local` or differs in `PROVISIONER`, `RECLAIMPOLICY`, `VOLUMEBINDINGMODE`, or `ALLOWVOLUMEEXPANSION`.

### Task 2: Confirm `WaitForFirstConsumer` Delays Provisioning

**Goal:** Create a `1Gi` `ReadWriteOnce` PVC named `dynamic-pvc` requesting `storageClassName: fast-local` (without any legacy `volume.beta.kubernetes.io/storage-class` annotation), and confirm it stays `Pending` with no bound volume and a `WaitForFirstConsumer` event.

**Hint:** `Pending` alone is not enough—check `kubectl describe pvc dynamic-pvc` for the `WaitForFirstConsumer` event, and inspect `BETA_CLASS` because the legacy annotation overrides `spec.storageClassName`.

<details>
<summary>Show solution</summary>

```bash
kubectl create -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata: { name: dynamic-pvc }
spec:
  accessModes: [ReadWriteOnce]
  resources: { requests: { storage: 1Gi } }
  storageClassName: fast-local
EOF
```

</details>

**Check:**

```bash
kubectl get pvc dynamic-pvc -o custom-columns='NAME:.metadata.name,STATUS:.status.phase,CLASS:.spec.storageClassName,BETA_CLASS:.metadata.annotations.volume\.beta\.kubernetes\.io/storage-class,REQUEST:.spec.resources.requests.storage,MODES:.spec.accessModes[*],VOLUME:.spec.volumeName'
kubectl describe pvc dynamic-pvc
```

Shows `dynamic-pvc` in `Pending` with `CLASS` `fast-local`, `BETA_CLASS` `<none>`, `REQUEST` equal to `1Gi` (equivalent values like `1024Mi` are valid), `ReadWriteOnce`, `VOLUME` `<none>`, and a `WaitForFirstConsumer` event (repeat `describe` after a few seconds if the event has not arrived yet):

```text
NAME          STATUS    CLASS        BETA_CLASS   REQUEST   MODES           VOLUME
dynamic-pvc   Pending   fast-local   <none>       1Gi       ReadWriteOnce   <none>
...
  Normal  WaitForFirstConsumer  1s  persistentvolume-controller  waiting for first consumer to be created before binding
```

A wrong result shows `Bound` or a non-empty `VOLUME`, a `CLASS` other than `fast-local` or a `BETA_CLASS` other than `<none>`, a requested size unequal to `1Gi`, an access mode other than `ReadWriteOnce`, or no `WaitForFirstConsumer` event.

### Task 3: Attach a Pod and Verify End-to-End Provisioning

**Goal:** Create a Pod named `dynamic-pod` (container `app`, image `busybox:1.36.1`) that mounts `dynamic-pvc` at `/data`, writes `Dynamically provisioned!` to `/data/message`, and sleeps. Confirm `dynamic-pvc` binds to a `fast-local` PV with reclaim policy `Delete` and container `app` reads back `/data/message`.

**Hint:** Wait for `pod/dynamic-pod` to become `Ready`, then inspect the PVC, PV, container `app`'s `/data` mount, and `/data/message`.

<details>
<summary>Show solution</summary>

```bash
kubectl create -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: { name: dynamic-pod }
spec:
  containers:
  - name: app
    image: busybox:1.36.1
    command: ['sh', '-c', 'echo "Dynamically provisioned!" > /data/message && sleep 3600']
    volumeMounts: [{ name: storage, mountPath: /data }]
  volumes:
  - name: storage
    persistentVolumeClaim: { claimName: dynamic-pvc }
EOF
kubectl wait --for=condition=Ready pod/dynamic-pod --timeout=2m
```

</details>

**Check:**

```bash
kubectl get pvc,pv
kubectl get pod dynamic-pod -o custom-columns='POD:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,PVC_VOL:.spec.volumes[?(@.persistentVolumeClaim.claimName=="dynamic-pvc")].name,APP_DATA_MOUNT:.spec.containers[?(@.name=="app")].volumeMounts[?(@.mountPath=="/data")].name'
kubectl exec dynamic-pod -c app -- cat /data/message
```

Shows `dynamic-pvc` `Bound` to a `fast-local` PV with `RECLAIM POLICY` `Delete`, `dynamic-pod` `Ready` (`True`) with `APP_DATA_MOUNT` matching one of the volume names in `PVC_VOL`, and `Dynamically provisioned!` read back from container `app`:

```text
NAME                                STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS   VOLUMEATTRIBUTESCLASS   AGE
persistentvolumeclaim/dynamic-pvc   Bound    pvc-5607da8d-eca1-4ca2-ad1f-fe99f699929d   1Gi        RWO            fast-local     <unset>                 7s

NAME                                                        CAPACITY   ACCESS MODES   RECLAIM POLICY   STATUS   CLAIM                 STORAGECLASS   VOLUMEATTRIBUTESCLASS   REASON   AGE
persistentvolume/pvc-5607da8d-eca1-4ca2-ad1f-fe99f699929d   1Gi        RWO            Delete           Bound    default/dynamic-pvc   fast-local     <unset>                          3s
POD           READY   PVC_VOL   APP_DATA_MOUNT
dynamic-pod   True    storage   storage
Dynamically provisioned!
```

A wrong result shows `Pending` instead of `Bound`, a PV without `fast-local` and `Delete`, `READY` other than `True`, `APP_DATA_MOUNT` empty (`<none>`) or not one of the names in `PVC_VOL`, or missing or wrong `/data/message` output.

### Task 4: Test Default StorageClasses and Explicit Opt-Out

**Goal:** Mark `fast-local` as default while `standard` is still default, create `default-pvc` (omitting `storageClassName`) and `static-optout-pvc` (setting `storageClassName: ""` with no legacy beta class annotation), observe which class each receives, then clear both default annotations on `fast-local` back to `"false"` so only `standard` remains default.

**Hint:** Patch `storageclass.kubernetes.io/is-default-class` on `fast-local` to `"true"`, check both PVCs and both default annotations across all classes, then patch both stable and beta default annotations on `fast-local` to `"false"`.

<details>
<summary>Show solution (Step 1: duplicate defaults and claims)</summary>

```bash
kubectl patch storageclass fast-local -p '{"metadata":{"annotations":{"storageclass.kubernetes.io/is-default-class":"true"}}}'
kubectl create -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata: { name: default-pvc }
spec:
  accessModes: [ReadWriteOnce]
  resources: { requests: { storage: 500Mi } }
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata: { name: static-optout-pvc }
spec:
  accessModes: [ReadWriteOnce]
  resources: { requests: { storage: 500Mi } }
  storageClassName: ""
EOF
```

</details>

**Check (during duplicate defaults):**

```bash
kubectl get storageclass -o custom-columns='NAME:.metadata.name,DEFAULT:.metadata.annotations.storageclass\.kubernetes\.io/is-default-class,BETA_DEFAULT:.metadata.annotations.storageclass\.beta\.kubernetes\.io/is-default-class'
kubectl get pvc default-pvc static-optout-pvc -o custom-columns='NAME:.metadata.name,STATUS:.status.phase,STORAGECLASS:.spec.storageClassName,BETA_CLASS:.metadata.annotations.volume\.beta\.kubernetes\.io/storage-class'
```

Shows both `fast-local` and `standard` marked `true`, `default-pvc` assigned `fast-local` (the newer default), and `static-optout-pvc` classless with `BETA_CLASS` `<none>`:

```text
NAME         DEFAULT   BETA_DEFAULT
fast-local   true      <none>
standard     true      <none>
NAME                STATUS    STORAGECLASS   BETA_CLASS
default-pvc         Pending   fast-local     <none>
static-optout-pvc   Pending                  <none>
```

A wrong result shows only one class with `true`, `default-pvc` without `fast-local`, or `static-optout-pvc` with a non-empty `STORAGECLASS` or a `BETA_CLASS` other than `<none>`.

<details>
<summary>Show solution (Step 2: restore single default)</summary>

```bash
kubectl patch storageclass fast-local -p '{"metadata":{"annotations":{"storageclass.kubernetes.io/is-default-class":"false","storageclass.beta.kubernetes.io/is-default-class":"false"}}}'
```

</details>

**Check (after restore):**

```bash
kubectl get storageclass
kubectl get storageclass -o custom-columns='NAME:.metadata.name,DEFAULT:.metadata.annotations.storageclass\.kubernetes\.io/is-default-class,BETA_DEFAULT:.metadata.annotations.storageclass\.beta\.kubernetes\.io/is-default-class'
```

Shows `(default)` back on `standard` alone, and `fast-local` set to `false` on both annotations:

```text
NAME                 PROVISIONER             RECLAIMPOLICY   VOLUMEBINDINGMODE      ALLOWVOLUMEEXPANSION   AGE
fast-local           rancher.io/local-path   Delete          WaitForFirstConsumer   true                   18s
standard (default)   rancher.io/local-path   Delete          WaitForFirstConsumer   false                  37s
NAME         DEFAULT   BETA_DEFAULT
fast-local   false     false
standard     true      <none>
```

A wrong result still shows `fast-local` as `(default)` or leaves `true` in either `DEFAULT` or `BETA_DEFAULT` on `fast-local`.

### Task 5: Confirm Immutability, Toggle Expansion, and Retain a Live PV

**Goal:** Confirm `volumeBindingMode` cannot be patched on `fast-local`, patch `allowVolumeExpansion` in place to `false`, then protect the PV bound to `dynamic-pvc` with `Retain` before deleting `dynamic-pod` and `dynamic-pvc`, and verify the PV survives in phase `Released`.

> **Warning:** Deleting a PVC whose bound PV has `reclaimPolicy: Delete` destroys the backing volume and its data. On a real cluster, always verify the PV shows `Retain` (and your backups exist) before deleting a claim.

**Hint:** Read `.spec.volumeName` from `dynamic-pvc` and patch the PV before deleting anything; delete `dynamic-pod` before `dynamic-pvc` so the `kubernetes.io/pvc-protection` finalizer does not hold the PVC in `Terminating`.

<details>
<summary>Show solution</summary>

First, confirm the API server rejects patching the immutable `volumeBindingMode` field (this command is expected to fail with `field is immutable`):

```bash
kubectl patch storageclass fast-local -p '{"volumeBindingMode":"Immediate"}'
```

Next, toggle `allowVolumeExpansion` in place, patch the bound PV to `Retain` and confirm it, then delete the Pod and PVC:

```bash
kubectl patch storageclass fast-local -p '{"allowVolumeExpansion":false}'
pv=$(kubectl get pvc dynamic-pvc -o jsonpath='{.spec.volumeName}')
kubectl patch pv "$pv" -p '{"spec":{"persistentVolumeReclaimPolicy":"Retain"}}'
kubectl get pv "$pv" -o jsonpath='{.spec.persistentVolumeReclaimPolicy}{"\n"}'
kubectl delete pod dynamic-pod
kubectl delete pvc dynamic-pvc
```

</details>

**Check:**

```bash
kubectl get storageclass fast-local
kubectl get pod/dynamic-pod pvc/dynamic-pvc --ignore-not-found
kubectl get pv
```

Shows `fast-local` with `WaitForFirstConsumer` and `false`, empty output from the second command (both objects deleted), and the PV for `default/dynamic-pvc` still present with `Retain` and `Released`:

```text
NAME         PROVISIONER             RECLAIMPOLICY   VOLUMEBINDINGMODE      ALLOWVOLUMEEXPANSION   AGE
fast-local   rancher.io/local-path   Delete          WaitForFirstConsumer   false                  50s
NAME                                       CAPACITY   ACCESS MODES   RECLAIM POLICY   STATUS     CLAIM                 STORAGECLASS   VOLUMEATTRIBUTESCLASS   REASON   AGE
pvc-5607da8d-eca1-4ca2-ad1f-fe99f699929d   1Gi        RWO            Retain           Released   default/dynamic-pvc   fast-local     <unset>                          46s
```

A wrong result shows `ALLOWVOLUMEEXPANSION` still `true`, prints `dynamic-pod` or `dynamic-pvc` from the second command, or shows the PV missing or without `Retain` and `Released`.

### Challenge: Diagnose Two Broken Claims (`Immediate` Local Storage and `spec.selector`)

**Goal:** Create StorageClass `bad-immediate-local` using `rancher.io/local-path` without setting `volumeBindingMode` (so it defaults to `Immediate`), then create two `1Gi` `ReadWriteOnce` PVCs using it: `broken-pvc` (no selector) and `selector-pvc` (with `selector.matchLabels: { tier: gold }`). Diagnose both failures from PVC events and provisioner logs.

**Hint:** `rancher.io/local-path` fails under `Immediate` because no node has been scheduled, while `spec.selector` disables dynamic provisioning completely.

<details>
<summary>Show solution</summary>

```bash
kubectl create -f - <<'EOF'
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata: { name: bad-immediate-local }
provisioner: rancher.io/local-path
reclaimPolicy: Delete
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata: { name: broken-pvc }
spec:
  accessModes: [ReadWriteOnce]
  resources: { requests: { storage: 1Gi } }
  storageClassName: bad-immediate-local
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata: { name: selector-pvc }
spec:
  accessModes: [ReadWriteOnce]
  resources: { requests: { storage: 1Gi } }
  storageClassName: bad-immediate-local
  selector: { matchLabels: { tier: gold } }
EOF
```

</details>

**Check:**

```bash
kubectl get pvc broken-pvc selector-pvc -o custom-columns='NAME:.metadata.name,STATUS:.status.phase,CLASS:.spec.storageClassName,SELECTOR:.spec.selector.matchLabels'
kubectl describe pvc broken-pvc selector-pvc
kubectl -n local-path-storage logs deploy/local-path-provisioner --tail=15
```

Shows `broken-pvc` and `selector-pvc` both `Pending` on `bad-immediate-local` (`selector-pvc` showing `map[tier:gold]`), with `ProvisioningFailed` events for `configuration error, no node was specified` and `claim.Spec.Selector is not supported` (also logged by `local-path-provisioner`):

```text
NAME           STATUS    CLASS                 SELECTOR
broken-pvc     Pending   bad-immediate-local   <none>
selector-pvc   Pending   bad-immediate-local   map[tier:gold]
...
  Warning  ProvisioningFailed    0s    rancher.io/local-path_...  failed to provision volume with StorageClass "bad-immediate-local": configuration error, no node was specified
  Warning  ProvisioningFailed    0s    rancher.io/local-path_...  failed to provision volume with StorageClass "bad-immediate-local": claim.Spec.Selector is not supported
```

A wrong result shows either PVC `Bound`, `selector-pvc` without `map[tier:gold]`, `bad-immediate-local` with `WaitForFirstConsumer` instead of `Immediate`, or either expected `ProvisioningFailed` message missing.

### Cleanup

```bash
kind delete cluster --name kubedojo-cka43
rm -f "$HOME/kubedojo-cka43.yaml"
```

---

## Sources

- [Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/)
- [Dynamic Volume Provisioning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/dynamic-provisioning/)
- [Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/)
- [Volume Types (`local` and `hostPath`)](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#local)
- [Change the default StorageClass](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/change-default-storage-class/)
- [Volume Attributes Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-attributes-classes/)
- [Admission Controllers](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#which-plugins-are-enabled-by-default)
- [Kubernetes source (`v1.37.0`) — StorageClass defaults, validation, PVC class helpers, resize admission, volume binding, printers, core PVC status types, events, and kubectl sorter](https://github.com/kubernetes/kubernetes/tree/v1.37.0)
- [Kubernetes CSI — external-provisioner](https://kubernetes-csi.github.io/docs/external-provisioner.html) and [external-resizer](https://kubernetes-csi.github.io/docs/external-resizer.html)
- [AWS EBS CSI Driver — Parameters](https://github.com/kubernetes-sigs/aws-ebs-csi-driver/blob/master/docs/parameters.md), [controller.go](https://github.com/kubernetes-sigs/aws-ebs-csi-driver/blob/master/pkg/driver/controller.go), and [controller.yaml](https://github.com/kubernetes-sigs/aws-ebs-csi-driver/blob/master/deploy/kubernetes/base/controller.yaml)
- [GKE Persistent Disk CSI](https://cloud.google.com/kubernetes-engine/docs/how-to/persistent-volumes/gce-pd-csi-driver), [parameters.go](https://github.com/kubernetes-sigs/gcp-compute-persistent-disk-csi-driver/blob/master/pkg/parameters/parameters.go), and [controller.go](https://github.com/kubernetes-sigs/gcp-compute-persistent-disk-csi-driver/blob/master/pkg/gce-pd-csi-driver/controller.go)
- [Azure Disk CSI Driver — Parameters](https://github.com/kubernetes-sigs/azuredisk-csi-driver/blob/master/docs/driver-parameters.md) and [azure_disk_utils.go](https://github.com/kubernetes-sigs/azuredisk-csi-driver/blob/master/pkg/azureutils/azure_disk_utils.go)
- [Rancher local-path-provisioner](https://github.com/rancher/local-path-provisioner) and [provisioner.go](https://github.com/rancher/local-path-provisioner/blob/master/provisioner.go)
- [minikube Persistent Volumes](https://minikube.sigs.k8s.io/docs/handbook/persistent_volumes/) and [storageclass.yaml](https://github.com/kubernetes/minikube/blob/master/deploy/addons/storageclass/storageclass.yaml)

## Next Module

Continue to [Module 4.4: Volume Snapshots & Cloning](../module-4.4-snapshots/) to learn about backup and data protection features for Kubernetes storage.
