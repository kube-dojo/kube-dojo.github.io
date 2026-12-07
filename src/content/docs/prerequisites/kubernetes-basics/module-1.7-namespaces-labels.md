---
title: "Module 1.7: Namespaces and Labels"
slug: prerequisites/kubernetes-basics/module-1.7-namespaces-labels
revision_pending: false
sidebar:
  order: 8
---
> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 65–95 minutes (planning estimate)
>
> **Prerequisites**: [Module 1.4: Deployments](/prerequisites/kubernetes-basics/module-1.4-deployments/), [Module 1.5: Services](/prerequisites/kubernetes-basics/module-1.5-services/)

---

## What You'll Be Able to Do

- Segment workloads into namespaces and identify which resources remain cluster-scoped.
- Design labels that let Services and Deployments select the intended Pods.
- Compare equality-based and set-based selectors and use them to inspect Pods before cleanup.
- Configure a ResourceQuota and a LimitRange, then diagnose a Pod rejection at admission.
- Choose labels or annotations for metadata based on how its consumers find and use it.

## Why this module matters

**Hypothetical scenario.** A staging load test and the production checkout service share a cluster. The test lands in `default`, where there is no quota, and its Pods compete with checkout Pods for CPU. During diagnosis, a label query returns both workloads because they share `app=checkout`. Where would you put the load test, which Pods should a checkout Service select, and which policy could reject an over-budget test Pod? The exercise uses a smaller example to answer those questions.

## Namespaces set the scope of API operations

A namespace scopes namespaced object names. A Service named `redis` can exist in both `frontend` and `backend`. Within one namespace, two Services cannot share that name. Pods, Services, Deployments, ConfigMaps, Secrets, and Roles are namespaced. Nodes, PersistentVolumes, and ClusterRoles have cluster scope. A RoleBinding grants permissions within its own namespace, even when it references a ClusterRole.

```text
Cluster-scoped: Node worker-1, PersistentVolume reports
Namespace test: Pod client, Service redis, Role test-reader
Namespace prod: Pod api,    Service redis, Role prod-reader
```

The two `redis` Services are distinct API objects. The Pods can still run on the same node. Namespaces alone provide no network isolation. NetworkPolicy can restrict Pod traffic when the networking implementation supports it.

Kubernetes starts with `default`, `kube-system`, `kube-public`, and `kube-node-lease`. Kubernetes components place system objects in `kube-system`. By convention, `kube-public` is readable even without authentication. The `kube-node-lease` namespace holds Lease objects used for node heartbeats.

For `kubectl` using a kubeconfig, the context selects a cluster, credentials, and optionally a namespace. An explicit namespace flag overrides the context's namespace. A context without a namespace defaults to `default`. This worked command targets `team-frontend` without changing the saved context.

```bash
kubectl get pods -n team-frontend
```

**Lesson advice.** For a change on a shared cluster, identify both the context and the namespace. Preview the intended objects within that scope before deleting anything. Use the same context, namespace, and selector for the preview and the operation.

**Predict the DNS lookup.** A Pod in `test` looks up `data`. The only Service named `data` is in `prod`. Which namespace does the short lookup use, and what name would address the production Service explicitly?

<details>
<summary>Check the Service name</summary>

The short lookup uses the Pod's own namespace first. `data.prod` identifies the cross-namespace Service with the usual Pod DNS search list. Its fully qualified name is `data.prod.svc.cluster.local` if the cluster domain is `cluster.local`. DNS naming and network reachability are separate checks.

</details>

## Labels describe identity and selectors define membership

A label is a key-value string pair on object metadata. A selector matches objects by their labels. A Deployment declares a Pod template with labels. Its ReplicaSet uses a selector to identify the Pods it manages, and a Service with a selector uses matching Pods in its own namespace for endpoints. A Pod recreated from the same template receives the same labels.

A label key has an optional DNS-subdomain prefix and a required name, separated by a slash. The prefixes `kubernetes.io/` and `k8s.io/` are reserved for Kubernetes components. Automated components that add labels to user objects must use a prefix. Quote a value such as `"true"` so the YAML parser reads a string.

