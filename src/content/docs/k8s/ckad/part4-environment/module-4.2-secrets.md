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
> **Prerequisites**: [Module 4.1: ConfigMaps](../module-4.1-configmaps/), understanding of base64 encoding
>
> **Exam environment**: The CKAD exam environment runs Kubernetes {{exam-version ckad}}. Lesson checked against the Kubernetes 1.37 documentation, release notes and source on 2026-12-02; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

---

## Learning Outcomes

After completing this module, you will be able to create, configure, diagnose, and evaluate Kubernetes Secrets in a way that matches CKAD expectations on a Kubernetes {{exam-version ckad}} cluster, while also building habits that transfer to production clusters.

- **Create** generic, file-based, TLS, and docker-registry Secrets with `kubectl` and declarative YAML while avoiding local credential leakage.
- **Configure** Pods to consume Secrets through environment variables, `envFrom`, volume mounts, key projection, file modes, and `imagePullSecrets`.
- **Diagnose** authentication, `CreateContainerConfigError`, `FailedMount`, and `ImagePullBackOff` failures caused by encoding, naming, key, or type mistakes.
- **Evaluate** Kubernetes Secret security boundaries, including base64 encoding, RBAC, encryption at rest, and exposure through logs, annotations, or process environments.

---

## Why This Module Matters

Hypothetical scenario: you deploy a web Pod that starts cleanly in staging, but production immediately reports database authentication failures. The Secret exists, the key name looks correct, and the application logs show the right username, so the first instinct is to blame the database. The actual failure is a trailing newline that was encoded into the password when somebody used `echo` without `-n`, which means the application sends a different byte sequence than the database expects.

That small error captures why Secrets deserve more care than ConfigMaps. A ConfigMap mistake usually breaks feature flags or endpoint names; a Secret mistake can block image pulls, expose credentials through logs, or give a team false confidence because the YAML appears valid. The CKAD exam tests this as a practical skill, not a security policy essay: you need to create Secrets quickly, mount them correctly, and debug the failure mode from Pod status and events without leaking the sensitive input while you work.

The safe deposit box analogy is still useful, as long as you do not stretch it too far. A ConfigMap is like a public bulletin board inside the cluster, while a Secret is closer to a safe deposit box that only certain workloads and users can open. The box label is visible, the contents are handed to authorized Pods in plain form, and the bank vault still needs guards; Kubernetes gives you a better object for sensitive material, but it does not make careless handling safe by itself.

In this module you will build the same Secret several ways, compare the built-in Secret types, consume values through environment variables and mounted files, and practice debugging the common errors that show up as authentication failures or Pod startup delays. Keep one question in view as you read: which boundary are you protecting at each step, the YAML representation, the API object, the kubelet handoff, the application process, or the people and tools that can read the object?

---

## Creating Secrets Without Leaking the Inputs

A Kubernetes Secret is an API object with a small amount of key-value data and a type that tells Kubernetes how to interpret that data. The default type, `Opaque`, stores arbitrary keys for your application, which makes it the closest Secret equivalent to a ConfigMap. The important difference is not that Kubernetes magically encrypts the value for you; it is that the API server, CLI, and Pod specification give Secrets a distinct handling path that you can combine with RBAC, encryption at rest, and careful Pod design.

The fastest CKAD path is usually imperative creation, because `kubectl create secret generic` handles the base64 encoding for you. That removes one common source of mistakes while still producing a normal Secret object in the API. The examples use safe demonstration values; never paste a real credential into a lesson, a ticket, or a shared terminal.

```bash
# Single key-value
kubectl create secret generic db-secret --from-literal=password='example-password'
```

The same command can accept several literals, and the key names become the keys under the Secret's `data` field. Keys may contain only letters, digits, `-`, `_`, and `.`, and `kubectl` refuses a duplicate key before it sends anything. This style is convenient during an exam because it is short and does not require you to create a temporary manifest, but it is not ideal for a shared terminal history. In a real environment, prefer a secret manager or a workflow that avoids putting sensitive values directly into shell history.

```bash
# Multiple key-values
kubectl create secret generic db-secret \
  --from-literal=username=admin \
  --from-literal=password='example-password' \
  --from-literal=host=db.example.com
```

File-based creation is useful when the application already expects separate files, such as a username file and a password file. It also avoids placing the sensitive value directly in the command line, although the temporary files still need careful cleanup and should not be created in a repository directory. `--from-file` stores the file's bytes exactly, so write the files with `printf '%s'` (or `echo -n`) when the value must not end in a newline. A new directory from `mktemp -d` is readable only by you and keeps the files apart from your own files of the same names; remove that directory afterwards.

```bash
# Create files with sensitive data, without a trailing newline
secret_dir=$(mktemp -d) &&
printf '%s' 'admin' > "$secret_dir/username.txt" &&
printf '%s' 'example-password' > "$secret_dir/password.txt"

# Create Secret from files
kubectl create secret generic db-secret \
  --from-file=username="$secret_dir/username.txt" \
  --from-file=password="$secret_dir/password.txt"

# Cleanup files
rm -r "$secret_dir"
```

When you write YAML yourself, the `data` field must contain base64-encoded values. Base64 is only a transport encoding, so the encoded strings below are not protected from anyone who can read the object. This style is useful when a task gives you encoded input or when you need a fully declarative object, but it is also where newline mistakes and copy-paste damage are easiest to introduce.

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: db-secret
type: Opaque
data:
  username: YWRtaW4=      # base64 of 'admin'
  password: bXlzZWNyZXQ=  # base64 of 'mysecret'
```

Pause and predict: if you run `echo 'mypassword' | base64` instead of `echo -n 'mypassword' | base64`, which bytes does the application receive after Kubernetes decodes the Secret, and why would a database reject them?

<details>
<summary>Answer</summary>

The command without `-n` encodes a newline after the password (`bXlwYXNzd29yZAo=` instead of `bXlwYXNzd29yZA==`), so the decoded value becomes `mypassword\n` rather than `mypassword`. The database compares bytes, and the extra newline makes the password wrong. That distinction is invisible in many log lines, which is why authentication failures from newline encoding can feel confusing until you count the decoded bytes.

</details>

The `stringData` field gives you a safer authoring experience because you write plain text in the manifest and let the API server encode it into `data`. Every `stringData` key is merged into `data`, and when a key appears in both fields the `stringData` value wins. The API server never returns `stringData`: a later `kubectl get secret -o yaml` shows only the encoded `data` field. Two cautions apply. The Kubernetes documentation warns that `stringData` does not work well with server-side apply. And a client-side `kubectl apply` records the whole manifest you applied, `stringData` included, in the `kubectl.kubernetes.io/last-applied-configuration` annotation, so the plain text is readable on the object by anyone who can read the Secret; `kubectl create` writes no such annotation.

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: db-secret
type: Opaque
stringData:
  username: admin
  password: mysecret
```

Declarative practice should also include server-side validation before you create the object. The dry-run command below asks the API server to validate and render the object without storing it, which is helpful when you need a manifest skeleton during an exam. It also teaches a useful production habit: generate or validate structure separately from the step that places sensitive material into the cluster.

```bash
kubectl create secret generic db-secret \
  --from-literal=username=admin \
  --from-literal=password='example-password' \
  --dry-run=server \
  -o yaml
```

After creation, inspect metadata first and decode only the specific key you need. `kubectl get secret` prints only the name, type, number of keys, and age, but `-o yaml` exposes encoded data to anyone with read access. Treat the ability to read a Secret as sensitive access, because decoding is a one-command operation and the API server will not ask why you wanted the value.

```bash
kubectl get secret db-secret
# NAME        TYPE     DATA   AGE
# db-secret   Opaque   3      12s
kubectl get secret db-secret -o yaml
kubectl get secret db-secret -o jsonpath='{.data.password}' | base64 -d
echo
```

---

## Secret Types and API Shape

Secret types are more than labels. For generic application credentials, the `Opaque` type is flexible because Kubernetes does not validate the meaning of your keys. For most built-in types, the API server checks that the required keys are present before it stores the object, and the kubelet or another component can then use the Secret without your application parsing it manually. Choosing the right type is therefore a compatibility decision, not just a documentation preference. The `type` field is also immutable: changing it on an existing Secret fails with `field is immutable`, so a wrong type means deleting and recreating the Secret.

| Type | Purpose | What the API server requires |
|------|---------|------------------------------|
| `Opaque` (or an empty type) | Default, arbitrary user data | Nothing beyond valid key names |
| `kubernetes.io/service-account-token` | Legacy long-lived ServiceAccount token | The `kubernetes.io/service-account.name` annotation; a controller fills in `token` |
| `kubernetes.io/dockercfg` | Legacy `~/.dockercfg` registry credentials | A `.dockercfg` key holding a JSON object (an array or string is rejected) |
| `kubernetes.io/dockerconfigjson` | `~/.docker/config.json` registry credentials | A `.dockerconfigjson` key holding a JSON object (an array or string is rejected) |
| `kubernetes.io/basic-auth` | Basic authentication | At least one of `username` and `password` |
| `kubernetes.io/ssh-auth` | SSH credentials | A non-empty `ssh-privatekey` |
| `kubernetes.io/tls` | TLS certificate and key | Both `tls.crt` and `tls.key` (contents are not checked) |
| `bootstrap.kubernetes.io/token` | Node bootstrap tokens, usually in `kube-system` | No shape check by the API server |

The docker-registry type is the one CKAD learners most often meet through `ImagePullBackOff`. A private image pull does not read arbitrary keys like `username` and `password`; the kubelet uses only `imagePullSecrets` of type `kubernetes.io/dockerconfigjson` (or the legacy `kubernetes.io/dockercfg`). The imperative command below creates the `.dockerconfigjson` shape for you, which is why it is usually safer than hand-writing the JSON under exam pressure. `--docker-server` defaults to Docker Hub (`https://index.docker.io/v1/`) and `--docker-email` is optional; `--from-file=.dockerconfigjson=path/to/config.json` imports an existing Docker config instead.

```bash
kubectl create secret docker-registry my-registry \
  --docker-server=registry.example.com \
  --docker-username=user \
  --docker-password='your-registry-password' \
  --docker-email=user@example.com
```

