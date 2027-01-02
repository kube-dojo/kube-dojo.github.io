---
revision_pending: false
title: "Module 4.1: ConfigMaps"
slug: k8s/ckad/part4-environment/module-4.1-configmaps
sidebar:
  order: 1
lab:
  id: ckad-4.1-configmaps
  url: https://killercoda.com/kubedojo/scenario/ckad-4.1-configmaps
  duration: "30 min"
  difficulty: intermediate
  environment: kubernetes
---

> **Complexity**: `[MEDIUM]` - Application configuration, environment injection, and live-update mechanics
>
> **Time to Complete**: 35-45 minutes
>
> **Prerequisites**: [Module 2.1 (Deployments)](../../part2-deployment/module-2.1-deployments/) and basic shell environment variables
>
> **Exam environment**: Kubernetes {{exam-version ckad}}.

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Create** ConfigMaps from literals, files, directories, env files, and YAML manifests, and predict the exact keys produced.
- **Consume** ConfigMaps in Pods through `env`, `envFrom`, volume mounts, `items`, `subPath`, and `projected` volumes.
- **Predict** which consumers pick up a live ConfigMap edit automatically and which require new containers or a Deployment rollout.
- **Diagnose** missing ConfigMaps, missing keys, directory masking, and `immutable: true` rejections from Pod status and events.

---

## Why This Module Matters

Suppose your team deploys one web application image across development, staging, and production. During a rushed release, someone bakes the staging database hostname into the image. Production starts pointing at staging, rolling back the image breaks staging, and every configuration tweak now forces a rebuild.

A **ConfigMap** separates non-confidential runtime settings from the container image ([ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/)). You build one image and let each namespace supply its own settings—log levels, feature flags, or `.conf` files—when the Pod starts.

**Security warning:** ConfigMaps are not for passwords, API tokens, or private keys. Anyone with permission to read ConfigMaps in the namespace sees their values in plain text; put confidential data in [Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/) or an external secret store instead.

---

## 1. What a ConfigMap Is and How to Create One

A ConfigMap is a namespaced `v1` API object that stores key-value pairs. Unlike Deployments or Services, it has no `spec` and no `status`—only `data` (UTF-8 strings) and `binaryData` (base64-encoded bytes):

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-config
data:
  APP_MODE: production
  LOG_LEVEL: info
  app.properties: |
    database.host=db.example.com
    database.port=5432
```

Four API rules govern every ConfigMap ([Core API validation, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go)): <!-- exam-version-literal: example 1.37 -->

- **Size limit:** all values across `data` and `binaryData` combined cannot exceed **1 MiB**. Large datasets or static assets belong in images, object storage, or PersistentVolumes.
- **Key names:** letters, digits, `-`, `_`, and `.`, up to 253 characters, and never `.`, `..`, or starting with `..`.
- **No duplicate keys:** a key cannot appear in both `data` and `binaryData`, and passing duplicate keys to `kubectl create configmap` fails without creating the object.
- **Namespace boundary:** a Pod can only reference ConfigMaps in its **own** namespace. You can safely reuse the name `app-config` in both `staging` and `production`.

### Four Imperative Ways to Create ConfigMaps

On the CKAD exam, `kubectl create configmap` is the fastest way to create a ConfigMap or print starter YAML with `--dry-run=client -o yaml` (which prints the manifest without creating the object). Each input flag maps keys differently ([kubectl create configmap](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_configmap/)):

```bash
# 1. Literals: splits each argument at the first '='
kubectl create configmap app-literals \
  --from-literal=APP_MODE=production \
  --from-literal=CALLBACK_URL=https://example.com/?a=b

# 2. Single file (key = filename) or renamed key (KEY=FILE)
kubectl create configmap app-file --from-file=app.properties
kubectl create configmap app-renamed --from-file=config.properties=app.properties

# 3. Directory: every regular file becomes one key (subdirectories and symlinks are skipped)
kubectl create configmap app-dir --from-file=./config-dir/

