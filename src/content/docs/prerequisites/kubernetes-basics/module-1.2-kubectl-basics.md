---
title: "Module 1.2: kubectl Basics"
slug: prerequisites/kubernetes-basics/module-1.2-kubectl-basics
sidebar:
  order: 3
revision_pending: false
lab:
  id: "prereq-k8s-1.2-kubectl"
  url: "https://killercoda.com/kubedojo/scenario/prereq-k8s-1.2-kubectl"
  duration: "30 min"
  difficulty: "beginner"
  environment: "kubernetes"
---

> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 75–105 minutes (30–40 for reading and quiz, 45–65 for setup and practice)
>
> **Prerequisites**: [Module 1.1: Your First Cluster](../module-1.1-first-cluster/). Be ready to read Bash commands and explain what a kubeconfig context selects. The local exercise needs Bash 4 or later, kind, a local Docker Engine for Linux containers, kubectl, and curl.

## What you'll be able to do

- Verify the cluster and namespace before a change, and preview what the API server would accept.
- Trace a workload failure from inventory to a specific Pod, then choose the next check for a scheduling, image pull, readiness, or restart problem.
- Choose between an imperative command, a declarative manifest, and Server-Side Apply for a lab, a reviewed change, or a shared object.
- Choose an output format and extract the fields a person or script needs.
- Create a namespace, deploy and inspect two workloads, repair one broken rollout, check one Pod through a temporary tunnel, and verify cleanup.

## Why this module matters

Hypothetical scenario. A teammate reports that the checkout page fails after an update. You have a terminal and a kubeconfig. Before choosing a repair, you need to know whether your command reached the intended cluster and which part of the rollout stopped.

`kubectl` is a client of the Kubernetes API server. A kubeconfig context names a cluster, a user and, optionally, a default namespace. The client uses those settings when you select the context. `kubectl config current-context` prints the selected context name. `--context` selects a context for one invocation, and `-n` sets its namespace. Outside the cluster, a Pod listing without a namespace flag uses the context's namespace, or `default` if the context supplies none.

A resource request must pass authentication and authorization. Admission control can validate or modify an authorized write before Kubernetes stores it. A Deployment write records the requested state. The Deployment controller manages a ReplicaSet, the ReplicaSet manages Pods, the scheduler assigns Pods to nodes, and kubelets start their containers.

```mermaid
flowchart LR
  Terminal["kubectl: context and credentials"] -->|"resource request"| API["API server: authenticate and authorize"]
  API -->|"accepted change"| State["Desired state"]
  State -->|"controllers, scheduler and kubelet act"| Pods["Observed Pod state"]
  Pods -->|"next read"| Terminal
```

**Lesson advice.** For an unfamiliar cluster, check the selected context and the cluster it identifies before making a change. Name the context and namespace in the command. Read the resulting state after a write. The command can succeed before the workload is ready.

**Pause and predict.** Your credential expires while the application still serves traffic. A read that uses that credential returns `Unauthorized`. Which part failed, and what can you conclude about the Pods?

<details>
<summary>Check the failed request</summary>

Authentication rejected your request before kubectl could list the Pods. The error concerns this request's credential. It gives you no Pod status.

**Lesson advice.** Refresh the authorized credential and retry one read before deciding whether the workload needs a change.

</details>

## Read the workload in stages

In `kubectl get pods -n shop`, `get` is the action, `pods` is the resource type and `-n shop` sets the namespace. `kubectl get pod checkout-abc -n shop` adds the name of one object.

| Question | Command shape | Evidence to read |
| --- | --- | --- |
| What is in this namespace? | `kubectl get pods -n shop` | Read the summary table. Use `-A` when you need Pods across all namespaces. |
| What happened to this Pod? | `kubectl describe pod checkout-abc -n shop` | Inspect node placement, container state, and Events. |
| What can the server describe? | `kubectl explain pod.spec.containers` | Read the field descriptions from the cluster's OpenAPI schema. |
| Which resource types does the server expose? | `kubectl api-resources` | Check the supported resource names, short names and namespaced scope. |

The keyword `all` in `kubectl get all` selects a resource category. The API resource list is a way to discover the resource types you might need to query individually.

### Worked diagnosis. An image never starts

