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

> **Complexity**: `[MEDIUM]` - Foundation for every CKA troubleshooting task and for real production response work
>
> **Time to Complete**: 50-65 minutes — an unmeasured planning estimate for the full reading, exercise, and reflection; lab cluster creation is excluded.
>
> **Prerequisites**: Parts 1-4 completed, including cluster architecture, workloads, networking, storage, and basic kubectl fluency
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Lesson checked against Kubernetes 1.37 documentation, release notes, and source on 2026-11-29; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

---

## Learning Outcomes

This module practices the following workload troubleshooting skills:

- **Apply** a systematic troubleshooting loop that moves from symptom capture to hypothesis testing, repair, and validation without random changes.
- **Distinguish** configuration defects in the supplied workload spec from symptoms actually reported by the cluster.
- **Evaluate** pod descriptions, Events, previous container logs, termination status, Service selectors, EndpointSlices, and node capacity to choose the next workload investigation step.
- **Validate** the repaired workload through its Service and explain an observed container exit or scheduling refusal using evidence.
- **Design** a short exam-time troubleshooting plan that protects time, preserves evidence, and proves the fix before moving to the next task.

The wider node, control-plane, network, and storage material is introductory guidance, not a set of failures demonstrated by this exercise. The hosted scenario link and duration metadata do not independently validate its behavior or the time estimate.

---

## Why This Module Matters

Consider this hypothetical scenario: Mira, an invented platform engineer, is on call when a rollout begins failing during a payment-service release. The dashboard says error rate is rising, the deployment controller says progress has stalled, and three teammates are already suggesting fixes in chat. One person wants to restart every pod, another wants to roll back immediately, and another says the problem must be DNS because that was the last incident they remember. If Mira follows the loudest guess, she may erase the evidence, make the outage wider, and still not know what actually failed.

Kubernetes troubleshooting rewards disciplined curiosity more than command memorization. The cluster is constantly reconciling desired state into actual state, so every failure leaves clues in different places: scheduler events, kubelet events, container logs, endpoint objects, node conditions, controller status, and sometimes the raw object spec. The operator's job is to read those clues in the right order, form a small hypothesis, test it, and change only the thing that evidence supports.

This matters on the CKA because [troubleshooting is a large exam domain and the time pressure is real](https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/). It matters even more in production because the first five minutes of an incident often determine whether the team learns quickly or scatters into disconnected guesses. A repeatable method gives you a calm path through noisy symptoms, and it lets another engineer follow your reasoning after the fix.

> **The Emergency Room Analogy**
>
> A strong emergency-room physician does not start with surgery because a patient says "it hurts." They stabilize, observe symptoms, check vital signs, order targeted tests, decide which system is failing, and only then treat. Kubernetes troubleshooting works the same way. You start with the visible symptom, gather low-risk evidence, isolate the failing layer, then apply the smallest fix that addresses the diagnosed cause.