Creating the registry Secret is only half of the pull path. The Pod must reference it through `imagePullSecrets`, and the Secret must live in the same namespace as the Pod that uses it. The reference resolves only in the Pod's namespace, so a registry Secret that exists only in another namespace is not available to the Pod, and a pull that needs that credential fails unless the node supplies one another way (a node-level registry configuration or a kubelet credential provider plugin). You can also list the Secret under a ServiceAccount's `imagePullSecrets`: when a Pod that runs as that ServiceAccount is created with no `imagePullSecrets` of its own, the ServiceAccount admission plugin copies the ServiceAccount's list into the Pod spec. A Pod that names its own pull Secrets keeps only those.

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

Image pull credentials also interact with images that are already on the node. With the kubelet's ensure-secret-pulled-images behaviour on, an image that the kubelet pulled with credentials can be reused by another Pod only if that Pod's credentials are the ones that pulled it or the kubelet can verify them against the registry, so a Pod without valid credentials can no longer ride on another Pod's earlier credentialed pull. Images placed on the node outside the kubelet (preloaded images) are not checked under the default policy, `NeverVerifyPreloadedImages`. The maturity of this and related kubelet credential features changes from release to release, so it sits in the dated snapshot below rather than in the teaching.

> **Image-credential snapshot — as of 2026-12, for Kubernetes 1.37. These states change between releases; verify against the feature-gate reference and release notes before relying on them.** <!-- exam-version-literal: historical 1.37 -->
>
> | Capability | Feature gate | Maturity | Default |
> |------------|--------------|----------|---------|
> | Re-verify credentials for cached images pulled with credentials (policy `imagePullCredentialsVerificationPolicy`, default `NeverVerifyPreloadedImages`) | `KubeletEnsureSecretPulledImages` | Beta since 1.35 <!-- exam-version-literal: historical 1.35 --> | On |
> | Credential provider plugins receive a ServiceAccount token for the Pod | `KubeletServiceAccountTokenForCredentialProviders` | Beta since 1.34 <!-- exam-version-literal: historical 1.34 --> | On |
> | Owner UID for files written into Secret and ConfigMap volumes (`defaultUser`) | `AtomicWriteVolumeUserFields` | Alpha, new in 1.37 <!-- exam-version-literal: historical 1.37 --> | Off; not used in this lesson |

TLS Secrets follow a similar shape rule, but the required keys are `tls.crt` and `tls.key`. `kubectl create secret tls` reads both PEM files and refuses to create the Secret when the certificate does not match the private key, then stores them under the expected keys. Your application or Ingress controller can then mount or reference the Secret without inventing a custom key convention.

```bash
kubectl create secret tls my-tls \
  --cert=path/to/cert.pem \
  --key=path/to/key.pem
```

The declarative form makes the same contract visible. If you create a `kubernetes.io/tls` Secret by hand, the encoded values must appear under `tls.crt` and `tls.key`; renaming them to `cert` and `key` makes the API server reject the object with `data[tls.crt]: Required value` and `data[tls.key]: Required value`. The API server checks only that the keys exist, not that they hold a valid certificate and key, so the placeholder values below are accepted even though no TLS library could use them.

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: my-tls
type: kubernetes.io/tls
data:
  # Placeholders: base64 of a PEM header line only, not a usable certificate or key
  tls.crt: LS0tLS1CRUdJTiBDRVJUSUZJQ0FURS0tLS0tCg==
  tls.key: LS0tLS1CRUdJTiBQUklWQVRFIEtFWS0tLS0tCg==
```

Basic authentication and SSH authentication types are useful when a tool expects conventional key names, but they do not add cryptographic protection by themselves. A `kubernetes.io/basic-auth` Secret still needs RBAC and storage protection, and an `ssh-auth` Secret still hands the private key to a Pod that can read the mounted file. The type helps consumers agree on shape; it does not replace least privilege or key rotation.

Exercise scenario: your Pod can read an `Opaque` Secret named `my-registry`, but private image pulls still fail. The useful question is not whether the Secret contains a username and password; it is whether the kubelet sees a correctly typed docker config Secret through `imagePullSecrets` in the Pod namespace. This debugging habit keeps you from staring at application credentials when the failure actually happens before the container starts.

---

## Consuming Secrets in Pods

A Pod can consume Secret data as environment variables or as files from a Secret volume. Both methods deliver decoded values to the container, so the difference is about ergonomics, update behavior, and exposure surface rather than encryption. Environment variables are simple for twelve-factor applications, but they become part of the process environment; mounted files fit many libraries and avoid some accidental logging paths, but the application must read from the filesystem.

For a single environment variable, use `valueFrom.secretKeyRef` and name the exact Secret key. This form is explicit and easy to debug because the Pod spec tells you which variable depends on which Secret key. It also fails loudly: if the Secret or the key is missing and the reference is not `optional: true`, the container stays waiting with reason `CreateContainerConfigError`, and the waiting message reads `secret "db-secret" not found` or `couldn't find key password in Secret <namespace>/db-secret`.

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
    - name: DB_PASSWORD
      valueFrom:
        secretKeyRef:
          name: db-secret
          key: password
```

The `envFrom` form imports all keys from the Secret as variables, which is shorter but less explicit. An optional `prefix` is prepended to every imported name, and explicit `env` entries win over `envFrom` when the same name appears in both. Key names behave as they do for ConfigMaps in [Module 4.1](../module-4.1-configmaps/). From Kubernetes 1.8 through 1.29 the kubelet skipped an `envFrom` name, checked after adding any `prefix`, that failed the old variable-name rule, which allowed letters, digits, `_`, `-` and `.` but not a leading digit or a leading `..`, so an unprefixed key such as `1st-token` was dropped with an `InvalidEnvironmentVariableNames` event while `db-password` without a prefix was imported; the first `envFrom` releases, 1.6 and 1.7, used a stricter C-identifier rule that dropped `db-password` too. Since 1.30 the kubelet skips no key, and the `RelaxedEnvironmentVariableValidation` feature, stable and always on since 1.34, accepts any printable ASCII name without `=`. Every Secret key fits that rule, so on a {{exam-version ckad}} cluster `envFrom` imports a key such as `db-password`, `tls.crt` or `1st-token` as written. The Secrets concept page on kubernetes.io still says keys that break the naming rules are skipped; the {{exam-version ckad}} kubelet source skips none. A shell cannot expand `$db-password`, so the variable is reachable only through the process environment, for example with `printenv db-password`. Use `envFrom` deliberately: a key added to the Secret later silently becomes a new variable in every new container. <!-- exam-version-literal: historical 1.29 1.30 1.34 -->

**Kubernetes 1.38 upgrade** — Remove `RelaxedEnvironmentVariableValidation` from `--feature-gates` before upgrading. [Relaxed validation stays on without the gate](https://github.com/kubernetes/kubernetes/blob/v1.38.0/CHANGELOG/CHANGELOG-1.38.md#L491), so `envFrom` still imports `db-password`. For volume files, [`AtomicWriteVolumeUserFields` is now beta and on by default](https://github.com/kubernetes/kubernetes/blob/v1.38.0/CHANGELOG/CHANGELOG-1.38.md#L581). You can set the owner UID with `defaultUser`. <!-- exam-version-literal: example 1.38 -->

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
    - secretRef:
        name: db-secret
```

Mounted files give you a different contract. Kubernetes creates files inside the container, one file per Secret key by default, and the file contents are decoded values. The kubelet writes Secret volumes to a memory-backed `tmpfs` filesystem on the node instead of the node's disk, and it removes its copy when the Pod is deleted. Memory is not a guarantee by itself: on a node with swap enabled, `tmpfs` pages can be swapped out to disk unless the kubelet mounts the volume with the `noswap` option, which it adds only when the node's kernel supports it. Secret volumes are always mounted read-only, whatever the mount says; writing `readOnly: true` on the mount makes that intent visible to reviewers.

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
    - name: secret-volume
      mountPath: /etc/secrets
      readOnly: true
  volumes:
  - name: secret-volume
    secret:
      secretName: db-secret
```

Before running this, what output do you expect from `ls -l /etc/secrets` inside the container, and why would the file names matter to the application?

<details>
<summary>Answer</summary>

Kubernetes uses the Secret keys as file names unless you project specific keys to specific paths, so a key named `password` becomes `/etc/secrets/password`. `ls -l` shows each visible file as a symlink into a hidden `..data` directory, which is how the kubelet swaps in new content atomically. An application configured to read `/etc/secrets/db-password` fails unless you map the key to that path with `items`.

</details>

File permissions are part of the volume contract. Files in a Secret volume get mode `0644` unless you set `defaultMode` on the volume or `mode` on one `items` entry. A credential file often should be owner-readable only, especially when the image contains multiple users or helper processes, and `defaultMode: 0400` does that. YAML accepts the octal form; JSON has no octal numbers and does not allow a number with a leading zero, so `0400` is not valid JSON: write the decimal value `256` there. The visible names are symlinks, so check the mode on the real file under `..data`. A Pod-level `fsGroup` can add group permission bits, so with `fsGroup` the final mode can differ from `defaultMode`.

```yaml
volumes:
- name: secret-volume
  secret:
    secretName: db-secret
    defaultMode: 0400  # Read-only for the owner; JSON needs the decimal 256
```

You can also project only selected keys and rename them as files. This is useful when a Secret contains several related values but a container should see only one, or when the application expects a specific filename. It is not a substitute for separate Secrets and RBAC boundaries, but it reduces accidental exposure inside a shared container filesystem. If an `items` entry names a key that the Secret does not have and the volume is not `optional: true`, the volume cannot be set up: the Pod stays in `ContainerCreating` and a `FailedMount` event ends in `references non-existent secret key: <key>`.

```yaml
volumes:
- name: secret-volume
  secret:
    secretName: db-secret
    items:
    - key: password
      path: db-password
