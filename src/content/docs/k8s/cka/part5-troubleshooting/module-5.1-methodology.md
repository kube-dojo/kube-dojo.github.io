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

> **Complexity**: `[MEDIUM]` - Foundation for CKA troubleshooting tasks and real production response work
>
> **Time to Complete**: 50-65 minutes — an unmeasured planning estimate for the full reading, exercise, and reflection; lab cluster creation is excluded.
>
> **Prerequisites**: Parts 1-4 completed, including cluster architecture, workloads, networking, storage, and basic `kubectl` fluency
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Lesson checked against Kubernetes 1.37 documentation, release notes, and source on 2027-01-02; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

---

## Learning Outcomes

This module practices the following workload troubleshooting skills:

- **Apply** a systematic troubleshooting loop that moves from symptom capture to hypothesis testing, repair, and validation without random changes.
- **Distinguish** configuration defects in a supplied workload spec from symptoms actually reported by the cluster.
- **Evaluate** pod descriptions, Events, previous container logs, termination status, Service selectors, EndpointSlices, and node capacity to choose the next workload investigation step.
- **Validate** a repaired workload through its Service and explain an observed container exit or scheduling refusal using cluster evidence.
- **Design** a short exam-time troubleshooting plan that protects time, preserves evidence, and proves the fix before moving to the next task.

The wider node, control-plane, network, and storage material is introductory guidance, not a set of failures demonstrated by this exercise. The hosted scenario link and duration metadata do not independently validate its behavior or the time estimate.

---

## Why This Module Matters

Consider this hypothetical scenario: Mira, an invented platform engineer, is on call when a rollout fails during a payment-service release. The dashboard shows a rising error rate, the deployment controller reports stalled progress, and three teammates suggest different fixes in chat. One person wants to restart the pods, another wants to roll back at once, and a third guesses DNS because DNS caused the previous incident. If Mira follows the loudest guess, she can erase the evidence, widen the outage, and still not know what broke.

Kubernetes troubleshooting rewards disciplined curiosity more than command memorization. Kubernetes controllers continuously reconcile **desired state** (what you declared in API objects) into **actual state** (what runs on nodes), so failures leave evidence across several layers: scheduler events, kubelet events, container logs, EndpointSlices, node conditions, controller status, and raw object specs ([Kubernetes Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/)). Your job is to read those clues in order, form a small testable hypothesis, and change only what the evidence supports.

This matters on the CKA because [Troubleshooting is 30% of the 2-hour performance-based exam](https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/). **Lesson advice.** It matters even more in production because the first five minutes of an incident often decide whether the team narrows the cause quickly or scatters into disconnected guesses.

> **The Emergency Room Analogy**
>
> **Lesson advice.** An emergency-room physician does not start with surgery because a patient says "it hurts." They observe symptoms, check vital signs, run targeted tests, isolate the failing system, and only then treat. Kubernetes troubleshooting works the same way: observe the symptom, collect low-risk evidence, isolate the failing layer, and apply the smallest fix that addresses the confirmed cause.

Before running any commands, confirm your `kubectl` (the Kubernetes command-line client) is installed. According to the [Kubernetes Version Skew Policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl), `kubectl` is supported within one minor version (older or newer) of `kube-apiserver`. For example, a Kubernetes 1.37 cluster supports `kubectl` 1.36, 1.37, and 1.38. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

This command checks only your local client binary and touches no cluster:

```bash
kubectl version --client
```

