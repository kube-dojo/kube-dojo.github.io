---
citations_verified: true
title: "Module 2.7: ConfigMaps & Secrets"
slug: k8s/cka/part2-workloads-scheduling/module-2.7-configmaps-secrets
revision_pending: false
sidebar:
  order: 8
lab:
  id: cka-2.7-configmaps-secrets
  url: https://killercoda.com/kubedojo/scenario/cka-2.7-configmaps-secrets
  duration: "45 min"
  difficulty: intermediate
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 55 minutes for reading; allow 35–45 minutes for the hands-on exercise.
>
> **Prerequisites**: Complete [Module 2.1: Pods Deep-Dive](../module-2.1-pods/) and [Module 2.2: Deployments](../module-2.2-deployments/) first, because this lesson assumes you can read Pod manifests and understand why recreating a Pod resets its running processes. The CKA exam environment runs Kubernetes {{exam-version cka}}, and the hands-on exercise creates its own disposable local `kind` cluster.
>
> **CKA Weight**: Workloads & Scheduling

---

## Learning Outcomes

After this module, you will be able to:

- **Design** a configuration strategy that separates container images from environment-specific settings and chooses correctly between ConfigMaps and Secrets.
- **Implement** ConfigMaps and Secrets from literals, files, directories, env files, and manifests, then deliver selected keys as environment variables or mounted files.
- **Compare** environment-variable injection, full volume mounts, projected volumes, and `subPath` (single-file or subdirectory) mounts by update behavior, security exposure, and application expectations.
- **Debug** Pods that fail or misbehave because of missing keys, wrong mount paths, stale values, invalid Secret encoding, trailing newlines, or file permissions.
- **Evaluate** when immutable configuration objects, versioned object names, least-privilege RBAC (Role-Based Access Control), encryption at rest, and external secret stores belong in production systems.

## Why This Module Matters