```

The flow is easier to remember when you separate storage representation from delivery representation. Kubernetes stores Secret values under encoded `data` keys in the API object, then the kubelet delivers decoded values to the Pod as environment entries or files.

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

One detail that surprises new users is update behavior, and it matches ConfigMaps exactly. Environment variables are resolved when the kubelet creates the container, so a Secret change never rewrites a running process environment; a new container (a restart or a new Pod) reads the current value. Files in a Secret volume are updated in place, usually within the kubelet sync period (one minute by default) plus the delay of the cache chosen by `configMapAndSecretChangeDetectionStrategy` (`Watch` by default). A `subPath` mount of a Secret key never receives updates. Even when the file changes, an application that read the credential once at startup keeps using the old value until it rereads the file or restarts.

---

## Encoding, Rotation, and Debugging Without Guesswork

Base64 encoding exists because Secret values can contain bytes that are awkward to place directly in YAML. It is not encryption, hashing, masking, or access control. Anyone who can read the Secret object can decode the values, and anyone who can exec into a Pod that received the Secret may be able to read the delivered value from a file or process environment.

The safest exam habit is to encode with `printf '%s'` or `echo -n`, or to avoid manual encoding by using `stringData` and imperative creation. When you must inspect a value, decode only the key you need and immediately print a newline separately so your terminal prompt does not run into the decoded output. This keeps the diagnostic command precise and avoids copying extra bytes into later troubleshooting.

```bash
# Encode
echo -n 'mysecret' | base64
# bXlzZWNyZXQ=

# Decode
echo 'bXlzZWNyZXQ=' | base64 -d
# mysecret

# View one key decoded
kubectl get secret db-secret -o jsonpath='{.data.password}' | base64 -d
echo

# Count the bytes instead of printing them (a trailing newline adds one)
kubectl get secret db-secret -o go-template='{{len (base64decode .data.password)}}{{"\n"}}'
```

The first debugging fork is whether the Pod failed before the container started or the application failed after it started. Missing Secret names, missing keys, and invalid image pull Secrets show up in the container's waiting state and in Pod events before the workload begins running. Wrong decoded values usually let the container start, then show up as application authentication errors, crash loops, or readiness failures.

| Reference | What is missing | What you see |
|-----------|-----------------|--------------|
| `secretKeyRef` or `envFrom.secretRef` | The Secret | Container waiting in `CreateContainerConfigError`, message `secret "<name>" not found` |
| `secretKeyRef` | The key | `CreateContainerConfigError`, message `couldn't find key <key> in Secret <namespace>/<name>` |
| Secret volume | The Secret | Pod stays `ContainerCreating`; `FailedMount` events name the missing Secret |
| Secret volume with `items` | A listed key | Pod stays `ContainerCreating`; `FailedMount` event ends in `references non-existent secret key: <key>` |
| `imagePullSecrets` | The Secret, or valid credentials | `ErrImagePull` then `ImagePullBackOff`; when a named pull Secret is missing and a pull fails, a `FailedToRetrieveImagePullSecret` warning names it |
| Any env or volume reference with `optional: true` | Secret or key | Container starts; the variable is absent or the file is missing |

The kubelet also records each container creation failure as a `Failed` event whose message starts with `Error:` and repeats the waiting message. Mount failures never reach the container state, so read them from events.

```bash
# Waiting reason and message for each container of a Pod
kubectl get pod app -o jsonpath='{range .status.containerStatuses[*]}{.name}{": "}{.state.waiting.reason}{" "}{.state.waiting.message}{"\n"}{end}'

# Container creation failures and mount failures as events
kubectl get events --field-selector involvedObject.name=app,reason=Failed
kubectl get events --field-selector involvedObject.name=app,reason=FailedMount
```

A `CreateContainerConfigError` means the kubelet cannot construct the container configuration, and with Secrets that is almost always a referenced Secret or key that is missing. Start with the Pod spec, confirm the namespace, then confirm the Secret name and key spelling. Do not decode values until those structural checks pass, because an absent key cannot be fixed by changing the password bytes.

```bash
kubectl get pod app -o yaml
kubectl get secret db-secret -o go-template='{{range $k, $v := .data}}{{$k}}{{"\n"}}{{end}}'
kubectl describe pod app
```

An `ImagePullBackOff` tied to private registry credentials has a different path. Confirm the Secret type, confirm that the Pod references it through `imagePullSecrets`, and confirm that both objects are in the same namespace. A generic Secret with the right-looking username and password is still the wrong shape for the kubelet's registry authentication flow.

```bash
kubectl get secret my-registry -o jsonpath='{.type}'
echo
kubectl get pod private-image-demo -o jsonpath='{.spec.imagePullSecrets[*].name}'
echo
kubectl describe pod private-image-demo
```

Rotation adds one more operational layer. Updating a Secret object does not update every running application immediately, because applications read credentials at different times and through different delivery paths. For CKAD tasks, you can often delete and recreate a Pod after changing a Secret; for production workloads, you usually want a controlled rollout that restarts Pods in a predictable order. The pipe below regenerates the Secret and applies it; note that the client-side `apply` records the generated manifest, with its encoded `data`, in the last-applied annotation.

```bash
kubectl create secret generic db-secret \
  -n secret-lab \
  --from-literal=username=admin \
  --from-literal=password='rotated-example-password' \
  --dry-run=client \
  -o yaml | kubectl apply -n secret-lab -f -

kubectl rollout restart deployment/app -n secret-lab
```

The quick reference below collects the commands as a set of diagnostic verbs: create the object, view the encoded representation, decode a specific key, edit only when appropriate, compare before applying, and delete lab resources when finished. In real teams, prefer declarative or secret-manager-driven rotation over manual edits for long-lived credentials.

```bash
# Create
kubectl create secret generic NAME --from-literal=KEY=VALUE
kubectl create secret generic NAME --from-file=FILE
kubectl create secret tls NAME --cert=CERT --key=KEY
kubectl create secret docker-registry NAME --docker-server=... --docker-username=... --docker-password=...

# View (base64 encoded)
kubectl get secret NAME -o yaml

# Decode specific key
kubectl get secret NAME -o jsonpath='{.data.KEY}' | base64 -d

# Compare a manifest with the live object; values under a Secret's data are masked unless you
# add --show-secrets, but annotations (including the last-applied one) are shown as they are
kubectl diff -f secret.yaml

# Edit
kubectl edit secret NAME

# Delete
kubectl delete secret NAME
```

When troubleshooting authentication, resist the urge to print every credential to the terminal. Compare structure first: Secret name, key name, namespace, type, mount path, file mode, and Pod reference. Decode only after those checks are consistent, and then decode the smallest possible value, or count its bytes, so the diagnostic trail contains less sensitive material.

---

## Security Boundaries

Kubernetes Secrets provide a better API object for sensitive configuration, but their default representation is still base64 data in an API object. The protection comes from the cluster controls around that object: RBAC determines who can read it, admission and audit policies can shape how it is used, and encryption at rest can protect the value inside etcd. If those controls are weak, a Secret is only a more formal place to put a credential.

The comparison with ConfigMaps is useful because the consumption mechanics are the same while the intent and some node-side handling differ. Both can be mounted as files or exposed as environment variables, both are namespaced, both accept `defaultMode`, and both have the same size limit. Secrets add specialized types, memory-backed volumes on the node, masking of `data` in `kubectl diff`, and a security expectation that should change how you grant access and how much data you place in each object.

| Feature | ConfigMap | Secret |
|---------|-----------|--------|
| Data encoding | Plain text in `data`, base64 bytes in `binaryData` | Base64 in `data`; plain text accepted through write-only `stringData` |
| Purpose | Non-sensitive config | Sensitive data |
| Size limit | 1 MiB | 1 MiB |
| Encryption at rest | Possible, if the API server's encryption configuration lists `configmaps` | Possible, if it lists `secrets`; the usual target |
| Special types | No | Yes (TLS, docker-registry, and the other built-in types) |
| Volume file mode | `0644` unless `defaultMode` or an item `mode` sets it | Same: `0644` unless `defaultMode` or an item `mode` sets it |
| Volume storage on the node | The node's filesystem | Memory-backed `tmpfs`; on a node with swap, kept out of swap only where the kernel supports `noswap` |
| `kubectl diff` output | Values shown | Values under `data` masked unless `--show-secrets`; annotations, including last-applied, shown as they are |

RBAC is the first boundary CKAD candidates can reason about directly. A user who can `get` a Secret can read its values, even if they appear encoded in YAML, and an unrestricted `list` or `watch` on Secrets returns every Secret's data in the namespace, not only the ones a workload references (a rule limited with `resourceNames` authorizes `list` or `watch` only for requests that carry a matching `metadata.name` field selector). A user who can create Pods may also be able to mount Secrets into a Pod and read them indirectly, so production RBAC design must consider both direct Secret access and workload creation rights. The built-in `view` role deliberately excludes Secrets, while `edit` can read them.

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

Encryption at rest protects Secret data stored in etcd, but it is a cluster administrator configuration rather than a Pod authoring feature. The API server reads an `EncryptionConfiguration` (API version `apiserver.config.k8s.io/v1`) that lists resources and an ordered list of providers. The default provider, `identity`, stores data unencrypted; `aescbc`, `aesgcm`, and `secretbox` encrypt with a key held on the control plane host; the `kms` v2 provider, stable since Kubernetes 1.29, wraps data keys with an external key management service. The older `kms` v1 provider has been deprecated since 1.28 and disabled by default since 1.29. Encryption at rest does not stop an authorized API reader from retrieving a Secret, and it does not change what the kubelet delivers into a running Pod. Think of it as a storage-layer control that complements RBAC, not a reason to relax access rules. <!-- exam-version-literal: historical 1.28 1.29 -->

Application behavior is the boundary most developers control. If an application prints its full environment at startup, every Secret exposed through environment variables can land in logs. If a crash reporter captures process environments, the same exposure can happen outside Kubernetes. File mounts reduce some of that risk, but an application can still log file contents if its configuration layer is careless.

The safest pattern is to expose the smallest useful credential to the smallest useful workload. Separate unrelated credentials into separate Secrets, mount only the required keys, make mounts read-only, and avoid giving broad Secret read rights to humans or automation. None of those steps is glamorous, but together they turn Secrets from a convenient storage object into part of a defensible access model.

Hypothetical scenario: a developer says, "Kubernetes Secrets are encrypted, so our passwords are safe." The precise answer is that Secret values are base64-encoded in the object, may be encrypted at rest if the cluster is configured for it, and are delivered to authorized Pods as plain bytes. That distinction matters because the right fix might be RBAC, encryption at rest, application log hygiene, or a different delivery path, depending on where the exposure sits.

Audit trails are another boundary, and they deserve a careful mental model. Kubernetes audit logging can record who read or changed a Secret object, but a badly configured audit policy or external terminal recorder can also capture command output that includes encoded or decoded values. The safe habit is to avoid broad Secret reads during routine debugging and to prefer commands that inspect names, types, keys, events, and references before printing data.

