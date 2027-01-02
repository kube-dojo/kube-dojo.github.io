---
title: "Module 4.1: Volumes"
slug: k8s/cka/part4-storage/module-4.1-volumes
sidebar:
  order: 2
revision_pending: false
---

> **Complexity**: `[MEDIUM]` - Foundation for all storage concepts
>
> **Time to Complete**: 35-45 minutes
>
> **Prerequisites**: [Module 2.1 (Pods)](/k8s/cka/part2-workloads-scheduling/module-2.1-pods/), [Module 2.7 (ConfigMaps & Secrets)](/k8s/cka/part2-workloads-scheduling/module-2.7-configmaps-secrets/)

## What You'll Be Able to Do

After completing this module, you will be able to:

- **Design** Pod-scoped ephemeral volume layouts with `emptyDir`, projected volumes, and read-only mounts that support multi-container application patterns.
- **Implement** secure `hostPath`, ConfigMap, Secret, and `subPath` mounts with explicit paths, permissions, and lifecycle expectations.
- **Evaluate** volume lifecycle boundaries so you can predict what data survives a container restart, Pod deletion, node drain, or reschedule.
- **Diagnose** `FailedMount`, `ContainerCreating`, and stale-configuration symptoms by reading Pod events, mount definitions, and kubelet behavior.
- **Compare** ephemeral volume choices with PersistentVolumeClaim-based persistence before choosing storage for stateful workloads.

## Why This Module Matters

