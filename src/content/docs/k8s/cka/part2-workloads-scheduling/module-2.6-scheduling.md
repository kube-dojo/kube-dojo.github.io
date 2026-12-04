---
revision_pending: false
title: "Module 2.6: Scheduling"
slug: k8s/cka/part2-workloads-scheduling/module-2.6-scheduling
sidebar:
  order: 7
lab:
  id: cka-2.6-scheduling
  url: https://killercoda.com/kubedojo/scenario/cka-2.6-scheduling
  duration: "45 min"
  difficulty: advanced
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 45–55 minutes
>
> **Prerequisites**: [Module 2.1: Pods](../module-2.1-pods/) and [Module 2.5: Resource Management](../module-2.5-resource-management/)

**Short on time?** Practice this module in 3–5 minute bite-size lessons with [Daily Dojo](/daily/#cka-module-2.6) (6 units, browser-only progress).

## What You'll Be Able to Do

- Write and verify node selectors, required node affinity and preferred node affinity.
- Combine a taint and toleration with a node selection rule to reserve a node pool.
- Choose between pod affinity, anti-affinity and topology spread for replica placement.
- Diagnose an unbound Pod from its scheduling condition, events and node data.

## Why This Module Matters

Hypothetical scenario: a team labels three new workers for storage, then finds its database replicas Pending. One worker has an untolerated taint. The other two already run replicas that the new Pods must avoid. A resource-usage chart alone cannot tell you which worker satisfies the Pod's placement rules.

This lesson follows the CKA exam environment, Kubernetes {{exam-version cka}}. Work through the examples as placement decisions. Identify which nodes are eligible, then predict how a preference could rank those nodes.

## Node Labels, nodeSelector, and the Smallest Useful Constraint

`nodeSelector` requires all its key-value pairs to match labels on the same node. Use it for an exact requirement such as `kubernetes.io/os: linux` or a pool label your team maintains. Inspect a node's labels before using them in a manifest. A topology label such as `topology.kubernetes.io/zone` may be absent, and `kubernetes.io/hostname` need not equal the node's object name.

Here the only acceptable nodes have `disk=ssd`. The nginx container gives the example a workload whose placement you can inspect.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: ssd-pod
spec:
  nodeSelector:
    disk: ssd
  containers:
  - name: web
    image: nginx:1.30.8
```

On your assigned cluster, read the labels with `kubectl get nodes --show-labels`. In the exercise, you will label an owned node, check the Pod's `.spec.nodeName`, and remove the label again.

<details>
<summary>A Pod selects both <code>disk: ssd</code> and <code>kubernetes.io/os: linux</code>. Can one node satisfy each half of the selector?</summary>

Both labels must match on the selected node. If no node carries both, the scheduler cannot place the Pod. Compare the Pod's selector with a single row of node labels at a time.

</details>

## Node Affinity: Required Rules, Preferred Rules, and Operators

`requiredDuringSchedulingIgnoredDuringExecution` filters nodes. `preferredDuringSchedulingIgnoredDuringExecution` adds the weight of each matching term to the node-affinity plugin's raw score. Other scoring plugins can outweigh that preference. The `IgnoredDuringExecution` suffix means a later label change does not cause eviction through node affinity.

Required affinity combines `nodeSelectorTerms` with OR and the expressions within each term with AND. If the Pod also sets `nodeSelector`, a node must pass both fields.

| Operator | Match |
| --- | --- |
| `In` | The key exists and its value is in the list. |
| `NotIn` | The key is absent or its value is outside the list. |
| `Exists` | The key is present. |
| `DoesNotExist` | The key is absent. |
| `Gt`, `Lt` | The node's label is greater than or less than the single comparison value, respectively. Both values must parse as integers. |

This Pod accepts SSD or NVMe and prefers one zone. If a node lacks the zone label, that node cannot earn the points for the preference.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: storage-client
spec:
  affinity:
    nodeAffinity:
      requiredDuringSchedulingIgnoredDuringExecution:
        nodeSelectorTerms:
        - matchExpressions:
          - key: disk
            operator: In
            values: [ssd, nvme]
      preferredDuringSchedulingIgnoredDuringExecution:
      - weight: 80
        preference:
          matchExpressions:
          - key: topology.kubernetes.io/zone
            operator: In
            values: [us-west-1a]
  containers:
  - name: web
    image: nginx:1.30.8
```

A preferred term takes a weight in the range 1–100. The scheduler sums the weight of each matching term for that node before combining the plugin's normalized score with the other plugin scores. Two workers with acceptable disks can both pass the required term even if only one receives the preference.

## Pod Affinity and Anti-Affinity: Placing Workloads Relative to Other Pods

Inter-pod affinity compares the incoming Pod with other Pods selected by a label query. A topology domain groups nodes with the same value of the `topologyKey` label. Use `kubernetes.io/hostname` for one domain per host when each node has a distinct value. Use `topology.kubernetes.io/zone` to group nodes by zone. Apply the topology label consistently to the candidate nodes before relying on the rule.

For required pod affinity, the candidate domain must contain a matching peer. If the incoming Pod matches its own affinity terms and no peer exists anywhere, the scheduler can place the first Pod on a node that meets the topology criteria. For anti-affinity, the required term excludes domains that already have matching Pods. Preferred terms influence scores. An affinity term with neither an explicit namespace list nor a namespace selector looks in the incoming Pod's own namespace.

In this example, the new `app=web` Pod cannot share a hostname domain with another `app=web` Pod in the same namespace. On two eligible workers that already run one web Pod each, the third replica has no eligible hostname.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: web-pod
  labels:
    app: web
spec:
  affinity:
    podAntiAffinity:
      requiredDuringSchedulingIgnoredDuringExecution:
      - labelSelector:
          matchLabels:
            app: web
        topologyKey: kubernetes.io/hostname
  containers:
  - name: web
    image: nginx:1.30.8
```

`matchLabelKeys` lets the rule select peers with the same value as the incoming Pod for each listed key. `mismatchLabelKeys` adds `NotIn` expressions using the incoming Pod's label values. The API server combines those expressions with the explicit `labelSelector`. Editing the incoming Pod's label later leaves the merged selector unchanged. For example, matching on `pod-template-hash` limits the peer set to the incoming Deployment revision when the base selector selects that Deployment's Pods.

## Taints and Tolerations: Repulsion, Permission, and Eviction

A node's taint can repel Pods that lack a matching toleration. A toleration lets the Pod pass that taint check and leaves other placement checks in force. To reserve a pool, taint its nodes, label them, and give the intended Pods both a toleration and a required selection rule.

| Effect | Consequence for a Pod without a matching toleration |
| --- | --- |
| `NoSchedule` | The scheduler excludes the node for new placements. Existing Pods stay bound. |
| `PreferNoSchedule` | The scheduler prefers to avoid the node. It can still place the Pod there. |
| `NoExecute` | The scheduler excludes the node, and the taint eviction controller evicts existing Pods that do not tolerate the taint. |

For a matching `NoExecute` toleration, `tolerationSeconds` sets how long the Pod can stay bound after the taint is added. Omitting `tolerationSeconds` tolerates the taint indefinitely. With the default `DefaultTolerationSeconds` admission plugin enabled, the API server supplies 300-second tolerations for `node.kubernetes.io/not-ready:NoExecute` and `node.kubernetes.io/unreachable:NoExecute` when the Pod does not already tolerate the corresponding taint.

`Equal`, the default operator, compares the key and value. `Exists` matches a key without comparing a value. An empty effect matches all effects for the matched key. An empty key with `Exists` matches every key and value, so a toleration consisting solely of `operator: Exists` covers every taint. Reserve that broad permission for workloads that need it.

Illustrative GPU example. Assume the cluster has the NVIDIA device plugin, a node labeled `accelerator=nvidia`, and a separate taint `dedicated=gpu:NoSchedule`. Keep this example out of the kind exercise.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: gpu-check
spec:
  restartPolicy: Never
  nodeSelector:
    accelerator: nvidia
  tolerations:
  - key: dedicated
    operator: Equal
    value: gpu
    effect: NoSchedule
  containers:
  - name: cuda
    image: nvidia/cuda:13.5.0-base-ubuntu24.04@sha256:8c30b31b13a97ee353c21e666b227dea44f4331d38a221f257de70fc04b437d0
    command: ["nvidia-smi"]
    resources:
      limits:
        nvidia.com/gpu: 1
```

The resource limit requests one GPU exposed by the device plugin. The selector requires the node label and the toleration permits placement on nodes with the reservation taint. A node with a matching label but no available GPU still fails placement.

## Topology Spread Constraints: Even Distribution Without One-Per-Domain Rigidity

Spread constraints count matching Pods in each eligible topology domain. For `DoNotSchedule`, the scheduler compares the target domain's count after placement with the global minimum. With `ScheduleAnyway`, topology spread contributes a score favoring placements that reduce skew.

| Field | Role |
| --- | --- |
| `topologyKey` | The node label whose distinct values define the counted domains. |
| `labelSelector` | Selects matching Pods in the incoming Pod's namespace. Match the Pod template's own labels so replicas count themselves. |
| `maxSkew` | With `DoNotSchedule`, caps the target count minus the global minimum. The number must be positive. |
| `minDomains` | Applies only with `DoNotSchedule`. Defaults to 1. If fewer eligible domains exist than this value, use zero as the global minimum. |
| `nodeAffinityPolicy` | Defaults to `Honor`, so the count includes nodes that match the incoming Pod's node selector and required node affinity. `Ignore` leaves those requirements out of the count. |
| `nodeTaintsPolicy` | Defaults to `Ignore`. `Honor` excludes nodes with untolerated scheduling-blocking taints from the count. |
| `matchLabelKeys` | Narrows the count by matching values from the incoming Pod for the listed keys. |

The inclusion policies change the skew calculation. Filtering for node requirements and taints still applies when the scheduler chooses a node. A domain can count toward the minimum even when all its nodes lack capacity for the new Pod.

Suppose two eligible zones contain two and one web Pods. With `maxSkew: 1` and `DoNotSchedule`, adding a matching Pod to the first zone makes the target count 3, giving a skew of 2. The second zone can accept the Pod with a skew of 1, provided it passes the other filters. If the constraint also requires `minDomains: 3`, the minimum becomes zero and neither target passes.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: spread-pod
  labels:
    app: web
spec:
  topologySpreadConstraints:
  - maxSkew: 1
    topologyKey: topology.kubernetes.io/zone
    whenUnsatisfiable: DoNotSchedule
    labelSelector:
      matchLabels:
        app: web
  containers:
  - name: web
    image: nginx:1.30.8
```

If you need strict uniqueness, use required anti-affinity on the relevant domain. If you need balanced replicas and still want a rollout to progress when a domain is full, use `ScheduleAnyway` and check the actual distribution after the rollout.

## Scheduling Decision Flow and Troubleshooting Pending Pods

The scheduler filters nodes before it scores them. A node with a high preferred-affinity score must still pass every applicable filter. A Pod can be Pending after binding while the kubelet prepares its containers, so begin by checking whether `.spec.nodeName` is set.

| Evidence | What to inspect next |
| --- | --- |
| `PodScheduled=False` with reason `Unschedulable` | Read the `FailedScheduling` event and compare the Pod's requirements with candidate nodes. |
| The event reports insufficient CPU or memory | Compare requests against allocatable resources and existing requests on a node. Usage alone cannot establish that the requests fit. |
| The event mentions an untolerated taint | Read node taints and compare each key, value and effect with the Pod's tolerations. |
| The event mentions topology spread or anti-affinity | Resolve the topology key and count matching Pods by domain. |
| A node assignment exists | Investigate preparation on the assigned node, for example image pulls or volume mounts. |
| The Pod has a scheduling gate | Inspect `.spec.schedulingGates` and identify which controller or operator must clear it. |

Set `schedulingGates` at creation to hold a Pod out of scheduling until prerequisites are ready. You can remove gates after creation. You cannot add new ones then.

`kubectl describe pod` shows events associated with the Pod. For a fit failure, the scheduler can start the message with `0/N nodes are available:` and include counts by rejection reason. The taint filter reports `node(s) had untolerated taint(s)` without naming the offending key or value. Check the actual taints before choosing a toleration.

## Patterns & Anti-Patterns

- Name the failure you want to avoid before adding a required rule. A strict one-Pod-per-host rule can leave a rolling update short of eligible hosts.
- Combine a node selector with the reserved pool's toleration when the workload must land in that pool. A toleration alone still allows scheduling to untainted nodes.
- Match the spread selector to the workload's labels. An unrelated Pod that matches the selector can count toward skew.
- Keep the intended policy while repairing a Pending Pod. A misplaced label and a deliberately reserved node call for different fixes.

## Decision Framework

| Requirement | First option to consider | Verification |
| --- | --- | --- |
| Require one exact hardware or OS label | `nodeSelector` | Compare the node's labels and `.spec.nodeName`. |
| Require alternatives, or prefer one pool | Required or preferred node affinity | For required affinity, look for at least one matching term. For preferred affinity, identify the matching weighted terms. |
| Reserve a pool for certain workloads | Node taint, Pod toleration and required node selection | Compare an otherwise identical Pod with and without the toleration. |
| Run near or away from another workload | Inter-pod affinity or anti-affinity | Compare Pod labels, namespace scope and topology labels. |
| Balance multiple replicas across failure domains | Topology spread | Count assignments by domain and compare the counts with the intended skew. |

## Did You Know?

- The DaemonSet controller adds tolerations for several node conditions, including indefinite `NoExecute` tolerations for not-ready and unreachable nodes.
- Topology spread constraints became stable in Kubernetes 1.19. <!-- exam-version-literal: historical 1.19 -->
- A Pod with a specified `.spec.nodeName` bypasses the scheduler, so a `NoSchedule` taint alone cannot prevent that assignment.

### Version snapshot (checked 2026-12-03)

| Feature or tool | Verified behavior or pin |
| --- | --- |
| Inter-pod `matchLabelKeys` and `mismatchLabelKeys` | Stable. The tagged source locks `MatchLabelKeysInPodAffinity` on, despite the conflicting beta note in the assigning-Pods guide. |
| Spread `nodeAffinityPolicy` and `nodeTaintsPolicy` | Stable. The tagged source locks `NodeInclusionPolicyInPodTopologySpread` on. |
| Spread `matchLabelKeys` | Beta, enabled by default. The separate beta `MatchLabelKeysInPodTopologySpreadSelectorMerge` gate makes the API server merge values into the selector by default. |
| Spread `minDomains` and Pod `schedulingGates` | Stable. |
| Toleration `Gt` and `Lt` | Alpha and off by default under `TaintTolerationComparisonOperators`. Node affinity's integer operators are separate. |
| kind and kubectl | The exercise uses kind v0.33.0 and runs Kubernetes 1.37.0. The acceptable kubectl client minors are 1.36 through 1.38, the supported one-minor skew around this API server. <!-- exam-version-literal: example 1.36 1.37 1.38 --> |
| Example images | nginx `1.30.8` provides a small HTTP workload for placement checks. The CUDA `13.5.0-base-ubuntu24.04` example illustrates device placement and is outside the lab. |

## Common Mistakes

| Mistake | Check |
| --- | --- |
| Assuming a preferred rule guarantees placement | Look for a hard condition or competing score before tightening the rule. |
| Using a label spelling that no node carries | Compare each selector key and value with the Node object. |
| Applying `NoExecute` to stop only new placements | Choose `NoSchedule` if existing Pods should stay bound. |
| Using a domain key missing from the nodes | Read the labels on every candidate node before applying the workload. |
| Treating Pending as a scheduler verdict | Read the node assignment, condition and events together. |

## Quiz

<details>
<summary>A storage Pod must accept SSD or NVMe nodes. How do you express that in one rule?</summary>

Use required node affinity with `operator: In` and the values `ssd` and `nvme` under the same key. A preferred term leaves other disk classes eligible.

</details>

<details>
<summary>A Pod tolerates <code>dedicated=gpu:NoSchedule</code>. Can the scheduler select an untainted node?</summary>

Yes, if that node satisfies the other requirements. Add a required selector for the GPU pool to make the pool mandatory, and request the GPU as an extended resource if the application needs a device.

</details>

<details>
<summary>Three matching replicas need to run on two eligible workers. What happens with required hostname anti-affinity?</summary>

The third replica stays unbound after each worker takes one, because every eligible hostname already contains a matching Pod. If the requirement is balanced distribution, a spread constraint can permit two replicas on one worker and one on the other.

</details>

<details>
<summary>A scheduling event mentions insufficient CPU and an untolerated taint. Can you tell from the counts which node each check rejected?</summary>

No. Read each candidate node's allocatable CPU, existing requests and taints. Fix a CPU request or add a toleration only when the change respects that workload's placement and capacity requirements.

</details>

<details>
<summary>A web Pod requires a peer labeled <code>app=cache</code>. The cache scales to zero and the web Pod is created. What happens?</summary>

If the incoming web Pod does not match that selector, it cannot use the self-affinity exception. Without a matching peer in scope the required term blocks scheduling. Use a preferred term if the web Pod can work while the cache is elsewhere or unavailable.

</details>

<details>
<summary>Two eligible zones hold two and one matching replicas. What changes if <code>minDomains: 3</code> is added to a hard spread rule with <code>maxSkew: 1</code>?</summary>

With only two eligible domains the minimum becomes zero. The smaller zone's projected count of two now exceeds the allowed skew, even though its current count is only one.

</details>

## Hands-On Exercise

Hypothetical scenario: you need to reserve one worker for storage workloads, keep web replicas on different hosts where possible, and explain why a replica stays Pending. Predict each placement before running the block.

The complete exercise ran on 2026-12-03 on a GitHub-hosted runner with kind v0.33.0 and the pinned Kubernetes 1.37.0 node image (`sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5`). <!-- exam-version-literal: example 1.37 -->

### Setup

Use one Bash session with Docker on a cgroup v2 host and the kind and kubectl versions in the [version snapshot](#version-snapshot-checked-2026-12-03). Setup creates one control plane and two workers from the pinned node image. Allow for three node containers and access to Docker Hub. The lab uses the pinned official nginx image so you can also check rollout readiness.

Setup refuses to run over an earlier run recorded in this shell. It records the Docker daemon ID in a private directory before creating the cluster. The `schedlab` wrapper uses only this run's kubeconfig, context, namespace and cache directory, and sets a per-request timeout. Each task chains its steps with `&&`. A failed read stops that chain before its output can be used in a comparison. The matched-refusal helper passes only when the command fails and the error contains the specified API message.

```bash
schedlab() {
  command kubectl --kubeconfig "${SCHEDLAB_DIR:?run Setup first}/kubeconfig" \
    --cache-dir "$SCHEDLAB_DIR/cache" --request-timeout=30s \
    --context "kind-${SCHEDLAB_CLUSTER:?run Setup first}" --namespace scheduling-lab "$@"
}
schedlab_must_fail() {  # usage: schedlab_must_fail '<required error text>' <schedlab args...>
  local out
  if out=$(schedlab "${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
schedlab_expect() {
  if [[ $3 != "$2" ]]; then
    printf 'FAIL: %s expected [%s], got [%s].\n' "$1" "$2" "$3" >&2
    return 1
  fi
  printf 'PASS: %s is [%s].\n' "$1" "$3"
}
schedlab_pending() {
  local state uid events attempt
  schedlab wait "pod/$1" --for=jsonpath='{.status.conditions[?(@.type=="PodScheduled")].reason}'=Unschedulable --timeout=90s &&
    state=$(schedlab get pod "$1" -o jsonpath='{.status.phase}/{.status.conditions[?(@.type=="PodScheduled")].status}/{.status.conditions[?(@.type=="PodScheduled")].reason}/{.spec.nodeName}') &&
    schedlab_expect "$1 phase, scheduling condition, reason and node" 'Pending/False/Unschedulable/' "$state" &&
    uid=$(schedlab get pod "$1" -o jsonpath='{.metadata.uid}') || return
  for ((attempt=0; attempt<12; attempt++)); do
    events=$(schedlab get events --field-selector "involvedObject.uid=$uid,reason=FailedScheduling" \
      -o jsonpath='{range .items[*]}{.message}{"\n"}{end}') || return
    if [[ $events == *"$2"* ]]; then
      printf 'PASS: %s has a matching FailedScheduling event.\n%s\n' "$1" "$events"
      return 0
    fi
    sleep 2
  done
  printf 'FAIL: %s had no FailedScheduling event containing [%s].\n' "$1" "$2" >&2
  return 1
}
if [[ -n ${SCHEDLAB_CREATED:-} || -n ${SCHEDLAB_DIR:-} ]]; then
  echo 'This shell already records a lab run. Run Cleanup first.' >&2
  false
elif ! schedlab_client=$(command kubectl version --client 2>/dev/null) ||
     [[ ! $schedlab_client =~ (^|[[:space:]])Client[[:space:]]Version:[[:space:]]v1\.(36|37|38)\.[0-9]+ ]]; then
  echo 'Install a kubectl client with minor 36, 37 or 38 before running Setup.' >&2
  false
elif ! schedlab_cgroup=$(docker info --format '{{.CgroupVersion}}' 2>/dev/null) || [[ $schedlab_cgroup != 2 ]]; then
  echo 'This lab needs a running Docker daemon on a cgroup v2 host.' >&2
  false
elif ! SCHEDLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $SCHEDLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID. Setup needs it so Cleanup can refuse another daemon.' >&2
  unset SCHEDLAB_DOCKER_ID
  false
else
  SCHEDLAB_NGINX=nginx:1.30.8@sha256:755983e0e0e568e4c86297cc91485d7a6f9fb73e42d8a19cdba3eac9e8b8cfc9
  SCHEDLAB_DIR=$(mktemp -d /tmp/cka-schedlab.XXXXXXXX) &&
    SCHEDLAB_CLUSTER=cka-schedlab-$(printf %s "${SCHEDLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$SCHEDLAB_DOCKER_ID" > "$SCHEDLAB_DIR/docker-id" &&
    printf 'SCHEDLAB_DIR=%s\nSCHEDLAB_CLUSTER=%s\nSCHEDLAB_DOCKER_ID=%s\n' "$SCHEDLAB_DIR" "$SCHEDLAB_CLUSTER" "$SCHEDLAB_DOCKER_ID" &&
    printf '%s\n' 'kind: Cluster' 'apiVersion: kind.x-k8s.io/v1alpha4' 'nodes:' \
      '- role: control-plane' '- role: worker' '- role: worker' > "$SCHEDLAB_DIR/kind-config.yaml" &&
    if KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$SCHEDLAB_CLUSTER" \
        --config "$SCHEDLAB_DIR/kind-config.yaml" --kubeconfig "$SCHEDLAB_DIR/kubeconfig" --wait 180s \
        --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 \
        > "$SCHEDLAB_DIR/kind-create.log" 2>&1; then
      SCHEDLAB_CREATED=true
      cat "$SCHEDLAB_DIR/kind-create.log" &&
        schedlab_server=$(schedlab version) &&
        if [[ $schedlab_server =~ (^|[[:space:]])Server[[:space:]]Version:[[:space:]]v1\.37\.0($|[[:space:]]) ]]; then
          schedlab create namespace scheduling-lab &&
            schedlab wait node --all --for=condition=Ready --timeout=180s &&
            schedlab_workers=$(schedlab get nodes -l '!node-role.kubernetes.io/control-plane' \
              -o jsonpath='{range .items[*]}{.metadata.name}{"\n"}{end}') &&
            schedlab_worker_count=$(awk 'END { print NR }' <<<"$schedlab_workers") &&
            schedlab_expect 'worker count' 2 "$schedlab_worker_count" &&
            SCHEDLAB_A=${schedlab_workers%%$'\n'*} && SCHEDLAB_B=${schedlab_workers#*$'\n'}
        else
          printf 'FAIL: expected the pinned Kubernetes release, got:\n%s\n' "$schedlab_server" >&2
          false
        fi
    else
      if ! schedlab_create_error=$(<"$SCHEDLAB_DIR/kind-create.log"); then
        echo 'Cannot read the kind result. Kept the run directory for Cleanup.' >&2
      else
        printf '%s\n' "$schedlab_create_error" >&2
        if [[ $schedlab_create_error == *'node(s) already exist for a cluster with the name'* ]]; then
          echo 'Name clash. Cleanup will leave the existing cluster alone.' >&2
        elif ! schedlab_daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $schedlab_daemon != "$SCHEDLAB_DOCKER_ID" ]]; then
          echo 'Switch back to the original Docker daemon, then run Cleanup.' >&2
        elif ! schedlab_clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
          echo 'Cannot list kind clusters. Kept the run for Cleanup once Docker answers.' >&2
        elif grep -qx -- "$SCHEDLAB_CLUSTER" <<<"$schedlab_clusters"; then
          SCHEDLAB_CREATED=true
          echo "kind still lists this run's cluster. Run Cleanup to delete it." >&2
        else
          echo 'kind does not list this run. Run Cleanup to remove its local files.' >&2
        fi
      fi
      false
    fi
fi
```

Continue once Setup completes and prints `PASS: worker count is [2].` Setup selects workers from the Node objects and saves their names in `SCHEDLAB_A` and `SCHEDLAB_B`. If Setup fails, run Cleanup before trying another run. A failed create can leave nodes behind, and the saved kind result lets Cleanup distinguish a name clash from this run's partially created cluster.

### Part A: Place a Pod with nodeSelector

Label worker A and predict where the Pod will bind. Check the API assignment, then remove the Pod and the label even if the placement check fails.

```bash
schedlab_observed=true
schedlab label node "$SCHEDLAB_A" scheduling-lab.example/disk=ssd &&
  schedlab apply -f - <<EOF &&
apiVersion: v1
kind: Pod
metadata:
  name: selected
spec:
  nodeSelector:
    scheduling-lab.example/disk: ssd
  containers:
  - name: web
    image: $SCHEDLAB_NGINX
EOF
  schedlab wait pod/selected --for=condition=PodScheduled --timeout=90s &&
  schedlab_node=$(schedlab get pod selected -o jsonpath='{.spec.nodeName}') &&
  schedlab_expect 'selected Pod node' "$SCHEDLAB_A" "$schedlab_node" ||
  schedlab_observed=false
schedlab_restored=true
schedlab delete pod selected --ignore-not-found --timeout=60s || schedlab_restored=false
schedlab label node "$SCHEDLAB_A" scheduling-lab.example/disk- &&
  schedlab_label=$(schedlab get node "$SCHEDLAB_A" -o go-template='{{with index .metadata.labels "scheduling-lab.example/disk"}}{{.}}{{end}}') &&
  schedlab_expect 'restored worker disk label' '' "$schedlab_label" || schedlab_restored=false
schedlab_expect 'worker A restore passed' true "$schedlab_restored" &&
  schedlab_expect 'selector observation passed' true "$schedlab_observed"
```

Expected results. `selected` binds to worker A. The last checks confirm the label is absent again and the placement observation succeeded.

### Part B: Explain a Pending Pod, then add a toleration

Reserve worker B with both a label and a taint. The first Pod requires its label and has no toleration. The second Pod keeps the selection rule and adds the missing toleration. Inspect the first Pod's condition and event before creating the second.

Write the two Pod specs in a scratch file before reading the reference block. Both specs must require the label `scheduling-lab.example/pool=storage`. The first Pod should stay unbound. The second must tolerate `scheduling-lab.example/reserved=storage:NoSchedule`. Compare your specs with the block before running it.

<details>
<summary>Hint for the reservation manifest</summary>

Match the pool label under `nodeSelector`. In the second spec, use `operator: Equal` and copy the taint's key, value and effect into one toleration. If the second Pod stays Pending, compare all three against the Node object.

</details>

```bash
schedlab_observed=true
schedlab label node "$SCHEDLAB_B" scheduling-lab.example/pool=storage &&
  schedlab taint node "$SCHEDLAB_B" scheduling-lab.example/reserved=storage:NoSchedule &&
  schedlab apply -f - <<EOF &&
apiVersion: v1
kind: Pod
metadata:
  name: no-toleration
spec:
  nodeSelector:
    scheduling-lab.example/pool: storage
  containers:
  - name: web
    image: $SCHEDLAB_NGINX
EOF
  schedlab_pending no-toleration 'node(s) had untolerated taint(s)' &&
  schedlab apply -f - <<EOF &&
apiVersion: v1
kind: Pod
metadata:
  name: with-toleration
spec:
  nodeSelector:
    scheduling-lab.example/pool: storage
  tolerations:
  - key: scheduling-lab.example/reserved
    operator: Equal
    value: storage
    effect: NoSchedule
  containers:
  - name: web
    image: $SCHEDLAB_NGINX
EOF
  schedlab wait pod/with-toleration --for=condition=PodScheduled --timeout=90s &&
  schedlab_node=$(schedlab get pod with-toleration -o jsonpath='{.spec.nodeName}') &&
  schedlab_expect 'tolerating Pod node' "$SCHEDLAB_B" "$schedlab_node" ||
  schedlab_observed=false
schedlab_restored=true
schedlab delete pod no-toleration with-toleration --ignore-not-found --timeout=60s || schedlab_restored=false
schedlab label node "$SCHEDLAB_B" scheduling-lab.example/pool- &&
  schedlab_label=$(schedlab get node "$SCHEDLAB_B" -o go-template='{{with index .metadata.labels "scheduling-lab.example/pool"}}{{.}}{{end}}') &&
  schedlab_expect 'restored worker pool label' '' "$schedlab_label" || schedlab_restored=false
schedlab_taint=$(schedlab get node "$SCHEDLAB_B" -o jsonpath='{.spec.taints[?(@.key=="scheduling-lab.example/reserved")].effect}') &&
  { [[ -z $schedlab_taint ]] || schedlab taint node "$SCHEDLAB_B" scheduling-lab.example/reserved:NoSchedule-; } &&
  schedlab_taint=$(schedlab get node "$SCHEDLAB_B" -o jsonpath='{.spec.taints[?(@.key=="scheduling-lab.example/reserved")].effect}') &&
  schedlab_expect 'restored worker reservation taint' '' "$schedlab_taint" || schedlab_restored=false
schedlab_expect 'worker B restore passed' true "$schedlab_restored" &&
  schedlab_expect 'taint observation passed' true "$schedlab_observed"
```

Expected results. `no-toleration` stays unbound with `PodScheduled=False` and reason `Unschedulable`. Its `FailedScheduling` event includes an untolerated-taint reason. The second Pod binds to worker B. The last checks compare the restored label and taint with empty values.

### Part C: Prove required pod anti-affinity

Roll out two replicas and compare their node assignments with the two workers. Then create a third Pod with the same label and required anti-affinity term. The control-plane taint also applies to the third Pod.

If the replicas do not separate, check two things before editing the rule. The peer selector must match the template's `app` label, and the two workers must have distinct values for `kubernetes.io/hostname` to count as separate domains.

```bash
schedlab apply -f - <<EOF &&
apiVersion: apps/v1
kind: Deployment
metadata:
  name: separate-web
spec:
  replicas: 2
  selector:
    matchLabels:
      app: separate-web
  template:
    metadata:
      labels:
        app: separate-web
    spec:
      affinity:
        podAntiAffinity:
          requiredDuringSchedulingIgnoredDuringExecution:
          - labelSelector:
              matchLabels:
                app: separate-web
            topologyKey: kubernetes.io/hostname
      containers:
      - name: web
        image: $SCHEDLAB_NGINX
EOF
  schedlab rollout status deployment/separate-web --timeout=120s &&
  schedlab_placed=$(schedlab get pods -l app=separate-web \
    -o jsonpath='{range .items[*]}{.spec.nodeName}{"\n"}{end}') &&
  schedlab_placed=$(LC_ALL=C sort <<<"$schedlab_placed") &&
  schedlab_expected=$(LC_ALL=C sort <<<"$SCHEDLAB_A"$'\n'"$SCHEDLAB_B") &&
  schedlab_expect 'anti-affinity node set' "$schedlab_expected" "$schedlab_placed" &&
  schedlab apply -f - <<EOF &&
apiVersion: v1
kind: Pod
metadata:
  name: third-web
  labels:
    app: separate-web
spec:
  affinity:
    podAntiAffinity:
      requiredDuringSchedulingIgnoredDuringExecution:
      - labelSelector:
          matchLabels:
            app: separate-web
        topologyKey: kubernetes.io/hostname
  containers:
  - name: web
    image: $SCHEDLAB_NGINX
EOF
  schedlab_pending third-web "node(s) didn't match pod anti-affinity rules" &&
  schedlab delete pod third-web --timeout=60s &&
  schedlab delete deployment separate-web --timeout=60s
```

Expected results. The deployment completes with one replica on each worker. The third Pod stays unbound with reason `Unschedulable` and an anti-affinity rejection in the event. If the task stops early, Cleanup removes the remaining objects with the run's cluster.

### Practice Drills

### Drill 1: Compare required and preferred affinity

Label worker A `hdd` and worker B `nvme`. Require SSD or NVMe but prefer the hostname of worker A. Explain the decision before reading `.spec.nodeName`.

Write the Pod's `affinity` block first. Either SSD or NVMe must satisfy the disk requirement. Worker A should earn preference points if it passes the filters. Compare your two terms with the reference block below.

<details>
<summary>Hint for the affinity terms</summary>

Use `In` with both disk values in one required term. Put the hostname preference under a separate weighted term. Check the indentation at `nodeAffinity` if the server refuses the manifest.

</details>

```bash
schedlab_observed=true
schedlab label node "$SCHEDLAB_A" scheduling-lab.example/disk=hdd &&
  schedlab label node "$SCHEDLAB_B" scheduling-lab.example/disk=nvme &&
  schedlab_host=$(schedlab get node "$SCHEDLAB_A" -o jsonpath='{.metadata.labels.kubernetes\.io/hostname}') &&
  schedlab apply -f - <<EOF &&
apiVersion: v1
kind: Pod
metadata:
  name: affinity-check
spec:
  affinity:
    nodeAffinity:
      requiredDuringSchedulingIgnoredDuringExecution:
        nodeSelectorTerms:
        - matchExpressions:
          - key: scheduling-lab.example/disk
            operator: In
            values: [ssd, nvme]
      preferredDuringSchedulingIgnoredDuringExecution:
      - weight: 100
        preference:
          matchExpressions:
          - key: kubernetes.io/hostname
            operator: In
            values: ["$schedlab_host"]
  containers:
  - name: web
    image: $SCHEDLAB_NGINX
EOF
  schedlab wait pod/affinity-check --for=condition=PodScheduled --timeout=90s &&
  schedlab_node=$(schedlab get pod affinity-check -o jsonpath='{.spec.nodeName}') &&
  schedlab_expect 'required affinity Pod node' "$SCHEDLAB_B" "$schedlab_node" ||
  schedlab_observed=false
schedlab_restored=true
schedlab delete pod affinity-check --ignore-not-found --timeout=60s || schedlab_restored=false
schedlab label node "$SCHEDLAB_A" "$SCHEDLAB_B" scheduling-lab.example/disk- &&
  schedlab_labels=$(schedlab get nodes "$SCHEDLAB_A" "$SCHEDLAB_B" \
    -o jsonpath='{range .items[*]}{.metadata.labels.scheduling-lab\.example/disk}{end}') &&
  schedlab_expect 'restored worker disk labels' '' "$schedlab_labels" || schedlab_restored=false
schedlab_expect 'worker disk restore passed' true "$schedlab_restored" &&
  schedlab_expect 'affinity observation passed' true "$schedlab_observed"
```

Expected result. Worker B passes the required term and worker A fails it, so the preference cannot put the Pod on worker A. Both labels are absent after the restore.

### Drill 2: Release a scheduling gate

Create a Pod with a gate. Wait for the scheduler's condition and verify the node assignment is empty. Try to add a second gate and check the API's refusal before removing the original gate.

```bash
schedlab apply -f - <<EOF &&
apiVersion: v1
kind: Pod
metadata:
  name: gated
spec:
  schedulingGates:
  - name: scheduling-lab.example/ready
  containers:
  - name: web
    image: $SCHEDLAB_NGINX
EOF
  schedlab wait pod/gated --for=jsonpath='{.status.conditions[?(@.type=="PodScheduled")].reason}'=SchedulingGated --timeout=90s &&
  schedlab_node=$(schedlab get pod gated -o jsonpath='{.spec.nodeName}') &&
  schedlab_expect 'gated Pod assignment' '' "$schedlab_node" &&
  schedlab_must_fail 'only deletion is allowed, but found new scheduling gate' patch pod gated --type=json \
    -p '[{"op":"add","path":"/spec/schedulingGates/-","value":{"name":"scheduling-lab.example/extra"}}]' &&
  schedlab patch pod gated --type=json -p '[{"op":"remove","path":"/spec/schedulingGates/0"}]' &&
  schedlab wait pod/gated --for=condition=PodScheduled --timeout=90s &&
  schedlab_node=$(schedlab get pod gated -o jsonpath='{.spec.nodeName}') &&
  if [[ $schedlab_node == "$SCHEDLAB_A" || $schedlab_node == "$SCHEDLAB_B" ]]; then
    printf 'PASS: released Pod bound to worker %s.\n' "$schedlab_node"
  else
    printf 'FAIL: released Pod bound to [%s], outside the worker set.\n' "$schedlab_node" >&2
    false
  fi &&
  schedlab delete pod gated --timeout=60s
```

Expected results. The gated Pod has no assignment, adding the second gate is refused with the expected message, and removing the first lets the Pod bind to a worker.

### Drill 3: Measure topology skew

Give each worker a synthetic zone under a lab-specific key. Predict the assignment counts for three matching replicas. Compute the difference from `.spec.nodeName` instead of judging a sorted table by eye.

```bash
schedlab_observed=true
schedlab label node "$SCHEDLAB_A" scheduling-lab.example/zone=zone-a &&
  schedlab label node "$SCHEDLAB_B" scheduling-lab.example/zone=zone-b &&
  schedlab apply -f - <<EOF &&
apiVersion: apps/v1
kind: Deployment
metadata:
  name: spread-web
spec:
  replicas: 3
  selector:
    matchLabels:
      app: spread-web
  template:
    metadata:
      labels:
        app: spread-web
    spec:
      topologySpreadConstraints:
      - maxSkew: 1
        minDomains: 2
        topologyKey: scheduling-lab.example/zone
        whenUnsatisfiable: DoNotSchedule
        nodeTaintsPolicy: Honor
        labelSelector:
          matchLabels:
            app: spread-web
      containers:
      - name: web
        image: $SCHEDLAB_NGINX
EOF
  schedlab rollout status deployment/spread-web --timeout=120s &&
  schedlab_placed=$(schedlab get pods -l app=spread-web \
    -o jsonpath='{range .items[*]}{.spec.nodeName}{"\n"}{end}') &&
  schedlab_counts=$(awk -v a="$SCHEDLAB_A" -v b="$SCHEDLAB_B" '
    $0 == a { first++; next }
    $0 == b { second++; next }
    { other++ }
    END {
      skew = first > second ? first - second : second - first
      printf "%d/%d/%d", first + second, other, skew
    }
  ' <<<"$schedlab_placed") &&
  schedlab_expect 'worker assignments, other assignments and skew' '3/0/1' "$schedlab_counts" ||
  schedlab_observed=false
schedlab_restored=true
schedlab delete deployment spread-web --ignore-not-found --timeout=60s || schedlab_restored=false
schedlab label node "$SCHEDLAB_A" "$SCHEDLAB_B" scheduling-lab.example/zone- &&
  schedlab_labels=$(schedlab get nodes "$SCHEDLAB_A" "$SCHEDLAB_B" \
    -o jsonpath='{range .items[*]}{.metadata.labels.scheduling-lab\.example/zone}{end}') &&
  schedlab_expect 'restored worker zone labels' '' "$schedlab_labels" || schedlab_restored=false
schedlab_expect 'worker zone restore passed' true "$schedlab_restored" &&
  schedlab_expect 'spread observation passed' true "$schedlab_observed"
```

Expected results. The two workers hold two and one replicas, in either order. The check compares three worker assignments, zero other assignments and a skew of one. The final checks confirm that both zone labels were removed.

### Learner check

1. What changes if the tolerating Pod in Part B has no pool selector?

<details>
<summary>Check the pool prediction</summary>

The toleration lets the Pod pass worker B's reservation taint. Worker A can also take the Pod because the pool selector no longer excludes it. The scheduler can choose either eligible worker.

</details>

2. What changes if all three web Pods in Part C use preferred anti-affinity?

<details>
<summary>Check the anti-affinity prediction</summary>

The third Pod can share a worker if the other filters pass. A preference affects scoring. Changing only the incoming Pod's rule would still leave the required anti-affinity of the existing replicas in force.

</details>

3. How many Pods in Drill 3 can bind if only one zone is eligible and `minDomains` stays at two?

<details>
<summary>Check the skew prediction</summary>

The global minimum is zero because one eligible zone is fewer than two. The first Pod can bind if the other filters pass. The second and third stay Pending because the next placement would raise the only zone's count to two, above `maxSkew: 1`.

</details>

### Transfer challenge: Reserve one worker for an overnight import

Hypothetical scenario: Worker B belongs to a storage team. An import Pod must run there, while two replicas of a customer-facing service must remain assignable when only worker A is available. Prefer to spread the service replicas if more eligible workers become available later.

Choose the labels, taint and placement rules. Write the manifests and use `schedlab` to apply them in this run's cluster. Before submitting them, predict the import's node assignment, the service's assignments, and what the import would do if you removed its toleration before recreating it.

Compare your predictions with `.spec.nodeName` for all three Pods. Recreate the import without its toleration and inspect its `PodScheduled` condition and scheduling event. Explain which decision filters out a node and which influences the order of eligible nodes. Remove your added resources, labels and taint, then verify their absence through `schedlab` before running Cleanup.

<details>
<summary>If the import stays Pending or the service loses a replica</summary>

Start with the intersection of nodes allowed by the Pod's rules. If the event reports an untolerated taint, compare its key, value and effect with the toleration as in Part B. If a separation rule blocks the second service replica, review the anti-affinity comparison in the Learner check and `DoNotSchedule` versus `ScheduleAnyway` under Topology Spread Constraints.

</details>

This optional challenge uses your own manifests. The hosted run covered the supplied command blocks.

### Cleanup

Remove only this run's cluster and private files. Cleanup derives the cluster name from the run directory and compares Docker's current daemon ID with Setup's record before it lists or deletes anything. Before removing local files, it lists the current kind clusters. If it deletes this run's cluster, it lists them again to confirm deletion. A recorded name clash leaves the existing cluster alone.

```bash
schedlab_cleanup() {
  local clusters cluster daemon recorded create_result extra removed_dir
  [[ ${SCHEDLAB_DIR:-} =~ ^/tmp/cka-schedlab\.[A-Za-z0-9]{8}$ && -d $SCHEDLAB_DIR && -n ${SCHEDLAB_DOCKER_ID:-} ]] || {
    echo 'Expected this lab run directory and its recorded daemon ID. Nothing removed.' >&2; return 1;
  }
  cluster=cka-schedlab-$(printf %s "${SCHEDLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  if [[ -L $SCHEDLAB_DIR || ! -O $SCHEDLAB_DIR ]]; then
    echo 'The lab directory must belong to this user and must not be a symlink.' >&2; return 1
  fi
  if [[ -n ${SCHEDLAB_CLUSTER:-} && $SCHEDLAB_CLUSTER != "$cluster" ]]; then
    echo "SCHEDLAB_CLUSTER does not match $cluster derived from this run directory." >&2; return 1
  fi
  if ! recorded=$(<"$SCHEDLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$SCHEDLAB_DOCKER_ID" ]]; then
    echo 'The daemon record is missing or differs from SCHEDLAB_DOCKER_ID. Nothing removed.' >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded). Switch back to it." >&2; return 1
  fi
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters. Kept $SCHEDLAB_DIR." >&2; return 1
  fi
  if grep -qx -- "$cluster" <<<"$clusters"; then
    if ! create_result=$(<"$SCHEDLAB_DIR/kind-create.log") || [[ -z $create_result ]]; then
      echo 'The cluster is listed but its create result is unavailable. Nothing removed.' >&2; return 1
    fi
    if [[ $create_result == *'node(s) already exist for a cluster with the name'* ]]; then
      printf 'Left the existing cluster %s alone.\n' "$cluster"
    else
      KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$cluster" --kubeconfig "$SCHEDLAB_DIR/kubeconfig" || return
      if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
        echo "Cannot confirm deletion. Kept $SCHEDLAB_DIR." >&2; return 1
      fi
      if grep -qx -- "$cluster" <<<"$clusters"; then
        echo "kind still lists $cluster. Kept $SCHEDLAB_DIR." >&2; return 1
      fi
    fi
  fi
  if ! extra=$(find "$SCHEDLAB_DIR" -mindepth 1 -maxdepth 1 \
      ! -name docker-id ! -name kind-config.yaml ! -name kind-create.log ! -name cache \
      ! -name kubeconfig ! -name kubeconfig.lock -print -quit) || [[ -n $extra ]]; then
    echo "The run directory has unexpected files (${extra:-unreadable}). Move your files out and retry." >&2; return 1
  fi
  rm -rf -- "$SCHEDLAB_DIR/cache" &&
    rm -f -- "$SCHEDLAB_DIR/kubeconfig" "$SCHEDLAB_DIR/kubeconfig.lock" "$SCHEDLAB_DIR/kind-config.yaml" || return
  if [[ -e $SCHEDLAB_DIR/kind-create.log ]]; then
    create_result=$(<"$SCHEDLAB_DIR/kind-create.log") || return
  fi
  removed_dir=$SCHEDLAB_DIR
  rm -f -- "$SCHEDLAB_DIR/kind-create.log" &&
    rm -f -- "$SCHEDLAB_DIR/docker-id" && rmdir -- "$SCHEDLAB_DIR" &&
    unset SCHEDLAB_CREATED SCHEDLAB_CLUSTER SCHEDLAB_DOCKER_ID SCHEDLAB_NGINX SCHEDLAB_A SCHEDLAB_B &&
    unset SCHEDLAB_DIR ||
    { mkdir -p -- "$SCHEDLAB_DIR" && printf '%s\n' "$recorded" > "$SCHEDLAB_DIR/docker-id" &&
      if [[ ${create_result+x} ]]; then printf '%s\n' "$create_result" > "$SCHEDLAB_DIR/kind-create.log"; fi
      return 1; }
  unset schedlab_client schedlab_cgroup schedlab_server schedlab_workers schedlab_worker_count schedlab_create_error \
    schedlab_daemon schedlab_clusters schedlab_node schedlab_label schedlab_taint schedlab_placed \
    schedlab_observed schedlab_restored schedlab_expected schedlab_host schedlab_labels schedlab_counts
  unset -f schedlab schedlab_must_fail schedlab_expect schedlab_pending
  printf 'Removed the lab files in %s.\n' "$removed_dir"
}
if ! schedlab_cleanup; then
  echo 'Fix the cause above and run the Cleanup block again.' >&2
  false
fi
```

Expected result. kind deletes this run's cluster, its name is absent from the cluster list, and Cleanup prints `Removed the lab files in /tmp/cka-schedlab.<suffix>.` If kind reports `failed to update kubeconfig`, remove this run's kubeconfig and its lock with `rm -f -- "$SCHEDLAB_DIR/kubeconfig" "$SCHEDLAB_DIR/kubeconfig.lock"`, then run Cleanup again. If Docker reports a different daemon, switch back to the daemon whose ID Setup printed. If Cleanup stops for any other reason, fix the cause it reports and run the block again. Leave the run directory in place for recovery.

If you lose the Bash session, take the `SCHEDLAB_DIR=...` value from Setup. If needed, `ls -d /tmp/cka-schedlab.*` lists candidate directories. Leave a directory alone if it has no daemon record or you cannot identify it as the run you created. Recover the ID with `SCHEDLAB_DOCKER_ID=$(<"$SCHEDLAB_DIR/docker-id")`, leave `SCHEDLAB_CLUSTER` unset, and run Cleanup. It derives the cluster name and, if deletion is needed, runs `KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$cluster" --kubeconfig "$SCHEDLAB_DIR/kubeconfig"`. It can finish a run whose cluster is already gone.

## Sources

The version snapshot above gives the cluster version and example image tags.

- [Linux Foundation exam environment](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks#what-application-version-is-running-in-the-exam-environment) confirms the exam pin. [CKA domains and competencies](https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/#domains-and-competencies) lists Pod admission and scheduling. Read the [CNCF CKA curriculum PDF](https://github.com/cncf/curriculum/blob/master/CKA_Curriculum_v1.37.pdf) for the full blueprint.
- [Assigning Pods to Nodes](https://kubernetes.io/docs/concepts/scheduling-eviction/assign-pod-node/) covers selectors and affinity. [Well-known labels](https://kubernetes.io/docs/reference/labels-annotations-taints/) identifies the OS, hostname and zone keys.
- [Taints and Tolerations](https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/) covers matching and eviction. [DefaultTolerationSeconds admission source](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/plugin/pkg/admission/defaulttolerationseconds/admission.go) establishes the two 300-second defaults. [DaemonSet behavior](https://kubernetes.io/docs/concepts/workloads/controllers/daemonset/#taints-and-tolerations) gives the controller's tolerations.
- [Pod Topology Spread Constraints](https://kubernetes.io/docs/concepts/scheduling-eviction/topology-spread-constraints/) defines skew and the inclusion policies. [SIG Scheduling's topology spread history](https://kubernetes.io/blog/2023/04/17/fine-grained-pod-topology-spread-features-beta/) records when the base feature reached general availability. [Pod Scheduling Readiness](https://kubernetes.io/docs/concepts/scheduling-eviction/pod-scheduling-readiness/) covers adding and removing gates. [Tagged feature gates](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/pkg/features/kube_features.go) settle the feature states and defaults in the snapshot.
- [Kubernetes Scheduler](https://kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/) explains filtering and scoring. [Scheduler fit error](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/pkg/scheduler/framework/types.go), [schedule failure handling](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/pkg/scheduler/schedule_one.go) and [the taint filter](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/pkg/scheduler/framework/plugins/tainttoleration/taint_toleration.go) show the event and condition messages. [Pod lifecycle](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/) explains the Pending phase.
- [Kubernetes 1.35 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md), [1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) and [1.37 changelog](https://github.com/kubernetes/kubernetes/blob/v1.37.0/CHANGELOG/CHANGELOG-1.37.md) track release changes, including the removal of taint keys and values from scheduling failures. <!-- exam-version-literal: historical 1.35 1.36 1.37 -->
- [Kind release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) publish the node image digest, [kind configuration](https://kind.sigs.k8s.io/docs/user/configuration/#nodes) documents the multi-node layout, and [kind create](https://raw.githubusercontent.com/kubernetes-sigs/kind/v0.33.0/pkg/cluster/internal/create/create.go) and [delete](https://raw.githubusercontent.com/kubernetes-sigs/kind/v0.33.0/pkg/cluster/internal/delete/delete.go) explain failure handling. [kubeadm's implementation details](https://kubernetes.io/docs/reference/setup-tools/kubeadm/implementation-details/#mark-the-node-as-control-plane) give the control-plane taint.
- [Kubernetes version skew](https://kubernetes.io/releases/version-skew-policy/#kubectl) gives the client window. The [kubectl label](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_label/), [taint](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_taint/) and [wait](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_wait/) references describe the exercise commands.
- [Official nginx tag metadata](https://hub.docker.com/v2/repositories/library/nginx/tags/1.30.8) gives the image pin and [nginx downloads](https://nginx.org/en/download.html) identifies the stable release. [Schedule GPUs](https://kubernetes.io/docs/tasks/manage-gpus/scheduling-gpus/) covers requesting devices, and [NVIDIA's CUDA image](https://hub.docker.com/r/nvidia/cuda/) lists the supported example tag.

## Next Module

[Module 2.7: ConfigMaps & Secrets](../module-2.7-configmaps-secrets/) covers application configuration.
