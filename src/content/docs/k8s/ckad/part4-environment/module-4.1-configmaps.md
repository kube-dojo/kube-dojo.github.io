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
> **Complexity**: `[MEDIUM]` - CKAD competency "Understand ConfigMaps" (Application Environment, Configuration and Security)
>
> **Time to Complete**: 45-60 minutes — an unmeasured planning estimate for the reading and the exercise; lab cluster creation is excluded.
>
> **Prerequisites**: Pods and Deployments ([Module 2.1: Deployments](../../part2-deployment/module-2.1-deployments/)), and environment variables in a shell
>
> **Exam environment**: The CKAD exam environment runs Kubernetes {{exam-version ckad}}. Lesson checked against the Kubernetes 1.37 documentation, release notes and source on 2026-11-30; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

---

## Learning Outcomes

After completing this module, you will be able to:

- **Create and validate** ConfigMaps from literals, files, directories, env files, and declarative manifests, and predict which keys and values each source produces.
- **Configure and compare** ConfigMap consumption through `env`, `envFrom` with and without `prefix`, volume files with `items` and `defaultMode`, projected volumes, and `subPath` mounts.
- **Diagnose and debug** stale, missing, or masked configuration caused by update semantics, key names, `optional` references, namespace boundaries, and mount paths.
- **Design** a ConfigMap strategy that separates non-sensitive configuration from Secrets, keeps images reusable, and chooses between mutable objects and immutable, versioned releases.

## Why This Module Matters

Hypothetical scenario: a team ships a small web application through the same container image in development, staging, and production. The image is healthy, the Pod starts, and the Deployment rollout finishes, but production suddenly points at the staging database because the wrong runtime value was baked into the image during a rushed build. Rolling back the image fixes production but breaks staging, and every emergency rebuild creates another chance to mix code changes with environment-specific settings. ConfigMaps exist to keep those two concerns separate, so the image carries the application and the cluster injects the non-sensitive configuration that changes between environments.

That separation is not just a style preference. On the CKAD exam, ConfigMaps appear because they sit at the intersection of Pod design, command-line fluency, YAML editing, and debugging under time pressure. You need to create them quickly from literals, files, and directories, but you also need to recognize when a Pod is reading a ConfigMap as startup-only environment variables versus live-updating volume files. A correct answer often depends on one small detail: the namespace where the ConfigMap was created, the key name inside the object, or whether a volume mount has hidden files that were already present in the container image.

The restaurant menu analogy is still useful if you keep the limits in mind. A container image is the kitchen: it contains the equipment, recipes, and staff workflow needed to produce the meal. A ConfigMap is the specials board: it changes the day-specific choices without rebuilding the kitchen. The analogy stops where security begins, because the specials board is visible to the dining room. If the value is a password, private token, or certificate key, it belongs in a Secret or an external secret system, not in a ConfigMap.

In this module, you will build the same configuration object several ways and then wire it into Pods through the two main consumption paths. You will also practice the failure modes that matter in real clusters: stale environment values, missing objects and keys, directory masking, `subPath` tradeoffs, and the operational cost of mutable versus immutable configuration. The goal is not to memorize a command list. The goal is to make a defensible decision when the exam or an incident gives you only symptoms and a few minutes.

## Creating ConfigMaps as Runtime Inputs

A ConfigMap is a namespaced Kubernetes API object that stores non-confidential key-value data. The key is always a string, and the value can be a short scalar such as `LOG_LEVEL=info` or a whole configuration file stored under a key such as `app.properties`. That sounds small, but it changes the release model of an application. Instead of producing one image per environment, you produce one image and attach the environment's runtime contract when the Pod is created. Theory commands below are previews (`--dry-run=client`, with `-o yaml`/`-o jsonpath`); drop those flags in a practice cluster.

The simplest creation path is imperative because it is fast and easy to inspect. Use literals when the values are short, when you are practicing an exam task, or when the configuration is naturally a set of environment-like names. `--from-literal` splits each argument at the first `=`, so `--from-literal=URL=https://example.com/?a=b` stores the key `URL` with everything after the first `=` as its value. Before running this, what output do you expect from the second YAML preview, and where will each literal appear under the ConfigMap object?

```bash
# Single key-value
kubectl create configmap app-config-single --from-literal=APP_ENV=production --dry-run=client -o yaml

# Multiple key-values
kubectl create configmap app-config-multi \
  --from-literal=APP_ENV=production \
  --from-literal=LOG_LEVEL=info \
  --from-literal=MAX_CONNECTIONS=100 --dry-run=client -o yaml
```

The preview places literal values under the `data` field, not under `spec`, because a ConfigMap is not a controller that reconciles desired state into child objects (after a live create without `--dry-run=client -o yaml`, inspect the stored object with `kubectl get configmap app-config-multi -o yaml`). It is a data container that other Pod specs reference. That distinction matters when debugging. If a Pod does not pick up a value, you do not look for ConfigMap events that restart the Pod. You inspect the ConfigMap data, the consuming Pod spec, and the way the kubelet injected or projected the data when it started the container. Every value is a string: `MAX_CONNECTIONS` is stored as `"100"`, and the application decides how to parse it.

Files become useful when the application already expects a configuration file format. A Java service might read `application.properties`, nginx might read a `.conf` file, and a small script might read a JSON document. When you create a ConfigMap from a file, the default key name is the base filename. You can keep that default, give the key a different name with `--from-file=<key>=<path>`, or add multiple files so the ConfigMap becomes a small bundle of named configuration documents. `kubectl` stores a file whose content is valid UTF-8 under `data` and any other file under `binaryData`, base64-encoded.

```bash
cm_dir=$(mktemp -d) && ( cd "$cm_dir" &&
# Create config files
printf '%s\n' 'database.host=db.example.com' 'database.port=5432' 'database.name=myapp' > "${cm_dir:?}/app.properties" &&
printf '%s\n' 'log.level=debug' > "${cm_dir:?}/logging.properties" &&

# Create ConfigMap from file (key: app.properties)
kubectl create configmap app-config-file --from-file=app.properties --dry-run=client -o yaml &&

# Custom key name (key: config.properties)
kubectl create configmap app-config-custom --from-file=config.properties=app.properties --dry-run=client -o yaml &&

# Multiple files (keys: app.properties and logging.properties)
kubectl create configmap app-config-multifile \
  --from-file=app.properties \
  --from-file=logging.properties --dry-run=client -o yaml
)
```

The custom key form is easy to overlook, but it is one of the cleanest ways to adapt infrastructure to an existing application. If the repository stores a file named `settings-prod.properties` but the application insists on reading `application.properties`, you can create the ConfigMap key with the name the application expects. That avoids rebuilding the image or adding a wrapper script whose only job is to rename files at startup. It also makes the expected filename visible in the Kubernetes manifest instead of hiding it in container startup logic.

Directories are a convenience layer over the same file behavior. Each regular file in the directory becomes one ConfigMap key, and the file content becomes the value; subdirectories, symlinks, devices, and pipes are ignored, and you cannot give a directory a custom key name. Directory input is useful for local practice and small bundles, but it can surprise teams when editor backup files, temporary files, or unrelated notes are present in the directory. In production workflows, generated manifests from Kustomize, Helm, or another packaging tool make the selected inputs more explicit.

```bash
( cd "${cm_dir:?run the file example above first}" &&
# Create directory and files
mkdir -p "${cm_dir:?}/config-dir" &&
cp "${cm_dir:?}/app.properties" "${cm_dir:?}/logging.properties" "${cm_dir:?}/config-dir/" &&

# All regular files in the directory become keys
kubectl create configmap app-config-dir --from-file="${cm_dir:?}/config-dir/" --dry-run=client -o yaml
)
```

Env files are the fourth imperative source, and they behave differently from `--from-file`. With `--from-env-file`, each line becomes its own key rather than the whole file becoming one value. `kubectl` reads the file line by line: it strips leading whitespace, skips blank lines and lines that start with `#`, and splits each remaining line at the first `=`. Quotation marks get no special treatment, so `GREETING="hello world"` stores the value with its quotes. A line with no `=` takes its value from the environment of the shell that runs `kubectl`. Keys must be valid environment variable names (letters, digits, `_`, `-`, or `.`, not starting with a digit). You can pass `--from-env-file` more than once, but you cannot combine it with `--from-file` or `--from-literal` in the same command.

```bash
env_dir=$(mktemp -d) && ( cd "$env_dir" &&
cat > "${env_dir:?}/app.env" <<'EOF' &&
# Lines that start with # and blank lines are skipped

APP_MODE=production
GREETING="hello world"
EOF

kubectl create configmap app-config-env --from-env-file=app.env --dry-run=client -o jsonpath='{.data}{"\n"}'
)
# {"APP_MODE":"production","GREETING":"\"hello world\""}
```

Every creation path refuses a duplicate key. `kubectl create configmap dup --from-literal=MODE=a --from-literal=MODE=b --dry-run=client` fails with `cannot add key "MODE", another key by that name already exists in Data for ConfigMap "dup"`, and the same error appears when two env files, or two lines of one env file, define the same key. Nothing is created when the command fails, so there is no partial object to clean up.

Declarative YAML is the form you should prefer for reviewable changes, repeatable environments, and Git-based delivery. The object below contains the same mix of literal-style settings and a multi-line properties file. YAML block scalars are helpful because they preserve line breaks inside a single ConfigMap value, which is exactly what file-oriented applications need after the value is projected as a file in a volume.

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-config
data:
  APP_ENV: production
  LOG_LEVEL: info
  app.properties: |
    database.host=db.example.com
    database.port=5432
    database.name=myapp
