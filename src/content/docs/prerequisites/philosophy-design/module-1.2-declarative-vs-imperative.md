---
title: "Module 1.2: Declarative vs Imperative - The Philosophy"
slug: prerequisites/philosophy-design/module-1.2-declarative-vs-imperative
revision_pending: false
sidebar:
  order: 3
---

> **Complexity**: `[MEDIUM]` - Workload reconciliation, live drift and field ownership
>
> **Time to Complete**: 65–90 minutes (planning estimate for reading and practice)
>
> **Prerequisites**: [Module 1.1: Kubernetes Origins and Orchestration Tradeoffs](../module-1.1-why-kubernetes-won/), basic container and Bash familiarity, and [Module 1.2: kubectl Basics](../../kubernetes-basics/module-1.2-kubectl-basics/)
>
> **Kubernetes Version**: 1.37

---

## Learning Outcomes

After this module, you will be able to:

- **Compare** imperative and declarative approaches using concrete Kubernetes workload examples.
- **Predict** how Kubernetes reconciles a managed object after manual drift, deletion, or failure.
- **Design** a production-safe workflow that turns one-off commands into reviewed declarative manifests.
- **Diagnose** outages caused by imperative thinking, configuration drift, and multiple sources of truth.

---

## Why This Module Matters

Hypothetical scenario: an on-call engineer is investigating a checkout service that fails because its Deployment template contains an incorrect environment variable. Deleting a managed Pod leaves the template unchanged, so the replacement can start with the same bad setting.

**Lesson advice.** Inspect the owning Deployment's Pod template before repeating the deletion. Correct the setting through the team's review and apply process. Check rollout status, readiness and a representative checkout request before reporting recovery.

## The Two Approaches

An imperative operation asks the system to perform an action now. A declarative operation supplies the desired configuration. Both can act on Kubernetes API objects.

Consider a web Deployment. In a command-first workflow an operator creates it, scales it, then records what they changed. For example, `kubectl scale deployment web --replicas=3` sets the desired replica count in the live API object. This is an illustration of a live operation. The runnable exercise below provides its own cluster and helper.

With a declarative workflow, the file carries the intended replica count and Pod template. This illustrative manifest describes the same target.

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 3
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
        image: nginx
```

A Deployment spec describes the desired workload. Here it requests three Pods matching the selector and defines the template used to create them. The template labels match the selector. The manifest uses an illustrative image reference. The exercise pins its image.

The command `kubectl apply -f web-deployment.yaml` creates the object if it is absent or updates the object with the same identity. For this Deployment, the API group, resource type, namespace and name identify the target.

| Operating question | Command-first workflow | Manifest-first workflow |
|---|---|---|
| What does the operator submit? | A command to change the live replica count | A file that declares the desired count |
| Where can teammates review the intended value? | In whatever record the operator keeps | In the manifest and its committed changes |
| Who acts when a managed Pod is deleted? | The ReplicaSet controller | The same ReplicaSet controller |

**Pause and predict.** Two teams create identical Deployments. One uses imperative commands, and the other applies a manifest. Each Deployment loses a Pod. Would the method of creation alone change what the ReplicaSet does?

<details>
<summary>Check your prediction</summary>

Both Deployments are API objects. The ReplicaSet controller acts on its desired count and current Pods. A versioned manifest changes how the team records and reapplies intent. The controller can reconcile either Deployment.

</details>

## The Reconciliation Loop

A controller observes data about current state and acts to move it toward the desired state defined in the API. A Deployment manages ReplicaSets, and the ReplicaSet controller creates or removes Pods to match its desired count.

For a Deployment, `spec.replicas` records how many replicas the workload should have. `status.availableReplicas` reports how many are available. Rollout conditions in `status.conditions` record progress and availability. Those fields can describe a partial rollout while the spec stays the same.

```mermaid
flowchart LR
    Deploy["Deployment spec"] --> RS["ReplicaSet desired count"]
    RS --> Compare["Compare with active Pods"]
    Compare --> Act["Create or remove Pods"]
    Act --> Compare
