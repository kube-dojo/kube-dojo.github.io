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
> **Time to Complete**: 45-60 minutes — an unmeasured planning estimate for the reading and the exercise; lab cluster creation is excluded.
>
> **Prerequisites**: [Module 4.1: ConfigMaps](../module-4.1-configmaps/), basic shell commands and base64 encoding
>
> **Exam environment**: The CKAD exam environment runs Kubernetes {{exam-version ckad}}. Lesson checked against the [Kubernetes 1.37 documentation](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/), release notes, and `v1.37.0` source on 2027-01-02; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

---

## Learning Outcomes

After completing this module, you will be able to create, configure, diagnose, and evaluate Kubernetes Secrets in a way that matches CKAD expectations on a Kubernetes {{exam-version ckad}} cluster, while building habits that transfer to production clusters.

- **Create** generic, file-based, TLS, and docker-registry Secrets with `kubectl` and declarative YAML without leaking credentials into local files or shell commands.
- **Configure** Pods to consume Secrets through environment variables, `envFrom`, volume mounts, key projection, file modes, and `imagePullSecrets`.
- **Diagnose** authentication, `CreateContainerConfigError`, `FailedMount`, and `ImagePullBackOff` failures caused by encoding, naming, key, namespace, or type mistakes.
- **Evaluate** Kubernetes Secret security boundaries, including base64 encoding, RBAC, encryption at rest, and exposure through logs, annotations, or process environments.

---

## Why This Module Matters

