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
> **Time to Complete**: 45 minutes for reading; 30 minutes for the hands-on exercise.
>
> **Prerequisites**: Complete [Module 2.1: Pods Deep-Dive](../module-2.1-pods/) and [Module 2.2: Deployments](../module-2.2-deployments/) first. The CKA exam runs Kubernetes {{exam-version cka}} ([Linux Foundation CKA FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks#what-application-version-is-running-in-the-exam-environment)).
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

Picture a Friday afternoon release. Your team ships a new web service: the image passed staging, the readiness probe is green, and the Deployment rolls out cleanly. Ten minutes later, production orders start failing because the container image still points at the staging database hostname. Because that setting was baked into the image, changing one string forces a full rebuild, retag, rescan, and redeploy.

A second team avoids that trap by moving the database hostname into a **ConfigMap** and the database password into a **Secret**. Their rollout is fast, until a later incident exposes a different mistake: they injected the password as an environment variable, a diagnostic endpoint dumped the process environment, and the credential landed in the logs.

Both stories point to the same design boundary. A container image should package code and libraries, while Kubernetes objects supply the environment-specific settings at runtime ([ConfigMaps — Motivation](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#motivation)). A **ConfigMap** holds non-confidential key-value pairs such as log levels, hostnames, and config files ([ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/)). A **Secret** holds confidential data such as passwords, bearer tokens, TLS (Transport Layer Security) private keys, and container registry credentials ([Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/)).

Keep one mental model in mind throughout this lesson: **Kubernetes can deliver configuration to a Pod, but it cannot force a running process to reread values it already cached in memory.** How you inject a key—environment variable, full volume mount, or `subPath` mount—decides both who can see it and what happens the moment you update it.

## Core Content

### 1. Configuration Is Runtime Input, Not Image Content

The same container image should move from laptop to staging to production unchanged, receiving different settings from Kubernetes objects in each environment:

```text
+----------------------+        +----------------------+        +----------------------+
| Container Image      |        | Kubernetes Object    |        | Runtime View in Pod  |
|----------------------|        |----------------------|        |----------------------|
| app binary           |        | ConfigMap            |        | env vars or files    |
| libraries            |   +    | Secret               |  --->  | env vars or files    |
| default config       |        | projected volume     |        | merged file tree     |
+----------------------+        +----------------------+        +----------------------+
```

Unlike workload objects that wrap settings inside a `spec` field, a ConfigMap stores UTF-8 text directly under `data` and optional base64-encoded binary bytes under `binaryData` ([ConfigMap object](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#configmap-object)). Keys in `data` and `binaryData` must consist of alphanumeric characters, `-`, `_`, or `.`, and the two maps cannot share a key name ([ConfigMap object](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#configmap-object)).

Four boundaries apply to both ConfigMaps and Secrets:

- **1 MiB size limit:** Neither a [ConfigMap](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#motivation) nor an individual [Secret](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#restriction-data-size) can exceed 1 MiB. For larger files, use a persistent volume or an external store rather than pushing big payloads into **etcd** (the cluster's backing key-value store).
- **Same namespace:** A Pod and every [ConfigMap](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#configmaps-and-pods) or [Secret](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#introduction) referenced in its spec—including [`imagePullSecrets`](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-imagepullsecrets-1)—must live in the same namespace.
- **No static Pods:** [Static Pods (managed directly by kubelet from local node files) cannot reference ConfigMaps or Secrets.](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#restriction-static-pod)
- **Four consumption modes:** A Pod can read a [ConfigMap](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#configmaps-and-pods) inside `command`/`args`, as environment variables (`env`/`envFrom`), as files in a read-only volume, or by calling the Kubernetes API directly from application code (the only mode that can read across namespaces or subscribe to watches directly).

Before writing YAML, ask two questions about every setting: is it confidential (ConfigMap vs Secret), and does the app read it once at startup or reload it from disk?

> **Quick check:** Your service needs `PAYMENTS_API_URL`, `FEATURE_CHECKOUT_V2`, and `PAYMENTS_API_TOKEN`, and it reads only environment variables at startup. Which object holds each value, and what must happen when any value changes?

<details>
<summary>Check your reasoning</summary>

`PAYMENTS_API_URL` and `FEATURE_CHECKOUT_V2` belong in a ConfigMap; `PAYMENTS_API_TOKEN` is a credential and belongs in a Secret. Map the ConfigMap keys with `configMapKeyRef` (or prefixed `envFrom`) and the token explicitly with `secretKeyRef`. Because environment variables are fixed at container start, plan a rolling restart whenever any of those values changes.

</details>

### 2. Creating ConfigMaps: Literals, Files, Directories, Env Files, and YAML

A key under `data` can hold a short word like `info` or an entire multi-line file like `nginx.conf`. When you import a file with `--from-file`, `kubectl` checks whether the bytes are valid UTF-8: UTF-8 text goes into `data`, while non-UTF-8 bytes go into `binaryData` (base64-encoded), which `envFrom` does not import ([create_configmap.go, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_configmap.go#L296-L371), [kubelet_pods.go, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L819-L826)). <!-- exam-version-literal: example 1.37 -->

Kubernetes never guesses whether to keep a file whole or split its lines into separate keys; the [`kubectl create configmap`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_configmap/) flag decides:

| Flag | Resulting Keys | Best Use | Watch Out For |
|---|---|---|---|
| `--from-literal=KEY=VAL` | One key per flag | A few short scalar settings | Typos in key names |
| `--from-file=FILE` | One key named after the file's basename | Whole config files (`nginx.conf`) | Does **not** split `KEY=VAL` lines inside the file |
| `--from-file=KEY=FILE` | One key named `KEY` | Container expects a specific filename | Must reference `KEY`, not the original filename |
| `--from-file=DIR/` | One key per regular file in `DIR/` | A folder of config files | Regular dotfiles (like `.env`) **are** included; subdirectories and symlinks are skipped; invalid filenames like `notes.txt~` fail `kubectl` |
| `--from-env-file=FILE` | One key per `KEY=VAL` line | Splitting an env file into individual keys | Blank lines and `#` comments are skipped, quotes are kept literally, and the flag can be repeated ([Configure a Pod to Use a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#create-configmaps-from-files)) |

The directory rule catches many operators off guard: because `.` is a valid ConfigMap key character (`[-._a-zA-Z0-9]+`), `--from-file=DIR/` includes regular dotfiles such as `.env` while skipping non-regular entries (subdirectories, symlinks, devices, pipes) and failing if any regular filename is not a valid key ([create_configmap.go, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_configmap.go#L296-L371), [validation.go, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apimachinery/pkg/util/validation/validation.go#L405-L420)). <!-- exam-version-literal: example 1.37 --> Always inspect a directory with `ls -la` before importing it so a local `.env` containing real tokens is never copied into a plaintext ConfigMap.

Add `--dry-run=client -o yaml` to preview any generated manifest before applying it:

```bash
# Literals
kubectl create configmap app-config \
  --from-literal=LOG_LEVEL=info --from-literal=CACHE_TTL_SECONDS=300 --dry-run=client -o yaml

# Single file (whole file under basename or a custom key)
kubectl create configmap app-file-config --from-file=/path/to/CONFIG.PROPERTIES --dry-run=client -o yaml
kubectl create configmap app-file-config-v2 --from-file=application.properties=/path/to/CONFIG.PROPERTIES --dry-run=client -o yaml

# Env file (each KEY=VALUE line becomes a key) and directory import
kubectl create configmap app-env-config --from-env-file=/path/to/APP.ENV --dry-run=client -o yaml
kubectl create configmap app-directory-config --from-file=/path/to/CONFIG_DIR/ --dry-run=client -o yaml
```

Compare how `--from-file` keeps the entire file under one key while `--from-env-file` splits each line into its own key:

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-file-config
data:
  config.properties: |
    database.host=orders-db.default.svc.cluster.local
    database.port=5432
---
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-env-config
data:
  CACHE_TTL_SECONDS: "120"
  LOG_LEVEL: debug
```

For multi-line files or Git-tracked changes, writing a YAML manifest directly is often clearest. The `orders-config` manifest below holds one scalar key and two file-like keys used in Section 3:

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

> **Quick check:** You created a ConfigMap from `app.properties` using `--from-file=app.properties` and attached it to a Pod with `envFrom`. The application reports that `database.host` is unset. What variable did Kubernetes inject instead?

<details>
<summary>Check your reasoning</summary>

`--from-file=app.properties` stored the whole file under one key named `app.properties`. Because `envFrom` copies every key from `data` without skipping dotted names ([kubelet_pods.go, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L819-L826)), the container received a single environment variable literally named `app.properties` containing the whole file text. Use `--from-env-file` (with env-friendly key names) when each line should become its own environment variable. <!-- exam-version-literal: example 1.37 -->

</details>

### 3. Injecting ConfigMaps: Environment Variables, Volumes, `items`, and `subPath`

Once the ConfigMap exists, the Pod spec decides how each container sees its keys.

#### Environment variables (`env` and `envFrom`)

- **`env[].valueFrom.configMapKeyRef`** maps one ConfigMap key to one container environment variable under any name you choose ([Using ConfigMaps as environment variables](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#using-configmaps-as-environment-variables)). By default, a missing ConfigMap or key blocks container startup (`CreateContainerConfigError`); set `optional: true` if the container can start without it ([Configure a Pod to Use a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/)).
- **`envFrom[].configMapRef`** imports every key in `data` (never `binaryData`) as an environment variable, with an optional `prefix` such as `APP_` ([Configure all key-value pairs](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#configure-all-key-value-pairs-in-a-configmap-as-container-environment-variables), [kubelet_pods.go, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L819-L826)). If both `env` and `envFrom` define the same variable name, the explicit `env` entry wins ([kubelet_pods.go, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L795-L796)). <!-- exam-version-literal: example 1.37 -->

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: app-env-demo
spec:
  containers:
  - name: app
    image: nginx:1.30.8
    envFrom:
    - configMapRef:
        name: app-config
      prefix: APP_
    env:
    - name: APP_LOG_LEVEL
      valueFrom:
        configMapKeyRef:
          name: app-config
          key: LOG_LEVEL
```

Prefer explicit `configMapKeyRef` entries in production so the Pod spec documents every variable it expects and avoids exposing unrelated keys.

#### Volume mounts and `items` projection

Mounting a ConfigMap as a volume exposes each key as a file inside `mountPath` ([Using ConfigMaps as files from a Pod](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#using-configmaps-as-files-from-a-pod)), and ConfigMap volumes are always mounted `readOnly` ([Volume Types — configMap](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#configmap)):

```text
ConfigMap: orders-config              Mounted volume at /etc/app
+-----------------------+             +---------------------------------+
| LOG_LEVEL             |   ------>   | /etc/app/LOG_LEVEL              |
| application.yaml      |   ------>   | /etc/app/application.yaml       |
| routes.yaml           |   ------>   | /etc/app/routes.yaml            |
+-----------------------+             +---------------------------------+
```

Mounting a volume onto an existing container directory **hides the files that the container image already shipped in that directory** ([Populate a Volume with data stored in a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#populate-a-volume-with-data-stored-in-a-configmap)). Mount into a dedicated directory (such as `/etc/app`) unless you intend to replace the whole folder.

Add `items` on the ConfigMap volume to select specific keys or remap their relative paths inside `mountPath` ([ConfigMaps and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#configmaps-and-pods)). Unlisted keys are omitted. If an `items` entry names a key that does not exist in the ConfigMap, volume setup fails and keeps the Pod from starting unless the volume sets `optional: true` ([Pod API v1 — ConfigMapVolumeSource](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/pod-v1/#ConfigMapVolumeSource)).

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

This creates `/etc/app/config/application.yaml` and `/etc/app/routes.yaml`, while leaving out `LOG_LEVEL`.

#### Mounting one file or subdirectory with `subPath`

When you need to replace one file inside a populated directory—such as `/etc/nginx/conf.d/default.conf` without hiding sibling files in `/etc/nginx/conf.d/`—use [`volumeMounts[*].subPath`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#using-subpath), which mounts a single file or directory from inside a volume:

```yaml
    volumeMounts:
    - name: nginx-config
      mountPath: /etc/nginx/conf.d/default.conf
      subPath: nginx.conf
      readOnly: true
  volumes:
  - name: nginx-config
    configMap:
      name: nginx-config
```

The critical trade-off: a `subPath` mount from a [ConfigMap](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically), [Secret](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-secrets-as-files-from-a-pod), or [projected volume](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#serviceaccounttoken) **never receives automatic updates**. To pick up a change, you must recreate the Pod (or roll out its Deployment).

#### How updates reach a running Pod

| Injection Method | Container Sees | Auto-Updates in Running Pod | Main Risk |
|---|---|---|---|
| `env` (`configMapKeyRef`) | One named env var | No (copied at process start) | Missing required key causes `CreateContainerConfigError` |
| `envFrom` (`configMapRef`) | Every `data` key as an env var | No | Broad exposure and variable name collisions |
| Full volume mount | Read-only directory of files | Yes, after kubelet sync delay | Hides existing image files at `mountPath` |
| Volume with `items` | Selected keys at custom paths | Yes, unless mounted via `subPath` | Missing required `items.key` blocks Pod start (`ContainerCreating`); wrong `items.path` puts file in wrong place |
| `subPath` mount | Single file or directory from volume | No | File stays stale until Pod recreation |

When a full ConfigMap or Secret volume is updated, kubelet refreshes the mounted files on its periodic sync loop using its cache, controlled by `configMapAndSecretChangeDetectionStrategy` in `KubeletConfiguration` (`Watch` by default, TTL-based, or direct polling), so total delay can be up to the kubelet sync period plus cache propagation ([Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)).

Under the hood, kubelet's `AtomicWriter` writes the files into a hidden timestamped directory, points a `..data` symlink at that directory, and exposes each key as a symlink to `..data/<key>` ([atomic_writer.go, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/util/atomic_writer.go#L50-L56)): <!-- exam-version-literal: example 1.37 -->

```text
/etc/app/
  ├── LOG_LEVEL     -> ..data/LOG_LEVEL
  ├── ..data        -> ..2027_01_02_08_00_00.123456/
  └── ..2027_01_02_08_00_00.123456/
        └── LOG_LEVEL
```

On a refresh, Linux renames `..data` atomically and then removes the old timestamped directory, whereas Windows removes `..data` and recreates the symlink before removing the old directory ([atomic_writer.go, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/util/atomic_writer.go#L226-L267)). <!-- exam-version-literal: example 1.37 --> Because path resolution and old-directory removal are separate steps on Linux—and link removal and recreation are separate on Windows—a concurrent file open can fail transiently on either OS, so readers should retry transient open errors. Separate opens are also not transactional across a swap: an app reading two related files (like a TLS certificate and key) can observe one from each generation, so prefer a combined bundle where supported or detect a mismatch and retry ([Projected Volumes — podCertificate](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/#podcertificate)). Finally, updating bytes on disk does not restart or signal the process; the application still needs to reread or reload the files.

> **Quick check:** An NGINX image ships several files in `/etc/nginx/conf.d/`, and you want to override only `default.conf`. Which mount option preserves the sibling files, and what trade-off do you accept?

<details>
<summary>Check your reasoning</summary>

Use `subPath: nginx.conf` with `mountPath: /etc/nginx/conf.d/default.conf`. Sibling files stay intact, but `default.conf` will never auto-update when the ConfigMap changes—you must recreate the Pod (or roll its Deployment) to apply updates.

</details>

### 4. Creating and Using Secrets Safely

A [Secret](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/) stores confidential key-value data, but **base64 in `data` is encoding, not encryption**. Kubernetes uses standard base64 (RFC 4648 Section 4) so JSON and YAML can carry arbitrary binary bytes safely ([Secret API v1](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/secret-v1/#Secret)). By default, Secrets sit unencrypted in etcd, and anyone with API read access can decode them in one command.

#### Creating Secrets and avoiding encoding traps

[`kubectl create secret generic`](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/#create-a-secret-directly-with-kubectl) base64-encodes plain values for you. Wrap values containing shell metacharacters (`$`, `\`, `*`, `=`, `!`) in single quotes, or load them from files with `--from-file` ([Provide credentials](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/#provide-prod-test-creds)):

```bash
kubectl create secret generic db-creds \
  --from-literal=username=orders_user \
  --from-literal=password='example-db-password' \
  --dry-run=client -o yaml
```

In hand-written YAML, you have two fields ([Secret restriction — names and data](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#restriction-names-data)):

- **`stringData`** accepts plain text, which the API server encodes and merges into `data` (overriding any matching key in `data`). Avoid `stringData` with Server-Side Apply because the server clears `stringData` after merging ([Basic authentication Secret](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#basic-authentication-secret)).
- **`data`** requires valid standard base64. Characters outside standard base64 (like `-` in `example-db-password`) fail API validation with an illegal base64 error. When encoding on the command line, always use `printf '%s' 'VALUE' | base64` or `echo -n`—never plain `echo`, which appends an invisible trailing newline (`\n`, hex `0a`) that becomes part of the password and breaks authentication.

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

#### Built-in Secret types

Kubernetes defines [built-in Secret types](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#secret-types) to document intent and validate required keys on the API server (none of them add encryption):

| Secret Type | Expected Keys | Primary Use | API Server Check |
|---|---|---|---|
| `Opaque` (default) | Any valid keys | Generic credentials | Key names and base64 syntax only |
| [`kubernetes.io/tls`](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#tls-secrets) | `tls.crt`, `tls.key` | TLS certificate and key | Requires both keys (does not parse key contents; `kubectl create secret tls` validates matching PEM files) |
| [`kubernetes.io/dockerconfigjson`](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#docker-config-secrets) | `.dockerconfigjson` | Private image registry auth (`imagePullSecrets`) | Requires `.dockerconfigjson` and valid JSON |
| [`kubernetes.io/basic-auth`](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#basic-authentication-secret) | `username`, `password` | HTTP basic auth | Requires at least `username` or `password` |
| [`kubernetes.io/ssh-auth`](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#ssh-authentication-secrets) | `ssh-privatekey` | SSH private key | Requires `ssh-privatekey` |
| [`kubernetes.io/service-account-token`](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#serviceaccount-token-secrets) | `token` (controller-populated) | Legacy long-lived ServiceAccount token | Requires `kubernetes.io/service-account.name` annotation; prefer projected `TokenRequest` tokens |
| [`bootstrap.kubernetes.io/token`](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#bootstrap-token-secrets) | `token-id`, `token-secret` | Node bootstrap | Used by control-plane bootstrap controllers |

Preview a TLS Secret from a PEM-encoded certificate and matching key with [`kubectl create secret tls`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_secret_tls/):

```bash
kubectl create secret tls web-tls --cert=/path/to/TLS.CRT --key=/path/to/TLS.KEY --dry-run=client -o yaml
```

#### Delivering Secrets to Pods and inspecting permissions

Prefer mounting Secrets as read-only files over injecting them as environment variables whenever the application can read files: environment variables are easily captured in crash dumps, startup logs, and `kubectl exec <POD_NAME> -- env`.

```text
Secret: db-creds                     mountPath: /etc/db-creds (readOnly, tmpfs on Linux)
+-----------------------+            +-----------------------------------+
| username              |   ----->   | /etc/db-creds/username  (0400)    |
| password              |   ----->   | /etc/db-creds/password  (0400)    |
+-----------------------+            +-----------------------------------+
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

Three practical details matter for Secret volumes:

- **Storage backing:** On Linux, Secret volumes are always `readOnly` and backed by `tmpfs` (RAM), and kubelet removes them when the Pod is deleted ([Volume Types — secret](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#secret), [Information security for Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#information-security-for-secrets)). Two caveats apply: on a swap-enabled Linux node whose kernel lacks `tmpfs` `noswap`, kubelet warns and memory-backed pages can still be swapped to disk ([Swap Memory Management](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/swap-memory-management/#memory-backed-volumes)); on Windows nodes, Secret files are written to local node storage in clear text ([Windows Node Security](https://v1-37.docs.kubernetes.io/docs/concepts/security/windows-security/#protection-for-secret-data-on-nodes)).
- **File permissions:** Omitting `defaultMode` gives files mode `0644`. Write octal in YAML (`0400`) or decimal in JSON (`256`), because JSON has no octal syntax ([Set POSIX permissions for Secret keys](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/#set-posix-permissions-for-secret-keys)). Check what UID runs your app: a root-owned `0400` file is readable by root, while a non-root container typically needs `0440` paired with a Pod `securityContext.fsGroup`.
- **Inspect with `ls -lL`, not `ls -l`:** Because kubelet exposes Secret keys as symlinks into `..data/`, plain `ls -l` prints `lrwxrwxrwx` regardless of `defaultMode`. Pass `-L` (`ls -lL /etc/db-creds`) to dereference the symlinks and see the real target file mode (`-r--------` for `0400`).

#### Securing Secrets in real clusters

Never commit plaintext or raw base64 Secret manifests to Git. Kubernetes recommends [four layered controls](https://v1-37.docs.kubernetes.io/docs/concepts/security/secrets-good-practices/):

1. **Encryption at rest in etcd:** Configure `--encryption-provider-config` across **every** serving `kube-apiserver` in stages so no server ever writes ciphertext another server cannot read ([Reconfigure other control plane hosts](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/encrypt-data/#reconfigure-other-control-plane-hosts), [Rotate a decryption key](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/encrypt-data/#rotate-a-decryption-key)). First, roll out an `EncryptionConfiguration` to every serving API server keeping the current writer first (`identity` when migrating from plaintext, or the current encrypting provider/key during rotation) and the new encrypting provider (such as `kms` v2 or `secretbox`) after it so every server can decrypt the new format. Once all servers have reloaded read support, promote the new encrypting provider to first position across every server while keeping `identity` and every prior decryptor still needed after it as read fallbacks ([Write an encryption configuration file](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/encrypt-data/#write-an-encryption-configuration-file)). Because the new provider encrypts only *future* writes, rewrite existing Secrets across all namespaces—**warning:** double-check `<CONTEXT>` before running `kubectl --context <CONTEXT> get secrets --all-namespaces -o json | kubectl --context <CONTEXT> replace -f -`, as it rewrites every Secret cluster-wide—verify the encrypted records in etcd, and only then remove the retired fallback (`identity` or old key) ([Ensure all Secrets are encrypted](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/encrypt-data/#ensure-all-secrets-are-encrypted)).
2. **Least-privilege RBAC:** Restrict `get`, `list`, and `watch` on Secrets—`list` and `watch` return full Secret payloads ([RBAC Good Practices — Listing Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/security/rbac-good-practices/#listing-secrets)). Also restrict Pod/Deployment creation, since anyone who can create a workload in a namespace can mount any Secret in that namespace ([Workload creation](https://v1-37.docs.kubernetes.io/docs/concepts/security/rbac-good-practices/#workload-creation)), and any `privileged: true` container can read all Secrets mounted on its node ([Least-privilege access to Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#configure-least-privilege-access-to-secrets)).
3. **Container-level scoping:** In a multi-container Pod, mount a Secret only into the container that needs it ([Restrict Secret access to specific containers](https://v1-37.docs.kubernetes.io/docs/concepts/security/secrets-good-practices/#restrict-secret-access-to-specific-containers)).
4. **External secret stores:** Keep long-lived source-of-truth credentials outside etcd using providers such as the Secrets Store CSI Driver ([External secrets](https://v1-37.docs.kubernetes.io/docs/concepts/security/secrets-good-practices/#configure-access-to-external-secrets)).

> **Quick check:** A security review says a database password must not appear in `kubectl exec <POD_NAME> -- env`, and the app can read files. What do you change, and how do you verify the file mode inside the container?

<details>
<summary>Check your reasoning</summary>

Mount the Secret as a read-only volume (`readOnly: true`) with a restrictive `defaultMode` (`0400`, or `0440` with `fsGroup` for a non-root process) instead of injecting it via `env`/`envFrom`. Verify the real target mode with `kubectl exec <POD_NAME> -n <NAMESPACE> -- ls -lL /etc/db-creds` rather than plain `ls -l`.

</details>

### 5. Immutability, Projected Volumes, and Troubleshooting

#### Immutable ConfigMaps and Secrets

Since Kubernetes v1.21, setting `immutable: true` on a ConfigMap or Secret locks `data`, `binaryData`, and the `immutable` field itself (you cannot switch it back to mutable), while **object metadata such as labels and annotations remains editable** ([Immutable ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#configmap-immutable), [ConfigMap API v1](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/config-map-v1/#ConfigMap), [Secret API v1](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/secret-v1/#Secret)). <!-- exam-version-literal: historical 1.21 -->

Immutability prevents accidental in-place edits from breaking running Pods and lowers `kube-apiserver` load in large clusters because kubelet closes watches on immutable objects. To roll out a change, create a new versioned object (`app-config-v2`) and point the Deployment's `spec.template` at it so Kubernetes performs a tracked rolling update while keeping `v1` intact for instant rollback:

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-config-v2
immutable: true
data:
  LOG_LEVEL: debug
  CACHE_TTL_SECONDS: "300"
---
# Deployment spec.template excerpt pointing at the new versioned ConfigMap
spec:
  template:
    spec:
      containers:
      - name: orders-api
        image: nginx:1.30.8
        envFrom:
        - configMapRef:
            name: app-config-v2
```

#### Projected volumes

A [**projected volume**](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/) merges multiple sources into one mounted directory. In Kubernetes {{exam-version cka}}, six source types are supported: `configMap`, `secret`, `downwardAPI` ([Downward API](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/downward-api/)), `serviceAccountToken`, plus `clusterTrustBundle` and `podCertificate` (both stable since v1.37) ([Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/)). <!-- exam-version-literal: historical 1.37 -->

Two syntax points matter on the exam:

- Under `projected.sources[].secret`, the field is **`name`** (not `secretName`).
- Set `defaultMode` once under `projected`, and override individual files with per-item `mode`.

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

#### Troubleshooting configuration failures

Trace failures in order from the API object to the Pod spec to the running container:

1. Read Pod events first (`kubectl describe pod <POD_NAME> -n <NAMESPACE>`). Missing required ConfigMaps, Secrets, or keys report exact errors there ([Using a Secret](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-a-secret), [kubelet_pods.go, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L917-L944)). <!-- exam-version-literal: example 1.37 -->
2. Compare the object's real keys (`kubectl get configmap <NAME> -n <NAMESPACE> -o yaml`) case-sensitively against the Pod spec.
3. Inspect what the container sees (`kubectl exec <POD_NAME> -n <NAMESPACE> -- ls -lL <MOUNT_PATH>` and `cat <FILE_PATH>`).
4. In a lab or approved debug session, reveal invisible trailing newlines in a Secret with `base64 -d | cat -e` (`$` marks a newline) or `od -An -tx1` (`0a` is a newline byte). Avoid printing real production Secret values to terminal scrollback or logs.

| Symptom | Likely Cause | First Check | Usual Fix |
|---|---|---|---|
| `CreateContainerConfigError` | Missing required ConfigMap, Secret, or env key | `kubectl describe pod <POD_NAME> -n <NAMESPACE>` | Create the object or fix the object/key name (same namespace) |
| Stuck in `ContainerCreating` | Missing required volume object or nonexistent `items.key` | `kubectl describe pod` (`MountVolume.SetUp failed`) | Create the object/key, fix `items.key`, or set `optional: true` |
| Env var still shows old value | Object patched after container started | Compare API object with `kubectl exec ... -- env` | Recreate the Pod or trigger a Deployment rollout |
| Mounted file behaves stale | `subPath` mount, or app cached the file in memory | Compare file bytes with API object; check YAML for `subPath` | Recreate Pod if `subPath`; reload app if bytes already match |
| File missing in running container | Key omitted from `items`, `optional: true`, or wrong `items.path` | Check `volumes[].items` and `ls -la` at `mountPath` | Add key to `items` or fix `items.path` / `mountPath` |
| Auth fails with right-looking password | Trailing newline encoded by plain `echo`, or wrong key | Decode with `base64 -d \| cat -e` or `od -An -tx1` | Recreate with `stringData`, `printf '%s'`, or `kubectl create secret generic` |
| App cannot read Secret file | Restrictive mode or UID/group mismatch | `ls -lL` inside container vs process UID/GID | Adjust `defaultMode`, `fsGroup`, or `runAsUser` |

## Decision Framework

Classify each setting by sensitivity and refresh behavior before choosing an object and mount pattern:

| Setting | Sensitivity | App Reads | Object | Injection | Restart on Update |
|---|---|---|---|---|---|
| Log level read at startup | Non-sensitive | Env var | ConfigMap | `configMapKeyRef` (or prefixed `envFrom`) | Yes |
| Reloadable app YAML | Non-sensitive | File | ConfigMap | Full volume mount (with `items` if curated) | Only if app does not reload |
| Single replacement NGINX file | Non-sensitive | Exact file path | ConfigMap | `subPath` mount | Yes |
| TLS certificate and key | Sensitive | Files | Secret (`kubernetes.io/tls`) | Read-only Secret volume (`defaultMode`) | Only if proxy does not reload |
| Database password | Sensitive | File preferred | Secret (`Opaque`) | Read-only Secret volume (`defaultMode`) | Depends on app credential reload |
| Private registry login | Sensitive | Kubelet pull | Secret (`kubernetes.io/dockerconfigjson`) | `imagePullSecrets` | Next image pull |

When rotating credentials in production, keep old and new credentials valid concurrently in the upstream service when supported until every consumer has reloaded or restarted, then retire the old credential.

> **Pause and predict:** A Deployment reads a mutable ConfigMap through `envFrom`. You patch the ConfigMap and then scale the Deployment from three replicas to five. Which Pods see the old value and which see the new value?

<details>
<summary>Check your prediction</summary>

The three existing Pods keep the startup environment from before the patch, while the two new Pods start with the patched value. That split state across replicas is why production teams pair `immutable: true` with versioned ConfigMap names and controlled Deployment rollouts.

</details>

## Quiz

### Question 1

Your team created a ConfigMap from `settings.env` (ten `KEY=value` lines) using `--from-file=/path/to/SETTINGS.ENV` and attached it to a Pod with `envFrom.configMapRef`. The application reports that `LOG_LEVEL` and `CACHE_TTL_SECONDS` are unset. What happened, and how do you fix it?

<details>
<summary>Show Answer</summary>

`--from-file` stored the whole file under one key named `SETTINGS.ENV` instead of splitting lines ([kubectl create configmap](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_configmap/)). Because `envFrom` copies every key in `data`, the container received a single environment variable literally named `SETTINGS.ENV`, and `LOG_LEVEL` was never defined ([kubelet_pods.go, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L819-L826)). Recreate the ConfigMap with `--from-env-file=/path/to/SETTINGS.ENV` and recreate the Pod so its process starts with the split environment variables. <!-- exam-version-literal: example 1.37 -->

</details>

### Question 2

A Pod mounts a ConfigMap at `/etc/app`, and the ConfigMap contains keys `application.yaml` and `routes.yaml`. A teammate points the app at `/application.yaml` and gets "file not found". Why, and how do you verify the actual paths?

<details>
<summary>Show Answer</summary>

In a ConfigMap volume mount, each key becomes a file under `mountPath` ([Using ConfigMaps as files](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#using-configmaps-as-files-from-a-pod)), so the files live at `/etc/app/application.yaml` and `/etc/app/routes.yaml`. Verify with `kubectl exec <POD_NAME> -n <NAMESPACE> -- ls -la /etc/app`, then point the app at `/etc/app/application.yaml` (or adjust `mountPath`/`items.path`).

</details>

### Question 3

An NGINX Pod mounts one ConfigMap key onto `/etc/nginx/conf.d/default.conf` using `subPath`. You patch the ConfigMap to add an `/api` location, but traffic still follows the old rules several minutes later. What two separate reasons block the change?

<details>
<summary>Show Answer</summary>

First, `subPath` mounts never receive automatic ConfigMap updates, so `/etc/nginx/conf.d/default.conf` stays stale on disk ([Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)). Second, even when a full volume updates a file on disk, NGINX keeps its old config in memory until reloaded or restarted. Recreate the Pod (or roll its Deployment).

</details>

### Question 4

A developer writes a Secret manifest with `data.password: example-db-password`. Why does the API server reject it, and how do you fix it?

<details>
<summary>Show Answer</summary>

Values under `data` must be valid standard base64 (RFC 4648 Section 4) ([Secret API v1](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/secret-v1/#Secret)). Hyphens (`-`) are illegal in standard base64. Move the plain-text value to `stringData.password: example-db-password`, or encode it with `printf '%s' 'example-db-password' | base64` before putting it under `data.password`.

</details>

### Question 5

An audit finds database credentials in `kubectl exec <POD_NAME> -- env`. The application can read credentials from files. What manifest change fixes the finding, and what hardening settings go with it?

<details>
<summary>Show Answer</summary>

Replace the Secret environment variables with a read-only Secret volume mount (`readOnly: true`) and a restrictive `defaultMode` (`0400`, or `0440` with `fsGroup` for a non-root user) ([Volume Types — secret](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/#secret)). Pair this with least-privilege RBAC and etcd encryption at rest ([Good practices for Kubernetes Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/security/secrets-good-practices/)).

</details>

### Question 6

A ConfigMap named `app-config` has `immutable: true`, so patching `.data.LOG_LEVEL` fails. Can any field on `app-config` still be edited, and how should you roll out the new `LOG_LEVEL`?

<details>
<summary>Show Answer</summary>

`data`, `binaryData`, and `immutable` are locked, while object metadata (labels and annotations) can still be modified ([ConfigMap API v1](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/config-map-v1/#ConfigMap)). Create a new versioned ConfigMap (such as `app-config-v2`) with the new value and update the Deployment's Pod template to reference `app-config-v2`.

</details>

### Question 7

A Pod enters `CreateContainerConfigError` after adding a required `secretKeyRef`. The Secret exists and the Secret name matches. What should you inspect before debugging the container image?

<details>
<summary>Show Answer</summary>

Run `kubectl describe pod <POD_NAME> -n <NAMESPACE>` to read the exact missing-key event ([kubelet_pods.go, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L944)). List only the Secret's key names (without printing values) using `kubectl get secret <SECRET_NAME> -n <NAMESPACE> -o go-template='{{range $k, $_ := .data}}{{$k}}{{"\n"}}{{end}}'`, compare them case-sensitively with `secretKeyRef.key`, and confirm Pod and Secret share a namespace. <!-- exam-version-literal: example 1.37 -->

</details>

## Hands-On Exercise

Practice every pattern from this lesson in a disposable local `kind` cluster running Kubernetes 1.37 (`kind` v0.33.0, `kubectl` 1.36–1.38, `openssl`, and Docker required). <!-- exam-version-literal: example 1.36 1.37 1.38 -->

### Setup

```bash
kind get clusters            # kubedojo-cka27 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-cka27.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-cka27 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

In another terminal, run the `export` line first. Expect one `kubedojo-cka27-control-plane` node in `Ready` state running `v1.37.0`.

### Task 1: Create ConfigMaps from literals, files, env files, and a directory, plus a generic Secret

**Goal:** Using `$HOME/kubedojo-cka27` for temporary files, create four ConfigMaps and one `Opaque` Secret:

1. `app-settings` from literals: `LOG_LEVEL=info` and `CACHE_TTL_SECONDS=300`.
2. `nginx-config` from `$HOME/kubedojo-cka27/nginx.conf` (key `nginx.conf`) serving `KubeDojo config demo\n` on `/` and `OK\n` on `/health` over port 80.
3. `app-env-config` using `--from-env-file` from `$HOME/kubedojo-cka27/app.env` (`LOG_LEVEL=debug`, `CACHE_TTL_SECONDS=120`, and a `#` comment line).
4. `app-dir-config` using `--from-file="$HOME/kubedojo-cka27/import-dir/"` containing `app.yaml` and a regular dotfile `.env-hint` (`DOTFILE_INCLUDED=yes`).
5. `db-creds` (`Opaque` Secret) with `username=orders_user` and `password=example-lab-password` (synthetic placeholder credentials only).

<details>
<summary>Hint</summary>

Use `kubectl create configmap` with `--from-literal`, `--from-file=nginx.conf=...`, `--from-env-file=...`, and `--from-file=.../import-dir/`, and `kubectl create secret generic db-creds --from-literal=...` with single quotes around the password.

</details>

<details>
<summary>Solution</summary>

```bash
mkdir -p "$HOME/kubedojo-cka27/import-dir"
kubectl create configmap app-settings --from-literal=LOG_LEVEL=info --from-literal=CACHE_TTL_SECONDS=300
cat > "$HOME/kubedojo-cka27/nginx.conf" <<'EOF'
server {
  listen 80;
  location / { return 200 'KubeDojo config demo\n'; add_header Content-Type text/plain; }
  location /health { return 200 'OK\n'; add_header Content-Type text/plain; }
}
EOF
kubectl create configmap nginx-config --from-file=nginx.conf="$HOME/kubedojo-cka27/nginx.conf"
printf '# ignored comment\nLOG_LEVEL=debug\nCACHE_TTL_SECONDS=120\n' > "$HOME/kubedojo-cka27/app.env"
kubectl create configmap app-env-config --from-env-file="$HOME/kubedojo-cka27/app.env"
printf 'port: 8080\n' > "$HOME/kubedojo-cka27/import-dir/app.yaml"
printf 'DOTFILE_INCLUDED=yes\n' > "$HOME/kubedojo-cka27/import-dir/.env-hint"
kubectl create configmap app-dir-config --from-file="$HOME/kubedojo-cka27/import-dir/"
kubectl create secret generic db-creds --from-literal=username=orders_user --from-literal=password='example-lab-password'
```

</details>

**Check:**

```bash
kubectl get cm app-settings app-env-config -o 'jsonpath={range .items[*]}{.metadata.name}: {.data}{"\n"}{end}'
kubectl get cm nginx-config app-dir-config -o 'jsonpath={range .items[*]}{.metadata.name}: {.data}{"\n"}{end}'
kubectl get secret db-creds -o 'jsonpath={.type} username={.data.username} password={.data.password}{"\n"}'
```

Expect `app-settings: {"CACHE_TTL_SECONDS":"300","LOG_LEVEL":"info"}`, `app-env-config: {"CACHE_TTL_SECONDS":"120","LOG_LEVEL":"debug"}`, `nginx-config` with key `nginx.conf`, `app-dir-config` with keys `.env-hint` and `app.yaml`, and `Opaque username=b3JkZXJzX3VzZXI= password=ZXhhbXBsZS1sYWItcGFzc3dvcmQ=`. A wrong result puts all lines of `app.env` under one `app.env` key (from `--from-file` instead of `--from-env-file`), drops `.env-hint`, or prints a different base64 password (such as one ending in `Cg==` from `echo`).

### Task 2: Deploy `webapp` with `envFrom`, `subPath`, and a `0400` Secret volume

**Goal:** Save a Pod manifest to `$HOME/kubedojo-cka27/webapp.yaml` and create Pod `webapp` (`nginx:1.30.8`, port 80) with:

- An HTTP `readinessProbe` on `/health` port 80.
- `envFrom` referencing `app-settings` with `prefix: APP_`.
- `subPath: nginx.conf` mounting `nginx-config` read-only at `/etc/nginx/conf.d/default.conf`.
- Secret `db-creds` mounted read-only at `/etc/db-creds` with `defaultMode: 0400`.

<details>
<summary>Hint</summary>

Set `readOnly: true` on both `volumeMounts`, `subPath: nginx.conf` on the NGINX mount, and `defaultMode: 0400` on the `db-creds` volume.

</details>

<details>
<summary>Solution</summary>

```bash
cat > "$HOME/kubedojo-cka27/webapp.yaml" <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: webapp
spec:
  containers:
  - name: nginx
    image: nginx:1.30.8
    readinessProbe:
      httpGet: { path: /health, port: 80 }
      periodSeconds: 2
    envFrom:
    - configMapRef: { name: app-settings }
      prefix: APP_
    volumeMounts:
    - { name: nginx-config, mountPath: /etc/nginx/conf.d/default.conf, subPath: nginx.conf, readOnly: true }
    - { name: db-creds, mountPath: /etc/db-creds, readOnly: true }
  volumes:
  - { name: nginx-config, configMap: { name: nginx-config } }
  - { name: db-creds, secret: { secretName: db-creds, defaultMode: 0400 } }
EOF
kubectl apply -f "$HOME/kubedojo-cka27/webapp.yaml"
kubectl wait --for=condition=ready pod/webapp --timeout=120s
```

</details>

**Check:**

```bash
kubectl get pod webapp -o 'jsonpath=envFrom={.spec.containers[0].envFrom[0].configMapRef.name}:{.spec.containers[0].envFrom[0].prefix} env={.spec.containers[0].env[*].name} probe={.spec.containers[0].readinessProbe.httpGet.path}:{.spec.containers[0].readinessProbe.httpGet.port} subPath={.spec.containers[0].volumeMounts[?(@.mountPath=="/etc/nginx/conf.d/default.conf")].subPath} ro={.spec.containers[0].volumeMounts[?(@.mountPath=="/etc/nginx/conf.d/default.conf")].readOnly} secret={.spec.volumes[?(@.secret)].secret.secretName}:{.spec.volumes[?(@.secret)].secret.defaultMode}{"\n"}'
kubectl exec webapp -- sh -c "env | grep '^APP_' | sort; ls -l /etc/db-creds; ls -lL /etc/db-creds; awk '\$5==\"/etc/db-creds\"' /proc/self/mountinfo"
kubectl run http-check --image=busybox:1.38.0 --restart=Never --attach --rm -- sh -c "wget -qO- -T 10 http://$(kubectl get pod webapp -o jsonpath='{.status.podIP}')/ && wget -qO- -T 10 http://$(kubectl get pod webapp -o jsonpath='{.status.podIP}')/health"
```

Expect `envFrom=app-settings:APP_ env= probe=/health:80` (or a named container port mapping to `80`) `subPath=nginx.conf ro=true secret=db-creds:256`, sorted `APP_*` variables (`APP_LOG_LEVEL=info`), `lrwxrwxrwx` symlinks in `ls -l` versus `-r--------` on both `password` and `username` in `ls -lL`, `ro,` and `- tmpfs` in `/proc/self/mountinfo`, and HTTP bodies `KubeDojo config demo` and `OK`. A wrong result shows empty `envFrom=`/`probe=`/`subPath=`, `secret=db-creds:420` or `-rw-r--r--` on a Secret file, or a `wget` error.

### Task 3: Observe live updates across env vars, full volume mounts, and `subPath`

**Goal:** Prove all three update behaviors live:

1. Patch `app-settings` to `LOG_LEVEL=debug` and confirm running `webapp` still prints `info`.
2. Create Pod `vol-watcher` (`busybox:1.38.0`, `sleep 3600`) mounting `app-settings` both as a full volume at `/etc/app-full` and via `subPath: LOG_LEVEL` at `/etc/app-subpath/LOG_LEVEL`, and confirm `/etc/app-full/LOG_LEVEL` reads `debug`.
3. Patch `app-settings` to `LOG_LEVEL=trace`, then recreate `webapp` from `$HOME/kubedojo-cka27/webapp.yaml` so `webapp` picks up `trace`.

<details>
<summary>Hint</summary>

Use `kubectl patch cm app-settings --type merge -p '{"data":{"LOG_LEVEL":"..."}}'` and `kubectl replace --force -f "$HOME/kubedojo-cka27/webapp.yaml"` to recreate the standalone Pod.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl patch cm app-settings --type merge -p '{"data":{"LOG_LEVEL":"debug"}}'
kubectl exec webapp -- printenv APP_LOG_LEVEL
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: { name: vol-watcher }
spec:
  terminationGracePeriodSeconds: 1
  containers:
  - name: watcher
    image: busybox:1.38.0
    command: ["sleep", "3600"]
    volumeMounts:
    - { name: full-cfg, mountPath: /etc/app-full, readOnly: true }
    - { name: subpath-cfg, mountPath: /etc/app-subpath/LOG_LEVEL, subPath: LOG_LEVEL, readOnly: true }
  volumes:
  - { name: full-cfg, configMap: { name: app-settings } }
  - { name: subpath-cfg, configMap: { name: app-settings } }
EOF
kubectl wait --for=condition=ready pod/vol-watcher --timeout=90s
kubectl exec vol-watcher -- cat /etc/app-full/LOG_LEVEL
kubectl patch cm app-settings --type merge -p '{"data":{"LOG_LEVEL":"trace"}}'
kubectl replace --force -f "$HOME/kubedojo-cka27/webapp.yaml"
kubectl wait --for=condition=ready pod/webapp --timeout=120s
```

</details>

**Check:** Wait up to a minute for kubelet's periodic sync loop to refresh the full volume mount (rerun if `full=` still shows `debug`):

```bash
kubectl exec vol-watcher -- sh -c 'printf "full=%s link=%s subPath=%s\n" "$(cat /etc/app-full/LOG_LEVEL)" "$(readlink /etc/app-full/LOG_LEVEL)" "$(cat /etc/app-subpath/LOG_LEVEL)"'
kubectl exec webapp -- printenv APP_LOG_LEVEL
```

Expect `full=trace link=..data/LOG_LEVEL subPath=debug` and `trace`. A wrong result shows `subPath=trace` (if `subPath` was omitted) or `info` from `webapp` (if `webapp` was not recreated).

### Task 4: Combine ConfigMap, Secret, and Downward API in a projected volume

**Goal:** Create Pod `projected-demo` (`busybox:1.38.0`, `sleep 3600`) mounting one `projected` volume read-only at `/etc/runtime` with three sources:

- ConfigMap `app-settings` key `LOG_LEVEL` at `config/log-level`
- Secret `db-creds` key `username` at `secrets/db-username` with per-item `mode: 0400`
- Downward API `metadata.name` at `pod/name`

<details>
<summary>Hint</summary>

Inside `projected.sources[]`, use `secret.name: db-creds` (not `secretName`) and place `mode: 0400` on the Secret item.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: { name: projected-demo }
spec:
  terminationGracePeriodSeconds: 1
  containers:
  - name: app
    image: busybox:1.38.0
    command: ["sleep", "3600"]
    volumeMounts: [{ name: combined, mountPath: /etc/runtime, readOnly: true }]
  volumes:
  - name: combined
    projected:
      sources:
      - configMap: { name: app-settings, items: [{ key: LOG_LEVEL, path: config/log-level }] }
      - secret: { name: db-creds, items: [{ key: username, path: secrets/db-username, mode: 0400 }] }
      - downwardAPI: { items: [{ path: pod/name, fieldRef: { fieldPath: metadata.name } }] }
EOF
kubectl wait --for=condition=ready pod/projected-demo --timeout=90s
```

</details>

**Check:**

```bash
vol=$(kubectl get pod projected-demo -o 'jsonpath={.spec.containers[0].volumeMounts[?(@.mountPath=="/etc/runtime")].name}')
kubectl get pod projected-demo -o "jsonpath=ro={.spec.containers[0].volumeMounts[?(@.mountPath==\"/etc/runtime\")].readOnly} defaultMode={.spec.volumes[?(@.name==\"${vol:-__none__}\")].projected.defaultMode} sources={.spec.volumes[?(@.name==\"${vol:-__none__}\")].projected.sources[*].configMap.name},{.spec.volumes[?(@.name==\"${vol:-__none__}\")].projected.sources[*].secret.name},{.spec.volumes[?(@.name==\"${vol:-__none__}\")].projected.sources[*].downwardAPI.items[*].fieldRef.fieldPath} secretItem={.spec.volumes[?(@.name==\"${vol:-__none__}\")].projected.sources[*].secret.items[*].path}:{.spec.volumes[?(@.name==\"${vol:-__none__}\")].projected.sources[*].secret.items[*].mode}{\"\n\"}"
kubectl exec projected-demo -- sh -c 'printf "log=%s user=%s pod=%s\n" "$(cat /etc/runtime/config/log-level)" "$(cat /etc/runtime/secrets/db-username)" "$(cat /etc/runtime/pod/name)"; ls -lL /etc/runtime/config/log-level /etc/runtime/secrets/db-username'
```

Expect `ro=true`, `sources=app-settings,db-creds,metadata.name`, `secretItem=secrets/db-username:256` (leaving `projected.defaultMode` at its default prints `defaultMode=420` and `-rw-r--r--` on `log-level`, while a stricter `projected.defaultMode` alongside explicit per-item `mode: 0400` also meets the goal), `log=trace user=orders_user pod=projected-demo`, and `-r--------` on `/etc/runtime/secrets/db-username`. A wrong result omits `:256` on `secretItem`, leaves `ro=` or `sources=` empty (separate non-projected volumes), or prints `-rw-r--r--` on `db-username`.

### Task 5: Lock a ConfigMap with `immutable: true` and roll to v2

**Goal:** Create immutable ConfigMap `app-config-v1` (`immutable: true`, `LOG_LEVEL: info`), add label `tier=backend` to confirm metadata stays editable, and create versioned `app-config-v2` (`immutable: true`, `LOG_LEVEL: debug`).

<details>
<summary>Hint</summary>

Set `immutable: true` at the top level of each ConfigMap and run `kubectl label cm app-config-v1 tier=backend`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: ConfigMap
metadata: { name: app-config-v1 }
immutable: true
data: { LOG_LEVEL: info }
---
apiVersion: v1
kind: ConfigMap
metadata: { name: app-config-v2 }
immutable: true
data: { LOG_LEVEL: debug }
EOF
kubectl label cm app-config-v1 tier=backend
```

</details>

**Check:** The first command below is expected to fail because `data` is locked:

```bash
kubectl patch cm app-config-v1 --type merge -p '{"data":{"LOG_LEVEL":"debug"}}'
kubectl get cm app-config-v1 app-config-v2 -o 'jsonpath={range .items[*]}{.metadata.name} immutable={.immutable} LOG_LEVEL={.data.LOG_LEVEL} tier={.metadata.labels.tier}{"\n"}{end}'
```

Expect the patch to fail with `field is immutable`, followed by `app-config-v1 immutable=true LOG_LEVEL=info tier=backend` and `app-config-v2 immutable=true LOG_LEVEL=debug tier=`. A wrong result lets the patch succeed (`configmap/app-config-v1 patched`), leaves `immutable=` empty, or omits `tier=backend`.

### Task 6: Diagnose and recover `CreateContainerConfigError`

**Goal:** Create Pod `broken-webapp` (`busybox:1.38.0`, `sleep 3600`) with env var `APP_REQUIRED_SETTING` referencing missing key `DOES_NOT_EXIST` in `app-settings`. Wait until it enters `CreateContainerConfigError`, inspect its events, then patch `app-settings` to add `DOES_NOT_EXIST=now-present` and confirm the same Pod becomes `Ready`.

<details>
<summary>Hint</summary>

Use `kubectl wait --for=jsonpath='{.status.containerStatuses[0].state.waiting.reason}'=CreateContainerConfigError pod/broken-webapp --timeout=90s`, inspect with `kubectl describe pod broken-webapp`, and patch `app-settings`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: { name: broken-webapp }
spec:
  terminationGracePeriodSeconds: 1
  containers:
  - name: app
    image: busybox:1.38.0
    command: ["sleep", "3600"]
    env:
    - name: APP_REQUIRED_SETTING
      valueFrom: { configMapKeyRef: { name: app-settings, key: DOES_NOT_EXIST } }
EOF
kubectl wait --for=jsonpath='{.status.containerStatuses[0].state.waiting.reason}'=CreateContainerConfigError pod/broken-webapp --timeout=90s
kubectl describe pod broken-webapp
kubectl patch cm app-settings --type merge -p '{"data":{"DOES_NOT_EXIST":"now-present"}}'
kubectl wait --for=condition=ready pod/broken-webapp --timeout=90s
```

</details>

**Check:**

```bash
kubectl get pod broken-webapp -o 'jsonpath=ready={.status.conditions[?(@.type=="Ready")].status} ref={.spec.containers[0].env[?(@.name=="APP_REQUIRED_SETTING")].valueFrom.configMapKeyRef.name}:{.spec.containers[0].env[?(@.name=="APP_REQUIRED_SETTING")].valueFrom.configMapKeyRef.key}{"\n"}'
kubectl get events --field-selector involvedObject.name=broken-webapp -o 'jsonpath={range .items[*]}{.reason}: {.message}{"\n"}{end}'
kubectl exec broken-webapp -- printenv APP_REQUIRED_SETTING
```

Expect `ready=True ref=app-settings:DOES_NOT_EXIST`, a `Failed` event mentioning `couldn't find key DOES_NOT_EXIST in ConfigMap default/app-settings`, and `now-present`. A wrong result shows `ref=:` (a hardcoded literal value instead of `configMapKeyRef`), omits the missing-key event, or stays `ready=False`.

### Challenge: Catch a trailing-newline Secret and create a PEM TLS Secret

**Goal:**

1. Create `bad-db-creds` with `data.password` populated from plain `echo 'bad-password' | base64` (embedding a trailing newline) and `good-db-creds` using `stringData.password: bad-password` (no newline).
2. Generate a throwaway self-signed PEM certificate and key in `$HOME/kubedojo-cka27/` with `openssl`, and create `kubernetes.io/tls` Secret `web-tls`.

<details>
<summary>Hint</summary>

Compare decoded bytes with `base64 -d | cat -e` and `od -An -tx1`. Generate the keypair with `openssl req -x509 -newkey rsa:2048 -nodes -keyout "$HOME/kubedojo-cka27/tls.key" -out "$HOME/kubedojo-cka27/tls.crt" -days 1 -subj "/CN=demo.local"`, then run `kubectl create secret tls web-tls`.

</details>

<details>
<summary>Solution</summary>

```bash
bad_b64=$(echo 'bad-password' | base64)
kubectl apply -f - <<EOF
apiVersion: v1
kind: Secret
metadata: { name: bad-db-creds }
data: { password: $bad_b64 }
---
apiVersion: v1
kind: Secret
metadata: { name: good-db-creds }
stringData: { password: bad-password }
EOF
openssl req -x509 -newkey rsa:2048 -nodes -keyout "$HOME/kubedojo-cka27/tls.key" \
  -out "$HOME/kubedojo-cka27/tls.crt" -days 1 -subj "/CN=demo.local" 2>/dev/null
kubectl create secret tls web-tls --cert="$HOME/kubedojo-cka27/tls.crt" --key="$HOME/kubedojo-cka27/tls.key"
```

</details>

**Check:**

```bash
(set -o pipefail; kubectl get secret bad-db-creds -o jsonpath='{.data.password}' | base64 -d | cat -e && echo && kubectl get secret bad-db-creds -o jsonpath='{.data.password}' | base64 -d | od -An -tx1)
(set -o pipefail; kubectl get secret good-db-creds -o jsonpath='{.data.password}' | base64 -d | cat -e && echo && kubectl get secret good-db-creds -o jsonpath='{.data.password}' | base64 -d | od -An -tx1)
(set -o pipefail; kubectl get secret web-tls -o 'jsonpath=type={.type}{"\n"}' && c=$(kubectl get secret web-tls -o 'jsonpath={.data.tls\.crt}' | base64 -d | openssl x509 -inform PEM -pubkey -noout) && k=$(kubectl get secret web-tls -o 'jsonpath={.data.tls\.key}' | base64 -d | openssl pkey -inform PEM -pubout) && printf '%s\n' "$c" | openssl sha256 && printf '%s\n' "$k" | openssl sha256)
```

Expect `bad-password$` and hex ending in `0a` for `bad-db-creds`, `bad-password` without `$` or `0a` for `good-db-creds`, and `type=kubernetes.io/tls` followed by two identical SHA-256 public-key digests (works for PKCS#8, PKCS#1 RSA, or EC PEM keys). A wrong result lacks `$`/`0a` on `bad-db-creds`, shows `type=Opaque`, prints two different digests, or exits with an OpenSSL PEM error if the cert or key is unreadable or DER-encoded.

### Cleanup

```bash
kind delete cluster --name kubedojo-cka27
rm -f "$HOME/kubedojo-cka27.yaml"
rm -rf "$HOME/kubedojo-cka27"
```

## Sources

All Kubernetes statements were verified against the Kubernetes {{exam-version cka}} documentation and the `v1.37.0` source tree.

- [Linux Foundation CKA FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks#what-application-version-is-running-in-the-exam-environment) — Exam Kubernetes version pin.
- [ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/) — Non-confidential configuration, 1 MiB limit, key rules, consumption modes, immutability, and volume/env/`subPath` update mechanics.
- [Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/) — Secret semantics, base64 vs encryption, built-in types, static Pod restrictions, and size limits.
- [Configure a Pod to Use a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/) — `--from-env-file`, `envFrom`, optional keys, and mount directory hiding.
- [Distribute Credentials Securely Using Secrets](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/) — Imperative creation, shell quoting, and POSIX `defaultMode`.
- [Good practices for Kubernetes Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/security/secrets-good-practices/) — Encryption at rest, least-privilege RBAC, container scoping, and external secret stores.
- [Encrypting Confidential Data at Rest](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/encrypt-data/) — HA provider rollout, key rotation, and rewriting existing Secrets.
- [RBAC Good Practices](https://v1-37.docs.kubernetes.io/docs/concepts/security/rbac-good-practices/) — Secret `list`/`watch` and workload-creation exposure.
- [Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/) and [Downward API](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/downward-api/) — All six projected sources in v1.37, `secret.name`, and per-item `mode`. <!-- exam-version-literal: example 1.37 -->
- [Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/) and [Volume Types](https://v1-37.docs.kubernetes.io/docs/reference/storage/volume-types/) — `subPath`, read-only mounts, and Linux `tmpfs`.
- [Swap Memory Management](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/swap-memory-management/#memory-backed-volumes) and [Windows Node Security](https://v1-37.docs.kubernetes.io/docs/concepts/security/windows-security/#protection-for-secret-data-on-nodes) — `tmpfs` `noswap` and Windows clear-text storage caveats.
- [ConfigMap API v1](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/config-map-v1/), [Secret API v1](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/secret-v1/), and [Pod API v1](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/pod-v1/#ConfigMapVolumeSource) — Immutability metadata rules, RFC 4648 base64, and missing `items.key` behavior.
- [kubectl create configmap](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_configmap/) and [kubectl create secret tls](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_secret_tls/) — CLI creation flags.
- Kubernetes `v1.37.0` source: [create_configmap.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_configmap.go#L296-L371), [validation.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apimachinery/pkg/util/validation/validation.go#L405-L420), [kubelet_pods.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L795-L944), and [atomic_writer.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/util/atomic_writer.go#L50-L267).
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — Pinned Kubernetes 1.37 node image digest. <!-- exam-version-literal: example 1.37 -->

## Next Module

Continue with [Module 2.8: Scheduler & Pod Lifecycle Theory](../module-2.8-scheduler-lifecycle-theory/) to study how the scheduler places Pods and how kubelet drives Pod lifecycle states before moving on to [Module 2.9: Workload Autoscaling](../module-2.9-autoscaling/) and the [Part 2 Cumulative Quiz](../part2-cumulative-quiz/).