External secret managers do not remove the need to understand Kubernetes Secrets. Many controllers fetch values from systems such as cloud secret stores or Vault-like services, then reconcile a normal Kubernetes Secret for Pods to consume. That can improve source-of-truth management and rotation workflows, but once the value becomes a Kubernetes Secret, the same Pod delivery, RBAC, namespace, logging, and restart rules still apply.

Ownership should be visible in labels, names, and access grants. A Secret used by one Deployment should not become a shared bucket for unrelated teams just because adding another key is easy. Separate Secrets make RBAC review simpler, reduce the amount of data mounted into each Pod, and let rotation happen for one dependency without forcing every consumer to change at the same time.

Temporary files and shell history are part of the same security story. Creating `password.txt` for a lab is acceptable when the file is deleted immediately, but the pattern becomes risky if those files live under a repository, backup directory, or shared home path. Likewise, literal values in shell commands may be captured by history or terminal logging, which is one reason production workflows usually inject credentials through protected automation instead of manual CLI input.

Finally, remember that Secret access can be indirect. A user without `get secrets` may still read a Secret if they can create a Pod that mounts it, exec into a running Pod that already has it, or change a workload to print it, and any container running with `privileged: true` on a node can read every Secret used on that node. Mature cluster policy treats workload creation, exec access, and Secret read access as related privileges rather than separate boxes that can be reviewed in isolation.

---

## Namespaces, Immutability, and Rotation Scope

Secret references are namespaced, and that rule shapes most real troubleshooting. A Pod in `team-a` cannot mount a Secret from `team-b` by naming it directly, even if the Secret names match and even if a human user has permission to read both namespaces. Kubernetes resolves the reference inside the Pod's namespace because the kubelet needs a clear local object to fetch for that workload.

This namespace rule is easy to miss when clusters contain repeated application names. You might create `db-secret` in a default namespace during a lab, then deploy the Pod into `secret-lab` and wonder why the reference fails. The object names look identical in your notes, but the API objects live in different namespace scopes, so always include `-n` when checking both the Pod and the Secret.

```bash
kubectl get pod app -n secret-lab
kubectl get secret db-secret -n secret-lab
kubectl get secret db-secret -n default
```

The namespace boundary also affects image pull credentials. A registry Secret in `default` will not help a Pod in `secret-lab`, and a registry Secret in `secret-lab` will not help a Pod in another namespace. If several namespaces need the same private registry access, create or synchronize an appropriate docker-registry Secret in each namespace instead of expecting cross-namespace lookup.

Optional references are another lifecycle choice. Kubernetes lets you mark Secret references as optional, which can help during staged rollouts where a credential appears later or where one environment deliberately omits an integration. Optional does not mean safe by default; it means the container may start without a value, so the application must handle that missing input intentionally.

```yaml
env:
- name: OPTIONAL_TOKEN
  valueFrom:
    secretKeyRef:
      name: optional-api-token
      key: token
      optional: true
```

Use optional references sparingly for credentials that are truly optional. If a database password is required for the application to serve traffic, making the reference optional usually moves the failure from Pod startup into application runtime, where the error may be less obvious. For required credentials, a loud `CreateContainerConfigError` is often better than a container that starts and fails later with vague application logs.

Secret volumes also support optional references, and the same caution applies. An optional volume can let a Pod start without the Secret, but files will be absent from the mount path. That is useful for plugins or environment-specific certificates, but dangerous for core dependencies unless the application has a clear fallback path and readiness checks that fail when the credential is absent.

```yaml
volumes:
- name: optional-secrets
  secret:
    secretName: optional-api-token
    optional: true
```

Immutability gives you a different kind of lifecycle control. Setting `immutable: true` on a Secret (stable since Kubernetes 1.21) makes its `data` read-only for the rest of the object's life, and the flag cannot be set back to `false`. Labels and annotations can still change, and the object can still be deleted. Immutability prevents accidental edits to a credential object and reduces API server load, because the kubelet closes its watches on immutable Secrets, but it also means rotation must create a new Secret name or delete and recreate the existing object. If you delete and recreate an immutable Secret under the same name, Pods that already mounted it keep their old view, so recreate those Pods too. <!-- exam-version-literal: historical 1.21 -->

```yaml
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

Immutable Secrets are a good fit when the name includes a version and the workload rollout controls the transition. For example, a Deployment can move from `db-secret-v1` to `db-secret-v2`, and the Pod template change naturally creates new Pods. That pattern makes rollback explicit because the old Secret can remain available until the new rollout proves healthy.

They are a poor fit when many teams expect to patch the same Secret name in place. If the Secret is immutable, a normal `kubectl apply` with changed data will fail, and deleting the object can break new Pod starts while you recreate it. The key is not whether immutable is good or bad; it is whether your rotation workflow expects replacement by name or mutation under a stable name.

The default CKAD rotation path is kubelet-native: change the Secret reference in the Pod template so the Deployment template hash changes and new Pods roll out. Patch `secretKeyRef.name`, a volume `secretName`, or an `imagePullSecrets` entry — not a generic `kubectl set env` unless the application reads that variable and fetches the Secret itself.

```yaml
# Default mechanism: update the Pod template reference, then apply
env:
- name: DB_PASSWORD
  valueFrom:
    secretKeyRef:
      name: db-secret-v2   # was db-secret-v1
      key: password
```

```bash
kubectl create secret generic db-secret-v2 \
  -n secret-lab \
  --from-literal=username=admin \
  --from-literal=password='rotated-example-password'

# application-side only: this works ONLY if the app reads $DB_SECRET_NAME and fetches the secret itself
kubectl set env deployment/app -n secret-lab DB_SECRET_NAME=db-secret-v2
kubectl rollout status deployment/app -n secret-lab
```

The `kubectl set env` command above illustrates application-level indirection — a pattern some custom controllers use, but not the kubelet's built-in Secret delivery path. Most CKAD workloads reference the Secret name directly in the Pod template, so rotation means changing `secretKeyRef.name`, a volume `secretName`, or an `imagePullSecrets` entry. Any of those Pod template changes trigger new Pods in a Deployment because the template hash changes.

For mounted volumes, rotation has two timelines: Kubernetes updating the projected files and the application noticing the file content. The kubelet refreshes Secret volume data after the API object changes, but an application that reads the file once at startup will still use the old in-memory value. If the application does not reload credentials, the correct operational action is still a Pod restart.

For environment variables, there is no projected-file refresh to wait for. The decoded value is copied into the container environment at start, and changing the Secret object cannot mutate that already running process environment. This is the cleanest reason to restart Pods after environment-based credential rotation, even if the Secret update itself succeeded.

Pause and predict: if you mark a Secret immutable and then try to apply a manifest with a changed `stringData.password`, where should the failure appear, and which field does the error name?

<details>
<summary>Answer</summary>

The API server rejects the update, so the Pod never gets a new value from that operation. The API server folds `stringData` into `data` before it validates the update, so the error names `data`: ``The Secret "db-secret-v1" is invalid: data: Forbidden: field is immutable when `immutable` is set``. Immutability protects the API object, not the application process.

</details>

Lifecycle choices should be visible in naming and documentation. A Secret named `db-secret` suggests a mutable stable object, while `db-secret-v2` suggests replacement and rollout. A Pod spec with `optional: true` should make readers ask what behavior is acceptable when the file or variable is missing. Those small cues help reviewers understand the intended rotation model before an outage forces them to infer it from events.

The exam version of this knowledge is simple: check the namespace, inspect whether a reference is optional, and know that environment values require a restart to change. The production version adds naming conventions, rollout order, and ownership of the rotation process. Both versions reward the same habit, which is to reason from the Secret reference in the Pod spec to the exact object and delivery path Kubernetes will use.

---

## Patterns & Anti-Patterns

Patterns for Secrets should answer two questions at once: how does the workload receive the value, and who or what can read the value before it reaches the workload? A pattern that is convenient in a lab may be too leaky for production, while a production-grade external secret workflow may be overkill for a short CKAD exercise. The table below focuses on choices you can recognize quickly and explain clearly.

| Pattern | When to Use It | Why It Works | Scaling Consideration |
|---------|----------------|--------------|-----------------------|
| Imperative Secret creation for exam tasks | You need a fast, valid Secret object during a timed exercise | `kubectl` handles base64 encoding and type-specific shape | Avoid literal values in shared shell history outside labs |
| `stringData` for readable manifests | You need YAML that humans can review before applying | The API server converts plain text to encoded `data` | Do not commit real credentials, and remember client-side `apply` keeps the plain text in the last-applied annotation |
| Volume-mounted Secrets for files | The application reads certificates, keys, or password files | File paths and modes are explicit in the Pod spec, and the data stays in `tmpfs` | The app must reread files or restart during rotation |
| Type-specific Secrets for platform integrations | The kubelet or controller expects a known shape | The API server checks the required keys | Wrong type can fail before your app container starts |

Anti-patterns usually come from treating Secrets as if the object name alone made the data safe. The better alternative is rarely complicated; it is usually a more precise delivery path, a narrower permission, or a workflow that avoids printing sensitive bytes during routine work. Use these anti-patterns as quick checks during reviews and exam debugging.

| Anti-pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Encoding with plain `echo` | A trailing newline becomes part of the credential | Use `printf '%s'`, `echo -n`, `stringData`, or `kubectl create secret` |
| Importing every key with `envFrom` by default | Every key, including ones added later, appears in the process environment | Map only required keys with `secretKeyRef` or projected files |
| Using `Opaque` for image pull credentials | The kubelet ignores `imagePullSecrets` that are not docker config types | Use `kubectl create secret docker-registry` and `imagePullSecrets` |
| Granting broad Secret read access | Any reader, and any holder of unrestricted `list` or `watch`, can decode every value | Grant the narrowest namespace, verb set, and `resourceNames` that work |
| Committing real Secret manifests | Repository history becomes a credential exposure path | Store templates only, and inject real values through protected tooling |
| Assuming updates restart applications | Running Pods keep old environment values | Roll Pods or design the app to reread mounted files safely |

The strongest pattern for a CKAD answer is explicitness. If the Pod needs one value, reference one key. If it needs one file, project one key to one path. If the failure is about image pulls, inspect the Secret type and Pod `imagePullSecrets` before decoding anything. That style is slower than guessing, but it produces fewer blind alleys under time pressure.

---

## Decision Framework

Start your Secret decision from the consumer, not from the command you remember first. A database client that reads `DB_PASSWORD` may justify an environment variable in a lab, while a TLS library usually expects certificate files with stable paths. A private image pull is not an application configuration problem at all; it is a kubelet authentication problem, and with Pod-level credentials it needs an `imagePullSecrets` reference before the container can start.

```mermaid
flowchart TD
  A[What consumes the value?] --> B{Kubelet pulls a private image?}
  B -- yes --> C[Use docker-registry Secret plus imagePullSecrets]
  B -- no --> D{Application expects files?}
  D -- yes --> E[Mount Secret volume with readOnly and defaultMode]
  D -- no --> F{Application expects env vars?}
  F -- yes --> G[Use secretKeyRef for specific keys]
  F -- no --> H[Adapt the app config or use an external secret integration]
  E --> I{Needs rotation without restart?}
  G --> J{Can env exposure be accepted?}
  I -- yes --> K[Ensure app rereads mounted files; avoid subPath]
  I -- no --> L[Plan a controlled Pod restart]
  J -- yes --> L
  J -- no --> E
