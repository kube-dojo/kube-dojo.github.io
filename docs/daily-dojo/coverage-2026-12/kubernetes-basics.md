# Coverage tables: Kubernetes Basics

Part of the [coverage review](../coverage-review-2026-12.md), which explains the ratings. "Practised in" lists every place that asks the learner for the idea: a unit question, the lesson quiz, a prediction in the text, or the lab. The last column names the unit that is missing, or the present unit that needs one more question. An outcome row lists every unit whose question practises part of it.

## Module 1.1: Your First Cluster

Pack `kubernetes-basics-module-1.1`: 5 units, 3 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Create a version-pinned kind cluster and verify API, node and system Pods** | unit 4 | **partly practised** | |
| The kind node image sets the cluster's Kubernetes version; name it with `--image` and a digest to reproduce that version. | quiz 3; lab | **unit missing** | `pin-the-version` |
| `--kubeconfig` and `--wait` decide where kind writes access and how long it waits for the control plane. | lab | better in the lab |  |
| Node readiness is read from `kubectl get nodes`; an API answer or published port does not show it. | unit 4; lab | practised |  |
| A successful create command proves no workload: read nodes and system Pods, then run the workload's own check. | lab | **question missing** | unit 4 |
| The `kube-apiserver-` entry in `kube-system` is a mirror Pod that makes the kubelet-managed API server visible. | lab | leave in the lesson |  |
| **O2. Choose a local tool and node topology for the behavior to test** | unit 2 | **partly practised** | |
| A single node is enough to test API acceptance; tests of placement across nodes need workers. | unit 2; quiz 2; prediction | practised |  |
| Extra workers do not force spreading, so a placement test must check which node each replica runs on. | unit 2; quiz 2; prediction | practised |  |
| All kind nodes share one host, so a multi-node kind cluster cannot survive or test loss of that host. | nothing | **question missing** | unit 2 |
| Pick the local tool whose distribution matches the target: k3d for a K3s default, kind for multi-node placement. | quiz 2 | **unit missing** | `match-the-tool` |
| minikube's driver decides whether its environment is a container or a virtual machine. | nothing | leave in the lesson |  |
| **O3. Tell Docker, kubeconfig, API and node readiness failures apart from observations** | unit 3, 4, 5 | **partly practised** | |
| An unexpected server version points first to the selected context, not to the kubectl binary or a broken cluster. | unit 3; quiz 3; lab | practised |  |
| If the node runs but kubectl fails, compare the selected context's server address with the port Docker publishes. | lab | **question missing** | unit 5 |
| If Docker's client answers but its server does not, check the Docker context and engine before anything in Kubernetes. | unit 5; quiz 4 | practised |  |
| If Docker responds but kind fails during creation, read kind's error and export logs from a node left behind. | nothing | leave in the lesson |  |
| If the API answers and a node is `NotReady`, inspect its conditions with `kubectl describe node`. | unit 5; lab | practised |  |
| A stopped node container takes its API away; check Docker's node state and the API destination separately. | lab | **question missing** | unit 5 |
| **O4. Predict what a scheduler outage does to new and existing Pods** | unit 1 | **partly practised** | |
| With only the scheduler down, the API stores a new Deployment and controllers create its Pod, which waits without a node. | unit 1; prediction | practised |  |
| A Pending Pod with a node is waiting for that node's kubelet and runtime, not for the scheduler. | unit 1; quiz 1 | practised |  |
| Pods that already run on a node keep running while the scheduler is down. | quiz 1; prediction | **question missing** | unit 1 |
| **O5. Compare two clusters through a private kubeconfig and clean up your own clusters** | unit 3 | **partly practised** | |
| A kubeconfig context names a cluster entry (address, trust), a user entry (credentials) and an optional namespace. | lab | leave in the lesson |  |
| `--context` directs one request; `use-context` changes the stored default, so every later unqualified command follows it. | quiz 3; lab | **question missing** | unit 3 |
| `kind delete cluster` succeeds even for an absent name, so only daemon and inventory checks prove the cleanup. | lab | **unit missing** | `delete-and-prove` |
| A matching cluster name does not prove it is yours; compare daemon and recorded node ID before deleting. | lab | **unit missing** | `delete-and-prove` |
| **Serves no stated outcome** | | | |
| The API server exposes the API and etcd stores cluster data. | nothing | leave in the lesson |  |
| Kubernetes supports kubectl within one minor version of the API server, older or newer. | nothing | leave in the lesson |  |
| A plain kind cluster gives a `LoadBalancer` Service no external address; port forwarding serves a local check. | nothing | leave in the lesson |  |
| kind binds the API to loopback on a host port it chooses; keep that binding. | lab | leave in the lesson |  |
| An image built on the host is not in kind nodes; load it into the cluster or publish it. | nothing | leave in the lesson |  |
| Kubeconfig files hold credentials; `config view` redacts them and `--raw` does not. | lab | leave in the lesson |  |
| Docker, kind and kubectl are installed per platform and checked before the first cluster. | lab | leave in the lesson |  |