```

On the exam, you rarely need to type that YAML from memory. Any imperative command above becomes a manifest generator when you add `--dry-run=client -o yaml`: `kubectl create configmap app-config --from-literal=APP_ENV=production --from-file="${cm_dir:?run the file example first}/app.properties" --dry-run=client -o yaml` reads the file from the example above and prints the object without sending it to the API server, so you can save it to a new file, edit, review, and apply it. The important habit is to inspect the resulting keys and values before wiring them into a Pod, because Kubernetes will not infer that `APP_ENV` and `APP_ENVIRONMENT` were meant to be the same setting.

### Object Rules: Keys, Size, and binaryData

The API server enforces a few rules on every ConfigMap, however it was created. Each key under `data` or `binaryData` must consist of letters, digits, `-`, `_`, or `.`, be at most 253 characters long, and must not be `.`, `..`, or start with `..`. A key cannot appear in both `data` and `binaryData`. The `data` field holds UTF-8 strings; `binaryData` holds bytes, written as base64 in YAML. Both fields are optional, and the object has no `spec` or `status`.

The combined size of all values must not exceed 1 MiB. That limit is deliberate: ConfigMaps are stored in etcd and sent to every kubelet that runs a consuming Pod, so they are meant for configuration, not for data sets, model files, or large static assets. If the application needs a large payload, deliver it through the image, an artifact store, or a volume designed for that payload.

Treat `binaryData` as a specialized tool, not a reason to store large artifacts or sensitive data in ConfigMaps. If the application needs a certificate private key, use a Secret. One practical consequence of the split is easy to miss: `env` and `envFrom` read only the `data` field, so a `binaryData` key can be mounted as a file but never becomes an environment variable.

Another useful boundary is ownership. A ConfigMap should usually have the same ownership and release cadence as the workload that consumes it. If three unrelated applications share one ConfigMap because it was convenient during a lab, a later edit can create a confusing cross-application blast radius. Splitting configuration by workload or component makes review easier because the object name, labels, and consumers describe one operational concern instead of a miscellaneous drawer of settings.

ConfigMaps are namespaced, so the same object name can safely mean different values in different environments. That is why teams often create `app-config` in a `development` namespace and another `app-config` in a `production` namespace. The Pod reference does not cross namespace boundaries. A Pod in `production` that references `app-config` only sees the ConfigMap named `app-config` in `production`, which is a useful guardrail when environment names are managed consistently.

```bash
# Create namespaces
kubectl create ns development --dry-run=client
kubectl create ns production --dry-run=client

# Development
kubectl create configmap app-config \
  --from-literal=APP_ENV=development \
  --from-literal=DEBUG=true \
  -n development --dry-run=client -o yaml

# Production
kubectl create configmap app-config \
  --from-literal=APP_ENV=production \
  --from-literal=DEBUG=false \
  -n production --dry-run=client -o yaml
```

The namespace pattern reduces accidental sharing, but it does not replace review. If both namespaces use the same object name, your troubleshooting commands must include the namespace or run in a context that is already set correctly. A common exam trap is to create the ConfigMap in the default namespace and then create the Pod somewhere else. The Pod will fail to resolve the reference even though `kubectl get configmap app-config` appears to work from your current namespace.

## Consuming ConfigMaps Through Environment and Files

Creating a ConfigMap only makes data available through the Kubernetes API. A Pod still needs an explicit reference that tells the kubelet how to put that data into the container. Kubernetes supports two main consumption models: environment variables and volume files. The right model depends on how the application reads configuration, how often the values change, and whether you need the possibility of live reload after the container has started.

### Environment Variables: env and envFrom

Use a single environment variable when you want to map one ConfigMap key to one container environment name. The environment variable name can differ from the ConfigMap key, which is useful when the upstream ConfigMap uses one naming convention and the application expects another. If the named ConfigMap or key is absent and the reference is not marked `optional: true`, the kubelet cannot build the container environment and the container stays in `CreateContainerConfigError`.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: app
spec:
  containers:
  - name: app
    image: nginx
    env:
    - name: APP_ENVIRONMENT
      valueFrom:
        configMapKeyRef:
          name: app-config
          key: APP_ENV
```

Use `envFrom` when you want every key in the ConfigMap's `data` to become an environment variable with the same name. An optional `prefix` is prepended to every name, which keeps two sources from colliding: `prefix: DB_` turns the key `HOST` into `DB_HOST`. When the same name comes from more than one place, explicit `env` entries win over `envFrom`, so you can import a whole ConfigMap and still override one value in the Pod spec. For exam work, `envFrom` is fast; for production manifests, decide whether the convenience is worth losing a list of the individual variables in the spec.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: app
spec:
  containers:
  - name: app
    image: nginx
    envFrom:
    - configMapRef:
        name: app-config
    - prefix: LEGACY_
      configMapRef:
        name: legacy-config
        optional: true
    env:
    - name: LOG_LEVEL
      value: debug
```

Key names are where older material and current clusters disagree. From Kubernetes 1.8 through 1.29 the kubelet checked each `envFrom` name after adding any `prefix` and skipped a name that failed the old variable-name rule, which allowed letters, digits, `_`, `-` and `.` but not a leading digit or a leading `..`, recording an `InvalidEnvironmentVariableNames` event; the task page on kubernetes.io still shows that event. An unprefixed key such as `1st-key` was skipped, while `app.properties` passed that rule; only the first `envFrom` releases, 1.6 and 1.7, used a stricter C-identifier rule that skipped `app.properties` too. Since Kubernetes 1.30 the kubelet no longer skips any key, and the `RelaxedEnvironmentVariableValidation` feature, stable and always on since 1.34, lets an environment variable name be any printable ASCII characters except `=`. Every ConfigMap key already fits that rule, so on a {{exam-version ckad}} cluster `envFrom` imports every `data` key exactly as written, including `app.properties` with its multi-line value. A shell cannot expand `$app.properties`, so such a variable is reachable only through the process environment (for example with `printenv app.properties`), not through shell syntax. <!-- exam-version-literal: historical 1.29 1.30 1.34 -->

**Kubernetes 1.38 upgrade** — Remove `RelaxedEnvironmentVariableValidation` from `--feature-gates` before upgrading. The [gate is gone](https://github.com/kubernetes/kubernetes/blob/v1.38.0/CHANGELOG/CHANGELOG-1.38.md#L491), and relaxed validation stays on. `envFrom` still imports `app.properties` as written. <!-- exam-version-literal: example 1.38 -->

`kubectl set env` behaves differently, which makes it a useful exam shortcut when you mean it. `kubectl set env deployment/web --from=configmap/app-config --dry-run=client -o yaml` reads both `deployment/web` and `configmap/app-config` from the selected namespace without writing (both objects must already exist—in an empty cluster, run Setup, Task 1, and then Task 2 of the Hands-On Exercise below, where `setenv-demo` and `file-config` take the places of `web` and `app-config`), and previews one explicit `env` entry per `data` key, each with a `configMapKeyRef`, renaming keys to conventional variable names: every character other than a letter, digit, or `_` becomes `_` and the name is upper-cased, with a warning such as `key app.properties transferred to APP_PROPERTIES`. `--prefix` and `--keys` narrow or rename the import further.

Pause and predict: you update a ConfigMap that a Pod consumes via `envFrom`. Will the running container automatically pick up the new values, and would your answer change if the same ConfigMap were mounted as a volume instead of injected as environment variables?

Environment variables are simple because most applications can read them, but they are startup-time data. The kubelet resolves them when it creates a container, and once the process begins, the values are part of that process environment. Kubernetes does not rewrite the environment of an already running process after the ConfigMap changes. That makes environment variables a good fit for stable settings such as mode, feature flags that are only read at startup, and values where a Deployment restart is an acceptable part of the change process.

### Volumes, items, and subPath

Volume files are a better fit when the application already reads files, when the file format matters, or when you want Kubernetes to update the mounted data after the ConfigMap changes. In the full-volume mount below, each ConfigMap key becomes a file under `/etc/config`, and the file content is the corresponding value. The container image does not need to contain those files, and the same image can receive different file content in different namespaces or releases.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: app
spec:
  containers:
  - name: app
    image: nginx
    volumeMounts:
    - name: config-volume
      mountPath: /etc/config
  volumes:
  - name: config-volume
    configMap:
      name: app-config
```

A ConfigMap volume is always mounted read-only, and its files get mode `0644` unless you set `defaultMode` on the volume (or `mode` on one entry in `items`). Applications should treat the files as inputs, not writable state: an attempt to edit `/etc/config/app.properties` in place fails with `Read-only file system`. If a process needs to modify its configuration at runtime, copy it into an `emptyDir` at startup and write there.

The full-volume mount has one major operational edge: mounting a volume at a directory path hides any files that were already present at that path in the container image. Kubernetes is not merging two directories. It is placing the volume at that mount point, so the image's original directory contents are no longer visible through that path. Stop and think: if `/etc/config` already contained default certificates or a base configuration shipped in the image, what would this mount do to those files, and how could you avoid hiding them?

When you only need selected keys, the `items` field gives you a whitelist and an optional filename remap. This is useful when a ConfigMap contains several settings but a particular container should see only one file. It also solves the filename mismatch problem: the ConfigMap key can be `app.properties`, while the file inside the container can be named `application.properties`. The choice is visible in the Pod spec, which is easier to review than a startup command that copies files around. If an `items` entry names a key that does not exist and the volume is not marked `optional: true`, the volume cannot be set up and the Pod stays in `ContainerCreating`.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: app
spec:
  containers:
  - name: app
    image: nginx
    volumeMounts:
    - name: config-volume
      mountPath: /etc/config
  volumes:
  - name: config-volume
    configMap:
      name: app-config
      defaultMode: 0440
      items:
      - key: app.properties
        path: application.properties
```

When you need to place one file into an existing directory without hiding the rest of the directory, use a `subPath` mount. The mount path names the final file location, and `subPath` selects the ConfigMap key that should appear at that location. This avoids the directory masking problem, but it changes update behavior. A `subPath` mount never receives ConfigMap updates after the container starts, so use it when preserving existing image files is more important than live updates.

```yaml
volumeMounts:
- name: config-volume
  mountPath: /etc/config/app.conf
  subPath: app.properties
```

A `projected` volume combines several sources in one directory: ConfigMaps, Secrets, the downward API, and service account tokens. Its ConfigMap sources follow the same rules as a ConfigMap volume, including `items`, `optional`, and live updates for everything except `subPath` mounts. Reach for it when an application expects all of its inputs under one path, for example a config file from a ConfigMap next to a credential file from a Secret.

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

The two consumption paths are easiest to remember as a data-flow diagram. The same ConfigMap can feed environment variables or files, but the container sees different shapes of data. Environment injection turns keys into process environment entries at startup. Volume projection turns keys into files under a mounted path. The application decides whether those files are read once, polled, watched, or ignored after startup.

```text
┌─────────────────────────────────────────────────────────────┐
│                    ConfigMap Usage                          │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ConfigMap: app-config                                      │
│  ┌─────────────────────────────────────┐                    │
│  │ APP_ENV: production                 │                    │
│  │ LOG_LEVEL: info                     │                    │
│  │ app.properties: |                   │                    │
│  │   database.host=db.example.com      │                    │
│  │   database.port=5432                │                    │
│  └─────────────────────────────────────┘                    │
│           │                    │                            │
│           ▼                    ▼                            │
│    ┌──────────────┐    ┌────────────────┐                   │
│    │   envFrom    │    │  volume mount  │                   │
│    │ (at start)   │    │  (updated)     │                   │
│    │  $APP_ENV    │    │ /etc/config/   │                   │
│    │  $LOG_LEVEL  │    │ app.properties │                   │
│    └──────────────┘    └────────────────┘                   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