This illustrative Pod metadata gives a payments worker separate labels for identity, tier, environment, and release. A query can filter one dimension without parsing the Pod name. The `app.kubernetes.io/` labels follow Kubernetes' recommended application metadata conventions.

```yaml
metadata:
  name: payment-processor-v2
  namespace: team-backend
  labels:
    app.kubernetes.io/name: payment-processor
    app.kubernetes.io/version: "2.1.4"
    tier: backend
    environment: production
    release: "true"
```

### Choose the selector shape

| Requirement | CLI selector | What it matches |
| :--- | :--- | :--- |
| Equality | `environment=production` | The key exists with the value `production`. |
| Inequality | `tier!=frontend` | The value differs from `frontend`, or the key is absent. |
| Set membership | `environment in (production,staging)` | One of the listed values for that key. |
| Set exclusion | `tier notin (cache)` | A value outside the list, or an absent key. |
| Presence or absence | `release` or `!release` | The key exists or is absent, respectively. |

Equality supports `=` and `==`. Requirements separated by commas are combined with AND. Set lists for `in` and `notin` must be nonempty. The selector language has no general OR operator across keys. The first example needs both labels to match. The second includes workloads with a release label and excludes the cache tier.

```bash
kubectl get pods -n team-backend -l app.kubernetes.io/name=payment-processor,environment=production
kubectl get pods -n team-backend -l 'tier notin (cache),release'
```

**Predict the missing-key case.** A Pod has `release=true` and no `tier` label. Does the second query include it? Write a selector that also requires the tier to be present.

<details>
<summary>Check the three requirements</summary>

`tier notin (cache)` matches the absent key, and `release` matches the existing key. Add the separate `tier` requirement: `tier,tier notin (cache),release`.

</details>

A Service selector is a map. All listed key-value pairs must match. This example selects only production payment Pods in the Service's namespace. The Service's port 80 maps to its backends' port 8080.

```yaml
apiVersion: v1
kind: Service
metadata:
  name: payment-svc
  namespace: team-backend
spec:
  selector:
    app.kubernetes.io/name: payment-processor
    environment: production
  ports:
  - protocol: TCP
    port: 80
    targetPort: 8080
```

Deployments and ReplicaSets use the richer selector structure with `matchLabels` and `matchExpressions`. A Deployment requires its selector to match the Pod template labels. Its selector is immutable after creation. This fragment requires the payment application name, an allowed environment, and a release label. The displayed template labels meet all three requirements.

```yaml
spec:
  selector:
    matchLabels:
      app.kubernetes.io/name: payment-processor
    matchExpressions:
    - {key: environment, operator: In, values: [production, staging]}
    - {key: release, operator: Exists}
  template:
    metadata:
      labels:
        app.kubernetes.io/name: payment-processor
        environment: production
        release: "true"
```

**Lesson advice.** Give controllers stable identity labels. Add a separate version label for rollout queries. Include a version in the Service selector only when the Service should restrict membership to that version.

A Service selecting only `app=web` can include ready Pods with `version=v1` and ready Pods with `version=v2`. Adding `version=v1` to the selector excludes the v2 Pods. An endpoint count describes membership. It does not establish a percentage of requests.

## Annotations hold context for an object you've already found

Labels and annotations both live under object metadata. Label selectors read labels. Annotations attach information such as a build identifier, runbook, or tool-specific configuration without participating in label selection. Both annotation keys and annotation values are strings.

```yaml
metadata:
  name: reporting-job
  namespace: team-backend
  labels:
    app: reporting
    team: analytics
    cost-center: finance-ops
  annotations:
    build.example.com/commit: "3f2a9c1e7b4d"
    ops.example.com/runbook: "https://example.com/runbooks/reporting"
```

With this illustrative metadata on a Pod, a selector for `team=analytics` matches. If `team` moves into annotations, the same selector misses it. A tool can still read the commit annotation after discovering the Pod. A cost report can group Pods by `cost-center` if the billing tool reads that label.

**Lesson advice.** Give each label a selection or grouping purpose. Keep a value in annotations when a tool or operator only needs it after finding the object. Use a tool-owned prefix for tool-specific annotations.

## LimitRanges set defaults and ResourceQuotas count totals

