---
revision_pending: false
title: "Module 1.4: Deployments - Managing Applications"
slug: prerequisites/kubernetes-basics/module-1.4-deployments
sidebar:
  order: 5
lab:
  id: "prereq-k8s-1.4-deployments"
  url: "https://killercoda.com/kubedojo/scenario/prereq-k8s-1.4-deployments"
  duration: "30 min subset"
  difficulty: "beginner"
  environment: "kubernetes"
---
> **Complexity**: `[MEDIUM]` - Core workload management.
>
> **Time to Complete**: 75–105 minutes (reading, quiz and local exercise).
>
> **Prerequisites**: Complete [Module 1.3: Pods](../module-1.3-pods/) and use Kubernetes 1.35 or newer when following the concepts on another cluster. For the exercise, bring Bash 4 or newer, kind, kubectl and a local Docker Engine under your control, with access to pull the lab images.

---

## What You'll Be Able to Do

After completing this module, you will be able to:

- **Implement** Deployments imperatively and declaratively while preserving selector and template alignment.
- **Scale** a Deployment and diagnose how ReplicaSets create, replace, and balance Pods underneath it.
- **Evaluate** rolling update settings, rollback behavior, and rollout progress when a release becomes unhealthy.
- **Debug** Deployment failures caused by label mismatches, image errors, capacity pressure, and direct edits to managed ReplicaSets.

## Why This Module Matters

**Hypothetical scenario.** A checkout team starts its web process in a standalone Pod. Someone deletes the Pod while troubleshooting. No replica controller requests a replacement, so the team has to create another Pod. A container crash is different. With `restartPolicy: Always`, kubelet restarts the container inside its existing Pod.

A Deployment records the desired replica count, Pod template, selector and update strategy. A ReplicaSet requests replacements when Pods are deleted. The scheduler still needs a suitable node, and the replacement still has to become ready. For the checkout team, these are distinct questions: did Kubernetes request more Pods, can they start, and are they ready to receive traffic?

## Deployment Architecture

The Deployment controller reconciles the Deployment's current specification and the ReplicaSets it manages. A ReplicaSet reconciles a replica count against its current Pods, creating or deleting Pods as needed. Each child records its controller owner in `metadata.ownerReferences`. The owner UID identifies a particular object. Labels alone do not prove which controller owns a Pod.

| Object | What it controls or records | What to read first |
|---|---|---|
| Deployment | Desired replicas, rollout strategy and Pod template | Conditions and updated versus available counts |
| ReplicaSet | Replica count for one template | Desired and ready counts for each revision |
| Pod | Status of one instance | Scheduling, container state, readiness and Events |

The controller adds a `pod-template-hash` label to separate ReplicaSets for different templates. A template change can create a ReplicaSet or reuse one with a matching template. Old ReplicaSets that scale to zero can retain the template for a later rollback. The Deployment's history limit controls how many old ReplicaSets it retains after cleanup.

**Pause and predict.** Two Pods from a five-replica Deployment are deleted. Which object requests their replacements? If the new Pods exist but are unready, where will you look next?

<details>
<summary>Check the controller and the next observation</summary>

The active ReplicaSet requests replacements to restore its desired count. **Lesson advice.** Inspect a replacement Pod's status and Events. They can identify an image pull failure or a failed readiness probe even when the ReplicaSet already has five Pods.

</details>

## Creating Deployments

Imperative creation specifies the operation and arguments. Declarative creation gives Kubernetes a manifest that records desired state. The exercise uses both: first create a trial Deployment with `kubectl create deployment`, then build the checkout Deployment from a manifest with `kubectl apply`. A client dry run with `--dry-run=client -o yaml` prints the generated object without submitting it for creation.

In the exercise, the Deployment selector matches `app: web` and the Pod template carries `app: web`. The Deployment object's own labels are a separate field. Kubernetes rejects a selector that does not match the template labels. In `apps/v1`, the selector is immutable after creation.

