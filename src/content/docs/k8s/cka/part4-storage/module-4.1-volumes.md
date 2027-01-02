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

Hypothetical scenario: a team ships an API that stores active user session files in a Pod's `emptyDir` volume. During testing, they kill the application process to check resilience; the **kubelet** (the node agent that runs containers on each node) restarts the crashed container inside the same Pod, and every session file is still there. Weeks later, a node drain evicts the Pod and the Deployment creates a replacement Pod on another node—and every active session vanishes, because `emptyDir` lives only as long as the Pod stays on its node.

That surprise happens whenever storage is chosen without naming its lifecycle boundary first. Files written inside a container's own filesystem are even shorter-lived: when a container crashes or stops, the container runtime does not keep its writable layer, and kubelet restarts the container from a clean image state, discarding everything the previous process wrote ([Volumes: Why volumes are important](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#why-volumes-are-important)). On top of that, two containers in the same Pod each have an isolated filesystem and cannot share files directly without a shared mount ([Volumes: Why volumes are important](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#why-volumes-are-important)).

Kubernetes **volumes** solve both problems by giving containers a declared directory or file whose lifecycle is separate from any single container ([Volumes: How volumes work](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#how-volumes-work)). Think of four different spaces:

- A **container writable layer** is a desk drawer emptied whenever that container restarts.
- A **Pod-scoped volume** (such as `emptyDir`) is a filing cabinet shared by containers in one Pod: it survives container restarts and disappears when the Pod leaves the node.
- A **`hostPath` volume** is a key to a room on the host machine itself—useful for node-level system agents, but risky for ordinary application Pods.
- A **PersistentVolumeClaim** is a leased storage unit outside the Pod altogether, covered in depth in the next module.

On the CKA exam (Kubernetes {{exam-version cka}}), storage questions often appear inside ordinary Pod troubleshooting: a Pod stuck in `Pending` (`FailedScheduling`) with an unbound PersistentVolumeClaim, a scheduled Pod stuck in `ContainerCreating` (`FailedMount`) from a missing Secret key or bad `hostPath` type, or a running Pod serving stale config through a `subPath` mount.

## Container Filesystems and Pod-Scoped Storage

When a container writes to an ordinary path, it writes to an ephemeral writable layer stacked on top of its read-only image layers ([Volumes: Why volumes are important](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#why-volumes-are-important)). Treat the container image as an immutable package, the writable layer as disposable scratch space for one container run, and a volume as the contract that defines how long data lives.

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

Every volume attachment has two halves in a Pod manifest ([Volumes: How volumes work](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#how-volumes-work)):

1. **`spec.volumes`** declares which storage sources exist for the Pod and gives each one a `name`.
2. **`spec.containers[*].volumeMounts`** declares where each container mounts a named volume (`mountPath`), and whether that container's view is `readOnly: true`.

Kubernetes links the two halves by exact `name`. A Pod can attach multiple volume types at once, and for any volume type attached to a Pod, its data is preserved across container restarts inside that same Pod ([Volumes: How volumes work](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#how-volumes-work)). One volume definition cannot be nested inside another or contain hard links to files in a different volume ([Volumes: How volumes work](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#how-volumes-work)), though a container can mount separate volumes at nested `mountPath` destinations (such as `/etc/app` and `/etc/app/secrets`) or use `subPath` to mount a single file or subdirectory from within one volume ([Volumes: Using subPath](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#using-subpath)).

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

**Pause and predict:** If a writer container stores 200Mi of cache in a shared `emptyDir` and then only the writer container crashes and restarts, what should the reader container see, and why?

<details>
<summary>Reveal the prediction</summary>

The reader still sees the stored files. A container crash does not remove the Pod from the node, so kubelet restarts the container inside the same Pod and the `emptyDir` stays intact ([Volume Types: emptyDir](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)). The data is permanently deleted only when the Pod itself is removed from the node (deletion, eviction, or replacement).

</details>

Kubernetes groups volume types by how they are backed and when they disappear ([Volumes: Types of volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#types-of-volumes)). In the map below, "Pod lifetime" means Kubernetes creates the mounted view when the Pod starts on a node and removes that mount when the Pod is removed, even if the underlying ConfigMap or Secret stays in the API ([Volumes: Pod-lifetime volume types](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#pod-lifetime-volume-types)).

| Volume Type | Mounted Lifetime | Primary Use Case | Data Persistence |
|-------------|------------------|------------------|------------------|
| `emptyDir` | Pod lifetime | Scratch space, inter-container file sharing | Deleted when Pod leaves the node ([`emptyDir`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)) |
| `configMap` | Pod lifetime (read-only) | Non-sensitive configuration files | ConfigMap stays in API; mount removed with Pod ([`configMap`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#configmap)) |
| `secret` | Pod lifetime (read-only; tmpfs on Linux) | Sensitive credentials | Secret stays in API; mount removed with Pod ([`secret`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#secret)) |
| `projected` | Pod lifetime (read-only) | Combine ConfigMap, Secret, Downward API, token, trust bundle, or cert | Depends on each source; mount removed with Pod ([`projected`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/)) |
| `image` | Pod lifetime (read-only) | Mount OCI image or artifact files directly | Read-only image content resolved at Pod startup ([`image`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#image)) |
| `hostPath` | Node filesystem lifetime | Node-level logs or static Pod host config | Persists on that node after Pod removal ([`hostPath`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath)) |
| `persistentVolumeClaim` | PersistentVolume lifetime | Durable workload state | Survives Pod deletion while PVC exists; PV reclaim policy runs when the PVC is deleted ([reclaiming](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#reclaiming)) |

**OCI `image` volumes** are stable and enabled by default since Kubernetes 1.36 (with `subPath`/`subPathExpr` support since 1.33) ([Volume Types: image](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#image)). <!-- exam-version-literal: historical 1.33 1.36 --> They mount immutable read-only artifacts—such as ML weights or static bundles—straight from a container registry according to `pullPolicy` (`Always`, `IfNotPresent`, or `Never`) without baking them into the app image:

```yaml
# Syntax snippet (replace REGISTRY_HOST with your registry):
volumes:
- name: model-data
  image:
    reference: REGISTRY_HOST/ml-models/example:v2
    pullPolicy: IfNotPresent
```

## EmptyDir and Other Ephemeral Volume Choices

An **`emptyDir`** volume is created when a Pod is assigned to a node, starts empty, and lets every container in that Pod read and write the same files—even when each container mounts it at a different path ([Volume Types: emptyDir](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)). Container crashes inside the Pod keep the files intact; removing the Pod from the node deletes them permanently. Because each Pod owns its own `emptyDir`, replicas of a Deployment never share an `emptyDir` with one another.

A common use is the **sidecar** pattern, where a helper container reads logs or artifacts written by the main container:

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

### Disk vs Memory (`tmpfs`) and `sizeLimit`

By default, an `emptyDir` uses whatever storage medium backs the node's kubelet root directory (local disk or SSD) ([Volume Types: emptyDir](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)). Setting `emptyDir.medium: Memory` mounts a RAM-backed **`tmpfs`** filesystem instead. How `sizeLimit` behaves is completely different for the two media:

- **Disk-backed (default medium)**: storage comes from the node's local ephemeral storage pool alongside container logs and writable layers ([Manage Resources: Local ephemeral storage](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#resource-monitoring-for-local-ephemeral-storage)). Setting `sizeLimit` does **not** enforce an instant hard filesystem write error: under default periodic scanning, kubelet checks usage on a schedule and **evicts** the Pod when it exceeds its limit ([Local Ephemeral Storage](https://v1-37.docs.kubernetes.io/docs/concepts/storage/ephemeral-storage/#resource-emphemeralstorage-consumption)). If other Pods fill node ephemeral storage first, the `emptyDir` can run out of space before reaching `sizeLimit`.
- **Memory-backed (`medium: Memory`)**: kubelet sizes the `tmpfs` mount to the smallest positive value among `emptyDir.sizeLimit`, the Pod's memory limit (when set), and node allocatable memory ([Volume Types: emptyDir](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir), [Manage Resources: Memory-backed emptyDir](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#memory-backed-emptydir)). Crucially, files written to `tmpfs` count against the **memory limit of the container that wrote them**, and neither Kubernetes nor the OS can swap or reclaim them under pressure. If a container has a `512Mi` memory limit, uses `350Mi` of heap, and writes `200Mi` into a memory-backed `emptyDir`, the combined `550Mi` triggers `OOMKilled`. Always budget `sizeLimit` inside the container's memory limit:

```yaml
# Reference manifest (RAM-backed emptyDir budgeted inside container memory limit):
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
      medium: Memory
      sizeLimit: 100Mi
```

### Generic and CSI Ephemeral Volumes

When an ephemeral volume needs a hard capacity limit, a dedicated disk, or snapshots, Kubernetes offers two driver-backed alternatives ([Ephemeral Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/ephemeral-volumes/#types-of-ephemeral-volumes)):

- **Generic ephemeral volumes** (`spec.volumes[*].ephemeral`, stable since 1.23) create a per-Pod PVC from an inline `volumeClaimTemplate` using any dynamic **StorageClass** and delete that PVC automatically when the Pod is deleted ([Generic ephemeral volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/ephemeral-volumes/#generic-ephemeral-volumes)). <!-- exam-version-literal: historical 1.23 -->
- **CSI ephemeral volumes** (`spec.volumes[*].csi`, stable since 1.25) are provided inline on the node by specialized CSI drivers that explicitly support ephemeral mode; they are not counted in Pod ephemeral-storage limits ([CSI ephemeral volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/ephemeral-volumes/#csi-ephemeral-volumes)). <!-- exam-version-literal: historical 1.25 -->

Before picking any ephemeral volume, ask one question: *if this Pod is deleted or moved to another node, can the workload safely lose and rebuild this data?* If not, use a PersistentVolumeClaim.

## HostPath for Node Filesystems

A **`hostPath`** volume mounts a file or directory directly from the host node's filesystem into a Pod ([Volume Types: hostPath](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath)). Because the files live on the node, they persist after the Pod is removed, and writes are **not** counted as Pod ephemeral storage—though runaway writes can still trigger node disk pressure.

> **Warning — host security and data loss risk:** Avoid `hostPath` whenever possible; prefer a `local` PersistentVolume for node-local durable storage ([Volume Types: hostPath](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath)). Never mount `/` or a container runtime socket (such as `/run/containerd/containerd.sock` or `/var/run/docker.sock`) into a Pod, and never grant writable `hostPath` mounts to untrusted workloads—a compromised container with host write access or a runtime socket can overwrite node files, destroy host data, or escalate to full cluster compromise. Both the **Baseline** and **Restricted** Pod Security Standards forbid `hostPath` volumes ([Pod Security Standards: Baseline](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/#baseline)).

Even when admission policies restrict which host directories are allowed, that restriction is effective only when the mount is also `readOnly: true`—and on Linux, `readOnly: true` alone does not make nested submounts read-only, so pair it with `recursiveReadOnly: Enabled` (stable since Kubernetes 1.33) on supported nodes ([Recursive read-only mounts](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#recursive-read-only-mounts)). <!-- exam-version-literal: historical 1.33 --> In addition, `hostPath` couples a Pod to node-local state: the scheduler does not check whether arbitrary host files exist before placing a Pod.

### Choosing `hostPath.type`

Always set `hostPath.type` explicitly so kubelet validates the node path before starting the container ([Volume Types: hostPath volume types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath-volume-types)):

| Type | Behavior on the Node |
|------|----------------------|
| `""` (default) | Skips host existence and type checks before mounting (path validation still rejects `..`) |
| `Directory` | A directory must already exist at the path |
| `DirectoryOrCreate` | Creates an empty directory (`0755`, kubelet owner/group) if nothing exists |
| `File` | A file must already exist at the path |
| `FileOrCreate` | Creates an empty file (`0644`, kubelet owner/group) if nothing exists; **does not create missing parent directories** |
| `Socket` | A UNIX socket must already exist at the path |
| `CharDevice` / `BlockDevice` | (Linux nodes) A character or block device must already exist at the path |

Watch out for `FileOrCreate`: unlike `DirectoryOrCreate`, it will **not** create missing parent directories. If `/var/data/app/state.txt` uses `type: FileOrCreate` and `/var/data/app` does not exist on the node, the Pod fails with `FailedMount` ([Volume Types: hostPath volume types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath-volume-types)).

### Legitimate Use: Node Log Collectors and Static Pods

Legitimate `hostPath` uses are narrow, read-only mounts for static Pods (which cannot use ConfigMaps) and node-level **DaemonSets** such as log collectors ([Volume Types: hostPath](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath)). By default, kubelet directs whichever CRI container runtime the node runs (such as containerd or CRI-O, after `dockershim` was removed in 1.24) to write container logs under `/var/log/pods` ([Logging Architecture](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/#log-location-node), [Migrating from dockershim](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/migrating-from-dockershim/)). <!-- exam-version-literal: historical 1.24 --> On CRI Linux nodes, `/var/log/containers` holds symlinks pointing into `/var/log/pods`, so a log collector that mounts only `/var/log/containers` can list symlink names but cannot open their targets!

```mermaid
flowchart LR
    subgraph Node[Node Filesystem]
        A[/var/log/pods/] --> B[namespace_pod_uid/]
        C[/var/log/containers/] -. symlinks .-> A
    end
    subgraph Pod[DaemonSet Pod]
        subgraph Container
            G[/var/log/pods & /var/log/containers]
            H[readOnly: true]
        end
    end
    A -. hostPath mount .-> G
    C -. hostPath mount .-> G
```

```yaml
# Reference DaemonSet mounting kubelet log paths read-only:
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
        image: busybox:1.36
        command: ['sh', '-c', 'ls /var/log/containers; sleep 3600']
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

## ConfigMap, Secret, and Projected Volumes

Configuration volumes inject Kubernetes API objects into a Pod as read-only files ([Volumes: Pod-lifetime volume types](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#pod-lifetime-volume-types)):

- **`configMap`** exposes non-confidential UTF-8 keys (or `binaryData`) as files ([Volume Types: configMap](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#configmap)).
- **`secret`** exposes sensitive data (up to `1MiB` per Secret) ([Secrets: Restrictions](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#restriction-data-size)). On Linux nodes, Secret volumes are backed by `tmpfs` so files stay in RAM ([Volume Types: secret](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#secret)); Windows nodes write them to node-local storage and rely on file ACLs and volume encryption ([Windows Security](https://v1-37.docs.kubernetes.io/docs/concepts/security/windows-security/#protection-for-secret-data-on-nodes)).
- **`downwardAPI`** exposes Pod metadata (labels, annotations) and container resource limits/requests as files ([Downward API Volumes](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/downward-api-volume-expose-pod-information/#store-pod-fields)).
- **`projected`** combines several sources into a single mounted directory ([Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#introduction)).

### Standalone ConfigMaps, Secrets, Directory Shadowing, and `defaultMode`

Mounting any volume at an existing container directory **hides** every file the container image shipped in that directory ([Configure a Pod to Use a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#populate-a-volume-with-data-stored-in-a-configmap)). Use `items` when you want only specific keys or want to rename a key inside the mounted directory:

```yaml
# Reference manifest (ConfigMap mounted at a directory with key renaming):
apiVersion: v1
kind: ConfigMap
metadata:
  name: nginx-config
data:
  nginx.conf: |
    server {
      listen 80;
      location / { root /usr/share/nginx/html; }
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
        path: default.conf     # Mounted at /etc/nginx/conf.d/default.conf
```

For Secrets (and ConfigMaps), restrict POSIX permissions with `defaultMode`—written in octal in YAML (such as `0400`) and stored as decimal in JSON (`256`) ([Distribute Credentials Securely](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/#create-a-pod-that-has-access-to-the-secret-data-through-a-volume)). Match permissions to the container's runtime user: a `0400` file owned by `root` is unreadable to a non-root container unless `spec.securityContext.fsGroup` and a group-readable mode (such as `0440`) allow access.

```yaml
# Syntax snippet (standalone Secret volume uses secretName):
volumes:
- name: certs
  secret:
    secretName: TLS_CERTS_SECRET_NAME
    defaultMode: 0400
```

### Projected Volumes and Kubernetes {{exam-version cka}} Identity Sources

Instead of scattering four separate `volumeMounts` across a Pod, a **`projected`** volume maps multiple sources into one read-only directory ([Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#introduction)).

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

Notice two syntax rules inside `projected.sources` ([Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#example-configuration-secrets-nondefault-permission-mode)):

1. A projected Secret uses **`name`** (not `secretName`).
2. `defaultMode` sits once under `projected:` (individual `items[*].mode` entries can override it).

Namespaced sources (`configMap`, `secret`, `downwardAPI`, `serviceAccountToken`) must live in the Pod's namespace; any non-optional `configMap` or `secret` referenced must exist with the requested keys before the Pod can start ([ConfigMap restrictions](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#restrictions), [Using a Secret](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-a-secret)).

Three projected identity sources matter on Kubernetes {{exam-version cka}}:

- **`serviceAccountToken`** (usable only inside `projected.sources`) injects a bound, time-limited JWT that kubelet rotates automatically before expiry; `expirationSeconds` defaults to `3600` (minimum `600`) and `audience` defaults to the API server ([`serviceAccountToken`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#serviceaccounttoken), [Bound service account token volume](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#bound-service-account-token-volume)).
- **`clusterTrustBundle`** (stable and enabled by default in Kubernetes 1.37) injects PEM CA bundles from cluster-scoped `ClusterTrustBundle` objects selected by `name` or by `signerName` + `labelSelector` and keeps them updated ([`clusterTrustBundle`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#clustertrustbundle), [ClusterTrustBundle v1](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/certificates/cluster-trust-bundle-v1/)). <!-- exam-version-literal: historical 1.37 -->
- **`podCertificate`** (stable and enabled by default in Kubernetes 1.37) provisions a per-Pod private key and X.509 certificate chain from a signer and automatically refreshes them before expiration ([`podCertificate`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#podcertificate)). <!-- exam-version-literal: historical 1.37 -->

### Automatic Updates vs `subPath`

When a mutable ConfigMap or Secret mounted as a **full directory** is updated, kubelet eventually updates the mounted files ([Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically), [Using Secrets as files](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-secrets-as-files-from-a-pod)). On Linux, kubelet performs an atomic `..data` symlink swap so readers never see a half-written file (Windows recreates the link non-atomically) ([Downward API Volumes](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/downward-api-volume-expose-pod-information/#store-pod-fields)). Total propagation delay can reach the **kubelet sync period plus cache propagation delay**, controlled by `configMapAndSecretChangeDetectionStrategy` (`Watch` by default, `Cache` TTL, or `Get`) ([KubeletConfiguration v1beta1](https://v1-37.docs.kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/)).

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

Two practical rules trip people up in production and on the CKA exam:

1. **Disk update is not an application reload**: kubelet replaces the file on disk, but the running process keeps its old settings in memory until it watches/polls the file, receives a reload signal (such as `nginx -s reload`), or restarts.
2. **`subPath` mounts never auto-update**: `subPath` mounts one file or subdirectory from a volume into an existing container directory **without hiding sibling image files** ([Volumes: Using subPath](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#using-subpath)), but a running container using a ConfigMap, Secret, Downward API, or projected volume via `subPath` does **not** receive automatic updates ([ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically), [Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#serviceaccounttoken)). Also match `subPath` to the relative path *inside the volume* (`items[*].path` when `items` is set, or the key name otherwise):

```yaml
# Matching subPath snippet for the nginx-config volume above
# (where items mapped key nginx.conf -> path default.conf):
volumeMounts:
- name: config
  mountPath: /etc/nginx/conf.d/default.conf   # Replaces only default.conf inside conf.d
  subPath: default.conf                       # Matches items[*].path inside the volume
  readOnly: true
```

**Pause and predict:** Suppose `/etc/nginx/conf.d/default.conf` is mounted as a full ConfigMap directory in one mount and via `subPath` in another. After you patch the ConfigMap and wait for kubelet to sync, what does each mounted file contain—and what does NGINX serve over HTTP before you reload it?

<details>
<summary>Reveal the prediction</summary>

The full directory mount shows the new content because kubelet swaps its `..data` symlink automatically, yet NGINX still serves the old content over HTTP until reloaded. The `subPath` mount still contains the old file because running `subPath` mounts never receive automatic ConfigMap updates ([ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)).

</details>

## From Ephemeral Volumes to Persistent Storage

Ephemeral volumes are the right tool for scratch data, sidecar handoffs, and injected config; durable storage is for data that must outlive Pod deletion and rescheduling, such as database files or uploads.

**PersistentVolumes (PVs)** represent cluster storage resources, and **PersistentVolumeClaims (PVCs)** are namespaced requests that Pods mount through a `persistentVolumeClaim` volume ([Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#introduction)). Four access modes describe how a volume can be mounted ([Access Modes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes)):

- `ReadWriteOnce` (`RWO`): read-write by a single node (multiple Pods on that same node can share it).
- `ReadOnlyMany` (`ROX`): read-only by many nodes.
- `ReadWriteMany` (`RWX`): read-write by many nodes.
- `ReadWriteOncePod` (`RWOP`, stable since 1.29, CSI volumes): read-write by a single Pod across the entire cluster. <!-- exam-version-literal: historical 1.29 -->

**StorageClasses** drive dynamic provisioning ([Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#storageclass-objects)). With `volumeBindingMode: WaitForFirstConsumer`, Kubernetes delays binding and provisioning until a Pod using the PVC enters scheduling so the volume lands in a topology zone where the Pod can run ([Volume Binding Mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)). Setting `storageClassName: ""` on a PVC disables dynamic provisioning so it binds only to static PVs with no class ([Dynamic provisioning](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#dynamic)). StatefulSet PVC retention, volume expansion, snapshots, and CSI limits are covered in Modules 4.2 through 4.4.

## Diagnosing Volume Mount Failures

When a volume breaks, start with Pod events (replace uppercase placeholders with your Pod and namespace):

```bash
kubectl describe pod POD_NAME -n NAMESPACE
```

`kubectl describe pod` separates scheduling failures from node mount failures ([Debugging Pods](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-pods/#debugging-pods)): an unbound immediate PVC typically stalls a Pod in `Pending` with `FailedScheduling`, whereas once scheduled, a missing required ConfigMap, Secret key, or `hostPath` directory holds the container in `Waiting` (`ContainerCreating`) with `FailedMount` events ([Pod Lifecycle: Container states](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#container-states)).

Work through these four checks in order:

1. **Required vs `optional: true`**: by default (`optional` unset or `false`), a missing ConfigMap, Secret, or `items` key blocks startup with `FailedMount` ([Optional ConfigMaps](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#optional-configmaps), [Optional Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#restriction-secret-must-exist)). With `optional: true`, kubelet skips the missing object or key and starts the container with an empty directory—so a running app complaining about a missing file can be a typo hidden by `optional: true`.
2. **In-place object repair vs Pod replacement**: creating a missing Secret/ConfigMap—or patching a missing key into a **mutable** one—unblocks a waiting Pod without changing its UID. An `immutable: true` ConfigMap or Secret cannot be edited in place ([Immutable ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#configmap-immutable)), and `spec.volumes`, `spec.containers[*].volumeMounts`, and adding regular containers are immutable on an existing Pod, requiring Pod replacement ([Pod update and replacement](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/#pod-update-and-replacement)).
3. **Node locality and permissions**: for `hostPath`, check `.spec.nodeName` first—a path on your laptop or another node proves nothing about the scheduled node. Inside containers, run `ls -lL` to follow ConfigMap/Secret symlinks and inspect real target permissions.
4. **Mount update vs app reload**: for stale non-sensitive config, read the mounted file inside the container; for Secrets, inspect metadata (`ls -lL`) or a hash instead of printing secret values to logs ([Secrets Good Practices](https://v1-37.docs.kubernetes.io/docs/concepts/security/secrets-good-practices/#protect-secret-data-after-reading)). If the file is still old after kubelet sync, check for `subPath` or `immutable: true`; if the file is new, reload or restart the process.

## Decision Framework

Choose a volume type by asking who owns the data's lifecycle:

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
| Share scratch files between containers | `emptyDir` | Container writable layer | Survives container crashes inside the Pod ([`emptyDir`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)) |
| Inject config, secrets, labels, and token together | `projected` | Scattered single mounts | One read-only directory contract ([`projected`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#introduction)) |
| Read container logs on every node | DaemonSet mounting `/var/log/pods` + `/var/log/containers` read-only | Writable `/` mount | Node owns logs under `/var/log/pods`; `/var/log/containers` symlinks point there |
| Persist database state | PersistentVolumeClaim (network/replicated backend for node loss) | `emptyDir` or `hostPath` | Must outlive Pod deletion and rescheduling ([Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#introduction)) |
| Live-update ConfigMap files in place | Full ConfigMap directory mount | `subPath` | Full mounts auto-update; `subPath` mounts stay frozen |
| Replace one file inside a populated image directory | `subPath` + Pod rollout on changes | Full directory mount | Keeps sibling image files intact at the cost of no auto-updates |

## Did You Know?

- Every Pod automatically receives a projected `kube-api-access-*` volume (holding its ServiceAccount token, CA certificate, and namespace file) unless `automountServiceAccountToken: false` is set ([Configure Service Accounts](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-service-account/#opt-out-of-api-credential-automounting)).
- Kubernetes {{exam-version cka}} no longer includes legacy in-tree cloud volume drivers (`awsElasticBlockStore`, `azureDisk`, `azureFile`, `gcePersistentDisk`, `cinder`, `cephfs`, `glusterfs`); migrated cloud types redirect to out-of-tree **Container Storage Interface (CSI)** drivers, while non-migrated types like `cephfs` and `glusterfs` no longer work ([Volume Types: Removed volume types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#removed-volume-types)).
- Kubernetes {{exam-version cka}} adds two alpha `emptyDir` gates (disabled by default): `EmptyDirVolumeMode` for setting Unix permission bits via `emptyDir.mode` instead of the default `0777`, and `InPlacePodVerticalScalingMemoryBackedVolumes` for resizing a memory-backed `sizeLimit` without restarting the Pod ([Volume Types: emptyDir](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir), [Memory-backed emptyDir](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#memory-backed-emptydir)).

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Using `emptyDir` for durable state | Surviving container crashes feels like persistence | Move data that must survive Pod deletion to a PersistentVolumeClaim |
| Expecting disk `emptyDir.sizeLimit` to block writes immediately | Assuming `sizeLimit` is a hard quota | Disk `sizeLimit` triggers async kubelet eviction; use a PVC or generic ephemeral volume backed by a quota-enforcing driver when hard caps matter |
| Forgetting container memory limits with `medium: Memory` | Budgeting only application heap | Include `tmpfs` `sizeLimit` inside the container's memory limit to prevent `OOMKilled` |
| Using `hostPath` `FileOrCreate` under a missing parent directory | Assuming `FileOrCreate` creates parent directories | Create the parent directory on the node first or use a `DirectoryOrCreate` parent |
| Matching `subPath` to a ConfigMap key after renaming with `items` | Overlooking `items[*].path` | Set `subPath` to the relative path inside the volume (`items[*].path`) |
| Assuming a missing ConfigMap always blocks Pod start | Forgetting `optional: true` | Omit `optional: true` when startup must fail closed |
| Trying to edit `spec.volumes` on a running Pod | Treating Pod specs as mutable | Patch a mutable Secret/ConfigMap in place for missing keys; replace the Pod to change `spec.volumes` |

## Quiz

<details>
<summary>Question 1: A sidecar logging Pod has two containers sharing an <code>emptyDir</code>. The writer container crashes and restarts, while the Pod stays on the same node. Are the logs lost, and what changes if the Pod is deleted or rescheduled?</summary>

The logs are **not** lost when only the writer container crashes, because a container crash does not remove the Pod from the node and `emptyDir` survives container restarts ([Volume Types: emptyDir](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)). If the Pod is deleted, evicted, or rescheduled to another node, the `emptyDir` is permanently deleted with the old Pod. Data that must survive Pod replacement belongs in a PersistentVolumeClaim or an external log backend.

</details>

<details>
<summary>Question 2: A Pod uses <code>emptyDir.medium: Memory</code> with a <code>256Mi</code> size limit and a container memory limit of <code>512Mi</code>. The app heap is <code>350Mi</code>, tmpfs files take <code>200Mi</code>, and the container is <code>OOMKilled</code>. Why?</summary>

Files written into a memory-backed (`tmpfs`) `emptyDir` count against the memory limit of the container that wrote them, and neither Kubernetes nor the OS can reclaim them under memory pressure ([Memory-backed emptyDir](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#memory-backed-emptydir)). Combined usage (`350Mi + 200Mi = 550Mi`) exceeded `512Mi`. Raise the container memory limit to include expected tmpfs usage, shrink `sizeLimit`, or use disk-backed `emptyDir`.

</details>

<details>
<summary>Question 3: A log collector DaemonSet mounts <code>hostPath</code> at <code>/</code> with an empty <code>type</code> and no <code>readOnly: true</code>. The team says the agent reads only <code>/var/log</code>. Why should you reject this manifest?</summary>

Mounting `/` exposes the entire host filesystem (including kubelet credentials and runtime sockets), an empty `type` skips host existence and type checks, and omitting `readOnly: true` allows writes that can compromise the host ([Volume Types: hostPath](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath)). Require targeted read-only mounts such as `/var/log/pods` and `/var/log/containers` with `type: Directory`, `readOnly: true`, and `recursiveReadOnly: Enabled` on supported Linux nodes ([Recursive read-only mounts](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#recursive-read-only-mounts)).

</details>

<details>
<summary>Question 4: An application needs <code>app.conf</code> (from a ConfigMap), a database password (from a Secret), Pod labels, and a short-lived ServiceAccount token under <code>/etc/app</code>. Which volume design fits best?</summary>

Use one `projected` volume mounted `readOnly: true` at `/etc/app` with `defaultMode: 0400` (adjusted for the container's runtime user) combining `configMap`, `secret` (using `name`, not `secretName`), `downwardAPI`, and `serviceAccountToken` sources ([Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#introduction)). All four sources must live in the Pod's namespace.

</details>

<details>
<summary>Question 5: After patching a ConfigMap, a full directory mount shows the new file content while the app still serves old behavior; a separate <code>subPath</code> mount still shows the old file content. Explain both symptoms.</summary>

On the full directory mount, kubelet updated the files after its sync period plus cache propagation delay via an atomic `..data` symlink swap on Linux, but the running process never reloaded the file from disk—signal or restart the app to re-read it. On the `subPath` mount, running containers do not receive automatic ConfigMap updates ([ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)); replace the Pod to pick up the change, or use a full directory mount if live updates are required.

</details>

<details>
<summary>Question 6: A StatefulSet loses database files after Pod rescheduling because its template uses <code>emptyDir</code>. What should you change?</summary>

An existing StatefulSet rejects editing `spec.volumeClaimTemplates` in place, so back up any surviving data from the current Pods first, then create a replacement StatefulSet using `volumeClaimTemplates` so each replica gets a PersistentVolumeClaim decoupled from Pod scheduling ([Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#introduction)). Verify the StorageClass `volumeBindingMode`, reclaim policy, and access mode (`ReadWriteOnce` or `ReadWriteOncePod`).

</details>

<details>
<summary>Question 7: A Pod is stuck in <code>ContainerCreating</code> after adding a non-optional Secret volume. The Secret exists, but one key named in <code>secret.items</code> is misspelled. How do you diagnose it, and what are your two repair options?</summary>

Run `kubectl describe pod POD_NAME -n NAMESPACE` to see the `FailedMount` event naming the missing Secret key. Because `spec.volumes` on an existing Pod is immutable ([Pod update and replacement](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/#pod-update-and-replacement)), you have two fixes: (1) if the Secret is mutable, add the expected key to it so kubelet mounts it without replacing the Pod, or (2) if the Secret is immutable or you must fix the Pod's key name, update or recreate the Secret if needed and replace the Pod.

</details>

## Hands-On Exercise

Practice every core volume pattern on a disposable Kubernetes {{exam-version cka}} kind cluster using ordinary `kubectl` commands.

### Setup

Run this exercise in a dedicated Bash terminal with Docker, `kind`, and `kubectl` installed.

```bash
kind get clusters            # kubedojo-cka41 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-cka41.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-cka41 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

In another terminal, run the export line first. You are ready when `kubectl get nodes` lists `kubedojo-cka41-control-plane` as `Ready`.

### Task 1: Share an `emptyDir` Between Containers and Survive a Restart

**Goal:** Create a Pod named `log-processor` with two `busybox:1.36` containers (`writer` and `reader`) sharing an `emptyDir` volume named `logs` (`sizeLimit: 50Mi`) at `/logs`. Mount `/logs` read-write in `writer` and `readOnly: true` in `reader`. Have `writer` trap `SIGTERM` and append `entry-1` to `/logs/app.log`, append `survived-restart` from `writer`, then restart only the `writer` container (`kill 1` inside `writer`) and verify the file survived while `reader` cannot write.

<details>
<summary>Hint</summary>

Add `trap 'exit 0' TERM` at the start of `writer`'s command so Linux PID 1 exits cleanly on `SIGTERM`. Send `kill 1` only inside the container via `kubectl exec log-processor -c writer -- kill 1`.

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
    command: ["sh", "-c", "trap 'exit 0' TERM; echo entry-1 >> /logs/app.log; sleep 3600"]
    volumeMounts: [{ name: logs, mountPath: /logs }]
  - name: reader
    image: busybox:1.36
    command: ["sh", "-c", "while [ ! -f /logs/app.log ]; do sleep 1; done; tail -f /logs/app.log"]
    volumeMounts: [{ name: logs, mountPath: /logs, readOnly: true }]
  volumes: [{ name: logs, emptyDir: { sizeLimit: 50Mi } }]
EOF
kubectl wait --for=condition=Ready pod/log-processor --timeout=120s
kubectl exec log-processor -c writer -- sh -c 'echo survived-restart >> /logs/app.log'
kubectl exec log-processor -c writer -- kill 1
```

</details>

Wait a few seconds for kubelet to restart `writer`, then run the Check.

**Check:**

```bash
kubectl get pod log-processor -o jsonpath='size={.spec.volumes[?(@.name=="logs")].emptyDir.sizeLimit} restarts={.status.containerStatuses[?(@.name=="writer")].restartCount}{"\n"}'
kubectl exec log-processor -c reader -- cat /logs/app.log
kubectl exec log-processor -c reader -- touch /logs/blocked
```

Output shows `size=50Mi restarts=1`, `/logs/app.log` containing `entry-1`, `survived-restart`, and a second `entry-1` after the restart, and `touch: /logs/blocked: Read-only file system` (exit code 1). A wrong answer shows `restarts=0`, omits `survived-restart`, or allows `touch /logs/blocked` to succeed.

### Task 2: Combine Four Sources in One Projected Volume

**Goal:** Create ConfigMap `app-config` (`app.properties=mode=production`) and Secret `app-secrets` (`password=example-lab-pass`), then create Pod `projected-demo` (`busybox:1.36`, labels `app=demo` and `tier=backend`, CPU limit `200m`) mounting one `projected` volume (`defaultMode: 0400`) read-only at `/etc/config` that maps:

- `app-config` key `app.properties` to `app.conf`
- `app-secrets` key `password` to `credentials/password`
- Downward API `metadata.labels` to `labels` and `limits.cpu` (`divisor: 1m`) to `cpu-limit`
- `serviceAccountToken` (`expirationSeconds: 3600`, `audience: api`) to `token`

<details>
<summary>Hint</summary>

Inside `projected.sources`, a Secret uses `name:` (not `secretName:`), and `defaultMode: 0400` sits directly under `projected:`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create configmap app-config --from-literal=app.properties=mode=production
kubectl create secret generic app-secrets --from-literal=password=example-lab-pass
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: { name: projected-demo, labels: { app: demo, tier: backend } }
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ["sleep", "3600"]
    resources: { limits: { cpu: "200m" } }
    volumeMounts: [{ name: all-config, mountPath: /etc/config, readOnly: true }]
  volumes:
  - name: all-config
    projected:
      defaultMode: 0400
      sources:
      - configMap: { name: app-config, items: [{ key: app.properties, path: app.conf }] }
      - secret: { name: app-secrets, items: [{ key: password, path: credentials/password }] }
      - downwardAPI: { items: [{ path: labels, fieldRef: { fieldPath: metadata.labels } }, { path: cpu-limit, resourceFieldRef: { containerName: app, resource: limits.cpu, divisor: 1m } }] }
      - serviceAccountToken: { path: token, expirationSeconds: 3600, audience: api }
EOF
kubectl wait --for=condition=Ready pod/projected-demo --timeout=120s
```

</details>

**Check:**

```bash
kubectl exec projected-demo -- ls -lL /etc/config/app.conf /etc/config/credentials/password /etc/config/token
kubectl exec projected-demo -- head -n 5 /etc/config/app.conf /etc/config/labels /etc/config/cpu-limit
kubectl get pod projected-demo -o jsonpath='defaultMode={.spec.volumes[?(@.name=="all-config")].projected.defaultMode} audience={.spec.volumes[?(@.name=="all-config")].projected.sources[*].serviceAccountToken.audience}{"\n"}'
```

Output shows `-r--------` permissions on all three files (without printing the Secret value), `mode=production`, `app="demo"`, `tier="backend"`, `200`, and `defaultMode=256 audience=api`. A wrong answer shows `-rw-r--r--` with `defaultMode=420` (if `defaultMode: 0400` was omitted), missing files, or a wrong `cpu-limit` or `audience`.

### Task 3: Compare Full-Directory ConfigMap Updates vs `subPath`

**Goal:** Create ConfigMap `nginx-site` with key `default.conf` serving HTTP 200 `v1-config\n`. Create Pod `nginx-config` (`nginx:1.27-alpine`) mounting `nginx-site` twice: once as a full directory at `/etc/nginx/conf.d` and once as a single file at `/etc/nginx/frozen.conf` (`subPath: default.conf`). Patch `nginx-site` to `v2-config\n` and observe that the directory mount updates on disk, the `subPath` mount stays frozen without hiding `/etc/nginx/nginx.conf`, and NGINX keeps serving `v1-config` until reloaded.

<details>
<summary>Hint</summary>

Both `volumeMounts` reference the same `configMap` volume (`conf`); only `/etc/nginx/frozen.conf` sets `subPath: default.conf`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: ConfigMap
metadata: { name: nginx-site }
data: { default.conf: "server { listen 80; location / { return 200 \"v1-config\\n\"; } }\n" }
---
apiVersion: v1
kind: Pod
metadata: { name: nginx-config }
spec:
  containers:
  - name: nginx
    image: nginx:1.27-alpine
    readinessProbe: { httpGet: { path: /, port: 80 }, periodSeconds: 1 }
    volumeMounts:
    - { name: conf, mountPath: /etc/nginx/conf.d, readOnly: true }
    - { name: conf, mountPath: /etc/nginx/frozen.conf, subPath: default.conf, readOnly: true }
  volumes: [{ name: conf, configMap: { name: nginx-site } }]
EOF
kubectl wait --for=condition=Ready pod/nginx-config --timeout=120s
kubectl patch configmap nginx-site --type=merge -p '{"data":{"default.conf":"server { listen 80; location / { return 200 \"v2-config\\n\"; } }\n"}}'
```

</details>

Wait up to a minute for kubelet to sync `/etc/nginx/conf.d/default.conf`, then run the Check.

**Check:**

```bash
kubectl exec nginx-config -- grep -o 'v[12]-config' /etc/nginx/conf.d/default.conf /etc/nginx/frozen.conf
kubectl exec nginx-config -- ls /etc/nginx/nginx.conf /etc/nginx/frozen.conf
kubectl exec nginx-config -- wget -q -O - http://127.0.0.1/
```

Output shows `/etc/nginx/conf.d/default.conf:v2-config`, `/etc/nginx/frozen.conf:v1-config`, both `/etc/nginx/nginx.conf` and `/etc/nginx/frozen.conf` present, and `v1-config` from HTTP (running `kubectl exec nginx-config -- nginx -s reload` updates HTTP to `v2-config`). A wrong answer shows `v1-config` in both files (sync not finished or `subPath` used on both) or `v2-config` in `frozen.conf`.

### Task 4: Mount Node Logs Read-Only with `hostPath` and Observe `FileOrCreate`

**Goal:** Create Pod `host-logs` (`busybox:1.36`) mounting the node's `/var/log/pods` and `/var/log/containers` (`type: Directory`, `readOnly: true`) at the same paths, and Pod `bad-hostpath` mounting `/tmp/nonexistent-cka41/state.txt` with `type: FileOrCreate`. Verify that a symlink in `/var/log/containers` resolves to a readable file under `/var/log/pods`, writes to `/var/log/pods` are rejected, and `bad-hostpath` emits `FailedMount`.

<details>
<summary>Hint</summary>

Mount both `/var/log/pods` and `/var/log/containers` with `type: Directory` and `readOnly: true` so container log symlinks resolve inside `host-logs`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: { name: host-logs }
spec:
  containers:
  - { name: reader, image: busybox:1.36, command: ["sleep", "3600"], volumeMounts: [{ name: pods, mountPath: /var/log/pods, readOnly: true }, { name: containers, mountPath: /var/log/containers, readOnly: true }] }
  volumes:
  - { name: pods, hostPath: { path: /var/log/pods, type: Directory } }
  - { name: containers, hostPath: { path: /var/log/containers, type: Directory } }
---
apiVersion: v1
kind: Pod
metadata: { name: bad-hostpath }
spec:
  containers:
  - { name: app, image: busybox:1.36, command: ["sleep", "3600"], volumeMounts: [{ name: state, mountPath: /state.txt }] }
  volumes: [{ name: state, hostPath: { path: /tmp/nonexistent-cka41/state.txt, type: FileOrCreate } }]
EOF
kubectl wait --for=condition=Ready pod/host-logs --timeout=120s
```

</details>

**Check:**

```bash
kubectl exec host-logs -- sh -c 'f=$(find /var/log/containers -maxdepth 1 -type l -name "*.log" | head -n 1); readlink "$f"; test -r "$f" && echo readable'
kubectl exec host-logs -- touch /var/log/pods/blocked
kubectl get events --field-selector involvedObject.name=bad-hostpath,reason=FailedMount -o custom-columns=REASON:.reason,MESSAGE:.message --no-headers
```

Output shows a symlink target under `/var/log/pods/...` followed by `readable`, `touch: /var/log/pods/blocked: Read-only file system` (exit code 1), and a `FailedMount` event mentioning `/tmp/nonexistent-cka41/state.txt`. A wrong answer leaves symlinks unreadable (when `/var/log/pods` was omitted), allows writes to `/var/log/pods`, or shows no `FailedMount` event on `bad-hostpath`.

### Task 5: Fix a Missing Secret Key in Place and Contrast `optional: true`

**Goal:** Create Secret `db-creds` with only key `db_pass=initial-placeholder`. Create Pod `secret-check` requiring key `password` (mapped to `/etc/secret/pw`), and Pod `optional-cm` mounting a non-existent ConfigMap `not-created-yet` with `optional: true`. Observe the `FailedMount` event on `secret-check`, then unblock the **same** Pod by patching `password=repaired-lab-pass` into `db-creds`.

<details>
<summary>Hint</summary>

Patch `db-creds` with `kubectl patch secret db-creds --type=merge -p '{"stringData":{"password":"repaired-lab-pass"}}'` so kubelet unblocks the existing `secret-check` Pod without changing its UID.

</details>

<details>
<summary>Solution</summary>

Create both Pods and let `optional-cm` become Ready while `secret-check` hits `FailedMount`:

```bash
kubectl create secret generic db-creds --from-literal=db_pass=initial-placeholder
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: { name: secret-check }
spec:
  containers:
  - { name: app, image: busybox:1.36, command: ["sleep", "3600"], volumeMounts: [{ name: db, mountPath: /etc/secret, readOnly: true }] }
  volumes: [{ name: db, secret: { secretName: db-creds, items: [{ key: password, path: pw }] } }]
---
apiVersion: v1
kind: Pod
metadata: { name: optional-cm }
spec:
  containers:
  - { name: app, image: busybox:1.36, command: ["sleep", "3600"], volumeMounts: [{ name: opt, mountPath: /etc/opt-config, readOnly: true }] }
  volumes: [{ name: opt, configMap: { name: not-created-yet, optional: true } }]
EOF
kubectl wait --for=condition=Ready pod/optional-cm --timeout=120s
```

Inspect the `FailedMount` event on `secret-check`, then patch `db-creds` in place and wait for `secret-check` to become Ready:

```bash
kubectl get events --field-selector involvedObject.name=secret-check,reason=FailedMount -o custom-columns=REASON:.reason,MESSAGE:.message --no-headers
kubectl patch secret db-creds --type=merge -p '{"stringData":{"password":"repaired-lab-pass"}}'
kubectl wait --for=condition=Ready pod/secret-check --timeout=120s
```

</details>

**Check:**

```bash
kubectl get pod secret-check optional-cm
kubectl exec secret-check -- cat /etc/secret/pw
kubectl exec optional-cm -- ls /etc/opt-config
```

Output shows both Pods `1/1` `Running`, `repaired-lab-pass`, and empty output from `/etc/opt-config`. A wrong answer leaves `secret-check` in `ContainerCreating` (`0/1`), prints unexpected files in `/etc/opt-config`, or replaces `secret-check` instead of patching `db-creds`.

### Challenge: Memory-Backed `emptyDir` Loss vs PVC Survival Across Pod Replacement

**Goal:** Create a `100Mi` `ReadWriteOnce` PersistentVolumeClaim `demo-pvc` and a 1-replica `Recreate` Deployment `persist-demo` (`busybox:1.36`, container memory limit `128Mi`) mounting a memory-backed `emptyDir` (`medium: Memory`, `sizeLimit: 64Mi`) at `/scratch` and `demo-pvc` at `/data`. Write `first-pod` to both `/scratch/marker` and `/data/marker`, trigger a rollout restart to replace the Pod, and confirm `/scratch` is a `64Mi` `tmpfs` whose marker vanished while `/data/marker` survived.

<details>
<summary>Hint</summary>

On kind's default `standard` StorageClass (`WaitForFirstConsumer`), `demo-pvc` binds once the Deployment's Pod is scheduled. Using `strategy: { type: Recreate }` with `kubectl rollout restart deploy/persist-demo` cleanly replaces the Pod on the same `ReadWriteOnce` PVC.

</details>

<details>
<summary>Solution</summary>

Create the PVC and 1-replica Deployment:

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata: { name: demo-pvc }
spec: { accessModes: [ReadWriteOnce], resources: { requests: { storage: 100Mi } } }
---
apiVersion: apps/v1
kind: Deployment
metadata: { name: persist-demo }
spec:
  replicas: 1
  strategy: { type: Recreate }
  selector: { matchLabels: { app: persist-demo } }
  template:
    metadata: { labels: { app: persist-demo } }
    spec:
      containers:
      - name: app
        image: busybox:1.36
        command: ["sleep", "3600"]
        resources: { limits: { memory: 128Mi } }
        volumeMounts: [{ name: scratch, mountPath: /scratch }, { name: durable, mountPath: /data }]
      volumes:
      - { name: scratch, emptyDir: { medium: Memory, sizeLimit: 64Mi } }
      - { name: durable, persistentVolumeClaim: { claimName: demo-pvc } }
EOF
```

Write markers to both mounts, restart the Deployment to replace the Pod, and wait for the replacement Pod:

```bash
kubectl rollout status deploy/persist-demo --timeout=120s
kubectl exec deploy/persist-demo -- sh -c 'echo first-pod > /scratch/marker && echo first-pod > /data/marker'
kubectl rollout restart deploy/persist-demo
kubectl rollout status deploy/persist-demo --timeout=120s
```

</details>

**Check:**

```bash
kubectl get pvc demo-pvc
kubectl exec deploy/persist-demo -- awk '$2 == "/scratch" { print $3, $4 }' /proc/mounts
kubectl exec deploy/persist-demo -- sh -c 'ls /scratch/marker 2>&1; cat /data/marker'
```

Output shows `demo-pvc` in `Bound` state, `/scratch` mounted as `tmpfs` with `size=65536k` (`64Mi`), `ls: /scratch/marker: No such file or directory`, and `first-pod` from `/data/marker`. A wrong answer shows `demo-pvc` `Pending`, a disk filesystem instead of `tmpfs` `size=65536k`, `/scratch/marker` still present (Pod was never replaced), or `/data/marker` missing.

### Success Criteria

- [ ] Task 1: `log-processor` shares `/logs` (`emptyDir`, `sizeLimit: 50Mi`), survives a `writer` restart, and blocks writes from `reader`.
- [ ] Task 2: `projected-demo` serves ConfigMap, `0400` Secret, Downward API (`labels`, `cpu-limit=200`), and `api`-audience token under `/etc/config`.
- [ ] Task 3: `nginx-config` updates `/etc/nginx/conf.d/default.conf` to `v2-config`, keeps `/etc/nginx/frozen.conf` (`subPath`) at `v1-config` beside `/etc/nginx/nginx.conf`, and still serves `v1-config` until reloaded.
- [ ] Task 4: `host-logs` reads `/var/log/containers` symlinks into `/var/log/pods` read-only, and `bad-hostpath` shows `FailedMount` for `FileOrCreate` with a missing parent directory.
- [ ] Task 5: `secret-check` unblocks in place after patching `db-creds`, and `optional-cm` starts Ready with an empty mount.
- [ ] Challenge: `/scratch` (`tmpfs`, `64Mi`) loses its marker on Pod replacement while `demo-pvc` preserves `/data/marker`.

### Cleanup

```bash
kind delete cluster --name kubedojo-cka41
rm -f "$HOME/kubedojo-cka41.yaml"
```

## Learner Check

> By default, kubelet directs your container runtime to write logs into directories within `/var/log/pods` ([Logging Architecture](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/#log-location-node)).

On a CRI Linux node such as the kind cluster in Task 4, `/var/log/containers` holds symlinks pointing into `/var/log/pods`. Why does mounting only `/var/log/containers` into a log-collector Pod fail to read container logs even when `ls /var/log/containers` lists every symlink, and what should the Pod mount instead?

<details>
<summary>Reveal the answer</summary>

The entries in `/var/log/containers` are symlinks whose targets live under `/var/log/pods`. Mounting only `/var/log/containers` leaves those targets outside the container's filesystem view, so opening any log file fails. Mount both `/var/log/pods` and `/var/log/containers` (or `/var/log`) with `type: Directory` and `readOnly: true`.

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
- [Kubernetes v1.37: Downward API Volumes](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/downward-api-volume-expose-pod-information/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Managing Service Accounts](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Configure Service Accounts for Pods](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-service-account/) <!-- exam-version-literal: example 1.37 -->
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
- [Kubernetes v1.37: Windows Security (Secret Protection)](https://v1-37.docs.kubernetes.io/docs/concepts/security/windows-security/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Secrets Good Practices](https://v1-37.docs.kubernetes.io/docs/concepts/security/secrets-good-practices/) <!-- exam-version-literal: example 1.37 -->

## Next Module

Continue to [Module 4.2: PersistentVolumes & PersistentVolumeClaims](../module-4.2-pv-pvc/) to dive deeply into storage classes, claims, access modes, and lifecycle management that survives Pod replacement—and node loss when backed by storage independent of the node, unlike node-local PVs ([`local`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#local)).