A CPU request contributes to the scheduler's placement calculation. Kubernetes enforces a CPU limit by throttling. A namespace CPU quota limits aggregate requests or limits in the namespace, according to the quota's keys. It does not reserve CPU on a node.

A ResourceQuota can track requested compute, limits, and object counts. When a Pod create request would exceed the quota, the API server rejects it with a forbidden error before the scheduler can place that Pod. When a compute quota requires a request or limit, the Pod needs that value at admission. A LimitRange can supply missing container requests and limits and enforce bounds such as a maximum CPU limit.

For example, a LimitRange defaults each container's CPU request to `500m` and the namespace quota permits a total of `4` CPU cores in requests. Seven single-container Pods using that default account for `3500m`. An eighth reaches `4000m` and fits if there is no other usage and the other admission checks pass. A ninth exceeds this budget. The LimitRange defaults apply to new Pods. Adding a LimitRange does not rewrite existing Pods.

A Deployment create request can succeed even if there is insufficient quota for the ReplicaSet to create all its Pods. The controller's attempt can produce a `FailedCreate` Event. A rejected Pod has no scheduling status to inspect.

**Lesson advice.** When a rollout has fewer Pods than requested, check whether the ReplicaSet reports a create failure before investigating scheduling. For a quota refusal, compare the quota's used and hard values with the proposed Pod's requests and limits. For an existing Pending Pod, read the Pod's Events for scheduling evidence.

## Did You Know?

- Kubernetes automatically adds the immutable `kubernetes.io/metadata.name` label to each namespace. Policy can select the namespace by that label.
- Namespace deletion is asynchronous. Kubernetes removes named resources in the namespace and waits for finalizers before deletion completes. A namespace waiting for finalization can remain in `Terminating`.

## Common Mistakes

| What you see | What explains it |
| :--- | :--- |
| An object appears in a different environment from the one you intended. | A command without an explicit namespace can inherit it from the kubeconfig context. |
| A label filter cannot find a Pod even though its YAML has a team key. | If the key is under annotations, the label selector cannot match it. |
| The Deployment API refuses a change to its selector. | The selector of an existing Deployment is immutable. |
| The Service has four endpoints, but request counts differ across Pods. | The set of eligible endpoints alone does not determine the request distribution. |

## Quiz

<details>
<summary>A developer can delete Pods in both payments namespaces. Which bindings could explain this?</summary>

A ClusterRoleBinding can grant Pod deletion across namespaces. A RoleBinding in each namespace can also explain access to both. A RoleBinding in `payments-dev` alone does not grant deletion in `payments-prod`.

**Lesson advice.** Check the rules and subjects of the effective grants in both namespaces.

</details>

<details>
<summary>You need to inspect only the frontend and cache tiers in production before cleanup. Would you use equality-based or set-based selectors?</summary>

A set-based query such as `kubectl get pods -n production -l 'tier in (frontend,cache)' --show-labels` selects the two allowed tier values in `production`. An equality requirement can match a single value. The `in` requirement excludes a Pod with no tier label because it needs that key and one of the values.

**Lesson advice.** Preview the result in the intended context and namespace.

</details>

<details>
<summary>An alerting controller needs a contact address after it finds a Deployment. Operators never filter Deployments by that address. Where does it belong?</summary>

**Lesson advice.** Put the address in a tool-owned annotation. The controller reads the metadata on a Deployment it already found, and a label selector does not read annotation values.

</details>

<details>
<summary>A LimitRange with a default CPU limit is introduced while existing Pods have no CPU limits. Which Pods get the default?</summary>

New Pods that omit the relevant limit receive the default. An existing Pod's specification remains as it was. A Deployment template change can lead to replacement Pods, which go through admission when they are created.

</details>

## Hands-On Exercise: A namespace budget and a canary

The checkout team wants to add a canary to an existing Service. Create a namespace for the example, use the same nginx image for both releases, and let their labels represent the two versions. Check three states: the stable release alone, both releases together, and the stable release after narrowing the Service selector. Use the same namespace to observe a rejected Pod create request.

### Setup