That diagram also shows why a ConfigMap does not automatically make an application configurable in every way. Kubernetes can put data in the container, but it cannot force the application to reread the data at the right time. If the application reads `/etc/config/app.properties` once during startup, an updated volume file will change on disk but the process may keep using the old in-memory settings. Good Kubernetes design and good application design meet at this boundary.

## Update Semantics and Debugging

ConfigMap update behavior depends on the consumption method. Environment variables are resolved when the kubelet creates the container, so a running container never sees a change; a new container does, whether that is a crash restart inside the same Pod, a replacement Pod, or a rollout. Files in a ConfigMap volume or projected volume are updated in place. A `subPath` mount is bound to one file when the container starts and never receives later updates.

| Method | Update Behavior |
|--------|-----------------|
| Environment variables (`env`, `envFrom`) | **Not updated** in a running container; a new container (restart or new Pod) reads the current values |
| ConfigMap or projected volume | **Updated in place**, usually within the kubelet sync period (one minute by default) plus the cache delay |
| `subPath` mount | **Never updated**; requires a new container |

The timing of a volume update comes from the kubelet, not from the API server. The kubelet checks whether each mounted ConfigMap is fresh on every periodic Pod sync (`syncFrequency`, one minute by default), and it reads the ConfigMap through a local cache chosen by `configMapAndSecretChangeDetectionStrategy`. The default, `Watch`, keeps the cache current through a watch on the ConfigMap, so the total delay is roughly the sync period plus the watch propagation delay; a kubelet set to `Cache` adds a TTL cache on top, and `Get` reads the API server directly. The update is atomic: the kubelet writes the new content into a fresh hidden timestamped directory and switches a `..data` symlink to it, so the visible files (which are symlinks through `..data`) never show a half-written mix of old and new keys. That symlink swap is also why a `subPath` mount cannot follow updates: it is bound to the file the symlink pointed at when the container started.

The table is short, but it drives many debugging decisions. If a Deployment reads `APP_ENV` through `envFrom`, editing the ConfigMap and waiting will not change the running process environment. The correct operational action is to roll out replacement Pods so the new containers are created with the new environment. If a Pod reads a mounted file and the application watches that file correctly, waiting for the kubelet's update can be enough. If the Pod uses `subPath`, the file location may look precise, but a restart remains part of the update plan.

```bash
# Replace the Pods of a Deployment so new containers read the current ConfigMap
kubectl rollout restart deployment/NAME
kubectl rollout status deployment/NAME

# Volume files update on their own within the kubelet sync period plus the cache delay;
# subPath files and environment variables need the rollout above
```

Editing a ConfigMap does not change the Deployment's Pod template, so the Deployment controller has no reason to create a new ReplicaSet just because a referenced ConfigMap changed. `kubectl rollout restart` supplies that change: it sets the `kubectl.kubernetes.io/restartedAt` annotation on the Pod template to the current time, which starts an ordinary rolling update (it refuses a paused Deployment with `can't restart paused deployment (run rollout resume first)`). Packaging tools reach the same result differently: many Helm charts add a checksum of the ConfigMap content as a Pod template annotation, and Kustomize's `configMapGenerator` appends a content hash to the ConfigMap name, so any content change also changes the reference in the Pod template.

Debugging a ConfigMap issue starts with a simple chain of evidence. First, verify the ConfigMap exists in the same namespace as the Pod. Second, inspect the exact key names and values in the object. Third, inspect the Pod spec to see whether the reference uses `env`, `envFrom`, a volume, selected `items`, or `subPath`. Finally, check the running container in the same shape the application sees: print the environment for environment injection, list the mounted directory for files, or read the specific file path the application opens.

The quick reference below keeps the command coverage in runnable full commands. It is tempting to jump straight to `edit`, but in a timed exam or a production incident you should inspect before changing. A typo in a key can look like an application bug, a namespace mismatch can look like a missing object, and a mounted directory can look like an empty configuration directory when it is actually masking image content.

```bash
# Create
kubectl create configmap NAME --from-literal=KEY=VALUE
kubectl create configmap NAME --from-file=FILE
kubectl create configmap NAME --from-file=KEY=FILE
kubectl create configmap NAME --from-file=DIR/
kubectl create configmap NAME --from-env-file=FILE
kubectl create configmap NAME --from-literal=KEY=VALUE --dry-run=client -o yaml

# View
kubectl get configmap NAME -o yaml
kubectl describe configmap NAME

# Change
kubectl edit configmap NAME
kubectl patch configmap NAME --type merge -p '{"data":{"KEY":"NEW_VALUE"}}'

# Wire into a Deployment as explicit env entries (keys are renamed to UPPER_CASE)
kubectl set env deployment/DEPLOY --from=configmap/NAME

# Delete
kubectl delete configmap NAME
```

ConfigMaps are ordinary API objects with normal namespace and RBAC behavior. Anyone who can read the ConfigMap can read its data, and the data is not a place for secrets. Secrets have their own object type, and even Secrets require careful cluster encryption and access control. ConfigMaps are for non-sensitive configuration such as log levels, feature toggles that are safe to expose, file names, hostnames that are not credentials, and application modes.

### Immutable ConfigMaps

Setting `immutable: true` on a ConfigMap makes its `data` and `binaryData` read-only for the rest of the object's life. Any update that changes them is rejected with ``field is immutable when `immutable` is set``, and so is an attempt to set `immutable` back to `false`. Metadata such as labels and annotations can still change, and the object can still be deleted. To change the configuration, you create a new ConfigMap, usually under a versioned name such as `app-config-v2`, and change the Pod template to reference it.

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-config-v2
immutable: true
data:
  FEATURE_X: "on"
```

Immutability helps in two ways. It protects running workloads from an accidental edit that would otherwise reach every mounted volume within a minute or two. It also reduces load on the API server: because the data can no longer change, the kubelet closes its watches for immutable ConfigMaps, which matters in clusters with many ConfigMap-to-Pod mounts. The tradeoff is that updates require a new object and a rollout, which is often a good release pattern but less convenient for quick experiments. If you delete an immutable ConfigMap and recreate it under the same name, Pods that already mounted it keep their old view, so recreate those Pods too.

## Validating and Troubleshooting ConfigMap References

ConfigMap troubleshooting is faster when you separate object problems from projection problems. An object problem means the kubelet cannot find the ConfigMap or key that the Pod references. A projection problem means the object exists, but the container does not see the expected environment variable or file. Those two categories lead to different evidence. Object problems show up in the container's waiting reason and in Pod events, while projection problems show up in the container's environment, filesystem, or application logs.

| Reference | What is missing | What you see |
|-----------|-----------------|--------------|
| `env.valueFrom.configMapKeyRef` or `envFrom.configMapRef` | The ConfigMap | Container waiting in `CreateContainerConfigError`, message `configmap "<name>" not found` |
| `env.valueFrom.configMapKeyRef` | The key | `CreateContainerConfigError`, message `couldn't find key <key> in ConfigMap <namespace>/<name>` |
| ConfigMap volume | The ConfigMap | Pod stays `ContainerCreating`; `FailedMount` events name the missing ConfigMap |
| ConfigMap volume with `items` | A listed key | Pod stays `ContainerCreating`; `FailedMount` event ends in `configmap references non-existent config key: <key>` |
| Any of the above with `optional: true` | Object or key | Container starts; the variable is absent or the file is missing |

Start with the namespace and object name because those failures are common and cheap to eliminate. A Pod does not search the cluster for a matching ConfigMap name. It resolves the reference inside its own namespace, using the exact object name written in the Pod spec. If you created `app-config` in `default` and applied the Pod in `production`, both resources can look correct when inspected separately, but the reference still fails. This is why reliable troubleshooting commands include `-n` once namespaces enter the scenario.

After the object exists in the right namespace, compare keys exactly. ConfigMap keys are not schema-aware, and Kubernetes will not treat `APP_ENV`, `APP_ENVIRONMENT`, and `app_env` as related values. A single-key `env` reference fails differently from `envFrom`: the explicit reference points at one required key, while `envFrom` imports whatever `data` keys exist and never fails for a missing one. If the application sees a blank or absent variable, the cause may be a typo in the application's own variable name, a key that is missing from the ConfigMap, a `prefix` the application does not expect, or a key that lives in `binaryData`.

The `optional` flag changes failure behavior, not data quality. `optional: true` on a `configMapKeyRef`, a `configMapRef`, or a ConfigMap volume lets the container start when the object or key is missing, which can be useful for defaults or extension points. Optional references can also hide mistakes: if the setting is required for correctness, an optional reference turns a clear startup failure into a runtime mystery. In exam tasks, avoid `optional` unless the prompt explicitly asks for it or the scenario clearly describes fallback behavior. If an optional ConfigMap appears later, a volume picks it up on a later sync, while environment variables wait for a new container.

For file projections, inspect both the mounted path and the ConfigMap key-to-path mapping. A full ConfigMap volume creates one file per key at the mount path unless `items` narrows the selection. If the mount path is a directory, remember that the directory view comes from the volume. If the mount path is a file with `subPath`, remember that updates require a new container. File permissions can also be part of the diagnosis: a process that runs as a non-root user cannot read a file mounted with `defaultMode: 0400` unless the Pod's `fsGroup` or the item's ownership allows it.

```bash
# Waiting reason and message for each container of a Pod
kubectl get pod NAME -o jsonpath='{range .status.containerStatuses[*]}{.name}{": "}{.state.waiting.reason}{" "}{.state.waiting.message}{"\n"}{end}'

# Mount failures are events, not container states
kubectl get events --field-selector involvedObject.name=NAME,reason=FailedMount
```

The best debugging question is "where did the value stop moving?" If the ConfigMap object has the right key and value, the data made it into the API server. If the Pod spec references the right object and key, the desired projection is declared. If the container environment or mounted file shows the right value, Kubernetes delivered it to the process boundary. If the application still behaves incorrectly, the next investigation is application reload behavior, parsing rules, or a different configuration source overriding the value.

Before changing a live configuration, predict the blast radius. A ConfigMap can be shared by many Pods in the same namespace, so an edit that fixes one Deployment may affect another consumer. A volume-mounted change may reach running Pods within a minute or two, while an environment-variable change waits for Pod replacement. A versioned ConfigMap name makes the blast radius explicit because only Pods that reference the new name receive it. That extra object name is often less confusing than a mutable shared object with unclear consumers.