```

Applying a manifest sends configuration to the API server. The stored object gives the controller a target after the command exits. If a managed Pod is deleted, the ReplicaSet controller can create a replacement. The replacement still has to schedule and become ready. If a container exits while its Pod survives, the kubelet can restart it in that same Pod according to its restart policy. Those are different recovery actions.

### Real-world analogy. The thermostat

**Lesson advice.** Use the thermostat analogy to keep the target, measurement and action separate. A room temperature setting corresponds to the desired replica count, the measured temperature to observed Pods, and switching the heater to a controller action. Limit the analogy to that feedback loop. In Kubernetes, an API request can succeed while scheduling or startup still delays availability.

**Pause and predict.** The Deployment requests three replicas and three Pods are available. You delete one managed Pod. Which desired value changes? What could prevent the replacement from becoming available?

<details>
<summary>Check the ReplicaSet's response</summary>

Deleting the Pod leaves the desired count at three. The ReplicaSet creates a replacement when it detects the shortfall. A new Pod can remain unscheduled if it cannot fit on a node, or stay unready if startup or readiness checks fail.

</details>

## Why Declarative Wins

**Lesson advice.** Use a reviewed manifest for a change that must survive a release or rebuild. Git records a committed change, and applying the file makes that configuration available to the controllers. After applying it, check the workload's status. Review, API acceptance and workload recovery each answer a different question.

### Repeating the same intent

Applying the same valid manifest to the same Deployment identity can update that Deployment again without creating a second one. This is the idempotency property used in the exercise. A request can still fail because of validation, permissions or API availability.

**Lesson advice.** After a successful submission, check the rollout and make a representative application request.

The apply command used in the lesson defaults to client-side apply. It computes a patch using the file, the live object and the last-applied configuration annotation. A manual scale can change the live count while the file retains its old value. An apply of that file can restore the declared count.

With server-side apply, the API server tracks who manages a field in `metadata.managedFields`. If a request would change a field another manager owns, the API can reject the apply with an error naming the manager and field. The owner reference linking a Pod to a ReplicaSet identifies the controlling object.

**Lesson advice.** Follow the Pod's owner references to find the workload's Pod template. For a rejected server-side apply, inspect the object's managed fields to see who manages the field.

### Recording intent and detecting drift

Drift is a difference between the recorded desired configuration and the live configuration. For example, a manual scale can leave the live replica count at five while the manifest still says three. The ReplicaSet can reconcile to the live count in the API while the file and API disagree.

A configured GitOps controller can bring API objects back toward repository configuration, according to its configuration and permissions. Kubernetes workload controllers act on the desired state stored in the API. Flux Kustomizations reconcile a source artifact with the cluster. In Argo CD, automated correction of live-only drift requires self-healing to be enabled.

**Lesson advice.** During a traffic spike, a documented live scale can give the team time to respond. Before the next release, decide which replica count the manifest should declare, review the edit and verify the resulting workload. A Git revert records a new commit that reverses a prior change. Use service-specific recovery checks before treating any reverted declaration as a safe production rollback.

## The Imperative Trap

The trap appears when a temporary command becomes an unrecorded release change. For example, a live scale sets the API's desired count. If the team later applies a file that still declares the old count, it can reverse that scale.

**Lesson advice.** Use read-only inspection for diagnosis and put a lasting change through the reviewed manifest path. A generator such as `kubectl create deployment` with `--dry-run=client -o yaml` can give you a starting file without submitting it. Review the Deployment's name, replica count and selector. Check the Pod template's labels and image before using it. In a shared workload, agree who manages each field whose value is contested.

| Situation | First move |
|---|---|
| You need to inspect a crash | **Lesson advice.** Read container logs and Pod events, then trace the owning workload. |
| A direct change restored capacity | **Lesson advice.** Record the live change and review the intended replica value before the release path applies its file again. |
| Two tools disagree about a field | **Lesson advice.** Confirm which writer should manage it before applying either value again. |

## Reading Ownership in a Declarative Failure

A Deployment manages a ReplicaSet, which owns its Pods. A Pod's owner reference lets you follow that chain. The Deployment spec holds the desired count. Its status includes observed replica counts and rollout conditions.

Consider a Deployment named `web` with a desired count of five and only two available. The same count gap can have several causes. A rollout may still be in progress. A Pod event may report a scheduling failure. A container may be waiting for an image. A running Pod may be failing readiness checks.

**Lesson advice.** Start by comparing the Deployment's desired and available counts and reading its rollout status. Then inspect a missing or unready Pod and follow the evidence.

| What you see | What to check next |
|---|---|
| A recent rollout is progressing | **Lesson advice.** Watch its status with a deadline before changing the replica count. |
| A Pod never schedules | **Lesson advice.** Read its scheduling events and compare resource requests with available capacity. |
| A Pod is waiting with `ImagePullBackOff` | **Lesson advice.** Check the image reference in the owning template and read the pull error. |
| A running Pod stays unready | **Lesson advice.** Check the readiness probe and the condition required by the application. |

For a selector-backed Service, Kubernetes uses matching Pod labels to populate EndpointSlices. These objects list backend addresses and readiness for the Service. **Lesson advice.** When a Service has no ready endpoints, check the selector, matching Pods and their readiness before recreating the Service.

A live edit inside a container can disappear when the container is replaced. A replacement gets its image and referenced configuration through its declared template. For an environment variable supplied by a ConfigMap or Secret, updating that API object does not refresh the existing container's environment.

## Did You Know?

- A Deployment can require a new Pod to stay ready for a minimum number of seconds before counting it as available. The lab uses the default of zero. A production rollout can therefore show more ready replicas than available replicas.
- In server-side apply, two field managers can share ownership when both apply the same field value. A later change to that shared value can produce a conflict.

## Common Mistakes

| Mistake | Consequence and response |
|---|---|
| Treating a manual scale as a lasting release change | The next apply of the older manifest can reverse it. **Lesson advice.** Review the intended replica count in the released file. |
| Reading submission success as workload health | Controllers reconcile after the API accepts the object. **Lesson advice.** Check rollout, availability and an application-specific request. |
| Expecting apply to remove a misspelled object name | A corrected name identifies a different object. Normal apply does not delete the old one. **Lesson advice.** Plan deliberate deletion or a configured prune workflow. |
| Treating Git, API desired state and observed state as one value | A live edit can set API intent away from Git while the controller is still reconciling. **Lesson advice.** Compare all three before choosing a correction. |

## Quiz

<details><summary>A Deployment requests three replicas. Predict how Kubernetes reconciles the workload if a node hosting two of its Pods loses power. What still has to go right?</summary>

The Deployment's desired count remains in the API. When the loss is detected and the workload needs replacements, the ReplicaSet controller creates Pods. Scheduling capacity and startup determine whether the replacements become available.

</details>

<details><summary>During a traffic spike an engineer scales a Deployment to ten. The next release applies a manifest that still declares three. Why did capacity fall?</summary>

The scale changed the live count. The release applied the older declared count to the same Deployment, so the ReplicaSet reduced the number of Pods. **Lesson advice.** Include a reviewed decision about the lasting count before the next apply.

</details>

<details><summary>A pipeline applies an unchanged valid Deployment file twice. Which evidence would distinguish a repeated update from a second object and a healthy rollout?</summary>

The same UID identifies the same Deployment across both applies. The rollout result and available replica count show whether the workload reached the expected configuration. A separate application check says whether the service works for a request.

</details>

<details><summary>Compare two ways to set a Deployment to three replicas. What can another operator recover from a reviewed declarative manifest that they cannot recover from an unrecorded imperative command?</summary>

The manifest records the intended count for a future apply or rebuild, and the reviewed commit explains the approved change. A successful scale command updates the live desired count, but an unrecorded command leaves no change in the manifest or its Git history. Both methods give the workload controllers a target in the API.

</details>

<details><summary>A replacement Pod starts with the same bad setting as the deleted Pod. What would you inspect before deleting another?</summary>

**Lesson advice.** Trace the Pod to its ReplicaSet and Deployment, then inspect the template and its configuration references. The replacement uses the template. If that still supplies the bad setting, the next replacement can have the same problem.

</details>

<details><summary>You correct a misspelled Secret name and apply the file again. Why can both Secret objects remain?</summary>

The changed name gives the new Secret a different identity. Normal apply creates or updates the submitted object without deleting the omitted one. Explicit deletion or an applicable prune policy is a separate action.

</details>

<details><summary>Diagnose a configuration drift report from two pipelines that use server-side apply to set different replica counts. What evidence separates a conflict between sources of truth from an application failure?</summary>

Server-side apply can refuse the second value with a field-ownership conflict. That refusal concerns the attempted API change. Pod health is a separate observation. **Lesson advice.** Agree on who should manage the field before changing either declaration.

</details>

---

## Hands-On Exercise

**Hypothetical scenario.** A teammate thinks they must reapply a manifest whenever a Pod disappears. Use a disposable cluster to show what the ReplicaSet already does, then show what happens when the live Deployment and the file disagree. Record your prediction before revealing each worked solution.

### Setup

**Tool snapshot, December 2026.** The exercise uses the Kubernetes 1.37 pin, the kind v0.33.0 node image for Kubernetes v1.37.0, and a v1.37 kubectl client. It requires Bash and a local Docker Engine. [kind release and image digest](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)

Start in a fresh Bash terminal and keep it open through cleanup. Setup creates a private kind cluster, kubeconfig and namespace. The helper uses that kubeconfig, context and namespace. Expect the version checks and `namespace/declarative-lab created`.

**Lesson advice.** Use the local practice engine for this exercise. Stop at an unexpected error and read it before moving on.

<details>
<summary>Setup commands</summary>

```bash
decl_docker_endpoint() {
  local endpoint
  [[ ! ${DOCKER_HOST+x} ]] || { echo 'Unset DOCKER_HOST before this lab.' >&2; return 1; }
  endpoint=$(docker context inspect --format '{{.Endpoints.docker.Host}}') || return 1
  [[ $endpoint == unix://* ]] || { echo 'Select a local Unix-socket Docker context.' >&2; return 1; }
}

decl_lab() {
  [[ -n ${DECL_NODE:-} && -s $DECL_CONFIG ]] || { echo 'Complete Setup first.' >&2; return 1; }
  command kubectl --kubeconfig "$DECL_CONFIG" --context "kind-$DECL_CLUSTER" --namespace declarative-lab "$@"
}

decl_setup() {
  local clusters suffix client server
  [[ -z ${DECL_DIR:-} ]] || { echo 'Use Cleanup before repeating Setup.' >&2; return 1; }
  decl_docker_endpoint || return 1
  DECL_DOCKER_ID=$(docker info --format '{{.ID}}') && [[ -n $DECL_DOCKER_ID ]] || return 1
  kind version | grep -E '^kind v0\.33\.0([[:space:]]|$)' || return 1
  client=$(command kubectl version --client) || return 1
  grep -E '^Client Version: v1\.37\.' <<<"$client" || return 1
  DECL_DIR=$(mktemp -d "${TMPDIR:-/tmp}/pd-decl.XXXXXXXX") || return 1
  suffix=$(printf '%s' "${DECL_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') || return 1
  DECL_CLUSTER=pd-decl-$suffix
  DECL_CONFIG=$DECL_DIR/kubeconfig
  DECL_FILE=$DECL_DIR/web-deployment.yaml
  printf 'Lab cluster: %s\nLab workspace: %s\n' "$DECL_CLUSTER" "$DECL_DIR"
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$DECL_CLUSTER" <<<"$clusters"; then
    echo 'Cluster name in use. Stop here.' >&2
    return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$DECL_CLUSTER" \
    --kubeconfig "$DECL_CONFIG" --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 || return 1
  DECL_NODE=$(docker inspect --type container --format '{{.Id}}' "$DECL_CLUSTER-control-plane") || return 1
  [[ $DECL_NODE =~ ^[0123456789abcdef]{64}$ ]] || return 1
  server=$(decl_lab version) || return 1
  grep -x 'Server Version: v1.37.0' <<<"$server" || return 1
  decl_lab create namespace declarative-lab
}

decl_setup
```

</details>

### Task 1. Declare and observe three replicas

Write the Deployment you would submit for a web process named `web`. Use three replicas and the label `app: web`. Which field sets the desired count? What would you check before telling your teammate that the workload is available?

<details>
<summary>Hint 1. Separate intent from evidence</summary>

Use the desired count in the Deployment spec and look for the available count in its status. The Pod selector must match the template labels.

</details>

<details>
<summary>Hint 2. Choose the fields</summary>

Put the intended count in `spec.replicas`, the selector under `spec.selector.matchLabels` and the Pod labels and container under `spec.template`.

</details>

<details>
<summary>Worked solution</summary>

```bash
cat <<'YAML' > "$DECL_FILE"
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 3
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
        image: nginx:1.30.8@sha256:755983e0e0e568e4c86297cc91485d7a6f9fb73e42d8a19cdba3eac9e8b8cfc9
        ports:
        - containerPort: 80
YAML
decl_lab apply -f "$DECL_FILE"
decl_lab rollout status deployment/web --timeout=120s
DECL_UID=$(decl_lab get deployment web -o jsonpath='{.metadata.uid}')
decl_lab get deployment web -o 'custom-columns=UID:.metadata.uid,DESIRED:.spec.replicas,AVAILABLE:.status.availableReplicas'
```

Expect a successful rollout and a row showing the Deployment UID, three desired replicas and three available replicas. Use that UID for the reapply comparison. The rollout checks Kubernetes availability for the lab container. An HTTP request would test the application separately.

**Lesson advice.** If the rollout times out, use the clues in [Reading Ownership in a Declarative Failure](#reading-ownership-in-a-declarative-failure). Read scheduling events for a pending Pod, the pull error for an image failure, or the container status if it starts and exits.

</details>

### Task 2. Observe replacement without another apply

Delete one managed Pod. Predict the desired count, whether you expect the same Pod identity to return, and what could prevent the replacement from becoming ready.

<details>
<summary>Hint 1. Identify the writer</summary>

The ReplicaSet controller maintains its Pod count. Deleting a Pod does not change the Deployment spec or the ReplicaSet's desired count.

</details>

<details>
<summary>Hint 2. Design a before-and-after check</summary>

Record the selected Pod names and UIDs before deleting one. A replacement has a new UID. Compare the identities. **Lesson advice.** Check readiness separately before counting a replacement as recovery.

</details>

<details>
<summary>Worked solution</summary>

```bash
decl_pods() {
  decl_lab get pods -l app=web -o jsonpath='{range .items[*]}{.metadata.name}{" "}{.metadata.uid}{"\n"}{end}'
}

DECL_BEFORE=$(decl_pods)
printf 'Before deletion:\n%s\n' "$DECL_BEFORE"
DECL_VICTIM=${DECL_BEFORE%% *}
[[ -n $DECL_VICTIM ]]
DECL_OWNER=$(decl_lab get pod "$DECL_VICTIM" -o jsonpath='{.metadata.ownerReferences[0].name}')
decl_lab get rs "$DECL_OWNER" -o jsonpath='{"Deployment owner: "}{.metadata.ownerReferences[0].name}{"\n"}'
decl_lab delete pod "$DECL_VICTIM" --timeout=120s

decl_wait_replacement() {
  local attempt rows name uid owner
  for ((attempt=0; attempt<60; attempt++)); do
    rows=$(decl_pods) || return 1
    while read -r name uid; do
      if [[ -n $uid ]] && ! grep -Fxq -- "$name $uid" <<<"$DECL_BEFORE"; then
        decl_lab wait --for=condition=Ready "pod/$name" --timeout=120s || return 1
        owner=$(decl_lab get pod "$name" -o jsonpath='{.metadata.ownerReferences[0].name}') || return 1
        [[ $owner == "$DECL_OWNER" ]] || return 1
        printf 'Ready replacement: %s (%s)\n' "$name" "$uid"
        return 0
      fi
    done <<<"$rows"
    sleep 2
  done
  echo 'No new Pod appeared before the timeout.' >&2
  return 1
}

decl_wait_replacement
decl_lab rollout status deployment/web --timeout=120s
decl_pods
decl_lab get deployment web -o 'custom-columns=DESIRED:.spec.replicas,AVAILABLE:.status.availableReplicas'
```

Expect `Deployment owner: web`, one new Pod UID under the same ReplicaSet, the deleted UID absent and the two other UIDs still present. The solution reads the first owner reference at each step from the Pod to the ReplicaSet to the Deployment. The desired and available counts should both return to three. A new Pod without readiness shows replacement without recovery. Scheduling constraints, insufficient capacity or a startup failure can hold back that second result.

</details>

### Task 3. Reapply, create drift and correct the file

Predict the Deployment UID and desired count after an unchanged reapply, a live scale to five, another apply of the original file, and an apply after changing the file to five. Which action records the intended change for a later release?

<details>
<summary>Hint 1. Track the file and API separately</summary>

Keep the same object name and namespace throughout. Write down the replica value in the file, the replica value in the API and the availability result as separate observations.

</details>

<details>
<summary>Hint 2. Decide which apply should change capacity</summary>

The file declares three replicas until you edit it. The imperative scale changes the live replica value. The next client-side apply of the unchanged three-replica file can overwrite it.

</details>

<details>
<summary>Worked solution</summary>

```bash
decl_count() {
  decl_lab get deployment web -o 'custom-columns=UID:.metadata.uid,DESIRED:.spec.replicas'
}

decl_lab apply -f "$DECL_FILE"
decl_count
decl_lab get deployments -o name
```

The same UID and desired count of three show that apply targeted the existing Deployment. The namespace still contains just `deployment.apps/web`.

```bash
decl_lab scale deployment web --replicas=5
decl_lab rollout status deployment/web --timeout=120s
decl_count
decl_lab diff -f "$DECL_FILE"
```

The same UID now shows five desired replicas. The file still says three. The diff previews another apply. With kubectl's default diff program, expect live `replicas: 5` to be removed and proposed `replicas: 3` to be added. Diff exits with status 1 when it finds a difference. A status above 1 means an error.

```bash
decl_lab apply -f "$DECL_FILE"
decl_count
```

The same UID now shows three desired replicas again. This demonstrates how a release can reverse an emergency scale when the released file still specifies its old count.

```bash
sed 's/^  replicas: 3$/  replicas: 5/' "$DECL_FILE" > "$DECL_DIR/edit.yaml" &&
  mv -- "$DECL_DIR/edit.yaml" "$DECL_FILE"
decl_lab apply -f "$DECL_FILE"
decl_lab rollout status deployment/web --timeout=120s
decl_count
decl_lab get deployment web -o 'custom-columns=DESIRED:.spec.replicas,AVAILABLE:.status.availableReplicas'
```

Expect the original UID with five desired and five available replicas. The edited file carries the new intent. The exercise applies it directly to the lab.

**Lesson advice.** Review and commit a manifest change like this before releasing it.

</details>

### Task 4. Diagnose a competing writer

A release pipeline manages a ConfigMap's mode. A second operator tries to change the same field with server-side apply. Predict whether the API admits the change, which evidence identifies the writer, and what mode remains live.

<details>
<summary>Hint. Separate a refusal from failed reconciliation</summary>

The conflict occurs when the API receives the second apply. The error identifies the field and the current manager. Reading the stored value shows whether it changed.

</details>

<details>
<summary>Worked solution</summary>

```bash
decl_lab apply --server-side --field-manager=lesson-release -f - <<'YAML'
apiVersion: v1
kind: ConfigMap
metadata:
  name: field-demo
data:
  mode: normal
YAML
decl_lab apply --server-side --field-manager=lesson-operator -f - <<'YAML'
apiVersion: v1
kind: ConfigMap
metadata:
  name: field-demo
data:
  mode: maintenance
YAML
decl_lab get configmap field-demo -o jsonpath='{"Mode: "}{.data.mode}{"\n"}'
```

The second apply should fail with a conflict naming `lesson-release` and `.data.mode`. Expect `Mode: normal` on the read. A rejected request leaves the first manager's value in place. This experiment observes API field ownership. The ConfigMap is separate from the web workload.

**Lesson advice.** If two writers disagree, settle which one should manage the field before changing either manifest. Forcing ownership skips that decision and can replace the existing value.

</details>

### Transfer. Verify a different workload

A production team needs four replicas of a stateless order API during a promotion. The Deployment shows four desired and two available. Sketch the declaration and say what you would inspect before changing intent. A second pipeline now wants to set six and receives a field conflict. Explain which decision the pipelines must settle. Name an application test this lab cannot provide.

<details>
<summary>Compare your reasoning</summary>

**Lesson advice.** A complete plan names the order API Deployment, sets its desired count to four, and says who reviews and applies it. Check rollout progress and follow a missing or unready Pod to its scheduling events, container state or readiness probe. For a scheduling refusal, compare its resource requests with available capacity. Resolve which pipeline owns the replica field and agree the intended count before retrying. When the expected replicas are available, send a representative order request to check that the application and its dependencies can complete it.

</details>

### Success criteria

- [ ] You compared desired and available replicas after applying the manifest.
- [ ] You compared the old and new Pod UIDs and verified readiness without reapplying.
- [ ] You compared the Deployment UID and desired count across unchanged apply, manual scale, stale apply and corrected apply.
- [ ] You identified which field manager held the ConfigMap value and verified the value after the rejected write.
- [ ] You wrote a transfer plan that distinguishes workload availability from application recovery.

### Cleanup

Use the Setup terminal. Cleanup checks the Docker daemon and, if the cluster is present, the node ID recorded at creation. It removes the lab cluster and its private files. Expect `Lab cluster and workspace absent` on success. Cleanup clears the lab's shell variables so you can repeat Setup in the same terminal.

```bash
decl_cleanup() {
  local clusters node file
  [[ -n ${DECL_DIR:-} && -n ${DECL_CLUSTER:-} && -n ${DECL_DOCKER_ID:-} ]] ||
    { echo 'No lab workspace recorded.' >&2; return 1; }
  decl_docker_endpoint || return 1
  if [[ $(docker info --format '{{.ID}}') != "$DECL_DOCKER_ID" ]]; then
    echo 'Docker daemon changed or could not be read.' >&2
    return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$DECL_CLUSTER" <<<"$clusters"; then
    [[ -n ${DECL_NODE:-} ]] || { echo 'Lab cluster exists without a recorded node ID.' >&2; return 1; }
    node=$(docker inspect --type container --format '{{.Id}}' "$DECL_CLUSTER-control-plane") || return 1
    [[ $node == "$DECL_NODE" ]] || { echo 'Lab node changed.' >&2; return 1; }
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$DECL_CLUSTER" --kubeconfig "$DECL_CONFIG" || return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$DECL_CLUSTER" <<<"$clusters"; then
    echo 'Lab cluster is still present.' >&2
    return 1
  fi
  for file in "$DECL_CONFIG" "$DECL_FILE" "$DECL_DIR/edit.yaml"; do
    if [[ -e $file ]]; then
      rm -- "$file" || return 1
    fi
  done
  rmdir -- "$DECL_DIR" || return 1
  printf 'Lab cluster and workspace absent: %s\n' "$DECL_CLUSTER"
  unset DECL_DIR DECL_CLUSTER DECL_CONFIG DECL_FILE DECL_NODE DECL_DOCKER_ID \
    DECL_UID DECL_BEFORE DECL_VICTIM DECL_OWNER
}

decl_cleanup
```

- [ ] You removed the private cluster and lab workspace.

---

## Sources

- [Kubernetes controllers](https://kubernetes.io/docs/concepts/architecture/controller/)
- [Kubernetes object names and IDs](https://kubernetes.io/docs/concepts/overview/working-with-objects/names/)
- [Imperative commands](https://kubernetes.io/docs/tasks/manage-kubernetes-objects/imperative-command/)
- [Declarative configuration](https://kubernetes.io/docs/tasks/manage-kubernetes-objects/declarative-config/)
- [Server-Side Apply](https://kubernetes.io/docs/reference/using-api/server-side-apply/)
- [Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)
- [ReplicaSets](https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/)
- [Pod lifecycle](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)
- [Services and EndpointSlices](https://kubernetes.io/docs/concepts/services-networking/service/)
- [ConfigMaps](https://kubernetes.io/docs/concepts/configuration/configmap/)
- [Secret values supplied as environment variables](https://kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/#define-container-environment-variables-using-secret-data)
- [Flux Kustomizations](https://fluxcd.io/flux/components/kustomize/kustomizations/)
- [Argo CD automated sync](https://argo-cd.readthedocs.io/en/stable/user-guide/auto_sync/)
- [Git revert](https://git-scm.com/docs/git-revert)

---

## Next Module

[Module 1.3: Plan Study Scope by Goal](../module-1.3-what-we-dont-cover/)