**Tool and image snapshot, December 2026.** This exercise uses Bash, local Docker, kind v0.33.0, and a Kubernetes v1.37 kubectl client. The setup checks the versions, uses the pinned Kubernetes v1.37.0 kind image, and records the nginx image by digest.

**Lesson advice.** Use a dedicated Bash terminal. Select a Docker context with a local Unix socket and leave `DOCKER_HOST` unset. Keep the terminal open for cleanup. If a command fails unexpectedly, stop and read its error before continuing.

Setup creates a disposable kind cluster, a private kubeconfig, and the `namespace-lab` namespace. It prints the cluster name and workspace. The `ns_lab` helper sends requests to the explicit context and namespace using that kubeconfig. Setup does not change your usual kubeconfig or current context.

<details>
<summary>Setup commands</summary>

```bash
ns_docker_endpoint() {
  local endpoint
  [[ ! ${DOCKER_HOST+x} ]] || { echo 'Unset DOCKER_HOST before using this lab.' >&2; return 1; }
  endpoint=$(docker context inspect --format '{{.Endpoints.docker.Host}}') || return 1
  [[ $endpoint == unix://* ]] || { echo 'Select a local Unix-socket Docker context.' >&2; return 1; }
}

ns_lab() {
  [[ -n ${NS_NODE:-} && -s $NS_CONFIG ]] || { echo 'Complete Setup first.' >&2; return 1; }
  command kubectl --kubeconfig "$NS_CONFIG" --context "kind-$NS_CLUSTER" --namespace namespace-lab "$@"
}

ns_setup() {
  local clusters suffix client server
  [[ -z ${NS_DIR:-} ]] || { echo 'Use Cleanup before repeating Setup.' >&2; return 1; }
  ns_docker_endpoint || return 1
  NS_DOCKER_ID=$(docker info --format '{{.ID}}') && [[ -n $NS_DOCKER_ID ]] || return 1
  kind version | grep -E '^kind v0\.33\.0([[:space:]]|$)' || return 1
  client=$(command kubectl version --client) || return 1
  grep -E '^Client Version: v1\.37\.' <<<"$client" || return 1
  NS_DIR=$(mktemp -d "${TMPDIR:-/tmp}/kb-ns.XXXXXXXX") || return 1
  suffix=$(printf '%s' "${NS_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') || return 1
  NS_CLUSTER=kb-ns-$suffix
  NS_CONFIG=$NS_DIR/kubeconfig
  NS_IMAGE=nginx:1.30.8@sha256:755983e0e0e568e4c86297cc91485d7a6f9fb73e42d8a19cdba3eac9e8b8cfc9
  printf 'Lab cluster: %s\nLab workspace: %s\n' "$NS_CLUSTER" "$NS_DIR"
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$NS_CLUSTER" <<<"$clusters"; then
    echo 'Cluster name in use. Stop here.' >&2
    return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$NS_CLUSTER" \
    --kubeconfig "$NS_CONFIG" --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 || return 1
  NS_NODE=$(docker inspect --type container --format '{{.Id}}' "$NS_CLUSTER-control-plane") || return 1
  [[ $NS_NODE =~ ^[0-9a-f]{64}$ ]] || return 1
  server=$(ns_lab version) || return 1
  grep -x 'Server Version: v1.37.0' <<<"$server" || return 1
  ns_lab create namespace namespace-lab
}

ns_setup
```

</details>

Expect the client and server versions and `namespace/namespace-lab created`.

**Lesson advice.** If Setup fails after it prints the cluster and workspace, run Cleanup. If the cluster exists without a recorded node ID, retain the two printed names and ask the Docker endpoint owner to identify the cluster.

### Task 1. Set the namespace budget

Set a per-container default CPU request of `100m` and limit of `200m`. Set a namespace budget of `400m` in CPU requests and `800m` in CPU limits. Predict how many identical single-container Pods can fit if no other Pods consume the budget.

<details>
<summary>Hint for the two policies</summary>

Look for the default and default request in the LimitRange. Read the hard values in the ResourceQuota as namespace totals.

</details>

<details>
<summary>Apply and inspect the policies</summary>

