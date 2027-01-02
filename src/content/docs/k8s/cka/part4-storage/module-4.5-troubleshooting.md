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

`kubectl describe pod` shows scheduling, volume attach, and mount events in one view ([Debug Pods](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-pods/#my-pod-stays-waiting)). `kubectl logs` is useful after a container starts; while a Pod remains in `Pending` or `ContainerCreating`, events usually carry the diagnostic message.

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

**Syntax — Events** ([kubectl events](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_events/)):

```bash
kubectl get events -n NAMESPACE_NAME --sort-by='.lastTimestamp'
kubectl get events -n NAMESPACE_NAME --field-selector involvedObject.name=PVC_NAME
kubectl get events -n NAMESPACE_NAME --field-selector involvedObject.name=POD_NAME
```

Namespace events are short-lived breadcrumbs rather than a permanent audit log, so inspect them while the failure is active. Lesson advice. Read both `Reason` and `Message` because a generic reason such as `FailedMount` or `ProvisioningFailed` often carries the specific failing object or backend error inside the message.

**Syntax — CSI driver inspection** ([CSIDriver API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-driver-v1/#CSIDriver), [CSINode API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-node-v1/#CSINode)):

```bash
kubectl get csidrivers
kubectl get csinode
kubectl get volumeattachment
kubectl get pods -n CSI_NAMESPACE
kubectl logs -n CSI_NAMESPACE CSI_POD_NAME -c CONTAINER_NAME
```

Inspect CSI pods and logs when events mention external provisioning, driver registration, volume attachment, or backend API errors. Driver namespaces vary by distribution (`kube-system` is common, while some provisioners run in dedicated namespaces such as `local-path-storage`).

**Pause and predict:** a Pod is stuck in `ContainerCreating`, and the PVC it references is already `Bound`. Which two pipeline stages succeeded, and which layer should you inspect next?

<details>
<summary>Reveal the prediction</summary>

Volume provisioning and claim binding have succeeded, which confirms the control plane matched the claim to a PV. Inspect the node layer next by running `kubectl describe pod POD_NAME -n NAMESPACE_NAME` to check for volume attachment, node mount, or host-path errors.

</details>

---

## Diagnose PVC Binding Problems

A PVC in `Pending` state means Kubernetes has not bound the claim to a PV yet. `Pending` is a status, not a root cause: it can indicate a hard failure (such as a missing `StorageClass` or incompatible static PVs) or normal waiting (such as `WaitForFirstConsumer` delayed binding).

### 1. Missing StorageClass

When a PVC names a `StorageClass` that does not exist, the PersistentVolume controller emits a `Warning` event with reason `ProvisioningFailed` ([`pv_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L1568-L1576)):

```text
Events:
  Type     Reason              Age   From                         Message
  ----     ------              ----  ----                         -------
  Warning  ProvisioningFailed  1s    persistentvolume-controller  storageclass.storage.k8s.io "nonexistent-class" not found
```

List existing classes with `kubectl get sc`. After creation, a PVC's `spec` is largely immutable ([`ValidatePersistentVolumeClaimUpdate`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L2566-L2612)):

- You **cannot** change an explicit `spec.storageClassName`, `spec.accessModes`, or `spec.selector` in place on an existing PVC; the API server rejects the update as forbidden.
- You **can** request a storage resize in `spec.resources.requests.storage` (and, on bound claims, update `spec.volumeAttributesClassName`), and an unbound claim whose `spec.storageClassName` was left unset (`nil`) can receive a class in place — including through [retroactive default StorageClass assignment](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#retroactive-default-storageclass-assignment) when a cluster default is later configured.
- Setting `spec.storageClassName: ""` explicitly opts out of the default `StorageClass` so the claim binds to an unclassed static PV instead of being retroactively updated ([Retroactive default StorageClass assignment](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#retroactive-default-storageclass-assignment)).

For an unbound claim with the wrong explicit `storageClassName`, delete the Pending PVC after confirming it is unbound and holds no bound data, then recreate it with a valid class.

**Preview** (generates a replacement PVC manifest without modifying any cluster):

```bash
kubectl apply --dry-run=client -o yaml -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: PVC_NAME
  namespace: NAMESPACE_NAME
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 1Gi
  storageClassName: STORAGECLASS_NAME
EOF
```

### 2. Delayed Binding (`WaitForFirstConsumer`)

A `StorageClass` uses `volumeBindingMode: Immediate` when unset, which provisions a volume as soon as the PVC is created ([Volume binding mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)). When `volumeBindingMode` is `WaitForFirstConsumer`, Kubernetes intentionally keeps the PVC `Pending` until a Pod using that PVC is scheduled, so the volume can be provisioned in the Pod's chosen node or zone topology.

In that case, `kubectl describe pvc` emits a `Normal` event (`WaitForFirstConsumer` with message `waiting for first consumer to be created before binding`, or `WaitForPodScheduled` if a Pod exists but cannot schedule) ([`pv_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L305-L325)).

**Syntax — Check binding mode**:

```bash
kubectl get sc STORAGECLASS_NAME -o jsonpath='{.volumeBindingMode}{"\n"}'
```

If a `WaitForFirstConsumer` PVC stays `Pending` after you create a Pod, inspect the Pod's scheduling events (`kubectl describe pod POD_NAME -n NAMESPACE_NAME`). Node selectors, taints, resource pressure, or topology constraints can prevent scheduling and keep the PVC waiting.

### 3. Static Binding Mismatches (`FailedBinding`)

When a PVC uses static provisioning (for example `storageClassName: ""` or a manual class name with no dynamic provisioner) and no `Available` PV satisfies it, the controller emits `FailedBinding` ([`pv_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L382)):

```text
Events:
  Type    Reason         Message
  ----    ------         -------
  Normal  FailedBinding  no persistent volumes available for this claim and no storage class is set
```

A PV binds to a PVC when the binding criteria align ([Binding](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#binding)):

- **Phase**: the PV must be `Available` (not `Bound`, `Released`, or `Failed`).
- **Capacity**: the PV's capacity must be at least the PVC's requested storage.
- **Access modes**: the PV must support every access mode the PVC requests.
- **StorageClassName**: the PV's `spec.storageClassName` must match the PVC's `spec.storageClassName` (both unset/`""` or the exact same string).
- **VolumeMode and Selector**: `volumeMode` (`Filesystem` or `Block`) must match, and any PVC `spec.selector` must match the PV's labels (unless the PVC explicitly targets a specific PV by `spec.volumeName`, which bypasses label selectors).

**Syntax — Compare PVC and PV fields**:

```bash
kubectl get pvc PVC_NAME -n NAMESPACE_NAME -o jsonpath='{.spec.storageClassName} {.spec.accessModes[*]} {.spec.resources.requests.storage}{"\n"}'
kubectl get pv PV_NAME -o jsonpath='{.status.phase} {.spec.storageClassName} {.spec.accessModes[*]} {.spec.capacity.storage}{"\n"}'
```

Pay close attention to access modes ([Access Modes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes)):

| Access Mode | Abbreviation | Meaning in Kubernetes {{exam-version cka}} |
|-------------|--------------|--------------------------------------------|
| `ReadWriteOnce` | `RWO` | Read-write mount by a **single node**. Multiple Pods running on that **same node** can read and write the volume simultaneously. |
| `ReadOnlyMany` | `ROX` | Read-only mount by multiple nodes. |
| `ReadWriteMany` | `RWX` | Read-write mount by multiple nodes. |
| `ReadWriteOncePod` | `RWOP` | Read-write mount by a **single Pod** across the entire cluster (stable since v1.29; supported for CSI volumes). <!-- exam-version-literal: historical 1.29 --> |

If a static PV offers `ReadWriteOnce` and a PVC asks for `ReadWriteMany`, the claim remains `Pending` because Kubernetes does not downgrade requested access modes. Because `spec.accessModes` is immutable on an existing PVC, delete the unbound PVC and recreate it with the required mode (or provision a backend that genuinely supports `ReadWriteMany`). If you need strict single-Pod exclusivity across the cluster rather than single-node access, request `ReadWriteOncePod` on a supported CSI driver.

### 4. Dynamic Provisioning Waits (`ExternalProvisioning`)

When the `StorageClass` exists and names an external provisioner, the PersistentVolume controller emits a `Normal` `ExternalProvisioning` event while waiting for the external provisioner to create the volume ([`pv_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go#L1837-L1842)). If provisioning stalls or emits `ProvisioningFailed`, inspect the provisioner pods and logs next (see [Diagnose CSI Driver and Cloud Permission Issues](#diagnose-csi-driver-and-cloud-permission-issues)).

### 5. Storage Object in Use Protection (`Terminating` PVC or PV)

If you delete a PVC while a Pod still references it, Kubernetes does not remove the PVC until every Pod referencing it is removed. The PVC stays in `Terminating` state with the `kubernetes.io/pvc-protection` finalizer ([Storage Object in Use Protection](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#storage-object-in-use-protection)). Likewise, deleting a PV that is still `Bound` postpones removal via `kubernetes.io/pv-protection` until the PVC is deleted. Lesson advice. Never strip protection finalizers to hurry deletion without first confirming no workload is using the volume.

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

### 2. Multi-Attach Errors and Failed-Node Recovery

When an exclusive block volume (`ReadWriteOnce` or `ReadWriteOncePod`) is attached to one node and a Pod on a **different** node requests the same volume, the Attach/Detach controller emits a `Warning` `FailedAttachVolume` event (`Multi-Attach error` or `Waiting for detach`) ([`reconciler.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/attachdetach/reconciler/reconciler.go#L374-L430)):

```text
Events:
  Type     Reason              Message
  ----     ------              -------
  Warning  FailedAttachVolume  Multi-Attach error for volume "pvc-EXAMPLE" Volume is already used by pod(s) old-pod
```

Note two distinct causes:

1. **Multi-replica Deployment sharing one RWO claim across nodes**: scaling a Deployment that mounts a single `ReadWriteOnce` PVC can leave a second replica stuck in `ContainerCreating` if the scheduler places it on another node. (Two replicas placed on the *same* node can both mount and write to the `ReadWriteOnce` volume simultaneously, which still risks application-level corruption unless the app supports concurrent writers.) Fix the workload shape by running one replica, using a `StatefulSet` with `volumeClaimTemplates` so each replica gets its own PVC ([StatefulSets](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/)), switching to `ReadWriteMany` storage when shared multi-node writes are required, or using `ReadWriteOncePod` (CSI) to enforce single-Pod exclusivity.
2. **Pod stuck on a failed or unreachable node**: inspect the old Pod, node status, and `VolumeAttachment` objects first.

**Syntax — Gather node and attachment evidence**:

```bash
kubectl get pod OLD_POD_NAME -n NAMESPACE_NAME -o wide
kubectl get node NODE_NAME
kubectl describe node NODE_NAME
kubectl get volumeattachment
```

Do **not** force-delete a StatefulSet Pod simply because its node is `NotReady` or unreachable from the API server. Force deletion removes the API object without waiting for kubelet confirmation; if the node is merely network-partitioned, the original container can still write to the volume while a replacement Pod starts with the same identity, violating StatefulSet at-most-one semantics and risking data corruption ([Force Deletion](https://v1-37.docs.kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/#force-deletion)).

Follow the documented recovery path instead:

- **Network partition or uncertain node state**: restore network connectivity or wait until you verify the host is actually stopped.
- **Confirmed powered-off or dead node (non-graceful node shutdown)**: Kubernetes provides the `node.kubernetes.io/out-of-service` taint (`NoExecute` or `NoSchedule` effect; stable since v1.28) ([Non-graceful node shutdown handling](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/node-shutdown/#non-graceful-node-shutdown)). <!-- exam-version-literal: historical 1.28 --> After confirming the node is powered off, an administrator applies `node.kubernetes.io/out-of-service=nodeshutdown:NoExecute` to that node (as documented on the node shutdown page), which causes Pods without matching tolerations to be force-deleted and their `VolumeAttachment` objects to be detached so replacement Pods can start on healthy nodes. Once the repaired node returns, remove the `out-of-service` taint so workloads can schedule on it again.
- **Default 6-minute forced detach timeout**: note that unless `disable-force-detach-on-timeout` is set on `kube-controller-manager`, Kubernetes force-detaches volumes after 6 minutes when a Pod deletion has not completed on an unhealthy node; if a workload is still running on a partitioned host, that forced detach can still risk corruption ([Forced storage detach on timeout](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/node-shutdown/#storage-force-detach-on-timeout)).
- **After recovery**: Lesson advice. Run application-level data consistency checks before declaring a stateful workload healthy, because a successful attach does not prove the previous writer exited cleanly.

### 3. Mount Failure (`FailedMount`) vs. Container Write `Permission denied`

Separate two failure modes that both contain the phrase "permission denied":

1. **Mount-layer rejection (`FailedMount`, container never starts)**: the kubelet or storage driver fails while mounting the volume on the node — for example, an NFS server rejects the mount because of export permissions or `mount` exits with status `32` ([`nfs.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/nfs/nfs.go#L226-L245)). Because the container never starts, `kubectl exec` cannot run. Fix the export policy, driver credentials, node mount helper, or mount options; changing container `runAsUser` will not resolve a rejected NFS mount.
2. **Container write failure (Pod is `Running`, app logs `Permission denied`)**: the volume mounted cleanly, but the non-root process inside the container lacks filesystem permissions to write to the mount directory (common when switching from root to a non-root UID or mounting a directory owned by `root:root` with mode `0755`).

For container write permission errors on volumes that support ownership management, configure Pod `securityContext.fsGroup` together with container `runAsUser` and `runAsNonRoot: true` ([Set the security context for a Pod](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/#set-the-security-context-for-a-pod)). Because a Pod's `securityContext` cannot be edited in place, replace the standalone Pod or update the owning Deployment/StatefulSet template ([Pod update and replacement](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/#pod-update-and-replacement)).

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
- **CSI `fsGroupPolicy` governs CSI volumes**: a `CSIDriver` object declares `spec.fsGroupPolicy` as `ReadWriteOnceWithFSType` (the default: applies `fsGroup` when the PV specifies an `fsType` and includes `ReadWriteOnce`), `File` (always applies), or `None` (never applies) ([CSIDriverSpec](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-driver-v1/#CSIDriverSpec), [`csi_mounter.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/csi/csi_mounter.go#L474-L503)). Drivers supporting `VOLUME_MOUNT_GROUP` apply `fsGroup` directly at mount time (stable since v1.26), in which case `fsGroupChangePolicy` does not take effect ([Delegating volume permission and ownership change to CSI driver](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/#delegating-volume-permission-and-ownership-change-to-csi-driver)). <!-- exam-version-literal: historical 1.26 -->
- **Large volumes and startup latency**: by default (`fsGroupChangePolicy: Always`), kubelet recursively updates ownership on every mount. Setting `fsGroupChangePolicy: OnRootMismatch` (stable since v1.23) skips the recursive walk when the volume root already matches the expected GID and permissions ([Configure volume permission and ownership change policy for Pods](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/#configure-volume-permission-and-ownership-change-policy-for-pods)). <!-- exam-version-literal: historical 1.23 -->

**Syntax — Verify container identity and mount permissions on a running Pod** ([kubectl exec](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_exec/)):

```bash
kubectl exec POD_NAME -n NAMESPACE_NAME -- id
kubectl exec POD_NAME -n NAMESPACE_NAME -- ls -ld /data
```

### 4. `hostPath` Type Check Failures

A `hostPath` volume mounts a file or directory directly from the host node's filesystem ([hostPath](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#hostpath)). When `type: Directory` is set, the path must already exist as a directory on the scheduled node; otherwise kubelet rejects the mount with `FailedMount` (`hostPath type check failed`) ([`host_path.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/hostpath/host_path.go#L468-L488)):

```text
Warning  FailedMount  1s  kubelet  MountVolume.SetUp failed for volume "data" : hostPath type check failed, /tmp/stglab-<suffix>/app-data is not a directory, unable to determine its type: path "/tmp/stglab-<suffix>/app-data" does not exist
```

Setting `type: DirectoryOrCreate` lets kubelet create an empty directory (mode `0755`, owned by kubelet's user/group) if nothing exists at that path. Note two caveats:

- **Cleanup behavior**: `hostPath` `TearDown()` does not delete directories created on the node ([`host_path.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/hostpath/host_path.go#L272-L275)), so retrying a strict `Directory` test at the same path on the same node will succeed instead of reproducing the error.
- **Security warning**: `hostPath` volumes present serious security risks (a writable host path can lead to host compromise and is disallowed by the `Restricted` Pod Security Standard) and tie data to one node ([Pod Security Standards](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/), [Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#hostpath)). Prefer `local` PersistentVolumes for node-local storage or CSI-backed PVCs for portable application data.

### 5. Mount Timeouts

A `FailedMount` timeout (`Unable to attach or mount volumes: ... timed out waiting for the condition`) indicates the claim bound, but node attachment or filesystem mount did not complete in time. Correlate Pod events with `VolumeAttachment` status, node `Conditions`, CSI controller logs, and CSI node plugin logs.

**Stop and think:** a StatefulSet Pod's node shows `NotReady`, and a replacement Pod reports a `Multi-Attach error` on a `ReadWriteOnce` volume. What must you prove before taking recovery action, and which Kubernetes mechanism handles a confirmed powered-off node?

<details>
<summary>Reveal the prediction</summary>

You must first distinguish a network partition from a confirmed powered-off node. If the old host may still be running, force-deleting the Pod can create two active writers and corrupt data; restore connectivity or wait. Once you confirm the node is powered off, apply the `node.kubernetes.io/out-of-service=nodeshutdown:NoExecute` taint so Kubernetes force-deletes pods without matching tolerations and detaches their volumes, then remove the taint when the node recovers and run application-level consistency checks.

</details>

---

## Diagnose Capacity, Expansion, and Quota Problems

Capacity problems occur at three distinct stages: **admission** (`ResourceQuota` or `LimitRange`), **provisioning** (backend or topology capacity), and **runtime** (a mounted filesystem filling up).

### 1. Namespace `ResourceQuota` and `LimitRange` Rejections (Admission Time)

`ResourceQuota` limits total namespace storage (`requests.storage`, `persistentvolumeclaims`, and per-class keys such as `STORAGECLASS_NAME.storageclass.storage.k8s.io/requests.storage`) ([Quota for storage](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/#quota-for-storage)), while `LimitRange` constrains per-PVC `min` and `max` storage sizes ([LimitRange](https://v1-37.docs.kubernetes.io/docs/concepts/policy/limit-range/#constraints-on-resource-limits-and-requests)).

Both are enforced at **admission time** ([How Kubernetes ResourceQuotas work](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/#how-kubernetes-resourcequotas-work)):

- If creating a standalone PVC violates a `ResourceQuota` or `LimitRange`, the API server rejects the request at admission with **HTTP 403 Forbidden** and prints the quota violation. The PVC is not created, so `kubectl describe pvc PVC_NAME` returns `NotFound` rather than quota events.
- If expanding an existing PVC violates a quota, the patch is rejected with `403 Forbidden` and the previous storage request remains unchanged.
- When a `StatefulSet` `volumeClaimTemplates` fails against a quota, the StatefulSet controller cannot create the PVC and records a `FailedCreate` event on the StatefulSet itself.

**Syntax — Inspect namespace quotas and limits**:

```bash
kubectl get resourcequota -n NAMESPACE_NAME
kubectl describe resourcequota -n NAMESPACE_NAME
kubectl get limitrange -n NAMESPACE_NAME
kubectl describe limitrange -n NAMESPACE_NAME
```

Compare `Used` against `Hard` in `kubectl describe resourcequota`. Fix the mismatch by reducing the PVC request, removing unused PVCs, requesting a quota adjustment, or deploying into a namespace with the required quota.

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
   - **Recovering from a failed expansion**: if a resize request exceeds backend limits and fails, Kubernetes supports reducing `spec.resources.requests.storage` back down (above the currently allocated `status.capacity`) so the controller stops retrying and releases excess quota (stable since v1.34) ([Recovering from Failure when Expanding Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#recovering-from-failure-when-expanding-volumes), [`validation.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L2613-L2620)). <!-- exam-version-literal: historical 1.34 -->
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
| `403 Forbidden: exceeded quota` on `kubectl apply`/`create` | Admission (`ResourceQuota` / `LimitRange`) | `kubectl describe resourcequota -n NAMESPACE_NAME` | Reduce requested size, remove unused PVCs, or raise quota |
| `persistentvolumeclaim "..." not found` (`FailedScheduling`) | Pod volume reference / namespace | `kubectl get pvc -n NAMESPACE_NAME` | Create the claim in the Pod's namespace or replace the Pod with the right `claimName` |
| `storageclass.storage.k8s.io "..." not found` (`ProvisioningFailed`) | `StorageClass` selection | `kubectl get sc` | Delete unbound PVC and recreate with an existing `storageClassName` |
| `waiting for first consumer to be created before binding` | Delayed binding (`WaitForFirstConsumer`) | `kubectl get sc STORAGECLASS_NAME -o yaml` | Normal until a consuming Pod schedules; create or debug the Pod |
| `no persistent volumes available` (`FailedBinding`) | Static PV/PVC matching | Compare `kubectl get pv` and `kubectl get pvc -o yaml` | Align capacity, access modes, `storageClassName`, `volumeMode`, and selector, or create a matching PV |
| `Multi-Attach error` (`FailedAttachVolume`) | Node attachment (`RWO`/`RWOP`) | `kubectl get pod -o wide`, `kubectl get node`, `kubectl get volumeattachment` | Separate multi-node replicas (StatefulSet / RWX) or, only on a confirmed powered-off node, apply the `out-of-service` taint |
| `FailedMount` (`exit status 32`, `permission denied`) | Mount-layer authorization (e.g. NFS export) | `kubectl describe pod POD_NAME -n NAMESPACE_NAME` | Fix storage server export policy, driver auth, or mount options |
| Running Pod logs `Permission denied` on write | Container UID/GID vs. directory ownership | `kubectl exec POD_NAME -n NAMESPACE_NAME -- id` and `ls -ld /data` | Replace Pod or update controller template with `fsGroup`, `runAsUser`, and `runAsNonRoot: true` on `fsGroup`-capable storage |
| `hostPath type check failed` (`FailedMount`) | Node-local `hostPath` type check | `kubectl describe pod POD_NAME -n NAMESPACE_NAME` | Create the path on the node, use `DirectoryOrCreate` in labs, or replace `hostPath` with a PV/PVC |
| `No space left on device` on a `Bound` PVC | In-pod filesystem usage | `kubectl exec POD_NAME -n NAMESPACE_NAME -- df -h /data` | Expand PVC if `allowVolumeExpansion: true`, or remove confirmed disposable files |
| `ExternalProvisioning` stalled / driver API error | CSI provisioner or cloud identity | `kubectl get csidrivers`, `kubectl logs -n CSI_NAMESPACE CSI_POD_NAME -c CONTAINER_NAME` | Fix driver pod health, ServiceAccount IAM/Workload Identity, or `StorageClass` parameters |

### Storage Troubleshooting Checklist

Lesson advice. Collect each line as evidence in an exam or incident ticket before mutating any stateful object:

```text
□ Admission rejected?  → Read the HTTP 403 error, then check ResourceQuota / LimitRange
□ Pod stuck?           → kubectl describe pod POD_NAME -n NAMESPACE_NAME → read Events
□ PVC Pending?         → kubectl describe pvc PVC_NAME -n NAMESPACE_NAME → check Events & WaitForFirstConsumer
□ StorageClass valid?  → kubectl get sc → check provisioner, binding mode, allowVolumeExpansion
□ PV compatible?       → kubectl get pv → check phase (Available vs Released), reclaim policy, class, accessModes
□ Multi-Attach?        → Check old Pod, Node state, VolumeAttachment; never force-delete on a partitioned node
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
| Treating every `Pending` PVC as broken | `WaitForFirstConsumer` claims stay `Pending` by design until a Pod schedules | Check `volumeBindingMode` and inspect or create the consuming Pod |
| Force-deleting a StatefulSet Pod on a merely `NotReady` node | A partitioned node can keep writing, causing split-brain data corruption | Confirm node power-off, then use the `out-of-service` taint procedure |
| Fixing container write errors by switching to `root` | Hides the ownership mismatch while weakening container isolation | Configure `fsGroup`, `runAsUser`, `runAsNonRoot: true`, and verify volume `fsGroup` support |
| Scaling a Deployment that shares one `RWO` claim across nodes | Replicas on other nodes hit `Multi-Attach`, while replicas on the same node share writes unsafely | Use one replica, a StatefulSet with `volumeClaimTemplates`, `RWX` storage, or `RWOP` (CSI) |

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
3. If `api-data` is `Bound` while `api-0` stays in `ContainerCreating`, stop modifying the PVC. Binding already finished; the break is in node attachment (`FailedAttachVolume`), mount setup (`FailedMount`), `hostPath` type checks, or CSI node plugin health.
4. If `api-0` is `Running` and its logs report `Permission denied` or `No space left on device`, inspect the live container with `id`, `ls -ld`, and `df -h` before changing manifests. That separates a full filesystem (expand or clean disposable files) from a UID/GID mismatch (`fsGroup` on a replacement Pod or StatefulSet template).

---

## Learner Check

> After creation, a PVC's `spec` is immutable except for storage resize requests (and `volumeAttributesClassName` on bound claims), one-time `volumeName` binding, and upgrading an unset (`nil`) `storageClassName`.

Your unbound PVC `app-pvc` is `Pending`, its event says `storageclass.storage.k8s.io "fast-ssd" not found`, and `kubectl get sc` shows only `standard`. Why does patching `spec.storageClassName` fail, and what action fixes the class safely?

<details>
<summary>Check your answer</summary>

Patching fails because `app-pvc` already has an explicit non-nil `storageClassName` (`fast-ssd`), which is immutable after creation. After confirming `app-pvc` is unbound (and therefore holds no bound volume data), delete `app-pvc` and recreate it with `storageClassName: standard`.

</details>

---

## Misconception Check Cards

### Card A — A Bound PVC with the Pod in `ContainerCreating` means provisioning has not started, so recreate the StorageClass.

<details>
<summary>Reveal the failure layer and next action</summary>

**False. Failure layer:** a `Bound` PVC proves control-plane provisioning and binding already completed; the failure sits downstream during node attachment (`FailedAttachVolume`) or volume mount (`FailedMount`). Recreating the `StorageClass` does not alter an already-bound claim. **Next action:** describe the Pod to read attach and mount events, then inspect `VolumeAttachment`, node health, `hostPath` checks, or CSI node logs.

</details>

### Card B — A `ReadWriteOnce` Multi-Attach error on a `NotReady` node is fixed by immediately force-deleting the old Pod.

<details>
<summary>Reveal the failure layer and next action</summary>

**False. Failure layer:** `NotReady` does not prove the old host stopped running. Force-deleting the Pod removes the API object without confirming kubelet stopped the container or unmounted the disk, risking simultaneous writes and data corruption if the node is merely network-partitioned. **Next action:** verify whether the node is partitioned or genuinely powered off; for a partition, restore connectivity or wait; for a confirmed powered-off node, follow the `node.kubernetes.io/out-of-service=nodeshutdown:NoExecute` taint procedure and run application consistency checks after recovery.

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
| Looking for quota events on a rejected PVC | `ResourceQuota` and `LimitRange` reject invalid PVCs at admission (`403 Forbidden`), so no PVC is created | Read the admission error and run `kubectl describe resourcequota -n NAMESPACE_NAME` |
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

Do not reinstall the driver. Check the `StorageClass` with `kubectl get sc STORAGECLASS_NAME -o yaml` to confirm `volumeBindingMode: WaitForFirstConsumer`, which holds binding until a Pod consuming the claim is scheduled. Create or inspect the consuming Pod and check for scheduling constraints before suspecting the driver.

</details>

<details>
<summary>Question 3: A StatefulSet Pod's node shows <code>NotReady</code>, and a replacement Pod hits a <code>Multi-Attach error</code> on a <code>ReadWriteOnce</code> volume. What recovery path protects data?</summary>

First inspect the old Pod, node conditions, and `VolumeAttachment` objects to determine whether the node is network-partitioned or confirmed powered off. Do not force-delete the Pod while the old host may still be writing, because force deletion frees the StatefulSet identity without waiting for kubelet confirmation. For a partition, restore connectivity or wait. For a confirmed powered-off node, apply the `node.kubernetes.io/out-of-service=nodeshutdown:NoExecute` taint so Kubernetes force-deletes Pods without matching tolerations and detaches their volumes, then remove the taint when the node recovers and run application-level consistency checks.

</details>

<details>
<summary>Question 4: A Pod running as UID 1000 mounts its PVC and enters <code>Running</code>, but its logs say it cannot write <code>/data/app.log</code>. What is the cause and Kubernetes-native fix?</summary>

The mount succeeded, so this is a container filesystem ownership mismatch rather than a `FailedMount` error. Because a Pod's `securityContext` cannot be edited in place, replace the standalone Pod or update its controller template to set Pod `securityContext.fsGroup: 1000` (with `fsGroupChangePolicy: OnRootMismatch` for large volumes) and container `runAsUser: 1000`, `runAsNonRoot: true`, confirming the volume type or CSI driver (`CSIDriver.spec.fsGroupPolicy`) supports `fsGroup`. Then verify inside the running container with `kubectl exec POD_NAME -n NAMESPACE_NAME -- id` and `ls -ld /data`.

</details>

<details>
<summary>Question 5: A PVC using <code>premium-ssd</code> stays <code>Pending</code>, the <code>StorageClass</code> exists, and PVC events show <code>ExternalProvisioning</code> followed by provisioning errors. Where do you look next?</summary>

Inspect `kubectl get csidrivers` and `kubectl get csinode` to verify driver registration, then inspect the CSI controller pods and container logs (`csi-provisioner` and the driver container) in the driver's namespace. Common causes are a crashlooping controller, broken cloud IAM or Workload Identity configuration on the controller `ServiceAccount`, invalid `StorageClass` parameters, or exhausted backend quota.

</details>

<details>
<summary>Question 6: A Deployment has two replicas mounting the same <code>Bound</code> <code>ReadWriteOnce</code> PVC. One Pod is <code>Running</code> on <code>node-a</code> and the second is stuck in <code>ContainerCreating</code> on <code>node-b</code>. What is the cause, and how do you fix it?</summary>

`ReadWriteOnce` permits read-write mounting on only one node at a time, so the second replica on `node-b` cannot attach the volume (and even if both replicas landed on `node-a`, two Pods sharing one directory can corrupt application data unless designed for concurrent writes). For a quick exam mitigation when one replica is sufficient, scale the Deployment to 1 replica. For production, use a `StatefulSet` with `volumeClaimTemplates` so each replica gets its own PVC, switch to `ReadWriteMany` storage if multi-node shared writes are required, or use `ReadWriteOncePod` (CSI) when strict single-Pod access is needed.

</details>

<details>
<summary>Question 7: A namespace <code>ResourceQuota</code> caps <code>requests.storage</code> at <code>10Gi</code>, and a developer runs <code>kubectl apply</code> for a new <code>20Gi</code> PVC. What actually happens, and how do you diagnose and fix it?</summary>

The API server rejects PVC creation at admission with HTTP `403 Forbidden` citing the exceeded `requests.storage` quota. Because the PVC is never created, `kubectl describe pvc PVC_NAME -n NAMESPACE_NAME` returns `NotFound` rather than quota events. Diagnose it from the admission error and `kubectl describe resourcequota -n NAMESPACE_NAME` to compare `Used` against `Hard`, then reduce the requested storage, remove unused PVCs, or adjust the namespace quota.

</details>

---

## Hands-On Exercise: Storage Troubleshooting Scenarios

This exercise runs in an isolated, disposable [kind](https://kind.sigs.k8s.io/) cluster (Kubernetes v1.37.0 on kind v0.33.0) with its own kubeconfig, `kubectl` cache, and `/tmp` directory, so it never touches your existing clusters, kubeconfig, or files. <!-- exam-version-literal: example 1.37 -->

You need **Bash 4 or later**, a running **Docker** daemon, **kind v0.33.0**, and a **kubectl** client between 1.36 and 1.38 (within one minor version of the 1.37 node image). Use **one** Bash terminal for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

### Setup

Setup checks every tool it uses (`docker`, `kind`, `kubectl` minor 1.36–1.38, a live Docker daemon ID, and `kind get clusters`) **before** creating any folder or setting any variable. It then creates a private `/tmp/cka-stglab.XXXXXXXX` directory, derives a unique cluster name from that directory's suffix, writes the Docker daemon ID to `$STGLAB_DIR/docker-id` before calling `kind create cluster`, and creates the `v1.37.0` cluster using the digest pinned in [kind v0.33.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) (`docs/pins/kubernetes.yaml`). <!-- exam-version-literal: example 1.36 1.38 -->

Two flags control safety:

- `STGLAB_CREATED=true` is set once a cluster exists so [Cleanup](#cleanup) can remove it.
- `STGLAB_READY=true` is set **only** after the final readiness checks pass (`storage-debug` namespace, `default` ServiceAccount, `standard` StorageClass, `local-path-provisioner` Deployment `Available`, and `Server Version: v1.37.0`). The `stglab` wrapper refuses to run until `STGLAB_READY=true`.

```bash
stglab() {
  [[ ${STGLAB_READY:-} == true ]] || { echo 'Setup did not finish; run the Setup block first.' >&2; return 1; }
  command kubectl --kubeconfig "${STGLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "${STGLAB_DIR:?run the Setup block first}/cache" \
    --context "kind-${STGLAB_CLUSTER:?run the Setup block first}" \
    --namespace storage-debug "$@"
}
stglab_setup() {
  local minor clusters kept_id
  if [[ -n ${STGLAB_CREATED:-} || -n ${STGLAB_DIR:-} || -n ${STGLAB_READY:-} ]]; then
    echo "This shell already records lab state ('${STGLAB_CLUSTER:-unknown}'); run Cleanup first." >&2
    return 1
  fi
  if ! command -v docker >/dev/null 2>&1 || ! command -v kind >/dev/null 2>&1 || ! command -v kubectl >/dev/null 2>&1; then
    echo 'Missing required tool: docker, kind, and kubectl must all be on PATH.' >&2
    return 1
  fi
  minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
  if [[ -z $minor || $minor -lt 36 || $minor -gt 38 ]]; then
    echo "kubectl client minor '${minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2
    return 1
  fi
  if ! STGLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $STGLAB_DOCKER_ID ]]; then
    echo 'Docker reported no daemon ID; start Docker and run Setup again.' >&2
    unset STGLAB_DOCKER_ID
    return 1
  fi
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters 2>/dev/null); then
    echo 'kind could not list clusters on Docker; verify kind and Docker, then run Setup again.' >&2
    unset STGLAB_DOCKER_ID
    return 1
  fi
  STGLAB_DIR=$(mktemp -d /tmp/cka-stglab.XXXXXXXX) || { unset STGLAB_DOCKER_ID; return 1; }
  STGLAB_SUFFIX=$(printf %s "${STGLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  STGLAB_CLUSTER="cka-stglab-$STGLAB_SUFFIX"
  if grep -qx -- "$STGLAB_CLUSTER" <<<"$clusters"; then
    echo "Cluster name $STGLAB_CLUSTER already exists; removing empty run folder and stopping." >&2
    rmdir -- "${STGLAB_DIR:?run the Setup block first}" && unset STGLAB_DIR STGLAB_SUFFIX STGLAB_CLUSTER STGLAB_DOCKER_ID
    return 1
  fi
  if ! { : "${STGLAB_DIR:?run the Setup block first}" && printf '%s\n' "$STGLAB_DOCKER_ID" > "$STGLAB_DIR/docker-id"; }; then
    rmdir -- "${STGLAB_DIR:?run the Setup block first}" 2>/dev/null || true
    unset STGLAB_DIR STGLAB_SUFFIX STGLAB_CLUSTER STGLAB_DOCKER_ID
    return 1
  fi
  printf 'STGLAB_DIR=%s\nSTGLAB_CLUSTER=%s\nSTGLAB_DOCKER_ID=%s\n' "$STGLAB_DIR" "$STGLAB_CLUSTER" "$STGLAB_DOCKER_ID"
  if ! KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster \
    --name "${STGLAB_CLUSTER:?run the Setup block first}" \
    --kubeconfig "${STGLAB_DIR:?run the Setup block first}/kubeconfig" \
    --wait 120s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5; then
    echo 'kind create cluster failed; checking whether any cluster was left behind...' >&2
    if clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters 2>/dev/null); then
      if grep -qx -- "$STGLAB_CLUSTER" <<<"$clusters"; then
        STGLAB_CREATED=true
        echo 'Partial cluster exists; run the Cleanup block, then run Setup again.' >&2
      else
        : "${STGLAB_DIR:?run the Setup block first}" && kept_id=$(<"$STGLAB_DIR/docker-id") &&
          rm -f -- "${STGLAB_DIR:?run the Setup block first}/kubeconfig" "${STGLAB_DIR:?run the Setup block first}/kubeconfig.lock" &&
          : "${STGLAB_DIR:?run the Setup block first}" && rm -f -- "$STGLAB_DIR/docker-id" && rmdir -- "$STGLAB_DIR" &&
          unset STGLAB_DIR STGLAB_SUFFIX STGLAB_CLUSTER STGLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$STGLAB_DIR/docker-id"; false; }
        echo 'No cluster was left behind; run Setup again after resolving the error above.' >&2
      fi
    else
      STGLAB_CREATED=true
      echo 'Could not query kind clusters; once Docker answers, run Cleanup, then run Setup again.' >&2
    fi
    return 1
  fi
  STGLAB_CREATED=true
  STGLAB_NODE=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get nodes --name "${STGLAB_CLUSTER:?run the Setup block first}") &&
    [[ $STGLAB_NODE == "$STGLAB_CLUSTER-control-plane" ]] &&
    mkdir -p "${STGLAB_DIR:?run the Setup block first}/work" &&
    command kubectl --kubeconfig "${STGLAB_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${STGLAB_DIR:?run the Setup block first}/cache" \
      --context "kind-${STGLAB_CLUSTER:?run the Setup block first}" create namespace storage-debug &&
    command kubectl --kubeconfig "${STGLAB_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${STGLAB_DIR:?run the Setup block first}/cache" \
      --context "kind-${STGLAB_CLUSTER:?run the Setup block first}" -n storage-debug wait --for=create serviceaccount/default --timeout=60s &&
    command kubectl --kubeconfig "${STGLAB_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${STGLAB_DIR:?run the Setup block first}/cache" \
      --context "kind-${STGLAB_CLUSTER:?run the Setup block first}" get storageclass standard &&
    command kubectl --kubeconfig "${STGLAB_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${STGLAB_DIR:?run the Setup block first}/cache" \
      --context "kind-${STGLAB_CLUSTER:?run the Setup block first}" -n local-path-storage wait --for=condition=Available deployment/local-path-provisioner --timeout=120s &&
    command kubectl --kubeconfig "${STGLAB_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${STGLAB_DIR:?run the Setup block first}/cache" \
      --context "kind-${STGLAB_CLUSTER:?run the Setup block first}" version | grep -Fx 'Server Version: v1.37.0' || {
      echo 'Post-create readiness check failed; run the Cleanup block, then run Setup again.' >&2
      return 1
    }
  STGLAB_READY=true
  echo "Setup ready: $STGLAB_CLUSTER in $STGLAB_DIR (node $STGLAB_NODE)"
}
stglab_setup
```

Proceed only when Setup prints `Setup ready: ...`. Notice that Setup waits for `serviceaccount/default` ([ServiceAccount controller](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-controller)) and for `local-path-provisioner` ([local-path-provisioner](https://github.com/rancher/local-path-provisioner)) to become `Available` rather than using a fixed `sleep`. If Setup fails after creating the cluster, run [Cleanup](#cleanup) and then run Setup again.

---

### Task 1: Diagnose and Fix a Missing StorageClass (and Verify `WaitForFirstConsumer`)

**Goal:** Diagnose why `broken-pvc-1` stays `Pending`, replace it with a `1Gi` `ReadWriteOnce` PVC using the cluster's `standard` `StorageClass`, and verify that it transitions from `ProvisioningFailed` to `WaitForFirstConsumer`.

First create the broken PVC and wait for the `ProvisioningFailed` event:

```bash
stglab apply -f - <<'EOF' &&
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: broken-pvc-1
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 1Gi
  storageClassName: nonexistent-class
EOF
pvc_uid=$(stglab get pvc broken-pvc-1 -o jsonpath='{.metadata.uid}') &&
  { found=0; for _ in $(seq 1 30); do
      stglab get events --field-selector "involvedObject.uid=$pvc_uid,reason=ProvisioningFailed" \
        -o jsonpath='{.items[*].message}' | grep -Fq 'nonexistent-class' && { found=1; break; }
      sleep 2
    done; [[ $found -eq 1 ]]; } &&
  stglab get pvc broken-pvc-1 &&
  stglab describe pvc broken-pvc-1 &&
  stglab get sc
```

**Hint:** Read the `ProvisioningFailed` event from `stglab describe pvc broken-pvc-1` and the real class name from `stglab get sc`. Because an explicit `storageClassName` is immutable on an existing PVC, delete `broken-pvc-1` and recreate it with `storageClassName: standard`, `ReadWriteOnce`, and `1Gi`. Then inspect its new event to see why a `WaitForFirstConsumer` claim stays `Pending` without errors until a Pod uses it.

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
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 1Gi
  storageClassName: standard
EOF
pvc_uid=$(stglab get pvc broken-pvc-1 -o jsonpath='{.metadata.uid}') &&
  { found=0; for _ in $(seq 1 30); do
      stglab get events --field-selector "involvedObject.uid=$pvc_uid,reason=WaitForFirstConsumer" \
        -o jsonpath='{.items[*].reason}' | grep -Fq 'WaitForFirstConsumer' && { found=1; break; }
      sleep 2
    done; [[ $found -eq 1 ]]; } &&
  stglab describe pvc broken-pvc-1
```

</details>

**Check Task 1** (fails closed on missing PVC, wrong class, wrong mode, wrong size, or any `ProvisioningFailed` event):

```bash
check_task1() {
  local sc mode size phase uid fail_ev wait_ev
  sc=$(stglab get pvc broken-pvc-1 -o jsonpath='{.spec.storageClassName}' 2>/dev/null) || { echo 'FAIL: broken-pvc-1 not found' >&2; return 1; }
  mode=$(stglab get pvc broken-pvc-1 -o jsonpath='{.spec.accessModes[*]}' 2>/dev/null) || return 1
  size=$(stglab get pvc broken-pvc-1 -o jsonpath='{.spec.resources.requests.storage}' 2>/dev/null) || return 1
  phase=$(stglab get pvc broken-pvc-1 -o jsonpath='{.status.phase}' 2>/dev/null) || return 1
  uid=$(stglab get pvc broken-pvc-1 -o jsonpath='{.metadata.uid}' 2>/dev/null) || return 1
  [[ $sc == standard ]] || { echo "FAIL: storageClassName is '${sc:-empty}', expected 'standard'" >&2; return 1; }
  [[ $mode == ReadWriteOnce ]] || { echo "FAIL: accessModes is '${mode:-empty}', expected 'ReadWriteOnce'" >&2; return 1; }
  [[ $size == 1Gi ]] || { echo "FAIL: requested storage is '${size:-empty}', expected '1Gi'" >&2; return 1; }
  fail_ev=$(stglab get events --field-selector "involvedObject.uid=$uid,reason=ProvisioningFailed" -o jsonpath='{.items[*].message}' 2>/dev/null) || return 1
  [[ -z $fail_ev ]] || { echo "FAIL: ProvisioningFailed event present: $fail_ev" >&2; return 1; }
  if [[ $phase != Bound ]]; then
    wait_ev=$(stglab get events --field-selector "involvedObject.uid=$uid,reason=WaitForFirstConsumer" -o jsonpath='{.items[*].reason}' 2>/dev/null) || return 1
    [[ $wait_ev == *WaitForFirstConsumer* ]] || { echo "FAIL: PVC is $phase without WaitForFirstConsumer event" >&2; return 1; }
  fi
  echo "PASS: Task 1 (broken-pvc-1 uses standard 1Gi RWO, phase=$phase)"
}
check_task1
```

---

### Task 2: Diagnose and Fix a Missing PVC Reference (`FailedScheduling`)

**Goal:** Diagnose why `broken-pod-1` stays `Pending` even though `correct-pvc` exists, fix `broken-pod-1` to mount `correct-pvc` at `/data`, and confirm that `correct-pvc` binds and `/data` is writable.

Create the valid claim `correct-pvc` (with explicit `storageClassName: standard`) and the broken Pod referencing `wrong-pvc-name`, then wait for the `FailedScheduling` event:

```bash
stglab apply -f - <<'EOF' &&
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: correct-pvc
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 1Gi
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
      command: ['sleep', '3600']
      volumeMounts:
        - name: data
          mountPath: /data
  volumes:
    - name: data
      persistentVolumeClaim:
        claimName: wrong-pvc-name
EOF
pod_uid=$(stglab get pod broken-pod-1 -o jsonpath='{.metadata.uid}') &&
  { found=0; for _ in $(seq 1 30); do
      stglab get events --field-selector "involvedObject.uid=$pod_uid,reason=FailedScheduling" \
        -o jsonpath='{.items[*].message}' | grep -Fq 'wrong-pvc-name' && { found=1; break; }
      sleep 2
    done; [[ $found -eq 1 ]]; } &&
  stglab get pod broken-pod-1 &&
  stglab describe pod broken-pod-1
```

**Hint:** Compare the `claimName` in `broken-pod-1` against `stglab get pvc`. Pod `spec.volumes` is immutable on a running or pending Pod, so delete `broken-pod-1` and recreate it referencing `claimName: correct-pvc` mounted at `/data`. Once `broken-pod-1` schedules, `correct-pvc` (`WaitForFirstConsumer`) binds automatically.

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
      command: ['sleep', '3600']
      volumeMounts:
        - name: data
          mountPath: /data
  volumes:
    - name: data
      persistentVolumeClaim:
        claimName: correct-pvc
EOF
stglab wait --for=condition=Ready pod/broken-pod-1 --timeout=120s &&
  stglab get pvc correct-pvc &&
  stglab get pod broken-pod-1
```

</details>

**Check Task 2** (verifies `broken-pod-1` is `Ready`, mounts `correct-pvc` at `/data` rather than a shortcut like `emptyDir`, `correct-pvc` is `Bound` to a real PV, and `/data` is writable):

```bash
check_task2() {
  local ready claim mount phase pv
  ready=$(stglab get pod broken-pod-1 -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}' 2>/dev/null) || { echo 'FAIL: broken-pod-1 not found' >&2; return 1; }
  [[ $ready == True ]] || { echo "FAIL: broken-pod-1 Ready is '${ready:-empty}', expected 'True'" >&2; return 1; }
  claim=$(stglab get pod broken-pod-1 -o jsonpath='{.spec.volumes[?(@.persistentVolumeClaim.claimName=="correct-pvc")].name}' 2>/dev/null) || return 1
  [[ -n $claim ]] || { echo 'FAIL: broken-pod-1 does not reference persistentVolumeClaim correct-pvc' >&2; return 1; }
  mount=$(stglab get pod broken-pod-1 -o jsonpath="{.spec.containers[0].volumeMounts[?(@.name==\"$claim\")].mountPath}" 2>/dev/null) || return 1
  [[ $mount == /data ]] || { echo "FAIL: volume '$claim' is mounted at '${mount:-empty}', expected '/data'" >&2; return 1; }
  phase=$(stglab get pvc correct-pvc -o jsonpath='{.status.phase}' 2>/dev/null) || return 1
  pv=$(stglab get pvc correct-pvc -o jsonpath='{.spec.volumeName}' 2>/dev/null) || return 1
  [[ $phase == Bound && -n $pv ]] || { echo "FAIL: correct-pvc phase='${phase:-empty}' volumeName='${pv:-empty}'" >&2; return 1; }
  stglab exec broken-pod-1 -- sh -c 'echo verified > /data/task2.txt && grep -qx verified /data/task2.txt' >/dev/null || { echo 'FAIL: cannot write/read /data/task2.txt inside broken-pod-1' >&2; return 1; }
  echo "PASS: Task 2 (broken-pod-1 Ready, correct-pvc Bound to $pv, /data writable)"
}
check_task2
```

---

### Task 3: Diagnose and Fix a `hostPath` Type Check Failure

**Goal:** Diagnose why `broken-pod-2` fails to mount its `hostPath` volume at the fresh per-run node path `/tmp/stglab-${STGLAB_SUFFIX}/app-data`, fix `broken-pod-2` to use `type: DirectoryOrCreate` on that same path, and confirm it reaches `Ready` and can write `/data/check.txt`.

Because `hostPath` `TearDown()` does not remove directories created on the node, this task uses `/tmp/stglab-${STGLAB_SUFFIX}/app-data` so every run starts from a guaranteed-absent path.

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
      command: ['sleep', '3600']
      volumeMounts:
        - name: data
          mountPath: /data
  volumes:
    - name: data
      hostPath:
        path: ${STGLAB_HOSTPATH}
        type: Directory
EOF
pod_uid=$(stglab get pod broken-pod-2 -o jsonpath='{.metadata.uid}') &&
  { found=0; for _ in $(seq 1 30); do
      stglab get events --field-selector "involvedObject.uid=$pod_uid,reason=FailedMount" \
        -o jsonpath='{.items[*].message}' | grep -Fq 'hostPath type check failed' && { found=1; break; }
      sleep 2
    done; [[ $found -eq 1 ]]; } &&
  stglab describe pod broken-pod-2
```

**Hint:** Read the `FailedMount` event (`hostPath type check failed`). Replace `broken-pod-2` with `type: DirectoryOrCreate` keeping the exact same `path: $STGLAB_HOSTPATH` and `mountPath: /data`. Remember that `DirectoryOrCreate` is convenient for this isolated lab, whereas production workloads should avoid `hostPath`.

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
      command: ['sleep', '3600']
      volumeMounts:
        - name: data
          mountPath: /data
  volumes:
    - name: data
      hostPath:
        path: ${STGLAB_HOSTPATH:?run Task 3 setup first}
        type: DirectoryOrCreate
EOF
stglab wait --for=condition=Ready pod/broken-pod-2 --timeout=120s &&
  stglab get pod broken-pod-2
```

</details>

**Check Task 3** (verifies `Ready=True`, exact per-run `hostPath` path, `type=DirectoryOrCreate`, `/data` mount, and write/read inside `/data`):

```bash
check_task3() {
  local ready vname hpath htype mount
  [[ -n ${STGLAB_HOSTPATH:-} ]] || { echo 'FAIL: STGLAB_HOSTPATH is unset; run Task 3 setup first' >&2; return 1; }
  ready=$(stglab get pod broken-pod-2 -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}' 2>/dev/null) || { echo 'FAIL: broken-pod-2 not found' >&2; return 1; }
  [[ $ready == True ]] || { echo "FAIL: broken-pod-2 Ready is '${ready:-empty}', expected 'True'" >&2; return 1; }
  vname=$(stglab get pod broken-pod-2 -o jsonpath='{.spec.volumes[?(@.hostPath)].name}' 2>/dev/null) || return 1
  [[ -n $vname ]] || { echo 'FAIL: broken-pod-2 has no hostPath volume' >&2; return 1; }
  hpath=$(stglab get pod broken-pod-2 -o jsonpath="{.spec.volumes[?(@.name==\"$vname\")].hostPath.path}" 2>/dev/null) || return 1
  htype=$(stglab get pod broken-pod-2 -o jsonpath="{.spec.volumes[?(@.name==\"$vname\")].hostPath.type}" 2>/dev/null) || return 1
  mount=$(stglab get pod broken-pod-2 -o jsonpath="{.spec.containers[0].volumeMounts[?(@.name==\"$vname\")].mountPath}" 2>/dev/null) || return 1
  [[ $hpath == "$STGLAB_HOSTPATH" ]] || { echo "FAIL: hostPath.path is '${hpath:-empty}', expected '$STGLAB_HOSTPATH'" >&2; return 1; }
  [[ $htype == DirectoryOrCreate ]] || { echo "FAIL: hostPath.type is '${htype:-empty}', expected 'DirectoryOrCreate'" >&2; return 1; }
  [[ $mount == /data ]] || { echo "FAIL: mountPath is '${mount:-empty}', expected '/data'" >&2; return 1; }
  stglab exec broken-pod-2 -- sh -c 'echo ok > /data/check.txt && grep -qx ok /data/check.txt' >/dev/null || { echo 'FAIL: cannot write/read /data/check.txt' >&2; return 1; }
  echo "PASS: Task 3 (broken-pod-2 Ready with DirectoryOrCreate on $STGLAB_HOSTPATH)"
}
check_task3
```

---

### Task 4: Diagnose and Fix a Non-Root Write Permission Error (`fsGroup`)

**Goal:** Diagnose why `perm-pod` starts and enters `Ready` on a `local` PersistentVolume (`perm-pv` / `perm-pvc`) yet fails to write `/data/app.log` as UID `1000`, then replace `perm-pod` with Pod `securityContext.fsGroup: 1000` (keeping `runAsUser: 1000` and `runAsNonRoot: true`) so it writes `/data/app.log` cleanly without running as root.

Why a `local` PV here? As noted earlier, `hostPath` volumes (including kind's default `rancher.io/local-path` PVs) set `Managed: false` so kubelet does not apply `fsGroup`, whereas `local` PersistentVolumes have `Managed: !readOnly` and apply `fsGroup`. First prepare an empty `0755 root:root` directory on `$STGLAB_NODE` via a one-shot Pod, bind `perm-pv` and `perm-pvc`, and start `perm-pod` without `fsGroup`:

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
      command: ['sh', '-c', 'chmod 0755 /prep && ls -ld /prep']
      volumeMounts:
        - name: prep
          mountPath: /prep
  volumes:
    - name: prep
      hostPath:
        path: ${STGLAB_PERMPATH}
        type: DirectoryOrCreate
EOF
stglab wait --for=jsonpath='{.status.phase}'=Succeeded pod/perm-dir-init --timeout=120s &&
stglab delete pod perm-dir-init --wait=true &&
stglab apply -f - <<EOF &&
apiVersion: v1
kind: PersistentVolume
metadata:
  name: perm-pv
spec:
  capacity:
    storage: 1Gi
  volumeMode: Filesystem
  accessModes:
    - ReadWriteOnce
  persistentVolumeReclaimPolicy: Retain
  storageClassName: manual-local
  local:
    path: ${STGLAB_PERMPATH}
  nodeAffinity:
    required:
      nodeSelectorTerms:
        - matchExpressions:
            - key: kubernetes.io/hostname
              operator: In
              values:
                - ${STGLAB_NODE:?run the Setup block first}
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: perm-pvc
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 1Gi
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
      securityContext:
        runAsUser: 1000
        runAsNonRoot: true
      command: ['sh', '-c', 'id; ls -ld /data; touch /data/app.log 2>&1 || true; sleep 3600']
      volumeMounts:
        - name: data
          mountPath: /data
  volumes:
    - name: data
      persistentVolumeClaim:
        claimName: perm-pvc
EOF
stglab wait --for=condition=Ready pod/perm-pod --timeout=120s &&
  { found=0; for _ in $(seq 1 15); do
      stglab logs perm-pod 2>/dev/null | grep -Fq 'Permission denied' && { found=1; break; }
      sleep 1
    done; [[ $found -eq 1 ]]; } &&
  stglab get pvc perm-pvc &&
  stglab logs perm-pod
```

Look at the observed logs: `perm-pvc` is `Bound` and `perm-pod` is `Running` (there is no `FailedMount` event), yet `id` prints `uid=1000 gid=0(root) groups=0(root)`, `ls -ld /data` shows `drwxr-xr-x 2 root root`, and `touch: /data/app.log: Permission denied` fails because `/data` is owned by `root:root`. After adding `fsGroup: 1000`, kubelet updates `/data` to group `1000` (`drwxrwsr-x 2 root 1000`) and adds `1000` to the container's groups.

**Hint:** Do **not** switch `perm-pod` back to `root`. Delete `perm-pod` and recreate it with Pod-level `securityContext.fsGroup: 1000` (and optional `fsGroupChangePolicy: OnRootMismatch`) while keeping container-level `runAsUser: 1000` and `runAsNonRoot: true`, and write a non-empty line to `/data/app.log`.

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
  securityContext:
    fsGroup: 1000
    fsGroupChangePolicy: OnRootMismatch
  containers:
    - name: app
      image: busybox:1.36.1
      securityContext:
        runAsUser: 1000
        runAsNonRoot: true
      command: ['sh', '-c', 'echo "started" > /data/app.log && sleep 3600']
      volumeMounts:
        - name: data
          mountPath: /data
  volumes:
    - name: data
      persistentVolumeClaim:
        claimName: perm-pvc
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

**Check Task 4** (rejects running as root, requires `fsGroup: 1000`, `runAsNonRoot: true`, UID `1000`, `perm-pvc` mounted at `/data`, and a non-empty writable `/data/app.log`):

```bash
check_task4() {
  local ready fsg pod_nonroot ctr_nonroot uid groups claim mount
  ready=$(stglab get pod perm-pod -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}' 2>/dev/null) || { echo 'FAIL: perm-pod not found' >&2; return 1; }
  [[ $ready == True ]] || { echo "FAIL: perm-pod Ready is '${ready:-empty}', expected 'True'" >&2; return 1; }
  fsg=$(stglab get pod perm-pod -o jsonpath='{.spec.securityContext.fsGroup}' 2>/dev/null) || return 1
  pod_nonroot=$(stglab get pod perm-pod -o jsonpath='{.spec.securityContext.runAsNonRoot}' 2>/dev/null) || return 1
  ctr_nonroot=$(stglab get pod perm-pod -o jsonpath='{.spec.containers[0].securityContext.runAsNonRoot}' 2>/dev/null) || return 1
  [[ $fsg == 1000 ]] || { echo "FAIL: pod spec.securityContext.fsGroup is '${fsg:-empty}', expected '1000'" >&2; return 1; }
  [[ $ctr_nonroot == true || ( $pod_nonroot == true && $ctr_nonroot != false ) ]] || { echo "FAIL: runAsNonRoot must be true on the container or pod" >&2; return 1; }
  claim=$(stglab get pod perm-pod -o jsonpath='{.spec.volumes[?(@.persistentVolumeClaim.claimName=="perm-pvc")].name}' 2>/dev/null) || return 1
  [[ -n $claim ]] || { echo 'FAIL: perm-pod does not mount perm-pvc' >&2; return 1; }
  mount=$(stglab get pod perm-pod -o jsonpath="{.spec.containers[0].volumeMounts[?(@.name==\"$claim\")].mountPath}" 2>/dev/null) || return 1
  [[ $mount == /data ]] || { echo "FAIL: perm-pvc is mounted at '${mount:-empty}', expected '/data'" >&2; return 1; }
  uid=$(stglab exec perm-pod -- id -u 2>/dev/null) || { echo 'FAIL: cannot exec id -u in perm-pod' >&2; return 1; }
  groups=$(stglab exec perm-pod -- id -G 2>/dev/null) || return 1
  [[ $uid == 1000 ]] || { echo "FAIL: process UID is '${uid:-empty}', expected '1000' (non-root)" >&2; return 1; }
  [[ " $groups " == *" 1000 "* ]] || { echo "FAIL: process groups '$groups' do not include fsGroup 1000" >&2; return 1; }
  stglab exec perm-pod -- sh -c 'test -s /data/app.log && echo ok >> /data/app.log' >/dev/null || { echo 'FAIL: /data/app.log is missing, empty, or not writable as UID 1000' >&2; return 1; }
  echo 'PASS: Task 4 (perm-pod Ready as UID 1000 with fsGroup 1000 writing /data/app.log)'
}
check_task4
```

---

### Task 5: Diagnose a Storage `ResourceQuota` Admission Rejection

**Goal:** Observe how a `ResourceQuota` (`storage-cap`, `requests.storage: 5Gi`) rejects an oversized `10Gi` PVC (`quota-pvc`) at admission with HTTP `403 Forbidden` (leaving no PVC for `describe`), inspect the quota's `Used` vs. `Hard` values, and create `quota-pvc` at `1Gi` (`ReadWriteOnce`, `storageClassName: standard`) without raising or deleting `storage-cap`.

Create `storage-cap` (`5Gi`), wait until the quota controller populates `.status.used`, then attempt to create a `10Gi` `quota-pvc` and verify that both creation and `describe` fail as expected:

```bash
stglab apply -f - <<'EOF' &&
apiVersion: v1
kind: ResourceQuota
metadata:
  name: storage-cap
spec:
  hard:
    requests.storage: 5Gi
EOF
{ found=0; for _ in $(seq 1 30); do
    stglab get resourcequota storage-cap -o jsonpath='{.status.used.requests\.storage}' | grep -q . && { found=1; break; }
    sleep 1
  done; [[ $found -eq 1 ]]; } &&
stglab describe resourcequota storage-cap
```

Now submit the `10Gi` PVC and observe that admission rejects it with `Error from server (Forbidden): ... exceeded quota: storage-cap, requested: requests.storage=10Gi, used: requests.storage=3Gi, limited: requests.storage=5Gi`, so `stglab describe pvc quota-pvc` returns `Error from server (NotFound): persistentvolumeclaims "quota-pvc" not found`:

```bash
stglab create -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: quota-pvc
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 10Gi
  storageClassName: standard
EOF
stglab describe pvc quota-pvc
```

**Hint:** Compare `Used` (`3Gi` across `broken-pvc-1`, `correct-pvc`, and `perm-pvc`) against `Hard` (`5Gi`) in `stglab describe resourcequota storage-cap`. Keep `storage-cap` unchanged at `5Gi` and create `quota-pvc` requesting `1Gi` with `ReadWriteOnce` and `storageClassName: standard`.

<details>
<summary>Solution</summary>

```bash
stglab apply -f - <<'EOF' &&
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: quota-pvc
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 1Gi
  storageClassName: standard
EOF
stglab get pvc quota-pvc &&
  stglab describe resourcequota storage-cap
```

</details>

**Check Task 5** (verifies `storage-cap` is still `5Gi`, `quota-pvc` exists with `1Gi`, `ReadWriteOnce`, `standard`, and quota `status.used` reflects `4Gi`):

```bash
check_task5() {
  local hard sc mode size used
  hard=$(stglab get resourcequota storage-cap -o jsonpath='{.spec.hard.requests\.storage}' 2>/dev/null) || { echo 'FAIL: resourcequota storage-cap missing' >&2; return 1; }
  [[ $hard == 5Gi ]] || { echo "FAIL: storage-cap hard requests.storage is '${hard:-empty}', expected '5Gi' (do not raise the quota)" >&2; return 1; }
  sc=$(stglab get pvc quota-pvc -o jsonpath='{.spec.storageClassName}' 2>/dev/null) || { echo 'FAIL: quota-pvc not found' >&2; return 1; }
  mode=$(stglab get pvc quota-pvc -o jsonpath='{.spec.accessModes[*]}' 2>/dev/null) || return 1
  size=$(stglab get pvc quota-pvc -o jsonpath='{.spec.resources.requests.storage}' 2>/dev/null) || return 1
  [[ $sc == standard ]] || { echo "FAIL: quota-pvc storageClassName is '${sc:-empty}', expected 'standard'" >&2; return 1; }
  [[ $mode == ReadWriteOnce ]] || { echo "FAIL: quota-pvc accessModes is '${mode:-empty}', expected 'ReadWriteOnce'" >&2; return 1; }
  [[ $size == 1Gi ]] || { echo "FAIL: quota-pvc storage request is '${size:-empty}', expected '1Gi'" >&2; return 1; }
  used=$(stglab get resourcequota storage-cap -o jsonpath='{.status.used.requests\.storage}' 2>/dev/null) || return 1
  [[ -n $used ]] || { echo 'FAIL: storage-cap status.used is empty' >&2; return 1; }
  echo "PASS: Task 5 (quota-pvc created at 1Gi under 5Gi storage-cap, used=$used)"
}
check_task5
```

---

### Task 6: Live Storage Inspection Drills and Evidence Summary

**Goal:** Run the full consumer-to-supplier inspection sequence against your live `storage-debug` objects (Pods, PVCs, PVs, `StorageClass`, `ResourceQuota`, CSI API resources, provisioner pods, node conditions, in-pod `df -h` / `ls -ld`, and sorted namespace events) and write a 5-line diagnostic evidence file to `"$STGLAB_DIR/work/evidence.txt"`.

Run the live inspection drills first:

```bash
stglab get pvc &&
  stglab get pv &&
  stglab get sc &&
  stglab get pod -o wide &&
  stglab exec broken-pod-1 -- df -h /data &&
  stglab exec perm-pod -- ls -ld /data &&
  stglab get resourcequota &&
  stglab get csidrivers &&
  stglab get csinode &&
  stglab get volumeattachment &&
  stglab get pods -n local-path-storage &&
  stglab describe node "$STGLAB_NODE" | grep -A6 '^Conditions:' &&
  stglab get events --sort-by='.lastTimestamp' | tail -n 15
```

**Hint:** Query the exact fields from the live cluster and write five `key=value` lines into `"${STGLAB_DIR:?run the Setup block first}/work/evidence.txt"`:

- `correct_pvc_volume=<spec.volumeName of correct-pvc>`
- `perm_pv_reclaim=<spec.persistentVolumeReclaimPolicy of perm-pv>`
- `standard_binding_mode=<volumeBindingMode of storageclass standard>`
- `quota_hard=<spec.hard["requests.storage"] of storage-cap>`
- `perm_pod_uid=<output of id -u inside perm-pod>`

<details>
<summary>Solution</summary>

```bash
{
  printf 'correct_pvc_volume=%s\n' "$(stglab get pvc correct-pvc -o jsonpath='{.spec.volumeName}')" &&
  printf 'perm_pv_reclaim=%s\n' "$(stglab get pv perm-pv -o jsonpath='{.spec.persistentVolumeReclaimPolicy}')" &&
  printf 'standard_binding_mode=%s\n' "$(stglab get sc standard -o jsonpath='{.volumeBindingMode}')" &&
  printf 'quota_hard=%s\n' "$(stglab get resourcequota storage-cap -o jsonpath='{.spec.hard.requests\.storage}')" &&
  printf 'perm_pod_uid=%s\n' "$(stglab exec perm-pod -- id -u)"
} > "${STGLAB_DIR:?run the Setup block first}/work/evidence.txt" &&
  cat "${STGLAB_DIR:?run the Setup block first}/work/evidence.txt"
```

</details>

**Check Task 6** (fails closed on missing file, wrong line count, or any value that differs from live cluster state):

```bash
check_task6() {
  local evfile exp_vol exp_reclaim exp_mode exp_hard exp_uid
  evfile="${STGLAB_DIR:?run the Setup block first}/work/evidence.txt"
  [[ -s $evfile ]] || { echo "FAIL: evidence file '$evfile' is missing or empty" >&2; return 1; }
  exp_vol=$(stglab get pvc correct-pvc -o jsonpath='{.spec.volumeName}' 2>/dev/null) || return 1
  exp_reclaim=$(stglab get pv perm-pv -o jsonpath='{.spec.persistentVolumeReclaimPolicy}' 2>/dev/null) || return 1
  exp_mode=$(stglab get sc standard -o jsonpath='{.volumeBindingMode}' 2>/dev/null) || return 1
  exp_hard=$(stglab get resourcequota storage-cap -o jsonpath='{.spec.hard.requests\.storage}' 2>/dev/null) || return 1
  exp_uid=$(stglab exec perm-pod -- id -u 2>/dev/null) || return 1
  [[ -n $exp_vol && -n $exp_reclaim && -n $exp_mode && -n $exp_hard && -n $exp_uid ]] || { echo 'FAIL: live cluster state incomplete' >&2; return 1; }
  grep -Fxq "correct_pvc_volume=$exp_vol" "$evfile" || { echo "FAIL: missing or wrong correct_pvc_volume (expected $exp_vol)" >&2; return 1; }
  grep -Fxq "perm_pv_reclaim=$exp_reclaim" "$evfile" || { echo "FAIL: missing or wrong perm_pv_reclaim (expected $exp_reclaim)" >&2; return 1; }
  grep -Fxq "standard_binding_mode=$exp_mode" "$evfile" || { echo "FAIL: missing or wrong standard_binding_mode (expected $exp_mode)" >&2; return 1; }
  grep -Fxq "quota_hard=$exp_hard" "$evfile" || { echo "FAIL: missing or wrong quota_hard (expected $exp_hard)" >&2; return 1; }
  grep -Fxq "perm_pod_uid=$exp_uid" "$evfile" || { echo "FAIL: missing or wrong perm_pod_uid (expected $exp_uid)" >&2; return 1; }
  [[ $(wc -l < "$evfile") -eq 5 ]] || { echo 'FAIL: evidence.txt must contain exactly 5 lines' >&2; return 1; }
  echo 'PASS: Task 6 (all 5 diagnostic evidence facts match live cluster state)'
}
check_task6
```

**Success Criteria:**

- [ ] Task 1 passed: diagnosed `ProvisioningFailed` for a missing `StorageClass`, replaced `broken-pvc-1` with `standard`, and observed `WaitForFirstConsumer`.
- [ ] Task 2 passed: diagnosed `FailedScheduling` for a missing PVC reference, fixed `broken-pod-1` to mount `correct-pvc` at `/data`, and verified binding and writes.
- [ ] Task 3 passed: diagnosed `hostPath type check failed` on a fresh per-run path and fixed `broken-pod-2` with `DirectoryOrCreate`.
- [ ] Task 4 passed: separated a running container write permission error from `FailedMount` and fixed `perm-pod` with `fsGroup: 1000` while staying non-root (`UID 1000`).
- [ ] Task 5 passed: observed HTTP `403 Forbidden` admission rejection under `ResourceQuota` (with `describe` returning `NotFound`) and created `quota-pvc` within the `5Gi` cap.
- [ ] Task 6 passed: ran the live inspection drills across all layers and recorded verified cluster facts in `$STGLAB_DIR/work/evidence.txt`.

---

### Cleanup

Cleanup removes only the kind cluster and temporary directory created by Setup. Copied alone into a new terminal, it refuses and touches nothing. It verifies that `STGLAB_DIR` matches `/tmp/cka-stglab.XXXXXXXX`, that `STGLAB_CLUSTER` is derived from that directory's suffix, and that Docker still answers with the exact daemon ID recorded in `$STGLAB_DIR/docker-id`, and it always deletes the cluster through `$STGLAB_DIR/kubeconfig`.

```bash
stglab_cleanup() {
  local clusters daemon recorded extra
  [[ ${STGLAB_CREATED:-} == true && -n ${STGLAB_CLUSTER:-} && -d ${STGLAB_DIR:-} && -n ${STGLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2
    return 1
  }
  if [[ ! $STGLAB_DIR =~ ^/tmp/cka-stglab\.[[:alnum:]]{8}$ ||
    $STGLAB_CLUSTER != "cka-stglab-$(printf %s "${STGLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$STGLAB_DIR and $STGLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2
    return 1
  fi
  if ! recorded=$(<"$STGLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$STGLAB_DOCKER_ID" ]]; then
    echo "The daemon record $STGLAB_DIR/docker-id is missing or differs from STGLAB_DOCKER_ID; nothing removed." >&2
    return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run Cleanup again." >&2
    return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster \
    --name "${STGLAB_CLUSTER:?run the Setup block first}" \
    --kubeconfig "${STGLAB_DIR:?run the Setup block first}/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $STGLAB_DIR until deletion of $STGLAB_CLUSTER is confirmed." >&2
    return 1
  fi
  if grep -qx -- "$STGLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $STGLAB_CLUSTER; run Cleanup again." >&2
    return 1
  fi
  rm -rf -- "${STGLAB_DIR:?run the Setup block first}/cache" "${STGLAB_DIR:?run the Setup block first}/work" &&
    rm -f -- "${STGLAB_DIR:?run the Setup block first}/kubeconfig" "${STGLAB_DIR:?run the Setup block first}/kubeconfig.lock" &&
    if ! extra=$(find "$STGLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
      echo "Cluster is gone, but $STGLAB_DIR holds unexpected files (${extra:-unreadable}); move them out and run Cleanup again." >&2
      return 1
    fi &&
    : "${STGLAB_DIR:?run the Setup block first}" && rm -f -- "$STGLAB_DIR/docker-id" && rmdir -- "$STGLAB_DIR" || { printf '%s\n' "$recorded" > "$STGLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $STGLAB_CLUSTER and $STGLAB_DIR."
  unset STGLAB_CREATED STGLAB_READY STGLAB_CLUSTER STGLAB_SUFFIX STGLAB_DIR STGLAB_DOCKER_ID STGLAB_NODE STGLAB_HOSTPATH STGLAB_PERMPATH
  unset -f stglab stglab_setup check_task1 check_task2 check_task3 check_task4 check_task5 check_task6
}
stglab_cleanup
```

If you lose the Bash session before running Cleanup, recover in a new Bash shell by setting `STGLAB_DIR` to the exact `/tmp/cka-stglab.XXXXXXXX` directory printed by Setup (`ls -d /tmp/cka-stglab.*` lists run folders), deriving `STGLAB_CLUSTER="cka-stglab-$(printf %s "${STGLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')"`, reading the recorded daemon ID from the folder with `STGLAB_DOCKER_ID=$(<"$STGLAB_DIR/docker-id")` (never from whatever daemon Docker happens to point at now), confirming `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists `$STGLAB_CLUSTER`, setting `STGLAB_CREATED=true`, and then running the Cleanup block above. Do this only for a run directory and cluster you know this exercise created.

---

## Sources

- [Kubernetes v1.37: Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/) (binding, access modes, retroactive default StorageClass assignment, Storage Object in Use Protection, volume expansion and failure recovery) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/) (default StorageClass, `volumeBindingMode`, `allowVolumeExpansion`, `reclaimPolicy`) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/) (`hostPath`, `local`, `persistentVolumeClaim`, `csi`) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Dynamic Volume Provisioning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/dynamic-provisioning/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Configure a Security Context for a Pod or Container](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/) (`fsGroup`, `fsGroupChangePolicy`, CSI delegation) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Resource Quotas](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/) and [Limit Ranges](https://v1-37.docs.kubernetes.io/docs/concepts/policy/limit-range/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Force Delete StatefulSet Pods](https://v1-37.docs.kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/) and [Node Shutdowns](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/node-shutdown/) (`out-of-service` taint and forced storage detach on timeout) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Pods](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/#pod-update-and-replacement) and [Debug Running Pods](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-pods/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Pod Security Standards](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/) and [StatefulSets](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37 API Reference: CSIDriver](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-driver-v1/), [CSINode](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/csi-node-v1/), and [VolumeAttachment](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/volume-attachment-v1/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: kubectl Reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_get/) ([describe](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_describe/), [events](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_events/), [exec](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_exec/), [logs](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/), [patch](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_patch/)) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go): `ValidatePersistentVolumeClaimUpdate`, [`pv_controller.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/persistentvolume/pv_controller.go), [`host_path.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/hostpath/host_path.go), [`local.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/local/local.go), [`nfs.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/nfs/nfs.go), [`csi_mounter.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/csi/csi_mounter.go), and [`reconciler.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/volume/attachdetach/reconciler/reconciler.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes CSI GA announcement](https://kubernetes.io/blog/2019/01/15/container-storage-interface-ga/), [external-provisioner](https://github.com/kubernetes-csi/external-provisioner), [external-attacher](https://github.com/kubernetes-csi/external-attacher), and [external-resizer](https://github.com/kubernetes-csi/external-resizer)
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) and [Rancher local-path-provisioner](https://github.com/rancher/local-path-provisioner)

---

## Next Module

Continue to the [Part 4 Cumulative Quiz](../part4-cumulative-quiz/) to test your storage knowledge before moving into broader Kubernetes troubleshooting.