Before the commands begin, confirm that your `kubectl` client is available and pointed at the intended cluster. `kubectl` is supported within one minor version (older or newer) of the API server, so the client you practise with should match the cluster minor or sit one minor either side of it. For the `lab` blocks in Sections 1.5, 3.6, 4.2 and the exercise, run [Setup](#setup) once and keep that Bash session open. These blocks use the exercise's disposable kind cluster. Other examples use full `kubectl` commands with placeholders.

```bash
kubectl version --client
```

---

## Part 1: Think Like an Investigator Before You Think Like an Operator

Troubleshooting begins before the first command because the most expensive mistakes are usually thinking mistakes. A learner who knows twenty kubectl commands but lacks a process will often bounce between logs, YAML, restarts, and edits without knowing which clue matters. A disciplined operator first decides what kind of evidence would separate one possible cause from another.

The process in this module uses five verbs: observe, isolate, inspect, repair, and validate. These are deliberately plain words because they map to actions you can perform under pressure. Observe the symptom without changing it, isolate the layer where the failure first appears, inspect the most relevant evidence at that layer, repair the smallest confirmed cause, and validate from the user's point of view rather than from the command that made the change.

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

The old four-step version of this process said identify, isolate, diagnose, and fix. That is still useful, but the added validation step prevents a common production failure: stopping when the pod turns green even though the service still has no endpoints or the application still returns errors. A Kubernetes object can look healthy in one view while the complete request path is still broken.

A good troubleshooting session also preserves a timeline. You do not need a formal incident document during a CKA task, but you should mentally track what changed, what you observed before the change, and what proved the fix. In production, that habit becomes the foundation for handoffs, post-incident review, and preventing repeat failures.

### 1.1 Observe the Symptom Without Mutating the Cluster

The first observation pass should be broad, fast, and read-only. You want to know whether the problem is isolated to one namespace, one workload, one node, or the entire cluster. This pass should not include `delete`, `edit`, `rollout restart`, or any command that changes state, because those commands can hide the original failure.

```bash
kubectl get nodes -o wide
kubectl get pods -A -o wide
kubectl get events -A --sort-by='.lastTimestamp' | tail -30
kubectl -n kube-system get pods -o wide
```

The output of these commands gives you a rough map. If every namespace shows pods stuck in `Pending`, the scheduler or cluster capacity may be involved. If only one deployment is crashing, the first broken layer is likely workload-specific. If many pods on one node are `Unknown` or `ContainerStatusUnknown`, the node-to-control-plane path deserves attention before you inspect application logs.

| Observation | What It Suggests | Safer Next Step |
|---|---|---|
| One new pod is `ImagePullBackOff` | Image name, tag, registry, or pull secret issue | `kubectl describe pod <pod> -n <ns>` |
| Many pods are `Pending` across namespaces | Capacity, taints, scheduler, or node availability issue | `kubectl describe pod <pod> -n <ns>` and `kubectl describe node <node>` |
| Pods on one node are `Unknown` | Kubelet, node network, runtime, or node health issue | `kubectl describe node <node>` before restarting workloads |
| Service returns connection refused | Endpoint, target port, readiness, or app listener issue | `kubectl get endpointslices -n <ns> -l kubernetes.io/service-name=<svc>` |
| `kubectl` is slow or times out | API server, etcd, control plane, or network path issue | [`kubectl get --raw='/readyz?verbose'`](https://kubernetes.io/docs/reference/using-api/health-checks/) if the API responds |

A precise symptom is more valuable than a dramatic symptom. "The app is down" is too broad to test. "Requests to `checkout.default.svc.cluster.local:8080` time out from the frontend pod, while direct requests to the checkout pod IP succeed" is specific enough to separate service routing from application health.

> **Pause and predict:** A teammate suggests immediately removing a failing workload instance so the controller recreates it from scratch. Decide what specific diagnostic evidence premature removal would destroy, and determine which first read-only command you should run for a pod in CrashLoopBackOff versus a Service that receives no traffic.

<details>
<summary>Answer</summary>

Prematurely terminating the pod destroys previous container logs and restart-count history that would explain the failure. If the pod was stuck in an image pull failure, recreation simply generates another identical failure event. For `CrashLoopBackOff`, the strongest first read-only command is `kubectl describe pod <pod> -n <namespace>` because Events and container state show whether the failure stems from an application exit, probe failure, or missing configuration. For a Service with no traffic, the strongest first command is `kubectl get endpointslices -n <namespace> -l kubernetes.io/service-name=<svc>` because a Service without backend endpoints cannot route incoming packets even when the Service object itself exists. If addresses are listed, read their conditions next (`kubectl describe endpointslices -n <namespace> -l kubernetes.io/service-name=<svc>`): an address can be present but not ready. The older `kubectl get endpoints` still works, but the v1 Endpoints API is deprecated since Kubernetes 1.33 and the command prints a deprecation warning. <!-- exam-version-literal: historical 1.33 -->

</details>

Disciplined operators gather non-mutating cluster observations before modifying any live objects, preserving valuable runtime context and establishing verified factual baselines that guide every subsequent troubleshooting choice.

### 1.2 Confirm the Cluster, Context, and Namespace

Evidence is only useful if it comes from the cluster and namespace the task is about. CKA tasks name the cluster or context to use, and many wrong answers come from correct commands run against the wrong context or the `default` namespace. Confirm where you are before you read output, and pass `-n <namespace>` explicitly instead of trusting the context's default namespace.

```bash
kubectl config current-context
kubectl config view --minify -o jsonpath='{..namespace}{"\n"}'
kubectl get pods -n <namespace> -o wide
```

An empty namespace from the second command means the context uses `default`. If a pod you expect is missing, check the namespace and context before concluding that it was deleted.

### 1.3 Isolate by Layer, Not by Guess

Isolation means reducing the search space without yet claiming root cause. Kubernetes problems usually cross object boundaries, so the failing object is not always the faulty object. A service can be correct while its selector points at no ready pods. A pod can be healthy while a network policy blocks traffic. A deployment can be stalled because the underlying pod template references a missing secret.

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
│  Start with the widest observed symptom, then drill down only where evidence  │
│  points. Do not inspect application logs for a pod that has never scheduled.  │
└──────────────────────────────────────────────────────────────────────────────┘
```

The layer model prevents wasted commands. If a pod is still `Pending`, inspect `describe` and Events first because the application container may not have started yet, so logs may be absent or not yet useful. If a service has no endpoints, testing DNS first may prove only that DNS resolves the service name, not that the service can send traffic anywhere. If the API server is intermittently unreachable, editing deployment YAML may be irrelevant because the control plane itself may be the first failure.

| Failure Layer | Typical Evidence | Commands That Usually Help |
|---|---|---|
| Application | Process exits, HTTP errors, dependency failures, bad config values | `kubectl logs`, `kubectl exec`, app health endpoint checks |
| Container | Bad command, missing binary, wrong environment, OOM kill | `kubectl describe pod`, `kubectl logs --previous`, JSONPath status |
| Pod | Image pull, volume mount, probe failure, missing ConfigMap or Secret | `kubectl describe pod`, `kubectl get pod -o yaml` |
| Service | No endpoints, wrong selector, wrong targetPort, endpoints listed but not ready | `kubectl get svc`, `kubectl describe endpointslices`, label comparison |
| Node | `NotReady`, pressure conditions, kubelet or runtime failure | `kubectl describe node`, `journalctl -u kubelet` (or a node log query, Part 3.7), runtime status |
| Cluster | API timeout, scheduler failure, controller loops not reconciling | `kubectl get --raw='/readyz?verbose'`, kube-system pod logs |

### 1.4 Inspect Evidence in an Order That Matches the Lifecycle

A pod moves through a lifecycle, and the diagnostic order should follow that lifecycle. First ask whether Kubernetes accepted the desired state. Then ask whether the scheduler placed the pod. Then ask whether [the kubelet could mount its volumes, create the pod sandbox and network, and pull its images. Then ask whether the container process started, stayed alive, and became ready.](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/) Only after those checks should you decide that the application itself is misbehaving.

```text
POD LIFECYCLE DIAGNOSTIC ORDER (read the evidence top to bottom)

  Stage                            Typical evidence when it fails
  1. API accepted the object   ->  apply/create error, admission or quota rejection
  2. Scheduled to a node       ->  FailedScheduling event, PodScheduled=False
  3. Volumes attached, mounted ->  FailedMount / FailedAttachVolume, missing PVC,
                                   ConfigMap, or Secret
  4. Sandbox and network ready ->  PodReadyToStartContainers=False (with a message),
                                   CNI errors in Events
  5. Images pulled             ->  ErrImagePull, ImagePullBackOff
  6. Containers start, stay up ->  CreateContainerConfigError, CrashLoopBackOff,
                                   exit codes in Last State
  7. Ready for Service traffic ->  Ready=False, readiness probe Unhealthy events

  A Running pod can still be not Ready, and then it is not used for Service traffic.
```

The `PodReadyToStartContainers` condition marks stage 4: the kubelet sets it once the pod sandbox exists and its network is configured, before image pulls. It became stable (GA) in Kubernetes 1.37, which also added a diagnostic message when its status is `False`, for example `pod sandbox has no IP address` or `no pod sandbox exists`. For a pod stuck in `ContainerCreating`, that condition separates a sandbox or CNI problem from a slow image pull. <!-- exam-version-literal: historical 1.37 -->

The lifecycle order is why `describe` is so powerful. It combines scheduling events, kubelet events, container state, volume information, conditions, and recent warnings in one place. Logs are still essential, but logs answer "what did the container process say?" They do not answer "why did the pod never mount its secret?" or "why did the scheduler reject every node?"

### 1.5 Repair the Smallest Confirmed Cause

The best repair is the smallest change that directly addresses the confirmed cause. If a deployment references `nginx:latestt`, set the image to a valid tag; do not rebuild the deployment from memory. If a service selector is `app: api` while pods are labeled `app: backend`, change one side intentionally; do not recreate the namespace. Small repairs reduce risk, make validation easier, and preserve the reasoning chain for review.

For practice, run the **first** [Setup](#setup) block below and confirm it succeeded. Use only its disposable kind cluster and `troubleshoot` namespace. Keep the cluster for [Section 3.6](#36-in-pod-network-and-dns-tests). Never substitute your usual context or a shared cluster.

Read the fixture first. Which image tag is wrong? Which [ConfigMap](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/configmap/#using-configmaps-as-environment-variables) must supply `MODE`? Compare the Pod label with the Service selector. Run the entire block together so a failed creation stops the repairs.

```bash
(
  [[ ${LAB_CREATED:-} == true ]] && declare -F lab >/dev/null || exit 1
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

Expect a completed rollout and `production` from the container. The Service selector should change from `app=api` to `app=web`. Section 3.6 tests whether traffic actually reaches nginx. If setup stops or a [name is taken](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/names/#names), leave the existing objects alone. Use [Cleanup](#cleanup) for this disposable run and start with a fresh Setup before repeating the repair.

In production, a repair should usually have a rollback path. On the CKA, the rollback path may simply be knowing the exact command you ran and verifying the result immediately. In a team environment, it means recording the change, using version-controlled manifests when possible, and resisting the temptation to make multiple speculative fixes at once.

### 1.6 Validate the Workload Path, Not Just the Object Status

Validation should match the original symptom. If the symptom was "frontend cannot call backend," then seeing the backend pod `Running` is not enough. You need to test from a similar source pod, through the same service name, port, and protocol that failed. If the symptom was "deployment rollout is stuck," then `kubectl rollout status` is a better validation command than a one-time `kubectl get pods`.

```bash
kubectl rollout status deployment/backend -n prod --timeout=90s
kubectl get pods -n prod -l app=backend -o wide
kubectl get endpointslices -n prod -l kubernetes.io/service-name=backend
kubectl exec -n prod deploy/frontend -- wget -qO- http://backend:8080/healthz
```

Validation also includes checking that the fix did not create a new failure. A pod that restarts successfully but whose endpoint turns not ready because readiness now fails is not fixed. A service that starts routing traffic after you loosen a selector may now route to unrelated pods. Validate the path that users or dependent workloads actually use whenever you can.

---

## Part 2: The Kubernetes Component Map

A component map turns symptoms into search directions. You do not need to memorize every internal detail of each component, but you should know which component owns each stage of the request or lifecycle. This knowledge is what lets you avoid checking CoreDNS for a pod that never scheduled or checking application logs for a service selector mismatch.

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                            COMPONENT FAILURE MAP                             │
│                                                                              │
│  SYMPTOM OR OBSERVATION                 CHECK THESE COMPONENTS FIRST          │
│  ─────────────────────────────────────────────────────────────────────────   │
│                                                                              │
│  Pods not scheduling                  → kube-scheduler, node resources        │
│  Pods stuck Pending                   → scheduler, taints, affinity, quotas   │
│  Pods stuck ContainerCreating         → kubelet, image pull, volumes, CSI     │
│  Pods CrashLoopBackOff                → container process, probes, app config │
│  Pods Running but not Ready           → readiness probe, app listener, deps   │
│  Pods cannot communicate              → CNI, NetworkPolicy, DNS, routes       │
│  Services have no endpoints           → selector, pod labels, namespace       │
│  Endpoints listed but not ready       → readiness probe, app listener         │
│  Services route to wrong pods         → selector too broad or stale labels    │
│  kubectl times out                    → API server, etcd, control plane path  │
│  Node NotReady                        → kubelet, runtime, network, pressure   │
│  Persistent volume issues             → PVC, PV, StorageClass, CSI driver     │
│                                                                              │
└──────────────────────────────────────────────────────────────────────────────┘
```

This map is not a replacement for evidence. It is a shortcut for choosing the next useful evidence source. For example, `CrashLoopBackOff` points toward container and application evidence, but the immediate cause could still be a failed liveness probe killing a healthy-but-slow application. That is why you inspect both Events and previous logs before declaring the cause.

### 2.1 Control Plane Components and Their Failure Shapes

[Control plane failures usually affect many workloads or make the cluster stop reconciling.](https://kubernetes.io/docs/concepts/overview/components/) [If the API server is down, nearly every kubectl command fails. If the scheduler is down, existing pods may keep running but new pods stay unscheduled. If the controller manager is down, deployments, replica sets, jobs, and endpoint updates may stop moving toward desired state.](https://kubernetes.io/docs/concepts/overview/components/)

| Component | What It Owns | Failure Shape | Useful First Evidence |
|---|---|---|---|
| kube-apiserver | Kubernetes API, admission, authentication, object writes | `kubectl` timeouts, errors, or failed object creation | `kubectl get --raw='/readyz?verbose'` |
| etcd | Durable cluster state for API objects | API errors, stale reads, failed writes, control plane instability | API server logs and readiness output |
| kube-scheduler | Assigning unscheduled pods to nodes | Pods remain `Pending` with scheduling events | `kubectl describe pod <pod>` |
| kube-controller-manager | Reconciliation for deployments, jobs, endpoints, nodes | Desired state stops converging after objects are accepted | kube-system pod logs and object status |
| cloud-controller-manager | Cloud load balancers, routes, cloud node integration | LoadBalancer pending, cloud routes missing | cloud-controller logs and service events |

A control plane component can fail silently from the perspective of one application. A single deployment stuck with `ProgressDeadlineExceeded` may look application-specific until you notice new pods in other namespaces are also not scheduling or controllers are not creating replacement pods. The broader your symptom, the more you should suspect shared components.

### 2.2 Node Components and Their Failure Shapes

Node-level failures often present as pods failing only on one node or as pods entering states that depend on kubelet work. [The kubelet turns scheduled pods into running containers, mounts volumes, reports status, and executes probes. The container runtime pulls images and starts containers. The CNI plugin wires pod networking. kube-proxy or an eBPF replacement implements service routing depending on cluster configuration.](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)

| Component | What It Owns | Failure Shape | Useful First Evidence |
|---|---|---|---|
| kubelet | Pod lifecycle on a node, status reporting, probes, volume setup | Node `NotReady`, pods stuck creating, probe events | `kubectl describe node <node>` and kubelet logs |
| container runtime | Image pulls, container starts, container exits | `ImagePullBackOff`, start failures, runtime errors | Pod events and runtime service status |
| CNI plugin | Pod network interface and routing setup | Pods cannot get network, cross-pod traffic fails | kubelet events and CNI pod logs |
| kube-proxy or service dataplane | Service virtual IP routing | Service reachable from some paths but not others | endpoints, node dataplane logs, service tests |
| CSI node plugin | Mounting and attaching storage on the node | `FailedMount`, PVC attach or mount events | pod events, PVC/PV status, CSI logs |

A useful node question is "does the same pod template fail on every node or only on this node?" If only one node shows the failure, inspect node conditions and local components. If the same failure follows the workload across nodes, inspect the workload spec, external dependencies, or shared cluster services.

### 2.3 Workload Controllers as Evidence, Not Just Containers

Deployments, ReplicaSets, StatefulSets, DaemonSets, and Jobs each add their own status and event trail. A pod crash is often visible at the pod, but a rollout failure is visible at the deployment. A Job failure may require looking at completed or failed pods that the controller created earlier. A StatefulSet storage issue may appear in PVCs as much as in pod events.

```bash
kubectl describe deployment <name> -n <namespace>
kubectl rollout status deployment/<name> -n <namespace> --timeout=90s
kubectl get rs -n <namespace> -l app=<label> -o wide
kubectl get jobs -n <namespace>
kubectl describe job <name> -n <namespace>
```

Controllers are especially useful for distinguishing a one-pod symptom from a desired-state problem. If one pod is unhealthy but the ReplicaSet has created replacements, Kubernetes may be recovering. If the deployment cannot create new ReplicaSets or the rollout deadline has been exceeded, the controller is telling you the workload as a whole is not converging.

> **Pause and predict:** Imagine a service named `checkout` exists, cluster name resolution successfully resolves `checkout.default.svc.cluster.local`, but requests hang until they time out. The backend pods show a `Running` status, yet `kubectl get endpointslices -l kubernetes.io/service-name=checkout` lists no addresses. Before checking CoreDNS logs, explain why the empty backend list is stronger evidence than the successful name lookup.

<details>
<summary>Answer</summary>

For a ClusterIP Service, DNS only proves the service name resolves to the service virtual IP; a headless or ExternalName Service does not resolve that way. It does not prove that Kubernetes has any ready backend pods selected for that service. An EndpointSlice lists every selected pod that has an IP, ready or not, and records readiness in each endpoint's conditions. Empty slices therefore point toward a selector that matches no pods in the Service's namespace (or pods that have no IP yet), not toward CoreDNS. Compare the Service selector against pod labels first; if addresses are listed, read their `ready` conditions to check readiness.

</details>

Separating name resolution from actual workload readiness prevents wild investigations into healthy infrastructure layers, keeping practitioner attention anchored strictly on verified boundaries between cluster abstraction objects and application runtime states.

---

## Part 3: The Diagnostic Command Ladder

The command ladder is a deliberate order, not a command glossary. Each rung answers a different question and should influence the next rung. You climb only as far as needed, and you do not jump into high-risk or high-detail commands before simpler evidence narrows the path.

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                              COMMAND LADDER                                  │
│                                                                              │
│  1. OVERVIEW       kubectl get pods -A        What is affected and where?     │
│  2. EVENTS         describe / get events      What did Kubernetes report?     │
│  3. STATUS         get -o yaml/jsonpath       What state does the API store?  │
│  4. LOGS           kubectl logs --previous    What did the process say?       │
│  5. IN-POD TEST    kubectl exec               What happens from inside path?  │
│  6. NODE TEST      journalctl / systemctl     Is the local agent healthy?     │
│  7. CONTROL PLANE  readyz / kube-system logs  Are shared components healthy?  │
│                                                                              │
└──────────────────────────────────────────────────────────────────────────────┘
```

The ladder also protects exam time. You can answer many CKA troubleshooting tasks with the first four rungs: `get`, `describe`, `logs`, and a targeted fix. Node and control plane checks matter, but they should follow evidence rather than replace basic workload inspection.

### 3.1 Overview Commands

Overview commands answer "what is broken?" and "how wide is it?" They should be fast enough that you can run them without losing momentum. Use namespaces and labels whenever you know them, but begin wider when the symptom is unclear.

```bash
kubectl get pods -A -o wide
kubectl get nodes -o wide
kubectl get deploy,rs,pods -n <namespace>
kubectl get svc,endpointslices -n <namespace>
kubectl get events -A --sort-by='.lastTimestamp' | tail -30
```

The `-o wide` flag is valuable because it adds placement information, pod IPs, and node names. If every failing pod is on the same node, the problem is probably not the application image. If failing pods span nodes but share the same deployment revision, the problem may be inside the pod template or application release.

### 3.2 Describe Before Logs

[`describe` is usually the best second command because it includes Kubernetes' own explanation of recent failures.](https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/) [It shows events, selected node, volumes, container state, last termination state, readiness, restart count, and probe messages.](https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/) Logs can explain a running process, but they cannot explain why the process never started.

```bash
kubectl describe pod <pod-name> -n <namespace>
kubectl describe deployment <deployment-name> -n <namespace>
kubectl describe node <node-name>
kubectl describe pvc <claim-name> -n <namespace>
```

Since Kubernetes 1.36, `kubectl describe` lists related Events by default only when it describes a single object. A command that describes several objects at once, such as `kubectl describe pods -n <namespace> -l app=web`, omits them unless you pass `--show-events`, so describe one named pod when you want its Events. <!-- exam-version-literal: historical 1.36 -->

A strong operator reads `describe` from both top and bottom. The top tells you the current state and object relationships. The Events section at the bottom tells you what the scheduler, kubelet, and controllers tried to do and why they failed. In many failures, the Events section is the shortest route to root cause.

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                         DESCRIBE OUTPUT SECTIONS                             │
│                                                                              │
│  SECTION              WHAT TO LOOK FOR                                        │
│  ─────────────────────────────────────────────────────────────────────────   │
│                                                                              │
│  Name / Namespace      Confirm you are inspecting the intended object         │
│  Node                  See whether the pod was scheduled and where it landed  │
│  Status                Current phase, but not the full health story           │
│  IP / Controlled By    Pod address and owning controller                      │
│  Containers            State, Ready, Restart Count, Last State, image         │
│  Conditions            PodScheduled, PodReadyToStartContainers, Initialized,  │
│                        ContainersReady, Ready                                 │
│  Volumes               ConfigMaps, Secrets, PVCs, projected service account   │
│  QoS Class             Resource request and limit class affecting eviction    │
│  Events                Scheduler, kubelet, mount, image, probe, and warnings  │
│                                                                              │
│  The Events section is often the highest-value evidence, but it is not the    │
│  only section. Container state and conditions tell you whether the event is   │
│  current, historical, or already resolved.                                    │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 3.3 Logs and Previous Logs

[Logs answer what the container process wrote to stdout and stderr](https://kubernetes.io/docs/concepts/cluster-administration/logging/) — the default application logging path Kubernetes expects. For a pod that has restarted, [current logs may show only the new container instance, which can hide the actual crash. Use `--previous` when the restart count is greater than zero or when the Events section says the container terminated.](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/)

```bash
kubectl logs <pod-name> -n <namespace>
kubectl logs <pod-name> -n <namespace> --previous
kubectl logs <pod-name> -n <namespace> -c <container-name>
kubectl logs deployment/<deployment-name> -n <namespace> --tail=100
```

Multi-container pods require explicit container selection. Without `-c`, `kubectl logs` uses the container named in the pod's `kubectl.kubernetes.io/default-container` annotation, otherwise the first entry in `spec.containers`, and prints a `Defaulted container "..." out of: ...` notice to stderr. That default may be a healthy sidecar while the application container is failing, and a native sidecar (an init container with `restartPolicy: Always`) is never the default, so always identify container names before concluding that logs are clean. Since Kubernetes 1.36, naming a container that does not exist makes `kubectl logs` and `kubectl exec` list the valid container names, and `kubectl logs -f` waits for a container in `ContainerCreating` or `PodInitializing` to start instead of failing immediately. The pod spec and JSONPath can list containers quickly. <!-- exam-version-literal: historical 1.36 -->

```bash
kubectl get pod <pod-name> -n <namespace> -o jsonpath='{.spec.containers[*].name}{"\n"}'
kubectl get pod <pod-name> -n <namespace> -o jsonpath='{.status.containerStatuses[*].name}{"\n"}'
kubectl get pod <pod-name> -n <namespace> -o jsonpath='{.spec.initContainers[*].name}{"\n"}'
```

### 3.4 YAML and JSONPath for Precise Evidence

When `describe` summarizes too much, read the stored API object directly. YAML is useful for comparing selectors, labels, probes, resources, mounts, tolerations, and environment references. JSONPath is useful when you need one exact field during an exam or when you want to avoid visually scanning a large object.

```bash
kubectl get pod <pod-name> -n <namespace> -o yaml
kubectl get svc <service-name> -n <namespace> -o yaml
kubectl get pod <pod-name> -n <namespace> -o jsonpath='{.status.phase}{"\n"}'
kubectl get pod <pod-name> -n <namespace> -o jsonpath='{.status.containerStatuses[0].restartCount}{"\n"}'
kubectl get pod <pod-name> -n <namespace> -o jsonpath='{.status.containerStatuses[0].lastState.terminated.exitCode}{"\n"}'
```

YAML is also where you catch subtle mismatch problems. A service selector of `app: web` will not select pods labeled `app.kubernetes.io/name: web`. A volume referencing `configMap.name: app-config` will fail if the ConfigMap exists in a different namespace, because namespaced references do not cross namespace boundaries.

### 3.5 Events as Time-Ordered Evidence

[Kubernetes Events are short-lived signals emitted by controllers and node agents. They are not a full logging system](https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/), but [they are often the best immediate evidence for scheduling, image pull, mount, and probe failures](https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/). Sort them by timestamp when the namespace has many objects.

```bash
kubectl get events -n <namespace> --sort-by='.lastTimestamp'
kubectl get events -A --field-selector type=Warning --sort-by='.lastTimestamp'
kubectl get events -n <namespace> --field-selector involvedObject.name=<pod-name>
kubectl events -n <namespace> --for pod/<pod-name>
kubectl events -A --types=Warning
```

[`kubectl events`](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_events/) (stable since Kubernetes 1.28) is the purpose-built view. It orders events by their most recent observation, taking the series' last observed time, then `lastTimestamp`, then `eventTime`, so it does not depend on one timestamp field being set. `--for` limits the output to one object, and `--types=Warning` keeps only warnings. <!-- exam-version-literal: historical 1.28 -->

Events can be noisy and expire: the API server keeps them for one hour by default (the kube-apiserver `--event-ttl` flag). Do not treat a missing event as proof that nothing happened. If an issue occurred hours ago, use workload status, logs, metrics, and external observability where available. On the CKA, events are most useful for active failures happening while you investigate.

### 3.6 In-Pod Network and DNS Tests

Network tests are meaningful only when run from the right place. Testing a service from your laptop is not the same as testing it from a pod in the same namespace and policy context. For cluster-internal failures, run a temporary pod or exec into a related pod and test the same DNS name, port, and protocol the application uses.

After [Section 1.5](#15-repair-the-smallest-confirmed-cause) succeeds, stay in the same disposable lab session. Copy this whole block. The API server [generates a Pod name](https://v1-37.docs.kubernetes.io/docs/concepts/overview/working-with-objects/names/#names) for each attempt. Use the name returned by creation and [wait for readiness](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_wait/#examples) before running either test.

```bash
(
  [[ ${LAB_CREATED:-} == true ]] && declare -F lab >/dev/null || exit 1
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
  lab exec "$client" -- nslookup web.troubleshoot.svc.cluster.local || exit 1
  lab exec "$client" -- wget -T 5 -qO- http://web:80/
)
```

Expect the Service IP from DNS and the nginx welcome page over HTTP. If DNS succeeds but HTTP fails, [inspect the backends](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-service/#does-the-service-have-any-endpointslices) with `lab describe endpointslices -l kubernetes.io/service-name=web`. Check the addresses and their ready conditions.

If creation fails or you interrupt the test, retry the whole block. A Pod may already exist even if you missed the response. Leave it alone. Its sleep ends after five minutes, and [Cleanup](#cleanup) removes all attempts with this run's cluster when you finish.

If your cluster image lacks `wget` or `nslookup`, choose a debug image available in the environment. When the application image has no shell at all, [`kubectl debug`](https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/#ephemeral-container) can add an ephemeral debug container to the running pod, for example `kubectl debug -it <pod-name> -n <namespace> --image=busybox:1.36 --target=<container-name>`; since Kubernetes 1.36 its default profile is `general` rather than `legacy`. <!-- exam-version-literal: historical 1.36 --> In a restricted environment, a minimal debug image is often enough for DNS and simple HTTP checks. The important habit is matching the source and destination path instead of testing from a place that bypasses the failure.

### 3.7 Node and Control Plane Checks

Node checks become appropriate when evidence points below the pod spec. A pod stuck in `ContainerCreating` with repeated runtime errors, many pods failing on one node, or a node marked `NotReady` all justify moving to node-level evidence. [On kubeadm-style exam clusters](https://kubernetes.io/docs/reference/setup-tools/kubeadm/implementation-details/), [control plane components often run as static pods in `kube-system`](https://kubernetes.io/docs/reference/setup-tools/kubeadm/implementation-details/), while kubelet runs as a system service on the node.

```bash
kubectl describe node <node-name>
kubectl -n kube-system get pods -o wide
kubectl -n kube-system logs <control-plane-pod-name> --tail=100
ssh <node-name> "systemctl status kubelet --no-pager"
ssh <node-name> "journalctl -u kubelet --no-pager -n 100"
ssh <node-name> "systemctl status containerd --no-pager"
```

Where SSH is not available, the node log query API, stable (GA) since Kubernetes 1.36, can return node service logs through the API server, for example `kubectl get --raw "/api/v1/nodes/<node-name>/proxy/logs/?query=kubelet"`. It needs two things that a default cluster does not grant: the kubelet must be configured with `enableSystemLogQuery: true` (the default is `false`; `enableSystemLogHandler` defaults to `true`), and the caller needs access to `nodes/proxy`, a powerful permission that also reaches the kubelet's exec API. Module 5.7 covers it in depth. <!-- exam-version-literal: historical 1.36 -->

Do not begin with SSH simply because it feels powerful. SSH is appropriate when Kubernetes evidence says the node agent, runtime, local storage, or local network is the likely broken layer. If the failure is a bad image tag in a deployment, logging into the node wastes time and adds risk.

---

## Part 4: Reading Pod Status Without Being Fooled

[Pod status is a useful signal, but it is not a complete health verdict. `Running` means the pod is bound to a node, all of its containers have been created, and at least one container is still running or is starting or restarting; it does not mean the application is ready to serve traffic. `Pending` covers the time a pod waits to be scheduled and the time spent setting up its containers, including image downloads.](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/) The `STATUS` column of `kubectl get pods`, such as `CrashLoopBackOff` or `ImagePullBackOff`, is a display value derived from container states, not a phase. You must connect phase, conditions, container state, restart count, and events.

```text
POD PHASES (status.phase)

  Pending    accepted; waiting to be scheduled, or containers still being set up
     |       (volumes, sandbox, image pulls)
     v
  Running    bound to a node, all containers created; at least one is running,
     |       starting, or restarting. A container that exits under
     |       restartPolicy Always is restarted, so the pod stays Running
     |       (kubectl shows CrashLoopBackOff while the restart waits).
     |
     +--> Succeeded  all containers terminated successfully and will not restart
     |
     +--> Failed     all containers terminated, at least one in failure, and none
                     is set to restart (for example restartPolicy Never), or the
                     system terminated the pod, as with a node-pressure eviction

  Unknown    the pod's state could not be obtained, usually because the
             control plane lost contact with the node

  Phase is broad. Conditions and container states explain readiness, restarts,
  scheduling, image pulls, probe failures, and last termination reason.
```

A pod can have phase `Running` while condition `Ready=False`. This happens when the container process is alive but readiness probes fail, a sidecar is not ready, a readiness gate is not satisfied, or the application is not listening on the expected port. [Services normally route only to ready endpoints, so `Running` pods can still receive no traffic](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/).

### 4.1 Common Pod States and Their First Useful Check

The table below connects visible status to the first check that usually gives the highest-value evidence. It is not a script to follow blindly, but it prevents the most common mismatch between symptom and command. Notice that logs are not always first because many states happen before the process writes logs.

| Visible Status | What It Usually Means | First Useful Check | What You Are Trying to Prove |
|---|---|---|---|
| `Pending` | Pod not scheduled or waiting for setup | `kubectl describe pod` | Resources, taints, affinity, quota, or scheduling rejection |
| `ContainerCreating` | Assigned to node, kubelet preparing container | `kubectl describe pod` and its `PodReadyToStartContainers` condition | Image pull, volume mount, sandbox or CNI, or Secret/ConfigMap reference |
| `ImagePullBackOff` | Image pull failed and kubelet is backing off | `kubectl describe pod` | Bad image, bad tag, registry auth, or unreachable registry |
| `CreateContainerConfigError` | Container config cannot be constructed | `kubectl describe pod` | Missing ConfigMap, Secret, key, or invalid env reference |
| [`CrashLoopBackOff`](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/) | Container repeatedly exits after starting; the kubelet waits before each restart | `kubectl describe pod`, then `kubectl logs --previous` | Probe failure, app error, bad command, OOM, or dependency failure |
| `Running` but `Ready=False` | Process started but not eligible for service | `kubectl describe pod` and readiness details | Failing readiness probe, wrong port, dependency, or slow startup |
| `Evicted` | Kubelet removed pod because node pressure or policy | `kubectl describe pod` and `kubectl describe node` | Memory, disk, PID pressure, priority, or resource requests |
| `Unknown` | Control plane cannot get current status from node | `kubectl describe node` | Kubelet, node network, runtime, or node availability |

### 4.2 CrashLoopBackOff Worked Example

This worked example demonstrates the full loop before you solve similar failures in the exercise. The scenario is simple: a pod starts, exits, and the kubelet restarts it with an exponential backoff delay (10s, 20s, 40s, and so on, capped at five minutes, and reset after a container has run for ten minutes without problems). The goal is not just to fix the pod, but to practice evidence order.

To run it, first complete the hands-on exercise **Setup** below in the same Bash session; it creates a disposable kind cluster for this module and defines the `lab` helper, which targets only that cluster and its `troubleshoot` namespace. Then create a deliberately crashing pod. This pod uses BusyBox and exits with status `1`, so the failure is deterministic and safe to reproduce.

```bash
cat <<'EOF' | lab apply -f -
apiVersion: v1
kind: Pod
metadata:
  name: crash-demo
spec:
  containers:
  - name: app
    image: busybox:1.36
    command:
    - sh
    - -c
    - echo "starting demo"; sleep 30; echo "failing now"; exit 1
EOF
```

Observe without changing the pod. The first command tells you the visible status and restart count. It does not yet prove why the container is failing.

```bash
lab get pod crash-demo
```

Now inspect Kubernetes evidence. The Events section will show the container starting and backoff behavior, while the container state will show termination details. This explains that Kubernetes can start the container, so the failure is after the process begins.

```bash
lab describe pod crash-demo
```

Move to previous logs because the current container may already have restarted. [The `--previous` flag asks for logs from the last terminated instance](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/), which is exactly where the crash message lives. A previous instance exists only after the first restart, so run it once `RESTARTS` shows at least `1` and `STATUS` shows `Running`; before that, kubectl returns an error instead of logs. While the Pod waits to restart (`STATUS` shows `Error` or `CrashLoopBackOff`), kubectl can print `unable to retrieve container logs for containerd://...` with exit status `0` instead of the logs; wait until `STATUS` shows `Running` again, which lasts about 30 seconds for each instance, and rerun it.

```bash
lab logs crash-demo --previous
```

Use JSONPath to confirm the exit code. This is not always necessary, but it is useful when deciding between application exit, signal termination, and OOM behavior. Exit code `1` here confirms a normal application-level failure, not a scheduler, image, or volume failure.

```bash
lab get pod crash-demo -o jsonpath='{.status.containerStatuses[0].lastState.terminated.exitCode}{"\n"}'
```

Repair the pod by replacing the failing command with a long-running command. In normal production work you would edit version-controlled manifests or update the deployment template, but a standalone practice pod can be replaced directly.

```bash
lab delete pod crash-demo
cat <<'EOF' | lab apply -f -
apiVersion: v1
kind: Pod
metadata:
  name: crash-demo
spec:
  containers:
  - name: app
    image: busybox:1.36
    command:
    - sh
    - -c
    - echo "starting demo"; sleep 3600
EOF
```

Validate the original symptom. The pod should stop restarting, and the logs should show startup without the failure message. You are not validating a theoretical fix; you are checking that the observed failure state has changed.

```bash
lab get pod crash-demo
lab logs crash-demo
```

The lesson from this example is the sequence. `describe` proved that the container started and restarted. `logs --previous` revealed what the terminated process wrote. JSONPath confirmed the exit code. The repair changed only the confirmed failing command. Validation checked the same object and symptom that were originally broken.

### 4.3 Exit Codes and Termination Reasons

Exit codes are compact but easy to overinterpret. Kubernetes records termination reason, exit code, signal, and sometimes a message. You should combine exit code with pod Events, resource limits, and application logs before deciding the cause.

| Exit or Reason | Likely Meaning | Confirm With | Typical Repair Direction |
|---|---|---|---|
| Exit code `1` | Application returned a generic error | `kubectl logs --previous` | Fix command, config, dependency, or application bug |
| Exit code `126` | Command found but not executable | Container image and command field | Fix file permissions or command path |
| Exit code `127` | Command not found | Pod spec command and image contents | Use correct binary or image |
| Exit code `137` | SIGKILL, often OOMKilled | `Last State`, pod limits, node pressure | Adjust memory, fix leak, tune requests and limits |
| Exit code `143` | SIGTERM, often graceful stop | Events, rollout, eviction, termination timing | Check controller action or shutdown behavior |
| Reason `OOMKilled` | Container exceeded memory limit or node pressure killed it | `kubectl describe pod` and metrics | Increase limit only after understanding usage |
| Reason `Error` | Process exited non-zero | logs and application config | Fix application-level cause |
| Reason `Completed` in a long-running pod | Process exited zero unexpectedly for workload type | command, args, controller type | Use correct controller or long-running command |

A common mistake is treating OOMKilled as simply "increase memory." Sometimes that is correct, but not always. If the application suddenly uses ten times normal memory after a release, raising limits may hide a regression. If the pod has no memory request and lands on a crowded node, setting appropriate requests may be as important as changing the limit.

### 4.4 Running Does Not Mean Ready

Readiness is the bridge between a running process and service traffic. Kubernetes can run a container process while marking its Service endpoint not ready because the readiness probe fails. This is a healthy behavior: it prevents traffic from reaching a pod that is not prepared to serve.

```bash
kubectl get pod <pod-name> -n <namespace> -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}{"\n"}'
kubectl describe pod <pod-name> -n <namespace> | sed -n '/Readiness/,/Environment/p'
kubectl get endpointslices -n <namespace> -l kubernetes.io/service-name=<service-name>
```

The `sed` range above assumes a fixed section order in `describe` output; section order can vary by Kubernetes version, so fall back to reading the full description when the range returns nothing useful.

A failing readiness probe does not remove the pod from its Service's EndpointSlices: the address stays listed with its `ready` condition set to `false`, and kube-proxy or the Service dataplane stops sending it new traffic. The `kubectl get endpointslices` table prints every address regardless of conditions, so read the conditions with `kubectl describe endpointslices` or `-o yaml`. When a Service has no endpoints at all while pods are `Running`, compare the selector with pod labels before debugging DNS. DNS resolution can succeed even when the endpoint set is empty or every endpoint is not ready.

---

## Part 5: Service, Network, and Storage Triage

Workload troubleshooting often expands into service, network, or storage because Kubernetes composes many objects into one application path. A deployment may be correct while its service selector is wrong. A pod may be ready while a NetworkPolicy blocks the calling namespace. A database pod may be stuck because the PVC cannot bind. The method stays the same: observe, isolate, inspect, repair, validate.

### Service Path Debugging

Service debugging starts by separating name resolution from endpoint selection and port routing. [DNS can resolve a service name even when the service has no endpoints. Endpoints can exist while the service targets the wrong port. The application can listen on one port while the service `targetPort` points to another.](https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/)

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                            SERVICE REQUEST PATH                              │
│                                                                              │
│  Client Pod                                                                  │
│     │                                                                        │
│     │ 1. DNS lookup: backend.default.svc.cluster.local                        │
│     ▼                                                                        │
│  Service Virtual IP                                                          │
│     │                                                                        │
│     │ 2. Selector picks pods; EndpointSlices list them with ready conditions  │
│     ▼                                                                        │
│  EndpointSlice addresses                                                     │
│     │                                                                        │
│     │ 3. targetPort maps service port to container listening port             │
│     ▼                                                                        │
│  Backend Pod container                                                       │
│                                                                              │
│  A failure at any step can look like "the service is down." Test each step    │
│  separately so you do not repair the wrong object.                            │
└──────────────────────────────────────────────────────────────────────────────┘
```

A Service with no endpoints is usually not a networking problem. It is usually a label problem: the selector matches no pods in the Service's namespace, or the matching pods have no IP yet. A Service whose endpoints are all listed but not ready is a readiness problem. Compare the service selector against pod labels exactly, including key names, values, and namespace, then read the endpoint conditions.

```bash
kubectl get svc <service-name> -n <namespace> -o yaml
kubectl get pods -n <namespace> --show-labels
kubectl get endpointslices -n <namespace> -l kubernetes.io/service-name=<service-name> -o wide
kubectl describe endpointslices -n <namespace> -l kubernetes.io/service-name=<service-name>
```

[EndpointSlices](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/) replace the v1 Endpoints API, which is deprecated since Kubernetes 1.33: `kubectl get endpoints` still answers but prints a warning that points to `discovery.k8s.io/v1` EndpointSlice. <!-- exam-version-literal: historical 1.33 -->

If endpoints exist, test the port mapping. The service `port` is what clients use. [The service `targetPort` is what backend pods must actually listen on.](https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/) A named `targetPort` must match a named container port, which makes YAML readability better but can fail if the name is wrong.

```bash
kubectl get svc <service-name> -n <namespace> -o jsonpath='{.spec.ports[*].port}{" -> "}{.spec.ports[*].targetPort}{"\n"}'
kubectl exec -n <namespace> <client-pod> -- wget -qO- http://<service-name>:<port>/healthz
```

### DNS Triage

DNS problems should be tested from inside the cluster. The first question is whether the client pod can resolve the name. The second is whether it can connect to the resolved service. The third is whether CoreDNS itself is healthy if multiple pods and namespaces have lookup failures.

```bash
kubectl exec -n <namespace> <client-pod> -- nslookup kubernetes.default.svc.cluster.local
kubectl exec -n <namespace> <client-pod> -- nslookup <service-name>.<namespace>.svc.cluster.local
kubectl -n kube-system get pods -l k8s-app=kube-dns -o wide
kubectl -n kube-system logs -l k8s-app=kube-dns --tail=100
```

Do not confuse DNS failure with HTTP failure. `nslookup` only proves name resolution. If DNS succeeds but HTTP fails, move to service endpoints, target ports, readiness, application listener configuration, and NetworkPolicy. If DNS fails for every service name from multiple pods, CoreDNS or cluster DNS configuration becomes more plausible.

### NetworkPolicy Triage

NetworkPolicy failures are policy and label problems first, packet problems second. [A policy selects pods, then defines allowed ingress or egress.](https://kubernetes.io/docs/concepts/services-networking/network-policies/) [If a pod is selected by a restrictive policy and no rule allows the traffic, traffic is denied](https://kubernetes.io/docs/concepts/services-networking/network-policies/) even when services, endpoints, and DNS are otherwise correct.

```bash
kubectl get networkpolicy -n <namespace>
kubectl describe networkpolicy <policy-name> -n <namespace>
kubectl get pods -n <namespace> --show-labels
kubectl exec -n <namespace> <client-pod> -- wget -qO- http://<service-name>:<port>/
```

When troubleshooting policy, compare four label sets: the policy's pod selector, the source pod labels, the source namespace labels, and the destination pod labels. Many failures come from a policy selecting more pods than intended or from a namespace selector that no longer matches after namespace labels changed.

### Storage Triage

Storage failures often appear as pods stuck in `Pending` or `ContainerCreating`, but the underlying evidence may live on PVCs, PVs, StorageClasses, or CSI driver pods. [A pod cannot start if its required volume cannot bind, attach, or mount.](https://kubernetes.io/docs/concepts/storage/persistent-volumes/) The pod event usually points to the storage object that needs deeper inspection.

```bash
kubectl get pvc -n <namespace>
kubectl describe pvc <claim-name> -n <namespace>
kubectl get pv
kubectl get storageclass
kubectl describe pod <pod-name> -n <namespace>
kubectl -n kube-system get pods | grep -i csi
```

The key distinction is bind versus mount. [A PVC stuck `Pending` usually means it cannot bind to a PV or dynamic provisioning failed. A pod stuck with `FailedMount` may mean the PVC is bound but the node cannot attach or mount the volume. Those are different layers and require different evidence.](https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/)

One `Pending` PVC is not a failure: a [StorageClass with `volumeBindingMode: WaitForFirstConsumer`](https://kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode) delays binding and provisioning until a pod that uses the claim is created. kind's default `standard` class works this way, so a claim that no pod uses yet stays `Pending` by design. Check the StorageClass binding mode and whether a pod references the claim before treating `Pending` as broken.

| Storage Symptom | Likely Layer | Evidence to Inspect | Common Repair Direction |
|---|---|---|---|
| PVC stuck `Pending` | Provisioning or binding, or `WaitForFirstConsumer` waiting for a pod | `kubectl describe pvc` and the StorageClass `volumeBindingMode` | Fix StorageClass, capacity, access mode, or provisioner; with `WaitForFirstConsumer`, check that a pod uses the claim |
| Pod event says `FailedMount` | Node mount or secret/config volume | `kubectl describe pod` and kubelet events | Fix volume reference, permissions, or CSI node plugin |
| Pod event says attach timeout | CSI attach or cloud volume path | PVC, PV, CSI controller logs | Check driver health and volume attachment constraints |
| StatefulSet pod waits for volume | Controller and PVC template | StatefulSet status and PVCs | Inspect per-pod claim and storage class behavior |
| ConfigMap volume missing | Workload reference | pod Events and namespace object list | Create correct ConfigMap in same namespace or fix name |

---

## Part 6: Exam & Production Patterns

### Patterns & Anti-Patterns

The CKA rewards correct fixes under time pressure, while production rewards correct fixes with evidence and low blast radius. The methods overlap. Both require you to avoid random changes, read the highest-value evidence first, and validate the outcome. The difference is how much documentation and collaboration surround the work.

The most reliable troubleshooting patterns all have the same shape: gather low-risk evidence, narrow the layer, make one deliberate change, and validate the original path. The matching anti-patterns usually feel faster in the moment because they skip one of those steps, but they create uncertainty that costs more time later. Use the table below as a practical guardrail when pressure makes random action tempting.

| Pattern | Use It When | Why It Scales | Anti-Pattern to Avoid |
|---|---|---|---|
| Read-only first pass | The symptom is unclear or noisy | It preserves Events, previous logs, restart history, and placement clues for later reasoning | Restarting pods before collecting evidence |
| Layered isolation | The same symptom could come from workload, node, service, storage, or control plane causes | It prevents you from debugging components that cannot yet be involved | Calling every unexplained failure "networking" |
| One confirmed fix at a time | You have more than one plausible repair | It keeps cause and effect visible, which matters for exams, handoffs, and post-incident learning | Patching images, probes, selectors, and resources together |
| Path-based validation | The requested outcome is reachability, rollout health, or dependency access | It proves the fix from the caller's point of view rather than from one object status | Stopping when a pod turns `Running` |

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                      THREE-PASS TROUBLESHOOTING STRATEGY                     │
│                                                                              │
│  PASS 1: Fast evidence and obvious fixes, usually one to three minutes        │
│    - Wrong namespace, wrong context, typo in image, missing object name       │
│    - Selector mismatch, obvious missing ConfigMap or Secret, bad targetPort   │
│                                                                              │
│  PASS 2: Standard layered debugging, usually four to seven minutes            │
│    - Pod lifecycle, rollout status, readiness, endpoints, DNS, simple policy  │
│    - Resource requests, taints, affinity, PVC binding, probe failures         │
│                                                                              │
│  PASS 3: Deeper cluster and node investigation, only when evidence points     │
│    - Node NotReady, kubelet or runtime failure, control plane readiness       │
│    - CSI, CNI, scheduler, or controller-manager failures                      │
│                                                                              │
│  If the first three minutes produce no narrowing evidence, mark the task and  │
│  return after collecting points from faster questions.                         │
└──────────────────────────────────────────────────────────────────────────────┘
```

This strategy is not an excuse to skip hard questions. It is a way to keep one difficult symptom from consuming the entire exam. Your goal in the first pass is to harvest easy evidence and easy fixes. Your goal in the second pass is to follow the lifecycle method. Your goal in the third pass is to decide whether the issue truly requires node or control plane debugging.

### 6.1 A Time-Boxed CKA Troubleshooting Loop

For a typical exam troubleshooting question, begin by confirming context and namespace. Many wrong fixes happen because the candidate inspects the default namespace while the broken workload lives elsewhere. Then run a focused overview, inspect the most relevant object, apply the smallest fix, and validate the exact requested outcome.

```bash
kubectl config current-context
kubectl get ns
kubectl get pods -n <namespace> -o wide
kubectl describe pod <pod-name> -n <namespace>
kubectl get deploy,svc,endpointslices -n <namespace>
```

If the task statement gives a service or application path, validate through that path instead of stopping at pod status. If the task says "make the web service reachable," the service endpoint and an HTTP check matter. If the task says "fix the deployment rollout," `kubectl rollout status` matters.

### 6.2 Production Incident Discipline

In production, you usually have observability systems, change history, deployment tools, and teammates. The Kubernetes method still applies, but you add communication and evidence preservation. Before changing state, capture enough evidence that someone can understand why the fix was chosen. After changing state, write down what changed and what validation proved.

| Incident Habit | Why It Matters | Kubernetes Example |
|---|---|---|
| State the symptom precisely | Prevents the team from solving different problems | "checkout pods ready, service has empty endpoints" |
| Preserve key evidence | Avoids losing short-lived Events and previous logs | Save `describe` output and `logs --previous` when useful |
| Make one fix at a time | Keeps cause and effect visible | Fix image tag before changing probes or resources |
| Validate user path | Prevents false recovery | Test from frontend pod through service DNS |
| Record follow-up risk | Separates immediate repair from durable prevention | Add image tag policy or readiness test later |

The best troubleshooters are not people who never guess. They are people who make guesses explicit as hypotheses and then test them cheaply. "I think this is a selector mismatch because the service has no endpoints while pods are ready" is a testable statement. "Networking is broken" is too broad to guide action.

### 6.3 Decision Matrix for the Next Command

When you feel stuck, choose the next command based on the question you need answered. This matrix is intentionally practical: each row connects a question to evidence and a decision. It is useful during exam practice because it turns anxiety into a small diagnostic choice.

| Question You Need Answered | Command | If Yes | If No |
|---|---|---|---|
| Is the failure isolated to one namespace? | `kubectl get pods -A -o wide` | Inspect namespace workloads | Inspect nodes or shared services |
| Did the pod schedule? | `kubectl describe pod <pod> -n <ns>` | Inspect kubelet, image, volume, container state | Inspect scheduler events and node constraints |
| Did the container start and exit? | `kubectl describe pod` and `kubectl logs --previous` | Inspect app command, config, probes, resources | Inspect image, mount, and config construction |
| Is the pod ready for service traffic? | `kubectl get pod <pod> -o jsonpath=...` | Inspect service endpoints and ports | Inspect readiness probe and app listener |
| Does the service select ready pods? | `kubectl describe endpointslices -l kubernetes.io/service-name=<svc>` | Test target port and app response | Compare selector and labels if empty; inspect readiness if listed but not ready |
| Is one node special? | `kubectl get pods -A -o wide` | Inspect node conditions and kubelet | Inspect workload or shared cluster layer |
| Are recent Events pointing to a cause? | `kubectl events -n <ns>` or `kubectl get events --sort-by='.lastTimestamp'` | Follow the involved object | Use YAML, logs, metrics, or controller status |
| Is the API itself healthy enough? | `kubectl get --raw='/readyz?verbose'` | Continue object-level debugging | Inspect control plane component health |

---

## Decision Framework

Practice drills build speed, but speed should come after method. Run these drills in a disposable cluster until you can match each command to the evidence it provides. Do not memorize them as isolated commands; say out loud what question each command answers. The decision framework here is simple: choose the drill that matches the layer your evidence has isolated, then stop as soon as the next useful question changes.

### Drill 1: Cluster Overview in Under One Minute

This drill answers whether the problem is isolated or broad. It is useful at the beginning of unknown incidents and CKA tasks where the namespace is not obvious. Look for non-running pods, node placement patterns, and recent warnings.

```bash
kubectl get nodes -o wide
kubectl get pods -A -o wide
kubectl get events -A --field-selector type=Warning --sort-by='.lastTimestamp' | tail -20
```

A good result is not just "I ran three commands." A good result is a short statement such as "Only `payments` has failing pods, and both failing pods are on different nodes, so I will inspect the deployment and pod template next." That statement shows that the overview narrowed your search.

### Drill 2: Pod Lifecycle Triage

This drill answers where a pod is stuck in its lifecycle. Use it for `Pending`, `ContainerCreating`, `CrashLoopBackOff`, readiness failures, and unexpected restarts. The sequence moves from summary to Kubernetes events to container evidence.

```bash
kubectl get pod <pod-name> -n <namespace> -o wide
kubectl describe pod <pod-name> -n <namespace>
kubectl get pod <pod-name> -n <namespace> -o yaml
```

After running the drill, classify the first failing stage. If the pod never scheduled, do not inspect logs. If the image never pulled, do not debug app config yet. If the process started and exited, then logs and exit codes become appropriate.

### Drill 3: Crash Investigation

This drill answers why a container restarted. It combines previous logs with termination status and avoids the common mistake of reading only the current container logs. Use it whenever restart count is nonzero.

```bash
kubectl describe pod <pod-name> -n <namespace>
kubectl logs <pod-name> -n <namespace> --previous
kubectl get pod <pod-name> -n <namespace> -o jsonpath='{.status.containerStatuses[*].lastState.terminated.exitCode}{"\n"}'
kubectl get pod <pod-name> -n <namespace> -o jsonpath='{.status.containerStatuses[*].restartCount}{"\n"}'
```

Your conclusion should connect evidence to cause. "The pod is CrashLooping because the previous container log says it cannot read `/etc/app/config.yaml`, and the pod Events show the ConfigMap volume mounted successfully, so I will inspect the file path and application args" is better than "the app crashed."

### Drill 4: Service Endpoint Check

This drill answers whether service routing has usable backend pods. It is useful when the service object exists but traffic fails. Compare selectors and labels before assuming DNS or CNI is broken.

```bash
kubectl get svc <service-name> -n <namespace> -o yaml
kubectl get endpointslices -n <namespace> -l kubernetes.io/service-name=<service-name> -o wide
kubectl describe endpointslices -n <namespace> -l kubernetes.io/service-name=<service-name>
kubectl get pods -n <namespace> --show-labels
```

If the slices list no addresses, explain why the selector matches no pod with an IP. If addresses are listed but `Ready: false`, explain why the pods are not ready. If endpoints exist, explain whether the service port maps to the application listener. This distinction prevents broad "networking" fixes that do not touch the real cause.

### Drill 5: DNS and In-Cluster Connectivity

This drill answers whether the client can resolve and reach the destination from inside the cluster. Use a source pod in the same namespace and policy context when possible. Avoid testing only from your laptop because that bypasses cluster-internal routing and policy.

```bash
kubectl exec -n <namespace> <client-pod> -- nslookup <service-name>.<namespace>.svc.cluster.local
kubectl exec -n <namespace> <client-pod> -- wget -qO- http://<service-name>:<port>/healthz
kubectl -n kube-system get pods -l k8s-app=kube-dns -o wide
```

Interpret the result in layers. DNS failure points toward CoreDNS, search path, or network to DNS. DNS success with HTTP failure points toward service endpoints, target port, NetworkPolicy, or application listener. HTTP success from one pod but not another points toward source-specific policy or namespace differences.

### Drill 6: Node Health Check

This drill answers whether a specific node is the first broken layer. Use it when many failures cluster on one node or when the node is `NotReady`. Kubernetes evidence comes first, then node service evidence if you have node access.

```bash
kubectl describe node <node-name>
kubectl get pods -A -o wide --field-selector spec.nodeName=<node-name>
ssh <node-name> "systemctl status kubelet --no-pager"
ssh <node-name> "journalctl -u kubelet --no-pager -n 100"
ssh <node-name> "systemctl status containerd --no-pager"
```

Look for pressure conditions, kubelet heartbeat problems, runtime failures, disk pressure, and CNI errors. If only one workload fails on an otherwise healthy node, return to workload evidence. If many unrelated workloads fail on the same node, the node deserves deeper attention.

### Drill 7: Storage Binding and Mounting

This drill answers whether a storage failure is happening at binding time or mount time. PVC status and pod Events together tell you whether the scheduler and kubelet are waiting for storage. This distinction matters because binding and mounting involve different components.

```bash
kubectl get pvc -n <namespace>
kubectl describe pvc <claim-name> -n <namespace>
kubectl describe pod <pod-name> -n <namespace>
kubectl get storageclass
```

If the PVC is `Pending`, inspect the StorageClass, requested access mode, capacity, and provisioner. If the PVC is `Bound` but the pod reports `FailedMount`, inspect node mount events, CSI node plugin health, and the exact volume reference in the pod.

### Drill 8: Rollout Failure Triage

This drill answers why a deployment is not converging. Deployment status tells you whether the rollout is progressing, ReplicaSets show which revision owns which pods, and pod inspection explains the actual failure. This is one of the most common exam and production patterns.

```bash
kubectl rollout status deployment/<deployment-name> -n <namespace> --timeout=60s
kubectl describe deployment <deployment-name> -n <namespace>
kubectl get rs,pods -n <namespace> -l <selector-key>=<selector-value> -o wide
kubectl describe pod <new-pod-name> -n <namespace>
```

A stalled rollout is rarely fixed by restarting the deployment blindly. If new pods fail readiness, fix readiness or app startup. If new pods cannot pull an image, fix the image reference or pull credentials. If the deployment selector does not match the template labels, fix the immutable or template fields carefully according to what Kubernetes permits.

---

## Did You Know?

- **Events are evidence with an expiration date**: Kubernetes Events are intended for recent operational signals, not long-term incident history, so production clusters should ship logs and events into durable observability systems.
- **`Running` is a phase, not a promise**: A pod can be `Running` while readiness is false, endpoints are empty, or the application is returning errors to real clients.
- **`describe` is a multi-layer command**: One pod description can show scheduler decisions, kubelet failures, container termination state, volume references, probe messages, and recent Events.
- **Service DNS can succeed while traffic still fails**: DNS resolves the service name to a virtual IP, but endpoint selection, readiness, target ports, policy, and application listeners still decide whether requests work.
- **`PodReadyToStartContainers` is stable in Kubernetes 1.37**: the condition marks that the pod sandbox and network exist, and when it is `False` it now carries a message such as `pod sandbox has no IP address`, which points a `ContainerCreating` investigation at the sandbox or CNI layer. <!-- exam-version-literal: historical 1.37 -->

---

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---|---|---|
| Jumping straight to logs for every pod problem | Logs feel familiar, but they do not exist for unscheduled pods and often miss image, volume, and config construction failures | Run `kubectl describe pod` first, then use logs when the container actually started |
| Restarting or deleting pods before collecting evidence | The restart looks harmless, but it can erase previous logs, reset timing clues, and hide the original symptom | Capture status, Events, restart count, and previous logs before mutating state |
| Treating `Running` as healthy | Pod phase is visible and easy to trust, while readiness and endpoint publication are less obvious | Check readiness conditions, endpoints, and the real request path |
| Debugging DNS before checking service endpoints | A successful service lookup sounds like network proof, but DNS can resolve a service with no ready backends | Inspect selectors, labels, readiness, endpoints, and target ports first |
| Reading listed EndpointSlice addresses as ready backends | The `kubectl get endpointslices` table prints every address and hides the `ready` condition | Read conditions with `kubectl describe endpointslices` or `-o yaml` before calling the backends healthy |
| Expecting Events from a multi-object `describe` | Since Kubernetes 1.36, `kubectl describe` shows Events by default only for a single object <!-- exam-version-literal: historical 1.36 --> | Describe one named pod, or pass `--show-events` when describing several |
| Making several speculative fixes at once | Pressure rewards visible action, but multiple changes hide which repair worked and can create new failures | Change one confirmed cause, then validate the original symptom |
| Ignoring namespace and context | Commands may inspect healthy objects while the broken workload lives elsewhere | Confirm context, namespace, and object name before interpreting output |
| Assuming node access is always the next step | SSH debugging feels deeper, but it wastes time when evidence points to workload YAML or service selection | Move to node checks only after pod or node evidence supports that layer |
| Stopping validation at green pod status | A green pod is satisfying, but the workload path may still fail through services, policy, readiness, or dependencies | Validate with rollout status, endpoints, and an in-cluster request that matches the original failure |

---

## Quiz

### Q1: The Rollout That Looks Like an App Crash

Your team deploys a new `api` version, and the deployment stalls. The newest pods show `CrashLoopBackOff`, but a teammate says to immediately run `kubectl logs deployment/api -n prod`. You have two minutes to start correctly. What command do you run first, and what decision will its output help you make?

<details>
<summary>Answer</summary>

Start with `kubectl describe pod <new-api-pod> -n prod`, choosing one of the new failing pods. The description tells you whether Kubernetes successfully scheduled the pod, pulled the image, mounted volumes, built container config, and then started a process that crashed. If Events show an image, ConfigMap, Secret, mount, or probe failure, logs may not be the first useful evidence. If the container did start and terminate, then move to `kubectl logs <pod> -n prod --previous` to inspect the last failed process instance.

</details>

### Q2: The Empty Service

A frontend pod can resolve `checkout.prod.svc.cluster.local`, but HTTP requests to `http://checkout:8080/healthz` time out. `kubectl get svc checkout -n prod` shows the service exists. What evidence do you collect next, and how would two different results change your next step?

<details>
<summary>Answer</summary>

Check the Service's EndpointSlices with `kubectl get endpointslices -n prod -l kubernetes.io/service-name=checkout -o wide` and their conditions with `kubectl describe endpointslices -n prod -l kubernetes.io/service-name=checkout`, then compare the service selector with pod labels using `kubectl get svc checkout -n prod -o yaml` and `kubectl get pods -n prod --show-labels`. If no addresses are listed, focus on a selector mismatch, because DNS has already succeeded. If addresses are listed but not ready, focus on readiness probes and the application. If ready addresses exist, focus on service port to targetPort mapping, NetworkPolicy, and whether the application is actually listening on the target port.

</details>

### Q3: The Pod That Never Had Logs

A pod named `report-worker` is `Pending` for several minutes. A junior engineer says the application logs will explain it, but `kubectl logs report-worker -n analytics` returns an error. Explain why logs are the wrong first evidence and identify the next command.

<details>
<summary>Answer</summary>

Logs are wrong because a `Pending` pod may not have a running container yet. If the scheduler has not assigned the pod or the kubelet has not started the container, there is no application process to produce logs. Run `kubectl describe pod report-worker -n analytics` and read the Events section for `FailedScheduling`, quota, taints, node affinity, PVC binding, or other lifecycle evidence. If the pod has been scheduled but is waiting for setup, the same description will point toward image or volume problems.

</details>

### Q4: The Node-Specific Failure

Three unrelated workloads fail after landing on `worker-2`, while the same workloads run correctly on other nodes. The failing pods show `ContainerCreating` with repeated runtime errors. How do you isolate whether this is a workload problem or a node problem?

<details>
<summary>Answer</summary>

First confirm the placement pattern with `kubectl get pods -A -o wide --field-selector spec.nodeName=worker-2` and compare it with healthy pods on other nodes. Then inspect the node with `kubectl describe node worker-2`, looking for readiness, pressure, runtime, and kubelet-related Events. Because unrelated workloads fail only on one node and the state is `ContainerCreating`, node-level evidence is justified. If you have node access, check `systemctl status kubelet`, `journalctl -u kubelet`, and `systemctl status containerd` on `worker-2`.

</details>

### Q5: The Successful DNS Lookup That Still Fails

A developer proves DNS works by running `nslookup payments` from a client pod. The application still cannot connect to `payments:9000`. Design the next two checks and explain what each one proves.

<details>
<summary>Answer</summary>

First check the Service's EndpointSlices with `kubectl describe endpointslices -n <namespace> -l kubernetes.io/service-name=payments`. This shows whether the service has backend pod addresses and whether each one is ready; the plain `get` table lists addresses without their conditions. Second check the service port and targetPort with `kubectl get svc payments -n <namespace> -o yaml`, then compare it with the container's listening port or named port in the pod spec. DNS success only proves name resolution to the service virtual IP; endpoints and targetPort prove whether traffic has a backend and whether it is sent to the right container port.

</details>

### Q6: The OOMKilled Data Processor

A data-processing pod restarts repeatedly after a new release. `kubectl describe pod` shows the last state reason is `OOMKilled` and exit code `137`. A teammate proposes doubling the memory limit immediately. How do you evaluate whether that is the right repair?

<details>
<summary>Answer</summary>

First confirm the termination evidence in `kubectl describe pod`, then inspect the container's requests and limits with `kubectl get pod <pod> -o yaml` and recent usage if metrics are available through `kubectl top pod <pod> -n <namespace> --containers`. Doubling the limit may be appropriate if legitimate workload demand increased and the node has capacity, but it may hide a memory leak or poor request sizing. Also inspect whether the pod has an unrealistically low limit, whether multiple restarts began after a specific image version, and whether node memory pressure contributed. The repair should address the diagnosed cause, not just remove the visible limit.

</details>

### Q7: The Multi-Container Trap

A pod has an `app` container and a `log-agent` sidecar. The service returns 500 responses, but `kubectl logs web-abc -n prod` shows only healthy sidecar messages. What do you do next, and how do you avoid checking the wrong container again?

<details>
<summary>Answer</summary>

List container names with `kubectl get pod web-abc -n prod -o jsonpath='{.spec.containers[*].name}{"\n"}'`, then read the application container logs with `kubectl logs web-abc -n prod -c app`. If the container has restarted, use `kubectl logs web-abc -n prod -c app --previous`. Multi-container pods require explicit container selection because default log behavior can return a different container than the one serving traffic. The lasting habit is to identify containers before interpreting logs as evidence for the whole pod.

</details>

### Q8: The Fix That Was Not Validated

You fix an image typo in a deployment, and the new pods become `Running`. The task says "make the web application reachable through the `web` service." You are tempted to move on. What validation do you perform before considering the task complete?

<details>
<summary>Answer</summary>

Validate the requested service path, not just pod phase. Run `kubectl rollout status deployment/<name> -n <namespace>` to confirm the rollout converged, then check `kubectl describe endpointslices -n <namespace> -l kubernetes.io/service-name=web` to confirm the service has backends whose `Ready` condition is `true`. Finally, make an in-cluster request from a suitable client pod, such as `kubectl exec -n <namespace> <client-pod> -- wget -qO- http://web:<port>/healthz`. The original requirement was reachability through the service, so `Running` pods alone are insufficient validation.

</details>

### Q9: The Pod Stuck Before Its Image

A new pod on a Kubernetes {{exam-version cka}} cluster has stayed in `ContainerCreating` for four minutes. `kubectl describe pod` shows `PodScheduled=True` and `PodReadyToStartContainers=False` with the message `pod sandbox has no IP address`, and no image pull events. A teammate wants to retag and re-push the image. Which layer do you investigate, and why is the image the wrong suspect?

<details>
<summary>Answer</summary>

Investigate the node's pod networking: the CNI plugin pods (for example in `kube-system`), the kubelet Events on that pod, and whether other new pods on the same node show the same condition. `PodReadyToStartContainers` reports the pod sandbox and its network, which the kubelet prepares before it pulls images, and the `False` message says the sandbox has no IP, so the pipeline has not reached the image pull stage. Re-pushing the image changes nothing at that layer. Check `kubectl get pods -A -o wide --field-selector spec.nodeName=<node>` to see whether the failure follows the node.

</details>

---

## Hands-On Exercise: Systematic Troubleshooting Practice

### Scenario

You will inspect deliberately faulty resources, separate configured defects from observed symptoms, repair the supplied workload, and validate its Service path. The faults are disclosed: the Deployment uses `nginx:latestt` and references a missing `nginx-config`; the Service selects `app: broken-api` instead of `app: broken-app`; a later Pod exits with code `1`; another requests `100` CPU and `100Gi` memory. The readiness probe checks `/ready`, which the supplied ConfigMap repair serves; it is not a separately demonstrated readiness failure.

Inspecting the manifests is part of the exercise. Record which defects you can establish from the spec and which symptoms the cluster actually reports. The supplied startup solution repairs both image and ConfigMap before checking rollout, so it does not demonstrate the effect of each repair independently.

### Setup

This exercise runs in a disposable [kind](https://kind.sigs.k8s.io/) cluster that the Setup block creates for this run only. You need Docker with a running daemon (every `kind` command in this exercise selects kind's Docker provider), kind v0.33.0, and a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image. Use one Bash session for the whole exercise and for the Part 4 worked example. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block first refuses to run if this shell already records a lab cluster, so a second Setup cannot overwrite the first run's names. It checks the `kubectl` client minor and stops outside 1.36 to 1.38, and it records the ID of the Docker daemon that answered, so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. Each refusal prints its reason and leaves the block with a non-zero exit status, so a script or an `&&` chain that runs the exercise stops there instead of going on without a cluster. It makes a private, empty directory with `mktemp -d` and derives a per-run cluster name from that directory's random suffix, so two runs never share a name. With the Docker provider, it creates the cluster from the `kindest/node:v1.37.0` image pinned by digest (the digest the kind v0.33.0 release notes publish for that image, recorded in `docs/pins/kubernetes.yaml`) and writes the cluster's kubeconfig only into the run's directory, so your usual kubeconfig is not changed. It then creates the `troubleshoot` namespace and defines `lab`, which runs `kubectl` with this run's kubeconfig, its context `kind-<cluster name>`, and the `troubleshoot` namespace on every call, with a `kubectl` cache directory inside the run directory, so discovery and HTTP caches for this cluster never land in your home directory. <!-- exam-version-literal: example 1.36 1.38 -->

```bash
lab() {
  command kubectl --kubeconfig "${LAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$LAB_DIR/cache" \
    --context "kind-${LAB_CLUSTER:?run the Setup block first}" --namespace troubleshoot "$@"
}
lab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${LAB_CREATED:-} || -n ${LAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${LAB_CLUSTER:-unknown}'; run lab_cleanup first." >&2; false
elif [[ -z $lab_minor || $lab_minor -lt 36 || $lab_minor -gt 38 ]]; then
  echo "kubectl client minor '${lab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! LAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $LAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset LAB_DOCKER_ID; false
else
  LAB_DIR=$(mktemp -d /tmp/cka-method.XXXXXXXX) &&
    LAB_CLUSTER=cka-method-$(printf %s "${LAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$LAB_DOCKER_ID" > "$LAB_DIR/docker-id" &&
    printf 'LAB_DIR=%s\nLAB_CLUSTER=%s\nLAB_DOCKER_ID=%s\n' "$LAB_DIR" "$LAB_CLUSTER" "$LAB_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$LAB_CLUSTER" --kubeconfig "$LAB_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    LAB_CREATED=true &&
    kubectl --kubeconfig "$LAB_DIR/kubeconfig" --cache-dir "$LAB_DIR/cache" \
      --context "kind-$LAB_CLUSTER" create namespace troubleshoot &&
    lab version
fi
```

Continue only when the block printed the `LAB_DIR=...` and `LAB_CLUSTER=...` lines, kind reported the cluster ready, `namespace/troubleshoot created` appeared, and `lab version` shows a server version of `v1.37.0`. The block must also have printed the `LAB_DOCKER_ID=...` line. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the empty directory with `kept_id=$(<"$LAB_DIR/docker-id"); rm -f "$LAB_DIR/docker-id" && rmdir "$LAB_DIR" && unset LAB_DIR LAB_CLUSTER LAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$LAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$LAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails, so the cluster can survive a failed Setup. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `LAB_CREATED=true` and then the Cleanup block below. If the listing succeeds and does not show the name, remove the run's directory with `rm -f "$LAB_DIR/kubeconfig"; kept_id=$(<"$LAB_DIR/docker-id"); rm -f "$LAB_DIR/docker-id" && rmdir "$LAB_DIR" && unset LAB_DIR LAB_CLUSTER LAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$LAB_DIR/docker-id"; false; }`.

`lab` refuses to run when `LAB_DIR` or `LAB_CLUSTER` is unset, so a new terminal cannot silently fall back to another cluster: Bash prints `LAB_DIR: run the Setup block first` and runs nothing. Even with the variables pasted into another terminal, the lab kubeconfig contains only this run's cluster.

Inspect the fault manifest below and predict one observable symptom before applying it; its namespace comes from `lab`. A prediction is a hypothesis to check, not an Event you can claim to have seen.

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

Start broad and do not fix anything yet. Capture which objects exist, which pods are failing, and which Events appear most recent. Write one sentence describing the first visible symptom before moving deeper.

```bash
lab get deploy,rs,pods,svc,endpointslices -o wide
lab get events --sort-by='.lastTimestamp'
```

Success criteria for this task are evidence-based. You should be able to say whether the deployment created pods, whether the pods reached `Running`, and whether the service has endpoints. If you cannot state those three things, you have not observed enough.

- [ ] Confirmed whether pods were created by the deployment.
- [ ] Confirmed whether the pods reached `Running` and `Ready`.
- [ ] Confirmed whether the service has endpoints.
- [ ] Identified the most recent warning Events without changing any object.

### Task 2: Isolate the First Failing Layer

Inspect one broken pod with `describe`. Do not jump to logs until you know whether the container started. Use the Events section to decide whether the first failing layer is scheduler, image pull, volume mount, container process, readiness, or service selection.

```bash
POD_NAME="$(lab get pods -l app=broken-app -o jsonpath='{.items[0].metadata.name}')"
lab describe pod "$POD_NAME"
```

Distinguish the two configured startup defects from the symptoms you observe. A missing ConfigMap can block volume setup before image-pull failure is reported, because the kubelet mounts volumes before it creates the sandbox and pulls images. An earlier check of this exercise, recorded in the lesson on 2026-09-09 before the 1.37 renewal and not repeated on the 1.37 kind cluster, showed `FailedMount` but did not demonstrate `ErrImagePull` or `ImagePullBackOff` before repair. Your 1.37 run may differ; record what it shows. Identify the image typo from the manifest or pod spec; do not invent an image Event to complete the checklist. If no useful Event has appeared yet, repeat the read-only observations after the controllers have had time to act. <!-- exam-version-literal: example 1.37 -->

- [ ] Identified the image typo from the manifest or pod spec, separately recording any observed image Events.
- [ ] Recorded the observed mount symptom and its relation to the missing `nginx-config`, or noted that the observation is still pending.
- [ ] Avoided using logs before the container had actually started.
- [ ] Wrote a short hypothesis for each blocker before applying its repair.

### Task 3: Repair the Confirmed Startup Blockers

Before opening the supplied solution, write the evidence for each configured defect, your proposed repair, and the observation that would support recovery. The solution below changes the image and creates the ConfigMap consecutively, then checks rollout. It does not pause for observation between those two mutations; keep that limitation in your explanation of what caused recovery.

<details>
<summary>Show supplied startup repairs and rollout check</summary>

```bash
lab set image deployment/broken-app app=nginx:1.27
lab create configmap nginx-config --from-literal=default.conf='server { listen 80; location / { return 200 "ok\n"; } location /ready { return 200 "ready\n"; } }'
lab rollout status deployment/broken-app --timeout=90s
lab get pods -l app=broken-app
```

</details>

If the rollout still does not complete, inspect the newest pod again. Treat readiness as a condition to verify, not a failure you must encounter. These combined repairs can allow startup and readiness to succeed together while the Service selector remains wrong.

- [ ] Fixed the image reference to a valid nginx image tag.
- [ ] Created the missing ConfigMap in the same namespace as the pod.
- [ ] Recorded rollout and pod state after the combined repairs, without attributing recovery to one change alone.
- [ ] Confirmed the deployment pods are `Running` and ready before moving to service validation.

### Task 4: Validate the Service Path

Now test the requirement a user would care about: traffic through the service. The service object exists, but the selector is intentionally wrong. Use endpoints and labels to prove the cause before patching it.

```bash
lab get svc broken-app -o yaml
lab get endpointslices -l kubernetes.io/service-name=broken-app -o wide
lab get pods --show-labels
```

Before opening the solution, write down the selector mismatch, your proposed patch, and the response you expect through the Service. Then use the supplied patch, create a temporary client pod, and test the cluster DNS name and port.

<details>
<summary>Show supplied selector repair and Service request</summary>

```bash
lab patch svc broken-app --type='merge' -p '{"spec":{"selector":{"app":"broken-app"}}}'
lab describe endpointslices -l kubernetes.io/service-name=broken-app
lab run client --image=busybox:1.36 --restart=Never -- sleep 3600
lab wait --for=condition=Ready pod/client --timeout=90s
lab exec client -- wget -qO- http://broken-app:8080/
```

</details>

The configured response is `ok` from nginx through the Service. Record the actual response; a successful patch or ready client alone does not prove it. If the request fails, inspect endpoints, targetPort, pod readiness, and client status before changing anything else.

- [ ] Proved the original service selector did not match the backend pod labels.
- [ ] Patched the service selector to `app: broken-app`.
- [ ] Confirmed the service has endpoints after the patch, and that their `Ready` condition is `true`.
- [ ] Tested traffic through `http://broken-app:8080/` from inside the namespace.

### Task 5: Diagnose a Repeated Container Exit

Inspect the Pod's command before creating it: once the container starts, it prints output and exits with code `1`. Predict the termination evidence, then capture previous logs and status before proposing a repair. A sampled status need not show `CrashLoopBackOff` for you to prove that a container instance exited.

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

Observe status and inspect `describe` first. `logs --previous` requires a previous container instance; it may fail while the Pod is still starting or before a restart has supplied that history. While the Pod waits to restart (`STATUS` shows `Error` or `CrashLoopBackOff`), it can also print `unable to retrieve container logs for containerd://...` and still exit with status `0`; that line is not the previous instance's output, and the JSONPath exit code then appears at the end of the same line. If so, record the current state and repeat these observations while `lab get pod crash-pod` shows `RESTARTS` of at least `1` and `STATUS` `Running`: each instance runs for about 30 seconds, which leaves time for the commands. Confirm the previous termination exit code when available, then propose a change and explain how you would validate it.

```bash
lab get pod crash-pod
lab describe pod crash-pod
lab logs crash-pod --previous
lab get pod crash-pod -o jsonpath='{.status.containerStatuses[0].lastState.terminated.exitCode}{"\n"}'
```

You do not need to repair this standalone pod unless you want extra practice. The important outcome is explaining why `--previous` matters and why the failure is application process behavior rather than scheduling, image pull, or volume setup.

- [ ] Recorded actual Pod/container state and a previous termination with exit code `1`; did not require a sampled `CrashLoopBackOff` status.
- [ ] Used `kubectl logs --previous` to inspect the terminated container instance.
- [ ] Retrieved the last exit code with JSONPath.
- [ ] Explained why the failure is inside the container process after startup.

### Task 6: Diagnose a Pending Pod

Inspect the request of `100` CPU and `100Gi` memory. This exercise expects a small cluster such as the single-node kind lab cluster, where no node can fit those requests; on a larger cluster, this manifest does not guarantee a resource-related scheduling failure. Compare the request with node capacity and record scheduler evidence rather than assuming `Pending` from the YAML alone.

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

Inspect scheduler evidence and node capacity. For an unscheduled Pod whose container has never started, application logs cannot explain the failure. If scheduling observations are still pending, repeat the read-only checks rather than inventing an Event.

```bash
lab get pod pending-pod
lab describe pod pending-pod
lab get nodes
lab describe node "$(lab get nodes -o jsonpath='{.items[0].metadata.name}')" | sed -n '/Allocatable/,/System Info/p'
```

A supported answer connects an observed `FailedScheduling` message to the resource request and available capacity. If the Pod schedules, record that the cluster did not reproduce the intended resource failure. Propose a repair appropriate to the observed constraint; this task does not execute or validate that repair.

- [ ] Recorded whether the Pod remained unscheduled on this cluster.
- [ ] Captured the actual `FailedScheduling` message, or documented that the intended failure was not reproduced.
- [ ] Explained why logs are not useful for an unscheduled pod.
- [ ] Proposed a repair that addresses requests or capacity rather than restarting the pod.

### Cleanup

Remove only what Setup created: this run's kind cluster (which also removes the Part 4 worked example and every exercise object) and the run's private directory. The function refuses to run unless this session created the cluster and `LAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `LAB_DIR`, so a directory and a name restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. Otherwise it deletes the cluster by its per-run name with the Docker provider (the same provider Setup used, whatever `KIND_EXPERIMENTAL_PROVIDER` your shell sets) and the run's kubeconfig, checks that kind can list clusters, confirms that kind no longer lists it, and only then removes the kubeconfig file and the empty directory, together with the run's `kubectl` cache directory inside it. It never touches another kind cluster or your usual kubeconfig. It never touches your own `kubectl` cache either.

```bash
lab_cleanup() {
  local clusters daemon recorded extra
  [[ ${LAB_CREATED:-} == true && -n ${LAB_CLUSTER:-} && -d ${LAB_DIR:-} && -n ${LAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $LAB_DIR =~ ^/tmp/cka-method\.[[:alnum:]]{8}$ ||
    $LAB_CLUSTER != "cka-method-$(printf %s "${LAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$LAB_DIR and $LAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$LAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$LAB_DOCKER_ID" ]]; then
    echo "The daemon record $LAB_DIR/docker-id is missing or differs from LAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run lab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$LAB_CLUSTER" --kubeconfig "$LAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $LAB_DIR until deletion of $LAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$LAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $LAB_CLUSTER; run lab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$LAB_DIR/cache" && rm -f -- "$LAB_DIR/kubeconfig" && if ! extra=$(find "$LAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $LAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$LAB_DIR/docker-id" && rmdir -- "$LAB_DIR" || { printf '%s\n' "$recorded" > "$LAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $LAB_CLUSTER and $LAB_DIR."
  unset LAB_CREATED LAB_CLUSTER LAB_DIR LAB_DOCKER_ID lab_minor
  unset -f lab
}
if ! lab_cleanup; then
  echo "lab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

There is no automatic EXIT cleanup: interrupting diagnosis must not silently delete the exercise. If `rmdir` reports that the directory is not empty, you saved other files there; move them out, leave the `docker-id` file in place, and run the Cleanup block again. If `kind get clusters` fails, the function keeps the run's directory and variables so you can run it again once kind works. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `rm -f "$LAB_DIR/kubeconfig" "$LAB_DIR/kubeconfig.lock"` and run the Cleanup block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, recover in a new one with the `LAB_DIR=...`, `LAB_CLUSTER=...` and `LAB_DOCKER_ID=...` lines Setup printed (if you no longer have them, `ls -d /tmp/cka-method.*` shows run directories, and each cluster name is `cka-method-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `LAB_DOCKER_ID=$(<"$LAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone). Set the variables to those values, confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `LAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and it deletes the cluster through the run's own kubeconfig, so kind never touches your usual kubeconfig. Do this only for a run directory and cluster you know this exercise created.

### Exercise Reflection

After cleanup, write a brief troubleshooting note for yourself. It should include the initial symptom, the first failing layer, the evidence command that proved it, the repair, and the validation command. This reflection is not busywork; it builds the same concise reasoning you will need during the CKA and during real incident handoffs.

### Card A: The first command for a CrashLoopBackOff pod is to delete it so Kubernetes recreates a clean pod.

<details>
<summary>Reveal the failure layer and next action</summary>

**False.** Failure layer: container startup and process execution lifecycle. Deleting the pod destroys previous container logs and restart history needed to understand why the container failed, and a controller will only create an identical replacement that encounters the same startup defect. Next action: inspect container state, termination exit codes, and lifecycle events using `kubectl describe pod <pod> -n <namespace>`, then retrieve logs from the failed process using `kubectl logs <pod> -n <namespace> --previous`.

</details>

### Card B: A successful DNS lookup for a ClusterIP Service proves the backend pods are ready.

<details>
<summary>Reveal the failure layer and next action</summary>

**False.** Failure layer: service discovery abstraction versus endpoint slice population and pod readiness. Cluster DNS resolution confirms only that the service name maps to the assigned ClusterIP virtual address (the ClusterIP claim does not apply to a headless Service or an ExternalName Service); it does not check whether any backend workloads match the selector or pass readiness probes. Next action: verify backend readiness by running `kubectl describe endpointslices -n <namespace> -l kubernetes.io/service-name=<svc>`, which shows each address with its `Ready` condition, and compare service selectors against pod labels using `kubectl get svc <svc> -n <namespace> -o yaml`.

</details>

### Card C: kubectl top is the first command for an OOMKilled pod, before kubectl describe pod.

<details>
<summary>Reveal the failure layer and next action</summary>

**False.** Failure layer: metrics server observability versus historical container termination metadata. The metrics pipeline provides only point-in-time resource consumption for currently running containers and cannot capture the exact memory threshold at the instant of process termination. Next action: run `kubectl describe pod <pod> -n <namespace>` to examine the `Last State` block for an `OOMKilled` termination reason, exit code `137`, and the container memory limit, then evaluate resource allocation with `kubectl get pod <pod> -n <namespace> -o yaml`.

</details>

### Card D: Empty endpoints mean CoreDNS is down, so read CoreDNS logs before the Service selector.

<details>
<summary>Reveal the failure layer and next action</summary>

**False.** Failure layer: workload label matching and controller reconciliation versus cluster DNS infrastructure. The EndpointSlice and Endpoints controllers populate backend addresses by matching the Service selector against labeled pods in the same namespace, which is completely independent of CoreDNS daemon operations. Next action: inspect the Service selector using `kubectl get svc <svc> -n <namespace> -o yaml`, list matching pod labels with `kubectl get pods -n <namespace> --show-labels`, and confirm container readiness conditions before investigating DNS infrastructure.

</details>

**Success Criteria**: Verify each troubleshooting resolution using cluster events, workload lifecycle states, and verified network reachability before concluding your practice, ensuring disciplined evidence collection across every diagnostic layer.

- [ ] Recorded the first symptom without exaggerating it.
- [ ] Named the first failing layer for each broken object.
- [ ] Matched each fix to evidence rather than to a guess.
- [ ] Designed a short exam-time troubleshooting plan that preserves evidence, protects time, and proves the fix before moving to the next task.
- [ ] Validated the service path, not only pod status.
- [ ] Cleaned up all exercise resources.

---

## Learner check

> The hands-on exercise defines `lab` to keep its supplied commands on its own kind cluster and `troubleshoot` namespace. Run those blocks and the worked examples in Sections 1.5, 3.6 and 4.2 in the same Bash session after a successful Setup. The helper is for this exercise only.

You are evaluating an OOMKilled pod before raising its memory limit. Which command shows per-container CPU and memory usage from the metrics API, and why should you run it after reading `kubectl describe pod` rather than before?

---

## Sources

- [training.linuxfoundation.org: certified kubernetes administrator cka](https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/) — The Linux Foundation CKA page explicitly lists Troubleshooting at 30% and states the exam is a 2-hour performance-based test.
- [Pod Lifecycle](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/) — Backs pod phases, container states, restart behavior, CrashLoopBackOff semantics, init-container sequencing, readiness-related lifecycle concepts, and general pod-state troubleshooting vocabulary.
- [Debug Services](https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/) — Backs service-level checks such as verifying Service existence, selector matching, EndpointSlice population, and the classic 'service has no endpoints' troubleshooting flow.
- [Service](https://kubernetes.io/docs/concepts/services-networking/service/) — Backs Service types and behavior: ClusterIP, NodePort default range, LoadBalancer semantics, ExternalName, headless Services, selectors, DNS-based discovery, and readiness/endpoints relationships.
- [kubernetes.io: components](https://kubernetes.io/docs/concepts/overview/components/) — The Kubernetes components overview defines the API server, scheduler, and controller manager responsibilities directly.
- [Services, Load Balancing, and Networking](https://kubernetes.io/docs/concepts/services-networking/) — Backs the Kubernetes network model: pod IPs, pod-to-pod reachability expectations, Service abstractions, EndpointSlice involvement, and high-level networking architecture used in troubleshooting workflows.
- [Debug Running Pods](https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/) — Backs use of describe, logs, events, exec, and YAML inspection to diagnose pod startup, scheduling, and runtime failures.
- [kubectl logs](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/) — Backs exact kubectl logs behavior and flags such as container selection, follow mode, timestamps, tail, since, previous logs, and all-containers retrieval.
- [Logging Architecture](https://kubernetes.io/docs/concepts/cluster-administration/logging/) — Backs stdout/stderr logging expectations, node log-file locations, kubelet-managed log handling/rotation context, and sidecar-based logging patterns for file-writing applications.
- [kubeadm Implementation Details](https://kubernetes.io/docs/reference/setup-tools/kubeadm/implementation-details/) — Backs kubeadm-managed control-plane layout, especially static pod manifest paths under /etc/kubernetes/manifests, host networking defaults, and local etcd static-pod behavior.
- [DNS for Services and Pods](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/) — Backs cluster DNS behavior, service and pod DNS records, namespace-qualified lookups, headless-service DNS results, and the role of cluster DNS in service discovery troubleshooting.
- [Network Policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/) — Backs NetworkPolicy semantics, ingress/egress controls, additive policy behavior, pod/namespace/IPBlock selectors, and the requirement for a network plugin that enforces NetworkPolicy.
- [Kubernetes API Health Endpoints](https://kubernetes.io/docs/reference/using-api/health-checks/) — Useful for the module’s control-plane triage guidance, especially /readyz and verbose health checks.

Kubernetes 1.37 renewal sources, all verified 2026-11-29 against the current kubernetes.io docs (which serve v1.37), the release CHANGELOGs, and upstream source at tag `v1.37.0`: <!-- exam-version-literal: historical 1.37 -->

- [EndpointSlices](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/) — "Conditions": `serving` maps to the Pod's `Ready` condition and `ready` is "essentially a shortcut for checking `serving` and not `terminating`". Source `staging/src/k8s.io/endpointslice/utils.go` (`podToEndpoint`) and `util/controller_utils.go` (`ShouldPodBeInEndpoints`) at `v1.37.0` include not-ready Pods that have an IP; `pkg/printers/internalversion/printers.go` (`formatDiscoveryEndpoints`) prints every address without its conditions and `<unset>` for an empty list.
- [Service: Endpoints (deprecated)](https://kubernetes.io/docs/concepts/services-networking/service/#endpoints) — v1 Endpoints deprecated in v1.33 ([CHANGELOG-1.33](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.33.md), #130098). <!-- exam-version-literal: historical 1.33 -->
- [Kubernetes v1.36 CHANGELOG](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) — `kubectl describe` shows related events by default only for a single object (#137145); `kubectl logs -f` waits for `ContainerCreating`/`PodInitializing` containers (#136411); `kubectl logs`/`exec` list valid container names (#136973); `kubectl debug` default profile `general` (#135874); `PodReadyToStartContainers` set right after sandbox creation (#134660); `NodeLogQuery` GA (#137544). <!-- exam-version-literal: historical 1.36 -->
- [Kubernetes v1.37 CHANGELOG](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) — `PodReadyToStartContainers` promoted to GA (#140488) and given a diagnostic message when `False` (#135300). <!-- exam-version-literal: historical 1.37 -->
- [Pod Lifecycle: Pod phase and container restarts](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase) — phase definitions, `Failed` only when no container "is set for automatic restarting", kubectl `STATUS` versus phase, and the 10s doubling restart backoff capped at 300 seconds with a reset after ten minutes (source `pkg/kubelet/kubelet.go` at `v1.37.0`).
- [kubectl events](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_events/) — `--for` and `--types`; stable since v1.28 per [KEP-1440](https://github.com/kubernetes/enhancements/tree/master/keps/sig-cli/1440-kubectl-events); ordering from `eventTime()` in `staging/src/k8s.io/kubectl/pkg/cmd/events/events.go` at `v1.37.0`. <!-- exam-version-literal: historical 1.28 -->
- [kubectl logs source](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/logsforobject.go) — default container: the `kubectl.kubernetes.io/default-container` annotation, else `spec.containers[0]`, with the `Defaulted container` notice on stderr.
- [kube-apiserver reference](https://kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/) — `--event-ttl` default `1h0m0s`.
- [System Logs: Log query](https://kubernetes.io/docs/concepts/cluster-administration/system-logs/#log-query) — node log query; at `v1.37.0` the kubelet defaults are `enableSystemLogHandler: true` and `enableSystemLogQuery: false` (`pkg/kubelet/apis/config/v1beta1/defaults.go`, `types.go`), which the docs page describes differently, so the lesson follows the source.
- [Storage Classes: Volume binding mode](https://kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode) — `WaitForFirstConsumer` delays binding and provisioning until a Pod uses the claim; kind v0.33.0's default `standard` class uses it (`pkg/build/nodeimage/const_storage.go`).
- [Version Skew Policy: kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — "`kubectl` is supported within one minor version (older or newer) of `kube-apiserver`."
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — `kindest/node:v1.37.0` digest used by the lab, also recorded in `docs/pins/kubernetes.yaml`.

## Next Module

Continue to [Module 5.2: Application Failures](../module-5.2-application-failures/) to learn how to troubleshoot pods, deployments, probes, configuration errors, and application-level failures in more depth.