```bash
ns_lab apply -f - <<'YAML'
apiVersion: v1
kind: LimitRange
metadata:
  name: cpu-guardrails
spec:
  limits:
  - type: Container
    defaultRequest:
      cpu: "100m"
    default:
      cpu: "200m"
    max:
      cpu: "500m"
---
apiVersion: v1
kind: ResourceQuota
metadata:
  name: alpha-budget
spec:
  hard:
    requests.cpu: "400m"
    limits.cpu: "800m"
YAML
ns_lab wait --for=jsonpath='{.status.hard.requests\.cpu}'=400m resourcequota/alpha-budget --timeout=45s
ns_lab describe limitrange cpu-guardrails
ns_lab describe quota alpha-budget
```

Expect a used value of zero for both quota entries before you create the Deployment. Four defaulted containers fit exactly. The wait checks that quota status contains the request budget before creating Pods.

</details>

### Task 2. Deploy and inspect the stable release

Run three ready Pods with `app=web` and `version=v1`. Omit CPU resources from the Deployment template. Compare the Pod values with the defaults and calculate the namespace's used quota after the rollout.

<details>
<summary>Hint for checking the defaults</summary>

Read resources from a Pod created by the ReplicaSet. The LimitRange defaults are applied at Pod admission.

</details>

<details>
<summary>Deploy the Pods and inspect their CPU settings</summary>

```bash
ns_lab apply -f - <<YAML
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web-v1
spec:
  replicas: 3
  selector:
    matchLabels:
      app: web
      version: v1
  template:
    metadata:
      labels:
        app: web
        version: v1
    spec:
      containers:
      - name: nginx
        image: $NS_IMAGE
        readinessProbe:
          httpGet:
            path: /
            port: 80
YAML
ns_lab rollout status deployment/web-v1 --timeout=120s
ns_lab get pods -l app=web,version=v1 --show-labels
ns_lab get pods -l app=web,version=v1 -o 'custom-columns=NAME:.metadata.name,REQUEST:.spec.containers[0].resources.requests.cpu,LIMIT:.spec.containers[0].resources.limits.cpu'
ns_lab describe quota alpha-budget
```

Expect three Pod rows, each with request `100m` and limit `200m`. The quota reports `300m` of CPU requests and `600m` of CPU limits used.

</details>

### Task 3. Expose both releases with one Service selector

Create `web-svc` on port 80. Select by the label the stable and canary Pods will share. Record the ready backend names before creating the canary.

<details>
<summary>Hint for checking membership</summary>

Compare the Service selector with the stable labels. In EndpointSlices, the Service name is a label on each slice. Compare the distinct names of ready endpoints that have an address with the names of the selected Pods.

</details>

<details>
<summary>Apply the Service and compare ready endpoints</summary>

```bash
ns_lab apply -f - <<'YAML'
apiVersion: v1
kind: Service
metadata:
  name: web-svc
spec:
  selector:
    app: web
  ports:
  - port: 80
    targetPort: 80
YAML
NS_STABLE=$(ns_lab get pods -l app=web,version=v1 -o go-template='{{range .items}}{{.metadata.name}}{{"\n"}}{{end}}')

ns_ready_endpoints() {
  ns_lab get endpointslices -l kubernetes.io/service-name=web-svc --request-timeout=5s \
    -o go-template='{{range .items}}{{range .endpoints}}{{if and .conditions.ready .addresses}}{{.targetRef.name}}{{"\t"}}{{range .addresses}}{{.}}{{" "}}{{end}}{{"\n"}}{{end}}{{end}}{{end}}'
}

ns_wait_endpoints() {
  local expected actual rows attempt
  [[ -n $1 ]] || { echo 'No expected Pod names recorded.' >&2; return 1; }
  expected=$(LC_ALL=C sort -u <<<"$1") || return 1
  for ((attempt=0; attempt<30; attempt++)); do
    rows=$(ns_ready_endpoints) || return 1
    actual=$(cut -f 1 <<<"$rows" | LC_ALL=C sort -u) || return 1
    if [[ $actual == "$expected" ]]; then
      printf 'Ready endpoints match:\n%s\n' "$rows"
      return 0
    fi
    sleep 1
  done
  printf 'Endpoint names did not converge. Last ready rows:\n%s\n' "$rows" >&2
  return 1
}

ns_wait_endpoints "$NS_STABLE"
```