# 4. Env file: each KEY=VALUE line becomes its own key
kubectl create configmap app-env --from-env-file=app.env
```

Watch three subtle behaviors in `kubectl` ([create_configmap.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_configmap.go) and [env_file.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/util/env_file.go)):

- **`--from-file` vs `--from-env-file`:** `--from-file=app.env` stores the entire file under one key named `app.env`. `--from-env-file=app.env` parses each line into a separate key, skips blank lines and `#` comments, **keeps quotation marks literally** (`GREETING="hello"` stores `"hello"` with quotes), and reads the local shell environment if a line has no `=`.
- **No mixing `--from-env-file`:** you can repeat `--from-env-file` multiple times, but you cannot combine it with `--from-file` or `--from-literal` in the same command.
- **Directories and non-UTF-8 files:** a directory cannot take a custom key name (`KEY=DIR` is rejected), and any file whose bytes are not valid UTF-8 is automatically placed under `binaryData` instead of `data`.

---

## 2. Passing ConfigMaps Into Pods

Creating a ConfigMap only stores it in etcd. A Pod consumes it either as **environment variables** or as **read-only mounted files**.

```mermaid
flowchart LR
    CM["ConfigMap\napp-config\nAPP_MODE, app.properties"]
    CM -->|"env / envFrom\n(read at container start)"| ENV["Process Environment\nstatic until new container"]
    CM -->|"volume mount\n(atomic ..data symlink)"| VOL["/etc/config/\nupdates on kubelet sync"]
    CM -->|"volume mount + subPath\n(single file bind)"| SUB["/etc/nginx/conf.d/custom.conf\nno masking, no live update"]
    classDef k8s fill:#326ce5,stroke:#fff,stroke-width:2px,color:#fff;
    class CM k8s;
```

### 2.1 Environment Variables (`env`, `envFrom`, and `kubectl set env`)

Use `valueFrom.configMapKeyRef` to inject one key under a chosen variable name, or `envFrom` to import every key in `data` at once (with an optional `prefix` to avoid collisions). When both define the same name, explicit `env` entries override `envFrom` ([kubelet_pods.go, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go)). <!-- exam-version-literal: example 1.37 --> Note that `env` and `envFrom` read **only `data`**, never `binaryData`.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: app
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ["sleep", "3600"]
    envFrom:
    - configMapRef:
        name: app-config
    - prefix: CFG_
      configMapRef:
        name: extra-config
        optional: true
    env:
    - name: APP_MODE
      value: override          # Overrides APP_MODE from envFrom
    - name: LEVEL
      valueFrom:
        configMapKeyRef:
          name: app-config
          key: LOG_LEVEL
```

**Kubernetes {{exam-version ckad}} key-name behavior:** older tutorials claim `envFrom` skips keys containing dots such as `app.properties` with an `InvalidEnvironmentVariableNames` event. That stopped in Kubernetes 1.30, and `RelaxedEnvironmentVariableValidation` has been GA and always on since Kubernetes 1.34 ([kube_features.go, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go)). <!-- exam-version-literal: historical 1.30 1.34 --> <!-- exam-version-literal: example 1.37 --> On Kubernetes {{exam-version ckad}}, `envFrom` imports every `data` key verbatim—including `app.properties`. A POSIX shell cannot expand `$app.properties`, so inspect such variables with `printenv app.properties`.

By contrast, `kubectl set env deployment/web --from=configmap/app-config` writes explicit `configMapKeyRef` entries into the Deployment and renames keys to uppercase with `_` replacing non-alphanumeric characters (printing a warning such as `key app.properties transferred to APP_PROPERTIES`) ([kubectl set env](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_env/)).

### 2.2 Volume Files, `items`, `subPath`, and `projected` Volumes

Mount a ConfigMap as a volume when an application reads configuration files or needs live updates ([Volumes: configMap](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#configmap)). Every key becomes a read-only file with mode `0644` by default (customizable via `defaultMode` on the volume or `mode` per item).

**Directory masking warning:** mounting a volume at a directory such as `/etc/nginx/conf.d` hides every file already in that directory inside the container image.

Two fields control exactly what appears on disk:

- **`items`:** picks a subset of keys and optionally renames them (for example, projecting key `app.properties` as `application.properties`).
- **`subPath`:** mounts a single key at a file path without hiding sibling files in that directory ([Using subPath](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#using-subpath))—at the cost of losing live updates.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: web
spec:
  containers:
  - name: nginx
    image: nginx:1.30
    volumeMounts:
    - name: all-config
      mountPath: /etc/app-config           # Full mount: live updates, hides existing dir files
    - name: nginx-extra
      mountPath: /etc/nginx/conf.d/custom.conf
      subPath: custom.conf                 # Single file: keeps default.conf, no live updates
  volumes:
  - name: all-config
    configMap:
      name: app-config
      defaultMode: 0440
      items:
      - key: app.properties
        path: application.properties
  - name: nginx-extra
    configMap:
      name: nginx-config
```