A container image packages application code and libraries, while runtime configuration controls how that application behaves in a specific environment. [Separating configuration from the image lets you run the same container image locally, in staging, and in production by changing only Kubernetes objects.](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#motivation) Without that separation, changing a single database hostname or feature flag forces you to rebuild, retag, and redeploy the image.

Kubernetes provides two API objects for this split. A **ConfigMap** stores non-confidential key-value pairs, such as log levels, hostnames, and configuration files ([ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/)). A **Secret** stores confidential data, such as passwords, bearer tokens, **TLS** (Transport Layer Security, encrypted network connections) private keys, and container registry credentials ([Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/)). Both objects are key-value maps, but Secrets carry stricter handling and security requirements.

Configuration has a runtime lifecycle that goes beyond creating YAML. You create the object in the Kubernetes API, **kubelet** (the node agent that runs containers) delivers the values to a Pod, the application process reads them, and later an operator updates or rotates them. Each handoff can fail in a distinct way:

- A missing required object or key prevents the container from starting ([Optional Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#restriction-secret-must-exist)) and surfaces in Pod events ([Using a Secret](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-a-secret)).
- An environment variable is copied into the process at container startup and never updates automatically when the underlying [ConfigMap](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically) or [Secret](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/#define-container-environment-variables-using-secret-data) changes.
- A full [ConfigMap](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically) or [Secret](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-secrets-as-files-from-a-pod) volume mount eventually updates on disk after kubelet syncs the change, whereas a `subPath` volume mount does not receive automatic updates.
- A Secret value encoded with an accidental trailing newline passes API validation and silently breaks authentication.

**Lesson advice.** Keep one rule in mind throughout this lesson: Kubernetes can deliver configuration to a Pod, but it cannot force an application process to reread values it already cached in memory. Every manifest choice should pair the delivery mechanism with a clear reload, restart, and verification step.

The CKA exam runs Kubernetes {{exam-version cka}} ([Linux Foundation CKA FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks#what-application-version-is-running-in-the-exam-environment)). Commands in the theory and quiz sections below are safe previews (`--dry-run=client`) or carry uppercase placeholders (`<CONTEXT>`, `<NAMESPACE>`, `<POD_NAME>`) so they do not alter an existing cluster. The [Hands-On Exercise](#hands-on-exercise) creates a private `kind` cluster and runs every pattern end to end.

## Core Content

### 1. Configuration Is Runtime Input, Not Image Content

[A ConfigMap is a Kubernetes API object for non-confidential data in key-value pairs.](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/) Unlike workload objects that have a `spec` field, a ConfigMap uses `data` for UTF-8 strings and optional `binaryData` for base64-encoded binary bytes ([ConfigMap object](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#configmap-object)). Keys in `data` and `binaryData` must consist of alphanumeric characters, `-`, `_`, or `.`, and keys cannot overlap between `data` and `binaryData` ([ConfigMap object](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#configmap-object)).

[A ConfigMap cannot exceed 1 MiB of data.](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#motivation) [Individual Secrets are also limited to 1 MiB.](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#restriction-data-size) For larger files or datasets, use a volume backed by persistent storage or a dedicated service instead of packing large payloads into **etcd** (the cluster's backing key-value store).

A Pod and any [ConfigMap](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#configmaps-and-pods) or [Secret](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#introduction) it references in its spec (including [`imagePullSecrets`](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-imagepullsecrets-1)) must live in the same namespace. [Static Pods (Pods managed directly by kubelet from local node files) cannot reference ConfigMaps or Secrets.](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#restriction-static-pod)

[A Pod can consume a ConfigMap in four ways:](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#configmaps-and-pods)

1. Inside a container's `command` and `args`.
2. As container environment variables (`env` or `envFrom`).
3. As files in a read-only volume mounted into the container.
4. By running code in the Pod that calls the Kubernetes API directly (the only mode that can read a ConfigMap in another namespace or subscribe to API watches directly).

```ascii
+----------------------+        +----------------------+        +-------------------------+
| Container Image      |        | Kubernetes Object    |        | Runtime View in Pod     |
|----------------------|        |----------------------|        |-------------------------|
| app binary           |        | ConfigMap            |        | env vars, args, or files|
| libraries            |        | Secret               |        | env vars or files       |
| default config       |        | projected volume     |        | merged read-only tree   |
+----------------------+        +----------------------+        +-------------------------+
          |                              |                              |
          | same image across envs       | environment-specific data    | delivered by kubelet
          +------------------------------+------------------------------+
```

**Lesson advice.** Classify every setting by two questions before writing YAML: is it confidential (ConfigMap vs Secret), and does the application read it once at startup or reload it from files? Match the Kubernetes injection method to the application's actual read behavior rather than the shortest manifest.

> **Active learning prompt:** Your service needs `PAYMENTS_API_URL`, `FEATURE_CHECKOUT_V2`, and `PAYMENTS_API_TOKEN`. Which values belong in a ConfigMap, which belong in a Secret, and which injection pattern fits if the application reads only environment variables at startup?

<details>
<summary>Check your reasoning</summary>

`PAYMENTS_API_URL` and `FEATURE_CHECKOUT_V2` are non-confidential settings and belong in a ConfigMap. `PAYMENTS_API_TOKEN` is a credential and belongs in a Secret. Because this application only reads environment variables at startup, map the ConfigMap keys via `configMapKeyRef` (or prefixed `envFrom`) and map `PAYMENTS_API_TOKEN` explicitly via `secretKeyRef`, then plan a rolling restart whenever any value changes.

</details>

### 2. Creating ConfigMaps From Literals, Files, Directories, and Env Files

Every key under `data` maps to a UTF-8 string value, whereas `--from-file` stores non-UTF-8 file bytes under `binaryData` (base64-encoded), which `envFrom` does not import ([create_configmap.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_configmap.go#L296-L371), [kubelet_pods.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L819-L826)). A text value can be a short setting like `info` or an entire multi-line file like `nginx.conf`. Kubernetes does not guess whether a file should stay whole or be split into individual keys; the `kubectl create configmap` flag decides ([kubectl create configmap](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_configmap/)).

#### From literals (`--from-literal`)

Use `--from-literal=KEY=VALUE` when you have a small number of known key-value pairs ([kubectl create configmap](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_configmap/)). Add `--dry-run=client -o yaml` to preview the exact manifest before creating anything in a cluster:

```bash
kubectl create configmap app-config \
  --from-literal=LOG_LEVEL=info \
  --from-literal=CACHE_TTL_SECONDS=300 \
  --from-literal=FEATURE_CHECKOUT_V2=true \
  --dry-run=client -o yaml
```

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-config
data:
  CACHE_TTL_SECONDS: "300"
  FEATURE_CHECKOUT_V2: "true"
  LOG_LEVEL: info
```

#### From a single file (`--from-file`)

[Use `--from-file=PATH` when the application expects an entire file under a single key.](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_configmap/) By default, the key name is the file's basename and the value is the full file content. Kubernetes does **not** split `key=value` lines inside a file passed to `--from-file`.

```bash
kubectl create configmap app-file-config \
  --from-file=/path/to/CONFIG.PROPERTIES \
  --dry-run=client -o yaml
```

For a file named `config.properties` containing three `key=value` lines, the resulting manifest keeps the whole file under one key:

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-file-config
data:
  config.properties: |
    database.host=orders-db.default.svc.cluster.local
    database.port=5432
    cache.enabled=true
```

To assign a custom key name instead of the local filename, pass `--from-file=KEY=PATH` ([kubectl create configmap](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_configmap/)). That key name becomes the filename inside a mounted volume unless the Pod remaps it with `items`:

```bash
kubectl create configmap app-file-config-v2 \
  --from-file=application.properties=/path/to/CONFIG.PROPERTIES \
  --dry-run=client -o yaml
```

#### From an env file (`--from-env-file`)

[Use `--from-env-file=PATH` when each `KEY=VALUE` line in the file should become its own ConfigMap key.](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#create-configmaps-from-files) Blank lines and lines starting with `#` are ignored, quotes are kept literally as part of the value, and `--from-env-file` can be repeated to merge multiple env files ([Configure a Pod to Use a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#create-configmaps-from-files)).

```bash
kubectl create configmap app-env-config \
  --from-env-file=/path/to/APP.ENV \
  --dry-run=client -o yaml
```

Unlike `--from-file`, the resulting manifest splits each parsed line into its own key:

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-env-config
data:
  CACHE_TTL_SECONDS: "120"
  FEATURE_CHECKOUT_V2: "false"
  LOG_LEVEL: debug
```

#### From a directory (`--from-file=DIR/`)

[When you pass a directory to `--from-file`, `kubectl` packages every regular file in that directory into the ConfigMap using its basename as the key.](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_configmap/) Non-regular entries (subdirectories, symlinks, devices, and pipes) are ignored ([kubectl create configmap](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_configmap/)). Because `.` is a valid ConfigMap key character (`[-._a-zA-Z0-9]+`), **regular dotfiles such as `.env` are included**, while a regular file with an invalid key name such as `notes.txt~` causes `kubectl` to fail with an error ([create_configmap.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_configmap.go#L296-L371), [validation.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apimachinery/pkg/util/validation/validation.go#L405-L420)).

```bash
kubectl create configmap app-directory-config \
  --from-file=/path/to/CONFIG_DIR/ \
  --dry-run=client -o yaml
```

**Lesson advice.** Inspect a directory with `ls -la` before importing it with `--from-file=DIR/`. An overlooked `.env` file with local tokens will be copied straight into a plaintext ConfigMap.

| Creation Method | Best Use | Resulting Keys | Common Exam Risk |
|---|---|---|---|
| `--from-literal=KEY=VAL` | A few known scalar values | One key per flag | Misspelling a key name |
| `--from-file=FILE` | Application expects the whole file | File basename becomes one key | Expecting `KEY=VAL` lines to split automatically |
| `--from-file=KEY=FILE` | Container needs a specific filename | Custom `KEY` becomes one key | Forgetting the custom key when referencing it |
| `--from-file=DIR/` | Several files in one mounted folder | One key per regular file | Regular dotfiles (`.env`) are included; subdirectories and symlinks are ignored; invalid regular filenames fail `kubectl` |
| `--from-env-file=FILE` | Each `KEY=VAL` line becomes a key | One key per parsed line | Using it on multi-line YAML/JSON or forgetting quotes are kept literally |

#### From a YAML manifest

Writing a manifest is often clearest for multi-line files and version-controlled changes. The following ConfigMap (`orders-config`) holds one scalar key (`LOG_LEVEL`) and two file-like keys (`application.yaml` and `routes.yaml`), and the manifests in Section 3 reference these exact keys:

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: orders-config
data:
  LOG_LEVEL: "info"
  routes.yaml: |
    routes:
      - path: /health
        upstream: local
  application.yaml: |
    database:
      host: orders-db.default.svc.cluster.local
      port: 5432
    features:
      checkoutV2: true
```

> **Active learning prompt:** You created a ConfigMap from `app.properties` using `--from-file=app.properties`, then attached it to a Pod with `envFrom`. The application reports that `database.host` is unset. What environment variable did Kubernetes actually inject, and which creation flag should you have used?

<details>
<summary>Check your reasoning</summary>

`--from-file=app.properties` stored the entire file under one key named `app.properties`. In Kubernetes {{exam-version cka}}, `envFrom` copies every key in `data` into the container environment without skipping dotted names ([kubelet_pods.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L819-L826)), so the container receives one variable literally named `app.properties` holding the full file text, and `database.host` is never created. Recreate the ConfigMap with `--from-env-file=app.properties` (and use environment-variable-friendly key names) if each line should become a separate environment variable.

</details>

### 3. Injecting ConfigMaps: Environment Variables, Files, Key Path Mapping, and `subPath`

Once a ConfigMap exists, the Pod spec controls how each container receives its keys.

#### Single-key environment variables (`env.valueFrom.configMapKeyRef`)

[Use `env[].valueFrom.configMapKeyRef` to map one ConfigMap key to one container environment variable under any variable name you choose.](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#using-configmaps-as-environment-variables) Setting `optional: true` allows the container to start even if the ConfigMap or key does not exist; by default, a missing required key blocks container startup ([Configure a Pod to Use a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/)). Explicit `env` entries override keys imported by `envFrom` if both define the same variable name ([kubelet_pods.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L795-L796)).

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: app-env-single
spec:
  containers:
  - name: app
    image: nginx:1.30.8
    env:
    - name: APP_LOG_LEVEL
      valueFrom:
        configMapKeyRef:
          name: app-config
          key: LOG_LEVEL
    - name: APP_CACHE_TTL_SECONDS
      valueFrom:
        configMapKeyRef:
          name: app-config
          key: CACHE_TTL_SECONDS
```

#### Bulk environment variables (`envFrom.configMapRef`)

[Use `envFrom[].configMapRef` to import every key in the ConfigMap's `data` field as a container environment variable.](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#configure-all-key-value-pairs-in-a-configmap-as-container-environment-variables) `envFrom` reads only `data`, never `binaryData` ([kubelet_pods.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L819-L826)). An optional `prefix` prepends a string such as `APP_` to every imported variable name.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: app-env-all
spec:
  containers:
  - name: app
    image: nginx:1.30.8
    envFrom:
    - configMapRef:
        name: app-config
      prefix: APP_
```

#### Full volume mount

[When you mount a ConfigMap as a volume without `items`, every key in the ConfigMap becomes a file named after the key inside `mountPath`.](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#using-configmaps-as-files-from-a-pod) [A ConfigMap volume is always mounted `readOnly`.](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#configmap) Because `orders-config` contains `LOG_LEVEL`, `application.yaml`, and `routes.yaml`, mounting it at `/etc/app` creates `/etc/app/LOG_LEVEL`, `/etc/app/application.yaml`, and `/etc/app/routes.yaml`:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: app-config-volume
spec:
  containers:
  - name: app
    image: nginx:1.30.8
    volumeMounts:
    - name: app-config-volume
      mountPath: /etc/app
      readOnly: true
  volumes:
  - name: app-config-volume
    configMap:
      name: orders-config
```

Mounting a volume at an existing container directory hides the original files that the container image had in that directory ([Configure a Pod to Use a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#populate-a-volume-with-data-stored-in-a-configmap)). **Lesson advice.** Mount ConfigMaps into a dedicated directory (such as `/etc/app`) unless you intentionally want to replace the entire directory, or use `subPath` when you must replace only one file inside an existing directory.

#### Selecting and renaming files with `items`

[Add `items` to a ConfigMap volume when you want only specific keys projected or want different relative paths inside `mountPath`.](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#configmaps-and-pods) Unlisted keys are not created as files. [If an `items` entry names a key that does not exist in the ConfigMap, volume setup fails and blocks the Pod from starting unless the volume sets `optional: true`.](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/pod-v1/#ConfigMapVolumeSource)

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: app-config-items
spec:
  containers:
  - name: app
    image: nginx:1.30.8
    volumeMounts:
    - name: app-config-volume
      mountPath: /etc/app
      readOnly: true
  volumes:
  - name: app-config-volume
    configMap:
      name: orders-config
      items:
      - key: application.yaml
        path: config/application.yaml
      - key: routes.yaml
        path: routes.yaml
```

This creates `/etc/app/config/application.yaml` and `/etc/app/routes.yaml`, while omitting `LOG_LEVEL`.

#### Mounting one file or directory with `subPath`

[`volumeMounts[*].subPath` mounts a single file or directory from inside a volume instead of mounting the volume's root.](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#using-subpath) For a ConfigMap, a common use is replacing `/etc/nginx/conf.d/default.conf` without hiding sibling files in `/etc/nginx/conf.d/`.

The trade-off is critical: a container using a [ConfigMap](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically), [Secret](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-secrets-as-files-from-a-pod), or [projected volume](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#serviceaccounttoken) as a `subPath` mount never receives automatic updates when the object changes.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: nginx-subpath-config
spec:
  containers:
  - name: nginx
    image: nginx:1.30.8
    volumeMounts:
    - name: nginx-config
      mountPath: /etc/nginx/conf.d/default.conf
      subPath: nginx.conf
      readOnly: true
  volumes:
  - name: nginx-config
    configMap:
      name: nginx-config
      items:
      - key: nginx.conf
        path: nginx.conf
```

| Injection Pattern | Container View | Updates in Running Pod | Best Fit | Main Risk |
|---|---|---|---|---|
| `env` (`configMapKeyRef`) | One named env var | No | Explicit startup settings | Missing required key blocks container (`CreateContainerConfigError`) |
| `envFrom` (`configMapRef`) | Every `data` key as an env var | No | Small apps using env-only config | Broad exposure and name collisions |
| Full volume mount | Read-only directory of files | Yes, after kubelet sync delay | File-based, reloadable configs | Hides existing image files at `mountPath` |
| Volume with `items` | Selected keys and relative paths | Yes, unless mounted via `subPath` | Curated file tree | Missing required `items.key` blocks Pod start unless `optional: true`; wrong `items.path` puts file in wrong location |
| `subPath` mount | One file or directory from volume | No | Replacing one file inside a populated directory | Stale file until Pod is recreated |

#### How full volume updates reach a Pod

[When a ConfigMap mounted as a full volume is updated, kubelet updates the projected files on its periodic sync loop using its local cache.](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically) The cache mode is set by `configMapAndSecretChangeDetectionStrategy` in `KubeletConfiguration` (`Watch` by default, TTL-based (Time-To-Live), or direct polling), so total propagation delay can be up to the kubelet sync period plus the cache propagation delay ([ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)).

Internally, kubelet's `AtomicWriter` writes the real files into a hidden timestamped directory, points a `..data` symlink at that directory, and exposes each key as a symlink to `..data/<key>` ([atomic_writer.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/util/atomic_writer.go#L50-L56)). When the ConfigMap changes, kubelet swaps `..data` atomically so a single file open resolves to either the old generation or the new generation. Separate file opens are not transactional across a swap: an application that opens two related files (such as a TLS certificate and private key) can read one from each generation, so prefer a single combined bundle where supported or detect a mismatch and retry ([Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#podcertificate)). Even after kubelet updates the files, the application must reread or reload them to apply the change.

> **Active learning prompt:** An NGINX image already contains files in `/etc/nginx/conf.d/`, and you want to override only `default.conf`. Which mount option preserves the other files in that directory, and what operational cost do you accept?

<details>
<summary>Check your reasoning</summary>

Use `subPath: nginx.conf` with `mountPath: /etc/nginx/conf.d/default.conf`. That replaces only `default.conf` without hiding sibling files, but the file will never receive automatic ConfigMap updates—you must recreate the Pod (or roll out its Deployment) to pick up changes.

</details>

### 4. Creating and Using Secrets Without Confusing Encoding With Security

[A Secret stores small amounts of confidential data such as passwords, tokens, or keys.](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/) **Base64 encoding in a Secret's `data` field is not encryption.** [Kubernetes encodes `data` values in standard base64 (RFC 4648 Section 4) so JSON and YAML manifests can carry arbitrary bytes safely.](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/secret-v1/#Secret) [By default, Secrets are stored unencrypted in etcd, and anyone with API access to read the Secret can decode it.](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/)

#### Creating Secrets imperatively

[`kubectl create secret generic` encodes plain-text literals or files into base64 for you.](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/#create-a-secret-directly-with-kubectl) [Wrap values containing shell metacharacters (`$`, `\`, `*`, `=`, `!`) in single quotes, or pass them from files with `--from-file` where no shell escaping is needed.](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/#provide-prod-test-creds)

```bash
kubectl create secret generic db-creds \
  --from-literal=username=orders_user \
  --from-literal=password='example-db-password' \
  --dry-run=client -o yaml
```

To decode one key in a lab or approved debugging session, use JSONPath and `base64 -d`:

```bash
kubectl get secret <SECRET_NAME> -n <NAMESPACE> \
  -o jsonpath='{.data.password}' | base64 -d
```

**Lesson advice.** Avoid printing real production Secrets into terminal scrollback, CI logs, or shell history.

#### Writing Secret manifests: `stringData` vs `data`

[In a hand-written manifest, `stringData` accepts plain text and Kubernetes merges it into `data` as base64 when storing the object.](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#restriction-names-data) If the same key appears in both `data` and `stringData`, `stringData` wins. Note that [`stringData` does not work well with Server-Side Apply](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#basic-authentication-secret), because the server clears `stringData` after merging it into `data`.

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: db-creds
type: Opaque
stringData:
  username: orders_user
  password: example-db-password
```

[If you write `data` directly, every value must be a valid standard base64 string.](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#restriction-names-data) Characters outside standard base64 (such as `-` in `example-db-password`) are rejected by the API server with an illegal base64 error. When encoding a value on the command line, use `printf '%s'` or `echo -n`—never plain `echo`, which appends a trailing newline (`\n`) that becomes part of the stored credential:

```bash
printf '%s' 'example-db-password' | base64
```

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: db-creds-encoded
type: Opaque
data:
  username: b3JkZXJzX3VzZXI=
  password: ZXhhbXBsZS1kYi1wYXNzd29yZA==
```

#### Built-in Secret types and API validation

[Kubernetes provides built-in Secret types that document intent and enable server-side key validation for several common formats.](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#secret-types) A built-in type does not encrypt the data; it checks required keys or structure.

| Secret Type | Expected Keys | Primary Use | API Validation Behavior |
|---|---|---|---|
| `Opaque` (default) | Any valid keys | Generic application credentials | Key name and base64 syntax only |
| [`kubernetes.io/tls`](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#tls-secrets) | `tls.crt`, `tls.key` | TLS certificate and private key | Checks `tls.crt` and `tls.key` exist (does not validate key contents) |
| [`kubernetes.io/dockerconfigjson`](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#docker-config-secrets) | `.dockerconfigjson` | Private image registry auth | Checks `.dockerconfigjson` exists and parses as valid JSON |
| [`kubernetes.io/basic-auth`](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#basic-authentication-secret) | `username`, `password` | HTTP basic authentication | Checks at least `username` or `password` exists |
| [`kubernetes.io/ssh-auth`](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#ssh-authentication-secrets) | `ssh-privatekey` | SSH private key material | Checks `ssh-privatekey` exists |
| [`kubernetes.io/service-account-token`](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#serviceaccount-token-secrets) | `token` (controller-populated) | Legacy long-lived ServiceAccount token | Requires `kubernetes.io/service-account.name` annotation; prefer `TokenRequest` API / projected tokens |
| [`bootstrap.kubernetes.io/token`](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#bootstrap-token-secrets) | `token-id`, `token-secret`, optional fields | Node bootstrap flows | Used by control-plane bootstrap controllers |

#### Delivering Secrets to Pods

Secrets can be injected as environment variables (`env[].valueFrom.secretKeyRef` or `envFrom[].secretRef`), mounted as files in a volume, or referenced by `imagePullSecrets` so kubelet can authenticate to a private container registry ([Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#uses-for-secrets)).

On Linux nodes, [Secret volumes use `tmpfs` (a RAM-backed filesystem) and are always mounted `readOnly`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#secret), and [kubelet deletes its local copy of the confidential data when the Pod is deleted](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#information-security-for-secrets). However, a Secret volume does not guarantee bytes stay off disk on every node: on Linux nodes with swap enabled whose kernel lacks `tmpfs` `noswap` support, kubelet proceeds with a warning and mounted bytes can be paged to swap ([Swap Memory Management](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/swap-memory-management/#memory-backed-volumes)), and on Windows nodes Secret volume files are written to local node storage in clear text ([Windows Node Security](https://v1-37.docs.kubernetes.io/docs/concepts/security/windows-security/#protection-for-secret-data-on-nodes)).

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: app-secret-env
spec:
  containers:
  - name: app
    image: nginx:1.30.8
    env:
    - name: DATABASE_USERNAME
      valueFrom:
        secretKeyRef:
          name: db-creds
          key: username
    - name: DATABASE_PASSWORD
      valueFrom:
        secretKeyRef:
          name: db-creds
          key: password
```

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: app-secret-volume
spec:
  containers:
  - name: app
    image: nginx:1.30.8
    volumeMounts:
    - name: db-creds-volume
      mountPath: /etc/db-creds
      readOnly: true
  volumes:
  - name: db-creds-volume
    secret:
      secretName: db-creds
      defaultMode: 0400
```

[If you omit `defaultMode`, Kubernetes defaults Secret file permissions to `0644`.](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/#set-posix-permissions-for-secret-keys) Write octal modes (such as `0400`) in YAML, or decimal integers (such as `256`) in JSON because JSON does not support octal literals ([Distribute Credentials Securely](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/#set-posix-permissions-for-secret-keys)).

**Important permission check:** Because kubelet exposes Secret files as symlinks into `..data/`, `ls -l /etc/db-creds` prints symlink modes (`lrwxrwxrwx`) regardless of `defaultMode` ([atomic_writer.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/util/atomic_writer.go#L50-L56)). Use `ls -lL /etc/db-creds` to dereference the symlinks and inspect the real target file mode (`-r--------` for `0400`). Also check which UID (user ID) runs your application process: a root-owned `0400` file is readable by root, whereas a non-root container process needs matching group ownership (`fsGroup`, the Pod filesystem group ID, with `0440`) or matching file ownership.

For TLS certificates, `kubectl create secret tls` requires an existing PEM-encoded (Privacy-Enhanced Mail text format) certificate and matching private key ([kubectl create secret tls](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_secret_tls/)):

```bash
kubectl create secret tls web-tls \
  --cert=/path/to/TLS.CRT \
  --key=/path/to/TLS.KEY \
  --dry-run=client -o yaml
```

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: tls-nginx
spec:
  containers:
  - name: nginx
    image: nginx:1.30.8
    volumeMounts:
    - name: tls-certs
      mountPath: /etc/nginx/tls
      readOnly: true
  volumes:
  - name: tls-certs
    secret:
      secretName: web-tls
      defaultMode: 0400
```

| Secret Delivery Choice | Exposure Inside Container | Update Behavior | Typical Fit |
|---|---|---|---|
| Environment variable (`secretKeyRef`) | Present in process environment | Requires Pod recreation | Apps that can only read env vars |
| Full Secret volume (`ro`, Linux `tmpfs`) | Must open file path | Files update after kubelet sync | Passwords, tokens, TLS certificates |
| `subPath` file mount | Must open exact file path | Never updates automatically | Replacing one file in an existing directory |
| `imagePullSecrets` | Used by kubelet, not app process | Applied when pulling container image | Private container registry authentication |

#### Securing Secrets in real clusters

[To protect Secrets beyond base64 encoding, Kubernetes recommends four layered controls:](https://v1-37.docs.kubernetes.io/docs/concepts/security/secrets-good-practices/)

1. **Encryption at rest in etcd:** Configure `--encryption-provider-config` with the same compatible `EncryptionConfiguration` on every `kube-apiserver`, placing the new encrypting provider (such as `kms` v2, a Key Management Service provider, or `secretbox`) first for `secrets` so new writes are encrypted ([Encrypting Confidential Data at Rest](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/encrypt-data/#write-an-encryption-configuration-file)). For a first migration from plaintext, keep `identity` after the encrypting provider on every API server (or keep previously used decrypting providers during a key or provider transition) so existing etcd records stay readable during migration. Configuring a provider only encrypts *future* writes—once every API server can read and write with the new config, rewrite every existing Secret across all namespaces (syntax: `kubectl --context <CONTEXT> get secrets --all-namespaces -o json | kubectl --context <CONTEXT> replace -f -`, which rewrites every Secret cluster-wide on `<CONTEXT>`), verify the ciphertext in etcd, and only then remove the `identity` fallback ([Encrypting Confidential Data at Rest](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/encrypt-data/#ensure-all-secrets-are-encrypted)).
2. **Least-privilege RBAC:** Restrict `get`, `list`, and `watch` on Secrets—`list` and `watch` return full Secret payloads just like `get` ([RBAC Good Practices](https://v1-37.docs.kubernetes.io/docs/concepts/security/rbac-good-practices/#listing-secrets)). Also restrict workload creation, because anyone who can create a Pod or Deployment in a namespace can mount and read any Secret in that namespace ([RBAC Good Practices](https://v1-37.docs.kubernetes.io/docs/concepts/security/rbac-good-practices/#workload-creation)), and any `privileged: true` container on a node can access all Secrets mounted on that node ([Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#configure-least-privilege-access-to-secrets)).
3. **Container-level scoping:** In a multi-container Pod, mount a Secret only into the specific container that needs it ([Good practices for Kubernetes Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/security/secrets-good-practices/#restrict-secret-access-to-specific-containers)).
4. **External secret stores:** Keep long-lived source-of-truth credentials outside etcd using external providers such as the Secrets Store CSI (Container Storage Interface) Driver ([Good practices for Kubernetes Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/security/secrets-good-practices/#configure-access-to-external-secrets)).

> **Active learning prompt:** A security review requires that a database password must not appear in `kubectl exec <POD_NAME> -- env`. The application can read either an environment variable or a file. Which delivery method satisfies the requirement, and how do you verify the file mode inside the container?

<details>
<summary>Check your reasoning</summary>

Mount the Secret as a read-only volume (`readOnly: true`) with a restrictive `defaultMode` (such as `0400`, or `0440` with an `fsGroup` for a non-root user) instead of injecting it via `env` or `envFrom`. Verify the real target file mode inside the container with `kubectl exec <POD_NAME> -n <NAMESPACE> -- ls -lL /etc/db-creds` (not plain `ls -l`, which only displays symlink permissions).

</details>

### 5. Updates, Immutability, Projected Volumes, and Troubleshooting

#### Comparing update behavior

Patching a mutable ConfigMap or Secret updates the API object in etcd once the request succeeds, but running Pods respond differently depending on how they consume it (syntax for patching a ConfigMap on `<CONTEXT>`):

```bash
kubectl --context <CONTEXT> patch configmap <CONFIGMAP_NAME> -n <NAMESPACE> \
  --type merge \
  -p '{"data":{"LOG_LEVEL":"debug"}}'
```

```ascii
+----------------------+        +----------------------+        +-------------------------+
| ConfigMap update     |        | Injection method     |        | Running Pod outcome     |
|----------------------|        |----------------------|        |-------------------------|
| LOG_LEVEL=debug      | -----> | env / envFrom        | -----> | old value until restart |
| app.yaml changed     | -----> | full volume mount    | -----> | file refresh after sync |
| nginx.conf changed   | -----> | subPath file mount   | -----> | stale until restart     |
+----------------------+        +----------------------+        +-------------------------+
```

#### Immutable ConfigMaps and Secrets

[Since Kubernetes v1.21, you can set `immutable: true` on any ConfigMap or Secret.](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#configmap-immutable) <!-- exam-version-literal: historical 1.21 --> Once `immutable: true` is set, Kubernetes rejects changes to `data`, `binaryData`, and `immutable` (you cannot switch it back to mutable), while **object metadata such as labels and annotations can still be modified** ([ConfigMap API v1](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/config-map-v1/#ConfigMap), [Secret API v1](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/secret-v1/#Secret)).

Immutability provides two production benefits: it prevents accidental in-place mutations that break running Pods, and it reduces load on `kube-apiserver` in large clusters because kubelet closes watches on immutable objects ([Immutable ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#configmap-immutable)). To roll out a change, create a new versioned object (such as `app-config-v2`) and update the Deployment's Pod template so Kubernetes performs a tracked rolling update:

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-config-v1
immutable: true
data:
  LOG_LEVEL: info
  CACHE_TTL_SECONDS: "300"
```

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: orders-api
spec:
  replicas: 3
  selector:
    matchLabels:
      app: orders-api
  template:
    metadata:
      labels:
        app: orders-api
    spec:
      containers:
      - name: orders-api
        image: nginx:1.30.8
        envFrom:
        - configMapRef:
            name: app-config-v2
```

#### Projected volumes

[A **projected volume** merges multiple Kubernetes volume sources into a single mounted directory inside the container.](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/) In Kubernetes {{exam-version cka}}, a projected volume supports six source types: `configMap`, `secret`, `downwardAPI` (Pod and container metadata), `serviceAccountToken`, plus `clusterTrustBundle` and `podCertificate` (both stable since v1.37) ([Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/), [Downward API](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/downward-api/)). <!-- exam-version-literal: historical 1.37 -->

Two syntax differences trip people up on the exam ([Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/)):

- Inside `projected.sources[].secret`, the field is `name` (not `secretName`).
- `defaultMode` is set once at the `projected` level, while individual `items` can override permissions with per-item `mode`.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: projected-config-demo
spec:
  containers:
  - name: app
    image: nginx:1.30.8
    volumeMounts:
    - name: combined-config
      mountPath: /etc/runtime
      readOnly: true
  volumes:
  - name: combined-config
    projected:
      sources:
      - configMap:
          name: app-config
          items:
          - key: LOG_LEVEL
            path: config/log-level
      - secret:
          name: db-creds
          items:
          - key: username
            path: secrets/db-username
            mode: 0400
      - downwardAPI:
          items:
          - path: pod/name
            fieldRef:
              fieldPath: metadata.name
```

This merges the three sources into `/etc/runtime/config/log-level`, `/etc/runtime/secrets/db-username`, and `/etc/runtime/pod/name`.

#### Troubleshooting configuration failures

**Lesson advice.** Trace every failure in order from API object to Pod spec to container runtime:

1. Check Pod status and events first (`kubectl describe pod <POD_NAME> -n <NAMESPACE>`). Missing required ConfigMaps, Secrets, or keys report exact error messages in Events ([Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-a-secret), [kubelet_pods.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L917-L944)).
2. Compare the referenced object's actual keys (`kubectl get configmap <CONFIGMAP_NAME> -n <NAMESPACE> -o yaml`) against the Pod spec (`kubectl get pod <POD_NAME> -n <NAMESPACE> -o yaml`). Keys are case-sensitive.
3. Inspect what the container actually sees (`kubectl exec <POD_NAME> -n <NAMESPACE> -- ls -lL <MOUNT_PATH>` and `cat <FILE_PATH>`).
4. For Secret authentication mismatches in a lab or controlled debug session, reveal invisible bytes such as trailing newlines with `cat -e` (`$` marks a newline) or `od -An -tx1` (`0a` is a newline byte).

```bash
kubectl describe pod <POD_NAME> -n <NAMESPACE>

kubectl get configmap <CONFIGMAP_NAME> -n <NAMESPACE> -o yaml

kubectl exec <POD_NAME> -n <NAMESPACE> -- ls -lL /etc/db-creds

kubectl get secret <SECRET_NAME> -n <NAMESPACE> \
  -o jsonpath='{.data.password}' | base64 -d | cat -e
```

| Symptom | Likely Cause | First Check | Usual Fix |
|---|---|---|---|
| `CreateContainerConfigError` | Missing required ConfigMap, Secret, or env key | `kubectl describe pod <POD_NAME> -n <NAMESPACE>` events | Create the object or fix the object/key name (same namespace) |
| Pod stuck in `ContainerCreating` on volume mount | Missing required ConfigMap/Secret volume or nonexistent `items.key` | `kubectl describe pod <POD_NAME> -n <NAMESPACE>` events (`MountVolume.SetUp failed`) | Create the object/key, fix `items.key`, or set `optional: true` |
| Env var still shows old value | ConfigMap or Secret changed after container start | Compare API object with `kubectl exec <POD_NAME> -n <NAMESPACE> -- env` | Recreate the Pod or trigger a Deployment rollout |
| Mounted file behavior is stale | `subPath` mount, or application cached the file in memory | Compare mounted file bytes with the API object; check Pod YAML for `subPath` | Recreate the Pod if using `subPath`; if bytes already match, reload the app |
| Expected file missing in a running container | Key omitted from `items`, `optional: true` missing key, or wrong `items.path` | Inspect `volumes` `items` and `ls -la` inside `mountPath` | Add the key to `items` or fix `items.path` / `mountPath` |
| Auth fails with correct-looking password | Encoded trailing newline or wrong Secret key | Decode with `base64 -d \| cat -e` or `od -An -tx1` | Recreate with `stringData`, `printf '%s'`, or `kubectl create secret generic` |
| App cannot read Secret file | Restrictive target mode or UID/group mismatch | `ls -lL` inside container and compare with app UID/GID | Adjust `defaultMode`, `fsGroup`, or container `runAsUser` |

## Patterns & Anti-Patterns

- **Lesson advice.** Treat production configuration as a versioned release artifact. Pairing `immutable: true` with versioned object names (such as `orders-api-config-v2`) forces every configuration change through a tracked Deployment rollout and keeps the previous object intact for instant rollback.
- **Lesson advice.** Match the injection method to the application's reload contract before writing YAML. Use env vars only for non-sensitive startup settings, full volume mounts for reloadable files, and `subPath` only when preserving sibling files matters more than live refresh.
- **Lesson advice.** Prefer read-only Secret volume mounts over environment variables when an application can read credential files. Environment variables are often captured by crash dumps, startup diagnostics, and `kubectl exec <POD_NAME> -- env`, while file mounts require an explicit file read and use [`tmpfs`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#secret) on Linux nodes (subject to the Linux swap/`noswap` and Windows local-storage caveats above).
- **Lesson advice.** Use a projected volume when an application expects one configuration directory but your platform separates ConfigMaps, Secrets, and Pod metadata into distinct sources ([Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/)).
- **Lesson advice.** Avoid using `envFrom` indiscriminately in production. Explicit `env[].valueFrom` entries make the Pod spec self-documenting, prevent unexpected name collisions, and avoid exposing unrelated keys.
- **Lesson advice.** Never mount a ConfigMap over an existing container directory without first checking what files the image ships there, because the mount hides the original directory contents ([Configure a Pod to Use a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#populate-a-volume-with-data-stored-in-a-configmap)).
- **Lesson advice.** Never treat Kubernetes Secrets alone as a complete secret-management solution, and never commit plaintext or raw base64 Secret manifests to Git repositories. Combine Secrets with encryption at rest (including rewriting pre-existing Secrets), least-privilege RBAC, audit logging, and—where needed—encrypted GitOps workflows or an external secret store ([Good practices for Kubernetes Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/security/secrets-good-practices/)).

## Decision Framework

**Lesson advice.** Classify every setting along two axes—sensitivity and refresh behavior—before choosing an object and mount pattern:

| Setting Example | Sensitivity | App Reads | Recommended Object | Recommended Injection | Restart Needed on Update |
|---|---|---|---|---|---|
| Log level read at startup | Non-sensitive | Env var | ConfigMap | `configMapKeyRef` or prefixed `envFrom` | Yes |
| Reloadable application YAML | Non-sensitive | File | ConfigMap | Full volume mount (with `items` if curated) | Only if app does not reload |
| One replacement NGINX file | Non-sensitive | Exact file path | ConfigMap | `subPath` mount | Yes |
| TLS certificate and key | Sensitive | Files | Secret (`kubernetes.io/tls`) | Read-only Secret volume (`defaultMode`) | Only if proxy does not reload |
| Database password | Sensitive | File preferred | Secret (`Opaque`) | Read-only Secret volume (`defaultMode`) | Depends on app credential reload |
| Private registry credential | Sensitive | Kubelet image pull | Secret (`kubernetes.io/dockerconfigjson`) | `imagePullSecrets` | Applied on next image pull |

**Lesson advice.** During credential rotation, keep old and new credentials overlapping in the upstream system (when supported) until every consumer has reloaded or restarted and verified the new credential, then retire the old one.

**Pause and predict:** A Deployment uses a mutable ConfigMap through `envFrom`. You patch the ConfigMap and then scale the Deployment from three replicas to five. Which Pods see the old value and which Pods see the new value?

<details>
<summary>Check your prediction</summary>

The three existing Pods keep the environment copied at process startup, while the two newly created Pods start with the patched value. That mixed state across replicas is a key reason production teams prefer versioned immutable ConfigMaps and controlled rollouts.

</details>

## Did You Know?

- [**Secrets are base64-encoded by default, not encrypted.** Encryption at rest requires the same compatible `EncryptionConfiguration` on every API server with an encrypting provider first, `identity` (or prior decrypting providers) kept after it as a read fallback until pre-existing Secrets are rewritten and verified, and then removing `identity`.](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/encrypt-data/)
- **[`ConfigMap`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#configmap) and [`Secret`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#secret) volumes are always mounted read-only**, and on Linux nodes [Secret volumes use `tmpfs`](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#secret) (though Linux swap without kernel `noswap` support can page them out, and Windows nodes write Secret volume files to local disk).
- [**Setting `immutable: true` locks `data`, `binaryData`, and the `immutable` flag, while object metadata (labels and annotations) can still be modified.**](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/config-map-v1/#ConfigMap)
- [**In Kubernetes {{exam-version cka}}, projected volumes support six source types**: `configMap`, `secret`, `downwardAPI`, `serviceAccountToken`, `clusterTrustBundle`, and `podCertificate`.](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/)

## Common Mistakes

| Mistake | Why It Breaks | How to Fix It |
|---|---|---|
| Using `--from-file` when each line should become an env var | The whole file becomes one key, so `envFrom` injects a single variable named after the file | Use `--from-env-file` so each `KEY=VAL` line becomes its own key |
| Writing plain text under Secret `data` | Characters outside standard base64 (like `-`) fail API validation; valid-base64 text decodes to unexpected bytes | Use `stringData` for hand-written YAML or `kubectl create secret generic` |
| Encoding Secrets with plain `echo` | The trailing newline (`\n`) becomes part of the credential and breaks auth | Use `printf '%s' 'VALUE' \| base64`, `echo -n`, `stringData`, or `kubectl create secret generic` |
| Expecting env vars to update after patching a ConfigMap or Secret | Environment variables are fixed when the container process starts | Recreate the Pod or roll the Deployment; or switch to a full volume mount with app reload |
| Using `subPath` for files that must auto-update | `subPath` mounts never receive ConfigMap, Secret, or projected volume updates | Mount a full volume directory or recreate Pods during rotation |
| Checking Secret permissions with `ls -l` | On a full volume mount, visible files are symlinks into `..data/`, so `ls -l` shows `lrwxrwxrwx` | Use `ls -lL` to inspect the underlying target file mode |
| Mounting a ConfigMap over a populated image directory | The volume hides files shipped in the image at that path | Mount into a dedicated directory, or use `subPath` if replacing one file |
| Granting broad `list` or `watch` RBAC on Secrets | Both verbs return full Secret payloads for every Secret in scope | Limit `get`/`list`/`watch` and Pod-creation permissions per namespace |

## Misconception Checks

Test four common configuration pitfalls before starting the lab.

**Card A: "Patching a ConfigMap used through `envFrom` updates the environment of running Pods."**

<details>
<summary>Check your prediction</summary>

**False.** Environment variables are copied into the container process at startup and never change while the process runs ([ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)). Trigger a Deployment rollout (syntax: `kubectl --context <CONTEXT> rollout restart deployment/<NAME> -n <NAMESPACE>`) or switch to a new versioned ConfigMap name so replacement Pods start with the updated values.

</details>

**Card B: "A Secret's base64 `data` field means it is encrypted at rest—or enabling an `EncryptionConfiguration` alone immediately encrypts existing Secrets."**

<details>
<summary>Check your prediction</summary>

**False.** Base64 is encoding, not encryption ([Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/)). To encrypt existing Secrets in etcd, configure the same compatible `EncryptionConfiguration` on **every** `kube-apiserver` with an encrypting provider (such as `kms` v2 or `secretbox`) first and `identity` after it as a read fallback for existing plaintext records, rewrite all existing Secrets (syntax: `kubectl --context <CONTEXT> get secrets --all-namespaces -o json | kubectl --context <CONTEXT> replace -f -`, which rewrites every Secret cluster-wide on `<CONTEXT>`), verify the stored records in etcd, and then remove `identity` ([Encrypting Confidential Data at Rest](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/encrypt-data/#ensure-all-secrets-are-encrypted)).

</details>

**Card C: "A `subPath` mount automatically updates its file when the ConfigMap is patched."**

<details>
<summary>Check your prediction</summary>

**False.** A `subPath` mount binds a single entry directly without kubelet's atomic `..data` symlink refresh, so it stays stale until the Pod is recreated ([ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)). Use a full volume mount if automatic file updates are required, or recreate the Pod after updates.

</details>

**Card D: "`envFrom` and a full ConfigMap volume mount update a running application the same way."**

<details>
<summary>Check your prediction</summary>

**False.** `envFrom` values never change inside a running process. A full volume mount eventually updates files via kubelet's `..data` symlink swap (atomic per file open), but the application process must still reread or reload the files to observe the new contents ([ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)).

</details>

## Quiz

### Question 1

Your team previewed a ConfigMap manifest from `settings.env` (ten `KEY=value` lines) with `kubectl create configmap web-settings --from-file=/path/to/SETTINGS.ENV --dry-run=client -o yaml` and applied that manifest to the cluster. A Pod references `web-settings` with `envFrom.configMapRef.name`, but the application reports that `LOG_LEVEL` and `CACHE_TTL_SECONDS` are unset. What happened, and how do you fix it?

<details>
<summary>Show Answer</summary>

`--from-file` stored the entire file under one key named `SETTINGS.ENV` instead of splitting lines into separate keys ([kubectl create configmap](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_configmap/)). In Kubernetes {{exam-version cka}}, `envFrom` imports every key in `data`, so the container received one environment variable literally named after the file while `LOG_LEVEL` and `CACHE_TTL_SECONDS` were never created ([kubelet_pods.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L819-L826)). Regenerate the manifest with `--from-env-file=/path/to/SETTINGS.ENV --dry-run=client -o yaml`, apply it to the target namespace, and recreate the Pod so its process starts with the new environment variables.

</details>

### Question 2

A Pod mounts a ConfigMap at `/etc/app`, and the ConfigMap contains keys `application.yaml` and `routes.yaml`. A teammate configures the application to read `/application.yaml`, expecting keys to appear at the filesystem root, and the app fails with "file not found" at `/application.yaml`. How do you explain the path mapping and verify the real files?

<details>
<summary>Show Answer</summary>

For a full ConfigMap volume mount, each key becomes a filename under `mountPath` ([ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#using-configmaps-as-files-from-a-pod)). Here, the files are `/etc/app/application.yaml` and `/etc/app/routes.yaml`—not `/application.yaml`. Verify the mounted files with `kubectl exec <POD_NAME> -n <NAMESPACE> -- ls -la /etc/app` and `kubectl exec <POD_NAME> -n <NAMESPACE> -- cat /etc/app/application.yaml`, then point the application at `/etc/app/application.yaml` (or adjust `mountPath` and `items.path` to match the path the application expects).

</details>

### Question 3

An NGINX Pod uses `subPath` to mount one ConfigMap key onto `/etc/nginx/conf.d/default.conf`. You patch the ConfigMap to add an `/api` location, but traffic still follows the old rules several minutes later. What two separate reasons prevent the change from taking effect?

<details>
<summary>Show Answer</summary>

First, `subPath` mounts never receive automatic ConfigMap updates, so `/etc/nginx/conf.d/default.conf` stays stale on disk ([ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)). Second, even with a full volume mount where kubelet updates the file on disk, NGINX keeps its previous configuration in memory until it is reloaded or restarted. Recreate the Pod (or roll its Deployment) to pick up the new configuration.

</details>

### Question 4

A developer writes a Secret manifest containing `data.password: example-db-password`. Why does `kubectl apply` reject it with an illegal base64 error, and how should the manifest be fixed?

<details>
<summary>Show Answer</summary>

Values under Secret `data` must be valid standard base64 (RFC 4648 Section 4) ([Secret API v1](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/secret-v1/#Secret)). Hyphens (`-`) are not in the standard base64 alphabet, so the API server rejects the write. Move the plain-text value to `stringData.password: example-db-password`, or encode it with `printf '%s' 'example-db-password' | base64` and place the encoded output under `data.password`.

</details>

### Question 5

A security audit reports that database credentials appear in `kubectl exec <POD_NAME> -n <NAMESPACE> -- env`. The application supports reading credentials from files. What manifest change reduces accidental environment exposure, and which hardening settings should accompany it?

<details>
<summary>Show Answer</summary>

Replace the Secret environment variables with a Secret volume mount so the application reads credential files (such as `/etc/db-creds/username` and `/etc/db-creds/password`) from a read-only mounted volume (backed by `tmpfs` on Linux nodes without unguarded swap; Windows nodes write Secret volume files to local storage) ([Secrets volume](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#secret), [Windows Node Security](https://v1-37.docs.kubernetes.io/docs/concepts/security/windows-security/#protection-for-secret-data-on-nodes)). Set `readOnly: true` on the `volumeMount` and a restrictive `defaultMode` (such as `0400`, or `0440` with an `fsGroup` for a non-root user) on the Secret volume. Pair this with least-privilege RBAC and encryption at rest in etcd ([Good practices for Kubernetes Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/security/secrets-good-practices/)).

</details>

### Question 6

Your team sets `immutable: true` on `app-config`. During an incident, a teammate runs (syntax) `kubectl --context <CONTEXT> patch configmap app-config -n <NAMESPACE> --type merge -p '{"data":{"LOG_LEVEL":"debug"}}'` and Kubernetes rejects the patch. Can any field on `app-config` still be modified, and how should you roll out the `LOG_LEVEL` change?

<details>
<summary>Show Answer</summary>

On an immutable ConfigMap, `data`, `binaryData`, and `immutable` are locked, while object metadata (such as labels and annotations) can still be modified ([ConfigMap API v1](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/config-map-v1/#ConfigMap)). To roll out `LOG_LEVEL=debug`, create a new versioned ConfigMap (such as `app-config-v2`) with the updated data and update the Deployment's Pod template to reference `app-config-v2`, triggering a tracked rolling update.

</details>

### Question 7

A Pod enters `CreateContainerConfigError` after you add a required `secretKeyRef`. The Secret exists and the Pod specifies the right Secret name. What should you check before investigating the container image?

<details>
<summary>Show Answer</summary>

Run `kubectl describe pod <POD_NAME> -n <NAMESPACE>` and read the Events section, which names the missing key or object ([kubelet_pods.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L944)). Compare the exact, case-sensitive key names in `kubectl get secret <SECRET_NAME> -n <NAMESPACE> -o yaml` against `secretKeyRef.key`, and confirm that the Pod and Secret are in the same namespace ([Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/)).

</details>

## Hands-On Exercise

The repository's lab-proof job runs every Bash block below, in page order, on the pinned `kind` node image. Run the exercise in a disposable local `kind` cluster so nothing in your existing cluster or working directory is touched. Work in order and keep the same Bash session open through Cleanup.

### Setup

You need a running Docker daemon on a cgroup v2 host, `kind` v0.33.0, `openssl`, and a `kubectl` client from 1.36 to 1.38. This is the one-minor skew range for the Kubernetes 1.37 node image. Setup checks the client, `kind`, `openssl`, and Docker before creating anything. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

Setup refuses to overwrite an earlier run in the same shell. It creates a private directory under `/tmp` with a random suffix, derives the cluster name from that suffix, and writes the Docker daemon ID to `$CLAB_DIR/docker-id` before creating the cluster. The kubeconfig and kubectl cache stay inside `$CLAB_DIR`, leaving your default kubeconfig untouched.

`clab` sets `KUBERC=off` so personal `kuberc` defaults or aliases never alter lab commands, targets the run's kubeconfig, context, namespace (`config-demo`), and cache, and refuses to run until Setup's final check sets `CLAB_READY=true` (separate from `CLAB_CREATED=true`, which Cleanup uses to remove a cluster). `clab_must_fail` succeeds only when `clab` exits non-zero and its output contains the expected error text. After creating `config-demo`, Setup waits until the `default` ServiceAccount exists so Pod creation never races controller initialization.

```bash
clab() {
  : "${CLAB_READY:?run the Setup block and confirm it succeeded first}"
  KUBERC=off command kubectl --kubeconfig "${CLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "${CLAB_DIR:?run the Setup block first}/cache" --request-timeout=30s \
    --context "kind-${CLAB_CLUSTER:?run the Setup block first}" --namespace config-demo "$@"
}
clab_must_fail() {  # usage: clab_must_fail '<text the error must contain>' <clab arguments...>
  local out
  if out=$(clab "${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
if [[ -n ${CLAB_CREATED:-} || -n ${CLAB_READY:-} || -n ${CLAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${CLAB_CLUSTER:-unknown}'; run Cleanup first." >&2
  false
elif ! clab_client=$(KUBERC=off command kubectl version --client) ||
     ! [[ $clab_client =~ ^Client\ Version:\ v1\.(36|37|38)\.[0-9]+ ]]; then
  echo 'Install a kubectl client from 1.36 to 1.38 before running Setup.' >&2
  false
elif ! command -v kind >/dev/null; then
  echo 'Install kind v0.33.0 before running Setup.' >&2
  false
elif ! command -v openssl >/dev/null; then
  echo 'Install openssl before running Setup.' >&2
  false
elif ! clab_cgroup=$(docker info --format '{{.CgroupVersion}}') || [[ $clab_cgroup != 2 ]]; then
  echo 'Start Docker on a cgroup v2 host before running Setup.' >&2
  false
elif ! CLAB_DOCKER_ID=$(docker info --format '{{.ID}}') || [[ -z $CLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; Cleanup needs it to identify this daemon.' >&2
  false
else
  : "${CLAB_DOCKER_ID:?run Setup first}" && CLAB_DIR=$(mktemp -d /tmp/cka-cfglab.XXXXXXXX) && printf '%s\n' "$CLAB_DOCKER_ID" > "$CLAB_DIR/docker-id" &&
    CLAB_CLUSTER=$(printf 'cka-cfglab-%s' "${CLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf 'CLAB_DIR=%s\nCLAB_CLUSTER=%s\n' "$CLAB_DIR" "$CLAB_CLUSTER" &&
    if clab_create_output=$(KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "${CLAB_CLUSTER:?run Setup first}" --kubeconfig "${CLAB_DIR:?run Setup first}/kubeconfig" --wait 180s --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 2>&1); then
      printf '%s\n' "$clab_create_output"
      CLAB_CREATED=true
      CLAB_NGINX=nginx:1.30.8@sha256:755983e0e0e568e4c86297cc91485d7a6f9fb73e42d8a19cdba3eac9e8b8cfc9
      CLAB_BUSYBOX=busybox:1.38.0@sha256:850f8d5ddea5167d5818f023fbbf809d9dcffc9d3c844e597e26b27b401ab7d5
      KUBERC=off command kubectl --kubeconfig "${CLAB_DIR:?run Setup first}/kubeconfig" --cache-dir "${CLAB_DIR:?run Setup first}/cache" --request-timeout=30s --context "kind-${CLAB_CLUSTER:?run Setup first}" create namespace config-demo &&
        KUBERC=off command kubectl --kubeconfig "${CLAB_DIR:?run Setup first}/kubeconfig" --cache-dir "${CLAB_DIR:?run Setup first}/cache" --request-timeout=30s --context "kind-${CLAB_CLUSTER:?run Setup first}" --namespace config-demo wait --for=create serviceaccount/default --timeout=60s &&
        KUBERC=off command kubectl --kubeconfig "${CLAB_DIR:?run Setup first}/kubeconfig" --cache-dir "${CLAB_DIR:?run Setup first}/cache" --request-timeout=30s --context "kind-${CLAB_CLUSTER:?run Setup first}" version &&
        CLAB_READY=true
    else
      printf '%s\n' "$clab_create_output" >&2
      if [[ $clab_create_output == *'node(s) already exist for a cluster with the name'* ]]; then
        echo 'A cluster with this name already existed. Leaving it alone.' >&2
        rm -f -- "${CLAB_DIR:?run Setup first}/docker-id" && rmdir -- "${CLAB_DIR:?run Setup first}" &&
          unset CLAB_DIR CLAB_CLUSTER CLAB_DOCKER_ID ||
          { printf '%s\n' "${CLAB_DOCKER_ID:?run Setup first}" > "${CLAB_DIR:?run Setup first}/docker-id"; false; }
      elif ! clab_daemon=$(docker info --format '{{.ID}}') || [[ $clab_daemon != "$CLAB_DOCKER_ID" ]] ||
           ! clab_clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
        echo "Cannot confirm the cluster list on the Setup daemon. Kept $CLAB_DIR." >&2
      elif grep -qx -- "$CLAB_CLUSTER" <<<"$clab_clusters"; then
        CLAB_CREATED=true
        echo 'The failed create left a cluster. Run Cleanup.' >&2
      else
        rm -rf -- "${CLAB_DIR:?run Setup first}/cache" &&
          rm -f -- "${CLAB_DIR:?run Setup first}/kubeconfig" "${CLAB_DIR:?run Setup first}/kubeconfig.lock" "${CLAB_DIR:?run Setup first}/docker-id" &&
          rmdir -- "${CLAB_DIR:?run Setup first}" && unset CLAB_DIR CLAB_CLUSTER CLAB_DOCKER_ID ||
          { printf '%s\n' "${CLAB_DOCKER_ID:?run Setup first}" > "${CLAB_DIR:?run Setup first}/docker-id"; false; }
      fi
      false
    fi
fi
```

Continue when Setup prints `namespace/config-demo created`, `serviceaccount/default condition met`, and `Server Version: v1.37.0`. If Setup fails:

- If a prerequisite check (`kubectl`, `kind`, `openssl`, Docker, or already-active session) fails, Setup creates nothing; fix the reported tool or run Cleanup for an active session, then run Setup again.
- A name clash leaves the existing cluster alone and clears the run variables so you can run Setup again.
- If `kind create cluster` fails without leaving a cluster, Setup clears `$CLAB_DIR` and its variables so you can run Setup again.
- If Setup could not confirm the cluster list, keep `$CLAB_DIR` and follow the recovery steps in Cleanup once the Setup daemon is reachable, then run Setup again.
- If `kind` left a cluster or namespace creation / version inspection failed, `CLAB_READY` stays unset so tasks refuse to run; run Cleanup before retrying Setup.
- If Setup's own removal of an empty run directory fails (`rmdir` prints an error), Setup restores `$CLAB_DIR/docker-id` and keeps `CLAB_DIR`, `CLAB_CLUSTER`, and `CLAB_DOCKER_ID` set. Move out whatever the error names, finish directory removal with `[[ ${CLAB_DIR:-} =~ ^/tmp/cka-cfglab\.[[:alnum:]]{8}$ && ! -L $CLAB_DIR ]] && kept_id=$(<"${CLAB_DIR:?run Setup first}/docker-id") && [[ -n $kept_id ]] && { rm -f -- "${CLAB_DIR:?run Setup first}/kubeconfig" "${CLAB_DIR:?run Setup first}/kubeconfig.lock" "${CLAB_DIR:?run Setup first}/docker-id" && rmdir -- "${CLAB_DIR:?run Setup first}" && unset CLAB_DIR CLAB_CLUSTER CLAB_DOCKER_ID || { printf '%s\n' "${kept_id:?missing daemon id}" > "${CLAB_DIR:?run Setup first}/docker-id"; false; }; }`, and run Setup again.

### How to work each task

Each task states a goal. Try solving it with `clab` before opening the hint or reference commands, then run the **Check** block. Every check fails when the cluster state does not match the goal.

### Task 1: Create ConfigMaps from literals, a file, an env file, and a directory

**Goal:** Inside `config-demo`, create four ConfigMaps:

1. `app-settings` from literals: `LOG_LEVEL=info`, `CACHE_TTL_SECONDS=300`, `FEATURE_CHECKOUT_V2=true`.
2. `nginx-config` from a file at `$CLAB_DIR/nginx.conf` under key `nginx.conf` serving `KubeDojo config demo\n` on `/` and `OK\n` on `/health` over port 80.
3. `app-env-config` using `--from-env-file` from `$CLAB_DIR/app.env` containing `LOG_LEVEL=debug`, `CACHE_TTL_SECONDS=120`, and `FEATURE_CHECKOUT_V2=false` (plus a `#` comment line to confirm comments are ignored).
4. `app-dir-config` using `--from-file="$CLAB_DIR/import-dir/"` where `import-dir` holds `app.yaml`, `routes.yaml`, and a regular dotfile `.env-hint` (`DOTFILE_INCLUDED=yes`), confirming regular dotfiles are packaged into the ConfigMap.

<details>
<summary>Hint</summary>

Use `clab create configmap` with `--from-literal`, `--from-file=nginx.conf=...`, `--from-env-file=...`, and `--from-file="${CLAB_DIR:?run the Setup block first}/import-dir/"`. Keep all temporary files inside `$CLAB_DIR` so your current working directory stays clean.

</details>

<details>
<summary>Reference commands</summary>

```bash
clab create configmap app-settings \
    --from-literal=LOG_LEVEL=info \
    --from-literal=CACHE_TTL_SECONDS=300 \
    --from-literal=FEATURE_CHECKOUT_V2=true &&
  cat > "${CLAB_DIR:?run Setup first}/nginx.conf" <<'EOF' &&
server {
  listen 80;

  location / {
    return 200 'KubeDojo config demo\n';
    add_header Content-Type text/plain;
  }

  location /health {
    return 200 'OK\n';
    add_header Content-Type text/plain;
  }
}
EOF
  clab create configmap nginx-config --from-file=nginx.conf="${CLAB_DIR:?run Setup first}/nginx.conf" &&
  cat > "${CLAB_DIR:?run Setup first}/app.env" <<'EOF' &&
# Comment lines are ignored by --from-env-file
LOG_LEVEL=debug
CACHE_TTL_SECONDS=120
FEATURE_CHECKOUT_V2=false
EOF
  clab create configmap app-env-config --from-env-file="${CLAB_DIR:?run Setup first}/app.env" &&
  mkdir -p "${CLAB_DIR:?run Setup first}/import-dir" &&
  printf 'server:\n  port: 8080\n' > "${CLAB_DIR:?run Setup first}/import-dir/app.yaml" &&
  printf 'routes:\n  - path: /health\n' > "${CLAB_DIR:?run Setup first}/import-dir/routes.yaml" &&
  printf 'DOTFILE_INCLUDED=yes\n' > "${CLAB_DIR:?run Setup first}/import-dir/.env-hint" &&
  clab create configmap app-dir-config --from-file="${CLAB_DIR:?run Setup first}/import-dir/"
```

</details>

**Check:**

```bash
lit_keys=$(clab get configmap app-settings -o 'go-template={{range $k, $_ := .data}}{{$k}}{{"\n"}}{{end}}' | LC_ALL=C sort) &&
  literals=$(clab get configmap app-settings -o 'jsonpath={.data.LOG_LEVEL}{"|"}{.data.CACHE_TTL_SECONDS}{"|"}{.data.FEATURE_CHECKOUT_V2}') &&
  [[ $lit_keys == $'CACHE_TTL_SECONDS\nFEATURE_CHECKOUT_V2\nLOG_LEVEL' && $literals == 'info|300|true' ]] &&
  nginx_keys=$(clab get configmap nginx-config -o 'go-template={{range $k, $_ := .data}}{{$k}}{{"\n"}}{{end}}' | LC_ALL=C sort) &&
  nginx_val=$(clab get configmap nginx-config -o 'go-template={{index .data "nginx.conf"}}' && printf x) &&
  nginx_file=$(cat -- "${CLAB_DIR:?run Setup first}/nginx.conf" && printf x) &&
  nginx_active=$(printf '%s' "${nginx_val%x}" | sed 's/#.*//') &&
  [[ $nginx_keys == 'nginx.conf' && $nginx_val == "$nginx_file" ]] &&
  grep -Eq 'listen[[:space:]]+80;' <<<"$nginx_active" &&
  grep -Eq 'location[[:space:]]+/[[:space:]]*\{' <<<"$nginx_active" &&
  grep -Eq "return[[:space:]]+200[[:space:]]+['\"]KubeDojo config demo\\\\n['\"];" <<<"$nginx_active" &&
  grep -Eq 'location[[:space:]]+/health[[:space:]]*\{' <<<"$nginx_active" &&
  grep -Eq "return[[:space:]]+200[[:space:]]+['\"]OK\\\\n['\"];" <<<"$nginx_active" &&
  env_keys=$(clab get configmap app-env-config -o 'go-template={{range $k, $_ := .data}}{{$k}}{{"\n"}}{{end}}' | LC_ALL=C sort) &&
  env_vals=$(clab get configmap app-env-config -o 'jsonpath={.data.LOG_LEVEL}{"|"}{.data.CACHE_TTL_SECONDS}{"|"}{.data.FEATURE_CHECKOUT_V2}') &&
  [[ $env_keys == $'CACHE_TTL_SECONDS\nFEATURE_CHECKOUT_V2\nLOG_LEVEL' && $env_vals == 'debug|120|false' ]] &&
  dir_keys=$(clab get configmap app-dir-config -o 'go-template={{range $k, $_ := .data}}{{$k}}{{"\n"}}{{end}}' | LC_ALL=C sort) &&
  [[ $dir_keys == $'.env-hint\napp.yaml\nroutes.yaml' ]] &&
  dot_val=$(clab get configmap app-dir-config -o 'go-template={{index .data ".env-hint"}}' && printf x) &&
  dot_file=$(cat -- "${CLAB_DIR:?run Setup first}/import-dir/.env-hint" && printf x) &&
  app_val=$(clab get configmap app-dir-config -o 'go-template={{index .data "app.yaml"}}' && printf x) &&
  app_file=$(cat -- "${CLAB_DIR:?run Setup first}/import-dir/app.yaml" && printf x) &&
  routes_val=$(clab get configmap app-dir-config -o 'go-template={{index .data "routes.yaml"}}' && printf x) &&
  routes_file=$(cat -- "${CLAB_DIR:?run Setup first}/import-dir/routes.yaml" && printf x) &&
  [[ $dot_val == "$dot_file" && $app_val == "$app_file" && $routes_val == "$routes_file" ]] &&
  [[ ${dot_val%x} == *'DOTFILE_INCLUDED=yes'* && ${app_val%x} == *'port: 8080'* && ${routes_val%x} == *'/health'* ]] &&
  printf 'Task 1 verified: key sets and file contents match (Task 3 verifies live NGINX HTTP responses).\n'
```

Expect `Task 1 verified: key sets and file contents match (Task 3 verifies live NGINX HTTP responses).`

### Task 2: Create a generic Secret and verify base64 validation

**Goal:** Create an `Opaque` Secret named `db-creds` with `username=orders_user` and `password=example-lab-password` (synthetic placeholder credentials only). Inspect its YAML to confirm `data` stores base64 strings. Then confirm that the API server rejects a Secret manifest whose `data.password` contains invalid base64 (`example-db-password`).

<details>
<summary>Hint</summary>

Use `clab create secret generic db-creds --from-literal=...` with single quotes around values. Use `clab_must_fail 'illegal base64 data'` against `clab create -f -` to verify API rejection of hyphens in `data`.

</details>

<details>
<summary>Reference commands</summary>

```bash
clab create secret generic db-creds \
    --from-literal=username=orders_user \
    --from-literal=password='example-lab-password' &&
  clab get secret db-creds -o yaml &&
  clab_must_fail 'illegal base64 data' create -f - <<'EOF'
apiVersion: v1
kind: Secret
metadata:
  name: invalid-b64-secret
type: Opaque
data:
  password: example-db-password
EOF
```

</details>

**Check:**

```bash
secret_type=$(clab get secret db-creds -o jsonpath='{.type}') &&
  [[ $secret_type == Opaque ]] &&
  raw_user=$(clab get secret db-creds -o jsonpath='{.data.username}') &&
  raw_pass=$(clab get secret db-creds -o jsonpath='{.data.password}') &&
  [[ $raw_user == 'b3JkZXJzX3VzZXI=' && $raw_pass == 'ZXhhbXBsZS1sYWItcGFzc3dvcmQ=' ]] &&
  decoded_pass=$(printf '%s' "$raw_pass" | base64 -d && printf x) &&
  [[ $decoded_pass == 'example-lab-passwordx' ]] &&
  clab_must_fail 'illegal base64 data' create -f - <<'EOF' &&
apiVersion: v1
kind: Secret
metadata:
  name: invalid-b64-secret
type: Opaque
data:
  password: example-db-password
EOF
  clab_must_fail 'NotFound' get secret invalid-b64-secret &&
  printf 'Task 2 verified: db-creds stored exact base64 bytes and invalid-b64-secret was rejected.\n'
```

Expect `Failed as expected: Error from server (BadRequest): ... illegal base64 data at input byte 7` during creation and `Task 2 verified: db-creds stored exact base64 bytes and invalid-b64-secret was rejected.` from the check.

### Task 3: Deploy `webapp` with `envFrom`, `subPath`, a `0400` Secret volume, and a readiness probe

**Goal:** Save a Pod manifest to `$CLAB_DIR/webapp.yaml` and create Pod `webapp` running `$CLAB_NGINX` in container `nginx` on port 80 with:

- A `readinessProbe` issuing HTTP GET to `/health` on port 80 so `Ready` confirms NGINX is actually serving the mounted config.
- `envFrom` referencing ConfigMap `app-settings` with `prefix: APP_`.
- `subPath: nginx.conf` mounting ConfigMap `nginx-config` at `/etc/nginx/conf.d/default.conf` (`readOnly: true`).
- Secret `db-creds` mounted at `/etc/db-creds` with `readOnly: true` and `defaultMode: 0400`.

Verify the `APP_*` env vars, fetch `/health` and `/` from a BusyBox client Pod, compare `ls -l` (symlinks) with `ls -lL` (`-r--------`), and verify in `/proc/self/mountinfo` that `/etc/db-creds` is mounted read-only on `tmpfs`.

<details>
<summary>Hint</summary>

Define `items` (`key: nginx.conf`, `path: nginx.conf`) on the `nginx-config` volume and pair `subPath: nginx.conf` with `mountPath: /etc/nginx/conf.d/default.conf`. Add `readinessProbe.httpGet` before calling `clab wait --for=condition=ready`.

</details>

<details>
<summary>Reference commands</summary>

```bash
cat > "${CLAB_DIR:?run Setup first}/webapp.yaml" <<EOF &&
apiVersion: v1
kind: Pod
metadata:
  name: webapp
  labels:
    app: webapp
spec:
  containers:
  - name: nginx
    image: ${CLAB_NGINX:?run the Setup block first}
    ports:
    - containerPort: 80
    readinessProbe:
      httpGet:
        path: /health
        port: 80
      initialDelaySeconds: 1
      periodSeconds: 2
    envFrom:
    - configMapRef:
        name: app-settings
      prefix: APP_
    volumeMounts:
    - name: nginx-config
      mountPath: /etc/nginx/conf.d/default.conf
      subPath: nginx.conf
      readOnly: true
    - name: db-creds
      mountPath: /etc/db-creds
      readOnly: true
  volumes:
  - name: nginx-config
    configMap:
      name: nginx-config
      items:
      - key: nginx.conf
        path: nginx.conf
  - name: db-creds
    secret:
      secretName: db-creds
      defaultMode: 0400
EOF
  clab create -f "${CLAB_DIR:?run Setup first}/webapp.yaml" &&
  clab wait --for=condition=ready pod/webapp --timeout=120s
```

</details>

**Check:**

```bash
envfrom_spec=$(clab get pod webapp -o 'jsonpath={.spec.containers[0].envFrom[0].configMapRef.name}{"|"}{.spec.containers[0].envFrom[0].prefix}') &&
  env_override=$(clab get pod webapp -o 'jsonpath={.spec.containers[0].env[*].name}') &&
  [[ $envfrom_spec == 'app-settings|APP_' && $env_override != *APP_* ]] &&
  env_out=$(clab exec webapp -- env | grep '^APP_' | sort) &&
  printf '%s\n' "$env_out" &&
  [[ $env_out == $'APP_CACHE_TTL_SECONDS=300\nAPP_FEATURE_CHECKOUT_V2=true\nAPP_LOG_LEVEL=info' ]] &&
  probe_spec=$(clab get pod webapp -o 'jsonpath={.spec.containers[0].readinessProbe.httpGet.path}{"|"}{.spec.containers[0].readinessProbe.httpGet.port}') &&
  nginx_mount=$(clab get pod webapp -o 'jsonpath={.spec.containers[0].volumeMounts[?(@.mountPath=="/etc/nginx/conf.d/default.conf")].name}{"|"}{.spec.containers[0].volumeMounts[?(@.mountPath=="/etc/nginx/conf.d/default.conf")].subPath}{"|"}{.spec.containers[0].volumeMounts[?(@.mountPath=="/etc/nginx/conf.d/default.conf")].readOnly}') &&
  nginx_vol=${nginx_mount%%|*} &&
  [[ $probe_spec == '/health|80' && -n $nginx_vol && ${nginx_mount#*|} == 'nginx.conf|true' ]] &&
  nginx_cm=$(clab get pod webapp -o "jsonpath={.spec.volumes[?(@.name==\"$nginx_vol\")].configMap.name}") &&
  [[ $nginx_cm == nginx-config ]] &&
  sec_mount=$(clab get pod webapp -o 'jsonpath={.spec.containers[0].volumeMounts[?(@.mountPath=="/etc/db-creds")].name}{"|"}{.spec.containers[0].volumeMounts[?(@.mountPath=="/etc/db-creds")].readOnly}') &&
  sec_vol=${sec_mount%%|*} &&
  [[ -n $sec_vol && ${sec_mount#*|} == true ]] &&
  sec_spec=$(clab get pod webapp -o "jsonpath={.spec.volumes[?(@.name==\"$sec_vol\")].secret.secretName}{\"|\"}{.spec.volumes[?(@.name==\"$sec_vol\")].secret.defaultMode}") &&
  [[ $sec_spec == 'db-creds|256' ]] &&
  webapp_ip=$(clab get pod webapp -o jsonpath='{.status.podIP}') &&
  [[ -n $webapp_ip ]] &&
  clab delete pod http-check --ignore-not-found --wait=true --timeout=30s &&
  clab run http-check --image="${CLAB_BUSYBOX:?run the Setup block first}" --restart=Never -- \
    sh -c "wget -qO- -T 10 http://$webapp_ip/ && wget -qO- -T 10 http://$webapp_ip/health" &&
  {
    http_phase=''
    for ((i=1; i<=30; i++)); do
      http_phase=$(clab get pod http-check -o jsonpath='{.status.phase}') || { http_phase='Error'; break; }
      [[ $http_phase == Succeeded || $http_phase == Failed ]] && break
      sleep 2 || { http_phase='Interrupted'; break; }
    done
    http_body=$(clab logs http-check 2>&1 || true)
    clab delete pod http-check --ignore-not-found --wait=true --timeout=30s >/dev/null &&
      [[ $http_phase == Succeeded ]] || {
        printf 'http-check ended in phase=%s:\n%s\n' "${http_phase:-unknown}" "$http_body" >&2
        false
      }
  } &&
  printf '%s\n' "$http_body" &&
  [[ $http_body == $'KubeDojo config demo\nOK' ]] &&
  symlink_ls=$(clab exec webapp -- ls -l /etc/db-creds) &&
  deref_ls=$(clab exec webapp -- ls -lL /etc/db-creds) &&
  pass_ls=$(clab exec webapp -- ls -lL /etc/db-creds/password) &&
  user_ls=$(clab exec webapp -- ls -lL /etc/db-creds/username) &&
  printf 'ls -l (symlinks):\n%s\nls -lL (target modes):\n%s\n' "$symlink_ls" "$deref_ls" &&
  [[ $symlink_ls == *'lrwxrwxrwx'*'password -> ..data/password'* ]] &&
  [[ $pass_ls == '-r--------'* && $user_ls == '-r--------'* ]] &&
  mount_line=$(clab exec webapp -- awk '$5 == "/etc/db-creds" { print $0 }' /proc/self/mountinfo) &&
  printf 'mountinfo: %s\n' "$mount_line" &&
  [[ $mount_line == *' ro,'* && $mount_line == *' - tmpfs '* ]] &&
  printf 'Task 3 verified: envFrom, NGINX subPath HTTP response, Secret defaultMode 0400, and ro tmpfs mount confirmed.\n'
```

Expect `APP_LOG_LEVEL=info`, HTTP responses `KubeDojo config demo` and `OK`, `lrwxrwxrwx` in `ls -l` versus `-r--------` in `ls -lL`, and `ro,` + `tmpfs` in `/proc/self/mountinfo`.

### Task 4: Prove update behavior across env vars, full volume mounts, and `subPath`

**Goal:** Prove all three update behaviors live:

1. Save `webapp`'s starting Pod UID in `WEBAPP_UID_BEFORE`, patch `app-settings` to `LOG_LEVEL=debug`, and save `webapp`'s still-stale `APP_LOG_LEVEL` (`info`) in `WEBAPP_STALE_ENV`.
2. Create a BusyBox Pod named `vol-watcher` that mounts `app-settings` twice: as a full volume at `/etc/app-full` and via `subPath: LOG_LEVEL` at `/etc/app-subpath/LOG_LEVEL`. Save its Pod UID in `WATCHER_UID` and its initial `/etc/app-full/LOG_LEVEL` (`debug`) in `WATCHER_FULL_BEFORE`.
3. Patch `app-settings` to `LOG_LEVEL=trace`. Poll until `/etc/app-full/LOG_LEVEL` updates to `trace` inside the same Pod (same `WATCHER_UID`), and verify `/etc/app-subpath/LOG_LEVEL` stayed stale at `debug`.
4. Recreate `webapp` from `$CLAB_DIR/webapp.yaml`, wait until `Ready`, and verify `webapp` received a new Pod UID and `APP_LOG_LEVEL=trace`.

<details>
<summary>Hint</summary>

Use `clab patch configmap app-settings --type merge -p '{"data":{"LOG_LEVEL":"..."}}'`. Because kubelet syncs full volume updates periodically, use a bounded loop that checks `/etc/app-full/LOG_LEVEL` and Pod UID rather than a fixed `sleep`. Use `clab replace --force -f "${CLAB_DIR:?run Setup first}/webapp.yaml"` to recreate the standalone Pod.

</details>

<details>
<summary>Reference commands</summary>

```bash
WEBAPP_UID_BEFORE=$(clab get pod webapp -o jsonpath='{.metadata.uid}') &&
  before_env=$(clab exec webapp -- printenv APP_LOG_LEVEL) &&
  [[ -n $WEBAPP_UID_BEFORE && $before_env == info ]] &&
  clab patch configmap app-settings --type merge -p '{"data":{"LOG_LEVEL":"debug"}}' &&
  WEBAPP_STALE_ENV=$(clab exec webapp -- printenv APP_LOG_LEVEL) &&
  printf 'webapp APP_LOG_LEVEL after patch (before restart): %s\n' "$WEBAPP_STALE_ENV" &&
  [[ $WEBAPP_STALE_ENV == info ]] &&
  clab create -f - <<EOF &&
apiVersion: v1
kind: Pod
metadata:
  name: vol-watcher
spec:
  terminationGracePeriodSeconds: 1
  containers:
  - name: watcher
    image: ${CLAB_BUSYBOX:?run the Setup block first}
    command: ['sleep', '3600']
    volumeMounts:
    - name: full-cfg
      mountPath: /etc/app-full
      readOnly: true
    - name: subpath-cfg
      mountPath: /etc/app-subpath/LOG_LEVEL
      subPath: LOG_LEVEL
      readOnly: true
  volumes:
  - name: full-cfg
    configMap:
      name: app-settings
  - name: subpath-cfg
    configMap:
      name: app-settings
EOF
  clab wait --for=condition=ready pod/vol-watcher --timeout=90s &&
  WATCHER_UID=$(clab get pod vol-watcher -o jsonpath='{.metadata.uid}') &&
  WATCHER_FULL_BEFORE=$(clab exec vol-watcher -- cat /etc/app-full/LOG_LEVEL) &&
  [[ -n $WATCHER_UID && $WATCHER_FULL_BEFORE == debug ]] &&
  clab patch configmap app-settings --type merge -p '{"data":{"LOG_LEVEL":"trace"}}' &&
  clab replace --force -f "${CLAB_DIR:?run Setup first}/webapp.yaml" &&
  clab wait --for=condition=ready pod/webapp --timeout=120s
```

</details>

**Check:**

```bash
clab_wait_vol_update() {
  local attempt value uid
  for ((attempt=1; attempt<=40; attempt++)); do
    value=$(clab exec vol-watcher -- cat /etc/app-full/LOG_LEVEL) || return 1
    uid=$(clab get pod vol-watcher -o jsonpath='{.metadata.uid}') || return 1
    [[ $uid == "${WATCHER_UID:?save vol-watcher Pod UID in WATCHER_UID first}" ]] || { echo 'vol-watcher UID changed.' >&2; return 1; }
    printf 'Poll %s: /etc/app-full/LOG_LEVEL=%s\n' "$attempt" "$value"
    [[ $value == trace ]] && return 0
    sleep 5 || return 1
  done
  echo 'Timed out waiting for full volume mount update.' >&2
  return 1
}
[[ -n ${WEBAPP_UID_BEFORE:?save starting webapp UID in WEBAPP_UID_BEFORE first} && ${WEBAPP_STALE_ENV:-} == info ]] &&
  [[ ${WATCHER_FULL_BEFORE:-} == debug ]] &&
  webapp_uid_after=$(clab get pod webapp -o jsonpath='{.metadata.uid}') &&
  [[ -n $webapp_uid_after && $webapp_uid_after != "$WEBAPP_UID_BEFORE" ]] &&
  full_vol=$(clab get pod vol-watcher -o 'jsonpath={.spec.containers[0].volumeMounts[?(@.mountPath=="/etc/app-full")].name}') &&
  sub_vol=$(clab get pod vol-watcher -o 'jsonpath={.spec.containers[0].volumeMounts[?(@.mountPath=="/etc/app-subpath/LOG_LEVEL")].name}{"|"}{.spec.containers[0].volumeMounts[?(@.mountPath=="/etc/app-subpath/LOG_LEVEL")].subPath}') &&
  [[ -n $full_vol && ${sub_vol#*|} == LOG_LEVEL ]] &&
  full_cm=$(clab get pod vol-watcher -o "jsonpath={.spec.volumes[?(@.name==\"$full_vol\")].configMap.name}") &&
  sub_cm=$(clab get pod vol-watcher -o "jsonpath={.spec.volumes[?(@.name==\"${sub_vol%%|*}\")].configMap.name}") &&
  [[ $full_cm == app-settings && $sub_cm == app-settings ]] &&
  clab_wait_vol_update &&
  link_target=$(clab exec vol-watcher -- readlink /etc/app-full/LOG_LEVEL) &&
  subpath_val=$(clab exec vol-watcher -- cat /etc/app-subpath/LOG_LEVEL) &&
  restarted_env=$(clab exec webapp -- printenv APP_LOG_LEVEL) &&
  printf 'full link=%s | subPath=%s | restarted webapp env=%s\n' "$link_target" "$subpath_val" "$restarted_env" &&
  [[ $link_target == '..data/LOG_LEVEL' && $subpath_val == debug && $restarted_env == trace ]] &&
  printf 'Task 4 verified: full volume updated from debug to trace on same UID, subPath stayed debug, recreated webapp env updated to trace.\n'
```

Expect `/etc/app-full/LOG_LEVEL` to update to `trace` via `..data/LOG_LEVEL` while `vol-watcher` keeps its UID, `/etc/app-subpath/LOG_LEVEL` to remain `debug`, and the recreated `webapp` to report `APP_LOG_LEVEL=trace`.

### Task 5: Combine ConfigMap, Secret, and Downward API in a projected volume

**Goal:** Create a BusyBox Pod named `projected-demo` that mounts one `projected` volume at `/etc/runtime` (`readOnly: true`) merging three sources:

- ConfigMap `app-settings` key `LOG_LEVEL` at `config/log-level`
- Secret `db-creds` key `username` at `secrets/db-username` with per-item `mode: 0400`
- Downward API `metadata.name` at `pod/name`

<details>
<summary>Hint</summary>

Inside `projected.sources[]`, the Secret source uses `name: db-creds` (not `secretName`). Set `mode: 0400` on the Secret item entry.

</details>

<details>
<summary>Reference commands</summary>

```bash
clab create -f - <<EOF &&
apiVersion: v1
kind: Pod
metadata:
  name: projected-demo
spec:
  terminationGracePeriodSeconds: 1
  containers:
  - name: app
    image: ${CLAB_BUSYBOX:?run the Setup block first}
    command: ['sleep', '3600']
    volumeMounts:
    - name: combined-config
      mountPath: /etc/runtime
      readOnly: true
  volumes:
  - name: combined-config
    projected:
      sources:
      - configMap:
          name: app-settings
          items:
          - key: LOG_LEVEL
            path: config/log-level
      - secret:
          name: db-creds
          items:
          - key: username
            path: secrets/db-username
            mode: 0400
      - downwardAPI:
          items:
          - path: pod/name
            fieldRef:
              fieldPath: metadata.name
EOF
  clab wait --for=condition=ready pod/projected-demo --timeout=90s
```

</details>

**Check:**

```bash
mount_ro=$(clab get pod projected-demo -o 'jsonpath={.spec.containers[0].volumeMounts[?(@.mountPath=="/etc/runtime")].readOnly}') &&
  vol_name=$(clab get pod projected-demo -o 'jsonpath={.spec.containers[0].volumeMounts[?(@.mountPath=="/etc/runtime")].name}') &&
  [[ $mount_ro == true && -n $vol_name ]] &&
  proj_cm=$(clab get pod projected-demo -o "jsonpath={.spec.volumes[?(@.name==\"$vol_name\")].projected.sources[*].configMap.name}") &&
  proj_sec=$(clab get pod projected-demo -o "jsonpath={.spec.volumes[?(@.name==\"$vol_name\")].projected.sources[*].secret.name}") &&
  proj_dapi=$(clab get pod projected-demo -o "jsonpath={.spec.volumes[?(@.name==\"$vol_name\")].projected.sources[*].downwardAPI.items[*].fieldRef.fieldPath}") &&
  proj_sec_item=$(clab get pod projected-demo -o "jsonpath={.spec.volumes[?(@.name==\"$vol_name\")].projected.sources[*].secret.items[?(@.path==\"secrets/db-username\")].key}{\"|\"}{.spec.volumes[?(@.name==\"$vol_name\")].projected.sources[*].secret.items[?(@.path==\"secrets/db-username\")].mode}") &&
  proj_def=$(clab get pod projected-demo -o "jsonpath={.spec.volumes[?(@.name==\"$vol_name\")].projected.defaultMode}") &&
  [[ $proj_cm == app-settings && $proj_sec == db-creds && $proj_dapi == metadata.name && $proj_sec_item == 'username|256' && $proj_def != 256 ]] &&
  p_log=$(clab exec projected-demo -- cat /etc/runtime/config/log-level) &&
  p_user=$(clab exec projected-demo -- cat /etc/runtime/secrets/db-username) &&
  p_pod=$(clab exec projected-demo -- cat /etc/runtime/pod/name) &&
  p_mode=$(clab exec projected-demo -- ls -lL /etc/runtime/secrets/db-username) &&
  p_log_mode=$(clab exec projected-demo -- ls -lL /etc/runtime/config/log-level) &&
  printf 'log=%s | user=%s | pod=%s\n%s\n' "$p_log" "$p_user" "$p_pod" "$p_mode" &&
  [[ $p_log == trace && $p_user == orders_user && $p_pod == projected-demo && $p_mode == '-r--------'* && $p_log_mode != '-r--------'* ]] &&
  printf 'Task 5 verified: all three projected sources and per-item 0400 secret mode confirmed.\n'
```

Expect `log=trace | user=orders_user | pod=projected-demo` and `-r--------` for `/etc/runtime/secrets/db-username`.

### Task 6: Lock a ConfigMap with `immutable: true` and test data vs metadata patches

**Goal:** Create an immutable ConfigMap named `app-config-v1` (`immutable: true`, `LOG_LEVEL: info`). Prove that patching `.data.LOG_LEVEL` is rejected by the API server, prove that adding label `tier=backend` to `.metadata.labels` still succeeds, and create versioned `app-config-v2` (`immutable: true`, `LOG_LEVEL: debug`).

<details>
<summary>Hint</summary>

Set `immutable: true` at the top level of the ConfigMap manifest alongside `data`. Use `clab_must_fail 'field is immutable'` to test the data patch, then use `clab label configmap app-config-v1 tier=backend` (or a metadata patch) to confirm metadata remains editable.

</details>

<details>
<summary>Reference commands</summary>

```bash
clab create -f - <<'EOF' &&
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-config-v1
immutable: true
data:
  LOG_LEVEL: info
EOF
  clab_must_fail 'field is immutable' patch configmap app-config-v1 \
    --type merge -p '{"data":{"LOG_LEVEL":"debug"}}' &&
  clab label configmap app-config-v1 tier=backend &&
  clab create -f - <<'EOF'
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-config-v2
immutable: true
data:
  LOG_LEVEL: debug
EOF
```

</details>

**Check:**

```bash
clab_must_fail 'field is immutable' patch configmap app-config-v1 \
    --type merge -p '{"data":{"LOG_LEVEL":"debug"}}' &&
  v1=$(clab get configmap app-config-v1 -o 'jsonpath={.immutable}{"|"}{.data.LOG_LEVEL}{"|"}{.metadata.labels.tier}') &&
  v2=$(clab get configmap app-config-v2 -o 'jsonpath={.immutable}{"|"}{.data.LOG_LEVEL}') &&
  [[ $v1 == 'true|info|backend' && $v2 == 'true|debug' ]] &&
  printf 'Task 6 verified: immutable data rejected patch, metadata label succeeded, and app-config-v2 is ready.\n'
```

Expect ``Failed as expected: The ConfigMap "app-config-v1" is invalid: data: Forbidden: field is immutable when `immutable` is set`` on the data patch and `Task 6 verified: immutable data rejected patch, metadata label succeeded, and app-config-v2 is ready.` from the check.

### Task 7: Diagnose and recover `CreateContainerConfigError` from a missing key

**Goal:** Create Pod `broken-webapp` (`$CLAB_BUSYBOX`) referencing nonexistent key `DOES_NOT_EXIST` in `app-settings` as environment variable `APP_REQUIRED_SETTING`. Wait explicitly until the container enters `CreateContainerConfigError`, wait for the missing-key event for that Pod UID, record `BROKEN_UID`, `BROKEN_REASON`, and `BROKEN_EVENT`, then patch `app-settings` to add `DOES_NOT_EXIST=now-present` and confirm the same Pod recovers to `Ready`.

<details>
<summary>Hint</summary>

Wait first for `CreateContainerConfigError` with `clab wait --for=jsonpath='{.status.containerStatuses[0].state.waiting.reason}'=CreateContainerConfigError pod/broken-webapp --timeout=90s`. Because kubelet publishes Events asynchronously from Pod status updates, then poll `clab get events --field-selector "involvedObject.uid=$BROKEN_UID"` until the missing-key warning appears before patching `app-settings`.

</details>

<details>
<summary>Reference commands</summary>

```bash
clab_wait_broken_event() {
  local attempt events
  for ((attempt=1; attempt<=30; attempt++)); do
    events=$(clab get events --field-selector "involvedObject.uid=${BROKEN_UID:?save broken-webapp UID first}" \
      -o 'jsonpath={range .items[*]}{.message}{"\n"}{end}') || return 1
    if [[ $events == *"couldn't find key DOES_NOT_EXIST in ConfigMap config-demo/app-settings"* ]]; then
      printf '%s\n' "$events"
      return 0
    fi
    sleep 2 || return 1
  done
  echo 'Timed out waiting for the missing-key event on broken-webapp.' >&2
  return 1
}
clab create -f - <<EOF &&
apiVersion: v1
kind: Pod
metadata:
  name: broken-webapp
spec:
  terminationGracePeriodSeconds: 1
  containers:
  - name: app
    image: ${CLAB_BUSYBOX:?run the Setup block first}
    command: ['sleep', '3600']
    env:
    - name: APP_REQUIRED_SETTING
      valueFrom:
        configMapKeyRef:
          name: app-settings
          key: DOES_NOT_EXIST
EOF
  clab wait --for=jsonpath='{.status.containerStatuses[0].state.waiting.reason}'=CreateContainerConfigError \
    pod/broken-webapp --timeout=90s &&
  BROKEN_UID=$(clab get pod broken-webapp -o jsonpath='{.metadata.uid}') &&
  BROKEN_REASON=$(clab get pod broken-webapp -o jsonpath='{.status.containerStatuses[0].state.waiting.reason}') &&
  [[ -n $BROKEN_UID && $BROKEN_REASON == CreateContainerConfigError ]] &&
  clab get pod broken-webapp &&
  BROKEN_EVENT=$(clab_wait_broken_event) &&
  printf '%s\n' "$BROKEN_EVENT" &&
  clab patch configmap app-settings --type merge -p '{"data":{"DOES_NOT_EXIST":"now-present"}}' &&
  clab wait --for=condition=ready pod/broken-webapp --timeout=90s
```

</details>

**Check:**

```bash
live_uid=$(clab get pod broken-webapp -o jsonpath='{.metadata.uid}') &&
  [[ -n $live_uid && $live_uid == "${BROKEN_UID:?record broken-webapp UID before patching app-settings}" ]] &&
  [[ ${BROKEN_REASON:-} == CreateContainerConfigError ]] &&
  [[ ${BROKEN_EVENT:-} == *"couldn't find key DOES_NOT_EXIST in ConfigMap config-demo/app-settings"* ]] &&
  live_events=$(clab get events --field-selector "involvedObject.uid=$live_uid" \
    -o 'jsonpath={range .items[*]}{.message}{"\n"}{end}') &&
  [[ $live_events == *"couldn't find key DOES_NOT_EXIST in ConfigMap config-demo/app-settings"* ]] &&
  cm_key=$(clab get configmap app-settings -o jsonpath='{.data.DOES_NOT_EXIST}') &&
  pod_ref=$(clab get pod broken-webapp -o 'jsonpath={.spec.containers[0].env[?(@.name=="APP_REQUIRED_SETTING")].valueFrom.configMapKeyRef.name}{"|"}{.spec.containers[0].env[?(@.name=="APP_REQUIRED_SETTING")].valueFrom.configMapKeyRef.key}') &&
  recovered=$(clab exec broken-webapp -- printenv APP_REQUIRED_SETTING) &&
  printf 'APP_REQUIRED_SETTING=%s\n' "$recovered" &&
  [[ $cm_key == 'now-present' && $pod_ref == 'app-settings|DOES_NOT_EXIST' && $recovered == 'now-present' ]] &&
  printf 'Task 7 verified: observed CreateContainerConfigError and missing-key event on Pod UID, then recovered after adding key.\n'
```

Expect `CreateContainerConfigError` and `couldn't find key DOES_NOT_EXIST in ConfigMap config-demo/app-settings` before the patch, followed by `APP_REQUIRED_SETTING=now-present` once repaired.

### Task 8: Detect an invisible trailing newline in a Secret

**Goal:** Create two Secrets with the synthetic password `bad-password`:

1. `bad-db-creds` using `data.password` populated from plain `echo 'bad-password' | base64` (which embeds a trailing `\n`).
2. `good-db-creds` using `stringData.password: bad-password` (no trailing newline).

Inspect both with `base64 -d | cat -e` and `od -An -tx1` to see the trailing `0a` (`$`) byte in `bad-db-creds` and its absence in `good-db-creds`.

<details>
<summary>Hint</summary>

`echo 'bad-password' | base64` outputs `YmFkLXBhc3N3b3JkCg==` (13 decoded bytes ending in `0x0a`). `stringData.password: bad-password` stores `YmFkLXBhc3N3b3Jk` (12 decoded bytes with no newline).

</details>

<details>
<summary>Reference commands</summary>

```bash
bad_b64=$(echo 'bad-password' | base64) &&
  printf 'echo base64: %s\n' "$bad_b64" &&
  clab create -f - <<EOF &&
apiVersion: v1
kind: Secret
metadata:
  name: bad-db-creds
type: Opaque
data:
  password: $bad_b64
EOF
  clab create -f - <<'EOF'
apiVersion: v1
kind: Secret
metadata:
  name: good-db-creds
type: Opaque
stringData:
  password: bad-password
EOF
```

</details>

**Check:**

```bash
bad_vis=$(clab get secret bad-db-creds -o jsonpath='{.data.password}' | base64 -d | cat -e) &&
  good_vis=$(clab get secret good-db-creds -o jsonpath='{.data.password}' | base64 -d | cat -e) &&
  bad_hex=$(clab get secret bad-db-creds -o jsonpath='{.data.password}' | base64 -d | od -An -tx1 | tr -s ' ' | sed 's/^ //; s/ $//') &&
  good_hex=$(clab get secret good-db-creds -o jsonpath='{.data.password}' | base64 -d | od -An -tx1 | tr -s ' ' | sed 's/^ //; s/ $//') &&
  printf 'bad  cat -e: %s | hex: %s\n' "$bad_vis" "$bad_hex" &&
  printf 'good cat -e: %s | hex: %s\n' "$good_vis" "$good_hex" &&
  [[ $bad_vis == 'bad-password$' && $bad_hex == *' 0a' ]] &&
  [[ $good_vis == 'bad-password' && $good_hex != *' 0a' ]] &&
  printf 'Task 8 verified: trailing newline 0a caught in bad-db-creds and absent in good-db-creds.\n'
```

Expect `bad  cat -e: bad-password$ | hex: 62 61 64 2d 70 61 73 73 77 6f 72 64 0a` and `good cat -e: bad-password | hex: 62 61 64 2d 70 61 73 73 77 6f 72 64`.

### Extra CKA Drill: TLS Secret creation and `basic-auth` API validation

**Goal:** Generate a throwaway self-signed PEM certificate and key inside `$CLAB_DIR` using `openssl`, create a `kubernetes.io/tls` Secret named `web-tls`, and prove that the API server rejects a `kubernetes.io/basic-auth` Secret that omits both `username` and `password`.

<details>
<summary>Hint</summary>

Use `openssl req -x509 -newkey rsa:2048 -nodes -keyout "${CLAB_DIR:?run the Setup block first}/tls.key" -out "${CLAB_DIR:?run the Setup block first}/tls.crt" -days 1 -subj "/CN=demo.local"` and `clab create secret tls web-tls --cert=... --key=...`. Use `clab_must_fail` with `username` or `password` to verify `kubernetes.io/basic-auth` validation.

</details>

<details>
<summary>Reference commands</summary>

```bash
openssl req -x509 -newkey rsa:2048 -nodes -keyout "${CLAB_DIR:?run Setup first}/tls.key" -out "${CLAB_DIR:?run Setup first}/tls.crt" -days 1 -subj "/CN=demo.local" 2>/dev/null &&
  clab create secret tls web-tls --cert="${CLAB_DIR:?run Setup first}/tls.crt" --key="${CLAB_DIR:?run Setup first}/tls.key" &&
  clab_must_fail 'data[username]: Required value' create -f - <<'EOF'
apiVersion: v1
kind: Secret
metadata:
  name: invalid-basic-auth
type: kubernetes.io/basic-auth
stringData:
  other: value
EOF
```

</details>

**Check:**

```bash
tls_type=$(clab get secret web-tls -o jsonpath='{.type}') &&
  tls_crt=$(clab get secret web-tls -o 'jsonpath={.data.tls\.crt}' | base64 -d) &&
  tls_key=$(clab get secret web-tls -o 'jsonpath={.data.tls\.key}' | base64 -d) &&
  [[ $tls_type == 'kubernetes.io/tls' ]] &&
  [[ $tls_crt == *'BEGIN CERTIFICATE'* && ( $tls_key == *'BEGIN PRIVATE KEY'* || $tls_key == *'BEGIN RSA PRIVATE KEY'* || $tls_key == *'BEGIN EC PRIVATE KEY'* ) ]] &&
  crt_pub=$(printf '%s\n' "$tls_crt" | openssl x509 -pubkey -noout) &&
  key_pub=$(printf '%s\n' "$tls_key" | openssl pkey -pubout 2>/dev/null) &&
  [[ -n $crt_pub && $crt_pub == "$key_pub" ]] &&
  clab_must_fail 'data[username]: Required value' create -f - <<'EOF' &&
apiVersion: v1
kind: Secret
metadata:
  name: invalid-basic-auth
type: kubernetes.io/basic-auth
stringData:
  other: value
EOF
  clab_must_fail 'NotFound' get secret invalid-basic-auth &&
  printf 'Extra CKA Drill verified: kubernetes.io/tls key pair matched and invalid basic-auth Secret rejected.\n'
```

Expect `Extra CKA Drill verified: kubernetes.io/tls key pair matched and invalid basic-auth Secret rejected.`

### Cleanup

Remove this run's `kind` cluster and private directory by running the guarded `clab_cleanup` block below. Cleanup verifies the cluster name against the directory suffix and checks `docker info --format '{{.ID}}'` against `$CLAB_DIR/docker-id` before deleting anything. It deletes through `$CLAB_DIR/kubeconfig` and confirms the cluster is absent before removing run files.

```bash
clab_cleanup() {
  local clusters daemon recorded extra expected_cluster
  [[ ${CLAB_CREATED:-} == true && ${CLAB_DIR:-} =~ ^/tmp/cka-cfglab\.[[:alnum:]]{8}$ &&
     -d $CLAB_DIR && ! -L $CLAB_DIR && -n ${CLAB_DOCKER_ID:-} ]] || {
    echo 'This session has no confirmed run cluster. Recover the run before retrying Cleanup.' >&2
    return 1
  }
  expected_cluster=$(printf 'cka-cfglab-%s' "${CLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') || return
  if [[ ${CLAB_CLUSTER:-} != "$expected_cluster" ]]; then
    echo 'The cluster name does not match the run directory. Check both before retrying Cleanup.' >&2
    return 1
  fi
  if ! recorded=$(<"$CLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$CLAB_DOCKER_ID" ]]; then
    echo "The daemon record $CLAB_DIR/docker-id is missing or differs from CLAB_DOCKER_ID." >&2
    return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}') || [[ $daemon != "$recorded" ]]; then
    echo "Switch Docker back to the Setup daemon ($recorded) and run Cleanup again." >&2
    return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "${CLAB_CLUSTER:?run clab_cleanup}" --kubeconfig "${CLAB_DIR:?run clab_cleanup}/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters. Kept $CLAB_DIR until deletion of $CLAB_CLUSTER is confirmed." >&2
    return 1
  fi
  if grep -qx -- "$CLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $CLAB_CLUSTER. Run Cleanup again." >&2
    return 1
  fi
  rm -rf -- "${CLAB_DIR:?run clab_cleanup}/cache" "${CLAB_DIR:?run clab_cleanup}/import-dir" &&
    rm -f -- "${CLAB_DIR:?run clab_cleanup}/kubeconfig" "${CLAB_DIR:?run clab_cleanup}/kubeconfig.lock" "${CLAB_DIR:?run clab_cleanup}/nginx.conf" "${CLAB_DIR:?run clab_cleanup}/app.env" "${CLAB_DIR:?run clab_cleanup}/webapp.yaml" "${CLAB_DIR:?run clab_cleanup}/tls.crt" "${CLAB_DIR:?run clab_cleanup}/tls.key" || return
  if ! extra=$(find "${CLAB_DIR:?run clab_cleanup}" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
    echo "The cluster is gone. Move any unrelated files out of $CLAB_DIR and run Cleanup again." >&2
    return 1
  fi
  rm -f -- "${CLAB_DIR:?run clab_cleanup}/docker-id" && rmdir -- "${CLAB_DIR:?run clab_cleanup}" || { printf '%s\n' "${recorded:?missing daemon id}" > "${CLAB_DIR:?run clab_cleanup}/docker-id"; return 1; }
  printf 'Removed kind cluster %s and %s.\n' "$CLAB_CLUSTER" "$CLAB_DIR"
  unset CLAB_DIR CLAB_CLUSTER CLAB_CREATED CLAB_READY CLAB_DOCKER_ID CLAB_NGINX CLAB_BUSYBOX \
    WEBAPP_UID_BEFORE WEBAPP_STALE_ENV WATCHER_UID WATCHER_FULL_BEFORE BROKEN_UID BROKEN_REASON BROKEN_EVENT
  unset -f clab clab_must_fail clab_wait_vol_update clab_wait_broken_event clab_cleanup
}
clab_cleanup
```

Expect `kind` to report deletion of `cka-cfglab-<suffix>`, followed by `Removed kind cluster cka-cfglab-<suffix> and /tmp/cka-cfglab.<suffix>.`.

If you lose the Bash session, recover `CLAB_DIR` and `CLAB_CLUSTER` from the lines Setup printed. You can list candidate run directories with `ls -d /tmp/cka-cfglab.*`. The cluster name is `cka-cfglab-` plus the directory suffix in lower case.

Take the daemon ID from the run's record with `CLAB_DOCKER_ID=$(<"$CLAB_DIR/docker-id")`, never from whatever daemon Docker selects now. Do this only for a directory and cluster you recognize from this run, and leave any name clash or directory without a `docker-id` record alone.

First confirm `docker info --format '{{.ID}}'` succeeds and matches that nonempty ID. Then store the cluster listing with `clab_clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters)`. If the listing fails, keep the directory and retry when Docker answers.

Check the stored output with `grep -qx -- "$CLAB_CLUSTER" <<<"$clab_clusters"`. If it lists this run's cluster, set `CLAB_CREATED=true` and rerun the Cleanup block. If the successful listing does not show the name, and you know Setup created the cluster or failed without a name clash, set `CLAB_CREATED=true` and run the same Cleanup block to clear the remaining run files. It confirms absence and uses the run's own kubeconfig even when kind has no nodes to remove.

**Success Criteria**

- [ ] Created ConfigMaps from literals, a file, an env file, and a directory (including a regular dotfile) without modifying your current working directory.
- [ ] Created a generic Secret, confirmed base64 encoding, and observed the API server reject invalid base64 in `data`.
- [ ] Deployed `webapp` with `envFrom`, a `subPath` NGINX config, a `readinessProbe`, and a read-only `0400` Secret volume, then verified `ls -lL` target modes and `ro`/`tmpfs` mount flags.
- [ ] Observed live that env vars stay stale until restart, `subPath` stays stale, and a full volume mount updates automatically via `..data/`.
- [ ] Combined ConfigMap, Secret, and Downward API sources in a single projected volume.
- [ ] Verified that `immutable: true` rejects `.data` patches while still allowing `.metadata.labels` edits.
- [ ] Diagnosed and recovered `CreateContainerConfigError` from a missing ConfigMap key using `kubectl wait` and `kubectl describe`.
- [ ] Caught a trailing newline byte (`0a` / `$`) in a Secret with `cat -e` and `od`, created a `kubernetes.io/tls` Secret, and verified `basic-auth` API validation.
- [ ] Removed the private `kind` cluster and temporary workspace.

## Sources

All Kubernetes statements below were checked against the Kubernetes {{exam-version cka}} documentation snapshot and the tagged `v1.37.0` source tree.

- [Linux Foundation CKA FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks#what-application-version-is-running-in-the-exam-environment) — Exam Kubernetes version pin.
- [ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/) — Primary source for non-confidential configuration, 1 MiB size limit, key syntax, four consumption modes, immutability, and volume/env/`subPath` update mechanics.
- [Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/) — Primary source for Secret semantics, base64 vs encryption, built-in Secret types and validation, optional Secrets, immutability, `imagePullSecrets`, static Pod restrictions, and security caveats.
- [Configure a Pod to Use a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/) — `--from-env-file` parsing rules, `envFrom`, and optional key behavior.
- [Distribute Credentials Securely Using Secrets](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/) — Imperative Secret creation, shell quoting of special characters, `items` projection, and POSIX `defaultMode` (octal in YAML vs decimal in JSON).
- [Good practices for Kubernetes Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/security/secrets-good-practices/) — Encryption at rest, least-privilege RBAC, container scoping, and external secret stores.
- [Encrypting Confidential Data at Rest](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/encrypt-data/) — `EncryptionConfiguration` providers (`kms` v2, `secretbox`, `identity`), rewriting existing Secrets, and etcd verification.
- [RBAC Good Practices](https://v1-37.docs.kubernetes.io/docs/concepts/security/rbac-good-practices/) — Why `list`, `watch`, and workload creation expose Secret contents.
- [Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/) — All six projected sources (`configMap`, `secret`, `downwardAPI`, `serviceAccountToken`, `clusterTrustBundle`, `podCertificate`), `name` vs `secretName`, and `defaultMode`/`mode`.
- [Downward API](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/downward-api/) — Exposing Pod metadata such as `metadata.name` into projected files.
- [Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/) and [Volume Types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/) — `subPath` (file or directory), `configMap` and `secret` always-read-only mounts, and Linux `tmpfs`-backed Secret delivery.
- [Swap Memory Management](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/swap-memory-management/#memory-backed-volumes) and [Windows Node Security](https://v1-37.docs.kubernetes.io/docs/concepts/security/windows-security/#protection-for-secret-data-on-nodes) — Linux `tmpfs` `noswap` caveat on swap-enabled nodes and Windows clear-text local storage for Secret volumes.
- [ConfigMap API v1](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/config-map-v1/), [Secret API v1](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/secret-v1/), and [Pod API v1 (Volume)](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/pod-v1/#Volume) — Immutability metadata-edit rules, RFC 4648 Section 4 base64 requirement, and missing `items.key` volume setup error.
- [kubectl create configmap](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_configmap/), [kubectl create secret generic](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_secret_generic/), [kubectl create secret tls](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_secret_tls/), and [kubectl wait](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_wait/) — CLI creation flags and `--for=jsonpath=...` wait syntax.
- Kubernetes `v1.37.0` source: [create_configmap.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_configmap.go#L296-L371), [validation.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apimachinery/pkg/util/validation/validation.go#L405-L420), [kubelet_pods.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L795-L944), and [atomic_writer.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/util/atomic_writer.go#L50-L56) — Directory import dotfile/invalid-key rules, `envFrom` key handling, missing-key error strings, and `..data/` symlink projection.
- Tool and image pins: [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), [`nginx:1.30.8`](https://hub.docker.com/v2/repositories/library/nginx/tags/1.30.8), and [`busybox:1.38.0`](https://hub.docker.com/v2/repositories/library/busybox/tags/1.38.0).

## Next Module

Continue with [Module 2.8: Scheduler & Pod Lifecycle Theory](../module-2.8-scheduler-lifecycle-theory/) to study how the scheduler places Pods and how kubelet drives Pod lifecycle states before moving on to [Module 2.9: Workload Autoscaling](../module-2.9-autoscaling/) and the [Part 2 Cumulative Quiz](../part2-cumulative-quiz/).
