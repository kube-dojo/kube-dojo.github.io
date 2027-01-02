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
> **Time to Complete**: 50-60 minutes (unmeasured planning estimate for reading and the exercise, excluding cluster creation)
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

Files written inside a container's own writable layer are ephemeral, because [when a container crashes or restarts, kubelet starts a new container with a clean state and those on-disk files are lost](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#why-volumes-are-important). The kubelet is the node agent that runs containers for each Pod on a cluster node. A second problem appears when two containers run in the same Pod, because each container has its own isolated filesystem and cannot read files from another container without a shared directory.

A Kubernetes **volume** solves both problems by giving containers a directory whose lifecycle and backing source are declared in the Pod manifest ([Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#how-volumes-work)). Containers are built to be disposable, yet real applications still need files for configuration, credentials, temporary scratch work, handoff between containers, and durable user data.

Lesson advice. As an application developer preparing for CKAD, you rarely build the cluster's storage backend, but you must choose the right volume type, mount it at the exact path the process expects, and diagnose mount failures quickly. A single wrong `mountPath`, a missing `volumeMounts` entry, or an accidental directory overlay can turn a valid manifest into a failing workload.

> **The Workspace Analogy**
>
> Lesson advice. Think of the three common storage lifetimes as three spaces in an office. A container filesystem is a whiteboard that gets wiped whenever a container restarts. An `emptyDir` volume is a shared table for one Pod: every container in that Pod can use it, and it survives a container crash, but everything on the table disappears when the Pod is removed from its node. A PersistentVolumeClaim is a reserved locker outside the Pod: a replacement Pod can open the same locker and find the files left behind.

---

## Core Content

### 1. Build the Storage Mental Model Before Writing YAML

Kubernetes splits every volume attachment into two separate fields in a Pod manifest ([How volumes work](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#how-volumes-work)). The Pod-level `spec.volumes` list declares which storage sources exist for the Pod. Each container's `volumeMounts` list declares where those sources appear inside that container's filesystem via `mountPath`.

The `name` field links the two lists. Kubernetes matches each `volumeMounts` entry to a `spec.volumes` entry by exact `name`, not by list position or path. The Kubernetes API server (the control-plane front end that validates and stores manifests) rejects a Pod whose `volumeMounts[*].name` does not match any entry in `spec.volumes`. The reverse mistake is valid YAML and therefore quieter: a volume listed in `spec.volumes` with no matching `volumeMounts` entry never appears in any container filesystem, though an unused PersistentVolumeClaim reference can still block Pod scheduling.

A Pod can declare several volumes at once, and each container can mount only the subset it needs, even at different paths ([How volumes work](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#how-volumes-work)).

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

Read the diagram from the bottom up. The Pod declares two sources: `scratch` and `app-config`. The `generator` container mounts both volumes, while the `web` container mounts only `scratch`. Because `web` does not mount `app-config`, `web` cannot read those configuration files even though both containers live in the same Pod.

Lesson advice. Ask three design questions before writing YAML.

1. **What lifetime does this data need?** Separate three lifetimes before picking a volume type:
   - **Container lifetime:** files in the container's writable layer vanish when that container restarts ([Why volumes are important](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#why-volumes-are-important)).
   - **Pod lifetime:** ephemeral volumes such as `emptyDir` live as long as the Pod exists on its node, survive a container crash inside that Pod, and vanish when the Pod is deleted or replaced ([How volumes work](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#how-volumes-work)).
   - **Beyond Pod lifetime:** persistent volumes outlive any individual Pod, so a replacement Pod can reattach to the same data ([How volumes work](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#how-volumes-work)).

2. **Which containers should see this data?** By default, mounting a volume into one container does not mount it into sibling containers. One exception is a Pod with `shareProcessNamespace: true`, where containers share a Linux process namespace and can inspect another container's filesystem through `/proc/$pid/root`, subject to filesystem permissions ([Share Process Namespace](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/share-process-namespace/)).

3. **What files already exist at the target `mountPath`?** Mounting a volume onto a directory path replaces the container's view of that directory instead of merging files. If the container image ships default files under `/etc/nginx/conf.d`, mounting a ConfigMap directory at `/etc/nginx/conf.d` hides those image defaults while the container runs.

| Design Question | If the Answer Is Yes | Likely Volume Pattern | Why This Choice Fits |
|---|---|---|---|
| Should the data disappear when the Pod is deleted? | Yes | `emptyDir` | Its lifetime matches one Pod, so cleanup is automatic. |
| Should two containers in the same Pod exchange files? | Yes | `emptyDir` | Both containers mount the same Pod-scoped directory. |
| Should file contents come from Kubernetes API objects? | Yes | ConfigMap, Secret, or projected volume | Kubernetes supplies the files separately from the container image. |
| Should the data survive Pod deletion or replacement? | Yes | PersistentVolumeClaim | The claim decouples data storage from the Pod lifecycle. |
| Must the Pod read a specific path on the host node? | Rarely | `hostPath` | Couples the Pod to node-local files; suited only for node tooling or special cases. |

> **Active learning prompt:** Before reading further, pick three paths from a web service you know: runtime cache, TLS credentials, and user uploads. Assign each path to container-local storage, `emptyDir`, ConfigMap/Secret, or a PersistentVolumeClaim, and write down what failure event would prove each choice wrong.

---

### 2. Use `emptyDir` for Pod-Lifetime Scratch and Container Handoff

An **`emptyDir`** volume starts empty when a Pod is assigned to a node and exists for as long as that Pod remains on that node ([`emptyDir`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)). If a container crashes and kubelet restarts it inside the same Pod, the files in `emptyDir` stay intact. A Pod (identified by its unique **UID**, or `metadata.uid`) is never rescheduled to another node; if the Pod is deleted, evicted, or replaced during a rollout, Kubernetes deletes the `emptyDir` data permanently and any replacement Pod starts with a new UID and a fresh `emptyDir` ([Pod fault recovery](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-fault-recovery), [UIDs](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/names/#uids)).

All containers in a Pod can read and write the same `emptyDir`, even when they mount it at different paths ([`emptyDir`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)). In the manifest pattern below, `writer` writes a timestamp to `/data/message`, and `reader` waits until that file is non-empty before printing it.

```yaml
# Pattern manifest: emptydir-demo.yaml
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

Notice a subtle startup timing detail in this manifest. Neither container defines a **readiness probe** (a periodic kubelet check that decides whether a container is ready to serve traffic). When a container has no readiness probe, kubelet treats its readiness check as passing as soon as the container starts ([Probe results](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#probe-results)). Because `reader` might still be inside its `until` loop right when the Pod becomes `Ready`, a one-time `kubectl logs` read can return empty output even though sharing works. Use `-f` (`--follow`) to stream logs until the first timestamp arrives, then stop with `Ctrl-C` ([`kubectl logs`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/#examples)).

The commands below are safe previews and syntax templates (`--dry-run=client` makes no cluster changes, and `MANIFEST_FILE.yaml` / `POD_NAME` are placeholders in capitals):

```bash
kubectl apply --dry-run=client -f MANIFEST_FILE.yaml
kubectl logs -f POD_NAME -c reader
```

By default, an `emptyDir` uses the node's backing disk or SSD and counts against node **ephemeral storage** (node-local disk shared with container logs and writable layers) ([`emptyDir`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir), [Node-pressure eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)). For a disk-backed `emptyDir`, a positive `emptyDir.sizeLimit` acts as a kubelet eviction threshold checked against measured usage rather than a hard mount cap, so writes can briefly exceed the threshold before kubelet evicts the Pod; setting `sizeLimit: 0` is admitted by the API but ignored, leaving the volume subject to the Pod's and node's other ephemeral-storage limits.

Setting `emptyDir.medium: Memory` mounts a **`tmpfs`** (a fast, RAM-backed filesystem) instead of disk ([`emptyDir`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)). Kubelet sizes the `tmpfs` mount to the smallest applicable positive limit among node allocatable memory, any effective Pod memory limit, and `emptyDir.sizeLimit` (setting `sizeLimit: 0` is ignored and leaves the volume subject to those other memory limits), and files written to it count against the writing container's memory limit ([`emptyDir`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir), [Resource management](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/)). Because process memory and `tmpfs` writes share that budget, a writing container can still hit its memory limit and suffer an **OOM kill** (out-of-memory termination by the Linux kernel) before the `tmpfs` capacity fills. Lesson advice. Size `sizeLimit` and container memory limits together so memory-backed cache usage stays within what the Pod and node can absorb.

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

An `emptyDir` also pairs cleanly with an **init container** (a specialized container that runs to completion before any regular app container starts) ([Init Containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/init-containers/)). Because the init container finishes before `nginx` starts, `index.html` is already in place before the web server serves requests.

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

> **Active learning prompt:** Predict two outcomes for `init-volume-demo` above before opening the answer. First, what happens if the `nginx` container crashes and restarts inside the same Pod? Second, what happens if you delete the Pod and create a new one from the same manifest?

<details>
<summary>Check your prediction</summary>

1. **Container restart inside the same Pod:** `emptyDir` survives container crashes, so `nginx` still finds `/usr/share/nginx/html/index.html` written earlier ([`emptyDir`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)). Testing only a container crash can therefore hide durability bugs.
2. **Pod deletion and replacement:** Deleting the Pod destroys the `emptyDir` permanently ([`emptyDir`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)). The replacement Pod gets a new UID, a fresh `emptyDir`, and re-runs `prepare-site` before `nginx` starts.

</details>

---

### 3. Mount ConfigMaps and Secrets as Files Without Hiding Needed Directories

A **ConfigMap** stores non-confidential configuration as key-value pairs in the Kubernetes API ([ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/)). When you mount a ConfigMap as a volume, each key in the ConfigMap becomes a file inside the mounted directory, and the key's value becomes the file's content ([Populate a Volume with data stored in a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#populate-a-volume-with-data-stored-in-a-configmap)).

Preview the ConfigMap YAML locally without touching any cluster (`--dry-run=client -o yaml` prints the object on the client without sending it) ([`kubectl create configmap`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_configmap/)):

```bash
kubectl create configmap app-config --dry-run=client -o yaml --from-literal=log_level=debug --from-literal=api_url=http://api.default.svc.cluster.local
```

```yaml
# Pattern manifest: config-demo.yaml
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

Mounting a ConfigMap at a directory path such as `/etc/nginx/conf.d` hides every file the container image already shipped in that directory, because Linux mounts the volume over the target directory rather than merging directories.

To place **one** file inside an existing directory without hiding sibling image files, select the key with `items` and mount that single entry with **`subPath`** ([Using `subPath`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#using-subpath)). The trade-off is update behavior: a container using a ConfigMap or Secret as a `subPath` mount does **not** receive automatic updates while that container keeps running ([Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)). In contrast, an ordinary directory mount eventually reflects ConfigMap and Secret updates after kubelet's periodic sync and cache propagation delay ([Using Secrets as files from a Pod](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-secrets-as-files-from-a-pod)).

```bash
kubectl create configmap nginx-custom --dry-run=client -o yaml --from-literal=custom.conf='# custom nginx include'
```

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

A **Secret** follows the same volume-mount pattern for sensitive data such as passwords, tokens, and private keys ([Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/)). On Linux, Secret volumes are backed by `tmpfs` (a RAM-backed filesystem) and are always mounted read-only ([`secret` volume](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#secret)); however, on swap-enabled nodes whose kernel lacks the `tmpfs` `noswap` mount option, kubelet warns and continues, so mounted Secret pages can still be swapped to disk ([Memory-backed volumes and swap](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/swap-memory-management/#memory-backed-volumes)). Lesson advice. Never log or print Secret values ([Protect Secret data after reading](https://v1-37.docs.kubernetes.io/docs/concepts/security/secrets-good-practices/#protect-secret-data-after-reading)), and treat Secret volumes as one layer alongside encryption at rest, access control, and rotation. The preview below uses fixed synthetic example values (not real credentials) to show the YAML shape locally without sending anything to a cluster ([`kubectl create secret generic`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_secret_generic/)):

```bash
kubectl create secret generic db-creds --dry-run=client -o yaml --from-literal=username=example-user --from-literal=password=example-not-real
```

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
    command: ["sh", "-c", "ls -lL /secrets && test -s /secrets/username && echo 'secret file readable' && sleep 3600"]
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

File permissions (**POSIX file modes**) often trip up non-root containers. By default, files in a ConfigMap or Secret volume receive mode `0644` (owner read-write, group and others read-only) ([Set POSIX permissions for Secret keys](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/#set-posix-permissions-for-secret-keys)). You can tighten the volume with `defaultMode` (YAML octal `0400` equals decimal `256` in JSON) or override per key under `items`.

Three Linux permission details matter when debugging mounted Secrets:

- **Symlinks:** For non-`subPath` ConfigMap and Secret volumes, kubelet exposes each key as a **symbolic link** (symlink) pointing into a hidden `..data` directory so updates swap atomically. Plain `ls -l` shows the symlink itself (`lrwxrwxrwx`), so pass `-L` (`ls -lL`) to follow the symlink and inspect the real target file's owner, group, and mode.
- **`fsGroup`:** Setting Pod-level `spec.securityContext.fsGroup` sets the supplementary group ownership for supported volumes ([Security Context](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/#set-the-security-context-for-a-pod)). On Linux, combining `defaultMode: 0400` with `fsGroup` grants group read access on the mounted Secret file (shown as `-r--r-----`, or `0440`, which you will observe in Step 2 of the Hands-On Exercise).
- **`fsGroupChangePolicy`:** The `fsGroupChangePolicy` field controls whether kubelet recursively changes ownership on volume mount, and [it has no effect on ephemeral volume types such as `secret`, `configMap`, and `emptyDir`](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/#configure-volume-permission-and-ownership-change-policy-for-pods).

---

### 4. Combine Multiple Sources with Projected Volumes

A **projected volume** maps several Kubernetes volume sources into a single directory inside a container ([Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#introduction)). In Kubernetes {{exam-version ckad}}, six source types can be projected into one volume ([Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#introduction)); namespaced sources (`secret`, `configMap`, and the Pod's `serviceAccountToken` / `podCertificate`) live in the Pod's namespace, while `ClusterTrustBundle` objects are cluster-scoped ([ClusterTrustBundle](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/certificates/cluster-trust-bundle-v1/)):

- `secret`
- `downwardAPI` (exposes Pod metadata such as `metadata.labels` or resource fields as files, [Downward API Volumes](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/downward-api-volume-expose-pod-information/))
- `configMap`
- `serviceAccountToken` (a short-lived API token for the Pod's ServiceAccount)
- `clusterTrustBundle` (cluster-scoped X.509 certificate-authority trust bundles)
- `podCertificate` (short-lived workload certificates for the Pod)

For `serviceAccountToken`, `expirationSeconds` defaults to `3600` seconds (1 hour) with a minimum of `600` seconds (10 minutes) ([`serviceAccountToken` projected volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#serviceaccounttoken)). Kubelet proactively rotates the token once it passes 80% of its total time-to-live (**TTL**) or 24 hours, so applications must reread the token file periodically ([Configure Service Accounts](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-service-account/#launch-a-pod-using-service-account-token-projection)). If a Pod does not talk to the Kubernetes API at all, you can disable the automatic ServiceAccount token mount with `spec.automountServiceAccountToken: false` ([Opt out of API credential automounting](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-service-account/#opt-out-of-api-credential-automounting)).

```yaml
# Pattern manifest: projected-demo.yaml
apiVersion: v1
kind: Pod
metadata:
  name: projected-demo
  labels:
    app: projected-demo
    tier: lesson
spec:
  automountServiceAccountToken: false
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

Lesson advice. Projected volumes reduce the number of `volumeMounts` entries, but they can make it harder to see which Kubernetes object owns each file. Use explicit `items` and clear subdirectories like `config/` and `secret/`. When an application already reads separate paths such as `/etc/app` and `/var/run/secrets`, keep separate mounts and verify each path with `kubectl exec` once the Pod is running.

---

### 5. Request Durable Storage with PersistentVolumeClaims

A **PersistentVolume (PV)** is a piece of cluster storage provisioned manually by an administrator or dynamically by a **StorageClass** (a cluster profile that defines a storage provisioner and parameters) ([Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#introduction), [Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/)). A **PersistentVolumeClaim (PVC)** is the developer's request for storage size and access mode ([Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#lifecycle-of-a-volume-and-claim)).

A standalone PVC outlives any Pod that mounts it: deleting the Pod leaves the PVC and its data intact until you delete the PVC itself ([Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#lifecycle-of-a-volume-and-claim)). In contrast, a **generic ephemeral volume** creates a Pod-owned PVC that Kubernetes deletes automatically when the Pod is deleted ([Generic ephemeral volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/ephemeral-volumes/#generic-ephemeral-volumes)). Storage Object in Use Protection also prevents a PVC from being removed while an existing Pod still references it ([Storage Object in Use Protection](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#storage-object-in-use-protection)).

```yaml
# Pattern manifest: data-pvc.yaml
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

```yaml
# Pattern manifest: pvc-demo.yaml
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

Four PVC lifecycle rules show up constantly in real troubleshooting and CKAD tasks:

1. **Reclaim policy:** When a PVC is deleted, the bound PV's **reclaim policy** decides what happens to the backing storage ([Reclaiming](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#reclaiming)). Dynamically provisioned PVs inherit the StorageClass `reclaimPolicy`, which defaults to `Delete` (removing both the PV and the external storage asset) ([Reclaim policy](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#reclaim-policy)). `Retain` keeps the data for manual reclamation, and `Recycle` is deprecated ([Reclaiming](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#recycle)).
2. **StorageClass selection:** Omitting `storageClassName` uses the cluster's default StorageClass (and if no default exists yet, [retroactive default StorageClass assignment](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#retroactive-default-storageclass-assignment) assigns one if an administrator marks a default later). Setting `storageClassName: ""` (empty string) disables dynamic provisioning and requests a static PV with no class ([Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#class-1)).
3. **Volume binding mode:** A StorageClass's `volumeBindingMode` defaults to `Immediate` (binding as soon as the PVC is created) ([Volume binding mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)). With `WaitForFirstConsumer`, the PVC stays `Pending` intentionally until a Pod using it is scheduled so the storage backend matches the chosen node's topology (for example, which node or availability zone holds the storage). Do **not** set `spec.nodeName` on a Pod that uses a `WaitForFirstConsumer` PVC, because `nodeName` bypasses the scheduler and leaves the PVC stuck in `Pending` ([Volume binding mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)).
4. **Expansion and mutability:** Most PVC `spec` fields (including `accessModes`) are immutable after creation, with specific supported updates:
   - You can increase `spec.resources.requests.storage` when the StorageClass sets `allowVolumeExpansion: true` ([Expanding PVCs](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#expanding-persistent-volumes-claims)). Kubernetes does **not** support shrinking a PVC below its current `.status.capacity` ([Recovering from failure when expanding volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#recovering-from-failure-when-expanding-volumes)).
   - On supported **CSI** (Container Storage Interface) volumes, `spec.volumeAttributesClassName` can also be changed after claim creation to switch mutable storage attributes ([`PersistentVolumeClaimSpec`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/persistent-volume-claim-v1/#PersistentVolumeClaimSpec), [Volume Attributes Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-attributes-classes/)).

**Access modes** describe what mount modes a PV or provisioner supports and help Kubernetes match PVCs to PVs—for dynamic provisioning, the StorageClass's provisioner determines which access modes are supported ([Access Modes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes)). `ReadWriteOnce`, `ReadOnlyMany`, and `ReadWriteMany` do **not** enforce write protection or application-level file locking once mounted; only `ReadWriteOncePod` actively constrains mounting to a single Pod across the entire cluster ([Access Modes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes)).

| Access Mode | CLI Abbreviation | What It Allows | Developer Meaning |
|---|---|---|---|
| `ReadWriteOnce` | `RWO` | Read-write mount by a single node (multiple Pods on that same node may still share it). | Standard default for a single writable replica; does not stop two Pods on the same node from writing together. |
| `ReadOnlyMany` | `ROX` | Read-only mount by many nodes. | Shared read-only reference data; does not by itself enforce read-only protection without storage/mount support. |
| `ReadWriteMany` | `RWX` | Read-write mount by many nodes. | Multi-node shared writes when the backing storage supports it; application still needs concurrency safety. |
| `ReadWriteOncePod` | `RWOP` | Read-write mount by a single Pod cluster-wide. | Strict single-Pod exclusivity; supported only for CSI volumes with compatible CSI sidecars. |

Inspection commands (replace `PVC_NAME` and `POD_NAME` with your objects):

```bash
kubectl get pvc PVC_NAME
kubectl describe pvc PVC_NAME
kubectl describe pod POD_NAME
```

---

### 6. Use `hostPath` Sparingly and Understand Node Coupling

A **`hostPath`** volume mounts a file or directory directly from the host node's filesystem into a Pod ([`hostPath`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath)). It couples the Pod to one node's files: two Pods created from the same manifest behave differently if two nodes have different files at that path.

Kubernetes documentation highlights four major warnings for `hostPath` ([`hostPath`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath), [Pod Security Standards](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/#baseline), [Read-only mounts](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#read-only-mounts)):

- **Security exposure:** Access to the host filesystem can expose privileged credentials (such as kubelet credentials) or runtime sockets that allow container escape.
- **Pod Security Standards:** The `Baseline` Pod Security Standard (the minimally restrictive policy aimed at preventing known privilege escalations) forbids `hostPath` volumes (`spec.volumes[*].hostPath` must be undefined).
- **Non-recursive read-only default:** On Linux, `readOnly: true` is **not** recursively read-only by default, so submounts (nested filesystems mounted inside that host directory) can remain writable unless `recursiveReadOnly: Enabled` is set (which requires `readOnly: true`, `mountPropagation` unset or `None`, Linux kernel 5.12 or later, and CRI/OCI runtime support; use `IfPossible` to fall back to `Disabled` where unsupported) ([Recursive read-only mounts](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#recursive-read-only-mounts)).
- **No ephemeral-storage accounting:** `hostPath` disk usage is not tracked as Pod ephemeral storage, so uncontrolled writes can trigger node disk pressure.

```yaml
# Pattern manifest: hostpath-demo.yaml
apiVersion: v1
kind: Pod
metadata:
  name: hostpath-demo
spec:
  automountServiceAccountToken: false
  containers:
  - name: inspector
    image: busybox:1.36
    command: ["sh", "-c", "cat /node-hostname && sleep 3600"]
    volumeMounts:
    - name: node-hostname
      mountPath: /node-hostname
      readOnly: true
  volumes:
  - name: node-hostname
    hostPath:
      path: /etc/hostname
      type: File
```

The optional `hostPath.type` field tells kubelet what check to perform before mounting ([`hostPath` volume types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#hostpath-volume-types)):

| `hostPath.type` | Kubelet Behavior Before Mount |
|---|---|
| `""` (empty, default) | Performs no check before mounting. |
| `DirectoryOrCreate` | Creates an empty directory with mode `0755` (owned by kubelet) if nothing exists at `path`. |
| `Directory` | Requires a directory to already exist at `path`. |
| `FileOrCreate` | Creates an empty file with mode `0644` (owned by kubelet) if nothing exists at `path` and the parent exists. |
| `File` | Requires a file to already exist at `path`. |
| `Socket`, `CharDevice`, `BlockDevice` | Requires a UNIX socket, character device, or block device at `path`. |

Lesson advice. Do not use `hostPath` as a shortcut for durable application storage. Use a PVC for persistent data (or a `local` PersistentVolume when node-local disks are needed), and use `emptyDir` for scratch space.

---

### 7. Compare Mount Paths, `subPath`, and File Visibility

Path choice controls both what files remain visible from the image and how configuration updates propagate.

| Pattern | Example `mountPath` | Strength | Trade-Off or Risk |
|---|---|---|---|
| Full directory mount | `/config` | Simple; receives automatic kubelet updates for ConfigMap and Secret volumes. | Hides any image files already at `/config`. |
| Filtered keys with `items` | `/config` (selected keys only) | Exposes only the keys the process needs. | Still replaces the entire `/config` directory view. |
| Single file with `subPath` | `/etc/nginx/conf.d/custom.conf` | Keeps sibling image files (like `default.conf`) visible. | Does not receive automatic updates while the container keeps running. |
| Separate mounts | `/config`, `/secrets`, `/work` | Clear path ownership and per-container scoping (unless `shareProcessNamespace: true` exposes `/proc/$pid/root`). | More verbose when combining many small files. |

> **Active learning prompt:** An `nginx:1.27-alpine` image already contains `/etc/nginx/conf.d/default.conf`, and you must add `/etc/nginx/conf.d/custom.conf` from a ConfigMap without hiding `default.conf`. Which mount pattern should you choose, and what happens later if you edit the ConfigMap?

<details>
<summary>Compare your choice</summary>

Use a single-file `subPath` mount (`mountPath: /etc/nginx/conf.d/custom.conf` with `subPath: custom.conf`) so `/etc/nginx/conf.d/default.conf` stays visible ([Using `subPath`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#using-subpath)). A container using a ConfigMap as a `subPath` mount does not receive automatic ConfigMap updates ([Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)). Lesson advice. Replace the Pod (for example via a Deployment rollout) to apply changes, or switch to a directory mount if live updates are required.

</details>

To inspect what a running container actually sees, pass all `kubectl` flags before `--` ([`kubectl exec`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_exec/#synopsis)):

```bash
kubectl exec POD_NAME -c CONTAINER_NAME -- ls -la /etc/nginx/conf.d
kubectl exec POD_NAME -c CONTAINER_NAME -- cat /etc/nginx/conf.d/custom.conf
kubectl exec SECRET_POD_NAME -c CONTAINER_NAME -- id
kubectl exec SECRET_POD_NAME -c CONTAINER_NAME -- ls -lL /secrets/SECRET_KEY
```

---

### 8. Debug Volume Problems in a Predictable Order

Lesson advice. Debug volume failures from the Kubernetes API inward toward the container process, stopping at the first broken layer:

1. **API objects exist in the same namespace:** A Pod can only mount a ConfigMap, Secret, or PVC from its own namespace. Missing objects block startup unless the ConfigMap or Secret volume sets `optional: true`, in which case a missing object mounts an empty directory (or omits missing keys) instead of failing ([`ConfigMapVolumeSource`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/volume/#ConfigMapVolumeSource), [`SecretVolumeSource`](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/volume/#SecretVolumeSource)).
2. **Pod scheduling, events, and conditions:** Watch Pod events for `FailedScheduling` (common for missing or unbound PVCs) or `FailedMount` (common for missing required ConfigMaps/Secrets). Check the Pod condition **`PodReadyToStartContainers`**, which becomes `True` only after the Pod sandbox, networking, and storage volume mounts succeed ([Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-conditions)).
3. **Container filesystem view:** If events are clean and the container is running, inspect the mounted directory inside the container with `kubectl exec`.
4. **Permissions and user IDs:** If the file exists but the process gets permission denied, inspect `id` and `ls -lL` inside the container, then compare with `defaultMode`, `runAsUser` (container Linux user ID), `runAsGroup` (primary group ID), and `fsGroup`.

Inspection template (replace placeholders in capitals; flags go before `--`):

```bash
kubectl get pod POD_NAME
kubectl events --for pod/POD_NAME --watch
kubectl describe pod POD_NAME
kubectl get pvc PVC_NAME
kubectl describe pvc PVC_NAME
kubectl get configmap CONFIGMAP_NAME
kubectl get secret SECRET_NAME
```

Pod status clues narrow the layer quickly. An unbound or missing PVC typically keeps the Pod in phase `Pending` before scheduling completes. A missing required ConfigMap or Secret lets the Pod schedule onto a node, while its containers wait (`ContainerCreating`, or `PodInitializing` when init containers are present) and kubelet emits `FailedMount` events.

| Symptom | Most Likely Cause | What to Check First | Practical Fix |
|---|---|---|---|
| Pod stays `Pending` and events mention a claim. | PVC is missing, unbound, or waiting for `WaitForFirstConsumer`/provisioning. | `kubectl get pvc PVC_NAME` and `kubectl describe pvc PVC_NAME`. | Check StorageClass `volumeBindingMode` first; create the missing claim, fix `claimName`, or check if a missing default StorageClass can be assigned before recreating a claim whose immutable fields (like `accessModes`) are wrong. Verify no data will be lost before deleting any PVC. |
| Pod schedules but stays `ContainerCreating` or `PodInitializing` with `FailedMount`. | Referenced ConfigMap or Secret is missing in the Pod's namespace, or a required `items` key is missing. | `kubectl events --for pod/POD_NAME` and `kubectl get configmap` / `secret`. | Create the missing object in the Pod's namespace or fix `name`/`secretName`/`items`. |
| Application reports file not found inside a running container. | Missing `volumeMounts` entry, wrong `mountPath`, or wrong key name. | `kubectl exec POD_NAME -c CONTAINER_NAME -- ls -la DIRECTORY_PATH`. | Align `volumeMounts[*].mountPath` with the path the app reads. |
| Image default files vanished from a directory. | A full-directory volume mount hid the image files at that path. | `kubectl describe pod POD_NAME` and inspect `Mounts`. | Mount to a dedicated directory or use `subPath` for a single file. |
| Application reports permission denied on a mounted file. | File mode, owner, `runAsUser`, or group access blocks the process. | `kubectl exec POD_NAME -c CONTAINER_NAME -- id` and `ls -lL FILE_PATH`. | Adjust `defaultMode`, `runAsUser`, `runAsGroup`, or Pod-level `fsGroup`. |
| ConfigMap edit does not change application behavior. | Kubelet sync delay, `subPath` mount (does not receive automatic updates), or app cached the old file. | `kubectl exec POD_NAME -c CONTAINER_NAME -- cat FILE_PATH`. | Wait for kubelet sync on directory mounts; replace the Pod (for example via a rollout) for `subPath`; reload or restart the app if the file updated on disk. |
| Files vanish after rollout or Pod deletion. | Data was stored in the container filesystem or `emptyDir`. | Inspect `spec.volumes` on the Pod template. | Move durable data to a PersistentVolumeClaim. |

When a non-root container needs write access to a PVC, combine container `runAsUser`/`runAsGroup` with Pod-level `fsGroup` ([Security Context](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/#set-the-security-context-for-a-pod)). Note that CSI drivers supporting `VOLUME_MOUNT_GROUP` can handle `fsGroup` ownership at mount time instead of recursive `chown` by kubelet, which reduces startup overhead on large volumes ([Delegating volume permission and ownership change to CSI driver](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/#delegating-volume-permission-and-ownership-change-to-csi-driver)).

```yaml
# Pattern manifest: pvc-permission-demo.yaml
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

Lesson advice. Change only one field per fix attempt, then re-run the exact check that exposed the failure so you know which edit moved the evidence.

---

### 9. Worked Example: Share Generated Content Between Containers Safely

**Problem:** One container generates an HTML report periodically and a second container serves it with NGINX. Writing to the generator's local filesystem fails because the web container has its own filesystem.

**Design decisions:**

1. The report is regenerated continuously and does not need to survive Pod deletion, so `emptyDir` fits.
2. Both containers mount the same volume `report` at their own paths (`/work` and `/usr/share/nginx/html`).
3. To prevent the web server from reading a half-written file, write to a temporary file and atomically rename it with `mv` only if both `date` and `echo` succeed (`&&` instead of `;`, exiting on failure).
4. Add a `readinessProbe` on `generator` so the Pod does not report `Ready` before `/work/index.html` exists and is non-empty ([Readiness probe](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#readiness-probe)).

```yaml
# Pattern manifest: report-pod.yaml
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
        { date && echo "report generated by sidecar"; } > /work/index.html.tmp &&
          mv /work/index.html.tmp /work/index.html || exit 1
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

Preview and verification syntax (replace placeholders in capitals):

```bash
kubectl apply --dry-run=client -f REPORT_POD_FILE.yaml
kubectl exec POD_NAME -c generator -- cat /work/index.html
kubectl exec POD_NAME -c web -- cat /usr/share/nginx/html/index.html
```

---

### 10. Worked Example: Diagnose a Pod Blocked by a Missing PVC

**Problem:** A Pod `uploads-api` stays `Pending` because its manifest references `claimName: uploads-pvc`, which does not exist yet.

```yaml
# Pattern manifest: uploads-api.yaml
apiVersion: v1
kind: Pod
metadata:
  name: uploads-api
spec:
  automountServiceAccountToken: false
  containers:
  - name: api
    image: nginx:1.27-alpine
    volumeMounts:
    - name: uploads
      mountPath: /uploads
  volumes:
  - name: uploads
    persistentVolumeClaim:
      claimName: uploads-pvc
```

**Why a single `kubectl describe` right after `apply` can miss the error:** Scheduling happens asynchronously after the API server stores the Pod. Running `kubectl describe pod` immediately after `kubectl apply` can finish before the scheduler records `FailedScheduling`. Watch the Pod's events until the warning appears ([`kubectl events`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_events/#examples)):

```bash
kubectl events --for pod/POD_NAME --watch
kubectl get pvc PVC_NAME
```

Once the event confirms `persistentvolumeclaim "uploads-pvc" not found`, create the matching PVC (you will run this exact failure-and-recovery flow live in Step 5 of the Hands-On Exercise):

```yaml
# Pattern manifest: uploads-pvc.yaml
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

Even after a PVC binds, check scheduling events if the Pod remains `Pending`: under `Immediate` binding, a bound PV's node affinity (rules restricting which nodes can attach that volume) can still conflict with the Pod's node constraints ([Volume binding mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)).

---

### 11. Worked Example: Preserve Image Defaults While Adding One Config File

**Problem:** The `nginx:1.27-alpine` image ships `/etc/nginx/conf.d/default.conf`. Mounting a ConfigMap directly at `/etc/nginx/conf.d` hides `default.conf`.

**Fix:** Mount only the single key `custom.conf` with `subPath: custom.conf` at `mountPath: /etc/nginx/conf.d/custom.conf`, as shown in `config-subpath-demo.yaml` in Section 3. You will compare both the broken overlay and the working `subPath` mount live on a real cluster in Step 3 of the Hands-On Exercise.

---

### 12. Decision Checklist for CKAD Volume Tasks

Lesson advice. When a CKAD prompt mentions files, classify the path in seconds using four filters before opening an editor:

1. **Lifecycle:** Must data survive Pod deletion and remain reachable from the target nodes? Choose a PVC (remembering a `local` PV is still tied to one node's availability, [`local` volume](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#local)). May it vanish with the Pod? Choose `emptyDir` or the container filesystem.
2. **Visibility:** Must two containers share a directory? Mount the same Pod volume into both containers.
3. **Mutability:** Is the path read-only configuration or credentials? Mount with `readOnly: true` ([Read-only mounts](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#read-only-mounts)) and keep writable data on a separate mount.
4. **Least privilege:** Mount Secrets only into containers that read them, and set `automountServiceAccountToken: false` when a Pod does not call the Kubernetes API.

| File Need | Strong Default | Reasoning Shortcut | Red Flag |
|---|---|---|---|
| Temporary scratch data for one Pod | `emptyDir` | Data can disappear with the Pod. | Requirement says data must survive replacement. |
| Handoff between init and app container | `emptyDir` | Both containers share a Pod-scoped directory. | Handoff must survive Pod deletion. |
| Application config file | ConfigMap volume | Configuration stays outside the image. | Full directory mount hides required image files. |
| Password or token file | Secret volume | Backed by `tmpfs` and mounted read-only. | Mounted into containers that never read it, or logged. |
| Durable uploaded data | PersistentVolumeClaim | Lifecycle outlives any individual Pod. | Multiple replicas across nodes share an `RWO` claim. |
| Node filesystem inspection | `hostPath` | The node path itself is the target. | Used as a shortcut for durable application storage. |

---

## Did You Know?

- **Ordinary ConfigMap and Secret directory mounts update automatically, while `subPath` mounts do not update inside a running container** ([Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically), [Using Secrets as files](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-secrets-as-files-from-a-pod)). If your application needs live config updates, mount a dedicated directory instead of `subPath`.

- **An `emptyDir` survives container crashes and in-place Pod restarts, but not Pod replacement** ([`emptyDir`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir), [How in-place Pod restarts work](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#how-in-place-pod-restarts-work)). Deleting a Pod or rolling out a new Deployment revision creates a new Pod UID with a fresh `emptyDir`.

- **Secret volume file permissions can block non-root containers even when the Secret mounts cleanly** ([Set POSIX permissions for Secret keys](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/#set-posix-permissions-for-secret-keys)). Inspect `id` and `ls -lL` inside the container to see the real target file's permissions instead of the symlink.

- **PVC access modes describe storage capabilities and matching rules, not write locks** ([Access Modes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes)). `ReadWriteOnce` permits multiple Pods on the same node to mount the volume read-write, and only `ReadWriteOncePod` restricts mounting to a single Pod cluster-wide.

---

## Common Mistakes

| Mistake | Why It Hurts | How to Fix It |
|---|---|---|
| Declaring a volume in `spec.volumes` without a matching `volumeMounts` entry. | The storage source exists at Pod scope, but no container sees it in its filesystem. | Add a matching `volumeMounts` entry (same `name`) to every container that needs it. |
| Mounting a ConfigMap over a directory that holds required image files. | The volume mount hides the original image files at that path. | Mount to a dedicated directory or use `subPath` for a single file. |
| Storing durable user data in `emptyDir` or the container filesystem. | Data disappears permanently on Pod deletion, eviction, or rollout. | Use a PersistentVolumeClaim and verify it binds. |
| Debugging a `Pending` PVC Pod by editing container `command` or `image`. | The Pod has not scheduled or started any container yet. | Watch `kubectl events --for pod/POD_NAME` and inspect `kubectl describe pvc PVC_NAME` first. |
| Mounting Secrets for a non-root process without checking file mode and group. | The process receives permission denied even though the Secret exists. | Check `id` and `ls -lL`, then align `defaultMode`, `runAsUser`, `runAsGroup`, or `fsGroup`. |
| Expecting `subPath` ConfigMap edits to refresh inside a running container. | The mounted file stays stale while the container keeps running. | Replace the Pod (or use a directory mount if live updates are required). |
| Using `hostPath` as a shortcut for durable storage. | Ties the Pod to one node, violates the `Baseline` Pod Security Standard, and bypasses ephemeral-storage accounting. | Use a PersistentVolumeClaim unless node filesystem access is explicitly required. |
| Reusing the same `mountPath` twice in one container. | The API server rejects duplicate `mountPath` values in the same container. | Use separate directories or combine compatible sources in a `projected` volume. |

---

## Quiz

1. **A Pod has two containers: one downloads a generated report, and the other serves files with NGINX. The report does not need to survive Pod deletion, but both containers must see it while the Pod runs. Which volume pattern fits, and how do you verify it?**

   <details>
   <summary>Answer</summary>

   Use an `emptyDir` volume mounted into both containers, such as `/work` in the downloader and `/usr/share/nginx/html` in NGINX ([`emptyDir`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#emptydir)). Verify from both containers with `kubectl exec POD_NAME -c CONTAINER_NAME -- cat FILE_PATH` (and check NGINX over HTTP). The volume source is shared at Pod scope, while each container sees it only where that container mounts it.

   </details>

2. **A Pod stays `Pending` after you add `persistentVolumeClaim.claimName: uploads-pvc`. There are no container logs. What should you check first, and why will changing `command` not fix it?**

   <details>
   <summary>Answer</summary>

   Check `kubectl events --for pod/POD_NAME --watch`, `kubectl get pvc PVC_NAME`, and `kubectl describe pvc PVC_NAME`. A missing or unbound PVC blocks scheduling before any container starts, so the container command has not run yet. Check the StorageClass `volumeBindingMode` first, then create the missing claim, fix `claimName`, or verify whether a missing default StorageClass can be assigned before recreating a claim whose immutable fields (such as `accessModes`) are wrong.

   </details>

3. **An image ships default files under `/etc/nginx/conf.d`, and mounting a ConfigMap at `/etc/nginx/conf.d` hides `default.conf`. How do you add `/etc/nginx/conf.d/custom.conf` without hiding the image defaults, and what update trade-off do you accept?**

   <details>
   <summary>Answer</summary>

   Mount the ConfigMap key as a single file with `mountPath: /etc/nginx/conf.d/custom.conf` and `subPath: custom.conf` ([Using `subPath`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#using-subpath)). This keeps sibling image files visible, but a container using a `subPath` mount does not receive automatic ConfigMap updates ([Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)). Replace the Pod (for example via a Deployment rollout) to apply updates, or switch to a dedicated directory mount if live updates are required.

   </details>

4. **A non-root container mounts a Secret at `/secrets`, and the application gets permission denied reading `/secrets/password`. The Pod is running. Which commands and manifest fields resolve this?**

   <details>
   <summary>Answer</summary>

   Run `kubectl exec POD_NAME -c CONTAINER_NAME -- id` and `kubectl exec POD_NAME -c CONTAINER_NAME -- ls -lL /secrets/password` (plain `ls -l` shows only the symlink, not the target file's permissions). Compare the container user/group with the target file's owner, group, and mode, then adjust `defaultMode`, `runAsUser`, `runAsGroup`, or Pod-level `fsGroup` ([Set POSIX permissions for Secret keys](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/#set-posix-permissions-for-secret-keys)).

   </details>

5. **A Deployment writes generated thumbnails to an `emptyDir`. After every rollout, the Pods spend several minutes regenerating thumbnails, though no user uploads are lost. Should you switch to a PVC?**

   <details>
   <summary>Answer</summary>

   Lesson advice. Decide from business impact, not from the word "cache" alone. Keep `emptyDir` if the rebuild delay is acceptable, because it stays simple and clears stale files automatically on rollout. Move to a PVC (with an access mode matching your replica topology) only if the rebuild cost harms availability or wastes significant compute.

   </details>

6. **Three replicas of an upload Deployment mount the same `ReadWriteOnce` PVC and show scheduling conflicts across nodes. What design flaw should you point out?**

   <details>
   <summary>Answer</summary>

   `ReadWriteOnce` allows read-write mounting by only a single node at a time, so replicas scheduled on different nodes cannot all mount it ([Access Modes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes)). Evaluate whether the workload truly needs shared filesystem writes, whether the storage backend supports `ReadWriteMany` (plus application-level concurrency safety), or whether each replica should write to an external object store or database instead.

   </details>

7. **A ConfigMap is mounted as a directory at `/config`. You update `/config/log_level`, the file content changes inside the container, yet the application still logs at the old level. What two behaviors must you separate?**

   <details>
   <summary>Answer</summary>

   Separate Kubernetes file projection from application reloading. Verify the mounted file with `kubectl exec POD_NAME -c CONTAINER_NAME -- cat /config/log_level`. Because the file already changed on disk, Kubernetes finished its job; the application read the file only at startup or cached it in memory, so you must signal the application to reload or roll out a replacement Pod.

   </details>

---

## Hands-On Exercise

On a fresh private Kubernetes {{exam-version ckad}} cluster, you will:

1. Create a namespace, ConfigMap, Secret, and `ReadWriteOnce` PVC and verify `WaitForFirstConsumer` binding.
2. Deploy a four-source Pod (`emptyDir`, ConfigMap, Secret, PVC) and verify HTTP serving, Secret permissions (`ls -lL`), and container mount isolation.
3. Compare full-directory overlay against `subPath` on NGINX, combine three sources in a `projected` volume, and inspect a read-only `hostPath` mount.
4. Prove volume lifetimes across Pod replacement (PVC survives while `emptyDir` clears).
5. Diagnose a missing ConfigMap (`FailedMount`) and a missing PVC (`FailedScheduling`), then recover both Pods.

**Requirements:** A new Bash shell, Docker, `kind` (Kubernetes in Docker) v0.33.0, a `kubectl` within one minor version of Kubernetes {{exam-version ckad}} ([Version Skew Policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl)), and Docker Hub access. Every exercise command uses the `vk` wrapper (which sets `KUBERC=off` so personal [`kuberc`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/kuberc/) defaults do not alter lab output, and passes the lab's `--kubeconfig` and `--context` on each call) and `${vol_dir:?...}` / `${vol_cluster:?...}` guards defined in Setup. Kubernetes and `kind` settings stay command-scoped so Setup and Cleanup never export or unset your shell's `KUBECONFIG` or `KIND_EXPERIMENTAL_PROVIDER`. Run each bash block as a unit in order (never paste lines from inside YAML manifests on their own) and finish with Cleanup; copying any single shell command line into another terminal stops without touching your own cluster or files. Lesson advice. Draft your own commands or manifests and predict the outcome before opening each Solution.

### Setup

Setup creates a private directory under `/tmp` with `mktemp -d` and a private `kind` (Kubernetes in Docker) cluster, defines the `vol_ready` and `vk` guards, waits until the API server, `standard` StorageClass, and `default` ServiceAccount genuinely answer before marking the lab ready, and refuses to overwrite an active lab.

```bash
vol_ready() {
  [[ ${vol_ready_ok:-} == 1 && -n ${vol_node:-} && -d ${vol_dir:-} && ${vol_cluster:-} == "vol-$(basename "$vol_dir" | tr '[:upper:].' '[:lower:]-')" ]] || {
    echo "Run Setup first in this shell." >&2
    return 1
  }
}
vk() {
  vol_ready && KUBERC=off command kubectl --kubeconfig "${vol_dir:?Run Setup first.}/config" --context "kind-${vol_cluster:?Run Setup first.}" "$@"
}
start_volumes() {
  local i ready sc sa
  [[ -z ${vol_dir+x} ]] || { echo "Lab already active in this shell. Finish Cleanup or use a fresh shell." >&2; return 1; }
  vol_daemon=$(docker info --format '{{.ID}}') && [[ -n $vol_daemon ]] || { echo "Cannot identify Docker. Check the daemon." >&2; unset vol_daemon; return 1; }
  vol_dir=$(mktemp -d /tmp/ckad-vol.XXXXXXXX) || { echo "Cannot create a private directory in /tmp." >&2; unset vol_dir vol_daemon; return 1; }
  vol_cluster=vol-$(basename "${vol_dir:?Run Setup first.}" | tr '[:upper:].' '[:lower:]-')
  unset vol_node vol_ready_ok
  if ! KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "${vol_cluster:?Run Setup first.}" --kubeconfig "${vol_dir:?Run Setup first.}/config" --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5; then
    echo "Start failed. Run cleanup_volumes (or follow recovery below if it refuses)." >&2
    return 1
  fi
  vol_node=$(docker inspect --format '{{.Id}}' "${vol_cluster:?Run Setup first.}-control-plane") && [[ -n $vol_node ]] || { unset vol_node; echo "Cannot record the node ID. Follow recovery below." >&2; return 1; }
  for ((i=0; i<30; i++)); do
    ready=$(KUBERC=off command kubectl --kubeconfig "${vol_dir:?Run Setup first.}/config" --context "kind-${vol_cluster:?Run Setup first.}" get --raw=/readyz 2>/dev/null || true)
    sc=$(KUBERC=off command kubectl --kubeconfig "${vol_dir:?Run Setup first.}/config" --context "kind-${vol_cluster:?Run Setup first.}" get storageclass standard -o jsonpath='{.metadata.name}' 2>/dev/null || true)
    sa=$(KUBERC=off command kubectl --kubeconfig "${vol_dir:?Run Setup first.}/config" --context "kind-${vol_cluster:?Run Setup first.}" get serviceaccount default -n default -o name 2>/dev/null || true)
    if [[ $ready == ok && $sc == standard && $sa == serviceaccount/default ]]; then
      KUBERC=off command kubectl --kubeconfig "${vol_dir:?Run Setup first.}/config" --context "kind-${vol_cluster:?Run Setup first.}" version || { echo "Cannot read cluster version. Run cleanup_volumes, then run start_volumes again." >&2; return 1; }
      vol_ready_ok=1
      echo "Lab ready: $vol_cluster"
      return 0
    fi
    sleep 2
  done
  echo "Lab API or default StorageClass did not become ready. Run cleanup_volumes, then run start_volumes again." >&2
  return 1
}
cleanup_volumes() {
  local names daemon node
  if [[ -z ${vol_dir+x} ]]; then
    daemon=$(docker info --format '{{.ID}}') || return 1
    [[ -n ${lab_name:-} && -n ${lab_path:-} && -n $daemon && $daemon == "${lab_daemon:-}" ]] || return 1
    names=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
    [[ $'\n'$names$'\n' != *$'\n'"$lab_name"$'\n'* && ! -e $lab_path && ! -L $lab_path ]] || return 1
    echo "Verified $lab_name and its directory are gone."
    return 0
  fi
  [[ $vol_dir =~ ^/tmp/ckad-vol\.[[:alnum:]]{8}$ && $vol_cluster == "vol-$(basename "$vol_dir" | tr '[:upper:].' '[:lower:]-')" ]] || { echo "Lab paths or name changed. Nothing removed." >&2; return 1; }
  if ! daemon=$(docker info --format '{{.ID}}') || [[ -z $daemon || $daemon != "$vol_daemon" ]]; then
    echo "Cannot confirm the original Docker daemon. Reconnect and retry." >&2; return 1
  fi
  names=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || { echo "Cannot list clusters. Retry cleanup." >&2; return 1; }
  if [[ $'\n'$names$'\n' == *$'\n'"$vol_cluster"$'\n'* ]]; then
    node=$(docker inspect --format '{{.Id}}' "${vol_cluster:?Run Setup first.}-control-plane") && [[ -n $node && $node == "${vol_node:-}" ]] || { echo "No matching node ID. Nothing removed. Follow recovery below." >&2; return 1; }
    [[ -n ${vol_daemon:-} && -n ${vol_node:-} && $(docker info --format '{{.ID}}') == "$vol_daemon" && $(docker inspect --format '{{.Id}}' "${vol_cluster:?Run Setup first.}-control-plane") == "$vol_node" ]] && KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "${vol_cluster:?Run Setup first.}" --kubeconfig "${vol_dir:?Run Setup first.}/config" || return 1
    names=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) && [[ $'\n'$names$'\n' != *$'\n'"$vol_cluster"$'\n'* ]] || return 1
  fi
  [[ ${vol_dir:-} =~ ^/tmp/ckad-vol\.[[:alnum:]]{8}$ ]] && rm -r -- "${vol_dir:?Run Setup first.}" || { echo "Cannot remove the lab directory. Check permissions." >&2; return 1; }
  lab_name=$vol_cluster lab_path=$vol_dir lab_daemon=$vol_daemon
  echo "Cleaned up $vol_cluster"
  unset vol_dir vol_cluster vol_node vol_daemon vol_ready_ok
}
start_volumes
```

**Recovery.** Keep this shell. If Setup fails after creating the temp directory or cluster, run `cleanup_volumes`, then run `start_volumes` again (if Setup failed before creating the temp directory, fix Docker or `/tmp` permissions and rerun `start_volumes` directly). If `cleanup_volumes` refuses because a cluster exists without a recorded node ID (for example, after an interrupted create or a same-name existing cluster), inspect `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` on the original Docker daemon, leave unfamiliar or pre-existing clusters untouched, and only after confirming this run created the node run `vol_node=$(docker inspect --format '{{.Id}}' "${vol_cluster:?Run Setup first.}-control-plane")` before retrying `cleanup_volumes` and `start_volumes`.

### Step 1: Prepare the namespace, inputs, and claim

**Goal:** Create namespace `volumes-lab`, set it as the lab context's default namespace, create ConfigMap `report-config` (`mode=training`, `refresh_seconds=60`), Secret `report-token` (`token=lab-token-123`), and a 1Gi `ReadWriteOnce` PVC `report-audit-pvc`. Predict the PVC's phase before any Pod references it on kind's `standard` StorageClass.

<details>
<summary>Hint</summary>

Check `vk get storageclass standard -o jsonpath='{.volumeBindingMode}{"\n"}'` to see whether binding happens immediately or waits for the first Pod. After creating the namespace, wait for its `default` ServiceAccount before moving on.

</details>

<details>
<summary>Solution</summary>

```bash
vk create namespace volumes-lab &&
  vk config set-context --current --namespace=volumes-lab &&
  { for ((i=0; i<30; i++)); do
      [[ $(vk get serviceaccount default -o name 2>/dev/null || true) == serviceaccount/default ]] && break
      sleep 1
    done
    vk get serviceaccount default -o name; } &&
  vk create configmap report-config --from-literal=mode=training --from-literal=refresh_seconds=60 &&
  vk create secret generic report-token --from-literal=token=lab-token-123 &&
  vol_ready && cat > "${vol_dir:?Run Setup first.}/report-audit-pvc.yaml" <<'EOF' &&
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: report-audit-pvc
spec:
  accessModes:
  - ReadWriteOnce
  resources:
    requests:
      storage: 1Gi
EOF
  vk apply -f "${vol_dir:?Run Setup first.}/report-audit-pvc.yaml" &&
  vk get storageclass standard -o jsonpath='binding={.volumeBindingMode}{"\n"}' &&
  vk get pvc report-audit-pvc -o jsonpath='phase={.status.phase}{"\n"}'
```

</details>

**Check (try a wrong PVC name first, then your real claim):** Expect the first `check_step1 missing-pvc` call to print `FAIL` and exit `1`, confirming the check catches a missing claim (it also verifies the active namespace `volumes-lab`, exact synthetic `report-token` value without printing it, admitted `standard` StorageClass, and requested `1Gi` size, and returns `2` on API errors instead of masking them as `FAIL`); expect the second call to print `PASS`. Observed output from the hosted kind run: `binding=WaitForFirstConsumer`, `phase=Pending`, and `PASS: volumes-lab inputs and Pending 1Gi standard PVC report-audit-pvc verified`.

```bash
check_step1() {
  vol_ready || return 2
  local pvc=${1:-report-audit-pvc} ns cm tok tok_state bind pvc_state
  ns=$(vk config view --minify -o jsonpath='{..namespace}') || return 2
  bind=$(vk get storageclass standard -o jsonpath='{.volumeBindingMode}') || return 2
  if ! cm=$(vk get configmap report-config -o jsonpath='{.data.mode},{.data.refresh_seconds}' 2>&1); then
    [[ $cm == *"(NotFound)"* ]] && cm=missing || { echo "$cm" >&2; return 2; }
  fi
  if ! tok=$(vk get secret report-token -o jsonpath='{.data.token}' 2>&1); then
    [[ $tok == *"(NotFound)"* ]] && tok="" || { echo "$tok" >&2; return 2; }
  fi
  tok_state=mismatch
  if [[ -z $tok ]]; then
    tok_state=missing
  elif [[ $tok == bGFiLXRva2VuLTEyMw== ]]; then
    tok_state=ok
  fi
  if ! pvc_state=$(vk get pvc "$pvc" -o jsonpath='{.status.phase},{.spec.storageClassName},{.spec.accessModes[0]},{.spec.resources.requests.storage}' 2>&1); then
    [[ $pvc_state == *"(NotFound)"* ]] && pvc_state=missing || { echo "$pvc_state" >&2; return 2; }
  fi
  if [[ $ns == volumes-lab && $cm == "training,60" && $tok_state == ok && $bind == WaitForFirstConsumer && $pvc_state == "Pending,standard,ReadWriteOnce,1Gi" ]]; then
    echo "PASS: volumes-lab inputs and Pending 1Gi standard PVC $pvc verified"
    return 0
  fi
  echo "FAIL: expected ns=volumes-lab + training,60 + token=ok + WaitForFirstConsumer + Pending,standard,ReadWriteOnce,1Gi for $pvc (got ns=$ns cm=$cm token=$tok_state bind=$bind pvc=$pvc_state)" >&2
  return 1
}
check_step1 missing-pvc
check_step1 report-audit-pvc
```

### Step 2: Deploy the four-source Pod and verify mount isolation and permissions

**Goal:** Write `$vol_dir/report-stack.yaml` with `automountServiceAccountToken: false`, Pod-level `fsGroup: 1000`, and volumes named `generated-site` (`emptyDir`), `report-config` (ConfigMap `report-config`), `report-token` (Secret `report-token`, `defaultMode: 0400`), and `audit` (PVC `report-audit-pvc`). Init container `write-report` (`busybox:1.36`) reads `/config/mode`, `/config/refresh_seconds`, and the byte length of `/secret/token` (without masking `wc` errors in a pipeline and without printing the secret), logs `ls -l` and `ls -lL` on `/secret/token`, atomically writes `/site/index.html` on `emptyDir` including `<p>Token length: 13</p>`, and appends `pod-uid=$POD_UID` to `/audit/runs.log` on the PVC. Container `web` (`nginx:1.27-alpine`) exposes an HTTP `readinessProbe` on `/index.html` and mounts **only** `generated-site` (at `/usr/share/nginx/html`) and `audit` (at `/audit`), in any order.

<details>
<summary>Hint</summary>

Set `automountServiceAccountToken: false` so Kubernetes does not auto-mount a `kube-api-access-*` volume into `web`. Then verify `web`'s exact declared `volumeMounts[*].name` via JSONPath rather than testing only two hardcoded paths.

</details>

<details>
<summary>Solution</summary>

```bash
vol_ready && cat > "${vol_dir:?Run Setup first.}/report-stack.yaml" <<'EOF' &&
apiVersion: v1
kind: Pod
metadata:
  name: report-stack
spec:
  automountServiceAccountToken: false
  securityContext:
    fsGroup: 1000
  initContainers:
  - name: write-report
    image: busybox:1.36
    env:
    - name: POD_UID
      valueFrom:
        fieldRef:
          fieldPath: metadata.uid
    command:
    - sh
    - -c
    - |
      set -eu
      mode=$(cat /config/mode)
      refresh=$(cat /config/refresh_seconds)
      token_len=$(wc -c < /secret/token)
      token_len=${token_len#"${token_len%%[! ]*}"}
      ls -l /secret/token
      ls -lL /secret/token
      printf '<h1>KubeDojo Volume Lab</h1>\n<p>Mode: %s</p>\n<p>Refresh: %ss</p>\n<p>Token length: %s</p>\n' \
        "$mode" "$refresh" "$token_len" > /site/index.html.tmp
      mv /site/index.html.tmp /site/index.html
      printf 'pod-uid=%s\n' "$POD_UID" >> /audit/runs.log
    volumeMounts:
    - { name: generated-site, mountPath: /site }
    - { name: report-config, mountPath: /config, readOnly: true }
    - { name: report-token, mountPath: /secret, readOnly: true }
    - { name: audit, mountPath: /audit }
  containers:
  - name: web
    image: nginx:1.27-alpine
    ports:
    - containerPort: 80
    readinessProbe:
      httpGet:
        path: /index.html
        port: 80
      periodSeconds: 2
    volumeMounts:
    - { name: generated-site, mountPath: /usr/share/nginx/html }
    - { name: audit, mountPath: /audit }
  volumes:
  - { name: generated-site, emptyDir: {} }
  - name: report-config
    configMap:
      name: report-config
  - name: report-token
    secret:
      secretName: report-token
      defaultMode: 0400
  - name: audit
    persistentVolumeClaim:
      claimName: report-audit-pvc
EOF
  vk apply -f "${vol_dir:?Run Setup first.}/report-stack.yaml" &&
  vk wait --for=condition=Ready pod/report-stack --timeout=180s &&
  vk get pvc report-audit-pvc -o jsonpath='phase={.status.phase}{"\n"}' &&
  vk get pod report-stack -o jsonpath='readyToStart={.status.conditions[?(@.type=="PodReadyToStartContainers")].status}{"\n"}' &&
  vk logs report-stack -c write-report &&
  vk exec report-stack -c web -- wget -q -T 5 -O - http://127.0.0.1/index.html &&
  vk exec report-stack -c web -- cat /audit/runs.log &&
  vk get pod report-stack -o jsonpath='webMounts={.spec.containers[?(@.name=="web")].volumeMounts[*].name}{"\n"}'
```

</details>

If the HTTP request fails, compare it with `vk exec report-stack -c web -- cat /usr/share/nginx/html/index.html`: a correct file points toward `nginx`, while an empty or missing file points toward mounts, init logs, source keys, or permissions.

**Check (try a wrong Pod that leaks the Secret at `/extra` first, then check `report-stack`):** Because `check_step2` sorts and inspects `web`'s declared `volumeMounts` list, verifies that `audit` backs onto the Bound PVC `report-audit-pvc`, checks `/usr/share/nginx/html/index.html` before HTTP, confirms `pod-uid=<UID>` was written to `/audit/runs.log`, and verifies target `/secret/token` permissions show mode `0440` with numeric GID `1000`, it accepts either mount order and catches a Secret mounted at any path, a missing audit record, a wrong `fsGroup`, or an ephemeral `audit` volume. Expect `FAIL` on `report-stack-leak` and `PASS` on `report-stack`. Observed output from the hosted kind run: `phase=Bound`, `readyToStart=True`, `lrwxrwxrwx 1 root 1000 12 ... /secret/token -> ..data/token` followed by `-r--r----- 1 root 1000 13 ... /secret/token` (`0440` because `fsGroup: 1000` adds group read to `defaultMode: 0400`), `webMounts=generated-site audit`, and `FAIL: report-stack-leak web mounts are 'audit generated-site report-token', expected only 'audit generated-site'`.

```bash
check_step2() {
  vol_ready || return 2
  local pod=$1 expected_pvc=${2:-report-audit-pvc} mounts audit_pvc pvc_phase file_body http_body uid audit_log init_logs
  mounts=$(vk get pod "$pod" -o jsonpath='{.spec.containers[?(@.name=="web")].volumeMounts[*].name}') || return 2
  mounts=$(printf '%s\n' $mounts | LC_ALL=C sort | tr '\n' ' ')
  mounts=${mounts% }
  if [[ $mounts != "audit generated-site" ]]; then
    echo "FAIL: $pod web mounts are '$mounts', expected only 'audit generated-site'" >&2
    return 1
  fi
  audit_pvc=$(vk get pod "$pod" -o jsonpath='{.spec.volumes[?(@.name=="audit")].persistentVolumeClaim.claimName}') || return 2
  if [[ $audit_pvc != "$expected_pvc" ]]; then
    echo "FAIL: $pod audit volume claimName is '${audit_pvc:-none}', expected '$expected_pvc'" >&2
    return 1
  fi
  if ! pvc_phase=$(vk get pvc "$expected_pvc" -o jsonpath='{.status.phase}' 2>&1); then
    [[ $pvc_phase == *"(NotFound)"* ]] && pvc_phase=missing || { echo "$pvc_phase" >&2; return 2; }
  fi
  if [[ $pvc_phase != Bound ]]; then
    echo "FAIL: PVC $expected_pvc phase is '${pvc_phase:-none}', expected Bound" >&2
    return 1
  fi
  file_body=$(vk exec "$pod" -c web -- cat /usr/share/nginx/html/index.html) || return 2
  if ! http_body=$(vk exec "$pod" -c web -- wget -q -T 5 -O - http://127.0.0.1/index.html); then
    echo "FAIL: HTTP fetch failed on $pod (file exists; inspect nginx)" >&2
    return 1
  fi
  if [[ $http_body != "$file_body" ]]; then
    echo "FAIL: HTTP response on $pod does not match /usr/share/nginx/html/index.html" >&2
    return 1
  fi
  if [[ $http_body != *"<p>Token length: 13</p>"* ]]; then
    echo "FAIL: /index.html on $pod is missing '<p>Token length: 13</p>'" >&2
    return 1
  fi
  uid=$(vk get pod "$pod" -o jsonpath='{.metadata.uid}') && [[ -n $uid ]] || return 2
  audit_log=$(vk exec "$pod" -c web -- sh -ec 'if test -r /audit/runs.log; then cat /audit/runs.log; else echo __MISSING__; fi') || return 2
  if [[ $audit_log == __MISSING__ ]] || ! grep -Fxq "pod-uid=$uid" <<<"$audit_log"; then
    echo "FAIL: /audit/runs.log on $pod is missing 'pod-uid=$uid'" >&2
    return 1
  fi
  init_logs=$(vk logs "$pod" -c write-report) || return 2
  if [[ $init_logs != *"..data/token"* || $init_logs == *lab-token-123* ]] || ! grep -Eq '^-r--r-----[[:space:]]+[0-9]+[[:space:]]+[^[:space:]]+[[:space:]]+1000[[:space:]]+.*/secret/token$' <<<"$init_logs"; then
    echo "FAIL: init logs on $pod missed symlink, mode 0440 with GID 1000, or leaked secret" >&2
    return 1
  fi
  echo "PASS: $pod serves generated HTTP report with isolated mounts, Bound PVC $expected_pvc, audit record, and 0440 GID 1000 permissions"
}
vol_ready && vk patch --local --dry-run=client -f "${vol_dir:?Run Setup first.}/report-stack.yaml" --type=strategic \
  -p '{"metadata":{"name":"report-stack-leak"},"spec":{"containers":[{"name":"web","volumeMounts":[{"name":"report-token","mountPath":"/extra","readOnly":true}]}],"volumes":[{"name":"audit","persistentVolumeClaim":null,"emptyDir":{}}]}}' \
  -o yaml > "${vol_dir:?Run Setup first.}/report-stack-leak.yaml" &&
  vk apply -f "${vol_dir:?Run Setup first.}/report-stack-leak.yaml" &&
  vk wait --for=condition=Ready pod/report-stack-leak --timeout=180s
check_step2 report-stack-leak
vk delete pod report-stack-leak && check_step2 report-stack
```

### Step 3: Compare `subPath`, directory overlay, `projected`, and read-only `hostPath`

**Goal:** Prove three mount patterns side by side:

1. Create ConfigMap `nginx-custom` (`custom.conf='# custom nginx include'`), then deploy `overlay-demo` (mounts `nginx-custom` over all of `/etc/nginx/conf.d`) and `subpath-demo` (mounts only `/etc/nginx/conf.d/custom.conf` with `subPath`).
2. Deploy `projected-demo` (with label `app: projected-demo`) combining `report-config` (key `mode` at `config/mode`), `report-token` (key `token` at `secret/token`), and Downward API `metadata.labels` (at `pod/labels`) under `/projected`.
3. Deploy `hostpath-demo` mounting the kind node's `/etc/hostname` as a read-only `hostPath` (`type: File`) at `/node-hostname`. (Works on this default kind cluster; remember the `Baseline` Pod Security Standard forbids `hostPath`.)

<details>
<summary>Hint</summary>

In `subpath-demo`, set `mountPath: /etc/nginx/conf.d/custom.conf` and `subPath: custom.conf` under `volumeMounts`. In `projected-demo`, list `configMap`, `secret`, and `downwardAPI` under `volumes[*].projected.sources`.

</details>

<details>
<summary>Solution</summary>

```bash
vk create configmap nginx-custom --from-literal=custom.conf='# custom nginx include' &&
  vol_ready && cat > "${vol_dir:?Run Setup first.}/mount-patterns.yaml" <<'EOF' &&
apiVersion: v1
kind: Pod
metadata:
  name: overlay-demo
spec:
  automountServiceAccountToken: false
  containers:
  - name: nginx
    image: nginx:1.27-alpine
    volumeMounts:
    - name: cfg
      mountPath: /etc/nginx/conf.d
      readOnly: true
  volumes:
  - name: cfg
    configMap:
      name: nginx-custom
---
apiVersion: v1
kind: Pod
metadata:
  name: subpath-demo
spec:
  automountServiceAccountToken: false
  containers:
  - name: nginx
    image: nginx:1.27-alpine
    volumeMounts:
    - name: cfg
      mountPath: /etc/nginx/conf.d/custom.conf
      subPath: custom.conf
      readOnly: true
  volumes:
  - name: cfg
    configMap:
      name: nginx-custom
      items:
      - key: custom.conf
        path: custom.conf
---
apiVersion: v1
kind: Pod
metadata:
  name: projected-demo
  labels:
    app: projected-demo
    tier: lesson
spec:
  automountServiceAccountToken: false
  containers:
  - name: app
    image: busybox:1.36
    command: ["sh", "-c", "sleep 3600"]
    volumeMounts:
    - name: inputs
      mountPath: /projected
      readOnly: true
  volumes:
  - name: inputs
    projected:
      sources:
      - configMap:
          name: report-config
          items:
          - key: mode
            path: config/mode
      - secret:
          name: report-token
          items:
          - key: token
            path: secret/token
      - downwardAPI:
          items:
          - path: pod/labels
            fieldRef:
              fieldPath: metadata.labels
---
apiVersion: v1
kind: Pod
metadata:
  name: hostpath-demo
spec:
  automountServiceAccountToken: false
  containers:
  - name: inspector
    image: busybox:1.36
    command: ["sh", "-c", "sleep 3600"]
    volumeMounts:
    - name: node-hostname
      mountPath: /node-hostname
      readOnly: true
  volumes:
  - name: node-hostname
    hostPath:
      path: /etc/hostname
      type: File
EOF
  vk apply -f "${vol_dir:?Run Setup first.}/mount-patterns.yaml" &&
  vk wait --for=condition=Ready pod/overlay-demo pod/subpath-demo pod/projected-demo pod/hostpath-demo --timeout=180s &&
  vk exec overlay-demo -- ls -1 /etc/nginx/conf.d &&
  vk exec subpath-demo -- ls -1 /etc/nginx/conf.d
```

</details>

**Check (try wrong Pods first, then `subpath-demo`, `projected-demo`, and `hostpath-demo`):** Expect `check_subpath overlay-demo` to print `FAIL` because the full-directory mount hid `default.conf` (`check_subpath` also verifies `custom.conf` uses `subPath: custom.conf` from ConfigMap `nginx-custom` without overlaying `/etc/nginx/conf.d`), and expect `check_projected_and_hostpath projected-demo hostpath-rw-demo` to print `FAIL` without modifying `/etc/hostname` (`check_projected_and_hostpath` also verifies that `/projected` comes from a single `projected` volume providing the required `report-config`, `report-token`, and `metadata.labels` paths, requires `hostPath.path: /etc/hostname` with `type: File`, and inspects the Pod spec and `/proc/self/mountinfo` read-only). Only when both passing checks succeed does the final command clean up the Step 3 Pods and ConfigMap. Observed output from the hosted kind run: `overlay-demo` lists only `custom.conf` and fails `check_subpath`, `hostpath-rw-demo` fails the read-only mount check without altering `/etc/hostname`, and `subpath-demo`, `projected-demo`, and `hostpath-demo` pass.

```bash
check_subpath() {
  vol_ready || return 2
  local pod=$1 status overlay vol sub cm
  status=$(vk exec "$pod" -- sh -ec 'if test -r /etc/nginx/conf.d/default.conf && test -r /etc/nginx/conf.d/custom.conf; then echo both; else echo missing; fi') || {
    echo "Cannot inspect /etc/nginx/conf.d on $pod" >&2
    return 2
  }
  if [[ $status != both ]]; then
    echo "FAIL: $pod hid default.conf or missed custom.conf" >&2
    return 1
  fi
  overlay=$(vk get pod "$pod" -o jsonpath='{.spec.containers[0].volumeMounts[?(@.mountPath=="/etc/nginx/conf.d")].name}') || return 2
  vol=$(vk get pod "$pod" -o jsonpath='{.spec.containers[0].volumeMounts[?(@.mountPath=="/etc/nginx/conf.d/custom.conf")].name}') || return 2
  sub=$(vk get pod "$pod" -o jsonpath='{.spec.containers[0].volumeMounts[?(@.mountPath=="/etc/nginx/conf.d/custom.conf")].subPath}') || return 2
  if [[ -n $overlay || ! $vol =~ ^[a-z0-9]([-a-z0-9]*[a-z0-9])?$ || $sub != custom.conf ]]; then
    echo "FAIL: $pod does not mount /etc/nginx/conf.d/custom.conf via subPath: custom.conf without overlaying /etc/nginx/conf.d" >&2
    return 1
  fi
  cm=$(vk get pod "$pod" -o jsonpath="{.spec.volumes[?(@.name==\"$vol\")].configMap.name}") || return 2
  if [[ $cm != nginx-custom ]]; then
    echo "FAIL: $pod custom.conf volume '$vol' configMap is '${cm:-none}', expected 'nginx-custom'" >&2
    return 1
  fi
  echo "PASS: $pod keeps both default.conf and custom.conf via subPath from nginx-custom"
}
check_projected_and_hostpath() {
  vol_ready || return 2
  local proj_pod=${1:-projected-demo} hp_pod=${2:-hostpath-demo} proj_vol proj_src proj_out hp_vol hp_spec node host_file ro mountinfo
  proj_vol=$(vk get pod "$proj_pod" -o jsonpath='{.spec.containers[0].volumeMounts[?(@.mountPath=="/projected")].name}') || return 2
  if [[ ! $proj_vol =~ ^[a-z0-9]([-a-z0-9]*[a-z0-9])?$ ]]; then
    echo "FAIL: $proj_pod does not mount one volume at /projected" >&2
    return 1
  fi
  proj_src=$(vk get pod "$proj_pod" -o go-template='{{range .spec.volumes}}{{$v := .name}}{{with .projected}}{{range .sources}}{{with .configMap}}{{$n := .name}}{{range .items}}{{$v}}|cm:{{$n}}:{{.key}}={{.path}}{{"\n"}}{{end}}{{end}}{{with .secret}}{{$n := .name}}{{range .items}}{{$v}}|sec:{{$n}}:{{.key}}={{.path}}{{"\n"}}{{end}}{{end}}{{with .downwardAPI}}{{range .items}}{{$p := .path}}{{with .fieldRef}}{{$v}}|da:{{.fieldPath}}={{$p}}{{"\n"}}{{end}}{{end}}{{end}}{{end}}{{end}}{{end}}') || return 2
  if ! grep -Fxq "${proj_vol}|cm:report-config:mode=config/mode" <<<"$proj_src" ||
     ! grep -Fxq "${proj_vol}|sec:report-token:token=secret/token" <<<"$proj_src" ||
     ! grep -Fxq "${proj_vol}|da:metadata.labels=pod/labels" <<<"$proj_src"; then
    echo "FAIL: $proj_pod /projected volume '$proj_vol' is missing a required projected source" >&2
    return 1
  fi
  if ! proj_out=$(vk exec "$proj_pod" -- sh -ec '
    test -r /projected/config/mode && test -r /projected/pod/labels && test -s /projected/secret/token || { echo missing; exit 0; }
    printf "mode=%s\n" "$(cat /projected/config/mode)"
    cat /projected/pod/labels
  '); then
    echo "Cannot inspect /projected on $proj_pod" >&2
    return 2
  fi
  if [[ $proj_out == missing || $proj_out != *"mode=training"* || $proj_out != *'app="projected-demo"'* ]]; then
    echo "FAIL: $proj_pod is missing required projected files or label" >&2
    return 1
  fi
  hp_vol=$(vk get pod "$hp_pod" -o jsonpath='{.spec.containers[0].volumeMounts[?(@.mountPath=="/node-hostname")].name}') || return 2
  if [[ ! $hp_vol =~ ^[a-z0-9]([-a-z0-9]*[a-z0-9])?$ ]]; then
    echo "FAIL: $hp_pod does not mount one volume at /node-hostname" >&2
    return 1
  fi
  hp_spec=$(vk get pod "$hp_pod" -o jsonpath="{.spec.volumes[?(@.name==\"$hp_vol\")].hostPath.path},{.spec.volumes[?(@.name==\"$hp_vol\")].hostPath.type}") || return 2
  if [[ $hp_spec != "/etc/hostname,File" ]]; then
    echo "FAIL: $hp_pod /node-hostname volume '$hp_vol' hostPath is '${hp_spec:-none}', expected '/etc/hostname,File'" >&2
    return 1
  fi
  node=$(vk get pod "$hp_pod" -o jsonpath='{.spec.nodeName}') || return 2
  host_file=$(vk exec "$hp_pod" -- cat /node-hostname) || return 2
  ro=$(vk get pod "$hp_pod" -o jsonpath='{.spec.containers[0].volumeMounts[?(@.mountPath=="/node-hostname")].readOnly}') || return 2
  mountinfo=$(vk exec "$hp_pod" -- cat /proc/self/mountinfo) || return 2
  if [[ $ro != true ]] || ! awk '$5=="/node-hostname"{found=1; if ($6 ~ /(^|,)ro(,|$)/) ro=1} END{exit(found && ro ? 0 : 1)}' <<<"$mountinfo"; then
    echo "FAIL: $hp_pod /node-hostname is not mounted read-only" >&2
    return 1
  fi
  if [[ $host_file == "$node" ]]; then
    echo "PASS: projected sources present on $proj_pod and hostPath File on $hp_pod matches node $node read-only"
    return 0
  fi
  echo "FAIL: hostPath content on $hp_pod does not match node $node" >&2
  return 1
}
check_subpath overlay-demo
vol_ready && cat > "${vol_dir:?Run Setup first.}/hostpath-rw-demo.yaml" <<'EOF' &&
apiVersion: v1
kind: Pod
metadata:
  name: hostpath-rw-demo
spec:
  automountServiceAccountToken: false
  containers:
  - name: inspector
    image: busybox:1.36
    command: ["sh", "-c", "sleep 3600"]
    volumeMounts:
    - name: node-hostname
      mountPath: /node-hostname
  volumes:
  - name: node-hostname
    hostPath:
      path: /etc/hostname
      type: File
EOF
  vk apply -f "${vol_dir:?Run Setup first.}/hostpath-rw-demo.yaml" &&
  vk wait --for=condition=Ready pod/hostpath-rw-demo --timeout=180s
check_projected_and_hostpath projected-demo hostpath-rw-demo
vk delete pod hostpath-rw-demo &&
  check_subpath subpath-demo && check_projected_and_hostpath &&
  vk delete pod overlay-demo subpath-demo projected-demo hostpath-demo &&
  vk delete configmap nginx-custom
```

### Step 4: Test persistence across Pod replacement

**Goal:** Write sentinel files containing the first Pod's UID into `/usr/share/nginx/html/sentinel.txt` (`emptyDir`) and `/audit/sentinel.txt` (PVC), delete and recreate `report-stack`, and verify scratch cleared while audit survived and `/audit/runs.log` holds both UIDs. Then repeat the cycle on `report-stack-ephemeral` (replacing the PVC with `emptyDir: {}`) to confirm `check_persistence` fails with exit `1` when durable storage is missing.

<details>
<summary>Hint</summary>

Return exit code `1` only when the inspection succeeded and proved `/audit/sentinel.txt` is absent. Return exit code `2` for exec or connection errors so a network error cannot masquerade as the expected failure.

</details>

<details>
<summary>Solution and checks</summary>

```bash
check_persistence() {
  vol_ready || return 2
  local pod=$1 audit
  audit=$(vk exec "$pod" -c web -- sh -ec '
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
  uid=$(vk get pod "$1" -o jsonpath='{.metadata.uid}') && [[ -n $uid ]] || return 1
  echo "$uid"
}
replace_and_seed() {
  local pod=$1 file=$2
  uid1=$(pod_uid "$pod") || return 1
  vk exec "$pod" -c web -- sh -ec 'echo "$1" > /usr/share/nginx/html/sentinel.txt && echo "$1" > /audit/sentinel.txt && test "$(cat /usr/share/nginx/html/sentinel.txt)" = "$1" && test "$(cat /audit/sentinel.txt)" = "$1"' sh "$uid1" || return 1
  vk delete pod "$pod" && vk apply -f "$file" &&
    vk wait --for=condition=Ready "pod/$pod" --timeout=180s || return 1
  uid2=$(pod_uid "$pod") && [[ $uid1 != "$uid2" ]] || return 1
  echo "$pod replaced: $uid1 -> $uid2"
}
replace_and_seed report-stack "${vol_dir:?Run Setup first.}/report-stack.yaml" &&
  vk exec report-stack -c web -- cat /audit/runs.log &&
  check_persistence report-stack
```

Match both UIDs to `/audit/runs.log`: the Pod name stayed `report-stack`, while each [Pod UID](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/names/#uids) identifies a distinct Pod instance. Now run the wrong-answer control (`emptyDir` instead of PVC) in a subshell so `uid1` and `uid2` stay intact. Expect exit `1` and `Confirmed audit loss on report-stack-ephemeral`.

```bash
(
  vol_ready || exit 2
  pod=report-stack-ephemeral
  file="${vol_dir:?Run Setup first.}/$pod.yaml"
  vk patch --local --dry-run=client -f "${vol_dir:?Run Setup first.}/report-stack.yaml" --type=strategic \
    -p '{"metadata":{"name":"report-stack-ephemeral"},"spec":{"volumes":[{"name":"audit","persistentVolumeClaim":null,"emptyDir":{}}]}}' \
    -o yaml > "${vol_dir:?Run Setup first.}/report-stack-ephemeral.yaml" || exit 2
  vk apply -f "$file" && vk wait --for=condition=Ready "pod/$pod" --timeout=180s || exit 2
  replace_and_seed "$pod" "$file" || exit 2
  check_persistence "$pod" || {
    [[ $? == 1 ]] || exit 2
    vk delete pod "$pod" || exit 2
    echo "Confirmed audit loss on $pod"
    exit 1
  }
)
```

</details>

### Step 5: Diagnose a missing ConfigMap (`FailedMount`) and a missing PVC (`FailedScheduling`), then recover

**Goal:** Trigger and observe two distinct failure layers before repairing them:

1. Point `report-stack`'s ConfigMap volume at `report-config-missing`, observe the `FailedMount` event filtered by that Pod's UID and confirm both containers wait with `PodInitializing`, verify `check_ready` fails while broken, then restore `$vol_dir/report-stack.yaml` and verify `PASS`.
2. Deploy `uploads-api` referencing a non-existent PVC `uploads-pvc`, observe the `FailedScheduling` event filtered by that Pod's UID, verify `check_ready` fails while `Pending`, then create `uploads-pvc`, wait for `Ready`, and verify `PASS`.

<details>
<summary>Hint</summary>

Filter events with `--field-selector "involvedObject.uid=$uid,reason=FailedMount"` (and `reason=FailedScheduling` for the missing PVC) so events from earlier Pods with the same name never pollute the check ([Field Selectors](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/field-selectors/#list-of-supported-fields)).

</details>

<details>
<summary>Solution and checks</summary>

Expect `check_ready` to print `FAIL` (exit `1`) while the broken Pod is `Pending`, return `2` on lookup or API errors, and print `PASS` after you apply the fix. Restoration runs only when `inspect_mount` succeeds and `check_ready` returns `1`. Observed output from the hosted kind run: `FailedMount: MountVolume.SetUp failed for volume "report-config" : configmap "report-config-missing" not found`, `phase=Pending initWaiting=PodInitializing appWaiting=PodInitializing`, and `FAIL: report-stack is not ready (phase=Pending ready=False)`.

```bash
check_ready() {
  vol_ready || return 2
  local pod=$1 state phase ready
  state=$(vk get pod "$pod" -o jsonpath='{.status.phase},{.status.conditions[?(@.type=="Ready")].status}') || return 2
  phase=${state%%,*}
  ready=${state#*,}
  if [[ $phase == Running && $ready == True ]]; then
    echo "PASS: $pod is Running and Ready"
    return 0
  fi
  echo "FAIL: $pod is not ready (phase=${phase:-none} ready=${ready:-none})" >&2
  return 1
}
inspect_mount() {
  local uid event state i
  uid=$(pod_uid report-stack) || return 1
  for ((i=0; i<30; i++)); do
    event=$(vk get events --field-selector "involvedObject.uid=$uid,reason=FailedMount" -o jsonpath='{.items[*].message}') || return 1
    if [[ $event == *report-config-missing* ]]; then
      echo "FailedMount: $event"
      state=$(vk get pod report-stack -o jsonpath='phase={.status.phase} initWaiting={.status.initContainerStatuses[0].state.waiting.reason} appWaiting={.status.containerStatuses[0].state.waiting.reason}') || return 1
      echo "$state"
      [[ $state == 'phase=Pending initWaiting=PodInitializing appWaiting=PodInitializing' ]] && return 0
    fi
    sleep 2
  done
  vk describe pod report-stack >&2
  return 1
}
recover_report_stack() {
  local rc=0
  inspect_mount &&
    { check_ready report-stack || rc=$?; [[ $rc == 1 ]]; } &&
    vk delete pod report-stack && vk apply -f "${vol_dir:?Run Setup first.}/report-stack.yaml" &&
    vk wait --for=condition=Ready pod/report-stack --timeout=180s &&
    check_ready report-stack
}
vol_ready && vk patch --local --dry-run=client -f "${vol_dir:?Run Setup first.}/report-stack.yaml" --type=strategic \
  -p '{"spec":{"volumes":[{"name":"report-config","configMap":{"name":"report-config-missing"}}]}}' \
  -o yaml > "${vol_dir:?Run Setup first.}/report-stack-broken.yaml" &&
  vk delete pod report-stack && vk apply -f "${vol_dir:?Run Setup first.}/report-stack-broken.yaml" &&
  recover_report_stack
```

The [event selector](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/field-selectors/#list-of-supported-fields) excludes events from earlier Pods with the same name. If `inspect_mount` fails, the broken `report-stack` Pod and its UID stay intact: inspect `vk describe pod report-stack`, then rerun `recover_report_stack`.

Now run the missing-PVC diagnosis and recovery flow. Restoration runs only after `inspect_missing_pvc` succeeds and `check_ready uploads-api` returns `1`. Observed output from the hosted kind run: `FailedScheduling: 0/1 nodes are available: persistentvolumeclaim "uploads-pvc" not found. not found`, `FAIL: uploads-api is not ready (phase=Pending ready=none)`, and `uploadsPvcPhase=Bound`.

```bash
inspect_missing_pvc() {
  local uid event i
  uid=$(pod_uid uploads-api) || return 1
  for ((i=0; i<30; i++)); do
    event=$(vk get events --field-selector "involvedObject.uid=$uid,reason=FailedScheduling" -o jsonpath='{.items[*].message}') || return 1
    if [[ $event == *uploads-pvc* ]]; then
      echo "FailedScheduling: $event"
      return 0
    fi
    sleep 2
  done
  vk describe pod uploads-api >&2
  return 1
}
recover_uploads_api() {
  local rc=0
  inspect_missing_pvc &&
    { check_ready uploads-api || rc=$?; [[ $rc == 1 ]]; } &&
    vk apply -f "${vol_dir:?Run Setup first.}/uploads-pvc.yaml" &&
    vk wait --for=condition=Ready pod/uploads-api --timeout=180s &&
    vk get pvc uploads-pvc -o jsonpath='uploadsPvcPhase={.status.phase}{"\n"}' &&
    check_ready uploads-api &&
    vk delete pod uploads-api && vk delete pvc uploads-pvc
}
vol_ready && cat > "${vol_dir:?Run Setup first.}/uploads-api.yaml" <<'EOF' &&
apiVersion: v1
kind: Pod
metadata:
  name: uploads-api
spec:
  automountServiceAccountToken: false
  containers:
  - name: api
    image: nginx:1.27-alpine
    volumeMounts:
    - name: uploads
      mountPath: /uploads
  volumes:
  - name: uploads
    persistentVolumeClaim:
      claimName: uploads-pvc
EOF
  cat > "${vol_dir:?Run Setup first.}/uploads-pvc.yaml" <<'EOF' &&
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
EOF
  vk apply -f "${vol_dir:?Run Setup first.}/uploads-api.yaml" &&
  recover_uploads_api
```

If `inspect_missing_pvc` fails, `uploads-api` stays intact so you can inspect `vk describe pod uploads-api` and rerun `recover_uploads_api`.

</details>

**Success Criteria:**

- [ ] You can map each mounted path to `emptyDir`, ConfigMap, Secret, projected, `hostPath`, or PVC and explain its lifecycle.
- [ ] `report-audit-pvc` starts `Pending` under `WaitForFirstConsumer`, then transitions to `Bound` once `report-stack` schedules.
- [ ] `web` serves `/index.html` over HTTP matching `/usr/share/nginx/html/index.html`, and its declared `volumeMounts` list contains only `generated-site` and `audit`.
- [ ] `write-report` logs show both the symlink (`ls -l`) and target permissions (`ls -lL`, `-r--r-----` with numeric GID `1000`) for `/secret/token` without printing the token, and `/audit/runs.log` records `pod-uid=<UID>`.
- [ ] `check_subpath` fails on `overlay-demo` and passes on `subpath-demo`, and `check_projected_and_hostpath` rejects writable `hostpath-rw-demo` without altering `/etc/hostname` before verifying all three projected sources and the read-only `hostPath` file.
- [ ] `check_persistence` passes on `report-stack` (PVC) and fails with exit `1` on `report-stack-ephemeral` (`emptyDir`).
- [ ] Both `FailedMount` (missing ConfigMap) and `FailedScheduling` (missing PVC) are observed by Pod UID before recovery brings both Pods to `Running` and `Ready`.

### Cleanup

Remove only this run's private kind cluster and `/tmp` directory. The second call verifies against [kind's cluster list](https://kind.sigs.k8s.io/docs/user/quick-start/#interacting-with-your-cluster) on the original Docker daemon that the cluster and directory are gone. If either call fails, keep this shell, resolve the error, and retry.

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
- [Volume Attributes Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volume-attributes-classes/)
- [PersistentVolumeClaim API Reference](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/persistent-volume-claim-v1/)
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
- [kubectl user preferences (`kuberc`)](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/kuberc/)
- [kubectl Reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl/) ([events](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_events/), [logs](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/), [exec](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_exec/), [apply](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_apply/), [patch](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_patch/), [create configmap](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_configmap/), [create secret generic](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_secret_generic/))
- [kind Quick Start](https://kind.sigs.k8s.io/docs/user/quick-start/)