```

Use the matrix when the first answer is not obvious. It separates delivery path, update behavior, and exposure risk so you can choose deliberately instead of defaulting to environment variables. The "best" choice is the one that matches the consumer while keeping decoded values away from unnecessary logs, shells, and users.

| Need | Prefer | Avoid | Reasoning |
|------|--------|-------|-----------|
| Fast CKAD creation | `kubectl create secret generic` | Hand-encoded YAML under stress | The CLI prevents most base64 mistakes |
| Human-readable manifest | `stringData` | Real credentials committed to Git | Readability helps review but does not protect history |
| Certificate or key file | Secret volume with `defaultMode` | Environment variable blobs | File paths and permissions match common TLS libraries |
| Private image pull | docker-registry Secret | Generic username/password Secret | The kubelet expects `.dockerconfigjson` shape |
| Narrow application access | `items` projection | Mounting every Secret key | The container sees only the files it needs |
| Sensitive operational debugging | Structural checks first | Printing all decoded values | Names, types, keys, waiting messages, and events often reveal the failure safely |

This framework also tells you what to inspect when something fails. Environment variable mistakes point you toward `env`, `envFrom`, and key names; volume mistakes point you toward `volumeMounts`, `volumes`, `items`, paths, and modes; image pull mistakes point you toward Secret type and `imagePullSecrets`. That mapping is the difference between random command execution and a reproducible debugging method.

Use the same mapping when you explain a fix to somebody else. A clear answer names the failing boundary, the Kubernetes field that expressed the boundary, and the smallest change that corrects it. That style matters in CKAD tasks because it keeps your work observable, and it matters in teams because reviewers can verify the reasoning without seeing the sensitive value.

---

## Did You Know?

- **A Secret object is limited to 1 MiB.** The API server adds up the decoded bytes of every `data` value and rejects anything larger, which keeps the API server and kubelet from being used as a large binary distribution system, so store certificates and small credentials there, not bulky archives or application datasets.

- **`stringData` is write-only, but not invisible.** The API server merges it into `data` and never returns it, yet a client-side `kubectl apply` stores the manifest you applied, plain text included, in the `kubectl.kubernetes.io/last-applied-configuration` annotation, and the documentation warns that `stringData` does not work well with server-side apply.

- **Secret volumes are memory-backed.** The kubelet writes Secret volume files to `tmpfs` instead of the node's disk and deletes its copy when the Pod goes away; ConfigMap volumes use the node's filesystem instead. On a node with swap enabled, those pages stay out of swap only when the kubelet can add the `noswap` mount option, which needs kernel support.

- **Long-lived ServiceAccount token Secrets are legacy.** Since Kubernetes 1.24 no token Secret is generated for a new ServiceAccount; Pods get short-lived tokens from the TokenRequest API through a projected volume. Old auto-generated token Secrets that go unused are labelled invalid and later deleted by the legacy token cleaner (stable since 1.30, one year for each step by default), and since 1.35 `kubectl get serviceaccount` no longer shows a count of referenced Secrets. <!-- exam-version-literal: historical 1.24 1.30 1.35 -->

---

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Forgetting `-n` when encoding | Plain `echo` appends a newline, and that newline becomes part of the decoded password | Use `printf '%s'`, `echo -n`, `stringData`, or `kubectl create secret` so the exact bytes are intentional |
| Referencing a missing Secret | The Pod spec names a Secret that does not exist in the Pod's namespace | Read the waiting message (`secret "<name>" not found`), then create or rename the Secret in the same namespace |
| Referencing a missing key | The Secret exists, but the Pod asks for a key that is not present under `data` | Compare `secretKeyRef.key` or `items.key` with the Secret's key names |
| Thinking base64 is secure | Encoded values look unreadable, so people mistake representation for encryption | Restrict RBAC, enable encryption at rest where appropriate, and avoid printing decoded values |
| Using environment variables for everything | Many frameworks log environments during startup, crashes, or diagnostics | Mount sensitive values as read-only files when the application can read files safely |
| Creating a generic Secret for image pulls | Registry authentication needs docker config JSON, not arbitrary keys | Use `kubectl create secret docker-registry` and reference it with `imagePullSecrets` |
| Checking `defaultMode` on the visible file | The visible names are symlinks and always show `lrwxrwxrwx` | Check the real file under `..data`, or use `stat -L` |
| Writing `defaultMode: 0400` in JSON | JSON has no octal numbers and rejects a number with a leading zero | Use the decimal `256` in JSON, or write the manifest in YAML |
| Committing Secret YAML with real values | Git history keeps the credential even after the latest file changes | Commit templates only and inject real values from protected secret management tooling |

---

## Quiz

<details>
<summary>A developer creates a Secret with <code>echo 'dbpass123' | base64</code> and puts the result under <code>data.password</code>. The application starts, but database authentication fails every time. What should you check and why?</summary>

Check whether the encoded value includes a trailing newline. Plain `echo` appends `\n`, so Kubernetes decodes a different password than the developer intended. Decode the specific key and count its bytes (`kubectl get secret ... -o go-template='{{len (base64decode .data.password)}}{{"\n"}}'` prints 10 instead of 9), then recreate the Secret with `printf '%s'`, `echo -n`, `stringData`, or `kubectl create secret generic --from-literal`. This is an application authentication failure, not a missing Secret failure, because the container can start and receive a value.

</details>

<details>
<summary>Your Pod is stuck in <code>CreateContainerConfigError</code> after you added <code>valueFrom.secretKeyRef</code> for <code>DB_PASSWORD</code>. The Secret exists. What is the next diagnostic step?</summary>

Read the container's waiting message (from `kubectl get pod -o jsonpath` or `kubectl describe pod`), which names the problem, for example `couldn't find key password in Secret secret-lab/db-secret`, then compare the referenced key name with the keys in the Secret. A `CreateContainerConfigError` means the kubelet cannot build the container configuration, so a missing key is far more likely than a wrong password value. Confirm that the Pod and Secret are in the same namespace as well. Decode the value only after the name, namespace, and key structure are correct.

</details>

<details>
<summary>An application Pod imports a Secret with <code>envFrom</code>, and a crash report later includes the database password. What design change would reduce that exposure?</summary>

Move the most sensitive value to a read-only Secret volume and configure the application to read the file path. Environment variables become part of the process environment, and many crash reporters or debug endpoints capture that environment. A mounted file can still be misused, but it avoids a common automatic logging path, stays in memory-backed `tmpfs` on the node, and lets you set file permissions with `defaultMode`. The stronger fix also includes log review and tighter exec access.

</details>

<details>
<summary>A private image Pod fails with <code>ImagePullBackOff</code>. The namespace contains a generic Secret with registry username and password keys. What is wrong with this approach?</summary>

The kubelet does not use arbitrary username and password keys for image pull authentication. It uses only `imagePullSecrets` of type `kubernetes.io/dockerconfigjson` (or the legacy `kubernetes.io/dockercfg`), usually created with `kubectl create secret docker-registry`, and the Pod must reference that Secret under `imagePullSecrets` in its own namespace. Check the Secret type, the Pod reference, and the namespace before changing application configuration. The failure happens before the container starts, so application environment variables are irrelevant.

</details>

<details>
<summary>You update a Secret used by a Deployment through environment variables, but existing Pods keep authenticating with the old password. Why does this happen, and what should you do?</summary>

Environment variables are resolved when the kubelet creates a container and are not rewritten inside an already running process. Updating the Secret changes the API object, but it does not mutate the process environment of existing containers. Restart the Pods through a controlled Deployment rollout, such as `kubectl rollout restart deployment/app`, after verifying the new Secret value. For future rotations, decide whether mounted files plus application reload behavior would fit better.

</details>

<details>
<summary>A teammate says the encoded <code>data</code> field proves the Secret is encrypted. How do you correct the explanation without overstating Kubernetes protections?</summary>

Explain that the `data` values are base64-encoded, not encrypted. Anyone with permission to read the Secret can decode the values with standard tooling. Kubernetes can encrypt Secret data at rest in etcd when the API server's `EncryptionConfiguration` is set up for it (the default `identity` provider encrypts nothing), but authorized API reads and Pod delivery still expose plain bytes. The practical controls are RBAC, storage encryption, careful Pod design, and avoiding decoded values in logs or shell history.

</details>

<details>
<summary>A Pod mounts <code>/etc/secrets</code>, but the application expects <code>/etc/secrets/db-password</code> and fails because only <code>/etc/secrets/password</code> exists. Which Secret volume feature fixes this?</summary>

Use the `items` field under the Secret volume to project the `password` key to the `db-password` path. By default, Kubernetes uses each Secret key as the file name, which is why the application sees `password`. The projection lets you rename selected keys and expose only the files the container needs. Keep the mount read-only and set a restrictive `defaultMode` when the value is sensitive.

</details>

<details>
<summary>You hand-write a Secret of type <code>kubernetes.io/tls</code> with the keys <code>cert</code> and <code>key</code>. What happens when you apply it, and what would happen if the keys were right but held placeholder text?</summary>

