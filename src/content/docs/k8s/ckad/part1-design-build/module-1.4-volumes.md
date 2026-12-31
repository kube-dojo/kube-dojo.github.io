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
> **Time to Complete**: 50-60 minutes
>
> **Prerequisites**: Module 1.3 (Multi-Container Pods), basic Pod manifests, ConfigMaps, and Secrets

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

A developer ships an image that works perfectly in local testing, then the same application loses uploaded files after every restart in Kubernetes. The container logs look normal, the Deployment is healthy, and the team spends hours investigating application code that was never the real problem. The missing design decision was storage lifecycle: the team wrote important data into a place Kubernetes was allowed to throw away.

Volumes are where Pod design becomes operationally real. Containers are intentionally disposable, but applications still need files for configuration, credentials, temporary processing, shared handoff, and durable state. A CKAD candidate does not need to administer the storage backend, yet they must know how to request storage, mount it safely, and diagnose why a Pod cannot see the files it expects.

The exam also rewards precision under time pressure. A single wrong `mountPath`, a missing `volumeMounts` entry, or an accidental ConfigMap directory overlay can turn a valid-looking manifest into a broken workload. This module teaches the design reasoning first, then the YAML patterns, then the debugging workflow you can apply when the scheduler, kubelet, or container process reports that storage is not behaving as intended.

> **The Workspace Analogy**
>
> A container filesystem is like writing notes on a borrowed whiteboard; it is useful while the session lasts, but nobody promises the writing survives when the room is reset. An `emptyDir` is like a shared table assigned to one meeting; everyone in that meeting can use it, but it is cleared when the meeting ends. A PersistentVolumeClaim is like a reserved storage locker; the application can come back later and find the stored files even after the original Pod is gone.

---

## Core Content

### 1. Build the Storage Mental Model Before Writing YAML