Hypothetical scenario: an application has both `LOG_LEVEL` from an environment variable and `log.level` inside a mounted properties file. The operator changes only the ConfigMap key used by the file, then expects the process log level to change immediately. A careful diagnosis asks which source the application actually reads for log level, whether it rereads the file, and whether the process environment has a different value that wins during startup. ConfigMaps can deliver data in multiple shapes, but application precedence still decides behavior.

For exam practice, build a short mental checklist before you type: namespace, object name, key name, consumption method, mount path, update behavior, and application read behavior. That list is faster than trying random edits because each item rules out a category of failure. It also keeps you from using the wrong fix. Restarting a Pod helps environment variables and `subPath` mounts, but it does not fix a typo in a ConfigMap key. Editing a ConfigMap helps data values, but it does not fix a mount path that hides required image files.

## Worked Example: Nginx Configuration Without Rebuilding the Image

Nginx shows why file-based configuration is a natural ConfigMap use case. Nginx already reads configuration files, so a ConfigMap can provide a file without building a custom image. The example below writes an `nginx.conf`, creates a ConfigMap from it, and mounts that one file over `/etc/nginx/conf.d/default.conf` with `subPath`. The point of `subPath` here is deliberate: nginx images already contain useful directory structure, and replacing the entire directory would be a different operational choice.

```bash
nginx_dir=$(mktemp -d) && ( cd "$nginx_dir" &&
# nginx.conf
cat << 'EOF' > "${nginx_dir:?}/nginx.conf" &&
server {
    listen 80;
    server_name localhost;
    location / {
        root /usr/share/nginx/html;
    }
}
EOF

kubectl create configmap nginx-config --from-file=nginx.conf --dry-run=client -o yaml &&

# Mount in pod
cat << 'EOF' | kubectl apply --dry-run=client -o yaml -f -
apiVersion: v1
kind: Pod
metadata:
  name: nginx-custom
spec:
  containers:
  - name: nginx
    image: nginx
    volumeMounts:
    - name: config
      mountPath: /etc/nginx/conf.d/default.conf
      subPath: nginx.conf
  volumes:
  - name: config
    configMap:
      name: nginx-config
EOF
)
```

When you apply these manifests in a practice cluster (without `--dry-run=client -o yaml`) and the Pod starts, the container sees a file at `/etc/nginx/conf.d/default.conf` whose content came from the ConfigMap key `nginx.conf`. Other files in `/etc/nginx/conf.d` remain visible because the volume did not replace the whole directory. The cost is update behavior: changing the ConfigMap will not update that `subPath` file in the running container. If you need a new nginx configuration, restart the Pod or roll a Deployment so the file is mounted fresh during container creation.

Exercise scenario: a logging agent container ships with certificates and defaults under `/etc/agent`, but your custom logging configuration needs to appear beside those files. If you mount the entire ConfigMap at `/etc/agent`, the volume hides the certificates and defaults from the image. The safer design is to create a ConfigMap key such as `custom.conf` and mount it at `/etc/agent/custom.conf` with `subPath`, then document that updating the file requires replacing the Pod. This is not a story about a real outage; it is the exact mechanics of volume mounting applied to a common agent layout.

The worked example also demonstrates a review habit that scales beyond nginx. When you see `mountPath` ending in a directory, ask whether the image had important content there. When you see `mountPath` ending in a file and `subPath` present, ask whether the release plan includes restarts for updates. When you see `envFrom`, ask whether every `data` key is intended to become a variable and whether the application can read the names it will get. These questions turn ConfigMap work from syntax recall into operational reasoning.

## Patterns & Anti-Patterns

Patterns and anti-patterns for ConfigMaps are mostly about choosing the right boundary. A ConfigMap should describe non-sensitive runtime choices that are allowed to vary outside the image. It should not become a dumping ground for credentials, large blobs, generated state, or values that the application cannot reload safely. The table below focuses on concrete choices you can defend during design, review, or debugging.

| Pattern | When to Use It | Why It Works | Scaling Consideration |
|---------|----------------|--------------|-----------------------|
| One image, per-namespace ConfigMap | The same application runs in development, staging, and production | The image stays reusable while each namespace owns its runtime values | Keep object names consistent, but always include namespaces in operational commands |
| File projection for file-native apps | The application already reads `.conf`, `.properties`, JSON, or YAML files | Kubernetes projects keys as files without image rebuilds | Decide whether the app watches files or needs a restart after changes |
| Explicit key selection with `items` | A ConfigMap has several keys, but one container needs only selected files | The Pod spec documents which keys become visible and what filenames they use | A missing selected key blocks the volume unless the volume is `optional` |
| Immutable, versioned release ConfigMaps | Configuration changes should move with reviewed releases | New names change the Pod template, so every change is a rollout with history | Generate names with a content hash (`configMapGenerator`, `kubectl create configmap --append-hash`) and clean up old versions |

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Storing passwords in ConfigMaps | Plain text values are easy to read through the API and tooling | Use Secrets with appropriate RBAC and encryption at rest where required |
| Mounting a ConfigMap over a populated directory | Files from the image are hidden by the volume mount | Mount selected keys into file paths with `subPath`, or mount into an empty dedicated directory |
| Expecting env vars to live-update | The process environment is fixed after container start | Roll out new Pods for environment changes, or move reloadable data to files |
| `envFrom` on a ConfigMap full of file-shaped keys | Every `data` key, including `app.properties` with its whole file, becomes a variable the shell cannot reference | Mount file-shaped keys as files and import only environment-shaped ConfigMaps with `envFrom` |
| Using one giant ConfigMap for unrelated concerns | Small changes create broad blast radius and confusing ownership | Split by application component, lifecycle, or ownership boundary |

The anti-patterns are not moral failures; they are usually shortcuts that worked during a first test and then became expensive under change. A full-directory mount is quicker than a precise file mount, but it changes the filesystem view. A giant ConfigMap is easy to create, but it makes review and ownership vague. Environment variables are familiar, but they do not reload. The senior move is to choose the smallest mechanism that matches how the application actually reads configuration.

## Decision Framework

Use the decision framework when you are choosing between literals, file projection, full volume mounts, selected keys, `subPath`, Secrets, and immutable release patterns. The first question is sensitivity. If a value is confidential, a ConfigMap is the wrong object even if the syntax is convenient. The second question is shape. If the application expects a file, preserve the file shape instead of flattening it into environment variables. The third question is lifecycle. If the value must change without replacing Pods, environment variables and `subPath` mounts do not meet that requirement by themselves.

| Decision Question | Choose This | Avoid This |
|-------------------|-------------|------------|
| Is the value sensitive? | Secret or external secret manager | ConfigMap |
| Does the app read environment variables at startup? | `env` for a few named keys, `envFrom` (with `prefix` if names could collide) for a whole environment-shaped ConfigMap | File mount unless the app expects files |
| Does the app read a named file? | ConfigMap volume with `items` path mapping | Rebuilding the image just to change a file |
| Must the mounted data update in a running Pod? | Full ConfigMap or projected volume and app-level reload support | `subPath` without a restart plan |
| Must existing image files stay visible? | `subPath` file mount or dedicated empty directory | Full mount over a populated image directory |
| Should config change only through releases? | Immutable, versioned ConfigMaps | In-place edits with unclear rollout history |

Which approach would you choose here and why: a service reads `LOG_LEVEL` only at startup, while a sidecar process reads a routing table from `/etc/routes/routes.yaml` every few seconds? A defensible answer is to put `LOG_LEVEL` in an environment variable and the routing table in a ConfigMap volume. If the sidecar truly rereads the file, it can observe the kubelet's updates. If the main service needs a new log level, roll the Deployment so the process environment is recreated.

For CKAD work, the framework also helps with speed. If the task says "create a ConfigMap from this file and mount it as `/etc/app/app.conf`," create from file and use either `items` or `subPath` depending on whether the target is a directory projection or one file inside an existing directory. If the task says "expose all ConfigMap keys as environment variables," reach for `envFrom`, which imports the `data` keys. If the symptom says "ConfigMap changed but Pod still has old value," identify the consumption method before changing anything.

## Did You Know?

- **ConfigMaps have a 1 MiB limit on the combined size of their values.** The API server rejects a larger object, so large configuration payloads belong in another storage mechanism or an application-specific delivery path.
- **ConfigMaps are namespaced objects, and static Pods cannot use them.** A Pod can reference a ConfigMap only in its own namespace, and the kubelet does not support ConfigMap references in static Pods.
- **`envFrom` now imports every `data` key.** Since the kubelet stopped skipping names that failed the old variable-name rule in 1.30 and relaxed variable-name validation became stable in 1.34, an unprefixed key that starts with a digit, such as `1st-key`, becomes an environment variable instead of being dropped with a warning event; `app.properties` without a prefix already passed the old rule from 1.8 through 1.29. <!-- exam-version-literal: historical 1.29 1.30 1.34 -->
- **The `immutable: true` field became stable in Kubernetes 1.21.** It protects stable configuration from accidental edits and lets the kubelet stop watching the object, which reduces API server load in clusters with many mounted ConfigMaps. <!-- exam-version-literal: historical 1.21 -->

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Expecting env vars to update | Environment variables are resolved when the container is created | Roll the Deployment (`kubectl rollout restart`) after ConfigMap changes |
| Using `subPath` while expecting live updates | A `subPath` mount is bound to one file at container start | Use a full ConfigMap volume for in-place updates, or plan a restart |
| Storing secrets in ConfigMaps | ConfigMap data is plain text through normal API reads | Move sensitive values to Secrets or an approved external secret system |
| Creating the ConfigMap in the wrong namespace | ConfigMaps are namespaced and Pod references do not cross namespaces | Recreate or apply the ConfigMap in the Pod's namespace and verify with `-n` |
| Typing the wrong key name | Kubernetes matches exact key strings and does not infer intent | Inspect `kubectl get configmap NAME -o yaml` and match the Pod reference exactly |
| Mounting over a populated directory | A volume mount hides image files at the mount path | Mount into an empty directory or use `subPath` for one file |
| Quoting values in an env file | `--from-env-file` keeps quotation marks as part of the value | Write `KEY=value` without quotes, or strip them in the application |
| Assuming `envFrom` drops odd key names | Older documentation describes skipped keys and an `InvalidEnvironmentVariableNames` event | Expect every `data` key to arrive as written; use `prefix`, explicit `env` entries, or `kubectl set env --from` for conventional names |
| Editing an immutable ConfigMap | `immutable: true` forbids changes to `data` and `binaryData` | Create a new versioned ConfigMap and update the Pod template reference |

## Quiz