The API server rejects the object with `data[tls.crt]: Required value` and `data[tls.key]: Required value`, because the TLS type requires those two keys. With the right keys and placeholder text, the API server accepts the Secret, since it checks only that the keys exist; the failure would appear later, in the controller or application that tries to load the certificate. `kubectl create secret tls` avoids both problems because it refuses a certificate that does not match its key.

</details>

<details>
<summary>A Secret named <code>db-secret-v1</code> has <code>immutable: true</code>. A teammate changes <code>stringData.password</code> in its manifest and runs <code>kubectl apply</code>. What happens, and how should the rotation be done instead?</summary>

The API server refuses the change with ``data: Forbidden: field is immutable when `immutable` is set``, because `stringData` is merged into `data` before validation. Running Pods are unaffected. Create `db-secret-v2` with the new value and change the Pod template reference (`secretKeyRef.name` or the volume `secretName`) so the Deployment rolls out new Pods; keep `db-secret-v1` until the rollout is healthy so you can roll back.

</details>

---

## Hands-On Exercise

Exercise scenario: create a Secret and inspect its encoded and decoded forms, prove how a trailing newline changes a value, consume the Secret as environment variables and as read-only files, project one key to a chosen path, and diagnose broken references from the Pod status and events. Everything happens inside a kind cluster that this exercise creates and deletes, with placeholder values only. The goal is not to build a secure production secret pipeline; the goal is to practice creation, consumption, decoding, and failure diagnosis without relying on shell aliases or hidden cluster state.

This exercise was NOT EXECUTED for this revision of the lesson. Each task states the expected result, derived from the Kubernetes 1.37 and kind v0.33.0 behaviour cited in Sources, not from a recorded run: record what your cluster actually shows, and when it differs, treat the difference as the thing to explain. <!-- exam-version-literal: example 1.37 -->

### Setup

You need Docker with a running daemon, kind v0.33.0, and a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block first refuses to run if this shell already records a lab cluster, so a second Setup cannot overwrite the first run's names. It checks the `kubectl` client minor and stops outside 1.36 to 1.38, checks that Docker answers, and records the ID of the Docker daemon that answered, so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. It makes a private, empty directory with `mktemp -d` and derives a per-run cluster name from that directory's random suffix, so two runs never share a name. It creates the cluster with the Docker provider from the `kindest/node:v1.37.0` image pinned by digest (the digest the kind v0.33.0 release notes publish for that image, recorded in `docs/pins/kubernetes.yaml`) and writes the cluster's kubeconfig only into the run's directory, so your usual kubeconfig is not changed. It then creates the `secret-lab` namespace. The block defines `seclab`, which runs `kubectl` with this run's kubeconfig, its context `kind-<cluster name>`, the `secret-lab` namespace, and a `kubectl` cache directory inside the run directory on every call, so discovery and HTTP caches for this cluster never land in your home directory. <!-- exam-version-literal: example 1.36 1.38 -->

Every Pod in the exercise uses the `busybox:1.37.0` image pinned by its Docker Hub index digest: a small image whose shell, `printenv`, `ls`, and `stat` are all the tasks need. That tag is a BusyBox release, not a Kubernetes version.

```bash
seclab() {
  command kubectl --kubeconfig "${SECLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$SECLAB_DIR/cache" \
    --context "kind-${SECLAB_CLUSTER:?run the Setup block first}" --namespace secret-lab "$@"
}
seclab_must_fail() {  # usage: seclab_must_fail '<text the error must contain>' <command...>
  local out
  if out=$("${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* || ( $1 == no && $out == *[[:space:]]* ) || ( $1 == no && $out != *no ) ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
seclab_setup() {
  local minor
  if [[ -n ${SECLAB_CREATED:-} || -n ${SECLAB_DIR:-} || -n ${SECLAB_CLUSTER:-} ]]; then
    echo "This shell already records lab cluster '${SECLAB_CLUSTER:-unknown}'; run seclab_cleanup first." >&2
    return 1
  fi
  # Client-only: reads the local kubectl binary's version and contacts no cluster.
  minor=$(command kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
  if [[ -z $minor || $minor -lt 36 || $minor -gt 38 ]]; then
    echo "kubectl client minor '${minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2
    return 1
  fi
  if ! docker info >/dev/null 2>&1; then
    echo 'This lab needs a running Docker daemon; start it first.' >&2
    return 1
  fi
  if ! SECLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $SECLAB_DOCKER_ID ]]; then
    echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
    unset SECLAB_DOCKER_ID; return 1
  fi
  SECLAB_DIR=$(mktemp -d /tmp/ckad-seclab.XXXXXXXX) || { unset SECLAB_DIR; return 1; }
  SECLAB_CLUSTER=ckad-seclab-$(printf %s "${SECLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  printf '%s\n' "$SECLAB_DOCKER_ID" > "$SECLAB_DIR/docker-id" || return 1
  printf 'SECLAB_DIR=%s\nSECLAB_CLUSTER=%s\nSECLAB_DOCKER_ID=%s\n' "$SECLAB_DIR" "$SECLAB_CLUSTER" "$SECLAB_DOCKER_ID"
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$SECLAB_CLUSTER" \
    --kubeconfig "$SECLAB_DIR/kubeconfig" \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 || return
  SECLAB_CREATED=true
  seclab create namespace secret-lab &&
    seclab wait --for=create serviceaccount/default --timeout=30s --request-timeout=5s &&
    seclab version
}
seclab_setup
```

Continue only when the block printed the `SECLAB_DIR=...`, `SECLAB_CLUSTER=...` and `SECLAB_DOCKER_ID=...` lines, kind reported the cluster ready, `namespace/secret-lab created` and then `serviceaccount/default condition met` appeared, and `seclab version` shows a server version of `v1.37.0`. Every refusal prints its reason and returns a nonzero status before anything is created. (`seclab` adds `--namespace secret-lab` to the namespace creation too; kubectl ignores that flag for a cluster-scoped Namespace.) Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the empty directory with `kept_id=$(<"$SECLAB_DIR/docker-id"); rm -f "$SECLAB_DIR/docker-id" && rmdir "$SECLAB_DIR" && unset SECLAB_DIR SECLAB_CLUSTER SECLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$SECLAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$SECLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails, so the cluster can survive a failed Setup. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `SECLAB_CREATED=true` and then the Cleanup block below. If the listing succeeds and does not show the name, remove the run's directory with `rm -f "$SECLAB_DIR/kubeconfig"; kept_id=$(<"$SECLAB_DIR/docker-id"); rm -f "$SECLAB_DIR/docker-id" && rmdir "$SECLAB_DIR" && unset SECLAB_DIR SECLAB_CLUSTER SECLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$SECLAB_DIR/docker-id"; false; }`.

Setup waits up to 30 seconds for the namespace's `default` ServiceAccount. A [controller](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-controller) creates that account shortly after the namespace, and [Pod admission](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-admission-controller) rejects a Pod while the account is missing. If a wait fails, do not start Task 1. Run `seclab get serviceaccount default --request-timeout=5s` to see whether the account is still missing or the API reports an access or connection problem. Then run [Cleanup](#cleanup) in this shell, resolve any access or connection problem, and run Setup again.

`seclab` refuses to run when `SECLAB_DIR` or `SECLAB_CLUSTER` is unset, so a new terminal cannot silently fall back to another cluster: Bash prints `SECLAB_DIR: run the Setup block first` and runs nothing. Even with the variables pasted into another terminal, the lab kubeconfig contains only this run's cluster.

### Task 1: Create a Secret and Compare Encoded and Decoded Values

Create a generic Secret with two placeholder values, look at its structure, then read one key encoded and decoded. The decode step stores the `kubectl` output first, so a failed `get` stops the chain instead of decoding nothing.

```bash
seclab create secret generic app-secret \
  --from-literal=api-key='lab-api-key-placeholder' \
  --from-literal=db-password='lab-db-password-placeholder'
seclab get secret app-secret
seclab get secret app-secret -o go-template='{{range $k, $v := .data}}{{$k}}{{"\n"}}{{end}}'
seclab get secret app-secret -o jsonpath='{.data.api-key}{"\n"}'
enc=$(seclab get secret app-secret -o jsonpath='{.data.api-key}') && printf '%s' "$enc" | base64 -d && echo
```

Expected results: `secret/app-secret created`; a table row `app-secret   Opaque   2      <age>`; the key names `api-key` and `db-password`; the encoded value `bGFiLWFwaS1rZXktcGxhY2Vob2xkZXI=`; and the decoded value `lab-api-key-placeholder`.

Now see what a trailing newline does. The block writes the same placeholder into two files inside the run directory, one with and one without a newline, stores both as keys of one Secret, and prints the decoded size of each key instead of its value. It is one chain: the first line stops everything with `SECLAB_DIR: run the Setup block first` when no run is active, so no file is written outside a run directory, and any failed step stops the rest with a nonzero status.

```bash
seclab_files="${SECLAB_DIR:?run the Setup block first}/files" &&
  mkdir -p -- "$seclab_files" &&
  printf '%s\n' 'lab-pass' >"$seclab_files/with-newline" &&
  printf '%s' 'lab-pass' >"$seclab_files/exact" &&
  seclab create secret generic newline-demo \
    --from-file=with-newline="$seclab_files/with-newline" \
    --from-file=exact="$seclab_files/exact" &&
  enc_exact=$(seclab get secret newline-demo -o jsonpath='{.data.exact}') && [[ -n $enc_exact ]] &&
  enc_newline=$(seclab get secret newline-demo -o jsonpath='{.data.with-newline}') && [[ -n $enc_newline ]] &&
  n_exact=$(set -o pipefail; printf '%s' "$enc_exact" | base64 -d | wc -c | tr -d ' ') &&
  printf 'exact: %s bytes, encoded %s\n' "$n_exact" "$enc_exact" &&
  n_newline=$(set -o pipefail; printf '%s' "$enc_newline" | base64 -d | wc -c | tr -d ' ') &&
  printf 'with-newline: %s bytes, encoded %s\n' "$n_newline" "$enc_newline"
```

Expected results: `secret/newline-demo created`, then `exact: 8 bytes, encoded bGFiLXBhc3M=` and `with-newline: 9 bytes, encoded bGFiLXBhc3MK`. The extra byte is the newline, and the different final characters of the encoded strings are the only visible trace of it. Running the block a second time stops at the `create` step with an `AlreadyExists` error, because the Secret is already there.

