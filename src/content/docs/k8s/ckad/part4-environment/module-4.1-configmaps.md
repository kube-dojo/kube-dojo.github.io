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

- **Create** ConfigMaps from literals, files, env files, and YAML manifests, and predict the exact keys produced.
- **Consume** ConfigMaps in Pods through `env`, `envFrom`, volume mounts, `items`, and `subPath`.
- **Predict** which consumers pick up a live ConfigMap edit automatically and which require new containers or a Deployment rollout.
- **Diagnose** missing ConfigMaps, missing keys, and directory masking from Pod status and events, and recognize API rejections on `immutable: true` ConfigMaps.

---

## Why This Module Matters

Suppose one running container reads the same ConfigMap key `message` in three ways: as an environment variable `MESSAGE`, as a file in a mounted ConfigMap directory (`/etc/live/message`), and as a single file mounted with `subPath` (`/etc/pinned/message`). You change `message` from `v1` to `v2`. After the node refreshes its volume, the directory file reads `v2`, while both the environment variable and the `subPath` file inside the very same container still read `v1`.

**Pause and predict before reading on:** why did only one of the three views change, and what would it take for all three—and an application that reads its config file once at startup—to use `v2`?

A **ConfigMap** keeps non-confidential runtime settings separate from your container image ([ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/)). You build one image and let each namespace supply its own log levels, feature flags, or config files—so knowing *how* those values enter a container and *when* they update is essential for both day-to-day operations and the CKAD exam.

**Security warning:** ConfigMaps are not for passwords, API tokens, or private keys. Anyone with permission to read ConfigMaps in the namespace sees their values in plain text; put confidential data in [Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/) or an external secret store instead.

---

## 1. What a ConfigMap Is and How to Create One

A ConfigMap is a namespaced `v1` API object with no `spec` or `status`. Alongside `metadata` and an optional `immutable` field, its values live in `data` (UTF-8 strings) and `binaryData` (base64-encoded bytes):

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
- **Namespace boundary for Pod references:** a Pod can only reference ConfigMaps in its **own** namespace (an authorized API client can still read ConfigMaps in other namespaces with `-n`). You can safely reuse the name `app-config` in both `staging` and `production`.

### How `kubectl create configmap` Maps Inputs to Keys

You can create ConfigMaps declaratively from YAML or imperatively with `kubectl create configmap` (adding `--dry-run=client -o yaml` prints starter YAML without creating the object). Each input flag maps keys differently ([kubectl create configmap](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_configmap/), [create_configmap.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_configmap.go), and [env_file.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/util/env_file.go)):

| Input Flag | How Keys and Values Map | Watch Out For |
| --- | --- | --- |
| `--from-literal=KEY=VAL` | Splits at the first `=` (`URL=https://x/?a=b` keeps `a=b` in the value). Repeatable. | All values are stored as strings. |
| `--from-file=PATH` or `KEY=PATH` | Whole file becomes one key (default = filename, or custom `KEY`). | Non-UTF-8 files are automatically placed under `binaryData`. |
| `--from-file=DIR/` | Every regular file directly inside `DIR/` becomes one key (reference only; not practiced below). | Subdirectories and symlinks are ignored; custom key `KEY=DIR/` is rejected; avoid directories with stray files. |
| `--from-env-file=PATH` | Each `KEY=VAL` line becomes its own key; skips blank lines and `#` comments. Repeatable. | **Keeps quotes literally** (`GREETING="hi"` stores `"hi"`). A line without `=` reads the local shell environment. Cannot be combined with `--from-file` or `--from-literal`. |

---

## 2. Passing ConfigMaps Into Pods

Authorized applications can also read ConfigMaps directly over the Kubernetes API, but in this module we practise the two Pod consumption methods: **environment variables** and **read-only mounted files**.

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

Use `valueFrom.configMapKeyRef` to inject one key under a chosen variable name, or `envFrom` to import every key in `data` at once (with an optional `prefix` to avoid collisions). When both define the same name, explicit `env` entries override `envFrom` ([kubelet_pods.go, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go)). <!-- exam-version-literal: example 1.37 --> Both `env` and `envFrom` read **only `data`**, never `binaryData`.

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

On Kubernetes {{exam-version ckad}}, `envFrom` imports every `data` key verbatim—including dotted keys such as `app.properties`. In a POSIX shell, `$app.properties` expands `$app` followed by the literal `.properties`, so inspect such variables directly with `printenv app.properties`.

