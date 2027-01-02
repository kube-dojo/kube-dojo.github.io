---
citations_verified: true
title: "Module 5.1: Troubleshooting Methodology"
revision_pending: false
slug: k8s/cka/part5-troubleshooting/module-5.1-methodology
sidebar:
  order: 2
lab:
  id: cka-5.1-methodology
  url: https://killercoda.com/kubedojo/scenario/cka-5.1-methodology
  duration: "50-65 min"
  difficulty: intermediate
  environment: kubernetes
---

> **Complexity**: `[MEDIUM]` — Foundation for CKA troubleshooting tasks and production incident response
>
> **Time to Complete**: 50–65 minutes
>
> **Prerequisites**: Parts 1–4 completed (cluster architecture, workloads, networking, storage, and basic `kubectl` fluency)
>
> **Exam environment**: Kubernetes {{exam-version cka}}

---

## Learning Outcomes

By the end of this module, you will be able to:

- **Apply** a systematic troubleshooting loop that moves from symptom capture to hypothesis testing, repair, and validation without random changes.
- **Distinguish** configuration defects in a supplied workload spec from symptoms actually reported by the cluster.
- **Evaluate** pod descriptions, Events, previous container logs, termination status, Service selectors, EndpointSlices, and node capacity to choose the next workload investigation step.
- **Validate** a repaired workload through its Service and explain an observed container exit or scheduling refusal using cluster evidence.
- **Design** a short exam-time troubleshooting plan that protects time, preserves evidence, and proves the fix before moving to the next task.

---

## Why This Module Matters

Mira is on call when a payment-service rollout stalls. The dashboard shows a rising error rate, the Deployment is not progressing, and three teammates suggest different fixes in chat. One wants to delete the failing pods, another wants to roll back immediately, and a third blames DNS because DNS broke last month. If Mira follows the loudest guess, she can erase the evidence, widen the outage, and still not know what failed.

Kubernetes troubleshooting rewards disciplined curiosity more than memorized commands. Because controllers continuously reconcile **desired state** (what you declared in API objects) into **actual state** (what runs on nodes), failures leave a trail across layers: scheduler Events, kubelet Events, container logs, EndpointSlices, node conditions, controller status, and object specs ([Kubernetes Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/)). Your job is to read those clues in order, form one small testable hypothesis at a time, and change only what the evidence supports.

On the CKA exam, [Troubleshooting accounts for 30% of the 2-hour performance-based exam](https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/). In production, the first five minutes of an incident often decide whether a team narrows the cause cleanly or burns an hour chasing guesses.

> **The Emergency Room Analogy**
>
> An emergency-room physician does not start with surgery because a patient says "it hurts." They observe symptoms, check vital signs, run targeted tests, isolate the failing system, and only then treat. Kubernetes troubleshooting follows the same order: observe the symptom, gather low-risk evidence, isolate the failing layer, and make the smallest fix that resolves the confirmed cause.

Before inspecting any cluster, confirm your local `kubectl` client is installed. Under the [Kubernetes Version Skew Policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl), `kubectl` is supported within one minor version (older or newer) of `kube-apiserver` — for example, Kubernetes 1.37 supports `kubectl` 1.36, 1.37, and 1.38. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

```bash
kubectl version --client
```

Throughout Parts 1–6, command blocks use `UPPERCASE` placeholders (`POD_NAME`, `NAMESPACE`, `SERVICE_NAME`) to show general syntax. At the end of the module, the [Hands-On Exercise](#hands-on-exercise) gives you a self-contained disposable `kind` cluster where you run plain `kubectl` commands end to end.

---

## Part 1: The Five-Step Troubleshooting Loop

The most expensive troubleshooting mistakes are thinking mistakes, not typing mistakes. Knowing twenty `kubectl` flags without a method leads to bouncing between logs, YAML, and restarts without knowing which clue rules out which cause. Decide which two hypotheses a command will separate before you run it.

This module builds on a five-step loop: **observe**, **isolate**, **inspect**, **repair**, and **validate**.

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                         TROUBLESHOOTING FRAMEWORK                            │
│                                                                              │
│  ┌──────────────┐   ┌──────────────┐   ┌──────────────┐   ┌──────────────┐  │
│  │ 1. OBSERVE   │──▶│ 2. ISOLATE   │──▶│ 3. INSPECT   │──▶│ 4. REPAIR    │  │
│  │ symptom and  │   │ failing      │   │ evidence and │   │ smallest     │  │
│  │ blast radius │   │ layer        │   │ test cause   │   │ confirmed fix│  │
│  └──────────────┘   └──────────────┘   └──────────────┘   └──────────────┘  │
│                                                                      │       │
│                                                                      ▼       │
│                                                            ┌──────────────┐  │
│                                                            │ 5. VALIDATE  │  │
│                                                            │ workload and │  │
│                                                            │ user path    │  │
│                                                            └──────────────┘  │
└──────────────────────────────────────────────────────────────────────────────┘
```

1. **Observe** the symptom and blast radius without changing cluster state.
2. **Isolate** the layer where the failure first appears (cluster, node, pod, container, or application).
3. **Inspect** the highest-value evidence at that layer to confirm one cause.
4. **Repair** the smallest confirmed defect.
5. **Validate** the workload from the caller's path, not just from a single `Running` pod line.

Stopping after step 4 is a classic trap: a pod can show `Running` while its Service has no ready endpoints or the application still returns errors.

### 1.1 Observe Without Changing State

Make your first pass broad, fast, and read-only. You want to know whether the fault affects one namespace, one workload, one node, or the whole cluster. Skip `delete`, `edit`, and `rollout restart` during this pass because mutating objects erases diagnostic clues.

```bash
kubectl get nodes -o wide
kubectl get pods -A -o wide
kubectl events -A | tail -n 30
kubectl -n kube-system get pods -o wide
```

Prefer [`kubectl events`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_events/) (stable since Kubernetes 1.28) over `kubectl get events --sort-by='.lastTimestamp'`. <!-- exam-version-literal: historical 1.28 --> Newer events emitted through `events.k8s.io/v1` populate `eventTime` (and `series.lastObservedTime`) while leaving `lastTimestamp` empty, so sorting by `.lastTimestamp` can push recent events to the top where `tail` drops them. `kubectl events` orders by each event's most recent observation (`series.lastObservedTime`, then `lastTimestamp`, then `eventTime`, in [`events.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/events/events.go)).

Read the initial map by scope:

| Observation | What It Suggests | Safer Next Step |
|---|---|---|
| One new pod shows `ImagePullBackOff` | Image name, tag, registry reachability, or `imagePullSecrets` | `kubectl describe pod POD_NAME -n NAMESPACE` |
| Many pods stay `Pending` across namespaces | Node capacity, taints, scheduler, or node availability | `kubectl describe pod POD_NAME -n NAMESPACE` and `kubectl describe node NODE_NAME` |
| Many pods on one node show `Unknown` | Kubelet, container runtime, or node network failure | `kubectl describe node NODE_NAME` before touching workloads |
| Service returns connection refused or times out | Missing or unready endpoints, wrong `targetPort`, or app listener | `kubectl describe endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME` |
| `kubectl` is slow or times out | API server, etcd, or control-plane network path | [`kubectl get --raw='/readyz?verbose'`](https://v1-37.docs.kubernetes.io/docs/reference/using-api/health-checks/) if the API responds |

State the symptom precisely. "The app is down" cannot be tested. "Requests to `checkout.prod.svc.cluster.local:8080` time out from the frontend pod, while direct requests to a backend pod IP succeed" separates Service routing from application health immediately.

> **Pause and predict:** A teammate suggests deleting a crashing Deployment pod so Kubernetes creates a clean replacement. What diagnostic evidence does deleting that pod destroy, and what read-only command should you run first for a pod in `CrashLoopBackOff` versus a selector-based Service receiving no traffic?

<details>
<summary>Answer</summary>

Deleting a controller-managed pod destroys that Pod's restart history and previous container logs on the node (unless an external log shipper already collected them), and the replacement pod hits the same defect. For `CrashLoopBackOff`, start with `kubectl describe pod POD_NAME -n NAMESPACE` to see whether the failure came from an application exit, a probe kill, or missing configuration. For a selector-based Service receiving no traffic, start with `kubectl describe endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME` to check whether backend addresses exist and whether their `Ready` condition is `true`. (The older v1 `Endpoints` API was deprecated in Kubernetes 1.33 and emits a warning; see [Service: Endpoints](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#endpoints).) <!-- exam-version-literal: historical 1.33 -->

</details>

### 1.2 Confirm Context and Namespace

Evidence only helps if it comes from the intended cluster and namespace. A **kubeconfig context** pairs a cluster, a user credential, and an optional default namespace ([Configure Access to Multiple Clusters](https://v1-37.docs.kubernetes.io/docs/tasks/access-application-cluster/configure-access-multiple-clusters/)). On the CKA, every task names the context and namespace to use; inspecting the wrong context or omitting `-n` is one of the fastest ways to chase a ghost.

```bash
kubectl config current-context
kubectl config view --minify -o jsonpath='{..namespace}{"\n"}'
kubectl get pods -n NAMESPACE -o wide
```

An empty line from the second command means the active context defaults to `default`. Pass `-n NAMESPACE` explicitly so your commands stay unambiguous.

### 1.3 Isolate by Layer

Failures frequently cross object boundaries, so the object showing the symptom is often not the object carrying the defect. A valid Service can match zero pods. A healthy pod can be blocked by a NetworkPolicy. A Deployment rollout can stall because its pod template references a missing Secret.

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                              ISOLATION LAYERS                                │
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────────┐  │
│  │ CLUSTER: API server, scheduler, controller manager, etcd, admission     │  │
│  │  ┌──────────────────────────────────────────────────────────────────┐  │  │
│  │  │ NODE: kubelet, container runtime, CNI, kube-proxy, local pressure │  │  │
│  │  │  ┌────────────────────────────────────────────────────────────┐  │  │  │
│  │  │  │ POD: scheduling, volumes, image pulls, probes, conditions   │  │  │  │
│  │  │  │  ┌──────────────────────────────────────────────────────┐  │  │  │  │
│  │  │  │  │ CONTAINER: process, command, env, filesystem, limits  │  │  │  │  │
│  │  │  │  │  ┌────────────────────────────────────────────────┐  │  │  │  │  │
│  │  │  │  │  │ APPLICATION: config, dependency, protocol, bug  │  │  │  │  │  │
│  │  │  │  │  └────────────────────────────────────────────────┘  │  │  │  │  │
│  │  │  │  └──────────────────────────────────────────────────────┘  │  │  │  │
│  │  │  └────────────────────────────────────────────────────────────┘  │  │  │
│  │  └──────────────────────────────────────────────────────────────────┘  │  │
│  └────────────────────────────────────────────────────────────────────────┘  │
│                                                                              │
│  Start with the widest observed symptom, then drill down where evidence      │
│  points. Skip application logs for a pod that has never been scheduled.      │
└──────────────────────────────────────────────────────────────────────────────┘
```

| Failure Layer | Typical Evidence | First Read-Only Commands |
|---|---|---|
| Application | Process exits, HTTP errors, bad config values, broken dependencies | `kubectl logs`, read-only checks via `kubectl exec` |
| Container | Bad command, missing binary, wrong env var, `OOMKilled` | `kubectl describe pod`, `kubectl logs --previous`, JSONPath status |
| Pod | Image pull failure, volume mount error, probe failure, missing ConfigMap/Secret | `kubectl describe pod`, `kubectl get pod -o yaml` |
| Service | Empty EndpointSlices, wrong selector, wrong `targetPort`, endpoints not ready | `kubectl get svc -o yaml`, `kubectl describe endpointslices`, pod labels |
| Node | Node `NotReady`, pressure conditions, kubelet or runtime errors | `kubectl describe node`, host `journalctl -u kubelet` or [Node Log Query](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/system-logs/#log-query) |
| Cluster | API timeouts, pods never scheduling, controllers not reconciling | `kubectl get --raw='/readyz?verbose'`, `kube-system` pod logs |

### 1.4 Follow the Pod Lifecycle

A Pod starts in a fixed sequence, so read evidence in that same order ([Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)). First check whether the API server accepted the object. Next check whether the scheduler assigned it to a node. Then check whether the **kubelet** mounted volumes, created the **pod sandbox** through the **CNI** (Container Network Interface) plugin, and pulled container images. Only after a container starts do application logs and readiness probes become the primary clue.

```text
POD LIFECYCLE DIAGNOSTIC ORDER (read evidence top to bottom)

  Stage                            Typical evidence when it fails
  1. API accepted the object   ->  apply/create error, admission or quota rejection
  2. Scheduled to a node       ->  FailedScheduling event, PodScheduled=False
  3. Volumes mounted & sandbox ->  FailedMount / FailedAttachVolume, missing PVC,
     + network + dynamic           ConfigMap, or Secret; PodReadyToStartContainers=False
     resources prepared            (inspect .status.conditions for its message)
  4. Images pulled             ->  ErrImagePull, ImagePullBackOff
  5. Containers start, stay up ->  CreateContainerConfigError, CrashLoopBackOff,
                                   exit codes and Reason in Last State
  6. Ready for Service traffic ->  Ready=False, readiness probe Unhealthy events

  A Running pod can still have Ready=False; Service proxies normally route new
  traffic only to ready endpoints (with a serving-and-terminating fallback during
  draining, unless publishNotReadyAddresses: true is set).
```

The [`PodReadyToStartContainers` condition](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-conditions) turns `True` once the kubelet has created the Pod sandbox, configured networking, mounted storage volumes, and allocated any requested Dynamic Resource Allocation (DRA) resources. Since Kubernetes 1.36, kubelet sets this condition right after sandbox creation rather than waiting for image pulls ([CHANGELOG-1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md), `#134660`). In Kubernetes 1.37 it graduated to GA (`#140488`) and gained a diagnostic `message` when `status` is `False` (`#135300`), such as `pod sandbox has no IP address` or `no pod sandbox exists` ([CHANGELOG-1.37](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md)). <!-- exam-version-literal: historical 1.36 1.37 -->

One `kubectl` quirk matters here: `kubectl describe pod` prints only `Type` and `Status` under `Conditions:` (verified in `v1.37.0` [`describe.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/describe/describe.go)), hiding each condition's `reason` and `message`. When a pod is stuck in `ContainerCreating` with `PodReadyToStartContainers` set to `False`, read its message directly from `.status.conditions`:

```bash
kubectl get pod POD_NAME -n NAMESPACE -o jsonpath='{.status.conditions[?(@.type=="PodReadyToStartContainers")]}{"\n"}'
```

### 1.5 Repair One Confirmed Cause, Then Validate the Caller Path

Make the smallest change that fixes the confirmed defect, and change one thing at a time so cause and effect stay clear. Suppose `kubectl describe` on a stalled `web` Deployment reveals three separate faults: a typo in the container image (`nginx:latestt`), a missing [ConfigMap](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#using-configmaps-as-environment-variables) (`app-config`), and a Service selector (`app: api`) that misses pods labeled `app: web`. Each fault has a small, surgical repair:

```bash
kubectl -n NAMESPACE create configmap app-config --from-literal=MODE=production
kubectl -n NAMESPACE set image deployment/web app=nginx:1.27
kubectl -n NAMESPACE rollout status deployment/web --timeout=90s
kubectl -n NAMESPACE patch service web --type=merge -p '{"spec":{"selector":{"app":"web"}}}'
```

Then validate from the caller's path — not just by glancing at `kubectl get pods`. Match the validation check to the original symptom: confirm rollout convergence with [`kubectl rollout status`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_status/), confirm ready backends in `describe endpointslices`, and send a real request through the Service name and port from an in-cluster pod:

```bash
kubectl -n NAMESPACE rollout status deployment/DEPLOYMENT_NAME --timeout=90s
kubectl -n NAMESPACE describe endpointslices -l kubernetes.io/service-name=SERVICE_NAME
kubectl -n NAMESPACE exec deploy/CLIENT_DEPLOYMENT -- wget -T 5 -qO- http://SERVICE_NAME:PORT/healthz
```

Also check that your repair did not introduce a second defect: loosening a Service selector too broadly can send traffic to unrelated pods, and restarting a pod whose readiness probe still fails leaves its EndpointSlice entry marked `Ready: false`.

---

## Part 2: The Kubernetes Component Map

A component map turns symptoms into search directions. Knowing which component owns each stage ([Kubernetes Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/)) keeps you from reading CoreDNS logs for an unscheduled pod or reading application logs for a Service selector mismatch.

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                            COMPONENT FAILURE MAP                             │
│                                                                              │
│  SYMPTOM OR OBSERVATION                 CHECK THESE COMPONENTS FIRST          │
│  ─────────────────────────────────────────────────────────────────────────   │
│                                                                              │
│  Pods not scheduling                  → kube-scheduler, node resources        │
│  Pods stuck Pending                   → scheduler, taints, affinity, quotas   │
│  Pods stuck ContainerCreating         → kubelet, volumes, sandbox/CNI, image  │
│  Pods CrashLoopBackOff                → container process, probes, app config │
│  Pods Running but Ready=False         → readiness probe, app listener, deps   │
│  Pods cannot communicate              → CNI, NetworkPolicy, DNS, routes       │
│  Services have no endpoints           → selector, pod labels, namespace       │
│  Endpoints listed but Ready=false     → readiness probe, app listener         │
│  Services route to wrong pods         → selector too broad or stale labels    │
│  kubectl times out                    → API server, etcd, control plane path  │
│  Node NotReady                        → kubelet, runtime, network, pressure   │
│  Persistent volume issues             → PVC, PV, StorageClass, CSI driver     │
│                                                                              │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 2.1 Control Plane Components

[Control plane components make global decisions about the cluster and respond to cluster events](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/#control-plane-components). When `kube-apiserver` is down, `kubectl` fails. When `kube-scheduler` is down, existing pods keep running while new pods stay unscheduled. When `kube-controller-manager` stops, Deployments, ReplicaSets, Jobs, EndpointSlices, and node status stop reconciling.

| Component | What It Owns | Failure Shape | First Read-Only Evidence |
|---|---|---|---|
| `kube-apiserver` | API, authn/authz, admission, object writes | `kubectl` timeouts or write errors | `kubectl get --raw='/readyz?verbose'` |
| `etcd` | Durable key-value cluster store | API errors, failed writes, instability | `kube-apiserver` logs and `/readyz?verbose` |
| `kube-scheduler` | Assigning unscheduled pods to nodes | New pods stay `Pending` with no node | `kubectl describe pod` and scheduler logs |
| `kube-controller-manager` | Built-in controllers (Deployments, ReplicaSets, Jobs, EndpointSlices, Nodes) | Desired state stops converging | `kube-system` controller-manager logs |
| `cloud-controller-manager` | Cloud load balancers, node lifecycle, routes | `LoadBalancer` stays pending | Cloud-controller logs and Service Events |

A shared control-plane fault can look like a single-app issue at first. If one Deployment hits `ProgressDeadlineExceeded`, check whether new pods in other namespaces are also failing to schedule or reconcile before blaming that application.

### 2.2 Node Components

Node-level failures affect pods on one node or block kubelet startup tasks. [On each node, `kubelet` runs Pods and reports status, the container runtime pulls images and runs containers, and `kube-proxy` (optional) maintains Service network rules](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/#node-components). A **CNI** [network plugin](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/) wires pod networking (and can replace `kube-proxy`). For persistent storage, **CSI** (Container Storage Interface) controller plugins attach volumes while CSI node plugins scan, stage, and mount them on the node ([Storage Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/)).

| Component | What It Owns | Failure Shape | First Read-Only Evidence |
|---|---|---|---|
| `kubelet` | Pod lifecycle on a node, probes, volume setup, status | Node `NotReady`, pods stuck creating, probe Events | `kubectl describe node NODE_NAME` and kubelet logs |
| Container runtime (`containerd`) | Image pulls, sandboxes, container execution | `ImagePullBackOff`, start errors, runtime Events | Pod Events and runtime service status on the node |
| CNI plugin | Pod network interfaces, IP allocation, pod-to-pod routing | `PodReadyToStartContainers=False` (`pod sandbox has no IP address`), pod traffic fails | Pod `.status.conditions`, kubelet Events, CNI pod logs |
| `kube-proxy` or Service dataplane | Service virtual IP (`ClusterIP`/`NodePort`) rules | Service VIP fails while direct pod IP works | EndpointSlices, dataplane logs, in-pod Service checks |
| CSI controller & node plugins | Controller attaches volumes; node plugin stages and mounts | Attach timeout (controller) or `FailedMount` (node) | Pod Events, PVC/PV/VolumeAttachment, CSI pod logs |

Ask one discriminating question early: **Does the same pod template fail across nodes, or only on one node?** Failures confined to one node point to node health or local node components; failures that follow the workload across nodes point to the pod spec or shared dependencies.

### 2.3 Workload Controllers

Deployments, ReplicaSets, StatefulSets, DaemonSets, and Jobs each record status conditions and Events that separate single-pod churn from workload-wide failure. If one pod crashed while the ReplicaSet already brought a healthy replacement to `Ready`, the workload is recovering; if the Deployment reports `ProgressDeadlineExceeded`, the rollout is stuck.

```bash
kubectl describe deployment DEPLOYMENT_NAME -n NAMESPACE
kubectl rollout status deployment/DEPLOYMENT_NAME -n NAMESPACE --timeout=90s
kubectl get rs -n NAMESPACE -l app=APP_LABEL -o wide
kubectl describe job JOB_NAME -n NAMESPACE
```

> **Pause and predict:** A ClusterIP Service named `checkout` resolves in DNS to its ClusterIP and its backend pods are `Running`, yet requests hang and `kubectl get endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME` shows `<unset>` under `ENDPOINTS`. Why is that empty EndpointSlice stronger evidence than reading CoreDNS logs?

<details>
<summary>Answer</summary>

For a ClusterIP Service, DNS lookup proves only that CoreDNS resolves the name to the Service virtual IP (headless and `ExternalName` Services resolve differently, to pod IPs or a CNAME). DNS does not verify that backend pods are selected or ready. The EndpointSlice controller includes eligible non-terminal Pods matching the Service selector that have an IP in a Service-supported address family and an existing Node object (when `publishNotReadyAddresses` is `false`), and records each endpoint's `ready`, `serving`, and `terminating` conditions ([EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/), `v1.37.0` [`reconciler.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/reconciler.go)). Empty endpoints point to a selector mismatch, wrong namespace, terminal pods, IP-family mismatch, or missing Node — not CoreDNS.

</details>

---

## Part 3: The Diagnostic Command Ladder

Climb the ladder in order and stop as soon as the evidence confirms the failing layer. Most CKA workload tasks are solved on the first four rungs (`get`, `describe`, `get -o yaml/jsonpath`, and `logs`). Move to node or control-plane checks only when earlier rungs point there.

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                              COMMAND LADDER                                  │
│                                                                              │
│  1. OVERVIEW       kubectl get pods -A        What is affected and where?     │
│  2. EVENTS         describe / kubectl events  What did Kubernetes report?     │
│  3. STATUS         get -o yaml / jsonpath     What state does the API store?  │
│  4. LOGS           kubectl logs --previous    What did the process write?     │
│  5. IN-POD TEST    kubectl exec               What happens from inside path?  │
│  6. NODE TEST      node log query / host logs Is the local agent healthy?     │
│  7. CONTROL PLANE  readyz / kube-system logs  Are shared components healthy?  │
│                                                                              │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 3.1 Overview and `describe` Before Logs

[`kubectl describe`](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/) is usually your best second command because it pulls placement, container state, last termination state, restart count, volumes, probes, conditions, and Events into one view. Container logs explain a process that ran; they cannot explain why a pod never scheduled or failed to mount a ConfigMap.

```bash
kubectl describe pod POD_NAME -n NAMESPACE
kubectl describe node NODE_NAME
kubectl describe pvc CLAIM_NAME -n NAMESPACE
```

Since Kubernetes 1.36, [`kubectl describe`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_describe/) defaults `--show-events=true` only when matching a **single** object and `--show-events=false` for **multiple objects or prefix matching** ([CHANGELOG-1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md), `#137145`). <!-- exam-version-literal: historical 1.36 --> Describe one named object, or pass `--show-events=true` when describing a selector match.

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                         DESCRIBE OUTPUT SECTIONS                             │
│                                                                              │
│  SECTION              WHAT TO LOOK FOR                                        │
│  ─────────────────────────────────────────────────────────────────────────   │
│                                                                              │
│  Name / Namespace      Confirm you are inspecting the intended object         │
│  Node                  Whether the pod scheduled and where it landed          │
│  Status                Current phase (not the full readiness story)           │
│  IP / Controlled By    Pod IP and owning controller                           │
│  Containers            State, Ready, Restart Count, Last State, image, probes │
│  Conditions            Type and Status only (use get -o jsonpath/yaml for     │
│                        Reason and Message on Pod conditions)                  │
│  Volumes               ConfigMaps, Secrets, PVCs, projected service account   │
│  QoS Class             Guaranteed, Burstable, or BestEffort                   │
│  Events                Scheduler, kubelet, mount, image, probe warnings       │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 3.2 Logs, Previous Logs, and Multi-Container Pods

Containers write logs to stdout and stderr ([Logging Architecture](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/)). When a restarted container is running again, plain `kubectl logs` shows only the newest instance. Pass `--previous` (`-p`) to read the last terminated container recorded in `lastState.terminated` ([`kubectl logs`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/)).

```bash
kubectl logs POD_NAME -n NAMESPACE
kubectl logs POD_NAME -n NAMESPACE --previous
kubectl logs POD_NAME -n NAMESPACE -c CONTAINER_NAME
kubectl logs deployment/DEPLOYMENT_NAME -n NAMESPACE --all-pods=true --tail=100
```

Watch two traps on real clusters (verified in `v1.37.0` [`logsforobject.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/logsforobject.go) and [`podcmd.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/util/podcmd/podcmd.go)):

1. **Multi-container pods:** Without `-c`, `kubectl logs` first checks the `kubectl.kubernetes.io/default-container` annotation (which may name any container, including an init container or native sidecar, with no stderr notice). Otherwise it defaults to the first entry in `spec.containers` and prints `Defaulted container "..." out of: ...` when other containers exist. Always pass `-c CONTAINER_NAME` or `--all-containers=true --prefix=true` so you do not mistake healthy sidecar logs for application logs.
2. **Multi-replica Deployments:** `kubectl logs deployment/DEPLOYMENT_NAME` reads only **one** selected pod unless you add `--all-pods=true`.

Since Kubernetes 1.36, passing a nonexistent `-c` name lists all valid container names (`#136973`), and `kubectl logs -f` waits while a container is in `ContainerCreating` or `PodInitializing` instead of failing immediately (`#136411`, [CHANGELOG-1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md)). <!-- exam-version-literal: historical 1.36 -->

### 3.3 YAML, JSONPath, and Events

When `describe` omits exact fields (such as Pod condition messages, exact selector keys, or specific container statuses), query the API object directly:

```bash
kubectl get pod POD_NAME -n NAMESPACE -o yaml
kubectl get pod POD_NAME -n NAMESPACE -o jsonpath='{.spec.containers[*].name}{"\n"}'
kubectl get pod POD_NAME -n NAMESPACE -o jsonpath='{.status.containerStatuses[?(@.name=="CONTAINER_NAME")].lastState.terminated.exitCode}{"\n"}'
```

Filtering `containerStatuses` by container name avoids assuming `containerStatuses[0]` matches `spec.containers[0]` in a multi-container pod.

For time-ordered signals on one object or namespace, use `kubectl events`:

```bash
kubectl events -n NAMESPACE --for pod/POD_NAME
kubectl events -A --types=Warning
```

Events are short-lived: `kube-apiserver` retains them for one hour by default (`--event-ttl=1h0m0s`, [kube-apiserver reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/)). An empty event list does not prove nothing failed an hour ago — fall back to object status, logs, and external observability.

### 3.4 In-Pod Checks and `kubectl debug`

Test cluster DNS, `ClusterIP` routing, and NetworkPolicy from a pod inside the target namespace; testing from your workstation bypasses all three.

When a container image ships without a shell or network tools, [`kubectl debug`](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/#ephemeral-container) attaches a temporary **ephemeral container** (defaulting to `--profile=general` since Kubernetes 1.36; [CHANGELOG-1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md), `#135874`). <!-- exam-version-literal: historical 1.36 --> Note that [`kubectl debug`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_debug/) has **no `--dry-run` flag** and permanently appends an ephemeral container to a live Pod's spec (exiting the shell does not remove it). Pass `--copy-to COPY_POD_NAME` when you do not want to modify the live Pod:

```bash
kubectl debug -it POD_NAME -n NAMESPACE --image=busybox:1.36 --copy-to=COPY_POD_NAME --target=CONTAINER_NAME
```

### 3.5 Node and Control Plane Checks

Move below the pod spec when a node is `NotReady`, many unrelated pods fail on one node, or runtime/sandbox errors repeat. [On kubeadm clusters, control-plane components typically run as static pods in `kube-system` from `/etc/kubernetes/manifests`, while `kubelet` runs as a host service](https://v1-37.docs.kubernetes.io/docs/reference/setup-tools/kubeadm/implementation-details/) ([Troubleshooting Clusters](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/)).

```bash
kubectl describe node NODE_NAME
kubectl get pods -A -o wide --field-selector spec.nodeName=NODE_NAME
kubectl -n kube-system get pods -o wide
ssh NODE_NAME "systemctl status kubelet containerd --no-pager"
ssh NODE_NAME "journalctl -u kubelet --no-pager -n 100"
```

Where SSH is unavailable, the [Node Log Query API](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/system-logs/#log-query) (GA since Kubernetes 1.36; [CHANGELOG-1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md), `#137544`) fetches node service logs through `kubectl get --raw "/api/v1/nodes/NODE_NAME/proxy/logs/?query=kubelet"`. <!-- exam-version-literal: historical 1.36 --> It is disabled by default (`enableSystemLogQuery: false` in `KubeletConfiguration`), requires kubelet log handlers enabled, and requires RBAC (`nodes/proxy` for the API proxy route and `nodes/log` on kubelet). Module 5.7 covers Node Log Query in depth.

---

## Part 4: Reading Pod Status, Crashes, and Readiness

A Pod's `.status.phase` is a coarse summary, not a health verdict ([Pod Phase](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase)):

```text
POD PHASES (.status.phase)

  Pending    accepted; waiting to be scheduled, or containers still being set up
     |       (volumes, sandbox, image pulls, init containers)
     v
  Running    bound to a node, all containers created; at least one is running,
     |       starting, or restarting. Under restartPolicy: Always, a crashing
     |       container keeps phase=Running while kubectl STATUS shows
     |       Error or CrashLoopBackOff.
     |
     +--> Succeeded  all containers exited 0 and will not restart
     |
     +--> Failed     all containers terminated, at least one non-zero or killed
                     by the system (e.g. eviction), and none set to restart

  Unknown    state could not be obtained, usually lost contact with the node
```

The `STATUS` column in `kubectl get pods` — values like `CrashLoopBackOff`, `ImagePullBackOff`, `CreateContainerConfigError`, `ContainerCreating`, `Evicted`, or `Terminating` — is a computed display summary derived from container states and Pod conditions, not `.status.phase`.

### 4.1 Common Pod States

| Visible `STATUS` | What It Usually Means | First Useful Check | What You Are Proving |
|---|---|---|---|
| `Pending` | Unscheduled, or scheduled and waiting on setup/init containers | `kubectl describe pod` (plus init-container logs if scheduled) | Insufficient capacity, taints, affinity, unbound PVC, or failing [init container](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/init-containers/) (note: [ResourceQuota](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/) rejects at admission before any Pod exists, appearing in create errors or controller `FailedCreate` Events) |
| `ContainerCreating` | Scheduled; kubelet setting up volumes, sandbox, or pulling images | `kubectl describe pod` and `.status.conditions` (`PodReadyToStartContainers`) | Volume mount error, sandbox/CNI failure, slow image pull, or missing ConfigMap/Secret |
| `ImagePullBackOff` | Image pull failed; kubelet is backing off | `kubectl describe pod` | Bad image/tag, missing `imagePullSecrets`, or unreachable registry |
| `CreateContainerConfigError` | Kubelet cannot build container config | `kubectl describe pod` | Missing ConfigMap, Secret, key, or invalid env reference |
| [`CrashLoopBackOff`](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#container-restarts) | Container starts and exits repeatedly | `kubectl describe pod`, then `kubectl logs --previous` | App error, bad command, liveness probe kill, `OOMKilled`, or missing dependency |
| `Running` with `Ready=False` (`0/1`) | Process alive, pod not ready for Service traffic | `kubectl describe pod` (probes and conditions) | Failing readiness probe, wrong port, slow startup, or broken dependency |
| `Evicted` (`phase: Failed`) | Kubelet evicted pod under [node pressure](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#pod-selection-for-kubelet-eviction) | `kubectl describe pod` and `kubectl describe node` | Memory, disk, or PID pressure; usage vs. requests; Pod priority |
| `Unknown` | Control plane lost contact with node | `kubectl describe node` | Stopped kubelet, lost node network, or down node |

### 4.2 `CrashLoopBackOff` and Exit Codes

Under `restartPolicy: Always`, when a container exits, kubelet restarts it with an exponential backoff delay — 10s, 20s, 40s, capped at 300s (5 minutes) — and resets the backoff once the container stays up for 10 minutes ([Container Restarts](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#container-restarts)). Since Kubernetes 1.35, `KubeletCrashLoopBackOffMax` (beta, enabled by default) also lets node administrators lower that cap via `crashLoopBackOff.maxContainerRestartPeriod` between `1s` and `300s`. <!-- exam-version-literal: historical 1.35 -->

When inspecting a crash loop with `kubectl logs --previous`, remember that `--previous` reads the container ID stored in `lastState.terminated`. If the runtime can no longer serve the exited container's log stream, kubelet can print `unable to retrieve container logs for containerd://...` (with exit status `0`, verified in `v1.37.0` [`kubelet_pods.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L1659-L1668)); wait for the next restarted `Running` window and rerun `--previous`. You will practice this live in Task 5 of the Hands-On Exercise.

Combine `Last State` `Reason`, `Exit Code`, Events, and `--previous` logs before choosing a fix. Under POSIX conventions, a process killed by signal `N` reports exit code `128 + N`:

| Exit Code or `Last State` Reason | Likely Meaning | Confirm With | Typical Repair Direction |
|---|---|---|---|
| Exit `1` | Generic application error | `kubectl logs --previous` | Fix command, config, dependency, or code |
| Exit `126` | Command found but not executable | Image permissions and `command` | Fix file mode or entrypoint path |
| Exit `127` | Command or binary not found | Pod `command`/`args` and image | Use the right binary path or image |
| Exit `137` (`128 + 9`, `SIGKILL`) | Forced kill — often `OOMKilled`, **or** container ignored `SIGTERM` past `terminationGracePeriodSeconds` | `Last State` `Reason`, memory limits, node Events | Confirm `Reason: OOMKilled` before changing memory; check graceful shutdown if not OOM |
| Exit `143` (`128 + 15`, `SIGTERM`) | Graceful termination signal | Events, rollout, eviction, shutdown logs | Check rollout, preemption, or shutdown hook |
| `OOMKilled` | Kernel OOM killer terminated container | `kubectl describe pod`, limits, `kubectl top pod --containers` | Check for a memory leak or tight limit before raising limits |
| `Completed` (exit `0`) with `restartPolicy: Always` | Foreground process exited `0`, triggering continuous restarts | `command`/`args` and workload kind | Use a `Job` for one-shot work, or keep the main process in foreground |

Do not reflexively double memory limits on `OOMKilled`. First confirm `OOMKilled` in `kubectl describe pod`, inspect requests and limits in YAML, and (when Metrics Server is installed) check point-in-time usage with `kubectl top pod POD_NAME -n NAMESPACE --containers` — remembering `kubectl top` samples live containers, not the peak at termination.

### 4.3 Running Does Not Mean Ready

A failing readiness probe does **not** delete a Pod's IP from its Service's EndpointSlice. Instead, the address remains listed with `ready: false` (`serving: false`), and Service proxies stop sending new traffic to it — with a graceful-draining fallback to `serving: true` + `terminating: true` endpoints only when every available endpoint is terminating, unless the Service sets `spec.publishNotReadyAddresses: true` ([EndpointSlices: Terminating](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#terminating), [Service v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/)).

`kubectl get endpointslices` prints up to three IP addresses (or `<unset>`) and **hides** the `ready`, `serving`, and `terminating` flags. Always check conditions with `kubectl describe endpointslices` or `-o yaml` before concluding a Service has healthy backends.

---

## Part 5: Service, Network, and Storage Triage

### 5.1 Service Path Debugging

Service debugging separates name resolution, endpoint selection, and port mapping ([Debug Services](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/)).

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                            SERVICE REQUEST PATH                              │
│                                                                              │
│  Client Pod                                                                  │
│     │                                                                        │
│     │ 1. DNS lookup: SERVICE_NAME.NAMESPACE.svc.CLUSTER_DOMAIN               │
│     ▼                                                                        │
│  Service Virtual IP (ClusterIP)                                              │
│     │                                                                        │
│     │ 2. Selector picks pods; EndpointSlices record ready/serving/terminating│
│     ▼                                                                        │
│  Ready EndpointSlice addresses                                               │
│     │                                                                        │
│     │ 3. targetPort maps Service port to container listening port            │
│     ▼                                                                        │
│  Backend Pod container                                                       │
└──────────────────────────────────────────────────────────────────────────────┘
```

Check the Service selector, pod labels, EndpointSlice conditions, and `port` → `targetPort` mapping (if `targetPort` is omitted, Kubernetes defaults it to `port`; [Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)):

```bash
kubectl get svc SERVICE_NAME -n NAMESPACE -o yaml
kubectl get pods -n NAMESPACE --show-labels
kubectl describe endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME
kubectl get svc SERVICE_NAME -n NAMESPACE -o jsonpath='{.spec.ports[*].port}{" -> "}{.spec.ports[*].targetPort}{"\n"}'
```

### 5.2 DNS and NetworkPolicy Triage

Verify cluster DNS from a pod inside the target namespace (replace `CLUSTER_DOMAIN`, which defaults to `cluster.local`, [DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#a-aaaa-records)):

```bash
kubectl exec -n NAMESPACE CLIENT_POD -- nslookup SERVICE_NAME.NAMESPACE.svc.CLUSTER_DOMAIN
kubectl -n kube-system get pods -l k8s-app=kube-dns -o wide
```

If DNS resolves the ClusterIP and EndpointSlices are `Ready: true` on the right `targetPort`, inspect [NetworkPolicies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/) (when enforced by your CNI plugin). Two rules catch most bugs:

- **Default `policyTypes`:** If a NetworkPolicy omits `policyTypes`, Kubernetes always includes `Ingress`, and also includes `Egress` if any `egress` rules exist — so an egress-looking policy without `policyTypes` unexpectedly isolates ingress too.
- **Both sides must allow traffic:** Check egress policies on the source pod **and** ingress policies on the destination pod (policies are additive; traffic from the pod's own node is always allowed for ingress).

```bash
kubectl get networkpolicy -n NAMESPACE
kubectl describe networkpolicy POLICY_NAME -n NAMESPACE
kubectl get namespace NAMESPACE --show-labels
```

### 5.3 Storage Triage

Separate **binding** (control plane matching a PVC to a PV, [Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/)) from **attaching and mounting** (CSI controller attachment and kubelet/CSI node mounting).

```bash
kubectl get pvc -n NAMESPACE
kubectl get pv
kubectl describe pvc CLAIM_NAME -n NAMESPACE
kubectl get storageclass
```

A `Pending` PVC is not always broken: a [StorageClass with `volumeBindingMode: WaitForFirstConsumer`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode) (including `kind`'s default `standard` StorageClass) delays provisioning and binding until the scheduler evaluates a Pod referencing the PVC.

| Storage Symptom | Likely Layer | Inspect First | Typical Repair Direction |
|---|---|---|---|
| PVC stays `Pending` | Binding/provisioning, or `WaitForFirstConsumer` waiting on a Pod | `kubectl describe pvc` and StorageClass `volumeBindingMode` | Fix StorageClass, capacity, access mode, or check consumer Pod scheduling |
| Pod event `FailedMount` | Node mount, missing ConfigMap/Secret, or CSI node plugin | `kubectl describe pod` and kubelet Events | Create missing ConfigMap/Secret in Pod's namespace, or check CSI node pod |
| Attach timeout | CSI controller / cloud volume attachment | PVC, PV, `VolumeAttachment`, CSI controller logs | Check CSI controller health, node attachment limits, or topology |
| StatefulSet stuck waiting on volume | Per-pod PVC from `volumeClaimTemplates` | StatefulSet status and per-pod PVC Events | Inspect the stuck PVC and StorageClass |

---

## Part 6: Exam Strategy and Quick Reference

Under exam time pressure, use a three-pass budget so one stubborn question never consumes the whole clock:

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                      THREE-PASS TROUBLESHOOTING STRATEGY                     │
│                                                                              │
│  PASS 1: Fast evidence and obvious fixes (about 1–3 minutes)                 │
│    - Context/namespace check, image typo, missing ConfigMap/Secret           │
│    - Selector mismatch, wrong targetPort                                     │
│                                                                              │
│  PASS 2: Standard layered debugging (about 4–7 minutes)                      │
│    - Pod lifecycle, rollout status, readiness, EndpointSlices, DNS, policy   │
│    - Resource requests, taints, affinity, PVC binding, probe failures        │
│                                                                              │
│  PASS 3: Deeper node and control-plane checks (only when evidence points)    │
│    - Node NotReady, kubelet/runtime failure, control-plane readiness         │
│    - CSI, CNI, scheduler, or controller-manager failures                     │
│                                                                              │
│  If the first three minutes yield no narrowing clue, flag the task and       │
│  return after banking points from faster questions.                          │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Decision Matrix for the Next Command

| Question You Need Answered | Read-Only Command | If Yes | If No |
|---|---|---|---|
| Is the failure isolated to one namespace? | `kubectl get pods -A -o wide` | Inspect that namespace's workloads | Inspect nodes or shared control-plane services |
| Did the pod schedule to a node? | `kubectl describe pod POD_NAME -n NAMESPACE` | Check volumes, `PodReadyToStartContainers`, init containers, image, container state | Check `FailedScheduling` Events, taints, affinity, capacity (if no Pod exists, check create error or controller `FailedCreate` for `ResourceQuota`) |
| Did the container start and exit? | `kubectl describe pod` and `kubectl logs --previous` | Inspect command, config, probes, `Last State` `Reason`/exit code | Inspect image pull, volume mount, or ConfigMap/Secret refs |
| Is the pod `Ready` for traffic? | `kubectl get pod POD_NAME -n NAMESPACE -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}{"\n"}'` | Check Service EndpointSlices and `targetPort` | Check readiness probe Events and container listener |
| Does the Service have ready backends? | `kubectl describe endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME` | Check `targetPort`, NetworkPolicy, app response | Compare Service selector with pod labels if empty; check pod readiness if `Ready: false` |
| Are failures clustered on one node? | `kubectl get pods -A -o wide` | Inspect `kubectl describe node NODE_NAME` and node logs | Inspect workload spec or shared cluster services |
| Is the API server healthy? | `kubectl get --raw='/readyz?verbose'` | Continue object-level debugging | Inspect control-plane pods and host services |

### Common Mistakes

| Mistake | Why It Misleads You | Better Habit |
|---|---|---|
| Starting with `kubectl logs` on every failing pod | Logs do not exist for unscheduled pods and miss image, volume, and ConfigMap failures | Run `kubectl describe pod` first; read logs once a container has started |
| Deleting a crashing pod before gathering evidence | Destroys restart history and `--previous` logs on the node | Capture `describe` and `logs --previous` before mutating state |
| Treating `Running` or `get endpointslices` IPs as proof of traffic | `Running` ignores readiness probes, and `get endpointslices` hides `Ready: false` | Check `describe endpointslices` and send an in-cluster request |
| Expecting Events from multi-object `describe` or `--sort-by='.lastTimestamp'` | Multi-object/prefix `describe` omits Events by default, and v1 events can lack `lastTimestamp` | Describe one named object (or add `--show-events=true`) and use `kubectl events` |
| Checking CoreDNS before EndpointSlices | ClusterIP DNS resolves even with zero backends | Check Service selector, pod labels, EndpointSlices, and `targetPort` first |
| Applying multiple speculative edits at once | Hides which change fixed (or broke) the workload | Fix one confirmed defect at a time and validate immediately |

---

## Quiz

### Q1: The Rollout That Looks Like an App Crash

A Deployment rollout stalls with new pods in `CrashLoopBackOff`. A teammate suggests running `kubectl logs deployment/DEPLOYMENT_NAME -n NAMESPACE` first. What command should you run first instead, and what decision does it guide?

<details>
<summary>Answer</summary>

Run `kubectl describe pod NEW_POD_NAME -n NAMESPACE` on one failing new pod. It shows in one view whether the pod scheduled, mounted volumes, pulled the image, built container config, and started a process. Only if a container actually started and exited should you follow up with `kubectl logs NEW_POD_NAME -n NAMESPACE --previous` (and remember `kubectl logs deployment/...` reads only one pod unless `--all-pods=true` is passed).

</details>

### Q2: The Empty Service

A client pod resolves a ClusterIP Service name with `nslookup`, yet HTTP requests time out. `kubectl get svc SERVICE_NAME -n NAMESPACE` confirms the Service exists. What read-only checks do you run next, and how do the possible outcomes steer you?

<details>
<summary>Answer</summary>

Run `kubectl describe endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME`, then compare `kubectl get svc SERVICE_NAME -n NAMESPACE -o yaml` against `kubectl get pods -n NAMESPACE --show-labels`. Empty endpoints point to a selector mismatch, wrong namespace, terminal pods, IP-family mismatch, or missing Node — not DNS. Listed addresses with `Ready: false` point to pod readiness probes or the app listener. `Ready: true` endpoints point to `port`/`targetPort` mapping, source-egress or destination-ingress NetworkPolicies, or application errors.

</details>

### Q3: The Pod That Never Had Logs

A pod stays `Pending`, and `kubectl logs POD_NAME -n NAMESPACE` prints nothing (or a waiting-to-start error if already scheduled). Why are container logs the wrong first check, and what should you inspect instead?

<details>
<summary>Answer</summary>

An **unscheduled** `Pending` pod (`spec.nodeName` empty) has not started any container, so `kube-apiserver` returns an empty log location and `kubectl logs` exits `0` with blank output (verified in `v1.37.0` [`strategy.go#L649-L653`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/pod/strategy.go#L649-L653) and [`rest/log.go#L102-L106`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/pod/rest/log.go#L102-L106)). A **scheduled** `Pending` pod may still be in `ContainerCreating` or running a failing init container (whose logs need `-c INIT_CONTAINER_NAME`). Run `kubectl describe pod POD_NAME -n NAMESPACE` first to check scheduling Events (`FailedScheduling`), taints, affinity, unbound PVCs, or init containers. (A `ResourceQuota` rejection happens at admission before any Pod exists, so it appears in the create error or owning controller's `FailedCreate` Events.)

</details>

### Q4: The Node-Specific Failure

Three unrelated workloads stay stuck in `ContainerCreating` whenever they land on one worker node, while running normally on every other node. How do you confirm this is a node issue?

<details>
<summary>Answer</summary>

Confirm the placement pattern with `kubectl get pods -A -o wide --field-selector spec.nodeName=NODE_NAME`, then run `kubectl describe node NODE_NAME` to inspect `Ready`, pressure conditions, and node Events. Because unrelated workloads fail only on that node, inspect `kubelet` and container runtime status/logs via SSH or the Node Log Query API if enabled.

</details>

### Q5: The `OOMKilled` Data Processor

A data-processing pod restarts repeatedly. `kubectl describe pod` shows `Last State` `Reason: OOMKilled` and `Exit Code: 137`. A teammate proposes doubling the memory limit immediately. Which metrics command helps evaluate that proposal, and why should you run it *after* `kubectl describe pod`?

<details>
<summary>Answer</summary>

Check configured requests and limits in `kubectl get pod POD_NAME -n NAMESPACE -o yaml`, and (when Metrics Server is installed) check live per-container usage with `kubectl top pod POD_NAME -n NAMESPACE --containers`. Run `kubectl top` *after* `describe` because `kubectl top` only reports point-in-time sampled usage of currently running containers and cannot prove the termination reason or peak memory at the instant of OOM kill. Raising the limit helps legitimate growth when the node has headroom, but can hide a memory leak from a recent release.

</details>

### Q6: The Multi-Container Trap

A pod runs an application container and a logging sidecar. The Service returns HTTP 500, yet `kubectl logs POD_NAME -n NAMESPACE` shows only healthy sidecar logs. What happened, and how do you inspect the right container?

<details>
<summary>Answer</summary>

Without `-c`, `kubectl logs` reads the container named in `kubectl.kubernetes.io/default-container` or (if unset) the first entry in `spec.containers`. List all containers with `kubectl get pod POD_NAME -n NAMESPACE -o jsonpath='{.spec.containers[*].name}{"\n"}'` (and check `.spec.initContainers[*].name` for native sidecars), then run `kubectl logs POD_NAME -n NAMESPACE -c CONTAINER_NAME` (adding `--previous` if it restarted).

</details>

### Q7: The Pod Stuck Before Its Image

On a Kubernetes {{exam-version cka}} cluster, a new pod stays in `ContainerCreating` for four minutes with no image-pull Events. `kubectl describe pod` shows `PodScheduled` is `True` and `PodReadyToStartContainers` is `False`, and `kubectl get pod POD_NAME -n NAMESPACE -o jsonpath='{.status.conditions[?(@.type=="PodReadyToStartContainers")]}{"\n"}'` prints `reason: PodSandboxNotReady` and `message: pod sandbox has no IP address`. A teammate wants to re-push the container image. Which layer should you investigate instead?

<details>
<summary>Answer</summary>

Investigate the node's pod networking layer: CNI plugin pods (typically in `kube-system`), kubelet Events on the pod and node, and whether other new pods on that same node fail similarly (`kubectl get pods -A -o wide --field-selector spec.nodeName=NODE_NAME`). `PodReadyToStartContainers` tracks sandbox creation, networking, volumes, and dynamic resources before image pulls start; its message confirms the sandbox received no IP address, so re-pushing the image will not fix it.

</details>

---

## Hands-On Exercise

Practice the full five-step loop in a disposable Kubernetes {{exam-version cka}} `kind` cluster. You will inspect a deliberately broken workload (`broken-app`), separate configured spec defects from what the cluster reports first, repair the startup blockers, fix and validate the Service path, diagnose a crashing pod (`crash-pod`), and finish with a challenge on an unschedulable pod (`pending-pod`).

### Setup

You need Docker, [kind `v0.33.0`](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), and `kubectl` 1.36–1.38. <!-- exam-version-literal: example 1.36 1.38 -->

> **Warning:** Before creating or deleting the practice cluster, verify with `kind get clusters` that `kubedojo-cka51` is not already in use for other work, and keep `KUBECONFIG` pointed at `$HOME/kubedojo-cka51.yaml` so you never mutate another cluster.

```bash
kind get clusters            # kubedojo-cka51 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-cka51.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-cka51 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

In another terminal, run the export line first.

Next, create the `troubleshoot` namespace and apply the broken Service and Deployment. Read both manifests before applying them and predict what will fail first:

```bash
kubectl create namespace troubleshoot
kubectl -n troubleshoot apply -f - <<'EOF'
apiVersion: v1
kind: Service
metadata:
  name: broken-app
spec:
  selector:
    app: broken-api
  ports:
  - name: http
    port: 8080
    targetPort: http
EOF
```

```bash
kubectl -n troubleshoot apply -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: broken-app
spec:
  replicas: 2
  selector:
    matchLabels:
      app: broken-app
  template:
    metadata:
      labels:
        app: broken-app
    spec:
      containers:
      - name: app
        image: nginx:latestt
        ports: [{name: http, containerPort: 80}]
        readinessProbe:
          httpGet: {path: /ready, port: http}
          periodSeconds: 3
        volumeMounts:
        - name: config
          mountPath: /etc/nginx/conf.d
      volumes:
      - name: config
        configMap:
          name: nginx-config
EOF
```

### Task 1: Observe the Current State

**Goal:** Capture the Deployment, ReplicaSet, Pods, Service, EndpointSlice, and recent Warning Events in `troubleshoot` without changing any object.

<details>
<summary>Hint</summary>

Run read-only `kubectl -n troubleshoot get` with `-o wide` across the workload and Service resources, then run `kubectl -n troubleshoot events`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n troubleshoot get deploy,rs,pods,svc,endpointslices -o wide
kubectl -n troubleshoot events
```

</details>

**Check:** Inspect the broken Deployment, Pods, EndpointSlice, and Warning Events:

```bash
kubectl -n troubleshoot get deploy broken-app
kubectl -n troubleshoot get pods,endpointslices
kubectl -n troubleshoot events --types=Warning
```

Expected output: Deployment `broken-app` shows `0/2` ready, two `broken-app-*` Pods show `0/1` `ContainerCreating`, the `broken-app-*` EndpointSlice shows `<unset>` endpoints, and `events` lists `Warning` `FailedMount` lines for `nginx-config`. A wrong result shows `2/2` ready, missing `broken-app` resources, or populated endpoints.

### Task 2: Isolate the First Failing Layer

**Goal:** Save one failing `broken-app` Pod name in `POD_NAME`, run `kubectl describe pod` (before touching logs), and separate the two configured startup defects (`nginx:latestt` and missing `nginx-config`) from the symptom Kubernetes actually reports first.

<details>
<summary>Hint</summary>

Store the first matching pod name from `kubectl -n troubleshoot get pods -l app=broken-app -o jsonpath='{.items[0].metadata.name}'` in `POD_NAME`, then run `kubectl -n troubleshoot describe pod "$POD_NAME"`.

</details>

<details>
<summary>Solution</summary>

```bash
POD_NAME=$(kubectl -n troubleshoot get pods -l app=broken-app -o jsonpath='{.items[0].metadata.name}')
kubectl -n troubleshoot describe pod "$POD_NAME"
```

</details>

**Check:** Print the Pod's configured image and ConfigMap volume alongside its Warning Events:

```bash
kubectl -n troubleshoot get pod "$POD_NAME" -o jsonpath='{.spec.containers[0].image}{" "}{.spec.volumes[?(@.name=="config")].configMap.name}{"\n"}'
kubectl -n troubleshoot events --for "pod/$POD_NAME" --types=Warning
```

Expected output: `nginx:latestt nginx-config`, followed by `FailedMount` reporting `configmap "nginx-config" not found` — notice there is no `ImagePullBackOff` event yet because kubelet mounts volumes before pulling container images. A wrong result shows an empty or missing `POD_NAME`, a different image tag, or no `FailedMount` warning yet (wait a few seconds and rerun).

### Task 3: Repair the Confirmed Startup Blockers

**Goal:** Create ConfigMap `nginx-config` in `troubleshoot` with key `default.conf` serving HTTP `200` with body `ok\n` on `/` and `ready\n` on `/ready`, update `deployment/broken-app` container `app` to `nginx:1.27`, and wait for the rollout to complete.

<details>
<summary>Hint</summary>

Create `configmap nginx-config` with `--from-literal=default.conf=...`, update the image with `kubectl -n troubleshoot set image deployment/broken-app app=nginx:1.27`, and wait with `kubectl -n troubleshoot rollout status`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n troubleshoot create configmap nginx-config \
  --from-literal=default.conf='server { listen 80; location / { return 200 "ok\n"; } location /ready { return 200 "ready\n"; } }'
kubectl -n troubleshoot set image deployment/broken-app app=nginx:1.27
kubectl -n troubleshoot rollout status deployment/broken-app --timeout=90s
```

</details>

**Check:** Confirm the Deployment rollout, both Running/Ready Pods, and the `nginx-config` data:

```bash
kubectl -n troubleshoot get deploy broken-app
kubectl -n troubleshoot get pods -l app=broken-app -o wide
kubectl -n troubleshoot get configmap nginx-config -o jsonpath='{.data.default\.conf}{"\n"}'
```

Expected output: `broken-app` shows `2/2` ready, two `broken-app-*` Pods show `1/1` `Running`, and `default.conf` prints the nginx `server` block serving `ok` on `/` and `ready` on `/ready`. A wrong result shows fewer than `2/2` ready replicas, a Pod still in `ContainerCreating` or `ImagePullBackOff`, or a missing `nginx-config`.

### Task 4: Validate the Service Path

**Goal:** Prove why `service/broken-app` has no endpoints, patch its selector from `app: broken-api` to `app: broken-app`, confirm two `Ready: true` endpoints in its EndpointSlice, and verify `http://broken-app:8080/` returns `ok` from inside `troubleshoot`.

<details>
<summary>Hint</summary>

Compare `spec.selector` on `svc/broken-app` against `--show-labels` on the pods, patch the selector with `kubectl -n troubleshoot patch svc broken-app`, inspect `describe endpointslices`, and test `http://broken-app:8080/` with a temporary `busybox:1.36` pod.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n troubleshoot get svc broken-app -o jsonpath='{.spec.selector}{"\n"}'
kubectl -n troubleshoot get pods -l app=broken-app --show-labels
kubectl -n troubleshoot patch svc broken-app --type=merge -p '{"spec":{"selector":{"app":"broken-app"}}}'
kubectl -n troubleshoot describe endpointslices -l kubernetes.io/service-name=broken-app
kubectl -n troubleshoot run client --image=busybox:1.36 --attach --rm --restart=Never -- wget -T 5 -qO- http://broken-app:8080/
```

</details>

**Check:** Confirm the patched selector, two `Ready: true` endpoints, and a live `ok` response through the Service:

```bash
kubectl -n troubleshoot get svc broken-app -o jsonpath='{.spec.selector}{"\n"}'
kubectl -n troubleshoot describe endpointslices -l kubernetes.io/service-name=broken-app
kubectl -n troubleshoot run check-http --image=busybox:1.36 --attach --rm --restart=Never -- wget -T 5 -qO- http://broken-app:8080/
```

Expected output: `{"app":"broken-app"}`, an EndpointSlice listing two Pod IPs with `Ready: true`, and `ok` from `wget` before `check-http` is deleted. A wrong result still shows `{"app":"broken-api"}`, `<unset>` or `Ready: false` endpoints, or a `wget` timeout or wrong body.

### Task 5: Diagnose a Repeated Container Exit

**Goal:** Deploy `crash-pod` (which prints `booting`, sleeps 30 seconds, prints `configured failure`, and exits with code `1`), wait for it to restart once, capture its previous logs with `--previous`, and read its last termination exit code (`1`).

```bash
kubectl -n troubleshoot apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: crash-pod
spec:
  containers:
  - name: app
    image: busybox:1.36
    command:
    - sh
    - -c
    - echo "booting"; sleep 30; echo "configured failure"; exit 1
EOF
```

<details>
<summary>Hint</summary>

Wait about 35 seconds after creating `crash-pod` so the first container exits and restarts (`RESTARTS` ≥ 1), then run `describe pod`, `logs crash-pod --previous`, and JSONPath on `.status.containerStatuses[0].lastState.terminated.exitCode`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n troubleshoot describe pod crash-pod
kubectl -n troubleshoot logs crash-pod --previous
kubectl -n troubleshoot get pod crash-pod -o jsonpath='{.status.containerStatuses[0].lastState.terminated.exitCode}{"\n"}'
```

</details>

**Check:** Show the restart count, last termination reason and exit code, and the previous container's logs:

```bash
kubectl -n troubleshoot get pod crash-pod -o jsonpath='restarts={.status.containerStatuses[0].restartCount} reason={.status.containerStatuses[0].lastState.terminated.reason} exit={.status.containerStatuses[0].lastState.terminated.exitCode}{"\n"}'
kubectl -n troubleshoot logs crash-pod --previous
```

Expected output: `restarts=1` (or higher), `reason=Error`, `exit=1`, followed by `booting` and `configured failure`. A wrong result shows `restarts=0`, an empty `exit=`, or an error that no previous terminated container exists yet (wait ~35 seconds from creation and rerun during the restarted `Running` window).

### Task 6 (Challenge): Diagnose an Unschedulable Pod

**Goal:** Create `pending-pod` requesting `100` CPU and `100Gi` memory, capture its `PodScheduled=False` condition and `FailedScheduling` Event, compare its requests against the node's allocatable capacity, and confirm why `kubectl logs` prints nothing for an unscheduled pod.

```bash
kubectl -n troubleshoot apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: pending-pod
spec:
  containers:
  - name: app
    image: nginx:1.27
    resources:
      requests:
        cpu: "100"
        memory: "100Gi"
EOF
```

<details>
<summary>Hint</summary>

Inspect `kubectl -n troubleshoot describe pod pending-pod` for the `FailedScheduling` Event, read `.status.allocatable` on your node, and compare what `kubectl -n troubleshoot logs pending-pod` outputs.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n troubleshoot describe pod pending-pod
kubectl get nodes -o jsonpath='{range .items[*]}{.metadata.name}{" cpu="}{.status.allocatable.cpu}{" memory="}{.status.allocatable.memory}{"\n"}{end}'
kubectl -n troubleshoot logs pending-pod
```

</details>

**Check:** Confirm the `Unschedulable` condition, `FailedScheduling` warning, and zero log bytes:

```bash
kubectl -n troubleshoot get pod pending-pod -o jsonpath='phase={.status.phase} scheduled={.status.conditions[?(@.type=="PodScheduled")].status} reason={.status.conditions[?(@.type=="PodScheduled")].reason}{"\n"}'
kubectl -n troubleshoot events --for pod/pending-pod --types=Warning
kubectl -n troubleshoot logs pending-pod | wc -c
```

Expected output: `phase=Pending scheduled=False reason=Unschedulable`, a `FailedScheduling` warning citing `Insufficient cpu` and `Insufficient memory`, and `0` bytes from `kubectl logs`. A wrong result shows `scheduled=True` (your cluster had enough capacity to place the pod) or no `FailedScheduling` warning yet (wait a few seconds and rerun).

### Cleanup

Delete the practice cluster and its kubeconfig file when you finish:

```bash
kind delete cluster --name kubedojo-cka51
rm -f "$HOME/kubedojo-cka51.yaml"
```

---

## Sources

- [Linux Foundation: Certified Kubernetes Administrator (CKA)](https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/) — Troubleshooting is 30% of the 2-hour performance-based exam.
- [Version Skew Policy: kubectl](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl) — `kubectl` is supported within one minor version of `kube-apiserver`.
- [Kubernetes Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/), [Network Plugins](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/), and [Storage Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/) — Control-plane, node, CNI, and CSI responsibilities.
- [Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/), [Init Containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/init-containers/), and [Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#pod-selection-for-kubelet-eviction) — Pod phases, `PodReadyToStartContainers`, init containers, restart backoff, and eviction selection.
- [Debug Running Pods](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/), [Debug Services](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/), and [Troubleshooting Clusters](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/) — Pod, Service, and cluster troubleshooting workflows.
- [Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/), [Service v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/), [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/), and [DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#a-aaaa-records) — Selectors, `targetPort`, `ready`/`serving`/`terminating`, `publishNotReadyAddresses`, v1 `Endpoints` deprecation, and cluster DNS.
- [Network Policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/), [Resource Quotas](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/), [ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#using-configmaps-as-environment-variables), [Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/), and [Storage Classes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode) — `policyTypes` defaulting, admission-time quota rejection, ConfigMap consumption, and `WaitForFirstConsumer`.
- [Logging Architecture](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/), [System Logs: Log Query](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/system-logs/#log-query), [API Health Endpoints](https://v1-37.docs.kubernetes.io/docs/reference/using-api/health-checks/), [kube-apiserver reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/), [kubeadm Implementation Details](https://v1-37.docs.kubernetes.io/docs/reference/setup-tools/kubeadm/implementation-details/), and [Configure Access to Multiple Clusters](https://v1-37.docs.kubernetes.io/docs/tasks/access-application-cluster/configure-access-multiple-clusters/).
- [`kubectl describe`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_describe/), [`kubectl logs`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/), [`kubectl events`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_events/), [`kubectl debug`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_debug/), and [`kubectl rollout status`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_status/), plus Kubernetes `v1.37.0` source ([`describe.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/describe/describe.go), [`events.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/events/events.go), [`logsforobject.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/logsforobject.go), [`podcmd.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/util/podcmd/podcmd.go), [`strategy.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/pod/strategy.go#L649-L653), [`rest/log.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/pod/rest/log.go#L102-L106), [`kubelet_pods.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L1659-L1668), and [`reconciler.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/reconciler.go)).
- [CHANGELOG-1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md), [CHANGELOG-1.37](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md), and [kind `v0.33.0` release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0).

## Next Module

Continue to [Module 5.2: Application Failures](../module-5.2-application-failures/) to practice diagnosing pod, deployment, probe, configuration, and application-level failures in greater depth.