This excerpt shows the two parts of the manifest that have to agree. The full template in the exercise adds the Pod spec beneath the template metadata.

```yaml
spec:
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
```

A Pod template includes both metadata and a Pod spec. The spec names the containers, images, resource requests and probes. A CPU or memory request contributes to scheduling decisions. A readiness probe contributes to whether the Pod is ready. During a rollout, a replacement can sit Pending if there is no suitable node for its requests, or start and stay unready if its readiness check fails.

## Scaling and self-healing

Scaling changes the replica count. In a steady Deployment with one active ReplicaSet, increasing the count from one to three asks that ReplicaSet for two additional Pods from the same template. Deleting one of the three Pods exercises the same count logic. A controller asks for a replacement when the old Pod no longer counts toward desired replicas. The scheduler then needs capacity to place it.

Scaling alone does not produce a new template revision. During an active rolling update with multiple active ReplicaSets, the Deployment can distribute a replica-count change across those ReplicaSets. A change to an owned ReplicaSet's replica count can be reconciled by the Deployment. Editing the ReplicaSet's template leaves existing Pods unchanged. The Deployment can select or create a ReplicaSet that matches its own template.

**Lesson advice.** Inspect the child to find a symptom. Change the Deployment to make the durable repair. If a HorizontalPodAutoscaler controls the replica count, account for it before changing the count in Git. Applying a manifest with its own replica count can overwrite the count set by the autoscaler.

## Rolling Updates and Rollbacks

A Pod template change starts a rollout. With `RollingUpdate`, the Deployment can increase the new ReplicaSet while reducing the old one. A new Pod must be ready for `minReadySeconds` before it counts as available. When that field is zero, a ready Pod can count immediately.

| Setting | Meaning during a rolling update | Default and rounding |
|---|---|---|
| `maxSurge` | Extra replicas the controller may request above desired | 25%, rounded up |
| `maxUnavailable` | Desired replicas the rollout can allow to be unavailable | 25%, rounded down |

For example, with 10 desired replicas, `maxSurge: 3` and `maxUnavailable: 2`, the controller can target up to 13 replicas and at least 8 available during the rollout. It can first request three new replicas. After two old replicas scale down, a later reconciliation can target eight old and five new replicas within the same ceiling. Terminating Pods may still use resources beyond that calculation. Unrelated failures can take actual availability below the rollout target.

**Pause and predict.** A healthy three-replica Deployment uses `maxSurge: 1` and `maxUnavailable: 0`. The new ReplicaSet's first Pod stays unready. What would you expect to see in the two ReplicaSets if nothing else fails?

<details>
<summary>Check the two replica counts</summary>

Expect the old ReplicaSet to keep its three available Pods, with one new Pod using the surge allowance. The controller cannot give up an available old replica within this rollout budget until the new replica becomes available.

</details>

An accepted `kubectl apply` request does not establish that the rollout finished. `kubectl rollout status` waits for the rollout and accepts a client-side timeout. Separately, when progress stops for the configured deadline, the Deployment reports `Progressing=False` with reason `ProgressDeadlineExceeded`. Kubernetes reports the condition without undoing the release.

`kubectl rollout history` shows retained revisions. `kubectl rollout undo` restores a previous Pod template. Use `--to-revision` to select an available revision explicitly. The restored template gets a new revision number and the current replica count stays in the Deployment. An image digest fixes the image identity referenced by that template. A moving tag or an external configuration change can leave you with different application behavior even after the template is restored.

## Worked example: reading a stuck rollout

**Hypothetical scenario.** The checkout Deployment uses the same three-replica rollout budget as the prediction above. The release updated its image. The API accepted the change, but rollout status has reported a progress deadline.