**Question 1. Exercise scenario:** A developer updates a ConfigMap with new database connection settings and confirms the object is correct with `kubectl get configmap app-config -o yaml`. The Pods of a Deployment still use the old settings, and the Pod template shows `envFrom` under the container. What should you check and what change makes the new values appear?

A. Wait for the kubelet to update the process environment within the sync period.
B. Run `kubectl rollout restart` on the Deployment, because environment variables are resolved when a container is created.
C. Add `items` to the ConfigMap volume because `envFrom` needs file path mapping.
D. Convert the ConfigMap to a Secret because Secrets update environment variables live.

<details>
<summary>Answer and reasoning</summary>

B is correct because values consumed through `env` or `envFrom` are resolved when the kubelet creates the container, and `rollout restart` replaces the Pods through an ordinary rolling update. A is wrong because the kubelet's periodic updates apply to mounted volumes, not to a running process environment. C is wrong because `items` belongs to ConfigMap volume projection, not environment injection. D is wrong because Secrets have the same startup behavior when consumed as environment variables.

</details>

**Question 2. Exercise scenario:** You mount a ConfigMap at `/etc/nginx/conf.d/`, and nginx fails because the default file that came from the image is no longer visible. Which diagnosis best explains the failure, and which fix preserves the image's other files?

A. The ConfigMap is in the wrong namespace; recreate it in `kube-system`.
B. The volume mount hides the image directory; mount one key as a file with `subPath`.
C. The ConfigMap is too large; split it into several smaller ConfigMaps.
D. The image cannot read ConfigMaps; rebuild nginx with the file included.

<details>
<summary>Answer and reasoning</summary>

B is correct because a volume mounted at a directory path replaces the container's view of that directory. A is wrong because a namespace mismatch would keep the Pod in `ContainerCreating` before this filesystem symptom appeared, and `kube-system` is not a general fix. C is unrelated unless the API rejected the ConfigMap. D gives up the main benefit of runtime configuration and is not required for nginx to read a mounted file.

</details>

**Question 3. Exercise scenario:** A Pod in the `production` namespace references `app-config` through `envFrom`. `kubectl get configmap app-config` from your shell shows the expected object, but the Pod's container is waiting with reason `CreateContainerConfigError` and the message `configmap "app-config" not found`. What is the most likely explanation?

A. The ConfigMap exists in a different namespace than the Pod.
B. ConfigMaps cannot be referenced by Pods created from YAML.
C. The ConfigMap must be immutable before a Pod can consume it.
D. The Pod can only consume ConfigMaps through `subPath`.

<details>
<summary>Answer and reasoning</summary>

A is correct because ConfigMaps are namespaced, and a Pod reference resolves only inside the Pod's namespace. The shell command most likely used the default namespace or a different current context namespace; `kubectl get configmap app-config -n production` would show the gap. B is wrong because YAML is the normal declarative way to reference ConfigMaps. C is wrong because immutability is optional, and D is wrong because Pods can consume ConfigMaps through environment variables and volumes.

</details>

**Question 4. Exercise scenario:** An application expects a file named `/etc/app/application.properties`, but your ConfigMap key is `app.properties`. You want the mounted filename to match the application without changing the image. Which approach is best?

A. Use `items` to map the key `app.properties` to the path `application.properties`.
B. Store the value under `binaryData` so Kubernetes renames it automatically.
C. Put the file name in an environment variable and hope the app discovers it.
D. Add `immutable: true` because immutable ConfigMaps remap file names.

<details>
<summary>Answer and reasoning</summary>

A is correct because `items` lets the Pod volume map a ConfigMap key to a specific projected file path. B is wrong because `binaryData` holds base64-encoded bytes, not filename remapping. C is unreliable unless the application already supports that environment variable. D is wrong because immutability controls whether data can change, not how keys become paths.

</details>

**Question 5. Exercise scenario:** A ConfigMap holds `LOG_LEVEL=info` and a key `app.properties` whose value is a whole properties file. A Pod imports it with `envFrom` on a {{exam-version ckad}} cluster, and a teammate expects `app.properties` to be skipped with a warning event, the way an older tutorial shows `envFrom` skipping keys. What actually happens?

A. The kubelet skips `app.properties` and records an `InvalidEnvironmentVariableNames` event.
B. The Pod is rejected at admission because `app.properties` is not a valid variable name.
C. Both keys become environment variables; `app.properties` holds the whole file and is readable with `printenv app.properties`, but not as a shell variable.
D. The kubelet renames the key to `APP_PROPERTIES` before injecting it.

<details>
<summary>Answer and reasoning</summary>

C is correct because the current kubelet imports every `data` key through `envFrom`, and relaxed environment variable validation accepts any printable ASCII name without `=`. A is wrong on a {{exam-version ckad}} cluster: since 1.30 the kubelet skips no key, and even from 1.8 through 1.29 it skipped only names that failed the old variable-name rule (for a key imported without a prefix, only one starting with a digit, such as `1st-key`), which `app.properties` passed. B is wrong because there is nothing to reject: `envFrom` names are not validated against the ConfigMap's keys at admission, and the relaxed rule accepts the name anyway. D describes `kubectl set env --from`, which rewrites names in the Pod template, not what the kubelet does with `envFrom`. <!-- exam-version-literal: historical 1.29 1.30 -->

</details>

**Question 6. Exercise scenario:** A sidecar watches files under `/etc/routes`, and you need route updates to appear without rebuilding the image or restarting the Pod. The image has no important files under `/etc/routes`. Which ConfigMap consumption method best fits, and how long should you expect an update to take?

A. Full ConfigMap volume mounted at `/etc/routes`, paired with application reload behavior; usually within the kubelet sync period of one minute plus the watch delay.
B. `envFrom`, because all keys become route files automatically.
C. `subPath` mount for every route file, because `subPath` is the only live-updating path.
D. Literal creation only, because file-based ConfigMaps cannot update.

<details>
<summary>Answer and reasoning</summary>

A is correct because a full ConfigMap volume receives in-place updates from the kubelet on its periodic sync, and the sidecar's file-watching behavior can react to those changes. B is wrong because `envFrom` creates environment variables, not files. C is wrong because `subPath` mounts never receive later ConfigMap updates. D is wrong because ConfigMaps created from files or literals can both be mounted as volume files and both update.

</details>

**Question 7. Exercise scenario:** You want configuration changes to be reviewed, versioned, and rolled out with a Deployment template change rather than edited in place. Your teammate marks `app-config` as `immutable: true` and later runs `kubectl edit` to change one value. What happens, and which design matches the operating model?

A. The edit succeeds because `kubectl edit` bypasses immutability; keep one mutable `app-config` forever.
B. The API server rejects the change to `data`; create versioned immutable ConfigMaps and update the Pod template reference during release.
C. The edit succeeds but running Pods never see it; put all configuration into image labels instead.
D. The edit removes `immutable: true` automatically; store unrelated applications in one ConfigMap so there is only one object to review.

<details>
<summary>Answer and reasoning</summary>

B is correct because an immutable ConfigMap rejects any change to `data` or `binaryData` (and any attempt to unset `immutable`) with ``field is immutable when `immutable` is set``, and versioned names make every configuration change a Pod template change with rollout history. A is wrong because every client, including `kubectl edit`, goes through the same API validation. C misuses image metadata and does not provide runtime files or environment variables. D is wrong on both counts: immutability cannot be reverted, and one shared object increases blast radius.

</details>

## Hands-On Exercise

Exercise scenario: create ConfigMaps from every source `kubectl` supports, consume them as environment variables and as files, watch which consumers follow an update, break references on purpose, and lock a release ConfigMap with `immutable: true`. Everything happens inside a kind cluster that this exercise creates and deletes.

This exercise was NOT EXECUTED for this revision of the lesson. Each task states the expected result, derived from the Kubernetes 1.37 and kind v0.33.0 behaviour cited in Sources, not from a recorded run: record what your cluster actually shows, and when it differs, treat the difference as the thing to explain. <!-- exam-version-literal: example 1.37 -->

### Success Criteria

- [ ] Create ConfigMaps from literals, files, a directory, an env file, and a dry-run manifest, and predict each key and value.
- [ ] Show that `env` overrides `envFrom`, that `prefix` renames imported keys, and that `envFrom` imports file-shaped keys as written.
- [ ] Prove that a volume file updates in place while an environment variable and a `subPath` file keep the old value until a rollout.
- [ ] Read the waiting reason, message, and events for a missing ConfigMap, a missing key, and a missing volume item, and show what `optional: true` changes.
- [ ] Show which changes an immutable ConfigMap refuses and which it allows.
- [ ] Remove the lab cluster and its run directory with the ownership-checked cleanup.

### Setup

You need Docker with a running daemon, kind v0.33.0, and a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block first refuses to run if this shell already records a lab cluster, so a second Setup cannot overwrite the first run's names. It checks the `kubectl` client minor and stops outside 1.36 to 1.38, checks that Docker answers, and records the ID of the Docker daemon that answered, so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. It writes that ID into a `docker-id` file in the run directory before it creates the cluster, so the record survives a lost shell. Each refusal prints its reason and leaves the block with a non-zero exit status, so a script or an `&&` chain that runs the exercise stops there instead of going on without a cluster. It makes a private, empty directory with `mktemp -d` and derives a per-run cluster name from that directory's random suffix, so two runs never share a name. It creates the cluster with the Docker provider from the `kindest/node:v1.37.0` image pinned by digest (the digest the kind v0.33.0 release notes publish for that image, recorded in `docs/pins/kubernetes.yaml`) and writes the cluster's kubeconfig only into the run's directory, so your usual kubeconfig is not changed. It then creates the `cm-lab` namespace. The block defines `cmlab`, which runs `kubectl` with this run's kubeconfig, its context `kind-<cluster name>`, the `cm-lab` namespace, and a `kubectl` cache directory inside the run directory on every call, so discovery and HTTP caches for this cluster never land in your home directory. <!-- exam-version-literal: example 1.36 1.38 -->

Every Pod in the exercise uses the `busybox:1.37.0` image pinned by its Docker Hub index digest; that tag is a BusyBox release, not a Kubernetes version.