- [ ] Recorded the encoded and decoded forms of `api-key`.
- [ ] Explained why `with-newline` is one byte longer and how that would break a password check.

### Task 2: Consume Keys as Environment Variables

Create a Pod that maps `api-key` to `API_KEY` with `secretKeyRef` and imports the whole Secret with `envFrom` under the prefix `APP_`. Predict the names of the imported variables before you run the block. The checks read the process environment inside the container and print names and a comparison, not the values.

```bash
seclab apply -f - <<'EOF'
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
seclab wait --for=condition=Ready pod/secret-env --timeout=180s
seclab exec secret-env -- sh -c 'env | cut -d= -f1 | grep -E "^(API_KEY|APP_)" | sort'
seclab exec secret-env -- sh -c '[ "$API_KEY" = lab-api-key-placeholder ] && echo "API_KEY matches (${#API_KEY} characters)"'
seclab exec secret-env -- sh -c 'printenv APP_db-password >/dev/null && echo "APP_db-password is set"'
```

Expected results: `pod/secret-env created` and `pod/secret-env condition met`. The name list reads `API_KEY`, `APP_api-key`, and `APP_db-password`: `envFrom` imported both keys with the prefix and kept the hyphens. The comparison prints `API_KEY matches (23 characters)`, and the last command prints `APP_db-password is set`. If any `exec` fails, `kubectl` reports the error and a non-zero exit code instead of a match line; read it before going on.

- [ ] Explained why `APP_db-password` exists although a shell cannot expand it.
- [ ] Proved the value reached the container without printing it.

### Task 3: Mount the Secret as Read-Only Files

Create a Pod that mounts `app-secret` at `/secrets` with `defaultMode: 0400`. List the mount, check the mode on the real files under `..data`, confirm the filesystem type and read-only flag, compare one file with the expected value, and try to write.

```bash
seclab apply -f - <<'EOF'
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
seclab wait --for=condition=Ready pod/secret-vol --timeout=180s
seclab exec secret-vol -- ls -la /secrets
seclab exec secret-vol -- stat -c '%a %U %n' /secrets/..data/api-key /secrets/..data/db-password
seclab exec secret-vol -- grep ' /secrets ' /proc/mounts
seclab exec secret-vol -- sh -c '[ "$(cat /secrets/api-key)" = lab-api-key-placeholder ] && echo "api-key file matches"'
seclab_must_fail 'Read-only file system' seclab exec secret-vol -- sh -c 'echo changed >/secrets/api-key'
```

Expected results: `pod/secret-vol created` and `pod/secret-vol condition met`. The listing shows `api-key -> ..data/api-key` and `db-password -> ..data/db-password` as symlinks (`lrwxrwxrwx`), a `..data` symlink pointing at a hidden directory whose name starts with `..` and the current date, and that directory itself. `stat` prints `400 root /secrets/..data/api-key` and `400 root /secrets/..data/db-password`, the `defaultMode` you set. The `/proc/mounts` line shows `/secrets` with the type `tmpfs` and options that start with `ro`. The comparison prints `api-key file matches`. The write fails with a shell error that ends in `Read-only file system`, and `kubectl` reports that the command terminated with a non-zero exit code. The expected refusal runs through `seclab_must_fail`, which requires `Read-only file system`, so a refusal is the normal path and does not end a shell that has `errexit` set; an `UNEXPECTED:` line means the container wrote to the read-only Secret volume, which it should not be able to do, so stop and explain it.

- [ ] Explained why `ls -la /secrets` cannot show the file mode you set.
- [ ] Recorded the mount's filesystem type (`tmpfs`) and its read-only (`ro`) flag.

### Task 4: Project One Key to a Chosen Path

Create a Pod that exposes only `db-password`, as the file `/config/db-password`. Predict what `ls /config` prints and whether `api-key` is reachable through this volume.

```bash
seclab apply -f - <<'EOF'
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
seclab wait --for=condition=Ready pod/secret-projected --timeout=180s
seclab exec secret-projected -- ls /config
seclab exec secret-projected -- sh -c '[ -e /config/api-key ] && echo "api-key present" || echo "no api-key file"'
seclab exec secret-projected -- stat -L -c '%a %n' /config/db-password
```

Expected results: `pod/secret-projected created` and `pod/secret-projected condition met`. `ls /config` prints only `db-password` (plain `ls` hides the `..data` entries), the second command prints `no api-key file`, and `stat -L` follows the symlink and prints `400 /config/db-password`.

- [ ] Explained how `items` both selects and names the projected file.

### Task 5: Diagnose Broken References, Then Fix One

Create two Pods: `secret-broken` asks for a key that `app-secret` does not have through `secretKeyRef`, and `secret-broken-vol` lists the same missing key under volume `items`. Predict the waiting reason or phase of each before you read them.

```bash
seclab apply -f - <<'EOF'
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
  volumes:
  - name: cfg
    secret:
      secretName: app-secret
      items:
      - key: missing-key
        path: value
EOF
seclab wait --for=jsonpath='{.status.containerStatuses[0].state.waiting.reason}'=CreateContainerConfigError \
  pod/secret-broken --timeout=180s
seclab get pod secret-broken -o jsonpath='{.status.containerStatuses[0].state.waiting.message}{"\n"}'
seclab get events --field-selector involvedObject.name=secret-broken,reason=Failed \
  -o jsonpath='{range .items[*]}{.message}{"\n"}{end}'
seclab get pod secret-broken-vol -o jsonpath='{.status.phase}{"\n"}'
seclab get events --field-selector involvedObject.name=secret-broken-vol,reason=FailedMount \
  -o jsonpath='{range .items[*]}{.message}{"\n"}{end}'
```

Expected results: two `pod/<name> created` lines, then `pod/secret-broken condition met`. The waiting message reads `couldn't find key missing-key in Secret secret-lab/app-secret`, and the `Failed` event repeats it after `Error: `. `secret-broken-vol` stays in phase `Pending`, and its `FailedMount` event message ends in `references non-existent secret key: missing-key`. The kubelet retries with a growing delay, so if an events command prints nothing yet, run it again after about 30 seconds.

The field to correct is `env[].valueFrom.secretKeyRef.key`. Kubernetes does not allow that field to change on an existing Pod, so replace the Pod: delete it, wait until it is gone, and create it again with an existing key. The block is one chain that you can run again after an interruption: `--ignore-not-found` lets it continue when the old Pod is already gone, and any real failure stops the chain with a nonzero status.

