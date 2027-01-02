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

Picture a routine rollout where new Pods freeze in `ContainerCreating`. The container image pulls cleanly, the application code has not changed, and the scheduler already picked a node—yet the container never starts because Kubernetes cannot attach or mount its data directory. Restarting Pods in a loop does nothing when the break sits outside the container, somewhere in the handoff between the claim, the backing volume, the storage driver, the node, and the container's filesystem permissions.

Storage problems feel mysterious at first because Kubernetes splits storage across five independent components:

- **`kube-scheduler`** picks a node for the Pod and checks that referenced PVCs exist and can satisfy node topology constraints ([Volume binding mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)).
- **PersistentVolume controller** (inside `kube-controller-manager`) binds PVCs to matching PVs and triggers dynamic provisioning ([Binding](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#binding)).
- **External provisioner** (such as a Container Storage Interface, or CSI, `external-provisioner` sidecar) calls the storage backend to create a volume when dynamic provisioning is requested ([Dynamic Volume Provisioning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/dynamic-provisioning/#enabling-dynamic-provisioning), [external-provisioner](https://github.com/kubernetes-csi/external-provisioner)).
- **Attach/Detach controller** and CSI `external-attacher` coordinate attaching block volumes to nodes through `VolumeAttachment` objects ([VolumeAttachment API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/volume-attachment-v1/#VolumeAttachment), [external-attacher](https://github.com/kubernetes-csi/external-attacher)).
- **`kubelet`** (with a CSI node plugin when CSI is used) formats and mounts the volume into the container's filesystem ([Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#how-volumes-work)).

Because each layer handles a separate handoff, a single symptom like `Pending`, `FailedMount`, or `Permission denied` never names the root cause by itself. Both the CKA exam and real incidents reward engineers who find the exact broken handoff before touching anything—avoiding destructive shortcuts like deleting a PVC without checking its reclaim policy or force-deleting a Pod on an unreachable node while the old container may still be writing to disk.

---

## Start With the Storage Failure Model

The fastest way to debug Kubernetes storage is to walk the dependency chain from **consumer to supplier**. A Pod names a PVC in its own namespace ([Claims As Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#claims-as-volumes)). That PVC asks for capacity, access modes, and a `StorageClass`. The `StorageClass` names a provisioner and binding mode. The PV represents the backing storage, and `kubelet` mounts that storage into the container.

Always start at the Pod and follow the chain down until one layer shows the break:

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

Walking from consumer to supplier eliminates dead ends immediately. If a Pod names a PVC that does not exist, inspecting PVs and `StorageClass` objects wastes time. If a PVC is `Pending` because its `StorageClass` is misspelled, node mount logs are irrelevant. And if the PVC is already `Bound` while the Pod emits `FailedMount`, claim binding succeeded—the fault lives downstream at node attach, mount, host-path checks, or driver setup.

### Everyday Inspection Commands

The read-only templates below use uppercase placeholders (`POD_NAME`, `PVC_NAME`, `PV_NAME`, `STORAGECLASS_NAME`, `NAMESPACE_NAME`, `CSI_NAMESPACE`). None of them modifies cluster state.

**Pod inspection** ([kubectl describe](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_describe/), [kubectl logs](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/)):

```bash
kubectl describe pod POD_NAME -n NAMESPACE_NAME
kubectl get pod POD_NAME -n NAMESPACE_NAME -o yaml
kubectl logs POD_NAME -n NAMESPACE_NAME
```

`kubectl describe pod` shows Pod status and recent controller events together ([Debug Pods](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-pods/)). Use `kubectl logs` only after a container actually starts ([Debug Running Pods](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/)); while a Pod sits in `Pending` or `ContainerCreating`, events carry the real error.

**PVC, PV, and StorageClass inspection** ([kubectl get](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_get/#synopsis)):

```bash
# PVCs are namespace-scoped
kubectl get pvc -n NAMESPACE_NAME
kubectl describe pvc PVC_NAME -n NAMESPACE_NAME
kubectl get pvc PVC_NAME -n NAMESPACE_NAME -o yaml

# PVs and StorageClasses are cluster-scoped (no -n flag)
kubectl get pv
kubectl describe pv PV_NAME
kubectl get sc
kubectl describe sc STORAGECLASS_NAME
```

A `Bound` PVC means Kubernetes matched or provisioned a PV; `Pending` means binding has not completed yet ([Binding](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#binding)). On a PV, watch both `STATUS` and `RECLAIM POLICY`: when a PVC is deleted and its PV has `Retain`, the PV enters `Released` (keeping `spec.claimRef` pointing at the old claim) and will not automatically bind to a new claim ([Reclaiming](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#reclaiming)). On a `StorageClass`, check `provisioner`, `reclaimPolicy`, `volumeBindingMode`, `allowVolumeExpansion`, and backend `parameters` ([StorageClass objects](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#storageclass-objects)).

**Chronological events** ([kubectl events](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_events/), [`events.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/events/events.go)):

```bash
kubectl events -n NAMESPACE_NAME
kubectl events -n NAMESPACE_NAME --for pvc/PVC_NAME
kubectl events -n NAMESPACE_NAME --for pod/POD_NAME
```

Prefer `kubectl events` over sorting `kubectl get events` by `.lastTimestamp`, because `kubectl events` orders chronologically across `series.lastObservedTime`, `lastTimestamp`, and `eventTime`, and `--for TYPE/NAME` scopes by both kind and name so a Pod and PVC with the same name never collide. Events expire quickly, so capture both `Reason` and `Message` while the failure is active—generic reasons like `FailedMount` or `ProvisioningFailed` put the actual cause in the message.

**CSI driver objects** ([CSIDriver API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-driver-v1/#CSIDriver), [CSINode API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-node-v1/#CSINode)):

```bash
kubectl get csidrivers
kubectl get csinode
kubectl get volumeattachment
kubectl get pods -n CSI_NAMESPACE
kubectl logs -n CSI_NAMESPACE CSI_POD_NAME -c CONTAINER_NAME
```

Open CSI objects and logs when events point to external provisioning, driver registration, volume attachment, or cloud backend rejections. Driver namespaces vary by distribution (`kube-system` is common, while kind's built-in `rancher.io/local-path` provisioner runs in `local-path-storage`).

**Pause and predict:** A Pod is stuck in `ContainerCreating`, and its PVC is already `Bound`. What has already succeeded, and what do you inspect next?

<details>
<summary>Reveal the prediction</summary>

Claim binding is finished for that PVC, so editing or recreating the PVC will not unblock the Pod. Run `kubectl describe pod POD_NAME -n NAMESPACE_NAME` next to see whether `ContainerCreating` is caused by a downstream storage error (attach, mount, or `hostPath` check) or an unrelated startup issue such as image pull or pod networking ([Pod phase](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase)).

</details>

---

## Diagnose PVC Binding Problems

A `Pending` PVC simply means Kubernetes has not bound it to a PV yet. Do not assume `Pending` is an error until you read `kubectl describe pvc`: it can be a hard failure (missing `StorageClass`, mismatched static PV) or healthy delayed binding (`WaitForFirstConsumer`).

### 1. Missing StorageClass (`ProvisioningFailed`)

If a PVC names a `StorageClass` that does not exist and no compatible static PV matches it, the PersistentVolume controller emits `Warning` `ProvisioningFailed` ([`pv_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L1568-L1576)):

```text
Events:
  Type     Reason              Age   From                         Message
  ----     ------              ----  ----                         -------
  Warning  ProvisioningFailed  0s    persistentvolume-controller  storageclass.storage.k8s.io "nonexistent-class" not found
```

Check available classes with `kubectl get sc`. After a PVC is created, most of its `spec` is immutable ([`ValidatePersistentVolumeClaimUpdate`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L2566-L2612)):

- You **cannot** edit an explicit `spec.storageClassName`, `spec.accessModes`, or `spec.selector` in place; the API server rejects the update.
- On a **`Bound`** claim, you **can** raise `spec.resources.requests.storage` (volume expansion) and update `spec.volumeAttributesClassName` (mutable CSI performance attributes like IOPS or throughput, [Volume Attributes Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-attributes-classes/)).
- On an **unbound** claim whose `spec.storageClassName` was omitted (`nil`), Kubernetes can assign a class in place, including through [retroactive default StorageClass assignment](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#retroactive-default-storageclass-assignment) when a cluster default is added later. Setting `spec.storageClassName: ""` explicitly opts out of the default class so the claim binds only to unclassed static PVs.

> **Data-loss warning — before deleting any PVC:** Deleting a `Bound` PVC whose PV has `reclaimPolicy: Delete` destroys the backing storage asset ([Reclaiming](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#reclaiming)). Even on a `Pending` claim, check `spec.volumeName` on the PVC and `spec.claimRef` on existing PVs first to confirm no binding or provisioning is in flight. Delete a PVC only after confirming it is unbound—or after verifying ownership, reclaim policy, and backups for a bound claim.

Once you confirm an unbound PVC with a misspelled class has no PV bound or in flight, delete it and recreate it with a valid `storageClassName`.

### 2. Delayed Binding (`WaitForFirstConsumer`)

When `volumeBindingMode` is unset on a `StorageClass`, it defaults to `Immediate`, provisioning a volume as soon as the PVC is created ([Volume binding mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)). When `volumeBindingMode` is `WaitForFirstConsumer`, Kubernetes deliberately keeps the PVC `Pending` until `kube-scheduler` picks a candidate node for a consuming Pod, then binds or provisions in `PreBind` before scheduling finishes ([`volume_binding.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumebinding/volume_binding.go)). This ensures zonal cloud disks or node-local volumes land in the same zone or node as the Pod.

`kubectl describe pvc` shows a **`Normal`** event rather than a warning ([`pv_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L305-L325)):

```text
Events:
  Type    Reason                Age   From                         Message
  ----    ------                ----  ----                         -------
  Normal  WaitForFirstConsumer  0s    persistentvolume-controller  waiting for first consumer to be created before binding
```

Confirm the mode with `kubectl get sc STORAGECLASS_NAME -o jsonpath='{.volumeBindingMode}{"\n"}'`. If a `WaitForFirstConsumer` PVC stays `Pending` even after a Pod exists, debug the Pod's scheduling events (`kubectl describe pod`)—taints, node selectors, insufficient CPU/memory, or topology constraints can block scheduling and leave the PVC waiting.

### 3. Static Binding Mismatches (`FailedBinding`) and Access Modes

When a classless PVC (`storageClassName: ""`, or unset with no cluster default) finds no compatible static PV, the controller emits `Normal` `FailedBinding` (`no persistent volumes available for this claim and no storage class is set`) ([`pv_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L382)). (A PVC naming a `kubernetes.io/no-provisioner` class instead emits `ProvisioningFailed` under `Immediate` binding or waits on a Pod under `WaitForFirstConsumer`.)

An unreserved static PV binds to a PVC only when **every** criterion matches ([Binding](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#binding), [`pv_helpers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/component-helpers/storage/volume/pv_helpers.go)):

- **Phase and reservation**: the PV is `Available` (not `Bound`, `Released`, or `Failed`), is not terminating, and has no `spec.claimRef` pointing at another claim.
- **Capacity**: PV capacity is greater than or equal to the PVC's requested storage.
- **Access modes**: the PV supports every access mode requested by the PVC.
- **Class names**: `spec.storageClassName` matches (both `""`/unset or the exact same string), and any requested `spec.volumeAttributesClassName` matches.
- **Volume mode and selector**: `volumeMode` (`Filesystem` or `Block`) matches, and any PVC `spec.selector` matches the PV's labels (unless the PVC pins a specific PV with `spec.volumeName`, which bypasses label selectors).

Compare both sides directly:

```bash
kubectl get pvc PVC_NAME -n NAMESPACE_NAME -o jsonpath='{.spec.storageClassName} {.spec.accessModes[*]} {.spec.resources.requests.storage}{"\n"}'
kubectl get pv PV_NAME -o jsonpath='{.status.phase} {.spec.storageClassName} {.spec.accessModes[*]} {.spec.capacity.storage}{"\n"}'
```

Access modes describe backend capabilities used during PV/PVC matching; they do not enforce read-only behavior by themselves, so still set `readOnly: true` on the Pod mount and backend controls when data must stay read-only ([Access Modes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes)):

| Access Mode | Short | Meaning on Kubernetes {{exam-version cka}} |
|-------------|-------|--------------------------------------------|
| `ReadWriteOnce` | `RWO` | Read-write mount by **one node**. Multiple Pods on that **same node** can read and write the volume at once. |
| `ReadOnlyMany` | `ROX` | Multi-node read-only capability for matching (still enforce `readOnly: true` on mounts and storage backends). |
| `ReadWriteMany` | `RWX` | Read-write mount by multiple nodes simultaneously (the application must handle concurrent writers). |
| `ReadWriteOncePod` | `RWOP` | Read-write mount by **one Pod** across the entire cluster (stable since v1.29; CSI volumes). <!-- exam-version-literal: historical 1.29 --> |

Kubernetes never downgrades a PVC's requested access mode: if a PV offers `ReadWriteOnce` and a PVC asks for `ReadWriteMany`, the PVC stays `Pending`. Because `spec.accessModes` is immutable, confirm the claim is unbound, delete it, and recreate it with the matching mode (or provision storage that actually supports `ReadWriteMany`).

### 4. Dynamic Provisioning Waits (`ExternalProvisioning`)

When the `StorageClass` exists and names an external provisioner, the PersistentVolume controller logs a `Normal` `ExternalProvisioning` event while waiting for the provisioner to create the backing volume ([`pv_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L1837-L1842)). If the claim stays `Pending` or switches to `ProvisioningFailed`, move to [Diagnose CSI Driver and Cloud Permission Issues](#diagnose-csi-driver-and-cloud-permission-issues).

### 5. `Terminating` PVC or PV (Storage Object in Use Protection)

If you delete a PVC while an active **scheduled** Pod (one with `spec.nodeName` set) mounts it, the `kubernetes.io/pvc-protection` finalizer keeps the PVC in `Terminating` until the Pod finishes ([Storage Object in Use Protection](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#storage-object-in-use-protection), [`pvc_protection_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/pvcprotection/pvc_protection_controller.go)). An unscheduled `Pending` Pod does **not** block PVC deletion, so never count on a `Pending` Pod to shield backing storage. Similarly, `kubernetes.io/pv-protection` delays deletion of a `Bound` PV until its PVC is gone. Never strip protection finalizers to hurry deletion while a workload still references the volume.

---

## Diagnose Volume Mount and Attach Errors

Once the PVC is `Bound`, binding is done. Failures now happen at scheduling, node attachment, node mount, or inside the running container's filesystem.

### 1. Missing PVC Reference (`FailedScheduling`)

PVCs are namespace-local ([A Note on Namespaces](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#a-note-on-namespaces)): a PVC in `default` cannot satisfy a Pod in `payments`. When a Pod names a PVC that does not exist in its own namespace, `kube-scheduler` keeps the Pod `Pending` with `FailedScheduling`:

```text
Events:
  Type     Reason            Age   From               Message
  ----     ------            ----  ----               -------
  Warning  FailedScheduling  0s    default-scheduler  0/1 nodes are available: persistentvolumeclaim "wrong-pvc-name" not found. not found
```

Compare what the Pod asks for against the PVCs in that namespace:

```bash
kubectl get pvc -n NAMESPACE_NAME
kubectl get pod POD_NAME -n NAMESPACE_NAME -o jsonpath='{.spec.volumes[*].persistentVolumeClaim.claimName}{"\n"}'
```

Because `spec.volumes` on an existing Pod is immutable ([Pod update and replacement](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/#pod-update-and-replacement)), either create the missing PVC in the Pod's namespace or replace the Pod (or update its Deployment/StatefulSet template) with the right `claimName`.

### 2. Cross-Node `RWO` Attach Conflicts (`Waiting for detach`) and Failed Nodes

When an attachable `ReadWriteOnce` block volume is attached to one node and a Pod on a **different** node requests it, the Attach/Detach controller emits `Warning` `FailedAttachVolume`—starting with `Waiting for detach` on Kubernetes {{exam-version cka}} (older releases printed `Multi-Attach error`) ([`reconciler.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/attachdetach/reconciler/reconciler.go#L374-L430)):

```text
Events:
  Type     Reason              Message
  ----     ------              -------
  Warning  FailedAttachVolume  Waiting for detach for volume "pvc-EXAMPLE" Volume is already used by pod(s) old-pod
```

(A second Pod referencing a `ReadWriteOncePod` claim is blocked earlier by `kube-scheduler` with `FailedScheduling`, even on the same node, [`volume_restrictions.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumerestrictions/volume_restrictions.go).)

Two very different problems produce cross-node `RWO` attach conflicts:

1. **Multiple Deployment replicas sharing one `RWO` PVC**: scaling a Deployment beyond 1 replica stalls replicas on other nodes with `FailedAttachVolume`—and if two replicas land on the *same* node, both can mount and write the volume simultaneously, corrupting single-writer data. Even at 1 replica, a default `RollingUpdate` (`maxSurge`, [Deployment Max Surge](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#max-surge)) can briefly start a second Pod on another node. Fix single-writer workloads with a non-overlapping rollout (`strategy.type: Recreate` or `maxSurge: 0`), a `StatefulSet` using `volumeClaimTemplates` so every replica gets its own PVC ([StatefulSets](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/)), or `ReadWriteOncePod` (CSI) for single-Pod exclusivity. Switch to `ReadWriteMany` only if the application supports concurrent multi-node writes.
2. **Pod stuck on a failed or unreachable node**: inspect the old Pod, node status, and `VolumeAttachment` objects first:

```bash
kubectl get pod OLD_POD_NAME -n NAMESPACE_NAME -o wide
kubectl get node NODE_NAME
kubectl describe node NODE_NAME
kubectl get volumeattachment
```

> **Data-loss warning — never force-delete a StatefulSet Pod just because its node is `NotReady`:** Kubernetes API objects cannot tell a network partition apart from a powered-off machine. During a network partition, a node reports `NotReady` while its containers keep writing to disk. Force-deleting the Pod removes the API object without kubelet confirmation, letting a replacement Pod start with the same identity and mount the volume while the old container is still writing—causing split-brain corruption ([Force Deletion](https://v1-37.docs.kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/#force-deletion)).

Follow the safe recovery path:

- **Network partition or uncertain host state**: restore connectivity or wait until you verify the host's real state out-of-band.
- **Independently confirmed powered-off node (non-graceful node shutdown)**: after confirming via your cloud console, hypervisor, or BMC that the host is powered off and not rebooting, apply the `node.kubernetes.io/out-of-service` taint with a `NoExecute` or `NoSchedule` effect (for example `node.kubernetes.io/out-of-service=nodeshutdown:NoExecute`; stable since v1.28) ([Non-graceful node shutdown](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/node-shutdown/#non-graceful-node-shutdown)). <!-- exam-version-literal: historical 1.28 --> Kubernetes force-deletes Pods without matching tolerations and detaches their volumes so replacements can start on healthy nodes. Remove the taint once the repaired node returns, and run application-level consistency checks before calling the workload healthy.
- **Default 6-minute forced detach timeout**: unless `disable-force-detach-on-timeout` is set on `kube-controller-manager`, Kubernetes force-detaches a volume after 6 minutes of a pending detach on an unhealthy node once the volume is no longer desired there—which can still risk corruption if a partitioned host keeps writing ([Forced storage detach on timeout](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/node-shutdown/#storage-force-detach-on-timeout)).

### 3. Mount Failure (`FailedMount`) vs. Container Write `Permission denied`

Two completely different faults both mention "permission denied":

1. **Mount-layer rejection (`FailedMount`, container never starts)**: `kubelet` or the storage driver fails while mounting the volume on the node—for example, an NFS server rejects the export and `mount` exits with status `32` ([`nfs.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/nfs/nfs.go#L226-L245)). Because the container never starts, `kubectl exec` will not work and changing container `runAsUser` will not help. Fix the export policy, driver credentials, mount helper, or mount options.
2. **Container write failure (Pod is `Running`, app logs `Permission denied`)**: the volume mounted cleanly, but the non-root process cannot write to the directory (typically owned by `root:root` with mode `0755`, or blocked by file ownership, ACLs, or SELinux).

Inspect the running container first before changing manifests ([kubectl exec](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_exec/)):

```bash
kubectl exec POD_NAME -n NAMESPACE_NAME -- id
kubectl exec POD_NAME -n NAMESPACE_NAME -- ls -ld /data
```

Do not "fix" a write error by switching the container to `root`. Instead, when evidence confirms a group-ownership mismatch on a volume that supports ownership management, set Pod-level `securityContext.fsGroup` alongside container `runAsUser` and `runAsNonRoot: true` on a replacement Pod or controller template ([Set the security context for a Pod](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/#set-the-security-context-for-a-pod)):

```yaml
# Reference Pod snippet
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

Check existing consumers before adding `fsGroup` to a shared volume, because kubelet-managed `fsGroup` recursively changes group ownership and permission bits on writable volumes ([`volume_linux.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/volume_linux.go)). Keep three Kubernetes {{exam-version cka}} rules in mind:

- **Volume-type support**: `emptyDir` and `local` PVs support kubelet `fsGroup` ([`local.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/local/local.go#L515-L520)), whereas `hostPath` (including kind's default `rancher.io/local-path` PVs) and in-tree `nfs` set `Managed: false` so `kubelet` does not apply `fsGroup` ([`host_path.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/hostpath/host_path.go#L232-L238), [`nfs.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/nfs/nfs.go#L213-L219)).
- **CSI `fsGroupPolicy` and delegation**: a `CSIDriver` declares `spec.fsGroupPolicy` as `ReadWriteOnceWithFSType` (default: applies `fsGroup` when the PV has an `fsType` and `RWO`/`RWOP`), `File`, or `None` ([CSIDriverSpec](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-driver-v1/#CSIDriverSpec), [`csi_mounter.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/csi/csi_mounter.go#L474-L503)). Drivers supporting `VOLUME_MOUNT_GROUP` apply `fsGroup` natively at mount time (stable since v1.26), bypassing kubelet's `fsGroupPolicy` and `fsGroupChangePolicy` ([Delegating volume permission and ownership change to CSI driver](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/#delegating-volume-permission-and-ownership-change-to-csi-driver)). <!-- exam-version-literal: historical 1.26 -->
- **Large volumes**: the default `fsGroupChangePolicy: Always` recursively walks every file on mount (though the `local` plugin skips the walk if another Pod already mounts that volume). Setting `fsGroupChangePolicy: OnRootMismatch` (stable since v1.23) skips the recursive walk when the volume root already has the right GID and permissions ([Configure volume permission and ownership change policy](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/#configure-volume-permission-and-ownership-change-policy-for-pods)). <!-- exam-version-literal: historical 1.23 -->

### 4. `hostPath` Type Check Failures

A `hostPath` volume mounts a path straight from the host node ([hostPath](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath)). With `type: Directory`, the directory must already exist on the node or `kubelet` rejects the mount with `FailedMount` ([`host_path.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/hostpath/host_path.go#L468-L488)):

```text
Warning  FailedMount  0s  kubelet  MountVolume.SetUp failed for volume "data" : hostPath type check failed, /tmp/cka45-data is not a directory, unable to determine its type: path "/tmp/cka45-data" does not exist
```

`type: DirectoryOrCreate` tells `kubelet` to create an empty `0755` directory if nothing exists there (`TearDown()` leaves created directories behind on the node, [`host_path.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/hostpath/host_path.go#L272-L275)). In production, avoid `hostPath` altogether: it exposes the host filesystem, ties data to one node, and is forbidden starting at the `Baseline` Pod Security Standard ([Pod Security Standards](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/)). Prefer `local` PVs for node-local storage or CSI-backed PVCs for portable data.

### 5. Mount Timeouts

A `FailedMount` timeout (`Unable to attach or mount volumes: ... timed out waiting for the condition`) means at least one volume—including non-PVC volumes like Secrets or ConfigMaps—did not become ready in time ([`volume_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/volumemanager/volume_manager.go)). Check which volumes the event names, verify any PVC's phase, and correlate Pod events with `VolumeAttachment`, node `Conditions`, and CSI logs.

**Stop and think:** A StatefulSet Pod's node shows `NotReady`, and its replacement Pod reports `Waiting for detach` on an `RWO` volume. What must you prove before taking recovery action, and which Kubernetes mechanism handles a confirmed powered-off node?

<details>
<summary>Reveal the prediction</summary>

Prove out-of-band (cloud console, hypervisor, or BMC) that the node is genuinely powered off and not merely network-partitioned. If it may still be running, wait or restore connectivity rather than force-deleting the Pod. Once power-off is confirmed, apply the `node.kubernetes.io/out-of-service` taint (`NoExecute` or `NoSchedule` effect) so Kubernetes force-deletes pods without matching tolerations and detaches their volumes, then remove the taint when the node recovers and check application data consistency.

</details>

---

## Diagnose Capacity, Expansion, and Quota Problems

Capacity failures occur at three distinct stages: **admission**, **provisioning**, and **runtime**.

### 1. Admission Rejections (`ResourceQuota` and `LimitRange`)

`ResourceQuota` caps total namespace storage (`requests.storage`, `persistentvolumeclaims`, and per-class keys like `STORAGECLASS_NAME.storageclass.storage.k8s.io/requests.storage`) ([Quota for storage](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/#quota-for-storage)), while `LimitRange` constrains per-PVC `min` and `max` sizes ([LimitRange](https://v1-37.docs.kubernetes.io/docs/concepts/policy/limit-range/#constraints-on-resource-limits-and-requests)).

Both run at **admission time** ([How Kubernetes ResourceQuotas work](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/#how-kubernetes-resourcequotas-work)):

- Creating a PVC that exceeds a quota or limit fails immediately with **HTTP 403 Forbidden** ([`limitranger/admission.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/limitranger/admission.go)). Because the PVC is never created, `kubectl describe pvc` returns `NotFound` rather than quota events.
- Expanding a PVC past the quota also fails with `403 Forbidden`, leaving the old request intact.
- When a `StatefulSet`'s `volumeClaimTemplates` hits a quota, the controller records a `FailedCreate` event on the `StatefulSet`.

Inspect both objects in the target namespace:

```bash
kubectl describe resourcequota -n NAMESPACE_NAME
kubectl describe limitrange -n NAMESPACE_NAME
```

Compare `Used` against `Hard` (or `Min`/`Max`), then lower the PVC request, adjust the quota, or use a namespace with enough quota.

### 2. Provisioning Capacity Limits

If admission succeeds (the PVC exists and is `Pending`) but the cloud or storage array is out of disk quota or zonal capacity, the PVC stays `Pending` with `ProvisioningFailed`. Read `kubectl describe pvc` and the CSI provisioner logs for the backend API error.

### 3. Full Filesystem on a Bound PVC and Volume Expansion

A `Bound` PVC only displays its allocated size, not free space inside the filesystem—a container can fail writes with `No space left on device` while `kubectl get pvc` looks healthy. Check live usage inside the container:

```bash
kubectl exec POD_NAME -n NAMESPACE_NAME -- df -h /data
```

When a mounted volume fills up:

1. **Expand the PVC** (when supported): expansion requires `allowVolumeExpansion: true` on the `StorageClass` and driver support ([Expanding Persistent Volumes Claims](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#expanding-persistent-volumes-claims)). Patch `spec.resources.requests.storage` upward—never edit the PV's capacity manually, or the control plane skips the resize—and watch `status.capacity` and `status.conditions` (`Resizing`, `FileSystemResizePending`). Resizing a filesystem (`XFS`, `Ext3`, `Ext4`) needs a Pod mounting the PVC read-write: online resize (stable since v1.24) finishes without restarting the Pod when the driver supports it, whereas offline resize clears `FileSystemResizePending` after a Pod restart ([Resizing a volume containing a file system](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#resizing-a-volume-containing-a-file-system)). <!-- exam-version-literal: historical 1.24 -->
   - **Recovering from a failed expansion**: if a resize exceeds backend limits and fails, Kubernetes lets you lower `spec.resources.requests.storage` to a feasible size **at or above** the current `status.capacity` (stable since v1.34) so the controller retries at that size—or stops once set back to `status.capacity` ([Recovering from Failure when Expanding Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#recovering-from-failure-when-expanding-volumes), [`validation.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L2613-L2620)). Check `.status.allocatedResourceStatuses` and `ResourceQuota` before assuming quota is freed, since quota can keep charging `.status.allocatedResources.storage` until reconciliation completes ([`persistent_volume_claims.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/quota/v1/evaluator/core/persistent_volume_claims.go)). <!-- exam-version-literal: historical 1.34 -->
2. **Clean confirmed disposable files**: remove only verified temporary caches or scratch files governed by application retention policy—never active database files or write-ahead logs.

Check expansion support and preview a resize patch ([kubectl patch](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_patch/)):

```bash
kubectl get sc STORAGECLASS_NAME -o jsonpath='{.allowVolumeExpansion}{"\n"}'
kubectl patch pvc PVC_NAME -n NAMESPACE_NAME --dry-run=client -o yaml -p '{"spec":{"resources":{"requests":{"storage":"20Gi"}}}}'
kubectl describe pvc PVC_NAME -n NAMESPACE_NAME
```

---

## Diagnose CSI Driver and Cloud Permission Issues

The Container Storage Interface (CSI; GA in Kubernetes 1.13) keeps storage drivers out of core Kubernetes as independently shipped components ([CSI GA announcement](https://kubernetes.io/blog/2019/01/15/container-storage-interface-ga/), [CSI](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#csi)). <!-- exam-version-literal: historical 1.13 --> A typical CSI deployment runs:

- **Controller pods** (usually a Deployment) containing the vendor driver plus sidecars (`external-provisioner`, `external-attacher`, `external-resizer`, `external-snapshotter`).
- **Node pods** (usually a DaemonSet) running the vendor node plugin and `node-driver-registrar` to stage and mount volumes on each node.
- **Cluster API objects**: `CSIDriver` (capabilities like `attachRequired` and `fsGroupPolicy`), `CSINode` (registered drivers, topology keys, volume limits per node), and `VolumeAttachment` (attach state).

When Pod or PVC events name external provisioning, attach failures, or backend API rejections, inspect the CSI layer:

```bash
kubectl get csidrivers
kubectl get csinode
kubectl get volumeattachment
kubectl get pods -n CSI_NAMESPACE
kubectl logs -n CSI_NAMESPACE CSI_CONTROLLER_POD -c csi-provisioner
kubectl logs -n CSI_NAMESPACE CSI_CONTROLLER_POD -c csi-attacher
kubectl logs -n CSI_NAMESPACE CSI_CONTROLLER_POD -c DRIVER_CONTAINER
```

Always pass `-c CONTAINER_NAME` on multi-container CSI pods so you read the sidecar or driver container that handled the failing call.

Cloud CSI drivers also rely on cloud identity (such as IAM role annotations on a controller `ServiceAccount` in AWS EKS, GCP Workload Identity Federation, or Azure Workload Identity). When a CSI controller pod crashloops or logs authorization failures even though neither your PVC nor `StorageClass` changed, inspect the controller `ServiceAccount` first and then the external cloud IAM role, trust policy, and attached permissions. If one `StorageClass` fails while another succeeds, inspect `kubectl get sc STORAGECLASS_NAME -o yaml` for invalid backend parameters—`StorageClass.parameters` is immutable ([`storage/validation.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/storage/validation/validation.go)), so create a corrected `StorageClass` instead of editing `parameters` in place.

```bash
kubectl get sa CSI_SA_NAME -n CSI_NAMESPACE -o yaml
kubectl get sc STORAGECLASS_NAME -o yaml
```

**Pause and predict:** A CSI controller pod enters `CrashLoopBackOff` with an IAM assume-role error, and neither the PVC nor the `StorageClass` changed. Which Kubernetes object do you inspect first, and what external setting do you verify next?

<details>
<summary>Reveal the prediction</summary>

Inspect the CSI controller's `ServiceAccount` in its namespace first to check its workload-identity annotations, then verify the external cloud IAM role, trust policy, and attached storage permissions.

</details>

---

## Decision Framework & Quick Reference

Classify any storage incident by the first layer where the contract breaks:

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
  |     +-- Check Events: FailedAttachVolume (Waiting for detach / VolumeAttachment),
  |         FailedMount (hostPath type, NFS/mount auth, timeout), Node conditions, CSI logs.
  |
  +-- Pod is Running, but application cannot write?
        +-- Run df -h (full filesystem) and id / ls -ld (UID/GID vs fsGroup support).
```

### Worked Example: Reading Evidence in Order

Suppose Pod `api-0` in namespace `backend` will not start, PVC `api-data` exists, and `StorageClass` `fast-block` is configured. Follow what each layer tells you instead of checking everything at once:

1. `kubectl describe pod api-0 -n backend` says `persistentvolumeclaim "api-data" not found`, yet `kubectl get pvc` in your shell lists `api-data`. That contradiction immediately exposes **namespace scope**: `api-data` lives in `default`, not `backend`.
2. Once `api-data` exists in `backend` and stays `Pending`, read `kubectl describe pvc api-data -n backend`. `storageclass.storage.k8s.io "fast-block" not found` means the class name is wrong; `WaitForFirstConsumer` means Kubernetes is simply waiting for the scheduler to pick a node for `api-0`. The exact same `Pending` status demands opposite actions depending on the event.
3. Once `api-data` is `Bound` while `api-0` stays in `ContainerCreating`, stop touching the PVC. Binding is done; read `kubectl describe pod api-0 -n backend` to separate downstream storage errors (`FailedAttachVolume`, `FailedMount`, `hostPath`, CSI node health) from unrelated image pull or network problems.
4. Once `api-0` is `Running` and logs `Permission denied` or `No space left on device`, run `id`, `ls -ld`, and `df -h` inside the container before editing YAML so you know whether to expand the volume or configure `fsGroup`.

### Symptom Reference Table

| Symptom or Message | Owning Layer | First Check | Candidate Fix |
|--------------------|--------------|-------------|---------------|
| `403 Forbidden` (quota or min/max) on `apply`/`create` | Admission (`ResourceQuota` / `LimitRange`) | `kubectl describe resourcequota -n NAMESPACE_NAME` | Lower requested size or adjust quota/limits |
| `persistentvolumeclaim "..." not found` (`FailedScheduling`) | Pod claim reference / namespace | `kubectl get pvc -n NAMESPACE_NAME` | Create the PVC in the Pod's namespace or replace the Pod with the right `claimName` |
| `storageclass.storage.k8s.io "..." not found` (`ProvisioningFailed`) | `StorageClass` selection | `kubectl get sc` | Confirm unbound, then delete and recreate the PVC with a valid `storageClassName` |
| `waiting for first consumer to be created before binding` | Delayed binding (`WaitForFirstConsumer`) | `kubectl get sc STORAGECLASS_NAME -o yaml` | Normal until a consuming Pod schedules; create or debug the Pod |
| `no persistent volumes available` (`FailedBinding`) | Static PV/PVC matching | Compare `kubectl get pv` and `kubectl get pvc -o yaml` | Align phase, size, `accessModes`, `storageClassName`, `volumeMode`, and selector, or create a matching PV |
| `Waiting for detach` / `Multi-Attach error` (`FailedAttachVolume`) | Node attachment (`RWO`) | `kubectl get pod -o wide`, `kubectl get node`, `kubectl get volumeattachment` | Use `Recreate`/`maxSurge: 0`, `StatefulSet`, or `RWX` for multi-node writers; on a confirmed dead node, apply the `out-of-service` taint |
| `FailedMount` (`exit status 32`, `permission denied`) | Mount-layer auth (e.g. NFS export) | `kubectl describe pod POD_NAME -n NAMESPACE_NAME` | Fix storage server export policy, driver auth, or mount options |
| Running Pod logs `Permission denied` on write | Container filesystem ownership | `kubectl exec POD_NAME -- id` and `ls -ld /data` | Configure `fsGroup`, `runAsUser`, and `runAsNonRoot: true` on `fsGroup`-capable storage |
| `hostPath type check failed` (`FailedMount`) | Node `hostPath` type check | `kubectl describe pod POD_NAME -n NAMESPACE_NAME` | Create the node directory, use `DirectoryOrCreate` in labs, or switch to a PVC |
| `No space left on device` on a `Bound` PVC | In-pod filesystem usage | `kubectl exec POD_NAME -- df -h /data` | Expand PVC if `allowVolumeExpansion: true`, or remove confirmed disposable files |
| `ExternalProvisioning` stalled / driver API error | CSI driver or cloud identity | `kubectl get csidrivers`, `kubectl logs -n CSI_NAMESPACE CSI_POD_NAME -c CONTAINER_NAME` | Fix driver pod health, controller `ServiceAccount` IAM, or create a new `StorageClass` |

---

## Quiz

<details>
<summary>Question 1: A Pod has been stuck in <code>ContainerCreating</code> for ten minutes and recreating it did not help. Which troubleshooting sequence do you run, and why?</summary>

Run `kubectl describe pod POD_NAME -n NAMESPACE_NAME` first to read `Events` and separate `FailedScheduling`, `FailedAttachVolume`, and `FailedMount`. If an event points to a PVC, run `kubectl get pvc` and `kubectl describe pvc` in that namespace. If the PVC is `Pending`, inspect its `StorageClass`, static PVs, and binding mode; if the PVC is `Bound`, inspect `VolumeAttachment`, node health, `hostPath` checks, and CSI logs. Following the reference chain narrows the broken layer instead of guessing.

</details>

<details>
<summary>Question 2: A PVC has been <code>Pending</code> for two hours, and <code>kubectl describe pvc</code> reports <code>waiting for first consumer to be created before binding</code>. A teammate wants to reinstall the CSI driver. What do you do?</summary>

Stop them from reinstalling the driver. Inspect the `StorageClass` with `kubectl get sc STORAGECLASS_NAME -o yaml` to confirm `volumeBindingMode: WaitForFirstConsumer`, which holds binding until `kube-scheduler` picks a candidate node for a consuming Pod (completing binding in `PreBind`). Create or inspect the consuming Pod and check for scheduling blockers first.

</details>

<details>
<summary>Question 3: A StatefulSet Pod's node shows <code>NotReady</code>, and a replacement Pod hits <code>Waiting for detach</code> on a <code>ReadWriteOnce</code> volume. What recovery path protects data?</summary>

Inspect the old Pod, node conditions, and `VolumeAttachment` objects to identify the node and volume, then **confirm out-of-band** (cloud console, hypervisor, or BMC) whether the host is truly powered off rather than network-partitioned. Never force-delete the Pod while the old host may still be writing. For a partition, restore connectivity or wait; for a confirmed powered-off node, apply the `node.kubernetes.io/out-of-service` taint (`NoExecute` or `NoSchedule` effect) so Kubernetes force-deletes Pods without matching tolerations and detaches their volumes, then remove the taint when the node returns and check application data consistency.

</details>

<details>
<summary>Question 4: A Pod running as UID 1000 mounts its PVC and enters <code>Running</code>, but its logs say it cannot write <code>/data/app.log</code>. How do you diagnose and fix it?</summary>

Read the exact log error and inspect the container with `kubectl exec POD_NAME -n NAMESPACE_NAME -- df -h /data`, `id`, and `ls -ld /data /data/app.log` to distinguish a full disk, read-only mount, file ownership, ACL/SELinux policy, or directory group ownership. When evidence confirms a group-ownership mismatch (and after checking existing consumers on shared volumes), replace the Pod or update its controller template with Pod `securityContext.fsGroup: 1000` (`fsGroupChangePolicy: OnRootMismatch` for large volumes) plus container `runAsUser: 1000` and `runAsNonRoot: true`, confirming the volume type or CSI driver (`CSIDriver.spec.fsGroupPolicy`) supports `fsGroup`.

</details>

<details>
<summary>Question 5: A PVC using <code>premium-ssd</code> stays <code>Pending</code>, the <code>StorageClass</code> exists, and PVC events show <code>ExternalProvisioning</code> followed by provisioning errors. Where do you look next?</summary>

Check `kubectl get csidrivers` and `kubectl get csinode` to verify driver registration, then inspect the CSI controller pods and container logs (`-c csi-provisioner` and the driver container) in the driver's namespace. Look for a crashlooping controller, broken cloud IAM or Workload Identity on the controller `ServiceAccount`, invalid `StorageClass` parameters (create a new `StorageClass` because `parameters` is immutable), or exhausted cloud disk quota.

</details>

<details>
<summary>Question 6: A Deployment has two replicas mounting the same <code>Bound</code> <code>ReadWriteOnce</code> PVC. One Pod is <code>Running</code> on <code>node-a</code> and the second is stuck in <code>ContainerCreating</code> on <code>node-b</code>. What is the cause, and how do you fix it?</summary>

`ReadWriteOnce` allows read-write attachment on only one node at a time, so the second replica on `node-b` cannot attach the volume—and even on the same node, two replicas sharing one directory can corrupt single-writer data. Scaling to 1 replica is only an immediate mitigation because a default rolling update (`maxSurge`) can still start a second Pod; also set a non-overlapping rollout (`strategy.type: Recreate` or `maxSurge: 0`), use a `StatefulSet` with `volumeClaimTemplates` for per-replica PVCs, or use `ReadWriteOncePod` (CSI) for single-Pod exclusivity. Switch to `ReadWriteMany` only when the application supports concurrent multi-node writers.

</details>

<details>
<summary>Question 7: A namespace <code>ResourceQuota</code> caps <code>requests.storage</code> at <code>10Gi</code>, and a developer runs <code>kubectl apply</code> for a new <code>20Gi</code> PVC. What actually happens, and how do you diagnose and fix it?</summary>

The API server rejects the request at admission with HTTP `403 Forbidden` citing the exceeded `requests.storage` quota. Because the PVC is never created, `kubectl describe pvc` returns `NotFound`. Read the admission error and run `kubectl describe resourcequota -n NAMESPACE_NAME` to compare `Used` against `Hard`, then reduce the requested storage or raise the quota (deleting an existing PVC only after checking ownership, reclaim policy, and backups).

</details>

---

## Hands-On Exercise: Storage Troubleshooting Scenarios

This exercise creates a disposable single-node [kind](https://kind.sigs.k8s.io/) cluster (Kubernetes v1.37.0) with its own kubeconfig file so your other clusters stay untouched. You need Docker, `kind`, and `kubectl` (1.36–1.38); Setup takes about 1–2 minutes. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

### Setup

```bash
kind get clusters                                          # kubedojo-cka45 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-cka45.yaml"              # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-cka45 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

In another terminal, run the export line first.

---

### Task 1: Fix a Missing StorageClass (`WaitForFirstConsumer`)

**Goal:** Diagnose why `broken-pvc-1` stays `Pending`, replace it with a `1Gi` `ReadWriteOnce` PVC using `standard`, and confirm it transitions from `ProvisioningFailed` to `WaitForFirstConsumer`.

Create the broken claim and inspect its events and available classes (repeat `describe` after a few seconds if `Events` is still empty):

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata: {name: broken-pvc-1}
spec: {accessModes: [ReadWriteOnce], resources: {requests: {storage: 1Gi}}, storageClassName: nonexistent-class}
EOF
kubectl describe pvc broken-pvc-1 && kubectl get sc
```

**Hint:** Read `ProvisioningFailed` in `describe` and the real class name (`standard`) from `kubectl get sc`. Because an explicit `storageClassName` is immutable, delete `broken-pvc-1` and recreate it with `storageClassName: standard`.

<details>
<summary>Solution</summary>

```bash
kubectl delete pvc broken-pvc-1 --wait=true && kubectl apply -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata: {name: broken-pvc-1}
spec: {accessModes: [ReadWriteOnce], resources: {requests: {storage: 1Gi}}, storageClassName: standard}
EOF
```

</details>

**Check:**

```bash
kubectl get pvc broken-pvc-1 -o custom-columns='PVC:.metadata.name,PHASE:.status.phase,SC:.spec.storageClassName,MODE:.spec.accessModes[*],REQ:.spec.resources.requests.storage'
kubectl events --for pvc/broken-pvc-1
```

Expected output: `broken-pvc-1` shows `Pending`, `standard`, `ReadWriteOnce`, `1Gi`, and the latest event is `Normal` `WaitForFirstConsumer` (`waiting for first consumer to be created before binding`). A wrong result leaves `SC` as `nonexistent-class`, changes `REQ` from `1Gi`, or shows a fresh `ProvisioningFailed` warning at the bottom.

---

### Task 2: Fix a Missing PVC Reference (`FailedScheduling`)

**Goal:** Diagnose why `broken-pod-1` stays `Pending` even though `correct-pvc` exists, replace `broken-pod-1` to mount `correct-pvc` at `/data`, and confirm `correct-pvc` binds and `/data` is writable.

Create `correct-pvc` and `broken-pod-1` pointing at `wrong-pvc-name`:

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata: {name: correct-pvc}
spec: {accessModes: [ReadWriteOnce], resources: {requests: {storage: 1Gi}}, storageClassName: standard}
---
apiVersion: v1
kind: Pod
metadata: {name: broken-pod-1}
spec:
  containers: [{name: app, image: busybox:1.36.1, command: [sleep, "3600"], volumeMounts: [{name: data, mountPath: /data}]}]
  volumes: [{name: data, persistentVolumeClaim: {claimName: wrong-pvc-name}}]
EOF
kubectl describe pod broken-pod-1
```

**Hint:** Compare `claimName` in `broken-pod-1` with `kubectl get pvc`. Because Pod `spec.volumes` is immutable, delete `broken-pod-1` and recreate it referencing `correct-pvc`; once scheduled, `correct-pvc` binds automatically.

<details>
<summary>Solution</summary>

```bash
kubectl delete pod broken-pod-1 --wait=true && kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: {name: broken-pod-1}
spec:
  containers: [{name: app, image: busybox:1.36.1, command: [sleep, "3600"], volumeMounts: [{name: data, mountPath: /data}]}]
  volumes: [{name: data, persistentVolumeClaim: {claimName: correct-pvc}}]
EOF
kubectl wait --for=condition=Ready pod/broken-pod-1 --timeout=2m
```

</details>

**Check:**

```bash
kubectl get pod broken-pod-1 -o custom-columns='POD:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,CLAIM:.spec.volumes[*].persistentVolumeClaim.claimName,MOUNT:.spec.containers[0].volumeMounts[*].mountPath'
kubectl get pvc correct-pvc
kubectl exec broken-pod-1 -- sh -c 'echo ok > /data/probe.txt && cat /data/probe.txt'
```

Expected output: `broken-pod-1` shows `READY` `True`, `CLAIM` `correct-pvc`, `MOUNT` `/data`; `correct-pvc` shows `Bound` with a `pvc-...` volume; and the write probe prints `ok`. A wrong result leaves `correct-pvc` `Pending` (for example if an `emptyDir` shortcut was used), shows `READY` `False`, or fails `kubectl exec`.

---

### Task 3: Fix a `hostPath` Type Check Failure

**Goal:** Diagnose why `broken-pod-2` fails to mount `/tmp/cka45-data`, fix it with `type: DirectoryOrCreate` on that same path, and confirm it starts and writes to `/data`.

Create `broken-pod-2` with strict `type: Directory` on a path that does not exist on the node:

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: {name: broken-pod-2}
spec:
  containers: [{name: app, image: busybox:1.36.1, command: [sleep, "3600"], volumeMounts: [{name: data, mountPath: /data}]}]
  volumes: [{name: data, hostPath: {path: /tmp/cka45-data, type: Directory}}]
EOF
kubectl describe pod broken-pod-2
```

**Hint:** Read `FailedMount` (`hostPath type check failed`), then replace `broken-pod-2` using `type: DirectoryOrCreate` while keeping `path: /tmp/cka45-data` and `mountPath: /data`.

<details>
<summary>Solution</summary>

```bash
kubectl delete pod broken-pod-2 --wait=true && kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: {name: broken-pod-2}
spec:
  containers: [{name: app, image: busybox:1.36.1, command: [sleep, "3600"], volumeMounts: [{name: data, mountPath: /data}]}]
  volumes: [{name: data, hostPath: {path: /tmp/cka45-data, type: DirectoryOrCreate}}]
EOF
kubectl wait --for=condition=Ready pod/broken-pod-2 --timeout=2m
```

</details>

**Check:**

```bash
kubectl get pod broken-pod-2 -o custom-columns='POD:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,PATH:.spec.volumes[0].hostPath.path,TYPE:.spec.volumes[0].hostPath.type'
kubectl exec broken-pod-2 -- sh -c 'echo ok > /data/probe.txt && cat /data/probe.txt'
```

Expected output: `broken-pod-2` shows `True`, `/tmp/cka45-data`, `DirectoryOrCreate`, and the write probe prints `ok`. A wrong result leaves `TYPE` as `Directory` (`READY` `False`), points `PATH` elsewhere, or fails `kubectl exec`.

---

### Task 4: Fix Non-Root Write `Permission denied` (`fsGroup`)

**Goal:** Diagnose why `perm-pod` reaches `Ready` on a `local` PV (`perm-pv` / `perm-pvc`) yet fails to write `/data/app.log` as UID `1000`, then replace `perm-pod` with Pod `securityContext.fsGroup: 1000` (keeping `runAsUser: 1000` and `runAsNonRoot: true`) so it writes without running as root.

Prepare a `0755` root-owned directory on the kind node, create a `local` PV (which supports `fsGroup`, unlike `hostPath`), bind `perm-pvc`, and start `perm-pod`:

```bash
docker exec kubedojo-cka45-control-plane sh -c 'mkdir -p /tmp/cka45-perm && chmod 0755 /tmp/cka45-perm'
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: PersistentVolume
metadata: {name: perm-pv}
spec:
  capacity: {storage: 1Gi}
  accessModes: [ReadWriteOnce]
  persistentVolumeReclaimPolicy: Retain
  storageClassName: manual-local
  local: {path: /tmp/cka45-perm}
  nodeAffinity: {required: {nodeSelectorTerms: [{matchExpressions: [{key: kubernetes.io/hostname, operator: In, values: [kubedojo-cka45-control-plane]}]}]}}
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata: {name: perm-pvc}
spec: {accessModes: [ReadWriteOnce], resources: {requests: {storage: 1Gi}}, storageClassName: manual-local}
---
apiVersion: v1
kind: Pod
metadata: {name: perm-pod}
spec:
  terminationGracePeriodSeconds: 1
  containers: [{name: app, image: busybox:1.36.1, securityContext: {runAsUser: 1000, runAsNonRoot: true}, command: [sh, -c, 'id; ls -ld /data; touch /data/app.log 2>&1 || true; sleep 3600'], volumeMounts: [{name: data, mountPath: /data}]}]
  volumes: [{name: data, persistentVolumeClaim: {claimName: perm-pvc}}]
EOF
kubectl wait --for=condition=Ready pod/perm-pod --timeout=2m && kubectl logs perm-pod
```

**Hint:** Do not switch `perm-pod` to `root`. Delete `perm-pod` and recreate it with Pod-level `securityContext: {fsGroup: 1000, fsGroupChangePolicy: OnRootMismatch}` while keeping container `runAsUser: 1000` and `runAsNonRoot: true`, and have it write `ok` to `/data/app.log`.

<details>
<summary>Solution</summary>

```bash
kubectl delete pod perm-pod --wait=true && kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: {name: perm-pod}
spec:
  securityContext: {fsGroup: 1000, fsGroupChangePolicy: OnRootMismatch}
  containers: [{name: app, image: busybox:1.36.1, securityContext: {runAsUser: 1000, runAsNonRoot: true}, command: [sh, -c, 'echo ok > /data/app.log && sleep 3600'], volumeMounts: [{name: data, mountPath: /data}]}]
  volumes: [{name: data, persistentVolumeClaim: {claimName: perm-pvc}}]
EOF
kubectl wait --for=condition=Ready pod/perm-pod --timeout=2m
```

</details>

**Check:**

```bash
kubectl get pod perm-pod -o custom-columns='POD:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,FSGROUP:.spec.securityContext.fsGroup,NONROOT:.spec.containers[0].securityContext.runAsNonRoot,CLAIM:.spec.volumes[0].persistentVolumeClaim.claimName'
kubectl exec perm-pod -- sh -c 'id; ls -ld /data; cat /data/app.log'
```

Expected output: `perm-pod` shows `True`, `FSGROUP` `1000`, `NONROOT` `true`, `CLAIM` `perm-pvc`; `exec` shows `uid=1000` with `1000` in `groups=`, `/data` group-owned by `1000` (`drwxrwsr-x`), and `ok`. A wrong result shows `FSGROUP` `<none>`, `uid=0` (running as root), or fails `cat /data/app.log`.

---

### Task 5: Diagnose a Storage `ResourceQuota` Admission Rejection

**Goal:** Observe how a `ResourceQuota` (`storage-cap`, `requests.storage=2Gi` in namespace `quota-lab`) rejects an oversized `5Gi` PVC at admission with HTTP `403 Forbidden` (leaving no PVC for `get`/`describe`), then create `quota-pvc` at `1Gi` (`ReadWriteOnce`, `standard`) within the cap.

Create namespace `quota-lab` and the `2Gi` storage quota:

```bash
kubectl create namespace quota-lab
kubectl create quota storage-cap -n quota-lab --hard=requests.storage=2Gi
kubectl describe resourcequota storage-cap -n quota-lab
```

Submit an oversized `5Gi` PVC and observe both `Forbidden` and `NotFound`:

```bash
kubectl create -n quota-lab -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata: {name: quota-probe-pvc}
spec: {accessModes: [ReadWriteOnce], resources: {requests: {storage: 5Gi}}, storageClassName: standard}
EOF
kubectl get pvc quota-probe-pvc -n quota-lab
```

**Hint:** Compare `Used` (`0`) against `Hard` (`2Gi`) in `kubectl describe resourcequota storage-cap -n quota-lab`. Keep `storage-cap` at `2Gi` and create `quota-pvc` in `quota-lab` requesting `1Gi` (`ReadWriteOnce`, `storageClassName: standard`).

<details>
<summary>Solution</summary>

```bash
kubectl apply -n quota-lab -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata: {name: quota-pvc}
spec: {accessModes: [ReadWriteOnce], resources: {requests: {storage: 1Gi}}, storageClassName: standard}
EOF
```

</details>

**Check:**

```bash
kubectl get resourcequota storage-cap -n quota-lab
kubectl get pvc quota-pvc -n quota-lab -o custom-columns='PVC:.metadata.name,SC:.spec.storageClassName,MODE:.spec.accessModes[*],REQ:.spec.resources.requests.storage'
```

Expected output: `storage-cap` shows `requests.storage: 1Gi/2Gi`, and `quota-pvc` shows `standard`, `ReadWriteOnce`, `1Gi`. A wrong result changes the `2Gi` hard limit, requests a size other than `1Gi`, or leaves `quota-pvc` missing.

---

### Challenge: Fix a Static PV Binding Mismatch (`FailedBinding`)

**Goal:** Without modifying `challenge-pv`, diagnose why `challenge-pod` and `challenge-pvc` stay `Pending`, fix the mismatch so `challenge-pvc` binds to `challenge-pv` and `challenge-pod` reaches `Ready`, then inspect disk space inside `/data`.

Deploy the broken static-volume workload:

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: PersistentVolume
metadata: {name: challenge-pv}
spec: {capacity: {storage: 1Gi}, accessModes: [ReadWriteOnce], persistentVolumeReclaimPolicy: Retain, storageClassName: "", hostPath: {path: /tmp/cka45-challenge}}
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata: {name: challenge-pvc}
spec: {accessModes: [ReadWriteMany], resources: {requests: {storage: 1Gi}}, storageClassName: ""}
---
apiVersion: v1
kind: Pod
metadata: {name: challenge-pod}
spec:
  containers: [{name: app, image: busybox:1.36.1, command: [sleep, "3600"], volumeMounts: [{name: data, mountPath: /data}]}]
  volumes: [{name: data, persistentVolumeClaim: {claimName: challenge-pvc}}]
EOF
```

**Hint:** Follow the consumer-to-supplier path: describe `challenge-pod`, describe `challenge-pvc` (notice `FailedBinding`), and compare `challenge-pvc` against `kubectl get pv challenge-pv`. Because `spec.accessModes` is immutable and `challenge-pod` is unscheduled, delete `challenge-pvc` and recreate it with the matching access mode (`ReadWriteOnce`) and `storageClassName: ""`.

<details>
<summary>Solution</summary>

```bash
kubectl delete pvc challenge-pvc --wait=true && kubectl apply -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata: {name: challenge-pvc}
spec: {accessModes: [ReadWriteOnce], resources: {requests: {storage: 1Gi}}, storageClassName: ""}
EOF
kubectl wait --for=condition=Ready pod/challenge-pod --timeout=2m
```

</details>

**Check:**

```bash
kubectl get pv challenge-pv
kubectl get pvc challenge-pvc
kubectl exec challenge-pod -- df -h /data
```

Expected output: `challenge-pv` shows `Bound` to `default/challenge-pvc` with `RWO`, `challenge-pvc` shows `Bound` to `challenge-pv`, and `df -h /data` prints the mounted filesystem's size and free space. A wrong result leaves `challenge-pv` `Available` and `challenge-pvc` `Pending`, binds `challenge-pvc` to a dynamic `standard` PV instead of `challenge-pv`, or fails `kubectl exec`.

---

### Cleanup

```bash
kind delete cluster --name kubedojo-cka45
rm -f "$HOME/kubedojo-cka45.yaml"
```

---

## Sources

- [Kubernetes v1.37: Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/) (binding, access modes, retroactive default StorageClass, Storage Object in Use Protection, volume expansion and failure recovery) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/) and [Volume Attributes Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-attributes-classes/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/), [Volume Types (`hostPath`)](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath), and [Dynamic Volume Provisioning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/dynamic-provisioning/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Configure a Security Context for a Pod or Container](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/) (`fsGroup`, `fsGroupChangePolicy`, CSI delegation) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Resource Quotas](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/) and [Limit Ranges](https://v1-37.docs.kubernetes.io/docs/concepts/policy/limit-range/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Force Delete StatefulSet Pods](https://v1-37.docs.kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/) and [Node Shutdowns](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/node-shutdown/) (`out-of-service` taint and forced storage detach timeout) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Pods](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/#pod-update-and-replacement), [Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase), [Debug Pods](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-pods/), [Debug Running Pods](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/), [Pod Security Standards](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/), [Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#max-surge), and [StatefulSets](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 API Reference: CSIDriver](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-driver-v1/), [CSINode](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-node-v1/), and [VolumeAttachment](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/volume-attachment-v1/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: kubectl Reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_get/) ([describe](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_describe/), [events](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_events/), [exec](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_exec/), [logs](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/), [patch](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_patch/)) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go): `ValidatePersistentVolumeClaimUpdate`, [`storage/validation.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/storage/validation/validation.go), [`pv_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go), [`pv_helpers.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/component-helpers/storage/volume/pv_helpers.go), [`pvc_protection_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/pvcprotection/pvc_protection_controller.go), [`volume_binding.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumebinding/volume_binding.go), [`volume_restrictions.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumerestrictions/volume_restrictions.go), [`host_path.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/hostpath/host_path.go), [`local.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/local/local.go), [`nfs.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/nfs/nfs.go), [`volume_linux.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/volume_linux.go), [`csi_mounter.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/csi/csi_mounter.go), [`volume_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/volumemanager/volume_manager.go), [`reconciler.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/attachdetach/reconciler/reconciler.go), [`limitranger/admission.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/limitranger/admission.go), [`persistent_volume_claims.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/quota/v1/evaluator/core/persistent_volume_claims.go), and [`events.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/events/events.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes CSI GA announcement](https://kubernetes.io/blog/2019/01/15/container-storage-interface-ga/), [external-provisioner](https://github.com/kubernetes-csi/external-provisioner), [external-attacher](https://github.com/kubernetes-csi/external-attacher), and [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)

---

## Next Module

Continue to the [Part 4 Cumulative Quiz](../part4-cumulative-quiz/) to test your storage knowledge before moving into broader Kubernetes troubleshooting.