## Module 1.2: kubectl Basics

Pack `kubernetes-basics-module-1.2`: 6 units, 6 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Verify cluster and namespace before a change and preview what the server would accept** | unit 1, 5 | **partly practised** | |
| Without a namespace flag a listing reads the context's namespace or `default`, so an empty result does not mean an empty cluster. | unit 1 | practised |  |
| `--context` and `-n` aim one command at a verified cluster and namespace without changing the saved defaults. | unit 1; quiz 1 | practised |  |
| Client dry-run only builds the object; server dry-run has the API server validate and admit it, storing nothing. | lab | **question missing** | unit 5 |
| `kubectl diff` exits 0 for no difference, 1 for differences and above 1 for an error. | unit 5 | practised |  |
| **O2. Trace a failure to one Pod and choose the next check by symptom** | unit 2, 3 | **partly practised** | |
| `Unauthorized` means your credential was rejected before any listing; it says nothing about the Pods. | prediction | **unit missing** | `rejected-request` |
| A successful update only stores the request; rollout status and readiness show whether the new Pods serve. | lab | **unit missing** | `success-is-not-ready` |
| Old Pods can stay Ready while the new image fails, so inspect the Pod that requests the new image. | lab | **unit missing** | `success-is-not-ready` |
| Go from the `get` summary to `describe` for one Pod's node, container state and Events. | unit 2; quiz 5; lab | practised |  |
| With `ImagePullBackOff` from the first start the container never ran, so read Events and the image name, not logs. | unit 2; lab | practised |  |
| Pending with no node points to the scheduler's reason; Pending on a node with `ErrImagePull` points to the image. | unit 3; quiz 5 | practised |  |
| A running container that stays not ready calls for the readiness probe results; readiness affects its Service traffic. | nothing | **question missing** | unit 3 |
| After a restart, read the last termination state and `kubectl logs --previous`, not only the current logs. | unit 3; quiz 2 | practised |  |
| **O3. Choose between imperative command, manifest and Server-Side Apply** | unit 6 | **partly practised** | |
| Use an imperative command for a disposable experiment and a reviewed manifest for a change teammates must repeat. | quiz 3; lab | **unit missing** | `pick-change-method` |
| A live edit to a Git-managed field gets overwritten, so a lasting change goes into the declared configuration. | quiz 3 | **unit missing** | `pick-change-method` |
| A Server-Side Apply conflict means another manager owns the field: agree who sets it before changing ownership. | unit 6; quiz 3 | practised |  |
| **O4. Choose an output format and extract needed fields** | unit 4 | **partly practised** | |
| Pick the output for the reader: table or wide for a glance, YAML for the object, explicit fields for a script. | lab | **unit missing** | `pick-output-format` |
| Selectors filter on the API server; JSONPath and `--sort-by` only shape what kubectl received. | unit 4; quiz 4; lab | practised |  |
| Write a JSONPath range or custom columns to print chosen fields for each object. | quiz 4; lab | better in the lab |  |
| **O5. Deploy, inspect and repair workloads, check one Pod by tunnel and verify cleanup** | unit 2 | **partly practised** | |
| `kubectl exec` runs a command in a container, and a shell must exist there to open one. | lab | better in the lab |  |
| `port-forward` reaches one selected Pod, so a good answer does not test the Service or the other Pods. | lab | **unit missing** | `tunnel-tests-one-pod` |
| An object stuck in deletion waits for finalizers; inspect them and the controller that must finish the cleanup. | nothing | **unit missing** | `stuck-in-deletion` |
| Force-deleting a Pod can remove its API object while its process still runs on the node. | nothing | **unit missing** | `stuck-in-deletion` |
| A Deployment's Pods are owned by a ReplicaSet, which the Deployment manages. | lab | better in the lab |  |
| Repair an image with `set image`, wait for the rollout, then read the ready replica count. | lab | better in the lab |  |
| Delete the namespace and cluster only after their recorded IDs match, then confirm both are absent. | lab | better in the lab |  |
| **Serves no stated outcome** | | | |
| A write passes authentication, authorization and admission, then controllers, scheduler and kubelet act on the stored state. | nothing | leave in the lesson |  |
| `kubectl explain` describes fields and `kubectl api-resources` lists the types a server exposes. | lab | leave in the lesson |  |
| `kubectl get all` covers a category of resource types, so check other types individually. | nothing | leave in the lesson |  |
| When the tunnel works and the Service fails, check the Service's selected Pods, EndpointSlices and target port. | lab | leave in the lesson |  |
| Client-side apply computes its patch from the live object, the file and the last-applied annotation. | nothing | leave in the lesson |  |
| Redirecting dry-run output to an existing file still empties that file. | nothing | leave in the lesson |  |

## Module 1.3: Pods - The Atomic Unit

