---
title: "Module 4.2: Secrets"
slug: k8s/ckad/part4-environment/module-4.2-secrets
revision_pending: false
sidebar:
  order: 2
lab:
  id: ckad-4.2-secrets
  url: https://killercoda.com/kubedojo/scenario/ckad-4.2-secrets
  duration: "45 min"
  difficulty: intermediate
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - CKAD competency "Create & consume Secrets" (Application Environment, Configuration and Security)
>
> **Time to Complete**: 45-60 minutes
>
> **Prerequisites**: [Module 4.1: ConfigMaps](../module-4.1-configmaps/), basic shell commands, and base64 encoding
>
> **Exam environment**: The CKAD exam runs Kubernetes {{exam-version ckad}}. Every claim in this lesson was checked against the [Kubernetes 1.37 documentation](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/) and `v1.37.0` source; the hands-on exercise uses a pinned Kubernetes 1.37 `kind` node image. <!-- exam-version-literal: example 1.37 -->

---

## Learning Outcomes

After completing this module, you will be able to:

- **Create** generic, file-based, TLS, and docker-registry Secrets with `kubectl` and declarative YAML without leaking credentials into local files or shell commands.
- **Configure** Pods to consume Secrets through environment variables, `envFrom`, volume mounts, key projection, file modes, and `imagePullSecrets`.
- **Diagnose** authentication, `CreateContainerConfigError`, `FailedMount`, and `ImagePullBackOff` failures caused by encoding, naming, key, namespace, or type mistakes.
- **Evaluate** Kubernetes Secret security boundaries, including base64 encoding, RBAC, encryption at rest, and exposure through logs, annotations, or process environments.

---

## Why This Module Matters

A **Secret** is a Kubernetes API object that holds small amounts of sensitive data—passwords, API tokens, TLS private keys, or container registry credentials—so you never bake them into a container image or Pod manifest ([Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/)).

Here is how a Secret moves through a cluster:

1. You create the Secret inside a **namespace** (an isolated logical group of objects).
2. The API server stores it in **etcd** (the cluster's key-value store, serialized as protobuf by default per [`kube-apiserver`](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/)). When you read a Secret back as JSON or YAML, Kubernetes displays its `data` values in **base64**—a text encoding for arbitrary bytes, **not** encryption.
3. When a Pod references the Secret, the **kubelet** (the node agent that starts containers) fetches it and delivers decoded bytes into the container as environment variables or mounted files.

Think of a ConfigMap as a bulletin board inside a namespace, and a Secret as a safe deposit box. Putting credentials in a dedicated object lets the cluster guard them separately with access controls and memory-backed mounts, though the box still hands plain bytes to any authorized Pod—and still needs locks around it.

Consider a classic production failure: a web Pod starts cleanly in staging, but production rejects every database login. The Secret exists, the key name is right, and the username in the logs matches. The culprit is a single invisible byte: someone ran `echo 'mypassword' | base64` instead of `echo -n`, appending a trailing newline (`\n`) to the encoded password. Secrets fail silently like that when you guess instead of checking structure and byte counts.

---

## Creating and Inspecting Secrets

A Secret belongs to one namespace, holds key-value entries under `data`, and carries a `type` (default `Opaque`). Every key name under `data` or `stringData` may contain letters, digits, `-`, `_`, and `.`, may be at most 253 characters long, and cannot be `.`, `..`, or start with `..` ([Restrictions on key names](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#restriction-names-data), [`ValidateSecret` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L8088-L8101)). Each Secret is capped at [1 MiB of total decoded `data` bytes](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#restriction-data-size).

### Imperative creation (`kubectl create secret`)

[`kubectl create secret generic`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_secret_generic/) base64-encodes values for you and rejects duplicate keys before contacting the API server. Adding `--dry-run=client -o yaml` previews the manifest locally without touching a cluster.

```bash
# Preview: key-value pairs from literals
kubectl create secret generic db-secret --dry-run=client -o yaml \
  --from-literal=username=admin \
  --from-literal=password='example-password'
```

Use `--from-file` when credentials already live in files ([Managing Secrets using kubectl](https://v1-37.docs.kubernetes.io/docs/tasks/configmap-secret/managing-secret-using-kubectl/#use-source-files)). `--from-file` stores the file's exact bytes, so create text credential files with `printf '%s'` (or `echo -n`) whenever a trailing newline would break authentication.

```bash
# Preview: build a Secret from temporary files in a private directory
d=$(mktemp -d)
printf '%s' 'admin' > "$d/username" && printf '%s' 'example-password' > "$d/password"
kubectl create secret generic db-secret-file --dry-run=client -o yaml \
  --from-file="$d/username" --from-file="$d/password"
rm -f "${d:?}/username" "${d:?}/password" && rmdir "${d:?}"
```

> **Warning:** Passing real passwords as `--from-literal` arguments records them in shell history and terminal logs, and committing real Secret manifests to Git leaves them in repository history even after later edits. Use placeholder values in practice, and feed real credentials from a secret manager or automation outside labs.

### Declarative manifests: `data` vs `stringData`

In YAML, `data` holds base64-encoded bytes ([Managing Secrets using configuration files](https://v1-37.docs.kubernetes.io/docs/tasks/configmap-secret/managing-secret-using-config-file/)):

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: db-secret-yaml
type: Opaque
data:
  username: YWRtaW4=      # base64 of 'admin'
  password: bXlzZWNyZXQ=  # base64 of 'mysecret'
```

Pause and predict: if you run `echo 'mypassword' | base64` instead of `printf '%s' 'mypassword' | base64`, what bytes does the application receive after Kubernetes decodes the Secret?

<details>
<summary>Answer</summary>

Plain `echo` appends a newline (`\n`), producing `bXlwYXNzd29yZAo=` instead of `bXlwYXNzd29yZA==`. Kubernetes decodes that to `mypassword\n` (11 bytes) instead of `mypassword` (10 bytes), so exact byte comparison rejects the password while logs look normal.

</details>

To avoid encoding by hand, use the write-only `stringData` field ([Working with Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#working-with-secrets)). The API server base64-encodes every `stringData` entry into `data` (where `stringData` wins on any key present in both fields) and omits `stringData` on reads.

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: db-secret-stringdata
type: Opaque
stringData:
  username: admin
  password: mysecret
```

Keep two caveats in mind for `stringData`:

1. [`stringData` does not work well with server-side apply](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#working-with-secrets).
2. Client-side `kubectl apply` saves the applied manifest—plain-text `stringData` included—in the `kubectl.kubernetes.io/last-applied-configuration` annotation on the Secret (`kubectl create` does not write that annotation).

### Inspecting and decoding safely

Check structure—name, type, and key names—before decoding any value ([Managing Secrets using kubectl](https://v1-37.docs.kubernetes.io/docs/tasks/configmap-secret/managing-secret-using-kubectl/#verify-the-secret)). To verify whether a stored password has a stray newline without printing the password on screen, pipe the decoded key into `wc -c`. When a key contains a dot (such as `tls.crt`), escape the dot in JSONPath (`{.data.tls\.crt}`) so `kubectl` does not split it as a nested field ([JSONPath support](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/jsonpath/#use-with-kubectl)).

```bash
# List metadata and key names without printing values
kubectl get secret SECRET_NAME -n NAMESPACE
kubectl get secret SECRET_NAME -n NAMESPACE -o go-template='{{range $k, $v := .data}}{{$k}}{{"\n"}}{{end}}'

# Count decoded bytes of one key without printing the value
kubectl get secret SECRET_NAME -n NAMESPACE -o jsonpath='{.data.password}' | base64 -d | wc -c

# Decode a single key (escape dots in key names such as tls.crt)
kubectl get secret SECRET_NAME -n NAMESPACE -o jsonpath='{.data.tls\.crt}' | base64 -d && echo
```

When comparing changes with [`kubectl diff`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_diff/), Kubernetes masks values under top-level `data` by default unless you pass `--show-secrets` (added in 1.36; [`diff.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/diff/diff.go#L173)), though annotations such as `last-applied-configuration` remain unmasked. <!-- exam-version-literal: historical 1.36 -->

---

## Secret Types

A Secret's `type` is a validation contract, not just a label ([Secret types](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#secret-types), [`ValidateSecret` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L8103-L8159)). Once created, `type` is immutable ([`ValidateSecretUpdate` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L8165-L8168)). If a live workload points at a wrongly typed Secret, create a new Secret with the right type, roll workloads onto it, and delete the old Secret only after the rollout is healthy.

| Type | Purpose | Required keys or validation |
|------|---------|-----------------------------|
| `Opaque` (default) | Arbitrary application data | Valid key names, total decoded size <= 1 MiB |
| `kubernetes.io/dockerconfigjson` | `~/.docker/config.json` registry auth | `.dockerconfigjson` key containing JSON (the kubelet requires inline `auths`) |
| `kubernetes.io/dockercfg` | Legacy `~/.dockercfg` registry auth | `.dockercfg` key containing JSON |
| `kubernetes.io/tls` | TLS certificate and private key | Both `tls.crt` and `tls.key` keys present |
| `kubernetes.io/basic-auth` | Basic authentication | At least one of `username` or `password` |
| `kubernetes.io/ssh-auth` | SSH credentials | Non-empty `ssh-privatekey` |
| `kubernetes.io/service-account-token` | Legacy long-lived ServiceAccount token | Non-empty `kubernetes.io/service-account.name` annotation |
| `bootstrap.kubernetes.io/token` | Node bootstrap tokens (`kube-system`) | `token-id` (6 chars) and `token-secret` (16 chars) ([Bootstrap token Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#bootstrap-token-secrets)) |

### Private registry Secrets (`docker-registry`)

For private image pulls through `imagePullSecrets`, the kubelet reads only `kubernetes.io/dockerconfigjson` (or legacy `kubernetes.io/dockercfg`) Secrets and ignores `Opaque` Secrets ([Images: specifying `imagePullSecrets`](https://v1-37.docs.kubernetes.io/docs/concepts/containers/images/#specifying-imagepullsecrets-on-a-pod)). [`kubectl create secret docker-registry`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_secret_docker-registry/) builds the `.dockerconfigjson` payload; `--docker-server` defaults to `https://index.docker.io/v1/` ([`create_secret_docker.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_secret_docker.go#L122)) and `--docker-email` is optional.

```bash
kubectl create secret docker-registry my-registry --dry-run=client -o yaml \
  --docker-server=registry.example.com \
  --docker-username=example-user \
  --docker-password='example-registry-password'
```

Watch for a common trap when importing `~/.docker/config.json` with `--from-file=.dockerconfigjson=... --type=kubernetes.io/dockerconfigjson`: if `docker login` uses a desktop credential store (`credsStore` or `credHelpers`), the file contains no inline `auth` entry under `auths` ([Log in to Docker Hub](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/pull-image-private-registry/#log-in-to-docker-hub)). The API server accepts that JSON, yet the kubelet builds its keyring strictly from `auths` ([`secrets.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/credentialprovider/secrets/secrets.go#L42-L58)), so pulls fail until you pass credentials directly or supply inline `auths`.

Reference the Secret in `spec.imagePullSecrets` inside the Pod's own namespace ([Using `imagePullSecrets`](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-imagepullsecrets)), or attach it to a **ServiceAccount**—when a Pod using that ServiceAccount leaves `spec.imagePullSecrets` empty, admission copies the ServiceAccount's list onto the Pod ([`admission.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/serviceaccount/admission.go#L169-L174)).

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: private-image-demo
spec:
  imagePullSecrets:
  - name: my-registry
  containers:
  - name: app
    image: registry.example.com/team/app:1.0
```

On Kubernetes {{exam-version ckad}}, `KubeletEnsureSecretPulledImages` is Beta and enabled by default (with default policy `NeverVerifyPreloadedImages` in [`defaults.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go#L317-L318)), so another Pod using `IfNotPresent` can reuse a cached secret-pulled image only if its credentials match or pass re-verification against the registry ([Ensure image pull credential verification](https://v1-37.docs.kubernetes.io/docs/concepts/containers/images/#ensureimagepullcredentialverification)). If you rotate a pull Secret in place on a warm node, `v1.37.0` can still match the Secret's coordinates (`UID`, `Namespace`, `Name`) against the cached pull record ([`image_pull_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/images/pullmanager/image_pull_manager.go#L284-L318)), so test rotated pull credentials with `imagePullPolicy: Always` or on a cold node.

### TLS, `basic-auth`, and `ssh-auth`

A `kubernetes.io/tls` Secret requires keys `tls.crt` and `tls.key` ([TLS Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#tls-secrets)). [`kubectl create secret tls`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_secret_tls/) checks locally with `tls.X509KeyPair` that the certificate matches the private key ([`create_secret_tls.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_secret_tls.go#L213-L223)).

```bash
kubectl create secret tls my-tls --dry-run=client -o yaml \
  --cert=tls.crt --key=tls.key
```

If you write a TLS Secret by hand, naming the keys `cert` and `key` fails validation with `data[tls.crt]: Required value` and `data[tls.key]: Required value`. The API server checks key presence only, not certificate parsing, so placeholder PEM text passes API validation and fails only when a controller or server loads it. Similarly, `kubernetes.io/basic-auth` and `kubernetes.io/ssh-auth` standardize key names without adding encryption.

---

## Consuming Secrets in Pods

A Pod consumes Secrets as **environment variables** (best for short text values; POSIX environments cannot carry NUL bytes) or as **files in a mounted volume** (preserves arbitrary binary bytes, supports automatic refresh, and avoids process-environment dumps) ([Distribute Credentials Securely Using Secrets](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/)). You cannot edit `env`, `envFrom`, or `volumes` on a running Pod in place ([`ValidatePodUpdate` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L5859-L6002)); recreate the Pod or update its Deployment.

### Single environment variable (`secretKeyRef`)

Use `env[].valueFrom.secretKeyRef` to inject one Secret key into one environment variable ([Define a container environment variable from a single Secret](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/#define-a-container-environment-variable-with-data-from-a-single-secret)). If the Secret or key is missing and `optional: true` is unset, the container waits in `CreateContainerConfigError` ([`kubelet_pods.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L938-L945), [`kuberuntime_container.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container.go#L69)).

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: app-secret-env
spec:
  containers:
  - name: app
    image: nginx
    env:
    - name: DB_PASSWORD
      valueFrom:
        secretKeyRef:
          name: db-secret
          key: password
```

### Importing all keys (`envFrom`)

`envFrom` imports every key of a Secret as an environment variable, with an optional `prefix` (explicit `env` entries override `envFrom` on name collisions) ([Configure all key-value pairs in a Secret as container environment variables](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/#configure-all-key-value-pairs-in-a-secret-as-container-environment-variables)).

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: app-secret-envfrom
spec:
  containers:
  - name: app
    image: nginx
    envFrom:
    - prefix: APP_
      secretRef:
        name: db-secret
```

Older Kubernetes releases skipped `envFrom` keys that failed strict C-identifier or digit checks. Since Kubernetes 1.30 (`RelaxedEnvironmentVariableValidation`, GA and locked on since 1.34 in [`kube_features.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go#L2048-L2052)), the `v1.37.0` kubelet skips no valid Secret key ([`kubelet_pods.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L827-L855))—even hyphenated or dotted keys such as `db-password` and `tls.crt` are imported verbatim (read them with `printenv`, since POSIX shells cannot expand `$db-password`). The [Kubernetes 1.37 Secrets concept page](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-secrets-as-environment-variables) still mentions skipping non-conforming keys, while the `v1.37.0` kubelet imports them all. On Kubernetes 1.38, remove `RelaxedEnvironmentVariableValidation` from `--feature-gates` ([relaxed validation stays on without the gate](https://github.com/kubernetes/kubernetes/blob/v1.38.0/CHANGELOG/CHANGELOG-1.38.md#L491)), and [`AtomicWriteVolumeUserFields` is beta and on by default](https://github.com/kubernetes/kubernetes/blob/v1.38.0/CHANGELOG/CHANGELOG-1.38.md#L581) so you can set a volume file's owner UID with `defaultUser`. Use `envFrom` deliberately, because any key later added to the Secret automatically appears in newly started containers. <!-- exam-version-literal: historical 1.30 1.34 --> <!-- exam-version-literal: example 1.37 1.38 -->

### Secret volumes (mounted files)

Mounting a Secret as a volume creates one file per key inside the container ([Using Secrets as files from a Pod](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-secrets-as-files-from-a-pod)). On Linux nodes, the kubelet stores Secret volumes in memory-backed **tmpfs** rather than durable disk and removes them when the Pod is deleted ([`secret.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/secret/secret.go#L56)); on nodes with swap enabled, `tmpfs` pages stay out of swap when the kernel supports `noswap` (Linux 6.3+ or backport) ([Swap memory management](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/swap-memory-management/#memory-backed-volumes)). The Secret volume plugin always mounts read-only ([`secret.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/secret/secret.go#L168)), and writing `readOnly: true` on `volumeMounts` makes that intent explicit.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: app-secret-vol
spec:
  containers:
  - name: app
    image: nginx
    volumeMounts:
    - name: secret-volume
      mountPath: /etc/secrets
      readOnly: true
  volumes:
  - name: secret-volume
    secret:
      secretName: db-secret
```

Pause and predict: what does `ls -l /etc/secrets` show inside the container, and why do the filenames matter?

<details>
<summary>Answer</summary>

Each key becomes a file with the same name (`/etc/secrets/password`), implemented as a symlink into a hidden `..data` directory (`password -> ..data/password`) so the kubelet can swap updated files atomically. If your app expects `/etc/secrets/db-password`, remap the key with `items`.

</details>

### File permissions (`defaultMode`) and key projection (`items`)

Mounted Secret files default to POSIX mode `0644` unless you set `defaultMode` on the volume or `mode` on an `items` entry ([Set POSIX permissions for Secret keys](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/#set-posix-permissions-for-secret-keys)). Use `0400` when the container runs as the owning UID (`root` by default); for a non-root container, pair `0440` with Pod-level `securityContext.fsGroup`. YAML accepts octal (`0400`), while JSON requires decimal (`256`). Because visible entries are symlinks (`lrwxrwxrwx`), check real permissions with `stat -L`.

Use `items` to expose only chosen keys and rename them to specific relative paths ([Project Secret keys to specific file paths](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/#project-secret-keys-to-specific-file-paths)). Naming a missing key in `items` (without `optional: true`) keeps the Pod in `Pending` / `ContainerCreating` with a `FailedMount` event ending in `references non-existent secret key: <key>` ([`secret.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/secret/secret.go#L285)).

```yaml
volumes:
- name: secret-volume
  secret:
    secretName: db-secret
    defaultMode: 0400  # Octal in YAML; decimal 256 in JSON
    items:
    - key: password
      path: db-password
```

```text
┌─────────────────────────────────────────────────────────────┐
│                    Secrets Flow                             │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Create Secret                                              │
│  ┌─────────────────────────────────────┐                    │
│  │ kubectl create secret generic       │                    │
│  │   db-secret --from-literal=...      │                    │
│  └─────────────────────────────────────┘                    │
│                    │                                        │
│                    ▼                                        │
│  Stored in etcd (protobuf by default; base64 in YAML/JSON)  │
│  ┌─────────────────────────────────────┐                    │
│  │ data:                               │                    │
│  │   pass: bXlzZWNyZXQ=                │                    │
│  └─────────────────────────────────────┘                    │
│                    │                                        │
│         ┌──────────┴──────────┐                             │
│         ▼                     ▼                             │
│  ┌──────────────┐      ┌──────────────┐                     │
│  │ Environment  │      │   Volume     │                     │
│  │  Variable    │      │   (tmpfs)    │                     │
│  │              │      │              │                     │
│  │ $PASS=       │      │ /secrets/    │                     │
│  │ "mysecret"   │      │  pass file   │                     │
│  │ (text value) │      │ (exact bytes)│                     │
│  └──────────────┘      └──────────────┘                     │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### Update propagation

- **Environment variables** are resolved once when the container starts; updating the Secret does not change running processes until new Pods start.
- **Volume mounts** refresh automatically within the kubelet's `syncFrequency` (1 minute by default, [`defaults.go#L76-L77`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go#L76-L77)) plus the `configMapAndSecretChangeDetectionStrategy` cache delay (`Watch` by default, [`defaults.go#L268-L269`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go#L268-L269)).
- **`subPath` mounts** never receive automatic Secret updates ([Using Secrets as files from a Pod](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-secrets-as-files-from-a-pod)).
- **Application reload**: even when the kubelet updates a mounted file, an app that read the file once at startup keeps using the old credential until it reloads or restarts.

---

## Diagnosing Failures and Rotating Secrets

### Failure diagnosis map

Separate **pre-start failures** (missing Secret, missing key, or bad registry Secret—visible in Pod status and events) from **runtime failures** (wrong bytes or trailing newline, where the container starts and then fails authentication).

| Reference | Fault | What you observe in Kubernetes {{exam-version ckad}} |
|-----------|-------|------------------------------------------------------|
| `secretKeyRef` or `envFrom` | Secret absent in Pod's namespace | Container waits in `CreateContainerConfigError`: `secret "<name>" not found` |
| `secretKeyRef` | Key absent from Secret | Container waits in `CreateContainerConfigError`: `couldn't find key <key> in Secret <ns>/<name>` |
| Secret volume | Secret absent | Pod stays `Pending` (`ContainerCreating`); `FailedMount` event names the Secret |
| Secret volume `items` | Listed key absent | Pod stays `Pending` (`ContainerCreating`); `FailedMount` ends in `references non-existent secret key: <key>` |
| `imagePullSecrets` | Missing Secret, wrong type, or invalid auth | Pod enters `ErrImagePull` / `ImagePullBackOff`; missing pull Secret logs `FailedToRetrieveImagePullSecret` ([Pull an Image from a Private Registry](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/pull-image-private-registry/#create-a-pod-that-uses-your-secret)) |
| Any ref with `optional: true` | Secret or key absent | Container starts; no env value or file is created for the missing reference ([`kubelet_pods.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L835-L842), [`secret.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/secret/secret.go#L209)) |

```bash
# Inspect waiting messages and mount events before decoding values
kubectl get pod POD_NAME -n NAMESPACE \
  -o jsonpath='{range .status.containerStatuses[*]}{.name}{": "}{.state.waiting.reason}{" "}{.state.waiting.message}{"\n"}{end}'
kubectl get events -n NAMESPACE --field-selector involvedObject.name=POD_NAME,reason=FailedMount
```

### Namespace isolation and `optional: true`

Secret references—including `imagePullSecrets`—never cross namespaces ([Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/)). A Pod in `team-a` cannot read a Secret in `team-b`, so when a Secret appears missing, check the Pod's namespace first. Reserve `optional: true` for genuinely optional integrations with a deliberate fallback; for required credentials such as primary database passwords, a loud `CreateContainerConfigError` at startup is much easier to diagnose than a silent runtime failure later.

### Immutable Secrets and versioned rotation

Setting `immutable: true` on a Secret (stable since Kubernetes 1.21) locks its `data` permanently—it cannot be reverted to `false`—protecting against accidental edits and letting the kubelet close watches on the Secret to reduce API server load ([Immutable Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#secret-immutable)). Metadata labels and annotations can still change, and the Secret can still be deleted. <!-- exam-version-literal: historical 1.21 -->

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: db-secret-v1
immutable: true
stringData:
  password: example-password
```

Pause and predict: if a Secret has `immutable: true` and you patch `stringData.password`, where does the failure appear and which field does the error name?

<details>
<summary>Answer</summary>

The API server folds `stringData` into `data` before validating updates and rejects the patch without touching running Pods: ``The Secret "db-secret-v1" is invalid: data: Forbidden: field is immutable when `immutable` is set`` ([`ValidateSecretUpdate` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L8169-L8178)).

</details>

Rotation depends on whether the Secret is mutable or immutable:

- **Mutable Secret in place:** update the Secret, then run [`kubectl rollout restart`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_restart/) on the Deployment so new Pods read the updated environment variables or startup files.
- **Immutable versioned Secret (recommended for controlled rollouts):** create a new Secret (`db-cred-v2`) and update the Deployment's Pod template reference—using `kubectl set env deployment/NAME --from=secret/db-cred-v2 --keys=KEY` for `secretKeyRef`, or updating `volumes[].secret.secretName` or `imagePullSecrets`. Changing the Pod template triggers a rolling update while keeping `db-cred-v1` intact for rollback. (Setting a plain literal variable like `kubectl set env deployment/NAME DB_SECRET_NAME=db-cred-v2` does **not** rotate a kubelet-injected Secret; it only works if your app reads that name and calls the Kubernetes API itself.)

---

## Security Boundaries

Kubernetes Secrets separate sensitive data into its own API resource, while real protection comes from **RBAC**, **encryption at rest**, and **application hygiene** ([Good practices for Kubernetes Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/security/secrets-good-practices/)).

### ConfigMap vs Secret

| Feature | ConfigMap | Secret |
|---------|-----------|--------|
| Data encoding | Plain text (`data`) or base64 (`binaryData`) | Base64 (`data`); write-only plain text (`stringData`) |
| Size limit | 1 MiB | 1 MiB |
| Specialized types | No | Yes (`dockerconfigjson`, `tls`, `basic-auth`, `ssh-auth`, etc.) |
| Node volume storage | Node disk filesystem | Memory-backed `tmpfs` (`noswap` when kernel supports it) |
| Default volume mode | `0644` | `0644` |
| `kubectl diff` | Values shown | Top-level `data` masked unless `--show-secrets` |

### RBAC and indirect access

Anyone with `get` on a Secret can decode it ([Configure least-privilege access to Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#configure-least-privilege-access-to-secrets)). Unrestricted `list` or `watch` exposes every Secret in that namespace; scoping `list`/`watch` with `resourceNames` authorizes only requests that pass a matching `metadata.name` field selector ([Using RBAC Authorization](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/rbac/#referring-to-resources)). Among built-in user-facing ClusterRoles, `view` excludes Secrets while `edit` includes them ([User-facing roles](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/rbac/#user-facing-roles)).

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: secret-reader
rules:
- apiGroups: [""]
  resources: ["secrets"]
  resourceNames: ["db-secret"]
  verbs: ["get"]
```

Access can also be indirect ([Information security for Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#information-security-for-secrets)): a user who lacks `get` on Secrets can still expose one if they can create a Pod that mounts it, run `kubectl exec` into a Pod that consumes it, or run a container with `privileged: true` on a node (which can access all Secrets used on that node).

### Encryption at rest and hygiene

**Encryption at rest** protects Secret bytes in `etcd` via `kube-apiserver`'s `EncryptionConfiguration` ([Encrypting Confidential Data at Rest](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/encrypt-data/#providers)):

- `identity` (the default) stores data unencrypted.
- `aescbc`, `aesgcm`, and `secretbox` encrypt with keys stored on control-plane hosts.
- `kms` v2 (stable since Kubernetes 1.29) uses envelope encryption with an external KMS wrapping a per-API-server seed that derives single-use data encryption keys locally ([Using a KMS provider](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/kms-provider/#kms-encryption-and-per-object-encryption-keys)). `kms` v1 has been deprecated since 1.28 and disabled by default since 1.29 ([`apiserver/pkg/features/kube_features.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/features/kube_features.go#L404-L408)). <!-- exam-version-literal: historical 1.28 1.29 -->

If a teammate claims "Kubernetes Secrets are encrypted by default," clarify the three layers: `data` is base64 in JSON/YAML (not encrypted), `etcd` stores it unencrypted unless `EncryptionConfiguration` enables a provider, and authorized API clients and Pods still receive decoded bytes.

Finally, protect credentials inside applications: process environments often appear in crash dumps and debug endpoints, so prefer read-only Secret volumes for keys and passwords, keep unrelated workloads in separate Secrets, and remember that external secret managers syncing into Kubernetes Secrets inherit the same RBAC and rollout rules. Note also that since Kubernetes 1.24, ServiceAccounts no longer auto-create long-lived token Secrets—Pods receive short-lived bound tokens via TokenRequest, and unused legacy token Secrets are marked invalid after one year and deleted one year later by default (stable since 1.30; [Legacy ServiceAccount token cleaner](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#legacy-serviceaccount-token-cleaner), [`defaults.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/serviceaccount/config/v1alpha1/defaults.go#L41-L46)). <!-- exam-version-literal: historical 1.24 1.30 -->

---

## Decision Framework & Common Mistakes

Choose the delivery mechanism from what consumes the credential rather than defaulting to environment variables.

```mermaid
flowchart TD
  A[What consumes the value?] --> B{Kubelet pulls a private image?}
  B -- yes --> C[Use docker-registry Secret plus imagePullSecrets]
  B -- no --> D{Application expects files?}
  D -- yes --> E[Mount Secret volume with readOnly and defaultMode]
  D -- no --> F{Application expects env vars?}
  F -- yes --> G[Use secretKeyRef for specific keys]
  F -- no --> H[Adapt app config or use external secret integration]
  E --> I{Needs rotation without restart?}
  G --> J{Can env exposure be accepted?}
  I -- yes --> K[Ensure app rereads mounted files; avoid subPath]
  I -- no --> L[Plan a controlled Pod restart]
  J -- yes --> L
  J -- no --> E
```

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Encoding with plain `echo` | Appends `\n`, adding 1 byte to the decoded password | Use `printf '%s'`, `echo -n`, `stringData`, or `kubectl create secret` |
| Missing Secret or wrong namespace | Pod references a Secret name absent from its namespace | Read the waiting message; create the Secret in the Pod's namespace or fix the Pod spec and recreate (Secret names are immutable per [`objectmeta.go#L356`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apimachinery/pkg/api/validation/objectmeta.go#L356)) |
| Unescaped dots in JSONPath | `{.data.tls.crt}` splits on `.` and prints nothing | Escape the dot: `{.data.tls\.crt}` |
| Using `Opaque` for private pulls | Kubelet ignores non-docker-config Secrets in `imagePullSecrets` | Create a `docker-registry` Secret and list it in `imagePullSecrets` |
| Importing `config.json` with `credsStore` | Desktop credential store leaves `auths` without inline auth | Pass credentials to `kubectl create secret docker-registry` or supply inline `auths` |
| Checking `defaultMode` via `ls -l` | Visible volume entries are symlinks (`lrwxrwxrwx`) | Run `stat -L` or inspect targets under `..data` |
| Writing `defaultMode: 0400` in JSON | JSON has no octal literals | Use decimal `256` in JSON, or write YAML |
| Assuming Secret edits update running env vars | Container environments are fixed at container start | Run `kubectl rollout restart` or roll out a new versioned Secret |

---

## Quiz

<details>
<summary>A developer creates a Secret with <code>echo 'dbpass123' | base64</code> and places the output under <code>data.password</code>. The container starts, but database authentication fails every time. What should you check and why?</summary>

Check for a trailing newline. Plain `echo` appends `\n`, so Kubernetes decodes 10 bytes (`dbpass123\n`) instead of 9 (`dbpass123`). Count the decoded bytes without printing the password (`kubectl get secret SECRET_NAME -n NAMESPACE -o jsonpath='{.data.password}' | base64 -d | wc -c`), then recreate or update the Secret using `printf '%s'`, `echo -n`, `stringData`, or `kubectl create secret generic --from-literal`.

</details>

<details>
<summary>Your Pod is stuck in <code>CreateContainerConfigError</code> after adding <code>valueFrom.secretKeyRef</code> for <code>DB_PASSWORD</code>. The Secret exists. What is the next diagnostic step?</summary>

Read the container's waiting message (`kubectl describe pod POD_NAME` or `-o jsonpath='{.status.containerStatuses[0].state.waiting.message}'`), which names the exact fault such as `couldn't find key password in Secret <namespace>/<name>`. Compare the referenced key with the Secret's keys and confirm both objects share the same namespace before decoding any values.

</details>

<details>
<summary>An application Pod imports a Secret with <code>envFrom</code>, and a crash report later includes the database password. What design change reduces that exposure?</summary>

Mount the credential as a read-only Secret volume with a restrictive `defaultMode` (`0400` when the container runs as the file owner, or `0440` with `securityContext.fsGroup` for non-root) and configure the application to read the file instead of an environment variable. Mounted files live in `tmpfs` and stay out of automatic process-environment dumps.

</details>

<details>
<summary>A private-image Pod fails with <code>ImagePullBackOff</code>. The namespace has an <code>Opaque</code> Secret with <code>username</code> and <code>password</code> keys. Why does the pull fail?</summary>

The kubelet ignores `Opaque` Secrets in `imagePullSecrets`. It requires a `kubernetes.io/dockerconfigjson` (or legacy `kubernetes.io/dockercfg`) Secret in the Pod's namespace, created with `kubectl create secret docker-registry` and referenced under `spec.imagePullSecrets` (or on the Pod's ServiceAccount when `spec.imagePullSecrets` is empty).

</details>

<details>
<summary>You update a mutable Secret consumed by a Deployment via environment variables, but running Pods keep using the old password. Why, and how do you apply the new value?</summary>

The kubelet resolves environment variables only when starting a container and never rewrites the environment of running processes. Run `kubectl rollout restart deployment/DEPLOYMENT_NAME -n NAMESPACE` so new Pods start with the updated value.

</details>

<details>
<summary>A Pod mounts a Secret at <code>/etc/secrets</code>, but the app expects <code>/etc/secrets/db-password</code> while the Secret key is named <code>password</code>. Which field fixes this?</summary>

Add an `items` entry under `volumes[].secret` mapping `key: password` to `path: db-password`. By default, Kubernetes names each file after its Secret key; `items` selects and renames only the keys the container needs.

</details>

<details>
<summary>You hand-write a <code>kubernetes.io/tls</code> Secret with keys <code>cert</code> and <code>key</code>. What happens on apply, and what if the keys were named <code>tls.crt</code> and <code>tls.key</code> with placeholder text?</summary>

With `cert` and `key`, the API server rejects the Secret with `data[tls.crt]: Required value` and `data[tls.key]: Required value`. With `tls.crt` and `tls.key` containing placeholder text, the API server accepts the Secret because it checks key presence only; the failure surfaces later when a server or controller parses the certificate. `kubectl create secret tls` checks locally that the certificate matches the key.

</details>

<details>
<summary>A Secret named <code>db-secret-v1</code> has <code>immutable: true</code>. A teammate edits <code>stringData.password</code> and runs <code>kubectl apply</code>. What happens, and how should rotation work instead?</summary>

The API server folds `stringData` into `data` and rejects the update with ``data: Forbidden: field is immutable when `immutable` is set``. Running Pods keep working. To rotate, create a new Secret (`db-secret-v2`) and update the Deployment's Pod template reference (`secretKeyRef.name` or volume `secretName`) so new Pods roll out, keeping `db-secret-v1` until the rollout is healthy.

</details>

---

## Hands-On Exercise

In this exercise you spin up a disposable Kubernetes 1.37 `kind` cluster, create Secrets and see the trailing-newline bug firsthand, consume Secrets as environment variables and read-only `tmpfs` files, project a single key, diagnose `CreateContainerConfigError` and `FailedMount`, and rotate an immutable Secret on a Deployment. Every workload Pod uses the digest-pinned `busybox:1.37.0` image (`busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec`, a BusyBox release tag, not a Kubernetes version). Try each task from its **Goal** and **Hint** before opening **Solution**, then run **Check**. <!-- exam-version-literal: example 1.37 -->

### Setup

You need Docker running locally, `kind` (`v0.33.0`), and `kubectl` (client minor `1.36`–`1.38`).

```bash
kind get clusters            # kubedojo-ckad42 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-ckad42.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-ckad42 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

In another terminal, run the export line first.

---

### Task 1: Create Secrets, Decode a Dotted Key, and Prove the Newline Bug

**Goal:** Create namespace `secret-lab`, then create two `Opaque` Secrets inside it:
1. `app-secret` with `api-key=lab-api-key-placeholder`, `db-password=lab-db-password-placeholder`, and `tls.note=escape-dot-demo`.
2. `newline-demo` from two temporary files: `exact` containing `lab-pass` (8 bytes, no trailing newline) and `with-newline` containing `lab-pass` plus a trailing newline (9 bytes).

<details>
<summary>Hint</summary>

Create `secret-lab` with `kubectl create namespace`, create `app-secret` with `--from-literal`, and write `exact` (`printf '%s'`) and `with-newline` (`printf '%s\n'`) in a temporary directory from `mktemp -d` before running `--from-file`. To decode `tls.note` with JSONPath, escape the dot: `{.data.tls\.note}`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create namespace secret-lab
kubectl -n secret-lab create secret generic app-secret \
  --from-literal=api-key='lab-api-key-placeholder' \
  --from-literal=db-password='lab-db-password-placeholder' \
  --from-literal=tls.note='escape-dot-demo'
d=$(mktemp -d)
printf '%s' 'lab-pass' > "$d/exact" && printf '%s\n' 'lab-pass' > "$d/with-newline"
kubectl -n secret-lab create secret generic newline-demo \
  --from-file=exact="$d/exact" --from-file=with-newline="$d/with-newline"
rm -f "${d:?}/exact" "${d:?}/with-newline" && rmdir "${d:?}"
```

</details>

**Check:**

```bash
kubectl -n secret-lab get secret app-secret newline-demo
kubectl -n secret-lab get secret app-secret -o jsonpath='{.data.tls\.note}' | base64 -d && echo
kubectl -n secret-lab get secret newline-demo -o go-template='exact={{len (base64decode .data.exact)}} with-newline={{len (base64decode (index .data "with-newline"))}}{{"\n"}}'
```

This prints `app-secret` (`Opaque`, `3` keys) and `newline-demo` (`Opaque`, `2` keys), decodes `tls.note` as `escape-dot-demo`, and prints `exact=8 with-newline=9`. If a Secret is missing `kubectl` reports `NotFound`, an unescaped dot in JSONPath prints a blank line, and a trailing newline on `exact` (or missing newline on `with-newline`) shows matching byte counts instead of `8` and `9`.

---

### Task 2: Consume Keys as Environment Variables (`secretKeyRef` and `envFrom`)

**Goal:** In `secret-lab`, create a Pod named `secret-env` (digest-pinned `busybox:1.37.0`, `command: ['sleep', '3600']`) that maps `api-key` from `app-secret` to `API_KEY` via `valueFrom.secretKeyRef` and imports all keys of `app-secret` via `envFrom` with `prefix: APP_`.

<details>
<summary>Hint</summary>

Set both `env` (`valueFrom.secretKeyRef`) and `envFrom` (`prefix: APP_`, `secretRef.name: app-secret`) on the container, then wait for `condition=Ready`. Notice that Kubernetes {{exam-version ckad}} imports `APP_db-password` and `APP_tls.note` verbatim.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n secret-lab apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: secret-env
spec:
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
    env:
    - name: API_KEY
      valueFrom:
        secretKeyRef:
          name: app-secret
          key: api-key
    envFrom:
    - prefix: APP_
      secretRef:
        name: app-secret
EOF
kubectl -n secret-lab wait --for=condition=Ready pod/secret-env --timeout=120s
```

</details>

**Check:**

```bash
kubectl -n secret-lab get pod secret-env -o jsonpath='ref={.spec.containers[0].env[?(@.name=="API_KEY")].valueFrom.secretKeyRef.name}:{.spec.containers[0].env[?(@.name=="API_KEY")].valueFrom.secretKeyRef.key} envFrom={.spec.containers[0].envFrom[0].prefix}:{.spec.containers[0].envFrom[0].secretRef.name}{"\n"}'
kubectl -n secret-lab exec secret-env -- sh -c 'printf "API_KEY=%s\nAPP_db-password=%s\nAPP_tls.note=%s\n" "$API_KEY" "$(printenv APP_db-password)" "$(printenv APP_tls.note)"'
```

This prints `ref=app-secret:api-key envFrom=APP_:app-secret`, followed by `API_KEY=lab-api-key-placeholder`, `APP_db-password=lab-db-password-placeholder`, and `APP_tls.note=escape-dot-demo`. If `API_KEY` was hardcoded as a plain `value` or `envFrom` was omitted, `ref=:` or `envFrom=:` appears blank and `APP_db-password` / `APP_tls.note` print empty.

---

### Task 3: Mount a Secret as Read-Only `tmpfs` Files with `defaultMode: 0400`

**Goal:** In `secret-lab`, create a Pod named `secret-vol` (digest-pinned `busybox:1.37.0`, `command: ['sleep', '3600']`) that mounts `app-secret` at `/secrets` with `readOnly: true` and `defaultMode: 0400`.

<details>
<summary>Hint</summary>

Define a volume with `secret.secretName: app-secret` and `secret.defaultMode: 0400`, mount it at `/secrets` with `readOnly: true`, wait for `Ready`, and inspect real file permissions with `stat -L`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n secret-lab apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: secret-vol
spec:
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
    volumeMounts:
    - name: secrets
      mountPath: /secrets
      readOnly: true
  volumes:
  - name: secrets
    secret:
      secretName: app-secret
      defaultMode: 0400
EOF
kubectl -n secret-lab wait --for=condition=Ready pod/secret-vol --timeout=120s
```

</details>

**Check:**

```bash
kubectl -n secret-lab exec secret-vol -- ls -la /secrets
kubectl -n secret-lab exec secret-vol -- stat -L -c '%a %s %n' /secrets/api-key /secrets/db-password /secrets/tls.note
kubectl -n secret-lab exec secret-vol -- grep ' /secrets ' /proc/mounts
```

This shows `..data` symlinks for all three keys, target modes and byte sizes `400 23 /secrets/api-key`, `400 27 /secrets/db-password`, and `400 15 /secrets/tls.note`, and a `/proc/mounts` line matching `tmpfs /secrets tmpfs ro,...`. If `defaultMode: 0400` was omitted, `stat -L` prints `644` instead of `400`.

---

### Task 4: Project One Key to a Chosen Path (`items`)

**Goal:** In `secret-lab`, create a Pod named `secret-projected` (digest-pinned `busybox:1.37.0`, `command: ['sleep', '3600']`) that mounts **only** `db-password` from `app-secret` at `/config/db-password` with `readOnly: true` and mode `0400`, leaving `api-key` and `tls.note` absent from `/config`.

<details>
<summary>Hint</summary>

Under `volumes[].secret`, add `defaultMode: 0400` and `items` with `- key: db-password` and `path: db-password`, and mount the volume at `/config` with `readOnly: true` (do not use `subPath`).

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n secret-lab apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: secret-projected
spec:
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
    volumeMounts:
    - name: db
      mountPath: /config
      readOnly: true
  volumes:
  - name: db
    secret:
      secretName: app-secret
      defaultMode: 0400
      items:
      - key: db-password
        path: db-password
EOF
kubectl -n secret-lab wait --for=condition=Ready pod/secret-projected --timeout=120s
```

</details>

**Check:**

```bash
kubectl -n secret-lab exec secret-projected -- ls /config
kubectl -n secret-lab exec secret-projected -- stat -L -c '%a %s %n' /config/db-password
kubectl -n secret-lab exec secret-projected -- grep ' /config ' /proc/mounts
```

This lists `db-password` alone in `/config`, prints `400 27 /config/db-password`, and prints `tmpfs /config tmpfs ro,...`. If `items` was omitted, `ls /config` also lists `api-key` and `tls.note`; if `subPath` was used instead of `items`, `grep ' /config ' /proc/mounts` matches nothing.

---

### Task 5: Diagnose Broken References (`CreateContainerConfigError` and `FailedMount`) and Fix One

**Goal:** In `secret-lab`:
1. Create `secret-broken` referencing missing key `missing-key` from `app-secret` in env var `MISSING_VALUE` (`secretKeyRef`), and observe `CreateContainerConfigError`.
2. Create `secret-broken-vol` projecting missing key `missing-key` from `app-secret` to `/config/value` via volume `items`, and observe its `FailedMount` event.
3. Fix `secret-broken` by recreating it so `MISSING_VALUE` points to `db-password` (do **not** add `missing-key` to `app-secret`). Leave `secret-broken-vol` broken so the check confirms both states.

<details>
<summary>Hint</summary>

Pod `env` fields cannot be edited in place, so save `secret-broken`'s manifest to a temporary file, replace `missing-key` with `db-password`, and recreate the Pod with `kubectl -n secret-lab replace --force -f -`. Inspect `secret-broken-vol`'s mount error via `kubectl -n secret-lab get events --field-selector involvedObject.name=secret-broken-vol,reason=FailedMount`.

</details>

<details>
<summary>Solution</summary>

```bash
d=$(mktemp -d)
cat <<'EOF' > "$d/secret-broken.yaml"
apiVersion: v1
kind: Pod
metadata:
  name: secret-broken
spec:
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
    env:
    - name: MISSING_VALUE
      valueFrom:
        secretKeyRef:
          name: app-secret
          key: missing-key
EOF
kubectl -n secret-lab apply -f "$d/secret-broken.yaml"
kubectl -n secret-lab wait --for=jsonpath='{.status.containerStatuses[0].state.waiting.reason}'=CreateContainerConfigError pod/secret-broken --timeout=120s
kubectl -n secret-lab get pod secret-broken -o jsonpath='{.status.containerStatuses[0].state.waiting.message}{"\n"}'
```

```bash
kubectl -n secret-lab apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: secret-broken-vol
spec:
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
    volumeMounts:
    - name: cfg
      mountPath: /config
      readOnly: true
  volumes:
  - name: cfg
    secret:
      secretName: app-secret
      items:
      - key: missing-key
        path: value
EOF
sed 's/missing-key/db-password/' "${d:?}/secret-broken.yaml" | kubectl -n secret-lab replace --force -f -
rm -f "${d:?}/secret-broken.yaml" && rmdir "${d:?}"
kubectl -n secret-lab wait --for=condition=Ready pod/secret-broken --timeout=120s
```

</details>

**Check:**

```bash
kubectl -n secret-lab get pod secret-broken secret-broken-vol
kubectl -n secret-lab get events --field-selector involvedObject.name=secret-broken-vol,reason=FailedMount -o jsonpath='{range .items[*]}{.message}{"\n"}{end}'
kubectl -n secret-lab exec secret-broken -- sh -c 'printf "MISSING_VALUE=%s\n" "$MISSING_VALUE"'
```

This shows `secret-broken` `1/1 Running` and `secret-broken-vol` `0/1 ContainerCreating`, a `FailedMount` event containing `references non-existent secret key: missing-key`, and `MISSING_VALUE=lab-db-password-placeholder`. If you accidentally added `missing-key` to `app-secret`, `secret-broken-vol` starts running instead of staying `ContainerCreating`; if `secret-broken` was not recreated with `db-password`, it stays in `CreateContainerConfigError`.

---

### Challenge: Rotate an Immutable Secret on a Deployment

**Goal:** In `secret-lab`:
1. Create an immutable Secret `db-cred-v1` (`immutable: true`) with `DB_PASS: v1-example-pass` and verify that patching `db-cred-v1` is rejected by the API server.
2. Create a Deployment `web-rot` (digest-pinned `busybox:1.37.0`, running `sleep 3600`) that reads `DB_PASS` from `db-cred-v1` via `secretKeyRef`, and wait for the rollout.
3. Create a second immutable Secret `db-cred-v2` (`immutable: true`) with `DB_PASS: v2-example-pass`, update `deployment/web-rot` to reference `db-cred-v2`, wait for the rollout, and confirm the running Pod reads `v2-example-pass`.

<details>
<summary>Hint</summary>

Create `db-cred-v1` and `db-cred-v2` with `immutable: true` and `stringData.DB_PASS`. Wire and rotate `web-rot` cleanly with `kubectl -n secret-lab set env deployment/web-rot --from=secret/db-cred-v1 --keys=DB_PASS` (and then `--from=secret/db-cred-v2`), waiting after each change with `kubectl -n secret-lab rollout status deployment/web-rot --timeout=120s`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n secret-lab create -f - <<'EOF'
apiVersion: v1
kind: Secret
metadata:
  name: db-cred-v1
immutable: true
stringData:
  DB_PASS: v1-example-pass
EOF
kubectl -n secret-lab patch secret db-cred-v1 -p '{"stringData":{"DB_PASS":"attempted-edit"}}'
```

```bash
kubectl -n secret-lab create deployment web-rot \
  --image=busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec -- sleep 3600
kubectl -n secret-lab set env deployment/web-rot --from=secret/db-cred-v1 --keys=DB_PASS
kubectl -n secret-lab rollout status deployment/web-rot --timeout=120s
kubectl -n secret-lab create -f - <<'EOF'
apiVersion: v1
kind: Secret
metadata:
  name: db-cred-v2
immutable: true
stringData:
  DB_PASS: v2-example-pass
EOF
kubectl -n secret-lab set env deployment/web-rot --from=secret/db-cred-v2 --keys=DB_PASS
kubectl -n secret-lab rollout status deployment/web-rot --timeout=120s
```

</details>

**Check:**

```bash
kubectl -n secret-lab get secret db-cred-v1 db-cred-v2 -o custom-columns=NAME:.metadata.name,IMMUTABLE:.immutable
kubectl -n secret-lab get deploy web-rot -o jsonpath='ready={.status.readyReplicas}/{.spec.replicas} ref={.spec.template.spec.containers[0].env[0].valueFrom.secretKeyRef.name}:{.spec.template.spec.containers[0].env[0].valueFrom.secretKeyRef.key}{"\n"}'
kubectl -n secret-lab exec deploy/web-rot -- printenv DB_PASS
```

This prints `true` under `IMMUTABLE` for both `db-cred-v1` and `db-cred-v2`, `ready=1/1 ref=db-cred-v2:DB_PASS`, and `v2-example-pass` (and the earlier patch on `db-cred-v1` failed with ``field is immutable when `immutable` is set``). If `web-rot` still points at `db-cred-v1`, `ref=` shows `db-cred-v1:DB_PASS` and `printenv` prints `v1-example-pass`; if `immutable: true` was omitted, `IMMUTABLE` prints `<none>`.

---

### Cleanup

```bash
kind delete cluster --name kubedojo-ckad42
rm -f "$HOME/kubedojo-ckad42.yaml"
```

---

## Sources

- [CKAD Curriculum (CNCF)](https://github.com/cncf/curriculum/blob/master/CKAD_Curriculum.pdf) — "Create & consume Secrets" under Application Environment, Configuration and Security.
- [Secrets (Kubernetes 1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/) — built-in types, key naming rules, 1 MiB size limit, `stringData`, `tmpfs` volumes, `subPath` limits, `imagePullSecrets`, `immutable: true`, and security boundaries. <!-- exam-version-literal: example 1.37 -->
- [Distribute Credentials Securely Using Secrets](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/) — `secretKeyRef`, `envFrom`, Secret volumes, `items`, and `defaultMode`.
- [Managing Secrets using kubectl](https://v1-37.docs.kubernetes.io/docs/tasks/configmap-secret/managing-secret-using-kubectl/) and [Managing Secrets using configuration files](https://v1-37.docs.kubernetes.io/docs/tasks/configmap-secret/managing-secret-using-config-file/) — creation, `data` vs `stringData`, and inspection.
- [JSONPath support](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/jsonpath/#use-with-kubectl) — escaping dots in map keys (`{.data.tls\.crt}`).
- [`kubectl create secret generic`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_secret_generic/), [`tls`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_secret_tls/), [`docker-registry`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_secret_docker-registry/), [`kubectl diff`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_diff/), and [`kubectl rollout restart`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_restart/) — CLI creation, masking (`--show-secrets` in 1.36), and Deployment restarts. <!-- exam-version-literal: historical 1.36 -->
- [Kubernetes `v1.37.0` source](https://github.com/kubernetes/kubernetes/tree/v1.37.0) — [`validation.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go), [`objectmeta.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apimachinery/pkg/api/validation/objectmeta.go), [`kubelet_pods.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go), [`secret.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/secret/secret.go), [`defaults.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go), [`secrets.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/credentialprovider/secrets/secrets.go), [`image_pull_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/images/pullmanager/image_pull_manager.go), [`admission.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/serviceaccount/admission.go), [`kube_features.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go), and [Kubernetes 1.38 Changelog](https://github.com/kubernetes/kubernetes/blob/v1.38.0/CHANGELOG/CHANGELOG-1.38.md). <!-- exam-version-literal: example 1.38 -->
- [Pull an Image from a Private Registry](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/pull-image-private-registry/#log-in-to-docker-hub), [Images: `imagePullSecrets` and credential verification](https://v1-37.docs.kubernetes.io/docs/concepts/containers/images/#ensureimagepullcredentialverification), and [Swap memory management](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/swap-memory-management/#memory-backed-volumes).
- [Encrypting Confidential Data at Rest](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/encrypt-data/#providers), [Using a KMS provider](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/kms-provider/#kms-encryption-and-per-object-encryption-keys), [Using RBAC Authorization](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/rbac/), [Good practices for Kubernetes Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/security/secrets-good-practices/), and [Managing Service Accounts](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/).
- [`kind` v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — pinned `kindest/node:v1.37.0` digest.

## Next Module

[Module 4.3: Resource Requirements](../module-4.3-resources/) - Configure CPU and memory requests and limits so Pods ask for the compute they need without starving their neighbors.