In the checkout scenario, suppose the Pod listing shows `ImagePullBackOff`. The Pod description names a node and shows a failed pull for the requested image. The kubelet could not pull that image and is retrying with a delay. A container that never started for that image has no application output to retrieve.

This short transcript is illustrative. The names and event text stand in for observations from the target cluster.

```text
$ kubectl get pods -n shop -l app=checkout
NAME                 READY   STATUS             RESTARTS   AGE
checkout-abc         0/1     ImagePullBackOff   0          2m

$ kubectl describe pod checkout-abc -n shop
...
Events:
  Warning  Failed   ...  Failed to pull image "registry.example/checkout:bad"
  Normal   BackOff  ...  Back-off pulling image "registry.example/checkout:bad"
```

**Lesson advice.** Check the image reference named in Events against the intended image. When you have verified the intended image and have permission to change the Deployment, correct it and watch the rollout. Confirm that the new Pods are ready.

| A different observation | Lesson advice |
| --- | --- |
| No node assignment and a scheduling event | Read the scheduler's reason before changing the image. |
| The container runs, but the readiness condition stays false | Read the results of the readiness probe, the configured test of whether the container can accept traffic. Readiness affects eligibility for Service traffic. |
| A container started and then restarted | Inspect the last termination state and try `kubectl logs checkout-abc -n shop --previous` for the preceding container instance. |

`kubectl exec` runs a command inside a container. To open a shell with `kubectl exec`, the container needs that shell. `kubectl port-forward` forwards a local port to a Pod. If you give it a Deployment or Service, kubectl selects a Pod. A successful request through the tunnel checks the selected Pod.

## Choose a format

Kubernetes returns resource objects with named fields. The following views answer different questions about the same objects.

| Need | Format | Example or result |
| --- | --- | --- |
| Scan placement and IPs at a terminal | `-o wide` | Adds columns to the ordinary listing. |
| Inspect the object and its nesting | `-o yaml` | Prints YAML. `-o json` prints JSON for a program that needs to read the object. |
| Extract a name from each object | `-o jsonpath` | `{range .items[*]}{.metadata.name}{"\n"}{end}` emits one name per line. |
| Show a small table with chosen fields | `-o custom-columns` | `NAME:.metadata.name,NODE:.spec.nodeName` selects two columns. |

The API server filters a list by label or supported field before returning results. For example, `--field-selector=status.phase=Pending` selects Pods whose phase is Pending. JSONPath then projects fields from the response. `--sort-by=.metadata.creationTimestamp` asks kubectl to order results by creation time.

**Lesson advice.** For a script, select the objects you need and extract explicit fields. Use the default table for a quick visual check.

## Patterns & Anti-Patterns

A command such as `kubectl create deployment` specifies an immediate operation. A manifest records desired state in a file. You can review it and apply it against the target cluster. `kubectl create deployment --dry-run=client -o yaml` can generate starter YAML without creating the Deployment. A shell redirect to an existing file can still truncate that file.

Server dry-run (`--dry-run=server`) sends a request to the API server for validation, defaulting and applicable admission checks without persisting the result. `kubectl diff` displays the difference between live objects and their prospective applied form. Its exit codes distinguish no difference (0), differences (1), and an error (greater than 1).

With client-side apply, kubectl uses the current object, the file you apply and the last-applied configuration annotation to calculate a patch. Server-Side Apply (`--server-side`) records which field manager owns which fields. An apply that would change a field another manager owns can report a conflict. Suppose your scaling automation owns `spec.replicas` and your proposed manifest tries to change it. **Lesson advice.** If the server reports a conflict, agree which workflow should set the replica count.

In a pull-based GitOps workflow, a controller checks live state against declared desired state and reconciles drift. A live-only edit to a managed field can therefore be overwritten.

A delete can set a deletion timestamp while finalizers still hold the object for cleanup. The keys under `metadata.finalizers` indicate which cleanup must finish. Force-deleting a Pod can remove the API object before the node confirms that its process stopped.

| Situation | Lesson advice |
| --- | --- |
| A one-off experiment in a disposable namespace | Use an imperative command, record what it created, and verify removal when finished. |
| A shared configuration change that teammates need to repeat | Review the manifest and check the server preview. Run the normal apply and rollout checks through the team's process. |
| A field conflict during Server-Side Apply | Check who owns the field and agree on who should manage it before changing ownership. |
| A Git-managed Deployment reverted a live change | Update the declared configuration through the team's reconciliation workflow. |
| A resource remains in deletion | Inspect its finalizers and the controller responsible for cleanup. Avoid forcing deletion during routine cleanup. |