For the hands-on `lab` blocks in [Section 1.5](#15-repair-the-smallest-confirmed-cause), [Section 3.6](#36-in-pod-network-and-dns-tests), [Section 4.2](#42-crashloopbackoff-worked-example), and the [Hands-On Exercise](#hands-on-exercise-systematic-troubleshooting-practice), run the first [Setup](#setup) block once and keep that Bash session open. Those blocks use only this module's disposable `kind` cluster. Other command blocks in theory, tables, drills, and quiz questions are **general syntax** using `UPPERCASE` placeholders; replace those placeholders only when targeting a cluster you intend to inspect.

---

## Part 1: Think Like an Investigator Before You Think Like an Operator

**Lesson advice.** Troubleshooting starts before your first command because the most expensive mistakes are thinking mistakes. Knowing twenty `kubectl` commands without a method leads to bouncing between logs, YAML, restarts, and edits without knowing which clue rules out which cause. Decide what evidence separates two competing hypotheses before you type a command.

**Lesson advice.** This module uses a five-step loop: **observe**, **isolate**, **inspect**, **repair**, and **validate**.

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
5. **Validate** the workload from the caller's path, not just from one green pod line.

**Lesson advice.** Stopping after step 4 is a common trap: a pod can show `Running` while its Service still has no ready endpoints or the application still returns errors. Keep a brief mental timeline of what you observed, what you changed, and what proved recovery.

### 1.1 Observe the Symptom Without Mutating the Cluster

**Lesson advice.** Make your first pass broad, fast, and read-only. You want to know whether the problem affects one namespace (a logical partition of cluster objects), one workload, one node, or the whole cluster. Skip `delete`, `edit`, and `rollout restart` during this pass because mutating objects can erase diagnostic clues.

The following **general read-only syntax** builds a quick map of nodes, pods, recent events, and control-plane pods in `kube-system`:

```bash
kubectl get nodes -o wide
kubectl get pods -A -o wide
kubectl events -A | tail -n 30
kubectl -n kube-system get pods -o wide
```

Prefer [`kubectl events`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_events/) (stable since Kubernetes 1.28) over `kubectl get events --sort-by='.lastTimestamp'`. <!-- exam-version-literal: historical 1.28 --> Newer events emitted through the `events.k8s.io/v1` API populate `eventTime` (and `series.lastObservedTime`) while leaving `lastTimestamp` empty, so sorting by `.lastTimestamp` can push recent events to the top where `tail` drops them. `kubectl events` orders by each event's most recent observation (`series.lastObservedTime`, then `lastTimestamp`, then `eventTime`, verified in `v1.37.0` `staging/src/k8s.io/kubectl/pkg/cmd/events/events.go`).

Read the map by scope:

- If pods across many namespaces stay `Pending`, check the scheduler or cluster capacity.
- If only one Deployment is crashing, inspect that workload first.
- If many pods on one node show `Unknown` or `ContainerStatusUnknown`, inspect that node before touching application pods.

The table below pairs common first symptoms with read-only **general syntax** (replace `UPPERCASE` placeholders before running):

| Observation | What It Suggests | Safer Next Step (General Syntax) |
|---|---|---|
| One new pod shows `ImagePullBackOff` | Image name, tag, registry reachability, or pull secret issue | `kubectl describe pod POD_NAME -n NAMESPACE` |
| Many pods stay `Pending` across namespaces | Node capacity, taints, scheduler, or node availability issue | `kubectl describe pod POD_NAME -n NAMESPACE` and `kubectl describe node NODE_NAME` |
| Many pods on one node show `Unknown` | Kubelet, node network, container runtime, or node health issue | `kubectl describe node NODE_NAME` before restarting workloads |
| Service returns connection refused or times out | Missing or unready endpoints, wrong `targetPort`, or app listener issue | `kubectl describe endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME` |
| `kubectl` is slow or times out | API server, etcd, control plane, or network path issue | [`kubectl get --raw='/readyz?verbose'`](https://v1-37.docs.kubernetes.io/docs/reference/using-api/health-checks/) if the API answers |

**Lesson advice.** Write a precise symptom. "The app is down" is too broad to test. "Requests to `checkout.prod.svc.cluster.local:8080` time out from the frontend pod, while direct requests to a backend pod IP succeed" separates Service routing from application health.

> **Pause and predict:** A teammate suggests deleting a crashing Deployment pod so the controller creates a clean replacement. What diagnostic evidence does deleting that pod destroy, and what read-only command should you run first for a pod in `CrashLoopBackOff` versus a selector-based Service that receives no traffic?

<details>
<summary>Answer</summary>

For a controller-managed pod, deleting the pod destroys that Pod object's restart history and its previous container logs on the node (unless an external log shipper already collected them). If the pod failed because of a bad image tag or missing ConfigMap, the replacement pod hits the same defect. For `CrashLoopBackOff`, start with `kubectl describe pod POD_NAME -n NAMESPACE` (general syntax) because Events and container state show whether the failure came from an application exit, a probe failure, or missing configuration. For a selector-based Service receiving no traffic, start with `kubectl describe endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME` (general syntax) to see whether any backend pod addresses exist and whether their `Ready` condition is `true`. The older v1 `Endpoints` API (`kubectl get endpoints`) is deprecated since Kubernetes 1.33 and prints a deprecation warning ([Service: Endpoints](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/#endpoints)). <!-- exam-version-literal: historical 1.33 -->

</details>

### 1.2 Confirm the Cluster, Context, and Namespace

Evidence helps only if it comes from the intended cluster and namespace. A **kubeconfig context** pairs a cluster, a user credential, and an optional default namespace ([Configure Access to Multiple Clusters](https://v1-37.docs.kubernetes.io/docs/tasks/access-application-cluster/configure-access-multiple-clusters/)). On the CKA, tasks name the context and namespace to use; inspecting the wrong context or forgetting `-n` is a frequent source of false conclusions.

Use this read-only **general syntax** to confirm your active context and namespace before reading workload output:

```bash
kubectl config current-context
kubectl config view --minify -o jsonpath='{..namespace}{"\n"}'
kubectl get pods -n NAMESPACE -o wide
```

An empty line from the second command means the active context uses the `default` namespace. Pass `-n NAMESPACE` explicitly rather than relying on the context default.

### 1.3 Isolate by Layer, Not by Guess

Isolation narrows the search space before you claim root cause. Kubernetes failures frequently cross object boundaries, so the object showing the symptom is often not the object with the defect. A Service can be valid while its selector matches no pods. A pod can be healthy while a NetworkPolicy blocks ingress traffic. A Deployment rollout can stall because its pod template names a missing Secret.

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

The layer model prevents wasted commands:

- If a pod is `Pending`, inspect `kubectl describe pod` and Events first because no application container may have started yet.
- If a Service has no ready endpoints, testing DNS proves only name resolution, not backend availability.
- If the API server times out, editing Deployment YAML cannot help until the control plane responds.

| Failure Layer | Typical Evidence | Read-Only Commands That Usually Help (General Syntax) |
|---|---|---|
| Application | Process exits, HTTP errors, dependency failures, bad config values | `kubectl logs`, read-only checks inside `kubectl exec` |
| Container | Bad command, missing binary, wrong env var, OOM kill | `kubectl describe pod`, `kubectl logs --previous`, JSONPath status |
| Pod | Image pull failure, volume mount error, probe failure, missing ConfigMap or Secret | `kubectl describe pod`, `kubectl get pod -o yaml` |
| Service | Empty EndpointSlices, wrong selector, wrong `targetPort`, endpoints not ready | `kubectl get svc -o yaml`, `kubectl describe endpointslices`, label comparison |
| Node | Node `NotReady`, pressure conditions, kubelet or runtime failure | `kubectl describe node`, host `journalctl -u kubelet` or node log query ([System Logs](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/system-logs/)) |
| Cluster | API timeout, scheduler not placing pods, controllers not reconciling | `kubectl get --raw='/readyz?verbose'`, `kube-system` pod logs |

### 1.4 Inspect Evidence in an Order That Matches the Lifecycle

A Pod moves through a defined startup lifecycle, so inspect evidence in that same order ([Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)). First check whether the API server accepted the object. Next check whether the scheduler placed the Pod on a node. Then check whether the **kubelet** (the node agent that runs Pods) mounted volumes, created the **pod sandbox** (the Pod's isolated network and namespace environment) via the **CNI** (Container Network Interface) plugin, and pulled container images. Only after a container actually starts should you focus on application logs and readiness probes.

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

The [`PodReadyToStartContainers` condition](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-conditions) reports that the Pod sandbox has been created, networking configured, storage volumes mounted, and any requested Dynamic Resource Allocation (DRA) resources allocated. Since Kubernetes 1.36 the kubelet sets it right after sandbox creation rather than waiting for image pulls ([CHANGELOG-1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md), `#134660`). In Kubernetes 1.37 the condition graduated to GA (`#140488`) and added a diagnostic `message` when `status` is `False` (`#135300`), such as `pod sandbox has no IP address` or `no pod sandbox exists` ([CHANGELOG-1.37](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md)). <!-- exam-version-literal: historical 1.36 1.37 -->

**Important `kubectl` detail:** `kubectl describe pod` prints only `Type` and `Status` under `Conditions:` (verified in `v1.37.0` [`staging/src/k8s.io/kubectl/pkg/describe/describe.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/describe/describe.go)). It hides each condition's `reason` and `message`. When a pod is stuck in `ContainerCreating` with `PodReadyToStartContainers` equal to `False`, read its message directly from `.status.conditions` using this **general syntax**:

```bash
kubectl get pod POD_NAME -n NAMESPACE -o jsonpath='{.status.conditions[?(@.type=="PodReadyToStartContainers")]}{"\n"}'
```

That condition shows whether the Pod finished sandbox, network, volume, and dynamic-resource setup; combine its message with Pod Events to distinguish normal startup, missing volumes, runtime or CNI failures, and image pull delays.

### 1.5 Repair the Smallest Confirmed Cause

**Lesson advice.** Make the smallest change that fixes the confirmed defect. If a Deployment specifies `nginx:latestt`, update the image tag rather than rewriting the Deployment from scratch. If a Service selector is `app: api` while pods carry `app: web`, change the mismatched side intentionally. Small repairs limit blast radius and keep cause and effect clear.

For practice, run the **first** [Setup](#setup) block below and confirm it finishes with `Server Version: v1.37.0`. Use only its disposable kind cluster and `troubleshoot` namespace. Keep the cluster running for [Section 3.6](#36-in-pod-network-and-dns-tests) and [Section 4.2](#42-crashloopbackoff-worked-example). Never run these commands against your usual kubeconfig or a shared cluster.

Read the fixture before running it. Which image tag is wrong? Which [ConfigMap](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#using-configmaps-as-environment-variables) (an API object that stores non-confidential key-value configuration) must supply `MODE`? Compare the Pod template label with the Service selector. Run the entire block together so a failed step stops the repairs:

```bash
(
  [[ ${LAB_READY:-} == true ]] && declare -F lab >/dev/null || exit 1
  lab create -f - <<'YAML' || exit 1
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  selector:
    matchLabels: {app: web}
  template:
    metadata:
      labels: {app: web}
    spec:
      containers:
      - name: app
        image: nginx:latestt
        envFrom:
        - configMapRef:
            name: app-config
YAML
  lab expose deployment web --port=80 --selector=app=api || exit 1
  lab get service web -o jsonpath='{.spec.selector}{"\n"}' || exit 1

  lab create configmap app-config --from-literal=MODE=production || exit 1
  lab set image deployment/web app=nginx:1.27 || exit 1
  lab rollout status deployment/web --timeout=90s || exit 1
  lab exec deployment/web -- printenv MODE || exit 1
  lab patch service web --type=merge -p '{"spec":{"selector":{"app":"web"}}}' || exit 1
  lab get service web -o jsonpath='{.spec.selector}{"\n"}'
)
```

Expect `{"app":"api"}`, a completed rollout (`deployment "web" successfully rolled out`), `production` printed from the container, and `{"app":"web"}` after the patch. [Section 3.6](#36-in-pod-network-and-dns-tests) tests whether HTTP traffic reaches nginx through that Service. If Setup failed a prerequisite before creating a cluster, fix the error and run Setup again; if a lab cluster already exists and a [name is taken](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/names/#names) (`AlreadyExists`), leave the existing objects alone, run [Cleanup](#cleanup) for this disposable run, and start with a fresh Setup before repeating the repair.

**Lesson advice.** In production, keep a rollback path and change one confirmed cause at a time using version-controlled manifests where possible. On the CKA, record the exact command you ran and validate its result immediately.

### 1.6 Validate the Workload Path, Not Just the Object Status

Validation should match the original symptom. If the symptom was "frontend cannot call backend," seeing the backend pod in `Running` phase is not proof. Test from a comparable source pod through the same Service name, port, and protocol that failed. If the symptom was a stalled rollout, check [`kubectl rollout status`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_status/) rather than a one-time `kubectl get pods`.

This read-only **general syntax** checks rollout convergence, pod placement, ready EndpointSlice entries, and an in-cluster HTTP check (replace `UPPERCASE` placeholders):

```bash
kubectl rollout status deployment/DEPLOYMENT_NAME -n NAMESPACE --timeout=90s
kubectl get pods -n NAMESPACE -l app=APP_LABEL -o wide
kubectl describe endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME
kubectl exec -n NAMESPACE deploy/CLIENT_DEPLOYMENT -- wget -T 5 -qO- http://SERVICE_NAME:PORT/healthz
```

**Lesson advice.** Also verify that your fix did not introduce a second defect. Loosening a Service selector too far can route traffic to unrelated pods, and restarting a pod whose readiness probe still fails leaves its EndpointSlice address marked `Ready: false`.

---

## Part 2: The Kubernetes Component Map

A component map turns symptoms into search directions. You do not need to memorize internal implementation details, but you do need to know which component owns each lifecycle or traffic stage ([Kubernetes Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/)). That keeps you from checking CoreDNS for an unscheduled pod or checking application logs for a Service selector mismatch.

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

This map guides your next evidence source; it does not replace evidence. For instance, `CrashLoopBackOff` points toward container and application evidence, yet the immediate trigger might be a failing liveness probe restarting a slow-starting process. Read both Events and previous logs before naming the cause.

### 2.1 Control Plane Components and Their Failure Shapes

[Control plane components make global decisions about the cluster and respond to cluster events](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/#control-plane-components). When `kube-apiserver` is down, `kubectl` requests fail. When `kube-scheduler` is down, existing pods can keep running on healthy nodes while newly created pods remain unscheduled. When `kube-controller-manager` is down, controllers stop reconciling Deployments, ReplicaSets, Jobs, EndpointSlices, and node status.

| Component | What It Owns | Failure Shape | First Read-Only Evidence (General Syntax) |
|---|---|---|---|
| `kube-apiserver` | Kubernetes API, authentication, authorization, admission, object writes | `kubectl` timeouts, errors, or failed object writes | `kubectl get --raw='/readyz?verbose'` |
| `etcd` | Durable key-value backing store for cluster data | API server errors, failed writes, control plane instability | `kube-apiserver` logs and `/readyz?verbose` |
| `kube-scheduler` | Assigning newly created pods with no node to nodes | New pods stay `Pending` with no node assigned | `kubectl describe pod POD_NAME -n NAMESPACE` and scheduler logs |
| `kube-controller-manager` | Built-in controller loops (Deployments, ReplicaSets, Jobs, EndpointSlices, Nodes) | Desired state stops converging after objects are accepted | `kube-system` controller-manager logs and object status |
| `cloud-controller-manager` | Cloud-provider load balancers, node lifecycle, and routes | `LoadBalancer` stays pending, cloud routes missing | Cloud-controller logs and Service Events |

A shared control-plane failure can initially look like a single-app issue. If a Deployment hits `ProgressDeadlineExceeded`, check whether new pods in other namespaces are also failing to schedule or reconcile before blaming one application.

### 2.2 Node Components and Their Failure Shapes

Node-level failures usually affect pods on one specific node or block kubelet startup tasks. [On each node, the `kubelet` ensures containers described in PodSpecs are running and healthy, the container runtime pulls images and runs containers, and `kube-proxy` (optional) maintains network rules for Services](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/#node-components). A **CNI** [network plugin](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/) wires pod networking (and can replace `kube-proxy` for Service routing). For persistent volumes, **CSI** (Container Storage Interface) controller plugins handle volume attachment (`ControllerPublishVolume`), while CSI node plugins handle node-side device scanning, staging, and mounting ([Storage Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/)).

| Component | What It Owns | Failure Shape | First Read-Only Evidence (General Syntax) |
|---|---|---|---|
| `kubelet` | Pod lifecycle on a node, status reporting, probes, volume setup | Node `NotReady`, pods stuck creating, probe events | `kubectl describe node NODE_NAME` and kubelet logs |
| Container runtime (for example `containerd`) | Image pulls, sandbox and container creation, container exits | `ImagePullBackOff`, start errors, runtime errors in Events | Pod Events and runtime service status on the node |
| CNI plugin | Pod network interface, pod IP allocation, pod-to-pod routing | `PodReadyToStartContainers=False` (`pod sandbox has no IP address`), cross-pod traffic fails | Pod `.status.conditions`, kubelet Events, and CNI pod logs |
| `kube-proxy` or Service dataplane | Service virtual IP (`ClusterIP`/`NodePort`) routing rules | Service VIP unreachable while direct pod IP works | EndpointSlices, dataplane logs, in-pod Service tests |
| CSI controller & node plugins | Controller attaches volumes; node plugin scans, stages, and mounts | Attach timeout (controller) or `FailedMount` (node) | Pod Events, PVC/PV/VolumeAttachment status, CSI controller or node pod logs |

Ask one discriminating question early: "Does the same pod template fail across nodes or only on one node?" Failures limited to one node point toward node health or local node components. Failures that follow the workload across nodes point toward the pod spec, dependencies, or shared services.

### 2.3 Workload Controllers as Evidence, Not Just Containers

Deployments, ReplicaSets (controllers that maintain a set of replica Pods), StatefulSets (for stateful ordered Pods), DaemonSets (one Pod per eligible node), and Jobs (run-to-completion tasks) each leave status conditions and Events. A pod crash shows on the Pod, while a stalled rollout shows on the Deployment, and a Job failure may require inspecting failed Pods the Job controller created.

Use this read-only **general syntax** to inspect controller state:

```bash
kubectl describe deployment DEPLOYMENT_NAME -n NAMESPACE
kubectl rollout status deployment/DEPLOYMENT_NAME -n NAMESPACE --timeout=90s
kubectl get rs -n NAMESPACE -l app=APP_LABEL -o wide
kubectl get jobs -n NAMESPACE
kubectl describe job JOB_NAME -n NAMESPACE
```

Controllers separate single-pod churn from a workload-wide failure. If one pod crashed while the ReplicaSet already brought a healthy replacement to `Ready`, the workload is recovering. If the Deployment reports `ProgressDeadlineExceeded`, the desired revision is not converging.

> **Pause and predict:** Suppose a ClusterIP Service named `checkout` exists in a namespace, DNS resolves its name to its ClusterIP, and backend pods show `Running`, yet requests hang and `kubectl get endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME` (general syntax) shows `<unset>` under `ENDPOINTS`. Why is that empty EndpointSlice stronger evidence than checking CoreDNS logs?

<details>
<summary>Answer</summary>

For a ClusterIP Service, DNS lookup proves only that CoreDNS resolves the Service name to its ClusterIP virtual IP (a headless Service or ExternalName Service resolves differently, to pod IPs or a CNAME). DNS does not check whether any backend pods are selected or ready. The EndpointSlice controller includes eligible non-terminal Pods matching the Service selector that have an IP in a Service-supported address family and an existing Node object (when `publishNotReadyAddresses` is `false`), and records each endpoint's `ready`, `serving`, and `terminating` conditions ([EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/), `v1.37.0` [`reconciler.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/reconciler.go)). Empty endpoints (`<unset>`) therefore point to a selector mismatch, wrong namespace, terminal pods, missing IP/IP-family mismatch, or a missing Node — not CoreDNS. Compare the Service selector against pod labels first; once addresses appear, inspect their `Ready` conditions with `kubectl describe endpointslices`.

</details>

---

## Part 3: The Diagnostic Command Ladder

**Lesson advice.** Climb the command ladder in order, stopping as soon as evidence confirms the failing layer. You can solve most CKA workload troubleshooting tasks with the first four rungs (`get`, `describe`, `get -o yaml/jsonpath`, and `logs`). Move to node or control-plane checks only when earlier rungs point there.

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

### 3.1 Overview Commands

Overview commands answer "what is broken?" and "how wide is the blast radius?" Use this read-only **general syntax**:

```bash
kubectl get pods -A -o wide
kubectl get nodes -o wide
kubectl get deploy,rs,pods -n NAMESPACE
kubectl get svc,endpointslices -n NAMESPACE
kubectl events -A | tail -n 30
```

The `-o wide` flag adds pod IPs and assigned node names. If failing pods cluster on one node, inspect that node next. If failing pods span multiple nodes under one Deployment revision, inspect the pod template and container state.

### 3.2 Describe Before Logs

[`kubectl describe`](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/) is usually the best second command because it gathers scheduling placement, container state, last termination state, restart count, volume definitions, probes, conditions, and related Events in one view. Container logs explain a running or previously run process; they cannot explain why a pod never scheduled or never mounted its ConfigMap.

Read-only **general syntax**:

```bash
kubectl describe pod POD_NAME -n NAMESPACE
kubectl describe deployment DEPLOYMENT_NAME -n NAMESPACE
kubectl describe node NODE_NAME
kubectl describe pvc CLAIM_NAME -n NAMESPACE
```

Since Kubernetes 1.36, [`kubectl describe`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_describe/) sets `--show-events=true` by default for a single matched object and `--show-events=false` for **multiple matched objects and prefix matching** ([CHANGELOG-1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md), `#137145`; verified in `v1.37.0` `staging/src/k8s.io/kubectl/pkg/cmd/describe/describe.go`). <!-- exam-version-literal: historical 1.36 --> If a selector such as `kubectl describe pods -n NAMESPACE -l app=APP_LABEL` matches two or more pods, Events are omitted unless you pass `--show-events=true`. Describe one named pod when you want its Events by default.

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                         DESCRIBE OUTPUT SECTIONS                             │
│                                                                              │
│  SECTION              WHAT TO LOOK FOR                                        │
│  ─────────────────────────────────────────────────────────────────────────   │
│                                                                              │
│  Name / Namespace      Confirm you are inspecting the intended object         │
│  Node                  See whether the pod scheduled and where it landed      │
│  Status                Current phase (not the full health story)              │
│  IP / Controlled By    Pod address and owning controller                      │
│  Containers            State, Ready, Restart Count, Last State, image, probes │
│  Conditions            Type and Status only (use get -o jsonpath/yaml for     │
│                        Reason and Message on Pod conditions)                  │
│  Volumes               ConfigMaps, Secrets, PVCs, projected service account   │
│  QoS Class             Guaranteed, Burstable, or BestEffort (memory-pressure  │
│                        clue; eviction uses requests, usage, and Pod priority) │
│  Events                Scheduler, kubelet, mount, image, probe warnings       │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 3.3 Logs and Previous Logs

Kubernetes expects containers to write application logs to stdout and stderr ([Logging Architecture](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/)). When a restarted container is currently running, plain `kubectl logs` reads only that newest running instance (when no container is running, plain `kubectl logs` can read a terminated container). Use `--previous` (`-p`) to read the last terminated container instance recorded in `lastState.terminated` ([`kubectl logs`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/), `v1.37.0` [`pkg/kubelet/kubelet_pods.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L1560-L1575)).

Read-only **general syntax**:

```bash
kubectl logs POD_NAME -n NAMESPACE
kubectl logs POD_NAME -n NAMESPACE --previous
kubectl logs POD_NAME -n NAMESPACE -c CONTAINER_NAME
kubectl logs deployment/DEPLOYMENT_NAME -n NAMESPACE --tail=100
```

Watch two common traps when reading logs (verified in `v1.37.0` [`logsforobject.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/logsforobject.go) and [`podcmd.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/util/podcmd/podcmd.go)):

1. **Multi-container pods:** Without `-c`, `kubectl logs` first checks the pod's `kubectl.kubernetes.io/default-container` annotation (which can name any container, including an init container or native sidecar — an init container with `restartPolicy: Always` — and prints no notice when valid). If that annotation is absent, `kubectl logs` falls back to the first entry in `spec.containers` (never an init container) and prints `Defaulted container "..." out of: ...` to stderr when the pod has more than one regular container or any init or ephemeral containers (unless `--all-pods` is used). Always pass `-c CONTAINER_NAME` or `--all-containers=true --prefix=true` on multi-container pods so you do not mistake healthy sidecar logs for application logs.
2. **Deployment target with multiple replicas:** `kubectl logs deployment/DEPLOYMENT_NAME` reads logs from **one** selected pod (printing `Found N pods, using pod/...` to stderr) unless you pass `--all-pods=true`.

Since Kubernetes 1.36, naming a nonexistent container with `-c` causes `kubectl logs` and `kubectl exec` to list all valid container names (`#136973`), and `kubectl logs -f` waits for a container in `ContainerCreating` or `PodInitializing` instead of failing immediately (`#136411`) ([CHANGELOG-1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md)). <!-- exam-version-literal: historical 1.36 -->

List a pod's container names with this read-only **general syntax**:

```bash
kubectl get pod POD_NAME -n NAMESPACE -o jsonpath='{.spec.containers[*].name}{"\n"}'
kubectl get pod POD_NAME -n NAMESPACE -o jsonpath='{.spec.initContainers[*].name}{"\n"}'
kubectl get pod POD_NAME -n NAMESPACE -o jsonpath='{.status.containerStatuses[*].name}{"\n"}'
```

### 3.4 YAML and JSONPath for Precise Evidence

When `describe` omits fields (such as Pod condition `reason` and `message`, or exact selector keys), read the API object with `-o yaml` or `-o jsonpath`. Read-only **general syntax**:

```bash
kubectl get pod POD_NAME -n NAMESPACE -o yaml
kubectl get svc SERVICE_NAME -n NAMESPACE -o yaml
kubectl get pod POD_NAME -n NAMESPACE -o jsonpath='{.status.phase}{"\n"}'
kubectl get pod POD_NAME -n NAMESPACE -o jsonpath='{.status.containerStatuses[?(@.name=="CONTAINER_NAME")].restartCount}{"\n"}'
kubectl get pod POD_NAME -n NAMESPACE -o jsonpath='{.status.containerStatuses[?(@.name=="CONTAINER_NAME")].lastState.terminated.exitCode}{"\n"}'
```

Filtering `containerStatuses` by container name (`[?(@.name=="CONTAINER_NAME")]`) avoids assuming that `status.containerStatuses[0]` matches `spec.containers[0]` in a multi-container pod. YAML also catches namespace and label mismatches quickly: a ConfigMap or Secret volume reference resolves only within the Pod's own namespace.

### 3.5 Events as Time-Ordered Evidence

[Kubernetes Events are short-lived signals emitted by controllers and node agents](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/). They are not a durable logging system: `kube-apiserver` retains Events for one hour by default (`--event-ttl`, default `1h0m0s`, [kube-apiserver reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/)).

Prefer [`kubectl events`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_events/) (stable since Kubernetes 1.28) over `kubectl get events --sort-by='.lastTimestamp'`. <!-- exam-version-literal: historical 1.28 --> `kubectl events` orders by each event's most recent observation (`series.lastObservedTime`, then `lastTimestamp`, then `eventTime`), supports `--for` to filter by one object, and supports `--types=Warning`. Read-only **general syntax**:

```bash
kubectl events -n NAMESPACE
kubectl events -n NAMESPACE --for pod/POD_NAME
kubectl events -A --types=Warning
kubectl get events -n NAMESPACE --field-selector involvedObject.name=POD_NAME
```

Do not treat an empty event list as proof that nothing failed: if the failure happened more than an hour ago, Events may already have expired. Fall back to object status, logs, and external observability.

### 3.6 In-Pod Network and DNS Tests

Network tests prove reachability only when run from the right source context. Testing from your workstation bypasses cluster DNS, cluster `ClusterIP` routing, and pod-level `NetworkPolicy` rules. For cluster-internal failures, test from a pod in the same namespace (and matching source labels when NetworkPolicies apply).

After [Section 1.5](#15-repair-the-smallest-confirmed-cause) succeeds, stay in the same disposable lab session. Copy this whole block. The API server [generates a Pod name](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/names/#names) (`generateName: netcheck-`) for each attempt rather than overwriting or deleting an existing pod; even a generated name can still conflict (HTTP 409), in which case creation fails and you can retry the block. The block waits for [Pod readiness](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_wait/#examples), then runs DNS and HTTP checks:

```bash
(
  [[ ${LAB_READY:-} == true ]] && declare -F lab >/dev/null || exit 1
  client=$(lab create -f - -o name <<'YAML'
apiVersion: v1
kind: Pod
metadata:
  generateName: netcheck-
spec:
  restartPolicy: Never
  containers:
  - name: client
    image: busybox:1.36
    command: ["sleep", "300"]
YAML
  ) || exit 1
  [[ $client == pod/netcheck-?* ]] || exit 1
  lab wait --for=condition=Ready "$client" --timeout=90s || exit 1
  lab exec --request-timeout=15s "$client" -- nslookup web.troubleshoot.svc.cluster.local || exit 1
  lab exec --request-timeout=15s "$client" -- wget -T 5 -qO- http://web:80/
)
```

Expect the Service ClusterIP from `nslookup` and the nginx welcome page HTML (`<title>Welcome to nginx!</title>`) from `wget`. If DNS succeeds but HTTP fails, [inspect the backends](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/#does-the-service-have-any-endpointslices) with `lab describe endpointslices -l kubernetes.io/service-name=web` and check both addresses and `Ready` conditions.

If creation fails or you interrupt the test, retry the whole block. A Pod may already exist even if you missed the response; leave it alone. Its sleep exits after five minutes, and [Cleanup](#cleanup) removes all attempts together with this run's cluster.

When an application container image contains no shell or network utilities, [`kubectl debug`](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/#ephemeral-container) can attach an **ephemeral container** (a temporary debugging container added to a running Pod). **`kubectl debug` has no `--dry-run` flag** in Kubernetes 1.37 ([`kubectl debug`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_debug/)): targeting a live Pod permanently appends a nonremovable ephemeral container to its Pod spec (exiting the shell does not remove it). Practice only on a disposable pod, or pass `--copy-to COPY_POD_NAME` to debug a separate copy instead of mutating the live Pod. In mutating **general syntax** (replace `UPPERCASE` placeholders only on a cluster and disposable pod you intend to modify): `kubectl debug -it POD_NAME -n NAMESPACE --image=busybox:1.36 --target=CONTAINER_NAME` (or add `--copy-to COPY_POD_NAME`). Since Kubernetes 1.36, [`kubectl debug`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_debug/) defaults to `--profile=general` instead of `legacy` ([CHANGELOG-1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md), `#135874`; `legacy` is planned for removal in 1.39). <!-- exam-version-literal: historical 1.36 1.37 1.39 -->

### 3.7 Node and Control Plane Checks

Move to node or control-plane checks when earlier evidence points below the pod spec — for example, a node showing `NotReady`, many unrelated pods failing on one node, or repeated runtime/sandbox errors. [On kubeadm-managed clusters, control plane components typically run as static pods in `kube-system` from `/etc/kubernetes/manifests`, while `kubelet` runs as a host system service](https://v1-37.docs.kubernetes.io/docs/reference/setup-tools/kubeadm/implementation-details/).

Read-only **general syntax** (the `ssh` lines apply only to real SSH-accessible cluster nodes, not kind containers):

```bash
kubectl describe node NODE_NAME
kubectl -n kube-system get pods -o wide
kubectl -n kube-system logs CONTROL_PLANE_POD --tail=100
ssh NODE_NAME "systemctl status kubelet --no-pager"
ssh NODE_NAME "journalctl -u kubelet --no-pager -n 100"
ssh NODE_NAME "systemctl status containerd --no-pager"
```

When repairing a real cluster host (such as fixing a broken kubelet config or restarting `kubelet` or `containerd`), follow your cluster runbook and the official [Troubleshooting Clusters](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/) guide in prose rather than copying destructive host commands blindly.

Where SSH is unavailable, the [Node Log Query API](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/system-logs/#log-query) — stable (GA) since Kubernetes 1.36 ([CHANGELOG-1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md), `#137544`) — returns node service logs through the API server using read-only **general syntax** `kubectl get --raw "/api/v1/nodes/NODE_NAME/proxy/logs/?query=kubelet"`. <!-- exam-version-literal: historical 1.36 --> It is disabled by default and requires both kubelet configuration and authorization:

1. Kubelet configuration with `enableDebuggingHandlers: true` (default `true`, which operators may deliberately disable on hardened nodes), `enableSystemLogHandler: true` (default `true`), and `enableSystemLogQuery: true` (default `false`; verified in `v1.37.0` [`pkg/kubelet/server/server.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/server/server.go#L364-L368), [`pkg/kubelet/apis/config/v1beta1/defaults.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go), and [`types.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/types.go)).
2. Two distinct RBAC authorization checks: for the `kube-apiserver` proxy route shown above, the API server checks `get` on `nodes/proxy` for the `kubectl` caller (a broad permission that reaches kubelet proxy endpoints), while on the kubelet itself `/logs/*` maps to `nodes/log` (independently of `KubeletFineGrainedAuthz`) for the upstream client identity `kube-apiserver` uses when connecting to the kubelet (`v1.37.0` [`pkg/kubelet/server/auth.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/server/auth.go#L119-L126)). In Kubernetes 1.37, kubelet also enforces explicit HTTP method checks on log endpoints (`405 Method Not Allowed` for unsupported methods, [CHANGELOG-1.37](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md)). <!-- exam-version-literal: historical 1.37 --> Module 5.7 covers Node Log Query in depth.

---

## Part 4: Reading Pod Status Without Being Fooled

A Pod's `.status.phase` is a high-level summary, not a complete health verdict ([Pod Phase](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase)):

- **`Pending`**: accepted by Kubernetes, waiting to be scheduled or setting up containers (including volume setup and image downloads).
- **`Running`**: bound to a node, all containers created, and at least one container is still running or is in the process of starting or restarting. `Running` does **not** guarantee readiness for traffic.
- **`Succeeded`**: all containers terminated with exit code `0` and will not be restarted.
- **`Failed`**: all containers terminated, at least one terminated in failure (non-zero exit or terminated by the system), and none is set for automatic restarting.
- **`Unknown`**: the Pod's state could not be obtained, typically due to an error communicating with the node.

The `STATUS` column printed by `kubectl get pods` — values such as `CrashLoopBackOff`, `ImagePullBackOff`, `CreateContainerConfigError`, `ContainerCreating`, `Evicted`, or `Terminating` — is a client/table display summary derived from container states and Pod conditions, not `.status.phase`.

```text
POD PHASES (.status.phase)

  Pending    accepted; waiting to be scheduled, or containers still being set up
     |       (volumes, sandbox, image pulls)
     v
  Running    bound to a node, all containers created; at least one is running,
     |       starting, or restarting. Under restartPolicy: Always, a crashing
     |       container is restarted so phase stays Running while kubectl STATUS
     |       shows Error or CrashLoopBackOff.
     |
     +--> Succeeded  all containers terminated in success and will not restart
     |
     +--> Failed     all containers terminated, at least one in failure, and none
                     is set to restart (for example restartPolicy: Never), or the
                     system terminated the pod (for example node-pressure eviction)

  Unknown    state could not be obtained, usually lost contact with the node
```

A Pod can have phase `Running` while condition `Ready=False` — for example, when a **readiness probe** (a periodic check kubelet runs to confirm a container can serve requests) fails, a sidecar is not ready, or a readiness gate is unsatisfied ([Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)). Service proxies normally route new traffic to endpoints with `ready: true`, though draining endpoints with `serving: true` and `terminating: true` can still receive traffic when no non-terminating ready endpoints exist, and setting `spec.publishNotReadyAddresses: true` marks endpoints `ready: true` regardless of readiness ([EndpointSlices: Terminating](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#terminating), [Service v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/)).

### 4.1 Common Pod States and Their First Useful Check

| Visible `STATUS` | What It Usually Means | First Useful Check | What You Are Trying to Prove |
|---|---|---|---|
| `Pending` | Pod not scheduled yet or still preparing setup (volumes, init containers, images) | `kubectl describe pod` (and init-container logs if scheduled) | Insufficient resources, taints, affinity, unbound PVC, or failing init container (note: `ResourceQuota` rejects at admission before a Pod exists, showing in create errors or owning controller `FailedCreate` Events) |
| `ContainerCreating` | Scheduled to a node; kubelet setting up volumes, sandbox, or image | `kubectl describe pod` and `.status.conditions` (`PodReadyToStartContainers`) | Volume mount error, sandbox/CNI failure, slow image pull, or missing ConfigMap/Secret |
| `ImagePullBackOff` | Image pull failed and kubelet is backing off | `kubectl describe pod` | Bad image name or tag, missing `imagePullSecrets`, or registry unreachable |
| `CreateContainerConfigError` | Kubelet cannot build container config | `kubectl describe pod` | Missing ConfigMap, Secret, key, or invalid env reference |
| [`CrashLoopBackOff`](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#container-restarts) | Container starts and exits repeatedly; kubelet delays each restart | `kubectl describe pod`, then `kubectl logs --previous` | App error, bad command, liveness probe kill, OOM kill, or missing dependency |
| `Running` with `Ready=False` (`0/1`) | Process alive but pod not ready for traffic | `kubectl describe pod` (probes and conditions) | Failing readiness probe, wrong port, slow startup, or broken dependency |
| `Evicted` (`phase: Failed`, `reason: Evicted`) | Kubelet evicted pod under node pressure or policy ([Pod Selection for Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#pod-selection-for-kubelet-eviction)) | `kubectl describe pod` and `kubectl describe node` | Memory, disk, or PID pressure; usage vs. requests; Pod priority |
| `Unknown` | Control plane lost current status from node | `kubectl describe node` | Kubelet stopped, node network lost, or node down |

### 4.2 CrashLoopBackOff Worked Example

This worked example walks through the full troubleshooting loop on your disposable lab cluster. By default, when a container exits under `restartPolicy: Always`, the kubelet restarts it with an exponential backoff delay of 10s, 20s, 40s, and so on, capped at 300 seconds (5 minutes), and resets the timer once the container runs for 10 minutes without problems ([Container Restarts](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#container-restarts)). Since Kubernetes 1.35, the `KubeletCrashLoopBackOffMax` feature gate (Beta, enabled by default) also lets a node administrator lower that per-node cap via `crashLoopBackOff.maxContainerRestartPeriod` between `1s` and `300s`. <!-- exam-version-literal: historical 1.35 -->

Run the hands-on exercise [Setup](#setup) first in the same Bash session. Then create a deterministic failing pod (`generateName: crash-demo-` so repeating the worked example does not collide on immutable Pod fields) that prints a message, sleeps 12 seconds, prints a failure line, and exits with code `1`:

```bash
CRASH_DEMO=$(lab create -f - -o name <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  generateName: crash-demo-
spec:
  containers:
  - name: app
    image: busybox:1.36
    command:
    - sh
    - -c
    - echo "starting demo"; sleep 12; echo "failing now"; exit 1
EOF
) && [[ $CRASH_DEMO == pod/crash-demo-?* ]] && printf 'CRASH_DEMO=%s\n' "$CRASH_DEMO"
```

Observe the pod first without changing it:

```bash
lab get "${CRASH_DEMO:?create the crash-demo pod first}"
```

Inspect Kubernetes' own lifecycle description next. Container state and Events show whether the image pulled and the container started before exiting:

```bash
lab describe "${CRASH_DEMO:?create the crash-demo pod first}"
```

Now read the previous container's logs with [`--previous`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/). `--previous` reads the container ID recorded in `lastState.terminated`, which kubelet can populate while a container waits to restart even before `RESTARTS` increments (verified in `v1.37.0` [`pkg/kubelet/kubelet_pods.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L1560-L1575) and [`kubelet_pods.go#L2780-L2788`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L2780-L2788)). However, if the runtime cannot retrieve the exited container's logs after kubelet begins streaming the HTTP response, kubelet writes `unable to retrieve container logs for containerd://...` into the HTTP 200 stream so `kubectl logs` prints that line with exit status `0` ([`kubelet_pods.go#L1659-L1668`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L1659-L1668), [`pkg/kubelet/server/server.go#L915-L919`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/server/server.go#L915-L919)). Waiting for a restarted `Running` container gives this exercise a reliable 12-second sampling window (not a general prerequisite for `--previous`). Each polling request carries `--request-timeout=15s` so a stalled API call cannot outlast the deadline:

```bash
(
  [[ ${LAB_READY:-} == true ]] && declare -F lab >/dev/null || exit 1
  pod="${CRASH_DEMO:?create the crash-demo pod first}"
  [[ $pod == pod/crash-demo-?* ]] || exit 1
  deadline=$((SECONDS + 90))
  until [[ $(lab get --request-timeout=15s "$pod" -o jsonpath='{.status.containerStatuses[0].restartCount}|{.status.containerStatuses[0].state.running.startedAt}') =~ ^[1-9][0-9]*\|.+ ]]; do
    (( SECONDS < deadline )) || { echo 'Timed out waiting for crash-demo to restart and run.' >&2; exit 1; }
    sleep 2
  done
  prev=""
  until prev=$(lab logs --request-timeout=15s "$pod" --previous 2>/dev/null) && [[ -n $prev && $prev != *'unable to retrieve container logs'* ]]; do
    (( SECONDS < deadline )) || { echo 'Timed out retrieving previous logs for crash-demo.' >&2; exit 1; }
    sleep 2
  done
  printf '%s\n' "$prev" &&
  lab get --request-timeout=15s "$pod" -o jsonpath='{.status.containerStatuses[0].lastState.terminated.exitCode}{"\n"}'
)
```

Expect `starting demo`, `failing now`, and exit code `1`. Exit code `1` confirms an application-level exit after startup rather than a scheduling, image, or volume failure.

Repair the standalone practice pod by deleting the failing instance and creating a replacement with a long-running command, waiting for `Ready` (chaining with `&&` so a failed delete stops replacement):

```bash
[[ ${CRASH_DEMO:-} == pod/crash-demo-?* ]] &&
lab delete "${CRASH_DEMO:?create the crash-demo pod first}" --wait=true &&
CRASH_DEMO=$(lab create -f - -o name <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  generateName: crash-demo-
spec:
  containers:
  - name: app
    image: busybox:1.36
    command:
    - sh
    - -c
    - echo "starting demo"; sleep 3600
EOF
) &&
[[ $CRASH_DEMO == pod/crash-demo-?* ]] &&
lab wait --for=condition=Ready "$CRASH_DEMO" --timeout=90s
```

Validate the repaired pod by confirming it stays `Running` with `0` restarts and prints only `starting demo`:

```bash
lab get "${CRASH_DEMO:?create the crash-demo pod first}" &&
lab logs "${CRASH_DEMO:?create the crash-demo pod first}"
```

Notice the evidence chain: `describe` proved the container started and terminated; `logs --previous` showed what the exited process wrote; JSONPath confirmed exit code `1`; the repair replaced only the failing command; validation checked the same pod and log output.

### 4.3 Exit Codes and Termination Reasons

Combine termination `Reason`, `Exit Code`, Events, and logs before diagnosing a crash. Under POSIX/Linux conventions, a process killed by signal `N` typically reports exit code `128 + N`:

| Exit Code or `Last State` Reason | Likely Meaning | Confirm With | Typical Repair Direction |
|---|---|---|---|
| Exit code `1` | Application returned a generic non-zero error | `kubectl logs --previous` | Fix command, config, dependency, or application bug |
| Exit code `126` | Command found but not executable | Container image, file mode, command field | Fix execute permissions or entrypoint path |
| Exit code `127` | Command or binary not found | Pod spec `command`/`args` and image contents | Use the correct binary path or image |
| Exit code `137` (`128 + 9`, `SIGKILL`) | Forced kill — often `OOMKilled`, **or** kubelet killed a container that ignored `SIGTERM` past `terminationGracePeriodSeconds` | `Last State` `Reason`, pod memory limits, node Events | Confirm whether `Reason` is `OOMKilled` before raising memory; check graceful shutdown if not OOM |
| Exit code `143` (`128 + 15`, `SIGTERM`) | Graceful termination signal | Events, rollout, eviction, `preStop`/shutdown logs | Check controller rollout, preemption, or shutdown timing |
| Reason `OOMKilled` | Kernel OOM killer terminated the container (cgroup limit or node memory pressure) | `kubectl describe pod`, limits, and metrics | Check for memory regression or low limit before raising limits |
| Reason `Error` | Process exited non-zero | `kubectl logs --previous` and config | Fix application-level cause |
| Reason `Completed` (exit `0`) in a `restartPolicy: Always` pod | Main process exited `0`, so kubelet keeps restarting it into `CrashLoopBackOff` | `command`/`args` and controller kind | Use a `Job` for one-shot tasks or keep the foreground process running |

**Lesson advice.** Do not reflexively double memory limits on `OOMKilled`. First check whether a recent release introduced a memory leak, whether the limit is unrealistically low, or whether missing requests allowed too many pods onto one node.

### 4.4 Running Does Not Mean Ready

Readiness connects a running container to Service traffic. A failing readiness probe does **not** remove a Pod's IP from its Service's EndpointSlice: the address stays listed with `ready: false` (`serving: false`), and `kube-proxy` or the Service dataplane normally routes new connections only to `ready: true` endpoints (with a graceful-draining fallback for `serving: true` + `terminating: true` endpoints when all available endpoints are terminating, unless the Service explicitly sets `publishNotReadyAddresses: true`, [EndpointSlices: Terminating](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#terminating)).

Read-only **general syntax**:

```bash
kubectl get pod POD_NAME -n NAMESPACE -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}{"\n"}'
kubectl describe pod POD_NAME -n NAMESPACE
kubectl describe endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME
```

Remember that `kubectl get endpointslices` prints up to three IP addresses (or `<unset>`) and hides the `ready`, `serving`, and `terminating` conditions (verified in `v1.37.0` `pkg/printers/internalversion/printers.go`). Always inspect conditions with `kubectl describe endpointslices` or `-o yaml` before concluding backends are ready.

---

## Part 5: Service, Network, and Storage Triage

### Service Path Debugging

Service debugging separates name resolution from endpoint selection and port mapping ([Debug Services](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/)). DNS can resolve a ClusterIP Service even when it has no ready backends, and ready endpoints can exist while `targetPort` points to the wrong container port.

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
│                                                                              │
│  Test each step separately so you repair the broken layer.                   │
└──────────────────────────────────────────────────────────────────────────────┘
```

When a selector-based Service shows `<unset>` endpoints, compare its selector against pod labels in the same namespace, and also check that matching pods are non-terminal (`Succeeded`/`Failed` pods are excluded), have an IP in a Service-supported address family, and have an existing Node object when `publishNotReadyAddresses` is `false` (`v1.37.0` [`reconciler.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/reconciler.go)). When addresses are listed, check their `Ready` condition.

Read-only **general syntax**:

```bash
kubectl get svc SERVICE_NAME -n NAMESPACE -o yaml
kubectl get pods -n NAMESPACE --show-labels
kubectl get endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME -o wide
kubectl describe endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME
```

[EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/) (`discovery.k8s.io/v1`) replace the v1 `Endpoints` API, which was deprecated in Kubernetes 1.33 ([CHANGELOG-1.33](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.33.md), `#130098`). <!-- exam-version-literal: historical 1.33 -->

Next verify port mapping. Clients connect to `spec.ports[].port`, while `spec.ports[].targetPort` must match the port number or named container port where the backend process listens; if `targetPort` is omitted, Kubernetes defaults it to the same value as `port` ([Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/)). Read-only **general syntax**:

```bash
kubectl get svc SERVICE_NAME -n NAMESPACE -o jsonpath='{.spec.ports[*].port}{" -> "}{.spec.ports[*].targetPort}{"\n"}'
kubectl exec -n NAMESPACE CLIENT_POD -- wget -T 5 -qO- http://SERVICE_NAME:PORT/healthz
```

### DNS Triage

Test DNS from inside the cluster ([DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#a-aaaa-records)). Check whether a client pod can resolve both the API Service and the target Service FQDN using your cluster's configured `CLUSTER_DOMAIN` (`cluster.local` by default, or use the namespace-qualified `SERVICE_NAME.NAMESPACE` when the pod's search path includes `svc.CLUSTER_DOMAIN`), and check CoreDNS pods in `kube-system` if multiple pods fail resolution. Read-only **general syntax**:

```bash
kubectl exec -n NAMESPACE CLIENT_POD -- nslookup kubernetes.default.svc.CLUSTER_DOMAIN
kubectl exec -n NAMESPACE CLIENT_POD -- nslookup SERVICE_NAME.NAMESPACE.svc.CLUSTER_DOMAIN
kubectl -n kube-system get pods -l k8s-app=kube-dns -o wide
kubectl -n kube-system logs -l k8s-app=kube-dns --tail=100
```

`nslookup` proves only name resolution. If DNS succeeds while HTTP fails, inspect EndpointSlices, `targetPort`, readiness, application listeners, and NetworkPolicies rather than CoreDNS.

### NetworkPolicy Triage

A [NetworkPolicy](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/) selects pods via `podSelector` and isolates traffic for its effective `policyTypes` (`Ingress` and/or `Egress`), provided the cluster's network plugin enforces NetworkPolicy. If a manifest omits `policyTypes`, Kubernetes defaults it to include `Ingress`, and also adds `Egress` whenever any `egress` rules are present — so an egress-looking manifest without an explicit `policyTypes` field unexpectedly isolates ingress as well. Multiple policies combine additively. When a pod is isolated for ingress, only traffic allowed by a matching policy rule — plus traffic from the pod's own node — is permitted. When debugging a blocked connection, check **both** egress policies on the source pod and ingress policies on the destination pod.

Read-only **general syntax**:

```bash
kubectl get networkpolicy -n NAMESPACE
kubectl describe networkpolicy POLICY_NAME -n NAMESPACE
kubectl get pods -n NAMESPACE --show-labels
kubectl get namespace NAMESPACE --show-labels
```

Compare four label sets: the policy's `podSelector`, source pod labels, source namespace labels, and destination pod labels.

### Storage Triage

A Pod cannot start if a required volume fails to bind, attach, or mount ([Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/)). Separate **binding** (the control plane matching a PVC to a PV, [Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/)) from **attaching and mounting** (CSI controller attachment and kubelet/CSI node mounting, [Storage Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/)).

Read-only **general syntax**:

```bash
kubectl get pvc -n NAMESPACE
kubectl describe pvc CLAIM_NAME -n NAMESPACE
kubectl get pv
kubectl get storageclass
kubectl describe pod POD_NAME -n NAMESPACE
kubectl -n kube-system get pods | grep -i csi
```

A `Pending` PVC is not always broken: a [StorageClass with `volumeBindingMode: WaitForFirstConsumer`](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode) delays volume binding and dynamic provisioning until the scheduler evaluates a Pod referencing the PVC. During scheduling, the scheduler selects a candidate node and coordinates volume binding before binding the Pod to that node (setting `spec.nodeName` manually bypasses this scheduler plugin, `v1.37.0` [`volume_binding.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/scheduler/framework/plugins/volumebinding/volume_binding.go)). `kind` v0.33.0's default `standard` StorageClass uses `WaitForFirstConsumer`. Check `volumeBindingMode`, consumer Pod scheduling Events, and topology while both the Pod and PVC are `Pending`.

| Storage Symptom | Likely Layer | Evidence to Inspect | Common Repair Direction |
|---|---|---|---|
| PVC stays `Pending` | Provisioning/binding, or `WaitForFirstConsumer` waiting for a Pod | `kubectl describe pvc` and StorageClass `volumeBindingMode` | Fix StorageClass, capacity, access mode, or provisioner; if `WaitForFirstConsumer`, check whether a Pod uses the claim |
| Pod event `FailedMount` | Node mount, missing ConfigMap/Secret, or CSI node plugin | `kubectl describe pod` and kubelet Events | Fix volume/ConfigMap/Secret reference, permissions, or CSI node plugin |
| Pod event attach timeout | Volume attachment or cloud/CSI controller path | PVC, PV, VolumeAttachment, CSI controller logs | Check CSI driver health and attachment limits/topology |
| StatefulSet pod waits for volume | Controller and `volumeClaimTemplates` | StatefulSet status and per-pod PVCs | Inspect the per-pod PVC Events and StorageClass |
| Missing ConfigMap or Secret volume | Workload reference | Pod Events and namespace object list | Create the referenced object in the Pod's namespace or fix the volume name |

---

## Part 6: Exam & Production Patterns

### Patterns & Anti-Patterns

**Lesson advice.** Both the CKA exam and production incident response reward the same habits: preserve evidence before mutating state, isolate by layer, apply one confirmed fix at a time, and validate the caller's path.

| Pattern | Use It When | Why It Works | Anti-Pattern to Avoid |
|---|---|---|---|
| Read-only first pass | The symptom is unclear or noisy | Preserves Events, previous logs, restart counts, and node placement | Deleting or restarting pods before collecting evidence |
| Layered isolation | One symptom could stem from workload, service, storage, node, or control plane | Avoids debugging healthy components | Blaming "networking" before checking EndpointSlices |
| One confirmed fix at a time | Multiple defects or hypotheses exist | Keeps cause and effect visible | Editing images, probes, selectors, and limits simultaneously |
| Path-based validation | The goal is reachability, rollout convergence, or dependency access | Proves recovery from the caller's perspective | Stopping as soon as a pod prints `Running` |

**Lesson advice.** Under exam time pressure, use a three-pass budget so one stubborn question does not consume the whole clock:

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                      THREE-PASS TROUBLESHOOTING STRATEGY                     │
│                                                                              │
│  PASS 1: Fast evidence and obvious fixes (about 1-3 minutes)                 │
│    - Context/namespace check, image typo, missing ConfigMap/Secret           │
│    - Selector mismatch, bad targetPort                                       │
│                                                                              │
│  PASS 2: Standard layered debugging (about 4-7 minutes)                      │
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

### 6.1 A Time-Boxed CKA Troubleshooting Loop

**Lesson advice.** Start each exam task by confirming context and namespace, then run a compact read-only sweep before editing anything. Read-only **general syntax**:

```bash
kubectl config current-context
kubectl get ns
kubectl get pods -n NAMESPACE -o wide
kubectl describe pod POD_NAME -n NAMESPACE
kubectl get deploy,svc,endpointslices -n NAMESPACE
```

Validate the exact outcome the prompt asks for: Service reachability needs EndpointSlice readiness plus an in-cluster request, and a Deployment fix needs `kubectl rollout status`.

### 6.2 Production Incident Discipline

**Lesson advice.** In production, pair the Kubernetes diagnostic loop with clear team communication and durable evidence notes:

| Incident Habit | Why It Matters | Kubernetes Example |
|---|---|---|
| State the symptom precisely | Keeps teammates investigating the same problem | "Pods are Ready, but Service EndpointSlices are empty" |
| Preserve short-lived evidence | Events expire after `--event-ttl` (default `1h`) and deleted pods lose previous logs | Save `kubectl describe` and `kubectl logs --previous` before recreating pods |
| Change one confirmed cause | Preserves clear cause and effect for handoffs and postmortems | Fix the bad image tag before adjusting probes or limits |
| Validate the caller path | Prevents premature all-clear | Send a real request from a client pod through the Service DNS name |
| Record follow-up work | Separates immediate recovery from prevention | Add image-tag checks or readiness tests after the incident |

### 6.3 Decision Matrix for the Next Command

Use this matrix when deciding the next read-only check (**general syntax**; replace `UPPERCASE` placeholders):

| Question You Need Answered | Read-Only Command (General Syntax) | If Yes | If No |
|---|---|---|---|
| Is the failure isolated to one namespace? | `kubectl get pods -A -o wide` | Inspect that namespace's workloads | Inspect nodes or shared control-plane services |
| Did the pod schedule to a node? | `kubectl describe pod POD_NAME -n NAMESPACE` | Inspect volumes, `PodReadyToStartContainers`, init containers, image, and container state | Inspect `FailedScheduling` Events, taints, affinity, and node capacity (if no Pod exists at all, inspect create errors or owning controller `FailedCreate` Events for [ResourceQuota](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/) or admission rejection) |
| Did the container start and exit? | `kubectl describe pod POD_NAME -n NAMESPACE` and `kubectl logs POD_NAME -n NAMESPACE --previous` | Inspect command, config, probes, and `Last State` `Reason`/exit code | Inspect image pull, volume mount, or ConfigMap/Secret references |
| Is the pod `Ready` for traffic? | `kubectl get pod POD_NAME -n NAMESPACE -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}{"\n"}'` | Inspect Service EndpointSlices and `targetPort` | Inspect readiness probe Events and container listener |
| Does the Service have ready backends? | `kubectl describe endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME` | Test `targetPort`, NetworkPolicy, and app response | Compare Service selector with pod labels if empty; inspect pod readiness if `Ready: false` |
| Are failures clustered on one node? | `kubectl get pods -A -o wide` | Inspect `kubectl describe node NODE_NAME` and node logs | Inspect workload spec or shared cluster services |
| Are recent Events pointing to a cause? | `kubectl events -n NAMESPACE` | Follow the involved object | Inspect YAML, logs, metrics, or controller status |
| Is the API server healthy? | `kubectl get --raw='/readyz?verbose'` | Continue object-level debugging | Inspect control-plane pods and node host services |

---

## Decision Framework

**Lesson advice.** Choose the drill below that matches the layer your evidence isolated, and stop as soon as the next useful question changes. All blocks below are read-only **general syntax** using `UPPERCASE` placeholders.

### Drill 1: Cluster Overview in Under One Minute

Determine whether the failure is isolated or cluster-wide:

```bash
kubectl get nodes -o wide
kubectl get pods -A -o wide
kubectl events -A --types=Warning | tail -n 20
```

Summarize your finding in one sentence (for example, "Only one namespace has failing pods, and they span two nodes, so I will inspect the Deployment next").

### Drill 2: Pod Lifecycle Triage

Find the first lifecycle stage where a pod stalled:

```bash
kubectl get pod POD_NAME -n NAMESPACE -o wide
kubectl describe pod POD_NAME -n NAMESPACE
kubectl get pod POD_NAME -n NAMESPACE -o jsonpath='{.status.conditions}{"\n"}'
```

Classify the first failing stage before moving on: if the pod never scheduled, do not inspect application logs; if volumes or sandbox failed, inspect those Events; if an init container or main container started and exited, inspect its logs and exit code next.

### Drill 3: Crash Investigation

Read why a container restarted whenever `RESTARTS` is nonzero:

```bash
kubectl describe pod POD_NAME -n NAMESPACE
kubectl logs POD_NAME -n NAMESPACE -c CONTAINER_NAME --previous
kubectl get pod POD_NAME -n NAMESPACE -o jsonpath='{.status.containerStatuses[?(@.name=="CONTAINER_NAME")].lastState.terminated.exitCode}{"\n"}'
kubectl get pod POD_NAME -n NAMESPACE -o jsonpath='{.status.containerStatuses[?(@.name=="CONTAINER_NAME")].restartCount}{"\n"}'
```

Tie the previous log message to the exit code and Events (for example, distinguishing a missing config path with exit `1` from an `OOMKilled` exit `137` or a liveness probe kill).

### Drill 4: Service Endpoint Check

Verify whether a Service selects ready backend pods before investigating DNS or CNI:

```bash
kubectl get svc SERVICE_NAME -n NAMESPACE -o yaml
kubectl get endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME -o wide
kubectl describe endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME
kubectl get pods -n NAMESPACE --show-labels
```

Empty slices point to a selector mismatch, wrong namespace, terminal pods, missing IP/IP-family mismatch, or missing Node; listed addresses with `Ready: false` point to pod readiness probes or listeners; `Ready: true` endpoints point to `targetPort`, NetworkPolicy, or application errors.

### Drill 5: DNS and In-Cluster Connectivity

Test resolution and HTTP reachability from a pod inside the target namespace (replace `CLUSTER_DOMAIN` with your cluster domain, `cluster.local` by default):

```bash
kubectl exec -n NAMESPACE CLIENT_POD -- nslookup SERVICE_NAME.NAMESPACE.svc.CLUSTER_DOMAIN
kubectl exec -n NAMESPACE CLIENT_POD -- wget -T 5 -qO- http://SERVICE_NAME:PORT/healthz
kubectl -n kube-system get pods -l k8s-app=kube-dns -o wide
```

Interpret the results by layer: DNS failure points to CoreDNS, search path, or DNS network access; DNS success with HTTP failure points to EndpointSlices, `targetPort`, source-egress or destination-ingress NetworkPolicies, or the application listener.

### Drill 6: Node Health Check

Inspect a suspect node when unrelated workloads fail on it or its status is `NotReady` (the `ssh` lines apply only to SSH-accessible cluster nodes):

```bash
kubectl describe node NODE_NAME
kubectl get pods -A -o wide --field-selector spec.nodeName=NODE_NAME
ssh NODE_NAME "systemctl status kubelet --no-pager"
ssh NODE_NAME "journalctl -u kubelet --no-pager -n 100"
ssh NODE_NAME "systemctl status containerd --no-pager"
```

Look for pressure conditions, kubelet heartbeat loss, container runtime failures, or CNI errors. If only one workload fails on a healthy node, return to workload evidence; if unrelated workloads fail on that node alone, stay at the node layer.

### Drill 7: Storage Binding and Mounting

Distinguish PVC binding failures (`Pending`) from node mount failures (`FailedMount`):

```bash
kubectl get pvc -n NAMESPACE
kubectl describe pvc CLAIM_NAME -n NAMESPACE
kubectl describe pod POD_NAME -n NAMESPACE
kubectl get storageclass
```

If the PVC is `Pending`, inspect StorageClass `volumeBindingMode` (`WaitForFirstConsumer` waits for scheduler placement of a consumer Pod), access modes, capacity, and provisioner Events; if the PVC is `Bound` but the Pod reports `FailedMount`, inspect CSI controller/node logs and the Pod volume spec.

### Drill 8: Rollout Failure Triage

Diagnose why a Deployment rollout is not converging:

```bash
kubectl rollout status deployment/DEPLOYMENT_NAME -n NAMESPACE --timeout=60s
kubectl describe deployment DEPLOYMENT_NAME -n NAMESPACE
kubectl get rs,pods -n NAMESPACE -l LABEL_KEY=LABEL_VALUE -o wide
kubectl describe pod NEW_POD_NAME -n NAMESPACE
```

Follow the Deployment status to the newest ReplicaSet and its failing Pod: fix the confirmed defect (image tag, ConfigMap/Secret, readiness probe, or quota `FailedCreate` on the ReplicaSet) rather than blindly restarting the Deployment.

---

## Did You Know?

- **Events expire by default after one hour**: `kube-apiserver` defaults `--event-ttl` to `1h0m0s`, so production clusters ship logs and events to durable storage ([kube-apiserver reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/)).
- **`Running` is a phase, not a readiness guarantee**: a pod can show phase `Running` while `Ready=False`, EndpointSlice addresses are unready, or the application returns HTTP 500 ([Pod Phase](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase)).
- **`kubectl describe pod` hides Pod condition messages**: its `Conditions:` section prints only `Type` and `Status`; query `.status.conditions` with `-o jsonpath` or `-o yaml` to read `PodReadyToStartContainers`'s diagnostic message in Kubernetes 1.37 ([CHANGELOG-1.37](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md)). <!-- exam-version-literal: historical 1.37 -->
- **Service DNS can succeed while traffic still fails**: ClusterIP DNS resolves to the Service virtual IP even when EndpointSlices are empty or all backends are `Ready: false`.
- **`kubectl events` handles `events.k8s.io/v1` timestamps accurately**: unlike `--sort-by='.lastTimestamp'`, `kubectl events` falls back cleanly across `series.lastObservedTime`, `lastTimestamp`, and `eventTime`.

---

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---|---|---|
| Jumping straight to `kubectl logs` for every pod failure | Logs feel familiar, but they do not exist for unscheduled pods and miss image, volume, and ConfigMap/Secret failures | Run `kubectl describe pod` first, then read logs once a container has started |
| Deleting or restarting pods before collecting evidence | Recreation feels fast, but it destroys that pod's restart count and previous container logs | Capture status, Events, and `kubectl logs --previous` before mutating state |
| Treating `Running` as ready for traffic | Phase is prominent while readiness and EndpointSlice conditions take another check | Check `Ready` condition, `kubectl describe endpointslices`, and an in-cluster request |
| Debugging CoreDNS before checking Service EndpointSlices | A passing `nslookup` sounds like network proof, yet ClusterIP DNS resolves even with zero backends | Inspect Service selector, pod labels, EndpointSlice `Ready` conditions, and `targetPort` first |
| Reading `kubectl get endpointslices` addresses as ready backends | The `get` table prints up to three addresses (or `<unset>`) and hides `ready`/`serving`/`terminating` conditions | Inspect conditions with `kubectl describe endpointslices` or `-o yaml` |
| Expecting Events from a multi-object or prefix `describe` | Since Kubernetes 1.36, `kubectl describe` defaults `--show-events=false` for multiple objects and prefix matching <!-- exam-version-literal: historical 1.36 --> | Describe one named object, or pass `--show-events=true` |
| Sorting Events with `--sort-by='.lastTimestamp'` | Newer `events.k8s.io/v1` events can leave `lastTimestamp` empty | Use `kubectl events` instead |
| Reading `kubectl describe pod` expecting `PodReadyToStartContainers` message text | `describe pod` prints only `Type` and `Status` under `Conditions:` | Read `.status.conditions` with `kubectl get pod ... -o jsonpath` or `-o yaml` |
| Making several speculative fixes at once | Pressure tempts bundled edits, hiding which fix worked | Change one confirmed defect at a time and validate the original symptom |
| Ignoring context and namespace | Commands inspect a healthy cluster or `default` namespace while the fault lives elsewhere | Confirm `kubectl config current-context` and pass `-n NAMESPACE` explicitly |

---

## Quiz

### Q1: The Rollout That Looks Like an App Crash

Your team deploys a new release, and the Deployment stalls with new pods in `CrashLoopBackOff`. A teammate suggests running `kubectl logs deployment/DEPLOYMENT_NAME -n NAMESPACE` first. What command should you run first instead, and what decision does it guide?

<details>
<summary>Answer</summary>

Start with `kubectl describe pod NEW_POD_NAME -n NAMESPACE` (general syntax) on one of the failing new pods. That single description shows whether the pod scheduled, mounted volumes, pulled the image, constructed container config, and actually started a process. If Events show an image, volume, ConfigMap/Secret, or probe failure, logs may not be the first evidence you need. If the container started and terminated, inspect `kubectl logs NEW_POD_NAME -n NAMESPACE --previous` next. Also remember that `kubectl logs deployment/DEPLOYMENT_NAME` reads only one pod unless `--all-pods=true` is passed.

</details>

### Q2: The Empty Service

A client pod resolves a ClusterIP Service FQDN, yet HTTP requests to the Service time out. `kubectl get svc SERVICE_NAME -n NAMESPACE` confirms the Service exists. What read-only checks do you run next, and how do two different outcomes change your path?

<details>
<summary>Answer</summary>

Inspect the Service's EndpointSlices with `kubectl describe endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME` (general syntax), then compare `kubectl get svc SERVICE_NAME -n NAMESPACE -o yaml` with `kubectl get pods -n NAMESPACE --show-labels`. If no addresses are listed, check for a selector mismatch, terminal pods, missing IP or Service IP-family mismatch, or a missing Node object (when `publishNotReadyAddresses` is `false`), because DNS already resolved the ClusterIP. If addresses are listed with `Ready: false`, focus on pod readiness probes and the application listener. If addresses are `Ready: true`, inspect `port` to `targetPort` mapping, source-egress and destination-ingress NetworkPolicy rules, and whether the container listens on `targetPort`.

</details>

### Q3: The Pod That Never Had Logs

A pod stays `Pending` for several minutes, and `kubectl logs POD_NAME -n NAMESPACE` prints nothing (or returns a waiting-to-start error if already scheduled to a node). Why are application container logs the wrong first check, and what command should you run?

<details>
<summary>Answer</summary>

An **unscheduled** `Pending` pod (`spec.nodeName` empty) has not started any container process yet: `kube-apiserver` returns an empty log location so `kubectl logs` exits `0` with blank output (verified in `v1.37.0` [`pkg/registry/core/pod/strategy.go#L649-L653`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/pod/strategy.go#L649-L653) and [`pkg/registry/core/pod/rest/log.go#L102-L106`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/pod/rest/log.go#L102-L106)). A **scheduled** `Pending` pod can still be in `ContainerCreating` (where `kubectl logs` returns a waiting-to-start error) **or** running/failing an [init container](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/init-containers/) whose logs (`kubectl logs POD_NAME -n NAMESPACE -c INIT_CONTAINER_NAME`) explain why initialization has not finished. Run `kubectl describe pod POD_NAME -n NAMESPACE` (general syntax) first to see whether the pod scheduled, inspect `FailedScheduling` Events (resource requests, taints, node affinity, unbound PVCs), or identify a failing init container or volume mount. (Note: namespace `ResourceQuota` rejects Pods at admission before any Pod exists, so quota failures appear in the create error or owning controller's `FailedCreate` Events rather than on a `Pending` Pod.)

</details>

### Q4: The Node-Specific Failure

Three unrelated workloads stay stuck in `ContainerCreating` with runtime errors whenever they land on one specific worker node, while the same workloads run fine on other nodes. How do you confirm whether this is a node issue?

<details>
<summary>Answer</summary>

Confirm the placement pattern with `kubectl get pods -A -o wide --field-selector spec.nodeName=NODE_NAME` (general syntax) and compare with pods on healthy nodes. Next run `kubectl describe node NODE_NAME` to check `Ready` and pressure conditions plus node Events. Because unrelated workloads fail only on that node in `ContainerCreating`, node-level investigation is justified: check `kubelet` and container runtime status/logs via SSH or the Node Log Query API if enabled.

</details>

### Q5: The Successful DNS Lookup That Still Fails

A developer confirms `nslookup` resolves a ClusterIP Service name from a client pod, yet connections to the Service port still fail. What two checks do you run next, and what does each prove?

<details>
<summary>Answer</summary>

First run `kubectl describe endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME` (general syntax) to confirm whether backend pod addresses exist and have `Ready: true` (unlike `kubectl get endpointslices`, which hides conditions). Second run `kubectl get svc SERVICE_NAME -n NAMESPACE -o yaml` and compare `port` and `targetPort` against the container's listening port (or named container port). DNS proves only name-to-ClusterIP resolution; EndpointSlices and `targetPort` check whether traffic has ready backends on the right port.

</details>

### Q6: The OOMKilled Data Processor

A data-processing pod restarts repeatedly. `kubectl describe pod` shows `Last State` `Reason: OOMKilled` and `Exit Code: 137`. A teammate proposes doubling the memory limit immediately. How do you evaluate that proposal?

<details>
<summary>Answer</summary>

Confirm `OOMKilled` in `kubectl describe pod POD_NAME -n NAMESPACE`, inspect configured memory requests and limits with `kubectl get pod POD_NAME -n NAMESPACE -o yaml`, and (if a metrics API provider such as Metrics Server is installed) inspect point-in-time container usage with `kubectl top pod POD_NAME -n NAMESPACE --containers` (general syntax). Remember `kubectl top` shows sampled usage of currently running containers, not the peak at termination. Raising the limit helps when legitimate workload memory grew and the node has capacity, but can mask a memory leak introduced by a new release or poor request sizing.

</details>

### Q7: The Multi-Container Trap

A pod runs an application container and a logging sidecar. The Service returns HTTP 500, yet `kubectl logs POD_NAME -n NAMESPACE` prints only healthy sidecar output. What happened, and how do you inspect the right container?

<details>
<summary>Answer</summary>

Without `-c`, `kubectl logs` selects either the container named in the `kubectl.kubernetes.io/default-container` annotation or (if unset) the first entry in `spec.containers`. List all containers with `kubectl get pod POD_NAME -n NAMESPACE -o jsonpath='{.spec.containers[*].name}{"\n"}'` (and check `.spec.initContainers[*].name` for native sidecars), then read the application container explicitly with `kubectl logs POD_NAME -n NAMESPACE -c CONTAINER_NAME` (add `--previous` if it restarted).

</details>

### Q8: The Fix That Was Not Validated

After fixing an image typo in a Deployment, the new pods show `Running`. The task states "make the web application reachable through the Service." What validation checks do you run before finishing?

<details>
<summary>Answer</summary>

Validate the full Service path: confirm rollout convergence with `kubectl rollout status deployment/DEPLOYMENT_NAME -n NAMESPACE --timeout=90s`, confirm ready backends with `kubectl describe endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME` (`Ready: true`), and send an in-cluster request from a client pod such as `kubectl exec -n NAMESPACE CLIENT_POD -- wget -T 5 -qO- http://SERVICE_NAME:PORT/healthz` (general syntax). `Running` pod phase alone does not prove Service reachability.

</details>

### Q9: The Pod Stuck Before Its Image

On a Kubernetes {{exam-version cka}} cluster, a new pod stays in `ContainerCreating` for four minutes with no image-pull Events. `kubectl describe pod POD_NAME -n NAMESPACE` shows `PodScheduled` is `True` and `PodReadyToStartContainers` is `False`, and querying `.status.conditions` with `kubectl get pod POD_NAME -n NAMESPACE -o jsonpath='{.status.conditions[?(@.type=="PodReadyToStartContainers")]}{"\n"}'` shows `reason: PodSandboxNotReady` and `message: pod sandbox has no IP address`. A teammate wants to re-push the container image. Which layer should you investigate, and why?

<details>
<summary>Answer</summary>

Investigate the node's pod networking layer: the CNI plugin pods (typically in `kube-system`), kubelet Events on the pod and node, and whether other new pods on that same node fail similarly (`kubectl get pods -A -o wide --field-selector spec.nodeName=NODE_NAME`, general syntax). `PodReadyToStartContainers` tracks pod sandbox creation, networking, volume mounts, and dynamic resource allocation before image pulls begin, and its message confirms the sandbox received no IP address. Re-pushing the image does not fix sandbox or CNI IP allocation.

</details>

---

## Hands-On Exercise: Systematic Troubleshooting Practice

### Scenario

You will inspect deliberately faulty resources, separate configured defects from observed symptoms, repair the supplied workload, and validate its Service path. The faults are disclosed: the Deployment uses `nginx:latestt` and references a missing `nginx-config`; the Service selects `app: broken-api` instead of `app: broken-app`; a later Pod exits with code `1`; another requests `100` CPU and `100Gi` memory. The readiness probe checks `/ready`, which the supplied ConfigMap repair serves; it is not a separately demonstrated readiness failure.

Inspecting the manifests is part of the exercise. Record which defects you can establish from the spec and which symptoms the cluster actually reports. The supplied startup solution repairs both image and ConfigMap before checking rollout, so it does not demonstrate the effect of each repair independently.

### Setup

This exercise runs in a disposable [kind](https://kind.sigs.k8s.io/) cluster that the Setup block creates for this run only. You need Docker with a running daemon (every `kind` command in this exercise selects kind's Docker provider), kind v0.33.0, and a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image. Use one Bash session for the whole exercise and for the worked examples in Sections 1.5, 3.6, and 4.2. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

Before creating any directory or setting `LAB_*` variables, Setup checks that this shell does not already record a lab cluster or unconfirmed Setup state, checks that `kubectl`, `kind`, and `docker` are installed, checks that the `kubectl` client minor is in 1.36 to 1.38 (with `KUBERC=off` so personal `kuberc` defaults cannot interfere), verifies that Docker targets a local `unix://` daemon (via `command docker` so shell wrappers cannot diverge from `kind`), and records both `LAB_DOCKER_HOST` and the daemon ID (`LAB_DOCKER_ID`) so Cleanup can later refuse to run if Docker points at another daemon. <!-- exam-version-literal: example 1.36 1.38 --> Setup creates a private directory with `mktemp -d`, derives a per-run cluster name from its random suffix, writes `docker-id`, and creates the cluster from the `kindest/node:v1.37.0` image pinned by digest (the digest published in the [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) and recorded in `docs/pins/kubernetes.yaml`), keeping kubeconfig and `kubectl` cache inside the run directory. Once kind creates the cluster, Setup sets `LAB_CREATED=true` (enabling Cleanup), waits for the node to be `Ready` and CoreDNS to roll out, creates the `troubleshoot` namespace, waits for `serviceaccount/default`, verifies `version`, and only then sets `LAB_READY=true` to unlock the `lab` helper and tasks. Every `kubectl` call in Setup and `lab` disables [`kuberc`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/kuberc/) (`KUBERC=off KUBECTL_KUBERC=false`) and guards every operand so no single line copied alone into a fresh shell can touch another cluster or host path.

```bash
lab() {
  [[ ${LAB_READY:-} == true ]] || { echo 'Setup did not finish; run the Setup block first.' >&2; return 1; }
  KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${LAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "${LAB_DIR:?run the Setup block first}/cache" \
    --context "kind-${LAB_CLUSTER:?run the Setup block first}" --namespace troubleshoot "$@"
}
if [[ ${LAB_CREATED:-} == true ]]; then
  echo "This shell already records lab cluster '${LAB_CLUSTER:-unknown}'; run Cleanup first." >&2; false
elif [[ -n ${LAB_READY:-} || -n ${LAB_DIR:-} || -n ${LAB_CLUSTER:-} ]]; then
  echo "This shell holds unconfirmed Setup state in '${LAB_DIR:-unknown}'; check 'kind get clusters' on the recorded daemon and follow the unconfirmed-Setup recovery steps below." >&2; false
elif ! command -v kubectl >/dev/null || ! command -v kind >/dev/null || ! command -v docker >/dev/null; then
  echo 'This lab requires kubectl, kind, and docker on PATH; install missing tools first.' >&2; false
elif ! lab_minor=$(KUBERC=off KUBECTL_KUBERC=false command kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p') ||
     [[ -z $lab_minor || $lab_minor -lt 36 || $lab_minor -gt 38 ]]; then
  echo "kubectl client minor '${lab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! LAB_DOCKER_HOST=${DOCKER_HOST:-$(command docker context inspect --format '{{.Endpoints.docker.Host}}' 2>/dev/null)} ||
     [[ $LAB_DOCKER_HOST != unix://* ]]; then
  echo "Docker endpoint '${LAB_DOCKER_HOST:-unknown}' is not a local unix:// daemon; switch to a local lab Docker daemon first." >&2
  unset LAB_DOCKER_HOST; false
elif ! LAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $LAB_DOCKER_ID ]] ||
     [[ $(DOCKER_HOST="$LAB_DOCKER_HOST" command docker info --format '{{.ID}}' 2>/dev/null) != "$LAB_DOCKER_ID" ]]; then
  echo 'Docker reported no local daemon ID or a shell wrapper diverged from the real docker binary; start local Docker first.' >&2
  unset LAB_DOCKER_HOST LAB_DOCKER_ID; false
else
  LAB_DIR=$(mktemp -d /tmp/cka-method.XXXXXXXX) &&
    LAB_CLUSTER=cka-method-$(printf %s "${LAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    [[ ${LAB_DIR:-} =~ ^/tmp/cka-method\.[[:alnum:]]{8}$ && -d $LAB_DIR && -n ${LAB_DOCKER_ID:-} && ${LAB_DOCKER_HOST:-} == unix://* ]] && printf '%s\n' "$LAB_DOCKER_ID" > "$LAB_DIR/docker-id" &&
    printf 'LAB_DIR=%s\nLAB_CLUSTER=%s\nLAB_DOCKER_HOST=%s\nLAB_DOCKER_ID=%s\n' "$LAB_DIR" "$LAB_CLUSTER" "$LAB_DOCKER_HOST" "$LAB_DOCKER_ID" &&
    if lab_create_out=$(DOCKER_HOST="${LAB_DOCKER_HOST:?run the Setup block first}" KIND_EXPERIMENTAL_PROVIDER=docker command kind create cluster --name "${LAB_CLUSTER:?run the Setup block first}" --kubeconfig "${LAB_DIR:?run the Setup block first}/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 2>&1); then
      printf '%s\n' "$lab_create_out"
      LAB_CREATED=true
      unset LAB_READY
      KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${LAB_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${LAB_DIR:?run the Setup block first}/cache" --context "kind-${LAB_CLUSTER:?run the Setup block first}" wait --for=condition=Ready node --all --timeout=120s &&
        KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${LAB_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${LAB_DIR:?run the Setup block first}/cache" --context "kind-${LAB_CLUSTER:?run the Setup block first}" -n kube-system rollout status deployment/coredns --timeout=120s &&
        KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${LAB_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${LAB_DIR:?run the Setup block first}/cache" --context "kind-${LAB_CLUSTER:?run the Setup block first}" create namespace troubleshoot &&
        KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${LAB_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${LAB_DIR:?run the Setup block first}/cache" --context "kind-${LAB_CLUSTER:?run the Setup block first}" -n troubleshoot wait --for=create serviceaccount/default --timeout=60s &&
        KUBERC=off KUBECTL_KUBERC=false command kubectl --kubeconfig "${LAB_DIR:?run the Setup block first}/kubeconfig" --cache-dir "${LAB_DIR:?run the Setup block first}/cache" --context "kind-${LAB_CLUSTER:?run the Setup block first}" version &&
        LAB_READY=true
    else
      printf '%s\n' "$lab_create_out" >&2
      if [[ $lab_create_out == *'node(s) already exist for a cluster with the name'* ]]; then
        echo 'A cluster with this name already existed; leaving it alone.' >&2
        [[ ${LAB_DIR:-} =~ ^/tmp/cka-method\.[[:alnum:]]{8}$ ]] && rm -f -- "${LAB_DIR:?run the Setup block first}/docker-id" && rmdir -- "${LAB_DIR:?run the Setup block first}" && unset LAB_DIR LAB_CLUSTER LAB_DOCKER_HOST LAB_DOCKER_ID || { [[ ${LAB_DIR:-} =~ ^/tmp/cka-method\.[[:alnum:]]{8}$ && -d $LAB_DIR ]] && printf '%s\n' "${LAB_DOCKER_ID:?run the Setup block first}" > "${LAB_DIR:?run the Setup block first}/docker-id"; false; }
      elif ! lab_daemon=$(DOCKER_HOST="${LAB_DOCKER_HOST:?run the Setup block first}" command docker info --format '{{.ID}}' 2>/dev/null) || [[ $lab_daemon != "$LAB_DOCKER_ID" ]] ||
           ! lab_clusters=$(DOCKER_HOST="${LAB_DOCKER_HOST:?run the Setup block first}" KIND_EXPERIMENTAL_PROVIDER=docker command kind get clusters 2>/dev/null); then
        echo "Cannot confirm the cluster list on the Setup daemon; kept $LAB_DIR — follow the unconfirmed-Setup recovery steps below." >&2
      elif grep -qx -- "$LAB_CLUSTER" <<<"$lab_clusters"; then
        LAB_CREATED=true
        echo 'The failed create left a cluster; run Cleanup before retrying Setup.' >&2
      else
        [[ ${LAB_DIR:-} =~ ^/tmp/cka-method\.[[:alnum:]]{8}$ ]] && rm -rf -- "${LAB_DIR:?run the Setup block first}/cache" && rm -f -- "${LAB_DIR:?run the Setup block first}/kubeconfig" "${LAB_DIR:?run the Setup block first}/kubeconfig.lock" "${LAB_DIR:?run the Setup block first}/docker-id" && rmdir -- "${LAB_DIR:?run the Setup block first}" && unset LAB_DIR LAB_CLUSTER LAB_DOCKER_HOST LAB_DOCKER_ID || { [[ ${LAB_DIR:-} =~ ^/tmp/cka-method\.[[:alnum:]]{8}$ && -d $LAB_DIR ]] && printf '%s\n' "${LAB_DOCKER_ID:?run the Setup block first}" > "${LAB_DIR:?run the Setup block first}/docker-id"; false; }
      fi
      false
    fi
fi
```

Continue only when the block printed the `LAB_DIR=...` and `LAB_CLUSTER=...` lines, printed `LAB_DOCKER_HOST=...` and `LAB_DOCKER_ID=...`, kind reported the cluster ready, `namespace/troubleshoot created` appeared, `lab version` shows a server version of `v1.37.0`, and Setup exited `0` (setting `LAB_READY=true`).

**Recovery after a failed Setup:**

- **Missing tool, bad `kubectl` minor, non-local Docker endpoint, or stopped Docker:** Setup creates no directory and sets no `LAB_*` variable; fix the prerequisite and run Setup again.
- **Name clash or failed `kind create cluster` with no cluster left:** Setup removes its empty directory and unsets `LAB_*` automatically, so run Setup again.
- **Failed `kind create cluster` that left a cluster, or a failure after cluster creation (node wait, CoreDNS, namespace, or version):** Setup sets `LAB_CREATED=true` without `LAB_READY`, blocking tasks until you run [Cleanup](#cleanup) and then retry Setup.
- **Unconfirmed Setup (Docker stopped mid-create or you pressed `Ctrl-C` during `kind create cluster`):** Setup left `LAB_DIR` and `LAB_CLUSTER` set without `LAB_CREATED=true`. Once Docker answers from the recorded daemon (`[[ $(DOCKER_HOST="${LAB_DOCKER_HOST:?run Setup first}" command docker info --format '{{.ID}}' 2>/dev/null) == "$(<"${LAB_DIR:?run Setup first}/docker-id")" ]]`), run `lab_clusters=$(DOCKER_HOST="${LAB_DOCKER_HOST:?run Setup first}" KIND_EXPERIMENTAL_PROVIDER=docker command kind get clusters)` and confirm that command succeeded. If `$LAB_CLUSTER` is listed, set `LAB_CREATED=true` and run [Cleanup](#cleanup). If the listing succeeded and `$LAB_CLUSTER` is **not** listed, remove only this run's local files with `[[ ${LAB_DIR:-} =~ ^/tmp/cka-method\.[[:alnum:]]{8}$ && -f $LAB_DIR/docker-id ]] && { kept_id=$(<"${LAB_DIR:?run Setup first}/docker-id"); rm -rf -- "${LAB_DIR:?run Setup first}/cache" && rm -f -- "${LAB_DIR:?run Setup first}/kubeconfig" "${LAB_DIR:?run Setup first}/kubeconfig.lock" "${LAB_DIR:?run Setup first}/docker-id" && rmdir -- "${LAB_DIR:?run Setup first}" && unset LAB_DIR LAB_CLUSTER LAB_DOCKER_HOST LAB_DOCKER_ID LAB_READY kept_id || { [[ -d ${LAB_DIR:-} && -n ${kept_id:-} ]] && printf '%s\n' "$kept_id" > "${LAB_DIR:?run Setup first}/docker-id"; false; }; }`, then retry Setup.

`lab` refuses to run unless `LAB_READY` is `true` and `LAB_DIR`/`LAB_CLUSTER` are set, so a command copied into a new terminal cannot fall back to your usual cluster. If you ran the earlier worked examples in Sections 1.5, 3.6, and 4.2 in this same Bash session, their objects (`web`, `app-config`, `netcheck-*`, `crash-demo-*`) and earlier Events remain in `troubleshoot` alongside `broken-app` — use the `broken-app` labels and object names below to isolate the exercise workload.

Inspect the fault manifest below and predict one observable symptom before applying it; `lab` targets only the disposable `troubleshoot` namespace. A prediction is a hypothesis to check, not an Event you can claim to have seen.

```bash
cat <<'EOF' | lab apply -f -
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
        tier: backend
    spec:
      containers:
      - name: app
        image: nginx:latestt
        ports:
        - name: http
          containerPort: 80
        readinessProbe:
          httpGet:
            path: /ready
            port: http
          initialDelaySeconds: 3
          periodSeconds: 5
        resources:
          requests:
            memory: "64Mi"
            cpu: "100m"
          limits:
            memory: "128Mi"
            cpu: "500m"
        volumeMounts:
        - name: config
          mountPath: /etc/nginx/conf.d
      volumes:
      - name: config
        configMap:
          name: nginx-config
---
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

### Task 1: Observe the Current State

**Goal:** Capture the Deployment, ReplicaSet, Pod, Service, EndpointSlice, and recent Warning Events in `troubleshoot` without modifying any object.

<details>
<summary>Hint</summary>

Use `lab get` with `-o wide` for workloads and Service objects, then `lab events` to read time-ordered Events.

</details>

<details>
<summary>Solution: read-only observation commands</summary>

```bash
lab get deploy,rs,pods,svc,endpointslices -o wide &&
lab events
```

</details>

**Check:** Show the unmodified broken workload, its Service and EndpointSlice, and recent Warning Events:

```bash
lab get deploy broken-app -o custom-columns='DEPLOY:.metadata.name,GEN:.metadata.generation,REPLICAS:.spec.replicas,READY:.status.readyReplicas' && lab get pods -l app=broken-app -o custom-columns='POD:.metadata.name,PHASE:.status.phase,READY:.status.conditions[?(@.type=="Ready")].status'
lab get svc broken-app -o custom-columns='SVC:.metadata.name,SELECTOR:.spec.selector' && lab get endpointslices -l kubernetes.io/service-name=broken-app -o custom-columns='SLICE:.metadata.name,ENDPOINTS:.endpoints[*].addresses'
lab events --types=Warning | grep 'broken-app' | tail -n 5
```

Expected output: Deployment `broken-app` shows `GEN` `1`, `REPLICAS` `2`, `READY` `<none>`; two `broken-app-*` Pods both show `PHASE` `Pending` and `READY` `False`; Service `broken-app` shows `SELECTOR` `map[app:broken-api]` and its EndpointSlice shows `ENDPOINTS` `<none>`; and `lab events` prints `Warning` lines mentioning `broken-app` (such as `FailedMount`). If `GEN` is not `1`, either Pod shows `READY` `True`, `service/broken-app` or its EndpointSlice is missing or lists addresses, or no `broken-app` Warning Event has appeared yet, wait a few seconds and rerun or re-check that the unmodified fault manifest was applied.

Success criteria for this task are evidence-based. Write one sentence stating whether pods were created, whether they reached `Running` and `Ready`, and whether the Service has endpoints.

- [ ] Confirmed whether pods were created by the deployment.
- [ ] Confirmed whether the pods reached `Running` and `Ready`.
- [ ] Confirmed whether the service has endpoints.
- [ ] Identified the most recent warning Events without changing any object.

### Task 2: Isolate the First Failing Layer

**Goal:** Save one broken pod's name in `POD_NAME`, inspect it with `describe` (before touching logs), and separate the two configured startup defects (`nginx:latestt` and missing `nginx-config`) from the symptom Kubernetes reports first.

<details>
<summary>Hint</summary>

Read the first pod's name with `-l app=broken-app` and JSONPath into `POD_NAME`, confirm it is non-empty, then pass it to `lab describe pod`.

</details>

<details>
<summary>Solution: capture POD_NAME and describe one pod</summary>

```bash
POD_NAME="$(lab get pods -l app=broken-app -o jsonpath='{.items[0].metadata.name}')" &&
[[ -n $POD_NAME ]] &&
lab describe pod "$POD_NAME"
```

</details>

**Check:** Show `POD_NAME` and the two configured startup defects on that Pod:

```bash
printf 'POD_NAME=%s\n' "${POD_NAME:?set POD_NAME to a broken-app pod first}"
lab get pod "${POD_NAME:?set POD_NAME to a broken-app pod first}" -o custom-columns='POD:.metadata.name,IMAGE:.spec.containers[0].image,CONFIGMAP:.spec.volumes[?(@.name=="config")].configMap.name'
```

Expected output: `POD_NAME=broken-app-...`, and the table shows `IMAGE` `nginx:latestt` and `CONFIGMAP` `nginx-config`. If `POD_NAME` is unset, points at a missing pod, or shows a different image or ConfigMap name, capture an unrepaired `broken-app` Pod name into `POD_NAME` before continuing.

Distinguish the two configured startup defects from the symptoms you observe. A missing ConfigMap blocks volume setup before image-pull failure is reported, because the kubelet mounts volumes before starting container image pulls. On a Kubernetes 1.37 kind cluster, `describe pod` reports `Warning  FailedMount  ...  kubelet  MountVolume.SetUp failed for volume "config" : configmap "nginx-config" not found` while the pod stays in `ContainerCreating`, with no `ErrImagePull` or `ImagePullBackOff` Event yet. <!-- exam-version-literal: example 1.37 --> Identify the image typo (`nginx:latestt`) from the manifest or pod spec; do not invent an image Event. If no `FailedMount` Event has appeared yet, wait a few seconds and rerun the read-only `describe`.

- [ ] Identified the image typo from the manifest or pod spec, separately recording any observed image Events.
- [ ] Recorded the observed mount symptom and its relation to the missing `nginx-config`, or noted that the observation is still pending.
- [ ] Avoided using logs before the container had actually started.
- [ ] Wrote a short hypothesis for each blocker before applying its repair.

### Task 3: Repair the Confirmed Startup Blockers

**Goal:** Update `deployment/broken-app` container `app` to `nginx:1.27`, create ConfigMap `nginx-config` in `troubleshoot` with key `default.conf` serving HTTP `200` with body `ok\n` on `/` and HTTP `200` with body `ready\n` on `/ready`, wait for rollout convergence, and verify both replicas are `Running` and `Ready`.

<details>
<summary>Hint</summary>

Update the Deployment container `app` with `lab set image` (or `lab patch`/`lab edit`), create `configmap nginx-config` with `default.conf`, and wait with `lab rollout status deployment/broken-app --timeout=90s`.

</details>

Before opening the supplied solution, write the evidence for each defect, your proposed repair, and the check that proves recovery. The supplied block chains the repairs and rollout wait with `&&` so the first failed step stops execution; note that it applies both repairs before checking rollout, so it does not prove each repair's isolated effect.

<details>
<summary>Show supplied startup repairs and rollout check</summary>

```bash
lab set image deployment/broken-app app=nginx:1.27 &&
lab create configmap nginx-config --from-literal=default.conf='server { listen 80; location / { return 200 "ok\n"; } location /ready { return 200 "ready\n"; } }' &&
lab rollout status deployment/broken-app --timeout=90s &&
lab get pods -l app=broken-app
```

</details>

**Check:** Show rollout convergence, both current Pods, `nginx-config`, and live HTTP responses for `/` and `/ready` on both Pods:

```bash
lab get deploy broken-app -o custom-columns='DEPLOY:.metadata.name,GEN:.metadata.generation,OBS:.status.observedGeneration,UPD:.status.updatedReplicas,READY:.status.readyReplicas,AVAIL:.status.availableReplicas,IMAGE:.spec.template.spec.containers[0].image'
lab get pods -l app=broken-app -o custom-columns='POD:.metadata.name,PHASE:.status.phase,READY:.status.conditions[?(@.type=="Ready")].status,IMAGE:.spec.containers[0].image,DELETING:.metadata.deletionTimestamp'
( lab get cm nginx-config -o custom-columns='CM:.metadata.name,DEFAULT_CONF:.data.default\.conf' && pods=$(lab get pods -l app=broken-app -o jsonpath='{range .items[*]}{.metadata.deletionTimestamp}|{.metadata.name}{"\n"}{end}' | awk -F'|' '$1=="" {print $2}') && [[ -n $pods ]] && for p in $pods; do r1=$(lab get --request-timeout=15s --raw "/api/v1/namespaces/troubleshoot/pods/$p:80/proxy/") || exit 1; r2=$(lab get --request-timeout=15s --raw "/api/v1/namespaces/troubleshoot/pods/$p:80/proxy/ready") || exit 1; printf '%s /=%s /ready=%s\n' "$p" "$r1" "$r2"; done )
```

Expected output: Deployment `broken-app` shows matching `GEN` and `OBS` with `UPD` `2`, `READY` `2`, `AVAIL` `2`, `IMAGE` `nginx:1.27`; two non-terminating (`DELETING` `<none>`) Pods show `PHASE` `Running`, `READY` `True`, `IMAGE` `nginx:1.27`; `nginx-config` shows a non-empty `DEFAULT_CONF`; and both Pods print `POD_NAME /=ok /ready=ready`. If rollout counts are below `2`, `DEFAULT_CONF` is `<none>`, or either Pod returns a non-200 error or different text for `/` or `/ready`, Task 3 is incomplete.

If the rollout does not complete, describe the newest pod again. Treat readiness as a condition to verify, not a failure you must force. Even after both pods reach `Running` and `Ready`, the Service selector is still wrong.

- [ ] Fixed the image reference to a valid nginx image tag.
- [ ] Created the missing ConfigMap in the same namespace as the pod.
- [ ] Recorded rollout and pod state after the combined repairs, without attributing recovery to one change alone.
- [ ] Confirmed the deployment pods are `Running` and ready before moving to service validation.

### Task 4: Validate the Service Path

**Goal:** Prove why `service/broken-app` has no endpoints, patch its selector to match the backend pods (`app: broken-app`), wait until its EndpointSlice lists `2` `Ready=true` backends, and prove `http://broken-app:8080/` returns `ok` from a pod inside `troubleshoot`.

<details>
<summary>Hint</summary>

Compare `spec.selector` from `lab get svc broken-app -o yaml` against `--show-labels` on the backend pods. After patching the selector, wait for EndpointSlice `conditions.ready == true` before testing HTTP from a temporary BusyBox pod.

</details>

First inspect the Service, EndpointSlices, and pod labels without changing anything:

```bash
lab get svc broken-app -o yaml &&
lab get endpointslices -l kubernetes.io/service-name=broken-app -o wide &&
lab get pods --show-labels
```

Write down the selector mismatch, your patch, and the expected HTTP body (`ok`) before opening the supplied solution. The block below runs inside a guarded subshell (so a timeout never closes your session), patches the selector, waits for both endpoints to report `ready: true`, prints the EndpointSlice description, creates a generated-name client pod, and retries the HTTP request over a bounded window until `http://broken-app:8080/` answers `ok`:

<details>
<summary>Show supplied selector repair and Service request</summary>

```bash
(
  [[ ${LAB_READY:-} == true ]] && declare -F lab >/dev/null || exit 1
  lab patch svc broken-app --type='merge' -p '{"spec":{"selector":{"app":"broken-app"}}}' || exit 1
  deadline=$((SECONDS + 45))
  until [[ $(lab get --request-timeout=15s endpointslices -l kubernetes.io/service-name=broken-app -o jsonpath='{range .items[*]}{range .endpoints[*]}{.conditions.ready}{"\n"}{end}{end}' | grep -cx true) -ge 2 ]]; do
    (( SECONDS < deadline )) || { echo 'Timed out waiting for 2 ready endpoints on broken-app.' >&2; exit 1; }
    sleep 2
  done
  lab describe endpointslices -l kubernetes.io/service-name=broken-app || exit 1
  client_t4=$(lab create -f - -o name <<'YAML'
apiVersion: v1
kind: Pod
metadata:
  generateName: client-
spec:
  restartPolicy: Never
  containers:
  - name: client
    image: busybox:1.36
    command: ["sleep", "300"]
YAML
  ) && [[ $client_t4 == pod/client-?* ]] || exit 1
  lab wait --for=condition=Ready "$client_t4" --timeout=90s || exit 1
  resp=""
  deadline=$((SECONDS + 30))
  until resp=$(lab exec --request-timeout=15s "$client_t4" -- wget -T 5 -qO- http://broken-app:8080/ 2>/dev/null) && [[ $resp == ok ]]; do
    (( SECONDS < deadline )) || { echo "Service check failed; got '${resp:-empty}' instead of 'ok'." >&2; exit 1; }
    sleep 2
  done
  printf '%s\n' "$resp"
)
```

</details>

**Check:** Show the Service selector, ready EndpointSlice addresses, and a live in-cluster HTTP request to `http://broken-app:8080/`:

```bash
lab get svc broken-app -o custom-columns='SVC:.metadata.name,SELECTOR:.spec.selector,PORT:.spec.ports[0].port,TARGET:.spec.ports[0].targetPort'
lab get endpointslices -l kubernetes.io/service-name=broken-app -o custom-columns='SLICE:.metadata.name,ADDRS:.endpoints[*].addresses[0],READY:.endpoints[*].conditions.ready'
( probe=$(lab create -f - -o name <<'YAML'
apiVersion: v1
kind: Pod
metadata:
  generateName: check-t4-
spec:
  restartPolicy: Never
  containers:
  - name: probe
    image: busybox:1.36
    command: ["sleep", "120"]
YAML
) && [[ $probe == pod/check-t4-?* ]] && trap 'lab delete "$probe" --ignore-not-found --wait=false >/dev/null 2>&1 || true' EXIT && lab wait --for=condition=Ready "$probe" --timeout=90s >/dev/null && lab exec --request-timeout=15s "$probe" -- wget -T 5 -qO- http://broken-app:8080/ )
```

Expected output: Service `broken-app` shows `SELECTOR` `map[app:broken-app]`, `PORT` `8080`, `TARGET` `http`; the EndpointSlice shows two Pod IPs with `READY` `true,true`; and the probe prints `ok`. If `SELECTOR` still shows `map[app:broken-api]`, `READY` does not show two `true` entries, or `wget` fails or prints anything other than `ok`, Task 4 is incomplete.

The configured response is `ok` from nginx through the Service. Record the actual response; a successful patch or ready client pod alone does not prove end-to-end routing.

- [ ] Proved the original service selector did not match the backend pod labels.
- [ ] Patched the service selector to `app: broken-app`.
- [ ] Confirmed the service has endpoints after the patch, and that their `Ready` condition is `true`.
- [ ] Tested traffic through `http://broken-app:8080/` from inside the namespace.

### Task 5: Diagnose a Repeated Container Exit

**Goal:** Create `crash-pod`, wait for a restarted `Running` container instance, capture its previous logs (`booting` and `configured failure`), and extract its last termination exit code (`1`) via JSONPath.

<details>
<summary>Hint</summary>

`lab logs crash-pod --previous` needs at least one completed restart (`restartCount >= 1`) and works reliably during the 30-second `Running` window of the restarted container.

</details>

Inspect the Pod command before creating it: once started, the container prints `booting`, sleeps 30 seconds, prints `configured failure`, and exits with code `1`. A sampled status does not have to display `CrashLoopBackOff` to prove a container exited.

```bash
cat <<'EOF' | lab apply -f -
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

`--previous` reads the container ID recorded in `lastState.terminated`, which is absent before the first container termination and can return `unable to retrieve container logs for containerd://...` (with exit status `0`, as verified in `v1.37.0` `kubelet_pods.go` and `server.go`) if the runtime cannot serve the exited container's log. The reference observation block below runs in a guarded subshell, waits (up to 120 seconds, using `--request-timeout=15s` per poll) until `RESTARTS` is at least `1` and the replacement instance is `Running`, retries `logs --previous` if that retrieval message appears, and prints the JSONPath exit code:

<details>
<summary>Solution: observe crash-pod previous logs and exit code</summary>

```bash
(
  [[ ${LAB_READY:-} == true ]] && declare -F lab >/dev/null || exit 1
  deadline=$((SECONDS + 120))
  until [[ $(lab get --request-timeout=15s pod crash-pod -o jsonpath='{.status.containerStatuses[0].restartCount}|{.status.containerStatuses[0].state.running.startedAt}') =~ ^[1-9][0-9]*\|.+ ]]; do
    (( SECONDS < deadline )) || { echo 'Timed out waiting for crash-pod restart.' >&2; exit 1; }
    sleep 2
  done
  lab get pod crash-pod &&
  lab describe pod crash-pod &&
  prev="" &&
  until prev=$(lab logs --request-timeout=15s crash-pod --previous 2>/dev/null) && [[ -n $prev && $prev != *'unable to retrieve container logs'* ]]; do
    (( SECONDS < deadline )) || { echo 'Timed out retrieving previous logs for crash-pod.' >&2; exit 1; }
    sleep 2
  done &&
  printf '%s\n' "$prev" &&
  lab get pod crash-pod -o jsonpath='{.status.containerStatuses[0].lastState.terminated.exitCode}{"\n"}'
)
```

</details>

**Check:** Show `crash-pod`'s restart count, last termination state, and previous container logs:

```bash
lab get pod crash-pod -o custom-columns='POD:.metadata.name,RESTARTS:.status.containerStatuses[0].restartCount,LAST_REASON:.status.containerStatuses[0].lastState.terminated.reason,LAST_EXIT:.status.containerStatuses[0].lastState.terminated.exitCode'
lab logs --request-timeout=15s crash-pod --previous
```

Expected output: `crash-pod` shows `RESTARTS` `>= 1`, `LAST_REASON` `Error`, `LAST_EXIT` `1`, and `logs --previous` prints `booting` followed by `configured failure`. If `RESTARTS` is `0`, `LAST_EXIT` is `<none>` or not `1`, or `--previous` fails or prints `unable to retrieve container logs ...` instead of both log lines, wait for a restarted `Running` window and rerun.

You do not need to repair `crash-pod`. Explain why `--previous` is required and why the evidence proves an in-container failure after startup rather than a scheduling, image, or mount problem.

- [ ] Recorded actual Pod/container state and a previous termination with exit code `1`; did not require a sampled `CrashLoopBackOff` status.
- [ ] Used `kubectl logs --previous` to inspect the terminated container instance.
- [ ] Retrieved the last exit code with JSONPath.
- [ ] Explained why the failure is inside the container process after startup.

### Task 6: Diagnose a Pending Pod

**Goal:** Create `pending-pod` requesting `100` CPU and `100Gi` memory, capture its `PodScheduled=False` condition and `FailedScheduling` Event, compare against node allocatable capacity, and confirm why logs cannot explain an unscheduled pod.

<details>
<summary>Hint</summary>

Wait until `PodScheduled` is `False` on `pending-pod`, then compare its requests in `lab describe pod pending-pod` against the node's `.status.allocatable` CPU and memory.

</details>

This task assumes a small cluster such as the single-node kind lab cluster, where no node can satisfy `100` CPU and `100Gi` memory; on a very large cluster the manifest could schedule. Always check scheduler Events rather than guessing from YAML alone.

```bash
cat <<'EOF' | lab apply -f -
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
        memory: "100Gi"
        cpu: "100"
EOF
```

Wait briefly for the scheduler to record either `PodScheduled=False` (with its `FailedScheduling` Event for this Pod's UID) or `PodScheduled=True` on a very large cluster, then inspect the pod, its Events, and node allocatable capacity:

<details>
<summary>Solution: inspect pending-pod scheduler evidence and node capacity</summary>

```bash
(
  [[ ${LAB_READY:-} == true ]] && declare -F lab >/dev/null || exit 1
  uid=$(lab get --request-timeout=15s pod pending-pod -o jsonpath='{.metadata.uid}') && [[ -n $uid ]] || exit 1
  deadline=$((SECONDS + 45))
  until sched=$(lab get --request-timeout=15s pod pending-pod -o jsonpath='{.status.conditions[?(@.type=="PodScheduled")].status}') &&
        [[ $sched == True || ( $sched == False && -n $(lab get --request-timeout=15s events --field-selector "involvedObject.uid=$uid,reason=FailedScheduling" -o name) ) ]]; do
    (( SECONDS < deadline )) || { echo 'Timed out waiting for scheduling outcome on pending-pod.' >&2; exit 1; }
    sleep 2
  done
  lab get pod pending-pod &&
  lab describe pod pending-pod &&
  lab get nodes &&
  lab get nodes -o jsonpath='{range .items[*]}{.metadata.name}{" allocatable cpu="}{.status.allocatable.cpu}{" memory="}{.status.allocatable.memory}{"\n"}{end}'
)
```

</details>

**Check:** Show `pending-pod`'s scheduling status, Events for its current UID, and log byte count (`kubectl logs` exits `0` with `0` bytes when `spec.nodeName` is empty, `v1.37.0` `pkg/registry/core/pod/strategy.go#L649-L653`):

```bash
lab get pod pending-pod -o custom-columns='POD:.metadata.name,NODE:.spec.nodeName,PHASE:.status.phase,SCHEDULED:.status.conditions[?(@.type=="PodScheduled")].status,REASON:.status.conditions[?(@.type=="PodScheduled")].reason'
uid=$(lab get pod pending-pod -o jsonpath='{.metadata.uid}') && [[ -n $uid ]] && lab get events --field-selector "involvedObject.uid=$uid" -o custom-columns='TYPE:.type,REASON:.reason,MESSAGE:.message'
lab logs --request-timeout=15s pending-pod | wc -c
```

Expected output on the kind lab cluster: `pending-pod` shows `NODE` `<none>`, `PHASE` `Pending`, `SCHEDULED` `False`, `REASON` `Unschedulable`; the Event table for that Pod UID shows `Warning`, `FailedScheduling`, `0/1 nodes are available: ... Insufficient cpu ... Insufficient memory`; and `lab logs` outputs `0` bytes. If `NODE` is populated and `SCHEDULED` is `True`, the cluster had enough capacity to schedule `pending-pod` (record that the intended failure was not reproduced rather than claiming `FailedScheduling`); if `pending-pod` is missing or no `FailedScheduling` Event has appeared yet on a small cluster, wait a few seconds and rerun.

On the single-node kind cluster, `describe pod` reports a `FailedScheduling` Event such as `0/1 nodes are available: 1 Insufficient cpu, 1 Insufficient memory.` while the node allocatable line shows far less capacity (for example `allocatable cpu=4 memory=16367500Ki`). Connect the observed `FailedScheduling` message to the node's allocatable resources and propose a repair (adjusting requests or adding capacity) rather than restarting the pod.

- [ ] Recorded whether the Pod remained unscheduled on this cluster.
- [ ] Captured the actual `FailedScheduling` message, or documented that the intended failure was not reproduced.
- [ ] Explained why logs are not useful for an unscheduled pod.
- [ ] Proposed a repair that addresses requests or capacity rather than restarting the pod.

### Cleanup

Remove only what Setup created: this run's kind cluster (which removes the worked examples and every exercise object) and the run's private directory. Every destructive operand carries its own variable guard, and the function refuses to run unless this session created the cluster, `LAB_CLUSTER` matches the name Setup derives from the `mktemp` directory in `LAB_DIR`, and Docker still answers from the daemon Setup recorded in `$LAB_DIR/docker-id`. Otherwise it deletes the cluster through the run's kubeconfig with the Docker provider, checks that kind can list clusters, confirms that kind no longer lists it, and only then removes the kubeconfig file and the empty directory together with the run's `kubectl` cache. It never touches another kind cluster or your usual kubeconfig. Copying this block alone into a new terminal prints a message and touches nothing.

```bash
lab_cleanup() {
  local clusters daemon recorded extra
  [[ ${LAB_CREATED:-} == true && -n ${LAB_CLUSTER:-} && -d ${LAB_DIR:-} && ${LAB_DOCKER_HOST:-} == unix://* && -n ${LAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $LAB_DIR =~ ^/tmp/cka-method\.[[:alnum:]]{8}$ ||
    $LAB_CLUSTER != "cka-method-$(printf %s "${LAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$LAB_DIR and $LAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"${LAB_DIR:?run the Setup block first}/docker-id") || [[ -z $recorded || $recorded != "$LAB_DOCKER_ID" ]]; then
    echo "The daemon record $LAB_DIR/docker-id is missing or differs from LAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(DOCKER_HOST="${LAB_DOCKER_HOST:?run the Setup block first}" command docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run lab_cleanup again." >&2; return 1
  fi
  DOCKER_HOST="${LAB_DOCKER_HOST:?run the Setup block first}" KIND_EXPERIMENTAL_PROVIDER=docker command kind delete cluster --name "${LAB_CLUSTER:?run the Setup block first}" --kubeconfig "${LAB_DIR:?run the Setup block first}/kubeconfig" || return
  if ! clusters=$(DOCKER_HOST="${LAB_DOCKER_HOST:?run the Setup block first}" KIND_EXPERIMENTAL_PROVIDER=docker command kind get clusters); then
    echo "Cannot list kind clusters; kept $LAB_DIR until deletion of $LAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$LAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $LAB_CLUSTER; run lab_cleanup again." >&2; return 1
  fi
  [[ ${LAB_DIR:-} =~ ^/tmp/cka-method\.[[:alnum:]]{8}$ ]] && rm -rf -- "${LAB_DIR:?run the Setup block first}/cache" && rm -f -- "${LAB_DIR:?run the Setup block first}/kubeconfig" "${LAB_DIR:?run the Setup block first}/kubeconfig.lock" && if ! extra=$(find "${LAB_DIR:?run the Setup block first}" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $LAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "${LAB_DIR:?run the Setup block first}/docker-id" && rmdir -- "${LAB_DIR:?run the Setup block first}" || { [[ ${LAB_DIR:-} =~ ^/tmp/cka-method\.[[:alnum:]]{8}$ && -d $LAB_DIR && -n ${recorded:-} ]] && printf '%s\n' "$recorded" > "${LAB_DIR:?run the Setup block first}/docker-id"; false; } || return
  echo "Removed kind cluster $LAB_CLUSTER and $LAB_DIR."
  unset LAB_READY LAB_CREATED LAB_CLUSTER LAB_DIR LAB_DOCKER_HOST LAB_DOCKER_ID lab_minor POD_NAME CRASH_DEMO
  unset -f lab
}
if ! lab_cleanup; then
  echo "lab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
  false
fi
```

There is no automatic `EXIT` cleanup: interrupting diagnosis must not silently delete your exercise cluster.

- **Extra files in `$LAB_DIR`:** if `rmdir` fails or extra files are reported, move your own files out, leave `docker-id` in place, and run Cleanup again.
- **Corrupt or locked kubeconfig:** if kind reports `failed to update kubeconfig`, remove the run's kubeconfig and lock with `[[ ${LAB_DIR:-} =~ ^/tmp/cka-method\.[[:alnum:]]{8}$ ]] && rm -f -- "${LAB_DIR:?run the Setup block first}/kubeconfig" "${LAB_DIR:?run the Setup block first}/kubeconfig.lock"` and run Cleanup again.
- **Wrong Docker daemon:** switch your local Docker context or `LAB_DOCKER_HOST` back so `DOCKER_HOST="$LAB_DOCKER_HOST" command docker info --format '{{.ID}}'` matches the recorded ID, then run Cleanup again.
- **If you lose the Bash session:** recover in a new shell using the `LAB_DIR=...`, `LAB_CLUSTER=...`, `LAB_DOCKER_HOST=...`, and `LAB_DOCKER_ID=...` values Setup printed (or list `/tmp/cka-method.*`, derive `LAB_CLUSTER=cka-method-` plus the directory suffix in lower case, set `LAB_DOCKER_HOST` to your local `unix://` daemon, and read `LAB_DOCKER_ID=$(<"$LAB_DIR/docker-id")` — never read the current daemon instead; skip any directory missing `docker-id`). Switch Docker back to the daemon recorded in `$LAB_DIR/docker-id`, then run `lab_clusters=$(DOCKER_HOST="$LAB_DOCKER_HOST" KIND_EXPERIMENTAL_PROVIDER=docker command kind get clusters)` and verify it succeeded:
  - If `$LAB_CLUSTER` is listed, set `LAB_CREATED=true` and run the Cleanup block.
  - If the listing succeeded and `$LAB_CLUSTER` is already gone (for example, Cleanup deleted the cluster earlier but retained `$LAB_DIR` because of extra files or a kubeconfig error), move any personal files out of `$LAB_DIR` and remove only the remaining lab files with `[[ ${LAB_DIR:-} =~ ^/tmp/cka-method\.[[:alnum:]]{8}$ && -f $LAB_DIR/docker-id ]] && { kept_id=$(<"${LAB_DIR:?set LAB_DIR first}/docker-id"); rm -rf -- "${LAB_DIR:?set LAB_DIR first}/cache" && rm -f -- "${LAB_DIR:?set LAB_DIR first}/kubeconfig" "${LAB_DIR:?set LAB_DIR first}/kubeconfig.lock" "${LAB_DIR:?set LAB_DIR first}/docker-id" && rmdir -- "${LAB_DIR:?set LAB_DIR first}" && unset LAB_DIR LAB_CLUSTER LAB_DOCKER_HOST LAB_DOCKER_ID LAB_CREATED LAB_READY kept_id || { [[ -d ${LAB_DIR:-} && -n ${kept_id:-} ]] && printf '%s\n' "$kept_id" > "${LAB_DIR:?set LAB_DIR first}/docker-id"; false; }; }`. Do this only for a run directory and cluster you know this exercise created.

### Exercise Reflection

After cleanup, write a brief troubleshooting note covering: initial symptom, first failing layer, the evidence command that proved it, the smallest repair, and the validation command.

### Card A: The first command for a CrashLoopBackOff pod is to delete it so Kubernetes recreates a clean pod.

<details>
<summary>Reveal the failure layer and next action</summary>

**False.** Failure layer: container startup and process execution lifecycle. Deleting a controller-managed pod destroys that Pod object's previous container logs and restart history on the node, and the controller creates a replacement that hits the same defect. Next action: inspect container state, termination exit codes, and Events with `kubectl describe pod POD_NAME -n NAMESPACE`, then read previous logs with `kubectl logs POD_NAME -n NAMESPACE --previous` (general syntax).

</details>

### Card B: A successful DNS lookup for a ClusterIP Service proves the backend pods are ready.

<details>
<summary>Reveal the failure layer and next action</summary>

**False.** Failure layer: service discovery versus EndpointSlice population and pod readiness. Cluster DNS lookup for a ClusterIP Service confirms only that the name resolves to the Service virtual IP (headless and ExternalName Services resolve differently); it does not check whether any backend pod matches the selector or passes readiness probes. Next action: run `kubectl describe endpointslices -n NAMESPACE -l kubernetes.io/service-name=SERVICE_NAME` to check addresses and `Ready` conditions, and compare `kubectl get svc SERVICE_NAME -n NAMESPACE -o yaml` against pod labels (general syntax).

</details>

### Card C: kubectl top is the first command for an OOMKilled pod, before kubectl describe pod.

<details>
<summary>Reveal the failure layer and next action</summary>

**False.** Failure layer: point-in-time metrics versus historical container termination status. `kubectl top` (when a metrics API provider is installed) reports sampled usage for currently running containers and cannot prove the termination reason or peak memory at the instant of OOM kill. Next action: run `kubectl describe pod POD_NAME -n NAMESPACE` to check `Last State` for `Reason: OOMKilled` and `Exit Code: 137`, then inspect requests and limits with `kubectl get pod POD_NAME -n NAMESPACE -o yaml` (general syntax).

</details>

### Card D: Empty endpoints mean CoreDNS is down, so read CoreDNS logs before the Service selector.

<details>
<summary>Reveal the failure layer and next action</summary>

**False.** Failure layer: label selector matching and EndpointSlice reconciliation versus cluster DNS. The EndpointSlice controller populates backend addresses by matching the Service selector against eligible non-terminal pods in the same namespace that have an IP in a Service-supported address family and an existing Node (when `publishNotReadyAddresses` is `false`), independent of CoreDNS. Next action: inspect `kubectl get svc SERVICE_NAME -n NAMESPACE -o yaml`, list pod labels with `kubectl get pods -n NAMESPACE --show-labels`, and check EndpointSlice readiness conditions before inspecting CoreDNS (general syntax).

</details>

**Success Criteria**: Verify each troubleshooting resolution using cluster events, workload lifecycle states, and verified network reachability before concluding your practice.

- [ ] Recorded the first symptom without exaggerating it.
- [ ] Named the first failing layer for each broken object.
- [ ] Matched each fix to evidence rather than to a guess.
- [ ] Designed a short exam-time troubleshooting plan that preserves evidence, protects time, and proves the fix before moving to the next task.
- [ ] Validated the service path, not only pod status.
- [ ] Cleaned up all exercise resources.

---

## Learner check

> The hands-on exercise defines `lab` to keep its supplied commands on its own kind cluster and `troubleshoot` namespace. Run those blocks and the worked examples in Sections 1.5, 3.6, and 4.2 in the same Bash session after a successful Setup. The helper is for this exercise only.

You are evaluating an `OOMKilled` pod before raising its memory limit. Which `kubectl` command shows per-container CPU and memory usage from the metrics API, and why should you run it after reading `kubectl describe pod` rather than before?

---

## Sources

All Kubernetes documentation links below are pinned to Kubernetes 1.37 (`v1-37.docs.kubernetes.io`) and verified against `v1.37.0` source code, release CHANGELOGs, and kind `v0.33.0` on 2027-01-02: <!-- exam-version-literal: historical 1.37 -->

- [Linux Foundation: Certified Kubernetes Administrator (CKA)](https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/) — Troubleshooting is 30% of the 2-hour performance-based exam based on Kubernetes v1.37. <!-- exam-version-literal: historical 1.37 -->
- [Version Skew Policy: kubectl](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl) — `kubectl` is supported within one minor version (older or newer) of `kube-apiserver`.
- [Kubernetes Components](https://v1-37.docs.kubernetes.io/docs/concepts/overview/components/) — Control-plane (`kube-apiserver`, `etcd`, `kube-scheduler`, `kube-controller-manager`, `cloud-controller-manager`) and node (`kubelet`, `kube-proxy`, container runtime) responsibilities.
- [Network Plugins](https://v1-37.docs.kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/) and [Storage Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/volumes/) — CNI pod networking plugins and CSI controller attachment vs. node-side staging/mounting.
- [Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/), [Init Containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/init-containers/), and [Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#pod-selection-for-kubelet-eviction) — Pod phases (`#pod-phase`), `PodConditions` including `PodReadyToStartContainers` (`#pod-conditions`), init-container execution during `Pending`, container restart backoff (`#container-restarts`), and kubelet eviction selection by requests, usage, and priority.
- [Debug Running Pods](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/) — `describe`, `logs`, Events, `exec`, and ephemeral containers (`#ephemeral-container`).
- [Debug Services](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/) — Service debugging flow, EndpointSlices (`#does-the-service-have-any-endpointslices`), and `targetPort` verification.
- [Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/) and [Service v1 API](https://v1-37.docs.kubernetes.io/docs/reference/kubernetes-api/core/service-v1/) — Service types, `ExternalName` CNAME resolution, `targetPort` defaulting to `port`, `spec.publishNotReadyAddresses`, and deprecated v1 `Endpoints` (`#endpoints`).
- [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/) — `ready`, `serving`, `terminating` draining fallback (`#terminating`), and `publishNotReadyAddresses`; verified in `v1.37.0` `staging/src/k8s.io/endpointslice/reconciler.go`, `utils.go`, `util/controller_utils.go`, and `pkg/printers/internalversion/printers.go`.
- [DNS for Services and Pods](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/dns-pod-service/#a-aaaa-records) — Cluster DNS A/AAAA and SRV records for normal (ClusterIP) and headless Services and Pods.
- [Network Policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/) and [Resource Quotas](https://v1-37.docs.kubernetes.io/docs/concepts/policy/resource-quotas/) — `podSelector`, `policyTypes` defaulting, additive rules, node-local ingress allowance, CNI enforcement requirement, and admission-time quota rejection.
- [Persistent Volumes](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/) and [Storage Classes: Volume Binding Mode](https://v1-37.docs.kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode) — PVC binding vs. node mounting and `WaitForFirstConsumer` scheduler-coordinated binding (`v1.37.0` `pkg/scheduler/framework/plugins/volumebinding/volume_binding.go`).
- [ConfigMaps](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#using-configmaps-as-environment-variables) and [Object Names and IDs](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/names/#names) — `envFrom` ConfigMap consumption and `generateName` (including HTTP 409 conflict behavior).
- [Logging Architecture](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/logging/) and [System Logs: Log Query](https://v1-37.docs.kubernetes.io/docs/concepts/cluster-administration/system-logs/#log-query) — Container stdout/stderr logging and Node Log Query; kubelet `enableDebuggingHandlers`, `enableSystemLogHandler`, `enableSystemLogQuery`, and `/logs/*` -> `nodes/log` mapping verified in `v1.37.0` `pkg/kubelet/server/server.go#L364-L368`, `pkg/kubelet/apis/config/v1beta1/defaults.go`, and `pkg/kubelet/server/auth.go#L119-L126`.
- [Kubernetes API Health Endpoints](https://v1-37.docs.kubernetes.io/docs/reference/using-api/health-checks/) — `/readyz?verbose` API server health inspection.
- [kube-apiserver reference](https://v1-37.docs.kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/) — `--event-ttl` default `1h0m0s`.
- [kubeadm Implementation Details](https://v1-37.docs.kubernetes.io/docs/reference/setup-tools/kubeadm/implementation-details/) — Control-plane static pods under `/etc/kubernetes/manifests` and host `kubelet` service.
- [Configure Access to Multiple Clusters](https://v1-37.docs.kubernetes.io/docs/tasks/access-application-cluster/configure-access-multiple-clusters/) and [`kuberc`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/kuberc/) — Kubeconfig contexts, namespaces, and disabling user command defaults with `KUBERC=off`.
- [Troubleshooting Clusters](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/) — Official node and control-plane troubleshooting guide.
- [`kubectl describe`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_describe/), [`kubectl logs`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/), [`kubectl events`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_events/), [`kubectl wait`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_wait/#examples), [`kubectl debug`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_debug/), and [`kubectl rollout status`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_status/) — Verified in `v1.37.0` source: `staging/src/k8s.io/kubectl/pkg/describe/describe.go` (Pod `Conditions:` prints `Type` and `Status` only), `pkg/cmd/describe/describe.go` (`--show-events` single vs. multi/prefix), `pkg/polymorphichelpers/logsforobject.go` and `pkg/cmd/util/podcmd/podcmd.go` (default container annotation vs. `spec.containers[0]` fallback and multi-pod Deployment selection), [`pkg/registry/core/pod/strategy.go#L649-L653`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/pod/strategy.go#L649-L653) and [`pkg/registry/core/pod/rest/log.go#L102-L106`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/core/pod/rest/log.go#L102-L106) (`LogLocation` returns empty location with exit `0` when `spec.nodeName` is empty), [`pkg/kubelet/kubelet_pods.go#L1560-L1668`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet_pods.go#L1560-L1668) and [`pkg/kubelet/server/server.go#L915-L919`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/server/server.go#L915-L919) (`--previous` uses `lastState.terminated.containerID`; zero-byte flush before runtime log read yields HTTP 200 on runtime log errors), `pkg/cmd/events/events.go` (`eventTime()` ordering), and `pkg/cmd/debug/debug.go` (no `--dry-run`, default `general` profile).
- [CHANGELOG-1.33](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.33.md) (`#130098` v1 Endpoints deprecation), [CHANGELOG-1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) (`#137145`, `#136411`, `#136973`, `#135874`, `#134660`, `#137544`), and [CHANGELOG-1.37](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) (`#140488`, `#135300`, kubelet log endpoint HTTP method restrictions).
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — Pinned `kindest/node:v1.37.0` digest also recorded in `docs/pins/kubernetes.yaml`.

## Next Module

Continue to [Module 5.2: Application Failures](../module-5.2-application-failures/) to learn how to troubleshoot pods, deployments, probes, configuration errors, and application-level failures in more depth.
