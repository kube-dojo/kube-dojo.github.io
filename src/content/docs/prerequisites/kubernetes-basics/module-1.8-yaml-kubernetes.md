---
title: "Module 1.8: YAML for Kubernetes"
slug: prerequisites/kubernetes-basics/module-1.8-yaml-kubernetes
sidebar:
  order: 9
revision_pending: false
---
> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 60–90 minutes, including the exercise
>
> **Prerequisites**: Modules 1.1-1.7, including basic Kubernetes resources, pods, services, deployments, labels, and the `kubectl` workflow
>
> **Practice environment**: The exercise uses Bash, Docker, kind and kubectl. Setup creates a dedicated cluster and a private kubeconfig.

---

## What You'll Be Able to Do

By the end of this module, you will be able to:

1. **Construct** structurally sound Kubernetes manifests using YAML scalars, mappings, sequences, multi-line strings, and multi-document files.
2. **Deconstruct** common Kubernetes manifest fields (`apiVersion`, `kind`, and `metadata`) and resource-specific payloads such as Deployment `spec` or ConfigMap `data`, so you can explain how documents become API objects.
3. **Diagnose** YAML syntax, schema, and type validation failures by combining dry-run output, `kubectl explain`, and targeted inspection of nested manifest paths.
4. **Design** multi-resource application manifests that connect Deployments, Services, ConfigMaps, environment variables, labels, selectors, and volume mounts.
5. **Compare** client-side validation, server-side validation, and diff workflows to choose the safest verification step before applying a production change.

## Why This Module Matters

Hypothetical scenario. A teammate replaces `args: [verbose]` with `args: {mode: verbose}` while updating a Deployment. Both shapes are valid YAML. The container API expects a list of strings for `args`, so Kubernetes rejects the new shape before rollout. In the exercise, you will follow that boundary from file to API and diagnose a label mismatch that can pass validation.

## 1. YAML Fundamentals for Infrastructure

A scalar is a single value such as `8080`, `true` or `"production"`. A mapping associates unique keys with values. A sequence is an ordered collection. In block style, spaces establish nesting and a hyphen marks each item in a sequence.

```yaml
# This is a Mapping at the root level
server: nginx
port: 8080
is_active: true # Boolean scalar

# This is a Sequence (List) of scalars
allowed_origins:
  - https://example.com
  - https://api.example.com

# This is a Mapping containing a Sequence of Mappings
users:
  - name: alice
    role: admin
    permissions:
      - read
      - write
  - name: bob
    role: editor
    permissions:
      - read
```

The root mapping has five keys. The first three hold scalars. `allowed_origins` holds a sequence of strings, and `users` holds a sequence of mappings. Inside each user mapping, `permissions` holds another sequence. Kubernetes uses sequences of mappings for fields such as `containers`, `env` and `volumeMounts`.

YAML uses spaces for indentation. A tab at the start of an indented content line is invalid. The indentation must also agree with the surrounding block. A change in indentation can change which mapping or sequence owns a value.

**Lesson advice.** Show whitespace in the editor when indentation is hard to distinguish.

Quotes can affect type. `2` is an integer and `"2"` is a string in YAML's core schema. The YAML converter used by Kubernetes can also interpret unquoted `yes` and `no` as booleans.

**Lesson advice.** When a field expects a string, quote values that look like numbers or booleans.

**Pause and predict:** in the `users` block above, how many items are in the `users` sequence, and what type of data does `permissions` hold?

<details>
<summary>Check your prediction</summary>

There are two user items. Each is a mapping. `permissions` holds a sequence of strings inside each user mapping.

</details>

### Multi-Line Strings: The `|` and `>` Operators

A ConfigMap can hold configuration file content as a string. A literal block scalar (`|`) preserves line breaks. A folded block scalar (`>`) replaces line breaks between ordinary adjacent lines with spaces. Blank and more-indented lines have separate folding rules. The block's content indentation is removed, and chomping indicators control trailing line breaks.

