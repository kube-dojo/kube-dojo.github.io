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

## Why Dynamic Provisioning Exists

In Module 4.2, you used **static provisioning**: an administrator creates a backing disk or directory outside Kubernetes and then creates a `PersistentVolume` (`PV`) object before a `PersistentVolumeClaim` (`PVC`) can bind to it ([Persistent Volumes — Provisioning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#provisioning)). Static provisioning gives an administrator full control over each volume, but every new database or stateful application waits for manual intervention.

**Dynamic volume provisioning** creates storage on demand when a user creates a PVC ([Dynamic Volume Provisioning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/dynamic-provisioning/)). Instead of pre-creating individual PVs, an administrator creates one or more **`StorageClass`** objects—cluster-scoped templates (not tied to any namespace, so PVCs in any namespace can reference them) that describe classes (profiles) of storage such as general-purpose disks or high-IOPS (input/output operations per second) SSDs ([Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/)). When a PVC names a StorageClass, a **provisioner** (a controller that talks to the storage backend) creates the real volume and its matching PV automatically.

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

Kubernetes itself does not contain code to create every cloud disk or local folder. Each StorageClass specifies a `provisioner` string, and a matching external program—in modern clusters, almost always a **Container Storage Interface (`CSI`)** driver with its `external-provisioner` sidecar (a helper container running alongside the driver)—watches for PVCs that request that class and calls the storage backend to create the volume ([Storage Classes — Provisioner](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#provisioner), [CSI external-provisioner](https://kubernetes-csi.github.io/docs/external-provisioner.html)).

---

## Inside a StorageClass Object

A StorageClass uses the stable `storage.k8s.io/v1` API and is cluster-scoped, so PVCs in any namespace can reference it by name ([Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/)). The name must be a valid DNS subdomain name ([Dynamic Volume Provisioning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/dynamic-provisioning/#enabling-dynamic-provisioning)).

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

Every field has a specific default and mutability rule in Kubernetes {{exam-version cka}} ([StorageClass defaults](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/storage/v1/defaults.go), [StorageClass validation](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/storage/validation/validation.go)):

| Field | Default if omitted | Mutable after creation? | What it controls |
|-------|--------------------|-------------------------|------------------|
| `provisioner` | None (required) | No | Which storage plugin or CSI driver creates PVs for this class ([Storage Classes — Provisioner](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#provisioner)). |
| `parameters` | Empty map | No | Provisioner-specific key/value strings (at most 512 keys, at most 256 KiB total) ([Storage Classes — Parameters](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#parameters)). |
| `reclaimPolicy` | `Delete` | No | `Delete` or `Retain`; copied onto each dynamically created PV ([Storage Classes — Reclaim policy](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#reclaim-policy)). |
| `volumeBindingMode` | `Immediate` | No | `Immediate` or `WaitForFirstConsumer`; decides when binding and provisioning happen ([Storage Classes — Volume binding mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)). |
| `allowVolumeExpansion` | Unset (treated as `false`) | Yes | Allows bound PVCs of this class to request a larger size when the driver supports expansion ([Storage Classes — Volume expansion](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#allow-volume-expansion)). |
| `mountOptions` | Empty list | Yes | Mount flags copied onto dynamically created PVs ([Storage Classes — Mount options](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#mount-options)). |
| `allowedTopologies` | Unset | Yes | Restricts the topology labels (such as zones) where volumes may be provisioned ([Storage Classes — Allowed topologies](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#allowed-topologies)). |

Because `provisioner`, `parameters`, `reclaimPolicy`, and `volumeBindingMode` are immutable, Kubernetes rejects any in-place patch to those fields ([StorageClass validation](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/storage/validation/validation.go)). Lesson advice. When you need a different binding mode, reclaim policy, or parameter set, create a new StorageClass with a clear name instead of trying to edit an existing one in place.

### Common Provisioner Strings

| Provisioner | Environment | Storage Type | Notes |
|-------------|-------------|--------------|-------|
| `ebs.csi.aws.com` | AWS | Amazon EBS (CSI) | Recommended AWS block driver ([AWS EBS CSI driver](https://github.com/kubernetes-sigs/aws-ebs-csi-driver/blob/master/docs/parameters.md)). |
| `pd.csi.storage.gke.io` | GCP / GKE | Persistent Disk (CSI) | Recommended GCP block driver ([GKE Persistent Disk CSI](https://cloud.google.com/kubernetes-engine/docs/how-to/persistent-volumes/gce-pd-csi-driver)). |
| `disk.csi.azure.com` | Azure / AKS | Azure Managed Disk (CSI) | Recommended Azure block driver ([Azure Disk CSI driver](https://github.com/kubernetes-sigs/azuredisk-csi-driver/blob/master/docs/driver-parameters.md)). |
| `rancher.io/local-path` | `kind` and local clusters | Node-local directory (`hostPath` or `local` PV) | Installed in `local-path-storage` by default ([Rancher local-path-provisioner](https://github.com/rancher/local-path-provisioner)). |
| `k8s.io/minikube-hostpath` | `minikube` | Node `hostPath` (non-CSI controller) | Built-in dynamic hostPath provisioner ([minikube Persistent Volumes](https://minikube.sigs.k8s.io/docs/handbook/persistent_volumes/), [minikube storageclass.yaml](https://github.com/kubernetes/minikube/blob/master/deploy/addons/storageclass/storageclass.yaml)). |
| `kubernetes.io/no-provisioner` | Any cluster with static `local` PVs | Static volumes only (such as `local` PVs) | Used with `WaitForFirstConsumer` to delay binding for pre-created `local` PVs ([Storage Classes — Local](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#local)). |

Old tutorials still show **in-tree** provisioner names (drivers that used to be compiled directly into the Kubernetes binaries) such as `kubernetes.io/aws-ebs` and `kubernetes.io/azure-disk`. Kubernetes removed those in-tree drivers in v1.27, so Kubernetes {{exam-version cka}} clusters install **out-of-tree** CSI drivers instead ([Storage Classes — AWS EBS](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#aws-ebs), [Storage Classes — Azure Disk](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#azure-disk)). <!-- exam-version-literal: historical 1.27 -->

Lesson advice. Never guess a provisioner string from memory during the CKA exam; always inspect `kubectl get storageclass` and running provisioner Pods across all namespaces first.

**Pause and predict:** a PVC requests `storageClassName: fast-ssd` (from the manifest above, which uses `volumeBindingMode: WaitForFirstConsumer`). No Pod references the PVC yet, and no controller in the cluster watches `ebs.csi.aws.com`. What PVC status and event reason appear first, and when does an `ExternalProvisioning` event appear?

<details>
<summary>Reveal the prediction</summary>

The PVC stays `Pending` and first records a `WaitForFirstConsumer` event (`waiting for first consumer to be created before binding`), even though no provisioner is running ([pv_controller.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go)). Only after a Pod uses the PVC and the scheduler selects a candidate node does the volume controller emit `ExternalProvisioning` waiting for `ebs.csi.aws.com` to create the volume.

</details>

---

## Designing Classes for Real Provisioners

Lesson advice. Name each StorageClass for the workload guarantee it offers—such as `standard`, `db-retain`, or `local-dev`—so application authors choose intent instead of memorizing vendor disk codes.

### AWS EBS CSI (`ebs.csi.aws.com`)

Amazon EBS volumes belong to a single Availability Zone by default, so the EBS CSI driver recommends `WaitForFirstConsumer` ([AWS EBS CSI Parameters](https://github.com/kubernetes-sigs/aws-ebs-csi-driver/blob/master/docs/parameters.md#volume-availability-zone-and-topologies)). For `gp3` volumes, omit `iopsPerGB` unless your PVCs are large enough to meet the 3,000 IOPS minimum for `gp3` (or set `allowAutoIOPSPerGBIncrease: "true"`), because requesting `iopsPerGB * size < 3000` fails volume creation by default ([AWS EBS CSI Parameters — Restrictions](https://github.com/kubernetes-sigs/aws-ebs-csi-driver/blob/master/docs/parameters.md#restrictions)).

```yaml
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: ebs-db-retain
provisioner: ebs.csi.aws.com
parameters:
  type: gp3
  throughput: "125"
  encrypted: "true"
  kmsKeyId: "arn:aws:kms:REGION:ACCOUNT-ID:key/KEY-ID"
  csi.storage.k8s.io/fstype: ext4
reclaimPolicy: Retain
volumeBindingMode: WaitForFirstConsumer
allowVolumeExpansion: true
```

To restrict which Availability Zones a class may provision in, add `allowedTopologies` with `topology.kubernetes.io/zone` ([Storage Classes — Allowed topologies](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#allowed-topologies), [AWS EBS CSI Parameters](https://github.com/kubernetes-sigs/aws-ebs-csi-driver/blob/master/docs/parameters.md#volume-availability-zone-and-topologies)).

### GCP Persistent Disk CSI (`pd.csi.storage.gke.io`)

On GKE and GCP clusters, `pd.csi.storage.gke.io` provisions Persistent Disks ([GKE Persistent Disk CSI](https://cloud.google.com/kubernetes-engine/docs/how-to/persistent-volumes/gce-pd-csi-driver)). For this driver, use the CSI-prefixed key `csi.storage.k8s.io/fstype` for the filesystem type; passing unprefixed `fsType` fails parameter extraction with `parameters contains invalid option "fsType"` ([GCP PD CSI parameters.go](https://github.com/kubernetes-sigs/gcp-compute-persistent-disk-csi-driver/blob/master/pkg/parameters/parameters.go)), which `CreateVolume` returns as `InvalidArgument` (`failed to extract parameters: parameters contains invalid option "fsType"`) ([GCP PD CSI controller.go](https://github.com/kubernetes-sigs/gcp-compute-persistent-disk-csi-driver/blob/master/pkg/gce-pd-csi-driver/controller.go)).

```yaml
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: gcp-ssd-regional
provisioner: pd.csi.storage.gke.io
parameters:
  type: pd-ssd
  replication-type: regional-pd  # Replicates across two zones in the region for high availability
  csi.storage.k8s.io/fstype: ext4
reclaimPolicy: Delete
volumeBindingMode: WaitForFirstConsumer
allowVolumeExpansion: true
```

### Azure Disk CSI (`disk.csi.azure.com`)

On AKS and Azure clusters, `disk.csi.azure.com` provisions Azure Managed Disks ([Azure Disk CSI Driver Parameters](https://github.com/kubernetes-sigs/azuredisk-csi-driver/blob/master/docs/driver-parameters.md#dynamic-provisioning)). Leave `kind` omitted (it defaults to `managed`, and legacy `dedicated` and `shared` values are deprecated) ([Azure Disk CSI Driver Parameters](https://github.com/kubernetes-sigs/azuredisk-csi-driver/blob/master/docs/driver-parameters.md#dynamic-provisioning)); the driver overrides `kind` to managed disks ([azure_disk_utils.go](https://github.com/kubernetes-sigs/azuredisk-csi-driver/blob/master/pkg/azureutils/azure_disk_utils.go)).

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

### Local Development and Static Local Storage

Local clusters such as `kind` and `minikube` ship local dynamic provisioners so you can test the full PVC-to-PV workflow without a cloud account.

- **`kind` (`rancher.io/local-path`)**: Rancher's `local-path-provisioner` runs in the `local-path-storage` namespace and creates `hostPath` or `local` directories on the chosen node ([Rancher local-path-provisioner](https://github.com/rancher/local-path-provisioner#installation)). In its default node-path configuration, it **requires** `volumeBindingMode: WaitForFirstConsumer`; omitting `volumeBindingMode` defaults it to `Immediate` and fails every PVC with `configuration error, no node was specified` ([Rancher provisioner.go](https://github.com/rancher/local-path-provisioner/blob/master/provisioner.go)). It ignores requested capacity limits ([Rancher local-path-provisioner — Cons](https://github.com/rancher/local-path-provisioner#cons)), and Kubernetes does not support expanding `hostPath` or `local` volumes ([Expanding Persistent Volumes Claims](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#expanding-persistent-volumes-claims)). Because the directory lives on a single node rather than replicated network storage, the data is node-bound and becomes inaccessible if that node becomes unhealthy or is lost ([Volume Types — local](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#local)).
- **`minikube` (`k8s.io/minikube-hostpath`)**: `minikube` includes a built-in non-CSI `hostPath` provisioner ([minikube Persistent Volumes](https://minikube.sigs.k8s.io/docs/handbook/persistent_volumes/)); its default `standard` StorageClass uses provisioner `k8s.io/minikube-hostpath` with `Immediate` binding ([minikube storageclass.yaml](https://github.com/kubernetes/minikube/blob/master/deploy/addons/storageclass/storageclass.yaml), [minikube local-path tutorial](https://minikube.sigs.k8s.io/docs/tutorials/local_path_provisioner/)).
- **Static `local` volumes (`kubernetes.io/no-provisioner`)**: Kubernetes `local` PersistentVolumes do not support dynamic provisioning, so you pair `provisioner: kubernetes.io/no-provisioner` with `volumeBindingMode: WaitForFirstConsumer` to delay binding until the scheduler selects the node that holds the disk ([Storage Classes — Local](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#local)).

```yaml
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: local-path-example
provisioner: rancher.io/local-path
reclaimPolicy: Delete
volumeBindingMode: WaitForFirstConsumer
```

```yaml
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: static-local-disks
provisioner: kubernetes.io/no-provisioner
volumeBindingMode: WaitForFirstConsumer
```

To inspect the StorageClasses in any cluster—including both the stable and legacy beta default annotations—run read-only queries first ([storageclass.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/util/storageclass.go)):

```bash
kubectl get storageclass
kubectl get storageclass -o custom-columns='NAME:.metadata.name,PROVISIONER:.provisioner,BINDING:.volumeBindingMode,DEFAULT:.metadata.annotations.storageclass\.kubernetes\.io/is-default-class,BETA_DEFAULT:.metadata.annotations.storageclass\.beta\.kubernetes\.io/is-default-class'
```

---

## Defaults, Opt-Outs, and Binding Modes

### Default StorageClass Rules

When the `DefaultStorageClass` **admission plugin** (a control-plane hook that inspects or mutates objects before saving them) is enabled (the standard cluster default), an administrator can mark a StorageClass as the cluster default using the annotation `storageclass.kubernetes.io/is-default-class: "true"` ([Dynamic Volume Provisioning — Defaulting Behavior](https://v1-37.docs.kubernetes.io/docs/concepts/storage/dynamic-provisioning/#defaulting-behavior)). Kubernetes {{exam-version cka}} also still recognizes the legacy beta annotation `storageclass.beta.kubernetes.io/is-default-class: "true"` ([storageclass.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/util/storageclass.go)).

Three defaulting behaviors matter on the CKA exam:

1. **Multiple defaults**: If more than one StorageClass carries a `"true"` default annotation, Kubernetes picks the **most recently created** default StorageClass (breaking identical timestamps alphabetically by name) ([Storage Classes — Default StorageClass](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#default-storageclass), [storageclass.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/util/storageclass.go)).
2. **Hidden duplicates in `kubectl get storageclass`**: In Kubernetes {{exam-version cka}}, `kubectl get storageclass` appends `(default)` only to the single effective default, even when two classes have `is-default-class: "true"` ([printers.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go)). Always inspect the annotations of every StorageClass to confirm that only one default exists.
3. **Retroactive default assignment**: Since Kubernetes v1.28, if you create a PVC with `storageClassName` omitted while no default StorageClass exists, `storageClassName` stays unset; as soon as a default StorageClass is added, the control plane retroactively sets `storageClassName` on that unbound PVC ([Retroactive default StorageClass assignment](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#retroactive-default-storageclass-assignment)). Retroactive defaulting applies only to claims that remain unbound—the controller still checks for matching available classless static PVs first ([pv_controller.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go)). During a live migration on a cluster that holds classless static PVs, coordinate claim creation during the brief defaultless window or specify `storageClassName` explicitly on new claims; otherwise clearing the old default before marking the new one lets unbound claims wait for the new default. <!-- exam-version-literal: historical 1.28 -->

The syntax preview below shows the two-step default switch using quoted uppercase placeholders and `--dry-run=client` ([Change the default StorageClass](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/change-default-storage-class/#changing-the-default-storageclass)). Clear **both** the stable and legacy beta default annotations on the outgoing class so an older beta `"true"` annotation cannot keep it active ([storageclass.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/util/storageclass.go)), then inspect both annotations across every StorageClass after an approved switch. Lesson advice. Never change cluster-wide defaults on a shared cluster; run real switches only inside a disposable lab or an approved maintenance window.

```bash
# Syntax preview only: replace the quoted uppercase placeholders with your StorageClass names
kubectl patch storageclass 'OLD-DEFAULT-CLASS' --dry-run=client -o yaml \
  -p '{"metadata":{"annotations":{"storageclass.kubernetes.io/is-default-class":"false","storageclass.beta.kubernetes.io/is-default-class":"false"}}}'
kubectl patch storageclass 'NEW-DEFAULT-CLASS' --dry-run=client -o yaml \
  -p '{"metadata":{"annotations":{"storageclass.kubernetes.io/is-default-class":"true"}}}'

# After an approved switch, verify both default annotations across every StorageClass
kubectl get storageclass -o custom-columns='NAME:.metadata.name,DEFAULT:.metadata.annotations.storageclass\.kubernetes\.io/is-default-class,BETA_DEFAULT:.metadata.annotations.storageclass\.beta\.kubernetes\.io/is-default-class'
```

On a fresh Kubernetes {{exam-version cka}} `kind` cluster, `kubectl get storageclass` prints six columns (`NAME`, `PROVISIONER`, `RECLAIMPOLICY`, `VOLUMEBINDINGMODE`, `ALLOWVOLUMEEXPANSION`, `AGE`) ([printers.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go)):

```text
NAME                 PROVISIONER             RECLAIMPOLICY   VOLUMEBINDINGMODE      ALLOWVOLUMEEXPANSION   AGE
standard (default)   rancher.io/local-path   Delete          WaitForFirstConsumer   false                  17s
```

### Explicit Opt-Out and Static PV Binding

Omitting `storageClassName` and setting `storageClassName: ""` mean different things when the legacy `volume.beta.kubernetes.io/storage-class` annotation is absent ([Persistent Volumes — Class](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#class-1)):

| PVC `spec.storageClassName` | Kubernetes behavior (without the legacy beta annotation) |
|-----------------------------|----------------------------------------------------------|
| Omitted | Receives the default StorageClass (or waits for retroactive default assignment if none exists yet). |
| `""` (empty string) | Requests no StorageClass; binds only to static PVs that also have no class; never updated retroactively. |
| `CLASS-NAME` | Requests PVs or dynamic provisioning for `CLASS-NAME`. |

If present, the legacy annotation `volume.beta.kubernetes.io/storage-class` wins over `spec.storageClassName` in all three rows (including suppressing default assignment), so write new manifests without it ([helpers.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/component-helpers/storage/volume/helpers.go#L37-L49), [setdefault/admission.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/storage/storageclass/setdefault/admission.go)).

To bind a PVC to a **static PV**, match the static PV's `storageClassName` on the PVC—use `storageClassName: ""` only when the static PV itself has no class ([Persistent Volumes — Class](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#class)). To bind to one specific PV, also set `spec.volumeName` on the PVC (and `spec.claimRef` on the PV if you need to reserve it exclusively) ([Reserving a PersistentVolume](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#reserving-a-persistentvolume)).

Note one more rule: a PVC with a non-empty `spec.selector` cannot be dynamically provisioned; it only matches pre-existing PVs whose labels satisfy the selector ([Persistent Volumes — Class](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#class-1)).

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: static-classless-claim
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 10Gi
  storageClassName: ""    # Opts out of dynamic provisioning; matches only classless PVs
```

### Volume Binding Modes: `Immediate` vs `WaitForFirstConsumer`

`volumeBindingMode` controls when binding and dynamic provisioning occur ([Storage Classes — Volume binding mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)):

- **`Immediate`** (the default when omitted): Kubernetes binds or dynamically provisions the PV as soon as the PVC is created, without knowing which node will run the Pod.
- **`WaitForFirstConsumer`**: Kubernetes leaves the PVC `Pending` until a Pod references it. The scheduler selects a candidate node that satisfies the Pod's scheduling constraints (node selectors, affinity, taints/tolerations, resources), triggers PV binding or dynamic provisioning in that node's topology during `PreBind` (the scheduling phase just before a Pod is assigned to a node), and completes the final Pod-to-Node binding once the volume is bound ([binder.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumebinding/binder.go)).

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

Why `Immediate` breaks zonal workloads: suppose `Immediate` creates an EBS PV in `us-east-1a`. The external provisioner writes `us-east-1a` into `pv.spec.nodeAffinity` ([Persistent Volumes — Node Affinity](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#node-affinity)). If the consuming Pod's `nodeSelector` requires `us-east-1b`, `kube-scheduler` enforces the PV's node affinity and rejects every node: the PVC is `Bound`, while the Pod remains `Pending` with a `FailedScheduling` event (`node(s) didn't match PersistentVolume's node affinity`) ([binder.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumebinding/binder.go)).

**`spec.nodeName` pitfall with `WaitForFirstConsumer`**: Avoid setting `spec.nodeName` on a Pod that uses an unbound `WaitForFirstConsumer` PVC. Setting `spec.nodeName` bypasses `kube-scheduler`, so the volume binding plugin never runs and an unbound PVC stays `Pending`; use `nodeSelector` on `kubernetes.io/hostname` instead ([Storage Classes — Volume binding mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)).

| Binding Mode | Typical Backend | Why |
|--------------|-----------------|-----|
| `WaitForFirstConsumer` | Zonal block storage (EBS, GCE PD, Azure Disk), `local`, `rancher.io/local-path` | Coordinates volume topology with Pod scheduling constraints. |
| `Immediate` | Cluster-wide network storage (NFS, zone-less distributed filesystems) | Every node can reach the storage endpoint regardless of zone. |

**Pause and predict:** a StorageClass uses `volumeBindingMode: Immediate` for zonal cloud disks. A PVC binds to a PV in `us-east-1a`, and a new Pod has `nodeSelector` requiring `us-east-1b`. What status do the PVC and Pod show, and what fix works for future claims versus this existing claim?

<details>
<summary>Reveal the prediction</summary>

The PVC shows `Bound`, while the Pod stays `Pending` with a `FailedScheduling` event because `kube-scheduler` rejects nodes that do not match both the Pod's `nodeSelector` and the PV's `nodeAffinity`. For future claims, create a new StorageClass with `volumeBindingMode: WaitForFirstConsumer` (`volumeBindingMode` is immutable on an existing class). For the existing claim, either adjust the Pod's placement constraints to allow `us-east-1a` or create a new PVC in `us-east-1b` and migrate the data.

</details>

### Reclaim Policy on Existing PVs

`reclaimPolicy` on a StorageClass defaults to `Delete` and can be set to `Delete` or `Retain` ([Storage Classes — Reclaim policy](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#reclaim-policy)). The value is copied onto each dynamically created PV at creation time. Creating a new StorageClass—or deleting and recreating one with the same name—does **not** change `persistentVolumeReclaimPolicy` on PVs that already exist.

To protect an existing dynamically provisioned PV from deletion when its PVC is removed, look up its generated volume name from the PVC and patch the PV directly (syntax preview below; never hardcode a PV name such as `pv-001`):

```bash
# Syntax preview only: replace CLAIM-NAME with your PVC name
pv=$(kubectl get pvc 'CLAIM-NAME' -o jsonpath='{.spec.volumeName}') &&
  test -n "$pv" &&
  kubectl patch pv "$pv" --dry-run=client -o yaml \
    -p '{"spec":{"persistentVolumeReclaimPolicy":"Retain"}}'
```

---

## Volume Expansion, Parameters, and Mount Options

### Expanding a Bound PVC

Volume expansion for CSI volumes has been stable since Kubernetes v1.24 ([Expanding Persistent Volumes Claims](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#expanding-persistent-volumes-claims)). <!-- exam-version-literal: historical 1.24 --> Three requirements must all hold:

1. The PVC must already be `Bound` ([resize admission.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/storage/persistentvolume/resize/admission.go)).
2. The PVC's StorageClass must currently have `allowVolumeExpansion: true` ([resize admission.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/storage/persistentvolume/resize/admission.go)). Because `allowVolumeExpansion` is **mutable**, an administrator can patch `allowVolumeExpansion: true` on an existing StorageClass and then resize already-bound PVCs of that class ([StorageClass validation](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/storage/validation/validation.go)).
3. The underlying CSI driver and volume type must support expansion (for filesystem volumes, Kubernetes supports resizing XFS, Ext3, and Ext4 filesystems) ([Resizing a volume containing a file system](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#resizing-a-volume-containing-a-file-system)).

Increase `.spec.resources.requests.storage` on the PVC (syntax preview below). **Never** edit `.spec.capacity` on the PV manually—if the PV capacity matches the new PVC request, the control plane assumes the backing volume was already resized and skips automatic expansion ([Expanding Persistent Volumes Claims](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#expanding-persistent-volumes-claims)).

```bash
# Syntax preview only: replace CLAIM-NAME with your bound PVC name
kubectl patch pvc 'CLAIM-NAME' --dry-run=client -o yaml \
  -p '{"spec":{"resources":{"requests":{"storage":"20Gi"}}}}'
```

In Kubernetes {{exam-version cka}}, `kubectl get pvc` includes the `VOLUMEATTRIBUTESCLASS` column (showing `<unset>` unless a `VolumeAttributesClass` is used to modify mutable volume properties such as IOPS or throughput) ([printers.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go), [Volume Attributes Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-attributes-classes/)):

```text
NAME          STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS   VOLUMEATTRIBUTESCLASS   AGE
dynamic-pvc   Bound    pvc-f61dfb57-aba7-4922-b018-331212f45876   1Gi        RWO            fast-local     <unset>                 7s
```

### Reading Expansion Conditions and Recovering from Failed Expansion

Volume expansion happens in two phases: the CSI `external-resizer` controller expands the backend disk, and then the node (`kubelet` + CSI node plugin) expands the filesystem when a Pod uses the PVC in `ReadWrite` mode ([CSI external-resizer](https://kubernetes-csi.github.io/docs/external-resizer.html), [Resizing an in-use PersistentVolumeClaim](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#resizing-an-in-use-persistentvolumeclaim)).

Inspect expansion progress with the syntax `kubectl describe pvc 'CLAIM-NAME'` and `.status.allocatedResourceStatuses` ([Recovering from Failure when Expanding Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#recovering-from-failure-when-expanding-volumes)):

- **`Resizing=True` alone**: The backend controller resize is in progress.
- **`FileSystemResizePending=True`** (Kubernetes may keep `Resizing=True` alongside it): The controller resize has **already finished**, and node-side filesystem expansion is waiting for a Pod to mount the volume or for the node plugin to complete online/offline resize ([resize_util.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/util/resize_util.go)).

Distinguish quota accounting from completed backend and filesystem growth before calling a resize done:

- **`.status.allocatedResources.storage`**: Tracks the requested allocation for quota and recovery accounting; the controller can set it before the backend resize finishes (even while a resize is in progress or blocked by quota), so it is **not** proof that the backend disk grew ([core/v1/types.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/types.go), [resize_util.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/util/resize_util.go)).
- **`.status.allocatedResourceStatuses` and PV `.spec.capacity.storage`**: Track backend resize progress (`ControllerResizeInProgress`, `NodeResizePending`, `NodeResizeInProgress`, or `*Infeasible`); backend completion is shown when controller resize is no longer in progress/infeasible and the bound PV's `.spec.capacity.storage` reflects the new size ([core/v1/types.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/types.go), [resize_util.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/util/resize_util.go)).
- **PVC `.status.capacity.storage`, resize conditions, and the mounted filesystem**: For filesystem volumes, `.status.capacity.storage` updates to the new size (and `Resizing` / `FileSystemResizePending` clear) after node-side filesystem expansion completes; check the mounted filesystem inside the Pod (such as `df -h` on the mount path) before calling the resize complete ([resize_util.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/util/resize_util.go)).

Kubernetes does **not** support shrinking a PVC below its current `.status.capacity` ([Recovering from Failure when Expanding Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#recovering-from-failure-when-expanding-volumes)). However, if an expansion request **failed** (for example, you requested a size above backend quota), Kubernetes {{exam-version cka}} allows you to lower `.spec.resources.requests.storage` to a smaller target that is still **greater than `.status.capacity`** so the resizer retries with a valid size ([Recovering from Failure when Expanding Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#recovering-from-failure-when-expanding-volumes)). If that does not help either, stop there and ask the administrator of the storage; do not delete the claim.

### Parameters and Mount Options

- **CSI parameter prefix**: `external-provisioner` intercepts keys prefixed with `csi.storage.k8s.io/` (such as `csi.storage.k8s.io/fstype` and secret references) instead of passing them as opaque vendor parameters ([CSI external-provisioner — StorageClass Parameters](https://kubernetes-csi.github.io/docs/external-provisioner.html#storageclass-parameters)). Prefer the CSI-prefixed key `csi.storage.k8s.io/fstype` (for example, `ext4` or `xfs`) over legacy unprefixed `fsType`.
- **Mount options**: `mountOptions` are copied onto dynamically created PVs and are **not** validated on the StorageClass or PV. If the volume plugin does not support mount options, provisioning fails; if a mount option is invalid for the filesystem, mounting fails when a Pod starts ([Storage Classes — Mount options](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#mount-options)).

---

## Troubleshooting Dynamic Provisioning

A `Pending` PVC is a symptom, not a diagnosis. Follow the request chain in four steps so you isolate the failing layer before changing any object:

```text
+-------+     +--------------+     +------------------+     +------------+
| 1.PVC | --> | 2.Storage    | --> | 3.Pod /          | --> | 4.CSI /    |
| event |     |   Class      |     |   Scheduler      |     |   Driver   |
+-------+     +--------------+     +------------------+     +------------+
```

1. **Check the PVC and its events**: Is `storageClassName` what you intended? Does `kubectl describe pvc` report `WaitForFirstConsumer`, `ExternalProvisioning`, `ProvisioningFailed`, or `FailedBinding`?
2. **Check the StorageClass**: Does the named class exist? Does its `provisioner` match a running controller? Are multiple defaults hiding behind `kubectl get storageclass`?
3. **Check the consuming Pod**: If the class uses `WaitForFirstConsumer`, does a Pod reference the PVC? Does `kubectl describe pod` show `FailedScheduling` (such as a zone conflict) or did the Pod set `spec.nodeName` and bypass the scheduler?
4. **Check provisioner Pods and logs across all namespaces**: Provisioners do not always live in `kube-system` (for example, `rancher.io/local-path` runs in `local-path-storage`) ([Rancher local-path-provisioner](https://github.com/rancher/local-path-provisioner#installation)). For multi-replica CSI deployments that use leader election (where one active replica handles requests while other replicas wait on standby, such as AWS EBS CSI's 2-replica `ebs-csi-controller`), pass `--all-pods=true` to `kubectl logs` so you do not read only a standby replica ([AWS EBS CSI controller.yaml](https://github.com/kubernetes-sigs/aws-ebs-csi-driver/blob/master/deploy/kubernetes/base/controller.yaml)).

```bash
# Syntax only: replace the quoted uppercase placeholders with your object names
# Layer 1: PVC class, status, and events (prefer describe over --sort-by=.lastTimestamp)
kubectl get pvc 'CLAIM-NAME'
kubectl describe pvc 'CLAIM-NAME'

# Layer 2: StorageClass policy and all default annotations
kubectl get storageclass 'STORAGECLASS-NAME' -o yaml

# Layer 3: Consuming Pod scheduling and mount events
kubectl describe pod 'POD-NAME'

# Layer 4: Find provisioner Pods in every namespace, then read all replicas' logs
kubectl get pods -A
kubectl logs -n 'PROVISIONER-NS' deploy/'PROVISIONER-DEPLOY' -c 'CONTAINER-NAME' --all-pods=true
```

Avoid `kubectl get events --sort-by=.lastTimestamp`: newer Kubernetes event producers write `eventTime` ([event_recorder.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/client-go/tools/events/event_recorder.go)) and `series.lastObservedTime` ([event_broadcaster.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/client-go/tools/events/event_broadcaster.go)) instead of legacy `lastTimestamp`, so sorting by `.lastTimestamp` can misorder events or exit with `couldn't find any field with path` ([sorter.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/get/sorter.go)). Use the syntax `kubectl describe pvc 'CLAIM-NAME'` and `kubectl describe pod 'POD-NAME'` instead.

### Quick Decision Table

| Decision | Prefer This | Avoid This | Why |
|----------|-------------|------------|-----|
| Unknown cluster provisioner | Inspect `kubectl get storageclass` and `kubectl get pods -A` | Guessing a provisioner string | A one-character mismatch leaves dynamic PVCs `Pending` because no controller matches that provisioner name. |
| Zonal block or node-local storage | `WaitForFirstConsumer` | `Immediate` | Prevents `FailedScheduling` zone conflicts and `no node was specified` errors ([Storage Classes — Volume binding mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)). |
| Static PV binding | Match the PV's `storageClassName` (`""` only if PV is classless) | Omitting `storageClassName` | Omission invokes the default StorageClass ([Persistent Volumes — Class](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#class-1)). |
| Production stateful data | Lesson advice. `reclaimPolicy: Retain` plus a retirement runbook | `Delete` by habit | Accidental PVC deletion does not destroy the backing disk. |
| Disposable lab or preview storage | Lesson advice. `reclaimPolicy: Delete` plus quotas | `Retain` everywhere | Automatic cleanup avoids orphaned disks and surprise bills. |
| Future storage growth | `allowVolumeExpansion: true` where driver supports it | Leaving it off or editing PV capacity manually | Allows in-place PVC growth without migration ([Expanding Persistent Volumes Claims](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#expanding-persistent-volumes-claims)). |

### Common Mistakes

| Mistake | Why It Breaks | How to Fix It |
|---------|---------------|---------------|
| Trusting `(default)` in `kubectl get storageclass` to rule out duplicate defaults | Kubernetes {{exam-version cka}} prints `(default)` only on the single newest default ([printers.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go)) | Check both `storageclass.kubernetes.io/is-default-class` and `storageclass.beta.kubernetes.io/is-default-class` across every class. |
| Trying to patch `volumeBindingMode` or `reclaimPolicy` on an existing StorageClass | Both fields are immutable in Kubernetes {{exam-version cka}} ([StorageClass validation](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/storage/validation/validation.go)) | Create a new StorageClass for future PVCs; patch existing PVs directly to change their reclaim policy. |
| Setting `spec.nodeName` on a Pod with a `WaitForFirstConsumer` PVC | `nodeName` bypasses `kube-scheduler`, so binding never runs ([Storage Classes — Volume binding mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)) | Use `nodeSelector` (`kubernetes.io/hostname`) instead of `spec.nodeName`. |
| Using unprefixed `fsType` with CSI drivers | Deprecated in AWS EBS CSI ([AWS EBS CSI controller.go](https://github.com/kubernetes-sigs/aws-ebs-csi-driver/blob/master/pkg/driver/controller.go)) and rejected with `InvalidArgument` in GCP PD CSI ([GCP PD CSI parameters.go](https://github.com/kubernetes-sigs/gcp-compute-persistent-disk-csi-driver/blob/master/pkg/parameters/parameters.go), [controller.go](https://github.com/kubernetes-sigs/gcp-compute-persistent-disk-csi-driver/blob/master/pkg/gce-pd-csi-driver/controller.go)) | Use `csi.storage.k8s.io/fstype: ext4`. |
| Assuming `Pending` alone proves `WaitForFirstConsumer` | A missing StorageClass or broken provisioner also leaves the PVC `Pending` | Confirm the `WaitForFirstConsumer` event with the syntax `kubectl describe pvc 'CLAIM-NAME'`. |
| Checking only `-n kube-system` for provisioner Pods | Provisioners often run in their own namespace, such as `local-path-storage` | Search all namespaces with `kubectl get pods -A`. |
| Trying to shrink a bound PVC below `.status.capacity` | Kubernetes never shrinks allocated capacity ([Recovering from Failure when Expanding Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#recovering-from-failure-when-expanding-volumes)) | Migrate data to a smaller PVC; lower `.spec.resources.requests.storage` only to retry a failed expansion above `.status.capacity`. |

---

## Did You Know?

- `StorageClass` reached `storage.k8s.io/v1` in Kubernetes v1.6, and the old beta API **version** (`storage.k8s.io/v1beta1`) was removed in Kubernetes v1.22 ([API Deprecation Guide — Storage resources v1.22](https://v1-37.docs.kubernetes.io/docs/reference/using-api/deprecation-guide/#storage-resources-v122)). <!-- exam-version-literal: historical 1.22 -->
- In-tree `kubernetes.io/aws-ebs` and `kubernetes.io/azure-disk` drivers were removed in Kubernetes v1.27; modern clusters rely on out-of-tree CSI drivers ([Storage Classes — AWS EBS](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#aws-ebs), [Storage Classes — Azure Disk](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#azure-disk)). <!-- exam-version-literal: historical 1.27 -->
- Retroactive default StorageClass assignment became stable in Kubernetes v1.28, letting unbound omitted-class PVCs wait for a new default during a switch—though matching classless static PVs can still bind during a defaultless window ([Retroactive default StorageClass assignment](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#retroactive-default-storageclass-assignment), [pv_controller.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go)). <!-- exam-version-literal: historical 1.28 -->
- If an oversized PVC expansion fails, you do not have to abandon the PVC: Kubernetes {{exam-version cka}} lets you reduce `.spec.resources.requests.storage` below the failed request as long as it remains above `.status.capacity` ([Recovering from Failure when Expanding Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#recovering-from-failure-when-expanding-volumes)).

---

## Quiz

<details>
<summary>Q1: A cluster has a default StorageClass named <code>gp3-standard</code>. A developer omits <code>storageClassName</code> on a PVC expecting it to bind to a classless static PV, but Kubernetes dynamically provisions a new PV instead. Why, and how should the PVC be written?</summary>

When `storageClassName` is omitted, the `DefaultStorageClass` admission controller assigns the cluster default (`gp3-standard`), triggering dynamic provisioning ([Persistent Volumes — Class](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#class-1)). To bind only to a classless static PV, set `storageClassName: ""` on the PVC with no legacy `volume.beta.kubernetes.io/storage-class` annotation (and match the PV's class name instead if the static PV belongs to a named class).

</details>

<details>
<summary>Q2: A StorageClass uses <code>volumeBindingMode: Immediate</code> for zonal EBS volumes. A PVC binds to a PV in <code>us-east-1a</code>, and a Pod with <code>nodeSelector</code> requiring <code>us-east-1b</code> stays Pending. What is the exact failure mechanism, and how do you prevent it for future claims?</summary>

`Immediate` provisioned the PV before the scheduler saw the Pod, and the CSI provisioner wrote `us-east-1a` into `pv.spec.nodeAffinity`. Because `kube-scheduler` enforces PV node affinity, no node satisfies both the Pod's `nodeSelector` (`us-east-1b`) and the PV's `nodeAffinity` (`us-east-1a`), so the Pod stays `Pending` with `FailedScheduling` (`node(s) didn't match PersistentVolume's node affinity`) ([binder.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumebinding/binder.go)). Prevent this for future claims by creating a StorageClass with `volumeBindingMode: WaitForFirstConsumer`.

</details>

<details>
<summary>Q3: A database PVC is resized from <code>50Gi</code> to <code>100Gi</code>, and <code>kubectl describe pvc</code> shows both <code>Resizing=True</code> and <code>FileSystemResizePending=True</code>. What stage is the resize in, and should you delete the PVC?</summary>

Do not delete the PVC. When `FileSystemResizePending=True` appears (even alongside a retained `Resizing=True`), the backend controller resize has already finished and the node is waiting to expand the filesystem when a Pod mounts or restarts with the volume ([resize_util.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/util/resize_util.go)). Check Pod events and `.status.allocatedResourceStatuses`. If an expansion failed because of an oversized request, first try lowering `.spec.resources.requests.storage` to a smaller target still above `.status.capacity`. If that does not help either, stop there and ask the administrator of the storage; do not delete the claim.

</details>

<details>
<summary>Q4: An operator notices a PVC without <code>storageClassName</code> used the wrong StorageClass, even though <code>kubectl get storageclass</code> only shows <code>(default)</code> on one row. How could two defaults exist, and how do you audit and fix them?</summary>

In Kubernetes {{exam-version cka}}, `kubectl get storageclass` prints `(default)` only on the single effective default (the most recently created class with a `"true"` default annotation), hiding any older class that still carries `is-default-class: "true"` ([printers.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go)). Audit both `storageclass.kubernetes.io/is-default-class` and `storageclass.beta.kubernetes.io/is-default-class` on every StorageClass, set the unintended default annotation(s) to `"false"`, and keep exactly one `"true"`. Already-provisioned PVs do not move to another class; workloads needing the other tier require a new PVC.

</details>

<details>
<summary>Q5: A production StorageClass had <code>reclaimPolicy: Delete</code>, and several PVs were already created from it. Can you patch <code>reclaimPolicy</code> on the StorageClass to protect those PVs?</summary>

No—for two reasons. First, `reclaimPolicy` is immutable on a StorageClass, so Kubernetes rejects an in-place patch ([StorageClass validation](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/storage/validation/validation.go)). Second, even creating a new StorageClass with `Retain` only affects future PVs. To protect existing PVs, patch `spec.persistentVolumeReclaimPolicy` to `Retain` directly on each bound PV.

</details>

<details>
<summary>Q6: A PVC references a <code>WaitForFirstConsumer</code> StorageClass and stays <code>Pending</code>. A developer created a Pod that uses the PVC and set <code>spec.nodeName: worker-1</code> so it would land on a specific node. Why is the PVC still <code>Pending</code>?</summary>

Setting `spec.nodeName` bypasses `kube-scheduler`, so the volume binding plugin never runs to trigger provisioning or binding for a `WaitForFirstConsumer` PVC ([Storage Classes — Volume binding mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)). Replace `spec.nodeName` with `nodeSelector: { kubernetes.io/hostname: worker-1 }` so the scheduler places the Pod and triggers volume binding.

</details>

<details>
<summary>Q7: A bound PVC uses a StorageClass whose <code>allowVolumeExpansion</code> was omitted (treated as <code>false</code>), and its CSI driver supports expansion. Must you recreate the PVC and migrate data to grow the volume?</summary>

No. `allowVolumeExpansion` is mutable on a live StorageClass, and the `PersistentVolumeClaimResize` admission plugin checks the live StorageClass when you resize a bound PVC ([resize admission.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/storage/persistentvolume/resize/admission.go)). Patch `allowVolumeExpansion: true` on the existing StorageClass, then increase `.spec.resources.requests.storage` on the bound PVC.

</details>

---

## Hands-On Exercise: Dynamic Provisioning

This exercise runs inside a disposable, single-node `kind` cluster (`v0.33.0`) with the pinned Kubernetes `v1.37.0` node image and `kubectl` `1.36`–`1.38`. It creates its own kubeconfig, kubectl cache, cluster name, and namespace (`sc-lab`) under `/tmp`, so it never modifies your existing kubeconfig or clusters.

Cloud provider StorageClasses (AWS EBS, GCP Persistent Disk, Azure Disk) cannot run in a local `kind` cluster and are verified against their official documentation instead. The exercises and drills below use `kind`'s built-in `rancher.io/local-path` provisioner and `busybox:1.36.1`.

### Setup

You need a running Docker daemon, `kind` `v0.33.0`, and `kubectl` (`1.36`–`1.38`) in one Bash session.

The Setup block refuses to run if this shell already records a lab cluster or incomplete Setup, checks that `kind` `v0.33.0`, a supported `kubectl` client, and a running Docker daemon are available before creating any files, writes the Docker daemon ID into `$SCLAB_DIR/docker-id` before creating the cluster, creates a unique `kind` cluster with a private kubeconfig, records the created node container ID(s) in `$SCLAB_DIR/cluster-node-id` and sets `SCLAB_CREATED=$SCLAB_CLUSTER` to unlock Cleanup, creates namespace `sc-lab`, waits until `local-path-provisioner` and the default `standard` StorageClass answer, and sets `SCLAB_READY=true` only after its final check passes so `sclab` commands (which set `KUBERC=off` so personal `kuberc` defaults or aliases never alter lab calls) stay locked until Setup finishes cleanly.

```bash
sclab() {
  : "${SCLAB_READY:?run the Setup block until it finishes}"
  KUBERC=off command kubectl --kubeconfig "${SCLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "${SCLAB_DIR:?run the Setup block first}/cache" \
    --context "kind-${SCLAB_CLUSTER:?run the Setup block first}" --namespace sc-lab "$@"
}
sclab_drop_incomplete() {
  local kept_id extra
  [[ -z ${SCLAB_CREATED:-} && ! -e ${SCLAB_DIR:?run the Setup block first}/cluster-node-id ]] || { echo 'Use Cleanup for a created cluster.' >&2; return 1; }
  if [[ ! ${SCLAB_DIR:-} =~ ^/tmp/cka-sclab\.[[:alnum:]]{8}$ ||
    ${SCLAB_CLUSTER:-} != "cka-sclab-$(printf %s "${SCLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo 'Refusing to remove a run directory that Setup did not create.' >&2; return 1
  fi
  if ! kept_id=$(<"${SCLAB_DIR:?run the Setup block first}/docker-id") || [[ -z $kept_id || $kept_id != "${SCLAB_DOCKER_ID:-}" ]]; then
    echo 'Missing or mismatched Docker daemon record; keeping the directory.' >&2; return 1
  fi
  rm -rf -- "${SCLAB_DIR:?run the Setup block first}/cache" && rm -f -- "${SCLAB_DIR:?run the Setup block first}/kubeconfig" || return 1
  if ! extra=$(find "${SCLAB_DIR:?run the Setup block first}" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
    echo "Kept $SCLAB_DIR because it holds unexpected files (${extra:-unreadable})." >&2; return 1
  fi
  rm -f -- "${SCLAB_DIR:?run the Setup block first}/docker-id" && rmdir -- "${SCLAB_DIR:?run the Setup block first}" && unset SCLAB_READY SCLAB_DIR SCLAB_CLUSTER SCLAB_DOCKER_ID SCLAB_NODE_ID sclab_minor sclab_kind_ver || { printf '%s\n' "$kept_id" > "${SCLAB_DIR:?run the Setup block first}/docker-id"; return 1; }
  echo 'Removed incomplete Setup directory; you can run Setup again.' >&2
}
sclab_minor=$(KUBERC=off command kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
sclab_kind_ver=$(kind version 2>/dev/null | sed -n 's/^kind v\([0-9][0-9]*\.[0-9][0-9]*\.[0-9][0-9]*\).*/\1/p')
if [[ -n ${SCLAB_CREATED:-} ]]; then
  SCLAB_READY=
  echo "This shell already records lab cluster '${SCLAB_CLUSTER:-unknown}'; run Cleanup first." >&2; false
elif [[ -n ${SCLAB_DIR:-} ]]; then
  SCLAB_READY=
  echo "This shell records an incomplete Setup in '$SCLAB_DIR'; run sclab_drop_incomplete (or Cleanup if the cluster exists) before running Setup again." >&2; false
elif ! command -v kind >/dev/null 2>&1; then
  echo 'This lab needs kind v0.33.0; install kind first.' >&2; false
elif [[ $sclab_kind_ver != 0.33.0 ]]; then
  echo "kind version '${sclab_kind_ver:-unknown}' is not 0.33.0; install kind v0.33.0 first." >&2; false
elif [[ -z $sclab_minor || $sclab_minor -lt 36 || $sclab_minor -gt 38 ]]; then
  echo "kubectl client minor '${sclab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! docker info >/dev/null 2>&1; then
  echo 'This lab needs a running Docker daemon; start it first.' >&2; false
elif ! SCLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $SCLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset SCLAB_DOCKER_ID; false
else
  SCLAB_DIR=$(mktemp -d /tmp/cka-sclab.XXXXXXXX) &&
    SCLAB_CLUSTER=cka-sclab-$(printf %s "${SCLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    test -d "${SCLAB_DIR:?run the Setup block first}" && printf '%s\n' "$SCLAB_DOCKER_ID" > "$SCLAB_DIR/docker-id" &&
    printf 'SCLAB_DIR=%s\nSCLAB_CLUSTER=%s\nSCLAB_DOCKER_ID=%s\n' "$SCLAB_DIR" "$SCLAB_CLUSTER" "$SCLAB_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "${SCLAB_CLUSTER:?run the Setup block first}" \
      --kubeconfig "${SCLAB_DIR:?run the Setup block first}/kubeconfig" --wait 120s \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    SCLAB_NODE_ID=$(docker ps -aq --no-trunc --filter "label=io.x-k8s.kind.cluster=${SCLAB_CLUSTER:?run the Setup block first}") &&
    SCLAB_NODE_ID=$(printf '%s\n' "$SCLAB_NODE_ID" | LC_ALL=C sort) &&
    test -n "$SCLAB_NODE_ID" &&
    test -d "${SCLAB_DIR:?run the Setup block first}" && printf '%s\n' "$SCLAB_NODE_ID" > "$SCLAB_DIR/cluster-node-id" &&
    SCLAB_CREATED=$SCLAB_CLUSTER &&
    KUBERC=off command kubectl --kubeconfig "${SCLAB_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${SCLAB_DIR:?run the Setup block first}/cache" \
      --context "kind-${SCLAB_CLUSTER:?run the Setup block first}" create namespace sc-lab &&
    KUBERC=off command kubectl --kubeconfig "${SCLAB_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${SCLAB_DIR:?run the Setup block first}/cache" \
      --context "kind-${SCLAB_CLUSTER:?run the Setup block first}" -n local-path-storage rollout status deployment/local-path-provisioner --timeout=120s &&
    for _ in $(seq 1 30); do
      KUBERC=off command kubectl --kubeconfig "${SCLAB_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${SCLAB_DIR:?run the Setup block first}/cache" \
        --context "kind-${SCLAB_CLUSTER:?run the Setup block first}" get storageclass standard >/dev/null 2>&1 &&
        KUBERC=off command kubectl --kubeconfig "${SCLAB_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${SCLAB_DIR:?run the Setup block first}/cache" \
          --context "kind-${SCLAB_CLUSTER:?run the Setup block first}" get namespace sc-lab >/dev/null 2>&1 &&
        break
      sleep 2
    done &&
    KUBERC=off command kubectl --kubeconfig "${SCLAB_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${SCLAB_DIR:?run the Setup block first}/cache" \
      --context "kind-${SCLAB_CLUSTER:?run the Setup block first}" get storageclass standard >/dev/null &&
    KUBERC=off command kubectl --kubeconfig "${SCLAB_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${SCLAB_DIR:?run the Setup block first}/cache" \
      --context "kind-${SCLAB_CLUSTER:?run the Setup block first}" get namespace sc-lab >/dev/null &&
    KUBERC=off command kubectl --kubeconfig "${SCLAB_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${SCLAB_DIR:?run the Setup block first}/cache" \
      --context "kind-${SCLAB_CLUSTER:?run the Setup block first}" version &&
    SCLAB_READY=true
fi
```

Continue only when Setup printed `SCLAB_DIR=...`, `SCLAB_CLUSTER=...`, `SCLAB_DOCKER_ID=...`, `namespace/sc-lab created`, `deployment "local-path-provisioner" successfully rolled out`, and `Server Version: v1.37.0`.

If you copy any `sclab` command into another terminal without running Setup there, or call `sclab` after Setup failed before its final check passed, Bash stops immediately (`SCLAB_READY: run the Setup block until it finishes` or `sclab: command not found`) and never touches your real kubeconfig.

**Recovering from a failed Setup:**

- **Preflight refusal (`kind`, `kubectl`, or Docker check failed):** No directory or cluster was created. Fix the missing tool or daemon and run Setup again.
- **Name collision (`kind create cluster` reports nodes already exist for `$SCLAB_CLUSTER`):** Leave those nodes alone (`$SCLAB_DIR/cluster-node-id` was not written). Run `sclab_drop_incomplete` in the same shell, then run Setup again for a new random name.
- **Creation failed and left no cluster:** Confirm `docker info --format '{{.ID}}'` still prints `$SCLAB_DOCKER_ID`, then check `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters`. If the listing succeeds and does not show `$SCLAB_CLUSTER`, run `sclab_drop_incomplete`, then run Setup again.
- **Failure after `kind create cluster` succeeded** (`$SCLAB_DIR/cluster-node-id` and `SCLAB_CREATED=$SCLAB_CLUSTER` were recorded before namespace or rollout checks failed): run the Cleanup block below, then run Setup again.
- **Partial failure inside `kind create cluster`** (`$SCLAB_DIR/cluster-node-id` is absent, yet `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists `$SCLAB_CLUSTER`): do **not** run Cleanup against it; verify container ownership separately (for example, by container creation time) before removing any cluster, then run `sclab_drop_incomplete` and run Setup again.

### Exercise 1: Inspect StorageClasses and Create `fast-local`

**Goal:** Inspect the cluster's existing StorageClasses (checking both stable and beta default annotations) and provisioner Pods, then create a StorageClass named `fast-local` with provisioner `rancher.io/local-path`, `reclaimPolicy: Delete`, `volumeBindingMode: WaitForFirstConsumer`, and `allowVolumeExpansion: true`.

Note: The Kubernetes API server accepts `allowVolumeExpansion: true` on any StorageClass without checking driver capabilities, so you can practice the field here, even though `rancher.io/local-path` creates node-local volumes that Kubernetes does not expand ([StorageClass validation](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/storage/validation/validation.go), [Expanding Persistent Volumes Claims](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#expanding-persistent-volumes-claims)).

**Hint:** Use `sclab get storageclass` with `-o custom-columns=...` and `sclab get pods -A` to locate `local-path-provisioner` in `local-path-storage`. Set `volumeBindingMode: WaitForFirstConsumer` explicitly so `rancher.io/local-path` receives the scheduled node.

<details>
<summary>Show solution</summary>

```bash
sclab get storageclass &&
  sclab get storageclass -o custom-columns='NAME:.metadata.name,PROVISIONER:.provisioner,BINDING:.volumeBindingMode,DEFAULT:.metadata.annotations.storageclass\.kubernetes\.io/is-default-class,BETA_DEFAULT:.metadata.annotations.storageclass\.beta\.kubernetes\.io/is-default-class' &&
  sclab -n local-path-storage get pods &&
  sclab create -f - <<'EOF'
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: fast-local
provisioner: rancher.io/local-path
reclaimPolicy: Delete
volumeBindingMode: WaitForFirstConsumer
allowVolumeExpansion: true
EOF
```

</details>

**Check Exercise 1:** This check fails if `fast-local` is missing or if any of its four policy fields differ from the goal.

```bash
got=$(sclab get storageclass fast-local -o jsonpath='{.provisioner}|{.reclaimPolicy}|{.volumeBindingMode}|{.allowVolumeExpansion}') &&
  [[ $got == "rancher.io/local-path|Delete|WaitForFirstConsumer|true" ]] &&
  echo "PASS Exercise 1: fast-local = $got" || {
    echo "FAIL Exercise 1: expected rancher.io/local-path|Delete|WaitForFirstConsumer|true, got '${got:-missing}'" >&2
    false
  }
```

### Exercise 2: Confirm `WaitForFirstConsumer` Delays Provisioning

**Goal:** Create a `1Gi` `ReadWriteOnce` PVC named `dynamic-pvc` in namespace `sc-lab` requesting `storageClassName: fast-local`. Confirm both that its status is `Pending` (with no bound PV yet) and that `sclab describe pvc` records a `WaitForFirstConsumer` event.

**Hint:** Checking `Pending` alone is not enough because a broken StorageClass also leaves a PVC `Pending`. Poll for the `WaitForFirstConsumer` event on `dynamic-pvc` and read `sclab describe pvc dynamic-pvc`.

<details>
<summary>Show solution</summary>

```bash
sclab create -f - <<'EOF' &&
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: dynamic-pvc
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 1Gi
  storageClassName: fast-local
EOF
  pvc_uid=$(sclab get pvc dynamic-pvc -o jsonpath='{.metadata.uid}') &&
  test -n "$pvc_uid" &&
  for _ in $(seq 1 15); do
    sclab get events --field-selector "involvedObject.uid=$pvc_uid,reason=WaitForFirstConsumer" -o name | grep -q . && break
    sleep 1
  done &&
  sclab get events --field-selector "involvedObject.uid=$pvc_uid,reason=WaitForFirstConsumer" -o name | grep -q . &&
  sclab get pvc dynamic-pvc &&
  sclab describe pvc dynamic-pvc
```

</details>

**Check Exercise 2:** Inspect `dynamic-pvc` and its UID-scoped `WaitForFirstConsumer` event, and confirm by eye that `REQUEST` matches `1Gi` (equivalent quantities such as `1024Mi` are valid):

```bash
pvc_uid=$(sclab get pvc dynamic-pvc -o jsonpath='{.metadata.uid}') &&
  sclab get pvc dynamic-pvc -o custom-columns='NAME:.metadata.name,STATUS:.status.phase,CLASS:.spec.storageClassName,BETA_CLASS:.metadata.annotations.volume\.beta\.kubernetes\.io/storage-class,REQUEST:.spec.resources.requests.storage,MODES:.spec.accessModes[*],VOLUME:.spec.volumeName' &&
  sclab get events --field-selector "involvedObject.uid=${pvc_uid:?missing PVC UID},reason=WaitForFirstConsumer" -o custom-columns='REASON:.reason,MESSAGE:.message'
```

Expected output:

```text
NAME          STATUS    CLASS        BETA_CLASS   REQUEST   MODES           VOLUME
dynamic-pvc   Pending   fast-local   <none>       1Gi       ReadWriteOnce   <none>
REASON                 MESSAGE
WaitForFirstConsumer   waiting for first consumer to be created before binding
```

A wrong answer shows `Bound` or a non-empty `VOLUME`, a `CLASS` other than `fast-local` or a `BETA_CLASS` other than `<none>` (the legacy annotation overrides `CLASS`), a requested size unequal to `1Gi`, an access mode other than `ReadWriteOnce`, or no `WaitForFirstConsumer` event.

### Exercise 3: Attach a Pod and Verify End-to-End Dynamic Provisioning

**Goal:** Create a Pod named `dynamic-pod` (container `app`, image `busybox:1.36.1`) that mounts `dynamic-pvc` at `/data`, writes `Dynamically provisioned!` to `/data/message`, and sleeps. Verify that `dynamic-pvc` transitions to `Bound`, a dynamic PV is created with `storageClassName: fast-local` and `reclaimPolicy: Delete`, and container `app` in `dynamic-pod` reads back `/data/message`.

**Hint:** Wait for `pod/dynamic-pod` to become `Ready`, read `.spec.volumeName` from `dynamic-pvc` into a shell variable instead of guessing the PV name, inspect that PV, and run `sclab exec dynamic-pod -c app -- cat /data/message`.

<details>
<summary>Show solution</summary>

```bash
sclab create -f - <<'EOF' &&
apiVersion: v1
kind: Pod
metadata:
  name: dynamic-pod
spec:
  containers:
  - name: app
    image: busybox:1.36.1
    command: ['sh', '-c', 'echo "Dynamically provisioned!" > /data/message && sleep 3600']
    volumeMounts:
    - name: storage
      mountPath: /data
  volumes:
  - name: storage
    persistentVolumeClaim:
      claimName: dynamic-pvc
EOF
  sclab wait --for=condition=Ready pod/dynamic-pod --timeout=120s &&
  sclab get pvc dynamic-pvc &&
  pv=$(sclab get pvc dynamic-pvc -o jsonpath='{.spec.volumeName}') &&
  test -n "$pv" &&
  sclab get pv "$pv" &&
  sclab exec dynamic-pod -c app -- cat /data/message
```

</details>

**Check Exercise 3:** Inspect the PVC, its dynamically created PV, container `app`'s `/data` mount, and the file read back from container `app`:

```bash
sclab get pvc dynamic-pvc &&
  sclab get pv "$(sclab get pvc dynamic-pvc -o jsonpath='{.spec.volumeName}')" -o custom-columns='PV:.metadata.name,CLASS:.spec.storageClassName,RECLAIM:.spec.persistentVolumeReclaimPolicy,STATUS:.status.phase' &&
  sclab get pod dynamic-pod -o custom-columns='POD:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,PVC_VOL:.spec.volumes[?(@.persistentVolumeClaim.claimName=="dynamic-pvc")].name,APP_DATA_MOUNT:.spec.containers[?(@.name=="app")].volumeMounts[?(@.mountPath=="/data")].name' &&
  sclab exec dynamic-pod -c app -- cat /data/message
```

Expected output (with your generated PV name and age):

```text
NAME          STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS   VOLUMEATTRIBUTESCLASS   AGE
dynamic-pvc   Bound    pvc-f61dfb57-aba7-4922-b018-331212f45876   1Gi        RWO            fast-local     <unset>                 7s
PV                                         CLASS        RECLAIM   STATUS
pvc-f61dfb57-aba7-4922-b018-331212f45876   fast-local   Delete    Bound
POD           READY   PVC_VOL   APP_DATA_MOUNT
dynamic-pod   True    storage   storage
Dynamically provisioned!
```

A wrong answer shows `Pending` instead of `Bound`, `READY` other than `True`, `APP_DATA_MOUNT` empty (`<none>`) or not one of the names in `PVC_VOL` (meaning container `app` does not mount `dynamic-pvc` at `/data`), a PV without `fast-local` and `Delete`, or missing or wrong `/data/message` output.

### Exercise 4: Test Default StorageClass, Duplicate Defaults, and Explicit Opt-Out

**Goal:** In this isolated practice cluster:

1. Add `storageclass.kubernetes.io/is-default-class: "true"` to `fast-local` while `standard` is still marked default, and observe that `sclab get storageclass` shows `(default)` only on `fast-local` (the newer class) while custom-columns exposes both `"true"` annotations.
2. Create PVC `default-pvc` with `storageClassName` omitted and confirm it receives `fast-local`.
3. Create PVC `static-optout-pvc` with `storageClassName: ""` (and no legacy `volume.beta.kubernetes.io/storage-class` annotation) and confirm it stays classless (`""`) and `Pending`.
4. Run **Check Exercise 4 (during duplicate defaults)** while both classes are defaults to verify live default admission assigns `fast-local`. Then clear both the stable and legacy beta default annotations on `fast-local` back to `"false"` so `standard` is once again the only default StorageClass, and run **Check Exercise 4 (after restore)**.

**Hint:** Use `sclab patch storageclass fast-local -p ...` to toggle the annotation, and check both stable and beta default annotations across all StorageClasses before and after restoring the single default.

<details>
<summary>Show solution (Step 1: duplicate defaults and claims)</summary>

```bash
sclab patch storageclass fast-local -p '{"metadata":{"annotations":{"storageclass.kubernetes.io/is-default-class":"true"}}}' &&
  sclab get storageclass &&
  sclab get storageclass -o custom-columns='NAME:.metadata.name,DEFAULT:.metadata.annotations.storageclass\.kubernetes\.io/is-default-class,BETA_DEFAULT:.metadata.annotations.storageclass\.beta\.kubernetes\.io/is-default-class' &&
  sclab create -f - <<'EOF' &&
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: default-pvc
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 500Mi
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: static-optout-pvc
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 500Mi
  storageClassName: ""
EOF
  sclab get pvc default-pvc static-optout-pvc
```

</details>

**Check Exercise 4 (during duplicate defaults):** Show both default annotations on every StorageClass, the two PVCs (including the legacy PVC storage-class annotation), and which class server-side admission assigns to a fresh omitted-class PVC:

```bash
sclab get storageclass -o custom-columns='NAME:.metadata.name,DEFAULT:.metadata.annotations.storageclass\.kubernetes\.io/is-default-class,BETA_DEFAULT:.metadata.annotations.storageclass\.beta\.kubernetes\.io/is-default-class' &&
  sclab get pvc default-pvc static-optout-pvc -o custom-columns='NAME:.metadata.name,STATUS:.status.phase,STORAGECLASS:.spec.storageClassName,BETA_CLASS:.metadata.annotations.volume\.beta\.kubernetes\.io/storage-class' &&
  sclab create --dry-run=server -o jsonpath='{.metadata.name} -> {.spec.storageClassName}{"\n"}' -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: default-probe-pvc
spec:
  accessModes: [ReadWriteOnce]
  resources:
    requests:
      storage: 500Mi
EOF
```

Expected output:

```text
NAME         DEFAULT   BETA_DEFAULT
fast-local   true      <none>
standard     true      <none>
NAME                STATUS    STORAGECLASS   BETA_CLASS
default-pvc         Pending   fast-local     <none>
static-optout-pvc   Pending                  <none>
default-probe-pvc -> fast-local
```

A wrong answer shows only one StorageClass with `true`, `default-probe-pvc -> standard` instead of `fast-local`, `default-pvc` without `fast-local`, or `static-optout-pvc` with a non-empty `STORAGECLASS` or `BETA_CLASS` (expected `<none>`).

<details>
<summary>Show solution (Step 2: restore single default)</summary>

```bash
sclab patch storageclass fast-local -p '{"metadata":{"annotations":{"storageclass.kubernetes.io/is-default-class":"false","storageclass.beta.kubernetes.io/is-default-class":"false"}}}' &&
  sclab get storageclass
```

</details>

**Check Exercise 4 (after restore):** Re-run the same inspection to confirm only `standard` remains default and a fresh omitted-class PVC now receives `standard`:

```bash
sclab get storageclass -o custom-columns='NAME:.metadata.name,DEFAULT:.metadata.annotations.storageclass\.kubernetes\.io/is-default-class,BETA_DEFAULT:.metadata.annotations.storageclass\.beta\.kubernetes\.io/is-default-class' &&
  sclab get pvc default-pvc static-optout-pvc -o custom-columns='NAME:.metadata.name,STATUS:.status.phase,STORAGECLASS:.spec.storageClassName,BETA_CLASS:.metadata.annotations.volume\.beta\.kubernetes\.io/storage-class' &&
  sclab create --dry-run=server -o jsonpath='{.metadata.name} -> {.spec.storageClassName}{"\n"}' -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: default-probe-pvc
spec:
  accessModes: [ReadWriteOnce]
  resources:
    requests:
      storage: 500Mi
EOF
```

Expected output:

```text
NAME         DEFAULT   BETA_DEFAULT
fast-local   false     false
standard     true      <none>
NAME                STATUS    STORAGECLASS   BETA_CLASS
default-pvc         Pending   fast-local     <none>
static-optout-pvc   Pending                  <none>
default-probe-pvc -> standard
```

A wrong answer still shows `true` on `fast-local` under `DEFAULT` or `BETA_DEFAULT`, prints `default-probe-pvc -> fast-local` instead of `standard`, drops `fast-local` from `default-pvc`, or shows a non-empty `STORAGECLASS` or `BETA_CLASS` (expected `<none>`) on `static-optout-pvc`.

### Exercise 5: Diagnose a Broken StorageClass, Confirm Immutability, and Retain a Live PV

**Goal:**

1. Create a StorageClass named `bad-immediate-local` using `rancher.io/local-path` without specifying `volumeBindingMode` (so Kubernetes defaults it to `Immediate`).
2. Create PVC `broken-pvc` using `bad-immediate-local`, and diagnose the `ProvisioningFailed` error (`configuration error, no node was specified`) from PVC events and `local-path-provisioner` logs.
3. Attempt to patch `volumeBindingMode` on `bad-immediate-local` to `WaitForFirstConsumer` and confirm the API server rejects it as an immutable field.
4. Patch the dynamically created PV currently bound to `dynamic-pvc` to `persistentVolumeReclaimPolicy: Retain`, delete `dynamic-pod` and then `dynamic-pvc`, and verify the PV survives in phase `Released`.

**Hint:** Read the bound PV name from `dynamic-pvc` before deleting `dynamic-pvc`, and delete `dynamic-pod` before `dynamic-pvc` so the PVC protection **finalizer** (a deletion lock, `kubernetes.io/pvc-protection`, that keeps an in-use PVC in `Terminating` while a Pod still mounts it) does not block deletion.

<details>
<summary>Show solution</summary>

```bash
sclab create -f - <<'EOF' &&
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: bad-immediate-local
provisioner: rancher.io/local-path
reclaimPolicy: Delete
EOF
  sclab get storageclass bad-immediate-local &&
  sclab create -f - <<'EOF' &&
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: broken-pvc
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 1Gi
  storageClassName: bad-immediate-local
EOF
  pvc_uid=$(sclab get pvc broken-pvc -o jsonpath='{.metadata.uid}') &&
  test -n "$pvc_uid" &&
  for _ in $(seq 1 20); do
    sclab get events --field-selector "involvedObject.uid=$pvc_uid,reason=ProvisioningFailed" -o jsonpath='{.items[*].message}' | grep -q 'no node was specified' && break
    sleep 1
  done &&
  sclab get events --field-selector "involvedObject.uid=$pvc_uid,reason=ProvisioningFailed" -o jsonpath='{.items[*].message}' | grep -q 'no node was specified' &&
  sclab describe pvc broken-pvc &&
  sclab -n local-path-storage logs deploy/local-path-provisioner --all-pods=true --tail=20
```

Confirm that Kubernetes rejects an in-place change to the immutable `volumeBindingMode` field (this command is expected to fail with `field is immutable`):

```bash
sclab patch storageclass bad-immediate-local -p '{"volumeBindingMode":"WaitForFirstConsumer"}'
```

Protect the bound PV of `dynamic-pvc` with `Retain`, confirm the PV's reclaim policy changed before deleting anything, remove the Pod and PVC, and wait until the PV transitions to `Released` (if an earlier attempt already deleted `dynamic-pvc`, skip straight to **Check Exercise 5** below):

```bash
pv=$(sclab get pvc dynamic-pvc -o jsonpath='{.spec.volumeName}') &&
  test -n "$pv" &&
  sclab patch pv "$pv" -p '{"spec":{"persistentVolumeReclaimPolicy":"Retain"}}' &&
  [[ $(sclab get pv "$pv" -o jsonpath='{.spec.persistentVolumeReclaimPolicy}') == Retain ]] &&
  sclab delete pod dynamic-pod --ignore-not-found --timeout=60s &&
  sclab delete pvc dynamic-pvc --timeout=60s &&
  sclab wait --for='jsonpath={.status.phase}=Released' "pv/$pv" --timeout=60s &&
  sclab get pv "$pv"
```

</details>

**Check Exercise 5:** This check fails unless `bad-immediate-local` defaulted to `Immediate`, the current `broken-pvc` UID recorded the `no node was specified` `ProvisioningFailed` event, `dynamic-pod` and `dynamic-pvc` are gone (empty output without error from `--ignore-not-found -o name`), and the PV formerly bound to `sc-lab/dynamic-pvc` still exists with `Retain` and phase `Released`.

```bash
mode=$(sclab get storageclass bad-immediate-local -o jsonpath='{.volumeBindingMode}') &&
  pvc_uid=$(sclab get pvc broken-pvc -o jsonpath='{.metadata.uid}') &&
  [[ -n $pvc_uid ]] &&
  err=$(sclab get events --field-selector "involvedObject.uid=$pvc_uid,reason=ProvisioningFailed" -o jsonpath='{.items[*].message}') &&
  pod_gone=$(sclab get pod dynamic-pod --ignore-not-found -o name) &&
  pvc_gone=$(sclab get pvc dynamic-pvc --ignore-not-found -o name) &&
  [[ -z $pod_gone && -z $pvc_gone ]] &&
  pv=$(sclab get pv -o jsonpath='{range .items[?(@.spec.claimRef.name=="dynamic-pvc")]}{.spec.claimRef.namespace}/{.metadata.name}{"\n"}{end}' | sed -n 's|^sc-lab/||p') &&
  [[ -n $pv && $(printf '%s\n' "$pv" | wc -l) -eq 1 ]] &&
  pv_state=$(sclab get pv "$pv" -o jsonpath='{.spec.persistentVolumeReclaimPolicy}|{.status.phase}') &&
  [[ $mode == Immediate && $err == *"no node was specified"* && $pv_state == "Retain|Released" ]] &&
  echo "PASS Exercise 5: mode=$mode, ProvisioningFailed verified, PV $pv = $pv_state" || {
    echo "FAIL Exercise 5: mode=${mode:-?} uid=${pvc_uid:-?} pod=${pod_gone:-none} pvc=${pvc_gone:-none} pv=${pv:-none} pv_state=${pv_state:-?} err=${err:-none}" >&2
    false
  }
```

### Practice Drills

Run these four short CKA-style drills inside the same practice cluster before Cleanup. Each drill states its goal, hides its solution, and ends with a check.

#### Drill 1: Create a `Retain` Class with Delayed Binding

**Goal:** Create StorageClass `archive-retain` using `rancher.io/local-path`, `reclaimPolicy: Retain`, `volumeBindingMode: WaitForFirstConsumer`, and `allowVolumeExpansion: true`.

**Hint:** Set all four fields explicitly so Kubernetes does not default `reclaimPolicy` to `Delete` or `volumeBindingMode` to `Immediate`.

<details>
<summary>Show solution</summary>

```bash
sclab create -f - <<'EOF'
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: archive-retain
provisioner: rancher.io/local-path
reclaimPolicy: Retain
volumeBindingMode: WaitForFirstConsumer
allowVolumeExpansion: true
EOF
```

</details>

```bash
got=$(sclab get storageclass archive-retain -o jsonpath='{.provisioner}|{.reclaimPolicy}|{.volumeBindingMode}|{.allowVolumeExpansion}') &&
  [[ $got == "rancher.io/local-path|Retain|WaitForFirstConsumer|true" ]] &&
  echo "PASS Drill 1: archive-retain = $got" || {
    echo "FAIL Drill 1: got '${got:-missing}'" >&2
    false
  }
```

#### Drill 2: Request a PVC Against `archive-retain` and Verify Delayed Binding

**Goal:** Create PVC `drill-data-pvc` requesting `2Gi` (`ReadWriteOnce`) from `archive-retain` and verify it records `WaitForFirstConsumer`.

**Hint:** Poll for the `WaitForFirstConsumer` event on `drill-data-pvc` after `sclab create`.

<details>
<summary>Show solution</summary>

```bash
sclab create -f - <<'EOF' &&
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: drill-data-pvc
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 2Gi
  storageClassName: archive-retain
EOF
  pvc_uid=$(sclab get pvc drill-data-pvc -o jsonpath='{.metadata.uid}') &&
  test -n "$pvc_uid" &&
  for _ in $(seq 1 15); do
    sclab get events --field-selector "involvedObject.uid=$pvc_uid,reason=WaitForFirstConsumer" -o name | grep -q . && break
    sleep 1
  done &&
  sclab get events --field-selector "involvedObject.uid=$pvc_uid,reason=WaitForFirstConsumer" -o name | grep -q .
```

</details>

**Check Drill 2:** Inspect `drill-data-pvc` and its UID-scoped `WaitForFirstConsumer` event, and confirm by eye that `REQUEST` matches `2Gi` (equivalent quantities such as `2048Mi` are valid):

```bash
pvc_uid=$(sclab get pvc drill-data-pvc -o jsonpath='{.metadata.uid}') &&
  sclab get pvc drill-data-pvc -o custom-columns='NAME:.metadata.name,STATUS:.status.phase,CLASS:.spec.storageClassName,BETA_CLASS:.metadata.annotations.volume\.beta\.kubernetes\.io/storage-class,REQUEST:.spec.resources.requests.storage,MODES:.spec.accessModes[*],VOLUME:.spec.volumeName' &&
  sclab get events --field-selector "involvedObject.uid=${pvc_uid:?missing PVC UID},reason=WaitForFirstConsumer" -o custom-columns='REASON:.reason,MESSAGE:.message'
```

Expected output:

```text
NAME             STATUS    CLASS            BETA_CLASS   REQUEST   MODES           VOLUME
drill-data-pvc   Pending   archive-retain   <none>       2Gi       ReadWriteOnce   <none>
REASON                 MESSAGE
WaitForFirstConsumer   waiting for first consumer to be created before binding
```

A wrong answer shows `Bound` or a non-empty `VOLUME`, a `CLASS` other than `archive-retain` or a `BETA_CLASS` other than `<none>` (the legacy annotation overrides `CLASS`), a requested size unequal to `2Gi`, an access mode other than `ReadWriteOnce`, or no `WaitForFirstConsumer` event.

#### Drill 3: Mutate `allowVolumeExpansion` In Place on an Existing StorageClass

**Goal:** Create StorageClass `expand-toggle` with `allowVolumeExpansion: false`, run the before-patch check to confirm it starts disabled, then patch `expand-toggle` in place to `allowVolumeExpansion: true` and run the after-patch check to prove `allowVolumeExpansion` is mutable on a live StorageClass.

**Hint:** Use `sclab patch storageclass expand-toggle -p '{"allowVolumeExpansion":true}'` after running the before-patch check.

<details>
<summary>Show solution (Step 1: create with expansion disabled)</summary>

```bash
sclab create -f - <<'EOF'
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: expand-toggle
provisioner: rancher.io/local-path
reclaimPolicy: Delete
volumeBindingMode: WaitForFirstConsumer
allowVolumeExpansion: false
EOF
```

</details>

**Check Drill 3 (before patch):** Show `expand-toggle`, its `UID`, and its policy fields before patching:

```bash
sclab get storageclass expand-toggle -o custom-columns='NAME:.metadata.name,UID:.metadata.uid,PROVISIONER:.provisioner,RECLAIM:.reclaimPolicy,BINDING:.volumeBindingMode,EXPANSION:.allowVolumeExpansion'
```

Expected output (note the `UID` printed for your cluster):

```text
NAME            UID                                    PROVISIONER             RECLAIM   BINDING                EXPANSION
expand-toggle   <same-uid-before-and-after>            rancher.io/local-path   Delete    WaitForFirstConsumer   false
```

A wrong answer is missing `expand-toggle`, differs in any policy column, or already shows `true` under `EXPANSION`.

<details>
<summary>Show solution (Step 2: patch expansion to true in place)</summary>

```bash
sclab patch storageclass expand-toggle -p '{"allowVolumeExpansion":true}'
```

</details>

**Check Drill 3 (after patch):** Re-run the query and compare both `EXPANSION` and `UID` with the before-patch output:

```bash
sclab get storageclass expand-toggle -o custom-columns='NAME:.metadata.name,UID:.metadata.uid,PROVISIONER:.provisioner,RECLAIM:.reclaimPolicy,BINDING:.volumeBindingMode,EXPANSION:.allowVolumeExpansion'
```

Expected output (same `UID` as before, with `EXPANSION` now `true`):

```text
NAME            UID                                    PROVISIONER             RECLAIM   BINDING                EXPANSION
expand-toggle   <same-uid-before-and-after>            rancher.io/local-path   Delete    WaitForFirstConsumer   true
```

A wrong answer still shows `false` under `EXPANSION`, or shows a different `UID` than before (meaning the class was deleted and recreated instead of patched in place).

#### Drill 4: Verify a PVC with `spec.selector` Does Not Dynamically Provision

**Goal:** Create PVC `selector-pvc` referencing `bad-immediate-local` (which uses `Immediate` binding) with a `spec.selector.matchLabels` requirement (`tier: gold`), and verify that Kubernetes does not dynamically provision a PV for a PVC that specifies a selector.

**Hint:** A StorageClass with `Immediate` binding evaluates binding as soon as the PVC is created. Check `sclab describe pvc selector-pvc` after creation to confirm it stays `Pending` with no bound PV and an event explaining why binding/provisioning cannot proceed.

<details>
<summary>Show solution</summary>

```bash
sclab create -f - <<'EOF' &&
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: selector-pvc
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 1Gi
  storageClassName: bad-immediate-local
  selector:
    matchLabels:
      tier: gold
EOF
  pvc_uid=$(sclab get pvc selector-pvc -o jsonpath='{.metadata.uid}') &&
  test -n "$pvc_uid" &&
  for _ in $(seq 1 20); do
    sclab get events --field-selector "involvedObject.uid=$pvc_uid,reason=ProvisioningFailed" -o jsonpath='{.items[*].message}' | grep -q 'Selector is not supported' && break
    sleep 1
  done &&
  sclab get events --field-selector "involvedObject.uid=$pvc_uid,reason=ProvisioningFailed" -o jsonpath='{.items[*].message}' | grep -q 'Selector is not supported' &&
  sclab describe pvc selector-pvc
```

</details>

```bash
pvc_uid=$(sclab get pvc selector-pvc -o jsonpath='{.metadata.uid}') &&
  phase=$(sclab get pvc selector-pvc -o jsonpath='{.status.phase}') &&
  sc=$(sclab get pvc selector-pvc -o jsonpath='{.spec.storageClassName}') &&
  tier=$(sclab get pvc selector-pvc -o jsonpath='{.spec.selector.matchLabels.tier}') &&
  vol=$(sclab get pvc selector-pvc -o jsonpath='{.spec.volumeName}') &&
  [[ -n $pvc_uid ]] &&
  msgs=$(sclab get events --field-selector "involvedObject.uid=$pvc_uid,reason=ProvisioningFailed" -o jsonpath='{.items[*].message}') &&
  [[ $phase == Pending && $sc == bad-immediate-local && $tier == gold && -z $vol && $msgs == *"Selector is not supported"* ]] &&
  echo "PASS Drill 4: selector-pvc stayed Pending without dynamic PV ($msgs)" || {
    echo "FAIL Drill 4: uid=${pvc_uid:-?} phase=${phase:-?} sc=${sc:-?} tier=${tier:-?} vol=${vol:-empty} msgs=${msgs:-none}" >&2
    false
  }
```

### Quick Concept Checks

#### Card A — Kubernetes creates the cloud disk itself when no provisioner is running.

<details>
<summary>Reveal the failure layer and next action</summary>

**False. Failure layer:** the API server records the PVC, but a matching external provisioner must call the storage backend; without one, the PVC remains `Pending` (showing `WaitForFirstConsumer` before Pod scheduling or `ExternalProvisioning` afterward). **Next action:** describe the PVC, inspect the StorageClass `provisioner` field, and search all namespaces for the controller Pod.

</details>

#### Card B — `volumeBindingMode: Immediate` is safe for a zonal disk because the scheduler can move the volume later.

<details>
<summary>Reveal the failure layer and next action</summary>

**False. Failure layer:** `Immediate` provisions the disk before Pod scheduling and writes the chosen zone into `pv.spec.nodeAffinity`; the scheduler cannot relocate an existing disk, so a Pod constrained to another zone stays `Pending` with `FailedScheduling`. **Next action:** compare PV `nodeAffinity` with Pod constraints and create a `WaitForFirstConsumer` class for future claims.

</details>

#### Card C — A missing provisioner means the API server rejected the PVC.

<details>
<summary>Reveal the failure layer and next action</summary>

**False. Failure layer:** the API server accepts the PVC object even when no controller watches its StorageClass `provisioner`; provisioning fails or stalls asynchronously afterward. **Next action:** check PVC events, the StorageClass `provisioner` string, and `kubectl get pods -A`.

</details>

#### Card D — Patching `volumeBindingMode` on an existing StorageClass moves an already-provisioned PV to the Pod's zone.

<details>
<summary>Reveal the failure layer and next action</summary>

**False. Failure layer:** `volumeBindingMode` is immutable on an existing StorageClass (the API server rejects the patch), and creating a new StorageClass never relocates an existing PV. **Next action:** place the Pod in the PV's zone, or create a new PVC in the desired zone and migrate the data.

</details>

**Success Criteria:** Confirm each result from cluster state before running Cleanup:

- [ ] `fast-local` created with `rancher.io/local-path`, `Delete`, `WaitForFirstConsumer`, and `allowVolumeExpansion: true`.
- [ ] `dynamic-pvc` stayed `Pending` with a `WaitForFirstConsumer` event until `dynamic-pod` was created.
- [ ] `dynamic-pod` triggered dynamic PV creation and read back `Dynamically provisioned!`.
- [ ] Duplicate default behavior, `storageClassName: ""` opt-out, and clean single-default restoration verified.
- [ ] `bad-immediate-local` failure diagnosed (`no node was specified`), `volumeBindingMode` immutability confirmed, and live PV retained in `Released` phase after PVC deletion.
- [ ] All four Practice Drills passed before Cleanup.

### Cleanup

Remove only what Setup created: this run's `kind` cluster (which deletes every namespace, Pod, PVC, PV, and StorageClass created during the lab) and its private directory under `/tmp`. The function refuses to run unless this session created the cluster, `$SCLAB_CLUSTER` matches `$SCLAB_DIR`, Docker still answers from the daemon ID in `$SCLAB_DIR/docker-id`, and the cluster's node container ID(s) match `$SCLAB_DIR/cluster-node-id`.

```bash
sclab_cleanup() {
  local clusters daemon recorded nodes live_nodes extra
  [[ -n ${SCLAB_CREATED:-} && -n ${SCLAB_CLUSTER:-} && $SCLAB_CREATED == "$SCLAB_CLUSTER" && -d ${SCLAB_DIR:-} && -n ${SCLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $SCLAB_DIR =~ ^/tmp/cka-sclab\.[[:alnum:]]{8}$ ||
    $SCLAB_CREATED != "cka-sclab-$(printf %s "${SCLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$SCLAB_DIR and $SCLAB_CREATED are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"${SCLAB_DIR:?run the Setup block first}/docker-id") || [[ -z $recorded || $recorded != "$SCLAB_DOCKER_ID" ]]; then
    echo "The daemon record $SCLAB_DIR/docker-id is missing or differs from SCLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! nodes=$(<"${SCLAB_DIR:?run the Setup block first}/cluster-node-id") || [[ -z $nodes ]]; then
    echo "Missing creation record $SCLAB_DIR/cluster-node-id; refusing to delete $SCLAB_CREATED. Remove only the private directory if this run did not create the cluster." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run sclab_cleanup again." >&2; return 1
  fi
  if ! live_nodes=$(docker ps -aq --no-trunc --filter "label=io.x-k8s.kind.cluster=${SCLAB_CREATED:?this lesson created no cluster}"); then
    echo "Cannot inspect Docker containers for $SCLAB_CREATED; nothing removed." >&2; return 1
  fi
  live_nodes=$(printf '%s\n' "$live_nodes" | LC_ALL=C sort)
  if [[ -n $live_nodes && $live_nodes != "$nodes" ]]; then
    echo "Containers for $SCLAB_CREATED ($live_nodes) do not match the creation record ($nodes); refusing to delete." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "${SCLAB_CREATED:?this lesson created no cluster}" --kubeconfig "${SCLAB_DIR:?run the Setup block first}/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $SCLAB_DIR until deletion of $SCLAB_CREATED is confirmed." >&2; return 1
  fi
  if grep -qx -- "$SCLAB_CREATED" <<<"$clusters"; then
    echo "kind still lists $SCLAB_CREATED; run sclab_cleanup again." >&2; return 1
  fi
  rm -rf -- "${SCLAB_DIR:?run the Setup block first}/cache" &&
    rm -f -- "${SCLAB_DIR:?run the Setup block first}/kubeconfig" &&
    if ! extra=$(find "${SCLAB_DIR:?run the Setup block first}" -mindepth 1 -maxdepth 1 ! -name docker-id ! -name cluster-node-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $SCLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "${SCLAB_DIR:?run the Setup block first}/docker-id" "${SCLAB_DIR:?run the Setup block first}/cluster-node-id" && rmdir -- "${SCLAB_DIR:?run the Setup block first}" || { printf '%s\n' "$recorded" > "${SCLAB_DIR:?run the Setup block first}/docker-id"; printf '%s\n' "$nodes" > "${SCLAB_DIR:?run the Setup block first}/cluster-node-id"; false; } || return
  echo "Removed kind cluster $SCLAB_CREATED and $SCLAB_DIR."
  unset SCLAB_READY SCLAB_CREATED SCLAB_CLUSTER SCLAB_DIR SCLAB_DOCKER_ID SCLAB_NODE_ID sclab_minor sclab_kind_ver
  unset -f sclab sclab_drop_incomplete
}
if ! sclab_cleanup; then
  echo "sclab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
  false
fi
```

If you lose the Bash session before running Cleanup, recover in a new shell with the `SCLAB_DIR=...`, `SCLAB_CLUSTER=...`, and `SCLAB_DOCKER_ID=...` lines Setup printed (or list `/tmp/cka-sclab.*`, derive `SCLAB_CLUSTER` as `cka-sclab-` plus the directory suffix in lower case, and read `SCLAB_DOCKER_ID=$(<"$SCLAB_DIR/docker-id")`). Check whether `$SCLAB_DIR/cluster-node-id` exists:

- **If `$SCLAB_DIR/cluster-node-id` is present** (Setup recorded the node container ID(s) it created), set `SCLAB_CREATED=$SCLAB_CLUSTER` and run the Cleanup block above; Cleanup verifies both `$SCLAB_DIR/docker-id` and `$SCLAB_DIR/cluster-node-id` against Docker before deleting `$SCLAB_CREATED`.
- **If `$SCLAB_DIR/cluster-node-id` is absent** (Setup failed before confirming creation, such as on a name collision), do **not** run `kind delete cluster` from this recovery path because any listed `$SCLAB_CLUSTER` may be a pre-existing cluster. Identify cluster ownership separately, and limit lab recovery to removing the incomplete private directory `$SCLAB_DIR` on the daemon recorded in `$SCLAB_DOCKER_ID`.

---

## Sources

- [Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/)
- [Dynamic Volume Provisioning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/dynamic-provisioning/)
- [Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/)
- [Volume Types (`local` and `hostPath`)](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#local)
- [Change the default StorageClass](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/change-default-storage-class/)
- [Volume Attributes Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-attributes-classes/)
- [Deprecated API Migration Guide](https://v1-37.docs.kubernetes.io/docs/reference/using-api/deprecation-guide/#storage-resources-v122)
- [Kubernetes source (`v1.37.0`) — StorageClass defaults, validation, PVC class helpers, resize admission, volume binding, printers, core PVC status types, events, and kubectl sorter](https://github.com/kubernetes/kubernetes/tree/v1.37.0)
- [Kubernetes CSI — external-provisioner](https://kubernetes-csi.github.io/docs/external-provisioner.html)
- [Kubernetes CSI — external-resizer](https://kubernetes-csi.github.io/docs/external-resizer.html)
- [AWS EBS CSI Driver — Parameters](https://github.com/kubernetes-sigs/aws-ebs-csi-driver/blob/master/docs/parameters.md) and [controller.go](https://github.com/kubernetes-sigs/aws-ebs-csi-driver/blob/master/pkg/driver/controller.go)
- [GKE — Persistent Disk CSI Driver](https://cloud.google.com/kubernetes-engine/docs/how-to/persistent-volumes/gce-pd-csi-driver), [GCP PD CSI parameters.go](https://github.com/kubernetes-sigs/gcp-compute-persistent-disk-csi-driver/blob/master/pkg/parameters/parameters.go), and [controller.go](https://github.com/kubernetes-sigs/gcp-compute-persistent-disk-csi-driver/blob/master/pkg/gce-pd-csi-driver/controller.go)
- [Azure Disk CSI Driver — Parameters](https://github.com/kubernetes-sigs/azuredisk-csi-driver/blob/master/docs/driver-parameters.md) and [azure_disk_utils.go](https://github.com/kubernetes-sigs/azuredisk-csi-driver/blob/master/pkg/azureutils/azure_disk_utils.go)
- [Rancher local-path-provisioner](https://github.com/rancher/local-path-provisioner) and [provisioner.go](https://github.com/rancher/local-path-provisioner/blob/master/provisioner.go)
- [minikube — Persistent Volumes](https://minikube.sigs.k8s.io/docs/handbook/persistent_volumes/), [storageclass.yaml](https://github.com/kubernetes/minikube/blob/master/deploy/addons/storageclass/storageclass.yaml), and [local-path tutorial](https://minikube.sigs.k8s.io/docs/tutorials/local_path_provisioner/)

## Learner check

> The Kubernetes API server accepts `allowVolumeExpansion: true` on any `StorageClass` without checking whether the provisioner supports resizing, even though `rancher.io/local-path` creates node-local volumes that Kubernetes does not expand.

Why should you verify expansion behavior on your cluster instead of trusting `allowVolumeExpansion: true` alone? Why is `.status.allocatedResources.storage` alone not proof that the backend disk grew, and which PV, PVC, and mounted-filesystem observations confirm that both backend and filesystem expansion completed?

## Next Module

Continue to [Module 4.4: Volume Snapshots & Cloning](../module-4.4-snapshots/) to learn about backup and data protection features for Kubernetes storage.