When a container expects files from a ConfigMap and a Secret in the **same** directory, combine them in a single [`projected` volume](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/) instead of mounting two volumes over the same path:

```yaml
volumes:
- name: app-inputs
  projected:
    sources:
    - configMap:
        name: app-config
        items:
        - key: app.properties
          path: application.properties
    - secret:
        name: app-credentials
```

---

## 3. Updates, Rollouts, and Immutable ConfigMaps

**Pause and predict:** a Deployment reads key `message` from `live-config` in three places inside the same container: as an environment variable `MESSAGE`, in a full volume at `/etc/live/message`, and as a `subPath` mount at `/etc/pinned/message`. You patch `message` from `v1` to `v2`. Two minutes later, what value does the running container see in each of the three places?

<details>
<summary>Check your prediction</summary>

`MESSAGE` is still `v1`, `/etc/pinned/message` (`subPath`) is still `v1`, and `/etc/live/message` (full volume) is now `v2`. Environment variables are resolved only at container creation, and `subPath` binds to the file present when the container started. Only full ConfigMap volumes and non-`subPath` projected volumes follow updates in place.

</details>

| Consumption Method | Follows Live ConfigMap Edits? | How to Apply New Values |
| --- | --- | --- |
| `env` / `envFrom` | No | Restart container or roll Deployment (`kubectl rollout restart`) |
| Full or `projected` volume | Yes, automatically | Wait for kubelet sync (and ensure the app rereads the file) |
| Volume with `subPath` | No | Restart container or roll Deployment (`kubectl rollout restart`) |

### How Volume Updates Work

On every periodic Pod sync (`syncFrequency`, **1 minute** by default), kubelet checks mounted ConfigMaps through its local cache (`configMapAndSecretChangeDetectionStrategy`, defaulting to `Watch`) ([Kubelet defaults, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go)). <!-- exam-version-literal: example 1.37 --> When data changes, kubelet writes the new files into a hidden timestamped directory and atomically flips a `..data` symlink to point to it ([atomic_writer.go, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/util/atomic_writer.go)). <!-- exam-version-literal: example 1.37 --> Readers never see a half-written file, and that symlink swap is why a `subPath` bind mount stays pinned to the old file.

Even when the file changes on disk, Kubernetes cannot force a process to reload it. If your app reads config only once at startup—or uses `env`, `envFrom`, or `subPath`—roll the Deployment:

```bash
kubectl rollout restart deployment/NAME
kubectl rollout status deployment/NAME
```

`kubectl rollout restart` writes the `kubectl.kubernetes.io/restartedAt` annotation on the Pod template, triggering a normal rolling update ([kubectl rollout restart](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_restart/)). It refuses if the Deployment is paused.

### Immutable ConfigMaps

Setting `immutable: true` (GA since Kubernetes 1.21) locks `data`, `binaryData`, and `immutable` itself for the rest of the object's life ([Immutable ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#configmap-immutable)). <!-- exam-version-literal: historical 1.21 --> Metadata such as labels and annotations can still change, and the object can still be deleted.

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: release-config-v1
immutable: true
data:
  FEATURE_X: "off"
