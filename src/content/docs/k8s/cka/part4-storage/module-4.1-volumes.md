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

Lesson advice. This distinction shows up directly on the CKA exam (Kubernetes {{exam-version cka}}) during both manifest authoring and Pod troubleshooting. A Pod stuck in `ContainerCreating` often has a missing required Secret, a wrong `ConfigMap` key, a missing `hostPath` directory, or an unbound PersistentVolumeClaim, while a running Pod serving stale settings may be using a `subPath` mount or an application that never reloaded a changed file.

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

To use a volume, you declare the volume under `spec.volumes` in the Pod specification and declare where each container mounts it under `spec.containers[*].volumeMounts` ([Volumes: How volumes work](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#how-volumes-work)). A Pod can use multiple volume types at the same time, and for any volume type attached to a Pod, data in that volume is preserved across container restarts inside that same Pod ([Volumes: How volumes work](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#how-volumes-work)). A volume cannot mount inside another volume (use `subPath` for sharing subdirectories of one volume), and a volume cannot contain a hard link to a file in a different volume ([Volumes: How volumes work](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#how-volumes-work)).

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
| `secret` | Pod lifetime (read-only tmpfs mount) | Sensitive credentials | Source Secret lives in API; tmpfs mount removed with Pod ([`secret`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#secret)) |
| `projected` | Pod lifetime (read-only mount) | Combine ConfigMap, Secret, Downward API, token, trust bundle, or certificate sources | Depends on each API source; mount removed with Pod ([`projected`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/)) |
| `image` | Pod lifetime (read-only mount) | Mount OCI image or artifact files directly | Read-only image content resolved at Pod startup ([`image`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#image)) |
| `hostPath` | Node filesystem lifetime | Node-level logs or static Pod host config | Persists on that node after Pod removal ([`hostPath`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath)) |
| `persistentVolumeClaim` | PersistentVolume lifetime | Durable workload state | Survives Pod deletion according to PV reclaim policy ([`persistentVolumeClaim`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/)) |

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

- **Memory-backed (`medium: Memory`)**: kubelet mounts the tmpfs with a size limit (defaulting to half of node RAM or node allocatable memory constraints if `sizeLimit` is omitted, capped by `sizeLimit` when set), so writes past the tmpfs mount limit fail directly in the filesystem ([Volume Types: emptyDir](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)).
- **Disk-backed (default medium)**: storage comes from the node's local ephemeral storage pool alongside container logs and image layers ([Manage Resources: Local ephemeral storage](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#resource-monitoring-for-local-ephemeral-storage)). Setting `sizeLimit` does **not** create a hard filesystem write ceiling at the instant of a write: kubelet monitors disk usage periodically and evicts the Pod when measured usage exceeds the `emptyDir.sizeLimit` (which also deletes the `emptyDir` with the evicted Pod) ([Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#eviction-signals)). Furthermore, if other files fill the node's ephemeral storage first, the `emptyDir` can run out of space before reaching its own `sizeLimit` ([Volume Types: emptyDir](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)).

```yaml
# Syntax snippet (disk-backed emptyDir with eviction sizeLimit):
volumes:
- name: cache
  emptyDir:
    sizeLimit: 500Mi    # Eviction threshold checked periodically by kubelet
```

Kubernetes {{exam-version cka}} also introduces an alpha `emptyDir.mode` field (disabled by default behind the `EmptyDirVolumeMode` feature gate) for setting Unix permission bits on `emptyDir` directories; when unset, directories default to `0777` ([Volume Types: emptyDir](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)).

Beyond `emptyDir`, Kubernetes provides two ephemeral volume options backed by storage drivers ([Ephemeral Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/ephemeral-volumes/#types-of-ephemeral-volumes)):

- **Generic ephemeral volumes** (`spec.volumes[*].ephemeral`, stable since Kubernetes 1.23) create a per-Pod PersistentVolumeClaim from an inline `volumeClaimTemplate` using any StorageClass that supports dynamic provisioning, and garbage-collect that PVC when the Pod is deleted ([Ephemeral Volumes: Generic ephemeral volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/ephemeral-volumes/#generic-ephemeral-volumes)). <!-- exam-version-literal: historical 1.23 --> Unlike disk-backed `emptyDir`, a generic ephemeral volume can enforce a fixed backend volume size and use storage-class features such as snapshots or dedicated disks ([Ephemeral Volumes: Generic ephemeral volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/ephemeral-volumes/#generic-ephemeral-volumes)).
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

1. **Security blast radius**: access to host paths can expose node credentials (such as kubelet files) or privileged APIs (such as a container runtime socket), enabling container escape or cluster compromise ([Volume Types: hostPath](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath)). Even admission policies that restrict allowed host directories are effective only when they also enforce `readOnly: true`, because a writable host mount can be subverted by an untrusted container ([Volume Types: hostPath](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath)). Both the **Baseline** and **Restricted** Pod Security Standards forbid `spec.volumes[*].hostPath` completely ([Pod Security Standards: HostPath Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/#baseline)).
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
| `""` (empty, default) | Performs no checks before mounting (backward compatibility) |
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

Legitimate `hostPath` uses include static Pods reading a read-only host config file (because static Pods cannot use ConfigMaps) and node-level **DaemonSets** (controllers that run one Pod per matching node) such as log collectors ([Volume Types: hostPath](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath)). On Kubernetes nodes, the kubelet writes container logs under `/var/log/pods` by default (configurable via `podLogsDir`) and creates symlinks under `/var/log/containers` that point into `/var/log/pods` ([Logging Architecture](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/#log-location-node)). Because those `/var/log/containers` entries are symlinks to `/var/log/pods`, a log collector that mounts `/var/log/containers` without also mounting `/var/log/pods` (or `/var/log`) can list the symlink names but fails to open their targets!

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

Note that Kubernetes 1.24 removed `dockershim`, leaving clusters to use any CRI-compatible runtime (such as containerd, CRI-O, or `cri-dockerd`); the `/var/log/pods` and `/var/log/containers` paths are managed by kubelet rather than hard-coded to containerd ([Logging Architecture](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/#log-location-node)). <!-- exam-version-literal: historical 1.24 -->

Lesson advice. If a developer asks to mount a container runtime socket (such as `/var/run/docker.sock` or `/run/containerd/containerd.sock`) into a CI build Pod, reject the design: access to the runtime socket lets a container start privileged containers on the host. Use rootless builders or dedicated build services instead.

## Projected, ConfigMap, and Secret Volumes

Configuration volumes inject data managed by the Kubernetes API into a Pod as read-only files ([Volumes: Pod-lifetime volume types](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#pod-lifetime-volume-types)):

- **ConfigMap** volumes expose non-confidential key-value entries as UTF-8 files (or binary files via `binaryData`) ([Volume Types: configMap](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#configmap)).
- **Secret** volumes expose sensitive data from a Secret backed by **tmpfs** (RAM-backed storage), so mounted Secret files are not written to non-volatile disk on the node ([Volume Types: secret](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#secret)).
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

All namespaced sources in a projected volume (`configMap`, `secret`, `downwardAPI`, and `serviceAccountToken`) live in the Pod's namespace, while `clusterTrustBundle` references cluster-scoped `ClusterTrustBundle` objects ([Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#introduction)). Notice two syntax differences inside `projected.sources` compared to standalone volumes ([Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#example-configuration-secrets-nondefault-permission-mode)):

1. A projected Secret uses `name` (matching ConfigMap), whereas a standalone `secret` volume uses `secretName`.
2. `defaultMode` is set once at the `projected` level (though individual `items[*].mode` entries can override it).

Every object referenced by a non-optional `configMap` or `secret` source (such as `APP_CONFIG_NAME` and `APP_SECRET_NAME` below) must exist in the Pod's namespace with the requested keys before the Pod can start; otherwise kubelet retries mounting and emits `FailedMount` events ([ConfigMap restrictions](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#restrictions), [Secret: Using a Secret](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-a-secret)). You will create real prerequisites and run a live projected volume in Task 2 of the Hands-On Exercise.

```yaml
# Syntax example (create the referenced ConfigMap and Secret first;
# Task 2 of the Hands-On Exercise builds and tests a working version):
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

On Kubernetes {{exam-version cka}}, two additional projected sources are **stable (GA) and enabled by default** as of Kubernetes 1.37 ([Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#clustertrustbundle)): <!-- exam-version-literal: historical 1.37 -->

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

For Secrets, both `configMap` and `secret` volumes are mounted read-only by kubelet, and `secret` volumes additionally live on `tmpfs` ([Volume Types: secret](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#secret)). You can restrict POSIX file permissions with `defaultMode` (written in octal in YAML such as `0400`, or decimal in JSON such as `256` because JSON has no octal literals) ([Distribute Credentials Securely](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/#create-a-pod-that-has-access-to-the-secret-data-through-a-volume)). Test permissions against the container's runtime user—a `0400` file owned by `root` cannot be read by a non-root process unless `fsGroup` or a broader mode (such as `0440`) permits it. Also remember that a single Secret object is limited to `1MiB` in size ([Secrets: Restrictions](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#restriction-data-size)).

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

When a mutable ConfigMap or Secret mounted as a **full directory volume** is updated, kubelet eventually updates the mounted files using an atomic symlink swap (so a reader does not see a half-written file) ([ConfigMaps: Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically), [Secrets: Using Secrets as files from a Pod](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-secrets-as-files-from-a-pod)). The total delay can be as long as the **kubelet sync period plus the cache propagation delay**, where the cache propagation delay depends on kubelet's `configMapAndSecretChangeDetectionStrategy` (`Watch` by default, `Cache` TTL, or `Get` direct API requests) ([ConfigMaps: Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)). Note two boundaries:

1. **File update is not process reload**: kubelet updates the file on disk, but the application process must watch, poll, receive a reload signal (such as `nginx -s reload`), or restart to apply the new bytes in memory.
2. **A running container using `subPath` does not receive updates**: Kubernetes documents that a container using a ConfigMap, Secret, Downward API, or projected volume as a `subPath` mount will **not** receive automatic updates when the source changes ([ConfigMaps: Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically), [Secrets: Using Secrets as files from a Pod](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-secrets-as-files-from-a-pod), [Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#serviceaccounttoken)). (While kubelet on Linux can rebind a stale `subPath` if a container later restarts inside the same Pod, relying on container crashes is not a rollout strategy—replace the Pod or switch to a directory mount when live updates matter.)

```mermaid
flowchart LR
    A[ConfigMap or Secret updated] -- "sync period + cache propagation delay" --> B[Full directory mount updated]
    subgraph Caveats[Update boundaries]
        direction TB
        C[Atomic symlink swap on directory mounts]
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

**Pause and predict:** Suppose `/etc/nginx/conf.d/default.conf` is served by a full ConfigMap directory mount in Pod A and by a `subPath` mount in Pod B. After you update the ConfigMap and wait for the kubelet sync period plus cache propagation delay, what does `cat /etc/nginx/conf.d/default.conf` show in Pod A vs Pod B?

<details>
<summary>Reveal the prediction</summary>

Pod A (full directory mount) shows the new content because kubelet atomically swaps the directory's `..data` symlink ([ConfigMaps: Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)). Even then, NGINX inside Pod A keeps serving the old config until reloaded. Pod B (`subPath` mount) keeps showing the old content because a running container using a ConfigMap as a `subPath` mount does not receive automatic updates ([ConfigMaps: Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)).

</details>

## From Ephemeral Volumes to Persistent Storage

Ephemeral volumes are not a worse kind of storage; they are scoped to a Pod's lifetime. Caches, scratch sort files, sidecar handoffs, and injected tokens belong in ephemeral volumes because durability would add attachment limits, cost, and cleanup overhead without helping recovery. Durable storage is needed when data has value after a Pod is deleted or rescheduled—such as database files, message logs, or uploaded assets.

**PersistentVolumes (PVs)** represent cluster storage resources, and **PersistentVolumeClaims (PVCs)** are namespaced requests for storage that a Pod mounts through a `persistentVolumeClaim` volume ([Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#introduction)). Four access modes describe how a volume can be mounted ([Persistent Volumes: Access Modes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes)):

- `ReadWriteOnce` (`RWO`): read-write by a single node (multiple Pods on that same node can still access it).
- `ReadOnlyMany` (`ROX`): read-only by many nodes.
- `ReadWriteMany` (`RWX`): read-write by many nodes.
- `ReadWriteOncePod` (`RWOP`, stable since Kubernetes 1.29, CSI volumes): read-write by a single Pod across the entire cluster ([Persistent Volumes: Access Modes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes)). <!-- exam-version-literal: historical 1.29 -->

**StorageClasses** control dynamic provisioning ([Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#storageclass-objects)). Setting `volumeBindingMode: WaitForFirstConsumer` delays volume binding and dynamic provisioning until a Pod using the PVC is scheduled, preventing a volume from being provisioned in a topology zone where the Pod cannot run ([Storage Classes: Volume Binding Mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)). Setting `storageClassName: ""` on a PVC disables dynamic provisioning so the claim matches only pre-existing static PVs with no class ([Persistent Volumes: Dynamic](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#dynamic)).

Modern CSI-backed clusters also support volume expansion (`allowVolumeExpansion: true`), VolumeSnapshots, cloning, VolumeAttributesClasses, storage capacity tracking, and dynamic node volume attachment limits (including `MutableCSINodeAllocatableCount`, stable since Kubernetes 1.36) ([Persistent Volumes: Expanding](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#expanding-persistent-volumes-claims), [Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/#introduction), [Volume Attributes Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-attributes-classes/#the-volumeattributesclass-api), [Storage Capacity](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-capacity/#scheduling), [Node-specific Volume Limits](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-limits/#mutable-csi-node-allocatable-count)). <!-- exam-version-literal: historical 1.36 --> Module 4.2 through Module 4.4 cover those APIs in full; for this module, focus on recognizing when a requirement crosses the Pod-lifetime boundary into durable storage.

## Diagnosing Volume Mount Failures

Volume problems typically appear in one of three ways: a Pod stuck in `Pending` or `ContainerCreating`, a running container missing expected files or hitting permission errors, or a running application still using stale configuration.

Start with Pod events using the syntax below (replace placeholders in capitals):

```bash
# Syntax (read-only inspection; replace placeholders):
kubectl describe pod POD_NAME -n NAMESPACE
```

The Events section names the failing volume and reports `FailedMount` messages from kubelet—for example, a missing ConfigMap, a missing key in a non-optional Secret, a missing `hostPath` directory, or a PVC attach failure ([Pod Lifecycle: Container states](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#container-states)).

Check these four failure boundaries carefully:

1. **Required vs optional ConfigMap/Secret references**: by default (`optional` unset or `false`), a missing ConfigMap, a missing Secret, or a missing key named in `items` prevents containers from starting and produces `FailedMount` events ([ConfigMap: Optional ConfigMaps](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#optional-configmaps), [Secret: Optional Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#restriction-secret-must-exist)). When `optional: true` is set, kubelet skips a missing object (leaving an empty mount directory) or skips a missing key in `items` and starts the container anyway—so a running container with a missing file may be caused by `optional: true` combined with a typo!
2. **In-place Secret/ConfigMap fix vs Pod replacement**: if a Pod is stuck in `ContainerCreating` because a referenced Secret or ConfigMap is missing (or missing a key), creating or updating that Secret or ConfigMap unblocks the existing Pod on kubelet's next retry. By contrast, changing `spec.volumes`, `spec.containers[*].volumeMounts`, or adding a regular container on an existing Pod is rejected by the API server because those Pod fields are immutable; you must delete and recreate the Pod (or update the owning controller's Pod template) ([Pods: Pod update and replacement](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/#pod-update-and-replacement)).
3. **`hostPath` node locality and type checks**: always check `.spec.nodeName` first. A path existing on your workstation or on another node proves nothing about the node where the Pod landed. Remember that `FileOrCreate` fails if its parent directory is missing ([Volume Types: hostPath](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath-volume-types)), and mounting `/var/log/containers` without `/var/log/pods` leaves dangling symlinks.
4. **Mount update vs application reload**: for stale configuration in a running container, first read the mounted file inside the container (`kubectl exec POD_NAME -n NAMESPACE -c CONTAINER_NAME -- cat MOUNT_PATH` — syntax). If the file still holds old bytes after kubelet sync, check whether the mount uses `subPath` or an immutable ConfigMap/Secret. If the file holds new bytes, the storage layer succeeded and the application needs a reload or restart.

Lesson advice. Trace mount failures in order: volume name in `Events` -> `spec.volumes` source object/path -> `spec.containers[*].volumeMounts` path and `readOnly`/`subPath` -> file permissions (`ls -lL` to follow ConfigMap/Secret symlinks) -> application reload behavior.

## Patterns & Anti-Patterns

Lesson advice. Start every storage choice by naming the owner of the data's lifecycle: the Pod (`emptyDir` / `ephemeral`), the Kubernetes API (`configMap` / `secret` / `projected`), the node (`hostPath`, typically for platform agents or static Pods), or the workload beyond any Pod (`persistentVolumeClaim`).

| Pattern | When to Use | Why It Works | Operational Consideration |
|---------|-------------|--------------|---------------------------|
| Shared `emptyDir` sidecar handoff | Two containers in one Pod exchange temporary local files | Both containers see one Pod-scoped directory; survives container crashes | Set `sizeLimit`; remember disk-backed `sizeLimit` triggers eviction rather than a hard write error |
| Read-only `projected` config bundle | An app needs config, secrets, metadata, and tokens in one directory | Combines multiple API sources under one read-only mount | Use full directory mounts for live updates; define an app reload plan |
| Narrow read-only `hostPath` DaemonSet | A platform agent reads node logs (`/var/log/pods` + `/var/log/containers`) | One Pod per node matches node-owned files | Enforce `readOnly: true`, explicit `type: Directory`, and namespace policy |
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
| Read container logs on every node | DaemonSet mounting `/var/log/pods` + `/var/log/containers` read-only | Deployment mounting `/` writable | Node owns logs; symlinks resolve into `/var/log/pods` ([Logging Architecture](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/#log-location-node)) |
| Persist database state | PersistentVolumeClaim | `emptyDir` or `hostPath` | Must outlive Pod and node placement ([Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#introduction)) |
| Live-update ConfigMap files in place | Full ConfigMap directory mount | `subPath` | Full mounts receive atomic symlink updates ([ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)) |
| Replace one file inside a populated image directory | `subPath` + Pod replacement on updates | Whole-directory mount | Preserves sibling image files at the cost of no automatic updates ([Using subPath](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#using-subpath)) |

## Did You Know?

- On Kubernetes {{exam-version cka}}, `image` volumes are stable (GA since Kubernetes 1.36) and let a Pod mount an OCI image or artifact read-only without copying files into the app image ([Volume Types: image](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#image)). <!-- exam-version-literal: historical 1.36 -->
- Both `clusterTrustBundle` and `podCertificate` projected volume sources reached stable (GA) in Kubernetes 1.37 and are enabled by default ([Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#clustertrustbundle)). <!-- exam-version-literal: historical 1.37 -->
- A projected `serviceAccountToken` defaults to `3600` seconds (minimum `600` seconds) and is automatically rotated by kubelet before expiration ([Projected Volumes: serviceAccountToken](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#serviceaccounttoken)).
- Generic ephemeral volumes (stable since Kubernetes 1.23) create a per-Pod PVC from a StorageClass and delete it with the Pod, while CSI ephemeral volumes (stable since Kubernetes 1.25) are created inline on the node by drivers that explicitly support them ([Ephemeral Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/ephemeral-volumes/#types-of-ephemeral-volumes)). <!-- exam-version-literal: historical 1.23 1.25 -->
- Legacy in-tree cloud volume drivers have been removed in Kubernetes {{exam-version cka}}, with CSI drivers serving as the standard storage plugin architecture ([Volume Types: Removed volume types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#removed-volume-types)).

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Using `emptyDir` for durable data | It survives container crashes, so teams assume it survives Pod deletion | Use a PersistentVolumeClaim for data that must survive Pod deletion or rescheduling |
| Expecting disk `emptyDir.sizeLimit` to block writes immediately | Teams assume `sizeLimit` creates a hard disk quota | Remember kubelet enforces disk `sizeLimit` asynchronously by evicting the Pod; use generic ephemeral volumes or PVC quotas for hard backend limits |
| Using `hostPath` `type: FileOrCreate` under a missing directory | Teams assume `FileOrCreate` behaves like `mkdir -p` | Ensure the parent directory exists on the node (or mount a `DirectoryOrCreate` parent separately) |
| Mounting `subPath` and expecting live ConfigMap updates | The file comes from a ConfigMap, so auto-update is assumed | Mount the full directory for automatic updates, or replace the Pod on config changes |
| Matching `subPath` to ConfigMap key instead of `items[*].path` | `items` renames the file inside the volume | Set `subPath` to the relative path inside the volume (`items[*].path` when `items` is used) |
| Using `medium: Memory` without sizing container memory limits | Teams budget only application heap | Count tmpfs `sizeLimit` within container memory limits to avoid `OOMKilled` |
| Assuming a missing ConfigMap always blocks Pod start | True by default, but not when `optional: true` is set | Check `optional` on the volume source; omit `optional: true` if startup must fail closed |
| Editing `spec.volumes` on an existing Pod | Operators try `kubectl edit pod` to fix a volume mount | Update the referenced Secret/ConfigMap to unblock a missing key, or replace the Pod to change `spec.volumes` |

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

Mounting `/` exposes the entire host filesystem (including kubelet credentials and runtime sockets) instead of the narrow log directories needed, an empty `type` skips kubelet path validation, and omitting `readOnly: true` allows writes that can compromise the host ([Volume Types: hostPath](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath)). Require targeted read-only mounts such as `/var/log/pods` and `/var/log/containers` with `type: Directory` and `readOnly: true`.

</details>

<details>
<summary>Question 4: An application needs <code>app.conf</code> (from a ConfigMap), a database password (from a Secret), Pod labels, and a short-lived ServiceAccount token under <code>/etc/app</code>. Which volume design fits best?</summary>

Use a single `projected` volume mounted `readOnly: true` at `/etc/app` with `defaultMode: 0400` (adjusted for the container's runtime user) combining `configMap`, `secret` (using `name`, not `secretName`), `downwardAPI`, and `serviceAccountToken` sources ([Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#introduction)). All sources must reside in the Pod's namespace.

</details>

<details>
<summary>Question 5: After patching a ConfigMap, a full directory mount shows the new file content while the app still serves old behavior; a separate <code>subPath</code> mount still shows the old file content. Explain both symptoms.</summary>

On the full directory mount, kubelet updated the mounted files after the sync period plus cache propagation delay via an atomic symlink swap, but the running process never reloaded the file from disk ([ConfigMaps: Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)). Signal or restart the app so it re-reads the file. On the `subPath` mount, a running container does not receive automatic ConfigMap updates ([ConfigMaps: Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)); replace the Pod to pick up the updated config, or switch to a directory mount if live updates are required.

</details>

<details>
<summary>Question 6: A StatefulSet loses database files after Pod rescheduling because its template uses <code>emptyDir</code>. What should you change?</summary>

Replace `emptyDir` with PVC-backed storage using `volumeClaimTemplates` in the StatefulSet so each replica receives a PersistentVolumeClaim whose lifecycle is decoupled from Pod scheduling ([Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#introduction)). Also check the StorageClass `volumeBindingMode`, reclaim policy, and access mode (`ReadWriteOnce` or `ReadWriteOncePod` where supported).

</details>

<details>
<summary>Question 7: A Pod is stuck in <code>ContainerCreating</code> after adding a non-optional Secret volume. The Secret exists, but one key named in <code>secret.items</code> is misspelled. How do you diagnose it, and what are your two repair options?</summary>

Inspect events with `kubectl describe pod POD_NAME -n NAMESPACE` (syntax) to see the `FailedMount` event naming the missing Secret key. Because `spec.volumes` on an existing Pod is immutable, you have two valid fixes ([Pods: Pod update and replacement](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/#pod-update-and-replacement)): (1) add the expected key to the existing Secret so kubelet succeeds on retry without replacing the Pod, or (2) fix the key name in the Pod manifest and delete and recreate the Pod.

</details>

## Hands-On Exercise

Practice every core volume pattern on an isolated Kubernetes {{exam-version cka}} kind cluster: multi-container `emptyDir` sharing and restart survival, a four-source `projected` volume, NGINX directory mount vs `subPath` update behavior, read-only `hostPath` (`Directory` and `FileOrCreate`), `FailedMount` diagnosis and `optional: true`, plus three quick CKA practice drills.

### Setup

Run this lab in a dedicated Bash 4+ terminal with Docker, `kind` (tested with `v0.33.0`), `kubectl` (client minor `1.36`–`1.38`), and `mktemp` available. Setup checks every required tool before creating any folder or variable, creates a private `/tmp/cka-vollab.XXXXXXXX` directory and its own kind cluster (`v1.37.0` pinned by digest) using a private kubeconfig, and opens the tasks only after its final check prints `Setup ready`. Every task command uses the `vollab` helper or `${VOLLAB_DIR:?run Setup first}`, so copying any line alone into a new terminal refuses cleanly and touches nothing you own.

```bash
vollab() {
  [[ ${VOLLAB_READY:-} == true && ${VOLLAB_DIR:-} =~ ^/tmp/cka-vollab\.[A-Za-z0-9]{8}$ && -f $VOLLAB_DIR/kubeconfig ]] || {
    echo "Setup is not ready; run the Setup block first and wait for 'Setup ready'." >&2
    return 1
  }
  KUBECONFIG="$VOLLAB_DIR/kubeconfig" KUBECACHEDIR="$VOLLAB_DIR/cache" \
    command kubectl --namespace volume-lab "$@"
}

vollab_must_fail() {
  local expected=$1 out
  shift
  if out=$("$@" 2>&1); then
    printf 'UNEXPECTED: command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$expected"* ]]; then
    printf 'UNEXPECTED: command failed without "%s":\n%s\n' "$expected" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}

vollab_setup() {
  local minor clusters dir cluster
  if [[ -n ${VOLLAB_CREATED:-} || -n ${VOLLAB_READY:-} || -n ${VOLLAB_DIR:-} || -n ${VOLLAB_CLUSTER:-} || -n ${VOLLAB_DOCKER_ID:-} ]]; then
    echo "This shell already records lab state (${VOLLAB_CLUSTER:-unknown}); run the Cleanup block first." >&2
    return 1
  fi
  for tool in kind kubectl docker mktemp; do
    command -v "$tool" >/dev/null 2>&1 || { echo "Missing required tool: $tool" >&2; return 1; }
  done
  kind version >/dev/null 2>&1 || { echo "kind did not respond; check your kind installation." >&2; return 1; }
  minor=$(command kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
  if [[ -z $minor || $minor -lt 36 || $minor -gt 38 ]]; then
    echo "kubectl client minor '${minor:-unknown}' is outside 1.36-1.38; install a compatible kubectl first." >&2
    return 1
  fi
  if ! docker info >/dev/null 2>&1; then
    echo "Docker daemon is not reachable; start Docker first." >&2
    return 1
  fi
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters 2>/dev/null); then
    echo "Cannot list kind clusters on this Docker daemon; check Docker and kind." >&2
    return 1
  fi
  if ! VOLLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $VOLLAB_DOCKER_ID ]]; then
    echo "Docker reported no daemon ID; Cleanup needs it to verify the daemon." >&2
    unset VOLLAB_DOCKER_ID
    return 1
  fi
  dir=$(mktemp -d /tmp/cka-vollab.XXXXXXXX) || { echo "Cannot create a private folder in /tmp." >&2; unset VOLLAB_DOCKER_ID; return 1; }
  cluster=cka-vollab-$(printf %s "${dir##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  if grep -qx -- "$cluster" <<<"$clusters"; then
    rmdir -- "$dir" 2>/dev/null || true
    unset VOLLAB_DOCKER_ID
    echo "Cluster name $cluster already exists; run vollab_setup again for a fresh name." >&2
    return 1
  fi
  VOLLAB_DIR=$dir
  VOLLAB_CLUSTER=$cluster
  mkdir -p -- "${VOLLAB_DIR:?run Setup first}/files" || { rmdir -- "$VOLLAB_DIR" 2>/dev/null || true; unset VOLLAB_DIR VOLLAB_CLUSTER VOLLAB_DOCKER_ID; return 1; }
  printf '%s\n' "$VOLLAB_DOCKER_ID" > "$VOLLAB_DIR/docker-id" || { rmdir -- "$VOLLAB_DIR/files" "$VOLLAB_DIR" 2>/dev/null || true; unset VOLLAB_DIR VOLLAB_CLUSTER VOLLAB_DOCKER_ID; return 1; }
  printf 'VOLLAB_DIR=%s\nVOLLAB_CLUSTER=%s\nVOLLAB_DOCKER_ID=%s\n' "$VOLLAB_DIR" "$VOLLAB_CLUSTER" "$VOLLAB_DOCKER_ID"
  VOLLAB_CREATED=true
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster \
    --name "${VOLLAB_CLUSTER:?run Setup first}" \
    --kubeconfig "${VOLLAB_DIR:?run Setup first}/kubeconfig" \
    --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 || {
      echo "Cluster creation failed; run the Cleanup block below, then retry Setup." >&2
      return 1
    }
  KUBECONFIG="$VOLLAB_DIR/kubeconfig" KUBECACHEDIR="$VOLLAB_DIR/cache" \
    command kubectl create namespace volume-lab &&
  KUBECONFIG="$VOLLAB_DIR/kubeconfig" KUBECACHEDIR="$VOLLAB_DIR/cache" \
    command kubectl --namespace volume-lab wait --for=create serviceaccount/default --timeout=60s --request-timeout=5s &&
  KUBECONFIG="$VOLLAB_DIR/kubeconfig" KUBECACHEDIR="$VOLLAB_DIR/cache" \
    command kubectl version | grep -Fx "Server Version: v1.37.0" || {
      echo "Cluster verification failed; run the Cleanup block below, then retry Setup." >&2
      return 1
    }
  VOLLAB_READY=true
  echo "Setup ready: $VOLLAB_CLUSTER in $VOLLAB_DIR"
}

vollab_setup
```

**Recovery from a failed Setup.** If Setup stopped *before* printing `VOLLAB_DIR=...` (for example, `kind` missing, `kubectl` out of skew, or Docker stopped), nothing was created and no lab variable was set: fix the tool or daemon and run `vollab_setup` again. If Setup printed `VOLLAB_DIR=...` and then failed during `kind create cluster` or cluster verification, `VOLLAB_READY` stays unset (so tasks refuse to run) while `VOLLAB_CREATED=true` authorizes Cleanup: run the [Cleanup](#cleanup) block below, resolve the cause, and run Setup again. Setup waits up to 60 seconds for the namespace's `default` ServiceAccount because the [ServiceAccount controller](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-controller) creates it asynchronously after namespace creation and [Pod admission](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-admission-controller) rejects Pods until it exists.

### Task 1: Share an `emptyDir` Between Containers and Prove Restart Survival

**Goal:** In namespace `volume-lab`, create a Pod named `log-processor` with two `busybox:1.36` containers (`writer` and `reader`) sharing an `emptyDir` volume named `log-volume` with `sizeLimit: 50Mi` mounted at `/logs`. Mount `/logs` read-write in `writer` and `readOnly: true` in `reader`. Have `writer` write lines into `/logs/app.log` (handling `SIGTERM` cleanly so restarts are fast), and have `reader` wait until `/logs/app.log` exists before tailing it. Wait until the Pod is `Ready`, then run the Check to verify shared writes, read-only enforcement on `reader`, and survival of data across a `writer` container restart.

<details>
<summary>Hint</summary>

Define one volume under `spec.volumes` (`name: log-volume`, `emptyDir: { sizeLimit: 50Mi }`) and mount it at `/logs` in both containers with `readOnly: true` only on `reader`. Avoid a fixed `sleep 10` in `reader`; loop with `while [ ! -f /logs/app.log ]; do sleep 1; done` before `tail -f /logs/app.log`.

</details>

<details>
<summary>Solution</summary>

```bash
cat <<'EOF' > "${VOLLAB_DIR:?run Setup first}/files/task1-log-processor.yaml" &&
apiVersion: v1
kind: Pod
metadata:
  name: log-processor
spec:
  containers:
  - name: writer
    image: busybox:1.36
    command:
    - sh
    - -c
    - |
      trap 'exit 0' TERM
      i=0
      while true; do
        printf 'entry-%s\n' "$i" >> /logs/app.log
        i=$((i + 1))
        sleep 5
      done
    volumeMounts:
    - name: log-volume
      mountPath: /logs
  - name: reader
    image: busybox:1.36
    command:
    - sh
    - -c
    - |
      while [ ! -f /logs/app.log ]; do sleep 1; done
      tail -f /logs/app.log
    volumeMounts:
    - name: log-volume
      mountPath: /logs
      readOnly: true
  volumes:
  - name: log-volume
    emptyDir:
      sizeLimit: 50Mi
EOF
vollab apply -f "${VOLLAB_DIR:?run Setup first}/files/task1-log-processor.yaml" &&
vollab wait --for=condition=Ready pod/log-processor --timeout=180s
```

</details>

**Check Task 1:** Confirms `sizeLimit: 50Mi`, read-only enforcement on `reader`, cross-container visibility of a unique marker, and survival of that marker after restarting `writer` while the Pod UID stays unchanged.

```bash
check_task1() {
  local size_limit reader_ro uid_before uid_after restarts_before restarts_after marker i
  size_limit=$(vollab get pod log-processor -o jsonpath='{.spec.volumes[?(@.name=="log-volume")].emptyDir.sizeLimit}') && [[ $size_limit == 50Mi ]] || {
    echo "FAIL: log-processor must define emptyDir volume 'log-volume' with sizeLimit 50Mi (got '${size_limit:-missing}')." >&2; return 1
  }
  reader_ro=$(vollab get pod log-processor -o jsonpath='{.spec.containers[?(@.name=="reader")].volumeMounts[?(@.name=="log-volume")].readOnly}') && [[ $reader_ro == true ]] || {
    echo "FAIL: reader must mount log-volume with readOnly: true (got '${reader_ro:-false}')." >&2; return 1
  }
  vollab wait --for=condition=Ready pod/log-processor --timeout=60s >/dev/null || { echo "FAIL: log-processor is not Ready." >&2; return 1; }
  marker="CKA41-MARKER-$(date +%s)"
  vollab exec log-processor -c writer -- sh -ec 'printf "%s\n" "$1" >> /logs/app.log' sh "$marker" || { echo "FAIL: writer could not append to /logs/app.log." >&2; return 1; }
  vollab exec log-processor -c reader -- grep -Fxq -- "$marker" /logs/app.log || { echo "FAIL: reader did not see writer marker in /logs/app.log." >&2; return 1; }
  vollab_must_fail "Read-only file system" vollab exec log-processor -c reader -- sh -c 'touch /logs/should-fail' || { echo "FAIL: reader write was not blocked as read-only." >&2; return 1; }
  uid_before=$(vollab get pod log-processor -o jsonpath='{.metadata.uid}') && [[ -n $uid_before ]] || return 1
  restarts_before=$(vollab get pod log-processor -o jsonpath='{.status.containerStatuses[?(@.name=="writer")].restartCount}') && [[ $restarts_before =~ ^[0-9]+$ ]] || return 1
  vollab exec log-processor -c writer -- kill 1 || { echo "FAIL: could not signal writer PID 1." >&2; return 1; }
  restarts_after=$restarts_before
  for ((i=0; i<45; i++)); do
    restarts_after=$(vollab get pod log-processor -o jsonpath='{.status.containerStatuses[?(@.name=="writer")].restartCount}') || return 1
    if [[ $restarts_after =~ ^[0-9]+$ && $restarts_after -gt $restarts_before ]]; then break; fi
    sleep 1
  done
  [[ $restarts_after -gt $restarts_before ]] || { echo "FAIL: writer restartCount did not increase." >&2; return 1; }
  vollab wait --for=condition=Ready pod/log-processor --timeout=60s >/dev/null || { echo "FAIL: log-processor did not return to Ready after writer restart." >&2; return 1; }
  uid_after=$(vollab get pod log-processor -o jsonpath='{.metadata.uid}') && [[ $uid_after == "$uid_before" ]] || { echo "FAIL: Pod UID changed ($uid_before -> $uid_after)." >&2; return 1; }
  vollab exec log-processor -c reader -- grep -Fxq -- "$marker" /logs/app.log || { echo "FAIL: marker disappeared after writer restart." >&2; return 1; }
  echo "PASS: Task 1 verified (same Pod UID $uid_after, writer restarts $restarts_before->$restarts_after, marker survived)."
}
check_task1
```

### Task 2: Combine Four Sources in a Single Projected Volume

**Goal:** In namespace `volume-lab`:
1. Create ConfigMap `app-config` with key `app.properties` set to `mode=production`.
2. Create Secret `app-secrets` with key `password` set to `example-lab-pass` (a non-real lab placeholder).
3. Create Pod `projected-demo` (`busybox:1.36`, container name `app`, labels `app=demo` and `tier=backend`, CPU limit `200m`) mounting a single `projected` volume named `all-config` at `/etc/config` (`readOnly: true`, `defaultMode: 0400`) combining:
   - ConfigMap `app-config` key `app.properties` -> `app.conf`
   - Secret `app-secrets` key `password` -> `credentials/password`
   - Downward API `metadata.labels` -> `labels` and container `app` `limits.cpu` (`divisor: 1m`) -> `cpu-limit`
   - `serviceAccountToken` -> `token` (`expirationSeconds: 3600`, `audience: api`)

<details>
<summary>Hint</summary>

Inside `projected.sources`, Secret sources use `name: app-secrets` (not `secretName`), and `defaultMode: 0400` sits directly under `projected:`. Set `divisor: 1m` on `resourceFieldRef` so `200m` renders as `200`.

</details>

<details>
<summary>Solution</summary>

```bash
vollab create configmap app-config --from-literal=app.properties=mode=production &&
vollab create secret generic app-secrets --from-literal=password=example-lab-pass &&
cat <<'EOF' > "${VOLLAB_DIR:?run Setup first}/files/task2-projected.yaml" &&
apiVersion: v1
kind: Pod
metadata:
  name: projected-demo
  labels:
    app: demo
    tier: backend
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ['sh', '-c', 'sleep 3600']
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
          name: app-config
          items:
          - key: app.properties
            path: app.conf
      - secret:
          name: app-secrets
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
EOF
vollab apply -f "${VOLLAB_DIR:?run Setup first}/files/task2-projected.yaml" &&
vollab wait --for=condition=Ready pod/projected-demo --timeout=180s
```

</details>

**Check Task 2:** Verifies the projected volume definition, `0400` target permissions (dereferencing symlinks with `ls -lL`), ConfigMap/Secret/Downward API values, and the projected token's `api` audience claim.

```bash
check_task2() {
  local has_proj mode app_conf pw labels cpu_lim payload pad
  has_proj=$(vollab get pod projected-demo -o jsonpath='{.spec.volumes[?(@.name=="all-config")].projected.sources[*]}') && [[ -n $has_proj ]] || {
    echo "FAIL: projected-demo must mount projected volume 'all-config'." >&2; return 1
  }
  vollab wait --for=condition=Ready pod/projected-demo --timeout=60s >/dev/null || { echo "FAIL: projected-demo is not Ready." >&2; return 1; }
  app_conf=$(vollab exec projected-demo -c app -- cat /etc/config/app.conf) && [[ $app_conf == "mode=production" ]] || {
    echo "FAIL: /etc/config/app.conf expected 'mode=production' (got '${app_conf:-missing}')." >&2; return 1
  }
  pw=$(vollab exec projected-demo -c app -- cat /etc/config/credentials/password) && [[ $pw == "example-lab-pass" ]] || {
    echo "FAIL: /etc/config/credentials/password did not match Secret value." >&2; return 1
  }
  mode=$(vollab exec projected-demo -c app -- ls -lL /etc/config/credentials/password | awk '{print $1}') && [[ $mode == -r--------* ]] || {
    echo "FAIL: /etc/config/credentials/password target mode expected -r-------- (got '${mode:-missing}')." >&2; return 1
  }
  labels=$(vollab exec projected-demo -c app -- cat /etc/config/labels) && grep -Fxq 'app="demo"' <<<"$labels" && grep -Fxq 'tier="backend"' <<<"$labels" || {
    echo "FAIL: /etc/config/labels missing expected labels." >&2; return 1
  }
  cpu_lim=$(vollab exec projected-demo -c app -- cat /etc/config/cpu-limit) && [[ $cpu_lim == 200 ]] || {
    echo "FAIL: /etc/config/cpu-limit expected '200' (got '${cpu_lim:-missing}')." >&2; return 1
  }
  payload=$(vollab exec projected-demo -c app -- sh -ec 'cut -d. -f2 /etc/config/token' | tr '_-' '/+') && [[ -n $payload ]] || {
    echo "FAIL: /etc/config/token missing or not a JWT." >&2; return 1
  }
  pad=$(( (4 - ${#payload} % 4) % 4 ))
  printf '%s%*s' "$payload" "$pad" "" | tr ' ' '=' | base64 -d 2>/dev/null | grep -q '"aud":\["api"\]' || {
    echo "FAIL: projected token payload does not contain audience \"api\"." >&2; return 1
  }
  echo "PASS: Task 2 verified (projected ConfigMap, 0400 Secret, Downward API labels/cpu=200m, and api-audience token)."
}
check_task2
```

### Task 3: Compare Full Directory ConfigMap Mount vs `subPath` Mount on NGINX

**Goal:**
1. Create ConfigMap `nginx-site` with key `default.conf` serving HTTP 200 `v1-config\n` on port 80.
2. Create two `nginx:1.27-alpine` Pods:
   - `nginx-dir`: mounts ConfigMap `nginx-site` as a full directory at `/etc/nginx/conf.d` (`readOnly: true`, no `subPath`).
   - `nginx-subpath`: mounts key `default.conf` at `/etc/nginx/conf.d/default.conf` with `subPath: default.conf` (`readOnly: true`).
3. Confirm both Pods serve `v1-config`, then update ConfigMap `nginx-site` so `default.conf` serves `v2-config\n`.
4. Wait until `/etc/nginx/conf.d/default.conf` inside `nginx-dir` shows `v2-config`, observe that NGINX still serves `v1-config` until reloaded, run `nginx -s reload` inside `nginx-dir`, and verify that `nginx-dir` serves `v2-config` while `nginx-subpath` still has `v1-config` on disk and over HTTP.

<details>
<summary>Hint</summary>

A bare `server { ... }` block belongs in `/etc/nginx/conf.d/default.conf`, not `/etc/nginx/nginx.conf` (which expects top-level `events` and `http` blocks). After patching `nginx-site`, poll `/etc/nginx/conf.d/default.conf` in `nginx-dir` until `v2-config` appears (kubelet updates directory mounts asynchronously), then run `vollab exec nginx-dir -- nginx -s reload`.

</details>

<details>
<summary>Solution</summary>

```bash
cat <<'EOF' > "${VOLLAB_DIR:?run Setup first}/files/task3-nginx.yaml" &&
apiVersion: v1
kind: ConfigMap
metadata:
  name: nginx-site
data:
  default.conf: |
    server {
      listen 80;
      location / {
        return 200 "v1-config\n";
      }
    }
---
apiVersion: v1
kind: Pod
metadata:
  name: nginx-dir
spec:
  containers:
  - name: nginx
    image: nginx:1.27-alpine
    volumeMounts:
    - name: conf
      mountPath: /etc/nginx/conf.d
      readOnly: true
  volumes:
  - name: conf
    configMap:
      name: nginx-site
---
apiVersion: v1
kind: Pod
metadata:
  name: nginx-subpath
spec:
  containers:
  - name: nginx
    image: nginx:1.27-alpine
    volumeMounts:
    - name: conf
      mountPath: /etc/nginx/conf.d/default.conf
      subPath: default.conf
      readOnly: true
  volumes:
  - name: conf
    configMap:
      name: nginx-site
EOF
vollab apply -f "${VOLLAB_DIR:?run Setup first}/files/task3-nginx.yaml" &&
vollab wait --for=condition=Ready pod/nginx-dir pod/nginx-subpath --timeout=180s &&
[[ $(vollab exec nginx-dir -- wget -q -T 5 -O - http://127.0.0.1/) == "v1-config" ]] &&
[[ $(vollab exec nginx-subpath -- wget -q -T 5 -O - http://127.0.0.1/) == "v1-config" ]] &&
vollab patch configmap nginx-site --type=merge -p '{"data":{"default.conf":"server {\n  listen 80;\n  location / {\n    return 200 \"v2-config\\n\";\n  }\n}\n"}}' &&
synced=false &&
for ((i=0; i<60; i++)); do
  if vollab exec nginx-dir -- grep -q "v2-config" /etc/nginx/conf.d/default.conf; then synced=true; break; fi
  sleep 2
done &&
[[ $synced == true ]] &&
[[ $(vollab exec nginx-dir -- wget -q -T 5 -O - http://127.0.0.1/) == "v1-config" ]] &&
vollab exec nginx-dir -- nginx -s reload &&
reloaded=false &&
for ((i=0; i<15; i++)); do
  if [[ $(vollab exec nginx-dir -- wget -q -T 5 -O - http://127.0.0.1/) == "v2-config" ]]; then reloaded=true; break; fi
  sleep 1
done &&
[[ $reloaded == true ]]
```

</details>

**Check Task 3:** Confirms the mount shapes of both Pods, verifies `nginx-dir` updated on disk and serves `v2-config`, and confirms `nginx-subpath` remains at `v1-config` both on disk and over HTTP.

```bash
check_task3() {
  local dir_sub sub_sub dir_http sub_http
  vollab wait --for=condition=Ready pod/nginx-dir pod/nginx-subpath --timeout=60s >/dev/null || {
    echo "FAIL: both nginx-dir and nginx-subpath must be Ready." >&2; return 1
  }
  dir_sub=$(vollab get pod nginx-dir -o jsonpath='{.spec.containers[0].volumeMounts[?(@.mountPath=="/etc/nginx/conf.d")].subPath}') || return 1
  [[ -z $dir_sub ]] || { echo "FAIL: nginx-dir must not use subPath." >&2; return 1; }
  sub_sub=$(vollab get pod nginx-subpath -o jsonpath='{.spec.containers[0].volumeMounts[?(@.mountPath=="/etc/nginx/conf.d/default.conf")].subPath}') || return 1
  [[ $sub_sub == default.conf ]] || { echo "FAIL: nginx-subpath must mount /etc/nginx/conf.d/default.conf with subPath 'default.conf'." >&2; return 1; }
  vollab exec nginx-dir -- grep -q "v2-config" /etc/nginx/conf.d/default.conf || { echo "FAIL: nginx-dir file has not synced to v2-config." >&2; return 1; }
  dir_http=$(vollab exec nginx-dir -- wget -q -T 5 -O - http://127.0.0.1/) && [[ $dir_http == "v2-config" ]] || {
    echo "FAIL: nginx-dir HTTP expected 'v2-config' after reload (got '${dir_http:-error}')." >&2; return 1
  }
  vollab exec nginx-subpath -- grep -q "v1-config" /etc/nginx/conf.d/default.conf || { echo "FAIL: nginx-subpath file did not stay at v1-config." >&2; return 1; }
  sub_http=$(vollab exec nginx-subpath -- wget -q -T 5 -O - http://127.0.0.1/) && [[ $sub_http == "v1-config" ]] || {
    echo "FAIL: nginx-subpath HTTP expected 'v1-config' (got '${sub_http:-error}')." >&2; return 1
  }
  echo "PASS: Task 3 verified (nginx-dir synced and reloaded to v2-config; nginx-subpath stayed at v1-config)."
}
check_task3
```

### Task 4: Read-Only `hostPath` Log Access and `FileOrCreate` Parent-Directory Check

**Goal:**
1. Create Pod `host-logs` (`busybox:1.36`) mounting the node's `/var/log/pods` and `/var/log/containers` directories with `type: Directory` and `readOnly: true` at the same paths inside the container. Verify that a symlink in `/var/log/containers` resolves to a readable log file under `/var/log/pods`, and that writing to `/var/log/pods` is rejected.
2. Create Pod `bad-hostpath` (`busybox:1.36`) mounting `/tmp/nonexistent-cka41/state.txt` with `type: FileOrCreate` (whose parent directory does not exist on the kind node) and wait until kubelet emits a `FailedMount` event for that Pod's UID.

<details>
<summary>Hint</summary>

In `host-logs`, declare two `hostPath` volumes (`type: Directory`), one for `/var/log/pods` and one for `/var/log/containers`, both mounted `readOnly: true`. In `bad-hostpath`, use `hostPath: { path: /tmp/nonexistent-cka41/state.txt, type: FileOrCreate }`, then query events filtered by `involvedObject.uid=<POD_UID>,reason=FailedMount`.

</details>

<details>
<summary>Solution</summary>

```bash
cat <<'EOF' > "${VOLLAB_DIR:?run Setup first}/files/task4-hostpath.yaml" &&
apiVersion: v1
kind: Pod
metadata:
  name: host-logs
spec:
  containers:
  - name: reader
    image: busybox:1.36
    command: ['sh', '-c', 'sleep 3600']
    volumeMounts:
    - name: pods-logs
      mountPath: /var/log/pods
      readOnly: true
    - name: container-logs
      mountPath: /var/log/containers
      readOnly: true
  volumes:
  - name: pods-logs
    hostPath:
      path: /var/log/pods
      type: Directory
  - name: container-logs
    hostPath:
      path: /var/log/containers
      type: Directory
---
apiVersion: v1
kind: Pod
metadata:
  name: bad-hostpath
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ['sh', '-c', 'sleep 3600']
    volumeMounts:
    - name: missing-parent
      mountPath: /state.txt
  volumes:
  - name: missing-parent
    hostPath:
      path: /tmp/nonexistent-cka41/state.txt
      type: FileOrCreate
EOF
vollab apply -f "${VOLLAB_DIR:?run Setup first}/files/task4-hostpath.yaml" &&
vollab wait --for=condition=Ready pod/host-logs --timeout=180s &&
bad_uid=$(vollab get pod bad-hostpath -o jsonpath='{.metadata.uid}') && [[ -n $bad_uid ]] &&
saw_event=false &&
for ((i=0; i<30; i++)); do
  ev=$(vollab get events --field-selector "involvedObject.uid=$bad_uid,reason=FailedMount" -o jsonpath='{.items[*].message}') || break
  if [[ $ev == *"/tmp/nonexistent-cka41/state.txt"* ]]; then saw_event=true; break; fi
  sleep 2
done &&
[[ $saw_event == true ]]
```

</details>

**Check Task 4:** Verifies `host-logs` follows a real `/var/log/containers/*.log` symlink into `/var/log/pods` read-only, confirms `bad-hostpath` recorded a `FailedMount` event on its UID for `FileOrCreate` with a missing parent directory, and then deletes `bad-hostpath`.

```bash
check_task4() {
  local pods_type cont_type pods_ro cont_ro bad_type bad_uid ev
  vollab wait --for=condition=Ready pod/host-logs --timeout=60s >/dev/null || { echo "FAIL: host-logs must be Ready." >&2; return 1; }
  pods_type=$(vollab get pod host-logs -o jsonpath='{.spec.volumes[?(@.hostPath.path=="/var/log/pods")].hostPath.type}') && [[ $pods_type == Directory ]] || {
    echo "FAIL: host-logs must mount /var/log/pods with type Directory." >&2; return 1
  }
  cont_type=$(vollab get pod host-logs -o jsonpath='{.spec.volumes[?(@.hostPath.path=="/var/log/containers")].hostPath.type}') && [[ $cont_type == Directory ]] || {
    echo "FAIL: host-logs must mount /var/log/containers with type Directory." >&2; return 1
  }
  pods_ro=$(vollab get pod host-logs -o jsonpath='{.spec.containers[0].volumeMounts[?(@.mountPath=="/var/log/pods")].readOnly}') && [[ $pods_ro == true ]] || {
    echo "FAIL: /var/log/pods mount must be readOnly: true." >&2; return 1
  }
  cont_ro=$(vollab get pod host-logs -o jsonpath='{.spec.containers[0].volumeMounts[?(@.mountPath=="/var/log/containers")].readOnly}') && [[ $cont_ro == true ]] || {
    echo "FAIL: /var/log/containers mount must be readOnly: true." >&2; return 1
  }
  vollab exec host-logs -- sh -ec '
    link=$(find /var/log/containers -maxdepth 1 -type l -name "*.log" | head -n 1)
    test -n "$link"
    target=$(readlink "$link")
    case "$target" in /var/log/pods/*) ;; *) echo "unexpected target: $target" >&2; exit 1 ;; esac
    test -r "$link"
  ' || { echo "FAIL: could not resolve a readable /var/log/containers symlink into /var/log/pods." >&2; return 1; }
  vollab_must_fail "Read-only file system" vollab exec host-logs -- sh -c 'touch /var/log/pods/should-fail' || return 1
  bad_type=$(vollab get pod bad-hostpath -o jsonpath='{.spec.volumes[0].hostPath.type}') && [[ $bad_type == FileOrCreate ]] || {
    echo "FAIL: bad-hostpath must use hostPath type FileOrCreate." >&2; return 1
  }
  bad_uid=$(vollab get pod bad-hostpath -o jsonpath='{.metadata.uid}') && [[ -n $bad_uid ]] || return 1
  ev=$(vollab get events --field-selector "involvedObject.uid=$bad_uid,reason=FailedMount" -o jsonpath='{.items[*].message}') || return 1
  [[ $ev == *"/tmp/nonexistent-cka41/state.txt"* ]] || { echo "FAIL: missing FailedMount event for bad-hostpath." >&2; return 1; }
  vollab delete pod bad-hostpath --wait=false >/dev/null || return 1
  echo "PASS: Task 4 verified (read-only hostPath log symlinks resolved; FileOrCreate missing-parent FailedMount observed)."
}
check_task4
```

### Task 5: Fix a Missing Required Secret Key Without Replacing the Pod, and Contrast `optional: true`

**Goal:**
1. Create Secret `db-creds` with only key `db_pass=initial-placeholder`.
2. Create Pod `secret-check` (`busybox:1.36`) mounting Secret `db-creds` at `/etc/secret` (`readOnly: true`) with `items: [{ key: password, path: pw }]` (required key `password` is missing).
3. Wait for a `FailedMount` event on `secret-check`'s UID mentioning `password`, record `secret-check`'s UID, and unblock the **same** Pod by adding key `password=repaired-lab-pass` to Secret `db-creds` (without deleting or replacing `secret-check`).
4. Create Pod `optional-cm-demo` (`busybox:1.36`) mounting a non-existent ConfigMap `not-created-yet` at `/etc/opt-config` with `optional: true`, and verify it starts `Ready` with an empty `/etc/opt-config` directory.

<details>
<summary>Hint</summary>

Use `vollab patch secret db-creds --type=merge -p '{"stringData":{"password":"repaired-lab-pass"}}'` to add the missing key in place. Because `spec.volumes` on a Pod is immutable, patching the Secret unblocks the existing Pod without changing its UID.

</details>

<details>
<summary>Solution</summary>

```bash
vollab create secret generic db-creds --from-literal=db_pass=initial-placeholder &&
cat <<'EOF' > "${VOLLAB_DIR:?run Setup first}/files/task5-secrets.yaml" &&
apiVersion: v1
kind: Pod
metadata:
  name: secret-check
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ['sh', '-c', 'sleep 3600']
    volumeMounts:
    - name: db
      mountPath: /etc/secret
      readOnly: true
  volumes:
  - name: db
    secret:
      secretName: db-creds
      items:
      - key: password
        path: pw
---
apiVersion: v1
kind: Pod
metadata:
  name: optional-cm-demo
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ['sh', '-c', 'sleep 3600']
    volumeMounts:
    - name: opt
      mountPath: /etc/opt-config
      readOnly: true
  volumes:
  - name: opt
    configMap:
      name: not-created-yet
      optional: true
EOF
vollab apply -f "${VOLLAB_DIR:?run Setup first}/files/task5-secrets.yaml" &&
vollab wait --for=condition=Ready pod/optional-cm-demo --timeout=180s &&
sec_uid_before=$(vollab get pod secret-check -o jsonpath='{.metadata.uid}') && [[ -n $sec_uid_before ]] &&
saw_missing=false &&
for ((i=0; i<30; i++)); do
  ev=$(vollab get events --field-selector "involvedObject.uid=$sec_uid_before,reason=FailedMount" -o jsonpath='{.items[*].message}') || break
  if [[ $ev == *"password"* ]]; then saw_missing=true; break; fi
  sleep 2
done &&
[[ $saw_missing == true ]] &&
vollab patch secret db-creds --type=merge -p '{"stringData":{"password":"repaired-lab-pass"}}' &&
vollab wait --for=condition=Ready pod/secret-check --timeout=180s
```

</details>

**Check Task 5:** Verifies `secret-check` is `Ready` with `/etc/secret/pw` equal to `repaired-lab-pass` and `db-creds` holding both keys (and if `sec_uid_before` was recorded, confirms the Pod UID never changed), and verifies `optional-cm-demo` is `Ready` with `optional: true` and zero projected keys under `/etc/opt-config/..data` while `not-created-yet` does not exist.

```bash
check_task5() {
  local pw sec_uid_now db_pass_b64 opt_flag cm_exists opt_files
  vollab wait --for=condition=Ready pod/secret-check pod/optional-cm-demo --timeout=60s >/dev/null || {
    echo "FAIL: both secret-check and optional-cm-demo must be Ready." >&2; return 1
  }
  pw=$(vollab exec secret-check -- cat /etc/secret/pw) && [[ $pw == "repaired-lab-pass" ]] || {
    echo "FAIL: /etc/secret/pw expected 'repaired-lab-pass' (got '${pw:-missing}')." >&2; return 1
  }
  db_pass_b64=$(vollab get secret db-creds -o jsonpath='{.data.db_pass}') && [[ -n $db_pass_b64 ]] || {
    echo "FAIL: db-creds must retain its original db_pass key." >&2; return 1
  }
  sec_uid_now=$(vollab get pod secret-check -o jsonpath='{.metadata.uid}') && [[ -n $sec_uid_now ]] || return 1
  if [[ -n ${sec_uid_before:-} && $sec_uid_now != "$sec_uid_before" ]]; then
    echo "FAIL: secret-check was replaced ($sec_uid_before -> $sec_uid_now) instead of unblocked in place." >&2; return 1
  fi
  opt_flag=$(vollab get pod optional-cm-demo -o jsonpath='{.spec.volumes[0].configMap.optional}') && [[ $opt_flag == true ]] || {
    echo "FAIL: optional-cm-demo must set configMap.optional: true." >&2; return 1
  }
  cm_exists=$(vollab get configmap not-created-yet --ignore-not-found -o name) && [[ -z $cm_exists ]] || {
    echo "FAIL: ConfigMap not-created-yet should not exist." >&2; return 1
  }
  opt_files=$(vollab exec optional-cm-demo -- ls -A /etc/opt-config/..data) && [[ -z $opt_files ]] || {
    echo "FAIL: /etc/opt-config/..data expected no projected keys (got '$opt_files')." >&2; return 1
  }
  echo "PASS: Task 5 verified (secret-check unblocked in place on UID $sec_uid_now; optional-cm-demo Ready with empty mount)."
}
check_task5
```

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

Suppose you wanted to add a third container to `log-processor` to monitor `/logs` usage. Remember two Kubernetes rules from this module before editing:

1. Adding a regular container to a running Pod is rejected by the API server because `spec.containers` cannot grow in place—you must replace the Pod, which also deletes the existing `emptyDir` log ([Pods: Pod update and replacement](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/#pod-update-and-replacement)).
2. Because disk-backed `emptyDir.sizeLimit` is enforced asynchronously by kubelet eviction rather than a hard write ceiling, a monitor checking against `50Mi` can observe usage briefly exceed `50Mi` before kubelet evicts the Pod. Keep the monitor's `/logs` mount `readOnly: true` and emit warnings to stdout (collected as container logs) rather than writing back into the filling volume.

### Practice Drills

Lesson advice. Run these three short drills inside the same `volume-lab` cluster to build exam speed on memory-backed `emptyDir`, `emptyDir`-vs-PVC replacement boundaries, and safe manifest generation.

#### Drill 1: Memory-Backed `emptyDir` (`tmpfs`, `64Mi`)

**Goal:** Create Pod `ram-cache` (`busybox:1.36`) with a memory-backed `emptyDir` (`medium: Memory`, `sizeLimit: 64Mi`) mounted at `/cache` and container memory limit `128Mi`, then verify `/cache` is mounted as `tmpfs` capped at `65536k` (`64Mi`).

<details>
<summary>Hint</summary>

Set `emptyDir: { medium: Memory, sizeLimit: 64Mi }` and check `/proc/mounts` inside the container for `tmpfs` and `size=65536k`.

</details>

<details>
<summary>Solution</summary>

```bash
cat <<'EOF' > "${VOLLAB_DIR:?run Setup first}/files/drill1-ram-cache.yaml" &&
apiVersion: v1
kind: Pod
metadata:
  name: ram-cache
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ['sh', '-c', 'sleep 3600']
    resources:
      limits:
        memory: 128Mi
    volumeMounts:
    - name: cache
      mountPath: /cache
  volumes:
  - name: cache
    emptyDir:
      medium: Memory
      sizeLimit: 64Mi
EOF
vollab apply -f "${VOLLAB_DIR:?run Setup first}/files/drill1-ram-cache.yaml" &&
vollab wait --for=condition=Ready pod/ram-cache --timeout=180s
```

</details>

**Check Drill 1:**

```bash
check_drill1() {
  local med lim mount_line
  med=$(vollab get pod ram-cache -o jsonpath='{.spec.volumes[?(@.name=="cache")].emptyDir.medium}') && [[ $med == Memory ]] || {
    echo "FAIL: ram-cache volume 'cache' must set medium: Memory." >&2; return 1
  }
  lim=$(vollab get pod ram-cache -o jsonpath='{.spec.volumes[?(@.name=="cache")].emptyDir.sizeLimit}') && [[ $lim == 64Mi ]] || {
    echo "FAIL: ram-cache volume 'cache' must set sizeLimit: 64Mi." >&2; return 1
  }
  vollab wait --for=condition=Ready pod/ram-cache --timeout=60s >/dev/null || return 1
  mount_line=$(vollab exec ram-cache -- awk '$2 == "/cache" { print $3, $4 }' /proc/mounts) &&
    [[ $mount_line == tmpfs\ *size=65536k* ]] || {
      echo "FAIL: /cache mount expected tmpfs with size=65536k (got '${mount_line:-missing}')." >&2; return 1
    }
  echo "PASS: Drill 1 verified (/cache mounted as tmpfs with size=65536k)."
}
check_drill1
```

#### Drill 2: Compare `emptyDir` Loss vs PVC Survival Across Pod Replacement

**Goal:** Create a `100Mi` `ReadWriteOnce` PersistentVolumeClaim `drill-pvc` and Pod `persist-demo` (`busybox:1.36`) mounting an `emptyDir` at `/scratch` and `drill-pvc` at `/data`. Write a marker file to both paths, delete and recreate `persist-demo` (producing a new Pod UID), and confirm `/scratch/marker` vanished while `/data/marker` survived.

<details>
<summary>Hint</summary>

On kind's default `standard` StorageClass (`WaitForFirstConsumer`), `drill-pvc` stays `Pending` until `persist-demo` is scheduled and then transitions to `Bound`.

</details>

<details>
<summary>Solution</summary>

```bash
cat <<'EOF' > "${VOLLAB_DIR:?run Setup first}/files/drill2-pvc.yaml" &&
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: drill-pvc
spec:
  accessModes:
  - ReadWriteOnce
  resources:
    requests:
      storage: 100Mi
EOF
cat <<'EOF' > "${VOLLAB_DIR:?run Setup first}/files/drill2-pod.yaml" &&
apiVersion: v1
kind: Pod
metadata:
  name: persist-demo
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ['sh', '-c', 'sleep 3600']
    volumeMounts:
    - name: scratch
      mountPath: /scratch
    - name: durable
      mountPath: /data
  volumes:
  - name: scratch
    emptyDir: {}
  - name: durable
    persistentVolumeClaim:
      claimName: drill-pvc
EOF
vollab apply -f "${VOLLAB_DIR:?run Setup first}/files/drill2-pvc.yaml" &&
vollab apply -f "${VOLLAB_DIR:?run Setup first}/files/drill2-pod.yaml" &&
vollab wait --for=condition=Ready pod/persist-demo --timeout=180s &&
drill2_uid1=$(vollab get pod persist-demo -o jsonpath='{.metadata.uid}') && [[ -n $drill2_uid1 ]] &&
vollab exec persist-demo -- sh -ec 'printf "%s\n" "$1" > /scratch/marker && printf "%s\n" "$1" > /data/marker' sh "$drill2_uid1" &&
vollab delete pod persist-demo &&
vollab apply -f "${VOLLAB_DIR:?run Setup first}/files/drill2-pod.yaml" &&
vollab wait --for=condition=Ready pod/persist-demo --timeout=180s
```

</details>

**Check Drill 2:**

```bash
check_drill2() {
  local pvc_phase uid2 data_val
  pvc_phase=$(vollab get pvc drill-pvc -o jsonpath='{.status.phase}') && [[ $pvc_phase == Bound ]] || {
    echo "FAIL: drill-pvc must be Bound (got '${pvc_phase:-missing}')." >&2; return 1
  }
  vollab wait --for=condition=Ready pod/persist-demo --timeout=60s >/dev/null || return 1
  uid2=$(vollab get pod persist-demo -o jsonpath='{.metadata.uid}') && [[ -n $uid2 ]] || return 1
  if [[ -n ${drill2_uid1:-} && $uid2 == "$drill2_uid1" ]]; then
    echo "FAIL: persist-demo was not replaced (UID remained $uid2)." >&2; return 1
  fi
  vollab exec persist-demo -- sh -ec 'test ! -e /scratch/marker' || {
    echo "FAIL: /scratch/marker still exists on emptyDir." >&2; return 1
  }
  data_val=$(vollab exec persist-demo -- cat /data/marker) && [[ -n $data_val && $data_val != "$uid2" ]] || {
    echo "FAIL: /data/marker missing or did not survive from a prior Pod instance." >&2; return 1
  }
  if [[ -n ${drill2_uid1:-} && $data_val != "$drill2_uid1" ]]; then
    echo "FAIL: /data/marker value '$data_val' did not match original UID '$drill2_uid1'." >&2; return 1
  fi
  echo "PASS: Drill 2 verified (emptyDir cleared; PVC marker $data_val survived replacement to Pod UID $uid2)."
}
check_drill2
```

#### Drill 3: Generate a Starting Pod Manifest Safely with `--dry-run=client`

**Goal:** Use `vollab run` with `--dry-run=client -o yaml` to write a Pod skeleton named `cache-preview` (`busybox:1.36`) into `"${VOLLAB_DIR:?run Setup first}/files/drill3-preview.yaml"` without creating any Pod in the cluster.

<details>
<summary>Hint</summary>

Put all `kubectl` flags (`--image`, `--dry-run=client`, `-o yaml`) before `--` when appending a container command.

</details>

<details>
<summary>Solution</summary>

```bash
vollab run cache-preview --image=busybox:1.36 --dry-run=client -o yaml -- sh -c 'sleep 3600' \
  > "${VOLLAB_DIR:?run Setup first}/files/drill3-preview.yaml"
```

</details>

**Check Drill 3:**

```bash
check_drill3() {
  local live
  [[ -s "${VOLLAB_DIR:?run Setup first}/files/drill3-preview.yaml" ]] || {
    echo "FAIL: drill3-preview.yaml is missing or empty." >&2; return 1
  }
  grep -qx '  name: cache-preview' "${VOLLAB_DIR:?run Setup first}/files/drill3-preview.yaml" || {
    echo "FAIL: drill3-preview.yaml does not define Pod cache-preview." >&2; return 1
  }
  live=$(vollab get pod cache-preview --ignore-not-found -o name) && [[ -z $live ]] || {
    echo "FAIL: cache-preview was created in the cluster instead of previewed." >&2; return 1
  }
  echo "PASS: Drill 3 verified (preview YAML written safely; no Pod created)."
}
check_drill3
```

**Success Criteria:**

- [ ] Task 1: `log-processor` shares `/logs` (`emptyDir`, `sizeLimit: 50Mi`), blocks writes from `reader`, and preserves data across a `writer` container restart.
- [ ] Task 2: `projected-demo` serves ConfigMap, `0400` Secret, Downward API (`labels` and `cpu-limit=200`), and `api`-audience `serviceAccountToken` under `/etc/config`.
- [ ] Task 3: `nginx-dir` updates on disk and serves `v2-config` after `nginx -s reload`, while `nginx-subpath` remains at `v1-config`.
- [ ] Task 4: `host-logs` resolves `/var/log/containers/*.log` symlinks into `/var/log/pods` read-only, and `bad-hostpath` demonstrates `FailedMount` for `FileOrCreate` with a missing parent directory.
- [ ] Task 5: `secret-check` is unblocked without Pod replacement by patching `db-creds`, and `optional-cm-demo` starts `Ready` with an empty mount for a missing optional ConfigMap.
- [ ] Drills 1–3: `tmpfs` `sizeLimit` verified, `emptyDir` loss vs PVC survival proven across Pod replacement, and `--dry-run=client` manifest generated without mutating the cluster.

### Cleanup

Remove only what Setup created: this run's kind cluster and its private `/tmp/cka-vollab.XXXXXXXX` directory. Running Cleanup in a new terminal with no active lab state touches nothing. Cleanup derives the cluster name from `VOLLAB_DIR`, verifies that Docker still answers from the daemon ID recorded in `$VOLLAB_DIR/docker-id`, deletes the cluster via `--kubeconfig "$VOLLAB_DIR/kubeconfig"`, confirms `kind get clusters` no longer lists it, and only then removes the run directory.

```bash
vollab_cleanup() {
  local clusters cluster daemon recorded extra
  [[ ${VOLLAB_CREATED:-} == true && ${VOLLAB_DIR:-} =~ ^/tmp/cka-vollab\.[A-Za-z0-9]{8}$ && -d $VOLLAB_DIR && -n ${VOLLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2
    return 1
  }
  cluster=cka-vollab-$(printf %s "${VOLLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  if [[ -n ${VOLLAB_CLUSTER:-} && $VOLLAB_CLUSTER != "$cluster" ]]; then
    echo "VOLLAB_CLUSTER '$VOLLAB_CLUSTER' does not belong to $VOLLAB_DIR (expected '$cluster'); nothing removed." >&2
    return 1
  fi
  if ! recorded=$(<"$VOLLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$VOLLAB_DOCKER_ID" ]]; then
    echo "The daemon record $VOLLAB_DIR/docker-id is missing or differs from VOLLAB_DOCKER_ID; nothing removed." >&2
    return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); switch Docker back to it and run vollab_cleanup again." >&2
    return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster \
    --name "${cluster:?run Cleanup from Setup shell}" \
    --kubeconfig "${VOLLAB_DIR:?run Setup first}/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $VOLLAB_DIR until deletion of $cluster is confirmed." >&2
    return 1
  fi
  if grep -qx -- "$cluster" <<<"$clusters"; then
    echo "kind still lists $cluster; run vollab_cleanup again." >&2
    return 1
  fi
  rm -rf -- "${VOLLAB_DIR:?run Setup first}/cache" "${VOLLAB_DIR:?run Setup first}/files" &&
    rm -f -- "${VOLLAB_DIR:?run Setup first}/kubeconfig" &&
    if ! extra=$(find "$VOLLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
      echo "Cluster is gone, but $VOLLAB_DIR holds extra files (${extra:-unreadable}); move them out and run Cleanup again." >&2
      return 1
    fi &&
    rm -f -- "$VOLLAB_DIR/docker-id" &&
    rmdir -- "$VOLLAB_DIR" || { printf '%s\n' "$recorded" > "$VOLLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $cluster and $VOLLAB_DIR."
  unset VOLLAB_CREATED VOLLAB_READY VOLLAB_CLUSTER VOLLAB_DIR VOLLAB_DOCKER_ID bad_uid saw_event sec_uid_before saw_missing drill2_uid1 synced reloaded
  unset -f vollab vollab_must_fail vollab_setup check_task1 check_task2 check_task3 check_task4 check_task5 check_drill1 check_drill2 check_drill3
}
vollab_cleanup
```

Expected result: `kind` prints `Deleting cluster "cka-vollab-..."`, followed by `Removed kind cluster cka-vollab-<suffix> and /tmp/cka-vollab.<suffix>.` If `kind` reports `failed to update kubeconfig`, remove the stale kubeconfig and lock file with `rm -f -- "${VOLLAB_DIR:?run Setup first}/kubeconfig" "${VOLLAB_DIR:?run Setup first}/kubeconfig.lock"` and run Cleanup again. If you lose the Bash session, recover in a new Bash shell using the `VOLLAB_DIR=...` line Setup printed (or inspect `ls -d /tmp/cka-vollab.*`), read the recorded daemon ID from the run directory itself with `VOLLAB_DOCKER_ID=$(<"$VOLLAB_DIR/docker-id")` (leave alone any directory without a `docker-id` record), set `VOLLAB_CREATED=true`, and run the Cleanup block above. Do this only for a run directory you know this exercise created.

## Learner Check

> On Kubernetes nodes, kubelet writes container logs under `/var/log/pods` by default and creates symlinks under `/var/log/containers` pointing into `/var/log/pods` ([Logging Architecture](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/#log-location-node)).

On a kind cluster, why does mounting only `/var/log/containers` into a log-collector Pod fail to read container logs even when `ls /var/log/containers` lists every symlink, and what should the Pod mount instead?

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
- [Kubernetes v1.37: Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Volume Snapshots](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-snapshots/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Volume Attributes Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-attributes-classes/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Storage Capacity](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-capacity/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Node-specific Volume Limits](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-limits/) <!-- exam-version-literal: example 1.37 -->

## Next Module

Continue to [Module 4.2: PersistentVolumes & PersistentVolumeClaims](../module-4.2-pv-pvc/) to dive deeply into storage classes, claims, access modes, and lifecycle management that survives Pod and node deletion.