Pack `kubernetes-basics-module-1.3`: 6 units, 15 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Diagnose Pod lifecycle failures from events, logs, exit codes and states** | unit 6 | **partly practised** | |
| A sandbox or network setup failure shows in Events before any application log exists. | nothing | leave in the lesson |  |
| `Pending` with `PodScheduled=False` still waits for a node, so read the scheduling Events. | quiz 1 | leave in the lesson |  |
| An image pull failure leaves no logs from that start; read the pull error in Events. | quiz 9; lab | leave in the lesson |  |
| `CreateContainerConfigError` points to a missing configuration object or key named in Events, not to the application. | quiz 9 | **unit missing** | `config-reference-error` |
| `CrashLoopBackOff` means a process ran and failed: read its last state and previous log for the cause. | unit 6; quiz 9; lab | practised |  |
| The reason `OOMKilled` proves a memory kill; exit code 137 alone shows only a `SIGKILL`. | quiz 4; lab | **question missing** | unit 6 |
| **O2. Design multi-container Pods: helper patterns, shared volume, localhost, ephemeral containers** | unit 1, 5 | **partly practised** | |
| Programs that scale independently belong in separate Pods; a helper that every copy needs belongs in the same Pod. | nothing | **unit missing** | `one-pod-or-two` |
| Containers in one Pod share the network: they reach each other on `localhost` and cannot both bind one port. | unit 1; quiz 6; prediction; lab | practised |  |
| Each container has its own filesystem; one volume mounted in both shares files, even at different paths. | quiz 2; lab | **unit missing** | `share-files-by-volume` |
| A sidecar supports the application, an ambassador forwards its outgoing calls, an adapter converts its data for other tools. | quiz 2, 8 | **unit missing** | `pick-helper-pattern` |
| Regular init containers run in order and must finish, so one that keeps running blocks the application. | quiz 8 | **unit missing** | `init-or-sidecar` |
| `restartPolicy: Always` on an entry under `initContainers` makes it a native sidecar that runs beside the application. | nothing | **unit missing** | `init-or-sidecar` |
| When the application image has no shell, attach an ephemeral container with `kubectl debug` instead of changing the workload. | quiz 8 | **unit missing** | `add-a-debug-container` |
| A PersistentVolume outlives the Pod; an `emptyDir` does not follow a replacement Pod. | unit 5; lab | practised |  |
| A container restart keeps the Pod's UID and `emptyDir`; a replacement Pod has a new UID and an empty volume. | lab | **question missing** | unit 5 |
| **O3. Predict scheduling and resource pressure: requests, limits, QoS, throttling, taints, affinity** | unit 4 | **partly practised** | |
| One eligible node must fit the whole request, and the scheduler counts requests, not current use or cluster totals. | unit 4; quiz 1 | practised |  |
| Reaching a CPU limit slows a container; exceeding a memory limit can get it killed. | quiz 4, 10; lab | **unit missing** | `what-a-limit-does` |
| An OOM kill ends a container at its own memory limit; node-pressure eviction removes a whole Pod. | nothing | **unit missing** | `node-pressure-eviction` |
| Eviction looks first at usage above requests, then priority; `Guaranteed` does not protect from the container's own limit. | nothing | **unit missing** | `node-pressure-eviction` |
| `Guaranteed` needs equal CPU and memory requests and limits in every container; no settings is `BestEffort`; the rest is `Burstable`. | quiz 10; lab | **unit missing** | `read-the-qos-class` |
| A limit without a request can become the request, so classify the admitted object, not your file. | nothing | **unit missing** | `read-the-qos-class` |
| A toleration only permits a tainted node; it does not send the Pod there. | nothing | **unit missing** | `pick-placement-control` |
| Node affinity matches node labels; Pod affinity and anti-affinity match other Pods' labels within a topology domain. | nothing | **unit missing** | `pick-placement-control` |
| A hard anti-affinity rule leaves an extra replica Pending; a preferred rule may put two replicas on one host. | prediction | **unit missing** | `hard-or-preferred-rule` |
| **O4. Write Pod manifests with labels, volumes, probes, security context and service accounts** | unit 2, 5 | **partly practised** | |
| Failed readiness stops new Service traffic to a `Running` Pod but does not restart its container. | unit 2; prediction; lab | practised |  |
| Check a dependency in readiness; checking it in liveness restarts a healthy process that is only waiting. | unit 2; quiz 3 | practised |  |
| A startup probe holds back liveness and readiness until a slow application has started. | quiz 3 | **unit missing** | `startup-window` |
| Restarts at the same point of each boot suggest that liveness reaches its failure threshold before startup ends. | quiz 3 | **unit missing** | `startup-window` |
| A label can be used by selectors; an annotation only records information. | lab | **unit missing** | `label-or-annotation` |
| The volume group setting `fsGroup` lets the non-root writer write to the shared directory. | quiz 5; lab | better in the lab |  |
| A read-only root filesystem and a non-root user need a writable volume with matching permissions for scratch files. | quiz 5; lab | **unit missing** | `harden-the-pod` |
| Turn off the service account token mount when the application makes no API calls. | lab | **unit missing** | `harden-the-pod` |
| Dropped capabilities and `allowPrivilegeEscalation: false` remove privileges the process does not need. | lab | leave in the lesson |  |
| Write the shared page, watch readiness change, then compare the loopback and tunnel responses. | lab | better in the lab |  |
| **O5. Compare naked Pods and imperative commands with controller-managed declarative workflows** | unit 3 | **partly practised** | |
| A Pod never moves to another node; without a controller a lost Pod is not replaced. | quiz 7 | **unit missing** | `pick-the-owner` |
| Use a Deployment for a long-running service, a Job for work that finishes, a naked Pod for temporary inspection. | nothing | **unit missing** | `pick-the-owner` |
| Replacement Pods come from the controller's template, so a fix made only to a running Pod is lost. | unit 3; quiz 7 | practised |  |
| **Serves no stated outcome** | | | |
| Namespaces, cgroups, the pause container and the network plugin build the Pod sandbox before application containers start. | nothing | leave in the lesson |  |
| The API allows image updates on an existing Pod and refuses most other spec changes. | nothing | leave in the lesson |  |
| A `hostPath` volume exposes a path on the node. | nothing | leave in the lesson |  |
| `exec` tests from inside a container and `port-forward` tests one Pod from your workstation. | lab | leave in the lesson |  |
| A tag can move to other content; a digest pins the exact image. | lab | leave in the lesson |  |