## Decision Framework

**Lesson advice.** Check where the command goes, choose the evidence you need, and decide how long the change must last.

1. For a read, list the resources in the relevant namespace. Inspect the object and the events for the layer that failed.
2. For a temporary change, keep its target and cleanup in view.
3. For a change that must survive reconciliation, update the desired state, preview it against the intended API server, and check the result after it lands.

## Did you know?

When a cluster serves a custom resource's schema, `kubectl explain` can show its fields too. Use `kubectl api-resources` to find the resource name, then ask `kubectl explain` for the field you need.

## Common mistakes

| Mistake | Lesson advice |
| --- | --- |
| The default Pod listing is empty, so the cluster must be empty. | Check the selected namespace for that request. Use `-A` to request a list across all namespaces. |
| The image update returned success, so the replacement is serving. | Read rollout status and readiness separately from the update response. |
| A nonzero diff exit means the manifest failed validation. | Read the output and distinguish a difference (1) from an error (greater than 1). |

## Quiz

1. A shared context points at the right cluster, but its namespace changed since your last session. How can you list Pods in `shop` without changing the saved default?

   <details>
   <summary>Check the scope</summary>

   Specify the verified context and namespace for one invocation, for example `kubectl --context staging get pods -n shop`. The namespace option scopes the request for this command.

   </details>

2. A checkout container restarted, and the current logs only show startup. You know the earlier instance ran. What do you inspect before restarting it again?

   <details>
   <summary>Check the earlier container</summary>

   **Lesson advice.** Use `kubectl logs checkout-abc -n shop --previous` for the prior instance's output. Inspect the Pod description for the last termination state and events if you need more evidence.

   </details>

3. A team shares a Deployment and wants to change an owned field in Git. Its preview shows a field conflict. Why do the manifest and server preview matter, and what do you do next?

   <details>
   <summary>Check the desired state and manager</summary>

   The manifest records the proposed change for review. Server-Side Apply detects that another manager owns the field. **Lesson advice.** Check which system owns it and coordinate the change to that system's desired state before applying.

   </details>

4. A script needs one Pod name per line for Pending Pods in every namespace. Divide the job into server filtering and client formatting.

   <details>
   <summary>Check the selection and projection</summary>

   Use `kubectl get pods -A --field-selector=status.phase=Pending -o jsonpath='{range .items[*]}{.metadata.name}{"\n"}{end}'`. The API server filters the list by phase. JSONPath extracts the name field for each returned Pod.

   </details>

5. A workload failure first appears as several Pending Pods in your inventory. One Pod has no node assignment. Another sits on a node and reports `ErrImagePull`. Which evidence would you inspect for each before changing the Deployment?

   <details>
   <summary>Check the two handoffs</summary>

   **Lesson advice.** Read the scheduler events for the unassigned Pod. For the assigned Pod, read its Events and check the image requested by the waiting container. Both may be Pending, so the Pod phase alone cannot distinguish the two failures.

   </details>

## Hands-On Exercise

You are checking a checkout rollout on a disposable cluster. Deploy a workload directly and another from a file. When the first rollout fails, use Pod evidence to choose the repair. Finish by checking that one ready Pod responds and removing the resources you own.

The optional browser lab above offers shorter command practice. The exercise below starts its own kind cluster and also covers recovery, tunnelling and cleanup.

### Setup

**Lesson advice.** Use a dedicated Bash terminal with the tools from the prerequisites and access to the exercise's container images. Use a local Docker endpoint under your exclusive control for this exercise. Keep this terminal until cleanup. If a step reports an unexpected error, pause there and read its output before continuing.

Use kind v0.33.0. The setup pins the node image to Kubernetes v1.37.0. Kubernetes supports kubectl within one minor version of the API server. Run the whole block. The `labctl` function passes this lab's private kubeconfig and context to each kubectl invocation.

<details>
<summary>Setup commands</summary>