```bash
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

Expected results: `pod "secret-broken" deleted from secret-lab namespace` once the old Pod is gone (`--wait=true` blocks until then; on a rerun after the Pod is already gone, the delete prints nothing and the chain continues), then `pod/secret-broken created`, `pod/secret-broken condition met`, and `MISSING_VALUE is set (27 characters)`. Adding a `missing-key` key to the Secret would also have let the kubelet start the original container on its next retry, but that changes the data to fit a typo; correcting the reference is the fix the task asks for.

- [ ] Matched each broken reference to its waiting reason or event.
- [ ] Named the Pod field that needed correction and why the Pod had to be replaced.

### Cleanup

Remove only what Setup created: this run's kind cluster (which also removes every exercise object) and the run's private directory. The function refuses to run unless this session created the cluster and `SECLAB_DIR` names an existing `/tmp/ckad-seclab.<8 characters>` run directory of the shape Setup creates. It derives the cluster name from that directory's suffix, exactly as Setup did, and refuses when `SECLAB_CLUSTER` names a different cluster, so a directory from one run can never be paired with another run's cluster. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by that name with the Docker provider and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's `kubectl` cache directory, the input files, the kubeconfig, and the now empty directory. It never touches another kind cluster, your usual kubeconfig, or your own `kubectl` cache.

```bash
seclab_cleanup() {
  local clusters cluster daemon recorded extra
  [[ ${SECLAB_CREATED:-} == true && ${SECLAB_DIR:-} =~ ^/tmp/ckad-seclab\.[A-Za-z0-9]{8}$ && -d $SECLAB_DIR && -n ${SECLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  cluster=ckad-seclab-$(printf %s "${SECLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  if [[ -n ${SECLAB_CLUSTER:-} && $SECLAB_CLUSTER != "$cluster" ]]; then
    echo "SECLAB_CLUSTER '$SECLAB_CLUSTER' does not belong to $SECLAB_DIR (expected '$cluster'); nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$SECLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$SECLAB_DOCKER_ID" ]]; then
    echo "The daemon record $SECLAB_DIR/docker-id is missing or differs from SECLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run seclab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$cluster" --kubeconfig "$SECLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $SECLAB_DIR until deletion of $cluster is confirmed." >&2; return 1
  fi
  if grep -qx -- "$cluster" <<<"$clusters"; then
    echo "kind still lists $cluster; run seclab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$SECLAB_DIR/cache" "$SECLAB_DIR/files" && rm -f -- "$SECLAB_DIR/kubeconfig" && if ! extra=$(find "$SECLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $SECLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$SECLAB_DIR/docker-id" && rmdir -- "$SECLAB_DIR" || { printf '%s\n' "$recorded" > "$SECLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $cluster and $SECLAB_DIR."
  unset SECLAB_CREATED SECLAB_CLUSTER SECLAB_DIR SECLAB_DOCKER_ID seclab_files enc enc_exact enc_newline
  unset -f seclab seclab_must_fail seclab_setup
}
if ! seclab_cleanup; then
  echo "seclab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected result: kind prints `Deleting cluster "ckad-seclab-..."`, then the final line reads `Removed kind cluster ckad-seclab-<suffix> and /tmp/ckad-seclab.<suffix>.` There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. If `rmdir` reports that the directory is not empty, you saved other files there: move them out of the run directory, then run the Cleanup block again. Do not remove the run directory by hand, because the run's variables would stay set, the next Setup would refuse to start, and the Cleanup block could no longer find its state. Running the block again is safe: kind treats a cluster that is already gone as deleted, and the block still confirms that kind no longer lists it before it removes anything. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `rm -f "$SECLAB_DIR/kubeconfig" "$SECLAB_DIR/kubeconfig.lock"` and run the Cleanup block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, recover in a new one with the `SECLAB_DIR=...` and `SECLAB_DOCKER_ID=...` lines Setup printed (if you no longer have them, `ls -d /tmp/ckad-seclab.*` shows run directories; take the daemon ID from the run's own record with `SECLAB_DOCKER_ID=$(<"$SECLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone). Set `SECLAB_DIR` and `SECLAB_DOCKER_ID` to those values, run `SECLAB_CREATED=true`, and run the Cleanup block: it derives the cluster name from the directory, deletes the cluster through the run's own kubeconfig with `KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$cluster" --kubeconfig "$SECLAB_DIR/kubeconfig"`, so kind never touches your usual kubeconfig, and still finishes removing the directory when the cluster was already deleted before the session was lost. Do this only for a run directory you know this exercise created.

---

## Learner check

> The default CKAD rotation path is kubelet-native: change the Secret reference in the Pod template so the Deployment template hash changes and new Pods roll out.

Before you move on, explain why `kubectl set env deployment/app DB_SECRET_NAME=db-secret-v2` is not a generic Secret rotation fix, and which Pod template fields you would patch instead for a workload that uses `secretKeyRef` or a Secret volume.

---

## Sources

Each entry names what it backs. Kubernetes behaviour was checked on 2026-12-02 against the current kubernetes.io pages (which serve the Kubernetes 1.37 documentation), the v1.37.0 source tag, and the 1.35 to 1.37 changelogs; where the documentation and the v1.37.0 source disagree, the lesson follows the source and says so. kind behaviour follows the kind v0.33.0 release notes and the renewed [Module 4.1](../module-4.1-configmaps/) lab, and the BusyBox image digest was read from the registry on the same date. <!-- exam-version-literal: historical 1.35 1.37 -->

- [CKAD Curriculum v1.37 (CNCF)](https://github.com/cncf/curriculum/blob/main/CKAD_Curriculum_v1.37.pdf) — "Create & consume Secrets" under Application Environment, Configuration and Security. <!-- exam-version-literal: example 1.37 -->
- [Secrets](https://kubernetes.io/docs/concepts/configuration/secret/) — the built-in types and their required keys, key characters, `stringData` merging and precedence, the server-side apply caution, the 1 MiB limit, optional references, volume updates through the cache chosen by `configMapAndSecretChangeDetectionStrategy` (`Watch` by default), no updates for `subPath` mounts, image pull Secrets in the Pod's namespace and from ServiceAccounts, immutable Secrets, `tmpfs` storage on the node, and the `list`/`watch` and `privileged` warnings. Its statement that `envFrom` skips keys that are not valid variable names no longer matches the kubelet source below.
- [Distribute Credentials Securely Using Secrets](https://kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/) — volume consumption, `items`, the default file mode `0644`, `defaultMode` in YAML octal versus JSON decimal, `secretKeyRef`, and `envFrom`.
- [Managing Secrets using kubectl](https://kubernetes.io/docs/tasks/configmap-secret/managing-secret-using-kubectl/) and [Managing Secrets using configuration files](https://kubernetes.io/docs/tasks/configmap-secret/managing-secret-using-config-file/) — imperative and declarative creation, `data` and `stringData`, and decoding one key.
- [kubectl create secret generic](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_secret_generic/), [tls](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_secret_tls/), [docker-registry](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_secret_docker-registry/), and the [v1.37.0 source of the tls](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_secret_tls.go) and [docker-registry](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_secret_docker.go) commands — flags, the certificate and key pair check, the default `--docker-server` of `https://index.docker.io/v1/`, and `--from-file` for an existing Docker config. <!-- exam-version-literal: example 1.37 -->
- [kubectl diff](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_diff/) and [its v1.37.0 source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/diff/diff.go) — the diff masker replaces values under a Secret's top-level `data` field unless `--show-secrets` is set (the flag arrived in 1.36); metadata annotations are not masked. <!-- exam-version-literal: historical 1.36 --> <!-- exam-version-literal: example 1.37 -->
- [Core API validation, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go) and [core types, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/types.go) — Secret key names, the 1 MiB limit (`MaxSecretSize`) over the decoded `data` values, the required keys for each built-in type (none for `Opaque` and bootstrap tokens), the immutable `type`, and ``field is immutable when `immutable` is set`` for `data` and `immutable`. <!-- exam-version-literal: example 1.37 -->
- [Secret API reference](https://kubernetes.io/docs/reference/kubernetes-api/core/secret-v1/) — the `data`, `stringData`, `type`, and `immutable` fields.
- [kubelet environment variables, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go), [kuberuntime container start, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container.go), and [kubelet pod sync, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go) — every Secret key imported by `envFrom` with its `prefix` and no name check, `optional` handling, the `couldn't find key ... in Secret` error, `CreateContainerConfigError` with a `Failed` event that starts with `Error:`, read-only volume mounts, only docker config pull Secrets read from `imagePullSecrets`, and the `FailedToRetrieveImagePullSecret` event emitted only when a pull fails. The same file in [v1.29.0](https://github.com/kubernetes/kubernetes/blob/v1.29.0/pkg/kubelet/kubelet_pods.go) still skipped an `envFrom` name, checked after adding any `prefix`, that failed `IsEnvVarName`, with an `InvalidEnvironmentVariableNames` event, and [v1.29.0 name validation](https://github.com/kubernetes/kubernetes/blob/v1.29.0/staging/src/k8s.io/apimachinery/pkg/util/validation/validation.go) defines that rule as `[-._a-zA-Z][-._a-zA-Z0-9]*` and no `.`, `..` or leading `..`, so for a key without a prefix hyphens and dots passed and only a leading digit failed. <!-- exam-version-literal: example 1.29 1.37 -->
- [Secret volume plugin, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/secret/secret.go), [ConfigMap volume plugin, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/configmap/configmap.go), and [atomic writer, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/util/atomic_writer.go) — the memory-backed Secret volume against the disk-backed ConfigMap volume, read-only mounts, `defaultMode` and item `mode`, `references non-existent secret key`, optional volumes, and atomic updates through a timestamped directory and the `..data` symlink. The [emptyDir plugin, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/emptydir/empty_dir.go) that the Secret volume wraps adds the `noswap` tmpfs option only when the node supports it, as [Swap memory management: memory-backed volumes](https://kubernetes.io/docs/concepts/cluster-administration/swap-memory-management/#memory-backed-volumes) explains. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes feature gates, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go), [API server feature gates, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/features/kube_features.go), and the [feature gate reference](https://kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/) — `RelaxedEnvironmentVariableValidation` GA and locked on since 1.34; `KubeletEnsureSecretPulledImages` beta and on since 1.35; `KubeletServiceAccountTokenForCredentialProviders` beta and on since 1.34; `AtomicWriteVolumeUserFields` alpha in 1.37; `KMSv1` deprecated since 1.28 and off by default since 1.29; `KMSv2` stable since 1.29; `LegacyServiceAccountTokenNoAutoGeneration` stable since 1.26; `LegacyServiceAccountTokenCleanUp` stable since 1.30. <!-- exam-version-literal: historical 1.26 1.28 1.29 1.30 1.34 1.35 --> <!-- exam-version-literal: example 1.37 -->
- [Images: specifying imagePullSecrets on a Pod](https://kubernetes.io/docs/concepts/containers/images/#specifying-imagepullsecrets-on-a-pod) and [ensure image pull credential verification](https://kubernetes.io/docs/concepts/containers/images/#ensureimagepullcredentialverification) — pull Secrets of the two docker config types in the Pod's namespace, and the `imagePullCredentialsVerificationPolicy` values with `NeverVerifyPreloadedImages` as the default.
- [Pull an Image from a Private Registry](https://kubernetes.io/docs/tasks/configure-pod-container/pull-image-private-registry/) and [Configure a kubelet image credential provider](https://kubernetes.io/docs/tasks/administer-cluster/kubelet-credential-provider/) — registry Secrets from an existing Docker config, and node-level credential providers.
- [Encrypting Confidential Data at Rest](https://kubernetes.io/docs/tasks/administer-cluster/encrypt-data/) — `EncryptionConfiguration` in `apiserver.config.k8s.io/v1`, `identity` as the unencrypted default, the local-key providers, `kms` v2 stable since 1.29, and `kms` v1 deprecated since 1.28. <!-- exam-version-literal: historical 1.28 1.29 -->
- [Using RBAC Authorization](https://kubernetes.io/docs/reference/access-authn-authz/rbac/) and [Good practices for Kubernetes Secrets](https://kubernetes.io/docs/concepts/security/secrets-good-practices/) — Secret read rights, the `view` and `edit` roles, `resourceNames`, and indirect access through workload creation; consistent with the renewed CKA Module 1.6 on RBAC.
- [Managing Service Accounts: legacy ServiceAccount token cleaner](https://kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#legacy-serviceaccount-token-cleaner), [the cleaner source, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/serviceaccount/legacy_serviceaccount_token_cleaner.go), and [its defaults, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/serviceaccount/config/v1alpha1/defaults.go) — auto-generated token Secrets labelled invalid after a year unused and deleted a year later. <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md), [v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md), and [v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) — `KubeletEnsureSecretPulledImages` promoted to beta and on by default, and `kubectl get` and `describe` no longer counting referenced Secrets (1.35); `kubectl diff` gaining a flag to show Secret values (1.36); `FailedToRetrieveImagePullSecret` events only after a failed pull, and a fix for environment values from Secrets holding binary non-UTF-8 data (1.37). <!-- exam-version-literal: historical 1.35 1.36 1.37 -->
- [Kubelet configuration defaults, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go) and [KubeletConfiguration (v1beta1)](https://kubernetes.io/docs/reference/config-api/kubelet-config.v1beta1/) — `syncFrequency` one minute and `configMapAndSecretChangeDetectionStrategy` `Watch` by default, as in Module 4.1. <!-- exam-version-literal: example 1.37 -->
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` digest used by the lab (also in `docs/pins/kubernetes.yaml`) and "You *must* use the `@sha256` digest".
- [busybox on Docker Hub](https://hub.docker.com/_/busybox) — the `busybox:1.37.0` tag; its index digest `sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec` was read from the registry on 2026-12-02 and pins every lab Pod.
- [Version Skew Policy: kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl is supported within one minor version of `kube-apiserver`, so 1.36 to 1.38 for the 1.37 lab cluster. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

## Next Module

[Module 4.3: Resource Requirements](../module-4.3-resources/) - Configure CPU and memory requests and limits so Pods ask for the compute they need without starving their neighbors.