```yaml
# Result has two command lines.
setup_script: |
  printf 'Loading settings\n'
  printf 'Starting service\n'

# Result has one line of descriptive text.
description: >
  Settings for the inventory service
  in the staging namespace.
```

**Pause and predict.** What could happen if a Secret uses `>` for a PEM certificate in `stringData`?

<details>
<summary>Check your prediction</summary>

`stringData` accepts string input for a Secret. Folding can change the PEM text even when the YAML parses. RFC 7468 defines line-oriented PEM boundaries, and consumer tolerance varies.

**Lesson advice.** Use `|` to preserve the certificate's line structure. Compare the decoded value with the intended input if the consumer rejects it.

</details>

## 2. The Anatomy of a Kubernetes Manifest

| Field | What Kubernetes reads |
| --- | --- |
| `apiVersion` | API group and version. `apps/v1` means group `apps`, version `v1`. The core group uses `v1` for Pods, Services and ConfigMaps. |
| `kind` | Object type within the API version. A `Deployment` belongs to `apps/v1`. |
| `metadata` | The name and, for namespaced resources, namespace identify the object within a resource type. Labels can be selected. Annotations carry other metadata for people and tools. |
| Resource body | A Deployment uses `spec` to declare replicas, a selector and a Pod template. A ConfigMap stores its contents in `data` and `binaryData`. |

API discovery lists the groups, versions and resource types the API server serves. Kubectl uses discovery to map group, version and kind to a resource endpoint. A wrong pair such as `v1` and `Deployment` can fail before the client submits an object. A custom resource must use a version the installed CustomResourceDefinition (CRD) serves.

In a Deployment, the Pod template has its own `spec`. Putting `image` directly under the Deployment's `spec` can yield valid YAML, but the container image field belongs under `spec.template.spec.containers[]` in a container entry.

This fragment shows the nested path. The exercise supplies the full Deployment, including a selector and matching template labels.

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web-app
spec:
  template:
    spec:
      containers:
      - name: nginx
        image: nginx
```

**Pause and predict:** you are creating a ConfigMap, so which standard root field is replaced and what is the replacement called?

<details>
<summary>Check your prediction</summary>

A ConfigMap does not use a workload-style `spec`. It stores key-value content under `data` and optionally `binaryData`. You still need `apiVersion`, `kind`, and `metadata`, because the API server must know what object is being created and how to identify it.

</details>

## 3. Exploring the Schema with `kubectl explain`

`kubectl explain` reads the server's published OpenAPI schema and accepts a dot-separated field path. For example, `kubectl explain deployment.spec.template.spec.containers` follows the Deployment spec into the Pod template. The selected field is an array of container objects. In YAML block style that means one sequence item for each container, with an `image` field inside the item.

The `--recursive` option lists field names and types. A lookup for a specific field also gives its description. A cluster can publish schema for custom resources, too.

**Pause and predict.** Should `nodeSelector` in a Pod use a list of labels or a mapping of label keys to values?

<details>
<summary>Check your prediction</summary>

`nodeSelector` is a mapping of string keys to string values, such as `disktype: ssd`. Every named label must match on the selected node.

</details>

## 4. Common YAML Patterns in Kubernetes

A container's `env` is a sequence of mappings. Each entry has a `name` and can supply a direct `value` or a `valueFrom` reference. A reference can select a ConfigMap or Secret key, an object field or a container resource value. This example shows the field shape. The named Secret is an example input.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: env-demo
spec:
  containers:
  - name: my-app
    image: nginx:alpine
    env:                   # The 'env' field takes a Sequence (List)
      - name: DATABASE_URL # First item in the list, direct value
        value: "postgres://db:5432"
      - name: LOG_LEVEL    # Second item in the list
        value: "debug"
      - name: API_KEY      # Third item, value injected from a Secret
        valueFrom:
          secretKeyRef:
            name: app-secrets
            key: api-key
```

Each environment entry starts with a hyphen at the same indentation level. An indented `valueFrom` belongs to the entry above it. Removing an item marker can put fields into the previous mapping or produce a syntax error, depending on the remaining indentation.

