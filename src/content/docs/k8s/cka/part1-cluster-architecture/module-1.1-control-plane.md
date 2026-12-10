---
revision_pending: false
title: "Module 1.1: Control Plane Deep-Dive"
slug: k8s/cka/part1-cluster-architecture/module-1.1-control-plane
sidebar:
  order: 2
lab:
  id: cka-1.1-control-plane
  url: https://killercoda.com/kubedojo/scenario/cka-1.1-control-plane
  duration: "40 min"
  difficulty: intermediate
  environment: kubernetes
---

> **Complexity**: `[MEDIUM]` - Conceptual understanding required
>
> **Time to Complete**: 35-45 minutes for the reading; allow about 40 minutes more for the hands-on exercise. Both are unmeasured planning estimates; lab cluster creation and image pulls are excluded.
>
> **Prerequisites**: Module 0.1 (working cluster)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Lesson checked against the Kubernetes 1.37 documentation, release notes and source on 2026-11-30; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

**Short on time?** Daily Dojo practice for this module is not available yet; the [Daily Dojo hub](/daily/#cka-module-1.1) shows its status.

---

## Learning Outcomes

After this module, you will be able to:

- **Diagnose** control plane failures by connecting symptoms to the API server, etcd, scheduler, controller manager, kubelet, kube-proxy, or container runtime.
- **Trace** a Kubernetes object request from `kubectl` through authentication, authorization, admission, storage, scheduling, reconciliation, and node execution.
- **Compare** control plane and worker node responsibilities so you can choose the right logs, health checks, and recovery path during an outage.
- **Recover** a failed static-pod control plane component by inspecting manifests, reading local node logs, and restoring the correct file.

---

## Why This Module Matters

Hypothetical scenario: you are on call for a practice cluster shortly before a CKA-style maintenance window, and developers report that new workloads no longer start. Existing applications still respond, `kubectl get nodes` sometimes works, a Deployment says it wants more replicas, and every new Pod sits in `Pending`. Those symptoms sound similar when you are under pressure, but they point to different parts of the system. If the API server is unhealthy, nearly every command becomes unreliable. If etcd is slow or unavailable, state changes stall. If the scheduler is missing, Pods can be created but never assigned. If the controller manager is stopped, higher-level objects can be accepted but never reconciled.

The control plane is the part of Kubernetes that decides what the cluster should be and records those decisions. Worker nodes make containers run, but they do not decide which Deployment should own a ReplicaSet, which node should receive a Pod, or whether a request is allowed. For the CKA exam and for real operational work, this distinction matters because it changes where you investigate first. You do not fix a missing scheduler by deleting a Pod from `kube-system`, and you do not debug an etcd certificate issue by staring at application container logs.

This module builds a mental map you can use when the cluster is partially broken. It walks through the component diagrams, command probes, troubleshooting drills, and static-pod recovery examples as one diagnostic story, and the hands-on exercise lets you break and restore the scheduler and controller manager in a throwaway kind cluster. By the end, you should be able to look at a symptom, predict which control loop is stuck, and choose the next command with intent rather than cycling through random checks.

Think of Kubernetes operations like a busy airport control room. The API server is the radio desk where every official request arrives, etcd is the durable operations ledger, the scheduler assigns aircraft to available gates, controllers compare planned schedules with reality, and kubelets coordinate the ground crew on each runway. The analogy is imperfect because Kubernetes is software, not aviation, but it helps you remember one crucial rule: the control plane coordinates and records decisions, while worker nodes perform the container work.

---

## Control Plane Map and Request Path

A common early mistake is picturing the control plane as one large process. Kubernetes is deliberately split into specialized components so each responsibility can fail, scale, and recover independently. The API server handles the front door and validation path, etcd holds persisted cluster state, the scheduler chooses nodes for unscheduled Pods, and the controller manager runs reconciliation loops that keep desired and observed state moving toward each other. Worker-side components then make those decisions real by starting containers, reporting status, and programming network rules.

The following architecture diagram is the starting map. It shows a kubeadm-style cluster where the major control plane components usually run as static Pods on a control plane node, while kubelet, kube-proxy, and the container runtime run on every node. In highly available production clusters, you may have several API servers, schedulers, and controller managers, with leader election deciding which scheduler and controller manager instance is active. The basic communication pattern remains the same: components talk through the API server, and only the API server persists Kubernetes API objects into etcd.

```
┌─────────────────────────────────────────────────────────────────────┐
│                         CONTROL PLANE                                │
│  ┌─────────────┐  ┌─────────────┐  ┌──────────────────────────────┐ │
│  │ API Server  │  │   etcd      │  │    Controller Manager        │ │
│  │ (kube-api)  │◄─┤  (storage)  │  │  ┌────────────────────────┐  │ │
│  │             │  │             │  │  │ Deployment Controller  │  │ │
│  └──────┬──────┘  └─────────────┘  │  │ ReplicaSet Controller  │  │ │
│         │                          │  │ Node Controller        │  │ │
│         │ ┌─────────────────────┐  │  │ Job Controller         │  │ │
│         │ │     Scheduler       │  │  │ ... (40+ controllers)  │  │ │
│         │ │  (kube-scheduler)   │  │  └────────────────────────┘  │ │
│         │ └─────────────────────┘  └──────────────────────────────┘ │
└─────────┼───────────────────────────────────────────────────────────┘
          │
          │ kubelet talks to API server
          ▼
┌─────────────────────────────────────────────────────────────────────┐
│                           WORKER NODES                               │
│  ┌─────────────────────────────────────────────────────────────────┐│
│  │ Node 1                      Node 2                      Node 3  ││
│  │ ┌─────────┐ ┌──────────┐   ┌─────────┐ ┌──────────┐            ││
│  │ │ kubelet │ │kube-proxy│   │ kubelet │ │kube-proxy│   ...      ││
│  │ └─────────┘ └──────────┘   └─────────┘ └──────────┘            ││
│  │ ┌──────────────────────┐   ┌──────────────────────┐            ││
│  │ │ Container Runtime    │   │ Container Runtime    │            ││
│  │ │ (containerd)         │   │ (containerd)         │            ││
│  │ └──────────────────────┘   └──────────────────────┘            ││
│  └─────────────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────────┘
```

The split between control plane and worker node components is not trivia. It tells you whether a failure prevents new decisions, existing containers, service networking, or all API access. A kubelet problem is local to the node that cannot launch or report Pods, while an API server problem can make the entire cluster look unavailable to clients. A stopped controller manager can leave existing Pods alone but prevent Deployments, Jobs, Nodes, and Endpoints from being reconciled. A scheduler problem usually shows up as Pods that exist in the API but never receive a `nodeName`.

| Component | Runs On | Purpose |
|-----------|---------|---------|
| kube-apiserver | Control plane | API gateway, all communication |
| etcd | Control plane | Cluster state storage |
| kube-scheduler | Control plane | Pod placement decisions |
| kube-controller-manager | Control plane | Reconciliation loops |
| cloud-controller-manager | Control plane, optional | Cloud-specific controllers (nodes, routes, load balancers); absent on kubeadm and kind clusters without a cloud provider |
| kubelet | Every node | Container lifecycle |
| kube-proxy | Every node, optional | Service network rules; some network plugins replace it |
| Container runtime | Every node | Actually runs containers |

The Kubernetes components overview marks two of these as optional. cloud-controller-manager exists only when a cloud provider integration is installed, so a CKA-style kubeadm cluster usually has none. kube-proxy is the default Service implementation, and kubeadm and kind both deploy it as a DaemonSet, but a network plugin can take over Service handling instead. Neither changes the diagnostic method; they change which Pods you expect to find in `kube-system`.

When you run a command such as `kubectl create deployment nginx --image=nginx:1.30 --replicas=3`, you are not talking to the scheduler or to a node directly. `kubectl` sends an HTTP request to the API server using credentials from your kubeconfig. The API server authenticates the user, authorizes the action, applies admission logic, validates the object, and stores the accepted desired state. Only after the object exists in the API can controllers and the scheduler react to it.

```
┌─────────────────────────────────────────────────────────────────┐
│                    All Roads Lead to API Server                  │
│                                                                  │
│   kubectl ────────┐                                              │
│   Scheduler ──────┼────► kube-apiserver ◄───► etcd              │
│   Controllers ────┤                                              │
│   kubelet ────────┤                                              │
│   Dashboard ──────┘                                              │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

The API server being the only Kubernetes component that directly stores API objects in etcd is a protective design choice. It centralizes authentication, authorization, validation, admission, version conversion, and audit behavior instead of allowing every component to write raw state. That design also creates a clear troubleshooting rule: if `kubectl` cannot reach the API server, normal cluster introspection is unavailable, so you must move to the control plane node and use local tools such as `journalctl`, `crictl`, or static manifest inspection.

```
1. kubectl → API Server: "Create this pod please"
2. API Server: Authentication check ✓
3. API Server: Authorization check ✓
4. API Server: Admission controllers run
5. API Server: Validation check ✓
6. API Server → etcd: "Store this pod spec"
7. API Server → kubectl: "Pod created (pending)"
```

At this point the Pod may exist only as desired state. Nothing in the sequence above guarantees that a container is already running. The scheduler still has to bind the Pod to a node, the kubelet on that node still has to observe the assignment, and the container runtime still has to pull the image and create the container. This gap between "accepted by the API" and "running on a node" is where many control plane troubleshooting scenarios live.

> **Pause and predict:** If the API server is unavailable but a worker node already has healthy containers running, decide which activities can continue locally and which activities must wait for the control plane path to recover. Make your prediction before reading the answer, because this boundary is the fastest way to separate an application process failure from a cluster coordination failure.

<details>
<summary>Check your prediction</summary>

Failure layer: treating Kubernetes as a remote process supervisor that continuously permits every running container. Next action: verify the local kubelet and runtime for already assigned containers, then use local control plane node checks because new API requests, scheduling, status updates, and controller reconciliation are blocked or delayed until the API path returns.

</details>

This boundary matters during partial outages because a calm application response does not prove the control plane can still accept, schedule, or reconcile new work.

Kubernetes {{exam-version cka}}, the version the CKA exam runs, still follows this separation of concerns. Component flags, health endpoints, and exact manifest details evolve across releases, but the model remains stable enough for diagnostic reasoning. On a CKA-style kubeadm cluster, the API server, scheduler, controller manager, and local etcd are defined as files under `/etc/kubernetes/manifests/`. The kubelet reads that directory (the `staticPodPath` setting in its configuration file), watches it for file changes on Linux and also re-reads it every 20 seconds by default (`fileCheckFrequency`), and keeps the corresponding static Pods alive, which is why file recovery is often more important than `kubectl delete pod` during control plane repair. The kubelet loads every file in that directory whose name does not start with a dot, whatever its extension, so a backup such as `kube-scheduler.yaml.bak` left beside the original is loaded too; keep backups somewhere else.

---

## API Server and etcd: Front Door and Source of Truth

The API server is both a gateway and a policy enforcement point. It receives requests from humans, controllers, schedulers, kubelets, dashboards, operators, and automation. It does not run application containers, but it decides whether an object is accepted into the cluster record. If you are investigating a symptom that affects all clients, such as widespread `kubectl` timeouts, admission failures, or TLS errors, the API server is usually the first control plane component to check.

```bash
# Is the API server responding?
kubectl cluster-info

# Current health endpoints (preferred)
kubectl get --raw='/readyz?verbose'
kubectl get --raw='/livez?verbose'

# One named check, or everything except one check
kubectl get --raw='/readyz/etcd'
kubectl get --raw='/readyz?verbose&exclude=etcd'

# Legacy signals: still served, both deprecated
kubectl get --raw='/healthz'      # deprecated since v1.16
kubectl get componentstatuses     # v1 ComponentStatus, deprecated since v1.19
```

The `livez` and `readyz` endpoints are more useful than the old signals because they expose the API server's individual health checks. Liveness tells you whether the process should be restarted, while readiness tells you whether it is ready to accept traffic; a readiness failure can mean the server is still initializing or temporarily unable to serve, for example while it waits for etcd or for its watch caches to sync. The verbose output lists one line per check, such as `[+]ping ok`, `[+]etcd ok` and `[+]poststarthook/... ok`, and ends with `readyz check passed` (or `livez check passed`). A failing check prints as `[-]<name> failed: reason withheld` and the response is HTTP 500 ending `readyz check failed`, which `kubectl get --raw` reports as an error, so copy the failing check name into your notes, because it usually points more precisely than the final status. Machines such as load balancers and probes should rely on the HTTP status code; the verbose text is for human operators.

The legacy signals still answer in Kubernetes 1.37, which is why old guides keep using them. `/healthz` has been deprecated since v1.16 in favour of `/livez` and `/readyz`. `kubectl get componentstatuses` reads the v1 ComponentStatus API, deprecated since v1.19, so `kubectl` prints `Warning: v1 ComponentStatus is deprecated in v1.19+`. In the 1.37 source that API probes the scheduler and controller manager only at `127.0.0.1` on their default secure ports (10259 and 10257) and etcd through the API server's own storage configuration, so it can report a healthy component as unhealthy whenever those components do not run beside the API server on the default ports, as on many managed clusters. Treat it as a hint, never as proof. <!-- exam-version-literal: historical 1.16 1.19 1.37 -->

API server logs may be available through `kubectl logs` when the API path is healthy enough to read the mirror Pod. During a serious failure, that assumption may be false, so you need the local path too. In kubeadm clusters, the static Pod manifest records the image, command flags, certificates, etcd endpoints, admission configuration, and bind settings. A small edit in that manifest can break the front door for the entire cluster, so inspect before changing and keep a copy outside `/etc/kubernetes/manifests/`.

```bash
# If running as a static pod (kubeadm setup)
kubectl logs -n kube-system kube-apiserver-<control-plane-node>

# Only on clusters that run it as a systemd service (not kubeadm)
journalctl -u kube-apiserver

# Static pod manifest location (on the control plane node)
sudo cat /etc/kubernetes/manifests/kube-apiserver.yaml

# When the API is down: the runtime still knows the container (on the control plane node)
sudo crictl ps -a --name kube-apiserver
sudo crictl logs <container-id>
```

kubeadm also gives each control plane static Pod its own health probes, so the kubelet journal tells you what failed before a restart. In the kubeadm 1.37 manifests the API server is probed on `/livez` and `/readyz` over HTTPS on its bind port (6443 by default), the scheduler on `/livez` and `/readyz` (port 10259), the controller manager on `/healthz` (port 10257), and local etcd on `/livez` and `/readyz` through its plain-HTTP metrics listener on `127.0.0.1:2381`. Module 5.3 uses those probes to localize failures. <!-- exam-version-literal: example 1.37 -->

etcd is the durable memory behind that front door. Kubernetes stores API objects under keys that reflect resource type, namespace, and object name, though you normally interact through the Kubernetes API rather than through raw etcd reads. Losing etcd data is not like losing a cache; it means losing the cluster record. That is why backups, disk monitoring, quorum awareness, and certificate health are operational topics, not optional extras for large teams only.

```
Key format: /registry/<resource-prefix>/<namespace>/<name>

Examples:
/registry/pods/default/nginx
/registry/services/specs/kube-system/kube-dns
/registry/secrets/default/my-secret
/registry/deployments/production/web-app
```

The prefix is usually the resource name, but not always: Services are stored under `services/specs` and the legacy Endpoints objects under `services/endpoints`, a mapping set in the API server's storage configuration. The values are normally binary Protocol Buffers rather than readable YAML, and Secrets are stored unencrypted unless encryption at rest is configured, which is one reason etcd access and etcd snapshots are as sensitive as the Secrets themselves.

In a single-control-plane training cluster, etcd may be a single static Pod. In production, etcd is commonly deployed as a small odd-sized cluster because its Raft consensus model requires a majority of members to agree. A three-member etcd cluster can tolerate one member failure; a five-member cluster can tolerate two. Adding members does not simply make every operation faster because consensus still requires communication, disk writes, and quorum. The design goal is durable agreement, not raw key-value speed at any cost.

```
┌─────────────────────────────────────────────────────────────────┐
│                    etcd Cluster (Raft Consensus)                 │
│                                                                  │
│   ┌──────────┐      ┌──────────┐      ┌──────────┐              │
│   │  etcd-1  │◄────►│  etcd-2  │◄────►│  etcd-3  │              │
│   │ (Leader) │      │(Follower)│      │(Follower)│              │
│   └──────────┘      └──────────┘      └──────────┘              │
│                                                                  │
│   Writes go to leader, replicated to followers                   │
│   Linearized reads wait for agreement among raft nodes           │
│   Survives loss of 1 node (quorum = 2/3)                        │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

Checking etcd health often requires local certificates because the etcd client API is protected by mutual TLS. The following commands run on a kubeadm control plane node with an `etcdctl` installed (kubeadm does not install one) and use kubeadm's default certificate paths, including the `healthcheck-client` certificate kubeadm creates for exactly this kind of check. If they fail, distinguish between transport problems, certificate problems, member health problems, and command configuration mistakes. A wrong certificate path can look like an etcd outage if you read only the last line of the error.

```bash
# On the control plane node: etcd health and members, bypassing the API server
sudo etcdctl endpoint health \
  --endpoints=https://127.0.0.1:2379 \
  --cacert=/etc/kubernetes/pki/etcd/ca.crt \
  --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt \
  --key=/etc/kubernetes/pki/etcd/healthcheck-client.key
sudo etcdctl member list -w table \
  --endpoints=https://127.0.0.1:2379 \
  --cacert=/etc/kubernetes/pki/etcd/ca.crt \
  --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt \
  --key=/etc/kubernetes/pki/etcd/healthcheck-client.key

# Without etcdctl: the plain-HTTP health listener kubeadm's probes use (on the node)
curl -s http://127.0.0.1:2381/readyz

# Through the API, while it answers
kubectl -n kube-system get pods -l component=etcd
kubectl -n kube-system logs etcd-<control-plane-node>
```

kubeadm 1.37 deploys etcd 3.7.0 by default, and older guides often prefix every command with `ETCDCTL_API=3`. You no longer need it: the v3 API has been the `etcdctl` default since etcd 3.4, and the 3.6 and 3.7 `etcdctl` has no other API version, so it does not read the variable and only logs it as an unrecognized environment variable. Since etcd 3.6, snapshot status and restore also live in `etcdutl`, not `etcdctl`; Module 5.3 covers that split. <!-- exam-version-literal: example 1.37 -->

Hypothetical scenario: `kubectl get pods -A` works slowly, `kubectl apply` often times out, and API server logs show repeated storage latency warnings.

> **Pause and predict:** Which component should you suspect first, and why is this not primarily a scheduler investigation? Commit to one owner before opening logs, because broad read and write latency across many resources tests the shared API storage path before it tests later placement decisions.

<details>
<summary>Check your prediction</summary>

Failure layer: blaming the scheduler for symptoms that occur before scheduling decisions can become the bottleneck. Next action: suspect the API server waiting on etcd, then check etcd member health, disk pressure, certificate expiration, and whether compaction or defragmentation has been neglected in a long-running cluster.

</details>

The operational lesson is that every control loop depends on the shared state store being responsive, so storage latency can make unrelated Kubernetes behaviors degrade together.

> **Before running**: What output do you expect from `kubectl get --raw='/readyz?verbose'` on a healthy kubeadm control plane? Predict the shape before you execute it.

<details>
<summary>Check your prediction: readyz shape</summary>

named checks, each marked `[+]` and `ok`, then one closing `readyz check passed` line, not just a single success string. If a check fails, copy the exact failing check name into your notes, because it usually points more precisely than the final HTTP status.

</details>

---

## Scheduler, Controllers, and Node Agents

After the API server accepts a Pod object, the scheduler watches for Pods that do not yet have `.spec.nodeName`. Its job is not to run the Pod; its job is to choose a feasible node and bind the Pod by updating the API. The scheduler first filters out nodes that cannot run the Pod, then scores the remaining candidates. That two-stage model matters because a Pod stuck in `Pending` may have no feasible node at all, or it may have feasible nodes but be waiting behind other scheduling work.

```
┌────────────────────────────────────────────────────────────────┐
│                      Scheduling Process                         │
│                                                                 │
│  1. New pod created (no nodeName) ─────────────────────┐       │
│                                                         │       │
│  2. Scheduler watches API server                        ▼       │
│     "Any pods need scheduling?"  ◄────────────────── Pod Queue │
│                                                                 │
│  3. Filtering: Which nodes CAN run this pod?                   │
│     - Enough CPU/memory?                                        │
│     - Taints/tolerations match?                                 │
│     - Node selectors match?                                     │
│     - Affinity rules satisfied?                                 │
│                                                                 │
│  4. Scoring: Which node is BEST?                               │
│     - Resource balance                                          │
│     - Spreading across zones                                    │
│     - Custom priorities                                         │
│                                                                 │
│  5. Binding: Assign pod to winning node                        │
│     Scheduler → API Server: "pod X goes to node Y"             │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

Filtering is about hard constraints. If a Pod requests more CPU than any node can offer, requires a label no node has, lacks a toleration for a taint, or depends on a storage claim that is not bound, the scheduler cannot create a good answer by being clever. Scoring is different: it chooses among nodes that passed the hard tests, often preferring better resource balance, topology spread, or other configured priorities. In practice, the Events section of `kubectl describe pod` is your best first clue because it records why no node was accepted.

```bash
# Pod stuck in Pending
kubectl describe pod <pod-name>

# Look for a FailedScheduling event, for example:
# "0/3 nodes are available: 1 node(s) had untolerated taint(s),
#  2 node(s) didn't match Pod's node affinity/selector. preemption: ..."
```

The message counts nodes per rejection reason, and in the Kubernetes 1.37 scheduler the taint reason does not name the taint, so follow it with `kubectl describe node` or `kubectl get nodes -o custom-columns=NAME:.metadata.name,TAINTS:.spec.taints` to see which taint blocked the Pod. A Pod with no FailedScheduling event at all and no `nodeName` is a different signal: nothing has tried to schedule it, which points at the scheduler itself. <!-- exam-version-literal: example 1.37 -->

> **Pause and predict:** A Pod requests 4 CPU cores and 8Gi of memory, but no single node currently has that much allocatable capacity available. Predict the Pod phase, the kind of message you expect in `kubectl describe pod`, and whether restarting the scheduler would repair the situation.

<details>
<summary>Check your prediction</summary>

Failure layer: interpreting every `Pending` Pod as evidence that the scheduler process is broken. Next action: leave the scheduler running, inspect Pod Events for insufficient CPU or memory, and change the request or available capacity because the scheduler is correctly refusing an impossible placement.

</details>

This prediction is useful because it keeps you focused on schedulability evidence instead of spending exam time restarting a component that is already behaving correctly.

```bash
# Scheduler pod
kubectl get pods -n kube-system | grep scheduler
kubectl logs -n kube-system kube-scheduler-<control-plane-node>

# Scheduler and controller manager leader election: one Lease each in kube-system
kubectl -n kube-system get lease kube-scheduler kube-controller-manager
kubectl -n kube-system get lease kube-scheduler \
  -o jsonpath='{.spec.holderIdentity}{"  "}{.spec.renewTime}{"\n"}'
```

Leader election state lives in Lease objects (`coordination.k8s.io/v1`). The scheduler and the controller manager each hold a Lease in `kube-system` named after the component: `holderIdentity` names the current leader and `renewTime` shows its last renewal, which the leader repeats every few seconds. Older guides read leader election from an Endpoints or ConfigMap annotation; those lock types are removed, and in Kubernetes 1.37 `--leader-elect-resource-lock` accepts only `leases`. kubeadm starts both components with `--leader-elect=true`, so even a single control plane node has these Leases. Kubernetes 1.37 also ships coordinated leader election, in which the API server picks the leader from `LeaseCandidate` objects, but it is a beta feature disabled by default (`CoordinatedLeaderElection` feature gate), so expect the classic Lease race on exam clusters. <!-- exam-version-literal: example 1.37 -->

Controllers solve a different problem. A controller is a reconciliation loop: it watches desired state and observed state, compares them, and takes action when they differ. The kube-controller-manager is a single binary that runs many built-in controllers, including Deployment, ReplicaSet, node lifecycle, Job, EndpointSlice, ServiceAccount, and Namespace controllers; the v1.37.0 source names 49 of them, and its `--controllers` flag chooses which run (kubeadm passes `--controllers=*,bootstrapsigner,tokencleaner` to add two that are off by default). The design is powerful because each controller can focus on one kind of convergence rather than placing all cluster behavior inside the API server. <!-- exam-version-literal: example 1.37 -->

```
┌────────────────────────────────────────────────────────────────┐
│                    Controller Loop Pattern                      │
│                                                                 │
│                    ┌─────────────────┐                         │
│                    │  Desired State  │                         │
│                    │  (in etcd)      │                         │
│                    └────────┬────────┘                         │
│                             │                                   │
│                    Compare  │                                   │
│                             ▼                                   │
│            Is current state = desired state?                    │
│                             │                                   │
│              ┌──────────────┴──────────────┐                   │
│              │ YES                    NO   │                   │
│              ▼                             ▼                   │
│         Do nothing                  Take action                │
│         (wait & watch)              (create/delete/update)     │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

| Controller | Watches | Does |
|------------|---------|------|
| **Deployment** | Deployments | Creates/updates ReplicaSets |
| **ReplicaSet** | ReplicaSets | Ensures correct pod count |
| **Node lifecycle** | Nodes, node Leases | Marks nodes `Unknown` when heartbeats stop and adds `node.kubernetes.io/unreachable` or `not-ready` taints |
| **Taint eviction** | Nodes, Pods | Evicts Pods that do not tolerate a node's `NoExecute` taints (by default after 300 seconds for unreachable or not-ready nodes) |
| **Job** | Jobs | Creates pods, tracks completion |
| **EndpointSlice** | Services, Pods | Creates EndpointSlices that reference all Pods matching the Service selector and record serving, terminating, and ready conditions |
| **Endpoints** | Services, Pods | Still maintains the legacy v1 Endpoints objects, an API deprecated since v1.33 <!-- exam-version-literal: historical 1.33 --> |
| **ServiceAccount** | Namespaces | Creates default ServiceAccount |
| **Namespace** | Namespaces | Cleans up resources when namespace deleted |

Two rows changed shape in recent releases. Node failure handling is split across two controllers: the node lifecycle controller notices missed heartbeats and taints the node, and the separate taint-eviction-controller, whose feature gate has been GA since v1.34, deletes Pods that do not tolerate those taints. Module 5.4 walks through that timing on a live node. And Service endpoints now come from EndpointSlices: kube-proxy reads EndpointSlices, while `kubectl get endpoints` still works but prints a deprecation warning. <!-- exam-version-literal: historical 1.34 -->

The ReplicaSet example is the cleanest way to understand reconciliation. You create a desired replica count, and the ReplicaSet controller observes that zero matching Pods exist. It then creates Pods through the API server. If a Pod later disappears, the controller does not mourn the specific object; it sees that the count is below desired state and creates another matching Pod. This is why labels and selectors are central to Kubernetes behavior.

```yaml
# You create this:
apiVersion: apps/v1
kind: ReplicaSet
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
        image: nginx:1.30
```

```
Controller loop:
1. Watch: "ReplicaSet 'web' wants 3 pods"
2. Check: "How many pods with label 'app=web' exist?"
3. Compare: "0 exist, 3 desired"
4. Act: "Create 3 pods"
5. Repeat forever...

Later:
- Pod dies → Controller sees 2 pods → Creates 1 more
- You scale to 5 → Controller sees 3 pods → Creates 2 more
- You scale to 2 → Controller sees 5 pods → Deletes 3
```

What would happen if the controller manager crashes while the API server, scheduler, and etcd are still running?

<details>
<summary>Check your prediction: controller manager crash</summary>

You can still create a bare Pod because the API server can accept it and the scheduler can assign it, but Deployments, ReplicaSets, Jobs, Endpoints, and node lifecycle reactions stop converging. Existing containers can keep serving because kubelet owns their local lifecycle, yet higher-level Kubernetes intent becomes frozen until controllers return and catch up.

</details>

```bash
# Controller manager pod
kubectl get pods -n kube-system | grep controller-manager
kubectl logs -n kube-system kube-controller-manager-<control-plane-node>

# Check for specific controller issues in logs
kubectl logs -n kube-system kube-controller-manager-<node> | grep -i "error\|failed"
```

Node agents complete the path from desired state to running containers. The kubelet registers the node, renews the node's Lease in `kube-node-lease` as its heartbeat, watches for Pods assigned to it, asks the container runtime to create containers, reports status, and runs health probes. kube-proxy watches Services and EndpointSlices, then programs node-level network rules so Service virtual IPs can reach backing Pods; in Kubernetes 1.37 its default mode on Linux is still `iptables`, with `nftables` the newer alternative (Module 5.5 covers the modes). The container runtime, commonly containerd or CRI-O (kubeadm does not install one; kind nodes ship containerd), performs the actual image and container operations through the Container Runtime Interface. <!-- exam-version-literal: example 1.37 -->

```bash
# On the node: kubelet status, logs, and configuration
sudo systemctl status kubelet
sudo journalctl -u kubelet -f
sudo cat /var/lib/kubelet/config.yaml
```

```bash
# kube-proxy through the API, then its mode
kubectl -n kube-system get pods -l k8s-app=kube-proxy -o wide
kubectl -n kube-system logs <kube-proxy-pod>
kubectl -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\.conf}' | grep '^mode:'

# On the node, in iptables mode: the Service chain kube-proxy programs
sudo iptables -t nat -L KUBE-SERVICES -n | head
```

```bash
# On the node: the runtime and what it runs
sudo systemctl status containerd
sudo crictl ps      # running containers, including the static control plane Pods
sudo crictl images  # images present on this node
```

Which approach would you choose here and why: if Pods are `Running` but Services cannot reach them, would you start with the scheduler or with node networking state?

<details>
<summary>Check your prediction: Service reachability</summary>

Start with Service, EndpointSlice, kube-proxy, and node firewall or dataplane checks because scheduling has already completed. This kind of component-to-symptom mapping is the difference between fast diagnosis and noisy command collection.

</details>

---

## End-to-End Deployment Walkthrough and Recovery

The following command looks simple, but it causes several independent control loops to cooperate. Read the timeline slowly and notice how each step depends on the previous state becoming visible through the API. The Deployment controller cannot create a ReplicaSet until the Deployment exists. The ReplicaSet controller cannot create Pods until the ReplicaSet exists. The scheduler cannot bind Pods until Pods exist without `nodeName`. Kubelet cannot start containers until it sees Pods assigned to its node.

```bash
kubectl create deployment nginx --image=nginx:1.30 --replicas=3
```

```
┌─────────────────────────────────────────────────────────────────┐
│ Timeline of Events (illustrative timings)                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│ 0ms    kubectl → API Server: "Create Deployment nginx"          │
│ 5ms    API Server → etcd: Store Deployment                      │
│                                                                  │
│ 10ms   Deployment Controller sees new Deployment                │
│ 15ms   Deployment Controller → API: "Create ReplicaSet"         │
│ 20ms   API Server → etcd: Store ReplicaSet                      │
│                                                                  │
│ 25ms   ReplicaSet Controller sees new ReplicaSet                │
│ 30ms   ReplicaSet Controller → API: "Create Pod 1, 2, 3"        │
│ 35ms   API Server → etcd: Store 3 Pods (Pending)                │
│                                                                  │
│ 40ms   Scheduler sees 3 unscheduled Pods                        │
│ 50ms   Scheduler → API: "Pod 1→node1, Pod 2→node2, Pod 3→node1" │
│ 55ms   API Server → etcd: Update Pods with nodeName             │
│                                                                  │
│ 60ms   kubelet on node1 sees 2 Pods assigned to it              │
│ 65ms   kubelet on node2 sees 1 Pod assigned to it               │
│ 70ms   kubelets → containerd: "Start nginx containers"          │
│                                                                  │
│ 500ms  Containers running                                        │
│ 505ms  kubelets → API: "Pods are Running"                       │
│ 510ms  API Server → etcd: Update Pod status                     │
│                                                                  │
│ Done!  kubectl get pods shows 3/3 Running                       │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

This timeline is also a troubleshooting checklist. If no Deployment appears, focus on the client request, API server, admission, authorization, and etcd write path. If the Deployment exists but no ReplicaSet appears, suspect the Deployment controller inside the controller manager. If ReplicaSets exist but no Pods appear, suspect the ReplicaSet controller or selector issues. If Pods exist but remain unscheduled, inspect scheduler status and Pod events. If Pods are assigned but containers do not start, move to kubelet, image pull, runtime, and node conditions.

Static Pods add one important recovery rule. In kubeadm clusters, the API server, scheduler, controller manager, and etcd are often specified as files in `/etc/kubernetes/manifests/`, and kubelet creates mirror Pods so you can see them through the API. A mirror Pod carries the `kubernetes.io/config.mirror` annotation, and its name ends with the node name, for example `kube-scheduler-<node>`. Deleting a mirror Pod through `kubectl` neither stops nor restarts the static Pod: the kubelet keeps running it from the file and simply recreates the mirror object. If a manifest file disappears, the kubelet stops that static Pod, and the durable fix is to restore the file with correct content and permissions, then let kubelet recreate the static Pod. The documented way to restart a static Pod on purpose is the same move in two steps: take the manifest out of the directory, wait until the runtime container is gone and the mirror Pod is gone from the API, then put it back and wait until both are present again.

Hypothetical scenario: a learner accidentally moves `/etc/kubernetes/manifests/kube-scheduler.yaml` during a lab, then tries to restart scheduling by deleting the scheduler Pod from `kube-system`. There is nothing useful to delete: after the file is gone, the kubelet stops the scheduler container and then removes its mirror Pod. Treat the scheduler as gone only when both of those views agree, and the root cause remains because the kubelet no longer has a manifest to run. The right repair is to restore `kube-scheduler.yaml`, watch kubelet recreate the static Pod, then verify that Pending Pods receive node assignments. This failure suits CKA-style tasks because it tests component ownership rather than command memorization.

The same reasoning applies to local logs. When the API server is working, `kubectl logs -n kube-system ...` is convenient. When the API server is down, it is unavailable by definition, so local node tools become mandatory. You may need to inspect `/etc/kubernetes/manifests/kube-apiserver.yaml`, read `journalctl -u kubelet`, or use `crictl ps` and `crictl logs` to inspect static Pod containers. The control plane is not magical; it is a set of processes that kubelet and the runtime still manage locally.

---

## Reading Control Plane Symptoms Like a Chain

A reliable diagnosis usually begins by locating the first broken link in the object lifecycle. Kubernetes exposes many views of the same event, and beginners often collect all of them without deciding which transition they are testing. A Deployment that exists proves the client request, authentication, authorization, admission, and first etcd write succeeded. A missing ReplicaSet after that points to Deployment reconciliation. A ReplicaSet with no Pods points to ReplicaSet reconciliation. Pods with no assigned node point to scheduling or impossible constraints. Assigned Pods that fail to start point to kubelet, image pull, runtime, storage mount, or node pressure.

This chain-based approach is faster than memorizing component names because it follows evidence. Imagine a learner says, "My Deployment failed." That statement is too broad to debug. Ask which object exists and which object should have appeared next. If the Deployment object is absent, investigate the API request. If the Deployment exists and has status conditions, read those conditions before moving lower. If the ReplicaSet exists but has zero desired Pods, check selectors and Deployment rollout state. Each answer narrows the component set without guessing.

The same method works in reverse when existing workloads keep running during control plane trouble. If containers are still serving traffic, kubelet and the runtime have already done enough local work to keep them alive. If the API server is down, those containers do not instantly die because Kubernetes is not a remote process supervisor that must constantly stream permission to every container. However, status reporting, new scheduling, scaling, rollout, and many self-healing actions will be impaired. That distinction explains why partial outages can look calm for a few minutes before hidden control loops matter.

There is also a difference between "not happening yet" and "cannot happen." Controllers and schedulers watch the API and work asynchronously, so a small delay after creating an object can be normal. A persistent delay with clear Events is different. If Events say no nodes match an affinity rule, waiting longer does not create a matching node. If controller logs show failed leader election, waiting might resolve after lease changes, but you still need to understand why leadership is unstable. Your job is to separate normal eventual consistency from a blocked precondition.

Worked example: suppose you run `kubectl create deployment api --image=nginx:1.30 --replicas=3`, and the command returns success. One minute later, `kubectl get deployment api` shows the Deployment, but `kubectl get rs` shows no ReplicaSet. The scheduler has not had a chance to matter because there are no Pods to schedule. The kubelet has not had a chance to matter because there are no assigned Pods. The component responsible for creating the next object is the Deployment controller inside the controller manager, so that is where you look next.

If the ReplicaSet exists and three Pods exist, but all three Pods are `Pending`, the diagnostic owner changes. The Deployment and ReplicaSet controllers did their jobs well enough to create Pods. Now inspect Pod Events and scheduler logs. The answer might be a failed scheduler, but it might also be a correct scheduler refusing an impossible request. A Pod that asks for a label no node has should stay Pending until the label changes, the Pod spec changes, or a matching node joins. Treat the scheduler as a decision engine, not as a magic placement force.

If the Pods have `nodeName` set and remain in `ContainerCreating`, the scheduler is done. Look at kubelet Events, image pull status, volume attachment, CNI setup, and runtime logs on the assigned node. A missing image pull secret, a broken container runtime socket, or a CNI configuration error can all appear after scheduling succeeds. The control plane still records status, but the next useful evidence is often node-local. Time is easily lost here if they keep reading scheduler logs after the Pod is already bound.

API server symptoms require a different entry point because the API server is your normal window into the cluster. If `kubectl get --raw='/readyz?verbose'` works, use it because it gives structured readiness checks. If it fails with connection refused or TLS errors, move to the control plane node and inspect kubelet plus the API server manifest. If it works but reports etcd-related readiness failures, you have evidence that the API process is alive but its storage dependency is not healthy enough for normal service. That distinction changes whether you inspect API flags, certs, network reachability, or etcd itself.

etcd symptoms are often broad because every persisted state transition depends on storage. Slow etcd does not always mean etcd is fully down; it may mean disk latency, database growth, compaction issues, member communication trouble, or certificate errors between the API server and the etcd endpoint. Readiness output, API server logs, and `etcdctl endpoint health` or member commands can triangulate the cause. In production, you would also check metrics, disk capacity, and recent maintenance. In an exam lab, you focus on certificate paths, endpoints, static Pod health, and obvious disk or process failures.

Leader election adds another layer in highly available clusters. The scheduler and controller manager may run multiple Pods, but only the leader actively performs work. A standby instance is not broken just because it is not making scheduling or reconciliation decisions. If no leader can be elected, the cluster may accept objects without progressing. This is why checking the `kube-scheduler` and `kube-controller-manager` Leases in `kube-system` is useful when component Pods are Running but behavior is still frozen: a `renewTime` that has stopped moving means nobody is leading. Running means the process exists; leadership means the process owns the active work.

Static Pod recovery also deserves careful sequencing. First identify whether the manifest exists and whether kubelet is reading it. Then inspect whether the container was created and why it exited, and read the mirror Pod only together with that runtime view. If the manifest is missing, restore it before spending time on API-level deletes. If the manifest exists but contains a bad flag, compare it against a known-good backup or another control plane node. If the container runs but fails readiness, read the component logs and dependency checks. Each step tests a different layer of the local static Pod stack.

When you practice, write down the proof each command gives you. `kubectl get deployment` proves the API can read a Deployment object, not that the controller is healthy. `kubectl get pods -n kube-system | grep scheduler` proves a scheduler mirror Pod is visible, not that every Pod is schedulable. `journalctl -u kubelet` proves what the local kubelet is doing, not what etcd has stored. These distinctions seem fussy at first, but they are what make an incident timeline accurate.

The final habit is to avoid changing multiple layers at once. If you edit a static manifest, restart kubelet, drain a node, and delete workloads in one burst, you cannot tell which action fixed or worsened the symptom. Make one scoped change, watch the expected next transition, then continue. Kubernetes is built from reconciliation loops, so good troubleshooting uses the same patience: observe desired state, observe current state, change one input, and verify the next loop response.

One useful way to practice this discipline is to narrate a failure in terms of verbs rather than nouns. Instead of saying "the scheduler is broken," say "the Pod has not been bound to a node." Instead of saying "the controller manager is broken," say "the Deployment has not produced a ReplicaSet" or "the ReplicaSet has not produced Pods." Verb-based descriptions keep you close to evidence, and they make peer handoffs clearer. Another engineer can test the same transition without inheriting your unproven conclusion.

The API object status fields are also part of the evidence chain, not decorative output. Conditions, timestamps, observed generations, ready counts, and Events tell you whether a controller has seen the current desired state. For example, a Deployment may have a newer `metadata.generation` than `status.observedGeneration`, which means the controller has not yet processed the latest spec. The kubelet manages the PodScheduled condition and the Ready condition, and it updates the container statuses, so those fields are evidence of the kubelet's loop. Read these fields as breadcrumbs through the control loops.

Be careful with label selectors during control plane diagnosis. A ReplicaSet controller counts Pods by selector, not by the story you have in your head. If a Pod template label does not match the selector, Kubernetes may reject the object, or a controller may ignore Pods you expected it to own. If a Service selector does not match ready Pods, the Service can exist while having no useful endpoints. These mistakes are not control plane process outages, but they look like broken automation until you verify the selector relationship.

Node conditions provide another boundary marker. If a node is `NotReady`, the scheduler may stop placing normal Pods there, and the node controller may eventually react to missed heartbeats. If a node is Ready but under memory, disk, or PID pressure, kubelet may reject or evict work even though the control plane accepted the desired state. In a small lab, those details may feel secondary, yet they explain why "the Pod exists" is not enough. The node still has to prove it can execute the assignment safely.

Timeouts deserve similar care. A client-side timeout from `kubectl` can mean local network trouble, API server overload, admission webhook latency, etcd latency, or a request that needs to stream more data than expected. The message text, the affected verbs, and the affected resources matter. If only Pod creation is slow, compare admission, quota, and image policy. If every list and watch operation is slow across the cluster, look harder at the API server and etcd. The breadth of the timeout is evidence.

For CKA practice, convert every broad incident into two artifacts: a suspected owner and a falsifiable next check. "Suspected owner: controller manager. Next check: does a new Deployment create a ReplicaSet, and do controller manager logs show reconciliation or leader election errors?" That format forces you to choose a test that could prove you wrong. If the ReplicaSet appears immediately, the controller manager is not the current blocker. You then move to the next transition instead of defending the first guess, and your notes remain useful to someone reviewing the path later under exam pressure or team review.

---

## Patterns & Anti-Patterns

Good control plane troubleshooting starts with symptom classification. Ask whether the failure blocks API access, state persistence, scheduling, reconciliation, node execution, or service networking. That question narrows the search before you touch anything. It also prevents harmful fixes, such as restarting every component when a single Pod has an impossible node selector. Restarting may hide timing clues and can turn a partial outage into a broader one if several components are already close to unhealthy.

| Pattern | When to Use It | Why It Works | Scaling Consideration |
|---------|----------------|--------------|-----------------------|
| Start at the failed transition | A resource is stuck between accepted, scheduled, running, or ready | Each transition maps to a small set of components | Build runbooks around transitions, not around random commands |
| Prefer health endpoints and events before restarts | The API is reachable but behavior is degraded | Readiness checks and events preserve evidence | Store important outputs in incident notes before making changes |
| Treat static manifests as source for static Pods | A control plane Pod keeps disappearing or cannot restart | kubelet reconciles files in `/etc/kubernetes/manifests/` | Back up manifests and compare against a healthy control plane node |
| Separate desired state from execution state | A Deployment, ReplicaSet, Pod, or container disagrees | Kubernetes progresses through controllers, scheduler, kubelet, and runtime | Use object owner references and status fields to follow the chain |

Anti-patterns usually come from treating Kubernetes as one box. A team sees Pods in `Pending` and restarts kubelet on every node, even though the Events section says the Pods request too much memory. Another team deletes a static Pod mirror and expects it to stay deleted, even though kubelet immediately recreates it from the manifest. These actions are understandable because the surface area is large, but they waste time because they ignore ownership boundaries.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Restarting all control plane components first | Evidence disappears and the outage can widen | Read health, events, and logs before choosing one component |
| Using `kubectl` only during API server failure | The main diagnostic tool depends on the failed component | SSH to the control plane and use manifest, kubelet, and runtime logs |
| Blaming the scheduler for every Pending Pod | Resource, taint, affinity, and storage constraints are missed | Inspect `kubectl describe pod` Events before touching scheduler |
| Editing static manifests without a backup | A typo can keep a core component crash-looping | Copy the manifest outside `/etc/kubernetes/manifests/`, make one change, and watch kubelet logs |

The safest habit is to name the owner of the next state transition. API server owns request acceptance, etcd owns persisted state, controllers own reconciliation, scheduler owns Pod binding, kubelet owns node-local Pod execution, kube-proxy owns many Service dataplane rules, and the runtime owns containers. If you cannot name the owner, pause before changing the system. That small discipline prevents many beginner control plane mistakes.

---

## Decision Framework

Use this framework when a cluster symptom looks broad but the exact component is unclear. Start with what still works, because negative evidence is often more useful than a long command list. If no `kubectl` command succeeds, move below the API and inspect the control plane node locally. If API reads work but writes are slow or failing, inspect API server readiness and etcd health. If objects are accepted but not acted on, follow the desired-state chain through controllers, scheduler, and kubelet.

**Lesson advice.**
```
Symptom observed
      |
      v
Can kubectl reach the API server?
      |
      +-- No --> Check kube-apiserver static Pod, kubelet logs, certificates,
      |          bind address, and local runtime status on the control plane.
      |
      +-- Yes --> Are API reads or writes slow across many resources?
                  |
                  +-- Yes --> Check API server readyz/livez and etcd health.
                  |
                  +-- No --> Does the object exist but no child object appears?
                              |
                              +-- Yes --> Check kube-controller-manager logs.
                              |
                              +-- No --> Are Pods created but Pending?
                                          |
                                          +-- Yes --> Check scheduler and Pod Events.
                                          |
                                          +-- No --> Are Pods assigned but not Running?
                                                      |
                                                      +-- Yes --> Check kubelet and runtime.
                                                      |
                                                      +-- No --> Check Service, EndpointSlice,
                                                                  kube-proxy, and application readiness.
```

| Symptom | Most Likely Owner | First Useful Check | Why This Check Comes First |
|---------|-------------------|--------------------|----------------------------|
| `kubectl` cannot connect | API server or node-local static Pod stack | `journalctl -u kubelet` and API server manifest | `kubectl` depends on the component you are testing |
| All writes are slow or time out | API server to etcd path | `kubectl get --raw='/readyz?verbose'` and etcd member health | Every write must be persisted before other loops react |
| Deployment exists but no ReplicaSet appears | Controller manager | Controller manager logs and its `kube-controller-manager` Lease | Deployment reconciliation creates the next object |
| Pods exist but have no `nodeName` | Scheduler or scheduling constraints | `kubectl describe pod <pod-name>` Events | Events reveal resource, taint, affinity, and volume blockers |
| Pod assigned but containers absent | kubelet or runtime | `journalctl -u kubelet` and `crictl ps` | Node-local execution starts after scheduling |
| Pod Running but Service traffic fails | kube-proxy or Service endpoints | Service, EndpointSlice, kube-proxy logs, node rules | Scheduling is complete, so networking owns the next hop |

This decision framework is not a replacement for documentation or deeper debugging. It is a guardrail for the first ten minutes of an incident or exam task. In those minutes, the goal is to avoid confusing the component that records desired state with the component that executes it. Once you identify the stuck transition, detailed component documentation and logs become far easier to interpret.

---

## Did You Know?

1. **Static Pods are managed by kubelet, not by the API server.** In kubeadm clusters, core control plane components commonly live as manifests under `/etc/kubernetes/manifests/`, and the Pods shown in `kube-system` are mirror objects. This is why restoring a deleted manifest repairs the component while deleting the mirror Pod does not.

2. **The API server is designed to be stateless.** Durable Kubernetes state lives in etcd, so restarting an API server should not erase objects. That statelessness is what lets highly available clusters run multiple API server instances behind a load balancer.

3. **etcd uses Raft consensus and needs quorum.** A three-member etcd cluster tolerates one failed member, while a five-member cluster tolerates two. Even-sized clusters are usually avoided because they add cost without improving failure tolerance in the way many people expect.

4. **Schedulers and controller managers use leader election in highly available clusters.** Multiple instances can run, but only the active leader performs the main work at a given time; the leader is whichever instance holds the component's Lease in `kube-system`. Standby instances are still valuable because they can take over when the leader stops renewing that Lease.

---

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Thinking kubelet runs in a Pod | Most other Kubernetes components are visible as Pods, so learners assume kubelet is too | Check kubelet with `systemctl status kubelet` and `journalctl -u kubelet` on the node |
| Ignoring etcd health when the API is slow | The symptom appears in `kubectl`, so the storage path is easy to overlook | Check API server readiness and etcd member health, disk space, certificates, and latency |
| Not checking component logs | The resource state shows the effect, not always the cause | Read the relevant `kube-system` logs when the API works, and local node logs when it does not |
| Confusing control plane with worker responsibilities | Kubernetes presents one API even though many components own different transitions | Map the stuck transition to API server, etcd, controller manager, scheduler, kubelet, kube-proxy, or runtime |
| Forgetting static Pods are file-backed | Mirror Pods look normal in `kubectl get pods` output | Restore or edit the manifest in `/etc/kubernetes/manifests/` and watch until the container and the mirror Pod agree |
| Restarting scheduler for impossible Pod constraints | Pending Pods look like scheduler failures even when the scheduler is correct | Inspect Pod Events for insufficient resources, taints, affinity, selectors, and unbound PVCs |
| Using deprecated component status as the only health signal | Old habits and older tutorials still mention `kubectl get componentstatuses` | Prefer `readyz`, `livez`, component logs, and direct etcd checks on Kubernetes {{exam-version cka}} clusters |
| Leaving a backup copy in the manifest directory | A file such as `kube-scheduler.yaml.bak` looks inert because of its extension | Keep backups outside `/etc/kubernetes/manifests/`; the kubelet loads every file there whose name does not start with a dot |
| Restarting kubelet to restart control plane Pods | The kubelet manages static Pods, so restarting it feels like restarting them | Restarting the kubelet leaves running containers alone; to restart one static Pod, move its manifest out, wait until its container and its mirror Pod are both gone, and move it back |

---

## Quiz

<details>
<summary>Question 1: Your monitoring alert says etcd latency is high, and developers report that <code>kubectl</code> commands are slow or timing out. Why does etcd latency affect <code>kubectl</code>, and which other cluster behaviors would degrade?</summary>

The API server is the only Kubernetes component that persists API objects into etcd, and every normal `kubectl` request goes through the API server. When etcd is slow, the API server can block on reads or writes, so clients experience timeouts even if the API server process is still alive. Scheduler binding decisions, controller status updates, kubelet status reports, and admission paths that require persisted state can all degrade. The key diagnostic clue is that many unrelated resource operations become slow together, which points to the shared API-to-etcd path rather than one workload controller.

</details>

<details>
<summary>Question 2: A developer reports that a new Deployment shows <code>0/3</code> replicas ready. You run <code>kubectl get pods</code> and see three Pods stuck in <code>Pending</code>, while the scheduler Pod is Running. What are the most likely causes, and how would you investigate?</summary>

A Running scheduler does not guarantee that any node is eligible for the Pods. Start with `kubectl describe pod <pod-name>` and read the Events section because it will usually mention insufficient CPU or memory, untolerated taints, node selector mismatches, affinity failures, or unbound PersistentVolumeClaims. Then compare those messages against node labels, taints, allocatable resources, and storage state. Restarting the scheduler would be premature unless Events or scheduler logs show the scheduler itself is unhealthy.

</details>

<details>
<summary>Question 3: During an incident, the kube-controller-manager has been down for 10 minutes. Existing Pods are still serving traffic, but a Deployment scaled from 3 to 5 replicas never creates the extra Pods. Explain the difference.</summary>

Existing containers keep running because kubelet and the container runtime manage local execution after Pods have already been assigned. Scaling a Deployment requires controller reconciliation: the Deployment controller updates ReplicaSets, and the ReplicaSet controller creates or deletes Pods to match desired replica count. With the controller manager down, the new desired state can sit in etcd without the controller that acts on it. Once the controller manager returns, it should observe the mismatch and create the missing Pods.

</details>

<details>
<summary>Question 4: A colleague accidentally deleted <code>/etc/kubernetes/manifests/kube-scheduler.yaml</code>. They look for the scheduler Pod in <code>kube-system</code> to delete and restart it, but scheduling stays broken. What went wrong, and what is the correct fix?</summary>

The scheduler in a kubeadm control plane is commonly a static Pod managed by kubelet from the manifest file. Once the manifest is gone, the kubelet stops the static Pod and then removes its mirror Pod. Treat the scheduler as gone only when the runtime container and the mirror Pod are both gone, so there is nothing to delete, and deleting a mirror Pod never restarts a static Pod anyway. The correct fix is to restore `/etc/kubernetes/manifests/kube-scheduler.yaml` from backup or from a healthy control plane node, then watch until the runtime container is back and the mirror Pod is Ready. After both views agree the scheduler is back, verify that Pending Pods receive node assignments.

</details>

<details>
<summary>Question 5: <code>kubectl run test --image=nginx</code> succeeds, the Pod gets a <code>nodeName</code>, but the container never starts and kubelet reports image pull failures. Which component owns the next diagnostic step, and why?</summary>

The API server and scheduler have already done their parts because the Pod exists and has been assigned to a node. The next owner is the kubelet on the selected node, working with the container runtime to pull the image and create the container. You should inspect `kubectl describe pod` for image events, then move to `journalctl -u kubelet` and runtime commands such as `crictl ps` or `crictl images` on that node. The scheduler is not the first suspect because binding already happened.

</details>

<details>
<summary>Question 6: A Service has a ClusterIP, the backing Pods are Running and Ready, but traffic to the Service fails from one node only. Which part of the architecture should you investigate first?</summary>

Because the Pods are Running and Ready, the control plane has already accepted, scheduled, and reconciled the workload. A one-node Service failure points toward node-local dataplane behavior, especially kube-proxy rules, firewall rules, CNI state, or EndpointSlice propagation on that node. Start by checking the Service and EndpointSlice objects, then inspect kube-proxy logs and node rules such as the `KUBE-SERVICES` chain if that cluster uses iptables mode. Restarting the controller manager would not be the first move because the failure is localized to traffic handling.

</details>

<details>
<summary>Question 7: The API server is down, and <code>kubectl logs</code> for the API server Pod in <code>kube-system</code> cannot connect. What should you do next, and why?</summary>

When the API server is down, `kubectl logs` depends on the failed path, so it is the wrong tool for the next step. SSH to the control plane node and inspect local state: `journalctl -u kubelet`, the static manifest at `/etc/kubernetes/manifests/kube-apiserver.yaml`, and runtime logs through `crictl` if needed. This works because kubelet and the runtime are local processes that can still expose evidence even when the Kubernetes API is unavailable. The goal is to find whether the static Pod is missing, crash-looping, misconfigured, or unable to reach etcd.

</details>

---

## Hands-On Exercise

This exercise maps the control plane from two sides, the API and the node's own files and runtime, then breaks the scheduler and the controller manager one at a time and restores each. Every break is one you cause and reverse yourself, inside a kind cluster created for this run, and every task states the result to expect.

The expected results below were checked with the lab proof on kind for the Kubernetes 1.37 version that proof pins: record what your cluster actually shows, and when it differs, treat the difference as the thing to explain. <!-- exam-version-literal: example 1.37 -->

### Setup

This exercise runs in a disposable single-node [kind](https://kind.sigs.k8s.io/) cluster that the Setup block creates for this run only. You need Docker with a running daemon (node commands run with `docker exec` inside the kind node container, never on your own machine; `systemctl`, `journalctl` and `crictl` below all run inside that container), kind v0.33.0, `jq`, and a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block first refuses to run if this shell already records a lab cluster, so a second Setup cannot overwrite the first run's names. It checks the `kubectl` client minor and stops outside 1.36 to 1.38, checks that `jq` is installed and Docker answers, and records the ID of the Docker daemon that answered, writes it to a `docker-id` file in the run directory before creating the cluster, and so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. Each refusal prints its reason and leaves the block with a non-zero exit status, so a script or an `&&` chain that runs the exercise stops there instead of going on without a cluster. It makes a private, empty directory with `mktemp -d` and derives a per-run cluster name from that directory's random suffix, so two runs never share a name. It creates the cluster with the Docker provider from the `kindest/node:v1.37.0` image pinned by digest (the digest the kind v0.33.0 release notes publish for that image, recorded in `docs/pins/kubernetes.yaml`) and writes the cluster's kubeconfig only into the run's directory, so your usual kubeconfig is not changed. It then checks that the container `<cluster>-control-plane` carries this cluster's kind labels with the `control-plane` role before recording its name. It defines two helpers: `cplab` runs `kubectl` with this run's kubeconfig, its context `kind-<cluster name>`, and a `kubectl` cache directory inside the run directory on every call, so discovery and HTTP caches for this cluster never land in your home directory, and `cplab_node` runs a command inside this run's verified node container. <!-- exam-version-literal: example 1.36 1.38 -->

```bash
cplab() {
  command kubectl --kubeconfig "${CPLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$CPLAB_DIR/cache" \
    --context "kind-${CPLAB_CLUSTER:?run the Setup block first}" "$@"
}
cplab_node() {
  docker exec "${CPLAB_NODE:?run the Setup block first}" "$@"
}
cplab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${CPLAB_CREATED:-} || -n ${CPLAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${CPLAB_CLUSTER:-unknown}'; run cplab_cleanup first." >&2; false
elif [[ -z $cplab_minor || $cplab_minor -lt 36 || $cplab_minor -gt 38 ]]; then
  echo "kubectl client minor '${cplab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! command -v jq >/dev/null || ! docker info >/dev/null 2>&1; then
  echo 'This lab needs jq and a running Docker daemon; install or start them first.' >&2; false
elif ! CPLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $CPLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset CPLAB_DOCKER_ID; false
else
  CPLAB_DIR=$(mktemp -d /tmp/cka-cplab.XXXXXXXX) &&
    CPLAB_CLUSTER=cka-cplab-$(printf %s "${CPLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$CPLAB_DOCKER_ID" > "$CPLAB_DIR/docker-id" &&
    printf 'CPLAB_DIR=%s\nCPLAB_CLUSTER=%s\nCPLAB_DOCKER_ID=%s\n' "$CPLAB_DIR" "$CPLAB_CLUSTER" "$CPLAB_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$CPLAB_CLUSTER" \
      --kubeconfig "$CPLAB_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    CPLAB_CREATED=true &&
    [[ $(docker inspect --format '{{ index .Config.Labels "io.x-k8s.kind.cluster" }}/{{ index .Config.Labels "io.x-k8s.kind.role" }}' "$CPLAB_CLUSTER-control-plane") == "$CPLAB_CLUSTER/control-plane" ]] &&
    CPLAB_NODE=$CPLAB_CLUSTER-control-plane &&
    printf 'CPLAB_NODE=%s\n' "$CPLAB_NODE" &&
    cplab version
fi
```

Continue only when the block printed the `CPLAB_DIR=...`, `CPLAB_CLUSTER=...`, `CPLAB_DOCKER_ID=...` and `CPLAB_NODE=...` lines, kind reported the cluster ready, and `cplab version` shows a server version of `v1.37.0`. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the empty directory with this command, and run Setup again for a new name.

```bash
kept_id=$(<"$CPLAB_DIR/docker-id"); rm -f "$CPLAB_DIR/docker-id" && rmdir "$CPLAB_DIR" && unset CPLAB_DIR CPLAB_CLUSTER CPLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$CPLAB_DIR/docker-id"; false; }
```

For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$CPLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails, so the cluster can survive a failed Setup. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `CPLAB_CREATED=true` and then the Cleanup block below. If the listing succeeds and does not show the name, remove the run's directory with this command.

```bash
rm -f "$CPLAB_DIR/kubeconfig"; kept_id=$(<"$CPLAB_DIR/docker-id"); rm -f "$CPLAB_DIR/docker-id" && rmdir "$CPLAB_DIR" && unset CPLAB_DIR CPLAB_CLUSTER CPLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$CPLAB_DIR/docker-id"; false; }
```

If no `CPLAB_NODE=` line appeared after the cluster was created, the container check failed: do not run node commands, and run the Cleanup block.

`cplab` and `cplab_node` refuse to run when their variables are unset, so a new terminal cannot silently fall back to another cluster or container: Bash prints `CPLAB_DIR: run the Setup block first` (or the same for `CPLAB_NODE`) and runs nothing. kind removes the control-plane taint when a cluster has only one node, so ordinary Pods in this lab schedule onto the control plane node.

### Task 1: Map the Control Plane from the API and from the Node

Read the same components twice: as Pods through the API, and as files, services and containers inside the node.

```bash
cplab get nodes -o wide
cplab -n kube-system get pods -o wide
cplab_node ls /etc/kubernetes/manifests/
cplab get --raw "/api/v1/nodes/$CPLAB_NODE/proxy/configz" | jq '.kubeletconfig | {staticPodPath, fileCheckFrequency}'
cplab -n kube-system get pod "kube-scheduler-$CPLAB_NODE" \
  -o jsonpath='{.metadata.annotations.kubernetes\.io/config\.mirror}{"\n"}{.metadata.ownerReferences[0].kind}{"/"}{.metadata.ownerReferences[0].name}{"\n"}'
cplab_node systemctl is-active kubelet containerd
cplab_node crictl ps --label io.kubernetes.pod.namespace=kube-system
```

The first node listing can show `NotReady` for a few seconds after Setup returns. Repeat that command until the status is `Ready`, then read the rows below.

Expected results:

- One node, `<cluster>-control-plane`, `Ready`, VERSION `v1.37.0`.
- In `kube-system`: `etcd-`, `kube-apiserver-`, `kube-controller-manager-` and `kube-scheduler-` Pods whose names end with the node name, plus two `coredns-` Pods, one `kube-proxy-` Pod and one `kindnet-` Pod (kind's network plugin), all `Running`.
- The manifest directory lists exactly `etcd.yaml`, `kube-apiserver.yaml`, `kube-controller-manager.yaml` and `kube-scheduler.yaml`: the four Pods with the node-name suffix, and no others.
- The running kubelet's configuration shows `"staticPodPath": "/etc/kubernetes/manifests"` and `"fileCheckFrequency": "20s"`.
- The scheduler Pod's `kubernetes.io/config.mirror` annotation prints a hash, and its owner is `Node/<cluster>-control-plane`: the API object is a mirror of a file on that node, not something a controller created.
- `systemctl is-active` prints `active` twice: the kubelet and containerd are systemd services, not Pods.
- `crictl ps` lists running containers for every `kube-system` Pod above, including the four static control plane components.

<details>
<summary>Solution notes for Task 1</summary>

The split you just read is the diagnostic split of the lesson. Everything with a node-name suffix and a manifest file is a static Pod that the kubelet runs from disk; the CoreDNS, kube-proxy and kindnet Pods are ordinary API objects created by a Deployment or DaemonSet. The kubelet and containerd sit below both groups, which is why the API cannot show you their failures and you read them with `systemctl` and `journalctl` on the node.

</details>

### Task 2: Read Health and Leadership

Compare what each health signal proves, then read who leads.

```bash
cplab get --raw='/readyz?verbose' | tail -n 3
cplab get --raw='/livez/etcd'; echo
cplab_node curl -sk https://127.0.0.1:6443/livez; echo
cplab_node curl -s http://127.0.0.1:2381/readyz
cplab get componentstatuses
cplab -n kube-system get lease kube-scheduler kube-controller-manager
cplab -n kube-system get lease kube-scheduler -o jsonpath='{.spec.holderIdentity}{"  "}{.spec.renewTime}{"\n"}'; date -u +%Y-%m-%dT%H:%M:%SZ
```

Expected results:

- The `readyz` tail shows the last two `[+]... ok` check lines and then `readyz check passed`.
- `/livez/etcd` prints `ok`: one named check, through the authenticated API path.
- The in-node `curl` to the API server's `/livez` prints `ok` without any credential, because the health endpoints are readable anonymously on a kubeadm cluster; that is how the kubelet's own probes reach them.
- etcd's plain-HTTP health listener on `127.0.0.1:2381` prints `ok`: etcd answers directly, without the API server.
- `get componentstatuses` first prints `Warning: v1 ComponentStatus is deprecated in v1.19+`, then lists `scheduler`, `controller-manager` and `etcd-0`, all `Healthy`. It works here only because the scheduler and controller manager run beside the API server on their default ports.
- Two Leases, `kube-scheduler` and `kube-controller-manager`. The scheduler's `holderIdentity` starts with `<cluster>-control-plane_` followed by a unique ID, and its `renewTime` is within a few seconds of the UTC time printed after it.

<details>
<summary>Solution notes for Task 2</summary>

Each signal proves something narrower than "the cluster is healthy". `readyz` and `livez` speak only for the API server; etcd's own listener speaks only for etcd; component status is a deprecated aggregate that depends on where components happen to run; a fresh Lease `renewTime` proves that a leader is active, not that every Pod is schedulable. Write down which question each command answered.

</details>

### Task 3: Read Versions from the Artifacts

Versions come from artifacts, not from memory. Read them from the cluster you are actually running.

```bash
cplab version
cplab_node containerd --version
cplab_node crictl version
cplab -n kube-system get pod "etcd-$CPLAB_NODE" -o jsonpath='{.spec.containers[0].image}{"\n"}'
cplab_node grep -E -- '--(etcd-servers|authorization-mode|secure-port)=' /etc/kubernetes/manifests/kube-apiserver.yaml
```

Expected results: the server version is `v1.37.0`. `containerd --version` names containerd `v2.3.4`, and `crictl version` reports `RuntimeName: containerd` with `RuntimeVersion: v2.3.4`, which is what the kind v0.33.0 base image installs. The etcd image is `registry.k8s.io/etcd:3.7.0-0`, the etcd that kubeadm 1.37 selects. The API server manifest shows `--etcd-servers=https://127.0.0.1:2379`, `--authorization-mode=Node,RBAC` and `--secure-port=6443`: the API server is the only component configured to reach etcd. <!-- exam-version-literal: example 1.37 -->

<details>
<summary>Solution notes for Task 3</summary>

On an exam or production cluster the same commands answer "which runtime and which etcd am I really on" before you pick a procedure. A guide written for another etcd release can name tools or flags your node does not have, and the image tag in the etcd manifest settles the question in seconds.

</details>

### Task 4: Remove the Scheduler and Restore It

Move the scheduler manifest out of the watched directory, but keep it inside the node, in a backup directory outside `/etc/kubernetes/manifests/`. Predict what `kubectl` will show for the scheduler Pod and for a new Pod before you run the block.

```bash
cplab create namespace cplab-work
cplab_node mkdir -p /etc/kubernetes/cplab-backup
cplab_node mv /etc/kubernetes/manifests/kube-scheduler.yaml /etc/kubernetes/cplab-backup/
for i in $(seq 1 30); do ids=$(cplab_node crictl ps --name kube-scheduler -q) && [[ -z $ids ]] && break; sleep 2; done
for i in $(seq 1 30); do out=$(cplab -n kube-system get pods -l component=kube-scheduler 2>&1) || true; [[ $out == *"No resources found in kube-system namespace."* ]] && break; sleep 2; done
cplab_node crictl ps --name kube-scheduler
cplab -n kube-system get pods -l component=kube-scheduler
cplab -n cplab-work run drill-pod --image=nginx:1.30
sleep 15
cplab -n cplab-work get pod drill-pod -o wide
cplab -n cplab-work get events --field-selector involvedObject.name=drill-pod
```

Expected results: `namespace/cplab-work created`. When the loops finish, `crictl ps --name kube-scheduler` prints only its header line, and the scheduler query prints `No resources found in kube-system namespace.`: the kubelet stopped the static Pod and removed its mirror. `pod/drill-pod created` succeeds, because the API server and etcd are fine, but the Pod stays `Pending` with NODE `<none>`, and the events query prints `No resources found in cplab-work namespace.`: not even a `FailedScheduling` event, because no scheduler has looked at the Pod.

Now restore the scheduler and verify both the component and its effect:

```bash
cplab_node mv /etc/kubernetes/cplab-backup/kube-scheduler.yaml /etc/kubernetes/manifests/
for i in $(seq 1 60); do ids=$(cplab_node crictl ps --name kube-scheduler -q) && [[ -n $ids ]] && break; sleep 2; done
for i in $(seq 1 60); do cplab -n kube-system get pod "kube-scheduler-$CPLAB_NODE" >/dev/null 2>&1 && break; sleep 2; done
cplab -n kube-system wait --for=condition=Ready pod/"kube-scheduler-$CPLAB_NODE" --timeout=120s
cplab -n cplab-work wait --for=condition=Ready pod/drill-pod --timeout=180s
cplab -n cplab-work get pod drill-pod -o wide
cplab -n kube-system get lease kube-scheduler -o jsonpath='{.spec.holderIdentity}{"\n"}'
```

Expected results: `crictl ps --name kube-scheduler` has a container ID again and the scheduler mirror Pod reappears. `condition met` prints for it, then for `drill-pod`, usually within a minute. A graceful stop cancels the scheduler and releases its Lease, because its leader-election config sets `ReleaseOnCancel`, so the next process does not wait out the full Lease duration; a hard stop still waits for the Lease to expire. `drill-pod` is `Running` on `<cluster>-control-plane`, and the Lease holder now ends with a different unique ID from Task 2: a new scheduler process took leadership. If `drill-pod` does not become Ready, run `cplab -n cplab-work describe pod drill-pod`; an image pull failure is an environment problem, not part of the exercise.

<details>
<summary>Solution notes for Task 4</summary>

The diagnostic fingerprint of a missing scheduler is a Pending Pod with no `nodeName` and no scheduling events at all, while API writes keep working. A Pod rejected by a healthy scheduler looks different: it has a `FailedScheduling` event naming the reasons. The fix was a file move on the node, and the proof of the fix was the next transition, the Pod receiving a node, not just a Running scheduler Pod.

</details>

### Task 5: Remove the Controller Manager and Restore It

Repeat the pattern with the controller manager. Predict which objects will exist after you create a Deployment while it is gone.

```bash
cplab_node mv /etc/kubernetes/manifests/kube-controller-manager.yaml /etc/kubernetes/cplab-backup/
for i in $(seq 1 30); do ids=$(cplab_node crictl ps --name kube-controller-manager -q) && [[ -z $ids ]] && break; sleep 2; done
for i in $(seq 1 30); do out=$(cplab -n kube-system get pods -l component=kube-controller-manager 2>&1) || true; [[ $out == *"No resources found in kube-system namespace."* ]] && break; sleep 2; done
cplab_node crictl ps --name kube-controller-manager
cplab -n kube-system get pods -l component=kube-controller-manager
cplab -n cplab-work create deployment drill-deploy --image=nginx:1.30 --replicas=2
sleep 15
cplab -n cplab-work get deployment drill-deploy
cplab -n cplab-work get replicasets,pods -l app=drill-deploy
```

Expected results: when the loops finish, `crictl ps --name kube-controller-manager` prints only its header line, and the controller manager query prints `No resources found in kube-system namespace.`. `deployment.apps/drill-deploy created` succeeds, and the Deployment shows READY `0/2` with UP-TO-DATE and AVAILABLE `0`. The ReplicaSet and Pod query prints `No resources found in cplab-work namespace.`: the desired state is stored, but the Deployment controller that would create the ReplicaSet is not running.

Restore it and watch the chain resume:

```bash
cplab_node mv /etc/kubernetes/cplab-backup/kube-controller-manager.yaml /etc/kubernetes/manifests/
for i in $(seq 1 60); do ids=$(cplab_node crictl ps --name kube-controller-manager -q) && [[ -n $ids ]] && break; sleep 2; done
for i in $(seq 1 60); do cplab -n kube-system get pod "kube-controller-manager-$CPLAB_NODE" >/dev/null 2>&1 && break; sleep 2; done
cplab -n kube-system wait --for=condition=Ready pod/"kube-controller-manager-$CPLAB_NODE" --timeout=120s
cplab -n cplab-work rollout status deployment/drill-deploy --timeout=180s
cplab -n cplab-work get replicasets,pods -l app=drill-deploy
cplab_node ls -A /etc/kubernetes/cplab-backup/
```

Expected results: `condition met` for the controller manager Pod, then `deployment "drill-deploy" successfully rolled out`. One ReplicaSet `drill-deploy-<hash>` with 2 desired and 2 ready, and two `Running` Pods. The backup directory is now empty, which proves both manifests went back.

<details>
<summary>Solution notes for Task 5</summary>

The first missing object told you the owner: a Deployment without a ReplicaSet means the Deployment controller has not acted, and the controller manager hosts it. Once it returned, it reconciled the stored desired state without anyone re-applying the Deployment. That is the reconciliation model from the lesson: controllers converge on whatever is in etcd when they start.

</details>

### Task 6: Restart the kubelet and See What Stays

Predict whether restarting the kubelet restarts the static control plane Pods.

```bash
cplab_before=$(cplab_node crictl ps --name kube-apiserver -q)
cplab_node systemctl restart kubelet
cplab wait --for=condition=Ready node/"$CPLAB_NODE" --timeout=120s
cplab_after=$(cplab_node crictl ps --name kube-apiserver -q)
echo "before=$cplab_before after=$cplab_after"
cplab -n kube-system get pods -l tier=control-plane
cplab_node journalctl -u kubelet --no-pager -n 5
```

Expected results: the node reports `condition met`. The `before` and `after` container IDs are the same single ID, and the four control plane Pods keep their earlier RESTARTS counts: the containers belong to containerd, and the restarted kubelet found the running containers for its static Pods instead of recreating them. The journal shows the kubelet starting again. If your IDs differ, record that instead and compare the container start times with `cplab_node crictl ps -a --name kube-apiserver`.

<details>
<summary>Solution notes for Task 6</summary>

Restarting the kubelet restarts the node agent, not the workloads it manages, so it is not a way to restart control plane components. To restart one static Pod on purpose, do what Tasks 4 and 5 did: move its manifest out, wait until its container and its mirror Pod are both gone, and move it back.

</details>

### Task 7: Diagnose an Unannounced Break

Tasks 4 and 5 named the file before you moved it. This task does not. The next block moves exactly one of `kube-scheduler.yaml` and `kube-controller-manager.yaml` into `/etc/kubernetes/cplab-backup/` and does not print which one. Create `drill-mystery` with 2 replicas. Before you open a hint, name the first missing object and the component that should have created it, using *Reading Control Plane Symptoms Like a Chain*.

```bash
cplab_node sh -c 'f=$(shuf -n1 -e kube-scheduler.yaml kube-controller-manager.yaml); mv "/etc/kubernetes/manifests/$f" /etc/kubernetes/cplab-backup/'
for i in $(seq 1 30); do sched=$(cplab_node crictl ps --name kube-scheduler -q); ctrl=$(cplab_node crictl ps --name kube-controller-manager -q); s_api=$(cplab -n kube-system get pods -l component=kube-scheduler 2>&1) || true; c_api=$(cplab -n kube-system get pods -l component=kube-controller-manager 2>&1) || true; [[ -z $sched && $s_api == *"No resources found in kube-system namespace."* ]] && break; [[ -z $ctrl && $c_api == *"No resources found in kube-system namespace."* ]] && break; sleep 2; done
cplab -n cplab-work create deployment drill-mystery --image=nginx:1.30 --replicas=2
sleep 15
cplab -n cplab-work get deployment drill-mystery
cplab -n cplab-work get replicasets,pods -l app=drill-mystery
cplab_node sh -c 'ls -A /etc/kubernetes/cplab-backup/ | wc -l'
```

Expected results, either branch:

- The loop tries at most 30 times, about 2 seconds apart, stops early when one component's container is gone and that same component's mirror Pod is gone, and otherwise ends so the block continues, and it does not print which file moved.
- The backup command prints `1`.

<details>
<summary>Hint: the next object</summary>

Which object should have appeared next? See *Reading Control Plane Symptoms Like a Chain*.

</details>

<details>
<summary>Hint: the static Pod file</summary>

That transition belongs to one static Pod; where does the kubelet read it from?

</details>

<details>
<summary>Feedback for the two files</summary>

- If that file is `kube-scheduler.yaml`, the Deployment exists, a ReplicaSet exists, and its Pods stay `Pending` with NODE `<none>`. The first missing behavior is a node assignment, and the scheduler owns it. The controller manager is still running, which is why the ReplicaSet appeared.
- If that file is `kube-controller-manager.yaml`, the Deployment exists and the ReplicaSet query prints `No resources found in cplab-work namespace.`. The first missing object is the ReplicaSet, and the Deployment controller inside the controller manager owns it.

</details>

Write the owner down, then restore the one file the backup directory holds and prove the next transition. Do not guess the file name: the directory holds the file this run moved. When you are done, `cplab_node ls -A /etc/kubernetes/cplab-backup/` prints nothing, and `drill-mystery` has rolled out.

<details>
<summary>Solution</summary>

```bash
cplab_node sh -c 'f=$(ls -A /etc/kubernetes/cplab-backup/); test -n "$f"; mv "/etc/kubernetes/cplab-backup/$f" /etc/kubernetes/manifests/'
for i in $(seq 1 60); do sched=$(cplab_node crictl ps --name kube-scheduler -q); ctrl=$(cplab_node crictl ps --name kube-controller-manager -q); [[ -n $sched && -n $ctrl ]] && break; sleep 2; done
for i in $(seq 1 60); do cplab -n kube-system get pod "kube-scheduler-$CPLAB_NODE" >/dev/null 2>&1 && cplab -n kube-system get pod "kube-controller-manager-$CPLAB_NODE" >/dev/null 2>&1 && break; sleep 2; done
cplab -n kube-system wait --for=condition=Ready pod -l component=kube-scheduler --timeout=180s
cplab -n kube-system wait --for=condition=Ready pod -l component=kube-controller-manager --timeout=180s
cplab -n cplab-work rollout status deployment/drill-mystery --timeout=180s
cplab_node ls -A /etc/kubernetes/cplab-backup/
```

Expected results: both waits print `condition met`, then `deployment "drill-mystery" successfully rolled out`. The backup listing prints nothing, whichever file this run moved. A scheduler break is proved when the Pending Pods receive a node. A controller-manager break is proved when the missing ReplicaSet appears and the Deployment rolls out.

</details>

### Practice Drills

These drills use general command forms for any kubeadm cluster, outside the lab's helpers. Run node commands on the control plane node itself, and run anything that breaks a component only on a disposable cluster.

#### Drill 1: Component Identification Race

Without looking at notes, identify which component handles each scenario. The target is two minutes, but accuracy matters more than speed because each row maps to an exam troubleshooting path.

| Scenario | Component |
|----------|-----------|
| Stores all cluster state | ___ |
| Decides which node runs a new pod | ___ |
| Authenticates kubectl requests | ___ |
| Creates pods when ReplicaSet changes | ___ |
| Reports node status to control plane | ___ |
| Maintains iptables rules for Services | ___ |
| Holds the scheduler's leader election state | ___ |

<details>
<summary>Solution</summary>

1. etcd
2. kube-scheduler
3. kube-apiserver
4. kube-controller-manager (ReplicaSet controller)
5. kubelet
6. kube-proxy
7. The `kube-scheduler` Lease in `kube-system`, stored through the API server in etcd

</details>

#### Drill 2: Troubleshooting Missing Scheduler

Exercise scenario: Pods are stuck in Pending forever because the scheduler manifest has been moved out of the watched manifest directory. Lab Task 4 runs this in kind; this is the kubeadm form.

```bash
# Setup: Break the scheduler (on the control plane node)
sudo mv /etc/kubernetes/manifests/kube-scheduler.yaml /tmp/
# Wait until the runtime and the API agree the scheduler is gone
for i in $(seq 1 30); do ids=$(sudo crictl ps --name kube-scheduler -q) && [[ -z $ids ]] && break; sleep 2; done
for i in $(seq 1 30); do out=$(kubectl get pods -n kube-system -l component=kube-scheduler 2>&1) || true; [[ $out == *"No resources found in kube-system namespace."* ]] && break; sleep 2; done

# Create a test pod
kubectl run drill-pod --image=nginx:1.30

# Observe the problem
kubectl get pods  # Pending forever
kubectl describe pod drill-pod | grep -A5 Events

# YOUR TASK: Diagnose and fix
# 1. What's missing?
# 2. How do you restore it?
```

<details>
<summary>Hint: the next object</summary>

Which object should have appeared next? See *Reading Control Plane Symptoms Like a Chain*.

</details>

<details>
<summary>Hint: the static Pod file</summary>

That transition belongs to one static Pod; where does the kubelet read it from?

</details>

<details>
<summary>Solution</summary>

```bash
# Wait until the runtime and the API agree, then read both
for i in $(seq 1 30); do ids=$(sudo crictl ps --name kube-scheduler -q) && [[ -z $ids ]] && break; sleep 2; done
for i in $(seq 1 30); do out=$(kubectl get pods -n kube-system -l component=kube-scheduler 2>&1) || true; [[ $out == *"No resources found in kube-system namespace."* ]] && break; sleep 2; done
sudo crictl ps --name kube-scheduler
kubectl get pods -n kube-system -l component=kube-scheduler

# Restore scheduler (on the control plane node)
sudo mv /tmp/kube-scheduler.yaml /etc/kubernetes/manifests/
for i in $(seq 1 60); do ids=$(sudo crictl ps --name kube-scheduler -q) && [[ -n $ids ]] && break; sleep 2; done

# Wait for the mirror to be Ready, then verify
kubectl -n kube-system wait --for=condition=Ready pod -l component=kube-scheduler --timeout=120s
kubectl get pods -n kube-system -l component=kube-scheduler  # Running
kubectl get pod drill-pod -o wide  # Running, with a node

# Cleanup
kubectl delete pod drill-pod
```

The Events section is empty while the scheduler is gone: no component has tried to place the Pod yet.

</details>

#### Drill 3: Troubleshooting Controller Manager Down

Exercise scenario: Deployments are accepted by the API server, but ReplicaSets and Pods are never created because the controller manager manifest has been moved away. Lab Task 5 runs this in kind.

```bash
# Setup (on the control plane node)
sudo mv /etc/kubernetes/manifests/kube-controller-manager.yaml /tmp/
# Wait until the runtime and the API agree the controller manager is gone
for i in $(seq 1 30); do ids=$(sudo crictl ps --name kube-controller-manager -q) && [[ -z $ids ]] && break; sleep 2; done
for i in $(seq 1 30); do out=$(kubectl get pods -n kube-system -l component=kube-controller-manager 2>&1) || true; [[ $out == *"No resources found in kube-system namespace."* ]] && break; sleep 2; done

# Create deployment
kubectl create deployment drill-deploy --image=nginx:1.30 --replicas=3

# Observe
kubectl get deploy  # Shows 0/3 ready
kubectl get rs      # No ReplicaSet created!
kubectl get pods    # No pods!

# YOUR TASK: Diagnose and fix
```

<details>
<summary>Hint: the next object</summary>

Which object should have appeared next? See *Reading Control Plane Symptoms Like a Chain*.

</details>

<details>
<summary>Hint: the static Pod file</summary>

That transition belongs to one static Pod; where does the kubelet read it from?

</details>

<details>
<summary>Solution</summary>

```bash
# Wait until the runtime and the API agree, then read both
for i in $(seq 1 30); do ids=$(sudo crictl ps --name kube-controller-manager -q) && [[ -z $ids ]] && break; sleep 2; done
for i in $(seq 1 30); do out=$(kubectl get pods -n kube-system -l component=kube-controller-manager 2>&1) || true; [[ $out == *"No resources found in kube-system namespace."* ]] && break; sleep 2; done
sudo crictl ps --name kube-controller-manager
kubectl get pods -n kube-system -l component=kube-controller-manager

# Restore controller manager (on the control plane node)
sudo mv /tmp/kube-controller-manager.yaml /etc/kubernetes/manifests/
for i in $(seq 1 60); do ids=$(sudo crictl ps --name kube-controller-manager -q) && [[ -n $ids ]] && break; sleep 2; done

# Watch pods appear
kubectl rollout status deployment drill-deploy  # 3 pods created

# Cleanup
kubectl delete deployment drill-deploy
```

</details>

#### Drill 4: API Server Health Deep Dive

Check API server health using multiple methods and compare what each method proves. The direct curl method is useful from the control plane node, while the `kubectl get --raw` methods verify the authenticated API path.

```bash
# Method 1: Basic connectivity
kubectl cluster-info

# Method 2: Health endpoints
kubectl get --raw='/readyz'
kubectl get --raw='/livez'

# Method 3: Detailed health, and one check at a time
kubectl get --raw='/readyz?verbose' | grep -E '^\[[+-]\]|check'
kubectl get --raw='/readyz/etcd'

# Method 4: Direct curl (on the control plane node)
curl -k https://localhost:6443/livez

# Method 5: Check API server logs for errors
kubectl logs -n kube-system -l component=kube-apiserver --tail=20 | grep -i error
```

#### Drill 5: Watch the Reconciliation Loop

Use two terminals to observe that changing desired state does not directly run containers. The controller manager reacts first, then lower-level objects and node components continue the chain.

```bash
# Terminal 1: Watch controller manager logs
kubectl logs -n kube-system -l component=kube-controller-manager -f | grep -i "replicaset\|deployment"

# Terminal 2: Create, scale, delete deployment
kubectl create deployment watch-me --image=nginx:1.30 --replicas=2
kubectl rollout status deployment watch-me

kubectl scale deployment watch-me --replicas=5
kubectl rollout status deployment watch-me

kubectl delete deployment watch-me

# Observe logs in Terminal 1 - see the controller react to each change
```

#### Drill 6: etcd Exploration

Explore what etcd stores if you have `etcdctl` and the local certificates on a kubeadm control plane node. This reuses the client certificate the API server itself uses for etcd. Avoid listing all keys in production clusters because the output can be large and may expose sensitive object names.

**Lesson advice.**
```bash
# Set up an etcdctl alias (on the control plane node)
alias etcdk='sudo etcdctl --endpoints=https://127.0.0.1:2379 \
  --cacert=/etc/kubernetes/pki/etcd/ca.crt \
  --cert=/etc/kubernetes/pki/apiserver-etcd-client.crt \
  --key=/etc/kubernetes/pki/apiserver-etcd-client.key'

# List some keys (be careful in production!)
etcdk get / --prefix --keys-only | head -50

# Find all pods, and all Services (note the services/specs prefix)
etcdk get /registry/pods --prefix --keys-only
etcdk get /registry/services/specs --prefix --keys-only

# A specific pod's data: mostly binary protobuf, so only look at its size
etcdk get /registry/pods/default/<pod-name> --print-value-only | wc -c
```

#### Drill 7: Restart One Static Pod the Documented Way

Exercise scenario: you changed nothing in a manifest but need the scheduler process restarted. Restarting the kubelet will not do it (lab Task 6), and deleting the mirror Pod will not either. Do this only on a disposable cluster.

```bash
# 1. Note the current container (on the control plane node)
sudo crictl ps --name kube-scheduler

# 2. Move the manifest out. Wait until the runtime and the API agree it is gone, then move it back.
sudo mkdir -p /etc/kubernetes/backup
sudo mv /etc/kubernetes/manifests/kube-scheduler.yaml /etc/kubernetes/backup/
# Keep waiting while crictl fails: an error is not proof that the container is gone
until ids=$(sudo crictl ps --name kube-scheduler -q) && [[ -z $ids ]]; do sleep 2; done
for i in $(seq 1 30); do out=$(kubectl get pods -n kube-system -l component=kube-scheduler 2>&1) || true; [[ $out == *"No resources found in kube-system namespace."* ]] && break; sleep 2; done
sudo mv /etc/kubernetes/backup/kube-scheduler.yaml /etc/kubernetes/manifests/
for i in $(seq 1 60); do ids=$(sudo crictl ps --name kube-scheduler -q) && [[ -n $ids ]] && break; sleep 2; done

# 3. Verify recovery. The loop tries at most 60 times, about 2 seconds apart, then the Ready wait runs whether or not a container id is back.
kubectl -n kube-system wait --for=condition=Ready pod -l component=kube-scheduler --timeout=120s
sudo crictl ps --name kube-scheduler  # a new container ID
kubectl run recovery-test --image=nginx:1.30
kubectl wait --for=condition=Ready pod/recovery-test --timeout=120s
kubectl delete pod recovery-test
```

Move the manifest back only after the container is gone and the mirror Pod is gone. After it is back, `crictl` shows a container and `kubectl wait` reports `condition met` for the mirror. Do not read either view on its own.

### Prediction and transfer cards

These cards practice the outcome *Diagnose control plane failures by connecting symptoms to the API server, etcd, scheduler, controller manager, kubelet, kube-proxy, or container runtime*: for each case, name the owning component and your first check before opening the feedback.

**Card A: One worker's kubelet has been stopped for six minutes.** The API server still answers. This worker's kubelet process was stopped six minutes ago and has not been started again. Its Pods were already running. Predict the node's condition, the taint, and what has happened to ordinary Pods on that node.

<details>
<summary>Feedback for Card A</summary>

The node lifecycle controller marks the Ready condition `Unknown` when heartbeats stop and adds the taint `node.kubernetes.io/unreachable` with effect `NoExecute`. After the default 300-second toleration expires, Pods are marked for deletion, so at six minutes they stay `Terminating` or `Unknown`. The stopped kubelet never confirms the stop, and their containers may keep running. A ReplicaSet replaces Pods that are deleted or terminated, including after a node failure; a bare Pod is not replaced. A StatefulSet does not create a replacement until the old Pod is gone from the API.

First check: `kubectl describe node` for the condition and the taints.

</details>

**Card B: The Event names an untolerated taint.** A new Pod is `Pending`. Its Event says `1 node(s) had untolerated taint(s)` and does not name the taint. Which command do you run next, and which object holds the fact you need?

<details>
<summary>Feedback for Card B</summary>

A `FailedScheduling` event means the scheduler already ran and refused the Pod. In Kubernetes 1.37 the taint reason does not name the taint. Next command: `kubectl describe node`, or `kubectl get nodes -o custom-columns=NAME:.metadata.name,TAINTS:.spec.taints`. The node object holds the taint. <!-- exam-version-literal: example 1.37 -->

</details>

**Card C: A backup file sits in the manifest directory.** Someone left `kube-scheduler.yaml.bak` beside the scheduler manifest in `/etc/kubernetes/manifests/`. Predict what the kubelet does with that file, and where a practice copy belongs.

<details>
<summary>Feedback for Card C</summary>

The kubelet loads every file in `/etc/kubernetes/manifests/` whose name does not start with a dot, whatever its extension, so `kube-scheduler.yaml.bak` is loaded too. Keep the copy outside that directory.

</details>

**Card D: Only Pod creation is slow.** `kubectl get` and watches return quickly, including lists of other resources, but creating a Pod often sits until the client times out. Do you look first at etcd, or at admission? What is the first comparison?

<details>
<summary>Feedback for Card D</summary>

Every list and watch being slow points at the API server and etcd. Kubernetes 1.37 serves most-recent reads from the watch cache, so a fast get, list, or watch leaves the etcd write path untested. A create call returns once the object is stored, and the scheduler binds a new Pod only after that, so the scheduler cannot make the create call time out. <!-- exam-version-literal: example 1.37 -->

Time a write of another kind, such as a configmap create, before you treat a slow Pod creation as storage latency. A slow Pod creation beside a fast configmap write points at admission, quota, or image policy.

</details>

**Success Criteria**:

- [ ] Can identify all control plane components, their Pods, and which of them are static Pods backed by files on the node.
- [ ] Can check API server liveness and readiness using supported health endpoints, and explain why `componentstatuses` is only a hint.
- [ ] Can read the scheduler and controller manager Leases and say what `holderIdentity` and `renewTime` prove.
- [ ] Can find and read control plane component logs through `kubectl` when the API is healthy.
- [ ] Can switch to local kubelet, manifest, and runtime inspection when the API server is unavailable.
- [ ] Can explain what each component does during Deployment creation.
- [ ] Can restore a moved scheduler or controller manager static Pod manifest, and verify the restore by the next transition, not just a Running Pod.

### Cleanup

Remove only what Setup created: this run's kind cluster (which also removes the `cplab-work` namespace, the backup directory inside the node, and every exercise object) and the run's private directory. The function refuses to run unless this session created the cluster and `CPLAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `CPLAB_DIR`, so a directory and a name restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by its per-run name with the Docker provider (the same provider Setup used, whatever `KIND_EXPERIMENTAL_PROVIDER` your shell sets) and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's `kubectl` cache directory, the kubeconfig file and the empty directory. It never touches another kind cluster, your usual kubeconfig, or your own `kubectl` cache.

```bash
cplab_cleanup() {
  local clusters daemon recorded extra
  [[ ${CPLAB_CREATED:-} == true && -n ${CPLAB_CLUSTER:-} && -d ${CPLAB_DIR:-} && -n ${CPLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $CPLAB_DIR =~ ^/tmp/cka-cplab\.[[:alnum:]]{8}$ ||
    $CPLAB_CLUSTER != "cka-cplab-$(printf %s "${CPLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$CPLAB_DIR and $CPLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$CPLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$CPLAB_DOCKER_ID" ]]; then
    echo "The daemon record $CPLAB_DIR/docker-id is missing or differs from CPLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run cplab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$CPLAB_CLUSTER" --kubeconfig "$CPLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $CPLAB_DIR until deletion of $CPLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$CPLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $CPLAB_CLUSTER; run cplab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$CPLAB_DIR/cache" && rm -f -- "$CPLAB_DIR/kubeconfig" && if ! extra=$(find "$CPLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $CPLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$CPLAB_DIR/docker-id" && rmdir -- "$CPLAB_DIR" || { printf '%s\n' "$recorded" > "$CPLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $CPLAB_CLUSTER and $CPLAB_DIR."
  unset CPLAB_CREATED CPLAB_CLUSTER CPLAB_DIR CPLAB_DOCKER_ID CPLAB_NODE cplab_minor cplab_before cplab_after
  unset -f cplab cplab_node
}
if ! cplab_cleanup; then
  echo "cplab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected: kind prints `Deleting cluster "cka-cplab-..."`, then the `Removed kind cluster ...` line. There is no automatic EXIT cleanup: interrupting diagnosis must not silently delete the exercise. If `rmdir` reports that the directory is not empty, you saved other files there; move them out, leave the `docker-id` file in place, and run the Cleanup block again. If `kind get clusters` fails, the function keeps the run's directory and variables so you can run it again once kind works. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `rm -f "$CPLAB_DIR/kubeconfig" "$CPLAB_DIR/kubeconfig.lock"` and run the Cleanup block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, recover in a new one with the `CPLAB_DIR=...`, `CPLAB_CLUSTER=...` and `CPLAB_DOCKER_ID=...` lines Setup printed (if you no longer have them, `ls -d /tmp/cka-cplab.*` shows run directories, and each cluster name is `cka-cplab-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `CPLAB_DOCKER_ID=$(<"$CPLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone). Set the variables to those values, confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `CPLAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and it deletes the cluster through the run's own kubeconfig, so kind never touches your usual kubeconfig. Do this only for a run directory and cluster you know this exercise created.

---

## Sources

Kubernetes behaviour was checked on 2026-11-30 against the current kubernetes.io pages (which serve the Kubernetes 1.37 documentation), the v1.37.0 source tag and the 1.35 to 1.37 changelogs; kind behaviour against the kind v0.33.0 tag and release notes; etcd behaviour against the etcd v3.7.0 tag. Each entry names what it backs. <!-- exam-version-literal: historical 1.35 1.37 -->

- [Kubernetes Components](https://kubernetes.io/docs/concepts/overview/components/) — the control plane and node components, with cloud-controller-manager and kube-proxy marked optional.
- [Communication between Nodes and the Control Plane](https://kubernetes.io/docs/concepts/architecture/control-plane-node-communication/) — the hub-and-spoke pattern: nodes and components talk to the API server.
- [Kubernetes API health endpoints](https://kubernetes.io/docs/reference/using-api/health-checks/) — `/livez` and `/readyz`, `/healthz` "deprecated (since Kubernetes v1.16)", the `verbose` and `exclude` parameters, individual checks such as `/livez/etcd`, and status codes for machines versus verbose text for humans. The output format (`[+]<check> ok`, `[-]<check> failed: reason withheld`, `readyz check passed` or HTTP 500 `readyz check failed`) is in [`staging/src/k8s.io/apiserver/pkg/server/healthz/healthz.go` at v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/server/healthz/healthz.go). <!-- exam-version-literal: historical 1.16 --> <!-- exam-version-literal: example 1.37 -->
- [ComponentStatus at v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/rest/storage_core.go) — still served; probes the controller manager and scheduler at `127.0.0.1` on ports 10257 and 10259 and etcd through the storage configuration. Deprecated in 1.19 per [`staging/src/k8s.io/api/core/v1/lifecycle.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/lifecycle.go); the warning text `v1 ComponentStatus is deprecated in v1.19+` follows the format in [`deprecation.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/deprecation/deprecation.go). <!-- exam-version-literal: historical 1.19 --> <!-- exam-version-literal: example 1.37 -->
- [kube-apiserver](https://kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/), [kube-controller-manager](https://kubernetes.io/docs/reference/command-line-tools-reference/kube-controller-manager/), [kubelet](https://kubernetes.io/docs/reference/command-line-tools-reference/kubelet/) and [kube-proxy](https://kubernetes.io/docs/reference/command-line-tools-reference/kube-proxy/) references — component flags and their defaults.
- [kube-scheduler reference](https://kubernetes.io/docs/reference/command-line-tools-reference/kube-scheduler/) — `--leader-elect` (default true), `--leader-elect-resource-lock` default `leases` with "Supported options are 'leases'", `--leader-elect-lease-duration` default 15s, `--secure-port` default 10259, and the feature gate list showing `CoordinatedLeaderElection` beta and off by default.
- [kube-scheduler leader election at v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-scheduler/app/options/options.go) — the scheduler's `LeaderElectionConfig` sets `ReleaseOnCancel: true` beside `Name: "kube-scheduler"`. On SIGTERM, [`cmd/kube-scheduler/app/server.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-scheduler/app/server.go) cancels the context passed to `LeaderElector.Run`. [`leaderelection.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/client-go/tools/leaderelection/leaderelection.go) then calls `release` when `ReleaseOnCancel` is set, so a cancelled leader gives up the Lease; the field comment says the lock should be released when the run context is cancelled. A process that is killed without cancelling that context does not reach `release`. <!-- exam-version-literal: example 1.37 -->
- [Leases](https://kubernetes.io/docs/concepts/architecture/leases/) — node heartbeats in `kube-node-lease`, leader election Leases for kube-controller-manager and kube-scheduler, and API server identity Leases. The client-go lock code at v1.37.0 ([`resourcelock/interface.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/client-go/tools/leaderelection/resourcelock/interface.go)) returns "endpoints lock is removed, migrate to leases" (and the same for configmaps and the combined locks). <!-- exam-version-literal: example 1.37 -->
- [Coordinated Leader Election](https://kubernetes.io/docs/concepts/cluster-administration/coordinated-leader-election/) — "Beta since Kubernetes v1.33; disabled by default", `LeaseCandidate` objects; the same state for `CoordinatedLeaderElection` in [`staging/src/k8s.io/apiserver/pkg/features/kube_features.go` at v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/features/kube_features.go). <!-- exam-version-literal: historical 1.33 --> <!-- exam-version-literal: example 1.37 -->
- [Controllers](https://kubernetes.io/docs/concepts/architecture/controller/) — the control loop pattern. The 49 controller names are listed in [`cmd/kube-controller-manager/names/controller_names.go` at v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-controller-manager/names/controller_names.go), including `node-lifecycle-controller`, `taint-eviction-controller`, `endpoints-controller` and `endpointslice-controller`. `SeparateTaintEvictionController` is GA since 1.34 in [`pkg/features/kube_features.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go). <!-- exam-version-literal: historical 1.34 --> <!-- exam-version-literal: example 1.37 -->
- [Taints and Tolerations: taint based evictions](https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/#taint-based-evictions) — the `node.kubernetes.io/not-ready` and `unreachable` taints and the default 300-second tolerations. `unreachable` is the Ready condition `Unknown`; `NoExecute` is the effect added for that taint.
- [Force Delete StatefulSet Pods](https://kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/) — a Pod on an unreachable node is not removed from the API automatically. It stays `Terminating` or `Unknown` until the Node object is deleted, the kubelet returns, or someone force-deletes the Pod.
- [ReplicaSet](https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/) — a ReplicaSet replaces Pods that are deleted or terminated, including after a node failure. A Pod that a user created directly is not replaced.
- [Kubernetes API Concepts](https://kubernetes.io/docs/reference/using-api/api-concepts/) — for etcd v3.4.31+ and v3.5.13+, Kubernetes 1.37 serves most-recent reads from the watch cache. <!-- exam-version-literal: example 1.37 -->
- [EndpointSlices](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/) and [Service: Endpoints (deprecated)](https://kubernetes.io/docs/concepts/services-networking/service/#endpoints) — EndpointSlices as the current endpoint API; v1 Endpoints deprecated since v1.33 (`lifecycle.go` at v1.37.0, linked above). <!-- exam-version-literal: historical 1.33 --> <!-- exam-version-literal: example 1.37 -->
- [Virtual IPs and Service Proxies](https://kubernetes.io/docs/reference/networking/virtual-ips/) — kube-proxy modes; `iptables` is the Kubernetes 1.37 default on Linux, with `nftables` the newer alternative. <!-- exam-version-literal: example 1.37 -->
- [Scheduling Framework](https://kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/) and [Kubernetes Scheduler](https://kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/) — filtering and scoring. The v1.37.0 messages `node(s) had untolerated taint(s)` ([`tainttoleration/taint_toleration.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/tainttoleration/taint_toleration.go)), `node(s) didn't match Pod's node affinity/selector` ([`nodeaffinity/node_affinity.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/nodeaffinity/node_affinity.go)) and the `0/%v nodes are available` prefix ([`pkg/scheduler/framework/types.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/types.go)). <!-- exam-version-literal: example 1.37 -->
- [Create static Pods](https://kubernetes.io/docs/tasks/configure-pod-container/static-pod/) — `staticPodPath`, mirror Pods, "the kubelet will ignore files starting with dots", the caution that it processes every other file, and that deleting a mirror Pod does not remove the static Pod. At v1.37.0 the kubelet watches the directory with fsnotify ([`pkg/kubelet/config/file_linux.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/config/file_linux.go)), defaults `fileCheckFrequency` to 20 seconds ([`pkg/kubelet/apis/config/v1beta1/defaults.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go)), and sets the `kubernetes.io/config.mirror` annotation and a `Node` owner on mirror Pods ([`pkg/kubelet/pod/mirror_client.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/pod/mirror_client.go)). <!-- exam-version-literal: example 1.37 -->
- [Certificate Management with kubeadm: manual certificate renewal](https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-certs/#manual-certificate-renewal) — restarting a static Pod by moving its manifest out of `/etc/kubernetes/manifests/`, waiting `fileCheckFrequency`, and moving it back.
- [kubeadm 1.37 constants](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/constants/constants.go) — `DefaultEtcdVersion = "3.7.0-0"`, the etcd fallback to the nearest supported version for 1.37, the manifest directory `/etc/kubernetes/manifests`, ports 6443, 10257, 10259, 2379 and the etcd metrics port 2381. The kubeadm control plane manifests at v1.37.0 ([`phases/controlplane/manifests.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/controlplane/manifests.go), [`phases/etcd/local.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/etcd/local.go)) set the `/livez`, `/readyz` and `/healthz` probes, `--leader-elect=true`, and `--controllers=*,bootstrapsigner,tokencleaner`. <!-- exam-version-literal: example 1.37 -->
- [Operating etcd clusters for Kubernetes](https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/) — `etcdctl` versus `etcdutl`, securing etcd with TLS, and backups. The API server stores built-in objects as protobuf (`DefaultStorageMediaType` in [`pkg/controlplane/apiserver/options/options.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controlplane/apiserver/options/options.go)), and the `services/specs` and `services/endpoints` key prefixes are set in [`pkg/kubeapiserver/default_storage_factory_builder.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubeapiserver/default_storage_factory_builder.go).
- [Encrypting Confidential Data at Rest](https://kubernetes.io/docs/tasks/administer-cluster/encrypt-data/) — Secrets are stored unencrypted in etcd unless encryption at rest is configured.
- [etcd v3.4 changelog](https://github.com/etcd-io/etcd/blob/main/CHANGELOG/CHANGELOG-3.4.md) — "Make `ETCDCTL_API=3 etcdctl` default". In etcd v3.7.0, [`etcdctl/main.go`](https://github.com/etcd-io/etcd/blob/v3.7.0/etcdctl/main.go) starts only the v3 command set, and [`pkg/flags/flag.go`](https://github.com/etcd-io/etcd/blob/v3.7.0/pkg/flags/flag.go) logs any unused `ETCDCTL_` variable as "unrecognized environment variable". etcd's `/readyz` answers `ok` on success ([`server/etcdserver/api/etcdhttp/health.go`](https://github.com/etcd-io/etcd/blob/v3.7.0/server/etcdserver/api/etcdhttp/health.go)).
- [etcd v3.7 runtime reconfiguration](https://etcd.io/docs/v3.7/op-guide/runtime-configuration/) — membership changes and why a majority quorum is required.
- [Debug a Kubernetes cluster](https://kubernetes.io/docs/tasks/debug/debug-cluster/) and [Debugging Kubernetes nodes with crictl](https://kubernetes.io/docs/tasks/debug/debug-cluster/crictl/) — cluster-level debugging and `crictl ps`, `crictl logs` and `crictl images` on a node.
- [Version Skew Policy: kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl is supported within one minor version of `kube-apiserver`, so 1.36 to 1.38 for the 1.37 lab cluster. <!-- exam-version-literal: example 1.36 1.37 1.38 -->
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` digest used by the lab (also in `docs/pins/kubernetes.yaml`) and "You *must* use the `@sha256` digest". kind v0.33.0 builds node images on `kindest/base:v20260820-69b56db7` ([`pkg/build/nodeimage/defaults.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/build/nodeimage/defaults.go)), built from a commit that includes the [base image Dockerfile](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/base/Dockerfile) bump to containerd `v2.3.4`. A single-node kind cluster has its control-plane taint removed ([`kubeadminit/init.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/create/actions/kubeadminit/init.go)).
- [cncf.io: CKA](https://www.cncf.io/training/certification/cka/) — the CKA exam and its Cluster Architecture, Installation and Configuration domain.

## Next Module

[Module 1.2: Extension Interfaces (CNI, CSI, CRI)](../module-1.2-extension-interfaces/) - How Kubernetes plugs in networking, storage, and container runtimes.
