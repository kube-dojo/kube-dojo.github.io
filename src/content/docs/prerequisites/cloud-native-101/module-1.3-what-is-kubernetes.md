---
revision_pending: false
title: "Module 1.3: What Is Kubernetes?"
slug: prerequisites/cloud-native-101/module-1.3-what-is-kubernetes
sidebar:
  order: 4
---
> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 60–80 minutes (reading and hands-on practice)
>
> **Prerequisites**: [What Are Containers?](../module-1.1-what-are-containers/) and [Docker Fundamentals](../module-1.2-docker-fundamentals/). You should be able to explain why an application is packaged as a container image and recognize a basic Docker command.

## What You'll Be Able to Do

- Decide when a workload needs orchestration by comparing recovery, deployment frequency and operating effort.
- Use API access, node assignment and Pod status to identify which part of the cluster to inspect.
- Predict what changes after a container crash, Pod deletion, node loss, a replica count change or a Deployment update.
- Compare the responsibilities of a team running its own control plane with those of a team using a managed service.

## Why this module matters

**Hypothetical scenario.** A retailer runs checkout containers on one server. During a sale the server fails. The application image is still available, but the team has to start it on another machine and point clients there. How would the team know it had brought back enough capacity?

Docker restart policies can restart a container on its host. Docker Compose can also give services names that other containers on the same Compose network can use. In this example neither mechanism places a replacement on a second machine when the first is gone. That is a placement and recovery problem, even though the image already works.

Kubernetes is an open-source platform for managing containerized workloads and services. You declare the desired state, such as three copies of a checkout application. Kubernetes controllers are control loops that watch the state of the cluster and make or request changes to move it closer to that desired state. The shared API lets the team inspect the request and its progress.

## What the cluster does with a request

A node is a physical or virtual machine in the cluster. A Pod is the smallest deployable unit in Kubernetes. One Pod can contain more than one container. Containers in a Pod share the Pod's network identity, including its IP address and port space. Kubernetes places the whole Pod on one node.

A Deployment describes a Pod template and the desired number of copies, called replicas. A ReplicaSet is the resource that maintains a replica count. A Deployment sets the replica counts of its ReplicaSets, including during updates.

Here is what happens when you ask for three web Pods using a Deployment.

| Step | Component | What it does |
| --- | --- | --- |
| 1 | API server | Receives the request. If the request is valid and permitted, the API server records the Deployment in etcd, the backing store for Kubernetes API data. |
| 2 | Controllers | The Deployment controller manages a ReplicaSet. The ReplicaSet controller creates the missing Pods from the template. The controller manager runs these control loops. |
| 3 | Scheduler | Finds an eligible node for each unassigned Pod and records the assignment through the API. Resource requests and placement constraints can leave a Pod without an eligible node. |
| 4 | Kubelet and container runtime | The kubelet on the assigned node makes sure the Pod's containers run. It uses the container runtime to run them and reports Pod status to the API server. |

Steps 1–3 are control plane work. The kubelet and runtime carry out the local work on the node. `kubectl` is the command-line client for the Kubernetes API. It uses a kubeconfig file to determine which cluster to contact and find its API address. A command that reads a resource through the API can work without a direct login to the node running the workload.

**Predict.** The API server and the worker nodes are reachable, but the scheduler has stopped. Can you read an existing Pod? Where does a new Pod's progress stop?

<details>
<summary>Check the component responsibilities</summary>

Yes. Reading the existing Pod is a request to the API server, which is still reachable. A new Pod that needs placement stays Pending without a node until a scheduler runs and assigns one. The scheduler ignores a Pod whose `nodeName` field, its node assignment, is already set, and the kubelet on that node makes sure its containers run.

</details>

## Recovery, changes and stable access

There are two levels of recovery. Suppose a web container exits with an error and its Pod's restart policy allows a restart. The kubelet can start a new container in the same Pod on the same node. If the container keeps failing, the kubelet delays further restarts. If someone deletes a Pod managed by a ReplicaSet, the ReplicaSet controller creates a replacement Pod that needs a node assignment. Deleting a standalone Pod leaves no ReplicaSet to replace it.

If a node loses power, the control plane can detect the loss of heartbeats and mark the node unreachable. A toleration can let a Pod stay assigned to an unreachable node for a while before Kubernetes evicts it. Once affected Pods are evicted, a ReplicaSet can create replacements for the Pods it manages. The scheduler still needs another eligible node with capacity.

