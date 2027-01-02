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
> **Lesson advice.** For planning, allow 35–45 minutes for reading and about 40 minutes for the hands-on exercise, plus time to create the cluster and pull images (unmeasured estimates).
>
> **Prerequisites**: [Module 0.1: Cluster Setup](../../part0-environment/module-0.1-cluster-setup/)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Every Kubernetes reference on this page is verified against Kubernetes 1.37 documentation and the `v1.37.0` source tag. The hands-on Setup block pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: example 1.37 -->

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

A Kubernetes cluster has two sides: a **control plane** and one or more **worker nodes** ([Kubernetes Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/)). The control plane makes cluster-wide decisions and stores desired cluster state. Worker nodes run your application containers inside **Pods** (the smallest deployable units in Kubernetes, holding one or more containers) ([Pods](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/)).

Higher-level objects automate Pod management. A **Deployment** declares how many identical Pods you want and how to update them ([Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/)). A Deployment manages a **ReplicaSet**, which keeps the requested number of Pods running ([ReplicaSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/)). When a new Pod has been accepted by the cluster but is not yet running, its phase is `Pending` ([Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)).

Hypothetical scenario: developers report that new workloads no longer start on a practice cluster. Existing applications still answer traffic, a Deployment asks for more replicas, and every new Pod sits in `Pending`. Each control plane failure stalls a different step:

- If the **API server** is down, `kubectl` commands fail.
- If **etcd** (the cluster's key-value database) is slow or unreachable, state changes stall.
- If the **scheduler** is stopped, new Pods without an explicit `spec.nodeName` are accepted but wait unassigned until the scheduler returns.
- If the **controller manager** is stopped, Deployments are accepted but no ReplicaSets or Pods are created.

Think of the cluster like an airport control tower. The API server is the radio desk where every request arrives. etcd is the logbook that records every approved plan. The scheduler assigns each flight to an open gate. Controllers compare the flight plan with reality and issue fixes. The node agent (**kubelet**) directs the ground crew on each runway.

**Lesson advice.** Choose your first check from the step that stalled. For a missing scheduler, inspect its manifest and container on the control plane node. For an etcd Transport Layer Security (TLS) certificate error—TLS encrypts network connections and proves identity with certificates—check etcd's certificate paths before reading application logs.

---

## Control Plane Map and Request Path

### Control Plane and Node Components

Every cluster combines core control plane components with node components ([Kubernetes Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/)). In a cluster bootstrapped with **kubeadm** (Kubernetes' standard cluster installer) using the default **stacked etcd** topology, the four core control plane components run as **static Pods** managed directly by the kubelet on a control plane node; with an external etcd cluster, kubeadm skips the local `etcd` manifest and only the other three run as local static Pods ([kubeadm Implementation Details](https://v1-37.docs.kubernetes.io/docs/reference/setup-tools/kubeadm/implementation-details/#generate-static-pod-manifest-for-local-etcd)).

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
| `etcd` | Control plane | Consistent, highly available key-value store for all cluster data ([Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/#control-plane-components)) |
| `kube-scheduler` | Control plane | Watches unscheduled Pods and selects a node for each one ([Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/#control-plane-components)) |
| `kube-controller-manager` | Control plane | Runs built-in control loops that move cluster state toward desired state ([Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/#control-plane-components)) |
| `cloud-controller-manager` | Control plane (optional) | Links the cluster to a cloud provider's API; absent on local or bare-metal clusters ([Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/#control-plane-components)) |
| `kubelet` | Every node | Ensures containers described in assigned Pods are running and healthy ([Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/#node-components)) |
| `kube-proxy` | Every node (optional) | Maintains node network rules for Kubernetes Services; some network plugins replace it ([Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/#node-components)) |
| Container runtime | Every node | Runs containers through the Container Runtime Interface (CRI), for example `containerd` ([Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/#node-components)) |

Kubernetes marks two components as optional ([Kubernetes Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/)). `cloud-controller-manager` runs only when the cluster integrates with a cloud provider. `kube-proxy` is optional because a network plugin can handle Service traffic directly, though kubeadm and kind both deploy `kube-proxy` as a **DaemonSet** (a controller that runs one Pod per matching node) by default.

### Hub-and-Spoke Communication and Request Pipeline

Control plane and node components coordinate cluster state through `kube-apiserver` over its secure HTTPS port ([Control Plane-Node Communication](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/control-plane-node-communication/)). Only `kube-apiserver` talks directly to `etcd`. The API server also initiates connections back to the kubelet on nodes for operations such as `kubectl logs`, `kubectl exec`, and port forwarding ([Control Plane-Node Communication](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/control-plane-node-communication/#control-plane-to-node)).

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

When you run `kubectl`, it reads your **kubeconfig** file (a YAML file holding the API server address, cluster certificate, and user credentials) and sends an HTTPS request to `kube-apiserver` ([Organizing Cluster Access Using kubeconfig Files](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/organize-cluster-access-kubeconfig/)). A typical object creation request passes through a multi-stage pipeline inside `kube-apiserver` ([Controlling Access to the Kubernetes API](https://v1-37.docs.kubernetes.io/docs/concepts/security/controlling-access/), [Admission Controllers](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/admission-controllers/), [`create.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/handlers/create.go#L119-L137), [`store.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/registry/generic/registry/store.go#L569-L577)):

```
1. kubectl ──► API Server: HTTPS request ("Create this Pod")
2. Authentication:       Who is making this request? (HTTP 401 if denied)
3. Authorization:        Is this user allowed to perform this action? (HTTP 403 if denied)
4. Request decoding:     API server decodes the request body (malformed or strict field errors fail here)
5. Mutating admission:   Admission plugins or webhooks may modify defaults on the object
6. Object validation:    API server validates the resulting object against the API schema and field rules
7. Validating admission: Admission plugins or webhooks may enforce policy and reject the object
8. Persistence:          API server writes the accepted object to etcd
9. Response:             API server returns success to kubectl (Pod is Pending, not yet scheduled)
```

Acceptance into etcd records desired state only. An ordinary Pod does not run until `kube-scheduler` assigns it a `.spec.nodeName` (unless `.spec.nodeName` was set directly) and the `kubelet` on that node starts its containers through the container runtime.

### Local Autonomy During a Control Plane Outage

Once a kubelet has started a Pod's containers through the container runtime, those containers run as local processes on the node. They do not need a continuous connection to `kube-apiserver` to stay alive. If `kube-apiserver` goes down, existing containers keep running, while new API requests, scheduling, scaling, status updates, and controller reconciliation stop until the API path returns.

> **Pause and predict:** The API server is unreachable, but a worker node already has healthy web containers serving traffic. Which activities keep working on that node, and which activities must wait? Make your prediction before opening the answer.

<details>
<summary>Check your prediction</summary>

Already running containers keep serving because the local kubelet and container runtime manage them on the node. New `kubectl` commands, new Pod scheduling, Deployment scaling, self-healing for deleted Pods, and node status updates must wait until `kube-apiserver` returns.

**Lesson advice.** Inspect the control plane node locally with `journalctl`, `crictl`, and the static Pod manifests whenever `kubectl` cannot connect.

</details>

### Static Pods and Mirror Pods

A **static Pod** is a Pod managed directly by the `kubelet` on a specific node rather than through the API server ([Create static Pods](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/static-pod/)). In a kubeadm cluster, `kube-apiserver`, `kube-scheduler`, `kube-controller-manager`, and local `etcd` are defined as YAML manifest files in `/etc/kubernetes/manifests/` ([`constants.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/constants/constants.go)).

The kubelet reads the directory configured by `staticPodPath` in its configuration file ([Create static Pods](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/static-pod/)). On Linux, the kubelet watches that directory with `fsnotify` ([`file_linux.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/config/file_linux.go)) and also rescans it on a timer called `fileCheckFrequency`, which defaults to `20s` ([`defaults.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go)).

For every static Pod it runs, the kubelet tries to create a read-only **mirror Pod** in `kube-apiserver` so you can see the Pod with `kubectl get pods -n kube-system` ([Create static Pods](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/static-pod/)). Each mirror Pod carries the `kubernetes.io/config.mirror` annotation and has the `Node` as its owner ([`mirror_client.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/pod/mirror_client.go)).

Two static-Pod rules trip up CKA candidates often:

1. **Deleting a mirror Pod via `kubectl` does not stop or restart the static Pod.** The kubelet recreates the mirror Pod because the manifest file still exists ([Create static Pods](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/static-pod/)).
2. **The kubelet skips dot-files (`.` prefix) and subdirectories, and tries to load every other regular file in `staticPodPath`, regardless of extension** ([Create static Pods](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/static-pod/), [`file.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/config/file.go)). Leaving `kube-scheduler.yaml.bak` beside `kube-scheduler.yaml` causes the kubelet to load the backup file too.

**Lesson advice.** Keep manifest backups in a separate directory outside `/etc/kubernetes/manifests/`. To repair or restart a static Pod, work with its manifest file on the node instead of running `kubectl delete pod`.

---

## API Server and etcd: Front Door and Source of Truth

### Checking API Server Health

`kube-apiserver` exposes HTTP health endpoints that report its status ([Kubernetes API health endpoints](https://v1-37.docs.kubernetes.io/docs/reference/using-api/health-checks/)):

- `/livez` reports whether the API server process is alive or stuck and needs a restart.
- `/readyz` reports whether the API server is ready to accept traffic; it can fail temporarily during startup or while waiting for etcd or its in-memory **watch cache** (an internal cache mirroring etcd state).
- `/healthz` is deprecated since Kubernetes v1.16 in favor of `/livez` and `/readyz` ([Kubernetes API health endpoints](https://v1-37.docs.kubernetes.io/docs/reference/using-api/health-checks/)). <!-- exam-version-literal: historical 1.16 -->

Automated probes and load balancers should rely on the HTTP status code (`200` for healthy, `500` for failed) ([Kubernetes API health endpoints](https://v1-37.docs.kubernetes.io/docs/reference/using-api/health-checks/)). Human operators can append `?verbose` to print one line per check (`[+]<name> ok`) ending with `readyz check passed` or `livez check passed`; a failing check prints `[-]<name> failed: reason withheld` with HTTP 500 ending `readyz check failed` ([`healthz.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/server/healthz/healthz.go)). You can query one named check such as `/readyz/etcd`, or exclude a check with `?verbose&exclude=etcd`.

Another legacy signal, `kubectl get componentstatuses`, reads the `v1 ComponentStatus` API, which is deprecated since Kubernetes v1.19 and prints `Warning: v1 ComponentStatus is deprecated in v1.19+` ([`lifecycle.go` at v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/lifecycle.go), [`deprecation.go` at v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/deprecation/deprecation.go)). In Kubernetes 1.37, that API probes `/healthz` over HTTPS only at `127.0.0.1` on ports `10259` (scheduler) and `10257` (controller manager), plus etcd via the API server's own storage config ([`storage_core.go` at v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/rest/storage_core.go)). If a component binds to a different address or port, `componentstatuses` misses it. <!-- exam-version-literal: historical 1.19 --> <!-- exam-version-literal: example 1.37 -->

The examples below use uppercase placeholders so you do not run them against the wrong cluster. You will run the live equivalents inside a disposable kind cluster in the Hands-On Exercise.

```bash
# Check basic API server reachability
kubectl --context <CONTEXT> cluster-info

# Preferred health endpoints
kubectl --context <CONTEXT> get --raw='/readyz?verbose'
kubectl --context <CONTEXT> get --raw='/livez?verbose'

# Query one check, or exclude one check
kubectl --context <CONTEXT> get --raw='/readyz/etcd'
kubectl --context <CONTEXT> get --raw='/readyz?verbose&exclude=etcd'

# Legacy signals (still served in Kubernetes 1.37, both deprecated)
kubectl --context <CONTEXT> get --raw='/healthz'
kubectl --context <CONTEXT> get componentstatuses
```

When `kube-apiserver` is reachable, you can read its mirror Pod logs through `kubectl`. When `kube-apiserver` is down, `kubectl` cannot connect, so you inspect the manifest and container directly on the control plane node with `crictl` (the CLI for CRI container runtimes) ([Debugging Kubernetes nodes with crictl](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/crictl/)).

```bash
# When the API answers (static Pod in a kubeadm cluster)
kubectl --context <CONTEXT> logs -n kube-system kube-apiserver-<CONTROL_PLANE_NODE>

# On clusters where kube-apiserver runs as a systemd service (not kubeadm)
ssh <CONTROL_PLANE_NODE> -- sudo journalctl -u kube-apiserver --no-pager -n 50

# On a kubeadm control plane node when the API is down
ssh <CONTROL_PLANE_NODE> -- sudo cat /etc/kubernetes/manifests/kube-apiserver.yaml
ssh <CONTROL_PLANE_NODE> -- sudo crictl ps -a --name kube-apiserver
ssh <CONTROL_PLANE_NODE> -- sudo crictl logs <CONTAINER_ID>
```

In kubeadm 1.37 static Pod manifests (with local `etcd` in the default stacked topology), each static Pod carries health probes ([`manifests.go` at v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/controlplane/manifests.go), [`local.go` at v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/etcd/local.go), [`constants.go` at v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/constants/constants.go)): <!-- exam-version-literal: example 1.37 -->

| Static Pod | Default Port | Scheme | Probe Paths |
|------------|--------------|--------|-------------|
| `kube-apiserver` | `6443` | HTTPS | `/livez` (liveness, startup), `/readyz` (readiness) |
| `kube-scheduler` | `10259` | HTTPS | `/livez` (liveness, startup), `/readyz` (readiness) |
| `kube-controller-manager` | `10257` | HTTPS | `/healthz` (liveness, startup) |
| `etcd` (local) | `2381` (metrics/health; client port is `2379`) | HTTP (`127.0.0.1:2381`) | `/livez` (liveness), `/readyz` (readiness, startup) |

**Lesson advice.** When every `kubectl` command fails across all resources, check `kube-apiserver` first. Copy any failing check name from `/readyz?verbose` before changing anything, and treat `componentstatuses` as a quick hint rather than final proof.

### etcd: Durable Source of Truth

**etcd** stores every Kubernetes API object under a key prefix (`/registry` by default, set by `--etcd-prefix`) ([`kube-apiserver` reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/)). Most resources use their resource name in the key path, but four core resources use special prefixes set in the API server's storage configuration—`services` (`services/specs`), `endpoints` (`services/endpoints`), `nodes` (`minions`), and `replicationcontrollers` (`controllers`), plus `ingresses` (`ingress`) ([`default_storage_factory_builder.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubeapiserver/default_storage_factory_builder.go)):

```
Key format: /registry/<resource-prefix>/<namespace>/<name>

Examples:
/registry/pods/default/nginx
/registry/services/specs/kube-system/kube-dns
/registry/services/endpoints/kube-system/kube-dns
/registry/secrets/default/my-secret
/registry/deployments/production/web-app
```

By default, `kube-apiserver` encodes built-in objects in **Protocol Buffers** (a compact binary serialization format, not plain-text YAML) ([`options.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controlplane/apiserver/options/options.go)). Secrets are stored **unencrypted** in etcd unless you explicitly enable encryption at rest ([Encrypting Confidential Data at Rest](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/encrypt-data/)). Without encryption at rest, anyone who can read etcd or an etcd snapshot can read every Secret stored there.

For high availability, etcd runs an odd number of members ([etcd v3.7 FAQ: why an odd number of members](https://etcd.io/docs/v3.7/faq/#why-an-odd-number-of-cluster-members)) using the **Raft consensus** algorithm ([etcd v3.7 FAQ: failure tolerance](https://etcd.io/docs/v3.7/faq/#what-is-failure-tolerance)). Raft requires a **quorum** (strict majority of configured members) to commit writes and maintain leadership:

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

An odd-sized cluster is preferred because adding a fourth member to a three-member cluster raises the required quorum from 2 to 3 without increasing fault tolerance (both 3-member and 4-member clusters tolerate only 1 failure) ([etcd v3.7 FAQ: why an odd number of members](https://etcd.io/docs/v3.7/faq/#why-an-odd-number-of-cluster-members)).

On a kubeadm cluster, etcd's client port (`2379`) requires **mutual TLS**—both server and client present certificates signed by the etcd CA. kubeadm generates a dedicated `healthcheck-client` certificate under `/etc/kubernetes/pki/etcd/` for health queries ([PKI Certificates and Requirements](https://v1-37.docs.kubernetes.io/docs/setup/best-practices/certificates/)).

```bash
# On a kubeadm control plane node with etcdctl installed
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

# Without etcdctl: kubeadm's plain-HTTP etcd health listener on the node
ssh <CONTROL_PLANE_NODE> -- curl -s http://127.0.0.1:2381/readyz

# Through the API while it answers
kubectl --context <CONTEXT> -n kube-system get pods -l component=etcd
kubectl --context <CONTEXT> -n kube-system logs etcd-<CONTROL_PLANE_NODE>
```

kubeadm 1.37 deploys etcd `3.7.0-0` by default ([`constants.go` at v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/constants/constants.go)). Older guides prefix commands with `ETCDCTL_API=3`, but `etcdctl` has defaulted to the v3 API since etcd 3.4 ([etcd v3.4 changelog](https://github.com/etcd-io/etcd/blob/main/CHANGELOG/CHANGELOG-3.4.md)). In etcd `v3.7.0`, `etcdctl` runs only the v3 command set ([`etcdctl/main.go` at v3.7.0](https://github.com/etcd-io/etcd/blob/v3.7.0/etcdctl/main.go)) and logs `unrecognized environment variable` if you set `ETCDCTL_API=3` ([`pkg/flags/flag.go` at v3.7.0](https://github.com/etcd-io/etcd/blob/v3.7.0/pkg/flags/flag.go)). Use `etcdctl` for live cluster commands (health, member list, saving snapshots) and `etcdutl` for offline snapshot operations such as restoring a saved snapshot file ([Operating etcd clusters for Kubernetes](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/)). **Kubernetes 1.38 difference:** kubeadm 1.38 updates the default etcd version to `v3.7.3` ([1.38 changelog](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L779)). <!-- exam-version-literal: example 1.37 1.38 -->

Also keep in mind how reads behave in Kubernetes 1.37: for etcd `v3.4.31+` and `v3.5.13+` (including `v3.7.0`), `kube-apiserver` serves "most recent" reads from its in-memory watch cache rather than reading etcd directly on every request ([Kubernetes API Concepts](https://v1-37.docs.kubernetes.io/docs/reference/using-api/api-concepts/)). Fast reads therefore do not always prove that etcd writes are fast. <!-- exam-version-literal: example 1.37 -->

> **Pause and predict:** `kubectl apply` frequently times out across unrelated Deployments, Services, and ConfigMaps, and `kube-apiserver` logs show storage latency warnings. Which component should you inspect first, and why is `kube-scheduler` not the first suspect?

<details>
<summary>Check your prediction</summary>

Check `kube-apiserver` readiness (`/readyz?verbose`) and `etcd` health first. Every API write must be persisted in `etcd` before any controller or scheduler can act on it, so etcd slowness affects unrelated resource types together. `kube-scheduler` only binds Pods after they are already stored in `etcd`.

**Lesson advice.** On an exam cluster, check etcd certificate paths, member health, disk space, and static Pod status right after `/readyz?verbose` flags etcd.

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
│     adds Pod to scheduling queue                                │
│                                                                 │
│  3. Filtering (hard requirements): Which nodes CAN run it?     │
│     - Allocatable CPU and memory                                │
│     - Taints on nodes matched by Pod tolerations                │
│     - Node selectors and required affinity rules                │
│                                                                 │
│  4. Scoring (soft preferences): Which feasible node is best?   │
│     - Resource balance, topology spread, affinity weights       │
│                                                                 │
│  5. Binding: Scheduler writes chosen nodeName to API server    │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

A **taint** on a node repels Pods unless the Pod defines a matching **toleration** ([Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/)). If no node passes Filtering, the scheduler emits a `FailedScheduling` Event and leaves the Pod `Pending`. In Kubernetes 1.37, the taint rejection text is `node(s) had untolerated taint(s)` ([`taint_toleration.go` at v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/tainttoleration/taint_toleration.go)), and the node selector/affinity text is `node(s) didn't match Pod's node affinity/selector` ([`node_affinity.go` at v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/nodeaffinity/node_affinity.go)). <!-- exam-version-literal: example 1.37 -->

```bash
# Inspect Pod Events when a Pod stays Pending
kubectl --context <CONTEXT> describe pod <POD_NAME>

# Inspect the scheduler mirror Pod and its logs
kubectl --context <CONTEXT> -n kube-system get pods -l component=kube-scheduler
kubectl --context <CONTEXT> -n kube-system logs kube-scheduler-<CONTROL_PLANE_NODE>
```

> **Pause and predict:** A Pod requests 4 CPU cores and 8Gi of memory, but no node in the cluster has that much free capacity. What Pod phase and Event do you expect, and would restarting `kube-scheduler` fix it?

<details>
<summary>Check your prediction</summary>

The Pod stays `Pending` and `kubectl describe pod` shows a `FailedScheduling` Event explaining insufficient CPU or memory. Restarting `kube-scheduler` will not fix it because the scheduler is working as designed and rejecting an impossible placement.

**Lesson advice.** Always read `kubectl describe pod` Events before restarting `kube-scheduler`. Missing Events on a Pending Pod point to a stopped scheduler; a `FailedScheduling` Event points to a scheduling constraint.

</details>

### Leader Election and Leases

In a high-availability control plane, multiple replicas of `kube-scheduler` and `kube-controller-manager` can run at once, but only one **leader** per component performs active work ([Leases](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/leases/)). Both components coordinate leadership through **Lease** objects (`coordination.k8s.io/v1`) in the `kube-system` namespace, named `kube-scheduler` and `kube-controller-manager`.

On each Lease, `spec.holderIdentity` names the recorded holder and `spec.renewTime` shows when it last renewed its lock. On an ungraceful exit, `spec.holderIdentity` keeps the previous holder until another candidate takes over, so confirm that `spec.renewTime` keeps advancing within the lease duration (`15s` by default) rather than assuming a listed holder is still active—a running Pod means the process exists, while an advancing `renewTime` shows the leader is actively holding the lock ([`leaderelection.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/client-go/tools/leaderelection/leaderelection.go)). By default in Kubernetes 1.37, `--leader-elect` is `true`, `--leader-elect-lease-duration` is `15s`, `--leader-elect-renew-deadline` is `10s`, and `--leader-elect-retry-period` is `2s` ([`kube-scheduler` reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-scheduler/), [`kube-controller-manager` reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-controller-manager/)). kubeadm starts both components with `--leader-elect=true` even on a single-node control plane ([`manifests.go` at v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/controlplane/manifests.go)). <!-- exam-version-literal: example 1.37 -->

Older lock types (`endpoints` and `configmaps`) have been removed; in Kubernetes 1.37, `--leader-elect-resource-lock` supports only `leases` ([`kube-scheduler` reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-scheduler/), [`resourcelock/interface.go` at v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/client-go/tools/leaderelection/resourcelock/interface.go)). Kubernetes 1.37 also includes **Coordinated Leader Election** using `LeaseCandidate` objects, controlled by the `CoordinatedLeaderElection` **feature gate** (a flag that toggles alpha or beta Kubernetes features); it has been Beta since v1.33 and remains disabled by default in 1.37 ([Coordinated Leader Election](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/coordinated-leader-election/), [`apiserver/pkg/features/kube_features.go` at v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/features/kube_features.go)). <!-- exam-version-literal: historical 1.33 --> <!-- exam-version-literal: example 1.37 -->

```bash
# Inspect scheduler and controller-manager leader Leases
kubectl --context <CONTEXT> -n kube-system get lease kube-scheduler kube-controller-manager
kubectl --context <CONTEXT> -n kube-system get lease kube-scheduler \
  -o jsonpath='{.spec.holderIdentity}{"  "}{.spec.renewTime}{"\n"}'
```

### kube-controller-manager: Reconciliation Loops

A **controller** is a control loop that watches desired state and current state through `kube-apiserver`, compares them, and takes action until current state matches desired state ([Controllers](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/controller/)). `kube-controller-manager` bundles 49 named built-in controllers in Kubernetes v1.37.0 into one binary ([`controller_names.go` at v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-controller-manager/names/controller_names.go)). kubeadm enables the default set plus two bootstrap controllers with `--controllers=*,bootstrapsigner,tokencleaner` ([`manifests.go` at v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/controlplane/manifests.go)). <!-- exam-version-literal: example 1.37 -->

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
| **ReplicaSet** | ReplicaSets, Pods | Creates or deletes Pods to match `spec.replicas` ([ReplicaSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/)) |
| **Node lifecycle** | Nodes, node Leases | Marks a node's `Ready` condition `Unknown` after `--node-monitor-grace-period` (default `50s`) without heartbeats and adds `node.kubernetes.io/unreachable` or `node.kubernetes.io/not-ready` taints ([`kube-controller-manager` reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-controller-manager/), [Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/#taint-based-evictions)) |
| **Taint eviction** | Nodes, Pods | Evicts Pods that do not tolerate a node's `NoExecute` taints (default `300s` toleration for unreachable or not-ready nodes) ([Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/#taint-based-evictions)) |
| **Job** | Jobs, Pods | Creates Pods for one-off tasks and tracks completion ([Jobs](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/job/)) |
| **EndpointSlice** | Services, Pods | Maintains `EndpointSlice` objects listing backing Pod IPs and readiness for each Service ([EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/)) |
| **Endpoints** (legacy) | Services, Pods | Maintains legacy `v1 Endpoints`, deprecated since v1.33 in favor of `EndpointSlice` ([Service: Endpoints](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#endpoints)) <!-- exam-version-literal: historical 1.33 --> |
| **ServiceAccount** | Namespaces | Ensures each active namespace has a `default` ServiceAccount ([Service Accounts](https://v1-37.docs.kubernetes.io/docs/concepts/security/service-accounts/)) |
| **Namespace** | Namespaces | Removes namespaced objects when a namespace is deleted unless a finalizer blocks removal ([Namespaces Walkthrough](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/namespaces/)) |

Node failure handling is split across two controllers: `node-lifecycle-controller` taints unhealthy nodes, and `taint-eviction-controller` evicts Pods that do not tolerate those taints. The `SeparateTaintEvictionController` feature gate reached GA in v1.34 ([`pkg/features/kube_features.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go)); [Module 5.4: Worker Nodes](../../part5-troubleshooting/module-5.4-worker-nodes/) walks through that timing live. **Kubernetes 1.38 difference:** 1.38 removes the `SeparateTaintEvictionController` feature gate while keeping `taint-eviction-controller` (which can still be disabled with `--controllers=-taint-eviction-controller`) ([1.38 changelog](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L230)). <!-- exam-version-literal: historical 1.34 1.38 -->

For Services, `kube-proxy` reads `EndpointSlice` objects (`discovery.k8s.io/v1`). `kubectl get endpoints` still works in Kubernetes 1.37, but it prints a deprecation warning because `v1 Endpoints` was deprecated in v1.33 ([`lifecycle.go` at v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/lifecycle.go)). <!-- exam-version-literal: historical 1.33 --> <!-- exam-version-literal: example 1.37 -->

Here is an example `ReplicaSet` manifest showing how a controller matches Pods by label selector:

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

The ReplicaSet controller counts Pods matching `app=web`, compares that count to `spec.replicas` (`3`), and creates or deletes Pods until the numbers match. The API rejects a ReplicaSet whose template labels do not match its selector ([ReplicaSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/)).

> **Pause and predict:** `kube-controller-manager` stops while `kube-apiserver`, `etcd`, and `kube-scheduler` keep running. Can you still create a bare Pod? What happens if you scale a Deployment from 3 to 5 replicas?

<details>
<summary>Check your prediction</summary>

A bare Pod can still be created and scheduled because `kube-apiserver`, `etcd`, and `kube-scheduler` are healthy. Scaling a Deployment from 3 to 5 updates the Deployment in `etcd`, but no new Pods appear until `kube-controller-manager` returns and reconciles the Deployment and its ReplicaSet. Existing Pods keep serving.

</details>

```bash
# Inspect controller-manager mirror Pod and logs
kubectl --context <CONTEXT> -n kube-system get pods -l component=kube-controller-manager
kubectl --context <CONTEXT> -n kube-system logs kube-controller-manager-<CONTROL_PLANE_NODE> | grep -Ei 'error|failed'
```

### Node Agents: kubelet, kube-proxy, and Container Runtime

Worker nodes (and control plane nodes that run static Pods) rely on three node-side pieces ([Kubernetes Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/#node-components)):

1. **`kubelet`**: Usually runs as a `systemd` service, not as a Pod. It registers the node, renews the node's Lease in `kube-node-lease` as a heartbeat ([Leases](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/leases/#node-heart-beats)), watches Pods assigned to its node, and asks the container runtime to start their containers.
2. **`kube-proxy`**: Watches Services and `EndpointSlice` objects and programs node-level forwarding rules so traffic to a Service's virtual IP (`ClusterIP`) reaches a healthy backing Pod ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/)). On Linux in Kubernetes 1.37, its default mode is `iptables`, with `nftables` as the newer Linux mode ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/)); an empty `mode: ""` in its ConfigMap selects that `iptables` default ([`server_linux.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-proxy/app/server_linux.go)). <!-- exam-version-literal: example 1.37 -->
3. **Container runtime** (for example `containerd`): Pulls images and runs containers over the Container Runtime Interface (CRI) ([Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/)). It also loads and invokes the cluster's **CNI** (Container Network Interface) plugin to configure Pod networking; CNI management was removed from `kubelet` in Kubernetes 1.24 ([Network Plugins](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/)). <!-- exam-version-literal: historical 1.24 -->

```bash
# On a node: kubelet service status, recent logs, and configuration
ssh <NODE> -- sudo systemctl status kubelet --no-pager
ssh <NODE> -- sudo journalctl -u kubelet --no-pager -n 20
ssh <NODE> -- sudo cat /var/lib/kubelet/config.yaml

# kube-proxy through the API, plus its mode and iptables Service chain on the node
kubectl --context <CONTEXT> -n kube-system get pods -l k8s-app=kube-proxy -o wide
kubectl --context <CONTEXT> -n kube-system logs <KUBE_PROXY_POD>
kubectl --context <CONTEXT> -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\.conf}' | grep '^mode:'
ssh <NODE> -- sudo iptables -t nat -L KUBE-SERVICES -n | awk 'NR<=10'

# On a node: container runtime status, running containers, and cached images
ssh <NODE> -- sudo systemctl status containerd --no-pager
ssh <NODE> -- sudo crictl ps
ssh <NODE> -- sudo crictl images
```

> **Pause and predict:** Backing Pods are `Running` and `Ready`, but requests to their Service `ClusterIP` fail. Should you check `kube-scheduler` or Service/networking state first?

<details>
<summary>Check your prediction</summary>

Check the Service, its `EndpointSlice`, `kube-proxy`, and node networking rules first. Scheduling already finished when the Pods were placed and started.

**Lesson advice.** Always start at the transition that failed rather than inspecting earlier stages that already succeeded.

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

- **`metadata.ownerReferences`** links a child object back to the controller object that owns it (Pod → ReplicaSet → Deployment, or mirror Pod → Node) ([Owners and Dependents](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/owners-dependents/)).
- **`status.observedGeneration`** on a Deployment or ReplicaSet shows the latest `metadata.generation` its controller has processed ([Deployment v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/workload-resources/deployment-v1/#DeploymentStatus), [ReplicaSet v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/workload-resources/replica-set-v1/#ReplicaSetStatus)). If `observedGeneration` lags behind `generation`, the controller has not reconciled the latest change yet.
- **Pod conditions** separate scheduling from execution: `PodScheduled` shows whether `kube-scheduler` assigned a node, while `Ready` and container statuses are reported by `kubelet` ([Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-conditions)).
- **Node conditions** (`Ready`, `MemoryPressure`, `DiskPressure`, `PIDPressure`) show whether a node can safely run work ([Node Status](https://v1-37.docs.kubernetes.io/docs/reference/node/node-status/#condition)). A `NotReady` node stops receiving normal Pods, and pressure conditions can trigger kubelet eviction.

### Three-Layer Static Pod Recovery

When a kubeadm control plane static Pod is missing or broken, check three layers in order (syntax placeholders in capitals):

1. **Manifest file** on the control plane node (`/etc/kubernetes/manifests/<COMPONENT>.yaml`).
2. **Runtime container** on that node (`ssh <CONTROL_PLANE_NODE> -- sudo crictl ps -a --name <COMPONENT>` and `crictl logs <CONTAINER_ID>`).
3. **Mirror Pod** in the API (`kubectl --context <CONTEXT> -n kube-system get pods -l component=<COMPONENT>`).

To restart a static Pod intentionally—for example after rotating certificates—move its manifest out of `/etc/kubernetes/manifests/`, wait at least `fileCheckFrequency` (`20s`) and confirm locally with `crictl ps --name <COMPONENT>` on the node that the runtime container has stopped, then move the manifest back ([kubeadm manual certificate renewal](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-certs/#manual-certificate-renewal)). Verify the mirror Pod and `/readyz` only after the API is reachable again: on a single-control-plane cluster, moving `kube-apiserver.yaml` takes the API offline until you restore the manifest. For components where the API stays online (such as `kube-scheduler` and `kube-controller-manager` in the drills below), you can check both the runtime container and the mirror Pod.

**Lesson advice.** Change one layer at a time and check the next transition before changing anything else. Do not edit a manifest, restart kubelet, and delete Pods all at once, or you will not know which change worked.

---

## Decision Framework and Common Mistakes

**Lesson advice.** Start with what still works. Use the flow below to map any broad symptom to one owning component before reading logs or editing files.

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
                                          │          then kube-scheduler logs & Lease.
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

**Lesson advice.**

| Symptom | Most Likely Owner | First Check | Why This Comes First |
|---------|-------------------|-------------|----------------------|
| `kubectl` cannot connect | `kube-apiserver` or local static-Pod stack | `ssh <CONTROL_PLANE_NODE> -- sudo journalctl -u kubelet --no-pager -n 20` and `/etc/kubernetes/manifests/kube-apiserver.yaml` | `kubectl` depends on the API server you are diagnosing |
| Writes slow or timing out across resources | `kube-apiserver` → `etcd` path | `kubectl --context <CONTEXT> get --raw='/readyz?verbose'` and `etcdctl endpoint health` | Every write must commit to etcd before controllers react |
| Deployment exists, no ReplicaSet appears | `kube-controller-manager` | `kube-controller-manager` logs and `kube-controller-manager` Lease | The Deployment controller creates the ReplicaSet |
| Pods `Pending` with no `nodeName` | `kube-scheduler` or scheduling constraints | `kubectl --context <CONTEXT> describe pod <POD_NAME>` | Events distinguish a stopped scheduler (no Events) from unsatisfied constraints (`FailedScheduling`) |
| Pod has `nodeName` but stays `ContainerCreating` | `kubelet`, runtime, or CNI on that node | `kubectl --context <CONTEXT> describe pod <POD_NAME>`, then `journalctl -u kubelet` and `crictl ps` on `<NODE>` | Scheduling is done; node execution owns container startup |
| Pods `Running` and `Ready`, Service traffic fails | `kube-proxy`, `EndpointSlice`, or node firewall | Service, `EndpointSlice`, `kube-proxy` logs, and node forwarding rules | Networking owns traffic after Pods are Ready |

### Common Mistakes

**Lesson advice.**

| Mistake | Why It Happens | Better Practice |
|---------|----------------|-----------------|
| Looking for `kubelet` as a Pod | Core control plane components appear as mirror Pods in `kube-system` | Check `kubelet` on the node with `systemctl status kubelet` and `journalctl -u kubelet` |
| Restarting `kubelet` to restart control plane Pods | `kubelet` manages static Pods, so restarting it sounds like restarting them | Containers belong to the runtime (`containerd`); move the static Pod manifest out, confirm with `crictl` on the node that the container stopped (and wait for the mirror Pod to vanish when the API stays online), then move it back |
| Deleting a mirror Pod to restart a static Pod | Mirror Pods look like normal Pods in `kubectl get pods` | Edit or move the file in `/etc/kubernetes/manifests/` on the control plane node |
| Saving `kube-scheduler.yaml.bak` inside `/etc/kubernetes/manifests/` | `.bak` looks inactive | Keep backups outside `/etc/kubernetes/manifests/`; kubelet loads every non-dot file there |
| Blaming `kube-scheduler` for every `Pending` Pod | Resource shortfalls, taints, and affinity failures also leave Pods `Pending` | Read `kubectl describe pod` Events before touching the scheduler |
| Relying only on `kubectl get componentstatuses` | Older tutorials teach it as the primary health check | Use `/readyz?verbose`, `/livez?verbose`, component logs, Leases, and direct etcd checks on Kubernetes {{exam-version cka}} |

---

## Quiz

<details>
<summary>Question 1: Monitoring alerts on high etcd latency, and developers report that <code>kubectl</code> writes time out. Why does etcd latency affect <code>kubectl</code>, and what else degrades?</summary>

`kube-apiserver` is the only component that writes Kubernetes objects to `etcd` ([Kubernetes Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/)). When `etcd` is slow, `kube-apiserver` stalls on writes even though the API server process is still alive. Scheduler bindings, controller updates, kubelet status reports, and admission controllers with storage side effects (such as updating resource quota usage) all write through `kube-apiserver` ([Admission Controllers](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/admission-controllers/)).

**Lesson advice.** When unrelated resource writes slow down together, inspect `/readyz?verbose` and `etcd` before blaming one workload controller.

</details>

<details>
<summary>Question 2: A new Deployment shows <code>0/3</code> ready and three Pods sit in <code>Pending</code>, while the <code>kube-scheduler</code> Pod is <code>Running</code>. What should you check first?</summary>

A running `kube-scheduler` still leaves Pods `Pending` when no node passes Filtering ([Scheduling Framework](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/)).

**Lesson advice.** Run `kubectl --context <CONTEXT> describe pod <POD_NAME>` and read the Events section for `FailedScheduling` reasons such as insufficient CPU/memory, untolerated taints, node selector or affinity mismatches, or unbound PersistentVolumeClaims. Compare those messages against node labels, taints, and allocatable capacity before restarting `kube-scheduler`.

</details>

<details>
<summary>Question 3: <code>kube-controller-manager</code> has been stopped for 10 minutes. Existing Pods still serve traffic, but scaling a Deployment from 3 to 5 does not create new Pods while it is down. Why?</summary>

Already running containers continue because `kubelet` and the container runtime manage them locally on each node. Scaling a Deployment requires the Deployment controller and ReplicaSet controller inside `kube-controller-manager` to reconcile the new desired replica count ([Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/), [ReplicaSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/)). Once `kube-controller-manager` returns, it reads the stored Deployment from the API server and creates the missing Pods.

</details>

<details>
<summary>Question 4: Someone removed <code>/etc/kubernetes/manifests/kube-scheduler.yaml</code> on a kubeadm control plane node and tried to restart scheduling by deleting the scheduler Pod in <code>kube-system</code>. Why did that fail, and how do you fix it?</summary>

On a kubeadm cluster, `kube-scheduler` is a static Pod managed by `kubelet` from `/etc/kubernetes/manifests/kube-scheduler.yaml` ([Create static Pods](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/static-pod/)). Once the file is gone, `kubelet` stops the runtime container and removes the mirror Pod, so there is nothing to delete—and deleting a mirror Pod never restarts a static Pod anyway.

**Lesson advice.** Restore `/etc/kubernetes/manifests/kube-scheduler.yaml` from a backup stored outside the manifests directory, wait until both the `crictl` container and the mirror Pod are back and `Ready`, and confirm that `Pending` Pods receive node assignments.

</details>

<details>
<summary>Question 5: A new Pod has <code>.spec.nodeName</code> set, but its container never starts and Events show image pull errors. Which component owns the next step?</summary>

`kube-apiserver` and `kube-scheduler` have already finished their work because the Pod is stored and bound to a node. The `kubelet` on that assigned node owns container startup together with the container runtime ([Kubernetes Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/#node-components)).

**Lesson advice.** Read `kubectl --context <CONTEXT> describe pod <POD_NAME>`, then inspect `ssh <NODE> -- sudo journalctl -u kubelet --no-pager -n 30` and `ssh <NODE> -- sudo crictl images` on the assigned node.

</details>

<details>
<summary>Question 6: A Service has a <code>ClusterIP</code> and its backing Pods are <code>Running</code> and <code>Ready</code>, but traffic to the Service fails from one node only. Where do you look first?</summary>

Because the Pods are `Running` and `Ready`, API acceptance, reconciliation, scheduling, and container startup all succeeded. A single-node traffic failure points to the node dataplane: `kube-proxy`, `EndpointSlice` propagation, CNI state, or local firewall rules ([Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/), [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/)).

**Lesson advice.** Inspect the Service and its `EndpointSlice`, check `kube-proxy` logs on the affected node, and inspect node rules such as the `KUBE-SERVICES` iptables chain when the cluster runs in `iptables` mode.

</details>

<details>
<summary>Question 7: <code>kube-apiserver</code> is down and <code>kubectl logs</code> cannot connect. How do you diagnose it?</summary>

`kubectl logs` requires a working connection to `kube-apiserver` ([Control Plane-Node Communication](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/control-plane-node-communication/#control-plane-to-node)).

**Lesson advice.** Connect directly to the control plane node and inspect local state: `ssh <CONTROL_PLANE_NODE> -- sudo cat /etc/kubernetes/manifests/kube-apiserver.yaml`, `ssh <CONTROL_PLANE_NODE> -- sudo journalctl -u kubelet --no-pager -n 50`, and `ssh <CONTROL_PLANE_NODE> -- sudo crictl ps -a --name kube-apiserver` followed by `crictl logs <CONTAINER_ID>`. Those local processes still produce logs even when the API server is unavailable.

</details>

---

## Hands-On Exercise

This exercise runs inside a disposable single-node [kind](https://kind.sigs.k8s.io/) cluster created solely for this run. It maps the control plane from both the API and the node, probes health endpoints, etcd, and leader Leases, watches a Deployment rollout, breaks and recovers the scheduler and controller manager, contrasts restarting `kubelet` with restarting a static Pod, and ends with an unannounced break to diagnose yourself.

Every task has a **Goal**, a **Hint**, a hidden **Solution**, and a **Check** command that fails (exits non-zero) if the task is incomplete or wrong. Every block after Setup starts with `cplab_guard &&` and chains commands with `&&`, so a block copied alone into a shell without Setup stops immediately without touching anything on your machine or any existing cluster.

This exercise pins the Kubernetes 1.37 kind node image by digest ([kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)). <!-- exam-version-literal: example 1.37 -->

### Setup

You need `kind` `v0.33.0`, `jq`, a `kubectl` client within one minor version of `kube-apiserver` (1.36 to 1.38 for a 1.37 server, per the [Kubernetes Version Skew Policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl)), and a running Docker daemon. All node commands run inside the disposable kind node container via `docker exec`, never on your host machine. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

Open a fresh Bash terminal for this exercise and close it after Cleanup.

Setup performs five safety checks before creating the cluster:

1. Refuses to overwrite an existing lab session in the current shell.
2. Checks that `kubectl` is in the supported 1.36–1.38 minor range, `kind` and `jq` are installed, and Docker answers. <!-- exam-version-literal: example 1.36 1.38 -->
3. Creates a private run directory with `mktemp -d /tmp/cka-cplab.XXXXXXXX`, derives a unique cluster and Docker network name from its suffix, records Docker's daemon ID in `$CPLAB_DIR/docker-id`, and verifies no Docker network with that name already exists before creating anything.
4. Creates the kind cluster on that dedicated per-run Docker network (`KIND_EXPERIMENTAL_DOCKER_NETWORK=$CPLAB_CLUSTER`, leaving any pre-existing `kind` or custom Docker networks untouched) using `kindest/node:v1.37.0` pinned by SHA-256 digest, and writes its kubeconfig only to `$CPLAB_DIR/kubeconfig`, leaving your `~/.kube/config` untouched.
5. Waits until `/readyz` returns `ok`, the node reaches `Ready`, and every initial `kube-system` Pod reaches `Ready`, creates the practice namespace `cplab-work` and `$CPLAB_DIR/answers`, and only then sets `CPLAB_READY=true` to unlock the task blocks.

Setup defines five Bash helpers used throughout the tasks:

- `cplab <args...>` — runs `kubectl` with `KUBERC=off` (ignoring any user `kuberc` defaults or aliases) pinned to this run's `--kubeconfig`, `--cache-dir`, and `--context`.
- `cplab_node <cmd...>` — verifies Docker's daemon ID, then runs a command inside the disposable kind node container via `docker exec`.
- `cplab_etcd <args...>` — runs `etcdctl` inside the `etcd-$CPLAB_NODE` Pod with kubeadm's local endpoint (`https://127.0.0.1:2379`) and `healthcheck-client` TLS certificates.
- `cplab_wait_static_pod <absent|present> <component> <attempts>` — polls `crictl` and the API every 2 seconds until both the container and mirror Pod are gone (`absent`) or both are back (`present`).
- `cplab_guard` — refuses to continue unless Setup finished completely (`CPLAB_READY=true`) in this shell and Docker still answers from the same daemon.

Single-node kind clusters automatically remove the `node-role.kubernetes.io/control-plane` taint so ordinary practice Pods can schedule onto the single node ([`kubeadminit/init.go` in kind v0.33.0](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/create/actions/kubeadminit/init.go)).

```bash
cplab() {
  [[ ${CPLAB_CREATED:-} == true ]] || { echo "Run Setup successfully first." >&2; return 1; }
  KUBERC=off command kubectl --kubeconfig "${CPLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "${CPLAB_DIR:?run the Setup block first}/cache" \
    --context "kind-${CPLAB_CLUSTER:?run the Setup block first}" "$@"
}
cplab_node() {
  local daemon_id
  [[ ${CPLAB_CREATED:-} == true && -n ${CPLAB_DOCKER_ID:-} ]] &&
    daemon_id=$(docker info --format '{{.ID}}') &&
    [[ $daemon_id == "$CPLAB_DOCKER_ID" ]] ||
    { echo "Check Setup and the Docker daemon." >&2; return 1; }
  docker exec "${CPLAB_NODE:?run the Setup block first}" "$@"
}
cplab_guard() {
  local daemon_id
  [[ ${CPLAB_READY:-} == true && ${CPLAB_CREATED:-} == true && -n ${CPLAB_DIR:-} && -f ${CPLAB_DIR}/kubeconfig && -n ${CPLAB_NODE:-} && -n ${CPLAB_DOCKER_ID:-} ]] &&
    daemon_id=$(docker info --format '{{.ID}}' 2>/dev/null) &&
    [[ $daemon_id == "$CPLAB_DOCKER_ID" ]] ||
    { echo "Run Setup successfully in this terminal first." >&2; return 1; }
}
cplab_wait_static_pod() {
  local state=$1 component=$2 attempts=$3 ids pods i
  for ((i=1; i<=attempts; i++)); do
    if ids=$(cplab_node crictl ps --name "$component" -q 2>/dev/null) &&
       pods=$(cplab -n kube-system get pods -l "component=$component" -o name 2>/dev/null); then
      case "$state" in
        absent) [[ -z $ids && -z $pods ]] && return 0 ;;
        present) [[ -n $ids && $pods == "pod/$component-$CPLAB_NODE" ]] && return 0 ;;
      esac
    fi
    sleep 2
  done
  echo "Could not confirm static Pod state ($state) for $component." >&2
  return 1
}
cplab_etcd() {
  cplab -n kube-system exec "etcd-$CPLAB_NODE" -- etcdctl \
    --endpoints=https://127.0.0.1:2379 \
    --cacert=/etc/kubernetes/pki/etcd/ca.crt \
    --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt \
    --key=/etc/kubernetes/pki/etcd/healthcheck-client.key "$@"
}
cplab_minor=$(KUBERC=off command kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${CPLAB_READY:-} || -n ${CPLAB_CREATED:-} || -n ${CPLAB_DIR:-} || -n ${CPLAB_NODE:-} || -n ${CPLAB_CLUSTER:-} ]]; then
  if [[ ${CPLAB_CREATED:-} == true ]]; then
    echo "This shell already records lab cluster '${CPLAB_CLUSTER:-unknown}'. Run Cleanup first." >&2
  else
    echo "Setup did not finish. Check for leftover nodes and files, then retry in a fresh terminal." >&2
  fi
  false
elif [[ -z $cplab_minor || $cplab_minor -lt 36 || $cplab_minor -gt 38 ]]; then
  echo "kubectl client minor '${cplab_minor:-unknown}' is outside 1.36-1.38. Install a supported client first." >&2; false
elif ! command -v kind >/dev/null || ! command -v jq >/dev/null || ! docker info >/dev/null 2>&1; then
  echo 'This lab needs kind, jq, and a running Docker daemon; install or start them first.' >&2; false
elif ! CPLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $CPLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset CPLAB_DOCKER_ID; false
else
  CPLAB_DIR=$(mktemp -d /tmp/cka-cplab.XXXXXXXX) &&
    CPLAB_CLUSTER=cka-cplab-$(printf %s "${CPLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    (set -C; : "${CPLAB_DIR:?run Setup}"; printf '%s\n' "${CPLAB_DOCKER_ID:?run Setup}" > "$CPLAB_DIR/docker-id") &&
    { cplab_nets=$(docker network ls --format '{{.Name}}') && ! grep -qx -- "$CPLAB_CLUSTER" <<<"$cplab_nets" || { echo "Docker network $CPLAB_CLUSTER already exists; refusing to touch it." >&2; false; }; } &&
    printf 'CPLAB_DIR=%s\nCPLAB_CLUSTER=%s\nCPLAB_DOCKER_ID=%s\n' "$CPLAB_DIR" "$CPLAB_CLUSTER" "$CPLAB_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker KIND_EXPERIMENTAL_DOCKER_NETWORK="${CPLAB_CLUSTER:?run Setup}" kind create cluster --name "${CPLAB_CLUSTER:?run Setup}" --kubeconfig "${CPLAB_DIR:?run Setup}/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    (set -C; printf '%s\n' "$CPLAB_CLUSTER" > "${CPLAB_DIR:?run Setup}/created") &&
    CPLAB_CREATED=true &&
    CPLAB_NET_ID=$(docker network inspect --format '{{.Id}}' "$CPLAB_CLUSTER") &&
    [[ -n $CPLAB_NET_ID ]] &&
    (set -C; printf '%s\n' "$CPLAB_NET_ID" > "${CPLAB_DIR:?run Setup}/network-id") &&
    [[ $(docker inspect --format '{{ index .Config.Labels "io.x-k8s.kind.cluster" }}/{{ index .Config.Labels "io.x-k8s.kind.role" }}' "$CPLAB_CLUSTER-control-plane") == "$CPLAB_CLUSTER/control-plane" ]] &&
    CPLAB_NODE=$CPLAB_CLUSTER-control-plane &&
    printf 'CPLAB_NODE=%s\n' "$CPLAB_NODE" &&
    { ready=0; for _i in $(seq 1 60); do if [[ $(cplab get --raw=/readyz 2>/dev/null) == ok ]]; then ready=1; break; fi; sleep 2; done; [[ $ready == 1 ]]; } &&
    cplab wait --for=condition=Ready "node/$CPLAB_NODE" --timeout=180s &&
    cplab -n kube-system wait --for=condition=Ready pod --all --timeout=180s &&
    cplab create namespace cplab-work &&
    mkdir -p "${CPLAB_DIR:?run Setup}/answers" &&
    cplab version &&
    CPLAB_READY=true &&
    echo "Setup ready: cluster $CPLAB_CLUSTER is Ready."
fi
```

**Lesson advice.** Continue only after Setup prints `Setup ready: cluster cka-cplab-... is Ready.` and `Server Version: v1.37.0`. If Setup fails, follow the recovery path for where it stopped so a second try works:

- **Preflight failed** (wrong `kubectl` minor, missing `kind`/`jq`, Docker stopped, or no daemon ID): Setup leaves no files or session variables behind. Fix the prerequisite and run Setup again.
- **Name collision** (`Docker network ... already exists` or `kind create cluster` reported existing nodes for that name): that resource is not this run's—do not use or delete it. Remove only this run's empty directory with `kept_id=$(<"${CPLAB_DIR:?run Setup}/docker-id") && { rm -f -- "${CPLAB_DIR:?run Setup}/docker-id" && rmdir -- "${CPLAB_DIR:?run Setup}" && unset CPLAB_DIR CPLAB_CLUSTER CPLAB_DOCKER_ID cplab_nets || { printf '%s\n' "$kept_id" > "${CPLAB_DIR:?run Setup}/docker-id"; false; }; }`, then run Setup again for a new name.
- **Any other failure during `kind create cluster`** (before `CPLAB_CREATED=true`): check that `docker info --format '{{.ID}}'` still prints `$CPLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters`. When a creation step fails, kind tries to delete partial nodes (except when only kubeconfig export fails), so confirm what survived; a matching name alone does not prove ownership. If `kind get clusters` fails, keep `$CPLAB_DIR` until Docker answers. If the listing succeeds and does not show `$CPLAB_CLUSTER`, remove only this run's files (and any unused network named `$CPLAB_CLUSTER` if Setup created it) with `rm -f -- "${CPLAB_DIR:?run Setup}/kubeconfig" "${CPLAB_DIR:?run Setup}/kubeconfig.lock" && kept_id=$(<"${CPLAB_DIR:?run Setup}/docker-id") && { rm -f -- "${CPLAB_DIR:?run Setup}/docker-id" && rmdir -- "${CPLAB_DIR:?run Setup}" && unset CPLAB_DIR CPLAB_CLUSTER CPLAB_DOCKER_ID cplab_nets || { printf '%s\n' "$kept_id" > "${CPLAB_DIR:?run Setup}/docker-id"; false; }; }`, then run Setup again. If `$CPLAB_CLUSTER` is listed and you confirmed this run created it (for example after a failed kubeconfig export), record `(set -C; printf '%s\n' "${CPLAB_CLUSTER:?run Setup}" > "${CPLAB_DIR:?run Setup}/created"); CPLAB_CREATED=true`, run [Cleanup](#cleanup) (which uses a fresh kubeconfig path to delete the cluster and clears any broken export or `.lock` file), and then run Setup again.
- **Failure after `kind create cluster` succeeded** (`CPLAB_CREATED=true` without `CPLAB_READY=true`, for example if readiness waits time out): exercise commands remain locked by `cplab_guard`; run [Cleanup](#cleanup) to remove the cluster, its per-run network, `$CPLAB_DIR`, and all session variables, then run Setup again.

Representative end of Setup output (captured from hosted Kubernetes `v1.37.0` kind run; cluster suffix and Pod hashes vary per run):

```text
node/cka-cplab-cdvqfwxf-control-plane condition met
pod/coredns-559f6c778d-4tblq condition met
pod/coredns-559f6c778d-l8ptd condition met
pod/etcd-cka-cplab-cdvqfwxf-control-plane condition met
pod/kindnet-6g2wv condition met
pod/kube-apiserver-cka-cplab-cdvqfwxf-control-plane condition met
pod/kube-controller-manager-cka-cplab-cdvqfwxf-control-plane condition met
pod/kube-proxy-czdxx condition met
pod/kube-scheduler-cka-cplab-cdvqfwxf-control-plane condition met
namespace/cplab-work created
Server Version: v1.37.0
Setup ready: cluster cka-cplab-cdvqfwxf is Ready.
```

---

### Task 1: Map the Control Plane from the API and the Node

**Goal:** Inspect the cluster from both the API and the node container—nodes, `kube-system` Pods, `/etc/kubernetes/manifests/`, live kubelet config (`staticPodPath` and `fileCheckFrequency`), the scheduler mirror Pod annotation and Node owner, `kubelet` and `containerd` systemd services, `crictl` containers and images, runtime and API server flags, and `kube-proxy`'s mode and `KUBE-SERVICES` iptables chain. Save three verified facts to `$CPLAB_DIR/answers/task1.env`:

- `STATIC_MANIFEST_COUNT=<count of files in /etc/kubernetes/manifests>`
- `STATIC_POD_PATH=<kubelet staticPodPath>`
- `RUNTIME_NAME=<crictl RuntimeName>`

<details>
<summary>Hint</summary>

Use `cplab` for API queries (`get nodes`, `-n kube-system get pods`, `get --raw "/api/v1/nodes/$CPLAB_NODE/proxy/configz"`, `-n kube-system get configmap kube-proxy`) and `cplab_node` for node queries (`ls /etc/kubernetes/manifests/`, `systemctl is-active kubelet containerd`, `cat /var/lib/kubelet/config.yaml`, `crictl version`, `crictl ps`, `crictl images`, `iptables -t nat -L KUBE-SERVICES -n`). Write the three `KEY=VALUE` lines to `"$CPLAB_DIR/answers/task1.env"`.

</details>

<details>
<summary>Solution</summary>

```bash
cplab_guard &&
cplab get nodes -o wide &&
cplab -n kube-system get pods -o wide &&
cplab_node ls /etc/kubernetes/manifests/ &&
(set -o pipefail; cplab get --raw "/api/v1/nodes/$CPLAB_NODE/proxy/configz" | jq '.kubeletconfig | {staticPodPath, fileCheckFrequency}') &&
cplab -n kube-system get pod "kube-scheduler-$CPLAB_NODE" \
  -o jsonpath='{.metadata.annotations.kubernetes\.io/config\.mirror}{"\n"}{.metadata.ownerReferences[0].kind}{"/"}{.metadata.ownerReferences[0].name}{"\n"}' &&
cplab_node systemctl is-active kubelet containerd &&
(set -o pipefail; cplab_node cat /var/lib/kubelet/config.yaml | grep -E '^(staticPodPath|fileCheckFrequency):') &&
cplab_node containerd --version &&
cplab_node crictl version &&
cplab_node crictl ps --label io.kubernetes.pod.namespace=kube-system &&
(set -o pipefail; cplab_node crictl images | awk 'NR<=10') &&
cplab -n kube-system get pod "etcd-$CPLAB_NODE" -o jsonpath='{.spec.containers[0].image}{"\n"}' &&
cplab_node grep -E -- '--(etcd-servers|authorization-mode|secure-port)=' /etc/kubernetes/manifests/kube-apiserver.yaml &&
cplab -n kube-system get pods -l k8s-app=kube-proxy -o wide &&
(set -o pipefail; cplab -n kube-system get configmap kube-proxy -o jsonpath='{.data.config\.conf}' | grep '^mode:') &&
(set -o pipefail; cplab_node iptables -t nat -L KUBE-SERVICES -n | awk 'NR<=10') &&
printf 'STATIC_MANIFEST_COUNT=4\nSTATIC_POD_PATH=/etc/kubernetes/manifests\nRUNTIME_NAME=containerd\n' > "${CPLAB_DIR:?run Setup}/answers/task1.env"
```

Notice what both views show together:
- Four static Pod manifests (`etcd.yaml`, `kube-apiserver.yaml`, `kube-controller-manager.yaml`, `kube-scheduler.yaml`) match the four `kube-system` mirror Pods whose names end with `-$CPLAB_NODE` and whose owner is `Node/$CPLAB_NODE`.
- `/var/lib/kubelet/config.yaml` prints `fileCheckFrequency: 0s` when the field is left unset on disk, while the running kubelet's `/proxy/configz` fills in the `20s` default.
- `kubelet` and `containerd` are `active` systemd services, not Pods.
- `kindest/node:v1.37.0` (built on kind `v0.33.0`) runs `containerd` `v2.3.4` ([kind v0.33.0 base Dockerfile](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/base/Dockerfile)), etcd image `registry.k8s.io/etcd:3.7.0-0`, and `kube-apiserver` with `--authorization-mode=Node,RBAC`, `--etcd-servers=https://127.0.0.1:2379`, and `--secure-port=6443`.

Representative excerpt from the hosted kind run:

```text
etcd.yaml
kube-apiserver.yaml
kube-controller-manager.yaml
kube-scheduler.yaml
fileCheckFrequency: 0s
staticPodPath: /etc/kubernetes/manifests
RuntimeName:  containerd
RuntimeVersion:  v2.3.4
registry.k8s.io/etcd:3.7.0-0
mode: iptables
Chain KUBE-SERVICES (2 references)
```

</details>

**Check Task 1:**

```bash
cplab_guard &&
(
  set -o pipefail
  [[ -f "$CPLAB_DIR/answers/task1.env" ]] || { echo "FAIL: $CPLAB_DIR/answers/task1.env not found." >&2; exit 1; }
  unset STATIC_MANIFEST_COUNT STATIC_POD_PATH RUNTIME_NAME
  # shellcheck disable=SC1091
  source "$CPLAB_DIR/answers/task1.env"
  actual_count=$(cplab_node ls -1 /etc/kubernetes/manifests/ | wc -l | tr -d ' ') || exit 1
  actual_path=$(cplab get --raw "/api/v1/nodes/$CPLAB_NODE/proxy/configz" | jq -r '.kubeletconfig.staticPodPath') || exit 1
  actual_rt=$(cplab_node crictl version | awk '/^RuntimeName:/ {print $2}') || exit 1
  [[ $actual_count =~ ^[1-9][0-9]*$ && -n $actual_path && -n $actual_rt ]] || { echo "FAIL: could not read live control plane facts." >&2; exit 1; }
  [[ ${STATIC_MANIFEST_COUNT:-} == "$actual_count" ]] || { echo "FAIL: STATIC_MANIFEST_COUNT='${STATIC_MANIFEST_COUNT:-}' expected '$actual_count'." >&2; exit 1; }
  [[ ${STATIC_POD_PATH:-} == "$actual_path" ]] || { echo "FAIL: STATIC_POD_PATH='${STATIC_POD_PATH:-}' expected '$actual_path'." >&2; exit 1; }
  [[ ${RUNTIME_NAME:-} == "$actual_rt" ]] || { echo "FAIL: RUNTIME_NAME='${RUNTIME_NAME:-}' expected '$actual_rt'." >&2; exit 1; }
  echo "PASS: Task 1 verified (manifests=$actual_count, staticPodPath=$actual_path, runtime=$actual_rt)."
)
```

---

### Task 2: Probe Health Endpoints, etcd, and Leader Election

**Goal:** Run the preferred and legacy API health checks (`/readyz?verbose`, `/livez?verbose`, `/readyz/etcd`, `/readyz?verbose&exclude=etcd`, `/healthz`, `componentstatuses`), query `kube-apiserver` and `etcd` directly inside the node, run `etcdctl endpoint health`, `etcdctl member list`, and key reads under `/registry/pods` and `/registry/services/specs`, inspect API server logs, and read the `kube-scheduler` and `kube-controller-manager` Leases. Save three verified facts to `$CPLAB_DIR/answers/task2.env`:

- `ETCD_READY=<output of http://127.0.0.1:2381/readyz>`
- `SCHEDULER_HOLDER=<current kube-scheduler Lease holderIdentity>`
- `ETCD_POD_BYTES=<byte size of the stored etcd mirror Pod value in etcd>`

<details>
<summary>Hint</summary>

Use `cplab get --raw=...` for API health endpoints, `cplab_node curl` for direct local probes (`https://127.0.0.1:6443/livez` and `http://127.0.0.1:2381/readyz`), `cplab_etcd` for `etcdctl` commands inside the etcd container, and `cplab -n kube-system get lease` for leader election. Capture the three values into `"$CPLAB_DIR/answers/task2.env"`.

</details>

<details>
<summary>Solution</summary>

```bash
cplab_guard &&
cplab cluster-info &&
(set -o pipefail; cplab get --raw='/readyz?verbose' | tail -n 5) &&
(set -o pipefail; cplab get --raw='/livez?verbose' | tail -n 3) &&
cplab get --raw='/readyz/etcd' && echo &&
(set -o pipefail; cplab get --raw='/readyz?verbose&exclude=etcd' | tail -n 3) &&
cplab get --raw='/healthz' && echo &&
cplab get componentstatuses &&
cplab_node curl -sk https://127.0.0.1:6443/livez && echo &&
cplab_etcd_ready=$(cplab_node curl -s http://127.0.0.1:2381/readyz) &&
printf 'etcd /readyz: %s\n' "$cplab_etcd_ready" &&
cplab_etcd endpoint health &&
cplab_etcd member list -w table &&
cplab_etcd get /registry/pods --prefix --keys-only &&
cplab_etcd get /registry/services/specs --prefix --keys-only &&
cplab_bytes=$(set -o pipefail; cplab_etcd get "/registry/pods/kube-system/etcd-$CPLAB_NODE" -w json | jq -er '.kvs[0].value' | base64 -d | wc -c | tr -d ' ') &&
printf 'etcd mirror Pod value bytes: %s\n' "$cplab_bytes" &&
(set -o pipefail; cplab -n kube-system logs "kube-apiserver-$CPLAB_NODE" --tail=20 | awk 'tolower($0) ~ /error/') &&
cplab -n kube-system get lease kube-scheduler kube-controller-manager &&
cplab_holder=$(cplab -n kube-system get lease kube-scheduler -o jsonpath='{.spec.holderIdentity}') &&
cplab_renew=$(cplab -n kube-system get lease kube-scheduler -o jsonpath='{.spec.renewTime}') &&
printf 'scheduler lease: %s  %s  (now: %s)\n' "$cplab_holder" "$cplab_renew" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" &&
printf 'ETCD_READY=%s\nSCHEDULER_HOLDER=%s\nETCD_POD_BYTES=%s\n' "$cplab_etcd_ready" "$cplab_holder" "$cplab_bytes" > "${CPLAB_DIR:?run Setup}/answers/task2.env"
```

Each check proves a specific boundary: `/readyz` and `/livez` speak for `kube-apiserver`, `127.0.0.1:2381/readyz` and `etcdctl` speak directly to `etcd`, `componentstatuses` prints a `v1.19+` deprecation warning and only probes `127.0.0.1`, and the `kube-scheduler` Lease shows the recorded holder identity and a `renewTime` within the `15s` lease duration of the current UTC time. Notice that Services appear in etcd under `/registry/services/specs/` (not `/registry/services/`), and reading the stored value via `-w json` avoids the trailing newline that `etcdctl`'s simple printer appends ([`util.go` at `v3.7.0`](https://github.com/etcd-io/etcd/blob/v3.7.0/etcdctl/ctlv3/command/util.go#L36-L45)).

Representative excerpt from the hosted kind run:

```text
[+]shutdown ok
readyz check passed
Warning: v1 ComponentStatus is deprecated in v1.19+
NAME                 STATUS    MESSAGE   ERROR
controller-manager   Healthy   ok
scheduler            Healthy   ok
etcd-0               Healthy   ok
etcd /readyz: ok
https://127.0.0.1:2379 is healthy: successfully committed proposal: took = 6.199093ms
/registry/services/specs/default/kubernetes
/registry/services/specs/kube-system/kube-dns
etcd mirror Pod value bytes: 5937
scheduler lease: cka-cplab-cdvqfwxf-control-plane_383a2200-a70d-4daf-8511-a8ba935af5a3  2027-01-02T03:29:38.742519Z  (now: 2027-01-02T03:29:39Z)
```

</details>

**Check Task 2:**

```bash
cplab_guard &&
(
  set -o pipefail
  [[ -f "$CPLAB_DIR/answers/task2.env" ]] || { echo "FAIL: $CPLAB_DIR/answers/task2.env not found." >&2; exit 1; }
  unset ETCD_READY SCHEDULER_HOLDER ETCD_POD_BYTES
  # shellcheck disable=SC1091
  source "$CPLAB_DIR/answers/task2.env"
  actual_holder=$(cplab -n kube-system get lease kube-scheduler -o jsonpath='{.spec.holderIdentity}') || exit 1
  actual_bytes=$(cplab_etcd get "/registry/pods/kube-system/etcd-$CPLAB_NODE" -w json | jq -er '.kvs[0].value' | base64 -d | wc -c | tr -d ' ') || exit 1
  [[ ${ETCD_READY:-} == ok ]] || { echo "FAIL: ETCD_READY='${ETCD_READY:-}' expected 'ok'." >&2; exit 1; }
  [[ -n $actual_holder && ${SCHEDULER_HOLDER:-} == "$actual_holder" ]] || { echo "FAIL: SCHEDULER_HOLDER='${SCHEDULER_HOLDER:-}' expected '$actual_holder'." >&2; exit 1; }
  [[ $actual_bytes =~ ^[1-9][0-9]*$ && ${ETCD_POD_BYTES:-} == "$actual_bytes" ]] || { echo "FAIL: ETCD_POD_BYTES='${ETCD_POD_BYTES:-}' expected '$actual_bytes'." >&2; exit 1; }
  echo "PASS: Task 2 verified (etcd=$ETCD_READY, holder=$SCHEDULER_HOLDER, bytes=$ETCD_POD_BYTES)."
)
```

---

### Task 3: Preview and Watch a Deployment Rollout

**Goal:** First preview a Deployment manifest locally with `--dry-run=client -o yaml`. Then create Deployment `watch-me` (`nginx:1.30`, 2 replicas) in namespace `cplab-work`, wait for it to roll out, scale it to `3` replicas, wait for the scaled rollout, inspect the ReplicaSet and Pods, and check recent `kube-controller-manager` logs. Leave `deployment/watch-me` running at `3` ready replicas for the check.

<details>
<summary>Hint</summary>

Use `cplab create deployment nginx --image=nginx:1.30 --replicas=3 --dry-run=client -o yaml` for the preview, then `cplab -n cplab-work create deployment watch-me --image=nginx:1.30 --replicas=2`, `cplab -n cplab-work rollout status`, and `cplab -n cplab-work scale deployment/watch-me --replicas=3`.

</details>

<details>
<summary>Solution</summary>

```bash
cplab_guard &&
cplab create deployment nginx --image=nginx:1.30 --replicas=3 --dry-run=client -o yaml &&
cplab -n cplab-work create deployment watch-me --image=nginx:1.30 --replicas=2 &&
cplab -n cplab-work rollout status deployment/watch-me --timeout=180s &&
cplab -n cplab-work get rs,pods -l app=watch-me -o wide &&
cplab -n cplab-work scale deployment/watch-me --replicas=3 &&
cplab -n cplab-work rollout status deployment/watch-me --timeout=180s &&
cplab -n cplab-work get rs,pods -l app=watch-me -o wide &&
(set -o pipefail; cplab -n kube-system logs "kube-controller-manager-$CPLAB_NODE" --since=5m --tail=20 | awk 'NR<=20')
```

The Deployment controller created one ReplicaSet, and the ReplicaSet controller scaled its Pods from 2 to 3 without you touching any Pod directly.

</details>

**Check Task 3:**

```bash
cplab_guard &&
(
  set -o pipefail
  dep=$(cplab -n cplab-work get deployment watch-me -o json 2>/dev/null) || { echo "FAIL: deployment/watch-me not found in cplab-work." >&2; exit 1; }
  rev=$(jq -r '.metadata.annotations["deployment.kubernetes.io/revision"] // ""' <<<"$dep") || exit 1
  jq -e '
    (.metadata.generation // 0) > 0 and
    (.status.observedGeneration // 0) == .metadata.generation and
    (.spec.replicas // 0) == 3 and
    (.status.replicas // 0) == 3 and
    (.status.updatedReplicas // 0) == 3 and
    (.status.readyReplicas // 0) == 3 and
    (.status.availableReplicas // 0) == 3 and
    all(.status.conditions[]?; .type != "Progressing" or .reason != "ProgressDeadlineExceeded")
  ' <<<"$dep" >/dev/null || {
    echo "FAIL: deployment/watch-me current revision has not rolled out to 3/3 updated and ready replicas." >&2
    exit 1
  }
  rs_ready=$(cplab -n cplab-work get rs -l app=watch-me -o json | jq -r --arg rev "$rev" '[.items[] | select((.metadata.annotations["deployment.kubernetes.io/revision"] // "") == $rev) | .status.readyReplicas // 0] | max // 0') || exit 1
  [[ -n $rev && $rs_ready == 3 ]] || {
    echo "FAIL: deployment/watch-me revision '$rev' ReplicaSet has ready='$rs_ready', expected '3'." >&2
    exit 1
  }
  echo "PASS: Task 3 verified (deployment/watch-me revision $rev rolled out to 3/3 updated and ready replicas)."
)
```

---

### Task 4: Break and Recover the Scheduler

First, create the fault by moving `kube-scheduler.yaml` to `/etc/kubernetes/cplab-backup/` (outside `/etc/kubernetes/manifests/`), waiting until both the container and mirror Pod are gone, and creating `pod/drill-pod` in `cplab-work`:

```bash
cplab_guard &&
( ! cplab -n cplab-work get pod drill-pod >/dev/null 2>&1 || { echo "drill-pod already exists in cplab-work; delete it before re-running Task 4 Break." >&2; exit 1; } ) &&
cplab_node mkdir -p /etc/kubernetes/cplab-backup &&
cplab_node mv /etc/kubernetes/manifests/kube-scheduler.yaml /etc/kubernetes/cplab-backup/ &&
cplab_wait_static_pod absent kube-scheduler 60 &&
cplab_node crictl ps --name kube-scheduler &&
cplab -n kube-system get pods -l component=kube-scheduler &&
cplab -n cplab-work run drill-pod --image=nginx:1.30 &&
cplab -n cplab-work get pod drill-pod -o wide &&
cplab -n cplab-work get events --field-selector involvedObject.name=drill-pod
```

Notice what happens right away: `crictl ps --name kube-scheduler` shows only its header, `get pods -l component=kube-scheduler` prints `No resources found in kube-system namespace.`, `drill-pod` is accepted (`Pending`, NODE `<none>`), and the events query prints `No resources found in cplab-work namespace.`—not even a `FailedScheduling` Event, because no scheduler is running.

Representative output from the break block:

```text
No resources found in kube-system namespace.
pod/drill-pod created
NAME        READY   STATUS    RESTARTS   AGE   IP       NODE     NOMINATED NODE   READINESS GATES
drill-pod   0/1     Pending   0          0s    <none>   <none>   <none>           <none>
No resources found in cplab-work namespace.
```

**Goal:** Restore `kube-scheduler.yaml` into `/etc/kubernetes/manifests/`, wait until both the container and mirror Pod return and become `Ready`, and verify that `drill-pod` becomes `Running` on `$CPLAB_NODE` and a new scheduler Lease holder took over.

<details>
<summary>Hint</summary>

Move `/etc/kubernetes/cplab-backup/kube-scheduler.yaml` back to `/etc/kubernetes/manifests/`, wait with `cplab_wait_static_pod present kube-scheduler 60`, then wait for both `kube-scheduler-$CPLAB_NODE` and `drill-pod` to become `Ready`.

</details>

<details>
<summary>Solution</summary>

```bash
cplab_guard &&
cplab_node mv /etc/kubernetes/cplab-backup/kube-scheduler.yaml /etc/kubernetes/manifests/ &&
cplab_wait_static_pod present kube-scheduler 60 &&
cplab -n kube-system wait --for=condition=Ready "pod/kube-scheduler-$CPLAB_NODE" --timeout=120s &&
cplab -n cplab-work wait --for=condition=Ready pod/drill-pod --timeout=180s &&
cplab -n cplab-work get pod drill-pod -o wide &&
cplab -n kube-system get lease kube-scheduler -o jsonpath='{.spec.holderIdentity}{"\n"}'
```

A graceful stop cancels the scheduler's leader-election context and releases its Lease without waiting for the `15s` lease duration to expire because `kube-scheduler` sets `ReleaseOnCancel: true` ([`cmd/kube-scheduler/app/options/options.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-scheduler/app/options/options.go), [`leaderelection.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/client-go/tools/leaderelection/leaderelection.go)). The new scheduler process therefore takes a new `holderIdentity` right away and binds `drill-pod`.

</details>

**Check Task 4:**

```bash
cplab_guard &&
(
  cplab_node test -f /etc/kubernetes/manifests/kube-scheduler.yaml || { echo "FAIL: kube-scheduler.yaml is missing from /etc/kubernetes/manifests/." >&2; exit 1; }
  sched_id=$(cplab_node crictl ps --name kube-scheduler -q) || exit 1
  [[ -n $sched_id ]] || { echo "FAIL: kube-scheduler container is not running." >&2; exit 1; }
  backup=$(cplab_node ls -A /etc/kubernetes/cplab-backup/) || exit 1
  [[ -z $backup ]] || { echo "FAIL: /etc/kubernetes/cplab-backup/ is not empty: $backup" >&2; exit 1; }
  sched_ready=$(cplab -n kube-system get pod "kube-scheduler-$CPLAB_NODE" -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}' 2>/dev/null || true)
  [[ $sched_ready == True ]] || { echo "FAIL: kube-scheduler-$CPLAB_NODE Ready='$sched_ready' expected 'True'." >&2; exit 1; }
  new_holder=$(cplab -n kube-system get lease kube-scheduler -o jsonpath='{.spec.holderIdentity}' 2>/dev/null || true)
  [[ -n $new_holder ]] || { echo "FAIL: kube-scheduler Lease has no holderIdentity." >&2; exit 1; }
  if [[ -f "$CPLAB_DIR/answers/task2.env" ]]; then
    unset SCHEDULER_HOLDER
    # shellcheck disable=SC1091
    source "$CPLAB_DIR/answers/task2.env"
    [[ -z ${SCHEDULER_HOLDER:-} || $new_holder != "$SCHEDULER_HOLDER" ]] || {
      echo "FAIL: kube-scheduler Lease holderIdentity did not change from Task 2 ('$SCHEDULER_HOLDER')." >&2
      exit 1
    }
  fi
  phase=$(cplab -n cplab-work get pod drill-pod -o jsonpath='{.status.phase}' 2>/dev/null || true)
  node=$(cplab -n cplab-work get pod drill-pod -o jsonpath='{.spec.nodeName}' 2>/dev/null || true)
  [[ $phase == Running && $node == "$CPLAB_NODE" ]] || { echo "FAIL: drill-pod expected Running on $CPLAB_NODE (got phase='$phase', node='$node')." >&2; exit 1; }
  echo "PASS: Task 4 verified (kube-scheduler restored, drill-pod Running on $node, holder=$new_holder)."
)
```

---

### Task 5: Break and Recover the Controller Manager

First, create the fault by moving `kube-controller-manager.yaml` into `/etc/kubernetes/cplab-backup/`, waiting until both the container and mirror Pod are gone, and creating `deployment/drill-deploy` (`2` replicas) in `cplab-work`:

```bash
cplab_guard &&
( ! cplab -n cplab-work get deployment drill-deploy >/dev/null 2>&1 || { echo "drill-deploy already exists in cplab-work; delete it before re-running Task 5 Break." >&2; exit 1; } ) &&
cplab_node mkdir -p /etc/kubernetes/cplab-backup &&
cplab_node mv /etc/kubernetes/manifests/kube-controller-manager.yaml /etc/kubernetes/cplab-backup/ &&
cplab_wait_static_pod absent kube-controller-manager 60 &&
cplab_node crictl ps --name kube-controller-manager &&
cplab -n kube-system get pods -l component=kube-controller-manager &&
cplab -n cplab-work create deployment drill-deploy --image=nginx:1.30 --replicas=2 &&
cplab -n cplab-work get deployment drill-deploy &&
cplab -n cplab-work get replicasets,pods -l app=drill-deploy
```

`deployment.apps/drill-deploy created` succeeds (`READY 0/2`), but `get replicasets,pods -l app=drill-deploy` prints `No resources found in cplab-work namespace.` because the Deployment controller is stopped.

Representative output from the break block:

```text
No resources found in kube-system namespace.
deployment.apps/drill-deploy created
NAME           READY   UP-TO-DATE   AVAILABLE   AGE
drill-deploy   0/2     0            0           0s
No resources found in cplab-work namespace.
```

**Goal:** Restore `kube-controller-manager.yaml` into `/etc/kubernetes/manifests/`, wait for `kube-controller-manager` to become `Ready`, confirm `drill-deploy` rolls out to `2/2` ready replicas, and confirm `/etc/kubernetes/cplab-backup/` is empty.

<details>
<summary>Hint</summary>

Move `/etc/kubernetes/cplab-backup/kube-controller-manager.yaml` back to `/etc/kubernetes/manifests/`, wait with `cplab_wait_static_pod present kube-controller-manager 60`, then wait for the mirror Pod and run `cplab -n cplab-work rollout status deployment/drill-deploy`.

</details>

<details>
<summary>Solution</summary>

```bash
cplab_guard &&
cplab_node mv /etc/kubernetes/cplab-backup/kube-controller-manager.yaml /etc/kubernetes/manifests/ &&
cplab_wait_static_pod present kube-controller-manager 60 &&
cplab -n kube-system wait --for=condition=Ready "pod/kube-controller-manager-$CPLAB_NODE" --timeout=120s &&
cplab -n cplab-work rollout status deployment/drill-deploy --timeout=180s &&
cplab -n cplab-work get replicasets,pods -l app=drill-deploy &&
cplab_node ls -A /etc/kubernetes/cplab-backup/
```

Once `kube-controller-manager` returns, it reconciles the stored Deployment without anyone re-applying it.

</details>

**Check Task 5:**

```bash
cplab_guard &&
(
  set -o pipefail
  cplab_node test -f /etc/kubernetes/manifests/kube-controller-manager.yaml || { echo "FAIL: kube-controller-manager.yaml is missing from /etc/kubernetes/manifests/." >&2; exit 1; }
  cm_id=$(cplab_node crictl ps --name kube-controller-manager -q) || exit 1
  [[ -n $cm_id ]] || { echo "FAIL: kube-controller-manager container is not running." >&2; exit 1; }
  cm_ready=$(cplab -n kube-system get pod "kube-controller-manager-$CPLAB_NODE" -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}' 2>/dev/null || true)
  [[ $cm_ready == True ]] || { echo "FAIL: kube-controller-manager-$CPLAB_NODE Ready='$cm_ready' expected 'True'." >&2; exit 1; }
  backup=$(cplab_node ls -A /etc/kubernetes/cplab-backup/) || exit 1
  [[ -z $backup ]] || { echo "FAIL: /etc/kubernetes/cplab-backup/ is not empty: $backup" >&2; exit 1; }
  dep=$(cplab -n cplab-work get deployment drill-deploy -o json 2>/dev/null) || { echo "FAIL: deployment/drill-deploy not found in cplab-work." >&2; exit 1; }
  jq -e '
    (.metadata.generation // 0) > 0 and
    (.status.observedGeneration // 0) == .metadata.generation and
    (.spec.replicas // 0) == 2 and
    (.status.replicas // 0) == 2 and
    (.status.updatedReplicas // 0) == 2 and
    (.status.readyReplicas // 0) == 2 and
    (.status.availableReplicas // 0) == 2 and
    all(.status.conditions[]?; .type != "Progressing" or .reason != "ProgressDeadlineExceeded")
  ' <<<"$dep" >/dev/null || { echo "FAIL: drill-deploy current revision has not rolled out to 2/2 updated and ready replicas." >&2; exit 1; }
  echo "PASS: Task 5 verified (kube-controller-manager restored, drill-deploy 2/2 updated and ready)."
)
```

---

### Task 6: Contrast Restarting kubelet with Restarting a Static Pod

First, record the current `kube-apiserver` and `kube-scheduler` container IDs before restarting anything so Check Task 6 can verify your before-and-after observations against the original containers:

```bash
cplab_guard &&
(
  set -o pipefail
  api_id=$(cplab_node crictl ps --name kube-apiserver -q) &&
  sched_id=$(cplab_node crictl ps --name kube-scheduler -q) &&
  [[ -n $api_id && -n $sched_id ]] || { echo "Expected running kube-apiserver and kube-scheduler containers." >&2; exit 1; }
  printf 'EXPECTED_API_BEFORE=%s\nEXPECTED_SCHED_BEFORE=%s\n' "$api_id" "$sched_id" > "${CPLAB_DIR:?run Setup}/answers/task6-before.env" &&
  printf 'Recorded baseline IDs: apiserver=%s scheduler=%s\n' "$api_id" "$sched_id"
)
```

**Goal:** Prove two facts on the live node and record the four container IDs in `$CPLAB_DIR/answers/task6.env`:

1. Restarting the `kubelet` systemd service does **not** recreate running static Pod containers (`API_BEFORE` equals `API_AFTER`). Also inspect the last 5 `journalctl -u kubelet` lines.
2. Moving a static Pod manifest out of `/etc/kubernetes/manifests/`, waiting until both its container and mirror Pod vanish, and moving it back **does** start a new container (`SCHED_BEFORE` differs from `SCHED_AFTER`). Also prove the restarted scheduler places a new Pod `recovery-test`.

<details>
<summary>Hint</summary>

Capture `kube-apiserver`'s container ID with `cplab_node crictl ps --name kube-apiserver -q`, run `cplab_node systemctl restart kubelet`, wait for the node to be `Ready`, and read the ID again. Then capture `kube-scheduler`'s container ID, move `kube-scheduler.yaml` out and back using `cplab_wait_static_pod absent` and `present`, wait for `kube-scheduler` to be `Ready`, read its new ID, and save all four IDs to `"${CPLAB_DIR:?run Setup}/answers/task6.env"`.

</details>

<details>
<summary>Solution</summary>

```bash
cplab_guard &&
cplab_node mkdir -p /etc/kubernetes/cplab-backup &&
cplab_api_before=$(cplab_node crictl ps --name kube-apiserver -q) &&
cplab_node systemctl restart kubelet &&
cplab wait --for=condition=Ready "node/$CPLAB_NODE" --timeout=120s &&
cplab_api_after=$(cplab_node crictl ps --name kube-apiserver -q) &&
printf 'kube-apiserver before=%s after=%s\n' "$cplab_api_before" "$cplab_api_after" &&
cplab -n kube-system get pods -l tier=control-plane &&
cplab_node journalctl -u kubelet --no-pager -n 5 &&
cplab_sched_before=$(cplab_node crictl ps --name kube-scheduler -q) &&
cplab_node mv /etc/kubernetes/manifests/kube-scheduler.yaml /etc/kubernetes/cplab-backup/ &&
cplab_wait_static_pod absent kube-scheduler 60 &&
cplab_node mv /etc/kubernetes/cplab-backup/kube-scheduler.yaml /etc/kubernetes/manifests/ &&
cplab_wait_static_pod present kube-scheduler 60 &&
cplab -n kube-system wait --for=condition=Ready "pod/kube-scheduler-$CPLAB_NODE" --timeout=120s &&
cplab_sched_after=$(cplab_node crictl ps --name kube-scheduler -q) &&
printf 'kube-scheduler before=%s after=%s\n' "$cplab_sched_before" "$cplab_sched_after" &&
cplab -n cplab-work run recovery-test --image=nginx:1.30 &&
cplab -n cplab-work wait --for=condition=Ready pod/recovery-test --timeout=120s &&
cplab -n cplab-work delete pod recovery-test &&
printf 'API_BEFORE=%s\nAPI_AFTER=%s\nSCHED_BEFORE=%s\nSCHED_AFTER=%s\n' \
  "$cplab_api_before" "$cplab_api_after" "$cplab_sched_before" "$cplab_sched_after" > "${CPLAB_DIR:?run Setup}/answers/task6.env"
```

Because `containerd` owns the running containers, restarting `kubelet` leaves `kube-apiserver`'s container ID unchanged. Moving `kube-scheduler.yaml` out and back causes `kubelet` to stop the old container and start a new one with a different container ID ([kubeadm manual certificate renewal](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-certs/#manual-certificate-renewal)).

Representative container ID comparison from the hosted kind run:

```text
kube-apiserver before=6692f1d4b64d48c58d1a96ed0831f0100542c456042a5c90076f1d6c2cdba7cb after=6692f1d4b64d48c58d1a96ed0831f0100542c456042a5c90076f1d6c2cdba7cb
kube-scheduler before=f09d6faa3c48c1eda2d4f7e80110b64ea416e19a6ace8a78568a7ea707309761 after=11bece0c3847b6db8054f0b519575f33cb1cbb3e63929de6f44a538483d17c11
```

</details>

**Check Task 6:**

```bash
cplab_guard &&
(
  [[ -f "$CPLAB_DIR/answers/task6-before.env" ]] || { echo "FAIL: $CPLAB_DIR/answers/task6-before.env not found; run the Task 6 baseline checkpoint first." >&2; exit 1; }
  [[ -f "$CPLAB_DIR/answers/task6.env" ]] || { echo "FAIL: $CPLAB_DIR/answers/task6.env not found." >&2; exit 1; }
  unset EXPECTED_API_BEFORE EXPECTED_SCHED_BEFORE API_BEFORE API_AFTER SCHED_BEFORE SCHED_AFTER
  # shellcheck disable=SC1091
  source "$CPLAB_DIR/answers/task6-before.env"
  # shellcheck disable=SC1091
  source "$CPLAB_DIR/answers/task6.env"
  live_api=$(cplab_node crictl ps --name kube-apiserver -q) || exit 1
  live_sched=$(cplab_node crictl ps --name kube-scheduler -q) || exit 1
  [[ -n ${EXPECTED_API_BEFORE:-} && -n ${EXPECTED_SCHED_BEFORE:-} ]] || { echo "FAIL: baseline IDs missing from task6-before.env." >&2; exit 1; }
  [[ -n ${API_BEFORE:-} && $API_BEFORE == "$EXPECTED_API_BEFORE" && $API_BEFORE == "${API_AFTER:-}" && $API_AFTER == "$live_api" ]] || {
    echo "FAIL: kube-apiserver ID must match the baseline and stay unchanged (before='${API_BEFORE:-}', after='${API_AFTER:-}', baseline='$EXPECTED_API_BEFORE', live='$live_api')." >&2
    exit 1
  }
  [[ -n ${SCHED_BEFORE:-} && $SCHED_BEFORE == "$EXPECTED_SCHED_BEFORE" && -n ${SCHED_AFTER:-} && $SCHED_BEFORE != "$SCHED_AFTER" && $SCHED_AFTER == "$live_sched" ]] || {
    echo "FAIL: kube-scheduler ID must match the pre-restart baseline and change to the live container (before='${SCHED_BEFORE:-}', after='${SCHED_AFTER:-}', baseline='$EXPECTED_SCHED_BEFORE', live='$live_sched')." >&2
    exit 1
  }
  echo "PASS: Task 6 verified (apiserver kept $live_api; scheduler changed from $SCHED_BEFORE to $live_sched)."
)
```

---

### Task 7: Diagnose and Repair an Unannounced Break

Tasks 4 and 5 named the moved file ahead of time. This task hides it. On the first run, the block below moves exactly one of `kube-scheduler.yaml` or `kube-controller-manager.yaml` into `/etc/kubernetes/cplab-backup/`, waits until that component disappears from both `crictl` and the API, creates `deployment/drill-mystery` (`2` replicas) in `cplab-work`, and—when `kube-scheduler` is the moved component—waits until its ReplicaSet and at least one `Pending` Pod appear before printing the cluster view. A retry while a single fault is active resumes that same fault without moving a second file; once repaired, it refuses to start a new fault while `drill-mystery` still exists.

```bash
cplab_guard &&
(
  backup_state=$(cplab_node sh -c 'mkdir -p /etc/kubernetes/cplab-backup && find /etc/kubernetes/cplab-backup -mindepth 1 -maxdepth 1 -printf .') &&
  if [[ -z $backup_state ]] && cplab -n cplab-work get deployment drill-mystery >/dev/null 2>&1; then
    echo "drill-mystery already exists in cplab-work; delete it before starting a new Task 7 Break." >&2
    exit 1
  fi
  component=$(cplab_node sh -c '
    manifests=/etc/kubernetes/manifests
    backup=/etc/kubernetes/cplab-backup
    mkdir -p "$backup" || exit 1
    invalid_backup() {
      printf "Cannot confirm one Task 7 fault. Check the manifest and backup directories before retrying.\n" >&2
      exit 1
    }
    scheduler=kube-scheduler.yaml controller=kube-controller-manager.yaml
    entries=$(find "$backup" -mindepth 1 -maxdepth 1 -printf .) || exit 1
    if test -z "$entries"; then
      test -f "$manifests/$scheduler" && test -f "$manifests/$controller" || invalid_backup
      f=$(shuf -n1 -e "$scheduler" "$controller") && mv "${manifests:?run inside cplab_node}/${f:?}" "${backup:?}/" || exit 1
    else
      test "$entries" = . || invalid_backup
      if test -f "$backup/$scheduler"; then
        f=$scheduler other=$controller
      elif test -f "$backup/$controller"; then
        f=$controller other=$scheduler
      else
        invalid_backup
      fi
      test ! -L "$backup/$f" && test ! -e "$manifests/$f" &&
        test ! -L "$manifests/$f" && test -f "$manifests/$other" || invalid_backup
    fi
    printf "%s\n" "${f%.yaml}"') &&
  cplab_wait_static_pod absent "$component" 75 &&
  (cplab -n cplab-work get deployment drill-mystery >/dev/null 2>&1 || cplab -n cplab-work create deployment drill-mystery --image=nginx:1.30 --replicas=2) &&
  if [[ $component == kube-scheduler ]]; then
    seen=0
    for _i in $(seq 1 30); do
      if [[ -n $(cplab -n cplab-work get rs -l app=drill-mystery -o name 2>/dev/null) ]] &&
         cplab -n cplab-work get pods -l app=drill-mystery -o json 2>/dev/null | jq -e '(.items | length) >= 1 and any(.items[]; .status.phase == "Pending" and ((.spec.nodeName // "") == ""))' >/dev/null; then
        seen=1; break
      fi
      sleep 1
    done
    [[ $seen == 1 ]] || { echo "ReplicaSet or Pending Pods did not appear in time." >&2; exit 1; }
  fi
) &&
cplab -n cplab-work get deployment drill-mystery &&
cplab -n cplab-work get replicasets,pods -l app=drill-mystery -o wide &&
cplab_node sh -c 'ls -A /etc/kubernetes/cplab-backup/ | wc -l'
```

**Goal:** Identify which transition stalled from the output above, restore the single manifest in `/etc/kubernetes/cplab-backup/` back to `/etc/kubernetes/manifests/`, wait for both control plane components to be `Ready`, and verify `drill-mystery` rolls out to `2/2` ready replicas with `/etc/kubernetes/cplab-backup/` empty.

<details>
<summary>Hint 1: Which object is missing?</summary>

Compare what exists in `cplab-work`:
- Deployment exists, no ReplicaSet → Deployment controller (`kube-controller-manager`) is down.
- Deployment and ReplicaSet exist, Pods stay `Pending` with NODE `<none>` → `kube-scheduler` is down.

</details>

<details>
<summary>Hint 2: Restoring the file</summary>

Inspect `/etc/kubernetes/cplab-backup/` inside the node (`cplab_node ls -A /etc/kubernetes/cplab-backup/`), move that single YAML file back to `/etc/kubernetes/manifests/`, wait for both `kube-scheduler` and `kube-controller-manager` to be present and `Ready`, then run `cplab -n cplab-work rollout status deployment/drill-mystery --timeout=180s`.

</details>

<details>
<summary>Solution</summary>

```bash
cplab_guard &&
cplab_node sh -c '
  backup=/etc/kubernetes/cplab-backup
  manifests=/etc/kubernetes/manifests
  entries=$(find "$backup" -mindepth 1 -maxdepth 1 -printf .) || exit 1
  test "$entries" = . || exit 1
  scheduler=kube-scheduler.yaml
  controller=kube-controller-manager.yaml
  if test -f "$backup/$scheduler"; then
    f=$scheduler other=$controller
  elif test -f "$backup/$controller"; then
    f=$controller other=$scheduler
  else
    exit 1
  fi
  test ! -L "$backup/$f" && test -f "$manifests/$other" &&
    test ! -e "$manifests/$f" && test ! -L "$manifests/$f" &&
    mv "${backup:?run inside cplab_node}/${f:?}" "${manifests:?}/"
' &&
cplab_wait_static_pod present kube-scheduler 60 &&
cplab_wait_static_pod present kube-controller-manager 60 &&
cplab -n kube-system wait --for=condition=Ready pod -l component=kube-scheduler --timeout=180s &&
cplab -n kube-system wait --for=condition=Ready pod -l component=kube-controller-manager --timeout=180s &&
cplab -n cplab-work rollout status deployment/drill-mystery --timeout=180s &&
cplab_node ls -A /etc/kubernetes/cplab-backup/
```

</details>

**Check Task 7:**

```bash
cplab_guard &&
(
  set -o pipefail
  cplab_node test -f /etc/kubernetes/manifests/kube-scheduler.yaml || { echo "FAIL: kube-scheduler.yaml is missing." >&2; exit 1; }
  cplab_node test -f /etc/kubernetes/manifests/kube-controller-manager.yaml || { echo "FAIL: kube-controller-manager.yaml is missing." >&2; exit 1; }
  sched_id=$(cplab_node crictl ps --name kube-scheduler -q) || exit 1
  [[ -n $sched_id ]] || { echo "FAIL: kube-scheduler container is not running." >&2; exit 1; }
  cm_id=$(cplab_node crictl ps --name kube-controller-manager -q) || exit 1
  [[ -n $cm_id ]] || { echo "FAIL: kube-controller-manager container is not running." >&2; exit 1; }
  sched_ready=$(cplab -n kube-system get pod "kube-scheduler-$CPLAB_NODE" -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}' 2>/dev/null || true)
  [[ $sched_ready == True ]] || { echo "FAIL: kube-scheduler-$CPLAB_NODE Ready='$sched_ready' expected 'True'." >&2; exit 1; }
  cm_ready=$(cplab -n kube-system get pod "kube-controller-manager-$CPLAB_NODE" -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}' 2>/dev/null || true)
  [[ $cm_ready == True ]] || { echo "FAIL: kube-controller-manager-$CPLAB_NODE Ready='$cm_ready' expected 'True'." >&2; exit 1; }
  backup=$(cplab_node ls -A /etc/kubernetes/cplab-backup/) || exit 1
  [[ -z $backup ]] || { echo "FAIL: /etc/kubernetes/cplab-backup/ still holds: $backup" >&2; exit 1; }
  dep=$(cplab -n cplab-work get deployment drill-mystery -o json 2>/dev/null) || { echo "FAIL: deployment/drill-mystery not found in cplab-work." >&2; exit 1; }
  jq -e '
    (.metadata.generation // 0) > 0 and
    (.status.observedGeneration // 0) == .metadata.generation and
    (.spec.replicas // 0) == 2 and
    (.status.replicas // 0) == 2 and
    (.status.updatedReplicas // 0) == 2 and
    (.status.readyReplicas // 0) == 2 and
    (.status.availableReplicas // 0) == 2 and
    all(.status.conditions[]?; .type != "Progressing" or .reason != "ProgressDeadlineExceeded")
  ' <<<"$dep" >/dev/null || { echo "FAIL: drill-mystery current revision has not rolled out to 2/2 updated and ready replicas." >&2; exit 1; }
  echo "PASS: Task 7 verified (both control plane manifests restored, drill-mystery 2/2 updated and ready)."
)
```

---

### Conceptual Practice and Prediction Cards

#### Component Identification Table

**Lesson advice.** Without looking back at the diagrams, match each responsibility to its component, then open the solution.

| Responsibility | Component |
|----------------|-----------|
| Persists all cluster state | ___ |
| Chooses which node runs a new Pod | ___ |
| Authenticates and authorizes `kubectl` requests | ___ |
| Creates Pods when a ReplicaSet changes | ___ |
| Reports node status and starts containers via the runtime | ___ |
| Programs `iptables` or `nftables` rules for Services | ___ |
| Stores the scheduler's leader-election state | ___ |

<details>
<summary>Solution</summary>

1. `etcd`
2. `kube-scheduler`
3. `kube-apiserver`
4. `kube-controller-manager` (ReplicaSet controller)
5. `kubelet`
6. `kube-proxy`
7. The `kube-scheduler` Lease object in `kube-system`, persisted through `kube-apiserver` in `etcd`

</details>

#### Prediction and Transfer Cards

For each scenario, name the owning component and your first check before opening the feedback.

**Card A: One worker's kubelet has been stopped for six minutes.** The API server still answers, and the worker's Pods were already running. Predict the node's `Ready` condition, its taint, and what happens to ordinary Pods on that node.

<details>
<summary>Feedback for Card A</summary>

After `--node-monitor-grace-period` (default `50s`) without heartbeats, `node-lifecycle-controller` marks the node's `Ready` condition `Unknown` and adds the `node.kubernetes.io/unreachable` taint with effect `NoExecute` ([Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/#taint-based-evictions)). After the default `300s` toleration expires, `taint-eviction-controller` marks Pods for deletion. Because the stopped kubelet never confirms termination, containers can keep running locally while the Pods remain `Terminating` or `Unknown` in the API ([Force Delete StatefulSet Pods](https://v1-37.docs.kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/)). A ReplicaSet replaces terminated or deleted Pods; a bare Pod is not replaced; a StatefulSet waits until the old Pod is gone from the API ([ReplicaSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/)).

**Lesson advice.** First check: `kubectl --context <CONTEXT> describe node <NODE>` for the `Ready` condition and taints.

</details>

**Card B: An Event reports an untolerated taint.** A new Pod stays `Pending` with the Event `1 node(s) had untolerated taint(s)`, without naming the taint. Which object holds the taint name?

<details>
<summary>Feedback for Card B</summary>

In Kubernetes 1.37, `kube-scheduler` emits `node(s) had untolerated taint(s)` in its `FailedScheduling` Event without listing the taint key ([`taint_toleration.go` at v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/tainttoleration/taint_toleration.go)). The taint itself lives on the `Node` object. <!-- exam-version-literal: example 1.37 -->

**Lesson advice.** Run `kubectl --context <CONTEXT> describe node <NODE>` to read the node's taints.

</details>

**Card C: A backup copy sits in `/etc/kubernetes/manifests/`.** Someone saved `kube-scheduler.yaml.bak` beside `kube-scheduler.yaml`. What does the kubelet do?

<details>
<summary>Feedback for Card C</summary>

The kubelet skips dot-files (`.` prefix) and subdirectories, and attempts to run every other regular file in `staticPodPath`, so it loads `kube-scheduler.yaml.bak` as well ([Create static Pods](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/static-pod/)).

**Lesson advice.** Store manifest backups in a separate directory outside `/etc/kubernetes/manifests/`.

</details>

**Card D: Only Pod creation is slow.** `kubectl get` and watches return quickly, but creating a Pod times out. Should you suspect `etcd` writes or Pod admission first, and how do you separate them?

<details>
<summary>Feedback for Card D</summary>

In Kubernetes 1.37 with etcd `v3.4.31+` / `v3.5.13+`, `kube-apiserver` serves "most recent" reads from its in-memory watch cache, so fast reads do not rule out slow `etcd` writes ([Kubernetes API Concepts](https://v1-37.docs.kubernetes.io/docs/reference/using-api/api-concepts/)). A create request returns as soon as the object is stored in `etcd`, before `kube-scheduler` acts, so `kube-scheduler` cannot make Pod creation time out. Admission runs before persistence ([Admission Controllers](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/admission-controllers/)). <!-- exam-version-literal: example 1.37 -->

**Lesson advice.** Time creating another object type, such as a ConfigMap. If ConfigMap creation is also slow, investigate `etcd` writes. If ConfigMap creation is fast while Pod creation is slow, inspect Pod admission webhooks, quotas, or policies.

</details>

**Success Criteria:**

- [ ] Can identify all control plane and node components, their Pods, and which ones are static Pods backed by node manifests.
- [ ] Can check API server health with `/readyz?verbose` and `/livez?verbose`, and explain why `componentstatuses` is deprecated and limited.
- [ ] Can inspect the `kube-scheduler` and `kube-controller-manager` Leases and explain `holderIdentity` and `renewTime`.
- [ ] Can inspect control plane logs through `kubectl` when the API answers, and switch to `journalctl`, manifests, and `crictl` on the node when it does not.
- [ ] Can trace every component transition during Deployment creation and scaling.
- [ ] Can recover a missing scheduler or controller-manager static Pod manifest and verify the next transition.

---

### Cleanup

Cleanup deletes this run's kind cluster (along with `cplab-work`, `/etc/kubernetes/cplab-backup`, and all practice objects), removes only the per-run Docker network Setup created, and removes `$CPLAB_DIR`. It refuses unless this shell created the cluster, `CPLAB_CLUSTER` matches the suffix of `CPLAB_DIR`, and `docker info --format '{{.ID}}'` matches the daemon ID saved in `$CPLAB_DIR/docker-id`. It passes a fresh temporary `--kubeconfig` path inside `$CPLAB_DIR` to `kind delete cluster` (leaving `~/.kube/config` untouched and succeeding even if an interrupted export left a corrupt `$CPLAB_DIR/kubeconfig` or stale `.lock` file), confirms via `kind get clusters` that the cluster is gone, removes the per-run Docker network, and then deletes local files.

```bash
cplab_cleanup() {
  local clusters daemon recorded extra cplab_target delete_kc net_id net_name net_ids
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
  cplab_target=$(<"$CPLAB_DIR/created") && [[ $cplab_target == "$CPLAB_CLUSTER" ]] || { echo "No matching record of successful creation." >&2; return 1; }
  delete_kc=$(mktemp "${CPLAB_DIR:?run cplab_cleanup}/delete-kc.XXXXXX") || return
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "${cplab_target:?run cplab_cleanup}" --kubeconfig "${delete_kc:?run cplab_cleanup}" || { rm -f -- "${delete_kc:?run cplab_cleanup}"; return 1; }
  rm -f -- "${delete_kc:?run cplab_cleanup}" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $CPLAB_DIR until deletion of $CPLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$CPLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $CPLAB_CLUSTER; run cplab_cleanup again." >&2; return 1
  fi
  if [[ -f ${CPLAB_DIR:?run cplab_cleanup}/network-id ]]; then
    net_id=$(<"$CPLAB_DIR/network-id") || return
    [[ -n $net_id ]] || { echo "Empty network-id record in $CPLAB_DIR/network-id; nothing removed." >&2; return 1; }
    if net_name=$(docker network inspect --format '{{.Name}}' "$net_id" 2>/dev/null); then
      [[ $net_name == "$CPLAB_CLUSTER" ]] || { echo "Recorded network $net_id is named '$net_name', not $CPLAB_CLUSTER; nothing removed." >&2; return 1; }
      docker network rm -- "${net_id:?run cplab_cleanup}" >/dev/null || return
    else
      net_ids=$(set -o pipefail; docker network ls --no-trunc --format '{{.ID}} {{.Name}}' | awk -v id="$net_id" -v n="$CPLAB_CLUSTER" '$1 == id || $2 == n {print $1}') || return
      [[ -z $net_ids ]] || { echo "Could not inspect recorded network $net_id; run cplab_cleanup again." >&2; return 1; }
    fi
  else
    net_ids=$(set -o pipefail; docker network ls --format '{{.Name}} {{.ID}}' | awk -v n="$CPLAB_CLUSTER" '$1 == n {print $2}') || return
    if [[ -n $net_ids ]]; then
      [[ $(printf '%s\n' "$net_ids" | wc -l | tr -d ' ') == 1 ]] || { echo "Multiple Docker networks named $CPLAB_CLUSTER; inspect before removing." >&2; return 1; }
      docker network rm -- "${net_ids:?run cplab_cleanup}" >/dev/null || return
    fi
  fi
  local cleanup_dir=$CPLAB_DIR
  if [[ -d ${cleanup_dir:?run cplab_cleanup}/answers ]]; then rm -r -- "${cleanup_dir:?run cplab_cleanup}/answers" || return; fi
  if [[ -d ${cleanup_dir:?run cplab_cleanup}/cache ]]; then rm -r -- "${cleanup_dir:?run cplab_cleanup}/cache" || return; fi
  if [[ -f ${cleanup_dir:?run cplab_cleanup}/kubeconfig ]]; then rm -- "${cleanup_dir:?run cplab_cleanup}/kubeconfig" || return; fi
  if [[ -f ${cleanup_dir:?run cplab_cleanup}/kubeconfig.lock ]]; then rm -- "${cleanup_dir:?run cplab_cleanup}/kubeconfig.lock" || return; fi
  if [[ -f ${cleanup_dir:?run cplab_cleanup}/network-id ]]; then rm -- "${cleanup_dir:?run cplab_cleanup}/network-id" || return; fi
  if ! extra=$(find "$CPLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id ! -name created -print) || [[ -n $extra ]]; then
    echo "Inspect $CPLAB_DIR before retrying Cleanup." >&2; return 1
  fi
  rm -- "${cleanup_dir:?run cplab_cleanup}/created" "${cleanup_dir:?run cplab_cleanup}/docker-id" && rmdir -- "${cleanup_dir:?run cplab_cleanup}" ||
    { (set -C; : "${cleanup_dir:?run cplab_cleanup}"; printf '%s\n' "$recorded" > "${cleanup_dir:?run cplab_cleanup}/docker-id"; printf '%s\n' "$cplab_target" > "${cleanup_dir:?run cplab_cleanup}/created"); return 1; }
  echo "Removed kind cluster $CPLAB_CLUSTER and $CPLAB_DIR."
  unset CPLAB_READY CPLAB_CREATED CPLAB_CLUSTER CPLAB_DIR CPLAB_DOCKER_ID CPLAB_NODE CPLAB_NET_ID cplab_minor cplab_nets cplab_etcd_ready cplab_bytes cplab_holder cplab_renew cplab_api_before cplab_api_after cplab_sched_before cplab_sched_after
  unset -f cplab cplab_node cplab_guard cplab_wait_static_pod cplab_etcd
}
if ! cplab_cleanup; then
  echo "cplab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected: `Deleting cluster "cka-cplab-..."` followed by `Removed kind cluster cka-cplab-... and /tmp/cka-cplab....`.

If you lose the Bash session before running Cleanup, restore `CPLAB_DIR` and `CPLAB_CLUSTER` from Setup's output in a fresh Bash terminal, read `CPLAB_DOCKER_ID=$(<"$CPLAB_DIR/docker-id")`, set `CPLAB_CREATED=true` (only if Setup finished creating the cluster), and run Cleanup. Keep `docker-id` and `created` in place until Cleanup finishes.

---

## Sources

Every Kubernetes documentation link below is pinned to Kubernetes 1.37 (`v1-37.docs.kubernetes.io`) and verified against the `v1.37.0` source tag, etcd `v3.7.0`, and kind `v0.33.0`. The two marked 1.38 differences were checked against the 1.38 changelog. <!-- exam-version-literal: example 1.37 1.38 -->

- [Kubernetes Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/) — control plane and node components, with `cloud-controller-manager` and `kube-proxy` marked optional.
- [Communication between Nodes and the Control Plane](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/control-plane-node-communication/) — hub-and-spoke communication and control-plane-to-node paths (`logs`, `exec`, port-forward).
- [Controlling Access to the Kubernetes API](https://v1-37.docs.kubernetes.io/docs/concepts/security/controlling-access/), [Admission Controllers](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/admission-controllers/), [`create.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/handlers/create.go#L119-L137), and [`store.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/registry/generic/registry/store.go#L569-L577) — authentication, authorization, request decoding, mutating admission, object validation, validating admission, and persistence.
- [Organizing Cluster Access Using kubeconfig Files](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/organize-cluster-access-kubeconfig/) — kubeconfig structure and credentials.
- [Kubernetes API health endpoints](https://v1-37.docs.kubernetes.io/docs/reference/using-api/health-checks/) and [`healthz.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/server/healthz/healthz.go) — `/livez`, `/readyz`, `/healthz` deprecated since v1.16, `verbose`, `exclude`, and exact output format. <!-- exam-version-literal: historical 1.16 -->
- [`storage_core.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/rest/storage_core.go), [`lifecycle.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/lifecycle.go), and [`deprecation.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/endpoints/deprecation/deprecation.go) (`v1.37.0`) — `ComponentStatus` deprecated since v1.19 and its fixed `127.0.0.1` probes; `v1 Endpoints` deprecated since v1.33. <!-- exam-version-literal: historical 1.19 1.33 -->
- [Create static Pods](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/static-pod/), [kubeadm manual certificate renewal](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-certs/#manual-certificate-renewal), [`file.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/config/file.go), [`file_linux.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/config/file_linux.go), [`defaults.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go), and [`mirror_client.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/pod/mirror_client.go) (`v1.37.0`) — `staticPodPath`, `fileCheckFrequency` (`20s`), dot-file rule, mirror Pods, and manifest restart procedure.
- [kubeadm Implementation Details](https://v1-37.docs.kubernetes.io/docs/reference/setup-tools/kubeadm/implementation-details/), [`kubeadm` constants](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/constants/constants.go), [`manifests.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/controlplane/manifests.go), and [`etcd/local.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/etcd/local.go) (`v1.37.0`) — static Pod manifests in `/etc/kubernetes/manifests/`, default ports (`6443`, `10259`, `10257`, `2379`, `2381`), probes, `DefaultEtcdVersion = "3.7.0-0"`, `--leader-elect=true`, and `--controllers=*,bootstrapsigner,tokencleaner`.
- [`kube-apiserver` reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/), [PKI Certificates and Requirements](https://v1-37.docs.kubernetes.io/docs/setup/best-practices/certificates/), [Operating etcd clusters for Kubernetes](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/), [Encrypting Confidential Data at Rest](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/encrypt-data/), [`default_storage_factory_builder.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubeapiserver/default_storage_factory_builder.go), and [`options.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controlplane/apiserver/options/options.go) (`v1.37.0`) — `--etcd-prefix` (`/registry`), `healthcheck-client` certificates, `etcdctl` vs `etcdutl`, protobuf storage, special resource prefixes (`services/specs`, `services/endpoints`, `minions`, `controllers`, `ingress`), and unencrypted Secrets default.
- [etcd v3.7 FAQ](https://etcd.io/docs/v3.7/faq/#why-an-odd-number-of-cluster-members), [etcd v3.4 changelog](https://github.com/etcd-io/etcd/blob/main/CHANGELOG/CHANGELOG-3.4.md), [`etcdctl/main.go`](https://github.com/etcd-io/etcd/blob/v3.7.0/etcdctl/main.go), [`etcdctl/ctlv3/command/util.go`](https://github.com/etcd-io/etcd/blob/v3.7.0/etcdctl/ctlv3/command/util.go#L36-L45), [`pkg/flags/flag.go`](https://github.com/etcd-io/etcd/blob/v3.7.0/pkg/flags/flag.go), and [`health.go`](https://github.com/etcd-io/etcd/blob/v3.7.0/server/etcdserver/api/etcdhttp/health.go) (`v3.7.0`) — Raft quorum and odd cluster sizes, v3 default, simple-output trailing newline, `ETCDCTL_API=3` warning, and `/readyz`.
- [Kubernetes Scheduler](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/), [Scheduling Framework](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/), [`kube-scheduler` reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-scheduler/), [`taint_toleration.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/tainttoleration/taint_toleration.go), [`node_affinity.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/nodeaffinity/node_affinity.go), and [`cmd/kube-scheduler/app/options/options.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-scheduler/app/options/options.go) (`v1.37.0`) — filtering, scoring, exact failure messages, and `ReleaseOnCancel: true`.
- [Leases](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/leases/), [Coordinated Leader Election](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/coordinated-leader-election/), [`leaderelection.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/client-go/tools/leaderelection/leaderelection.go), [`resourcelock/interface.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/client-go/tools/leaderelection/resourcelock/interface.go), and [`apiserver/pkg/features/kube_features.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/apiserver/pkg/features/kube_features.go) (`v1.37.0`) — Leases, renewal checks, removed lock types, and `CoordinatedLeaderElection` beta/disabled default.
- [Controllers](https://v1-37.docs.kubernetes.io/docs/concepts/architecture/controller/), [`kube-controller-manager` reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-controller-manager/), [`controller_names.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-controller-manager/names/controller_names.go), and [`pkg/features/kube_features.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go) (`v1.37.0`) — 49 built-in controllers, `50s` `--node-monitor-grace-period`, and `SeparateTaintEvictionController` GA since v1.34. <!-- exam-version-literal: historical 1.34 -->
- [Taints and Tolerations](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/#taint-based-evictions), [Force Delete StatefulSet Pods](https://v1-37.docs.kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/), [Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/), [ReplicaSet](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/replicaset/), [Namespaces Walkthrough](https://v1-37.docs.kubernetes.io/docs/tasks/administer-cluster/namespaces/), [Node Status](https://v1-37.docs.kubernetes.io/docs/reference/node/node-status/#condition), and [Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/) — taint eviction, workload reconciliation, namespace deletion, and status conditions.
- [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/), [Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#endpoints), [Virtual IPs and Service Proxies](https://v1-37.docs.kubernetes.io/docs/reference/networking/virtual-ips/), [`server_linux.go` (`v1.37.0`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kube-proxy/app/server_linux.go), [Container Runtimes](https://v1-37.docs.kubernetes.io/docs/setup/production-environment/container-runtimes/), and [Network Plugins](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/) — `EndpointSlice`, `v1 Endpoints` deprecation, `kube-proxy` `iptables` default vs `nftables`, and container runtime CNI loading.
- [Kubernetes API Concepts](https://v1-37.docs.kubernetes.io/docs/reference/using-api/api-concepts/), [Deployment v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/workload-resources/deployment-v1/#DeploymentStatus), [ReplicaSet v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/workload-resources/replica-set-v1/#ReplicaSetStatus), and [Owners and Dependents](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/owners-dependents/) — watch cache most-recent reads, `status.observedGeneration`, and `ownerReferences`.
- [Debugging Kubernetes nodes with crictl](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/crictl/) and [Version Skew Policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl) — `crictl` commands and `kubectl` ±1 minor skew.
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), [base Dockerfile](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/base/Dockerfile), and [`kubeadminit/init.go`](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/create/actions/kubeadminit/init.go) — pinned `kindest/node:v1.37.0` digest, `containerd` `v2.3.4`, and single-node taint removal.
- [Kubernetes 1.38 changelog](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md) — `SeparateTaintEvictionController` gate removal (line 230) and default etcd `v3.7.3` (line 779). <!-- exam-version-literal: example 1.38 -->
- [CNCF CKA Certification](https://www.cncf.io/training/certification/cka/) — CKA exam and Cluster Architecture, Installation and Configuration domain.

## Next Module

[Module 1.2: Extension Interfaces (CNI, CSI, CRI)](../module-1.2-extension-interfaces/) - How Kubernetes plugs in networking, storage, and container runtimes.