```bash
cmlab() {
  command kubectl --kubeconfig "${CMLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$CMLAB_DIR/cache" \
    --context "kind-${CMLAB_CLUSTER:?run the Setup block first}" --namespace cm-lab "$@"
}
cmlab_must_fail() {  # usage: cmlab_must_fail '<text the error must contain>' <command...>
  local out
  if out=$("${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
cmlab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${CMLAB_CREATED:-} || -n ${CMLAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${CMLAB_CLUSTER:-unknown}'; run cmlab_cleanup first." >&2; false
elif [[ -z $cmlab_minor || $cmlab_minor -lt 36 || $cmlab_minor -gt 38 ]]; then
  echo "kubectl client minor '${cmlab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! docker info >/dev/null 2>&1; then
  echo 'This lab needs a running Docker daemon; start it first.' >&2; false
elif ! CMLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $CMLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset CMLAB_DOCKER_ID; false
else
  CMLAB_DIR=$(mktemp -d /tmp/ckad-cmlab.XXXXXXXX) &&
    CMLAB_CLUSTER=ckad-cmlab-$(printf %s "${CMLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$CMLAB_DOCKER_ID" > "$CMLAB_DIR/docker-id" &&
    printf 'CMLAB_DIR=%s\nCMLAB_CLUSTER=%s\nCMLAB_DOCKER_ID=%s\n' "$CMLAB_DIR" "$CMLAB_CLUSTER" "$CMLAB_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$CMLAB_CLUSTER" \
      --kubeconfig "$CMLAB_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    CMLAB_CREATED=true &&
    command kubectl --kubeconfig "$CMLAB_DIR/kubeconfig" --cache-dir "$CMLAB_DIR/cache" \
      --context "kind-$CMLAB_CLUSTER" create namespace cm-lab &&
    cmlab wait --for=create serviceaccount/default --timeout=30s --request-timeout=5s &&
    cmlab version
fi
```

Continue only when the block printed the `CMLAB_DIR=...`, `CMLAB_CLUSTER=...` and `CMLAB_DOCKER_ID=...` lines, kind reported the cluster ready, `namespace/cm-lab created` and then `serviceaccount/default condition met` appeared, and `cmlab version` shows a server version of `v1.37.0`. Stop if cluster creation fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the empty directory with `kept_id=$(<"$CMLAB_DIR/docker-id"); rm -f "${CMLAB_DIR:?run the Setup block first}/docker-id" && rmdir "$CMLAB_DIR" && unset CMLAB_DIR CMLAB_CLUSTER CMLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$CMLAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$CMLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails, so the cluster can survive a failed Setup. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `CMLAB_CREATED=true` and then the Cleanup block below. If the listing succeeds and does not show the name, remove the run's directory with `rm -f "${CMLAB_DIR:?run the Setup block first}/kubeconfig"; kept_id=$(<"$CMLAB_DIR/docker-id"); rm -f "${CMLAB_DIR:?run the Setup block first}/docker-id" && rmdir "$CMLAB_DIR" && unset CMLAB_DIR CMLAB_CLUSTER CMLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$CMLAB_DIR/docker-id"; false; }`.

Setup waits up to 30 seconds for the namespace's `default` ServiceAccount. A [controller](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-controller) creates that account shortly after the namespace, and [Pod admission](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-admission-controller) rejects a Pod while the account is missing. If a wait fails, do not start Task 1. Run `cmlab get serviceaccount default --request-timeout=5s` to see whether the account is still missing or the API reports an access or connection problem. Then run [Cleanup](#cleanup) in this shell, resolve any access or connection problem, and run Setup again.

In a new terminal `cmlab` does not exist: `cmlab: command not found` means that nothing ran, so return to the Setup terminal. Where the function exists but `CMLAB_DIR` or `CMLAB_CLUSTER` is unset, it cannot silently fall back to another cluster either: Bash prints `CMLAB_DIR: run the Setup block first` and runs nothing. Even with the variables pasted into another terminal, the lab kubeconfig contains only this run's cluster.

Every command this exercise expects `kubectl` or the API server to refuse runs through `cmlab_must_fail`, which keeps the command inside an `if`, so the refusal is the normal path and does not end a shell that has `errexit` set. An `UNEXPECTED:` line means the command was accepted or failed for a different reason: stop and explain the difference before going on.

### Task 1: Create ConfigMaps From Every Source

Write two input files into a `files` directory inside the run directory, then create one ConfigMap from literals, one from files with a default and a custom key, one from the whole directory, and one from an env file. Before running the block, predict the keys of `dir-config` and the stored value of `GREETING`.

```bash
mkdir -p -- "${CMLAB_DIR:?run the Setup block first}/files" &&
  printf '%s\n' 'database.host=db.example.com' 'database.port=5432' >"${CMLAB_DIR:?run the Setup block first}/files/app.properties" &&
  printf '%s\n' '# comments and blank lines are skipped' '' 'APP_MODE=production' 'GREETING="hello world"' '  LOG_LEVEL=info' >"${CMLAB_DIR:?run the Setup block first}/files/app.env"
cmlab create configmap literal-config --from-literal=APP_COLOR=blue --from-literal=APP_MODE=production
cmlab create configmap file-config --from-file="$CMLAB_DIR/files/app.properties" \
  --from-file=application.properties="$CMLAB_DIR/files/app.properties"
cmlab create configmap dir-config --from-file="$CMLAB_DIR/files/"
cmlab create configmap env-config --from-env-file="$CMLAB_DIR/files/app.env"
cmlab get configmap dir-config -o go-template='{{range $k, $v := .data}}{{$k}}{{"\n"}}{{end}}'
cmlab get configmap env-config -o jsonpath='{.data}{"\n"}'
cmlab get configmap file-config -o jsonpath='{.data.application\.properties}'
```

Expected results: four `configmap/<name> created` lines. The `dir-config` keys are `app.env` and `app.properties`, one per regular file, each holding the whole file. The `env-config` data prints as `{"APP_MODE":"production","GREETING":"\"hello world\"","LOG_LEVEL":"info"}`: the comment and blank lines are gone, the leading spaces before `LOG_LEVEL` were stripped, and the quotation marks around `hello world` are part of the value. The last command prints the two `database.` lines, stored under the custom key `application.properties`.

Now try three commands that should fail, and a dry run that should create nothing.

```bash
cmlab_must_fail 'cannot add key "MODE", another key by that name already exists' \
  cmlab create configmap dup-config --from-literal=MODE=a --from-literal=MODE=b &&
cmlab_must_fail 'from-env-file cannot be combined with from-file or from-literal' \
  cmlab create configmap mixed-config --from-env-file="$CMLAB_DIR/files/app.env" --from-literal=EXTRA=1 &&
cmlab_must_fail '"bad key" is not a valid key name for a ConfigMap' \
  cmlab create configmap bad-key --from-literal='bad key=1' &&
cmlab create configmap dry-config --from-literal=K=v --dry-run=client -o yaml &&
cmlab_must_fail 'configmaps "dry-config" not found' cmlab get configmap dry-config
```

Each refusal runs through `cmlab_must_fail`, which requires the task's message, so a refusal is the normal path and does not end a shell that has `errexit` set; an `UNEXPECTED:` line means `kubectl` or the API server accepted something it should have refused, or refused it for a different reason, so stop and explain it. Expected results: each refusal prints `Failed as expected:` and the error text. The first contains `error: cannot add key "MODE", another key by that name already exists in Data for ConfigMap "dup-config"`; the second `error: from-env-file cannot be combined with from-file or from-literal`; the third starts `error: "bad key" is not a valid key name for a ConfigMap` and quotes the allowed characters. The dry run prints a ConfigMap manifest named `dry-config` in namespace `cm-lab` with `K: v` under `data`, and the final `get` fails with `Error from server (NotFound): configmaps "dry-config" not found`, proving nothing was sent.

- [ ] Predicted the keys of `dir-config` before reading them.
- [ ] Explained why `GREETING` keeps its quotes.
- [ ] Recorded the three refusals and the empty result of the dry run.

### Task 2: Environment Variables, Prefixes, and Overrides

Create a Pod that imports `literal-config` with `envFrom`, imports `file-config` with the prefix `CFG_`, overrides `APP_MODE` with an explicit `env` entry, and maps `APP_COLOR` to a differently named variable. Predict the value of `APP_MODE` and whether `CFG_app.properties` exists.

```bash
cmlab apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: env-pod
spec:
  terminationGracePeriodSeconds: 5
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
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
cmlab wait --for=condition=Ready pod/env-pod --timeout=180s
cmlab exec env-pod -- printenv APP_COLOR APP_MODE COLOR
cmlab exec env-pod -- printenv CFG_app.properties
```

Expected results: `pod/env-pod created` and `pod/env-pod condition met`. The first `printenv` prints `blue`, `override`, and `blue` on three lines: the explicit `env` entry for `APP_MODE` won over the value from `envFrom`. The second prints the two `database.` lines: the kubelet imported the file-shaped key `app.properties` with the prefix in front and the name otherwise unchanged. `printenv` reads the process environment directly, which is why it can show a name a shell could not expand.

Compare that with `kubectl set env`, which writes explicit `env` entries into a Pod template and renames keys on the way.

```bash
cmlab create deployment setenv-demo --image=busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec -- sleep 3600
cmlab set env deployment/setenv-demo --from=configmap/file-config
cmlab get deployment setenv-demo \
  -o jsonpath='{range .spec.template.spec.containers[0].env[*]}{.name}{" <- "}{.valueFrom.configMapKeyRef.key}{"\n"}{end}'
```

Expected results: `deployment.apps/setenv-demo created`; then two warnings, `key app.properties transferred to APP_PROPERTIES` and `key application.properties transferred to APPLICATION_PROPERTIES`, and `deployment.apps/setenv-demo env updated`. The last command prints `APP_PROPERTIES <- app.properties` and `APPLICATION_PROPERTIES <- application.properties`, in either order.

- [ ] Explained which source won for `APP_MODE` and why.
- [ ] Contrasted the variable names `envFrom` produced with the names `kubectl set env --from` wrote.

### Task 3: Watch Which Consumers Follow an Update

Create a ConfigMap with one key, then a Deployment whose container reads that key three ways: as an environment variable, through a full volume at `/etc/live` with `defaultMode: 0440`, and as a single `subPath` file at `/etc/pinned/message`. The block also defines two helpers: `cmlab_show_live` prints the three views from the Deployment's Pod, and `cmlab_wait_file` re-reads one file every 5 seconds, for up to 3 minutes, until it shows an expected value. The helper checks the exit status of `kubectl exec` separately from its output, so a failing command stops the wait with an error instead of being compared as an empty value.