```bash
lab_setup() {
  if [[ -n ${LAB_DIR:-} && ${LAB_CLEANED:-} != removed ]]; then
    printf 'Finish cleanup for %s before running Setup again.\n' "$LAB_DIR" >&2
    return 1
  fi
  LAB_NODE=
  LAB_NAMESPACE_UID=
  LAB_CLEANED=no
  LAB_DOCKER_ID=$(docker info --format '{{.ID}}') && [[ -n $LAB_DOCKER_ID ]] || return 1
  LAB_DIR=$(umask 077 && mktemp -d "${TMPDIR:-/tmp}/kubectl-basics.XXXXXXXX") || return 1
  local suffix=${LAB_DIR##*.} clusters
  LAB_CLUSTER=kubectl-basics-${suffix,,}
  LAB_KUBECONFIG=$LAB_DIR/config
  LAB_NAMESPACE=kubectl-practice
  LAB_IMAGE=nginx:1.30.8@sha256:755983e0e0e568e4c86297cc91485d7a6f9fb73e42d8a19cdba3eac9e8b8cfc9
  printf 'Lab cluster: %s\nLab workspace: %s\n' "$LAB_CLUSTER" "$LAB_DIR"
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$LAB_CLUSTER" <<<"$clusters"; then
    printf 'Cluster name is already in use. Stop here.\n' >&2
    return 1
  fi
  (umask 077 && KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$LAB_CLUSTER" \
    --kubeconfig "$LAB_KUBECONFIG" --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5) || return 1
  LAB_NODE=$(docker inspect --type container --format '{{.Id}}' "$LAB_CLUSTER-control-plane") || return 1
  [[ $LAB_NODE =~ ^[0-9a-f]{64}$ ]]
}
labctl() {
  if [[ -z ${LAB_NODE:-} ]]; then
    printf 'Complete Setup first.\n' >&2
    return 1
  fi
  command kubectl --kubeconfig "$LAB_KUBECONFIG" --context "kind-$LAB_CLUSTER" "$@"
}
lab_setup && labctl version
```

</details>

Find the client and server versions. Expect the server version to be `v1.37.0`. Keep the printed cluster name and workspace. The setup also keeps the Docker daemon ID and control-plane container ID in this terminal for cleanup.

<details>
<summary>If setup stops early</summary>

**Lesson advice.** Read the error from the first failed command. If the name was already in use, leave that cluster alone. If setup stopped before recording the control-plane ID, keep the terminal and workspace. Ask the person responsible for the Docker endpoint to identify any remaining cluster with the printed name before deleting it.

</details>

### Task 1. Create a namespace and preview a manifest

Create a namespace in the new cluster. Keep its UID, the identifier Kubernetes assigns to that instance of the namespace, for cleanup. Generate the second workload's manifest into the private directory, inspect it and ask the server to preview applying it. Predict what the file and a Deployment listing will show after those two steps.

<details>
<summary>Hint for the two previews</summary>

**Lesson advice.** Choose a preview for the layer you want to check. Use `--dry-run=client -o yaml` to see the generated object and `--dry-run=server` on apply to ask the API server to evaluate it.

</details>

<details>
<summary>Namespace, manifest and preview commands</summary>

```bash
LAB_NAMESPACE_UID=$(labctl create namespace "$LAB_NAMESPACE" -o jsonpath='{.metadata.uid}') &&
  [[ -n $LAB_NAMESPACE_UID ]] &&
  labctl -n "$LAB_NAMESPACE" create deployment web-declared --image="$LAB_IMAGE" --replicas=2 \
    --dry-run=client -o yaml > "$LAB_DIR/web-declared.yaml"
cat "$LAB_DIR/web-declared.yaml"
labctl explain deployment.spec.replicas
labctl -n "$LAB_NAMESPACE" apply --server-side --dry-run=server -f "$LAB_DIR/web-declared.yaml"
labctl -n "$LAB_NAMESPACE" get deployment web-declared --ignore-not-found
```

</details>

Find `replicas: 2` in the generated file. The last command should print no Deployment. Explain what you would check if the preview reported an admission error.

<details>
<summary>Check the preview and the read</summary>

The client generated the manifest. The server evaluated the apply request without persisting it. The read checks for an object with that name. **Lesson advice.** If the preview fails, start with the reason the API server returned.

</details>