The API can return multiple slices for one Service. The helper lists the ready endpoint names and addresses from all matching slices. It waits for the distinct names to match the recorded Pod names. Expect `Ready endpoints match` and three stable Pod names. For a timeout, compare the last rows with the Pod labels and readiness before continuing.

</details>

### Task 4. Add the canary and try one Pod too many

Create one Pod with `app=web`, `version=v2`, and a descriptive build annotation. Predict the Service's ready backend set. Then try to create one more defaulted Pod after the canary is running. Predict where it fails and whether it appears in the Pod list.

<details>
<summary>Hint for the two predictions</summary>

Read the Service's actual selector, then add a single container's CPU values to the used quota from the stable rollout and canary.

</details>

<details>
<summary>Apply the canary and check the endpoints and quota</summary>

```bash
ns_lab apply -f - <<YAML
apiVersion: v1
kind: Pod
metadata:
  name: web-v2-canary
  labels:
    app: web
    version: v2
  annotations:
    build.example.com/notes: "Canary for the checkout exercise"
spec:
  containers:
  - name: nginx
    image: $NS_IMAGE
    readinessProbe:
      httpGet:
        path: /
        port: 80
YAML
ns_lab wait --for=condition=Ready pod/web-v2-canary --timeout=120s
ns_lab get pods -l 'app=web,version in (v1,v2)' --show-labels
NS_BOTH="$NS_STABLE"$'\n'web-v2-canary
ns_wait_endpoints "$NS_BOTH"
ns_lab describe quota alpha-budget
```

Expect `Ready endpoints match` with the stable Pods and `web-v2-canary`. The selector still asks only for `app=web`. The quota now shows `400m` in requests and `800m` in limits used.

```bash
ns_lab run over-budget --image="$NS_IMAGE" --restart=Never
```

Expect a `Forbidden` error containing `exceeded quota: alpha-budget`. The fifth Pod would need another `100m` request and `200m` limit. Admission rejects it before it can be scheduled. Verify the Pod is absent. This absence check prints a confirmation only when the API query succeeds and finds no Pod.

```bash
NS_EXTRA=$(ns_lab get pod over-budget --ignore-not-found -o name) &&
  [[ -z $NS_EXTRA ]] && echo 'No over-budget Pod was created'
```

</details>

### Optional stretch. Narrow and restore the Service selector

Predict the ready endpoint names when you add `version=v1` to the Service selector. Then restore the original selector and verify that the Service UID remains the same. A UID identifies the Service object across these updates.

<details>
<summary>Check the Service identity and both endpoint sets</summary>

```bash
NS_SERVICE_UID=$(ns_lab get service web-svc -o jsonpath='{.metadata.uid}') &&
  [[ -n $NS_SERVICE_UID ]] && printf 'Service UID recorded: %s\n' "$NS_SERVICE_UID"
ns_lab patch service web-svc --type=merge -p '{"spec":{"selector":{"version":"v1"}}}'
ns_wait_endpoints "$NS_STABLE"
ns_lab patch service web-svc --type=merge -p '{"spec":{"selector":{"version":null}}}'
ns_wait_endpoints "$NS_BOTH"
NS_CURRENT_UID=$(ns_lab get service web-svc -o jsonpath='{.metadata.uid}') &&
  [[ -n $NS_SERVICE_UID && $NS_CURRENT_UID == "$NS_SERVICE_UID" ]] &&
  echo 'Service UID unchanged'
```

The JSON merge patch removes the `version` key when its value is `null` and leaves `app=web` in place. The ready set goes from three stable Pods back to four Pods including the canary. Expect `Service UID unchanged` after the restore.

</details>

### Cleanup

Cleanup checks the Docker daemon and the recorded node ID before deleting the cluster. If the cluster is already absent on that daemon, cleanup only removes the private kubeconfig and empty workspace.

**Lesson advice.** Run cleanup in the same terminal. If identity cannot be verified, keep the cluster and workspace names for investigation.