## Module 1.4: Deployments - Managing Applications

Pack `kubernetes-basics-module-1.4`: 6 units, 6 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Create Deployments imperatively and declaratively with matching selector and template** | unit 2 | **practised** | |
| The API rejects a Deployment whose selector misses the Pod template labels; its own labels do not count. | unit 2; quiz 4; lab | practised |  |
| A selector cannot change after creation, so a different selector needs a new Deployment. | unit 2; quiz 4 | practised |  |
| Create a trial Deployment imperatively, then generate, preview and apply a reviewed manifest. | quiz 1; lab | better in the lab |  |
| **O2. Scale and explain how ReplicaSets create, replace and balance Pods** | unit 1, 3, 4 | **partly practised** | |
| When a Deployment's Pod is deleted, its ReplicaSet creates a new one to restore the count. | unit 1; prediction; lab | practised |  |
| After a container crash the kubelet restarts it inside the same Pod; no ReplicaSet replacement is involved. | nothing | **question missing** | unit 1 |
| A full Pod count can still include unready replacements, so read the Pod's status and Events next. | prediction; lab | **question missing** | unit 1 |
| `metadata.ownerReferences` proves which controller owns a Pod; similar names or shared labels do not. | lab | **unit missing** | `prove-the-owner` |
| Scaling a steady Deployment grows the same ReplicaSet and starts no new revision. | unit 3; lab | practised |  |
| **O3. Evaluate rolling update settings, rollback behaviour and progress of an unhealthy release** | unit 4, 5, 6 | **partly practised** | |
| Old ReplicaSets at zero replicas keep templates for rollback, and the history limit decides how many remain. | lab | **unit missing** | `old-replicasets-are-history` |
| Desired count plus `maxSurge` is the ceiling; desired minus `maxUnavailable` is the availability target. | unit 4; quiz 3 | practised |  |
| With one surge and zero unavailable, old Pods all stay while the first new Pod is unready. | unit 4; prediction; lab | practised |  |
| Zero unavailable needs room for a surge Pod; without headroom, use zero surge and accept some unavailability. | quiz 3 | **unit missing** | `pick-rollout-strategy` |
| Use `Recreate` when old and new versions cannot run together, and plan for downtime. | nothing | **unit missing** | `pick-rollout-strategy` |
| A `rollout status` timeout only ends your wait; `ProgressDeadlineExceeded` is the Deployment's own report of stalled progress. | lab | **unit missing** | `timeout-or-deadline` |
| Kubernetes reports an exceeded deadline but does not undo the release; you correct it or roll back. | unit 6; lab | practised |  |
| `rollout undo` restores the earlier template as a new revision and leaves the replica count alone. | unit 5; lab | practised |  |
| A moving tag or an outside configuration change can make the application differ after undo; a digest fixes the image. | nothing | **question missing** | unit 5 |
| A completed rollout with Ready Pods does not prove the application works; check requests, logs and what readiness tests. | lab | **unit missing** | `rollout-done-is-not-healthy` |
| Read the history, undo, then verify image, ready replicas and the failed ReplicaSet. | lab | better in the lab |  |
| **O4. Debug label mismatches, image errors, capacity pressure and direct ReplicaSet edits** | unit 2, 3, 6 | **partly practised** | |
| Overlapping selectors can make controllers fight over the same Pods, so a replacement Deployment needs distinct labels. | nothing | **question missing** | unit 2 |
| The Deployment resets a count changed on its ReplicaSet, so scale through the Deployment. | unit 3; quiz 2; lab | practised |  |
| Editing a ReplicaSet's template leaves its running Pods unchanged; put the repair in the Deployment. | nothing | **unit missing** | `repair-through-deployment` |
| Deleting an owned ReplicaSet can remove all its Pods, although the Deployment then recreates it. | nothing | **unit missing** | `repair-through-deployment` |
| In a full cluster a zero-unavailable rollout stalls on its first Pending Pod, and a smaller surge does not help. | quiz 3 | **unit missing** | `pick-rollout-strategy` |
| Follow a stalled rollout to the new Pod: no node, failed pull and unready container need different checks. | unit 6; quiz 3; lab | practised |  |
| **Serves no stated outcome** | | | |
| A deleted standalone Pod is not replaced, because no controller counts it. | nothing | leave in the lesson |  |
| Applying a manifest with a fixed replica count can overwrite the count set by an autoscaler. | nothing | leave in the lesson |  |
| A count change during an active rollout can be spread across several ReplicaSets. | nothing | leave in the lesson |  |
| The defaults are 25% each: surge rounds up and unavailable rounds down. | nothing | leave in the lesson |  |
| A ready Pod counts as available only after `minReadySeconds`; at zero it counts at once. | nothing | leave in the lesson |  |
| Terminating Pods can use resources beyond the surge ceiling. | nothing | leave in the lesson |  |
| An accepted `apply` does not mean the rollout finished. | lab | leave in the lesson |  |

