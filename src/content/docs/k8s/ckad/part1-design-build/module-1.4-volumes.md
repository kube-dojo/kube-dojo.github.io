---
citations_verified: true
title: "Module 1.4: Volumes for Developers"
slug: k8s/ckad/part1-design-build/module-1.4-volumes
sidebar:
  order: 4
lab:
  id: ckad-1.4-volumes
  url: https://killercoda.com/kubedojo/scenario/ckad-1.4-volumes
  duration: "30 min"
  difficulty: intermediate
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - Essential for stateful and multi-container application design
>
> **Time to Complete**: 45-60 minutes (reading and hands-on exercise, excluding cluster creation)
>
> **Prerequisites**: [Module 1.3 (Multi-Container Pods)](../module-1.3-multi-container-pods/), basic Pod manifests, ConfigMaps, and Secrets

---

## Learning Outcomes

After completing this module, you will be able to:

- **Design** Pod storage layouts that correctly separate ephemeral scratch data, mounted configuration, sensitive files, and persistent application data.
- **Configure** `emptyDir`, ConfigMap, Secret, projected, `hostPath`, and PersistentVolumeClaim volumes in runnable Kubernetes {{exam-version ckad}} manifests.
- **Debug** volume-related Pod failures by interpreting events, PVC status, mount paths, file permissions, and container-level symptoms.
- **Compare** `subPath`, full-directory mounts, and projected volumes, then justify which pattern fits a given application constraint.
- **Evaluate** whether a workload should keep data in the container filesystem, an `emptyDir`, or a PersistentVolumeClaim based on lifecycle and failure behavior.

---

## Why This Module Matters

Files written inside a container's own writable layer are ephemeral: [when a container crashes or restarts, kubelet starts a new container with a clean state and those on-disk files are lost](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#why-volumes-are-important) (the kubelet is the node agent that runs containers on each cluster node). A second problem appears when two containers run in the same Pod: each container has its own isolated filesystem and cannot read files written by its sibling without a shared directory.