```

Immutability prevents accidental live edits from rippling into running Pods and lets kubelet close its watches on those ConfigMaps, reducing API server load. To release new settings, create a new object (`release-config-v2`) and update the Deployment to reference it—which also gives you clean rollout history and instant rollback.

---

## 4. Diagnosing ConfigMap Failures

When a Pod fails to start or sees the wrong setting, separate **missing object/key errors** from **stale or masked reads**:

| Reference Type | What Is Missing | Observed Symptom |
| --- | --- | --- |
| `env` (`configMapKeyRef`) or `envFrom` | The ConfigMap | Container waiting in `CreateContainerConfigError`: `configmap "<name>" not found` |
| `env` (`configMapKeyRef`) | The key | Container waiting in `CreateContainerConfigError`: `couldn't find key <key> in ConfigMap <ns>/<name>` |
| ConfigMap volume | The ConfigMap | Pod stays `Pending` (`ContainerCreating`); `FailedMount` event names the missing ConfigMap |
| ConfigMap volume with `items` | A listed key | Pod stays `Pending` (`ContainerCreating`); `FailedMount` event says `configmap references non-existent config key: <key>` |
| Any of the above with `optional: true` | Object or key | Container starts; variable is absent, volume is empty, or missing `items` key is omitted |

Only mark a reference `optional: true` when your application genuinely has a safe default. Putting `optional: true` on a required setting hides typos until runtime.

Inspect failures in four plain commands:

```bash
# 1. Check Pod status (CreateContainerConfigError vs ContainerCreating vs Running)
kubectl get pods

# 2. Read the exact waiting message or FailedMount event
kubectl describe pod POD_NAME

# 3. Verify the ConfigMap exists in the SAME namespace with the exact key names
kubectl get configmap CM_NAME -o yaml

# 4. Verify what the running container actually received
kubectl exec POD_NAME -- printenv
kubectl exec POD_NAME -- ls -la /etc/config
```

Note that if a Pod is stuck waiting on a missing ConfigMap, creating that ConfigMap in the Pod's namespace lets kubelet recover and start the container on its next retry—you do not need to recreate the Pod.

---

## Choosing the Right Pattern

| Situation | Use | Watch Out For |
| --- | --- | --- |
| Simple scalar settings read at startup | `env` or `envFrom` | Needs a container restart or Deployment rollout to pick up edits; `binaryData` is ignored |
| Application reads a config directory and reloads files | Full ConfigMap volume mount | Hides existing image files at `mountPath`; files are read-only (`0644` default) |
| Inject one file into an existing image directory | Volume mount with `subPath` | Never updates live; plan a Deployment rollout for changes |
| Config file and Secret file needed in the same directory | `projected` volume | Follows the same update rules (live unless `subPath`) |
| Production releases with rollback and lower API watch load | `immutable: true` with versioned names (`app-config-v2`) | Edits to `data` are rejected; update the Deployment reference to roll out |

---

## Quiz

<details>
<summary>1. A Deployment reads <code>LOG_LEVEL</code> from ConfigMap <code>app-config</code> via <code>envFrom</code>. You patch <code>LOG_LEVEL</code> to <code>debug</code> and wait five minutes, but running Pods still log at <code>info</code>. Why, and what fixes it?</summary>

`envFrom` resolves environment variables only when a container starts; kubelet never mutates the environment of a running process. Run `kubectl rollout restart deployment/NAME` so new Pods start with the updated value.

</details>

<details>
<summary>2. You create a ConfigMap with <code>kubectl create configmap cfg --from-env-file=app.env</code> where <code>app.env</code> contains <code>GREETING="hello world"</code>. What exact value is stored under <code>GREETING</code>, and what happens if you also pass <code>--from-literal=MODE=prod</code> in the same command?</summary>

`GREETING` is stored literally as `"hello world"` including the quotation marks. Combining `--from-env-file` with `--from-literal` (or `--from-file`) fails immediately with `from-env-file cannot be combined with from-file or from-literal`.

</details>

<details>
<summary>3. An Nginx container needs one extra file at <code>/etc/nginx/conf.d/custom.conf</code> without losing the image's built-in <code>default.conf</code>. What happens if you mount the ConfigMap at <code>/etc/nginx/conf.d</code> directly, and how should you mount it instead?</summary>

Mounting the volume directly at `/etc/nginx/conf.d` hides `default.conf` and every other file from the image in that directory. Mount it at `/etc/nginx/conf.d/custom.conf` with `subPath: custom.conf` instead, and remember that changes to the ConfigMap will require a Pod restart to take effect.

</details>

<details>
<summary>4. Pod <code>api</code> is stuck in <code>CreateContainerConfigError</code> while Pod <code>worker</code> stays in <code>ContainerCreating</code>. Both reference a ConfigMap that does not exist yet. Why do their statuses differ?</summary>