## Module 1.5: Services - Stable Networking

Pack `kubernetes-basics-module-1.5`: 6 units, 4 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Design Services that hide Pod IP changes behind stable names and virtual IPs** | unit 1 | **practised** | |
| Clients keep one Service name and address while rollouts and scaling change the Pods behind it; a stored Pod IP breaks. | unit 1; quiz 1; prediction | practised |  |
| DNS only returns the Service address; the node data plane then picks a backend for each connection. | nothing | leave in the lesson |  |
| **O2. Compare ClusterIP, NodePort and LoadBalancer for scope, security, cost and fit** | unit 4 | **partly practised** | |
| ClusterIP is the type for callers inside the cluster; it adds no outside entry point. | unit 4; lab | practised |  |
| For outside callers, pick NodePort when you manage node addresses and firewalls, LoadBalancer when a provider should supply an address and cost is accepted. | quiz 6; lab | **question missing** | unit 4 |
| A LoadBalancer Service stuck at `<pending>` lacks an integration to provide an address; its path inside the cluster still works. | quiz 6; lab | **question missing** | unit 4 |
| ClusterIP does not restrict callers inside the cluster; limiting them needs a NetworkPolicy and application authorization. | quiz 2 | **unit missing** | `clusterip-is-not-access-control` |
| A LoadBalancer also allocates node ports unless `allocateLoadBalancerNodePorts` is false and the integration supports direct routing. | quiz 6; prediction | leave in the lesson |  |
| **O3. Write manifests with selectors, port, numeric and named targetPort, and protocol** | unit 2, 3, 6 | **partly practised** | |
| A selector picks only Pods that carry every listed pair; extra Pod labels do not matter. | unit 2, 6; quiz 3; prediction; lab | practised |  |
| The labels a Service must match come from the Deployment's Pod template, not from the Deployment's own fixed selector. | lab | leave in the lesson |  |
| `port` is the number clients call on the Service; `targetPort` is the number the application listens on. | unit 3; quiz 5; lab | practised |  |
| A named `targetPort` follows each Pod's own port number, so old and new Pods with different ports both stay reachable in a rollout. | lab | **unit missing** | `named-target-port` |
| A Service port without `protocol` is TCP, so a UDP backend stays unreachable although its name resolves. | quiz 7 | **unit missing** | `protocol-defaults-to-tcp` |
| A generated NodePort manifest selects `app: web-external`, so its selector must be changed before use. | lab | better in the lab |  |
| **O4. Diagnose failures through labels, selectors, EndpointSlices, DNS and port mapping** | unit 5, 6 | **partly practised** | |
| A bare Service name is completed with the caller's namespace; from another namespace use `service.namespace`. | unit 5; quiz 4; lab | practised |  |
| If a lookup returns an address other than the intended `CLUSTER-IP`, the name reached another Service, often a same-named one in the caller's namespace. | quiz 4; lab | **question missing** | unit 5 |
| A successful lookup proves only the name; it still resolves when no ready Pod is left. | unit 5, 6; quiz 3; lab | practised |  |
| Resolved name but no endpoints in the slices means the selector matches no Pods: fix labels or selector, not DNS. | unit 6; quiz 3; lab | practised |  |
| Endpoints listed with `ready: false` were selected but get no ordinary traffic; the fault is readiness, not the selector. | unit 6; lab | practised |  |
| Check the links in order (name, address, endpoints, readiness, direct Pod request, Service port); each result names the next check. | prediction; lab | **question missing** | unit 6 |
| Ready endpoints with failing requests point to a `targetPort`, perhaps omitted and defaulted, that differs from the application's listener. | lab | **unit missing** | `listener-or-mapping` |
| A request straight to an endpoint address bypasses the Service: failure there blames listener or NetworkPolicy, success blames Service port, protocol or proxy. | nothing | **unit missing** | `listener-or-mapping` |
| `containerPort` does not open or prove a port; compare the slice port with the port the process actually binds. | lab | **unit missing** | `listener-or-mapping` |
| Find a Service's slices with the label `kubernetes.io/service-name` and read addresses, readiness and port. | lab | better in the lab |  |
| A Service can have several slices, and one backend can appear in two during updates, so combine them. | nothing | leave in the lesson |  |
| In an old runbook, the `ENDPOINTS` column of `kubectl get endpoints` lists only ready address and port pairs. | nothing | leave in the lesson |  |