The Pod-level `spec.volumes` sequence declares named volume sources. Each container's `volumeMounts` sequence gives the mount path for a volume it uses. In this example `config-store` is the volume and `my-app-config` is the ConfigMap that provides its contents.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: volume-demo
spec:
  containers:
  - name: app-container
    image: busybox
    command: ["sleep", "3600"]
    volumeMounts:          # Where does the container see the volume?
    - name: config-store   # Must match the volume name below exactly!
      mountPath: /etc/config
      readOnly: true
  volumes:                 # What is the actual volume backing this?
  - name: config-store     # The identifier
    configMap:             # The volume type (populates files from a ConfigMap)
      name: my-app-config
```

The mount's `name` must match a volume name in the Pod. A mismatch can parse as YAML and fail API validation. Different containers in the same Pod can mount different subsets of its volumes.

A selector-based Service selects Pods by label. The EndpointSlice controller updates the backend endpoint information as matching Pods change.

```yaml
# A Service looking for specific pods
apiVersion: v1
kind: Service
metadata:
  name: frontend-svc
spec:
  selector:              # Select Pods...
    app: frontend        # ...that have this exact label
    tier: web            # ...AND this exact label.
  ports:
  - port: 80
```

A Pod must have both `app: frontend` and `tier: web` to match. A Pod with `tier: ui` misses this selector even when its manifest passes validation. A matching endpoint can still be unready.

EndpointSlices list backend addresses and readiness conditions. `kubectl get endpointslices -l kubernetes.io/service-name=frontend-svc -o yaml` selects the EndpointSlices for the example Service in the current namespace.

## 5. Multi-resource files

A YAML stream can hold several documents. A line containing `---` starts the next document. A ConfigMap, a Deployment and a Service can share one file, with each document keeping its own kind, name and body.

Kubectl reads the documents in order and applies their objects separately. Controllers reconcile accepted objects asynchronously. A Deployment can be accepted before its ConfigMap exists, and a Pod that needs a required ConfigMap cannot start until the input becomes available.

**Lesson advice.** Put required inputs before workloads in small bundles. After a partial failure, check which objects were accepted.

## 6. Client-side and server-side validation

A parse error points to the YAML text. A discovery error can point to the `apiVersion` and `kind` pair. A field validation error can point to an unknown field, wrong type or another schema constraint. An admission rejection can identify a cluster policy. Once an object is persisted, workload state and events provide evidence about reconciliation.

| Check | What it tells you |
| --- | --- |
| `kubectl apply --dry-run=client -f dojo-app.yaml` | Kubectl prepares the object locally. It can contact the API server for discovery or schema information. It skips submitting the object through server-side field validation and admission. |
| `kubectl apply --dry-run=server -f dojo-app.yaml` | The API server processes authorization, defaulting, validation and admission without persisting the object. An admission webhook that cannot handle dry run can cause the request to fail. |
| `kubectl diff -f dojo-app.yaml` | Kubectl uses server dry run to compare the live object with the object as it would be applied. Exit status 0 means no difference, 1 means differences, and a higher status means an error. |

Strict field validation can reject unknown or duplicate fields. YAML mapping keys must be unique. A list of ports uses one `ports` key with a sequence of port entries.

**Lesson advice.** During editing, use client dry run for early feedback. Use server dry run with the intended cluster's API and admission settings before release. Read the diff to confirm the proposed changes, then check workload state after a real apply.

## Quiz

<details>
<summary>A manifest parser reports a YAML error on an <code>image</code> line. Why might the problem be on the line above?</summary>

The parser reports where it detected a problem. An unclosed sequence or string can change how it reads later lines.

**Lesson advice.** Check surrounding indentation, quotes and item markers before editing the image value.

</details>

<details>
<summary>A PVC-backed volume and a container mount both expose <code>readOnly</code>. Which scope does each setting have?</summary>

The PVC volume source setting can force the volume's mounts read-only. The container's `volumeMounts[].readOnly` applies to that mount.

**Lesson advice.** To see both fields in the target schema, compare `kubectl explain pod.spec.volumes.persistentVolumeClaim` with `kubectl explain pod.spec.containers.volumeMounts`.

</details>

<details>
<summary>The client cannot recognize a valid YAML document for a custom resource. Which fields help locate the problem?</summary>

The group and version in `apiVersion`, together with `kind`, identify the resource the client must discover. The installed CRD must serve the requested version.

</details>

<details>
<summary>Client dry run passes. The real request is rejected by an admission policy that requires a label. Why did the preview miss it?</summary>

Client dry run does not send the object through admission. Server dry run reaches admission without persisting the object.

**Lesson advice.** Use server dry run with the intended admission settings to catch this kind of rejection before applying a change.

</details>

<details>
<summary>A bundle starts with the Deployment and ends with the ConfigMap it needs. Does a successful Deployment request prove its Pods can start?</summary>

The Deployment can be accepted before the ConfigMap exists. A Pod using a required ConfigMap needs that input to start.

**Lesson advice.** Put the ConfigMap first to give the input a chance to exist when the Pod starts.

</details>

## Hands-On Exercise

A teammate has left you a manifest for a small web service. Fix an API version, a scalar type and a container shape. Then assemble the Deployment, its ConfigMap and its Service in one file. Preview changes and check which claims still need runtime evidence. Setup creates a lab namespace. The application manifests are submitted as dry runs.

Make a prediction at each task, then use its command block to check your answer. The first two tasks include deliberate failures. Keep their error messages for the comparison.

### Setup

**Tool snapshot, December 2026.** This exercise uses the repository's Kubernetes 1.37 pin, the kind v0.33.0 node image for Kubernetes v1.37.0, and a v1.37 kubectl client. It requires Bash and a local Docker Engine. [kind release and image digest](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)

**Lesson advice.** Verify those pins before reusing the commands. Use one fresh Bash terminal and keep it open for cleanup. If a command fails unexpectedly, stop at that step and read its error.

Setup makes a new workspace and kind cluster, checks the client and server versions and creates namespace `yaml-lab`. The kubeconfig stays in the workspace. Each request uses that file, context and namespace without changing your default context.

<details>
<summary>Setup commands</summary>

```bash
yaml_docker_endpoint() {
  local endpoint
  [[ ! ${DOCKER_HOST+x} ]] || { echo 'Unset DOCKER_HOST before this lab.' >&2; return 1; }
  endpoint=$(docker context inspect --format '{{.Endpoints.docker.Host}}') || return 1
  [[ $endpoint == unix://* ]] || { echo 'Select a local Unix-socket Docker context.' >&2; return 1; }
}

yaml_lab() {
  [[ -n ${YAML_NODE:-} && -s $YAML_CONFIG ]] || { echo 'Complete Setup first.' >&2; return 1; }
  command kubectl --kubeconfig "$YAML_CONFIG" --context "kind-$YAML_CLUSTER" --namespace yaml-lab "$@"
}

yaml_setup() {
  local clusters suffix client server
  [[ -z ${YAML_DIR:-} ]] || { echo 'Use Cleanup before repeating Setup.' >&2; return 1; }
  yaml_docker_endpoint || return 1
  YAML_DOCKER_ID=$(docker info --format '{{.ID}}') && [[ -n $YAML_DOCKER_ID ]] || return 1
  kind version | grep -E '^kind v0\.33\.0([[:space:]]|$)' || return 1
  client=$(command kubectl version --client) || return 1
  grep -E '^Client Version: v1\.37\.' <<<"$client" || return 1
  YAML_DIR=$(mktemp -d "${TMPDIR:-/tmp}/kb-yaml.XXXXXXXX") || return 1
  suffix=$(printf '%s' "${YAML_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') || return 1
  YAML_CLUSTER=kb-yaml-$suffix
  YAML_CONFIG=$YAML_DIR/kubeconfig
  YAML_FILE=$YAML_DIR/dojo-app.yaml
  printf 'Lab cluster: %s\nLab workspace: %s\n' "$YAML_CLUSTER" "$YAML_DIR"
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$YAML_CLUSTER" <<<"$clusters"; then
    echo 'Cluster name in use. Stop here.' >&2
    return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$YAML_CLUSTER" \
    --kubeconfig "$YAML_CONFIG" --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 || return 1
  YAML_NODE=$(docker inspect --type container --format '{{.Id}}' "$YAML_CLUSTER-control-plane") || return 1
  [[ $YAML_NODE =~ ^[0-9a-f]{64}$ ]] || return 1
  server=$(yaml_lab version) || return 1
  grep -x 'Server Version: v1.37.0' <<<"$server" || return 1
  yaml_lab create namespace yaml-lab || return 1
  YAML_READY=yes
}

yaml_check() {
  [[ ${YAML_READY:-} == yes ]] || { echo 'Complete Setup first.' >&2; return 1; }
  yaml_lab apply --dry-run=server --validate=strict -f "$YAML_FILE"
}

yaml_edit() {
  sed "$1" "$YAML_FILE" > "$YAML_DIR/edit.yaml" &&
    mv -- "$YAML_DIR/edit.yaml" "$YAML_FILE"
}

yaml_setup
```

</details>

Expect the client and server versions and creation of namespace `yaml-lab`. `yaml_edit` rewrites only the lab manifest. You can make the same edits in a text editor.

### Task 1. Identify the API version

The opening manifest has two errors. Predict which one will prevent the client from finding an API endpoint.

<details>
<summary>Hint 1. Identify the layer</summary>

The client needs an object type and version to find an endpoint.

</details>

<details>
<summary>Hint 2. Find the fields</summary>

**Lesson advice.** Compare the opening `apiVersion` and `kind` with the Deployment fragment in section 2.

</details>

```bash
cat > "$YAML_FILE" <<'YAML'
apiVersion: v1
kind: Deployment
metadata:
  name: web-app
spec:
  replicas: "2"
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
        tier: qa
    spec:
      containers:
      - name: nginx
        image: nginx
YAML
yaml_check
```

<details>
<summary>Diagnosis and repair</summary>

Expect an error reporting no match for `Deployment` in version `v1`. The next command changes the version to `apps/v1` so the next dry run can reach that resource's type validation.

```bash
yaml_edit 's|^apiVersion: v1$|apiVersion: apps/v1|'
yaml_check
```

</details>

### Task 2. Compare parsing, type and shape errors

The server now reports a problem with `replicas`. Find its type and the shape of the container list in the schema. What changes if you remove the quotes from `"2"`? What changes if you remove the container item marker?

<details><summary>Hint 1. Compare types</summary>A quoted number is a string. Each container needs its own sequence item.</details>
<details><summary>Hint 2. Locate the list</summary>The container item marker belongs on the line with <code>name: nginx</code>.</details>

<details>
<summary>Schema lookup and checks</summary>

```bash
yaml_lab explain deployment.spec.replicas
yaml_lab explain deployment.spec.template.spec.containers
yaml_edit 's/^  replicas: "2"$/  replicas: 2/'
yaml_check
yaml_edit 's/^      - name: nginx$/        name: nginx/'
yaml_lab apply --dry-run=client -f "$YAML_FILE"
yaml_check
yaml_edit 's/^        name: nginx$/      - name: nginx/'
yaml_check
printf 'kind: [\n' | yaml_lab apply --dry-run=server -f -
```

The schema describes an integer replica count and an array of container objects. Removing the quotes from `replicas` allows the Deployment dry run to pass. Removing the hyphen turns the container sequence into a mapping. The client preview can still print a dry-run result for that mapping. The server rejects the shape until the hyphen is restored. The last command sends a separate YAML fragment with an unclosed sequence. The parser fails before the client can identify an object.

**Lesson advice.** If the error names `replicas` and a string, check for quotes. If it names `containers` and an object, check the sequence marker.

</details>

### Task 3. Add a Service

Append a separate Service document for port 80. The Deployment's template uses `app: web` and `tier: qa`. Predict what will happen if the Service selects `tier: preview`.

<details><summary>Hint 1. Count the documents</summary>The Service has its own kind, name and body.</details>
<details><summary>Hint 2. Follow the selector</summary>Each selector entry must match a label on the same Pod.</details>

<details>
<summary>Service manifest and dry run</summary>

```bash
cat >> "$YAML_FILE" <<'YAML'
---
apiVersion: v1
kind: Service
metadata:
  name: web-app-svc
spec:
  selector:
    app: web
    tier: preview
  ports:
  - port: 80
    targetPort: 80
YAML
yaml_check
```

Expect both objects to pass the dry run. Kubernetes can accept the Service object even when the Pod template's labels would leave it without matching backends.

</details>

### Task 4. Add an input and match the selector

Put a ConfigMap named `app-config` first. Give it a two-line `welcome-message`. Reference that key in an environment variable and mount the ConfigMap as files. Update the Service selector to match the Pod template.

<details><summary>Hint 1. Preserve the two lines</summary>The literal scalar preserves line breaks between message lines.</details>
<details><summary>Hint 2. Follow the names</summary>The ConfigMap name goes into the volume source. The chosen volume name goes into the container mount.</details>

<details>
<summary>Complete bundle</summary>

```bash
cat > "$YAML_FILE" <<'YAML'
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-config
data:
  welcome-message: |
    Hello KubeDojo!
    The web service is ready to preview.
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web-app
spec:
  replicas: 2
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
        tier: qa
    spec:
      containers:
      - name: nginx
        image: nginx
        env:
        - name: GREETING
          valueFrom:
            configMapKeyRef:
              name: app-config
              key: welcome-message
        volumeMounts:
        - name: welcome
          mountPath: /etc/dojo
          readOnly: true
      volumes:
      - name: welcome
        configMap:
          name: app-config
---
apiVersion: v1
kind: Service
metadata:
  name: web-app-svc
spec:
  selector:
    app: web
    tier: qa
  ports:
  - port: 80
    targetPort: 80
YAML
yaml_check
```

Expect the dry run to report creation of the ConfigMap, Deployment and Service. Both the environment reference and the volume source name `app-config`. When a Pod starts, the ConfigMap volume presents the key as a file. The Pod template and the Service selector now agree. The dry run leaves all three objects absent from the cluster.

**Lesson advice.** If a mount error names a missing volume, compare `volumeMounts[].name` with the names under `volumes`.

</details>

### Task 5. Compare the previews

Run client dry run and diff on the repaired bundle. How can both commands succeed in doing their job while the diff exits with status 1?

<details><summary>Hint 1. Compare with live state</summary>None of the application objects exists yet.</details>
<details><summary>Hint 2. Read the exit status</summary>Diff uses status 1 to indicate differences.</details>

<details>
<summary>Commands and interpretation</summary>

```bash
yaml_lab apply --dry-run=client -f "$YAML_FILE"
YAML_DIFF_STATUS=0
yaml_lab diff -f "$YAML_FILE" || YAML_DIFF_STATUS=$?
printf 'diff exit: %s\n' "$YAML_DIFF_STATUS"
[[ $YAML_DIFF_STATUS == 1 ]]
yaml_lab get configmap/app-config deployment/web-app service/web-app-svc --ignore-not-found -o name
```

Expect additions such as `+kind: ConfigMap` and a diff status of 1. The last command prints no object names because the previews left the namespace without these objects. These previews leave runtime questions open, including whether the container starts and whether the Service has ready endpoints.

</details>

### Cleanup

**Lesson advice.** Run cleanup in the same terminal. If the daemon or node identity check fails, retain the printed cluster and workspace names for investigation.

```bash
yaml_cleanup() {
  local clusters node file
  [[ -n ${YAML_DIR:-} && -n ${YAML_CLUSTER:-} && -n ${YAML_DOCKER_ID:-} ]] ||
    { echo 'No lab workspace recorded.' >&2; return 1; }
  yaml_docker_endpoint || return 1
  if [[ $(docker info --format '{{.ID}}') != "$YAML_DOCKER_ID" ]]; then
    echo 'Docker daemon changed or could not be read.' >&2
    return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$YAML_CLUSTER" <<<"$clusters"; then
    [[ -n ${YAML_NODE:-} ]] || { echo 'Lab cluster exists without a recorded node ID.' >&2; return 1; }
    node=$(docker inspect --type container --format '{{.Id}}' "$YAML_CLUSTER-control-plane") || return 1
    [[ $node == "$YAML_NODE" ]] || { echo 'Lab node changed.' >&2; return 1; }
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$YAML_CLUSTER" --kubeconfig "$YAML_CONFIG" || return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$YAML_CLUSTER" <<<"$clusters"; then
    echo 'Lab cluster is still present.' >&2
    return 1
  fi
  for file in "$YAML_CONFIG" "$YAML_FILE" "$YAML_DIR/edit.yaml"; do
    if [[ -e $file ]]; then
      rm -- "$file" || return 1
    fi
  done
  rmdir -- "$YAML_DIR" || return 1
  printf 'Lab cluster and workspace absent: %s\n' "$YAML_CLUSTER"
  unset YAML_CLUSTER YAML_DIR YAML_CONFIG YAML_FILE YAML_NODE YAML_DOCKER_ID YAML_DIFF_STATUS YAML_READY
}

yaml_cleanup
```

Expect `Lab cluster and workspace absent`.

### Transfer check

A teammate adds an HTTP readiness probe and changes the Service selector. Server dry run succeeds, then the deployed Service has no ready endpoints. Where would you find the probe's shape? Which observations distinguish a selector mismatch from a failing readiness check?

<details>
<summary>Check your reasoning</summary>

A matching endpoint can still be marked unready. Server dry run leaves those outcomes for the running workload.

**Lesson advice.** Use `kubectl explain pod.spec.containers.readinessProbe.httpGet` to check the HTTP probe fields. After deployment, compare the Service selector with the actual Pod labels, inspect the EndpointSlices and check Pod readiness.

</details>

### Exercise success checklist

- [ ] Use the error and `kubectl explain` to distinguish a YAML syntax problem from the wrong field type, container shape or API version.
- [ ] Trace the environment and volume references to the ConfigMap, and the Service selector to the Pod template.
- [ ] Compare client-side validation, server-side validation and diff. Confirm those previews left the application objects absent.
- [ ] Confirm the lab cluster and its workspace were removed.

## Sources

- [YAML 1.2.2 specification](https://yaml.org/spec/1.2.2/)
- [RFC 7468 PEM textual encoding](https://www.rfc-editor.org/rfc/rfc7468.html)
- [Kubernetes objects](https://kubernetes.io/docs/concepts/overview/working-with-objects/)
- [Pod API reference](https://kubernetes.io/docs/reference/kubernetes-api/workload-resources/pod-v1/)
- [Deployment API reference](https://kubernetes.io/docs/reference/kubernetes-api/workload-resources/deployment-v1/)
- [Service API reference](https://kubernetes.io/docs/reference/kubernetes-api/service-resources/service-v1/)
- [Configure Pods with a ConfigMap](https://kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/)
- [Services and EndpointSlices](https://kubernetes.io/docs/concepts/services-networking/service/)
- [API concepts, dry run and field validation](https://kubernetes.io/docs/reference/using-api/api-concepts/#dry-run)
- [kubectl explain](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_explain/)
- [kubectl apply](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_apply/)
- [kubectl diff](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_diff/)

## Next Module

Continue to [Why Kubernetes Won](/prerequisites/philosophy-design/module-1.1-why-kubernetes-won/) to see how declarative APIs and controller reconciliation shaped Kubernetes.