A Kubernetes **volume** solves both problems by giving containers a directory whose lifecycle and backing source are declared in the Pod manifest ([How volumes work](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#how-volumes-work)). Containers stay disposable, while applications still get reliable paths for configuration, credentials, container handoff, and durable data.

> **The Workspace Analogy**
>
> Think of the three common storage lifetimes as three spaces in an office. A container filesystem is a whiteboard wiped whenever that container restarts. An `emptyDir` volume is a shared table for one Pod: every container in that Pod can use it, and it survives a container crash, but everything on the table disappears when the Pod leaves its node. A PersistentVolumeClaim is a reserved locker outside the Pod: a replacement Pod can open the same locker and find the files left behind.

---

## Core Content

### 1. How Volumes Attach to Containers

For filesystem volumes, the Pod declares the storage sources in `spec.volumes` and each container declares where they appear in its filesystem using `volumeMounts` ([How volumes work](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#how-volumes-work)); raw block PersistentVolumeClaims use `volumeDevices` instead ([Raw Block Volume Support](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#raw-block-volume-support)).

The `name` field links each container's `volumeMounts` entry to a Pod-level `spec.volumes` entry by exact match, not by position or path. The API server rejects a Pod whose `volumeMounts[*].name` matches nothing in `spec.volumes` (and rejects duplicate `mountPath` values in the same container). The reverse mistake is valid YAML and therefore quieter: a source declared in `spec.volumes` with no matching `volumeMounts` entry never appears in any container, though an unused PersistentVolumeClaim reference can still block Pod scheduling.

```text
+--------------------------------------------------------------------------------+
| Pod: report-runner                                                             |
|                                                                                |
|  +------------------------------+        +----------------------------------+  |
|  | Container: generator         |        | Container: web                   |  |
|  |                              |        |                                  |  |
|  | /work  -> volume: scratch    |        | /usr/share/nginx/html -> scratch |  |
|  | /conf  -> volume: app-config |        |                                  |  |
|  +------------------------------+        +----------------------------------+  |
|                                                                                |
|  Pod volume sources (spec.volumes):                                            |
|  - scratch: emptyDir, exists for this Pod's lifetime on the node               |
|  - app-config: ConfigMap, files generated from ConfigMap keys                  |
+--------------------------------------------------------------------------------+
```

Read the diagram from the bottom up. The Pod declares `scratch` and `app-config`, `generator` mounts both, and `web` mounts only `scratch`. Because `web` does not mount `app-config`, `web` cannot read those configuration files even though both containers share the same Pod.

Before writing YAML, answer three questions:

1. **What lifetime does the data need?**
   - **Container lifetime:** files in the container's writable layer vanish when that container restarts ([Why volumes are important](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#why-volumes-are-important)).
   - **Pod lifetime:** `emptyDir` lives as long as the Pod stays on its node, survives container restarts inside that Pod, and disappears when the Pod is deleted or replaced ([How volumes work](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#how-volumes-work)).
   - **Beyond Pod lifetime:** a PersistentVolumeClaim outlives any individual Pod, so a replacement Pod can mount the same files.
2. **Which containers should see it?** Mounting a volume into one container does not expose it to sibling containers, unless `shareProcessNamespace: true` lets containers inspect each other via `/proc/$pid/root` subject to file permissions ([Share Process Namespace](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/share-process-namespace/)). Mount Secrets only into the containers that actually read them.
3. **What already exists at `mountPath`?** Mounting a volume onto a directory replaces the container's view of that directory rather than merging with files shipped in the container image.

| Need | Volume Choice | Why It Fits |
|---|---|---|
| Temporary scratch space or container-to-container handoff | `emptyDir` | Shared across containers in one Pod and cleaned up automatically when the Pod goes away. |
| Non-sensitive configuration files | ConfigMap volume | Keeps configuration outside the container image and supports live updates on directory mounts. |
| Passwords, tokens, or TLS keys | Secret volume | Mounted read-only from `tmpfs` (RAM-backed) instead of baking credentials into images. |
| Several API-backed files under one directory | `projected` volume | Combines ConfigMaps, Secrets, Downward API fields, and tokens in a single mount. |
| Durable data that must survive Pod replacement | PersistentVolumeClaim | Decouples storage lifetime from individual Pods. |
| Reading a specific file on the host node | `hostPath` (rare) | Couples the Pod to node-local files; avoid for ordinary application data. |

> **Active learning prompt:** Pick three paths from a web service you know—runtime cache, TLS credentials, and user uploads—and assign each to container-local storage, `emptyDir`, ConfigMap/Secret, or a PVC. Note what failure would prove each choice wrong.

---

### 2. Ephemeral Scratch and Handoff with `emptyDir`

An **`emptyDir`** volume starts empty when a Pod is assigned to a node and exists for as long as that Pod remains on that node ([`emptyDir`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)). If a container crashes and kubelet restarts it inside the same Pod, files in `emptyDir` remain intact. A Pod (identified by its unique `metadata.uid`) is never rescheduled to another node; when the Pod is deleted or evicted, its `emptyDir` data is permanently removed, and any replacement Pod—whether recreated manually or by a controller—starts with a new UID and a fresh `emptyDir` ([Pod fault recovery](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-fault-recovery), [UIDs](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/names/#uids)).

An `emptyDir` pairs naturally with an **init container** (which runs to completion before regular containers start, [Init Containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/init-containers/)) or a sidecar generator. When a sidecar writes files continuously, write to a temporary file and atomically rename it with `mv`, and add a `readinessProbe` so traffic waits until the generated file exists ([Readiness probe](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#readiness-probe)).

```yaml
# Pattern manifest: init-volume-demo.yaml
apiVersion: v1
kind: Pod
metadata:
  name: init-volume-demo
spec:
  initContainers:
  - name: prepare-site
    image: busybox:1.36
    command: ["sh", "-eu", "-c", "echo '<h1>ready</h1>' > /site/index.html.tmp && mv /site/index.html.tmp /site/index.html"]
    volumeMounts:
    - name: site
      mountPath: /site
  containers:
  - name: nginx
    image: nginx:1.27-alpine
    ports:
    - containerPort: 80
    volumeMounts:
    - name: site
      mountPath: /usr/share/nginx/html
  volumes:
  - name: site
    emptyDir: {}
```

By default, an `emptyDir` uses the node's backing disk and counts against node **ephemeral storage** (shared with container logs and writable layers) ([`emptyDir`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir), [Node-pressure eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)). A positive `emptyDir.sizeLimit` on disk acts as a kubelet eviction threshold checked against measured usage rather than a hard mount cap, so writes can briefly pass the threshold before kubelet evicts the Pod.

Setting `emptyDir.medium: Memory` mounts a **`tmpfs`** (RAM-backed filesystem) instead of disk ([`emptyDir`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)). Kubelet sizes the `tmpfs` mount to the smallest applicable positive limit among node allocatable memory, any effective Pod memory limit, and `emptyDir.sizeLimit`, and every byte written counts against the writing container's memory limit ([Resource management](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/)). Size `sizeLimit` and `resources.limits.memory` together so cache writes do not trigger an out-of-memory (**OOM**) kill:

```yaml
# Pattern manifest: memory-cache-demo.yaml
apiVersion: v1
kind: Pod
metadata:
  name: memory-cache-demo
spec:
  containers:
  - name: worker
    image: busybox:1.36
    command: ["sh", "-c", "dd if=/dev/zero of=/cache/blob bs=1M count=10 && sleep 3600"]
    resources:
      limits:
        memory: 256Mi
    volumeMounts:
    - name: cache
      mountPath: /cache
  volumes:
  - name: cache
    emptyDir:
      medium: Memory
      sizeLimit: 128Mi
```

> **Active learning prompt:** For `init-volume-demo`, predict what happens to `/usr/share/nginx/html/index.html` if (1) the `nginx` container crashes and restarts inside the same Pod, versus (2) you delete the Pod and create a new one from the same manifest.

<details>
<summary>Check your prediction</summary>

1. **Container restart inside the same Pod:** `emptyDir` survives container crashes, so `nginx` still sees `index.html`. Testing only container restarts can hide durability mistakes.
2. **Pod deletion and replacement:** Deleting the Pod destroys the `emptyDir`. A replacement Pod receives a new UID, a fresh `emptyDir`, and re-runs `prepare-site` before `nginx` starts.

</details>

---

### 3. ConfigMaps, Secrets, and `subPath`

A **ConfigMap** stores non-confidential configuration as key-value pairs ([ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/)). Mounted as a volume, each key becomes a file inside `mountPath` whose content is that key's value ([Populate a Volume with data stored in a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#populate-a-volume-with-data-stored-in-a-configmap)).

```mermaid
graph LR
    ConfigMap["ConfigMap: app-config"] --> KeyA["key: log_level"]
    ConfigMap --> KeyB["key: api_url"]
    KeyA --> FileA["/config/log_level"]
    KeyB --> FileB["/config/api_url"]
    Container["Container process"] --> FileA
    Container --> FileB
```

Mounting a ConfigMap onto an existing directory such as `/etc/nginx/conf.d` hides every file the image already placed there. To inject **one** file into an existing directory without hiding sibling image files, select the key with `items` and mount it with **`subPath`** ([Using `subPath`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#using-subpath)). The trade-off is live updates: a container using a ConfigMap or Secret through `subPath` does **not** receive automatic updates while it keeps running ([Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)), whereas an ordinary directory mount eventually reflects updates after kubelet's sync cycle ([Using Secrets as files from a Pod](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-secrets-as-files-from-a-pod)).

```yaml
# Pattern manifest: config-subpath-demo.yaml
apiVersion: v1
kind: Pod
metadata:
  name: config-subpath-demo
spec:
  containers:
  - name: nginx
    image: nginx:1.27-alpine
    volumeMounts:
    - name: config
      mountPath: /etc/nginx/conf.d/custom.conf
      subPath: custom.conf
      readOnly: true
  volumes:
  - name: config
    configMap:
      name: nginx-custom
      items:
      - key: custom.conf
        path: custom.conf
```

| Mount Pattern | Example `mountPath` | Strength | Trade-Off |
|---|---|---|---|
| Full directory mount | `/config` | Simple; receives automatic kubelet updates for ConfigMap and Secret volumes. | Hides any image files already at `/config`. |
| Filtered keys (`items`) | `/config` | Exposes only selected keys. | Still replaces the entire directory view. |
| Single file (`subPath`) | `/etc/nginx/conf.d/custom.conf` | Preserves sibling image files (such as `default.conf`). | Does not receive automatic updates while the container runs. |

A **Secret** uses the same mount model for credentials ([Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/)). On Linux, Secret volumes are backed by `tmpfs` (RAM-backed; see [memory-backed volumes and swap](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/swap-memory-management/#memory-backed-volumes) on swap-enabled nodes) and are always mounted read-only ([`secret` volume](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#secret)). Never print or log Secret values ([Protect Secret data after reading](https://v1-37.docs.kubernetes.io/docs/concepts/security/secrets-good-practices/#protect-secret-data-after-reading)).

```yaml
# Pattern manifest: secret-demo.yaml
apiVersion: v1
kind: Pod
metadata:
  name: secret-demo
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ["sh", "-c", "ls -lL /secrets && test -r /secrets/username && test -s /secrets/username && echo 'secret readable' && sleep 3600"]
    volumeMounts:
    - name: db-secrets
      mountPath: /secrets
      readOnly: true
  volumes:
  - name: db-secrets
    secret:
      secretName: db-creds
      defaultMode: 0400
```

Three Linux permission details explain most Secret mount failures:

- **Default permissions:** ConfigMap and Secret files default to POSIX mode `0644` ([Set POSIX permissions for Secret keys](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/#set-posix-permissions-for-secret-keys)). Tighten them with `defaultMode` (YAML octal `0400` appears as decimal `256` in JSON) or per-key `mode` under `items`.
- **Symlinks on directory mounts:** For top-level keys in non-`subPath` ConfigMap and Secret volumes (such as `/secrets/username`), kubelet exposes each key as a symbolic link pointing into a hidden `..data` directory so updates swap atomically (nested `items` paths place the symlink at the first path component). Plain `ls -l` shows the symlink itself (`lrwxrwxrwx`), so use `ls -lL` to follow the symlink and inspect the real target file's owner, group, and mode.
- **`fsGroup` and `fsGroupChangePolicy`:** Pod-level `spec.securityContext.fsGroup` grants group ownership on supported volumes ([Security Context](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/#set-the-security-context-for-a-pod)). On Linux, combining `defaultMode: 0400` with `fsGroup` on a read-only Secret adds group read, producing `-r--r-----` (`0440`). Note that `fsGroupChangePolicy` has no effect on `secret`, `configMap`, or `emptyDir` volumes ([Volume permission and ownership change policy](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/#configure-volume-permission-and-ownership-change-policy-for-pods)).

---

### 4. Combining Sources with Projected Volumes

A **projected volume** maps several Kubernetes API sources into a single directory ([Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#introduction)). In Kubernetes {{exam-version ckad}}, a projected volume supports six source types: `secret`, `configMap`, `downwardAPI` (Pod metadata such as `metadata.labels`, [Downward API Volumes](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/downward-api-volume-expose-pod-information/)), `serviceAccountToken`, `clusterTrustBundle` (cluster-scoped CA trust bundles, [ClusterTrustBundle](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/certificates/cluster-trust-bundle-v1/)), and `podCertificate`.

For `serviceAccountToken`, `expirationSeconds` defaults to `3600` seconds (minimum `600` seconds), and kubelet rotates the token after 80% of its TTL or 24 hours, so clients must reread the token file periodically ([`serviceAccountToken`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#serviceaccounttoken), [ServiceAccount token projection](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-service-account/#launch-a-pod-using-service-account-token-projection)). If a Pod never calls the Kubernetes API, set `spec.automountServiceAccountToken: false` ([Opt out of API credential automounting](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-service-account/#opt-out-of-api-credential-automounting)).

```text
+------------------------------------------------------------+
| /projected                                                 |
|                                                            |
|  config/app.properties   <- ConfigMap key                  |
|  secret/token            <- Secret key                     |
|  pod/labels              <- Downward API field             |
|                                                            |
| One container mount, several Kubernetes-backed file sources |
+------------------------------------------------------------+
```

Use clear subdirectories (`config/`, `secret/`, `pod/`) under `items` so it stays obvious which Kubernetes object owns each file. When an application already reads separate paths such as `/etc/app` and `/var/run/secrets`, separate mounts are simpler to follow.

---

### 5. Durable Storage with PersistentVolumeClaims

A **PersistentVolume (PV)** is cluster storage provisioned manually or dynamically by a **StorageClass** ([Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#introduction), [Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/)). A **PersistentVolumeClaim (PVC)** is the developer's request for capacity and access mode ([Lifecycle of a volume and claim](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#lifecycle-of-a-volume-and-claim)).

A standalone PVC outlives any Pod that mounts it: deleting the Pod leaves the PVC and its data intact until you delete the PVC itself. By contrast, a **generic ephemeral volume** creates a Pod-owned PVC that Kubernetes deletes automatically when the Pod is deleted ([Generic ephemeral volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/ephemeral-volumes/#generic-ephemeral-volumes)). **Storage Object in Use Protection** prevents a PVC from being deleted while a **scheduled** Pod (`spec.nodeName` assigned) still references it; an unscheduled `Pending` Pod does **not** protect a PVC from deletion, so never rely on an unscheduled Pod to guard data ([Storage Object in Use Protection](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#storage-object-in-use-protection)).

```yaml
# Pattern manifests: data-pvc.yaml and pvc-demo.yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: data-pvc
spec:
  accessModes:
  - ReadWriteOnce
  resources:
    requests:
      storage: 1Gi
---
apiVersion: v1
kind: Pod
metadata:
  name: pvc-demo
spec:
  containers:
  - name: app
    image: nginx:1.27-alpine
    volumeMounts:
    - name: data
      mountPath: /usr/share/nginx/html
  volumes:
  - name: data
    persistentVolumeClaim:
      claimName: data-pvc
```

Four PVC lifecycle rules explain most day-to-day storage behavior:

1. **Reclaim policy:** Dynamically provisioned PVs inherit the StorageClass `reclaimPolicy`, which defaults to `Delete` (removing both the PV and the underlying storage when the PVC is deleted), whereas `Retain` keeps the backing data for manual recovery and `Recycle` is deprecated ([Reclaiming](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#reclaiming), [Reclaim policy](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#reclaim-policy)). Always confirm whether a PVC holds live data and check its PV's reclaim policy before deleting it.
2. **StorageClass selection:** Omitting `storageClassName` selects the cluster's default StorageClass (or receives one via [retroactive default StorageClass assignment](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#retroactive-default-storageclass-assignment) if a default is added later). Setting `storageClassName: ""` disables dynamic provisioning and matches only a static PV with no class ([Class](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#class-1)).
3. **Volume binding mode:** `volumeBindingMode` defaults to `Immediate` (binding as soon as the PVC is created). With `WaitForFirstConsumer`, the PVC stays `Pending` intentionally until a Pod using it is scheduled so storage matches the chosen node's topology ([Volume binding mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)). Never set `spec.nodeName` on a Pod using a `WaitForFirstConsumer` PVC—that bypasses the scheduler and leaves the claim stuck in `Pending`.
4. **Immutability and expansion:** Most PVC `spec` fields (including `accessModes`) are immutable after creation. You can increase `spec.resources.requests.storage` when the StorageClass sets `allowVolumeExpansion: true`, but Kubernetes cannot shrink a PVC below its `.status.capacity` ([Expanding PVCs](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#expanding-persistent-volumes-claims), [Recovering from expansion failure](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#recovering-from-failure-when-expanding-volumes)).

**Access modes** describe what a PV or provisioner supports and how Kubernetes matches PVCs to PVs ([Access Modes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes)). `ReadWriteOnce`, `ReadOnlyMany`, and `ReadWriteMany` do **not** act as application file locks once mounted; only `ReadWriteOncePod` actively restricts mounting to one Pod across the entire cluster.

| Access Mode | Abbreviation | What It Allows | Developer Meaning |
|---|---|---|---|
| `ReadWriteOnce` | `RWO` | Read-write mount by one node (multiple Pods on that same node may still share it). | Default for a single writable replica; does not stop two Pods on the same node from writing together. |
| `ReadOnlyMany` | `ROX` | Read-only mount by many nodes. | Shared read-only reference data when backed by compatible storage. |
| `ReadWriteMany` | `RWX` | Read-write mount by many nodes. | Multi-node shared writes when the storage backend supports it; the app still needs concurrency safety. |
| `ReadWriteOncePod` | `RWOP` | Read-write mount by a single Pod cluster-wide. | Strict single-Pod exclusivity; supported only for Container Storage Interface (CSI) volumes with compatible CSI sidecars. |

---

### 6. Special Case: `hostPath` and Node Coupling

A **`hostPath`** volume mounts a file or directory directly from the host node's filesystem ([`hostPath`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath)). It couples the Pod to one node's files, is forbidden by the `Baseline` Pod Security Standard ([Pod Security Standards](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/#baseline)), bypasses Pod ephemeral-storage accounting, and can expose host credentials or runtime sockets. On Linux, `readOnly: true` on a directory mount is **not** recursively read-only by default, so nested submounts inside that directory can remain writable unless `recursiveReadOnly` is enabled ([Recursive read-only mounts](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#recursive-read-only-mounts)).

When node-level tooling genuinely needs `hostPath`, mount read-only if possible and set `hostPath.type` explicitly so kubelet validates the path before mounting ([`hostPath` volume types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath-volume-types)): `File` or `Directory` requires the target to exist, `FileOrCreate` (`0644`) or `DirectoryOrCreate` (`0755`) creates it if absent, `Socket`/`CharDevice`/`BlockDevice` require the matching device type, and `""` (default) skips checks. Never use `hostPath` as a shortcut for durable application storage—use a PVC (or a `local` PV when node-local disks are required, [`local` volume](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#local)).

---

### 7. Debugging Volume Failures and PVC Permissions

Debug volume failures from the Kubernetes API inward toward the container process, stopping at the first broken layer:

1. **Same-namespace API objects:** A Pod can mount only ConfigMaps, Secrets, and PVCs from its own namespace. Missing ConfigMaps or Secrets block startup unless the volume sets `optional: true` ([`ConfigMapVolumeSource`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/volume/#ConfigMapVolumeSource), [`SecretVolumeSource`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/volume/#SecretVolumeSource)).
2. **Scheduling, events, and conditions:** Scheduling and mounting are asynchronous, so a single `kubectl describe` right after `kubectl apply` can miss warnings. Watch events with `kubectl events --for pod/POD_NAME --watch` ([`kubectl events`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_events/#examples)): `FailedScheduling` points to a missing or unbound PVC, while `FailedMount` points to a missing ConfigMap, Secret, or key. Check the `PodReadyToStartContainers` condition, which becomes `True` only after volume mounts succeed ([Pod conditions](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-conditions)).
3. **Container filesystem view:** Once the container is running, inspect the mounted path with `kubectl exec POD_NAME -c CONTAINER_NAME -- ls -la PATH` (all `kubectl` flags go before `--`, [`kubectl exec`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_exec/#synopsis)).
4. **Permissions and user IDs:** If the file exists but access fails, inspect `id` and `ls -lL` inside the container, then compare with `defaultMode`, `runAsUser`, `runAsGroup`, and `fsGroup`.

| Symptom | Most Likely Cause | Check First | Fix |
|---|---|---|---|
| Pod stays `Pending` with `FailedScheduling` mentioning a claim. | PVC is missing, unbound, or waiting on `WaitForFirstConsumer` / node affinity. | `kubectl get pvc PVC_NAME` and `kubectl describe pvc PVC_NAME`. | Check StorageClass `volumeBindingMode`; create the missing claim, fix `claimName`, or verify default StorageClass before recreating a claim with wrong immutable fields. |
| Pod schedules, stays `ContainerCreating` or `PodInitializing`, emits `FailedMount`. | Missing ConfigMap, Secret, or `items` key in the Pod's namespace. | `kubectl events --for pod/POD_NAME` and `kubectl get cm,secret`. | Create the missing object in the Pod's namespace or fix `name`/`secretName`/`items`. |
| App reports file not found inside a running container. | Missing `volumeMounts`, wrong `mountPath`, or wrong key name. | `kubectl exec POD_NAME -c CONTAINER_NAME -- ls -la DIR`. | Align `volumeMounts[*].mountPath` and key names with what the app reads. |
| Image default files vanished from a directory. | Full-directory mount hid the image files at that path. | `kubectl describe pod POD_NAME` (`Mounts`). | Mount to a dedicated directory or use `subPath` for one file. |
| App gets permission denied on a mounted file. | File mode, owner, `runAsUser`, or group mismatch. | `kubectl exec POD_NAME -c CONTAINER_NAME -- id` and `ls -lL FILE`. | Adjust `defaultMode`, `runAsUser`, `runAsGroup`, or Pod-level `fsGroup`. |
| ConfigMap edit does not change app behavior. | Kubelet sync delay, `subPath` mount (no live updates), or app cached the old file. | `kubectl exec POD_NAME -c CONTAINER_NAME -- cat FILE`. | Wait on directory mounts; replace the Pod for `subPath`; reload or restart the app if the file already updated. |
| Files disappear after Pod replacement. | Stored in container filesystem or `emptyDir`. | Inspect `spec.volumes`. | Move durable data to a PVC. |

> **Warning — `fsGroup` on existing storage:** Applying `fsGroup` to a populated, supported PVC can recursively change existing files' group ownership and broaden their permissions, breaking access restrictions expected by other workloads sharing that volume ([Volume permission and ownership change policy](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/#configure-volume-permission-and-ownership-change-policy-for-pods)). Check existing access requirements first (and consider `fsGroupChangePolicy: OnRootMismatch` or CSI `VOLUME_MOUNT_GROUP` delegation on large volumes, [CSI delegation](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/#delegating-volume-permission-and-ownership-change-to-csi-driver)).

On a **fresh** PVC, combine container `runAsUser`/`runAsGroup` with Pod-level `fsGroup` so a non-root container can write without touching existing application files (`test -w /data` checks writability without truncating anything):

```yaml
# Pattern manifest (use on a fresh claim): pvc-permission-demo.yaml
apiVersion: v1
kind: Pod
metadata:
  name: pvc-permission-demo
spec:
  securityContext:
    fsGroup: 1000
  containers:
  - name: app
    image: busybox:1.36
    command: ["sh", "-c", "id && test -w /data && sleep 3600"]
    securityContext:
      runAsUser: 1000
      runAsGroup: 1000
    volumeMounts:
    - name: data
      mountPath: /data
  volumes:
  - name: data
    persistentVolumeClaim:
      claimName: data-pvc
```

---

## Common Mistakes

| Mistake | Why It Hurts | How to Fix It |
|---|---|---|
| Declaring a volume in `spec.volumes` with no matching `volumeMounts` entry. | The source exists at Pod scope, but no container sees it. | Add a matching `volumeMounts` entry (same `name`) to each container that needs it. |
| Mounting a ConfigMap over a directory containing required image files. | Hides the original image files at that path. | Mount to a dedicated directory or use `subPath` for a single file. |
| Storing durable user data in `emptyDir` or the container filesystem. | Data disappears permanently on Pod deletion, eviction, or rollout. | Use a PersistentVolumeClaim and verify it binds. |
| Debugging a `Pending` PVC Pod by editing container `command` or `image`. | No container has started yet. | Inspect `kubectl events --for pod/POD_NAME` and `kubectl describe pvc PVC_NAME` first. |
| Ignoring `ls -lL` when debugging Secret permissions for non-root containers. | Plain `ls -l` shows the `lrwxrwxrwx` symlink rather than target mode and group. | Check `id` and `ls -lL`, then align `defaultMode`, `runAsUser`, `runAsGroup`, or `fsGroup`. |
| Expecting `subPath` ConfigMap edits to refresh inside a running container. | The mounted file stays stale until the Pod is replaced. | Replace the Pod (for example via rollout) or use a directory mount for live updates. |
| Using `hostPath` as a shortcut for durable application storage. | Ties the Pod to one node, violates the `Baseline` Pod Security Standard, and skips ephemeral-storage accounting. | Use a PersistentVolumeClaim unless node filesystem access is explicitly required. |
| Reusing the same `mountPath` twice in one container. | Rejected by the API server. | Use separate directories or combine compatible sources in a `projected` volume. |

---

## Quiz

1. **A Pod has two containers: one downloads a generated report, and the other serves files with NGINX. The report does not need to survive Pod deletion, but both containers must see it while the Pod runs. Which volume pattern fits, and how do you verify it?**

   <details>
   <summary>Answer</summary>

   Use an `emptyDir` volume mounted into both containers (such as `/work` in the downloader and `/usr/share/nginx/html` in NGINX, [`emptyDir`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)). Verify from both containers with `kubectl exec POD_NAME -c CONTAINER_NAME -- cat FILE_PATH` and check NGINX over HTTP.

   </details>

2. **A Pod stays `Pending` after you add `persistentVolumeClaim.claimName: uploads-pvc`. There are no container logs. What should you check first, and why will changing `command` not fix it?**

   <details>
   <summary>Answer</summary>

   Check `kubectl events --for pod/POD_NAME --watch`, `kubectl get pvc PVC_NAME`, and `kubectl describe pvc PVC_NAME`. A missing or unbound PVC blocks scheduling before any container starts, so the container command has not run yet. Check the StorageClass `volumeBindingMode` first, then create the missing claim or fix `claimName`.

   </details>

3. **An image ships default files under `/etc/nginx/conf.d`, and mounting a ConfigMap at `/etc/nginx/conf.d` hides `default.conf`. How do you add `/etc/nginx/conf.d/custom.conf` without hiding the image defaults, and what update trade-off do you accept?**

   <details>
   <summary>Answer</summary>

   Mount the key as a single file with `mountPath: /etc/nginx/conf.d/custom.conf` and `subPath: custom.conf` ([Using `subPath`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#using-subpath)). Sibling image files stay visible, but a container using `subPath` does not receive automatic ConfigMap updates ([Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)); replace the Pod to apply edits, or use a dedicated directory mount if live updates are required.

   </details>

4. **A non-root container mounts a Secret at `/secrets`, and the application gets permission denied reading `/secrets/password`. The Pod is running. Which commands and manifest fields resolve this?**

   <details>
   <summary>Answer</summary>

   Run `kubectl exec POD_NAME -c CONTAINER_NAME -- id` and `kubectl exec POD_NAME -c CONTAINER_NAME -- ls -lL /secrets/password` (plain `ls -l` shows only the symlink). Compare the container user/group with the target file's owner, group, and mode, then adjust `defaultMode`, `runAsUser`, `runAsGroup`, or Pod-level `fsGroup` ([Set POSIX permissions for Secret keys](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/#set-posix-permissions-for-secret-keys)).

   </details>

5. **A Deployment writes generated thumbnails to an `emptyDir`. After every rollout, Pods spend several minutes regenerating thumbnails, though no user uploads are lost. Should you switch to a PVC?**

   <details>
   <summary>Answer</summary>

   Decide from operational impact rather than the word "cache" alone. Keep `emptyDir` if the rebuild delay is acceptable, since it stays simple and clears stale files automatically on rollout. Switch to a PVC (with an access mode matching your replica topology) only if the rebuild cost harms availability or wastes significant compute.

   </details>

6. **Three replicas of an upload Deployment mount the same `ReadWriteOnce` PVC and show scheduling conflicts across nodes. What design flaw should you point out?**

   <details>
   <summary>Answer</summary>

   `ReadWriteOnce` allows read-write mounting by only a single node at a time, so replicas on different nodes cannot all mount it ([Access Modes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes)). Evaluate whether the workload truly needs shared POSIX storage (`ReadWriteMany` with application concurrency safety) or should use an external object store or database instead.

   </details>

7. **A ConfigMap is mounted as a directory at `/config`. You update the ConfigMap's `log_level` key, and the mounted file `/config/log_level` changes inside the container, yet the application still logs at the old level. What two behaviors must you separate?**

   <details>
   <summary>Answer</summary>

   Separate Kubernetes file projection from application reloading. Because `kubectl exec POD_NAME -c CONTAINER_NAME -- cat /config/log_level` already shows the new value, Kubernetes finished its job; the application read the file only at startup or cached it in memory, so you must signal the application to reload or roll out a replacement Pod.

   </details>

---

## Hands-On Exercise

You will practise every volume pattern from this lesson on a private Kubernetes {{exam-version ckad}} `kind` cluster using plain `kubectl`: `WaitForFirstConsumer` binding, a four-source Pod with Secret permission and mount isolation checks, `subPath` vs directory overlay, `projected` and read-only `hostPath` mounts, persistence across Pod replacement, and diagnosing `FailedMount` vs `FailedScheduling`.

**Requirements:** Docker, `kind` (v0.33.0 or newer, [kind Quick Start](https://kind.sigs.k8s.io/docs/user/quick-start/)), and `kubectl` within one minor version of Kubernetes {{exam-version ckad}} ([Version Skew Policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl)). Draft your own commands and predict the result before opening each Solution.

### Setup

Create a dedicated practice cluster with its own kubeconfig file. In another terminal, run the export line first.

```bash
kind get clusters            # kubedojo-ckad14 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-ckad14.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-ckad14 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

### Task 1: Create inputs and observe `WaitForFirstConsumer`

**Goal:** Create namespace `volumes-lab`, set it as your current namespace, create ConfigMap `report-config` (`mode=training`, `refresh_seconds=60`), Secret `report-token` (`token=lab-token-123`), and a 1Gi `ReadWriteOnce` PVC named `report-audit-pvc`. Predict the PVC status before any Pod mounts it.

<details>
<summary>Hint</summary>

Check `storageclass/standard` for `volumeBindingMode` before assuming a `Pending` PVC is broken.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create namespace volumes-lab
kubectl config set-context --current --namespace=volumes-lab
kubectl create configmap report-config --from-literal=mode=training --from-literal=refresh_seconds=60
kubectl create secret generic report-token --from-literal=token=lab-token-123
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata: { name: report-audit-pvc }
spec:
  accessModes: [ReadWriteOnce]
  resources: { requests: { storage: 1Gi } }
EOF
```

</details>

**Check:**

```bash
kubectl get storageclass standard -o jsonpath='{.volumeBindingMode}{"\n"}'
kubectl get pvc report-audit-pvc
```

Expect `WaitForFirstConsumer` and `report-audit-pvc` in status `Pending` with storage class `standard` (capacity stays blank until a Pod uses it). A wrong result prints `NotFound` or shows an empty `STORAGECLASS`, which prevents dynamic binding.

### Task 2: Deploy a four-source Pod and check permissions and isolation

**Goal:** Save `report-stack.yaml` and deploy Pod `report-stack` (`automountServiceAccountToken: false`, `fsGroup: 1000`) with four volumes: `site` (`emptyDir`), `cfg` (ConfigMap `report-config`), `secret` (Secret `report-token`, `defaultMode: 0400`), and `audit` (PVC `report-audit-pvc`). Init container `write-report` (`busybox:1.36`) logs `ls -l` and `ls -lL` on `/secret/token`, writes `/site/index.html` with `mode`, `refresh`, and the byte length of `/secret/token` (without printing the secret), and appends `pod-uid=$POD_UID` to `/audit/runs.log`. Container `web` (`nginx:1.27-alpine`) mounts **only** `site` (`/usr/share/nginx/html`) and `audit` (`/audit`) and uses an HTTP readiness probe on `/index.html`.

<details>
<summary>Hint</summary>

Inject `POD_UID` with `fieldRef: { fieldPath: metadata.uid }`. Compare `defaultMode` in the Pod spec (`256`, octal `0400`) against `ls -lL /secret/token` (`-r--r-----`, octal `0440`) to see the effect of `fsGroup: 1000`.

</details>

<details>
<summary>Solution</summary>

```bash
cat <<'EOF' > report-stack.yaml
apiVersion: v1
kind: Pod
metadata: { name: report-stack }
spec:
  automountServiceAccountToken: false
  securityContext: { fsGroup: 1000 }
  initContainers:
  - name: write-report
    image: busybox:1.36
    env: [{ name: POD_UID, valueFrom: { fieldRef: { fieldPath: metadata.uid } } }]
    command: [sh, -eu, -c]
    args:
    - |
      ls -l /secret/token && ls -lL /secret/token
      printf 'mode=%s refresh=%ss bytes=%s\n' "$(cat /config/mode)" "$(cat /config/refresh_seconds)" "$(wc -c < /secret/token)" > /site/index.html
      echo "pod-uid=$POD_UID" >> /audit/runs.log
    volumeMounts: [{ name: site, mountPath: /site }, { name: cfg, mountPath: /config, readOnly: true }, { name: secret, mountPath: /secret, readOnly: true }, { name: audit, mountPath: /audit }]
  containers:
  - name: web
    image: nginx:1.27-alpine
    readinessProbe: { httpGet: { path: /index.html, port: 80 }, periodSeconds: 2 }
    volumeMounts: [{ name: site, mountPath: /usr/share/nginx/html }, { name: audit, mountPath: /audit }]
  volumes:
  - { name: site, emptyDir: {} }
  - { name: cfg, configMap: { name: report-config } }
  - { name: secret, secret: { secretName: report-token, defaultMode: 0400 } }
  - { name: audit, persistentVolumeClaim: { claimName: report-audit-pvc } }
EOF
kubectl apply -f report-stack.yaml && kubectl wait --for=condition=Ready pod/report-stack --timeout=120s
```

</details>

**Check:**

```bash
kubectl get pvc report-audit-pvc && kubectl logs report-stack -c write-report
kubectl exec report-stack -c web -- wget -qO- http://127.0.0.1/index.html && kubectl exec report-stack -c web -- cat /audit/runs.log
kubectl get pod report-stack -o jsonpath='defaultMode={.spec.volumes[?(@.name=="secret")].secret.defaultMode} webMounts={.spec.containers[?(@.name=="web")].volumeMounts[*].name}{"\n"}'
```

Expect `report-audit-pvc` to be `Bound`, `write-report` logs showing `/secret/token -> ..data/token` followed by `-r--r----- ... 1000 ... /secret/token` (never printing `lab-token-123`), HTTP output `mode=training refresh=60s bytes=13`, one `pod-uid=...` line in `/audit/runs.log`, and `defaultMode=256 webMounts=site audit`. A wrong result shows a missing/blank value in the HTTP report, `defaultMode` other than `256` (or GID other than `1000`), or `secret` appearing in `webMounts`.

### Task 3: Compare directory overlay against `subPath`

**Goal:** Create ConfigMap `nginx-custom` (`custom.conf='# custom nginx include'`), then deploy `overlay-demo` (mounting the ConfigMap over `/etc/nginx/conf.d`) and `subpath-demo` (mounting only `custom.conf` with `subPath`).

<details>
<summary>Hint</summary>

Set `mountPath: /etc/nginx/conf.d/custom.conf` and `subPath: custom.conf` on `subpath-demo` so NGINX's built-in `default.conf` stays visible.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create configmap nginx-custom --from-literal=custom.conf='# custom nginx include'
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: { name: overlay-demo }
spec:
  automountServiceAccountToken: false
  containers:
  - { name: nginx, image: nginx:1.27-alpine, volumeMounts: [{ name: cfg, mountPath: /etc/nginx/conf.d, readOnly: true }] }
  volumes: [{ name: cfg, configMap: { name: nginx-custom } }]
---
apiVersion: v1
kind: Pod
metadata: { name: subpath-demo }
spec:
  automountServiceAccountToken: false
  containers:
  - { name: nginx, image: nginx:1.27-alpine, volumeMounts: [{ name: cfg, mountPath: /etc/nginx/conf.d/custom.conf, subPath: custom.conf, readOnly: true }] }
  volumes: [{ name: cfg, configMap: { name: nginx-custom, items: [{ key: custom.conf, path: custom.conf }] } }]
EOF
kubectl wait --for=condition=Ready pod/overlay-demo pod/subpath-demo --timeout=120s
```

</details>

**Check:**

```bash
kubectl exec overlay-demo -c nginx -- ls -1 /etc/nginx/conf.d && kubectl exec overlay-demo -c nginx -- cat /etc/nginx/conf.d/custom.conf
kubectl exec subpath-demo -c nginx -- ls -1 /etc/nginx/conf.d && kubectl exec subpath-demo -c nginx -- head -n 1 /etc/nginx/conf.d/default.conf
kubectl get pod overlay-demo subpath-demo -o jsonpath='{range .items[*]}{.metadata.name}: {.spec.containers[0].volumeMounts[0].mountPath} subPath={.spec.containers[0].volumeMounts[0].subPath} cm={.spec.volumes[0].configMap.name}{"\n"}{end}'
```

Expect `overlay-demo` to list only `custom.conf` with `# custom nginx include` (backed by `nginx-custom`), and `subpath-demo` to list both `custom.conf` and `default.conf` (starting with `server {`) with `subPath=custom.conf`. A wrong result hides `default.conf` on `subpath-demo` or shows an empty `subPath=`.

### Task 4: Combine sources in a `projected` volume and mount a read-only `hostPath`

**Goal:** Deploy `projected-demo` (label `app: projected-demo`) combining `report-config` (`mode` at `config/mode`), `report-token` (`token` at `secret/token`), and Downward API `metadata.labels` (`pod/labels`) under `/projected`; and deploy `hostpath-demo` mounting the node's `/etc/hostname` read-only (`type: File`) at `/node-hostname`.

<details>
<summary>Hint</summary>

Place all three sources under `volumes[*].projected.sources`. In `/proc/self/mountinfo`, check the sixth whitespace-separated field (the per-mount options before the `-` separator) for `ro`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: { name: projected-demo, labels: { app: projected-demo } }
spec:
  automountServiceAccountToken: false
  containers:
  - { name: app, image: busybox:1.36, command: ["sleep", "3600"], volumeMounts: [{ name: inputs, mountPath: /projected, readOnly: true }] }
  volumes:
  - name: inputs
    projected:
      sources:
      - configMap: { name: report-config, items: [{ key: mode, path: config/mode }] }
      - secret: { name: report-token, items: [{ key: token, path: secret/token }] }
      - downwardAPI: { items: [{ path: pod/labels, fieldRef: { fieldPath: metadata.labels } }] }
---
apiVersion: v1
kind: Pod
metadata: { name: hostpath-demo }
spec:
  automountServiceAccountToken: false
  containers:
  - { name: inspector, image: busybox:1.36, command: ["sleep", "3600"], volumeMounts: [{ name: host, mountPath: /node-hostname, readOnly: true }] }
  volumes: [{ name: host, hostPath: { path: /etc/hostname, type: File } }]
EOF
kubectl wait --for=condition=Ready pod/projected-demo pod/hostpath-demo --timeout=120s
```

</details>

**Check:**

```bash
kubectl exec projected-demo -c app -- grep '' /projected/config/mode /projected/pod/labels && kubectl exec projected-demo -c app -- wc -c /projected/secret/token
kubectl exec hostpath-demo -c inspector -- cat /node-hostname
kubectl exec hostpath-demo -c inspector -- awk '$5=="/node-hostname"{print $5, $6}' /proc/self/mountinfo
```

Expect `/projected/config/mode:training`, `/projected/pod/labels:app="projected-demo"`, `13 /projected/secret/token`, `kubedojo-ckad14-control-plane`, and `/node-hostname ro,...` (field 6 of `/proc/self/mountinfo`). A wrong result misses a projected file, prints a different label key, or shows `rw,` in field 6 of `mountinfo`.

### Task 5: Prove persistence across Pod replacement

**Goal:** Record `report-stack`'s current UID, write it to `/usr/share/nginx/html/sentinel.txt` (`emptyDir`) and `/audit/sentinel.txt` (PVC), delete and recreate `report-stack` from `report-stack.yaml`, and compare both paths.

<details>
<summary>Hint</summary>

Save the first Pod's UID in a shell variable before deleting `report-stack` so you can match it against `/audit/sentinel.txt` and `/audit/runs.log` after replacement.

</details>

<details>
<summary>Solution</summary>

```bash
uid1=$(kubectl get pod report-stack -o jsonpath='{.metadata.uid}')
kubectl exec report-stack -c web -- sh -c "echo $uid1 > /usr/share/nginx/html/sentinel.txt && echo $uid1 > /audit/sentinel.txt"
kubectl delete pod report-stack
kubectl apply -f report-stack.yaml
kubectl wait --for=condition=Ready pod/report-stack --timeout=120s
```

</details>

**Check:**

```bash
kubectl exec report-stack -c web -- ls /usr/share/nginx/html /audit
kubectl exec report-stack -c web -- cat /audit/sentinel.txt
kubectl exec report-stack -c web -- cat /audit/runs.log
```

Expect `/usr/share/nginx/html` to hold only `index.html` (`sentinel.txt` vanished with the old `emptyDir`), `/audit/sentinel.txt` to print the first Pod's UID, and `/audit/runs.log` to contain two distinct `pod-uid=...` lines. A wrong result misses `/audit/sentinel.txt` or lists only one UID, meaning durable storage was not backed by the PVC.

### Challenge: Diagnose `FailedMount` and `FailedScheduling`, then recover

**Goal:** Trigger two distinct failure layers—point `report-stack` at a missing ConfigMap (`report-config-missing`), and create Pod `uploads-api` referencing a missing PVC (`uploads-pvc`). Confirm `FailedMount` on `report-stack` and `FailedScheduling` on `uploads-api` using each Pod's UID, then repair both and bring both Pods to `Ready`.

<details>
<summary>Hint</summary>

Filter events with `--field-selector "involvedObject.uid=<UID>,reason=FailedMount"` (and `reason=FailedScheduling`) so events from earlier Pods with the same name never mix in ([Field Selectors](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/field-selectors/#list-of-supported-fields)).

</details>

<details>
<summary>Solution</summary>

First, deploy both broken Pods:

```bash
kubectl delete pod report-stack
sed 's/name: report-config/name: report-config-missing/' report-stack.yaml | kubectl apply -f -
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: { name: uploads-api }
spec:
  automountServiceAccountToken: false
  containers:
  - { name: api, image: nginx:1.27-alpine, volumeMounts: [{ name: uploads, mountPath: /uploads }] }
  volumes: [{ name: uploads, persistentVolumeClaim: { claimName: uploads-pvc } }]
EOF
```

Wait a few seconds for kubelet and the scheduler to record the warnings (or add `--watch`), then inspect each Pod's events by UID:

```bash
kubectl get events --field-selector "involvedObject.uid=$(kubectl get pod report-stack -o jsonpath='{.metadata.uid}'),reason=FailedMount"
kubectl get events --field-selector "involvedObject.uid=$(kubectl get pod uploads-api -o jsonpath='{.metadata.uid}'),reason=FailedScheduling"
```

Recover `report-stack` from the working manifest and create `uploads-pvc` so `uploads-api` schedules and binds:

```bash
kubectl delete pod report-stack
kubectl apply -f report-stack.yaml
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata: { name: uploads-pvc }
spec:
  accessModes: [ReadWriteOnce]
  resources: { requests: { storage: 1Gi } }
EOF
kubectl wait --for=condition=Ready pod/report-stack pod/uploads-api --timeout=120s
```

</details>

**Check:**

```bash
kubectl get pod report-stack uploads-api
kubectl get pvc report-audit-pvc uploads-pvc
```

Expect `FailedMount` mentioning `report-config-missing` and `FailedScheduling` mentioning `uploads-pvc` before recovery, and afterward both Pods `Running` (`1/1` ready) with both PVCs `Bound`. A wrong result leaves either Pod `Pending` (`0/1`), meaning its missing ConfigMap reference or PVC has not been repaired.

### Cleanup

Delete the practice cluster and its kubeconfig file:

```bash
kind delete cluster --name kubedojo-ckad14
rm -f "$HOME/kubedojo-ckad14.yaml"
```

---

## Next Module

Continue to the [Part 1 Cumulative Quiz](../part1-cumulative-quiz/) to practice designing and debugging Pods, Jobs, multi-container patterns, and volume-backed workloads together.

## Sources

- [Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/)
- [Volume Types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/)
- [Configure a Pod to Use a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/)
- [ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/)
- [Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/)
- [Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/)
- [Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/)
- [Ephemeral Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/ephemeral-volumes/)
- [Security Context](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/)
- [Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/)
- [Good practices for Kubernetes Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/security/secrets-good-practices/)
- [Swap Memory Management](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/swap-memory-management/)
- [Distribute Credentials Securely](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/)
- [Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)
- [Liveness, Readiness, and Startup Probes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/)
- [Init Containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/init-containers/)
- [Configure Service Accounts for Pods](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-service-account/)
- [Share Process Namespace](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/share-process-namespace/)
- [Resource Management for Pods and Containers](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/)
- [Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)
- [Pod Security Standards](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/)
- [Downward API Volumes](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/downward-api-volume-expose-pod-information/)
- [Object Names and IDs](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/names/)
- [Field Selectors](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/field-selectors/)
- [ClusterTrustBundle API Reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/certificates/cluster-trust-bundle-v1/)
- [Version Skew Policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl)
- [kubectl Reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl/) ([events](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_events/), [exec](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_exec/))
- [kind Quick Start](https://kind.sigs.k8s.io/docs/user/quick-start/)