### Task 2. Deploy both workloads and find their owners

Create `web-direct` from command arguments. Apply the manifest to create `web-declared`. Predict which object manages a Pod before you check the owners. Wait for both rollouts and inspect their objects.

<details>
<summary>Hint for tracing ownership</summary>

**Lesson advice.** Start at the Pod and read its owner reference. Use the `app=web-direct` label to focus on Pods from that Deployment. `kubectl create deployment` uses the Deployment name as the `app` label value for its Pod template.

</details>

<details>
<summary>Creation and ownership commands</summary>

```bash
labctl -n "$LAB_NAMESPACE" create deployment web-direct --image="$LAB_IMAGE" --replicas=2
labctl -n "$LAB_NAMESPACE" apply --server-side -f "$LAB_DIR/web-declared.yaml"
labctl -n "$LAB_NAMESPACE" rollout status deployment/web-direct --timeout=120s
labctl -n "$LAB_NAMESPACE" rollout status deployment/web-declared --timeout=120s
labctl -n "$LAB_NAMESPACE" get deployments,replicasets,pods -o wide
labctl -n "$LAB_NAMESPACE" get pods -l app=web-direct \
  -o custom-columns=NAME:.metadata.name,OWNER:.metadata.ownerReferences[0].name
```

</details>

Find two Deployments, two ReplicaSets and four ready Pods. Use the owner column to connect the two `web-direct` Pods to their ReplicaSet. Which artifact would let a teammate review the desired replica count?

<details>
<summary>Check the owner chain</summary>

The Pod's owner is the ReplicaSet. The Deployment manages that ReplicaSet. Both Deployments ask for two replicas, and the `web-declared.yaml` file records the second Deployment's desired count for review.

**Lesson advice.** If the Deployments already exist and a rollout check timed out, inspect the Pods and repeat only the affected rollout check after resolving the cause. If the manifest was saved and the apply failed, keep the file and retry the apply after fixing the reported error.

</details>

### Task 3. Diagnose and repair a failed rollout

Update the image to a reference under the reserved `.invalid` domain. Predict whether the image update and the rollout will have the same result. Open the first block after writing your prediction.

<details>
<summary>Image update and rollout check</summary>

```bash
labctl -n "$LAB_NAMESPACE" set image deployment/web-direct nginx=registry.invalid/nginx:broken
labctl -n "$LAB_NAMESPACE" rollout status deployment/web-direct --timeout=45s
labctl -n "$LAB_NAMESPACE" get pods -l app=web-direct
```

The update should succeed and the rollout check should time out. Stop if it reports a different error. The listing may show Ready Pods from the old ReplicaSet while the new image fails.

</details>

Find the Pod that requests `registry.invalid/nginx:broken`. Read its container state and Events before repairing it. Which observation identifies a pull failure? Why would previous logs for that image give you no application output?

<details>
<summary>Hint for choosing the Pod</summary>

**Lesson advice.** Pick the Pod for the requested image. The listing shows whether a Pod is ready or waiting. Its description shows the Image field and the Events for that Pod.

</details>

<details>
<summary>Inspect the Pod using the broken image</summary>

```bash
LAB_BROKEN_POD=$(labctl -n "$LAB_NAMESPACE" get pods -l app=web-direct \
  -o jsonpath='{.items[?(@.spec.containers[0].image=="registry.invalid/nginx:broken")].metadata.name}')
labctl -n "$LAB_NAMESPACE" describe pod "${LAB_BROKEN_POD:?Find the waiting Pod}"
```

Look for `ErrImagePull` or `ImagePullBackOff` and the failed reference. The timeout tells you the rollout check stopped waiting. The Pod's Events identify the failed image pull. The container could not start with that image, so it produced no application logs for that attempt.

</details>

Restore the known image. Wait for rollout completion. Check the ready replica count as a separate read.

<details>
<summary>Repair and verification commands</summary>

```bash
labctl -n "$LAB_NAMESPACE" set image deployment/web-direct nginx="$LAB_IMAGE"
labctl -n "$LAB_NAMESPACE" rollout status deployment/web-direct --timeout=120s
labctl -n "$LAB_NAMESPACE" get deployment web-direct -o jsonpath='{.status.readyReplicas}{"\n"}'
```

</details>