| Illustrative read | Relevant result | Next question |
|---|---|---|
| `kubectl describe deployment web` | `Available: 3`, `Updated: 1`, progress deadline exceeded | Which ReplicaSet owns the updated Pod? |
| `kubectl get rs -l app=web` | Old ReplicaSet has three ready Pods. The new ReplicaSet has one Pod and zero ready. | Did that Pod schedule? |
| `kubectl describe pod web-new` | Node assigned. Events show an image pull failure. | Is the reference wrong, or is registry access failing? |

**Lesson advice.** For a Pod with no assigned node and a `FailedScheduling` Event, read the scheduler's reason and compare its requests with available capacity. For a Pod that has started its container but stays unready, inspect the readiness probe and the application. The rollout condition narrows the search to progress. Pod evidence narrows it to a cause.

**Lesson advice.** When the new revision cannot pull an image and the previous revision is viable, choose between correcting the image and undoing the change. Verify the resulting image and available replicas after either action. Also check the application itself before declaring the release healthy. Rollout status measures the controller's progress.

## Did You Know?

Kubernetes includes the template hash in the ReplicaSet name for a Deployment. **Lesson advice.** Use `ownerReferences` to confirm ownership when similar names or labels appear in the same namespace.

A Deployment can recreate a deleted ReplicaSet. Cascade deletion can also remove the ReplicaSet's Pods through their owner references. That can disrupt more replicas than deleting one Pod.

## Common Mistakes and Deployment Patterns

Each row is lesson advice for a workload decision. Use the conditions in the first column to decide which action fits.

| Situation | Prefer | Why |
|---|---|---|
| Interchangeable web replicas, compatible versions and spare capacity | RollingUpdate with a small surge and zero unavailable | The new Pod can become available before old capacity is removed. Check scheduling headroom for the new Pod. |
| Compatible versions, scarce headroom and tolerable unavailability | RollingUpdate with zero surge and a positive unavailable allowance | The controller can remove an old replica to make room. Serving capacity may dip. |
| Old and new versions cannot run together during an upgrade | Recreate, or make the versions compatible | Recreate terminates old Pods before creating the new revision's Pods during an upgrade. Plan for downtime and enforce exclusive access separately. |
| A selector must change after creation | A new Deployment with a distinct selector and a planned traffic switch | The selector is immutable. Overlapping selectors can cause controllers to fight over matching Pods. |

**Lesson advice.** Avoid changing a ReplicaSet as a release repair, applying the same broken image repeatedly, or relying on a floating tag to reproduce a rollback. Use the Deployment manifest, inspect the failing Pod's Events and record a fixed image identity.

## Quiz

<details><summary>A trial Deployment worked. How would you make the configuration reviewable and repeatable?</summary>

**Lesson advice.** Generate a starter object with a client dry run, then review the manifest before applying it. Compare the selector with the template labels. The dry run prints an object, the apply records desired state, and rollout status checks the resulting progress.

</details>

<details><summary>A teammate changes an owned ReplicaSet from three replicas to one. The Deployment still requests three. Why might the count return to three?</summary>

The ReplicaSet is a child that the Deployment controls. The Deployment reconciles the intended count through its ReplicaSets. A change to the Deployment's count is the durable input for scaling this workload.

</details>

<details><summary>A ten-replica Deployment uses 100% surge and zero unavailable. New Pods are Pending in a full cluster. Which evidence would change your rollout plan?</summary>

**Lesson advice.** Check Pod Events for scheduling failures and compare the new Pods' requests with node capacity. This strategy can ask for ten extra replicas while keeping old ones. If the scheduler cannot place even the first replacement, a smaller positive surge alone may not resolve the stall. Free capacity or allow planned unavailability if the application can tolerate it.

</details>

<details><summary>The Deployment selector uses <code>app: frontend</code> and the Pod template uses <code>app: backend</code>. What happens at apply?</summary>

The API rejects the manifest because the selector fails to match the template labels. **Lesson advice.** Fix the template and selector together before creation. If a live Deployment needs a different selector, plan a replacement with distinct matching labels.