A **Secret** is a Kubernetes API object that holds small amounts of sensitive data, such as passwords, tokens, or TLS keys, so you do not have to bake credentials into a container image or Pod manifest ([Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/)). Kubernetes stores Secret values in **etcd** (the cluster's key-value backing store) using **base64** encoding, a text representation of arbitrary bytes that is not encryption. The **kubelet** (the node agent that starts containers) fetches the Secrets referenced by a Pod and delivers decoded values into the container.

Hypothetical scenario: you deploy a web Pod that starts cleanly in staging, but production reports database authentication failures right away. The Secret exists, the key name looks right, and the application logs show the expected username, so you suspect the database. The real fault is a trailing newline encoded into the password when somebody ran `echo` without `-n`, so the application sends one extra byte that the database rejects.

That small bug shows why Secrets need more care than ConfigMaps. A ConfigMap mistake usually breaks a feature flag or an endpoint name; a Secret mistake can block container image pulls, leak credentials into crash logs, or hide behind YAML that passes validation. The CKAD exam tests Secrets as a practical skill: create the right Secret type, deliver it to a Pod as variables or files, rotate it cleanly, and diagnose failures from Pod status and events.

A ConfigMap is like a public bulletin board inside a **namespace** (an isolated logical group of objects inside a cluster), while a Secret is closer to a safe deposit box that only authorized users and Pods should open. The box still hands plain bytes to an authorized Pod, and the vault still needs locks. Kubernetes gives you a dedicated object for sensitive material, and you pair it with access controls and careful Pod design.

### How to read the commands on this page

- Commands in the theory sections are either **local previews** (`--dry-run=client -o yaml`, which print YAML on your machine without contacting or changing any cluster) or **syntax** examples with uppercase placeholders such as `SECRET_NAME` and `NAMESPACE`.
- Commands that create, inspect, and delete real cluster objects run inside the [Hands-On Exercise](#hands-on-exercise), which creates its own disposable `kind` cluster and private `/tmp` directory so your own cluster and files stay untouched.

---

## Creating Secrets Without Leaking the Inputs

A Secret belongs to a single namespace, holds key-value entries under `data`, and carries a `type` field that tells Kubernetes how to validate and use those entries ([Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/)). The default type is `Opaque`, which accepts arbitrary application keys. Every key name under `data` or `stringData` may contain letters, digits, `-`, `_`, and `.`, may be at most 253 characters long, and cannot be `.`, `..`, or start with `..` ([Restrictions on key names](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#restriction-names-data), [`ValidateSecret` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L8088-L8101)). The API server limits each Secret to [1 MiB of total decoded `data` bytes](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#restriction-data-size).

### Imperative creation with `kubectl`

Imperative creation with [`kubectl create secret generic`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_secret_generic/) base64-encodes each value for you and rejects duplicate keys before contacting the API server. The previews below use `--dry-run=client -o yaml` and placeholder credentials so you can run them safely in any terminal without touching a cluster.

```bash
# Preview: single key-value
kubectl create secret generic db-secret-single \
  --from-literal=password='example-password' \
  --dry-run=client -o yaml

# Preview: multiple key-values
kubectl create secret generic db-secret-multi \
  --from-literal=username=admin \
  --from-literal=password='example-password' \
  --from-literal=host=db.example.com \
  --dry-run=client -o yaml
```

Lesson advice. Passing literals on the command line is fast in an exam, but shell history and terminal logs can record literal arguments; outside labs, use a secret manager or file-based automation instead of typing real credentials into a shell.

### File-based creation

Use `--from-file` when a credential already lives in a file, or when you want to avoid passing the value directly as a command argument ([Managing Secrets using kubectl](https://v1-37.docs.kubernetes.io/docs/tasks/configmap-secret/managing-secret-using-kubectl/#use-source-files)). `--from-file` stores the file's exact bytes, so write temporary practice files with `printf '%s'` (or `echo -n`) when the value should not end with a newline. Create temporary files inside a fresh directory from `mktemp -d` (readable only by your user) so you do not overwrite files in your working directory, chain destructive cleanup steps with `&&`, and guard the directory variable so a single copied line can never touch another path.

```bash
# Preview: create temporary files in a private directory, preview Secret YAML, and clean up
secret_dir=$(mktemp -d) &&
  printf '%s' 'admin' > "${secret_dir:?run the mktemp line first}/username.txt" &&
  printf '%s' 'example-password' > "${secret_dir:?run the mktemp line first}/password.txt" &&
  kubectl create secret generic db-secret-file \
    --from-file=username="${secret_dir:?run the mktemp line first}/username.txt" \
    --from-file=password="${secret_dir:?run the mktemp line first}/password.txt" \
    --dry-run=client -o yaml &&
  rm -f -- "${secret_dir:?run the mktemp line first}/username.txt" \
    "${secret_dir:?run the mktemp line first}/password.txt" &&
  rmdir -- "${secret_dir:?run the mktemp line first}" &&
  unset secret_dir
```

### Declarative manifests: `data` vs `stringData`

A declarative **manifest** (a YAML or JSON file describing desired Kubernetes objects) places base64-encoded values under `data` ([Managing Secrets using configuration files](https://v1-37.docs.kubernetes.io/docs/tasks/configmap-secret/managing-secret-using-config-file/)). Base64 is a transport encoding for arbitrary bytes, not encryption, so anyone who can read the manifest or the API object can decode both fields below.

```yaml
# Illustrative manifest: data values are base64-encoded
apiVersion: v1
kind: Secret
metadata:
  name: db-secret-yaml
type: Opaque
data:
  username: YWRtaW4=      # base64 of 'admin'
  password: bXlzZWNyZXQ=  # base64 of 'mysecret'
```

Pause and predict: if you run `echo 'mypassword' | base64` instead of `echo -n 'mypassword' | base64`, which bytes does the application receive after Kubernetes decodes the Secret, and why would a database reject them?

<details>
<summary>Answer</summary>

Plain `echo` appends a newline (`\n`), so `echo 'mypassword' | base64` produces `bXlwYXNzd29yZAo=` instead of `bXlwYXNzd29yZA==`. Kubernetes decodes those bytes into `mypassword\n` (11 bytes) rather than `mypassword` (10 bytes). The database compares exact bytes and rejects the password, even though the extra newline is invisible in most logs until you inspect the byte length.

</details>

The write-only `stringData` field lets you write plain text in a manifest and have the API server base64-encode it into `data` ([Working with Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#working-with-secrets)). Every `stringData` entry is merged into `data`, and when the same key appears in both fields, `stringData` wins. The API server omits `stringData` on reads, so a later `kubectl get secret -o yaml` returns `data` alone.

Two cautions apply to `stringData`:

1. The Kubernetes documentation notes that [`stringData` does not work well with server-side apply](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#working-with-secrets).
2. Client-side `kubectl apply` saves the entire applied manifest—plain-text `stringData` included—in the `kubectl.kubernetes.io/last-applied-configuration` annotation on the Secret, where anyone with read access to the Secret can read it; `kubectl create` does not write that annotation.

```yaml
# Illustrative manifest: write-only stringData (do not commit real credentials to Git)
apiVersion: v1
kind: Secret
metadata:
  name: db-secret-stringdata
type: Opaque
stringData:
  username: admin
  password: mysecret
```

### Inspecting Secrets safely (syntax)

In a real cluster, inspect metadata and key names before decoding any value ([Managing Secrets using kubectl](https://v1-37.docs.kubernetes.io/docs/tasks/configmap-secret/managing-secret-using-kubectl/#verify-the-secret)). `kubectl get secret SECRET_NAME` shows the name, type, number of keys, and age without printing values, while `-o yaml` prints every base64-encoded value. When a key name contains a dot (such as `tls.crt`), escape the dot with a backslash in JSONPath (`{.data.tls\.crt}`) so `kubectl` does not treat the dot as a nested-field separator and return empty output ([JSONPath support](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/jsonpath/#use-with-kubectl)).

```bash
# Syntax: replace uppercase placeholders in a practice cluster
kubectl get secret SECRET_NAME -n NAMESPACE
kubectl get secret SECRET_NAME -n NAMESPACE -o go-template='{{range $k, $v := .data}}{{$k}}{{"\n"}}{{end}}'
kubectl get secret SECRET_NAME -n NAMESPACE -o jsonpath='{.data.KEY_NAME}' | base64 -d && echo
kubectl get secret SECRET_NAME -n NAMESPACE -o jsonpath='{.data.tls\.crt}' | base64 -d && echo
```

---

## Secret Types and API Shape

A Secret's `type` field is a contract, not just a label ([Secret types](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#secret-types)). For most built-in types, the API server validates that required keys or annotations exist before saving the object ([`ValidateSecret` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L8103-L8159)). The `type` field is immutable after creation: trying to change `type` on an existing Secret fails with `field is immutable`, so fixing a wrong type requires deleting and recreating the Secret ([`ValidateSecretUpdate` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L8165-L8168)).

| Type | Purpose | What the API server requires |
|------|---------|------------------------------|
| `Opaque` (or empty) | Default, arbitrary user data | Valid key names and size within 1 MiB |
| `kubernetes.io/service-account-token` | Legacy long-lived ServiceAccount token | Non-empty `kubernetes.io/service-account.name` annotation; a controller populates `token` |
| `kubernetes.io/dockercfg` | Legacy `~/.dockercfg` registry credentials | A `.dockercfg` key holding a JSON object |
| `kubernetes.io/dockerconfigjson` | `~/.docker/config.json` registry credentials | A `.dockerconfigjson` key holding a JSON object |
| `kubernetes.io/basic-auth` | Basic authentication | At least one of `username` or `password` |
| `kubernetes.io/ssh-auth` | SSH credentials | Non-empty `ssh-privatekey` |
| `kubernetes.io/tls` | TLS certificate and private key | Both `tls.crt` and `tls.key` keys present (contents are not parsed by the API server) |
| `bootstrap.kubernetes.io/token` | Node bootstrap tokens, usually in `kube-system` | No extra shape check by the API server |

### Private container registry Secrets (`docker-registry`)

When a Pod pulls an image from a private registry using `imagePullSecrets`, the kubelet reads credentials from Secrets of type `kubernetes.io/dockerconfigjson` (or legacy `kubernetes.io/dockercfg`), ignoring `Opaque` Secrets ([Images: specifying `imagePullSecrets`](https://v1-37.docs.kubernetes.io/docs/concepts/containers/images/#specifying-imagepullsecrets-on-a-pod)). [`kubectl create secret docker-registry`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_secret_docker-registry/) builds the `.dockerconfigjson` payload for you. `--docker-server` defaults to `https://index.docker.io/v1/` ([`create_secret_docker.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_secret_docker.go#L122)) and `--docker-email` is optional.

```bash
# Preview: build a docker-registry Secret manifest locally
kubectl create secret docker-registry my-registry \
  --docker-server=registry.example.com \
  --docker-username=example-user \
  --docker-password='example-registry-password' \
  --docker-email=user@example.com \
  --dry-run=client -o yaml
```

You can also import an existing Docker config file with `kubectl create secret generic SECRET_NAME --from-file=.dockerconfigjson=CONFIG_JSON_PATH --type=kubernetes.io/dockerconfigjson --dry-run=client -o yaml` (syntax preview). Watch for one common trap: if your local `docker login` uses a desktop credential store (`credsStore` or `credHelpers`), `~/.docker/config.json` contains no inline `auth` entry under `auths` ([Log in to Docker Hub](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/pull-image-private-registry/#log-in-to-docker-hub)). The API server accepts that valid JSON object, yet the kubelet builds its Secret keyring strictly from `auths` ([`secrets.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/credentialprovider/secrets/secrets.go#L42-L58)), so private pulls fail until you supply credentials directly or provide a config file with inline `auths`.

To use a registry Secret directly on a Pod, reference it in `spec.imagePullSecrets` and create the Secret in the Pod's own namespace ([Using `imagePullSecrets`](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-imagepullsecrets)). A Pod cannot read a pull Secret from another namespace; if the node does not supply credentials through node-level registry config or a [kubelet image credential provider plugin](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/kubelet-credential-provider/), the pull fails. You can also attach `imagePullSecrets` to a **ServiceAccount** (a workload identity inside a namespace): when a Pod using that ServiceAccount is created with an empty `spec.imagePullSecrets`, the ServiceAccount admission plugin copies the ServiceAccount's list into the Pod ([`admission.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/serviceaccount/admission.go#L169-L174)). A Pod that already specifies its own `spec.imagePullSecrets` keeps its own list unchanged.

```yaml
# Illustrative manifest: Pod referencing a docker-registry Secret in the same namespace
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

### Cached images and credential verification

On a cluster with `KubeletEnsureSecretPulledImages` enabled, when the kubelet previously pulled an image using Pod credentials, another Pod using `imagePullPolicy: IfNotPresent` or `Never` can reuse that cached image only if its credentials match the cached pull record (or node-level credentials grant access) or the kubelet re-verifies them against the registry ([Ensure image pull credential verification](https://v1-37.docs.kubernetes.io/docs/concepts/containers/images/#ensureimagepullcredentialverification)). Images placed on the node outside the kubelet (preloaded images) are not checked under the default `imagePullCredentialsVerificationPolicy` value `NeverVerifyPreloadedImages` ([`defaults.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go#L317-L318)).

Watch for a rotation trap on warm nodes: in Kubernetes `v1.37.0`, if you update an existing `imagePullSecrets` Secret in place (keeping its UID, namespace, and name) and the node already cached the image under that Secret, the pull manager can match the Secret's coordinates, update its cached record, and let a new `IfNotPresent` Pod start without contacting the registry ([`image_pull_manager.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/images/pullmanager/image_pull_manager.go#L284-L318), [`image_manager.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/images/image_manager.go#L247-L260)). A node that has to pull the image fresh can still fail if the rotated credential is wrong. Lesson advice. Test rotated registry credentials with `imagePullPolicy: Always` or on a node that does not hold the cached image.

> **Image-credential snapshot — checked on 2027-01-02 for Kubernetes 1.37. Feature gate states change between releases; check the [Kubernetes 1.37 feature gate reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/) and [`kube_features.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go) before relying on them.** <!-- exam-version-literal: historical 1.37 -->
>
> | Capability | Feature gate | Maturity | Default |
> |------------|--------------|----------|---------|
> | Re-verify credentials for cached images pulled with credentials (`imagePullCredentialsVerificationPolicy`, default `NeverVerifyPreloadedImages`) | `KubeletEnsureSecretPulledImages` | Beta since 1.35 <!-- exam-version-literal: historical 1.35 --> | On |
> | Pass a Pod-bound ServiceAccount token to kubelet credential provider plugins | `KubeletServiceAccountTokenForCredentialProviders` | Beta since 1.34 <!-- exam-version-literal: historical 1.34 --> | On |
> | Set owner UID (`defaultUser` / `user`) on files in atomic-write Secret and ConfigMap volumes | `AtomicWriteVolumeUserFields` | Alpha, new in 1.37 <!-- exam-version-literal: historical 1.37 --> | Off; not used in this lesson |

### TLS, basic-auth, and ssh-auth Secrets

A `kubernetes.io/tls` Secret requires the keys `tls.crt` and `tls.key` ([TLS Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#tls-secrets)). [`kubectl create secret tls`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_secret_tls/) checks locally with `tls.X509KeyPair` that the certificate matches the private key before building the object ([`create_secret_tls.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_secret_tls.go#L213-L223)).

```bash
# Syntax: preview a TLS Secret from a local certificate and private key pair
kubectl create secret tls SECRET_NAME \
  --cert=CERT_PEM_PATH \
  --key=KEY_PEM_PATH \
  --dry-run=client -o yaml
```

If you write a `kubernetes.io/tls` manifest by hand, renaming the keys to `cert` and `key` fails API validation with `data[tls.crt]: Required value` and `data[tls.key]: Required value`. The API server verifies key presence rather than certificate validity, so the placeholder values below pass API validation even though no TLS library can load them.

```yaml
# Illustrative manifest: placeholder PEM header lines only, not a usable certificate or key
apiVersion: v1
kind: Secret
metadata:
  name: my-tls
type: kubernetes.io/tls
data:
  tls.crt: LS0tLS1CRUdJTiBDRVJUSUZJQ0FURS0tLS0tCg==
  tls.key: LS0tLS1CRUdJTiBQUklWQVRFIEtFWS0tLS0tCg==
```

The `kubernetes.io/basic-auth` and `kubernetes.io/ssh-auth` types establish standard key names (`username`/`password` and `ssh-privatekey`) for tools and controllers, without adding cryptographic protection of their own. A private key inside an `ssh-auth` Secret is still handed as decoded bytes to any Pod that mounts it.

---

## Consuming Secrets in Pods

A Pod consumes Secret values either as **environment variables** or as **files in a mounted volume** ([Distribute Credentials Securely Using Secrets](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/)). Both paths deliver decoded bytes into the container, so the choice comes down to how the application reads settings, how updates propagate, and how easily logs or crash dumps could expose the values.

Note that Kubernetes does not allow modifying a running Pod's `env`, `envFrom`, or `volumes` in place ([Pod update validation in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L5516-L5522)). Each illustrative Pod manifest below uses a distinct name (`app-secret-env`, `app-secret-envfrom`, `app-secret-vol`) so the patterns stay separate.

### Single environment variable (`secretKeyRef`)

Use `env[].valueFrom.secretKeyRef` to map one Secret key to one environment variable ([Define a container environment variable from a single Secret](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/#define-a-container-environment-variable-with-data-from-a-single-secret)). If the Secret or key is missing and `optional: true` is not set, the container remains in waiting state `CreateContainerConfigError` with a message such as `secret "db-secret" not found` or `couldn't find key password in Secret <namespace>/db-secret` ([`kubelet_pods.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L938-L945), [`kuberuntime_container.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container.go#L69)).

```yaml
# Illustrative manifest: single key via secretKeyRef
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

Use `envFrom` to import all keys from a Secret as environment variables ([Configure all key-value pairs in a Secret as container environment variables](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/#configure-all-key-value-pairs-in-a-secret-as-container-environment-variables)). An optional `prefix` is prepended to each imported name, and explicit `env` entries override `envFrom` entries with the same name.

Key-name rules changed across releases, matching [Module 4.1](../module-4.1-configmaps/):

- In Kubernetes 1.6 and 1.7, `envFrom` used a C-identifier rule that skipped names containing hyphens or dots (such as `db-password`).
- From Kubernetes 1.8 through 1.29, the kubelet checked each `envFrom` name after applying any `prefix` and skipped names starting with a digit or `..` (emitting `InvalidEnvironmentVariableNames`), while allowing `db-password` ([`v1.29.0` kubelet source](https://github.com/kubernetes/kubernetes/blob/v1.29.0/pkg/kubelet/kubelet_pods.go)). <!-- exam-version-literal: historical 1.29 -->
- Since 1.30, the kubelet skips no Secret keys, and `RelaxedEnvironmentVariableValidation` (GA and locked on since 1.34 in [`kube_features.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go#L2048-L2052)) allows any printable ASCII environment variable name without `=`. Every valid Secret key fits that rule, so on a {{exam-version ckad}} cluster `envFrom` imports keys such as `db-password`, `tls.crt`, and `1st-token` verbatim ([`kubelet_pods.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L827-L855)). Note that the [Kubernetes 1.37 Secrets concept page](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-secrets-as-environment-variables) still mentions skipping non-conforming keys, while the `v1.37.0` kubelet source skips none. Because POSIX shells cannot expand `$db-password`, read such variables through the process environment (for example with `printenv db-password`). Lesson advice. Use `envFrom` deliberately, because any key later added to the Secret becomes a new environment variable in newly started containers. <!-- exam-version-literal: historical 1.30 1.34 --> <!-- exam-version-literal: example 1.37 -->

**Kubernetes 1.38 upgrade** — Remove `RelaxedEnvironmentVariableValidation` from `--feature-gates` before upgrading. [Relaxed validation stays on without the gate](https://github.com/kubernetes/kubernetes/blob/v1.38.0/CHANGELOG/CHANGELOG-1.38.md#L491), so `envFrom` still imports `db-password`. For volume files, [`AtomicWriteVolumeUserFields` is now beta and on by default](https://github.com/kubernetes/kubernetes/blob/v1.38.0/CHANGELOG/CHANGELOG-1.38.md#L581). You can set the owner UID with `defaultUser`. <!-- exam-version-literal: example 1.38 -->

```yaml
# Illustrative manifest: import all keys via envFrom
apiVersion: v1
kind: Pod
metadata:
  name: app-secret-envfrom
spec:
  containers:
  - name: app
    image: nginx
    envFrom:
    - secretRef:
        name: db-secret
```

### Secret volumes (mounted files)

Mounting a Secret as a volume creates one file per Secret key inside the container with the decoded value as its content ([Using Secrets as files from a Pod](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-secrets-as-files-from-a-pod)). On Linux nodes, the kubelet stores Secret volume copies in a memory-backed **tmpfs** filesystem rather than durable disk and deletes its copy when the Pod is deleted ([`secret.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/secret/secret.go#L56)). On a node with swap enabled, `tmpfs` pages stay out of swap when the kubelet mounts them with `noswap`, which requires Linux kernel support (kernel 6.3+ or a backport) ([Swap memory management: memory-backed volumes](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/swap-memory-management/#memory-backed-volumes)). The Secret volume plugin mounts the volume read-only regardless of the mount setting ([`secret.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/secret/secret.go#L168)); writing `readOnly: true` on `volumeMounts` makes that intent explicit to readers.

```yaml
# Illustrative manifest: mount Secret as read-only files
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

Pause and predict: what output do you expect from `ls -l /etc/secrets` inside the container, and why do the file names matter to the application?

<details>
<summary>Answer</summary>

By default, Kubernetes names each file after its Secret key, so key `password` becomes `/etc/secrets/password`. `ls -l` shows each visible entry as a **symlink** (symbolic link) pointing into a hidden `..data` directory (`password -> ..data/password`), which lets the kubelet swap in updated files atomically. An application expecting `/etc/secrets/db-password` will fail to open the file unless you remap the key with `items`.

</details>

### File permissions (`defaultMode` and `mode`)

Files in a Secret volume default to POSIX mode `0644` (owner read/write, group/others read) unless you set `defaultMode` on the volume or `mode` on an individual `items` entry ([Set POSIX permissions for Secret keys](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/#set-posix-permissions-for-secret-keys)). Setting `defaultMode: 0400` restricts reads to the file owner. YAML accepts leading-zero octal (`0400`), whereas JSON does not allow octal literals or leading zeros, so JSON manifests require the decimal equivalent (`256`). Because the visible entries are symlinks (`lrwxrwxrwx`), check the actual permissions on the target file under `..data` or with `stat -L`. Note that a Pod-level `securityContext.fsGroup` can add group permission bits on top of `defaultMode`.

```yaml
# Illustrative manifest fragment: owner-read-only file mode
volumes:
- name: secret-volume
  secret:
    secretName: db-secret
    defaultMode: 0400  # Octal in YAML; write decimal 256 in JSON
```

### Selecting and renaming keys (`items`)

Use `items` to expose a chosen subset of Secret keys and map them to specific relative file paths ([Project Secret keys to specific file paths](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/#project-secret-keys-to-specific-file-paths)). If an `items` entry names a key absent from the Secret and the volume does not set `optional: true`, volume setup fails: the Pod remains in `Pending` / `ContainerCreating`, and the kubelet emits a `FailedMount` event ending in `references non-existent secret key: <key>` ([`secret.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/secret/secret.go#L285)).

```yaml
# Illustrative manifest fragment: project one key to a custom filename
volumes:
- name: secret-volume
  secret:
    secretName: db-secret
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
│  │   db-secret --from-literal=pass=... │                    │
│  └─────────────────────────────────────┘                    │
│                    │                                        │
│                    ▼                                        │
│  Stored in etcd as API data                                 │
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
│  │ (decoded)    │      │ (decoded)    │                     │
│  └──────────────┘      └──────────────┘                     │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### Update propagation

Secret updates follow the same kubelet mechanics as ConfigMaps ([Using Secrets as files from a Pod](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-secrets-as-files-from-a-pod)):

- **Environment variables**: resolved when the kubelet starts the container; updating the Secret does not change a running process's environment. A new container (Pod restart or Deployment rollout) is required to read new values.
- **Volume mounts**: the kubelet refreshes mounted files automatically, with a total delay of up to its `syncFrequency` (1 minute by default) plus the cache delay from `configMapAndSecretChangeDetectionStrategy` (`Watch` by default) ([`defaults.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go#L76-L77)).
- **`subPath` mounts**: a container mounting a Secret key with `subPath` does not receive automated Secret updates ([Using Secrets as files from a Pod](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#using-secrets-as-files-from-a-pod)).
- **Application reload**: even when the kubelet updates a mounted file, an application that read the file once at startup keeps using the old credential until it reloads the file or restarts.

---

## Encoding, Rotation, and Debugging Without Guesswork

### Local base64 checks

Base64 encoding exists so arbitrary binary bytes can sit inside YAML or JSON text; it provides no confidentiality. To encode a value locally without a trailing newline, use `printf '%s'` (or `echo -n`). To check the byte length of a stored key in a cluster without printing the secret value on screen, use `go-template` with `base64decode`.

```bash
# Local preview: encode and decode without touching any file or cluster
printf '%s' 'mysecret' | base64
# bXlzZWNyZXQ=

printf '%s' 'bXlzZWNyZXQ=' | base64 -d && echo
# mysecret
```

```bash
# Syntax: count decoded bytes of a key in a practice cluster without printing the secret
kubectl get secret SECRET_NAME -n NAMESPACE \
  -o go-template='{{len (base64decode .data.password)}}{{"\n"}}'

# Syntax: decode a dotted key (escape the dot in JSONPath)
kubectl get secret SECRET_NAME -n NAMESPACE \
  -o jsonpath='{.data.tls\.crt}' | base64 -d && echo
```

### Failure diagnosis map

Start by separating **pre-start failures** (missing Secret, missing key, or bad registry Secret, visible in container waiting status and Pod events) from **runtime failures** (wrong decoded bytes or extra newline, where the container starts and then fails authentication).

| Reference | What is missing or wrong | What you observe in Kubernetes {{exam-version ckad}} |
|-----------|--------------------------|-------------------------------------------------------|
| `secretKeyRef` or `envFrom.secretRef` | The Secret does not exist in the Pod's namespace | Container waits in `CreateContainerConfigError`; waiting message reads `secret "<name>" not found` |
| `secretKeyRef` | The named key is absent from the Secret | Container waits in `CreateContainerConfigError`; waiting message reads `couldn't find key <key> in Secret <namespace>/<name>` |
| Secret volume | The Secret does not exist | Pod stays `Pending` (`ContainerCreating`); `FailedMount` events name the missing Secret |
| Secret volume with `items` | A listed key is absent from the Secret | Pod stays `Pending` (`ContainerCreating`); `FailedMount` event ends in `references non-existent secret key: <key>` |
| `imagePullSecrets` | Missing Secret, wrong Secret type, or invalid registry credentials | `ErrImagePull` then `ImagePullBackOff`; when a named pull Secret is missing and an image pull fails, a `FailedToRetrieveImagePullSecret` warning event names it ([`v1.37` changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md)) |
| Any env or volume ref with `optional: true` | Secret or key is absent | Container starts; the variable is unset or the file is absent |

For `CreateContainerConfigError`, the kubelet also emits a `Failed` event whose message begins with `Error:` and repeats the waiting message. Mount errors happen before container creation, so inspect `FailedMount` events rather than container waiting state.

```bash
# Syntax: inspect container waiting reasons, Failed events, and FailedMount events
kubectl get pod POD_NAME -n NAMESPACE \
  -o jsonpath='{range .status.containerStatuses[*]}{.name}{": "}{.state.waiting.reason}{" "}{.state.waiting.message}{"\n"}{end}'
kubectl get events -n NAMESPACE --field-selector involvedObject.name=POD_NAME,reason=Failed
kubectl get events -n NAMESPACE --field-selector involvedObject.name=POD_NAME,reason=FailedMount

# Syntax: verify Secret keys, registry type, and Pod imagePullSecrets before decoding values
kubectl get secret SECRET_NAME -n NAMESPACE -o go-template='{{range $k, $v := .data}}{{$k}}{{"\n"}}{{end}}'
kubectl get secret REGISTRY_SECRET -n NAMESPACE -o jsonpath='{.type}{"\n"}'
kubectl get pod POD_NAME -n NAMESPACE -o jsonpath='{.spec.imagePullSecrets[*].name}{"\n"}'
```

### Rotating a Secret on a Deployment (syntax)

Because environment variables do not update inside running containers, rotating an in-place Secret requires restarting the workload's Pods—for a Deployment, with `kubectl rollout restart` ([Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/)). Note that piping into client-side `kubectl apply` records the generated manifest (with encoded `data`) in the `last-applied-configuration` annotation. You will run a full Deployment rotation live against a real Deployment in [Task 6](#task-6-rotate-an-immutable-secret-on-a-deployment) of the Hands-On Exercise.

```bash
# Syntax: regenerate a mutable Secret in place and restart a Deployment that consumes it
kubectl create secret generic SECRET_NAME \
  -n NAMESPACE \
  --from-literal=username=admin \
  --from-literal=password='NEW_PASSWORD' \
  --dry-run=client -o yaml | kubectl apply -n NAMESPACE -f -

kubectl rollout restart deployment/DEPLOYMENT_NAME -n NAMESPACE
kubectl rollout status deployment/DEPLOYMENT_NAME -n NAMESPACE
```

### Quick reference (syntax)

All commands below use uppercase placeholders so you can treat them as a syntax sheet rather than runnable snippets. [`kubectl diff`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_diff/) masks values under a Secret's top-level `data` field by default unless you pass `--show-secrets` (added in 1.36; [`diff.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/diff/diff.go#L173)), while metadata annotations (including `last-applied-configuration`) are shown unmasked. <!-- exam-version-literal: historical 1.36 -->

```bash
# Syntax: create previews (drop --dry-run=client -o yaml when creating in a practice cluster)
kubectl create secret generic SECRET_NAME -n NAMESPACE --from-literal=KEY_NAME=VALUE --dry-run=client -o yaml
kubectl create secret generic SECRET_NAME -n NAMESPACE --from-file=FILE_PATH --dry-run=client -o yaml
kubectl create secret tls SECRET_NAME -n NAMESPACE --cert=CERT_PEM_PATH --key=KEY_PEM_PATH --dry-run=client -o yaml
kubectl create secret docker-registry SECRET_NAME -n NAMESPACE \
  --docker-server=REGISTRY_SERVER --docker-username=REGISTRY_USER --docker-password=REGISTRY_PASSWORD --dry-run=client -o yaml

# Syntax: inspect, decode, diff, edit, delete
kubectl get secret SECRET_NAME -n NAMESPACE -o yaml
kubectl get secret SECRET_NAME -n NAMESPACE -o jsonpath='{.data.KEY_NAME}' | base64 -d && echo
kubectl get secret SECRET_NAME -n NAMESPACE -o jsonpath='{.data.tls\.crt}' | base64 -d && echo
kubectl diff -n NAMESPACE -f MANIFEST_FILE
kubectl edit secret SECRET_NAME -n NAMESPACE
kubectl delete secret SECRET_NAME -n NAMESPACE
```

Lesson advice. When troubleshooting authentication, check structure first—Secret name, namespace, key names, Secret type, mount path, file mode, and Pod references—and decode only the single key you need, or count its bytes, after structural checks pass.

---

## Security Boundaries

Kubernetes Secrets give sensitive configuration a dedicated API type, but the real protection comes from the cluster controls around that object: **RBAC** (Role-Based Access Control), encryption at rest in `etcd`, audit policies, and application hygiene ([Good practices for Kubernetes Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/security/secrets-good-practices/)).

### ConfigMap vs Secret

| Feature | ConfigMap | Secret |
|---------|-----------|--------|
| Data encoding | Plain text in `data`; base64 bytes in `binaryData` | Base64 in `data`; plain text accepted via write-only `stringData` |
| Purpose | Non-sensitive configuration | Sensitive data |
| Size limit | 1 MiB | 1 MiB |
| Encryption at rest | Supported when `EncryptionConfiguration` lists `configmaps` | Supported when `EncryptionConfiguration` lists `secrets` (the primary target) |
| Built-in specialized types | No | Yes (`tls`, `dockerconfigjson`, `basic-auth`, `ssh-auth`, and others) |
| Default volume file mode | `0644` unless `defaultMode` or item `mode` sets it | `0644` unless `defaultMode` or item `mode` sets it |
| Node volume storage | Node disk filesystem | Memory-backed `tmpfs` (kept out of swap when kernel supports `noswap`) |
| `kubectl diff` output | Values shown | `data` values masked unless `--show-secrets`; annotations shown unmasked |

### RBAC and indirect access

Anyone authorized to `get` a Secret can decode its values ([Configure least-privilege access to Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#configure-least-privilege-access-to-secrets)). Granting unrestricted `list` or `watch` on Secrets lets a subject read every Secret in that namespace, not only the Secrets referenced by its Pods; if a Role restricts `list` or `watch` with `resourceNames`, requests are authorized only when the client passes a matching `metadata.name` field selector ([Using RBAC Authorization: referring to resources](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/rbac/#referring-to-resources)). Among Kubernetes' default user-facing ClusterRoles, `view` excludes Secrets while `edit` includes them ([User-facing roles](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/rbac/#user-facing-roles)).

```yaml
# Illustrative manifest: Role allowing get on a single named Secret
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

Secret access can also be indirect ([Information security for Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#information-security-for-secrets)). A user who lacks `get` on Secrets can still expose a Secret if they can create a Pod that mounts it, run `kubectl exec` into a Pod that already consumes it, or modify a workload to print it. Furthermore, any container running with `privileged: true` on a node can access all Secrets used on that node.

### Encryption at rest

**Encryption at rest** protects Secret bytes stored inside `etcd`, configured by cluster administrators through an `EncryptionConfiguration` (`apiserver.config.k8s.io/v1`) passed to `kube-apiserver` ([Encrypting Confidential Data at Rest](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/encrypt-data/#providers)):

- `identity` (the default) writes data unencrypted.
- `aescbc`, `aesgcm`, and `secretbox` encrypt with keys held on the control-plane host.
- `kms` v2 (stable since Kubernetes 1.29) uses **envelope encryption** with an external Key Management Service, wrapping a per-object data encryption key with an external key. <!-- exam-version-literal: historical 1.29 -->
- `kms` v1 has been deprecated since 1.28 and disabled by default since 1.29 ([`apiserver/pkg/features/kube_features.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/features/kube_features.go#L404-L408)). <!-- exam-version-literal: historical 1.28 1.29 -->

Encryption at rest complements RBAC rather than replacing it: an authorized API client still receives decoded data, and the kubelet still delivers plain bytes to authorized Pods.

Hypothetical scenario: a developer says, "Kubernetes Secrets are encrypted, so our passwords are safe." A precise reply separates the layers: Secret `data` is base64-encoded in API responses, is encrypted in `etcd` only when the cluster configures encryption at rest, and is delivered as plain bytes to Pods.

Lesson advice. Separate unrelated credentials into separate Secrets so each workload sees only its own data, keep Secret mounts read-only, avoid dumping process environments in startup or crash logs, and keep temporary credential files out of Git repositories and shared home directories. External secret managers (such as cloud secret stores or Vault integrations) help manage source-of-truth rotation, yet once a controller syncs a value into a Kubernetes Secret, the same RBAC, namespace, delivery, logging, and restart rules apply.

---

## Namespaces, Immutability, and Rotation Scope

### Namespace isolation

Secret references stay within the Pod's namespace ([Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/)). A Pod in `team-a` cannot reference a Secret in `team-b`, even if both namespaces contain a Secret with the same name and your user can read both. The same boundary applies to `imagePullSecrets`: if multiple namespaces pull from the same private registry, create or sync the docker-registry Secret into each namespace.

```bash
# Syntax: check both the Pod's namespace and default when a Secret appears missing
kubectl get pod POD_NAME -n NAMESPACE
kubectl get secret SECRET_NAME -n NAMESPACE
kubectl get secret SECRET_NAME -n default
```

### Optional references

Setting `optional: true` on `secretKeyRef`, `envFrom.secretRef`, or a Secret volume lets a Pod start even if the Secret or key does not exist ([`kubelet_pods.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L835-L842), [`secret.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/secret/secret.go#L209)). That helps for optional integrations or staged rollouts where the application has a deliberate fallback. Lesson advice. Avoid `optional: true` for required credentials such as primary database passwords, because a loud `CreateContainerConfigError` at startup is easier to diagnose than a container that starts and fails later with unclear runtime errors.

```yaml
# Illustrative manifest fragment: optional env key and optional volume
env:
- name: OPTIONAL_TOKEN
  valueFrom:
    secretKeyRef:
      name: optional-api-token
      key: token
      optional: true
```

```yaml
volumes:
- name: optional-secrets
  secret:
    secretName: optional-api-token
    optional: true
```

### Immutable Secrets and versioned rotation

Setting `immutable: true` on a Secret (stable since Kubernetes 1.21) locks its `data` field for the rest of the object's lifetime, and `immutable` cannot be reverted to `false` ([Immutable Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#secret-immutable)). Metadata labels and annotations can still change, and the Secret can still be deleted. Marking Secrets immutable protects against accidental edits and reduces API server load because the kubelet closes watches on immutable Secrets. If you delete and recreate an immutable Secret with the same name, Pods that already mounted it keep their old copy until those Pods are recreated. <!-- exam-version-literal: historical 1.21 -->

```yaml
# Illustrative manifest: immutable versioned Secret
apiVersion: v1
kind: Secret
metadata:
  name: db-secret-v1
type: Opaque
immutable: true
stringData:
  username: admin
  password: example-password
```

Pause and predict: if a Secret has `immutable: true` and you try to apply a manifest with a changed `stringData.password`, where does the failure appear and which field does the error name?

<details>
<summary>Answer</summary>

The API server rejects the update, so running Pods are untouched. Because the API server folds `stringData` into `data` before running update validation, the error names `data`: ``The Secret "db-secret-v1" is invalid: data: Forbidden: field is immutable when `immutable` is set`` ([`ValidateSecretUpdate` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L8169-L8178)).

</details>

To rotate an immutable Secret on a Deployment, create a new versioned Secret (such as `db-secret-v2`) and update the Pod template's Secret reference (`secretKeyRef.name`, volume `secretName`, or `imagePullSecrets`). Updating the Pod template changes the Deployment's template hash and triggers a controlled rollout of new Pods, while keeping `db-secret-v1` available for rollback until the new Pods are healthy.

```yaml
# Illustrative manifest fragment: kubelet-native rotation by updating secretKeyRef.name
env:
- name: DB_PASSWORD
  valueFrom:
    secretKeyRef:
      name: db-secret-v2   # updated from db-secret-v1
      key: password
```

Be careful not to confuse kubelet-native Secret references with application-level indirection:

```bash
# Syntax (application-side indirection ONLY): works only if the app reads $DB_SECRET_NAME and fetches the Secret itself
kubectl set env deployment/DEPLOYMENT_NAME -n NAMESPACE DB_SECRET_NAME=NEW_SECRET_NAME
kubectl rollout status deployment/DEPLOYMENT_NAME -n NAMESPACE
```

Most CKAD workloads do not fetch Secrets through the Kubernetes API themselves; they rely on the kubelet via `secretKeyRef`, `envFrom`, volume `secretName`, or `imagePullSecrets`, so rotation means patching that Pod template field (or updating a mutable Secret and running `kubectl rollout restart`).

---

## Patterns & Anti-Patterns

| Pattern | When to Use It | Why It Works | Tradeoff to Keep in Mind |
|---------|----------------|--------------|--------------------------|
| Imperative Secret creation (`kubectl create secret`) | Fast, valid Secret creation during a timed CKAD task | `kubectl` handles base64 encoding and type-specific formatting | Lesson advice. Avoid typing real credentials into shared shell history outside labs |
| `stringData` in YAML | Reviewable manifests without manual base64 encoding | API server converts plain text into `data` on write | Avoid server-side apply; remember client-side `apply` stores plain text in `last-applied-configuration`; never commit real credentials |
| Volume-mounted Secrets | Certificates, private keys, or password files | Explicit file paths and `defaultMode`; stored in `tmpfs` on the node | To pick up rotated files in memory, the application reloads the file or restarts; `subPath` does not auto-update |
| Immutable versioned Secrets (`db-secret-v1`, `db-secret-v2`) | Controlled Deployment rollouts with clean rollback | Blocks accidental edits and closes kubelet watches | Requires creating a new Secret name and updating the Pod template |

| Anti-pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Encoding with plain `echo` | Appends a trailing newline byte, breaking exact credential checks | Use `printf '%s'`, `echo -n`, `stringData`, or `kubectl create secret` |
| Importing every key with `envFrom` by default | Any key added later silently enters container environments | Reference specific keys with `secretKeyRef` or project specific keys with `items` |
| Using `Opaque` for private image pulls | Kubelet ignores non-docker-config Secrets in `imagePullSecrets` | Use `kubectl create secret docker-registry` and `imagePullSecrets` |
| Granting broad Secret `list` / `watch` access | Subject can read every Secret in the namespace | Scope RBAC to specific namespaces, `get`, and `resourceNames` where possible |
| Committing real Secret manifests to Git | Repository history retains the credential even after later edits | Keep real values out of Git; inject through external secret tooling |
| Assuming Secret edits update running env vars | Running processes keep startup environment values | Roll out new Pods (or switch to volume files with application reload) |

---

## Decision Framework

Lesson advice. Choose the Secret delivery path from what consumes the value, rather than defaulting to environment variables.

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

| Need | Prefer | Avoid | Reasoning |
|------|--------|-------|-----------|
| Fast CKAD creation | `kubectl create secret generic` | Hand-encoded YAML under time pressure | CLI avoids base64 and newline mistakes |
| Human-readable manifest | `stringData` (created via `kubectl create`, templates only in Git) | Real credentials committed to Git | Readable without exposing real secrets in history |
| Certificate or key file | Secret volume with `defaultMode: 0400` | Multi-line env var blobs | Matches TLS library expectations and avoids env dumps |
| Private image pull | `kubernetes.io/dockerconfigjson` Secret | `Opaque` Secret with `username`/`password` | Kubelet requires docker config JSON shape |
| Minimal file exposure | `items` key projection | Mounting every Secret key | Container sees only the files it needs |
| Safe debugging | Structural checks first, byte count before decode | Printing all decoded values | Names, types, keys, waiting messages, and events expose most faults safely |

---

## Did You Know?

- **A Secret is capped at 1 MiB.** The API server sums the decoded byte lengths of all `data` entries and rejects objects exceeding `MaxSecretSize` ([1 MiB limit](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/#restriction-data-size), [`validation.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go#L8091-L8101)).
- **`stringData` is write-only, yet `kubectl apply` saves it.** The API server merges `stringData` into `data` and never returns `stringData`, but client-side `kubectl apply` records the input manifest verbatim inside `kubectl.kubernetes.io/last-applied-configuration`.
- **Secret volumes use `tmpfs` rather than disk.** The kubelet stores Secret volume files in memory-backed `tmpfs` and removes them when the Pod is deleted; ConfigMap volumes use the node's filesystem ([`secret.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/secret/secret.go#L56)).
- **Long-lived ServiceAccount token Secrets are legacy.** Since Kubernetes 1.24, creating a ServiceAccount no longer auto-generates a token Secret; Pods receive short-lived bound tokens via the TokenRequest API. Old auto-generated token Secrets that go unused are marked invalid after one year and deleted one year later by default ([Legacy ServiceAccount token cleaner](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#legacy-serviceaccount-token-cleaner), [`defaults.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/serviceaccount/config/v1alpha1/defaults.go#L41-L46), stable since 1.30), and since 1.35 `kubectl get serviceaccount` no longer displays a Secrets count column. <!-- exam-version-literal: historical 1.24 1.30 1.35 -->

---

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Encoding with plain `echo` | `echo` appends `\n`, changing the decoded password bytes | Use `printf '%s'`, `echo -n`, `stringData`, or `kubectl create secret` |
| Referencing a missing Secret | The Pod references a Secret name absent from the Pod's namespace | Read the waiting message (`secret "<name>" not found`); create a Secret with that name in the Pod's namespace, or fix the Secret reference in the Pod spec and recreate the Pod (existing Secret names are immutable per [`objectmeta.go` in `v1.37.0`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apimachinery/pkg/api/validation/objectmeta.go#L325-L329)) |
| Referencing a missing key | The Secret exists, but the requested key is absent under `data` | Compare `secretKeyRef.key` or `items[].key` against the Secret's keys |
| Unescaped dots in JSONPath | `{.data.tls.crt}` splits on `.` and returns empty output | Escape the dot: `{.data.tls\.crt}` |
| Treating base64 as encryption | Encoded text looks scrambled, giving false confidence | Restrict RBAC, enable encryption at rest in `etcd`, and avoid printing decoded values |
| Using `Opaque` for private image pulls | Kubelet expects docker config JSON, not arbitrary keys | Create a `docker-registry` Secret and list it under `imagePullSecrets` |
| Importing `~/.docker/config.json` with a credential store | `credsStore` leaves `auths` without inline credentials | Pass credentials explicitly to `kubectl create secret docker-registry` or supply a config with inline `auths` |
| Reading `defaultMode` from `ls -l` on symlinks | Visible Secret volume entries are symlinks (`lrwxrwxrwx`) | Inspect the target under `..data` or run `stat -L` |
| Writing `defaultMode: 0400` in JSON | JSON has no octal literals and rejects leading zeros | Use decimal `256` in JSON, or write the manifest in YAML |

---

## Quiz

<details>
<summary>A developer creates a Secret with <code>echo 'dbpass123' | base64</code> and places the output under <code>data.password</code>. The container starts, but database authentication fails every time. What should you check and why?</summary>

Check whether the encoded value contains a trailing newline. Plain `echo` appends `\n`, so Kubernetes decodes 10 bytes (`dbpass123\n`) instead of 9 (`dbpass123`). Count the decoded bytes (syntax: `kubectl get secret SECRET_NAME -n NAMESPACE -o go-template='{{len (base64decode .data.password)}}{{"\n"}}'`), then recreate the Secret with `printf '%s'`, `echo -n`, `stringData`, or `kubectl create secret generic --from-literal`.

</details>

<details>
<summary>Your Pod is stuck in <code>CreateContainerConfigError</code> after adding <code>valueFrom.secretKeyRef</code> for <code>DB_PASSWORD</code>. The Secret exists. What is the next diagnostic step?</summary>

Read the container's waiting message (from `kubectl get pod POD_NAME -n NAMESPACE -o jsonpath` or `kubectl describe pod POD_NAME -n NAMESPACE`), which names the exact error such as `couldn't find key password in Secret <namespace>/<name>`. Compare the referenced key with the Secret's keys and confirm both objects share the same namespace before decoding any values.

</details>

<details>
<summary>An application Pod imports a Secret with <code>envFrom</code>, and a crash report later includes the database password. What design change reduces that exposure?</summary>

Mount the sensitive value through a read-only Secret volume with a restrictive `defaultMode` (such as `0400`) and configure the application to read the file instead of an environment variable. Environment variables belong to the process environment and are frequently captured by crash reporters and debug endpoints; volume files stay in `tmpfs` on the node and avoid automatic environment dumps. Lesson advice. Pair that change with application log review and tighter `exec` RBAC.

</details>

<details>
<summary>A private-image Pod fails with <code>ImagePullBackOff</code>. The namespace has an <code>Opaque</code> Secret with <code>username</code> and <code>password</code> keys. Why does the pull fail?</summary>

The kubelet ignores `Opaque` Secrets in `imagePullSecrets`. It requires a `kubernetes.io/dockerconfigjson` (or legacy `kubernetes.io/dockercfg`) Secret in the Pod's namespace, created with `kubectl create secret docker-registry`, and referenced under `spec.imagePullSecrets` (or on the Pod's ServiceAccount when `spec.imagePullSecrets` is empty).

</details>

<details>
<summary>You update a mutable Secret consumed by a Deployment via environment variables, but running Pods keep using the old password. Why, and how do you apply the new value?</summary>

The kubelet resolves Secret environment variables when creating each container and does not rewrite the environment of running processes. Trigger a controlled rollout (syntax: `kubectl rollout restart deployment/DEPLOYMENT_NAME -n NAMESPACE`) so new Pods start with the updated Secret value.

</details>

<details>
<summary>A teammate claims the scrambled <code>data</code> field proves Kubernetes encrypts Secrets by default. How do you correct that?</summary>

Values under `data` are base64-encoded, not encrypted; anyone authorized to read the Secret can decode them with `base64 -d`. Kubernetes encrypts Secrets at rest in `etcd` only when the API server's `EncryptionConfiguration` configures an encryption provider (the default `identity` provider does not encrypt), and authorized API readers and Pods still receive decoded bytes.

</details>

<details>
<summary>A Pod mounts a Secret at <code>/etc/secrets</code>, but the app expects <code>/etc/secrets/db-password</code> while the Secret key is named <code>password</code>. Which field fixes this?</summary>

Add an `items` entry under `volumes[].secret` mapping `key: password` to `path: db-password`. By default, Kubernetes names each file after its Secret key; `items` selects and renames only the keys the container needs.

</details>

<details>
<summary>You hand-write a <code>kubernetes.io/tls</code> Secret with keys <code>cert</code> and <code>key</code>. What happens on apply, and what if the keys were named <code>tls.crt</code> and <code>tls.key</code> with placeholder text?</summary>

With `cert` and `key`, the API server rejects the object with `data[tls.crt]: Required value` and `data[tls.key]: Required value`. With `tls.crt` and `tls.key` containing placeholder text, the API server accepts the Secret because it checks key presence only; the failure surfaces later when a controller or app tries to parse the certificate. `kubectl create secret tls` checks locally that the certificate matches the key.

</details>

<details>
<summary>A Secret named <code>db-secret-v1</code> has <code>immutable: true</code>. A teammate edits <code>stringData.password</code> and runs <code>kubectl apply</code>. What happens, and how should rotation work instead?</summary>

The API server folds `stringData` into `data` and rejects the update with ``data: Forbidden: field is immutable when `immutable` is set``. Running Pods keep working. To rotate, create a new Secret (such as `db-secret-v2`) and update the Deployment's Pod template reference (`secretKeyRef.name` or volume `secretName`) so new Pods roll out, keeping `db-secret-v1` until the rollout is healthy.

</details>

---

## Hands-On Exercise

In this exercise you will create an isolated disposable Kubernetes 1.37 `kind` cluster, create and decode Secrets (including a dotted key and the trailing-newline bug), consume Secrets via environment variables and read-only `tmpfs` volume files, project a single key, diagnose `CreateContainerConfigError` and `FailedMount`, and rotate an immutable Secret on a Deployment. Every task uses placeholder values inside a dedicated `secret-lab` namespace and a private `/tmp` directory, so your own clusters, kubeconfig, and files are never touched. <!-- exam-version-literal: example 1.37 -->

Every Pod in this exercise uses the digest-pinned `busybox:1.37.0` image (`busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec`, a BusyBox release tag, not a Kubernetes version).

### Setup

**Requirements:** one Bash session with `docker` (daemon running), `kind` v0.33.0, `kubectl` client 1.36–1.38 (within one minor of the 1.37 node per the [Kubernetes version skew policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl)), `base64`, `mktemp`, and `stat`. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

Setup checks every required tool, your `kubectl` client version, and Docker connectivity **before** creating any directory or setting variables. It writes the active Docker daemon ID into `"$SECLAB_DIR/docker-id"` before calling `kind create cluster`, sets `SECLAB_CREATED=true` once the cluster is created (allowing Cleanup to run even after a partial failure), waits until the node is `Ready`, creates namespace `secret-lab`, waits for its `default` ServiceAccount (created asynchronously by the [ServiceAccount controller](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-controller) and required by [Pod admission](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-admission-controller)), verifies server version `v1.37.0`, and sets `SECLAB_READY=true` only after every check passes. All task commands use `seclab`, which refuses to run unless `SECLAB_READY=true` and always targets the private kubeconfig and cache inside `$SECLAB_DIR`.

```bash
_seclab_raw() {
  command kubectl --kubeconfig "${SECLAB_DIR:?run Setup first}/kubeconfig" \
    --cache-dir "${SECLAB_DIR:?run Setup first}/cache" \
    --context "kind-${SECLAB_CLUSTER:?run Setup first}" --namespace secret-lab "$@"
}
seclab() {
  [[ ${SECLAB_READY:-} == true ]] || {
    echo 'Setup did not finish; run Setup until it prints "Setup ready" first.' >&2
    return 1
  }
  _seclab_raw "$@"
}
seclab_must_fail() { # usage: seclab_must_fail '<expected text>' <command...>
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
seclab_reset_setup() {
  local clusters cluster daemon recorded extra kept_id
  if [[ ${SECLAB_CREATED:-} == true ]]; then
    echo 'A lab cluster was created; run the Cleanup block instead.' >&2
    return 1
  fi
  [[ ${SECLAB_DIR:-} =~ ^/tmp/ckad-seclab\.[A-Za-z0-9]{8}$ && -d $SECLAB_DIR && -n ${SECLAB_DOCKER_ID:-} ]] || {
    echo 'No failed pre-cluster Setup directory to reset; nothing removed.' >&2
    return 1
  }
  cluster=ckad-seclab-$(printf %s "${SECLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  if ! recorded=$(<"$SECLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$SECLAB_DOCKER_ID" ]]; then
    echo "The daemon record $SECLAB_DIR/docker-id is missing or differs from SECLAB_DOCKER_ID; nothing removed." >&2
    return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it first." >&2
    return 1
  fi
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters 2>/dev/null); then
    echo 'Cannot list kind clusters; fix Docker or kind and run seclab_reset_setup again.' >&2
    return 1
  fi
  if grep -qx -- "$cluster" <<<"$clusters"; then
    echo "Cluster $cluster exists; run SECLAB_CREATED=true and then run the Cleanup block." >&2
    return 1
  fi
  rm -f -- "$SECLAB_DIR/kubeconfig" "$SECLAB_DIR/kubeconfig.lock" &&
    if ! extra=$(find "$SECLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
      echo "Kept $SECLAB_DIR because it contains unexpected entries (${extra:-unreadable}); move them out and retry." >&2
      return 1
    fi &&
    kept_id=$(<"$SECLAB_DIR/docker-id") && rm -f -- "$SECLAB_DIR/docker-id" && rmdir -- "$SECLAB_DIR" || { printf '%s\n' "$kept_id" > "$SECLAB_DIR/docker-id"; false; } || return 1
  unset SECLAB_DIR SECLAB_CLUSTER SECLAB_DOCKER_ID SECLAB_READY
  echo "Reset failed Setup cleanly; you can run seclab_setup again."
}
seclab_setup() {
  local tool minor clusters dir cluster
  if [[ -n ${SECLAB_CREATED:-} || -n ${SECLAB_READY:-} || -n ${SECLAB_DIR:-} || -n ${SECLAB_CLUSTER:-} ]]; then
    echo "This shell already records lab state ('${SECLAB_CLUSTER:-unknown}'); run Cleanup or seclab_reset_setup first." >&2
    return 1
  fi
  for tool in docker kind kubectl base64 mktemp stat; do
    if ! command -v "$tool" >/dev/null 2>&1; then
      echo "Missing required tool '$tool'; install it and run seclab_setup again." >&2
      return 1
    fi
  done
  minor=$(command kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
  if [[ -z $minor || $minor -lt 36 || $minor -gt 38 ]]; then
    echo "kubectl client minor '${minor:-unknown}' is outside 1.36-1.38; install a supported kubectl first." >&2
    return 1
  fi
  if ! docker info >/dev/null 2>&1; then
    echo 'This lab needs a running Docker daemon; start Docker and run seclab_setup again.' >&2
    return 1
  fi
  if ! SECLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $SECLAB_DOCKER_ID ]]; then
    echo 'Docker reported no daemon ID; fix Docker and run seclab_setup again.' >&2
    unset SECLAB_DOCKER_ID
    return 1
  fi
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters 2>/dev/null); then
    echo 'kind could not list clusters; check Docker permissions and run seclab_setup again.' >&2
    unset SECLAB_DOCKER_ID
    return 1
  fi
  dir=$(mktemp -d /tmp/ckad-seclab.XXXXXXXX) || { unset SECLAB_DOCKER_ID; return 1; }
  cluster=ckad-seclab-$(printf %s "${dir##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  if grep -qx -- "$cluster" <<<"$clusters"; then
    rmdir -- "$dir" 2>/dev/null || true
    unset SECLAB_DOCKER_ID
    echo "A kind cluster named '$cluster' already exists; run seclab_setup again for a fresh name." >&2
    return 1
  fi
  SECLAB_DIR=$dir
  SECLAB_CLUSTER=$cluster
  printf '%s\n' "$SECLAB_DOCKER_ID" > "$SECLAB_DIR/docker-id" || return 1
  printf 'SECLAB_DIR=%s\nSECLAB_CLUSTER=%s\nSECLAB_DOCKER_ID=%s\n' "$SECLAB_DIR" "$SECLAB_CLUSTER" "$SECLAB_DOCKER_ID"
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$SECLAB_CLUSTER" \
    --kubeconfig "$SECLAB_DIR/kubeconfig" --wait 120s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 || return 1
  SECLAB_CREATED=true
  _seclab_raw wait --for=condition=Ready nodes --all --timeout=120s &&
    _seclab_raw create namespace secret-lab &&
    _seclab_raw wait --for=create serviceaccount/default --timeout=60s --request-timeout=5s &&
    _seclab_raw version | grep -Fq 'Server Version: v1.37.0' &&
    SECLAB_READY=true &&
    echo "Setup ready: cluster=$SECLAB_CLUSTER dir=$SECLAB_DIR namespace=secret-lab"
}
seclab_setup
```

**Expected output:** `SECLAB_DIR=...`, `SECLAB_CLUSTER=...`, `SECLAB_DOCKER_ID=...`, kind cluster creation messages, `node/<cluster>-control-plane condition met`, `namespace/secret-lab created`, `serviceaccount/default condition met`, and finally `Setup ready: cluster=<name> dir=<path> namespace=secret-lab`.

**If Setup fails, how to recover:**

| Where Setup stopped | Way back |
|---------------------|----------|
| Before creating `$SECLAB_DIR` (missing tool, unsupported `kubectl`, Docker stopped) | Nothing was created; fix the reported tool or daemon and run `seclab_setup` again. |
| During `kind create cluster` (before `SECLAB_CREATED=true`) | Run `seclab_reset_setup`. If kind left a partial cluster behind, `seclab_reset_setup` tells you to run `SECLAB_CREATED=true` and then run [Cleanup](#cleanup); otherwise it removes the empty run directory so you can run `seclab_setup` again. |
| After `SECLAB_CREATED=true` (node wait, namespace, ServiceAccount wait, or version mismatch) | `SECLAB_READY` stays unset so tasks will not run. Run [Cleanup](#cleanup), fix the cause, and run `seclab_setup` again. |

---

### Task 1: Create Secrets, Decode a Dotted Key, and Prove the Newline Bug

**Goal:**
1. Create an `Opaque` Secret named `app-secret` with three keys:
   - `api-key` = `lab-api-key-placeholder`
   - `db-password` = `lab-db-password-placeholder`
   - `tls.note` = `escape-dot-demo`
2. Create a second `Opaque` Secret named `newline-demo` from two files written inside `"${SECLAB_DIR:?run Setup first}/files"`:
   - `exact` = `lab-pass` (8 bytes, no trailing newline)
   - `with-newline` = `lab-pass` followed by a trailing newline (9 bytes)

<details>
<summary>Hint</summary>

Use `seclab create secret generic app-secret --from-literal=...` for the first Secret. For the second, create `"${SECLAB_DIR:?run Setup first}/files"`, write `exact` with `printf '%s'` and `with-newline` with `printf '%s\n'`, then create `newline-demo` with `--from-file`. To decode `tls.note` with JSONPath, escape the dot as `{.data.tls\.note}`.

</details>

<details>
<summary>Solution</summary>

```bash
seclab create secret generic app-secret \
  --from-literal=api-key='lab-api-key-placeholder' \
  --from-literal=db-password='lab-db-password-placeholder' \
  --from-literal=tls.note='escape-dot-demo' &&
  seclab get secret app-secret &&
  seclab get secret app-secret -o jsonpath='{.data.tls\.note}' | base64 -d && echo &&
  mkdir -p -- "${SECLAB_DIR:?run Setup first}/files" &&
  printf '%s' 'lab-pass' > "${SECLAB_DIR:?run Setup first}/files/exact" &&
  printf '%s\n' 'lab-pass' > "${SECLAB_DIR:?run Setup first}/files/with-newline" &&
  seclab create secret generic newline-demo \
    --from-file=exact="${SECLAB_DIR:?run Setup first}/files/exact" \
    --from-file=with-newline="${SECLAB_DIR:?run Setup first}/files/with-newline" &&
  seclab get secret newline-demo -o go-template='exact={{len (base64decode .data.exact)}} with-newline={{len (base64decode (index .data "with-newline"))}}{{"\n"}}'
```

</details>

**Check Task 1:**

```bash
(
  set -o pipefail
  fail() { echo "FAIL: $*" >&2; exit 1; }
  [[ $(seclab get secret app-secret -o jsonpath='{.type}') == Opaque ]] || fail 'app-secret missing or not Opaque'
  api=$(seclab get secret app-secret -o jsonpath='{.data.api-key}' | base64 -d) || fail 'cannot read api-key'
  [[ $api == 'lab-api-key-placeholder' ]] || fail 'api-key value mismatch'
  dbp=$(seclab get secret app-secret -o jsonpath='{.data.db-password}' | base64 -d) || fail 'cannot read db-password'
  [[ $dbp == 'lab-db-password-placeholder' ]] || fail 'db-password value mismatch'
  dot=$(seclab get secret app-secret -o jsonpath='{.data.tls\.note}' | base64 -d) || fail 'cannot read dotted key tls.note'
  [[ $dot == 'escape-dot-demo' ]] || fail 'tls.note value mismatch'
  enc_ex=$(seclab get secret newline-demo -o jsonpath='{.data.exact}') && [[ -n $enc_ex ]] || fail 'newline-demo exact missing'
  enc_nl=$(seclab get secret newline-demo -o jsonpath='{.data.with-newline}') && [[ -n $enc_nl ]] || fail 'newline-demo with-newline missing'
  n_ex=$(printf '%s' "$enc_ex" | base64 -d | wc -c | tr -d ' ')
  n_nl=$(printf '%s' "$enc_nl" | base64 -d | wc -c | tr -d ' ')
  [[ $n_ex == 8 && $enc_ex == 'bGFiLXBhc3M=' ]] || fail "exact expected 8 bytes (bGFiLXBhc3M=), got $n_ex ($enc_ex)"
  [[ $n_nl == 9 && $enc_nl == 'bGFiLXBhc3MK' ]] || fail "with-newline expected 9 bytes (bGFiLXBhc3MK), got $n_nl ($enc_nl)"
  echo "PASS: Task 1 verified (app-secret keys + dotted key + exact=8B vs with-newline=9B)"
)
```

---

### Task 2: Consume Keys as Environment Variables (`secretKeyRef` and `envFrom`)

**Goal:** Create a Pod named `secret-env` (using the digest-pinned `busybox:1.37.0` image and `command: ['sleep', '3600']`) that:
1. Maps `api-key` from `app-secret` to `API_KEY` via `valueFrom.secretKeyRef`.
2. Imports all keys of `app-secret` via `envFrom` with `prefix: APP_`.

Notice how Kubernetes {{exam-version ckad}} imports `APP_db-password` and `APP_tls.note` verbatim without dropping hyphenated or dotted keys.

<details>
<summary>Hint</summary>

Combine an `env` entry using `valueFrom.secretKeyRef` with an `envFrom` entry using `prefix: APP_` and `secretRef.name: app-secret` on the same container.

</details>

<details>
<summary>Solution</summary>

```bash
seclab apply -f - <<'EOF' &&
apiVersion: v1
kind: Pod
metadata:
  name: secret-env
spec:
  terminationGracePeriodSeconds: 5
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
  seclab wait --for=condition=Ready pod/secret-env --timeout=180s &&
  seclab exec secret-env -- sh -c 'env | cut -d= -f1 | grep -E "^(API_KEY|APP_)" | sort'
```

</details>

**Check Task 2:**

```bash
(
  fail() { echo "FAIL: $*" >&2; exit 1; }
  seclab wait --for=condition=Ready pod/secret-env --timeout=30s >/dev/null 2>&1 || fail 'pod/secret-env is not Ready'
  ref=$(seclab get pod secret-env -o jsonpath='{.spec.containers[0].env[?(@.name=="API_KEY")].valueFrom.secretKeyRef.name}:{.spec.containers[0].env[?(@.name=="API_KEY")].valueFrom.secretKeyRef.key}') || fail 'cannot read Pod env spec'
  [[ $ref == 'app-secret:api-key' ]] || fail "API_KEY must use secretKeyRef app-secret:api-key, got '$ref'"
  from=$(seclab get pod secret-env -o jsonpath='{.spec.containers[0].envFrom[0].prefix}:{.spec.containers[0].envFrom[0].secretRef.name}') || fail 'cannot read Pod envFrom spec'
  [[ $from == 'APP_:app-secret' ]] || fail "envFrom must use prefix APP_ and secretRef app-secret, got '$from'"
  seclab exec secret-env -- sh -c '[ "$API_KEY" = "lab-api-key-placeholder" ] && [ "$(printenv APP_db-password)" = "lab-db-password-placeholder" ] && [ "$(printenv APP_tls.note)" = "escape-dot-demo" ]' || fail 'container env values do not match app-secret'
  echo 'PASS: Task 2 verified (secretKeyRef + envFrom with hyphenated and dotted keys)'
)
```

---

### Task 3: Mount a Secret as Read-Only `tmpfs` Files with `defaultMode: 0400`

**Goal:** Create a Pod named `secret-vol` (using the digest-pinned `busybox:1.37.0` image and `command: ['sleep', '3600']`) that mounts `app-secret` at `/secrets` with `readOnly: true` and `defaultMode: 0400`.

<details>
<summary>Hint</summary>

Define a volume under `spec.volumes` with `secret.secretName: app-secret` and `secret.defaultMode: 0400`, then mount it at `/secrets` with `readOnly: true`. Remember that `ls -la /secrets` shows symlinks into `..data`, so inspect real permissions with `stat -L` or on `/secrets/..data/*`.

</details>

<details>
<summary>Solution</summary>

```bash
seclab apply -f - <<'EOF' &&
apiVersion: v1
kind: Pod
metadata:
  name: secret-vol
spec:
  terminationGracePeriodSeconds: 5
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
  seclab wait --for=condition=Ready pod/secret-vol --timeout=180s &&
  seclab exec secret-vol -- ls -la /secrets &&
  seclab exec secret-vol -- stat -L -c '%a %U %n' /secrets/api-key /secrets/db-password /secrets/tls.note &&
  seclab exec secret-vol -- grep ' /secrets ' /proc/mounts
```

</details>

**Check Task 3:**

```bash
(
  fail() { echo "FAIL: $*" >&2; exit 1; }
  seclab wait --for=condition=Ready pod/secret-vol --timeout=30s >/dev/null 2>&1 || fail 'pod/secret-vol is not Ready'
  vspec=$(seclab get pod secret-vol -o jsonpath='{.spec.volumes[0].secret.secretName}:{.spec.volumes[0].secret.defaultMode}') || fail 'cannot read volume spec'
  [[ $vspec == 'app-secret:256' ]] || fail "expected secret app-secret with defaultMode 256 (0400), got '$vspec'"
  modes=$(seclab exec secret-vol -- stat -L -c '%a' /secrets/api-key /secrets/db-password /secrets/tls.note) || fail 'cannot stat mounted files'
  [[ $modes == $'400\n400\n400' ]] || fail "expected mode 400 on all 3 files, got '$modes'"
  mnt=$(seclab exec secret-vol -- grep ' /secrets ' /proc/mounts) || fail '/secrets not found in /proc/mounts'
  [[ $mnt == *' tmpfs '* && $mnt == *' ro,'* ]] || fail "expected read-only tmpfs mount, got '$mnt'"
  seclab exec secret-vol -- sh -c '[ "$(cat /secrets/api-key)" = "lab-api-key-placeholder" ]' || fail 'api-key file content mismatch'
  seclab_must_fail 'Read-only file system' seclab exec secret-vol -- sh -c 'echo changed >/secrets/api-key' || fail 'expected read-only write refusal'
  echo 'PASS: Task 3 verified (mode 400, tmpfs ro, content match, write refused)'
)
```

---

### Task 4: Project One Key to a Chosen Path (`items`)

**Goal:** Create a Pod named `secret-projected` (using the digest-pinned `busybox:1.37.0` image and `command: ['sleep', '3600']`) that mounts **only** `db-password` from `app-secret` at `/config/db-password` with mode `0400`, leaving `api-key` and `tls.note` absent from `/config`.

<details>
<summary>Hint</summary>

Add `items` under `volumes[].secret` with `- key: db-password` and `path: db-password`, and set `defaultMode: 0400` (or `mode: 0400` on the item).

</details>

<details>
<summary>Solution</summary>

```bash
seclab apply -f - <<'EOF' &&
apiVersion: v1
kind: Pod
metadata:
  name: secret-projected
spec:
  terminationGracePeriodSeconds: 5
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
  seclab wait --for=condition=Ready pod/secret-projected --timeout=180s &&
  seclab exec secret-projected -- ls /config &&
  seclab exec secret-projected -- stat -L -c '%a %n' /config/db-password
```

</details>

**Check Task 4:**

```bash
(
  fail() { echo "FAIL: $*" >&2; exit 1; }
  seclab wait --for=condition=Ready pod/secret-projected --timeout=30s >/dev/null 2>&1 || fail 'pod/secret-projected is not Ready'
  files=$(seclab exec secret-projected -- ls /config) || fail 'cannot list /config'
  [[ $files == 'db-password' ]] || fail "expected only db-password in /config, got '$files'"
  seclab exec secret-projected -- sh -c '[ ! -e /config/api-key ] && [ ! -e /config/tls.note ]' || fail 'other Secret keys must not be mounted'
  mode=$(seclab exec secret-projected -- stat -L -c '%a' /config/db-password) || fail 'cannot stat /config/db-password'
  [[ $mode == 400 ]] || fail "expected mode 400, got '$mode'"
  seclab exec secret-projected -- sh -c '[ "$(cat /config/db-password)" = "lab-db-password-placeholder" ]' || fail 'db-password content mismatch'
  echo 'PASS: Task 4 verified (only /config/db-password mounted at mode 400)'
)
```

---

### Task 5: Diagnose Broken References (`CreateContainerConfigError` & `FailedMount`) and Fix One

**Goal:**
1. Create two broken Pods:
   - `secret-broken`: maps missing key `missing-key` from `app-secret` into env var `MISSING_VALUE` via `secretKeyRef`. Observe `CreateContainerConfigError` and its waiting message.
   - `secret-broken-vol`: projects missing key `missing-key` from `app-secret` to `/config/value` via volume `items`. Observe phase `Pending` and its `FailedMount` event (`references non-existent secret key: missing-key`).
2. Fix `secret-broken` by replacing it so `MISSING_VALUE` references `db-password` from `app-secret` (do **not** add `missing-key` to `app-secret`). Leave `secret-broken-vol` in place so the check can confirm both states.

<details>
<summary>Hint</summary>

Pod env fields cannot be edited in place, so delete `secret-broken` with `--wait=true` and recreate it pointing at `key: db-password`. For `secret-broken-vol`, poll `seclab get events --field-selector involvedObject.name=secret-broken-vol,reason=FailedMount` until the kubelet records the event.

</details>

<details>
<summary>Solution</summary>

```bash
seclab apply -f - <<'EOF' &&
apiVersion: v1
kind: Pod
metadata:
  name: secret-broken
spec:
  terminationGracePeriodSeconds: 5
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
---
apiVersion: v1
kind: Pod
metadata:
  name: secret-broken-vol
spec:
  terminationGracePeriodSeconds: 5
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
  seclab wait --for=jsonpath='{.status.containerStatuses[0].state.waiting.reason}'=CreateContainerConfigError \
    pod/secret-broken --timeout=180s &&
  seclab get pod secret-broken -o jsonpath='{.status.containerStatuses[0].state.waiting.message}{"\n"}' &&
  (
    deadline=$((SECONDS + 90))
    while (( SECONDS < deadline )); do
      msg=$(seclab get events --field-selector involvedObject.name=secret-broken-vol,reason=FailedMount \
        -o jsonpath='{range .items[*]}{.message}{"\n"}{end}')
      if [[ $msg == *'references non-existent secret key: missing-key'* ]]; then
        printf '%s\n' "$msg"
        exit 0
      fi
      sleep 2
    done
    echo 'Timed out waiting for FailedMount event on secret-broken-vol' >&2
    exit 1
  ) &&
  seclab delete pod secret-broken --ignore-not-found --wait=true --timeout=120s &&
  seclab apply -f - <<'EOF' &&
apiVersion: v1
kind: Pod
metadata:
  name: secret-broken
spec:
  terminationGracePeriodSeconds: 5
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
    env:
    - name: MISSING_VALUE
      valueFrom:
        secretKeyRef:
          name: app-secret
          key: db-password
EOF
  seclab wait --for=condition=Ready pod/secret-broken --timeout=180s &&
  seclab exec secret-broken -- sh -c '[ -n "$MISSING_VALUE" ] && echo "MISSING_VALUE is set (${#MISSING_VALUE} characters)"'
```

</details>

**Check Task 5:**

```bash
(
  fail() { echo "FAIL: $*" >&2; exit 1; }
  keys=$(seclab get secret app-secret -o go-template='{{range $k, $v := .data}}{{$k}}{{"\n"}}{{end}}') || fail 'cannot read app-secret keys'
  ! grep -qx 'missing-key' <<<"$keys" || fail 'app-secret must not be altered to add missing-key; fix the Pod reference instead'
  [[ $(seclab get pod secret-broken-vol -o jsonpath='{.status.phase}') == Pending ]] || fail 'secret-broken-vol should remain Pending'
  ev=$(seclab get events --field-selector involvedObject.name=secret-broken-vol,reason=FailedMount -o jsonpath='{range .items[*]}{.message}{"\n"}{end}') || fail 'cannot read FailedMount events'
  [[ $ev == *'references non-existent secret key: missing-key'* ]] || fail 'FailedMount event for missing-key not found on secret-broken-vol'
  seclab wait --for=condition=Ready pod/secret-broken --timeout=30s >/dev/null 2>&1 || fail 'repaired pod/secret-broken is not Ready'
  ref=$(seclab get pod secret-broken -o jsonpath='{.spec.containers[0].env[?(@.name=="MISSING_VALUE")].valueFrom.secretKeyRef.name}:{.spec.containers[0].env[?(@.name=="MISSING_VALUE")].valueFrom.secretKeyRef.key}') || fail 'cannot read secret-broken env spec'
  [[ $ref == 'app-secret:db-password' ]] || fail "expected secretKeyRef app-secret:db-password, got '$ref'"
  seclab exec secret-broken -- sh -c '[ "$MISSING_VALUE" = "lab-db-password-placeholder" ]' || fail 'MISSING_VALUE does not match db-password'
  echo 'PASS: Task 5 verified (FailedMount preserved on volume Pod; secret-broken repaired to db-password)'
)
```

---

### Task 6: Rotate an Immutable Secret on a Deployment

**Goal:**
1. Create an immutable Secret `db-cred-v1` (`immutable: true`) with `password: v1-example-pass` and a 1-replica Deployment `web-rot` (label `app: web-rot`, using the digest-pinned `busybox:1.37.0` image) that reads `DB_PASS` from `db-cred-v1` via `secretKeyRef`.
2. Prove that patching `db-cred-v1` fails because it is immutable.
3. Create a second immutable Secret `db-cred-v2` (`immutable: true`) with `password: v2-example-pass`, update `deployment/web-rot`'s Pod template to reference `db-cred-v2`, wait for the rollout, and verify the new Pod reads `v2-example-pass`.

<details>
<summary>Hint</summary>

Create `db-cred-v1` and `db-cred-v2` with `immutable: true` and `stringData.password`. Use `seclab patch deployment web-rot --type=json` (or `seclab apply` with the updated Pod template) to switch `secretKeyRef.name` from `db-cred-v1` to `db-cred-v2`, then wait with `seclab rollout status deployment/web-rot --timeout=180s`.

</details>

<details>
<summary>Solution</summary>

```bash
seclab create -f - <<'EOF' &&
apiVersion: v1
kind: Secret
metadata:
  name: db-cred-v1
type: Opaque
immutable: true
stringData:
  password: v1-example-pass
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web-rot
spec:
  replicas: 1
  selector:
    matchLabels:
      app: web-rot
  template:
    metadata:
      labels:
        app: web-rot
    spec:
      terminationGracePeriodSeconds: 5
      containers:
      - name: app
        image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
        command: ['sleep', '3600']
        env:
        - name: DB_PASS
          valueFrom:
            secretKeyRef:
              name: db-cred-v1
              key: password
EOF
  seclab rollout status deployment/web-rot --timeout=180s &&
  seclab_must_fail 'field is immutable when `immutable` is set' \
    seclab patch secret db-cred-v1 -p '{"stringData":{"password":"attempted-edit"}}' &&
  seclab create -f - <<'EOF' &&
apiVersion: v1
kind: Secret
metadata:
  name: db-cred-v2
type: Opaque
immutable: true
stringData:
  password: v2-example-pass
EOF
  seclab patch deployment web-rot --type=json \
    -p='[{"op":"replace","path":"/spec/template/spec/containers/0/env/0/valueFrom/secretKeyRef/name","value":"db-cred-v2"}]' &&
  seclab rollout status deployment/web-rot --timeout=180s &&
  new_pod=$(seclab get pods -l app=web-rot --sort-by=.metadata.creationTimestamp -o jsonpath='{.items[-1:].metadata.name}') &&
  seclab wait --for=condition=Ready "pod/$new_pod" --timeout=60s &&
  seclab exec "$new_pod" -- sh -c '[ "$DB_PASS" = "v2-example-pass" ] && echo "Rotated DB_PASS matches (${#DB_PASS} characters)"'
```

</details>

**Check Task 6:**

```bash
(
  fail() { echo "FAIL: $*" >&2; exit 1; }
  [[ $(seclab get secret db-cred-v1 -o jsonpath='{.immutable}') == true ]] || fail 'db-cred-v1 must exist with immutable: true'
  [[ $(seclab get secret db-cred-v2 -o jsonpath='{.immutable}') == true ]] || fail 'db-cred-v2 must exist with immutable: true'
  seclab_must_fail 'field is immutable when `immutable` is set' \
    seclab patch secret db-cred-v1 -p '{"stringData":{"password":"check-immutable"}}' || fail 'db-cred-v1 accepted a data edit'
  seclab rollout status deployment/web-rot --timeout=60s >/dev/null 2>&1 || fail 'deployment/web-rot rollout is not complete'
  ref=$(seclab get deployment web-rot -o jsonpath='{.spec.template.spec.containers[0].env[?(@.name=="DB_PASS")].valueFrom.secretKeyRef.name}:{.spec.template.spec.containers[0].env[?(@.name=="DB_PASS")].valueFrom.secretKeyRef.key}') || fail 'cannot read web-rot Pod template'
  [[ $ref == 'db-cred-v2:password' ]] || fail "expected deployment/web-rot DB_PASS to reference db-cred-v2:password, got '$ref'"
  pod=$(seclab get pods -l app=web-rot --sort-by=.metadata.creationTimestamp -o jsonpath='{.items[-1:].metadata.name}') && [[ -n $pod ]] || fail 'cannot find web-rot Pod'
  seclab wait --for=condition=Ready "pod/$pod" --timeout=30s >/dev/null 2>&1 || fail "pod/$pod is not Ready"
  seclab exec "$pod" -- sh -c '[ "$DB_PASS" = "v2-example-pass" ]' || fail 'running web-rot Pod does not have v2-example-pass'
  echo 'PASS: Task 6 verified (immutable db-cred-v1 rejected edit; deployment/web-rot rolled out db-cred-v2)'
)
```

---

### Cleanup

Remove only what Setup created: this run's `kind` cluster (which deletes every exercise object inside it) and this run's private directory. When copied into a new terminal, Cleanup refuses immediately and touches nothing. Before deleting the cluster, it verifies `SECLAB_CREATED=true`, checks the `/tmp/ckad-seclab.<8 chars>` directory pattern, derives the cluster name from that suffix, refuses if `SECLAB_CLUSTER` differs, and verifies that Docker still answers from the daemon ID Setup wrote to `$SECLAB_DIR/docker-id`. After confirming `kind get clusters` no longer lists the cluster, it removes only the exact files created by the exercise (`files/exact`, `files/with-newline`, `cache`, and `kubeconfig`), preserving any extra notes or manifests you saved inside `$SECLAB_DIR` or `$SECLAB_DIR/files`.

```bash
seclab_cleanup() {
  local clusters cluster daemon recorded extra
  [[ ${SECLAB_CREATED:-} == true && ${SECLAB_DIR:-} =~ ^/tmp/ckad-seclab\.[A-Za-z0-9]{8}$ && -d $SECLAB_DIR && -n ${SECLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2
    return 1
  }
  cluster=ckad-seclab-$(printf %s "${SECLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  if [[ -n ${SECLAB_CLUSTER:-} && $SECLAB_CLUSTER != "$cluster" ]]; then
    echo "SECLAB_CLUSTER '$SECLAB_CLUSTER' does not belong to $SECLAB_DIR (expected '$cluster'); nothing removed." >&2
    return 1
  fi
  if ! recorded=$(<"$SECLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$SECLAB_DOCKER_ID" ]]; then
    echo "The daemon record $SECLAB_DIR/docker-id is missing or differs from SECLAB_DOCKER_ID; nothing removed." >&2
    return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run seclab_cleanup again." >&2
    return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "${cluster:?run Setup first}" --kubeconfig "${SECLAB_DIR:?run Setup first}/kubeconfig" || return 1
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $SECLAB_DIR until deletion of $cluster is confirmed." >&2
    return 1
  fi
  if grep -qx -- "$cluster" <<<"$clusters"; then
    echo "kind still lists $cluster; run seclab_cleanup again." >&2
    return 1
  fi
  if [[ -d "$SECLAB_DIR/files" ]]; then
    rm -f -- "${SECLAB_DIR:?run Setup first}/files/exact" "${SECLAB_DIR:?run Setup first}/files/with-newline" &&
      if ! extra=$(find "$SECLAB_DIR/files" -mindepth 1 -maxdepth 1 -print -quit) || [[ -n $extra ]]; then
        echo "Cluster is gone, but $SECLAB_DIR/files holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2
        return 1
      fi &&
      rmdir -- "${SECLAB_DIR:?run Setup first}/files" || return 1
  fi
  rm -rf -- "${SECLAB_DIR:?run Setup first}/cache" &&
    rm -f -- "${SECLAB_DIR:?run Setup first}/kubeconfig" "${SECLAB_DIR:?run Setup first}/kubeconfig.lock" &&
    if ! extra=$(find "$SECLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then
      echo "Cluster is gone, but $SECLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2
      return 1
    fi &&
    rm -f -- "$SECLAB_DIR/docker-id" && rmdir -- "$SECLAB_DIR" || { printf '%s\n' "$recorded" > "$SECLAB_DIR/docker-id"; false; } || return 1
  echo "Removed kind cluster $cluster and $SECLAB_DIR."
  unset SECLAB_CREATED SECLAB_READY SECLAB_CLUSTER SECLAB_DIR SECLAB_DOCKER_ID new_pod
  unset -f _seclab_raw seclab seclab_must_fail seclab_reset_setup seclab_setup
}
if ! seclab_cleanup; then
  echo "seclab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
  false
fi
```

**Expected output:** `Deleting cluster "ckad-seclab-..."` followed by `Removed kind cluster ckad-seclab-<suffix> and /tmp/ckad-seclab.<suffix>.`

**Recovery notes:**
- Running Cleanup again after a partial failure is safe: `kind delete cluster` treats an already-deleted cluster as gone, and Cleanup still verifies `kind get clusters` before removing files.
- If Cleanup reports extra files in `$SECLAB_DIR` or `$SECLAB_DIR/files`, move your files elsewhere and run the Cleanup block again.
- If `kind` reports `failed to update kubeconfig`, remove the corrupt kubeconfig and lock with `rm -f -- "${SECLAB_DIR:?set SECLAB_DIR first}/kubeconfig" "${SECLAB_DIR:?set SECLAB_DIR first}/kubeconfig.lock"` and run the Cleanup block again.
- If Docker switched contexts or `DOCKER_HOST`, switch back so `docker info --format '{{.ID}}'` matches the recorded ID and run Cleanup again.
- If you lose the Bash session, recover in a new shell using the `SECLAB_DIR=...` line Setup printed (or list `/tmp/ckad-seclab.*` and confirm the directory is yours). Set `SECLAB_DIR` to that path, read Setup's daemon record with `SECLAB_DOCKER_ID=$(<"$SECLAB_DIR/docker-id")` (never from whatever daemon Docker selects now; skip any directory without `docker-id`), run `SECLAB_CREATED=true`, and run the Cleanup block above. Do this only for a run directory you know this exercise created.

---

## Learner check

> The default CKAD rotation path is kubelet-native: change the Secret reference in the Pod template so the Deployment template hash changes and new Pods roll out.

Before moving on, explain why `kubectl set env deployment/DEPLOYMENT_NAME -n NAMESPACE DB_SECRET_NAME=NEW_SECRET_NAME` is not a generic Secret rotation fix, and name the Pod template fields you would patch instead for a workload that uses `secretKeyRef`, a Secret volume, or `imagePullSecrets`.

---

## Sources

Every factual claim in this lesson was verified on 2027-01-02 against the Kubernetes 1.37 documentation (`v1-37.docs.kubernetes.io`), the Kubernetes `v1.37.0` source tree, the Kubernetes 1.38 changelog (for the upgrade note), and `kind` v0.33.0. Where the 1.37 concept page and the `v1.37.0` kubelet source disagree (`envFrom` key filtering), the lesson follows the source and notes the discrepancy. <!-- exam-version-literal: historical 1.37 1.38 -->

- [CKAD Curriculum (CNCF)](https://github.com/cncf/curriculum/blob/master/CKAD_Curriculum.pdf) — "Create & consume Secrets" under Application Environment, Configuration and Security.
- [Secrets (Kubernetes 1.37)](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/) — built-in types, key naming rules, 1 MiB size limit, `stringData` merging and server-side apply warning, volume `tmpfs` storage, `subPath` update limit, `imagePullSecrets`, `immutable: true`, and `list`/`watch`/`privileged` security warnings. <!-- exam-version-literal: example 1.37 -->
- [Distribute Credentials Securely Using Secrets (Kubernetes 1.37)](https://v1-37.docs.kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/) — `secretKeyRef`, `envFrom`, Secret volumes, `items` projection, default file mode `0644`, and YAML octal vs JSON decimal `defaultMode`. <!-- exam-version-literal: example 1.37 -->
- [Managing Secrets using kubectl](https://v1-37.docs.kubernetes.io/docs/tasks/configmap-secret/managing-secret-using-kubectl/) and [Managing Secrets using configuration files](https://v1-37.docs.kubernetes.io/docs/tasks/configmap-secret/managing-secret-using-config-file/) — imperative creation, file-based creation, `data` vs `stringData`, and inspecting/decoding Secrets.
- [JSONPath support (Kubernetes 1.37)](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/jsonpath/#use-with-kubectl) — escaping dots in map keys (`{.data.tls\.crt}`). <!-- exam-version-literal: example 1.37 -->
- [`kubectl create secret generic`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_secret_generic/), [`tls`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_secret_tls/), [`docker-registry`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_secret_docker-registry/), [`kubectl diff`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_diff/), and their `v1.37.0` sources ([`create_secret_tls.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_secret_tls.go), [`create_secret_docker.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_secret_docker.go), [`diff.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/diff/diff.go)) — CLI validation (`tls.X509KeyPair`), default `--docker-server`, and `kubectl diff` Secret masking (`--show-secrets` added in 1.36). <!-- exam-version-literal: historical 1.36 -->
- [Core validation (`validation.go`, `v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go) and [ObjectMeta validation (`objectmeta.go`, `v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apimachinery/pkg/api/validation/objectmeta.go) — `MaxSecretSize`, required keys per Secret type, immutable `type` and `metadata.name`, immutable `data` error message, and Pod spec immutability.
- [Kubelet pods (`kubelet_pods.go`, `v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go) and [kuberuntime container start (`kuberuntime_container.go`, `v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container.go) — `envFrom` importing all Secret keys, `optional` handling, and `CreateContainerConfigError`.
- [Secret volume plugin (`secret.go`, `v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/secret/secret.go) and [Swap memory management: memory-backed volumes](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/swap-memory-management/#memory-backed-volumes) — memory-backed `tmpfs`, read-only mounts, `defaultMode`, `references non-existent secret key`, and `noswap` kernel support.
- [Pull an Image from a Private Registry](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/pull-image-private-registry/#log-in-to-docker-hub), [Images: `imagePullSecrets` and credential verification](https://v1-37.docs.kubernetes.io/docs/concepts/containers/images/#ensureimagepullcredentialverification), [`secrets.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/credentialprovider/secrets/secrets.go), [`image_pull_manager.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/images/pullmanager/image_pull_manager.go), [`image_manager.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/images/image_manager.go), and [ServiceAccount admission (`admission.go`, `v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/serviceaccount/admission.go) — Docker credential store empty `auths`, `imagePullSecrets` copying when Pod list is empty, and warm-node Secret coordinate reuse.
- [Feature gates (`kube_features.go`, `v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go), [API server feature gates (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/features/kube_features.go), [Feature Gates reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/), and [Kubernetes 1.38 Changelog](https://github.com/kubernetes/kubernetes/blob/v1.38.0/CHANGELOG/CHANGELOG-1.38.md) — `RelaxedEnvironmentVariableValidation`, `KubeletEnsureSecretPulledImages`, `KubeletServiceAccountTokenForCredentialProviders`, `AtomicWriteVolumeUserFields`, and `KMSv1`/`KMSv2`. <!-- exam-version-literal: example 1.38 -->
- [Encrypting Confidential Data at Rest](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/encrypt-data/#providers), [Using RBAC Authorization](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/rbac/), and [Good practices for Kubernetes Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/security/secrets-good-practices/) — `EncryptionConfiguration` providers, `view`/`edit` ClusterRoles, `resourceNames` field selector requirement, and least-privilege Secret handling.
- [Managing Service Accounts](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/) and [`defaults.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/serviceaccount/config/v1alpha1/defaults.go) — `default` ServiceAccount controller/admission and legacy token cleaner defaults.
- [Kubelet defaults (`defaults.go`, `v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go), [Version Skew Policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl), and [`kind` v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — `syncFrequency`, `Watch` cache strategy, `NeverVerifyPreloadedImages`, kubectl skew, and pinned `kindest/node:v1.37.0` digest.

## Next Module

[Module 4.3: Resource Requirements](../module-4.3-resources/) - Configure CPU and memory requests and limits so Pods ask for the compute they need without starving their neighbors.