By contrast, `kubectl set env deployment/NAME --from=configmap/CM` writes explicit `configMapKeyRef` entries into the Deployment and renames keys to uppercase with `_` replacing non-alphanumeric characters (printing a warning such as `key app.properties transferred to APP_PROPERTIES`) ([kubectl set env](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_env/) and [set_env.go, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/set/set_env.go#L203-L215)). <!-- exam-version-literal: example 1.37 -->

### 2.2 Volume Files, `items`, `subPath`, and `projected` Volumes

Mount a ConfigMap as a volume when an application reads configuration files or needs live updates ([Volumes: configMap](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#configmap)). Every key becomes a read-only file with mode `0644` by default (customizable via `defaultMode` on the volume or `mode` per item).

**Directory masking warning:** mounting a volume at a directory such as `/etc/nginx/conf.d` hides every file already in that directory inside the container image.

Two fields control exactly what appears on disk:

- **`items`:** picks a subset of keys and optionally maps them to new paths inside the volume (for example, projecting key `extra-server.conf` to path `custom.conf`).
- **`subPath`:** selects a **path inside the volume** and mounts that single file without hiding sibling files in the target directory ([Using subPath](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/#using-subpath))—at the cost of losing live updates. If `items` renamed a key inside the volume, `subPath` must match the renamed `path`, not the original ConfigMap key.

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
      mountPath: /etc/app-config              # Full mount: live updates, hides existing dir files
    - name: nginx-extra
      mountPath: /etc/nginx/conf.d/custom.conf
      subPath: custom.conf                    # Matches items[].path below; keeps default.conf, no live updates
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
      items:
      - key: extra-server.conf
        path: custom.conf
```

For reference (not practiced in the lab below), when a container needs files from a ConfigMap and a Secret in the **same** directory, combine them in a single [`projected` volume](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/) using `projected.sources` instead of mounting two volumes over one path.

---

## 3. Updates, Rollouts, and Immutable ConfigMaps

Now return to the three-readings puzzle from the top of the page. Once the kubelet refreshes the mounted volume in that same running container, here is what each view sees:

| Consumption Method | Follows Live ConfigMap Edits? | How to Apply New Values |
| --- | --- | --- |
| `env` / `envFrom` | No | New container or Deployment rollout (`kubectl rollout restart`) |
| Full or non-`subPath` `projected` volume | Yes, automatically | Wait for kubelet sync + cache propagation (and ensure the app rereads the file) |
| Volume with `subPath` | No | New container or Deployment rollout (`kubectl rollout restart`) |

### How Volume Updates Work

On every periodic Pod sync (`syncFrequency`, **1 minute** by default), kubelet checks mounted ConfigMaps through its local cache (`configMapAndSecretChangeDetectionStrategy`, defaulting to `Watch`) ([Kubelet defaults, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go#L76-L78)). <!-- exam-version-literal: example 1.37 --> Total propagation delay is therefore the sync period plus cache/watch delay, not a fixed guarantee ([Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#mounted-configmaps-are-updated-automatically)). When data changes, kubelet writes the new files into a hidden timestamped directory and atomically flips a `..data` symlink to point to it ([atomic_writer.go, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/util/atomic_writer.go)). <!-- exam-version-literal: example 1.37 --> Readers never see a half-written file, and that symlink swap is why a `subPath` bind mount stays pinned to the starting file.

Even after `/etc/live/message` changes on disk, Kubernetes cannot force a process to reload it. If the application reads its config only once at startup—or uses `env`, `envFrom`, or `subPath`—trigger a rollout with `kubectl rollout restart deployment/NAME` (practised in Task 3). That command writes `kubectl.kubernetes.io/restartedAt` on the Pod template, triggering the Deployment's configured [update strategy](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#strategy) (note: a `Recreate` strategy causes downtime; `rollout restart` also refuses if the Deployment is paused).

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

Immutability prevents accidental live edits from rippling into running Pods and lets kubelet close its watches on those ConfigMaps, reducing API server load. To release new settings, create a new object (`release-config-v2`) and update the Deployment to reference it. To roll back cleanly later, keep the old ConfigMap (`release-config-v1`) and a usable Deployment revision, wait for Pod replacement, and verify the restored value.

---

## 4. Diagnosing ConfigMap Failures

When a Pod fails to start or sees the wrong setting, inspect the exact waiting reason or event before concluding:

| Reference Type | What Is Missing | Observed Evidence |
| --- | --- | --- |
| `env` (`configMapKeyRef`) or `envFrom` | The ConfigMap | Container waiting in `CreateContainerConfigError`: `configmap "<name>" not found` |
| `env` (`configMapKeyRef`) | The key | Container waiting in `CreateContainerConfigError`: `couldn't find key <key> in ConfigMap <ns>/<name>` |
| ConfigMap volume | The ConfigMap | Pod stays `Pending` (`ContainerCreating`); confirm a `FailedMount` event naming the missing ConfigMap |
| ConfigMap volume with `items` | A listed key | Pod stays `Pending` (`ContainerCreating`); confirm a `FailedMount` event saying `configmap references non-existent config key: <key>` |
| Any of the above with `optional: true` | Object or key | Removes this startup failure cause; variable is absent, volume is empty, or missing `items` key is omitted |

Only mark a reference `optional: true` when your application genuinely has a safe default; otherwise you hide typos until runtime. Note that `ContainerCreating` alone never proves a bad ConfigMap (image pulls or other volumes can produce it too)—always read `kubectl describe pod` or `FailedMount` events naming the missing object or key. When you inspect a running container's environment, query the specific variable name with `printenv VAR_NAME` rather than dumping all variables with bare `printenv`, which can expose unrelated credentials in your terminal.

If a Pod is stuck waiting on a missing ConfigMap, creating that ConfigMap in the Pod's namespace lets kubelet recover and start the container on its next retry—you do not need to recreate the Pod.

---

## Choosing the Right Pattern

| Situation | Use | Watch Out For |
| --- | --- | --- |
| Simple scalar settings read at startup | `env` or `envFrom` | Needs a new container or rollout to pick up edits; `binaryData` is ignored |
| Application reads a config directory and reloads files | Full ConfigMap volume mount | Hides existing image files at `mountPath`; files are read-only (`0644` default) |
| Inject one file into an existing image directory | Volume mount with `subPath` | Never updates live; if `items` renamed a key, `subPath` matches `items[].path` |
| Config file and Secret file needed in the same directory | `projected` volume | Follows the same update rules (live unless `subPath`) |
| Production releases with rollback and lower API watch load | `immutable: true` with versioned names (`release-config-v2`) | API server rejects `data` edits directly; keep older ConfigMaps for rollback |

---

## Quiz

<details>
<summary>1. A Deployment reads <code>LOG_LEVEL</code> from ConfigMap <code>app-config</code> via <code>envFrom</code>. You patch <code>LOG_LEVEL</code> to <code>debug</code>, but running Pods still log at <code>info</code>. Why, and what fixes it?</summary>

`envFrom` resolves environment variables only when a container starts; kubelet never mutates the environment of a running process. Run `kubectl rollout restart deployment/NAME` (checking the Deployment's update strategy and that it is not paused) so new Pods start with the updated value.

</details>

<details>
<summary>2. You create a ConfigMap with <code>kubectl create configmap cfg --from-env-file=app.env</code> where <code>app.env</code> contains <code>GREETING="hello world"</code>. What exact value is stored under <code>GREETING</code>, and what happens if you also pass <code>--from-literal=MODE=prod</code> in the same command?</summary>

`GREETING` is stored literally as `"hello world"` including the quotation marks. Combining `--from-env-file` with `--from-literal` (or `--from-file`) fails immediately with `from-env-file cannot be combined with from-file or from-literal`.

</details>

<details>
<summary>3. You mount a ConfigMap as a full directory volume at <code>/etc/app</code>, edit a key, and verify inside the running container that <code>/etc/app/settings.conf</code> now shows the new value—yet the application still behaves as if the old value were active. Why, and would switching to <code>subPath</code> help?</summary>

The file reached the container, so Kubernetes already finished its part. The application likely read `/etc/app/settings.conf` once at startup and kept it in memory. Use the application's reload mechanism or roll the Deployment. Switching to `subPath` would not help—it would actually stop the file on disk from updating at all.

</details>

<details>
<summary>4. Pod <code>api</code> is stuck in <code>CreateContainerConfigError</code> while Pod <code>worker</code> stays in <code>ContainerCreating</code>. Both reference a ConfigMap that does not exist yet. How do you confirm the difference?</summary>

`api` references the missing ConfigMap in `env` or `envFrom`, so kubelet fails while building the container environment and records `configmap "..." not found` on `CreateContainerConfigError`. `worker` mounts the missing ConfigMap as a volume; `ContainerCreating` alone is not enough, so inspect `kubectl describe pod worker` or `FailedMount` events to confirm the mount failed because the ConfigMap is missing.

</details>

<details>
<summary>5. You set <code>immutable: true</code> on <code>release-config-v1</code> and later need to fix a typo in one value. Can you patch <code>immutable</code> back to <code>false</code>, edit the key, and re-lock it?</summary>

No. Once `immutable: true` is set, the API server directly rejects changes to `data`, `binaryData`, and `immutable` itself. Create a new ConfigMap (`release-config-v2`) with the fixed value and update the workload to reference it.

</details>

---

## Hands-On Exercise

Practice creating, injecting, updating, debugging, and locking ConfigMaps in a disposable Kubernetes 1.37 `kind` cluster using plain `kubectl`. <!-- exam-version-literal: example 1.37 --> Try each task before opening **Solution**, then run **Check** and compare with the expected output.

### Setup

You need local Docker, `kind`, and `kubectl`. Run Setup in one dedicated Bash terminal and keep that terminal and Docker connection unchanged for the whole exercise.

**Before running Setup:** stop if `kind get clusters` already lists `kubedojo-ckad41` or if `$HOME/kubedojo-ckad41` already exists (`mkdir` below will refuse to continue if that folder exists, protecting any earlier files). Stop immediately if any Setup command fails, and leave any existing cluster untouched.

```bash
kind get clusters
mkdir "$HOME/kubedojo-ckad41"
export KUBECONFIG="$HOME/kubedojo-ckad41/kubeconfig"
kind create cluster --name kubedojo-ckad41 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

Confirm the node is `Ready` before continuing. In any other terminal, run the `export KUBECONFIG="$HOME/kubedojo-ckad41/kubeconfig"` line first.

### Task 1: Create ConfigMaps From Literals, a File, and an Env File

**Goal:** Create three ConfigMaps:
1. `literal-config` with `APP_COLOR=blue` and `APP_MODE=staging`.
2. `file-config` from a file inside `$HOME/kubedojo-ckad41` containing `database.host=db.internal` and `database.port=5432`, stored under key `app.properties`.
3. `env-config` using `--from-env-file` on a file inside `$HOME/kubedojo-ckad41` containing a `# comment`, `ENV_NAME=lab`, and `GREETING="hello world"`.

<details>
<summary>Hint</summary>

Which flag stores a whole file under one key, and which parses each `KEY=VALUE` line into its own key? Write your files inside `$HOME/kubedojo-ckad41` (not your current working directory).

</details>

<details>
<summary>Solution</summary>

```bash
(set -C && cat <<'EOF' > "$HOME/kubedojo-ckad41/app-solution.properties"
database.host=db.internal
database.port=5432
EOF
)
(set -C && cat <<'EOF' > "$HOME/kubedojo-ckad41/app-solution.env"
# Comment lines are skipped
ENV_NAME=lab
GREETING="hello world"
EOF
)
kubectl create configmap literal-config --from-literal=APP_COLOR=blue --from-literal=APP_MODE=staging
kubectl create configmap file-config --from-file=app.properties="$HOME/kubedojo-ckad41/app-solution.properties"
kubectl create configmap env-config --from-env-file="$HOME/kubedojo-ckad41/app-solution.env"
```

</details>

**Check:** Inspect the stored `data` of all three ConfigMaps:

```bash
kubectl get configmap literal-config file-config env-config -o yaml
```

Expected output: `literal-config` has keys `APP_COLOR: blue` and `APP_MODE: staging`; `file-config` has one key `app.properties` holding both `database.*` lines; `env-config` has keys `ENV_NAME: lab` and `GREETING: '"hello world"'` (quotes preserved) with no comment key. A wrong result has a single key `app-solution.env` on `env-config` (used `--from-file` instead of `--from-env-file`) or strips quotes from `GREETING`.

### Task 2: Inject Environment Variables and Compare `envFrom` With `kubectl set env`

**Goal:** Create a `busybox:1.36` Pod named `env-pod` (`sleep 3600`) that imports `literal-config` with `envFrom`, imports `file-config` with `envFrom` and prefix `CFG_`, overrides `APP_MODE` to `override` in explicit `env`, and maps `APP_COLOR` to `COLOR`. Then create a `busybox:1.36` Deployment named `setenv-demo` (`sleep 3600`) and wire `file-config` into it with `kubectl set env`.

<details>
<summary>Hint</summary>

When both `envFrom` and `env` set `APP_MODE`, which wins? Compare what happens to the dotted key `app.properties` in `envFrom` versus `kubectl set env`.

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

**Check:** Compare the named environment variables inside `env-pod` with the `env` entries `kubectl set env` wrote on `setenv-demo`:

```bash
kubectl exec env-pod -- printenv APP_COLOR APP_MODE COLOR
kubectl exec env-pod -- printenv CFG_app.properties
kubectl get deployment setenv-demo -o jsonpath='{range .spec.template.spec.containers[0].env[*]}{.name}{" <- "}{.valueFrom.configMapKeyRef.key}{"\n"}{end}'
```

Expected output: the first `printenv` prints `blue`, `override`, `blue` (explicit `env` won over `envFrom`); the second prints both `database.*` lines (`envFrom` kept `CFG_app.properties` verbatim); the last line prints `APP_PROPERTIES <- app.properties` (`kubectl set env` renamed the key). A wrong result prints `staging` for `APP_MODE` or fails to find `CFG_app.properties`.

### Task 3: Watch Live Updates Across `env`, Volume Mount, and `subPath`

**Goal:** Create ConfigMap `live-config` with `message=v1`, and a 1-replica `busybox:1.36` Deployment named `live` that reads `message` three ways: as env var `MESSAGE`, mounted as a full volume at `/etc/live` with `defaultMode: 0440`, and mounted with `subPath: message` at `/etc/pinned/message`. Patch `message` to `v2`, observe which view updates automatically in the running Pod, then roll the Deployment so all three match.

<details>
<summary>Hint</summary>

Can one `volumes` entry feed two `volumeMounts` on the same container—one directory mount and one `subPath` mount? After patching, check which view changes while the Pod name stays the same, and think about what forces a new container.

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

**Check:** Wait until `/etc/live/message` changes to `v2` (propagation depends on kubelet's periodic sync—1 minute by default—plus cache delay), then read all three views in the same running Pod:

```bash
kubectl exec deploy/live -- sh -c 'echo "env=$MESSAGE volume=$(cat /etc/live/message) subPath=$(cat /etc/pinned/message)"'
```

Expected output: `env=v1 volume=v2 subPath=v1`—only the full volume followed the edit. Even now, an application that read `/etc/live/message` once at startup would still hold `v1` in memory until reloaded or restarted. If `volume` never changes to `v2`, inspect `kubectl get cm live-config -o yaml`, the Deployment's volume reference, and the mount path.

#### Step C: Roll the Deployment so all three match `v2`

<details>
<summary>Solution</summary>

```bash
kubectl rollout restart deployment/live
kubectl rollout status deployment/live --timeout=120s
```

</details>

**Check:** Read all three views from the replacement Pod:

```bash
kubectl exec deploy/live -- sh -c 'echo "env=$MESSAGE volume=$(cat /etc/live/message) subPath=$(cat /etc/pinned/message)"'
```

Expected output: `env=v2 volume=v2 subPath=v2`. A wrong result still prints `env=v1` or `subPath=v1` because the old Pod has not finished being replaced yet.

### Task 4: Diagnose Missing References and Recover Without Recreating the Pod

**Goal:** Create four `busybox:1.36` Pods (`sleep 3600`):
- `missing-cm`: `envFrom` referencing nonexistent `absent-config`.
- `missing-key`: `env` `configMapKeyRef` referencing nonexistent key `NOPE` in `literal-config`.
- `missing-item`: ConfigMap volume for `literal-config` with `items` naming nonexistent key `nope` at path `nope.conf`.
- `optional-refs`: same missing `absent-config` and `NOPE` references, both with `optional: true`.

Inspect their statuses and events, then create `absent-config` (`NOW=present`) and watch `missing-cm` become Ready.

<details>
<summary>Hint</summary>

Which failures show up in the container's waiting reason (`CreateContainerConfigError`), and which show up only in Pod `FailedMount` events?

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

**Check:** Inspect all four Pods, `missing-key`'s waiting message, and `missing-item`'s `FailedMount` event:

```bash
kubectl get pods missing-cm missing-key missing-item optional-refs
kubectl describe pod missing-key
kubectl get events --field-selector involvedObject.name=missing-item,reason=FailedMount
```

Expected output: `missing-cm` and `missing-key` show `CreateContainerConfigError` (`describe` on `missing-key` names `couldn't find key NOPE`), `missing-item` stays `ContainerCreating` and its `FailedMount` event confirms `configmap references non-existent config key: nope`, and `optional-refs` is `1/1 Running`. A wrong result shows `missing-cm` or `missing-key` as `Running` (marked `optional: true` by mistake).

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

**Goal:** Create an immutable ConfigMap `release-config-v1` with `FEATURE_X: "off"`, confirm that the API server rejects a `data` patch while accepting label `release=v1`, then create `release-config-v2` with `FEATURE_X: "on"`.

<details>
<summary>Hint</summary>

Where does `immutable: true` sit in a ConfigMap manifest, and which parts of an immutable ConfigMap can still change?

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

**Check:** Confirm the API server directly refuses a `data` patch on `release-config-v1` and inspect both objects:

```bash
kubectl patch configmap release-config-v1 --type merge -p '{"data":{"FEATURE_X":"on"}}'
kubectl get configmap release-config-v1 release-config-v2 --show-labels
```

Expected output: `kubectl patch` fails directly with ``Forbidden: field is immutable when `immutable` is set``; `get configmap` lists `release-config-v1` with label `release=v1` and `release-config-v2`. A wrong result lets the `patch` succeed (forgot `immutable: true`).

### Challenge: Map a Renamed Key Into `/etc/nginx/conf.d` Without Hiding `default.conf`

**Goal:** Create ConfigMap `nginx-custom` with key `extra-server.conf` holding `# custom nginx config`. Start an `nginx:1.30` Pod named `nginx-subpath` that maps key `extra-server.conf` to path `custom.conf` via `items` and mounts it at `/etc/nginx/conf.d/custom.conf` without hiding the image's existing `/etc/nginx/conf.d/default.conf`.

<details>
<summary>Hint</summary>

When `items` renames `extra-server.conf` to `custom.conf` inside the volume, which name must `subPath` reference?

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create configmap nginx-custom --from-literal=extra-server.conf='# custom nginx config'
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
      items:
      - key: extra-server.conf
        path: custom.conf
EOF
kubectl wait --for=condition=Ready pod/nginx-subpath --timeout=120s
```

</details>

**Check:** Confirm both `default.conf` and `custom.conf` exist inside `/etc/nginx/conf.d` and verify the contents of both:

```bash
kubectl exec nginx-subpath -- ls /etc/nginx/conf.d
kubectl exec nginx-subpath -- cat /etc/nginx/conf.d/custom.conf
kubectl exec nginx-subpath -- head -n 3 /etc/nginx/conf.d/default.conf
```

Expected output: `ls` lists both `custom.conf` and `default.conf`, `cat` prints `# custom nginx config`, and `head` prints the start of Nginx's built-in `server {` block from `default.conf`. A wrong result lists only `custom.conf` (omitted `subPath`, masking `default.conf`) or fails to mount (set `subPath` to the original key `extra-server.conf` instead of the `items` path `custom.conf`).

### Cleanup

Confirm you are still using the same Docker connection and that `kubectl config current-context` prints `kind-kubedojo-ckad41`, then delete only this practice cluster and its kubeconfig file:

```bash
kubectl config current-context
kind delete cluster --name kubedojo-ckad41
rm -f "$HOME/kubedojo-ckad41/kubeconfig"
```

Your files in `$HOME/kubedojo-ckad41` stay untouched so none of your own notes or drafts are lost; remove that folder yourself once you no longer need it. Close this terminal.

---

## Sources

- [ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/)
- [Configure a Pod to Use a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/)
- [Volumes: configMap and subPath](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/)
- [Projected Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/projected-volumes/)
- [Deployments: Strategy](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#strategy)
- [Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/)
- [kubectl create configmap](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_configmap/)
- [kubectl set env](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_env/)
- [kubectl rollout restart](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_restart/)
- [Kubernetes v1.37.0 source: create_configmap.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_configmap.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: env_file.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/util/env_file.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: kubelet_pods.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: set_env.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/set/set_env.go#L203-L215) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: validation.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: atomic_writer.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/util/atomic_writer.go) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37.0 source: kubelet defaults.go](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go#L76-L78) <!-- exam-version-literal: example 1.37 -->

## Next Module

[Module 4.2: Secrets](../module-4.2-secrets/) - Store and inject sensitive configuration safely.