On-disk files inside a container's own filesystem are ephemeral ([Volumes: Why volumes are important](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#why-volumes-are-important)). When a container crashes or stops, the container runtime does not save its writable layer, and the **kubelet** (the node agent that runs containers on each node) restarts the container from a clean image state, discarding every file the crashed process wrote there ([Volumes: Why volumes are important](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#why-volumes-are-important)). A Deployment controller replaces missing Pods, not crashed containers inside an existing Pod; container restarts inside a Pod are handled by the kubelet according to `restartPolicy` ([Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-level-container-restart-policy)). In addition, sharing files directly across two containers in the same Pod requires a shared mount rather than each container's private filesystem ([Volumes: Why volumes are important](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#why-volumes-are-important)).

Kubernetes **volumes** solve both problems by giving containers a declared directory or file whose lifecycle is separate from any single container ([Volumes: How volumes work](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#how-volumes-work)). Each volume type draws its durability boundary in a different place: some volumes live as long as the Pod, some expose files that already exist on the node, some project Kubernetes API objects into a read-only directory, and PersistentVolumeClaims connect Pods to storage that outlives the Pod ([Volumes: Types of volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#types-of-volumes)).

Lesson advice. This distinction shows up directly on the CKA exam (Kubernetes {{exam-version cka}}) during both manifest authoring and Pod troubleshooting. A Pod stuck in `Pending` (`FailedScheduling`) often has an unbound PersistentVolumeClaim, while a scheduled Pod stuck in `ContainerCreating` (`FailedMount`) often has a missing required Secret, a wrong `ConfigMap` key, or a missing `hostPath` directory; a running Pod serving stale settings may be using a `subPath` mount or an application that never reloaded a changed file.

Think of a container's writable layer as a desk drawer that gets emptied whenever that container restarts. A Pod-scoped volume is a filing cabinet that containers in that Pod can mount and share: it stays intact across container restarts and disappears when the Pod leaves the node. A `hostPath` mount is a key to a room on the host building itself—useful for node-level system agents, but risky for ordinary application Pods. A PersistentVolumeClaim is a leased storage unit outside the Pod altogether, covered in depth in the next module.

## Container Filesystems and Pod-Scoped Storage

When a process writes to a normal path inside a container, it writes into the container's ephemeral writable layer on top of its read-only image layers ([Volumes: Why volumes are important](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#why-volumes-are-important)). That writable layer disappears whenever the container restarts or is replaced ([Volumes: Why volumes are important](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#why-volumes-are-important)). Lesson advice. Treat the container image as the immutable package, the writable layer as disposable scratch space for one process run, and a volume as the place where you deliberately choose the lifecycle of your data.

```mermaid
flowchart LR
    subgraph ContainerA[Container instance 1]
        A["/app"] --> B[config.yml]
        A --> C[data/]
        C --> D[cache]
    end
    subgraph ContainerB[Container instance 2 after restart]
        E["/app"] --> F[config.yml<br/>from image]
        E --> G[data/]
        G --> H[empty!]
    end
    ContainerA -- Container restart = writable layer lost --> ContainerB
```

To use a volume, you declare the volume under `spec.volumes` in the Pod specification and declare where each container mounts it under `spec.containers[*].volumeMounts` ([Volumes: How volumes work](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#how-volumes-work)). A Pod can use multiple volume types at the same time, and for any volume type attached to a Pod, data in that volume is preserved across container restarts inside that same Pod ([Volumes: How volumes work](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#how-volumes-work)). One volume definition cannot be nested inside another volume definition or contain hard links to files in a different volume ([Volumes: How volumes work](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#how-volumes-work)); however, a container can mount separate volumes at nested `mountPath` destinations (for example, `/etc/app` and `/etc/app/secrets`), whereas `subPath` selects a single file or subdirectory from within one volume ([Volumes: Using subPath](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#using-subpath)).

```mermaid
flowchart TD
    subgraph Pod
        subgraph ContainerA[Container A]
            A["/app"] --> B[config.yml]
            A --> C[data/]
        end
        subgraph ContainerB[Container B]
            E["/app"] --> F[config.yml]
            E --> G[data/]
        end
        V[(Shared Pod volume)]
        C --> V
        G --> V
        V --> files[shared files]
    end
```

That Pod boundary is easy to misread. A shared volume looks like an ordinary directory inside both containers, yet an ephemeral volume is owned by the Pod instance rather than by either container or by a Deployment ([Volumes: How volumes work](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#how-volumes-work)).

**Pause and predict:** If a writer container stores 200Mi of cache in a shared `emptyDir` and then only the writer container crashes and restarts, what should the reader container see, and why?

<details>
<summary>Reveal the prediction</summary>

The reader still sees the stored files. A container crash does not remove the Pod from the node, so the `emptyDir` stays intact across container restarts ([Volume Types: emptyDir](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)). The data is permanently deleted when the Pod itself is removed from the node for any reason (deletion, eviction, or replacement on another node) ([Volume Types: emptyDir](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)).

</details>

Kubernetes groups volume types by how they are created and how long their data lives ([Volumes: Types of volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#types-of-volumes)). In the table below, "Pod lifetime" means Kubernetes creates the mounted volume when the Pod starts on a node and removes that mounted volume when the Pod is removed, even when the underlying API object (such as a ConfigMap or Secret) remains in the cluster ([Volumes: Volumes that share the Pod's lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#pod-lifetime-volume-types)).

| Volume Type | Mounted Volume Lifetime | Primary Use Case | Data Persistence |
|-------------|-------------------------|------------------|------------------|
| `emptyDir` | Pod lifetime | Scratch space, inter-container file sharing | Deleted when Pod leaves the node ([`emptyDir`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)) |
| `configMap` | Pod lifetime (read-only mount) | Non-sensitive configuration files | Source ConfigMap lives in API; mount removed with Pod ([`configMap`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#configmap)) |
| `secret` | Pod lifetime (read-only mount; tmpfs on Linux) | Sensitive credentials | Source Secret lives in API; mount removed with Pod ([`secret`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#secret)) |
| `projected` | Pod lifetime (read-only mount) | Combine ConfigMap, Secret, Downward API, token, trust bundle, or certificate sources | Depends on each API source; mount removed with Pod ([`projected`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/)) |
| `image` | Pod lifetime (read-only mount) | Mount OCI image or artifact files directly | Read-only image content resolved at Pod startup ([`image`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#image)) |
| `hostPath` | Node filesystem lifetime | Node-level logs or static Pod host config | Persists on that node after Pod removal ([`hostPath`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath)) |
| `persistentVolumeClaim` | PersistentVolume lifetime | Durable workload state | Survives Pod deletion while the PVC remains; PV reclaim policy runs when the PVC is deleted and releases the PV ([reclaiming](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#reclaiming)), and StatefulSet retention policies separately govern template PVCs ([PVC retention](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/#persistentvolumeclaim-retention)) |

Lesson advice. Two paths that look identical inside a container can have completely different ownership outside it. When debugging a missing or stale file at `/etc/app/config.yaml`, trace backward in order: from the application path to `volumeMounts`, from `volumeMounts` to `spec.volumes`, and from `spec.volumes` to the backing Kubernetes object, OCI artifact, node path, or PersistentVolumeClaim.

The `image` volume type mounts an OCI (Open Container Initiative) image or artifact directly into a container directory as a read-only volume ([Volume Types: image](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#image)). It became stable (generally available) and enabled by default in Kubernetes 1.36, so it is a standard built-in feature on Kubernetes {{exam-version cka}}, including `subPath` and `subPathExpr` support added in Kubernetes 1.33 ([Volume Types: image](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#image)). <!-- exam-version-literal: historical 1.33 1.36 --> The kubelet resolves the image reference at Pod startup according to `pullPolicy` (`Always`, `IfNotPresent`, or `Never`), and the volume is mounted read-only; it is meant for immutable read-only assets such as ML weights or static bundles rather than writable application storage ([Volume Types: image](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#image)).

```yaml
# Syntax example (not applied directly; replace the registry placeholder):
volumes:
- name: model-data
  image:
    reference: REGISTRY_HOST/ml-models/example:v2
    pullPolicy: IfNotPresent
```

Kubernetes has also removed its legacy in-tree cloud volume drivers (such as `awsElasticBlockStore`, `azureDisk`, `azureFile`, `gcePersistentDisk`, `cinder`, `cephfs`, and `glusterfs`) from Kubernetes {{exam-version cka}}, migrating several of them to out-of-tree **Container Storage Interface (CSI)** drivers while non-migrated types like `cephfs` and `glusterfs` no longer work ([Volume Types: Removed volume types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#removed-volume-types)). Modern storage integration relies on CSI drivers installed outside core Kubernetes ([Volumes: Out-of-tree volume plugins](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#types-of-volumes)).

## EmptyDir and Other Ephemeral Volume Choices

An `emptyDir` volume is created when a Pod is assigned to a node, starts empty, and lets containers in the same Pod read and write the same files, even if each container mounts the volume at a different path ([Volume Types: emptyDir](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)). When the Pod is removed from that node for any reason, the data in the `emptyDir` is permanently deleted; a container crash does not remove the Pod from the node, so data survives container restarts ([Volume Types: emptyDir](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)).

```yaml
# Reference manifest (sidecar file-sharing pattern):
apiVersion: v1
kind: Pod
metadata:
  name: shared-data
spec:
  containers:
  - name: writer
    image: busybox:1.36
    command: ['sh', '-c', 'echo "Hello from writer" > /data/message; sleep 3600']
    volumeMounts:
    - name: shared-storage
      mountPath: /data
  - name: reader
    image: busybox:1.36
    command: ['sh', '-c', 'while [ ! -f /data/message ]; do sleep 1; done; cat /data/message; sleep 3600']
    volumeMounts:
    - name: shared-storage
      mountPath: /data
      readOnly: true
  volumes:
  - name: shared-storage
    emptyDir: {}
```

This manifest shows a **sidecar** pattern: a second container inside the same Pod assists the main container by reading files written to the shared `emptyDir`. Because each Pod receives its own `emptyDir`, replicas of a Deployment do not share an `emptyDir` with one another, and a replacement Pod starts with a brand-new empty directory ([Volume Types: emptyDir](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)).

By default, an `emptyDir` uses whatever storage medium backs the node's kubelet root directory (such as local disk or SSD) ([Volume Types: emptyDir](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)). Setting `emptyDir.medium: Memory` mounts a **tmpfs** (RAM-backed filesystem) instead ([Volume Types: emptyDir](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)). Files written into a memory-backed `emptyDir` count against the memory limit of the container that wrote them, and neither Kubernetes nor the OS can automatically evict those files when the container hits memory pressure ([Manage Resources: Memory-backed emptyDir](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#memory-backed-emptydir)). If a container has a `512Mi` memory limit, uses `350Mi` of heap, and writes `200Mi` into a memory-backed `emptyDir`, the combined usage exceeds the container memory limit and can trigger an out-of-memory kill (`OOMKilled`).

```yaml
# Reference manifest (RAM-backed emptyDir):
apiVersion: v1
kind: Pod
metadata:
  name: memory-backed
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ['sh', '-c', 'sleep 3600']
    resources:
      limits:
        memory: 256Mi
    volumeMounts:
    - name: tmpfs-volume
      mountPath: /cache
  volumes:
  - name: tmpfs-volume
    emptyDir:
      medium: Memory        # Uses RAM (tmpfs) instead of node disk
      sizeLimit: 100Mi      # Limits tmpfs mount size
```

Understanding how `sizeLimit` is enforced differs sharply between memory-backed and disk-backed `emptyDir` volumes:

- **Memory-backed (`medium: Memory`)**: `sizeLimit` acts as an upper bound—kubelet sizes the tmpfs mount to the smallest applicable positive value among `emptyDir.sizeLimit`, the Pod's memory limit (when set), and node allocatable memory, so writes can hit a lower Pod or node cap before reaching `sizeLimit` and a writing container's own memory limit can trigger `OOMKilled` earlier still; if `sizeLimit` is omitted, the tmpfs can grow up to the Pod's memory limit (when set) or otherwise up to node allocatable memory ([Volume Types: emptyDir](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir), [Manage Resources: Memory-backed emptyDir](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#memory-backed-emptydir)).
- **Disk-backed (default medium)**: storage comes from the node's local ephemeral storage pool alongside container logs and image layers ([Manage Resources: Local ephemeral storage](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#resource-monitoring-for-local-ephemeral-storage)). Setting `sizeLimit` does **not** create a hard filesystem write ceiling at the instant of a write: when managing local ephemeral storage by periodic scanning (the default), kubelet runs scheduled checks of each `emptyDir` volume and evicts the Pod when local ephemeral storage usage exceeds its limit (which also deletes the `emptyDir` with the evicted Pod) ([Local Ephemeral Storage](https://v1-37.docs.kubernetes.io/docs/concepts/storage/ephemeral-storage/#resource-emphemeralstorage-consumption)). Furthermore, if other files fill the node's ephemeral storage first, the `emptyDir` can run out of space before reaching its own `sizeLimit` ([Volume Types: emptyDir](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)).

```yaml
# Syntax snippet (disk-backed emptyDir with eviction sizeLimit):
volumes:
- name: cache
  emptyDir:
    sizeLimit: 500Mi    # Eviction threshold checked periodically by kubelet
```

Kubernetes {{exam-version cka}} also introduces an alpha `emptyDir.mode` field (disabled by default behind the `EmptyDirVolumeMode` feature gate) for setting Unix permission bits on disk-backed `emptyDir` directories (which default to `0777` when unset) ([Volume Types: emptyDir](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)). On memory-backed (`medium: Memory`) `emptyDir` volumes in 1.37, kubelet applies the mode to the underlying directory before mounting `tmpfs` without passing a `mode=` mount option, so always verify effective permissions on the actual mounted directory before relying on `emptyDir.mode`. <!-- exam-version-literal: historical 1.37 -->

Beyond `emptyDir`, Kubernetes provides two ephemeral volume options backed by storage drivers ([Ephemeral Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/ephemeral-volumes/#types-of-ephemeral-volumes)):

- **Generic ephemeral volumes** (`spec.volumes[*].ephemeral`, stable since Kubernetes 1.23) create a per-Pod PersistentVolumeClaim from an inline `volumeClaimTemplate` using any **StorageClass** (a cluster profile for dynamic storage provisioning) that supports dynamic provisioning, and garbage-collect that PVC when the Pod is deleted ([Ephemeral Volumes: Generic ephemeral volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/ephemeral-volumes/#generic-ephemeral-volumes)). <!-- exam-version-literal: historical 1.23 --> Unlike disk-backed `emptyDir`, a generic ephemeral volume can enforce a fixed backend volume size when backed by a storage driver that enforces capacity and can use storage-class features such as snapshots or dedicated disks ([Ephemeral Volumes: Generic ephemeral volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/ephemeral-volumes/#generic-ephemeral-volumes)).
- **CSI ephemeral volumes** (`spec.volumes[*].csi`, stable since Kubernetes 1.25) are provided inline by specialized CSI drivers that explicitly support ephemeral mode; they are created locally after scheduling, do not support storage-capacity-aware scheduling, and are not counted in Pod ephemeral-storage resource limits ([Ephemeral Volumes: CSI ephemeral volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/ephemeral-volumes/#csi-ephemeral-volumes)). <!-- exam-version-literal: historical 1.25 -->

Lesson advice. Before picking an ephemeral volume, state the rebuild rule in one sentence: "If this Pod is deleted or moved, can the workload safely lose and rebuild this data?" If the answer is no, or if rebuilding costs hours of downtime, move to a PersistentVolumeClaim instead of `emptyDir`.

## HostPath for Node Filesystems

A `hostPath` volume mounts a file or directory directly from the host node's filesystem into a Pod ([Volume Types: hostPath](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath)). Because the data resides on the node itself, it persists after the Pod is removed, and it is **not** counted as Pod ephemeral storage usage—excessive writes to a `hostPath` can still trigger node disk pressure ([Volume Types: hostPath](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath)).

```mermaid
flowchart LR
    subgraph Node[Node Filesystem]
        A[/var/log/pods/] --> B[namespace_pod_uid/]
        C[/var/log/containers/] -. symlinks .-> A
    end
    subgraph Pod[Pod]
        subgraph Container
            G[/var/log/pods & /var/log/containers]
            H[readOnly: true]
        end
    end
    A -. hostPath mount .-> G
    C -. hostPath mount .-> G
```

The Kubernetes documentation warns against using `hostPath` whenever you can avoid it—for example, prefer a `local` PersistentVolume for node-local durable storage ([Volume Types: hostPath](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath)). Two major risks explain why:

1. **Security blast radius**: access to host paths can expose node credentials (such as kubelet files) or privileged APIs (such as a container runtime socket), enabling container escape or cluster compromise ([Volume Types: hostPath](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath)). Even admission policies that restrict allowed host directories are effective only when they also enforce `readOnly: true`—and on Linux, `readOnly: true` alone does not make nested submounts read-only, so pair it with `recursiveReadOnly: Enabled` on supported nodes or verify the mounted tree has no writable submounts ([Recursive read-only mounts](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#recursive-read-only-mounts))—because a writable host mount can be subverted by an untrusted container ([Volume Types: hostPath](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath)). Both the **Baseline** and **Restricted** Pod Security Standards forbid `spec.volumes[*].hostPath` completely ([Pod Security Standards: HostPath Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/#baseline)).
2. **Node coupling and portability**: Pods created from the same template can behave differently on different nodes if the expected host files differ or do not exist, and the scheduler does not inspect arbitrary host directories before placing a Pod ([Volume Types: hostPath](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath)).

```yaml
# Reference manifest (narrow read-only hostPath):
apiVersion: v1
kind: Pod
metadata:
  name: hostpath-example
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ['sh', '-c', 'ls -la /host-logs; sleep 3600']
    volumeMounts:
    - name: host-volume
      mountPath: /host-logs
      readOnly: true
  volumes:
  - name: host-volume
    hostPath:
      path: /var/log/pods
      type: Directory
```

Always set `hostPath.type` deliberately so kubelet validates the node path before starting the container ([Volume Types: hostPath volume types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath-volume-types)):

| Type | Behavior on the Node |
|------|----------------------|
| `""` (empty, default) | Skips host type and existence checks before mounting (backward compatibility); normal path validation (such as rejecting `..` segments) still applies |
| `DirectoryOrCreate` | Creates an empty directory (`0755`, kubelet owner/group) if nothing exists at the path |
| `Directory` | A directory must already exist at the path |
| `FileOrCreate` | Creates an empty file (`0644`, kubelet owner/group) if nothing exists at the path; **does not create missing parent directories**—if the parent directory is missing, the Pod fails to start |
| `File` | A file must already exist at the path |
| `Socket` | A UNIX socket must already exist at the path |
| `CharDevice` | (Linux nodes) A character device must already exist at the path |
| `BlockDevice` | (Linux nodes) A block device must already exist at the path |

Notice the `FileOrCreate` trap documented in [Volume Types: hostPath volume types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath-volume-types): unlike `DirectoryOrCreate`, `FileOrCreate` will **not** create missing parent directories. If `/var/data/app/state.txt` is mounted with `type: FileOrCreate` and `/var/data/app` does not exist on the scheduled node, the Pod fails with `FailedMount`. Also note that files or directories created on the host by kubelet or node daemons may be readable only by `root` unless permissions or security contexts align ([Volume Types: hostPath volume types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath-volume-types)).

```yaml
# DANGEROUS ANTI-PATTERN — do not deploy this:
volumes:
- name: root-access
  hostPath:
    path: /                    # Exposes the entire node filesystem
    type: Directory
```

Legitimate `hostPath` uses include static Pods reading a read-only host config file (for example, control-plane static Pods before the API server is available) and node-level **DaemonSets** (controllers that run one Pod per matching node) such as log collectors ([Volume Types: hostPath](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath)). By default, kubelet directs the container runtime to write container logs into directories within `/var/log/pods` (configurable via `podLogsDir`) ([Logging Architecture](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/#log-location-node)). On CRI Linux nodes such as a kind cluster, `/var/log/containers` holds symlinks pointing into `/var/log/pods`, so a log collector that mounts `/var/log/containers` without also mounting `/var/log/pods` (or `/var/log`) can list the symlink names but fails to open their targets!

```yaml
# Reference manifest (DaemonSet mounting kubelet log paths read-only):
apiVersion: apps/v1
kind: DaemonSet
metadata:
  name: log-collector
spec:
  selector:
    matchLabels:
      name: log-collector
  template:
    metadata:
      labels:
        name: log-collector
    spec:
      containers:
      - name: collector
        image: REGISTRY_HOST/log-agent:TAG   # Replace with your collector image
        volumeMounts:
        - name: varlogpods
          mountPath: /var/log/pods
          readOnly: true
        - name: varlogcontainers
          mountPath: /var/log/containers
          readOnly: true
      volumes:
      - name: varlogpods
        hostPath:
          path: /var/log/pods
          type: Directory
      - name: varlogcontainers
        hostPath:
          path: /var/log/containers
          type: Directory
```

Note that Kubernetes 1.24 removed `dockershim`, leaving clusters to use CRI-compatible runtimes such as containerd, CRI-O, or `cri-dockerd` ([Migrating from dockershim](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/migrating-from-dockershim/)); kubelet directs whichever CRI runtime the node uses to write Pod logs under `/var/log/pods` by default ([Logging Architecture](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/#log-location-node)). <!-- exam-version-literal: historical 1.24 -->

Lesson advice. If a developer asks to mount a container runtime socket (such as `/var/run/docker.sock` or `/run/containerd/containerd.sock`) into a CI build Pod, reject the design: access to the runtime socket lets a container start privileged containers on the host. Use rootless builders or dedicated build services instead.

## Projected, ConfigMap, and Secret Volumes

Configuration volumes inject data managed by the Kubernetes API into a Pod as read-only files ([Volumes: Pod-lifetime volume types](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#pod-lifetime-volume-types)):

- **ConfigMap** volumes expose non-confidential key-value entries as UTF-8 files (or binary files via `binaryData`) ([Volume Types: configMap](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#configmap)).
- **Secret** volumes expose sensitive data from a Secret; on Linux nodes they are backed by **tmpfs** (RAM-backed storage) so mounted Secret files are not written to non-volatile disk ([Volume Types: secret](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#secret)), whereas on Windows nodes Kubernetes writes mounted Secret data in clear text to node-local storage, requiring file ACLs and volume-level encryption (such as BitLocker) to protect it ([Windows Security: Protection for Secret data](https://v1-37.docs.kubernetes.io/docs/concepts/security/windows-security/#protection-for-secret-data-on-nodes)).
- **Downward API** volumes expose Pod fields (such as labels and annotations) and container resource fields (such as CPU/memory requests and limits) as files ([Downward API Volumes](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/downward-api-volume-expose-pod-information/#store-pod-fields)).
- **Projected** volumes combine several of those sources—plus `serviceAccountToken`, `clusterTrustBundle`, and `podCertificate`—into a single mounted directory ([Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#introduction)).

```mermaid
flowchart LR
    subgraph Sources[Same-Namespace Sources]
        A[ConfigMap]
        B[Secret]
        C[Downward API]
        T[serviceAccountToken]
    end
    subgraph Mount[Single Mount: /etc/config/]
        D[app.conf]
        F[credentials/password]
        H[labels & cpu-limit]
        K[token]
    end
    A --> D
    B --> F
    C --> H
    T --> K
```

Namespaced sources in a projected volume (`configMap`, `secret`, `downwardAPI`, and `serviceAccountToken`) must live in the Pod's namespace ([Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#introduction)), whereas `clusterTrustBundle` references cluster-scoped `ClusterTrustBundle` objects ([ClusterTrustBundle v1](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/certificates/cluster-trust-bundle-v1/)). Notice two syntax differences inside `projected.sources` compared to standalone volumes ([Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#example-configuration-secrets-nondefault-permission-mode)):

1. A projected Secret uses `name` (matching ConfigMap), whereas a standalone `secret` volume uses `secretName`.
2. `defaultMode` is set once at the `projected` level (though individual `items[*].mode` entries can override it).

Every object referenced by a non-optional `configMap` or `secret` source (such as `APP_CONFIG_NAME` and `APP_SECRET_NAME` below) must exist in the Pod's namespace with the requested keys before the Pod can start; otherwise kubelet retries mounting and emits `FailedMount` events ([ConfigMap restrictions](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#restrictions), [Secret: Using a Secret](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-a-secret)).

```yaml
# Syntax example (create the referenced ConfigMap and Secret first):
apiVersion: v1
kind: Pod
metadata:
  name: projected-volume-demo
  labels:
    app: demo
    tier: backend
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ['sh', '-c', 'ls -la /etc/config; sleep 3600']
    resources:
      limits:
        cpu: "200m"
    volumeMounts:
    - name: all-config
      mountPath: /etc/config
      readOnly: true
  volumes:
  - name: all-config
    projected:
      defaultMode: 0400
      sources:
      - configMap:
          name: APP_CONFIG_NAME
          items:
          - key: app.properties
            path: app.conf
      - secret:
          name: APP_SECRET_NAME
          items:
          - key: password
            path: credentials/password
      - downwardAPI:
          items:
          - path: labels
            fieldRef:
              fieldPath: metadata.labels
          - path: cpu-limit
            resourceFieldRef:
              containerName: app
              resource: limits.cpu
              divisor: 1m
      - serviceAccountToken:
          path: token
          expirationSeconds: 3600
          audience: api
```

### Projected `serviceAccountToken`, `clusterTrustBundle`, and `podCertificate`

By default, Kubernetes injects a bound, time-limited service account token via a projected volume (using the `TokenRequest` API) rather than a non-expiring Secret ([Bound service account token volume](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#bound-service-account-token-volume)). A `serviceAccountToken` source is not a standalone volume type—it can be used inside `projected.sources` ([Configure a Projected Volume](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-projected-volume-storage/)). Its `expirationSeconds` defaults to `3600` (1 hour) and must be at least `600` (10 minutes); `audience` is optional and defaults to the API server identifier; and kubelet rotates the token automatically before it expires ([Projected Volumes: serviceAccountToken](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#serviceaccounttoken), [Bound service account token volume](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#bound-service-account-token-volume)).

On Kubernetes {{exam-version cka}}, two additional projected sources are **stable (GA) and enabled by default** as of Kubernetes 1.37 ([`clusterTrustBundle`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#clustertrustbundle), [`podCertificate`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#podcertificate)): <!-- exam-version-literal: historical 1.37 -->

- **`clusterTrustBundle`** injects PEM-encoded CA trust bundles from one or more `ClusterTrustBundle` objects (selected by `name` or by `signerName` + `labelSelector`) and keeps the file updated ([Projected Volumes: clusterTrustBundle](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#clustertrustbundle)).
- **`podCertificate`** provisions a per-Pod private key and X.509 certificate chain from a signer and automatically refreshes them before expiration ([Projected Volumes: podCertificate](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#podcertificate)).

| Use Case | Projected Sources Combined |
|----------|----------------------------|
| Application config bundle | `configMap` + `secret` |
| Pod identity and API access | `serviceAccountToken` + `downwardAPI` + `configMap` (CA cert) |
| Full config and metadata injection | `configMap` + `secret` + `downwardAPI` |
| Mutual TLS workload identity | `podCertificate` + `clusterTrustBundle` |

### Standalone ConfigMap and Secret Volumes, Directory Shadowing, and `defaultMode`

A standalone `configMap` volume mounts all keys from a ConfigMap into `mountPath`, or mounts only selected keys renamed via `items` ([Volume Types: configMap](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#configmap)). Mounting a ConfigMap (or any volume) at an existing container directory **hides** all files that the container image originally contained in that directory ([Configure a Pod to Use a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#populate-a-volume-with-data-stored-in-a-configmap)). For example, if an image includes `/etc/myapp/defaults.yaml` and `/etc/myapp/plugins.yaml`, mounting a ConfigMap at `/etc/myapp` hides both image defaults.

```yaml
# Reference manifest (ConfigMap mounted as a directory):
apiVersion: v1
kind: ConfigMap
metadata:
  name: nginx-config
data:
  nginx.conf: |
    server {
      listen 80;
      location / {
        root /usr/share/nginx/html;
      }
    }
---
apiVersion: v1
kind: Pod
metadata:
  name: nginx-dir-example
spec:
  containers:
  - name: nginx
    image: nginx:1.27-alpine
    volumeMounts:
    - name: config
      mountPath: /etc/nginx/conf.d
      readOnly: true
  volumes:
  - name: config
    configMap:
      name: nginx-config
      items:
      - key: nginx.conf
        path: default.conf     # Places the file at /etc/nginx/conf.d/default.conf
```

For Secrets, both `configMap` and `secret` volumes are mounted read-only by kubelet, and on Linux nodes `secret` volumes additionally live on `tmpfs` (while Windows nodes write them to node-local storage and rely on file ACLs and volume-level encryption) ([Volume Types: secret](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#secret), [Windows Security](https://v1-37.docs.kubernetes.io/docs/concepts/security/windows-security/#protection-for-secret-data-on-nodes)). You can restrict POSIX file permissions with `defaultMode` (written in octal in YAML such as `0400`, or decimal in JSON such as `256` because JSON has no octal literals) ([Distribute Credentials Securely](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/#create-a-pod-that-has-access-to-the-secret-data-through-a-volume)). Test permissions against the container's runtime user—a `0400` file owned by `root` cannot be read by a non-root process unless `spec.securityContext.fsGroup` (which sets group ownership on volume files) or a broader mode (such as `0440`) permits it. Also remember that a single Secret object is limited to `1MiB` in size ([Secrets: Restrictions](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#restriction-data-size)).

```yaml
# Reference manifest (Secret volume with restrictive defaultMode;
# create the referenced TLS Secret first):
apiVersion: v1
kind: Pod
metadata:
  name: tls-app
spec:
  containers:
  - name: app
    image: nginx:1.27-alpine
    volumeMounts:
    - name: certs
      mountPath: /etc/tls
      readOnly: true
  volumes:
  - name: certs
    secret:
      secretName: TLS_CERTS_SECRET_NAME
      defaultMode: 0400
```

### Automatic Updates, Symlinks, and `subPath`

When a mutable ConfigMap or Secret mounted as a **full directory volume** is updated, kubelet eventually updates the mounted files ([ConfigMaps: Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically), [Secrets: Using Secrets as files from a Pod](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-secrets-as-files-from-a-pod)), using an atomic `..data` symlink swap on Linux so a Linux reader does not see a half-written file (Windows updates remove and recreate the link non-atomically) ([Downward API Volumes: Store Pod fields](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/downward-api-volume-expose-pod-information/#store-pod-fields)). The total delay can be as long as the **kubelet sync period plus the cache propagation delay** ([ConfigMaps: Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)), depending on kubelet's `configMapAndSecretChangeDetectionStrategy` (`Watch` by default, `Cache` TTL, or `Get` direct API requests) ([KubeletConfiguration v1beta1](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/)). Note two boundaries:

1. **File update is not process reload**: kubelet updates the file on disk, but the application process must watch, poll, receive a reload signal (for example, reloading NGINX inside the container), or restart to apply the new bytes in memory.
2. **A running container using `subPath` does not receive updates**: Kubernetes documents that a container using a ConfigMap, Secret, Downward API, or projected volume as a `subPath` mount will **not** receive automatic updates when the source changes ([ConfigMaps: Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically), [Secrets: Using Secrets as files from a Pod](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-secrets-as-files-from-a-pod), [Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#serviceaccounttoken)). Replace the Pod or switch to a full directory mount when live updates matter.

```mermaid
flowchart LR
    A[ConfigMap or Secret updated] -- "sync period + cache propagation delay" --> B[Full directory mount updated]
    subgraph Caveats[Update boundaries]
        direction TB
        C[Atomic symlink swap on Linux dir mounts]
        D[Running subPath mounts do not auto-update]
        E[Application must still reload the file]
        F[Immutable ConfigMaps/Secrets cannot be updated]
    end
    B -.-> Caveats
```

Why use `subPath` at all? Because `subPath` mounts a single file or subdirectory from a volume into an existing directory **without hiding the rest of that directory** ([Volumes: Using subPath](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#using-subpath)). Pay close attention to path matching: `subPath` must match the relative path *inside the volume* (which is `items[*].path` when `items` is used, or the ConfigMap key when `items` is omitted), and `mountPath` must be a valid destination for that file's content. For NGINX, a `server { ... }` block belongs in `/etc/nginx/conf.d/default.conf`, **not** `/etc/nginx/nginx.conf` (which expects top-level `events` and `http` blocks).

```yaml
# Consistent subPath snippet matching the nginx-config volume above
# (where items mapped key nginx.conf -> path default.conf):
volumeMounts:
- name: config
  mountPath: /etc/nginx/conf.d/default.conf   # Replaces only default.conf inside conf.d
  subPath: default.conf                       # Must match items[*].path inside the volume
  readOnly: true
```

**Pause and predict:** Suppose `/etc/nginx/conf.d/default.conf` is served by a full ConfigMap directory mount in Pod A and by a `subPath` mount in Pod B. After you update the ConfigMap and wait for the kubelet sync period plus cache propagation delay, what does inspecting `/etc/nginx/conf.d/default.conf` show in Pod A vs Pod B?

<details>
<summary>Reveal the prediction</summary>

Pod A (full directory mount) shows the new content because full ConfigMap mounts update automatically ([ConfigMaps: Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)) via an atomic `..data` symlink swap on Linux ([Downward API Volumes: Store Pod fields](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/downward-api-volume-expose-pod-information/#store-pod-fields)). Even then, NGINX inside Pod A keeps serving the old config until reloaded. Pod B (`subPath` mount) keeps showing the old content because a running container using a ConfigMap as a `subPath` mount does not receive automatic updates ([ConfigMaps: Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)).

</details>

## From Ephemeral Volumes to Persistent Storage

Ephemeral volumes are not a worse kind of storage; they are scoped to a Pod's lifetime. Caches, scratch sort files, sidecar handoffs, and injected tokens belong in ephemeral volumes because durability would add attachment limits, cost, and cleanup overhead without helping recovery. Durable storage is needed when data has value after a Pod is deleted or rescheduled—such as database files, message logs, or uploaded assets.

**PersistentVolumes (PVs)** represent cluster storage resources, and **PersistentVolumeClaims (PVCs)** are namespaced requests for storage that a Pod mounts through a `persistentVolumeClaim` volume ([Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#introduction)). Four access modes describe how a volume can be mounted ([Persistent Volumes: Access Modes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes)):

- `ReadWriteOnce` (`RWO`): read-write by a single node (multiple Pods on that same node can still access it).
- `ReadOnlyMany` (`ROX`): read-only by many nodes.
- `ReadWriteMany` (`RWX`): read-write by many nodes.
- `ReadWriteOncePod` (`RWOP`, stable since Kubernetes 1.29, CSI volumes): read-write by a single Pod across the entire cluster ([Persistent Volumes: Access Modes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes)). <!-- exam-version-literal: historical 1.29 -->

**StorageClasses** control dynamic provisioning ([Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#storageclass-objects)). Setting `volumeBindingMode: WaitForFirstConsumer` delays volume binding and dynamic provisioning until a Pod using the PVC enters scheduling: the scheduler tentatively chooses a topology-compatible node and waits for the PVC to bind before finalizing Pod binding to that node, preventing a volume from being provisioned in a topology zone where the Pod cannot run ([Storage Classes: Volume Binding Mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)). Setting `storageClassName: ""` on a PVC disables dynamic provisioning so the claim matches only pre-existing static PVs with no class ([Persistent Volumes: Dynamic](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#dynamic)).

Modern CSI-backed clusters also support volume expansion (`allowVolumeExpansion: true`), VolumeSnapshots, cloning, VolumeAttributesClasses, storage capacity tracking, and dynamic node volume attachment limits (including `MutableCSINodeAllocatableCount`, stable since Kubernetes 1.36) ([Persistent Volumes: Expanding](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#expanding-persistent-volumes-claims), [Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#introduction), [Volume Attributes Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-attributes-classes/#the-volumeattributesclass-api), [Storage Capacity](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-capacity/#scheduling), [Node-specific Volume Limits](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-limits/#mutable-csi-node-allocatable-count)). <!-- exam-version-literal: historical 1.36 --> Module 4.2 through Module 4.4 cover those APIs in full; for this module, focus on recognizing when a requirement crosses the Pod-lifetime boundary into durable storage.

## Diagnosing Volume Mount Failures

Volume problems typically appear in one of three ways: a Pod stuck in `Pending` or `ContainerCreating`, a running container missing expected files or hitting permission errors, or a running application still using stale configuration.

Start with Pod events using the syntax below (replace placeholders in capitals):

```bash
# Syntax (read-only inspection; replace placeholders):
kubectl --context CONTEXT_NAME describe pod POD_NAME -n NAMESPACE
```

`kubectl describe pod` shows the Pod's container states and recent events ([Debugging Pods](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-pods/#debugging-pods)). An unbound immediate PersistentVolumeClaim typically keeps the Pod in `Pending` with `FailedScheduling` before node assignment; once scheduled, a container stays in the `Waiting` state while completing startup steps such as applying Secret data ([Pod Lifecycle: Container states](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#container-states)), and kubelet emits `FailedMount` events naming the failing volume when a required ConfigMap, Secret key, `hostPath` directory, or bound PVC mount fails on the node. Lesson advice. When Pod events are vague, inspect kubelet logs on the scheduled node and the relevant CSI driver logs for lower-level mount or attach errors.

Check these four failure boundaries carefully:

1. **Required vs optional ConfigMap/Secret references**: by default (`optional` unset or `false`), a missing ConfigMap, a missing Secret, or a missing key named in `items` prevents containers from starting and produces `FailedMount` events ([ConfigMap: Optional ConfigMaps](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#optional-configmaps), [Secret: Optional Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#restriction-secret-must-exist)). When `optional: true` is set, kubelet skips a missing object (leaving an empty mount directory) or skips a missing key in `items` and starts the container anyway—so a running container with a missing file may be caused by `optional: true` combined with a typo!
2. **In-place Secret/ConfigMap fix vs Pod replacement**: if a Pod is stuck in `ContainerCreating` because a referenced Secret or ConfigMap is missing, or because a **mutable** Secret or ConfigMap is missing a key, creating or updating that object unblocks the existing Pod once kubelet observes the updated data and retries mounting. An existing `immutable: true` ConfigMap or Secret cannot be patched in place—you must create a corrected object (or delete and recreate it) and replace affected Pods ([Immutable ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#configmap-immutable)). Similarly, changing `spec.volumes`, `spec.containers[*].volumeMounts`, or adding a regular container on an existing Pod is rejected by the API server because those Pod fields are immutable; you must delete and recreate the Pod (or update the owning controller's Pod template) ([Pods: Pod update and replacement](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/#pod-update-and-replacement)).
3. **`hostPath` node locality and type checks**: always check `.spec.nodeName` first. A path existing on your workstation or on another node proves nothing about the node where the Pod landed. Remember that `FileOrCreate` fails if its parent directory is missing ([Volume Types: hostPath](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath-volume-types)), and mounting `/var/log/containers` without `/var/log/pods` leaves dangling symlinks.
4. **Mount update vs application reload**: for stale non-sensitive configuration in a running container, first read the mounted file with an explicit context (`kubectl --context CONTEXT_NAME exec POD_NAME -n NAMESPACE -c CONTAINER_NAME -- cat NON_SENSITIVE_PATH` — syntax). For Secrets, avoid printing secret values to a terminal or shared log; inspect file metadata (`ls -lL`) or compare a digest inside the container instead ([Protect Secret data after reading](https://v1-37.docs.kubernetes.io/docs/concepts/security/secrets-good-practices/#protect-secret-data-after-reading)). If the file still holds old bytes after kubelet sync, check whether the mount uses `subPath` or an immutable ConfigMap/Secret. If the file holds new bytes, the storage layer succeeded and the application needs a reload or restart.

Lesson advice. Trace mount failures in order: volume name in `Events` -> `spec.volumes` source object/path -> `spec.containers[*].volumeMounts` path and `readOnly`/`subPath` -> file permissions (`ls -lL` to follow ConfigMap/Secret symlinks) -> application reload behavior.

## Patterns & Anti-Patterns

Lesson advice. Start every storage choice by naming the owner of the data's lifecycle: the Pod (`emptyDir` / `ephemeral`), the Kubernetes API (`configMap` / `secret` / `projected`), the node (`hostPath`, typically for platform agents or static Pods), or the workload beyond any Pod (`persistentVolumeClaim`).

| Pattern | When to Use | Why It Works | Operational Consideration |
|---------|-------------|--------------|---------------------------|
| Shared `emptyDir` sidecar handoff | Two containers in one Pod exchange temporary local files | Both containers see one Pod-scoped directory; survives container crashes | Set `sizeLimit`; remember disk-backed `sizeLimit` triggers eviction rather than a hard write error |
| Read-only `projected` config bundle | An app needs config, secrets, metadata, and tokens in one directory | Combines multiple API sources under one read-only mount | Use full directory mounts for live updates; define an app reload plan |
| Narrow read-only `hostPath` DaemonSet | A platform agent reads node logs (`/var/log/pods` + `/var/log/containers`) | One Pod per node matches node-owned files | Enforce `readOnly: true` with `recursiveReadOnly: Enabled` on supported Linux nodes (or verify no writable submounts exist) ([recursive read-only mounts](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#recursive-read-only-mounts)), explicit `type: Directory`, and namespace policy |
| PVC for durable state | Data must outlive Pod deletion and rescheduling | Storage lifecycle is decoupled from Pod scheduling | Choose access mode (`RWO`/`RWOP`/`RWX`), binding mode, and reclaim policy deliberately |

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Database files on `emptyDir` | Pod deletion, eviction, or reschedule wipes the database | Use a StatefulSet with `volumeClaimTemplates` |
| Broad or writable `hostPath` (e.g. `/` or runtime socket) | Container compromise can escalate to node compromise; violates Pod Security Standards Baseline | Narrow read-only paths for platform agents, or `local` PV / CSI storage for workloads |
| Unbounded `emptyDir` | Runaway writes fill node ephemeral storage and trigger evictions | Set `emptyDir.sizeLimit` and container `ephemeral-storage` limits |
| `subPath` for live-reloaded config | Running containers with `subPath` do not receive automatic ConfigMap/Secret updates | Mount the full directory (avoiding shadowing) or replace Pods on config rollout |
| Memory-backed `emptyDir` without memory budget | tmpfs usage counts against container memory limits and causes `OOMKilled` | Include `sizeLimit` inside container memory limits, or use disk-backed `emptyDir` |
| Mounting `/var/log/containers` alone | Symlinks point to `/var/log/pods`, which is unreachable inside the container | Mount both `/var/log/pods` and `/var/log/containers` (or `/var/log`) read-only |

## Decision Framework

Lesson advice. Choose a volume type by answering lifecycle questions in sequence: container restart -> Pod deletion -> node drain/reschedule -> access scope and security.

```mermaid
flowchart TD
    A[What owns the data lifecycle?] --> B{Only this Pod?}
    B -- Yes --> C{Writable scratch or container sharing?}
    C -- Yes --> D[emptyDir with sizeLimit, or generic ephemeral]
    C -- No --> E[configMap / secret / projected / image]
    B -- No --> F{Node-owned system files?}
    F -- Yes --> G[Narrow read-only hostPath in DaemonSet/static Pod]
    F -- No --> H{Must survive Pod deletion?}
    H -- Yes --> I[PersistentVolumeClaim]
    H -- No --> J[External managed service or stateless redesign]
```

| Requirement | Prefer | Avoid | Reason |
|-------------|--------|-------|--------|
| Share scratch files between sidecars | `emptyDir` | Container writable layer | Preserved across container crashes inside the Pod ([`emptyDir`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)) |
| Inject config, secret, labels, and token together | `projected` | Four scattered mounts | Single read-only directory contract ([`projected`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#introduction)) |
| Read container logs on every node | DaemonSet mounting `/var/log/pods` + `/var/log/containers` read-only | Deployment mounting `/` writable | Node owns logs under `/var/log/pods` ([Logging Architecture](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/#log-location-node)); mount `/var/log/containers` alongside `/var/log/pods` when reading its symlinks |
| Persist database state | PersistentVolumeClaim (network/replicated backend for node-loss survival) | `emptyDir` or `hostPath` | Must outlive Pod replacement, and node loss when backed by storage independent of the node ([Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#introduction)) |
| Live-update ConfigMap files in place | Full ConfigMap directory mount | `subPath` | Full mounts receive automatic updates ([ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)) |
| Replace one file inside a populated image directory | `subPath` + Pod replacement on updates | Whole-directory mount | Preserves sibling image files at the cost of no automatic updates ([Using subPath](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#using-subpath)) |

## Did You Know?

- On Kubernetes {{exam-version cka}}, `image` volumes are stable (GA since Kubernetes 1.36) and let a Pod mount an OCI image or artifact read-only without copying files into the app image ([Volume Types: image](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#image)). <!-- exam-version-literal: historical 1.36 -->
- Both `clusterTrustBundle` and `podCertificate` projected volume sources reached stable (GA) in Kubernetes 1.37 and are enabled by default ([`clusterTrustBundle`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#clustertrustbundle), [`podCertificate`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#podcertificate)). <!-- exam-version-literal: historical 1.37 -->
- A projected `serviceAccountToken` defaults to `3600` seconds (minimum `600` seconds) and is automatically rotated by kubelet before expiration ([Projected Volumes: serviceAccountToken](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#serviceaccounttoken)).
- Generic ephemeral volumes (stable since Kubernetes 1.23) create a per-Pod PVC from a StorageClass and delete it with the Pod, while CSI ephemeral volumes (stable since Kubernetes 1.25) are created inline on the node by drivers that explicitly support them ([Ephemeral Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/ephemeral-volumes/#types-of-ephemeral-volumes)). <!-- exam-version-literal: historical 1.23 1.25 -->
- Legacy in-tree cloud volume drivers have been removed in Kubernetes {{exam-version cka}}, with CSI drivers serving as the standard storage plugin architecture ([Volume Types: Removed volume types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#removed-volume-types)).

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Using `emptyDir` for durable data | It survives container crashes, so teams assume it survives Pod deletion | Use a PersistentVolumeClaim for data that must survive Pod deletion or rescheduling |
| Expecting disk `emptyDir.sizeLimit` to block writes immediately | Teams assume `sizeLimit` creates a hard disk quota | Remember kubelet enforces disk `sizeLimit` asynchronously by evicting the Pod; use a storage driver or backend (via a PVC or generic ephemeral volume) that enforces a per-volume hard limit (Kubernetes storage `ResourceQuota` limits requested storage and claim counts at API admission, not runtime writes — [Quota for Storage](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/#quota-for-storage)) |
| Using `hostPath` `type: FileOrCreate` under a missing directory | Teams assume `FileOrCreate` creates missing parent directories automatically | Ensure the parent directory exists on the node (or mount a `DirectoryOrCreate` parent separately) |
| Mounting `subPath` and expecting live ConfigMap updates | The file comes from a ConfigMap, so auto-update is assumed | Mount the full directory for automatic updates, or replace the Pod on config changes |
| Matching `subPath` to ConfigMap key instead of `items[*].path` | `items` renames the file inside the volume | Set `subPath` to the relative path inside the volume (`items[*].path` when `items` is used) |
| Using `medium: Memory` without sizing container memory limits | Teams budget only application heap | Count tmpfs `sizeLimit` within container memory limits to avoid `OOMKilled` |
| Assuming a missing ConfigMap always blocks Pod start | True by default, but not when `optional: true` is set | Check `optional` on the volume source; omit `optional: true` if startup must fail closed |
| Editing `spec.volumes` on an existing Pod | Operators try editing a running Pod's spec directly to fix a volume mount | Create a missing Secret/ConfigMap or update a mutable one to unblock a missing key; replace the Pod to change `spec.volumes` or switch from an immutable object |

## Quiz

<details>
<summary>Question 1: A sidecar logging Pod has two containers sharing an <code>emptyDir</code>. The writer container crashes and restarts, while the Pod stays on the same node. Are the logs lost, and what changes if the Pod is deleted or rescheduled?</summary>

The logs are **not** lost when only the writer container crashes, because a container crash does not remove the Pod from the node and `emptyDir` survives container restarts ([Volume Types: emptyDir](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)). If the Pod is deleted, evicted, or rescheduled to another node, the `emptyDir` is permanently deleted with the old Pod instance. Data that must survive Pod replacement belongs in a PersistentVolumeClaim or an external log backend.

</details>

<details>
<summary>Question 2: A Pod uses <code>emptyDir.medium: Memory</code> with a <code>256Mi</code> size limit and a container memory limit of <code>512Mi</code>. The app heap is <code>350Mi</code>, tmpfs files take <code>200Mi</code>, and the container is <code>OOMKilled</code>. Why?</summary>

Files written into a memory-backed (`tmpfs`) `emptyDir` count against the memory limit of the container that wrote them, and neither Kubernetes nor the OS can automatically reclaim those files under memory pressure ([Manage Resources: Memory-backed emptyDir](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#memory-backed-emptydir)). Combined memory usage (`350Mi + 200Mi = 550Mi`) exceeded the `512Mi` container limit. Raise the container memory limit to include expected tmpfs usage, shrink `sizeLimit`, or use disk-backed `emptyDir`.

</details>

<details>
<summary>Question 3: A log collector DaemonSet mounts <code>hostPath</code> at <code>/</code> with an empty <code>type</code> and no <code>readOnly: true</code>. The team says the agent reads only <code>/var/log</code>. Why should you reject this manifest?</summary>

Mounting `/` exposes the entire host filesystem (including kubelet credentials and runtime sockets) instead of the narrow log directories needed, an empty `type` skips host type and existence checks, and omitting `readOnly: true` allows writes that can compromise the host ([Volume Types: hostPath](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath)). Require targeted read-only mounts such as `/var/log/pods` and `/var/log/containers` with `type: Directory`, `readOnly: true`, and `recursiveReadOnly: Enabled` on supported Linux nodes (or verify the mounted trees have no writable submounts) ([Recursive read-only mounts](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#recursive-read-only-mounts)).

</details>

<details>
<summary>Question 4: An application needs <code>app.conf</code> (from a ConfigMap), a database password (from a Secret), Pod labels, and a short-lived ServiceAccount token under <code>/etc/app</code>. Which volume design fits best?</summary>

Use a single `projected` volume mounted `readOnly: true` at `/etc/app` with `defaultMode: 0400` (adjusted for the container's runtime user) combining `configMap`, `secret` (using `name`, not `secretName`), `downwardAPI`, and `serviceAccountToken` sources ([Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#introduction)). All four of these namespaced sources must reside in the Pod's namespace.

</details>

<details>
<summary>Question 5: After patching a ConfigMap, a full directory mount shows the new file content while the app still serves old behavior; a separate <code>subPath</code> mount still shows the old file content. Explain both symptoms.</summary>

On the full directory mount, kubelet updated the mounted files after the sync period plus cache propagation delay ([ConfigMaps: Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)) using an atomic `..data` symlink swap on Linux ([Downward API Volumes: Store Pod fields](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/downward-api-volume-expose-pod-information/#store-pod-fields)), but the running process never reloaded the file from disk. Signal or restart the app so it re-reads the file. On the `subPath` mount, a running container does not receive automatic ConfigMap updates ([ConfigMaps: Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)); replace the Pod to pick up the updated config, or switch to a directory mount if live updates are required.

</details>

<details>
<summary>Question 6: A StatefulSet loses database files after Pod rescheduling because its template uses <code>emptyDir</code>. What should you change?</summary>

An existing StatefulSet rejects adding or changing `spec.volumeClaimTemplates` in place, so first back up or migrate any surviving data out of the existing Pods' `emptyDir` volumes, then create a replacement StatefulSet configured with `volumeClaimTemplates` so each replica receives a PersistentVolumeClaim whose lifecycle is decoupled from Pod scheduling ([Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#introduction)). Also check the StorageClass `volumeBindingMode`, reclaim policy, and access mode (`ReadWriteOnce` or `ReadWriteOncePod` where supported).

</details>

<details>
<summary>Question 7: A Pod is stuck in <code>ContainerCreating</code> after adding a non-optional Secret volume. The Secret exists, but one key named in <code>secret.items</code> is misspelled. How do you diagnose it, and what are your two repair options?</summary>

Inspect events with `kubectl --context CONTEXT_NAME describe pod POD_NAME -n NAMESPACE` (syntax) to see the `FailedMount` event naming the missing Secret key. Because `spec.volumes` on an existing Pod is immutable, you have two valid fixes ([Pods: Pod update and replacement](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/#pod-update-and-replacement)): (1) if the Secret is mutable, add the expected key to it so kubelet succeeds after observing the update without replacing the Pod, or (2) if the Secret is immutable or you must fix the key name in the Pod manifest, update/recreate the Secret if needed and delete and recreate the Pod.

</details>

## Hands-On Exercise

Practice multi-container `emptyDir` sharing, container restart survival, read-only mounts, and full ConfigMap directory mounts vs `subPath` updates on a disposable Kubernetes {{exam-version cka}} cluster.

### Setup

Run this exercise in a dedicated Bash terminal with Docker, `kind`, and `kubectl` installed. Setup creates a disposable Kubernetes {{exam-version cka}} practice cluster (`kubedojo-cka41`) and a `volume-lab` namespace in about one minute. You are ready when `kubectl get nodes` shows a `Ready` node.

```bash
export KUBECONFIG="$HOME/kubedojo-cka41.yaml"   # this terminal now talks only to the practice cluster
kind create cluster --name kubedojo-cka41 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
kubectl create namespace volume-lab
kubectl config set-context --current --namespace=volume-lab
```

In every other terminal, run the export line first. If creating fails because the cluster exists, run Cleanup and begin again.

### Task 1: Share an `emptyDir` Between Two Containers

**Goal:** In `volume-lab`, create a Pod named `log-processor` with two `busybox:1.36` containers (`writer` and `reader`) sharing an `emptyDir` volume named `logs` (`sizeLimit: 50Mi`) at `/logs`. Mount `/logs` read-write in `writer` and `readOnly: true` in `reader`. Have `writer` handle `SIGTERM` (`trap 'exit 0' TERM`) and append `entry-1` to `/logs/app.log`; have `reader` wait for `/logs/app.log` and tail it.

<details>
<summary>Hint</summary>

Declare one `emptyDir` under `spec.volumes` with `sizeLimit: 50Mi`, mount it at `/logs` in both containers with `readOnly: true` only on `reader`, and add `trap 'exit 0' TERM` at the start of `writer`'s command so Linux PID 1 exits cleanly on `SIGTERM`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: { name: log-processor }
spec:
  containers:
  - name: writer
    image: busybox:1.36
    command: ["sh", "-c", "trap 'exit 0' TERM; echo 'entry-1' >> /logs/app.log; sleep 3600"]
    volumeMounts: [{ name: logs, mountPath: /logs }]
  - name: reader
    image: busybox:1.36
    command: ["sh", "-c", "while [ ! -f /logs/app.log ]; do sleep 1; done; tail -f /logs/app.log"]
    volumeMounts: [{ name: logs, mountPath: /logs, readOnly: true }]
  volumes:
  - { name: logs, emptyDir: { sizeLimit: 50Mi } }
EOF
kubectl wait --for=condition=Ready pod/log-processor --timeout=120s
```

</details>

**Check Task 1:**

```bash
kubectl get pod log-processor -o jsonpath='size={.spec.volumes[0].emptyDir.sizeLimit} readerRO={.spec.containers[1].volumeMounts[0].readOnly} phase={.status.phase}{"\n"}'
kubectl exec log-processor -c reader -- cat /logs/app.log
```

> **Expected output:**
> `size=50Mi readerRO=true phase=Running`
> `entry-1`
>
> **Wrong answer:** `size=` or `readerRO=` is empty or mismatched, `phase=` is not `Running`, or `/logs/app.log` does not contain `entry-1`.

### Task 2: Prove Read-Only Enforcement and Container Restart Survival

**Goal:** Append `AFTER-RESTART` to `/logs/app.log` from `writer`, restart only the `writer` container by sending `SIGTERM` to PID 1 inside `writer`, and verify that `writer` restarted inside the same Pod, `reader` still reads `AFTER-RESTART`, and `reader` cannot write to `/logs`.

<details>
<summary>Hint</summary>

Run `kubectl exec log-processor -c writer -- kill 1` to send `SIGTERM` to PID 1 inside `writer` (never send it to PID 1 on your host). Kubelet restarts `writer` inside the same Pod while keeping the shared `emptyDir` intact.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl exec log-processor -c writer -- sh -c 'echo "AFTER-RESTART" >> /logs/app.log'
kubectl exec log-processor -c writer -- kill 1
kubectl wait --for=condition=Ready pod/log-processor --timeout=60s
```

</details>

Wait a few seconds for kubelet to restart `writer`, then run the Check (repeat the first command if `restarts` is still `0`).

**Check Task 2:**

```bash
kubectl get pod log-processor -o jsonpath='restarts={.status.containerStatuses[?(@.name=="writer")].restartCount} ready={.status.containerStatuses[?(@.name=="writer")].ready}{"\n"}'
kubectl exec log-processor -c reader -- grep -Fx "AFTER-RESTART" /logs/app.log
kubectl exec log-processor -c reader -- touch /logs/blocked
```

> **Expected output:**
> `restarts=1 ready=true` (or higher on reruns)
> `AFTER-RESTART`
> `touch: /logs/blocked: Read-only file system` (non-zero exit code `1` — expected because `reader` is read-only)
>
> **Wrong answer:** `restarts=0` (`writer` did not restart), `AFTER-RESTART` is missing (the Pod was replaced instead of restarting `writer`), or `touch /logs/blocked` succeeds without a read-only error.

### Task 3: Compare Full ConfigMap Directory Mount vs `subPath` Updates

**Goal:** Create ConfigMap `app-msg` with key `msg=v1` and Pod `cm-compare` (`busybox:1.36`) mounting `app-msg` twice: once as a full directory at `/etc/dir` (`readOnly: true`) and once as a single file at `/etc/sub/msg` using `subPath: msg` (`readOnly: true`). Patch `app-msg` to `v2` and observe which mount updates automatically.

<details>
<summary>Hint</summary>

Both `volumeMounts` reference the same `configMap` volume (`cfg`). Only the `/etc/sub/msg` mount sets `subPath: msg`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create configmap app-msg --from-literal=msg=v1
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: { name: cm-compare }
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ["sleep", "3600"]
    volumeMounts:
    - { name: cfg, mountPath: /etc/dir, readOnly: true }
    - { name: cfg, mountPath: /etc/sub/msg, subPath: msg, readOnly: true }
  volumes:
  - { name: cfg, configMap: { name: app-msg } }
EOF
kubectl wait --for=condition=Ready pod/cm-compare --timeout=120s
kubectl patch configmap app-msg --type=merge -p '{"data":{"msg":"v2"}}'
```

</details>

Wait up to a minute for kubelet to sync the full directory mount, then run the Check (repeat the second command if `/etc/dir/msg` still prints `v1`).

**Check Task 3:**

```bash
kubectl get pod cm-compare -o jsonpath='{range .spec.containers[0].volumeMounts[?(@.name=="cfg")]}{.mountPath} subPath={.subPath}{"\n"}{end}'
kubectl exec cm-compare -- cat /etc/dir/msg
kubectl exec cm-compare -- cat /etc/sub/msg
```

> **Expected output:**
> `/etc/dir subPath=`
> `/etc/sub/msg subPath=msg`
> `v2`
> `v1`
>
> **Wrong answer:** `/etc/dir` shows a non-empty `subPath=`, `/etc/dir/msg` stays `v1` after kubelet sync, or `/etc/sub/msg` shows `v2` (`subPath` was omitted).

### Quick-Check Cards

#### Card A — Restarting one container deletes the Pod's `emptyDir`.

<details>
<summary>Reveal the failure layer and next action</summary>

**False.** A container restart does not remove the Pod from the node, so the Pod-scoped `emptyDir` stays intact for every container in that Pod ([Volume Types: emptyDir](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)). **Next action:** confirm the Pod UID did not change, then read the shared path from another container.

</details>

#### Card B — A running container with a `subPath` ConfigMap mount receives automatic updates when the ConfigMap is patched.

<details>
<summary>Reveal the failure layer and next action</summary>

**False.** A running container using a ConfigMap as a `subPath` mount does not receive automatic updates ([ConfigMaps: Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)). **Next action:** use a full directory mount when live updates are required, or replace the Pod after updating the ConfigMap.

</details>

#### Card C — An `emptyDir` survives when the Pod is deleted and rescheduled onto another node.

<details>
<summary>Reveal the failure layer and next action</summary>

**False.** Removing a Pod from a node permanently deletes its `emptyDir` ([Volume Types: emptyDir](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)). **Next action:** move data that must survive Pod replacement to a PersistentVolumeClaim.

</details>

#### Card D — Two containers mounting the same `emptyDir` each receive a private copy.

<details>
<summary>Reveal the failure layer and next action</summary>

**False.** One Pod volume is one shared directory, even if each container mounts it at a different `mountPath` ([Volume Types: emptyDir](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)). **Next action:** define separate named `emptyDir` volumes if two containers require isolated scratch directories.

</details>

### Bonus Design Challenge (No Code Required)

Suppose you wanted to add a third container to `log-processor` to monitor `/logs` usage. Remember two Kubernetes rules before editing:

1. Adding a regular container to a running Pod is rejected by the API server because `spec.containers` cannot grow in place—you must replace the Pod, which also deletes the existing `emptyDir` log ([Pods: Pod update and replacement](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/#pod-update-and-replacement)).
2. Because disk-backed `emptyDir.sizeLimit` is enforced asynchronously by kubelet eviction rather than a hard write ceiling, a monitor checking against `50Mi` can observe usage briefly exceed `50Mi` before kubelet evicts the Pod. Keep the monitor's `/logs` mount `readOnly: true` and write warnings to stdout rather than back into the filling volume.

### Cleanup

```bash
kind delete cluster --name kubedojo-cka41
rm -f "$HOME/kubedojo-cka41.yaml"
```

Close this terminal.

## Learner Check

> By default, kubelet directs your container runtime to write logs into directories within `/var/log/pods` ([Logging Architecture](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/#log-location-node)).

On a CRI Linux node such as a kind cluster, `/var/log/containers` holds symlinks pointing into `/var/log/pods`. Why does mounting only `/var/log/containers` into a log-collector Pod fail to read container logs even when `ls /var/log/containers` lists every symlink, and what should the Pod mount instead?

<details>
<summary>Reveal the answer</summary>

The entries in `/var/log/containers` are symlinks whose targets live under `/var/log/pods`. Mounting only `/var/log/containers` leaves those symlink targets outside the container's filesystem view, so opening any log file fails. Mount both `/var/log/pods` and `/var/log/containers` (or `/var/log`) with `type: Directory` and `readOnly: true`.

</details>

## Sources

- [Kubernetes v1.37: Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Volume Types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Ephemeral Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/ephemeral-volumes/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Configure a Pod to Use a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Distribute Credentials Securely Using Secrets](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Configure a Projected Volume for Storage](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-projected-volume-storage/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Downward API Volumes](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/downward-api-volume-expose-pod-information/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Managing Service Accounts](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Pod Security Standards](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Logging Architecture](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Pods (Update and Replacement)](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Resource Management for Pods and Containers](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Local Ephemeral Storage](https://v1-37.docs.kubernetes.io/docs/concepts/storage/ephemeral-storage/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Migrating from dockershim](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/migrating-from-dockershim/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: ClusterTrustBundle v1 API Reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/certificates/cluster-trust-bundle-v1/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Kubelet Configuration (v1beta1)](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Debugging Pods](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-pods/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Volume Attributes Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-attributes-classes/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Storage Capacity](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-capacity/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Node-specific Volume Limits](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-limits/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Windows Security (Secret Protection)](https://v1-37.docs.kubernetes.io/docs/concepts/security/windows-security/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Secrets Good Practices](https://v1-37.docs.kubernetes.io/docs/concepts/security/secrets-good-practices/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: StatefulSets](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/statefulset/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Resource Quotas](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/) <!-- exam-version-literal: example 1.37 -->

## Next Module

Continue to [Module 4.2: PersistentVolumes & PersistentVolumeClaims](../module-4.2-pv-pvc/) to dive deeply into storage classes, claims, access modes, and lifecycle management that survives Pod replacement—and node loss when backed by storage independent of the node, unlike node-local PVs ([`local`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#local)).