`api` references the missing ConfigMap in `env` or `envFrom`, which fails when kubelet builds the container environment (`CreateContainerConfigError`). `worker` mounts the missing ConfigMap as a volume, which fails during volume setup and records `FailedMount` events while the Pod remains `Pending` / `ContainerCreating`.

</details>

<details>
<summary>5. You set <code>immutable: true</code> on <code>release-config-v1</code> and later need to fix a typo in one value. Can you patch <code>immutable</code> back to <code>false</code>, edit the key, and re-lock it?</summary>

No. Once `immutable: true` is set, the API server rejects changes to `data`, `binaryData`, and `immutable` itself. Create a new ConfigMap (`release-config-v2`) with the fixed value and update the workload to reference it.

</details>

---

## Hands-On Exercise

Practice creating, injecting, updating, debugging, and locking ConfigMaps in a disposable Kubernetes 1.37 `kind` cluster using plain `kubectl`. <!-- exam-version-literal: example 1.37 --> Try each task before opening **Solution**, then run **Check** and compare with the expected output.

### Setup

You need Docker, `kind`, and `kubectl` installed locally. Run Setup in one terminal:

```bash
kind get clusters
mkdir -p "$HOME/kubedojo-ckad41"
export KUBECONFIG="$HOME/kubedojo-ckad41.yaml"
kind create cluster --name kubedojo-ckad41 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

Stop if `kind get clusters` already lists `kubedojo-ckad41`; run [Cleanup](#cleanup) only to discard a previous run of this lesson. In any other terminal, run the `export KUBECONFIG=...` line first.

### Task 1: Create ConfigMaps From Literals, a File, and an Env File

**Goal:** Create three ConfigMaps:
1. `literal-config` with `APP_COLOR=blue` and `APP_MODE=staging`.
2. `file-config` from `$HOME/kubedojo-ckad41/app.properties` containing `database.host=db.internal` and `database.port=5432`.
3. `env-config` using `--from-env-file` on `$HOME/kubedojo-ckad41/app.env` containing a `# comment`, `ENV_NAME=lab`, and `GREETING="hello world"`.

<details>
<summary>Hint</summary>

Write the two small input files inside `$HOME/kubedojo-ckad41/` first, then run `kubectl create configmap` with `--from-literal`, `--from-file`, and `--from-env-file`.

</details>

<details>
<summary>Solution</summary>

```bash
cat <<'EOF' > "$HOME/kubedojo-ckad41/app-solution.properties"
database.host=db.internal
database.port=5432
EOF

cat <<'EOF' > "$HOME/kubedojo-ckad41/app-solution.env"
# Comment lines are skipped
ENV_NAME=lab
GREETING="hello world"
EOF

kubectl create configmap literal-config --from-literal=APP_COLOR=blue --from-literal=APP_MODE=staging
kubectl create configmap file-config --from-file=app.properties="$HOME/kubedojo-ckad41/app-solution.properties"
kubectl create configmap env-config --from-env-file="$HOME/kubedojo-ckad41/app-solution.env"
```

</details>

**Check:** Inspect the stored `data` of all three ConfigMaps:

```bash
kubectl get configmap literal-config file-config env-config -o yaml
```

Expected output: `literal-config` has keys `APP_COLOR: blue` and `APP_MODE: staging`; `file-config` has one key `app.properties` holding both `database.*` lines; `env-config` has keys `ENV_NAME: lab` and `GREETING: '"hello world"'` (quotes preserved) with no comment key. A wrong result has a single key `app.env` on `env-config` (used `--from-file` instead of `--from-env-file`) or strips quotes from `GREETING`.

### Task 2: Inject Environment Variables and Compare `envFrom` With `kubectl set env`

**Goal:** Create a `busybox:1.36` Pod named `env-pod` (`sleep 3600`) that imports `literal-config` with `envFrom`, imports `file-config` with `envFrom` and prefix `CFG_`, overrides `APP_MODE` to `override` in explicit `env`, and maps `APP_COLOR` to `COLOR`. Then create a `busybox:1.36` Deployment named `setenv-demo` (`sleep 3600`) and wire `file-config` into it with `kubectl set env`.

<details>
<summary>Hint</summary>