Expect a completed rollout and a ready replica count of 2. **Lesson advice.** If the rollout is still pending, inspect the new Pods and Events before changing anything else.

### Task 4. Extract fields and check one Pod from inside

Use the label to narrow the list. Print one name per line, then a table with the fields you need to compare placement. Choose a running Pod and wait for its Ready condition before running a command inside it.

<details>
<summary>Hint for choosing the output</summary>

**Lesson advice.** Use a JSONPath range for one field per line. Use custom columns when you want to line up several fields for each Pod.

</details>

<details>
<summary>Field extraction and container commands</summary>

```bash
labctl -n "$LAB_NAMESPACE" get pods -l app=web-direct \
  -o jsonpath='{range .items[*]}{.metadata.name}{"\n"}{end}'
labctl -n "$LAB_NAMESPACE" get pods -l app=web-direct -o wide --sort-by=.metadata.creationTimestamp
labctl -n "$LAB_NAMESPACE" get pods -l app=web-direct \
  -o custom-columns=NAME:.metadata.name,PHASE:.status.phase,NODE:.spec.nodeName,IP:.status.podIP
LAB_POD=$(labctl -n "$LAB_NAMESPACE" get pods -l app=web-direct --field-selector=status.phase=Running \
  -o jsonpath='{.items[0].metadata.name}')
labctl -n "$LAB_NAMESPACE" wait --for=condition=Ready "pod/${LAB_POD:?Select a running Pod}" --timeout=60s
labctl -n "$LAB_NAMESPACE" exec "$LAB_POD" -- sh -c 'nginx -v && test -r /usr/share/nginx/html/index.html'
```

</details>

Match one name in the list to its placement and IP columns. Read the nginx version from the final command. If it prints the version, use the exit status to tell whether the readable-file test passed.

### Task 5. Check the same Pod through a local port

Write this run's unique marker into the selected lab Pod. Run the tunnel check as a single block. It waits for the loopback bind line, sends one local HTTP request and stops its forwarding process.

<details>
<summary>Marker and tunnel commands</summary>

```bash
printf '%s\n' "$LAB_CLUSTER" | labctl -n "$LAB_NAMESPACE" exec -i "${LAB_POD:?Complete Task 4}" \
  -- sh -c 'cat > /usr/share/nginx/html/lesson.txt'
lab_tunnel() (
  local line pid response status=0
  coproc TUNNEL { exec kubectl --kubeconfig "$LAB_KUBECONFIG" --context "kind-$LAB_CLUSTER" \
    -n "$LAB_NAMESPACE" port-forward --address 127.0.0.1 "pod/$LAB_POD" :80; }
  pid=$TUNNEL_PID
  trap 'kill "$pid" 2>/dev/null || :; wait "$pid" 2>/dev/null || :' EXIT
  if ! IFS= read -r -t 20 line <&"${TUNNEL[0]}" ||
    [[ ! $line =~ ^Forwarding\ from\ 127\.0\.0\.1:([0-9]+)\ -\>\ 80$ ]]; then
    printf 'No loopback bind confirmed. Check the port-forward error.\n' >&2
    return 1
  fi
  printf '%s\n' "$line"
  response=$(curl --noproxy '*' --fail --silent --show-error --max-time 5 \
    "http://127.0.0.1:${BASH_REMATCH[1]}/lesson.txt") || return 1
  if [[ $response != "$LAB_CLUSTER" ]]; then
    printf 'The response did not match this run. Check the selected Pod.\n' >&2
    return 1
  fi
  printf 'Verified lesson response: %s\n' "$response"
  kill "$pid" || return 1
  wait "$pid" 2>/dev/null || status=$?
  [[ $status = 0 || $status = 143 ]] || return 1
  trap - EXIT
  printf 'Port-forward stopped.\n'
)
lab_tunnel
```

</details>

Expect a line beginning with `Forwarding from 127.0.0.1:`, the exact lab marker and `Port-forward stopped.` The address limits this listener to loopback, and `:80` asks kubectl to choose the local port. Run this block in the same terminal that runs kubectl, including when you are connected through SSH.

<details>
<summary>If the marker check fails</summary>

**Lesson advice.** Check that the selected Pod still exists. A forwarding session ends if its selected Pod terminates. Select a ready Pod again and write the marker there before repeating the tunnel check.