## Module 1.6: ConfigMaps and Secrets

Pack `kubernetes-basics-module-1.6`: 6 units, 6 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Design a workload that gets settings and credentials without rebuilding the image** | unit 1 | **practised** | |
| Keep one image; each namespace supplies its own ConfigMap for settings and Secret for sensitive values, under the same names and keys. | unit 1; quiz 1; lab | practised |  |
| **O2. Deliver values by environment, files and projected volumes; predict which changes need new Pods** | unit 2, 4 | **partly practised** | |
| An optional ConfigMap volume can fill in when the object appears later; an absent environment variable stays absent. | nothing | leave in the lesson |  |
| Environment values, from a key reference or `envFrom`, are fixed when the container starts; new values need new containers. | unit 4; quiz 2; prediction; lab | practised |  |
| Files from an ordinary ConfigMap or Secret volume are updated in the running Pod after a delay. | quiz 2; lab | **question missing** | unit 4 |
| A `subPath` mount never receives source updates; replace the Pod to get the current value. | unit 4; prediction; lab | practised |  |
| Choose environment values when a rollout is acceptable, a directory mount without `subPath` when the application reloads files. | quiz 2, 7; prediction | **unit missing** | `choose-the-delivery` |
| An updated file does not mean the application uses it; check the running application, or roll the Pods if it reads only at startup. | quiz 2; lab | **unit missing** | `file-update-is-not-reload` |
| `envFrom` uses each key as the variable name; a `secretKeyRef` entry can map a key to the name the process expects. | lab | **unit missing** | `variable-name-from-key` |
| A projected volume puts ConfigMap, Secret and downward API values into one directory, each under its own path. | lab | better in the lab |  |
| A volume publishes updates by switching the `..data` symlink, which `subPath` bypasses. | lab | leave in the lesson |  |
| **O3. Diagnose bad encoding, missing keys, namespace mismatch, static Pod limits and stale subPath mounts** | unit 2, 3, 4 | **partly practised** | |
| A reference looks only in the Pod's own namespace, and a static Pod cannot refer to a ConfigMap or Secret at all. | unit 2; quiz 4 | practised |  |
| A missing required input leaves the Pod waiting; the reason does not name it, so read the events and compare namespace, name and key. | lab | **question missing** | unit 2 |
| `optional: true` lets the container start without the value; it does not help an application that needs the value. | unit 2; quiz 6 | practised |  |
| Once the missing key is added, the same waiting Pod starts; it need not be replaced. | lab | better in the lab |  |
| `data` holds base64 and `stringData` holds plaintext; plaintext pasted into `data` may be accepted and decode to wrong bytes. | unit 3; quiz 3; lab | practised |  |
| A trailing newline becomes part of the stored value, so the consumer receives different bytes. | lab | **question missing** | unit 3 |
| `stringData` is write-only, wins over `data` for the same key, and reads return only `data`. | lab | leave in the lesson |  |
| **O4. Compare Secret RBAC, encryption at rest and KMS v2 with the exposure left in the workload** | unit 5 | **partly practised** | |
| Encryption at rest and API authorization do not protect a value committed to a Git repository. | unit 5; quiz 5 | practised |  |
| Base64 in a Secret manifest is an encoding, so anyone who sees the manifest can recover the value. | lab | **question missing** | unit 5 |
| Someone who may create workloads in a namespace can reach its Secrets without permission to read them. | nothing | **unit missing** | `indirect-secret-access` |
| Secrets are unencrypted in etcd by default, and new encryption covers existing ones only after they are rewritten. | nothing | **unit missing** | `encryption-applies-on-write` |
| Neither RBAC nor KMS protects the plaintext inside the consuming container, for example when the application logs it. | lab | **question missing** | unit 5 |
| A leaked credential must be rotated at its issuer; moving it to a Secret or replacing the old object does not revoke it. | prediction; lab | **unit missing** | `rotate-at-the-issuer` |
| KMS v2, `identity`, `aescbc`, `aesgcm`, and `tmpfs` against Windows storage differ in where keys and plaintext live. | nothing | leave in the lesson |  |
| **O5. Decide on immutable objects and plan a versioned rollout** | unit 6 | **partly practised** | |
| Make input that changes once per release immutable under a new name; keep live settings mutable. | unit 6; quiz 7 | practised |  |
| Point the Pod template at the new object and keep the old one while old Pods or a rollback need it. | quiz 7 | **question missing** | unit 6 |
| `immutable` cannot be switched off; same-name replacement means delete, recreate, and recreate the Pods that keep the old mount. | nothing | leave in the lesson |  |
| **Serves no stated outcome** | | | |
| Objects are limited to 1 MiB, and typed Secrets such as TLS need fixed keys. | nothing | leave in the lesson |  |
| `kubectl create configmap` from a directory takes regular files and skips subdirectories and symlinks. | nothing | leave in the lesson |  |