When you raise a Deployment's replica count from three to six, its ReplicaSet can create the extra Pods. When you change the Pod template, such as its container image, a Deployment using the rolling update strategy shifts replicas from the old template to the new one. Watch rollout status. A new Pod can fail to start or become ready even after the API accepts the change.

A Service gives clients a stable endpoint, such as a DNS name, for a changing set of Pods. A Service selector matches Pods by label. For example, a Service with selector `app: checkout` selects Pods with the label `app: checkout`. Kubernetes tracks matching backends as Pods come and go. A readiness probe checks whether a container is ready for traffic. A failed readiness probe can keep the Pod out of the Service's ready backends.

## Did You Know?

A Kubernetes cluster can run on a single machine with Pods allowed on the control plane node, though a single-machine learning environment has a single point of failure. If that machine fails, the control plane stops with the workload, so nothing can start replacement Pods. In a cluster whose control plane keeps running, a controller can replace the Pods it manages from a failed node, and the scheduler places them onto a healthy node.

## Common mistakes when diagnosing a cluster

| Observation | Evidence to inspect next |
| --- | --- |
| The client cannot connect to the API. | Check the selected cluster and the connection to its API server. Existing Pods and Services can keep working while the API server is down, unless they depend on the Kubernetes API. |
| A Pod is Pending with no node assignment. | Read the scheduling events. Look for an unmet resource request or placement constraint. |
| A Pod has a node assignment but is still Pending. | Look at its events and container state. The image may still be pulling, or the container may have failed to start. |
| A client cannot reach the Pods through their Service. | Compare the Service selector to the Pod labels, then check whether the matching Pods are ready. |

## Where Kubernetes runs

A local cluster lets you practice with the API on a machine you control. A production decision starts with a different question: who will operate the control plane and respond when it fails?

| Environment | Who does the work? | Decision to make |
| --- | --- | --- |
| Local practice | You start and remove a test cluster on your machine. | Use it to learn the API and observe resources. A production cluster needs its own planning for availability and changing demand. |
| Managed production | The provider operates the control plane. Workload and access decisions remain with the team. Node and upgrade duties depend on the service and mode. | Ask who handles upgrades, backups and outages in the mode you are considering. |
| Self-managed production | Your team operates the control plane and nodes. Plan for upgrades, backups of cluster data and recovery. | Identify the control you need and the people who will handle incidents. |

> **Tool snapshot, December 2026.** Check the linked documentation before choosing versions or a service mode.