```bash
cmlab_show_live() {
  cmlab exec deploy/live -- sh -c 'echo "env=$MESSAGE volume=$(cat /etc/live/message) subPath=$(cat /etc/pinned/message)"'
}
cmlab_wait_file() {  # usage: cmlab_wait_file <pod or deploy/name> <file> <expected content>
  local attempt out
  for attempt in {1..36}; do
    out=$(cmlab exec "$1" -- cat "$2") || {
      echo "kubectl exec into $1 failed; fix that before waiting." >&2; return 1;
    }
    if [[ $out == "$3" ]]; then
      echo "$2 shows '$3' after about $(( (attempt - 1) * 5 )) seconds."; return 0
    fi
    sleep 5
  done
  echo "$2 did not show '$3' within 3 minutes." >&2
  return 1
}
cmlab create configmap live-config --from-literal=message=v1
cmlab apply -f - <<'EOF'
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
      terminationGracePeriodSeconds: 5
      containers:
      - name: app
        image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
        command: ['sleep', '3600']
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
cmlab rollout status deployment/live --timeout=180s
cmlab_show_live
cmlab exec deploy/live -- ls -la /etc/live
cmlab exec deploy/live -- stat -L -c '%a %n' /etc/live/message
cmlab_must_fail 'Read-only file system' \
  cmlab exec deploy/live -- sh -c 'echo changed >/etc/live/message'
```

Expected results: the rollout reports `deployment "live" successfully rolled out`, and `cmlab_show_live` prints `env=v1 volume=v1 subPath=v1`. The listing of `/etc/live` shows `message -> ..data/message`, a `..data` symlink pointing at a hidden directory whose name starts with `..` and the current date, and that directory itself. `stat` prints `440 /etc/live/message`, the `defaultMode` you set. The write fails with a shell error that ends in `Read-only file system`, and `kubectl` reports that the command terminated with a non-zero exit code. The write runs through `cmlab_must_fail`, which requires `Read-only file system`, so the refusal is the normal path and does not end a shell that has `errexit` set; an `UNEXPECTED:` line means the volume accepted the write or failed for another reason.

Now change the value, wait for the volume to follow, and read all three views again.

```bash
cmlab patch configmap live-config --type merge -p '{"data":{"message":"v2"}}'
cmlab_wait_file deploy/live /etc/live/message v2
cmlab_show_live
```

Expected results: `configmap/live-config patched`; then `/etc/live/message shows 'v2' after about N seconds.`, where N is usually at most about 90 (the one-minute default sync period plus the watch delay; kind does not change either default). `cmlab_show_live` then prints `env=v1 volume=v2 subPath=v1`: the volume followed the update, while the environment variable and the `subPath` file kept the value from container start. If the wait reports a failed `kubectl exec`, read the error before going on; if it times out, check `cmlab get configmap live-config -o yaml` for the new value.

Finally, replace the Pod with a rollout and confirm that new containers see the new value everywhere. The block records the old Pod's name first and waits for that Pod to disappear, so `deploy/live` can only select the new Pod.

```bash
old_pod=$(cmlab get pods -l app=live -o jsonpath='{.items[0].metadata.name}') && [[ -n $old_pod ]] &&
  echo "old pod: $old_pod" &&
  cmlab rollout restart deployment/live &&
  cmlab rollout status deployment/live --timeout=180s &&
  cmlab wait --for=delete pod/"$old_pod" --timeout=120s &&
  cmlab_show_live &&
  cmlab get deployment live -o jsonpath='{.spec.template.metadata.annotations}{"\n"}'
```

Expected results: the old Pod's name, `deployment.apps/live restarted`, a successful rollout, the wait returning once the old Pod is gone, then `env=v2 volume=v2 subPath=v2`, and an annotations map containing `kubectl.kubernetes.io/restartedAt` with the restart time. If any step fails, the chain stops at that step; read its message before repeating the block.

- [ ] Recorded `env=v1 volume=v2 subPath=v1` and the time the volume took to update.
- [ ] Explained why the `..data` symlink lets the volume update atomically and why `subPath` cannot follow it.
- [ ] Confirmed that the rollout, not the ConfigMap edit, changed the environment variable.

### Task 4: Break References and Read the Evidence

Create four Pods: one whose `envFrom` names a ConfigMap that does not exist, one whose `configMapKeyRef` names a missing key, one whose volume `items` lists a missing key, and one with the same missing references marked `optional: true`. Predict which Pods start.

```bash
cmlab apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: missing-cm
spec:
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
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
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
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
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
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
  terminationGracePeriodSeconds: 5
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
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
cmlab wait --for=jsonpath='{.status.containerStatuses[0].state.waiting.reason}'=CreateContainerConfigError \
  pod/missing-cm pod/missing-key --timeout=180s
cmlab get pods missing-cm missing-key \
  -o jsonpath='{range .items[*]}{.metadata.name}{": "}{.status.containerStatuses[0].state.waiting.message}{"\n"}{end}'
cmlab wait --for=condition=Ready pod/optional-refs --timeout=180s
cmlab_must_fail 'command terminated with exit code 1' \
  cmlab exec optional-refs -- printenv NOPE
cmlab get pod missing-item -o jsonpath='{.status.phase}{"\n"}'
cmlab get events --field-selector involvedObject.name=missing-item,reason=FailedMount \
  -o jsonpath='{range .items[*]}{.message}{"\n"}{end}'
```

Expected results: four `pod/<name> created` lines, then `condition met` for `missing-cm` and `missing-key`. Their messages read `missing-cm: configmap "absent-config" not found` and `missing-key: couldn't find key NOPE in ConfigMap cm-lab/literal-config`. `optional-refs` becomes Ready; `printenv NOPE` prints no value and `kubectl` reports `command terminated with exit code 1`, because the optional variable is simply absent. The `printenv` runs through `cmlab_must_fail`, which requires that text, so the expected failure does not end a shell that has `errexit` set; an `UNEXPECTED:` line means the variable exists or the command failed for another reason. `missing-item` stays in phase `Pending`, and its `FailedMount` event message ends in `configmap references non-existent config key: nope`. The kubelet retries the mount with a growing delay, so if the events command prints nothing yet, run it again after about 30 seconds.

Repair one failure without touching the Pod: create the missing ConfigMap and watch `missing-cm` start on the kubelet's next retry.

```bash
cmlab create configmap absent-config --from-literal=NOW=present
cmlab wait --for=condition=Ready pod/missing-cm --timeout=180s
cmlab exec missing-cm -- printenv NOW
```

Expected results: `configmap/absent-config created`, `pod/missing-cm condition met` once the kubelet retries container creation (its back-off can take up to a few minutes), and `present`.

- [ ] Matched each broken reference to its waiting reason or event.
- [ ] Explained why `optional: true` turned a startup failure into an absent variable.

### Task 5: Lock a Release ConfigMap

Create an immutable ConfigMap, then try to change its data, add a label, and flip `immutable` back. Predict which of the three succeed.

```bash
cmlab apply -f - <<'EOF'
apiVersion: v1
kind: ConfigMap
metadata:
  name: release-config-v1
immutable: true
data:
  FEATURE_X: "off"
EOF
cmlab_must_fail 'data: Forbidden: field is immutable' \
  cmlab patch configmap release-config-v1 --type merge -p '{"data":{"FEATURE_X":"on"}}'
cmlab label configmap release-config-v1 release=v1
cmlab_must_fail 'immutable: Forbidden' \
  cmlab patch configmap release-config-v1 --type merge -p '{"immutable":false}'
cmlab apply -f - <<'EOF'
apiVersion: v1
kind: ConfigMap
metadata:
  name: release-config-v2
immutable: true
data:
  FEATURE_X: "on"
EOF
cmlab get configmap release-config-v2 -o jsonpath='{.immutable} {.data.FEATURE_X}{"\n"}'
```

As in Task 1, each expected refusal runs through `cmlab_must_fail`, and an `UNEXPECTED:` line means the API server accepted the change or refused it for a different reason. Expected results: `configmap/release-config-v1 created`. The data patch fails with an error naming `The ConfigMap "release-config-v1" is invalid` and ``data: Forbidden: field is immutable when `immutable` is set``. The label succeeds with `configmap/release-config-v1 labeled`, because metadata stays mutable. The second patch fails the same way, naming `immutable: Forbidden`. The last two commands create `release-config-v2` as a new immutable object (`configmap/release-config-v2 created`) and print `true on`; a Deployment would now switch to it by changing its reference, which is a Pod template change and therefore a rollout.

- [ ] Recorded which of the three changes the API server refused.
- [ ] Explained how a versioned name turns a configuration change into a rollout.

### Practice Drills

Use these as timed repetitions in the same cluster after the tasks; each takes under two minutes once the commands are familiar. Every command still goes through `cmlab`, so the drills cannot reach another cluster.

```bash
# Drill 1: generate a ConfigMap manifest without creating it, then apply the file
cmlab create configmap drill1 --from-literal=KEY1=value1 --from-literal=KEY2=value2 --dry-run=client -o yaml >"${CMLAB_DIR:?run the Setup block first}/files/drill1.yaml"
cmlab apply -f "$CMLAB_DIR/files/drill1.yaml"

# Drill 2: mount one key under a new filename with items, and list what the container sees
cmlab run drill2 --image=busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec \
  --restart=Never --dry-run=client -o yaml -- sleep 3600 >"${CMLAB_DIR:?run the Setup block first}/files/drill2.yaml"
# Edit drill2.yaml: add a configMap volume for drill1 with items (key KEY1, path key1.conf)
# and a volumeMount at /config, then:
cmlab apply -f "$CMLAB_DIR/files/drill2.yaml"
cmlab wait --for=condition=Ready pod/drill2 --timeout=180s
cmlab exec drill2 -- ls /config

# Drill 3: delete mixed resource types in one command
cmlab delete pod/drill2 configmap/drill1
```

Expected results: Drill 1 writes the manifest and prints `configmap/drill1 created`. Drill 2 lists only `key1.conf`, because `items` selected one key and renamed it. Drill 3 prints `pod "drill2" deleted from cm-lab namespace` and `configmap "drill1" deleted from cm-lab namespace`.

### Cleanup