Put `envFrom` and `env` on the `env-pod` container spec, then run `kubectl create deployment setenv-demo ...` and `kubectl set env deployment/setenv-demo --from=configmap/file-config`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: env-pod
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ["sleep", "3600"]
    envFrom:
    - configMapRef:
        name: literal-config
    - prefix: CFG_
      configMapRef:
        name: file-config
    env:
    - name: APP_MODE
      value: override
    - name: COLOR
      valueFrom:
        configMapKeyRef:
          name: literal-config
          key: APP_COLOR
EOF
kubectl wait --for=condition=Ready pod/env-pod --timeout=120s
kubectl create deployment setenv-demo --image=busybox:1.36 -- sleep 3600
kubectl set env deployment/setenv-demo --from=configmap/file-config
```

</details>

**Check:** Compare the process environment inside `env-pod` with the `env` entries `kubectl set env` wrote on `setenv-demo`:

```bash
kubectl exec env-pod -- printenv APP_COLOR APP_MODE COLOR
kubectl exec env-pod -- printenv CFG_app.properties
kubectl get deployment setenv-demo -o jsonpath='{range .spec.template.spec.containers[0].env[*]}{.name}{" <- "}{.valueFrom.configMapKeyRef.key}{"\n"}{end}'
```

Expected output: the first `printenv` prints `blue`, `override`, `blue` (explicit `env` won over `envFrom`); the second prints both `database.*` lines (Kubernetes {{exam-version ckad}} kept `CFG_app.properties` verbatim); the last line prints `APP_PROPERTIES <- app.properties` (showing `kubectl set env` renamed the key). A wrong result prints `staging` for `APP_MODE` or fails to find `CFG_app.properties`.

### Task 3: Watch Live Updates Across `env`, Volume Mount, and `subPath`

**Goal:** Create ConfigMap `live-config` with `message=v1`, and a 1-replica `busybox:1.36` Deployment named `live` that reads `message` three ways: as env var `MESSAGE`, mounted as a full volume at `/etc/live` with `defaultMode: 0440`, and mounted with `subPath: message` at `/etc/pinned/message`. Patch `message` to `v2`, observe which view updates automatically, then restart the Deployment so all three match.

<details>
<summary>Hint</summary>

Mount the same `live` volume twice on the container—once at `/etc/live` and once at `/etc/pinned/message` with `subPath: message`. After patching, wait up to ~90 seconds for `/etc/live/message` to change, then run `kubectl rollout restart deployment/live`.

</details>

#### Step A: Deploy and inspect initial values

<details>
<summary>Solution</summary>

```bash
kubectl create configmap live-config --from-literal=message=v1
kubectl apply -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: live
spec:
  replicas: 1
  selector:
    matchLabels:
      app: live
  template:
    metadata:
      labels:
        app: live
    spec:
      containers:
      - name: app
        image: busybox:1.36
        command: ["sleep", "3600"]
        env:
        - name: MESSAGE
          valueFrom:
            configMapKeyRef:
              name: live-config
              key: message
        volumeMounts:
        - name: live
          mountPath: /etc/live
        - name: live
          mountPath: /etc/pinned/message
          subPath: message
      volumes:
      - name: live
        configMap:
          name: live-config
          defaultMode: 0440
