---
title: "Module 1.6: ConfigMaps and Secrets"
slug: prerequisites/kubernetes-basics/module-1.6-configmaps-secrets
revision_pending: false
sidebar:
  order: 7
---

> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 60–90 minutes (planning estimate)
>
> **Prerequisites**: [Module 1.3: Pods](../module-1.3-pods/) and [Module 1.4: Deployments](../module-1.4-deployments/)

## What You'll Be Able to Do

- Design a workload that supplies environment-specific settings and credentials without rebuilding the container image.
- Deliver values through environment variables, mounted files, and projected volumes. Predict which changes require replacing Pods.
- Diagnose bad Secret encoding, missing keys, namespace mismatches, static Pod restrictions, and stale `subPath` mounts.
- Compare the protection offered by Secret RBAC, encryption at rest, and KMS v2 with the exposure that remains in a consuming workload.
- Decide when to use immutable ConfigMaps or Secrets and plan a rollout with versioned replacements.

## Why This Module Matters

Consider a web service whose image is already running in staging. Production uses a different database endpoint and credential. The log level may change during an incident. Rebuilding the image for each value would make the application release depend on the configuration change. A Pod can use the same image reference while its namespace supplies different settings.
<!-- incident-xref: uber-2022-hardcoded-creds -->

A ConfigMap is for ordinary configuration such as log levels or text settings files. A Secret holds sensitive values such as a password, token, or private key. The question is what disclosure would cost. An endpoint may itself reveal restricted information, and a public certificate and its private key have different handling requirements. [ConfigMaps](https://kubernetes.io/docs/concepts/configuration/configmap/) and [Secrets](https://kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/secret-v1/) are separate API objects.

**Lesson advice.** Put ordinary settings and credentials on different review paths. Keep object keys stable across environments so the same Pod template can use names in its own namespace. Review who can read or cause a workload to consume the credential.

**Predict.** A database credential changes. The application reads it from a Secret-backed environment variable. Which needs to change, the image, the Secret, the Pods, or some combination?

<details>
<summary>Check your prediction</summary>

**Lesson advice.** Rotate the credential at its issuer, update the Secret, and roll the consuming Pods. An existing container keeps the environment it received at startup. The new Pods can run the same image.

</details>

## Object anatomy and API boundaries

| Object | Fields | Meaning |
|---|---|---|
| ConfigMap | `data`, `binaryData` | `data` holds UTF-8 strings and `binaryData` represents binary values as base64 in the API. A key can appear in only one field. |
| Secret | `data`, `stringData` | JSON and YAML represent `data` values as base64. The API accepts plaintext through the write-only `stringData` field, merges it into `data`, and returns only `data` on reads. If both fields supply a key, `stringData` takes precedence. |

ConfigMap data and individual Secrets are limited to 1 MiB. `Opaque` is the generic Secret type. Kubernetes also defines types for uses such as TLS and registry authentication. A `kubernetes.io/tls` Secret requires the keys `tls.crt` and `tls.key`. A type describes the expected shape and purpose of the value. Authorization has its own check.

Ordinary Pod references to ConfigMaps and Secrets resolve in the Pod's namespace. A static Pod is managed directly by a kubelet and its specification cannot refer to API objects such as a ConfigMap or Secret. Switching to a static Pod cannot resolve a namespace mismatch. See [static Pod restrictions](https://kubernetes.io/docs/tasks/configure-pod-container/static-pod/).

A required environment reference whose object or key is missing can cause `CreateContainerConfigError`. A missing required volume source can prevent the mount and leave a Pod waiting. The Pod waiting state alone does not identify the missing reference.

This container fragment sets `optional: true` on a ConfigMap key reference. When the input is missing, the kubelet skips this variable and the container can start if its other inputs are available.

```yaml
env:
- name: MODE
  valueFrom:
    configMapKeyRef:
      name: app-config
      key: MODE
      optional: true
```

**Lesson advice.** Keep inputs required when the application cannot operate without them. During diagnosis, compare the Pod's namespace, reference name, and key against the object, and look for the specific failure in Pod events. [Review Pod diagnosis](../module-1.3-pods/#diagnosing-pod-failures-without-guessing).

## Creating ConfigMaps and Secrets

These manifests illustrate the two payload shapes. The exercise creates its own objects inside a disposable cluster.

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-config
data:
  LOG_LEVEL: "debug"
  config.json: |
    {"cacheTtlSeconds": 3600}
```

The `config.json` key becomes a file when mounted as a volume. The YAML literal block scalar preserves line breaks. The ConfigMap creation command also accepts literal values and files. When given a directory, kubectl packages eligible regular files with valid key names. It skips directories and non-regular entries such as symlinks. See [Configure a Pod to use a ConfigMap](https://kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/).

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: app-secret
type: Opaque
stringData:
  DB_PASS: "demo"
```

On read, the Secret represents the four bytes of the synthetic value `demo` as `ZGVtbw==` under `data`. The two representations carry the same bytes. An extra newline changes the bytes a consumer receives. A plaintext string in `data` can be rejected as malformed base64 or decoded into unintended bytes if the string happens to be valid base64. See [the Secret field rules](https://kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/secret-v1/) and [RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648#section-4).

**Lesson advice.** Use synthetic input to learn both creation methods. For real credentials, keep recoverable values out of Git and logs, including base64 values. The [Secret good practices](https://kubernetes.io/docs/concepts/security/secrets-good-practices/) describe controls for storage and access.

## Consuming values in Pods

A container can read one key through an explicit environment variable reference or import keys in bulk through `envFrom`. Volume mounts present values as files. The process sees the ordinary environment or filesystem interface it already uses.

| Delivery | When the source object changes |
|---|---|
| `env` with `configMapKeyRef` or `secretKeyRef`, or bulk import with `envFrom` | A running container keeps the values it received when it started. Creating containers with the updated input gives them the new values. |
| Ordinary ConfigMap or Secret volume | The kubelet eventually updates the mounted files. Timing depends on its sync period and cache propagation. |
| A ConfigMap, Secret, or projected volume mounted with `subPath` | The existing mount does not receive source updates. |
| Projected volume | The volume maps several sources into one directory. A ConfigMap, Secret and downward API entry can provide different files in that directory. The referenced objects stay separate and must be in the Pod's namespace. |

**Lesson advice.** Choose startup environment values for scalar settings when a rollout is acceptable. Choose a directory mount if the application reads structured files or has a supported reload mechanism. For a live update, check the file and verify the application's behavior separately. If the process reads only at startup, plan a rollout.

### Worked example: Move a log level and password out of the image

The service reads the scalar `LOG_LEVEL` and `DB_PASSWORD` at startup. The ConfigMap holds `LOG_LEVEL`, while the Secret's stable key is `DB_PASS`. This container fragment imports the ConfigMap and maps the one Secret key to the name the process expects.

```yaml
envFrom:
- configMapRef:
    name: app-config
env:
- name: DB_PASSWORD
  valueFrom:
    secretKeyRef:
      name: app-secret
      key: DB_PASS
```

Suppose the ConfigMap changes from `debug` to `info` while the Pod is running. Reading the ConfigMap would show `info`. Reading the existing container's environment would still show `debug`. A replacement Pod using the same image and reference would receive `info` at startup. The exercise checks the API object and the live container separately.

If a different consumer expects one directory, a projected volume can place the ConfigMap's `LOG_LEVEL` at `log-level`, the Secret's `DB_PASS` at `password`, and the downward API's `metadata.name` at `pod-name`. Each source uses its own path within the mount. The exercise includes the complete three-source manifest.

**Predict.** A Secret changes, but a container reads the original value from a `subPath` mount. What can you fix now, and what would you change for the next rotation?

<details>
<summary>Check your mount decision</summary>

**Lesson advice.** Replace the Pod so a new mount can use the current value. If future rotations use live refresh, mount the directory without `subPath` and check how the consumer reloads the file.

</details>

## What protects a Secret?

| Layer | What it controls |
|---|---|
| API authorization | Secret `get`, `list`, and `watch` can reveal payloads. Authorization to create workloads in the same namespace can also grant indirect Secret access. |
| Stored API data | Kubernetes stores Secrets unencrypted in etcd by default. An administrator can configure the API server to encrypt selected resources at rest. The KMS v2 provider uses envelope encryption and an external key management service. |
| Delivery to a container | A Secret is sent to a node when a Pod there needs it. A Linux kubelet mounts Secret data using `tmpfs`. On Windows, mounted Secret data is written to node storage. |
| Use by the application | A process that receives the value can read it. Storage encryption cannot protect plaintext after an authorized read or keep the application from exposing it in logs. |

The storage and access layers address different exposures. A public manifest containing a real `stringData` value exposes that value before it enters the cluster. An encoded `data` value in the manifest is also recoverable. See [Secret good practices](https://kubernetes.io/docs/concepts/security/secrets-good-practices/), [encryption at rest](https://kubernetes.io/docs/tasks/administer-cluster/encrypt-data/), and [KMS providers](https://kubernetes.io/docs/tasks/administer-cluster/kms-provider/).

When configured to encrypt a resource, the API server applies encryption on write. Already stored objects keep their previous format until they are rewritten. The `identity` provider stores objects without encryption. Local providers such as `aescbc` and `aesgcm` use a key in the API server's encryption configuration. Kubernetes documents that an `aesgcm` key must be rotated every 200,000 writes.

**Lesson advice.** In an access review, check both Secret read permissions and who can create workloads in the namespace. Give the value only to the containers that need it. Check how the application handles the value, including any logs it writes.

## Immutability and rollout strategy

Setting `immutable: true` prevents changes to a ConfigMap or Secret's data and cannot be reversed on that object. Replacing the data under the same name requires deleting and recreating the object. Kubernetes can close watches on immutable ConfigMaps, and kubelets do not need to watch immutable Secrets. This can reduce API server load in clusters with many such mounts. Existing Pods can retain a mount to a deleted object. Kubernetes recommends recreating those Pods when replacing the object.

**Lesson advice.** For stable shared inputs, consider a new object name such as `app-config-v2` and update the Deployment's Pod template to reference it. Keep the prior object for as long as old Pods or an allowed rollback need it. When rotating a credential, retiring the old credential at its issuer still matters. An old Secret object does not tell you whether the credential it contains is still valid. [Review Deployment rollouts](../module-1.4-deployments/#rolling-updates-and-rollbacks).

## Did You Know?

- In an ordinary Linux ConfigMap mount, each key path points through the kubelet's `..data` symlink. The kubelet publishes new files by switching that link to a new directory. A `subPath` mount binds the resolved file instead, so it stays attached to the earlier file.
- An optional ConfigMap volume can start empty and pick up files if the object is created later. An optional key selected by `items` can have no file at first. The ordinary volume can update later, while an environment variable that was absent at startup stays absent in that container.

## Common Mistakes and Decisions

| Situation | Lesson advice |
|---|---|
| New environment, same application | Keep the image digest fixed and supply environment-specific values with the same keys. |
| Roll back a risky change | Put the new data under a new object name and roll the template to it. Check that the old object and its credential remain usable before choosing rollback. |
| One file in an existing directory | Check whether a directory mount at a separate path fits. A `subPath` mount preserves the rest of the original directory, with the tradeoff that its mounted file stays stale. |
| A shared credential is visible in logs | Treat it as exposed. Rotate it at its issuer and remove the logging path. Moving it to a Secret alone leaves that path open. |

## Quiz

Write your answer before opening each explanation.

<details>
<summary>A workload uses the same container image in staging and production. Both environments need different settings and credentials. What goes in the image, and what varies by namespace?</summary>

**Lesson advice.** Keep the application in the image. Put ordinary settings in a ConfigMap and the credential in a Secret in each workload namespace. Keep the key and object names consistent so the Pod template can use the same references. Manage the credential through an access-controlled path.

</details>

<details>
<summary>Debug logging is needed now. The Pod uses envFrom, has no mounted configuration, and takes five minutes to start. Can adding a file mount avoid that startup delay today?</summary>

Changing the ConfigMap leaves the existing container's environment alone. Adding a volume mount requires a new Pod, even if the image stays the same.

**Lesson advice.** Plan for the startup delay now. For a future incident, a directory mount paired with a tested file reload path can allow a change without replacing Pods.

</details>

<details>
<summary>The API accepted a Secret but the service cannot authenticate. The author pasted an unencoded value into the data field. How can both happen?</summary>

Some plaintext strings happen to be valid base64. The API can decode those strings into bytes that differ from the intended value. The `stringData` field takes plaintext at the API boundary. The `data` field takes the encoded form of the intended bytes.

</details>

<details>
<summary>A Pod keeps waiting and the only copy of its ConfigMap is in another namespace. Would using a static Pod fix it?</summary>

A normal reference looks only in the Pod's namespace. A static Pod cannot refer to a ConfigMap in the API at all. The missing setting has to be supplied in the Pod's namespace through its regular configuration source.

</details>

<details>
<summary>A cluster uses KMS v2. A real Secret manifest appears in a public Git repository. Which protection failed?</summary>

Encryption at rest protects selected API data stored in etcd. Repository readers can recover the value from the manifest because Git is outside that protection.

</details>

<details>
<summary>A required MODE key is missing. Would marking the reference optional restore a service that refuses to start without MODE?</summary>

Kubernetes can start a container with the optional input absent, but the application still needs the setting. The repair is to supply the required value. Compare that with an optional setting the application can safely default.

</details>

<details>
<summary>Hundreds of Pods share a ConfigMap that changes once per release. Another setting needs a live reload. Which input is a better candidate for an immutable object?</summary>

**Lesson advice.** Make the release input immutable when the application can accept a controlled rollout. Kubelets can skip watches on immutable ConfigMaps. Change the Pod template to refer to a new object for each release and retain the prior one while rollback is allowed. Use a mutable directory mount for the live setting if the application has a verified reload path.

</details>

## Hands-On Exercise

A service needs to switch its log level without rebuilding its image. A second Pod is waiting for a missing setting. Restore the second Pod, compare environment delivery with file delivery, and explain what the results say about a synthetic credential. Use only the four-byte placeholder `demo` throughout the exercise.

### Setup

**Lesson advice.** Use one dedicated Bash terminal. Use a Docker context with a local Unix socket and leave `DOCKER_HOST` unset for this lab. Keep this terminal open for cleanup. If a command fails unexpectedly, read the error and stop at that step.

**Tool and image snapshot, December 2026.** This exercise uses the repository's Kubernetes v1.37 practice pin. It requires Bash, Docker, kind v0.33.0, and a v1.37 kubectl client. The setup checks the kind and kubectl versions and pins the Kubernetes v1.37.0 kind image and the BusyBox image by digest.

**Lesson advice.** Verify these tool and image pins before reusing the setup outside this lesson.

The setup prints the cluster name and workspace. It records the Docker daemon and node IDs for cleanup. `cfg_lab` sends requests through the new cluster's private kubeconfig with an explicit context and namespace. The lab does not switch your default kubeconfig context.

<details>
<summary>Setup commands</summary>

```bash
cfg_docker_endpoint() {
  local endpoint
  [[ ! ${DOCKER_HOST+x} ]] || { echo 'Unset DOCKER_HOST before using this lab.' >&2; return 1; }
  endpoint=$(docker context inspect --format '{{.Endpoints.docker.Host}}') || return 1
  [[ $endpoint == unix://* ]] || { echo 'Select a local Unix-socket Docker context.' >&2; return 1; }
}

cfg_setup() {
  local clusters suffix client server
  [[ -z ${CFG_DIR:-} ]] || { echo 'Use Cleanup before repeating Setup.' >&2; return 1; }
  cfg_docker_endpoint || return 1
  CFG_DOCKER_ID=$(docker info --format '{{.ID}}') && [[ -n $CFG_DOCKER_ID ]] || return 1
  kind version | grep -E '^kind v0\.33\.0([[:space:]]|$)' || return 1
  client=$(command kubectl version --client) || return 1
  grep -E '^Client Version: v1\.37\.' <<<"$client" || return 1
  CFG_DIR=$(mktemp -d "${TMPDIR:-/tmp}/kb-config.XXXXXXXX") || return 1
  suffix=$(printf '%s' "${CFG_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') || return 1
  CFG_CLUSTER=kb-config-$suffix
  CFG_CONFIG=$CFG_DIR/kubeconfig
  CFG_IMAGE=busybox:1.36.1@sha256:73aaf090f3d85aa34ee199857f03fa3a95c8ede2ffd4cc2cdb5b94e566b11662
  printf 'Lab cluster: %s\nLab workspace: %s\n' "$CFG_CLUSTER" "$CFG_DIR"
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$CFG_CLUSTER" <<<"$clusters"; then
    echo 'Cluster name in use. Stop here.' >&2
    return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$CFG_CLUSTER" \
    --kubeconfig "$CFG_CONFIG" --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 || return 1
  CFG_NODE=$(docker inspect --type container --format '{{.Id}}' "$CFG_CLUSTER-control-plane") || return 1
  [[ $CFG_NODE =~ ^[0-9a-f]{64}$ ]] || return 1
  server=$(cfg_lab version) || return 1
  grep -x 'Server Version: v1.37.0' <<<"$server" || return 1
  cfg_lab create namespace config-lab
}

cfg_lab() {
  [[ -n ${CFG_NODE:-} && -s $CFG_CONFIG ]] || { echo 'Complete Setup first.' >&2; return 1; }
  command kubectl --kubeconfig "$CFG_CONFIG" --context "kind-$CFG_CLUSTER" --namespace config-lab "$@"
}

cfg_setup
```

</details>

Expect the client and server versions and creation of namespace `config-lab`.

**Lesson advice.** If the Docker check fails, inspect the selected context. After a later Setup failure, use Cleanup to check whether the cluster exists. If its name is present and Setup did not record the node ID, keep the printed names and ask the Docker endpoint owner to identify the cluster.

### Task 1. Create and inspect the inputs

Create a ConfigMap with `LOG_LEVEL=debug` and a Secret with the four bytes of `demo` in `DB_PASS`. Start a Pod that imports the ConfigMap and maps the Secret key to `DB_PASSWORD`. Predict what the Secret YAML will contain and what the container can read. The Pod should log only the non-sensitive log level.

<details>
<summary>Hint for the two views</summary>

**Lesson advice.** Compare data at the API boundary with the startup environment. Inspect exactly one synthetic Secret key. Log only the ConfigMap setting.

</details>

<details>
<summary>Creation and checks</summary>

```bash
cfg_lab create configmap app-config --from-literal=LOG_LEVEL=debug
cfg_lab create secret generic app-secret --from-literal=DB_PASS=demo

cfg_lab apply -f - <<YAML
apiVersion: v1
kind: Pod
metadata:
  name: config-test
spec:
  terminationGracePeriodSeconds: 1
  containers:
  - name: test
    image: ${CFG_IMAGE}
    command: ['sh', '-c', 'printf "LOG_LEVEL=%s\\n" "\$LOG_LEVEL"; sleep 3600']
    envFrom:
    - configMapRef:
        name: app-config
    env:
    - name: DB_PASSWORD
      valueFrom:
        secretKeyRef:
          name: app-secret
          key: DB_PASS
YAML

cfg_lab wait --for=condition=Ready pod/config-test --timeout=90s
cfg_lab get configmap app-config -o yaml
CFG_ENCODED=$(cfg_lab get secret app-secret -o jsonpath='{.data.DB_PASS}')
printf '%s\n' "$CFG_ENCODED"
(set -o pipefail; printf '%s' "$CFG_ENCODED" | base64 -d | cmp -s - <(printf '%s' demo)) &&
  printf 'Decoded placeholder matches\n'
(set -o pipefail; cfg_lab exec config-test -- printenv DB_PASSWORD | cmp -s - <(printf '%s\n' demo)) &&
  printf 'Container placeholder matches\n'
cfg_lab logs config-test
```

</details>

Compare the encoded value with `ZGVtbw==`, look for both placeholder match messages, and record the log level from the startup log. If the container comparison succeeds, the container read the four plaintext bytes. Storage encryption is a separate check.

**Lesson advice.** If either comparison fails, check the referenced key and whether the input has an extra newline.

### Task 2. Diagnose a waiting Pod

A second Pod requires the key `MODE`. Create it, verify which setting is missing, and repair the input without replacing the Pod. Keep the Pod UID as evidence.

<details>
<summary>Broken input and diagnosis</summary>

```bash
cfg_lab apply -f - <<YAML
apiVersion: v1
kind: Pod
metadata:
  name: config-diagnosis
spec:
  terminationGracePeriodSeconds: 1
  containers:
  - name: test
    image: ${CFG_IMAGE}
    command: ['sleep', '3600']
    env:
    - name: MODE
      valueFrom:
        configMapKeyRef:
          name: app-config
          key: MODE
YAML

CFG_DIAG_UID=$(cfg_lab get pod config-diagnosis -o jsonpath='{.metadata.uid}')
[[ -n $CFG_DIAG_UID ]] && printf 'Waiting Pod UID recorded\n'
cfg_lab wait --for=jsonpath='{.status.containerStatuses[0].state.waiting.reason}'=CreateContainerConfigError \
  pod/config-diagnosis --timeout=90s
cfg_lab get pod config-diagnosis -o jsonpath='{.status.containerStatuses[0].state.waiting.reason}{"\n"}'
cfg_lab get events --field-selector "involvedObject.uid=$CFG_DIAG_UID,reason=Failed" \
  -o custom-columns=MESSAGE:.message
cfg_lab get configmap app-config -o yaml
```

</details>

**Lesson advice.** Look for the event naming the missing `MODE` key, then confirm the ConfigMap has `LOG_LEVEL` but no `MODE`. If the event identifies an image problem, follow the image error first. The waiting reason alone can have other causes. Compare the namespace, object name and required key before making the repair.

<details>
<summary>Targeted repair and checks</summary>

```bash
cfg_lab patch configmap app-config --type=merge -p '{"data":{"MODE":"practice"}}'
cfg_lab wait --for=condition=Ready pod/config-diagnosis --timeout=120s
[[ $(cfg_lab get pod config-diagnosis -o jsonpath='{.metadata.uid}') == "$CFG_DIAG_UID" ]] &&
  printf 'Same Pod UID after repair\n'
cfg_lab exec config-diagnosis -- printenv MODE
```

</details>

Expect `Same Pod UID after repair` and `practice`. The original Pod starts once the kubelet can resolve the key. A missing match message leaves recovery of the original Pod unverified.

### Task 3. Compare API state with the container environment

Switch the ConfigMap's log level to `info`. Predict the API value and the value in the current container before reading either. Keep the existing Pod for this comparison.

<details>
<summary>Patch and compare</summary>

```bash
CFG_ENV_UID=$(cfg_lab get pod config-test -o jsonpath='{.metadata.uid}')
[[ -n $CFG_ENV_UID ]] && printf 'Pod UID recorded\n'
CFG_CONTAINER=$(cfg_lab get pod config-test -o jsonpath='{.status.containerStatuses[0].containerID}')
[[ -n $CFG_CONTAINER ]] && printf 'Container ID recorded\n'
cfg_lab patch configmap app-config --type=merge -p '{"data":{"LOG_LEVEL":"info"}}'
cfg_lab get configmap app-config -o jsonpath='{.data.LOG_LEVEL}{"\n"}'
cfg_lab exec config-test -- printenv LOG_LEVEL
[[ $(cfg_lab get pod config-test -o jsonpath='{.metadata.uid}') == "$CFG_ENV_UID" ]] &&
  printf 'Pod UID unchanged\n'
[[ $(cfg_lab get pod config-test -o jsonpath='{.status.containerStatuses[0].containerID}') == "$CFG_CONTAINER" ]] &&
  printf 'Container ID unchanged\n'
```

</details>

Expect `info` from the object and `debug` from the container. `Pod UID unchanged` and `Container ID unchanged` confirm that the reading describes the same container. Startup logs only show what was logged at that earlier time.

### Task 4. Read a mounted update

Replace `config-test` with a Pod that mounts the whole ConfigMap under `/etc/app-config`. Use the same image and a volume and mount with matching names. Predict what happens at the API, at the mounted file, and in an application that reads its file once at startup.

<details>
<summary>Hint for the mount</summary>

**Lesson advice.** Use a normal directory mount for this comparison. With `subPath`, the expected file update would not occur. A Ready Pod alone does not tell you that it mounted the intended data.

</details>

<details>
<summary>Mount the ConfigMap and check the initial file</summary>

```bash
cfg_lab delete pod config-test --wait=true --timeout=90s
cfg_lab apply -f - <<YAML
apiVersion: v1
kind: Pod
metadata:
  name: config-test
spec:
  terminationGracePeriodSeconds: 1
  containers:
  - name: test
    image: ${CFG_IMAGE}
    command: ['sleep', '3600']
    volumeMounts:
    - name: settings
      mountPath: /etc/app-config
      readOnly: true
  volumes:
  - name: settings
    configMap:
      name: app-config
YAML

cfg_lab wait --for=condition=Ready pod/config-test --timeout=90s
CFG_FILE_UID=$(cfg_lab get pod config-test -o jsonpath='{.metadata.uid}')
[[ -n $CFG_FILE_UID && $CFG_FILE_UID != "$CFG_ENV_UID" ]] && printf 'Replacement Pod UID confirmed\n'
cfg_lab exec config-test -- cat /etc/app-config/LOG_LEVEL
cfg_lab exec config-test -- readlink /etc/app-config/LOG_LEVEL
```

</details>

Expect `Replacement Pod UID confirmed`, the initial file value `info`, and a link target of `..data/LOG_LEVEL`. Patch the object to `trace` and compare the API with the file while the new Pod keeps its UID. The bounded loop reports if it could not observe the file update within the allotted reads.

<details>
<summary>Check propagation in the same Pod</summary>

```bash
cfg_observe_file() {
  local attempt value uid
  for ((attempt=1; attempt<=36; attempt++)); do
    value=$(cfg_lab exec config-test -- cat /etc/app-config/LOG_LEVEL) || return 1
    uid=$(cfg_lab get pod config-test -o jsonpath='{.metadata.uid}') || return 1
    [[ $uid == "$CFG_FILE_UID" ]] || { echo 'Pod identity changed.' >&2; return 1; }
    printf 'Read %s: file=%s\n' "$attempt" "$value"
    [[ $value == trace ]] && return 0
    sleep 5 || return 1
  done
  echo 'Inconclusive: mounted update not observed.' >&2
  return 1
}

cfg_lab patch configmap app-config --type=merge -p '{"data":{"LOG_LEVEL":"trace"}}'
cfg_lab get configmap app-config -o jsonpath='{.data.LOG_LEVEL}{"\n"}'
cfg_observe_file
```

</details>

The API read should show `trace`. The file read can show either value initially. A later `trace` from the same Pod shows file delivery. An application that reads only at startup can still be using `info`.

**Lesson advice.** If the observation times out, inspect the volume source and confirm that the matching mount has no `subPath` before drawing a conclusion.

### Task 5. Compose one projected directory

Design a Pod for a consumer that expects `log-level`, `password`, and `pod-name` files in one directory. Name the source and key for each file before comparing with the manifest. Decide which file should never be printed in a real workload.

<details>
<summary>Projected volume and checks</summary>

```bash
cfg_lab apply -f - <<YAML
apiVersion: v1
kind: Pod
metadata:
  name: projection-demo
spec:
  terminationGracePeriodSeconds: 1
  containers:
  - name: demo
    image: ${CFG_IMAGE}
    command: ['sleep', '3600']
    volumeMounts:
    - name: settings
      mountPath: /etc/demo-settings
      readOnly: true
  volumes:
  - name: settings
    projected:
      sources:
      - configMap:
          name: app-config
          items:
          - key: LOG_LEVEL
            path: log-level
      - secret:
          name: app-secret
          items:
          - key: DB_PASS
            path: password
      - downwardAPI:
          items:
          - path: pod-name
            fieldRef:
              fieldPath: metadata.name
YAML

cfg_lab wait --for=condition=Ready pod/projection-demo --timeout=90s
cfg_lab exec projection-demo -- cat /etc/demo-settings/log-level
cfg_lab exec projection-demo -- cat /etc/demo-settings/pod-name
(set -o pipefail; cfg_lab exec projection-demo -- cat /etc/demo-settings/password | cmp -s - <(printf '%s' demo)) &&
  printf 'Projected placeholder matches\n'
```

</details>

Expect the log level `trace`, the name `projection-demo`, and `Projected placeholder matches`. The comparison shows the container can read the Secret file even though the sources remain separate API objects.

### Cleanup

Cleanup checks the current Docker daemon and compares the node ID before deleting a cluster. If the cluster is absent on the recorded daemon, cleanup only removes the private kubeconfig and empty workspace.

**Lesson advice.** Run cleanup from the same terminal. If identity cannot be verified, stop and retain the cluster and workspace names for investigation.

```bash
cfg_cleanup() {
  local clusters node
  [[ -n ${CFG_DIR:-} && -n ${CFG_CLUSTER:-} && -n ${CFG_DOCKER_ID:-} ]] ||
    { echo 'No lab workspace recorded.' >&2; return 1; }
  cfg_docker_endpoint || return 1
  if [[ $(docker info --format '{{.ID}}') != "$CFG_DOCKER_ID" ]]; then
    echo 'Docker daemon changed or could not be read.' >&2
    return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$CFG_CLUSTER" <<<"$clusters"; then
    [[ -n ${CFG_NODE:-} ]] || { echo 'Lab cluster exists without a recorded node ID.' >&2; return 1; }
    node=$(docker inspect --type container --format '{{.Id}}' "$CFG_CLUSTER-control-plane") || return 1
    [[ $node == "$CFG_NODE" ]] || { echo 'Lab node changed.' >&2; return 1; }
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$CFG_CLUSTER" --kubeconfig "$CFG_CONFIG" || return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$CFG_CLUSTER" <<<"$clusters"; then
    echo 'Lab cluster is still present.' >&2
    return 1
  fi
  if [[ -e $CFG_CONFIG ]]; then
    rm -- "$CFG_CONFIG" || return 1
  fi
  rmdir -- "$CFG_DIR" || return 1
  printf 'Lab cluster and workspace absent: %s\n' "$CFG_CLUSTER"
  unset CFG_CLUSTER CFG_DIR CFG_CONFIG CFG_NODE CFG_DOCKER_ID CFG_IMAGE CFG_DIAG_UID CFG_ENV_UID CFG_CONTAINER CFG_FILE_UID CFG_ENCODED
}

cfg_cleanup
```

Expect `Lab cluster and workspace absent` before closing the terminal.

### Transfer check

Use the distinction between file delivery and application adoption from Task 4.

A service reads a certificate from a mounted Secret at startup. The issuer rotates the certificate and the new file has appeared in the mount. How would you distinguish delivery from application adoption? What would you change if the service had to keep serving during rotation?

<details>
<summary>Check your rotation plan</summary>

**Lesson advice.** Inspect the mounted certificate, then use an application-level check to see which certificate the service is presenting. If it has no proven reload path, plan a rolling replacement and verify the application on the new Pods. Keep the old credential only for the overlap that the issuer and your rotation policy allow.

</details>

### Success criteria

- [ ] The synthetic Secret is encoded in the API view and readable by the intended container, while the startup log shows the non-sensitive setting.
- [ ] The missing `MODE` key is diagnosed from the Event and the ConfigMap, and the same Pod becomes Ready after repair.
- [ ] The API log level changes while the existing environment variable in the running container remains unchanged.
- [ ] The replacement Pod sees the ConfigMap file, and a same-Pod observation distinguishes file delivery from application reload.
- [ ] The projected directory contains the ConfigMap value, synthetic Secret value, and Pod name.
- [ ] The identified lab cluster and its private workspace are removed.

## Sources

- Kubernetes [ConfigMaps](https://kubernetes.io/docs/concepts/configuration/configmap/), [Secret API reference](https://kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/secret-v1/), and [ConfigMap task](https://kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/).
- Kubernetes [volumes](https://kubernetes.io/docs/concepts/storage/volumes/), [projected volumes](https://kubernetes.io/docs/concepts/storage/projected-volumes/), and [downward API](https://kubernetes.io/docs/concepts/workloads/pods/downward-api/).
- Kubernetes [Secret good practices](https://kubernetes.io/docs/concepts/security/secrets-good-practices/), [RBAC](https://kubernetes.io/docs/reference/access-authn-authz/rbac/), and [encryption at rest](https://kubernetes.io/docs/tasks/administer-cluster/encrypt-data/).
- Kubernetes [Linux node security](https://kubernetes.io/docs/concepts/security/linux-security/) and [Windows node security](https://kubernetes.io/docs/concepts/security/windows-security/).
- Kubernetes [core API types](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/staging/src/k8s.io/api/core/v1/types.go) and [kubelet key lookup](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/pkg/kubelet/kubelet_pods.go).
- [kind quick start](https://kind.sigs.k8s.io/docs/user/quick-start/) and [pinned kind release](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0).

## Next Module

[Module 1.7: Namespaces and Labels](../module-1.7-namespaces-labels/) explains how to group objects and select them by label.
