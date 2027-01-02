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
> **Time**: About 35–45 minutes for reading and 40 minutes for the hands-on exercise.
>
> **Prerequisites**: [Module 0.1: Cluster Setup](../../part0-environment/module-0.1-cluster-setup/)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Every Kubernetes reference on this page is verified against Kubernetes 1.37 documentation and the `v1.37.0` source tag. The hands-on exercise uses a pinned Kubernetes 1.37 kind node image. <!-- exam-version-literal: example 1.37 -->

**Short on time?** Daily Dojo practice for this module is not available yet; the [Daily Dojo hub](/daily/#cka-module-1.1) shows its status.

---

## Learning Outcomes

After this module, you will be able to:

- **Diagnose** control plane failures by connecting symptoms to the API server, etcd, scheduler, controller manager, kubelet, kube-proxy, or container runtime.
- **Trace** a Kubernetes object request from `kubectl` through authentication, authorization, admission, validation, storage, scheduling, reconciliation, and node execution.
- **Compare** control plane and worker node responsibilities so you can choose the right logs, health checks, and recovery path during an outage.
- **Recover** a failed static-pod control plane component by inspecting manifests, reading local node logs, and restoring the correct file.

---

## Why This Module Matters

A Kubernetes cluster has two sides: a **control plane** and one or more **worker nodes** ([Kubernetes Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/)). The control plane makes cluster-wide decisions and records desired state. Worker nodes run application containers inside **Pods**—the smallest deployable units in Kubernetes, holding one or more containers ([Pods](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/)).

Higher-level objects automate Pod management. A **Deployment** declares how many identical Pods you want and how to roll out updates ([Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/)). It manages a **ReplicaSet**, which keeps the requested number of Pods running ([ReplicaSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/)). When a new Pod has been accepted by the cluster but is not yet running, its phase is `Pending` ([Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)).

Hypothetical scenario: developers report that new workloads no longer start on a cluster. Existing applications still answer traffic, a Deployment asks for more replicas, and nothing new comes up. Each control plane failure stalls a different handoff:

- If the **API server** is down, `kubectl` commands fail.
- If **etcd** (the cluster's key-value database) is slow or unreachable, state writes stall across unrelated resource types.
- If the **scheduler** is stopped, new Pods without an explicit `spec.nodeName` are accepted but stay unassigned until the scheduler returns.
- If the **controller manager** is stopped, Deployments are accepted but no ReplicaSets or Pods are created.

Think of the cluster like an airport control tower. The API server is the radio desk where every request arrives. etcd is the logbook that records every approved plan. The scheduler assigns each flight to an open gate. Controllers compare the flight plan with reality and issue fixes. On each runway, the node agent (**kubelet**) directs the ground crew.

Start every investigation at the handoff that stalled. If a Pod was never created from a Deployment, look at the controller manager before reading application logs. If `kubectl` itself cannot connect, go straight to the control plane node.

---

## Control Plane Map and Request Path

### Control Plane and Node Components

Every cluster combines core control plane components with node components ([Kubernetes Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/)). In a cluster bootstrapped with **kubeadm** using the default **stacked etcd** topology, the four core control plane components run as **static Pods** managed directly by the `kubelet` on the control plane node; with an external etcd cluster, kubeadm skips the local `etcd` manifest and runs only the other three as local static Pods ([kubeadm Implementation Details](https://v1-37.docs.kubernetes.io/docs/reference/setup-tools/kubeadm/implementation-details/#generate-static-pod-manifest-for-local-etcd)).

```
┌─────────────────────────────────────────────────────────────────────────┐
│                            CONTROL PLANE                                │
│                                                                         │
│  ┌────────────────┐       ┌─────────────┐       ┌────────────────────┐  │
│  │ kube-apiserver │◄─────►│    etcd     │       │   kube-scheduler   │  │
│  │  (API front    │       │  (storage)  │       │    (placement)     │  │
│  │     door)      │       └─────────────┘       └─────────▲──────────┘  │
│  │                │◄──────────────────────────────────────┘             │
│  │                │       ┌──────────────────────────────────────────┐  │
│  │                │◄─────►│          kube-controller-manager         │  │
│  │                │       │  (49 built-in controllers in v1.37.0)    │  │
│  └───────▲────────┘       └──────────────────────────────────────────┘  │
└──────────┼──────────────────────────────────────────────────────────────┘
           │
           │  kubelet ──► API server  (API server ──► kubelet for logs/exec)
           ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                            WORKER NODES                                 │
│  ┌────────────────────────────────┐  ┌────────────────────────────────┐ │
│  │ Node 1                         │  │ Node 2                         │ │
│  │ ┌─────────┐  ┌──────────────┐  │  │ ┌─────────┐  ┌──────────────┐  │ │
│  │ │ kubelet │  │  kube-proxy  │  │  │ │ kubelet │  │  kube-proxy  │  │ │
│  │ └─────────┘  └──────────────┘  │  │ └─────────┘  └──────────────┘  │ │
│  │ ┌────────────────────────────┐ │  │ ┌────────────────────────────┐ │ │
│  │ │ Container runtime          │ │  │ │ Container runtime          │ │ │
│  │ │ (e.g., containerd)         │ │  │ │ (e.g., containerd)         │ │ │
│  │ └────────────────────────────┘ │  │ └────────────────────────────┘ │ │
│  └────────────────────────────────┘  └────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────────┘
```

| Component | Runs On | Role |
|-----------|---------|------|
| `kube-apiserver` | Control plane | Exposes the Kubernetes HTTP API; validates and persists cluster objects ([Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/#control-plane-components)) |
| `etcd` | Control plane | Consistent, highly available key-value store for persisted cluster data ([Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/#control-plane-components)) |
| `kube-scheduler` | Control plane | Watches unscheduled Pods and selects a node for each one ([Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/#control-plane-components)) |
| `kube-controller-manager` | Control plane | Runs built-in control loops that drive observed state toward desired state ([Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/#control-plane-components)) |
| `cloud-controller-manager` | Control plane (optional) | Links the cluster to a cloud provider's API; absent on local or bare-metal clusters ([Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/#control-plane-components)) |
| `kubelet` | Every node | Ensures containers described in assigned Pods are running and healthy ([Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/#node-components)) |
| `kube-proxy` | Every node (optional) | Maintains node network rules for Services; some network plugins replace it ([Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/#node-components)) |
| Container runtime | Every node | Runs containers through the Container Runtime Interface (CRI), for example `containerd` ([Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/#node-components)) |

Two components are optional ([Kubernetes Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/)). `cloud-controller-manager` runs only when the cluster integrates with a cloud provider. `kube-proxy` is optional when a network plugin handles Service traffic directly, though kubeadm and kind both deploy `kube-proxy` as a **DaemonSet** (one Pod per matching node) by default.

### Hub-and-Spoke Communication and Request Pipeline

All cluster components coordinate state through `kube-apiserver` over HTTPS ([Control Plane-Node Communication](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/control-plane-node-communication/)). Only `kube-apiserver` talks directly to `etcd`. The API server also initiates connections back to the `kubelet` on nodes for operations such as `kubectl logs`, `kubectl exec`, and port forwarding ([Control Plane-Node Communication](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/control-plane-node-communication/#control-plane-to-node)).

```
┌─────────────────────────────────────────────────────────────────┐
│                    All Roads Lead to API Server                  │
│                                                                  │
│   kubectl ────────────────┐                                      │
│   kube-scheduler ─────────┼────► kube-apiserver ◄───► etcd       │
│   kube-controller-manager ┤                                      │
│   kubelet ────────────────┤                                      │
│   kube-proxy ─────────────┘                                      │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

When you run `kubectl`, it reads your **kubeconfig** file (holding the API server URL, cluster CA certificate, and user credentials) and sends an HTTPS request to `kube-apiserver` ([Organizing Cluster Access Using kubeconfig Files](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/organize-cluster-access-kubeconfig/)). A creation request passes through a fixed pipeline inside `kube-apiserver` ([Controlling Access to the Kubernetes API](https://v1-37.docs.kubernetes.io/docs/concepts/security/controlling-access/), [Admission Controllers](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/admission-controllers/), [`create.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/handlers/create.go#L119-L137), [`store.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/registry/generic/registry/store.go#L569-L577)):

```
1. kubectl ──► API Server: HTTPS request ("Create this Pod")
2. Authentication:       Who is making this request? (HTTP 401 if denied)
3. Authorization:        Is this user allowed to perform this action? (HTTP 403 if denied)
4. Request decoding:     API server decodes the request body (malformed or strict field errors fail here)
5. Mutating admission:   Admission plugins or webhooks may modify defaults on the object
6. Object validation:    API server validates the object against the API schema and field rules
7. Validating admission: Admission plugins or webhooks may enforce policy and reject the object
8. Persistence:          API server writes the accepted object to etcd
9. Response:             API server returns success to kubectl (Pod is Pending, not yet scheduled)
```

Persisting the Pod in etcd records desired state only. An ordinary Pod does not run until `kube-scheduler` binds it to a node (setting `.spec.nodeName`) and that node's `kubelet` starts its containers through the container runtime.

### Local Autonomy During a Control Plane Outage

Once `kubelet` has started a Pod's containers through the container runtime, those containers run as local processes on the node. They do not need a continuous connection to `kube-apiserver` to stay alive. If `kube-apiserver` goes down, existing containers keep serving, while new API requests, scheduling, scaling, status updates, and controller reconciliation stop until the API returns.

> **Pause and predict:** The API server is unreachable, but a worker node already has healthy web containers serving traffic. Which activities keep working on that node, and which activities must wait?

<details>
<summary>Check your prediction</summary>

Already running containers keep serving because the local `kubelet` and container runtime manage them on the node. New `kubectl` commands, new Pod scheduling, Deployment scaling, self-healing for deleted Pods, and node status updates wait until `kube-apiserver` returns. When `kubectl` cannot connect, inspect the control plane node directly with `journalctl`, `crictl`, and the static Pod manifests.

</details>

### Static Pods and Mirror Pods

A **static Pod** is managed directly by the `kubelet` on one node rather than through the API server ([Create static Pods](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/static-pod/)). In a kubeadm cluster, `kube-apiserver`, `kube-scheduler`, `kube-controller-manager`, and local `etcd` live as YAML manifest files in `/etc/kubernetes/manifests/` ([`constants.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/constants/constants.go)).

The `kubelet` reads the directory configured by `staticPodPath` in its configuration file. On Linux, it watches that directory with `fsnotify` ([`file_linux.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/config/file_linux.go)) and also rescans it on `fileCheckFrequency`, which defaults to `20s` ([`defaults.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go)).

For every static Pod it runs, the `kubelet` creates a read-only **mirror Pod** in `kube-apiserver` so you can see it in `kubectl get pods -n kube-system` ([Create static Pods](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/static-pod/)). Each mirror Pod carries the `kubernetes.io/config.mirror` annotation and lists the `Node` as its owner ([`mirror_client.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/pod/mirror_client.go)).

Two static-Pod rules trip up operators often:

1. **Deleting a mirror Pod with `kubectl` does not stop or restart the static Pod.** The `kubelet` immediately recreates the mirror Pod because the manifest file is still on disk. To repair or restart a static Pod, edit or move its manifest file on the node.
2. **The `kubelet` ignores dot-files (`.` prefix) and subdirectories, and loads every other regular file in `staticPodPath` regardless of extension** ([Create static Pods](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/static-pod/), [`file.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/config/file.go)). Saving `kube-scheduler.yaml.bak` inside `/etc/kubernetes/manifests/` makes the `kubelet` load the backup too; always keep manifest backups in a separate directory outside `/etc/kubernetes/manifests/`.

---

## API Server and etcd: Front Door and Source of Truth

### Checking API Server Health

`kube-apiserver` exposes HTTP health endpoints that report its status ([Kubernetes API health endpoints](https://v1-37.docs.kubernetes.io/docs/reference/using-api/health-checks/)):

- `/livez` reports whether the API server process is alive or stuck and needs a restart.
- `/readyz` reports whether the API server is ready to accept traffic; it can fail temporarily during startup or while waiting for `etcd` or its in-memory watch cache.
- `/healthz` is deprecated since Kubernetes v1.16 in favor of `/livez` and `/readyz`. <!-- exam-version-literal: historical 1.16 -->

Automated probes rely on the HTTP status code (`200` healthy, `500` failed). Operators can append `?verbose` to print one line per check (`[+]<name> ok`) ending with `readyz check passed` or `livez check passed`; a failing check prints `[-]<name> failed: reason withheld` with HTTP 500 ([`healthz.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/server/healthz/healthz.go)). You can query one check (`/readyz/etcd`) or exclude one (`?verbose&exclude=etcd`).

A legacy command, `kubectl get componentstatuses`, reads the `v1 ComponentStatus` API—deprecated since Kubernetes v1.19 ([`lifecycle.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/lifecycle.go)). That API is computed dynamically rather than stored in etcd: in Kubernetes 1.37 it probes `/healthz` over HTTPS only at `127.0.0.1` on ports `10259` (scheduler) and `10257` (controller manager), plus etcd via the API server's storage configuration ([`componentstatus/rest.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/componentstatus/rest.go#L79-L94), [`storage_core.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/rest/storage_core.go)). If a component binds to a different address or port, `componentstatuses` misses it. Treat it as a quick hint, not final proof. <!-- exam-version-literal: historical 1.19 --> <!-- exam-version-literal: example 1.37 -->

```bash
# Preferred API server health checks
kubectl get --raw='/readyz?verbose'
kubectl get --raw='/livez?verbose'
kubectl get --raw='/readyz/etcd'
kubectl get --raw='/readyz?verbose&exclude=etcd'

# When the API answers: read the mirror Pod logs
kubectl -n kube-system logs kube-apiserver-<CONTROL_PLANE_NODE>

# When the API is down: inspect the manifest and container on the control plane node
ssh <CONTROL_PLANE_NODE> -- sudo cat /etc/kubernetes/manifests/kube-apiserver.yaml
ssh <CONTROL_PLANE_NODE> -- sudo crictl ps -a --name kube-apiserver
ssh <CONTROL_PLANE_NODE> -- sudo crictl logs <CONTAINER_ID>
```

In kubeadm 1.37 static Pod manifests (default stacked topology), each component carries health probes ([`manifests.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/controlplane/manifests.go), [`etcd/local.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/etcd/local.go)): <!-- exam-version-literal: example 1.37 -->

| Static Pod | Default Port | Scheme | Probe Paths |
|------------|--------------|--------|-------------|
| `kube-apiserver` | `6443` | HTTPS | `/livez` (liveness, startup), `/readyz` (readiness) |
| `kube-scheduler` | `10259` | HTTPS | `/livez` (liveness, startup), `/readyz` (readiness) |
| `kube-controller-manager` | `10257` | HTTPS | `/healthz` (liveness, startup) |
| `etcd` (local) | `2381` (health/metrics; client port is `2379`) | HTTP (`127.0.0.1:2381`) | `/livez` (liveness), `/readyz` (readiness, startup) |

### etcd: Durable Source of Truth

The API server stores persisted cluster objects in **etcd** under a key prefix (`/registry` by default, set by `--etcd-prefix`) ([`kube-apiserver` reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/)). Not every API resource lives in etcd—computed or operation resources such as `ComponentStatus` are served without etcd keys ([`componentstatus/rest.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/componentstatus/rest.go#L67-L94)). Most persisted resources use their resource name in the key path, while a few core resources use legacy prefixes configured in the API server—notably `services` (`services/specs`), `endpoints` (`services/endpoints`), `nodes` (`minions`), `replicationcontrollers` (`controllers`), and `ingresses` (`ingress`) ([`default_storage_factory_builder.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubeapiserver/default_storage_factory_builder.go)):

```
Key format: /registry/<resource-prefix>/<namespace>/<name>

Examples:
/registry/pods/default/nginx
/registry/services/specs/kube-system/kube-dns
/registry/secrets/default/my-secret
/registry/deployments/production/web-app
```

By default, `kube-apiserver` encodes built-in objects in **Protocol Buffers** (compact binary encoding, not plain YAML) ([`options.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controlplane/apiserver/options/options.go)). Secrets are stored **unencrypted** in etcd unless you explicitly configure encryption at rest ([Encrypting Confidential Data at Rest](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/encrypt-data/)). Anyone who can read etcd or an etcd snapshot can read every Secret stored there.

For high availability, etcd runs an odd number of members ([etcd v3.7 FAQ: why an odd number of members](https://etcd.io/docs/v3.7/faq/#why-an-odd-number-of-cluster-members)) using **Raft consensus** ([etcd v3.7 FAQ: failure tolerance](https://etcd.io/docs/v3.7/faq/#what-is-failure-tolerance)). Raft requires a **quorum** (strict majority of configured members) to commit writes and maintain leadership:

```
┌─────────────────────────────────────────────────────────────────┐
│                    etcd Cluster (Raft Consensus)                 │
│                                                                  │
│                         etcd-1 (leader)                         │
│                      ╱                   ╲                      │
│                   ▼                       ▼                     │
│           etcd-2 (follower)       etcd-3 (follower)             │
│                                                                  │
│   Writes go to leader and replicate to a majority (quorum)      │
│   3 members: quorum = 2 (tolerates 1 member failure)            │
│   5 members: quorum = 3 (tolerates 2 member failures)           │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

Adding a fourth member to a three-member cluster raises quorum from 2 to 3 without adding fault tolerance (both 3-member and 4-member clusters tolerate only 1 failure), which is why production HA clusters use 3 or 5 members.

On a kubeadm cluster, etcd's client port (`2379`) requires **mutual TLS**—both server and client present certificates signed by the etcd CA—and kubeadm generates a dedicated `healthcheck-client` certificate under `/etc/kubernetes/pki/etcd/` ([PKI Certificates and Requirements](https://v1-37.docs.kubernetes.io/docs/setup/best-practices/certificates/)). kubeadm 1.37 deploys etcd `3.7.0-0` by default ([`constants.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/constants/constants.go#L329-L330)). Use `etcdctl` for live cluster commands (health, member list, saving snapshots) and `etcdutl` for offline snapshot operations such as restoring a saved snapshot file ([Operating etcd clusters for Kubernetes](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/)). <!-- exam-version-literal: example 1.37 -->

```bash
# Direct etcd health and membership on a kubeadm control plane node
ssh <CONTROL_PLANE_NODE> -- sudo etcdctl endpoint health \
  --endpoints=https://127.0.0.1:2379 \
  --cacert=/etc/kubernetes/pki/etcd/ca.crt \
  --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt \
  --key=/etc/kubernetes/pki/etcd/healthcheck-client.key

ssh <CONTROL_PLANE_NODE> -- sudo etcdctl member list -w table \
  --endpoints=https://127.0.0.1:2379 \
  --cacert=/etc/kubernetes/pki/etcd/ca.crt \
  --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt \
  --key=/etc/kubernetes/pki/etcd/healthcheck-client.key

# Without etcdctl: kubeadm's local HTTP health endpoint
ssh <CONTROL_PLANE_NODE> -- curl -fsS http://127.0.0.1:2381/readyz
```

Keep one read-path subtlety in mind: in Kubernetes 1.37 with supported etcd versions (`v3.4.31+`, `v3.5.13+`, including `v3.7.0`), `kube-apiserver` can serve consistent `LIST` requests from its in-memory watch cache, whereas a `GET` for a single object with an unspecified `resourceVersion` still goes to underlying storage ([Kubernetes API Concepts](https://v1-37.docs.kubernetes.io/docs/reference/using-api/api-concepts/), [`delegator.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/storage/cacher/delegator.go#L110-L143)). Fast list reads therefore do not prove that etcd writes are fast. <!-- exam-version-literal: example 1.37 -->

> **Pause and predict:** `kubectl apply` times out across unrelated Deployments, Services, and ConfigMaps, and `kube-apiserver` logs show storage latency warnings. Which component should you inspect first, and why is `kube-scheduler` not the first suspect?

<details>
<summary>Check your prediction</summary>

Check `kube-apiserver` readiness (`/readyz?verbose`) and `etcd` health first. Every API write must commit to `etcd` before any controller or scheduler can react, so etcd slowness affects unrelated resource types together. `kube-scheduler` only binds Pods after they are already stored in `etcd`.

</details>

---

## Scheduler, Controllers, and Node Agents

### kube-scheduler: Filtering, Scoring, and Binding

`kube-scheduler` watches the API server for newly created Pods whose `.spec.nodeName` is empty ([Kubernetes Scheduler](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/)). It places each Pod in two stages before binding it ([Scheduling Framework](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/)):

```
┌────────────────────────────────────────────────────────────────┐
│                      Scheduling Process                         │
│                                                                 │
│  1. New Pod stored in etcd (spec.nodeName is empty)            │
│                                │                                │
│  2. kube-scheduler watches API ▼                                │
│     adds Pod to scheduling queue (unless schedulingGates set)   │
│                                                                 │
│  3. Filtering (hard requirements): Which nodes CAN run it?     │
│     - Allocatable CPU and memory                                │
│     - NoSchedule and NoExecute taints matched by tolerations    │
│     - Node selectors and required affinity rules                │
│                                                                 │
│  4. Scoring (soft preferences): Which feasible node is best?   │
│     - Resource balance, topology spread, affinity weights       │
│     - PreferNoSchedule taints (soft avoidance)                  │
│                                                                 │
│  5. Binding: Scheduler writes chosen nodeName to API server    │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

A **taint** on a node repels Pods unless the Pod defines a matching **toleration** ([Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/)). `NoSchedule` and `NoExecute` are hard constraints enforced during Filtering, while `PreferNoSchedule` is a soft preference evaluated during Scoring—a node with an untolerated `PreferNoSchedule` taint can still run the Pod if no better node is available.

If no node passes Filtering, `kube-scheduler` emits a `FailedScheduling` Event and leaves the Pod `Pending`. In Kubernetes 1.37, the taint rejection text is `node(s) had untolerated taint(s)` ([`taint_toleration.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/tainttoleration/taint_toleration.go))—without naming the taint key, which you read from `kubectl describe node`—and the node selector/affinity text is `node(s) didn't match Pod's node affinity/selector` ([`node_affinity.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/nodeaffinity/node_affinity.go)). <!-- exam-version-literal: example 1.37 -->

`FailedScheduling` is positive evidence that a running scheduler tried to place the Pod. The absence of Events is **not** proof by itself that `kube-scheduler` is stopped: Events are best-effort and expire ([Event v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/event-v1/)), and a healthy scheduler also skips Pods carrying `.spec.schedulingGates` without emitting `FailedScheduling` ([Pod Scheduling Readiness](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-scheduling-readiness/)). When a Pending Pod has no Events, check `.spec.schedulingGates`, the scheduler's renewing Lease, and its container on the control plane node.

```bash
# Inspect Pod Events and scheduling gates when a Pod stays Pending
kubectl describe pod <POD_NAME>

# Inspect the scheduler mirror Pod and its logs
kubectl -n kube-system get pods -l component=kube-scheduler
kubectl -n kube-system logs kube-scheduler-<CONTROL_PLANE_NODE>
```

> **Pause and predict:** A Pod requests 4 CPU cores and 8Gi of memory, but no node has that much free capacity. What Pod phase and Event do you expect, and would restarting `kube-scheduler` fix it?

<details>
<summary>Check your prediction</summary>

The Pod stays `Pending` and `kubectl describe pod` shows a `FailedScheduling` Event reporting insufficient CPU or memory. Restarting `kube-scheduler` will not fix it because the scheduler is working as designed and rejecting an impossible placement.

</details>

### Leader Election and Leases

In a high-availability control plane, multiple replicas of `kube-scheduler` and `kube-controller-manager` can run at once, but only one **leader** per component performs active work ([Leases](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/leases/)). Both components coordinate leadership through **Lease** objects (`coordination.k8s.io/v1`) in `kube-system`, named `kube-scheduler` and `kube-controller-manager`.

On each Lease, `spec.holderIdentity` names the recorded holder and `spec.renewTime` shows when it last renewed its lock. On an ungraceful exit, `spec.holderIdentity` keeps the previous holder until another candidate takes over, so confirm that `spec.renewTime` keeps advancing within the lease duration (`15s` by default) rather than assuming a listed holder is still active ([`leaderelection.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/client-go/tools/leaderelection/leaderelection.go)). By default in Kubernetes 1.37, `--leader-elect` is `true`, `--leader-elect-lease-duration` is `15s`, `--leader-elect-renew-deadline` is `10s`, and `--leader-elect-retry-period` is `2s` ([`kube-scheduler` reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-scheduler/), [`kube-controller-manager` reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-controller-manager/)). kubeadm starts both with `--leader-elect=true` even on a single-node control plane ([`manifests.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/controlplane/manifests.go)). <!-- exam-version-literal: example 1.37 -->

```bash
kubectl -n kube-system get lease kube-scheduler kube-controller-manager
kubectl -n kube-system get lease kube-scheduler \
  -o jsonpath='{.spec.holderIdentity}{"  "}{.spec.renewTime}{"\n"}'
```

### kube-controller-manager: Reconciliation Loops

A **controller** is a control loop that watches desired state and observed state through `kube-apiserver`, compares them, and takes action until they match ([Controllers](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/controller/)). `kube-controller-manager` bundles 49 named built-in controllers in Kubernetes v1.37.0 into one binary ([`controller_names.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-controller-manager/names/controller_names.go)). kubeadm enables the default set plus two bootstrap controllers with `--controllers=*,bootstrapsigner,tokencleaner` ([`manifests.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/controlplane/manifests.go)). <!-- exam-version-literal: example 1.37 -->

```
┌────────────────────────────────────────────────────────────────┐
│                    Controller Loop Pattern                      │
│                                                                 │
│                    ┌─────────────────┐                         │
│                    │  Desired State  │                         │
│                    │  (in etcd)      │                         │
│                    └────────┬────────┘                         │
│                             │ Compare                          │
│                             ▼                                   │
│            Does observed state = desired state?                │
│                             │                                   │
│              ┌──────────────┴──────────────┐                   │
│              │ YES                    NO   │                   │
│              ▼                             ▼                   │
│         Do nothing                   Take action               │
│         (wait & watch)         (create / update / delete)      │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

| Controller | Watches | Action |
|------------|---------|--------|
| **Deployment** | Deployments | Creates and updates ReplicaSets to roll out desired Pod templates ([Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/)) |
| **ReplicaSet** | ReplicaSets, Pods | Creates or deletes Pods so active Pods it owns match `spec.replicas` ([ReplicaSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/)) |
| **Node lifecycle** | Nodes, node Leases | Marks a node's `Ready` condition `Unknown` after `--node-monitor-grace-period` (default `50s`) without heartbeats and adds `node.kubernetes.io/unreachable` or `node.kubernetes.io/not-ready` taints ([`kube-controller-manager` reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-controller-manager/), [Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/#taint-based-evictions)) |
| **Taint eviction** | Nodes, Pods | Evicts Pods that do not tolerate a node's `NoExecute` taints (default `300s` toleration for unreachable or not-ready nodes) ([Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/#taint-based-evictions)) |
| **Job** | Jobs, Pods | Creates Pods for one-off tasks and tracks completion ([Jobs](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/job/)) |
| **EndpointSlice** | Services, Pods | Maintains `EndpointSlice` objects listing backing Pod IPs and readiness for Services that select Pods ([EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/), [Services without selectors](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#services-without-selectors)) |
| **Endpoints** (legacy) | Services, Pods | Maintains legacy `v1 Endpoints`, deprecated since v1.33 in favor of `EndpointSlice` ([Service: Endpoints](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#endpoints)) <!-- exam-version-literal: historical 1.33 --> |
| **ServiceAccount** | Namespaces | Ensures each active namespace has a `default` ServiceAccount ([Service Accounts](https://v1-37.docs.kubernetes.io/docs/concepts/security/service-accounts/)) |
| **Namespace** | Namespaces | Removes namespaced objects when a namespace is deleted unless a finalizer blocks removal ([Namespaces Walkthrough](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/namespaces/)) |

Node failure handling is split across two controllers: `node-lifecycle-controller` taints unhealthy nodes, and `taint-eviction-controller` evicts Pods that do not tolerate those taints (`SeparateTaintEvictionController` reached GA in v1.34, [`pkg/features/kube_features.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go)); [Module 5.4: Worker Nodes](../../part5-troubleshooting/module-5.4-worker-nodes/) walks through that timing live. <!-- exam-version-literal: historical 1.34 -->

Here is a `ReplicaSet` manifest showing how a controller matches Pods by label selector:

```yaml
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

Matching labels alone do not make a Pod count toward this ReplicaSet: the ReplicaSet controller counts **active Pods it owns**, including eligible matching Pods it adopts, and excludes Pods already controlled by another owner ([`replica_set.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/replicaset/replica_set.go#L804-L808)).

> **Pause and predict:** `kube-controller-manager` stops while `kube-apiserver`, `etcd`, and `kube-scheduler` keep running. Can you still create a bare Pod? What happens if you scale a Deployment from 3 to 5 replicas?

<details>
<summary>Check your prediction</summary>

A bare Pod can still be created and scheduled because `kube-apiserver`, `etcd`, and `kube-scheduler` are healthy. Scaling a Deployment from 3 to 5 updates the Deployment in `etcd`, but no new Pods appear until `kube-controller-manager` returns and reconciles the Deployment and its ReplicaSet. Existing Pods keep serving.

</details>

```bash
kubectl -n kube-system get pods -l component=kube-controller-manager
kubectl -n kube-system logs kube-controller-manager-<CONTROL_PLANE_NODE> | grep -Ei 'error|failed'
```

### Node Agents: kubelet, kube-proxy, and Container Runtime

Every node relies on three node-side pieces ([Kubernetes Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/#node-components)):

1. **`kubelet`**: Usually runs as a `systemd` service, not as a Pod. It registers the node, renews the node's Lease in `kube-node-lease` as a heartbeat ([Leases](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/leases/#node-heart-beats)), watches Pods assigned to its node, and asks the container runtime to start their containers.
2. **`kube-proxy`**: Watches Services and `EndpointSlice` objects and programs node-level forwarding rules so traffic to a Service's virtual IP (`ClusterIP`) reaches a healthy backing Pod ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/)). On Linux in Kubernetes 1.37, its default mode is `iptables`, with `nftables` as the newer Linux mode; an empty `mode: ""` in its ConfigMap selects `iptables` ([`server_linux.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-proxy/app/server_linux.go)). <!-- exam-version-literal: example 1.37 -->
3. **Container runtime** (for example `containerd`): Pulls images and runs containers over CRI ([Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/)). It also invokes the cluster's **CNI** (Container Network Interface) plugin to configure Pod networking; CNI management was removed from `kubelet` in Kubernetes 1.24 ([Network Plugins](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/)). <!-- exam-version-literal: historical 1.24 -->

```bash
# On a node: kubelet and container runtime
ssh <NODE> -- sudo systemctl status kubelet containerd --no-pager
ssh <NODE> -- sudo journalctl -u kubelet --no-pager -n 20
ssh <NODE> -- sudo crictl ps

# kube-proxy through the API, plus its mode and iptables Service chain
kubectl -n kube-system get pods -l k8s-app=kube-proxy -o wide
kubectl -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\.conf}' | grep '^mode:'
ssh <NODE> -- sudo iptables -t nat -L KUBE-SERVICES -n | awk 'NR<=10'
```

> **Pause and predict:** Backing Pods are `Running` and `Ready`, but requests to their Service `ClusterIP` fail. Should you check `kube-scheduler` or Service/networking state first?

<details>
<summary>Check your prediction</summary>

Check the Service, its `EndpointSlice`, `kube-proxy`, and node networking rules first. Scheduling already finished when the Pods were placed and started.

</details>

---

## End-to-End Deployment Walkthrough and Static Pod Recovery

This preview command renders a Deployment manifest locally without touching any cluster (`--dry-run=client`):

```bash
kubectl create deployment nginx --image=nginx:1.30 --replicas=3 --dry-run=client -o yaml
```

When you submit that manifest to a live cluster, each component hands off to the next through `kube-apiserver` ([Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/), [ReplicaSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/), [Kubernetes Scheduler](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/)):

```
Step 1:  kubectl ──► API Server: Create Deployment "nginx" (3 replicas)
Step 2:  API Server: Authenticate, authorize, decode request, mutate, validate object, validate policy
Step 3:  API Server ──► etcd: Persist Deployment
Step 4:  Deployment controller (in kube-controller-manager) sees Deployment
Step 5:  Deployment controller ──► API Server: Create ReplicaSet
Step 6:  ReplicaSet controller (in kube-controller-manager) sees ReplicaSet
Step 7:  ReplicaSet controller ──► API Server: Create 3 Pods (phase Pending, no nodeName)
Step 8:  kube-scheduler sees 3 unscheduled Pods, filters and scores nodes
Step 9:  kube-scheduler ──► API Server: Bind each Pod to a chosen node (.spec.nodeName set)
Step 10: kubelet on each chosen node sees its assigned Pods
Step 11: kubelet ──► containerd: Pull image if needed and start nginx containers
Step 12: kubelet ──► API Server: Report Pod phase Running and Ready condition True
```

### Reading Status Fields as Evidence

Every object in that chain carries status fields that show which loop ran last:

- **`metadata.ownerReferences`** links a child object back to its controller (Pod → ReplicaSet → Deployment, or mirror Pod → Node) ([Owners and Dependents](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/owners-dependents/)).
- **`status.observedGeneration`** on a Deployment or ReplicaSet shows the latest `metadata.generation` its controller has processed ([Deployment v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/apps/deployment-v1/#DeploymentStatus), [ReplicaSet v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/apps/replica-set-v1/#ReplicaSetStatus)). If `observedGeneration` lags behind `generation`, the controller has not reconciled the latest change yet.
- **Pod conditions** separate node assignment from container execution: `PodScheduled` shows that the Pod has a node assignment—including when `spec.nodeName` was set directly, because `kubelet` itself reports `PodScheduled=True` for Pods assigned to its node ([`kubelet_pods.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L2014-L2018))—while `Ready` and container statuses report container health ([Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-conditions)). Use the `Scheduled` Event or scheduler logs to confirm `kube-scheduler` made the assignment.
- **Node conditions** (`Ready`, `MemoryPressure`, `DiskPressure`, `PIDPressure`) show whether a node can safely run work ([Node Status](https://v1-37.docs.kubernetes.io/docs/reference/node/node-status/#condition)). A `NotReady` node stops receiving normal Pods, and pressure conditions can trigger kubelet eviction.

### Three-Layer Static Pod Recovery

When a kubeadm control plane static Pod is missing or broken, inspect three layers in order:

1. **Manifest file** on the control plane node (`/etc/kubernetes/manifests/<COMPONENT>.yaml`).
2. **Runtime container** on that node (`crictl ps -a --name <COMPONENT>` and `crictl logs <CONTAINER_ID>`).
3. **Mirror Pod** in the API (`kubectl -n kube-system get pods -l component=<COMPONENT>`).

To restart a static Pod intentionally—for example after rotating certificates—move its manifest out of `/etc/kubernetes/manifests/`, wait at least `fileCheckFrequency` (`20s`) and confirm locally with `crictl ps --name <COMPONENT>` that the container stopped, then move the manifest back ([kubeadm manual certificate renewal](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-certs/#manual-certificate-renewal)). On a single-control-plane cluster, moving `kube-apiserver.yaml` takes the API offline until you restore it; verify the mirror Pod and `/readyz` once the API is reachable again.

Change one layer at a time and check the next transition before changing anything else.

---

## Decision Framework and Common Mistakes

Start with what still works. Follow the flow below to map a broad symptom to one owning component before reading logs or editing files.

```
Symptom observed
      │
      ▼
Can kubectl reach kube-apiserver?
      │
      ├─ No  ──► Inspect control plane node locally:
      │          /etc/kubernetes/manifests/kube-apiserver.yaml,
      │          journalctl -u kubelet, crictl ps -a / crictl logs.
      │
      └─ Yes ──► Are writes slow or timing out across many resource types?
                  │
                  ├─ Yes ──► Check /readyz?verbose and etcd health / quorum / disk.
                  │
                  └─ No  ──► Does a parent object exist without its child
                              (e.g., Deployment with no ReplicaSet)?
                              │
                              ├─ Yes ──► Check kube-controller-manager logs & Lease.
                              │
                              └─ No  ──► Are Pods Pending with empty .spec.nodeName?
                                          │
                                          ├─ Yes ──► Check kubectl describe pod Events,
                                          │          schedulingGates, and kube-scheduler Lease/logs.
                                          │
                                          └─ No  ──► Are Pods assigned (.spec.nodeName set)
                                                      but not Running/Ready?
                                                      │
                                                      ├─ Yes ──► Check kubelet, image pulls,
                                                      │          CNI, and containerd on that node.
                                                      │
                                                      └─ No  ──► Check Service, EndpointSlice,
                                                                  kube-proxy, and app probes.
```

| Symptom | Most Likely Owner | First Check | Why This Comes First |
|---------|-------------------|-------------|----------------------|
| `kubectl` cannot connect | `kube-apiserver` or local static-Pod stack | `journalctl -u kubelet -n 20` and `/etc/kubernetes/manifests/kube-apiserver.yaml` on the control plane node | `kubectl` depends on the API server you are diagnosing |
| Writes slow or timing out across resources | `kube-apiserver` → `etcd` path | `kubectl get --raw='/readyz?verbose'` and `etcdctl endpoint health` | Every write must commit to etcd before controllers react |
| Deployment exists, no ReplicaSet appears | `kube-controller-manager` | `kube-controller-manager` logs and Lease | The Deployment controller creates the ReplicaSet |
| Pods `Pending` with no `nodeName` | `kube-scheduler`, scheduling gates, or placement constraints | `kubectl describe pod <POD_NAME>`, then `kube-scheduler` Lease and container | `FailedScheduling` proves an attempted placement; missing Events lead you to check `schedulingGates` and whether `kube-scheduler` is running |
| Pod has `nodeName` but stays `ContainerCreating` | `kubelet`, runtime, or CNI on that node | `kubectl describe pod <POD_NAME>`, then `journalctl -u kubelet` and `crictl ps` on `<NODE>` | Node execution owns container startup after placement |
| Pods `Running` and `Ready`, Service traffic fails | `kube-proxy`, `EndpointSlice`, or node firewall | Service, `EndpointSlice`, `kube-proxy` logs, and node forwarding rules | Networking owns traffic after Pods are Ready |

### Common Mistakes

| Mistake | Why It Happens | Better Practice |
|---------|----------------|-----------------|
| Looking for `kubelet` as a Pod | Core control plane components appear as mirror Pods in `kube-system` | Check `kubelet` on the node with `systemctl status kubelet` and `journalctl -u kubelet` |
| Restarting `kubelet` to restart control plane Pods | `kubelet` manages static Pods, so restarting it sounds like restarting them | Containers belong to `containerd`; move the static Pod manifest out, confirm with `crictl` that the container stopped, then move it back |
| Deleting a mirror Pod to restart a static Pod | Mirror Pods look like normal Pods in `kubectl get pods` | Edit or move the file in `/etc/kubernetes/manifests/` on the control plane node |
| Blaming `kube-scheduler` for every `Pending` Pod | Resource shortfalls, taints, affinity mismatches, and `schedulingGates` also leave Pods `Pending` | Read `kubectl describe pod` Events and check `schedulingGates` before touching the scheduler |
| Relying only on `kubectl get componentstatuses` | Older guides teach it as the main health check | Use `/readyz?verbose`, `/livez?verbose`, component logs, Leases, and direct etcd checks on Kubernetes {{exam-version cka}} |

### Quick Scenario Check

Before running the lab, predict the owning component and first check for each scenario:

**Scenario A: One worker's `kubelet` has been stopped for six minutes.** The API server still answers, and the worker's Pods were already running. What happens to the node and its Pods?

<details>
<summary>Check your prediction</summary>

After `--node-monitor-grace-period` (default `50s`) without heartbeats, `node-lifecycle-controller` marks the node's `Ready` condition `Unknown` and adds the `node.kubernetes.io/unreachable:NoExecute` taint ([Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/#taint-based-evictions)). After the default `300s` toleration expires, `taint-eviction-controller` marks Pods for deletion. Because the stopped `kubelet` never confirms termination, containers can keep running locally while Pods remain `Terminating` or `Unknown` in the API ([Force Delete StatefulSet Pods](https://v1-37.docs.kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/)). A ReplicaSet replaces deleted Pods; a bare Pod is not replaced; a StatefulSet waits until the old Pod is gone from the API. First check: `kubectl describe node <NODE>`.

</details>

**Scenario B: Only Pod creation is slow.** `kubectl get pods` returns quickly, but creating a Pod times out. Should you suspect `etcd` writes or Pod admission first?

<details>
<summary>Check your prediction</summary>

In Kubernetes 1.37 with supported etcd versions, consistent `LIST` requests can be served from the API server's watch cache, so fast list reads do not rule out slow `etcd` writes ([Kubernetes API Concepts](https://v1-37.docs.kubernetes.io/docs/reference/using-api/api-concepts/), [`delegator.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/storage/cacher/delegator.go#L131-L143)). A create request returns as soon as the object is persisted in `etcd` (before `kube-scheduler` runs), and admission runs before persistence. Time creating another object type such as a ConfigMap: if that is also slow, investigate `etcd` writes; if only Pod creation is slow, inspect Pod admission webhooks, quotas, or policies. <!-- exam-version-literal: example 1.37 -->

</details>

---

## Quiz

<details>
<summary>Question 1: Monitoring alerts on high etcd latency, and developers report that <code>kubectl</code> writes time out. Why does etcd latency affect <code>kubectl</code>, and what else degrades?</summary>

`kube-apiserver` is the only component that writes Kubernetes objects to `etcd` ([Kubernetes Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/)). When `etcd` is slow, `kube-apiserver` stalls on writes even though the API server process is still alive. Scheduler bindings, controller updates, kubelet status reports, and admission controllers with storage side effects (such as updating resource quota usage) all write through `kube-apiserver` ([Admission Controllers](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/admission-controllers/)). Inspect `/readyz?verbose` and `etcd` before blaming one workload controller.

</details>

<details>
<summary>Question 2: A new Deployment shows <code>0/3</code> ready and three Pods sit in <code>Pending</code>, while the <code>kube-scheduler</code> Pod is <code>Running</code>. What should you check first?</summary>

A running `kube-scheduler` still leaves Pods `Pending` when no node passes Filtering ([Scheduling Framework](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/)) or when `.spec.schedulingGates` is set. Run `kubectl describe pod <POD_NAME>` and read the Events section for `FailedScheduling` reasons such as insufficient CPU/memory, untolerated `NoSchedule`/`NoExecute` taints, node selector or affinity mismatches, or unbound PersistentVolumeClaims, and compare them against node labels, taints, and allocatable capacity before touching `kube-scheduler`.

</details>

<details>
<summary>Question 3: <code>kube-controller-manager</code> has been stopped for 10 minutes. Existing Pods still serve traffic, but scaling a Deployment from 3 to 5 does not create new Pods while it is down. Why?</summary>

Already running containers continue because `kubelet` and the container runtime manage them locally on each node. Scaling a Deployment requires the Deployment controller and ReplicaSet controller inside `kube-controller-manager` to reconcile the new desired replica count ([Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/), [ReplicaSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/)). Once `kube-controller-manager` returns, it reads the stored Deployment from the API server and creates the missing Pods.

</details>

<details>
<summary>Question 4: Someone removed <code>/etc/kubernetes/manifests/kube-scheduler.yaml</code> on a kubeadm control plane node and tried to restart scheduling by deleting the scheduler Pod in <code>kube-system</code>. Why did that fail, and how do you fix it?</summary>

On a kubeadm cluster, `kube-scheduler` is a static Pod managed by `kubelet` from `/etc/kubernetes/manifests/kube-scheduler.yaml` ([Create static Pods](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/static-pod/)). Once the file is gone, `kubelet` stops the runtime container and removes the mirror Pod, so there is nothing to delete—and deleting a mirror Pod never restarts a static Pod anyway. Restore `/etc/kubernetes/manifests/kube-scheduler.yaml` from a backup outside the manifests directory, wait until both the `crictl` container and mirror Pod are back and `Ready`, and confirm that `Pending` Pods receive node assignments.

</details>

<details>
<summary>Question 5: A new Pod has <code>.spec.nodeName</code> set and <code>PodScheduled=True</code>, but its container never starts and Events show image pull errors. Which component owns the next step?</summary>

Once a Pod has a node assignment—whether bound by `kube-scheduler` or assigned directly via `.spec.nodeName`—the `kubelet` on that node owns container startup together with the container runtime ([Kubernetes Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/#node-components)). Read `kubectl describe pod <POD_NAME>`, then inspect `journalctl -u kubelet -n 30` and `crictl images` on the assigned node. (If you also need to confirm that `kube-scheduler` made the assignment, check the Pod's `Scheduled` Event or scheduler logs rather than relying on `PodScheduled=True` alone.)

</details>

<details>
<summary>Question 6: A Service has a <code>ClusterIP</code> and its backing Pods are <code>Running</code> and <code>Ready</code>, but traffic to the Service fails from one node only. Where do you look first?</summary>

Because the Pods are `Running` and `Ready`, API acceptance, reconciliation, scheduling, and container startup all succeeded. A single-node traffic failure points to the node dataplane: `kube-proxy`, `EndpointSlice` propagation, CNI state, or local firewall rules ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/), [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/)). Inspect the Service and its `EndpointSlice`, check `kube-proxy` logs on the affected node, and inspect node rules such as the `KUBE-SERVICES` iptables chain in `iptables` mode.

</details>

<details>
<summary>Question 7: <code>kube-apiserver</code> is down and <code>kubectl logs</code> cannot connect. How do you diagnose it?</summary>

`kubectl logs` requires a working connection to `kube-apiserver` ([Control Plane-Node Communication](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/control-plane-node-communication/#control-plane-to-node)). Connect directly to the control plane node and inspect local state: `/etc/kubernetes/manifests/kube-apiserver.yaml`, `journalctl -u kubelet -n 50`, and `crictl ps -a --name kube-apiserver` followed by `crictl logs <CONTAINER_ID>`.

</details>

---

## Hands-On Exercise

This exercise runs inside a disposable single-node [kind](https://kind.sigs.k8s.io/) cluster (`kubedojo-cka11`) pinned to Kubernetes 1.37 ([kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)). You need `kind` `v0.33.0`, `kubectl` within one minor version of `1.37` (`1.36`–`1.38`, per the [Version Skew Policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl)), and a running Docker daemon. Node commands run inside the disposable `kubedojo-cka11-control-plane` container via `docker exec`, never on your host. <!-- exam-version-literal: example 1.37 -->

### Setup

```bash
kind get clusters            # kubedojo-cka11 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-cka11.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-cka11 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

In another terminal, run the export line first.

Single-node kind clusters remove the `node-role.kubernetes.io/control-plane` taint automatically so practice Pods can schedule onto `kubedojo-cka11-control-plane` ([`kubeadminit/init.go` in kind v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/create/actions/kubeadminit/init.go)).

Sample output from `kubectl get nodes`:

```text
NAME                           STATUS   ROLES           AGE   VERSION
kubedojo-cka11-control-plane   Ready    control-plane   22s   v1.37.0
```

---

### Task 1: Map the Control Plane from the API and the Node

**Goal:** Compare the control plane as seen through `kubectl` (mirror Pods in `kube-system`, live kubelet config, `kube-proxy` mode) with what runs directly inside `kubedojo-cka11-control-plane` (`/etc/kubernetes/manifests/`, `kubelet` and `containerd` systemd services, and `crictl`).

<details>
<summary>Hint</summary>

Query `kubectl -n kube-system get pods -o wide`, read the `kubernetes.io/config.mirror` annotation and `ownerReferences` on `kube-scheduler-kubedojo-cka11-control-plane`, and read `kube-proxy`'s `config.conf` ConfigMap. Inside the node container (`docker exec kubedojo-cka11-control-plane ...`), list `/etc/kubernetes/manifests/`, run `systemctl is-active kubelet containerd`, and inspect `crictl version` and `crictl ps`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n kube-system get pods -o wide
kubectl -n kube-system get pod kube-scheduler-kubedojo-cka11-control-plane \
  -o jsonpath='{.metadata.annotations.kubernetes\.io/config\.mirror}{"\n"}{.metadata.ownerReferences[0].kind}{"/"}{.metadata.ownerReferences[0].name}{"\n"}'
docker exec kubedojo-cka11-control-plane ls /etc/kubernetes/manifests/
docker exec kubedojo-cka11-control-plane systemctl is-active kubelet containerd
docker exec kubedojo-cka11-control-plane crictl version
docker exec kubedojo-cka11-control-plane crictl ps --label io.kubernetes.pod.namespace=kube-system
kubectl -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\.conf}' | grep '^mode:'
```

Four static Pod manifests (`etcd.yaml`, `kube-apiserver.yaml`, `kube-controller-manager.yaml`, `kube-scheduler.yaml`) match the four `kube-system` mirror Pods owned by `Node/kubedojo-cka11-control-plane`. Meanwhile, `kubelet` and `containerd` are `active` systemd services rather than Pods, and `kindest/node:v1.37.0` (built on kind `v0.33.0`) runs `containerd` `v2.3.4` ([kind v0.33.0 base Dockerfile](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/base/Dockerfile)).

Sample excerpt:

```text
etcd.yaml
kube-apiserver.yaml
kube-controller-manager.yaml
kube-scheduler.yaml
active
active
RuntimeName:  containerd
RuntimeVersion:  v2.3.4
mode: iptables
```

</details>

**Check:**

```bash
docker exec kubedojo-cka11-control-plane ls /etc/kubernetes/manifests/
kubectl get --raw /api/v1/nodes/kubedojo-cka11-control-plane/proxy/configz | grep -Eo '"staticPodPath": *"[^"]*"'
docker exec kubedojo-cka11-control-plane crictl version | grep -E 'RuntimeName|RuntimeVersion'
```

You should see the four manifest filenames, `"staticPodPath":"/etc/kubernetes/manifests"`, and `RuntimeName: containerd` (`v2.3.4`). If `ls` fails or fewer than four manifests appear, check that `kubedojo-cka11` is running and `KUBECONFIG` points to `$HOME/kubedojo-cka11.yaml`.

---

### Task 2: Probe API Health, etcd, and Leader Leases

**Goal:** Check `kube-apiserver` via `/readyz?verbose` and `/livez?verbose`, query `etcd` directly through its local HTTP endpoint and `etcdctl` (health and `/registry/services/specs` keys), and inspect the `kube-scheduler` and `kube-controller-manager` leader Leases.

<details>
<summary>Hint</summary>

Use `kubectl get --raw='/readyz?verbose'`, `docker exec kubedojo-cka11-control-plane curl -fsS http://127.0.0.1:2381/readyz`, `kubectl -n kube-system exec etcd-kubedojo-cka11-control-plane -- etcdctl ...` with `/etc/kubernetes/pki/etcd/ca.crt` and `healthcheck-client.{crt,key}`, and `kubectl -n kube-system get lease`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl get --raw='/readyz?verbose' | tail -n 5
kubectl get --raw='/livez?verbose' | tail -n 3
kubectl get --raw='/readyz/etcd'
docker exec kubedojo-cka11-control-plane curl -fsS http://127.0.0.1:2381/readyz
kubectl -n kube-system exec etcd-kubedojo-cka11-control-plane -- etcdctl \
  --endpoints=https://127.0.0.1:2379 \
  --cacert=/etc/kubernetes/pki/etcd/ca.crt \
  --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt \
  --key=/etc/kubernetes/pki/etcd/healthcheck-client.key \
  endpoint health
kubectl -n kube-system exec etcd-kubedojo-cka11-control-plane -- etcdctl \
  --endpoints=https://127.0.0.1:2379 \
  --cacert=/etc/kubernetes/pki/etcd/ca.crt \
  --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt \
  --key=/etc/kubernetes/pki/etcd/healthcheck-client.key \
  get /registry/services/specs --prefix --keys-only
kubectl -n kube-system get lease kube-scheduler kube-controller-manager
```

`/readyz` and `/livez` speak for `kube-apiserver`, while `:2381/readyz` and `etcdctl` speak directly to `etcd`. Notice that Services are stored under `/registry/services/specs/` (not `/registry/services/`).

Sample excerpt:

```text
[+]shutdown ok
readyz check passed
https://127.0.0.1:2379 is healthy: successfully committed proposal: took = 5.69529ms
/registry/services/specs/default/kubernetes
/registry/services/specs/kube-system/kube-dns
```

</details>

**Check:**

```bash
kubectl get --raw='/readyz/etcd'
docker exec kubedojo-cka11-control-plane curl -fsS http://127.0.0.1:2381/readyz
kubectl -n kube-system get lease kube-scheduler -o jsonpath='{.spec.holderIdentity}{"  "}{.spec.renewTime}{"\n"}'
```

Both health queries print `ok`, and the Lease prints `kubedojo-cka11-control-plane_...` with a UTC `renewTime` that advances every few seconds. A curl error, a non-`ok` reply, or a `renewTime` frozen more than 15 seconds behind current UTC time means etcd or the scheduler is unhealthy.

---

### Task 3: Trace a Deployment Rollout and Scaling

**Goal:** Preview a Deployment manifest locally with `--dry-run=client -o yaml`, then create namespace `cplab-work` and Deployment `watch-me` (`nginx:1.30`, 2 replicas), wait for it to roll out, scale it to `3` replicas, and inspect the resulting Deployment, ReplicaSet, and Pods.

<details>
<summary>Hint</summary>

Run `kubectl create deployment nginx --image=nginx:1.30 --replicas=3 --dry-run=client -o yaml`, then `kubectl create namespace cplab-work`, `kubectl -n cplab-work create deployment watch-me --image=nginx:1.30 --replicas=2`, `kubectl -n cplab-work rollout status deployment/watch-me --timeout=180s`, and `kubectl -n cplab-work scale deployment/watch-me --replicas=3`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create deployment nginx --image=nginx:1.30 --replicas=3 --dry-run=client -o yaml
kubectl create namespace cplab-work
kubectl -n cplab-work create deployment watch-me --image=nginx:1.30 --replicas=2
kubectl -n cplab-work rollout status deployment/watch-me --timeout=180s
kubectl -n cplab-work scale deployment/watch-me --replicas=3
kubectl -n cplab-work rollout status deployment/watch-me --timeout=180s
kubectl -n cplab-work get deploy,rs,pods -o wide
```

The Deployment controller created one ReplicaSet, and the ReplicaSet controller scaled its Pods from 2 to 3 without you creating any Pod directly.

</details>

**Check:**

```bash
kubectl -n cplab-work rollout status deployment/watch-me --timeout=30s
kubectl -n cplab-work get deploy watch-me -o jsonpath='{.spec.template.spec.containers[0].image}{"  ready="}{.status.readyReplicas}{"/"}{.spec.replicas}{"\n"}'
```

Rollout status prints `deployment "watch-me" successfully rolled out`, and the second command prints `nginx:1.30  ready=3/3`. If the image differs or `ready` is below `3/3`, inspect `kubectl -n cplab-work describe deploy watch-me` and its Pods.

---

### Task 4: Break and Recover `kube-scheduler`

> **Warning:** Moving a manifest out of `/etc/kubernetes/manifests/` stops that control plane component. Run these commands only against `kubedojo-cka11-control-plane`, never on a real cluster, and keep manifest backups outside `/etc/kubernetes/manifests/`.

First, create the outage by moving `kube-scheduler.yaml` to `/etc/kubernetes/cplab-backup/`, waiting for the scheduler mirror Pod to disappear, and creating `pod/drill-pod` in `cplab-work`:

```bash
docker exec kubedojo-cka11-control-plane mkdir -p /etc/kubernetes/cplab-backup
docker exec kubedojo-cka11-control-plane mv /etc/kubernetes/manifests/kube-scheduler.yaml /etc/kubernetes/cplab-backup/
kubectl -n kube-system wait --for=delete pod/kube-scheduler-kubedojo-cka11-control-plane --timeout=60s
kubectl -n cplab-work run drill-pod --image=nginx:1.30
kubectl -n cplab-work get pod drill-pod -o wide
kubectl -n cplab-work get events --field-selector "involvedObject.uid=$(kubectl -n cplab-work get pod drill-pod -o jsonpath='{.metadata.uid}')"
```

Selecting Events by `involvedObject.uid` avoids mixing in retained Events from any earlier Pod of the same name ([Field Selectors](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/field-selectors/)). Here `drill-pod` sits `Pending` with `NODE <none>` and no Events—your signal to check scheduling gates and the scheduler itself.

Sample output:

```text
pod/drill-pod created
NAME        READY   STATUS    RESTARTS   AGE   IP       NODE     NOMINATED NODE   READINESS GATES
drill-pod   0/1     Pending   0          0s    <none>   <none>   <none>           <none>
No resources found in cplab-work namespace.
```

**Goal:** Restore `kube-scheduler.yaml` into `/etc/kubernetes/manifests/`, wait until the scheduler mirror Pod returns and becomes `Ready`, and verify that `drill-pod` runs on `kubedojo-cka11-control-plane` under a new scheduler Lease holder.

<details>
<summary>Hint</summary>

Move `/etc/kubernetes/cplab-backup/kube-scheduler.yaml` back to `/etc/kubernetes/manifests/`, wait with `kubectl -n kube-system wait --for=create --for=condition=Ready pod/kube-scheduler-kubedojo-cka11-control-plane --timeout=120s`, and wait for `pod/drill-pod`.

</details>

<details>
<summary>Solution</summary>

```bash
docker exec kubedojo-cka11-control-plane mv /etc/kubernetes/cplab-backup/kube-scheduler.yaml /etc/kubernetes/manifests/
kubectl -n kube-system wait --for=create --for=condition=Ready pod/kube-scheduler-kubedojo-cka11-control-plane --timeout=120s
kubectl -n cplab-work wait --for=condition=Ready pod/drill-pod --timeout=180s
kubectl -n cplab-work get pod drill-pod -o wide
```

Because `kube-scheduler` sets `ReleaseOnCancel: true`, a graceful stop releases its Lease right away without waiting 15 seconds for expiry ([`options.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-scheduler/app/options/options.go)). The new scheduler takes a fresh `holderIdentity` and binds `drill-pod`.

</details>

**Check:**

```bash
kubectl -n kube-system get pod kube-scheduler-kubedojo-cka11-control-plane
kubectl -n cplab-work get pod drill-pod -o wide
kubectl -n kube-system get lease kube-scheduler -o jsonpath='{.spec.holderIdentity}{"\n"}'
```

`kube-scheduler-kubedojo-cka11-control-plane` and `drill-pod` are both `1/1 Running` (with `drill-pod` on `kubedojo-cka11-control-plane`), and the Lease prints a new `holderIdentity` UUID compared to Task 2. If `drill-pod` stays `Pending` or the scheduler Pod is missing, check `/etc/kubernetes/manifests/` and `crictl ps -a --name kube-scheduler`.

---

### Task 5: Break and Recover `kube-controller-manager`

First, create the outage by moving `kube-controller-manager.yaml` into `/etc/kubernetes/cplab-backup/`, waiting for its mirror Pod to disappear, and creating `deployment/drill-deploy` (`2` replicas) in `cplab-work`:

```bash
docker exec kubedojo-cka11-control-plane mv /etc/kubernetes/manifests/kube-controller-manager.yaml /etc/kubernetes/cplab-backup/
kubectl -n kube-system wait --for=delete pod/kube-controller-manager-kubedojo-cka11-control-plane --timeout=60s
kubectl -n cplab-work create deployment drill-deploy --image=nginx:1.30 --replicas=2
kubectl -n cplab-work get deploy drill-deploy
kubectl -n cplab-work get rs,pods -l app=drill-deploy
```

The API accepts `drill-deploy` (`READY 0/2`), but `get rs,pods` prints `No resources found in cplab-work namespace.` because the Deployment controller is stopped.

Sample output:

```text
deployment.apps/drill-deploy created
NAME           READY   UP-TO-DATE   AVAILABLE   AGE
drill-deploy   0/2     0            0           0s
No resources found in cplab-work namespace.
```

**Goal:** Restore `kube-controller-manager.yaml` into `/etc/kubernetes/manifests/`, wait for `kube-controller-manager` to become `Ready`, and verify that `drill-deploy` rolls out to `2/2` ready replicas automatically.

<details>
<summary>Hint</summary>

Move `/etc/kubernetes/cplab-backup/kube-controller-manager.yaml` back to `/etc/kubernetes/manifests/`, wait for `pod/kube-controller-manager-kubedojo-cka11-control-plane` with `--for=create --for=condition=Ready`, then run `kubectl -n cplab-work rollout status deployment/drill-deploy --timeout=180s`.

</details>

<details>
<summary>Solution</summary>

```bash
docker exec kubedojo-cka11-control-plane mv /etc/kubernetes/cplab-backup/kube-controller-manager.yaml /etc/kubernetes/manifests/
kubectl -n kube-system wait --for=create --for=condition=Ready pod/kube-controller-manager-kubedojo-cka11-control-plane --timeout=120s
kubectl -n cplab-work rollout status deployment/drill-deploy --timeout=180s
kubectl -n cplab-work get rs,pods -l app=drill-deploy
```

Once `kube-controller-manager` returns, it reconciles the stored Deployment without anyone re-applying it.

</details>

**Check:**

```bash
kubectl -n kube-system get pod kube-controller-manager-kubedojo-cka11-control-plane
kubectl -n cplab-work rollout status deployment/drill-deploy --timeout=30s
docker exec kubedojo-cka11-control-plane ls -A /etc/kubernetes/cplab-backup/
```

`kube-controller-manager` is `1/1 Running`, `drill-deploy` reports `successfully rolled out`, and `/etc/kubernetes/cplab-backup/` prints nothing (empty). If `drill-deploy` stays at `0/2` or the backup directory still holds a file, move the manifest back into `/etc/kubernetes/manifests/`.

---

### Task 6: Contrast Restarting `kubelet` with Restarting a Static Pod

**Goal:** Prove two facts on the live node:

1. Restarting the `kubelet` systemd service does **not** recreate running static Pod containers (`kube-apiserver`'s container ID stays identical even after the restarted `kubelet` resumes heartbeats).
2. Moving a static Pod manifest out of `/etc/kubernetes/manifests/` and back **does** start a new container (`kube-scheduler`'s container ID changes), and the restarted scheduler places a new Pod `recovery-test`.

<details>
<summary>Hint</summary>

Capture `kube-apiserver`'s container ID with `crictl ps --name kube-apiserver -q`, run `systemctl restart kubelet`, and compare the ID afterward. Then capture `kube-scheduler`'s container ID, move `kube-scheduler.yaml` out and back using `kubectl wait --for=delete` and `--for=create --for=condition=Ready`, compare its new ID, and run `kubectl -n cplab-work run recovery-test --image=nginx:1.30`.

</details>

<details>
<summary>Solution</summary>

First, restart `kubelet` and compare `kube-apiserver`'s container ID:

```bash
API_BEFORE=$(docker exec kubedojo-cka11-control-plane crictl ps --name kube-apiserver -q)
docker exec kubedojo-cka11-control-plane systemctl restart kubelet
docker exec kubedojo-cka11-control-plane systemctl is-active kubelet
API_AFTER=$(docker exec kubedojo-cka11-control-plane crictl ps --name kube-apiserver -q)
printf 'kube-apiserver before=%s after=%s\n' "$API_BEFORE" "$API_AFTER"
```

Wait a few seconds (or confirm the node Lease `renewTime` advances) so the restarted `kubelet` finishes initializing its static-Pod watch before moving a manifest. Then restart `kube-scheduler` by moving its manifest out and back, and test scheduling `recovery-test`:

```bash
SCHED_BEFORE=$(docker exec kubedojo-cka11-control-plane crictl ps --name kube-scheduler -q)
docker exec kubedojo-cka11-control-plane mv /etc/kubernetes/manifests/kube-scheduler.yaml /etc/kubernetes/cplab-backup/
kubectl -n kube-system wait --for=delete pod/kube-scheduler-kubedojo-cka11-control-plane --timeout=60s
docker exec kubedojo-cka11-control-plane mv /etc/kubernetes/cplab-backup/kube-scheduler.yaml /etc/kubernetes/manifests/
kubectl -n kube-system wait --for=create --for=condition=Ready pod/kube-scheduler-kubedojo-cka11-control-plane --timeout=120s
SCHED_AFTER=$(docker exec kubedojo-cka11-control-plane crictl ps --name kube-scheduler -q)
printf 'kube-scheduler before=%s after=%s\n' "$SCHED_BEFORE" "$SCHED_AFTER"
kubectl -n cplab-work run recovery-test --image=nginx:1.30
kubectl -n cplab-work wait --for=condition=Ready pod/recovery-test --timeout=120s
```

Because `containerd` owns running containers, restarting `kubelet` leaves `kube-apiserver` running with the exact same container ID. Moving `kube-scheduler.yaml` out and back replaces the `kube-scheduler` container with a new ID.

</details>

**Check:**

```bash
kubectl -n kube-node-lease get lease kubedojo-cka11-control-plane -o jsonpath='{.spec.renewTime}{"\n"}'
kubectl -n cplab-work get pod recovery-test -o wide
printf 'apiserver: %s -> %s\nscheduler: %s -> %s\n' "$API_BEFORE" "$API_AFTER" "$SCHED_BEFORE" "$SCHED_AFTER"
```

The node Lease shows a current `renewTime` (confirming the restarted `kubelet` is reporting), `recovery-test` is `1/1 Running` on `kubedojo-cka11-control-plane`, `API_BEFORE` matches `API_AFTER`, and `SCHED_BEFORE` differs from `SCHED_AFTER`. If both scheduler IDs match or `recovery-test` is `Pending`, you did not wait for `kube-scheduler` to stop before moving its manifest back.

---

### Challenge: Diagnose and Repair an Unannounced Outage

Tasks 4 and 5 told you which manifest moved. This block hides it: it moves one of `kube-scheduler.yaml` or `kube-controller-manager.yaml` into `/etc/kubernetes/cplab-backup/`, waits until that component disappears, and creates `deployment/drill-mystery` (`2` replicas) in `cplab-work`:

```bash
PICK=$(shuf -n1 -e kube-scheduler kube-controller-manager)
docker exec kubedojo-cka11-control-plane mv "/etc/kubernetes/manifests/$PICK.yaml" /etc/kubernetes/cplab-backup/
kubectl -n kube-system wait --for=delete "pod/$PICK-kubedojo-cka11-control-plane" --timeout=60s >/dev/null
unset PICK
kubectl -n cplab-work create deployment drill-mystery --image=nginx:1.30 --replicas=2
kubectl -n cplab-work get deploy,rs,pods -l app=drill-mystery -o wide
```

Re-run the last `kubectl get` line after a second if needed: if a ReplicaSet and `Pending` Pods appear, `kube-scheduler` is down; if only the Deployment appears at `0/2` with no ReplicaSet, `kube-controller-manager` is down.

**Goal:** Identify which transition stalled, restore the moved manifest from `/etc/kubernetes/cplab-backup/` back to `/etc/kubernetes/manifests/`, wait for all control plane Pods to be `Ready`, and verify `drill-mystery` rolls out to `2/2` ready replicas.

<details>
<summary>Hint</summary>

Check `docker exec kubedojo-cka11-control-plane ls /etc/kubernetes/cplab-backup/` to confirm your diagnosis, move that YAML file back to `/etc/kubernetes/manifests/`, wait for both `kube-scheduler` and `kube-controller-manager` mirror Pods to be `Ready`, and watch `kubectl -n cplab-work rollout status deployment/drill-mystery --timeout=180s`.

</details>

<details>
<summary>Solution</summary>

```bash
docker exec kubedojo-cka11-control-plane ls /etc/kubernetes/cplab-backup/
docker exec kubedojo-cka11-control-plane sh -c 'mv /etc/kubernetes/cplab-backup/*.yaml /etc/kubernetes/manifests/'
kubectl -n kube-system wait --for=create --for=condition=Ready pod/kube-scheduler-kubedojo-cka11-control-plane --timeout=120s
kubectl -n kube-system wait --for=create --for=condition=Ready pod/kube-controller-manager-kubedojo-cka11-control-plane --timeout=120s
kubectl -n cplab-work rollout status deployment/drill-mystery --timeout=180s
```

</details>

**Check:**

```bash
kubectl -n kube-system get pods -l tier=control-plane
kubectl -n cplab-work get deploy,rs,pods -l app=drill-mystery
docker exec kubedojo-cka11-control-plane ls -A /etc/kubernetes/cplab-backup/
```

All four control plane Pods are `1/1 Running`, `drill-mystery` shows `2/2` ready replicas, and `/etc/kubernetes/cplab-backup/` prints nothing. If a control plane Pod is missing or `drill-mystery` is below `2/2`, check `/etc/kubernetes/cplab-backup/` and `crictl ps -a` inside the node.

---

### Cleanup

```bash
kind delete cluster --name kubedojo-cka11
rm -f "$HOME/kubedojo-cka11.yaml"
```

---

## Sources

Every Kubernetes documentation link below is pinned to Kubernetes 1.37 (`v1-37.docs.kubernetes.io`) and checked against the `v1.37.0` source tag, etcd `v3.7.0`, and kind `v0.33.0`. <!-- exam-version-literal: example 1.37 -->

- [Kubernetes Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/) — control plane and node components, with `cloud-controller-manager` and `kube-proxy` marked optional.
- [Communication between Nodes and the Control Plane](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/control-plane-node-communication/) — hub-and-spoke communication and control-plane-to-node paths (`logs`, `exec`, port-forward).
- [Controlling Access to the Kubernetes API](https://v1-37.docs.kubernetes.io/docs/concepts/security/controlling-access/), [Admission Controllers](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/admission-controllers/), [`create.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/handlers/create.go#L119-L137), and [`store.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/registry/generic/registry/store.go#L569-L577) — API request pipeline from authentication to persistence.
- [Organizing Cluster Access Using kubeconfig Files](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/organize-cluster-access-kubeconfig/) — kubeconfig structure and credentials.
- [Kubernetes API health endpoints](https://v1-37.docs.kubernetes.io/docs/reference/using-api/health-checks/) and [`healthz.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/server/healthz/healthz.go) — `/livez`, `/readyz`, `/healthz` deprecated since v1.16, `verbose`, and `exclude`. <!-- exam-version-literal: historical 1.16 -->
- [`componentstatus/rest.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/componentstatus/rest.go#L67-L94), [`storage_core.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/rest/storage_core.go), and [`lifecycle.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/lifecycle.go) (`v1.37.0`) — `ComponentStatus` computed dynamically without etcd storage, deprecated since v1.19; `v1 Endpoints` deprecated since v1.33. <!-- exam-version-literal: historical 1.19 1.33 -->
- [Create static Pods](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/static-pod/), [kubeadm manual certificate renewal](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-certs/#manual-certificate-renewal), [`file.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/config/file.go), [`file_linux.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/config/file_linux.go), [`defaults.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go), and [`mirror_client.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/pod/mirror_client.go) (`v1.37.0`) — `staticPodPath`, `fileCheckFrequency` (`20s`), dot-file rule, mirror Pods, and manifest restart procedure.
- [kubeadm Implementation Details](https://v1-37.docs.kubernetes.io/docs/reference/setup-tools/kubeadm/implementation-details/), [`constants.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/constants/constants.go), [`manifests.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/controlplane/manifests.go), and [`etcd/local.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/etcd/local.go) (`v1.37.0`) — static Pod manifests, default ports (`6443`, `10259`, `10257`, `2379`, `2381`), probes, `DefaultEtcdVersion = "3.7.0-0"`, `--leader-elect=true`, and `--controllers=*,bootstrapsigner,tokencleaner`.
- [`kube-apiserver` reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/), [PKI Certificates and Requirements](https://v1-37.docs.kubernetes.io/docs/setup/best-practices/certificates/), [Operating etcd clusters for Kubernetes](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/), [Encrypting Confidential Data at Rest](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/encrypt-data/), [`default_storage_factory_builder.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubeapiserver/default_storage_factory_builder.go), and [`options.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controlplane/apiserver/options/options.go) (`v1.37.0`) — `--etcd-prefix`, `healthcheck-client` certificates, `etcdctl` vs `etcdutl`, protobuf storage, legacy key prefixes, and unencrypted Secrets default.
- [etcd v3.7 FAQ](https://etcd.io/docs/v3.7/faq/#why-an-odd-number-of-cluster-members) and [`health.go` (`v3.7.0`)](https://github.com/etcd-io/etcd/blob/v3.7.0/server/etcdserver/api/etcdhttp/health.go) — Raft quorum, odd member counts, and `/readyz`.
- [Kubernetes Scheduler](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/), [Scheduling Framework](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/), [Pod Scheduling Readiness](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/pod-scheduling-readiness/), [`kube-scheduler` reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-scheduler/), [`taint_toleration.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/tainttoleration/taint_toleration.go), [`node_affinity.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/nodeaffinity/node_affinity.go), and [`options.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-scheduler/app/options/options.go) (`v1.37.0`) — filtering, scoring, `schedulingGates`, failure messages, and `ReleaseOnCancel: true`.
- [Leases](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/leases/) and [`leaderelection.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/client-go/tools/leaderelection/leaderelection.go) — leader election Leases, node heartbeats, and renewal checks.
- [Controllers](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/controller/), [`kube-controller-manager` reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-controller-manager/), [`controller_names.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-controller-manager/names/controller_names.go), [`replica_set.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/replicaset/replica_set.go#L804-L808), and [`pkg/features/kube_features.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go) (`v1.37.0`) — 49 built-in controllers, Pod ownership/adoption, `50s` `--node-monitor-grace-period`, and `SeparateTaintEvictionController` GA since v1.34. <!-- exam-version-literal: historical 1.34 -->
- [Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/#taint-based-evictions), [Force Delete StatefulSet Pods](https://v1-37.docs.kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/), [Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/), [ReplicaSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/), [Namespaces Walkthrough](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/namespaces/), [Node Status](https://v1-37.docs.kubernetes.io/docs/reference/node/node-status/#condition), [Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/), and [`kubelet_pods.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L2014-L2018) — taint effects and eviction, workload reconciliation, and `PodScheduled` reporting.
- [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/), [Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#endpoints), [Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/), [`server_linux.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-proxy/app/server_linux.go), [Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/), and [Network Plugins](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/) — `EndpointSlice` for selector-based Services, `kube-proxy` `iptables` default vs `nftables`, and container runtime CNI loading.
- [Kubernetes API Concepts](https://v1-37.docs.kubernetes.io/docs/reference/using-api/api-concepts/), [`delegator.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/storage/cacher/delegator.go#L110-L143), [Deployment v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/apps/deployment-v1/#DeploymentStatus), [ReplicaSet v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/apps/replica-set-v1/#ReplicaSetStatus), [Event v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/event-v1/), [Field Selectors](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/field-selectors/), and [Owners and Dependents](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/owners-dependents/) — watch cache `LIST` vs `GET`, `observedGeneration`, Events, UID field selectors, and `ownerReferences`.
- [Debugging Kubernetes nodes with crictl](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/crictl/), [`kubectl wait`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_wait/), and [Version Skew Policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl) — `crictl`, `kubectl wait --for=create/--for=delete`, and `kubectl` ±1 minor skew.
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), [base Dockerfile](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/base/Dockerfile), and [`kubeadminit/init.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/create/actions/kubeadminit/init.go) — pinned `kindest/node:v1.37.0` digest, `containerd` `v2.3.4`, and single-node taint removal.
- [CNCF CKA Certification](https://www.cncf.io/training/certification/cka/) — CKA exam and Cluster Architecture, Installation and Configuration domain.

## Next Module

[Module 1.2: Extension Interfaces (CNI, CSI, CRI)](../module-1.2-extension-interfaces/) - How Kubernetes plugs in networking, storage, and container runtimes.