## Module 1.7: Namespaces and Labels

Pack `kubernetes-basics-module-1.7`: 5 units, 6 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Segment workloads into namespaces and know which resources are cluster-scoped** | unit 1, 2 | **partly practised** | |
| Without `-n`, a command uses the namespace saved in the kubeconfig context; `-n` changes only that one command. | unit 1 | practised |  |
| Pods, Services, ConfigMaps and Roles belong to a namespace; Nodes, PersistentVolumes, ClusterRoles and namespaces themselves belong to the cluster. | lab | **question missing** | unit 2 |
| A RoleBinding grants rights only in its own namespace, even with a ClusterRole; a ClusterRoleBinding grants them everywhere. | unit 2; quiz 1 | practised |  |
| A namespace alone limits neither traffic nor CPU use: add NetworkPolicy for traffic, a ResourceQuota for the budget, RBAC for access. | lab | **unit missing** | `namespace-needs-policies` |
| `kubectl api-resources --namespaced=false` shows which kinds have cluster scope. | lab | better in the lab |  |
| **O2. Design labels so Services, Deployments and tools select the intended Pods** | unit 3, 4 | **partly practised** | |
| A Service on a shared label includes every version that carries it, and the endpoint count does not tell the share of requests. | unit 3; lab | practised |  |
| Give controllers and Services stable identity labels; keep the version in a separate label, and select on it only to restrict membership. | lab | **unit missing** | `stable-identity-labels` |
| Changing a label on a running Pod can take it out of a Service or its ReplicaSet, or bring it in. | nothing | **unit missing** | `relabel-changes-membership` |
| A Deployment's selector must match its template labels and cannot be changed later. | lab | leave in the lesson |  |
| Label keys and values have length and character limits, and `"true"` needs quotes. | nothing | leave in the lesson |  |
| Compare the ready endpoint names in the EndpointSlices with the names of the selected Pods. | lab | better in the lab |  |
| **O3. Compare equality and set selectors and inspect Pods before cleanup** | unit 3 | **partly practised** | |
| Before deleting by label, preview with the same context, namespace and selector, then reuse exactly these for the deletion. | quiz 2; lab | **unit missing** | `preview-before-delete` |
| Commas mean AND, with no OR across keys; to match one of several values, use `key in (a,b)`. | quiz 2; lab | **unit missing** | `select-several-values` |
| `!=` and `notin` also match objects that lack the key; add the bare key to require it. | unit 3; prediction | practised |  |
| `matchExpressions` writes the operators as `In`, `NotIn`, `Exists`, `DoesNotExist`; only the first two take values. | nothing | leave in the lesson |  |
| **O4. Configure ResourceQuota and LimitRange and diagnose a rejection at admission** | unit 5 | **partly practised** | |
| A Pod whose requests, with defaults filled in, would exceed the namespace quota is rejected at admission, before scheduling. | unit 5; lab | practised |  |
| A LimitRange fills in defaults for new Pods only; running Pods keep their specification. | unit 5; quiz 4; lab | practised |  |
| With missing replicas, look for `FailedCreate` on the ReplicaSet; only a Pod that exists as Pending has scheduling events. | lab | **question missing** | unit 5 |
| A quota on `limits.cpu` needs a limit on every container; a request does not supply it, but a limit supplies a missing request. | lab | **unit missing** | `quota-needs-values` |
| A request above the default limit makes the Pod invalid when its own limit is omitted. | nothing | leave in the lesson |  |
| A CPU quota caps the namespace total; it does not reserve CPU on a node. | nothing | leave in the lesson |  |
| **O5. Choose labels or annotations for metadata** | unit 4 | **practised** | |
| A label selector never reads annotations, so a key placed there cannot be used to find the object. | unit 4; lab | practised |  |
| Use a label for values that select or group; use an annotation for values read only after the object is found. | unit 4; quiz 3; lab | practised |  |
| **Serves no stated outcome** | | | |
| A short Service name is looked up in the caller's namespace; `data.prod` names the other one. | prediction | leave in the lesson |  |
| The four initial namespaces, and the DNS overlap of namespaces named after public domains. | nothing | leave in the lesson |  |
| CPU limits throttle, memory limits kill the container, and node memory pressure evicts the Pod. | nothing | leave in the lesson |  |
| Every namespace carries a `kubernetes.io/metadata.name` label, and a namespace can stay `Terminating` while finalizers run. | lab | leave in the lesson |  |

