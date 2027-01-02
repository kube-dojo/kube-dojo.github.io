---
title: "Module 4.5: Storage Troubleshooting"
slug: k8s/cka/part4-storage/module-4.5-troubleshooting
revision_pending: false
sidebar:
  order: 6
lab:
  id: cka-4.5-troubleshooting
  url: https://killercoda.com/kubedojo/scenario/cka-4.5-troubleshooting
  duration: "40 min"
  difficulty: advanced
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - Diagnosing and fixing storage issues
>
> **Time to Complete**: 35-45 minutes
>
> **Prerequisites**: [Module 4.1](../module-4.1-volumes/), [Module 4.2](../module-4.2-pv-pvc/), [Module 4.3](../module-4.3-storageclasses/), and [Module 4.4](../module-4.4-snapshots/)

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Diagnose** storage failures systematically across `PersistentVolumeClaim` (`PVC`) Pending, mount and attach errors, capacity and quota rejections, and permission denied symptoms on Kubernetes {{exam-version cka}}.
- **Trace** the storage pipeline from Pod to PVC, `StorageClass`, provisioner, `PersistentVolume` (`PV`), node attachment, and container filesystem mount.
- **Fix** common storage issues by choosing the least destructive correction for binding, access mode, quota, and ownership problems.
- **Design** a storage troubleshooting checklist that works in CKA exam scenarios and production incident response.

---

## Why This Module Matters

Consider a routine Deployment rollout where new Pods stay in `ContainerCreating` while the remaining replicas continue serving stale data. The container image is healthy, probes are ordinary, and the scheduler placed the Pods on nodes, yet the workload cannot open its data directory. Lesson advice. Restarting Pods repeatedly is noise when the break sits outside the application process, somewhere in the contract among the claim, the volume, the storage driver, the node, and the filesystem view inside the container.

Storage troubleshooting matters because Kubernetes splits storage responsibilities across several components:

- **kube-scheduler** places a Pod onto a node and checks whether referenced PVCs exist and can satisfy node topology constraints ([Volume binding mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)).
- **PersistentVolume controller** (inside `kube-controller-manager`) binds PVCs to matching PVs and triggers dynamic provisioning ([Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#binding)).
- **External provisioner** (such as a Container Storage Interface, or CSI, `external-provisioner` sidecar) creates the backing volume when dynamic provisioning is requested ([Dynamic Volume Provisioning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/dynamic-provisioning/#enabling-dynamic-provisioning), [external-provisioner](https://github.com/kubernetes-csi/external-provisioner)).
- **Attach/Detach controller** and CSI `external-attacher` coordinate attaching block volumes to nodes through `VolumeAttachment` objects ([VolumeAttachment API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/volume-attachment-v1/#VolumeAttachment), [external-attacher](https://github.com/kubernetes-csi/external-attacher)).
- **kubelet** (together with a CSI node plugin, when CSI is used) formats and mounts the volume into the container's filesystem ([Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#how-volumes-work)).

Because each layer owns a separate handoff, a visible symptom such as `Pending`, `FailedMount`, or `Permission denied` rarely names the root cause on its own.

Lesson advice. The CKA exam rewards engineers who narrow the broken layer quickly without damaging state. In production, the same discipline prevents risky shortcuts such as deleting a PVC before reading its reclaim policy or force-deleting a Pod before proving that the old node stopped writing to a `ReadWriteOnce` volume. Treat the Pod event as the first witness, the PVC and PV as the paper trail, the `StorageClass` as the policy record, and CSI driver logs as the specialist interview you open after earlier evidence points to the driver.

---

## Start With the Storage Failure Model

Kubernetes storage is easiest to debug as a pipeline from consumer to supplier. A Pod references a PVC by name inside the Pod's own namespace ([Claims As Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#claims-as-volumes)). The PVC requests capacity, access modes, and a `StorageClass`. The `StorageClass` names a provisioner and binding mode. The PV represents the backing storage resource, and the kubelet mounts that volume into the container.

Use this diagnostic path before running commands. Lesson advice. Start from the Pod and walk down the chain until one layer shows the break, instead of jumping straight to CSI logs.

```text
┌─────────────────────────────────────────────────────────────────────┐
│                    Storage Troubleshooting Path                      │
│                                                                      │
│   Pod Issue                                                          │
│       │                                                              │
│       ▼                                                              │
│   1. kubectl describe pod POD_NAME -n NAMESPACE_NAME                 │
│      └─► Check Events section                                        │
│      └─► Separate FailedScheduling, FailedAttachVolume, FailedMount  │
│          │                                                           │
│          ▼                                                           │
│   2. kubectl get pvc PVC_NAME -n NAMESPACE_NAME                      │
│      └─► Is STATUS "Bound"?                                          │
│      └─► If "Pending", run kubectl describe pvc                      │
│          │                                                           │
│          ▼                                                           │
│   3. kubectl get pv                                                  │
│      └─► Does a compatible PV exist?                                 │
│      └─► Check STATUS (Available, Bound, Released, Failed) & Reclaim │
│          │                                                           │
│          ▼                                                           │
│   4. kubectl get sc STORAGECLASS_NAME                                │
│      └─► Does the StorageClass exist?                                │
│      └─► Check provisioner, volumeBindingMode, allowVolumeExpansion  │
│          │                                                           │
│          ▼                                                           │
│   5. Check CSI or provisioner driver (when events point there)       │
│      └─► Check CSIDriver / CSINode / VolumeAttachment                │
│      └─► Inspect controller and node plugin pod logs                 │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

Reading from consumer to supplier saves time. If a Pod references a missing claim name, the PV and `StorageClass` can be healthy and still unrelated. If a PVC is unbound because its `StorageClass` does not exist, node mount logs are a distraction. If the PVC is `Bound` and the Pod emits `FailedMount`, the control-plane binding step succeeded and the fault sits at node attach, mount, host path validation, or driver setup.

The read-only command groups below are **syntax** templates with uppercase placeholders. Replace each placeholder with names from your cluster; none of these commands changes cluster state.

**Syntax — Pod inspection** ([kubectl describe](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_describe/), [kubectl logs](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/)):

```bash
kubectl describe pod POD_NAME -n NAMESPACE_NAME
kubectl get pod POD_NAME -n NAMESPACE_NAME -o yaml
kubectl logs POD_NAME -n NAMESPACE_NAME
```

`kubectl describe pod` displays Pod state and recent events in one view ([kubectl describe](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_describe/)), including scheduling and startup diagnostics ([Debug Pods](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-pods/)) alongside controller attach and mount events. `kubectl logs` is useful after a container starts ([Debug Running Pods](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/)); while a Pod remains in `Pending` or `ContainerCreating`, events usually carry the diagnostic message.

**Syntax — PVC inspection** ([kubectl get](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_get/#synopsis)):

```bash
kubectl get pvc -n NAMESPACE_NAME
kubectl describe pvc PVC_NAME -n NAMESPACE_NAME
kubectl get pvc PVC_NAME -n NAMESPACE_NAME -o yaml
```

A `Bound` PVC means the control plane matched or provisioned a PV, while `Pending` means binding has not completed yet ([Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#binding)). The YAML view shows exact `storageClassName`, `accessModes`, `resources.requests.storage`, annotations, finalizers, and conditions.

**Syntax — PV inspection** (PVs are cluster-scoped, so `-n` is not used):

```bash
kubectl get pv
kubectl describe pv PV_NAME
kubectl get pv PV_NAME -o yaml
```

A PV outlives a deleted PVC when its reclaim policy is `Retain`, moving into `Released` rather than `Available` ([Reclaiming](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#reclaiming)). A `Released` PV still holds `spec.claimRef` pointing to the old claim and will not automatically bind to a new claim.

**Syntax — StorageClass inspection** (`StorageClass` objects are cluster-scoped):

```bash
kubectl get sc
kubectl describe sc STORAGECLASS_NAME
kubectl get sc STORAGECLASS_NAME -o yaml
```

The `StorageClass` records the `provisioner`, `reclaimPolicy`, `volumeBindingMode`, `allowVolumeExpansion`, and backend `parameters` ([StorageClass objects](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#storageclass-objects)).

**Syntax — Events** ([kubectl events](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_events/), [`events.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/events/events.go)):

```bash
kubectl events -n NAMESPACE_NAME
kubectl events -n NAMESPACE_NAME --for pvc/PVC_NAME
kubectl events -n NAMESPACE_NAME --for pod/POD_NAME
```

`kubectl events` orders events chronologically using `series.lastObservedTime`, `lastTimestamp`, or `eventTime` as available (unlike sorting `kubectl get events` only by legacy `.lastTimestamp`, which can miss newer recorder events), and `--for TYPE/NAME` filters by both object kind and name so a Pod and PVC sharing a name are not mixed together. Namespace events are short-lived breadcrumbs rather than a permanent audit log, so inspect them while the failure is active. Lesson advice. Read both `Reason` and `Message` because a generic reason such as `FailedMount` or `ProvisioningFailed` often carries the specific failing object or backend error inside the message.

**Syntax — CSI driver inspection** ([CSIDriver API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-driver-v1/#CSIDriver), [CSINode API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-node-v1/#CSINode)):

```bash
kubectl get csidrivers
kubectl get csinode
kubectl get volumeattachment
kubectl get pods -n CSI_NAMESPACE
kubectl logs -n CSI_NAMESPACE CSI_POD_NAME -c CONTAINER_NAME
```

Inspect CSI pods and logs when events mention external provisioning, driver registration, volume attachment, or backend API errors. Driver namespaces vary by distribution (`kube-system` is common, while some provisioners run in dedicated namespaces such as `local-path-storage`).

**Pause and predict:** a Pod is stuck in `ContainerCreating`, and the PVC it references is already `Bound`. What has already completed for that claim, and what should you inspect next?

<details>
<summary>Reveal the prediction</summary>

Claim binding is complete for that PVC (whether matched statically or provisioned dynamically, [Binding](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#binding)), so editing the PVC will not unblock the Pod. Inspect `kubectl describe pod POD_NAME -n NAMESPACE_NAME` next to see whether `ContainerCreating` is caused by a downstream storage error (attach, mount, or host-path check) or an unrelated startup issue such as image pull or sandbox network setup ([Pod phase](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase)).

</details>

---

## Diagnose PVC Binding Problems

A PVC in `Pending` state means Kubernetes has not bound the claim to a PV yet. `Pending` is a status, not a root cause: it can indicate a hard failure (such as a missing `StorageClass` or incompatible static PVs) or normal waiting (such as `WaitForFirstConsumer` delayed binding).

### 1. Missing StorageClass

When a PVC names a `StorageClass` that does not exist and no compatible static PV matches it, the PersistentVolume controller attempts dynamic provisioning and emits a `Warning` event with reason `ProvisioningFailed` ([`pv_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L1568-L1576)):

```text
Events:
  Type     Reason              Age   From                         Message
  ----     ------              ----  ----                         -------
  Warning  ProvisioningFailed  1s    persistentvolume-controller  storageclass.storage.k8s.io "nonexistent-class" not found
```

List existing classes with `kubectl get sc`. After creation, a PVC's `spec` is largely immutable ([`ValidatePersistentVolumeClaimUpdate`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L2566-L2612)):

- You **cannot** change an explicit `spec.storageClassName`, `spec.accessModes`, or `spec.selector` in place on an existing PVC; the API server rejects the update as forbidden.
- On a **`Bound`** claim, you **can** request a storage resize in `spec.resources.requests.storage` and update `spec.volumeAttributesClassName` (for modifying mutable volume performance attributes such as IOPS or throughput on supporting CSI drivers, [Volume Attributes Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-attributes-classes/)). On an **unbound** claim whose `spec.storageClassName` was left unset (`nil`), Kubernetes can assign a class in place — including through [retroactive default StorageClass assignment](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#retroactive-default-storageclass-assignment) when a cluster default is later configured.
- Setting `spec.storageClassName: ""` explicitly opts out of the default `StorageClass` so the claim binds to an unclassed static PV instead of being retroactively updated ([Retroactive default StorageClass assignment](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#retroactive-default-storageclass-assignment)).

For an unbound claim with the wrong explicit `storageClassName`, rule out binding or provisioning in flight first — check both `spec.volumeName` on the PVC and `spec.claimRef` on existing PVs (`Pending` alone does not guarantee no PV already references the claim's UID). Preserve the volume if ownership or data is uncertain; otherwise delete the Pending PVC and recreate it with a valid class.

```yaml
# Replacement PVC template (reference manifest)
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: PVC_NAME
  namespace: NAMESPACE_NAME
spec:
  accessModes: [ReadWriteOnce]
  resources:
    requests:
      storage: 1Gi
  storageClassName: STORAGECLASS_NAME
```

### 2. Delayed Binding (`WaitForFirstConsumer`)

A `StorageClass` uses `volumeBindingMode: Immediate` when unset, which provisions a volume as soon as the PVC is created ([Volume binding mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)). When `volumeBindingMode` is `WaitForFirstConsumer`, Kubernetes keeps the PVC `Pending` until the scheduler selects a candidate node for a consuming Pod, then starts binding or provisioning and waits in `PreBind` before scheduling completes (an explicitly prebound PV can bind earlier) ([`volume_binding.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumebinding/volume_binding.go)).

In that case, `kubectl describe pvc` emits a `Normal` event (`WaitForFirstConsumer` with message `waiting for first consumer to be created before binding`, or `WaitForPodScheduled` if a Pod exists but cannot schedule) ([`pv_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L305-L325)).

**Syntax — Check binding mode**:

```bash
kubectl get sc STORAGECLASS_NAME -o jsonpath='{.volumeBindingMode}{"\n"}'
```

If a `WaitForFirstConsumer` PVC stays `Pending` after you create a Pod, inspect the Pod's scheduling events (`kubectl describe pod POD_NAME -n NAMESPACE_NAME`). Node selectors, taints, resource pressure, or topology constraints can prevent scheduling and keep the PVC waiting.

### 3. Static Binding Mismatches (`FailedBinding`)

When a classless PVC (`storageClassName: ""` or unset with no default class) finds no compatible static PV, the controller emits `FailedBinding` ([`pv_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L382)) — whereas a PVC naming a `kubernetes.io/no-provisioner` class emits `ProvisioningFailed` under `Immediate` binding or waits on a consumer under `WaitForFirstConsumer`:

```text
Events:
  Type    Reason         Message
  ----    ------         -------
  Normal  FailedBinding  no persistent volumes available for this claim and no storage class is set
```

For ordinary unreserved matching, a PV binds to a PVC when all of these criteria align ([Binding](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#binding), [`pv_helpers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/component-helpers/storage/volume/pv_helpers.go)):

- **Phase, reservation, and deletion state**: the PV is `Available` (not `Bound`, `Released`, or `Failed`), has no `deletionTimestamp`, and has no `spec.claimRef` pointing to another claim (a prebound PV already reserved to the exact same claim can finish binding).
- **Capacity**: the PV's capacity is at least the PVC's requested storage.
- **Access modes**: the PV supports every access mode the PVC requests.
- **StorageClassName and VolumeAttributesClassName**: `spec.storageClassName` matches (both unset/`""` or the exact same string), and any requested `spec.volumeAttributesClassName` matches the PV.
- **VolumeMode and Selector**: `volumeMode` (`Filesystem` or `Block`) matches, and any PVC `spec.selector` matches the PV's labels (unless the PVC explicitly targets a specific PV by `spec.volumeName`, which bypasses label selectors).

**Syntax — Compare PVC and PV fields**:

```bash
kubectl get pvc PVC_NAME -n NAMESPACE_NAME -o jsonpath='{.spec.storageClassName} {.spec.accessModes[*]} {.spec.resources.requests.storage}{"\n"}'
kubectl get pv PV_NAME -o jsonpath='{.status.phase} {.spec.storageClassName} {.spec.accessModes[*]} {.spec.capacity.storage}{"\n"}'
```

Access modes describe backend capabilities used during PV/PVC matching rather than enforcing read-only behavior on their own ([Access Modes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes)); set `readOnly: true` on the Pod's `volumeMount` or `persistentVolumeClaim` and configure backend controls when data must not be writable:

| Access Mode | Abbreviation | Capability Meaning in Kubernetes {{exam-version cka}} |
|-------------|--------------|-------------------------------------------------------|
| `ReadWriteOnce` | `RWO` | Read-write mount by a **single node**. Multiple Pods running on that **same node** can read and write the volume simultaneously. |
| `ReadOnlyMany` | `ROX` | Declares multi-node read-only capability for matching (still enforce `readOnly: true` on mounts and storage backends when data must stay read-only). |
| `ReadWriteMany` | `RWX` | Read-write mount by multiple nodes (the application itself must support concurrent writers). |
| `ReadWriteOncePod` | `RWOP` | Read-write mount by a **single Pod** across the entire cluster (stable since v1.29; supported for CSI volumes). <!-- exam-version-literal: historical 1.29 --> |

If a static PV offers `ReadWriteOnce` and a PVC asks for `ReadWriteMany`, the claim remains `Pending` because Kubernetes does not downgrade requested access modes. Because `spec.accessModes` is immutable on an existing PVC, confirm no volume is bound or in flight, delete the unbound PVC, and recreate it with the required mode (or provision a backend that genuinely supports `ReadWriteMany`). If you need strict single-Pod exclusivity across the cluster rather than single-node access, request `ReadWriteOncePod` on a supported CSI driver.

### 4. Dynamic Provisioning Waits (`ExternalProvisioning`)

When the `StorageClass` exists and names an external provisioner, the PersistentVolume controller emits a `Normal` `ExternalProvisioning` event while waiting for the external provisioner to create the volume ([`pv_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L1837-L1842)). If provisioning stalls or emits `ProvisioningFailed`, inspect the provisioner pods and logs next (see [Diagnose CSI Driver and Cloud Permission Issues](#diagnose-csi-driver-and-cloud-permission-issues)).

### 5. Storage Object in Use Protection (`Terminating` PVC or PV)

When you delete a PVC while an active **scheduled** Pod (one assigned a `spec.nodeName`) uses it, Kubernetes postpones removal and keeps the PVC in `Terminating` state via the `kubernetes.io/pvc-protection` finalizer ([Storage Object in Use Protection](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#storage-object-in-use-protection), [`pvc_protection_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/pvcprotection/pvc_protection_controller.go)). An unscheduled `Pending` Pod referencing the claim does **not** block PVC deletion, so do not rely on a `Pending` Pod to protect backing storage. Likewise, deleting a PV that is still `Bound` postpones removal via `kubernetes.io/pv-protection` until the PVC is deleted. Lesson advice. Never strip protection finalizers to hurry deletion without first confirming no workload is using the volume.

---

## Diagnose Volume Mount and Attach Errors

Once a PVC is `Bound`, failures move from claim binding to scheduling, node attachment, mount setup, or container filesystem access.

### 1. Missing PVC Reference (`FailedScheduling`)

PVC references are namespace-local ([A Note on Namespaces](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#a-note-on-namespaces)). A PVC named `app-data` in `default` does not satisfy a Pod in `payments`. When a Pod references a PVC that does not exist in the Pod's namespace, `kube-scheduler` keeps the Pod `Pending` with a `FailedScheduling` event:

```text
Events:
  Type     Reason            Age   From               Message
  ----     ------            ----  ----               -------
  Warning  FailedScheduling  0s    default-scheduler  0/1 nodes are available: persistentvolumeclaim "wrong-pvc-name" not found. not found
```

**Syntax — Check Pod claim reference and namespace PVCs**:

```bash
kubectl get pvc -n NAMESPACE_NAME
kubectl get pod POD_NAME -n NAMESPACE_NAME -o jsonpath='{.spec.volumes[*].persistentVolumeClaim.claimName}{"\n"}'
```

Because `spec.volumes` on an existing Pod cannot be modified in place ([Pod update and replacement](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/#pod-update-and-replacement)), fix the mismatch by creating the missing PVC in the Pod's namespace or replacing the Pod (or updating the Deployment/StatefulSet template) with the correct `claimName`.

### 2. Multi-Attach / Waiting-for-Detach Errors and Failed-Node Recovery

When an attachable `ReadWriteOnce` (`RWO`) block volume is attached to one node and a Pod on a **different** node requests the same volume, the Attach/Detach controller emits a `Warning` `FailedAttachVolume` event — in Kubernetes {{exam-version cka}}, its message starts with `Waiting for detach` (older controllers used `Multi-Attach error`) ([`reconciler.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/attachdetach/reconciler/reconciler.go#L374-L430)):

```text
Events:
  Type     Reason              Message
  ----     ------              -------
  Warning  FailedAttachVolume  Waiting for detach for volume "pvc-EXAMPLE" Volume is already used by pod(s) old-pod
```

(By contrast, a second Pod referencing a `ReadWriteOncePod` (`RWOP`) claim is blocked earlier by `kube-scheduler`'s volume-restrictions plugin with `FailedScheduling`, even on the same node ([`volume_restrictions.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumerestrictions/volume_restrictions.go)).)

Note two distinct causes of cross-node `RWO` attach conflicts:

1. **Multi-replica Deployment sharing one `RWO` claim across nodes**: scaling a Deployment that mounts a single `ReadWriteOnce` PVC can leave a second replica stuck in `ContainerCreating` if the scheduler places it on another node — and two replicas placed on the *same* node can both mount and write the `RWO` volume simultaneously, risking application corruption unless the app supports concurrent writers. Scaling to one replica is an immediate mitigation only: a Deployment's default rolling update (`maxSurge`, [Deployment Max Surge](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#max-surge)) can still start a second Pod during updates, so single-writer data requires a non-overlapping rollout (`strategy.type: Recreate` or `maxSurge: 0`), a `StatefulSet` with `volumeClaimTemplates` so each replica gets its own PVC ([StatefulSets](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/)), or `ReadWriteOncePod` (CSI) to enforce single-Pod exclusivity. Switch to `ReadWriteMany` only when the application itself supports concurrent multi-node writers.
2. **Pod stuck on a failed or unreachable node**: inspect the old Pod, node status, and `VolumeAttachment` objects to identify the affected node and attached volumes.

**Syntax — Gather node and attachment evidence**:

```bash
kubectl get pod OLD_POD_NAME -n NAMESPACE_NAME -o wide
kubectl get node NODE_NAME
kubectl describe node NODE_NAME
kubectl get volumeattachment
```

Kubernetes API objects (`Pod`, `Node`, and `VolumeAttachment`) identify the affected node and volumes, **not** whether the host is powered off: during a network partition, a node still appears `NotReady` in the API while its containers keep running. Do **not** force-delete a StatefulSet Pod simply because its node is `NotReady` or unreachable. Force deletion removes the API object without waiting for kubelet confirmation; if the node is merely partitioned, the original container can still write to the volume while a replacement Pod starts with the same identity, violating StatefulSet at-most-one semantics and risking data corruption ([Force Deletion](https://v1-37.docs.kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/#force-deletion)).

Follow the documented recovery path instead:

- **Network partition or uncertain node state**: restore network connectivity or wait until you independently verify the host is stopped.
- **Independently confirmed powered-off or dead node (non-graceful node shutdown)**: after confirming out-of-band (via cloud console, hypervisor, or BMC) that the host is powered off and not rebooting, an administrator can manually add the `node.kubernetes.io/out-of-service` taint with either `NoExecute` or `NoSchedule` effect (for example `node.kubernetes.io/out-of-service:NoExecute`; stable since v1.28) ([Non-graceful node shutdown handling](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/node-shutdown/#non-graceful-node-shutdown)). <!-- exam-version-literal: historical 1.28 --> That taint causes Pods without matching tolerations to be force-deleted and their volumes to detach so replacement Pods can start on healthy nodes. Once the repaired node returns, remove the `out-of-service` taint so workloads can schedule on it again.
- **Default 6-minute forced detach timeout**: unless `disable-force-detach-on-timeout` is set on `kube-controller-manager`, Kubernetes force-detaches a volume after 6 minutes of a pending detach request on an unhealthy node once the volume is no longer desired on that node; if a workload is still running on a partitioned host, that forced detach can still risk corruption ([Forced storage detach on timeout](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/node-shutdown/#storage-force-detach-on-timeout)).
- **After recovery**: Lesson advice. Run application-level data consistency checks before declaring a stateful workload healthy, because a successful attach does not prove the previous writer exited cleanly.

### 3. Mount Failure (`FailedMount`) vs. Container Write `Permission denied`

Separate two failure modes that both contain the phrase "permission denied":

1. **Mount-layer rejection (`FailedMount`, container never starts)**: the kubelet or storage driver fails while mounting the volume on the node — for example, an NFS server rejects the mount because of export permissions or `mount` exits with status `32` ([`nfs.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/nfs/nfs.go#L226-L245)). Because the container never starts, `kubectl exec` cannot run. Fix the export policy, driver credentials, node mount helper, or mount options; changing container `runAsUser` will not resolve a rejected NFS mount.
2. **Container write failure (Pod is `Running`, app logs `Permission denied`)**: the volume mounted cleanly, but the non-root process inside the container cannot write to the mount directory or target file (for example, a directory owned by `root:root` with mode `0755`, an existing file owned by another UID, an ACL, or SELinux).

When evidence identifies a group-ownership mismatch on a volume type that supports ownership management, verify the intended UID/GID and any other consumers sharing that volume first: enabling kubelet-managed `fsGroup` can recursively change existing files' group ownership and permission bits on a writable volume ([`volume_linux.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/volume_linux.go)). Then configure Pod `securityContext.fsGroup` together with container `runAsUser` and `runAsNonRoot: true` ([Set the security context for a Pod](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/#set-the-security-context-for-a-pod)). Because a Pod's `securityContext` cannot be edited in place, replace the standalone Pod or update the owning Deployment/StatefulSet template ([Pod update and replacement](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/#pod-update-and-replacement)).

```yaml
# Example Pod snippet (reference manifest)
spec:
  securityContext:
    fsGroup: 1000
    fsGroupChangePolicy: OnRootMismatch
  containers:
    - name: app
      image: busybox:1.36.1
      securityContext:
        runAsUser: 1000
        runAsNonRoot: true
```

Know three important `fsGroup` limits on Kubernetes {{exam-version cka}}:

- **Not every volume type applies `fsGroup`**: `emptyDir` and `local` volumes support kubelet ownership management ([`local.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/local/local.go#L515-L520)), whereas `hostPath` and in-tree `nfs` set `Managed: false` so kubelet does not apply `fsGroup` ([`host_path.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/hostpath/host_path.go#L232-L238), [`nfs.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/nfs/nfs.go#L213-L219)).
- **CSI `fsGroupPolicy` governs non-delegated kubelet handling of writable filesystem mounts**: when a Pod sets `fsGroup` and the driver does not delegate via `VOLUME_MOUNT_GROUP`, a `CSIDriver` object declares `spec.fsGroupPolicy` as `ReadWriteOnceWithFSType` (the default: applies `fsGroup` when the PV specifies an `fsType` and includes `ReadWriteOnce` or `ReadWriteOncePod`), `File` (applies on supported writable filesystem mounts), or `None` (kubelet skips ownership changes) ([CSIDriverSpec](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-driver-v1/#CSIDriverSpec), [`csi_mounter.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/csi/csi_mounter.go#L474-L503), [`csi_util.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/csi/csi_util.go)). Drivers supporting `VOLUME_MOUNT_GROUP` apply `fsGroup` directly at mount time (stable since v1.26), bypassing kubelet's `fsGroupPolicy` and `fsGroupChangePolicy` ([Delegating volume permission and ownership change to CSI driver](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/#delegating-volume-permission-and-ownership-change-to-csi-driver)). <!-- exam-version-literal: historical 1.26 -->
- **Large volumes and startup latency**: by default (`fsGroupChangePolicy: Always`), kubelet recursively updates ownership whenever the volume plugin invokes kubelet ownership management (for example, the `local` volume plugin skips the walk if another Pod already has that volume mounted, so a second Pod with a different `fsGroup` can still see write denials, [`local.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/local/local.go)). Setting `fsGroupChangePolicy: OnRootMismatch` (stable since v1.23) skips the recursive walk when the volume root already matches the expected GID and permissions ([Configure volume permission and ownership change policy for Pods](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/#configure-volume-permission-and-ownership-change-policy-for-pods)). <!-- exam-version-literal: historical 1.23 -->

**Syntax — Verify container identity and mount permissions on a running Pod** ([kubectl exec](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_exec/)):

```bash
kubectl exec POD_NAME -n NAMESPACE_NAME -- id
kubectl exec POD_NAME -n NAMESPACE_NAME -- ls -ld /data
```

### 4. `hostPath` Type Check Failures

A `hostPath` volume mounts a file or directory directly from the host node's filesystem ([hostPath](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath)). When `type: Directory` is set, the path must already exist as a directory on the scheduled node; otherwise kubelet rejects the mount with `FailedMount` (`hostPath type check failed`) ([`host_path.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/hostpath/host_path.go#L468-L488)):

```text
Warning  FailedMount  1s  kubelet  MountVolume.SetUp failed for volume "data" : hostPath type check failed, /tmp/stglab-<suffix>/app-data is not a directory, unable to determine its type: path "/tmp/stglab-<suffix>/app-data" does not exist
```

Setting `type: DirectoryOrCreate` lets kubelet create an empty directory (mode `0755`, owned by kubelet's user/group) if nothing exists at that path. Note two caveats:

- **Cleanup behavior**: `hostPath` `TearDown()` does not delete directories created on the node ([`host_path.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/hostpath/host_path.go#L272-L275)), so retrying a strict `Directory` test at the same path on the same node will succeed instead of reproducing the error.
- **Security warning**: `hostPath` volumes present serious security risks (they can expose node files or allow host compromise and are disallowed starting at the `Baseline` Pod Security Standard, and therefore also under `Restricted`) and tie data to one node ([Pod Security Standards](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/), [hostPath volume type](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath)). Prefer `local` PersistentVolumes for node-local storage or CSI-backed PVCs for portable application data.

### 5. Mount Timeouts

A `FailedMount` timeout (`Unable to attach or mount volumes: ... timed out waiting for the condition`) indicates one or more expected Pod volumes (which can include non-PVC volumes such as Secrets or ConfigMaps) did not become ready in time ([`volume_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/volumemanager/volume_manager.go)). Inspect the named volumes, confirm any PVC's phase separately, and correlate Pod events with `VolumeAttachment` status, node `Conditions`, CSI controller logs, and CSI node plugin logs.

**Stop and think:** a StatefulSet Pod's node shows `NotReady`, and a replacement Pod reports `Waiting for detach` (older wording: `Multi-Attach error`) on a `ReadWriteOnce` volume. What must you prove before taking recovery action, and which Kubernetes mechanism handles a confirmed powered-off node?

<details>
<summary>Reveal the prediction</summary>

You must first distinguish a network partition from a confirmed powered-off node using out-of-band host/infrastructure verification (API objects alone cannot prove power-off). If the old host may still be running, force-deleting the Pod can create two active writers and corrupt data; restore connectivity or wait. Once you independently confirm the node is powered off and not rebooting, apply the `node.kubernetes.io/out-of-service` taint (`NoExecute` or `NoSchedule` effect) so Kubernetes force-deletes pods without matching tolerations and detaches their volumes, then remove the taint when the node recovers and run application-level consistency checks.

</details>

---

## Diagnose Capacity, Expansion, and Quota Problems

Capacity problems occur at three distinct stages: **admission** (`ResourceQuota` or `LimitRange`), **provisioning** (backend or topology capacity), and **runtime** (a mounted filesystem filling up).

### 1. Namespace `ResourceQuota` and `LimitRange` Rejections (Admission Time)

`ResourceQuota` limits total namespace storage (`requests.storage`, `persistentvolumeclaims`, and per-class keys such as `STORAGECLASS_NAME.storageclass.storage.k8s.io/requests.storage`) ([Quota for storage](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/#quota-for-storage)), while `LimitRange` constrains per-PVC `min` and `max` storage sizes ([LimitRange](https://v1-37.docs.kubernetes.io/docs/concepts/policy/limit-range/#constraints-on-resource-limits-and-requests)).

Both are enforced at **admission time** ([How Kubernetes ResourceQuotas work](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/#how-kubernetes-resourcequotas-work)):

- If creating a standalone PVC violates a `ResourceQuota` or `LimitRange`, the API server rejects the request at admission with **HTTP 403 Forbidden** — printing either the exceeded quota message (`ResourceQuota`) or the per-claim `min`/`max` constraint (`LimitRange`, [`limitranger/admission.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/limitranger/admission.go)). The PVC is not created, so `kubectl describe pvc PVC_NAME` returns `NotFound` rather than admission events.
- If expanding an existing PVC violates a quota, the patch is rejected with `403 Forbidden` and the previous storage request remains unchanged.
- When a `StatefulSet` `volumeClaimTemplates` fails against a quota, the StatefulSet controller cannot create the PVC and records a `FailedCreate` event on the StatefulSet itself.

**Syntax — Inspect namespace quotas and limits**:

```bash
kubectl describe resourcequota -n NAMESPACE_NAME
kubectl describe limitrange -n NAMESPACE_NAME
```

Compare `Used` against `Hard` in `kubectl describe resourcequota` (or `Min`/`Max` in `kubectl describe limitrange`). Fix the mismatch by reducing the PVC request, requesting a quota or limit adjustment, or deploying into a namespace with the required quota; delete an existing PVC only after verifying ownership, future need, its bound PV's reclaim policy ([Reclaiming](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#reclaiming)), and that its data is disposable or backed up.

### 2. Provisioning Capacity Failures

When admission succeeds (the PVC exists and is `Pending`) but the storage backend cannot allocate the volume because of cloud quotas, disk limits, or zonal capacity, the PVC stays `Pending` with `ProvisioningFailed` or an external provisioner error. Check `kubectl describe pvc PVC_NAME -n NAMESPACE_NAME` and the CSI provisioner logs to identify the exact backend API error.

### 3. Full Filesystem on a Bound PVC and Volume Expansion

A `Bound` PVC reports its provisioned capacity, not how much free space remains inside the filesystem. A container can fail writes with `No space left on device` while `kubectl get pvc` looks healthy.

**Syntax — Inspect in-pod filesystem usage**:

```bash
kubectl exec POD_NAME -n NAMESPACE_NAME -- df -h /data
```

When a mounted volume fills up, you have two main options:

1. **Expand the PVC** (when supported): a PVC can be expanded only when its `StorageClass` sets `allowVolumeExpansion: true` and the underlying driver supports resizing ([Expanding Persistent Volumes Claims](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#expanding-persistent-volumes-claims)). Check `allowVolumeExpansion`, patch `spec.resources.requests.storage` to a larger value, and watch `status.capacity` and `status.conditions` (`Resizing`, `FileSystemResizePending`). Resizing a filesystem volume (`XFS`, `Ext3`, or `Ext4`) requires a Pod using the PVC in read-write mode; online in-use expansion (stable since v1.24) completes without restarting the Pod when the driver and filesystem support it, while drivers requiring offline resize clear `FileSystemResizePending` after a Pod restart ([Resizing a volume containing a file system](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#resizing-a-volume-containing-a-file-system)). <!-- exam-version-literal: historical 1.24 --> Do **not** manually edit the PV's capacity to match the new PVC size, or the control plane will skip the automatic resize.
   - **Recovering from a failed expansion**: if a resize request exceeds backend limits and fails, Kubernetes supports reducing `spec.resources.requests.storage` to a smaller feasible size **at or above** the currently allocated `status.capacity` (stable since v1.34) so the controller retries expansion with that smaller target — or stops expanding once set back to `status.capacity` ([Recovering from Failure when Expanding Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#recovering-from-failure-when-expanding-volumes), [`validation.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L2613-L2620)). Check `.status.allocatedResourceStatuses` and namespace `ResourceQuota` before assuming excess quota has been freed, because quota can continue charging `.status.allocatedResources.storage` until the controller reconciles the allocation ([`persistent_volume_claims.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/quota/v1/evaluator/core/persistent_volume_claims.go)). <!-- exam-version-literal: historical 1.34 -->
2. **Reclaim safe disposable files**: Lesson advice. Treat deleting files inside `/data` as an application decision governed by retention policy — remove only confirmed disposable caches or temporary directories, never database files or active write-ahead logs.

**Syntax — Check expansion support and preview a PVC resize patch** ([kubectl patch](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_patch/)):

```bash
kubectl get sc STORAGECLASS_NAME -o jsonpath='{.allowVolumeExpansion}{"\n"}'
kubectl patch pvc PVC_NAME -n NAMESPACE_NAME --dry-run=client -o yaml -p '{"spec":{"resources":{"requests":{"storage":"20Gi"}}}}'
kubectl describe pvc PVC_NAME -n NAMESPACE_NAME
```

---

## Diagnose CSI Driver and Cloud Permission Issues

The Container Storage Interface (CSI; GA in Kubernetes 1.13) decouples storage drivers from core Kubernetes so vendors ship independent controller and node components ([CSI GA announcement](https://kubernetes.io/blog/2019/01/15/container-storage-interface-ga/), [CSI](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#csi)). <!-- exam-version-literal: historical 1.13 --> A typical CSI deployment includes:

- **Controller pods** (usually a Deployment) running the vendor driver alongside sidecars such as `external-provisioner`, `external-attacher`, `external-resizer`, and `external-snapshotter`.
- **Node pods** (usually a DaemonSet) running the vendor node plugin and `node-driver-registrar` on each node to stage and publish mounts.
- **API objects**: `CSIDriver` (cluster-scoped driver capabilities such as `attachRequired` and `fsGroupPolicy`), `CSINode` (per-node registered drivers, topology keys, and volume limits), and `VolumeAttachment` (controller-managed attach state).

When PVC or Pod events point to an external provisioner or CSI driver failure, follow this sequence (**syntax** with uppercase placeholders):

```bash
kubectl get csidrivers
kubectl get csinode
kubectl get volumeattachment
kubectl get pods -n CSI_NAMESPACE
kubectl logs -n CSI_NAMESPACE CSI_CONTROLLER_POD -c csi-provisioner
kubectl logs -n CSI_NAMESPACE CSI_CONTROLLER_POD -c csi-attacher
kubectl logs -n CSI_NAMESPACE CSI_CONTROLLER_POD -c DRIVER_CONTAINER
```

Because CSI controller pods contain multiple containers, pass `-c CONTAINER_NAME` so you read the sidecar or driver container responsible for the failed operation.

Cloud CSI drivers also depend on external cloud credentials (for example, an IAM role annotation on a controller `ServiceAccount` in AWS EKS, Workload Identity Federation on GCP, or Azure Workload Identity). If a CSI controller pod crashloops or logs authorization failures even though your PVC and `StorageClass` YAML did not change, inspect the controller's `ServiceAccount` first and then check the external cloud IAM role, trust policy, and attached permissions. Also inspect `kubectl get sc STORAGECLASS_NAME -o yaml` when one class fails and another succeeds: invalid backend parameters (volume type, encryption key, filesystem type, or topology key) surface in the driver logs as backend API rejections.

**Syntax — Inspect controller ServiceAccount and StorageClass parameters**:

```bash
kubectl get sa CSI_SA_NAME -n CSI_NAMESPACE -o yaml
kubectl get sc STORAGECLASS_NAME -o yaml
```

**Pause and predict:** a CSI controller pod is in `CrashLoopBackOff`, and its driver logs report an IAM assume-role error. Neither the PVC nor the `StorageClass` changed. Which Kubernetes object do you inspect first, and what external setting do you verify next?

<details>
<summary>Reveal the prediction</summary>

Inspect the CSI controller's `ServiceAccount` in its namespace first to verify its workload identity annotations and metadata. Next, verify the external cloud IAM role, trust policy, and attached permission policies to confirm the cluster identity is still permitted to assume the role and call storage APIs.

</details>

---

## Quick Reference and Troubleshooting Checklist

Use this table as a starting hypothesis map, never as a shortcut around reading the full event message.

| Symptom or Message | Owning Layer | First Check (Syntax) | Candidate Fix |
|--------------------|--------------|----------------------|---------------|
| `403 Forbidden` (exceeded quota or min/max limit) on `kubectl apply`/`create` | Admission (`ResourceQuota` / `LimitRange`) | `kubectl describe resourcequota -n NAMESPACE_NAME` or `kubectl describe limitrange -n NAMESPACE_NAME` | Reduce requested size or adjust quota/limits; delete an existing PVC only after verifying ownership, reclaim policy, and disposability |
| `persistentvolumeclaim "..." not found` (`FailedScheduling`) | Pod volume reference / namespace | `kubectl get pvc -n NAMESPACE_NAME` | Create the claim in the Pod's namespace or replace the Pod with the right `claimName` |
| `storageclass.storage.k8s.io "..." not found` (`ProvisioningFailed`) | `StorageClass` selection | `kubectl get sc` | Verify no binding/provisioning is in flight (`spec.volumeName` and PV `claimRef`), then delete and recreate with an existing `storageClassName` |
| `waiting for first consumer to be created before binding` | Delayed binding (`WaitForFirstConsumer`) | `kubectl get sc STORAGECLASS_NAME -o yaml` | Normal until the scheduler picks a node for a consuming Pod; create or debug the Pod |
| `no persistent volumes available` (`FailedBinding`) | Static PV/PVC matching | Compare `kubectl get pv` and `kubectl get pvc -o yaml` | Align capacity, access modes, `storageClassName`, `volumeAttributesClassName`, `volumeMode`, `claimRef`, and selector, or create a matching PV |
| `Waiting for detach` / `Multi-Attach error` (`FailedAttachVolume`) | Node attachment (`RWO`) | `kubectl get pod -o wide`, `kubectl get node`, `kubectl get volumeattachment` | Separate multi-node replicas (StatefulSet, non-overlapping rollout, or RWX if app supports concurrent writers) or, only after independently confirming power-off, apply the `out-of-service` taint |
| `FailedMount` (`exit status 32`, `permission denied`) | Mount-layer authorization (e.g. NFS export) | `kubectl describe pod POD_NAME -n NAMESPACE_NAME` | Fix storage server export policy, driver auth, or mount options |
| Running Pod logs `Permission denied` on write | Container filesystem permissions / ownership | `kubectl exec POD_NAME -n NAMESPACE_NAME -- id` and `kubectl exec POD_NAME -n NAMESPACE_NAME -- ls -ld /data` | After verifying UID/GID and existing consumers, replace Pod or update controller template with `fsGroup`, `runAsUser`, and `runAsNonRoot: true` on `fsGroup`-capable storage |
| `hostPath type check failed` (`FailedMount`) | Node-local `hostPath` type check | `kubectl describe pod POD_NAME -n NAMESPACE_NAME` | Create the path on the node, use `DirectoryOrCreate` in labs, or replace `hostPath` with a PV/PVC |
| `No space left on device` on a `Bound` PVC | In-pod filesystem usage | `kubectl exec POD_NAME -n NAMESPACE_NAME -- df -h /data` | Expand PVC if `allowVolumeExpansion: true`, or remove confirmed disposable files |
| `ExternalProvisioning` stalled / driver API error | CSI provisioner or cloud identity | `kubectl get csidrivers`, `kubectl logs -n CSI_NAMESPACE CSI_POD_NAME -c CONTAINER_NAME` | Fix driver pod health, ServiceAccount IAM/Workload Identity, or create a corrected `StorageClass` and replace/migrate claims (`parameters` is immutable, [`storage/validation.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/storage/validation/validation.go)) |

### Storage Troubleshooting Checklist

Lesson advice. Collect each line as evidence in an exam or incident ticket before mutating any stateful object:

```text
□ Admission rejected?  → Read the HTTP 403 error, then check ResourceQuota / LimitRange
□ Pod stuck?           → kubectl describe pod POD_NAME -n NAMESPACE_NAME → read Events
□ PVC Pending?         → kubectl describe pvc PVC_NAME -n NAMESPACE_NAME → check Events & WaitForFirstConsumer
□ StorageClass valid?  → kubectl get sc → check provisioner, binding mode, allowVolumeExpansion
□ PV compatible?       → kubectl get pv → check phase (Available vs Released), reclaim policy, class, accessModes
□ Attach stuck?        → Check old Pod, Node state, VolumeAttachment; never force-delete on a partitioned node
□ Mount vs Write perm? → FailedMount = server/driver; Running + write error = fsGroup / runAsUser / fsGroupPolicy
□ Filesystem full?     → kubectl exec ... -- df -h /data → check allowVolumeExpansion before patching
□ Driver error?        → Check CSIDriver, CSINode, controller/node plugin logs, and ServiceAccount cloud identity
```

---

## Patterns & Anti-Patterns

| Pattern | When to Use It | Why It Works | Scaling Consideration |
|---------|----------------|--------------|-----------------------|
| Consumer-to-supplier tracing | Any Pod or PVC storage failure | Follows the live object reference chain from the visible symptom | Narrows the search set rapidly in large multi-team namespaces |
| Event-first diagnosis | `Pending`, `ContainerCreating`, attach, or mount failures | Events record the latest controller reason and backend error | Events expire over time, so capture them during active incidents |
| Policy before mutation | Before deleting PVCs, PVs, or stuck Pods | Reclaim policy, protection finalizers, and access modes determine data risk | Runbooks should state explicit safety preconditions per workload |
| Driver escalation by evidence | When events name external provisioning, attach, or backend errors | CSI logs give exact API rejections after object layers are ruled out | Document driver namespace, container names, and cloud identity per cluster |

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Deleting a PVC before checking its PV and reclaim policy | A `Delete` reclaim policy removes the backing storage asset | Inspect PVC, bound PV, reclaim policy, and snapshots before deleting claims |
| Checking `kubectl describe pvc` after a quota `403 Forbidden` | The rejected PVC was never created, so `describe` returns `NotFound` | Read the admission error and compare `Used` vs `Hard` on `ResourceQuota` |
| Treating every `Pending` PVC as broken | `WaitForFirstConsumer` claims stay `Pending` by design until the scheduler picks a node for a Pod | Check `volumeBindingMode` and inspect or create the consuming Pod |
| Force-deleting a StatefulSet Pod on a merely `NotReady` node | A partitioned node can keep writing, causing split-brain data corruption | Confirm node power-off out-of-band, then use the `out-of-service` taint procedure |
| Fixing container write errors by switching to `root` | Hides the ownership mismatch while weakening container isolation | Verify UID/GID and existing consumers, then configure `fsGroup`, `runAsUser`, and `runAsNonRoot: true` on `fsGroup`-capable storage |
| Scaling a Deployment that shares one `RWO` claim across nodes | Replicas on other nodes hit `FailedAttachVolume`, while replicas on the same node share writes unsafely | Use a non-overlapping rollout (`Recreate`/`maxSurge: 0`), a StatefulSet with `volumeClaimTemplates`, `RWX` only if the app supports concurrent writers, or `RWOP` (CSI) |

---

## Decision Framework

Classify the failure by the first layer where the contract breaks:

```text
Storage symptom
  |
  +-- kubectl apply/create rejected with 403 Forbidden?
  |     +-- Inspect ResourceQuota and LimitRange in the target namespace.
  |
  +-- Pod stays Pending with "persistentvolumeclaim ... not found"?
  |     +-- Verify namespace and claimName; create the PVC or replace the Pod.
  |
  +-- PVC is Pending?
  |     +-- Check Events: missing StorageClass, WaitForFirstConsumer,
  |         static PV mismatch (phase/size/accessModes/class/selector),
  |         or ExternalProvisioning driver error.
  |
  +-- PVC is Bound, but Pod stays ContainerCreating?
  |     +-- Check Events: FailedAttachVolume (Multi-Attach / VolumeAttachment),
  |         FailedMount (hostPath type, NFS/mount auth, timeout), Node conditions, CSI logs.
  |
  +-- Pod is Running, but application cannot write?
        +-- Run df -h (full filesystem) and id / ls -ld (UID/GID vs fsGroup support).
```

### Worked Example: Reading Evidence in Order

Suppose a Pod named `api-0` will not start, a PVC named `api-data` exists, and a `StorageClass` named `fast-block` is configured. Lesson advice. Resist inspecting everything at once; ask what the Pod already knows.

1. If `kubectl describe pod api-0 -n backend` reports `persistentvolumeclaim "api-data" not found`, yet `kubectl get pvc` in your default shell shows `api-data`, the contradiction points directly to **namespace scope**: a claim in `default` cannot satisfy a Pod in `backend`.
2. If the Pod references the right PVC in `backend` and `api-data` is `Pending`, read `kubectl describe pvc api-data -n backend`. A `storageclass.storage.k8s.io "fast-block" not found` event means the class name is wrong; a `WaitForFirstConsumer` event means Kubernetes is waiting for `api-0` to schedule. The same `Pending` status requires completely different actions depending on the event.
3. If `api-data` is `Bound` while `api-0` stays in `ContainerCreating`, stop modifying the PVC. Binding for that claim is complete; inspect `kubectl describe pod api-0 -n backend` events to establish whether the remaining stall is storage-related (`FailedAttachVolume`, `FailedMount`, `hostPath`, or CSI node health) or an unrelated Pod startup issue such as image pull or network setup.
4. If `api-0` is `Running` and its logs report `Permission denied` or `No space left on device`, inspect the live container with `id`, `ls -ld`, and `df -h` before changing manifests. That separates a full filesystem (expand or clean disposable files) from a UID/GID mismatch (`fsGroup` on a replacement Pod or StatefulSet template).

---

## Learner Check

> After creation, a PVC's `spec` is immutable except for `Bound`-claim storage resize requests and `volumeAttributesClassName` updates (mutable CSI performance attributes, [Volume Attributes Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-attributes-classes/)), one-time `volumeName` binding, and upgrading an unset (`nil`) `storageClassName`.

Your unbound PVC `app-pvc` is `Pending`, its event says `storageclass.storage.k8s.io "fast-ssd" not found`, and `kubectl get sc` shows only `standard`. Why does patching `spec.storageClassName` fail, and what action fixes the class safely?

<details>
<summary>Check your answer</summary>

Patching fails because `app-pvc` already has an explicit non-nil `storageClassName` (`fast-ssd`), which is immutable after creation. Before deleting and recreating `app-pvc`, rule out binding or provisioning in flight by checking both `spec.volumeName` on `app-pvc` and `spec.claimRef` on existing PVs (preserving storage if ownership or data is uncertain); once confirmed unbound, delete `app-pvc` and recreate it with `storageClassName: standard`.

</details>

---

## Misconception Check Cards

### Card A — A Bound PVC with the Pod in `ContainerCreating` means provisioning has not started, so recreate the StorageClass.

<details>
<summary>Reveal the failure layer and next action</summary>

**False. Failure layer:** a `Bound` PVC confirms binding for that claim is complete (whether matched statically or provisioned dynamically); recreating the `StorageClass` does not alter an already-bound claim. **Next action:** describe the Pod to establish from its events whether the remaining `ContainerCreating` stall is a downstream storage problem (`FailedAttachVolume`, `FailedMount`, `hostPath`, or CSI node logs) or an unrelated image or network issue.

</details>

### Card B — A `ReadWriteOnce` attach error (`Waiting for detach` / `Multi-Attach`) on a `NotReady` node is fixed by immediately force-deleting the old Pod.

<details>
<summary>Reveal the failure layer and next action</summary>

**False. Failure layer:** `NotReady` does not prove the old host stopped running. Force-deleting the Pod removes the API object without confirming kubelet stopped the container or unmounted the disk, risking simultaneous writes and data corruption if the node is merely network-partitioned. **Next action:** independently verify out-of-band whether the node is partitioned or genuinely powered off; for a partition, restore connectivity or wait; for a confirmed powered-off node, follow the `node.kubernetes.io/out-of-service` taint procedure (`NoExecute` or `NoSchedule` effect) and run application consistency checks after recovery.

</details>

### Card C — An IAM assume-role crash in a CSI controller is diagnosed by editing the StorageClass.

<details>
<summary>Reveal the failure layer and next action</summary>

**False. Failure layer:** an assume-role failure affects the CSI controller's cloud authentication identity, not the `StorageClass` schema or parameters. **Next action:** inspect the CSI controller's `ServiceAccount` annotations and verify the external cloud IAM role, trust policy, and attached permissions.

</details>

### Card D — CSI controller logs are the first stop for every storage failure, including a Pending PVC.

<details>
<summary>Reveal the failure layer and next action</summary>

**False. Failure layer:** jumping straight to CSI logs skips fast object-level evidence such as normal `WaitForFirstConsumer` waiting, a misspelled `StorageClass`, a static PV mismatch, or a missing PVC name in the Pod spec. **Next action:** describe the Pod and PVC first, and inspect CSI logs only when events indicate external provisioner, attach, or driver errors.

</details>

---

## Did You Know?

- Kubernetes graduated CSI support to stable (GA) in version 1.13, moving storage plugins out of the core repository into independently maintained drivers ([CSI GA announcement](https://kubernetes.io/blog/2019/01/15/container-storage-interface-ga/)). <!-- exam-version-literal: historical 1.13 -->
- `volumeBindingMode: WaitForFirstConsumer` delays binding and provisioning so topology-aware storage can match the node or zone selected for the consuming Pod ([Volume binding mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)).
- PVC expansion requires `allowVolumeExpansion: true` on the `StorageClass` and driver support, so two claims in the same cluster can have different resize capabilities ([Volume expansion](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#allow-volume-expansion)).
- `ReadWriteOnce` restricts read-write mounting to a single **node**, not a single Pod: multiple Pods on the same node can write to the same `RWO` volume. Use `ReadWriteOncePod` (stable since v1.29, CSI volumes) when you need single-Pod exclusivity across the entire cluster ([Access Modes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes)). <!-- exam-version-literal: historical 1.29 -->

---

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Not checking Events first | Short `kubectl get` tables hide controller error messages | Run `kubectl describe pod` or `kubectl describe pvc` and read `Events` |
| Ignoring namespace scope | PVCs are namespace-scoped while PVs and StorageClasses are cluster-scoped | Always pass `-n NAMESPACE_NAME` when inspecting Pods, PVCs, quotas, and events |
| Looking for quota events on a rejected PVC | `ResourceQuota` and `LimitRange` reject invalid PVCs at admission (`403 Forbidden`), so no PVC is created | Read the admission error and run `kubectl describe resourcequota -n NAMESPACE_NAME` or `kubectl describe limitrange -n NAMESPACE_NAME` |
| Forgetting `WaitForFirstConsumer` | A `Pending` PVC looks broken when it is waiting for a consuming Pod | Check `volumeBindingMode` on the `StorageClass` and inspect or create the Pod |
| Deleting a PVC before checking reclaim policy | A `Delete` reclaim policy removes the backing volume | Inspect the bound PV, reclaim policy, and snapshots before deleting a claim |
| Applying `fsGroup` to a `FailedMount` error | `FailedMount` happens before the container starts (for example, NFS export denial) | Separate mount-layer errors from container write errors, and verify volume `fsGroup` support |
| Fixing write errors by running as `root` | Hides the ownership mismatch while weakening security | Use `fsGroup`, `runAsUser`, and `runAsNonRoot: true` on a replacement Pod or controller template |
| Assuming `RWO` allows only one Pod | `RWO` allows multiple Pods on the **same node** to mount read-write | Use a StatefulSet with per-replica PVCs, `RWX` for multi-node sharing, or `RWOP` (CSI) for single-Pod access |

---

## Quiz

<details>
<summary>Question 1: A Pod has been stuck in <code>ContainerCreating</code> for ten minutes and recreating it did not help. Which troubleshooting sequence do you run, and why?</summary>

Start with `kubectl describe pod POD_NAME -n NAMESPACE_NAME` to read the `Events` section and separate `FailedScheduling`, `FailedAttachVolume`, and `FailedMount`. If the event references a PVC, inspect `kubectl get pvc PVC_NAME -n NAMESPACE_NAME` and `kubectl describe pvc PVC_NAME -n NAMESPACE_NAME`. If the claim is `Pending`, inspect `StorageClass`, static PV compatibility, and delayed binding; if the claim is `Bound`, inspect `VolumeAttachment`, node health, `hostPath` checks, and CSI logs. This sequence follows the actual reference chain instead of guessing.

</details>

<details>
<summary>Question 2: A PVC has been <code>Pending</code> for two hours, and <code>kubectl describe pvc</code> reports <code>waiting for first consumer to be created before binding</code>. A teammate wants to reinstall the CSI driver. What do you do?</summary>

Do not reinstall the driver. Check the `StorageClass` with `kubectl get sc STORAGECLASS_NAME -o yaml` to confirm `volumeBindingMode: WaitForFirstConsumer`, which holds binding until the scheduler selects a candidate node for a consuming Pod (and waits in `PreBind` before scheduling completes). Create or inspect the consuming Pod and check for scheduling constraints before suspecting the driver.

</details>

<details>
<summary>Question 3: A StatefulSet Pod's node shows <code>NotReady</code>, and a replacement Pod hits <code>Waiting for detach</code> (older wording: <code>Multi-Attach error</code>) on a <code>ReadWriteOnce</code> volume. What recovery path protects data?</summary>

Inspect the old Pod, node conditions, and `VolumeAttachment` objects to identify the affected node and attached volumes, then **independently confirm out-of-band** (cloud console, hypervisor, or BMC) whether the host is genuinely powered off and not rebooting — API records alone cannot distinguish a network partition from power-off. Do not force-delete the Pod while the old host may still be writing, because force deletion frees the StatefulSet identity without waiting for kubelet confirmation. For a partition, restore connectivity or wait. For an independently confirmed powered-off node, apply the `node.kubernetes.io/out-of-service` taint (`NoExecute` or `NoSchedule` effect) so Kubernetes force-deletes Pods without matching tolerations and detaches their volumes, then remove the taint when the node recovers and run application-level consistency checks.

</details>

<details>
<summary>Question 4: A Pod running as UID 1000 mounts its PVC and enters <code>Running</code>, but its logs say it cannot write <code>/data/app.log</code>. How do you diagnose and fix it?</summary>

Start by reading the exact error message in Pod logs and checking inside the selected container with `kubectl exec POD_NAME -n NAMESPACE_NAME -- df -h /data`, `kubectl exec POD_NAME -n NAMESPACE_NAME -- id`, and `kubectl exec POD_NAME -n NAMESPACE_NAME -- ls -ld /data /data/app.log` — a write failure on a mounted volume can stem from a full filesystem, read-only mount, existing target file ownership, ACL/SELinux policy, or directory group ownership. Only when evidence confirms a group-ownership mismatch (and after checking existing consumers, since kubelet-managed `fsGroup` can recursively alter on-disk permissions), replace the standalone Pod or update its controller template to set Pod `securityContext.fsGroup: 1000` (with `fsGroupChangePolicy: OnRootMismatch` for large volumes) and container `runAsUser: 1000`, `runAsNonRoot: true`, confirming the volume type or CSI driver (`CSIDriver.spec.fsGroupPolicy`) supports `fsGroup`.

</details>

<details>
<summary>Question 5: A PVC using <code>premium-ssd</code> stays <code>Pending</code>, the <code>StorageClass</code> exists, and PVC events show <code>ExternalProvisioning</code> followed by provisioning errors. Where do you look next?</summary>

Inspect `kubectl get csidrivers` and `kubectl get csinode` to verify driver registration, then inspect the CSI controller pods and container logs (`csi-provisioner` and the driver container) in the driver's namespace. Common causes are a crashlooping controller, broken cloud IAM or Workload Identity configuration on the controller `ServiceAccount`, invalid `StorageClass` parameters (create a corrected `StorageClass` rather than editing immutable `parameters`), or exhausted backend quota.

</details>

<details>
<summary>Question 6: A Deployment has two replicas mounting the same <code>Bound</code> <code>ReadWriteOnce</code> PVC. One Pod is <code>Running</code> on <code>node-a</code> and the second is stuck in <code>ContainerCreating</code> on <code>node-b</code>. What is the cause, and how do you fix it?</summary>

`ReadWriteOnce` permits read-write mounting on only one node at a time, so the second replica on `node-b` cannot attach the volume (and even if both replicas landed on `node-a`, two Pods sharing one directory can corrupt application data unless designed for concurrent writes). Scaling the Deployment to 1 replica is an immediate mitigation only, because a default rolling update (`maxSurge`) can still start a second Pod during updates; for single-writer data, also use a non-overlapping rollout (`strategy.type: Recreate` or `maxSurge: 0`), use a `StatefulSet` with `volumeClaimTemplates` so each replica gets its own PVC, or use `ReadWriteOncePod` (CSI) for single-Pod exclusivity. Switch to `ReadWriteMany` only when the application itself supports concurrent multi-node writers.

</details>

<details>
<summary>Question 7: A namespace <code>ResourceQuota</code> caps <code>requests.storage</code> at <code>10Gi</code>, and a developer runs <code>kubectl apply</code> for a new <code>20Gi</code> PVC. What actually happens, and how do you diagnose and fix it?</summary>

The API server rejects PVC creation at admission with HTTP `403 Forbidden` citing the exceeded `requests.storage` quota. Because the PVC is never created, `kubectl describe pvc PVC_NAME -n NAMESPACE_NAME` returns `NotFound` rather than quota events. Diagnose it from the admission error and `kubectl describe resourcequota -n NAMESPACE_NAME` to compare `Used` against `Hard`, then reduce the requested storage or adjust the namespace quota (delete an existing PVC only after verifying ownership, future need, its bound PV's reclaim policy, and that its data is disposable or backed up).

</details>

---

## Hands-On Exercise: Storage Troubleshooting Scenarios

This exercise runs in an isolated, disposable [kind](https://kind.sigs.k8s.io/) cluster (Kubernetes v1.37.0 on kind v0.33.0) with its own dedicated Docker network, kubeconfig, `kubectl` cache, and `/tmp` directory on your Docker daemon, without modifying your existing clusters, default kubeconfig, or personal files. <!-- exam-version-literal: example 1.37 -->

You need **Bash 4 or later**, a running **Docker** daemon, **kind** (tested with v0.33.0), and a **kubectl** client between 1.36 and 1.38 (within one minor version of the 1.37 node image). Use **one** Bash terminal for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

### Setup

Setup checks Bash 4+, `docker`, `kind`, `kubectl` minor 1.36–1.38, a live Docker daemon ID, `kind get clusters`, and `docker network ls` **before** creating any folder or setting any variable. It defines a `stglab` wrapper that sets `KUBERC=off KUBECTL_KUBERC=false` (so personal [kuberc](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/kuberc/) defaults or aliases never hijack lab calls) and targets only the lab kubeconfig, context, and `storage-debug` namespace. It creates a private `/tmp/cka-stglab.XXXXXXXX` directory, derives a unique cluster and dedicated Docker network name (`KIND_EXPERIMENTAL_DOCKER_NETWORK`) from that suffix, writes the Docker daemon ID to `$STGLAB_DIR/docker-id` before calling `kind create cluster`, and boots the digest-pinned `v1.37.0` image from [kind v0.33.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0). <!-- exam-version-literal: example 1.36 1.38 -->

Two flags control safety:

- `STGLAB_CREATED=true` is set **only after** `kind create cluster` succeeds so [Cleanup](#cleanup) can remove it.
- `STGLAB_READY=true` is set **only after** the final readiness checks pass (`storage-debug` namespace, `default` ServiceAccount, `standard` StorageClass, `local-path-provisioner` Deployment `Available`, and `Server Version: v1.37.0`). `stglab` refuses to run until `STGLAB_READY=true`.

```bash
_stglab_ctl() {
  KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${STGLAB_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${STGLAB_DIR:?run the Setup block first}/cache" --context "kind-${STGLAB_CLUSTER:?run the Setup block first}" "$@"
}
stglab() {
  [[ ${STGLAB_READY:-} == true ]] || { echo 'Setup did not finish; run the Setup block first.' >&2; return 1; }
  _stglab_ctl --namespace storage-debug "$@"
}
stglab_wait_ev() {
  local uid=$1 reason=$2 needle=$3
  for _ in $(seq 1 30); do
    stglab get events --field-selector "involvedObject.uid=$uid,reason=$reason" -o jsonpath='{.items[*].message}' | grep -Fq -- "$needle" && return 0
    sleep 2
  done
  return 1
}
stglab_setup() {
  local minor clusters nets kept_id
  if [[ ${STGLAB_CREATED:-} == true ]]; then
    echo "This shell already has a lab cluster ('${STGLAB_CLUSTER:-unknown}'); run Cleanup first." >&2; return 1
  fi
  if [[ -n ${STGLAB_DIR:-} || -n ${STGLAB_READY:-} ]]; then
    echo "This shell holds unfinished Setup state for '${STGLAB_CLUSTER:-unknown}' in '${STGLAB_DIR:-unknown}'; follow the failed-Setup recovery steps below before running Setup again." >&2; return 1
  fi
  if [[ ${BASH_VERSINFO[0]:-0} -lt 4 ]]; then
    echo "Bash 4 or later is required (found ${BASH_VERSION:-unknown})." >&2; return 1
  fi
  if ! command -v docker >/dev/null 2>&1 || ! command -v kind >/dev/null 2>&1 || ! command -v kubectl >/dev/null 2>&1; then
    echo 'Missing required tool: docker, kind, and kubectl must all be on PATH.' >&2; return 1
  fi
  minor=$(KUBERC=off KUBECTL_KUBERC=false command kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
  if [[ -z $minor || $minor -lt 36 || $minor -gt 38 ]]; then
    echo "kubectl client minor '${minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; return 1
  fi
  if ! STGLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $STGLAB_DOCKER_ID ]]; then
    echo 'Docker reported no daemon ID; start Docker and run Setup again.' >&2; unset STGLAB_DOCKER_ID; return 1
  fi
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters 2>/dev/null) || ! nets=$(docker network ls --format '{{.Name}}' 2>/dev/null); then
    echo 'Could not list kind clusters or Docker networks; verify kind and Docker, then run Setup again.' >&2; unset STGLAB_DOCKER_ID; return 1
  fi
  STGLAB_DIR=$(mktemp -d /tmp/cka-stglab.XXXXXXXX) || { unset STGLAB_DOCKER_ID; return 1; }
  STGLAB_SUFFIX=$(printf %s "${STGLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  STGLAB_CLUSTER="cka-stglab-$STGLAB_SUFFIX"
  if grep -qx -- "$STGLAB_CLUSTER" <<<"$clusters" || grep -qx -- "$STGLAB_CLUSTER" <<<"$nets"; then
    if rmdir -- "${STGLAB_DIR:?run the Setup block first}" 2>/dev/null; then
      unset STGLAB_DIR STGLAB_SUFFIX STGLAB_CLUSTER STGLAB_DOCKER_ID
      echo "Cluster or Docker network $STGLAB_CLUSTER already exists; run Setup again for a new name." >&2
    else
      echo "Cluster or Docker network $STGLAB_CLUSTER already exists and $STGLAB_DIR is not empty; clear $STGLAB_DIR, unset STGLAB_DIR STGLAB_SUFFIX STGLAB_CLUSTER STGLAB_DOCKER_ID, and run Setup again." >&2
    fi
    return 1
  fi
  if ! { [[ ${STGLAB_DIR:-} =~ ^/tmp/cka-stglab\.[[:alnum:]]{8}$ && -d $STGLAB_DIR && -n ${STGLAB_DOCKER_ID:-} ]] && printf '%s\n' "$STGLAB_DOCKER_ID" > "$STGLAB_DIR/docker-id"; }; then
    rmdir -- "${STGLAB_DIR:?run the Setup block first}" 2>/dev/null && unset STGLAB_DIR STGLAB_SUFFIX STGLAB_CLUSTER STGLAB_DOCKER_ID
    return 1
  fi
  printf 'STGLAB_DIR=%s\nSTGLAB_CLUSTER=%s\n%s\n' "$STGLAB_DIR" "$STGLAB_CLUSTER" 'STGLAB_DOCKER_ID=$(<"$STGLAB_DIR/docker-id")'
  if ! KIND_EXPERIMENTAL_PROVIDER=docker KIND_EXPERIMENTAL_DOCKER_NETWORK="${STGLAB_CLUSTER:?run the Setup block first}" kind create cluster --name "${STGLAB_CLUSTER:?run the Setup block first}" --kubeconfig "${STGLAB_DIR:?run the Setup block first}/kubeconfig" --wait 120s --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5; then
    echo 'kind create cluster failed; checking whether any cluster or network was left behind...' >&2
    if clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters 2>/dev/null) && nets=$(docker network ls --format '{{.Name}}' 2>/dev/null) && ! grep -qx -- "$STGLAB_CLUSTER" <<<"$clusters" && ! grep -qx -- "$STGLAB_CLUSTER" <<<"$nets"; then
      if [[ ${STGLAB_DIR:-} =~ ^/tmp/cka-stglab\.[[:alnum:]]{8}$ && -f $STGLAB_DIR/docker-id ]] && kept_id=$(<"$STGLAB_DIR/docker-id") && rm -f -- "${STGLAB_DIR:?run the Setup block first}/kubeconfig" "${STGLAB_DIR:?run the Setup block first}/kubeconfig.lock" && { [[ ${STGLAB_DIR:-} =~ ^/tmp/cka-stglab\.[[:alnum:]]{8}$ && -d $STGLAB_DIR && -n ${kept_id:-} ]] && rm -f -- "$STGLAB_DIR/docker-id" && rmdir -- "$STGLAB_DIR" || { [[ -d ${STGLAB_DIR:-} && -n ${kept_id:-} ]] && printf '%s\n' "$kept_id" > "$STGLAB_DIR/docker-id"; false; }; }; then
        unset STGLAB_DIR STGLAB_SUFFIX STGLAB_CLUSTER STGLAB_DOCKER_ID
        echo 'No cluster or lab network was left behind; run Setup again after resolving the error above.' >&2
      else
        echo "No cluster was left behind, but $STGLAB_DIR could not be removed; move out stray files, follow the failed-Setup recovery steps below, and run Setup again." >&2
      fi
    else
      echo "Setup stopped while $STGLAB_CLUSTER may exist or Docker did not answer; follow the failed-Setup recovery steps below before running Setup again." >&2
    fi
    return 1
  fi
  STGLAB_CREATED=true
  STGLAB_NODE=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get nodes --name "${STGLAB_CLUSTER:?run the Setup block first}") &&
    [[ $STGLAB_NODE == "$STGLAB_CLUSTER-control-plane" ]] &&
    mkdir -p "${STGLAB_DIR:?run the Setup block first}/work" &&
    _stglab_ctl create namespace storage-debug &&
    _stglab_ctl -n storage-debug wait --for=create serviceaccount/default --timeout=60s &&
    _stglab_ctl get storageclass standard &&
    _stglab_ctl -n local-path-storage wait --for=condition=Available deployment/local-path-provisioner --timeout=120s &&
    _stglab_ctl version | grep -Fx 'Server Version: v1.37.0' || {
      echo 'Post-create readiness check failed; run the Cleanup block, then run Setup again.' >&2; return 1
    }
  STGLAB_READY=true
  echo "Setup ready: $STGLAB_CLUSTER in $STGLAB_DIR (node $STGLAB_NODE)"
}
stglab_setup
```

Proceed only when Setup prints `Setup ready: ...`. Setup waits for `serviceaccount/default` ([ServiceAccount controller](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-controller)) and `local-path-provisioner` ([local-path-provisioner](https://github.com/rancher/local-path-provisioner)) rather than using a fixed `sleep`.

**Failed-Setup recovery:**

- **Failed before printing `STGLAB_DIR=...`**: fix the reported prerequisite and run Setup again.
- **Failed after `kind create cluster` succeeded** (`STGLAB_CREATED=true`, `STGLAB_READY` unset): run [Cleanup](#cleanup), then run Setup again.
- **Failed during `kind create cluster` with no cluster or network left behind** (or if another process already owned that name): do not delete another cluster; if `$STGLAB_DIR` remained (for example because of stray files), move out any stray files and clean the directory and shell variables with `[[ ${STGLAB_DIR:-} =~ ^/tmp/cka-stglab\.[[:alnum:]]{8}$ && -f $STGLAB_DIR/docker-id ]] && kept_id=$(<"$STGLAB_DIR/docker-id") && rm -f -- "${STGLAB_DIR:?run the Setup block first}/kubeconfig" "${STGLAB_DIR:?run the Setup block first}/kubeconfig.lock" && { [[ ${STGLAB_DIR:-} =~ ^/tmp/cka-stglab\.[[:alnum:]]{8}$ && -d $STGLAB_DIR && -n ${kept_id:-} ]] && rm -f -- "$STGLAB_DIR/docker-id" && rmdir -- "$STGLAB_DIR" && unset STGLAB_DIR STGLAB_SUFFIX STGLAB_CLUSTER STGLAB_DOCKER_ID || { [[ -d ${STGLAB_DIR:-} && -n ${kept_id:-} ]] && printf '%s\n' "$kept_id" > "$STGLAB_DIR/docker-id"; false; }; }`, then run Setup again.
- **Failed during `kind create cluster` while `$STGLAB_CLUSTER` appears in `kind get clusters` or `docker network ls`**: confirm `docker info --format '{{.ID}}'` still matches `$STGLAB_DOCKER_ID` and that this Setup run created `$STGLAB_CLUSTER`, then set `STGLAB_CREATED=true`, run [Cleanup](#cleanup), and run Setup again.

---

### Task 1: Diagnose and Fix a Missing StorageClass (and Verify `WaitForFirstConsumer`)

**Goal:** Diagnose why `broken-pvc-1` stays `Pending`, replace it with a `1Gi` `ReadWriteOnce` PVC using `standard`, and verify that it transitions from `ProvisioningFailed` to `WaitForFirstConsumer`.

Create the broken PVC and wait for `ProvisioningFailed`:

```bash
stglab apply -f - <<'EOF' &&
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: broken-pvc-1
spec:
  accessModes: [ReadWriteOnce]
  resources: {requests: {storage: 1Gi}}
  storageClassName: nonexistent-class
EOF
pvc_uid=$(stglab get pvc broken-pvc-1 -o jsonpath='{.metadata.uid}') &&
  stglab_wait_ev "$pvc_uid" ProvisioningFailed nonexistent-class &&
  stglab describe pvc broken-pvc-1 &&
  stglab get sc
```

**Hint:** Read `ProvisioningFailed` from `stglab describe pvc broken-pvc-1` and the real class name from `stglab get sc`. Because an explicit `storageClassName` is immutable on an existing PVC, delete `broken-pvc-1` and recreate it with `storageClassName: standard`, `ReadWriteOnce`, and `1Gi`, then inspect its `WaitForFirstConsumer` event.

<details>
<summary>Solution</summary>

```bash
stglab delete pvc broken-pvc-1 --wait=true &&
stglab apply -f - <<'EOF' &&
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: broken-pvc-1
spec:
  accessModes: [ReadWriteOnce]
  resources: {requests: {storage: 1Gi}}
  storageClassName: standard
EOF
pvc_uid=$(stglab get pvc broken-pvc-1 -o jsonpath='{.metadata.uid}') &&
  stglab_wait_ev "$pvc_uid" WaitForFirstConsumer 'waiting for first consumer' &&
  stglab describe pvc broken-pvc-1
```

</details>

**Check Task 1:**

```bash
stglab get pvc broken-pvc-1 -o custom-columns='PVC:.metadata.name,PHASE:.status.phase,SC:.spec.storageClassName,MODE:.spec.accessModes[*],REQ:.spec.resources.requests.storage'
stglab get events --field-selector "involvedObject.uid=$(stglab get pvc broken-pvc-1 -o jsonpath='{.metadata.uid}')" -o custom-columns='TYPE:.type,REASON:.reason,MSG:.message'
```

Expected output: `broken-pvc-1` shows `PHASE` `Pending`, `SC` `standard`, `MODE` `ReadWriteOnce`, `REQ` `1Gi`, and the UID-scoped events show `Normal` `WaitForFirstConsumer` (`waiting for first consumer to be created before binding`) with no `ProvisioningFailed`. If `SC`, `MODE`, or `REQ` differs, `ProvisioningFailed` is present, or `broken-pvc-1` bound before you observed `WaitForFirstConsumer`, Task 1 is incomplete.

---

### Task 2: Diagnose and Fix a Missing PVC Reference (`FailedScheduling`)

**Goal:** Diagnose why `broken-pod-1` stays `Pending` even though `correct-pvc` exists, fix `broken-pod-1` to mount `correct-pvc` at `/data`, and confirm that `correct-pvc` binds and `/data` is writable.

Create `correct-pvc` and `broken-pod-1` referencing `wrong-pvc-name`:

```bash
stglab apply -f - <<'EOF' &&
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: correct-pvc
spec:
  accessModes: [ReadWriteOnce]
  resources: {requests: {storage: 1Gi}}
  storageClassName: standard
---
apiVersion: v1
kind: Pod
metadata:
  name: broken-pod-1
spec:
  terminationGracePeriodSeconds: 1
  containers:
    - name: app
      image: busybox:1.36.1
      command: [sleep, "3600"]
      volumeMounts: [{name: data, mountPath: /data}]
  volumes:
    - name: data
      persistentVolumeClaim: {claimName: wrong-pvc-name}
EOF
pod_uid=$(stglab get pod broken-pod-1 -o jsonpath='{.metadata.uid}') &&
  stglab_wait_ev "$pod_uid" FailedScheduling wrong-pvc-name &&
  stglab describe pod broken-pod-1
```

**Hint:** Compare `claimName` in `broken-pod-1` against `stglab get pvc`. Pod `spec.volumes` is immutable, so delete `broken-pod-1` and recreate it referencing `claimName: correct-pvc` mounted at `/data`. Once the scheduler selects a candidate node for `broken-pod-1`, `correct-pvc` (`WaitForFirstConsumer`) binds in `PreBind` before scheduling completes.

<details>
<summary>Solution</summary>

```bash
stglab delete pod broken-pod-1 --wait=true &&
stglab apply -f - <<'EOF' &&
apiVersion: v1
kind: Pod
metadata:
  name: broken-pod-1
spec:
  terminationGracePeriodSeconds: 1
  containers:
    - name: app
      image: busybox:1.36.1
      command: [sleep, "3600"]
      volumeMounts: [{name: data, mountPath: /data}]
  volumes:
    - name: data
      persistentVolumeClaim: {claimName: correct-pvc}
EOF
stglab wait --for=condition=Ready pod/broken-pod-1 --timeout=120s &&
  stglab get pvc correct-pvc &&
  stglab get pod broken-pod-1
```

</details>

**Check Task 2:**

```bash
stglab get pod broken-pod-1 -o custom-columns='POD:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,CLAIM:.spec.volumes[*].persistentVolumeClaim.claimName,MOUNT:.spec.containers[0].volumeMounts[*].mountPath'
stglab get pvc correct-pvc -o custom-columns='PVC:.metadata.name,PHASE:.status.phase,PV:.spec.volumeName'
stglab exec broken-pod-1 -- sh -c 'p=$(mktemp /data/.probe.XXXXXX) && printf ok > "$p" && cat "$p" && rm -f -- "$p"'
```

Expected output: `broken-pod-1` shows `READY` `True`, `CLAIM` `correct-pvc`, `MOUNT` `/data`; `correct-pvc` shows `PHASE` `Bound` with a `pvc-...` PV name; and the temporary write probe prints `ok` without modifying existing files in `/data`. If `READY` is not `True`, `CLAIM` is `<none>` (such as an `emptyDir` shortcut) or another name, `correct-pvc` is not `Bound`, or the write probe fails, Task 2 is incomplete.

---

### Task 3: Diagnose and Fix a `hostPath` Type Check Failure

**Goal:** Diagnose why `broken-pod-2` fails to mount its `hostPath` volume at `/tmp/stglab-${STGLAB_SUFFIX}/app-data`, fix `broken-pod-2` to use `type: DirectoryOrCreate` on that same path, and confirm it reaches `Ready` and can write to `/data`.

Because `hostPath` `TearDown()` does not delete directories created on the node, this task uses `/tmp/stglab-${STGLAB_SUFFIX}/app-data`. Reproducing the broken `FailedMount` error requires a fresh lab cluster (or a new node path and recreated Pod), since running the `DirectoryOrCreate` solution leaves the directory behind on the node.

```bash
STGLAB_HOSTPATH="/tmp/stglab-${STGLAB_SUFFIX:?run the Setup block first}/app-data" &&
stglab apply -f - <<EOF &&
apiVersion: v1
kind: Pod
metadata:
  name: broken-pod-2
spec:
  terminationGracePeriodSeconds: 1
  containers:
    - name: app
      image: busybox:1.36.1
      command: [sleep, "3600"]
      volumeMounts: [{name: data, mountPath: /data}]
  volumes:
    - name: data
      hostPath: {path: ${STGLAB_HOSTPATH}, type: Directory}
EOF
pod_uid=$(stglab get pod broken-pod-2 -o jsonpath='{.metadata.uid}') &&
  stglab_wait_ev "$pod_uid" FailedMount 'hostPath type check failed' &&
  stglab describe pod broken-pod-2
```

**Hint:** Read `FailedMount` (`hostPath type check failed`). Replace `broken-pod-2` with `type: DirectoryOrCreate` keeping the exact same `path: $STGLAB_HOSTPATH` and `mountPath: /data`. Remember that `DirectoryOrCreate` is convenient for this isolated lab, whereas production workloads should avoid `hostPath`.

<details>
<summary>Solution</summary>

```bash
stglab delete pod broken-pod-2 --wait=true &&
stglab apply -f - <<EOF &&
apiVersion: v1
kind: Pod
metadata:
  name: broken-pod-2
spec:
  terminationGracePeriodSeconds: 1
  containers:
    - name: app
      image: busybox:1.36.1
      command: [sleep, "3600"]
      volumeMounts: [{name: data, mountPath: /data}]
  volumes:
    - name: data
      hostPath: {path: ${STGLAB_HOSTPATH:?run Task 3 setup first}, type: DirectoryOrCreate}
EOF
stglab wait --for=condition=Ready pod/broken-pod-2 --timeout=120s &&
  stglab get pod broken-pod-2
```

</details>

**Check Task 3:**

```bash
stglab get pod broken-pod-2 -o custom-columns='POD:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,PATH:.spec.volumes[0].hostPath.path,TYPE:.spec.volumes[0].hostPath.type,MOUNT:.spec.containers[0].volumeMounts[0].mountPath'
printf 'expected_path=%s\n' "${STGLAB_HOSTPATH:?run Task 3 setup first}" && stglab exec broken-pod-2 -- sh -c 'p=$(mktemp /data/.probe.XXXXXX) && printf ok > "$p" && cat "$p" && rm -f -- "$p"'
```

Expected output: `broken-pod-2` shows `READY` `True`, `PATH` matching `expected_path=/tmp/stglab-.../app-data`, `TYPE` `DirectoryOrCreate`, `MOUNT` `/data`, and the write probe prints `ok`. If `READY` is not `True`, `PATH` differs from `expected_path`, `TYPE` is not `DirectoryOrCreate`, or the write probe fails, Task 3 is incomplete.

---

### Task 4: Diagnose and Fix a Non-Root Write Permission Error (`fsGroup`)

**Goal:** Diagnose why `perm-pod` reaches `Ready` on a `local` PersistentVolume (`perm-pv` / `perm-pvc`) yet fails to write `/data/app.log` as UID `1000`, then replace `perm-pod` with Pod `securityContext.fsGroup: 1000` (keeping `runAsUser: 1000` and `runAsNonRoot: true`) so the new Pod writes its own `metadata.uid` to `/data/app.log` without running as root.

Why a `local` PV here? `hostPath` volumes (including kind's default `rancher.io/local-path` PVs) set `Managed: false` so kubelet skips `fsGroup`, whereas `local` PersistentVolumes have `Managed: !readOnly` and apply `fsGroup`. Reproducing the broken permission error requires a fresh lab cluster (or a new empty per-attempt `local` volume and recreated Pod), because a prior completed run leaves `app.log` and group ownership behind on the node directory.

```bash
STGLAB_PERMPATH="/tmp/stglab-${STGLAB_SUFFIX:?run the Setup block first}/perm-data" &&
stglab apply -f - <<EOF &&
apiVersion: v1
kind: Pod
metadata:
  name: perm-dir-init
spec:
  restartPolicy: Never
  containers:
    - name: init
      image: busybox:1.36.1
      command: [sh, -c, 'chmod 0755 /prep && ls -ld /prep']
      volumeMounts: [{name: prep, mountPath: /prep}]
  volumes:
    - name: prep
      hostPath: {path: ${STGLAB_PERMPATH}, type: DirectoryOrCreate}
EOF
stglab wait --for=jsonpath='{.status.phase}'=Succeeded pod/perm-dir-init --timeout=120s &&
stglab delete pod perm-dir-init --wait=true &&
stglab apply -f - <<EOF &&
apiVersion: v1
kind: PersistentVolume
metadata:
  name: perm-pv
spec:
  capacity: {storage: 1Gi}
  volumeMode: Filesystem
  accessModes: [ReadWriteOnce]
  persistentVolumeReclaimPolicy: Retain
  storageClassName: manual-local
  local: {path: ${STGLAB_PERMPATH}}
  nodeAffinity:
    required:
      nodeSelectorTerms:
        - matchExpressions:
            - key: kubernetes.io/hostname
              operator: In
              values: [${STGLAB_NODE:?run the Setup block first}]
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: perm-pvc
spec:
  accessModes: [ReadWriteOnce]
  resources: {requests: {storage: 1Gi}}
  storageClassName: manual-local
---
apiVersion: v1
kind: Pod
metadata:
  name: perm-pod
spec:
  terminationGracePeriodSeconds: 1
  containers:
    - name: app
      image: busybox:1.36.1
      securityContext: {runAsUser: 1000, runAsNonRoot: true}
      command: [sh, -c, 'id; ls -ld /data; touch /data/app.log 2>&1 || true; sleep 3600']
      volumeMounts: [{name: data, mountPath: /data}]
  volumes:
    - name: data
      persistentVolumeClaim: {claimName: perm-pvc}
EOF
stglab wait --for=condition=Ready pod/perm-pod --timeout=120s &&
  { found=0; for _ in $(seq 1 15); do
      stglab logs perm-pod 2>/dev/null | grep -Fq 'Permission denied' && { found=1; break; }
      sleep 1
    done; [[ $found -eq 1 ]]; } &&
  stglab get pvc perm-pvc &&
  stglab logs perm-pod
```

Notice the observed logs: `perm-pvc` is `Bound` and `perm-pod` is `Running` (no `FailedMount`), yet `id` prints `uid=1000 gid=0(root) groups=0(root)`, `ls -ld /data` shows `drwxr-xr-x 2 root root`, and `touch: /data/app.log: Permission denied` fails because `/data` is owned by `root:root`. After adding `fsGroup: 1000`, kubelet updates `/data` to group `1000` (`drwxrwsr-x 2 root 1000`) and adds `1000` to the container's groups.

**Hint:** Do **not** switch `perm-pod` back to `root`. Delete `perm-pod` and recreate it with Pod-level `securityContext.fsGroup: 1000` (and optional `fsGroupChangePolicy: OnRootMismatch`) while keeping container-level `runAsUser: 1000` and `runAsNonRoot: true`, expose `metadata.uid` via an environment variable, and write `pod_uid=$POD_UID` to `/data/app.log`.

<details>
<summary>Solution</summary>

```bash
stglab delete pod perm-pod --wait=true &&
stglab apply -f - <<'EOF' &&
apiVersion: v1
kind: Pod
metadata:
  name: perm-pod
spec:
  terminationGracePeriodSeconds: 1
  securityContext: {fsGroup: 1000, fsGroupChangePolicy: OnRootMismatch}
  containers:
    - name: app
      image: busybox:1.36.1
      securityContext: {runAsUser: 1000, runAsNonRoot: true}
      env:
        - name: POD_UID
          valueFrom: {fieldRef: {fieldPath: metadata.uid}}
      command: [sh, -c, 'printf "pod_uid=%s\n" "$POD_UID" > /data/app.log && sleep 3600']
      volumeMounts: [{name: data, mountPath: /data}]
  volumes:
    - name: data
      persistentVolumeClaim: {claimName: perm-pvc}
EOF
stglab wait --for=condition=Ready pod/perm-pod --timeout=120s &&
  { found=0; for _ in $(seq 1 15); do
      stglab exec perm-pod -- test -s /data/app.log 2>/dev/null && { found=1; break; }
      sleep 1
    done; [[ $found -eq 1 ]]; } &&
  stglab exec perm-pod -- id &&
  stglab exec perm-pod -- ls -ld /data &&
  stglab exec perm-pod -- cat /data/app.log
```

</details>

**Check Task 4:**

```bash
stglab get pod perm-pod -o custom-columns='POD:.metadata.name,UID:.metadata.uid,READY:.status.conditions[?(@.type=="Ready")].status,FSGROUP:.spec.securityContext.fsGroup,NONROOT:.spec.containers[0].securityContext.runAsNonRoot,POD_NONROOT:.spec.securityContext.runAsNonRoot,CLAIM:.spec.volumes[0].persistentVolumeClaim.claimName,MOUNT:.spec.containers[0].volumeMounts[0].mountPath'
stglab exec perm-pod -- sh -c 'printf "id_u=%s id_G=%s\n" "$(id -u)" "$(id -G)"; cat /data/app.log; p=$(mktemp /data/.probe.XXXXXX) && printf ok > "$p" && rm -f -- "$p" && echo writable'
```

Expected output: `perm-pod` shows `READY` `True`, `FSGROUP` `1000`, `NONROOT` or `POD_NONROOT` `true` (not `false` on the container), `CLAIM` `perm-pvc`, `MOUNT` `/data`; `exec` prints `id_u=1000`, `id_G` containing `1000`, `pod_uid=<same UID shown in the UID column>`, and `writable`. If `FSGROUP` is not `1000`, `id_u` is `0` (running as root), `NONROOT` is unset/false, `pod_uid=` is missing or from an older Pod, or `writable` fails, Task 4 is incomplete.

---

### Task 5: Diagnose a Storage `ResourceQuota` Admission Rejection

**Goal:** Observe how a `ResourceQuota` (`storage-cap`, `requests.storage: 5Gi`) rejects an oversized `10Gi` probe PVC at admission with HTTP `403 Forbidden` (leaving no PVC for `get`/`describe`), inspect the quota's `Used` vs. `Hard` values, and create `quota-pvc` at `1Gi` (`ReadWriteOnce`, `storageClassName: standard`) without raising `storage-cap` or deleting earlier PVCs.

Create `storage-cap` (`5Gi`) and wait until the quota controller populates `.status.used`:

```bash
stglab apply -f - <<'EOF' &&
apiVersion: v1
kind: ResourceQuota
metadata:
  name: storage-cap
spec:
  hard: {requests.storage: 5Gi}
EOF
{ found=0; for _ in $(seq 1 30); do
    stglab get resourcequota storage-cap -o jsonpath='{.status.used.requests\.storage}' | grep -q . && { found=1; break; }
    sleep 1
  done; [[ $found -eq 1 ]]; } &&
stglab describe resourcequota storage-cap
```

Submit an oversized `10Gi` probe (`quota-probe-pvc`) with `--dry-run=server` (so admission runs without leaking a PVC if the quota were missing) and observe `Error from server (Forbidden): ... exceeded quota: storage-cap, requested: requests.storage=10Gi, used: requests.storage=3Gi, limited: requests.storage=5Gi`, followed by `Error from server (NotFound): persistentvolumeclaims "quota-probe-pvc" not found`:

```bash
stglab create --dry-run=server -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: quota-probe-pvc
spec:
  accessModes: [ReadWriteOnce]
  resources: {requests: {storage: 10Gi}}
  storageClassName: standard
EOF
stglab get pvc quota-probe-pvc
```

**Hint:** Compare `Used` (`3Gi` across `broken-pvc-1`, `correct-pvc`, and `perm-pvc`) against `Hard` (`5Gi`) in `stglab describe resourcequota storage-cap`. Keep `storage-cap` at `5Gi` and earlier PVCs intact, and create `quota-pvc` requesting `1Gi` (`ReadWriteOnce`, `storageClassName: standard`).

<details>
<summary>Solution</summary>

```bash
stglab apply -f - <<'EOF' &&
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: quota-pvc
spec:
  accessModes: [ReadWriteOnce]
  resources: {requests: {storage: 1Gi}}
  storageClassName: standard
EOF
stglab wait --for='jsonpath={.status.used.requests\.storage}=4Gi' resourcequota/storage-cap --timeout=60s &&
  stglab get pvc quota-pvc &&
  stglab describe resourcequota storage-cap
```

</details>

**Check Task 5:**

```bash
stglab get resourcequota storage-cap -o custom-columns='QUOTA:.metadata.name,USED:.status.used.requests\.storage,HARD:.spec.hard.requests\.storage'
stglab get pvc quota-pvc -o custom-columns='PVC:.metadata.name,SC:.spec.storageClassName,MODE:.spec.accessModes[*],REQ:.spec.resources.requests.storage'
```

Expected output: `storage-cap` shows `USED` `4Gi` and `HARD` `5Gi`; `quota-pvc` shows `SC` `standard`, `MODE` `ReadWriteOnce`, and `REQ` `1Gi`. If `HARD` is not `5Gi`, `USED` is not `4Gi` (for example if an earlier PVC was deleted or an extra claim remains), or `quota-pvc` is missing or uses another class, mode, or size, Task 5 is incomplete.

---

### Task 6: Cross-Layer Inspection Drill and Evidence Summary

**Goal:** Inspect the remaining cluster layers not printed in Tasks 1–5 (PVs, in-pod `df -h`, CSI API objects, `local-path-storage` provisioner, node `Conditions`, and chronological namespace events via `kubectl events`) and write a 5-line diagnostic evidence file to `"$STGLAB_DIR/work/evidence.txt"`.

Run the cross-layer inspection drill first:

```bash
stglab get pv &&
  stglab exec broken-pod-1 -- df -h /data &&
  stglab get csidrivers &&
  stglab get csinode &&
  stglab get volumeattachment &&
  stglab get pods -n local-path-storage &&
  node_desc=$(stglab describe node "${STGLAB_NODE:?run the Setup block first}") && grep -A6 '^Conditions:' <<<"$node_desc" &&
  ev=$(stglab events) && tail -n 15 <<<"$ev"
```

**Hint:** Query all five fields into variables first (so a failed query never truncates an existing file), then write five `key=value` lines into `"${STGLAB_DIR:?run the Setup block first}/work/evidence.txt"`: `correct_pvc_volume`, `perm_pv_reclaim`, `standard_binding_mode`, `quota_hard`, and `perm_pod_uid`.

<details>
<summary>Solution</summary>

```bash
v1=$(stglab get pvc correct-pvc -o jsonpath='{.spec.volumeName}') &&
  v2=$(stglab get pv perm-pv -o jsonpath='{.spec.persistentVolumeReclaimPolicy}') &&
  v3=$(stglab get sc standard -o jsonpath='{.volumeBindingMode}') &&
  v4=$(stglab get resourcequota storage-cap -o jsonpath='{.spec.hard.requests\.storage}') &&
  v5=$(stglab exec perm-pod -- id -u) &&
  [[ -n $v1 && -n $v2 && -n $v3 && -n $v4 && -n $v5 ]] &&
  tmp=$(mktemp "${STGLAB_DIR:?run the Setup block first}/work/evidence.XXXXXX") &&
  printf 'correct_pvc_volume=%s\nperm_pv_reclaim=%s\nstandard_binding_mode=%s\nquota_hard=%s\nperm_pod_uid=%s\n' \
    "$v1" "$v2" "$v3" "$v4" "$v5" > "$tmp" &&
  mv -f -- "$tmp" "${STGLAB_DIR:?run the Setup block first}/work/evidence.txt" &&
  cat "${STGLAB_DIR:?run the Setup block first}/work/evidence.txt"
```

</details>

**Check Task 6:**

```bash
stglab get pvc correct-pvc -o jsonpath='correct_pvc_volume={.spec.volumeName}{"\n"}' && stglab get pv perm-pv -o jsonpath='perm_pv_reclaim={.spec.persistentVolumeReclaimPolicy}{"\n"}' && stglab get sc standard -o jsonpath='standard_binding_mode={.volumeBindingMode}{"\n"}' && stglab get resourcequota storage-cap -o jsonpath='quota_hard={.spec.hard.requests\.storage}{"\n"}' && uid=$(stglab exec perm-pod -- id -u) && printf 'perm_pod_uid=%s\n' "$uid"
awk '{print NR ": " $0}' "${STGLAB_DIR:?run the Setup block first}/work/evidence.txt"
```

Expected output: the first command prints five live `key=value` lines (`correct_pvc_volume=pvc-...`, `perm_pv_reclaim=Retain`, `standard_binding_mode=WaitForFirstConsumer`, `quota_hard=5Gi`, `perm_pod_uid=1000`), and `awk` prints records `1:` through `5:` from `evidence.txt` matching every live `key=value` pair (and no record `6:`). If `evidence.txt` is missing, has fewer or more than five logical records (including an unterminated sixth line), or any value differs from the live output above, Task 6 is incomplete.

**Success Criteria:**

- [ ] Task 1 passed: diagnosed `ProvisioningFailed` for a missing `StorageClass`, replaced `broken-pvc-1` with `standard`, and observed `WaitForFirstConsumer`.
- [ ] Task 2 passed: diagnosed `FailedScheduling` for a missing PVC reference, fixed `broken-pod-1` to mount `correct-pvc` at `/data`, and verified binding and writes.
- [ ] Task 3 passed: diagnosed `hostPath type check failed` on a fresh per-run path and fixed `broken-pod-2` with `DirectoryOrCreate`.
- [ ] Task 4 passed: separated a running container write permission error from `FailedMount` and fixed `perm-pod` with `fsGroup: 1000` while staying non-root (`UID 1000`).
- [ ] Task 5 passed: observed HTTP `403 Forbidden` admission rejection under `ResourceQuota` (with `get` returning `NotFound`) and created `quota-pvc` within the `5Gi` cap (`USED` `4Gi`).
- [ ] Task 6 passed: ran the cross-layer inspection drill and recorded verified cluster facts in `$STGLAB_DIR/work/evidence.txt`.

---

### Cleanup

Cleanup removes only the kind cluster, dedicated Docker network, and temporary directory created by Setup. Copied alone into a new terminal, it refuses and touches nothing. It verifies that `STGLAB_DIR` matches `/tmp/cka-stglab.XXXXXXXX`, that `STGLAB_CLUSTER` is derived from that directory's suffix, and that Docker still answers with the exact daemon ID recorded in `$STGLAB_DIR/docker-id`; each destructive line carries its own single-line guard, deletes the cluster through `$STGLAB_DIR/kubeconfig`, handles a stale `kubeconfig.lock` once `kind get clusters` confirms the cluster is gone, removes only the dedicated `$STGLAB_CLUSTER` Docker network, and writes `docker-id` back if `rmdir` fails.

```bash
stglab_cleanup() {
  local clusters nets daemon recorded extra del_rc=0
  [[ ${STGLAB_CREATED:-} == true && -n ${STGLAB_CLUSTER:-} && -d ${STGLAB_DIR:-} && -n ${STGLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1
  }
  if [[ ! $STGLAB_DIR =~ ^/tmp/cka-stglab\.[[:alnum:]]{8}$ ||
    $STGLAB_CLUSTER != "cka-stglab-$(printf %s "${STGLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$STGLAB_DIR and $STGLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$STGLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$STGLAB_DOCKER_ID" ]]; then
    echo "The daemon record $STGLAB_DIR/docker-id is missing or differs from STGLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run Cleanup again." >&2; return 1
  fi
  [[ ${STGLAB_CREATED:-} == true && ${STGLAB_DIR:-} =~ ^/tmp/cka-stglab\.[[:alnum:]]{8}$ && ${STGLAB_CLUSTER:-} == "cka-stglab-$(printf %s "${STGLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" && -n ${STGLAB_DOCKER_ID:-} && -f $STGLAB_DIR/docker-id && $(<"$STGLAB_DIR/docker-id") == "$STGLAB_DOCKER_ID" && $(docker info --format '{{.ID}}' 2>/dev/null) == "$STGLAB_DOCKER_ID" ]] && KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "${STGLAB_CLUSTER:?run the Setup block first}" --kubeconfig "${STGLAB_DIR:?run the Setup block first}/kubeconfig" || del_rc=$?
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $STGLAB_DIR until deletion of $STGLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$STGLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $STGLAB_CLUSTER (exit $del_rc); fix the error above and run Cleanup again." >&2; return 1
  fi
  if ! nets=$(docker network ls --format '{{.Name}}'); then
    echo "Cannot list Docker networks; kept $STGLAB_DIR until removal of network $STGLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$STGLAB_CLUSTER" <<<"$nets"; then
    [[ ${STGLAB_CREATED:-} == true && ${STGLAB_DIR:-} =~ ^/tmp/cka-stglab\.[[:alnum:]]{8}$ && ${STGLAB_CLUSTER:-} == "cka-stglab-$(printf %s "${STGLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" && -n ${STGLAB_DOCKER_ID:-} && -f $STGLAB_DIR/docker-id && $(<"$STGLAB_DIR/docker-id") == "$STGLAB_DOCKER_ID" && $(docker info --format '{{.ID}}' 2>/dev/null) == "$STGLAB_DOCKER_ID" ]] && docker network rm -- "${STGLAB_CLUSTER:?run the Setup block first}" || return
    if ! nets=$(docker network ls --format '{{.Name}}') || grep -qx -- "$STGLAB_CLUSTER" <<<"$nets"; then
      echo "Docker still lists network $STGLAB_CLUSTER; run Cleanup again." >&2; return 1
    fi
  fi
  [[ ${STGLAB_DIR:-} =~ ^/tmp/cka-stglab\.[[:alnum:]]{8}$ && -d $STGLAB_DIR && -n ${recorded:-} ]] && rm -rf -- "${STGLAB_DIR:?run the Setup block first}/cache" "${STGLAB_DIR:?run the Setup block first}/work" && rm -f -- "${STGLAB_DIR:?run the Setup block first}/kubeconfig" "${STGLAB_DIR:?run the Setup block first}/kubeconfig.lock" && if ! extra=$(find "${STGLAB_DIR:?run the Setup block first}" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $STGLAB_DIR holds unexpected files (${extra:-unreadable}); move them out and run Cleanup again." >&2; return 1; fi && { rm -f -- "$STGLAB_DIR/docker-id" && rmdir -- "$STGLAB_DIR" || { [[ -d ${STGLAB_DIR:-} && -n ${recorded:-} ]] && printf '%s\n' "$recorded" > "$STGLAB_DIR/docker-id"; false; }; } || return
  echo "Removed kind cluster $STGLAB_CLUSTER, Docker network $STGLAB_CLUSTER, and $STGLAB_DIR."
  unset STGLAB_CREATED STGLAB_READY STGLAB_CLUSTER STGLAB_SUFFIX STGLAB_DIR STGLAB_DOCKER_ID STGLAB_NODE STGLAB_HOSTPATH STGLAB_PERMPATH
  unset -f _stglab_ctl stglab stglab_wait_ev stglab_setup stglab_cleanup
}
stglab_cleanup
```

If you lose the Bash session before running Cleanup, recover in a new Bash shell by setting `STGLAB_DIR` to the exact `/tmp/cka-stglab.XXXXXXXX` directory printed by Setup (`ls -d /tmp/cka-stglab.*` lists run folders), deriving `STGLAB_CLUSTER="cka-stglab-$(printf %s "${STGLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')"`, and reading the recorded daemon ID from the folder with `STGLAB_DOCKER_ID=$(<"$STGLAB_DIR/docker-id")` (never from whatever daemon Docker happens to point at now; leave any folder without `docker-id` alone). Confirm whether `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` or `docker network ls --format '{{.Name}}'` lists `$STGLAB_CLUSTER`: if either lists it and you know this Setup created it, set `STGLAB_CREATED=true` and run the Cleanup block above; if both queries succeed and neither lists `$STGLAB_CLUSTER`, you can remove only the recorded run directory with the failed-Setup directory-cleanup command above (or set `STGLAB_CREATED=true` and run Cleanup). Do this only for a run directory and cluster you know this exercise created.

---

## Sources

- [Kubernetes v1.37: Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/) (binding, access modes, retroactive default StorageClass assignment, Storage Object in Use Protection, volume expansion and failure recovery) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/) and [Volume Attributes Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-attributes-classes/) (default StorageClass, `volumeBindingMode`, `allowVolumeExpansion`, `reclaimPolicy`, `volumeAttributesClassName`) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/) and [Volume Types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath) (`hostPath` security risks, `local`, `persistentVolumeClaim`, `csi`) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Dynamic Volume Provisioning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/dynamic-provisioning/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Configure a Security Context for a Pod or Container](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/) (`fsGroup`, `fsGroupChangePolicy`, CSI delegation) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Resource Quotas](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/) and [Limit Ranges](https://v1-37.docs.kubernetes.io/docs/concepts/policy/limit-range/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Force Delete StatefulSet Pods](https://v1-37.docs.kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/) and [Node Shutdowns](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/node-shutdown/) (`out-of-service` taint and forced storage detach on timeout) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Pods](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/#pod-update-and-replacement), [Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase), [Debug Pods](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-pods/), and [Debug Running Pods](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Pod Security Standards](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/), [Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#max-surge), and [StatefulSets](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 API Reference: CSIDriver](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-driver-v1/), [CSINode](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-node-v1/), and [VolumeAttachment](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/volume-attachment-v1/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: kubectl Reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_get/) ([describe](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_describe/), [events](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_events/), [exec](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_exec/), [logs](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/), [patch](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_patch/), [kuberc](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/kuberc/)) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go): `ValidatePersistentVolumeClaimUpdate`, [`storage/validation.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/storage/validation/validation.go), [`pv_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go), [`pv_helpers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/component-helpers/storage/volume/pv_helpers.go), [`pvc_protection_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/pvcprotection/pvc_protection_controller.go), [`volume_binding.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumebinding/volume_binding.go), [`volume_restrictions.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumerestrictions/volume_restrictions.go), [`host_path.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/hostpath/host_path.go), [`local.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/local/local.go), [`nfs.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/nfs/nfs.go), [`volume_linux.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/volume_linux.go), [`csi_mounter.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/csi/csi_mounter.go), [`csi_util.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/csi/csi_util.go), [`volume_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/volumemanager/volume_manager.go), [`reconciler.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/attachdetach/reconciler/reconciler.go), [`limitranger/admission.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/limitranger/admission.go), [`persistent_volume_claims.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/quota/v1/evaluator/core/persistent_volume_claims.go), and [`events.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/events/events.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes CSI GA announcement](https://kubernetes.io/blog/2019/01/15/container-storage-interface-ga/), [external-provisioner](https://github.com/kubernetes-csi/external-provisioner), [external-attacher](https://github.com/kubernetes-csi/external-attacher), and [external-resizer](https://github.com/kubernetes-csi/external-resizer)
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) and [Rancher local-path-provisioner](https://github.com/rancher/local-path-provisioner)

---

## Next Module

Continue to the [Part 4 Cumulative Quiz](../part4-cumulative-quiz/) to test your storage knowledge before moving into broader Kubernetes troubleshooting.