</details>

## Hands-On Exercise

**Hypothetical scenario.** You own a small checkout web Deployment. Create the first release, exercise recovery from a deleted Pod and diagnose a bad image before undoing the release. Use the private kind cluster for every command below. The optional browser scenario linked above has its own instructions and covers create, scale, update and rollback.

### Setup

Use one dedicated Bash terminal. Run the blocks in order and keep the terminal open for cleanup. If a command fails unexpectedly, stop and read its error before continuing. Use a Docker context with a local Unix socket and leave `DOCKER_HOST` unset for this lab.

**Tool and image snapshot, December 2026.** The lab uses kind v0.33.0 and the Kubernetes v1.37.0 kind image pinned below. Use a v1.37 kubectl client for this exercise. Kubernetes supports kubectl within one minor version of the API server. Verify the tool and image pins before reusing this setup.

The setup prints the new cluster name and workspace and saves the Docker daemon and node IDs for cleanup. The `dlab` helper sends kubectl requests through this cluster's private kubeconfig and explicit context. A default context from other work is outside this lab's requests.

<details>
<summary>Setup commands</summary>

```bash
dlab_check_docker_endpoint() {
  local endpoint
  [[ ! ${DOCKER_HOST+x} ]] || { echo 'Unset DOCKER_HOST before using this lab.' >&2; return 1; }
  endpoint=$(docker context inspect --format '{{.Endpoints.docker.Host}}') || return 1
  [[ $endpoint == unix://* ]] || { echo 'Select a local Unix-socket Docker context.' >&2; return 1; }
}

dlab_setup() {
  [[ -z ${DLAB_DIR:-} ]] || { echo 'Use Cleanup before repeating Setup.' >&2; return 1; }
  dlab_check_docker_endpoint || return 1
  DLAB_DOCKER_ID=$(docker info --format '{{.ID}}') && [[ -n $DLAB_DOCKER_ID ]] || return 1
  DLAB_DIR=$(mktemp -d "${TMPDIR:-/tmp}/kb-deploy.XXXXXXXX") || return 1
  local suffix=${DLAB_DIR##*.} clusters
  DLAB_CLUSTER=kb-deploy-${suffix,,}
  DLAB_CONFIG=$DLAB_DIR/kubeconfig
  DLAB_IMAGE=nginx:1.30.8@sha256:755983e0e0e568e4c86297cc91485d7a6f9fb73e42d8a19cdba3eac9e8b8cfc9
  printf 'Lab cluster: %s\nLab workspace: %s\n' "$DLAB_CLUSTER" "$DLAB_DIR"
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$DLAB_CLUSTER" <<<"$clusters"; then
    echo 'Cluster name in use. Stop here.' >&2
    return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$DLAB_CLUSTER" \
    --kubeconfig "$DLAB_CONFIG" --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 || return 1
  DLAB_NODE=$(docker inspect --type container --format '{{.Id}}' "$DLAB_CLUSTER-control-plane") || return 1
  [[ $DLAB_NODE =~ ^[0-9a-f]{64}$ ]]
}

dlab() {
  [[ -n ${DLAB_NODE:-} && -s $DLAB_CONFIG ]] || { echo 'Complete Setup first.' >&2; return 1; }
  command kubectl --kubeconfig "$DLAB_CONFIG" --context "kind-$DLAB_CLUSTER" --namespace deploy-lab "$@"
}

dlab_setup
kind version
dlab version
dlab create namespace deploy-lab
```

</details>

Find the server and client versions in the result. Expect the server to match the snapshot. **Lesson advice.** If the Docker check fails, check the selected context and endpoint. If Setup stops and you have no recorded node ID, keep any names that Setup printed. Ask the Docker endpoint owner to identify any remaining cluster before deletion.

### Task 1. Create a baseline