Kubernetes separates the volume source from the place where a container sees that source. [The `spec.volumes` list says what storage exists for the Pod, while each container's `volumeMounts` list says where that storage appears inside that particular container](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#how-volumes-work). This two-part model is the root of most volume bugs: a filesystem volume needs a container mount to appear at a path, though even an unused PVC reference in `spec.volumes` can prevent scheduling.

A Pod can have several volumes, and each container can mount different subsets of those volumes at different paths. This is powerful because a sidecar can share a scratch directory with the main container, while a Secret can be mounted only into the container that needs credentials. It also means you must reason at container scope, not just Pod scope, when debugging file visibility.

The volume `name` is the key that joins the two lists. Kubernetes matches each `volumeMounts` entry to a `spec.volumes` entry by that name, not by position or by path. The API server rejects a mount whose name matches no volume, so that typo fails at apply time. The reverse mistake is quieter. A volume that no container mounts is valid, and it simply never appears in any container's filesystem.

```text
+--------------------------------------------------------------------------------+
| Pod: report-runner                                                             |
|                                                                                |
|  +------------------------------+        +----------------------------------+  |
|  | Container: generator          |        | Container: web                   |  |
|  |                              |        |                                  |  |
|  | /work  -> volume: scratch    |        | /usr/share/nginx/html -> scratch |  |
|  | /conf  -> volume: app-config |        |                                  |  |
|  +------------------------------+        +----------------------------------+  |
|                                                                                |
|  Pod volume sources:                                                           |
|  - scratch: emptyDir, exists only for this Pod's lifetime                      |
|  - app-config: ConfigMap, files generated from ConfigMap keys                  |
+--------------------------------------------------------------------------------+
```

Read the diagram from the bottom up. The Pod declares two sources, `scratch` and `app-config`. The generator mounts both of them, while the web container mounts only `scratch`. The web container therefore cannot read the configuration files, even though they exist in the same Pod. That asymmetry is deliberate, and it keeps each container's view of the filesystem as small as its job requires.

The first design question is not "Which YAML field do I need?" but "What lifecycle should this data have?" Data that can be recomputed after a Pod replacement usually belongs in `emptyDir` or the container filesystem. Data that must survive Pod replacement belongs behind a PersistentVolumeClaim. Configuration and credentials are not application state, so they normally come from ConfigMap, Secret, or projected volumes.

It helps to name three separate lifetimes before you choose a source. Files in the container filesystem last until the container restarts, because the kubelet starts the new container with a clean state. Files in a Pod volume such as `emptyDir` last until the Pod leaves its node. Files on a claim outlive both of those events. Most storage bugs come from attaching data to the wrong one of these lifetimes.

| Design Question | If the Answer Is Yes | Likely Volume Pattern | Why This Choice Fits |
|---|---|---|---|
| Should the data disappear when the Pod is deleted? | Yes | `emptyDir` | The lifecycle matches one Pod, which keeps cleanup simple and predictable. |
| Should two containers in the same Pod exchange files? | Yes | `emptyDir` | The shared volume gives both containers a common filesystem location. |
| Should the file content come from Kubernetes API objects? | Yes | ConfigMap, Secret, or projected volume | The content is managed separately from the image and can be mounted as files. |
| Should the data survive Pod deletion or replacement? | Yes | PersistentVolumeClaim | The claim decouples application data from the Pod's lifecycle. |
| Should the Pod inspect files on the node itself? | Rarely | `hostPath` | This couples the Pod to a node and is mainly useful for node-level tooling or labs. |

> **Active learning prompt:** Before reading further, classify three application paths from a real service you know: logs, uploaded files, and runtime cache. Decide whether each path should be container-local, `emptyDir`, ConfigMap or Secret backed, or PVC backed, then explain what failure would prove your choice wrong. This makes the design decision concrete before you touch manifests, because the best storage pattern is always defined by the failure contract.

The second design question is "Who needs to see this data?" Separate mounts limit direct exposure because a volume mounted into one container is not mounted into the others by default. With `shareProcessNamespace: true`, however, another container may still reach files through `/proc/$pid/root`, subject to filesystem permissions. Keeping mounts scoped to the containers that need them lets you grant a sidecar access to a shared directory without mounting database credentials into it, or mount a read-only ConfigMap into the application while leaving a writable scratch volume at a different path.

The third design question is "What existing files are at the mount path?" Mounting a volume at a directory path hides the image's original files at that path for the lifetime of the container. That is not a merge operation, and many teams discover this only after moving from local Docker workflows to Kubernetes. If the image has useful defaults under `/etc/app` and you mount a ConfigMap at `/etc/app`, the ConfigMap view replaces the directory contents visible to the process.

A practical way to apply these questions is to write a one-line contract for each path before you write YAML. For example, `/work` holds Pod-lifetime scratch shared by two containers, while `/config` holds read-only settings from one ConfigMap. Once the contracts exist, every volume and mount field should trace back to one of them. A field that traces back to nothing is worth a second look.

### 2. Use `emptyDir` for Pod-Lifetime Scratch and Sharing

[An `emptyDir` volume is created when the Pod is assigned to a node and exists as long as that Pod object exists on that node. If a container crashes and restarts inside the same Pod, the `emptyDir` contents remain. A Pod is never rescheduled to another node; if it is deleted, evicted, or replaced by a controller rollout, the replacement Pod gets a new UID and a fresh `emptyDir`, and the old contents are gone](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-fault-recovery).

That lifecycle makes `emptyDir` ideal for temporary files, intermediate processing, and handoff between containers. It is not a durable storage solution, but it is often the right answer for multi-container Pods because both containers can mount the same volume. In CKAD tasks, `emptyDir` commonly appears with init containers, sidecars, and adapters that prepare or transform files before the main container reads them. (Pattern only: save as `emptydir-demo.yaml` in a disposable cluster; the reader waits for the file so it does not race the writer.)

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: emptydir-demo
spec:
  containers:
  - name: writer
    image: busybox:1.36
    command: ["sh", "-c", "date > /data/message && sleep 3600"]
    volumeMounts:
    - name: shared
      mountPath: /data
  - name: reader
    image: busybox:1.36
    command: ["sh", "-c", "until test -s /data/message; do sleep 1; done; while true; do cat /data/message; sleep 30; done"]
    volumeMounts:
    - name: shared
      mountPath: /data
  volumes:
  - name: shared
    emptyDir: {}
```

```bash
kubectl apply -f emptydir-demo.yaml
kubectl wait --for=condition=Ready pod/emptydir-demo --timeout=90s
kubectl logs emptydir-demo -c reader
```

The important observation is that the `reader` container can see the file created by the `writer` container because both mount the same volume name. If you removed the `volumeMounts` entry from `reader`, the volume would still exist at Pod scope, but the reader process would not see `/data/message`. This is why volume bugs often look like ordinary application file-not-found errors, because the Pod can be mounted correctly at the high level yet miss the exact path the process reads.

On the default disk medium, `emptyDir` shares space with container logs and writable layers and can trigger kubelet eviction if usage exceeds `sizeLimit`. A [memory-backed `emptyDir` (`tmpfs`)](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir) caps this volume with `sizeLimit`, while writes count toward the writing container's memory limit (without memory limits, `tmpfs` can grow up to node allocatable memory). Pair `sizeLimit` with container memory limits to avoid OOM kills or node pressure (pattern only).

```yaml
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

`emptyDir` is also a clean fit for init-container preparation. An init container can populate a directory, exit successfully, and leave the files for the main container. This avoids building runtime-generated files into the image while still keeping the final container simple, and it makes it easier to reason about startup sequencing when the write path must happen before serving traffic (pattern only).

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: init-volume-demo
spec:
  initContainers:
  - name: prepare-site
    image: busybox:1.36
    command: ["sh", "-c", "echo '<h1>ready</h1>' > /site/index.html"]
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

> **Active learning prompt:** Predict what happens if the `nginx` container crashes and restarts in the same Pod after the init container wrote `index.html`. Then predict what happens if you delete the Pod and create a new one from the same manifest.

<details>
<summary>Check your prediction</summary>

A container restart is not the same thing as Pod replacement. The `emptyDir` survives container restarts within the same Pod, so `nginx` still sees `index.html` after crashing—which can hide durability bugs if you only test container restarts. Eviction or manual Pod deletion destroys the old `emptyDir`, and any files from that Pod are lost; only when a controller or user creates a replacement Pod does that new Pod receive a fresh `emptyDir` (and re-run the init container).

</details>

### 3. Mount ConfigMaps and Secrets as Files Without Hiding Needed Directories

[ConfigMap and Secret volumes turn Kubernetes API object data into files inside a container. Each key becomes a file by default, and the file content is the value stored under that key](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#populate-a-volume-with-data-stored-in-a-configmap). This keeps configuration out of the image while presenting ordinary files to applications (pattern only: create `app-config`, then save and apply `config-demo.yaml`).

```bash
kubectl create configmap app-config \
  --from-literal=log_level=debug \
  --from-literal=api_url=http://api.default.svc.cluster.local
```

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: config-demo
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ["sh", "-c", "cat /config/log_level; cat /config/api_url; sleep 3600"]
    volumeMounts:
    - name: config
      mountPath: /config
      readOnly: true
  volumes:
  - name: config
    configMap:
      name: app-config
```

```mermaid
graph LR
    ConfigMap["ConfigMap: app-config"] --> KeyA["key: log_level"]
    ConfigMap --> KeyB["key: api_url"]
    KeyA --> FileA["/config/log_level"]
    KeyB --> FileB["/config/api_url"]
    Container["Container process"] --> FileA
    Container --> FileB
```

The diagram shows why ConfigMap volume mounts are convenient: the application reads files, while Kubernetes supplies the file content. The application does not need to call the Kubernetes API, and this reduces coupling between the image and environment values. The trade-off is that a full directory mount changes what the process sees at that mount path.

If the image already contains files under `/etc/nginx/conf.d`, mounting a ConfigMap there hides those image files (such as `default.conf`). Kubernetes mounts a filesystem at the target path rather than merging directories, so the mounted volume replaces the image directory view (pattern only: apply after creating `app-config`).

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: config-directory-overlay
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ["sh", "-c", "ls -la /etc/app && sleep 3600"]
    volumeMounts:
    - name: config
      mountPath: /etc/app
      readOnly: true
  volumes:
  - name: config
    configMap:
      name: app-config
```

[When you need only one file, use `items` to choose the key and `subPath` to mount that single file at a precise location. This preserves sibling files, but `subPath` mounts do not receive automatic ConfigMap or Secret updates](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically) (pattern only: create `single-file-config`, then save and apply `config-subpath-demo.yaml`).

```bash
kubectl create configmap single-file-config \
  --from-literal=config.yaml='mode: safe'
```

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: config-subpath-demo
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ["sh", "-c", "cat /etc/app/config.yaml && sleep 3600"]
    volumeMounts:
    - name: config
      mountPath: /etc/app/config.yaml
      subPath: config.yaml
      readOnly: true
  volumes:
  - name: config
    configMap:
      name: single-file-config
      items:
      - key: config.yaml
        path: config.yaml
```

[Secrets use the same volume pattern for sensitive values such as passwords, tokens, and private keys. Secret volumes are always mounted read-only from memory-backed storage (`tmpfs`)](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#secret); use a separate volume for writable files. Treat Secret volumes as one layer in a secrets strategy alongside encryption, rotation, and audit controls (pattern only: create `db-creds`, then save and apply `secret-demo.yaml`).

```bash
kubectl create secret generic db-creds \
  --from-literal=username=admin \
  --from-literal=password=secret123
```

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: secret-demo
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ["sh", "-c", "ls -lL /secrets && cat /secrets/username && sleep 3600"]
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

File modes matter when applications run as non-root users. Secret files default to mode `0644` (YAML `0400` equals decimal `256`, and individual `items` can override it). On Linux, Pod-level `fsGroup` can also add group read access (making `0400` appear as `0440` on the target file), while `fsGroupChangePolicy` does not apply to Secret, ConfigMap, or `emptyDir` volumes. If a process cannot read a Secret file, check `id`, the symlink target with `ls -lL`, `runAsUser`, and `fsGroup` before assuming the Secret data is missing.

### 4. Combine Multiple Sources with Projected Volumes

[A projected volume combines ConfigMaps, Secrets, Downward API fields, `serviceAccountToken`, `clusterTrustBundle`, and `podCertificate` sources into one directory with explicit paths](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/). Unlike a generic Secret projection, `serviceAccountToken` defaults to a 3,600 s TTL (min 600 s) and rotates after 80% of TTL or 24 hours, so apps must reread it (pattern only: create both objects, then save and apply `projected-demo.yaml` without printing the token).

```bash
kubectl create configmap projected-config \
  --from-literal=app.properties='feature=true'
kubectl create secret generic projected-secret \
  --from-literal=token=abc123
```

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: projected-demo
  labels:
    app: projected-demo
    tier: lesson
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ["sh", "-c", "cat /projected/config/app.properties; cat /projected/pod/labels; test -s /projected/secret/token && echo 'token present'; sleep 3600"]
    volumeMounts:
    - name: all-runtime-inputs
      mountPath: /projected
      readOnly: true
  volumes:
  - name: all-runtime-inputs
    projected:
      sources:
      - configMap:
          name: projected-config
          items:
          - key: app.properties
            path: config/app.properties
      - secret:
          name: projected-secret
          items:
          - key: token
            path: secret/token
      - downwardAPI:
          items:
          - path: pod/labels
            fieldRef:
              fieldPath: metadata.labels
```

Projected volumes reduce mount clutter inside the container, but they can make ownership of each file less obvious to a future maintainer. Use explicit `items` and meaningful paths so the volume contents explain themselves. In an exam setting, projected volumes are usually worthwhile when the task explicitly asks to combine multiple inputs in one directory, and they become risky when shared file provenance needs to be inspected quickly.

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

Do not use projected volumes just because they look tidy. Separate mounts are clearer when an application has distinct directories such as `/etc/app`, `/var/run/secrets`, and `/tmp/work`. Use the pattern that makes the runtime contract easiest to inspect and debug, then validate each mount path with `k exec` once the Pod is running.

### 5. Request Durable Storage with PersistentVolumeClaims

A PersistentVolumeClaim is a developer-facing request for durable storage. The cluster administrator or storage provisioner handles the backing PersistentVolume, while the workload references the claim by name. In CKAD work, you normally create or use the PVC and mount it into a Pod; you are not expected to design the storage backend (pattern only: save as `data-pvc.yaml` and `pvc-demo.yaml`, then apply both before inspecting).

```yaml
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
```

[A standalone PVC's lifecycle is separate from the Pod lifecycle: if the Pod is deleted, the claim remains until you delete it (unlike a generic ephemeral claim, which is Pod-owned)](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/). After claim deletion, the PV's reclaim policy decides what happens to backing storage (dynamically provisioned PVs inherit the StorageClass policy, which defaults to `Delete`; `Retain` needs manual reclamation; `Recycle` is deprecated). Supported claims can expand by increasing `resources.requests.storage` when `allowVolumeExpansion: true`, but shrinking is unsupported.

```yaml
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

[PVC access modes describe storage capabilities and guide PVC-to-PV matching; RWO, ROX, and RWX alone provide no write protection or application-level locking](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes). `ReadWriteOnce` allows multiple Pods on one node to mount the volume read-write, while `ReadWriteOncePod` restricts read-write use to one Pod cluster-wide. Claims do not always have to request a StorageClass: omitting `storageClassName` uses a default class if one exists, setting `storageClassName: ""` requests a classless static PV and disables dynamic provisioning, and for dynamic provisioning the class's provisioner determines which access modes are supported.

| Access Mode | Short Name | What It Allows | Common Developer Interpretation |
|---|---|---|---|
| `ReadWriteOnce` | RWO | One node can mount the volume read-write (multiple Pods on that node may share it). | Good for one writable Pod replica or workloads pinned by controller behavior. |
| `ReadOnlyMany` | ROX | Many nodes can mount the volume read-only. | Useful for shared reference data that many Pods read but do not modify. |
| `ReadWriteMany` | RWX | Many nodes can mount the volume read-write. | Required for true multi-node shared writes, if the PV or provisioner supports it. |
| `ReadWriteOncePod` | RWOP | One Pod can mount the volume read-write across the cluster. | Useful for single-Pod exclusivity; supported only for CSI volumes with compatible drivers and sidecars. |

[A PVC can stay `Pending` when no matching PersistentVolume exists, dynamic provisioning cannot satisfy the request, or the StorageClass uses `volumeBindingMode: WaitForFirstConsumer`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode) (which intentionally delays binding until a Pod consumes the claim—note that `Immediate` is the default and setting `nodeName` bypasses the scheduler). Check the binding mode before assuming a `Pending` claim is broken.

```bash
kubectl apply -f data-pvc.yaml
kubectl apply -f pvc-demo.yaml
kubectl get pvc
kubectl describe pvc data-pvc
kubectl describe pod pvc-demo
```

When you see a Pod stuck in `Pending`, check the PVC before changing the container command. A missing or unbound claim is not an application bug. Kubernetes events usually tell you whether the scheduler is waiting for a claim to bind, whether the claim name is wrong, or whether the storage class cannot provision the requested volume.

### 6. Use `hostPath` Sparingly and Understand the Coupling

A `hostPath` volume mounts a path from the node filesystem into the Pod. It couples the Pod to node-local files—if a replacement Pod lands on another node, the path may differ or be missing. The `Baseline` [Pod Security Standard](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/#baseline) forbids `hostPath`, even read-only mounts can expose node credentials and are not recursively read-only by default, and usage is outside Pod ephemeral-storage accounting (pattern only).

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: hostpath-demo
spec:
  containers:
  - name: inspector
    image: busybox:1.36
    command: ["sh", "-c", "ls -la /host-tmp && sleep 3600"]
    volumeMounts:
    - name: host-tmp
      mountPath: /host-tmp
      readOnly: true
  volumes:
  - name: host-tmp
    hostPath:
      path: /tmp
      type: Directory
```

[The `type` field controls node-path checks: an empty `type` skips checks, `Directory` requires an existing directory, `DirectoryOrCreate` creates one (`0755`), `FileOrCreate` creates a file (`0644`) if its parent exists, and `File`, `Socket`, `CharDevice`, and `BlockDevice` require that exact type](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath-volume-types). Use `type` deliberately and avoid treating `hostPath` as a replacement for persistent storage.

For CKAD-style development work, `hostPath` is rarely the best default. If the application needs durable data, prefer a PVC. If it needs scratch space, prefer `emptyDir`. If it needs node diagnostics or access to a specific node file path, then `hostPath` may be appropriate because the coupling is the point of the design.

### 7. Mount Paths, `subPath`, and File Visibility

Volume mounts operate at filesystem paths, and path choice determines what the application can see. A directory mount at `/data` makes the volume appear as the directory `/data`. A single-file `subPath` mount at `/etc/app/config.yaml` makes one file appear at that exact path. Both patterns are valid, but they solve different problems.

| Pattern | Example Mount | Strength | Risk |
|---|---|---|---|
| Full directory mount | `/config` | Simple, updates are easier to reason about for ConfigMap and Secret volumes. | Hides any image files already present at that directory path. |
| Specific keys with `items` | `/config` with selected files | Keeps only the files the application should read. | Still replaces the mounted directory view. |
| Single file with `subPath` | `/etc/app/config.yaml` | Preserves other files in the image directory. | Does not receive live ConfigMap or Secret updates like normal directory projection. |
| Separate mounts | `/config`, `/secrets`, `/work` | Clear path ownership and default mount isolation (unless `shareProcessNamespace: true` exposes `/proc/$pid/root`). | More verbose manifest, especially for many small inputs. |

> **Active learning prompt:** An image has default files at `/etc/nginx/conf.d`, and the task asks you to add one custom server block without hiding the others. Which mount pattern would you choose, and what update behavior trade-off would you accept?

<details>
<summary>Compare your choice</summary>

Use a single-file `subPath` mount (such as `mountPath: /etc/nginx/conf.d/custom.conf` with `subPath: custom.conf`) so `/etc/nginx/conf.d/default.conf` stays visible. The trade-off is that `subPath` mounts do not receive automatic ConfigMap updates, so you must replace the Pod to apply changes.

</details>

The safest debugging habit is to inspect from inside the container after applying `config-subpath-demo.yaml` and `secret-demo.yaml` and waiting for both Pods to become Ready (pattern only). Because ConfigMap and Secret mounts expose entries as symlinks to a hidden data directory, pass `-L` (`ls -lL`) to inspect the target file's actual owner, group, and mode.

```bash
kubectl wait --for=condition=Ready pod/config-subpath-demo pod/secret-demo --timeout=90s
kubectl exec config-subpath-demo -- ls -la /etc/app
kubectl exec config-subpath-demo -- cat /etc/app/config.yaml
kubectl exec secret-demo -- id
kubectl exec secret-demo -- ls -lL /secrets/password
```

`subPath` is not bad, but it is often overused. Choose it when you need to place one file into a directory that must keep image-provided files. Avoid it when your main goal is live configuration updates from ConfigMaps or Secrets. In that case, mount the ConfigMap or Secret as a directory and design the application to read from that mounted directory.

### 8. Debug Volume Problems in a Predictable Order

Volume troubleshooting is easier when you separate Kubernetes object state from container runtime symptoms. First, confirm the referenced objects exist. Second, check Pod events for scheduling and `FailedMount` warnings, and confirm `PodReadyToStartContainers` becomes `True` (a successful mount need not produce a success event). Third, inspect the container filesystem. Fourth, evaluate permissions and user IDs.

The order matters because each layer depends on the one before it. The kubelet cannot mount a required ConfigMap that does not exist (whereas an `optional: true` reference yields an empty mount), and a process cannot read a file that was never mounted. Checking permissions first wastes time when the real problem is a missing object. Work from the API objects inward toward the process, and stop at the first layer that shows a failure.

Each layer also has its own evidence source. Object existence is visible from the API. Scheduling and mount outcomes appear in Pod events and Pod status. Inspect the application's view of filesystem contents inside the running container (even though the same data may also be accessible on the host or through another mount). Permissions depend on both the target file mode and process identity (pattern only: replace `<pod>` with a created Pod such as `pvc-demo`).

```bash
kubectl get pod
kubectl describe pod <pod>
kubectl get pvc
kubectl describe pvc data-pvc
kubectl get configmap app-config
kubectl get secret db-creds
```

The Pod event stream is usually the fastest source of truth for mount failures. A typo in a required ConfigMap name, a missing required Secret, or an unbound PVC appears before the application process even has a chance to run; also check `optional`, the namespace, and requested keys. If events are clean but the application fails, move inside the container and inspect the actual path, because Kubernetes can successfully satisfy scheduling and mount logic while still delivering a runtime path mismatch.

Namespace scope is a quiet source of confusion at this step. A Pod can only reference a ConfigMap, Secret, or PersistentVolumeClaim in its own namespace. An object with the correct name in another namespace does not satisfy the reference, so the Pod still reports it as missing. Confirm which namespace your current context targets before you decide that the object exists.

Watch the Pod status while you read events. An unbound claim usually keeps the Pod in `Pending`, as the worked PVC example later shows. A missing required ConfigMap or Secret usually lets the Pod schedule while its containers stay Waiting (`ContainerCreating`, or `PodInitializing` when init containers are present). Check the event message and container waiting reason to distinguish a mount failure from image pulling or other startup work.

| Symptom | Most Likely Cause | What to Check First | Practical Fix |
|---|---|---|---|
| Pod stays `Pending` and references storage in events. | PVC is missing, unbound, or waiting for `WaitForFirstConsumer`/provisioning. | `kubectl get pvc` and `kubectl describe pvc <name>`. | Check binding mode first; create the claim, fix `claimName`, or recreate an unbound PVC with a compatible spec (PVC specs are immutable after creation except supported expansion on bound claims; verify no data is lost before deleting). |
| Pod fails with ConfigMap or Secret not found. | The volume source name does not match an existing object in the namespace. | `kubectl get configmap` or `kubectl get secret` in the same namespace. | Create the object or correct the `name` or `secretName` field. |
| Application reports file not found. | The container did not mount the volume at the path the app reads. | `kubectl exec <pod> -- ls -la <path>`. | Align `mountPath`, app config, and file names. |
| Application reports permission denied. | File mode, owner, `runAsUser`, or group access is wrong. | `kubectl exec <pod> -- id` and `ls -lL` on the mounted target files. | Set `defaultMode`, `runAsUser`, or `fsGroup` to match the process. |
| ConfigMap update does not take effect in the container. | Propagation delay, `subPath` mount (never updated), or the app cached the old value. | Read the mounted file first (`kubectl exec`), then check `subPath` and app reload behavior. | Allow for kubelet sync delay; for `subPath`, replace the Pod or switch to a directory mount; if the file updated, reload or replace the app. |
| Files disappear after rollout or manual Pod deletion. | Data was stored in container filesystem or `emptyDir`. | Check whether a PVC backs the path. | Move durable data to a PersistentVolumeClaim. |

Three runtime symptoms look alike but point to different layers. A missing file usually means the mount path or key name is wrong. A directory that lacks the image's own files often means a volume is mounted over that path. A file whose bytes are still old points to kubelet sync/cache propagation delay or `subPath` snapshot behavior, whereas a freshly updated file with unchanged behavior points to application caching. Naming the symptom precisely narrows the next check to one field.

A common permission fix is to run the process with a known container user (`runAsUser`/`runAsGroup`) and set Pod-level `fsGroup` for volume types that support ownership changes, checking the storage/CSI driver and effective permissions (pattern only: delete `pvc-demo` first if it still uses `data-pvc` on another node).

```yaml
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
    command: ["sh", "-c", "id && echo ok > /data/result.txt && sleep 3600"]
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

Do not blindly add `fsGroup` to every Pod. [It changes ownership behavior for supported volume types, can be delegated to a CSI driver at mount time, and may add startup overhead for large volumes](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/#delegating-volume-permission-and-ownership-change-to-csi-driver). Use it when the symptom points to group access or when the application image is intentionally non-root and needs write access to a mounted filesystem, and then re-validate both startup time and file permissions together.

Change one field per attempt when you fix a volume problem. If you rename the claim, move the mount path, and add `fsGroup` in one edit, you cannot tell which change helped. You also cannot tell whether another edit created a new problem. After each change, repeat the same check that exposed the failure and confirm that the evidence has moved.

### 9. Worked Example: Share Generated Content Between Containers

**Problem:** A team wants one container to generate a static report and another container to serve it with NGINX. Their first attempt writes the report into the generator container's local filesystem, so the web container returns the default NGINX page instead of the generated report. The design issue is not the web server itself; it is shared storage visibility across containers in the same Pod.

**Step 1: Identify the lifecycle and sharing requirement.** The report only needs to exist for the lifetime of the Pod, and both containers are in the same Pod. That points to `emptyDir`, not a PVC. The data is shared but not durable, so persistent storage would add unnecessary complexity and the wrong durability expectation.

**Step 2: Mount the same volume into both containers.** The generator writes to `/work`, while NGINX serves from `/usr/share/nginx/html`. Because a regular container with no readiness probe is ready immediately before writing its first file, add a `readinessProbe` on `generator` and write atomically via a temporary file (pattern only: save as `report-pod.yaml`).

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: report-pod
  labels:
    app: report-pod
spec:
  containers:
  - name: generator
    image: busybox:1.36
    command:
    - sh
    - -c
    - |
      while true; do
        { date; echo "report generated by sidecar"; } > /work/index.html.tmp
        mv /work/index.html.tmp /work/index.html
        sleep 60
      done
    readinessProbe:
      exec:
        command: ["test", "-s", "/work/index.html"]
      periodSeconds: 1
    volumeMounts:
    - name: report
      mountPath: /work
  - name: web
    image: nginx:1.27-alpine
    ports:
    - containerPort: 80
    volumeMounts:
    - name: report
      mountPath: /usr/share/nginx/html
  volumes:
  - name: report
    emptyDir: {}
```

**Step 3: Apply and verify from both containers.** The generator writes `index.html` before becoming Ready, and the web container sees the same file at its own mount path.

```bash
kubectl apply -f report-pod.yaml
kubectl wait --for=condition=Ready pod/report-pod --timeout=90s
kubectl exec report-pod -c generator -- cat /work/index.html
kubectl exec report-pod -c web -- cat /usr/share/nginx/html/index.html
```

**Step 4: Interpret the result.** An unknown volume name is rejected at apply time; if two running containers cannot see the same file, check whether they mount different declared volumes, miss a `volumeMounts` entry, or use a different `mountPath` or `subPath`. Trace each container's `volumeMounts` against the command outputs and correct the single field that blocks visibility.

**Step 5: Connect the pattern to the exam.** When a task says that two containers in one Pod must exchange files, reach for `emptyDir` first unless the task explicitly requires data to survive Pod deletion. The key implementation detail is mounting the same volume name into every container that needs access. In practice, you can decide in seconds by asking two questions: is the data durable, and how many containers need it?

### 10. Worked Example: Diagnose a Pod Blocked by a PVC

**Problem:** A Pod named `uploads-api` stays in `Pending` after deployment. The application image is valid, and the command is simple, but the Pod never starts. The manifest references a volume named `uploads` using `persistentVolumeClaim.claimName: uploads-pvc`. This usually means the failure is storage dependency before runtime behavior starts.

**Step 1: Create the Pod and inspect events.** Apply `uploads-api.yaml` before creating `uploads-pvc`, then check the scheduling events for the missing-claim message (pattern only).

```yaml
apiVersion: v1
kind: Pod
metadata: { name: uploads-api }
spec:
  containers:
  - name: api
    image: nginx:1.27-alpine
    volumeMounts: [{ name: uploads, mountPath: /uploads }]
  volumes:
  - name: uploads
    persistentVolumeClaim: { claimName: uploads-pvc }
```

```bash
kubectl apply -f uploads-api.yaml
kubectl describe pod uploads-api
```

**Step 2: Inspect PVC state.** If the event mentions a claim, check whether the claim exists and whether it is bound. A missing claim and a pending claim require different fixes, and this is the key branch point before guessing at image-level changes.

```bash
kubectl get pvc
kubectl describe pvc uploads-pvc
```

**Step 3: Fix the right failure.** If the PVC is missing, create it or correct the Pod's `claimName`. If the PVC exists but is `Pending`, check the StorageClass `volumeBindingMode`, requested storage, and access mode. In a CKAD environment with dynamic provisioning, a simple claim may bind automatically once a consumer Pod exists, so distinguish configuration errors from environment capacity and quota constraints.

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: uploads-pvc
spec:
  accessModes:
  - ReadWriteOnce
  resources:
    requests:
      storage: 1Gi
```

**Step 4: Re-check the Pod after the claim binds.** Once the claim binds, recheck scheduling, PV node affinity, and attach/mount events (`Immediate` binding can still leave a Pod unschedulable if the PV's node affinity conflicts with the Pod). Read container logs only once the container has started.

```bash
kubectl apply -f uploads-pvc.yaml
kubectl wait --for=condition=Ready pod/uploads-api --timeout=120s
kubectl get pvc uploads-pvc
kubectl describe pod uploads-api
```

**Step 5: Explain the lesson.** A `Pending` Pod with an unbound PVC is not fixed by changing `command`, `args`, or container ports. The Pod is waiting for a storage contract to become valid. CKAD troubleshooting is faster when you follow the dependency chain instead of guessing from the application name, and the same chain applies across tasks that involve secrets, config, and PVCs.

### 11. Worked Example: Preserve Image Defaults While Adding One Config File

**Problem:** A container image ships default files under `/etc/app`, but the team needs to provide `/etc/app/config.yaml` from a ConfigMap. Their first manifest mounts the ConfigMap at `/etc/app`, and the application fails because the other default files are hidden. The fix is to preserve existing files while still introducing one new file without changing image content.

**Step 1: Recognize the overlay behavior.** A directory volume mount replaces the visible contents of the target directory from the container's point of view. Kubernetes did not delete the image files, but the mounted volume hides them at that path. Read this as a filesystem-level override, not a file merge.

**Step 2: Create a ConfigMap with the one file the app needs.** The key should match the file name you plan to mount through `subPath`, because `subPath` selects a single entry from the volume (pattern only: create `app-file-config`, then save and apply `single-config-file.yaml`; to observe sibling defaults preserved alongside the new file, mount into a directory that ships image defaults such as NGINX's `/etc/nginx/conf.d`).

```bash
kubectl create configmap app-file-config \
  --from-literal=config.yaml='mode: production'
```

**Step 3: Mount the key as a single file.** The `mountPath` is the final file path inside the container, and `subPath` names the file from the volume. This keeps the rest of `/etc/app` visible from the image and avoids replacing all defaults with one config source.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: single-config-file
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ["sh", "-c", "cat /etc/app/config.yaml && sleep 3600"]
    volumeMounts:
    - name: app-file-config
      mountPath: /etc/app/config.yaml
      subPath: config.yaml
      readOnly: true
  volumes:
  - name: app-file-config
    configMap:
      name: app-file-config
```

**Step 4: Record the trade-off.** This pattern solves the directory overlay problem, but the mounted file behaves like a snapshot for update purposes. If the team requires live config refresh, they should mount the ConfigMap as a directory and configure the application to read from that directory instead.

**Step 5: Verify the file from inside the container.** The fastest confidence check is to read the exact path the app uses. If that path works but the app still fails, the remaining issue is likely application-level parsing, not Kubernetes volume wiring. That split keeps your troubleshooting efficient because you no longer waste cycles checking mounts that already satisfy the filesystem contract.

```bash
kubectl apply -f single-config-file.yaml
kubectl wait --for=condition=Ready pod/single-config-file --timeout=90s
kubectl exec single-config-file -- cat /etc/app/config.yaml
```

### 12. Decision Checklist for CKAD Volume Tasks

When a CKAD task mentions files, pause long enough to classify the file before writing YAML. The storage choice is usually clear once you identify lifecycle, visibility, mutability, and security. This short design pass prevents most false starts.

Lifecycle is the first filter because it removes the most options. If the data must survive Pod deletion and remain accessible from the intended nodes, use a PersistentVolumeClaim backed by storage whose topology and access mode match those nodes (a `local` PV is still bound to its node's availability). If the data may vanish with the Pod, `emptyDir` or the container filesystem are both candidates. Visibility then narrows the choice: to share a filesystem directory between containers, mount the same Pod volume into both (Pods can also share localhost networking and IPC such as POSIX shared memory).

Mutability and security come next. Ask whether the process writes to the path or only reads from it. Configuration and credentials are read-only inputs, so mount them with `readOnly: true` and keep writable data on a separate path. Then ask which containers truly need each input. A Secret mounted into a sidecar that never reads it widens exposure without adding value.

| File Need | Strong Default | Reasoning Shortcut | Red Flag |
|---|---|---|---|
| Temporary scratch data for one Pod | `emptyDir` | Data can disappear with the Pod. | Requirement says data must survive replacement. |
| Handoff between init and app container | `emptyDir` | Both containers share a Pod-scoped directory. | Handoff must remain after Pod deletion. |
| Application config file | ConfigMap volume | Kubernetes owns non-sensitive configuration separately from the image. | Mounting over a directory with required image files. |
| Password or token file | Secret volume | Sensitive data should not be baked into the image or plain ConfigMap. | Exposed to containers that do not need it, or copied into writable storage. |
| Durable uploaded data | PVC | Data lifecycle must outlive the Pod. | Multiple replicas write concurrently without RWX support. |
| Node filesystem inspection | `hostPath` | The node path itself is the target. | Used as a shortcut for normal application persistence. |

This checklist also keeps assessment aligned with real work. A senior developer does not memorize volume types in isolation; they map failure modes to lifecycle contracts by asking what happens first when something disappears. If the consequence of losing the file is harmless, do not over-engineer. If the consequence is data loss, do not hide behind a restartable Pod abstraction.

Use the checklist in both directions. When you write a manifest, it tells you which source fits each path. When you review a manifest someone else wrote, it tells you which red flag to look for first. An `emptyDir` holding user uploads, or a Secret exposed to containers that never read it, is a design smell even when the Pod runs cleanly today.

Under exam time pressure, this pass should take seconds rather than minutes. Read the task sentence that describes the file and note its lifecycle words, such as temporary, shared, survive, or restart. Those words usually decide the source before you open an editor. Spend the time you save on names and paths, because those fields cause most failures in the debug table.

---

## Did You Know?

- **ConfigMap and Secret volume updates are eventually reflected for ordinary directory mounts, but `subPath` mounts behave like snapshots.** If your application must receive live configuration changes, avoid single-file `subPath` unless you plan to replace the Pod on config changes—reloading the app against the same stale `subPath` file cannot refresh it.

- **An `emptyDir` survives container restarts but not Pod replacement.** This distinction matters because a crash loop inside one Pod may preserve temporary files, while a Deployment rollout creates a new Pod with a fresh empty directory.

- **Secret volume file modes can break non-root applications even when the Secret exists.** When a process runs with `runAsUser`, verify file mode, group access, and `fsGroup` before assuming Kubernetes failed to mount the Secret.

- **PVC access modes describe storage mount capabilities and claim-to-volume matching, not write protection or application-level locking.** `ReadWriteOnce` allows multiple Pods on the same node to mount the volume, and `ReadWriteMany` still needs application-safe concurrency when several Pods write to the same files.

---

## Common Mistakes

| Mistake | Why It Hurts | How to Fix It |
|---|---|---|
| Defining `spec.volumes` but forgetting the container `volumeMounts` entry. | The Pod has a volume source, but the container filesystem never receives a mount at the expected path. | Add a matching `volumeMounts` entry to every container that needs the volume. |
| Mounting a ConfigMap over a directory that contains required image files. | The mounted volume hides the original directory contents, so the application loses defaults it expected to read. | Mount to a dedicated directory or use `subPath` for one file while accepting the update trade-off. |
| Using `emptyDir` for user uploads or database files that must survive Pod deletion. | Data disappears during rollout, eviction, or manual replacement, causing real application data loss. | Use a PersistentVolumeClaim for durable state and verify the claim binds before relying on it. |
| Assuming a PVC problem is an image or command problem. | A Pod can stay `Pending` because storage is unavailable before the container ever starts. | Inspect `kubectl describe pod`, `kubectl get pvc`, and `kubectl describe pvc` before changing runtime fields. |
| Mounting Secrets without checking file permissions for a non-root process. | The Secret exists, but the application receives permission denied and may crash during startup. | Set appropriate `defaultMode`, `runAsUser`, `runAsGroup`, or Pod-level `fsGroup`. |
| Expecting `subPath` ConfigMap updates to appear automatically in a running container. | The file remains at the old content, which makes configuration changes look ignored. | Recreate or roll out a replacement Pod after updates (an in-place Pod restart preserves volumes), or avoid `subPath` when live updates are required. |
| Choosing `hostPath` as a shortcut for persistence. | The Pod becomes tied to node-local files and behaves differently when a replacement Pod lands on another node. | Use a PVC for application data unless the task explicitly requires node filesystem access. |
| Reusing the same `mountPath` for two volume mounts in one container. | The API server rejects duplicate `mountPath` values within one container. | Use separate directories such as `/config`, `/secrets`, `/work`, and `/data`, or combine sources in one `projected` volume. |

---

## Quiz

1. **Your team runs a Pod with two containers: one downloads a generated report, and the other serves files through NGINX. The report does not need to survive Pod deletion, but both containers must see it while the Pod is running. What volume pattern should you implement, and what would you verify after applying the manifest?**

   <details>
   <summary>Answer</summary>

   Use an `emptyDir` volume mounted into both containers. The downloader can mount it at a working path such as `/work`, while NGINX can mount the same volume name at `/usr/share/nginx/html`. After applying the manifest, verify that the file exists from both containers with `kubectl exec <pod> -c <container> -- cat <path>`. This checks the important design point: the volume source is shared at Pod scope, but each container only sees it where that container mounts it.

   </details>

2. **A Pod remains `Pending` after you add `persistentVolumeClaim.claimName: uploads-pvc` to its manifest. The image is known to work, and there are no application logs. What should you check first, and why is changing the command unlikely to help?**

   <details>
   <summary>Answer</summary>

   Check `kubectl describe pod <pod>`, `kubectl get pvc`, and `kubectl describe pvc uploads-pvc`. A Pod that references a missing or unbound PVC can be blocked before any container starts, which means the application command has not run yet. Changing `command` or `args` does not solve an unsatisfied storage dependency. Check the StorageClass `volumeBindingMode` first, then create the missing claim, fix `claimName`, or recreate an unbound PVC with a compatible spec (replacing the Pod if its claim reference changes, after checking for any existing data).

   </details>

3. **An application image contains defaults under `/etc/app`, but the team mounts a ConfigMap at `/etc/app` and the app starts failing because default files are missing. How would you preserve the defaults while still providing `/etc/app/config.yaml` from Kubernetes?**

   <details>
   <summary>Answer</summary>

   Mount the ConfigMap key as a single file using `subPath`, with `mountPath: /etc/app/config.yaml` and `subPath: config.yaml`. A full directory mount at `/etc/app` hides the image-provided directory contents, while a single-file `subPath` mount places one file at the desired path. Because `subPath` mounts never receive automatic updates, replace the Pod after config changes (or switch to a directory mount and make the application reopen the updated file; reloading the same stale `subPath` path cannot refresh it).

   </details>

4. **A non-root container mounts a Secret at `/secrets`, but the application reports permission denied while reading `/secrets/password`. The Secret exists and the Pod is running. What debugging commands and manifest fields would you use to resolve the issue?**

   <details>
   <summary>Answer</summary>

   Inspect the runtime user and the symlink target's actual file permissions with `kubectl exec <pod> -- id` and `kubectl exec <pod> -- ls -lL /secrets/password` (plain `ls -l` shows only the symlink). Then compare the target owner, group, and mode with the Secret volume's `defaultMode` and the container or Pod `securityContext`. Depending on the mismatch, set a readable `defaultMode`, align `runAsUser` and `runAsGroup`, or use Pod-level `fsGroup` so the process can read the mounted files without running as root.

   </details>

5. **A Deployment writes thumbnail cache files to an `emptyDir`. After each rollout, the service spends several minutes regenerating thumbnails, but no user data is lost. Should you change the volume to a PVC? Justify the decision instead of naming a volume type only.**

   <details>
   <summary>Answer</summary>

   The right choice depends on whether the warmup cost is acceptable. `emptyDir` is correct if the cache is disposable and regeneration time is tolerable, because it keeps storage simple and automatically clears stale files with each Pod. A PVC is justified if the warmup cost harms availability or creates expensive repeated work. The key reasoning is lifecycle and business impact: caches can be ephemeral, but a cache with unacceptable rebuild cost may deserve durable storage.

   </details>

6. **A team wants three replicas of an upload service to write to the same shared directory. They create one PVC with `ReadWriteOnce`, mount it in all replicas, and see inconsistent scheduling behavior. What design issue should you raise?**

   <details>
   <summary>Answer</summary>

   `ReadWriteOnce` allows read-write mounting by one node, so it is not a general solution for multi-node shared writes across replicas. The team should evaluate whether the application really needs shared filesystem writes, whether the PV or StorageClass provisioner supports `ReadWriteMany`, and whether the application is safe when several Pods write concurrently. If shared writes are not required, each replica should use its own storage pattern or write uploads to an external service designed for concurrency.

   </details>

7. **A ConfigMap is mounted as a directory at `/config`, and the application reads `/config/log_level`. After updating the ConfigMap, the file eventually changes in the container, but the application still behaves as if the old value is active. What Kubernetes behavior and application behavior do you need to separate?**

   <details>
   <summary>Answer</summary>

   Separate file projection from application reload behavior. Kubernetes eventually updates the mounted file for an ordinary ConfigMap directory mount, but the application might read the file only at startup or cache the value internally. Verify the file content with `kubectl exec <pod> -- cat /config/log_level`. If the file changed but behavior did not, restart or signal the application according to its reload mechanism. If the file did not change after propagation delay and `subPath` is used, replace the Pod (an in-place Pod restart preserves volumes) or change the template to mount the directory.

   </details>

---

## Hands-On Exercise

On a fresh Kubernetes {{exam-version ckad}} cluster, build a reporting Pod with four storage sources (`emptyDir`, ConfigMap, Secret, and PVC), test whether data survives Pod replacement with a PVC versus an `emptyDir`, and troubleshoot a missing ConfigMap mount. Use a new Bash session with Docker, kind v0.33.0, a compatible kubectl, and Docker Hub access. Draft each task and predict its output before opening the solution; run the blocks in order on this cluster only, and finish with Cleanup.

### Setup

Use a dedicated shell with `KUBECONFIG` unset. Setup creates a private kind cluster with the pinned image and kubeconfig, and refuses to replace an active lab.

```bash
start_volumes() {
  [[ ! -v vol_dir && ! -v KUBECONFIG && ! -v KIND_EXPERIMENTAL_PROVIDER ]] || { echo "Lab or cluster settings already present. Use a fresh shell or finish Cleanup." >&2; return 1; }
  vol_daemon=$(docker info --format '{{.ID}}') && [[ -n $vol_daemon ]] || { echo "Cannot identify Docker. Check the daemon." >&2; return 1; }
  vol_dir=$(mktemp -d /tmp/ckad-vol.XXXXXXXX) || { echo "Cannot create a private directory in /tmp." >&2; unset vol_dir; return 1; }
  vol_cluster=vol-$(basename "$vol_dir" | tr '[:upper:].' '[:lower:]-')
  unset vol_node
  export KUBECONFIG="$vol_dir/config" KIND_EXPERIMENTAL_PROVIDER=docker
  kind create cluster --name "$vol_cluster" --kubeconfig "$KUBECONFIG" --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 || { echo "Start failed. Stop here and follow recovery below." >&2; return 1; }
  vol_node=$(docker inspect --format '{{.Id}}' "$vol_cluster-control-plane") && [[ -n $vol_node ]] || { echo "Cannot record the node ID. Follow recovery below." >&2; return 1; }
  kubectl version || { echo "Cannot reach the lab API. Run cleanup_volumes." >&2; return 1; }
}
cleanup_volumes() {
  local names daemon node
  if [[ ! -v vol_dir ]]; then
    daemon=$(docker info --format '{{.ID}}') || return 1
    [[ -n ${lab_name:-} && -n ${lab_path:-} && -n $daemon && $daemon == "${lab_daemon:-}" ]] || return 1
    names=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
    [[ $'\n'$names$'\n' != *$'\n'"$lab_name"$'\n'* && ! -e $lab_path && ! -L $lab_path ]] || return 1
    echo "Verified $lab_name and its directory are gone."
    return 0
  fi
  [[ $vol_dir =~ ^/tmp/ckad-vol\.[[:alnum:]]{8}$ && $KUBECONFIG == "$vol_dir/config" && $vol_cluster == "vol-$(basename "$vol_dir" | tr '[:upper:].' '[:lower:]-')" ]] || { echo "Lab paths or name changed. Nothing removed." >&2; return 1; }
  if ! daemon=$(docker info --format '{{.ID}}') || [[ -z $daemon || $daemon != "$vol_daemon" || ${KIND_EXPERIMENTAL_PROVIDER:-} != docker ]]; then
    echo "Cannot confirm the original Docker daemon. Reconnect and retry." >&2; return 1
  fi
  names=$(kind get clusters) || { echo "Cannot list clusters. Retry cleanup." >&2; return 1; }
  if [[ $'\n'$names$'\n' == *$'\n'"$vol_cluster"$'\n'* ]]; then
    node=$(docker inspect --format '{{.Id}}' "$vol_cluster-control-plane") && [[ -n $node && $node == "${vol_node:-}" ]] || { echo "No matching node ID. Nothing removed. Follow recovery below." >&2; return 1; }
    kind delete cluster --name "$vol_cluster" --kubeconfig "$KUBECONFIG" || { echo "Cluster deletion failed. Retry cleanup." >&2; return 1; }
    names=$(kind get clusters) && [[ $'\n'$names$'\n' != *$'\n'"$vol_cluster"$'\n'* ]] || return 1
  fi
  rm -r -- "$vol_dir" || { echo "Cannot remove the lab directory. Check permissions." >&2; return 1; }
  lab_name=$vol_cluster lab_path=$vol_dir lab_daemon=$vol_daemon
  echo "Cleaned up $vol_cluster"
  unset vol_dir vol_cluster vol_node vol_daemon KUBECONFIG KIND_EXPERIMENTAL_PROVIDER
}
start_volumes
```

**Recovery.** Keep this shell. If setup failed, run `cleanup_volumes`. If it refuses because a cluster is listed without a matching ID, inspect `kind get clusters` on the original daemon; leave uncertain clusters alone. Only if you confirm this run created the node, set `vol_node=$(docker inspect --format '{{.Id}}' "$vol_cluster-control-plane")` and retry cleanup before restarting Setup.

### Step 1: Prepare the namespace, inputs, and claim

Create namespace `volumes-lab`, set it on the lab kubeconfig, create ConfigMap `report-config` (`mode=training`, `refresh_seconds=60`), Secret `report-token` (`token=lab-token-123`), and a 1Gi `ReadWriteOnce` PVC `report-audit-pvc` in `$vol_dir/report-audit-pvc.yaml`. Predict its phase before any Pod references it on kind's `standard` StorageClass.

<details>
<summary>Solution and checks</summary>

```bash
kubectl create namespace volumes-lab
kubectl config set-context --current --namespace=volumes-lab
kubectl create configmap report-config --from-literal=mode=training --from-literal=refresh_seconds=60
kubectl create secret generic report-token --from-literal=token=lab-token-123
cat > "$vol_dir/report-audit-pvc.yaml" <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata: { name: report-audit-pvc }
spec:
  accessModes: [ReadWriteOnce]
  resources: { requests: { storage: 1Gi } }
EOF
kubectl apply -f "$vol_dir/report-audit-pvc.yaml"
kubectl get storageclass standard -o jsonpath='binding={.volumeBindingMode}{"\n"}'
kubectl get pvc report-audit-pvc -o jsonpath='phase={.status.phase}{"\n"}'
```

</details>

### Step 2: Deploy the four-source Pod and inspect mounts

Write `$vol_dir/report-stack.yaml` with `fsGroup: 1000`. Init container `write-report` (`busybox:1.36`, `set -eu`) reads `/config/mode`, `/config/refresh_seconds`, and the byte length of `/secret/token` (a test-token length check, not authentication), logs `ls -l` and `ls -lL` on `/secret/token` without printing the value, writes `/site/index.html` (`emptyDir`), and appends `metadata.uid` to `/audit/runs.log` (PVC). Mount only the `emptyDir` and PVC into `web` (`nginx:1.27-alpine`). Predict what `ls -lL /secret/token` shows when `defaultMode: 0400` meets `fsGroup: 1000`.

<details>
<summary>Solution and checks</summary>

```bash
cat > "$vol_dir/report-stack.yaml" <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: report-stack
spec:
  securityContext: { fsGroup: 1000 }
  initContainers:
  - name: write-report
    image: busybox:1.36
    env:
    - name: POD_UID
      valueFrom: { fieldRef: { fieldPath: metadata.uid } }
    command:
    - sh
    - -c
    - |
      set -eu
      mode=$(cat /config/mode); refresh=$(cat /config/refresh_seconds)
      token_len=$(wc -c < /secret/token | tr -d ' ')
      ls -l /secret/token; ls -lL /secret/token
      printf '<h1>KubeDojo Volume Lab</h1>\n<p>Mode: %s</p>\n<p>Refresh: %ss</p>\n<p>Token length: %s</p>\n' \
        "$mode" "$refresh" "$token_len" > /site/index.html
      printf 'pod-uid=%s\n' "$POD_UID" >> /audit/runs.log
    volumeMounts:
    - { name: generated-site, mountPath: /site }
    - { name: report-config, mountPath: /config, readOnly: true }
    - { name: report-token, mountPath: /secret, readOnly: true }
    - { name: audit, mountPath: /audit }
  containers:
  - name: web
    image: nginx:1.27-alpine
    volumeMounts:
    - { name: generated-site, mountPath: /usr/share/nginx/html }
    - { name: audit, mountPath: /audit }
  volumes:
  - { name: generated-site, emptyDir: {} }
  - name: report-config
    configMap:
      name: report-config
  - name: report-token
    secret: { secretName: report-token, defaultMode: 0400 }
  - name: audit
    persistentVolumeClaim:
      claimName: report-audit-pvc
EOF
kubectl apply -f "$vol_dir/report-stack.yaml"
kubectl wait --for=condition=Ready pod/report-stack --timeout=180s
kubectl get pvc report-audit-pvc -o jsonpath='phase={.status.phase}{"\n"}'
kubectl get pod report-stack -o jsonpath='readyToStart={.status.conditions[?(@.type=="PodReadyToStartContainers")].status}{"\n"}'
kubectl logs report-stack -c write-report
kubectl exec report-stack -c web -- wget -T 5 -O - http://127.0.0.1/index.html
kubectl exec report-stack -c web -- cat /audit/runs.log
kubectl exec report-stack -c web -- sh -c 'test ! -e /config && test ! -e /secret && echo "web has no config or secret mounts"'
```

</details>

Look for the generated report in the HTTP response. If the request fails, compare it with `kubectl exec report-stack -c web -- cat /usr/share/nginx/html/index.html`. A correct file points you toward nginx. An empty or missing file calls for checking mounts, init logs, source keys and permissions.

### Step 3: Test persistence across Pod replacement

Design a persistence check that passes only when scratch data clears and durable data survives Pod replacement: write sentinel files to `/usr/share/nginx/html/sentinel.txt` and `/audit/sentinel.txt`, delete and recreate `report-stack`, and run your check. Then substitute `emptyDir: {}` for the `audit` PVC on `report-stack-ephemeral`, run the same cycle, and predict the result before executing it.

<details>
<summary>Solution and checks</summary>

```bash
check_persistence() {
  local pod=$1 audit
  audit=$(kubectl exec "$pod" -c web -- sh -ec '
    cd /usr/share/nginx/html
    test -r index.html
    test ! -e sentinel.txt
    cd /audit
    test -r runs.log
    if test -e sentinel.txt; then
      printf "stored="
      cat sentinel.txt
    else
      echo absent
    fi') || { echo "Cannot confirm scratch removal and read audit on $pod" >&2; return 2; }
  [[ $audit != absent ]] || { echo "FAIL: audit sentinel missing on $pod" >&2; return 1; }
  [[ $audit == "stored=$uid1" ]] || { echo "Unexpected audit contents on $pod" >&2; return 2; }
  echo "PASS: scratch cleared and audit sentinel survived on $pod"
}
pod_uid() {
  local uid
  uid=$(kubectl get pod "$1" -o jsonpath='{.metadata.uid}') && [[ -n $uid ]] || return 1
  echo "$uid"
}
replace_and_seed() {
  local pod=$1 file=$2
  uid1=$(pod_uid "$pod") || return 1
  kubectl exec "$pod" -c web -- sh -ec '
    echo "$1" > /usr/share/nginx/html/sentinel.txt
    echo "$1" > /audit/sentinel.txt
    scratch=$(cat /usr/share/nginx/html/sentinel.txt)
    audit=$(cat /audit/sentinel.txt)
    test "$scratch" = "$1"
    test "$audit" = "$1"' sh "$uid1" || return 1
  kubectl delete pod "$pod" && kubectl apply -f "$file" &&
    kubectl wait --for=condition=Ready "pod/$pod" --timeout=180s || return 1
  uid2=$(pod_uid "$pod") && [[ $uid1 != "$uid2" ]] || return 1
  echo "$pod replaced: $uid1 -> $uid2"
}
replace_and_seed report-stack "$vol_dir/report-stack.yaml" &&
  kubectl exec report-stack -c web -- cat /audit/runs.log &&
  check_persistence report-stack
```

Match both UIDs to the PVC log. The name stays the same across replacements, but each [Pod UID](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/names/#uids) identifies one instance. Stop unless you see `PASS`. Now run the control in a subshell to keep the first pair of UIDs. Only a successful inspection that reports `absent` counts as the expected failure.

```bash
(
  pod=report-stack-ephemeral
  file="$vol_dir/$pod.yaml"
  sed -e 's/^  name: report-stack$/  name: report-stack-ephemeral/' -e 's/persistentVolumeClaim:/emptyDir: {}/' -e '/claimName: report-audit-pvc/d' "$vol_dir/report-stack.yaml" > "$file" || exit 2
  kubectl apply -f "$file" && kubectl wait --for=condition=Ready "pod/$pod" --timeout=180s || exit 2
  replace_and_seed "$pod" "$file" || exit 2
  check_persistence "$pod" || {
    [[ $? == 1 ]] || exit 2
    kubectl delete pod "$pod" || exit 2
    echo "Confirmed audit loss on $pod"
    exit 1
  }
)
```

</details>

### Step 4: Investigate a missing ConfigMap reference

Point `report-stack`'s ConfigMap volume at `report-config-missing`, replace the Pod, and wait for a `FailedMount` event naming `report-config-missing` before deleting the broken Pod. Inspect both container waiting reasons, then restore `$vol_dir/report-stack.yaml` and confirm readiness.

<details>
<summary>Solution and checks</summary>

```bash
inspect_mount() {
  local uid event state i
  uid=$(pod_uid report-stack) || return 1
  for ((i=0; i<30; i++)); do
    event=$(kubectl get events --field-selector "involvedObject.uid=$uid,reason=FailedMount" -o jsonpath='{.items[*].message}') || return 1
    if [[ $event == *report-config-missing* ]]; then
      echo "FailedMount: $event"
      state=$(kubectl get pod report-stack -o jsonpath='phase={.status.phase} initWaiting={.status.initContainerStatuses[0].state.waiting.reason} appWaiting={.status.containerStatuses[0].state.waiting.reason}') || return 1
      echo "$state"
      [[ $state == 'phase=Pending initWaiting=PodInitializing appWaiting=PodInitializing' ]] && return 0
    fi
    sleep 2
  done
  kubectl describe pod report-stack >&2
  return 1
}
sed 's/^      name: report-config$/      name: report-config-missing/' "$vol_dir/report-stack.yaml" > "$vol_dir/report-stack-broken.yaml" &&
  kubectl delete pod report-stack && kubectl apply -f "$vol_dir/report-stack-broken.yaml" &&
  inspect_mount &&
  kubectl delete pod report-stack && kubectl apply -f "$vol_dir/report-stack.yaml" &&
  kubectl wait --for=condition=Ready pod/report-stack --timeout=180s
```

The [event selector](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/field-selectors/#list-of-supported-fields) excludes events from earlier Pods with the same name. If inspection fails, keep the broken Pod, check `kubectl describe pod report-stack`, then retry from `inspect_mount &&` through the final wait.

</details>

**Success Criteria:**

- [ ] You can map each mounted path to `emptyDir`, ConfigMap, Secret, or PVC and explain its lifecycle.
- [ ] `report-audit-pvc` is `Pending` under `WaitForFirstConsumer` before the Pod schedules, then `Bound`.
- [ ] `web` serves `/usr/share/nginx/html/index.html` from the shared `emptyDir` without mounting `/config` or `/secret`.
- [ ] `write-report` logs show both the symlink (`ls -l`) and target permissions (`ls -lL`) for `/secret/token`.
- [ ] `check_persistence` passes with the PVC (scratch cleared, audit kept) and fails with `emptyDir`.
- [ ] A `FailedMount` event naming `report-config-missing` is recorded before deleting the broken Pod, and restoring the manifest brings it back to Ready.
- [ ] You can explain when `subPath` fits and what live-update trade-off it introduces.

### Cleanup

Remove only this run's private cluster and directory. The second call checks the saved name against [kind's cluster list](https://kind.sigs.k8s.io/docs/user/quick-start/#interacting-with-your-cluster) on the original Docker daemon and checks the saved path. If either call fails, keep this shell, resolve the error and retry.

```bash
cleanup_volumes && cleanup_volumes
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
- [Security Context](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/)
- [Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/)
- [Distribute Credentials Securely](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/)
- [Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)
- [Share Process Namespace](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/share-process-namespace/)
- [Resource Management](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/)
- [Pod Security Standards](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/)
- [Downward API Volumes](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/downward-api-volume-expose-pod-information/)