EOF
kubectl rollout status deployment/live --timeout=120s
```

</details>

**Check:** Read all three views and inspect the `..data` symlink and file permissions:

```bash
kubectl exec deploy/live -- sh -c 'echo "env=$MESSAGE volume=$(cat /etc/live/message) subPath=$(cat /etc/pinned/message)"'
kubectl exec deploy/live -- ls -la /etc/live
kubectl exec deploy/live -- stat -L -c '%a %n' /etc/live/message
```

Expected output: `env=v1 volume=v1 subPath=v1`; `ls -la /etc/live` shows `message -> ..data/message` and `..data -> ..20...`; `stat` prints `440 /etc/live/message`. A wrong result shows mode `644` (missing `defaultMode: 0440`) or an empty `env=`.

#### Step B: Patch to `v2` and observe what updates

<details>
<summary>Solution</summary>

```bash
kubectl patch configmap live-config --type merge -p '{"data":{"message":"v2"}}'
```

</details>

**Check:** Wait up to about 90 seconds (one kubelet sync period) until `/etc/live/message` shows `v2`, then read all three views:

```bash
kubectl exec deploy/live -- sh -c 'echo "env=$MESSAGE volume=$(cat /etc/live/message) subPath=$(cat /etc/pinned/message)"'
```

Expected output: `env=v1 volume=v2 subPath=v1`—only the full volume followed the edit. A wrong result still shows `volume=v1` (wait a little longer for kubelet sync, or verify `kubectl get cm live-config -o yaml` actually holds `v2`).

#### Step C: Roll the Deployment so all three match `v2`

<details>
<summary>Solution</summary>

```bash
kubectl rollout restart deployment/live
kubectl rollout status deployment/live --timeout=120s
```

</details>

**Check:** Read all three views from the new Pod (if `exec` briefly hits a terminating Pod, run once more after the old Pod disappears):

```bash
kubectl exec deploy/live -- sh -c 'echo "env=$MESSAGE volume=$(cat /etc/live/message) subPath=$(cat /etc/pinned/message)"'
```

Expected output: `env=v2 volume=v2 subPath=v2`. A wrong result still prints `env=v1` or `subPath=v1` because the old Pod has not been replaced yet.

### Task 4: Diagnose Missing References and Recover Without Recreating the Pod

**Goal:** Create four `busybox:1.36` Pods (`sleep 3600`):
- `missing-cm`: `envFrom` referencing nonexistent `absent-config`.
- `missing-key`: `env` `configMapKeyRef` referencing nonexistent key `NOPE` in `literal-config`.
- `missing-item`: ConfigMap volume for `literal-config` with `items` naming nonexistent key `nope` at path `nope.conf`.
- `optional-refs`: same missing `absent-config` and `NOPE` references, both with `optional: true`.

Inspect their statuses, then create `absent-config` (`NOW=present`) and watch `missing-cm` become Ready.

<details>
<summary>Hint</summary>

Apply all four Pods in one manifest, inspect `get pods` and `describe pod`, then run `kubectl create configmap absent-config --from-literal=NOW=present`.

</details>

#### Step A: Create and inspect the four Pods

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: missing-cm
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ["sleep", "3600"]
    envFrom:
    - configMapRef:
        name: absent-config
---
apiVersion: v1
kind: Pod
metadata:
  name: missing-key
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ["sleep", "3600"]
    env:
    - name: NOPE
      valueFrom:
        configMapKeyRef:
          name: literal-config
          key: NOPE
---
apiVersion: v1
kind: Pod
metadata:
  name: missing-item
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ["sleep", "3600"]
    volumeMounts:
    - name: cfg
      mountPath: /etc/cfg
  volumes:
  - name: cfg
    configMap:
      name: literal-config
      items:
      - key: nope
        path: nope.conf
---
apiVersion: v1
kind: Pod
metadata:
  name: optional-refs
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ["sleep", "3600"]
    envFrom:
    - configMapRef:
        name: absent-config
        optional: true
    env:
    - name: NOPE
      valueFrom:
        configMapKeyRef:
          name: literal-config
          key: NOPE
          optional: true
EOF
kubectl wait --for=condition=Ready pod/optional-refs --timeout=120s
```

</details>

**Check:** Wait a few seconds for kubelet to report statuses, then inspect all four Pods and `missing-item`'s mount event:

```bash
kubectl get pods missing-cm missing-key missing-item optional-refs
kubectl describe pod missing-key
kubectl get events --field-selector involvedObject.name=missing-item,reason=FailedMount
```

Expected output: `missing-cm` and `missing-key` show `CreateContainerConfigError`, `missing-item` stays `ContainerCreating` with a `FailedMount` event mentioning `non-existent config key: nope`, and `optional-refs` is `1/1 Running`. A wrong result shows `missing-cm` or `missing-key` as `Running` (likely marked `optional: true` by mistake).

#### Step B: Fix `missing-cm` by creating `absent-config`

<details>
<summary>Solution</summary>

```bash
kubectl create configmap absent-config --from-literal=NOW=present
kubectl wait --for=condition=Ready pod/missing-cm --timeout=120s
```

</details>

**Check:** Verify `missing-cm` is Running and reads `NOW`:

```bash
kubectl get pod missing-cm
kubectl exec missing-cm -- printenv NOW
```

Expected output: `missing-cm` shows `1/1 Running` and `printenv NOW` prints `present`. A wrong result stays in `CreateContainerConfigError` because the ConfigMap name or namespace does not match `absent-config`.

### Task 5: Lock Configuration With `immutable: true`

**Goal:** Create an immutable ConfigMap `release-config-v1` with `FEATURE_X: "off"`, confirm that patching its `data` is rejected while adding label `release=v1` succeeds, then create `release-config-v2` with `FEATURE_X: "on"`.

<details>
<summary>Hint</summary>

Set `immutable: true` at the top level of the ConfigMap YAML (beside `metadata` and `data`), then test `kubectl patch` and `kubectl label`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: ConfigMap
metadata:
  name: release-config-v1
immutable: true
data:
  FEATURE_X: "off"
EOF
kubectl label configmap release-config-v1 release=v1
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: ConfigMap
metadata:
  name: release-config-v2
immutable: true
data:
  FEATURE_X: "on"
EOF
```

</details>

**Check:** Confirm the API server refuses a `data` patch on `release-config-v1` and inspect both objects:

```bash
kubectl patch configmap release-config-v1 --type merge -p '{"data":{"FEATURE_X":"on"}}'
kubectl get configmap release-config-v1 release-config-v2 --show-labels
```

Expected output: `kubectl patch` fails with `Forbidden: field is immutable when \`immutable\` is set`; `get configmap` lists `release-config-v1` with label `release=v1` and `release-config-v2`. A wrong result lets the `patch` succeed (forgot `immutable: true`).

### Challenge: Add One Nginx Config File Without Hiding `default.conf`

**Goal:** Create ConfigMap `nginx-custom` with key `custom.conf` holding `# custom nginx config`, then start an `nginx:1.30` Pod named `nginx-subpath` that mounts `custom.conf` at `/etc/nginx/conf.d/custom.conf` without hiding the image's existing `/etc/nginx/conf.d/default.conf`.

<details>
<summary>Hint</summary>

Use `subPath: custom.conf` on the `volumeMounts` entry so only that single file is mounted into `/etc/nginx/conf.d/`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create configmap nginx-custom --from-literal=custom.conf='# custom nginx config'
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: nginx-subpath
spec:
  containers:
  - name: nginx
    image: nginx:1.30
    volumeMounts:
    - name: cfg
      mountPath: /etc/nginx/conf.d/custom.conf
      subPath: custom.conf
  volumes:
  - name: cfg
    configMap:
      name: nginx-custom
EOF
kubectl wait --for=condition=Ready pod/nginx-subpath --timeout=120s
```

</details>

**Check:** Confirm both `default.conf` and `custom.conf` exist inside `/etc/nginx/conf.d`:

```bash
kubectl exec nginx-subpath -- ls /etc/nginx/conf.d
kubectl exec nginx-subpath -- cat /etc/nginx/conf.d/custom.conf
```

Expected output: `ls` lists both `custom.conf` and `default.conf`, and `cat` prints `# custom nginx config`. A wrong result lists only `custom.conf` (mounted the directory without `subPath`, masking `default.conf`).

### Cleanup

```bash
kind delete cluster --name kubedojo-ckad41
rm -f "$HOME/kubedojo-ckad41.yaml"
```

Your files in `$HOME/kubedojo-ckad41` stay untouched so none of your own notes or drafts are lost; remove that folder yourself once you no longer need it. Close this terminal.

---

## Sources

- [ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/)
- [Configure a Pod to Use a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/)
- [Volumes: configMap and subPath](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/)
- [Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/)
- [Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/)
- [kubectl create configmap](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_configmap/)
- [kubectl set env](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_env/)
- [kubectl rollout restart](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_restart/)
- [Kubernetes v1.37.0 source: create_configmap.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_configmap.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: env_file.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/util/env_file.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: kubelet_pods.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: validation.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: atomic_writer.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/util/atomic_writer.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: kubelet defaults.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go) <!-- exam-version-literal: example 1.37 -->

## Next Module

[Module 4.2: Secrets](../module-4.2-secrets/) - Store and inject sensitive configuration safely.