Use imperative creation for a trial object with zero replicas. Then create `web` from a declarative manifest with one replica and a matching selector. Before opening the commands, predict which Deployment should have a Pod and identify the two places the manifest sets `app: web`. Predict what a server-side dry run will report if only the template label changes.

<details>
<summary>Hint for the selector</summary>

**Lesson advice.** Match the selector against the Pod template's labels. The label on the Deployment itself can help you list Deployments but does not satisfy this validation.

</details>

<details>
<summary>Creation and baseline checks</summary>

```bash
dlab create deployment trial --image="$DLAB_IMAGE" --replicas=0 --dry-run=client -o yaml
dlab create deployment trial --image="$DLAB_IMAGE" --replicas=0
dlab get deployment trial
dlab delete deployment trial --wait=true --timeout=60s
cat > "$DLAB_DIR/web.yaml" <<YAML
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 1
  revisionHistoryLimit: 2
  progressDeadlineSeconds: 45
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
      - name: nginx
        image: $DLAB_IMAGE
        resources:
          requests:
            cpu: 50m
            memory: 32Mi
        readinessProbe:
          httpGet:
            path: /
            port: 80
YAML
sed 's/^        app: web$/        app: different/' "$DLAB_DIR/web.yaml" |
  dlab apply --dry-run=server -f -
dlab apply -f "$DLAB_DIR/web.yaml"
dlab rollout status deployment/web --timeout=120s
dlab get deploy,rs,pods -o wide
```

</details>

The preview through the API is expected to reject the mismatched selector. The saved file still matches, so its apply can succeed. Check that the trial reported zero desired replicas and that `web` reports `1/1` Ready. **Lesson advice.** If the saved file also fails validation, compare the two `app` values before retrying. If apply succeeds but rollout status fails, describe the Pod and read its Events.

### Task 2. Scale and replace one Pod

Scale to three. Record the ReplicaSet name and show that the Pods refer to it. Delete one Pod and find a Pod name that was absent before the deletion. Then try changing the ReplicaSet's count directly. Predict which count will win, and explain what should stay the same through both changes.

<details>
<summary>Hint for following the same ReplicaSet</summary>

**Lesson advice.** Compare controller owners before and after the delete. A new Pod name by itself does not tell you whether the controller was replacing a replica or starting a new revision.

</details>

<details>
<summary>Scale, compare owners and wait for a replacement</summary>

```bash
dlab scale deployment web --replicas=3
dlab rollout status deployment/web --timeout=120s
DLAB_RS=$(dlab get rs -l app=web -o jsonpath='{.items[0].metadata.name}')
dlab get rs "$DLAB_RS" -o jsonpath='{.metadata.ownerReferences[0].name}{"\n"}'
dlab get pods -l app=web -o custom-columns='POD:.metadata.name,OWNER:.metadata.ownerReferences[0].name'
DLAB_BEFORE=$(dlab get pods -l app=web -o jsonpath='{.items[*].metadata.name}')
read -r DLAB_DELETED _ <<<"$DLAB_BEFORE"
[[ -n $DLAB_DELETED ]] && dlab delete pod "$DLAB_DELETED" --wait=true --timeout=90s

dlab_find_replacement() {
  local attempt current pod
  for ((attempt=0; attempt<30; attempt++)); do
    current=$(dlab get pods -l app=web --request-timeout=5s -o jsonpath='{.items[*].metadata.name}') || return 1
    for pod in $current; do
      if [[ " $DLAB_BEFORE " != *" $pod "* ]]; then
        printf '%s\n' "$pod"
        return
      fi
    done
    sleep 2
  done
  echo 'No replacement Pod appeared before the wait ended.' >&2
  return 1
}

DLAB_REPLACEMENT=$(dlab_find_replacement) &&
  dlab wait --for=condition=Ready "pod/$DLAB_REPLACEMENT" --timeout=120s
dlab get pod "$DLAB_REPLACEMENT" -o jsonpath='{.metadata.ownerReferences[0].name}{"\n"}'
dlab get deployment web -o wide
```