```bash
ns_cleanup() {
  local clusters node
  [[ -n ${NS_DIR:-} && -n ${NS_CLUSTER:-} && -n ${NS_DOCKER_ID:-} ]] ||
    { echo 'No lab workspace recorded.' >&2; return 1; }
  ns_docker_endpoint || return 1
  if [[ $(docker info --format '{{.ID}}') != "$NS_DOCKER_ID" ]]; then
    echo 'Docker daemon changed or could not be read.' >&2
    return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$NS_CLUSTER" <<<"$clusters"; then
    [[ -n ${NS_NODE:-} ]] || { echo 'Lab cluster exists without a recorded node ID.' >&2; return 1; }
    node=$(docker inspect --type container --format '{{.Id}}' "$NS_CLUSTER-control-plane") || return 1
    [[ $node == "$NS_NODE" ]] || { echo 'Lab node changed.' >&2; return 1; }
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$NS_CLUSTER" --kubeconfig "$NS_CONFIG" || return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$NS_CLUSTER" <<<"$clusters"; then
    echo 'Lab cluster is still present.' >&2
    return 1
  fi
  if [[ -e $NS_CONFIG ]]; then
    rm -- "$NS_CONFIG" || return 1
  fi
  rmdir -- "$NS_DIR" || return 1
  printf 'Lab cluster and workspace absent: %s\n' "$NS_CLUSTER"
  unset NS_DIR NS_CLUSTER NS_CONFIG NS_DOCKER_ID NS_NODE NS_IMAGE NS_STABLE NS_BOTH NS_EXTRA NS_SERVICE_UID NS_CURRENT_UID
}

ns_cleanup
```

Expect `Lab cluster and workspace absent` before closing the terminal.

### Transfer check

A production API Service selects `app=api`. A debug Pod in the same namespace shares that label. What labels would you add to the intended serving Pods, and which two views would you compare before depending on the new selector?

<details>
<summary>Check your selection plan</summary>

**Lesson advice.** Give the serving Pods a stable label such as `component=http` and the debug Pod a distinct value such as `component=debug`. Add the serving component to the Service selector. Compare the matching Pod names with the Service's ready EndpointSlice targets. If a name appears in only one view, check whether the Pod matches the whole selector and is Ready.

</details>

### Success criteria

- [ ] The exercise uses its own cluster and namespace through the private kubeconfig.
- [ ] Three stable Pods show the default CPU request and limit, and the quota records their totals.
- [ ] The ready endpoint names change from the stable set to the stable Pods plus the canary.
- [ ] The extra Pod fails at admission and an API query confirms its absence.
- [ ] In the optional stretch, the ready endpoint set narrows and recovers while the Service UID stays the same.
- [ ] Cleanup confirms the exercise cluster and workspace are absent.

## Sources

- [Namespaces](https://kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/) and [kubeconfig](https://kubernetes.io/docs/concepts/configuration/organize-cluster-access-kubeconfig/)
- [Kubernetes RBAC](https://kubernetes.io/docs/reference/access-authn-authz/rbac/) and [NetworkPolicy](https://kubernetes.io/docs/concepts/services-networking/network-policies/)
- [DNS for Services and Pods](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/)
- [Labels and selectors](https://kubernetes.io/docs/concepts/overview/working-with-objects/labels/), [recommended labels](https://kubernetes.io/docs/concepts/overview/working-with-objects/common-labels/), and [annotations](https://kubernetes.io/docs/concepts/overview/working-with-objects/annotations/)
- [Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/), [Services](https://kubernetes.io/docs/concepts/services-networking/service/), and [EndpointSlices](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/)
- [ResourceQuotas](https://kubernetes.io/docs/concepts/policy/resource-quotas/) and [LimitRanges](https://kubernetes.io/docs/concepts/policy/limit-range/)
- [kind quick start](https://kind.sigs.k8s.io/docs/user/quick-start/) and [kind release and node image](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)
- [JSON Merge Patch](https://www.rfc-editor.org/rfc/rfc7396.txt) and [YAML scalar resolution](https://yaml.org/spec/1.2.2/#1032-tag-resolution)

## Next Module

[Module 1.8: YAML for Kubernetes](/prerequisites/kubernetes-basics/module-1.8-yaml-kubernetes/) explains how manifests describe the desired state you applied in this exercise.