</details>

### Cleanup

Use the same terminal and Docker endpoint. The cleanup compares the current daemon and node with the IDs recorded at setup. It deletes the namespace only if its UID still matches. If the final cluster listing fails after deletion, rerun this block to verify the daemon and check that the cluster is absent. For a mismatch or other failure, keep the terminal and printed workspace for diagnosis.

```bash
lab_cleanup() {
  local daemon node uid clusters
  if ! daemon=$(docker info --format '{{.ID}}') || [[ $daemon != "$LAB_DOCKER_ID" ]]; then
    printf 'Use the same Docker daemon as Setup before retrying.\n' >&2
    return 1
  fi
  if [[ $LAB_CLEANED != deleted ]]; then
    if ! node=$(docker inspect --type container --format '{{.Id}}' "$LAB_CLUSTER-control-plane") ||
      [[ -z $LAB_NODE || $node != "$LAB_NODE" ]]; then
      printf 'The recorded lab node could not be verified. Stop cleanup.\n' >&2
      return 1
    fi
    uid=$(labctl get namespace "$LAB_NAMESPACE" --ignore-not-found -o jsonpath='{.metadata.uid}') || return 1
    if [[ -n $uid ]]; then
      [[ $uid = "${LAB_NAMESPACE_UID:?Namespace ownership is missing}" ]] || return 1
      labctl delete namespace "$LAB_NAMESPACE" --wait=true --timeout=120s || return 1
      uid=$(labctl get namespace "$LAB_NAMESPACE" --ignore-not-found -o jsonpath='{.metadata.uid}') || return 1
      [[ -z $uid ]] || return 1
    fi
    printf 'Practice namespace absent.\n'
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$LAB_CLUSTER" \
      --kubeconfig "$LAB_KUBECONFIG" || return 1
    LAB_CLEANED=deleted
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$LAB_CLUSTER" <<<"$clusters"; then return 1; fi
  LAB_CLEANED=yes
  printf 'Lab cluster absent.\n'
}
lab_cleanup
```

Look for both absence messages. Keep the workspace private. After both checks, remove its specific files and directory with the following block, then close the terminal.

```bash
lab_remove_workspace() {
  local file
  [[ ${LAB_CLEANED:-} = yes && ${LAB_DIR:-} =~ ^.*/kubectl-basics\.[a-zA-Z0-9]{8}$ ]] || return 1
  for file in "$LAB_KUBECONFIG" "$LAB_KUBECONFIG.lock" "$LAB_DIR/web-declared.yaml"; do
    if [[ -f $file ]]; then rm -- "$file" || return 1; fi
  done
  rmdir -- "$LAB_DIR" || return 1
  LAB_CLEANED=removed
}
lab_remove_workspace
```

### Transfer check. Choose the next check after a rollout

Apply Task 5's Pod check to a different failure. A rollout completes, but an HTTP request through the Service returns an error. A tunnel to one Ready Pod returns the expected response. Which parts of the path have you checked, and what would you inspect next?

<details>
<summary>Compare the two traffic paths</summary>

The tunnel exercised the selected Pod. A good response from one Pod gives you one backend observation. The other request went through the Service path. **Lesson advice.** Check which Pods the Service selects, their addresses and readiness in its EndpointSlices, and the port the Service targets on the Pods.

</details>

### Success criteria

- [ ] Identify the cluster and namespace, then confirm the preview Deployment is absent.
- [ ] Show the owner of the two direct-workload Pods and the replica count in the declarative manifest.
- [ ] Trace the workload failure to the Pod Events, name the failed image, restore the pinned image and confirm a ready replica count of 2.
- [ ] Extract the name and placement of a ready Pod, check its nginx command, and get its exact marker through the loopback tunnel.
- [ ] Confirm the namespace and cluster are absent and remove the private workspace.

## Sources

- [kubectl command line reference](https://kubernetes.io/docs/reference/kubectl/)
- [Debug running Pods](https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/)
- [Server-Side Apply](https://kubernetes.io/docs/reference/using-api/server-side-apply/)
- [kind v0.33.0 node images](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)
- [Kubernetes version skew policy](https://kubernetes.io/releases/version-skew-policy/)

## Next module

[Module 1.3: Pods](../module-1.3-pods/)