</details>

Record the replacement Pod's owner and the ready count before the next change. The direct scale-down can remove the Pod you just inspected.

<details>
<summary>Check reconciliation after a direct ReplicaSet edit</summary>

```bash
dlab scale rs "$DLAB_RS" --current-replicas=3 --replicas=2
dlab wait --for=jsonpath='{.spec.replicas}'=3 "rs/$DLAB_RS" --timeout=90s
dlab rollout status deployment/web --timeout=120s
```

</details>

Check for `3/3` Ready after the direct edit. The ReplicaSet's requested count returns to three because the Deployment still requests three. **Lesson advice.** If a replacement exists and does not become ready, describe it. A scheduling Event and a readiness Event call for different fixes.

### Task 3. Diagnose a failed revision

Introduce the bad image. Predict the old and new ReplicaSet counts using the strategy in the manifest. Then gather enough evidence to distinguish a pull failure from a shortage of capacity. Record the failing image and the first actionable Event before making another change.

<details>
<summary>Hint for a progress failure</summary>

**Lesson advice.** Use the Deployment to establish that progress stalled, then follow the new ReplicaSet to its Pod. A node assignment and an image pull Event make a different case from a Pod with a `FailedScheduling` Event.

</details>

<details>
<summary>Trigger and inspect the failed release</summary>

```bash
DLAB_BAD_IMAGE=registry.invalid/nginx:broken
dlab set image deployment/web "nginx=$DLAB_BAD_IMAGE"
dlab rollout status deployment/web --timeout=120s
dlab get deployment web -o jsonpath='{.status.conditions[?(@.type=="Progressing")].reason}{"\n"}'
dlab get rs -l app=web -o custom-columns='RS:.metadata.name,DESIRED:.spec.replicas,READY:.status.readyReplicas,IMAGE:.spec.template.spec.containers[0].image'
DLAB_BAD_POD=$(dlab get pods -l app=web \
  -o "jsonpath={.items[?(@.spec.containers[0].image==\"$DLAB_BAD_IMAGE\")].metadata.name}")
[[ -n $DLAB_BAD_POD ]] && dlab describe pod "$DLAB_BAD_POD"
DLAB_BAD_RS=$(dlab get pod "$DLAB_BAD_POD" -o jsonpath='{.metadata.ownerReferences[0].name}')
```

</details>

The `rollout status` command is expected to fail with an exceeded progress deadline. The Deployment condition should show `ProgressDeadlineExceeded`. Check the image pull error in the new Pod's Events or container status and compare the old and new ready counts. The exercise uses a reserved `.invalid` registry name to provoke a pull failure. **Lesson advice.** If rollout status instead reports an API or authentication error, stop at that error. If the new Pod has no node assigned, investigate scheduling before attributing the stall to pulling its image.

### Task 4. Undo and check recovery

Use the retained baseline revision to recover. Before running the commands, predict whether the rollback should change the replica count. After it finishes, verify both the restored image and available replicas.

<details>
<summary>Hint for the scope of undo</summary>

**Lesson advice.** Use history to see which templates are available. Compare the template image and the replica count as separate checks.

</details>

<details>
<summary>Roll back and check the result</summary>

```bash
dlab rollout history deployment/web
dlab rollout undo deployment/web
dlab rollout status deployment/web --timeout=120s
dlab get deployment web -o wide
dlab get rs "$DLAB_BAD_RS"
dlab rollout history deployment/web
```

</details>

Expect the image from Setup and `3/3` Ready. The scale from Task 2 stays in effect. Check that the failed ReplicaSet has a desired count of zero and that history lists a new revision for the restored template. **Lesson advice.** If history has no usable revision, recover from a known-good manifest and verify the resulting rollout. If the template returns but capacity does not, inspect the replacement Pods.

### Cleanup