## Module 1.8: YAML for Kubernetes

Pack `kubernetes-basics-module-1.8`: 6 units, 3 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Construct sound manifests from scalars, mappings, sequences, multi-line strings and several documents** | unit 1, 2, 5 | **partly practised** | |
| A hyphen starts a sequence item; without it, `containers` becomes a mapping: valid YAML, but the wrong shape for the API. | prediction; lab | **unit missing** | `list-or-mapping` |
| Indentation decides which item or mapping owns a field, so a shifted line or lost marker joins a neighbour's entry. | lab | **unit missing** | `list-or-mapping` |
| Quotes set the type: `2` is an integer and `"2"` a string, and unquoted `yes` or `no` may become a boolean. | unit 1; lab | practised |  |
| `\|` keeps line breaks, while `>` joins adjacent lines with spaces and so changes a certificate or script. | unit 2; prediction; lab | practised |  |
| Chomping indicators control trailing line breaks, and blank or more-indented lines fold differently. | nothing | leave in the lesson |  |
| `---` separates documents that kubectl applies one by one, so put inputs first and, after a failure, check which objects were accepted. | unit 5; quiz 5; lab | practised |  |
| A list of ports uses one `ports` key; strict validation can reject duplicate and unknown fields. | nothing | leave in the lesson |  |
| **O2. Take apart apiVersion, kind, metadata and the resource body** | unit 3 | **practised** | |
| `apiVersion` and `kind` must name a pair that the cluster serves; a wrong pair fails in discovery, before the object is sent. | unit 3; quiz 3; lab | practised |  |
| In a Deployment, the Pod's fields sit under `spec.template.spec`, so `image` belongs in a container entry there. | unit 3 | practised |  |
| A ConfigMap has `data` or `binaryData` instead of `spec`. | prediction; lab | leave in the lesson |  |
| Name and namespace identify an object; labels can be selected, and annotations carry other metadata. | nothing | leave in the lesson |  |
| **O3. Diagnose syntax, schema and type failures with dry-run output, kubectl explain and nested paths** | unit 1, 3, 4 | **partly practised** | |
| The type that `kubectl explain` prints gives the YAML shape: an array needs hyphen items, a string map needs plain `key: value` pairs. | prediction; lab | **unit missing** | `list-or-mapping` |
| Follow a field with `kubectl explain` and a dotted path such as `deployment.spec.template.spec.containers`. | quiz 2; lab | better in the lab |  |
| The error names the layer: YAML syntax, `apiVersion` and `kind` discovery, field type or name, or admission policy; check that place first. | lab | **unit missing** | `error-names-the-layer` |
| A parser reports where it noticed the problem; an unclosed quote or bracket may sit on a line above. | quiz 1; lab | **unit missing** | `error-names-the-layer` |
| **O4. Design bundles that connect Deployments, Services, ConfigMaps, variables, labels and mounts** | unit 4, 5 | **partly practised** | |
| Each `env` entry has a name and either a direct `value` or a `valueFrom` reference to a key. | lab | better in the lab |  |
| `volumeMounts[].name` must match a name under the Pod's `volumes`, not the ConfigMap's name; a mismatch parses but fails API validation. | unit 4; lab | practised |  |
| Two `readOnly` fields exist: one on the PVC volume source for all its mounts, one on a single container's mount. | quiz 2 | leave in the lesson |  |
| Validation does not compare objects: a Service whose selector misses the Pod template labels is accepted and has no backends. | lab | **unit missing** | `valid-but-not-connected` (same idea as in another lesson of this track) |
| A matching endpoint can be unready; EndpointSlices separate that from a selector that matches nothing. | lab | leave in the lesson |  |
| An accepted Deployment does not prove that its Pods run; a missing required ConfigMap still blocks them. | unit 5; quiz 5 | practised |  |
| **O5. Compare client validation, server validation and diff, and choose the safest step** | unit 6 | **partly practised** | |
| Client dry run stays local and skips server validation and admission; server dry run goes through both without saving the object. | unit 6; quiz 4; lab | practised |  |
| Use server dry run to learn whether the cluster accepts the object, and `kubectl diff` to see what would change in the live one. | lab | **unit missing** | `diff-shows-the-change` |
| `kubectl diff` exits with 1 when there are differences; only a higher status is an error. | lab | **unit missing** | `diff-shows-the-change` |
| An admission webhook that cannot handle dry run may fail the server dry run. | nothing | leave in the lesson |  |