| What you need | Examples |
| --- | --- |
| A practice cluster | [kind](https://kind.sigs.k8s.io/docs/user/quick-start/) uses containers as nodes. [minikube](https://minikube.sigs.k8s.io/docs/start/) uses a virtual machine or a container driver. |
| A provider-operated control plane | [Amazon EKS](https://docs.aws.amazon.com/eks/latest/userguide/what-is-eks.html), [Azure AKS](https://learn.microsoft.com/en-us/azure/aks/what-is-aks) and [Google Kubernetes Engine](https://docs.cloud.google.com/kubernetes-engine/docs/concepts/kubernetes-engine-overview). |
| A tool to bootstrap a cluster your team operates | [kubeadm](https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/create-cluster-kubeadm/). |
| The setup used in this exercise | [kind v0.33.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) with the release's Kubernetes v1.37.0 node image. Use [kubectl v1.37.x](https://kubernetes.io/docs/tasks/tools/) for this cluster. |

## Decide whether you need orchestration

Start with the failure or change you need to handle. For a single internal report that can wait for an operator to restore it, a VM or a managed application service may be enough. For checkout, suppose losing a host must trigger replacement on another host, clients need one stable address and the team ships regularly. Deployment and Service address those repeated coordination tasks. Compare that benefit with the operating effort of the cluster and the cost of the same capabilities on a managed application service.

Run the decision in both directions. Name a failure that the simpler environment can tolerate and a recurring operation that would justify the additional platform. Ask the same question about team capacity. Who responds if the control plane cannot accept deployments during a release?

## Quiz

<details>
<summary>Your laptop cannot reach the API. A colleague can still open the app. Which connection would you investigate?</summary>

Investigate the laptop's connection to the API server. The successful app request shows that the app can be reached along a different path. Check which API endpoint the laptop's kubeconfig selects before changing the workload.

</details>

<details>
<summary>A worker goes offline. The other nodes are full. What can recovery accomplish?</summary>

Once the affected managed Pods are evicted, their controllers can create replacements. The scheduler still needs eligible capacity for those Pods. Adding a replacement object and finding somewhere to run it are separate steps.

</details>

<details>
<summary>The API accepts a Deployment update. The new containers start, but their readiness probes fail. What should you check before calling the release complete?</summary>

Check rollout status and the new Pods' readiness failures. A running container can still be unready. A Deployment can wait for its new replicas to become available even after the API accepts its new template.

</details>

<details>
<summary>A team needs frequent releases and automatic replacement across hosts. It has no one to maintain the control plane. What would you compare?</summary>

Compare a managed Kubernetes mode with a managed application service that meets the same replacement and rollout needs. If the team needs Kubernetes, check which control plane and node duties the provider takes on and who will own the workloads and their access policies.

</details>

<details>
<summary>You raise the Deployment's desired count from one to two. At the same time, the existing Pod's web container exits with an error. What can change at each level?</summary>

The ReplicaSet can create a second Pod once the desired count changes. The kubelet can restart the existing Pod's container according to its restart policy. The first action changes the number of Pods. The second keeps the existing Pod and changes its running container.

</details>

## Hands-On Exercise

**Task.** A teammate thinks deleting any Pod will cause it to reappear. Test that prediction in two cases. Use cluster output to explain what happened at each step.

### Setup

Use a fresh Bash terminal on a machine with local Docker, kind and kubectl ready. For Docker and kind installation, see [Set up the tools for your platform](/prerequisites/kubernetes-basics/module-1.1-first-cluster/#set-up-the-tools-for-your-platform). Use the kubectl version in this page's tool snapshot. Confirm Docker points to your local practice machine and that you can pull images from Docker Hub. Keep that Docker setup and the same terminal for the exercise and cleanup.

This setup creates a fresh kind cluster with its own kubeconfig. The shell function `labctl` runs kubectl with that file. Keep the printed name and path until cleanup. If setup reports an error, stop there and read it before continuing.

```bash
LAB_DOCKER_ID=$(docker info --format '{{.ID}}')
LAB_DIR=$(mktemp -d "${TMPDIR:-/tmp}/cn101.XXXXXXXX")
LAB_CLUSTER=$(printf 'cn101-%s' "${LAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
LAB_KUBECONFIG="${LAB_DIR:+$LAB_DIR/kubeconfig}"
LAB_IMAGE=nginx:1.30.8@sha256:755983e0e0e568e4c86297cc91485d7a6f9fb73e42d8a19cdba3eac9e8b8cfc9
printf 'Lab cluster: %s\nLab kubeconfig: %s\n' "$LAB_CLUSTER" "$LAB_KUBECONFIG"
LAB_CREATED=no
[[ -n "$LAB_DOCKER_ID" && -d "$LAB_DIR" ]] &&
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$LAB_CLUSTER" \
    --kubeconfig "$LAB_KUBECONFIG" --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 && LAB_CREATED=yes
labctl() { command kubectl --kubeconfig "${LAB_KUBECONFIG:?Run Setup first}" "$@"; }
labctl version
```

Look for both client and server versions. If the server version is missing and kubectl reports a connection error, stop and check the kind setup output and the kubeconfig path before continuing.

### Task 1. Read the cluster

A namespace groups resources and gives their names a scope. The option `-n kube-system` selects the `kube-system` namespace for the Pod listing.

```bash
labctl get nodes
labctl get pods -n kube-system
labctl get namespaces
```

Find the node name and whether its status is `Ready`. Find a system Pod whose name includes `kube-apiserver`. Which earlier step can you connect to that Pod? Finally, find `default` and `kube-system` in the namespace list.

<details>
<summary>Check what the listings show</summary>

The local node runs the API server in this cluster. The API server handled the three read requests. The `kube-system` namespace holds objects Kubernetes creates for the cluster itself.

</details>

### Task 2. Create and delete a standalone Pod

```bash
labctl run hello --image="$LAB_IMAGE" --restart=Never
labctl wait --for=condition=Ready pod/hello --timeout=120s
labctl describe pod hello
```

Find the Node and container State fields. Which entry shows placement? Which shows that the container started? If the wait times out, run the describe command and start with the first hint.

<details>
<summary>Hint 1. Find the assignment</summary>

Look for `Node:`. A node name shows where the Pod was assigned. If there is no assignment, look for a scheduling event in `Events:`.

</details>

<details>
<summary>Hint 2. Check the assigned Pod</summary>

Look in the container's `State:` for `Running` or `Waiting`. If it is waiting, read the reason and the latest events. An image pull error is evidence about starting the container on its assigned node.

</details>

Predict whether the Pod will return. Delete it and check the listing.

```bash
labctl delete pod hello --timeout=120s
labctl get pods
```

The `hello` row should disappear. There is no ReplicaSet declaring that `hello` should exist. Keep that result for comparison with the next task.

### Task 3. Delete a Pod managed by a Deployment

Ask for one replica of the same image, then record the name of the Pod. The command `labctl create deployment web` gives the Pod the label `app=web`. The option `-l app=web` selects Pods with that label.

```bash
labctl create deployment web --image="$LAB_IMAGE" --replicas=1
labctl rollout status deployment/web --timeout=120s
FIRST_POD=$(labctl get pods -l app=web -o name)
printf 'Before deletion: %s\n' "$FIRST_POD"
```

Predict what the controller will do. Delete the Pod you recorded, wait for a ready Pod with the same label, then compare the names.

```bash
labctl delete "${FIRST_POD:?Record the Pod name first}" --timeout=120s
labctl wait --for=create --for=condition=Ready pod -l app=web --timeout=120s
labctl get pods -l app=web -o name
```

Expect one different Pod name. The Deployment still asks for one replica, and its ReplicaSet creates a replacement when the first Pod is deleted.

### Cleanup

In the same terminal, delete the cluster created in Setup and remove its local kubeconfig files. Cleanup derives the cluster name from the run directory and checks that Docker is still talking to the daemon used by Setup. If cleanup reports an error, keep the printed name and path and resolve the error before retrying.

```bash
lab_cleanup() {
  local cluster daemon
  if [[ ${LAB_CREATED:-} != yes || ! ${LAB_DIR:-} =~ ^.*/cn101\.[A-Za-z0-9]{8}$ ]]; then
    echo 'This terminal has no completed lab setup.' >&2
    return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}') || [[ $daemon != "$LAB_DOCKER_ID" ]]; then
    echo 'Use the same Docker daemon as Setup before retrying.' >&2
    return 1
  fi
  cluster=$(printf 'cn101-%s' "${LAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$cluster" \
    --kubeconfig "$LAB_DIR/kubeconfig" || return
  rm -f -- "$LAB_DIR/kubeconfig" "$LAB_DIR/kubeconfig.lock" && rmdir -- "$LAB_DIR"
}
lab_cleanup
```

Check that the exact printed name is absent from the following list, then close the terminal.

```bash
KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters
```

### Practice Pod diagnosis and stable access

Use the observations from the lab to diagnose two Pods and plan how clients should reach a replacement. The first Pod has no node assignment. The second has a node name and reports `ErrImagePull`. Which observations would you collect before changing either resource?

<details>
<summary>Check which handoff to inspect for each Pod</summary>

Read the scheduling events for the first Pod. An unmet resource request or placement constraint could explain the missing assignment. For the second Pod, compare the image reference in the Pod with the image you intended to pull. Read the pull event for the reason.

</details>

If a client remembered the deleted Deployment Pod's IP address, how could you keep the client's configuration stable through the replacement? Name the object and the selector it would use in this exercise.

<details>
<summary>Check the stable address and selector</summary>

Use a Service with selector `app: web` and point the client at the Service name. The replacement Pod carries the same label from the Deployment's template. It can become a backend without a change to the client's configuration.

</details>

### Success criteria

- Identify the server version that shows API access and the `Node:` field that shows Pod placement.
- Record that `hello` stayed absent, and compare the replacement Pod's name with the name you recorded before deletion.
- Explain why the two deletions had different results, and how a client could use a stable name while Pods change.
- Confirm the lab cluster is gone.

## Sources

- [Kubernetes overview](https://kubernetes.io/docs/concepts/overview/)
- [Kubernetes components](https://kubernetes.io/docs/concepts/overview/components/)
- [Pods](https://kubernetes.io/docs/concepts/workloads/pods/) and [Pod lifecycle](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)
- [Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) and [ReplicaSets](https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/)
- [Services](https://kubernetes.io/docs/concepts/services-networking/service/) and [DNS for Services and Pods](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/)
- [Kubernetes production environments](https://kubernetes.io/docs/setup/production-environment/)

## Next Module

[Module 1.4: The Cloud Native Ecosystem](../module-1.4-cloud-native-ecosystem/)
