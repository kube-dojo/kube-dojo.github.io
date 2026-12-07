---
title: "Module 1.1: Your First Cluster"
slug: prerequisites/kubernetes-basics/module-1.1-first-cluster
revision_pending: false
sidebar:
  order: 2
lab:
  id: "prereq-k8s-1.1-first-cluster"
  url: "https://killercoda.com/kubedojo/scenario/prereq-k8s-1.1-first-cluster"
  duration: "25 min"
  difficulty: "beginner"
  environment: "kubernetes"
---
> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 80–110 minutes (reading and hands-on practice)
>
> **Prerequisites**: Complete [Cloud Native 101](/prerequisites/cloud-native-101/). Bring a Bash terminal and an authorized local Docker engine with access to pull node images and resources to run two local nodes at once.

## What You'll Be Able to Do

1. Create a version-pinned local Kubernetes cluster with kind and verify its API, node, and system Pods.
2. Choose a local tool and node topology that match the behavior you want to test.
3. Distinguish Docker, kubeconfig, API reachability, and node readiness failures using observations from each layer.
4. Predict how a Kubernetes scheduler outage affects new and existing Pods.
5. Compare two clusters through a private kubeconfig and clean up the clusters you created.

## Why This Module Matters

Suppose a teammate reports a bug that appears on one Kubernetes version. You need to reproduce it, and you want to know which cluster answered each request. A local kind cluster puts the Kubernetes nodes in containers on your machine, where you can record the version, stop a node on purpose, and clean up the test. **Lesson guidance.** Use a disposable cluster on a local Docker engine you control for this practice. A shared context could point a command at workloads other people depend on.

The hosted exercise linked at the top opens an existing cluster and practices inspecting nodes and control-plane components.

## Section 1: Anatomy of a Kubernetes Cluster

You submit a Deployment's desired state through the API server. The control plane coordinates the work. The nodes run the Pods. One machine can play both roles in a local cluster.

| Component | What it does for the Deployment |
|---|---|
| API server | Exposes the Kubernetes API. Clients, including kubectl and the other control-plane components, use it to read and write objects. |
| etcd | Stores Kubernetes cluster data. |
| Controllers | Reconcile observed state with the requested state. The Deployment controller manages ReplicaSets, and the ReplicaSet controller maintains the requested Pod count. |
| Scheduler | Watches for Pods without a node assignment and selects a node for each one it can place. |
| Kubelet | Watches for Pods assigned to its node and works with the container runtime to run their containers. |

A Pod can remain Pending after it has a node assignment, for example while its image downloads. **Lesson guidance.** Read the assignment before deciding who has work to do. An unassigned Pod requires a scheduling decision. An assigned Pod with a container that cannot start needs a check of the node or container startup.

**Pause and predict.** The API server and controllers are healthy, but the scheduler is down. You submit a Deployment with one replica and no existing Pods. What can change in the API, and what happens to its first Pod?

<details>
<summary>Check the scheduling prediction</summary>

The API can store the Deployment, and the controllers can create the Pod object. The Pod waits for a node assignment. Existing Pods that already have a node do not need a new scheduler decision to keep running.

</details>

## Section 2: Choosing a Local Kubernetes Tool

For this lesson, kind gives each node a container. A single-node cluster can serve the API and run Pods. All those node containers still share a host, so shutting down that host takes the whole local cluster offline. **Lesson guidance.** Choose the tool by what you need to observe. Add workers to check behavior that depends on placement across nodes.

| Tool | Lesson guidance |
|---|---|
| kind | Nodes run as containers. Use its node configuration to test placement across multiple nodes on the same host. |
| minikube | The driver selects the local environment, such as a container or a virtual machine. Choose a driver supported on your machine. |
| k3d | Runs K3s in Docker containers. Its cluster uses K3s defaults, so check which distribution the target problem requires. |

This kind configuration gives a placement test two worker nodes to compare. Read it here as an example.

```yaml
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
  - role: control-plane
  - role: worker
  - role: worker
```

**Pause and decide.** One test checks whether the API accepts a manifest. Another checks whether two replicas can run on different workers. Which test needs the two-worker configuration?

<details>
<summary>Check your topology choice</summary>