Remove only what Setup created: this run's kind cluster (which also removes every exercise object) and the run's private directory. The function refuses to run unless this session created the cluster and `CMLAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `CMLAB_DIR`, so a directory and a name restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create. It also refuses, keeping everything, unless the run directory still holds the `docker-id` record Setup wrote, with the same ID as `CMLAB_DOCKER_ID`, and Docker still answers from that daemon, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by its per-run name with the Docker provider and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's `kubectl` cache directory, the input files and the kubeconfig. It removes the daemon record and the directory last, and only when nothing else is left in the directory, so a rerun still finds the record. It never touches another kind cluster, your usual kubeconfig, or your own `kubectl` cache.

```bash
cmlab_cleanup() {
  local clusters daemon recorded extra
  [[ ${CMLAB_CREATED:-} == true && -n ${CMLAB_CLUSTER:-} && -d ${CMLAB_DIR:-} && -n ${CMLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $CMLAB_DIR =~ ^/tmp/ckad-cmlab\.[[:alnum:]]{8}$ ||
    $CMLAB_CLUSTER != "ckad-cmlab-$(printf %s "${CMLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$CMLAB_DIR and $CMLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$CMLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$CMLAB_DOCKER_ID" ]]; then
    echo "The daemon record $CMLAB_DIR/docker-id is missing or differs from CMLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run cmlab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$CMLAB_CLUSTER" --kubeconfig "$CMLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $CMLAB_DIR until deletion of $CMLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$CMLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $CMLAB_CLUSTER; run cmlab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$CMLAB_DIR/cache" "$CMLAB_DIR/files" && rm -f -- "$CMLAB_DIR/kubeconfig" && if ! extra=$(find "$CMLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $CMLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$CMLAB_DIR/docker-id" && rmdir -- "$CMLAB_DIR" || { printf '%s\n' "$recorded" > "$CMLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $CMLAB_CLUSTER and $CMLAB_DIR."
  unset CMLAB_CREATED CMLAB_CLUSTER CMLAB_DIR CMLAB_DOCKER_ID cmlab_minor old_pod
  unset -f cmlab cmlab_must_fail cmlab_show_live cmlab_wait_file
}
if ! cmlab_cleanup; then
  echo "cmlab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected result: kind prints `Deleting cluster "ckad-cmlab-..."`, then the final line reads `Removed kind cluster ckad-cmlab-<suffix> and /tmp/ckad-cmlab.<suffix>.` There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. If Cleanup reports that the run directory holds files this lab did not create, you saved other files there: move them out of the run directory, keep this shell and its variables, and run the Cleanup block again; the daemon record is still in place, the cluster is already gone, kind treats deleting it again as a no-op, and the block re-checks the listing before it removes the record and the empty directory. Do not remove the run directory by hand, because the run's variables would stay set and the Cleanup block could no longer find its state. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `rm -f "${CMLAB_DIR:?run the Setup block first}/kubeconfig" "$CMLAB_DIR/kubeconfig.lock"` and run the Cleanup block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, recover in a new one with the `CMLAB_DIR=...` and `CMLAB_DOCKER_ID=...` lines Setup printed (if you no longer have them, `ls -d /tmp/ckad-cmlab.*` shows run directories; take the daemon ID from the run's own record with `CMLAB_DOCKER_ID=$(<"$CMLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone). Set `CMLAB_DIR` and `CMLAB_DOCKER_ID` to those values. The cluster name is `ckad-cmlab-` plus the directory's suffix in lower case; set `CMLAB_CLUSTER` to that name, run `CMLAB_CREATED=true`, and run the Cleanup block: it refuses a directory and a name that Setup did not make together, deletes the cluster through the run's own kubeconfig with `KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "${CMLAB_CLUSTER:?}" --kubeconfig "${CMLAB_DIR:?}/kubeconfig"`, so kind never touches your usual kubeconfig, and still finishes removing the directory when the cluster was already deleted before the session was lost. Do this only for a run directory you know this exercise created.

## Learner check

> When you delete mixed resource types in one `kubectl delete` command, use slash notation such as `kubectl delete pod/NAME configmap/NAME` so each argument names both the resource type and the object.

A Deployment imports a ConfigMap with `envFrom` and also mounts it as a volume. After you patch one value, which of the two views changes in the running Pod, roughly when, and what single command makes the other view match? Then explain what would change in your answer if the volume were mounted with `subPath`.

## Sources

Each entry names what it backs. Kubernetes behaviour was checked on 2026-11-30 against the current kubernetes.io pages (which serve the Kubernetes 1.37 documentation), the v1.37.0 source tag, and the 1.35 to 1.37 changelogs, which list no ConfigMap behaviour change; where the documentation and the v1.37.0 source disagree, the lesson follows the source and says so. kind behaviour was checked against the kind v0.33.0 release notes and source, and the BusyBox image digest against Docker Hub, on the same date. <!-- exam-version-literal: historical 1.35 1.37 -->

- [CKAD Curriculum v1.37 (CNCF)](https://github.com/cncf/curriculum/blob/main/CKAD_Curriculum_v1.37.pdf) — "Understand ConfigMaps" under Application Environment, Configuration and Security. <!-- exam-version-literal: example 1.37 -->
- [ConfigMaps](https://kubernetes.io/docs/concepts/configuration/configmap/) — `data` and `binaryData`, the 1 MiB limit, key characters and the no-overlap rule, consumption through `env`, `envFrom` and volumes, mounted ConfigMaps updated on the kubelet's periodic sync through the cache chosen by `configMapAndSecretChangeDetectionStrategy`, no updates for environment variables or `subPath` mounts, and immutable ConfigMaps (stable since 1.21) that protect against edits and let the kubelet close its watches. <!-- exam-version-literal: historical 1.21 -->
- [Configure a Pod to Use a ConfigMap](https://kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/) — `kubectl create configmap` from directories, files, custom keys, literals and env files (comments and blank lines skipped, quotation marks kept, repeatable `--from-env-file`), `envFrom`, `items`, `optional` references, and the restrictions on namespaces and static Pods. Two of its statements no longer match the source below: that `envFrom` skips invalid keys with an `InvalidEnvironmentVariableNames` event, and that the kubelet reads mounted ConfigMaps through a TTL cache by default (the default strategy is `Watch`, as the ConfigMaps concept page says).
- [Volumes: configMap](https://kubernetes.io/docs/concepts/storage/volumes/#configmap), [Using subPath](https://kubernetes.io/docs/concepts/storage/volumes/#using-subpath) and [Projected Volumes](https://kubernetes.io/docs/concepts/storage/projected-volumes/) — read-only ConfigMap volumes, `defaultMode`, `items`, `subPath` mounts that receive no updates, and projected volume sources.
- [kubectl create configmap, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_configmap.go) and [the env-file reader, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/util/env_file.go) — regular files only from a directory, no custom key for a directory, non-UTF-8 files stored under `binaryData`, the duplicate-key error, `from-env-file cannot be combined with from-file or from-literal`, leading whitespace stripped, values split at the first `=`, a value taken from the environment when a line has no `=`, env-file keys checked as environment variable names, and `--append-hash`. <!-- exam-version-literal: example 1.37 -->
- [kubelet environment variables, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go) and [kuberuntime container start, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container.go) — every `data` key imported by `envFrom` with its `prefix` and no name check, explicit `env` entries overriding `envFrom`, `binaryData` never read for environment variables, `optional` handling, the `couldn't find key ... in ConfigMap` error, and `CreateContainerConfigError` carrying the error text as its message. The same file in [v1.29.0](https://github.com/kubernetes/kubernetes/blob/v1.29.0/pkg/kubelet/kubelet_pods.go) still skipped an `envFrom` name, checked after adding any `prefix`, that failed `IsEnvVarName`, with `InvalidEnvironmentVariableNames`; [v1.30.0](https://github.com/kubernetes/kubernetes/blob/v1.30.0/pkg/kubelet/kubelet_pods.go) no longer does. <!-- exam-version-literal: example 1.29 1.30 1.37 -->
- [Kubernetes feature gates, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go) and [name validation, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apimachinery/pkg/util/validation/validation.go) — `RelaxedEnvironmentVariableValidation` alpha in 1.30, beta in 1.32 and GA and locked on since 1.34; relaxed names as printable ASCII without `=`; ConfigMap keys of letters, digits, `-`, `_` and `.`, at most 253 characters, not `.`, `..` or starting with `..`. <!-- exam-version-literal: historical 1.30 1.32 1.34 --> <!-- exam-version-literal: example 1.37 -->
- [Core API validation, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go) — the 1 MiB limit over the combined values of `data` and `binaryData`, `duplicate of key present in binaryData`, and ``field is immutable when `immutable` is set`` for `data`, `binaryData` and `immutable`. <!-- exam-version-literal: example 1.37 -->
- [ConfigMap volume plugin, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/configmap/configmap.go) and [atomic writer, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/util/atomic_writer.go) — read-only mounts, the default file mode `0644`, `configmap references non-existent config key`, optional volumes, and atomic updates through a timestamped directory and the `..data` symlink. <!-- exam-version-literal: example 1.37 -->
- [Kubelet configuration defaults, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go) and [KubeletConfiguration (v1beta1)](https://kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/) — `syncFrequency` one minute and `configMapAndSecretChangeDetectionStrategy` `Watch` by default, with `Cache` and `Get` as alternatives; [kind v0.33.0 kubeadm configuration](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/kubeadm/config.go) sets neither field. <!-- exam-version-literal: example 1.37 -->
- [kubectl set env, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/set/set_env.go) and [rollout restart, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/objectrestarter.go) — `--from=configmap/...` writing `configMapKeyRef` entries with names upper-cased and non-alphanumeric characters replaced by `_` plus the `transferred to` warning, `--prefix` and `--keys`; and the `kubectl.kubernetes.io/restartedAt` annotation with the paused-Deployment refusal. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) and [v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) — `subPath` reliability fixes only (recovery of corrupted mount points, FUSE and GlusterFS disruptions, a Windows handle leak), no change to ConfigMap update semantics; [v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md) — the separate `EnvFiles` feature (`fileKeyRef`) promoted to beta, not used in this lesson. <!-- exam-version-literal: historical 1.35 1.36 1.37 -->
- [Secrets](https://kubernetes.io/docs/concepts/configuration/secret/) and [Encrypting Confidential Data at Rest](https://kubernetes.io/docs/tasks/administer-cluster/encrypt-data/) — why sensitive values belong in Secrets and how they are protected at rest.
- [Namespaces](https://kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/) and [Configuration Best Practices](https://kubernetes.io/docs/concepts/configuration/overview/) — namespace scoping of references and general configuration guidance.
- [Managing Secrets and ConfigMaps with Kustomize](https://kubernetes.io/docs/tasks/manage-kubernetes-objects/kustomization/#configmapgenerator) — `configMapGenerator` and the content-hash name suffix.
- [kubectl reference: kubectl create configmap](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_configmap/) — the command's flags and examples.
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` digest used by the lab (also in `docs/pins/kubernetes.yaml`) and "You *must* use the `@sha256` digest".
- [busybox on Docker Hub](https://hub.docker.com/_/busybox) — the `busybox:1.37.0` tag; its index digest `sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec` was read from the registry on 2026-11-30 and pins every lab Pod.
- [Version Skew Policy: kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl is supported within one minor version of `kube-apiserver`, so 1.36 to 1.38 for the 1.37 lab cluster. <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- [The Twelve-Factor App: Config](https://12factor.net/config) — the motivation for keeping configuration out of the image.

## Next Module

[Module 4.2: Secrets](../module-4.2-secrets/) - Manage sensitive data securely.
