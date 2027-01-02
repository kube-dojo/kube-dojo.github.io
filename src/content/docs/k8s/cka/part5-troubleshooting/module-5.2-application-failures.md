---
revision_pending: false
title: "Module 5.2: Application Failures"
slug: k8s/cka/part5-troubleshooting/module-5.2-application-failures
sidebar:
  order: 3
lab:
  id: cka-5.2-application-failures
  url: https://killercoda.com/kubedojo/scenario/cka-5.2-application-failures
  duration: "45-55 min"
  difficulty: intermediate
  environment: kubernetes
---

> **Complexity**: `[MEDIUM]` — Most common troubleshooting scenarios
>
> **Time to Complete**: 45-55 minutes
>
> **Prerequisites**: [Module 5.1 (Troubleshooting Methodology)](../module-5.1-methodology/), [Module 2.1 (Pods)](../../part2-workloads-scheduling/module-2.1-pods/) through [Module 2.7 (ConfigMaps and Secrets)](../../part2-workloads-scheduling/module-2.7-configmaps-secrets/)

> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Every statement on this page was verified against the Kubernetes 1.37 documentation and v1.37.0 source code on 2027-01-02; see [Sources](#sources). <!-- exam-version-literal: historical 1.37 -->

---

## What You'll Be Able to Do

By the end of this module and its hands-on lab, you will be able to:

- **Locate** where a Pod failed along the startup path (scheduling, volume and image preparation, init containers, app startup, or readiness) before choosing a fix.
- **Diagnose** a `CrashLoopBackOff` container from its termination state, exit code, and `--previous` logs, and verify a corrected Pod.
- **Resolve** missing ConfigMap and Secret dependencies without overwriting existing keys.
- **Trace** a stalled Deployment rollout through its active ReplicaSet and failing Pod Events before rolling back or fixing forward.
- **Distinguish** `OOMKilled` from other exit code `137` kills and fix memory limits cleanly.
- **Debug** failing readiness, liveness, and startup probes and verify Service EndpointSlice readiness.

---

## Why This Module Matters

Picture a release window. A team runs `kubectl apply`, sees `configured`, and five minutes later reports that the application is down. One Pod shows `ImagePullBackOff`. A second sits in `ContainerCreating`. A third briefly turns `Running` and then loops in `CrashLoopBackOff`.

None of those words is a root cause. Each word is a signpost showing *which step* in the Pod's life stopped, and *which Kubernetes component* holds the evidence:

- The **scheduler** picks a node for the Pod.
- The **kubelet** (the node agent) sets up networking and volumes, asks the **container runtime** to pull images and start containers, and runs probes.
- Controllers such as the **Deployment** controller create and scale **ReplicaSets** to roll out changes.

Think of a Pod like an order moving through a restaurant kitchen. The kitchen must accept the ticket (scheduling), gather the ingredients (volumes, ConfigMaps, Secrets, and images), finish prep work (init containers), cook the dish (main containers), and confirm it is ready before the waiter serves it (readiness probes). Checking application logs when a Pod is still in `ContainerCreating` is like tasting the sauce before the ingredients have arrived. Follow the checkpoints in order, read the component that reported the stop, and explain *why* your fix works—not just that the Pod turned green.

## Reading the Pod Startup Path

Every Pod moves through five ordered checkpoints before it serves traffic ([Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase)):

1. **Scheduling**: the scheduler picks a node that meets requests, taints, selectors, and volume bindings.
2. **Preparation**: the kubelet mounts volumes, creates the Pod sandbox, and configures networking through the **CNI** (Container Network Interface) plugin ([`kubelet.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go#L2229-L2268)).
3. **Init containers**: containers that run before the main app pull their images and run in order.
4. **Main containers**: application containers pull their images and start.
5. **Readiness**: if readiness probes or readiness gates are configured, they must pass before the Pod becomes `Ready` and receives Service traffic.

```text
┌──────────────────────────────────────────────────────────────┐
│                    POD STARTUP SEQUENCE                       │
│                                                               │
│   1. Scheduling     2. Preparation      3. Init Containers   │
│   ┌──────────┐     ┌──────────────┐    ┌──────────────┐     │
│   │ Pending  │────▶│ Container    │───▶│ Pull & run   │     │
│   │          │     │ Creating     │    │ in order     │     │
│   └──────────┘     └──────────────┘    └──────────────┘     │
│        │                  │                   │              │
│        ▼                  ▼                   ▼              │
│   • Node choice      • Mount volumes    • Regular: exit 0    │
│   • Requests fit     • Sandbox & CNI    • Sidecar: started   │
│   • Taints/affinity                                          │
│                                                               │
│   4. Running         5. Ready                                │
│   ┌──────────────┐  ┌──────────────┐                        │
│   │ Main         │─▶│ Readiness    │                        │
│   │ Containers   │  │ (if set)     │                        │
│   └──────────────┘  └──────────────┘                        │
│        │                   │                                 │
│        ▼                   ▼                                 │
│   • Pull & start     • Probes/gates pass                     │
│   • Run probes       • EndpointSlice ready                   │
│                                                               │
└──────────────────────────────────────────────────────────────┘
```

Step 3 has two kinds of init container. A regular [init container](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/init-containers/#understanding-init-containers) must exit with code `0` before the next one starts; if it fails or hangs, the main container never starts, so plain `kubectl logs <pod>` cannot return app logs until you target the init container with `-c`. A [native sidecar](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/#pod-sidecar-containers) is an init container with `restartPolicy: Always`: it stays running for the life of the Pod, and Kubernetes moves on as soon as the sidecar has started (and passed its startup probe, if set).

On any multi-container Pod, pass `-c <container>` to [`kubectl exec`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_exec/#options) and `kubectl logs`. Otherwise `kubectl` picks the container named in the [`kubectl.kubernetes.io/default-container`](https://v1-37.docs.kubernetes.io/docs/reference/labels-annotations-taints/#kubectl-kubernetes-io-default-container) annotation or falls back to the first container in `.spec.containers` ([`logsforobject.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/logsforobject.go)). Also remember that commands run with `kubectl exec` (`sh`, `curl`, `cat`) require those binaries to exist inside that container image.

### Scheduling vs. Preparation (`Pending` and `ContainerCreating`)

Pod phase `Pending` covers *everything* from Pod creation until all containers are created—including image pulls and volume mounts after the Pod already has a node ([Pod phase](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-phase)). The `STATUS` column of `kubectl get pods` narrows it down (`ContainerCreating`, `ErrImagePull`), and `.spec.nodeName` plus the `PodScheduled` condition tell you whether the scheduler placed it.

[`kubectl describe pod`](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/#using-kubectl-describe-pod-to-fetch-details-about-pods) is usually the fastest first step because it combines Pod status, container state, volumes, and recent Events in one view. Note one `kubectl` detail introduced in 1.36: [`kubectl describe`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/describe/describe.go) prints Events by default for a single exact object (or a selector matching one object), but omits Events when multiple objects match or when falling back to name-prefix expansion. Pass `--show-events=true` whenever you describe by label selector or want predictable Event output. <!-- exam-version-literal: historical 1.36 -->

```bash
# Check whether the scheduler placed the Pod
kubectl -n <namespace> get pod <pod> -o jsonpath='{.spec.nodeName}{"\t"}{.status.conditions[?(@.type=="PodScheduled")].status}{"\n"}'

# Read Pod details and Events
kubectl -n <namespace> describe pod <pod> --show-events=true | sed -n '/^Events:/,$p'
```

When `.spec.nodeName` is empty, focus on scheduling. The scheduler compares declared CPU and memory **requests** against each node's unallocated request budget, *not* live OS free RAM ([Resource Management](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#how-pods-with-resource-requests-are-scheduled)). A node can have gigabytes of free physical memory and still reject a Pod with `Insufficient memory` because existing Pods already reserved the node's allocatable budget.

| Scheduler Event | Likely Cause | Next Action |
|---|---|---|
| `0/3 nodes are available` | No node satisfies all constraints | Read the rest of the Event line for the exact reason |
| `Insufficient cpu` or `Insufficient memory` | Requests exceed unallocated node capacity | Lower oversized requests, free capacity, or add nodes |
| `node(s) had untolerated taint(s)` | A node taint blocks scheduling | Check why the taint is there ([Taints by condition](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/#taint-nodes-by-condition)); fix node pressure first, or add a toleration only when placement is intentional |
| `node(s) didn't match Pod's node affinity/selector` | `nodeSelector` or affinity mismatch | Compare Pod rules with `kubectl get nodes --show-labels` |
| `persistentvolumeclaim "NAME" not found` | Referenced PVC is missing | Create the PVC for a new app; for existing stateful data, locate the original PV or backup first ([Reserving a PV](https://v1-37.docs.kubernetes.io/docs/concepts/storage/persistent-volumes/#reserving-a-persistentvolume)) |
| `pod has unbound immediate PersistentVolumeClaims` | PVC has no bound PV | Inspect the PVC and its StorageClass |

Once the Pod has a node, the [`PodReadyToStartContainers`](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-ready-to-start-containers) condition—which reached GA (Stable) in Kubernetes 1.37 ([CHANGELOG-1.37](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md))—tells you whether sandbox setup succeeded. The kubelet sets `PodReadyToStartContainers` to `True` once the Pod sandbox, CNI networking, volumes, and dynamic resources are ready. When it is `False` in Kubernetes 1.37, its message explains what blocked sandbox setup (such as a missing sandbox or Pod IP). If it is `True` while the Pod is still not running, look at init containers, image pulls, container configuration, or restart backoff. <!-- exam-version-literal: historical 1.37 -->

```bash
# Check sandbox readiness and its diagnostic message
kubectl -n <namespace> get pod <pod> -o jsonpath='{range .status.conditions[?(@.type=="PodReadyToStartContainers")]}{.status}{"\t"}{.message}{"\n"}{end}'
```

**Pause and predict:** A Pod stays in `ContainerCreating` for two minutes and `kubectl logs` reports that the container is waiting to start. Why are application logs unavailable, and what should you read next?

<details>
<summary>Check your prediction</summary>

The container process has not started yet because the kubelet is still preparing the sandbox, networking, volumes, ConfigMaps, Secrets, or image pulls. Read `kubectl describe pod <pod> --show-events=true` and the `PodReadyToStartContainers` condition instead.

</details>

| Preparation Reason or Event | Cause | Next Action |
|---|---|---|
| `ErrImagePull`, then `ImagePullBackOff` | Image pull failed (bad tag, auth, unreachable registry, rate limit) | Read the `Failed` Event text; fix image or pull Secret |
| `InvalidImageName` | Malformed image reference | Fix the image string in the Pod or controller template |
| `FailedMount` / `MountVolume.SetUp failed` | Required volume source missing or unmountable | Check the named ConfigMap, Secret, or PVC in the same namespace |
| `CreateContainerConfigError` | Kubelet cannot build container config (missing required env source/key, or `runAsNonRoot` on a root image) | Read the waiting message and Events for the exact field or object |
| `network not ready` | CNI plugin is not ready on the node | Inspect CNI Pods in `kube-system` |

## Diagnosing CrashLoopBackOff and Exit Evidence

`CrashLoopBackOff` means the kubelet started the container, the process exited, and the kubelet is waiting before trying again ([Pod Lifecycle — Container restarts](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#container-restarts)).

Under a policy that restarts the container, the kubelet restarts it immediately after the first exit and starts an exponential **backoff** timer ([`kuberuntime_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_manager.go)). From the second exit onward, the default wait is `10s`, doubling after each exit (`20s`, `40s`, `80s`, `160s`) up to a default cap of `300s` (five minutes) ([`defaults.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go)). After the container runs cleanly for a fixed 10 minutes (`600s`), the kubelet resets the backoff timer ([`kubelet.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go#L1085-L1090)).

```text
┌──────────────────────────────────────────────────────────────┐
│                   CRASHLOOPBACKOFF CYCLE                      │
│                                                               │
│   Container Start ──▶ Container Exit ──▶ Backoff Wait ──┐    │
│         ▲                                               │    │
│         └───────────────────────────────────────────────┘    │
│                                                               │
│   Default delay before each restart:                          │
│   1st exit: restart at once                                   │
│   2nd exit: wait 10s     5th exit: wait 80s                   │
│   3rd exit: wait 20s     6th exit: wait 160s                  │
│   4th exit: wait 40s     7th+ exit: wait 300s (default cap)   │
│                                                               │
│   Resets after running cleanly for 10m (fixed 600s)           │
└──────────────────────────────────────────────────────────────┘
```

With `KubeletCrashLoopBackOffMax` (Beta and enabled by default since Kubernetes 1.35; [Configurable container restart delay](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#configurable-container-restart-delay)), a node's kubelet configuration can lower `crashLoopBackOff.maxContainerRestartPeriod` anywhere from `1s` to `300s`. If a node sets a cap below `10s`, every backoff wait uses that cap—while the kubelet's backoff reset window remains a fixed `600s` clean run regardless of the per-node cap ([`kubelet.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go#L1085-L1090)). <!-- exam-version-literal: historical 1.35 -->

### Container Restart Policies and Rules

By default, every container follows the Pod's `.spec.restartPolicy` (`Always`, `OnFailure`, or `Never`), and Deployment Pods must keep Pod-level `restartPolicy: Always` (use a [Job](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/job/) for run-to-completion tasks).

With `ContainerRestartRules` (Beta and enabled by default since Kubernetes 1.35; [Container restart rules](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#container-restart-rules)), individual containers can override that default: an app container can set `restartPolicy` to `Always`, `OnFailure`, or `Never`; a regular init container can set `OnFailure` or `Never` (setting `Always` on an `initContainers` entry makes it a [native sidecar](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-level-container-restart-policy)); and any container that sets its own `restartPolicy` can attach exit-code `restartPolicyRules` (`In` or `NotIn`). The kubelet applies the first matching rule, falling back to the container's `restartPolicy` and then the Pod's policy ([`pkg/api/v1/pod/util.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/api/v1/pod/util.go)). <!-- exam-version-literal: historical 1.35 -->

With `RestartAllContainersOnContainerExits` (Beta and enabled by default since Kubernetes 1.36; [Restart all containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#restart-all-containers)), a rule can also use `action: RestartAllContainers`. When that container exits with a matching exit code, the kubelet terminates and restarts *all* init, sidecar, and app containers in the Pod in place—keeping the Pod's UID, IP, and volumes, and re-running init containers. While the reset runs, the Kubernetes 1.37 API sets condition [`AllContainersRestarting`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/types.go#L3768-L3769) to `True` (some v1.37 docs still call it `PodRestartInPlace`). Check container-level policies whenever a container stays `Terminated` instead of restarting, or when every container in a Pod restarts together. <!-- exam-version-literal: historical 1.36 1.37 -->

### Collecting Exit Evidence in Order

Inspect a crashing Pod in four quick steps: restart counts, Events, current and previous terminated state, and `--previous` logs. Check **both** `state.terminated` and `lastState.terminated`: on a container's very first exit, the exit code can appear in `state.terminated` while `lastState.terminated` is still empty.

**Pause and predict:** A Pod has restarted five times and currently shows `Running`. Where do you find the message from the crash that caused the last restart?

<details>
<summary>Check your prediction</summary>

Read the previous container instance with `kubectl -n <namespace> logs <pod> -c <container> --previous` and inspect `lastState.terminated` in `kubectl describe pod`. Current logs belong to the newly started container, which may not have crashed yet.

</details>

```bash
# 1. Check per-container restart counts and current/previous exit reasons
kubectl -n <namespace> get pod <pod> -o jsonpath='{range .status.containerStatuses[*]}{.name}{"\trestarts="}{.restartCount}{"\tstate="}{.state.terminated.reason}{":"}{.state.terminated.exitCode}{"\tlast="}{.lastState.terminated.reason}{":"}{.lastState.terminated.exitCode}{"\n"}{end}'

# 2. Read logs from the previous terminated instance
kubectl -n <namespace> logs <pod> -c <container> --previous --tail=50
```

Two `kubectl` improvements added in 1.36 help here ([CHANGELOG-1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md)): passing a wrong name to `-c` on `kubectl logs` or `kubectl exec` now lists the valid container names, and `kubectl logs -f` on a `ContainerCreating` or `PodInitializing` Pod waits up to `--pod-running-timeout` (`20s` by default; [`logs.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/logs/logs.go)) instead of failing right away. <!-- exam-version-literal: historical 1.36 -->

### Interpreting Exit Codes and `OOMKilled`

Exit codes are clues, not standalone proof—any process can call `exit 137` on its own. Always pair the exit code with the termination `reason`, Events, and logs. Also note that a missing entrypoint binary often fails at container start with `RunContainerError` rather than shell exit code `127`.

| Exit Code | Signal | Conventional Meaning | Common Kubernetes Cause |
|---|---|---|---|
| `0` | — | Clean exit | Process finished; under `restartPolicy: Always`, repeated exits still trigger `CrashLoopBackOff` |
| `1` | — | Generic error | App bug, unhandled exception, or missing runtime config |
| `2` | — | Shell syntax or usage error | Broken `command` or `args` |
| `126` | — | Not executable | Missing execute permission on entrypoint |
| `127` | — | Command not found | Missing binary in container shell command |
| `137` | `SIGKILL` (9) | Force killed | `OOMKilled` (confirm `reason`), grace period expired, or `kill -9` |
| `139` | `SIGSEGV` (11) | Segmentation fault | Memory corruption or binary crash |
| `143` | `SIGTERM` (15) | Graceful stop | Normal shutdown or probe stop (`SIGTERM` is the default stop signal unless the image sets `STOPSIGNAL`; [Pod termination stop signals](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-termination/#pod-termination-stop-signals)) |

`OOMKilled` means the Linux kernel killed the container for exceeding memory—which happens to healthy apps too when their normal startup footprint exceeds the limit ([Assign Memory Resources](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/assign-memory-resource/#exceed-a-container-s-memory-limit)). Check three memory boundaries before raising a limit:

1. **Container limit**: `.spec.containers[*].resources.limits.memory`.
2. **Pod-level limit**: `.spec.resources.limits.memory`. With `PodLevelResources` (Beta and enabled by default since Kubernetes 1.34; [Pod-level resource specification](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#pod-level-resource-specification)), a Pod can set a shared memory cap across all containers (**Kubernetes 1.38 difference:** [Stable](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L476); the 1.37 exam runs the Beta). Raising one container's limit does not raise the Pod-level cap. <!-- exam-version-literal: historical 1.34 1.37 1.38 -->
3. **Node memory pressure**: if the node itself runs out of RAM before eviction completes, the kernel OOM killer scores processes using memory use and `oom_score_adj`, which kubelet derives from the Pod's **QoS** class (`Guaranteed`, `Burstable`, `BestEffort`) ([Node out-of-memory behavior](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#node-out-of-memory-behavior)).

For a controller-managed Pod, update the controller's Pod template so replacements keep the fix. You can also resize a running Pod in place via its `resize` subresource (`kubectl patch pod <pod> --subresource resize ...`): container resize has been Stable since Kubernetes 1.35, init container resize is Stable in Kubernetes 1.37, and Pod-level resize (`InPlacePodLevelResourcesVerticalScaling`) is Beta and enabled by default since Kubernetes 1.36 (**Kubernetes 1.38 difference:** [Stable](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md#L474)). In-place resize cannot change a Pod's QoS class—so a `Guaranteed` Pod must keep requests equal to limits—and a memory resize may restart the container depending on its `resizePolicy` ([Resize limitations](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/#limitations)). <!-- exam-version-literal: historical 1.35 1.36 1.37 1.38 -->

```bash
# Confirm OOMKilled and inspect both Pod-level and container memory limits
kubectl -n <namespace> get pod <pod> -o jsonpath='pod-limit={.spec.resources.limits.memory}{"\n"}{range .spec.containers[*]}{.name}{"\tlimit="}{.resources.limits.memory}{"\n"}{end}'

# Preview raising a Deployment container's memory request and limit
kubectl -n <namespace> set resources deployment/<deployment> -c <container> --requests=memory=512Mi --limits=memory=512Mi --dry-run=client -o yaml
```

## Fixing Image and Registry Failures

Image pull failures happen before the application runs, so evidence lives in Pod Events rather than logs ([Images — ImagePullBackOff](https://v1-37.docs.kubernetes.io/docs/concepts/containers/images/#imagepullbackoff)). After a failed pull (`ErrImagePull`), the kubelet retries with exponential backoff up to a compiled-in `300s` cap (`ImagePullBackOff`; [`kubelet.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go#L180)).

```text
┌──────────────────────────────────────────────────────────────┐
│                  IMAGE PULL ERROR FLOW                        │
│                                                               │
│   Attempt Pull ──▶ ErrImagePull ──▶ ImagePullBackOff         │
│        │              │                    │                  │
│   (Success)      (Failed pull)      (Waiting to retry,       │
│                                      capped at 300s)          │
│                                                               │
│   Read the Failed Event text to tell causes apart:            │
│   • manifest unknown / not found  -> wrong image name or tag  │
│   • unauthorized                  -> missing or bad Secret    │
│   • timeout / connection refused  -> registry unreachable     │
│   • toomanyrequests               -> registry rate limit      │
└──────────────────────────────────────────────────────────────┘
```

Deleting a failing Pod owned by a Deployment never fixes a bad image because the controller recreates it from the same template. Read the `Failed` Event text and update the owning controller:

```bash
kubectl -n <namespace> describe pod <pod> --show-events=true | grep -A 5 "Failed to pull"
kubectl -n <namespace> set image deployment/<deployment> <container>=<correct-image>
```

### Private Registries and Cached-Image Credentials

To pull from a private registry, attach a `kubernetes.io/dockerconfigjson` Secret in the **same namespace** via `.spec.imagePullSecrets` on the Pod or on its **ServiceAccount** ([Specifying imagePullSecrets](https://v1-37.docs.kubernetes.io/docs/concepts/containers/images/#specifying-imagepullsecrets-on-a-pod), [Add ImagePullSecrets to a ServiceAccount](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-service-account/#add-imagepullsecrets-to-a-service-account)). Node-level registry credentials or a kubelet credential provider can also authenticate pulls without a Pod Secret.

A cached private image on a node does not bypass authentication. With `KubeletEnsureSecretPulledImages` (Beta and enabled by default since Kubernetes 1.35; [Ensure image pull credential verification](https://v1-37.docs.kubernetes.io/docs/concepts/containers/images/#ensureimagepullcredentialverification)), if kubelet pulled an image with credentials, another Pod can reuse the cached copy only when its credentials match kubelet's record (images preloaded outside kubelet remain exempt under the default `NeverVerifyPreloadedImages` policy). Without matching credentials, `imagePullPolicy: IfNotPresent` forces a fresh registry pull (failing with `unauthorized` if anonymous) and `imagePullPolicy: Never` fails with `ErrImageNeverPull`. Also, in Kubernetes 1.37, kubelet emits a `FailedToRetrieveImagePullSecret` Warning Event when a pull returns `ErrImagePull` and a named pull Secret could not be fetched ([`kubelet.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go#L2306-L2318)). <!-- exam-version-literal: historical 1.35 1.37 -->

> **Warning — ServiceAccount `imagePullSecrets` patch:** On a ServiceAccount, `imagePullSecrets` is an atomic list ([v1.37.0 `core/v1/types.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/types.go)). A plain strategic merge patch (`kubectl patch sa default -p '{"imagePullSecrets":[{"name":"regcred"}]}'`) **replaces the entire list** and breaks other workloads relying on existing entries. Check the current list first and append with a JSON patch (`--type=json`), and remember that the [ServiceAccount admission controller](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-admission-controller) copies the ServiceAccount's pull Secrets onto a Pod only when the Pod spec lists none of its own. <!-- exam-version-literal: example 1.37 -->

For real registry credentials, pass a protected `0600` file via `--from-file` or a secrets manager rather than putting passwords on the command line where they land in shell history ([Create a Secret with registry credentials](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/pull-image-private-registry/#create-a-secret-by-providing-credentials-on-the-command-line)).

```bash
# Check existing pull Secrets before touching the ServiceAccount
kubectl -n <namespace> get serviceaccount default -o jsonpath='{.imagePullSecrets[*].name}{"\n"}'

# Append when an imagePullSecrets list already exists (preserves existing entries)
kubectl -n <namespace> patch serviceaccount default --type=json \
  -p '[{"op":"add","path":"/imagePullSecrets/-","value":{"name":"regcred"}}]'

# Create the initial list only when none exists yet
kubectl -n <namespace> patch serviceaccount default --type=json \
  -p '[{"op":"add","path":"/imagePullSecrets","value":[{"name":"regcred"}]}]'
```

## Debugging Configuration, Secrets, and Runtime Inputs

A **ConfigMap** holds non-sensitive key-value data; a **Secret** holds sensitive values. Configuration errors split into two layers ([Configure a Pod to Use a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/)):

- **Blocked before startup**: a missing required volume (`configMap` or `secret` without `optional: true`) keeps the Pod in `ContainerCreating` with a `FailedMount` Event. A missing required environment reference (`configMapKeyRef`, `secretKeyRef`, or `envFrom` without `optional: true`) puts the container in `CreateContainerConfigError` (which also appears for errors like `runAsNonRoot: true` on a root image—always read the waiting message).
- **Fails after startup**: when a reference sets `optional: true`, or mounts a whole ConfigMap without naming a specific key, Kubernetes starts the container and the application itself fails at runtime if it needs the missing key.

In Kubernetes 1.37, the kubelet also automatically recovers corrupted `subPath` mount points (such as stale NFS handles) on container restart instead of sticking in `CreateContainerConfigError` ([CHANGELOG-1.37](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md)). <!-- exam-version-literal: historical 1.37 -->

**Pause and predict:** A Pod references Secret `db-creds` in `secretKeyRef` (without `optional: true`), and `db-creds` does not exist. What `STATUS` does `kubectl get pods` show, and how does that differ from a missing Secret volume?

<details>
<summary>Check your prediction</summary>

A missing required environment reference shows `CreateContainerConfigError`. A missing required volume mount shows `ContainerCreating` with a `FailedMount` Event. In both cases the Pod phase stays `Pending` and Events name the missing Secret in the Pod's namespace.

</details>

> **Warning — Updating ConfigMaps without deleting keys:** Never add a key to an existing ConfigMap by piping a partial `kubectl create configmap ... --dry-run=client -o yaml` into `kubectl apply -f -`. Client-side [`kubectl apply`](https://v1-37.docs.kubernetes.io/docs/tasks/manage-kubernetes-objects/declarative-config/#merge-patch-calculation) compares against `last-applied-configuration` and **deletes every previously applied key you left out**. Use `kubectl patch` or `kubectl edit` instead.

```bash
# Add or update one key while preserving all existing keys
kubectl -n <namespace> patch configmap <configmap> -p '{"data":{"NEW_KEY":"NEW_VALUE"}}'

# List environment variable NAMES only (avoid printing Secret values with bare env)
kubectl -n <namespace> exec <pod> -c <container> -- sh -c 'env | cut -d= -f1 | sort'
```

Remember how updates reach running containers: **environment variables** are read only at container start (so running Pods need a restart or rollout), whereas **mounted volumes** update automatically in place—**except** `subPath` mounts, which never update ([Mounted ConfigMaps are updated automatically](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#mounted-configmaps-are-updated-automatically)). Under kubelet's default `Watch` strategy and 1-minute `syncFrequency` ([v1.37.0 `defaults.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go)), volume updates can take up to a sync cycle; apps that load config files only at boot still need a reload or rollout. <!-- exam-version-literal: example 1.37 -->

## Tracing Deployment Rollout Failures

Under the default `RollingUpdate` strategy, a **Deployment** creates or reuses a ReplicaSet for the new template, scales it up, and scales the old ReplicaSet down within `maxSurge` and `maxUnavailable` ([Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/), [`rolling.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/rolling.go)). If the new Pods never become available within `.spec.progressDeadlineSeconds` (default `600s`), the Deployment sets `Progressing=False` with reason `ProgressDeadlineExceeded` and **stops without rolling back automatically** ([Failed Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#failed-deployment)). Under `Recreate`, all old Pods are deleted before new ones start, so a bad template leaves zero Pods serving.

```text
┌──────────────────────────────────────────────────────────────┐
│            DEPLOYMENT ROLLOUT STATES (RollingUpdate)          │
│                                                               │
│   Progressing                 Stalled                         │
│   ┌──────────────┐           ┌──────────────┐                │
│   │ Active RS    │           │ Active RS    │                │
│   │ scaling up   │           │ Pods failing │                │
│   └──────────────┘           └──────────────┘                │
│         │                          │                          │
│         ▼                          ▼                          │
│   ┌──────────────┐           ┌──────────────┐                │
│   │ Old RS       │           │ Old RS       │                │
│   │ scaling down │           │ still ready  │                │
│   └──────────────┘           └──────────────┘                │
│                                                               │
│   Rollout waits for new Pods to become Ready.                 │
│   It does NOT roll back automatically on deadline.            │
└──────────────────────────────────────────────────────────────┘
```

### Finding the Active ReplicaSet Reliably

Never identify the active ReplicaSet by sorting ReplicaSets by `creationTimestamp`. When a Deployment rolls back or reverts to an earlier template, the controller reuses that older ReplicaSet and bumps its `deployment.kubernetes.io/revision` annotation without changing its creation timestamp ([v1.37.0 `sync.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/sync.go#L128-L154)). Read `NewReplicaSet:` in `kubectl describe deployment`—or match the Deployment's controller owner UID and `deployment.kubernetes.io/revision` annotation—then describe the Pods owned by that ReplicaSet. <!-- exam-version-literal: example 1.37 -->

> **Warning — Save evidence before `rollout undo`:** Capture crashing Pod logs (`--previous`) and termination state **before** running `kubectl rollout undo`. Rolling back scales down the failed ReplicaSet and deletes its crashing Pods, erasing local container logs ([v1.37.0 `rolling.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/rolling.go#L125-L149)). Also verify that the target revision is compatible with any database or schema migrations the newer release already ran ([Rolling Back a Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/#rolling-back-a-deployment)). <!-- exam-version-literal: example 1.37 -->

Fix forward when the mistake is obvious and safe (such as a typoed image tag); roll back when capacity is at risk or you need time to investigate. Since `kubectl` 1.36, [`kubectl rollout undo`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/rollout/rollout_undo.go) prints a warning if the Deployment carries `last-applied-configuration` from `kubectl apply`: the rollback succeeds, but you should also update your manifest file so the next `kubectl apply` does not reapply the broken template. To inspect a revision's template before rolling back, use `rollout history --revision=<N>` (plain `rollout undo --dry-run=client -o yaml` prints the *current* Deployment, not the target revision). <!-- exam-version-literal: historical 1.36 -->

```bash
kubectl -n <namespace> describe deployment <deployment> --show-events=true
kubectl -n <namespace> rollout history deployment/<deployment>
kubectl -n <namespace> rollout history deployment/<deployment> --revision=<N>
kubectl -n <namespace> rollout undo deployment/<deployment>
```

## Readiness, Liveness, and Startup Probes

**Probes** are periodic kubelet checks against a container ([Probes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#types-of-probe)). Each triggers a different action after `failureThreshold` consecutive failures (default `3`; [Configure probes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#configure-probes)):

- **`startupProbe`**: checks whether a slow-starting app has finished booting. While configured, it **disables both `livenessProbe` and `readinessProbe`** until it succeeds once ([Startup probe](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#startup-probe)). Failure kills the container and applies its restart policy.
- **`livenessProbe`**: detects deadlocks after startup. Failure stops the container (honoring its termination grace period) and applies its restart policy—an overly aggressive liveness probe causes self-inflicted `CrashLoopBackOff`.
- **`readinessProbe`**: controls Service traffic without restarting the container. Failure marks the Pod `Ready=False` and sets `ready: false` in its Service **EndpointSlices**, removing it from normal traffic (except Services with `publishNotReadyAddresses: true`; [EndpointSlice conditions](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions)).

```text
┌──────────────────────────────────────────────────────────────┐
│                     PROBE TYPES                               │
│                                                               │
│   STARTUP                LIVENESS              READINESS      │
│   Has app booted?        Is app deadlocked?    Can app serve? │
│                                                               │
│   Holds off liveness     Failure action:       Failure action:│
│   AND readiness until    STOP container,       Pod Ready=False│
│   it succeeds once.      apply restart policy  (no traffic)   │
│                                                               │
│   Too short              Too aggressive        Wrong path/port│
│   = killed on boot       = CrashLoopBackOff    = endpoint not │
│                                                  ready        │
└──────────────────────────────────────────────────────────────┘
```

Always inspect **all three** probe fields (`startupProbe|livenessProbe|readinessProbe`) so you do not miss a container gated by `startupProbe`. Remember too that [kubelet sends HTTP probes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/#http-probes) to the Pod IP by default (unless `httpGet.host` is set), so testing `127.0.0.1` inside the container does not prove kubelet can reach the listener if the app bound only to loopback.

```bash
# Check EndpointSlice readiness for a Service
kubectl -n <namespace> get endpointslices -l kubernetes.io/service-name=<service> \
  -o jsonpath='{range .items[*].endpoints[*]}{.targetRef.name}{"\tready="}{.conditions.ready}{"\n"}{end}'

# Inspect all three probe definitions and probe-related Events
kubectl -n <namespace> get pod <pod> -o yaml | grep -A 8 -E 'startupProbe|livenessProbe|readinessProbe'
kubectl -n <namespace> describe pod <pod> --show-events=true | grep -i -E 'unhealthy|probe'
```

| Probe Problem | Symptom | Fix |
|---|---|---|
| Wrong port or path | `Unhealthy` Events (connection refused or HTTP 404) | Match `httpGet.port` and `httpGet.path` to the app |
| Slow startup with no `startupProbe` | Liveness kills container during boot (`CrashLoopBackOff`) | Add `startupProbe` covering the boot window (`failureThreshold * periodSeconds`) |
| Readiness checks broken external dependency | Pod stays `Running` with `0/1 Ready` and no traffic | Fix the dependency or move non-serving checks out of readiness |
| Timeout too tight | Intermittent `context deadline exceeded` failures | Raise `timeoutSeconds` or make the health endpoint lighter |

```yaml
startupProbe:
  httpGet:
    path: /healthz
    port: 8080
  periodSeconds: 10
  failureThreshold: 30      # Allows up to 300s for slow initialization
livenessProbe:
  httpGet:
    path: /healthz
    port: 8080
  periodSeconds: 10
  timeoutSeconds: 5
  failureThreshold: 3       # Stops container after 3 consecutive failures
readinessProbe:
  httpGet:
    path: /readyz
    port: 8080
  periodSeconds: 5
  failureThreshold: 3       # Removes from Service traffic without restart
```

## Quick Decision Guide

Walk down this table from top to bottom. After each fix, re-check the Pod—clearing an early gate (like a bad image or missing Secret) often exposes a later fault.

| Visible Symptom | First Evidence to Read | Likely Cause | First Fix |
|---|---|---|---|
| `Pending`, no `nodeName`, `PodScheduled=False` | `describe pod --show-events=true` | Requests, taints, selectors, affinity, unbound PVC | Fix the scheduling constraint named in Events |
| `ContainerCreating`, `PodReadyToStartContainers=False` | `PodReadyToStartContainers` message + Events | Sandbox, CNI, missing ConfigMap/Secret/PVC volume | Fix the named volume or CNI fault |
| `ErrImagePull` / `ImagePullBackOff` | `Failed` Event text | Bad tag, auth, reachability, rate limit | Fix image or `imagePullSecrets` on owning controller |
| `CreateContainerConfigError` | Waiting message + Events | Missing required env ConfigMap/Secret/key or `runAsNonRoot` mismatch | Fix the exact missing object, key, or security context |
| `CrashLoopBackOff` | `state.terminated` / `lastState.terminated` + `--previous` logs | App error, wrong command, `OOMKilled`, liveness/startup kill | Diagnose from logs and exit reason before editing |
| `Running` but `0/1 Ready` | Probe Events + EndpointSlices | Failing `readinessProbe` or `startupProbe` | Align probe path/port/timeouts with the app |
| Deployment rollout stalled | `describe deployment` (`NewReplicaSet`) + Pod Events | New template produces failing Pods | Save Pod logs first, then fix forward or `rollout undo` |

### Common Traps to Avoid

- **Skipping `--previous` or `-c`**: current logs hide the prior crash, and omitting `-c` on a multi-container Pod can show a healthy sidecar instead of the failing app container.
- **Trusting exit code `137` alone**: confirm `reason: OOMKilled` before changing memory limits, and check Pod-level limits as well as container limits.
- **Assuming absent Events in `kubectl describe` mean no Events**: since `kubectl` 1.36, multi-object or prefix matches omit Events unless you pass `--show-events=true`. <!-- exam-version-literal: historical 1.36 -->
- **Assuming `restartPolicyRules` touch only one container**: a rule with `action: RestartAllContainers` restarts all init, sidecar, and app containers in the Pod in place.
- **Editing a Pod instead of its controller**: deleting or patching a Deployment-owned Pod does not fix the template; update the Deployment so replacements keep the fix.

## Quiz

<details>
<summary>Question 1: A Deployment Pod enters <code>CrashLoopBackOff</code>, previous logs end with <code>Error: REDIS_HOST not set</code>, and the last exit code is <code>1</code>. What failed, and where should you fix it?</summary>

The image pulled and the container started, then the application exited because `REDIS_HOST` was missing. Exit code `1` is generic; the `--previous` log line is the proof. Add `REDIS_HOST` to the Deployment template (or its referenced ConfigMap/Secret) and roll out the Deployment.

</details>

<details>
<summary>Question 2: After updating a Deployment image to <code>nginx:1.255</code>, the new Pod shows <code>ErrImagePull</code> and then <code>ImagePullBackOff</code>. What should you inspect first?</summary>

Run `kubectl describe pod <pod> --show-events=true`. Neither `ErrImagePull` nor `ImagePullBackOff` tells a bad tag (`manifest unknown` / `not found`) apart from auth failure (`unauthorized`), timeouts, or rate limits—and application logs are unavailable because the container never started.

</details>

<details>
<summary>Question 3: A Pod stays <code>Pending</code> and Events say <code>0/3 nodes are available: 3 Insufficient memory</code>, even though the nodes have free physical RAM. What is blocking scheduling?</summary>

The scheduler checks declared memory requests against each node's unallocated request budget, not live OS free RAM. Existing Pods have already reserved the allocatable budget. Lower oversized requests, free node capacity, or add nodes. This is not `OOMKilled` because the container has not started.

</details>

<details>
<summary>Question 4: A Pod has crashed for hours because a ConfigMap key read into an environment variable had a bad value. You patch the ConfigMap, and nothing restarts right away. Why?</summary>

The container's restart backoff may have reached its cap (`300s` by default, or lower if the node sets `maxContainerRestartPeriod`), so kubelet is waiting for the next scheduled retry. Wait for that retry—or, only after confirming a controller owns the Pod and saving any needed logs, delete the Pod so the controller recreates it immediately.

</details>

<details>
<summary>Question 5: A Pod's main container never starts and <code>kubectl logs &lt;pod&gt;</code> says the container is waiting to start. What inside the Pod should you check next?</summary>

Check init containers first. Regular init containers run sequentially before app containers; if one fails or hangs, the main container never starts. Run `kubectl describe pod <pod> --show-events=true` to check `Init Containers`, then inspect `kubectl logs <pod> -c <init-container>`.

</details>

<details>
<summary>Question 6: A rolling update stalls with old Pods still serving traffic and one new Pod in <code>CrashLoopBackOff</code>. What evidence must you capture before running <code>kubectl rollout undo</code>?</summary>

Capture the crashing Pod's `--previous` logs, Events, and termination state **before** running `kubectl rollout undo`. Rollback scales down the failed ReplicaSet and deletes its Pods, so their local logs vanish unless shipped externally.

</details>

<details>
<summary>Question 7: A service takes 30 seconds to load data before answering <code>/healthz</code>, but a liveness probe starts right away and keeps restarting the container. How should you fix the probes?</summary>

Add a `startupProbe` with enough `periodSeconds * failureThreshold` to cover the 30-second boot window, keep `readinessProbe` to hold off Service traffic until ready, and keep `livenessProbe` for post-startup deadlocks. While `startupProbe` runs, Kubernetes disables both `livenessProbe` and `readinessProbe` until startup succeeds once.

</details>

<details>
<summary>Question 8: Deployment <code>api</code> pulled a private image using <code>imagePullSecrets: [{name: regcred}]</code>. Another Deployment <code>worker</code> uses the same image with <code>imagePullPolicy: IfNotPresent</code> and no pull Secret on the same node, yet fails with <code>ErrImagePull</code> (<code>unauthorized</code>). Why?</summary>

On Kubernetes {{exam-version cka}}, `KubeletEnsureSecretPulledImages` (Beta and on by default since 1.35) checks credentials even for cached private images pulled by kubelet. Without matching credentials, `IfNotPresent` forces a fresh registry pull, which fails anonymously. Add `regcred` to `worker`'s Pod template, or append it to the ServiceAccount's `imagePullSecrets` with `--type=json` and recreate the failing Pods. <!-- exam-version-literal: historical 1.35 -->

</details>

## Hands-On Exercise: Application Failure Scenarios

In this lab you spin up a disposable Kubernetes 1.37 `kind` cluster, diagnose and repair five everyday application failures, and finish with a two-fault challenge. <!-- exam-version-literal: example 1.37 -->

### Setup

**Prerequisites:** Docker running locally, `kind` v0.33.0+, and `kubectl` 1.36–1.38. <!-- exam-version-literal: example 1.36 1.38 -->

```bash
kind get clusters            # kubedojo-cka52 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-cka52.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-cka52 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

In another terminal, run the export line first.

### Task 1: Diagnose a `CrashLoopBackOff` Pod

Create the lab namespace and start a crashing Pod (`crash-app`):

```bash
kubectl create namespace app-debug-lab
kubectl -n app-debug-lab run crash-app --image=busybox:1.36 --command -- sh -c 'echo "Starting..."; sleep 5; exit 1'
```

**Goal:** Wait a few seconds for `crash-app` to restart, inspect its exit code and `--previous` logs, leave `crash-app` in place for comparison, and create a separate Pod named `crash-app-fixed` (`busybox:1.36`) in `app-debug-lab` that prints `Starting...` and stays `Ready` with zero restarts.

<details>
<summary>Hint</summary>

Check `kubectl -n app-debug-lab describe pod crash-app --show-events=true` and `kubectl -n app-debug-lab logs crash-app --previous` (if `STATUS` is briefly `Error`, plain `kubectl -n app-debug-lab logs crash-app` reads that just-exited container; once `STATUS` is `Running` or `CrashLoopBackOff`, `--previous` reads the prior crash). Create `crash-app-fixed` with `kubectl run` replacing `exit 1` with `sleep 3600`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n app-debug-lab describe pod crash-app --show-events=true | grep -A 6 -E 'State:|Last State:'
kubectl -n app-debug-lab logs crash-app --previous
kubectl -n app-debug-lab run crash-app-fixed --image=busybox:1.36 --command -- sh -c 'echo "Starting..."; sleep 3600'
kubectl -n app-debug-lab wait --for=condition=Ready pod/crash-app-fixed --timeout=90s
```

</details>

**Check:** Inspect both Pods, confirm `crash-app-fixed` prints `Starting...`, and verify it still has `0` restarts after 8 seconds (past `crash-app`'s 5-second crash window).

```bash
kubectl -n app-debug-lab get pod crash-app crash-app-fixed -o custom-columns='NAME:.metadata.name,IMAGE:.spec.containers[0].image,READY:.status.conditions[?(@.type=="Ready")].status,RESTARTS:.status.containerStatuses[0].restartCount,LAST_EXIT:.status.containerStatuses[0].lastState.terminated.exitCode'
kubectl -n app-debug-lab logs crash-app-fixed
sleep 8 && kubectl -n app-debug-lab get pod crash-app-fixed -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,RESTARTS:.status.containerStatuses[0].restartCount'
```

Expected output (values for `RESTARTS` on `crash-app` can be `1` or higher):

> `NAME              IMAGE          READY   RESTARTS   LAST_EXIT`
> `crash-app         busybox:1.36   False   1          1`
> `crash-app-fixed   busybox:1.36   True    0          <none>`
> `Starting...`
> `NAME              READY   RESTARTS`
> `crash-app-fixed   True    0`

A wrong result omits `crash-app-fixed` (or deletes `crash-app`), uses another image, prints logs other than `Starting...`, or shows `READY=False` or `RESTARTS > 0` on `crash-app-fixed` after 8 seconds.

### Task 2: Unblock a Pod Missing a ConfigMap

Create `config-app`, which mounts ConfigMap `app-settings` at `/etc/app`:

```bash
kubectl -n app-debug-lab apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: config-app
spec:
  containers:
  - name: app
    image: nginx:1.30
    volumeMounts:
    - name: config
      mountPath: /etc/app
  volumes:
  - name: config
    configMap:
      name: app-settings
EOF
```

**Goal:** Read `config-app`'s Events to identify the missing ConfigMap, create `app-settings` in `app-debug-lab` with `mode=production`, wait for `config-app` to become `Ready`, and then add `log_level=info` to `app-settings` using `kubectl patch` without deleting `mode`.

<details>
<summary>Hint</summary>

Run `kubectl -n app-debug-lab describe pod config-app --show-events=true` to see the `FailedMount` Event, create `app-settings` with `kubectl create configmap`, wait for `Ready`, and add `log_level` with `kubectl patch configmap`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n app-debug-lab describe pod config-app --show-events=true | sed -n '/^Events:/,$p'
kubectl -n app-debug-lab create configmap app-settings --from-literal=mode=production
kubectl -n app-debug-lab wait --for=condition=Ready pod/config-app --timeout=90s
kubectl -n app-debug-lab patch configmap app-settings -p '{"data":{"log_level":"info"}}'
```

</details>

**Check:** Confirm both keys exist in `app-settings`, `config-app` is `Running` and `Ready`, and the ConfigMap is mounted under `/etc/app`.

```bash
kubectl -n app-debug-lab get configmap app-settings -o jsonpath='{.data}{"\n"}'
kubectl -n app-debug-lab get pod config-app -o custom-columns='NAME:.metadata.name,STATUS:.status.phase,READY:.status.conditions[?(@.type=="Ready")].status'
kubectl -n app-debug-lab exec config-app -c app -- ls /etc/app
```

Expected output (`log_level` also appears under `/etc/app` after kubelet's next sync):

> `{"log_level":"info","mode":"production"}`
> `NAME         STATUS    READY`
> `config-app   Running   True`
> `mode`

A wrong result reports `app-settings` not found, drops `mode` or `log_level` from `.data`, leaves `/etc/app` empty, or leaves `config-app` `Pending` with `READY=False`.

### Task 3: Trace and Recover a Stalled Deployment Rollout

Create a healthy two-replica Deployment in namespace `cka52-rollout`, shorten its progress deadline to 30 seconds, and push a nonexistent image tag:

```bash
kubectl create namespace cka52-rollout
kubectl -n cka52-rollout create deployment image-rollout --image=nginx:1.30 --replicas=2
kubectl -n cka52-rollout rollout status deployment/image-rollout --timeout=120s
kubectl -n cka52-rollout patch deployment image-rollout -p '{"spec":{"progressDeadlineSeconds":30}}'
kubectl -n cka52-rollout set image deployment/image-rollout nginx=nginx:tag-does-not-exist
```

**Goal:** Wait for the rollout to stall (`ProgressDeadlineExceeded`), inspect the Deployment's `NewReplicaSet` and the failing Pod's image-pull Events **before** rolling back, then roll back `image-rollout` to restore two ready `nginx:1.30` replicas serving HTTP.

<details>
<summary>Hint</summary>

Check `kubectl -n cka52-rollout describe deployment image-rollout --show-events=true` and `kubectl -n cka52-rollout describe pods -l app=image-rollout --show-events=true`, then run `kubectl -n cka52-rollout rollout undo deployment/image-rollout`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n cka52-rollout describe deployment image-rollout --show-events=true | grep -A 8 -E 'Conditions:|NewReplicaSet:'
kubectl -n cka52-rollout describe pods -l app=image-rollout --show-events=true | grep -A 4 'Failed to pull'
kubectl -n cka52-rollout rollout history deployment/image-rollout
kubectl -n cka52-rollout rollout undo deployment/image-rollout
kubectl -n cka52-rollout rollout status deployment/image-rollout --timeout=90s
```

</details>

**Check:** Verify rollout status, Deployment replica counts and condition reason, and a live HTTP response from nginx.

```bash
kubectl -n cka52-rollout rollout status deployment/image-rollout --timeout=30s
kubectl -n cka52-rollout get deployment image-rollout -o custom-columns='NAME:.metadata.name,IMAGE:.spec.template.spec.containers[0].image,DESIRED:.spec.replicas,READY:.status.readyReplicas,UPDATED:.status.updatedReplicas,AVAILABLE:.status.availableReplicas,REASON:.status.conditions[?(@.type=="Progressing")].reason'
kubectl -n cka52-rollout exec deploy/image-rollout -- curl -sf http://127.0.0.1/ | grep -o 'Welcome to nginx!'
```

Expected output:

> `deployment "image-rollout" successfully rolled out`
> `NAME            IMAGE        DESIRED   READY   UPDATED   AVAILABLE   REASON`
> `image-rollout   nginx:1.30   2         2       2         2           NewReplicaSetAvailable`
> `Welcome to nginx!`
> `Welcome to nginx!`

A wrong result fails `rollout status` (or shows `ProgressDeadlineExceeded`), runs a non-nginx or broken image, reports replica counts other than `2`, or fails the HTTP check.

### Task 4: Confirm and Fix an `OOMKilled` Pod

Create `oom-app`, which allocates and touches a 500 MiB [`bytearray`](https://docs.python.org/3.12/library/functions.html#func-bytearray) inside a `100Mi` memory limit:

```bash
kubectl -n app-debug-lab apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: oom-app
spec:
  containers:
  - name: app
    image: python:3.12.14-alpine3.24
    command: ["python", "-c"]
    args:
    - |
      import time; buf = bytearray(500 * 1024 * 1024)
      for i in range(0, len(buf), 4096): buf[i] = 1
      print("allocated=524288000", flush=True); time.sleep(3600)
    resources:
      requests: {memory: "100Mi"}
      limits: {memory: "100Mi"}
EOF
```

**Goal:** Wait a few seconds for `oom-app` to fail, confirm `reason: OOMKilled` with exit code `137`, keep `oom-app` for comparison, and create `oom-app-fixed` running the same Python workload with `600Mi` memory request and limit so it prints `allocated=524288000` and stays `Ready` with zero restarts.

<details>
<summary>Hint</summary>

Check `oom-app`'s termination reason with `kubectl -n app-debug-lab describe pod oom-app`. Copy the manifest to `oom-app-fixed` and change both `requests.memory` and `limits.memory` to `"600Mi"`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n app-debug-lab get pod oom-app -o jsonpath='last={.status.containerStatuses[0].lastState.terminated.reason}:{.status.containerStatuses[0].lastState.terminated.exitCode}{"\n"}'
kubectl -n app-debug-lab apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: oom-app-fixed
spec:
  containers:
  - name: app
    image: python:3.12.14-alpine3.24
    command: ["python", "-c"]
    args:
    - |
      import time; buf = bytearray(500 * 1024 * 1024)
      for i in range(0, len(buf), 4096): buf[i] = 1
      print("allocated=524288000", flush=True); time.sleep(3600)
    resources:
      requests: {memory: "600Mi"}
      limits: {memory: "600Mi"}
EOF
kubectl -n app-debug-lab wait --for=condition=Ready pod/oom-app-fixed --timeout=90s
```

</details>

**Check:** Confirm `oom-app` shows `OOMKilled` and `137`, `oom-app-fixed` runs the Python image with `600Mi` and prints `allocated=524288000`, and its `READY`, `RESTARTS`, and `STARTED` timestamp stay unchanged after 15 seconds.

```bash
kubectl -n app-debug-lab get pod oom-app oom-app-fixed -o custom-columns='NAME:.metadata.name,IMAGE:.spec.containers[0].image,MEM_LIM:.spec.containers[0].resources.limits.memory,READY:.status.conditions[?(@.type=="Ready")].status,RESTARTS:.status.containerStatuses[0].restartCount,LAST:.status.containerStatuses[0].lastState.terminated.reason,EXIT:.status.containerStatuses[0].lastState.terminated.exitCode,STARTED:.status.containerStatuses[0].state.running.startedAt'
kubectl -n app-debug-lab logs oom-app-fixed -c app
sleep 15 && kubectl -n app-debug-lab get pod oom-app-fixed -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,RESTARTS:.status.containerStatuses[0].restartCount,STARTED:.status.containerStatuses[0].state.running.startedAt'
```

Expected output (`STARTED` timestamps match between the two lines):

> `NAME            IMAGE                       MEM_LIM   READY   RESTARTS   LAST        EXIT     STARTED`
> `oom-app         python:3.12.14-alpine3.24   100Mi     False   2          OOMKilled   137      <none>`
> `oom-app-fixed   python:3.12.14-alpine3.24   600Mi     True    0          <none>      <none>   2027-01-02T07:21:57Z`
> `allocated=524288000`
> `NAME            READY   RESTARTS   STARTED`
> `oom-app-fixed   True    0          2027-01-02T07:21:57Z`

A wrong result deletes `oom-app`, uses another image or limit on `oom-app-fixed`, omits `allocated=524288000` from logs, or shows `RESTARTS > 0` or a changed `STARTED` timestamp after 15 seconds.

### Task 5: Fix a Broken Readiness Probe

Deploy `probe-web` with a readiness probe targeting `/healthz` (which stock nginx answers with HTTP 404) and expose it as a Service:

```bash
kubectl -n app-debug-lab apply -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: probe-web
spec:
  replicas: 1
  selector:
    matchLabels: {app: probe-web}
  template:
    metadata:
      labels: {app: probe-web}
    spec:
      containers:
      - name: app
        image: nginx:1.30
        readinessProbe:
          httpGet: {path: /healthz, port: 80}
          periodSeconds: 3
EOF
kubectl -n app-debug-lab expose deployment probe-web --port=80
```

**Goal:** Confirm why `probe-web` stays `Running` with `0/1 Ready` and `ready=false` in its EndpointSlice, then patch the Deployment's `readinessProbe.httpGet.path` to `/` so the Pod becomes Ready and enters the Service's EndpointSlice.

<details>
<summary>Hint</summary>

Run `kubectl -n app-debug-lab describe pods -l app=probe-web --show-events=true` to see the `Unhealthy` HTTP 404 Event, then patch `/spec/template/spec/containers/0/readinessProbe/httpGet/path` to `"/"`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n app-debug-lab describe pods -l app=probe-web --show-events=true | grep -i -E 'Unhealthy|Readiness'
kubectl -n app-debug-lab patch deployment probe-web --type=json -p '[{"op":"replace","path":"/spec/template/spec/containers/0/readinessProbe/httpGet/path","value":"/"}]'
kubectl -n app-debug-lab rollout status deployment/probe-web --timeout=90s
```

</details>

**Check:** Confirm the Deployment has `1` ready replica with probe path `/` and its EndpointSlice marks the Pod IP `ready=true`.

```bash
kubectl -n app-debug-lab get deployment probe-web -o custom-columns='NAME:.metadata.name,READY:.status.readyReplicas,PATH:.spec.template.spec.containers[0].readinessProbe.httpGet.path'
kubectl -n app-debug-lab get endpointslices -l kubernetes.io/service-name=probe-web -o jsonpath='{range .items[*].endpoints[*]}{.addresses[0]}{"\tready="}{.conditions.ready}{"\n"}{end}'
```

Expected output (your Pod IP will differ):

> `NAME        READY   PATH`
> `probe-web   1       /`
> `10.244.0.21	ready=true`

A wrong result leaves `READY` empty or `<none>`, removes the readiness probe (`PATH=<none>`), or shows `ready=false` in the EndpointSlice.

### Challenge: Multi-Fault Triage (Init Container + Multi-Container Pod)

Deploy `checkout`, a two-container workload (`sidecar` and `app`) gated by an init container (`load-token`). It fails at **two** checkpoints in sequence—fixing the first fault reveals the second:

```bash
kubectl -n app-debug-lab apply -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: checkout
spec:
  replicas: 1
  selector:
    matchLabels: {app: checkout}
  template:
    metadata:
      labels: {app: checkout}
    spec:
      terminationGracePeriodSeconds: 1
      initContainers:
      - name: load-token
        image: busybox:1.36
        command: ['sh', '-c', 'test -n "$token"']
        envFrom:
        - secretRef: {name: api-token}
      containers:
      - name: sidecar
        image: busybox:1.36
        command: ['sh', '-c', 'echo "sidecar-ok"; sleep 3600']
      - name: app
        image: busybox:1.36
        command: ['sh', '-c', 'echo "FATAL: missing --serve flag"; sleep 3; exit 1']
EOF
```

**Goal:** Unblock `load-token` by creating Secret `api-token` with key `token` in `app-debug-lab`, then diagnose why `checkout` still fails (remember plain `kubectl logs` shows the healthy `sidecar`, not `app`), and patch Deployment `checkout` so both containers run cleanly with zero restarts while keeping `load-token` and `sidecar` intact.

<details>
<summary>Hint</summary>

First describe the Pod (`--show-events=true`) to spot `CreateContainerConfigError` for Secret `api-token` on `load-token`. After creating Secret `api-token` (`--from-literal=token=demo-token`), wait for `app` to restart, read `kubectl -n app-debug-lab logs <pod> -c app --previous`, and patch `containers/1/command` on Deployment `checkout` to keep running (for example `["sh","-c","echo \"serving\"; sleep 3600"]`).

</details>

<details>
<summary>Solution</summary>

```bash
kubectl -n app-debug-lab describe pods -l app=checkout --show-events=true | grep -E 'CreateContainerConfigError|api-token'
kubectl -n app-debug-lab create secret generic api-token --from-literal=token=demo-token
pod=$(kubectl -n app-debug-lab get pod -l app=checkout -o jsonpath='{.items[0].metadata.name}')
kubectl -n app-debug-lab wait --for=jsonpath='{.status.containerStatuses[?(@.name=="app")].restartCount}'=1 "pod/$pod" --timeout=60s
kubectl -n app-debug-lab logs "$pod" -c app --previous
kubectl -n app-debug-lab patch deployment checkout --type=json -p '[{"op":"replace","path":"/spec/template/spec/containers/1/command","value":["sh","-c","echo \"serving\"; sleep 3600"]}]'
kubectl -n app-debug-lab rollout status deployment/checkout --timeout=90s
```

</details>

**Check:** Confirm the rollout finished, `load-token` completed, both `sidecar` and `app` are Ready with `0` restarts, and `app` prints `serving`.

```bash
kubectl -n app-debug-lab rollout status deployment/checkout --timeout=30s
kubectl -n app-debug-lab get pods -l app=checkout -o custom-columns='NAME:.metadata.name,READY:.status.conditions[?(@.type=="Ready")].status,INIT:.status.initContainerStatuses[0].state.terminated.reason,CONTAINERS:.status.containerStatuses[*].name,RESTARTS:.status.containerStatuses[*].restartCount'
kubectl -n app-debug-lab logs deploy/checkout -c app
```

Expected output (Pod suffix will differ):

> `deployment "checkout" successfully rolled out`
> `NAME                       READY   INIT        CONTAINERS    RESTARTS`
> `checkout-774685978-pdt52   True    Completed   app,sidecar   0,0`
> `serving`

A wrong result leaves `READY=False`, drops `load-token` or `sidecar`, shows nonzero restarts on `app`, or prints `FATAL: missing --serve flag` instead of `serving`.

### Cleanup

```bash
kind delete cluster --name kubedojo-cka52
rm -f "$HOME/kubedojo-cka52.yaml"
```

## Learner Check

In Task 4, `oom-app-fixed` reports `Ready=True` right after creation, before `allocated=524288000` appears in its logs. Why is `Ready=True` alone not enough to confirm the `600Mi` limit solved the problem, and why do we inspect `STARTED` again 15 seconds later?

---

## Sources

Every Kubernetes documentation link below points to the official Kubernetes 1.37 docs (`v1-37.docs.kubernetes.io`) and v1.37.0 source code checked on 2027-01-02. <!-- exam-version-literal: historical 1.37 -->

- [Pod Lifecycle](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/) — Pod phases (`#pod-phase`), container restarts and backoff (`#container-restarts`, `#configurable-container-restart-delay`), Pod-level vs. sidecar restart policy (`#pod-level-container-restart-policy`), container restart rules (`#container-restart-rules`, `#restart-all-containers`), and `PodReadyToStartContainers` (`#pod-ready-to-start-containers`).
- [Init Containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/init-containers/) and [Sidecar Containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/) — Regular init containers vs. native sidecars (`restartPolicy: Always`).
- [Probes](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/probes/) — `startupProbe` disabling both `livenessProbe` and `readinessProbe`, `failureThreshold` default `3`, and HTTP probe targeting (`#http-probes`).
- [Images](https://v1-37.docs.kubernetes.io/docs/concepts/containers/images/) — `ImagePullBackOff` (`#imagepullbackoff`) and `KubeletEnsureSecretPulledImages` (`#ensureimagepullcredentialverification`).
- [Configure Service Accounts for Pods](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-service-account/#add-imagepullsecrets-to-a-service-account) and [Managing Service Accounts](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-admission-controller) — Attaching `imagePullSecrets` and ServiceAccount admission controller behavior.
- [Configure a Pod to Use a ConfigMap](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/#mounted-configmaps-are-updated-automatically) and [Declarative Management of Kubernetes Objects](https://v1-37.docs.kubernetes.io/docs/tasks/manage-kubernetes-objects/declarative-config/#merge-patch-calculation) — Mounted ConfigMap updates, `subPath` behavior, and `kubectl apply` merge-patch key deletion.
- [Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/) and [Jobs](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/job/) — `RollingUpdate` vs. `Recreate`, `ProgressDeadlineExceeded` and no automatic rollback (`#failed-deployment`), and `restartPolicy: Always`.
- [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/#conditions) — `ready` condition and `publishNotReadyAddresses`.
- [Pod Termination](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/pod-termination/#pod-termination-stop-signals) — Default `SIGTERM` stop signal.
- [Resource Management](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/manage-resources-containers/#pod-level-resource-specification), [Assign Memory Resources](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/assign-memory-resource/#exceed-a-container-s-memory-limit), [Resize Container Resources](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/#limitations), and [Node-pressure Eviction](https://v1-37.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/#node-out-of-memory-behavior).
- [Debug Running Pods](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/), [`kubectl exec`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_exec/#options), and [Well-Known Labels, Annotations and Taints](https://v1-37.docs.kubernetes.io/docs/reference/labels-annotations-taints/#kubectl-kubernetes-io-default-container).
- Kubernetes v1.37.0 source and changelogs: [`pkg/kubelet/kubelet.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kubelet.go#L1085-L1090), [`staging/src/k8s.io/api/core/v1/types.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/types.go#L3768-L3769), [`pkg/api/v1/pod/util.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/api/v1/pod/util.go), [`pkg/kubelet/apis/config/v1beta1/defaults.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go), [`pkg/kubelet/kuberuntime/kuberuntime_manager.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_manager.go), [`pkg/controller/deployment/sync.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/sync.go#L128-L154), [`pkg/controller/deployment/rolling.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/deployment/rolling.go#L125-L149), [`staging/src/k8s.io/kubectl/pkg/cmd/describe/describe.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/describe/describe.go), [`staging/src/k8s.io/kubectl/pkg/cmd/logs/logs.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/logs/logs.go), [`staging/src/k8s.io/kubectl/pkg/polymorphichelpers/logsforobject.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/polymorphichelpers/logsforobject.go), [`staging/src/k8s.io/kubectl/pkg/cmd/rollout/rollout_undo.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/rollout/rollout_undo.go), [CHANGELOG-1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md), [CHANGELOG-1.37](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md), and [CHANGELOG-1.38](https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/CHANGELOG/CHANGELOG-1.38.md). <!-- exam-version-literal: example 1.37 -->
- [Python `bytearray` documentation](https://docs.python.org/3.12/library/functions.html#func-bytearray).

## Next Module

Continue to [Module 5.3: Control Plane Failures](../module-5.3-control-plane/) to troubleshoot API server, scheduler, controller manager, and etcd issues.