**Lesson guidance.** Use a single node for the API test. Use two workers for the placement test, then check which node each replica actually runs on. Creating extra nodes alone does not impose a placement rule.

</details>

## Section 3: Read kubeconfig before changing context

A kubeconfig groups connection details. A **cluster** entry supplies the API server address and trust information, a **user** entry describes credentials, and a **context** selects a named cluster and user with an optional default namespace. The current context supplies the default selection. You can override it for one request with `--context`.

For example, suppose a private file contains these two contexts:

| Context | Cluster entry | User entry | Default namespace |
|---|---|---|---|
| `kind-first` | `kind-first` | `kind-first` | `default` |
| `kind-compare` | `kind-compare` | `kind-compare` | `default` |

If `kind-compare` is current, an unqualified Kubernetes request uses its server and credentials. Switching the current context changes the selection stored in that kubeconfig file. In the lab, both contexts live in a single temporary file, so a context switch affects later commands in the lesson shell. **Lesson guidance.** Protect kubeconfig files containing credentials and only use configs from sources you trust.

## Section 4: Bootstrapping and Verifying the First Cluster

### Set up the tools for your platform

Follow [Installing Docker](/prerequisites/cloud-native-101/module-1.2-docker-fundamentals/#installing-docker) if the engine is missing. On macOS, download and start [Docker Desktop](https://docs.docker.com/desktop/setup/install/mac-install/) for your processor. On Linux, follow the [Docker Engine installation guide](https://docs.docker.com/engine/install/) for your distribution. Confirm the Docker client can reach the local engine before creating a cluster.

On Windows, open Bash in [WSL 2](https://kind.sigs.k8s.io/docs/user/using-wsl2/) and use the Linux kind and kubectl downloads. If you use Docker Desktop, [enable Docker integration](https://docs.docker.com/desktop/features/wsl/) for that WSL distribution.

> Lab versions as of 2026-12. Verify the downloads against the linked upstream instructions. The examples use kind v0.33.0 and kubectl v1.37.3. Download kind for your OS and architecture using its [Quick Start](https://kind.sigs.k8s.io/docs/user/quick-start/#installation). Follow the specific-version procedure and checksum check for kubectl on [macOS](https://kubernetes.io/docs/tasks/tools/install-kubectl-macos/) or [Linux](https://kubernetes.io/docs/tasks/tools/install-kubectl-linux/). The [kind release lists](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) the node image digests for Kubernetes v1.37.0 and v1.36.4 used below.

Each node image supplies the Kubernetes version for its cluster. The client and server are separate programs. Kubernetes supports kubectl within one minor version, older or newer, of the API server. A v1.37 client is within the supported skew for both lab servers. **Lesson guidance.** Check which kubectl executable your shell runs before creating the cluster, especially if you have more than one installed.

### Walk through one cluster check

Read this command shape before starting the lab. Its placeholders stand for the cluster name, image and private file you will use there.

```text
kind create cluster --name NAME --image IMAGE@sha256:DIGEST --kubeconfig FILE --wait 120s
```

`--name` identifies the cluster. `--image` selects the node image, including a digest that pins its contents. `--kubeconfig` tells kind where to write access for the new cluster. `--wait` sets how long kind waits for the control plane to become ready.

Suppose your new node publishes `127.0.0.1:49153`. Use the checks together so you can explain exactly what the setup proved.

| Check | What the example would show |
|---|---|
| `docker port` | The host port published by Docker for the node's API server. |
| `kubectl cluster-info` | An API response for the selected context at `https://127.0.0.1:49153`. Its port agrees with Docker's mapping. |
| `kubectl get nodes` | The cluster's node list and each node's readiness, including the one Ready node in this example. |
| `kubectl get pods --namespace kube-system` | The system Pod list. Look for the API server Pod to connect the API response to the component Kubernetes reports. |

With two clusters in the file, `kubectl config use-context` changes the default destination for later commands. **Lesson guidance.** Pass `--context` when you want to direct one request without changing that default. Read `kubectl version` for the selected server version and the client version separately. When cleaning up, pass the same private file to `kind delete cluster --name NAME --kubeconfig FILE` so kind updates the lab file.

## Section 5: Identify the failing layer

Kind creates a Docker container for each node. A `Ready` node is evidence that Kubernetes sees it as healthy and ready to accept Pods. A successful API request shows that your selected destination is reachable with the credentials you used for that request. Inspect the two signals separately.

| Observation | Lesson guidance |
|---|---|
| Docker reports a Client version but cannot reach its server. | Check the selected Docker context and start your local engine before retrying cluster creation. |
| Docker responds, but kind fails during creation. | Read the failing stage. If kind left a node behind, use kind's exported logs to inspect bootstrap. If Docker cannot pull an image, check access to the registry and local disk space. |
| The node is running, but your kubectl request fails or shows an unexpected version. | Check the current context and the selected server address. Compare it with the Docker port mapping before changing either cluster. |
| The API answers, but a node shows `NotReady`. | Inspect node details and events. API reachability and node readiness answer different questions. |
| A `LoadBalancer` Service has no external address in a plain kind cluster. | Check whether a load balancer implementation is installed. For a local application check, use a temporary port forward. It carries traffic from a local port to a Pod, which you can select through a Service. |

Kind binds the API to IPv4 loopback and chooses an available host port by default. A stopped node can make its API unreachable. **Lesson guidance.** Keep the default binding and record the actual port. If you see a connection error, check the Docker state and API destination independently.

## Did You Know?

Kind reports success when you ask it to delete a cluster that is already absent. A successful command alone gives you no evidence that you selected the right Docker daemon. **Lesson guidance.** Match the daemon and saved node IDs before deleting, then confirm the cluster names are absent.

## Common Mistakes

| Mistake | Lesson guidance |
|---|---|
| Treating a successful create command as a workload test | Read the node and system Pod lists first. Then run the workload-specific check. |
| Building an image on the host and expecting a Pod in kind to find it | Load the image into the named kind cluster or publish it to a registry the cluster can reach. |
| Switching context and assuming the kubectl executable changed | Read the client and server version lines separately. The context changes the server, not the client binary. |
| Treating an existing cluster name as proof of ownership | Confirm the daemon and recorded node identity before cleanup. If creation stopped before recording an ID, keep the workspace and investigate before doing anything destructive. |

## Quiz

<details>
<summary>The Kubernetes scheduler stops. Two Pods show Pending. One is unassigned and the other already has a node and is waiting for an image. Which Pod needs the scheduler to return? What about Pods already running?</summary>

The unassigned Pod still needs a scheduling decision. The assigned Pod needs the kubelet and runtime to finish container startup. Already running Pods have their assignments and do not need a new scheduler decision.

</details>

<details>
<summary>One teammate needs to reproduce a K3s-specific default. Another needs to show that replicas can land on separate kind workers. Which tool and topology fit each test?</summary>

Use k3d for the first test because it runs K3s. Use a multi-node kind configuration for the placement test. A spread test needs multiple eligible workers and evidence of where each replica lands. A single-node run can show that the cluster accepts and runs the workload at that scale.

</details>

<details>
<summary>Two requests using the same v1.37 kubectl client report different server versions. What evidence would tell you whether the result was intended?</summary>

Identify the context used for each request and its server address. Use the context that was current at the time or the explicit `--context` value. Compare each reported server version with the image pin for that context. The same executable can query both servers.

</details>

<details>
<summary>Docker reports a client version but cannot connect to its server. Kind reports the same connection error before any node starts. Which layer should you investigate first?</summary>

Check the selected Docker context and whether its local engine is running. Kubernetes has no node or API to query yet. A client version only tells you the Docker client executable ran.

</details>

## Hands-On Exercise

**Scenario.** A teammate sent you a report that quotes a Kubernetes version without naming the cluster. Produce a small record that ties two server versions to their contexts. Then simulate a local outage and show which cluster failed. Work in a fresh Bash shell on a local Docker engine you control, using the tools above. Run each block in order in that shell. Stop at an unexpected error and keep the workspace until you have identified any resources that need cleanup.

### Setup

Open a dedicated terminal and run `bash` to start a nested shell. Print the selected Docker context and confirm it is the local engine you want. The checks reject a Docker host override and require a Unix socket. The lesson writes its own kubeconfig in a private temporary directory and generates fresh cluster names from that directory's name. Save the Docker context, daemon ID, both names and the workspace path in your notes. Close the nested shell at the end to discard its environment variables.

```bash
[[ -z ${DOCKER_HOST:-} ]] || { echo 'Select a local Docker context without a DOCKER_HOST override.' >&2; exit 1; }
DOCKER_CONTEXT=$(docker context show) || exit 1
export DOCKER_CONTEXT KIND_EXPERIMENTAL_PROVIDER=docker
endpoint=$(docker context inspect "$DOCKER_CONTEXT" --format '{{.Endpoints.docker.Host}}') || exit 1
[[ $endpoint == unix:///* ]] || { echo 'Use a local Docker context with a Unix socket.' >&2; exit 1; }
docker version --format '{{.Server.Version}}' || exit 1
daemon_id=$(docker info --format '{{.ID}}') && [[ -n $daemon_id ]] || exit 1
kind_version=$(kind version) && [[ $kind_version == 'kind v0.33.0 '* ]] || { echo 'Install kind v0.33.0.' >&2; exit 1; }
client_version=$(kubectl version --client -o yaml) || exit 1
printf '%s\n' "$client_version" | grep -Eq '^  gitVersion: v1[.]37[.]' || { echo 'Install kubectl v1.37.x.' >&2; exit 1; }
lab_dir=$(mktemp -d "${TMPDIR:-/tmp}/kb11.XXXXXX") || exit 1
lab_suffix=$(printf '%s' "${lab_dir##*.}" | tr '[:upper:]' '[:lower:]')
primary="kb11-$lab_suffix"
compare="$primary-compare"
primary_image=kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5
compare_image=kindest/node:v1.36.4@sha256:099e049362a1526b2db71494e1947aae99bd16290d7c895f2b7ea312e3cbfaed
export KUBECONFIG="$lab_dir/config"
printf 'Docker context: %s\nDocker daemon ID: %s\nWorkspace: %s\nClusters: %s %s\n' "$DOCKER_CONTEXT" "$daemon_id" "$lab_dir" "$primary" "$compare"
```

### Tasks

1. Create the single-node cluster named by `$primary` using `$primary_image`. Save its control-plane container ID in `$lab_dir/primary.id`. Record the Docker-published API endpoint, the one node's readiness, and evidence that the API server Pod is visible.
2. Create the single-node cluster named by `$compare` using `$compare_image` and the same private kubeconfig. Save its control-plane container ID in `$lab_dir/compare.id`. Select `kind-$primary` first, then `kind-$compare`. Record both client and server versions for each selection and explain which line changes. Leave `kind-$compare` selected for Task 3.
3. Predict the result of reaching each API after the primary node stops. Stop only the recorded primary node and record its Docker state. Make an unqualified read as if you had forgotten to switch back. Identify which cluster answered. Then record the result of a request to each explicit context.
4. Remove both clusters from this run and verify that their names are absent from the cluster inventory.

### Hints

1. **Start with the layer.** The node runs inside Docker. Compare what the host publishes with what the client sees.
2. **Start with the selection.** A context changes where the request goes. Keep separate columns for the context and both version lines.
3. **Start with two observations.** A response can come from the wrong cluster. Which Docker state would distinguish that mistake from a stopped node?
4. **Start with ownership.** Find the daemon and saved container IDs before choosing what to remove.

<details>
<summary>Task 1. Find the API address and node status</summary>

Use the port mapping from `docker port` and the API address from `kubectl cluster-info`. If the addresses match but a node shows `NotReady`, the API already answers. Read the node's status and events next.

</details>

<details>
<summary>Task 2. Compare the current selections</summary>

Use `kubectl config get-contexts` to list the entries and `kubectl config use-context` to select one. A server version that matches the other image pin is a reason to check the selected context before recreating a cluster.

</details>

<details>
<summary>Task 3. Check what answered the request</summary>

Use `kubectl config current-context` and `kubectl config view --minify` to check the default target and its server. Use `docker inspect` on the saved primary ID to check its state. A successful response from the comparison cluster says nothing about reachability of the primary API.

</details>

<details>
<summary>Task 4. Check a refusal before repeating cleanup</summary>

If the daemon check fails, compare the selected Docker context with your notes before retrying. If a node ID differs, stop. The cluster name alone cannot identify your original container. Use `kind get clusters` to confirm the inventory after successful deletion.

</details>

### Transfer to a new failure

Use your observations from Task 3. Tomorrow a local API query fails and a teammate says the node is still running. You have the original loopback endpoint and the current kubeconfig. Name your first check and what you would conclude if it reveals a different port. What would you ask your teammate to check if they have access to Docker and you only have the kubeconfig?

<details>
<summary>Check your first diagnostic step</summary>

Compare the current context's server address with the recorded endpoint. A different port is evidence to investigate which cluster the context selects and whether the node was recreated. Ask your teammate to check the published API port and the node's Docker ID. That gives you an independent address and identity to compare with your notes. A running Docker container by itself gives you no proof that an API server is responding.

</details>

### Success Criteria

- [ ] My notes tie the primary context to a reachable loopback endpoint, one Ready node, and a visible API server Pod.
- [ ] My notes name both contexts and report one client minor and two different server versions.
- [ ] I can explain the primary failure using the node's Docker state and the comparison cluster's successful response.
- [ ] Both lesson cluster names are absent after cleanup, and I can name a different first check for the transfer case.

### Solutions

<details>
<summary>Task 1. Verify the primary cluster</summary>

Check for a collision, create the pinned single-node cluster, and save the node ID after successful creation. If creation stops before the ID is recorded, keep the workspace and inspect the failing stage. Treat an unrecorded node as unconfirmed.

```bash
clusters=$(kind get clusters) || exit 1
if grep -Fxq "$primary" <<< "$clusters"; then echo 'Cluster name exists. Start a fresh lesson.' >&2; exit 1; fi
kind create cluster --name "$primary" --kubeconfig "$KUBECONFIG" --wait 120s --image "$primary_image" || exit 1
primary_id=$(docker inspect --type container --format '{{.Id}}' "$primary-control-plane") && [[ -n $primary_id ]] || exit 1
printf '%s\n' "$primary_id" > "$lab_dir/primary.id"
kubectl cluster-info --context "kind-$primary"
docker port "$primary_id" 6443/tcp
kubectl get nodes --context "kind-$primary"
kubectl get pods --context "kind-$primary" --namespace kube-system
```

Expect the two endpoint reports to show the same numeric port on `127.0.0.1`. The node list should have one Ready node, and the system Pod list should contain the API server Pod. These observations distinguish the host port mapping, Kubernetes readiness, and the API object for the control-plane component.

</details>

<details>
<summary>Task 2. Compare two server versions in one file</summary>

Create a second cluster with the older image. View the kubeconfig with the default redaction, then select each context in the private file and record its reply. The cluster and user entries for each kind context use that context's name. Keep the redacted view local because it still includes context names and server addresses.

```bash
clusters=$(kind get clusters) || exit 1
if grep -Fxq "$compare" <<< "$clusters"; then echo 'Comparison name exists. Stop and clean up the primary.' >&2; exit 1; fi
kind create cluster --name "$compare" --kubeconfig "$KUBECONFIG" --wait 120s --image "$compare_image" || exit 1
compare_id=$(docker inspect --type container --format '{{.Id}}' "$compare-control-plane") && [[ -n $compare_id ]] || exit 1
printf '%s\n' "$compare_id" > "$lab_dir/compare.id"
kubectl config view
kubectl config get-contexts
kubectl config use-context "kind-$primary" || exit 1
kubectl version
kubectl config use-context "kind-$compare" || exit 1
kubectl version
```

Expect the first selection to report server `v1.37.0` and the second to report `v1.36.4`. Both commands should report the same v1.37 client. If the servers are reversed, compare the selected context names before changing any image pin.

</details>

<details>
<summary>Task 3. Observe one API failure</summary>

Check the daemon ID again and use the recorded primary container ID. Stopping that node stops the only control plane for the primary cluster. After checking Docker's state, the first API read uses your current context. Record which cluster answered before making the explicit requests.

```bash
if [[ $(docker info --format '{{.ID}}') != "$daemon_id" ]]; then echo 'Docker daemon changed. Stop.' >&2; exit 1; fi
[[ -n $primary_id && $primary_id == "$(cat "$lab_dir/primary.id")" ]] || { echo 'Primary node record missing. Stop.' >&2; exit 1; }
docker stop "$primary_id"
docker inspect --type container --format '{{.State.Status}}' "$primary_id"
kubectl get nodes
kubectl config current-context
kubectl config view --minify
```

The unqualified read should show the comparison node because its context is still current. This next request names the primary context and is expected to fail. The timeout bounds the wait. Look for an error connecting to the primary API endpoint.

```bash
kubectl get nodes --context "kind-$primary" --request-timeout=5s
```

Now check the other API. It should still show one Ready node. The stopped container and the two different replies are the evidence for your diagnosis.

```bash
kubectl get nodes --context "kind-$compare" --request-timeout=5s
```

</details>

<details>
<summary>Task 4. Delete the two lesson clusters</summary>

**Lesson guidance.** Check the daemon and each saved node ID before using its cluster name for deletion. Kind can return success for a missing cluster, so check the inventory. If the shell closes during cleanup, keep the workspace and your notes. In a nested Bash shell, restore `lab_dir`, `primary`, `compare` and `daemon_id` from your notes. Verify `DOCKER_HOST` is unset. Export the recorded `DOCKER_CONTEXT`, `KIND_EXPERIMENTAL_PROVIDER=docker`, and `KUBECONFIG="$lab_dir/config"` before retrying. Use the original daemon ID and node ID files for the checks. The loop skips a cluster only when a successful inventory confirms that its name is absent.

```bash
if [[ -z ${daemon_id:-} || $(docker info --format '{{.ID}}') != "$daemon_id" ]]; then echo 'Docker daemon changed. Stop.' >&2; exit 1; fi
[[ -d ${lab_dir:?} && ${KUBECONFIG:?} == "$lab_dir/config" ]] || exit 1
for target in primary compare; do
  cluster=${!target}
  clusters=$(kind get clusters) || exit 1
  if ! grep -Fxq "${cluster:?}" <<< "$clusters"; then continue; fi
  recorded_id=$(cat "$lab_dir/$target.id") && [[ -n $recorded_id ]] || exit 1
  current_id=$(docker inspect --type container --format '{{.Id}}' "$cluster-control-plane") || exit 1
  [[ $current_id == "$recorded_id" ]] || { echo 'Node identity changed. Stop.' >&2; exit 1; }
  kind delete cluster --name "$cluster" --kubeconfig "$KUBECONFIG" || exit 1
done
clusters=$(kind get clusters) || exit 1
if grep -Fxq -e "$primary" -e "$compare" <<< "$clusters"; then echo 'A lesson cluster still exists. Keep the workspace.' >&2; exit 1; fi
printf 'Deleted lesson clusters: %s %s\n' "$primary" "$compare"
```

After the inventory confirms both names are absent, remove the private workspace. Close the Bash shell to return to the parent terminal's settings.

```bash
[[ -d $lab_dir && $KUBECONFIG == "$lab_dir/config" ]] || exit 1
if [[ -f $KUBECONFIG ]]; then rm -- "$KUBECONFIG" || exit 1; fi
for record in "$lab_dir/primary.id" "$lab_dir/compare.id"; do if [[ -f $record ]]; then rm -- "$record" || exit 1; fi; done
rmdir -- "$lab_dir"
```

</details>

## Sources

- [Kubernetes Components](https://kubernetes.io/docs/concepts/overview/components/)
- [Organizing Cluster Access Using kubeconfig Files](https://kubernetes.io/docs/concepts/configuration/organize-cluster-access-kubeconfig/)
- [Kubernetes Version Skew Policy](https://kubernetes.io/releases/version-skew-policy/)
- [kind Quick Start](https://kind.sigs.k8s.io/docs/user/quick-start/)
- [kind Configuration](https://kind.sigs.k8s.io/docs/user/configuration/)
- [Docker contexts](https://docs.docker.com/engine/manage-resources/contexts/)

## Next Module

[Module 1.2: kubectl Basics](/prerequisites/kubernetes-basics/module-1.2-kubectl-basics/) continues with resource inspection and command-line practice.