Remove only the cluster made in Setup. This block works in the same terminal after an interruption if Setup recorded the node ID. It checks the original Docker daemon, the live cluster name and the node ID before deleting. If the cluster is already absent, it can finish removing the known workspace files. Failed checks leave the workspace for inspection.

<details>
<summary>Cleanup and absence checks</summary>

```bash
dlab_cleanup() {
  local clusters node file
  [[ -n ${DLAB_NODE:-} ]] || { echo 'No recorded lab node ID. Stop here.' >&2; return 1; }
  dlab_check_docker_endpoint || return 1
  if [[ $(docker info --format '{{.ID}}') != "$DLAB_DOCKER_ID" ]]; then
    echo 'Docker daemon changed or could not be read.' >&2
    return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$DLAB_CLUSTER" <<<"$clusters"; then
    node=$(docker inspect --type container --format '{{.Id}}' "$DLAB_CLUSTER-control-plane") || return 1
    [[ $node == "$DLAB_NODE" ]] || { echo 'Lab node ID changed. Stop here.' >&2; return 1; }
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$DLAB_CLUSTER" --kubeconfig "$DLAB_CONFIG" || return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$DLAB_CLUSTER" <<<"$clusters"; then
    echo 'Lab cluster is still present.' >&2
    return 1
  fi
  for file in "$DLAB_CONFIG" "$DLAB_DIR/web.yaml"; do
    if [[ -e $file ]]; then
      rm -- "$file" || return 1
    fi
  done
  rmdir -- "$DLAB_DIR" || return 1
  printf 'Removed lab cluster and workspace: %s\n' "$DLAB_CLUSTER"
  unset DLAB_DIR DLAB_CONFIG DLAB_CLUSTER DLAB_NODE DLAB_DOCKER_ID
}

dlab_cleanup
```

</details>

**Lesson advice.** If the daemon or node ID differs from the one you recorded, keep the original identifiers and inspect the Docker endpoint you used for Setup. If the cluster is gone and the directory contains an extra file, inspect that file before removing it. Close the lab terminal after recording your checks.

### Transfer: choose the next check

Use the diagnosis from Task 3 in a new situation. A teammate can reproduce a checkout failure after rollout status succeeded. All three new Pods report Ready. The old ReplicaSet is at zero. What evidence would you collect before choosing to change the rollout budget or undo?

<details>
<summary>Compare rollout completion and application evidence</summary>

**Lesson advice.** Reproduce the failing request, examine application logs and check that the readiness probe exercises a relevant condition. A completed rollout with Ready Pods leaves application behavior to verify. A larger surge does not explain the failing request. Use the symptom and evidence from the previous release to decide whether undo is appropriate.

</details>

### Success criteria

- [ ] Create the zero-replica trial imperatively and the one-replica checkout Deployment declaratively. Point to the manifest's matching selector and Pod template label.
- [ ] Scale to three. Record the deleted Pod, its replacement and their ReplicaSet.
- [ ] Identify the failing revision's image and distinguish an image pull error from a scheduling failure. Explain why the previous replicas remain.
- [ ] Undo the failed rollout, check the restored image and three Ready replicas, and verify removal of the lab cluster and workspace.

## Sources

- [Deployments and rollout behavior](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)
- [ReplicaSets](https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/) and [Pod lifecycle](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)
- [Deployment API](https://kubernetes.io/docs/reference/kubernetes-api/workload-resources/deployment-v1/) and [ReplicaSet selection in the Kubernetes controller](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/sync.go)
- [kubectl command reference](https://kubernetes.io/docs/reference/kubectl/), [rollout status](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_status/) and [rollout undo](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_undo/)
- [kind quick start](https://kind.sigs.k8s.io/docs/user/quick-start/) and [pinned kind release](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)

## Next Module

[Module 1.5: Services](../module-1.5-services/) explains how clients reach a workload as its Pods change.
